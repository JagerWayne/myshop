/* Sweet Tycoon — the lit 3D diorama behind the stage: a perspective camera, a wall plane and a floor/worktop plane that receive shadows,
   a real box oven and counter, and customers / props as lit, shadow-casting cards standing ON the floor. Text, bubbles and particles stay
   crisp unlit cards. The 2D scene builder (ui/scene.js) still produces a plain pixel-space draw list; this file places each item so that at
   rest it projects exactly onto its 2D position (so taps and the 2D fallback keep working) while its depth gives parallax and shadows. */

const FOV = 33, PITCH = (14 * Math.PI) / 180, SWAY = (1.2 * Math.PI) / 180;
const HK = 1 / Math.cos(PITCH);                       // vertical cards are tilted away from the view plane by the pitch: stretch to compensate

export function createDiorama(THREE, renderer, W0, H0) {
  let W = W0, H = H0, d = 1, tanH = 1, zW = 0, Yf = 0, zN = 0, wallCx = 0, built = '';
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(FOV, W / H, 10, 20000);
  const rest = new THREE.PerspectiveCamera(FOV, W / H, 10, 20000);       // the still pose all placement is computed against
  const P = new THREE.Vector3(), fwd = new THREE.Vector3(), dir = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  const tgt = new THREE.Vector3(0, 0, 0);
  const own = [];                                        // everything disposable that lives as long as the diorama
  const track = (x) => { own.push(x); return x; };
  const maxAniso = renderer.capabilities && renderer.capabilities.getMaxAnisotropy ? Math.min(4, renderer.capabilities.getMaxAnisotropy()) : 1;

  /* ---- lights: a fixed set (changing the light count would recompile every shader) ---- */
  const hemi = new THREE.HemisphereLight(0xffffff, 0x886644, 1.2); scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffffff, 1);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.6;
  scene.add(sun, sun.target);
  const ovenLight = new THREE.PointLight(0xff8a30, 0, 330, 1.5); ovenLight.position.set(0, -9999, 0); scene.add(ovenLight);

  /* ---- shared geometry / textures ---- */
  const cardGeo = track(new THREE.PlaneGeometry(1, 1));
  const boxGeo = track(new THREE.BoxGeometry(1, 1, 1));
  const blobGeo = track(new THREE.PlaneGeometry(1, 1)); blobGeo.rotateX(-Math.PI / 2);
  const white = track(new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1)); white.colorSpace = THREE.SRGBColorSpace; white.needsUpdate = true;
  const blobTex = (() => {
    const cvs = document.createElement('canvas'); cvs.width = cvs.height = 64;
    const g = cvs.getContext('2d'), r = g.createRadialGradient(32, 32, 2, 32, 32, 31);
    r.addColorStop(0, 'rgba(0,0,0,.85)'); r.addColorStop(0.6, 'rgba(0,0,0,.35)'); r.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = r; g.fillRect(0, 0, 64, 64);
    const t = track(new THREE.CanvasTexture(cvs)); t.colorSpace = THREE.SRGBColorSpace; return t;
  })();
  const blobMat = track(new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false, opacity: 0.4, polygonOffset: true, polygonOffsetFactor: -2, toneMapped: false }));

  /* canvas textures are made once per canvas and re-uploaded only when the item's `rev` changes; unused ones are freed */
  const texCache = new Map(); let frameNo = 0;
  function texFor(canvas, rev) {
    let e = texCache.get(canvas);
    if (!e) {
      const t = new THREE.CanvasTexture(canvas); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = maxAniso;
      e = { tex: t, last: frameNo, rev }; texCache.set(canvas, e);
    }
    e.last = frameNo;
    if (rev !== undefined && e.rev !== rev) { e.rev = rev; e.tex.needsUpdate = true; }
    return e.tex;
  }

  /* ---- card pools. Every material starts with a placeholder map, so swapping textures later never recompiles a shader ---- */
  const pools = { lit: [], bg: [], overlay: [], fx: [] }, used = { lit: 0, bg: 0, overlay: 0, fx: 0 };
  const USER = { lit: 1, bg: 2, overlay: 4, fx: 5 };
  function makeCard(variant) {
    let mat;
    if (variant === 'lit') mat = new THREE.MeshStandardMaterial({ map: white, transparent: true, alphaTest: 0.3, roughness: 0.92, metalness: 0 });
    else mat = new THREE.MeshBasicMaterial({ map: white, transparent: true, depthWrite: false, depthTest: variant === 'bg', toneMapped: false });
    track(mat);
    const m = new THREE.Mesh(cardGeo, mat);
    m.renderOrder = variant === 'overlay' ? 4 : variant === 'fx' ? 5 : 0;
    m.frustumCulled = false; scene.add(m);
    return { m, mat, tex: null };
  }
  function card(variant) {
    const list = pools[variant], i = used[variant]++;
    if (i >= list.length) list.push(makeCard(variant));
    const e = list[i]; e.m.visible = true; return e;
  }
  function skin(e, item) {
    const t = texFor(item.canvas, item.rev);
    if (e.tex !== t) { e.tex = t; e.mat.map = t; }
    e.mat.opacity = item.alpha === undefined ? 1 : item.alpha;
  }

  /* ---- geometry maths: rays from the REST camera through layout pixels ---- */
  function layout() {
    d = (H / 2) / Math.tan((FOV * Math.PI) / 360); tanH = Math.tan((FOV * Math.PI) / 360);
    rest.aspect = W / H; camera.aspect = W / H;
    rest.position.set(0, d * Math.sin(PITCH), d * Math.cos(PITCH)); rest.lookAt(tgt);
    rest.updateProjectionMatrix(); camera.updateProjectionMatrix(); rest.updateMatrixWorld(true);
    P.copy(rest.position); rest.getWorldDirection(fwd);
    zW = -0.2 * d;
  }
  function ray(px, py) {
    a.set((px / W) * 2 - 1, -((py / H) * 2 - 1), 0.5).unproject(rest); dir.copy(a).sub(P).normalize();
  }
  function hitZ(px, py, zl, out) { ray(px, py); const t = (zl - P.z) / dir.z; return out.copy(P).addScaledVector(dir, t); }
  function hitY(px, py, yl, out) { ray(px, py); const t = (yl - P.y) / dir.y; return t > 0 ? out.copy(P).addScaledVector(dir, t) : null; }
  const pxW = (pt) => (2 * b.copy(pt).sub(P).dot(fwd) * tanH) / H;       // world length of one layout pixel at that point
  /* the same, measured half-way up an object of layout height h standing at pt: tall things are not magnified at the top */
  const pxMid = (pt, h) => { const w0 = pxW(pt); pt.y += (h * w0 * HK) / 2; const w1 = pxW(pt); pt.y -= (h * w0 * HK) / 2; return w1; };

  /* ---- background: wall + floor planes cut from the backdrop canvas ---- */
  let wall = null, floor = null, bgCanvas = null;
  function dropBackground() {
    for (const o of [wall, floor]) if (o) { scene.remove(o.mesh); o.mesh.geometry.dispose(); o.mat.dispose(); o.tex.dispose(); }
    wall = floor = null;
  }
  function buildBackground(item) {
    dropBackground();
    const split = item.split || Math.round(H * 0.62), vb = 1 - split / H, pad = 0.04;
    const T = hitZ(W / 2, 0, zW, a.clone()), B = hitZ(W / 2, split, zW, b.clone()), L = hitZ(0, split / 2, zW, c.clone()), R = hitZ(W, split / 2, zW, new THREE.Vector3());
    Yf = B.y; wallCx = (L.x + R.x) / 2;
    const ww = (R.x - L.x) * (1 + 2 * pad), wh = (T.y - B.y) * (1 + pad);
    const N = hitY(W / 2, H, Yf, new THREE.Vector3()); zN = (N ? N.z : P.z - 50) + 8;
    const mk = (g, mat, canvas) => {
      const tex = new THREE.CanvasTexture(canvas); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = maxAniso;
      mat.map = tex; const mesh = new THREE.Mesh(g, mat); mesh.receiveShadow = true; scene.add(mesh); return { mesh, mat, tex };
    };
    const wg = new THREE.PlaneGeometry(ww, wh), wu = wg.attributes.uv, vt = 1 + pad * (1 - vb);
    [[-pad, vt], [1 + pad, vt], [-pad, vb], [1 + pad, vb]].forEach(([u, v], i) => wu.setXY(i, u, v));
    wall = mk(wg, new THREE.MeshStandardMaterial({ roughness: 0.95, metalness: 0, transparent: true, alphaTest: 0.5 }), item.canvas);
    wall.mesh.position.set(wallCx, Yf + wh / 2, zW);
    const fg = new THREE.PlaneGeometry(ww, zN - zW), fu = fg.attributes.uv;
    [[-pad, vb], [1 + pad, vb], [-pad, 0], [1 + pad, 0]].forEach(([u, v], i) => fu.setXY(i, u, v));
    floor = mk(fg, new THREE.MeshStandardMaterial({ roughness: 0.78, metalness: 0 }), item.canvas);
    floor.mesh.rotation.x = -Math.PI / 2; floor.mesh.position.set(wallCx, Yf, (zW + zN) / 2);
    bgCanvas = item.canvas; built = W + 'x' + H + ':' + split;
    // shadow camera: covers the whole visible set
    const sc = sun.shadow.camera; sc.left = -W * 0.8; sc.right = W * 0.8; sc.top = H * 0.9; sc.bottom = -H * 0.9; sc.near = 1; sc.far = d * 7; sc.updateProjectionMatrix();
  }

  /* ---- the oven (a real box with a glowing door) and the shop counter (a real box) ---- */
  let oven = null, counter = null;
  function ovenObj() {
    if (oven) return oven;
    const body = new THREE.Mesh(boxGeo, track(new THREE.MeshStandardMaterial({ color: '#5c5a63', roughness: 0.5, metalness: 0.35 }))); body.castShadow = body.receiveShadow = true;
    const glow = new THREE.Mesh(cardGeo, track(new THREE.MeshStandardMaterial({ color: '#1a0f08', emissive: '#ff7a1a', emissiveIntensity: 0, transparent: true, opacity: 0, roughness: 0.2 })));
    const g = new THREE.Group(); g.add(body); g.add(glow); scene.add(g);
    oven = { g, body, glow, front: null }; return oven;
  }
  function counterObj() {
    if (counter) return counter;
    const side = track(new THREE.MeshStandardMaterial({ color: '#a9693b', roughness: 0.7 })), top = track(new THREE.MeshStandardMaterial({ color: '#d29a63', roughness: 0.55 }));
    const dark = track(new THREE.MeshStandardMaterial({ color: '#6b4226', roughness: 0.9 })), front = track(new THREE.MeshStandardMaterial({ map: white, roughness: 0.6 }));
    const mesh = new THREE.Mesh(boxGeo, [side, side, top, dark, front, dark]); mesh.castShadow = mesh.receiveShadow = true; scene.add(mesh);
    counter = { mesh, front }; return counter;
  }

  /* ---- picking: the projected rectangle (stage px) of every item that has an id, from the camera as it is right now ---- */
  const rects = {}, pt = new THREE.Vector3();
  function project(id, cx, cy, cz, hw, hh) {
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    for (let i = 0; i < 4; i++) {
      pt.set(cx + (i & 1 ? hw : -hw), cy + (i & 2 ? hh : -hh), cz).project(camera);
      const px = ((pt.x + 1) / 2) * W, py = ((1 - pt.y) / 2) * H;
      if (px < x0) x0 = px; if (px > x1) x1 = px; if (py < y0) y0 = py; if (py > y1) y1 = py;
    }
    const r = rects[id] || (rects[id] = { x: 0, y: 0, w: 0, h: 0 });
    r.x = (x0 + x1) / 2; r.y = (y0 + y1) / 2; r.w = x1 - x0; r.h = y1 - y0; r.on = true;
  }

  const F = new THREE.Vector3(), Q = new THREE.Vector3();
  let swayT = 0, curSplit = 0;
  function render(list, lit, now, reduced) {
    frameNo++;
    if (built.indexOf(W + 'x' + H) !== 0) layout();
    for (const k in used) used[k] = 0;
    let bg = null;
    for (const it of list) if (it.kind === 'backdrop') { bg = it; break; }
    if (bg && !bg.split) bg.split = Math.round(H * 0.62);
    if (bg && (bg.canvas !== bgCanvas || built !== W + 'x' + H + ':' + bg.split)) buildBackground(bg);
    if (!wall) return;
    if (!bg) bg = { canvas: bgCanvas, split: curSplit };
    curSplit = bg.split;
    for (const k in rects) rects[k].on = false;
    // camera: a slow orbit around the middle of the stage (off with reduced motion)
    swayT = now / 1000;
    const yaw = reduced ? 0 : Math.sin(swayT * 0.35) * SWAY, el = PITCH + (reduced ? 0 : Math.sin(swayT * 0.27 + 1) * SWAY * 0.7);
    camera.position.set(Math.sin(yaw) * Math.cos(el) * d, Math.sin(el) * d, Math.cos(yaw) * Math.cos(el) * d); camera.lookAt(tgt); camera.updateMatrixWorld(true);
    // sun / moon + sky fill
    hemi.color.setRGB(lit.fill[0], lit.fill[1], lit.fill[2], THREE.SRGBColorSpace); hemi.groundColor.setRGB(lit.ground[0], lit.ground[1], lit.ground[2], THREE.SRGBColorSpace);
    hemi.intensity = lit.fillIntensity * Math.PI;
    sun.color.setRGB(lit.color[0], lit.color[1], lit.color[2], THREE.SRGBColorSpace); sun.intensity = lit.intensity * 0.85 * Math.PI;
    a.set(lit.dir[0], lit.dir[1], lit.dir[2]).normalize().multiplyScalar(d * 2.6);
    sun.position.set(wallCx * 0.2 + a.x, Yf + a.y, zW * 0.3 + a.z); sun.target.position.set(wallCx * 0.2, Yf * 0.6, zW * 0.3); sun.target.updateMatrixWorld();
    blobMat.opacity = 0.16 + 0.26 * Math.min(1, lit.intensity);
    let ovenOn = false, counterOn = false, blobs = 0;
    for (const it of list) {
      const kind = it.kind || 'card';
      if (kind === 'backdrop') continue;
      if (kind === 'sky' || kind === 'glass') {                                         // behind / just in front of the wall
        const e = card('bg'); skin(e, it); e.m.renderOrder = kind === 'sky' ? -2 : 1;
        hitZ(it.x, it.y, kind === 'sky' ? zW - 0.1 * d : zW + 5, F); const pw = pxW(F) * (kind === 'sky' ? 1.12 : 1);
        e.m.position.copy(F); e.m.scale.set(it.w * pw, it.h * pw, 1); e.m.castShadow = false; continue;
      }
      if (kind === 'fx') {                                                              // particles: in front of everything
        const e = card('fx'); skin(e, it); hitZ(it.x, it.y, Math.min(zN + 30, P.z - 60), F); const pw = pxW(F);
        e.m.position.copy(F); e.m.scale.set(it.w * pw, it.h * pw, 1); continue;
      }
      const feet = it.foot !== undefined ? it.foot : it.y + it.h / 2, onWall = it.layer === 'wall' || feet < (bg.split || 0) - 1;
      if (kind === 'oven' || kind === 'counter') {
        const g0 = hitY(it.x, feet, Yf, F) || F.set(0, Yf, 0), zf = g0.z, pw = pxMid(F, it.h), ww = it.w * pw, hh = it.h * pw * HK;
        if (kind === 'oven') {
          const o = ovenObj(); ovenOn = true; o.g.visible = true;
          const bw = it.w * 0.86, bh = it.h * 0.84;
          o.body.scale.set(bw * pw, bh * pw * HK, it.w * 0.5 * pw); o.body.position.set(F.x, Yf + (bh * pw * HK) / 2, zf - it.w * 0.25 * pw - 0.3);
          if (!o.front) o.front = makeCard('lit');                                       // the oven keeps its own card (not from the shared pool)
          const e = o.front; e.m.visible = true; skin(e, { canvas: it.plain || it.canvas, rev: it.rev }); e.m.position.set(F.x, Yf + hh / 2, zf + 0.5); e.m.scale.set(ww, hh, 1); e.m.castShadow = true; e.m.receiveShadow = true;
          const gl = it.glow || 0, gx = (it.w - bw) / 2 + 8, gy = (it.h - bh) + bh * 0.28, gw = bw - 16, gh = bh * 0.6;
          o.glow.position.set(F.x + (gx + gw / 2 - it.w / 2) * pw, Yf + (it.h - (gy + gh / 2)) * pw * HK, zf + 1.4); o.glow.scale.set(gw * pw, gh * pw * HK, 1);
          o.glow.material.opacity = gl ? 0.5 + gl * 0.15 : 0; o.glow.material.emissiveIntensity = gl * 0.9 * (0.9 + 0.1 * Math.sin(swayT * 7));
          ovenLight.position.set(F.x, Yf + it.h * pw * 0.5, zf + 46); ovenLight.intensity = gl ? 220 * gl : 0;
          if (it.id) project(it.id, F.x, Yf + hh / 2, zf, ww / 2, hh / 2);
        } else {
          const o = counterObj(); counterOn = true; o.mesh.visible = true;
          const depth = 70 * pw; o.mesh.scale.set(ww, hh, depth); o.mesh.position.set(F.x, Yf + hh / 2, zf - depth / 2);
          const t = texFor(it.canvas, it.rev); if (o.front.map !== t) o.front.map = t;
        }
        continue;
      }
      const overlay = kind === 'overlay', variant = overlay ? 'overlay' : (it.lit === false ? 'overlay' : 'lit');
      let zl;
      if (onWall) zl = zW + (it.dz !== undefined ? it.dz : 18);
      else { const g0 = hitY(it.x, feet, Yf, Q); zl = g0 ? g0.z : zW + 18; }
      const e = card(variant); skin(e, it);
      if (variant === 'lit') {
        // standing card: its bottom edge sits on the floor at the feet pixel (or on the wall shelf), so it shadows and is shadowed correctly
        const base = onWall ? hitZ(it.x, it.y + it.h / 2, zl, F) : hitY(it.x, feet, Yf, F) || F.set(0, Yf, zl), pw = pxMid(F, it.h), hh = it.h * pw * HK;
        const lift = (it.lift || 0) * pw * HK;
        e.m.position.set(F.x, (onWall ? F.y : Yf) + hh / 2 + lift, F.z); e.m.scale.set(it.w * pw, hh, 1);
        e.m.castShadow = it.cast !== false; e.m.receiveShadow = true;
        if (it.id) project(it.id, e.m.position.x, e.m.position.y, e.m.position.z, (it.w * pw) / 2, hh / 2);
        if (it.blob && !onWall && blobs < 40) {
          const bm = blobPool(blobs++); bm.visible = true; bm.position.set(F.x, Yf + 0.5, F.z); bm.scale.set(it.w * pw * it.blob, 1, it.w * pw * it.blob * 0.34);
        }
      } else {
        hitZ(it.x, it.y, zl + 2, F); const pw = pxW(F);
        e.m.position.copy(F); e.m.scale.set(it.w * pw, it.h * pw, 1); e.m.castShadow = false;
      }
    }
    for (const k in pools) for (let i = used[k]; i < pools[k].length; i++) pools[k][i].m.visible = false;
    if (oven && !ovenOn) { oven.g.visible = false; ovenLight.intensity = 0; if (oven.front) oven.front.m.visible = false; }
    if (counter && !counterOn) counter.mesh.visible = false;
    for (let i = blobs; i < blobMeshes.length; i++) blobMeshes[i].visible = false;
    renderer.render(scene, camera);
    if ((frameNo & 31) === 0) texCache.forEach((e, k) => { if (frameNo - e.last > 90) { e.tex.dispose(); texCache.delete(k); } });
  }
  const blobMeshes = [];
  function blobPool(i) {
    if (!blobMeshes[i]) { const m = new THREE.Mesh(blobGeo, blobMat); m.frustumCulled = false; m.renderOrder = 1; scene.add(m); blobMeshes[i] = m; }
    return blobMeshes[i];
  }

  layout();
  return {
    render,
    resize(w, h) { W = w; H = h; built = ''; layout(); },
    /* where an item is on screen right now (stage px), or null */
    rect: (id) => (rects[id] && rects[id].on ? rects[id] : null),
    debug: () => ({ cards: used, blobs: blobMeshes.length, tex: texCache.size, zW, Yf, zN, d }),
    dispose() {
      dropBackground();
      texCache.forEach((e) => e.tex.dispose()); texCache.clear();
      for (const k in pools) for (const e of pools[k]) scene.remove(e.m);
      for (const o of own) { try { o.dispose(); } catch (e) { /* gone */ } }
      own.length = 0;
      try { sun.shadow.dispose(); } catch (e) { /* ignore */ }
      scene.clear();
    },
    rest, camera, scene, hemi, sun,
  };
}
