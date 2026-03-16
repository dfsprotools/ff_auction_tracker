'use client';

import { useState } from 'react';

export default function SettingsPage() {
  const [dgApiKey, setDgApiKey] = useState('');
  const [saved, setSaved] = useState(false);
  const [eventListResult, setEventListResult] = useState<string>('');
  const [loadingEvents, setLoadingEvents] = useState(false);

  const testConnection = async () => {
    setLoadingEvents(true);
    setEventListResult('');
    try {
      const res = await fetch('/api/datagolf/event-list');
      const data = await res.json();
      if (Array.isArray(data)) {
        setEventListResult(`Connected! Found ${data.length} events. Sample: ${data.slice(0, 3).map((e: { event_name: string }) => e.event_name).join(', ')}`);
      } else if (data.error) {
        setEventListResult(`Error: ${data.error}`);
      }
    } catch (err) {
      setEventListResult('Connection failed. Check your API key in .env');
    } finally {
      setLoadingEvents(false);
    }
  };

  return (
    <div className="max-w-2xl">
      <h1 className="text-2xl font-bold mb-1">Settings</h1>
      <p className="text-[#64748b] text-sm mb-8">
        Configure API keys and application settings.
      </p>

      {/* Environment Variables Info */}
      <div className="bg-[#12141a] border border-[#1e2130] rounded-lg p-6 mb-6">
        <h2 className="text-sm font-semibold text-[#64748b] uppercase tracking-wider mb-4">
          Environment Variables
        </h2>
        <p className="text-sm text-[#64748b] mb-4">
          API keys are configured via environment variables in your <code className="text-[#4ade80] bg-[#0a0b0d] px-1 rounded">.env.local</code> file:
        </p>
        <div className="bg-[#0a0b0d] rounded p-4 font-mono text-sm space-y-1">
          <div><span className="text-[#64748b]"># MySQL (Hostinger)</span></div>
          <div><span className="text-[#fb923c]">MYSQL_HOST</span><span className="text-[#64748b]">=</span><span className="text-[#4ade80]">your-host.hostinger.com</span></div>
          <div><span className="text-[#fb923c]">MYSQL_PORT</span><span className="text-[#64748b]">=</span><span className="text-[#4ade80]">3306</span></div>
          <div><span className="text-[#fb923c]">MYSQL_USER</span><span className="text-[#64748b]">=</span><span className="text-[#4ade80]">your_user</span></div>
          <div><span className="text-[#fb923c]">MYSQL_PASSWORD</span><span className="text-[#64748b]">=</span><span className="text-[#4ade80]">your_password</span></div>
          <div><span className="text-[#fb923c]">MYSQL_DATABASE</span><span className="text-[#64748b]">=</span><span className="text-[#4ade80]">r4_showdown</span></div>
          <div className="pt-2"><span className="text-[#64748b]"># DataGolf</span></div>
          <div><span className="text-[#fb923c]">DATAGOLF_API_KEY</span><span className="text-[#64748b]">=</span><span className="text-[#4ade80]">your_key</span></div>
          <div className="pt-2"><span className="text-[#64748b]"># Anthropic (future)</span></div>
          <div><span className="text-[#fb923c]">ANTHROPIC_API_KEY</span><span className="text-[#64748b]">=</span><span className="text-[#4ade80]">your_key</span></div>
        </div>
      </div>

      {/* DataGolf Connection Test */}
      <div className="bg-[#12141a] border border-[#1e2130] rounded-lg p-6 mb-6">
        <h2 className="text-sm font-semibold text-[#64748b] uppercase tracking-wider mb-4">
          DataGolf Connection
        </h2>
        <p className="text-sm text-[#64748b] mb-4">
          Test your DataGolf API connection by fetching the event list.
        </p>
        <button
          onClick={testConnection}
          disabled={loadingEvents}
          className="bg-[#38bdf8] text-[#0a0b0d] px-4 py-2 rounded-lg text-sm font-semibold hover:bg-[#0ea5e9] transition-colors disabled:opacity-50"
        >
          {loadingEvents ? 'Testing...' : 'Test DataGolf Connection'}
        </button>
        {eventListResult && (
          <div className={`mt-3 p-3 rounded text-sm ${eventListResult.startsWith('Connected') ? 'bg-[#4ade80]/10 text-[#4ade80]' : 'bg-[#f87171]/10 text-[#f87171]'}`}>
            {eventListResult}
          </div>
        )}
      </div>

      {/* Known Event IDs */}
      <div className="bg-[#12141a] border border-[#1e2130] rounded-lg p-6">
        <h2 className="text-sm font-semibold text-[#64748b] uppercase tracking-wider mb-4">
          Known Event IDs for Backfill
        </h2>
        <table>
          <thead>
            <tr>
              <th>Tournament</th>
              <th>Event ID (verify via API)</th>
              <th>Year</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td className="font-sans">AT&T Pebble Beach Pro-Am</td>
              <td className="text-[#fb923c]">att-pebble-beach</td>
              <td>2025</td>
            </tr>
            <tr>
              <td className="font-sans">Genesis Invitational</td>
              <td className="text-[#fb923c]">genesis-invitational</td>
              <td>2025</td>
            </tr>
            <tr>
              <td className="font-sans">Arnold Palmer Invitational</td>
              <td className="text-[#fb923c]">arnold-palmer-invitational</td>
              <td>2025</td>
            </tr>
            <tr>
              <td className="font-sans">The Players Championship</td>
              <td className="text-[#fb923c]">players-championship</td>
              <td>2025</td>
            </tr>
          </tbody>
        </table>
        <p className="text-[#64748b] text-[11px] mt-3">
          Event IDs may differ. Use the Test Connection button and check the event list endpoint to verify.
        </p>
      </div>
    </div>
  );
}
