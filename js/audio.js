/* Sweet Tycoon — procedural Web Audio: one-shot cues and the looping background music. */
import { S } from './state.js';

export const Audio = (() => {
  let ctx = null, master = null, bgmTimer = null, bgmOn = false;
  function ensure() {
    if (ctx) return ctx;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = 0.35; master.connect(ctx.destination);
    return ctx;
  }
  function resume() { const c = ensure(); if (c && c.state === 'suspended') c.resume(); }
  function tone(freq, dur, type, vol, delay, glide) {
    const c = ensure(); if (!c) return;
    const t0 = c.currentTime + (delay || 0);
    const o = c.createOscillator(), g = c.createGain();
    o.type = type || 'sine'; o.frequency.setValueAtTime(freq, t0);
    if (glide) o.frequency.exponentialRampToValueAtTime(Math.max(40, glide), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol || 0.25, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(master); o.start(t0); o.stop(t0 + dur + 0.03);
  }
  function noise(dur, vol, hp, delay) {
    const c = ensure(); if (!c) return;
    const t0 = c.currentTime + (delay || 0);
    const n = Math.floor(c.sampleRate * dur);
    const buf = c.createBuffer(1, n, c.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
    const s = c.createBufferSource(); s.buffer = buf;
    const f = c.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = hp || 1200;
    const g = c.createGain(); g.gain.setValueAtTime(vol || 0.12, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    s.connect(f); f.connect(g); g.connect(master); s.start(t0);
  }
  const api = {
    unlock() { resume(); },
    cash() { tone(1320, 0.09, 'square', 0.16); tone(1760, 0.16, 'square', 0.13, 0.07); tone(2640, 0.2, 'sine', 0.08, 0.14); },
    pour() { noise(0.28, 0.10, 2600); tone(520, 0.2, 'sine', 0.06, 0.02, 900); },
    timer() { tone(880, 0.1, 'triangle', 0.18); tone(660, 0.14, 'triangle', 0.16, 0.14); },
    chime() { tone(660, 0.14, 'sine', 0.14); tone(990, 0.18, 'sine', 0.12, 0.1); tone(1320, 0.2, 'sine', 0.09, 0.2); },
    angry() { tone(220, 0.22, 'sawtooth', 0.14, 0, 110); },
    click() { tone(440, 0.05, 'square', 0.07); },
    bad() { tone(180, 0.25, 'sawtooth', 0.12, 0, 120); },
    good() { tone(523, 0.1, 'triangle', 0.16); tone(659, 0.1, 'triangle', 0.16, 0.09); tone(784, 0.22, 'triangle', 0.16, 0.18); },
    bgm(on) {
      bgmOn = on; S.settings.bgm = on;
      if (bgmTimer) { clearInterval(bgmTimer); bgmTimer = null; }
      if (!on) return;
      const seq = [392, 523, 659, 523, 440, 523, 659, 784];
      let i = 0;
      bgmTimer = setInterval(() => {
        if (!bgmOn) return;
        const f = seq[i % seq.length]; i++;
        tone(f, 0.22, 'triangle', 0.05);
        tone(f / 2, 0.26, 'sine', 0.035, 0.02);
      }, 340);
    },
    toggleBgm() { api.bgm(!bgmOn); return bgmOn; },
    isBgm() { return bgmOn; },
  };
  return api;
})();
