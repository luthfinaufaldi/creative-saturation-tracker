import { describe, it, expect } from 'vitest';
import { analyze, classifyCreative, filterCreatives, normalizeRows, slope, summarize, STATUS } from './saturation.js';

// Builds `n` daily rows where frequency and CTR follow the given functions of day index.
function makeDays(n, { freq = () => 1.2, ctr = () => 0.02, impressions = 10000, spend = 100 } = {}) {
  return Array.from({ length: n }, (_, i) => {
    const date = new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10);
    return {
      date, adId: 'a', adName: 'A', campaign: 'C', spend, impressions,
      reach: Math.round(impressions / freq(i)), clicks: Math.round(impressions * ctr(i)),
      conversions: 10, revenue: spend * 2,
    };
  });
}

describe('summarize', () => {
  it('computes CTR, impression-weighted frequency and ROAS', () => {
    const s = summarize(makeDays(2, { freq: (i) => (i === 0 ? 1 : 2), ctr: () => 0.01 }));
    expect(s.ctr).toBeCloseTo(0.01);
    expect(s.frequency).toBeCloseTo(1.5);
    expect(s.roas).toBeCloseTo(2);
  });
});

describe('slope', () => {
  it('returns the least-squares slope', () => {
    expect(slope([1, 2, 3, 4])).toBeCloseTo(1);
    expect(slope([5])).toBe(0);
  });
});

describe('classifyCreative', () => {
  it('flags fatigue when frequency rises and CTR falls', () => {
    const days = makeDays(14, { freq: (i) => 1.2 + i * 0.1, ctr: (i) => 0.02 - i * 0.0008 });
    expect(classifyCreative(days).status).toBe(STATUS.FATIGUED);
  });

  it('does not flag fatigue on a frequency rise alone', () => {
    const days = makeDays(14, { freq: (i) => 1.2 + i * 0.1 });
    expect(classifyCreative(days).status).not.toBe(STATUS.FATIGUED);
  });

  it('does not flag fatigue on a CTR drop alone', () => {
    const days = makeDays(14, { ctr: (i) => 0.02 - i * 0.0008 });
    expect(classifyCreative(days).status).not.toBe(STATUS.FATIGUED);
  });

  it('marks a steady creative healthy', () => {
    expect(classifyCreative(makeDays(14)).status).toBe(STATUS.HEALTHY);
  });

  it('marks a creative with too few days as learning', () => {
    expect(classifyCreative(makeDays(10)).status).toBe(STATUS.LEARNING);
  });

  it('marks a creative with too few impressions as learning', () => {
    expect(classifyCreative(makeDays(14, { impressions: 300 })).status).toBe(STATUS.LEARNING);
  });

  it('respects a custom window', () => {
    const days = makeDays(10, { freq: (i) => 1.2 + i * 0.15, ctr: (i) => 0.02 - i * 0.0012 });
    expect(classifyCreative(days, { windowDays: 5 }).status).toBe(STATUS.FATIGUED);
  });
});

describe('analyze and filter', () => {
  const rows = normalizeRows([
    ...makeDays(14).map((d) => ({ ...d, ad_id: 'healthy', ad_name: 'Healthy', campaign: 'C1', spend: 300, revenue: 900 })),
    ...makeDays(14, { freq: (i) => 1.2 + i * 0.1, ctr: (i) => 0.02 - i * 0.0008 })
      .map((d) => ({ ...d, ad_id: 'tired', ad_name: 'Tired', campaign: 'C2', spend: 100, revenue: 50 })),
  ]);

  it('cost shares add up to 100%', () => {
    const total = analyze(rows).reduce((a, c) => a + c.costShare, 0);
    expect(total).toBeCloseTo(1);
  });

  it('sorts fatigued creatives first', () => {
    const [first] = filterCreatives(analyze(rows));
    expect(first.adId).toBe('tired');
  });

  it('filters by minimum cost share', () => {
    const out = filterCreatives(analyze(rows), { minCostShare: 0.5 });
    expect(out.map((c) => c.adId)).toEqual(['healthy']);
  });

  it('filters by ROAS range', () => {
    const out = filterCreatives(analyze(rows), { maxRoas: 1 });
    expect(out.map((c) => c.adId)).toEqual(['tired']);
  });
});
