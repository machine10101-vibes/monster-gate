import * as THREE from 'three';
import { cloudShadowUniforms, hideUniforms } from '../engine/materials.js';

/**
 * The world map's close view: a square of the real world photographed straight down, at noon, with no fog, clouds,
 * hunters or monsters in it. It is the same ground, buildings, trees, water and props the hunter walks among,
 * so a zoomed-in map is the world itself seen from above.
 *
 * The picture is drawn into a corner of the game's own canvas just before the frame's real render (which then
 * clears and covers it), and copied out at once. That keeps the game's exact lighting, tone mapping and colours,
 * and costs no extra frame. Land streamed out of the scene around the square is put back for the photo and taken
 * out again afterwards, so the hunter's own surroundings are left exactly as they were.
 */

/** Scene children that belong in the photo: the world itself and the few landmarks built beside it. */
const KEEP_NAMES = new Set(['gilantre-colosseum', 'windward-fishing-charter', 'falenstine-keep']);

const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 1200);
cam.up.set(0, 0, -1);
const focus = new THREE.Vector3();

/** The largest square, in device pixels, the game's canvas can hold for a photo. */
export function mapPhotoMaxPx(game) {
  const gl = game?.renderer?.domElement;
  return gl ? Math.min(gl.width, gl.height) : 0;
}

/**
 * Photograph the world square [x0, x0 + size) x [z0, z0 + size) into `out` (a 2D canvas whose width is the pixel
 * size). Returns true when a picture was taken.
 */
export function captureMapPhoto(game, x0, z0, size, out, extras = []) {
  const W = game.world;
  const renderer = game.renderer;
  const scene = game.scene;
  const sky = game.sky;
  if (!W || !renderer || !scene || W.realm !== 'over') return false;
  const S = out.width | 0;
  const gl = renderer.domElement;
  if (!S || S > gl.width || S > gl.height) return false;
  const cx = x0 + size / 2;
  const cz = z0 + size / 2;

  // 1. Bring back any land, trees and buildings parked out of the scene over this square.
  const revealed = [];
  const reach = size * 0.71 + 2;
  for (const row of W.parked || []) {
    const s = row.sphere;
    if (!s) continue;
    if (Math.hypot(s.x - cx, s.z - cz) - s.r > reach) continue;
    if (row.obj.parent) continue;
    (row.parent || W.group).add(row.obj);
    revealed.push(row.obj);
  }
  const detailAt = W.detailAt ? { ...W.detailAt } : null;
  W.updateDetail?.(cx, cz, reach, true);
  // Casindora and Gidra tiles not built yet stand in as their map previews (mapCasPreview.js), over their coarse far ground.
  const farHidden = [];
  for (const p of extras) {
    W.group.add(p.group);
    const far = W.casindora?.farMeshes?.get(p.key) || W.gidra?.farMeshes?.get(p.key);
    if (far?.visible) {
      far.visible = false;
      farHidden.push(far);
    }
  }

  // 2. Only the world: no sky dome, clouds, weather, hunters, monsters or effects.
  const hidden = [];
  for (const o of scene.children) {
    const keep = o === W.group || o.isLight || KEEP_NAMES.has(o.name) || (o.type === 'Object3D' && !o.children.length);
    if (!keep && o.visible) {
      o.visible = false;
      hidden.push(o);
    }
  }

  // 3. Noon light with the sun's shadows over this square; no fog.
  const saved = {
    hour: sky?.hour,
    chill: sky?.chill,
    ember: sky?.ember,
    indoors: sky?.indoors,
    fogNear: scene.fog?.near,
    fogFar: scene.fog?.far,
    hx: hideUniforms.uPlayerScreen.value.x,
    hy: hideUniforms.uPlayerScreen.value.y,
    cloud: cloudShadowUniforms.uCloudAmt.value,
    autoClear: renderer.autoClear,
  };
  const vp = new THREE.Vector4();
  renderer.getViewport(vp);
  try {
    if (sky?.update) {
      sky.chill = 0;
      sky.ember = 0;
      sky.indoors = false;
      sky.setHour?.(12);
      focus.set(cx, 0, cz);
      cam.position.set(cx, 600, cz);
      sky.update(0, 0, focus, cam);
      if (sky.skyMesh) sky.skyMesh.visible = false;
      if (sky.clouds) sky.clouds.visible = false;
    }
    if (scene.fog) {
      scene.fog.near = 5000;
      scene.fog.far = 6000;
    }
    cloudShadowUniforms.uCloudAmt.value = 0;
    hideUniforms.uPlayerScreen.value.set(-9999, -9999);

    const h = size / 2;
    cam.left = -h;
    cam.right = h;
    cam.top = h;
    cam.bottom = -h;
    cam.near = 1;
    cam.far = 1200;
    cam.position.set(cx, 600, cz);
    cam.lookAt(cx, 0, cz);
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();

    const pr = renderer.getPixelRatio() || 1;
    renderer.autoClear = true;
    renderer.setScissorTest(true);
    renderer.setViewport(0, 0, S / pr, S / pr);
    renderer.setScissor(0, 0, S / pr, S / pr);
    renderer.render(scene, cam);
    const ctx = out.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    // WebGL's origin is the bottom-left corner; the canvas's is the top-left.
    ctx.drawImage(gl, 0, gl.height - S, S, S, 0, 0, S, S);
    return true;
  } finally {
    renderer.setScissorTest(false);
    renderer.setViewport(vp);
    renderer.autoClear = saved.autoClear;
    for (const o of hidden) o.visible = true;
    for (const p of extras) p.group.removeFromParent();
    for (const far of farHidden) far.visible = true;
    if (sky) {
      sky.chill = saved.chill;
      sky.ember = saved.ember;
      sky.indoors = saved.indoors;
      if (saved.hour != null) sky.setHour?.(saved.hour);
    }
    if (scene.fog) {
      scene.fog.near = saved.fogNear;
      scene.fog.far = saved.fogFar;
    }
    cloudShadowUniforms.uCloudAmt.value = saved.cloud;
    hideUniforms.uPlayerScreen.value.set(saved.hx, saved.hy);
    // Park again what was put back, and free its GPU copy: the hunter is not near it.
    for (const o of revealed) {
      o.removeFromParent();
      o.traverse((m) => {
        if (m.isMesh || m.isPoints || m.isLine) m.geometry?.dispose?.();
      });
    }
    if (detailAt) W.updateDetail?.(detailAt.x, detailAt.z, detailAt.r, true);
  }
}
