// Generates synthetic daily creative data with a few known patterns
// (healthy, fatiguing, early warning, new). Seeded, so output is reproducible.
// Usage: npm run sample-data
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const OUT = join(__dirname, '..', 'public', 'sample-data', 'creative_daily_sample.csv');

// Mulberry32: small seeded PRNG.
function rng(seed) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = rng(20261212);
const noise = (pct) => 1 + (rand() * 2 - 1) * pct;

const DAYS = 28;
const START = new Date('2026-11-01T00:00:00Z');

// profile: how frequency and CTR move over the creative's life (t = 0..1)
const PROFILES = {
  healthy: { freq: (t) => 1.25 + 0.15 * t, ctr: (t) => 1.0 - 0.05 * t },
  fatiguing: { freq: (t) => 1.2 + 1.5 * t ** 1.4, ctr: (t) => 1.0 - 0.55 * t ** 1.3 },
  watch: { freq: (t) => 1.25 + 0.55 * t, ctr: (t) => 1.0 - 0.17 * t },
  improving: { freq: (t) => 1.3 + 0.1 * t, ctr: (t) => 0.9 + 0.2 * t },
};

const CREATIVES = [
  { id: 'ad_001', name: 'UGC_Hook_PriceDrop_15s', campaign: 'Prospecting_Broad', profile: 'fatiguing', spend: 420, ctr: 0.021, cvr: 0.035, aov: 48 },
  { id: 'ad_002', name: 'UGC_Hook_Unboxing_20s', campaign: 'Prospecting_Broad', profile: 'healthy', spend: 260, ctr: 0.017, cvr: 0.032, aov: 52 },
  { id: 'ad_003', name: 'Motion_Promo_Countdown_10s', campaign: 'Prospecting_Broad', profile: 'watch', spend: 180, ctr: 0.015, cvr: 0.03, aov: 50 },
  { id: 'ad_004', name: 'Static_Carousel_Bestsellers', campaign: 'Prospecting_Broad', profile: 'healthy', spend: 90, ctr: 0.011, cvr: 0.028, aov: 55 },
  { id: 'ad_005', name: 'Creator_Review_30s', campaign: 'Prospecting_Interest', profile: 'fatiguing', spend: 150, ctr: 0.019, cvr: 0.025, aov: 47 },
  { id: 'ad_006', name: 'UGC_Hook_Tutorial_25s', campaign: 'Prospecting_Interest', profile: 'improving', spend: 140, ctr: 0.016, cvr: 0.033, aov: 51 },
  { id: 'ad_007', name: 'Motion_Feature_Explainer_15s', campaign: 'Prospecting_Interest', profile: 'healthy', spend: 70, ctr: 0.013, cvr: 0.022, aov: 45 },
  { id: 'ad_008', name: 'DPA_Catalog_Default', campaign: 'Retargeting_Viewers', profile: 'fatiguing', spend: 110, ctr: 0.024, cvr: 0.06, aov: 58 },
  { id: 'ad_009', name: 'Static_Offer_FreeShipping', campaign: 'Retargeting_Viewers', profile: 'watch', spend: 60, ctr: 0.02, cvr: 0.055, aov: 54 },
  { id: 'ad_010', name: 'UGC_Testimonial_NewBatch_15s', campaign: 'Retargeting_Viewers', profile: 'healthy', spend: 80, ctr: 0.022, cvr: 0.05, aov: 56, startDay: 23 },
  { id: 'ad_011', name: 'Creator_Duet_Challenge_20s', campaign: 'Prospecting_Broad', profile: 'healthy', spend: 35, ctr: 0.018, cvr: 0.03, aov: 49, startDay: 10 },
];

const rows = [['date', 'ad_id', 'ad_name', 'campaign', 'spend', 'impressions', 'reach', 'clicks', 'conversions', 'revenue']];

for (const c of CREATIVES) {
  const p = PROFILES[c.profile];
  const start = c.startDay || 0;
  const life = DAYS - start;
  for (let d = start; d < DAYS; d++) {
    const t = life > 1 ? (d - start) / (DAYS - 1) : 0;
    const date = new Date(START.getTime() + d * 86400000).toISOString().slice(0, 10);
    const spend = c.spend * noise(0.12);
    const cpm = 6.5 * (1 + 0.25 * t) * noise(0.08); // CPM creeps up as the audience saturates
    const impressions = Math.round((spend / cpm) * 1000);
    const frequency = p.freq(t) * noise(0.04);
    const reach = Math.round(impressions / frequency);
    const clicks = Math.round(impressions * c.ctr * p.ctr(t) * noise(0.07));
    const conversions = Math.round(clicks * c.cvr * noise(0.25));
    const revenue = conversions * c.aov * noise(0.15);
    rows.push([date, c.id, c.name, c.campaign, spend.toFixed(2), impressions, reach, clicks, conversions, revenue.toFixed(2)]);
  }
}

mkdirSync(dirname(OUT), { recursive: true });
writeFileSync(OUT, rows.map((r) => r.join(',')).join('\n') + '\n');
console.log(`Wrote ${rows.length - 1} rows to ${OUT}`);
