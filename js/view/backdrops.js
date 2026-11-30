/* Sweet Tycoon — room backdrops: the home kitchen and the retail storefront. */
import { cv, rrect } from './canvas.js';
import { HUD_H } from './layout.js';

export let homeCanvas = null;
export let wallCanvas = null;
export let counterCanvas = null;
/* where the kitchen window's glass is, in stage pixels: the live sky (view/sky.js) is drawn behind the wall through this hole */
export let homeWindow = null;
/* pixel row where the wall ends and the worktop / floor begins in the current backdrop: the 3D stage cuts the canvas there into a wall and a floor plane */
export let backdropSplit = 0;

export function buildHomeBackdrop(w, h) {
  homeCanvas = cv(w, h); const x = homeCanvas.getContext('2d');
  const tableH = Math.round(h * 0.34);
  const wallH = h - tableH;
  backdropSplit = wallH;
  // warm wall
  const g = x.createLinearGradient(0, 0, 0, wallH);
  g.addColorStop(0, '#f1dcb9'); g.addColorStop(0.55, '#e8cba0'); g.addColorStop(1, '#dcb98c');
  x.fillStyle = g; x.fillRect(0, 0, w, wallH);
  // tiled backsplash
  x.strokeStyle = 'rgba(120,70,30,.12)'; x.lineWidth = 1;
  for (let y = HUD_H; y < wallH; y += 22) { x.beginPath(); x.moveTo(0, y); x.lineTo(w, y); x.stroke(); }
  for (let i = 0; i < w; i += 22) { x.beginPath(); x.moveTo(i, HUD_H); x.lineTo(i, wallH); x.stroke(); }
  // window with morning light
  const wx = w * 0.62, wy = HUD_H + 14, ww = Math.min(120, w * 0.3), wh = Math.min(96, wallH * 0.42);
  homeWindow = { x: wx, y: wy, w: ww, h: wh };
  x.save(); x.globalCompositeOperation = 'destination-out'; rrect(x, wx + 2, wy + 2, ww - 4, wh - 4, 6); x.fill(); x.restore();   // the glass is a hole: the sky shows through
  x.fillStyle = '#b07a4a'; rrect(x, wx - 6, wy + wh - 1, ww + 12, 7, 3); x.fill();                                                  // sill
  x.strokeStyle = '#9a6a45'; x.lineWidth = 5; rrect(x, wx, wy, ww, wh, 8); x.stroke();
  x.beginPath(); x.moveTo(wx + ww / 2, wy); x.lineTo(wx + ww / 2, wy + wh); x.stroke();
  x.beginPath(); x.moveTo(wx, wy + wh / 2); x.lineTo(wx + ww, wy + wh / 2); x.stroke();
  // wall shelf with ingredient jars
  const shy = HUD_H + 34;
  x.fillStyle = 'rgba(59,35,20,.22)'; x.fillRect(w * 0.06, shy, w * 0.42, 4);
  x.fillStyle = '#b07a4a'; x.fillRect(w * 0.06, shy + 4, w * 0.42, 5);
  for (let i = 0; i < 5; i++) {
    const jx = w * 0.08 + i * (w * 0.08);
    x.fillStyle = 'rgba(255,255,255,.55)'; rrect(x, jx, shy - 26, 18, 26, 4); x.fill();
    x.fillStyle = ['#f5e6c8', '#8a5a2b', '#e8c04a', '#c98fbf', '#a9d6a0'][i];
    rrect(x, jx + 2, shy - 16, 14, 16, 3); x.fill();
    x.strokeStyle = 'rgba(120,80,40,.35)'; x.lineWidth = 1; rrect(x, jx, shy - 26, 18, 26, 4); x.stroke();
  }
  // hanging pans
  x.strokeStyle = 'rgba(59,35,20,.35)'; x.lineWidth = 2;
  for (let i = 0; i < 3; i++) {
    const px2 = w * 0.14 + i * 26;
    x.beginPath(); x.moveTo(px2, HUD_H); x.lineTo(px2, HUD_H + 16); x.stroke();
    x.fillStyle = '#5b5b62'; x.beginPath(); x.arc(px2, HUD_H + 28, 10, 0, 7); x.fill();
    x.fillStyle = 'rgba(255,255,255,.12)'; x.beginPath(); x.arc(px2 - 3, HUD_H + 25, 4, 0, 7); x.fill();
  }
  // wooden worktop
  const tg = x.createLinearGradient(0, wallH, 0, h);
  tg.addColorStop(0, '#d49a63'); tg.addColorStop(0.12, '#c58a55'); tg.addColorStop(1, '#8f5c36');
  x.fillStyle = tg; x.fillRect(0, wallH, w, tableH);
  x.fillStyle = 'rgba(255,255,255,.12)'; x.fillRect(0, wallH, w, 3);
  x.strokeStyle = 'rgba(59,35,20,.16)'; x.lineWidth = 1;
  for (let i = 1; i < 5; i++) { x.beginPath(); x.moveTo(0, wallH + i * (tableH / 5)); x.lineTo(w, wallH + i * (tableH / 5)); x.stroke(); }
  // mixing bowl + rolling pin on the bench
  x.fillStyle = '#e8dccb'; x.beginPath(); x.ellipse(w * 0.14, wallH + 26, 26, 12, 0, 0, 7); x.fill();
  x.fillStyle = '#d8c9b4'; x.beginPath(); x.ellipse(w * 0.14, wallH + 22, 22, 9, 0, 0, 7); x.fill();
  x.fillStyle = '#c9a26a'; rrect(x, w * 0.26, wallH + 14, 46, 9, 5); x.fill();
  // mug
  x.fillStyle = '#e5d6c0'; rrect(x, w * 0.86, wallH + 12, 20, 24, 5); x.fill();
  x.strokeStyle = '#e5d6c0'; x.lineWidth = 4; x.beginPath(); x.arc(w * 0.86 + 13, wallH + 22, 7, -1.2, 1.2); x.stroke();
}

export function buildBackdrop(w, h) {
  wallCanvas = cv(w, h); const x = wallCanvas.getContext('2d');
  const wallH = Math.round(h * 0.62);
  backdropSplit = wallH;
  // wall
  const g = x.createLinearGradient(0, 0, 0, wallH);
  g.addColorStop(0, '#f7e1c9'); g.addColorStop(0.6, '#efd0ae'); g.addColorStop(1, '#e6c29a');
  x.fillStyle = g; x.fillRect(0, 0, w, wallH);
  x.globalAlpha = 0.16; x.strokeStyle = '#c9855a'; x.lineWidth = 2;
  for (let i = 0; i < w; i += 26) { x.beginPath(); x.moveTo(i + 8, HUD_H); x.lineTo(i + 8, wallH); x.stroke(); }
  x.globalAlpha = 1;
  // awning + signage (only when there is room below the HUD)
  const aw = 26, ay = HUD_H + 4;
  if (wallH - ay < aw + 34) { drawFloor(x, w, h, wallH); return; }
  for (let i = 0; i < w; i += 34) { x.fillStyle = i % 68 === 0 ? '#ffe3ef' : '#ff6fa5'; x.fillRect(i, ay, 17, aw); }
  x.fillStyle = 'rgba(59,35,20,.25)'; x.fillRect(0, ay + aw, w, 5);
  x.fillStyle = '#7a3a14';
  x.font = 'bold ' + Math.round(aw * 0.52) + 'px Trebuchet MS, sans-serif';
  x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillText('SWEET TYCOON', w / 2, ay + aw / 2);
  // hanging bulbs
  for (let i = 0; i < 4; i++) {
    const bx = w * (0.12 + i * 0.25);
    x.strokeStyle = 'rgba(59,35,20,.3)'; x.lineWidth = 1;
    x.beginPath(); x.moveTo(bx, ay + aw); x.lineTo(bx, ay + aw + 12); x.stroke();
    const bg = x.createRadialGradient(bx, ay + aw + 16, 0, bx, ay + aw + 16, 18);
    bg.addColorStop(0, 'rgba(255,214,140,.7)'); bg.addColorStop(1, 'rgba(255,214,140,0)');
    x.fillStyle = bg; x.beginPath(); x.arc(bx, ay + aw + 16, 18, 0, 7); x.fill();
    x.fillStyle = '#ffe6a8'; x.beginPath(); x.arc(bx, ay + aw + 16, 3.2, 0, 7); x.fill();
  }
  // shelf plank under the display jars
  x.fillStyle = 'rgba(59,35,20,.28)'; x.fillRect(0, h * 0.53, w, 5);
  x.fillStyle = 'rgba(255,255,255,.25)'; x.fillRect(0, h * 0.53 - 2, w, 2);
  drawFloor(x, w, h, wallH);
}

function drawFloor(x, w, h, wallH) {
  const fg = x.createLinearGradient(0, wallH, 0, h);
  fg.addColorStop(0, '#d6b088'); fg.addColorStop(1, '#b88c62');
  x.fillStyle = fg; x.fillRect(0, wallH, w, h - wallH);
  x.strokeStyle = 'rgba(59,35,20,.1)'; x.lineWidth = 1;
  for (let i = -h; i < w; i += 44) { x.beginPath(); x.moveTo(i, wallH); x.lineTo(i + (w - wallH) * 0.6, h); x.stroke(); }
  for (let i = 0; i < 4; i++) { x.beginPath(); x.moveTo(0, wallH + i * ((h - wallH) / 4) + 1); x.lineTo(w, wallH + i * ((h - wallH) / 4) + 1); x.stroke(); }
}

export function buildCounter(w, h) {
  counterCanvas = cv(w, h); const x = counterCanvas.getContext('2d');
  const g = x.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#b97c4c'); g.addColorStop(0.18, '#cf9462'); g.addColorStop(1, '#8a5632');
  x.fillStyle = g; x.fillRect(0, 0, w, h);
  x.fillStyle = 'rgba(255,255,255,.14)'; x.fillRect(0, 0, w, 5);
  // glass front
  x.fillStyle = 'rgba(160,220,255,.14)'; x.fillRect(0, h * 0.18, w, h * 0.62);
  x.strokeStyle = 'rgba(255,255,255,.25)'; x.lineWidth = 2; x.strokeRect(1, h * 0.18, w - 2, h * 0.62);
  for (let i = 0; i < w; i += 56) { x.fillStyle = 'rgba(255,255,255,.08)'; x.fillRect(i, h * 0.18, 2, h * 0.62); }
}
