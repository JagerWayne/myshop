/* Sweet Tycoon — shop actions: lease, phone deliveries, buying, adverts, staff, upgrades. */
import { FLAV_IDS } from '../data/ingredients.js';
import { ADVERTS } from '../data/customers.js';
import { UPGRADES } from '../data/world.js';
import { PHASE_SHOP, SHOP_RENT } from '../config.js';
import { S } from '../state.js';
import { Audio } from '../audio.js';
import { openModal, toast } from '../dom.js';
import { money0, pick } from '../utils.js';
import { buyPortion } from '../sim/market.js';
import { MK } from './panel-market.js';
import { renderPanel } from './panels.js';
import { updateHUD } from './hud.js';

function keepScroll() { renderPanel(document.getElementById('panel').scrollTop); updateHUD(); }
import { deliverPhoneOrder } from '../sim/phone.js';
import { activeCalls } from '../sim/phone.js';
import { openRetailShop } from '../sim/shop.js';
import { refresh } from './panels.js';
import { View } from '../view/renderer.js';

export const shopActions = {
  'open-shop': () => {
    if (S.phase === PHASE_SHOP) { toast('Shop already open'); return; }
    if (!openRetailShop()) return;
    // stock the display case with whatever was already baked at home
    const stocked = S.recipes.filter((r) => S.stock[r.id] && S.stock[r.id].qty > 0 && !S.caseSlots.includes(r.id));
    let n = 0;
    for (let i = 0; i < S.caseSlots.length && n < stocked.length; i++) {
      if (!S.caseSlots[i]) S.caseSlots[i] = stocked[n++].id;
    }
    View.resize();                       // swap the scene to the retail storefront
    refresh();
    openModal(
      '<h2>🎉 Your shop is OPEN!</h2>' +
      '<p>The awning is up, the jars are stocked and the street is busy. Walk-in customers, ' +
      'display cases and adverts are all live from now on.</p>' +
      '<div class="sep"></div><div class="row"><span class="pill y">daily rent ' + money0(S.rentPerDay || SHOP_RENT) + '</span>' +
      '<span class="pill g">walk-ins on</span><span class="pill b">adverts on</span></div>' +
      '<div class="sep"></div><button class="btn wide gold" data-act="close-modal">Open the doors</button>'
    );
  },
  'deliver-phone': (el) => {
    const o = activeCalls().find((x) => x.id === el.getAttribute('data-v'));
    if (o) { deliverPhoneOrder(o); refresh(); }
  },
  'buy': (el) => { buyPortion(el.getAttribute('data-v'), +el.getAttribute('data-g')); keepScroll(); },
  'mk-toggle': (el) => { const g = el.getAttribute('data-v'); MK.closed[g] = !MK.closed[g]; keepScroll(); },
  'mk-only': (el) => { MK.only = el.getAttribute('data-v'); keepScroll(); },
  'supplier': () => {
    if (S.cash < 150) { toast('Not enough cash'); Audio.bad(); return; }
    S.cash -= 150; S.stats.cost += 150; S.stats.dayCost += 150;
    S.supplier = { daysLeft: 7 }; toast('Supplier contract signed (7 days)');
    Audio.good();
    refresh();
  },
  'advert': (el) => {
    const v = el.getAttribute('data-v');
    const A = ADVERTS[v];
    if (S.cash < A.cost) { toast('Not enough cash'); Audio.bad(); return; }
    S.cash -= A.cost; S.stats.adSpend += A.cost; S.stats.dayAd += A.cost;
    const tag = (v === 'social' || v === 'influencer') ? pick(FLAV_IDS) : null;
    S.adverts.push({ type: v, daysLeft: A.days, tag });
    toast(A.n + ' running — ' + A.days + ' days');
    Audio.good();
    refresh();
  },
  'staff': (el) => {
    const v = el.getAttribute('data-v');
    const base = { cashier: [80, 60], baker: [110, 80], cleaner: [70, 55] }[v];
    const lvl = S.staff[v];
    const cost = base[0] + base[1] * lvl;
    if (S.cash < cost) { toast('Not enough cash'); Audio.bad(); return; }
    S.cash -= cost; S.stats.cost += cost; S.stats.dayCost += cost;
    S.staff[v] = lvl + 1;
    if (v === 'cashier' && lvl === 0) S.settings.autoCashier = true;
    toast('Hired / upgraded');
    Audio.good();
    refresh();
  },
  'upgrade': (el) => {
    const v = el.getAttribute('data-v');
    const U = UPGRADES[v];
    const lvl = S.upgrades[v] || 0;
    if (lvl >= U.max) { toast('Max level'); Audio.bad(); return; }
    const cost = U.base + U.step * lvl;
    if (S.cash < cost) { toast('Not enough cash'); Audio.bad(); return; }
    S.cash -= cost; S.stats.cost += cost; S.stats.dayCost += cost;
    S.upgrades[v] = lvl + 1;
    if (v === 'case') {
      S.caseSlots.push(null, null);
    }
    toast(U.n + ' upgraded to Lv ' + (lvl + 1));
    Audio.good();
    refresh();
  },
};
