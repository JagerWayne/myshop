/* Sweet Tycoon — the retail shop phase: lease, special offers and catering contracts. */
import { PHASE_SHOP, SHOP_LEASE, SHOP_RENT } from '../config.js';
import { S } from '../state.js';
import { clamp, money0, uid } from '../utils.js';
import { toast } from '../dom.js';
import { Audio } from '../audio.js';

export function openRetailShop() {
  if (S.phase === PHASE_SHOP && S.shopOpen) return false;
  if (S.cash < SHOP_LEASE) {
    toast('Lease needs ' + money0(SHOP_LEASE) + ' — bake orders to raise it');
    Audio.bad();
    return false;
  }
  S.cash -= SHOP_LEASE;
  S.stats.cost += SHOP_LEASE; S.stats.dayCost += SHOP_LEASE;
  S.phase = PHASE_SHOP;
  S.shopOpen = true;
  S.leasePaid = true;
  S.rentPerDay = SHOP_RENT;
  Audio.good();
  return true;
}

/* A recipe-unlock task (an order, offer or contract with `unlock: true` or `kind: 'unlock'`) is a challenge, not a commercial deal:
   when it expires it is simply removed, with no reputation, cash or satisfaction cost (see endDay). Paid catering contracts keep their deadline penalty. */
export function isUnlockTask(o) { return !!(o && (o.unlock || o.kind === 'unlock')); }

/* ---------------- CONTRACTS ---------------- */
export function generateOffer() {
  const names = ['Matcha Truffle Box', 'Espresso Assortment', 'Yuzu Celebration Pack', 'Hazelnut Gift Hamper', 'Seasonal Mixed Box', 'Catering Sweet Tray'];
  const r = S.recipes[(Math.random() * S.recipes.length) | 0];
  if (!r) return;
  const tier = clamp(1 + ((Math.random() * 3) | 0), 1, 5);
  const qty = 4 + ((Math.random() * 7) | 0);
  const due = S.day + 2 + ((Math.random() * 3) | 0);
  const unit = Math.max(r.bv, 1);
  S.offers.push({
    id: uid('o'), title: names[(Math.random() * names.length) | 0],
    qty, tier, tag: r.tags[0] || 'Sweet', due,
    pay: Math.round(unit * qty * 2.5 * 100) / 100, need: r.tags[0],
  });
  try { window.dispatchEvent(new Event('orders-changed')); } catch (e) {}   // the UI redraws the order lists
}
/* contracts are tag asks ("4x 2-star Sweet"); stock is handed out in list order so one batch never fills two contracts */
export function contractAllocation() {
  const used = {}, out = {};
  for (const o of S.contracts) {
    out[o.id] = null;
    for (const r of S.recipes) {
      if (r.tier < o.tier || !r.tags.includes(o.tag)) continue;
      const have = ((S.stock[r.id] && S.stock[r.id].qty) || 0) + ((S.pantry || {})[r.id] || 0) - (used[r.id] || 0);
      if (have >= o.qty) { out[o.id] = r; used[r.id] = (used[r.id] || 0) + o.qty; break; }
    }
  }
  return out;
}
export function canDeliver(o) {
  const a = contractAllocation();
  if (a[o.id] !== undefined) return a[o.id];
  for (const r of S.recipes) {             // an offer that is not accepted yet
    if (r.tier < o.tier || !r.tags.includes(o.tag)) continue;
    const st = S.stock[r.id];
    if (st && st.qty + ((S.pantry || {})[r.id] || 0) >= o.qty) return r;
  }
  return null;
}
export function deliverContract(o) {
  const r = canDeliver(o);
  if (!r) { toast('Not enough stock'); Audio.bad(); return false; }
  const need = o.qty;
  const fromCase = Math.min(S.stock[r.id].qty, need);
  S.stock[r.id].qty -= fromCase;
  const fromPantry = need - fromCase;
  if (fromPantry > 0 && S.pantry && S.pantry[r.id]) {
    S.pantry[r.id] -= fromPantry;
    if (S.pantry[r.id] <= 0) delete S.pantry[r.id];
  }
  S.cash += o.pay; S.stats.rev += o.pay; S.stats.dayRev += o.pay;
  S.contracts = S.contracts.filter((x) => x.id !== o.id);
  S.rep = clamp(S.rep + 0.25, 1, 5);
  toast('Contract fulfilled: +' + money0(o.pay));
  Audio.good();
  return true;
}
