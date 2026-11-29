/* Sweet Tycoon — the full-screen Market: shopping list, supplier deal and ingredient sections. */
import { GROUPS, HUE, ING, SHELF_DAYS, fmtAmt } from '../data/ingredients.js';
import { S, ingFresh, ingQty } from '../state.js';
import { money, money0 } from '../utils.js';
import { listTotal, planBuy, portionPrice, portionsOf } from '../sim/market.js';

export const MK = { only: 'all', closed: {}, listShut: false, q: '' };

function ingredientCard(id) {
  const m = S.market[id], qty = ingQty(id), fresh = ingFresh(id);
  const up = m.delta >= 0;
  const ps = portionsOf(id);
  const role = ING[id].base ? '<span class="pill">staple</span>' : ING[id].flav ? '<span class="pill v">add-in</span>' : ING[id].fill ? '<span class="pill y">filling</span>' : '<span class="pill b">finish</span>';
  const pc = ING[id].pk ? '<span class="pill g">by the ' + ING[id].pk.u[0] + '</span>' : '';
  const onList = (S.shopList || []).find((x) => x.id === id);
  return '<div class="icard"><div class="ihead"><span class="dot" style="background:' + HUE[id] + '"></span>' +
    '<div class="inm"><b>' + ING[id].n + '</b> ' + role + ' ' + pc + '</div>' +
    '<button class="btn sm' + (onList ? ' gold' : '') + '" data-act="list-add" data-v="' + id + '" title="Add to shopping list">🛒 ' + (onList ? '✓' : '+') + '</button></div>' +
    '<div class="mt">own ' + fmtAmt(id, qty) + ' · fresh ' + fresh + '% · shelf ' + SHELF_DAYS[id] + 'd</div>' +
    '<div class="mt" style="color:' + (up ? 'var(--red)' : 'var(--green)') + '">' + money(m.price) + '/kg ' + (up ? '▲' : '▼') + ' ' + Math.abs(m.delta).toFixed(2) + '</div>' +
    '<div class="packs">' +
    ps.map((P) => '<button class="btn sm ' + (P.g >= 1000 || (ING[id].pk && P.m <= 1) ? 'green' : 'blue') + '" data-act="buy" data-v="' + id + '" data-g="' + P.g + '">' +
      '<span>' + P.label + '</span><b>' + money(portionPrice(id, P.g)) + '</b></button>').join('') +
    '</div></div>';
}

function listCard() {
  const list = S.shopList || [];
  let h = '<div class="card shoplist"><div class="row between" data-act="list-fold"><h3 style="margin:0">🛒 Shopping list <span class="pill y">' + list.length + '</span></h3><b>' + (MK.listShut ? '▸' : '▾') + '</b></div>';
  if (MK.listShut) return h + '</div>';
  if (!list.length) return h + '<p class="tiny">Empty. Tap 🛒 on an ingredient, or "Add missing" on a recipe.</p></div>';
  for (const e of list) {
    const plan = planBuy(e.id, e.g);
    h += '<div class="lrow"><div class="lnm"><b>' + ING[e.id].n + '</b> <span class="tiny">need ' + fmtAmt(e.id, e.g) + ' · have ' + fmtAmt(e.id, ingQty(e.id)) + '</span>' +
      '<div class="tiny">' + plan.packs.map((p) => p.n + '× ' + p.label).join(' + ') + ' = <b>' + money(plan.total) + '</b></div></div>' +
      '<div class="lctl"><button class="btn sm" data-act="list-dec" data-v="' + e.id + '">−</button>' +
      '<button class="btn sm" data-act="list-inc" data-v="' + e.id + '">+</button>' +
      '<button class="btn sm green" data-act="list-buy1" data-v="' + e.id + '">Buy</button>' +
      '<button class="btn sm red" data-act="list-rm" data-v="' + e.id + '">✕</button></div></div>';
  }
  const total = listTotal();
  h += '<div class="row" style="margin-top:8px"><button class="btn gold" style="flex:1" data-act="list-buyall"' + (S.cash < total ? ' disabled' : '') + '>Buy all · ' + money(total) + '</button>' +
    '<button class="btn" data-act="list-clear">Clear</button></div>';
  if (S.cash < total) h += '<p class="tiny" style="color:var(--red)">Need ' + money(total - S.cash) + ' more.</p>';
  return h + '</div>';
}

export function marketListHTML() {
  const q = MK.q.trim().toLowerCase();
  let h = '';
  for (const [g, ids0] of GROUPS) {
    if (MK.only !== 'all' && MK.only !== g) continue;
    const ids = q ? ids0.filter((id) => (ING[id].n + ' ' + g).toLowerCase().includes(q)) : ids0;
    if (!ids.length) continue;
    const shut = MK.closed[g] && MK.only === 'all' && !q;
    h += '<div class="sect" data-act="mk-toggle" data-v="' + g + '"><span>' + g + ' <i>' + ids.length + '</i></span><b>' + (shut ? '▸' : '▾') + '</b></div>';
    if (!shut) h += '<div class="cards">' + ids.map(ingredientCard).join('') + '</div>';
  }
  return h || '<div class="empty">Nothing matches.</div>';
}

export function panelMarket() {
  const ev = S.marketEvent;
  let side = listCard();
  side += '<div class="card" style="border-color:var(--gold)"><h3>' + (ev ? ev.n : 'Market') + '</h3><p>' + (ev ? ev.d : 'Stable prices.') + '</p>' +
    '<div class="row" style="margin-top:6px"><span class="pill b">Small packs cost more per g</span><span class="pill g">Big packs are cheaper</span>' +
    (S.supplier ? '<span class="pill v">Supplier -15% (' + S.supplier.daysLeft + 'd)</span>' : '') + '</div></div>';
  if (!S.supplier && S.day >= 3) {
    side += '<div class="card"><h3>Supplier Contract</h3><p>Sign a 7-day supply deal: 15% off every pack you buy.</p>' +
      '<button class="btn wide gold" data-act="supplier">Sign Contract — ' + money0(150) + '</button></div>';
  }
  side += '<div class="card"><input type="text" id="mkSearch" maxlength="26" placeholder="Search ingredients" value="' + MK.q.replace(/"/g, '') + '">' +
    '<div class="slots"><button class="chipbtn sm' + (MK.only === 'all' ? ' on' : '') + '" data-act="mk-only" data-v="all">All</button>' +
    GROUPS.map(([g]) => '<button class="chipbtn sm' + (MK.only === g ? ' on' : '') + '" data-act="mk-only" data-v="' + g + '">' + g + '</button>').join('') + '</div></div>';
  let inbound = '';
  if ((S.pendingOrders || []).length) {
    inbound = '<div class="card"><h3>Inbound</h3>' + S.pendingOrders.map((o) => '<p>' + ING[o.id].n + ' ' + fmtAmt(o.id, o.grams) + ' · arrives tomorrow</p>').join('') + '</div>';
  }
  return '<div class="fl-wrap"><aside class="fl-side">' + side + inbound + '</aside><main class="fl-main"><div id="marketList">' + marketListHTML() + '</div></main></div>';
}
