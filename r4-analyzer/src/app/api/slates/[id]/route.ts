import { NextRequest, NextResponse } from 'next/server';
import { query, execute } from '@/lib/db';
import { RowDataPacket } from 'mysql2/promise';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;

    const [slateRows, playerRows, lineupRows, analysisRows] = await Promise.all([
      query<RowDataPacket[]>('SELECT * FROM slates WHERE id = ?', [id]),
      query<RowDataPacket[]>(
        'SELECT * FROM slate_players WHERE slate_id = ? ORDER BY r3_position_num ASC',
        [id]
      ),
      query<RowDataPacket[]>(
        'SELECT * FROM slate_lineups WHERE slate_id = ? ORDER BY `rank` ASC',
        [id]
      ),
      query<RowDataPacket[]>(
        'SELECT * FROM slate_analysis WHERE slate_id = ?',
        [id]
      ),
    ]);

    if (slateRows.length === 0) {
      return NextResponse.json({ error: 'Slate not found' }, { status: 404 });
    }

    // Parse JSON fields in lineups (players stored as JSON in MySQL)
    const lineups = lineupRows.map((lu) => ({
      ...lu,
      players: typeof lu.players === 'string' ? JSON.parse(lu.players) : lu.players ?? [],
    }));

    // Convert analysis array to keyed object
    const analysisMap: Record<string, unknown> = {};
    for (const a of analysisRows) {
      if (a.analysis_type) {
        const json = typeof a.analysis_json === 'string'
          ? JSON.parse(a.analysis_json)
          : a.analysis_json;
        analysisMap[a.analysis_type] = json;
      }
    }

    return NextResponse.json({
      slate: slateRows[0],
      players: playerRows,
      lineups,
      analysis: analysisMap,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    await execute('DELETE FROM slates WHERE id = ?', [id]);
    return NextResponse.json({ success: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
