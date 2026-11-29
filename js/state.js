/* Sweet Tycoon — the live game state: factory, exported binding and ingredient helpers. */
import { ING, ING_IDS } from './data/ingredients.js';
import { OPEN_MIN, PHASE_HOME, SHOP_RENT } from './config.js';
import { OVEN_CAPS } from './data/world.js';

export function newState() {
  const s = {
    v: 1,
    phase: PHASE_HOME,        // 'HOME' (Phase 1) -> 'SHOP' (Phase 2) after the lease is paid
    shopOpen: false,
    leasePaid: false,
    rentPerDay: SHOP_RENT,
    phoneOrders: [],          // gentle phone/message orders (home phase + bulk gift orders)
    callAcc: 0, lastCallAt: -999,
    cash: 250, day: 1, clock: OPEN_MIN, rep: 3.0, speed: 1,
    skill: 1, hygiene: 72, xp: 0, satAvg: 50,
    ing: {},              // id -> { lots:[{qty,exp,buy}], price }
    market: {},           // id -> { price, prev, event }
    marketEvent: null,
    recipes: [],          // dynamic recipe list (unbounded)
    stock: {},            // recipeId -> { qty, fresh, tier } (on display)
    pantry: {},           // overflow stock (contract fulfilment only)
    caseSlots: [null, null, null, null, null, null],
    prices: {},           // recipeId -> multiplier 0.5..2.5
    customers: [],
    contracts: [],        // accepted special orders
    offers: [],           // pending special-order offers
    queue: [],            // craft jobs
    adverts: [],          // { type, daysLeft, tag }
    staff: { cashier: 0, baker: 0, cleaner: 0 },
    upgrades: { case: 0, mixer: 0, freezer: 0, decor: 0, pos: 0, ovensize: 0, ovens: 0 },
    weather: 'cloud', trend: '',
    event: null,          // today's micro-event
    hygienePenalty: 0,
    stats: {
      rev: 0, cost: 0, wages: 0, adSpend: 0, waste: 0, served: 0, angry: 0,
      satSum: 0, satCount: 0, tips: 0, dayRev: 0, dayCost: 0, dayWages: 0, dayAd: 0, dayRent: 0, rent: 0,
      dayWaste: 0, dayServed: 0, dayAngry: 0, daySat: 0, daySatN: 0, callsMade: 0, callsDone: 0,
      demo: {}, adRev: {}, days: [],
    },
    settings: { bgm: false, sfx: true, autoCashier: false },
    supplier: null, pendingOrders: [],
    shopList: [],           // shopping list: [{ id, g }] ingredients to buy, g = grams wanted
    lastEventText: '',
  };
  for (const id of ING_IDS) {
    s.ing[id] = { lots: [], price: ING[id].c };
    s.market[id] = { price: ING[id].c, prev: ING[id].c, delta: 0 };
    s.stats.demo[id] = 0;
  }
  return s;
}

/* the single source of truth for the running game */
export let S = newState();
export let CFG = { batch: 4 };   // units the Craft pop-up will bake
export function setState(next) { S = next; }

/* ---------------- helpers ---------------- */
export function ingQty(id) { return S.ing[id].lots.reduce((a, l) => a + l.qty, 0); }
export function ingFresh(id) {
  const lots = S.ing[id].lots;
  if (!lots.length) return 0;
  const soonest = Math.min(...lots.map((l) => l.exp - S.day));
  if (soonest <= 0) return 0;
  if (soonest === 1) return 55;      // stale
  if (soonest === 2) return 80;
  return 100;
}
export function ingLotsFresh() { return ING_IDS.every((id) => ingFresh(id) > 0 || ingQty(id) === 0); }

/* units of a standard item (size 1) that one oven tray holds */
export function ovenCapacity() { return OVEN_CAPS[Math.min(OVEN_CAPS.length - 1, (S.upgrades && S.upgrades.ovensize) || 0)]; }
