/**
 * Creative saturation detection.
 *
 * A creative is "saturating" when the same people keep seeing it (frequency
 * rises) and they stop responding to it (CTR falls). Either signal alone is
 * noisy: frequency can rise because a campaign narrowed its audience, and CTR
 * can dip on a bad weekend. Requiring both, measured against the creative's own
 * early performance, catches real fatigue without flagging normal variance.
 *
 * Pure functions only, so everything here is unit-tested (saturation.test.js).
 */

export const STATUS = {
  FATIGUED: 'Fatigued',
  WATCH: 'Watch',
  HEALTHY: 'Healthy',
  LEARNING: 'Learning',
};

export const DEFAULT_SETTINGS = {
  windowDays: 7,          // size of the baseline and recent windows
  freqRisePct: 0.25,      // frequency up ≥ 25% vs baseline
  ctrDropPct: 0.20,       // CTR down ≥ 20% vs baseline
  minImpressions: 5000,   // per window; below this the creative is "Learning"
};

const num = (v) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};

/** Normalizes raw CSV rows (strings) into typed daily rows. Bad rows are dropped. */
export function normalizeRows(rawRows) {
  return rawRows
    .filter((r) => r && r.date && r.ad_id)
    .map((r) => ({
      date: String(r.date).slice(0, 10),
      adId: String(r.ad_id),
      adName: r.ad_name ? String(r.ad_name) : String(r.ad_id),
      campaign: r.campaign ? String(r.campaign) : '(none)',
      spend: num(r.spend),
      impressions: num(r.impressions),
      reach: num(r.reach),
      clicks: num(r.clicks),
      conversions: num(r.conversions),
      revenue: num(r.revenue),
    }));
}

/** Sums a set of daily rows into window totals and derived rates. */
export function summarize(days) {
  const t = days.reduce(
    (a, d) => {
      a.spend += d.spend;
      a.impressions += d.impressions;
      a.clicks += d.clicks;
      a.conversions += d.conversions;
      a.revenue += d.revenue;
      // Reach is not additive across days, so frequency is averaged per day,
      // weighted by impressions.
      if (d.reach > 0) a.freqWeighted += (d.impressions / d.reach) * d.impressions;
      return a;
    },
    { spend: 0, impressions: 0, clicks: 0, conversions: 0, revenue: 0, freqWeighted: 0 },
  );
  return {
    spend: t.spend,
    impressions: t.impressions,
    clicks: t.clicks,
    conversions: t.conversions,
    revenue: t.revenue,
    ctr: t.impressions > 0 ? t.clicks / t.impressions : 0,
    frequency: t.impressions > 0 ? t.freqWeighted / t.impressions : 0,
    roas: t.spend > 0 ? t.revenue / t.spend : 0,
  };
}

/** Least-squares slope of y over x = 0..n-1. */
export function slope(values) {
  const n = values.length;
  if (n < 2) return 0;
  const meanX = (n - 1) / 2;
  const meanY = values.reduce((a, b) => a + b, 0) / n;
  let numr = 0;
  let den = 0;
  values.forEach((y, x) => {
    numr += (x - meanX) * (y - meanY);
    den += (x - meanX) ** 2;
  });
  return den === 0 ? 0 : numr / den;
}

const pctChange = (from, to) => (from > 0 ? (to - from) / from : 0);

/**
 * Classifies one creative from its daily rows.
 * Baseline = its first `windowDays` days; recent = its last `windowDays` days.
 */
export function classifyCreative(days, settings = DEFAULT_SETTINGS) {
  const s = { ...DEFAULT_SETTINGS, ...settings };
  const sorted = [...days].sort((a, b) => a.date.localeCompare(b.date));
  const w = s.windowDays;

  const base = { daysActive: sorted.length, series: sorted };

  if (sorted.length < w * 2) {
    return { ...base, status: STATUS.LEARNING, reason: `${sorted.length} days of data, needs ${w * 2}` };
  }

  const baseline = summarize(sorted.slice(0, w));
  const recent = summarize(sorted.slice(-w));

  if (baseline.impressions < s.minImpressions || recent.impressions < s.minImpressions) {
    return { ...base, baseline, recent, status: STATUS.LEARNING, reason: 'Not enough impressions to judge' };
  }

  const freqChange = pctChange(baseline.frequency, recent.frequency);
  const ctrChange = pctChange(baseline.ctr, recent.ctr);
  const recentCtrs = sorted.slice(-w).map((d) => (d.impressions > 0 ? d.clicks / d.impressions : 0));
  // CTR trend inside the recent window, as % of recent CTR per day.
  const ctrTrend = recent.ctr > 0 ? slope(recentCtrs) / recent.ctr : 0;

  const freqUp = freqChange >= s.freqRisePct;
  const ctrDown = ctrChange <= -s.ctrDropPct;
  const halfFreq = freqChange >= s.freqRisePct / 2;
  const halfCtr = ctrChange <= -s.ctrDropPct / 2;

  let status = STATUS.HEALTHY;
  let reason = 'Frequency and CTR are holding';
  if (freqUp && ctrDown) {
    status = STATUS.FATIGUED;
    reason = 'Frequency is up and CTR is down vs. launch';
  } else if ((freqUp && halfCtr) || (ctrDown && halfFreq) || (halfFreq && halfCtr && ctrTrend < 0)) {
    status = STATUS.WATCH;
    reason = 'Early signs: one signal crossed, the other is moving';
  }

  // 0..1 score used for sorting: how far past both thresholds the creative is.
  const severity =
    Math.max(0, Math.min(1, freqChange / (s.freqRisePct * 2))) *
    Math.max(0, Math.min(1, -ctrChange / (s.ctrDropPct * 2)));

  return { ...base, baseline, recent, freqChange, ctrChange, ctrTrend, severity, status, reason };
}

/** Suggested next step for a classified creative, given how much spend it carries. */
export function suggestAction(c) {
  const bigSpender = c.costShare >= 0.10;
  switch (c.status) {
    case STATUS.FATIGUED:
      return bigSpender ? 'Replace now, it carries a large share of spend' : 'Rotate out or refresh the hook';
    case STATUS.WATCH:
      return 'Prepare a new variant';
    case STATUS.LEARNING:
      return 'Wait for more data';
    default:
      return c.recent && c.recent.roas > 0 && bigSpender ? 'Keep, consider scaling' : 'Keep running';
  }
}

/**
 * Groups daily rows by creative and classifies each one.
 * Cost share is the creative's share of total spend in the recent window.
 */
export function analyze(rows, settings = DEFAULT_SETTINGS) {
  const byAd = new Map();
  for (const r of rows) {
    if (!byAd.has(r.adId)) byAd.set(r.adId, []);
    byAd.get(r.adId).push(r);
  }

  const creatives = [...byAd.entries()].map(([adId, days]) => ({
    adId,
    adName: days[0].adName,
    campaign: days[0].campaign,
    ...classifyCreative(days, settings),
  }));

  // Recent-window spend for every creative (learning ones included) so shares add up to 100%.
  const w = { ...DEFAULT_SETTINGS, ...settings }.windowDays;
  const recentSpend = (c) => summarize([...c.series].sort((a, b) => a.date.localeCompare(b.date)).slice(-w)).spend;
  const total = creatives.reduce((a, c) => a + recentSpend(c), 0);

  return creatives.map((c) => {
    const spend = recentSpend(c);
    const withShare = { ...c, recentSpend: spend, costShare: total > 0 ? spend / total : 0 };
    return { ...withShare, action: suggestAction(withShare) };
  });
}

const ORDER = { [STATUS.FATIGUED]: 0, [STATUS.WATCH]: 1, [STATUS.HEALTHY]: 2, [STATUS.LEARNING]: 3 };

/** Applies the UI filters and sorts fatigued, high-spend creatives first. */
export function filterCreatives(creatives, f = {}) {
  return creatives
    .filter((c) => !f.campaign || f.campaign === 'all' || c.campaign === f.campaign)
    .filter((c) => !f.status || f.status === 'all' || c.status === f.status)
    .filter((c) => c.costShare >= (f.minCostShare || 0))
    .filter((c) => {
      const roas = c.recent ? c.recent.roas : summarize(c.series).roas;
      if (f.minRoas != null && f.minRoas !== '' && roas < Number(f.minRoas)) return false;
      if (f.maxRoas != null && f.maxRoas !== '' && roas > Number(f.maxRoas)) return false;
      return true;
    })
    .sort((a, b) => ORDER[a.status] - ORDER[b.status] || (b.severity || 0) - (a.severity || 0) || b.costShare - a.costShare);
}
