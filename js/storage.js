/* Sweet Tycoon — persistence: localStorage save, migration, import and export. */
import { PHASE_HOME, PHASE_SHOP, SAVE_KEY, SHOP_RENT } from './config.js';
import { ING, ING_IDS } from './data/ingredients.js';
import { S, newState, setState } from './state.js';
import { normalizeRecipes, seedRecipes } from './recipes.js';
import { refreshMarket } from './sim/market.js';
import { ensureFirstCall } from './sim/phone.js';

export function saveGame() {
  try {
    const data = JSON.stringify(S);
    localStorage.setItem(SAVE_KEY, data);
    return true;
  } catch (e) { return false; }
}
export function migrateSave(o) {
  if (!o || o.v !== 1) throw new Error('bad save');
  /* --- phase-gate migration: never accept an invalid SHOP state --- */
  if (o.phase !== PHASE_SHOP && o.phase !== PHASE_HOME) {
    // legacy save from before the phase gate: keep real shop progress, otherwise start at home
    const shopProgress = (o.adverts && o.adverts.length) || (o.customers && o.customers.length) ||
      (o.stock && Object.keys(o.stock).some((k) => o.stock[k] && o.stock[k].qty > 0));
    o.phase = shopProgress ? PHASE_SHOP : PHASE_HOME;
    o.shopOpen = o.phase === PHASE_SHOP;
  }
  if (o.phase === PHASE_SHOP && o.shopOpen !== true) {
    // invalid: claims SHOP without the shopOpened flag -> reset to home, keep money & bakes
    o.phase = PHASE_HOME;
    o.shopOpen = false;
    o.leasePaid = false;
  }
  if (o.phase === PHASE_HOME) {
    o.shopOpen = false;
    o.customers = [];                       // no walk-ins before the shop opens
  }
  o.phoneOrders = o.phoneOrders || [];
  o.rentPerDay = o.rentPerDay || SHOP_RENT;
  o.callAcc = o.callAcc || 0;
  return o;
}
export function loadGame() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return false;
    const o = migrateSave(JSON.parse(raw));
    const base = newState();
    setState(Object.assign(base, o));
    for (const id of ING_IDS) {
      if (!S.ing[id]) S.ing[id] = { lots: [], price: ING[id].c };
      if (!S.market[id]) S.market[id] = { price: ING[id].c, prev: ING[id].c, delta: 0 };
    }
    S.customers = [];
    normalizeRecipes();
    S.queue = S.queue || [];
    ensureFirstCall();          // the phone board always starts with one friendly call
    return true;
  } catch (e) { return false; }
}
export function exportSave() {
  const blob = new Blob([JSON.stringify(S, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'sweet-tycoon-day' + S.day + '.json';
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 3000);
}
export function importSave(text) {
  const o = migrateSave(JSON.parse(text));
  setState(Object.assign(newState(), o));
  for (const id of ING_IDS) {
    if (!S.ing[id]) S.ing[id] = { lots: [], price: ING[id].c };
    if (!S.market[id]) S.market[id] = { price: ING[id].c, prev: ING[id].c, delta: 0 };
  }
  S.customers = [];
  normalizeRecipes();
  ensureFirstCall();
  saveGame();
}
export function resetGame() {
  setState(newState());
  seedRecipes();
  S.caseSlots = new Array(4).fill(null);
  refreshMarket(true);
  ensureFirstCall();          // a fresh game starts with one friendly call on the board
}
