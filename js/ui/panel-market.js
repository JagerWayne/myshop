/* Sweet Tycoon — the Market panel: today's prices, the supplier deal and buying. */
import { GROUPS, HUE, ING, SHELF_DAYS } from '../data/ingredients.js';
import { S, ingFresh, ingQty } from '../state.js';
import { money, money0 } from '../utils.js';
import { portionPrice, portionsOf } from '../sim/market.js';

export const MK = { only: 'all', closed: {} };

function ingredientRow(id) {
  const m = S.market[id], qty = ingQty(id), fresh = ingFresh(id);
  const up = m.delta >= 0;
  const ps = portionsOf(id);
  return '<div class="item"><div class="ic" style="display:flex;align-items:center;justify-content:center;font-size:22px">' +
    '<span style="width:22px;height:22px;border-radius:50%;background:' + HUE[id] + ';border:1px solid rgba(0,0,0,.4)"></span></div>' +
    '<div class="bd"><div class="nm">' + ING[id].n + (ING[id].base ? ' <span class="pill">staple</span>' : ING[id].flav ? ' <span class="pill v">add-in</span>' : ING[id].fill ? ' <span class="pill y">filling</span>' : ' <span class="pill b">finish</span>') + '</div>' +
    '<div class="mt">own ' + (qty >= 1000 ? (qty / 1000).toFixed(2) + ' kg' : Math.round(qty) + ' g') + ' · fresh ' + fresh + '% · shelf ' + SHELF_DAYS[id] + 'd</div>' +
    '<div class="mt" style="color:' + (up ? 'var(--red)' : 'var(--green)') + '">' + money(m.price) + '/kg (1 kg pack) ' + (up ? '▲' : '▼') + ' ' + Math.abs(m.delta).toFixed(2) + '</div>' +
    '<div class="row" style="margin-top:5px">' +
    ps.map((P) => '<button class="btn sm ' + (P.g >= 1000 ? 'green' : 'blue') + '" data-act="buy" data-v="' + id + '" data-g="' + P.g + '">' +
      (P.g >= 1000 ? P.g / 1000 + ' kg' : P.g + ' g') + ' · ' + money(portionPrice(id, P.g)) + '</button>').join('') +
    '</div><div class="mt tiny">per kg: ' + ps.map((P) => money(portionPrice(id, P.g) / (P.g / 1000))).join(' · ') + '</div>' +
    '</div></div>';
}

export function panelMarket() {
  let h = '';
  const ev = S.marketEvent;
  h += '<div class="card" style="border-color:#8a5a1e"><h3>' + (ev ? ev.n : 'Market') + '</h3><p>' + (ev ? ev.d : 'Stable prices.') + '</p>' +
    '<div class="row" style="margin-top:6px"><span class="pill b">Small packs cost more per g · 5-25 g packs for costly items</span><span class="pill g">5 kg is 20% cheaper per g</span>' +
    (S.supplier ? '<span class="pill v">Supplier -15% (' + S.supplier.daysLeft + 'd)</span>' : '') + '</div></div>';

  if (!S.supplier && S.day >= 3) {
    h += '<div class="card"><h3>Supplier Contract</h3><p>Sign a 7-day supply deal: 15% off every pack you buy.</p>' +
      '<button class="btn wide gold" data-act="supplier">Sign Contract — ' + money0(150) + '</button></div>';
  }

  h += '<div class="h2">Ingredients</div>';
  h += '<div class="slots" style="margin-bottom:8px"><button class="chipbtn sm' + (MK.only === 'all' ? ' on' : '') + '" data-act="mk-only" data-v="all">All</button>' +
    GROUPS.map(([g]) => '<button class="chipbtn sm' + (MK.only === g ? ' on' : '') + '" data-act="mk-only" data-v="' + g + '">' + g + '</button>').join('') + '</div>';
  for (const [g, ids] of GROUPS) {
    if (MK.only !== 'all' && MK.only !== g) continue;
    const shut = MK.closed[g] && MK.only === 'all';
    h += '<div class="sect" data-act="mk-toggle" data-v="' + g + '"><span>' + g + ' <i>' + ids.length + '</i></span><b>' + (shut ? '▸' : '▾') + '</b></div>';
    if (shut) continue;
    for (const id of ids) h += ingredientRow(id);
  }
  if ((S.pendingOrders || []).length) {
    h += '<div class="card"><h3>Inbound</h3>';
    for (const o of S.pendingOrders) h += '<p>' + ING[o.id].n + ' ×' + o.qty + ' · arrives tomorrow</p>';
    h += '</div>';
  }
  return h;
}
