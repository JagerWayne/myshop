/* Sweet Tycoon — DOM helpers: element lookup, stage metrics, toasts, notifications, modal. */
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

/* ---------- modal ---------- */
let openedAt = 0;
/* a tap that opens a pop-up must not also close it: its trailing click can land on the new backdrop */
export function modalJustOpened() { return performance.now() - openedAt < 400; }
export function openModal(html, full) {
  openedAt = performance.now();
  $('modalCard').innerHTML = html; $('modal').classList.remove('hidden');
  $('modal').classList.toggle('full', !!full);
}
export function closeModal() { $('modal').classList.add('hidden'); $('modal').classList.remove('full'); }
