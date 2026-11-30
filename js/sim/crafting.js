/* Sweet Tycoon — crafting: ingredient costs, the queue and the finished batch. */
import { ING } from '../data/ingredients.js';
import { CASE_CAP, CLOSE_MIN, PHASE_HOME, PHASE_SHOP } from '../config.js';
import { S, ingQty } from '../state.js';
import { clamp, clockStr, uid } from '../utils.js';
import { stageH, stageW, toast } from '../dom.js';
import { Audio } from '../audio.js';
import { planTrays, recipeIngs, techStat } from '../recipes.js';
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
/* game minutes ONE TRAY takes (the same for 1 item or a full tray): stand mixer -25% per level, assistant baker -10% per level; rush halves it */
export function bakeTotal(r, rush) {
  return Math.max(1, r.prepTime * (rush ? 0.5 : 1) / (1 + S.upgrades.mixer * 0.25) / (1 + S.staff.baker * 0.1));
}
/* clock minute at which the LAST of `trays` new trays would finish, behind everything already queued */
export function finishAt(total, trays) {
  const free = new Array(jobSlots()).fill(0);
  for (const j of S.queue) {
    const i = free.indexOf(Math.min(...free));
    free[i] += j.state === 'running' ? Math.max(0, j.total - j.prog) : j.total;
  }
  let end = 0;
  for (let t = 0; t < (trays || 1); t++) {
    const i = free.indexOf(Math.min(...free));
    free[i] += total; end = Math.max(end, free[i]);
  }
  return S.clock + end;
}
const LATEST = CLOSE_MIN - 0.5;                    // half a minute of margin so a tray never ends exactly at closing
export function finishOf(r, qty, rush) { return finishAt(bakeTotal(r, rush), planTrays(r, qty).length); }
export function tooLate(r, qty, rush) { return finishOf(r, qty, rush) > LATEST; }
/* bake qty units: one job per tray (5 on a 4-tray oven = a tray of 4, then a tray of 1) */
/* `speedBonus` (0..0.1, earned in the cooking mini-game) shaves that share off the bake time of the new trays; omitted = unchanged */
export function queueCraft(r, qty, rush, speedBonus) {
  if (!haveIngredients(r, qty)) { toast('Missing ingredients'); Audio.bad(); return false; }
  const fin = finishOf(r, qty, rush);
  if (fin > LATEST) { toast('Too late: the last tray would finish at ' + clockStr(fin) + ' (kitchen closes ' + clockStr(CLOSE_MIN) + ')'); Audio.bad(); return false; }
  const cost = craftCost(r, qty);
  if (S.cash < cost) { toast('Not enough cash for materials'); Audio.bad(); return false; }
  S.cash -= cost; S.stats.cost += cost; S.stats.dayCost += cost;
  consumeIngredients(r, qty);
  const trays = planTrays(r, qty), total = bakeTotal(r, rush) * (1 - clamp(speedBonus || 0, 0, 0.1));
  trays.forEach((n, i) => S.queue.push({ id: uid('j'), rid: r.id, qty: n, rush: !!rush, prog: 0, total, state: 'queued', tn: i + 1, tt: trays.length }));
  Audio.pour(); Audio.door();
  return true;
}
/* change the priority of a waiting tray: 'up', 'down' or 'top' (do next). A tray already in the oven cannot move. */
export function moveJob(id, dir) {
  const q = S.queue, i = q.findIndex((j) => j.id === id);
  if (i < 0 || q[i].state !== 'queued') return false;
  const waiting = q.map((j, k) => (j.state === 'queued' ? k : -1)).filter((k) => k >= 0), pos = waiting.indexOf(i);
  if (dir === 'top') { if (pos === 0) return false; const [job] = q.splice(i, 1); q.splice(waiting[0], 0, job); return true; }
  const t = dir === 'up' ? waiting[pos - 1] : waiting[pos + 1];
  if (t === undefined) return false;
  [q[i], q[t]] = [q[t], q[i]];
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
export function jobSlots() { return S.phase === PHASE_HOME ? 1 : 1 + (S.upgrades.ovens || 0); }   // ovens: one at home, up to four in the shop
