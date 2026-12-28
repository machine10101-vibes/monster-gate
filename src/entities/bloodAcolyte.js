import { Euler, Matrix4, Quaternion, Vector3 } from 'three';
import { COURT } from '../data/greatMobs.js';
import { clamp, lerp, ramp, smooth, soon, spring } from './beastMoves.js';
import { ACOLYTE_BONES, ACOLYTE_U, BEAD, bloodAcolyteForm, CHAIN, CUP, DIAL_AT } from './bloodAcolyteForm.js';
import { layAlong } from './boneFall.js';
import { gatherRobe, stirDrape } from './drape.js';
import { clock } from './elfRig.js';
import { dropHeld, placeOf } from './fighterMoves.js';
import { buildMan, drift, stance, swing } from './man.js';
import { monsterDice, monsterEvents } from './monsterDice.js';
import { openPalm } from './openPalm.js';

/**
 * How a Blood Acolyte goes about it (its body is src/entities/bloodAcolyteForm.js): softly, in no hurry, like one who has said this
 * office every midnight for three hundred years. It is always midnight on the dial behind his head. Only while he winds up does the
 * long hand go round, once, from twelve to twelve, and as it gets there the blood goes: off his palm, or out of the mouth of the
 * cup. More climbs over out of the cup, a drop at a time. When he is struck down the hand moves on, to one; and he has got old.
 */
const { sin, cos, max, min, atan2, asin, floor, exp, PI } = Math;
const U = ACOLYTE_U;
const TURN = PI * 2;

/** By seconds from the blood leaving him: the first of it climbs out of the cup again; there is as much over his palm as there was. A drop is so long on its way. */
const FILLS = [0.36, 1.6];
const CLIMB = 0.44;
const THROW = { swing: 0.2, late: 0.02, past: 0.12, hold: 0.24, back: 0.5 };

/* In his stances `sp` is how his left palm is turned, from straight up over to the front, `sy` how far to his right. */
const CALM = stance({ lean: 0.06, twist: 0.04, crouch: 0.01, rx: 0.14, ry: -0.26, rz: 0.73, re: -2.05, rb: -1.59, ra: -0.05, lx: -0.06, ly: -0.03, lz: 0.53, le: -1.79, sp: 0.1, sy: 0, z0: 0.05, z1: -0.05, hx: 0.12, hy: -0.12 });
const UP = stance({ lean: 0.1, twist: -0.12, turn: -0.06, crouch: 0.03, rx: 0.04, ry: 0.01, rz: 1, re: -2.21, rb: -1.7, ra: 0.07, lx: -0.42, ly: -0.04, lz: 0.41, le: -1.8, sp: 0.24, z0: 0.24, z1: -0.2, hx: 0.02, hy: 0 }, CALM);
/** The cup over by his palm, for what is in it to climb across. */
const FILL = stance({ lean: 0.14, rx: 0.05, ry: 0, rz: 0.66, re: -1.98, rb: -1.4, ra: -0.21, hx: 0.2, hy: -0.24 }, UP);

const blend = (k, a, b) => { const o = {}; for (const q in b) o[q] = lerp(a[q] ?? 0, b[q], k); return o; };
/* What he gets up to, each by how far into it he is, 0 to 1. */
const within = (a, b, c, d) => (into) => ramp(a, b, into) * (1 - ramp(c, d, into));
/** The hand has crept on toward one, a minute at a time; he hears it, and lays a finger on his lips; and back it goes. */
const CREEPS = [0.04, 0.4];
const SLIPS = [0.56, 0.62];
const hears = within(0.16, 0.26, 0.72, 0.86);
const hushes = within(0.38, 0.48, 0.66, 0.78);
const HUSH = { lx: -0.39, ly: 0.77, lz: 0.48, le: -2.13, sp: PI / 2, sy: PI / 2 };
/** He drinks. */
const drinks = within(0.24, 0.38, 0.64, 0.76);
const SIP = { rx: -1.13, ry: -0.45, rz: -0.19, re: -1.42, rb: -2.56, ra: -0.06 };
/** The blood goes once round his head, as a moon would. */
const ROUND = [0.24, 0.76];
const lifts = within(0.12, 0.24, 0.78, 0.92);
const LIFT = { lx: -0.41, ly: -0.33, lz: 1.06, le: -2.26, sp: 0 };
const moonAt = (into) => smooth(clamp((into - ROUND[0]) / (ROUND[1] - ROUND[0]), 0, 1));
/** Three shakes of the cup over the floor before him: to his left, to his right, and in the middle. */
const SHAKES = [0.36, 0.5, 0.64];
const blesses = within(0.2, 0.32, 0.7, 0.84);
const shake = (into) => SHAKES.reduce((n, T, i) => n + [-1, 1, 0.12][i] * max(0, 1 - Math.abs(into - T) / 0.07), 0);
const BLESS = { rx: -1.03, ry: -0.46, rz: 0.1, re: -1.34, rb: -0.7, ra: 0.38 };

export const ACOLYTE_KIND = {
  calm: CALM, up: UP,
  shots: ['sends', 'flings'],
  run: { lean: 0.26, crouch: 0.05, hx: -0.06 },
  habits: [
    ({ into: u }) => { const [h, k] = [hears(u), hushes(u)]; return { ...blend(k, CALM, HUSH), hx: 0.12 - 0.3 * h, hy: -0.12 + 0.34 * h, hz: 0.2 * h, twist: 0.04 + 0.08 * h, lean: 0.06 - 0.06 * h }; },
    ({ into: u }) => { const k = drinks(u); return { ...blend(k, CALM, SIP), hx: 0.12 - 0.46 * k, hy: -0.12 * (1 - k), lean: 0.06 - 0.1 * k }; },
    ({ into: u }) => { const k = lifts(u); const a = moonAt(u) * TURN; return { ...blend(k, CALM, LIFT), hx: 0.12 - 0.3 * k, hy: -0.12 * (1 - k) + k * 0.7 * sin(a) * (u > ROUND[0] ? 1 : 0), lean: 0.06 - 0.1 * k }; },
    ({ into: u }) => { const [k, q] = [blesses(u), shake(u)]; return { ...blend(k, CALM, BLESS), rb: lerp(CALM.rb, BLESS.rb, k) + 0.4 * Math.abs(q), twist: 0.04 + 0.34 * q, lean: 0.06 + 0.12 * k + 0.05 * Math.abs(q), hy: -0.12 + 0.2 * q, hx: 0.12 + 0.08 * k }; },
  ],
  blows: {
    // Off his palm: it is drawn back beside his face, and fed; and then his hand goes out flat.
    sends: [
      stance({ lean: -0.14, twist: -0.4, turn: -0.16, crouch: 0.05, z0: 0.34, z1: -0.26, rx: 0.05, ry: 0, rz: 0.66, re: -1.98, rb: -1.4, ra: -0.21, lx: -0.35, ly: 0.58, lz: 0.4, le: -1.81, sp: 0.1, hx: 0, hy: -0.3, tip: -0.05 }, UP),
      stance({ lean: 0.24, twist: 0.5, turn: 0.2, crouch: 0.08, z0: 0.42, z1: -0.34, rx: 0.08, ry: 0.09, rz: 0.81, re: -2.4, rb: -1.66, ra: 0.17, lx: -1.77, ly: -0.51, lz: 0.24, le: -0.64, sp: 1.45, hx: -0.12, hy: -0.4, tip: 0.1 }, UP), THROW,
    ],
    // Out of the cup: what was over his palm is put back in it, it goes across him to his left, and he throws what is in it.
    flings: [
      stance({ lean: 0, twist: -0.5, turn: -0.2, crouch: 0.06, z0: 0.3, z1: -0.24, rx: -0.65, ry: -0.47, rz: 0.1, re: -1.67, rb: -1.32, ra: 0.15, lx: -0.23, ly: 0.61, lz: 0.42, le: -1.55, sp: 0.1, hx: 0.06, hy: 0.3 }, UP),
      stance({ lean: 0.26, twist: 0.4, turn: 0.2, crouch: 0.08, z0: 0.34, z1: -0.36, rx: -1.5, ry: -0.43, rz: -0.07, re: -1.01, rb: -0.18, ra: -0.07, lx: 0.4, ly: -0.6, lz: 0.6, le: -1.9, sp: 0.4, hx: -0.06, hy: -0.3 }, UP), { ...THROW, swing: 0.24 },
    ],
  },
  stagger: stance({ lean: -0.22, twist: 0.2, crouch: 0.08, z0: 0.16, z1: -0.3, rx: -0.2, ry: 0, rz: 0.7, re: -1.8, rb: -1.75, lx: -0.6, ly: 0.1, lz: 0.8, le: -1.5, sp: 0.5, hx: -0.28, hy: 0.3 }, CALM),
  beat: { breaths: 1.3, every: 7, slouch: 0 },
  // Everyone counts from the same throw, whatever World 1 has him do next.
  after(stand, m, dt, s) {
    m.thrown = s != null ? (s < 0 ? null : s) : m.thrown == null || m.thrown > 3 ? null : m.thrown + dt;
    const k = m.thrown == null ? 0 : ramp(FILLS[0] - 0.1, FILLS[0] + 0.3, m.thrown) * (1 - ramp(FILLS[1] - 0.1, FILLS[1] + 0.35, m.thrown));
    if (k > 0) for (const q in stand) stand[q] = lerp(stand[q], FILL[q], k);
  },
  each(m, dt, C, s, wind, blow) {
    const draw = s == null ? 0 : s < 0 ? smooth(ramp(-wind, -0.08, s)) : 1 - ramp(0, 0.35, s);
    const does = { s, wind, blow, draw };
    tells(m, dt, C, does);
    carries(m, dt, C, does);
    hung(m, dt, C);
    sheds(m, C, does);
  },
  fall: { way: 1, knees: 0.7, down: 1.5, gone: 4, drop: null },
  fallen: withers,
};
/** How far he has gone over to the habit `n`, 0 to 1. */
const habitOf = (m, n) => (m.fighting?.one && m.fighting.one === ACOLYTE_KIND.habits[n] ? min(1, m.fighting.habit || 0) : 0);

const _v = new Vector3();
const _t = new Vector3();
const _w = new Vector3();
const _m = new Matrix4();
const _n = new Matrix4();
const _q = new Quaternion();
const _p = new Quaternion();
const DOWN = new Vector3(0, -1, 0);
const at = (o, x, y, z) => o.set(x * U, y * U, z * U);
const lights = (mat, k, hot = 0) => mat.color.setRGB(k * (1 + 0.3 * hot), k * (1 + 0.6 * hot), k * (1 + 0.6 * hot));

/* ------------------------------------------------------------ the hour ------------------------------------------------------------ */

/** The hands of the dial, as turns from twelve. Every second the long one tries to go on, and cannot. */
function tells(m, dt, C, { s, wind, draw }) {
  const { parts: p, fire } = m.model;
  const t = clock(m);
  const u = t % 1;
  const tries = u < 0.3 ? 0.011 * sin((u / 0.3) * PI) * exp(-u * 3) : 0;
  // Once round, slower and then faster; it strikes as the blood goes.
  const round = s == null ? 0 : s < 0 ? clamp((s + wind) / max(0.1, wind - 0.03), 0, 1) ** 1.35 : 0;
  const rings = s != null && s >= 0 ? exp(-s * 7) * sin(s * 46) * 0.02 : 0;
  // Left to itself it gets a minute further, and another; until he tells it.
  const h = habitOf(m, 0) > 0.02 ? C.into : 0;
  const k = clamp((h - CREEPS[0]) / (CREEPS[1] - CREEPS[0]), 0, 1) * 5;
  const crept = h ? ((floor(k) + ramp(0, 0.22, k % 1)) / 60) * (1 - clamp((h - SLIPS[0]) / (SLIPS[1] - SLIPS[0]), 0, 1) ** 2) : 0;
  const turns = round + crept + tries * (s == null ? 1 : 0) + rings;
  p.minute.rotation.z = -turns * TURN;
  p.hour.rotation.z = -(rings * 0.6 + tries * 0.2) * TURN;
  p.dial.rotation.set(0.03 * sin(t * 0.8) - 0.05 * draw, 0, (s == null || s < 0 ? 0 : 0.03 * exp(-s * 5) * sin(s * 40)));
  lights(fire, 0.86 + 0.06 * sin(t * 2.2) + 0.24 * draw, draw * 0.4);
}

/* ------------------------------------------------------------ the blood ------------------------------------------------------------ */

const PALM = 2 * U;
const HOVER = (BEAD + 2) * U;
const DROPS = 5;
const _palm = new Vector3();
/** Where the blood in the cup is, in the model. */
const cupAt = (m, out, y = CUP.full) => out.set(0, y * U, 0).applyMatrix4(placeOf(m.model.parts.hand, m.model.root, _m));

function carries(m, dt, C, { s, wind, blow, draw }) {
  const { root, parts: p } = m.model;
  const { sp } = m.fighting;
  const S = (m.holds ||= { at: null, v: [0, 1, 2].map(() => ({ x: 0, v: 0 })), big: 1 });
  const t = clock(m);
  const n = _w.copy(openPalm(m.model, -1, sp.sp, sp.sy, PALM, _palm));
  const home = _t.copy(_palm).addScaledVector(n, HOVER);
  home.y += 0.012 * sin(t * 1.9);
  if (!S.at) { S.at = home.clone(); S.v.forEach((q, i) => { q.x = home.getComponent(i); }); }
  // While that hand is at his lips it hangs where it was; and it goes round him, over the left of him and before him, like a moon.
  const [hush, moon] = [habitOf(m, 0) * hushes(C.into ?? 0), habitOf(m, 2)];
  if (hush > 0) home.lerp(at(_v, -11, 36.5, 13), hush);
  const a = moon > 0 ? moonAt(C.into) * TURN : 0;
  if (moon > 0 && a > 0 && a < TURN) {
    const out = smooth(clamp(min(a, TURN - a) / 0.7, 0, 1)) * moon;
    // From over his palm, on his left, round before him.
    home.lerp(at(_v, -14.5 * cos(a), 42 + 2 * sin(a), 14.5 * sin(a)), out);
  }
  // For the other throw it goes back into the cup.
  const pours = blow === 'flings' && s != null && s < 0 ? smooth(ramp(-wind * 0.95, -wind * 0.55, s)) : 0;
  const T = m.thrown;
  const none = T != null && T < FILLS[0] + CLIMB;
  const full = T == null ? 1 : ramp(FILLS[0] + CLIMB, FILLS[1], T);
  if (none) S.v.forEach((q, i) => { q.x = home.getComponent(i); q.v = 0; });
  const quick = s != null || moon > 0.5;
  S.v.forEach((q, i) => S.at.setComponent(i, spring(q, home.getComponent(i), quick ? 1500 : 200, quick ? 74 : 20, dt)));
  // It never touches him, however he is knocked about.
  const near = HOVER * 0.82 - _v.subVectors(S.at, _palm).dot(n);
  if (near > 0 && hush < 0.02 && moon < 0.02) { S.at.addScaledVector(n, near); S.v.forEach((q, i) => { q.x = S.at.getComponent(i); }); }
  if (pours) { S.at.lerp(cupAt(m, _v, CUP.lip + 1), pours); S.at.y += 1.1 * pours * (1 - pours); }
  p.orb.visible = !none && pours < 0.98;
  p.orb.position.copy(S.at);
  const big = lerp(0.12, 1, full) * (1 + (blow === 'sends' ? 0.42 : 0) * draw) * (1 - 0.5 * pours);
  S.big += (big - S.big) * soon(dt, 24);
  // It is never quite round.
  const w = 0.05 + 0.05 * draw;
  p.orb.scale.set(S.big * (1 + w * sin(t * 5.3)), S.big * (1 + w * sin(t * 5.3 + 2.1)), S.big * (1 + w * sin(t * 4.1 + 4)));
  p.orb.rotation.set(0.2 * sin(t * 1.1), 0.3 * sin(t * 0.7), 0);

  // Drops, climbing over to it out of the cup; each when it is its turn.
  const feeds = blow === 'sends' && s != null && s < 0 ? s + wind : T != null && T < FILLS[1] ? T - FILLS[0] : -1;
  const left = blow === 'sends' && s != null && s < 0 ? -s : FILLS[1] - (T ?? 0);
  cupAt(m, _v);
  p.drops.forEach((o, i) => {
    const n = feeds / CLIMB - i / DROPS;
    const k = n - floor(n);
    // One that would not be over in time does not set out.
    o.visible = n >= 0 && (1 - k) * CLIMB <= left;
    if (!o.visible) return;
    o.position.lerpVectors(_v, S.at, smooth(k));
    o.position.y += 0.5 * k * (1 - k);
    o.scale.setScalar(0.6 + 0.6 * sin(k * PI));
    o.rotation.set(0, 0, (k - 0.5) * 2.4);
  });

  // The blood leaves from his palm, or from the mouth of the cup.
  if (blow === 'flings' && s != null) cupAt(m, p.gun.position, CUP.lip + 1); else p.gun.position.copy(S.at);
}

/* ------------------------------------------------------------ what hangs from him ------------------------------------------------------------ */

/** Hangs `o` straight down however the thing it hangs from is turned, with `x` back and `z` aside added to that. */
function plumb(m, key, o, dt, { x = 0, z = 0, k = 1, low = -1.4, high = 1.4, stiff, damp }) {
  _v.set(0, -1, 0).applyQuaternion(_q.setFromRotationMatrix(_m.extractRotation(placeOf(o.parent, m.obj, _m))).invert());
  swing(m, key, o, dt, { x: clamp(k * atan2(-_v.z, -_v.y) + x, low, high), z: clamp(k * asin(clamp(_v.x, -1, 1)) + z, -1.3, 1.3), stiff, damp });
}
/** The chain, from his wrist to the foot of the cup: as much of it as there is hangs down between them. */
function chained({ root, parts: p }) {
  const from = at(_t, ...CHAIN.wrist).applyMatrix4(placeOf(p.elbowR, root, _m));
  const to = at(_w, ...CHAIN.ring).applyMatrix4(placeOf(p.hand, root, _m));
  const L = CHAIN.half * U;
  const half = from.distanceTo(to) / 2;
  // Square to the line between the two, and down.
  const mid = _v.subVectors(to, from).normalize();
  mid.multiplyScalar(mid.y).add(DOWN).normalize().multiplyScalar(Math.sqrt(max(0, L * L - half * half)));
  mid.addScaledVector(from, 0.5).addScaledVector(to, 0.5);
  for (const [o, a] of [[p.chainA, from], [p.chainB, to]]) {
    o.position.copy(a);
    o.scale.set(1, a.distanceTo(mid) / L, 1);
    o.quaternion.setFromUnitVectors(DOWN, a.subVectors(mid, a).normalize());
  }
}
function hung(m, dt, C) {
  const p = m.model.parts;
  const t = clock(m);
  const [fb, lr] = drift(m, C, t);
  for (const [k, s] of [['L', -1], ['R', 1]]) plumb(m, `sleeve${k}`, p[`sleeve${k}`], dt, { x: 0.04 + fb * 0.8 + 0.03 * sin(t * 1.6 + s), z: lr * 0.6, stiff: 46, damp: 4.4 });
  chained(m.model);
}

/* ------------------------------------------------------------ what is spilt ------------------------------------------------------------ */

const REDS = [COURT.bloodHi, COURT.blood, COURT.blood, COURT.bloodDeep];
const AGE = [0x8a7a68, 0x6a5a50, 0xb0a08a, 0x4a3c3a];
const spill = (g, R, vx, vy, vz, size, life, falls = 9) => g.fx.emit(_v.x, _v.y, _v.z, vx, vy, vz, REDS[(R() * 4) | 0], size, life, falls);
function sheds(m, C, { s, wind, blow, draw }) {
  const g = m.game;
  if (!g?.fx?.emit) return;
  const p = m.model.parts;
  const into = C.into ?? 0;
  // It drips: the bead now and then, and more of it the more there is.
  for (const { R } of monsterEvents(m, 'drips', p.orb.visible ? 1.6 + 7 * draw : 0)) { p.orb.getWorldPosition(_v); _v.y -= BEAD * U * (m.baseScale || 1); spill(g, R, 0, -0.2, 0, 0.05 + R() * 0.03, 0.6); }
  // What he does not get down him, and what he shakes out over the floor.
  for (const { R } of monsterEvents(m, 'lips', 12, habitOf(m, 1) > 0.5 && drinks(into) > 0.9)) { p.head.localToWorld(at(_v, (R() - 0.5) * 2, -0.4, 4.2)); spill(g, R, 0, -0.3, 0.1, 0.04 + R() * 0.03, 0.7); }
  const q = habitOf(m, 3) > 0.5 ? Math.abs(shake(into)) : 0;
  for (const { R } of monsterEvents(m, 'shakes', 50, q > 0.5)) {
    p.hand.localToWorld(at(_v, (R() - 0.5) * 3, CUP.lip, (R() - 0.5) * 3));
    const [a, v] = [m.yaw + (R() - 0.5) * 0.9 + (m.fighting?.sp.twist || 0), 2 + R() * 2.4];
    spill(g, R, sin(a) * v, 1.2 + R() * 1.2, cos(a) * v, 0.06 + R() * 0.05, 0.9);
  }
  // It comes in to him out of the air as the hand goes round.
  for (const { R } of monsterEvents(m, 'draws', 40, s != null && s > -wind * 0.8 && s < -0.06)) {
    const [a, b, far] = [R() * TURN, (R() - 0.5) * 2.2, 0.7 + R() * 0.6];
    p.gun.getWorldPosition(_t);
    _v.set(_t.x + sin(a) * cos(b) * far, _t.y + sin(b) * far, _t.z + cos(a) * cos(b) * far);
    spill(g, R, (_t.x - _v.x) * 3.2, (_t.y - _v.y) * 3.2, (_t.z - _v.z) * 3.2, 0.05 + R() * 0.04, 0.3, 0);
  }
  if (s == null || s < 0 || s > 0.3 || m.slung === m.stateN) return;
  m.slung = m.stateN;
  p.gun.getWorldPosition(_v);
  g.fx.burst?.(_v.x, _v.y, _v.z, [COURT.bloodHi, COURT.blood, COURT.bloodDeep], blow === 'flings' ? 22 : 14, blow === 'flings' ? 4 : 3, 0.1, 0.5);
  (blow === 'flings' ? p.footR : p.footL).getWorldPosition(_v);
  g.fx.dust?.(_v.x, m.y, _v.z, 5, 1.2, COURT.stone);
}

/* ------------------------------------------------------------ the end of it ------------------------------------------------------------ */

/** By seconds since: the hands go; the bead comes down; he lets go of the cup; is on his knees; his own hands go; the robe is empty, and flat; the dial is loose. */
const END = { runs: [0.12, 1.2], bead: 0.22, cup: 0.5, kneels: [0.32, 0.98], looks: [0.6, 1.0], dust: [1.24, 1.9], sinks: [1.62, 2.3], dial: 1.7, out: [1.4, 3] };
const turned = (x, y = 0, z = 0) => new Quaternion().setFromEuler(new Euler(x, y, z));
/** Each joint of him as he feels it, on his knees, looking at his hands, and when there is nobody in the robe. */
const ends = {
  base: [turned(-0.06), turned(0.02), turned(0.1)], body: [turned(-0.3), turned(0.1), turned(0.9, 0.1, 0.1)], head: [turned(-0.5, 0.2), turned(0.42), turned(0.7, 0.3, 0.2)],
  legL: [turned(-0.2, 0, -0.06), turned(-0.12, 0, -0.1), turned(-1.6, 0, -0.9)], legR: [turned(0.1, 0, 0.06), turned(-0.12, 0, 0.1), turned(-1.5, 0, 1)],
  kneeL: [turned(0.4), turned(1.66), turned(2.3)], kneeR: [turned(0.3), turned(1.66), turned(2.2)], footL: [turned(-0.1), turned(1.0), turned(0.5)], footR: [turned(-0.1), turned(1.0), turned(0.5)],
  armL: [turned(-0.7, 0, -0.9), turned(-1, 0.3, -0.2), turned(0.1, 0, -1.1)], armR: [turned(-0.5, 0, 0.9), turned(-1, -0.3, 0.2), turned(-0.3, 0, 1.2)],
  elbowL: [turned(-1.1), turned(-1.75), turned(-0.3)], elbowR: [turned(-1.2), turned(-1.75), turned(-0.5)], handL: [turned(0), turned(0, PI * 0.5), turned(0)], handR: [turned(0), turned(0, -PI * 0.5), turned(0)],
};
/** The hour gets on, three hundred years of it at once, and stops at one. He is on his knees by then, and looks at what it is doing to his hands. */
function withers(m, dt, u) {
  const { root, parts: p, walk: W, fighter: F, fire } = m.model;
  const { base } = F;
  const g = m.game;
  const t = clock(m);
  const joints = { base, body: p.body, head: p.head, legL: W.legs[0].hip, legR: W.legs[1].hip, kneeL: W.legs[0].knee, kneeR: W.legs[1].knee, footL: W.legs[0].foot, footR: W.legs[1].foot, armL: p.armL, armR: p.armR, elbowL: p.elbowL, elbowR: p.elbowR, handL: p.handL, handR: p.handR };
  const D = (m.withered ||= (() => {
    const R = monsterDice(m, 'years');
    return { from: Object.fromEntries(Object.entries(joints).map(([k, j]) => [k, j.quaternion.clone()])), at: base.position.clone(), bead: p.orb.visible ? p.orb.position.clone() : null, big: p.orb.scale.x, turns: -p.minute.rotation.z / TURN, dial: null, side: R() < 0.5 ? -1 : 1, R };
  })());
  const once = (key, when) => u >= when && !D[key] && (D[key] = true);

  /* How he goes down. */
  const feels = ramp(0, 0.24, u);
  const down = clamp((u - END.kneels[0]) / (END.kneels[1] - END.kneels[0]), 0, 1) ** 1.6;
  const looks = ramp(...END.looks, u);
  const k = clamp((u - END.sinks[0]) / (END.sinks[1] - END.sinks[0]), 0, 1) ** 1.8;
  const flat = smooth(clamp((u - END.sinks[0] - 0.14) / (END.sinks[1] - END.sinks[0]), 0, 1));
  for (const [q, j] of Object.entries(joints)) {
    const arm = /^(arm|elbow|hand|head)/.test(q);
    j.quaternion.copy(D.from[q]).slerp(ends[q][0], feels).slerp(ends[q][1], arm ? looks : down).slerp(ends[q][2], k);
  }
  root.position.set(0, 0, 0);
  root.rotation.set(0, 0, 0);
  const quakes = looks * (1 - k);
  p.armL.rotation.z += 0.03 * quakes * sin(t * 41);
  p.armR.rotation.z += 0.03 * quakes * sin(t * 37);
  p.body.scale.set(1, 1, 1);
  const high = lerp(1, 0.2, flat);
  base.scale.set(lerp(1, 1.14, flat), high, lerp(1, 1.14, flat));
  base.position.set(lerp(D.at.x, F.at.x, down), lerp(D.at.y, lerp(13, 11, k) * U, down) * high, lerp(D.at.z, F.at.z, down));
  m.obj.updateWorldMatrix(true, true);
  let low = 0;
  for (const { knee, foot } of W.legs) for (const [o, y, z] of [[knee, -0.6, 1.5], [foot, -ACOLYTE_BONES.sole, -1.6], [foot, -ACOLYTE_BONES.sole, 4.6], [foot, -0.6, 4.8]]) low = min(low, o.localToWorld(_v.set(0, y * U, z * U)).y - m.y);
  base.position.y -= low / (m.baseScale || 1);
  for (const d of F.drapes) {
    stirDrape(d, dt, { limbs: W.legs, fwd: 0, open: 0.7 * gatherRobe(d, placeOf(d.mesh.parent, m.obj, _n)) + 0.1 * k });
    d.mesh.scale.y *= lerp(1, 0.36, flat);
  }
  for (const [q, s] of [['L', -1], ['R', 1]]) plumb(m, `sleeve${q}`, p[`sleeve${q}`], dt, { x: 0.04 * s, stiff: 46, damp: 4.4 });

  /* His hands go, from the ends of the fingers; and the rest of him inside what he wears. */
  const old = ramp(...END.dust, u);
  for (const o of [p.handL, p.handR, ...p.bare]) o.scale.setScalar(max(0.02, 1 - old));
  for (const o of [p.handL, p.handR, ...p.bare]) o.visible = old < 0.97;

  /* The cup goes over the floor; the chain comes off with it. */
  if (once('drops', END.cup)) { root.attach(p.hand); p.hand.attach(p.chainB); }
  dropHeld(m, p.hand, dt, u, { from: END.cup, to: [0.86, 0.62], turn: 0.7, over: PI / 2, long: 0.34 });
  // It has parted: half of it is on his wrist, and goes when that does.
  if (!D.drops) chained(m.model);
  else {
    p.chainA.position.copy(at(_v, ...CHAIN.wrist).applyMatrix4(placeOf(p.elbowR, root, _m)));
    p.chainA.quaternion.slerp(_q.identity(), soon(dt, 9));
    p.chainA.scale.setScalar(1);
    p.chainB.quaternion.setFromRotationMatrix(_m.extractRotation(placeOf(p.hand, m.obj, _m))).invert();
    layAlong(m, p.chainB);
  }
  p.chainA.visible = old < 0.5;
  for (const o of p.drops) o.visible = false;

  /* Nobody is keeping the bead up. */
  if (D.bead && u < END.bead + 0.02) { p.orb.position.copy(D.bead); p.orb.scale.setScalar(D.big * (1 + 0.12 * feels * sin(t * 44))); }
  if (D.bead && u >= END.bead) {
    const T = u - END.bead;
    const y = D.bead.y - 4.9 * T * T;
    p.orb.visible = y > BEAD * U * 0.6;
    p.orb.position.set(D.bead.x, max(y, 0.01), D.bead.z);
    p.orb.scale.set(D.big * (1 - 0.6 * T), D.big * (1 + T), D.big * (1 - 0.6 * T));
    if (!p.orb.visible && once('burst', 0) && g?.fx) { m.obj.localToWorld(_v.set(D.bead.x, 0.08, D.bead.z)); g.fx.burst?.(_v.x, _v.y, _v.z, [COURT.bloodHi, COURT.blood, COURT.bloodDeep], 26, 3.4, 0.11, 0.6); }
  } else if (!D.bead) p.orb.visible = false;

  /* The hour: round and round, slower and slower, and it is one. */
  const runs = clamp((u - END.runs[0]) / (END.runs[1] - END.runs[0]), 0, 1);
  const on = 1 - (1 - runs) ** 2.2;
  p.minute.rotation.z = -(D.turns * (1 - feels) + 7 * on) * TURN;
  p.hour.rotation.z = -(on / 12) * TURN;
  const strikes = u > END.runs[1] ? exp(-(u - END.runs[1]) * 5) : 0;
  lights(fire, max(0.05, (0.9 + 0.5 * on * (1 - ramp(END.runs[1], END.runs[1] + 0.2, u)) + 1.2 * strikes) * (1 - ramp(...END.out, u))), 0.6 * strikes);
  if (u >= END.dial) rolls(m, D, u - END.dial); else p.dial.rotation.set(0.08 * strikes * sin(u * 60), 0, 0.03 * strikes * sin(u * 71));

  if (!g?.fx?.emit) return;
  if (once('knelt', END.kneels[1])) { base.getWorldPosition(_v); g.fx.dust?.(_v.x, m.y, _v.z, 10, 1.8, COURT.stone); }
  for (const { R } of monsterEvents(m, 'ashes', 80, u > END.dust[0] && u < END.sinks[1])) {
    const o = [p.handL, p.handR, p.head, p.body][(R() * 4) | 0];
    o.localToWorld(at(_v, (R() - 0.5) * 3, o === p.head ? 2 + R() * 3 : -R() * 4, (R() - 0.5) * 3 + (o === p.head ? 3 : 0)));
    g.fx.emit(_v.x, _v.y, _v.z, (R() - 0.5) * 0.9, 0.2 + R() * 0.7, (R() - 0.5) * 0.9, AGE[(R() * 4) | 0], 0.06 + R() * 0.07, 0.9 + R() * 0.5, 1.6);
  }
  if (once('fell', END.sinks[1] - 0.1)) { base.getWorldPosition(_v); g.fx.dust?.(_v.x, m.y, _v.z, 16, 2.4, AGE[0]); }
}

/** The points of it that can touch the floor, from its middle. */
const TIPS = [...Array.from({ length: 12 }, (_, i) => { const [a, L] = [(i / 12) * TURN, i === 0 ? 16.6 : i === 6 ? 13.4 : i % 3 ? 13.2 : 14.6]; return [sin(a) * L, cos(a) * L, 0]; }), [9, 9, -0.8], [-9, 9, -0.8], [9, -9, -0.8], [-9, -9, -0.8]].map(([x, y, z]) => new Vector3(x * U, y * U, z * U));
const ROLL = { falls: 0.34, rolls: 1.05, over: 1.4, still: 2.3, far: 1.05 };
const FRONT = new Vector3(0, 0, 1);
/** The dial, when there are no shoulders under it: it drops on its edge, rolls off on its thorns, goes over, and rings round on its rim till it lies. */
function rolls(m, D, T) {
  const { dial } = m.model.parts;
  if (!D.dial) { m.obj.attach(dial); D.dial = { at: dial.position.clone(), q: dial.quaternion.clone(), size: dial.scale.x }; }
  const { at: from, q } = D.dial;
  const side = D.side;
  const drop = clamp(T / ROLL.falls, 0, 1);
  const go = clamp((T - ROLL.falls * 0.8) / (ROLL.rolls - ROLL.falls * 0.8), 0, 1);
  const far = ROLL.far * (1 - (1 - go) ** 1.7);
  // How far from lying flat it is, and which way it leans while it rings round.
  const falls = clamp((T - ROLL.rolls) / (ROLL.over - ROLL.rolls), 0, 1) ** 1.8;
  const rings = clamp((T - ROLL.over) / (ROLL.still - ROLL.over), 0, 1);
  const lean = T < ROLL.over ? lerp(PI / 2, 0.3, falls) : 0.3 * (1 - rings) ** 1.3;
  const about = T < ROLL.over ? 0 : -side * TURN * 3 * rings ** 1.5;
  _w.set(sin(lean) * sin(about), cos(lean), sin(lean) * cos(about));
  dial.quaternion.setFromUnitVectors(FRONT, _w).multiply(_q.setFromAxisAngle(FRONT, -side * far / (13.4 * U)));
  if (drop < 1) dial.quaternion.copy(_p.copy(q).slerp(dial.quaternion, smooth(drop)));
  dial.position.set(from.x + side * far, 0, lerp(from.z, 0.1, go) - 0.2 * falls);
  let low = 0;
  for (const v of TIPS) low = min(low, _v.copy(v).applyQuaternion(dial.quaternion).y * D.dial.size);
  dial.position.y = drop < 1 ? max(0.012 - low, from.y - 4.9 * T * T) : 0.012 - low;
  const g = m.game;
  for (const [key, when, n] of [['lands', ROLL.falls, 8], ['lies', ROLL.over, 10]]) if (T >= when && !D[key]) { D[key] = true; dial.getWorldPosition(_v); g?.fx?.dust?.(_v.x, m.y, _v.z, n, 1.6, COURT.stone); }
}

const LOOK = {
  unit: U, bones: ACOLYTE_BONES, burns: true, fists: true, kind: ACOLYTE_KIND, held: 'cup', skirts: 'skirts', skirtTop: -1,
  weapon: { grip: 0, slide: 0, span: [0, 0] }, hem: { stiff: 40, damp: 5.5, wide: 0.24, long: true }, gait: { stride: 0.72, lift: 0.05, swing: 0.4 },
  extra(p, hang) {
    const root = p.hip.parent;
    p.dial = hang(p.body, DIAL_AT, 'dial');
    p.hour = hang(p.dial, [0, 0, 0.8], 'hour');
    p.minute = hang(p.dial, [0, 0, 1.4], 'minute');
    for (const k of ['L', 'R']) p[`sleeve${k}`] = hang(p[`elbow${k}`], [0, -1.6, 0], 'sleeve');
    // His own skin under the sleeves.
    p.bare = ['L', 'R'].map((k) => p[`elbow${k}`].children.find((o) => o.isMesh));
    p.chainA = hang(root, [0, 0, 0], 'chain');
    p.chainB = hang(root, [0, 0, 0], 'chain');
    p.orb = hang(root, [0, 0, 0], 'bead');
    p.drops = Array.from({ length: DROPS }, () => hang(root, [0, 30, 0], 'drop'));
    for (const o of p.drops) o.visible = false;
    p.gun = hang(root, [0, 0, 0], null);
    p.gun.userData.muzzle = [0, 0, 0];
  },
};
export function buildBloodAcolyte() {
  const model = buildMan(bloodAcolyteForm(), LOOK);
  model.fire.toneMapped = false;
  // For a picture of him as he is built: the blood over his palm, and his sleeves hanging.
  const still = { model, obj: model.root, t: 0, phase: 0, state: 'stand', baseScale: 1, avx: 0, avz: 0, yaw: 0, fighting: { sp: { ...CALM }, sag: { x: 0, v: 0 } } };
  for (let i = 0; i < 60; i++) { carries(still, 1 / 30, {}, { s: null, wind: 1, blow: null, draw: 0 }); hung(still, 1 / 30, { a: 0, pace: 0 }); }
  return model;
}
