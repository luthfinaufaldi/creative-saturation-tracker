export const pct = (v, digits = 0) => `${(v * 100).toFixed(digits)}%`;
export const signedPct = (v) => `${v > 0 ? '+' : ''}${Math.round(v * 100)}%`;
export const money = (v) => v.toLocaleString(undefined, { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
export const fixed = (v, d = 2) => (Number.isFinite(v) ? v.toFixed(d) : '–');
