/* Sweet Tycoon — low level 2D canvas helpers shared by every drawing module. */
import { clamp } from '../utils.js';

export const cv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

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
  x.clearRect(0, 0, c.width, c.height);
  x.font = 'bold ' + Math.round(size || 20) + 'px Trebuchet MS, sans-serif';
  x.textAlign = 'center'; x.textBaseline = 'middle';
  x.lineWidth = 4; x.strokeStyle = 'rgba(15,8,22,.85)';
  x.strokeText(text, c.width / 2, c.height / 2);
  x.fillStyle = color || '#ffd45e';
  x.fillText(text, c.width / 2, c.height / 2);
  return c;
}
