/* Sweet Tycoon — DOM helpers: element lookup, stage metrics, toasts, notifications, modal. */
import { S } from './state.js';

export const $ = (id) => document.getElementById(id);

export function stageW() { return $('stage').clientWidth || 360; }
export function stageH() { return $('stage').clientHeight || 300; }

export function toast(msg) {
  const t = document.createElement('div');
  t.className = 'toast'; t.textContent = msg;
  $('toast').appendChild(t);
  setTimeout(() => { t.style.transition = 'opacity .3s'; t.style.opacity = '0'; setTimeout(() => t.remove(), 320); }, 1900);
}
export function notify(msg) {
  const n = $('notif');
  const d = document.createElement('div');
  d.className = 'notif-item'; d.textContent = msg;
  n.appendChild(d);
  setTimeout(() => { d.style.transition = 'opacity .4s'; d.style.opacity = '0'; setTimeout(() => d.remove(), 420); }, 2400);
  while (n.children.length > 3) n.removeChild(n.firstChild);
}

/* the shared #hud is a fixed header over the full-screen Kitchen/Market: publish its bottom edge as --hud-h so they start below it */
export function syncHudVar() {
  const hud = $('hud');
  if (!hud) return;
  document.documentElement.style.setProperty('--hud-h', Math.ceil(hud.getBoundingClientRect().bottom) + 'px');
}

/* ---------- modal ---------- */
let openedAt = 0;
let savedSpeed = null;        // sim speed to restore when the last pause holder lets go (null = nothing is holding the sim paused)
let holds = 0;                // how many things (a modal, the cooking station) currently hold the sim paused
let modalHolds = false;
let returnFocus = null;       // element that had focus before the modal opened
/* time stands still while anything holds the pause; the speed from before the FIRST hold comes back when the LAST one lets go */
export function pauseHold() { if (holds++ === 0) { savedSpeed = S.speed; S.speed = 0; } }
export function pauseRelease() {
  if (holds === 0) return;
  if (--holds === 0 && savedSpeed !== null) { S.speed = savedSpeed; savedSpeed = null; }
}
export function modalIsOpen() { return !$('modal').classList.contains('hidden'); }
/* change the sim speed; while a modal holds the sim paused the new speed is applied when it closes */
export function setSpeed(v) { if (savedSpeed !== null) savedSpeed = v; else S.speed = v; }
/* a tap that opens a pop-up must not also close it: its trailing click can land on the new backdrop */
export function modalJustOpened() { return performance.now() - openedAt < 400; }
export function openModal(html, full) {
  openedAt = performance.now();
  const fresh = !modalIsOpen();                       // re-rendering an open modal (steppers, pickers) must not pause twice
  if (fresh) {
    modalHolds = true; pauseHold();                   // time stands still while a pop-up is open
    returnFocus = document.activeElement;
  }
  const card = $('modalCard');
  card.innerHTML = html; $('modal').classList.remove('hidden');
  $('modal').classList.toggle('full', !!full);
  const h = card.querySelector('h2');
  if (h) $('modal').setAttribute('aria-label', h.textContent.trim());
  if (fresh) { try { card.focus({ preventScroll: true }); } catch (e) {} }
}
export function closeModal() {
  const wasOpen = modalIsOpen();
  $('modal').classList.add('hidden'); $('modal').classList.remove('full');
  if (!wasOpen) return;
  if (modalHolds) { modalHolds = false; pauseRelease(); }
  const back = returnFocus; returnFocus = null;
  if (back && back.isConnected && back.focus) { try { back.focus({ preventScroll: true }); } catch (e) {} }
}
