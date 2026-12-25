import * as THREE from 'three';
import { GREAT_BOSSES, GREAT_TYPES } from '../data/greatBosses.js';
import { GREAT_MOBS } from '../data/greatMobs.js';
import { THRONE_GUARDS, THRONE_LORDS } from '../data/throneLords.js';

/**
 * Wrists, ankles and the way they move, shared by every monster.
 *
 * Many monsters are sculpted with the hand part of the forearm and the foot part of the shin. `addJoints` cuts those
 * pieces off the finished model at the wrist and the ankle (and, on the one-piece legs, at the knee) and hangs each on
 * a joint of its own. `poseJoints` then moves them after the monster's own animation has posed the big limbs: a foot
 * that carries weight lies flat on the ground, a foot leaving it rolls off its toes, the body rides as high as the
 * planted leg holds it, and a free hand hangs from its wrist and trails the swing of the arm.
 *
 * A cut is worked out once for each sculpt and shared by every copy of the monster. All of it follows from the pose,
 * so every screen shows the same thing.
 */
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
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
const PIRATE_RIG = ['pirate', 'cursedpirate', 'corsair', 'drownedpirate', 'gunner', 'firstmate', 'pirateking', 'darkelfblade', 'darkelfhexer', 'shadowguard', 'darkprince', 'darkdwarfaxe', 'darkdwarfbolt', 'slagmaster', 'blackrockking', 'cyclopsbrute', 'cyclopshurler', 'herdmaster', 'stoneseer', 'cyclopsking', 'cinderthrall', 'embercaster', 'furnacewarden', 'flamecaller', 'magmalord', 'hellbrute', 'hellcaller', 'chainwarden', 'pittyrant', 'tombjackal', 'embalmer', 'sunvizier', 'brasssentinel', 'starreader', 'palefootman', 'redhandmaid', ...GREAT_TYPES.filter((t) => GREAT_BOSSES[t].form === 'man'), ...Object.keys(GREAT_MOBS).filter((t) => GREAT_MOBS[t].kind !== 'crawler')];
/** Two hands on one haft: the fists hang on the hands themselves and turn with it, so no wrist is cut. */
const HAFTED = ['springwinder', 'castlehalberd'];
const ORC_RIG = ['orcscout', 'orcwarrior', 'orcwarlock', 'darkelfscout', 'darkelfmage', 'darkelfrogue', 'darkdwarfcannoneer', 'darkdwarfhunter', 'darkdwarfwarrior'];
const KNIGHT_RIG = ['demonknight', 'holyknight', 'keepwarden', ...THRONE_GUARDS, ...THRONE_LORDS];
/** Their left hands hold something aimed: the wrist stays firm. */
const AIMED = new Set(['gunner', 'pirateking', 'darkprince', 'darkdwarfbolt', 'darkelfrogue', 'darkdwarfcannoneer', 'darkdwarfhunter']);

/**
 * Where each rig is cut. `ankle`, `wrist` and `knee` are how far down the shin, the forearm or the one-piece leg the
 * joint lies (0 its top, 1 the sole or the fingertips). `plant` rides the body on the planted foot.
 */
const RIGS = {};
for (const t of PIRATE_RIG) RIGS[t] = { ankle: 0.74, wrist: 0.62, plant: true };
for (const t of HAFTED) RIGS[t] = { ankle: 0.74, plant: true };
for (const t of ORC_RIG) RIGS[t] = { ankle: 0.7, wrist: 0.6, plant: true };
for (const t of KNIGHT_RIG) RIGS[t] = { ankle: 0.7, plant: true };
for (const t of ['snowyeti', 'yetiking']) RIGS[t] = { ankle: 0.66, plant: true };
for (const t of ['budgedragon', 'lavabudgedragon']) RIGS[t] = { knee: 0.36, ankle: 0.5, plant: true };
RIGS.strawling = { knee: 0.45, ankle: 0.5, plant: true };
RIGS.stormfledgling = { knee: 0.4, ankle: 0.5 };
RIGS.varkarn = { ankle: 0.68 };
RIGS.morrowgaunt = { ankle: 0.82 };
RIGS.gloamhound = { ankle: 0.7 };
RIGS.quagmaw = { ankle: 0.6 };
RIGS.bogling = { ankle: 0.6 };
RIGS.grimthresh = { ankle: 0.76 };
RIGS.grandiose = { ankle: 0.6 };
RIGS.oasiscroc = { ankle: 0.6 };
export const JOINT_TYPES = Object.keys(RIGS);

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

/** Gives a freshly built monster its wrists, ankles and feet (`model.joints`). Models without a rig here are untouched. */
export function addJoints(type, model) {
  const rig = RIGS[type];
  const p = model.parts;
  if (!rig || !p || model.joints || model.walk) return model;
  const stops = rigParts(p);
  model.root.traverse((o) => {
    if (o.name && !o.isMesh) stops.add(o);
  });
  const J = { legs: [], hands: [], plant: !!rig.plant };
  const shins = p.kneeL ? [[p.legL, p.kneeL], [p.legR, p.kneeR]] : p.knees ? p.legs.map((l, i) => [l, p.knees[i]]) : (p.legs || []).map((l) => (l.isObject3D ? [l, null] : l.g ? [l.g, null] : [l.u, l.l]));
  for (const [top, shin] of shins) {
    let low = shin;
    let bend = null;
    if (!low) {
      if (rig.knee) {
        bend = cutLimb(top, reach(top, stops) * rig.knee, stops);
        if (bend) stops.add(bend);
      }
      low = bend || top;
    }
    const foot = cutLimb(low, reach(low, stops) * rig.ankle, stops);
    if (!foot) continue;
    stops.add(foot);
    const b = foot.userData.box;
    J.legs.push({ top, bend, foot, heel: [b.min.y, b.min.z * 0.8], toe: [b.min.y, b.max.z * 0.8], last: null, v: 0, h: 0, z: 0 });
  }
  if (rig.wrist && p.elbowL) {
    for (const s of ['L', 'R']) {
      const elbow = p[`elbow${s}`];
      const held = p[`hand${s}`];
      const grip = s === 'R';
      if (!grip && AIMED.has(type)) continue;
      // What a free hand carries (a stone, an orb of fire, a dead pirate's loose fingers) moves with it.
      const carry = grip ? [] : [held, p.fingersL, p.orb && p.orb.parent === elbow ? p.orb : null];
      const wrist = cutLimb(elbow, reach(elbow, stops) * rig.wrist, stops, carry);
      if (!wrist) continue;
      stops.add(wrist);
      J.hands.push({ g: wrist, fore: elbow, weapon: grip ? held || p.hand || p.blades?.[0] || null : null, grip, last: null, v: 0, rest: 0 });
    }
  }
  // Other wrists a sculpt already has (the yetis').
  for (const g of p.wrists || []) J.hands.push({ g, fore: g.parent, weapon: null, grip: !!g.userData.grip, last: null, v: 0 });
  J.root = model.root;
  J.rest = J.legs.length ? Math.min(...J.legs.map((L) => lowest(L, model.root))) : 0;
  J.span = J.legs.length ? Math.abs(at(J.legs[0].foot, 0, 0, model.root)[0] - at(J.legs[0].top, 0, 0, model.root)[0]) : 1;
  J.off = 0;
  model.joints = J;
  return model;
}

/* -------------------------------- motion -------------------------------- */
/**
 * How far a walking knee is folded (0 to 1) at stride phase `c`, for a thigh that swings back as sin(c): it folds as
 * the foot leaves the ground behind, stays folded while the leg swings through, and is straight when it lands ahead.
 */
export const kneeLift = (c) => Math.max(0, Math.sin(c - 0.75));

const _q = [0, 0];
/** Where the point (y, z) of `o` lies in the model, counting the pitch of every joint above it. */
function at(o, y, z, root) {
  for (; o && o !== root; o = o.parent) {
    const c = Math.cos(o.rotation.x);
    const s = Math.sin(o.rotation.x);
    y *= o.scale.y;
    z *= o.scale.z;
    const ny = y * c - z * s;
    z = y * s + z * c + o.position.z;
    y = ny + o.position.y;
  }
  _q[0] = y;
  _q[1] = z;
  return _q;
}
function pitchOf(o, root) {
  let a = 0;
  for (; o && o !== root; o = o.parent) a += o.rotation.x;
  return a;
}
const lowest = (L, root) => Math.min(at(L.foot, ...L.heel, root)[0], at(L.foot, ...L.toe, root)[0]);
const AIRBORNE = /leap|jump|pounce|air|ascend|descend|fly|dive|vault/;
const STRIKING = /^(attack|strike|bite|claw|rake|slam|rend|cleave|swipe|slash|cast|hurl)/;

/**
 * Turns the wrists and the ankles for this frame, after the monster's own animation. `rootY` is how high that
 * animation holds the body; returns how high to hold it, with the lowest foot on the ground.
 */
export function poseJoints(m, dt, rootY) {
  const J = m.model.joints;
  // What walks on planted feet (src/entities/footfall.js) has its limbs from there and from its own pose.
  if (!J || m.model.walk || !(dt > 0)) return rootY;
  const st = String(m.state || 'idle');
  const airborne = AIRBORNE.test(st) || rootY > J.span * 0.4;
  let floor = Infinity;
  for (const L of J.legs) {
    if (L.bend) {
      // A one-piece leg swinging forward folds at the knee, and is straight again when it takes the weight.
      const a = L.top.rotation.x;
      const v = L.last === null ? 0 : (a - L.last) / dt;
      L.last = a;
      L.v += (v - L.v) * Math.min(1, dt * 16);
      L.bend.rotation.x += (clamp(-L.v * 0.13, 0, 0.95) - L.bend.rotation.x) * Math.min(1, dt * 20);
    }
    const [h, z] = at(L.foot, 0, 0, J.root);
    L.h = h;
    L.z = z - at(L.top, 0, 0, J.root)[1];
    floor = Math.min(floor, h);
  }
  const kf = 1 - Math.exp(-dt * 24);
  for (const L of J.legs) {
    const sum = pitchOf(L.foot.parent, J.root);
    const up = clamp((L.h - floor) / (J.span * 0.16), 0, 1);
    const ahead = clamp(L.z / (J.span * 0.4), -1, 1);
    // Flat under the weight; toes trailing as it leaves the ground behind, and lifted as it reaches ahead.
    let want = airborne ? -sum * 0.4 + 0.35 : -sum + (ahead < 0 ? -ahead * up * 0.75 : -ahead * 0.24);
    want = clamp(want, -0.85, 0.85);
    L.foot.rotation.x += (want - L.foot.rotation.x) * kf;
  }
  const kh = 1 - Math.exp(-dt * 16);
  for (const H of J.hands) {
    const a = pitchOf(H.fore, J.root);
    const v = H.last === null ? 0 : clamp((a - H.last) / dt, -14, 14);
    H.last = a;
    H.v += (v - H.v) * Math.min(1, dt * 14);
    let want;
    if (H.grip) want = H.weapon ? clamp(H.weapon.rotation.x * 0.2, -0.3, 0.35) : /wind/.test(st) ? -0.3 : STRIKING.test(st) ? 0.3 : 0;
    else {
      // Hanging from the wrist: the further forward the forearm, the more the hand drops; held high it opens instead.
      const hang = a > 0 ? -a * 0.4 : a > -1.2 ? -a * 0.5 : 0.6 - (-1.2 - a) * 0.75;
      want = Math.max(-0.35, hang) - H.v * 0.055;
      if (/wind/.test(st)) want -= 0.25;
      else if (STRIKING.test(st)) want += 0.2;
      want = clamp(want, -0.6, 0.85);
    }
    H.g.rotation.x += (want - H.g.rotation.x) * kh;
  }
  if (!J.plant) return rootY;
  let to = rootY;
  if (!airborne) {
    let low = Infinity;
    for (const L of J.legs) low = Math.min(low, lowest(L, J.root));
    to = clamp(J.rest - low, -J.span * 0.6, J.span * 0.2);
  }
  J.off += (to - J.off) * Math.min(1, dt * 26);
  return J.off;
}

/** A fallen monster's hands and feet go limp. */
export function relaxJoints(m, dt) {
  const J = m.model.joints;
  if (!J || m.model.walk) return;
  const k = Math.min(1, dt * 5);
  for (const L of J.legs) L.foot.rotation.x += (0.35 - L.foot.rotation.x) * k;
  for (const H of J.hands) if (!H.grip) H.g.rotation.x += (0.3 - H.g.rotation.x) * k;
}
