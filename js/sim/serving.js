/* Sweet Tycoon — serving walk-in customers and the reputation it earns. */
import { S } from '../state.js';
import { clamp, money0 } from '../utils.js';
import { notify } from '../dom.js';
import { Audio } from '../audio.js';
import { addBubble, addFloat, coinPop } from './effects.js';
import { demandMult, priceOf } from './pricing.js';

export function bestMatch(c) {
  const candidates = [];
  for (const r of S.recipes) {
    const st = S.stock[r.id];
    if (!st || st.qty <= 0) continue;
    if (!S.caseSlots.includes(r.id)) continue;
    const overlap = r.tags.filter((t) => c.craving.includes(t)).length;
    const dm = demandMult(r);
    const tierFit = r.tier >= c.tier ? (r.tier - c.tier) * 2 : -(c.tier - r.tier) * 6;
    const score = overlap * 14 + tierFit + r.appeal * 8 + dm * 8 - (priceOf(r) / (r.bv || 1) - 1) * 6;
    candidates.push({ r, score, overlap, dm, tierFit });
  }
  candidates.sort((a, b) => b.score - a.score);
  return candidates[0] || null;
}
/* reputation follows a smoothed average of customer satisfaction */
export function repUpdate(sat) {
  S.satAvg = (S.satAvg === undefined ? 50 : S.satAvg) * 0.94 + sat * 0.06;
  const target = 1 + S.satAvg / 25;
  S.rep = clamp(S.rep + (target - S.rep) * 0.07, 1, 5);
}
export function serveCustomer(c) {
  if (c.state !== 'queue') return;
  c.state = 'served'; c.served = true;
  const match = bestMatch(c);
  let sat = 68, revenue = 0;
  if (!match) {
    sat = 34; S.stats.angry++; S.stats.dayAngry++;
    c.mood = 'anger';
    addBubble('anger', c.x, c.floorY - 58);
    addFloat('NO STOCK', '#ff7a6b', c.x, c.floorY - 78);
    if ((S.noStockNotice || 0) <= 0) { notify('Nothing on display — craft stock and fill your case'); S.noStockNotice = 30; }
    Audio.angry();
    S.lastEventText = 'Customer left — nothing matched their craving.';
  } else {
    const r = match.r, st = S.stock[r.id];
    const unit = priceOf(r);
    const qty = Math.min(c.qty, st.qty);
    const total = unit * qty;
    const over = total - c.budget;
    const effTier = r.tier + (st.bonusTier || 0);
    sat += match.overlap * 8 + (effTier - 1) * 6 + (r.appeal - 0.5) * 10;
    if (match.overlap === 0) sat -= 26;                       // not what they craved
    if (effTier < c.tier) sat -= (c.tier - effTier) * 9;       // below their quality bar
    sat += (c.patience / c.maxPatience) * 22 - 14;
    sat += (S.hygiene - 50) / 6;
    if (over > 0) sat -= Math.min(45, (over / Math.max(1, c.budget)) * 60);
    else sat += Math.min(12, (-over / Math.max(1, c.budget)) * 25);
    if (st.fresh < 55) sat -= 12;
    if (match.dm < 0.7) sat -= (0.7 - match.dm) * 22;   // unpopular / overpriced item
    sat = clamp(sat, 0, 100);
    if (sat < 32) {
      // refuses / complains
      S.stats.angry++; S.stats.dayAngry++;
      c.mood = 'anger';
      addBubble('anger', c.x, c.floorY - 58);
      addFloat('TOO DEAR', '#ff7a6b', c.x, c.floorY - 78);
      Audio.angry();
      S.lastEventText = 'Customer balked at the price.';
    } else {
      st.qty -= qty;
      revenue = total;
      S.cash += revenue;
      S.stats.rev += revenue; S.stats.dayRev += revenue;
      S.stats.served++; S.stats.dayServed++;
      if (sat > 80) { const tip = revenue * 0.12; S.cash += tip; S.stats.tips += tip; S.stats.rev += tip; S.stats.dayRev += tip; revenue += tip; }
      for (const a of S.adverts) { S.stats.adRev[a.type] = (S.stats.adRev[a.type] || 0) + revenue; }
      c.mood = sat > 70 ? 'heart' : 'star';
      addFloat('+' + money0(revenue), '#ffd45e', c.x, c.floorY - 78);
      if (sat > 70) addBubble('heart', c.x, c.floorY - 58);
      Audio.cash();
      coinPop(c.x, c.floorY - 50);
    }
  }
  S.stats.satSum += sat; S.stats.satCount++;
  S.stats.daySat += sat; S.stats.daySatN++;
  S.stats.waitAcc = (S.stats.waitAcc || 0) + c.wait; S.stats.waitN = (S.stats.waitN || 0) + 1;
  S.stats.matchAcc = (S.stats.matchAcc || 0) + (match ? match.overlap : 0); S.stats.matchN = (S.stats.matchN || 0) + 1;
  repUpdate(sat);
  S.hygiene = clamp(S.hygiene - 0.12, 0, 100);
  c.leaveTo = -60;
  S.lastEventText = (S.lastEventText || '') + (S.lastEventText ? ' ' : '') + 'Customer: ' + Math.round(sat) + '% satisfaction.';
}
