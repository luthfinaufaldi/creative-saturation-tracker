import { useEffect, useMemo, useState } from 'react';
import Papa from 'papaparse';
import { analyze, DEFAULT_SETTINGS, filterCreatives, normalizeRows } from './lib/saturation.js';
import Filters from './components/Filters.jsx';
import KpiTiles from './components/KpiTiles.jsx';
import CreativeTable from './components/CreativeTable.jsx';
import DetailPanel from './components/DetailPanel.jsx';

const SAMPLE_URL = `${import.meta.env.BASE_URL}sample-data/creative_daily_sample.csv`;
const REQUIRED = ['date', 'ad_id', 'spend', 'impressions', 'reach', 'clicks'];

export default function App() {
  const [rows, setRows] = useState([]);
  const [source, setSource] = useState('');
  const [error, setError] = useState('');
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [filters, setFilters] = useState({ campaign: 'all', status: 'all', minCostSharePct: 0, minRoas: '', maxRoas: '' });
  const [selectedId, setSelectedId] = useState(null);

  const load = (input, label) => {
    Papa.parse(input, {
      header: true,
      skipEmptyLines: true,
      download: typeof input === 'string',
      complete: ({ data, meta }) => {
        const missing = REQUIRED.filter((c) => !meta.fields.includes(c));
        if (missing.length) {
          setError(`Missing columns: ${missing.join(', ')}`);
          return;
        }
        setError('');
        setRows(normalizeRows(data));
        setSource(label);
        setSelectedId(null);
      },
      error: (e) => setError(e.message),
    });
  };

  useEffect(() => load(SAMPLE_URL, 'sample data'), []);

  const creatives = useMemo(() => analyze(rows, settings), [rows, settings]);
  const campaigns = useMemo(() => [...new Set(creatives.map((c) => c.campaign))].sort(), [creatives]);
  const visible = useMemo(
    () => filterCreatives(creatives, { ...filters, minCostShare: Number(filters.minCostSharePct || 0) / 100 }),
    [creatives, filters],
  );
  const selected = visible.find((c) => c.adId === selectedId) || visible[0];

  return (
    <main>
      <header className="top">
        <div>
          <h1>Creative Saturation Tracker</h1>
          <p className="muted">
            Flags ads people have seen too often: frequency up and CTR down against the creative's own launch window.
          </p>
        </div>
        <div className="actions">
          <label className="button">
            Upload CSV
            <input type="file" accept=".csv" hidden onChange={(e) => e.target.files[0] && load(e.target.files[0], e.target.files[0].name)} />
          </label>
          <button type="button" className="button secondary" onClick={() => load(SAMPLE_URL, 'sample data')}>Load sample data</button>
        </div>
      </header>

      {error && <p className="error" role="alert">{error}</p>}
      {source && <p className="muted small">Showing {source}: {rows.length} daily rows.</p>}

      <Filters campaigns={campaigns} filters={filters} onChange={setFilters} settings={settings} onSettings={setSettings} />
      <KpiTiles creatives={visible} />
      <DetailPanel creative={selected} windowDays={settings.windowDays} />
      <CreativeTable creatives={visible} selectedId={selected && selected.adId} onSelect={setSelectedId} />

      <footer className="muted small">
        Rule: <strong>Fatigued</strong> when frequency rises ≥ {Math.round(settings.freqRisePct * 100)}% and CTR falls ≥{' '}
        {Math.round(settings.ctrDropPct * 100)}% between the first and last {settings.windowDays} days.{' '}
        <strong>Watch</strong> when one signal crosses and the other is moving. Cost share is each creative's share of spend in the recent window.
      </footer>
    </main>
  );
}
