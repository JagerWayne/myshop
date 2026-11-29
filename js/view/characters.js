/* Sweet Tycoon — customer portraits and the speech/feedback bubbles. */
import { cv, rrect } from './canvas.js';
import { ARCH } from '../data/customers.js';

const custCache = new Map();
const bubCache = new Map();

export function customerCanvas(arch, w, h) {
  const key = arch + ':' + w + ':' + h;
  if (custCache.has(key)) return custCache.get(key);
  const c = cv(w, h), x = c.getContext('2d');
  const A = ARCH[arch];
  x.clearRect(0, 0, w, h);
  const cx = w / 2;
  // body
  x.fillStyle = A.hue; x.strokeStyle = 'rgba(0,0,0,.35)'; x.lineWidth = 2;
  rrect(x, cx - w * 0.24, h * 0.42, w * 0.48, h * 0.5, 10); x.fill(); x.stroke();
  // arms
  x.strokeStyle = A.hue; x.lineWidth = Math.max(4, w * 0.09); x.lineCap = 'round';
  x.beginPath(); x.moveTo(cx - w * 0.24, h * 0.52); x.lineTo(cx - w * 0.33, h * 0.72); x.stroke();
  x.beginPath(); x.moveTo(cx + w * 0.24, h * 0.52); x.lineTo(cx + w * 0.33, h * 0.72); x.stroke();
  // legs
  x.strokeStyle = '#2c2038'; x.lineWidth = Math.max(4, w * 0.1);
  x.beginPath(); x.moveTo(cx - w * 0.12, h * 0.9); x.lineTo(cx - w * 0.14, h * 0.99); x.stroke();
  x.beginPath(); x.moveTo(cx + w * 0.12, h * 0.9); x.lineTo(cx + w * 0.14, h * 0.99); x.stroke();
  // head
  x.fillStyle = '#f2c9a0'; x.strokeStyle = 'rgba(0,0,0,.3)'; x.lineWidth = 2;
  x.beginPath(); x.arc(cx, h * 0.26, w * 0.24, 0, 7); x.fill(); x.stroke();
  // hair
  x.fillStyle = arch === 'kids' ? '#8a4b2a' : arch === 'foodie' ? '#2b2b33' : arch === 'tourist' ? '#d9b26a' : arch === 'health' ? '#7a5230' : '#43302a';
  x.beginPath(); x.arc(cx, h * 0.24, w * 0.245, Math.PI * 1.05, Math.PI * 1.95); x.fill();
  // eyes
  x.fillStyle = '#241a18';
  x.beginPath(); x.arc(cx - w * 0.085, h * 0.25, w * 0.022, 0, 7); x.fill();
  x.beginPath(); x.arc(cx + w * 0.085, h * 0.25, w * 0.022, 0, 7); x.fill();
  // accessory
  x.save();
  if (arch === 'office') { x.fillStyle = '#c0392b'; rrect(x, cx + w * 0.22, h * 0.5, w * 0.2, h * 0.22, 3); x.fill(); }
  if (arch === 'gift') { x.fillStyle = '#ffcf5c'; rrect(x, cx - w * 0.34, h * 0.44, w * 0.18, h * 0.16, 3); x.fill(); }
  if (arch === 'tourist') { x.fillStyle = '#e0653a'; rrect(x, cx - w * 0.32, h * 0.46, w * 0.16, h * 0.14, 3); x.fill(); }
  if (arch === 'health') { x.fillStyle = '#6ee7a0'; rrect(x, cx - w * 0.32, h * 0.44, w * 0.16, h * 0.14, 3); x.fill(); }
  if (arch === 'foodie') { x.fillStyle = '#e8d3b0'; x.beginPath(); x.arc(cx, h * 0.2, w * 0.26, 0, 7); x.fill(); x.fillStyle = '#c39bff'; x.beginPath(); x.arc(cx, h * 0.2, w * 0.26, 0, 7); x.stroke(); }
  x.restore();
  custCache.set(key, c);
  return c;
}

export function bubbleCanvas(kind, size) {
  const key = kind + ':' + size;
  if (bubCache.has(key)) return bubCache.get(key);
  const c = cv(size, size), x = c.getContext('2d');
  x.clearRect(0, 0, size, size);
  if (kind === 'heart') {
    x.fillStyle = '#ff5d8f'; x.beginPath();
    const s = size * 0.36, cx = size / 2, cy = size * 0.55;
    x.moveTo(cx, cy + s * 0.85);
    x.bezierCurveTo(cx - s * 1.3, cy - s * 0.15, cx - s * 0.45, cy - s * 1.1, cx, cy - s * 0.35);
    x.bezierCurveTo(cx + s * 0.45, cy - s * 1.1, cx + s * 1.3, cy - s * 0.15, cx, cy + s * 0.85);
    x.fill();
  } else if (kind === 'anger') {
    x.fillStyle = '#ff7a6b';
    x.font = 'bold ' + Math.round(size * 0.8) + 'px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText('!', size / 2, size * 0.58);
  } else if (kind === 'star') {
    x.fillStyle = '#ffd45e'; x.font = 'bold ' + Math.round(size * 0.7) + 'px sans-serif';
    x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('★', size / 2, size * 0.55);
  } else if (kind === 'crate') {
    x.strokeStyle = '#ffd45e'; x.lineWidth = 2; x.fillStyle = 'rgba(255,212,94,.2)';
    rrect(x, size * 0.18, size * 0.28, size * 0.64, size * 0.48, 5); x.fill(); x.stroke();
    x.beginPath(); x.moveTo(size * 0.18, size * 0.52); x.lineTo(size * 0.82, size * 0.52); x.stroke();
  } else if (kind.indexOf('e:') === 0) {
    x.fillStyle = 'rgba(255,255,255,.95)';
    rrect(x, size * 0.08, size * 0.08, size * 0.84, size * 0.72, size * 0.18); x.fill();
    x.beginPath(); x.moveTo(size * 0.34, size * 0.78); x.lineTo(size * 0.5, size * 0.96); x.lineTo(size * 0.56, size * 0.78); x.closePath(); x.fill();
    x.font = Math.round(size * 0.42) + 'px serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText(kind.slice(2), size / 2, size * 0.42);
  } else {
    // craving bubble: rounded speech bubble with an icon glyph
    x.fillStyle = 'rgba(255,255,255,.95)';
    rrect(x, size * 0.08, size * 0.08, size * 0.84, size * 0.72, size * 0.18); x.fill();
    x.beginPath(); x.moveTo(size * 0.34, size * 0.78); x.lineTo(size * 0.5, size * 0.96); x.lineTo(size * 0.56, size * 0.78); x.closePath(); x.fill();
  }
  bubCache.set(key, c);
  return c;
}
