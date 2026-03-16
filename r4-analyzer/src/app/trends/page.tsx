'use client';

import { useState, useEffect } from 'react';
import CorrelationBar from '@/components/CorrelationBar';
import MetricCard from '@/components/MetricCard';
import historicalSlates from '@/data/historical_slates.json';

export default function TrendsPage() {
  const [slates] = useState(historicalSlates);

  // Cross-slate SG predictor averages
  const sgMetrics = ['sg_t2g_corr_dk', 'sg_bs_corr_dk', 'sg_putt_corr_dk', 'sg_app_corr_dk', 'sg_ott_corr_dk', 'r3_pos_corr_dk'] as const;
  const sgLabels: Record<string, string> = {
    sg_t2g_corr_dk: 'SG T2G',
    sg_bs_corr_dk: 'SG BS',
    sg_putt_corr_dk: 'SG Putt',
    sg_app_corr_dk: 'SG App',
    sg_ott_corr_dk: 'SG OTT',
    r3_pos_corr_dk: 'R3 Position',
  };

  const avgSG = sgMetrics.reduce<Record<string, number>>((acc, key) => {
    const values = slates.map((s) => (s.sg_predictors as Record<string, number>)?.[key] ?? 0);
    acc[key] = values.reduce((a, b) => a + b, 0) / values.length;
    return acc;
  }, {});

  // Persistence averages
  const persMetrics = ['sg_total', 'sg_t2g', 'sg_bs', 'sg_app', 'sg_ott', 'sg_putt'] as const;
  const avgPers = persMetrics.reduce<Record<string, number>>((acc, key) => {
    const values = slates
      .filter((s) => s.sg_persistence)
      .map((s) => (s.sg_persistence as Record<string, number>)?.[key] ?? 0);
    acc[key] = values.length > 0 ? values.reduce((a, b) => a + b, 0) / values.length : 0;
    return acc;
  }, {});

  // Projection accuracy averages
  const sources = ['user', 'etr', 'dg'] as const;
  const avgProj = sources.reduce<Record<string, { mae: number; corr: number }>>((acc, src) => {
    const maes = slates.map((s) => (s.projection_accuracy as Record<string, { mae: number; corr: number }>)?.[src]?.mae ?? 0);
    const corrs = slates.map((s) => (s.projection_accuracy as Record<string, { mae: number; corr: number }>)?.[src]?.corr ?? 0);
    acc[src] = {
      mae: maes.reduce((a, b) => a + b, 0) / maes.length,
      corr: corrs.reduce((a, b) => a + b, 0) / corrs.length,
    };
    return acc;
  }, {});

  // Construction by leader gap
  const constructionData = slates.map((s) => ({
    tournament: s.tournament,
    leader_gap: s.leader_gap,
    lb_count: s.winning_construction_avg?.lb_count ?? 0,
    sum_ownership: s.winning_construction_avg?.sum_ownership ?? 0,
  }));

  return (
    <div>
      <h1 className="text-2xl font-bold mb-1">Cross-Slate Trends</h1>
      <p className="text-[#64748b] text-sm mb-8">
        Patterns across {slates.length} analyzed slates
      </p>

      {/* SG Predictor Consistency */}
      <div className="grid grid-cols-2 gap-6 mb-8">
        <div className="bg-[#12141a] border border-[#1e2130] rounded-lg p-5">
          <h2 className="text-sm font-semibold text-[#64748b] uppercase tracking-wider mb-4">
            Avg R3 SG → R4 DK Correlation
          </h2>
          <div className="space-y-1">
            {sgMetrics.map((key) => (
              <CorrelationBar key={key} label={sgLabels[key]} value={avgSG[key]} />
            ))}
          </div>
        </div>

        <div className="bg-[#12141a] border border-[#1e2130] rounded-lg p-5">
          <h2 className="text-sm font-semibold text-[#64748b] uppercase tracking-wider mb-4">
            Avg SG Persistence (R3 → R4)
          </h2>
          <div className="space-y-1">
            {persMetrics.map((key) => (
              <CorrelationBar key={key} label={`SG ${key.replace('sg_', '').toUpperCase()}`} value={avgPers[key]} />
            ))}
          </div>
        </div>
      </div>

      {/* Projection Accuracy */}
      <div className="grid grid-cols-3 gap-4 mb-8">
        <div className="bg-[#12141a] border border-[#1e2130] rounded-lg p-5">
          <h3 className="text-[11px] text-[#64748b] uppercase tracking-wider font-semibold mb-3">My Projections (Avg)</h3>
          <div className="space-y-2">
            <div className="flex justify-between"><span className="text-[#64748b] text-sm">MAE</span><span className="font-mono">{avgProj.user.mae.toFixed(2)}</span></div>
            <div className="flex justify-between"><span className="text-[#64748b] text-sm">Correlation</span><span className="font-mono">{avgProj.user.corr.toFixed(3)}</span></div>
          </div>
        </div>
        <div className="bg-[#12141a] border border-[#1e2130] rounded-lg p-5">
          <h3 className="text-[11px] text-[#64748b] uppercase tracking-wider font-semibold mb-3">ETR Projections (Avg)</h3>
          <div className="space-y-2">
            <div className="flex justify-between"><span className="text-[#64748b] text-sm">MAE</span><span className="font-mono">{avgProj.etr.mae.toFixed(2)}</span></div>
            <div className="flex justify-between"><span className="text-[#64748b] text-sm">Correlation</span><span className="font-mono">{avgProj.etr.corr.toFixed(3)}</span></div>
          </div>
        </div>
        <div className="bg-[#12141a] border border-[#1e2130] rounded-lg p-5">
          <h3 className="text-[11px] text-[#38bdf8] uppercase tracking-wider font-semibold mb-3">DataGolf (Avg) — Best</h3>
          <div className="space-y-2">
            <div className="flex justify-between"><span className="text-[#64748b] text-sm">MAE</span><span className="font-mono text-[#4ade80]">{avgProj.dg.mae.toFixed(2)}</span></div>
            <div className="flex justify-between"><span className="text-[#64748b] text-sm">Correlation</span><span className="font-mono text-[#4ade80]">{avgProj.dg.corr.toFixed(3)}</span></div>
          </div>
        </div>
      </div>

      {/* Leader Gap → Construction */}
      <div className="bg-[#12141a] border border-[#1e2130] rounded-lg p-5 mb-8">
        <h2 className="text-sm font-semibold text-[#64748b] uppercase tracking-wider mb-4">
          Leader Gap → Winning Construction
        </h2>
        <table>
          <thead>
            <tr>
              <th>Tournament</th>
              <th className="text-right">Leader Gap</th>
              <th className="text-right">Avg LB Count</th>
              <th className="text-right">Sum Ownership</th>
              <th>Implication</th>
            </tr>
          </thead>
          <tbody>
            {constructionData.sort((a, b) => a.leader_gap - b.leader_gap).map((row) => (
              <tr key={row.tournament}>
                <td className="font-sans">{row.tournament}</td>
                <td className="text-right">{row.leader_gap}</td>
                <td className="text-right">{row.lb_count.toFixed(1)}</td>
                <td className="text-right">{row.sum_ownership.toFixed(1)}</td>
                <td className="text-[#64748b] font-sans text-[12px]">
                  {row.leader_gap <= 2 ? 'Load leaderboard, chalk-heavy' : row.leader_gap >= 5 ? 'Leverage plays, spread ownership' : 'Balanced approach'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Per-Slate SG Breakdown */}
      <div className="bg-[#12141a] border border-[#1e2130] rounded-lg p-5">
        <h2 className="text-sm font-semibold text-[#64748b] uppercase tracking-wider mb-4">
          SG Predictors by Slate
        </h2>
        <table>
          <thead>
            <tr>
              <th>Tournament</th>
              {sgMetrics.map((key) => (
                <th key={key} className="text-right">{sgLabels[key]}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {slates.map((s) => (
              <tr key={s.tournament}>
                <td className="font-sans">{s.tournament}</td>
                {sgMetrics.map((key) => {
                  const val = (s.sg_predictors as Record<string, number>)?.[key] ?? 0;
                  const color = val > 0.2 ? '#4ade80' : val < -0.1 ? '#f87171' : '#64748b';
                  return (
                    <td key={key} className="text-right" style={{ color }}>
                      {val.toFixed(3)}
                    </td>
                  );
                })}
              </tr>
            ))}
            <tr className="border-t-2 border-[#1e2130]">
              <td className="font-sans font-semibold">Average</td>
              {sgMetrics.map((key) => (
                <td key={key} className="text-right font-semibold text-[#38bdf8]">
                  {avgSG[key].toFixed(3)}
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}
