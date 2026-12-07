import React from 'react';

export interface SeriesSpec {
  key: string;
  label: string;
  color: string;
}

interface LineChartProps {
  title: string;
  data: Array<Record<string, number>>;
  xKey: string;
  series: SeriesSpec[];
  height?: number;
  yUnit?: string;
}

export const LineChartSvg: React.FC<LineChartProps> = ({
  title,
  data,
  xKey,
  series,
  height = 200,
  yUnit = '',
}) => {
  const width = 560;
  const padL = 46;
  const padR = 16;
  const padT = 18;
  const padB = 26;

  if (data.length === 0) {
    return (
      <div className="wl-card">
        <div className="wl-card-title">{title}</div>
        <div style={{ color: 'var(--text-muted)', padding: '20px 0' }}>Нет точек для графика.</div>
      </div>
    );
  }

  // Show extrema from each pixel bucket and keep the underlying samples for export.
  if (data.length > 1000) {
    const chosen = new Set<number>([0, data.length - 1]);
    const stride = Math.ceil(data.length / 200);
    for (let i = 0; i < data.length; i += stride) {
      for (const line of series) {
        let lo = i, hi = i;
        for (let j = i + 1; j < Math.min(i + stride, data.length); j++) {
          if (data[j][line.key] < data[lo][line.key]) lo = j;
          if (data[j][line.key] > data[hi][line.key]) hi = j;
        }
        chosen.add(lo); chosen.add(hi);
      }
    }
    data = [...chosen].sort((a,b) => a-b).map(i => data[i]);
  }
  const xs = data.map((d) => d[xKey] ?? 0);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs) === minX ? minX + 1 : Math.max(...xs);

  const allY: number[] = [];
  for (const d of data) {
    for (const s of series) {
      if (typeof d[s.key] === 'number' && Number.isFinite(d[s.key])) {
        allY.push(d[s.key]);
      }
    }
  }
  const rawMinY = allY.length > 0 ? Math.min(...allY) : 0;
  const rawMaxY = allY.length > 0 ? Math.max(...allY) : 1;
  const minY = rawMinY === rawMaxY ? rawMinY - 1 : rawMinY;
  const maxY = rawMinY === rawMaxY ? rawMaxY + 1 : rawMaxY;

  const mapX = (x: number) => padL + ((x - minX) / (maxX - minX)) * (width - padL - padR);
  const mapY = (y: number) => height - padB - ((y - minY) / (maxY - minY)) * (height - padT - padB);

  return (
    <div className="wl-card">
      <div className="wl-card-header">
        <span className="wl-card-title">{title}</span>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', fontSize: 11 }}>
          {series.map((s) => (
            <span key={s.key} style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
              <span style={{ width: 10, height: 3, background: s.color, display: 'inline-block' }} />
              {s.label}
            </span>
          ))}
        </div>
      </div>
      <svg viewBox={`0 0 ${width} ${height}`} style={{ width: '100%', height: 'auto', display: 'block' }}>
        <line x1={padL} y1={padT} x2={padL} y2={height - padB} stroke="var(--border-color)" />
        <line x1={padL} y1={height - padB} x2={width - padR} y2={height - padB} stroke="var(--border-color)" />
        <text x={4} y={padT + 8} fontSize={10} fill="var(--text-muted)">
          {maxY.toFixed(2)} {yUnit}
        </text>
        <text x={4} y={height - padB} fontSize={10} fill="var(--text-muted)">
          {minY.toFixed(2)} {yUnit}
        </text>
        <text x={padL} y={height - 6} fontSize={10} fill="var(--text-muted)">
          {minX.toFixed(2)}
        </text>
        <text x={width - padR - 36} y={height - 6} fontSize={10} fill="var(--text-muted)">
          {maxX.toFixed(2)}
        </text>

        {series.map((s) => {
          const pts = data
            .map((d) => `${mapX(d[xKey] ?? 0).toFixed(1)},${mapY(d[s.key] ?? 0).toFixed(1)}`)
            .join(' ');
          return (
            <polyline
              key={s.key}
              fill="none"
              stroke={s.color}
              strokeWidth={2}
              points={pts}
            />
          );
        })}
      </svg>
    </div>
  );
};

interface HistogramProps {
  title: string;
  bins: Array<{ binLabel: string; count: number }>;
  height?: number;
}

export const HistogramSvg: React.FC<HistogramProps> = ({ title, bins, height = 180 }) => {
  const width = 540;
  const padL = 32;
  const padB = 28;
  const padT = 14;
  const maxCount = Math.max(1, ...bins.map((b) => b.count));
  const barW = bins.length > 0 ? (width - padL - 12) / bins.length : 20;

  return (
    <div className="wl-card">
      <div className="wl-card-title" style={{ marginBottom: 6 }}>{title}</div>
      <svg viewBox={`0 0 ${width} ${height}`} style={{ width: '100%', height: 'auto', display: 'block' }}>
        {bins.map((b, i) => {
          const h = ((b.count / maxCount) * (height - padT - padB));
          const x = padL + i * barW + 2;
          const y = height - padB - h;
          return (
            <g key={b.binLabel}>
              <rect x={x} y={y} width={Math.max(4, barW - 4)} height={h} fill="var(--info-blue)" opacity={0.82} rx={2} />
              <text x={x + barW / 2 - 6} y={y - 3} fontSize={9} fill="var(--text-secondary)">
                {b.count}
              </text>
              {i % 2 === 0 && (
                <text x={x} y={height - 8} fontSize={8.5} fill="var(--text-muted)">
                  {b.binLabel}
                </text>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
};
