/* Sweet Tycoon — the renderer: Three.js orthographic sprite scene with a 2D fallback. */
import { PHASE_HOME } from '../config.js';
import { S } from '../state.js';
import { $ } from '../dom.js';
import { HUD_H, setHudHeight } from './layout.js';
import { buildBackdrop, buildCounter, buildHomeBackdrop, counterCanvas, homeCanvas } from './backdrops.js';
import { webglWorks } from './webgl.js';

export const View = (() => {
  let stage, three = null, THREE = null, renderer = null, scene = null, camera = null, sprites = [];
  let fb = null, fx = null, W = 0, H = 0, dpr = 1;
  const texCache = new Map(); // canvas -> {tex, last}
  let frameNo = 0;

  function init(stageEl) {
    stage = stageEl;
    fb = $('fallbackCanvas');
    fx = fb.getContext('2d');
    resize();
  }
  async function init3D() {
    try {
      THREE = await import('../../vendor/three-0.187.0/three.module.js');
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setClearColor(0x000000, 0);
      renderer.domElement.id = 'threeCanvas';
      renderer.domElement.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;z-index:1';
      scene = new THREE.Scene();
      camera = new THREE.OrthographicCamera(0, W, 0, H, -500, 500);
      camera.position.set(0, 0, 100);
      scene.add(camera);
      renderer.setSize(W, H, false);
      if (!webglWorks(THREE, renderer, scene, camera, W, H)) {
        console.warn('WebGL present but not rasterising — falling back to the 2D renderer.');
        renderer.dispose();
        renderer = null;
        return false;
      }
      stage.appendChild(renderer.domElement);
      fb.style.display = 'none';
      return true;
    } catch (e) {
      console.warn('Three.js unavailable, using 2D fallback renderer.', e);
      renderer = null;
      return false;
    }
  }
  function resize() {
    W = stage.clientWidth || 360; H = stage.clientHeight || 300;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (fb) { fb.width = W * dpr; fb.height = H * dpr; fb.style.width = W + 'px'; fb.style.height = H + 'px'; fx.setTransform(dpr, 0, 0, dpr, 0, 0); }
    if (renderer) { renderer.setSize(W, H, false); camera.left = 0; camera.right = W; camera.top = 0; camera.bottom = H; camera.updateProjectionMatrix(); }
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
  function texFor(canvas, rev) {
    let e = texCache.get(canvas);
    if (!e) {
      const t = new THREE.CanvasTexture(canvas);
      t.minFilter = THREE.LinearFilter; t.magFilter = THREE.LinearFilter;
      t.generateMipmaps = false; t.colorSpace = THREE.SRGBColorSpace;
      e = { tex: t, last: frameNo }; texCache.set(canvas, e);
    }
    e.last = frameNo;
    if (rev !== undefined && e.rev !== rev) { e.rev = rev; e.tex.needsUpdate = true; }   // a live canvas (the kitchen window) changed
    return e.tex;
  }
  function render3D(list) {
    while (sprites.length < list.length) {
      const m = new THREE.SpriteMaterial({ transparent: true, depthTest: false, depthWrite: false });
      const s = new THREE.Sprite(m);
      s.center.set(0.5, 0.5);
      scene.add(s); sprites.push(s);
    }
    for (let i = 0; i < sprites.length; i++) {
      const sp = sprites[i];
      if (i >= list.length) { sp.visible = false; continue; }
      const it = list[i];
      sp.visible = true;
      sp.material.map = texFor(it.canvas, it.rev);
      sp.material.opacity = it.alpha === undefined ? 1 : it.alpha;
      sp.material.needsUpdate = true;
      sp.position.set(it.x, it.y, it.z || 0);
      sp.scale.set(it.w, it.h, 1);
    }
    renderer.render(scene, camera);
    // dispose stale textures
    if ((frameNo & 31) === 0) {
      texCache.forEach((e, k) => { if (frameNo - e.last > 60) { e.tex.dispose(); texCache.delete(k); } });
    }
  }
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
    if (renderer) render3D(list); else render2D(list);
  }
  return {
    init, init3D, resize, render,
    get three() { return renderer; },
    threeLib: () => THREE,
    hudHeight: () => HUD_H,
    homeCanvas: () => homeCanvas,
    counterCanvas: () => counterCanvas,
    debug: () => ({
      hasRenderer: !!renderer, sprites: sprites.length, W, H,
      cam: camera ? [camera.left, camera.right, camera.top, camera.bottom, camera.position.x, camera.position.y, camera.position.z] : null,
      texCount: texCache.size,
      sprite0: sprites[0] ? { x: sprites[0].position.x, y: sprites[0].position.y, z: sprites[0].position.z, sx: sprites[0].scale.x, sy: sprites[0].scale.y, vis: sprites[0].visible, map: !!sprites[0].material.map, op: sprites[0].material.opacity } : null,
    }),
  };
})();
