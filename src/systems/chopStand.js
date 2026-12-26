import * as THREE from 'three';

/**
 * Where a hunter stands to chop a tree: near enough for both side cuts to bite, not so near that the axe head
 * vanishes into the trunk. Trunks flare, lean and grow buttresses, so the wood in front of the hunter is felt out.
 */

/** From the feet of a hunter chopping to the face of a slim trunk's wood (chopPose.js). */
const AXE_REACH = 1.04;
/** Four points down the cutting edge with the axe in the wood, and the way it faces, cut by cut; the hunter faces +z. */
export const BITS = [
  { edge: [0.884, -0.365, 0.291], at: [[0.05, 0.77, 1.1], [0.02, 0.77, 1.2], [-0.01, 0.77, 1.29], [-0.04, 0.77, 1.37]] },
  { edge: [-0.884, -0.365, 0.291], at: [[0, 0.74, 1.15], [0.03, 0.73, 1.24], [0.06, 0.73, 1.34], [0.09, 0.73, 1.41]] },
];
/** The head, from its edge to near the back of it. */
const HEAD = 0.3;
const TURNS = [0, 0.25, -0.25, 0.5, -0.5];

const v = new THREE.Vector3();

/** The tree's faces from the ground to waist height (a cut slopes down through a thick trunk), as triangles around its foot. */
function waistFaces(n) {
  const out = [];
  for (const r of n.refs || []) {
    const geo = r.bucket.geo || r.bucket.mesh?.geometry;
    const pos = geo?.attributes?.position;
    if (!pos?.array) continue;
    const m = r.bucket.matrices[r.index];
    const p = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i).applyMatrix4(m);
      p[i * 3] = v.x - n.x;
      p[i * 3 + 1] = v.y - n.y;
      p[i * 3 + 2] = v.z - n.z;
    }
    const idx = geo.index?.array;
    const count = idx ? idx.length : pos.count;
    for (let i = 0; i < count; i += 3) {
      const [a, b, c] = [0, 1, 2].map((k) => (idx ? idx[i + k] : i + k) * 3);
      if (Math.min(p[a + 1], p[b + 1], p[c + 1]) > 1.1 || Math.max(p[a + 1], p[b + 1], p[c + 1]) < 0) continue;
      const t = [new THREE.Vector3(p[a], p[a + 1], p[a + 2]), new THREE.Vector3(p[b], p[b + 1], p[b + 2]), new THREE.Vector3(p[c], p[c + 1], p[c + 2])];
      t.normal = new THREE.Vector3().subVectors(t[1], t[0]).cross(v.subVectors(t[2], t[0]));
      out.push(t);
    }
  }
  return out;
}

const ray = new THREE.Ray();
const hit = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);

/** How badly the two cuts land from `d` off at angle `a` round a trunk up to `thick` through: 0 when both bite with the head in sight. */
function flaws(faces, a, d, thick) {
  let bad = 0;
  for (const bit of BITS) {
    let bites = false;
    let sunk = 0;
    ray.direction.fromArray(bit.edge).applyAxisAngle(UP, a + Math.PI);
    for (const at of bit.at) {
      ray.origin.fromArray(at).applyAxisAngle(UP, a + Math.PI).addScaledVector(ray.direction, -HEAD);
      ray.origin.x += Math.sin(a) * d;
      ray.origin.z += Math.cos(a) * d;
      let near = Infinity;
      let inside = false;
      for (const t of faces) {
        if (!ray.intersectTriangle(t[0], t[1], t[2], false, hit)) continue;
        const l = hit.distanceTo(ray.origin);
        if (l >= near) continue;
        near = l;
        inside = t.normal.dot(ray.direction) > 0;
      }
      // Leaving wood before entering any: the back of the head is in it already.
      if (inside && near < thick) sunk++;
      else if (near < HEAD + 0.03) bites = true;
    }
    bad += sunk > 1 ? 1 : bites ? 0 : 3;
  }
  return bad;
}

/** The spot to chop from, on the side the tree's stand spot is. `free(x, z)`: whether the hunter can stand there. */
export function chopStand(n, free = () => true) {
  const a0 = Math.atan2(n.standX - n.x, n.standZ - n.z);
  const slim = AXE_REACH + (n.trunk ?? 0.2);
  const spot = (a, d) => ({ x: n.x + Math.sin(a) * d, z: n.z + Math.cos(a) * d });
  const faces = waistFaces(n);
  const thick = Math.max(1.5, (n.trunk ?? 0.2) * 3);
  if (!faces.length) return spot(a0, Math.min(slim, Math.hypot(n.standX - n.x, n.standZ - n.z)));
  let best = spot(a0, slim);
  let least = Infinity;
  for (const turn of TURNS)
    for (let back = 0; back < 1.05; back += 0.05) {
      const go = spot(a0 + turn, slim + back);
      if (!free(go.x, go.z)) continue;
      const bad = flaws(faces, a0 + turn, slim + back, thick);
      if (bad < least) {
        least = bad;
        best = go;
      }
      if (!bad) return best;
    }
  return best;
}
