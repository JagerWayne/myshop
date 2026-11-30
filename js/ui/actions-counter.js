/* Sweet Tycoon — counter actions: serving, auto-cashier, display slots and contracts. */
import { S } from '../state.js';
import { Audio } from '../audio.js';
import { closeModal, toast } from '../dom.js';
import { updateCounterQueue, togglePick } from './panel-counter.js';
import { serveCustomer } from '../sim/serving.js';
import { deliverContract } from '../sim/shop.js';
import { refresh } from './panels.js';
import { showSlotPicker } from './modals.js';

export const counterActions = {
  'serve': (el) => {
    const c = S.customers.find((x) => x.id === el.getAttribute('data-v'));
    if (c) serveCustomer(c);
    refresh();
  },
  'pick-toggle': (el) => { togglePick(el.getAttribute('data-v')); updateCounterQueue(); },
  'serve-pick': (el) => {
    serveCustomer(el.getAttribute('data-v'), el.getAttribute('data-r'));
    refresh();
  },
  'autocash': () => {
    if (!S.staff.cashier) { toast('Hire a Cashier in Growth tab'); Audio.bad(); return; }
    S.settings.autoCashier = !S.settings.autoCashier;
    refresh();
  },
  'slot': (el) => { showSlotPicker(+el.getAttribute('data-v')); },
  'autofill': () => {
    const stocked = S.recipes.filter((r) => S.stock[r.id] && S.stock[r.id].qty > 0 && !S.caseSlots.includes(r.id));
    let n = 0;
    for (let i = 0; i < S.caseSlots.length && n < stocked.length; i++) {
      if (!S.caseSlots[i]) { S.caseSlots[i] = stocked[n++].id; }
    }
    toast(n ? n + ' sweets displayed' : 'No stock to display');
    refresh();
  },
  'assign-slot': (el) => {
    const slot = +el.getAttribute('data-s');
    const v = el.getAttribute('data-v');
    S.caseSlots[slot] = v || null;
    closeModal();
    refresh();
  },
  'accept-offer': (el) => {
    const v = el.getAttribute('data-v');
    const o = S.offers.find((x) => x.id === v);
    if (o) { S.contracts.push(o); S.offers = S.offers.filter((x) => x.id !== v); toast('Contract accepted'); Audio.good(); }
    refresh();
  },
  'deliver': (el) => {
    const o = S.contracts.find((x) => x.id === el.getAttribute('data-v'));
    deliverContract(o);
    refresh();
  },
};
