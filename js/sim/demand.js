/* Sweet Tycoon — demand: foot traffic, cravings and the customer spawner. */
import { ARCH, ARCH_IDS, ADVERTS } from '../data/customers.js';
import { WEATHER } from '../data/world.js';
import { PHASE_SHOP, SPAWN_CAP } from '../config.js';
import { S } from '../state.js';
import { rnd, uid } from '../utils.js';
import { stageW } from '../dom.js';

export function advertVolMult(arch) {
  let m = 1, tagBoost = 0;
  for (const a of S.adverts) {
    const A = ADVERTS[a.type];
    if (!A) continue;
    if (!A.target || A.target.includes(arch)) m *= A.vol;
    if (a.tag) tagBoost = Math.max(tagBoost, A.tagBoost);
  }
  return { m, tagBoost };
}
export function weatherBoost(tag) { return (WEATHER[S.weather] && WEATHER[S.weather].boost[tag]) || 0; }
export function isRushHour() { return (S.clock >= 12 * 60 && S.clock < 14 * 60) || (S.clock >= 15 * 60 + 30 && S.clock < 17 * 60); }
export function spawnRatePerMin() {
  // walk-in foot traffic only exists once the retail shop is open
  if (S.phase !== PHASE_SHOP || !S.shopOpen) return 0;
  let base = 0.04;                                  // customers per game-minute baseline
  base *= 0.42 + S.rep * 0.42;                      // reputation
  const a = advertVolMult('kids');
  base *= a.m;
  if (isRushHour()) base *= 1.9;
  if (WEATHER[S.weather]) base *= WEATHER[S.weather].mult;
  if (S.event && S.event.id === 'festival') base *= 1.6;
  if (S.event && S.event.id === 'pricewar') base *= 1.35;
  if (S.adverts.some((x) => x.type === 'influencer')) base *= 1.25;
  return base;
}
export function pickCraving(arch) {
  const A = ARCH[arch];
  const tags = [];
  const n = 1 + (Math.random() < 0.45 ? 1 : 0);
  for (let i = 0; i < n; i++) {
    const t = A.tags[(Math.random() * A.tags.length) | 0];
    if (!tags.includes(t)) tags.push(t);
  }
  if (S.trend && Math.random() < 0.45 && !tags.includes(S.trend)) tags.push(S.trend);
  return tags;
}
export function spawnCustomer() {
  if (S.customers.length >= SPAWN_CAP) return;
  const { m: volMult } = advertVolMult('foodie');
  // weighted archetype pick (foodie boost ignored here, kept for clarity)
  const weights = ARCH_IDS.map((k) => ARCH[k].vol * (k === 'foodie' && volMult > 1 ? volMult : 1));
  const total = weights.reduce((a, b) => a + b, 0);
  let r = Math.random() * total, arch = ARCH_IDS[0];
  for (let i = 0; i < ARCH_IDS.length; i++) { r -= weights[i]; if (r <= 0) { arch = ARCH_IDS[i]; break; } }
  const A = ARCH[arch];
  let tier = A.tier;
  if (S.adverts.some((a) => a.type === 'influencer')) tier = Math.max(tier, 4);
  const craving = pickCraving(arch);
  const qty = arch === 'gift' ? 2 + ((Math.random() * 4) | 0) : 1;
  const c = {
    id: uid('c'), arch, x: stageW() + 50, targetX: 0, state: 'entering',
    craving, budget: Math.round(rnd(A.budget[0], A.budget[1]) * (arch === 'gift' ? qty : 1) * 100) / 100,
    qty, tier, maxPatience: A.patience * rnd(0.8, 1.2), patience: 0, wait: 0, served: false, anim: rnd(0, 6),
  };
  c.patience = c.maxPatience;
  S.stats.demo[arch] = (S.stats.demo[arch] || 0) + 1;
  S.customers.push(c);
}
