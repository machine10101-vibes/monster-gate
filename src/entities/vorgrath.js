import { Box3, Color, DynamicDrawUsage, Euler, InstancedMesh, Matrix4, Object3D, Quaternion, Sphere, Vector3 } from 'three';
import { GREAT_BOSSES } from '../data/greatBosses.js';
import { clamp, lerp, ramp, smooth, soon } from './beastMoves.js';
import { lights } from './bossFire.js';
import { clock } from './elfRig.js';
import { placeOf, poseFighter, strokePose } from './fighterMoves.js';
import { handTo, layHand } from './handTo.js';
import { buildMan, poseMan, stance, swing } from './man.js';
import { monsterDice, monsterEvents } from './monsterDice.js';
import { mix } from './tornBlock.js';
import { EYES, JAW, NEST, SPOUT, TAIL, TAIL_AT, TOES, VORG_BONES, VORG_U, vorgrathForm, WING } from './vorgrathForm.js';

/**
 * How Vorgrath, the Weeping Gargoyle, goes about it (his body is src/entities/vorgrathForm.js). Left alone he does what he was made for: he
 * sits at the edge of things with his hands between his feet, and water runs out of him. He gets up like masonry, and walks like it. He goes up on
 * the one wing, puts his arms round his knees, and comes down as a block; he lays about him with the wing; he lets go all the rain there is in him;
 * he stamps, and the flags jump; and he has the gravel up off the floor and drops it on you. A robin has built on him, on the side where there is
 * no wing, and he is careful of it. In the end he sits down again, with the wing round it, and stops crying; and then he is only stone.
 */
const { sin, cos, max, min, abs, exp, sqrt, floor, PI } = Math;
const U = VORG_U;
const TAU = PI * 2;
const BIG = GREAT_BOSSES.vorgrath.scale;
const SKILLS = GREAT_BOSSES.vorgrath.skills;

/* His hands are put where they are to go, as Grimmaul's are: `two` is how far that holds (0: his arms hang); rb, rr and ra are where the pads of the
   right one's fingers are and sp, sy and sr the left's: how far round to that side, in radians, how high, and how far out, both in tens of his
   units. ry and ly: how far the palm is turned from inward (0) to down (1); and at 1 a hand that low is flat on the floor. */
/** On his perch. */
const CALM = stance({ lean: 0.84, twist: 0, turn: 0, tip: 0.34, crouch: 0.54, two: 1, rb: 0.17, rr: 0.2, ra: 2.1, ry: 1, sp: 0.17, sy: 0.2, sr: 2.1, ly: 1, rx: -0.6, rz: 0.2, re: -0.7, lx: -0.6, lz: 0.2, le: -0.7, hx: 0, x0: -0.16, z0: 0.32, x1: 0.16, z1: 0.32 });
/** Off it, going about. */
const STOOPS = stance({ lean: 0.62, tip: 0.22, crouch: 0.16, two: 0, rx: -0.62, ry: 0.1, rz: 0.24, re: -0.42, lx: -0.62, ly: 0.1, lz: 0.24, le: -0.42, hx: 0.14, x0: -0.04, z0: 0.06, x1: 0.04, z1: -0.04 }, CALM);
const UP = stance({ lean: 0.6, twist: -0.12, turn: -0.06, tip: 0.2, crouch: 0.2, two: 0, rx: -0.86, ry: 0.2, rz: 0.5, re: -1.06, lx: -0.76, ly: 0.2, lz: 0.54, le: -1.16, hx: 0, x0: -0.08, z0: 0.2, x1: 0.1, z1: -0.16, jaw: 0.1 }, CALM);
const HANDS = { rb: 0.72, rr: 2.4, ra: 2.4, ry: 0.5, sp: 0.72, sy: 2.4, sr: 2.4, ly: 0.5 };

/* Stonefall: down, and up on the wing; his arms round his knees; and there he is. */
const LOWERS = stance({ lean: 0.98, tip: 0.5, crouch: 0.52, two: 1, x0: -0.14, z0: 0.3, x1: 0.14, z1: 0.24, rb: 0.9, rr: 0.7, ra: 2.2, ry: 0.8, sp: 0.9, sy: 0.7, sr: 2.2, ly: 0.8, hx: -0.4, jaw: 0 }, UP);
const BLOCK = stance({ lean: 0.98, tip: 0.3, crouch: 0.1, two: 1, x0: 0.02, z0: 0.3, x1: -0.02, z1: 0.3, u0: 0.62, u1: 0.62, rb: 0.24, rr: 3.1, ra: 2.1, ry: 0.2, sp: 0.24, sy: 2.8, sr: 2.2, ly: 0.2, hx: 0.6, jaw: 0 }, UP);
const LANDS = stance({ lean: 1.06, tip: 0.5, crouch: 0.52, two: 1, x0: -0.2, z0: 0.36, x1: 0.2, z1: 0.24, rb: 0.42, rr: 0.2, ra: 2.5, ry: 1, sp: 0.42, sy: 0.2, sr: 2.5, ly: 1, hx: 0.12, jaw: 0.3 }, UP);
/* Wing Buffet: it goes back as far as it will; and all of him comes round after it. */
const BACK = stance({ lean: 0.34, twist: 0.62, turn: 0.34, tip: 0.1, crouch: 0.26, side: 0.06, ...HANDS, two: 1, rb: 1.5, rr: 2.6, ra: 2.2, sp: 0.1, sy: 3.4, sr: 2.6, hy: -0.5, z0: 0.3, z1: -0.26, jaw: 0.1 }, UP);
const ROUND = stance({ lean: 0.42, twist: -0.74, turn: -0.4, tip: 0.16, crouch: 0.32, side: -0.05, fwd: 0.08, ...HANDS, two: 1, rb: 0.2, rr: 2.8, ra: 2.7, sp: 1.6, sy: 2.4, sr: 2.4, hy: 0.4, hx: -0.06, z0: 0.02, x1: 0.02, z1: 0.36, jaw: 0.44 }, UP);
/* Rainspout: it all runs down to the back of him; and over it goes. */
const FILLS = stance({ lean: -0.16, tip: -0.08, crouch: 0.16, ...HANDS, two: 1, rb: 0.3, rr: 2.8, ra: 1.3, ry: 0, sp: 0.3, sy: 2.8, sr: 1.3, ly: 0, hx: -0.44, x0: -0.1, z0: 0.14, x1: 0.1, z1: -0.1, jaw: 0 }, UP);
const POURS = stance({ lean: 0.92, tip: 0.4, crouch: 0.42, fwd: 0.04, two: 1, x0: -0.18, z0: 0.28, x1: 0.18, z1: 0.12, rb: 0.76, rr: 0.2, ra: 2.7, ry: 1, sp: 0.76, sy: 0.2, sr: 2.7, ly: 1, hx: -0.24, jaw: 0.5 }, UP);
/* Shatterstep. */
const LIFTS = stance({ lean: 0.06, tip: -0.1, crouch: 0.02, side: -0.09, roll: -0.12, ...HANDS, two: 1, rb: 1.3, rr: 4.4, ra: 2.5, ry: 0.4, sp: 1.3, sy: 4, sr: 2.5, ly: 0.4, hx: 0.2, x0: 0.05, z0: -0.04, x1: 0.02, z1: 0.42, u1: 0.62, jaw: 0.1 }, UP);
const STAMPS = stance({ lean: 0.8, tip: 0.3, crouch: 0.44, side: 0.05, roll: 0.08, ...HANDS, two: 1, rb: 1, rr: 1.5, ra: 2.7, ry: 0.8, sp: 1.1, sy: 1.7, sr: 2.7, ly: 0.8, hx: 0.06, x0: -0.08, z0: -0.16, x1: 0.1, z1: 0.42, u1: 0, jaw: 0.4 }, UP);
/* Gravel Hail: he gets his hands under it; has it up; and lets it go. */
const UNDER = stance({ lean: 1, tip: 0.44, crouch: 0.46, two: 1, x0: -0.14, x1: 0.14, z0: 0.28, z1: 0.18, rb: 0.7, rr: 0.5, ra: 2.5, ry: -0.4, sp: 0.7, sy: 0.5, sr: 2.5, ly: -0.4, hx: 0, jaw: 0 }, UP);
const HOLDS = stance({ lean: -0.2, tip: -0.12, crouch: 0.06, two: 1, x0: -0.12, x1: 0.12, z0: 0.14, z1: -0.14, rb: 0.9, rr: 6.6, ra: 1.9, ry: -0.7, sp: 0.9, sy: 6.6, sr: 1.9, ly: -0.7, hx: -0.62, jaw: 0.34 }, UP);
const DROPS_IT = stance({ lean: 0.78, tip: 0.3, crouch: 0.36, two: 1, x0: -0.12, x1: 0.12, z0: 0.18, z1: -0.12, rb: 0.8, rr: 1.4, ra: 2.8, ry: 1, sp: 0.8, sy: 1.4, sr: 2.8, ly: 1, hx: -0.1, jaw: 0.5 }, UP);

/* What he gets up to by himself, by how far into it he is, 0 to 1. */
const within = (a, b, c, d) => (u) => ramp(a, b, u) * (1 - ramp(c, d, u));
/** It comes over to his hand, and goes home. */
const VISIT = { hand: [0.22, 0.32], over: [0.33, 0.42], home: [0.62, 0.71], down: [0.7, 0.8] };
const offers = within(...VISIT.hand, ...VISIT.down);
/** The back of his hand across his eyes; he looks at it; and it all begins again. */
const WIPE = { up: [0.22, 0.32], first: [0.32, 0.42], second: [0.42, 0.52], looks: [0.52, 0.6], down: [0.7, 0.78] };
const wipes = within(...WIPE.up, ...WIPE.down);
const across = (u) => ramp(...WIPE.first, u) - ramp(...WIPE.second, u);
/** He stands up and opens it; and feels for the other. */
const TRY = { opens: [0.24, 0.4], looks: [0.44, 0.52], sees: [0.56, 0.62], gives: [0.66, 0.78] };
const opens = within(...TRY.opens, ...TRY.gives);
/** What has got into him since he last did it. */
const SPITS = [0.36, 0.64];

export const VORGRATH_KIND = {
  calm: CALM, up: UP, run: { lean: 0.86, tip: 0.34, crouch: 0.2, hx: -0.06 },
  habits: [
    ({ into: u }) => ({ rb: lerp(0.17, -0.02, offers(u)), rr: lerp(0.2, 2.7, offers(u)), ra: lerp(2.1, 2.7, offers(u)), ry: lerp(1, 0.84, offers(u)), lean: 0.84 - 0.22 * offers(u), hy: -0.42 * ramp(...VISIT.hand, u) * (1 - ramp(...VISIT.over, u)) - 0.42 * ramp(...VISIT.home, u) * (1 - ramp(0.8, 0.9, u)), hz: 0.24 * ramp(0.44, 0.48, u) * (1 - ramp(0.56, 0.6, u)), hx: 0.1 + 0.1 * offers(u), crouch: 0.54 - 0.05 * offers(u) }),
    ({ into: u }) => ({ lean: 0.84 - 0.3 * wipes(u), crouch: 0.54 - 0.06 * wipes(u), hx: 0.16 + 0.2 * wipes(u) * (1 - 0.5 * ramp(...WIPE.looks, u)), hy: -0.1 * across(u) }),
    ({ into: u }) => ({ lean: 0.26, twist: 0.1 * opens(u), tip: 0.02, crouch: 0.06, two: 0, rx: -0.2, rz: 0.4 + 0.2 * opens(u), re: -0.4, lx: -0.2, lz: 0.4 + 0.3 * ramp(...TRY.sees, u) * (1 - ramp(...TRY.gives, u)), le: -0.4, hy: -0.72 * ramp(...TRY.opens, u) * (1 - ramp(...TRY.looks, u)) + 0.84 * ramp(...TRY.looks, u) * (1 - ramp(...TRY.gives, u)), hx: 0.04 + 0.4 * ramp(...TRY.gives, u), x0: -0.08, x1: 0.08, z0: 0.04, z1: -0.02 }),
    ({ into: u }) => ({ lean: 0.96, fwd: 0.05, hx: 0.36 - 0.16 * ramp(...SPITS, u), hz: 0.12 * sin(u * 90) * ramp(SPITS[1], SPITS[1] + 0.02, u) * (1 - ramp(SPITS[1] + 0.05, SPITS[1] + 0.08, u)), jaw: 0.5 * ramp(SPITS[0] - 0.03, SPITS[0], u) * (1 - ramp(SPITS[1], SPITS[1] + 0.03, u)) }),
  ],
  blows: {
    stonefall: [BLOCK, LANDS, { swing: 0.07, late: 0, past: 0.05, hold: 0.6, back: 0.8 }],
    wingbuffet: [BACK, ROUND, { swing: 0.22, late: 0.03, past: 0.14, hold: 0.36, back: 0.7 }],
    rainspout: [FILLS, POURS, { swing: 0.2, late: 0, past: 0.04, hold: 0.74, back: 0.7 }],
    shatterstep: [LIFTS, STAMPS, { swing: 0.13, late: 0, past: 0.06, hold: 0.46, back: 0.7 }],
    gravelhail: [HOLDS, DROPS_IT, { swing: 0.17, late: 0.02, past: 0.08, hold: 0.46, back: 0.7 }],
  },
  stagger: stance({ lean: 0.1, twist: 0.44, turn: 0.1, crouch: 0.22, z0: 0.2, z1: -0.34, two: 0, rx: -0.3, rz: 0.9, re: -0.8, lx: -1.1, lz: 0.5, le: -1.3, hx: -0.24, hy: 0.3, hz: 0.3, jaw: 0.5 }, UP),
  beat: { breaths: 2.6, every: 8.6, slouch: 0 },
  after(stand, m, dt, s) {
    // He is on his perch whenever there is nothing to be done.
    const B = bodyOf(m);
    const goes = s != null || Math.hypot(m.avx || 0, m.avz || 0) > 0.2 * (m.baseScale || 1) || (m.man?.up || 0) > 0.3;
    B.sits += ((goes ? 0 : 1) - B.sits) * soon(dt, goes ? 6 : 2.6);
    const k = (1 - smooth(clamp(B.sits, 0, 1))) * (1 - (m.man?.up || 0));
    if (k > 0.002) for (const q in STOOPS) stand[q] = lerp(stand[q], STOOPS[q], k);
  },
  each(m, dt, C, s, wind, blow) {
    const does = { s, wind, blow, k: s == null ? null : clamp(1 + s / wind, 0, 1) };
    lands(m, C, does);
    steps(m, C, does);
    hands(m, C, does);
    faces(m, C, does);
    spreads(m, dt, C, does);
    trails(m, dt, C, does);
    nests(m, C, does);
    runs(m, C, does);
    quakes(m, does);
    shows(m, C, does);
  },
};

/** When, through its windup, he leaves the ground: as the shared brain has it for a leap (src/entities/areaBossAI.js). */
const LEAVES = 0.5;
/** How high he goes, in his own metres. */
export const RISE = 2.3;

export function vorgTrack(stand, s, wind, blow) {
  const k = clamp(1 + s / wind, 0, 1);
  const { blows } = VORGRATH_KIND;
  if (blow === 'stonefall' && s < 0) {
    if (k < LEAVES) return mix(stand, LOWERS, ramp(0, 0.34, k));
    const u = (k - LEAVES) / (1 - LEAVES);
    return u < 0.86 ? mix(LOWERS, BLOCK, ramp(0.04, 0.4, u)) : strokePose(BLOCK, blows.stonefall, s, 0.14 * (1 - LEAVES) * wind);
  }
  if (blow === 'gravelhail' && s < 0) return mix(strokePose(stand, blows.gravelhail, s, wind), UNDER, ramp(0, 0.2, k) * (1 - ramp(0.3, 0.6, k)));
  return null;
}

/* ------------------------------------------------------------ what he keeps in mind ------------------------------------------------------------ */

const habitOf = (m, n) => (m.fighting?.one === VORGRATH_KIND.habits[n] ? min(1, m.fighting.habit || 0) : 0);
/** The same for what begins and ends by itself: all of the way, for as long as he is at it at all. */
const doing = (m, n) => min(1, habitOf(m, n) * 8);
const raging = (m) => !!(m.enraged || m.hp < m.maxHp / 2);
const bodyOf = (m) => (m.vorg ||= { sits: /^(chase|wind|strike|recover)/.test(m.state || '') ? 0 : 1, off: new Vector3(), wing: { ...WINGS.shut }, turn: 0, was: null, bird: new Vector3(), looks: 0 });

const _m = new Matrix4();
const _n = new Matrix4();
const _q = new Quaternion();
const _r = new Quaternion();
const _e = new Euler();
const _v = new Vector3();
const _w = new Vector3();
const _t = new Vector3();
const _d = new Vector3();
const _s = new Vector3();
const _e2 = new Vector3();
const _e3 = new Vector3();
const UP_Y = new Vector3(0, 1, 0);
const at = (o, x, y, z) => o.set(x * U, y * U, z * U);
const on = (m, o, v, x, y, z) => at(v, x, y, z).applyMatrix4(placeOf(o, m.model.root, _n));

/* ------------------------------------------------------------ where all of him is ------------------------------------------------------------ */

function lands(m, C, { s, blow }) {
  const { fighter: F, walk: W } = m.model;
  const B = bodyOf(m);
  const L = blow === 'stonefall' ? m.leap : null;
  B.off.set(0, 0, 0);
  // Up on the wing; and then there is nothing holding him.
  if (L) B.off.set(L.x, RISE * sin(L.k ** 0.86 * PI), L.z);
  F.base.position.add(B.off);
  const flown = L && L.k > 0 && L.k < 1 ? 1 : 0;
  // It is the blow that carries him, and not his feet.
  if (L) W.going = false;
  W.soft = W.legs[0].held || flown ? 0 : 0.02;
  const tip = m.model.parts.hip.rotation.x;
  for (const g of W.legs) { g.held = flown; g.tilt = tip; g.lean = squats(m.fighting.sp.crouch); }
}

/** The lower he sits, the nearer his heels are to the floor. */
const squats = (crouch) => -1.05 * ramp(0.24, 0.52, crouch);

/** Since a foot of his came down, how far through the step he is: 0 as it does. */
const stepped = (C) => (((C.a / PI) % 1) + 1) % 1;
/** Each of them goes up through him: the head has it last. */
const jolt = (C, late = 0) => { const f = stepped(C) - late; return f < 0 ? 0 : C.pace * exp(-f * 9) * sin(f * 24); };
function steps(m, C) {
  const { parts: p } = m.model;
  p.body.rotation.x += 0.05 * jolt(C, 0.02);
  p.body.position.y -= 0.6 * U * max(0, jolt(C));
  p.head.rotation.x += 0.09 * jolt(C, 0.07);
}

/* ------------------------------------------------------------ his hands ------------------------------------------------------------ */

/** From his wrist to the pads of his fingers. */
const PAD_AT = 7.8 * U;
/** As far as it goes, each way, on the right. */
const TIPS = [[0, 0, 0], [1.7, -6, 3.6], [1.7, -6, -3.6], [-2.2, -9.8, 3.4], [-2.2, -10.7, 0], [-2.2, -9.8, -3.4], [0.6, -9.4, 0], [-2.6, -5.8, 5.4]];
function hands(m, C, does) {
  const { root, parts: p } = m.model;
  const { sp } = m.fighting;
  const B = bodyOf(m);
  const low = max(0, -root.position.y / U);
  const w = clamp(sp.two, 0, 1);
  for (const [k, side, round, high, out, palm] of [['R', 1, sp.rb, sp.rr, sp.ra, sp.ry], ['L', -1, sp.sp, sp.sy, sp.sr, sp.ly]]) {
    const flat = ramp(0.86, 1, palm) * (1 - ramp(4, 9, high * 10));
    // (Its claws hang lower than the pads of it do.)
    const y = max(2.4 + 4 * sqrt(1 - flat), high * 10) + low;
    const put = () => at(_t, side * sin(round) * out * 10, y, cos(round) * out * 10).add(B.off);
    handTo(m, k, put(), w, 0.7, PAD_AT);
    p[`hand${k}`].rotation.set(0, (-side * PI / 2) * palm * w, -side * 0.16 * w, 'YXZ');
    if (flat > 0) layHand(m, k, put(), _d.set(side * 0.16, 0, 1), _w.set(0, -1, 0), w * flat, PAD_AT, 0.4);
    // On its way to or from the floor it is never under it.
    const hand = p[`hand${k}`];
    for (let n = 0; n < 2; n++) {
      let deep = 0;
      for (const [x, y1, z] of TIPS) deep = max(deep, low * U + 0.2 * U - on(m, hand, _v, side * x, y1, z).y);
      if (deep > 0.02 * U) { on(m, hand, _t, 0, 0, 0).y += deep; const q = hand.quaternion.clone(); handTo(m, k, _t, 1, 0.7, 0); hand.quaternion.copy(q); }
    }
  }
  // Across his eyes, with the back of it; and then he has a look at what is on it.
  const u = C.into ?? 0;
  const wipe = does.s == null ? doing(m, 1) * wipes(u) : 0;
  if (wipe > 0) {
    const sees = ramp(...WIPE.looks, u);
    on(m, p.head, _t, lerp(lerp(5, -5, across(u)), 1, sees), lerp(EYES[1], 3, sees), lerp(9.4, 17, sees));
    layHand(m, 'R', _t, _d.set(-1, 0.2, 0.1), _w.set(0, lerp(0, 0.5, sees), lerp(1, -1, sees)).normalize(), wipe, 4 * U, 0.9);
  }
}

/* ------------------------------------------------------------ his face ------------------------------------------------------------ */

function faces(m, C, { s, blow, k }) {
  const { parts: p, fire } = m.model;
  const B = bodyOf(m);
  const t = clock(m);
  const u = C.into ?? 0;
  if (s != null && blow === 'rainspout') {
    p.head.rotation.x -= 0.2 * ramp(-0.1, 0.04, s) * (1 - ramp(0.66, 1.1, s));
    // It is as much as he can do to hold it.
    const h = ramp(-0.02, 0.05, s) * (1 - ramp(0.6, 0.8, s));
    p.head.rotation.z += 0.03 * sin(t * 47) * h;
    p.body.rotation.x += 0.012 * sin(t * 39) * h;
  }
  if (s != null && s < 0 && (blow === 'gravelhail' || blow === 'shatterstep')) { const h = ramp(0.4, 1, k); p.body.rotation.z += 0.012 * sin(t * 44) * h; p.head.rotation.z += 0.02 * sin(t * 37) * h; }
  // For as long as it takes him to wipe them there are no more.
  B.dry = doing(m, 1) * ramp(WIPE.first[0], WIPE.first[1], u) * (1 - ramp(WIPE.looks[1], WIPE.looks[1] + 0.04, u));
  const cracked = raging(m);
  p.wakes.visible = cracked || (blow === 'rainspout' && s != null && ((s < 0 && k > 0.3) || (s >= 0 && s < 0.7)));
  lights(fire, 0.84 + 0.07 * sin(t * 2.3) - 0.2 * B.dry + (cracked ? 0.14 + 0.1 * sin(t * 5.1) : 0) + (s != null && s < 0 ? 0.24 * k : 0));
}

/* ------------------------------------------------------------ his wing, and where the other was ------------------------------------------------------------ */

/** open: how far its fingers are apart; back: how far it is swept behind him (below zero, before him); up: how far it is raised; over: how far it is tipped forward. */
export const WINGS = {
  shut: { open: 0.04, back: 0.62, up: -0.1, over: 0 },
  goes: { open: 0.14, back: 0.76, up: -0.04, over: 0 },
  hunts: { open: 0.4, back: 0.7, up: 0.06, over: 0 },
  rises: { open: 1, back: 0.3, up: 0.56, over: 0 },
  beats: { open: 1, back: 0.1, up: -0.62, over: 0.3 },
  wraps: { open: 0.3, back: -1.24, up: -0.3, over: 0.1 },
  lands: { open: 1, back: 0.34, up: 0.34, over: 0 },
  coils: { open: 1, back: 1.24, up: 0.2, over: -0.1 },
  sweeps: { open: 1, back: -1.1, up: 0.06, over: 0 },
  fills: { open: 0.62, back: 0.5, up: 0.3, over: 0 },
  steadies: { open: 0.86, back: 0.36, up: 0.4, over: 0 },
  drops: { open: 0.8, back: 0.5, up: -0.24, over: 0 },
  calls: { open: 1, back: 0.24, up: 0.6, over: 0 },
};
const _wing = {};
const between = (a, b, k, o = _wing) => { for (const q in WINGS.shut) o[q] = lerp(a[q], b[q], k); return o; };
function wingFor(m, C, { s, blow, k }, rest) {
  if (s == null) return null;
  const G = WINGS;
  const home = (to, a, b) => between(to, rest, ramp(a, b, s));
  if (blow === 'stonefall') {
    if (s < 0) {
      if (k < 0.42) return between(rest, G.rises, ramp(0.04, 0.32, k));
      if (k < 0.6) return between(G.rises, G.beats, ramp(0.42, 0.56, k));
      // It is out again before he is down: it would never do to come down on it.
      return s < -0.13 ? between(G.beats, G.wraps, ramp(0.6, 0.74, k)) : between(G.wraps, G.lands, ramp(-0.13, -0.02, s));
    }
    return home(G.lands, 0.4, 1.1);
  }
  if (blow === 'wingbuffet') return s < -0.22 ? between(rest, G.coils, ramp(0.05, 0.62, k)) : s < 0.12 ? between(G.coils, G.sweeps, ramp(-0.22, 0.1, s)) : home(G.sweeps, 0.36, 1);
  if (blow === 'rainspout') return s < 0 ? between(rest, G.fills, ramp(0.1, 0.7, k)) : s < 0.6 ? between(G.fills, G.steadies, ramp(0, 0.12, s)) : home(G.steadies, 0.6, 1.2);
  if (blow === 'shatterstep') return s < -0.13 ? between(rest, G.steadies, ramp(0.05, 0.5, k)) : s < 0.1 ? between(G.steadies, G.drops, ramp(-0.13, 0.06, s)) : home(G.drops, 0.3, 1);
  if (blow === 'gravelhail') return s < -0.17 ? between(rest, G.calls, ramp(0.3, 0.7, k)) : s < 0.1 ? between(G.calls, G.drops, ramp(-0.17, 0.06, s)) : home(G.drops, 0.36, 1.1);
  return null;
}
function spreads(m, dt, C, does) {
  const B = bodyOf(m);
  const t = clock(m);
  const u = C.into ?? 0;
  const up = m.man?.up || 0;
  const walks = (1 - smooth(clamp(B.sits, 0, 1))) * (1 - up);
  const rest = between(between(WINGS.shut, WINGS.goes, walks, {}), WINGS.hunts, up, {});
  const to = { ...(wingFor(m, C, does, rest) || rest) };
  const tries = doing(m, 2) * opens(u);
  if (does.s == null && tries > 0) between(to, WINGS.rises, tries * (0.9 + 0.1 * sin(u * 60)), to);
  const hot = does.s != null;
  for (const q in to) B.wing[q] += (to[q] - B.wing[q]) * soon(dt, hot ? 40 : tries > 0 ? 16 : 6);
  // It rattles at every step he takes; and shakes when he has it as wide as it will go.
  const j = jolt(C, 0.1);
  const strains = hot && does.s < 0 && does.blow !== 'stonefall' ? 0.016 * sin(t * 41) * does.k : 0;
  putWing(m, { open: B.wing.open + 0.05 * abs(j) + 0.02 * C.pace * sin(C.a * 2), back: B.wing.back, up: B.wing.up + 0.08 * j + strains + 0.012 * C.breath, over: B.wing.over }, tries);
}
/** How far down a pane of it comes, here and there along the finger it hangs from. */
function hemOf(pane) {
  const hem = [];
  pane.traverse((o) => {
    const at1 = o.isMesh && o.geometry.attributes.position;
    for (let i = 0; at1 && i < at1.count; i++) { const [x, y] = [at1.getX(i), at1.getY(i)]; const n = max(0, floor(x / (4 * U))); if (y < (hem[n]?.[1] ?? -0.001)) hem[n] = [x, y]; }
  });
  return hem.filter(Boolean);
}
function putWing(m, w, tries = 0) {
  const { parts: p } = m.model;
  p.wing.rotation.set(w.over, w.back, w.up, 'YXZ');
  const o = [];
  for (let i = 0; i < 3; i++) {
    // (The first of them goes first.)
    const q = smooth(clamp(w.open * 1.3 - 0.15 * i, 0, 1));
    o[i] = lerp(WING.shut[i], WING.open[i], q);
    p.quills[i].rotation.z = o[i];
  }
  // No lower than the floor, whichever way he has it.
  for (let n = 0; n < 9; n++) for (let i = 0; i < 3; i++) {
    on(m, p.quills[i], _v, WING.long[i] + 2.4, -2.8, 0);
    const deep = 1.6 * U - m.model.root.position.y - _v.y;
    if (deep > 0) { o[i] += clamp((1.4 * deep) / (WING.long[i] * U), 0.02, 0.5); p.quills[i].rotation.z = o[i]; p.quills[i].updateMatrix(); }
  }
  const home = -PI + Math.atan2(WING.wrist[1], WING.wrist[0]);
  for (let i = 0; i < 3; i++) {
    const next = i < 2 ? o[i + 1] : home;
    let wide = clamp(Math.tan(clamp(o[i] - next, 0.02, 1.2)) / Math.tan(WING.gap[i]), 0.03, 1.5);
    // Nor does what there is between them go under it.
    const e = placeOf(p.quills[i], m.model.root, _n).elements;
    if (e[5] > 0) for (const [x, y] of p.panes[i].userData.hem ||= hemOf(p.panes[i])) wide = min(wide, max(0.03, (e[1] * x + e[13] + m.model.root.position.y - 0.6 * U) / (-y * e[5])));
    p.panes[i].scale.y = wide;
  }
  // What there is of the other goes along with it, as far as it can.
  p.stump.rotation.set(w.over * 0.5, -w.back * 0.4 - 0.1, -w.up * 0.7 - 0.3 * tries * (0.5 + 0.5 * sin(clock(m) * 17)), 'YXZ');
}

/* ------------------------------------------------------------ his tail ------------------------------------------------------------ */

/** How each of its four goes, from straight down (0) to level (PI / 2): on his perch it lies about his feet. */
const TAILS = { sits: [0.46, 0.62, 1.5, 1.56], round: [0.12, 0.3, 0.75, 0.8], goes: [0.62, 0.96, 1.2, 1.42] };
function trails(m, dt, C, { s, blow, k }) {
  const { parts: p, root } = m.model;
  const B = bodyOf(m);
  const t = clock(m);
  const e = placeOf(p.hip, root, _m).elements;
  const tip = Math.atan2(e[6], e[5]);
  const sits = s == null ? smooth(clamp(B.sits, 0, 1)) * (1 - doing(m, 2) * opens(C.into ?? 0)) : 0;
  let lift = s != null ? 0.3 * (s < 0 ? k : 1 - ramp(0.2, 1, s)) : 0;
  let round = 0;
  if (s != null && blow === 'wingbuffet') round = s < 0 ? -0.34 * k + 0.7 * ramp(-0.2, 0, s) : 0.36 * (1 - ramp(0.3, 1, s));
  if (s != null && blow === 'stonefall' && s < 0) { lift = lerp(0.3, -0.5, ramp(0.55, 0.7, k)); round = 0.7 * ramp(0.55, 0.7, k); }
  p.tail.forEach((o, i) => {
    const [a, b] = [lerp(TAILS.goes[i] + lift * (0.6 + 0.2 * i), TAILS.sits[i], sits), i ? lerp(TAILS.goes[i - 1] + lift * (0.4 + 0.2 * i), TAILS.sits[i - 1], sits) : tip];
    const idle = lerp(0.09, 0.05 * (i > 1 ? 1 : 0), sits) * sin(t * 1.1 - i * 0.8);
    const [x, z] = [a - b + 0.05 * jolt(C, 0.05 * i), TAILS.round[i] * sits + round + idle + 0.12 * C.pace * sin(C.a - i * 0.7) - (m.yawRate || 0) * 0.08];
    // (He is first seen with it where it belongs.)
    (m.swings ||= {})[`tail${i}`] ||= { x: { x, v: 0 }, z: { x: z, v: 0 } };
    swing(m, `tail${i}`, o, dt, { x, z, stiff: 150 - i * 20, damp: 17 - i * 2 });
  });
}

/* ------------------------------------------------------------ the robin ------------------------------------------------------------ */

/** Where it stands on the nest, over the nest's own middle. */
const SITS_AT = 1.3 * U;
const hop = (o, a, b, q, high) => o.copy(a).lerp(b, smooth(q)).add(_s.set(0, high * sin(PI * q), 0));
function nests(m, C, { s, blow, k }) {
  const { parts: p } = m.model;
  const B = bodyOf(m);
  const t = clock(m);
  const u = C.into ?? 0;
  // The nest keeps nearly level, whatever he does with the shoulder.
  placeOf(p.body, m.model.root, _m);
  _q.setFromRotationMatrix(_n.extractRotation(_m)).invert();
  p.nest.quaternion.identity().slerp(_q, 0.72);
  const home = on(m, p.body, _t, ...NEST);
  home.y += SITS_AT;
  const bird = B.bird.copy(home);
  let flies = 0;
  let yaw = 0;
  // It will not be in it while he does that.
  if (s != null && blow === 'stonefall') {
    const away = ramp(0.34, 0.5, k) * (1 - ramp(0.5, 1.1, s));
    if (away > 0) {
      const a = t * 5;
      _w.set(B.off.x * 0.8 - 0.5 + 0.3 * sin(a), 2.1 + 0.8 * sin(PI * clamp((k - 0.4) / 0.6, 0, 1)) + 0.1 * sin(t * 7), B.off.z * 0.8 - 0.3 + 0.3 * cos(a));
      hop(bird, home, _w, away, 0.1);
      flies = 1;
      yaw = a + PI / 2;
    }
  }
  if (s == null && doing(m, 0) > 0) {
    const [there, back] = [clamp((u - VISIT.over[0]) / (VISIT.over[1] - VISIT.over[0]), 0, 1), clamp((u - VISIT.home[0]) / (VISIT.home[1] - VISIT.home[0]), 0, 1)];
    const on1 = on(m, p.handR, _w, 0, -6.4, 0);
    on1.y += 2.5 * U;
    if (there > 0 && back < 1) {
      if (back > 0) hop(bird, on1, home, back, 0.22);
      else hop(bird, home, on1, there, 0.22);
      flies = (there > 0.02 && there < 0.97) || (back > 0.02 && back < 0.97) ? 1 : 0;
      yaw = flies ? (back > 0 ? -1.9 : 1.5) : PI + 0.3;
    }
  }
  if (!flies) {
    // It looks first with the one eye and then with the other.
    const one = floor(t * 1.3);
    const look = 1.5 * (monsterDice(m, 'robin', one)() - 0.5);
    yaw += look;
    p.robin.rotation.x = 0.24 * max(0, sin(t * 11)) * (monsterDice(m, 'dips', one)() > 0.66 ? 1 : 0);
  } else p.robin.rotation.x = -0.2;
  B.looks += (((((yaw - B.looks) % TAU) + TAU * 1.5) % TAU) - PI) * (flies ? 1 : 0.4);
  putBird(m, bird, B.looks, flies, t);
}
function putBird(m, at0, yaw, flies, t) {
  const { parts: p } = m.model;
  p.robin.position.copy(at0);
  p.robin.rotation.y = yaw;
  const beat = sin(t * 38);
  for (const [k, side] of [['R', 1], ['L', -1]]) {
    p[`flap${k}`].rotation.set(0, flies ? 0 : side * 0.9, side * (flies ? 0.2 + 0.95 * beat : -1.12), 'ZYX');
  }
}

/* ------------------------------------------------------------ the rain that is in him ------------------------------------------------------------ */

/** How many drops there are to make it of. */
export const DROPS = 156;
export const SPOUTS = { lanes: SKILLS.rainspout.arms, apart: SKILLS.rainspout.spread, far: SKILLS.rainspout.l / BIG, wide: SKILLS.rainspout.w / BIG / 2, lands: 1.25, core: 24, runs: [-0.13, 0.1], ends: [0.56, 0.84] };
/** What colour each of them is: the rope of it is the rain's own blue with light in it here and there, and the rest is foam. */
const HUES = [0x3f9cf0, 0x4ba6f3, 0x44a0f1, 0x62b6f8, 0x4aa4f2].map((c) => new Color(c));
const FOAM = new Color(0xeafaff);
function runs(m, C, { s, blow }) {
  const { drops, parts: p } = m.model;
  const T = clock(m);
  const lower = m.model.root.position.y;
  const u = C.into ?? 0;
  let any = false;
  /** A drop drawn out from `v` to `_t`. */
  const pull = (i, v, size, thick = 1) => {
    if (size < 0.01) return drops.setMatrixAt(i, _m.makeScale(0.001, 0.001, 0.001).setPosition(0, 0.5, 0));
    _t.sub(v);
    const l = _t.length();
    // (Its long side along the way it goes, and the flat of it to the floor.)
    _s.crossVectors(_t.divideScalar(l || 1), abs(_t.y) > 0.94 ? _e2.set(0, 0, 1) : UP_Y).normalize();
    _e3.crossVectors(_s, _t);
    return drops.setMatrixAt(i, _m.makeBasis(_s, _t, _e3).scale(_d.set(size, max(size * thick, l / (2 * U)), size * thick)).setPosition(v.addScaledVector(_t, l * 0.5)));
  };
  if (s != null && blow === 'rainspout' && s > SPOUTS.runs[0] && s < SPOUTS.ends[1]) {
    any = true;
    on(m, p.head, _w, ...SPOUT).y += lower;
    const front = ramp(...SPOUTS.runs, s);
    const from = ramp(...SPOUTS.ends, s);
    const { lanes, core } = SPOUTS;
    const each = floor(DROPS / lanes);
    /** Over in one bow to the floor, and along it as far as it will go: `q` of the way, `c` across it, `h` over it. */
    const stream = (j, c, q, h, v) => {
      const a = (j - (lanes - 1) / 2) * SPOUTS.apart;
      const l = q * SPOUTS.far;
      const air = clamp(l / SPOUTS.lands, 0, 1);
      return v.set(_w.x * (1 - air) + sin(a) * l + cos(a) * c, max(0.07, lerp(_w.y, 0.07, air ** 2)) + h, _w.z * (1 - air) + cos(a) * l - sin(a) * c);
    };
    for (let i = 0; i < DROPS; i++) {
      const j = i % lanes;
      const r = floor(i / lanes);
      if (r < core) {
        // The rope of it: thick where it leaves him, and spread out where it runs.
        const q = (r + ((T * 5) % 1)) / core;
        const shown = q < front && q > from;
        const flat = ramp(0.8, 1.3, (q * SPOUTS.far) / SPOUTS.lands);
        stream(j, 0.06 * flat * sin(q * 16 - T * 13), q, 0, _v);
        stream(j, 0.06 * flat * sin((q + 1 / core) * 16 - T * 13), min(1, q + 1.15 / core), 0, _t);
        pull(i, _v, shown ? lerp(2.4, 4.6, flat) * (1 - 0.4 * q * flat) * (0.92 + 0.08 * sin(q * 60 - T * 40)) : 0, lerp(1, 0.42, flat));
      } else {
        // And what it throws up on both sides.
        const n = r - core;
        const f = (T * 2.6 + n * 0.618 + j * 0.31) % 1;
        const one = monsterDice(m, 'foam', floor(T * 2.6 + n * 0.618 + j * 0.31) * 100 + i);
        const q = lerp(SPOUTS.lands / SPOUTS.far, 1, (n + one()) / (each - core));
        const c = (one() < 0.5 ? -1 : 1) * SPOUTS.wide * (0.2 + 0.7 * f);
        drops.setMatrixAt(i, _m.makeScale(1, 1, 1).setPosition(stream(j, c, q, (0.9 + 0.9 * one()) * f * (1 - f), _v)).scale(_d.setScalar(q < front && q > from ? (0.6 + 0.8 * one()) * (1 - f * 0.6) : 0.001)));
      }
    }
  } else if (s == null && doing(m, 3) > 0 && u > SPITS[0] && u < SPITS[1] + 0.05) {
    // Straight down off his lip, where it has worn a hole.
    any = true;
    on(m, p.head, _w, ...SPOUT).y += lower;
    const [head, tail] = [ramp(SPITS[0], SPITS[0] + 0.04, u), ramp(SPITS[1], SPITS[1] + 0.05, u)];
    const falls = (q, a, v) => v.set(_w.x + 0.035 * sin(a) * (1 + q), lerp(_w.y, 0.1, q * q * 0.8 + q * 0.2), _w.z + 0.2 * q + 0.035 * cos(a) * (1 + q));
    for (let i = 0; i < DROPS; i++) {
      const j = i % 4;
      const n = 12;
      const q = (floor(i / 4) + ((T * 6 + j * 0.3) % 1)) / n;
      const a = j * (TAU / 4) + 0.5;
      falls(min(1, q + 0.09), a, _t);
      pull(i, falls(q, a, _v), q < head && q > tail && q < 1 ? 1.1 : 0);
    }
  }
  drops.visible = any;
  if (any) drops.instanceMatrix.needsUpdate = true;
}

/* ------------------------------------------------------------ whatever comes loose ------------------------------------------------------------ */

export const CHIPS = 54;
const RING = [SKILLS.shatterstep.r0 / BIG, SKILLS.shatterstep.r / BIG];
/** How long after his foot is down each of them jumps, by how far off it is; and for how long. */
const JUMPS = { late: 0.1, takes: 0.44, high: 0.5 };
function quakes(m, { s, blow, k }) {
  const { chips } = m.model;
  const B = bodyOf(m);
  const T = clock(m);
  let any = false;
  const put = (i, x, y, z, size, turn) => chips.setMatrixAt(i, _m.compose(_v.set(x, y, z), _q.setFromEuler(_e.set(turn, i * 2.1, turn * 0.7)), _d.set(size, size, size)));
  const none = (i) => put(i, 0, 0.5, 0, 0.001, 0);
  const dice = monsterDice(m, 'chips', m.stateN || 0);
  if (s != null && blow === 'stonefall' && s >= 0 && s < 1.1) {
    any = true;
    for (let i = 0; i < CHIPS; i++) {
      const [a, v, r] = [(i / CHIPS) * TAU + dice(), 0.9 + 1.9 * dice(), dice()];
      const T1 = 0.3 + 0.4 * r;
      const f = min(1, s / T1);
      const l = 0.3 + v * f * 0.62;
      put(i, B.off.x + sin(a) * l, 0.05 + 4 * (0.24 + 0.5 * r) * f * (1 - f), B.off.z + cos(a) * l, (0.5 + 1.1 * r) * (1 - ramp(0.8, 1.1, s)) + 0.001, f * (5 + 6 * r));
    }
  } else if (s != null && blow === 'shatterstep' && s >= 0 && s < 1) {
    // Out from under him, one ring of them after another.
    any = true;
    for (let i = 0; i < CHIPS; i++) {
      const [e, r] = [dice(), dice()];
      const l = lerp(RING[0], RING[1], (i % 3 + 0.2 + 0.6 * e) / 3);
      const f = (s - (l - RING[0]) * JUMPS.late) / JUMPS.takes;
      const a = (i / CHIPS) * TAU + (i % 3) * 0.9;
      if (f <= 0 || f >= 1.4) none(i);
      else put(i, sin(a) * l, 0.04 + 4 * JUMPS.high * (0.5 + 0.7 * r) * max(0, f * (1 - f)), cos(a) * l, (0.8 + 1.4 * r) * (1 - ramp(1.05, 1.4, f)) + 0.001, f * (3 + 5 * r));
    }
  } else if (s != null && blow === 'gravelhail' && ((s < 0 && k > 0.24) || (s >= 0 && s < 0.4))) {
    // Up off the floor all round him, shaking; and a good deal faster down.
    any = true;
    for (let i = 0; i < CHIPS; i++) {
      const [e, r, h] = [dice(), dice(), dice()];
      const a = (i / CHIPS) * TAU * 5 + e;
      const l = 0.95 + 1.5 * r;
      const goes = s < 0 ? smooth(clamp((k - 0.26 - 0.2 * e) / 0.5, 0, 1)) : 1 - clamp((s - 0.04 * e) / 0.3, 0, 1) ** 2;
      const y = 0.05 + (1.7 + 1.5 * h) * goes;
      if (goes < 0.002) none(i);
      else put(i, sin(a + goes * 0.8) * l + 0.012 * sin(T * 50 + i), y, cos(a + goes * 0.8) * l, (0.6 + 1.3 * e) * min(1, goes * 6), T * (0.7 + e) + i);
    }
  }
  chips.visible = any;
  if (any) chips.instanceMatrix.needsUpdate = true;
}

/* ------------------------------------------------------------ what comes off him ------------------------------------------------------------ */

const WET = [0x8fd4ff, 0xd6f2ff, 0x5aaef0];
const DUST = [0x8a8f98, 0x6b7078, 0xa9adb3, 0x4d525a];
const from = (o, x, y, z) => o.localToWorld(at(_v, x, y, z));
const pick = (list, R) => list[floor(R() * list.length)];
function shows(m, C, { s, blow, k }) {
  const g = m.game;
  if (!g?.fx?.emit) return;
  const { parts: p } = m.model;
  const B = bodyOf(m);
  const big = m.baseScale || 1;
  const u = C.into ?? 0;
  const flood = doing(m, 1) * ramp(WIPE.looks[1], WIPE.looks[1] + 0.04, u) * (1 - ramp(0.78, 0.86, u));
  for (const { R } of monsterEvents(m, 'tears', (raging(m) ? 26 : 11) + 30 * flood, B.dry < 0.5)) {
    from(p.head, (R() < 0.5 ? -1 : 1) * (EYES[0] + 0.3), 1 + 4 * R(), EYES[2]);
    g.fx.emit(_v.x, _v.y, _v.z, (R() - 0.5) * 0.3, -0.3, (R() - 0.5) * 0.3, pick(WET, R), (0.016 + 0.012 * R()) * big, 0.8, 9);
  }
  // It runs off the end of the gutter as well.
  for (const { R } of monsterEvents(m, 'gutter', 5)) { from(p.hip, (R() - 0.5) * 2, -3, -5.4); g.fx.emit(_v.x, _v.y, _v.z, 0, -0.2, 0, pick(WET, R), 0.018 * big, 0.7, 9); }
  // Grit, from every joint of him.
  const grinds = C.pace > 0.3 || (s != null && s < 0) || (B.sits > 0.05 && B.sits < 0.95);
  for (const { R } of monsterEvents(m, 'grit', 16, grinds)) {
    const o = [p.armL, p.armR, p.kneeL, p.kneeR, p.wing, p.legR][floor(R() * 6)];
    from(o, (R() - 0.5) * 5, (R() - 0.5) * 4, (R() - 0.5) * 5);
    g.fx.emit(_v.x, _v.y, _v.z, (R() - 0.5) * 0.5, -0.1, (R() - 0.5) * 0.5, pick(DUST, R), (0.014 + 0.014 * R()) * big, 0.7, 8);
  }
  // Every step of his.
  const n = floor(C.a / PI);
  if (B.step != null && n !== B.step && C.pace > 0.5 && s == null) { p[n & 1 ? 'toesL' : 'toesR'].getWorldPosition(_v); g.fx.dust?.(_v.x, m.y, _v.z, 5, 0.6 * big, DUST[0]); }
  B.step = n;
  // The air, before the wing of him.
  for (const { R } of monsterEvents(m, 'gusts', 150, blow === 'wingbuffet' && s != null && s > -0.14 && s < 0.2)) {
    const o = p.quills[floor(R() * 2)];
    from(o, 12 + 28 * R(), -4 * R(), 0);
    _w.set(sin(m.yaw), 0, cos(m.yaw));
    const v = 7 + 6 * R();
    g.fx.emit(_v.x, max(m.y + 0.1, _v.y * R() + m.y * (1 - R())), _v.z, _w.x * v, 0.4 * R(), _w.z * v, R() < 0.5 ? 0xe4ecf2 : pick(WET, R), (0.02 + 0.02 * R()) * big, 0.4, 0.5);
  }
  if (blow === 'stonefall' && s != null && s < 0) for (const { R } of monsterEvents(m, 'beats', 60, k > 0.44 && k < 0.6)) { const a = R() * TAU; g.fx.emit(m.x + sin(a) * big * 0.5, m.y + 0.1, m.z + cos(a) * big * 0.5, sin(a) * 5, 0.5, cos(a) * 5, pick(DUST, R), 0.03 * big, 0.5, 1); }
  if (blow === 'rainspout' && s != null) for (const { R } of monsterEvents(m, 'splash', 130, s > -0.02 && s < SPOUTS.ends[1])) {
    const a = m.yaw + (floor(R() * SPOUTS.lanes) - (SPOUTS.lanes - 1) / 2) * SPOUTS.apart;
    const l = (SPOUTS.lands + (SPOUTS.far - SPOUTS.lands) * R() * ramp(-0.04, 0.1, s)) * big;
    g.fx.emit(m.x + sin(a) * l + (R() - 0.5) * 2, m.y + 0.2, m.z + cos(a) * l + (R() - 0.5) * 2, sin(a) * 3 + (R() - 0.5) * 3, 2 + 3 * R(), cos(a) * 3 + (R() - 0.5) * 3, pick(WET, R), (0.018 + 0.02 * R()) * big, 0.6, 10);
  }
  if (s == null || s < 0 || m.struck === m.stateN) return;
  m.struck = m.stateN;
  if (blow === 'stonefall') for (const o of [p.handL, p.handR, p.toesL, p.toesR]) { o.getWorldPosition(_v); g.fx.dust?.(_v.x, m.y, _v.z, 9, 1.4 * big, DUST[1]); }
  if (blow === 'shatterstep') { p.toesR.getWorldPosition(_v); g.fx.dust?.(_v.x, m.y, _v.z, 16, 1.6 * big, DUST[1]); g.fx.burst?.(_v.x, m.y + 0.2, _v.z, DUST, 18, 6, 0.14, 0.7); }
}

/* ------------------------------------------------------------ the end of him ------------------------------------------------------------ */

/** By seconds: he sits down; puts his wing round it; looks up; stops; it comes out on to his horn; and he comes apart, and it is up, and comes down again to what there is. */
export const VORG_DONE = { sits: [0.04, 0.66], wraps: [0.5, 1.14], looks: [1.04, 1.46], dries: [1.36, 2], comes: [1.6, 2.12], breaks: 2.96, falls: 0.62, flies: [2.94, 4.5], gone: 5.6 };
const DONE = VORG_DONE;
const LAST = stance({ lean: 0.78, twist: -0.1, hx: 0.16, hy: 0.24, jaw: 0 }, CALM);
export function comesApart(m, dt, u, side = 1) {
  const { root, parts: p, walk: W, fighter: F, fire, drops, chips } = m.model;
  const B = bodyOf(m);
  const t = clock(m);
  m.lasts = DONE.gone + 0.9;
  const D = (m.apart ||= { off: B.off.clone(), wing: { ...B.wing }, broken: null });
  drops.visible = false;
  m.avx = m.avz = 0;
  if (u < DONE.breaks) {
    root.position.set(0, 0, 0);
    root.rotation.set(0, 0, 0);
    const sits = ramp(...DONE.sits, u);
    const looks = ramp(...DONE.looks, u);
    const T = mix(VORGRATH_KIND.stagger, LAST, sits);
    // Up at it, and with that he stops.
    T.hx -= 0.5 * looks;
    T.hy += 0.3 * looks;
    const C = poseFighter(m, dt, T, { t: min(t, D.still ?? t), hk: 0, look: 0, rate: 12 * (1 - 0.6 * looks), calm: 0, breaths: 2.6 });
    if (u > DONE.dries[0]) D.still ??= t;
    C.hk = 0;
    B.off.copy(D.off).multiplyScalar(1 - ramp(0, 0.24, u));
    F.base.position.add(B.off);
    const tip = p.hip.rotation.x;
    for (const L of W.legs) { L.held = u < 0.24 && D.off.lengthSq() > 0.001 ? 1 : 0; L.tilt = tip; L.lean = squats(m.fighting.sp.crouch); }
    hands(m, { into: 0 }, { s: 0 });
    const over = ramp(...DONE.wraps, u);
    const w = between(D.wing, OVER, over, {});
    // (Over the floor, on its way round.)
    w.up += 0.62 * sin(PI * over);
    for (const q in w) B.wing[q] += (w[q] - B.wing[q]) * soon(dt, 30);
    putWing(m, B.wing);
    B.sits = 1;
    trails(m, dt, { a: 0, pace: 0, into: 0 }, { s: null });
    nestling(m, u, t);
    const dry = ramp(...DONE.dries, u);
    lights(fire, 0.9 * (1 - 0.95 * dry));
    p.wakes.visible = raging(m) && dry < 0.9;
    const g = m.game;
    if (g?.fx?.emit) for (const { R } of monsterEvents(m, 'tears', 16 * (1 - dry), dry < 0.94)) { from(p.head, (R() < 0.5 ? -1 : 1) * 2.4, 1 + 3 * R(), EYES[2]); g.fx.emit(_v.x, _v.y, _v.z, 0, -0.3, 0, pick(WET, R), 0.022 * (m.baseScale || 1), 0.8, 9); }
    return;
  }
  if (!D.broken) breaks(m, D, side);
  const f = u - DONE.breaks;
  for (const o of D.broken) drop(o, f);
  flown(m, D, u, t);
  // What there was between them.
  chips.visible = f < 1.6;
  if (chips.visible) {
    const dice = monsterDice(m, 'rubble', 0);
    for (let i = 0; i < CHIPS; i++) {
      const [a, r, h] = [(i / CHIPS) * TAU * 3 + dice(), dice(), dice()];
      const T1 = 0.3 + 0.4 * h;
      const q = min(1, f / T1);
      const l = 0.2 + 0.4 * r + (0.4 + r) * q * 0.7;
      chips.setMatrixAt(i, _m.compose(_v.set(sin(a) * l, max(0.04, (0.2 + 1.2 * h) * (1 - q * q) + 0.3 * q * (1 - q)), 0.3 + cos(a) * l), _q.setFromEuler(_e.set(q * 7 * r, i, q * 5)), _d.setScalar(0.5 + 1.2 * dice())));
    }
    chips.instanceMatrix.needsUpdate = true;
  }
  const big = m.baseScale || 1;
  if (!D.dusty) { D.dusty = true; m.game?.fx?.dust?.(m.x, m.y, m.z, 26, 2 * big, DUST[0]); m.game?.fx?.burst?.(m.x, m.y + 0.5 * big, m.z, DUST, 26, 5, 0.14, 0.9); }
}
/** The wing of him, over it. */
const OVER = { open: 0.5, back: -1.2, up: -0.16, over: 0 };
/** Out of the nest, when it is quiet, and up on his right horn. */
function nestling(m, u, t) {
  const { parts: p } = m.model;
  const B = bodyOf(m);
  placeOf(p.body, m.model.root, _m);
  _q.setFromRotationMatrix(_n.extractRotation(_m)).invert();
  p.nest.quaternion.identity().slerp(_q, 0.72);
  const home = on(m, p.body, _t, ...NEST);
  home.y += SITS_AT;
  const q = clamp((u - DONE.comes[0]) / (DONE.comes[1] - DONE.comes[0]), 0, 1);
  const horn = on(m, p.head, _w, -12.6, 28, 4.2);
  horn.y += 0.3 * U;
  hop(B.bird, home, horn, q, 0.2);
  const flies = q > 0.02 && q < 0.98 ? 1 : 0;
  p.robin.rotation.x = q >= 1 ? 0.5 * ramp(2.3, 2.45, u) * (1 - ramp(2.7, 2.8, u)) : 0;
  B.looks = lerp(0, 0.9, q);
  putBird(m, B.bird, B.looks + (q >= 1 ? 0.6 * (monsterDice(m, 'robin', floor(u * 2.4))() - 0.5) : 0), flies, t);
}
/** What of it comes first to the floor, whichever way it falls: as far as it goes in each of these directions. */
const WAYS = [];
for (const x of [-1, 0, 1]) for (const y of [-1, 0, 1]) for (const z of [-1, 0, 1]) if (x || y || z) WAYS.push(new Vector3(x, y, z).normalize());
function cornersOf(o, inv) {
  const most = WAYS.map(() => -1e9);
  const out = WAYS.map(() => new Vector3());
  o.traverse((n) => {
    if (!n.isMesh || !n.visible) return;
    _m.multiplyMatrices(inv, n.matrixWorld);
    const { position } = n.geometry.attributes;
    for (let i = 0; i < position.count; i += 3) {
      _v.fromBufferAttribute(position, i).applyMatrix4(_m);
      for (let j = 0; j < WAYS.length; j++) { const l = _v.dot(WAYS[j]); if (l > most[j]) { most[j] = l; out[j].copy(_v); } }
    }
  });
  return out;
}
/** Where these are to come down, whichever way he fell. */
const PUT = { nest: [-0.84, 1.3], head: [-0.1, 1.02], wing: [1.3, 0.1] };
/** Every piece of him by itself. */
function breaks(m, D) {
  const { root, parts: p } = m.model;
  const B = bodyOf(m);
  D.bird = B.bird.clone();
  m.obj.updateWorldMatrix(true, true);
  const list = [p.nest, p.head, p.wing, p.stump, p.elbowR, p.elbowL, p.armR, p.armL, p.body, ...[3, 2, 1, 0].map((i) => p.tail[i]), p.kneeL, p.kneeR, p.legL, p.legR, p.hip].filter(Boolean);
  for (const o of list) root.attach(o);
  const dice = monsterDice(m, 'apart', 0);
  D.broken = list.map((o) => {
    // Its corners, from where it is hung.
    const box = new Box3();
    o.updateMatrixWorld(true);
    const inv = new Matrix4().copy(o.matrixWorld).invert();
    o.traverse((n) => { if (n.isMesh && n.visible) { n.geometry.boundingBox || n.geometry.computeBoundingBox(); box.union(new Box3().copy(n.geometry.boundingBox).applyMatrix4(_m.multiplyMatrices(inv, n.matrixWorld))); } });
    const corners = cornersOf(o, inv);
    const q0 = o.quaternion.clone();
    // It comes to lie on whichever side of it is nearest the floor already.
    let [best, way] = [-1, new Vector3()];
    for (const v of [[1, 0, 0], [0, 1, 0], [0, 0, 1]]) for (const s of [1, -1]) { _d.set(...v).multiplyScalar(s); _w.copy(_d).applyQuaternion(q0); if (_w.y > best) { best = _w.y; way.copy(_d); } }
    if (o === p.nest) way.set(0, 1, 0);
    // The wing goes flat; and his head stands as it was made to.
    if (o === p.wing) way.set(0, 0, _w.set(0, 0, 1).applyQuaternion(q0).y < 0 ? -1 : 1);
    if (o === p.head) way.set(-0.16, 1, 0.1).normalize();
    _w.copy(way).applyQuaternion(q0);
    const q1 = new Quaternion().setFromUnitVectors(_w, UP_Y).multiply(q0);
    if (o !== p.nest) q1.premultiply(_r.setFromAxisAngle(UP_Y, (dice() - 0.5) * (o === p.head ? 0.4 : 1.1)));
    const mid = box.getCenter(new Vector3());
    const c0 = mid.clone().applyQuaternion(q0).add(o.position);
    const out = o === p.body || o === p.hip ? 0.05 : 0.16 + 0.3 * dice();
    const far = Math.hypot(c0.x, c0.z) || 1;
    const to = PUT[o.name];
    const go = to ? new Vector3(to[0] - c0.x, 0, to[1] - c0.z) : new Vector3((c0.x / far) * out, 0, (c0.z / far) * out);
    return { o, corners, mid, q0, q1, c0, go, late: o === p.nest ? 0.1 : 0.12 * dice(), nest: o === p.nest };
  });
  D.nest = D.broken[0];
}
/** One of them, `f` seconds after: down, a little out, over on its side, and one bounce. */
function drop({ o, corners, mid, q0, q1, c0, go, late, nest }, f) {
  const g = max(0, f - late);
  const k = clamp(g / (nest ? 0.8 : DONE.falls), 0, 1);
  o.quaternion.copy(q0).slerp(q1, smooth(k));
  let low = 1e9;
  for (const c of corners) low = min(low, _v.copy(c).applyQuaternion(o.quaternion).y);
  _w.copy(mid).applyQuaternion(o.quaternion);
  const b = clamp((g - DONE.falls * 0.8) / 0.26, 0, 1);
  const y = max(-low + (nest ? 0 : 0.05 * sin(PI * b)), c0.y - (nest ? 3 : 4.6) * g * g - _w.y);
  o.position.set(c0.x + go.x * k - _w.x, y, c0.z + go.z * k - _w.z);
}
/** Up, and round; and down to the nest again. */
function flown(m, D, u, t) {
  const { parts: p } = m.model;
  const q = clamp((u - DONE.flies[0]) / (DONE.flies[1] - DONE.flies[0]), 0, 1);
  const n = D.nest.o.position;
  _t.set(n.x, n.y + SITS_AT, n.z);
  const a = q * TAU * 1.2 + 2;
  _w.set(0.9 * sin(a), 2.5 + 0.2 * sin(t * 3), 0.2 + 0.9 * cos(a));
  _v.copy(D.bird).lerp(_w, ramp(0, 0.34, q)).lerp(_t, ramp(0.6, 1, q));
  p.robin.rotation.x = 0;
  putBird(m, _v, q < 1 ? a + PI / 2 : a + PI / 2 + 1.2 * (monsterDice(m, 'robin', floor(u * 1.6))() - 0.5), q < 0.985 ? 1 : 0, t);
}

/* ------------------------------------------------------------ all of him ------------------------------------------------------------ */

const LOOK = {
  unit: U, bones: VORG_BONES, burns: true, fists: true, jaw: JAW, toes: TOES, kind: VORGRATH_KIND, held: null,
  gait: { stride: 0.94, lift: 0.16, swing: 0.55, wide: 0.05, round: 0.6 },
  extra(p, hang) {
    const root = p.hip.parent;
    // What is on the floor stays on it, however low his hips bring the rest of him.
    const ground = (p.ground = hang(root, [0, 0, 0], null));
    ground.updateMatrix = () => { ground.position.y = -root.position.y; Object3D.prototype.updateMatrix.call(ground); };
    p.hip.rotation.order = 'YXZ';
    p.wakes = hang(p.body, [0, 0, 0], 'wakes');
    p.wakes.visible = false;
    p.face = hang(p.head, [0, 0, 0], 'face');
    p.wing = hang(p.body, WING.at, 'wing');
    p.quills = WING.long.map((_, i) => hang(p.wing, WING.wrist, `quill${i}`));
    p.panes = p.quills.map((q, i) => hang(q, [0, 0, 0], `pane${i}`));
    p.stump = hang(p.body, [-WING.at[0], WING.at[1], WING.at[2]], 'stump');
    p.nest = hang(p.body, NEST, 'nest');
    p.robin = hang(root, [0, 40, 0], 'robin');
    p.robin.rotation.order = 'YXZ';
    for (const [k, s] of [['R', 1], ['L', -1]]) p[`flap${k}`] = hang(p.robin, [s * 1.2, 2.5, 0.4], `flap${k}`);
    p.tail = [];
    TAIL.forEach((_, i) => p.tail.push(hang(i ? p.tail[i - 1] : p.hip, i ? [0, -TAIL[i - 1], 0] : TAIL_AT, `tail${i}`)));
    // He strikes with all of these: the ribbon behind a stroke comes off them (src/entities/strikeFx.js).
    p.strikers = [{ node: p.quills[0], kind: 'blade' }, { node: p.handR, kind: 'claw' }, { node: p.handL, kind: 'claw' }, { node: p.footR, kind: 'claw' }];
  },
};
const many = (geo, mat, n) => {
  const o = new InstancedMesh(geo, mat, n);
  o.instanceMatrix.setUsage(DynamicDrawUsage);
  o.userData.sharedGeo = true;
  o.boundingSphere = new Sphere(new Vector3(0, 1.6, 0), 8);
  o.visible = false;
  for (let i = 0; i < n; i++) o.setMatrixAt(i, _m.makeScale(0.001, 0.001, 0.001).setPosition(0, 1, 0));
  return o;
};
export function buildVorgrath() {
  const form = vorgrathForm();
  const model = buildMan(form, LOOK);
  const { root, fire, mat, parts } = model;
  fire.toneMapped = false;
  // His feet are the blow's own for as long as there is one.
  model.walk.busy = new RegExp(`wind|${Object.keys(SKILLS).join('|')}|recover|stagger`);
  model.drops = many(form.geos.drop.glow, fire, DROPS);
  for (let i = 0; i < DROPS; i++) { const r = floor(i / SPOUTS.lanes); model.drops.setColorAt(i, r < SPOUTS.core ? HUES[(r + i) % HUES.length] : FOAM); }
  model.chips = many(form.geos.chip.solid, mat, CHIPS);
  model.chips.castShadow = true;
  parts.ground.add(model.drops, model.chips);
  // A picture of him is taken as he is built.
  const still = { model, obj: root, t: 0, phase: 0, state: 'idle', baseScale: 1, avx: 0, avz: 0, yaw: 0, hp: 1, maxHp: 1 };
  for (let i = 0; i < 24; i++) poseMan(still, 0.1, { t: 0 });
  return model;
}
