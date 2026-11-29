/* Sweet Tycoon — the main simulation step: clock, spawns, queue AI and the day end. */
import { CALL_INTERVAL, CLOSE_MIN, MIN_PER_SEC, PHASE_HOME, PHASE_SHOP } from '../config.js';
import { S } from '../state.js';
import { clamp } from '../utils.js';
import { stageH, stageW } from '../dom.js';
import { Audio } from '../audio.js';
import { addBubble, addFloat, FX, OVEN, steam } from './effects.js';
import { spawnCustomer, spawnRatePerMin } from './demand.js';
import { generatePhoneOrder } from './phone.js';
import { repUpdate, serveCustomer } from './serving.js';
import { finishJob, jobSlots } from './crafting.js';
import { endDay } from './day.js';

let steamAcc = 0;
export function simStep(dtReal) {
  const speed = S.speed;
  if (speed === 0) return;
  const mins = dtReal * MIN_PER_SEC * speed;   // game minutes (clock, crafting)
  const rsec = dtReal * speed;                 // real seconds (patience, cashier, walking)
  const prevClock = S.clock;
  S.clock += mins;

  // spawning (retail foot traffic only — Phase 1 home kitchen spawns nothing)
  S.spawnAcc = (S.spawnAcc || 0) + spawnRatePerMin() * mins;
  while (S.spawnAcc >= 1) { S.spawnAcc--; spawnCustomer(); }

  // gentle phone calls (home phase + bulk orders after the shop opens)
  S.callAcc = (S.callAcc || 0) + mins;
  while (S.callAcc >= CALL_INTERVAL) {
    S.callAcc -= CALL_INTERVAL;
    if (generatePhoneOrder()) { /* new call */ }
  }

  // customers — HARD GATE: no walk-in queue AI before the shop is opened
  if (S.phase === PHASE_SHOP && S.shopOpen) {
  const W = stageW();
  const queue = S.customers.filter((c) => c.state === 'queue' || c.state === 'entering');
  queue.forEach((c, i) => {
    const spacing = 54;
    c.targetX = Math.max(30, W - 90 - i * spacing);
    c.floorY = stageH() - 26;
    if (c.state === 'entering') {
      c.x += (c.targetX - c.x) * Math.min(1, rsec * 1.4);
      if (Math.abs(c.targetX - c.x) < 4) c.state = 'queue';
    } else if (c.state === 'queue') {
      c.x += (c.targetX - c.x) * Math.min(1, rsec * 2.0);
      c.wait += rsec;
      c.patience -= rsec * (c.arch === 'kids' ? 1.5 : c.arch === 'office' ? 1.4 : 1);
      if (c.patience <= 0) {
        c.state = 'angry'; c.leaveTo = -70; c.mood = 'anger';
        S.stats.angry++; S.stats.dayAngry++;
        repUpdate(10);
        S.stats.satSum += 10; S.stats.satCount++; S.stats.daySat += 10; S.stats.daySatN++;
        addBubble('anger', c.x, c.floorY - 58); addFloat('TOO SLOW', '#ff7a6b', c.x, c.floorY - 78);
        Audio.angry();
        S.lastEventText = 'Customer walked out — waited too long.';
      }
    }
  });
  // leaving / cleanup
  for (const c of S.customers) {
    if (c.state === 'served' || c.state === 'angry' || c.state === 'leaving') {
      c.x -= rsec * 85;
      if (c.x < -60) c.dead = true;
    }
  }
  S.customers = S.customers.filter((c) => !c.dead);

  // auto-cashier (interval measured in real seconds)
  if (S.settings.autoCashier && S.staff.cashier > 0) {
    S.autoTimer = (S.autoTimer || 0) + rsec;
    const gap = Math.max(0.6, 2.2 - S.staff.cashier * 0.5);
    if (S.autoTimer >= gap) {
      S.autoTimer = 0;
      const q = S.customers.find((c) => c.state === 'queue');
      if (q) serveCustomer(q);
    }
  }
  }  // end HARD GATE (phase === SHOP && shopOpen)

  // craft queue
  for (const j of S.queue) {
    if (j.state === 'queued' && S.queue.filter((x) => x.state === 'running').length < jobSlots()) {
      j.state = 'running';
    }
  }
  for (const j of S.queue) {
    if (j.state !== 'running') continue;
    j.prog += mins;
    if (j.prog >= j.total) { finishJob(j); j.state = 'done'; }
  }
  S.queue = S.queue.filter((j) => j.state !== 'done');

  S.noStockNotice = (S.noStockNotice || 0) - mins;

  // hygiene drift (shop only)
  if (S.phase === PHASE_SHOP && S.shopOpen) S.hygiene = clamp(S.hygiene - mins * 0.0025, 0, 100);

  // oven steam while a batch bakes (home kitchen)
  if (S.phase === PHASE_HOME && OVEN.w && S.queue.some((j) => j.state === 'running')) {
    steamAcc += mins;
    while (steamAcc >= 0.7) { steamAcc -= 0.7; steam(OVEN.x + OVEN.w * 0.1, OVEN.y - OVEN.h * 0.42); }
  }

  // particles
  for (const p of FX) {
    p.x += (p.vx || 0) * mins * 0.5; p.y += p.vy * mins * 0.5; p.life -= mins * 0.6; p.vy *= 0.985;
    if (p.g) p.vy += p.g * mins * 0.5;                    // gravity (coins, sparks)
    if (p.s !== undefined) p.s = Math.max(0.05, p.s + (p.grow || 0) * mins * 0.5);
  }
  for (let i = FX.length - 1; i >= 0; i--) if (FX[i].life <= 0) FX.splice(i, 1);

  // day end
  if (prevClock < CLOSE_MIN && S.clock >= CLOSE_MIN) endDay();
}
