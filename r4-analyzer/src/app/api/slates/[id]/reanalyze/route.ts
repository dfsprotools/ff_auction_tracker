import { NextRequest, NextResponse } from 'next/server';
import { query, execute, uuid } from '@/lib/db';
import { RowDataPacket } from 'mysql2/promise';
import { runFullAnalysis } from '@/lib/analysis';
import type { SlatePlayer, SlateLineup } from '@/types';

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;

    const [playerRows, lineupRows] = await Promise.all([
      query<RowDataPacket[]>('SELECT * FROM slate_players WHERE slate_id = ?', [id]),
      query<RowDataPacket[]>(
        'SELECT * FROM slate_lineups WHERE slate_id = ? ORDER BY `rank` ASC',
        [id]
      ),
    ]);

    if (playerRows.length === 0) {
      return NextResponse.json({ error: 'No player data found for this slate' }, { status: 404 });
    }

    // Parse lineup players from JSON
    const parsedLineups = lineupRows.map((lu) => ({
      ...lu,
      players: typeof lu.players === 'string' ? JSON.parse(lu.players) : lu.players ?? [],
    }));

    const analysis = runFullAnalysis(
      playerRows as unknown as SlatePlayer[],
      parsedLineups as unknown as SlateLineup[]
    );

    // Update slate stats
    await execute(
      `UPDATE slates SET slate_type = ?, avg_r4_score = ?, under_par_pct = ?, big_rounds = ?
       WHERE id = ?`,
      [
        analysis.slate_stats.slate_type,
        analysis.slate_stats.avg_r4_score,
        analysis.slate_stats.under_par_pct,
        analysis.slate_stats.big_rounds,
        id,
      ]
    );

    // Delete old analysis and insert new
    await execute('DELETE FROM slate_analysis WHERE slate_id = ?', [id]);

    const analysisEntries = Object.entries(analysis).filter(([key]) => key !== 'slate_stats');
    for (const [key, value] of analysisEntries) {
      const analysisId = uuid();
      await execute(
        `INSERT INTO slate_analysis (id, slate_id, analysis_type, analysis_json) VALUES (?, ?, ?, ?)`,
        [analysisId, id, key, JSON.stringify(value)]
      );
    }

    return NextResponse.json({ success: true, analysis });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
