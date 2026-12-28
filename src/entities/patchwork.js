import { Color, DynamicDrawUsage, Euler, InstancedMesh, Matrix4, MeshBasicMaterial, Object3D, Quaternion, Sphere, Vector3 } from 'three';
import { GREAT_BOSSES } from '../data/greatBosses.js';
import { clamp, lerp, ramp, smooth, soon, under } from './beastMoves.js';
import { lights, turned } from './bossFire.js';
import { stirDrape } from './drape.js';
import { clock } from './elfRig.js';
import { placeOf, strokePose } from './fighterMoves.js';
import { handTo, layHand, placed } from './handTo.js';
import { buildMan, drift, stance, swing } from './man.js';
import { monsterDice, monsterEvents, monsterJitter } from './monsterDice.js';
import { alongRod, BOARD, BOARD_AT, BUTTON, EAR, EYE, HINGE, MANE, PATCH_BONES, PATCH_U, patchworkForm, PORT, RODS, TAIL, TAIL_AT, THIN } from './patchworkForm.js';
import { mix } from './tornBlock.js';

/**
 * How Old Patchwork, the Stitched Giant, goes about it (his body is src/entities/patchworkForm.js). There are three of them in it, and they
 * have never walked anywhere together before: the hoof is picked up high and put down hard, the bare foot comes after it, and the rest rolls
 * from the one to the other. The smith hits things. The horse stamps. What the Doctor put in it goes out along the floor six ways; and the
 * table he was made on is still on his back, and he throws you that, and the rods fetch it home. Left alone he looks at his hands, which do
 * not match. Below half his health the stitches go, and you can see what is holding him up. When it goes out of him he sits down against his
 * table and holds one hand with the other; and then there are three of them again, and one of them is a horse.
 */
const { sin, cos, max, min, abs, exp, floor, PI } = Math;
const TAU = PI * 2;
const U = PATCH_U;
const { scale: BIG, skills: SK } = GREAT_BOSSES.patchwork;
/** Metres of the world, in his units. */
const units = (metres) => metres / BIG / U;

const CALM = stance({ lean: 0.28, twist: -0.06, turn: -0.04, crouch: 0.07, z0: 0.05, x1: 0.02, z1: -0.08, hx: 0.04, hz: 0.1, rx: 0.04, rz: 0.22, re: -0.36, lx: -0.62, ly: 0.36, lz: 0.06, le: -2.05 });
const UP = stance({ lean: 0.38, twist: 0.14, crouch: 0.14, x0: -0.05, z0: 0.16, x1: 0.06, z1: -0.2, hx: -0.12, hz: 0, rx: -0.36, rz: 0.62, re: -0.94, lx: -1.0, ly: 0, lz: 0.6, le: -0.8, jaw: 0.12 }, CALM);

/* What is more than a coil and a stroke. */
/** What is left of a swing like that, when there was nothing in the way: it takes him with it. */
const CARRIED = stance({ lean: 0.62, tip: 0.2, twist: -1.05, turn: -0.6, side: -0.1, crouch: 0.18, x0: -0.02, z0: -0.16, x1: -0.16, z1: 0.42, hy: 0.7, hz: -0.2, rx: -0.5, rz: -0.3, re: -0.9, lx: 0.3, lz: 0.9, le: -0.5, jaw: 0.3 }, UP);
/** His hands are over his shoulders for the table; it is over his head. */
const REACHES = stance({ lean: 0.3, tip: 0.1, twist: 0, turn: 0, crouch: 0.16, x0: -0.06, z0: 0.12, x1: 0.06, z1: -0.12, hx: 0.3, rx: -2.5, rz: 0.4, re: -1.6, lx: -2.5, lz: 0.4, le: -1.7 }, UP);
const HOISTS = stance({ lean: -0.02, tip: 0, twist: 0, turn: 0, crouch: 0.03, x0: -0.08, z0: 0.16, x1: 0.08, z1: -0.16, hx: -0.3, rx: -2.9, rz: 0.2, re: -0.5, lx: -2.9, lz: 0.2, le: -0.6, jaw: 0.3 }, UP);
/** The rods fetch it, and he leans into what he knows is coming. */
const FETCHES = stance({ lean: 0.2, tip: 0.04, twist: 0, turn: 0, crouch: 0.1, z0: 0.24, z1: -0.24, hx: -0.34, rx: -0.2, rz: 0.9, re: -0.5, lx: -0.2, lz: 0.9, le: -0.5 }, UP);
/** A blow on the breast. */
const BREAST = stance({ lean: 0.12, tip: 0, twist: 0.1, crouch: 0.08, hx: 0.12, rx: -0.7, ry: -0.5, rz: 0.1, re: -1.9, lx: -0.3, lz: 0.7, le: -0.7 }, UP);

/* What he gets up to by himself, by how far into it he is, 0 to 1. */
/** Both are up before him; he has had a look at the one, and at the other; they are palm to palm; and that is not right either. */
const HANDS = [0.12, 0.26, 0.42, 0.54, 0.62, 0.78, 0.88];
/** It stops; he finds out; he hits it, and hits it again. */
const STOPS = { off: 0.2, knows: 0.4, one: 0.5, two: 0.6, back: 0.82 };
/** The leg is up and at it; he has hold of it; it is down. */
const PAWS = { up: 0.14, held: 0.56, down: 0.7, back: 0.86 };

export const PATCH_KIND = {
  calm: CALM, up: UP,
  run: { lean: 0.66, crouch: 0.15, hx: -0.34, rx: -0.7, rz: 0.7, lx: -1.3, lz: 0.4, le: -0.5 },
  habits: [
    (C) => { const u = C.into; const tries = ramp(HANDS[3], HANDS[4], u) * (1 - ramp(HANDS[5], HANDS[6], u)); return { lean: 0.16, twist: 0, hx: 0.16, hy: (ramp(HANDS[1] - 0.06, HANDS[1] + 0.02, u) * 0.4 - ramp(HANDS[2] - 0.04, HANDS[2] + 0.04, u) * 0.8 + ramp(HANDS[3], HANDS[4], u) * 0.4), hz: 0.2 * tries, rx: -1.2, rz: 0.2, re: -1.6, lx: -1.2, lz: 0.2, le: -1.6 }; },
    (C) => { const u = C.into; const out = ramp(STOPS.off, STOPS.knows, u) * (1 - ramp(STOPS.one - 0.03, STOPS.one, u)); const up = ramp(STOPS.two, STOPS.two + 0.03, u) * (1 - ramp(STOPS.two + 0.05, STOPS.back, u)); return { lean: 0.34 + 0.2 * out - 0.34 * up, hx: 0.04 + 0.44 * out - 0.5 * up, hy: 0, hz: 0.1 + 0.2 * out, jaw: 0.34 * out + 0.4 * up, crouch: 0.07 + 0.07 * out - 0.05 * up, rx: -0.6, ry: -0.4, rz: 0.1, re: -1.7, lx: -0.2 * out - 0.62 * (1 - out), lz: 0.06, le: -0.6 * out - 2.05 * (1 - out) }; },
    (C) => { const u = C.into; const w = ramp(PAWS.up - 0.06, PAWS.up, u) * (1 - ramp(PAWS.held, PAWS.down, u)); const q = sin((u - PAWS.up) * 62); return { lean: 0.42, twist: 0.24 * w, side: 0.07 * w, crouch: 0.1, hx: 0.3 * w, hy: -0.44 * w, x0: 0, z0: 0.05 + w * (0.26 + 0.24 * q), u0: w * (0.2 + 0.13 * cos((u - PAWS.up) * 62)), lx: -0.4, lz: 0.2, le: -0.5 }; },
  ],
  blows: {
    hamfist: [
      stance({ lean: -0.28, tip: -0.1, twist: 0.46, turn: 0.2, crouch: 0.05, fwd: -0.05, z0: 0.4, u0: 0.42, z1: -0.24, hx: -0.16, hy: 0.1, rx: -2.96, rz: 0.16, re: -1.3, lx: -1.4, lz: 0.4, le: -0.4, jaw: 0.34 }, UP),
      stance({ lean: 1.06, tip: 0.36, twist: -0.42, turn: -0.2, crouch: 0.33, fwd: 0.42, x0: -0.12, z0: 0.92, u0: 0, x1: 0.06, z1: -0.28, hx: -0.3, rx: -1.5, rz: 0, re: -0.2, lx: 0.5, lz: 0.8, le: -0.7, jaw: 0.2 }, UP), { swing: 0.17, late: 0.03, past: 0, hold: 0.4, back: 0.8 },
    ],
    haymaker: [
      stance({ lean: 0.4, tip: 0.1, twist: 1.0, turn: 0.5, side: 0.06, crouch: 0.26, fwd: -0.06, x0: -0.06, z0: 0.4, x1: 0.1, z1: -0.3, hy: -0.5, hx: 0, rx: 0.6, rz: 1.0, re: -0.7, lx: -1.2, lz: 0.2, le: -0.5, jaw: 0.1 }, UP),
      stance({ lean: 0.74, tip: 0.24, twist: -0.86, turn: -0.46, side: -0.04, crouch: 0.3, fwd: 0.06, x0: -0.06, z0: 0.34, x1: 0.02, z1: 0.06, hy: 0.4, hx: -0.1, rx: -1.3, rz: -0.6, re: -0.3, lx: 0.4, lz: 1.0, le: -0.4, jaw: 0.4 }, UP), { swing: 0.2, late: 0.02, past: 0.06, hold: 0.3, back: 0.8 },
    ],
    galvanic: [
      stance({ lean: 0.96, tip: 0.34, twist: 0, turn: 0, crouch: 0.34, x0: -0.1, z0: 0.2, x1: 0.1, z1: -0.16, hx: 0.2, rx: -1.0, ry: -0.7, rz: -0.1, re: -1.9, lx: -1.0, ly: 0.7, lz: -0.1, le: -2.1 }, UP),
      stance({ lean: -0.36, tip: -0.12, twist: 0, turn: 0, crouch: 0.05, x0: -0.14, z0: 0.12, x1: 0.14, z1: -0.12, hx: -0.5, rx: -0.4, rz: 1.62, re: -0.26, lx: -0.4, lz: 1.62, le: -0.2, jaw: 0.62 }, UP), { swing: 0.12, late: 0, past: 0.03, hold: 0.56, back: 0.8 },
    ],
    tableturn: [
      stance({ lean: -0.4, tip: -0.14, twist: 0, turn: 0, crouch: 0.06, fwd: -0.06, x0: -0.08, z0: 0.34, x1: 0.08, z1: -0.3, hx: -0.2, rx: -3.1, rz: 0.2, re: -0.9, lx: -3.1, lz: 0.2, le: -1, jaw: 0.4 }, HOISTS),
      stance({ lean: 0.7, tip: 0.24, twist: 0, turn: 0, crouch: 0.2, fwd: 0.1, x0: -0.06, z0: 0.5, x1: 0.08, z1: -0.36, hx: -0.5, rx: -1.4, rz: 0.1, re: -0.1, lx: -1.4, lz: 0.1, le: -0.1, jaw: 0.5 }, HOISTS), { swing: 0.2, late: 0, past: 0, hold: 0.24, back: 0.6 },
    ],
    heartquake: [
      stance({ lean: -0.22, tip: -0.08, twist: -0.1, turn: 0, side: 0.12, crouch: 0.05, fwd: -0.04, x0: 0.02, z0: 0.42, u0: 0.8, x1: 0, z1: -0.02, hx: 0.1, rx: -0.5, rz: 1.2, re: -0.8, lx: -0.6, lz: 1.2, le: -0.6, jaw: 0.3 }, UP),
      stance({ lean: 0.72, tip: 0.24, twist: 0.1, side: -0.03, crouch: 0.3, fwd: 0.06, x0: -0.04, z0: 0.36, u0: 0, x1: 0.06, z1: -0.24, hx: -0.2, rx: 0.2, rz: 0.8, re: -0.9, lx: 0.2, lz: 0.9, le: -0.7, jaw: 0.2 }, UP), { swing: 0.15, late: 0.02, past: 0, hold: 0.42, back: 0.8 },
    ],
  },
  stagger: stance({ lean: -0.16, twist: -0.34, turn: -0.14, roll: 0.14, crouch: 0.16, x0: -0.1, z0: -0.36, x1: 0.06, z1: 0.2, hx: 0.3, hy: -0.3, hz: 0.34, jaw: 0.5, rx: -0.2, rz: 0.9, re: -0.6, lx: -0.9, lz: 1, le: -0.5 }, UP),
  beat: { breaths: 1.5, every: 8.4, slouch: 0.06 },
  each(m, dt, C, s, wind, blow) {
    const does = { s, wind, blow, k: s == null ? null : clamp(1 + s / wind, 0, 1) };
    charges(m, dt, C, does);
    limps(m, C, does);
    tables(m, dt, does);
    hands(m, C, does);
    beats(m, dt, C, does);
    faces(m, dt, C);
    bristles(m, dt, C);
    hangs(m, dt, C);
    strikes(m, C, does);
    sheds(m, C, does);
  },
};

/** The parts of the throw, by how far through the windup it is. */
export const TABLE = { grips: 0.16, comes: 0.2, over: 0.46, cocks: 0.62, gone: 0.72 };
/** And how it comes home: seconds from its landing. It stirs; it is off the floor; it is on his back, and he knows about it. */
export const HOME = { stirs: 0.34, lifts: 0.52, home: 1.12, still: 1.5 };
/** Lub, and dub, by how far through the windup of the last of them; and the hoof is on its way up. */
const DUB = [0.15, 0.32];
const STAMPS = 0.42;
export function patchTrack(stand, s, wind, blow) {
  const k = clamp(1 + s / wind, 0, 1);
  const { blows } = PATCH_KIND;
  if (blow === 'haymaker' && s > 0.16 && s < 1) return mix(mix(blows.haymaker[1], CARRIED, ramp(0.16, 0.44, s)), stand, ramp(0.52, 1, s));
  if (blow === 'tableturn') {
    const [cocked, cast] = blows.tableturn;
    if (s < 0) {
      if (k < TABLE.over) return mix(mix(stand, REACHES, ramp(0, TABLE.grips, k)), HOISTS, ramp(TABLE.comes, TABLE.over, k));
      return k < TABLE.cocks ? mix(HOISTS, cocked, ramp(TABLE.over, TABLE.cocks, k)) : mix(cocked, cast, clamp((k - TABLE.cocks) / (TABLE.gone + 0.03 - TABLE.cocks), 0, 1) ** 1.6);
    }
    if (s < HOME.still) return mix(mix(cast, FETCHES, ramp(0.1, HOME.stirs, s)), stand, ramp(HOME.home, HOME.still, s));
  }
  if (blow === 'heartquake' && s < 0) return k < STAMPS ? mix(stand, BREAST, ramp(0, 0.12, k)) : strokePose(BREAST, blows.heartquake, s, (1 - STAMPS) * wind);
  return null;
}

/* ------------------------------------------------------------ what he keeps in mind ------------------------------------------------------------ */

/** How far he has gone over to the habit `n`, 0 to 1. */
const habitOf = (m, n) => (m.fighting?.one === PATCH_KIND.habits[n] ? min(1, m.fighting.habit || 0) : 0);
/** The same for what begins and ends by itself: all of the way, for as long as he is at it at all. */
const doing = (m, n) => min(1, habitOf(m, n) * 8);
const raging = (m) => !!(m.enraged || m.hp < m.maxHp / 2);
const bodyOf = (m) => (m.patch ||= { charge: 0, mane: 0, open: 0, home: 9, jolt: 0, thump: 0, dead: 0 });

const _m = new Matrix4();
const _n = new Matrix4();
const _o = new Matrix4();
const _q = new Quaternion();
const _e = new Euler();
const [_v, _w, _t, _s, _a, _b, _c, _d, _x, _y, _z] = Array.from({ length: 11 }, () => new Vector3());
const ONE = new Vector3(1, 1, 1);
const at = (o, x, y, z) => o.set(x * U, y * U, z * U);
const on = (m, o, v, x, y, z) => placed(m, o, v, x * U, y * U, z * U);

/** How much of it is in the rods. */
function charges(m, dt, C, { s, blow, k }) {
  const B = bodyOf(m);
  let to = raging(m) ? 0.34 : 0;
  if (s != null && blow === 'galvanic') to = s < 0 ? 0.3 + 0.9 * ramp(0.05, 0.8, k) : 1.2 * exp(-max(0, s - 0.3) * 4);
  if (s != null && blow === 'heartquake') to = s < 0 ? 0.3 + 0.4 * ramp(0.1, 0.9, k) : 0.8 * exp(-max(0, s - 0.1) * 4);
  if (B.home > HOME.stirs - 0.2 && B.home < HOME.home) to = 0.95;
  const [n, u] = [doing(m, 1), C.into];
  if (n > 0) to = u > STOPS.off && u < STOPS.two ? 0 : exp(-abs(u - STOPS.two - 0.02) * 18);
  B.charge += (max(to, 0.7 * clamp(C.hk, 0, 1)) - B.charge) * soon(dt, to > B.charge ? 14 : 5);
}

/* ------------------------------------------------------------ how he walks ------------------------------------------------------------ */

/** The hoof is picked up high and comes down like a hammer; the bare foot is brought after it. */
function limps(m, C, { s }) {
  const { parts: p, fighter: F, walk: W } = m.model;
  const { a, pace, run } = C;
  // (His left is the one that is on its way while this is above nothing: it comes down at PI.)
  const over = sin(a);
  W.lift = lerp(0.1, 0.27, smooth(clamp(0.5 + over * 0.9, 0, 1)));
  const clop = exp(-3.4 * ((((a - PI) / TAU) % 1) + 1) % 1 * TAU);
  F.base.position.y += pace * U * (0.7 * max(0, over) - 1.1 * clop - 0.4 * max(0, -over));
  p.hip.rotation.z += pace * 0.05 * over;
  p.body.rotation.z -= pace * (0.13 - 0.05 * run) * over;
  p.head.rotation.z += pace * 0.07 * over;
  p.body.rotation.x += pace * 0.05 * clop;
  if (s == null) p.armR.rotation.z += pace * 0.1 * max(0, -over);
  // That leg has never been any good at standing still.
  W.legs[0].held = doing(m, 2) > 0 ? ramp(0.02, 0.09, m.fighting.sp.u0) : 0;
}

/* ------------------------------------------------------------ the table ------------------------------------------------------------ */

/** Where it is in the model, and which way up. */
function board(m, out) {
  _m.multiplyMatrices(placeOf(m.model.parts.body, m.model.root, _n), _o.makeTranslation(BOARD_AT[0] * U, BOARD_AT[1] * U, BOARD_AT[2] * U));
  _m.decompose(out.p, out.q, _s);
  return out;
}
const HOMELY = { p: new Vector3(), q: new Quaternion() };
const L = { p: new Vector3(), q: new Quaternion() };
/** Flat over his head, its legs uppermost; and tipped back, before he lets go. */
const FLAT = turned(PI / 2);
const COCKED = turned(PI / 2 - 0.5);
/** From the joint of his chest: over his head; behind it; and as it goes. */
const OVER = [0, 35, 0.6];
const BEHIND = [0, 34, -5];
const LEAVES = [0, 27, 22];
function overhead(m, k, out) {
  const { body } = m.model.parts;
  board(m, HOMELY);
  const up = ramp(TABLE.comes, TABLE.over, k);
  const back = ramp(TABLE.over, TABLE.cocks, k);
  const cast = clamp((k - TABLE.cocks) / (TABLE.gone - TABLE.cocks), 0, 1);
  on(m, body, _t, ...OVER);
  // Straight up between the rods, and over.
  out.p.set(lerp(HOMELY.p.x, _t.x, up), lerp(HOMELY.p.y, _t.y, smooth(clamp(up * 1.5, 0, 1))), lerp(HOMELY.p.z, _t.z, smooth(clamp(up * 1.7 - 0.7, 0, 1))));
  out.q.copy(HOMELY.q).slerp(FLAT, smooth(clamp(up * 1.6 - 0.6, 0, 1)));
  out.p.lerp(on(m, body, _t, ...BEHIND), back).lerp(on(m, body, _t, ...LEAVES), cast);
  out.q.slerp(COCKED, back).slerp(FLAT, cast);
  return out;
}
/** Puts it there. */
function leaves(m, o, { p, q }) {
  _m.copy(placeOf(o.parent, m.model.root, _n)).invert().multiply(_o.compose(p, q, ONE)).decompose(o.position, o.quaternion, _s);
}
const LIES = 2.4 * U;
function tables(m, dt, { s, blow, k }) {
  const { parts: p, root } = m.model;
  const B = bodyOf(m);
  B.jolt *= exp(-dt * 7);
  const has = p.table;
  const throwing = s != null && blow === 'tableturn';
  if (throwing && s < 0) B.home = -1;
  else if (throwing) B.home = B.home < 0 ? s : B.home + dt;
  else if (B.home < 0) B.home = 9;
  else B.home += dt;
  B.flies = false;
  const far = m.throwTo ?? units(SK.tableturn.off) * U;
  if (B.home < 0 && k > TABLE.grips) {
    if (k < TABLE.gone) overhead(m, k, L);
    else {
      // Over and over, and flat on its back.
      overhead(m, TABLE.gone, L);
      const u = clamp((k - TABLE.gone) / (1 - TABLE.gone), 0, 1);
      B.flies = true;
      L.p.set(lerp(L.p.x, 0, u), lerp(L.p.y, LIES - root.position.y, u) + 20 * U * sin(u * PI), lerp(L.p.z, far, u));
      L.q.premultiply(_q.setFromAxisAngle(_x.set(1, 0, 0), TAU * u));
    }
    leaves(m, has, L);
  } else if (B.home >= 0 && B.home < HOME.home) {
    const h = B.home;
    const bounce = 3.4 * U * abs(sin(min(1, h / 0.3) * PI)) * (1 - min(1, h / 0.3));
    const stirs = ramp(HOME.stirs - 0.1, HOME.lifts, h);
    const u = clamp((h - HOME.stirs) / (HOME.home - HOME.stirs), 0, 1) ** 2.1;
    board(m, HOMELY);
    // Up on its edge, and then the shortest way there is, but for him.
    _a.set(0, LIES - root.position.y, far);
    _b.set(4 * U, 52 * U, far * 0.62);
    _c.set(3 * U, 96 * U, -34 * U);
    const v = 1 - u;
    L.p.set(0, 0, 0).addScaledVector(_a, v ** 3).addScaledVector(_b, 3 * v * v * u).addScaledVector(_c, 3 * v * u * u).addScaledVector(HOMELY.p, u ** 3);
    L.p.y += bounce + 2 * U * stirs * (1 - u);
    L.q.copy(FLAT).multiply(_q.setFromEuler(_e.set(-0.5 * stirs * (1 - u), 0, 0.1 * sin(h * 50) * stirs * (1 - u)))).slerp(HOMELY.q, ramp(0.1, 0.95, u));
    leaves(m, has, L);
    B.flies = u > 0;
  } else {
    if (B.away) { B.jolt = 1; m.fighting.sag.v += 7; B.rang = true; }
    has.position.copy(has.userData.kept);
    has.quaternion.identity();
    // It has never sat quite square since.
    has.rotation.z = 0.05 + 0.05 * B.jolt * sin(clock(m) * 60);
  }
  B.away = has.position.distanceToSquared(has.userData.kept) > 1e-6;
  for (const o of p.straps) o.visible = B.home < 0 ? k > TABLE.comes : B.home < HOME.home;
}

/* ------------------------------------------------------------ his hands ------------------------------------------------------------ */

/** How far past his wrist the middle of the one fist is, and of the other; and of the palms. */
const HAM = 1.2 * U;
const PALMS = { R: 4 * U, L: 2.6 * U };
/** The swing of the haymaker: from his right hand side (this far round, from straight ahead) to his left; how far out, and how high. */
export const SWING = { from: 2.0, to: -1.36, starts: -0.17, ends: 0.2, r: 27, y: 13 };
const swingAt = (q, v) => {
  const a = lerp(SWING.from, SWING.to, q);
  return at(v, 5 + SWING.r * sin(a), SWING.y + 12 * (1 - ramp(0, 0.42, q)) + 9 * ramp(0.62, 1, q), 4 + SWING.r * cos(a));
};
/** Where the fist comes down, in units. */
export const HITS = [1.4, 4.6, 39];
/** On the bandage of light he has for a breast. */
const BREASTS = [PORT.at[0] + 0.6, PORT.at[1] + 0.6, PORT.at[2] + 5.4];
function hands(m, C, { s, blow, k }) {
  const p = m.model.parts;
  const B = bodyOf(m);
  const u = C.into;
  const drop = m.model.root.position.y;
  let [shutR, shutL] = [true, (m.man?.up || 0) > 0.5];
  p.handR.rotation.set(0, 0, 0);
  p.handL.rotation.set(0, 0, 0);
  B.thump = 0;
  if (s != null && blow === 'hamfist' && s > -0.05) handTo(m, 'R', at(_t, HITS[0], HITS[1] + 9 * ramp(0, 1, -s / 0.05), HITS[2]).setY(_t.y - drop), ramp(-0.05, 0, s) * (1 - ramp(0.4, 0.7, s)), 0.3, HAM);
  if (s != null && blow === 'haymaker' && s > SWING.starts - 0.16 && s < SWING.ends + 0.3) {
    const q = clamp((s - SWING.starts) / (SWING.ends - SWING.starts), 0, 1);
    handTo(m, 'R', swingAt(q, _t), ramp(SWING.starts - 0.16, SWING.starts, s) * (1 - ramp(SWING.ends, SWING.ends + 0.3, s)), 0.5, HAM);
  }
  if (s != null && blow === 'galvanic' && s > 0) shutR = shutL = false;
  if (s != null && blow === 'tableturn') {
    const w = s < 0 ? ramp(0.02, TABLE.grips, k) * (1 - ramp(TABLE.gone, TABLE.gone + 0.05, k)) : 0;
    if (w > 0) for (const [h, q] of [['L', -1], ['R', 1]]) {
      // By its edges, where the iron is: first at the top of them, and then in the middle.
      const mid = ramp(TABLE.grips, TABLE.over, k);
      on(m, p.table, _t, q * (BOARD.x + 0.8), lerp(9.6, 0.6, mid), lerp(0, 1.4, mid));
      handTo(m, h, _t, w, 0.5, h === 'R' ? 1.6 * U : 1 * U);
    }
    shutR = shutL = w > 0.4;
  }
  if (s != null && blow === 'heartquake' && s < 0 && k < STAMPS + 0.1) {
    // Lub, dub.
    const hit = max(...DUB.map((t) => exp(-(((k - t) / 0.035) ** 2))));
    B.thump = hit;
    on(m, p.body, _t, BREASTS[0] + 2 * (1 - hit), BREASTS[1] + 1 * (1 - hit), BREASTS[2] + 9 * (1 - hit));
    handTo(m, 'R', _t, ramp(0, 0.1, k) * (1 - ramp(STAMPS - 0.04, STAMPS + 0.1, k)), 0.7, HAM);
  }
  const [looks, stops, paws] = [0, 1, 2].map((n) => doing(m, n));
  if (looks > 0) shutR = shutL = false;
  if (looks > 0) {
    const [up, , , meet, met, part, down] = HANDS;
    const w = looks * ramp(up - 0.04, up + 0.1, u) * (1 - ramp(part + 0.02, down, u));
    const tries = ramp(meet, met, u) * (1 - ramp(part - 0.03, part + 0.04, u));
    // The one, and the other; and they do not go together any way he holds them.
    const slip = tries * 1.8 * sin((u - met) * 44);
    for (const [h, q] of [['L', -1], ['R', 1]]) {
      const seen = q > 0 ? ramp(HANDS[1] - 0.08, HANDS[1], u) * (1 - ramp(HANDS[2] - 0.05, HANDS[2] + 0.02, u)) : ramp(HANDS[2] - 0.03, HANDS[2] + 0.05, u) * (1 - ramp(meet - 0.02, meet + 0.05, u));
      on(m, p.body, _t, q * lerp(8.4, h === 'R' ? 2.1 : 0.9, tries), 8 + 3.6 * seen + (q > 0 ? 0 : slip) + tries * 1.6, 17.4 + 1.8 * seen);
      layHand(m, h, _t, _w.set(-q * 0.1 * (1 - tries), 1, 0.25 + 0.3 * (1 - tries)), _v.set(-q * (tries * 1.2 + 0.2), 0.2 * (1 - tries), -1.2 * (1 - tries) - 0.05), w, PALMS[h], 0.5);
    }
  }
  if (stops > 0) {
    const w = ramp(STOPS.one - 0.09, STOPS.one - 0.03, u) * (1 - ramp(STOPS.two + 0.03, STOPS.two + 0.1, u));
    const hit = max(exp(-(((u - STOPS.one) / 0.012) ** 2)), exp(-(((u - STOPS.two) / 0.012) ** 2)));
    B.thump = hit;
    on(m, p.body, _t, BREASTS[0] + 3 * (1 - hit), BREASTS[1] + 1.4 * (1 - hit), BREASTS[2] + 9 * (1 - hit));
    handTo(m, 'R', _t, w * stops, 0.7, HAM);
    shutR ||= w > 0.3;
  }
  if (paws > 0) {
    // There, now.
    const w = paws * ramp(PAWS.held - 0.1, PAWS.held, u) * (1 - ramp(PAWS.down + 0.04, PAWS.back, u));
    on(m, p.legL, _t, -1 - 1.4 * abs(sin((u - PAWS.held) * 60)), -8.4, 6.4);
    layHand(m, 'L', _t, _w.set(0.5, -0.5, 0.7), _v.set(0.2, -1, -0.5), w, PALMS.L, -0.7);
  }
  // Otherwise the thin one is held in against him, as if it had been hurt.
  if (shutR !== p.fistR.visible) { p.fistR.visible = shutR; for (const o of p.openR) o.visible = !shutR; }
  if (shutL !== p.fistL.visible) { p.fistL.visible = shutL; for (const o of p.openL) o.visible = !shutL; }
}

/* ------------------------------------------------------------ his heart ------------------------------------------------------------ */

/** It goes twice, and waits. `T` in beats. */
const lubdub = (T) => { const q = ((T % 1) + 1) % 1; return exp(-q * 11) + (q > 0.26 ? 0.7 * exp(-(q - 0.26) * 11) : 0); };
function beats(m, dt, C, { s, blow, k }) {
  const { parts: p, fire } = m.model;
  const B = bodyOf(m);
  const T = clock(m);
  const [n, u] = [doing(m, 1), C.into];
  let q = lubdub(T * (raging(m) ? 2 : 1.05));
  if (s != null && blow === 'heartquake' && s < 0 && k < STAMPS) q = B.thump * 1.6;
  if (s != null && blow === 'heartquake' && s >= 0) q = 1.8 * exp(-s * 5);
  if (n > 0 && u > STOPS.off && u < STOPS.two + 0.04) q = u < STOPS.two - 0.004 ? 0 : 2;
  const out = n > 0 && u > STOPS.off && u < STOPS.two;
  p.heart.scale.setScalar(1.05 + 0.36 * q);
  B.dim = (B.dim ?? 1) + ((out ? 0.16 : 1) - (B.dim ?? 1)) * soon(dt, out ? 5 : 20);
  lights(fire, B.dim * (0.92 + 0.12 * q + 0.24 * B.charge + 0.04 * sin(T * 31)));
}

/* ------------------------------------------------------------ his face ------------------------------------------------------------ */

/** An eye, and a button. When it is going badly the button comes down on its thread, and there is something behind that too. */
function faces(m, dt, C) {
  const p = m.model.parts;
  const B = bodyOf(m);
  const T = clock(m);
  B.open += ((raging(m) ? 1 : 0) - B.open) * soon(dt, 3);
  const blinks = (T % 3.3) < 0.13 || (doing(m, 1) > 0 && C.into > STOPS.knows && C.into < STOPS.one);
  p.eyeR.scale.set(1, blinks ? 0.12 : 1, 1);
  p.eyeL.visible = B.open > 0.3;
  p.eyeL.scale.setScalar(max(0.001, B.open * (0.8 + 0.2 * sin(T * 19))));
  const low = 2.3 * smooth(B.open);
  p.button.position.set(BUTTON[0] * U, (BUTTON[1] + 1.4 - low) * U, (BUTTON[2] + 0.5 * B.open) * U);
  const [x, z] = drift(m, C, T, 1);
  swing(m, 'button', p.button, dt, { x: (x * 1.4 - p.head.rotation.x * 0.4) * B.open - 0.06, z: z * 2 * B.open - p.head.rotation.z * B.open, stiff: 60, damp: 2.4 });
}

/** The mane of it lies down his back, and when the rods are alight it does not. */
const LIES_AT = [-1.3, -1.86, -2.3, -2.62];
const STANDS_AT = [0.1, -0.44, -1.06, -1.6];
function bristles(m, dt, C) {
  const p = m.model.parts;
  const B = bodyOf(m);
  const T = clock(m);
  B.mane += (clamp(B.charge * 1.2, 0, 1.1) - B.mane) * soon(dt, 9);
  p.mane.forEach((o, i) => {
    const up = B.mane;
    o.rotation.set(lerp(LIES_AT[i], STANDS_AT[i], up) + 0.05 * sin(T * 2.1 + i) + 0.09 * up * sin(T * 37 + i * 2) - 0.05 * C.pace * sin(C.a * 2 - 0.5 * i), 0, 0.12 * sin(i * 2.4) + 0.06 * up * sin(T * 41 + i));
    o.scale.set(1, 1 + 0.24 * up, 1);
  });
}

/* ------------------------------------------------------------ what hangs from him ------------------------------------------------------------ */

function hangs(m, dt, C) {
  const p = m.model.parts;
  const B = bodyOf(m);
  const t = clock(m);
  const [x, z] = drift(m, C, t, 1);
  const { sp } = m.fighting;
  // A horse's tail has its own ideas. It is after a fly.
  const flick = ramp(0, 0.06, (t % 4.3) / 4.3) * (1 - ramp(0.1, 0.24, (t % 4.3) / 4.3)) * sin(t * 9);
  swing(m, 'tail0', p.tail0, dt, { x: x * 0.7 + 0.16 - sp.tip * 0.7 + 0.5 * B.mane, z: z * 0.8 + 0.5 * flick, stiff: 50, damp: 5 });
  swing(m, 'tail1', p.tail1, dt, { x: x * 0.9 + 0.3 * B.mane, z: z * 1.1 + 0.8 * flick, stiff: 34, damp: 3.4 });
  p.straps.forEach((o, i) => swing(m, `strap${i}`, o, dt, { x: x * 1.1 - sp.lean, z: z * 1.2, stiff: 44, damp: 2.8 }));
  p.loose.forEach((o, i) => {
    o.visible = B.open > 0.5;
    if (o.visible) { swing(m, `loose${i}`, o, dt, { x: x * 0.9 - sp.lean * 0.9, z: z + 0.1 * sin(t * 3 + i), stiff: 60, damp: 3 }); o.scale.setScalar(ramp(0.5, 1, B.open)); }
  });
  // The arm is only just on.
  p.armL.position.set((THIN.shoulder[0] - 2 * B.open - 0.5 * B.open * sin(t * 5)) * U, (THIN.shoulder[1] - 1.3 * B.open) * U, THIN.shoulder[2] * U);
  p.gap.visible = B.open > 0.1;
  p.gap.scale.setScalar(max(0.001, B.open * (0.92 + 0.12 * sin(t * 23))));
}

/* ------------------------------------------------------------ the lightning ------------------------------------------------------------ */

/** How many lengths of it there are to draw with. */
export const ARCS = 230;
const HOT = new Color(1, 1, 1);
const BLUE = new Color(0.36, 0.7, 1);
/** Draws a crooked line of it from `a` to `b` (in the model, which it leaves alone): `n` lengths, `wide` units, put out by `jag` units. */
function bolt(m, a, b, { n = 6, wide = 0.8, jag = 2, R, hue = HOT, flat = false }) {
  const { arcs } = m.model;
  _x.copy(b).sub(a);
  const long = _x.length();
  if (long < 1e-4) return;
  _y.set(abs(_x.y) > 0.9 * long ? 1 : 0, abs(_x.y) > 0.9 * long ? 0 : 1, 0).cross(_x).normalize();
  _z.crossVectors(_x, _y).normalize();
  _v.copy(a);
  for (let i = 1; i <= n && arcs.used < ARCS; i++) {
    const q = i / n;
    const off = i < n ? jag * U : 0;
    _w.copy(a).addScaledVector(_x, q).addScaledVector(_y, (R() - 0.5) * 2 * off).addScaledVector(_z, (R() - 0.5) * 2 * off * (flat ? 0.4 : 1));
    if (flat) _w.y = max(_w.y, a.y * 0.6);
    _t.copy(_w).sub(_v);
    const l = _t.length();
    _q.setFromUnitVectors(_s.set(0, 1, 0), _t.divideScalar(l || 1));
    const w = wide * (0.8 + 0.4 * R());
    arcs.setMatrixAt(arcs.used, _m.compose(_t.copy(_v).add(_w).multiplyScalar(0.5), _q, _s.set(w, l / U + w * 0.6, w)));
    arcs.setColorAt(arcs.used++, hue);
    _v.copy(_w);
  }
}
/** The six ways it goes, from straight ahead. */
const WAYS = SK.galvanic.arms;
const FAR = units(SK.galvanic.l);
/** It is let go; it is at the end; it is on its way out of the floor again; it is over: seconds from the landing. */
export const BURST = [-0.06, 0.1, 0.42, 0.62];
export const QUAKE = { in: units(SK.heartquake.r0), out: units(SK.heartquake.r) };
function strikes(m, C, { s, blow, k }) {
  const { parts: p, arcs, root } = m.model;
  const B = bodyOf(m);
  const T = clock(m);
  const drop = root.position.y;
  arcs.used = 0;
  const R = monsterJitter(m, 'arcs', 22);
  const rod = (q, h, v) => { const [x, y, z] = alongRod(h); return on(m, p.body, v, q * x, y, z); };
  /* Between the rods, from the bottom to the top, over and over: all the time, when he is hard pressed. */
  const wild = B.charge > 0.16;
  const [each, takes] = wild ? [0.42, 1] : [3.4, 0.3];
  const q = (T % each) / each / takes;
  if (q < 1 && B.dim > 0.5) bolt(m, rod(-1, lerp(0.3, 1, q), _a), rod(1, lerp(0.3, 1, q), _b), { n: 6, wide: 0.5 + 0.5 * B.charge, jag: 1.4 + 3 * q, R });
  p.tips.forEach((o, i) => o.scale.setScalar(max(0.05, (0.34 + 1.05 * B.charge) * (0.8 + 0.4 * R()) * (B.dim ?? 1) * (i ? 1 : 0.96))));
  if (B.open > 0.5) {
    // Along the places where he is not sewn any more.
    on(m, p.body, _a, -9.4, 11, 2);
    bolt(m, _a, on(m, p.armL, _b, 1.4, 0, 0), { n: 3, wide: 0.5, jag: 1, R, hue: BLUE });
    if ((T * 1.7) % 1 < 0.4) bolt(m, on(m, p.body, _a, -1.2, 13, 6.4), on(m, p.body, _b, PORT.at[0], PORT.at[1] + 3.4, PORT.at[2] + 0.4), { n: 4, wide: 0.5, jag: 1, R, hue: BLUE });
    if ((T * 1.3 + 0.5) % 1 < 0.4) bolt(m, on(m, p.body, _a, 9.4, 1.4, 5), on(m, p.body, _b, PORT.at[0] + 3.4, PORT.at[1], PORT.at[2] + 0.4), { n: 4, wide: 0.5, jag: 1, R, hue: BLUE });
  }
  if (blow === 'galvanic' && s != null) {
    if (s < 0) {
      // In at the rods from all round him.
      const n = floor(5 * ramp(0.25, 0.9, k));
      for (let i = 0; i < n; i++) { const a = R() * TAU; const r = 16 + 26 * R(); bolt(m, at(_a, sin(a) * r, 2 + 24 * R(), cos(a) * r), rod(i % 2 ? 1 : -1, 1, _b), { n: 6, wide: 0.5, jag: 3, R, hue: BLUE }); }
    } else if (s < BURST[3]) {
      const front = FAR * ramp(BURST[0], BURST[1], s);
      const from = lerp(9, FAR, ramp(BURST[2], BURST[3], s));
      const thin = 1 - 0.7 * ramp(0.2, BURST[3], s);
      on(m, p.body, _d, ...PORT.at);
      for (let i = 0; i < WAYS; i++) {
        const a = (i / WAYS) * TAU;
        const out = (l, v, y = 1.6) => at(v, sin(a) * l, y, cos(a) * l).setY(y * U - drop);
        if (s < BURST[2]) bolt(m, rod(sin(a) < -0.01 ? -1 : 1, 1, _a), out(min(16, front), _b), { n: 5, wide: 1.1 * thin, jag: 3, R });
        const lo = max(from, min(16, front));
        if (front > lo + 1) {
          bolt(m, out(lo, _a), out(front, _b), { n: 13, wide: 1.7 * thin, jag: 5, R, flat: true });
          bolt(m, out(lo, _a), out(front, _b), { n: 10, wide: 0.9 * thin, jag: 8, R, hue: BLUE, flat: true });
        }
      }
    }
  }
  if (blow === 'heartquake' && s != null) {
    if (s < 0 && k > STAMPS) bolt(m, on(m, p.body, _a, ...PORT.at), on(m, p.footL, _b, 0, 0, 1), { n: 7, wide: 0.7, jag: 2, R, hue: BLUE });
    if (s >= 0 && s < 0.5) {
      // Out over the floor in a ring, as it does over water.
      const r = lerp(QUAKE.in * 0.4, QUAKE.out, ramp(0, 0.44, s) ** 0.8);
      const n = 12;
      for (let i = 0; i < n; i++) { const [a, b] = [(i / n) * TAU, ((i + 1) / n) * TAU]; const h = (1.6 + 3 * R()) * U - drop; bolt(m, at(_a, sin(a) * r, 0, cos(a) * r).setY(h), at(_b, sin(b) * r, 0, cos(b) * r).setY(h), { n: 6, wide: 1.5 * (1 - 0.6 * ramp(0.24, 0.5, s)), jag: 3.4, R, hue: i % 2 ? HOT : BLUE, flat: true }); }
    }
  }
  if (blow === 'hamfist' && s != null && s >= 0 && s < 0.3) for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU + R();
    const l = (8 + 26 * ramp(0, 0.12, s)) * (0.7 + 0.3 * R());
    bolt(m, at(_a, HITS[0], 1.4, HITS[2]).setY(1.4 * U - drop), at(_b, HITS[0] + sin(a) * l, 1, HITS[2] + cos(a) * l).setY(1 * U - drop), { n: 5, wide: 0.9, jag: 3, R, hue: i % 2 ? HOT : BLUE, flat: true });
  }
  if (blow === 'haymaker' && s != null && s > SWING.starts && s < SWING.ends + 0.1) for (let i = 0; i < 3; i++) bolt(m, on(m, p.handR, _a, 0, -1, 0), on(m, p.elbowR, _b, (R() - 0.5) * 12, -2 - 6 * R(), (R() - 0.5) * 12), { n: 4, wide: 0.7, jag: 2, R, hue: i ? BLUE : HOT });
  // What fetches the table.
  if (B.home > HOME.stirs - 0.14 && B.home < HOME.home) for (const [i, e] of [[-1, 1], [1, 1], [-1, -1], [1, -1]].entries()) if (i < 2 || R() < 0.5) bolt(m, rod(e[0], 1, _a), on(m, p.table, _b, e[0] * BOARD.x, e[1] * BOARD.y, 0), { n: 9, wide: 0.8, jag: 4, R, hue: i % 2 ? HOT : BLUE });
  put(arcs);
  nails(m, { s, blow, k }, drop);
}
/** Whatever of it was not used is nowhere. */
function put(arcs) {
  for (let i = arcs.used; i < (arcs.was ?? ARCS); i++) arcs.setMatrixAt(i, _m.makeScale(0.001, 0.001, 0.001).setPosition(0, 1, 0));
  arcs.was = arcs.used;
  arcs.visible = arcs.used > 0;
  arcs.instanceMatrix.needsUpdate = true;
  if (arcs.instanceColor) arcs.instanceColor.needsUpdate = true;
}

/** Everything in the room that is iron, and is not held down. */
export const NAILS = 34;
const NAIL = Array.from({ length: NAILS }, (_, i) => { const h = (n) => { const v = sin(i * 127.1 + n * 311.7) * 43758.5453; return v - floor(v); }; return { a: (i / NAILS) * TAU * 5 + h(1), r: 22 + 46 * h(2), y: 26 + 34 * h(3), late: 0.3 * h(4), big: 0.9 + 0.9 * h(5), turn: h(6) * TAU, out: 40 + 60 * h(7) }; });
function nails(m, { s, blow, k }, drop) {
  const { nails: o } = m.model;
  const T = clock(m);
  o.visible = s != null && blow === 'galvanic' && s < 0.8 && (s >= 0 || k > 0.1);
  if (!o.visible) return;
  NAIL.forEach((n, i) => {
    const up = s < 0 ? ramp(0.1 + n.late, 0.62 + n.late, k) : 1;
    // Round him and in, shaking; and when it goes, away.
    const f = max(0, s);
    const a = n.a + 1.1 * up + (s < 0 ? 0 : 0.2);
    const r = lerp(n.r, n.r * 0.52 + 5, up) + n.out * 2.4 * f;
    const y = max(1.2, 1.2 + (n.y - 1.2) * up + 40 * f - 330 * f * f);
    const down = s > 0 && y <= 1.21;
    const shake = up * (1 - min(1, f * 8)) * 0.5;
    const tips = down ? PI / 2 : (1 - up) * PI / 2 + 0.7 * up + f * 15;
    const size = n.big * 1.5 * min(1, up * 4) * (1 - ramp(0.6, 0.8, f)) + 0.001;
    _q.setFromEuler(_e.set(tips, n.turn + a + f * 9, down ? n.turn : 0));
    // (It gets up off the floor by the one end of it, and does not go through it with the other.)
    at(_t, sin(a) * r + shake * sin(T * 71 + i), 0, cos(a) * r + shake * sin(T * 63 + i * 2)).y = max(y, size * (0.8 + 1.8 * abs(cos(tips)))) * U - drop;
    o.setMatrixAt(i, _m.compose(_t, _q, _s.setScalar(size)));
  });
  o.instanceMatrix.needsUpdate = true;
}

/* ------------------------------------------------------------ what comes off him ------------------------------------------------------------ */

const BITS = [0xffffff, 0xd2f0ff, 0x86d0ff, 0x3f94ff];
const DUST = [0x7a6a5a, 0x5a4a3c, 0x94826c];
function sheds(m, C, { s, blow, k }) {
  const g = m.game;
  if (!g?.fx?.emit) return;
  const p = m.model.parts;
  const B = bodyOf(m);
  const spark = (R, up = 1) => g.fx.emit(_v.x, _v.y, _v.z, (R() - 0.5) * 3, R() * 2.4 * up, (R() - 0.5) * 3, BITS[(R() * 4) | 0], 0.07 + 0.07 * R(), 0.5, 8);
  for (const { R } of monsterEvents(m, 'rods', 1.4 + 26 * B.charge)) { p.tips[R() < 0.5 ? 0 : 1].getWorldPosition(_v); spark(R); }
  for (const { R } of monsterEvents(m, 'seams', 12, B.open > 0.5)) { p.body.localToWorld(R() < 0.4 ? at(_v, -11.4, 10, 2) : at(_v, -1.4 + (R() - 0.5) * 3, R() * 14, 8.4)); spark(R, 0.4); }
  const once = (key, when) => { const now = when && B[key] !== true; B[key] = when; return now; };
  if (once('rings', !!B.rang)) { p.table.getWorldPosition(_v); g.fx.burst?.(_v.x, _v.y, _v.z, BITS, 30, 6, 0.12, 0.6); g.audio?.noise?.(0.2, { freq: 900, q: 2, type: 'bandpass', gain: 0.2 }); }
  B.rang = false;
  if (once('thumps', B.thump > 0.8)) { p.heart.getWorldPosition(_v); g.fx.burst?.(_v.x, _v.y, _v.z, BITS, 12, 4, 0.1, 0.5); }
  if (s == null) { for (const key of ['fell', 'hit', 'stamped', 'off']) B[key] = false; return; }
  if (once('hit', blow === 'hamfist' && s >= 0 && s < 0.2)) { m.obj.localToWorld(at(_v, HITS[0], 1, HITS[2])); g.fx.dust?.(_v.x, _v.y, _v.z, 26, 3.4, DUST[0]); g.fx.burst?.(_v.x, _v.y + 0.3, _v.z, [...DUST, ...BITS], 34, 7, 0.16, 0.8); }
  if (once('fell', blow === 'tableturn' && s >= 0 && s < 0.2)) { p.table.getWorldPosition(_v); g.fx.dust?.(_v.x, m.y, _v.z, 30, 3.6, DUST[0]); g.fx.burst?.(_v.x, _v.y + 0.3, _v.z, [0x7f5933, 0x5a3c22, 0x5a5f6e, 0xcda270], 36, 7, 0.18, 0.9); }
  if (once('stamped', blow === 'heartquake' && s >= 0 && s < 0.2)) { p.footL.getWorldPosition(_v); g.fx.dust?.(_v.x, m.y, _v.z, 24, 3, DUST[0]); g.fx.burst?.(_v.x, m.y + 0.3, _v.z, [...BITS, ...DUST], 34, 7, 0.14, 0.8); }
  if (blow === 'haymaker') for (const { R } of monsterEvents(m, 'swung', 70, s > SWING.starts && s < SWING.ends)) { p.handR.getWorldPosition(_v); spark(R); }
  if (blow === 'galvanic' && s < 0) for (const { R } of monsterEvents(m, 'drawn', 40, k > 0.2)) { const [a, r] = [R() * TAU, 2 + R() * 4]; m.obj.localToWorld(at(_v, 0, 0, 0)); g.fx.emit(_v.x + sin(a) * r, _v.y + 0.1, _v.z + cos(a) * r, -sin(a) * 2, 5 + 4 * R(), -cos(a) * 2, BITS[(R() * 4) | 0], 0.1, 0.6, -2); }
}

/* ------------------------------------------------------------ the end of him ------------------------------------------------------------ */

/**
 * By seconds since: it goes out of the rods; the table is off his back, and stands; he sits down against it; he looks at the one hand, and
 * the other; he holds the one with the other; his heart goes, and goes, and does not; three lights are out of him, and away; and he is not there.
 */
export const DONE = { shorts: 0.34, off: 0.3, stands: 0.86, sits: [0.5, 1.24], up: [1.2, 1.56], one: 1.62, other: 2.1, holds: [2.5, 2.96], beats: [0.9, 1.5, 2.2, 3.1], stops: 3.5, leave: [3.6, 5.5], sinks: [5.3, 6], gone: 6 };
const JOINTS = {
  base: [turned(-0.1, 0.1), turned(-0.16)], body: [turned(-0.4, -0.2), turned(0.3)], head: [turned(-0.5, 0, 0.2), turned(0.1)],
  legL: [turned(-0.3, 0, -0.1), turned(-1.62, 0, -0.34)], legR: [turned(0.2, 0, 0.1), turned(-1.36, 0, 0.2)],
  kneeL: [turned(0.5), turned(1.3)], kneeR: [turned(0.4), turned(0.24)], footL: [turned(-0.1), turned(0.5)], footR: [turned(-0.2), turned(-0.3)],
  armL: [turned(-0.6, 0, -1.2), turned(-0.5, 0, -0.2)], armR: [turned(-0.7, 0, 1.2), turned(-0.5, 0, 0.2)], elbowL: [turned(-0.5), turned(-1.2)], elbowR: [turned(-0.5), turned(-1.2)],
};
/** Where the table stands, in units, leaning on nothing; and how far back it leans. */
const STANDS = [0, 16.2, -17.4];
const LEANS = turned(-0.14);
/** `u` seconds from his death. */
export function letGo(m, dt, u) {
  const { root, parts: p, walk: W, fighter: F, mat, fire, arcs } = m.model;
  const o = m.obj;
  const { base } = F;
  m.lasts = DONE.gone + 0.6;
  const joints = { base, body: p.body, head: p.head, legL: W.legs[0].hip, legR: W.legs[1].hip, kneeL: W.legs[0].knee, kneeR: W.legs[1].knee, footL: W.legs[0].foot, footR: W.legs[1].foot, armL: p.armL, armR: p.armR, elbowL: p.elbowL, elbowR: p.elbowR };
  const D = (m.ending ||= {
    from: Object.fromEntries(Object.entries(joints).map(([k, j]) => [k, j.quaternion.clone()])), at: base.position.clone(), R: monsterDice(m, 'ending', 0),
    balls: [...W.legs.flatMap((L) => [[L.foot, 0, -1, 4.6, 1.2], [L.foot, 0, -1, -2.4, 1.2], [L.knee, 0, 0, 0, 2.6]]), [p.hip, 3.4, -2.4, -1, 4.6], [p.hip, -3.4, -2.4, -1, 4.6]].map(([j, ...v]) => [j, ...v.map((n) => n * U)]),
  });
  const loose = (key, node) => { if (!D[key]) { o.attach(node); D[key] = [node.position.clone(), node.quaternion.clone()]; } return D[key]; };
  const strain = smooth(clamp(u / DONE.shorts, 0, 1));
  const sits = ramp(...DONE.sits, u);
  const sinks = clamp((u - DONE.sinks[0]) / (DONE.sinks[1] - DONE.sinks[0]), 0, 1);
  for (const [k, j] of Object.entries(joints)) j.quaternion.copy(D.from[k]).slerp(JOINTS[k][0], strain).slerp(JOINTS[k][1], sits);
  // It has him yet.
  const jerks = (1 - ramp(0.2, 0.7, u)) * 0.12;
  p.body.rotateZ(jerks * sin(u * 61));
  p.head.rotateX(jerks * 2 * sin(u * 47));
  p.body.scale.setScalar(1);
  root.position.set(0, 0, 0);
  root.rotation.set(0, 0, 0);
  const lands = u > DONE.sits[1] ? exp(-(u - DONE.sits[1]) * 9) * sin((u - DONE.sits[1]) * 24) : 0;
  base.position.set(lerp(lerp(D.at.x, F.at.x, strain), 0, sits), lerp(lerp(D.at.y, F.at.y, strain), 6.6 * U, sits ** 1.5), lerp(lerp(D.at.z, F.at.z, strain), -5 * U, sits));
  base.position.y += under(o, D.balls, 0.01) - 34 * sinks ** 2 * U;
  p.armL.position.set(THIN.shoulder[0] * U, THIN.shoulder[1] * U, THIN.shoulder[2] * U);

  /* The table. It is off him at last, and it stands behind him. */
  const table = loose('table', p.table);
  const f = clamp((u - DONE.off) / (DONE.stands - DONE.off), 0, 1);
  p.table.position.copy(table[0]).lerp(at(_v, ...STANDS), smooth(f));
  p.table.position.y += (4 * sin(f * PI) - 40 * sinks ** 2) * U;
  p.table.quaternion.copy(table[1]).slerp(LEANS, smooth(f));
  if (f >= 1) p.table.rotateX(0.05 * lands);
  for (const q of p.straps) q.visible = false;

  /* He looks at them. */
  p.handR.rotation.set(0, 0, 0);
  p.handL.rotation.set(0, 0, 0);
  const lifts = ramp(...DONE.up, u);
  const [one, other] = [ramp(DONE.one - 0.16, DONE.one, u), ramp(DONE.other - 0.16, DONE.other + 0.04, u)];
  const holds = ramp(...DONE.holds, u);
  const bows = ramp(DONE.stops - 0.2, DONE.stops + 0.5, u);
  p.head.rotateX(0.34 * lifts + 0.22 * holds + 0.26 * bows);
  p.head.rotateY((0.42 * one - 0.84 * other + 0.42 * holds) * (1 - 0.6 * bows));
  p.head.rotateZ(0.16 * holds);
  if (lifts > 0) {
    for (const [h, q] of [['R', 1], ['L', -1]]) {
      const seen = q > 0 ? one * (1 - other) : other;
      on(m, p.body, _t, q * 7.4, 6.6 + 4 * seen, 16 + 1.6 * seen);
      // The big one lies open in his lap, and the thin one is in it.
      on(m, p.hip, _a, q > 0 ? 1.4 : 0.6, q > 0 ? 4.4 : 7.2, q > 0 ? 13.6 : 14.4);
      _t.lerp(_a, holds);
      layHand(m, h, _t, _w.set(-q * (0.2 + 0.8 * holds), 1 - 0.95 * holds, 0.4 + 0.2 * holds), _v.set(-q * 0.3 * (1 - holds), q > 0 ? holds : 0.2 - 1.2 * holds, -1 + holds), lifts, PALMS[h], 0.5);
    }
  }
  const shut = u < 0.5;
  p.fistR.visible = p.fistL.visible = shut;
  for (const q of [...p.openR, ...p.openL]) q.visible = !shut;

  /* It goes out of him. */
  const last = max(0, ...DONE.beats.filter((b) => u >= b).map((b) => 1.4 * exp(-(u - b) * 6) + (u > b + 0.24 ? exp(-(u - b - 0.24) * 6) : 0)));
  p.heart.scale.setScalar(max(0.4, 0.8 + 0.3 * last));
  const lit = lerp(1.4, 0.5, ramp(0.1, DONE.sits[1], u)) * (1 - 0.92 * ramp(DONE.stops - 0.2, DONE.stops + 0.2, u)) + 0.3 * last;
  lights(fire, max(0.05, lit));
  p.jaw.rotation.x += ((0.5 * strain * (1 - sits) + 0.08) - p.jaw.rotation.x) * soon(dt, 9);
  p.eyeR.scale.set(1, max(0.1, 1 - ramp(DONE.stops - 0.3, DONE.stops, u)), 1);
  p.eyeL.visible = p.eyeL.visible && u < DONE.stops;
  p.gap.visible = p.gap.visible && u < 0.8;
  p.mane.forEach((q, i) => { q.rotation.x += (LIES_AT[i] - q.rotation.x) * soon(dt, u < 0.4 ? 0 : 5); q.scale.y += (1 - q.scale.y) * soon(dt, 5); });
  const wild = 1 - ramp(0.4, 1, u);
  p.tips.forEach((q) => q.scale.setScalar(max(0.05, 1.4 * wild)));
  arcs.used = 0;
  m.model.nails.visible = false;
  if (wild > 0.1) {
    const R = monsterJitter(m, 'arcs', 22);
    const rod = (q, h, v) => { const [x, y, z] = alongRod(h); return on(m, p.body, v, q * x, y, z); };
    for (let i = 0; i < 7 * wild; i++) { const a = R() * TAU; const r = 14 + 26 * R(); bolt(m, rod(i % 2 ? 1 : -1, 1, _a), at(_b, sin(a) * r, 1, cos(a) * r), { n: 8, wide: 0.9 * wild, jag: 4, R, hue: i % 2 ? HOT : BLUE }); }
    bolt(m, rod(-1, 1, _a), rod(1, 1, _b), { n: 6, wide: 1, jag: 3, R });
  }
  put(arcs);
  p.button.position.y += ((BUTTON[1] + 1.4) * U - 2.3 * U - p.button.position.y) * soon(dt, 6);
  swing(m, 'button', p.button, dt, { x: -0.3 * holds, z: 0, stiff: 60, damp: 2.4 });
  swing(m, 'tail0', p.tail0, dt, { x: -1.1 * sits, z: 0.7 * sits, stiff: 40, damp: 6 });
  swing(m, 'tail1', p.tail1, dt, { x: -0.3 * sits, z: 0.4 * sits, stiff: 30, damp: 5 });
  p.loose.forEach((q, i) => { if (q.visible) swing(m, `loose${i}`, q, dt, { x: -0.3 * sits, z: 0, stiff: 60, damp: 3 }); });

  /* And there were three of them. */
  away(m, u);
  base.visible = p.table.visible = sinks < 1;
  for (const d of F.drapes) stirDrape(d, dt, { limbs: W.legs, fwd: 0.9 * sits, open: 0.5 * sits });
  mat.emissive?.setRGB(0, 0, 0);
  falls(m, u, D);
}
/** The horse is off at a gallop, once round him and up; the dancing-master goes up in three-time; and the smith goes straight up. */
function away(m, u) {
  const p = m.model.parts;
  const f = clamp((u - DONE.leave[0]) / (DONE.leave[1] - DONE.leave[0]), 0, 1);
  const shown = f > 0 && f < 1;
  for (const o of [p.ghost, ...p.souls]) { o.visible = shown; if (!shown) { o.position.set(0, 1, 0); o.scale.setScalar(0.001); } }
  if (!shown) return;
  const size = ramp(0, 0.16, f) * (1 - ramp(0.82, 1, f));
  const a = -2.2 + 5.6 * f;
  const r = 14 + 26 * f;
  const leap = f * 6;
  p.ghost.position.copy(at(_t, sin(a) * r, 2 + 52 * f ** 2 + 3.4 * abs(sin(leap * PI)), -4 + cos(a) * r));
  p.ghost.rotation.set(-0.3 * f + 0.24 * cos(leap * TAU), a + PI / 2, 0.16, 'YXZ');
  p.ghost.scale.setScalar(max(0.001, 1.15 * size));
  // One, two, three.
  const w = f * 5;
  p.souls[0].position.copy(at(_t, -9 + 9 * cos(w * 2.4), 26 + 46 * f, 8 + 9 * sin(w * 2.4)));
  p.souls[0].rotation.set(0.4 * sin(w * 7), w * 3, 0.4 * cos(w * 7));
  p.souls[1].position.copy(at(_t, 9 + 1.4 * sin(w * 1.3), 24 + 38 * f, 7));
  p.souls[1].rotation.set(0, w, 0);
  p.souls[0].scale.setScalar(max(0.001, 1.5 * size));
  p.souls[1].scale.setScalar(max(0.001, 2.1 * size));
}
function falls(m, u, D) {
  const g = m.game;
  if (!g?.fx?.emit) return;
  const p = m.model.parts;
  const once = (key, when) => u >= when && !D[key] && (D[key] = true);
  const { R } = D;
  const spray = (n, v) => { for (let i = 0; i < n; i++) g.fx.emit(_v.x, _v.y, _v.z, (R() - 0.5) * v, R() * v * 0.7, (R() - 0.5) * v, BITS[(R() * 4) | 0], 0.08 + 0.1 * R(), 0.8, 7); };
  if (once('bang', 0.02)) for (const o of p.tips) { o.getWorldPosition(_v); spray(26, 9); }
  if (once('stood', DONE.stands)) { p.table.getWorldPosition(_v); g.fx.dust?.(_v.x, m.y, _v.z, 14, 2.4, DUST[0]); }
  if (once('sat', DONE.sits[1] - 0.06)) g.fx.dust?.(m.x, m.y, m.z, 22, 3, DUST[0]);
  if (once('out', DONE.leave[0])) { p.heart.getWorldPosition(_v); spray(30, 4); }
  for (const { R: E } of monsterEvents(m, 'goes', 40, u > DONE.leave[0] && u < DONE.leave[1] - 0.2)) { p.ghost.getWorldPosition(_v); g.fx.emit(_v.x + (E() - 0.5) * 2, _v.y + 1 + E() * 1.4, _v.z + (E() - 0.5) * 2, 0, 0.4, 0, BITS[(E() * 4) | 0], 0.1, 0.9, -0.2); }
  if (once('dusty', DONE.sinks[0] + 0.1)) g.fx.dust?.(m.x, m.y, m.z, 26, 3.4, DUST[2]);
}

/* ------------------------------------------------------------ the whole of him ------------------------------------------------------------ */

/** Many of one piece, drawn at once. */
function many(root, form, piece, mat, n) {
  const o = new InstancedMesh(form.geos[piece].glow || form.geos[piece].solid, mat, n);
  o.instanceMatrix.setUsage(DynamicDrawUsage);
  o.frustumCulled = false;
  o.boundingSphere = new Sphere(new Vector3(0, 1, 0), 3);
  o.userData.sharedGeo = true;
  o.castShadow = false;
  for (let i = 0; i < n; i++) o.setMatrixAt(i, _m.makeScale(0.001, 0.001, 0.001).setPosition(0, 1, 0));
  o.visible = false;
  root.add(o);
  return o;
}
/** Where a stitch has gone, from the joint of his chest. */
const ENDS = [[-1.4, 12.6, 6.8], [-1.6, 7, 8.4], [4.6, 1.8, 8.6], [8.4, 1.6, 5.4], [-10, 9, 5]];
const LOOK = {
  unit: U, bones: PATCH_BONES, burns: true, kind: PATCH_KIND, skirts: 'skirts', skirtTop: -1.4, jaw: HINGE,
  hem: { stiff: 60, damp: 6.4, wide: 0.16 }, gait: { stride: 0.94, lift: 0.2, swing: 0.6, wide: 0.03 },
  extra(p, hang) {
    p.openR = p.handR.children.filter((o) => o.isMesh);
    p.openL = p.handL.children.filter((o) => o.isMesh);
    p.fistR = hang(p.handR, [0, 0, 0], 'fistR');
    p.fistL = hang(p.handL, [0, 0, 0], 'fistL');
    // The dancing-master's arm: it is longer, and set on lower.
    p.armL.position.set(...THIN.shoulder.map((n) => n * U));
    p.elbowL.position.y = -THIN.arm * U;
    p.handL.position.y = -THIN.fore * U;
    p.collar = hang(p.body, [0, 0, 0], 'collar');
    p.tips = [-1, 1].map((s) => hang(p.body, [s * RODS[0], RODS[1] + 1, RODS[2]], 'tip'));
    p.heart = hang(p.body, [PORT.at[0], PORT.at[1], PORT.at[2] - 0.2], 'heart');
    p.eyeR = hang(p.head, EYE, 'eye');
    p.eyeL = hang(p.head, [BUTTON[0], BUTTON[1], BUTTON[2] - 0.2], 'eye');
    p.button = hang(p.head, [BUTTON[0], BUTTON[1] + 1.4, BUTTON[2]], 'button');
    p.earL = hang(p.head, EAR, 'earL');
    p.mane = MANE.map((a, i) => { const o = hang(p.head, a, 'hank'); o.rotation.x = LIES_AT[i]; return o; });
    p.tail0 = hang(p.hip, TAIL_AT, 'tail0');
    p.tail1 = hang(p.tail0, [0, -TAIL, 0], 'tail1');
    p.table = hang(p.body, BOARD_AT, 'board');
    p.table.userData.kept = p.table.position.clone();
    p.straps = [-1, 1].map((s) => hang(p.body, [s * 6.4, 13, -7.4], 'strap'));
    p.gap = hang(p.body, [-11, 10.4, 0.6], 'gap');
    p.loose = ENDS.map((a) => hang(p.body, a, 'loose'));
    for (const o of [p.fistR, p.fistL, p.eyeL, p.gap, ...p.straps, ...p.loose]) o.visible = false;
  },
};
export function buildPatchwork() {
  const form = patchworkForm();
  const model = buildMan(form, LOOK);
  const { root, parts: p, fire, mat } = model;
  fire.toneMapped = false;
  // What leaves him is lit apart from what is going out in him.
  const pale = new MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  const free = (piece) => { const o = new Object3D(); o.name = piece; const n = new p.heart.children[0].constructor(form.geos[piece].glow, pale); n.userData.sharedGeo = true; n.castShadow = false; o.add(n); o.position.set(0, 1, 0); o.visible = false; root.add(o); return o; };
  p.ghost = free('ghost');
  p.souls = [free('soul'), free('soul')];
  model.arcs = many(root, form, 'arc', pale, ARCS);
  for (let i = 0; i < ARCS; i++) model.arcs.setColorAt(i, HOT);
  model.nails = many(root, form, 'nail', mat, NAILS);
  p.strikers = [{ node: p.fistR, kind: 'claw' }, { node: p.fistL, kind: 'claw' }, { node: p.footL, kind: 'claw' }];
  model.walk.busy = /wind|hamfist|haymaker|galvanic|tableturn|heartquake|recover|stagger/;
  return model;
}
