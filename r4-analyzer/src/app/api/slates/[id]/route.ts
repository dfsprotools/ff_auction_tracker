import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';

// GET /api/slates/[id] - Get full slate detail with players, lineups, and analysis
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;

    // Fetch slate, players, lineups, and analysis in parallel
    const [slateRes, playersRes, lineupsRes, analysisRes] = await Promise.all([
      supabaseAdmin.from('slates').select('*').eq('id', id).single(),
      supabaseAdmin.from('slate_players').select('*').eq('slate_id', id).order('r3_position_num', { ascending: true }),
      supabaseAdmin.from('slate_lineups').select('*').eq('slate_id', id).order('rank', { ascending: true }),
      supabaseAdmin.from('slate_analysis').select('*').eq('slate_id', id),
    ]);

    if (slateRes.error) {
      return NextResponse.json({ error: slateRes.error.message }, { status: 404 });
    }

    // Convert analysis array to keyed object
    const analysisMap: Record<string, unknown> = {};
    for (const a of analysisRes.data ?? []) {
      if (a.analysis_type) {
        analysisMap[a.analysis_type] = a.analysis_json;
      }
    }

    return NextResponse.json({
      slate: slateRes.data,
      players: playersRes.data ?? [],
      lineups: lineupsRes.data ?? [],
      analysis: analysisMap,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

// DELETE /api/slates/[id] - Delete a slate
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;

    const { error } = await supabaseAdmin
      .from('slates')
      .delete()
      .eq('id', id);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
