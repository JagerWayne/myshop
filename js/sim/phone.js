/* Sweet Tycoon — phone orders: the gentle call board of the home kitchen phase. */
import { MAX_CALLS, PHASE_HOME } from '../config.js';
import { S } from '../state.js';
import { clamp, money, money0, uid } from '../utils.js';
import { notify, toast } from '../dom.js';
import { Audio } from '../audio.js';
import { PHONE, coinPop, ringWave } from './effects.js';
import { CAT_NOUN, NAME_B } from '../recipes.js';

/* "In Progress": the player's own marker on an accepted order (phone call or catering contract). Optional on the order object,
   so saves from before it existed read as false and need no migration; it changes no payout, deadline or stock rule. */
export function isInProgress(o) { return !!(o && o.inProgress); }
export function toggleOrderProgress(kind, id) {
  const list = kind === 'contract' ? S.contracts : S.phoneOrders;
  const o = (list || []).find((x) => x.id === id);
  if (!o) return null;
  o.inProgress = !isInProgress(o);
  try { window.dispatchEvent(new Event('orders-changed')); } catch (e) {}   // the UI redraws the order lists
  return o;
}
export function activeCalls() { return (S.phoneOrders || []).filter((o) => !o.done); }
/* The phone board always starts with one friendly call in Phase 1. Every state change
   (new game, loaded save, imported save) goes through here, so the board is never empty. */
export function ensureFirstCall() {
  if (S.phase === PHASE_HOME && !activeCalls().length) generatePhoneOrder();
}
export function phoneTitle(r, qty) {
  const flav = r.flavors.length ? (NAME_B[r.flavors[0]] || '') : '';
  const noun = r.noun || CAT_NOUN[r.category] || 'Sweets';
  return qty + ' ' + (flav ? flav + ' ' : '') + noun;
}
/* gentle call generator: max 3 live calls, no rush, generous deadline */
export function generatePhoneOrder() {
  S.phoneOrders = S.phoneOrders || [];
  if (activeCalls().length >= MAX_CALLS) return false;
  const pool = S.recipes.length ? S.recipes : null;
  if (!pool || !pool.length) return false;
  const r = pool[(Math.random() * pool.length) | 0];
  const qty = 1 + ((Math.random() * 7) | 0);
  // gentle tier curve for Phase 1: mostly 1-2 star asks, occasional 3 star
  const tier = Math.min(r.tier, clamp(1 + ((Math.random() * 2.4) | 0), 1, 3));
  const tag = (r.tags.find((t) => t !== 'Artisan') || r.tags[0] || 'Sweet');
  const pay = Math.round(r.bv * qty * 1.8 * 100) / 100;
  S.phoneOrders.push({
    id: uid('p'), rid: r.id, title: qty + ' × ' + r.name, qty, tier, tag,
    due: S.day + 5, pay, done: false, fresh: true,
  });
  S.stats.callsMade++;
  S.lastCallAt = S.clock;
  Audio.ring();
  if (PHONE.w) ringWave(PHONE.x, PHONE.y - 6, '#7cf0b0');
  try { window.dispatchEvent(new Event('orders-changed')); } catch (e) {}   // the UI redraws the order lists
  notify('📞 New order: ' + qty + ' ' + (r.flavors.length ? (NAME_B[r.flavors[0]] || '') + ' ' : '') + (r.noun || CAT_NOUN[r.category] || 'sweets'));
  return true;
}
/* Which recipe fills which call. Every call asks for ONE recipe (o.rid); stock is handed out in board order, so one
   batch can never satisfy two calls. Calls saved before v1.6 have no recipe and keep the old tag match. */
export function callAllocation() {
  const used = {}, out = {};
  for (const o of activeCalls()) {
    out[o.id] = null;
    const cands = o.rid ? S.recipes.filter((r) => r.id === o.rid) : S.recipes.filter((r) => r.tier >= o.tier && r.tags.includes(o.tag));
    for (const r of cands) {
      const have = ((S.stock[r.id] && S.stock[r.id].qty) || 0) + ((S.pantry || {})[r.id] || 0) - (used[r.id] || 0);
      if (have >= o.qty) { out[o.id] = r; used[r.id] = (used[r.id] || 0) + o.qty; break; }
    }
  }
  return out;
}
export function callMatch(o) { return callAllocation()[o.id] || null; }
export function deliverPhoneOrder(o) {
  const r = callMatch(o);
  if (!r) { toast('Not enough bakes for that order'); Audio.bad(); return false; }
  let need = o.qty;
  const st = S.stock[r.id] || (S.stock[r.id] = { qty: 0, fresh: 100, tier: r.tier });
  const fromCase = Math.min(st.qty, need);
  st.qty -= fromCase;
  need -= fromCase;
  if (need > 0 && S.pantry && S.pantry[r.id]) {
    const take = Math.min(S.pantry[r.id], need);
    S.pantry[r.id] -= take;
    if (S.pantry[r.id] <= 0) delete S.pantry[r.id];
  }
  S.cash += o.pay;
  S.stats.rev += o.pay; S.stats.dayRev += o.pay;
  S.stats.callsDone++;
  S.phoneOrders = S.phoneOrders.filter((x) => x.id !== o.id);
  S.lastEventText = 'Delivered ' + o.title + ' for ' + money(o.pay) + '.';
  toast('Delivered! +' + money0(o.pay));
  try { window.dispatchEvent(new Event('orders-changed')); } catch (e) {}   // the UI redraws the order lists
  Audio.cash();
  if (PHONE.w) coinPop(PHONE.x, PHONE.y - 10);
  return true;
}
