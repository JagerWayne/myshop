/* ==================================================================
   VIEW — procedural canvas art + Three.js orthographic 2D scene
   ================================================================== */
const cv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
function rrect(ctx, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  let r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  r = clamp(Math.round(r + amt), 0, 255); g = clamp(Math.round(g + amt), 0, 255); b = clamp(Math.round(b + amt), 0, 255);
  return '#' + ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1);
}
function withAlpha(hex, a) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

/* ---------- sweet icons ---------- */
const iconCache = new Map();
function sweetIcon(recipe, size) {
  size = size || 72;
  const key = recipe.id + ':' + size + ':' + recipe.coat + ':' + recipe.base + ':' + recipe.tier;
  if (iconCache.has(key)) return iconCache.get(key);
  const c = cv(size, size), x = c.getContext('2d'), S1 = size;
  const col = recipe.colors;
  x.clearRect(0, 0, S1, S1);
  const cx = S1 / 2, cy = S1 / 2;
  const cat = recipe.category;

  // soft drop shadow
  x.save(); x.globalAlpha = 0.25; x.fillStyle = '#000';
  x.beginPath(); x.ellipse(cx, S1 * 0.86, S1 * 0.32, S1 * 0.07, 0, 0, 7); x.fill(); x.restore();

  const drawBody = () => {
    x.fillStyle = col.a;
    x.strokeStyle = withAlpha(shade(col.a, -60), 0.85); x.lineWidth = Math.max(1, S1 * 0.035);
    switch (cat) {
      case 'hard candy': {
        x.beginPath();
        x.moveTo(cx, cy - S1 * 0.22); x.lineTo(cx + S1 * 0.24, cy); x.lineTo(cx, cy + S1 * 0.22); x.lineTo(cx - S1 * 0.24, cy);
        x.closePath(); x.fill(); x.stroke();
        x.strokeStyle = withAlpha(shade(col.a, 40), 0.8); x.lineWidth = S1 * 0.02;
        x.beginPath(); x.moveTo(cx - S1 * 0.1, cy - S1 * 0.09); x.lineTo(cx + S1 * 0.02, cy + S1 * 0.03); x.stroke();
        break;
      }
      case 'chocolate': {
        rrect(x, cx - S1 * 0.26, cy - S1 * 0.28, S1 * 0.52, S1 * 0.56, S1 * 0.05); x.fill(); x.stroke();
        x.strokeStyle = withAlpha(shade(col.a, 45), 0.65); x.lineWidth = S1 * 0.03;
        for (let i = 1; i < 4; i++) {
          x.beginPath(); x.moveTo(cx - S1 * 0.26, cy - S0(i) * S1 * 0.12); x.lineTo(cx + S1 * 0.26, cy - S0(i) * S1 * 0.12); x.stroke();
        }
        break;
      }
      case 'pastry': {
        x.beginPath(); x.moveTo(cx - S1 * 0.3, cy + S1 * 0.26);
        x.quadraticCurveTo(cx - S1 * 0.34, cy - S1 * 0.2, cx, cy - S1 * 0.26);
        x.quadraticCurveTo(cx + S1 * 0.34, cy - S1 * 0.2, cx + S1 * 0.3, cy + S1 * 0.26);
        x.closePath(); x.fill(); x.stroke();
        break;
      }
      case 'gummy': {
        x.beginPath(); x.arc(cx, cy + S1 * 0.06, S1 * 0.2, 0, 7); x.fill(); x.stroke();
        x.beginPath(); x.arc(cx - S1 * 0.15, cy - S1 * 0.13, S1 * 0.075, 0, 7); x.fill(); x.stroke();
        x.beginPath(); x.arc(cx + S1 * 0.15, cy - S1 * 0.13, S1 * 0.075, 0, 7); x.fill(); x.stroke();
        break;
      }
      case 'macaron': {
        x.beginPath(); x.ellipse(cx, cy - S1 * 0.14, S1 * 0.22, S1 * 0.11, 0, 0, 7); x.fill(); x.stroke();
        x.fillStyle = shade(col.b, 20);
        x.beginPath(); x.ellipse(cx, cy - S1 * 0.02, S1 * 0.2, S1 * 0.06, 0, 0, 7); x.fill();
        x.fillStyle = col.a;
        x.beginPath(); x.ellipse(cx, cy + S1 * 0.12, S1 * 0.22, S1 * 0.11, 0, 0, 7); x.fill(); x.stroke();
        break;
      }
      case 'fudge': {
        rrect(x, cx - S1 * 0.24, cy - S1 * 0.22, S1 * 0.48, S1 * 0.44, S1 * 0.05); x.fill(); x.stroke();
        x.fillStyle = withAlpha(shade(col.c, -20), 0.85);
        for (let i = 0; i < 5; i++) {
          x.beginPath(); x.arc(cx + rnd(-S1 * 0.16, S1 * 0.16), cy + rnd(-S1 * 0.13, S1 * 0.13), S1 * 0.026, 0, 7); x.fill();
        }
        break;
      }
      case 'caramel': {
        x.beginPath();
        for (let i = 0; i <= 40; i++) {
          const a = (i / 40) * Math.PI * 4, rr = S1 * (0.05 + 0.017 * i);
          const px = cx + Math.cos(a) * rr, py = cy + Math.sin(a) * rr * 0.85;
          i ? x.lineTo(px, py) : x.moveTo(px, py);
        }
        x.closePath(); x.fill(); x.stroke();
        break;
      }
      case 'praline': {
        x.beginPath(); x.arc(cx, cy, S1 * 0.27, 0, 7); x.fill(); x.stroke();
        x.fillStyle = withAlpha('#ffd76a', 0.9);
        for (let i = 0; i < 7; i++) {
          x.beginPath(); x.arc(cx + rnd(-S1 * 0.16, S1 * 0.16), cy + rnd(-S1 * 0.16, S1 * 0.16), S1 * 0.02, 0, 7); x.fill();
        }
        break;
      }
      default: {
        x.beginPath(); x.arc(cx, cy, S1 * 0.26, 0, 7); x.fill(); x.stroke();
      }
    }
  };
  function S0(i) { return i; }
  drawBody();

  // coating
  x.save();
  if (recipe.coat === 'sprinkles') {
    x.fillStyle = '#ff9ecb';
    for (let i = 0; i < 10; i++) {
      x.save(); x.translate(cx + rnd(-S1 * 0.2, S1 * 0.2), cy + rnd(-S1 * 0.2, S1 * 0.2)); x.rotate(rnd(0, 3));
      x.fillRect(-S1 * 0.03, -S1 * 0.012, S1 * 0.06, S1 * 0.024); x.restore();
    }
  } else if (recipe.coat === 'goldleaf') {
    x.globalCompositeOperation = 'overlay';
    const g = x.createLinearGradient(cx - S1 * 0.3, cy - S1 * 0.3, cx + S1 * 0.3, cy + S1 * 0.3);
    g.addColorStop(0, 'rgba(255,240,170,.95)'); g.addColorStop(0.5, 'rgba(255,200,60,.35)'); g.addColorStop(1, 'rgba(255,245,200,.9)');
    x.fillStyle = g; x.beginPath(); x.arc(cx, cy, S1 * 0.3, 0, 7); x.fill();
  } else if (recipe.coat === 'sourdust') {
    x.globalAlpha = 0.85; x.fillStyle = '#ffffff';
    for (let i = 0; i < 22; i++) {
      x.beginPath(); x.arc(cx + rnd(-S1 * 0.22, S1 * 0.22), cy + rnd(-S1 * 0.22, S1 * 0.22), S1 * 0.015, 0, 7); x.fill();
    }
  } else if (recipe.coat === 'darkglaze') {
    const g = x.createLinearGradient(cx - S1 * 0.2, cy - S1 * 0.28, cx + S1 * 0.2, cy + S1 * 0.26);
    g.addColorStop(0, 'rgba(255,255,255,.45)'); g.addColorStop(0.35, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.beginPath(); x.arc(cx, cy, S1 * 0.28, 0, 7); x.fill();
  } else if (recipe.coat === 'powder') {
    x.globalAlpha = 0.55; x.fillStyle = '#ffffff';
    x.beginPath(); x.arc(cx, cy, S1 * 0.29, 0, 7); x.fill();
  }
  x.restore();

  // glossy highlight
  x.save(); x.globalAlpha = 0.55; x.fillStyle = '#ffffff';
  x.beginPath(); x.ellipse(cx - S1 * 0.1, cy - S1 * 0.15, S1 * 0.07, S1 * 0.045, -0.6, 0, 7); x.fill(); x.restore();

  // tier stars
  const stars = recipe.tier || 1;
  x.font = 'bold ' + Math.round(S1 * 0.16) + 'px sans-serif'; x.textAlign = 'center';
  x.fillStyle = '#ffd45e'; x.strokeStyle = 'rgba(0,0,0,.6)'; x.lineWidth = 2;
  for (let i = 0; i < stars; i++) {
    const sx = cx - ((stars - 1) * S1 * 0.12) / 2 + i * S1 * 0.12, sy = S1 - S1 * 0.12;
    x.strokeText('★', sx, sy); x.fillText('★', sx, sy);
  }
  iconCache.set(key, c);
  return c;
}
function S0f() {}

/* ---------- HOME KITCHEN (Phase 1) ---------- */
let homeCanvas = null;
function buildHomeBackdrop(w, h) {
  homeCanvas = cv(w, h); const x = homeCanvas.getContext('2d');
  const tableH = Math.round(h * 0.34);
  const wallH = h - tableH;
  // warm wall
  const g = x.createLinearGradient(0, 0, 0, wallH);
  g.addColorStop(0, '#4a2f31'); g.addColorStop(0.55, '#3d2728'); g.addColorStop(1, '#33211f');
  x.fillStyle = g; x.fillRect(0, 0, w, wallH);
  // tiled backsplash
  x.strokeStyle = 'rgba(255,225,190,.07)'; x.lineWidth = 1;
  for (let y = HUD_H; y < wallH; y += 22) { x.beginPath(); x.moveTo(0, y); x.lineTo(w, y); x.stroke(); }
  for (let i = 0; i < w; i += 22) { x.beginPath(); x.moveTo(i, HUD_H); x.lineTo(i, wallH); x.stroke(); }
  // window with morning light
  const wx = w * 0.62, wy = HUD_H + 14, ww = Math.min(120, w * 0.3), wh = Math.min(96, wallH * 0.42);
  x.fillStyle = '#ffd9a0'; rrect(x, wx, wy, ww, wh, 8); x.fill();
  x.strokeStyle = '#6b4636'; x.lineWidth = 5; rrect(x, wx, wy, ww, wh, 8); x.stroke();
  x.beginPath(); x.moveTo(wx + ww / 2, wy); x.lineTo(wx + ww / 2, wy + wh); x.stroke();
  x.beginPath(); x.moveTo(wx, wy + wh / 2); x.lineTo(wx + ww, wy + wh / 2); x.stroke();
  const sun = x.createRadialGradient(wx + ww * 0.35, wy + wh * 0.3, 2, wx + ww * 0.35, wy + wh * 0.3, 26);
  sun.addColorStop(0, 'rgba(255,255,230,.95)'); sun.addColorStop(1, 'rgba(255,255,230,0)');
  x.fillStyle = sun; x.beginPath(); x.arc(wx + ww * 0.35, wy + wh * 0.3, 26, 0, 7); x.fill();
  // wall shelf with ingredient jars
  const shy = HUD_H + 34;
  x.fillStyle = 'rgba(0,0,0,.3)'; x.fillRect(w * 0.06, shy, w * 0.42, 4);
  x.fillStyle = '#8a5a38'; x.fillRect(w * 0.06, shy + 4, w * 0.42, 5);
  for (let i = 0; i < 5; i++) {
    const jx = w * 0.08 + i * (w * 0.08);
    x.fillStyle = 'rgba(230,240,255,.28)'; rrect(x, jx, shy - 26, 18, 26, 4); x.fill();
    x.fillStyle = ['#f5e6c8', '#8a5a2b', '#e8c04a', '#c98fbf', '#a9d6a0'][i];
    rrect(x, jx + 2, shy - 16, 14, 16, 3); x.fill();
    x.strokeStyle = 'rgba(255,255,255,.35)'; x.lineWidth = 1; rrect(x, jx, shy - 26, 18, 26, 4); x.stroke();
  }
  // hanging pans
  x.strokeStyle = 'rgba(255,255,255,.18)'; x.lineWidth = 2;
  for (let i = 0; i < 3; i++) {
    const px2 = w * 0.14 + i * 26;
    x.beginPath(); x.moveTo(px2, HUD_H); x.lineTo(px2, HUD_H + 16); x.stroke();
    x.fillStyle = '#5b5b62'; x.beginPath(); x.arc(px2, HUD_H + 28, 10, 0, 7); x.fill();
    x.fillStyle = 'rgba(255,255,255,.12)'; x.beginPath(); x.arc(px2 - 3, HUD_H + 25, 4, 0, 7); x.fill();
  }
  // wooden worktop
  const tg = x.createLinearGradient(0, wallH, 0, h);
  tg.addColorStop(0, '#9a5f3a'); tg.addColorStop(0.12, '#8a5330'); tg.addColorStop(1, '#3f2617');
  x.fillStyle = tg; x.fillRect(0, wallH, w, tableH);
  x.fillStyle = 'rgba(255,255,255,.12)'; x.fillRect(0, wallH, w, 3);
  x.strokeStyle = 'rgba(0,0,0,.18)'; x.lineWidth = 1;
  for (let i = 1; i < 5; i++) { x.beginPath(); x.moveTo(0, wallH + i * (tableH / 5)); x.lineTo(w, wallH + i * (tableH / 5)); x.stroke(); }
  // mixing bowl + rolling pin on the bench
  x.fillStyle = '#e8dccb'; x.beginPath(); x.ellipse(w * 0.14, wallH + 26, 26, 12, 0, 0, 7); x.fill();
  x.fillStyle = '#d8c9b4'; x.beginPath(); x.ellipse(w * 0.14, wallH + 22, 22, 9, 0, 0, 7); x.fill();
  x.fillStyle = '#c9a26a'; rrect(x, w * 0.26, wallH + 14, 46, 9, 5); x.fill();
  // mug
  x.fillStyle = '#e5d6c0'; rrect(x, w * 0.86, wallH + 12, 20, 24, 5); x.fill();
  x.strokeStyle = '#e5d6c0'; x.lineWidth = 4; x.beginPath(); x.arc(w * 0.86 + 13, wallH + 22, 7, -1.2, 1.2); x.stroke();
}
function ovenCanvas(w, h, glow) {
  const key = w + 'x' + h + ':' + (glow ? 1 : 0);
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
  if (glow) {
    const gg = x.createLinearGradient(0, gy, 0, gy + gh);
    gg.addColorStop(0, 'rgba(255,170,70,.85)'); gg.addColorStop(1, 'rgba(255,110,40,.45)');
    x.fillStyle = gg; rrect(x, gx + 3, gy + 3, gw - 6, gh - 6, 6); x.fill();
    const halo = x.createRadialGradient(w / 2, gy + gh / 2, 4, w / 2, gy + gh / 2, gh);
    halo.addColorStop(0, 'rgba(255,180,80,.35)'); halo.addColorStop(1, 'rgba(255,180,80,0)');
    x.fillStyle = halo; x.fillRect(0, 0, w, h);
  }
  // tray silhouette
  x.fillStyle = glow ? 'rgba(120,60,20,.75)' : 'rgba(120,130,150,.35)';
  rrect(x, gx + 10, gy + gh * 0.55, gw - 20, gh * 0.16, 4); x.fill();
  // handle
  x.fillStyle = '#c9c4ba'; rrect(x, bx + 6, gy - 8, bw - 12, 8, 4); x.fill();
  // feet
  x.fillStyle = '#3a3840'; rrect(x, bx + 8, by + bh - 6, 14, 8, 3); x.fill();
  rrect(x, bx + bw - 22, by + bh - 6, 14, 8, 3); x.fill();
  ovenCache.set(key, c);
  return c;
}
function rackCanvas(w, h, items) {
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
function phoneCanvas(w, h, ring) {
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
const ovenCache = new Map(), rackCache = new Map(), phoneCache = new Map();

/* ---------- shop furniture ---------- */
let wallCanvas = null, counterCanvas = null;
let HUD_H = 66;   // measured height of the HUD overlay, keeps wall art clear of it
function buildBackdrop(w, h) {
  wallCanvas = cv(w, h); const x = wallCanvas.getContext('2d');
  const wallH = Math.round(h * 0.62);
  // wall
  const g = x.createLinearGradient(0, 0, 0, wallH);
  g.addColorStop(0, '#3b2350'); g.addColorStop(0.6, '#2c1a3d'); g.addColorStop(1, '#241634');
  x.fillStyle = g; x.fillRect(0, 0, w, wallH);
  x.globalAlpha = 0.16; x.strokeStyle = '#c39bff'; x.lineWidth = 2;
  for (let i = 0; i < w; i += 26) { x.beginPath(); x.moveTo(i + 8, HUD_H); x.lineTo(i + 8, wallH); x.stroke(); }
  x.globalAlpha = 1;
  // awning + signage (only when there is room below the HUD)
  const aw = 26, ay = HUD_H + 4;
  if (wallH - ay < aw + 34) { drawFloor(x, w, h, wallH); return; }
  for (let i = 0; i < w; i += 34) { x.fillStyle = i % 68 === 0 ? '#ffe3ef' : '#ff6fa5'; x.fillRect(i, ay, 17, aw); }
  x.fillStyle = 'rgba(0,0,0,.28)'; x.fillRect(0, ay + aw, w, 5);
  x.fillStyle = '#ffd45e';
  x.font = 'bold ' + Math.round(aw * 0.52) + 'px Trebuchet MS, sans-serif';
  x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillText('SWEET TYCOON', w / 2, ay + aw / 2);
  // hanging bulbs
  for (let i = 0; i < 4; i++) {
    const bx = w * (0.12 + i * 0.25);
    x.strokeStyle = 'rgba(255,255,255,.2)'; x.lineWidth = 1;
    x.beginPath(); x.moveTo(bx, ay + aw); x.lineTo(bx, ay + aw + 12); x.stroke();
    const bg = x.createRadialGradient(bx, ay + aw + 16, 0, bx, ay + aw + 16, 18);
    bg.addColorStop(0, 'rgba(255,214,140,.7)'); bg.addColorStop(1, 'rgba(255,214,140,0)');
    x.fillStyle = bg; x.beginPath(); x.arc(bx, ay + aw + 16, 18, 0, 7); x.fill();
    x.fillStyle = '#ffe6a8'; x.beginPath(); x.arc(bx, ay + aw + 16, 3.2, 0, 7); x.fill();
  }
  // shelf plank under the display jars
  x.fillStyle = 'rgba(0,0,0,.35)'; x.fillRect(0, h * 0.53, w, 5);
  x.fillStyle = 'rgba(255,255,255,.07)'; x.fillRect(0, h * 0.53 - 2, w, 2);
  drawFloor(x, w, h, wallH);
}
function drawFloor(x, w, h, wallH) {
  const fg = x.createLinearGradient(0, wallH, 0, h);
  fg.addColorStop(0, '#2a1a38'); fg.addColorStop(1, '#170e22');
  x.fillStyle = fg; x.fillRect(0, wallH, w, h - wallH);
  x.strokeStyle = 'rgba(255,255,255,.05)'; x.lineWidth = 1;
  for (let i = -h; i < w; i += 44) { x.beginPath(); x.moveTo(i, wallH); x.lineTo(i + (w - wallH) * 0.6, h); x.stroke(); }
  for (let i = 0; i < 4; i++) { x.beginPath(); x.moveTo(0, wallH + i * ((h - wallH) / 4) + 1); x.lineTo(w, wallH + i * ((h - wallH) / 4) + 1); x.stroke(); }
}
function buildCounter(w, h) {
  counterCanvas = cv(w, h); const x = counterCanvas.getContext('2d');
  const g = x.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#6b3f2a'); g.addColorStop(0.18, '#8a5336'); g.addColorStop(1, '#3d2317');
  x.fillStyle = g; x.fillRect(0, 0, w, h);
  x.fillStyle = 'rgba(255,255,255,.14)'; x.fillRect(0, 0, w, 5);
  // glass front
  x.fillStyle = 'rgba(160,220,255,.14)'; x.fillRect(0, h * 0.18, w, h * 0.62);
  x.strokeStyle = 'rgba(255,255,255,.25)'; x.lineWidth = 2; x.strokeRect(1, h * 0.18, w - 2, h * 0.62);
  for (let i = 0; i < w; i += 56) { x.fillStyle = 'rgba(255,255,255,.08)'; x.fillRect(i, h * 0.18, 2, h * 0.62); }
}

/* ---------- jar for display case ---------- */
const jarCache = new Map();
function jarCanvas(recipe, fill, w, h) {
  const key = recipe ? recipe.id + ':' + Math.round(fill * 10) : 'empty';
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
  } else {
    x.fillStyle = 'rgba(255,255,255,.2)'; x.font = 'bold ' + Math.round(h * 0.1) + 'px sans-serif';
    x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText('EMPTY', w / 2, jy + jh / 2);
  }
  jarCache.set(key, c);
  return c;
}

/* ---------- customers ---------- */
const custCache = new Map();
function customerCanvas(arch, w, h) {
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

/* ---------- bubbles / particles ---------- */
const bubCache = new Map();
function bubbleCanvas(kind, size) {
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
function textCanvas(text, color, size, w, h) {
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

/* ==================================================================
   RENDERERS
   ================================================================== */
const View = (() => {
  let stage, three = null, THREE = null, renderer = null, scene = null, camera = null, sprites = [];
  let fb = null, fx = null, W = 0, H = 0, dpr = 1;
  const texCache = new Map(); // canvas -> {tex, last}
  let frameNo = 0;

  function init(stageEl) {
    stage = stageEl;
    fb = document.getElementById('fallbackCanvas');
    fx = fb.getContext('2d');
    resize();
  }
  async function init3D() {
    try {
      THREE = await import('three');
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setClearColor(0x000000, 0);
      renderer.domElement.id = 'threeCanvas';
      renderer.domElement.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;z-index:1';
      scene = new THREE.Scene();
      camera = new THREE.OrthographicCamera(0, W, 0, H, -500, 500);
      camera.position.set(0, 0, 100);
      scene.add(camera);
      renderer.setSize(W, H, false);
      if (!webglWorks()) {
        console.warn('WebGL present but not rasterising — falling back to the 2D renderer.');
        renderer.dispose();
        renderer = null;
        return false;
      }
      stage.appendChild(renderer.domElement);
      fb.style.display = 'none';
      return true;
    } catch (e) {
      console.warn('Three.js unavailable, using 2D fallback renderer.', e);
      renderer = null;
      return false;
    }
  }
  /* capability probe: some environments expose WebGL but never rasterise */
  function webglWorks() {
    try {
      const c = document.createElement('canvas');
      c.width = 4; c.height = 4;
      const x = c.getContext('2d');
      x.fillStyle = '#ff0000'; x.fillRect(0, 0, 4, 4);
      const tex = new THREE.CanvasTexture(c);
      const mat = new THREE.SpriteMaterial({ map: tex, transparent: false });
      const sp = new THREE.Sprite(mat);
      sp.position.set(W / 2, H / 2, 0);
      sp.scale.set(4, 4, 1);
      scene.add(sp);
      renderer.render(scene, camera);
      const gl = renderer.getContext();
      const px = new Uint8Array(4);
      gl.readPixels(Math.round(W / 2), Math.round(H / 2), 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
      scene.remove(sp);
      mat.dispose(); tex.dispose();
      return px[3] > 0 && (px[0] > 100 || px[1] > 100);
    } catch (e) { return false; }
  }
  function resize() {
    W = stage.clientWidth || 360; H = stage.clientHeight || 300;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (fb) { fb.width = W * dpr; fb.height = H * dpr; fb.style.width = W + 'px'; fb.style.height = H + 'px'; fx.setTransform(dpr, 0, 0, dpr, 0, 0); }
    if (renderer) { renderer.setSize(W, H, false); camera.left = 0; camera.right = W; camera.top = 0; camera.bottom = H; camera.updateProjectionMatrix(); }
    const hud = document.getElementById('hud');
    HUD_H = hud ? Math.round(hud.getBoundingClientRect().height) : 66;
    if (typeof S !== 'undefined' && S.phase === PHASE_HOME) {
      buildHomeBackdrop(W, H);
    } else {
      buildBackdrop(W, H);
      buildCounter(W, Math.max(40, Math.round(H * 0.16)));
    }
  }
  function texFor(canvas) {
    let e = texCache.get(canvas);
    if (!e) {
      const t = new THREE.CanvasTexture(canvas);
      t.minFilter = THREE.LinearFilter; t.magFilter = THREE.LinearFilter;
      t.generateMipmaps = false; t.colorSpace = THREE.SRGBColorSpace;
      e = { tex: t, last: frameNo }; texCache.set(canvas, e);
    }
    e.last = frameNo;
    return e.tex;
  }
  function render3D(list) {
    while (sprites.length < list.length) {
      const m = new THREE.SpriteMaterial({ transparent: true, depthTest: false, depthWrite: false });
      const s = new THREE.Sprite(m);
      s.center.set(0.5, 0.5);
      scene.add(s); sprites.push(s);
    }
    for (let i = 0; i < sprites.length; i++) {
      const sp = sprites[i];
      if (i >= list.length) { sp.visible = false; continue; }
      const it = list[i];
      sp.visible = true;
      sp.material.map = texFor(it.canvas);
      sp.material.opacity = it.alpha === undefined ? 1 : it.alpha;
      sp.material.needsUpdate = true;
      sp.position.set(it.x, it.y, it.z || 0);
      sp.scale.set(it.w, it.h, 1);
    }
    renderer.render(scene, camera);
    // dispose stale textures
    if ((frameNo & 31) === 0) {
      texCache.forEach((e, k) => { if (frameNo - e.last > 60) { e.tex.dispose(); texCache.delete(k); } });
    }
  }
  function render2D(list) {
    fx.clearRect(0, 0, W, H);
    for (const it of list) {
      fx.globalAlpha = it.alpha === undefined ? 1 : it.alpha;
      fx.drawImage(it.canvas, it.x - it.w / 2, it.y - it.h / 2, it.w, it.h);
    }
    fx.globalAlpha = 1;
  }
  function render(list) {
    frameNo++;
    if (renderer) render3D(list); else render2D(list);
  }
  return {
    init, init3D, resize, render,
    get three() { return renderer; },
    hudHeight: () => HUD_H,
    homeCanvas: () => homeCanvas,
    counterCanvas: () => counterCanvas,
    debug: () => ({
      hasRenderer: !!renderer, sprites: sprites.length, W, H,
      cam: camera ? [camera.left, camera.right, camera.top, camera.bottom, camera.position.x, camera.position.y, camera.position.z] : null,
      texCount: texCache.size,
      sprite0: sprites[0] ? { x: sprites[0].position.x, y: sprites[0].position.y, z: sprites[0].position.z, sx: sprites[0].scale.x, sy: sprites[0].scale.y, vis: sprites[0].visible, map: !!sprites[0].material.map, op: sprites[0].material.opacity } : null,
    }),
  };
})();
