/* Sweet Tycoon — display containers drawn on canvas: the jar on the shelf and the patience bar. */
import { cv, rrect } from './canvas.js';
import { sweetIcon } from './icons.js';

const jarCache = new Map(), barCache = new Map();

export function jarCanvas(recipe, fill, w, h, soldOut) {
  const key = recipe ? recipe.id + ':' + Math.round(fill * 10) + (soldOut ? ':so' : '') : 'empty';
  if (jarCache.has(key)) return jarCache.get(key);
  const c = cv(w, h), x = c.getContext('2d');
  x.clearRect(0, 0, w, h);
  const jw = w * 0.72, jh = h * 0.78, jx = (w - jw) / 2, jy = h - jh;
  // jar body
  x.fillStyle = 'rgba(190,225,255,.16)'; rrect(x, jx, jy, jw, jh, 8); x.fill();
  x.strokeStyle = 'rgba(230,245,255,.55)'; x.lineWidth = 2; rrect(x, jx, jy, jw, jh, 8); x.stroke();
  // lid
  x.fillStyle = '#c9a227'; rrect(x, jx - 3, jy - h * 0.08, jw + 6, h * 0.09, 4); x.fill();
  // sweets inside
  if (recipe) {
    const candy = sweetIcon(recipe, 30);
    const rows = Math.ceil(jh / 26);
    const total = Math.max(0, Math.round(fill * rows * 3));
    for (let i = 0; i < total; i++) {
      const col = i % 3, row = Math.floor(i / 3) % rows;
      x.drawImage(candy, jx + 4 + col * (jw - 12) / 3, jy + 5 + row * 26, 24, 24);
    }
    // label
    x.fillStyle = 'rgba(20,12,30,.72)'; rrect(x, jx + 3, jy + jh * 0.62, jw - 6, h * 0.16, 4); x.fill();
    x.fillStyle = '#ffd45e'; x.font = 'bold ' + Math.round(Math.max(7, h * 0.1)) + 'px Trebuchet MS, sans-serif';
    x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText('★'.repeat(recipe.tier), w / 2, jy + jh * 0.62 + h * 0.08);
    if (soldOut) {
      x.fillStyle = 'rgba(20,12,30,.55)'; rrect(x, jx, jy, jw, jh, 8); x.fill();
      x.save(); x.translate(w / 2, jy + jh * 0.42); x.rotate(-0.28);
      x.fillStyle = '#d6453a'; rrect(x, -jw * 0.62, -h * 0.085, jw * 1.24, h * 0.17, 3); x.fill();
      x.fillStyle = '#fff'; x.font = 'bold ' + Math.round(Math.max(8, h * 0.105)) + 'px Trebuchet MS, sans-serif';
      x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('SOLD OUT', 0, 1);
      x.restore();
    }
  } else {
    x.fillStyle = 'rgba(255,255,255,.2)'; x.font = 'bold ' + Math.round(h * 0.1) + 'px sans-serif';
    x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText('EMPTY', w / 2, jy + jh / 2);
  }
  jarCache.set(key, c);
  return c;
}

export function barCanvas(p, w, h) {
  const key = Math.round(p * 20) + ':' + w + ':' + h;
  if (barCache.has(key)) return barCache.get(key);
  const c = cv(w, h), x = c.getContext('2d');
  x.fillStyle = 'rgba(0,0,0,.45)'; rrect(x, 0, 0, w, h, h / 2); x.fill();
  x.fillStyle = p > 0.45 ? '#6ee7a0' : p > 0.2 ? '#ffcf5c' : '#ff7a6b';
  rrect(x, 0, 0, Math.max(2, w * p), h, h / 2); x.fill();
  barCache.set(key, c);
  return c;
}
