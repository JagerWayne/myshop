/* ==================================================================
   UI — tabs, panels, modals, recipe creator, scene builder
   ================================================================== */
const TABS = [
  { id: 'counter', ic: '🍬', n: 'Counter' },
  { id: 'kitchen', ic: '🍳', n: 'Kitchen' },
  { id: 'market', ic: '🧺', n: 'Market' },
  { id: 'growth', ic: '📈', n: 'Growth' },
  { id: 'ledger', ic: '📒', n: 'Ledger' },
];
let activeTab = 'counter';

/* ---------- tiny helpers ---------- */
function esc(s) { return String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }
const urlCache = new Map();
function iconURL(recipe, size) {
  const key = recipe.id + ':' + size + ':' + recipe.tier;
  if (urlCache.has(key)) return urlCache.get(key);
  const u = sweetIcon(recipe, size || 72).toDataURL();
  urlCache.set(key, u);
  return u;
}
function toast(msg) {
  const t = document.createElement('div');
  t.className = 'toast'; t.textContent = msg;
  document.getElementById('toast').appendChild(t);
  setTimeout(() => { t.style.transition = 'opacity .3s'; t.style.opacity = '0'; setTimeout(() => t.remove(), 320); }, 1900);
}
function notify(msg) {
  const n = document.getElementById('notif');
  const d = document.createElement('div');
  d.className = 'notif-item'; d.textContent = msg;
  n.appendChild(d);
  setTimeout(() => { d.style.transition = 'opacity .4s'; d.style.opacity = '0'; setTimeout(() => d.remove(), 420); }, 2400);
  while (n.children.length > 3) n.removeChild(n.firstChild);
}

/* ---------- modal ---------- */
function openModal(html) {
  const m = document.getElementById('modal'), c = document.getElementById('modalCard');
  c.innerHTML = html; m.classList.remove('hidden');
}
function closeModal() { document.getElementById('modal').classList.add('hidden'); }
document.addEventListener('click', (e) => {
  if (e.target.id === 'modal') closeModal();
});

/* ==================================================================
   TABS + PANELS
   ================================================================== */
function renderTabs() {
  const el = document.getElementById('tabs');
  const queueN = S.customers.filter((c) => c.state === 'queue').length;
  const offerN = S.offers.length;
  el.innerHTML = TABS.map((t) => {
    let badge = '';
    if (t.id === 'counter' && queueN) badge = '<span class="badge">' + queueN + '</span>';
    if (t.id === 'counter' && offerN) badge = '<span class="badge">' + offerN + '</span>';
    if (t.id === 'kitchen' && S.queue.length) badge = '<span class="badge">' + S.queue.length + '</span>';
    return '<button class="tab' + (t.id === activeTab ? ' on' : '') + '" data-act="tab" data-v="' + t.id + '">' +
      '<span class="ic">' + t.ic + '</span><span>' + t.n + '</span>' + badge + '</button>';
  }).join('');
}
function renderPanel(scrollTop) {
  const p = document.getElementById('panel');
  const fn = { counter: panelCounter, kitchen: panelKitchen, market: panelMarket, growth: panelGrowth, ledger: panelLedger }[activeTab];
  p.innerHTML = fn();
  p.scrollTop = scrollTop === undefined ? 0 : scrollTop;
  renderTabs();
}
function refresh() { renderPanel(); updateHUD(); }

/* ---------- shared: phone order board ---------- */
function phoneBoard() {
  const calls = activeCalls();
  let h = '<div class="card"><h3>📞 Phone Orders <span class="pill ' + (calls.length ? 'y' : '') + '">' + calls.length + ' call' + (calls.length === 1 ? '' : 's') + '</span></h3>';
  if (!calls.length) h += '<div class="empty">No calls on the board. The phone rings when a new order comes in — nothing is rushed.</div>';
  for (const o of calls) {
    const ready = !!callMatch(o);
    h += '<div class="item"><div class="ic" style="display:flex;align-items:center;justify-content:center;font-size:20px">📦</div>' +
      '<div class="bd"><div class="nm">' + esc(o.title) + ' <span class="pill v">' + o.tier + '★+</span></div>' +
      '<div class="mt">' + o.tag + ' · <span class="pill g">No Rush</span> · by Day ' + o.due + '</div>' +
      '<div class="mt" style="color:var(--gold)">Pays ' + money(o.pay) + '</div>' +
      (ready ? '' : '<div class="mt" style="color:var(--violet)">Bake ' + o.qty + '× a ' + o.tier + '★+ ' + o.tag + ' sweet</div>') + '</div>' +
      '<button class="btn sm ' + (ready ? 'green' : '') + '" data-act="deliver-phone" data-v="' + o.id + '"' + (ready ? '' : ' disabled') + '>Deliver Order</button></div>';
  }
  h += '</div>';
  return h;
}
function showCallsModal() {
  openModal('<h2>📞 Phone Orders</h2>' + phoneBoard() +
    '<div class="sep"></div><button class="btn wide" data-act="close-modal">Back to the kitchen</button>');
}

/* ---------- COUNTER ---------- */
function panelCounter() {
  const home = S.phase === PHASE_HOME;
  const W = S.caseSlots.length;
  const queue = S.customers.filter((c) => c.state === 'queue');
  const listed = S.recipes.filter((r) => S.caseSlots.includes(r.id));
  let h = '';

  h += phoneBoard();

  if (home) {
    h += '<div class="card" style="border-color:#8a5a1e"><h3>🏪 Retail Counter · Locked</h3>' +
      '<p>Your display cases, adverts and walk-in customers unlock when you open the retail shop.</p>' +
      '<button class="btn wide gold" data-act="open-shop">Open Retail Shop — ' + money0(SHOP_LEASE) + ' lease</button>' +
      '<p class="tiny">Currently ' + money0(S.cash) + ' in the tin. Bake phone orders to raise the lease money.</p></div>';
    return h;
  }

  h += '<div class="card"><h3>Queue <span class="pill ' + (queue.length ? 'y' : '') + '">' + queue.length + ' waiting</span></h3>';
  if (!queue.length) h += '<div class="empty">No customers yet. They arrive as reputation & adverts grow.</div>';
  for (const c of queue) {
    const pat = clamp(c.patience / c.maxPatience, 0, 1);
    const craving = c.craving.map((t) => '<span class="pill v">' + t + '</span>').join(' ');
    h += '<div class="queue-item"><div class="av"><img src="' + customerDataURL(c.arch) + '" alt=""></div>' +
      '<div class="bd"><div class="nm">' + ARCH[c.arch].n + ' <span class="pill b">x' + c.qty + '</span> ' +
      '<span class="pill ' + (c.tier >= 3 ? 'v' : '') + '">need ' + c.tier + '★</span></div>' +
      '<div class="mt">' + craving + ' · budget ' + money(c.budget) + '</div>' +
      '<div class="qbar"><i style="width:' + (pat * 100) + '%"></i></div></div>' +
      '<button class="btn sm pri" data-act="serve" data-v="' + c.id + '">Serve</button></div>';
  }
  h += '<div class="row between" style="margin-top:8px">' +
    '<span class="kv">Auto-cashier ' + (S.staff.cashier ? 'Lv' + S.staff.cashier : 'not hired') + '</span>' +
    '<button class="btn sm ' + (S.settings.autoCashier ? 'gold' : '') + '" data-act="autocash">' + (S.settings.autoCashier ? 'ON' : 'OFF') + '</button></div>';
  h += '</div>';

  if (S.offers.length) {
    h += '<div class="card"><h3>Special Orders</h3>';
    for (const o of S.offers) {
      h += '<div class="item"><div class="ic">📋</div><div class="bd"><div class="nm">' + esc(o.title) + '</div>' +
        '<div class="mt">' + o.qty + 'x · ' + o.tier + '★+ · ' + o.tag + ' · due Day ' + o.due + '</div>' +
        '<div class="mt" style="color:var(--gold)">Payout ' + money(o.pay) + ' <span class="pill y">2.5×</span></div></div>' +
        '<button class="btn sm gold" data-act="accept-offer" data-v="' + o.id + '">Accept</button></div>';
    }
    h += '</div>';
  }
  if (S.contracts.length) {
    h += '<div class="card"><h3>Active Contracts</h3>';
    for (const o of S.contracts) {
      const ready = canDeliver(o);
      h += '<div class="item"><div class="ic">🤝</div><div class="bd"><div class="nm">' + esc(o.title) + '</div>' +
        '<div class="mt">' + o.qty + 'x ' + o.tier + '★ ' + o.tag + ' · due Day ' + o.due +
        (ready ? ' <span class="pill g">ready</span>' : ' <span class="pill r">need stock</span>') + '</div></div>' +
        '<button class="btn sm ' + (ready ? 'green' : '') + '" data-act="deliver" data-v="' + o.id + '"' + (ready ? '' : ' disabled') + '>Deliver</button></div>';
    }
    h += '</div>';
  }

  h += '<div class="h2">Display Case (' + W + ' slots)</div><div class="card"><div class="grid3">';
  for (let i = 0; i < W; i++) {
    const rid = S.caseSlots[i];
    const r = rid ? S.recipes.find((x) => x.id === rid) : null;
    h += '<button class="chipbtn" style="min-height:74px;flex-direction:column;display:flex;align-items:center;justify-content:center;gap:3px" data-act="slot" data-v="' + i + '">' +
      (r ? '<img src="' + iconURL(r, 40) + '" style="width:34px;height:34px;border-radius:8px">' + '<span style="font-size:9px">' + esc(r.name.slice(0, 14)) + '</span>'
         : '<span style="font-size:18px">➕</span><span style="font-size:9px">slot ' + (i + 1) + '</span>') + '</button>';
  }
  h += '</div><button class="btn wide blue" style="margin-top:8px" data-act="autofill">Auto-fill empty slots with stocked sweets</button>' +
    '<p class="tiny" style="margin-top:6px">Each slot holds up to 24 units. Overflow moves to the pantry and can only fill catering contracts.</p></div>';

  h += '<div class="h2">Pricing</div>';
  if (!listed.length) h += '<div class="empty">Put sweets in the display case to price them.</div>';
  for (const r of listed) {
    const el = elasticity(r);
    const st = S.stock[r.id] || { qty: 0, fresh: 100 };
    h += '<div class="card"><div class="row between"><div class="row" style="gap:8px">' +
      '<img src="' + iconURL(r, 44) + '" style="width:40px;height:40px;border-radius:10px">' +
      '<div><div class="nm" style="font-size:13px;font-weight:800">' + esc(r.name) + '</div>' +
      '<div class="mt">' + r.tier + '★ · stock ' + st.qty + ' · fresh ' + st.fresh + '%</div></div></div>' +
      '<div style="text-align:right"><div style="font-weight:800;color:var(--gold)">' + money(priceOf(r)) + '</div>' +
      '<div class="pill ' + el.cls + '">' + el.label + ' ' + (el.pct > 0 ? '+' + el.pct + '%' : '') + '</div></div></div>' +
      '<input type="range" min="0.5" max="2.5" step="0.05" value="' + (S.prices[r.id] || 1) + '" data-act="price" data-v="' + r.id + '">' +
      '<div class="row between tiny"><span>0.5×</span><span>1× base ' + money(r.bv) + '</span><span>2.5×</span></div></div>';
  }
  return h;
}

/* ---------- KITCHEN ---------- */
function panelKitchen() {
  let h = '';
  h += '<div class="card"><h3>Batch size <span class="pill y">' + CFG.batch + ' units</span></h3><div class="row">' +
    [1, 3, 5, 10, 12].map((n) => '<button class="chipbtn' + (CFG.batch === n ? ' on' : '') + '" data-act="batch" data-v="' + n + '">' + n + '</button>').join('') +
    '</div><p>Queue slots: ' + jobSlots() + ' · assist baker levels: ' + S.staff.baker + '</p></div>';

  h += '<div class="card"><h3>Craft Queue</h3>';
  if (!S.queue.length) h += '<div class="empty">Queue empty. Tap CRAFT below to start a batch.</div>';
  for (const j of S.queue) {
    const r = S.recipes.find((x) => x.id === j.rid);
    const p = clamp(j.prog / j.total, 0, 1);
    h += '<div style="margin-bottom:9px"><div class="row between"><b style="font-size:12px">' + esc(r ? r.name : '?') + ' ×' + j.qty + '</b>' +
      '<span class="pill ' + (j.rush ? 'r' : 'b') + '">' + (j.rush ? 'RUSH' : 'normal') + ' ' + Math.round(p * 100) + '%</span></div>' +
      '<div class="bar ' + (j.rush ? 'r' : '') + '"><i style="width:' + (p * 100) + '%"></i></div></div>';
  }
  h += '</div>';

  h += '<div class="h2">Recipes (' + S.recipes.length + ')</div>';
  for (const r of S.recipes) {
    const st = S.stock[r.id] || { qty: 0, fresh: 100 };
    const tech = r.techniques.map((t) => '<span class="pill v">' + TECH[t].n + '</span>').join(' ');
    const have = haveIngredients(r, CFG.batch);
    h += '<div class="item"><img class="ic" src="' + iconURL(r, 44) + '" alt="">' +
      '<div class="bd"><div class="nm">' + esc(r.name) + ' <span class="pill y">' + r.tier + '★</span>' +
      (st.qty ? '<span class="pill g">stock ' + st.qty + '</span>' : '') +
      (S.pantry && S.pantry[r.id] ? '<span class="pill b">pantry ' + S.pantry[r.id] + '</span>' : '') + '</div>' +
      '<div class="mt">' + r.tags.map((t) => '<span class="pill">' + t + '</span>').join(' ') + '</div>' +
      '<div class="mt">cost ' + money(r.cost * CFG.batch) + ' · ' + r.prepTime + 'min · shelf ' + r.shelfLife + 'd · appeal ' + r.appeal + '</div>' +
      (tech ? '<div class="mt">' + tech + '</div>' : '') +
      '<div class="row" style="margin-top:6px">' +
      '<button class="btn sm ' + (have ? 'green' : '') + '" data-act="craft" data-v="' + r.id + '"' + (have ? '' : ' disabled') + '>Craft ×' + CFG.batch + '</button>' +
      '<button class="btn sm red" data-act="craft-rush" data-v="' + r.id + '"' + (have ? '' : ' disabled') + '>Rush</button>' +
      '<button class="btn sm" data-act="tech" data-v="' + r.id + '">Techniques</button></div>' +
      '</div></div>';
  }
  h += '<button class="btn wide gold" data-act="new-recipe">+ Create New Sweet</button>';
  return h;
}

/* ---------- MARKET ---------- */
function panelMarket() {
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
      '<div class="bd"><div class="nm">' + ING[id].n + (ING[id].base ? ' <span class="pill">base</span>' : ING[id].flav ? ' <span class="pill v">flavour</span>' : ' <span class="pill b">coating</span>') + '</div>' +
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

/* ---------- GROWTH ---------- */
function panelGrowth() {
  const home = S.phase === PHASE_HOME;
  let h = '';
  if (home) {
    h += '<div class="card" style="border-color:#8a6a1e"><h3>🏪 Open Retail Shop</h3>' +
      '<p>Phase 2. Pay the lease and the street shop opens: display cases, adverts and walk-in customers all come online.</p>' +
      '<div class="statgrid" style="margin-bottom:8px"><div class="stat"><div class="k">Lease</div><div class="v">' + money0(SHOP_LEASE) + '</div></div>' +
      '<div class="stat"><div class="k">Your cash</div><div class="v">' + money0(S.cash) + '</div></div>' +
      '<div class="stat"><div class="k">Daily rent</div><div class="v">' + money0(SHOP_RENT) + '</div></div>' +
      '<div class="stat"><div class="k">Calls done</div><div class="v">' + (S.stats.callsDone || 0) + '</div></div></div>' +
      '<button class="btn wide gold" data-act="open-shop"' + (S.cash < SHOP_LEASE ? ' disabled' : '') + '>' +
      (S.cash < SHOP_LEASE ? 'Need ' + money0(SHOP_LEASE - S.cash) + ' more' : 'Open Retail Shop — ' + money0(SHOP_LEASE)) + '</button>' +
      '<p class="tiny">Baking phone orders pays 1.8× base value. No rush — calls never expire on you.</p></div>';
  } else {
    h += '<div class="card" style="border-color:#2f7a52"><h3>🏪 Retail Shop · Open</h3>' +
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
  h += '<div class="h2">Shop Upgrades</div>';
  for (const k of Object.keys(UPGRADES)) {
    const U = UPGRADES[k], lvl = S.upgrades[k] || 0;
    const maxed = lvl >= U.max;
    h += '<div class="card"><div class="row between"><div><b>' + U.n + ' <span class="pill y">Lv ' + lvl + '</span></b><div class="mt">' + U.d + '</div></div>' +
      (maxed ? '<span class="pill g">MAX</span>'
        : home ? '<span class="pill r">shop only</span>'
        : '<button class="btn sm ' + (lvl ? 'blue' : 'gold') + '" data-act="upgrade" data-v="' + k + '">' + money0(U.base + U.step * lvl) + '</button>') + '</div></div>';
  }
  return h;
}

/* ---------- LEDGER ---------- */
function panelLedger() {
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

/* ==================================================================
   MODALS
   ================================================================== */
function showDaySummary(s, missed) {
  const net = s.net;
  openModal(
    '<h2>Day ' + s.day + ' Closed</h2>' +
    '<div class="statgrid">' +
    '<div class="stat"><div class="k">Revenue</div><div class="v" style="color:var(--green)">' + money(s.rev) + '</div></div>' +
    '<div class="stat"><div class="k">Materials</div><div class="v" style="color:var(--red)">' + money(s.cost) + '</div></div>' +
    '<div class="stat"><div class="k">Wages</div><div class="v" style="color:var(--red)">' + money(s.wages) + '</div></div>' +
    '<div class="stat"><div class="k">Net</div><div class="v" style="color:' + (net >= 0 ? 'var(--green)' : 'var(--red)') + '">' + money(net) + '</div></div>' +
    '</div><div class="sep"></div>' +
    '<div class="row">' +
    (s.phase === PHASE_HOME
      ? '<span class="pill g">phone orders ' + (s.calls || 0) + '</span><span class="pill v">home kitchen</span>'
      : '<span class="pill g">served ' + s.served + '</span><span class="pill r">walkouts ' + s.angry + '</span>' +
        '<span class="pill b">satisfaction ' + s.sat + '%</span><span class="pill y">discount-bin ' + money0(s.discount) + '</span>') +
    (s.rent ? '<span class="pill r">rent ' + money0(s.rent) + '</span>' : '') +
    '<span class="pill r">waste ' + money0(s.waste) + '</span></div>' +
    (missed && missed.length ? '<p style="color:var(--red)">Missed ' + missed.length + ' contract deadline — reputation hit.</p>' : '') +
    (S.marketEvent ? '<p>Tomorrow: <b>' + S.marketEvent.n + '</b> — ' + S.marketEvent.d + '</p>' : '') +
    '<div class="sep"></div><button class="btn wide gold" data-act="close-modal">Open Day ' + (S.day + 1) + '</button>'
  );
}

const RC = { base: null, flavors: [], coat: null, name: '' };
function showRecipeCreator() {
  RC.base = null; RC.flavors = []; RC.coat = null; RC.name = '';
  renderCreator();
}
function renderCreator() {
  const preview = RC.base ? calcRecipe(RC.base, RC.flavors, RC.coat || 'powder', []) : null;
  let h = '<h2>Recipe Creator Lab</h2>';
  h += '<label class="lb">1 · Base (required)</label><div class="slots">';
  for (const id of BASE_IDS) h += '<button class="chipbtn' + (RC.base === id ? ' on' : '') + '" data-act="rc-base" data-v="' + id + '">' + ING[id].n + '</button>';
  h += '</div>';
  h += '<label class="lb">2 · Flavour / mix-in (up to 2)</label><div class="slots">';
  for (const id of FLAV_IDS) h += '<button class="chipbtn' + (RC.flavors.includes(id) ? ' on' : '') + '" data-act="rc-flav" data-v="' + id + '">' + ING[id].n + '</button>';
  h += '</div>';
  h += '<label class="lb">3 · Finish / coating (1)</label><div class="slots">';
  for (const id of COAT_IDS) h += '<button class="chipbtn gold' + (RC.coat === id ? ' on' : '') + '" data-act="rc-coat" data-v="' + id + '">' + ING[id].n + '</button>';
  h += '</div>';
  h += '<label class="lb">4 · Name (optional)</label><input type="text" id="rcName" maxlength="26" placeholder="' + (preview ? preview.name : 'auto-generated') + '" value="' + esc(RC.name) + '">';
  if (preview) {
    h += '<div class="sep"></div><div class="item"><img class="ic" src="' + iconURL(preview, 44) + '" alt="">' +
      '<div class="bd"><div class="nm">' + esc(RC.name || preview.name) + '</div>' +
      '<div class="mt">' + preview.tags.map((t) => '<span class="pill">' + t + '</span>').join(' ') + '</div>' +
      '<div class="mt">cost ' + money(preview.cost) + ' · prep ' + preview.prepTime + 'min · shelf ' + preview.shelfLife + 'd · appeal ' + preview.appeal + '</div>' +
      '<div class="mt">base value ' + money(preview.bv) + '</div></div></div>';
  }
  h += '<div class="sep"></div><div class="row"><button class="btn wide gold" style="flex:1" data-act="rc-create"' + (RC.base ? '' : ' disabled') + '>Create Sweet</button>' +
    '<button class="btn" data-act="close-modal">Cancel</button></div>';
  openModal(h);
}

function showTechniquePicker(rid) {
  const r = S.recipes.find((x) => x.id === rid);
  if (!r) return;
  let h = '<h2>Techniques · ' + esc(r.name) + '</h2><p class="tiny">Skill level ' + S.skill + ' · max 3 techniques per recipe</p>';
  for (const k of TECH_IDS) {
    const T = TECH[k];
    const on = r.techniques.includes(k);
    const locked = S.skill < T.skill;
    const need = T.need && !S.upgrades[T.need];
    const needName = T.need === 'freezer' ? 'Freezer Unit' : 'Shop Decor';
    h += '<div class="card"><div class="row between"><div><b>' + T.n + '</b><div class="mt">' + T.d + '</div>' +
      '<div class="mt">+tier ' + T.tier + ' · shelf ×' + T.shelf + ' · time ×' + T.time + ' · risk ' + Math.round(T.risk * 100) + '%' +
      (T.need ? ' · needs ' + needName : '') + '</div></div>' +
      (locked ? '<span class="pill r">skill ' + T.skill + '</span>'
        : need ? '<span class="pill r">need upgrade</span>'
        : '<button class="btn sm ' + (on ? 'red' : 'green') + '" data-act="toggle-tech" data-v="' + k + '" data-r="' + rid + '">' + (on ? 'Remove' : 'Apply ' + money0(T.cost)) + '</button>') +
      '</div></div>';
  }
  h += '<button class="btn wide" data-act="close-modal">Done</button>';
  openModal(h);
}

function showSlotPicker(slot) {
  const used = S.caseSlots.filter((x) => x && x !== S.caseSlots[slot]);
  let h = '<h2>Display Slot ' + (slot + 1) + '</h2><div class="slots">';
  for (const r of S.recipes) {
    if (used.includes(r.id)) continue;
    const st = S.stock[r.id];
    h += '<button class="chipbtn' + (S.caseSlots[slot] === r.id ? ' on' : '') + '" data-act="assign-slot" data-v="' + r.id + '" data-s="' + slot + '">' +
      (st && st.qty ? '' : '⚠ ') + esc(r.name.slice(0, 16)) + ' (' + r.tier + '★)</button>';
  }
  h += '</div><div class="sep"></div><div class="row"><button class="btn wide" data-act="assign-slot" data-v="" data-s="' + slot + '">Clear slot</button>' +
    '<button class="btn" data-act="close-modal">Close</button></div>';
  openModal(h);
}

/* ==================================================================
   ACTIONS
   ================================================================== */
function onAction(act, el) {
  const v = el.getAttribute('data-v');
  switch (act) {
    case 'tab': activeTab = v; Audio.click(); renderPanel(); break;
    case 'speed': S.speed = +v; Audio.click(); renderTabs(); updateHUD(); break;
    case 'audio': { const on = Audio.toggleBgm(); toast(on ? 'Music on' : 'Music off'); updateHUD(); break; }
    case 'batch': CFG.batch = +v; renderPanel(); break;
    case 'serve': { const c = S.customers.find((x) => x.id === v); if (c) serveCustomer(c); refresh(); break; }
    case 'autocash': {
      if (!S.staff.cashier) { toast('Hire a Cashier in Growth tab'); Audio.bad(); break; }
      S.settings.autoCashier = !S.settings.autoCashier; renderPanel(); break;
    }
    case 'price': break; // handled by input listener
    case 'slot': showSlotPicker(+v); break;
    case 'autofill': {
      const stocked = S.recipes.filter((r) => S.stock[r.id] && S.stock[r.id].qty > 0 && !S.caseSlots.includes(r.id));
      let n = 0;
      for (let i = 0; i < S.caseSlots.length && n < stocked.length; i++) {
        if (!S.caseSlots[i]) { S.caseSlots[i] = stocked[n++].id; }
      }
      toast(n ? n + ' sweets displayed' : 'No stock to display');
      refresh(); break;
    }
    case 'assign-slot': {
      const slot = +el.getAttribute('data-s');
      S.caseSlots[slot] = v || null;
      closeModal(); refresh(); break;
    }
    case 'accept-offer': {
      const o = S.offers.find((x) => x.id === v);
      if (o) { S.contracts.push(o); S.offers = S.offers.filter((x) => x.id !== v); toast('Contract accepted'); Audio.good(); }
      refresh(); break;
    }
    case 'deliver': { deliverContract(S.contracts.find((x) => x.id === v)); refresh(); break; }
    case 'craft': { const r = S.recipes.find((x) => x.id === v); if (r) queueCraft(r, CFG.batch, false); refresh(); break; }
    case 'craft-rush': { const r = S.recipes.find((x) => x.id === v); if (r) queueCraft(r, CFG.batch, true); refresh(); break; }
    case 'tech': showTechniquePicker(v); break;
    case 'toggle-tech': {
      const rid = el.getAttribute('data-r');
      const r = S.recipes.find((x) => x.id === rid);
      const T = TECH[v];
      if (!r) break;
      const i = r.techniques.indexOf(v);
      if (i >= 0) { r.techniques.splice(i, 1); refreshRecipe(r); }
      else {
        if (r.techniques.length >= 3) { toast('Max 3 techniques'); Audio.bad(); break; }
        if (S.skill < T.skill) { toast('Skill too low'); Audio.bad(); break; }
        if (T.need && !S.upgrades[T.need]) { toast('Missing upgrade'); Audio.bad(); break; }
        if (S.cash < T.cost) { toast('Not enough cash'); Audio.bad(); break; }
        S.cash -= T.cost; S.stats.cost += T.cost; S.stats.dayCost += T.cost;
        r.techniques.push(v); refreshRecipe(r);
      }
      showTechniquePicker(rid); refresh(); break;
    }
    case 'new-recipe': showRecipeCreator(); break;
    case 'rc-base': RC.base = v; renderCreator(); break;
    case 'rc-flav': {
      const i = RC.flavors.indexOf(v);
      if (i >= 0) RC.flavors.splice(i, 1);
      else { if (RC.flavors.length >= 2) { toast('Max 2 flavours'); Audio.bad(); } else RC.flavors.push(v); }
      renderCreator(); break;
    }
    case 'rc-coat': RC.coat = RC.coat === v ? null : v; renderCreator(); break;
    case 'rc-create': {
      if (!RC.base) break;
      const nm = (document.getElementById('rcName').value || '').trim();
      const r = calcRecipe(RC.base, RC.flavors, RC.coat || 'powder', [], nm || undefined);
      S.recipes.push(r); S.prices[r.id] = 1;
      closeModal(); refresh(); toast('Created: ' + r.name); Audio.good(); break;
    }
    case 'open-shop': {
      if (S.phase === PHASE_SHOP) { toast('Shop already open'); break; }
      if (!openRetailShop()) break;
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
      break;
    }
    case 'deliver-phone': {
      const o = activeCalls().find((x) => x.id === v);
      if (o) { deliverPhoneOrder(o); refresh(); }
      break;
    }
    case 'calls': showCallsModal(); break;
    case 'close-modal': closeModal(); break;
    case 'buy-retail': buyNow(v, 1); refresh(); break;
    case 'buy-wholesale': buyWholesale(v, 20); refresh(); break;
    case 'supplier': {
      if (S.cash < 150) { toast('Not enough cash'); Audio.bad(); break; }
      S.cash -= 150; S.stats.cost += 150; S.stats.dayCost += 150;
      S.supplier = { daysLeft: 7 }; toast('Supplier contract signed (7 days)');
      Audio.good(); refresh(); break;
    }
    case 'advert': {
      const A = ADVERTS[v];
      if (S.cash < A.cost) { toast('Not enough cash'); Audio.bad(); break; }
      S.cash -= A.cost; S.stats.adSpend += A.cost; S.stats.dayAd += A.cost;
      const tag = (v === 'social' || v === 'influencer') ? pick(FLAV_IDS) : null;
      S.adverts.push({ type: v, daysLeft: A.days, tag });
      toast(A.n + ' running — ' + A.days + ' days');
      Audio.good(); refresh(); break;
    }
    case 'staff': {
      const base = { cashier: [80, 60], baker: [110, 80], cleaner: [70, 55] }[v];
      const lvl = S.staff[v];
      const cost = base[0] + base[1] * lvl;
      if (S.cash < cost) { toast('Not enough cash'); Audio.bad(); break; }
      S.cash -= cost; S.stats.cost += cost; S.stats.dayCost += cost;
      S.staff[v] = lvl + 1;
      if (v === 'cashier' && lvl === 0) S.settings.autoCashier = true;
      toast('Hired / upgraded');
      Audio.good(); refresh(); break;
    }
    case 'upgrade': {
      const U = UPGRADES[v];
      const lvl = S.upgrades[v] || 0;
      if (lvl >= U.max) { toast('Max level'); Audio.bad(); break; }
      const cost = U.base + U.step * lvl;
      if (S.cash < cost) { toast('Not enough cash'); Audio.bad(); break; }
      S.cash -= cost; S.stats.cost += cost; S.stats.dayCost += cost;
      S.upgrades[v] = lvl + 1;
      if (v === 'case') {
        S.caseSlots.push(null, null);
      }
      if (v === 'decor') { /* ambiance up */ }
      toast(U.n + ' upgraded to Lv ' + (lvl + 1));
      Audio.good(); refresh(); break;
    }
    case 'save': toast(saveGame() ? 'Saved' : 'Save failed'); break;
    case 'export': exportSave(); break;
    case 'import': {
      const inp = document.createElement('input');
      inp.type = 'file'; inp.accept = 'application/json';
      inp.onchange = () => {
        const f = inp.files[0]; if (!f) return;
        const rd = new FileReader();
        rd.onload = () => {
          try { importSave(rd.result); refresh(); toast('Imported'); }
          catch (e) { toast('Bad file'); }
        };
        rd.readAsText(f);
      };
      inp.click(); break;
    }
    case 'reset': {
      nkConfirm('RESET THE SHOP?', 'All progress is lost. This cannot be undone.', 'RESET').then((ok) => {
        if (ok) { resetGame(); refresh(); toast('New shop opened'); }
      });
      break;
    }
  }
}

/* ---------- HUD ---------- */
function updateHUD() {
  document.getElementById('chipCash').textContent = money0(S.cash);
  document.getElementById('chipRep').textContent = '★ ' + S.rep.toFixed(1);
  document.getElementById('chipClock').textContent = 'Day ' + S.day + ' · ' + clockStr(S.clock);
  const home = S.phase === PHASE_HOME;
  const phaseChip = document.getElementById('chipPhase');
  if (phaseChip) {
    phaseChip.innerHTML = home ? '🏠 HOME' : '🏪 SHOP';
    phaseChip.className = 'chip ' + (home ? 'rep' : 'money');
    phaseChip.style.display = home ? '' : 'none';   // shop phase is obvious from the storefront
  }
  const callChip = document.getElementById('chipCalls');
  if (callChip) {
    const n = activeCalls().length;
    callChip.innerHTML = '📞 ' + n;
    callChip.className = 'chip tap ' + (n ? 'money' : '');
    callChip.style.display = n ? '' : 'none';
  }
  const net = S.stats.dayRev - S.stats.dayCost - S.stats.dayWages - S.stats.dayAd - S.stats.dayRent;
  const t = document.getElementById('tickProfit');
  t.innerHTML = 'P&amp;L <b class="' + (net < 0 ? 'neg' : '') + '">' + (net >= 0 ? '+' : '') + money0(net) + '</b>';
  const w = WEATHER[S.weather] || WEATHER.cloud;
  const rush = isRushHour();
  document.getElementById('tickWeather').innerHTML = w.icon + ' ' + w.n +
    (S.trend ? ' <span class="pill v">' + S.trend + '</span>' : '') +
    (rush ? ' <span class="pill r">' + (S.clock < 14 * 60 ? 'LUNCH RUSH' : 'AFTER-SCHOOL') + '</span>' : '');
  const hygChip = document.getElementById('tickHyg');
  if (hygChip) {
    hygChip.textContent = 'Hyg ' + Math.round(S.hygiene) + '%';
    hygChip.style.display = home ? 'none' : '';   // hygiene is a shop metric
  }
  document.getElementById('chipAudio').textContent = Audio.isBgm() ? '♫' : '♪';
  const sp = document.querySelectorAll('#speedBox button');
  sp.forEach((b) => b.classList.toggle('on', +b.getAttribute('data-v') === S.speed));
  if (S.event) document.getElementById('tickWeather').innerHTML += ' <span class="pill y">' + S.event.n + '</span>';
}

/* ==================================================================
   SCENE BUILDER — assembles the draw list for Three.js / 2D
   ================================================================== */
const custURL = new Map();
function customerDataURL(arch) {
  if (!custURL.has(arch)) custURL.set(arch, customerCanvas(arch, 44, 58).toDataURL());
  return custURL.get(arch);
}
const priceLabelCache = new Map();
function priceLabelCanvas(text) {
  if (!priceLabelCache.has(text)) priceLabelCache.set(text, textCanvas(text, '#ffd45e', 13, 56, 20));
  return priceLabelCache.get(text);
}
let homePhoneRect = null;
function buildHomeScene() {
  const list = [];
  const W = stageW(), H = stageH();
  const hudH = View.hudHeight();
  const back = View.homeCanvas();
  if (back) list.push({ canvas: back, x: W / 2, y: H / 2, w: W, h: H, z: 0 });

  // oven — glows while a batch is baking
  const baking = S.queue.some((j) => j.state === 'running');
  const ow = Math.min(140, W * 0.36), oh = Math.round(ow * 0.92);
  list.push({ canvas: ovenCanvas(ow, oh, baking), x: W * 0.25, y: H - 34 - oh / 2, w: ow, h: oh, z: 2 });

  // cooling rack with the actual baked goods
  const items = S.recipes
    .filter((r) => S.stock[r.id] && S.stock[r.id].qty > 0)
    .map((r) => ({ id: r.id, qty: S.stock[r.id].qty, icon: sweetIcon(r, 30) }))
    .slice(0, 6);
  const rw = Math.min(132, W * 0.34), rh = Math.round(rw * 0.78);
  list.push({ canvas: rackCanvas(rw, rh, items), x: W * 0.72, y: H - 30 - rh / 2, w: rw, h: rh, z: 2 });

  // phone on the bench — rings when a call comes in
  const ring = S.lastCallAt !== undefined && (S.clock - S.lastCallAt) < 45;
  const pw = Math.min(70, W * 0.19), ph = Math.round(pw * 0.78);
  const px = W * 0.47, py = H - 26 - ph / 2;
  list.push({ canvas: phoneCanvas(pw, ph, ring), x: px, y: py, w: pw, h: ph, z: 3 });
  homePhoneRect = { x: px, y: py, w: pw, h: ph };

  for (const p of FX) {
    list.push({ canvas: p.canvas, x: p.x, y: p.y, w: p.canvas.width, h: p.canvas.height, alpha: clamp(p.life / p.max, 0, 1), z: 6 });
  }
  return list;
}
function buildScene() {
  if (S.phase === PHASE_HOME) return buildHomeScene();
  const list = [];
  const W = stageW(), H = stageH();
  const hudH = View.hudHeight();
  const slotsN = Math.max(1, S.caseSlots.length);
  const jw0 = Math.min(70, (W - 20) / slotsN);
  const jh0 = Math.min(92, jw0 * 1.25);
  // shelf row sits directly under the HUD, wall grows to fit
  const shelfY = Math.round(hudH + 30 + jh0 / 2);
  const wallH = Math.round(Math.max(H * 0.62, shelfY + jh0 / 2 + 12));
  const counterY = wallH + Math.round(H * 0.16) / 2;

  // room backdrop (wall + floor)
  if (wallCanvas) list.push({ canvas: wallCanvas, x: W / 2, y: H / 2, w: W, h: H, z: 0 });
  if (counterCanvas) list.push({ canvas: counterCanvas, x: W / 2, y: counterY, w: W, h: Math.round(H * 0.16), z: 2 });

  // display case jars on the wall shelf
  const slots = S.caseSlots.length;
  const jw = jw0;
  for (let i = 0; i < slots; i++) {
    const rid = S.caseSlots[i];
    const r = rid ? S.recipes.find((x) => x.id === rid) : null;
    const st = r && S.stock[r.id] ? S.stock[r.id] : null;
    const fill = st ? clamp(st.qty / 12, 0.05, 1) : 0;
    const jh = jh0;
    list.push({ canvas: jarCanvas(r, fill, Math.round(jw), Math.round(jh)), x: (W / slots) * (i + 0.5), y: shelfY, w: jw, h: jh, z: 1 });
    if (r) {
      const price = priceOf(r);
      list.push({ canvas: priceLabelCanvas('$' + price.toFixed(1)), x: (W / slots) * (i + 0.5), y: shelfY + jh * 0.58, w: 56, h: 20, z: 3 });
    }
  }

  // customers
  for (const c of S.customers) {
    const ch = 62, cw = 46;
    const bob = Math.sin((performance.now() / 220) + c.anim) * 1.6;
    list.push({ canvas: customerCanvas(c.arch, cw, ch), x: c.x, y: (c.floorY || H - 26) - ch / 2 + bob, w: cw, h: ch, z: 4 });
    // craving bubble
    if (c.state === 'queue') {
      const glyph = cravingGlyph(c.craving[0]);
      list.push({ canvas: bubbleCanvas(glyph, 30), x: c.x, y: (c.floorY || H - 26) - ch - 16, w: 30, h: 30, z: 5 });
      // patience bar
      const p = clamp(c.patience / c.maxPatience, 0, 1);
      const bw = 34;
      list.push({ canvas: barCanvas(p, bw, 5), x: c.x, y: (c.floorY || H - 26) - 12, w: bw, h: 5, z: 5 });
    }
    if (c.mood === 'heart') { /* bubble particle handles */ }
  }

  // particles
  for (const p of FX) {
    list.push({ canvas: p.canvas, x: p.x, y: p.y, w: p.canvas.width, h: p.canvas.height, alpha: clamp(p.life / p.max, 0, 1), z: 6 });
  }

  return list;
}
const barCache = new Map();
function barCanvas(p, w, h) {
  const key = Math.round(p * 20) + ':' + w + ':' + h;
  if (barCache.has(key)) return barCache.get(key);
  const c = cv(w, h), x = c.getContext('2d');
  x.fillStyle = 'rgba(0,0,0,.45)'; rrect(x, 0, 0, w, h, h / 2); x.fill();
  x.fillStyle = p > 0.45 ? '#6ee7a0' : p > 0.2 ? '#ffcf5c' : '#ff7a6b';
  rrect(x, 0, 0, Math.max(2, w * p), h, h / 2); x.fill();
  barCache.set(key, c);
  return c;
}
function cravingGlyph(tag) {
  const map = { Sweet: '🧁', Sour: '🍋', Rich: '🍫', Bitter: '☕', Exotic: '🌿', Spicy: '🌶️', Salty: '🧂', Fun: '🍭', Luxury: '👑', Fresh: '🍏', Artisan: '⭐' };
  return map[tag] ? 'e:' + map[tag] : 'e:⭐';
}
