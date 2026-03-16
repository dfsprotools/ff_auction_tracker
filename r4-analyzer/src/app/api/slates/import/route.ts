import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';
import { parseDKContest, parseETRProjections, teeTimeToMinutes } from '@/lib/parsers';
import { runFullAnalysis } from '@/lib/analysis';
import type { SlatePlayer, SlateLineup } from '@/types';

/**
 * POST /api/slates/import
 * Body: {
 *   tournament: string,
 *   course?: string,
 *   date: string,
 *   contest_type?: string,
 *   dk_csv: string,       // Raw DK contest CSV text
 *   etr_csv?: string,     // Raw ETR projections CSV text
 *   weather_notes?: string,
 *   strategy_notes?: string,
 * }
 */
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
    const { data: slate, error: slateError } = await supabaseAdmin
      .from('slates')
      .insert({
        tournament,
        course,
        date,
        contest_type,
        total_entries: dkData.lineups.length,
        weather_notes,
        strategy_notes,
      })
      .select()
      .single();

    if (slateError || !slate) {
      return NextResponse.json(
        { error: slateError?.message || 'Failed to create slate' },
        { status: 500 }
      );
    }

    // Build ETR lookup by golfer name
    const etrMap = new Map(etrData.map((e) => [e.golfer, e]));

    // Build player records - merge DK actuals with ETR projections
    const playerNames = Object.keys(dkData.playerMap);
    const playerRecords = playerNames.map((name) => {
      const dk = dkData.playerMap[name];
      const etr = etrMap.get(name);

      const record: Record<string, unknown> = {
        slate_id: slate.id,
        player_name: name,
        actual_dk_points: dk.actual_dk_points,
        actual_ownership: dk.actual_ownership,
      };

      if (etr) {
        record.dk_salary = etr.salary;
        record.tee_time = etr.tee_time;
        record.tee_time_minutes = teeTimeToMinutes(etr.tee_time);
        record.etr_projection = etr.points;
        record.pre_contest_ownership = etr.ownership;
        record.r3_score = etr.current_score;
      }

      return record;
    });

    // Also add ETR-only players not in DK results
    for (const etr of etrData) {
      if (!dkData.playerMap[etr.golfer]) {
        playerRecords.push({
          slate_id: slate.id,
          player_name: etr.golfer,
          dk_salary: etr.salary,
          tee_time: etr.tee_time,
          tee_time_minutes: teeTimeToMinutes(etr.tee_time),
          etr_projection: etr.points,
          pre_contest_ownership: etr.ownership,
          r3_score: etr.current_score,
        });
      }
    }

    // Insert players
    const { error: playersError } = await supabaseAdmin
      .from('slate_players')
      .insert(playerRecords);

    if (playersError) {
      // Clean up slate on failure
      await supabaseAdmin.from('slates').delete().eq('id', slate.id);
      return NextResponse.json({ error: playersError.message }, { status: 500 });
    }

    // Insert lineups
    const lineupRecords = dkData.lineups.map((lu) => ({
      slate_id: slate.id,
      rank: lu.rank,
      entry_name: lu.entryName,
      entry_id: lu.entryId,
      total_points: lu.points,
      players: lu.players,
    }));

    if (lineupRecords.length > 0) {
      const { error: lineupsError } = await supabaseAdmin
        .from('slate_lineups')
        .insert(lineupRecords);

      if (lineupsError) {
        console.error('Lineup insert error:', lineupsError.message);
        // Don't fail the whole import for lineup errors
      }
    }

    // Fetch inserted players to run analysis
    const { data: insertedPlayers } = await supabaseAdmin
      .from('slate_players')
      .select('*')
      .eq('slate_id', slate.id);

    const { data: insertedLineups } = await supabaseAdmin
      .from('slate_lineups')
      .select('*')
      .eq('slate_id', slate.id)
      .order('rank', { ascending: true });

    // Run analysis
    if (insertedPlayers && insertedLineups) {
      const analysis = runFullAnalysis(
        insertedPlayers as SlatePlayer[],
        insertedLineups as SlateLineup[]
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
        .eq('id', slate.id);

      // Store analysis
      const analysisRecords = [
        { slate_id: slate.id, analysis_type: 'sg_predictors', analysis_json: analysis.sg_predictors },
        { slate_id: slate.id, analysis_type: 'sg_persistence', analysis_json: analysis.sg_persistence },
        { slate_id: slate.id, analysis_type: 'projection_accuracy', analysis_json: analysis.projection_accuracy },
        { slate_id: slate.id, analysis_type: 'ownership_tiers', analysis_json: analysis.ownership_tiers },
        { slate_id: slate.id, analysis_type: 'winning_construction', analysis_json: analysis.winning_construction },
        { slate_id: slate.id, analysis_type: 'comebackers', analysis_json: analysis.comebackers },
        { slate_id: slate.id, analysis_type: 'smash_profile', analysis_json: analysis.smash_profile },
        { slate_id: slate.id, analysis_type: 'tee_time_splits', analysis_json: analysis.tee_time_splits },
        { slate_id: slate.id, analysis_type: 'leaderboard_analysis', analysis_json: analysis.leaderboard_analysis },
        { slate_id: slate.id, analysis_type: 'player_frequency', analysis_json: analysis.player_frequency },
        { slate_id: slate.id, analysis_type: 'value_analysis', analysis_json: analysis.value_analysis },
      ];

      await supabaseAdmin.from('slate_analysis').insert(analysisRecords);
    }

    return NextResponse.json({
      success: true,
      slate_id: slate.id,
      players_imported: playerRecords.length,
      lineups_imported: lineupRecords.length,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
