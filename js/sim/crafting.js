/* Sweet Tycoon — crafting: ingredient costs, the queue and the finished batch. */
import { ING } from '../data/ingredients.js';
import { CASE_CAP, CLOSE_MIN, PHASE_HOME, PHASE_SHOP } from '../config.js';
import { S, ingQty } from '../state.js';
import { clamp, clockStr, uid } from '../utils.js';
import { stageH, stageW, toast } from '../dom.js';
import { Audio } from '../audio.js';
import { recipeIngs, techStat } from '../recipes.js';
import { OVEN, addFloat, ringWave, sparkBurst } from './effects.js';

export function craftCost(r, qty) {
  let c = 0;
  const per = recipeIngs(r);
  for (const id in per) c += per[id] * ING[id].c / 1000 * qty;
  return Math.round(c * 1000) / 1000;
}
/* what is short for `qty` units, after stock and what is already on the shopping list: [{ id, g }] */
export function missingIngredients(r, qty) {
  const out = [], per = recipeIngs(r), listed = {};
  for (const e of (S.shopList || [])) listed[e.id] = e.g;
  for (const id in per) {
    const short = per[id] * qty - ingQty(id) - (listed[id] || 0);
    if (short > 0.001) out.push({ id, g: Math.ceil(short * 100) / 100 });
  }
  return out;
}
export function haveIngredients(r, qty) {
  const per = recipeIngs(r);
  for (const id in per) if (ingQty(id) < per[id] * qty) return false;
  return true;
}
export function consumeIngredients(r, qty) {
  const per = recipeIngs(r);
  for (const id in per) {
    let need = per[id] * qty;
    for (const lot of S.ing[id].lots) {
      if (need <= 0) break;
      const take = Math.min(lot.qty, need);
      lot.qty -= take; need -= take;
    }
    S.ing[id].lots = S.ing[id].lots.filter((l) => l.qty > 0);
  }
}
/* game minutes a batch takes (stand mixer included); rush halves it */
export function bakeTotal(r, qty, rush) {
  return Math.max(1, r.prepTime * qty * (rush ? 0.5 : 1) / (1 + S.upgrades.mixer * 0.25));
}
/* clock minute at which a new batch of `total` minutes would finish, behind everything already in the queue */
export function finishAt(total) {
  const free = new Array(jobSlots()).fill(0);
  for (const j of S.queue) {
    const i = free.indexOf(Math.min(...free));
    free[i] += j.state === 'running' ? Math.max(0, j.total - j.prog) : j.total;
  }
  return S.clock + Math.min(...free) + total;
}
const LATEST = CLOSE_MIN - 0.5;                    // half a minute of margin so a batch never ends exactly at closing
export function tooLate(r, qty, rush) { return finishAt(bakeTotal(r, qty, rush)) > LATEST; }
export function queueCraft(r, qty, rush) {
  if (!haveIngredients(r, qty)) { toast('Missing ingredients'); Audio.bad(); return false; }
  const fin = finishAt(bakeTotal(r, qty, rush));
  if (fin > LATEST) { toast('Too late: it would finish at ' + clockStr(fin) + ' (kitchen closes ' + clockStr(CLOSE_MIN) + ')'); Audio.bad(); return false; }
  const cost = craftCost(r, qty);
  if (S.cash < cost) { toast('Not enough cash for materials'); Audio.bad(); return false; }
  S.cash -= cost; S.stats.cost += cost; S.stats.dayCost += cost;
  consumeIngredients(r, qty);
  const total = bakeTotal(r, qty, rush);
  S.queue.push({ id: uid('j'), rid: r.id, qty, rush: !!rush, prog: 0, total, state: 'queued' });
  Audio.pour(); Audio.door();
  return true;
}
export function finishJob(job) {
  const r = S.recipes.find((x) => x.id === job.rid);
  if (!r) return;
  const ts = techStat(r);
  const rushRisk = job.rush ? ts.risk * 2.2 + 0.06 : ts.risk * 0.35;
  if (Math.random() < rushRisk) {
    S.stats.waste += craftCost(r, job.qty) * 0.8; S.stats.dayWaste += craftCost(r, job.qty) * 0.8;
    toast('BURNED BATCH! ' + r.name);
    Audio.bad();
    S.rep = clamp(S.rep - 0.05, 1, 5);
    return;
  }
  const st = S.stock[r.id] || (S.stock[r.id] = { qty: 0, fresh: 100, tier: r.tier });
  st.qty += job.qty;
  st.tier = Math.max(st.tier || 0, r.tier);
  st.bonusTier = Math.max(st.bonusTier || 0, S.staff.baker >= 2 ? 1 : 0);
  st.fresh = 100;
  // anything beyond the case capacity goes to the pantry (contracts only)
  if (st.qty > CASE_CAP && S.phase === PHASE_SHOP && S.shopOpen) {
    const overflow = st.qty - CASE_CAP;
    st.qty = CASE_CAP;
    S.pantry = S.pantry || {};
    S.pantry[r.id] = (S.pantry[r.id] || 0) + overflow;
  }
  // freshly baked goods go straight on display if a slot is free
  const freeSlot = S.caseSlots.findIndex((x) => !x);
  if (freeSlot >= 0 && !S.caseSlots.includes(r.id)) S.caseSlots[freeSlot] = r.id;
  S.xp += 4 + r.tier;
  while (S.xp >= 40) { S.xp -= 40; S.skill = Math.min(6, S.skill + 1); toast('Skill up! Level ' + S.skill); }
  Audio.ding();
  if (OVEN.w) { sparkBurst(OVEN.x, OVEN.y - OVEN.h * 0.1, 14); ringWave(OVEN.x, OVEN.y - OVEN.h * 0.1); }
  try { window.dispatchEvent(new Event('orders-changed')); } catch (e) {}   // the UI redraws the order lists
  addFloat('+' + job.qty + ' ' + r.name, '#6ee7a0', stageW() * 0.5, stageH() * 0.45, 220, 30);
}
export function jobSlots() { return S.phase === PHASE_HOME ? 1 : 2 + S.staff.baker; }   // one home oven: batches bake one after the other
