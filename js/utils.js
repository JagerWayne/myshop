/* Sweet Tycoon — small pure helpers (numbers, formatting, ids, escaping). */
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const rnd = (a, b) => a + Math.random() * (b - a);
export const pick = (arr) => arr[(Math.random() * arr.length) | 0];
export const money = (v) => '€' + (Math.round(v * 100) / 100).toFixed(2);
export const money0 = (v) => '€' + Math.round(v);
export const clockStr = (m) => {
  const mm = Math.max(0, Math.min(24 * 60 - 1, Math.floor(m)));
  return String(Math.floor(mm / 60)).padStart(2, '0') + ':' + String(mm % 60).padStart(2, '0');
};
export const uid = (() => { let n = 0; return (p) => p + (++n) + '_' + Math.random().toString(36).slice(2, 6); })();
export function esc(s) { return String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }
