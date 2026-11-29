/* ==================================================================
   PWA SHELL — title menu, options, exit, save management
   ================================================================== */
const SAVE_KEYS = ['sweet_tycoon_save_v1'];
let titleOpen = true, lastSpeed = 1, deferredPrompt = null, started = false;
window.pwaIsOnMenu = () => titleOpen;

function menuEl(id) { return document.getElementById(id); }
function showScreen(el) {
  [menuEl('titleMenu'), menuEl('optionsMenu'), menuEl('exitScreen')].forEach((n) => n.classList.toggle('hidden', n !== el));
}
function saveExists() {
  try { return !!localStorage.getItem(SAVE_KEYS[0]); } catch (e) { return false; }
}
function deleteSave() {
  SAVE_KEYS.forEach((k) => { try { localStorage.removeItem(k); } catch (e) {} });
}
function openTitleMenu() {
  titleOpen = true;
  if (started) saveGame();   // autosave before showing the menu (only once play has begun)
  const has = saveExists();
  const cont = menuEl('btn-continue');
  cont.disabled = !has;
  menuEl('pwa-saveinfo').textContent = has
    ? 'Save found — Day ' + S.day + (S.phase === PHASE_SHOP ? ' · shop open' : ' · home kitchen')
    : 'No save yet — start a new game';
  menuEl('btn-new').textContent = has ? 'NEW GAME (ERASES SAVE)' : 'NEW GAME';
  showScreen(menuEl('titleMenu'));
  if (S.speed !== 0) { lastSpeed = S.speed; S.speed = 0; }
  updateHUD();
}
function startPlaying() {
  titleOpen = false;
  started = true;
  showScreen(null);
  S.speed = lastSpeed || 1;
  try { history.replaceState({ st: 'play' }, ''); } catch (e) {}
  saveGame();          // write the save right away: a quick exit must not lose progress
  updateHUD();
}
function openOptions() {
  showScreen(menuEl('optionsMenu'));
  menuEl('btn-music').textContent = 'MUSIC: ' + (Audio.isBgm() ? 'ON' : 'OFF');
  const hint = menuEl('install-hint');
  const standalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone;
  const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  menuEl('btn-install').style.display = (deferredPrompt && !standalone) || (ios && !standalone) ? '' : 'none';
  hint.textContent = ios && !standalone ? 'On iPhone: tap Share, then Add to Home Screen.' : '';
}
function closeOptions() { openTitleMenu(); }

async function doNewGame() {
  if (saveExists()) {
    const ok = await nkConfirm('START OVER?', 'This deletes your current shop and starts a fresh kitchen.', 'DELETE AND START');
    if (!ok) return;
  }
  deleteSave();
  resetGame();
  refresh();
  lastSpeed = 1;
  startPlaying();
  toast('New game — start baking');
}
function doContinue() {
  if (!saveExists()) { toast('No save to continue'); return; }
  if (!loadGame()) { toast('Save could not be read — starting fresh'); deleteSave(); resetGame(); }
  for (const r of S.recipes) if (S.prices[r.id] === undefined) S.prices[r.id] = 1;
  refresh();
  startPlaying();
}
function doExit() {
  saveGame();
  S.speed = 0;
  Audio.bgm(false);
  titleOpen = true;
  showScreen(menuEl('exitScreen'));
  try { window.close(); } catch (e) {}
  setTimeout(() => { if (!window.closed) showScreen(menuEl('exitScreen')); }, 300);
}
function setupPWA() {
  // install prompt (Chrome/Edge/Android)
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredPrompt = e;
    const b = menuEl('btn-install');
    if (b) b.style.display = '';
  });
  window.addEventListener('appinstalled', () => { deferredPrompt = null; });
  menuEl('btn-install').addEventListener('click', async () => {
    if (!deferredPrompt) {
      const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
      toast(ios ? 'Tap Share, then Add to Home Screen' : 'Use your browser menu → Install app');
      return;
    }
    deferredPrompt.prompt();
    await deferredPrompt.userChoice;
    deferredPrompt = null;
  });
  menuEl('btn-new').addEventListener('click', doNewGame);
  menuEl('btn-continue').addEventListener('click', doContinue);
  menuEl('btn-options').addEventListener('click', openOptions);
  menuEl('btn-back-menu').addEventListener('click', closeOptions);
  menuEl('btn-back-menu-2').addEventListener('click', openTitleMenu);
  menuEl('btn-exit').addEventListener('click', doExit);
  menuEl('btn-music').addEventListener('click', () => {
    const on = Audio.toggleBgm();
    menuEl('btn-music').textContent = 'MUSIC: ' + (on ? 'ON' : 'OFF');
    updateHUD();
  });
  menuEl('btn-delete-save').addEventListener('click', async () => {
    const ok = await nkConfirm('DELETE SAVE DATA?', 'Your shop, recipes and money are wiped. The offline copy stays.', 'DELETE');
    if (!ok) return;
    deleteSave();
    resetGame();
    refresh();
    toast('Save deleted');
  });
  // Android back / Escape returns to the menu
  window.addEventListener('popstate', () => { if (!titleOpen) openTitleMenu(); });
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    if (!menuEl('nk-share').classList.contains('hidden')) return;   // share.js handles its own
    if (menuEl('optionsMenu').classList.contains('hidden') && menuEl('titleMenu').classList.contains('hidden')) {
      saveGame();
      openTitleMenu();
    }
  });
  // the SW fills the offline cache; do it once the first screen is up
  setTimeout(() => { try { refreshOfflineCache(); } catch (e) {} }, 1200);
}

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
  ensureFirstCall();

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

  // PWA shell: title menu replaces the old welcome modal
  setupPWA();
  openTitleMenu();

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
  refreshRecipe, generatePhoneOrder, ensureFirstCall,
  queueCraft, serveCustomer, canDeliver, deliverContract, priceOf, elasticity,
  craftCost, haveIngredients, endDay, generateOffer, ingQty, ingFresh, bestMatch, demandMult, spawnCustomer,
  importSave, exportSave,
  scene: () => buildScene(), view: View, size: () => [stageW(), stageH()], sceneProbe: () => buildScene(), three: () => (typeof THREE !== 'undefined' ? THREE : null),
};

document.addEventListener('DOMContentLoaded', boot);
if (document.readyState !== 'loading') boot();
