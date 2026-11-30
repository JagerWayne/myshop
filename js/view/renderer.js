/* Sweet Tycoon — the renderer: a lit perspective 3D diorama (view/diorama.js) with a 2D canvas fallback. */
import { PHASE_HOME } from '../config.js';
import { S } from '../state.js';
import { $ } from '../dom.js';
import { HUD_H, setHudHeight } from './layout.js';
import { buildBackdrop, buildCounter, buildHomeBackdrop, counterCanvas, homeCanvas } from './backdrops.js';
import { webglWorks } from './webgl.js';
import { lightingState } from './sky.js';
import { createDiorama } from './diorama.js';

export const View = (() => {
  let stage, THREE = null, renderer = null, dio = null;
  let fb = null, fx = null, W = 0, H = 0, dpr = 1;
  let frameNo = 0, rmAt = -1e9, rm = false;
  const layoutRects = {};                                 // pick rectangles of the 2D layout (used by the fallback and before the 3D scene exists)

  function init(stageEl) {
    stage = stageEl;
    fb = $('fallbackCanvas');
    fx = fb.getContext('2d');
    resize();
  }
  /* inject = { THREE, makeRenderer } is for tests only */
  async function init3D(inject) {
    try {
      THREE = (inject && inject.THREE) || await import('../../vendor/three-0.187.0/three.module.js');
      renderer = inject && inject.makeRenderer ? inject.makeRenderer(THREE) : new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setClearColor(0x000000, 0);
      renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
      renderer.domElement.id = 'threeCanvas';
      renderer.domElement.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;z-index:1';
      renderer.setSize(W, H, false);
      // does WebGL really rasterise here? probed on a throw-away orthographic scene (headless / locked-down WebViews say yes but draw nothing)
      const probeScene = new THREE.Scene(), probeCam = new THREE.OrthographicCamera(0, W, 0, H, -500, 500);
      probeCam.position.set(0, 0, 100); probeScene.add(probeCam);
      if (!webglWorks(THREE, renderer, probeScene, probeCam, W, H)) {
        console.warn('WebGL present but not rasterising — falling back to the 2D renderer.');
        renderer.dispose();
        renderer = null;
        return false;
      }
      dio = createDiorama(THREE, renderer, W, H);
      stage.appendChild(renderer.domElement);
      fb.style.display = 'none';
      return true;
    } catch (e) {
      console.warn('Three.js unavailable, using 2D fallback renderer.', e);
      if (dio) { try { dio.dispose(); } catch (err) { /* ignore */ } dio = null; }
      if (renderer) { try { renderer.dispose(); } catch (err) { /* ignore */ } }
      renderer = null;
      return false;
    }
  }
  function resize() {
    W = stage.clientWidth || 360; H = stage.clientHeight || 300;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (fb) { fb.width = W * dpr; fb.height = H * dpr; fb.style.width = W + 'px'; fb.style.height = H + 'px'; fx.setTransform(dpr, 0, 0, dpr, 0, 0); }
    if (renderer) { renderer.setSize(W, H, false); if (dio) dio.resize(W, H); }
    const hud = $('hud');
    // the portrait header sits above the stage, so only an overlaid HUD (landscape) keeps the art clear
    setHudHeight(hud && getComputedStyle(hud).position === 'absolute' ? Math.round(hud.getBoundingClientRect().height) + 4 : 6);
    if (S.phase === PHASE_HOME) {
      buildHomeBackdrop(W, H);
    } else {
      buildBackdrop(W, H);
      buildCounter(W, Math.max(40, Math.round(H * 0.16)));
    }
  }
  const reducedMotion = (now) => {                           // asked at most once a second
    if (now - rmAt > 1000) { rmAt = now; rm = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); }
    return rm;
  };
  function render2D(list) {
    fx.clearRect(0, 0, W, H);
    for (const it of list) {
      fx.globalAlpha = it.alpha === undefined ? 1 : it.alpha;
      fx.drawImage(it.canvas, it.x - it.w / 2, it.y - it.h / 2, it.w, it.h);
    }
    fx.globalAlpha = 1;
  }
  function render(list) {
    frameNo++;
    for (const k in layoutRects) layoutRects[k].on = false;
    for (const it of list) if (it.id) { const r = layoutRects[it.id] || (layoutRects[it.id] = {}); r.x = it.x; r.y = it.y; r.w = it.w; r.h = it.h; r.on = true; }
    if (renderer && dio) {
      const now = performance.now();
      dio.render(list, lightingState(S.clock, S.weather, S.day), now, reducedMotion(now));
    } else render2D(list);
  }
  return {
    init, init3D, resize, render,
    get three() { return renderer; },
    threeLib: () => THREE,
    hudHeight: () => HUD_H,
    homeCanvas: () => homeCanvas,
    counterCanvas: () => counterCanvas,
    /* where a pickable item (the oven, the phone, a customer) is on screen right now, in stage pixels: { x, y, w, h } centred, or null.
       In 3D this follows the camera sway and the perspective; in the 2D fallback it is the layout rectangle. */
    rect: (id) => (renderer && dio ? dio.rect(id) : (layoutRects[id] && layoutRects[id].on ? layoutRects[id] : null)),
    debug: () => ({ hasRenderer: !!renderer, W, H, dioramaActive: !!dio, diorama: dio ? dio.debug() : null }),
  };
})();
