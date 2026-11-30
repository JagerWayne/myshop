/* Sweet Tycoon — PWA shell: title menu, options, exit screen and save management. */
import { SAVE_KEY } from '../config.js';
import { PHASE_SHOP } from '../config.js';
import { S } from '../state.js';
import { Audio } from '../audio.js';
import { $, closeModal, toast } from '../dom.js';
import { loadGame, resetGame, saveGame } from '../storage.js';
import { refresh } from '../ui/panels.js';
import { cancelCooking, cookingOpen } from '../ui/cooking-minigame.js';
import { updateHUD } from '../ui/hud.js';
import { hasDeferredPrompt, setupInstall, warmOfflineCache } from './install.js';

const SAVE_KEYS = [SAVE_KEY];
let titleOpen = true, lastSpeed = 1, started = false;
window.pwaIsOnMenu = () => titleOpen;

function menuEl(id) { return $(id); }
function showScreen(el) {
  [menuEl('titleMenu'), menuEl('optionsMenu'), menuEl('exitScreen')].forEach((n) => n.classList.toggle('hidden', n !== el));
}
function saveExists() {
  try { return !!localStorage.getItem(SAVE_KEYS[0]); } catch (e) { return false; }
}
function deleteSave() {
  SAVE_KEYS.forEach((k) => { try { localStorage.removeItem(k); } catch (e) {} });
}
export function openTitleMenu() {
  cancelCooking();          // an unfinished mini-game queues nothing and gives its pause back
  closeModal();             // hands back the speed a pop-up was holding, so it is not lost below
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
  try { history.pushState({ st: 'play' }, ''); } catch (e) {}   // gives the Android Back button something to pop
  saveGame();          // write the save right away: a quick exit must not lose progress
  updateHUD();
}
function openOptions() {
  showScreen(menuEl('optionsMenu'));
  menuEl('btn-music').textContent = 'MUSIC: ' + (Audio.isBgm() ? 'ON' : 'OFF');
  menuEl('btn-sfx').textContent = 'SOUND EFFECTS: ' + (S.settings.sfx !== false ? 'ON' : 'OFF');
  const hint = menuEl('install-hint');
  const standalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone;
  const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  menuEl('btn-install').style.display = (hasDeferredPrompt() && !standalone) || (ios && !standalone) ? '' : 'none';
  hint.textContent = ios && !standalone ? 'On iPhone: tap Share, then Add to Home Screen.' : '';
}
function closeOptions() { openTitleMenu(); }

async function doNewGame() {
  if (saveExists()) {
    const ok = await window.nkConfirm('START OVER?', 'This deletes your current shop and starts a fresh kitchen.', 'DELETE AND START');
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
export function setupPWA() {
  setupInstall();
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
  menuEl('btn-sfx').addEventListener('click', () => {
    S.settings.sfx = !(S.settings.sfx !== false);
    menuEl('btn-sfx').textContent = 'SOUND EFFECTS: ' + (S.settings.sfx ? 'ON' : 'OFF');
    if (S.settings.sfx) Audio.click();
    saveGame();
  });
  menuEl('btn-delete-save').addEventListener('click', async () => {
    const ok = await window.nkConfirm('DELETE SAVE DATA?', 'Your shop, recipes and money are wiped. The offline copy stays.', 'DELETE');
    if (!ok) return;
    deleteSave();
    resetGame();
    refresh();
    toast('Save deleted');
  });
  // Android back / Escape returns to the menu. Back needs a history entry to consume, so play pushes one.
  window.addEventListener('popstate', () => { if (!titleOpen) openTitleMenu(); });
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || titleOpen) return;
    const open = (id) => { const n = document.getElementById(id); return n && getComputedStyle(n).display !== 'none'; };
    if (open('nk-share') || open('nk-confirm') || open('nk-progress')) return;   // those handle their own Escape
    if (cookingOpen()) { cancelCooking(); return; }   // the cooking station closes first
    const modal = menuEl('modal');
    if (modal && !modal.classList.contains('hidden')) { closeModal(); return; }   // close the in-game dialog first (also clears .full)
    openTitleMenu();
  });
  warmOfflineCache();
}
