/* Sweet Tycoon — the day cycle: closing time, spoilage, rent and the daily summary. */
import { OPEN_MIN, PHASE_SHOP, SHOP_RENT } from '../config.js';
import { EVENTS, WEATHER, WEATHER_IDS } from '../data/world.js';
import { ING_IDS } from '../data/ingredients.js';
import { S, ingLotsFresh } from '../state.js';
import { clamp, money0, pick } from '../utils.js';
import { toast } from '../dom.js';
import { Audio } from '../audio.js';
import { craftCost } from './crafting.js';
import { deliverPending, refreshMarket } from './market.js';
import { generateOffer, isUnlockTask } from './shop.js';
import { priceOf } from './pricing.js';
import { saveGame } from '../storage.js';
import { showDaySummary } from '../ui/modals.js';

/* ---------------- WEATHER / EVENTS ---------------- */
export function newDayWeather() {
  const w = pick(WEATHER_IDS);
  S.weather = w;
  const boostKeys = Object.keys(WEATHER[w].boost);
  S.trend = boostKeys.length ? pick(boostKeys) : '';
  const e = Math.random() < 0.45 ? pick(EVENTS) : null;
  S.event = e ? { id: e.id, n: e.n, d: e.d, kind: e.kind } : null;
  if (e && e.id === 'festival') { S.weather = 'festival'; S.trend = 'Fun'; }
}

export function dayWages() { return S.staff.cashier * 15 + S.staff.baker * 18 + S.staff.cleaner * 12; }
export function endDay() {
  const st = S.stats;
  const wages = dayWages();
  S.cash -= wages; st.wages += wages; st.dayWages += wages;
  // shop rent starts only after the retail shop is opened
  const rent = (S.phase === PHASE_SHOP && S.shopOpen) ? (S.rentPerDay || SHOP_RENT) : 0;
  if (rent) { S.cash -= rent; st.rent += rent; st.dayRent += rent; }
  // the kitchen closes at CLOSE_MIN: a batch still in the oven (only possible in an old save) does not carry over to 8 am
  if (S.queue.length) {
    let lost = 0;
    for (const j of S.queue) { const r = S.recipes.find((x) => x.id === j.rid); if (r) lost += craftCost(r, j.qty) * 0.8; }
    st.waste += lost; st.dayWaste += lost;
    toast(S.queue.length + ' unfinished batch' + (S.queue.length === 1 ? '' : 'es') + ' thrown away at closing time');
    S.queue = [];
  }
  // overnight spoilage of ingredients
  let spoiledIng = 0;
  for (const id of ING_IDS) {
    const lots = S.ing[id].lots.filter((l) => l.qty > 0);
    const keep = [];
    for (const l of lots) {
      if (l.exp <= S.day) { spoiledIng += (l.qty / 1000) * (l.buy || 0); }
      else keep.push(l);
    }
    S.ing[id].lots = keep;
  }
  st.waste += spoiledIng; st.dayWaste += spoiledIng;
  // finished goods: lose freshness overnight, discount bin
  let discountRevenue = 0, wasteGoods = 0;
  for (const rid of Object.keys(S.stock)) {
    const s = S.stock[rid];
    s.fresh -= 25;
    if (s.fresh <= 0) { wasteGoods += craftCost(S.recipes.find((r) => r.id === rid) || { cost: 0 }, s.qty); s.qty = 0; }
    else if (s.fresh <= 25 && s.qty > 0) {
      const r = S.recipes.find((x) => x.id === rid);
      if (r) {
        const sold = Math.floor(s.qty * 0.5);
        const rev = sold * priceOf(r) * 0.6;
        discountRevenue += rev; s.qty -= sold;
      }
    }
  }
  if (discountRevenue) { S.cash += discountRevenue; st.rev += discountRevenue; st.dayRev += discountRevenue; }
  st.waste += wasteGoods; st.dayWaste += wasteGoods;

  // contracts deadline: paid catering contracts cost reputation; recipe-unlock challenges just expire (no rep, cash or satisfaction loss)
  const overdue = S.contracts.filter((c) => c.due < S.day);
  const missed = overdue.filter((c) => !isUnlockTask(c));
  const expiredUnlock = overdue.filter(isUnlockTask);
  for (const m of missed) S.rep = clamp(S.rep - 0.3, 1, 5);
  if (missed.length) S.contracts = S.contracts.filter((c) => !missed.includes(c));   // a missed contract costs reputation once, then is gone
  let unlockExpired = expiredUnlock.length;
  if (expiredUnlock.length) S.contracts = S.contracts.filter((c) => !isUnlockTask(c) || c.due >= S.day);
  unlockExpired += S.offers.filter(isUnlockTask).length;           // an unlock offer nobody took is cleared with the other offers below

  st.days.push({
    day: S.day, rev: st.dayRev, cost: st.dayCost + st.dayWages + st.dayAd,
    waste: st.dayWaste, served: st.dayServed, angry: st.dayAngry,
    sat: st.daySatN ? Math.round(st.daySat / st.daySatN) : 0, discount: discountRevenue,
  });
  const summary = {
    day: S.day, rev: st.dayRev, cost: st.dayCost, wages: st.dayWages, ad: st.dayAd, rent,
    waste: st.dayWaste, net: st.dayRev - st.dayCost - st.dayWages - st.dayAd - rent, served: st.dayServed,
    angry: st.dayAngry, sat: st.daySatN ? Math.round(st.daySat / st.daySatN) : 0,
    discount: discountRevenue, missed: missed.length, calls: st.callsDone, phase: S.phase,
  };

  // rollover
  S.day++;
  S.clock = OPEN_MIN;
  st.dayRev = 0; st.dayCost = 0; st.dayWages = 0; st.dayAd = 0; st.dayRent = 0; st.dayWaste = 0; st.dayServed = 0; st.dayAngry = 0; st.daySat = 0; st.daySatN = 0;
  st.callsDone = 0;
  S.offers = [];
  if (S.phase === PHASE_SHOP && S.shopOpen) {
    S.hygiene = clamp(S.hygiene - 8 + S.staff.cleaner * 12 + S.upgrades.decor * 3, 10, 100);
  }
  S.adverts = S.adverts.filter((a) => { a.daysLeft--; return a.daysLeft > 0; });
  if (S.supplier) { S.supplier.daysLeft--; if (S.supplier.daysLeft <= 0) S.supplier = null; }
  // overdue phone calls lapse quietly — no rush, no penalty, they call back
  const lapsed = (S.phoneOrders || []).filter((o) => o.due < S.day);
  if (lapsed.length) {
    S.phoneOrders = (S.phoneOrders || []).filter((o) => o.due >= S.day);
    unlockExpired += lapsed.filter(isUnlockTask).length;
    const normal = lapsed.filter((o) => !isUnlockTask(o)).length;
    if (normal) toast(normal + ' order' + (normal > 1 ? 's' : '') + ' lapsed — no rush, they will call back');
  }
  if (unlockExpired) toast('Recipe challenge expired — try again next time!');
  deliverPending();
  refreshMarket(false);
  newDayWeather();
  generateOffer();
  if (S.phase === PHASE_SHOP && S.shopOpen) {
    if (S.event && S.event.id === 'inspector') runInspector();
    if (S.event && S.event.id === 'critic') runCritic();
  }
  showDaySummary(summary, missed);
  saveGame();
}
export function runInspector() {
  if (S.hygiene >= 60 && ingLotsFresh()) { toast('Health Inspector: PASSED'); Audio.good(); S.rep = clamp(S.rep + 0.15, 1, 5); }
  else { const fine = Math.min(S.cash * 0.25, 60); S.cash -= fine; S.stats.cost += fine; S.stats.dayCost += fine; toast('Health Inspector: FINE ' + money0(fine)); Audio.bad(); S.rep = clamp(S.rep - 0.2, 1, 5); }
}
export function runCritic() {
  const stocked = S.recipes.filter((r) => S.stock[r.id] && S.stock[r.id].qty > 0);
  if (!stocked.length) { toast('Critic found nothing to review'); return; }
  stocked.sort((a, b) => b.tier - a.tier);
  const best = stocked[0];
  const score = Math.round(best.tier * 20 + best.appeal * 40 + S.hygiene * 0.2);
  toast('Critic: ' + best.name + ' scored ' + score + '/100');
  if (score >= 70) { S.rep = clamp(S.rep + 0.35, 1, 5); S.cash += 40; S.stats.rev += 40; S.stats.dayRev += 40; }
  else { S.rep = clamp(S.rep - 0.15, 1, 5); }
}
