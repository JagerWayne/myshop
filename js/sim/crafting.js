/* Sweet Tycoon — crafting: ingredient costs, the queue and the finished batch. */
import { ING, GRAMS } from '../data/ingredients.js';
import { CASE_CAP, PHASE_SHOP } from '../config.js';
import { S, ingQty } from '../state.js';
import { clamp, uid } from '../utils.js';
import { stageH, stageW, toast } from '../dom.js';
import { Audio } from '../audio.js';
import { techStat } from '../recipes.js';
import { addFloat } from './effects.js';

export function craftCost(r, qty) {
  let c = 0;
  for (const id of [r.base, ...r.flavors, r.coat]) if (ING[id]) c += (GRAMS[id] || 10) * ING[id].c / 1000 * qty;
  return Math.round(c * 1000) / 1000;
}
export function haveIngredients(r, qty) {
  for (const id of [r.base, ...r.flavors, r.coat]) {
    if (!ING[id]) continue;
    const need = (GRAMS[id] || 10) * qty;
    if (ingQty(id) < need) return false;
  }
  return true;
}
export function consumeIngredients(r, qty) {
  for (const id of [r.base, ...r.flavors, r.coat]) {
    if (!ING[id]) continue;
    let need = (GRAMS[id] || 10) * qty;
    for (const lot of S.ing[id].lots) {
      if (need <= 0) break;
      const take = Math.min(lot.qty, need);
      lot.qty -= take; need -= take;
    }
    S.ing[id].lots = S.ing[id].lots.filter((l) => l.qty > 0);
  }
}
export function queueCraft(r, qty, rush) {
  if (!haveIngredients(r, qty)) { toast('Missing ingredients'); Audio.bad(); return false; }
  const cost = craftCost(r, qty);
  if (S.cash < cost) { toast('Not enough cash for materials'); Audio.bad(); return false; }
  S.cash -= cost; S.stats.cost += cost; S.stats.dayCost += cost;
  consumeIngredients(r, qty);
  const mixerBoost = 1 + S.upgrades.mixer * 0.25;
  const total = Math.max(1, r.prepTime * qty * (rush ? 0.5 : 1) / mixerBoost);
  S.queue.push({ id: uid('j'), rid: r.id, qty, rush: !!rush, prog: 0, total, state: 'queued' });
  Audio.pour();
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
  Audio.timer();
  addFloat('+' + job.qty + ' ' + r.name, '#6ee7a0', stageW() * 0.5, stageH() * 0.45, 220, 30);
}
export function jobSlots() { return 2 + S.staff.baker; }
