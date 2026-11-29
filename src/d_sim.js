/* ==================================================================
   SIM — market, customers, satisfaction, crafting, day cycle
   ================================================================== */
const FX = [];   // floating particles in shop space

const MARKET_EVENTS = [
  { id: 'cocoa', n: 'Cocoa Shortage',      mult: { cocoa: 1.55, chocolate: 1.2 }, d: 'Cocoa futures spike 55%.' },
  { id: 'berry', n: 'Berry Harvest Surplus', mult: { strawberry: 0.55, yuzu: 0.62 }, d: 'Berries glut the market.' },
  { id: 'sugar', n: 'Sugar Glut',          mult: { sugar: 0.55, powder: 0.6 }, d: 'Sugar floods the warehouses.' },
  { id: 'dairy', n: 'Dairy Shortage',      mult: { butter: 1.5, honey: 1.25 }, d: 'Butter and honey cost more.' },
  { id: 'chili', n: 'Chili Craze',         mult: { chili: 0.55, espresso: 1.2 }, d: 'Chili is cheap and hot.' },
  { id: 'calm',  n: 'Stable Market',       mult: {}, d: 'Prices are steady today.' },
];

function stageW() { return document.getElementById('stage').clientWidth || 360; }
function stageH() { return document.getElementById('stage').clientHeight || 300; }

function addFloat(text, color, x, y, w, h) {
  FX.push({ canvas: textCanvas(text, color, h ? h * 0.62 : 18, w || 96, h || 34), x, y, vy: -34, life: 1.2, max: 1.2, kind: 'text' });
}
function addBubble(kind, x, y) {
  FX.push({ canvas: bubbleCanvas(kind, 30), x, y, vy: -16, life: 1.4, max: 1.4, kind: 'bubble' });
}

/* ---------------- MARKET ---------------- */
function refreshMarket(firstDay) {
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
function wholesalePrice(id) { return S.market[id].price * 0.88; }
function retailPrice(id) { return S.market[id].price * 1.2; }
function supplierMult() { return S.supplier && S.supplier.daysLeft > 0 ? 0.85 : 1; }

/* purchases are made in 1 kg packs (1000 g); ingredient stock is tracked in grams */
function buyNow(id, packs) {
  packs = packs || 1;
  const cost = retailPrice(id) * packs;
  if (S.cash < cost) { toast('Not enough cash'); Audio.bad(); return false; }
  S.cash -= cost; S.stats.cost += cost; S.stats.dayCost += cost;
  S.ing[id].lots.push({ qty: packs * 1000, exp: S.day + (SHELF_DAYS[id] || 10), buy: retailPrice(id) });
  Audio.pour();
  return true;
}
function buyWholesale(id, packs) {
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
function deliverPending() {
  S.pendingOrders = S.pendingOrders || [];
  for (const o of S.pendingOrders) S.ing[o.id].lots.push({ qty: o.grams, exp: S.day + (SHELF_DAYS[o.id] || 10), buy: o.price });
  if (S.pendingOrders.length) toast('Wholesale delivery arrived');
  S.pendingOrders = [];
}

/* ---------------- DEMAND ---------------- */
function advertVolMult(arch) {
  let m = 1, tagBoost = 0;
  for (const a of S.adverts) {
    const A = ADVERTS[a.type];
    if (!A) continue;
    if (!A.target || A.target.includes(arch)) m *= A.vol;
    if (a.tag) tagBoost = Math.max(tagBoost, A.tagBoost);
  }
  return { m, tagBoost };
}
function weatherBoost(tag) { return (WEATHER[S.weather] && WEATHER[S.weather].boost[tag]) || 0; }
function isRushHour() { return (S.clock >= 12 * 60 && S.clock < 14 * 60) || (S.clock >= 15 * 60 + 30 && S.clock < 17 * 60); }
function spawnRatePerMin() {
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
function pickCraving(arch) {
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
function spawnCustomer() {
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

/* ---------------- PRICING / DEMAND ---------------- */
function priceOf(r) { return Math.round((r.bv * (S.prices[r.id] || 1)) * 100) / 100; }
function tolerance(r) {
  let tol = 0.55 + (S.rep / 5) * 0.75;
  if (S.event && S.event.id === 'pricewar') tol -= 0.12;
  if (r && S.trend && r.tags.includes(S.trend)) tol += 0.2;   // trending flavours command a premium
  return tol;
}
function elasticity(r) {
  const p = priceOf(r), ratio = p / (r.bv || 1);
  const tol = tolerance(r);
  if (ratio <= 1) return { pct: Math.round((1 - ratio) * 70), label: 'Cheap', cls: 'g', demand: 1 + (1 - ratio) * 0.5 };
  if (ratio <= tol) return { pct: Math.round((ratio - 1) * 60), label: 'Fair', cls: '', demand: 1 - (ratio - 1) * 0.35 };
  return { pct: Math.round((ratio - tol) * 120), label: 'Premium', cls: 'r', demand: Math.max(0.15, 1 - (ratio - tol) * 1.6) };
}
function demandMult(r) {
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

/* ---------------- SERVING ---------------- */
function bestMatch(c) {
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
function repUpdate(sat) {
  S.satAvg = (S.satAvg === undefined ? 50 : S.satAvg) * 0.94 + sat * 0.06;
  const target = 1 + S.satAvg / 25;
  S.rep = clamp(S.rep + (target - S.rep) * 0.07, 1, 5);
}
function serveCustomer(c) {
  if (c.state !== 'queue') return;
  c.state = 'served'; c.served = true;
  const W = stageW();
  const match = bestMatch(c);
  let sat = 68, revenue = 0, label = '';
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

/* ---------------- CRAFTING ---------------- */
function craftCost(r, qty) {
  let c = 0;
  for (const id of [r.base, ...r.flavors, r.coat]) if (ING[id]) c += (GRAMS[id] || 10) * ING[id].c / 1000 * qty;
  return Math.round(c * 1000) / 1000;
}
function haveIngredients(r, qty) {
  for (const id of [r.base, ...r.flavors, r.coat]) {
    if (!ING[id]) continue;
    const need = (GRAMS[id] || 10) * qty;
    if (ingQty(id) < need) return false;
  }
  return true;
}
function consumeIngredients(r, qty) {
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
function queueCraft(r, qty, rush) {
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
const CASE_CAP = 24;   // units a display slot can hold
function finishJob(job) {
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
function jobSlots() { return 2 + S.staff.baker; }

/* ---------------- PHONE / MESSAGE ORDERS (Phase 1) ---------------- */
function activeCalls() { return (S.phoneOrders || []).filter((o) => !o.done); }
/* The phone board always starts with one friendly call in Phase 1. Every state change
   (new game, loaded save, imported save) goes through here, so the board is never empty. */
function ensureFirstCall() {
  if (S.phase === PHASE_HOME && !activeCalls().length) generatePhoneOrder();
}
function phoneTitle(r, qty) {
  const flav = r.flavors.length ? (NAME_B[r.flavors[0]] || '') : '';
  const noun = CAT_NOUN[r.category] || 'Sweets';
  return qty + ' ' + (flav ? flav + ' ' : '') + noun;
}
/* gentle call generator: max 3 live calls, no rush, generous deadline */
function generatePhoneOrder() {
  S.phoneOrders = S.phoneOrders || [];
  if (activeCalls().length >= MAX_CALLS) return false;
  const pool = S.recipes.length ? S.recipes : null;
  if (!pool || !pool.length) return false;
  const r = pool[(Math.random() * pool.length) | 0];
  const qty = 1 + ((Math.random() * 7) | 0);
  // gentle tier curve for Phase 1: mostly 1-2 star asks, occasional 3 star
  const tier = clamp(1 + ((Math.random() * 2.4) | 0), 1, 3);
  const tag = (r.tags.find((t) => t !== 'Artisan') || r.tags[0] || 'Sweet');
  const pay = Math.round(r.bv * qty * 1.8 * 100) / 100;
  S.phoneOrders.push({
    id: uid('p'), title: phoneTitle(r, qty), qty, tier, tag,
    due: S.day + 5, pay, done: false, fresh: true,
  });
  S.stats.callsMade++;
  S.lastCallAt = S.clock;
  Audio.chime();
  notify('📞 New order: ' + qty + ' ' + (r.flavors.length ? (NAME_B[r.flavors[0]] || '') + ' ' : '') + (CAT_NOUN[r.category] || 'sweets'));
  return true;
}
function callMatch(o) {
  for (const r of S.recipes) {
    if (r.tier < o.tier) continue;
    if (!r.tags.includes(o.tag)) continue;
    const st = S.stock[r.id];
    const pantry = (S.pantry || {})[r.id] || 0;
    if (st && st.qty + pantry >= o.qty) return r;
  }
  return null;
}
function deliverPhoneOrder(o) {
  const r = callMatch(o);
  if (!r) { toast('Not enough bakes for that order'); Audio.bad(); return false; }
  let need = o.qty;
  const fromCase = Math.min(S.stock[r.id].qty, need);
  S.stock[r.id].qty -= fromCase;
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
  Audio.cash();
  return true;
}

/* ---------------- OPEN RETAIL SHOP (phase transition) ---------------- */
function openRetailShop() {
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

/* ---------------- CONTRACTS ---------------- */
function generateOffer() {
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
}
function canDeliver(o) {
  for (const r of S.recipes) {
    if (r.tier < o.tier) continue;
    if (!r.tags.includes(o.tag)) continue;
    const st = S.stock[r.id];
    const pantry = (S.pantry || {})[r.id] || 0;
    if (st && st.qty + pantry >= o.qty) return r;
  }
  return null;
}
function deliverContract(o) {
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

/* ---------------- WEATHER / EVENTS ---------------- */
function newDayWeather() {
  const w = pick(WEATHER_IDS);
  S.weather = w;
  const boostKeys = Object.keys(WEATHER[w].boost);
  S.trend = boostKeys.length ? pick(boostKeys) : '';
  const e = Math.random() < 0.45 ? pick(EVENTS) : null;
  S.event = e ? { id: e.id, n: e.n, d: e.d, kind: e.kind } : null;
  if (e && e.id === 'festival') { S.weather = 'festival'; S.trend = 'Fun'; }
}

/* ---------------- DAY CYCLE ---------------- */
function dayWages() { return S.staff.cashier * 15 + S.staff.baker * 18 + S.staff.cleaner * 12; }
function endDay() {
  const st = S.stats;
  const wages = dayWages();
  S.cash -= wages; st.wages += wages; st.dayWages += wages;
  // shop rent starts only after the retail shop is opened
  const rent = (S.phase === PHASE_SHOP && S.shopOpen) ? (S.rentPerDay || SHOP_RENT) : 0;
  if (rent) { S.cash -= rent; st.rent += rent; st.dayRent += rent; }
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

  // contracts deadline
  const missed = S.contracts.filter((c) => c.due < S.day);
  for (const m of missed) S.rep = clamp(S.rep - 0.3, 1, 5);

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
    toast(lapsed.length + ' order' + (lapsed.length > 1 ? 's' : '') + ' lapsed — no rush, they will call back');
  }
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
function runInspector() {
  if (S.hygiene >= 60 && ingLotsFresh()) { toast('Health Inspector: PASSED'); Audio.good(); S.rep = clamp(S.rep + 0.15, 1, 5); }
  else { const fine = Math.min(S.cash * 0.25, 60); S.cash -= fine; S.stats.cost += fine; S.stats.dayCost += fine; toast('Health Inspector: FINE ' + money0(fine)); Audio.bad(); S.rep = clamp(S.rep - 0.2, 1, 5); }
}
function runCritic() {
  const stocked = S.recipes.filter((r) => S.stock[r.id] && S.stock[r.id].qty > 0);
  if (!stocked.length) { toast('Critic found nothing to review'); return; }
  stocked.sort((a, b) => b.tier - a.tier);
  const best = stocked[0];
  const score = Math.round(best.tier * 20 + best.appeal * 40 + S.hygiene * 0.2);
  toast('Critic: ' + best.name + ' scored ' + score + '/100');
  if (score >= 70) { S.rep = clamp(S.rep + 0.35, 1, 5); S.cash += 40; S.stats.rev += 40; S.stats.dayRev += 40; }
  else { S.rep = clamp(S.rep - 0.15, 1, 5); }
}

/* ---------------- MAIN STEP ---------------- */
function simStep(dtReal) {
  const speed = S.speed;
  if (speed === 0) return;
  const mins = dtReal * MIN_PER_SEC * speed;   // game minutes (clock, crafting)
  const rsec = dtReal * speed;                 // real seconds (patience, cashier, walking)
  const prevClock = S.clock;
  S.clock += mins;

  // spawning (retail foot traffic only — Phase 1 home kitchen spawns nothing)
  S.spawnAcc = (S.spawnAcc || 0) + spawnRatePerMin() * mins;
  while (S.spawnAcc >= 1) { S.spawnAcc--; spawnCustomer(); }

  // gentle phone calls (home phase + bulk orders after the shop opens)
  S.callAcc = (S.callAcc || 0) + mins;
  while (S.callAcc >= CALL_INTERVAL) {
    S.callAcc -= CALL_INTERVAL;
    if (generatePhoneOrder()) { /* new call */ }
  }

  // customers — HARD GATE: no walk-in queue AI before the shop is opened
  if (S.phase === PHASE_SHOP && S.shopOpen) {
  const W = stageW();
  const queue = S.customers.filter((c) => c.state === 'queue' || c.state === 'entering');
  queue.forEach((c, i) => {
    const spacing = 54;
    c.targetX = Math.max(30, W - 90 - i * spacing);
    c.floorY = stageH() - 26;
    if (c.state === 'entering') {
      c.x += (c.targetX - c.x) * Math.min(1, rsec * 1.4);
      if (Math.abs(c.targetX - c.x) < 4) c.state = 'queue';
    } else if (c.state === 'queue') {
      c.x += (c.targetX - c.x) * Math.min(1, rsec * 2.0);
      c.wait += rsec;
      c.patience -= rsec * (c.arch === 'kids' ? 1.5 : c.arch === 'office' ? 1.4 : 1);
      if (c.patience <= 0) {
        c.state = 'angry'; c.leaveTo = -70; c.mood = 'anger';
        S.stats.angry++; S.stats.dayAngry++;
        repUpdate(10);
        S.stats.satSum += 10; S.stats.satCount++; S.stats.daySat += 10; S.stats.daySatN++;
        addBubble('anger', c.x, c.floorY - 58); addFloat('TOO SLOW', '#ff7a6b', c.x, c.floorY - 78);
        Audio.angry();
        S.lastEventText = 'Customer walked out — waited too long.';
      }
    }
  });
  // leaving / cleanup
  for (const c of S.customers) {
    if (c.state === 'served' || c.state === 'angry' || c.state === 'leaving') {
      c.x -= rsec * 85;
      if (c.x < -60) c.dead = true;
    }
  }
  S.customers = S.customers.filter((c) => !c.dead);

  // auto-cashier (interval measured in real seconds)
  if (S.settings.autoCashier && S.staff.cashier > 0) {
    S.autoTimer = (S.autoTimer || 0) + rsec;
    const gap = Math.max(0.6, 2.2 - S.staff.cashier * 0.5);
    if (S.autoTimer >= gap) {
      S.autoTimer = 0;
      const q = S.customers.find((c) => c.state === 'queue');
      if (q) serveCustomer(q);
    }
  }
  }  // end HARD GATE (phase === SHOP && shopOpen)

  // craft queue
  const running = S.queue.filter((j) => j.state === 'running');
  for (const j of S.queue) {
    if (j.state === 'queued' && running.length + S.queue.filter((x) => x.state === 'running').length < jobSlots()) {
      j.state = 'running';
    }
  }
  for (const j of S.queue) {
    if (j.state !== 'running') continue;
    j.prog += mins;
    if (j.prog >= j.total) { finishJob(j); j.state = 'done'; }
  }
  S.queue = S.queue.filter((j) => j.state !== 'done');

  S.noStockNotice = (S.noStockNotice || 0) - mins;

  // hygiene drift (shop only)
  if (S.phase === PHASE_SHOP && S.shopOpen) S.hygiene = clamp(S.hygiene - mins * 0.0025, 0, 100);

  // particles
  for (const p of FX) { p.y += p.vy * mins * 0.5; p.life -= mins * 0.6; p.vy *= 0.985; }
  for (let i = FX.length - 1; i >= 0; i--) if (FX[i].life <= 0) FX.splice(i, 1);

  // day end
  if (prevClock < CLOSE_MIN && S.clock >= CLOSE_MIN) endDay();
}
