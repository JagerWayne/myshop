/* Sweet Tycoon — pricing: shelf price, customer tolerance and demand elasticity. */
import { ADVERTS } from '../data/customers.js';
import { S } from '../state.js';
import { weatherBoost } from './demand.js';

export function priceOf(r) { return Math.round((r.bv * (S.prices[r.id] || 1)) * 100) / 100; }
export function tolerance(r) {
  let tol = 0.55 + (S.rep / 5) * 0.75;
  if (S.event && S.event.id === 'pricewar') tol -= 0.12;
  if (r && S.trend && r.tags.includes(S.trend)) tol += 0.2;   // trending flavours command a premium
  return tol;
}
export function elasticity(r) {
  const p = priceOf(r), ratio = p / (r.bv || 1);
  const tol = tolerance(r);
  if (ratio <= 1) return { pct: Math.round((1 - ratio) * 70), label: 'Cheap', cls: 'g', demand: 1 + (1 - ratio) * 0.5 };
  if (ratio <= tol) return { pct: Math.round((ratio - 1) * 60), label: 'Fair', cls: '', demand: 1 - (ratio - 1) * 0.35 };
  return { pct: Math.round((ratio - tol) * 120), label: 'Premium', cls: 'r', demand: Math.max(0.15, 1 - (ratio - tol) * 1.6) };
}
export function demandMult(r) {
  let m = 1;
  for (const t of r.tags) m *= 1 + weatherBoost(t);
  if (S.trend && r.tags.includes(S.trend)) m *= 1.35;
  for (const a of S.adverts) {
    if (a.tag && r.tags.includes(a.tag)) m *= 1 + ADVERTS[a.type].tagBoost;
  }
  m *= elasticity(r).demand;
  if (S.event && S.event.id === 'pricewar') m *= 0.85;
  return m;
}
