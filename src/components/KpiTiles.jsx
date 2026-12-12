import { STATUS } from '../lib/saturation.js';
import { pct } from '../lib/format.js';

export default function KpiTiles({ creatives }) {
  const count = (s) => creatives.filter((c) => c.status === s).length;
  const fatiguedShare = creatives
    .filter((c) => c.status === STATUS.FATIGUED)
    .reduce((a, c) => a + c.costShare, 0);

  const tiles = [
    { label: 'Creatives tracked', value: creatives.length },
    { label: 'Fatigued', value: count(STATUS.FATIGUED) },
    { label: 'On watch', value: count(STATUS.WATCH) },
    { label: 'Recent spend on fatigued creatives', value: pct(fatiguedShare) },
  ];

  return (
    <div className="tiles">
      {tiles.map((t) => (
        <div className="tile" key={t.label}>
          <div className="tile-value">{t.value}</div>
          <div className="tile-label">{t.label}</div>
        </div>
      ))}
    </div>
  );
}
