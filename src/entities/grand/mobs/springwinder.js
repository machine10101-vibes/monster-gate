import { Matrix4, Quaternion, Vector3 } from 'three';
import { worldSeconds } from '../../../world/worldClock.js';
import { clamp, lerp, ramp, smooth, soon, spring } from '../../beastMoves.js';
import { fallApart } from '../../boneFall.js';
import { clock } from '../../elfRig.js';
import { dropHeld, placeOf, reachTo } from '../../fighterMoves.js';
import { grounded } from '../../grounded.js';
import { buildMan, stance, swing } from '../../man.js';
import { many, nothing } from '../../manyLegs.js';
import { monsterEvents } from '../../monsterDice.js';
import { tone } from '../looks.js';
import { APRON_AT, BEARD_AT, DRUM, FIRE, GAUGE, HINGE, KEY, PIN, STACK, STACK_AT, TONGUE, WIND_BONES, WIND_U, winderForm } from '../winderForm.js';

/**
 * How the Winder goes about it (its body is src/entities/grand/winderForm.js). It goes by its mainspring, and that is wound by the tooth and let
 * go all at once; the needle on its breast has how hard it is wound, and its chimney has it too.
 *
 * It leans on its key, which stands on the floor. For you its alarm goes off, and it has the key in both hands. It hoists it, holds it, and
 * brings it down; or takes it round from as far behind it as its back will turn; or its fire door bangs open, and what is in there comes
 * out at you. Left alone it winds itself, puts coal on, nods off until its own alarm wakes it, and has an ear to its key for how the wheels go. Struck
 * down it sits, as a toy does, and the spring goes out of it.
 */
const { abs, exp, floor, hypot, max, min, PI, sin } = Math;
const TAU = PI * 2;
const U = WIND_U;
const fract = (v) => v - floor(v);
const within = (a, b, c, d) => (u) => ramp(a, b, u) * (1 - ramp(c, d, u));
/** `u` from 0 to 1 by `n` clicks: over quickly, and then it waits for the next. */
const geared = (u, n) => { const k = clamp(u, 0, 1) * n; return (floor(k) + smooth(min(1, (k - floor(k)) / 0.5))) / n; };

const CALM = stance({ lean: 0.36, twist: 0.04, turn: 0, crouch: 0.04, fwd: -0.05, rx: 0.08, ry: 0.17, rz: 0.76, re: -1.98, rb: -1.7, ra: 0.05, rr: 0.5, lx: -0.16, ly: 0, lz: 0.42, le: -0.5, x0: -0.04, z0: 0.04, x1: 0.04, z1: -0.04, hx: -0.06 });
const UP = stance({ lean: 0.42, twist: 0.1, turn: 0.12, crouch: 0.1, fwd: -0.04, rx: -0.62, ry: 0.13, rz: -0.57, re: -1.55, rb: -1.25, ra: 0.63, rr: 0, two: 1, lw: 0, x0: -0.08, z0: 0.24, x1: 0.1, z1: -0.24, hx: -0.1 }, CALM);

/** Its key before it, to have an ear to. */
const LISTENS = { lean: 0.46, twist: 0.1, rx: -0.2, ry: -1.16, rz: 1.18, re: -1.25, rb: -1.43, ra: -0.24 };

/* ------------------------------ what it gets up to, by how far into it it is, 0 to 1 ------------------------------ */

/** The foot of the key goes over the pin in its breast, and it is turned: a quarter at a time, and a fresh hold. */
const TURNS = [[0.32, 0.38], [0.42, 0.48], [0.52, 0.58], [0.61, 0.67]];
const setTo = within(0.12, 0.26, 0.74, 0.86);
const pushed = within(0.27, 0.31, 0.69, 0.73);
const turned = (u) => TURNS.reduce((k, [a, b]) => k + ramp(a, b, u) / TURNS.length, 0);
/** How far round the key is in its hands: it goes with the pin, and back for a fresh hold. */
const wrench = (u) => TURNS.reduce((k, [a, b], i) => k + ramp(a, b, u) - (i < TURNS.length - 1 ? ramp(b + 0.005, b + 0.035, u) : 0), 0);
/** Coal: out of its pouch, and in at its door. */
const COAL = { pouch: [0.12, 0.2, 0.25, 0.32], mouth: [0.25, 0.4, 0.52, 0.62], lets: 0.46, opens: [0.3, 0.36], shuts: [0.56, 0.6], draws: [0.6, 0.66, 0.78, 0.9] };
/** It nods off, and its alarm goes, and it is awake. */
const NAP = { nods: [[0.12, 0.2], [0.24, 0.32], [0.36, 0.46]], rings: [0.6, 0.72] };
const asleep = (u) => NAP.nods.reduce((k, [a, b]) => k + ramp(a, b, u) / NAP.nods.length, 0) * (1 - ramp(NAP.rings[0], NAP.rings[0] + 0.025, u));
const startled = within(NAP.rings[0] + 0.01, NAP.rings[0] + 0.03, 0.74, 0.86);
/** Its ear is to its key: it has what goes on under the floor out of that. */
const hears = within(0.12, 0.24, 0.72, 0.84);

/** How many teeth each windup has. */
const TEETH = { overhead: 4, side: 3, lunge: 3 };
export const WINDER_KIND = {
  calm: CALM, up: UP, plain: ['overhead', 'side', 'lunge'],
  run: { lean: 0.5, crouch: 0.08, hx: -0.16 },
  habits: [
    ({ into: u }) => { const k = setTo(u); return { lean: lerp(0.36, -0.06, k) - 0.05 * wrench(u) * k, hx: 0.12 * k, crouch: 0.04 + 0.04 * k, twist: 0.04 * (1 - k) + 0.1 * (wrench(u) - 0.5) * k, x0: -0.04 - 0.05 * k, x1: 0.04 + 0.05 * k }; },
    ({ into: u }) => { const [a, b] = [within(...COAL.pouch)(u), within(...COAL.mouth)(u)]; return { twist: 0.04 - 0.3 * a + 0.12 * b, roll: 0.1 * a, hy: -0.5 * a, hx: -0.06 + 0.2 * a + 0.45 * b, lean: 0.36 + 0.08 * a - 0.06 * b - 0.12 * within(...COAL.draws)(u) }; },
    ({ into: u }) => { const [k, w] = [asleep(u), startled(u)]; return { lean: 0.36 + 0.2 * k - 0.24 * w, hx: -0.06 + 0.7 * k - 0.24 * w, hz: 0.2 * k, crouch: 0.04 + 0.07 * k - 0.03 * w, lz: 0.42 - 0.2 * k + 0.6 * w, lx: -0.16 - 0.5 * w, le: -0.5 + 0.2 * k - 0.4 * w, hy: w * 0.8 * sin(clamp((u - 0.63) / 0.16, 0, 1) * TAU) }; },
    ({ into: u }) => { const k = hears(u); const to = (n) => lerp(CALM[n], LISTENS[n], k); return { ...Object.fromEntries(['lean', 'twist', 'rx', 'ry', 'rz', 're', 'rb', 'ra'].map((n) => [n, to(n)])), roll: -0.08 * k, side: 0.05 * k, hz: -0.42 * k, hy: -0.5 * k, hx: -0.06 + 0.1 * k, lz: 0.42 - 0.3 * k }; },
  ],
  blows: {
    // Up over its back; and there it stays a moment; and down.
    overhead: [
      stance({ lean: -0.02, twist: 0.1, turn: 0.08, crouch: 0.02, fwd: 0, rx: -1.71, ry: 0.05, rz: -0.94, re: -1.18, rb: -2.12, ra: -0.02, rr: 0, two: 1, lw: 0, x0: -0.08, z0: 0.24, x1: 0.1, z1: -0.24, hx: -0.18 }, UP),
      stance({ lean: 0.72, tip: 0.2, twist: 0, turn: 0, crouch: 0.24, fwd: 0.02, rx: -1.75, ry: 0.36, rz: -0.63, re: -0.13, rb: 0.57, ra: -0.04, rr: 0, two: 1, lw: 0, x0: -0.1, z0: 0.4, x1: 0.12, z1: -0.34, hx: 0.05 }, UP), { swing: 0.15, late: 0, past: 0.03, hold: 0.36, back: 0.6 },
    ],
    // From as far round as its back will go.
    side: [
      stance({ lean: 0.24, twist: 1.0, turn: 0.4, crouch: 0.14, rx: -1.52, ry: -0.69, rz: -0.67, re: -0.75, rb: -0.01, ra: 1.35, rr: 1.57, two: 1, lw: 0, x0: -0.08, z0: 0.3, x1: 0.12, z1: -0.3 }, UP),
      stance({ lean: 0.46, twist: -0.8, turn: -0.34, crouch: 0.2, rx: -0.87, ry: -0.55, rz: 0.5, re: -1.74, rb: 0.36, ra: 0.28, rr: 1.57, two: 1, lw: 0, x0: -0.08, z0: 0.24, x1: 0.14, z1: -0.14 }, UP), { swing: 0.2, late: 0.05, past: 0.1, hold: 0.22, back: 0.6 },
    ],
    // Its fire has more of it in it than it has room for.
    lunge: [
      stance({ lean: 0.62, tip: 0.1, twist: 0.06, turn: 0.04, crouch: 0.16, fwd: -0.12, rx: -0.58, ry: 0.26, rz: 1.01, re: -2.1, rb: -1.41, ra: 0.1, rr: 0.4, two: 0, lx: -0.9, lz: 0.5, le: -1.2, x0: -0.12, z0: 0.24, x1: 0.14, z1: -0.24, hx: 0.3 }, UP),
      stance({ lean: -0.12, tip: -0.1, twist: 0, turn: 0, crouch: 0.12, fwd: 0.16, rx: 0.8, ry: 0.9, rz: 1.14, re: -2.1, rb: -0.6, ra: 0.9, rr: 0.4, two: 0, lx: 0.5, lz: 1.1, le: -0.9, x0: -0.14, z0: 0.3, x1: 0.16, z1: -0.3, hx: -0.1 }, UP), { swing: 0.12, late: 0, past: 0.05, hold: 0.42, back: 0.6 },
    ],
  },
  stagger: stance({ lean: 0.06, twist: -0.3, turn: -0.1, crouch: 0.1, fwd: -0.1, rx: 0.8, ry: 0.9, rz: 0.79, re: -1.96, rb: 0.04, ra: 1.39, rr: 0.4, two: 0, lx: -0.7, lz: 1, le: -0.8, z0: 0.18, z1: -0.34, hx: -0.2, hy: 0.4, hz: 0.24 }, CALM),
  beat: { breaths: 1.5, every: 7.6, slouch: 0 },
  each(m, dt, C, s, wind, blow) {
    const B = worksOf(m);
    const own = habitsOf(m);
    const u = C.into ?? 0;
    B.up = m.man?.up || 0;
    // Its key stands on the floor while nobody is there, and goes with it as a staff does.
    const free = max(own[0] * setTo(u), own[2] * startled(u) * 0.4);
    B.post = lerp(B.post ?? 1, s == null && !(C.hk > 0) && m.state !== 'stagger' ? 1 - B.up : 0, soon(dt, 9));
    const k = B.post * (1 - free);
    if (k > 0.002) grounded(m, smooth(k), 0.08 * smooth(clamp(C.pace * 1.6, 0, 1)) * max(0, sin(C.a)), 0.5);
    if (own[0] > 0.002) toPin(m, smooth(clamp(own[0] * setTo(u), 0, 1)), (PI / 2) * wrench(u), 5 * (1 - pushed(u)));
    stokes(m, own[1], u);
    if (own[3] > 0.002 || own[2] > 0.002) leansOn(m, smooth(clamp(own[3] * hears(u) + own[2] * asleep(u), 0, 1)));
    works(m, dt, C, { s, wind, blow, own, u });
    bells(m, dt, C, own[2] * within(...NAP.rings.flatMap((v, i) => (i ? [v - 0.02, v] : [v, v + 0.01])))(u) + 0.7 * own[0] * within(0.685, 0.69, 0.71, 0.72)(u));
    doors(m, dt, C, s, blow, own[1] * within(...COAL.opens, ...COAL.shuts)(u));
    belches(m, s, blow);
    hangs(m, dt, C);
    m.model.fighter.weapon.sunk = blow === 'overhead' && s != null ? 0.05 * ramp(-0.03, 0, s) * (1 - ramp(0.44, 0.7, s)) : 0;
    sheds(m, C, { s, wind, blow, own, u });
  },
  fall: { way: -1, flat: 0.3, knees: 0.4, down: 0.8, gone: 3.4, drop: null },
  fallen: (m, dt, u) => sitsDown(m, dt, u),
};
/** How far it has gone over to each of its habits, 0 to 1. */
const habitsOf = (m) => WINDER_KIND.habits.map((h) => (m.fighting?.one === h ? min(1, m.fighting.habit || 0) : 0));
/** What it keeps from one frame to the next: how far it is wound, what the needle, the door, the flap and the chimney hang by. */
const worksOf = (m) => (m.works ||= { up: 0, turn: 0, wound: 0, needle: { x: 0, v: 0 }, door: { x: 0, v: 0 }, flap: { x: 0, v: 0 }, sway: [{ x: 0, v: 0 }, { x: 0, v: 0 }], ring: 0, lit: 0.8 });

const _a = new Vector3();
const _b = new Vector3();
const _v = new Vector3();
const _w = new Vector3();
const _m = new Matrix4();
const _n = new Matrix4();
const _q = new Quaternion();
const _r = new Quaternion();
const Y = new Vector3(0, 1, 0);
const at = (o, x, y, z) => o.set(x * U, y * U, z * U);

/* ------------------------------ its key, and its hands ------------------------------ */

/** The way the pin stands out of its breast. */
const OUT = new Vector3(0, 0.04, 1).normalize();
/** The key on the pin, `off` short of it, and turned by `a`; and both hands on that. `w`: how far it has come to it. */
function toPin(m, w, a, off) {
  const { parts: p, fighter: F } = m.model;
  // Where the middle of its grip is, with the foot of it over the pin; and a place on it, `y` along.
  const from = off + 0.8 - KEY.foot;
  const along = (y, out) => at(out, ...PIN).addScaledVector(OUT, (from + y) * U);
  reachTo(m.model, along(-8.4, _a), w, 0.5, (WIND_BONES.grip - WIND_BONES.wrist) * U, 'R');
  reachTo(m.model, along(-6, _a), w, 0.7, 1.2 * U);
  p.armR.updateMatrix();
  p.elbowR.updateMatrix();
  _m.multiplyMatrices(p.armR.matrix, p.elbowR.matrix).invert();
  _q.setFromUnitVectors(Y, OUT);
  _n.makeRotationFromQuaternion(_r.copy(_q).multiply(_w4.setFromAxisAngle(Y, a))).setPosition(along(0, _b));
  _n.premultiply(_m).decompose(_v, _r, _w);
  p.hand.position.lerp(_v, w);
  p.hand.quaternion.slerp(_r, w);
  if (F.handR) F.handR.quaternion.slerp(_r.setFromRotationMatrix(_n.extractRotation(_m)).multiply(_q), w);
}
const _w4 = new Quaternion();
/** Its free hand on its key, over the other. */
function leansOn(m, w) {
  if (!(w > 0.002)) return;
  const { parts: p } = m.model;
  p.armR.updateMatrix();
  p.elbowR.updateMatrix();
  p.hand.updateMatrix();
  _m.multiplyMatrices(p.armR.matrix, p.elbowR.matrix).multiply(p.hand.matrix);
  reachTo(m.model, _a.set(0, 5 * U, 0).applyMatrix4(_m), w, 0.9, 1.4 * U);
}
/** A lump of coal, from its pouch to its fire. */
const POUCH = [-9, -1, 6.4];
function stokes(m, w, u) {
  const { parts: p } = m.model;
  p.lump.visible = w > 0.3 && u > COAL.pouch[1] && u < COAL.lets;
  if (!(w > 0.002)) return;
  const [a, b] = [within(...COAL.pouch)(u), within(...COAL.mouth)(u)];
  if (a + b < 0.002) return;
  // The pouch is on its belt, and that is under its breast.
  p.body.updateMatrix();
  at(_a, ...POUCH).applyMatrix4(_m.copy(p.body.matrix).invert());
  at(_b, FIRE[0] - 1, FIRE[1] + 0.6, FIRE[2] + 4.4);
  const k = a + b > 0 ? b / (a + b) : 0;
  _a.lerp(_b, smooth(k));
  _a.z += 3 * U * sin(PI * k);
  reachTo(m.model, _a, smooth(clamp(w * min(1, a + b), 0, 1)), 0.7, 2 * U);
}

/* ------------------------------ what it goes by ------------------------------ */

/** Its mainspring and the needle of that; its fire, and what comes of it up its chimney. */
function works(m, dt, C, { s, wind, blow, own, u }) {
  const B = worksOf(m);
  const p = m.model.parts;
  const t = clock(m);
  const hurt = max(clamp(C.hk || 0, 0, 1), m.state === 'stagger' ? 0.8 : 0);
  // Wound by the tooth; and it all goes out of it in the stroke.
  const wound = s == null ? 0 : s < 0 ? geared((s + wind) / (wind * 0.8), TEETH[blow]) : max(0, 1 - s / 0.22);
  const to = wound + 0.8 * own[0] * turned(u) * (1 - ramp(0.9, 1, u));
  B.wound = s != null && s >= 0 ? to : lerp(B.wound, to, soon(dt, 90));
  // Left to itself it goes round once in a minute, and a tooth of the drum to each second.
  const T = worldSeconds();
  p.coil.rotation.z = -TAU * ((T / 60) % 1) - 2.6 * TAU * B.wound * (s != null ? 1 : 0.45);
  p.drum.rotation.z = -(TAU / 22) * ((floor(T) + smooth(min(1, fract(T) * 6))) % 22) + 0.5 * wound;
  // From a third of the way round for one that stands about, to where it is red for one that is wound.
  const press = -1 + 0.5 * B.up + 1.5 * to + 0.7 * hurt + 0.5 * own[1] * within(...COAL.draws)(u) - 0.8 * own[2] * asleep(u);
  p.needle.rotation.z = -clamp(spring(B.needle, press, 420, 11, dt) + 0.05 * sin(t * 23) * (0.3 + to), -2.4, 2.5);
  const roar = blow === 'lunge' && s != null ? ramp(-0.08, 0, s) * (1 - ramp(0.4, 0.7, s)) : 0;
  const breath = 0.5 + 0.5 * sin(t * 1.5);
  B.lit = lerp(B.lit, 0.72 + 0.14 * breath + 0.16 * B.up + 0.34 * wound + 0.5 * roar + 0.4 * own[1] * within(...COAL.draws)(u) - 0.42 * own[2] * asleep(u) + 0.05 * sin(t * 13.7) * sin(t * 7.1), soon(dt, 14));
  m.model.fire.color.setScalar(max(0.02, B.lit));
  // The flap is up for each puff, one to a step or one to a breath; and dances when there is more under it than it can hold.
  const beat = C.pace > 0.1 ? max(0, sin(C.a * 2)) ** 2 : max(0, sin(t * 1.5)) ** 6 * (1 - 0.6 * own[2] * asleep(u));
  B.puff = max(beat * 0.5, roar, wound * (0.5 + 0.5 * abs(sin(t * 31))), hurt, 0.9 * own[1] * within(...COAL.draws)(u));
  p.flap.rotation.x = -clamp(spring(B.flap, 1.25 * B.puff, 500, 16, dt), 0, 1.7);
  const [sx, sz] = B.sway;
  p.stack.rotation.set(spring(sx, -0.03 * C.pace * sin(C.a * 2) - 0.16 * hurt + 0.05 * roar, 260, 9, dt) + 0.012 * wound * sin(t * 53), 0, spring(sz, 0.05 * C.pace * sin(C.a) + 0.1 * hurt, 260, 9, dt) + 0.012 * wound * sin(t * 47));
}
/** Its alarm: when it has seen you, when it is struck, and when it has slept long enough. */
function bells(m, dt, C, wakes) {
  const B = worksOf(m);
  const p = m.model.parts;
  const hunting = !/^(idle|wander)$/.test(m.state || 'idle');
  if (hunting && B.hunts === false) B.rings = 0;
  B.hunts = hunting;
  if (B.rings != null) { B.rings += dt; if (B.rings > 0.9) B.rings = null; }
  const to = max(B.rings != null ? 1 : 0, clamp(wakes, 0, 1), clamp((C.hk || 0) * 1.4, 0, 1));
  B.ring += (to - B.ring) * soon(dt, to > B.ring ? 60 : 14);
  p.striker.rotation.z = 0.62 * B.ring * sin(clock(m) * 74);
  // Its head shakes with it.
  p.head.rotation.z += 0.035 * B.ring * sin(clock(m) * 74 + 1);
}
/** Its fire door: it bangs open, and swings to. */
function doors(m, dt, C, s, blow, opens) {
  const B = worksOf(m);
  const goes = blow === 'lunge' && s != null ? ramp(-0.12, -0.02, s) * (1 - ramp(0.5, 0.72, s)) : 0;
  const x = spring(B.door, 1.9 * max(goes, opens) + 0.05 * C.pace * abs(sin(C.a)) + 0.25 * clamp(C.hk || 0, 0, 1), goes > 0.4 ? 700 : 150, goes > 0.4 ? 22 : 9, dt);
  // It has a latch to come up against.
  if (x < 0) Object.assign(B.door, { x: 0, v: abs(B.door.v) * 0.3 });
  m.model.parts.door.rotation.y = -max(0, x);
}

/** Tongues of its fire: how many, how far they reach, and how long one is on its way, in units and seconds. */
export const BLAST = { n: 16, far: 44, flies: 0.24, from: -0.05, till: 0.42 };
/** Out at the door, one after another, wider and higher as they go. `s`: from where it lands. */
function belches(m, s, blow) {
  const { tongues, parts: p } = m.model;
  const on = blow === 'lunge' && s != null && s > BLAST.from && s < BLAST.till + BLAST.flies;
  for (const n of tongues) n.visible = on;
  if (!on) return;
  // Along the way it looks, however it leans.
  placeOf(p.body, m.model.root, _m);
  _q.setFromRotationMatrix(_n.extractRotation(_m)).invert();
  for (let i = 0; i < BLAST.n; i++) {
    const since = s - BLAST.from;
    const k0 = i / BLAST.n;
    const t = since / BLAST.flies - k0;
    const lap = floor(t);
    const k = t - lap;
    // Each goes again as long as there is any left.
    const born = BLAST.from + (k0 + lap) * BLAST.flies;
    if (t < 0 || born > BLAST.till - 0.06) { for (const n of tongues) n.setMatrixAt(i, nothing); continue; }
    const [a, b] = [(fract(i * 0.618 + lap * 0.37) - 0.5) * 2, (fract(i * 0.414 + lap * 0.71) - 0.4) * 2];
    const far = BLAST.far * (0.86 + 0.14 * a * b) * k ** 0.8;
    const big = 1.1 * sin(PI * min(1, 0.12 + k * 0.86)) ** 0.7 * (1 + 0.9 * k);
    _v.set(a * 7 * k, (b * 5 + 5 * k) * k - 3 * k, far - TONGUE * 0.4 * big).multiplyScalar(U).applyQuaternion(_q);
    at(_a, FIRE[0], FIRE[1], FIRE[2] - 2).add(_v);
    _r.copy(_q).multiply(_w4.setFromAxisAngle(_w.set(-b, a, 0).normalize(), 0.16 * hypot(a, b)));
    _n.compose(_a, _r, _b.set(big, big, big * 1.2));
    for (const n of tongues) n.setMatrixAt(i, _n);
  }
  for (const n of tongues) n.instanceMatrix.needsUpdate = true;
}

/* ------------------------------ what hangs on it ------------------------------ */

const upright = (...o) => o.reduce((k, g) => k + g.rotation.x, 0);
function hangs(m, dt, C) {
  const p = m.model.parts;
  const pitch = p.hip.rotation.x;
  const step = C.pace * abs(sin(C.a));
  // His beard hangs straight down, and lies on his breast when that is under it.
  const down = -upright(p.hip, p.body, p.head);
  swing(m, 'beard', p.beard, dt, { x: clamp(down - 0.14 * C.pace * (0.4 + C.run) + 0.05 * sin(C.a * 2) * C.pace, -1.2, 0.5), z: -p.head.rotation.z - p.body.rotation.z + 0.07 * sin(C.a) * C.pace, stiff: 64, damp: 5 });
  for (const [k, side] of [['L', -1], ['R', 1]]) {
    const leg = p[`leg${k}`].rotation;
    p[`cap${k}`].quaternion.identity().slerp(p[`arm${k}`].quaternion, 0.36);
    p[`tas${k}`].rotation.set(clamp(leg.x, -1.2, 0.4) * 0.7, 0, clamp(leg.z, -0.5, 0.5) * 0.6 + side * (0.05 + 0.05 * step));
  }
  swing(m, 'apron', p.apron, dt, { x: clamp(min(-pitch, p.legL.rotation.x * 0.8, p.legR.rotation.x * 0.8) - 0.1 * step, -1, 0.1), z: -p.hip.rotation.z + 0.06 * sin(C.a) * C.pace, stiff: 90, damp: 8 });
  swing(m, 'tails', p.tails, dt, { x: clamp(max(-pitch, p.legL.rotation.x * 0.7, p.legR.rotation.x * 0.7) + 0.24 * C.pace * C.run, -0.1, 0.8), z: -p.hip.rotation.z, stiff: 80, damp: 7 });
}

const SPARKS = [0xfff0c0, 0xffc850, 0xff9a30, 0xe05a14];
const SMOKE = [0x34322f, 0x4a4743, 0x22201e];
const STEAM = [0xe8eef4, 0xd0d8e0, 0xffffff];
/** Where the top of its chimney is, in the world. */
const crown = (m, out) => m.model.parts.stack.localToWorld(at(out, ...STACK.top));
function sheds(m, C, { s, wind, blow, own, u }) {
  const g = m.game;
  if (!g?.fx?.emit) return;
  const B = worksOf(m);
  const p = m.model.parts;
  /* What can be heard of it by whoever is near: the clicks of it, and its bells. */
  const key = s != null && s < 0 ? `w${floor(clamp((s + wind) / (wind * 0.8), 0, 1) * TEETH[blow])}` : own[0] > 0.5 ? `t${TURNS.filter(([a]) => u > a).length}` : null;
  const P = g.player?.pos;
  const near = P ? clamp(1.1 - hypot(P.x - m.x, P.z - m.z) / 16, 0, 1) : 0;
  if (key !== B.heard) {
    if (key && B.heard !== undefined && near) try { tone(g, 300 + 40 * +key.slice(1), 0.05, 'square', 0.03 * near, 0); } catch { /* node tests stub fx */ }
    B.heard = key;
  }
  for (const { R } of monsterEvents(m, 'rings', 15, B.ring > 0.4)) if (near) try { tone(g, R() < 0.5 ? 1480 : 1660, 0.09, 'triangle', 0.03 * near, 0); } catch { /* node tests stub fx */ }
  /* Smoke. */
  for (const { R } of monsterEvents(m, 'smokes', 5 + 26 * B.puff, true)) {
    crown(m, _v);
    const hot = B.puff > 0.8 && R() < 0.24;
    g.fx.emit(_v.x + (R() - 0.5) * 0.16, _v.y, _v.z + (R() - 0.5) * 0.16, (R() - 0.5) * 0.5, 0.9 + R() + 2.4 * B.puff, (R() - 0.5) * 0.5, hot ? SPARKS[(R() * 4) | 0] : SMOKE[(R() * 3) | 0], hot ? 0.08 : 0.14 + R() * 0.16 + 0.1 * B.puff, 1.2, -0.3);
  }
  // Steam at its elbows and its neck as it is wound; sparks from its drum as that lets go.
  for (const { R } of monsterEvents(m, 'steams', 34, s != null && s < 0 && B.wound > 0.3)) {
    const o = [p.elbowL, p.elbowR, p.head][(R() * 3) | 0];
    o.getWorldPosition(_v);
    g.fx.emit(_v.x, _v.y, _v.z, (R() - 0.5) * 2.6, 0.8 + R() * 1.4, (R() - 0.5) * 2.6, STEAM[(R() * 3) | 0], 0.1 + R() * 0.1, 0.45, -0.4);
  }
  for (const { R } of monsterEvents(m, 'grinds', 60, s != null && s > 0 && s < 0.2)) {
    p.drum.localToWorld(at(_v, (R() - 0.5) * 13, (R() - 0.5) * 13, -2));
    g.fx.emit(_v.x, _v.y, _v.z, (R() - 0.5) * 4, 1 + R() * 2, (R() - 0.5) * 4, SPARKS[(R() * 3) | 0], 0.06 + R() * 0.05, 0.45, 9);
  }
  for (const { R } of monsterEvents(m, 'blasts', 70, blow === 'lunge' && s != null && s > -0.02 && s < 0.36)) {
    p.body.localToWorld(at(_v, (R() - 0.5) * 5, FIRE[1] + (R() - 0.5) * 5, FIRE[2] + 3));
    const [x, z] = [sin(m.vyaw ?? m.yaw), Math.cos(m.vyaw ?? m.yaw)];
    const v = 4 + R() * 5;
    g.fx.emit(_v.x, _v.y, _v.z, x * v + (R() - 0.5) * 2.4, (R() - 0.3) * 2, z * v + (R() - 0.5) * 2.4, SPARKS[(R() * 4) | 0], 0.12 + R() * 0.16, 0.4, -1);
  }
  if (s == null) { m.struckAt = null; return; }
  if (s < 0.01 || s > 0.3 || m.struckAt === m.stateN) return;
  m.struckAt = m.stateN;
  if (blow !== 'overhead') return;
  p.hand.localToWorld(at(_v, 0, KEY.bow, 0));
  g.fx.dust?.(_v.x, m.y, _v.z, 20, 3.4, 0x8a94b8);
  g.fx.burst?.(_v.x, m.y + 0.15, _v.z, SPARKS, 22, 4.6, 0.09, 0.5);
}

/* ------------------------------ its end ------------------------------ */

/** By seconds since: it is on its seat; the spring goes round and is out of it; how its head goes down; the last of its smoke, and its eyes. */
export const END = { rocks: 0.34, sits: 0.76, spins: [0.76, 1.24], out: 1.24, nods: [[1.3, 1.46], [1.7, 1.86], [2.1, 2.4]], dings: 2.42, dark: [2.5, 2.95] };
/** How high its hips are when it sits, in units. */
const SEAT = 5.6;
const SITS = {
  body: [0.42, 0, 0], legL: [-1.6, 0, -0.3], legR: [-1.6, 0, 0.34], kneeL: [0.1, 0, 0], kneeR: [0.24, 0, 0], footL: [0.12, 0, -0.18], footR: [0.12, 0, 0.18],
};
const _e = { q: new Quaternion() };
const turn = (o, [x, y, z]) => { _m.makeRotationFromEuler(o.rotation.clone().set(x, y, z)); return _e.q.setFromRotationMatrix(_m); };
function sitsDown(m, dt, u) {
  const { parts: p, root } = m.model;
  const B = worksOf(m);
  const g = m.game;
  const D = (m.satDown ||= {
    q: Object.fromEntries(['hip', 'body', 'head', ...Object.keys(SITS).filter((k) => k !== 'body'), 'armL', 'armR', 'elbowL', 'elbowR'].map((k) => [k, p[k].quaternion.clone()])), at: p.hip.position.clone(), needle: p.needle.rotation.z, coil: p.coil.rotation.z, beard: p.beard.rotation.x,
    lets: [{ o: p.coil, at: END.out, v: [0.5 * (m.deadSide || 1), 3.2, -1], spin: [5, 1.6, 0], lie: 'flat', big: true, bounce: 0.34 }],
  });
  const once = (key, when) => u >= when && !D[key] && (D[key] = true);
  root.rotation.set(0, 0, 0);
  root.position.set(0, 0, 0);
  /* It rocks back on its heels, its legs go out from under it, and it is on its seat. */
  const rock = ramp(0, END.rocks, u);
  const w = clamp((u - END.rocks * 0.7) / (END.sits - END.rocks * 0.7), 0, 1);
  const goes = w * w;
  const after = u - END.sits;
  const jolt = after > 0 ? exp(-after * 7) * sin(after * 24) : 0;
  p.hip.position.set(D.at.x * (1 - goes), lerp(D.at.y - 0.03 * rock, SEAT * U, goes) + max(0, jolt) * 0.05, lerp(D.at.z, -7 * U, goes));
  p.hip.quaternion.copy(D.q.hip).slerp(turn(p.hip, [0, 0, 0]), rock);
  const nod = END.nods.reduce((k, [a, b]) => k + ramp(a, b, u) / END.nods.length, 0);
  const slump = SITS.body[0] * (0.5 + 0.5 * nod);
  p.body.scale.set(1, 1, 1);
  p.body.quaternion.copy(D.q.body).slerp(turn(p.body, [lerp(-0.3, 0.16, goes), 0, 0]), rock);
  if (goes > 0) p.body.quaternion.slerp(turn(p.body, [slump + 0.12 * jolt, 0, 0.05 * nod * (m.deadSide || 1)]), smooth(goes));
  p.head.quaternion.copy(D.q.head).slerp(turn(p.head, [lerp(-0.4, -0.2, goes) + 0.46 * nod + 0.3 * jolt, 0, 0.16 * nod * (m.deadSide || 1)]), rock);
  for (const k of ['legL', 'legR', 'kneeL', 'kneeR', 'footL', 'footR']) p[k].quaternion.copy(D.q[k]).slerp(turn(p[k], SITS[k]), k.startsWith('knee') ? ramp(0.45, 1, w) : ramp(0, 0.5, w));
  // Its arms fly up, and come down on either side of it with their knuckles on the floor.
  const flung = ramp(0, 0.3, u);
  const rests = ramp(END.sits - 0.16, END.sits + 0.36, u);
  for (const [k, side] of [['L', -1], ['R', 1]]) {
    p[`arm${k}`].quaternion.copy(D.q[`arm${k}`]).slerp(turn(p[`arm${k}`], [lerp(-1.2, -0.7, rests), 0, side * 0.95]), flung);
    p[`elbow${k}`].quaternion.copy(D.q[`elbow${k}`]).slerp(turn(p[`elbow${k}`], [-0.5, 0, 0]), flung);
    p[`hand${k}`].rotation.set(0, 0, 0);
  }
  if (rests > 0) {
    p.hip.updateMatrix();
    p.body.updateMatrix();
    _n.multiplyMatrices(p.hip.matrix, p.body.matrix).invert();
    for (const [k, side] of [['L', -1], ['R', 1]]) reachTo(m.model, at(_a, side * 17.5, side < 0 ? 4.8 : 3.8, 4.4 + side).applyMatrix4(_n), smooth(rests), 0.5, 1.4 * U, k);
  }
  dropHeld(m, p.hand, dt, u, { from: 0.22, to: [1.25, 0.2], turn: 0.3, over: PI / 2, long: 0.46 });
  /* What hangs on it lies as it can. */
  p.lump.visible = false;
  for (const n of m.model.tongues) n.visible = false;
  for (const [k, side] of [['L', -1], ['R', 1]]) {
    p[`cap${k}`].quaternion.identity().slerp(p[`arm${k}`].quaternion, 0.3);
    p[`tas${k}`].rotation.set(lerp(p[`tas${k}`].rotation.x, -1.2, goes), 0, side * lerp(0.05, 0.3, goes));
  }
  p.apron.rotation.set(lerp(p.apron.rotation.x, -1.52, goes), 0, 0);
  p.tails.rotation.set(lerp(p.tails.rotation.x, 1.5, goes), 0, 0);
  const pitch = lerp(D.beard, -(lerp(-0.7, slump - 0.2 + 0.46 * nod, goes)), rock);
  p.beard.rotation.x += (clamp(pitch, -0.7, 0.5) + 0.3 * jolt - p.beard.rotation.x) * soon(dt, 14);
  p.beard.rotation.z += (0 - p.beard.rotation.z) * soon(dt, 8);
  /* The spring goes round, faster and faster, and out. */
  const free = m.boneFall?.all[0]?.free;
  const k = clamp((u - END.spins[0]) / (END.spins[1] - END.spins[0]), 0, 1);
  if (!free) p.coil.rotation.z = D.coil + TAU * 3.4 * k * k;
  root.updateMatrixWorld(true);
  fallApart(m, u, D.lets, (q, hard) => { if (hard > 0.8 && g?.fx) { q.o.getWorldPosition(_v); g.fx.dust?.(_v.x, m.y, _v.z, 7, 1.6, 0x8a94b8); g.fx.burst?.(_v.x, m.y + 0.1, _v.z, SPARKS, 8, 2.6, 0.06, 0.4); } });
  // It opens out as it goes.
  const wide = 1 + 0.34 * ramp(END.out, END.out + 0.4, u);
  p.coil.scale.set(wide, wide, 1);
  /* Its needle goes to nothing, its door hangs open, its flap comes down, and its fire goes out. */
  p.needle.rotation.z = lerp(lerp(D.needle, -2.4, ramp(0, 0.3, u)), 2.4, ramp(END.sits, 1.9, u));
  p.door.rotation.y = -max(0, spring(B.door, u > END.sits ? 2.1 : 0.2 * rock, 130, 8, dt));
  const last = within(2.3, 2.36, 2.44, 2.56)(u);
  p.flap.rotation.x = -clamp(spring(B.flap, 1.3 * max(rock * (1 - goes), last), 500, 16, dt), 0, 1.7);
  p.stack.rotation.x = lerp(p.stack.rotation.x, 0.06 * jolt, soon(dt, 20));
  B.ring = max(rock * (1 - ramp(END.sits, 1.3, u)), within(END.dings, END.dings + 0.02, END.dings + 0.05, END.dings + 0.12)(u));
  p.striker.rotation.z = lerp(0.36 * nod, 0.62 * sin(u * 74), B.ring);
  const dark = ramp(...END.dark, u);
  m.model.fire.color.setScalar(max(0.02, lerp(lerp(1.1, 0.5, ramp(0.2, 2.2, u)) + 0.3 * last, 0.02, dark) * (1 + 0.12 * sin(u * 41) * (1 - dark))));
  if (!g?.fx) return;
  if (once('down', END.sits)) { p.hip.getWorldPosition(_v); g.fx.dust?.(_v.x, m.y, _v.z, 26, 3.6, 0x8a94b8); g.fx.burst?.(_v.x, m.y + 0.3, _v.z, SPARKS, 14, 3.6, 0.07, 0.5); }
  if (once('out', END.out)) { at(_v, ...DRUM); p.body.localToWorld(_v); g.fx.burst?.(_v.x, _v.y, _v.z, SPARKS, 24, 4.4, 0.08, 0.6); }
  for (const { R } of monsterEvents(m, 'smokes', u < END.sits ? 40 : last > 0.1 ? 60 : 6 * (1 - dark), true)) { crown(m, _v); g.fx.emit?.(_v.x, _v.y, _v.z, (R() - 0.5) * 0.5, 0.8 + R() * 1.4, (R() - 0.5) * 0.5, SMOKE[(R() * 3) | 0], 0.14 + R() * 0.18, 1.3, -0.3); }
}

/* ------------------------------ put together ------------------------------ */

const LOOK = {
  unit: U, bones: WIND_BONES, burns: true, kind: WINDER_KIND, held: 'key',
  weapon: { grip: -0.34, palm: 1.4 * U, out: 0.6, span: [-0.44, -0.24] }, gait: { stride: 0.86, lift: 0.15, swing: 0.5, wide: 0.06 },
  extra(p, hang) {
    const mine = ([x, y, z], side) => [x * side, y, z];
    p.beard = hang(p.head, BEARD_AT, 'beard');
    p.striker = hang(p.head, [0, 9.6, 0.2], 'striker');
    p.drum = hang(p.body, DRUM, 'drum');
    p.coil = hang(p.body, [DRUM[0], DRUM[1], DRUM[2] - 0.4], 'coil');
    p.door = hang(p.body, HINGE, 'door');
    p.needle = hang(p.body, [GAUGE[0], GAUGE[1], GAUGE[2] + 0.5], 'needle');
    p.stack = hang(p.body, STACK_AT, 'stack');
    p.flap = hang(p.stack, [STACK.top[0], STACK.top[1] + 1.4, STACK.top[2] - 3.6], 'flap');
    p.apron = hang(p.hip, APRON_AT, 'apron');
    p.tails = hang(p.hip, [0, 0, -0.4], 'tails');
    p.lump = hang(p.handL, [1.6, -3.4, 0.4], 'lump');
    for (const [k, side] of [['L', -1], ['R', 1]]) {
      p[`cap${k}`] = hang(p.body, mine(WIND_BONES.shoulder, side), `cap${k}`);
      p[`tas${k}`] = hang(p.hip, mine([5.4, -0.4, 0.4], side), `tasset${k}`);
    }
  },
};
export function buildSpringwinder() {
  const form = winderForm();
  const model = buildMan(form, LOOK);
  const { parts: p, mat, fire } = model;
  fire.toneMapped = false;
  p.lump.visible = false;
  model.tongues = many(p.body, form, 'tongue', mat, fire, BLAST.n);
  for (const n of model.tongues) { n.visible = false; for (let i = 0; i < BLAST.n; i++) n.setMatrixAt(i, nothing); }
  // For a picture of it as it is built: leaning on its key, wound a little.
  grounded({ model, baseScale: 1 }, 1, 0, 0.5);
  p.needle.rotation.z = 0.6;
  p.beard.rotation.x = -(p.hip.rotation.x + p.body.rotation.x + p.head.rotation.x);
  return model;
}
