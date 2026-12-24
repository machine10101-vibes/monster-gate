import * as THREE from 'three';
import { clamp } from '../../engine/voxel.js';
import { attackClock } from '../strokes.js';
import { blowTime, keysAt, worldBlow } from '../blow.js';
import { onStage } from './stage.js';

/**
 * The body language of what goes on eight legs: the Tide Engine, the Midnight Sting, the Chandelier Widow, and the
 * cogmites and candle crawlers that run about their halls.
 *
 * Its feet are what it is posed by. Each has a place on the floor, and keeps it while the body rears, leans or drops
 * over it: the legs are bent to reach, whatever the body does. Walking, four are down while four swing, turn about, and
 * a foot that is down goes back exactly as fast as the body goes on, sideways and round corners too.
 *
 * A pose is a handful of numbers (metres at the body's own size, radians); what it does not name is as the body stands:
 *   up side fwd       the body over its feet            pitch roll turn   nose down, over to its right, round to its left
 *   go across sink    the whole of it, feet and all     spin tip          the same, turned about its middle and pitched
 *   gather            how far its feet are drawn in under it (0 to 1)
 *   curl              how far its legs are folded up against it, off the floor (0 to 1)
 *   o3 u3 f3          foot 3 moved out, up and forward (feet() writes these); 0 and 1 are the front pair, left first
 * and whatever joints the body names for itself (`joints`): claws, a tail, a crown.
 */
const { sin, cos, hypot, atan2, acos, abs, min, max, PI } = Math;
const TAU = PI * 2;
const smooth = (u) => u * u * (3 - 2 * u);
const ROOT = ['spin', 'tip', 'sink', 'go', 'across'];

/* ------------------------------------------------------------ the legs ------------------------------------------------------------ */

/**
 * The rows of a body's joints that are its legs. Every leg is the same leg: each bone is carved once, lying along x from
 * its joint with its knee side up, and hung at every hip. `LEGS`: [{ id, hip, foot, size }] front to back, left (x above
 * 0) then right; `bones` how long each bone is; `makes` what carves it. All in design units.
 */
export const legRows = (LEGS, bones, makes, parent = 'body') => LEGS.flatMap((L, n) => bones.map((_, k) => ({
  id: L.id + k, parent: k ? L.id + (k - 1) : parent, make: n ? null : makes[k],
  pivot: [L.hip[0] + bones.slice(0, k).reduce((a, b) => a + b, 0), L.hip[1], L.hip[2]],
})));

const trisOf = (geo) => ['solid', 'glow'].reduce((n, k) => n + (geo?.[k] ? geo[k].index.count / 3 : 0), 0);
/** Hangs the first leg's bones at the other hips too. */
export function shareLegs(kind, LEGS, bones) {
  LEGS.forEach((L, n) => bones.forEach((_, k) => {
    if (!n) return;
    kind.geos[L.id + k] = kind.geos[LEGS[0].id + k];
    kind.tris += trisOf(kind.geos[L.id + k]);
  }));
  return kind;
}

/** The legs of a body just put together. `splay`: how steeply the last of three bones comes down on the floor. */
export const legsOf = (groups, LEGS, bones, unit, { splay = 1.35, lag = 0.35 } = {}) => LEGS.map((L, n) => {
  const size = L.size || 1;
  const seg = bones.map((_, k) => groups[L.id + k]);
  seg[0].rotation.order = 'YZX';
  seg[0].scale.setScalar(size);
  const foot = L.foot.map((v) => v * unit);
  const hip = L.hip.map((v) => v * unit);
  return {
    seg, splay, foot, side: n % 2 ? -1 : 1, bones: bones.map((b) => b * unit * size),
    // Left one with right two, left three and right four; each pair a little behind the one before it.
    phase: (((n >> 1) + n) % 2) * PI - (n >> 1) * lag,
    // Folded up: the knee well out and the toe tucked back in against its belly.
    curl: new THREE.Vector3(hip[0] * 1.25, hip[1] - bones[0] * unit * 0.95, hip[2] * 1.1),
    was: null, air: 0,
  };
});

/** Bends a leg so that its toe is at `v`, in the space of what it hangs from. `lift` (0 to 1): how far off the floor it is. */
export function reach(leg, v, lift = 0) {
  const [a, b, c] = leg.bones;
  const [u, l, f] = leg.seg;
  const [dx, dy, dz] = [v.x - u.position.x, v.y - u.position.y, v.z - u.position.z];
  const far = hypot(dx, dz);
  if (far > 0.02) leg.round = atan2(-dz, dx);
  let [ex, ey] = [far, dy];
  if (c) {
    // The last bone stands on the floor; off it, or at full stretch, it falls in with the rest of the leg.
    const line = atan2(-dy, far);
    const slack = clamp((hypot(far, dy) / (a + b + c) - 0.72) * 4, 0, 1);
    const down = leg.splay + (line - leg.splay) * max(lift, slack * 0.8);
    ex -= c * cos(down);
    ey += c * sin(down);
  }
  const whole = hypot(ex, ey) || 1e-6;
  const d = clamp(whole, abs(a - b) + 0.01, a + b - 0.004);
  const rise = atan2(ey, ex) + acos(clamp((a * a + d * d - b * b) / (2 * a * d), -1, 1));
  const [px, py] = [(ex / whole) * d, (ey / whole) * d];
  const fall = atan2(py - a * sin(rise), px - a * cos(rise));
  u.rotation.set(0, leg.round || 0, rise);
  l.rotation.set(0, 0, fall - rise);
  if (f) f.rotation.set(0, 0, atan2(dy - py, far - px) - fall);
}

/** Moves of some feet, for a pose: feet([0, 1], { up: 0.4, out: 0.2, fwd: 0.6 }). */
export const feet = (which, { out = 0, up = 0, fwd = 0 }) => Object.fromEntries(which.flatMap((n) => [[`o${n}`, out], [`u${n}`, up], [`f${n}`, fwd]]));
export const ALL = [0, 1, 2, 3, 4, 5, 6, 7];

/** Where a foot is in its step: how far along it (-0.5 to 0.5), and how high (0 to 1). Down for the first half. */
function stepAt(c) {
  const u = (((c / TAU) % 1) + 1) % 1;
  if (u < 0.5) return [0.5 - 2 * u, 0];
  const w = (u - 0.5) * 2;
  return [smooth(w) - 0.5, sin(w * PI)];
}

/* ------------------------------------------------------------ one frame of a body ------------------------------------------------------------ */

const inv = new THREE.Matrix4();
const toe = new THREE.Vector3();

/**
 * What lays a body: `lay(m, p, T, i, how)` for a pose `T`, and `pose(rows, s, wind, wrote)` for where a run of keys is.
 * `cfg`: { scale, legs: 8, joints, stand, leads, walk } as manyBody takes them.
 */
export function layer(cfg) {
  const n = cfg.legs || 8;
  const joints = cfg.joints || [];
  const REST = { up: 0, side: 0, fwd: 0, pitch: 0, roll: 0, turn: 0, go: 0, across: 0, sink: 0, spin: 0, tip: 0, gather: 0, curl: 0 };
  for (let k = 0; k < n; k++) REST[`o${k}`] = REST[`u${k}`] = REST[`f${k}`] = 0;
  for (const [key] of joints) REST[key] = 0;
  const STAND = { ...REST, ...cfg.stand };
  const G = { stride: 0.6, lift: 0.18, bob: 0.02, roll: 0.03, twist: 0.03, face: 0, fast: 26, ...cfg.walk };

  // What moves first: the body, then its limbs; the feet and the ground it covers keep the blow's own time.
  const leads = new Map();
  for (const key of Object.keys(STAND)) {
    const lead = cfg.leads?.[key] ?? (['up', 'side', 'fwd', 'pitch', 'roll', 'turn'].includes(key) ? 0.045 : ROOT.includes(key) || /^[ouf]\d$/.test(key) || key === 'gather' || key === 'curl' ? 0 : 0.02);
    if (!leads.has(lead)) leads.set(lead, []);
    leads.get(lead).push(key);
  }

  /** The pose `s` seconds from the blow, for a windup of `wind` seconds in an attack written for one of `wrote`. */
  function pose(rows, s, wind, wrote) {
    const out = {};
    for (const [lead, keys] of leads) {
      const [a, b, k] = keysAt(rows, s + lead, wind, wrote);
      for (const key of keys) {
        const from = a?.[key] ?? STAND[key];
        // What has spun right round is as it was: it does not unwind.
        const to = key === 'spin' && !b ? Math.round(from / TAU) * TAU : b?.[key] ?? STAND[key];
        out[key] = from + (to - from) * k;
      }
    }
    return out;
  }

  /** How it is going over the ground, as it faces (`turned` from where it is headed), and its legs' own clock. */
  function going(m, { dt, spd }, turned) {
    const W = (m.stride ||= { c: 0, w: 0, x: 0, z: 0, om: 0 });
    const [s, c] = [sin(m.yaw || 0), cos(m.yaw || 0)];
    const known = Number.isFinite(m.avx) && Number.isFinite(m.avz);
    const x = known ? (m.avx * c - m.avz * s) / cfg.scale : 0;
    const z = known ? (m.avx * s + m.avz * c) / cfg.scale : (spd || 0) / cfg.scale;
    W.x = x * cos(turned) - z * sin(turned);
    W.z = x * sin(turned) + z * cos(turned);
    W.om = known ? m.yawRate || 0 : 0;
    W.v = max(hypot(W.x, W.z), abs(W.om) * (G.wide || 1));
    W.w += (smooth(clamp(W.v / 0.35, 0, 1)) - W.w) * min(1, dt * 9);
    W.c += dt * min(G.fast, (PI * W.v) / G.stride);
    return W;
  }

  /**
   * Lays the body for this frame. `rate` how fast it follows the pose, `W` its going (above), `still` keeps a foot that
   * is moved from being lifted on the way (a stab goes straight in).
   */
  function lay(m, p, T, dt, { rate = 9, W = null, still = false } = {}) {
    const now = (m.laid ||= { ...T });
    const k = min(1, dt * rate);
    for (const key in T) now[key] = ROOT.includes(key) ? T[key] : now[key] + (T[key] - now[key]) * k;
    const b = p.body;
    b.position.set(p.rest.x + now.side + now.across, p.rest.y + now.up, p.rest.z + now.fwd + now.go);
    b.rotation.set(now.pitch, now.turn, now.roll, 'YXZ');
    for (const [key, id, axis, sign = 1] of joints) p.joint[id].rotation[axis] = sign * now[key];
    b.updateMatrix();
    inv.copy(b.matrix).invert();
    const w = W ? W.w : 0;
    p.legs.forEach((L, j) => {
      const [rx, , rz] = L.foot;
      const r = hypot(rx, rz) || 1;
      const out = 1 - now.gather + now[`o${j}`] / r;
      const [x, z] = [rx * out, rz * out + now[`f${j}`]];
      // A foot that is given another place steps to it.
      const moved = L.was ? hypot(x - L.was[0], z - L.was[1]) / max(dt, 1e-3) : 0;
      L.was = [x, z];
      L.air += ((still ? 0 : min(0.16, moved * 0.05)) - L.air) * min(1, dt * 20);
      toe.set(x + now.across, max(0, now[`u${j}`]) + L.air, z + now.go);
      if (w > 0.002) {
        const [along, high] = stepAt(W.c + L.phase);
        const v = max(W.v, 1e-3);
        toe.x += ((W.x + W.om * z) / v) * along * G.stride * w;
        toe.z += ((W.z - W.om * x) / v) * along * G.stride * w;
        toe.y += high * G.lift * w;
      }
      const lift = clamp(toe.y / 0.9, 0, 1);
      toe.applyMatrix4(inv);
      if (now.curl > 0.001) toe.lerp(L.curl, now.curl);
      reach(L, toe, max(lift, now.curl));
    });
    return now;
  }

  return { STAND, G, pose, going, lay };
}

/**
 * A boss that goes on eight legs. `cfg`:
 *   { type, kit, rage, scale, dust,
 *     joints  [[key, joint, 'x' | 'y' | 'z', sign]] the joints its poses name besides the ones above
 *     stand   the pose it goes back to             leads { key: seconds } what starts earlier or later than the rest
 *     walk    { stride, lift, wide, bob, roll, twist, face, fast } how it goes: metres to a step, how high its feet come, how far
 *             its feet are from its middle, how it sways, and how far side-on it goes (radians)
 *     idle(T, t, i)      what it does while it waits, added to the way it stands
 *     moves   { attack: { rows, still, shape(T, s, i, m), body(p, s, i, m), stage(put, s, i) } }
 *     extra(p, i, m)     what no other body has: a wheel, flames; i.T is the pose, as it is
 *     fall    { rows, beats: [[seconds, (g, m, { sfx, bodyPoint }) => {}]] } from the moment it dies }
 * A body's parts: { body, rest (where it hangs), legs (legsOf), joint { id: group } }.
 */
export function manyBody(cfg) {
  const { kit, moves } = cfg;
  const SK = kit.skills;
  const L = layer(cfg);
  const { STAND, G } = L;

  function clock(m, i) {
    const { wind, hit, st, bt, enraged } = i;
    const atk = wind || hit || (st === 'recover' && SK[m.atk] ? m.atk : null);
    if (!atk) return [null, 0, 1];
    const s = SK[atk];
    return [atk, ...attackClock(worldBlow(m), blowTime(m), { state: wind ? 'wind' : hit ? 'hit' : 'rest', bt, wind: s.wind / (enraged ? cfg.rage : 1), strike: s.strike })];
  }

  function pose(p, i, m) {
    const { dt, t, ctx, hit } = i;
    const [atk, at, windS] = clock(m, i);
    const run = moves[atk];
    const T = run ? L.pose(run.rows, at, windS, SK[atk].wind) : { ...STAND };
    const running = !!hit && (SK[hit].lunge || 0) > 0;
    // Between blows it goes as it likes to: a crab, side-on.
    m.facing = (m.facing || 0) + (((!run ? G.face * clamp((m.stride?.w || 0) * 1.4 - 0.2, 0, 1) : 0)) - (m.facing || 0)) * min(1, dt * (run ? 9 : 4));
    const W = L.going(m, { dt, spd: ctx.spd }, T.spin + m.facing);
    // Through a blow that carries it its legs go by the blow's own clock, the same on every screen.
    if (running) W.c = at * G.fast;
    const w = run && !running ? 0 : W.w;
    if (w > 0.001) {
      T.up += (abs(cos(W.c)) - 0.5) * G.bob * w;
      T.roll += sin(W.c) * G.roll * w;
      T.turn += cos(W.c) * G.twist * w;
    }
    if (!run) {
      T.up += sin(t * 1.5) * 0.012;
      T.pitch += sin(t * 1.1 + 0.6) * 0.01;
      cfg.idle?.(T, t, i);
    }
    const info = { ...i, atk, at, windS, run, running, W, look: ctx.lookSm || 0 };
    run?.shape?.(T, at, info, m);
    const rate = run ? 14 + 60 * clamp((at + windS) / 0.16, 0, 1) : 9;
    info.T = L.lay(m, p, T, dt, { rate, W: run && !running ? null : W, still: !!run && (run.still || abs(at) < 0.12) });
    run?.body?.(p, at, info, m);
    cfg.extra?.(p, info, m);
    onStage(m, run?.stage ? (put) => run.stage(put, at, { ...info, m }) : null);
    return { rootY: T.sink, rootX: T.tip, spin: T.spin + m.facing };
  }

  function dead(m, dt, c, { safe, sfx, bodyPoint, fl }) {
    const p = m.model.parts;
    const g = m.game;
    const T = L.pose(cfg.fall.rows, c.u, 1, 1);
    m.obj.position.set(m.x, m.y, m.z);
    m.obj.rotation.set(0, m.yaw, 0);
    const laid = L.lay(m, p, T, dt, { rate: 22, still: true });
    onStage(m, null);
    m.model.root.rotation.set(T.tip, T.spin, 0);
    m.model.root.position.y = T.sink;
    cfg.extra?.(p, { dead: true, u: c.u, dt, t: c.u, T: laid, W: { c: 0, w: 0, v: 0 }, look: 0, at: null, atk: null }, m);
    m.model.mat.emissive.setRGB(0, 0, 0);
    cfg.fall.beats.forEach(([at, fn], k) => {
      const key = `manyFell${k}`;
      if (fl[key] || c.u < at) return;
      fl[key] = true;
      safe(() => fn(g, m, { sfx: (...a) => sfx(g, ...a), bodyPoint: (ahead, up, right = 0) => bodyPoint(m, ahead * cfg.scale, up * cfg.scale, right * cfg.scale) }));
    });
  }

  return { pose, dead, STAND };
}

/** The same thing on both sides, for a pose: pair({ sy: 0.4 }) is { sLy: 0.4, sRy: 0.4 }, so `sLy` is the left one's. */
export const pair = (o) => Object.fromEntries(Object.entries(o).flatMap(([k, v]) => [[`${k[0]}L${k.slice(1)}`, v], [`${k[0]}R${k.slice(1)}`, v]]));
export const left = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [`${k[0]}L${k.slice(1)}`, v]));
export const right = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [`${k[0]}R${k.slice(1)}`, v]));
/** Rows for `joints` for a pair of arms: [['s', 'arm', 'y'], …] with `y` and `z` counted outward on both sides. */
export const pairJoints = (rows) => rows.flatMap(([k, id, axis]) => [[`${k[0]}L${k.slice(1)}${axis}`, `${id}L`, axis, 1], [`${k[0]}R${k.slice(1)}${axis}`, `${id}R`, axis, axis === 'x' ? 1 : -1]]);
