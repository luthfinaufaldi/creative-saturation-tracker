import { useState } from 'react';

const W = 560;
const H = 170;
const M = { top: 16, right: 16, bottom: 28, left: 48 };

/**
 * One measure over time, with the baseline and recent windows shaded.
 * CTR and frequency get separate charts (small multiples), never a dual axis.
 */
export default function TrendChart({ title, points, format, windowDays }) {
  const [hover, setHover] = useState(null);
  if (points.length < 2) return null;

  const values = points.map((p) => p.value);
  const max = Math.max(...values) * 1.1;
  const min = Math.min(0, Math.min(...values));
  const iw = W - M.left - M.right;
  const ih = H - M.top - M.bottom;
  const x = (i) => M.left + (i / (points.length - 1)) * iw;
  const y = (v) => M.top + ih - ((v - min) / (max - min)) * ih;
  const path = points.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.value).toFixed(1)}`).join(' ');
  const ticks = [0, 0.5, 1].map((t) => min + t * (max - min));
  const showWindows = points.length >= windowDays * 2;
  const step = iw / (points.length - 1);

  const onMove = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const px = ((e.clientX - rect.left) / rect.width) * W;
    const i = Math.round((px - M.left) / step);
    setHover(i >= 0 && i < points.length ? i : null);
  };

  return (
    <figure className="chart">
      <figcaption>{title}</figcaption>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${title} by day`} onMouseMove={onMove} onMouseLeave={() => setHover(null)}>
        {showWindows && (
          <>
            <rect className="window" x={x(0)} y={M.top} width={x(windowDays - 1) - x(0)} height={ih} />
            <text className="window-label" x={x(0) + 4} y={M.top + ih - 6}>launch window</text>
            <rect className="window" x={x(points.length - windowDays)} y={M.top} width={x(points.length - 1) - x(points.length - windowDays)} height={ih} />
            <text className="window-label" x={x(points.length - windowDays) + 4} y={M.top + ih - 6}>recent window</text>
          </>
        )}
        {ticks.map((t) => (
          <g key={t}>
            <line className="grid" x1={M.left} x2={W - M.right} y1={y(t)} y2={y(t)} />
            <text className="axis" x={M.left - 6} y={y(t) + 4} textAnchor="end">{format(t)}</text>
          </g>
        ))}
        <text className="axis" x={M.left} y={H - 8}>{points[0].date.slice(5)}</text>
        <text className="axis" x={W - M.right} y={H - 8} textAnchor="end">{points[points.length - 1].date.slice(5)}</text>
        <path className="line" d={path} />
        {hover != null && (
          <g>
            <line className="crosshair" x1={x(hover)} x2={x(hover)} y1={M.top} y2={M.top + ih} />
            <circle className="dot" cx={x(hover)} cy={y(points[hover].value)} r="4.5" />
          </g>
        )}
      </svg>
      {hover != null && (
        <div className="tooltip" style={{ left: `${(x(hover) / W) * 100}%` }}>
          <strong>{points[hover].date}</strong> {format(points[hover].value)}
        </div>
      )}
    </figure>
  );
}
