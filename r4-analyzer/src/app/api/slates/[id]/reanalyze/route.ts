import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';
import { runFullAnalysis } from '@/lib/analysis';
import type { SlatePlayer, SlateLineup } from '@/types';

/**
 * POST /api/slates/[id]/reanalyze
 * Re-runs the analysis engine on existing slate data
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;

    // Fetch players and lineups
    const [playersRes, lineupsRes] = await Promise.all([
      supabaseAdmin.from('slate_players').select('*').eq('slate_id', id),
      supabaseAdmin.from('slate_lineups').select('*').eq('slate_id', id).order('rank', { ascending: true }),
    ]);

    if (!playersRes.data || playersRes.data.length === 0) {
      return NextResponse.json({ error: 'No player data found for this slate' }, { status: 404 });
    }

    const analysis = runFullAnalysis(
      playersRes.data as SlatePlayer[],
      (lineupsRes.data ?? []) as SlateLineup[]
    );

    // Update slate with computed stats
    await supabaseAdmin
      .from('slates')
      .update({
        slate_type: analysis.slate_stats.slate_type,
        avg_r4_score: analysis.slate_stats.avg_r4_score,
        under_par_pct: analysis.slate_stats.under_par_pct,
        big_rounds: analysis.slate_stats.big_rounds,
      })
      .eq('id', id);

    // Delete old analysis and insert new
    await supabaseAdmin.from('slate_analysis').delete().eq('slate_id', id);

    const analysisRecords = Object.entries(analysis)
      .filter(([key]) => key !== 'slate_stats')
      .map(([key, value]) => ({
        slate_id: id,
        analysis_type: key,
        analysis_json: value,
      }));

    await supabaseAdmin.from('slate_analysis').insert(analysisRecords);

    return NextResponse.json({ success: true, analysis });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
