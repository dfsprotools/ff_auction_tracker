'use client';

import { useState, useEffect, use } from 'react';
import MetricCard from '@/components/MetricCard';
import CorrelationBar from '@/components/CorrelationBar';
import DataTable from '@/components/DataTable';
import type { Slate, SlatePlayer, SlateLineup } from '@/types';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnalysisMap = Record<string, any>;

const TABS = ['Summary', 'SG Predictors', 'Leaderboard', 'Ownership', 'Value', 'Construction', 'Projections', 'Comebackers'];

export default function SlateDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [slate, setSlate] = useState<Slate | null>(null);
  const [players, setPlayers] = useState<SlatePlayer[]>([]);
  const [lineups, setLineups] = useState<SlateLineup[]>([]);
  const [analysis, setAnalysis] = useState<AnalysisMap>({});
  const [activeTab, setActiveTab] = useState('Summary');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch(`/api/slates/${id}`)
      .then((res) => res.json())
      .then((data) => {
        setSlate(data.slate);
        setPlayers(data.players || []);
        setLineups(data.lineups || []);
        setAnalysis(data.analysis || {});
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, [id]);

  if (loading) {
    return <div className="text-center text-[#64748b] py-20">Loading slate data...</div>;
  }

  if (!slate) {
    return <div className="text-center text-[#f87171] py-20">Slate not found</div>;
  }

  const slateTypeColor = (type: string | null) => {
    switch (type) {
      case 'birdiefest': return '#4ade80';
      case 'moderate': return '#38bdf8';
      case 'grind': return '#fb923c';
      case 'brutal': return '#f87171';
      default: return '#64748b';
    }
  };

  return (
    <div>
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <a href="/" className="text-[#64748b] text-sm hover:text-[#4ade80] mb-1 inline-block">&larr; Dashboard</a>
          <h1 className="text-2xl font-bold">{slate.tournament}</h1>
          <div className="flex items-center gap-3 mt-1">
            <span className="text-[#64748b] text-sm">{slate.course} &middot; {slate.date}</span>
            <span
              className="text-[11px] font-semibold uppercase px-2 py-0.5 rounded"
              style={{
                color: slateTypeColor(slate.slate_type),
                backgroundColor: slateTypeColor(slate.slate_type) + '15',
              }}
            >
              {slate.slate_type}
            </span>
          </div>
        </div>
        <button
          onClick={() => {
            fetch(`/api/slates/${id}/reanalyze`, { method: 'POST' })
              .then((res) => res.json())
              .then(() => window.location.reload());
          }}
          className="bg-[#1e2130] text-[#e2e8f0] px-4 py-2 rounded-lg text-sm font-semibold hover:bg-[#2a2d3a] transition-colors"
        >
          Re-analyze
        </button>
      </div>

      {/* Quick Stats */}
      <div className="grid grid-cols-6 gap-3 mb-6">
        <MetricCard label="Avg R4 Score" value={slate.avg_r4_score?.toFixed(2) ?? '—'} color="#38bdf8" />
        <MetricCard label="Under Par %" value={slate.under_par_pct != null ? `${(slate.under_par_pct * 100).toFixed(0)}%` : '—'} color="#4ade80" />
        <MetricCard label="Big Rounds" value={slate.big_rounds ?? '—'} subtitle="5-under or better" color="#fb923c" />
        <MetricCard label="Leader Gap" value={slate.leader_gap ?? '—'} subtitle="shots" color="#a78bfa" />
        <MetricCard label="Top 10" value={slate.top10_count ?? players.filter(p => (p.r3_position_num ?? 99) <= 10).length} color="#38bdf8" />
        <MetricCard label="Entries" value={slate.total_entries ?? lineups.length} color="#64748b" />
      </div>

      {/* Tabs */}
      <div className="flex border-b border-[#1e2130] mb-6">
        {TABS.map((tab) => (
          <button
            key={tab}
            className={`tab ${activeTab === tab ? 'active' : ''}`}
            onClick={() => setActiveTab(tab)}
          >
            {tab}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      {activeTab === 'Summary' && (
        <SummaryTab slate={slate} players={players} analysis={analysis} />
      )}
      {activeTab === 'SG Predictors' && (
        <SGTab analysis={analysis} />
      )}
      {activeTab === 'Leaderboard' && (
        <LeaderboardTab players={players} analysis={analysis} />
      )}
      {activeTab === 'Ownership' && (
        <OwnershipTab players={players} analysis={analysis} />
      )}
      {activeTab === 'Value' && (
        <ValueTab analysis={analysis} />
      )}
      {activeTab === 'Construction' && (
        <ConstructionTab lineups={lineups} analysis={analysis} />
      )}
      {activeTab === 'Projections' && (
        <ProjectionsTab players={players} analysis={analysis} />
      )}
      {activeTab === 'Comebackers' && (
        <CombackersTab analysis={analysis} />
      )}
    </div>
  );
}

// ---- Tab Components ----

function SummaryTab({ slate, players, analysis }: { slate: Slate; players: SlatePlayer[]; analysis: AnalysisMap }) {
  return (
    <div className="space-y-6">
      {/* Notes */}
      {(slate.weather_notes || slate.strategy_notes) && (
        <div className="bg-[#12141a] border border-[#1e2130] rounded-lg p-5">
          {slate.weather_notes && (
            <div className="mb-3">
              <span className="text-[11px] text-[#64748b] uppercase tracking-wider font-semibold">Weather: </span>
              <span className="text-sm">{slate.weather_notes}</span>
            </div>
          )}
          {slate.strategy_notes && (
            <div>
              <span className="text-[11px] text-[#64748b] uppercase tracking-wider font-semibold">Strategy: </span>
              <span className="text-sm">{slate.strategy_notes}</span>
            </div>
          )}
        </div>
      )}

      {/* Player Table */}
      <div className="bg-[#12141a] border border-[#1e2130] rounded-lg overflow-hidden">
        <div className="px-5 py-3 border-b border-[#1e2130]">
          <h3 className="text-sm font-semibold text-[#64748b] uppercase tracking-wider">
            All Players ({players.length})
          </h3>
        </div>
        <DataTable
          data={players as any[]}
          columns={[
            { key: 'player_name', label: 'Player', render: (r) => <span className="font-sans text-[#e2e8f0]">{r.player_name as string}</span> },
            { key: 'r3_position', label: 'R3 Pos' },
            { key: 'dk_salary', label: 'Salary', align: 'right', render: (r) => r.dk_salary ? `$${(r.dk_salary as number).toLocaleString()}` : '—' },
            { key: 'actual_dk_points', label: 'DK Pts', align: 'right', render: (r) => r.actual_dk_points != null ? (r.actual_dk_points as number).toFixed(1) : '—' },
            { key: 'actual_ownership', label: 'Own%', align: 'right', render: (r) => r.actual_ownership != null ? `${(r.actual_ownership as number).toFixed(1)}%` : '—' },
            { key: 'dk_per_1k', label: 'Pts/$1K', align: 'right', render: (r) => r.dk_per_1k != null ? (r.dk_per_1k as number).toFixed(2) : '—' },
            { key: 'leverage_score', label: 'Leverage', align: 'right', render: (r) => r.leverage_score != null ? (r.leverage_score as number).toFixed(1) : '—' },
            { key: 'r4_score', label: 'R4 Score', align: 'right', render: (r) => {
              const score = r.r4_score as number | null;
              if (score == null) return '—';
              const color = score < 0 ? '#4ade80' : score > 0 ? '#f87171' : '#e2e8f0';
              return <span style={{ color }}>{score > 0 ? `+${score}` : score}</span>;
            }},
          ]}
        />
      </div>
    </div>
  );
}

function SGTab({ analysis }: { analysis: AnalysisMap }) {
  const predictors = analysis.sg_predictors as Record<string, number> | undefined;
  const persistence = analysis.sg_persistence as Record<string, number> | undefined;

  return (
    <div className="grid grid-cols-2 gap-6">
      <div className="bg-[#12141a] border border-[#1e2130] rounded-lg p-5">
        <h3 className="text-sm font-semibold text-[#64748b] uppercase tracking-wider mb-4">
          R3 SG → R4 DK Points Correlation
        </h3>
        {predictors ? (
          <div className="space-y-1">
            <CorrelationBar label="SG T2G" value={predictors.sg_t2g_corr_dk ?? 0} />
            <CorrelationBar label="SG BS" value={predictors.sg_bs_corr_dk ?? 0} />
            <CorrelationBar label="SG App" value={predictors.sg_app_corr_dk ?? 0} />
            <CorrelationBar label="SG OTT" value={predictors.sg_ott_corr_dk ?? 0} />
            <CorrelationBar label="SG Putt" value={predictors.sg_putt_corr_dk ?? 0} />
            <CorrelationBar label="GIR" value={predictors.gir_corr_dk ?? 0} />
            <CorrelationBar label="R3 Position" value={predictors.r3_pos_corr_dk ?? 0} />
          </div>
        ) : (
          <div className="text-[#64748b] text-sm">No SG predictor data available</div>
        )}
      </div>

      <div className="bg-[#12141a] border border-[#1e2130] rounded-lg p-5">
        <h3 className="text-sm font-semibold text-[#64748b] uppercase tracking-wider mb-4">
          SG Persistence (R3 → R4)
        </h3>
        {persistence ? (
          <div className="space-y-1">
            <CorrelationBar label="SG Total" value={persistence.sg_total ?? 0} />
            <CorrelationBar label="SG T2G" value={persistence.sg_t2g ?? 0} />
            <CorrelationBar label="SG BS" value={persistence.sg_bs ?? 0} />
            <CorrelationBar label="SG App" value={persistence.sg_app ?? 0} />
            <CorrelationBar label="SG OTT" value={persistence.sg_ott ?? 0} />
            <CorrelationBar label="SG Putt" value={persistence.sg_putt ?? 0} />
          </div>
        ) : (
          <div className="text-[#64748b] text-sm">No persistence data available. Run DataGolf backfill to populate R3/R4 SG data.</div>
        )}
      </div>
    </div>
  );
}

function LeaderboardTab({ players, analysis }: { players: SlatePlayer[]; analysis: AnalysisMap }) {
  const lbAnalysis = analysis.leaderboard_analysis as { buckets?: { label: string; count: number; avg_dk_points: number; avg_ownership: number }[] } | undefined;

  return (
    <div className="space-y-6">
      {lbAnalysis?.buckets && (
        <div className="bg-[#12141a] border border-[#1e2130] rounded-lg overflow-hidden">
          <div className="px-5 py-3 border-b border-[#1e2130]">
            <h3 className="text-sm font-semibold text-[#64748b] uppercase tracking-wider">
              R3 Position Buckets → R4 Performance
            </h3>
          </div>
          <DataTable
            data={lbAnalysis.buckets as any[]}
            columns={[
              { key: 'label', label: 'Position Bucket' },
              { key: 'count', label: 'Players', align: 'right' },
              { key: 'avg_dk_points', label: 'Avg DK Pts', align: 'right', render: (r) => (r.avg_dk_points as number).toFixed(1) },
              { key: 'avg_ownership', label: 'Avg Own%', align: 'right', render: (r) => `${(r.avg_ownership as number).toFixed(1)}%` },
            ]}
          />
        </div>
      )}

      {/* Smash Profile */}
      {analysis.smash_profile && (
        <div className="bg-[#12141a] border border-[#1e2130] rounded-lg p-5">
          <h3 className="text-sm font-semibold text-[#64748b] uppercase tracking-wider mb-4">
            Smash Play Profile: Top 15 DK Scorers vs Rest
          </h3>
          <div className="grid grid-cols-3 gap-4">
            {Object.entries(analysis.smash_profile as Record<string, { top15_avg: number; rest_avg: number; diff: number }>).map(([key, val]) => (
              <div key={key} className="flex justify-between items-center border-b border-[#1e2130] py-2">
                <span className="text-[12px] text-[#64748b]">{key.replace('r3_', 'R3 ').replace('_', ' ')}</span>
                <div className="flex gap-4 font-mono text-[12px]">
                  <span className="text-[#4ade80]">{val.top15_avg?.toFixed(2)}</span>
                  <span className="text-[#64748b]">vs</span>
                  <span className="text-[#f87171]">{val.rest_avg?.toFixed(2)}</span>
                  <span style={{ color: val.diff > 0 ? '#4ade80' : '#f87171' }}>
                    ({val.diff > 0 ? '+' : ''}{val.diff?.toFixed(2)})
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function OwnershipTab({ players, analysis }: { players: SlatePlayer[]; analysis: AnalysisMap }) {
  const tiers = analysis.ownership_tiers as { tier: string; range: string; count: number; avg_dk_points: number; avg_leverage: number; hit_rate: number }[] | undefined;

  return (
    <div className="space-y-6">
      {tiers && (
        <div className="bg-[#12141a] border border-[#1e2130] rounded-lg overflow-hidden">
          <div className="px-5 py-3 border-b border-[#1e2130]">
            <h3 className="text-sm font-semibold text-[#64748b] uppercase tracking-wider">
              Ownership Tier Performance
            </h3>
          </div>
          <DataTable
            data={tiers as any[]}
            columns={[
              { key: 'tier', label: 'Tier' },
              { key: 'range', label: 'Range' },
              { key: 'count', label: 'Players', align: 'right' },
              { key: 'avg_dk_points', label: 'Avg DK Pts', align: 'right', render: (r) => (r.avg_dk_points as number).toFixed(1) },
              { key: 'avg_leverage', label: 'Avg Leverage', align: 'right', render: (r) => (r.avg_leverage as number).toFixed(1) },
              { key: 'hit_rate', label: 'Hit Rate', align: 'right', render: (r) => `${((r.hit_rate as number) * 100).toFixed(0)}%` },
            ]}
          />
        </div>
      )}

      {/* Chalk Busts */}
      <div className="bg-[#12141a] border border-[#1e2130] rounded-lg overflow-hidden">
        <div className="px-5 py-3 border-b border-[#1e2130]">
          <h3 className="text-sm font-semibold text-[#64748b] uppercase tracking-wider">
            Chalk Busts (30%+ Owned, Below Median DK)
          </h3>
        </div>
        <DataTable
          data={
            players
              .filter((p) => (p.actual_ownership ?? 0) >= 30)
              .sort((a, b) => (a.actual_dk_points ?? 0) - (b.actual_dk_points ?? 0)) as any[]
          }
          columns={[
            { key: 'player_name', label: 'Player', render: (r) => <span className="font-sans">{r.player_name as string}</span> },
            { key: 'actual_ownership', label: 'Own%', align: 'right', render: (r) => `${(r.actual_ownership as number).toFixed(1)}%` },
            { key: 'actual_dk_points', label: 'DK Pts', align: 'right', render: (r) => (r.actual_dk_points as number)?.toFixed(1) ?? '—' },
            { key: 'r3_position', label: 'R3 Pos' },
          ]}
        />
      </div>
    </div>
  );
}

function ValueTab({ analysis }: { analysis: AnalysisMap }) {
  const valueData = analysis.value_analysis as { player_name: string; dk_salary: number; actual_dk_points: number; dk_per_1k: number; actual_ownership: number; leverage_score: number }[] | undefined;

  return (
    <div className="bg-[#12141a] border border-[#1e2130] rounded-lg overflow-hidden">
      <div className="px-5 py-3 border-b border-[#1e2130]">
        <h3 className="text-sm font-semibold text-[#64748b] uppercase tracking-wider">
          Value &amp; Leverage Rankings
        </h3>
      </div>
      {valueData ? (
        <DataTable
          data={valueData as any[]}
          columns={[
            { key: 'player_name', label: 'Player', render: (r) => <span className="font-sans">{r.player_name as string}</span> },
            { key: 'dk_salary', label: 'Salary', align: 'right', render: (r) => `$${(r.dk_salary as number).toLocaleString()}` },
            { key: 'actual_dk_points', label: 'DK Pts', align: 'right', render: (r) => (r.actual_dk_points as number).toFixed(1) },
            { key: 'dk_per_1k', label: 'Pts/$1K', align: 'right', render: (r) => (r.dk_per_1k as number).toFixed(2) },
            { key: 'actual_ownership', label: 'Own%', align: 'right', render: (r) => `${(r.actual_ownership as number).toFixed(1)}%` },
            { key: 'leverage_score', label: 'Leverage', align: 'right', render: (r) => {
              const val = r.leverage_score as number;
              const color = val > 50 ? '#4ade80' : val > 30 ? '#38bdf8' : '#64748b';
              return <span style={{ color }}>{val.toFixed(1)}</span>;
            }},
          ]}
          maxRows={30}
        />
      ) : (
        <div className="p-8 text-center text-[#64748b] text-sm">No value data available</div>
      )}
    </div>
  );
}

function ConstructionTab({ lineups, analysis }: { lineups: SlateLineup[]; analysis: AnalysisMap }) {
  const construction = analysis.winning_construction as Record<string, number> | undefined;
  const frequency = analysis.player_frequency as { player_name: string; count: number; pct: number }[] | undefined;

  return (
    <div className="space-y-6">
      {construction && (
        <div className="grid grid-cols-4 gap-4">
          <MetricCard label="Avg LB Count" value={(construction.lb_count ?? 0).toFixed(1)} color="#4ade80" />
          <MetricCard label="Avg Top 6" value={(construction.top6_count ?? 0).toFixed(1)} color="#38bdf8" />
          <MetricCard label="Sum Ownership" value={(construction.sum_ownership ?? 0).toFixed(1)} color="#fb923c" />
          <MetricCard label="Off-Board" value={(construction.off_board_count ?? 0).toFixed(1)} color="#a78bfa" />
        </div>
      )}

      {frequency && (
        <div className="bg-[#12141a] border border-[#1e2130] rounded-lg overflow-hidden">
          <div className="px-5 py-3 border-b border-[#1e2130]">
            <h3 className="text-sm font-semibold text-[#64748b] uppercase tracking-wider">
              Player Frequency in Top 10 Lineups
            </h3>
          </div>
          <DataTable
            data={frequency as any[]}
            columns={[
              { key: 'player_name', label: 'Player', render: (r) => <span className="font-sans">{r.player_name as string}</span> },
              { key: 'count', label: 'Appearances', align: 'right' },
              { key: 'pct', label: 'Rate', align: 'right', render: (r) => `${((r.pct as number) * 100).toFixed(0)}%` },
            ]}
          />
        </div>
      )}

      {/* Top Lineups */}
      <div className="bg-[#12141a] border border-[#1e2130] rounded-lg overflow-hidden">
        <div className="px-5 py-3 border-b border-[#1e2130]">
          <h3 className="text-sm font-semibold text-[#64748b] uppercase tracking-wider">
            Top 10 Lineups
          </h3>
        </div>
        <DataTable
          data={lineups.slice(0, 10) as any[]}
          columns={[
            { key: 'rank', label: '#', width: '40px' },
            { key: 'entry_name', label: 'Entry' },
            { key: 'total_points', label: 'Points', align: 'right', render: (r) => (r.total_points as number)?.toFixed(2) ?? '—' },
            { key: 'players', label: 'Players', render: (r) => (r.players as string[])?.join(' | ') ?? '—' },
          ]}
        />
      </div>
    </div>
  );
}

function ProjectionsTab({ players, analysis }: { players: SlatePlayer[]; analysis: AnalysisMap }) {
  const projAccuracy = analysis.projection_accuracy as { user: { mae: number; corr: number }; etr: { mae: number; corr: number }; dg: { mae: number; corr: number } } | undefined;

  return (
    <div className="space-y-6">
      {projAccuracy && (
        <div className="grid grid-cols-3 gap-4">
          <div className="bg-[#12141a] border border-[#1e2130] rounded-lg p-5">
            <h4 className="text-[11px] text-[#64748b] uppercase tracking-wider font-semibold mb-3">My Projections</h4>
            <div className="space-y-2">
              <div className="flex justify-between"><span className="text-[#64748b] text-sm">MAE</span><span className="font-mono">{projAccuracy.user.mae?.toFixed(2) ?? '—'}</span></div>
              <div className="flex justify-between"><span className="text-[#64748b] text-sm">Correlation</span><span className="font-mono">{projAccuracy.user.corr?.toFixed(3) ?? '—'}</span></div>
            </div>
          </div>
          <div className="bg-[#12141a] border border-[#1e2130] rounded-lg p-5">
            <h4 className="text-[11px] text-[#64748b] uppercase tracking-wider font-semibold mb-3">ETR Projections</h4>
            <div className="space-y-2">
              <div className="flex justify-between"><span className="text-[#64748b] text-sm">MAE</span><span className="font-mono">{projAccuracy.etr.mae?.toFixed(2) ?? '—'}</span></div>
              <div className="flex justify-between"><span className="text-[#64748b] text-sm">Correlation</span><span className="font-mono">{projAccuracy.etr.corr?.toFixed(3) ?? '—'}</span></div>
            </div>
          </div>
          <div className="bg-[#12141a] border border-[#1e2130] rounded-lg p-5">
            <h4 className="text-[11px] text-[#38bdf8] uppercase tracking-wider font-semibold mb-3">DataGolf Projections</h4>
            <div className="space-y-2">
              <div className="flex justify-between"><span className="text-[#64748b] text-sm">MAE</span><span className="font-mono">{projAccuracy.dg.mae?.toFixed(2) ?? '—'}</span></div>
              <div className="flex justify-between"><span className="text-[#64748b] text-sm">Correlation</span><span className="font-mono text-[#4ade80]">{projAccuracy.dg.corr?.toFixed(3) ?? '—'}</span></div>
            </div>
          </div>
        </div>
      )}

      {/* Player projections vs actuals */}
      <div className="bg-[#12141a] border border-[#1e2130] rounded-lg overflow-hidden">
        <div className="px-5 py-3 border-b border-[#1e2130]">
          <h3 className="text-sm font-semibold text-[#64748b] uppercase tracking-wider">
            Projections vs Actuals
          </h3>
        </div>
        <DataTable
          data={
            players
              .filter((p) => p.actual_dk_points != null)
              .sort((a, b) => (b.actual_dk_points ?? 0) - (a.actual_dk_points ?? 0)) as any[]
          }
          columns={[
            { key: 'player_name', label: 'Player', render: (r) => <span className="font-sans">{r.player_name as string}</span> },
            { key: 'etr_projection', label: 'ETR Proj', align: 'right', render: (r) => r.etr_projection != null ? (r.etr_projection as number).toFixed(1) : '—' },
            { key: 'dg_projection', label: 'DG Proj', align: 'right', render: (r) => r.dg_projection != null ? (r.dg_projection as number).toFixed(1) : '—' },
            { key: 'actual_dk_points', label: 'Actual DK', align: 'right', render: (r) => (r.actual_dk_points as number)?.toFixed(1) ?? '—' },
            { key: 'diff', label: 'ETR Diff', align: 'right', render: (r) => {
              const etr = r.etr_projection as number | null;
              const actual = r.actual_dk_points as number | null;
              if (etr == null || actual == null) return '—';
              const diff = actual - etr;
              const color = diff > 0 ? '#4ade80' : '#f87171';
              return <span style={{ color }}>{diff > 0 ? '+' : ''}{diff.toFixed(1)}</span>;
            }},
          ]}
          maxRows={40}
        />
      </div>
    </div>
  );
}

function CombackersTab({ analysis }: { analysis: AnalysisMap }) {
  const comebackers = analysis.comebackers as { player_name: string; r3_position: string; r3_position_num: number; actual_dk_points: number; actual_ownership: number; dk_salary: number; r3_sg_total: number | null; r3_sg_t2g: number | null; r3_sg_bs: number | null; leverage_score: number }[] | undefined;

  return (
    <div className="space-y-6">
      <div className="bg-[#12141a] border border-[#1e2130] rounded-lg p-5">
        <h3 className="text-sm font-semibold text-[#64748b] uppercase tracking-wider mb-2">
          Comebacker Definition
        </h3>
        <p className="text-sm text-[#64748b]">
          Players entering R4 at T15 or worse who finished in the top 25% of DK scoring.
          These are the leverage plays that separate winning lineups.
        </p>
      </div>

      <div className="bg-[#12141a] border border-[#1e2130] rounded-lg overflow-hidden">
        <div className="px-5 py-3 border-b border-[#1e2130]">
          <h3 className="text-sm font-semibold text-[#64748b] uppercase tracking-wider">
            Comebackers (Sorted by Leverage)
          </h3>
        </div>
        {comebackers && comebackers.length > 0 ? (
          <DataTable
            data={comebackers as any[]}
            columns={[
              { key: 'player_name', label: 'Player', render: (r) => <span className="font-sans text-[#4ade80]">{r.player_name as string}</span> },
              { key: 'r3_position', label: 'R3 Pos' },
              { key: 'actual_dk_points', label: 'DK Pts', align: 'right', render: (r) => (r.actual_dk_points as number).toFixed(1) },
              { key: 'actual_ownership', label: 'Own%', align: 'right', render: (r) => `${(r.actual_ownership as number).toFixed(1)}%` },
              { key: 'dk_salary', label: 'Salary', align: 'right', render: (r) => r.dk_salary ? `$${(r.dk_salary as number).toLocaleString()}` : '—' },
              { key: 'r3_sg_t2g', label: 'R3 SG T2G', align: 'right', render: (r) => r.r3_sg_t2g != null ? (r.r3_sg_t2g as number).toFixed(2) : '—' },
              { key: 'r3_sg_bs', label: 'R3 SG BS', align: 'right', render: (r) => r.r3_sg_bs != null ? (r.r3_sg_bs as number).toFixed(2) : '—' },
              { key: 'leverage_score', label: 'Leverage', align: 'right', render: (r) => {
                const val = r.leverage_score as number;
                return <span className="text-[#4ade80] font-semibold">{val.toFixed(1)}</span>;
              }},
            ]}
          />
        ) : (
          <div className="p-8 text-center text-[#64748b] text-sm">
            No comebacker data available. Import contest data and run DataGolf backfill first.
          </div>
        )}
      </div>
    </div>
  );
}
