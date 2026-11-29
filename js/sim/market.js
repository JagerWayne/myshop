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
export function wholesalePrice(id) { return S.market[id].price * 0.88; }
export function retailPrice(id) { return S.market[id].price * 1.2; }
export function supplierMult() { return S.supplier && S.supplier.daysLeft > 0 ? 0.85 : 1; }

/* purchases are made in 1 kg packs (1000 g); ingredient stock is tracked in grams */
export function buyNow(id, packs) {
  packs = packs || 1;
  const cost = retailPrice(id) * packs;
  if (S.cash < cost) { toast('Not enough cash'); Audio.bad(); return false; }
  S.cash -= cost; S.stats.cost += cost; S.stats.dayCost += cost;
  S.ing[id].lots.push({ qty: packs * 1000, exp: S.day + (SHELF_DAYS[id] || 10), buy: retailPrice(id) });
  Audio.pour();
  return true;
}
export function buyWholesale(id, packs) {
  packs = packs || 20;
  const disc = packs >= 20 ? 0.82 : packs >= 10 ? 0.88 : 0.94;
  const price = S.market[id].price * disc * supplierMult();
  const cost = price * packs;
  if (S.cash < cost) { toast('Not enough cash'); Audio.bad(); return false; }
  S.cash -= cost; S.stats.cost += cost; S.stats.dayCost += cost;
  S.pendingOrders = S.pendingOrders || [];
  S.pendingOrders.push({ id, grams: packs * 1000, price });
  toast('Order placed — arrives tomorrow');
  Audio.click();
  return true;
}
export function deliverPending() {
  S.pendingOrders = S.pendingOrders || [];
  for (const o of S.pendingOrders) S.ing[o.id].lots.push({ qty: o.grams, exp: S.day + (SHELF_DAYS[o.id] || 10), buy: o.price });
  if (S.pendingOrders.length) toast('Wholesale delivery arrived');
  S.pendingOrders = [];
}
