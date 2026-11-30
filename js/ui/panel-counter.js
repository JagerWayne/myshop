/* Sweet Tycoon — the Counter panel: phone orders, queue, contracts and display cases. */
import { PHASE_HOME, SHOP_LEASE } from '../config.js';
import { ARCH } from '../data/customers.js';
import { S } from '../state.js';
import { clamp, esc, money, money0 } from '../utils.js';
import { openModal } from '../dom.js';
import { activeCalls, callAllocation, isInProgress } from '../sim/phone.js';
import { bestMatch, displayStocked, matchFor } from '../sim/serving.js';
import { contractAllocation } from '../sim/shop.js';
import { elasticity, priceOf } from '../sim/pricing.js';
import { iconURL } from './icons.js';
import { customerDataURL } from './scene.js';

/* "Mark In Progress" toggle shared by phone-order and contract cards */
function progressBtn(kind, o) {
  const on = isInProgress(o);
  return '<button class="btn sm prog' + (on ? ' on' : '') + '" data-act="order-progress" data-k="' + kind + '" data-v="' + o.id + '" aria-pressed="' + on + '">' +
    (on ? '🔨 In Progress' : 'Mark In Progress') + '</button>';
}
function progressBadge(o) { return isInProgress(o) ? '<span class="pill v">Preparing</span>' : ''; }

/* ---------- shared: phone order board ---------- */
export function phoneBoard() {
  const calls = activeCalls();
  let h = '<div class="card"><h3>📞 Phone Orders <span class="pill ' + (calls.length ? 'y' : '') + '">' + calls.length + ' call' + (calls.length === 1 ? '' : 's') + '</span></h3>';
  if (!calls.length) h += '<div class="empty">No calls on the board. The phone rings when a new order comes in — nothing is rushed.</div>';
  const alloc = callAllocation();
  for (const o of calls) {
    const ready = !!alloc[o.id];
    const rec = o.rid ? S.recipes.find((x) => x.id === o.rid) : null;
    h += '<div class="item' + (isInProgress(o) ? ' in-progress' : '') + '"><div class="ic" style="display:flex;align-items:center;justify-content:center;font-size:20px">📦</div>' +
      '<div class="bd"><div class="nm">' + esc(o.title) + ' <span class="pill v">' + o.tier + '★+</span> ' + progressBadge(o) + '</div>' +
      '<div class="mt">' + o.tag + ' · <span class="pill g">No Rush</span> · by Day ' + o.due + '</div>' +
      '<div class="mt" style="color:var(--gold-ink)">Pays ' + money(o.pay) + '</div>' +
      (ready ? '' : '<div class="mt" style="color:var(--violet-ink)">' + (o.rid ? (rec ? 'Bake ' + o.qty + '× ' + esc(rec.name) : 'That recipe was deleted — it cannot be filled') : 'Bake ' + o.qty + '× a ' + o.tier + '★+ ' + o.tag + ' sweet') + '</div>') + '</div>' +
      '<div class="orderbtns"><button class="btn sm ' + (ready ? 'green' : '') + '" data-act="deliver-phone" data-v="' + o.id + '"' + (ready ? '' : ' disabled') + '>Deliver Order</button>' +
      (!ready && rec ? '<button class="btn sm gold" data-act="craft-open" data-v="' + rec.id + '" data-q="' + o.qty + '">🍳 Bake it</button>' : '') +
      progressBtn('phone', o) + '</div></div>';
  }
  h += '</div>';
  return h;
}
export function showCallsModal() {
  openModal('<h2>📞 Phone Orders</h2><div id="callsBox">' + phoneBoard() + '</div>' +
    '<div class="sep"></div><button class="btn wide" data-act="close-modal">Back to the kitchen</button>');
}

/* ---------- live queue: customers walking in + waiting at the counter ---------- */
export function queueCustomers() { return S.customers.filter((c) => c.state === 'queue' || c.state === 'entering'); }
const pickOpen = new Set();   // customers whose "Pick..." drawer is expanded (survives live ticks)
export function togglePick(id) { if (pickOpen.has(id)) pickOpen.delete(id); else pickOpen.add(id); }
/* signature: roster/state + everything the suggestion and pick drawer depend on (best sweet, display stock, open drawers) */
function queueSig(list) {
  const stock = displayStocked();
  const sk = stock.map((r) => r.id + '=' + S.stock[r.id].qty + '@' + (S.prices[r.id] || 1)).join(',');
  return list.map((c) => {
    const m = c.state === 'queue' ? bestMatch(c) : null;
    return c.id + ':' + c.state + ':' + (m ? m.r.id : '-') + ':' + (pickOpen.has(c.id) ? 1 : 0);
  }).join('|') + '#' + sk;
}
function queueCountText(list) { return list.length + ' waiting'; }
function patCls(p) { return p < 0.3 ? ' low' : p < 0.6 ? ' mid' : ''; }
function shortName(r) { return r.name.length > 14 ? r.name.slice(0, 13) + '…' : r.name; }
function suggestRow(c, m, stocked) {
  if (!stocked) return '<div class="suggest none"><span class="pill r">No Display Stock (Bake in Kitchen)</span></div>';
  const price = priceOf(m.r), over = price * Math.min(c.qty, S.stock[m.r.id].qty) > c.budget;
  return '<div class="suggest"><img src="' + iconURL(m.r, 28) + '" alt="">' +
    '<span class="sg-nm">' + (m.overlap ? '★ Best: ' : 'Fallback: ') + esc(shortName(m.r)) + ' (' + money(price) + ')</span> ' +
    '<span class="pill ' + (m.overlap ? 'g' : '') + '">' + (m.overlap ? 'Craving Match' : 'No tag match') + '</span>' +
    (over ? ' <span class="pill r">Over Budget</span>' : '') + '</div>';
}
function pickRow(c, stock) {
  let h = '<div class="pickrow">';
  for (const r of stock) {
    const price = priceOf(r), qty = S.stock[r.id].qty;
    const m = matchFor(c, r);
    const over = price * Math.min(c.qty, qty) > c.budget;
    const tag = over ? '<span class="pill r">Over Budget</span>' : m.overlap ? '<span class="pill g">Match</span>' : r.tier < c.tier ? '<span class="pill y">Low ★</span>' : '';
    h += '<button class="btn sm pickchip" data-act="serve-pick" data-v="' + c.id + '" data-r="' + r.id + '"><img src="' + iconURL(r, 28) + '" alt="">' +
      '<span>' + esc(shortName(r)) + ' ' + money(price) + ' ×' + qty + '</span>' + tag + '</button>';
  }
  return h + '</div>';
}
function queueRows(list) {
  if (!list.length) return '<div class="empty">No customers yet. They arrive as reputation & adverts grow.</div>';
  const stock = displayStocked();
  let h = '';
  for (const c of list) {
    const pat = clamp(c.patience / c.maxPatience, 0, 1);
    const ready = c.state === 'queue';
    const m = ready && stock.length ? bestMatch(c) : null;
    const craving = c.craving.map((t) => '<span class="pill v">' + t + '</span>').join(' ');
    const open = ready && stock.length > 1 && pickOpen.has(c.id);
    h += '<div class="queue-item" data-cid="' + c.id + '"><div class="av"><img src="' + customerDataURL(c.arch) + '" alt=""></div>' +
      '<div class="bd"><div class="nm">' + ARCH[c.arch].n + ' <span class="pill b">x' + c.qty + '</span> ' +
      '<span class="pill ' + (c.tier >= 3 ? 'v' : '') + '">need ' + c.tier + '★</span> ' +
      '<span class="pill ' + (ready ? 'g' : '') + '">' + (ready ? 'Ready' : 'Approaching...') + '</span></div>' +
      '<div class="mt">' + craving + ' · budget ' + money(c.budget) + '</div>' +
      (ready ? suggestRow(c, m, stock.length) : '') +
      '<div class="qbar"><i data-pat="' + c.id + '" class="' + patCls(pat).trim() + '" style="width:' + (pat * 100).toFixed(1) + '%"></i></div>' +
      (open ? pickRow(c, stock) : '') + '</div>' +
      (ready ? '<div class="servebtns"><button class="btn sm pri' + (m ? '' : ' muted') + '" data-act="serve" data-v="' + c.id + '"' + (m ? '' : ' disabled') + '>' + (m ? 'Serve ' + esc(shortName(m.r)) : 'Serve') + '</button>' +
        (stock.length > 1 ? '<button class="btn sm" data-act="pick-toggle" data-v="' + c.id + '" aria-expanded="' + open + '">' + (open ? 'Close' : 'Pick...') + '</button>' : '') + '</div>' : '') + '</div>';
  }
  return h;
}
/* in-place refresh: swaps only the queue list + count when the roster/state changes; otherwise just nudges patience bars.
   Never rebuilds the panel, so scroll position and slider focus survive. */
export function updateCounterQueue() {
  const box = document.getElementById('counterQueueList');
  if (!box) return;
  const list = queueCustomers();
  const sig = queueSig(list);
  if (box.getAttribute('data-sig') !== sig) {
    box.setAttribute('data-sig', sig);
    box.innerHTML = queueRows(list);
    const cnt = document.getElementById('counterQueueCount');
    if (cnt) { cnt.textContent = queueCountText(list); cnt.className = 'pill' + (list.length ? ' y' : ''); }
    return;
  }
  for (const c of list) {
    const bar = box.querySelector('[data-pat="' + c.id + '"]');
    if (!bar) continue;
    const pat = clamp(c.patience / c.maxPatience, 0, 1);
    bar.style.width = (pat * 100).toFixed(1) + '%';
    const cls = patCls(pat).trim();
    if (bar.className !== cls) bar.className = cls;
  }
}

/* ---------- COUNTER ---------- */
export function panelCounter() {
  const home = S.phase === PHASE_HOME;
  const W = S.caseSlots.length;
  const queue = queueCustomers();
  const listed = S.recipes.filter((r) => S.caseSlots.includes(r.id));
  let h = '';

  h += phoneBoard();

  if (home) {
    h += '<div class="card" style="border-color:var(--gold)"><h3>🏪 Retail Counter · Locked</h3>' +
      '<p>Your display cases, adverts and walk-in customers unlock when you open the retail shop.</p>' +
      '<button class="btn wide gold" data-act="open-shop">Open Retail Shop — ' + money0(SHOP_LEASE) + ' lease</button>' +
      '<p class="tiny">Currently ' + money0(S.cash) + ' in the tin. Bake phone orders to raise the lease money.</p></div>';
    return h;
  }

  h += '<div class="card"><h3>Queue <span class="pill ' + (queue.length ? 'y' : '') + '" id="counterQueueCount">' + queueCountText(queue) + '</span></h3>' +
    '<div id="counterQueueList" data-sig="' + queueSig(queue) + '">' + queueRows(queue) + '</div>';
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
    const calloc = contractAllocation();
    for (const o of S.contracts) {
      const ready = !!calloc[o.id];
      h += '<div class="item' + (isInProgress(o) ? ' in-progress' : '') + '"><div class="ic">🤝</div><div class="bd"><div class="nm">' + esc(o.title) + ' ' + progressBadge(o) + '</div>' +
        '<div class="mt">' + o.qty + 'x ' + o.tier + '★ ' + o.tag + ' · due Day ' + o.due +
        (ready ? ' <span class="pill g">ready</span>' : ' <span class="pill r">need stock</span>') + '</div></div>' +
        '<div class="orderbtns"><button class="btn sm ' + (ready ? 'green' : '') + '" data-act="deliver" data-v="' + o.id + '"' + (ready ? '' : ' disabled') + '>Deliver</button>' +
        progressBtn('contract', o) + '</div></div>';
    }
    h += '</div>';
  }

  h += '<div class="h2">Display Case (' + W + ' slots)</div><div class="card"><div class="grid3">';
  for (let i = 0; i < W; i++) {
    const rid = S.caseSlots[i];
    const r = rid ? S.recipes.find((x) => x.id === rid) : null;
    h += '<button class="chipbtn" style="min-height:74px;flex-direction:column;display:flex;align-items:center;justify-content:center;gap:3px" data-act="slot" data-v="' + i + '">' +
      (r ? '<img src="' + iconURL(r, 40) + '" style="width:34px;height:34px;border-radius:8px">' + '<span style="font-size:11px">' + esc(r.name.slice(0, 14)) + '</span>'
         : '<span style="font-size:18px">➕</span><span style="font-size:11px">slot ' + (i + 1) + '</span>') + '</button>';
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
      '<div style="text-align:right"><div data-price-out="' + r.id + '" style="font-weight:800;color:var(--gold)">' + money(priceOf(r)) + '</div>' +
      '<div class="pill ' + el.cls + '" data-price-pill="' + r.id + '">' + el.label + ' ' + (el.pct > 0 ? '+' + el.pct + '%' : '') + '</div></div></div>' +
      '<input type="range" min="0.5" max="2.5" step="0.05" value="' + (S.prices[r.id] || 1) + '" data-act="price" data-v="' + r.id + '">' +
      '<div class="row between tiny"><span>0.5×</span><span>1× base ' + money(r.bv) + '</span><span>2.5×</span></div></div>';
  }
  return h;
}
