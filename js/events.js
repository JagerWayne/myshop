/* Sweet Tycoon — every user interaction: clicks, inputs, taps and keyboard. */
import { PHASE_HOME } from './config.js';
import { S } from './state.js';
import { money } from './utils.js';
import { closeModal, modalJustOpened, stageH, stageW } from './dom.js';
import { Audio } from './audio.js';
import { onAction } from './ui/actions.js';
import { elasticity, priceOf } from './sim/pricing.js';
import { serveCustomer } from './sim/serving.js';
import { refresh } from './ui/panels.js';
import { showCallsModal } from './ui/panel-counter.js';
import { showQueueModal } from './ui/queue.js';
import { homeOvenRect, homePhoneRect } from './ui/scene.js';
import { RC } from './ui/modals.js';
import { KF, recipeListHTML } from './ui/panel-kitchen.js';
import { MK, marketListHTML } from './ui/panel-market.js';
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
        const pill = card && card.querySelector('.pill.r, .pill.g, .pill');
        if (pill) { pill.className = 'pill ' + el2.cls; pill.textContent = el2.label + ' ' + (el2.pct > 0 ? '+' + el2.pct + '%' : ''); }
        const priceEl = card && card.querySelector('div[style*="text-align:right"] > div');
        if (priceEl) priceEl.textContent = money(priceOf(r));
      }
    }
    if (el.id === 'rcName' && el.closest('#modalCard')) { RC.name = el.value; }
    if (el.id === 'mkSearch') { MK.q = el.value; const list = document.getElementById('marketList'); if (list) list.innerHTML = marketListHTML(); }
    if (el.id === 'kfSearch') { KF.q = el.value; const list = document.getElementById('recipeList'); if (list) list.innerHTML = recipeListHTML(); }
  });

  // stage taps. Pop-ups (oven -> craft queue, phone -> orders) open on CLICK, after the tap has finished:
  // opening them on pointerdown put the backdrop under the finger and its own click closed it again.
  const stagePoint = (e) => {
    const rect = stageEl.getBoundingClientRect();
    return { wx: ((e.clientX - rect.left) / rect.width) * stageW(), wy: ((e.clientY - rect.top) / rect.height) * stageH() };
  };
  stageEl.addEventListener('click', (e) => {
    if (S.phase !== PHASE_HOME) return;
    const { wx, wy } = stagePoint(e);
    if (homeOvenRect && Math.abs(wx - homeOvenRect.x) < homeOvenRect.w * 0.55 && Math.abs(wy - homeOvenRect.y) < homeOvenRect.h * 0.55) {
      showQueueModal();                 // tap the oven to see the craft queue
      Audio.click();
      return;
    }
    if (homePhoneRect) {
      const r = homePhoneRect;
      if (Math.abs(wx - r.x) < r.w * 0.7 && Math.abs(wy - r.y) < r.h * 0.8) { showCallsModal(); Audio.click(); }
    }
  });
  // tap a customer in the shop view to serve them (retail phase only): instant, opens no overlay
  stageEl.addEventListener('pointerdown', (e) => {
    if (S.phase === PHASE_HOME) return;
    const { wx, wy } = stagePoint(e);
    const c = S.customers.find((k) => k.state === 'queue' && Math.abs(k.x - wx) < 30 && wy > (k.floorY || 0) - 76 && wy < (k.floorY || 0) + 8);
    if (c) { serveCustomer(c); refresh(); }
  });

  // keyboard shortcuts (desktop convenience)
  window.addEventListener('keydown', (e) => {
    if (e.target.tagName === 'INPUT' || (window.pwaIsOnMenu && window.pwaIsOnMenu())) return;
    if (e.key === '1') { S.speed = 0; updateHUD(); }
    if (e.key === '2') { S.speed = 1; updateHUD(); }
    if (e.key === '3') { S.speed = 2; updateHUD(); }
  });

  window.addEventListener('resize', () => { View.resize(); });
  window.addEventListener('orientationchange', () => setTimeout(() => View.resize(), 220));

  // unlock audio on first gesture
  const unlock = () => { Audio.unlock(); document.removeEventListener('pointerdown', unlock); };
  document.addEventListener('pointerdown', unlock);
}
