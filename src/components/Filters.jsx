import { STATUS } from '../lib/saturation.js';

export default function Filters({ campaigns, filters, onChange, settings, onSettings }) {
  const set = (key) => (e) => onChange({ ...filters, [key]: e.target.value });

  return (
    <div className="filters" role="group" aria-label="Filters">
      <label>
        Campaign
        <select value={filters.campaign} onChange={set('campaign')}>
          <option value="all">All campaigns</option>
          {campaigns.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
      </label>
      <label>
        Status
        <select value={filters.status} onChange={set('status')}>
          <option value="all">All</option>
          {Object.values(STATUS).map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
      </label>
      <label>
        Min cost share %
        <input type="number" min="0" max="100" step="1" value={filters.minCostSharePct} onChange={set('minCostSharePct')} />
      </label>
      <label>
        ROAS from
        <input type="number" min="0" step="0.1" placeholder="any" value={filters.minRoas} onChange={set('minRoas')} />
      </label>
      <label>
        ROAS to
        <input type="number" min="0" step="0.1" placeholder="any" value={filters.maxRoas} onChange={set('maxRoas')} />
      </label>
      <label>
        Window (days)
        <select value={settings.windowDays} onChange={(e) => onSettings({ ...settings, windowDays: Number(e.target.value) })}>
          {[3, 5, 7, 10, 14].map((d) => <option key={d} value={d}>{d}</option>)}
        </select>
      </label>
    </div>
  );
}
