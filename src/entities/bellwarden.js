import * as THREE from 'three';
import { toonMaterial } from '../engine/materials.js';
import { BELL, BELLWARDEN_RAGE, BELLWARDEN_SKILLS } from '../data/bellwarden.js';
import { WARDEN, leant, wardenForm } from './bellwardenForm.js';
import { crabLegs, ends, fold, plant, stoodAt } from './crabLegs.js';
import { hangForm } from './formRig.js';
import { giveFeet } from './footfall.js';
import { blowTime, worldBlow } from './blow.js';
import { carriage, clamp, ease, glance, lerp, poseAt, ramp, soon, spring, under } from './beastMoves.js';
import { looseChain, swingChain } from './looseChain.js';
import { monsterDice, monsterJitter, ownPhase } from './monsterDice.js';

/**
 * Bellwarden, the Drowned Belfry: how its pieces (src/entities/bellwardenForm.js) hang together, and how it goes. It walks
 * with its side to where it is going, on the points of six nails, three and three, under the whole weight of a church tower
 * that rocks a beat behind it; the bell hangs plumb however the tower leans, and rings when it swings far enough; the anchor
 * swings on its chain. Its blows: it brings the crusher down from over its head (crush); it winds itself up and whirls once
 * round on the points of its nails with both claws flung out (sweep); it rears, the bell swinging wider and wider, and drops
 * as the clapper strikes (toll); it crouches behind its claws and charges, the tower lying back, then pitching over it as it
 * stops (surge); it sets the tower down, shuts the door with its claws, and bursts out of it spitting the sea (spray); and it
 * hammers the floor with both claws, twice, to the bell (Drowned Bells). Left alone it sets its church down and shuts itself
 * in, so that nothing is there but a ruin with a light in its windows; or it wipes an eye, rocks the tower straight on its
 * back, looks up at the bell and rings it once, or feeds. Struck down, the tower comes down where it stands, sways, and goes
 * over on its side with a last stroke of the bell.
 */
const U = 0.05;
/** How much bigger than its model it is drawn. */
export const BELLWARDEN_SCALE = 1.8;
const S = WARDEN;
const { sin, cos, max, min, PI, atan2, abs, exp, round, sign } = Math;
const TAU = PI * 2;
const NEVER = { test: () => false };
const AT_IT = /wind|attack|crush|sweep|toll|surge|spray|recover|brinegeysers/;
const from = (a, b, side = 1) => a.map((v, i) => (v - b[i]) * (i ? 1 : side));
const plus = (a, b) => a.map((v, i) => v + b[i]);
const metres = (a) => a.map((v) => v * U);

/** Points of the model as it stands, in its own metres, that its effects start from (src/entities/bellwardenAI.js). */
export const BELLWARDEN_POINTS = {
  bell: metres(plus(plus(S.tower, leant(S.yoke)), [0, -9, 0])), belfry: metres(plus(S.tower, leant([0, 52, -15]))), spire: metres(plus(S.tower, leant([0, 88, -15]))),
  crusher: metres([21, 13, 70]), cutter: metres([-17, 14, 72]), mouth: metres([0, 17, 38]),
};

/* ------------------------------------------------------------ how it hangs together ------------------------------------------------------------ */

let lies = null;
export function buildBellwarden() {
  // The light behind its windows is one thing, and what shines out of its eyes another.
  const glow = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  const fire = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  const mat = toonMaterial({ vertexColors: true, emissive: new THREE.Color(0x000000) });
  const form = wardenForm();
  const { joint } = hangForm(form, U, mat, fire);
  const { joint: stone } = hangForm(form, U, mat, glow);
  const root = new THREE.Group();
  const body = joint(root, S.body);
  const shell = stone(body, from(S.tower, S.body), 'tower');
  const bell = stone(shell, leant(S.yoke), 'bell');
  const clapper = stone(bell, [0, -S.clapper, 0], 'clapper');
  const kelp = S.kelp.map((at, i) => stone(shell, leant(at), `kelp${i}`));
  const chain = [];
  for (let i = 0; i < 5; i++) chain.push(stone(i ? chain[i - 1] : shell, i ? [0, -S.link, 0] : leant(S.hook), i < 4 ? 'link' : 'anchor'));
  const chest = joint(body, from(S.chest, S.body), 'chest');
  const head = joint(chest, from(S.head, S.chest), 'head');
  const pairOf = (id) => [1, -1].map((side) => Object.assign(joint(head, from(S[id], S.head, side), `${id}${side > 0 ? 'L' : 'R'}`), { side }));
  const [eyes, feelers, lips] = ['eye', 'feeler', 'lip'].map(pairOf);
  const arms = [0, 1].map((i) => {
    const s = i ? 'R' : 'L';
    const arm = joint(chest, from(S.arm[i], S.chest), `arm${s}`);
    const hand = joint(arm, from(S.elbow[i], S.arm[i]), `hand${s}`);
    const finger = joint(hand, from(S.finger[i], S.elbow[i]), `finger${s}`);
    arm.rotation.order = hand.rotation.order = 'YXZ';
    return { arm, hand, finger, side: i ? -1 : 1 };
  });
  const fetter = [];
  for (let i = 0; i < 3; i++) fetter.push(joint(i ? fetter[i - 1] : arms[0].arm, i ? [0, -S.fetter, 0] : from(S.shackle, S.arm[0]), 'fetter'));
  const legs = crabLegs(joint, chest, S);
  const model = {
    root, body, mat, glow, tris: form.tris,
    parts: {
      body, shell, bell, clapper, kelp, chain, chest, head, eyes, feelers, lips, arms, fetter, fire, legs: legs.map((l) => l.hip), hips: legs.map((l) => l.coxa), toes: legs.map((l) => l.toe),
      strikers: arms.map((a) => ({ node: a.finger, kind: 'claw' })),
    },
  };
  // The undersides of its claws and the points of its nails; what the tower stands on, and all that it can lie on.
  model.parts.fists = [[[0.6, -0.4, 11.6, 11.8], [-0.4, -6.4, 19.6, 6.4], [-2, -9.2, 29, 4.6], [-5.6, -4.4, 40, 1.7]], [[-0.2, -0.4, 10, 7.8], [0.2, -4.2, 17, 4.2], [1.4, -6.4, 30, 2.8], [5.8, -3.6, 44.6, 0.9]]]
    .map((balls, i) => balls.map((at) => [arms[i].hand, ...metres(at)]));
  model.parts.nails = legs.map((l) => [[l.toe, 0, (0.6 - S.sole) * U, 1.4 * U, 0.6 * U], [l.foot, 0, 0, 0, 2 * U]]);
  model.parts.foot = [[17.6, 1], [-17.6, 1], [17.6, -32.6], [-17.6, -32.6]].map(([x, z]) => [shell, ...metres(leant([x, -3.6, z])), 0]);
  lies ||= ends([form.geos.tower.solid]);
  model.parts.ends = lies.map((at) => [shell, ...at, 0]);
  giveFeet(model, {
    legs: legs.map((l) => ({ hip: l.hip, knee: l.knee, foot: l.foot, bend: 1, wide: 1.5, sole: S.sole * U, toe: 0.02, heel: 0.02 })),
    lift: 0.36, soft: 0.02, stride: 0.8, stay: [0.66, 0.54], heels: false, roll: 0, busy: AT_IT, air: NEVER, aside: true, round: 0.5, tread,
  });
  const { settle } = model;
  // However low its legs let it, the tower does not go into the ground.
  model.settle = (m, dt) => {
    settle(m, dt);
    if (!m.dead) body.position.y += under(root, model.parts.foot, -root.position.y);
  };
  model.walk.legs.forEach((L, i) => {
    L.rest.set(legs[i].rest[0] * U, S.sole * U, legs[i].rest[1] * U);
    plant(model, i);
  });
  return model;
}
/** Its legs drawn up either side of the door. */
const DRAWN = [[0.42, 0.86, 1.34], [-2.02, 2.86, 0.4]];
/** Those it lies on, dead: out before it at the door, all together. */
const UNDER = [[-0.62, -0.5, -0.36], [-1.4, 1.7, 0.7]];

/** Raises a limb from its own root until none of `balls` on it, `far` metres out, is under the floor. */
function holdUp(root, limb, balls, floor, far) {
  for (let i = 0; i < 3; i++) {
    const d = under(root, balls, floor);
    if (d < 0.002) return;
    limb.rotateX(-min(0.5, d / far));
  }
}

/** Water jumps from under a nail as it comes down. */
function tread(m, L, W) {
  try {
    if (W.speed > 0.6) m.game?.fx?.dust?.(L.x, L.y, L.z, W.run > 0.5 ? 3 : 1, 0.5, BELL.foam);
  } catch { /* node tests stub fx */ }
}

/* ------------------------------------------------------------ its blows ------------------------------------------------------------ */

/* What it does with its body, in the blow's own time. low, fwd: units of the model, down and forward; pitch (nose down), yaw, roll; lean: the
   tower forward over it; hide: 0 to 1, shut in its church; up and out: both claws, and with L or R before them the crusher's own and the
   cutter's; reach: the arms thrust forward; LG, RG: how far each claw is open; eyes: laid back; gulp: its mouth drawn in, or thrown open;
   skim: up on the points of its nails; quiver, worry. */
const ACTS = {
  crush: [
    [-0.55, {}],
    [-0.3, { low: -3, fwd: -4, pitch: -0.1, yaw: 0.2, Lup: 1.2, Lout: 0.2, LG: 0.7, Rout: 0.6, lean: 0.05, eyes: 0.1 }, 'out'],
    [-0.1, { low: -4, fwd: -6, pitch: -0.14, yaw: 0.26, Lup: 1.5, Lout: 0.24, LG: 0.9, Rout: 0.7, lean: 0.06, quiver: 1 }],
    [0, { low: 4, fwd: 9, pitch: 0.1, yaw: -0.1, Lup: -0.2, Lout: -0.1, LG: 0, Rup: 0.2, Rout: 0.5, eyes: 0.7 }, 'in'],
    [0.12, { low: 4.6, fwd: 9, pitch: 0.11, yaw: -0.12, Lup: -0.18, Lout: -0.12, LG: 0, Rup: 0.2, Rout: 0.5, eyes: 0.6 }],
    [0.5, { low: 3, fwd: 5, pitch: 0.07, Lup: -0.06, LG: 0.1, Rout: 0.3, eyes: 0.2, worry: 0.5 }],
    [0.9, { LG: 0.4 }, 'out'], [1.25, {}],
  ],
  sweep: [
    [-0.55, {}],
    [-0.3, { low: 3, roll: 0.05, Rout: 0.9, Rup: 0.1, RG: 0.6, Lout: 0.2, Lup: 0.3, eyes: 0.2 }, 'out'],
    [-0.12, { low: 4, roll: 0.07, Rout: 1.1, Rup: 0.1, RG: 0.9, Lout: 0.3, Lup: 0.34, eyes: 0.3, quiver: 1 }],
    [0, { low: 1, roll: -0.07, Rout: 1.16, RG: 0.9, Lout: 1, Lup: 0.24, LG: 0.4, eyes: 0.6, skim: 1 }, 'in'],
    [0.34, { roll: -0.06, Rout: 1.1, RG: 0.8, Lout: 1, Lup: 0.2, LG: 0.4, eyes: 0.6, skim: 1 }],
    [0.56, { low: 5, roll: 0.04, Rout: 0.5, RG: 0.2, Lout: 0.5, eyes: 0.3 }],
    [1.15, {}],
  ],
  toll: [
    [-0.55, {}],
    [-0.4, { low: 3, pitch: 0.04, eyes: 0.3 }],
    [-0.2, { low: -7, pitch: -0.12, up: 0.9, out: 0.7, LG: 0.5, RG: 0.5, lean: 0.06, eyes: -0.2 }, 'out'],
    [-0.05, { low: -8, pitch: -0.15, up: 1.15, out: 0.85, LG: 0.7, RG: 0.7, lean: 0.07, eyes: -0.2, quiver: 0.7 }],
    [0, { low: 4, pitch: 0.04, up: -0.1, out: 0.8, LG: 0.1, RG: 0.1, eyes: 0.8 }, 'in'],
    [0.16, { low: 5, pitch: 0.05, up: -0.08, out: 0.8, eyes: 0.9, quiver: 1 }],
    [0.6, { low: 2, out: 0.5, eyes: 0.4, quiver: 0.4 }], [1.2, {}],
  ],
  surge: [
    [-0.55, {}],
    [-0.3, { low: 4, fwd: -5, pitch: 0.05, up: 0.06, out: -0.2, eyes: 0.5, lean: 0.1 }, 'out'],
    [-0.08, { low: 5, fwd: -9, pitch: 0.06, up: 0.08, out: -0.24, eyes: 0.6, lean: 0.12, quiver: 1 }],
    [0, { low: 2, fwd: 7, pitch: 0.06, up: 0.24, out: -0.14, reach: 0.4, eyes: 0.9, lean: -0.08 }, 'in'],
    [0.5, { low: 2, fwd: 8, pitch: 0.06, up: 0.24, out: -0.1, reach: 0.4, eyes: 0.9, lean: -0.06 }],
    [0.74, { low: 3.2, fwd: 9, pitch: 0.09, up: -0.02, out: 0.4, LG: 0.6, RG: 0.6, lean: 0.14, eyes: 0.3 }, 'out'],
    [1.3, {}],
  ],
  spray: [
    [-0.55, {}],
    [-0.32, { hide: 1, eyes: 1 }, 'out'], [-0.1, { hide: 1, eyes: 1, gulp: 0.8, quiver: 1 }],
    [0, { fwd: 6, pitch: -0.05, up: 0.5, out: 1, LG: 0.7, RG: 0.7, gulp: -1, eyes: 0.3, lean: -0.05 }, 'in'],
    [0.12, { low: 2, fwd: 5, pitch: -0.02, up: 0.44, out: 1, LG: 0.8, RG: 0.8, gulp: -1, eyes: 0.5, quiver: 0.8 }],
    [0.5, { low: 2, fwd: 2, up: 0.3, out: 0.8, LG: 0.5, RG: 0.5, gulp: -0.8, eyes: 0.4, quiver: 0.5 }],
    [1, {}],
  ],
  brinegeysers: [
    [-0.55, {}],
    [-0.24, { low: -6, pitch: -0.12, up: 1.2, out: 0.3, LG: 0.6, RG: 0.6, lean: 0.05 }, 'out'],
    [-0.08, { low: -7, pitch: -0.15, up: 1.45, out: 0.36, LG: 0.8, RG: 0.8, lean: 0.06, quiver: 1 }],
    [0, { low: 4, fwd: 6, pitch: 0.1, up: -0.2, out: 0.1, eyes: 0.8 }, 'in'], [0.14, { low: 4.6, fwd: 6, pitch: 0.11, up: -0.18, out: 0.1, eyes: 0.7 }],
    [0.42, { low: -6, pitch: -0.12, up: 1.36, out: 0.5, LG: 0.8, RG: 0.8, lean: 0.05 }, 'out'], [0.5, { low: -7, pitch: -0.14, up: 1.45, out: 0.54, LG: 0.8, RG: 0.8, lean: 0.06 }],
    [0.6, { low: 4, fwd: 5, pitch: 0.1, up: -0.2, out: 0.3, eyes: 0.8 }, 'in'], [0.8, { low: 4.6, fwd: 5, pitch: 0.11, up: -0.18, out: 0.3, eyes: 0.6 }],
    [1.6, {}],
  ],
};
/** How far round it is, in the middle of a sweep: wound back to its right, then once about to its left. */
function whirl(s, wind) {
  const u = clamp((s + 0.26) / 0.78, 0, 1);
  return -0.7 * ramp(-wind, -wind * 0.4, s) + (TAU + 0.7) * lerp(u * u, 1 - (1 - u) * (1 - u), u);
}
/** How far the bell is swung, when it is rung: to its furthest at every stroke of it that is heard. */
const RUNG = {
  toll: (s, wind) => 0.95 * (s < 0 ? ramp(-wind, -0.2, s) : exp(-s * 1.1)) * cos((s / 0.74) * TAU),
  brinegeysers: (s, wind) => 0.95 * (s < 0 ? ramp(-wind, -wind * 0.55, s) : s < 0.6 ? 1 : exp(-(s - 0.6) * 1.3)) * cos((s / 1.2) * TAU),
};

/** What it is doing, how far into it and how long it winds up: { name, s, wind, whole } or null. */
export function blowOf(m) {
  const c = m.special;
  if (c) return { name: 'brinegeysers', s: c.s, wind: c.wind, whole: c.broken ? max(0, 1 - c.gone / 0.35) : 1 };
  const b = worldBlow(m);
  if (b) return ACTS[b.name] ? { name: b.name, s: blowTime(m), wind: b.wind, whole: 1 } : null;
  // On the landing tour it keeps its own times (src/entities/bellwardenAI.js).
  const st = m.state || '';
  const name = st === 'recover' ? m.atk : st.replace(/wind$/, '');
  const K = BELLWARDEN_SKILLS[name];
  if (!K) return null;
  const wind = K.wind / (m.enraged ? BELLWARDEN_RAGE : 1);
  return { name, s: st === 'recover' ? K.strike + m.t : st.endsWith('wind') ? m.t - wind : m.t, wind, whole: 1 };
}

/** What it does with itself when there is nobody about, and how much of the time between two thoughts it takes. */
const HABITS = [['shuts', 0.3, 0.84], ['wipes', 0.46, 0.46], ['rings', 0.68, 0.7], ['hauls', 0.84, 0.34], ['feeds', 1.01, 0.76]];
const EVERY = 12;
/** Shut in, it opens the door a crack, puts its eyes out, thinks better of it, and in the end comes out. */
const SHUT = [[0, 0], [0.09, 1], [0.44, 1], [0.5, 0.6], [0.62, 0.6], [0.66, 1], [0.76, 1], [0.88, 0]];
const along = (rows, u) => {
  let i = 1;
  while (i < rows.length - 1 && u > rows[i][0]) i++;
  return lerp(rows[i - 1][1], rows[i][1], ramp(rows[i - 1][0], rows[i][0], u));
};
const still = () => ({ x: 0, v: 0 });
const fresh = () => ({ calm: 1, does: 0, P: {}, hide: 0, spun: 0, whirl: 0, far: 0, off: [], eye: [0, 1].map(() => ({ x: 0, y: 0, down: 0 })), whip: [0, 1, 2, 3].map(still), rock: still(), tip: still(), bell: still(), swing: still(), clap: still(), weed: [0, 1, 2].map(still) });
export const raging = (m) => !!m.enraged || m.hp < m.maxHp / 2;
const wrap = (a) => a - round(a / TAU) * TAU;
/** How far its side is to where it is going. */
const ASIDE = 0.8;

/* ------------------------------------------------------------ its pose this frame ------------------------------------------------------------ */

export function poseWarden(m, dt, { t, hk = 0, look = 0 }) {
  const { parts: p, walk: W } = m.model;
  const B = (m.warden ||= fresh());
  const C = carriage(m, dt, { t, look, breaths: 1.1, every: 4.4 });
  const { pace, run, a } = C;
  const calm = /^(idle|wander)$/.test(m.state || 'idle') && !m.special;
  const rage = raging(m);
  const hit = blowOf(m);
  const P = hit ? poseAt(ACTS[hit.name], hit.s, hit.wind, B.P) : B.P;
  if (!hit) for (const k in P) P[k] = 0;
  // One first seen in the middle of a blow has not gathered itself for it: it comes into it by degrees.
  if (hit && (B.s == null || hit.s < B.s - 0.2)) Object.assign(B, { full: hit.s < -0.4, seen: 0 });
  if (hit) {
    B.seen += dt;
    const whole = hit.whole * (B.full ? 1 : ramp(0, 0.4, B.seen));
    if (whole < 1) for (const k in P) P[k] *= whole;
  }
  B.s = hit ? hit.s : null;
  const v = (k) => P[k] || 0;

  /* Its habits. */
  const G = glance(m, t + 30, EVERY);
  let habit = 0;
  if (calm) {
    const way = HABITS.find(([, upTo]) => G.what < upTo);
    if (way[0] !== B.habit && B.does < 0.05) B.habit = way[0];
    if (way[0] === B.habit) habit = ramp(0.02, 0.08, G.into) * (1 - ramp(way[2], way[2] + 0.08, G.into)) * ramp(0.7, 1, C.still);
  }
  B.does += (habit - B.does) * soon(dt, 5);
  const own = (name) => (B.habit === name && !hit ? B.does : 0);
  const [shuts, wipes, rings, hauls, feeds] = ['shuts', 'wipes', 'rings', 'hauls', 'feeds'].map(own);
  B.calm += ((calm ? 1 : 0) - B.calm) * soon(dt, 4);

  /* Its side to where it is going, by the shorter way round; which side when it goes straight ahead, World 1's count of what it does decides. */
  const o = m.obj;
  const facing = o ? o.rotation.y : 0;
  const fast = W.speed > 0.4 && !hit;
  let aside = 0;
  if (fast) {
    if (!B.fast) B.side = monsterDice(m, 'side')() < 0.5 ? 1 : -1;
    const way = wrap(atan2(m.avx || 0, m.avz || 0) - facing);
    if (abs(way) < ASIDE) aside = (way - (abs(way) > 0.3 ? sign(way) : B.side) * ASIDE) * ramp(0.15, 0.7, pace);
  }
  B.fast = fast;
  // (Its nails are set so wide that they are left behind by a body that turns any faster.)
  const turn = (hit ? 2.4 : max(0.2, 0.9 - 0.6 * abs(m.yawRate || 0))) * dt;
  B.spun += clamp((aside - B.spun) * soon(dt, hit ? 12 : 3.4), -turn, turn);
  // Whirled about, it is where it was.
  const about = hit?.name === 'sweep' && hit.whole === 1 ? whirl(hit.s, hit.wind) : round(B.whirl / TAU) * TAU;
  B.whirl = hit?.name === 'sweep' ? about : B.whirl + (about - B.whirl) * soon(dt, 9);
  if (about && hit?.name !== 'sweep' && abs(about - B.whirl) < 0.01) B.whirl = 0;
  const spin = B.spun + B.whirl;

  /* Shut in its church, or out of it. */
  const into = max(v('hide'), along(SHUT, G.into) * shuts);
  B.hide += (into - B.hide) * soon(dt, hit ? 34 : into > B.hide ? 9 : 5);
  const { hide } = B;
  const tucked = ramp(0.25, 0.8, hide);
  const sat = ramp(0.35, 1, hide);

  const jit = monsterJitter(m, 'warden', 30);
  const quiver = v('quiver') * (jit() - 0.5) * 0.03;
  const worry = v('worry') * sin(t * 24);
  const heave = hauls * max(0, sin(t * 2.6));
  const low = v('low') + 1.6 * run + hk * 2.4 + feeds * 2.6 - heave * 4 + (m.state === 'lunge' ? 3 : 0);
  const pitch = v('pitch') + C.pitch * 0.5 + feeds * 0.05 - heave * 0.06 - hk * 0.035;
  const quick = soon(dt, hit ? 40 : 10);

  /* The body between its legs; shut in, the tower stands on the ground by itself, upright. */
  const b = p.body;
  const stands = S.body[1] * U + C.rise * 0.6 + C.breath * 0.01 - low * U;
  B.high = lerp(B.high ?? stands, lerp(stands, (3.6 + S.body[1] - S.tower[1]) * U, sat), soon(dt, hit ? 40 : 26));
  b.position.x += (quiver * 1.4 - C.roll * 0.5 - b.position.x) * soon(dt, 20);
  b.position.z += ((S.body[2] + v('fwd') + feeds * 0.6 * sin(t * 3.2)) * U - b.position.z) * soon(dt, hit ? 40 : 9);
  ease(b, pitch * (1 - sat), v('yaw') + C.yaw0 * 0.6, (C.roll * 0.8 + v('roll')) * (1 - sat) + quiver * 0.7, soon(dt, hit ? 38 : 12));

  /* The tower is a beat behind all that. */
  const thrown = B.vz ?? 0;
  B.vz = lerp(thrown, clamp((m.speedNow ?? W.speed) * (hit?.name === 'surge' ? 1 : 0.3), 0, 12), soon(dt, 6));
  const tip = spring(B.tip, v('lean') - v('fwd') * 0.006 - heave * 0.1 - C.rise * 0.9 - hk * 0.05, 46, 5.4, dt);
  const rock = spring(B.rock, clamp((m.yawRate || 0) * 0.06 + C.roll * 1.1 + hk * 0.07 * (m.flashDir?.x > 0 ? 1 : -1), -0.16, 0.16) + hauls * 0.05 * sin(t * 13) * ramp(0.4, 0.9, sin(t * 2.6)), 40, 4.6, dt);
  p.shell.rotation.set(lerp(tip, S.lean, sat), 0, rock * (1 - sat * 0.7) + quiver * (hide > 0.6 ? 0.6 : 0));
  p.shell.position.z = (S.tower[2] - S.body[2]) * U;
  b.position.y = B.high;
  b.position.y += under(m.model.root, p.foot, 0);

  /* The bell hangs plumb whatever the tower does, and is swung by it; rung, it goes as far as there is room for. */
  const rung = hit && RUNG[hit.name] ? RUNG[hit.name](hit.s, hit.wind) * hit.whole : null;
  const idly = 0.05 * sin(t * 1.3 + ownPhase(m)) + pace * 0.2 * sin(a + 0.6) + (rage ? 0.5 * sin(t * 4.2) : 0) + rings * 0.62 * ramp(0.24, 0.4, G.into) * (1 - ramp(0.5, 0.74, G.into)) * sin(t * 3.4);
  if (rung != null) {
    B.bell.v = clamp((rung - B.bell.x) / max(dt, 1e-3), -9, 9);
    B.bell.x += (rung - B.bell.x) * soon(dt, 40);
  } else spring(B.bell, idly + hk * 0.18, 15, 1, dt);
  spring(B.swing, clamp((m.yawRate || 0) * 0.14, -0.4, 0.4) + pace * 0.1 * sin(a), 15, 1, dt);
  p.bell.rotation.set(clamp(B.bell.x, -1, 1) - b.rotation.x - p.shell.rotation.x, 0, clamp(B.swing.x, -0.5, 0.5) - b.rotation.z - p.shell.rotation.z);
  // Its tongue comes after it, and fetches up against the lip.
  p.clapper.rotation.set(clamp(spring(B.clap, -B.bell.v * 0.16, 60, 6, dt), -0.4, 0.4), 0, -B.swing.x * 0.4);

  /* The crab in the doorway. */
  const ch = p.chest;
  ch.position.set(0, (S.chest[1] - S.body[1] + tucked * 5.4) * U, (S.chest[2] - S.body[2] - tucked * 13) * U + (hide > 0.6 ? quiver * 0.8 : 0));
  ease(ch, -0.05 * tucked + C.breath * 0.01 - heave * 0.05, worry * 0.02, 0, quick);
  ch.scale.setScalar((1 + C.breath * 0.007) * (1 - 0.1 * tucked));
  const blink = (i) => { const f = (t * 0.23 + i * 0.41 + ownPhase(m)) % 1; return f < 0.05 ? sin((f / 0.05) * PI) : 0; };
  p.eyes.forEach((e, i) => {
    const E = B.eye[i];
    const g = glance(m, t + i * 23.7, 1.9 + i * 0.8);
    const peep = shuts * (hide < 0.85 ? 1 : 0);
    const ahead = clamp(look, -1, 1) * 0.7 - B.spun * 0.8;
    const wiped = wipes && e.side < 0 ? wipes : 0;
    const down = max(v('eyes') * 0.8, ramp(0.62, 1, hide) * 1.2, hk * 0.9, blink(i) * 0.6 * (1 - wiped)) - peep * 0.25;
    // Listening to its bell, it rolls them up at it.
    E.x += ((calm ? g.high * 0.14 : 0.08) + down + wiped * (0.5 + 0.09 * sin(t * 8)) - rings * 0.34 - E.x) * soon(dt, down > E.down ? 26 : 7);
    E.y += ((calm ? g.yaw * 0.75 * (1 - rings * 0.8) : ahead) * (1 - wiped) - E.y) * soon(dt, calm ? 7 : 12);
    E.down = down;
    e.rotation.set(E.x + C.rise, E.y, -e.side * (0.04 + 0.05 * sin(t * 0.9 + i * 2)) - wiped * 0.1, 'YXZ');
  });
  ease(p.head, C.nod * 0.4 + feeds * 0.1 - abs(v('gulp')) * 0.16 + tucked * 0.1, C.yaw * 0.1, 0, quick);
  // Its lips never stop: slowly as it thinks, busily as it eats.
  B.chew = (B.chew || 0) + dt * (2.4 + feeds * 7 + (calm ? 0 : 3));
  p.lips.forEach((l, i) => {
    const c = sin(B.chew + i * PI);
    l.rotation.set(-0.16 + c * 0.16 - abs(v('gulp')) * 0.5, l.side * (0.12 + c * 0.12 - max(0, v('gulp')) * 0.2 + max(0, -v('gulp')) * 0.9), 0);
  });
  p.feelers.forEach((f, i) => {
    const lash = sin(t * (1.2 + 1.6 * pace) + i * 2.1 + ownPhase(m)) * 0.14 + sin(t * 3.1 + i) * 0.03;
    const x = spring(B.whip[i], lash - v('fwd') * 0.02 + ramp(0.4, 1, hide) * 0.4 - C.rise * 1.6, 60, 6, dt);
    const y = spring(B.whip[i + 2], f.side * (0.08 + 0.12 * sin(t * 0.9 + i * 1.7) - ramp(0.4, 1, hide) * 0.4) - B.spun * 0.4 - (m.yawRate || 0) * 0.06, 50, 6, dt);
    f.rotation.set(x, y, 0);
  });

  /* The claws: carried before it like fists, and shut across the door when it is in. */
  const tick = (i) => max(0, sin(t * 1.7 + i * 2.4 + ownPhase(m))) ** 14;
  const lifts = 0.5 - 0.5 * cos(t * 3.2);
  p.arms.forEach((A, i) => {
    const s = A.side;
    const n = i ? 'R' : 'L';
    let up = 0.1 + v('up') + v(`${n}up`) + 0.04 * sin(t * 1.1 + i * 1.9) + (1 - B.calm) * 0.1 * (hit ? 0 : 1) + pace * 0.08 * sin(a + i * PI) + hk * 0.24;
    const out = v('out') + v(`${n}out`) + 0.04 * sin(t * 0.8 + i) + run * 0.06 - hk * 0.1;
    let gape = hit ? v(`${n}G`) : 0.1 + 0.3 * tick(i) + (1 - B.calm) * 0.16 - hk * 0.08;
    let [bx, by] = [0, 0];
    if (i && wipes > 0.01) {
      // It bends the eye down and draws the shears over it.
      up += wipes * (1 + 0.08 * sin(t * 8));
      by += wipes * 0.8;
      bx -= wipes * (0.5 + 0.14 * sin(t * 8));
      gape = lerp(gape, 0.22 + 0.1 * sin(t * 8), wipes);
    } else if (i && feeds > 0.01) {
      // To the floor for what the tide has left, and up to its mouth with it.
      up += feeds * lerp(-0.12, 0.34, lifts);
      by += feeds * lerp(0.1, 1.2, lifts);
      bx += feeds * lerp(0.22, 0.12, lifts);
      gape = lerp(gape, 0.4 * ramp(0.35, 0.05, lifts), feeds);
    }
    ease(A.arm, lerp(-up * 0.8, i ? 0.1 : 0.06, tucked), lerp(s * out * 0.7, i ? 0.5 : -0.5, tucked), 0, quick);
    ease(A.hand, lerp(-up * 0.35 + bx, i ? -0.3 : -0.02, tucked), lerp(s * out * 0.4 + by, i ? 0.95 : -0.95, tucked), worry * 0.05 * (i ? 0 : 1), quick);
    A.arm.position.z = (S.arm[i][2] - S.chest[2] + v('reach') * 14) * U;
    A.finger.rotation.x += (-max(-0.05, lerp(gape, 0.02, tucked)) - A.finger.rotation.x) * soon(dt, hit ? 50 : 13);
  });

  // What a claw strikes is the floor, and it stops there.
  const floor = W.drop / (o?.scale.y || 1);
  p.arms.forEach((A, i) => holdUp(m.model.root, A.arm, p.fists[i], floor - 0.5 * U, 34 * U));

  /* Its legs. */
  const skim = v('skim');
  // Drawn up, or whirling about on the points of its nails, they are its own to move, from wherever they stood; and it puts them down where they rest.
  const mine = max(tucked, skim) > 0.01;
  B.far = mine ? max(B.far, tucked, skim) : 0;
  W.legs.forEach((L, i) => {
    const stood = stoodAt(m, L, facing + spin);
    L.held = mine ? 1 : 0;
    if (!mine) {
      B.off[i] = stood ? [stood[0] - L.rest.x, stood[1] - L.rest.z] : [0, 0];
      return plant(m.model, i, 0, 0, 0, stood);
    }
    const [x, z] = B.off[i] || [0, 0];
    plant(m.model, i, x * (1 - B.far), (0.7 + 0.6 * sin(t * 31 + i * 2)) * U * skim, z * (1 - B.far));
    fold(m.model, i, tucked, ...DRAWN);
    holdUp(m.model.root, L.hip, p.nails[i], floor, 30 * U);
  });

  /* The lamps of its eyes, and what hangs from it. */
  const beat = hit ? ramp(-0.6, -0.1, hit.s) * (1 - ramp(0.1, 0.6, hit.s)) : 0;
  const lit = 0.9 + 0.08 * sin(t * 1.7 + ownPhase(m)) + 0.3 * beat + (rage ? 0.2 + 0.1 * sin(t * 9) : 0);
  p.fire.color.setRGB(lit, lit * (rage ? 0.62 : 1), lit * (rage ? 0.5 : 1));
  hangs(m, dt, t, spin, whirling(hit));
  const down = hide > 0.92;
  if (down && !B.sat) {
    try {
      m.game?.fx?.dust?.(m.x, m.y, m.z, 8, 2.4, BELL.foam);
    } catch { /* node tests stub fx */ }
  }
  B.sat = down;
  return { spin };
}
/** How hard whatever hangs from it is thrown outward. */
const whirling = (hit) => (hit?.name === 'sweep' ? ramp(-0.2, 0.05, hit.s) * (1 - ramp(0.3, 0.7, hit.s)) : 0);

const _f = new THREE.Vector3();
function hangs(m, dt, t, spin = 0, flung = 0) {
  const { parts: p } = m.model;
  const B = m.warden;
  const size = m.obj?.scale.x || 1;
  B.chain ||= looseChain(p.chain, S.link * U, { drag: 3.4, thick: 0.05 });
  B.fetter ||= looseChain(p.fetter, S.fetter * U, { drag: 3, thick: 0.04 });
  // An anchor is no lantern: it takes a good deal to swing it.
  const pull = [0, -26, 0];
  if (flung > 0.01 && m.obj) {
    p.chain[0].getWorldPosition(_f).sub(m.obj.position);
    const k = (60 * flung) / max(0.1, Math.hypot(_f.x, _f.z));
    pull[0] = _f.x * k;
    pull[2] = _f.z * k;
  }
  // The wall it hangs beside is flat: the side of a very big ball. (The anchor is longer than a link, so it is kept that much further off the ground.)
  swingChain(B.chain, dt, { size, floor: m.y + 0.78 * size, pull, body: [p.shell, -80 * U, 24 * U, -20 * U, 97 * U] });
  swingChain(B.fetter, dt, { size, floor: m.y });
  p.kelp.forEach((g, i) => {
    const x = spring(B.weed[i], -p.shell.rotation.x - p.body.rotation.x + 0.07 * sin(t * 1.3 + i * 2) + flung * 0.5, 22, 3, dt);
    g.rotation.set(x, i === 1 ? -PI / 2 : i ? PI / 2 : 0, clamp(-p.shell.rotation.z - p.body.rotation.z, -0.56, 0.56), 'YXZ');
  });
}

/* ------------------------------------------------------------ struck down ------------------------------------------------------------ */

/** When the tower comes down on its foot, when it starts to go over, and when it strikes the ground: seconds after it is struck down. */
export const FELL = { sits: 0.5, goes: 1.15, lands: 2.15 };
/**
 * Its legs give and the tower drops where it stands; it sways there with the bell swinging, and goes over on its side with the
 * crab in its doorway, whose legs draw in; and the lights go out.
 */
export function fallWarden(m, dt, u, side, t = 0) {
  const { root, parts: p, walk: W } = m.model;
  const B = (m.warden ||= fresh());
  const k = soon(dt, 14);
  const live = 1 - ramp(0.9, 2.3, u);
  const drop = ramp(0.04, FELL.sits, u) ** 1.6;
  const w = clamp((u - FELL.goes) / (FELL.lands - FELL.goes), 0, 1);
  const over = u > FELL.lands ? 1 : w ** 2.6;
  const jolt = (at, much, rate) => (u > at ? exp(-(u - at) * 4) * sin((u - at) * rate) * much : 0);
  const sway = ramp(FELL.sits, 0.8, u) * (1 - ramp(FELL.goes, 1.5, u)) * -0.05;
  const roll = side * (1.5 * over + sway + jolt(FELL.sits, 0.05, 16) - abs(jolt(FELL.lands, 0.09, 13)));
  const b = p.body;
  root.position.set(0, 0, 0);
  root.rotation.set(0, 0, 0);
  // Down on its foot, and then over the edge of it.
  const high = lerp(B.high ?? S.body[1] * U, (3.6 + S.body[1] - S.tower[1]) * U, drop);
  const [ex, ey] = [-side * 17 * U, -high];
  b.rotation.set(b.rotation.x * (1 - k), b.rotation.y * (1 - k), roll);
  b.position.set(ex - (cos(roll) * ex - sin(roll) * ey), -(sin(roll) * ex + cos(roll) * ey), b.position.z + (S.body[2] * U - b.position.z) * k);
  p.shell.rotation.set(lerp(p.shell.rotation.x, S.lean * drop, soon(dt, 20)), 0, p.shell.rotation.z * (1 - k));
  p.chest.position.set(0, (S.chest[1] - S.body[1] + 3 * drop) * U, (S.chest[2] - S.body[2] - 3 * drop) * U);
  p.chest.scale.setScalar(1);
  ease(p.chest, 0.06 * drop, side * 0.1 * over, 0, k);
  ease(p.head, 0.24 * (1 - live), 0, 0, k);
  p.eyes.forEach((e, i) => ease(e, 0.3 * sin(u * 17 + i * 2) * live + 0.9 * (1 - live), e.side * 0.4 * (1 - live), -e.side * 0.4 * (1 - live), k));
  p.feelers.forEach((f, i) => ease(f, 0.3 * sin(u * 14 + i) * live + 0.24, f.side * (f.side === -side ? lerp(0.3, -0.5, over) : 0.3), 0, k));
  p.lips.forEach((l) => ease(l, -0.2, l.side * 0.3, 0, k));
  p.arms.forEach((A, i) => {
    const s = A.side;
    ease(A.arm, lerp(-0.5 * (1 - drop) * live, 0.12, drop) + 0.08 * sin(u * 19 + i * 3) * live, s * (lerp(0.5, -0.1, 1 - live) - (s === -side ? 0.36 * over : 0)), 0, k);
    ease(A.hand, 0.08 + 0.12 * (1 - live), s * -0.4 * (1 - live), 0, k);
    A.finger.rotation.x += (-(0.7 * live * (0.5 + 0.5 * sin(u * 8)) + 0.24 * (1 - live)) - A.finger.rotation.x) * k;
    A.arm.position.z += ((S.arm[i][2] - S.chest[2]) * U - A.arm.position.z) * k;
  });
  W.legs.forEach((L, i) => {
    const mine = i & 1 ? -1 : 1;
    const curl = ramp(1.5 + 0.05 * ((i * 5) % 6), 2.4 + 0.05 * ((i * 3) % 6), u);
    const runs = sin(u * 21 + i * PI + (i >> 1) * 0.8) * live * ramp(0.4, 0.8, u);
    ease(p.hips[i], 0, mine * (S.legs[i >> 1].out + runs * 0.16), 0, k);
    // Splayed out flat as the weight comes down on them, and then drawn in.
    ease(L.hip, lerp(-1.9, -1.5 - 0.08 * ((i * 3) % 4), curl) + runs * 0.16, 0, 0, k);
    ease(L.knee, lerp(1.06, 2.4 + 0.06 * ((i * 5) % 4), curl) - runs * 0.2, 0, 0, k);
    ease(L.foot, 0.6 * curl, 0, 0, k);
    p.toes[i].rotation.y += (0 - p.toes[i].rotation.y) * k;
    // Those that it goes over on are drawn in before the tower is on them.
    if (mine === -side) fold(m.model, i, ramp(FELL.goes - 0.2, FELL.lands - 0.55, u), ...UNDER);
  });
  // The tower stands or lies on the floor; its claws are laid on it, and hold it up only once it is over on them.
  const at = under(root, [...p.ends, ...p.foot]);
  b.position.y += at;
  if (over < 0.3) {
    p.arms.forEach((A, i) => holdUp(root, A.arm, p.fists[i], 0, 34 * U));
    W.legs.forEach((L, i) => holdUp(root, L.hip, p.nails[i], 0, 30 * U));
  }
  b.position.y += over * under(root, [...p.fists.flat(), ...p.arms.map((A) => [A.hand, 0, 0, 0, 5.6 * U]), [p.chest, 0, 0, 0, 8 * U]]);
  // Its bell: struck as the tower drops, and once more as it falls.
  spring(B.bell, 0, 15, 0.9, dt);
  if (u > FELL.sits && !B.knell) Object.assign(B, { knell: true, bell: { x: B.bell.x, v: 5 } });
  p.bell.rotation.set(clamp(B.bell.x, -1, 1) - p.shell.rotation.x, 0, clamp(-roll, -0.9, 0.9));
  p.clapper.rotation.set(clamp(-B.bell.v * 0.1, -0.4, 0.4), 0, clamp(-roll, -0.4, 0.4));
  const out = u > FELL.lands ? max(0.05, 0.4 - (u - FELL.lands) * 1.2) : max(0.3, 1 - 0.35 * ramp(0, 1.2, u)) * (sin(u * 41) > -0.4 ? 1 : 0.35);
  p.fire.color.setScalar(max(0.08, live * out));
  m.model.glow.color.setScalar(out);
  hangs(m, dt, t);
}
