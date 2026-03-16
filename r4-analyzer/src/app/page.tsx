'use client';

import { useState, useEffect } from 'react';
import MetricCard from '@/components/MetricCard';
import historicalSlates from '@/data/historical_slates.json';

interface SlateData {
  id: string;
  tournament: string;
  course: string | null;
  date: string;
  contest_type: string | null;
  slate_type: string | null;
  avg_r4_score: number | null;
  under_par_pct: number | null;
  big_rounds: number | null;
  leader_gap: number | null;
  total_entries: number | null;
  top10_count: number | null;
  top20_count: number | null;
}

export default function Dashboard() {
  const [slates, setSlates] = useState<SlateData[]>([]);
  const [loading, setLoading] = useState(true);
  const [useLocalData, setUseLocalData] = useState(false);

  useEffect(() => {
    fetch('/api/slates')
      .then((res) => res.json())
      .then((data) => {
        if (Array.isArray(data) && data.length > 0) {
          setSlates(data);
        } else {
          setUseLocalData(true);
        }
        setLoading(false);
      })
      .catch(() => {
        setUseLocalData(true);
        setLoading(false);
      });
  }, []);

  const displaySlates = useLocalData
    ? historicalSlates.map((s, i) => ({
        id: `local-${i}`,
        tournament: s.tournament,
        course: s.course,
        date: s.date,
        contest_type: s.contest_type,
        slate_type: s.slate_type,
        avg_r4_score: s.avg_r4_score,
        under_par_pct: s.under_par_pct,
        big_rounds: s.big_rounds,
        leader_gap: s.leader_gap,
        total_entries: null,
        top10_count: s.top10_count,
        top20_count: s.top20_count,
      }))
    : slates;

  const totalSlates = displaySlates.length;
  const avgScore = totalSlates > 0
    ? (displaySlates.reduce((sum, s) => sum + (s.avg_r4_score ?? 0), 0) / totalSlates).toFixed(2)
    : '—';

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
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold">R4 Showdown Dashboard</h1>
          <p className="text-[#64748b] text-sm mt-1">
            PGA Tour Round 4 DFS Analysis
            {useLocalData && ' (Local data — connect Supabase for full features)'}
          </p>
        </div>
        <a
          href="/import"
          className="bg-[#4ade80] text-[#0a0b0d] px-4 py-2 rounded-lg text-sm font-semibold hover:bg-[#22c55e] transition-colors"
        >
          Import Slate
        </a>
      </div>

      <div className="grid grid-cols-4 gap-4 mb-8">
        <MetricCard label="Total Slates" value={totalSlates} color="#4ade80" />
        <MetricCard label="Avg R4 Score" value={avgScore} subtitle="vs par across all slates" color="#38bdf8" />
        <MetricCard label="Best Predictor" value="SG T2G" subtitle="Most consistent R3→R4 DK correlation" color="#fb923c" />
        <MetricCard label="DG Accuracy" value="0.327" subtitle="Avg projection correlation" color="#a78bfa" />
      </div>

      <div className="bg-[#12141a] border border-[#1e2130] rounded-lg p-5 mb-8">
        <h2 className="text-sm font-semibold text-[#64748b] uppercase tracking-wider mb-3">
          Confirmed Patterns (3 Slates)
        </h2>
        <div className="grid grid-cols-2 gap-3 text-sm">
          <div className="flex items-start gap-2">
            <span className="text-[#f87171] mt-0.5">&#x2717;</span>
            <span>R3 putting has ZERO predictive value for R4 DK scoring</span>
          </div>
          <div className="flex items-start gap-2">
            <span className="text-[#4ade80] mt-0.5">&#x2713;</span>
            <span>R3 T2G and ball striking persist most to R4 (0.28-0.30)</span>
          </div>
          <div className="flex items-start gap-2">
            <span className="text-[#4ade80] mt-0.5">&#x2713;</span>
            <span>Leader gap drives construction: 1-shot = load LB, 6-shot = leverage</span>
          </div>
          <div className="flex items-start gap-2">
            <span className="text-[#4ade80] mt-0.5">&#x2713;</span>
            <span>Comebacker profile works: T15-T40 + strong ball striking + low ownership</span>
          </div>
          <div className="flex items-start gap-2">
            <span className="text-[#4ade80] mt-0.5">&#x2713;</span>
            <span>Over-par R3 rounds predict R4 smash (mean reversion)</span>
          </div>
          <div className="flex items-start gap-2">
            <span className="text-[#38bdf8] mt-0.5">&#x2192;</span>
            <span>DataGolf projections consistently most accurate (avg corr 0.327)</span>
          </div>
        </div>
      </div>

      <div className="bg-[#12141a] border border-[#1e2130] rounded-lg overflow-hidden">
        <div className="px-5 py-3 border-b border-[#1e2130]">
          <h2 className="text-sm font-semibold text-[#64748b] uppercase tracking-wider">
            Analyzed Slates
          </h2>
        </div>
        {loading ? (
          <div className="p-8 text-center text-[#64748b]">Loading...</div>
        ) : (
          <table>
            <thead>
              <tr>
                <th>Tournament</th>
                <th>Date</th>
                <th>Type</th>
                <th>Contest</th>
                <th className="text-right">Avg Score</th>
                <th className="text-right">Under Par %</th>
                <th className="text-right">Big Rounds</th>
                <th className="text-right">Leader Gap</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {displaySlates.map((slate) => (
                <tr key={slate.id}>
                  <td className="font-sans font-medium text-[#e2e8f0]">{slate.tournament}</td>
                  <td className="text-[#64748b]">{slate.date}</td>
                  <td>
                    <span
                      className="text-[11px] font-semibold uppercase px-2 py-0.5 rounded"
                      style={{
                        color: slateTypeColor(slate.slate_type),
                        backgroundColor: slateTypeColor(slate.slate_type) + '15',
                      }}
                    >
                      {slate.slate_type ?? '—'}
                    </span>
                  </td>
                  <td className="text-[#64748b]">{slate.contest_type ?? '—'}</td>
                  <td className="text-right">{slate.avg_r4_score?.toFixed(2) ?? '—'}</td>
                  <td className="text-right">
                    {slate.under_par_pct != null ? `${(slate.under_par_pct * 100).toFixed(0)}%` : '—'}
                  </td>
                  <td className="text-right">{slate.big_rounds ?? '—'}</td>
                  <td className="text-right">{slate.leader_gap ?? '—'}</td>
                  <td className="text-right">
                    <a
                      href={slate.id.startsWith('local-') ? '#' : `/slate/${slate.id}`}
                      className="text-[#4ade80] hover:text-[#22c55e] text-[12px] font-semibold"
                    >
                      {slate.id.startsWith('local-') ? 'Summary Only' : 'View'}
                    </a>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
