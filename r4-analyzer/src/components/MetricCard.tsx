'use client';

interface MetricCardProps {
  label: string;
  value: string | number;
  subtitle?: string;
  color?: string;
}

export default function MetricCard({ label, value, subtitle, color = '#e2e8f0' }: MetricCardProps) {
  return (
    <div className="bg-[#12141a] border border-[#1e2130] rounded-lg p-4">
      <div className="text-[11px] text-[#64748b] uppercase tracking-wider font-semibold mb-1">
        {label}
      </div>
      <div className="text-2xl font-mono font-bold" style={{ color }}>
        {value}
      </div>
      {subtitle && (
        <div className="text-[11px] text-[#64748b] mt-1">{subtitle}</div>
      )}
    </div>
  );
}
