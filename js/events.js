/* Sweet Tycoon — every user interaction: clicks, inputs, taps and keyboard. */
import { PHASE_HOME } from './config.js';
import { S } from './state.js';
import { money } from './utils.js';
import { closeModal, modalJustOpened, setSpeed, stageH, stageW, syncHudVar } from './dom.js';
import { Audio } from './audio.js';
import { onAction } from './ui/actions.js';
import { elasticity, priceOf } from './sim/pricing.js';
import { serveCustomer } from './sim/serving.js';
import { refresh } from './ui/panels.js';
import { showCallsModal } from './ui/panel-counter.js';
import { showQueueModal } from './ui/queue.js';
import { RC } from './ui/modals.js';
import { KF, syncKitchenSearch } from './ui/panel-kitchen.js';
import { MK, syncMarketSearch } from './ui/panel-market.js';
import { updateHUD } from './ui/hud.js';
import { View } from './view/renderer.js';

export function setupEvents(stageEl) {
  // global click delegation
  document.addEventListener('click', (e) => {
    if (e.target.id === 'modal') { if (!modalJustOpened()) closeModal(); return; }
    const el = e.target.closest('[data-act]');
    if (!el) return;
    if (el.tagName === 'INPUT') return;
    onAction(el.getAttribute('data-act'), el);
  });

  // price sliders and the recipe name field
  document.addEventListener('input', (e) => {
    const el = e.target;
    if (el.getAttribute && el.getAttribute('data-act') === 'price') {
      const rid = el.getAttribute('data-v');
      S.prices[rid] = Math.round(parseFloat(el.value) * 100) / 100;
      const r = S.recipes.find((x) => x.id === rid);
      if (r) {
        const el2 = elasticity(r);
        const card = el.closest('.card');
        const pill = card && card.querySelector('[data-price-pill]');
        if (pill) { pill.className = 'pill ' + el2.cls; pill.textContent = el2.label + ' ' + (el2.pct > 0 ? '+' + el2.pct + '%' : ''); }
        const priceEl = card && card.querySelector('[data-price-out]');
        if (priceEl) priceEl.textContent = money(priceOf(r));
      }
    }
    if (el.id === 'rcName' && el.closest('#modalCard')) { RC.name = el.value; }
    // typing filters in place: only the results, counter and clear button change, so the input keeps focus and caret
    if (el.id === 'mkSearch') { MK.q = el.value; syncMarketSearch(); }
    if (el.id === 'kfSearch') { KF.q = el.value; syncKitchenSearch(); }
  });

  // stage taps. Pop-ups (oven -> craft queue, phone -> orders) open on CLICK, after the tap has finished:
  // opening them on pointerdown put the backdrop under the finger and its own click closed it again.
  // taps are tested against where each thing is ON SCREEN right now (View.rect: the 3D projection incl. camera sway, or the 2D layout rect)
  const stagePoint = (e) => {
    const rect = stageEl.getBoundingClientRect();
    return { wx: ((e.clientX - rect.left) / rect.width) * stageW(), wy: ((e.clientY - rect.top) / rect.height) * stageH() };
  };
  stageEl.addEventListener('click', (e) => {
    if (S.phase !== PHASE_HOME) return;
    const { wx, wy } = stagePoint(e);
    const oven = View.rect('oven'), phone = View.rect('phone');
    if (oven && Math.abs(wx - oven.x) < oven.w * 0.55 && Math.abs(wy - oven.y) < oven.h * 0.55) {
      showQueueModal();                 // tap the oven to see the craft queue
      Audio.click();
      return;
    }
    if (phone && Math.abs(wx - phone.x) < phone.w * 0.7 && Math.abs(wy - phone.y) < phone.h * 0.8) { showCallsModal(); Audio.click(); }
  });
  // tap a customer in the shop view to serve them (retail phase only): instant, opens no overlay
  stageEl.addEventListener('pointerdown', (e) => {
    if (S.phase === PHASE_HOME) return;
    const { wx, wy } = stagePoint(e);
    const c = S.customers.find((k) => {
      if (k.state !== 'queue') return false;
      const r = View.rect('c:' + k.id);
      return !!r && Math.abs(r.x - wx) < Math.max(30, r.w * 0.65) && wy > r.y - r.h / 2 - 14 && wy < r.y + r.h / 2 + 8;
    });
    if (c) { serveCustomer(c); refresh(); }
  });

  // Escape inside a search box clears it first. Capture phase + stopPropagation keeps the menu's Escape handler from also firing;
  // with an empty box the key falls through to the normal "close dialog / open menu" behaviour.
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || (e.target.id !== 'kfSearch' && e.target.id !== 'mkSearch') || !e.target.value) return;
    e.preventDefault(); e.stopPropagation();
    if (e.target.id === 'kfSearch') { KF.q = ''; syncKitchenSearch(); } else { MK.q = ''; syncMarketSearch(); }
  }, true);

  // keyboard shortcuts (desktop convenience): never while typing in a field
  window.addEventListener('keydown', (e) => {
    const t = e.target;
    if (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable || (window.pwaIsOnMenu && window.pwaIsOnMenu())) return;
    const sp = { '1': 0, '2': 1, '3': 2 }[e.key];
    if (sp !== undefined) { setSpeed(sp); updateHUD(); }
  });

  window.addEventListener('resize', () => { syncHudVar(); View.resize(); });
  window.addEventListener('orientationchange', () => setTimeout(() => { syncHudVar(); View.resize(); }, 220));

  // unlock audio on first gesture
  const unlock = () => { Audio.unlock(); document.removeEventListener('pointerdown', unlock); };
  document.addEventListener('pointerdown', unlock);
}
