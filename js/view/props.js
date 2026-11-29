/* Sweet Tycoon — shop props drawn on canvas: oven, cooling rack and the kitchen phone. */
import { cv, rrect } from './canvas.js';
import { sweetIcon } from './icons.js';

const ovenCache = new Map(), rackCache = new Map(), phoneCache = new Map();

export function ovenCanvas(w, h, glow) {
  const lvl = glow ? Math.min(3, Math.max(1, +glow || 1)) : 0;   // 0 = off, 1..3 = pulsing glow
  const key = w + 'x' + h + ':' + lvl;
  if (ovenCache.has(key)) return ovenCache.get(key);
  const c = cv(w, h), x = c.getContext('2d');
  x.clearRect(0, 0, w, h);
  const bw = w * 0.86, bh = h * 0.84, bx = (w - bw) / 2, by = h - bh;
  x.fillStyle = '#5c5a63'; rrect(x, bx, by, bw, bh, 10); x.fill();
  x.fillStyle = '#75737e'; rrect(x, bx + 3, by + 3, bw - 6, bh * 0.22, 8); x.fill();
  // knobs
  x.fillStyle = '#d8d3c8';
  for (let i = 0; i < 2; i++) { x.beginPath(); x.arc(bx + bw * (0.28 + i * 0.44), by + bh * 0.12, bw * 0.07, 0, 7); x.fill(); }
  // door glass
  const gx = bx + 8, gy = by + bh * 0.28, gw = bw - 16, gh = bh * 0.6;
  x.fillStyle = '#20232b'; rrect(x, gx, gy, gw, gh, 8); x.fill();
  if (lvl) {
    const gg = x.createLinearGradient(0, gy, 0, gy + gh);
    gg.addColorStop(0, 'rgba(255,170,70,' + (0.62 + lvl * 0.1) + ')'); gg.addColorStop(1, 'rgba(255,110,40,' + (0.3 + lvl * 0.08) + ')');
    x.fillStyle = gg; rrect(x, gx + 3, gy + 3, gw - 6, gh - 6, 6); x.fill();
    const halo = x.createRadialGradient(w / 2, gy + gh / 2, 4, w / 2, gy + gh / 2, gh);
    halo.addColorStop(0, 'rgba(255,180,80,' + (0.18 + lvl * 0.08) + ')'); halo.addColorStop(1, 'rgba(255,180,80,0)');
    x.fillStyle = halo; x.fillRect(0, 0, w, h);
  }
  // tray silhouette
  x.fillStyle = lvl ? 'rgba(120,60,20,.75)' : 'rgba(120,130,150,.35)';
  rrect(x, gx + 10, gy + gh * 0.55, gw - 20, gh * 0.16, 4); x.fill();
  // handle
  x.fillStyle = '#c9c4ba'; rrect(x, bx + 6, gy - 8, bw - 12, 8, 4); x.fill();
  // feet
  x.fillStyle = '#3a3840'; rrect(x, bx + 8, by + bh - 6, 14, 8, 3); x.fill();
  rrect(x, bx + bw - 22, by + bh - 6, 14, 8, 3); x.fill();
  ovenCache.set(key, c);
  return c;
}

export function rackCanvas(w, h, items) {
  const sig = w + 'x' + h + ':' + items.map((i) => i.id + i.qty).join(',');
  if (rackCache.has(sig)) return rackCache.get(sig);
  const c = cv(w, h), x = c.getContext('2d');
  x.clearRect(0, 0, w, h);
  const rw = w * 0.92, rh = h * 0.5, rx = (w - rw) / 2, ry = h - rh;
  // wires
  x.strokeStyle = 'rgba(210,215,230,.75)'; x.lineWidth = 2;
  for (let i = 0; i <= 8; i++) { const px = rx + (rw / 8) * i; x.beginPath(); x.moveTo(px, ry); x.lineTo(px, ry + rh); x.stroke(); }
  for (let i = 0; i <= 3; i++) { const py = ry + (rh / 3) * i; x.beginPath(); x.moveTo(rx, py); x.lineTo(rx + rw, py); x.stroke(); }
  x.strokeStyle = 'rgba(180,190,210,.8)'; x.lineWidth = 3;
  x.beginPath(); x.moveTo(rx - 6, ry + rh); x.lineTo(rx + rw + 6, ry + rh); x.stroke();
  // baked goods on the rack
  items.slice(0, 6).forEach((it, i) => {
    const size = Math.min(28, rw / 6);
    const px = rx + 6 + i * (rw / 6), py = ry - size * 0.6;
    x.drawImage(it.icon, px, py, size, size);
    if (it.qty > 1) {
      x.font = 'bold 11px Trebuchet MS, sans-serif'; x.textAlign = 'center';
      x.strokeStyle = 'rgba(0,0,0,.7)'; x.lineWidth = 3;
      x.strokeText('×' + it.qty, px + size / 2, py + size + 4);
      x.fillStyle = '#ffd45e'; x.fillText('×' + it.qty, px + size / 2, py + size + 4);
    }
  });
  rackCache.set(sig, c);
  return c;
}

export function phoneCanvas(w, h, ring) {
  const key = w + 'x' + h + ':' + (ring ? 1 : 0);
  if (phoneCache.has(key)) return phoneCache.get(key);
  const c = cv(w, h), x = c.getContext('2d');
  x.clearRect(0, 0, w, h);
  const bw = w * 0.8, bh = h * 0.66, bx = (w - bw) / 2, by = h - bh;
  x.fillStyle = '#b8342f'; rrect(x, bx, by, bw, bh, 8); x.fill();
  x.fillStyle = '#d94b44'; rrect(x, bx + 3, by + 3, bw - 6, bh * 0.4, 6); x.fill();
  x.fillStyle = 'rgba(255,255,255,.25)'; x.beginPath(); x.ellipse(bx + bw * 0.3, by + bh * 0.18, bw * 0.2, bh * 0.1, -0.4, 0, 7); x.fill();
  // handset
  x.strokeStyle = '#2b2b31'; x.lineWidth = 7; x.lineCap = 'round';
  x.beginPath(); x.moveTo(bx - 4, by + 4); x.lineTo(bx + bw + 4, by + 4); x.stroke();
  x.fillStyle = '#2b2b31';
  rrect(x, bx - 10, by - 4, 12, 14, 4); x.fill();
  rrect(x, bx + bw - 2, by - 4, 12, 14, 4); x.fill();
  // dial
  x.fillStyle = '#f2ead8'; x.beginPath(); x.arc(bx + bw / 2, by + bh * 0.68, bh * 0.16, 0, 7); x.fill();
  x.fillStyle = '#3a3a42'; x.beginPath(); x.arc(bx + bw / 2, by + bh * 0.68, bh * 0.07, 0, 7); x.fill();
  if (ring) {
    x.strokeStyle = 'rgba(255,214,120,.9)'; x.lineWidth = 3;
    for (let i = 0; i < 2; i++) {
      x.beginPath(); x.arc(bx + bw / 2, by - 2, 16 + i * 8, Math.PI * 1.15, Math.PI * 1.85); x.stroke();
    }
  }
  phoneCache.set(key, c);
  return c;
}

