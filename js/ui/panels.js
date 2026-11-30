/* Sweet Tycoon — the tab bar, the panel router and the global refresh. */
import { S } from '../state.js';
import { $, syncHudVar } from '../dom.js';
import { PHASE_HOME } from '../config.js';
import { updateHUD } from './hud.js';
import { panelCounter } from './panel-counter.js';
import { panelKitchen } from './panel-kitchen.js';
import { panelMarket } from './panel-market.js';
import { panelGrowth } from './panel-growth.js';
import { panelLedger } from './panel-ledger.js';

export const TABS = [
  { id: 'counter', ic: '🍬', n: 'Counter' },
  { id: 'kitchen', ic: '🍳', n: 'Kitchen' },
  { id: 'market', ic: '🧺', n: 'Market' },
  { id: 'growth', ic: '📈', n: 'Growth' },
  { id: 'ledger', ic: '📒', n: 'Ledger' },
];
let activeTab = 'counter';
export const FULL_TABS = ['kitchen', 'market'];
export function setActiveTab(id) { activeTab = id; }
export function isFull() { return FULL_TABS.includes(activeTab); }
/* the element the current tab renders into: the full-screen body for Kitchen and Market */
export function panelEl() { return $(isFull() ? 'fullBody' : 'panel'); }
export function getActiveTab() { return activeTab; }

/* the one place that decides every tab badge. Counter = customers walking in or waiting + special orders to accept
   (offers only count once the shop is open: the Counter panel hides them at home). Kitchen = batches in the queue. */
export function tabBadge(id) {
  if (id === 'counter') return S.customers.filter((c) => c.state === 'queue' || c.state === 'entering').length + (S.phase === PHASE_HOME ? 0 : S.offers.length);
  if (id === 'kitchen') return S.queue.length;
  return 0;
}
export function renderTabs() {
  const el = $('tabs');
  el.innerHTML = TABS.map((t) => {
    const n = tabBadge(t.id), on = t.id === activeTab;
    return '<button class="tab' + (on ? ' on' : '') + '" role="tab" aria-selected="' + on + '" data-act="tab" data-v="' + t.id + '"' +
      (n ? ' aria-label="' + t.n + ', ' + n + '"' : '') + '>' +
      '<span class="ic">' + t.ic + '</span><span>' + t.n + '</span>' + (n ? '<span class="badge">' + n + '</span>' : '') + '</button>';
  }).join('');
}
/* cheap per-tick patch of the badges already on screen (no rebuild, so the bounce animation does not replay) */
export function updateTabBadges() {
  document.querySelectorAll('#tabs .tab').forEach((b) => {
    const id = b.getAttribute('data-v'), n = tabBadge(id), cur = b.querySelector('.badge');
    if (!n) { if (cur) { cur.remove(); b.removeAttribute('aria-label'); } return; }
    const t = TABS.find((x) => x.id === id);
    if (cur) { if (cur.textContent !== String(n)) cur.textContent = n; }
    else { const s = document.createElement('span'); s.className = 'badge'; s.textContent = n; b.appendChild(s); }
    b.setAttribute('aria-label', t.n + ', ' + n);
  });
}
export function renderPanel(scrollTop) {
  const full = isFull();
  $('full').classList.toggle('hidden', !full);
  document.body.classList.toggle('full-open', full);   // landscape: lets the shared HUD span the full-screen views
  syncHudVar();
  document.querySelectorAll('#fullNav .fbtn').forEach((b) => b.classList.toggle('on', b.getAttribute('data-v') === activeTab));
  const p = panelEl();
  const fn = { counter: panelCounter, kitchen: panelKitchen, market: panelMarket, growth: panelGrowth, ledger: panelLedger }[activeTab];
  const ae = document.activeElement;
  const keep = ae && (ae.id === 'kfSearch' || ae.id === 'mkSearch') && p.contains(ae) ? { id: ae.id, s: ae.selectionStart, e: ae.selectionEnd } : null;
  p.innerHTML = fn();
  p.scrollTop = scrollTop === undefined ? 0 : scrollTop;
  if (keep) {          // a full re-render replaced the search box the player was typing in: put focus and caret back
    const inp = document.getElementById(keep.id);
    if (inp) { inp.focus({ preventScroll: true }); try { inp.setSelectionRange(keep.s, keep.e); } catch (err) {} }
  }
  renderTabs();
}
export function refresh() { renderPanel(); updateHUD(); }
