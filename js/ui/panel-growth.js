/* Sweet Tycoon — the Growth panel: shop lease, campaigns, staff and upgrades. */
import { ADVERTS } from '../data/customers.js';
import { OVEN_CAPS, OVEN_NAMES, UPGRADES, upgradeCost } from '../data/world.js';
import { PHASE_HOME, SHOP_LEASE, SHOP_RENT } from '../config.js';
import { S } from '../state.js';
import { money0 } from '../utils.js';

/* oven size and oven count: bought at home (domestic sizes) or in the shop (industrial sizes, up to 4 ovens) */
function ovenCard(home) {
  const sz = S.upgrades.ovensize || 0, n = S.upgrades.ovens || 0;
  const U1 = UPGRADES.ovensize, U2 = UPGRADES.ovens;
  const ovens = home ? 1 : 1 + n;
  let h = '<div class="card"><div class="row between"><div><b>' + OVEN_NAMES[sz] + ' <span class="pill y">' + OVEN_CAPS[sz] + ' per tray</span></b>' +
    '<div class="mt">' + ovens + (ovens === 1 ? ' oven' : ' ovens') + ' · each tray holds ' + OVEN_CAPS[sz] + ' cookies or cupcakes, 1 whole cake per ' + 4 + ' slots. Bake time is the same for 1 or a full tray.</div></div>';
  if (sz >= U1.max) h += '<span class="pill g">MAX</span>';
  else if (home && sz >= U1.homeMax) h += '<span class="pill r">shop only</span>';
  else h += '<button class="btn sm gold" data-act="upgrade" data-v="ovensize">→ ' + OVEN_CAPS[sz + 1] + ' · ' + money0(upgradeCost('ovensize', sz)) + '</button>';
  h += '</div>' + (sz < U1.max ? '<div class="tiny" style="margin-top:4px">Next: ' + OVEN_NAMES[sz + 1] + (home && sz >= U1.homeMax ? ' (industrial: needs the retail shop)' : '') + '</div>' : '') + '</div>';
  h += '<div class="card"><div class="row between"><div><b>Ovens <span class="pill y">' + ovens + '/' + (U2.max + 1) + '</span></b>' +
    '<div class="mt">More ovens bake several trays at the same time. Home: 1 oven. Shop: up to 4.</div></div>' +
    (n >= U2.max ? '<span class="pill g">MAX</span>' : home ? '<span class="pill r">shop only</span>'
      : '<button class="btn sm gold" data-act="upgrade" data-v="ovens">+1 oven · ' + money0(upgradeCost('ovens', n)) + '</button>') + '</div></div>';
  return h;
}

export function panelGrowth() {
  const home = S.phase === PHASE_HOME;
  let h = '';
  if (home) {
    h += '<div class="card" style="border-color:var(--gold)"><h3>🏪 Open Retail Shop</h3>' +
      '<p>Working from home costs no rent. Phase 2: pay the lease and the street shop opens: display cases, adverts and walk-in customers all come online.</p>' +
      '<div class="statgrid" style="margin-bottom:8px"><div class="stat"><div class="k">Lease</div><div class="v">' + money0(SHOP_LEASE) + '</div></div>' +
      '<div class="stat"><div class="k">Your cash</div><div class="v">' + money0(S.cash) + '</div></div>' +
      '<div class="stat"><div class="k">Daily rent</div><div class="v">' + money0(SHOP_RENT) + '</div></div>' +
      '<div class="stat"><div class="k">Calls done</div><div class="v">' + (S.stats.callsDone || 0) + '</div></div></div>' +
      '<button class="btn wide gold" data-act="open-shop"' + (S.cash < SHOP_LEASE ? ' disabled' : '') + '>' +
      (S.cash < SHOP_LEASE ? 'Need ' + money0(SHOP_LEASE - S.cash) + ' more' : 'Open Retail Shop — ' + money0(SHOP_LEASE)) + '</button>' +
      '<p class="tiny">Baking phone orders pays 1.8× base value. No rush — calls never expire on you.</p></div>';
  } else {
    h += '<div class="card" style="border-color:var(--green)"><h3>🏪 Retail Shop · Open</h3>' +
      '<p>Walk-in customers, display cases and campaigns are live. Daily rent ' + money0(S.rentPerDay || SHOP_RENT) + ' is charged at closing time.</p></div>';
  }
  h += '<div class="h2">Marketing Campaigns</div>';
  if (home) h += '<div class="note">🔒 Adverts unlock when the retail shop opens.</div>';
  for (const k of Object.keys(ADVERTS)) {
    const A = ADVERTS[k];
    const active = S.adverts.find((a) => a.type === k);
    const roi = active ? Math.round((((S.stats.adRev[k] || 0) - A.cost) / A.cost) * 100) : null;
    h += '<div class="card"><div class="row between"><div><b>' + A.n + '</b><div class="mt">' + A.d + '</div>' +
      '<div class="mt">cost ' + money0(A.cost) + ' · ' + A.days + ' days · traffic ×' + A.vol +
      (A.margin !== 1 ? ' · margin ×' + A.margin : '') + (A.tagBoost ? ' · flavour hype' : '') + '</div></div>' +
      (active ? '<div style="text-align:right"><span class="pill g">' + active.daysLeft + 'd left</span>' +
        '<div class="mt" style="color:' + (roi >= 0 ? 'var(--green)' : 'var(--red)') + '">ROI ' + roi + '%</div></div>'
        : home ? '<span class="pill r">locked</span>'
        : '<button class="btn sm gold" data-act="advert" data-v="' + k + '">Run</button>') + '</div></div>';
  }
  h += '<div class="h2">Staff</div>';
  const STAFF = {
    cashier: { n: 'Cashier', d: 'Auto-serves the queue. Lv2 faster, Lv3 instant.', c: 80, step: 60 },
    baker: { n: 'Chocolatier', d: 'Runs extra craft slots. Lv2+ adds +1 star quality.', c: 110, step: 80 },
    cleaner: { n: 'Cleaner', d: '+12 hygiene per day, keeps fines away.', c: 70, step: 55 },
  };
  for (const k of Object.keys(STAFF)) {
    const st = STAFF[k], lvl = S.staff[k];
    h += '<div class="card"><div class="row between"><div><b>' + st.n + ' <span class="pill y">Lv ' + lvl + '</span></b><div class="mt">' + st.d + '</div></div>' +
      (home ? '<span class="pill r">shop only</span>'
        : '<button class="btn sm ' + (lvl ? 'blue' : 'gold') + '" data-act="staff" data-v="' + k + '">' + (lvl ? 'Upgrade ' + money0(st.c + st.step * lvl) : 'Hire ' + money0(st.c)) + '</button>') + '</div></div>';
  }
  h += '<div class="h2">Kitchen Equipment</div>' + ovenCard(home);
  h += '<div class="h2">Shop Upgrades</div>';
  for (const k of Object.keys(UPGRADES)) {
    if (UPGRADES[k].kitchen) continue;
    const U = UPGRADES[k], lvl = S.upgrades[k] || 0;
    const maxed = lvl >= U.max;
    h += '<div class="card"><div class="row between"><div><b>' + U.n + ' <span class="pill y">Lv ' + lvl + '</span></b><div class="mt">' + U.d + '</div></div>' +
      (maxed ? '<span class="pill g">MAX</span>'
        : home ? '<span class="pill r">shop only</span>'
        : '<button class="btn sm ' + (lvl ? 'blue' : 'gold') + '" data-act="upgrade" data-v="' + k + '">' + money0(upgradeCost(k, lvl)) + '</button>') + '</div></div>';
  }
  return h;
}
