/* Sweet Tycoon — the full-screen Market: shopping list, supplier deal and ingredient sections. */
import { GROUPS, HUE, ING, ING_IDS, SHELF_DAYS, fmtAmt } from '../data/ingredients.js';
import { FORMULAS } from '../data/formulas.js';
import { recipeIngs } from '../recipes.js';
import { S, ingFresh, ingQty } from '../state.js';
import { money, money0 } from '../utils.js';
import { listTotal, planBuy, portionPrice, portionsOf } from '../sim/market.js';
import { countText, emptyStateHTML, matcher, searchBarHTML, syncBar } from './search.js';

/* MK.q = text query, MK.scope = one-tap scope ('all' | 'list' | 'low' | 'owned'), MK.only = shop section */
export const MK = { only: 'all', closed: {}, listShut: false, q: '', scope: 'all' };
const MK_CHIPS = [['all', 'All'], ['list', 'On Shopping List'], ['low', 'Low / Out of Stock'], ['owned', 'In Pantry']];
/* "low" = under 250 g, or under two pieces for ingredients sold by the piece */
function isLow(id) { const pk = ING[id].pk; return ingQty(id) < (pk ? pk.pcg * 2 : 250); }
/* what each ingredient is used in: the player's recipes and the base formulas */
function usedByMap() {
  const map = {};
  const add = (id, n) => { (map[id] || (map[id] = [])).push(n); };
  for (const r of S.recipes) for (const id of Object.keys(recipeIngs(r))) add(id, r.name);
  for (const k in FORMULAS) for (const id in FORMULAS[k].ings) add(id, FORMULAS[k].n + ' ' + (FORMULAS[k].noun || ''));
  return map;
}
function ingHay(id, group, used) {
  const I = ING[id];
  const role = I.base ? 'staple pantry base' : I.flav ? 'add-in flavour' : I.fill ? 'filling' : 'finish coating topping';
  return [I.n, group, role, (I.tag || []).join(' '), (I.cls || []).join(' '), I.pk ? I.pk.u.join(' ') : '', (used[id] || []).join(' ')].join(' ');
}
/* the sections and ingredients that pass the text query, the section filter and the quick scope */
function marketMatches() {
  const m = matcher(MK.q), used = m ? usedByMap() : null, groups = [];
  let n = 0;
  for (const [g, ids0] of GROUPS) {
    if (MK.only !== 'all' && MK.only !== g) continue;
    const ids = ids0.filter((id) => {
      if (m && !m(ingHay(id, g, used))) return false;
      if (MK.scope === 'list' && !(S.shopList || []).some((x) => x.id === id)) return false;
      if (MK.scope === 'low' && !isLow(id)) return false;
      if (MK.scope === 'owned' && !(ingQty(id) > 0)) return false;
      return true;
    });
    if (ids.length) { groups.push([g, ids]); n += ids.length; }
  }
  return { groups, n };
}
function mkBar(n) {
  return { id: 'mkSearch', value: MK.q, placeholder: 'Search name, type, flavour, use…', label: 'Search ingredients', clearAct: 'mk-clear',
    chipAct: 'mk-scope', chips: MK_CHIPS, current: MK.scope, countId: 'mkCount', count: countText(n, ING_IDS.length, 'ingredients') };
}
/* typing / chips / clear: refresh only the results, counter, clear button and chip states — the input is never re-created */
export function syncMarketSearch() {
  const list = document.getElementById('marketList');
  if (!list) return;
  list.innerHTML = marketListHTML();
  syncBar(mkBar(marketMatches().n));
}
export function resetMarketFilters() { MK.q = ''; MK.scope = 'all'; MK.only = 'all'; }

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
  const filtering = !!MK.q.trim() || MK.scope !== 'all';
  let h = '';
  for (const [g, ids] of marketMatches().groups) {
    const shut = MK.closed[g] && MK.only === 'all' && !filtering;
    h += '<div class="sect" data-act="mk-toggle" data-v="' + g + '"><span>' + g + ' <i>' + ids.length + '</i></span><b>' + (shut ? '▸' : '▾') + '</b></div>';
    if (!shut) h += '<div class="cards">' + ids.map(ingredientCard).join('') + '</div>';
  }
  return h || emptyStateHTML('ingredients', MK.q, 'mk-reset');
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
  side += '<div class="card"><h3>Sections</h3>' +
    '<div class="slots"><button class="chipbtn sm' + (MK.only === 'all' ? ' on' : '') + '" data-act="mk-only" data-v="all">All</button>' +
    GROUPS.map(([g]) => '<button class="chipbtn sm' + (MK.only === g ? ' on' : '') + '" data-act="mk-only" data-v="' + g + '">' + g + '</button>').join('') + '</div></div>';
  let inbound = '';
  if ((S.pendingOrders || []).length) {
    inbound = '<div class="card"><h3>Inbound</h3>' + S.pendingOrders.map((o) => '<p>' + ING[o.id].n + ' ' + fmtAmt(o.id, o.grams) + ' · arrives tomorrow</p>').join('') + '</div>';
  }
  return searchBarHTML(mkBar(marketMatches().n)) + '<div class="fl-wrap"><aside class="fl-side">' + side + inbound + '</aside><main class="fl-main"><div id="marketList">' + marketListHTML() + '</div></main></div>';
}
