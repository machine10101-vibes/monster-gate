import * as THREE from 'three';
import { clamp } from '../../../engine/voxel.js';
import { ease3 } from '../../beastMove.js';
import { instantiate } from '../../beastKit.js';
import { attackClock } from '../../strokes.js';
import { blowTime, keysAt, worldBlow } from '../../blow.js';
import { METAL_BIT, fineMesh, gearMaterial } from '../../gearMesh.js';
import { GLOW } from '../../piratePaint.js';
import { onStage } from '../stage.js';

/**
 * The beasts of Castle Sangrave that go on two legs: Lupharr, Gristle and Noctharyx. Each is a body of its own
 * (wolf.js, larder.js, gargoyle.js); this is what they have in common, how such a body is put together and how it is
 * moved: a way to stand, a way to wait, a walk, attacks written as runs of whole-body keys in seconds from the moment
 * the blow lands, and a fall.
 *
 * A pose is a flat list of numbers, in the body's own design units and in radians:
 *   y fwd side       how far the hips are raised, moved ahead and to its left
 *   x z turn         the hips over the feet: pitched down, rolled to its right, and turned to its left
 *   sx sz sy         the chest over the hips: bent down, leaned to its right, and twisted to its left
 *   nx ny hx hy hz   the neck and the head: down, to its left, and the head on one side
 *   jaw ear          how far the mouth is open, and the ears laid back
 *   tx ty tc         the tail: its root down and to its left, and the curl of the rest
 *   up spin tip      the whole of it, feet and all: off the floor, round, and pitched about its feet
 *   R L              the arms, each an `arm`
 *   r l              the legs, each `on` the floor or `free` in the air
 * and whatever else a body has of its own (`more`): wings, a chain, a bell.
 */
const { sin, cos, atan2, acos, sqrt, abs, min, max, hypot, PI } = Math;
const TAU = PI * 2;
const wrapPi = (a) => atan2(sin(a), cos(a));
/** The turn about x that carries a vector pointing straight down onto (y, z). */
const aim = (y, z) => atan2(-z, -y);

/* ------------------------------------------------------------ putting a body together ------------------------------------------------------------ */

/** Fire and glass keep their own colour: the screen's tone curve would bleach them. */
export const fireMat = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });

/**
 * Meshes a body's joints as the hunters' armour is meshed, shaded by its own surface. `spec` lists { id, parent, pivot,
 * make }, `metals` the colours that take a glint, `size` is a design unit in metres.
 */
export function bodyKind(spec, size, metals = new Set()) {
  const geos = {};
  let tris = 0;
  const blank = new THREE.MeshLambertMaterial();
  const made = new Map();
  for (const p of spec) {
    if (!p.make) continue;
    // Things made by one and the same maker share a mesh.
    let geo = made.get(p.make);
    if (!geo) {
      const r = p.make();
      const { data } = r.M;
      for (let i = 0; i < data.length; i++) if (data[i] && !(data[i] & GLOW) && metals.has(data[i] & 0xffffff)) data[i] |= METAL_BIT;
      geo = { solid: null, glow: null, window: null };
      for (const q of fineMesh({ M: r.M, ox: r.ox, oy: r.oy, oz: r.oz, broad: true }, blank, size / r.res).children) geo[q.material === blank ? 'solid' : 'glow'] = q.geometry;
      made.set(p.make, geo);
    }
    for (const k of ['solid', 'glow']) if (geo[k]) tris += geo[k].index.count / 3;
    geos[p.id] = geo;
  }
  return { spec, geos, size, tris };
}
/** A body out of its kind: { root, groups, mat }. Every joint is named for its part. */
export function raise(kind) {
  const mat = gearMaterial({ emissive: new THREE.Color(0) });
  const { root, groups } = instantiate(kind, mat, fireMat);
  for (const id in groups) groups[id].name = id;
  return { root, groups, mat };
}
/** A thing for the stage (src/entities/grand/stage.js), out of one carved part. */
export function thing(make, size, metals) {
  const { root } = raise(bodyKind([{ id: 'thing', parent: null, pivot: [0, 0, 0], make }], size, metals));
  return root;
}

/* ------------------------------------------------------------ poses ------------------------------------------------------------ */

/**
 * An arm, hanging straight down at 0: `x` swung ahead (below 0) or back, `z` out to its side, `e` the elbow (below 0
 * bends it up ahead). Besides: `y` the raised arm swept across ahead of it, `t` the forearm turned in about the upper
 * arm, `w` and `v` the wrist back and out, `g` the fingers (0 as carved, 1 a fist, below 0 spread).
 */
export const arm = (x = 0, z = 0, e = 0, o = null) => ({ x, y: 0, z, t: 0, e, w: 0, v: 0, g: 0, ...o });
/** A foot on the floor (or `up` over it): `z` ahead of where it stands at rest, `x` further out, `k` how far its heel is up. */
export const on = (z = 0, up = 0, x = 0, k = 0) => ({ on: 1, z, up, x, k, u: 0, l: 0, c: 0, p: 0, s: 0 });
/** A leg in the air: the turns of the thigh, the shin, the cannon and the foot from how it hangs at rest, and `s` out to its side. */
export const free = (u, l, c = 0, p = 0, s = 0) => ({ on: 0, z: 0, up: 0, x: 0, k: 0, u, l, c, p, s });

const BASE = { y: 0, fwd: 0, side: 0, x: 0, z: 0, turn: 0, sx: 0, sz: 0, sy: 0, nx: 0, ny: 0, hx: 0, hy: 0, hz: 0, jaw: 0, ear: 0, tx: 0, ty: 0, tc: 0, up: 0, spin: 0, tip: 0 };
/** What moves first: the hips, then the chest, then the arm, then the hand; the feet are down with the blow, and the tail comes after. */
const LEAD = { y: 0.06, fwd: 0.06, side: 0.06, x: 0.06, z: 0.06, turn: 0.06, sx: 0.045, sz: 0.045, sy: 0.045, nx: 0.03, ny: 0.03, hx: 0.01, hy: 0.01, hz: 0.01, jaw: 0, ear: 0, tx: -0.04, ty: -0.04, tc: -0.08, up: 0, spin: 0, tip: 0, r: 0, l: 0 };
const ARM_LEAD = { x: 0.03, y: 0.026, z: 0.026, t: 0.014, e: 0.012, w: 0, v: 0, g: 0 };

/** Poses for a body with `more` channels of its own. */
export const posesOf = (more = {}) => (o = {}) => ({ ...BASE, ...more, R: arm(), L: arm(), r: on(), l: on(), ...o });
/** A pose with some of it changed. */
export const but = (pose, o) => ({ ...pose, ...o });
/** An arm or a leg with some of it changed. */
export const alter = but;

const lerp = (a, b, k) => a + (b - a) * k;
function mixLimb(a, b, k) {
  const out = {};
  if (a.on === undefined) {
    for (const n in a) out[n] = lerp(a[n], b[n], k);
    return out;
  }
  // From the floor into the air or back, only one of the two knows how a leg hangs, and only one where it stands.
  const [ah, bh] = [a.on ? b : a, b.on ? a : b];
  const [as, bs] = [a.on ? a : b, b.on ? b : a];
  out.on = lerp(a.on, b.on, k);
  for (const n of ['z', 'up', 'x', 'k']) out[n] = lerp(as[n], bs[n], k);
  for (const n of ['u', 'l', 'c', 'p', 's']) out[n] = lerp(ah[n], bh[n], k);
  return out;
}
export function mix(a, b, k) {
  const out = {};
  for (const n in a) out[n] = typeof a[n] === 'object' ? mixLimb(a[n], b[n], k) : lerp(a[n], b[n], k);
  return out;
}

/** The pose `s` seconds from the blow, along `rows` of [when, pose or null for the way it stands, ease] written for a windup of `wrote` seconds. */
export function sample(rows, stand, s, wind = 1, wrote = 1) {
  const seen = new Map();
  const at = (lead) => {
    let k = seen.get(lead);
    if (!k) seen.set(lead, (k = keysAt(rows, s + lead, wind, wrote)));
    return k;
  };
  const out = {};
  for (const n in stand) {
    if (n === 'R' || n === 'L') {
      const o = (out[n] = {});
      for (const c in ARM_LEAD) {
        const [a, b, k] = at(ARM_LEAD[c]);
        o[c] = lerp((a || stand)[n][c], (b || stand)[n][c], k);
      }
      continue;
    }
    const [a, b, k] = at(LEAD[n] ?? 0.02);
    const from = (a || stand)[n];
    // A body that has gone right round is as it was: it does not unwind.
    const to = n === 'spin' && !b ? Math.round(from / TAU) * TAU : (b || stand)[n];
    out[n] = typeof from === 'object' ? mixLimb(from, to, k) : lerp(from, to, k);
  }
  return out;
}

/* ------------------------------------------------------------ joints ------------------------------------------------------------ */

const less = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
/**
 * A leg's measurements for `lay`: `hip`, `knee`, `hock` (where the cannon begins; leave it out for a leg of two bones)
 * and `paw` in the form's own units, and the joints made from them (`g`: u, l, c, p). `hips` is the hips' pivot.
 */
export function legOf({ side, hip, knee, hock = null, paw }, g, hips) {
  const [a, b, c] = [less(knee, hip), less(hock || paw, knee), hock ? less(paw, hock) : [0, 0, 0]];
  g.u.rotation.order = 'ZYX';
  return {
    side, ...g, hip: less(hip, hips), bones: [a, b, c], out: a[0] + b[0] + c[0], sole: paw, rest: hip,
    A: hypot(a[1], a[2]), B: hypot(b[1], b[2]), C: hypot(c[1], c[2]), len: hypot(paw[1] - hip[1], paw[2] - hip[2]),
  };
}

const V = new THREE.Vector3();
const H = new THREE.Vector3();
const AT = new THREE.Vector3();
const Q = new THREE.Quaternion();
const INV = new THREE.Quaternion();
const J = new THREE.Quaternion();
const J2 = new THREE.Quaternion();
const E = new THREE.Euler();
const turnOf = { u: 0, l: 0, c: 0, s: 0 };

/** The turns of a leg's joints that put its foot where `G` has it, the hips standing at AT turned by Q (pitched `pitch`). */
function plant(L, G, pitch) {
  V.set(L.sole[0] + L.side * G.x, L.sole[1] + G.up, L.sole[2] + G.z);
  // How far the foot has fallen behind the hip, and how low the hip has sunk, say how far the heel is off the floor.
  H.fromArray(L.hip).applyQuaternion(Q).add(AT);
  const behind = (V.z - H.z - (L.sole[2] - L.rest[2])) / L.len;
  const sunk = (L.rest[1] - H.y) / L.len;
  V.sub(AT).applyQuaternion(INV);
  const [dx, dy, dz] = [V.x - L.hip[0], V.y - L.hip[1], V.z - L.hip[2]];
  const q = sqrt(max(1, dx * dx + dy * dy - L.out * L.out));
  turnOf.s = atan2(dx, -dy) - atan2(L.out, q);
  const [[, ay, az], [, by, bz], [, cy, cz]] = L.bones;
  let psi = L.C ? G.k + clamp(-behind * 1.05, -0.3, 0.95) - clamp(sunk, -0.1, 0.6) * 1.2 + clamp(G.up / (L.len * 0.32), 0, 1.3) * 0.8 - pitch : 0;
  const far = L.A + L.B - 0.05;
  let ty = 0;
  let tz = 0;
  const ankle = (p) => {
    ty = -q - (cy * cos(p) - cz * sin(p));
    tz = dz - (cy * sin(p) + cz * cos(p));
    return sqrt(ty * ty + tz * tz);
  };
  let D = ankle(psi);
  if (L.C && D > far) {
    // Too far for it as it is bent: the cannon straightens out toward the foot, as much as it must.
    const line = wrapPi(aim(-q, dz) - aim(cy, cz) - psi);
    let [lo, hi] = [0, 1];
    for (let i = 0; i < 7; i++) {
      const w = (lo + hi) / 2;
      if (ankle(psi + line * w) > far) lo = w;
      else hi = w;
    }
    psi += line * hi;
    D = ankle(psi);
  }
  const f = clamp(D, abs(L.A - L.B) + 0.6, far) / (D || 1);
  D *= f;
  // Knees go forward.
  const u = aim(ty, tz) - acos(clamp((L.A * L.A + D * D - L.B * L.B) / (2 * L.A * D), -1, 1));
  const bend = aim(ty * f + cos(u) * L.A, tz * f + sin(u) * L.A) - aim(by, bz);
  turnOf.u = wrapPi(u - aim(ay, az));
  turnOf.l = wrapPi(bend - turnOf.u);
  turnOf.c = L.C ? wrapPi(psi - bend) : 0;
}

/**
 * Lays a pose on the joints. The parts it moves (each form file's `parts`): { unit, hips, at [y, z] the hips' pivot, chest,
 * neck, head, jaw, ears [{ g, side }], arms { R, L: { u, f, h, g, side } }, legs { r, l: legOf(...) }, tail [joints] }.
 * `level` is how much of the back's bend the neck and the head take back, so that it looks where it is going whatever
 * its back is doing; `off` moves all of it ahead, in design units.
 */
export function lay(p, T, { t = 0, sway = 1, level = [0.45, 0.45], off = 0, hk = 0 } = {}) {
  const u = p.unit;
  AT.set(T.side, p.at[0] + T.y, p.at[1] + T.fwd);
  p.hips.position.set(AT.x * u, AT.y * u, (AT.z + off) * u);
  p.hips.rotation.set(T.x, T.turn, T.z, 'YXZ');
  Q.copy(p.hips.quaternion);
  INV.copy(Q).invert();
  p.chest.rotation.set(T.sx - hk * 0.2, T.sy, T.sz, 'YXZ');
  const bent = T.x + T.sx;
  p.neck.rotation.set(T.nx - bent * level[0] - hk * 0.2, T.ny, 0, 'YXZ');
  p.head.rotation.set(T.hx - bent * level[1] - hk * 0.3, T.hy, T.hz, 'YXZ');
  if (p.jaw) p.jaw.rotation.x = T.jaw + hk * 0.3;
  for (const e of p.ears || []) e.g.rotation.set(-T.ear * 0.9, 0, e.side * -T.ear * 0.35);
  for (const n of ['R', 'L']) {
    const a = p.arms[n];
    const T1 = T[n];
    a.u.rotation.set(T1.x + hk * 0.25, -a.side * T1.y, a.side * (T1.z + hk * 0.2));
    a.f.rotation.set(T1.e, -a.side * T1.t, 0, 'YXZ');
    a.h.rotation.set(T1.w, 0, a.side * T1.v);
    if (a.g) a.g.rotation.x = T1.g * (T1.g > 0 ? 1.35 : 0.5);
    if (a.th) a.th.rotation.x = T1.g * (T1.g > 0 ? -0.7 : -0.4);
  }
  p.tail?.forEach((g, i) => {
    const a = i / p.tail.length;
    g.rotation.set(i ? T.tc : T.tx - T.x * 0.6, T.ty * (i ? 0.55 : 1) + sin(t * 1.3 - i * 0.7) * (0.05 + a * 0.1) * sway, 0, 'YXZ');
  });
  for (const n of ['r', 'l']) {
    const L = p.legs[n];
    const G = T[n];
    const w = G.on;
    if (w > 0.001) plant(L, G, T.x);
    const v = 1 - w;
    const at = (k) => (w > 0.001 ? turnOf[k] : 0) * w;
    L.u.rotation.set(at('u') + G.u * v, 0, at('s') + L.side * G.s * v);
    L.l.rotation.x = at('l') + G.l * v;
    if (L.C) L.c.rotation.x = at('c') + G.c * v;
    // The foot lies flat on the floor, its toes down as it is lifted; in the air it is held as the pose has it.
    J.setFromEuler(E.set(G.p, 0, 0, 'XYZ'));
    if (w > 0.001) {
      J2.copy(Q).multiply(L.u.quaternion).multiply(L.l.quaternion);
      if (L.C) J2.multiply(L.c.quaternion);
      J2.invert();
      J2.multiply(INV.setFromEuler(E.set(clamp(G.up / 7, 0, 1) * 0.7 + max(0, G.k) * 0.3, T.turn * 0.35, 0, 'YXZ')));
      J.slerp(J2, w);
      INV.copy(Q).invert();
    }
    L.p.quaternion.copy(J);
  }
}

const DOWN = new THREE.Vector3();
/**
 * What hangs from it hangs straight down, whatever the rest of it is doing: coat tails, an apron, a ham on a hook.
 * `list`: [{ g, x: [least, most], z: [least, most], k how fast it follows, wag how far it swings of itself, lean }], the
 * joint's turns about x (below 0 forward and up) and z held between those bounds so that nothing hangs through the body.
 */
export function dangle(list, root, dt, { t = 0, sway = 0, back = 0 } = {}) {
  for (const [i, h] of list.entries()) {
    h.g.parent.getWorldQuaternion(J);
    root.getWorldQuaternion(J2);
    // Down, as the joint's own parent has it, the root's own pitch left in.
    J2.invert().multiply(J).invert();
    DOWN.set(0, -1, 0).applyQuaternion(J2);
    const wag = (h.wag ?? 0.05) * (sin(t * 1.9 + i * 1.7) * 0.4 + sway);
    const x = clamp(atan2(-DOWN.z, -DOWN.y) + (h.lean || 0) + back * (h.drag ?? 0) + wag, h.x[0], h.x[1]);
    const z = clamp(atan2(DOWN.x, hypot(DOWN.y, DOWN.z)) + wag * 0.4, h.z?.[0] ?? -0.5, h.z?.[1] ?? 0.5);
    const k = 1 - Math.exp(-dt * (h.k ?? 10));
    h.g.rotation.x += (x - h.g.rotation.x) * k;
    h.g.rotation.z += (z - h.g.rotation.z) * k;
  }
}

/* ------------------------------------------------------------ gaits ------------------------------------------------------------ */

/**
 * One foot of a step: `u` its place in the cycle (0 to 1), on the floor for the first `duty` of it. The floor goes by at
 * an even pace under a standing foot; then it is picked up and swung through.
 */
function footfall(u, duty, half, lift, x) {
  if (u < duty) return on(half - (2 * half * u) / duty, 0, x);
  const v = (u - duty) / (1 - duty);
  return on(-half + 2 * half * ease3(v), sin(v ** 0.85 * PI) * lift, x);
}

/**
 * Puts a walk on a pose: `n` the steps it has gone, in cycles of the two feet, `g` how much of it shows. `gait`: { cycle
 * the ground one of those covers in design units, duty, lift, bob, roll, sway, twist, lean, swing (of the arms), nod }.
 */
export function walk(T, n, g, { cycle = 60, duty = 0.62, lift = 7, bob = 1, roll = 0.05, sway = 1.5, twist = 0.12, lean = 0.05, swing = 0.4, nod = 0.04, wide = 0, elbow = 0.12 } = {}) {
  const half = (cycle * duty) / 2;
  const at = (o) => (((n + o) % 1) + 1) % 1;
  const a = n * TAU;
  T.l = mixLimb(T.l, footfall(at(0), duty, half, lift, wide), g);
  T.r = mixLimb(T.r, footfall(at(0.5), duty, half, lift, wide), g);
  // The hips are over the foot that carries, and the chest goes the other way.
  const over = sin(a + 0.5);
  T.side += over * sway * g;
  T.z += over * roll * g;
  T.sz -= over * roll * 1.2 * g;
  T.turn -= cos(a + 0.2) * twist * 0.6 * g;
  T.sy += cos(a + 0.2) * twist * 1.5 * g;
  T.ny -= cos(a + 0.2) * twist * 0.8 * g;
  T.y += (cos(a * 2 + 0.6) - 1) * bob * g;
  T.sx += (lean + cos(a * 2) * nod) * g;
  T.nx -= cos(a * 2) * nod * g;
  const s = cos(a + 0.2) * swing * g;
  T.R = { ...T.R, x: T.R.x - s, e: T.R.e - abs(s) * elbow - max(0, s) * 0.5 };
  T.L = { ...T.L, x: T.L.x + s, e: T.L.e - abs(s) * elbow - max(0, -s) * 0.5 };
  T.ty += sin(a) * 0.14 * g;
}

/* ------------------------------------------------------------ a boss on two legs ------------------------------------------------------------ */

/**
 * `cfg`: { scale, dust, kit, rage, ring, inside,
 *          stand    the pose it goes back to; sit: the one it waits in with nobody to fight
 *          gait     its walk (above)
 *          level    how much of its back's bend the neck and the head take back
 *          idle(T, t, i)   what it does while it waits, added to the way it stands
 *          moves    { attack: { rows, carry: [from, to, up] (the seconds in which its lunge carries it, and how high), stage(put, s, i) } }
 *          fall     rows from the moment it dies; last(m, at) as it comes down
 *          extra(p, i, m)  what no other body moves: a chain, wings, what hangs from it. i.T is the pose as it lies, i.at
 *                          the seconds from the blow (null between blows), i.walk how far it has walked, i.g how much of a walk shows }
 */
export function twoBody(cfg) {
  const { kit, moves } = cfg;
  const SK = kit.skills;
  const STAND = cfg.stand;
  const SIT = cfg.sit || STAND;
  const cycle = (cfg.gait?.cycle || 60);

  /** Where the attack is, in seconds from its blow, and how long this one's windup is. */
  function clock(m, i) {
    const { wind, hit, st, bt, enraged } = i;
    const atk = wind || hit || (st === 'recover' && SK[m.atk] ? m.atk : null);
    if (!atk) return [null, null, 1];
    const s = SK[atk];
    return [atk, ...attackClock(worldBlow(m), blowTime(m), { state: wind ? 'wind' : hit ? 'hit' : 'rest', bt, wind: s.wind / (enraged ? cfg.rage : 1), strike: s.strike })];
  }

  /** How far its lunge will carry it, by the rule World 1 goes by (areaBossAI.js): never out of its ring. */
  function reachOf(m, lunge) {
    const w = m.windAt;
    const home = m.home || w;
    const R = cfg.inside(home.x, home.z) ? cfg.ring : { x: home.x, z: home.z, r: 10 };
    for (let d = lunge; d > 0; d -= 0.5) if (hypot(w.x + sin(w.yaw) * d - R.x, w.z + cos(w.yaw) * d - R.z) <= R.r - 2) return d;
    return 0;
  }
  /**
   * How far ahead of where the game has it the body is drawn, in metres at its own size. World 1 begins to move it as the
   * blow lands; it has to be there by then. So it is drawn where the leap has it, and what the game has already moved it
   * is taken off that.
   */
  function carried(m, atk, at) {
    const w = m.windAt;
    const [from, to] = moves[atk].carry;
    if (!w || at < from || at > 1.4) return 0;
    const d = reachOf(m, SK[atk].lunge);
    const gone = clamp((m.x - w.x) * sin(w.yaw) + (m.z - w.z) * cos(w.yaw), 0, d);
    const went = d * clamp((at - from) / (to - from), 0, 1);
    return ((went - gone) * (1 - ease3(clamp((at - 0.55) / 0.5, 0, 1)))) / cfg.scale;
  }

  const kept = (m) => (m.two ||= { now: null, rest: 1, walk: 0, off: 0, g: 0 });

  function pose(p, i, m) {
    const { dt, t, st, ctx, spd } = i;
    const F = kept(m);
    const [atk, at, windS] = clock(m, i);
    const move = moves[atk];
    let T;
    let g = 0;
    F.off = 0;
    if (move) {
      T = sample(move.rows, STAND, at, windS, SK[atk].wind);
      if (move.carry) {
        F.off = carried(m, atk, at);
        const [from, to, up = 0] = move.carry;
        T.up += sin(clamp((at - from) / (to - from), 0, 1) * PI) * up;
      }
      F.rest = 0;
    } else {
      const own = (spd || 0) / cfg.scale;
      F.rest += ((st === 'idle' && own < 0.05 ? 1 : 0) - F.rest) * min(1, dt * 2.6);
      T = mix(STAND, SIT, ease3(clamp(F.rest, 0, 1)));
      g = min(1, own / 0.5) * (1 - F.rest);
      // As far as the ground goes by, so far the feet go.
      F.walk += (dt * own) / (cycle * p.unit);
      if (g > 0.001) walk(T, F.walk, g, cfg.gait);
      T.sx += sin(t * 1.25) * 0.014;
      T.R = { ...T.R, z: T.R.z + sin(t * 1.25 + 0.6) * 0.016 };
      T.L = { ...T.L, z: T.L.z + sin(t * 1.25 + 0.6) * 0.016 };
      T.ny += (ctx.lookSm || 0) * 0.3;
      T.hy += (ctx.lookSm || 0) * 0.4;
      cfg.idle?.(T, t, { ...i, rest: F.rest, g });
    }
    F.g += (g - F.g) * min(1, dt * 10);
    const k = min(1, dt * (move ? 14 + 60 * clamp((at + windS) / 0.16, 0, 1) : 12));
    F.now = F.now ? mix(F.now, T, k) : T;
    const now = F.now;
    lay(p, now, { t, level: cfg.level, off: F.off / p.unit, sway: move ? 0.4 : 1, hk: (ctx.hk || 0) * (move ? 0.3 : 1) });
    const info = { ...i, atk, at, windS, T: now, off: F.off, rest: F.rest, walk: F.walk, g: F.g, unit: p.unit };
    cfg.extra?.(p, info, m);
    onStage(m, move?.stage ? (put) => move.stage(put, at, { ...info, m }) : null);
    return { rootY: now.up * p.unit, rootX: now.tip, spin: now.spin };
  }

  const LAST = cfg.fall;
  function dead(m, dt, c, { safe, sfx, bodyPoint, fl }) {
    const p = m.model.parts;
    const g = m.game;
    const F = kept(m);
    m.obj.position.set(m.x, m.y, m.z);
    m.obj.rotation.set(0, m.yaw, 0);
    const T = sample(LAST, STAND, c.u);
    F.now = F.now ? mix(F.now, T, min(1, dt * 24)) : T;
    const now = F.now;
    lay(p, now, { t: c.u, level: cfg.level, sway: max(0, 1 - c.u) });
    m.model.root.rotation.set(now.tip, now.spin, 0);
    m.model.root.position.y = now.up * p.unit;
    cfg.extra?.(p, { dead: true, dt, t: c.u, u: c.u, T: now, at: null, rest: 0, walk: F.walk, g: 0, off: 0, unit: p.unit }, m);
    onStage(m, null);
    m.model.mat.emissive.setRGB(0, 0, 0);
    const beat = (key, at, fn) => {
      if (fl[key] || c.u < at) return;
      fl[key] = true;
      safe(fn);
    };
    beat('grandKnees', cfg.beats?.[0] ?? LAST[1][0], () => {
      g.fx.dust(m.x, m.y, m.z, 8, 2.4, cfg.dust);
      sfx(g, 66, 0.4, 'square', 0.15, -28);
      g.shake(0.25);
    });
    beat('grandFell', cfg.beats?.[1] ?? LAST[LAST.length - 1][0], () => {
      const at = bodyPoint(m, (cfg.lies ?? 0.5) * cfg.scale, 0);
      for (let k = 0; k < 6; k++) g.fx.dust(at.x + sin(k * 1.05) * 1.6, m.y, at.z + cos(k * 1.05) * 1.6, 4, 2, cfg.dust);
      sfx(g, 42, 0.9, 'square', 0.2, -14);
      g.shake(0.55);
      cfg.last?.(m, at);
    });
  }

  return { pose, dead, STAND };
}
