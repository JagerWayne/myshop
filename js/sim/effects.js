/* Sweet Tycoon — visual effects: floating text, bubbles and small sprite particles (steam, sparks, coins, rings). */
import { cv } from '../view/canvas.js';
import { textCanvas } from '../view/canvas.js';
import { bubbleCanvas } from '../view/characters.js';
import { rnd } from '../utils.js';

export const FX = [];   // particles in shop space; the scene draws them, simStep moves them
export const OVEN = { x: 0, y: 0, w: 0, h: 0 };    // where the scene drew the oven and the phone (for emitters)
export const PHONE = { x: 0, y: 0, w: 0, h: 0 };
const MAX_FX = 90;

function push(p) { if (FX.length >= MAX_FX) FX.shift(); FX.push(p); }
export function addFloat(text, color, x, y, w, h) {
  push({ canvas: textCanvas(text, color, h ? h * 0.62 : 18, w || 96, h || 34), x, y, vy: -34, life: 1.2, max: 1.2, kind: 'text' });
}
export function addBubble(kind, x, y) {
  push({ canvas: bubbleCanvas(kind, 30), x, y, vy: -16, life: 1.4, max: 1.4, kind: 'bubble' });
}

/* small cached sprites */
const cache = new Map();
function sprite(key, size, draw) {
  if (!cache.has(key)) { const c = cv(size, size), x = c.getContext('2d'); draw(x, size); cache.set(key, c); }
  return cache.get(key);
}
const puff = () => sprite('puff', 40, (x, s) => {
  const g = x.createRadialGradient(s / 2, s / 2, 2, s / 2, s / 2, s / 2);
  g.addColorStop(0, 'rgba(255,255,255,.75)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, s, s);
});
const spark = (col) => sprite('spark' + col, 24, (x, s) => {
  x.translate(s / 2, s / 2); x.fillStyle = col; x.shadowColor = col; x.shadowBlur = 6;
  x.beginPath();
  for (let i = 0; i < 8; i++) { const r = i % 2 ? s * 0.12 : s * 0.42, a = (i / 8) * Math.PI * 2; x.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
  x.closePath(); x.fill();
});
const coin = () => sprite('coin', 22, (x, s) => {
  x.fillStyle = '#ffcf4a'; x.strokeStyle = '#a9741a'; x.lineWidth = 2;
  x.beginPath(); x.arc(s / 2, s / 2, s * 0.4, 0, 7); x.fill(); x.stroke();
  x.fillStyle = '#a9741a'; x.font = 'bold 12px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('€', s / 2, s / 2 + 1);
});
const ring = (col) => sprite('ring' + col, 64, (x, s) => {
  x.strokeStyle = col; x.lineWidth = 3; x.beginPath(); x.arc(s / 2, s / 2, s * 0.42, 0, 7); x.stroke();
});

/* emitters: life is in game minutes like the text particles, s = scale (grows with grow per minute) */
export function steam(x, y) {
  push({ canvas: puff(), x: x + rnd(-14, 14), y, vx: rnd(-1, 1), vy: -26, life: 1.6, max: 1.6, s: 0.5, grow: 0.5, kind: 'fx' });
}
export function sparkBurst(x, y, n) {
  for (let i = 0; i < (n || 12); i++) {
    const a = (i / (n || 12)) * Math.PI * 2 + rnd(-0.2, 0.2), v = rnd(40, 90);
    push({ canvas: spark(i % 2 ? '#ffe27a' : '#ffffff'), x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 20, life: 1.1, max: 1.1, s: rnd(0.7, 1.2), grow: -0.3, g: 60, kind: 'fx' });
  }
}
export function coinPop(x, y) {
  for (let i = 0; i < 3; i++) push({ canvas: coin(), x: x + rnd(-8, 8), y, vx: rnd(-18, 18), vy: rnd(-95, -70), life: 1.0, max: 1.0, s: 1, g: 150, kind: 'fx' });
}
export function ringWave(x, y, col) {
  for (let i = 0; i < 2; i++) push({ canvas: ring(col || '#ffe27a'), x, y, vy: 0, life: 0.9 + i * 0.25, max: 0.9 + i * 0.25, s: 0.3 + i * 0.2, grow: 1.4, kind: 'fx' });
}
