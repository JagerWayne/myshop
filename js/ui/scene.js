/* Sweet Tycoon — the scene builder: assembles the draw list (pixel-space items) for the 3D diorama and the 2D fallback.
   Item fields beyond the canvas rectangle: kind ('backdrop' | 'sky' | 'glass' | 'oven' | 'counter' | 'overlay' | 'fx', default a lit standing card),
   foot (pixel row the item stands on), lift (px above it), blob (soft contact shadow width), id (pickable), cast (casts a shadow). */
import { S } from '../state.js';
import { PHASE_HOME } from '../config.js';
import { clamp } from '../utils.js';
import { stageH, stageW } from '../dom.js';
import { textCanvas } from '../view/canvas.js';
import { sweetIcon } from '../view/icons.js';
import { bubbleCanvas, customerCanvas } from '../view/characters.js';
import { ovenCanvas, phoneCanvas, rackCanvas } from '../view/props.js';
import { barCanvas, jarCanvas } from '../view/containers.js';
import { backdropSplit, homeWindow, wallCanvas } from '../view/backdrops.js';
import { kitchenWindow } from '../view/sky.js';
import { View } from '../view/renderer.js';
import { FX, OVEN, PHONE } from '../sim/effects.js';
import { priceOf } from '../sim/pricing.js';
import { fmtMin, nextDone } from './queue.js';

const custURL = new Map();
export function customerDataURL(arch) {
  if (!custURL.has(arch)) custURL.set(arch, customerCanvas(arch, 44, 58).toDataURL());
  return custURL.get(arch);
}
const priceLabelCache = new Map();
function priceLabelCanvas(text) {
  if (!priceLabelCache.has(text)) priceLabelCache.set(text, textCanvas(text, '#ffd45e', 13, 56, 20));
  return priceLabelCache.get(text);
}
const ovenLabelCache = new Map();
function ovenLabelCanvas(text) {
  if (ovenLabelCache.size > 300) ovenLabelCache.clear();
  if (!ovenLabelCache.has(text)) ovenLabelCache.set(text, textCanvas(text, '#7cf0b0', 13, 112, 22));
  return ovenLabelCache.get(text);
}
export let homePhoneRect = null;
export let homeOvenRect = null;

function buildHomeScene() {
  const list = [];
  const W = stageW(), H = stageH();
  const back = View.homeCanvas();
  // the window: live sky behind the wall (which has a hole where the glass is), glass + window light on top of it
  const win = kitchenWindow(homeWindow, performance.now());
  if (win) { win.sky.kind = 'sky'; list.push(win.sky); }
  if (back) list.push({ canvas: back, x: W / 2, y: H / 2, w: W, h: H, z: 0, kind: 'backdrop', split: backdropSplit });
  if (win) { win.glass.kind = 'glass'; list.push(win.glass); }

  // oven — glows while a batch is baking
  const baking = S.queue.some((j) => j.state === 'running');
  const ow = Math.min(140, W * 0.36), oh = Math.round(ow * 0.92);
  const glow = baking ? 2 + Math.round(Math.sin(performance.now() / 260)) : 0;
  list.push({ canvas: ovenCanvas(ow, oh, glow), plain: ovenCanvas(ow, oh, 0), glow, kind: 'oven', id: 'oven', x: W * 0.25, y: H - 34 - oh / 2, w: ow, h: oh, z: 2 });
  homeOvenRect = { x: W * 0.25, y: H - 34 - oh / 2, w: ow, h: oh };
  Object.assign(OVEN, homeOvenRect);
  // countdown above the oven: the soonest batch to finish, plus how many are waiting
  const nd = nextDone();
  if (S.queue.length) {
    const label = nd === null ? '⌛ ' + S.queue.length + ' waiting' : '⏱ ' + fmtMin(nd) + (S.queue.length > 1 ? ' · +' + (S.queue.length - 1) : '');
    list.push({ canvas: ovenLabelCanvas(label), kind: 'overlay', foot: H - 34, x: W * 0.25, y: H - 34 - oh - 8, w: 112, h: 22, z: 4 });
  }

  // cooling rack with the actual baked goods
  const items = S.recipes
    .filter((r) => S.stock[r.id] && S.stock[r.id].qty > 0)
    .map((r) => ({ id: r.id, qty: S.stock[r.id].qty, icon: sweetIcon(r, 30) }))
    .slice(0, 6);
  const rw = Math.min(132, W * 0.34), rh = Math.round(rw * 0.78);
  list.push({ canvas: rackCanvas(rw, rh, items), blob: 0.8, x: W * 0.72, y: H - 30 - rh / 2, w: rw, h: rh, z: 2 });

  // phone on the bench — rings when a call comes in
  const ring = S.lastCallAt !== undefined && (S.clock - S.lastCallAt) < 45;
  const pw = Math.min(70, W * 0.19), ph = Math.round(pw * 0.78);
  const px = W * 0.47, py = H - 26 - ph / 2;
  list.push({ canvas: phoneCanvas(pw, ph, ring), id: 'phone', blob: 0.8, x: px, y: py, w: pw, h: ph, z: 3 });
  homePhoneRect = { x: px, y: py, w: pw, h: ph };
  Object.assign(PHONE, homePhoneRect);

  for (const p of FX) {
    const k = p.s === undefined ? 1 : p.s;
    list.push({ canvas: p.canvas, kind: 'fx', x: p.x, y: p.y, w: (p.canvas.lw || p.canvas.width) * k, h: (p.canvas.lh || p.canvas.height) * k, alpha: clamp(p.life / p.max, 0, 1), z: 6 });
  }
  return list;
}

export function buildScene() {
  if (S.phase === PHASE_HOME) return buildHomeScene();
  const list = [];
  const W = stageW(), H = stageH();
  const hudH = View.hudHeight();
  const slotsN = Math.max(1, S.caseSlots.length);
  const jw0 = Math.min(70, (W - 20) / slotsN);
  const jh0 = Math.min(92, jw0 * 1.25);
  // shelf row sits directly under the HUD, wall grows to fit
  const shelfY = Math.round(hudH + 30 + jh0 / 2);
  const wallH = Math.round(Math.max(H * 0.62, shelfY + jh0 / 2 + 12));
  const counterY = wallH + Math.round(H * 0.16) / 2;

  // room backdrop (wall + floor)
  if (wallCanvas) list.push({ canvas: wallCanvas, x: W / 2, y: H / 2, w: W, h: H, z: 0, kind: 'backdrop', split: backdropSplit });
  const counter = View.counterCanvas();
  if (counter) list.push({ canvas: counter, kind: 'counter', x: W / 2, y: counterY, w: W, h: Math.round(H * 0.16), z: 2 });

  // display case jars on the wall shelf
  const slots = S.caseSlots.length;
  const jw = jw0;
  for (let i = 0; i < slots; i++) {
    const rid = S.caseSlots[i];
    const r = rid ? S.recipes.find((x) => x.id === rid) : null;
    const st = r && S.stock[r.id] ? S.stock[r.id] : null;
    const fill = st ? clamp(st.qty / 12, 0.05, 1) : 0;
    const jh = jh0;
    list.push({ canvas: jarCanvas(r, fill, Math.round(jw), Math.round(jh), !!r && !(st && st.qty > 0)), layer: 'wall', dz: 16, x: (W / slots) * (i + 0.5), y: shelfY, w: jw, h: jh, z: 1 });
    if (r) {
      const price = priceOf(r);
      list.push({ canvas: priceLabelCanvas('€' + price.toFixed(1)), kind: 'overlay', layer: 'wall', dz: 18, x: (W / slots) * (i + 0.5), y: shelfY + jh * 0.58, w: 56, h: 20, z: 3 });
    }
  }

  // customers
  for (const c of S.customers) {
    const ch = 62, cw = 46;
    const bob = Math.sin((performance.now() / 220) + c.anim) * 1.6;
    const floorY = c.floorY || H - 26;
    list.push({ canvas: customerCanvas(c.arch, cw, ch), id: 'c:' + c.id, foot: floorY, lift: -bob, blob: 0.85, x: c.x, y: floorY - ch / 2 + bob, w: cw, h: ch, z: 4 });
    // craving bubble
    if (c.state === 'queue') {
      const glyph = cravingGlyph(c.craving[0]);
      list.push({ canvas: bubbleCanvas(glyph, 30), kind: 'overlay', foot: floorY, x: c.x, y: floorY - ch - 16, w: 30, h: 30, z: 5 });
      // patience bar
      const p = clamp(c.patience / c.maxPatience, 0, 1);
      const bw = 34;
      list.push({ canvas: barCanvas(p, bw, 5), kind: 'overlay', foot: floorY, x: c.x, y: floorY - 12, w: bw, h: 5, z: 5 });
    }
    if (c.mood === 'heart') { /* bubble particle handles */ }
  }

  // particles
  for (const p of FX) {
    const k = p.s === undefined ? 1 : p.s;
    list.push({ canvas: p.canvas, kind: 'fx', x: p.x, y: p.y, w: (p.canvas.lw || p.canvas.width) * k, h: (p.canvas.lh || p.canvas.height) * k, alpha: clamp(p.life / p.max, 0, 1), z: 6 });
  }

  return list;
}
function cravingGlyph(tag) {
  const map = { Sweet: '🧁', Sour: '🍋', Rich: '🍫', Bitter: '☕', Exotic: '🌿', Spicy: '🌶️', Salty: '🧂', Fun: '🍭', Luxury: '👑', Fresh: '🍏', Artisan: '⭐' };
  return map[tag] ? 'e:' + map[tag] : 'e:⭐';
}
