import { NextRequest, NextResponse } from 'next/server';
import { query, execute, uuid } from '@/lib/db';
import { RowDataPacket } from 'mysql2/promise';
import { parseDKContest, parseETRProjections, teeTimeToMinutes } from '@/lib/parsers';
import { runFullAnalysis } from '@/lib/analysis';
import type { SlatePlayer, SlateLineup } from '@/types';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const {
      tournament,
      course,
      date,
      contest_type,
      dk_csv,
      etr_csv,
      weather_notes,
      strategy_notes,
    } = body;

    if (!tournament || !date || !dk_csv) {
      return NextResponse.json(
        { error: 'tournament, date, and dk_csv are required' },
        { status: 400 }
      );
    }

    // Parse CSVs
    const dkData = parseDKContest(dk_csv);
    const etrData = etr_csv ? parseETRProjections(etr_csv) : [];

    // Create slate record
    const slateId = uuid();
    await execute(
      `INSERT INTO slates (id, tournament, course, date, contest_type, total_entries, weather_notes, strategy_notes)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [slateId, tournament, course || null, date, contest_type || null, dkData.lineups.length, weather_notes || null, strategy_notes || null]
    );

    // Build ETR lookup
    const etrMap = new Map(etrData.map((e) => [e.golfer, e]));

    // Build and insert player records
    const playerNames = Object.keys(dkData.playerMap);
    const allPlayerNames = new Set(playerNames);

    // Insert DK players
    for (const name of playerNames) {
      const dk = dkData.playerMap[name];
      const etr = etrMap.get(name);
      const playerId = uuid();

      await execute(
        `INSERT INTO slate_players (id, slate_id, player_name, actual_dk_points, actual_ownership,
         dk_salary, tee_time, tee_time_minutes, etr_projection, pre_contest_ownership, r3_score)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          playerId, slateId, name,
          dk.actual_dk_points, dk.actual_ownership,
          etr?.salary || null, etr?.tee_time || null,
          etr ? teeTimeToMinutes(etr.tee_time) : null,
          etr?.points || null, etr?.ownership || null,
          etr?.current_score ?? null,
        ]
      );
    }

    // Insert ETR-only players not in DK results
    for (const etr of etrData) {
      if (!allPlayerNames.has(etr.golfer)) {
        const playerId = uuid();
        await execute(
          `INSERT INTO slate_players (id, slate_id, player_name, dk_salary, tee_time, tee_time_minutes,
           etr_projection, pre_contest_ownership, r3_score)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            playerId, slateId, etr.golfer,
            etr.salary, etr.tee_time, teeTimeToMinutes(etr.tee_time),
            etr.points, etr.ownership, etr.current_score,
          ]
        );
      }
    }

    // Insert lineups (players stored as JSON)
    let lineupsImported = 0;
    for (const lu of dkData.lineups) {
      const lineupId = uuid();
      try {
        await execute(
          `INSERT INTO slate_lineups (id, slate_id, \`rank\`, entry_name, entry_id, total_points, players)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
          [lineupId, slateId, lu.rank, lu.entryName, lu.entryId, lu.points, JSON.stringify(lu.players)]
        );
        lineupsImported++;
      } catch {
        // Skip duplicate lineups
      }
    }

    // Fetch inserted data for analysis
    const insertedPlayers = await query<RowDataPacket[]>(
      'SELECT * FROM slate_players WHERE slate_id = ?',
      [slateId]
    );
    const insertedLineups = await query<RowDataPacket[]>(
      'SELECT * FROM slate_lineups WHERE slate_id = ? ORDER BY `rank` ASC',
      [slateId]
    );

    // Parse lineup players from JSON
    const parsedLineups = insertedLineups.map((lu) => ({
      ...lu,
      players: typeof lu.players === 'string' ? JSON.parse(lu.players) : lu.players ?? [],
    }));

    // Run analysis
    const analysis = runFullAnalysis(
      insertedPlayers as unknown as SlatePlayer[],
      parsedLineups as unknown as SlateLineup[]
    );

    // Update slate with computed stats
    await execute(
      `UPDATE slates SET slate_type = ?, avg_r4_score = ?, under_par_pct = ?, big_rounds = ?
       WHERE id = ?`,
      [
        analysis.slate_stats.slate_type,
        analysis.slate_stats.avg_r4_score,
        analysis.slate_stats.under_par_pct,
        analysis.slate_stats.big_rounds,
        slateId,
      ]
    );

    // Store analysis results
    const analysisEntries = Object.entries(analysis).filter(([key]) => key !== 'slate_stats');
    for (const [key, value] of analysisEntries) {
      const analysisId = uuid();
      await execute(
        `INSERT INTO slate_analysis (id, slate_id, analysis_type, analysis_json) VALUES (?, ?, ?, ?)`,
        [analysisId, slateId, key, JSON.stringify(value)]
      );
    }

    return NextResponse.json({
      success: true,
      slate_id: slateId,
      players_imported: playerNames.length + etrData.filter((e) => !allPlayerNames.has(e.golfer)).length,
      lineups_imported: lineupsImported,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
