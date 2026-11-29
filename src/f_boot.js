/* ==================================================================
   BOOT — wiring, main loop, persistence hooks
   ================================================================== */
const stageEl = document.getElementById('stage');
let booted = false;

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
  if (S.phase === PHASE_HOME && !activeCalls().length) generatePhoneOrder();

  renderPanel();
  updateHUD();

  // global click delegation
  document.addEventListener('click', (e) => {
    const el = e.target.closest('[data-act]');
    if (!el) return;
    if (el.tagName === 'INPUT') return;
    onAction(el.getAttribute('data-act'), el);
  });
  // price sliders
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
  });

  // tap a customer in the shop view to serve them (retail phase only)
  stageEl.addEventListener('pointerdown', (e) => {
    const rect = stageEl.getBoundingClientRect();
    const wx = ((e.clientX - rect.left) / rect.width) * stageW();
    const wy = ((e.clientY - rect.top) / rect.height) * stageH();
    if (S.phase === PHASE_HOME) {
      // tap the phone on the kitchen bench to open the call board
      if (homePhoneRect) {
        const r = homePhoneRect;
        if (Math.abs(wx - r.x) < r.w * 0.7 && Math.abs(wy - r.y) < r.h * 0.8) {
          showCallsModal();
          Audio.click();
        }
      }
      return;
    }
    const c = S.customers.find((k) => k.state === 'queue' && Math.abs(k.x - wx) < 30 && wy > (k.floorY || 0) - 76 && wy < (k.floorY || 0) + 8);
    if (c) { serveCustomer(c); refresh(); }
  });

  // keyboard shortcuts (desktop convenience)
  window.addEventListener('keydown', (e) => {
    if (e.target.tagName === 'INPUT') return;
    if (e.key === '1') { S.speed = 0; updateHUD(); }
    if (e.key === '2') { S.speed = 1; updateHUD(); }
    if (e.key === '3') { S.speed = 2; updateHUD(); }
  });

  window.addEventListener('resize', () => { View.resize(); });
  window.addEventListener('orientationchange', () => setTimeout(() => View.resize(), 220));

  // unlock audio on first gesture
  const unlock = () => { Audio.unlock(); document.removeEventListener('pointerdown', unlock); };
  document.addEventListener('pointerdown', unlock);

  View.init3D().then(() => { View.resize(); });

  // welcome
  openModal(
    '<h2>🍬 Sweet Tycoon</h2>' +
    '<p><b>Phase 1 — Home Kitchen.</b> No shop yet, no crowds, no stress. Your phone rings with gentle ' +
    'orders: bake the batch, tap <b>Deliver Order</b>, get paid.</p>' +
    '<div class="sep"></div>' +
    '<p class="tiny">Buy ingredients in MARKET, invent sweets in KITCHEN, deliver phone orders in COUNTER. ' +
    'When the tin holds ' + money0(SHOP_LEASE) + ', tap <b>Open Retail Shop</b> (GROWTH tab or the counter card) ' +
    'to unlock display cases, adverts and walk-in customers.</p>' +
    '<div class="sep"></div><button class="btn wide gold" data-act="close-modal">Start baking</button>'
  );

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
  const p = document.getElementById('panel');
  if (!p) return;
  // craft queue progress
  const bars = p.querySelectorAll('.bar');
  let i = 0;
  for (const j of S.queue) {
    const el = bars[i++];
    if (el) el.firstElementChild.style.width = clamp(j.prog / j.total, 0, 1) * 100 + '%';
  }
  // queue count badge
  const qn = S.customers.filter((c) => c.state === 'queue').length;
  const tab = document.querySelector('.tab.on');
  if (tab && tab.getAttribute('data-v') === 'counter' && qn) {
    let b = tab.querySelector('.badge');
    if (!b) { b = document.createElement('span'); b.className = 'badge'; tab.appendChild(b); }
    b.textContent = qn;
  }
  // hygiene / profit
  const t = document.getElementById('tickHyg');
  if (t) t.textContent = 'Hygiene ' + Math.round(S.hygiene) + '%';
}

/* expose a small debug/automation surface */
Object.defineProperty(window, 'S', { get: () => S, configurable: true });
window.ING = ING; window.TECH = TECH; window.ARCH = ARCH; window.ADVERTS = ADVERTS;
window.__G = {
  get state() { return S; },
  refresh, renderPanel, updateHUD, saveGame, loadGame, resetGame,
  queueCraft, serveCustomer, canDeliver, deliverContract, priceOf, elasticity,
  craftCost, haveIngredients, endDay, generateOffer, ingQty, ingFresh, bestMatch, demandMult, spawnCustomer,
  importSave, exportSave,
  scene: () => buildScene(), view: View, size: () => [stageW(), stageH()], sceneProbe: () => buildScene(), three: () => (typeof THREE !== 'undefined' ? THREE : null),
};

document.addEventListener('DOMContentLoaded', boot);
if (document.readyState !== 'loading') boot();
