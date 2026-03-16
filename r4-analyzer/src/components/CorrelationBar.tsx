'use client';

interface CorrelationBarProps {
  label: string;
  value: number;
  maxWidth?: number;
}

export default function CorrelationBar({ label, value, maxWidth = 100 }: CorrelationBarProps) {
  const absValue = Math.abs(value);
  const width = Math.min(absValue * maxWidth * 2, maxWidth);
  const isPositive = value >= 0;
  const color = isPositive ? '#4ade80' : '#f87171';
  const displayValue = value.toFixed(3);

  return (
    <div className="flex items-center gap-3 py-1">
      <div className="w-24 text-[12px] text-[#64748b] shrink-0">{label}</div>
      <div className="flex-1 flex items-center">
        <div className="relative w-full h-4 flex items-center">
          {/* Center line */}
          <div className="absolute left-1/2 top-0 bottom-0 w-px bg-[#1e2130]" />
          {/* Bar */}
          <div
            className="absolute h-4 rounded-sm"
            style={{
              backgroundColor: color,
              opacity: 0.7,
              width: `${width}%`,
              ...(isPositive
                ? { left: '50%' }
                : { right: '50%' }),
            }}
          />
        </div>
      </div>
      <div
        className="w-16 text-right font-mono text-[12px] shrink-0"
        style={{ color }}
      >
        {displayValue}
      </div>
    </div>
  );
}
