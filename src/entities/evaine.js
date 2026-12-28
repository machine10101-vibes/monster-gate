import { DynamicDrawUsage, Euler, InstancedMesh, Matrix4, Object3D, Quaternion, Sphere, Vector3 } from 'three';
import { GREAT_BOSSES } from '../data/greatBosses.js';
import { GREAT_KITS } from '../data/greatKits.js';
import { after, bendy, ripple, rippling } from './adrift.js';
import { clamp, lerp, ramp, smooth, soon } from './beastMoves.js';
import { lights } from './bossFire.js';
import { clock } from './elfRig.js';
import { ANCHOR, BELL_TOP, CANDLES, CREST, CROWN_AT, CUFF, EVAINE_BONES, EVAINE_U, evaineForm, JAW_AT, REACH, SCALP, TRAIN, VEIL_LONG, WAX } from './evaineForm.js';
import { placeOf, poseFighter, strokePose } from './fighterMoves.js';
import { placed } from './handTo.js';
import { buildMan, poseMan, stance } from './man.js';
import { monsterDice, monsterEvents } from './monsterDice.js';
import { mix } from './tornBlock.js';

/**
 * How Lady Evaine, the Drowned Bride, goes about it (her body is src/entities/evaineForm.js). There is no water in the chapel, and nobody has
 * told her: she hangs in it as she hung in the lake, and her hair, her veil and her sleeves come after her as they would there. She goes the way
 * a jellyfish does: the gown opens, and shuts, and that is a step; and the anchor comes along the floor behind on its chain. A shoal of small
 * bright fish keeps her company and does whatever she does. She throws her flowers for luck, and there are hands to catch them. When the
 * wedding march strikes up the fish stand in two rows for her, and she comes up the aisle, and there is something blue in the flowers.
 * When it is over the shackle opens. She has been trying to get to the top of that water for three hundred years, and it turns out not to be far.
 */
const { sin, cos, max, min, abs, floor, hypot, atan2, PI, sqrt } = Math;
const TAU = PI * 2;
const U = EVAINE_U;
const { scale: BIG, skills: SK } = GREAT_BOSSES.evaine;
const KIT = GREAT_KITS.evaine;
/** Metres of the world, in her units. */
const units = (metres) => metres / BIG / U;

const CALM = stance({ lean: 0.04, tip: 0.05, twist: -0.1, crouch: 0, hx: 0.12, hz: 0.1, rx: -0.8, ry: 1, rz: 1, re: -0.8, rb: -1.5, ra: 0.12, lx: -0.5, ly: 0.36, lz: 0.08, le: -1.3 });
const UP = stance({ lean: 0.14, tip: 0.14, twist: 0.18, turn: 0.06, crouch: -0.03, hx: -0.02, hz: -0.08, rx: -1.2, ry: 0.6, rz: 1, re: -1.2, rb: -1.45, ra: 0.14, lx: -0.72, ly: 0.2, lz: 0.44, le: -0.95, jaw: 0.08 }, CALM);

/* What is more than a coil and a stroke. */
/** It has gone up out of her hand, and she watches it; and holds up the light to see who has it. */
const THROWN = stance({ lean: -0.06, tip: -0.04, twist: -0.1, crouch: -0.05, hx: -0.3, hy: 0, rx: -1.5, ry: 0.6, rz: 1.3, re: -0.8, rb: -1.5, lx: -1.5, lz: 0.6, le: -0.3 }, UP);
/** She stands as she was told to stand, and waits for the music. */
const WAITS = stance({ lean: 0, tip: 0, twist: 0, turn: 0, crouch: 0.08, hx: 0.3, hz: 0, rx: -0.6, rz: 0.4, ry: 0.5, re: -1.3, rb: -1.55, lx: -0.62, ly: 0.5, lz: 0, le: -1.35, jaw: 0 }, UP);

/* What she gets up to by herself, by how far into it she is, 0 to 1. */
/** Over her shoulder; and it is a while before it comes down. */
export const LUCK = { cocks: 0.2, goes: 0.3, comes: 0.76 };
/** They are left to hang there; the hand is held out for the ring; it is looked at, both sides. */
const RING = { lets: 0.16, out: 0.3, looks: 0.46, back: 0.7, has: 0.82 };

export const EVAINE_KIND = {
  calm: CALM, up: UP,
  run: { tip: 0.6, lean: 0.62, crouch: 0.01, hx: -0.1, rx: -1.95, rz: 0.24, re: -0.24, rb: -1.1, lx: -1.5, ly: 0, lz: 0.3, le: -0.5 },
  habits: [
    (C) => { const u = C.into; const up = ramp(LUCK.cocks, LUCK.goes, u) * (1 - ramp(0.4, 0.5, u)); const low = 1 - ramp(LUCK.cocks, LUCK.goes, u); return { lean: 0.06 + 0.1 * low - 0.16 * up, hx: 0.2 * low - 0.4 * (1 - low) + 0.5 * ramp(0.6, 0.8, u), hy: 0.2 * (1 - low), lx: lerp(-0.9, 0.24, low * ramp(0.04, LUCK.cocks, u)) - 1.9 * up, ly: 0, lz: 0.2, le: -0.5 - 0.7 * up - 0.3 * ramp(0.6, 0.76, u), twist: 0.16 }; },
    (C) => { const u = C.into; const turned = ramp(RING.looks, RING.looks + 0.06, u); const back = ramp(RING.back, RING.has, u); return { lean: 0.02, twist: 0.12, hx: 0.16 + 0.12 * turned, hy: 0.26, hz: -0.14, lx: lerp(-1.32, -0.6, back), ly: 0, lz: 0.26 * (1 - back), le: lerp(-0.2 - 0.5 * turned, -1.2, back), lw: -0.3 }; },
    () => ({ twist: -0.5, turn: -0.3, hx: -0.12, hy: -0.7, hz: 0.06, crouch: -0.06, lean: -0.02, rx: -1.7, ry: 0.5, rz: 1.1, re: -0.5, lx: -0.6, lz: 0.1, le: -1.5 }),
  ],
  blows: {
    wail: [
      stance({ lean: -0.34, tip: -0.12, twist: 0, turn: 0, crouch: -0.09, hx: -0.5, hz: 0, rx: 0.4, rz: 1.05, re: -0.9, rb: -1.6, lx: 0.4, ly: 0, lz: 1.05, le: -0.8, jaw: 0.06 }, UP),
      stance({ lean: 0.52, tip: 0.16, twist: 0, turn: 0, crouch: 0.03, hx: -0.36, hz: 0, rx: -0.5, rz: 1.2, re: -0.5, rb: -1.2, lx: -0.4, ly: 0, lz: 1.3, le: -0.6, jaw: 0.5 }, UP), { swing: 0.2, late: 0, past: 0, hold: 0.62, back: 0.7 },
    ],
    trainsweep: [
      stance({ lean: 0.12, tip: 0.02, twist: -0.5, turn: -0.4, crouch: 0.05, hx: 0.1, hy: 0.6, hz: 0, rx: -1.1, rz: 0.1, re: -1.5, rb: -1.4, lx: -0.9, ly: 0.4, lz: 0, le: -1.5, jaw: 0.1 }, UP),
      stance({ lean: -0.06, tip: -0.06, roll: -0.12, twist: 0.2, turn: 0.1, crouch: -0.04, hx: -0.1, hy: -0.3, hz: 0, rx: -0.4, rz: 1.5, re: -0.2, rb: -0.7, lx: -0.4, ly: 0, lz: 1.5, le: -0.2, jaw: 0.2 }, UP), { swing: 0.3, late: 0, past: 0.02, hold: 0.36, back: 0.7 },
    ],
    // Up with her arms, and all of it down on top of whoever is there.
    undertow: [
      stance({ lean: -0.16, tip: -0.08, twist: 0, turn: 0, crouch: -0.12, hx: -0.4, hz: 0, rx: -2.5, rz: 0.6, re: -0.3, rb: -1.6, lx: -2.5, ly: 0, lz: 0.6, le: -0.3, jaw: 0.1 }, UP),
      stance({ lean: 0.5, tip: 0.1, twist: 0, turn: 0, crouch: 0.3, hx: -0.3, hz: 0, rx: -0.8, ry: 0.5, rz: 0.9, re: -1.5, rb: -1.3, lx: -0.7, ly: 0.2, lz: 0.2, le: -1.9, jaw: 0.3 }, UP), { swing: 0.24, late: 0, past: 0.02, hold: 0.5, back: 0.8 },
    ],
    drownedhands: [
      stance({ lean: 0.2, tip: 0.06, twist: 0.24, turn: 0.06, crouch: 0.06, hx: 0.14, hz: 0, rx: -0.9, rz: 0.3, re: -0.8, rb: -1.5, lx: 0.7, ly: 0, lz: 0.2, le: -0.35, jaw: 0 }, UP),
      stance({ lean: -0.16, tip: -0.08, twist: -0.24, turn: -0.06, crouch: -0.08, hx: -0.4, hz: 0, rx: -1.2, ry: 0.6, rz: 1.2, re: -0.9, rb: -1.5, lx: -2.6, ly: 0, lz: 0.3, le: -0.2, jaw: 0.1 }, UP), { swing: 0.18, late: 0, past: 0, hold: 0.4, back: 0.7 },
    ],
    weddingmarch: [
      WAITS,
      stance({ lean: 0.74, tip: 0.66, twist: 0.5, turn: 0.1, crouch: 0.08, fwd: 0.1, hx: -0.3, hy: 0, hz: 0, rx: 0.5, rz: 0.7, re: -0.4, rb: -1.2, lx: -1.9, ly: 0, lz: 0.02, le: -0.12, jaw: 0.4 }, UP), { swing: 0.18, late: 0, past: 0.02, hold: 0.5, back: 0.8 },
    ],
  },
  stagger: stance({ lean: -0.26, tip: -0.3, twist: 0.2, roll: 0.14, crouch: -0.02, hx: 0.5, hy: 0.3, hz: 0.3, rx: -1.3, rz: 0.8, re: -0.3, rb: -1.1, lx: -1.5, ly: 0, lz: 0.7, le: -0.3 }, UP),
  beat: { every: 5, breaths: 0.6 },
};
/** When, through the windup, the flowers leave her hand; and when she has some again, from the landing. */
export const TOSS = { goes: 0.46, watch: 0.62, home: 1.2 };
/** How much of it she stands and waits for. */
const MUSIC = 0.72;
export function evaineTrack(stand, s, wind, blow) {
  const k = clamp(1 + s / wind, 0, 1);
  const { blows } = EVAINE_KIND;
  if (blow === 'drownedhands') {
    // It goes up in the middle of the windup, and there is a while to wait.
    const at = TOSS.goes * wind;
    if (k < TOSS.watch) return strokePose(stand, blows.drownedhands, k * wind - at, at);
    if (s < 1.4) return mix(mix(blows.drownedhands[1], THROWN, ramp(TOSS.watch, 0.86, k)), stand, ramp(0.8, 1.4, s));
  }
  if (blow === 'weddingmarch' && s < 0 && k < MUSIC) return mix(stand, WAITS, ramp(0, 0.3, k));
  return null;
}

/* ------------------------------------------------------------ what she keeps in mind ------------------------------------------------------------ */

/** How far she has gone over to the habit `n`, 0 to 1. */
const habitOf = (m, n) => (m.fighting?.one === EVAINE_KIND.habits[n] ? min(1, m.fighting.habit || 0) : 0);
/** The same for what begins and ends by itself: all of the way, for as long as she is at it at all. */
const doing = (m, n) => min(1, habitOf(m, n) * 8);
const raging = (m) => !!(m.enraged || m.hp < m.maxHp / 2);
const bodyOf = (m) => (m.evaine ||= { flow: {}, high: null, ax: 0, az: 0, ayaw: 0, sunk: false, ran: 0, drag: 0, aims: null, from: null, light: 0.9 });

const _m = new Matrix4();
const _n = new Matrix4();
const _q = new Quaternion();
const _r = new Quaternion();
const _e = new Euler();
const [_v, _w, _t, _s, _a, _b, _c, _d, _x, _y] = Array.from({ length: 10 }, () => new Vector3());
const ONE = new Vector3(1, 1, 1);
const UPWARD = new Vector3(0, 1, 0);
const at = (o, x, y, z) => o.set(x * U, y * U, z * U);
const on = (m, o, v, x, y, z) => placed(m, o, v, x * U, y * U, z * U);
const nothing = (o, i) => o.setMatrixAt(i, _m.makeScale(0.001, 0.001, 0.001).setPosition(0, 1, 0));
const turnOf = (m, o, out) => out.setFromRotationMatrix(_m.extractRotation(placeOf(o, m.model.root, _n)));
const wrap = (a) => a - Math.round(a / TAU) * TAU;

/* ------------------------------------------------------------ how she goes ------------------------------------------------------------ */

/** How far shut the gown is, `e` of the way through a stroke of it: it shuts all at once, and opens for the rest of it. */
export const shut = (e) => { const q = ((e % 1) + 1) % 1; return q < 0.3 ? smooth(q / 0.3) : 1 - smooth((q - 0.3) / 0.7); };
/** Once round, for the sweep of it: from when, seconds from the landing, until when. */
export const ROUND = [-0.34, 0.42];
const spun = (s) => { const q = clamp((s - ROUND[0]) / (ROUND[1] - ROUND[0]), 0, 1); return TAU * (q * q * (3 - 2 * q)); };

function floats(m, dt, C, { s, blow, k }) {
  const { parts: p } = m.model;
  const B = bodyOf(m);
  const T = clock(m);
  const { pace, run } = C;
  const e = C.a / TAU;
  const h = p.hip;
  const slow = 1 - 0.55 * pace;
  h.position.y += U * ((1.3 * sin(T * 0.9) + 0.6 * sin(T * 0.53 + 1)) * slow + pace * (1.4 + 2.1 * sin((e - 0.2) * TAU)));
  h.position.z += U * pace * 1.6 * sin((e - 0.12) * TAU);
  h.position.x += U * 1.2 * sin(T * 0.41) * slow;
  h.rotation.x += pace * (0.09 - 0.03 * run) * cos((e - 0.1) * TAU) + 0.03 * sin(T * 0.7);
  h.rotation.z += 0.05 * sin(T * 0.6 + 0.4) * slow;
  h.rotation.y += 0.06 * sin(T * 0.37 + 2) * slow;
  // Struck, she goes back a long way for a little blow, and comes to the end of the chain.
  const hurt = clamp(C.hk, 0, 1);
  const [hf, hs] = m.flashDir ? [m.flashDir.x * sin(m.yaw) + m.flashDir.z * cos(m.yaw), m.flashDir.x * cos(m.yaw) - m.flashDir.z * sin(m.yaw)] : [-1, 0];
  const push = after(B.flow, 'push', hurt * hf * 9, 46, 6, dt);
  const aside = after(B.flow, 'aside', hurt * hs * 9, 46, 6, dt);
  h.position.z += push * U;
  h.position.x += aside * U;
  h.rotation.x += clamp(push * 0.03, -0.3, 0.3);
  h.rotation.z -= clamp(aside * 0.03, -0.3, 0.3);
  if (s != null && blow === 'trainsweep') h.rotation.y += spun(s);
  if (s != null && blow === 'wail' && s > -0.05) {
    // It shakes her.
    const by = 1 - ramp(0.5, 0.9, s);
    p.head.rotation.z += 0.07 * by * sin(T * 41);
    p.jaw.rotation.x += 0.05 * by * sin(T * 53);
  }
  // Her arms are lighter than they were.
  const calm = s == null ? 1 : 0.25;
  p.armR.rotation.z += 0.05 * calm * sin(T * 0.8 + 1);
  p.armL.rotation.z -= 0.07 * calm * (1 + sin(T * 0.7 + 2.2));
  p.elbowL.rotation.x += 0.08 * calm * sin(T * 0.6);
  /* How the water goes past her: forward, to the side, up; the ends of everything come after. */
  const f = clamp(((m.avx || 0) * sin(m.yaw) + (m.avz || 0) * cos(m.yaw)) / 3.5, -1.2, 1.8);
  const a = clamp(((m.avx || 0) * cos(m.yaw) - (m.avz || 0) * sin(m.yaw)) / 3.5, -1.2, 1.2);
  const high = h.position.y / U;
  const rise = dt > 0 && B.high != null ? clamp((high - B.high) / dt / 40, -1.5, 1.5) : 0;
  B.high = high;
  B.f = after(B.flow, 'f', f + 0.5 * f * sin((e - 0.05) * TAU) * pace - push * 0.06, 30, 7, dt);
  B.a = after(B.flow, 'a', a - aside * 0.06, 30, 7, dt);
  B.r = after(B.flow, 'r', rise, 30, 7, dt);
  B.y = after(B.flow, 'y', clamp((m.yawRate || 0) * 0.3, -1, 1) + (s != null && blow === 'trainsweep' && s > ROUND[0] && s < ROUND[1] ? 1.2 : 0), 24, 6, dt);
  B.k = k;
}

/** The candlestick is held up, whatever her arm is doing: `rb` is how far from level (-PI / 2: straight up), and `ra` how far out from her. */
function upholds(m) {
  const { parts: p, fighter: F } = m.model;
  if (!F.weapon) return;
  const { rb, ra } = m.fighting.sp;
  _r.setFromEuler(_e.set(rb + PI / 2, 0, -ra));
  p.hand.quaternion.copy(turnOf(m, p.elbowR, _q).invert()).multiply(_r);
  _e.setFromQuaternion(p.hand.quaternion, 'XZY');
  p.handR.rotation.set(clamp(_e.x - PI / 2, -0.75, 0.75), _e.y * 0.5, clamp(_e.z, -0.5, 0.5), 'XZY');
  _e.order = 'XYZ';
}

/** Her legs only come along: a slow kick in them, and the one of them goes where the chain does. */
function legs(m, dt, C, { s, blow }) {
  const { parts: p, walk: W } = m.model;
  const B = bodyOf(m);
  const T = clock(m);
  const { pace, run, a } = C;
  // Where there is not the room for them under her, they are folded up behind.
  const room = p.hip.position.y / U - 1;
  const tuck = clamp((31 * cos(min(1.4, abs(p.hip.rotation.x))) - room) / 15, 0, 1);
  B.tuck = (B.tuck || 0) + (tuck - (B.tuck || 0)) * soon(dt, 16);
  const trail = 0.12 + 0.1 * pace - 0.12 * run - (B.r || 0) * 0.1 + (B.f || 0) * 0.05;
  const kneels = B.tuck;
  W.legs.forEach((L, i) => {
    const side = i ? 1 : -1;
    const kick = (0.05 + 0.13 * pace) * sin(a + i * PI * 0.8 - 0.6) + 0.06 * sin(T * 0.8 + i * 2);
    const hang = i ? 0 : clamp(B.pull || 0, 0, 1);
    L.hip.rotation.set(lerp(trail + kick, -0.9, kneels) + 0.3 * hang * (B.back || 0), 0, side * (0.03 + 0.03 * sin(T * 0.5 + i)) + 0.24 * hang * (B.out || 0));
    L.knee.rotation.set(lerp(0.24 + 0.1 * sin(T * 0.7 + i * 1.7) + 0.16 * pace * (1 + sin(a + i * PI * 0.8 + 0.6)), 2.2, kneels) * (1 - 0.6 * hang), 0, 0);
    L.foot.rotation.set(0.8 + 0.14 * sin(T * 0.6 + i), 0, 0);
  });
  if (s != null && blow === 'wail') for (const L of W.legs) L.hip.rotation.x += 0.2 * sin(clamp(s + 0.2, 0, 1) * PI);
}

/* ------------------------------------------------------------ cloth and hair ------------------------------------------------------------ */

const upTo = (v) => clamp(v, 0, 1);
const GOWN_BENDS = (() => {
  const h = (y) => upTo((BELL_TOP - y) / 30);
  const round = (x, z, by, out) => { const r = max(0.1, hypot(x, z)); out[0] = (x / r) * by; out[2] = (z / r) * by; };
  return [
    (x, y, z, out) => { out[2] = 10 * h(y) ** 1.5; }, (x, y, z, out) => { out[0] = 10 * h(y) ** 1.5; }, (x, y, z, out) => round(x, z, 10 * h(y) ** 1.3, out),
    ...rippling((x, y, z, out) => { round(x, z, h(y), out); return -7 * h(y); }), ...rippling((x, y, z, out) => { round(x, z, h(y) ** 1.6, out); return 4 * atan2(x, z) - 2.4 * h(y); }),
  ];
})();
const CUFF_BENDS = (() => {
  const h = (y) => upTo((CUFF.top - y) / (CUFF.top - CUFF.low));
  return [(x, y, z, out) => { out[2] = 10 * h(y) ** 1.4; }, (x, y, z, out) => { out[0] = 10 * h(y) ** 1.4; }, ...rippling((x, y, z, out) => { out[2] = h(y) ** 1.2; out[0] = 0.4 * h(y) * Math.sign(x); return -6 * h(y); })];
})();
const HAIR_BENDS = (() => {
  const h = (x, y, z) => upTo((hypot(x - SCALP[0], y - SCALP[1], z - SCALP[2]) - 4.4) / 19);
  return [
    (x, y, z, out) => { out[2] = 10 * h(x, y, z) ** 1.3; }, (x, y, z, out) => { out[0] = 10 * h(x, y, z) ** 1.3; }, (x, y, z, out) => { out[1] = 10 * h(x, y, z) ** 1.3; },
    ...rippling((x, y, z, out) => { const k = h(x, y, z); out[0] = k; out[2] = 0.5 * k; return -5.6 * k + 1.4 * atan2(x, z); }),
  ];
})();
const VEIL_BENDS = (() => {
  const h = (y, z) => upTo(hypot(y - 8, z + 2.6) / VEIL_LONG);
  return [
    (x, y, z, out) => { out[1] = 10 * h(y, z) ** 1.3; }, (x, y, z, out) => { out[0] = 10 * h(y, z) ** 1.3; }, (x, y, z, out) => { out[2] = 10 * h(y, z) ** 1.3; },
    ...rippling((x, y, z, out) => { const k = h(y, z); out[1] = 0.75 * k; out[2] = -0.66 * k; return -7 * k + 0.12 * x; }),
  ];
})();
const TRAIN_BENDS = (() => {
  const h = (z) => upTo(-z / TRAIN.long);
  const free = (z) => ramp(0.14, 0.5, h(z));
  return [
    (x, y, z, out) => { out[0] = 10 * h(z) ** 2; }, ...rippling((x, y, z, out) => { out[1] = free(z); return -11 * h(z) + 0.08 * x; }), (x, y, z, out) => { out[1] = free(z); }, (x, y, z, out) => { out[1] = 10 * h(z) ** 2; },
  ];
})();

/** All that there is of her that has never stopped moving. */
function streams(m, dt, C, { s, blow, k }) {
  const { parts: p } = m.model;
  const B = bodyOf(m);
  const T = clock(m);
  const { pace, run } = C;
  const [f, a, r, y] = [B.f, B.a, B.r, B.y];
  const hot = raging(m) ? 1 : 0;
  const J = B.flow;
  const g = p.gownMesh.morphTargetInfluences;
  const e = C.a / TAU;
  const closed = shut(e);
  const spin = s != null && blow === 'trainsweep' ? ramp(ROUND[0], 0, s) * (1 - ramp(ROUND[1], ROUND[1] + 0.5, s)) : 0;
  const bows = s != null && blow === 'undertow' ? (s < 0 ? ramp(-0.2, 0, s) : 1 - ramp(0.5, 1.1, s)) : 0;
  const screams = s != null && blow === 'wail' ? (s < 0 ? 0 : 1 - ramp(0.5, 1, s)) : 0;
  const draws = s != null && s < 0 && (blow === 'wail' || blow === 'undertow') ? ramp(0.1, 0.9, k) : 0;
  const goes = s != null && blow === 'weddingmarch' && s > -0.1 ? 1 - ramp(0.4, 0.9, s) : 0;
  /* The gown: how far it stands open. */
  const open = lerp(0.12 + 0.07 * sin(T * 0.9 - 0.8), 0.72 * (1 - closed) - 0.24 * closed, pace * (1 - 0.3 * run)) - 0.12 * r + 0.5 * spin + 0.75 * bows - 0.16 * draws;
  g[2] = clamp(after(J, 'open', open, 90, 13, dt), -0.24, 0.9);
  g[0] = clamp(after(J, 'gz', -0.3 * f - 0.25 * goes + 0.35 * screams, 22, 6, dt), -0.9, 0.7);
  g[1] = clamp(after(J, 'gx', -0.3 * a - 0.14 * y, 22, 6, dt), -0.7, 0.7);
  ripple(p.gownMesh, 3, 0.55 + 0.5 * pace + 0.5 * screams, T * 2.1 + C.a);
  ripple(p.gownMesh, 5, 0.9 + 0.5 * spin, T * 1.3);
  // It is never longer than there is room for.
  const lie = p.hip.rotation.x;
  const need = 33 * abs(cos(lie)) + 11 * abs(sin(lie));
  const fits = clamp((p.hip.position.y / U - 0.3) / need, 0.3, 1);
  p.gown.scale.y = fits;
  /* Her hair, that stands up: it lies back as she goes, and comes over her face when she stops. */
  const hz = after(J, 'hz', -0.75 * f - 0.5 * goes + 0.9 * screams - 0.5 * draws + 0.1 * sin(T * 0.5), 15, 4.2, dt);
  const hx = after(J, 'hx', -0.5 * a - 0.45 * y + 0.12 * sin(T * 0.43 + 1), 15, 4.2, dt);
  const hy = after(J, 'hy', -0.55 * r - 0.35 * abs(f) - 0.4 * goes + 0.35 * bows + 0.12 * sin(T * 0.61), 15, 4.2, dt);
  const hair = p.hairMesh.morphTargetInfluences;
  hair[0] = clamp(hz, -1.5, 1.2);
  hair[1] = clamp(hx, -1.1, 1.1);
  hair[2] = clamp(hy, -1.3, 0.6);
  ripple(p.hairMesh, 3, 1.5 + 0.7 * hot + 1.4 * screams, T * (1.5 + 0.4 * hot) + C.a * 0.5);
  const veil = p.veilMesh.morphTargetInfluences;
  veil[0] = clamp(after(J, 'vy', 0.75 * abs(f) - 0.7 * r + 0.6 * goes + 0.5 * bows + 0.4 * spin + 0.16 * sin(T * 0.7 + 2), 12, 3.8, dt), -0.7, 1.7);
  veil[1] = clamp(after(J, 'vx', -0.6 * a - 0.7 * y + 0.2 * sin(T * 0.39), 12, 3.8, dt), -1.4, 1.4);
  veil[2] = clamp(after(J, 'vz', -0.3 * f + 0.7 * screams - 0.3 * goes, 12, 3.8, dt), -0.8, 0.9);
  ripple(p.veilMesh, 3, 1.5 + 0.8 * pace + 1.2 * screams, T * 1.9 + C.a);
  for (const [i, o] of p.cuffs.entries()) {
    const q = o.morphTargetInfluences;
    const side = i ? 1 : -1;
    q[0] = clamp(after(J, `c${i}`, 0.28 * r - 0.2 * f + 0.1 * sin(T * 0.8 + i), 20, 5, dt), -0.7, 0.7);
    q[1] = clamp(after(J, `d${i}`, -0.3 * a - 0.2 * y + 0.3 * side * spin, 20, 5, dt), -0.7, 0.7);
    ripple(o, 2, 0.7, T * 1.6 + i * 2);
  }
  trails(m, dt, C, { s, blow, spin, goes });
}

/** How far out from the middle of her the end of the train goes when she takes the floor with it. */
export const SWEEPS = units(SK.trainsweep.r);
/** The train: sewn to the small of her back, and the rest of it on the floor behind, wherever that is. */
function trails(m, dt, C, { s, blow, spin, goes }) {
  const { parts: p } = m.model;
  const B = bodyOf(m);
  const T = clock(m);
  on(m, p.hip, _a, 0, 0.6, TRAIN.from);
  const o = p.train;
  o.position.set(_a.x, 0, _a.z);
  const turned = s != null && blow === 'trainsweep' ? spun(s) : 0;
  // It comes round after her, and is still coming when she has stopped.
  const lag = s != null && blow === 'trainsweep' ? 0.9 * sin(clamp((s - ROUND[0]) / (ROUND[1] + 0.3 - ROUND[0]), 0, 1) * PI) : 0;
  o.rotation.y = after(B.flow, 'ty', 0.5 * (p.hip.rotation.y - turned) - 0.24 * B.y * (turned ? 0 : 1), 16, 5, dt) + turned - lag;
  const long = lerp(1, SWEEPS / (TRAIN.long + 1), spin) * (1 + 0.1 * clamp(B.f, 0, 1.4) + 0.25 * goes);
  o.scale.set(1 + 0.35 * spin, max(0.1, _a.y / (TRAIN.high * U)), long);
  const q = p.trainMesh.morphTargetInfluences;
  q[0] = clamp(after(B.flow, 'tx', -0.7 * B.y * (turned ? 0 : 1) - 0.4 * B.a + 0.24 * sin(T * 0.4), 12, 4, dt) - 1.1 * lag, -1.8, 1.8);
  const high = 0.7 + 0.9 * C.pace + 2.2 * spin + 1.6 * goes;
  ripple(p.trainMesh, 1, high, T * 1.7 + C.a);
  q[3] = high;
  q[4] = 0.7 * sin(spin * PI);
}

/* ------------------------------------------------------------ the anchor ------------------------------------------------------------ */

/** How many links there are to it; and how far off it can be before it has to come too. */
export const LINKS = 13;
const CHAIN = LINKS * 2.45;
export const SLACK = 23;
/** Where it lies, when nobody has moved it yet, and which way it points. */
const LIES = [-10, 5, 1.9];
/** What pulls on it is under her ankle, and a little to that side of her: it does not lie on the train. */
const BESIDE = 7;

function anchors(m) {
  const { parts: p } = m.model;
  const B = bodyOf(m);
  const w = m.baseScale || 1;
  const yaw = m.yaw || 0;
  const [sn, cs] = [sin(yaw), cos(yaw)];
  const [X, Z] = [m.x || 0, m.z || 0];
  on(m, p.shackle, _a, 0, 0, -2.4);
  const [lx, lz] = [_a.x - BESIDE * U, _a.z];
  const qx = X + (lx * cs + lz * sn) * w;
  const qz = Z + (-lx * sn + lz * cs) * w;
  const long = SLACK * U * w;
  let [dx, dz] = [qx - B.ax, qz - B.az];
  let far = hypot(dx, dz);
  if (!B.sunk || far > long * 6) {
    B.sunk = true;
    const [ix, iz] = [LIES[0] * U, LIES[1] * U];
    B.ax = X + (ix * cs + iz * sn) * w;
    B.az = Z + (-ix * sn + iz * cs) * w;
    B.ayaw = yaw + LIES[2];
    [dx, dz] = [qx - B.ax, qz - B.az];
    far = hypot(dx, dz);
  }
  let moved = 0;
  if (far > long) {
    moved = far - long;
    B.ax += (dx / far) * moved;
    B.az += (dz / far) * moved;
    // The ring of it comes round to her first, and then the rest.
    B.ayaw += wrap(atan2(dx, dz) - B.ayaw) * min(1, moved / (12 * U * w));
    B.ran += moved / (U * w);
  }
  B.pull = ramp(0.75, 1, far / long);
  const [ex, ez] = [B.ax - X, B.az - Z];
  const o = p.anchor;
  o.position.set((ex * cs - ez * sn) / w, 0, (ex * sn + ez * cs) / w);
  o.rotation.y = B.ayaw - yaw;
  // It does not slide so much as skip.
  const hop = moved > 0 ? min(1, moved / (U * w) / 1.2) : 0;
  B.drag += (hop - B.drag) * 0.3;
  o.position.y = 1.5 * U * abs(sin(B.ran * 0.23)) * B.drag;
  o.rotation.x = -0.09 * abs(sin(B.ran * 0.23 + 0.7)) * B.drag;
  _b.set(0, 1.1 * U, ANCHOR.ring * U).applyEuler(o.rotation).add(o.position);
  const reach = max(0.01, hypot(_b.x - _a.x, _b.z - _a.z));
  B.back = -(_b.z - _a.z) / reach;
  B.out = (_b.x - _a.x) / reach;
  chain(m, _a, _b);
}
/** The chain, from her ankle at `from` to the ring at `to`: what there is over of it lies on the floor. */
const LAYS = Array.from({ length: 41 }, () => new Vector3());
const LONGS = new Float32Array(LAYS.length);
function chain(m, from, to) {
  const o = m.model.links;
  o.visible = true;
  const span = max(0.01, from.distanceTo(to) / U);
  const over = sqrt(max(0, CHAIN * CHAIN - span * span));
  const [sx, sz] = [-(to.z - from.z) / (span * U), (to.x - from.x) / (span * U)];
  const last = LAYS.length - 1;
  LAYS.forEach((v, i) => {
    const t = i / last;
    v.lerpVectors(from, to, t);
    v.y = max(0.5 * U, v.y - 0.62 * over * U * 4 * t * (1 - t));
    const snake = 0.16 * over * U * sin(t * TAU);
    v.x += sx * snake;
    v.z += sz * snake;
    LONGS[i] = i ? LONGS[i - 1] + v.distanceTo(LAYS[i - 1]) : 0;
  });
  // As many links to a yard of it as to any other.
  for (let i = 0, n = 0; i < LINKS; i++) {
    const w = ((i + 0.5) / LINKS) * LONGS[last];
    while (n < last - 1 && LONGS[n + 1] < w) n++;
    _d.copy(LAYS[n + 1]).sub(LAYS[n]);
    _c.copy(LAYS[n]).addScaledVector(_d, (w - LONGS[n]) / max(1e-6, LONGS[n + 1] - LONGS[n]));
    _q.setFromUnitVectors(_x.set(0, 0, 1), _d.normalize()).multiply(_r.setFromAxisAngle(_x, i % 2 ? PI / 2 : 0));
    // (On edge, or on its end, a link stands higher off the floor.)
    _c.y = max(_c.y, ((i % 2 ? 1.34 : 0.62) + 2.2 * abs(_d.y)) * U);
    o.setMatrixAt(i, _m.compose(_c, _q, ONE));
  }
  o.instanceMatrix.needsUpdate = true;
}

/* ------------------------------------------------------------ what she holds ------------------------------------------------------------ */

/** The five flames: they burn straight up, whatever becomes of the candlestick, and point the way she is going. */
function burns(m, { s }, live = [1, 1, 1, 1, 1]) {
  const B = bodyOf(m);
  const T = clock(m);
  const o = m.model.flames;
  const hot = (raging(m) ? 1.35 : 1) * (s != null && s < 0 ? 1 + 0.3 * (B.k || 0) : 1);
  _e.set(0.5 * clamp(B.f || 0, -1, 1.4), 0, -0.5 * clamp(B.a || 0, -1, 1));
  for (let i = 0; i < 5; i++) {
    if (live[i] < 0.02) { nothing(o, i); continue; }
    const [x, y, z] = CANDLES[i];
    on(m, m.model.parts.hand, _v, x, y + WAX[i] + 0.2, z);
    _q.setFromEuler(_e).multiply(_r.setFromEuler(FLICKS.set(0.09 * sin(T * 3.1 + i * 2), T * 0.6 + i, 0.09 * sin(T * 2.7 + i))));
    const tall = hot * live[i] * (1 + 0.12 * sin(T * 5.3 + i * 1.9) + 0.06 * sin(T * 11 + i));
    o.setMatrixAt(i, _m.compose(_v, _q, _s.set(live[i], tall, live[i])));
  }
  o.visible = true;
  o.instanceMatrix.needsUpdate = true;
}
const FLICKS = new Euler();

/** In her fist: where they are, and which way up. */
function inHand(m, place, q) {
  const { parts: p } = m.model;
  on(m, p.handL, place, 0, 0, 0);
  turnOf(m, p.handL, q).multiply(_r.setFromAxisAngle(_x.set(1, 0, 0), PI / 2));
}
function flowers(m, dt, C, { s, wind, blow, k }) {
  const { parts: p } = m.model;
  const B = bodyOf(m);
  const T = clock(m);
  const o = p.flowers;
  let size = 1;
  inHand(m, o.position, o.quaternion);
  const [luck, ring] = [doing(m, 0), doing(m, 1)];
  if (luck > 0 && C.into > LUCK.goes && C.into < LUCK.comes) {
    // Up, over, and round behind her; and then it comes down again as slowly as anything does.
    const t = (C.into - LUCK.goes) / (LUCK.comes - LUCK.goes);
    o.position.add(at(_v, 9 * sin(t * PI), 34 * sin(PI * t ** 0.6), -26 * sin(PI * t ** 0.9)));
    o.quaternion.premultiply(_q.setFromAxisAngle(_v.set(1, 0.3, 0).normalize(), -TAU * smooth(t)));
  }
  if (ring > 0) {
    const w = ramp(RING.lets, RING.out, C.into) * (1 - ramp(RING.back, RING.has, C.into));
    at(_v, 3 + 0.8 * sin(T * 0.7), p.hip.position.y / U + 2 + 1.2 * sin(T * 1.1), 16 + p.hip.position.z / U);
    o.position.lerp(_v, w);
    o.quaternion.slerp(_q.setFromEuler(_e.set(0.4 + 0.2 * sin(T * 0.8), T * 0.5, 0.2 * sin(T * 0.6))), w);
  }
  if (s != null && blow === 'drownedhands') {
    aim(m);
    const t = (1 + s / wind - TOSS.goes) / (1.03 - TOSS.goes);
    if (t > 0 && s < TOSS.home) {
      const [x, z] = B.aims[CATCHES];
      at(_b, 0, REACH - 1 - 30 * sinks(s, CATCHES), 0).setX(x).setZ(z);
      if (t < 1) {
        o.position.lerp(_b, t);
        o.position.y += 1.15 * sin(t * PI) ** 0.9;
        o.quaternion.premultiply(_q.setFromAxisAngle(_v.set(z, 0, -x).normalize(), TAU * 1.5 * t));
      } else {
        o.position.copy(_b);
        o.quaternion.setFromEuler(_e.set(0.2 * sin(T * 6), 0, 0.2 * sin(T * 5)));
      }
    }
    // (Those are gone. There are more where they came from.)
    if (s >= TOSS.home) size = ramp(TOSS.home, TOSS.home + 0.4, s);
  }
  o.visible = size > 0.02;
  o.scale.setScalar(max(0.02, size));
  // And what was in them.
  const out = s != null && blow === 'weddingmarch' ? (s < 0 ? ramp(MUSIC - 0.04, 0.94, k) : 1 - ramp(0.7, 1.1, s)) : 0;
  p.blue.visible = out > 0.02;
  p.blue.position.y = lerp(-4, 9, out) * U;
  p.blue.scale.setScalar(max(0.05, lerp(0.4, 1.35, out)));
  if (out > 0.01) {
    // It is held out straight before her.
    o.quaternion.slerp(_q.setFromUnitVectors(UPWARD, _v.set(0, 0.16, 1).normalize()), out * (s < 0 ? ramp(0.8, 1, k) : 1));
  }
}

/* ------------------------------------------------------------ who is under the floor ------------------------------------------------------------ */

/** Four to each of the six places she means; and which of the places the flowers go to. */
export const FOUR = 4;
const CATCHES = 0;
const RISES = 0.16;
function aim(m) {
  const B = bodyOf(m);
  if (B.aims) return;
  const w = m.baseScale || 1;
  const [sn, cs] = [sin(m.yaw || 0), cos(m.yaw || 0)];
  B.aims = KIT.spots('drownedhands', m.x || 0, m.z || 0, m.yaw || 0).map((c) => { const [dx, dz] = [c.x - (m.x || 0), c.z - (m.z || 0)]; return [(dx * cs - dz * sn) / w, (dx * sn + dz * cs) / w]; });
}
/** How far down those of place `i` still are: 1 when there is nothing to see of them. */
const sinks = (s, i) => 1 - ramp(-RISES + 0.02 * i, 0.06 + 0.02 * i, s) * (1 - ramp(0.8 + 0.05 * i, 1.24 + 0.05 * i, s));
function hands(m, { s, blow }) {
  const o = m.model.grasps;
  const B = bodyOf(m);
  const T = clock(m);
  const there = s != null && blow === 'drownedhands' && s > -RISES && s < 1.55;
  if (s == null || blow !== 'drownedhands') B.aims = null;
  o.visible = there;
  if (!there) return;
  const wide = units(SK.drownedhands.r) * 0.5;
  B.aims.forEach(([x, z], i) => {
    for (let j = 0; j < FOUR; j++) {
      const n = i * FOUR + j;
      const down = i === CATCHES && j === 0 ? sinks(s, i) : sinks(s - 0.04 * j, i);
      if (down > 0.97) { nothing(o, n); continue; }
      const a = (j / FOUR) * TAU + i * 0.9;
      const r = i === CATCHES && j === 0 ? 0 : wide * (0.8 + 0.3 * ((j + i) % 2));
      const size = j === 0 ? 1.12 : 0.9 + 0.07 * ((i + j) % 3);
      // They feel about for whatever is there.
      _q.setFromEuler(_e.set(0.26 * sin(T * 3.1 + n * 1.7), a + 0.5 * sin(T * 1.3 + n), 0.22 * sin(T * 2.6 + n)));
      at(_v, 0, -(REACH + 1.4) * size * down, 0);
      _v.x += x + sin(a) * r * U;
      _v.z += z + cos(a) * r * U;
      o.setMatrixAt(n, _m.compose(_v, _q, _s.setScalar(size)));
    }
  });
  o.instanceMatrix.needsUpdate = true;
}

/* ------------------------------------------------------------ her guests ------------------------------------------------------------ */

export const FISH = 26;
/** One of them, `i`, as they go when they are only going: in a string, round her and up and down. */
function strung(i, T, B, out) {
  const w = T * 0.85 - i * 0.12 + 0.05 * sin(i * 7);
  const r = 27 + 5 * sin(w * 0.7 + 1);
  out.set(sin(w) * r + 2.4 * sin(i * 2.4), 28 + 15 * sin(w * 0.61 + 0.6) + 2 * sin(i * 1.7 + T * 0.4), cos(w) * r - 6 * (B.f || 0) + 2.4 * cos(i * 3.1));
  return out;
}
/** The aisle, by how far either side of the middle of it they stand, and how far apart. */
export const AISLE = [units(SK.weddingmarch.w) / 2, units(SK.weddingmarch.l) / (FISH / 2)];
function shoal(m, dt, C, { s, wind, blow, k }) {
  const o = m.model.fish;
  const B = bodyOf(m);
  const T = clock(m);
  o.visible = true;
  const L = (B.fish ||= Array.from({ length: FISH }, () => ({ p: null, q: new Quaternion() })));
  const hurt = clamp(C.hk, 0, 1);
  if (s != null && blow === 'weddingmarch') {
    if (s < 0) B.from = { x: m.x || 0, z: m.z || 0 };
  } else B.from = null;
  const w = m.baseScale || 1;
  let [ox, oz] = [0, 0];
  if (B.from) {
    const [dx, dz] = [B.from.x - (m.x || 0), B.from.z - (m.z || 0)];
    ox = (dx * cos(m.yaw || 0) - dz * sin(m.yaw || 0)) / w;
    oz = (dx * sin(m.yaw || 0) + dz * cos(m.yaw || 0)) / w;
  }
  for (let i = 0; i < FISH; i++) {
    const F = L[i];
    strung(i, T * (raging(m) ? 1.5 : 1), B, _v);
    // Struck at, they are off in every direction.
    if (hurt > 0) _v.set(_v.x * (1 + hurt), _v.y + 8 * hurt * sin(i * 2.1), _v.z * (1 + hurt));
    let quick = 5;
    let size = 1;
    if (s != null) {
      const [side, row] = [i % 2 ? 1 : -1, floor(i / 2)];
      if (blow === 'weddingmarch' && s < 1) {
        const w0 = s < 0 ? ramp(0.06, 0.4, k) : 1 - ramp(0.4, 1, s);
        const bow = s < 0 ? 0 : ramp(row * 0.03, row * 0.03 + 0.1, s);
        _w.set(ox / U + side * AISLE[0], 27 - 9 * bow + 1.4 * sin(T * 2 + i), oz / U + 8 + row * AISLE[1]);
        _v.lerp(_w, w0);
        quick = 11;
        F.look = w0 > 0.5 ? -side : 0;
      } else F.look = 0;
      if (blow === 'wail' && s > -0.3 && s < 0.9) {
        // Out of her mouth with it, down every one of the five ways.
        const n = i % SK.wail.arms;
        const a = (n - (SK.wail.arms - 1) / 2) * SK.wail.spread;
        const far = lerp(4, units(SK.wail.l), clamp((s + 0.04 - 0.03 * floor(i / 5)) / 0.5, 0, 1));
        const w0 = ramp(-0.3, -0.06, s) * (1 - ramp(0.6, 0.9, s));
        _w.set(sin(a) * far, lerp(54, 20, clamp(far / 60, 0, 1)) + 2 * sin(i * 3 + T * 6), cos(a) * far);
        _v.lerp(_w, w0);
        quick = 40;
      }
      if (blow === 'trainsweep' && s > -0.4 && s < 0.8) {
        const w0 = ramp(-0.4, -0.1, s) * (1 - ramp(0.45, 0.8, s));
        const a = PI + spun(s) - 0.1 * (i % 9) - 0.2;
        const r = SWEEPS * (0.5 + 0.17 * floor(i / 9)) + 3 * sin(i * 2);
        _v.lerp(_w.set(sin(a) * r, 7 + 3 * sin(i * 1.7), cos(a) * r), w0);
        quick = 26;
      }
      if (blow === 'undertow' && s > -0.5 && s < 0.9) {
        const w0 = ramp(-0.5, 0, s) * (1 - ramp(0.55, 0.9, s));
        const a = (i / FISH) * TAU + s * 1.4;
        const r = lerp(TOW[0], TOW[1] * 0.7, ramp(0, 0.5, s));
        _v.lerp(_w.set(sin(a) * r, 8 + 4 * sin(i), cos(a) * r), w0);
        quick = 24;
      }
      if (blow === 'drownedhands') { _v.x *= 1.25; _v.y = lerp(_v.y, 64 + 5 * sin(i), ramp(0.2, 0.7, k) * (1 - ramp(0.4, 1.2, s))); }
    } else F.look = 0;
    _v.multiplyScalar(U);
    _v.y = max(_v.y, 3 * U);
    swim(o, i, F, _v, quick, size, dt, T);
  }
  o.instanceMatrix.needsUpdate = true;
}
/** One fish on its way to `to`: it points where it is going, and wags. */
function swim(o, i, F, to, quick, size, dt, T) {
  if (!F.p) F.p = to.clone();
  _a.copy(F.p);
  F.p.lerp(to, soon(dt, quick));
  _b.copy(F.p).sub(_a);
  const fast = dt > 0 ? _b.length() / dt : 0;
  if (F.look) _r.setFromEuler(_e.set(0, F.look * PI / 2, 0));
  else if (fast > 0.02) _r.setFromEuler(_e.set(clamp(-_b.y / max(1e-5, hypot(_b.x, _b.z)), -0.9, 0.9), atan2(_b.x, _b.z), 0, 'YXZ'));
  else _r.copy(F.q);
  _e.order = 'XYZ';
  F.q.slerp(_r, soon(dt, 9));
  _q.copy(F.q).multiply(_r.setFromAxisAngle(UPWARD, 0.34 * sin(T * (7 + 3 * min(2, fast)) + i * 1.3)));
  const k = size * (0.6 + 0.08 * (i % 4));
  o.setMatrixAt(i, _m.compose(F.p, _q, _s.setScalar(max(0.001, k))));
}

/* ------------------------------------------------------------ the water itself ------------------------------------------------------------ */

export const CRESTS = 24;
export const RINGS = 18;
/** The undertow comes in from there to there. */
export const TOW = [units(SK.undertow.r), units(SK.undertow.r0)];
function waters(m, { s, blow, k }) {
  const { crests, rings } = m.model;
  const B = bodyOf(m);
  const T = clock(m);
  crests.visible = rings.visible = false;
  if (s == null) return;
  const crest = (i, x, z, yaw, wide, high) => crests.setMatrixAt(i, high < 0.03 ? _m.makeScale(0.001, 0.001, 0.001).setPosition(0, 1, 0) : _m.compose(at(_v, x, 0, z), _q.setFromAxisAngle(UPWARD, yaw), _s.set(wide, high, 0.7 + 0.4 * high)));
  const ring = (i, place, q, r, thick = 1) => rings.setMatrixAt(i, r < 0.02 ? _m.makeScale(0.001, 0.001, 0.001).setPosition(0, 1, 0) : _m.compose(place, q, _s.set(r / 10, thick, r / 10)));
  if (blow === 'undertow' && s > -0.62 && s < 0.95) {
    const go = ramp(-0.62, 0, s);
    const t = clamp(s / 0.55, 0, 1);
    const r = lerp(TOW[0], TOW[1], t * t * (3 - 2 * t));
    const high = (0.2 + 0.5 * go + 1.1 * sin(clamp(s / 0.6, 0, 1) * PI)) * (1 - ramp(0.55, 0.9, s));
    for (let i = 0; i < CRESTS; i++) { const a = (i / CRESTS) * TAU + 0.2 * t; crest(i, sin(a) * r, cos(a) * r, a + PI, (TAU * r) / CRESTS / (CREST.wide * 1.86), high * (0.86 + 0.2 * sin(i * 2.3 + T * 5))); }
    crests.visible = true;
  }
  if (blow === 'trainsweep' && s > ROUND[0] && s < 0.85) {
    // Off the end of the train, behind it all the way round.
    const a0 = PI + spun(s);
    for (let i = 0; i < CRESTS; i++) {
      const back = i * 0.13;
      const a = a0 - back - 0.5;
      const up = ramp(0, 0.6, spun(s) - back) * (1 - i / CRESTS) * (1 - ramp(0.4, 0.8, s));
      crest(i, sin(a) * SWEEPS * 0.9, cos(a) * SWEEPS * 0.9, a, 0.9, 1.25 * up);
    }
    crests.visible = true;
  }
  if (blow === 'weddingmarch' && s > -0.12 && s < 0.95) {
    const up = ramp(-0.12, 0.08, s) * (1 - ramp(0.5, 0.95, s));
    for (let i = 0; i < CRESTS; i++) {
      const [col, row] = [(i % 4) - 1.5, floor(i / 4)];
      crest(i, col * AISLE[0] * 0.5, -10 - row * 13 - 4 * abs(col) - 18 * ramp(0.4, 0.95, s), 0.12 * col * (row % 2 ? 1 : -1), 0.95, (1.7 - 0.24 * row) * up * (0.86 + 0.16 * sin(i * 2.1 + T * 6)));
    }
    crests.visible = true;
  }
  if (blow === 'wail' && s > -0.04 && s < 0.85) {
    const { arms, spread } = SK.wail;
    on(m, m.model.parts.head, _a, 0, 1.8, 4);
    for (let i = 0; i < RINGS; i++) {
      const [n, j] = [i % arms, floor(i / arms)];
      const u = (s - 0.06 * j) / 0.5;
      if (u <= 0 || u >= 1.2 || j > 2) { ring(i, _v, _q, 0); continue; }
      const far = units(SK.wail.l) * min(1, u);
      const a = (n - (arms - 1) / 2) * spread;
      _b.set(_a.x + sin(a) * far * U, max(0, lerp(_a.y, 17 * U, min(1, u * 1.6))), _a.z + cos(a) * far * U);
      _q.setFromUnitVectors(UPWARD, _d.set(sin(a), 0, cos(a)));
      ring(i, _b, _q, lerp(2, units(SK.wail.w) / 2, min(1, u * 2)) * (1 - ramp(1, 1.2, u)), 1.4);
    }
    rings.visible = true;
  }
  if (blow === 'drownedhands' && B.aims && k > 0.3 && s < 1.3) {
    const r = units(SK.drownedhands.r);
    B.aims.forEach(([x, z], i) => {
      for (let j = 0; j < 3; j++) {
        const t = ((T * 0.7 + j / 3 + i * 0.17) % 1);
        ring(i * 3 + j, _v.set(x, 0.3 * U, z), _q.identity(), r * t * ramp(0.3, 0.6, k) * (1 - ramp(0.9, 1.3, s)), 0.5 * (1 - t) + 0.1);
      }
    });
    rings.visible = true;
  }
  if (crests.visible) crests.instanceMatrix.needsUpdate = true;
  if (rings.visible) rings.instanceMatrix.needsUpdate = true;
}

/* ------------------------------------------------------------ everything she does by herself ------------------------------------------------------------ */

const PALE = [0x9af6e2, 0xeafff8, 0x38d6c8, 0xbfe8f0];
EVAINE_KIND.each = (m, dt, C, s, wind, blow) => {
  const { model } = m;
  const p = model.parts;
  const now = { s, wind, blow, k: s == null ? 0 : clamp(1 + s / wind, 0, 1) };
  floats(m, dt, C, now);
  upholds(m);
  legs(m, dt, C, now);
  streams(m, dt, C, now);
  anchors(m);
  hands(m, now);
  flowers(m, dt, C, now);
  burns(m, now);
  shoal(m, dt, C, now);
  waters(m, now);
  const B = bodyOf(m);
  p.tears.visible = raging(m);
  p.surface.visible = false;
  const lands = s == null || s < 0 ? 0 : 1 - ramp(0.05, 0.6, s);
  B.light += (0.9 + 0.12 * (m.man?.up || 0) + 0.12 * raging(m) + 0.14 * (s != null && s < 0 ? now.k : 0) + 0.2 * lands + 0.2 * clamp(C.hk, 0, 1) - B.light) * soon(dt, 10);
  lights(model.fire, B.light + 0.03 * sin(clock(m) * 2.1), 0);
  comesOff(m, C, now);
};

/** What goes up from her: she has a good deal of the lake in her still. */
function comesOff(m, C, { s, blow }) {
  const g = m.game;
  if (!g?.fx?.emit || !m.obj) return;
  const p = m.model.parts;
  const bubble = (R, v = 1) => g.fx.emit(_v.x, _v.y, _v.z, (R() - 0.5) * 0.3, (0.7 + 0.8 * R()) * v, (R() - 0.5) * 0.3, PALE[(R() * 4) | 0], 0.05 + 0.08 * R(), 1.3, -0.7);
  for (const { R } of monsterEvents(m, 'rise', raging(m) ? 12 : 6)) { p.hip.localToWorld(at(_v, (R() - 0.5) * 18, -24 + 30 * R(), (R() - 0.5) * 16)); bubble(R); }
  for (const { R } of monsterEvents(m, 'breath', 26, s != null && blow === 'wail' && s > -0.05 && s < 0.6)) { p.head.localToWorld(at(_v, (R() - 0.5) * 2, 1.6, 4)); g.fx.emit(_v.x, _v.y, _v.z, sin(m.yaw + (R() - 0.5) * 1.4) * 9, 0.6, cos(m.yaw + (R() - 0.5) * 1.4) * 9, PALE[(R() * 4) | 0], 0.1 + 0.1 * R(), 0.6, -0.4); }
  for (const { R } of monsterEvents(m, 'wets', 9, C.pace > 0.3 || bodyOf(m).drag > 0.3)) { p.anchor.localToWorld(at(_v, (R() - 0.5) * 12, 0.6, -14 * R())); g.fx.emit(_v.x, _v.y, _v.z, (R() - 0.5) * 1.4, 0.8 * R(), (R() - 0.5) * 1.4, PALE[(R() * 4) | 0], 0.05 + 0.05 * R(), 0.5, 5); }
}

/* ------------------------------------------------------------ up ------------------------------------------------------------ */

/**
 * Struck down, by how long since: she hangs there; the shackle opens; she finds out; what was in her hands is let go of; the light comes, over
 * her; she goes up into it; it closes; and the candles have gone out, but for one.
 */
export const DONE = { opens: 0.55, knows: [0.8, 1.35], lets: [1.0, 1.5], light: [1.2, 2.1], goes: 1.5, through: 4.3, shuts: [4.5, 5.2], out: [2, 0.62], last: 5.9, gone: 6.2 };
/** How high up the top of the water is. */
export const TOP = 82;
const HANGS = stance({ lean: 0.24, tip: 0.02, twist: 0.1, roll: 0.06, crouch: 0.02, hx: 0.62, hz: 0.24, rx: -0.5, rz: 0.5, re: -0.3, rb: -1.3, lx: -0.6, ly: 0, lz: 0.6, le: -0.4 }, UP);
const FREE = stance({ lean: -0.16, tip: -0.06, twist: 0, roll: 0, crouch: -0.04, hx: -0.72, hz: 0, rx: -1.4, rz: 1.1, re: -0.3, rb: -1.5, lx: -1.4, ly: 0, lz: 1.1, le: -0.3, jaw: 0.12 }, UP);
const RISING = stance({ lean: -0.1, tip: -0.02, twist: 0, roll: 0, crouch: -0.04, hx: -0.8, hz: 0, rx: -2.7, rz: 0.24, re: -0.25, rb: -1.5, lx: -2.7, ly: 0, lz: 0.24, le: -0.25, jaw: 0.16 }, UP);
/** How far up she has gone. */
export const climbs = (u) => 100 * clamp((u - DONE.goes) / (DONE.through - DONE.goes), 0, 1) ** 1.5;

export function rises(m, dt, u) {
  const { root, parts: p, fighter: F, fire, mat, crests, rings, grasps } = m.model;
  const B = bodyOf(m);
  const T = clock(m);
  m.lasts = DONE.gone + 0.9;
  root.position.set(0, 0, 0);
  root.rotation.set(0, 0, 0);
  crests.visible = grasps.visible = p.blue.visible = false;
  m.avx = m.avz = m.yawRate = 0;
  if (!m.risen) {
    m.risen = { R: monsterDice(m, 'risen'), meshes: [], ankle: null };
    for (const o of [p.hip, p.train]) o.traverse((n) => { if (n.isMesh && n !== p.gownMesh && n !== p.trainMesh) m.risen.meshes.push(n); });
  }
  const D = m.risen;
  const T0 = mix(mix(HANGS, FREE, ramp(...DONE.knows, u)), RISING, ramp(DONE.goes + 0.2, DONE.goes + 1.6, u));
  const weapon = F.weapon;
  if (D.stick) F.weapon = null;
  const C = poseFighter(m, dt, T0, { t: T, hk: 0, look: 0, rate: 5, calm: 0, breaths: 0.6 });
  F.weapon = weapon;
  C.hk = 0;
  floats(m, dt, C, { s: null, blow: null, k: 0 });
  const up = climbs(u);
  p.hip.position.y += up * U;
  p.hip.rotation.y += 0.5 * smooth(clamp((u - DONE.goes) / 3, 0, 1)) * PI;
  B.r = after(B.flow, 'dr', clamp(up > 0 ? 0.3 + up / 60 : 0, 0, 1.2), 14, 5, dt);
  B.pull = 0;
  if (!D.stick) upholds(m);
  legs(m, dt, C, { s: null });
  streams(m, dt, C, { s: null, blow: null, k: 0 });

  /* It opens, and lies where it falls. */
  if (u > DONE.opens) {
    if (!D.ankle) { D.ankle = on(m, p.shackle, new Vector3(), 0, 0, 0); D.turn = turnOf(m, p.shackle, new Quaternion()); }
    p.shackle.visible = false;
    const f = u - DONE.opens;
    p.loose.visible = true;
    p.loose.position.set(D.ankle.x - 0.1 * min(1, f), max(1.3 * U, D.ankle.y - 0.9 * f * f), D.ankle.z);
    p.loose.quaternion.copy(D.turn).slerp(_q.identity(), smooth(min(1, f * 2)));
    _a.set(0, 0, -2.4 * U).applyQuaternion(p.loose.quaternion).add(p.loose.position);
    _b.set(0, 1.1 * U, ANCHOR.ring * U).applyEuler(p.anchor.rotation).add(p.anchor.position);
    chain(m, _a, _b);
  } else anchors(m);
  p.anchor.position.y *= 1 - soon(dt, 8);
  p.anchor.rotation.x *= 1 - soon(dt, 8);

  leaves(m, u, D);
  /* The top of the water. */
  const open = ramp(...DONE.light, u) * (1 - ramp(...DONE.shuts, u));
  p.surface.visible = open > 0.01;
  p.surface.position.set(p.hip.position.x, TOP * U, p.hip.position.z);
  p.surface.scale.setScalar(max(0.01, open * 1.7 * (1 + 0.04 * sin(T * 2))));
  p.surface.rotation.y = T * 0.12;
  // She goes through it a little at a time, and what has gone through is not to be seen from here.
  const over = TOP * U;
  for (const o of D.meshes) {
    if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
    o.visible = _v.copy(o.geometry.boundingSphere.center).applyMatrix4(placeOf(o, root, _n)).y < over;
  }
  if (D.stick) p.stick.visible = true;
  p.tears.visible = false;
  const top = p.hip.position.y - over;
  p.gown.position.y = min(0, -top);
  p.gown.scale.y = clamp(1 - top / (31 * U), 0.02, 1);
  p.gownMesh.visible = top < 30 * U;
  // The train is drawn up off the floor after her.
  const waist = on(m, p.hip, _a, 0, 0.6, TRAIN.from).y;
  const low = max(0, waist - 50 * U);
  const high = min(waist, over);
  p.train.position.set(_a.x, low, _a.z);
  p.train.rotation.y = p.hip.rotation.y;
  p.train.scale.set(1 - 0.3 * ramp(0, 40, up), max(0.02, (high - low) / (TRAIN.high * U)), lerp(1, 0.3, ramp(4, 46, up)));
  p.trainMesh.visible = high - low > 0.03;
  /* They go with her. */
  guests(m, dt, u, up, T, over);
  /* And where she went through, it rings. */
  const [u0, n] = [DONE.goes + 1.7, 6];
  rings.visible = u > u0 && u < DONE.shuts[1];
  if (rings.visible) {
    for (let i = 0; i < RINGS; i++) {
      const t = i < n ? (u - u0) * 0.62 - i * 0.24 : -1;
      if (t <= 0 || t >= 1) nothing(rings, i);
      else rings.setMatrixAt(i, _m.compose(_v.set(p.hip.position.x, over, p.hip.position.z), _q.identity(), _s.set((6 + 34 * t) / 10, 0.9 * (1 - t) + 0.1, (6 + 34 * t) / 10)));
    }
    rings.instanceMatrix.needsUpdate = true;
  }
  B.light += (1 + 0.1 * open - B.light) * soon(dt, 6);
  lights(fire, B.light, 0);
  mat.emissive?.setRGB(0, 0, 0);
  goesUp(m, u, D);
}

/** What was in her hands comes down as it would in water, and is put down where it was taken from. */
const SET = { stick: [9, 11, 9], flowers: [1.5, 4.2, 13] };
function leaves(m, u, D) {
  const { parts: p } = m.model;
  if (u > DONE.lets[0] && !D.stick) {
    // (It is hers no more: it hangs from the floor of the model, where it was.)
    D.stick = { at: on(m, p.hand, new Vector3(), 0, 0, 0), q: turnOf(m, p.hand, new Quaternion()) };
    p.stick.visible = true;
    for (const o of p.hand.children) if (o.isMesh) o.visible = false;
    D.meshes = D.meshes.filter((o) => o.parent !== p.hand);
  }
  const sink = (from, to, u0, over) => { const f = clamp((u - u0) / over, 0, 1); const k = smooth(f); return [k, lerp(from.x, to[0] * U, k) + 2.4 * U * sin(f * 9) * (1 - f), lerp(from.y, to[1] * U, f ** 1.3), lerp(from.z, to[2] * U, k), 0.3 * sin(f * 8) * (1 - f)]; };
  if (D.stick) {
    const [k, x, y, z, rock] = sink(D.stick.at, SET.stick, DONE.lets[0], 1.5);
    p.stick.position.set(x, y, z);
    p.stick.quaternion.copy(D.stick.q).slerp(_q.setFromEuler(_e.set(0, 0.5, rock)), k);
  }
  // One after another they go out, and the one in the middle does not.
  const live = [0, 1, 2, 3, 4].map((i) => 1 - (i ? ramp(DONE.out[0] + i * DONE.out[1], DONE.out[0] + i * DONE.out[1] + 0.2, u) : ramp(DONE.last, DONE.gone, u)));
  const held = p.hand;
  if (D.stick) p.hand = p.stick;
  burns(m, { s: null }, live);
  p.hand = held;
  const o = p.flowers;
  o.visible = true;
  o.scale.setScalar(1);
  if (u < DONE.lets[1]) inHand(m, o.position, o.quaternion);
  else {
    D.bunch ||= { at: o.position.clone(), q: o.quaternion.clone() };
    const [k, x, y, z] = sink(D.bunch.at, SET.flowers, DONE.lets[1], 1.9);
    o.position.set(x, y, z);
    o.quaternion.copy(D.bunch.q).slerp(_q.setFromEuler(_e.set(0.1, 0.9, 1.42)), k);
  }
}
/** Up, round and round her, and through. */
function guests(m, dt, u, up, T, over) {
  const o = m.model.fish;
  const B = bodyOf(m);
  const L = (B.fish ||= Array.from({ length: FISH }, () => ({ p: null, q: new Quaternion() })));
  o.visible = true;
  const [x, z] = [m.model.parts.hip.position.x, m.model.parts.hip.position.z];
  for (let i = 0; i < FISH; i++) {
    const w = T * 1.6 - i * 0.34;
    const r = lerp(18, 9, ramp(DONE.goes, DONE.through, u)) + 3 * sin(i * 1.9);
    const y = 16 + (i / FISH) * 46 + up * 1.05;
    _v.set(x + sin(w) * r * U, y * U, z + cos(w) * r * U);
    const gone = ramp(over - 3 * U, over, min(_v.y, over));
    _v.y = min(_v.y, over);
    L[i].look = 0;
    swim(o, i, L[i], _v, 6, 1 - gone, dt, T);
  }
  o.instanceMatrix.needsUpdate = true;
}
function goesUp(m, u, D) {
  const g = m.game;
  if (!g?.fx?.emit || !m.obj) return;
  const p = m.model.parts;
  const once = (key, when) => u >= when && !D[key] && (D[key] = true);
  if (once('falls', DONE.opens + 0.3)) { p.loose.getWorldPosition(_v); g.fx.dust?.(_v.x, m.y, _v.z, 8, 1.2, 0x9ab4b4); }
  for (const { R } of monsterEvents(m, 'bubbles', 34, u > DONE.goes && u < DONE.through)) { p.hip.localToWorld(at(_v, (R() - 0.5) * 16, -30 * R(), (R() - 0.5) * 16)); g.fx.emit(_v.x, _v.y, _v.z, (R() - 0.5) * 0.5, 1 + 1.4 * R(), (R() - 0.5) * 0.5, PALE[(R() * 4) | 0], 0.06 + 0.1 * R(), 1.2, -0.9); }
}

/* ------------------------------------------------------------ all of her ------------------------------------------------------------ */

/** Many of one piece, drawn at once. */
function many(root, form, piece, mat, n, shadow = false) {
  const o = new InstancedMesh(form.geos[piece].glow || form.geos[piece].solid, mat, n);
  o.instanceMatrix.setUsage(DynamicDrawUsage);
  o.frustumCulled = false;
  o.boundingSphere = new Sphere(new Vector3(0, 1, 0), 3);
  o.userData.sharedGeo = true;
  o.castShadow = shadow;
  for (let i = 0; i < n; i++) nothing(o, i);
  o.visible = false;
  root.add(o);
  return o;
}
const meshOf = (o) => o.children.find((n) => n.isMesh);
const LOOK = {
  unit: U, bones: EVAINE_BONES, burns: true, fists: true, kind: EVAINE_KIND, held: 'candles', jaw: JAW_AT,
  weapon: { grip: 0, palm: 0.02 }, gait: { stride: 0.82, lift: 0.05, swing: 0.1, round: 0.5 },
  extra(p, hang) {
    const root = p.hip.parent;
    const ground = (p.ground = hang(root, [0, 0, 0], null));
    ground.updateMatrix = () => { ground.position.y = -root.position.y; Object3D.prototype.updateMatrix.call(ground); };
    p.gown = hang(p.hip, [0, 0, 0], 'gown');
    p.train = hang(ground, [0, 0, TRAIN.from], 'train');
    p.hair = hang(p.head, [0, 0, 0], 'hair');
    p.crown = hang(p.head, CROWN_AT, 'crown');
    p.crown.rotation.x = -0.2;
    p.veil = hang(p.head, [0, 0, 0], 'veil');
    p.tears = hang(p.head, [0, 0, 0], 'tears');
    p.cuffs = ['L', 'R'].map((k) => meshOf(hang(p[`elbow${k}`], [0, 0, 0], `cuff${k}`)));
    p.shackle = hang(p.kneeL, [0, -EVAINE_BONES.shin + 0.8, 0], 'shackle');
    p.loose = hang(ground, [0, 1.3, 0], 'shackle');
    p.anchor = hang(ground, [LIES[0], 0, LIES[1]], 'anchor');
    p.anchor.rotation.y = LIES[2];
    p.flowers = hang(ground, [-6, 40, 8], 'flowers');
    p.blue = hang(p.flowers, [0, 0, 0], 'blue');
    p.stick = hang(ground, SET.stick, 'candles');
    p.surface = hang(ground, [0, TOP, 0], 'surface');
    for (const o of [p.loose, p.stick, p.surface, p.tears, p.blue]) o.visible = false;
    p.gownMesh = bendy(meshOf(p.gown), U, GOWN_BENDS);
    p.trainMesh = bendy(meshOf(p.train), U, TRAIN_BENDS);
    p.hairMesh = bendy(meshOf(p.hair), U, HAIR_BENDS);
    p.veilMesh = bendy(meshOf(p.veil), U, VEIL_BENDS);
    for (const o of p.cuffs) bendy(o, U, CUFF_BENDS);
  },
};
export function buildEvaine() {
  const form = evaineForm();
  const model = buildMan(form, LOOK);
  const { root, parts: p, fire, mat, walk } = model;
  fire.toneMapped = false;
  // Her feet are not on the floor, and do not come down to it.
  walk.air = /^/;
  walk.free = 1;
  model.flames = many(p.ground, form, 'flame', fire, 5);
  model.links = many(p.ground, form, 'link', mat, LINKS, true);
  model.fish = many(p.ground, form, 'fish', mat, FISH, true);
  model.grasps = many(p.ground, form, 'grasp', mat, 6 * FOUR, true);
  model.crests = many(p.ground, form, 'crest', fire, CRESTS);
  model.rings = many(p.ground, form, 'ring', fire, RINGS);
  p.strikers = [{ node: p.hand, kind: 'blade' }, { node: p.handL, kind: 'claw' }];
  // A picture of her is taken as she is built.
  const still = { model, obj: root, t: 0, phase: 0, state: 'idle', baseScale: 1, avx: 0, avz: 0, yaw: 0, hp: 1, maxHp: 1 };
  for (let i = 0; i < 12; i++) poseMan(still, 0.1, { t: 0 });
  return model;
}
