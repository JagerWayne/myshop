/* Sweet Tycoon — the Market panel: today's prices, the supplier deal and buying. */
import { HUE, ING, ING_IDS, SHELF_DAYS } from '../data/ingredients.js';
import { S, ingFresh, ingQty } from '../state.js';
import { money0 } from '../utils.js';
import { retailPrice, supplierMult, wholesalePrice } from '../sim/market.js';

export function panelMarket() {
  let h = '';
  const ev = S.marketEvent;
  h += '<div class="card" style="border-color:#8a5a1e"><h3>' + (ev ? ev.n : 'Market') + '</h3><p>' + (ev ? ev.d : 'Stable prices.') + '</p>' +
    '<div class="row" style="margin-top:6px"><span class="pill b">Buy now: +20%</span><span class="pill g">Wholesale: -6% to -18%</span>' +
    (S.supplier ? '<span class="pill v">Supplier -15% (' + S.supplier.daysLeft + 'd)</span>' : '') + '</div></div>';

  if (!S.supplier && S.day >= 3) {
    h += '<div class="card"><h3>Supplier Contract</h3><p>Sign a 7-day supply deal: 15% off every wholesale order.</p>' +
      '<button class="btn wide gold" data-act="supplier">Sign Contract — ' + money0(150) + '</button></div>';
  }

  h += '<div class="h2">Ingredients</div>';
  for (const id of ING_IDS) {
    const m = S.market[id], qty = ingQty(id), fresh = ingFresh(id);
    const up = m.delta >= 0;
    h += '<div class="item"><div class="ic" style="display:flex;align-items:center;justify-content:center;font-size:22px">' +
      '<span style="width:22px;height:22px;border-radius:50%;background:' + HUE[id] + ';border:1px solid rgba(0,0,0,.4)"></span></div>' +
      '<div class="bd"><div class="nm">' + ING[id].n + (ING[id].base ? ' <span class="pill">staple</span>' : ING[id].flav ? ' <span class="pill v">add-in</span>' : ING[id].fill ? ' <span class="pill y">filling</span>' : ' <span class="pill b">finish</span>') + '</div>' +
      '<div class="mt">own ' + (qty / 1000).toFixed(2) + ' kg · fresh ' + fresh + '% · shelf ' + SHELF_DAYS[id] + 'd</div>' +
      '<div class="mt" style="color:' + (up ? 'var(--red)' : 'var(--green)') + '">$' + m.price.toFixed(2) + '/kg ' + (up ? '▲' : '▼') + ' ' + Math.abs(m.delta).toFixed(2) + '</div>' +
      '<div class="row" style="margin-top:5px">' +
      '<button class="btn sm blue" data-act="buy-retail" data-v="' + id + '">1 kg · ' + money0(retailPrice(id)) + '</button>' +
      '<button class="btn sm green" data-act="buy-wholesale" data-v="' + id + '">20 kg · ' + money0(wholesalePrice(id) * 0.82 * supplierMult() * 20) + '</button>' +
      '</div></div></div>';
  }
  if ((S.pendingOrders || []).length) {
    h += '<div class="card"><h3>Inbound</h3>';
    for (const o of S.pendingOrders) h += '<p>' + ING[o.id].n + ' ×' + o.qty + ' · arrives tomorrow</p>';
    h += '</div>';
  }
  return h;
}
