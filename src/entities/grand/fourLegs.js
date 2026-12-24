import * as THREE from 'three';
import { clamp } from '../../engine/voxel.js';
import { ease3 } from '../beastMove.js';
import { attackClock } from '../strokes.js';
import { blowTime, keysAt, worldBlow } from '../blow.js';
import { specialKeys } from '../bossSpecials.js';
import { onStage } from './stage.js';

/**
 * The body language of what goes on four legs in the Starfall Orrery and Castle Sangrave: the Brass Bull, the Clockwork
 * Lion, the Sunwound Wyrm and the two hounds. It does for them what manBody.js does for the ones on two: a way to stand,
 * a walk, a gallop, attacks written as runs of whole-body keys in seconds from the moment the blow lands, and a fall.
 *
 * A pose is a flat list of numbers, in the body's own design units and in radians:
 *   y fwd side       how far the body is raised, moved ahead and to its left
 *   x z turn         how it is pitched (below 0 its chest comes up), rolled and turned over its feet
 *   rear buck        pitched about its haunches, chest up; and about its shoulders, rump up
 *   nx ny ns         the neck, down and to its left, and how far it is drawn into an S
 *   hx hy hz jaw     the head, and the jaw below it
 *   tx ty tc         the tail: its root up and to its right, and the curl of the rest
 *   up spin tip      the whole of it, feet and all: off the floor, round, and pitched about its feet
 *   fl fr bl br      the legs, each either `on` the floor (a place from where it stands at rest, reached whatever the body
 *                    does) or `free` (the turns of its joints)
 * and whatever else a body has of its own (`more`): wings, a mane, a furnace.
 *
 * The parts it moves (each form file's `parts`): { unit, body, at [y, z] the body's pivot, neck [joints], head, jaw,
 *   tail [joints], haunch and withers [y, z] from the pivot, legs [legOf(...)], rams [pistons] }
 */
const { sin, cos, atan2, acos, sqrt, abs, min, max, hypot, PI } = Math;
const TAU = PI * 2;
const wrapPi = (a) => atan2(sin(a), cos(a));
/** The turn about x that carries a vector pointing straight down onto (y, z). */
const aim = (y, z) => atan2(-z, -y);

/* ------------------------------------------------------------ poses ------------------------------------------------------------ */

const LEGS = ['fl', 'fr', 'bl', 'br'];
/** A foot on the floor (or `up` over it): `z` ahead of where it stands at rest, `x` further out, `k` how far its heel is up. */
export const on = (z = 0, up = 0, x = 0, k = 0) => ({ on: 1, z, up, x, k, u: 0, l: 0, c: 0, p: 0, s: 0 });
/** A leg in the air: the turns of the thigh, the shin, the cannon and the foot from how it hangs at rest, and `s` out to its side. */
export const free = (u, l, c = 0, p = 0, s = 0) => ({ on: 0, z: 0, up: 0, x: 0, k: 0, u, l, c, p, s });

/**
 * For a leg of a form's own list: a pose of it in the air by which way each of its bones points, in radians from straight
 * down (below 0 ahead, above 0 behind), the body level.
 */
export const pointing = ({ hip, knee, hock, paw }) => {
  const way = (a, b) => aim(b[1] - a[1], b[2] - a[2]);
  const [a, b, c] = [way(hip, knee), way(knee, hock || paw), hock ? way(hock, paw) : 0];
  return (thigh, shin, cannon = shin, foot = 0, out = 0) => {
    const u = thigh - a;
    const l = shin - b - u;
    return free(u, l, hock ? cannon - c - u - l : 0, foot, out);
  };
};

const BASE = { y: 0, fwd: 0, side: 0, x: 0, z: 0, turn: 0, rear: 0, buck: 0, nx: 0, ny: 0, ns: 0, hx: 0, hy: 0, hz: 0, jaw: 0, tx: 0, ty: 0, tc: 0, up: 0, spin: 0, tip: 0 };
/** What moves first: the body, then the neck, then the head; the feet are down with the blow, and the tail comes after. */
const LEAD = { y: 0.05, fwd: 0.05, side: 0.05, x: 0.05, z: 0.05, turn: 0.05, rear: 0.05, buck: 0.05, nx: 0.03, ny: 0.03, ns: 0.03, hx: 0.01, hy: 0.01, hz: 0.01, jaw: 0, tx: -0.04, ty: -0.04, tc: -0.08, up: 0, spin: 0, tip: 0, fl: 0, fr: 0, bl: 0, br: 0 };

/** Poses for a body with `more` channels of its own. */
export const posesOf = (more = {}) => (o = {}) => ({ ...BASE, ...more, fl: on(), fr: on(), bl: on(), br: on(), ...o });
/** A pose with some of it changed. */
export const but = (pose, o) => ({ ...pose, ...o });

function mixLeg(a, b, k) {
  // From the floor into the air or back, only one of the two knows how a leg hangs, and only one where it stands.
  const [ah, bh] = [a.on ? b : a, b.on ? a : b];
  const [as, bs] = [a.on ? a : b, b.on ? b : a];
  const at = (n, p, q) => p[n] + (q[n] - p[n]) * k;
  return { on: at('on', a, b), z: at('z', as, bs), up: at('up', as, bs), x: at('x', as, bs), k: at('k', as, bs), u: at('u', ah, bh), l: at('l', ah, bh), c: at('c', ah, bh), p: at('p', ah, bh), s: at('s', ah, bh) };
}
export function mix(a, b, k) {
  const out = {};
  for (const n in a) out[n] = typeof a[n] === 'object' ? mixLeg(a[n], b[n], k) : a[n] + (b[n] - a[n]) * k;
  return out;
}

/** The pose `s` seconds from the blow, along `rows` of [when, pose or null for the way it stands, ease] written for a windup of `wrote` seconds. */
export function sample(rows, stand, s, wind = 1, wrote = 1) {
  const out = {};
  const seen = new Map();
  for (const n in stand) {
    const lead = LEAD[n] ?? 0.02;
    let at = seen.get(lead);
    if (!at) seen.set(lead, (at = keysAt(rows, s + lead, wind, wrote)));
    const [a, b, k] = at;
    const from = (a || stand)[n];
    // A body that has gone right round is as it was: it does not unwind.
    const to = n === 'spin' && !b ? Math.round(from / TAU) * TAU : (b || stand)[n];
    out[n] = typeof from === 'object' ? mixLeg(from, to, k) : from + (to - from) * k;
  }
  return out;
}

/* ------------------------------------------------------------ joints ------------------------------------------------------------ */

const less = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
/**
 * A leg's measurements for `lay`: `hip`, `knee`, `hock` (where the cannon begins; leave it out for a leg of two bones)
 * and `paw` in the form's own units, and `g` the joints { u, l, c, p } made from them. `body` is the body's pivot.
 */
export function legOf({ id, side, front, hip, knee, hock = null, paw }, g, body) {
  const [a, b, c] = [less(knee, hip), less(hock || paw, knee), hock ? less(paw, hock) : [0, 0, 0]];
  g.u.rotation.order = 'ZYX';
  return {
    id, side, front, ...g, hip: less(hip, body), bones: [a, b, c], out: a[0] + b[0] + c[0], sole: paw, rest: hip,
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

/** The turns of a leg's joints that put its foot where `G` has it, the body standing at AT turned by Q (pitched `pitch`). */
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
  let psi = 0;
  if (L.C) psi = G.k + clamp(-behind * 1.05, -0.3, 0.95) - (L.front ? 0 : clamp(sunk, 0, 0.6) * 1.3) + clamp(G.up / (L.len * 0.32), 0, 1.3) * (L.front ? 1.25 : 0.8) - pitch;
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
    for (let i = 0; i < 6; i++) {
      const w = (lo + hi) / 2;
      if (ankle(psi + line * w) > far) lo = w;
      else hi = w;
    }
    psi += line * hi;
    D = ankle(psi);
  }
  const f = clamp(D, abs(L.A - L.B) + 0.6, far) / (D || 1);
  D *= f;
  // Elbows point back and hind knees forward.
  const u = aim(ty, tz) + (L.front ? 1 : -1) * acos(clamp((L.A * L.A + D * D - L.B * L.B) / (2 * L.A * D), -1, 1));
  const bend = aim(ty * f + cos(u) * L.A, tz * f + sin(u) * L.A) - aim(by, bz);
  turnOf.u = wrapPi(u - aim(ay, az));
  turnOf.l = wrapPi(bend - turnOf.u);
  turnOf.c = L.C ? wrapPi(psi - bend) : 0;
}

/** Where a joint of the leg stands, as the leg is bent now, in the body's own frame: `b` from the joint of its `on` bone. */
function onLeg(L, bone, b, out) {
  const { x: u, z: s } = L.u.rotation;
  let [x, y, z] = b;
  if (bone === 'l') {
    const l = L.l.rotation.x;
    [y, z] = [y * cos(l) - z * sin(l), y * sin(l) + z * cos(l)];
    x += L.bones[0][0];
    y += L.bones[0][1];
    z += L.bones[0][2];
  }
  [y, z] = [y * cos(u) - z * sin(u), y * sin(u) + z * cos(u)];
  out[0] = L.hip[0] + x * cos(s) - y * sin(s);
  out[1] = L.hip[1] + x * sin(s) + y * cos(s);
  out[2] = L.hip[2] + z;
  return out;
}

const END = [0, 0, 0];
/** A piston between the body and a leg: the cylinder turns to the rod and the rod to the cylinder, and the one slides in the other. */
function runRam(R, unit) {
  const b = onLeg(R.leg, R.bone || 'u', R.b, END);
  const [dx, dy, dz] = [b[0] - R.a[0], b[1] - R.a[1], b[2] - R.a[2]];
  const x = aim(hypot(dx, dy) * -1, dz);
  const z = atan2(dx, -dy);
  R.cyl.position.set(R.a[0] * unit, R.a[1] * unit, R.a[2] * unit);
  R.cyl.rotation.set(x, 0, z, 'ZYX');
  R.rod.position.set(b[0] * unit, b[1] * unit, b[2] * unit);
  R.rod.rotation.set(x, 0, z, 'ZYX');
  // A spring between them is as long as the gap.
  if (R.coil) {
    R.coil.position.copy(R.cyl.position);
    R.coil.rotation.copy(R.cyl.rotation);
    R.coil.scale.y = hypot(dx, dy, dz) / R.long;
  }
}

/** The body stands so: `h` keeps its place as the body turns by `a` about it. */
const about = ([y, z], a) => [y - (y * cos(a) - z * sin(a)), z - (y * sin(a) + z * cos(a))];

/**
 * Lays a pose on the joints. `level` is how much of the body's pitch the neck and the head take back, so that it looks
 * where it is going whatever its back is doing; `off` moves all of it ahead, in design units.
 */
export function lay(p, T, { t = 0, sway = 1, level = [0.5, 0.4], off = 0 } = {}) {
  const u = p.unit;
  const pitch = T.x - T.rear + T.buck;
  const [ry, rz] = about(p.haunch, -T.rear);
  const [by, bz] = about(p.withers, T.buck);
  AT.set(T.side, p.at[0] + T.y + ry + by, p.at[1] + T.fwd + rz + bz);
  p.body.position.set(AT.x * u, AT.y * u, (AT.z + off) * u);
  p.body.rotation.set(pitch, T.turn, T.z, 'YXZ');
  Q.copy(p.body.quaternion);
  INV.copy(Q).invert();
  const n = p.neck.length;
  p.neck.forEach((g, i) => {
    const s = n > 1 ? 1 - (2 * i) / (n - 1) : 0;
    g.rotation.set((T.nx - pitch * level[0]) / n + T.ns * s, T.ny / n, 0, 'YXZ');
  });
  p.head.rotation.set(T.hx - pitch * level[1], T.hy, T.hz, 'YXZ');
  if (p.jaw) p.jaw.rotation.x = T.jaw;
  p.tail.forEach((g, i) => {
    const a = i / p.tail.length;
    g.rotation.set(i ? T.tc : T.tx - pitch * 0.5, T.ty * (i ? 0.55 : 1) + sin(t * 1.3 - i * 0.7) * (0.05 + a * 0.1) * sway, 0, 'YXZ');
  });
  for (const L of p.legs) {
    const G = T[L.id];
    const w = G.on;
    if (w > 0.001) plant(L, G, pitch);
    const v = 1 - w;
    const at = (n) => (w > 0.001 ? turnOf[n] : 0) * w;
    L.u.rotation.set(at('u') + G.u * v, 0, at('s') + L.side * G.s * v);
    L.l.rotation.x = at('l') + G.l * v;
    if (L.c) L.c.rotation.x = at('c') + G.c * v;
    // The foot lies flat on the floor, its toes down as it is lifted; in the air it is held as the pose has it.
    J.setFromEuler(E.set(G.p, 0, 0, 'XYZ'));
    if (w > 0.001) {
      J2.copy(Q).multiply(L.u.quaternion).multiply(L.l.quaternion);
      if (L.c) J2.multiply(L.c.quaternion);
      J2.invert();
      J2.multiply(INV.setFromEuler(E.set(clamp(G.up / 7, 0, 1) * 0.7 + max(0, G.k) * 0.3, 0, 0, 'XYZ')));
      J.slerp(J2, w);
      INV.copy(Q).invert();
    }
    L.p.quaternion.copy(J);
  }
  for (const R of p.rams || []) runRam(R, u);
}

/* ------------------------------------------------------------ gaits ------------------------------------------------------------ */

/** The order the feet come down in: a walk goes round them one at a time; a gallop is the hind pair and then the fore. */
const WALK = { fl: 0.25, fr: 0.75, bl: 0, br: 0.5 };
const TROT = { fl: 0.5, fr: 0, bl: 0.02, br: 0.52 };
const GALLOP = { bl: 0, br: 0.1, fl: 0.46, fr: 0.56 };

/**
 * One foot of a step: `u` its place in the cycle (0 to 1), on the floor for the first `duty` of it. The floor goes by at
 * an even pace under a standing foot; then it is picked up and swung through.
 */
function footfall(u, duty, half, lift) {
  if (u < duty) return on(half - (2 * half * u) / duty);
  const v = (u - duty) / (1 - duty);
  return on(-half + 2 * half * ease3(v), sin(v ** 0.85 * PI) * lift);
}

/** Puts a walk on a pose: `c` its clock in radians, `ground` how much floor goes by in a cycle (design units), `g` how much of it shows. */
export function walk(T, c, ground, g, { duty = 0.64, lift = 7, bob = 0.6, roll = 0.03, nod = 0.04, trot = false } = {}) {
  const n = c / TAU;
  const half = min(16, (ground * duty) / 2);
  for (const id of LEGS) T[id] = footfall((((n + (trot ? TROT : WALK)[id]) % 1) + 1) % 1, duty, half, lift * g);
  T.y += (cos(c * 2) * bob - bob * 0.8) * g;
  T.z += sin(c) * roll * g;
  T.turn += sin(c + 0.6) * roll * 0.8 * g;
  T.nx += cos(c * 2 + 0.7) * nod * g;
  T.ty += sin(c) * 0.12 * g;
}

/** And a gallop: `n` its cycles so far, `g` how much of it shows. */
export function gallop(T, n, g, { half = 15, lift = 10, duty = 0.34, bound = 5, pitch = 0.13 } = {}) {
  for (const id of LEGS) {
    const G = footfall((((n + GALLOP[id]) % 1) + 1) % 1, duty, half, lift);
    T[id] = mixLeg(T[id], G, g);
  }
  const a = n * TAU;
  T.y += (sin(a - 0.5) * 0.5 + 0.35) * bound * g;
  T.x += -sin(a + 0.75) * pitch * g;
  T.nx += sin(a + 0.75) * pitch * 0.8 * g;
  T.tx += (0.35 + sin(a) * 0.2) * g;
}

/* ------------------------------------------------------------ a boss on four legs ------------------------------------------------------------ */

/**
 * `cfg`: { type, scale, dust, kit, rage, ring, inside,
 *          more     { channel: value at rest } what no other body has
 *          stand    the pose it goes back to; sit: the one it waits in with nobody to fight
 *          gait     { duty, lift, bob, roll, nod, trot } its walk; run: { half, lift, bound, stride (metres to a bound) }
 *          level    how much of its back's pitch the neck and the head take back
 *          idle(T, t, i)   what it does while it waits, added to the way it stands
 *          moves    { attack: { rows, carry: [from, to, up] (the seconds in which its lunge carries it, and how high), body(p, s, i, m), stage(put, s, i) } }
 *          special  rows for its signature attack (src/entities/bossSpecials.js)
 *          fall     rows from the moment it dies; last(m, at) as it comes down
 *          extra(p, i, m)  what no other body moves: wheels, wings, a mane. i.T is the pose as it lies, i.drive the clock
 *                          its works go by, i.at the seconds from the blow (null between blows) }
 */
export function fourBody(cfg) {
  const { kit, moves } = cfg;
  const SK = kit.skills;
  const STAND = cfg.stand;
  const SIT = cfg.sit || STAND;
  const run = { half: 15, lift: 10, bound: 5, stride: 2.8, ...cfg.run };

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
   * blow lands; it has to be there by then. So it is drawn where the leap or the charge has it, and what the game has
   * already moved it is taken off that.
   */
  function carried(m, atk, at) {
    const w = m.windAt;
    const [from, to] = moves[atk].carry;
    if (!w || at < from || at > 1.4) return [0, 0];
    const d = reachOf(m, SK[atk].lunge);
    const gone = clamp((m.x - w.x) * sin(w.yaw) + (m.z - w.z) * cos(w.yaw), 0, d);
    const k = clamp((at - from) / (to - from), 0, 1);
    const went = d * (moves[atk].carry[2] ? k : ease3(k) * 0.5 + k * 0.5);
    return [((went - gone) * (1 - ease3(clamp((at - 0.55) / 0.5, 0, 1)))) / cfg.scale, went / cfg.scale];
  }

  function pose(p, i, m) {
    const { dt, t, st, gait, c, ctx, spd } = i;
    const F = (m.four ||= { now: null, rest: 1, drive: 0, off: 0 });
    const [atk, at, windS] = clock(m, i);
    const move = moves[atk];
    const own = spd / cfg.scale;
    const keys = cfg.special && !m.special?.broken ? specialKeys(m, cfg.special) : null;
    let T;
    let went = 0;
    F.off = 0;
    if (keys) {
      const [a, b, k] = keys;
      T = mix(a || STAND, b || STAND, k);
    } else if (move) {
      T = sample(move.rows, STAND, at, windS, SK[atk].wind);
      if (move.carry) {
        [F.off, went] = carried(m, atk, at);
        const [from, to, up] = move.carry;
        const k = clamp((at - from) / (to - from), 0, 1);
        if (up) T.up += sin(k * PI) * up;
        else if (k > 0) gallop(T, went / run.stride + 0.12, min(1, k * 8) * (1 - ease3(clamp((k - 0.86) / 0.14, 0, 1))), run);
      }
    } else {
      F.rest += ((st === 'idle' && gait < 0.05 ? 1 : 0) - F.rest) * min(1, dt * 2.6);
      T = mix(STAND, SIT, ease3(clamp(F.rest, 0, 1)));
      const g = gait * (1 - F.rest);
      // The gait's clock goes on a little as it stands (areaBossAI.js), so a cycle's length is taken from how fast both go.
      if (g > 0.001) walk(T, c, ((own * TAU) / (1.5 + own * 2.2)) / p.unit, g, cfg.gait);
      T.y += sin(t * 1.25) * 0.22 * (1 - g);
      T.nx += sin(t * 0.9) * 0.018;
      T.ny += (ctx.lookSm || 0) * 0.35;
      T.hy += (ctx.lookSm || 0) * 0.4 + sin(t * 0.43) * 0.04;
      cfg.idle?.(T, t, { ...i, rest: F.rest, g });
    }
    if (move || keys) F.rest = 0;
    const k = min(1, dt * (keys ? 45 : move ? 14 + 60 * clamp((at + windS) / 0.16, 0, 1) : 12));
    F.now = F.now ? mix(F.now, T, k) : T;
    F.drive += dt * (1 + own * 1.6 + (move ? 2.4 : 0) + (i.enraged ? 1.2 : 0));
    const now = F.now;
    lay(p, now, { t, level: cfg.level, off: F.off / p.unit, sway: move || keys ? 0.4 : 1 });
    const info = { ...i, atk, at, windS, T: now, drive: F.drive, off: F.off, went, special: !!keys, rest: F.rest, run: move?.carry && !move.carry[2] && at > move.carry[0] && at < move.carry[1] };
    move?.body?.(p, at, info, m);
    cfg.extra?.(p, info, m);
    onStage(m, move?.stage ? (put) => move.stage(put, at, { ...info, m, p }) : null);
    return { rootY: now.up * p.unit, rootX: now.tip, spin: now.spin };
  }

  const LAST = cfg.fall;
  function dead(m, dt, c, { safe, sfx, bodyPoint, fl }) {
    const p = m.model.parts;
    const g = m.game;
    const F = (m.four ||= { now: null, rest: 0, drive: 0, off: 0 });
    m.obj.position.set(m.x, m.y, m.z);
    m.obj.rotation.set(0, m.yaw, 0);
    const T = sample(LAST, STAND, c.u);
    F.now = F.now ? mix(F.now, T, min(1, dt * 24)) : T;
    // Its works run down.
    F.drive += dt * max(0, 1 - c.u / 1.6) ** 2 * 2;
    const now = F.now;
    lay(p, now, { t: c.u, level: cfg.level, sway: max(0, 1 - c.u) });
    m.model.root.rotation.set(now.tip, now.spin, 0);
    m.model.root.position.y = now.up * p.unit;
    cfg.extra?.(p, { dead: true, dt, t: c.u, u: c.u, T: now, drive: F.drive, at: null, gait: 0, c: 0, off: 0 }, m);
    onStage(m, null);
    m.model.mat.emissive.setRGB(0, 0, 0);
    const beat = (key, at, fn) => {
      if (fl[key] || c.u < at) return;
      fl[key] = true;
      safe(fn);
    };
    beat('grandKnees', LAST[1][0], () => {
      g.fx.dust(m.x, m.y, m.z, 8, 2.4, cfg.dust);
      sfx(g, 62, 0.4, 'square', 0.15, -28);
      g.shake(0.25);
    });
    beat('grandFell', LAST[LAST.length - 1][0], () => {
      for (let k = 0; k < 6; k++) g.fx.dust(m.x + sin(k * 1.05) * 1.3 * cfg.scale, m.y, m.z + cos(k * 1.05) * 1.3 * cfg.scale, 4, 2, cfg.dust);
      sfx(g, 40, 0.9, 'square', 0.2, -14);
      g.shake(0.55);
      cfg.last?.(m, bodyPoint(m, 0, 0.5 * cfg.scale));
    });
  }

  return { pose, dead };
}
