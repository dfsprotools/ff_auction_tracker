import { NextRequest, NextResponse } from 'next/server';
import { getRoundData, getHistoricalDFSData } from '@/lib/datagolf';
import { query, execute, uuid } from '@/lib/db';
import { RowDataPacket } from 'mysql2/promise';

interface RoundRow {
  player_name: string;
  dg_id: number;
  round_num: number;
  course_name: string;
  course_par: number;
  round_score: number;
  sg_total: number | null;
  sg_putt: number | null;
  sg_arg: number | null;
  sg_app: number | null;
  sg_ott: number | null;
  sg_t2g: number | null;
  driving_dist: number | null;
  driving_acc: number | null;
  gir: number | null;
  fin_text: string | null;
  start_time: string | null;
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { event_id, year, slate_id } = body;

    if (!event_id || !year || !slate_id) {
      return NextResponse.json(
        { error: 'event_id, year, and slate_id are required' },
        { status: 400 }
      );
    }

    // Fetch round data from DataGolf
    const roundData = (await getRoundData(event_id, year)) as RoundRow[];

    const r3Data = roundData.filter((r) => r.round_num === 3);
    const r4Data = roundData.filter((r) => r.round_num === 4);

    // Compute R3 positions
    const r123Data = roundData.filter((r) => r.round_num <= 3);
    const playerScores = new Map<string, { total: number; dg_id: number }>();
    for (const row of r123Data) {
      const existing = playerScores.get(row.player_name) || { total: 0, dg_id: row.dg_id };
      existing.total += row.round_score - (row.course_par || 72);
      existing.dg_id = row.dg_id;
      playerScores.set(row.player_name, existing);
    }

    const r4Players = new Set(r4Data.map((r) => r.player_name));
    const scoredPlayers = [...playerScores.entries()]
      .filter(([name]) => r4Players.has(name))
      .sort(([, a], [, b]) => a.total - b.total);

    // Assign positions with ties
    const positionMap = new Map<string, { pos: string; posNum: number }>();
    let rank = 1;
    for (let i = 0; i < scoredPlayers.length; i++) {
      if (i > 0 && scoredPlayers[i][1].total > scoredPlayers[i - 1][1].total) {
        rank = i + 1;
      }
      const tiedCount = scoredPlayers.filter(([, s]) => s.total === scoredPlayers[i][1].total).length;
      const posStr = tiedCount > 1 ? `T${rank}` : `${rank}`;
      positionMap.set(scoredPlayers[i][0], { pos: posStr, posNum: rank });
    }

    // Build R3/R4 SG lookups
    const r3SGMap = new Map<string, RoundRow>();
    for (const row of r3Data) r3SGMap.set(row.player_name, row);
    const r4SGMap = new Map<string, RoundRow>();
    for (const row of r4Data) r4SGMap.set(row.player_name, row);

    // Build all-rounds data
    const allRoundsMap = new Map<string, Record<string, unknown>[]>();
    for (const row of roundData) {
      if (!allRoundsMap.has(row.player_name)) allRoundsMap.set(row.player_name, []);
      allRoundsMap.get(row.player_name)!.push(row as unknown as Record<string, unknown>);
    }

    // Try DFS data
    let dfsMap = new Map<string, { dk_salary: number; dk_points: number }>();
    try {
      const dfsData = (await getHistoricalDFSData(event_id, year)) as {
        player_name: string; salary: number; fantasy_points: number;
      }[];
      for (const row of dfsData) {
        dfsMap.set(row.player_name, { dk_salary: row.salary, dk_points: row.fantasy_points });
      }
    } catch { /* DFS data may not be available */ }

    // Get existing players for this slate
    const existingPlayers = await query<RowDataPacket[]>(
      'SELECT player_name FROM slate_players WHERE slate_id = ?',
      [slate_id]
    );
    const existingNames = new Set(existingPlayers.map((p) => p.player_name));

    let updatedCount = 0;
    for (const [name, scoreData] of playerScores) {
      if (!r4Players.has(name)) continue;

      const pos = positionMap.get(name);
      const r3 = r3SGMap.get(name);
      const r4 = r4SGMap.get(name);
      const dfs = dfsMap.get(name);
      const r4ScoreVsPar = r4 ? r4.round_score - (r4.course_par || 72) : null;

      if (existingNames.has(name)) {
        // UPDATE existing player
        await execute(
          `UPDATE slate_players SET
            dg_id = ?, r3_position = ?, r3_position_num = ?, r3_score = ?,
            r3_sg_total = ?, r3_sg_putt = ?, r3_sg_arg = ?, r3_sg_app = ?,
            r3_sg_ott = ?, r3_sg_t2g = ?, r3_gir = ?, r3_accuracy = ?, r3_distance = ?,
            r4_score = ?, r4_sg_total = ?, r4_sg_putt = ?, r4_sg_app = ?,
            r4_sg_ott = ?, r4_sg_t2g = ?, r4_final_position = ?,
            all_rounds = ?
           WHERE slate_id = ? AND player_name = ?`,
          [
            scoreData.dg_id, pos?.pos, pos?.posNum, scoreData.total,
            r3?.sg_total, r3?.sg_putt, r3?.sg_arg, r3?.sg_app,
            r3?.sg_ott, r3?.sg_t2g, r3?.gir, r3?.driving_acc, r3?.driving_dist,
            r4ScoreVsPar, r4?.sg_total, r4?.sg_putt, r4?.sg_app,
            r4?.sg_ott, r4?.sg_t2g, r4?.fin_text,
            JSON.stringify(allRoundsMap.get(name) || []),
            slate_id, name,
          ]
        );
      } else {
        // INSERT new player
        const playerId = uuid();
        await execute(
          `INSERT INTO slate_players (id, slate_id, player_name, dg_id,
            r3_position, r3_position_num, r3_score,
            r3_sg_total, r3_sg_putt, r3_sg_arg, r3_sg_app, r3_sg_ott, r3_sg_t2g,
            r3_gir, r3_accuracy, r3_distance,
            r4_score, r4_sg_total, r4_sg_putt, r4_sg_app, r4_sg_ott, r4_sg_t2g,
            r4_final_position, dk_salary, actual_dk_points, all_rounds)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            playerId, slate_id, name, scoreData.dg_id,
            pos?.pos, pos?.posNum, scoreData.total,
            r3?.sg_total, r3?.sg_putt, r3?.sg_arg, r3?.sg_app, r3?.sg_ott, r3?.sg_t2g,
            r3?.gir, r3?.driving_acc, r3?.driving_dist,
            r4ScoreVsPar, r4?.sg_total, r4?.sg_putt, r4?.sg_app, r4?.sg_ott, r4?.sg_t2g,
            r4?.fin_text, dfs?.dk_salary || null, dfs?.dk_points || null,
            JSON.stringify(allRoundsMap.get(name) || []),
          ]
        );
      }
      updatedCount++;
    }

    // Compute leader gap
    const leaderGap = scoredPlayers.length >= 2
      ? scoredPlayers[1][1].total - scoredPlayers[0][1].total
      : 0;

    await execute('UPDATE slates SET leader_gap = ? WHERE id = ?', [leaderGap, slate_id]);

    return NextResponse.json({
      success: true,
      players_updated: updatedCount,
      leader_gap: leaderGap,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
