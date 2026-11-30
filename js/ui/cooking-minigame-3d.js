/* Sweet Tycoon — the 3D cooking stage: a Three.js perspective scene (walnut counter, bowl, whisk, pin, dough, oven gauge) lit by a procedural
   warm-kitchen environment map (PMREM), ACES tone mapping and a 1024px shadow map, that draws the
   state of the mini-game steps in cooking-minigame.js. The steps keep all the rules and scoring; this file only shows them and maps
   the pointer onto the counter. Everything it creates is tracked and disposed when the station closes (renderer and GL context too).
   The caller passes THREE (the module the main renderer already loaded), so no second copy is fetched. */

const TAU = Math.PI * 2;
const SCALE = 100;                                      // logical mini-game pixels per world unit
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const toWorld = (lx, ly) => [(lx - 180) / SCALE, (ly - 150) / SCALE];
const BOWL_Z = 0.17, BATTER_Y = 0.3;

export function createStage3D(THREE, o) {
  const host = o.host, reduced = !!o.reduced;
  const canvas = document.createElement('canvas');
  canvas.className = 'cook3d';
  canvas.setAttribute('role', 'img'); canvas.setAttribute('aria-label', '3D cooking mini-game');
  host.appendChild(canvas);

  /* ---- tracked resources: everything disposable is registered in a scope and released with it ---- */
  const stats = { made: 0, disposed: 0, steps: 0 };
  const glob = [], stepScope = [];
  let scope = glob;
  const own = (x) => { scope.push(x); stats.made++; return x; };
  const release = (list) => { for (const x of list) { try { x.dispose(); } catch (e) { /* already gone */ } stats.disposed++; } list.length = 0; };

  let renderer;
  try {
    renderer = o.makeRenderer ? o.makeRenderer(canvas) : new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
  } catch (e) { canvas.remove(); throw e; }
  const dpr = Math.min((typeof window !== 'undefined' && window.devicePixelRatio) || 1, 2);
  renderer.setPixelRatio(dpr);
  if (renderer.shadowMap) { renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; }
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  const cw0 = canvas.clientWidth || 360, ch0 = canvas.clientHeight || 300;
  renderer.setSize(cw0, ch0, false);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#f1dcb9');
  const camera = new THREE.PerspectiveCamera(50, cw0 / ch0, 0.1, 40);                 // wide, low and close: real perspective on the bowl and tools
  const camBase = new THREE.Vector3(0, 1.85, 3.05), lookAt = new THREE.Vector3(0, 0.22, 0.2);
  camera.position.copy(camBase); camera.lookAt(lookAt); camera.updateMatrixWorld();
  const raycaster = new THREE.Raycaster(), ndc = new THREE.Vector2();

  /* ---- helpers ---- */
  const std = (color, extra) => own(new THREE.MeshStandardMaterial(Object.assign({ color, roughness: 0.72, metalness: 0.02 }, extra || {})));
  const geo = (g) => own(g);
  function mesh(g, m, x, y, z, parent, cast) {
    const mm = new THREE.Mesh(g, m);
    mm.position.set(x || 0, y || 0, z || 0);
    mm.castShadow = cast !== false; mm.receiveShadow = true;
    if (parent) parent.add(mm);
    return mm;
  }
  function canvasTex(w, h, draw) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    draw(c.getContext('2d'), w, h);
    const t = own(new THREE.CanvasTexture(c)); t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }
  const tmpC = new THREE.Color();
  const rgb = (hex) => { tmpC.set(hex); return [tmpC.r, tmpC.g, tmpC.b]; };

  /* ---- the permanent set: counter, wall, lights, one shared particle pool ---- */
  const roughTex = canvasTex(128, 128, (g, w, h) => {
    g.fillStyle = '#8c8c8c'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 70; i++) { const v = 90 + ((i * 53) % 90); g.fillStyle = 'rgb(' + v + ',' + v + ',' + v + ')'; g.fillRect(0, (i * 29) % h, w, 1 + (i % 3)); }
  });
  roughTex.colorSpace = THREE.NoColorSpace;                // data, not colour
  const wood = canvasTex(256, 256, (g, w, h) => {          // rich dark walnut
    g.fillStyle = '#5a3419'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 70; i++) { g.fillStyle = 'rgba(' + (25 + (i * 7) % 30) + ',12,4,' + (0.1 + (i % 5) * 0.04) + ')'; g.fillRect(0, (i * 29) % h, w, 1 + (i % 4)); }
    for (let i = 0; i < 24; i++) { g.fillStyle = 'rgba(190,120,60,' + (0.05 + (i % 3) * 0.03) + ')'; g.fillRect(0, (i * 71) % h, w, 1); }
  });
  mesh(geo(new THREE.BoxGeometry(8, 0.3, 5)), std('#ffffff', { map: wood, roughnessMap: roughTex, roughness: 0.85 }), 0, -0.15, 0.2, scene, false);
  mesh(geo(new THREE.PlaneGeometry(10, 5)), std('#d9a86a', { roughness: 1 }), 0, 2, -2.4, scene, false);
  scene.add(new THREE.AmbientLight('#fff1dc', 0.45));
  const key = new THREE.DirectionalLight('#ffe2b8', 3.1);
  key.position.set(2.2, 4.2, 2.4); key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024); key.shadow.camera.left = -2.6; key.shadow.camera.right = 2.6; key.shadow.camera.top = 2.6; key.shadow.camera.bottom = -2.6;
  key.shadow.camera.near = 1; key.shadow.camera.far = 10; key.shadow.bias = -0.0004; key.shadow.normalBias = 0.02;
  scene.add(key);
  const rim = new THREE.DirectionalLight('#bcd6ff', 1.1); rim.position.set(-3, 2.2, -3); scene.add(rim);   // cool rim light from behind

  /* a small procedural warm-kitchen studio, baked once into a PMREM environment map so metal and ceramic have something to reflect */
  let envRT = null;
  const tmp = [];
  try {
    const pm = own(new THREE.PMREMGenerator(renderer));
    const es = new THREE.Scene(); scope = tmp;
    const slab = (w, h, d, x, y, z, color, k, back) => {
      const c = new THREE.Color(color).multiplyScalar(k);
      const m = new THREE.Mesh(geo(new THREE.BoxGeometry(w, h, d)), own(new THREE.MeshBasicMaterial({ color: c, side: back ? THREE.BackSide : THREE.FrontSide })));
      m.position.set(x, y, z); es.add(m);
    };
    slab(24, 12, 24, 0, 3, 0, '#3a2a22', 1, true);       // warm dim room
    slab(7, 0.2, 7, 0, 5.4, 0, '#fff1d8', 7);            // big soft box overhead
    slab(0.2, 4.5, 7, -9, 3, 0, '#cfe3ff', 4);           // cool window on the left
    slab(2.4, 2.4, 0.2, 7, 3.5, 5, '#ffb060', 4);        // warm lamp front right
    slab(24, 0.2, 24, 0, -2.9, 0, '#6a4428', 1);         // wooden floor
    scope = glob;
    envRT = pm.fromScene(es, 0.04); own(envRT);
    release(tmp);                                        // the temporary studio is no longer needed once baked
    scene.environment = envRT.texture; scene.environmentIntensity = 0.9;
  } catch (e) { scope = glob; release(tmp); envRT = null; /* no PMREM here: the direct lights still light the scene */ }

  const PN = 420, pPos = new Float32Array(PN * 3), pCol = new Float32Array(PN * 3), pVel = new Float32Array(PN * 3), pLife = new Float32Array(PN);
  for (let i = 0; i < PN; i++) pPos[i * 3 + 1] = -50;
  const dot = canvasTex(32, 32, (g) => { const r = g.createRadialGradient(16, 16, 1, 16, 16, 15); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 32, 32); });
  const pGeo = geo(new THREE.BufferGeometry());
  pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3)); pGeo.setAttribute('color', new THREE.BufferAttribute(pCol, 3));
  const points = new THREE.Points(pGeo, own(new THREE.PointsMaterial({ size: 0.09, map: dot, vertexColors: true, transparent: true, depthWrite: false, alphaTest: 0.02 })));
  points.frustumCulled = false; scene.add(points);
  let pHead = 0, pStop = 0;
  function emit(x, y, z, vx, vy, vz, life, c) {
    const i = pHead; pHead = (pHead + 1) % PN;
    pPos[i * 3] = x; pPos[i * 3 + 1] = y; pPos[i * 3 + 2] = z;
    pVel[i * 3] = vx; pVel[i * 3 + 1] = vy; pVel[i * 3 + 2] = vz; pLife[i] = life;
    pCol[i * 3] = c[0]; pCol[i * 3 + 1] = c[1]; pCol[i * 3 + 2] = c[2];
  }
  function stepParticles(dt) {
    for (let i = 0; i < PN; i++) {
      if (pLife[i] <= 0) continue;
      pLife[i] -= dt; pVel[i * 3 + 1] -= 5.5 * dt;
      pPos[i * 3] += pVel[i * 3] * dt; pPos[i * 3 + 1] += pVel[i * 3 + 1] * dt; pPos[i * 3 + 2] += pVel[i * 3 + 2] * dt;
      if (pPos[i * 3 + 1] < pStop || pLife[i] <= 0) { pLife[i] = 0; pPos[i * 3 + 1] = -50; }
    }
    pGeo.attributes.position.needsUpdate = true; pGeo.attributes.color.needsUpdate = true;
  }
  const FLOUR = rgb('#fff6e0'), GOLD = rgb('#ffd45e'), WHITE = rgb('#ffffff');
  /* soft contact shadow under things that sit on the counter (the shadow map is too coarse to ground small props) */
  const blobTex = canvasTex(64, 64, (g) => { const r = g.createRadialGradient(32, 32, 2, 32, 32, 31); r.addColorStop(0, 'rgba(0,0,0,.85)'); r.addColorStop(0.55, 'rgba(0,0,0,.4)'); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); });
  const blobGeo = geo(new THREE.PlaneGeometry(1, 1)); blobGeo.rotateX(-Math.PI / 2);
  const blobMat = own(new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false, opacity: 0.55, polygonOffset: true, polygonOffsetFactor: -2 }));
  function contact(parent, x, z, rx, rz) { const m = new THREE.Mesh(blobGeo, blobMat); m.position.set(x, 0.004, z); m.scale.set(rx * 2, 1, rz * 2); parent.add(m); return m; }

  /* ---- shared props ---- */
  function bowlProp(parent) {
    const prof = [[0.55, 0], [0.75, 0.06], [0.95, 0.25], [1.05, 0.5], [1.08, 0.56], [1.0, 0.56], [0.9, 0.5], [0.86, 0.25], [0.7, 0.08], [0, 0.04]].map(([x, y]) => new THREE.Vector2(x, y));
    const b = mesh(geo(new THREE.LatheGeometry(prof, 40)), std('#fff3dc', { roughness: 0.28, side: THREE.DoubleSide }), 0, 0, 0, parent);
    mesh(geo(new THREE.TorusGeometry(1.045, 0.03, 10, 64)), std('#d9dde3', { metalness: 0.95, roughness: 0.18 }), 0, 0.56, 0, parent).rotation.x = Math.PI / 2;   // polished rim: reflects the studio
    contact(parent, 0, 0, 1.3, 1.3);
    return b;
  }
  /* a flat disc of "batter" built from rings so the surface can ripple */
  function batterGrid(R) {
    const NR = 9, NS = 36, n = 1 + NR * NS, pos = new Float32Array(n * 3), uv = new Float32Array(n * 2), idx = [];
    uv[0] = 0.5; uv[1] = 0.5;
    for (let k = 1; k <= NR; k++) for (let j = 0; j < NS; j++) {
      const a = (j / NS) * TAU, r = (R * k) / NR, i = 1 + (k - 1) * NS + j;
      pos[i * 3] = Math.cos(a) * r; pos[i * 3 + 2] = Math.sin(a) * r;
      uv[i * 2] = 0.5 + Math.cos(a) * (k / NR) * 0.5; uv[i * 2 + 1] = 0.5 + Math.sin(a) * (k / NR) * 0.5;
    }
    for (let j = 0; j < NS; j++) idx.push(0, 1 + ((j + 1) % NS), 1 + j);
    for (let k = 1; k < NR; k++) for (let j = 0; j < NS; j++) {
      const a = 1 + (k - 1) * NS + j, b = 1 + (k - 1) * NS + ((j + 1) % NS), c = 1 + k * NS + j, d = 1 + k * NS + ((j + 1) % NS);
      idx.push(a, b, c, b, d, c);
    }
    const g = geo(new THREE.BufferGeometry());
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(idx);
    g.computeVertexNormals();
    return { g, pos, NR, NS, R };
  }
  function rippleGrid(grid, amp, t, freq, speed) {
    const { pos, NR, NS, R } = grid;
    for (let k = 1; k <= NR; k++) {
      const r = (R * k) / NR, y = amp * Math.sin(r * freq - t * speed) * (1 - (r / R) * 0.6);
      for (let j = 0; j < NS; j++) pos[(1 + (k - 1) * NS + j) * 3 + 1] = y;
    }
    pos[1] = amp * Math.sin(-t * speed);
    grid.g.attributes.position.needsUpdate = true; grid.g.computeVertexNormals();
  }
  const streakTex = (hue) => canvasTex(256, 256, (g, w, h) => {
    g.clearRect(0, 0, w, h); g.translate(w / 2, h / 2); g.lineCap = 'round';
    for (let k = 0; k < 3; k++) {
      g.beginPath();
      for (let t = 0; t <= 1; t += 0.03) { const a = t * 5 + (k * TAU) / 3, r = t * 120; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
      g.strokeStyle = k % 2 ? 'rgba(255,248,230,.95)' : hue; g.lineWidth = 22; g.stroke();
    }
  });

  /* ---- step builders: each returns { group, update(dt, t) } and reads the step's state getters every frame ---- */
  function buildPour(step) {
    const group = new THREE.Group();
    const bowl = new THREE.Group(); bowl.position.set(0, 0, BOWL_Z); group.add(bowl); bowlProp(bowl);
    const FLOOR = 0.05, H = 0.5;
    const mound = mesh(geo(new THREE.SphereGeometry(0.8, 28, 12, 0, TAU, 0, Math.PI / 2)), std('#fffaf0', { roughness: 0.95 }), 0, FLOOR, 0, bowl);
    const band = mesh(geo(new THREE.CylinderGeometry(0.88, 0.88, step.half * 2 * H, 48, 1, true)), std('#ffd45e', { transparent: true, opacity: 0.32, side: THREE.DoubleSide, emissive: '#e58e1a', emissiveIntensity: 0.5, depthWrite: false }), 0, FLOOR + step.center * H, 0, bowl, false);
    mesh(geo(new THREE.TorusGeometry(0.88, 0.018, 8, 64)), std('#ffd45e', { emissive: '#ffb02e', emissiveIntensity: 1.3 }), 0, FLOOR + step.center * H, 0, bowl, false).rotation.x = Math.PI / 2;
    const can = new THREE.Group(); can.position.set(0.5, 0.95, BOWL_Z); group.add(can);
    mesh(geo(new THREE.CylinderGeometry(0.3, 0.3, 0.8, 24)), std('#f2b84a', { roughness: 0.35, metalness: 0.15 }), 0, 0, 0, can);
    mesh(geo(new THREE.CylinderGeometry(0.2, 0.3, 0.16, 24)), std('#c7a05a'), 0, 0.47, 0, can);
    mesh(geo(new THREE.CylinderGeometry(0.33, 0.33, 0.22, 24)), std('#ffffff', { map: canvasTex(128, 64, (g, w, h) => { g.fillStyle = '#fff8e6'; g.fillRect(0, 0, w, h); g.fillStyle = '#7c5c46'; g.font = '800 28px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('FLOUR', w / 2, h / 2); }) }), 0, -0.05, 0, can);
    let tilt = 0.15;
    return {
      group,
      update(dt) {
        const lvl = step.p;
        mound.scale.y = Math.max(0.03, (lvl * H) / 0.8);
        pStop = FLOOR + lvl * H * 0.8;
        tilt += ((step.hold ? 1.95 : 0.15) - tilt) * Math.min(1, dt * 6);
        can.rotation.z = tilt;
        if (step.hold && tilt > 1.4) {
          const lipX = can.position.x - 0.5 * Math.sin(tilt), lipY = can.position.y + 0.5 * Math.cos(tilt);
          const n = reduced ? 3 : Math.max(1, Math.round(dt * 150));
          for (let k = 0; k < n; k++) emit(lipX, lipY, BOWL_Z + (Math.random() - 0.5) * 0.12, -0.15 + Math.random() * 0.1, -0.5, (Math.random() - 0.5) * 0.1, 1.2, k % 2 ? FLOUR : WHITE);
        }
      },
    };
  }

  function buildStir(step, hue) {
    const group = new THREE.Group();
    const bowl = new THREE.Group(); bowl.position.set(0, 0, BOWL_Z); group.add(bowl); bowlProp(bowl);
    const grid = batterGrid(0.88);
    const raw = new THREE.Color('#efe3c6'), done = new THREE.Color(hue), col = new THREE.Color();
    const baseMat = std('#efe3c6', { roughness: 0.35 });
    mesh(grid.g, baseMat, 0, BATTER_Y, 0, bowl, false);
    const overMat = std('#ffffff', { map: streakTex(hue), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, roughness: 0.35 });
    const over = mesh(grid.g, overMat, 0, BATTER_Y + 0.004, 0, bowl, false);
    const whisk = new THREE.Group(); group.add(whisk);
    mesh(geo(new THREE.CylinderGeometry(0.04, 0.05, 0.75, 12)), std('#b98a54'), 0, 0.5, 0, whisk);
    for (let k = 0; k < 5; k++) { const t = mesh(geo(new THREE.TorusGeometry(0.17, 0.014, 8, 24)), std('#e6e9ee', { metalness: 1, roughness: 0.14 }), 0, 0.02, 0, whisk); t.rotation.y = (k / 5) * Math.PI; }
    let spin = 0;
    return {
      group,
      update(dt, t) {
        const p = step.p;
        col.copy(raw).lerp(done, p); baseMat.color.copy(col);
        overMat.opacity = 1 - p; over.rotation.y = -step.swirl;
        rippleGrid(grid, 0.012 + Math.min(0.05, step.speed * 0.006), t, 12, 6 + step.speed);
        const [wx, wz] = toWorld(step.px, step.py), r = Math.hypot(wx, wz - 0.15), lim = 0.95, k = r > lim ? lim / r : 1;
        whisk.position.set(wx * k, BATTER_Y - 0.02, BOWL_Z + (wz - 0.15) * k);
        whisk.rotation.z = -wx * 0.35; whisk.rotation.x = (wz - 0.15) * 0.35;
        spin += step.speed * dt * 1.5; whisk.rotation.y = spin;
      },
    };
  }

  function buildMix(step, hue) {
    const group = new THREE.Group();
    const bowl = new THREE.Group(); bowl.position.set(0, 0, BOWL_Z); group.add(bowl); bowlProp(bowl);
    const grid = batterGrid(0.88);
    mesh(grid.g, std(hue, { roughness: 0.35 }), 0, BATTER_Y, 0, bowl, false);
    const clumpG = geo(new THREE.SphereGeometry(1, 14, 10)), clumpM = std('#fff4d6', { roughness: 0.9 });
    const clumps = step.clumps.map((c) => { const m = mesh(clumpG, clumpM, 0, 0, 0, group); const [x, z] = toWorld(c.x, c.y); m.position.set(x, 0.36, z + (BOWL_Z - 0.2)); return m; });
    const spat = new THREE.Group(); group.add(spat);
    mesh(geo(new THREE.BoxGeometry(0.46, 0.025, 0.3)), std('#d9d4c8', { roughness: 0.4 }), 0, 0, 0, spat);
    mesh(geo(new THREE.CylinderGeometry(0.035, 0.035, 0.7, 10)), std('#b98a54'), 0, 0.3, -0.15, spat).rotation.x = -0.5;
    const rippleG = geo(new THREE.TorusGeometry(1, 0.05, 6, 36)), rings = [];
    for (let i = 0; i < 4; i++) { const m = mesh(rippleG, std('#ffffff', { transparent: true, opacity: 0, depthWrite: false }), 0, BATTER_Y + 0.02, 0, group, false); m.rotation.x = Math.PI / 2; rings.push(m); }
    // beat guide floating above the bowl: the pulse shrinks onto the gold ring on the beat
    const guide = new THREE.Group(); guide.position.set(0, 0.95, -0.55); group.add(guide);
    mesh(geo(new THREE.TorusGeometry(0.26, 0.022, 8, 40)), std('#ffd45e', { emissive: '#e58e1a', emissiveIntensity: 0.9 }), 0, 0, 0, guide, false);
    const pulse = mesh(geo(new THREE.TorusGeometry(1, 0.02, 8, 40)), std('#ffd45e', { transparent: true, opacity: 0.6, emissive: '#e58e1a', emissiveIntensity: 0.6 }), 0, 0, 0, guide, false);
    const ids = [];
    return {
      group,
      update(dt, t) {
        clumps.forEach((m, i) => { const c = step.clumps[i], r = (c.r * c.hp + 2) / SCALE * 0.9; m.visible = c.hp > 0.02; m.scale.setScalar(Math.max(0.001, r)); m.position.y = 0.36 + 0.025 * Math.sin(t * 3 + i); });
        let amp = 0; ids.length = 0;
        rings.forEach((m, i) => {
          const rp = step.ripples[i];
          if (!rp) { m.material.opacity = 0; return; }
          const [x, z] = toWorld(rp.x, rp.y); m.position.x = x; m.position.z = z + (BOWL_Z - 0.2);
          m.scale.setScalar(Math.max(0.05, rp.r / SCALE)); m.material.opacity = clamp(rp.life / 0.6, 0, 1) * 0.8; amp = Math.max(amp, rp.life / 0.6);
        });
        rippleGrid(grid, 0.008 + 0.03 * amp, t, 14, 8);
        const sx = clamp((step.curX - 180) / SCALE, -0.7, 0.7);
        spat.position.set(sx, 0.5, BOWL_Z + 0.05); spat.rotation.z = -step.lastDir * 0.35; spat.rotation.y = step.lastDir * 0.25;
        const ph = step.phase; pulse.scale.setScalar(lerp(0.62, 0.26, ph)); guide.rotation.y = Math.sin(t * 0.8) * 0.12;
      },
    };
  }

  function buildRoll(step) {
    const group = new THREE.Group();
    mesh(geo(new THREE.BoxGeometry(3.1, 0.08, 1.75)), std('#e9c48e', { roughness: 0.55 }), 0, 0.04, 0.3, group);
    contact(group, 0, 0.3, 1.75, 1.05);
    const TARGET_R = 1.07, START_R = 0.32;
    mesh(geo(new THREE.TorusGeometry(TARGET_R, 0.014, 8, 72)), std('#e58e1a', { emissive: '#ffb02e', emissiveIntensity: 1 }), 0, 0.1, 0.33, group, false).rotation.x = Math.PI / 2;
    const dough = mesh(geo(new THREE.SphereGeometry(1, 36, 18)), std('#f3c97a', { roughness: 0.8 }), 0, 0.2, 0.33, group);
    const pin = new THREE.Group(); group.add(pin);
    const body = mesh(geo(new THREE.CylinderGeometry(0.13, 0.13, 1.5, 24)), std('#c9a26a', { roughness: 0.55 }), 0, 0, 0, pin); body.rotation.x = Math.PI / 2;
    for (const s of [-1, 1]) mesh(geo(new THREE.CylinderGeometry(0.05, 0.05, 0.3, 12)), std('#8a6236'), 0, 0, s * 0.88, pin).rotation.x = Math.PI / 2;
    let prevX = 0, rot = 0;
    return {
      group,
      update(dt) {
        const p = clamp(step.p, 0, 1), r = lerp(START_R, TARGET_R, p), h = lerp(0.3, 0.05, p);
        dough.scale.set(r, h, r * 0.98); dough.position.y = 0.08 + h;
        const px = clamp((step.px - 180) / SCALE, -1.2, 1.2), pz = clamp((step.py - 150) / SCALE, -0.1, 0.9);
        pin.position.set(px, 0.08 + h * 2 + 0.13, pz * 0.4 + 0.2);
        rot += (px - prevX) / 0.13; prevX = px; pin.rotation.z = -rot;
      },
    };
  }

  function buildDrizzle(step, glaze) {
    const group = new THREE.Group();
    mesh(geo(new THREE.CylinderGeometry(1.62, 1.66, 0.25, 56)), std('#d99a52', { roughness: 0.65 }), 0, 0.125, 0, group);
    mesh(geo(new THREE.CylinderGeometry(1.58, 1.58, 0.03, 56)), std('#fff4d9', { roughness: 0.45 }), 0, 0.255, 0, group, false);
    contact(group, 0, 0, 1.95, 1.95);
    const dummy = new THREE.Object3D();
    const guideN = 64, guide = new THREE.InstancedMesh(geo(new THREE.SphereGeometry(0.025, 6, 5)), std('#b79a70'), guideN); own(guide);
    for (let i = 0; i < guideN; i++) { const lx = 30 + (i / (guideN - 1)) * 300, [x, z] = toWorld(lx, step.pathY(lx)); dummy.position.set(x, 0.285, z); dummy.updateMatrix(); guide.setMatrixAt(i, dummy.matrix); }
    guide.instanceMatrix.needsUpdate = true; group.add(guide);
    const CAP = 700, beads = new THREE.InstancedMesh(geo(new THREE.SphereGeometry(0.055, 8, 6)), std('#ffffff', { roughness: 0.25 }), CAP); own(beads);
    beads.count = 0; beads.castShadow = true; group.add(beads);
    const gl = new THREE.Color(glaze), bad = new THREE.Color('#d9383a'); let drawn = 0;
    const bottle = new THREE.Group(); group.add(bottle);
    mesh(geo(new THREE.ConeGeometry(0.1, 0.3, 14)), std('#fffdf9'), 0, 0.15, 0, bottle).rotation.x = Math.PI;
    mesh(geo(new THREE.CylinderGeometry(0.14, 0.14, 0.5, 14)), std(glaze, { roughness: 0.4 }), 0, 0.5, 0, bottle);
    return {
      group,
      update() {
        const tr = step.trail;
        for (; drawn < tr.length && drawn < CAP; drawn++) {
          const q = tr[drawn], [x, z] = toWorld(q.x, q.y);
          dummy.position.set(x, 0.3, z); dummy.updateMatrix(); beads.setMatrixAt(drawn, dummy.matrix); beads.setColorAt(drawn, q.ok ? gl : bad);
        }
        if (drawn) { beads.count = drawn; beads.instanceMatrix.needsUpdate = true; if (beads.instanceColor) beads.instanceColor.needsUpdate = true; }
        const lx = step.hold ? 30 + step.reach * 300 : step.curX, ly = step.hold ? step.pathY(lx) : step.curY, [bx, bz] = toWorld(lx, ly);
        bottle.position.set(bx, 0.34, bz); bottle.rotation.z = 0.5;
      },
    };
  }

  function buildTemp(step) {
    const group = new THREE.Group();
    const oven = new THREE.Group(); oven.position.set(0, 0.6, -0.9); group.add(oven);
    contact(group, 0, -0.9, 1.5, 0.9);
    mesh(geo(new THREE.BoxGeometry(2.2, 1.2, 1.1)), std('#8a8f98', { metalness: 0.5, roughness: 0.4 }), 0, 0, 0, oven);
    const glass = mesh(geo(new THREE.BoxGeometry(1.5, 0.75, 0.04)), std('#ffb347', { emissive: '#ff7a1a', emissiveIntensity: 0.6, roughness: 0.2 }), 0, -0.05, 0.56, oven, false);
    mesh(geo(new THREE.BoxGeometry(1.7, 0.06, 0.08)), std('#cfd3d8', { metalness: 0.8, roughness: 0.3 }), 0, -0.5, 0.6, oven);
    const gauge = new THREE.Group(); gauge.position.set(0, 0.62, 0.05); gauge.scale.setScalar(0.72); group.add(gauge);
    const arc = (v0, v1, color, r0, r1, em) => { const m = mesh(geo(new THREE.RingGeometry(r0, r1, 40, 1, Math.PI - v1 * Math.PI, (v1 - v0) * Math.PI)), std(color, { side: THREE.DoubleSide, emissive: em || '#000000', emissiveIntensity: em ? 1 : 0 }), 0, 0, 0, gauge, false); return m; };
    arc(0, 1, '#efe0c9', 0.62, 0.9); arc(0, 0.3, '#9fc3f0', 0.62, 0.9); arc(0.7, 1, '#f0a39a', 0.62, 0.9);
    arc(step.center - step.half, step.center + step.half, '#e58e1a', 0.58, 0.94, '#ffb02e').position.z = 0.01;
    const needle = new THREE.Group(); needle.position.z = 0.03; gauge.add(needle);
    mesh(geo(new THREE.BoxGeometry(0.05, 0.8, 0.03)), std('#3b2314'), 0, 0.4, 0, needle);
    mesh(geo(new THREE.CylinderGeometry(0.09, 0.09, 0.05, 16)), std('#3b2314'), 0, 0, 0, needle).rotation.x = Math.PI / 2;
    return {
      group,
      update(dt, t) {
        needle.rotation.z = (Math.PI - step.v * Math.PI) - Math.PI / 2;
        glass.material.emissiveIntensity = 0.5 + 0.2 * Math.sin(t * 3);
      },
    };
  }

  /* ---- the stage ---- */
  let cur = null, stepGroup = null, t = 0, shake = 0;
  const flashes = [];
  function setStep(kind, step) {
    if (stepGroup) { scene.remove(stepGroup); stepGroup = null; }
    release(stepScope); scope = stepScope; cur = null;
    try {
      const hue = o.hue || '#e9c98a';
      cur = kind === 'pour' ? buildPour(step) : kind === 'stir' ? buildStir(step, hue) : kind === 'mix' ? buildMix(step, hue)
        : kind === 'roll' ? buildRoll(step) : kind === 'drizzle' ? buildDrizzle(step, o.glaze || '#5a3620') : buildTemp(step);
    } finally { scope = glob; }
    stepGroup = cur.group; scene.add(stepGroup); stats.steps++;
    pStop = 0;
  }
  function flash(text, color) {
    const bag = [];
    const prev = scope; scope = bag;
    const tex = canvasTex(256, 96, (g, w, h) => { g.font = '800 54px Nunito, system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 8; g.strokeStyle = 'rgba(255,253,249,.95)'; g.strokeText(text, w / 2, h / 2); g.fillStyle = color || '#169c65'; g.fillText(text, w / 2, h / 2); });
    const mat = own(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false, toneMapped: false })); scope = prev;
    const sp = new THREE.Sprite(mat); sp.scale.set(1.9, 0.71, 1); sp.position.set(0, 1.05, 0.3); sp.renderOrder = 10; scene.add(sp);
    flashes.push({ sp, bag, age: 0 });
  }
  function pulse() { if (!reduced) shake = 0.28; }
  function burst(n, color) {
    const c = rgb(color || '#ffe27a');
    for (let i = 0; i < (reduced ? Math.min(n, 10) : n); i++) { const a = Math.random() * TAU, v = 0.8 + Math.random() * 1.6; emit(0, 0.7, 0.3, Math.cos(a) * v, 1.2 + Math.random() * 1.4, Math.sin(a) * v * 0.6, 0.9, i % 2 ? c : GOLD); }
    pStop = 0;
  }
  function showResult(avg, qty, hue) {
    if (stepGroup) { scene.remove(stepGroup); stepGroup = null; }
    release(stepScope); scope = stepScope;
    const group = new THREE.Group();
    mesh(geo(new THREE.BoxGeometry(2.2, 0.06, 1.4)), std('#bfc3c9', { metalness: 0.6, roughness: 0.35 }), 0, 0.03, 0.3, group);
    const gG = geo(new THREE.SphereGeometry(0.2, 18, 12)), gM = std(hue || '#d9a566', { roughness: 0.7 });
    const n = clamp(qty || 4, 1, 8);
    for (let i = 0; i < n; i++) { const m = mesh(gG, gM, -0.75 + (i % 4) * 0.5, 0.15, 0.05 + Math.floor(i / 4) * 0.5, group); m.scale.y = 0.62; }
    scope = glob; cur = { group, update(dt, tt) { group.rotation.y = Math.sin(tt * 0.6) * 0.25; } };
    stepGroup = group; scene.add(group);
    flash(avg >= 0.85 ? '★★★' : avg >= 0.55 ? '★★☆' : '★☆☆', '#e58e1a');
    burst(40, '#ffe27a'); pulse();
  }
  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
  }
  /* pointer -> counter plane (y = planeY) -> the mini-games' logical pixels, so every step's rules work unchanged */
  function toLogical(clientX, clientY, planeY) {
    const b = canvas.getBoundingClientRect();
    ndc.set(((clientX - b.left) / b.width) * 2 - 1, -(((clientY - b.top) / b.height) * 2 - 1));
    camera.updateMatrixWorld();
    raycaster.setFromCamera(ndc, camera);
    const ray = raycaster.ray;
    if (ray.direction.y > -1e-4) return null;
    const k = (planeY - ray.origin.y) / ray.direction.y;
    return [180 + (ray.origin.x + ray.direction.x * k) * SCALE, 150 + (ray.origin.z + ray.direction.z * k) * SCALE];
  }
  /* the reverse of toLogical: where a mini-game point appears on screen (used by the tests to drive the gestures) */
  const v3 = new THREE.Vector3();
  function toClient(lx, ly, planeY) {
    const b = canvas.getBoundingClientRect(); camera.updateMatrixWorld();
    v3.set((lx - 180) / SCALE, planeY, (ly - 150) / SCALE).project(camera);
    return [b.left + ((v3.x + 1) / 2) * b.width, b.top + ((1 - v3.y) / 2) * b.height];
  }
  function update(dt) {
    t += dt;
    if (cur) cur.update(dt, t);
    stepParticles(dt);
    for (let i = flashes.length - 1; i >= 0; i--) {
      const f = flashes[i]; f.age += dt;
      f.sp.position.y = 1.05 + f.age * 0.4; f.sp.material.opacity = clamp(1.2 - f.age, 0, 1);
      if (f.age > 1.2) { scene.remove(f.sp); release(f.bag); flashes.splice(i, 1); }
    }
    if (shake > 0) {                                                // a short camera shake + zoom pulse when a step is finished
      shake = Math.max(0, shake - dt);
      const s = shake / 0.28;
      camera.position.set(camBase.x + (Math.random() - 0.5) * 0.08 * s, camBase.y + (Math.random() - 0.5) * 0.05 * s, camBase.z - 0.25 * Math.sin(s * Math.PI));
      camera.lookAt(lookAt);
    } else if (camera.position.x !== camBase.x) { camera.position.copy(camBase); camera.lookAt(lookAt); }
  }
  function render() { renderer.render(scene, camera); }
  function dispose() {
    for (const f of flashes) { scene.remove(f.sp); release(f.bag); }
    flashes.length = 0;
    if (stepGroup) { scene.remove(stepGroup); stepGroup = null; }
    release(stepScope); release(glob);
    scene.clear();
    try { renderer.dispose(); } catch (e) { /* ignore */ }
    try { renderer.forceContextLoss(); } catch (e) { /* ignore */ }
    canvas.remove();
    cur = null;
  }
  return { canvas, setStep, update, render, flash, pulse, burst, showResult, resize, toLogical, toClient, dispose, stats, camera, scene, group: () => stepGroup, env: () => envRT };
}
