import StatusBadge from './StatusBadge.jsx';
import { fixed, money, pct, signedPct } from '../lib/format.js';

export default function CreativeTable({ creatives, selectedId, onSelect }) {
  if (!creatives.length) return <p className="empty">No creatives match these filters.</p>;

  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Status</th>
            <th>Creative</th>
            <th className="num">Recent spend</th>
            <th className="num">Cost share</th>
            <th className="num">ROAS</th>
            <th className="num">CTR (launch → now)</th>
            <th className="num">Frequency (launch → now)</th>
            <th>Suggested action</th>
          </tr>
        </thead>
        <tbody>
          {creatives.map((c) => (
            <tr
              key={c.adId}
              className={c.adId === selectedId ? 'selected' : ''}
              onClick={() => onSelect(c.adId)}
              tabIndex={0}
              onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && onSelect(c.adId)}
            >
              <td><StatusBadge status={c.status} /></td>
              <td>
                <div className="ad-name">{c.adName}</div>
                <div className="muted">{c.campaign}</div>
              </td>
              <td className="num">{money(c.recentSpend)}</td>
              <td className="num">{pct(c.costShare, 1)}</td>
              <td className="num">{c.recent ? fixed(c.recent.roas) : '–'}</td>
              <td className="num">
                {c.recent ? <>{pct(c.baseline.ctr, 2)} → {pct(c.recent.ctr, 2)} <span className="delta">{signedPct(c.ctrChange)}</span></> : '–'}
              </td>
              <td className="num">
                {c.recent ? <>{fixed(c.baseline.frequency)} → {fixed(c.recent.frequency)} <span className="delta">{signedPct(c.freqChange)}</span></> : '–'}
              </td>
              <td>{c.action}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
