/* Sweet Tycoon — the cooking station: 2–3 tactile mini-game steps (pour, stir, fold, roll, drizzle, bake timing) before a batch is queued.
   Time is frozen while it is open (shared pause hold in dom.js). Every step also has a tap/hold button, so it works without dragging. */
import { S } from '../state.js';
import { $, pauseHold, pauseRelease } from '../dom.js';
import { Audio } from '../audio.js';
import { queueCraft } from '../sim/crafting.js';
import { FORMULAS } from '../data/formulas.js';
import { HUE } from '../data/ingredients.js';
import { clamp } from '../utils.js';
import { View } from '../view/renderer.js';
import { createStage3D } from './cooking-minigame-3d.js';

const W = 360, H = 300;                                 // logical canvas size; the backing store is 2x for sharpness
const TAU = Math.PI * 2;
const wrapPi = (a) => (a > Math.PI ? a - TAU : a < -Math.PI ? a + TAU : a);
const lerp = (a, b, t) => a + (b - a) * t;
const reducedMotion = () => !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
export const miniGamesOn = () => !S.settings || S.settings.miniGames !== false;

/* ---------- which steps a recipe gets (2–3), from its formula group and techniques ---------- */
const BASE_STEPS = {
  'Biscuits & Cookies': ['pour', 'mix', 'roll'],
  'Cakes & Bakes': ['pour', 'stir', 'mix'],
  'Pastry & Choux': ['pour', 'stir', 'mix'],
  'Meringue & Macaron': ['stir', 'mix'],
  'Chocolates': ['stir', 'drizzle'],
  'Toffee & Candy': ['stir', 'temp'],
  'Chewy & Gummy': ['pour', 'stir'],
};
export function stepsFor(r) {
  const F = FORMULAS[r.formula] || {}, techs = r.techniques || [];
  const s = (BASE_STEPS[F.grp] || ['pour', 'stir', 'mix']).slice();
  if (techs.includes('mirror')) s[s.length - 1] = 'drizzle';
  else if (r.coat && s.length < 3 && !s.includes('drizzle')) s.push('drizzle');
  if ((techs.includes('caramel') || techs.includes('tempering')) && !s.includes('temp')) {
    if (s.length < 3) s.push('temp'); else if (s[s.length - 1] !== 'drizzle') s[s.length - 1] = 'temp';
  }
  return s.slice(0, 3);
}

/* ---------- drawing helpers ---------- */
function disc(g, x, y, r, fill, stroke, lw) {
  g.beginPath(); g.arc(x, y, r, 0, TAU);
  if (fill) { g.fillStyle = fill; g.fill(); }
  if (stroke) { g.strokeStyle = stroke; g.lineWidth = lw || 2; g.stroke(); }
}
function bowl(g, cx, cy, r, inner) {
  disc(g, cx, cy + 6, r + 12, 'rgba(59,35,20,.18)');
  disc(g, cx, cy, r + 12, '#e6d5b8', '#b79a70', 3);
  disc(g, cx, cy, r, inner || '#f2dcae', 'rgba(59,35,20,.25)', 2);
}
function label(g, text, x, y, size, color) {
  g.font = '800 ' + (size || 15) + 'px Nunito, system-ui, sans-serif';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.lineWidth = 4; g.strokeStyle = 'rgba(255,253,249,.9)'; g.strokeText(text, x, y);
  g.fillStyle = color || '#3b2314'; g.fillText(text, x, y);
}

/* ---------- the six steps. Each returns { title, hint, act, p, done, score, down, move, up, actDown, actUp, update, draw } ---------- */
function pourStep(env) {
  const center = 0.55 + Math.random() * 0.25, half = env.reduced ? 0.09 : 0.07;
  const rate = env.reduced ? 0.17 : 0.27;
  let level = 0, hold = false, done = false, score = 0, tick = 0;
  const finish = () => {
    done = true; hold = false;
    const d = Math.abs(level - center);
    score = d <= half ? 1 - (d / half) * 0.2 : Math.max(0, 0.8 - ((d - half) / 0.3) * 0.8);
  };
  const start = () => { if (!done) { hold = true; tick = 0; } };
  const stop = () => { if (!hold || done) return; hold = false; if (level >= 0.08) finish(); };
  return {
    title: 'Pour the dry ingredients', hint: 'Hold to pour — let go with the flour inside the gold band.', act: 'Hold to pour', planeY: 0.3,
    get center() { return center; }, get half() { return half; }, get hold() { return hold; },
    get p() { return level; }, get done() { return done; }, get score() { return score; },
    down: start, up: stop, actDown: start, actUp: stop, move() {},
    update(dt) {
      if (done || !hold) return;
      level = Math.min(1, level + rate * dt);
      tick -= dt; if (tick <= 0) { Audio.pour(); tick = 0.32; }
      env.emit(176 + Math.random() * 10, 92, (Math.random() - 0.5) * 24, 60, 0.55, '#fff8e6', 2.6, 320);
      env.emit(176 + Math.random() * 10, 92, (Math.random() - 0.5) * 24, 60, 0.55, '#f1e3c4', 2.1, 320);
      if (level >= 1) finish();
    },
    draw(g) {
      const jx = 130, jy = 120, jw = 100, jh = 150, top = jy + jh * (1 - level);
      g.fillStyle = 'rgba(255,253,249,.75)'; g.fillRect(jx, jy, jw, jh);
      g.fillStyle = '#fbf1da'; g.fillRect(jx, top, jw, jy + jh - top);
      g.fillStyle = 'rgba(229,142,26,.35)'; g.fillRect(jx, jy + jh * (1 - center - half), jw, jh * half * 2);
      g.strokeStyle = '#e58e1a'; g.lineWidth = 2; g.setLineDash([6, 4]);
      for (const l of [center - half, center + half]) { const y = jy + jh * (1 - l); g.beginPath(); g.moveTo(jx - 8, y); g.lineTo(jx + jw + 8, y); g.stroke(); }
      g.setLineDash([]);
      g.strokeStyle = '#b79a70'; g.lineWidth = 4; g.strokeRect(jx, jy, jw, jh);
      g.save(); g.translate(180, 62); g.rotate(hold ? 0.55 : 0.12);                // the flour bag tips while pouring
      g.fillStyle = '#e9c98a'; g.fillRect(-26, -34, 52, 60); g.fillStyle = '#c7a05a'; g.fillRect(-26, -34, 52, 10);
      label(g, 'FLOUR', 0, 0, 11, '#7c5c46'); g.restore();
      label(g, Math.round(level * 100) + '%', jx + jw + 38, top, 13, '#9a5a00');
    },
  };
}

function stirStep(env) {
  const cx = 180, cy = 165, R = 100, TURNS = 3;
  let prog = 0, lastA = null, lastT = 0, speed = 0, dir = 1, swirl = 0, gSum = 0, gN = 0, done = false, score = 0, px = cx + 40, py = cy;
  const add = (amount, g) => { prog = Math.min(1, prog + amount); gSum += g; gN++; if (prog >= 0.999 && !done) { prog = 1; done = true; score = clamp(0.45 + 0.55 * (gSum / gN), 0, 1); } };
  return {
    title: 'Whisk the batter', hint: 'Circle around the bowl — quick, steady circles make it smooth.', act: 'Tap to stir', planeY: 0.3,
    get swirl() { return swirl; }, get speed() { return speed; }, get px() { return px; }, get py() { return py; },
    get p() { return prog; }, get done() { return done; }, get score() { return score; },
    down(x, y) { lastA = null; this.move(x, y); }, up() { lastA = null; },
    actDown() { if (done) return; add(0.1, 0.7); swirl += 0.9; dir = 1; speed = 5; Audio.click(); for (let i = 0; i < 4; i++) env.emit(cx + (Math.random() - 0.5) * 120, cy + (Math.random() - 0.5) * 120, 0, -40, 0.5, env.hue, 3, 120); }, actUp() {},
    move(x, y) {
      if (done) return;
      px = x; py = y;
      const dx = x - cx, dy = y - cy, dist = Math.hypot(dx, dy);
      if (dist < 18 || dist > R * 1.3) { lastA = null; return; }
      const a = Math.atan2(dy, dx), now = performance.now();
      if (lastA !== null && now > lastT) {
        const d = wrapPi(a - lastA), ang = Math.abs(d), w = ang / ((now - lastT) / 1000);
        speed = speed * 0.7 + w * 0.3;
        if (ang > 0.002) dir = d > 0 ? 1 : -1;
        add((ang / (TAU * TURNS)) * clamp(speed / 7, 0.25, 1), clamp(speed / 7, 0.2, 1));
        swirl += d;
      }
      lastA = a; lastT = now;
    },
    update(dt) {
      if (done) return;
      speed *= Math.pow(0.4, dt);                              // slows down when the hand stops
      swirl += dir * speed * dt * 0.6;
      if (speed > 3) env.emit(cx + Math.cos(swirl * 2) * R * 0.7, cy + Math.sin(swirl * 2) * R * 0.7, 0, -30, 0.45, env.hue, 2.5, 90);
      if (speed > 5 && Math.random() < dt * 5) Audio.click();
    },
    draw(g) {
      bowl(g, cx, cy, R, env.hueLight);
      g.save(); g.beginPath(); g.arc(cx, cy, R - 3, 0, TAU); g.clip();
      g.translate(cx, cy); g.rotate(swirl);
      const streaks = 1 - prog;                                // streaks fade as the batter turns smooth
      for (let k = 0; k < 3; k++) {
        g.beginPath();
        for (let t = 0; t <= 1; t += 0.04) { const a = t * 5 + (k * TAU) / 3, rr = t * (R - 8); g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
        g.strokeStyle = env.hue; g.globalAlpha = 0.15 + 0.7 * streaks; g.lineWidth = 12 - 6 * prog; g.lineCap = 'round'; g.stroke();
      }
      g.restore(); g.globalAlpha = 1;
      g.save(); g.translate(px, py); g.rotate(0.45);                                // the spoon follows the finger
      g.strokeStyle = '#b98a54'; g.lineWidth = 8; g.lineCap = 'round'; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -64); g.stroke();
      g.fillStyle = '#d3a56a'; g.beginPath(); g.ellipse(0, 4, 11, 15, 0, 0, TAU); g.fill(); g.restore();
      label(g, 'smoothness ' + Math.round(prog * 100) + '%', cx, 288, 12, '#7c5c46');
    },
  };
}

function mixStep(env) {
  const period = env.reduced ? 1.3 : 0.9, NEED = 6;
  let beat = 0, strokes = 0, lastDir = 0, startX = null, done = false, sum = 0, flash = 0, flashQ = 0, curX = 180;
  const clumps = Array.from({ length: 9 }, (_, i) => ({ x: 120 + (i % 3) * 60 + (Math.random() - 0.5) * 20, y: 135 + Math.floor(i / 3) * 45 + (Math.random() - 0.5) * 14, r: 15 + Math.random() * 6, hp: 1 }));
  const ripples = [];
  const stroke = (dirNow) => {
    if (done) return;
    const phase = (beat % period) / period, dist = Math.min(phase, 1 - phase) * period;
    const q = 0.35 + 0.65 * clamp(1 - dist / (period * 0.5), 0, 1);       // a swipe right on the beat scores 1
    strokes++; sum += q; flash = 0.4; flashQ = q; lastDir = dirNow;
    for (const c of clumps) c.hp = Math.max(0, c.hp - (0.2 + 0.3 * q));
    ripples.push({ x: 180 + dirNow * 40, y: 190, r: 10, life: 0.6 });
    Audio.click(); env.burst(180 + dirNow * 50, 190, q > 0.8 ? 10 : 4, env.hue);
    if (strokes >= NEED) { done = true; for (const c of clumps) c.hp = 0; }
  };
  return {
    title: 'Fold the batter', hint: 'Swipe left and right on the beat — each fold melts the lumps.', act: 'Tap on the beat', planeY: 0.3,
    get clumps() { return clumps; }, get ripples() { return ripples; }, get curX() { return curX; }, get lastDir() { return lastDir; },
    get phase() { return (beat % period) / period; }, get flash() { return flash; },
    get p() { return strokes / NEED; }, get done() { return done; }, get score() { return done ? sum / strokes : 0; },
    down(x) { startX = x; }, up() { startX = null; }, actUp() {},
    move(x) {
      curX = x;
      if (done) return;
      if (startX === null) { startX = x; return; }
      const dx = x - startX;
      if (Math.abs(dx) >= 70) { const d = dx > 0 ? 1 : -1; if (d !== lastDir) stroke(d); startX = x; }
    },
    actDown() { stroke(lastDir === 1 ? -1 : 1); },
    update(dt) {
      beat += dt; flash = Math.max(0, flash - dt);
      for (const r of ripples) { r.r += 90 * dt; r.life -= dt; }
      while (ripples.length && ripples[0].life <= 0) ripples.shift();
    },
    draw(g) {
      bowl(g, 180, 170, 105, env.hueLight);
      g.save(); g.beginPath(); g.arc(180, 170, 102, 0, TAU); g.clip();
      for (const c of clumps) if (c.hp > 0.02) disc(g, c.x, c.y, c.r * c.hp + 2, 'rgba(255,248,230,.95)', 'rgba(59,35,20,.25)', 1.5);
      for (const r of ripples) { g.globalAlpha = Math.max(0, r.life / 0.6); disc(g, r.x, r.y, r.r, null, '#fff', 3); }
      g.restore(); g.globalAlpha = 1;
      const phase = (beat % period) / period, pr = lerp(62, 26, phase);           // the pulse shrinks onto the target ring on the beat
      disc(g, 180, 56, 26, null, '#e58e1a', 3);
      disc(g, 180, 56, pr, null, 'rgba(229,142,26,.55)', 3);
      label(g, '⇄', 180, 56, 22, '#9a5a00');
      if (flash > 0) label(g, flashQ > 0.8 ? 'Perfect!' : flashQ > 0.55 ? 'Good' : 'Off beat', 180, 105, 15, flashQ > 0.55 ? '#169c65' : '#d9383a');
      label(g, 'folds ' + strokes + ' / ' + NEED, 180, 288, 12, '#7c5c46');
    },
  };
}

function rollStep(env) {
  const START = 64, TARGET = 214;
  let dia = START, lastX = null, lastY = 0, dirSign = 0, seg = 0, strokes = [], done = false, score = 0, px = 180, py = 175;
  const grow = (amount) => { dia = Math.min(TARGET, dia + amount); if (dia >= TARGET - 0.5 && !done) { dia = TARGET; done = true; score = evenness(); } };
  const evenness = () => {
    if (strokes.length < 3) return 0.7;
    const m = strokes.reduce((a, b) => a + b, 0) / strokes.length;
    const sd = Math.sqrt(strokes.reduce((a, b) => a + (b - m) * (b - m), 0) / strokes.length);
    return clamp(0.6 + 0.4 * (1 - clamp(sd / m, 0, 1)), 0, 1);
  };
  return {
    title: 'Roll out the dough', hint: 'Roll the pin back and forth until the dough reaches the ring.', act: 'Tap to roll', planeY: 0.15,
    get dia() { return dia; }, get px() { return px; }, get py() { return py; },
    get p() { return (dia - START) / (TARGET - START); }, get done() { return done; }, get score() { return score; },
    down(x, y) { lastX = x; lastY = y; px = x; py = y; seg = 0; }, up() { lastX = null; },
    actDown() { if (done) return; strokes.push(110); grow(20); Audio.click(); env.emit(180, 185, (Math.random() - 0.5) * 80, -30, 0.5, '#fff8e6', 2.6, 200); }, actUp() {},
    move(x, y) {
      px = x; py = y;
      if (done || lastX === null) return;
      if (y < 95 || y > 265) { lastX = x; lastY = y; return; }                       // only rolls on the board
      const d = Math.min(40, Math.hypot(x - lastX, y - lastY)), s = Math.sign(x - lastX);
      if (s !== 0 && dirSign !== 0 && s !== dirSign) { if (seg > 25) strokes.push(seg); seg = 0; Audio.click(); }
      if (s !== 0) dirSign = s;
      seg += d; grow(d * 0.5);
      if (d > 3) env.emit(x, 190, (Math.random() - 0.5) * 40, -20, 0.4, '#fff8e6', 2, 160);
      lastX = x; lastY = y;
    },
    update() {},
    draw(g) {
      g.fillStyle = '#c9a077'; g.fillRect(24, 95, 312, 170);                         // the board
      g.fillStyle = 'rgba(255,255,255,.15)'; for (let i = 0; i < 6; i++) g.fillRect(24, 105 + i * 28, 312, 2);
      g.setLineDash([6, 5]); g.beginPath(); g.ellipse(180, 180, TARGET / 2, TARGET / 2 * 0.62, 0, 0, TAU);
      g.strokeStyle = '#e58e1a'; g.lineWidth = 3; g.stroke(); g.setLineDash([]);
      const rx = dia / 2, ry = rx * 0.62;
      g.fillStyle = '#f4e4bd'; g.beginPath(); g.ellipse(180, 183, rx, ry, 0, 0, TAU); g.fill();
      g.strokeStyle = '#d8bd88'; g.lineWidth = 3; g.stroke();
      const t = 1 - 0.72 * this.p;                                                    // thickness gauge on the right
      g.fillStyle = '#efe0c9'; g.fillRect(344, 100, 10, 160);
      g.fillStyle = '#e58e1a'; g.fillRect(344, 260 - 160 * t, 10, 160 * t);
      label(g, 'thickness', 330, 82, 11, '#7c5c46');
      g.save(); g.translate(px, clamp(py, 100, 255)); g.fillStyle = '#b98a54';         // the rolling pin
      g.fillRect(-70, -9, 140, 18); g.fillStyle = '#8a6236'; g.fillRect(-92, -3, 22, 6); g.fillRect(70, -3, 22, 6); g.restore();
    },
  };
}

function drizzleStep(env) {
  const X0 = 30, X1 = 330, pathY = (x) => 150 + 45 * Math.sin(((x - X0) / (X1 - X0)) * TAU * 1.5);
  let reach = 0, good = 0, samples = 0, done = false, hold = false, score = 0, trail = [], curX = X0, curY = pathY(X0);
  const finish = () => { done = true; score = clamp(samples ? good / samples : 0.5, 0.2, 1); };
  return {
    title: 'Drizzle the glaze', hint: 'Trace the dotted line from left to right and stay on it.', act: 'Hold steady', planeY: 0.27,
    get trail() { return trail; }, get reach() { return reach; }, get hold() { return hold; }, get curX() { return curX; }, get curY() { return curY; }, pathY,
    get p() { return reach; }, get done() { return done; }, get score() { return score; },
    down(x, y) { this.move(x, y); }, up() {},
    actDown() { hold = true; }, actUp() { hold = false; },
    move(x, y) {
      curX = x; curY = y;
      if (done || x < X0 - 12 || x > X1 + 12) return;
      const at = X0 + reach * (X1 - X0);
      if (Math.abs(x - at) > 55) return;                                              // keep it one continuous line
      const ok = Math.abs(y - pathY(x)) <= 24;
      samples++; if (ok) good++;
      reach = Math.max(reach, clamp((x - X0) / (X1 - X0), 0, 1));
      trail.push({ x, y, ok });
      if (ok && Math.random() < 0.5) env.emit(x, y, 0, 20, 0.4, env.glaze, 2.2, 160);
      if (reach >= 0.98) finish();
    },
    update(dt) {
      if (done || !hold) return;
      reach = Math.min(1, reach + dt * 0.25); samples++; good += 0.75;
      const x = X0 + reach * (X1 - X0); trail.push({ x, y: pathY(x), ok: true });
      if (reach >= 0.98) finish();
    },
    draw(g) {
      g.fillStyle = '#fffaf0'; g.beginPath(); g.ellipse(180, 175, 165, 100, 0, 0, TAU); g.fill();
      g.strokeStyle = '#d8c3a0'; g.lineWidth = 3; g.stroke();
      g.setLineDash([3, 7]); g.strokeStyle = '#b79a70'; g.lineWidth = 3; g.lineCap = 'round'; g.beginPath();
      for (let x = X0; x <= X1; x += 4) (x === X0 ? g.moveTo(x, pathY(x)) : g.lineTo(x, pathY(x)));
      g.stroke(); g.setLineDash([]);
      for (let i = 1; i < trail.length; i++) {
        const a = trail[i - 1], b = trail[i];
        if (Math.abs(b.x - a.x) > 30) continue;
        g.strokeStyle = b.ok ? env.glaze : 'rgba(217,56,58,.7)'; g.lineWidth = 7; g.lineCap = 'round'; g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke();
      }
      label(g, 'on the line ' + Math.round(samples ? (good / samples) * 100 : 100) + '%', 180, 288, 12, '#7c5c46');
    },
  };
}

function tempStep(env, kind) {
  const speed = env.reduced ? 2.2 : 3.6, half = env.reduced ? 0.12 : 0.09, center = 0.3 + Math.random() * 0.45;
  let t = Math.random() * TAU, v = 0.5, done = false, score = 0;
  const stop = () => {
    if (done) return;
    done = true;
    const d = Math.abs(v - center);
    score = d <= half ? 1 - 0.2 * (d / half) : Math.max(0, 0.75 - (d - half) * 2.2);
  };
  const title = kind === 'caramel' ? 'Watch the caramel' : kind === 'tempering' ? 'Temper the chocolate' : 'Set the oven temperature';
  return {
    title, hint: 'Stop the needle in the golden zone.', act: 'Stop!', planeY: 0.3,
    get v() { return v; }, get center() { return center; }, get half() { return half; },
    get p() { return v; }, get done() { return done; }, get score() { return score; },
    down: stop, up() {}, move() {}, actDown: stop, actUp() {},
    update(dt) { if (!done) { t += speed * dt; v = 0.5 + 0.5 * Math.sin(t); } },
    draw(g) {
      const cx = 180, cy = 230, R = 130;
      g.lineWidth = 26; g.lineCap = 'butt';
      const seg = (a0, a1, col) => { g.strokeStyle = col; g.beginPath(); g.arc(cx, cy, R, Math.PI + a0 * Math.PI, Math.PI + a1 * Math.PI); g.stroke(); };
      seg(0, 1, '#efe0c9'); seg(0, 0.3, '#9fc3f0'); seg(0.7, 1, '#f0a39a');
      seg(center - half, center + half, '#e58e1a');
      const ang = Math.PI + v * Math.PI;
      g.strokeStyle = '#3b2314'; g.lineWidth = 5; g.lineCap = 'round'; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(ang) * (R - 8), cy + Math.sin(ang) * (R - 8)); g.stroke();
      disc(g, cx, cy, 10, '#3b2314');
      label(g, 'cool', cx - R, cy + 26, 12, '#1f62bd'); label(g, 'hot', cx + R, cy + 26, 12, '#d9383a');
    },
  };
}

function makeStep(kind, env) {
  if (kind === 'pour') return pourStep(env);
  if (kind === 'stir') return stirStep(env);
  if (kind === 'mix') return mixStep(env);
  if (kind === 'roll') return rollStep(env);
  if (kind === 'drizzle') return drizzleStep(env);
  return tempStep(env, env.tempKind);
}

/* ---------- the station ---------- */
let st = null;     // { r, qty, rush, kinds, i, step, scores, phase, wait, flash, parts, last, raf, onClose, env, g, ptr }

export function cookingOpen() { return !!st; }
export function cookingDebug() { return st; }

function emit(x, y, vx, vy, life, color, r, grav) {
  if (!st || st.stage || st.env.reduced || st.parts.length > 160) return;
  st.parts.push({ x, y, vx, vy, life, max: life, color, r, grav: grav || 0 });
}
function burst(x, y, n, color) {
  if (!st) return;
  if (st.stage) { st.stage.burst(n, color && color[0] === '#' ? color : null); return; }
  if (st.env.reduced) return;
  for (let i = 0; i < n; i++) {
    const a = Math.random() * TAU, v = 50 + Math.random() * 110;
    emit(x, y, Math.cos(a) * v, Math.sin(a) * v - 30, 0.7, i % 2 ? '#ffe27a' : color || '#ffffff', 3, 260);
  }
}

function renderDots() {
  $('cookSteps').innerHTML = st.kinds.map((k, i) =>
    '<span class="cook-dot' + (i < st.scores.length ? ' done' : i === st.i ? ' on' : '') + '" aria-hidden="true">' + (i < st.scores.length ? '✓' : i + 1) + '</span>').join('');
}
function beginStep() {
  st.step = makeStep(st.kinds[st.i], st.env);
  st.phase = 'play';
  $('cookTitle').textContent = st.r.name + ' · ' + st.step.title;
  $('cookHint').textContent = 'Step ' + (st.i + 1) + ' of ' + st.kinds.length + ' — ' + st.step.hint;
  $('cookAct').textContent = st.step.act;
  $('cookAct').hidden = false;
  $('cookMeter').value = 0;
  if (st.stage) st.stage.setStep(st.kinds[st.i], st.step);
  renderDots();
}
function stepDone() {
  const sc = st.step.score;
  st.scores.push(sc);
  st.phase = 'between'; st.wait = 0.9;
  st.flash = sc >= 0.85 ? 'Perfect!' : sc >= 0.6 ? 'Nice!' : sc >= 0.3 ? 'OK' : 'Rough…';
  st.flashCol = sc >= 0.6 ? '#169c65' : sc >= 0.3 ? '#9a5a00' : '#d9383a';
  burst(W / 2, H / 2, sc >= 0.6 ? 26 : 10);
  if (st.stage) { st.stage.flash(st.flash, st.flashCol); st.stage.pulse(); }
  if (sc >= 0.85) Audio.good(); else if (sc >= 0.3) Audio.click(); else Audio.bad();
  renderDots();
}
function finishAll() {
  const avg = st.scores.reduce((a, b) => a + b, 0) / st.scores.length;
  const bonus = clamp(0.1 * avg, 0, 0.1);                                  // up to 10% off the bake time
  if (!queueCraft(st.r, st.qty, st.rush, bonus)) { closeCooking(); return; }
  st.phase = 'result'; st.avg = avg; st.bonus = bonus;
  const pct = Math.round(bonus * 100);
  $('cookTitle').textContent = avg >= 0.9 ? 'Perfect bake!' : avg >= 0.7 ? 'Great bake!' : avg >= 0.45 ? 'Good bake' : 'Batch started';
  $('cookHint').textContent = st.qty + ' × ' + st.r.name + ' in the oven queue' + (pct ? ' — bake time −' + pct + '%' : '') + '.';
  $('cookAct').hidden = true; $('cookSkip').hidden = true; $('cookDone').hidden = false;
  $('cookMeter').value = 1;
  if (st.stage) st.stage.showResult(avg, st.qty, st.env.hue);
  else burst(W / 2, H / 2, avg >= 0.6 ? 36 : 12);
  Audio.chime();
  renderDots();
  $('cookDone').focus();
}

function paint() {
  if (st.stage) { st.stage.update(st.dt || 0.016); st.stage.render(); return; }      // 3D view: the stage draws the same step state
  const g = st.g;
  g.setTransform(2, 0, 0, 2, 0, 0);
  const bg = g.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#f6ebd9'); bg.addColorStop(1, '#e9cfa7');
  g.fillStyle = bg; g.fillRect(0, 0, W, H);
  if (st.phase === 'result') {
    const stars = st.avg >= 0.85 ? 3 : st.avg >= 0.55 ? 2 : 1;
    for (let i = 0; i < 3; i++) label(g, i < stars ? '★' : '☆', 110 + i * 70, 130, 54, i < stars ? '#e58e1a' : '#b79a70');
    label(g, 'Quality ' + Math.round(st.avg * 100) + '%', 180, 205, 18, '#3b2314');
    if (st.bonus) label(g, 'Bake time −' + Math.round(st.bonus * 100) + '%', 180, 240, 15, '#169c65');
  } else {
    st.step.draw(g);
  }
  for (const p of st.parts) {
    g.globalAlpha = clamp(p.life / p.max, 0, 1); disc(g, p.x, p.y, p.r, p.color);
  }
  g.globalAlpha = 1;
  if (st.phase === 'between') label(g, st.flash, W / 2, 40, 26, st.flashCol);
}
function frame(now) {
  if (!st) return;
  const dt = Math.min(0.05, (now - st.last) / 1000); st.last = now; st.dt = dt;
  if (st.phase === 'play') {
    st.step.update(dt);
    if (st.step.done) stepDone();
    else { const v = st.step.p; if (Math.abs($('cookMeter').value - v) > 0.004) $('cookMeter').value = v; }
  } else if (st.phase === 'between') {
    st.wait -= dt;
    if (st.wait <= 0) { st.i++; if (st.i < st.kinds.length) beginStep(); else finishAll(); }
  }
  for (const p of st.parts) { p.life -= dt; p.vy += p.grav * dt; p.x += p.vx * dt; p.y += p.vy * dt; }
  st.parts = st.parts.filter((p) => p.life > 0);
  if (st) { paint(); st.raf = requestAnimationFrame(frame); }
}

/* open the station for one batch: opts = { recipe, qty, rush, onClose } */
export function openCooking(opts) {
  if (st) return false;
  const r = opts.recipe, canvas = $('cookCanvas');
  canvas.width = W * 2; canvas.height = H * 2;
  const hue = (FORMULAS[r.formula] && FORMULAS[r.formula].hue) || '#e9c98a';
  const kinds = stepsFor(r);
  const techs = r.techniques || [];
  const env = {
    reduced: reducedMotion(), emit, burst, hue, hueLight: hue + 'cc',
    glaze: (r.coat && HUE[r.coat]) || '#5a3620',
    tempKind: techs.includes('caramel') ? 'caramel' : techs.includes('tempering') ? 'tempering' : 'oven',
  };
  st = { r, qty: opts.qty, rush: !!opts.rush, kinds, i: 0, step: null, scores: [], phase: 'play', wait: 0, flash: '', flashCol: '', parts: [], last: performance.now(), raf: 0, onClose: opts.onClose, env, g: canvas.getContext('2d'), ptr: false };
  pauseHold();                                                    // customers, timers and the clock all freeze while the player cooks
  $('cook').classList.remove('hidden');
  // 3D stage when WebGL really works (the main renderer already proved it); any failure falls back to the 2D canvas
  st.stage = null;
  const THREE = View.threeLib && View.threeLib();
  if (THREE && View.three && miniGames3D()) {
    try {
      st.stage = createStage3D(THREE, { host: $('cookView'), reduced: env.reduced, hue, glaze: env.glaze });
      $('cookCanvas').hidden = true;
      wirePointer(st.stage.canvas);
    } catch (e) { st.stage = null; $('cookCanvas').hidden = false; console.warn('3D cooking stage unavailable, using 2D.', e); }
  }
  $('cookSkip').hidden = false; $('cookDone').hidden = true;
  beginStep();
  $('cookSkip').focus();
  st.raf = requestAnimationFrame(frame);
  return true;
}
function closeCooking() {
  if (!st) return;
  cancelAnimationFrame(st.raf);
  const cb = st.onClose;
  if (st.stage) { st.stage.dispose(); $('cookCanvas').hidden = false; }          // frees every geometry, material, texture, the renderer and its GL context
  st = null;
  $('cook').classList.add('hidden');
  pauseRelease();                                                 // the speed from before the station opened comes back
  if (cb) cb();
}
/* closed without finishing: nothing is queued and no ingredients are used */
export function cancelCooking() { closeCooking(); }

/* the "Quick Craft" path: queue the batch right now, no bonus */
function skipCooking() {
  if (!st || st.phase === 'result') return;
  queueCraft(st.r, st.qty, st.rush);
  closeCooking();
}

export const cookingActions = {
  'cook-skip': () => skipCooking(),
  'cook-cancel': () => cancelCooking(),
  'cook-done': () => closeCooking(),
};

/* pointer + keyboard wiring */
export const miniGames3D = () => !S.settings || S.settings.miniGames3D !== false;
function wirePointer(cv) {
  const pt = (e) => {
    if (st && st.stage) return st.stage.toLogical(e.clientX, e.clientY, (st.step && st.step.planeY) || 0.3);   // 3D: the point on the counter under the finger
    const b = cv.getBoundingClientRect();
    return [((e.clientX - b.left) / b.width) * W, ((e.clientY - b.top) / b.height) * H];
  };
  cv.addEventListener('pointerdown', (e) => {
    if (!st || st.phase !== 'play') return;
    e.preventDefault(); try { cv.setPointerCapture(e.pointerId); } catch (err) {}
    const p = pt(e); st.ptr = true; st.step.down(p ? p[0] : 180, p ? p[1] : 150);
  });
  cv.addEventListener('pointermove', (e) => { if (st && st.phase === 'play' && st.ptr) { const p = pt(e); if (p) st.step.move(p[0], p[1]); } });
  const up = () => { if (st && st.ptr) { st.ptr = false; if (st.phase === 'play') st.step.up(); } };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up); cv.addEventListener('lostpointercapture', up);
}
let wired = false;
export function setupCooking() {
  if (wired) return; wired = true;
  wirePointer($('cookCanvas'));
  window.addEventListener('resize', () => { if (st && st.stage) st.stage.resize(); });
  // the same step as a tap / hold button: works with a keyboard, a switch or a screen reader
  const act = $('cookAct');
  const aDown = () => { if (st && st.phase === 'play') st.step.actDown(); };
  const aUp = () => { if (st && st.phase === 'play') st.step.actUp(); };
  act.addEventListener('pointerdown', (e) => { e.preventDefault(); aDown(); });
  ['pointerup', 'pointerleave', 'pointercancel'].forEach((ev) => act.addEventListener(ev, aUp));
  act.addEventListener('keydown', (e) => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); aDown(); } });
  act.addEventListener('keyup', (e) => { if (e.key === ' ' || e.key === 'Enter') aUp(); });
}
