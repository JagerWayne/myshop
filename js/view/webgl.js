/* Sweet Tycoon — WebGL capability probe: some environments expose WebGL but never rasterise. */
export function webglWorks(THREE, renderer, scene, camera, W, H) {
  try {
    const c = document.createElement('canvas');
    c.width = 4; c.height = 4;
    const x = c.getContext('2d');
    x.fillStyle = '#ff0000'; x.fillRect(0, 0, 4, 4);
    const tex = new THREE.CanvasTexture(c);
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: false });
    const sp = new THREE.Sprite(mat);
    sp.position.set(W / 2, H / 2, 0);
    sp.scale.set(4, 4, 1);
    scene.add(sp);
    renderer.render(scene, camera);
    const gl = renderer.getContext();
    const px = new Uint8Array(4);
    gl.readPixels(Math.round(W / 2), Math.round(H / 2), 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
    scene.remove(sp);
    mat.dispose(); tex.dispose();
    return px[3] > 0 && (px[0] > 100 || px[1] > 100);
  } catch (e) { return false; }
}
