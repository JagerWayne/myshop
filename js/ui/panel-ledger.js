/* Sweet Tycoon — the Ledger panel: daily P&L, lifetime stats, customer mix and data. */
import { ARCH, ARCH_IDS } from '../data/customers.js';
import { PHASE_HOME } from '../config.js';
import { S } from '../state.js';
import { money, money0 } from '../utils.js';

export function panelLedger() {
  const st = S.stats;
  const avgSat = st.satCount ? Math.round(st.satSum / st.satCount) : 0;
  const net = st.dayRev - st.dayCost - st.dayWages - st.dayAd - st.dayRent;
  let h = '';
  h += '<div class="card"><h3>Day ' + S.day + ' P&amp;L <span class="pill ' + (S.phase === PHASE_HOME ? 'v' : 'y') + '">' +
    (S.phase === PHASE_HOME ? '🏠 home kitchen' : '🏪 retail shop') + '</span></h3><div class="statgrid">' +
    '<div class="stat"><div class="k">Revenue</div><div class="v" style="color:var(--green)">+' + money(st.dayRev) + '</div></div>' +
    '<div class="stat"><div class="k">Materials</div><div class="v" style="color:var(--red)">-' + money(st.dayCost) + '</div></div>' +
    '<div class="stat"><div class="k">Wages</div><div class="v" style="color:var(--red)">-' + money(st.dayWages) + '</div></div>' +
    (st.dayRent ? '<div class="stat"><div class="k">Rent</div><div class="v" style="color:var(--red)">-' + money(st.dayRent) + '</div></div>' : '') +
    '<div class="stat"><div class="k">Net</div><div class="v" style="color:' + (net >= 0 ? 'var(--green)' : 'var(--red)') + '">' + (net >= 0 ? '+' : '') + money(net) + '</div></div>' +
    '</div><div class="row" style="margin-top:8px"><span class="pill g">served ' + st.dayServed + '</span>' +
    '<span class="pill r">walkouts ' + st.dayAngry + '</span>' +
    '<span class="pill b">satisfaction ' + avgSat + '%</span>' +
    '<span class="pill y">waste ' + money0(st.dayWaste) + '</span></div></div>';

  h += '<div class="card"><h3>Lifetime</h3><div class="statgrid">' +
    '<div class="stat"><div class="k">Revenue</div><div class="v">' + money(st.rev) + '</div></div>' +
    '<div class="stat"><div class="k">Costs</div><div class="v">' + money(st.cost) + '</div></div>' +
    '<div class="stat"><div class="k">Customers</div><div class="v">' + st.served + '</div></div>' +
    '<div class="stat"><div class="k">Avg sat</div><div class="v">' + avgSat + '%</div></div>' +
    '<div class="stat"><div class="k">Reputation</div><div class="v">' + S.rep.toFixed(2) + '★</div></div>' +
    '<div class="stat"><div class="k">Skill</div><div class="v">Lv ' + S.skill + '</div></div>' +
    '</div></div>';

  h += '<div class="card"><h3>Customer Mix</h3>';
  const total = ARCH_IDS.reduce((a, k) => a + (st.demo[k] || 0), 0) || 1;
  for (const k of ARCH_IDS) {
    const n = st.demo[k] || 0, p = (n / total) * 100;
    h += '<div style="margin-bottom:6px"><div class="row between tiny"><span>' + ARCH[k].n + '</span><span>' + n + ' (' + p.toFixed(0) + '%)</span></div>' +
      '<div class="bar b"><i style="width:' + p + '%"></i></div></div>';
  }
  h += '</div>';

  h += '<div class="card"><h3>Satisfaction Drivers</h3><div class="statgrid">' +
    '<div class="stat"><div class="k">Wait</div><div class="v">' + (st.waitN ? Math.round(st.waitAcc / st.waitN) : 0) + ' s avg</div></div>' +
    '<div class="stat"><div class="k">Match</div><div class="v">' + (st.matchN ? Math.round((st.matchAcc / st.matchN) * 34) : 0) + '%</div></div>' +
    '<div class="stat"><div class="k">Hygiene</div><div class="v">' + Math.round(S.hygiene) + '%</div></div>' +
    '<div class="stat"><div class="k">Walkouts</div><div class="v">' + st.angry + '</div></div>' +
    '</div></div>';

  if (st.days.length) {
    h += '<div class="card"><h3>Daily Log</h3>';
    for (let i = st.days.length - 1; i >= Math.max(0, st.days.length - 7); i--) {
      const d = st.days[i];
      h += '<div class="row between tiny" style="padding:3px 0;border-bottom:1px solid var(--line)">' +
        '<span>Day ' + d.day + '</span><span>' + money0(d.rev) + ' rev · ' + d.served + ' served</span>' +
        '<span style="color:' + (d.rev - d.cost >= 0 ? 'var(--green)' : 'var(--red)') + '">' + money0(d.rev - d.cost) + '</span></div>';
    }
    h += '</div>';
  }

  h += '<div class="card"><h3>Save &amp; Data</h3><div class="row">' +
    '<button class="btn sm green" data-act="save">Save</button>' +
    '<button class="btn sm blue" data-act="export">Export</button>' +
    '<button class="btn sm" data-act="import">Import</button>' +
    '<button class="btn sm red" data-act="reset">Reset</button></div>' +
    '<p class="tiny">Auto-saves every 10s and at each day close.</p></div>';
  return h;
}
