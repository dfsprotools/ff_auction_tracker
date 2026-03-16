import { NextRequest, NextResponse } from 'next/server';
import { getRoundData, getHistoricalDFSData, getHistoricalEventData } from '@/lib/datagolf';
import { supabaseAdmin } from '@/lib/supabase';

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

/**
 * POST /api/datagolf/backfill
 * Body: { event_id, year, slate_id }
 * Pulls all data from DataGolf for a given event and enriches the slate_players table
 */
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

    // Separate R3 and R4 data
    const r3Data = roundData.filter((r) => r.round_num === 3);
    const r4Data = roundData.filter((r) => r.round_num === 4);

    // Compute R3 positions: sum scores for rounds 1-3, rank players
    const r123Data = roundData.filter((r) => r.round_num <= 3);
    const playerScores = new Map<string, { total: number; dg_id: number }>();
    for (const row of r123Data) {
      const name = row.player_name;
      const existing = playerScores.get(name) || { total: 0, dg_id: row.dg_id };
      existing.total += row.round_score - (row.course_par || 72);
      existing.dg_id = row.dg_id;
      playerScores.set(name, existing);
    }

    // Only include players who played R4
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
      // Count ties at this score
      const tiedCount = scoredPlayers.filter(([, s]) => s.total === scoredPlayers[i][1].total).length;
      const posStr = tiedCount > 1 ? `T${rank}` : `${rank}`;
      positionMap.set(scoredPlayers[i][0], { pos: posStr, posNum: rank });
    }

    // Build R3 SG lookup
    const r3SGMap = new Map<string, RoundRow>();
    for (const row of r3Data) {
      r3SGMap.set(row.player_name, row);
    }

    // Build R4 SG lookup
    const r4SGMap = new Map<string, RoundRow>();
    for (const row of r4Data) {
      r4SGMap.set(row.player_name, row);
    }

    // Build all-rounds data
    const allRoundsMap = new Map<string, Record<string, unknown>[]>();
    for (const row of roundData) {
      if (!allRoundsMap.has(row.player_name)) allRoundsMap.set(row.player_name, []);
      allRoundsMap.get(row.player_name)!.push(row as unknown as Record<string, unknown>);
    }

    // Try to get DFS data too
    let dfsMap = new Map<string, { dk_salary: number; dk_points: number }>();
    try {
      const dfsData = (await getHistoricalDFSData(event_id, year)) as {
        player_name: string;
        salary: number;
        fantasy_points: number;
      }[];
      for (const row of dfsData) {
        dfsMap.set(row.player_name, {
          dk_salary: row.salary,
          dk_points: row.fantasy_points,
        });
      }
    } catch {
      // DFS data may not be available for all events
    }

    // Get existing players for this slate
    const { data: existingPlayers } = await supabaseAdmin
      .from('slate_players')
      .select('player_name')
      .eq('slate_id', slate_id);

    const existingNames = new Set((existingPlayers ?? []).map((p: { player_name: string }) => p.player_name));

    // Build upsert data
    const upsertData = [];
    for (const [name, scoreData] of playerScores) {
      if (!r4Players.has(name)) continue;

      const pos = positionMap.get(name);
      const r3 = r3SGMap.get(name);
      const r4 = r4SGMap.get(name);
      const dfs = dfsMap.get(name);
      const r4ScoreVsPar = r4 ? r4.round_score - (r4.course_par || 72) : null;

      const playerData: Record<string, unknown> = {
        slate_id,
        player_name: name,
        dg_id: scoreData.dg_id,
        r3_position: pos?.pos,
        r3_position_num: pos?.posNum,
        r3_score: scoreData.total,
        r3_sg_total: r3?.sg_total,
        r3_sg_putt: r3?.sg_putt,
        r3_sg_arg: r3?.sg_arg,
        r3_sg_app: r3?.sg_app,
        r3_sg_ott: r3?.sg_ott,
        r3_sg_t2g: r3?.sg_t2g,
        r3_gir: r3?.gir,
        r3_accuracy: r3?.driving_acc,
        r3_distance: r3?.driving_dist,
        r4_score: r4ScoreVsPar,
        r4_sg_total: r4?.sg_total,
        r4_sg_putt: r4?.sg_putt,
        r4_sg_app: r4?.sg_app,
        r4_sg_ott: r4?.sg_ott,
        r4_sg_t2g: r4?.sg_t2g,
        r4_final_position: r4?.fin_text,
        all_rounds: allRoundsMap.get(name) || [],
      };

      // Add DFS data if available
      if (dfs) {
        playerData.dk_salary = dfs.dk_salary;
        // Only set if not already set from DK contest CSV
        if (!existingNames.has(name)) {
          playerData.actual_dk_points = dfs.dk_points;
        }
      }

      upsertData.push(playerData);
    }

    // Upsert players
    if (upsertData.length > 0) {
      const { error } = await supabaseAdmin
        .from('slate_players')
        .upsert(upsertData, { onConflict: 'slate_id,player_name' });

      if (error) {
        return NextResponse.json({ error: error.message }, { status: 500 });
      }
    }

    // Compute leader gap
    const positions = [...positionMap.values()].sort((a, b) => a.posNum - b.posNum);
    const leaderGap = positions.length >= 2
      ? scoredPlayers[1]?.[1].total - scoredPlayers[0]?.[1].total
      : 0;

    // Update slate with leader gap
    await supabaseAdmin
      .from('slates')
      .update({ leader_gap: leaderGap })
      .eq('id', slate_id);

    return NextResponse.json({
      success: true,
      players_updated: upsertData.length,
      leader_gap: leaderGap,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
