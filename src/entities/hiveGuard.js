import { Euler, Matrix4, Quaternion, Vector3 } from 'three';
import { toonMaterial } from '../engine/materials.js';
import { clamp, lerp, ramp, smooth, soon, spring, under } from './beastMoves.js';
import { clock } from './elfRig.js';
import { dropHeld, placeOf, reachTo } from './fighterMoves.js';
import { APRON_AT, FEELER, FEELER_AT, HIVE_BONES, HIVE_U, JAW_AT, MID, SPEAR, TAIL, TAIL_AT, WING_AT, hiveGuardForm } from './hiveGuardForm.js';
import { buildMan, stance, swing } from './man.js';
import { monsterEvents } from './monsterDice.js';

/**
 * How a Hive Guard goes about it (its body is src/entities/hiveGuardForm.js). At its post it stands with the spear on its butt beside it,
 * its feelers never still and its tail going in and out as it breathes. For you it levels the spear in both hands and opens its wings. It
 * sweeps, or it goes in behind the point with its wings roaring, or it comes up off its heels and stabs down over its own shoulder, and
 * its tail stabs too, out of habit. Left alone it draws a feeler clean through its fist, fans the hall with its wings, smells whether it
 * has been relieved, and brings its tail round to feel for the sting it used to have. Struck down it lets go of the spear and tries to fly home.
 */
const { sin, cos, max, min, abs, PI } = Math;
const U = HIVE_U;

const CALM = stance({ lean: 0.02, twist: 0.06, turn: 0.02, crouch: 0.02, rx: -0.3, ry: 0, rz: 0.36, re: -1, rb: -PI / 2, ra: 0, rr: 0.3, lx: 0.06, ly: 0, lz: 0.24, le: -0.34, two: 0, x0: -0.03, z0: 0.04, x1: 0.03, z1: -0.02, hx: 0.04 });
const UP = stance({ lean: 0.3, twist: 0.5, turn: 0.34, crouch: 0.12, rx: 0.83, ry: 0.21, rz: 0.17, re: -1.74, rb: -0.35, ra: -0.64, rr: 0, lx: -0.8, lz: 0, le: -0.7, two: 1, x0: -0.08, z0: 0.34, x1: 0.1, z1: -0.28, hx: 0 }, CALM);

/* What it gets up to, by how far into it it is, 0 to 1. */
const within = (a, b, c, d) => (u) => ramp(a, b, u) * (1 - ramp(c, d, u));
/** It hooks a feeler down with its fist, and draws it through, twice; and that springs up again. */
const CLEAN = { hand: [0.1, 0.2], pulls: [[0.24, 0.42], [0.5, 0.68]], away: [0.72, 0.84] };
const atFeeler = (u) => ramp(...CLEAN.hand, u) * (1 - ramp(...CLEAN.away, u));
/** How far along the feeler its fist is, 0 to 1; and whether it has hold. */
const drawn = (u) => { for (const [a, b] of CLEAN.pulls) if (u < b + 0.04) return clamp((u - a) / (b - a), 0, 1); return 1; };
const has = (u) => CLEAN.pulls.some(([a, b]) => u > a - 0.03 && u < b);
/** It fans the hall. */
const fans = within(0.12, 0.22, 0.78, 0.9);
/** The watch is changed by the smell of it: it smells this way, and that way, and knocks twice, and nobody answers. */
const smells = within(0.1, 0.2, 0.58, 0.66);
const KNOCKS = [0.66, 0.74];
const knock = (u) => KNOCKS.reduce((k, a) => max(k, ramp(a - 0.05, a - 0.012, u) * (1 - ramp(a - 0.01, a, u) ** 2)), 0);
/** Its tail comes round its hip, and stabs at nothing; and it looks at the end of that, and feels of it. */
const curls = within(0.16, 0.28, 0.7, 0.78);
const rounds = within(0.1, 0.22, 0.78, 0.9);
const JABS = [0.3, 0.38, 0.46];
const jab = (u) => JABS.reduce((k, a) => max(k, ramp(a - 0.02, a, u) * (1 - ramp(a + 0.01, a + 0.05, u))), 0);
const looks = within(0.44, 0.54, 0.72, 0.8);

export const HIVE_KIND = {
  calm: CALM, up: UP, plain: ['side', 'lunge', 'overhead'],
  run: { lean: 0.5, crouch: 0.1 },
  habits: [
    ({ into: u }) => { const k = atFeeler(u); const n = drawn(u); return { hx: 0.04 + 0.36 * k - 0.1 * n * k, hz: 0.26 * k, hy: 0.24 * k, lean: 0.02 + 0.08 * k, twist: -0.06 * k }; },
    ({ into: u }) => { const k = fans(u); return { lean: 0.02 + 0.24 * k, crouch: 0.02 + 0.07 * k, z0: 0.04 + 0.12 * k, z1: -0.02 - 0.14 * k, hx: 0.04 + 0.12 * k, lx: 0.06 + 0.3 * k, lz: 0.24 + 0.2 * k }; },
    ({ into: u }) => { const k = smells(u); const n = knock(u); return { hx: 0.04 - 0.34 * k, hy: 0.7 * k * (ramp(0.22, 0.28, u) - 2 * ramp(0.38, 0.45, u)), lean: 0.02 - 0.08 * k, crouch: 0, rx: -0.3 - 0.26 * n, re: -1 - 0.22 * n }; },
    ({ into: u }) => { const [k, j, l] = [curls(u), jab(u), looks(u)]; return { lean: 0.02 + 0.08 * k + 0.1 * l, twist: 0.06 - 0.24 * k - 0.1 * j, crouch: 0.02 + 0.05 * k, x0: -0.03 - 0.04 * k, x1: 0.03 + 0.05 * k, hx: 0.04 + 0.1 * k + 0.26 * l, hy: -0.4 * k - 0.36 * l, hz: 0.1 * l }; },
  ],
  blows: {
    // Level, and round the whole width of the hall.
    side: [
      stance({ lean: 0.2, twist: 1.2, turn: 0.56, crouch: 0.2, rx: 0.43, ry: -0.36, rz: 1.09, re: -1.96, rb: 0.32, ra: 0.16, rr: 0, z0: 0.3, z1: -0.26, hx: 0 }, UP),
      stance({ lean: 0.34, twist: -0.76, turn: -0.44, crouch: 0.18, rx: 0.55, ry: 0.25, rz: 0.06, re: -2.11, rb: 0.01, ra: -0.44, rr: 0, z0: 0.02, z1: 0.26, hx: 0 }, UP), { swing: 0.2, late: 0.07, past: 0.14, hold: 0.26, back: 0.5 },
    ],
    // Back on its heels, and in behind the point.
    lunge: [
      stance({ lean: 0.1, twist: 0.6, turn: 0.5, crouch: 0.24, fwd: -0.3, rx: 1.2, ry: -0.04, rz: 1.65, re: -2.01, rb: -0.03, ra: -0.36, two: 1, z0: 0.3, z1: -0.34, hx: 0 }, UP),
      stance({ lean: 0.62, tip: 0.12, twist: 0.1, turn: 0.2, crouch: 0.08, fwd: 0.38, rx: -0.2, ry: -0.42, rz: -0.14, re: -2.15, rb: 0.02, ra: 0.19, two: 1, z0: 0.5, z1: -0.5, hx: -0.1 }, UP), { swing: 0.13, late: 0.02, past: 0.05, hold: 0.32, back: 0.55 },
    ],
    // Up off its heels, and down over its own shoulder.
    overhead: [
      stance({ lean: -0.2, tip: -0.1, twist: 0.4, turn: 0.2, crouch: -0.03, rx: -1.54, ry: -0.67, rz: 1.3, re: -1.06, rb: -0.23, ra: -0.75, two: 0, lx: -1.1, ly: 0, lz: 0.3, le: -0.4, z0: 0.24, z1: -0.24, hx: 0.1 }, UP),
      stance({ lean: 0.66, tip: 0.2, twist: -0.24, turn: -0.12, crouch: 0.12, fwd: 0.08, rx: -1.15, ry: -0.11, rz: 1.7, re: -2.25, rb: -0.43, ra: -1.17, two: 0, lx: 0.5, lz: 0.6, le: -0.7, z0: 0.46, z1: -0.34, hx: -0.1 }, UP), { swing: 0.17, late: 0, past: 0.04, hold: 0.34, back: 0.56 },
    ],
  },
  stagger: stance({ lean: -0.24, twist: -0.2, turn: -0.1, crouch: 0.12, rx: -0.3, ry: 0, rz: 0.6, re: -1, rb: -1.1, ra: 0.3, rr: 0.5, two: 0, lx: -0.6, lz: 0.9, le: -0.9, z0: 0.18, z1: -0.34, hx: -0.2, hy: 0.4, hz: 0.2 }, CALM),
  beat: { breaths: 1.1, every: 5.6, slouch: 0 },
  each(m, dt, C, s, wind, blow) {
    const does = { s, wind, blow, coil: s == null ? 0 : s < 0 ? smooth(ramp(-wind, -wind * 0.4, s)) : 1 - ramp(0, 0.4, s), hit: s == null ? 0 : ramp(-0.14, 0, s) * (1 - ramp(0.24, 0.6, s)) };
    const B = (m.hive ||= { post: 1, open: 0, beat: 0 });
    B.post = lerp(B.post, s == null && /^(idle|wander)$/.test(m.state || 'idle') ? 1 : 0, soon(dt, 7));
    if (B.post > 0.002) grounded(m, smooth(B.post), 0.05 * habitOf(m, 2) * knock(C.into));
    feels(m, dt, C, does);
    flies(m, dt, C, does);
    tails(m, dt, C, does);
    folds(m, C, does);
    const p = m.model.parts;
    const hurry = C.pace * C.run;
    swing(m, 'apron', p.apron, dt, { x: clamp(-p.hip.rotation.x - 0.3 * hurry + 0.1 * C.pace * abs(sin(C.a)), -0.7, 0.3), z: -p.hip.rotation.z + 0.06 * sin(C.a) * C.pace, stiff: 90, damp: 8 });
    for (const [k, i] of [['L', 0], ['R', 1]]) p[`tas${k}`].rotation.x = 0.5 * clamp(p[`leg${k}`].rotation.x, -1.1, 0.5) * (i ? 1 : 1);
    m.model.fighter.weapon.sunk = blow === 'overhead' && s != null ? 0.03 * ramp(-0.04, 0, s) * (1 - ramp(0.4, 0.7, s)) : 0;
    sheds(m, C, does);
    glows(m.model.fire, 0.9 + 0.08 * sin(clock(m) * 2.1) + 0.3 * does.coil);
  },
  fall: { knees: 0, down: 1.42, gone: 3.2, drop: null },
  fallen: (m, dt, u) => homes(m, dt, u, { side: m.deadSide || 1 }),
};
/** How far it has gone over to the habit `n`, 0 to 1. */
const habitOf = (m, n) => (m.fighting?.one && m.fighting.one === HIVE_KIND.habits[n] ? min(1, m.fighting.habit || 0) : 0);

const _a = new Vector3();
const _v = new Vector3();
const _m = new Matrix4();
const _n = new Matrix4();
const _q = new Quaternion();
const _r = new Quaternion();
const _e = new Euler();
const at = (o, x, y, z) => o.set(x * U, y * U, z * U);
const glows = (mat, k) => mat.color.setRGB(k, k, k);

/** Stands the spear straight up on its butt under its fist, `k` of the way there, `high` off the floor. */
function grounded(m, k, high = 0) {
  const { hand } = m.model.parts;
  const { weapon } = m.model.fighter;
  placeOf(hand.parent, m.model.root, _m);
  const e = _m.elements;
  const [a, b, c, d] = [e[1], e[5], e[9], e[13]];
  _q.setFromRotationMatrix(_m.extractRotation(_m)).invert().multiply(_r.setFromEuler(_e.set(0, 0.4, 0)));
  hand.quaternion.slerp(_q, k);
  // It slides through its fist until its butt is on the floor.
  hand.position.copy(weapon.at);
  hand.updateMatrix();
  // Its own steps set the whole of it lower yet, after this.
  const floor = (m.model.walk?.drop || 0) / (m.baseScale || 1);
  let low = Infinity;
  for (const v of weapon.tips) { _v.copy(v).applyMatrix4(hand.matrix); low = min(low, a * _v.x + b * _v.y + c * _v.z + d); }
  hand.position.addScaledVector(_v.set(a, b, c), max((floor + 0.012 + high - low) * k, floor + 0.006 - low) / _v.lengthSq());
}

/* ------------------------------------------------------------ its feelers and its jaws ------------------------------------------------------------ */

/** How a feeler lies: its first joint forward and out, and how it bends from there, and there. */
const FEEL = { calm: [0.3, 0.62, 0.62, 0.7], up: [0.6, 0.5, 0.34, 0.3], back: [-0.5, 0.7, -0.3, -0.3], smell: [0.5, 0.3, 0.16, 0.1] };
/** They are never still, and one of them never does what the other does. */
function feels(m, dt, C, { s, coil }) {
  const p = m.model.parts;
  const t = clock(m);
  const u = C.into ?? 0;
  const B = (m.feeling ||= {});
  const fight = 1 - m.hive.post;
  const smell = habitOf(m, 2) * smells(u);
  const back = clamp(C.pace * C.run * 0.8 + coil * (s != null ? 0.8 : 0) + (C.hk || 0), 0, 1);
  const cleans = habitOf(m, 0) * atFeeler(u);
  for (const [k, side, o] of [['L', -1, 0], ['R', 1, 2.7]]) {
    const [F, W, T] = [p[`feel${k}`], p[`whip${k}`], p[`tip${k}`]];
    const a = FEEL.calm.map((v, i) => lerp(lerp(lerp(v, FEEL.up[i], fight), FEEL.back[i], back), FEEL.smell[i], smell));
    // A slow search, a tap now and then, and a quiver when there is something in the air.
    const slow = sin(t * 1.7 + o) * 0.6 + sin(t * 2.9 + o * 1.7) * 0.4;
    const taps = max(0, sin(t * 0.83 + o * 1.3)) ** 6 * sin(t * 13 + o);
    const quiver = smell * 0.12 * sin(t * 41 + o * 3);
    const mine = k === 'L' ? cleans : 0;
    let [x, z, x1, x2] = [a[0] + 0.2 * slow + 0.1 * taps, a[1] + 0.14 * sin(t * 1.3 + o * 2.1), a[2] + 0.24 * sin(t * 2.3 + o * 1.9) + 0.18 * taps + quiver, a[3] + 0.26 * sin(t * 2.9 + o * 0.7) + quiver];
    if (mine > 0.002) {
      // Its fist has it, and it is drawn down after that; when that lets go it springs up.
      const n = has(u) ? 1 : 0;
      const d = drawn(u);
      x = lerp(x, n ? 1.35 + 0.16 * d : 0.7, mine);
      z = lerp(z, n ? 0.1 : 0.4, mine);
      x1 = lerp(x1, n ? 1.1 - 0.5 * d : 0.4, mine);
      x2 = lerp(x2, n ? 0.9 - 0.9 * d : 0.2, mine);
    }
    const S = (B[k] ||= [x, z, x1, x2].map((v) => ({ x: v, v: 0 })));
    [x, z, x1, x2] = [x, z, x1, x2].map((v, i) => spring(S[i], v, [220, 200, 160, 120][i], [17, 17, 9, 7][i], dt));
    F.rotation.set(x, 0, -side * z);
    W.rotation.set(x1, 0, -side * 0.1);
    T.rotation.set(x2, 0, 0);
  }
  /* Its jaws: open for you, shut in what it does, and a click of them to itself. */
  const click = max(0, sin(t * 0.61 + 1)) ** 20 * max(0, sin(t * 23));
  const open = clamp(0.1 + 0.16 * fight + 0.5 * coil + 0.3 * click + 0.5 * (C.hk || 0), 0, 0.8);
  B.jaw = lerp(B.jaw ?? open, s != null && s > -0.05 && s < 0.2 ? 0 : open, soon(dt, 24));
  p.mandL.rotation.y = -B.jaw;
  p.mandR.rotation.y = B.jaw;
  if (!(cleans > 0.002)) return;
  // Its fist goes down the feeler from its elbow to its end.
  placeOf(has(u) ? p.tipL : p.whipL, p.body, _m);
  reachTo(m.model, at(_a, 0, FEELER[2] * (has(u) ? 0.5 * drawn(u) : 0.4), 0).applyMatrix4(_m), smooth(clamp(cleans, 0, 1)), 0.5, 1.4 * U);
}

/* ------------------------------------------------------------ its wings ------------------------------------------------------------ */

/** The two wings on one side of it, `open` 0 to 1 from down its back to straight out, `flap` -1 to 1 of a beat `wide`. */
function spreads(p, k, open, flap, wide, low = 0) {
  const side = k === 'L' ? -1 : 1;
  const o = smooth(clamp(open, 0, 1));
  const [W, H] = [p[`wing${k}`], p[`hind${k}`]];
  W.rotation.set(0.1 + 0.1 * o, side * (0.1 + 0.36 * o - flap * wide), side * (0.05 + (1.72 - low) * o + 0.14 * flap * wide), 'YZX');
  H.rotation.set(0.16 + 0.04 * o, side * (0.04 + 0.34 * o - flap * wide * 0.9), side * (1.18 - low) * o + side * 0.1 * flap * wide, 'YZX');
  W.scale.set(lerp(0.62, 1, o), 1, 1);
  H.scale.set(lerp(0.6, 1, o), 1, 1);
}
/** The beat of them, for whoever watches: [where in it they are, how wide]. */
const BEAT = 62;
function flies(m, dt, C, { s, coil, hit, blow }) {
  const t = clock(m);
  const u = C.into ?? 0;
  const B = m.hive;
  const fight = 1 - B.post;
  const hurry = C.pace * smooth(clamp(C.run * 1.6, 0, 1));
  const fan = habitOf(m, 1) * fans(u);
  // It shakes them out and lays them down again, every so often.
  const settle = max(0, sin(t * 0.37 + 2)) ** 40;
  const open = max(0.34 * fight, 0.8 * hurry, fan, coil, hit, 0.9 * smooth(clamp(C.hk || 0, 0, 1)), 0.16 * settle);
  const goes = max(hurry, fan * 0.8, coil * (blow === 'side' ? 0.5 : 1), hit * 0.6, 0.5 * (C.hk || 0));
  B.open += (open - B.open) * soon(dt, 13);
  B.beat += (goes - B.beat) * soon(dt, 12);
  for (const k of ['L', 'R']) spreads(m.model.parts, k, B.open, sin(t * BEAT), 0.5 * B.beat + 0.1 * settle, 0.3 * fan);
}

/* ------------------------------------------------------------ its tail, and its other hands ------------------------------------------------------------ */

function tails(m, dt, C, { s, coil, hit, blow }) {
  const p = m.model.parts;
  const t = clock(m);
  const u = C.into ?? 0;
  const B = m.hive;
  const fight = 1 - B.post;
  const lean = p.hip.rotation.x;
  const hurry = C.pace * C.run;
  const curl = habitOf(m, 3) * curls(u);
  const j = habitOf(m, 3) * jab(u);
  const stab = blow === 'overhead' ? hit : 0;
  // How far it is held up behind, and how much it is bent under.
  const up = 0.62 + 0.16 * fight + 0.3 * hurry + 0.34 * coil + 0.5 * (blow === 'lunge' ? hit : 0) + 0.3 * habitOf(m, 1) * fans(u) - 0.12 * curl - 0.2 * stab + 0.04 * sin(t * 0.9);
  const bent = -0.16 - 0.1 * fight + 0.1 * hurry - 0.5 * curl - 0.2 * j - 0.34 * stab + 0.05 * sin(t * 1.1 + 1);
  const T = (B.tail ||= { up: { x: up, v: 0 }, bent: { x: bent, v: 0 }, side: { x: 0, v: 0 } });
  const x = spring(T.up, up - lean, 130, 13, dt);
  const b = spring(T.bent, bent, 150, 12, dt);
  const z = spring(T.side, 0.12 * sin(C.a) * C.pace - (m.yawRate || 0) * 0.12 + 0.05 * sin(t * 0.7) - 1.2 * habitOf(m, 3) * rounds(u) - p.hip.rotation.z, 80, 11, dt);
  p.tail1.rotation.set(x, 0, z);
  p.tail2.rotation.set(b, 0, z * lerp(0.5, 0.2, curl));
  p.tail3.rotation.set(b * 1.3, 0, z * lerp(0.6, 0.1, curl));
  // Its fist finds what is tied round the end of it.
  const feel = habitOf(m, 3) * looks(u);
  if (feel > 0.002) {
    placeOf(p.body, m.model.root, _n).invert().multiply(placeOf(p.tail3, m.model.root, _m));
    reachTo(m.model, at(_a, 0, -6.6 + 0.8 * sin(t * 7), 0).applyMatrix4(_n).add(at(_v, -1, 3, 0.6)), smooth(clamp(feel, 0, 1)), 1.1, 1.4 * U);
  }
  // In and out, as a wasp breathes: a few quick ones, and a rest.
  const quick = 5 + 5 * max(C.tired || 0, coil, fight * 0.4);
  B.puff = (B.puff || 0) + dt * quick;
  const pump = 0.5 + 0.5 * sin(B.puff);
  const deep = 0.4 + 0.6 * smooth(0.5 + 0.5 * sin(B.puff * 0.13));
  p.tail2.position.y = (-TAIL[0] + 1.1 * pump * deep) * U;
  p.tail3.position.y = (-TAIL[1] + 1 * pump * deep) * U;
}

/** The pair it has no work for lies folded over its belly, and opens and shuts its hooks; they reach for you when it does. */
function folds(m, C, { coil, hit }) {
  const p = m.model.parts;
  const t = clock(m);
  const wash = max(0, sin(t * 0.43)) ** 8;
  for (const [k, side, o] of [['L', -1, 0], ['R', 1, 1.9]]) {
    const slow = sin(t * 1.4 + o);
    const rub = wash * sin(t * 11 + (side > 0 ? PI : 0));
    const out = max(0.7 * coil, hit, 0.6 * (C.hk || 0));
    p[`mid${k}`].rotation.set(lerp(-0.5 + 0.06 * slow + 0.12 * rub, -1.1, out), 0, side * lerp(0.62 + 0.05 * slow, 0.9, out), 'ZXY');
    p[`midFore${k}`].rotation.set(lerp(-1.5 + 0.08 * slow, -0.6, out) + 0.1 * rub, 0, -side * lerp(1.0 + 0.08 * sin(t * 2.2 + o), 0.3, out), 'ZXY');
  }
}

/* ------------------------------------------------------------ what comes off it ------------------------------------------------------------ */

const DROPS = [0xe6ffc0, 0x9cf850, 0x4cc030];
const DUST = [0x8a8078, 0xa89c90, 0x6a625c];
function sheds(m, C, { s, wind, blow, coil }) {
  const g = m.game;
  if (!g?.fx?.emit) return;
  const p = m.model.parts;
  const u = C.into ?? 0;
  const drop = (R, v = 0.3) => { p.hand.localToWorld(at(_v, 0, lerp(SPEAR.head + 4, SPEAR.point - 2, R()), 0)); g.fx.emit(_v.x, _v.y, _v.z, (R() - 0.5) * v, -0.1, (R() - 0.5) * v, DROPS[(R() * 3) | 0], 0.05 + R() * 0.05, 0.8, 7); };
  // It has never stopped running; and it runs faster when it means it.
  for (const { R } of monsterEvents(m, 'drips', 0.9, true)) drop(R);
  for (const { R } of monsterEvents(m, 'runs', 26, coil > 0.5 && s < 0)) drop(R, 1);
  // The floor blows clear under its wings.
  const blows = habitOf(m, 1) * fans(u) > 0.5 || (s != null && s < 0 && coil > 0.6 && blow !== 'side');
  for (const { R } of monsterEvents(m, 'blows', 26, blows)) {
    const a = m.yaw + PI + (R() - 0.5) * 2.4;
    const r = 0.8 + R() * 1.2;
    g.fx.emit(m.x + sin(a) * r, m.y + 0.08, m.z + cos(a) * r, sin(a) * 2.6, 0.3 + R() * 0.5, cos(a) * 2.6, DUST[(R() * 3) | 0], 0.06 + R() * 0.07, 0.7, 1.2);
  }
  const knocked = habitOf(m, 2) > 0.6 ? KNOCKS.filter((a) => u > a).length : 0;
  if (knocked > (m.knocked || 0)) { p.hand.localToWorld(at(_v, 0, SPEAR.butt, 0)); g.fx.dust?.(_v.x, m.y, _v.z, 7, 1.4, DUST[1]); }
  m.knocked = knocked;
  if (s == null) { m.stuck = null; return; }
  if (s < 0.02 || s > 0.3 || m.stuck === m.stateN) return;
  m.stuck = m.stateN;
  p.hand.localToWorld(at(_v, 0, SPEAR.point, 0));
  if (blow === 'overhead') { g.fx.dust?.(_v.x, m.y, _v.z, 12, 2.4, DUST[1]); g.fx.burst?.(_v.x, m.y + 0.15, _v.z, DROPS, 16, 3.6, 0.08, 0.5); } else if (blow === 'lunge') g.fx.burst?.(_v.x, _v.y, _v.z, DROPS, 12, 3, 0.08, 0.4);
}

/* ------------------------------------------------------------ home ------------------------------------------------------------ */

/** By seconds since: it opens its hand; it is up; one side of it gives out; it is down; its legs come in; its tail stabs, and stabs; its eyes go out. */
const END = { lets: 0.12, up: [0.16, 0.74], fails: [0.56, 0.7], falls: 0.76, folds: [1.5, 2.2], jabs: [1.62, 1.94, 2.38], still: 2.5, out: [2.3, 2.8] };
const HIGH = 13;
/** How fast it comes down, in units, at the size it is in the game. */
const PULL = 140;
/** Each of its joints as it hangs from its wings, and as it lies curled on its side: [x, y, z]; out to its own side is always up in z. */
const HANGS = { body: [0.12, 0, 0], head: [-0.4, 0, 0], leg: [-0.45, 0, 0.16], knee: [0.8, 0, 0], foot: [0.5, 0, 0], arm: [-0.7, 0, 0.8], elbow: [-0.6, 0, 0], hand: [0, 0, 0] };
const LIES = { body: [0.62, 0, 0], head: [0.42, 0, 0], leg: [-1.5, 0, 0.08], knee: [1.95, 0, 0], foot: [0.7, 0, 0], arm: [-0.95, 0.5, 0.04], elbow: [-1.9, 0, 0], hand: [0.2, 0, 0] };
/** What it comes down on: [part, x, y, z, how thick], in units. */
const LANDS = [
  ...['L', 'R'].flatMap((k) => { const s = k === 'L' ? -1 : 1; return [[`cap${k}`, s * 1.6, 0, 0, 5.2], [`elbow${k}`, 0, 0, 0, 3.4], [`hand${k}`, 0, 0, 0, 2.2], [`leg${k}`, s * 0.4, -4, 0, 3.8], [`knee${k}`, 0, 0.4, 0.6, 3.6], [`knee${k}`, 0, -6, 0, 2.8], [`foot${k}`, 0, -1.4, 0, 2], [`foot${k}`, 0, -1.4, 6.6, 2]]; }),
  ['head', 5.8, 6, 0.6, 2.4], ['head', -5.8, 6, 0.6, 2.4], ['head', 0, 9, 0, 2.8], ['body', 0, 9, -4, 3.8], ['hip', 5, -1.6, 0, 3], ['hip', -5, -1.6, 0, 3], ['tail1', 0, -7, 0, 5.6], ['tail2', 0, -4, 0, 5.4], ['tail3', 0, -3, 0, 4.4], ['tail3', 0, -8, 0, 2.5],
];
const _j = new Quaternion();
/** It has been relieved. It lets go of the spear and starts for home; one side of its wings gets it a little way round, and no further. */
function homes(m, dt, u, { side }) {
  const { root, parts: p, fighter: F, walk: W, fire } = m.model;
  const { base } = F;
  const g = m.game;
  const t = clock(m);
  const mine = { body: p.body, head: p.head };
  for (const [k, i] of [['L', 0], ['R', 1]]) Object.assign(mine, { [`leg${k}`]: W.legs[i].hip, [`knee${k}`]: W.legs[i].knee, [`foot${k}`]: W.legs[i].foot, [`arm${k}`]: p[`arm${k}`], [`elbow${k}`]: p[`elbow${k}`], [`hand${k}`]: p[`hand${k}`] });
  const D = (m.homing ||= {
    from: Object.fromEntries(Object.entries({ ...mine, base }).map(([k, o]) => [k, o.quaternion.clone()])), at: base.position.clone(), tail: [p.tail1.rotation.x, p.tail2.rotation.x], open: m.hive?.open ?? 0, mid: [p.midL.rotation.clone(), p.midR.rotation.clone(), p.midForeL.rotation.clone(), p.midForeR.rotation.clone()],
    balls: LANDS.map(([o, x, y, z, w]) => [p[o] || mine[o], x * U, y * U, z * U, w * U]),
  });
  const once = (key, when) => u >= when && !D[key] && (D[key] = true);
  const rises = ramp(...END.up, u);
  const fails = ramp(...END.fails, u);
  const tips = smooth(clamp((u - END.fails[0]) / 0.62, 0, 1));
  const folds = smooth(ramp(...END.folds, u));
  const kicks = (1 - folds) * ramp(0.1, 0.4, u);
  /* Its joints. */
  for (const [k, o] of Object.entries(mine)) {
    const key = k.replace(/[LR]$/, '');
    const s = k === key ? 0 : k.endsWith('L') ? -1 : 1;
    const pose = ([x, y, z]) => _j.setFromEuler(_e.set(x + (key === 'leg' ? 0.3 * kicks * sin(t * 13 + s * 1.5) : key === 'arm' ? 0.2 * kicks * sin(t * 11 - s) : 0), y * s, z * s));
    o.quaternion.copy(D.from[k]).slerp(pose(HANGS[key]), smooth(ramp(0.04, 0.4, u))).slerp(pose(LIES[key]), folds * (key === 'leg' || key === 'knee' ? 1 : 0.96) + 0.4 * tips * (1 - folds));
  }
  p.body.scale.set(1, 1, 1);
  root.position.set(0, 0, 0);
  root.rotation.set(0, 0, 0);
  // It goes round and round the side that has failed it.
  const round = -side * (0.3 * ramp(0.3, 0.7, u) + (PI * 1.5 - 0.3) * clamp((u - END.fails[0]) / (1.42 - END.fails[0]), 0, 1) ** 1.2);
  _q.setFromEuler(_e.set(-0.16 * rises * (1 - tips) + 0.06 * sin(t * 9) * rises * (1 - tips), round, -side * (PI / 2 - 0.06) * tips - side * 0.2 * rises * (1 - tips), 'YXZ'));
  base.quaternion.copy(D.from.base).slerp(_q, ramp(0, 0.3, u));
  _e.set(0, 0, 0, 'XYZ');

  /* Its tail: under it, and out. */
  const jabs = END.jabs.reduce((k, a, i) => max(k, ramp(a - 0.05, a, u) * (1 - ramp(a + 0.04, a + 0.2, u)) * (1 - 0.26 * i)), 0);
  const curl = lerp(0.35, 1.05, folds);
  p.tail1.rotation.set(lerp(D.tail[0], -curl - 0.34 * jabs, ramp(0.1, 0.5, u)), 0, 0);
  const bend = lerp(D.tail[1], -0.3 - 0.24 * folds - 0.42 * jabs, ramp(0.1, 0.5, u));
  p.tail2.rotation.set(bend, 0, 0);
  p.tail3.rotation.set(bend * 1.2, 0, 0);
  for (const [i, k] of ['midL', 'midR', 'midForeL', 'midForeR'].entries()) {
    const s = i % 2 ? 1 : -1;
    const a = i < 2 ? [-0.7, 0, s * 0.3] : [-2.1, 0, -s * 0.5];
    const o = p[k].rotation;
    for (const [n, q] of [['x', 0], ['z', 2]]) o[n] = lerp(D.mid[i][n], a[q] + 0.16 * kicks * sin(t * 15 + i * 2), ramp(0.1, 0.6, u));
  }

  /* How high it is: up on its wings, and then as a thing falls, as far as the floor. */
  const fell = max(0, u - END.falls);
  base.position.set(D.at.x - 8 * U * rises, 0, D.at.z - 5 * U * rises);
  base.position.y = 60 * U;
  const rest = 60 * U - (9 - under(m.obj, D.balls, 9)) + 0.012;
  const flown = lerp(D.at.y, F.at.y, ramp(0, 0.3, u)) + (HIGH * rises + 1.2 * rises * sin(t * 21) * (1 - fails) - 0.5 * PULL * fell * fell) * U;
  if (flown < rest && u > END.falls) D.down ??= u;
  const hit = D.down == null ? 9 : u - D.down;
  base.position.y = max(rest, flown) + (hit < 0.2 ? 0.07 * sin((hit / 0.2) * PI) : 0);

  /* Its wings: the one side goes on when the other does not; and goes again by itself on the floor, less each time. */
  const buzz = D.down == null ? rises : max(ramp(1.74, 1.78, u) * (1 - ramp(1.9, 1.94, u)), 0.6 * ramp(2.1, 2.13, u) * (1 - ramp(2.2, 2.24, u)));
  const bad = side > 0 ? 'R' : 'L';
  const good = side > 0 ? 'L' : 'R';
  const out = lerp(D.open, 1, ramp(0.1, 0.24, u));
  const lain = ramp(D.down ?? 9, (D.down ?? 9) + 0.2, u);
  spreads(p, bad, lerp(out, 0.02, max(fails * 0.6, ramp(0.9, 1.16, u))), sin(t * BEAT), 0.5 * rises * (1 - fails));
  spreads(p, good, lerp(out, 0.42, lain), sin(t * BEAT + 1), 0.55 * buzz);

  /* Its feelers are the last of it to lie still. */
  const alive = 1 - ramp(END.still - 0.5, END.still + 0.2, u);
  for (const [k, s] of [['L', -1], ['R', 1]]) {
    p[`feel${k}`].rotation.set(lerp(0.2, 0.9, folds) + 0.2 * alive * sin(t * 7 + s), 0, -s * 0.5);
    p[`whip${k}`].rotation.set(lerp(-0.2, 0.8, folds) + 0.3 * alive * sin(t * 9 + s * 2), 0, 0);
    p[`tip${k}`].rotation.set(lerp(-0.2, 0.9, folds) + 0.3 * alive * sin(t * 11 + s), 0, 0);
    p[`mand${k}`].rotation.y = s * lerp(0.6, 0.16, folds);
  }
  glows(fire, max(0.03, (0.9 + 0.2 * rises * (1 - fails)) * (1 - ramp(...END.out, u))));
  dropHeld(m, p.hand, dt, u, { from: END.lets, to: [1.12, 0.1], turn: 0.24, long: 0.5 });

  if (!g?.fx?.emit) return;
  if (once('thud', D.down ?? 9)) { p.body.getWorldPosition(_v); g.fx.dust?.(_v.x, m.y, _v.z, 16, 2.6, DUST[1]); }
  for (const { R } of monsterEvents(m, 'blown', 34, u > 0.2 && u < END.falls)) { const a = R() * PI * 2; g.fx.emit(m.x + sin(a) * 0.6, m.y + 0.08, m.z + cos(a) * 0.6, sin(a) * 2.8, 0.3 + R() * 0.5, cos(a) * 2.8, DUST[(R() * 3) | 0], 0.06 + R() * 0.07, 0.7, 1.2); }
  // What there was in the end of its tail.
  for (const { R } of monsterEvents(m, 'spends', 40, jabs > 0.6)) { p.tail3.localToWorld(at(_v, 0, -9, 0)); g.fx.emit(_v.x, _v.y, _v.z, (R() - 0.5) * 1.2, 0.6 + R(), (R() - 0.5) * 1.2, DROPS[(R() * 3) | 0], 0.05 + R() * 0.05, 0.6, 7); }
}

const WINGS = toonMaterial({ vertexColors: true, transparent: true, opacity: 0.62, depthWrite: false });
const LOOK = {
  unit: U, bones: HIVE_BONES, burns: true, fists: true, kind: HIVE_KIND, held: 'spear',
  weapon: { grip: 0.42, span: [0.2, 0.62], out: 0.5 }, gait: { stride: 0.98, lift: 0.16 },
  extra(p, hang) {
    for (const [s, k] of [[-1, 'L'], [1, 'R']]) {
      const mine = ([x, y, z]) => [x * s, y, z];
      p[`cap${k}`] = hang(p.body, mine(HIVE_BONES.shoulder), `pauldron${k}`);
      p[`tas${k}`] = hang(p.hip, mine([4.4, -0.2, 0]), `tasset${k}`);
      p[`mid${k}`] = hang(p.body, mine(MID.at), `midArm${k}`);
      p[`midFore${k}`] = hang(p[`mid${k}`], [0, -MID.arm, 0], `midFore${k}`);
      p[`mand${k}`] = hang(p.head, mine(JAW_AT), `mandible${k}`);
      p[`feel${k}`] = hang(p.head, mine(FEELER_AT), `scape${k}`);
      p[`whip${k}`] = hang(p[`feel${k}`], [0, FEELER[0], 0], `whip${k}`);
      p[`tip${k}`] = hang(p[`whip${k}`], [0, FEELER[1], 0], `tip${k}`);
      p[`hind${k}`] = hang(p.body, mine([WING_AT[0] + 0.3, WING_AT[1] - 2.4, WING_AT[2] + 0.5]), `hind${k}`);
      p[`wing${k}`] = hang(p.body, mine(WING_AT), `wing${k}`);
      for (const w of [p[`hind${k}`], p[`wing${k}`]]) w.children.forEach((o) => { if (o.isMesh) o.material = WINGS; });
    }
    p.apron = hang(p.hip, APRON_AT, 'apron');
    p.tail1 = hang(p.hip, TAIL_AT, 'tail1');
    p.tail2 = hang(p.tail1, [0, -TAIL[0], 0], 'tail2');
    p.tail3 = hang(p.tail2, [0, -TAIL[1], 0], 'tail3');
  },
};
export function buildHiveGuard() {
  const model = buildMan(hiveGuardForm(), LOOK);
  model.fire.toneMapped = false;
  // For a picture of it as it is built: at its post.
  const still = { model, obj: model.root, t: 0, phase: 0, state: 'idle', baseScale: 1, avx: 0, avz: 0, yaw: 0 };
  const C = { into: 0, pace: 0, run: 0, a: 0, hk: 0 };
  const rests = { s: null, wind: 0.55, blow: null, coil: 0, hit: 0 };
  still.hive = { post: 1, open: 0, beat: 0 };
  grounded(still, 1);
  for (let i = 0; i < 12; i++) { feels(still, 0.1, C, rests); flies(still, 0.1, C, rests); tails(still, 0.1, C, rests); }
  folds(still, C, rests);
  return model;
}
