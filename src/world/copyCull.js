import * as THREE from 'three';

/**
 * Draws only the copies of a prop that the picture needs.
 *
 * The trees, rocks and plants of a tile are one InstancedMesh per model, and three.js draws such a mesh whole or not at
 * all: with one oak in the corner of the picture, every oak of the tile is drawn. Here each big mesh becomes the list of
 * its copies (it still is what felling, the leaf ring and streaming read and write) and draws nothing itself. Two
 * meshes under it hold the copies in the camera's view, and those whose shadow can fall in it. They are filled just
 * before a picture is taken, for the camera that takes it, so the map's photos have what they need too.
 * What is left out is out of the picture: nothing looks different.
 */

/** Meshes with fewer triangles than this in all, or a single copy, are left to three.js. */
const WORTH = 1500;
/** Room to spare round a copy (metres). */
const SPARE = 0.25;
/** The layer of the meshes that only throw shadows: the sun's shadow camera sees it, no other camera does. */
export const SHADE_LAYER = 1;

const ball = new THREE.Sphere();
const m4 = new THREE.Matrix4();
const colour = new THREE.Color();

const drawn = (geo) => Math.min(geo.drawRange.count, geo.index ? geo.index.count : geo.attributes.position.count) / 3;

/** Is it in the scene, with everything it hangs under shown? (Far land is taken out; far detail is hidden.) */
function stands(obj, scene) {
  let o = obj;
  for (; o; o = o.parent) {
    if (!o.visible) return false;
    if (o === scene) return true;
  }
  return false;
}

export class CopyCull {
  constructor() {
    this.rows = new Map();
  }

  /** Take care of an InstancedMesh. Until the first `follow` it is drawn as it is. */
  add(mesh) {
    if (mesh.count < 2 || drawn(mesh.geometry) * mesh.count < WORTH) return;
    this.rows.set(mesh, { mesh, balls: null, version: -1, count: -1, own: null, whole: null, view: null, shade: null });
  }

  /** Forget the meshes `gone` holds (a tile that is streamed out). */
  drop(gone) {
    for (const [mesh, row] of this.rows) {
      if (!gone(mesh)) continue;
      row.view?.mesh.dispose();
      row.shade?.mesh.dispose();
      this.rows.delete(mesh);
    }
  }

  /** Before each picture: `view` is the camera's frustum, `shade` the sun's (null when there are no shadows). */
  follow(scene, camera, view, shade) {
    // Nearly all of a continent is far beyond what any camera sees or any shadow crosses: one sum settles it.
    const [cx, , cz] = camera.matrixWorld.elements.slice(12);
    const reach = Math.max(300, camera.far * 1.8);
    for (const row of this.rows.values()) {
      const src = row.mesh;
      // Most of the continent is parked. No world bounds, per-instance tests or
      // shadow calculations are needed until this mesh is attached and visible.
      if (!src.parent || !src.visible || !src.parent.visible) {
        if (row.view) row.view.mesh.visible = false;
        if (row.shade) row.shade.mesh.visible = false;
        continue;
      }
      const whole = this.whole(row);
      const away = reach + whole.radius;
      if ((whole.center.x - cx) ** 2 + (whole.center.z - cz) ** 2 > away * away) {
        if (row.view) row.view.mesh.visible = false;
        if (row.shade) row.shade.mesh.visible = false;
        continue;
      }
      let inView = view.intersectsSphere(whole);
      let inShade = !!shade && src.castShadow && shade.intersectsSphere(whole);
      if ((inView || inShade) && !stands(src, scene)) inView = inShade = false;
      if (inView || inShade) this.measure(row);
      this.fill(row, 'view', inView ? view : null);
      this.fill(row, 'shade', inShade ? shade : null);
    }
  }

  /** The ball round the whole mesh, in the world. Worked out again when the leaves follow the hunter. */
  whole(row) {
    const src = row.mesh;
    if (!src.boundingSphere) src.computeBoundingSphere();
    if (!row.whole || !row.own.equals(src.boundingSphere)) {
      row.own = src.boundingSphere.clone();
      row.whole = src.boundingSphere.clone().applyMatrix4(src.matrixWorld);
    }
    return row.whole;
  }

  /** The room each copy takes up. Measured again when a tree is felled, grows back, or the leaves follow the hunter. */
  measure(row) {
    const src = row.mesh;
    if (row.version === src.instanceMatrix.version && row.count === src.count) return;
    row.version = src.instanceMatrix.version;
    row.count = src.count;
    // From here on its copies are drawn by the two meshes under it.
    src.layers.disableAll();
    const geo = src.geometry;
    if (!geo.boundingSphere) geo.computeBoundingSphere();
    if (!row.balls) row.balls = new Float32Array(src.instanceMatrix.count * 4);
    for (let i = 0; i < src.count; i++) {
      m4.fromArray(src.instanceMatrix.array, i * 16).premultiply(src.matrixWorld);
      ball.copy(geo.boundingSphere).applyMatrix4(m4);
      // A felled tree is stamped to nothing.
      row.balls.set([ball.center.x, ball.center.y, ball.center.z, ball.radius > 0 ? ball.radius + SPARE : -1], i * 4);
    }
  }

  fill(row, part, test) {
    let p = row[part];
    if (!test) {
      if (p) p.mesh.visible = false;
      return;
    }
    const { mesh: src, balls } = row;
    if (!p) p = row[part] = { mesh: null, shown: new Uint8Array(src.instanceMatrix.count), version: -1, count: -1, n: 0 };
    let same = p.version === row.version && p.count === row.count;
    let n = 0;
    for (let i = 0; i < src.count; i++) {
      const o = i * 4;
      ball.radius = balls[o + 3];
      ball.center.set(balls[o], balls[o + 1], balls[o + 2]);
      const on = +(ball.radius > 0 && test.intersectsSphere(ball));
      if (p.shown[i] !== on) {
        p.shown[i] = on;
        same = false;
      }
      n += on;
    }
    if (!p.mesh) p.mesh = this.meshOf(src, part);
    p.mesh.visible = n > 0;
    p.mesh.material = src.material;
    if (same || !n) {
      // Nothing to draw: the copies are written when there is.
      if (!same) p.version = -1;
      return;
    }
    p.version = row.version;
    p.count = row.count;
    this.room(p.mesh, n, src);
    const to = p.mesh.instanceMatrix;
    let k = 0;
    for (let i = 0; i < src.count; i++) {
      if (!p.shown[i]) continue;
      to.array.set(src.instanceMatrix.array.subarray(i * 16, i * 16 + 16), k * 16);
      if (src.instanceColor) p.mesh.setColorAt(k, colour.fromArray(src.instanceColor.array, i * 3));
      k++;
    }
    p.mesh.count = n;
    to.clearUpdateRanges();
    to.addUpdateRange(0, n * 16);
    to.needsUpdate = true;
    if (src.instanceColor) p.mesh.instanceColor.needsUpdate = true;
  }

  /** An empty mesh under `src` for the copies in view, or for those that only throw a shadow. */
  meshOf(src, part) {
    const mesh = new THREE.InstancedMesh(src.geometry, src.material, 0);
    mesh.name = `copies-${part}`;
    mesh.matrixAutoUpdate = false;
    mesh.matrixWorld.copy(src.matrixWorld);
    mesh.renderOrder = src.renderOrder;
    mesh.boundingSphere = src.boundingSphere;
    mesh.frustumCulled = false;
    mesh.castShadow = part === 'shade';
    mesh.receiveShadow = src.receiveShadow;
    mesh.raycast = () => {};
    if (part === 'shade') mesh.layers.set(SHADE_LAYER);
    src.add(mesh);
    return mesh;
  }

  /** Make room for `n` copies, with some to spare, never more than there are. */
  room(mesh, n, src) {
    if (mesh.instanceMatrix.count >= n) return;
    const size = Math.min(src.instanceMatrix.count, Math.max(8, n * 2));
    // Frees the old buffers on the graphics card.
    mesh.dispose();
    mesh.instanceMatrix = new THREE.InstancedBufferAttribute(new Float32Array(size * 16), 16).setUsage(THREE.DynamicDrawUsage);
    if (src.instanceColor) mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(size * 3), 3);
  }
}
