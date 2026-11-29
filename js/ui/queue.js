/* Sweet Tycoon — the craft queue: rows with a live countdown, the oven pop-up and the HUD chip. */
import { MIN_PER_SEC } from '../config.js';
import { S } from '../state.js';
import { clamp, esc } from '../utils.js';
import { $, openModal } from '../dom.js';
import { jobSlots } from '../sim/crafting.js';

/* "12 min", "1h 05m" */
export function fmtMin(m) {
  m = Math.max(0, Math.ceil(m - 1e-6));
  return m >= 60 ? Math.floor(m / 60) + 'h ' + String(m % 60).padStart(2, '0') + 'm' : m + ' min';
}
/* the same wait in real seconds at the current game speed */
function realLeft(m) {
  if (S.speed === 0) return 'paused';
  const s = Math.ceil(m / (MIN_PER_SEC * S.speed));
  return s >= 60 ? Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0') : s + ' s';
}
function jobTime(j) {
  const left = j.total - j.prog;
  return j.state === 'running'
    ? '⏱ ' + fmtMin(left) + ' left · ' + realLeft(left) + ' real'
    : '⌛ waits for an oven · takes ' + fmtMin(j.total);
}
export function queueRowsHTML() {
  if (!S.queue.length) return '<div class="empty">Queue empty. Tap CRAFT on a recipe to start a batch.</div>';
  let h = '';
  for (const j of S.queue) {
    const r = S.recipes.find((x) => x.id === j.rid);
    const p = clamp(j.prog / j.total, 0, 1);
    h += '<div class="qrow" data-j="' + j.id + '" data-s="' + j.state + '"><div class="row between"><b style="font-size:12px">' + esc(r ? r.name : '?') + ' ×' + j.qty + (j.tt > 1 ? ' <span class="tiny">tray ' + j.tn + '/' + j.tt + '</span>' : '') + '</b>' +
      '<span class="pill ' + (j.rush ? 'r' : 'b') + '">' + (j.rush ? 'RUSH' : 'normal') + ' <span class="qp">' + Math.round(p * 100) + '</span>%</span></div>' +
      '<div class="bar ' + (j.rush ? 'r' : '') + '"><i style="width:' + (p * 100) + '%"></i></div>' +
      '<div class="tiny qt">' + jobTime(j) + '</div>' +
      (j.state === 'queued'
        ? '<div class="qctl"><button class="btn sm" data-act="q-top" data-v="' + j.id + '" title="Bake this next">⏫ Next</button>' +
          '<button class="btn sm" data-act="q-up" data-v="' + j.id + '" aria-label="Move up">▲</button>' +
          '<button class="btn sm" data-act="q-down" data-v="' + j.id + '" aria-label="Move down">▼</button></div>'
        : '') + '</div>';
  }
  return h;
}
/* the oven pop-up (tap the oven, or the 🍳 chip) */
export function showQueueModal() {
  openModal('<h2>🍳 Craft Queue <span class="pill y">' + S.queue.length + ' in line · ' + jobSlots() + (jobSlots() === 1 ? ' oven' : ' ovens') + '</span></h2>' +
    '<div id="queueBox">' + queueRowsHTML() + '</div>' +
    '<div class="sep"></div><div class="row"><button class="btn wide gold" style="flex:1" data-act="tab" data-v="kitchen">Open Kitchen</button><button class="btn" data-act="close-modal">Close</button></div>');
}
/* the soonest running job, for the oven label and the chip */
export function nextDone() {
  let best = null;
  for (const j of S.queue) if (j.state === 'running' && (best === null || j.total - j.prog < best)) best = j.total - j.prog;
  return best;
}
/* cheap per-tick refresh: bars, percentages and countdowns of every visible queue row */
export function updateQueueLive() {
  const rows = document.querySelectorAll('[data-j]');
  if (rows.length || S.queue.length) {
    const ids = [...rows].map((r) => r.getAttribute('data-j') + ':' + r.getAttribute('data-s')).join(',');
    if (rows.length && ids !== S.queue.map((j) => j.id + ':' + j.state).join(',')) {       // a job finished or started: rebuild the lists
      document.querySelectorAll('#queueBox, #queueBox2').forEach((b) => { b.innerHTML = queueRowsHTML(); });
    } else {
      for (const j of S.queue) {
        document.querySelectorAll('[data-j="' + j.id + '"]').forEach((row) => {
          const p = clamp(j.prog / j.total, 0, 1);
          row.querySelector('.bar > i').style.width = p * 100 + '%';
          row.querySelector('.qp').textContent = Math.round(p * 100);
          row.querySelector('.qt').textContent = jobTime(j);
        });
      }
    }
  }
  if (!S.queue.length && document.querySelector('#queueBox .qrow, #queueBox2 .qrow')) {
    document.querySelectorAll('#queueBox, #queueBox2').forEach((b) => { b.innerHTML = queueRowsHTML(); });
  }
  const qv = $('qQueueV');
  if (qv) {
    const n = nextDone();
    qv.textContent = !S.queue.length ? 'idle' : n === null ? S.queue.length + ' waiting' : fmtMin(n) + (S.queue.length > 1 ? ' · +' + (S.queue.length - 1) : '');
    $('chipQueue').classList.toggle('hot', S.queue.length > 0);
  }
}
