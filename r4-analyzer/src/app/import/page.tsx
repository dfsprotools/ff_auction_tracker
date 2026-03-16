'use client';

import { useState, useRef } from 'react';

export default function ImportPage() {
  const [tournament, setTournament] = useState('');
  const [course, setCourse] = useState('');
  const [date, setDate] = useState('');
  const [contestType, setContestType] = useState('150-max');
  const [weatherNotes, setWeatherNotes] = useState('');
  const [strategyNotes, setStrategyNotes] = useState('');
  const [dkCsv, setDkCsv] = useState('');
  const [etrCsv, setEtrCsv] = useState('');
  const [dkFileName, setDkFileName] = useState('');
  const [etrFileName, setEtrFileName] = useState('');
  const [importing, setImporting] = useState(false);
  const [result, setResult] = useState<{ success?: boolean; error?: string; slate_id?: string; players_imported?: number; lineups_imported?: number } | null>(null);

  // DataGolf backfill state
  const [dgEventId, setDgEventId] = useState('');
  const [dgYear, setDgYear] = useState('2025');
  const [backfillSlateId, setBackfillSlateId] = useState('');
  const [backfilling, setBackfilling] = useState(false);
  const [backfillResult, setBackfillResult] = useState<{ success?: boolean; error?: string; players_updated?: number } | null>(null);

  const dkRef = useRef<HTMLInputElement>(null);
  const etrRef = useRef<HTMLInputElement>(null);

  const handleFileRead = (
    e: React.ChangeEvent<HTMLInputElement>,
    setter: (val: string) => void,
    nameSetter: (val: string) => void
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    nameSetter(file.name);
    const reader = new FileReader();
    reader.onload = (ev) => {
      setter(ev.target?.result as string || '');
    };
    reader.readAsText(file);
  };

  const handleImport = async () => {
    if (!tournament || !date || !dkCsv) {
      setResult({ error: 'Tournament name, date, and DK CSV are required' });
      return;
    }

    setImporting(true);
    setResult(null);

    try {
      const res = await fetch('/api/slates/import', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tournament,
          course,
          date,
          contest_type: contestType,
          dk_csv: dkCsv,
          etr_csv: etrCsv || undefined,
          weather_notes: weatherNotes || undefined,
          strategy_notes: strategyNotes || undefined,
        }),
      });

      const data = await res.json();
      setResult(data);
      if (data.slate_id) {
        setBackfillSlateId(data.slate_id);
      }
    } catch (err) {
      setResult({ error: 'Network error during import' });
    } finally {
      setImporting(false);
    }
  };

  const handleBackfill = async () => {
    if (!dgEventId || !dgYear || !backfillSlateId) {
      setBackfillResult({ error: 'Event ID, year, and slate ID are required' });
      return;
    }

    setBackfilling(true);
    setBackfillResult(null);

    try {
      const res = await fetch('/api/datagolf/backfill', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          event_id: dgEventId,
          year: dgYear,
          slate_id: backfillSlateId,
        }),
      });

      const data = await res.json();
      setBackfillResult(data);
    } catch (err) {
      setBackfillResult({ error: 'Network error during backfill' });
    } finally {
      setBackfilling(false);
    }
  };

  return (
    <div className="max-w-3xl">
      <h1 className="text-2xl font-bold mb-1">Import Slate</h1>
      <p className="text-[#64748b] text-sm mb-8">
        Upload DraftKings contest CSV and ETR projections to create a new slate analysis.
      </p>

      {/* Import Form */}
      <div className="bg-[#12141a] border border-[#1e2130] rounded-lg p-6 mb-8">
        <h2 className="text-sm font-semibold text-[#64748b] uppercase tracking-wider mb-4">
          Slate Details
        </h2>

        <div className="grid grid-cols-2 gap-4 mb-4">
          <div>
            <label className="block text-[12px] text-[#64748b] mb-1">Tournament Name *</label>
            <input
              type="text"
              value={tournament}
              onChange={(e) => setTournament(e.target.value)}
              placeholder="e.g., The Players Championship"
              className="w-full bg-[#0a0b0d] border border-[#1e2130] rounded px-3 py-2 text-sm text-[#e2e8f0] focus:border-[#4ade80] focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-[12px] text-[#64748b] mb-1">Course</label>
            <input
              type="text"
              value={course}
              onChange={(e) => setCourse(e.target.value)}
              placeholder="e.g., TPC Sawgrass"
              className="w-full bg-[#0a0b0d] border border-[#1e2130] rounded px-3 py-2 text-sm text-[#e2e8f0] focus:border-[#4ade80] focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-[12px] text-[#64748b] mb-1">Date *</label>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full bg-[#0a0b0d] border border-[#1e2130] rounded px-3 py-2 text-sm text-[#e2e8f0] focus:border-[#4ade80] focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-[12px] text-[#64748b] mb-1">Contest Type</label>
            <select
              value={contestType}
              onChange={(e) => setContestType(e.target.value)}
              className="w-full bg-[#0a0b0d] border border-[#1e2130] rounded px-3 py-2 text-sm text-[#e2e8f0] focus:border-[#4ade80] focus:outline-none"
            >
              <option value="150-max">150-Max</option>
              <option value="single-entry-555">Single Entry $555</option>
              <option value="classic">Classic</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4 mb-6">
          <div>
            <label className="block text-[12px] text-[#64748b] mb-1">Weather Notes</label>
            <textarea
              value={weatherNotes}
              onChange={(e) => setWeatherNotes(e.target.value)}
              placeholder="e.g., PM winds 20mph gusts, rain after 1pm"
              className="w-full bg-[#0a0b0d] border border-[#1e2130] rounded px-3 py-2 text-sm text-[#e2e8f0] focus:border-[#4ade80] focus:outline-none h-16 resize-none"
            />
          </div>
          <div>
            <label className="block text-[12px] text-[#64748b] mb-1">Strategy Notes</label>
            <textarea
              value={strategyNotes}
              onChange={(e) => setStrategyNotes(e.target.value)}
              placeholder="e.g., min 2 max 4 LB, max 3 over 30% ownership"
              className="w-full bg-[#0a0b0d] border border-[#1e2130] rounded px-3 py-2 text-sm text-[#e2e8f0] focus:border-[#4ade80] focus:outline-none h-16 resize-none"
            />
          </div>
        </div>

        <h2 className="text-sm font-semibold text-[#64748b] uppercase tracking-wider mb-4">
          Data Files
        </h2>

        <div className="grid grid-cols-2 gap-4 mb-6">
          <div>
            <label className="block text-[12px] text-[#64748b] mb-1">DraftKings Contest CSV *</label>
            <input
              ref={dkRef}
              type="file"
              accept=".csv"
              onChange={(e) => handleFileRead(e, setDkCsv, setDkFileName)}
              className="hidden"
            />
            <button
              onClick={() => dkRef.current?.click()}
              className="w-full bg-[#0a0b0d] border border-dashed border-[#1e2130] rounded px-3 py-4 text-sm text-[#64748b] hover:border-[#4ade80] hover:text-[#4ade80] transition-colors"
            >
              {dkFileName || 'Click to upload contest-standings-*.csv'}
            </button>
          </div>
          <div>
            <label className="block text-[12px] text-[#64748b] mb-1">ETR Projections CSV (Optional)</label>
            <input
              ref={etrRef}
              type="file"
              accept=".csv"
              onChange={(e) => handleFileRead(e, setEtrCsv, setEtrFileName)}
              className="hidden"
            />
            <button
              onClick={() => etrRef.current?.click()}
              className="w-full bg-[#0a0b0d] border border-dashed border-[#1e2130] rounded px-3 py-4 text-sm text-[#64748b] hover:border-[#4ade80] hover:text-[#4ade80] transition-colors"
            >
              {etrFileName || 'Click to upload DK_PGA_Round_4_*.csv'}
            </button>
          </div>
        </div>

        <button
          onClick={handleImport}
          disabled={importing || !tournament || !date || !dkCsv}
          className="bg-[#4ade80] text-[#0a0b0d] px-6 py-2.5 rounded-lg text-sm font-semibold hover:bg-[#22c55e] transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {importing ? 'Importing...' : 'Import & Analyze'}
        </button>

        {result && (
          <div className={`mt-4 p-3 rounded text-sm ${result.success ? 'bg-[#4ade80]/10 text-[#4ade80]' : 'bg-[#f87171]/10 text-[#f87171]'}`}>
            {result.success ? (
              <>
                Imported {result.players_imported} players and {result.lineups_imported} lineups.{' '}
                <a href={`/slate/${result.slate_id}`} className="underline font-semibold">View Slate</a>
              </>
            ) : (
              result.error
            )}
          </div>
        )}
      </div>

      {/* DataGolf Backfill */}
      <div className="bg-[#12141a] border border-[#1e2130] rounded-lg p-6">
        <h2 className="text-sm font-semibold text-[#64748b] uppercase tracking-wider mb-4">
          DataGolf Backfill
        </h2>
        <p className="text-[#64748b] text-sm mb-4">
          Enrich a slate with round-by-round SG data, R3 positions, and R4 scores from DataGolf.
        </p>

        <div className="grid grid-cols-3 gap-4 mb-4">
          <div>
            <label className="block text-[12px] text-[#64748b] mb-1">DataGolf Event ID</label>
            <input
              type="text"
              value={dgEventId}
              onChange={(e) => setDgEventId(e.target.value)}
              placeholder="e.g., att-pebble-beach"
              className="w-full bg-[#0a0b0d] border border-[#1e2130] rounded px-3 py-2 text-sm text-[#e2e8f0] focus:border-[#4ade80] focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-[12px] text-[#64748b] mb-1">Year</label>
            <input
              type="text"
              value={dgYear}
              onChange={(e) => setDgYear(e.target.value)}
              className="w-full bg-[#0a0b0d] border border-[#1e2130] rounded px-3 py-2 text-sm text-[#e2e8f0] focus:border-[#4ade80] focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-[12px] text-[#64748b] mb-1">Slate ID</label>
            <input
              type="text"
              value={backfillSlateId}
              onChange={(e) => setBackfillSlateId(e.target.value)}
              placeholder="Auto-filled after import"
              className="w-full bg-[#0a0b0d] border border-[#1e2130] rounded px-3 py-2 text-sm text-[#e2e8f0] focus:border-[#4ade80] focus:outline-none"
            />
          </div>
        </div>

        <button
          onClick={handleBackfill}
          disabled={backfilling || !dgEventId || !dgYear || !backfillSlateId}
          className="bg-[#38bdf8] text-[#0a0b0d] px-6 py-2.5 rounded-lg text-sm font-semibold hover:bg-[#0ea5e9] transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {backfilling ? 'Backfilling...' : 'Backfill from DataGolf'}
        </button>

        {backfillResult && (
          <div className={`mt-4 p-3 rounded text-sm ${backfillResult.success ? 'bg-[#38bdf8]/10 text-[#38bdf8]' : 'bg-[#f87171]/10 text-[#f87171]'}`}>
            {backfillResult.success
              ? `Updated ${backfillResult.players_updated} players with DataGolf data.`
              : backfillResult.error}
          </div>
        )}
      </div>
    </div>
  );
}
