/* Sweet Tycoon — ingredient market: daily prices, buying and wholesale deliveries. */
import { ING, ING_IDS, SHELF_DAYS } from '../data/ingredients.js';
import { MARKET_EVENTS } from '../data/world.js';
import { S } from '../state.js';
import { clamp, rnd } from '../utils.js';
import { toast } from '../dom.js';
import { Audio } from '../audio.js';

export function refreshMarket(firstDay) {
  const ev = MARKET_EVENTS[(Math.random() * MARKET_EVENTS.length) | 0];
  S.marketEvent = ev;
  for (const id of ING_IDS) {
    const base = ING[id].c;
    const m = S.market[id];
    m.prev = m.price;
    let p = base * (firstDay ? 1 : m.price * rnd(0.85, 1.15));
    if (ev.mult[id]) p *= ev.mult[id];
    p = clamp(p, base * 0.45, base * 1.9);
    m.price = Math.round(p * 1000) / 1000;
    m.delta = m.price - m.prev;
    S.ing[id].price = m.price;
  }
}
/* Pack sizes: the smaller the pack, the more each gram costs. The market price is the 1 kg pack price per kg.
 * Items sold by the piece (eggs, lemons, punnets...) use their own pack counts, e.g. 1, 6, 12 and 32 eggs. */
export const PORTIONS = [
  { g: 5,    m: 2.50 },   // tiny packs: only for costly ingredients (see portionsOf)
  { g: 10,   m: 2.20 },
  { g: 25,   m: 1.90 },
  { g: 100,  m: 1.60 },
  { g: 500,  m: 1.15 },
  { g: 1000, m: 1.00 },
  { g: 5000, m: 0.80 },
];
const PIECE_M = [1.5, 1.2, 1.0, 0.85];
export const SMALL_PACK_FROM = 25;                 // EUR/kg: dearer than this also sells 5 g, 10 g and 25 g packs
/* every pack an ingredient is sold in: { g grams, m price factor, label } */
export function portionsOf(id) {
  const pk = ING[id].pk;
  if (pk) return pk.sizes.map((n, i) => ({ g: n * pk.pcg, m: PIECE_M[i], label: n + ' ' + (n === 1 ? pk.u[0] : pk.u[1]) }));
  return PORTIONS.filter((p) => (!ING[id].max || p.g <= ING[id].max) && (p.g >= 100 || ING[id].c >= SMALL_PACK_FROM))
    .map((p) => ({ g: p.g, m: p.m, label: p.g >= 1000 ? p.g / 1000 + ' kg' : p.g + ' g' }));
}
export function supplierMult() { return S.supplier && S.supplier.daysLeft > 0 ? 0.85 : 1; }
export function portionPrice(id, g) {
  const P = portionsOf(id).find((x) => x.g === g);
  return S.market[id].price * P.m * (g / 1000) * supplierMult();
}
/* ingredient stock is tracked in grams; every pack is a separate lot with its own expiry */
export function buyPortion(id, g, quiet) {
  if (!portionsOf(id).some((p) => p.g === g)) return false;
  const cost = portionPrice(id, g);
  if (S.cash < cost) { if (!quiet) { toast('Not enough cash'); Audio.bad(); } return false; }
  S.cash -= cost; S.stats.cost += cost; S.stats.dayCost += cost;
  S.ing[id].lots.push({ qty: g, exp: S.day + (SHELF_DAYS[id] || 10), buy: cost / (g / 1000) });
  if (!quiet) Audio.pour();
  return true;
}

/* ---------------- shopping list ---------------- */
export function listAdd(id, g) {
  S.shopList = S.shopList || [];
  const e = S.shopList.find((x) => x.id === id);
  if (e) e.g += g; else S.shopList.push({ id, g });
}
export function listRemove(id) { S.shopList = (S.shopList || []).filter((x) => x.id !== id); }
/* the pack a "+ list" tap adds, and the step of the list's + / - buttons */
export function defaultPack(id) {                  // 1 kg / 12 eggs, or a smaller pack when that would cost over EUR 15
  const ps = portionsOf(id);
  let i = Math.max(0, ps.length - 2);
  while (i > 0 && portionPrice(id, ps[i].g) > 15) i--;
  return ps[i].g;
}
export function listStep(id) { const ps = portionsOf(id); return ps[Math.min(1, ps.length - 1)].g; }
/* cheapest set of packs that covers `need` grams (never less than asked) */
export function planBuy(id, need) {
  const ps = portionsOf(id).map((p) => ({ g: p.g, label: p.label, price: portionPrice(id, p.g) }));
  const unit = ps.reduce((m, p) => Math.min(m, p.g), Infinity);
  const big = ps[ps.length - 1];
  const picks = {};
  let rest = Math.max(0, need), total = 0;
  const nb = Math.floor(rest / big.g);
  if (nb) { picks[big.g] = nb; total += nb * big.price; rest -= nb * big.g; }
  const N = Math.ceil(rest / unit - 1e-9);                       // remaining demand in units
  if (N > 0) {
    const cap = N + Math.ceil(big.g / unit);
    const best = new Array(cap + 1).fill(Infinity), via = new Array(cap + 1).fill(-1);
    best[0] = 0;
    for (let u = 1; u <= cap; u++) for (let k = 0; k < ps.length; k++) {
      const w = Math.round(ps[k].g / unit);
      const prev = u - w >= 0 ? best[u - w] : 0;                 // overshooting is allowed
      if (prev + ps[k].price < best[u] - 1e-9) { best[u] = prev + ps[k].price; via[u] = k; }
    }
    let u = N, bestU = N;
    for (let x = N; x <= cap; x++) if (best[x] < best[bestU]) bestU = x;
    u = bestU; total += best[u];
    while (u > 0 && via[u] >= 0) { const k = via[u]; picks[ps[k].g] = (picks[ps[k].g] || 0) + 1; u -= Math.round(ps[k].g / unit); }
  }
  const packs = ps.filter((p) => picks[p.g]).map((p) => ({ g: p.g, label: p.label, n: picks[p.g], price: p.price })).reverse();
  return { packs, total, grams: packs.reduce((a, p) => a + p.g * p.n, 0) };
}
export function listTotal() { return (S.shopList || []).reduce((a, e) => a + planBuy(e.id, e.g).total, 0); }
function buyPlan(id, plan) { for (const p of plan.packs) for (let i = 0; i < p.n; i++) buyPortion(id, p.g, true); }
export function buyListItem(id) {
  const e = (S.shopList || []).find((x) => x.id === id);
  if (!e) return false;
  const plan = planBuy(id, e.g);
  if (S.cash < plan.total) { toast('Not enough cash'); Audio.bad(); return false; }
  buyPlan(id, plan); listRemove(id); Audio.pour();
  return true;
}
export function buyList() {
  const list = S.shopList || [];
  if (!list.length) return false;
  const total = listTotal();
  if (S.cash < total) { toast('Need ' + (Math.ceil((total - S.cash) * 100) / 100).toFixed(2) + ' more for the whole list'); Audio.bad(); return false; }
  for (const e of list) buyPlan(e.id, planBuy(e.id, e.g));
  S.shopList = [];
  toast('Bought the whole list');
  Audio.pour();
  return true;
}
export function deliverPending() {                 // old saves may still hold a wholesale order
  S.pendingOrders = S.pendingOrders || [];
  for (const o of S.pendingOrders) S.ing[o.id].lots.push({ qty: o.grams, exp: S.day + (SHELF_DAYS[o.id] || 10), buy: o.price });
  if (S.pendingOrders.length) toast('Delivery arrived');
  S.pendingOrders = [];
}
