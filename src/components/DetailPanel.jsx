import TrendChart from './TrendChart.jsx';
import StatusBadge from './StatusBadge.jsx';

export default function DetailPanel({ creative, windowDays }) {
  if (!creative) return null;
  const days = [...creative.series].sort((a, b) => a.date.localeCompare(b.date));
  const ctr = days.map((d) => ({ date: d.date, value: d.impressions ? d.clicks / d.impressions : 0 }));
  const freq = days.map((d) => ({ date: d.date, value: d.reach ? d.impressions / d.reach : 0 }));

  return (
    <section className="detail" aria-label="Creative detail">
      <header>
        <h2>{creative.adName}</h2>
        <StatusBadge status={creative.status} />
      </header>
      <p className="muted">{creative.campaign} · {creative.daysActive} days live · {creative.reason}</p>
      <div className="charts">
        <TrendChart title="CTR" points={ctr} format={(v) => `${(v * 100).toFixed(2)}%`} windowDays={windowDays} />
        <TrendChart title="Frequency (impressions per person, daily)" points={freq} format={(v) => v.toFixed(2)} windowDays={windowDays} />
      </div>
    </section>
  );
}
