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
/* Pack sizes: the smaller the pack, the more each gram costs. The market price is the 1 kg pack price per kg. */
export const PORTIONS = [
  { g: 5,    m: 2.50 },   // tiny packs: only for costly ingredients (see portionsOf)
  { g: 10,   m: 2.20 },
  { g: 25,   m: 1.90 },
  { g: 100,  m: 1.60 },
  { g: 500,  m: 1.15 },
  { g: 1000, m: 1.00 },
  { g: 5000, m: 0.80 },
];
export const SMALL_PACK_FROM = 25;                 // EUR/kg: dearer than this also sells 5 g, 10 g and 25 g packs
export function portionsOf(id) {
  return PORTIONS.filter((p) => (!ING[id].max || p.g <= ING[id].max) && (p.g >= 100 || ING[id].c >= SMALL_PACK_FROM));
}
export function supplierMult() { return S.supplier && S.supplier.daysLeft > 0 ? 0.85 : 1; }
export function portionPrice(id, g) {
  const P = PORTIONS.find((x) => x.g === g);
  return S.market[id].price * P.m * (g / 1000) * supplierMult();
}
/* ingredient stock is tracked in grams; every pack is a separate lot with its own expiry */
export function buyPortion(id, g) {
  if (!portionsOf(id).some((p) => p.g === g)) return false;
  const cost = portionPrice(id, g);
  if (S.cash < cost) { toast('Not enough cash'); Audio.bad(); return false; }
  S.cash -= cost; S.stats.cost += cost; S.stats.dayCost += cost;
  S.ing[id].lots.push({ qty: g, exp: S.day + (SHELF_DAYS[id] || 10), buy: cost / (g / 1000) });
  Audio.pour();
  return true;
}
export function deliverPending() {                 // old saves may still hold a wholesale order
  S.pendingOrders = S.pendingOrders || [];
  for (const o of S.pendingOrders) S.ing[o.id].lots.push({ qty: o.grams, exp: S.day + (SHELF_DAYS[o.id] || 10), buy: o.price });
  if (S.pendingOrders.length) toast('Delivery arrived');
  S.pendingOrders = [];
}
