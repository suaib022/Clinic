import React from 'react';

// Dependency-free bar chart: server-rendered, no client JS.
export function BarChart({ data, height = 200, color = '#3346B5', emptyText = 'No data in this period' }: {
  data: { label: string; value: number }[]; height?: number; color?: string; emptyText?: string;
}) {
  const max = Math.max(1, ...data.map((d) => d.value));
  const total = data.reduce((s, d) => s + d.value, 0);
  if (total === 0) return <div className="admin-empty small">{emptyText}</div>;
  // Label every nth bar so long ranges stay readable.
  const every = Math.max(1, Math.ceil(data.length / 10));
  return (
    <div className="admin-chart" style={{ height }} role="img" aria-label={`Bar chart, ${total} total`}>
      {data.map((d, i) => (
        <div key={d.label} className="admin-chart-col" title={`${d.label}: ${d.value}`}>
          <div className="admin-chart-bar" style={{ height: `${(d.value / max) * 100}%`, background: color }} />
          <span className="admin-chart-label">{i % every === 0 ? d.label.slice(5) : ''}</span>
        </div>
      ))}
    </div>
  );
}

export function ProgressBar({ value, max, color = '#3346B5' }: { value: number; max: number; color?: string }) {
  const pct = max > 0 ? Math.round((value / max) * 100) : 0;
  return (
    <div className="admin-progress" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
      <div style={{ width: `${pct}%`, background: color }} />
    </div>
  );
}
