/* Sweet Tycoon — boot sequence: wiring, the main loop and the debug surface. */
import { S } from './state.js';
import { $ } from './dom.js';
import { clamp } from './utils.js';
import { View } from './view/renderer.js';
import { simStep } from './sim/step.js';
import { setupEvents } from './events.js';
import { buildScene } from './ui/scene.js';
import { getActiveTab, panelEl, renderPanel } from './ui/panels.js';
import { phoneBoard } from './ui/panel-counter.js';
import { updateQueueLive } from './ui/queue.js';
import { Audio } from './audio.js';
import { updateHUD } from './ui/hud.js';
import { openTitleMenu, setupPWA } from './pwa/menu.js';
import { loadGame, resetGame, saveGame } from './storage.js';
import { ensureFirstCall, generatePhoneOrder } from './sim/phone.js';
import { generateOffer } from './sim/shop.js';
import { newDayWeather } from './sim/day.js';
import { refreshMarket } from './sim/market.js';
import { refreshRecipe } from './recipes.js';
import { canDeliver, deliverContract } from './sim/shop.js';
import { craftCost, haveIngredients, queueCraft } from './sim/crafting.js';
import { endDay } from './sim/day.js';
import { bestMatch, serveCustomer } from './sim/serving.js';
import { demandMult } from './sim/pricing.js';
import { elasticity, priceOf } from './sim/pricing.js';
import { spawnCustomer } from './sim/demand.js';
import { ingFresh, ingQty } from './state.js';
import { exportSave, importSave } from './storage.js';
import { installDebugSurface } from './debug.js';

const stageEl = $('stage');
let booted = false;

/* orders arrived, changed or became deliverable: redraw the phone board / counter right away */
function refreshOrders() {
  const box = document.getElementById('callsBox');
  if (box && !document.getElementById('modal').classList.contains('hidden')) box.innerHTML = phoneBoard();
  const dragging = document.activeElement && document.activeElement.type === 'range';   // never yank a slider away
  if (getActiveTab() === 'counter' && !dragging) { const p = panelEl(); renderPanel(p ? p.scrollTop : 0); }
  updateHUD();
}
window.addEventListener('orders-changed', refreshOrders);

function boot() {
  if (booted) return;
  booted = true;
  View.init(stageEl);
  if (!loadGame()) resetGame();
  // ensure prices exist for all recipes
  for (const r of S.recipes) if (S.prices[r.id] === undefined) S.prices[r.id] = 1;
  if (!S.caseSlots || !S.caseSlots.length) S.caseSlots = [null, null, null, null, null, null];
  while (S.caseSlots.length < 6) S.caseSlots.push(null);
  if (!S.offers.length) generateOffer();
  if (!S.marketEvent) refreshMarket(true);
  if (!S.weather) newDayWeather();
  // Phase 1: start with a friendly call on the board, never a walk-in customer
  S.phoneOrders = S.phoneOrders || [];
  ensureFirstCall();

  renderPanel();
  updateHUD();

  setupEvents(stageEl);
  // the header changes height when the alert ribbon appears or chips wrap: re-layout the stage art
  if (window.ResizeObserver) { let t = 0; new ResizeObserver(() => { clearTimeout(t); t = setTimeout(() => View.resize(), 120); }).observe($('hud')); }

  View.init3D().then(() => { View.resize(); });

  // PWA shell: title menu replaces the old welcome modal
  setupPWA();
  openTitleMenu();

  installDebugSurface();

  let last = performance.now(), hudT = 0, saveT = 0;
  function frame(now) {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    simStep(dt);
    View.render(buildScene());
    hudT += dt; saveT += dt;
    if (hudT > 0.25) { hudT = 0; updateHUD(); refreshDynamic(); }
    if (saveT > 10) { saveT = 0; saveGame(); }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

/* light-weight live updates inside the current panel (no full re-render) */
function refreshDynamic() {
  const p = panelEl();
  if (!p) return;
  updateQueueLive();
  // oven hum: only while something bakes, the game runs, no menu is open and the tab is visible
  Audio.oven(S.queue.some((j) => j.state === 'running') && S.speed > 0 && !(window.pwaIsOnMenu && window.pwaIsOnMenu()) && document.visibilityState === 'visible');
  // queue count badge
  const qn = S.customers.filter((c) => c.state === 'queue').length;
  const tab = document.querySelector('.tab.on');
  if (tab && tab.getAttribute('data-v') === 'counter' && qn) {
    let b = tab.querySelector('.badge');
    if (!b) { b = document.createElement('span'); b.className = 'badge'; tab.appendChild(b); }
    b.textContent = qn;
  }
  // hygiene / profit
  const t = $('tickHyg');
  if (t) t.textContent = 'Hygiene ' + Math.round(S.hygiene) + '%';
}

document.addEventListener('DOMContentLoaded', boot);
if (document.readyState !== 'loading') boot();
