/* Sweet Tycoon — the kitchen window: a live sky (time of day, sun, moon, stars) with weather, plus the glass and light spill in front of it.
   Two small canvases are reused for ever: the sky sits behind the wall (which has a hole where the glass is), the glass sheen and window light sit on top. */
import { S } from '../state.js';
import { cv, rrect } from './canvas.js';

const TAU = Math.PI * 2;
const SUNRISE = 7 * 60, SUNSET = 19 * 60 + 15;           // game minutes; the working day starts at 08:00, so the first hour is a golden morning
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, v) => { const t = clamp01((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const mix = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const rgba = (c, a) => 'rgba(' + (c[0] | 0) + ',' + (c[1] | 0) + ',' + (c[2] | 0) + ',' + (a === undefined ? 1 : a) + ')';

/* sky colours through the day: [minute, top, bottom] */
const KEYS = [
  [0, '#0b1030', '#1c2250'], [300, '#0e1438', '#222a5c'], [375, '#2c2f6e', '#b9638a'],
  [420, '#f0a08a', '#ffd9a0'],                                   // dawn: warm peach and gold
  [510, '#9cc8ee', '#ffe3b8'], [600, '#6fb6f0', '#cfe9fa'], [720, '#3d9be9', '#b8e2fb'], [990, '#58a6ea', '#d6ecfa'],
  [1080, '#7a9ee0', '#fbd9a0'],
  [1140, '#6a4fa3', '#f6a04a'],                                  // sunset: violet over amber
  [1200, '#2d2a6b', '#d97c55'], [1260, '#141a46', '#34407a'], [1320, '#0d1235', '#1f2756'], [1440, '#0b1030', '#1c2250'],
].map(([t, a, b]) => [t, hex(a), hex(b)]);
function skyColors(m) {
  let i = 0;
  while (i < KEYS.length - 2 && m >= KEYS[i + 1][0]) i++;
  const a = KEYS[i], b = KEYS[i + 1], t = clamp01((m - a[0]) / (b[0] - a[0]));
  return [mix(a[1], b[1], t), mix(a[2], b[2], t)];
}
/* the sun's angle: 0..PI across the day, carrying on below the horizon through the night; altitude = sin(angle) */
function sunAngle(m) {
  if (m >= SUNRISE && m <= SUNSET) return ((m - SUNRISE) / (SUNSET - SUNRISE)) * Math.PI;
  const nightLen = 1440 - (SUNSET - SUNRISE), dn = m > SUNSET ? m - SUNSET : m + 1440 - SUNSET;
  return Math.PI + (dn / nightLen) * Math.PI;
}

/* how each of the game's weathers looks (ids from js/data/world.js WEATHER) */
const WX = {
  hot:      { gray: 0,    dark: 0,    clouds: 1, rain: 0, snow: 0, confetti: 0, rays: 1, warm: 1 },
  cloud:    { gray: 0.45, dark: 0.05, clouds: 5, rain: 0, snow: 0, confetti: 0, rays: 0, warm: 0 },
  rain:     { gray: 0.75, dark: 0.3,  clouds: 5, rain: 1, snow: 0, confetti: 0, rays: 0, warm: 0 },
  cold:     { gray: 0.3,  dark: 0,    clouds: 2, rain: 0, snow: 1, confetti: 0, rays: 0, warm: 0 },
  festival: { gray: 0,    dark: 0,    clouds: 2, rain: 0, snow: 0, confetti: 1, rays: 0, warm: 0.5 },
};
const GRAY_DAY = hex('#98a3b0'), GRAY_NIGHT = hex('#2b3140'), SILHOUETTE = hex('#141828');

/* a tiny seeded random so the star field and cloud layout never change between frames or redraws */
function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

let skyC = null, glassC = null, sg = null, gg = null, dims = '';
let pool = null, lastKey = '', lastDraw = 0, lastNow = 0, clock = 0, flash = 0, nextFlash = 6;
let skyRev = 0;
const out = { sky: { canvas: null, x: 0, y: 0, w: 0, h: 0, z: -1, rev: 0 }, glass: { canvas: null, x: 0, y: 0, w: 0, h: 0, z: 1, rev: 0 } };
const GLASS_PAD = 8, GLASS_DROP = 54;

function makePool(ww, wh) {
  const r = rng(7);
  return {
    stars: Array.from({ length: 30 }, () => ({ x: r() * ww, y: r() * wh * 0.7, r: 0.5 + r() * 0.9, ph: r() * TAU })),
    rain: Array.from({ length: 34 }, () => ({ x: r() * (ww + 20) - 10, y: r() * wh, len: 7 + r() * 8, v: 150 + r() * 90 })),
    snow: Array.from({ length: 30 }, () => ({ x: r() * ww, y: r() * wh, r: 0.9 + r() * 1.4, v: 14 + r() * 16, ph: r() * TAU })),
    conf: Array.from({ length: 24 }, (_, i) => ({ x: r() * ww, y: r() * wh, s: 2 + r() * 2, v: 16 + r() * 18, ph: r() * TAU, c: ['#ff6fa5', '#ffd45e', '#6ee7a0', '#6fb6f0', '#c79bff'][i % 5] })),
    clouds: Array.from({ length: 5 }, (_, i) => ({ x: r() * ww, y: wh * (0.12 + 0.5 * (i / 5)) + r() * 8, s: 0.7 + r() * 0.7, v: 3 + r() * 5 })),
    drops: Array.from({ length: 12 }, () => ({ x: 6 + r() * (ww - 12), y: 6 + r() * (wh - 14), r: 1.2 + r() * 1.8 })),
    roofs: Array.from({ length: 5 }, () => ({ x: r(), w: 14 + r() * 12, h: 8 + r() * 10, lit: r() })),
  };
}
function cloud(g, x, y, s, col, a) {
  g.fillStyle = rgba(col, a);
  for (const [dx, dy, rr] of [[0, 0, 9], [10, -4, 11], [21, 0, 9], [10, 3, 9]]) { g.beginPath(); g.arc(x + dx * s, y + dy * s, rr * s, 0, TAU); g.fill(); }
}

/* ------------------------------------------------------------------ sky (behind the wall) */
function drawSky(g, ww, wh, m, wx, reduced, day) {
  const th = sunAngle(m), alt = Math.sin(th);
  const light = smooth(-0.1, 0.3, alt);                                   // 0 = night, 1 = full day
  let [top, bot] = skyColors(m);
  const grayTo = mix(GRAY_NIGHT, GRAY_DAY, light);
  top = mix(top, grayTo, wx.gray * Math.max(0.35, light)); bot = mix(bot, grayTo, wx.gray * Math.max(0.35, light));
  if (wx.dark) { top = mix(top, [20, 26, 40], wx.dark); bot = mix(bot, [30, 36, 52], wx.dark); }
  if (wx.warm) bot = mix(bot, hex('#ffe9b0'), 0.18 * wx.warm * light);
  const grd = g.createLinearGradient(0, 0, 0, wh);
  grd.addColorStop(0, rgba(top)); grd.addColorStop(1, rgba(bot));
  g.fillStyle = grd; g.fillRect(0, 0, ww, wh);
  const horizon = wh * 0.8, arcH = wh * 0.64, vis = clamp01(1 - wx.gray * 1.1 - wx.dark);   // how much of the sun/moon shows through
  // stars
  const starA = (1 - smooth(-0.3, 0.02, alt)) * clamp01(1 - wx.gray * 1.4);
  if (starA > 0.02) for (const s of pool.stars) {
    const tw = reduced ? 0.8 : 0.65 + 0.35 * Math.sin(clock * 2 + s.ph);
    g.fillStyle = 'rgba(255,255,240,' + (starA * tw).toFixed(3) + ')'; g.beginPath(); g.arc(s.x, s.y, s.r, 0, TAU); g.fill();
  }
  // moon: opposite the sun, crescent or full by the game day
  const thm = (th + Math.PI) % TAU, altM = Math.sin(thm);
  if (altM > -0.12) {
    const px = lerp(0.14, 0.86, clamp01(thm / Math.PI)) * ww, py = horizon - altM * arcH, mr = 6.5, ph = ((day || 1) % 8);
    const full = Math.abs(ph - 4) <= 1, a = clamp01(vis * 1.1) * (1 - light * 0.85);
    if (a > 0.02) {
      const halo = g.createRadialGradient(px, py, 1, px, py, 22); halo.addColorStop(0, 'rgba(210,225,255,' + (0.45 * a) + ')'); halo.addColorStop(1, 'rgba(210,225,255,0)');
      g.fillStyle = halo; g.beginPath(); g.arc(px, py, 22, 0, TAU); g.fill();
      g.globalAlpha = a; g.fillStyle = '#f4f1dc'; g.beginPath();
      if (full) { g.arc(px, py, mr, 0, TAU); g.fill(); g.fillStyle = 'rgba(160,160,150,.35)'; g.beginPath(); g.arc(px - 2, py - 1, 1.6, 0, TAU); g.arc(px + 2, py + 2, 1.2, 0, TAU); g.fill(); }
      else { const cut = 0.3 + 0.12 * Math.abs(ph - 4); g.arc(px, py, mr, 0, TAU); g.arc(px + mr * cut * 1.6, py - mr * 0.1, mr * 0.88, 0, TAU, true); g.fill('evenodd'); }
      g.globalAlpha = 1;
    }
  }
  // sun with glow and (on hot days) slow rays
  if (alt > -0.12) {
    const p = clamp01(th / Math.PI), px = lerp(0.14, 0.86, p) * ww, py = horizon - alt * arcH;
    const e = clamp01(alt * 1.6), col = mix(hex('#ff8a3c'), hex('#fff3b0'), e), a = clamp01(vis + 0.12) * smooth(-0.12, 0.05, alt);
    if (wx.rays && !reduced) { g.save(); g.translate(px, py); g.rotate(clock * 0.15); g.fillStyle = rgba(col, 0.16 * a); for (let k = 0; k < 8; k++) { g.rotate(TAU / 8); g.beginPath(); g.moveTo(0, 0); g.lineTo(60, -5); g.lineTo(60, 5); g.closePath(); g.fill(); } g.restore(); }
    else if (wx.rays) { g.save(); g.translate(px, py); g.fillStyle = rgba(col, 0.14 * a); for (let k = 0; k < 8; k++) { g.rotate(TAU / 8); g.beginPath(); g.moveTo(0, 0); g.lineTo(60, -5); g.lineTo(60, 5); g.closePath(); g.fill(); } g.restore(); }
    const gl = g.createRadialGradient(px, py, 2, px, py, wx.rays ? 34 : 26); gl.addColorStop(0, rgba(col, 0.75 * a)); gl.addColorStop(1, rgba(col, 0));
    g.fillStyle = gl; g.beginPath(); g.arc(px, py, wx.rays ? 34 : 26, 0, TAU); g.fill();
    g.fillStyle = rgba(col, clamp01(0.25 + a)); g.beginPath(); g.arc(px, py, 6.5, 0, TAU); g.fill();
  }
  // clouds drift left to right behind the skyline
  const cc = mix(mix([255, 255, 255], hex('#7b8695'), clamp01(wx.gray * 1.1 + wx.dark)), [40, 46, 70], 1 - light);
  for (let i = 0; i < wx.clouds; i++) { const c = pool.clouds[i]; cloud(g, c.x - 20, c.y, c.s, cc, 0.5 + 0.4 * clamp01(wx.gray * 1.2 + 0.2)); }
  // skyline: hills and a few rooftops, lit windows after dark
  const sil = mix(mix(bot, SILHOUETTE, 0.55), SILHOUETTE, 1 - light * 0.6);
  g.fillStyle = rgba(sil); g.beginPath(); g.moveTo(0, wh);
  for (let x = 0; x <= ww; x += 6) g.lineTo(x, wh * 0.84 + Math.sin(x * 0.06 + 1) * 3 + Math.sin(x * 0.021) * 4);
  g.lineTo(ww, wh); g.closePath(); g.fill();
  for (const rf of pool.roofs) {
    const rx = rf.x * (ww - rf.w), ry = wh * 0.9;
    g.fillStyle = rgba(sil); g.fillRect(rx, ry - rf.h, rf.w, rf.h + 6); g.beginPath(); g.moveTo(rx - 1, ry - rf.h); g.lineTo(rx + rf.w / 2, ry - rf.h - 5); g.lineTo(rx + rf.w + 1, ry - rf.h); g.fill();
    if (light < 0.6 && rf.lit > 0.35) { g.fillStyle = 'rgba(255,220,130,' + (0.85 * (1 - light)).toFixed(2) + ')'; g.fillRect(rx + 3, ry - rf.h + 3, 3, 3); g.fillRect(rx + rf.w - 6, ry - rf.h + 5, 3, 3); }
  }
  // falling things in front of the skyline
  if (wx.rain) { g.strokeStyle = 'rgba(214,230,250,.6)'; g.lineWidth = 1; g.beginPath(); for (const d of pool.rain) { g.moveTo(d.x, d.y); g.lineTo(d.x - d.len * 0.35, d.y + d.len); } g.stroke(); }
  if (wx.snow) { g.fillStyle = 'rgba(255,255,255,.9)'; for (const f of pool.snow) { g.beginPath(); g.arc(f.x + (reduced ? 0 : Math.sin(clock + f.ph) * 3), f.y, f.r, 0, TAU); g.fill(); } }
  if (wx.confetti) for (const c of pool.conf) { g.fillStyle = c.c; g.save(); g.translate(c.x, c.y); g.rotate(reduced ? c.ph : clock * 2 + c.ph); g.fillRect(-c.s / 2, -c.s / 4, c.s, c.s / 2); g.restore(); }
  if (wx.confetti) {                                                       // bunting along the top of the window
    for (let i = 0; i < 6; i++) { g.fillStyle = pool.conf[i].c; const bx = (i + 0.5) * (ww / 6); g.beginPath(); g.moveTo(bx - 7, 0); g.lineTo(bx + 7, 0); g.lineTo(bx, 11); g.closePath(); g.fill(); }
  }
  if (flash > 0) { g.fillStyle = 'rgba(255,255,255,' + (0.4 * clamp01(flash / 0.12)).toFixed(2) + ')'; g.fillRect(0, 0, ww, wh); }
  return { light, alt, mid: mix(top, bot, 0.5), vis, moonAlt: altM };
}

/* ------------------------------------------------------------------ glass + light spill (in front of the wall) */
function drawGlass(g, ww, wh, info, wx) {
  const gw = ww + GLASS_PAD * 2, gh = wh + GLASS_DROP;
  g.clearRect(0, 0, gw, gh);
  // light on the sill and the wall under the window: warm sun by day, cool moonlight at night, flat grey under rain
  const day = info.light * clamp01(1 - wx.gray * 0.6 - wx.dark);
  const moon = clamp01(info.moonAlt * 1.5) * (1 - info.light) * clamp01(1 - wx.gray * 1.2);
  const col = day > moon ? mix(mix(hex('#ffe2a8'), hex('#d8e4f2'), wx.gray), hex('#ffcf8a'), clamp01(1 - info.alt * 1.4) * 0.5) : hex('#a9b8ff');
  const a = Math.max(0.34 * day, 0.2 * moon);
  if (a > 0.01) {
    const sp = g.createLinearGradient(0, wh, 0, gh); sp.addColorStop(0, rgba(col, a)); sp.addColorStop(1, rgba(col, 0));
    g.fillStyle = sp; g.beginPath(); g.moveTo(GLASS_PAD + 2, wh); g.lineTo(GLASS_PAD + ww - 2, wh); g.lineTo(GLASS_PAD + ww + 6, gh); g.lineTo(GLASS_PAD - 6, gh); g.closePath(); g.fill();
    g.fillStyle = rgba(col, Math.min(0.9, a * 2)); g.fillRect(GLASS_PAD - 3, wh + 1, ww + 6, 3);        // the sill itself catches the light
  }
  // the glass: a faint tint of the sky colour, two diagonal reflections, then weather on the pane
  g.save(); rrect(g, GLASS_PAD + 2, 2, ww - 4, wh - 4, 6); g.clip(); g.translate(GLASS_PAD, 0);
  g.fillStyle = rgba(info.mid, 0.1); g.fillRect(0, 0, ww, wh);
  g.fillStyle = 'rgba(255,255,255,.16)'; g.beginPath(); g.moveTo(ww * 0.12, 0); g.lineTo(ww * 0.34, 0); g.lineTo(ww * 0.12, wh * 0.9); g.lineTo(0, wh * 0.9); g.closePath(); g.fill();
  g.fillStyle = 'rgba(255,255,255,.09)'; g.beginPath(); g.moveTo(ww * 0.42, 0); g.lineTo(ww * 0.5, 0); g.lineTo(ww * 0.3, wh * 0.9); g.lineTo(ww * 0.22, wh * 0.9); g.closePath(); g.fill();
  if (wx.rain) for (const d of pool.drops) { g.fillStyle = 'rgba(200,220,245,.28)'; g.beginPath(); g.ellipse(d.x, d.y, d.r * 0.8, d.r * 1.3, 0, 0, TAU); g.fill(); g.fillStyle = 'rgba(255,255,255,.7)'; g.fillRect(d.x - d.r * 0.3, d.y - d.r * 0.6, 1, 1); }
  if (wx.snow) {                                                                    // frost creeping in from the corners
    for (const [cx, cy] of [[0, 0], [ww, 0], [0, wh], [ww, wh]]) { const f = g.createRadialGradient(cx, cy, 0, cx, cy, 34); f.addColorStop(0, 'rgba(235,246,255,.7)'); f.addColorStop(1, 'rgba(235,246,255,0)'); g.fillStyle = f; g.fillRect(0, 0, ww, wh); }
  }
  g.restore();
}

/* ------------------------------------------------------------------ lighting for the 3D stage */
/* The same clock and weather that colour the window light the whole room: the sun (or the moon at night) as a directional light,
   a sky-tinted fill, and the colour temperature of both. Returns one shared object.
   dir = direction TOWARDS the light (x: sun position across the sky, y: height, z: towards the viewer so surfaces facing us are lit). */
const lit = { dir: [0, 0.8, 0.6], color: [1, 1, 1], intensity: 0, fill: [1, 1, 1], ground: [0.5, 0.4, 0.3], fillIntensity: 0.4, light: 1, alt: 1, warm: 0 };
const COL_NOON = hex('#fff4e0'), COL_LOW = hex('#ff9a4a'), COL_MOON = hex('#8fa9ff'), COL_RAIN = hex('#a9b8cc'), COL_COLD = hex('#cfe2ff');
export function lightingState(clock, weatherId, day) {
  const wx = WX[weatherId] || WX.cloud, m = ((clock % 1440) + 1440) % 1440;
  const th = sunAngle(m), alt = Math.sin(th), light = smooth(-0.1, 0.3, alt);
  const over = clamp01(wx.gray * 1.1 + wx.dark);
  const lowSun = 1 - smooth(0.05, 0.55, Math.max(0, alt));                 // 1 at the horizon (golden), 0 high up (white)
  const sunP = clamp01(th / Math.PI), moonTh = (th + Math.PI) % TAU, moonP = clamp01(moonTh / Math.PI), moonAlt = Math.sin(moonTh);
  const sd = [lerp(-0.85, 0.85, sunP), 0.3 + 0.6 * Math.max(0, alt), 0.62], md = [lerp(-0.85, 0.85, moonP), 0.4 + 0.45 * Math.max(0, moonAlt), 0.62];
  for (let i = 0; i < 3; i++) lit.dir[i] = lerp(md[i], sd[i], light);
  let col = mix(COL_NOON, COL_LOW, lowSun);
  col = mix(COL_MOON, col, light);
  col = mix(col, COL_RAIN, 0.5 * over * (0.4 + 0.6 * light));
  if (weatherId === 'cold') col = mix(col, COL_COLD, 0.3 * light);
  const sunI = light * (1 - 0.55 * over) * (wx.warm ? 1.06 : 1), moonI = (1 - light) * clamp01(moonAlt * 1.4 + 0.2) * 0.38 * (1 - 0.5 * over);
  lit.intensity = sunI + moonI; lit.light = light; lit.alt = alt; lit.warm = lowSun * light;
  for (let i = 0; i < 3; i++) lit.color[i] = col[i] / 255;
  const [top, bot] = skyColors(m), sky = mix(mix(top, bot, 0.5), [255, 244, 224], 0.55);
  const fill = mix(mix([120, 138, 196], sky, light), [200, 208, 220], 0.25 * over);
  for (let i = 0; i < 3; i++) { lit.fill[i] = fill[i] / 255; lit.ground[i] = mix([60, 52, 64], [150, 118, 84], light)[i] / 255; }
  lit.fillIntensity = lerp(0.2, 0.46, light) * (1 + 0.18 * over);
  return lit;
}

/* ------------------------------------------------------------------ driver */
const reducedMotion = () => !!(typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

/* The two draw-list items for the kitchen window, or null. `win` = { x, y, w, h } of the glass in stage pixels.
   Redraws when the weather or the game minute changes, and ~15 times a second while rain, snow, clouds or stars are animating. */
export function kitchenWindow(win, now) {
  if (!win || win.w < 8 || win.h < 8) return null;
  const dpr = Math.min((typeof window !== 'undefined' && window.devicePixelRatio) || 1, 2);
  const ww = Math.round(win.w), wh = Math.round(win.h), key0 = ww + 'x' + wh + '@' + dpr;
  if (key0 !== dims) {                                                              // new size: the only time a canvas is (re)created
    dims = key0;
    skyC = cv(ww, wh); glassC = cv(ww + GLASS_PAD * 2, wh + GLASS_DROP);
    sg = skyC.getContext('2d'); gg = glassC.getContext('2d'); pool = makePool(ww, wh); lastKey = '';
  }
  const reduced = reducedMotion();
  const wxId = WX[S.weather] ? S.weather : 'cloud', wx = WX[wxId];
  const m = ((S.clock % 1440) + 1440) % 1440;
  const key = key0 + '|' + wxId + '|' + Math.floor(m) + '|' + (S.day % 8) + '|' + reduced;
  const dt = Math.min(0.1, Math.max(0, (now - (lastNow || now)) / 1000)); lastNow = now;
  const due = key !== lastKey || (!reduced && now - lastDraw >= 66);
  if (due) {
    if (!reduced) {
      clock += dt;
      for (const d of pool.rain) { d.y += d.v * dt; d.x -= d.v * dt * 0.35; if (d.y > wh + 4) { d.y = -d.len; d.x = Math.random() * (ww + 20); } }
      for (const f of pool.snow) { f.y += f.v * dt; if (f.y > wh + 3) { f.y = -3; f.x = Math.random() * ww; } }
      for (const c of pool.conf) { c.y += c.v * dt; if (c.y > wh + 3) { c.y = -3; c.x = Math.random() * ww; } }
      for (const c of pool.clouds) { c.x += c.v * dt; if (c.x > ww + 40) c.x = -40; }
      if (wx.rain) { flash = Math.max(0, flash - dt); nextFlash -= dt; if (nextFlash <= 0) { flash = 0.12; nextFlash = 9 + Math.random() * 10; } } else flash = 0;
    } else flash = 0;
    sg.setTransform(dpr, 0, 0, dpr, 0, 0); sg.clearRect(0, 0, ww, wh);
    sg.save(); rrect(sg, 2, 2, ww - 4, wh - 4, 6); sg.clip();
    const info = drawSky(sg, ww, wh, m, wx, reduced, S.day);
    sg.restore();
    gg.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawGlass(gg, ww, wh, info, wx);
    skyRev++; lastKey = key; lastDraw = now;
  }
  const s = out.sky, gl = out.glass;
  s.canvas = skyC; s.x = win.x + ww / 2; s.y = win.y + wh / 2; s.w = ww; s.h = wh; s.rev = skyRev;
  gl.canvas = glassC; gl.x = win.x - GLASS_PAD + (ww + GLASS_PAD * 2) / 2; gl.y = win.y + (wh + GLASS_DROP) / 2; gl.w = ww + GLASS_PAD * 2; gl.h = wh + GLASS_DROP; gl.rev = skyRev;
  return out;
}
