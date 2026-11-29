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
  const sfx = () => S.settings.sfx !== false;
  /* the oven hum: a low saw/triangle drone with a soft noise bed, faded in and out while a batch bakes */
  let hum = null;
  function ovenOn(on) {
    const c = ensure(); if (!c) return;
    if (on && sfx()) {
      if (hum) { hum.gain.gain.setTargetAtTime(0.085, c.currentTime, 0.4); clearTimeout(hum.stopT); return; }
      const gain = c.createGain(); gain.gain.value = 0.0001; gain.connect(master);
      const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 220; lp.connect(gain);
      const o1 = c.createOscillator(); o1.type = 'sawtooth'; o1.frequency.value = 58;
      const o2 = c.createOscillator(); o2.type = 'triangle'; o2.frequency.value = 117;
      const g2 = c.createGain(); g2.gain.value = 0.5;
      o1.connect(lp); o2.connect(g2); g2.connect(lp);
      const n = c.sampleRate * 2, buf = c.createBuffer(1, n, c.sampleRate), d = buf.getChannelData(0);
      let last = 0; for (let i = 0; i < n; i++) { last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02; d[i] = last * 3.2; }   // brown noise
      const ns = c.createBufferSource(); ns.buffer = buf; ns.loop = true;
      const nf = c.createBiquadFilter(); nf.type = 'lowpass'; nf.frequency.value = 480; const ng = c.createGain(); ng.gain.value = 0.55;
      ns.connect(nf); nf.connect(ng); ng.connect(gain);
      const lfo = c.createOscillator(); lfo.frequency.value = 0.35; const lg = c.createGain(); lg.gain.value = 0.012;
      lfo.connect(lg); lg.connect(gain.gain);
      o1.start(); o2.start(); ns.start(); lfo.start();
      gain.gain.setTargetAtTime(0.085, c.currentTime, 0.4);
      hum = { gain, nodes: [o1, o2, ns, lfo], stopT: 0 };
    } else if (hum) {
      const h = hum; hum = null;
      h.gain.gain.setTargetAtTime(0.0001, c.currentTime, 0.18);
      h.stopT = setTimeout(() => { h.nodes.forEach((n) => { try { n.stop(); } catch (e) {} }); h.gain.disconnect(); }, 900);
    }
  }
  const api = {
    unlock() { resume(); },
    oven: ovenOn,
    /* oven bell: three inharmonic partials with a long decay */
    ding() { if (!sfx()) return; [[1568, 0.2, 1.3], [2349, 0.12, 1.0], [3136, 0.07, 0.7]].forEach(([f, v, d]) => tone(f, d, 'sine', v)); noise(0.03, 0.08, 4000); },
    ring() { if (!sfx()) return; for (let i = 0; i < 2; i++) { tone(880, 0.09, 'square', 0.08, i * 0.22); tone(1175, 0.09, 'square', 0.08, i * 0.22 + 0.1); } },
    door() { if (!sfx()) return; tone(130, 0.14, 'triangle', 0.14, 0, 70); noise(0.1, 0.07, 900, 0.02); },
    thunk() { if (!sfx()) return; tone(110, 0.18, 'sine', 0.2, 0, 55); },
    cash() { if (!sfx()) return; tone(1320, 0.09, 'square', 0.16); tone(1760, 0.16, 'square', 0.13, 0.07); tone(2640, 0.2, 'sine', 0.08, 0.14); },
    pour() { if (!sfx()) return; noise(0.28, 0.10, 2600); tone(520, 0.2, 'sine', 0.06, 0.02, 900); },
    timer() { if (!sfx()) return; tone(880, 0.1, 'triangle', 0.18); tone(660, 0.14, 'triangle', 0.16, 0.14); },
    chime() { if (!sfx()) return; tone(660, 0.14, 'sine', 0.14); tone(990, 0.18, 'sine', 0.12, 0.1); tone(1320, 0.2, 'sine', 0.09, 0.2); },
    angry() { if (!sfx()) return; tone(220, 0.22, 'sawtooth', 0.14, 0, 110); },
    click() { if (!sfx()) return; tone(440, 0.05, 'square', 0.07); },
    bad() { if (!sfx()) return; tone(180, 0.25, 'sawtooth', 0.12, 0, 120); },
    good() { if (!sfx()) return; tone(523, 0.1, 'triangle', 0.16); tone(659, 0.1, 'triangle', 0.16, 0.09); tone(784, 0.22, 'triangle', 0.16, 0.18); },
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
