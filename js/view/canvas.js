/* Sweet Tycoon — low level 2D canvas helpers shared by every drawing module. */
import { clamp } from '../utils.js';

/* Canvases are allocated at device resolution (capped at 2x) so they stay sharp when the stage draws them in perspective.
   Callers keep drawing in LOGICAL pixels: the 2D context is scaled once, on first use, and c.lw / c.lh hold the logical size. */
export const dprScale = () => Math.min((typeof window !== 'undefined' && window.devicePixelRatio) || 1, 2);
export const cv = (w, h) => {
  const s = dprScale(), c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w * s)); c.height = Math.max(1, Math.round(h * s));
  c.lw = w; c.lh = h;
  if (s !== 1) {
    const get = c.getContext.bind(c);
    c.getContext = (type, opts) => { const x = get(type, opts); if (type === '2d' && x && !c.scaled) { c.scaled = true; x.scale(s, s); } return x; };
  }
  return c;
};

export function rrect(ctx, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
export function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  let r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  r = clamp(Math.round(r + amt), 0, 255); g = clamp(Math.round(g + amt), 0, 255); b = clamp(Math.round(b + amt), 0, 255);
  return '#' + ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1);
}
export function withAlpha(hex, a) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}
export function textCanvas(text, color, size, w, h) {
  const c = cv(w || 96, h || 40), x = c.getContext('2d');
  x.clearRect(0, 0, c.lw, c.lh);
  x.font = 'bold ' + Math.round(size || 20) + 'px Trebuchet MS, sans-serif';
  x.textAlign = 'center'; x.textBaseline = 'middle';
  x.lineWidth = 4; x.strokeStyle = 'rgba(15,8,22,.85)';
  x.strokeText(text, c.lw / 2, c.lh / 2);
  x.fillStyle = color || '#ffd45e';
  x.fillText(text, c.lw / 2, c.lh / 2);
  return c;
}
