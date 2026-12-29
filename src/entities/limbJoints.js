import * as THREE from 'three';

/**
 * The wrists and ankles of the orcs.
 *
 * They are sculpted with the hand part of the forearm and the foot part of the shin. `addJoints` cuts those pieces off the finished model at the wrist
 * and the ankle and hangs each on a joint of its own; src/entities/orcMoves.js moves them.
 *
 * A cut is worked out once for each sculpt and shared by every copy of the monster.
 */
const CUTS = new WeakMap();
const _m = new THREE.Matrix4();
const _inv = new THREE.Matrix4();
const _n = new THREE.Matrix3();
const _v = new THREE.Vector3();

/** The parts of a triangle mesh above and below height `y`, each closed over at the cut and reaching `lap` past it. */
function cutGeometry(geo, matrix, y, lap, closed) {
  const pos = geo.attributes.position;
  const nor = geo.attributes.normal;
  // Whatever else each corner carries: painted colours, or the place in a texture.
  const extra = Object.entries(geo.attributes).filter(([k]) => k !== 'position' && k !== 'normal');
  const idx = geo.index;
  const count = pos.count;
  const P = new Float32Array(count * 3);
  const N = new Float32Array(count * 3);
  _n.getNormalMatrix(matrix);
  for (let i = 0; i < count; i++) {
    _v.fromBufferAttribute(pos, i).applyMatrix4(matrix).toArray(P, i * 3);
    _v.fromBufferAttribute(nor, i).applyMatrix3(_n).normalize().toArray(N, i * 3);
  }
  const tris = idx ? idx.count : count;
  const side = (sign, level) => {
    // `sign` 1 keeps what lies above `level`, -1 what lies below.
    const out = { p: [], n: [], e: extra.map(() => []), i: [] };
    const seen = new Map();
    const rim = [];
    const tone = extra.map(([, a]) => new Array(a.itemSize).fill(0));
    const copy = (i) => {
      let k = seen.get(i);
      if (k === undefined) {
        k = out.p.length / 3;
        seen.set(i, k);
        out.p.push(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]);
        out.n.push(N[i * 3], N[i * 3 + 1], N[i * 3 + 2]);
        extra.forEach(([, A], e) => {
          for (let q = 0; q < A.itemSize; q++) out.e[e].push(A.getComponent(i, q));
        });
      }
      return k;
    };
    const between = (a, b) => {
      const ya = P[a * 3 + 1];
      const f = (level - ya) / (P[b * 3 + 1] - ya);
      const at = (A) => [0, 1, 2].map((k) => A(a, k) + (A(b, k) - A(a, k)) * f);
      const p = at((i, k) => P[i * 3 + k]);
      out.p.push(p[0], level, p[2]);
      out.n.push(...at((i, k) => N[i * 3 + k]));
      extra.forEach(([name, A], e) => {
        for (let q = 0; q < A.itemSize; q++) {
          const va = A.getComponent(a, q);
          const w = va + (A.getComponent(b, q) - va) * f;
          out.e[e].push(w);
          // The closed end takes the average colour of the rim, or one spot of the texture.
          if (name === 'color') tone[e][q] += w;
          else tone[e][q] = w;
        }
      });
      rim.push([p[0], p[2]]);
      return out.p.length / 3 - 1;
    };
    for (let t = 0; t < tris; t += 3) {
      const v = [0, 1, 2].map((k) => (idx ? idx.getX(t + k) : t + k));
      const inn = v.map((i) => (P[i * 3 + 1] - level) * sign >= 0);
      const n = inn[0] + inn[1] + inn[2];
      if (!n) continue;
      if (n === 3) {
        out.i.push(copy(v[0]), copy(v[1]), copy(v[2]));
        continue;
      }
      // Turn the triangle so the odd corner out comes first; its winding is kept.
      const odd = inn.findIndex((on) => on === (n === 1));
      const [a, b, c] = [v[odd], v[(odd + 1) % 3], v[(odd + 2) % 3]];
      const ab = between(a, b);
      const ac = between(a, c);
      if (n === 1) out.i.push(copy(a), ab, ac);
      else out.i.push(ab, copy(b), copy(c), ab, copy(c), ac);
    }
    // Close the open end, so that a bent joint never shows the inside of the limb.
    if (closed && rim.length > 2) {
      const h = hull(rim);
      const base = out.p.length / 3;
      const cx = h.reduce((s, q) => s + q[0], 0) / h.length;
      const cz = h.reduce((s, q) => s + q[1], 0) / h.length;
      for (const [x, z] of h) {
        out.p.push(cx + (x - cx) * 0.94, level, cz + (z - cz) * 0.94);
        out.n.push(0, -sign, 0);
        extra.forEach(([name], e) => out.e[e].push(...tone[e].map((w) => (name === 'color' ? (w / rim.length) * 0.8 : w))));
      }
      for (let k = 1; k < h.length - 1; k++) sign > 0 ? out.i.push(base, base + k, base + k + 1) : out.i.push(base, base + k + 1, base + k);
    }
    if (!out.i.length) return null;
    const g = new THREE.BufferGeometry();
    if (sign < 0) for (let k = 1; k < out.p.length; k += 3) out.p[k] -= y;
    g.setAttribute('position', new THREE.Float32BufferAttribute(out.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(out.n, 3));
    extra.forEach(([name, A], e) => g.setAttribute(name, new THREE.Float32BufferAttribute(out.e[e], A.itemSize)));
    g.setIndex(out.i);
    g.computeBoundingSphere();
    g.computeBoundingBox();
    return g;
  };
  return { above: side(1, y - lap), below: side(-1, y + lap) };
}

/** Convex outline of [x, z] points, counter-clockwise seen from below. */
function hull(points) {
  const s = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const turn = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const run = (list) => {
    const h = [];
    for (const q of list) {
      while (h.length > 1 && turn(h[h.length - 2], h[h.length - 1], q) <= 0) h.pop();
      h.push(q);
    }
    h.pop();
    return h;
  };
  return [...run(s), ...run(s.reverse())];
}

function cutOf(mesh, matrix, y, lap, closed) {
  let kept = CUTS.get(mesh.geometry);
  if (!kept) CUTS.set(mesh.geometry, (kept = new Map()));
  const key = `${y.toFixed(4)}|${matrix.elements.map((e) => e.toFixed(4)).join()}`;
  if (!kept.has(key)) kept.set(key, cutGeometry(mesh.geometry, matrix, y, lap, closed));
  return kept.get(key);
}

/**
 * Cuts everything hanging directly from `group` at height `y` (in the group's own space) and moves what is below onto
 * a new joint there. Other parts of the rig (`stops`) are left where they are; those in `carry` move with the joint.
 */
export function cutLimb(group, y, stops, carry = []) {
  group.updateWorldMatrix(true, true);
  _inv.copy(group.matrixWorld).invert();
  const joint = new THREE.Group();
  joint.position.y = y;
  const meshes = [];
  const gather = (o) => {
    for (const c of o.children) {
      if (stops.has(c)) continue;
      if (c.isMesh) meshes.push(c);
      gather(c);
    }
  };
  gather(group);
  const foot = new THREE.Box3();
  let lap = 0;
  for (const mesh of meshes) {
    const g = mesh.geometry;
    if (!g.boundingBox) g.computeBoundingBox();
    _m.multiplyMatrices(_inv, mesh.matrixWorld);
    const box = g.boundingBox.clone().applyMatrix4(_m);
    if (box.min.y >= y) continue;
    lap ||= Math.abs(y) * 0.05;
    const closed = !mesh.material.isMeshBasicMaterial;
    const { above, below } = cutOf(mesh, _m, y, lap, closed);
    const piece = (geo, scale) => {
      const n = new THREE.Mesh(geo, mesh.material);
      n.castShadow = mesh.castShadow;
      n.receiveShadow = mesh.receiveShadow;
      n.frustumCulled = mesh.frustumCulled;
      n.userData = { ...mesh.userData };
      n.renderOrder = mesh.renderOrder;
      n.scale.set(scale, 1, scale);
      return n;
    };
    if (above) group.add(piece(above, 1));
    if (below) {
      joint.add(piece(below, 0.97));
      foot.union(below.boundingBox);
    }
    // Something hung on the mesh keeps its place.
    for (const c of [...mesh.children]) group.attach(c);
    mesh.removeFromParent();
  }
  if (foot.isEmpty()) return null;
  for (const c of carry) {
    if (!c) continue;
    c.position.y -= y;
    joint.add(c);
  }
  group.add(joint);
  joint.userData.box = foot;
  return joint;
}

/* ------------------------------- the rigs ------------------------------- */
export const JOINT_TYPES = ['orcscout', 'orcwarrior', 'orcwarlock'];
/** How far down the shin and the forearm the joint lies (0 its top, 1 the sole or the fingertips). */
const [ANKLE, WRIST] = [0.7, 0.6];

/** Every group the rig names, so that a cut never goes through one of them. */
function rigParts(parts) {
  const out = new Set();
  const visit = (v, d) => {
    if (!v || typeof v !== 'object' || d > 4) return;
    if (v.isObject3D) out.add(v);
    else if (Array.isArray(v)) v.forEach((x) => visit(x, d + 1));
    else if (Object.getPrototypeOf(v) === Object.prototype) Object.values(v).forEach((x) => visit(x, d + 1));
  };
  visit(parts, 0);
  return out;
}

/** The lowest point of what a limb group holds itself (its sole, or its fingertips). */
function reach(group, stops) {
  group.updateWorldMatrix(true, true);
  _inv.copy(group.matrixWorld).invert();
  let low = 0;
  const visit = (o) => {
    for (const c of o.children) {
      if (stops.has(c)) continue;
      if (c.isMesh) {
        if (!c.geometry.boundingBox) c.geometry.computeBoundingBox();
        low = Math.min(low, c.geometry.boundingBox.clone().applyMatrix4(_m.multiplyMatrices(_inv, c.matrixWorld)).min.y);
      }
      visit(c);
    }
  };
  visit(group);
  return low;
}

/** Gives a freshly built orc its wrists and ankles (`model.joints`). */
export function addJoints(model) {
  const p = model.parts;
  const stops = rigParts(p);
  model.root.traverse((o) => {
    if (o.name && !o.isMesh) stops.add(o);
  });
  const joint = (limb, share, carry) => {
    const g = cutLimb(limb, reach(limb, stops) * share, stops, carry);
    stops.add(g);
    return g;
  };
  const legs = ['L', 'R'].map((s) => ({ top: p[`leg${s}`], foot: joint(p[`knee${s}`], ANKLE) }));
  // What a free hand carries (an orb of fire) moves with it.
  const hands = ['L', 'R'].map((s) => ({ grip: s === 'R', g: joint(p[`elbow${s}`], WRIST, s === 'R' ? [] : [p.handL, p.orb?.parent === p.elbowL ? p.orb : null]) }));
  model.joints = { legs, hands };
  return model;
}

/* -------------------------------- motion -------------------------------- */
/**
 * How far a walking knee is folded (0 to 1) at stride phase `c`, for a thigh that swings back as sin(c): it folds as
 * the foot leaves the ground behind, stays folded while the leg swings through, and is straight when it lands ahead.
 */
export const kneeLift = (c) => Math.max(0, Math.sin(c - 0.75));
