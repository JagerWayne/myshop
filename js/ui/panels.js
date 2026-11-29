/* Sweet Tycoon — the tab bar, the panel router and the global refresh. */
import { S } from '../state.js';
import { $ } from '../dom.js';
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
export function setActiveTab(id) { activeTab = id; }
export function getActiveTab() { return activeTab; }

export function renderTabs() {
  const el = $('tabs');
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
export function renderPanel(scrollTop) {
  const p = $('panel');
  const fn = { counter: panelCounter, kitchen: panelKitchen, market: panelMarket, growth: panelGrowth, ledger: panelLedger }[activeTab];
  p.innerHTML = fn();
  p.scrollTop = scrollTop === undefined ? 0 : scrollTop;
  renderTabs();
}
export function refresh() { renderPanel(); updateHUD(); }
