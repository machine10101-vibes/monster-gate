import * as THREE from 'three';
import { toonMaterial } from '../engine/materials.js';
import { BELL } from '../data/bellwarden.js';
import { SCUTTLER, SCUTTLER_SHELLS, homeForm, scuttlerForm } from './shellscuttlerForm.js';
import { hangForm } from './formRig.js';
import { giveFeet, poseFoot } from './footfall.js';
import { blowTime, strokeOf, worldBlow } from './blow.js';
import { carriage, clamp, ease, glance, lerp, poseAt, ramp, soon, spring, under } from './beastMoves.js';
import { looseChain, swingChain } from './looseChain.js';
import { monsterDice, monsterJitter, ownPhase } from './monsterDice.js';
import { scatter } from './impactFx.js';
import { DUR, FX } from './shellscuttlerAI.js';

/**
 * The Shellscuttler: how its pieces (src/entities/shellscuttlerForm.js) hang together, and how it goes. It turns its side to
 * where it is going and scuttles there on the points of six nails, three and three, its eyes on the hunter all the while; and
 * it squares up to strike. It snaps: the crusher is drawn back, open, and slams shut. It claps: it rears with both claws
 * spread and brings them down together. Or it ducks into its shell, and comes out of it claws first. Struck, it flinches into
 * its shell. Left alone it hides and peeps out one eye at a time, wipes an eye, picks at the floor and eats, or hitches its
 * shell up on its back. Struck down it goes over with its shell, its legs draw in, and the light goes out.
 *
 * Which of the three shells it lives in goes by its name on World 1, so every hunter sees the same one on the same crab.
 */
const U = 0.05;
/** How much bigger than its model it is drawn. */
export const SHELLSCUTTLER_SCALE = 1.25;
const { sin, cos, max, min, PI, atan2, abs, floor, exp } = Math;
const _v = new THREE.Vector3();
const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const NEVER = { test: () => false };
const AT_IT = /wind|pinch|spit|attack|recover/;

/* ------------------------------------------------------------ how it hangs together ------------------------------------------------------------ */

const from = (a, b, side = 1) => a.map((v, i) => (v - b[i]) * (i ? 1 : side));

export function buildShellscuttler(kind = SCUTTLER_SHELLS[0]) {
  const fire = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  const mat = toonMaterial({ vertexColors: true, emissive: new THREE.Color(0x000000) });
  const { joint } = hangForm(scuttlerForm(), U, mat, fire);
  const S = SCUTTLER;
  const root = new THREE.Group();
  const body = joint(root, [0, S.body[1] + S.up, S.body[2]]);
  const home = joint(body, from(S.home, S.body));
  const chest = joint(body, from(S.chest, S.body), 'chest');
  const head = joint(chest, from(S.head, S.chest), 'head');
  const pairOf = (id) => [1, -1].map((side) => Object.assign(joint(head, from(S[id], S.head, side), `${id}${side > 0 ? 'L' : 'R'}`), { side }));
  const eyes = pairOf('eye');
  const feelers = pairOf('feeler');
  const lips = pairOf('lip');
  const arms = [0, 1].map((i) => {
    const s = i ? 'R' : 'L';
    const arm = joint(chest, from(S.arm[i], S.chest), `arm${s}`);
    const hand = joint(arm, from(S.elbow[i], S.arm[i]), `hand${s}`);
    const finger = joint(hand, from(S.finger[i], S.elbow[i]), `finger${s}`);
    arm.rotation.order = hand.rotation.order = 'YXZ';
    return { arm, hand, finger, side: i ? -1 : 1 };
  });
  const legs = S.legs.flatMap((l, i) => [1, -1].map((side) => {
    const s = side > 0 ? 'L' : 'R';
    // The hip turns to face the foot, the leg bends in the one plane beyond it, and the nail stands out along that.
    const coxa = joint(chest, from(l.hip, S.chest).map((v, k) => (k ? v : v * side)));
    coxa.rotation.y = side * l.out;
    const hip = joint(coxa, [0, 0, 0], `thigh${s}${i}`);
    const knee = joint(hip, [0, -l.upper, 0], `shin${s}${i}`);
    const foot = joint(knee, [0, -l.lower, 0]);
    const toe = joint(foot, [0, 0, 0], 'nail');
    return { coxa, hip, knee, foot, toe, set: l, side, rest: [side * (l.hip[0] + sin(l.out) * l.stand), l.hip[2] + cos(l.out) * l.stand] };
  }));
  const model = {
    root, body, mat, tris: scuttlerForm().tris,
    parts: {
      body, home, chest, head, eyes, feelers, lips, arms, fire, legs: legs.map((l) => l.hip), hips: legs.map((l) => l.coxa), toes: legs.map((l) => l.toe),
      strikers: arms.map((a) => ({ node: a.finger, kind: 'claw' })),
    },
  };
  // (give: its shell hangs low. Coming all the way down for a foot left behind in a lunge, it went into the floor.)
  giveFeet(model, {
    legs: legs.map((l) => ({ hip: l.hip, knee: l.knee, foot: l.foot, bend: 1, wide: 1.5, sole: S.sole * U, toe: 0.02, heel: 0.02 })),
    lift: 0.42, soft: 0.02, stride: 0.78, stay: [0.64, 0.54], heels: false, roll: 0, busy: AT_IT, air: NEVER, aside: true, round: 0.9, give: 0.4,
  });
  // Drawing its legs in or putting them out, whatever of it would be in the floor holds it off it.
  const tips = legs.flatMap((l) => [[l.toe, 0, -S.sole * U, 0.7 * U, 0], [l.toe, 0, -S.sole * U, 0, 0]]);
  const { settle } = model;
  model.settle = (m, dt) => {
    settle(m, dt);
    if (!m.dead && model.walk.legs[0].held > 0.001) body.position.y += under(root, [...model.parts.ends, ...tips]);
  };
  model.walk.legs.forEach((L, i) => {
    L.rest.set(legs[i].rest[0] * U, S.sole * U, legs[i].rest[1] * U);
    plant(model, i);
  });
  wearShell(model, kind);
  return model;
}

/** The furthest points of a piece, looked at from all round, in metres of the joint it hangs from: what it can lie on. */
function ends(geos) {
  const best = Array.from({ length: 42 }, (_, i) => {
    const y = 1 - ((i + 0.5) / 42) * 2;
    const r = Math.sqrt(1 - y * y);
    return { d: [cos(i * 2.39996) * r, y, sin(i * 2.39996) * r], far: -1e9, at: null };
  });
  for (const g of geos) {
    const p = g?.getAttribute('position');
    for (let i = 0; i < (p?.count || 0); i++) for (const b of best) {
      const far = p.getX(i) * b.d[0] + p.getY(i) * b.d[1] + p.getZ(i) * b.d[2];
      if (far > b.far) Object.assign(b, { far, at: i, g: p });
    }
  }
  return [...new Set(best.map((b) => b.at))].map((i) => [best[0].g.getX(i), best[0].g.getY(i), best[0].g.getZ(i)]);
}
const lies = {};
/** Moves it into another of the three. */
export function wearShell(model, kind) {
  const p = model.parts;
  if (p.shellKind === kind) return;
  p.home.clear();
  const form = homeForm(kind);
  const { joint } = hangForm(form, U, model.mat, p.fire);
  joint(p.home, [0, 0, 0], 'home');
  const { tie, links, long } = SCUTTLER.homes[kind];
  p.trail = [];
  for (let i = 0; i < links; i++) p.trail.push(joint(i ? p.trail[i - 1] : p.home, i ? [0, -long, 0] : tie, `trail${i}`));
  lies[kind] ||= ends([form.geos.home.solid]);
  p.shellKind = kind;
  p.ends = lies[kind].map((at) => [p.home, ...at, 0]);
  // How far under its body the shell reaches.
  p.sits = min(...lies[kind].map((at) => at[1])) + (SCUTTLER.home[1] - SCUTTLER.body[1]) * U;
  model.tris = scuttlerForm().tris + form.tris;
}
/** The shell it lives in: by the number at the end of its name on World 1, or by the name itself; with no name, by where it was posted. */
export function shellOf(m) {
  if (m.serverId == null) return SCUTTLER_SHELLS[abs(floor(m.home?.x || 0) + floor(m.home?.z || 0) * 2) % 3];
  const n = /(\d+)$/.exec(String(m.serverId));
  return SCUTTLER_SHELLS[n ? Number(n[1]) % 3 : floor(monsterDice(m, 'shell', 0)() * 3)];
}

/** The turning of all that `g` hangs from, up to the root. */
function turned(g, out) {
  out.identity();
  for (let j = g; j.parent; j = j.parent) out.premultiply(j.quaternion);
  return out;
}
/** Puts a nail (x, y, z) metres from where it rests: the hip turned to face it, and the nail upright. */
function plant(model, i, x = 0, y = 0, z = 0, to = null) {
  const L = model.walk.legs[i];
  const hip = model.parts.hips[i];
  _m.identity();
  for (let j = hip.parent; j && j !== model.root; j = j.parent) {
    j.updateMatrix();
    _m.premultiply(j.matrix);
  }
  const [fx, fz] = to || [L.rest.x + x, L.rest.z + z];
  _v.set(fx, L.rest.y + y, fz).applyMatrix4(_m.invert()).sub(hip.position);
  hip.rotation.y = atan2(_v.x, _v.z);
  poseFoot(model, i, x, y, z);
  L.foot.quaternion.copy(turned(L.knee, _q).invert());
  model.parts.toes[i].rotation.set(0, hip.rotation.y, 0);
}
/** A leg folded up against the shell, `k` 0 to 1 of the way there from how it is. */
function fold(model, i, k) {
  const L = model.walk.legs[i];
  const hip = model.parts.hips[i];
  const side = i & 1 ? -1 : 1;
  hip.rotation.y = lerp(hip.rotation.y, side * [0.5, 0.95, 1.5][i >> 1], k);
  const r = (g, x) => g.rotation.set(lerp(g.rotation.x, x, k), lerp(g.rotation.y, 0, k), lerp(g.rotation.z, 0, k));
  r(L.hip, -1.75);
  r(L.knee, 2.95);
  r(L.foot, 0.5);
}

/* ------------------------------------------------------------ its blows ------------------------------------------------------------ */

/* What it does with its body in a blow, in the blow's own time: low, fwd (metres), pitch (nose down), yaw, roll; hide (0 to 1, into its shell);
   up and out (both claws), and with L or R before them the crusher's own and the cutter's; reach (the arms thrust forward), gape (how far its
   claws are open: LG and RG), eyes (laid back), quiver, worry. */
const SNAP = [
  [-0.55, {}],
  [-0.3, { low: 0.4, fwd: -0.12, yaw: 0.34, pitch: 0.04, Lup: 0.24, Lout: 0.66, LG: 0.8, Rup: 0.1, Rout: 0.2, eyes: 0.2 }, 'out'],
  [-0.12, { low: 0.46, fwd: -0.18, yaw: 0.44, pitch: 0.05, Lup: 0.28, Lout: 0.8, LG: 0.98, Rup: 0.1, Rout: 0.2, eyes: 0.3, quiver: 1 }],
  [0, { low: 0.1, fwd: 0.34, yaw: -0.2, pitch: 0.02, Lup: 0.12, Lout: -0.2, reach: 0.3, LG: 0, Rout: 0.3, eyes: 0.5 }, 'in'],
  [0.16, { low: 0.12, fwd: 0.34, yaw: -0.26, pitch: 0, Lup: 0.16, Lout: -0.26, reach: 0.3, LG: -0.04, Rout: 0.3, worry: 1, eyes: 0.4 }],
  [0.42, { low: 0.16, fwd: 0.16, yaw: -0.14, Lup: 0.2, Lout: -0.1, LG: 0, worry: 0.6, eyes: 0.2 }],
  [0.7, { low: 0.04, LG: 0.3 }, 'out'],
  [0.95, {}],
];
const CLAP = [
  [-0.55, {}],
  [-0.28, { low: -0.3, fwd: -0.1, pitch: -0.28, up: 1.15, out: 0.62, LG: 0.7, RG: 0.7 }, 'out'],
  [-0.1, { low: -0.34, fwd: -0.14, pitch: -0.36, up: 1.36, out: 0.74, LG: 0.9, RG: 0.9, quiver: 1 }],
  [0, { low: 0.4, fwd: 0.26, pitch: 0.12, up: -0.08, out: -0.26, reach: 0.2, LG: 0.2, RG: 0.2, eyes: 0.5 }, 'in'],
  [0.14, { low: 0.46, fwd: 0.24, pitch: 0.12, up: -0.06, out: -0.3, reach: 0.2, eyes: 0.6 }, 'out'],
  [0.42, { low: 0.3, fwd: 0.12, pitch: 0.05, up: 0.06, out: -0.1, eyes: 0.2 }],
  [0.7, { low: 0.04 }, 'out'],
  [0.95, {}],
];
const POP = [
  [-0.55, {}],
  [-0.36, { hide: 1, eyes: 1 }, 'out'],
  [-0.14, { hide: 1, eyes: 1, quiver: 1.6 }],
  [0, { low: 0.06, fwd: 0.44, pitch: -0.05, up: 0.1, out: -0.12, reach: 0.44, LG: 0.75, RG: 0.75, eyes: 0.4 }, 'in'],
  [0.09, { low: 0.1, fwd: 0.44, pitch: 0, up: 0.05, out: -0.2, reach: 0.4, LG: -0.04, RG: -0.04, eyes: 0.3 }, 'out'],
  [0.4, { low: 0.12, fwd: 0.18, out: -0.1, worry: 0.5 }],
  [0.7, {}, 'out'],
  [0.95, {}],
];
/** On the landing tour it spits as well: it swells, and heaves the brine out from the bottom of its shell. */
const SPIT = [
  [-0.55, {}],
  [-0.3, { low: -0.1, fwd: -0.16, pitch: -0.2, hide: 0.3, up: 0.3, out: 0.7, gulp: 0.7, eyes: 0.2 }, 'out'],
  [-0.1, { low: -0.16, fwd: -0.24, pitch: -0.3, hide: 0.4, up: 0.36, out: 0.85, gulp: 1, quiver: 1, eyes: 0.3 }],
  [0, { low: 0.2, fwd: 0.26, pitch: 0.12, up: 0, out: 0.9, gulp: -0.6, eyes: 0.9 }, 'in'],
  [0.2, { low: 0.2, fwd: 0.2, pitch: 0.1, out: 0.7, gulp: -0.3, eyes: 0.6 }],
  [0.6, {}, 'out'],
];
const WAYS = [SNAP, CLAP, POP];

/** Which blow this is and how far into it: { way, s, wind } or null. */
export function blowOf(m) {
  if (worldBlow(m)) return { way: WAYS[strokeOf(m, 3)], s: blowTime(m), wind: m.blow.wind };
  // On the landing tour it runs its own times (src/entities/shellscuttlerAI.js): its claw lands a third of the way into the snap.
  const { pinchwind, pinch, spitwind, spit } = DUR;
  const land = pinch * 0.3;
  if (m.state === 'pinchwind') m.spits = false;
  if (m.state === 'spitwind') m.spits = true;
  const [way, s] = m.state === 'pinchwind' ? [WAYS[strokeOf(m, 3)], m.t - pinchwind - land] : m.state === 'pinch' ? [WAYS[strokeOf(m, 3)], m.t - land] : m.state === 'spitwind' ? [SPIT, m.t - spitwind] : m.state === 'spit' ? [SPIT, m.t] : m.state === 'recover' ? (m.spits ? [SPIT, spit + m.t] : [WAYS[strokeOf(m, 3)], pinch - land + m.t]) : [null, 0];
  return way && { way, s, wind: way === SPIT ? spitwind : pinchwind + land };
}

/** What it does with itself when there is nobody about: so far of the time between one thought and the next. */
const HABITS = [['hides', 0.24, 0.82], ['wipes', 0.44, 0.56], ['feeds', 0.74, 0.8], ['hitches', 0.9, 0.34]];
/** Hiding, it goes in all at once, puts its eyes out to look, thinks better of it, and comes out. */
const HIDE = [[0, 0], [0.06, 1], [0.34, 1], [0.42, 0.62], [0.56, 0.62], [0.6, 1], [0.7, 1], [0.82, 0]];
const along = (rows, u) => {
  let i = 1;
  while (i < rows.length - 1 && u > rows[i][0]) i++;
  return lerp(rows[i - 1][1], rows[i][1], ramp(rows[i - 1][0], rows[i][0], u));
};
const fresh = () => ({ calm: 1, does: 0, P: {}, hide: 0, spun: 0, duck: 0, eye: [0, 1].map(() => ({ x: 0, y: 0, down: 0 })), whip: [0, 1, 2, 3].map(() => ({ x: 0, v: 0 })), rock: { x: 0, v: 0 }, tip: { x: 0, v: 0 } });

/* ------------------------------------------------------------ its pose this frame ------------------------------------------------------------ */

export function poseScuttler(m, dt, { t, hk = 0, look = 0 }) {
  const { parts: p, walk: W } = m.model;
  const B = (m.crab ||= fresh());
  if (m.shellFor !== (m.serverId ?? null)) {
    m.shellFor = m.serverId ?? null;
    wearShell(m.model, shellOf(m));
  }
  const C = carriage(m, dt, { t, look, breaths: 1.6, every: 3.4 });
  const { pace, run, a } = C;
  const calm = /^(idle|wander)$/.test(m.state || 'idle');
  const hit = blowOf(m);
  const P = hit ? poseAt(hit.way, hit.s, hit.wind, B.P) : B.P;
  if (!hit) for (const k in P) P[k] = 0;
  // One first seen in the middle of a blow has not gathered itself for it: it comes into it by degrees.
  if (hit && (B.s == null || hit.s < B.s - 0.2)) Object.assign(B, { whole: hit.s < -0.3, seen: 0 });
  if (hit && !B.whole) {
    B.seen += dt;
    for (const k in P) P[k] *= ramp(0, 0.4, B.seen);
  }
  B.s = hit ? hit.s : null;
  const v = (k) => P[k] || 0;

  /* Its habits. */
  const G = glance(m, t + 30, 9);
  let habit = 0;
  if (calm) {
    const way = HABITS.find(([, upTo]) => G.what < upTo) || null;
    if (way && way[0] !== B.habit && B.does < 0.05) B.habit = way[0];
    if (way && way[0] === B.habit) habit = ramp(0.02, 0.08, G.into) * (1 - ramp(way[2], way[2] + 0.08, G.into)) * ramp(0.7, 1, C.still);
  }
  B.does += (habit - B.does) * soon(dt, 7);
  const own = (name) => (B.habit === name && !hit ? B.does : 0);
  const [hides, wipes, feeds, hitches] = ['hides', 'wipes', 'feeds', 'hitches'].map(own);
  B.calm += ((calm ? 1 : 0) - B.calm) * soon(dt, 5);

  /* Its side to where it is going; which side, World 1's count of what it does decides. */
  const side = monsterDice(m, 'side')() < 0.5 ? 1 : -1;
  const fast = m.model.walk.speed > 0.3 && !hit;
  if (fast && !B.fast) B.side = side;
  B.fast = fast;
  const aside = fast ? (B.side || side) * 1.12 * ramp(0.15, 0.7, pace) : 0;
  B.spun += (aside - B.spun) * soon(dt, hit ? 16 : 5);

  /* In or out of its shell. */
  B.duck = max(hk * 0.9, B.duck - dt * 1.6);
  const into = clamp(max(v('hide'), along(HIDE, G.into) * hides, hit ? 0 : ramp(0.05, 0.75, B.duck) * 0.75), 0, 1);
  B.hide += (into - B.hide) * soon(dt, hit ? 40 : into > B.hide ? 20 : 7);
  const hide = B.hide;
  const tucked = ramp(0.3, 0.75, hide);

  const jit = monsterJitter(m, 'crab', 30);
  const quiver = v('quiver') * (jit() - 0.5) * 0.05;
  const worry = v('worry') * sin(t * 24);
  const hitch = hitches * max(0, sin(t * 3.4));
  const low = v('low') + 0.1 * run + hk * 0.2 + feeds * 0.14 - hitch * 0.14;
  const pitch = v('pitch') + C.pitch * 0.4 + feeds * 0.08 - hitch * 0.1 - hk * 0.06;
  const quick = soon(dt, hit ? 46 : 13);
  const S = SCUTTLER;

  /* The body between its legs; with the legs drawn in, the shell stands on the floor. */
  const b = p.body;
  const stands = (S.body[1] + S.up) * U + C.rise * 0.7 + C.breath * 0.006 - low * 3 * U;
  const sits = 0.01 - p.sits;
  // It comes down once its legs are folded, and is up again before they are out.
  B.high = lerp(B.high ?? stands, lerp(stands, sits, ramp(0.5, 1, tucked)), soon(dt, hit ? 46 : 34));
  b.position.y = B.high;
  b.position.x += (quiver * 0.6 - C.roll * 0.4 - b.position.x) * soon(dt, 20);
  b.position.z += (S.body[2] * U + v('fwd') + feeds * 0.02 * sin(t * 4.4) - b.position.z) * soon(dt, hit ? 44 : 12);
  ease(b, pitch * (1 - tucked), v('yaw') + C.yaw0, (C.roll * 0.9 + v('roll')) * (1 - tucked) + quiver * 0.8, soon(dt, hit ? 42 : 16));
  const ch = p.chest;
  const slide = hide * 7.6;
  ch.position.set(0, (S.chest[1] - S.body[1] + hide * 2.2) * U, (S.chest[2] - S.body[2] - slide) * U + (v('hide') > 0.5 ? quiver * 0.4 : 0));
  ease(ch, -0.06 * hide + C.breath * 0.012, worry * 0.03, 0, quick);
  ch.scale.setScalar(1 + C.breath * 0.008);

  /* The shell rides on its back, and is a beat behind it. */
  const rock = spring(B.rock, clamp((m.yawRate || 0) * 0.05 + C.roll * 0.8 + hk * 0.16 * (m.flashDir?.x > 0 ? 1 : -1), -0.3, 0.3), 90, 8, dt);
  // (Its back edge is close to the ground: it rocks forward further than back.)
  const tip = max(-0.06, spring(B.tip, -v('fwd') * 0.2 - pitch * 0.25 - hitch * 0.2 - C.rise * 1.4 + hk * 0.08, 110, 9, dt));
  p.home.rotation.set(tip * (1 - tucked), 0, rock * (1 - tucked * 0.6) + hitches * 0.07 * sin(t * 21) * ramp(0.5, 0.9, sin(t * 3.4)) + quiver);
  p.home.position.y = (S.home[1] - S.body[1] + 0.6 * hitch) * U;

  /* Its eyes, each on its own business; both on the hunter when there is one. */
  const blink = (i) => { const f = (t * 0.29 + i * 0.41 + ownPhase(m)) % 1; return f < 0.05 ? sin((f / 0.05) * PI) : 0; };
  p.eyes.forEach((e, i) => {
    const E = B.eye[i];
    const g = glance(m, t + i * 23.7, 1.5 + i * 0.7);
    const peep = hides * (hide < 0.9 ? 1 : 0);
    const ahead = clamp(look, -1, 1) * 0.7 - B.spun * 0.8;
    const y = calm ? g.yaw * 0.8 : ahead;
    const wiped = wipes && e.side < 0 ? wipes : 0;
    const down = max(v('eyes') * 0.9, ramp(0.62, 1, hide) * 1.3, hk * 1.1, blink(i) * 0.7 * (1 - wiped)) - peep * 0.3;
    E.x += ((calm ? g.high * 0.16 : 0.1) + down + wiped * (0.62 + 0.1 * sin(t * 9)) - E.x) * soon(dt, down > E.down ? 30 : 9);
    E.y += (y * (1 - wiped) - E.y) * soon(dt, calm ? 9 : 14);
    E.down = down;
    e.rotation.set(E.x + C.rise * 2, E.y, -e.side * (0.05 + 0.06 * sin(t * 1.1 + i * 2)) - wiped * 0.12, 'YXZ');
  });
  ease(p.head, C.nod * 0.5 + feeds * 0.12 + v('gulp') * -0.3 + hide * 0.12, C.yaw * 0.12, 0, quick);
  // Its lips never stop: slowly as it thinks, busily as it eats.
  const chew = 3 + feeds * 9 + (calm ? 0 : 4);
  B.chew = (B.chew || 0) + dt * chew;
  p.lips.forEach((l, i) => {
    const c = sin(B.chew + i * PI);
    l.rotation.set(-0.16 + c * 0.16 - abs(v('gulp')) * 0.5, l.side * (0.12 + c * 0.12 + max(0, v('gulp')) * 0.6 + max(0, -v('gulp')) * 0.9), 0);
  });
  p.feelers.forEach((f, i) => {
    const lash = sin(t * (1.5 + 2 * pace) + i * 2.1 + ownPhase(m)) * 0.16 + sin(t * 3.7 + i) * 0.04;
    const x = spring(B.whip[i], lash - v('fwd') * 0.4 + ramp(0.4, 1, hide) * 0.5 - C.rise * 3, 70, 7, dt);
    const y = spring(B.whip[i + 2], f.side * (0.1 + 0.14 * sin(t * 1.1 + i * 1.7) - ramp(0.4, 1, hide) * 0.5) - B.spun * 0.4 - (m.yawRate || 0) * 0.05, 60, 7, dt);
    f.rotation.set(x, y, 0);
  });

  /* The claws: held before it like fists, the crusher across the door when it is in. */
  const tick = (i) => max(0, sin(t * 2.1 + i * 2.4 + ownPhase(m))) ** 14;
  const pick = t * 4.4;
  const lifts = 0.5 - 0.5 * cos(pick);
  p.arms.forEach((A, i) => {
    const s = A.side;
    const n = i ? 'R' : 'L';
    let up = 0.16 + v('up') + v(`${n}up`) + 0.05 * sin(t * 1.5 + i * 1.9) + (1 - B.calm) * 0.12 * (hit ? 0 : 1) + pace * 0.1 * sin(a + i * PI) + hk * 0.3;
    let out = v('out') + v(`${n}out`) + 0.04 * sin(t * 1.1 + i) + run * 0.08;
    let gape = hit ? v(`${n}G`) : 0.12 + 0.34 * tick(i) + (1 - B.calm) * 0.2 - hk * 0.1;
    let [bx, by, bz] = [0, 0, 0];
    if (i && wipes > 0.01) {
      // It bends the eye down and draws the shears over it.
      up += wipes * (1.05 + 0.08 * sin(t * 9));
      by += wipes * 0.72;
      bx -= wipes * (0.5 + 0.14 * sin(t * 9));
      gape = lerp(gape, 0.24 + 0.1 * sin(t * 9), wipes);
    } else if (i && feeds > 0.01) {
      // To the floor for a crumb, and up to its mouth with it.
      up += feeds * lerp(-0.08, 0.36, lifts);
      by += feeds * lerp(0.1, 1.15, lifts);
      bx += feeds * lerp(0.2, 0.1, lifts);
      gape = lerp(gape, 0.4 * ramp(0.35, 0.05, lifts), feeds);
    }
    const x = -up * 0.8;
    const y = s * out * 0.7;
    const door = tucked;
    ease(A.arm, lerp(x, i ? -0.06 : -0.05, door), lerp(y, i ? 0.4 : -0.5, door), 0, quick);
    ease(A.hand, lerp(-up * 0.35 + bx, i ? -0.1 : -0.12, door), lerp(s * out * 0.4 + by, i ? 0.75 : -0.62, door), bz + worry * 0.07 * (i ? 0 : 1), quick);
    A.arm.position.z = (S.arm[i][2] - S.chest[2] + v('reach') * 9 * (i ? 1 : 1)) * U;
    A.finger.rotation.x += (-max(-0.05, lerp(gape, 0.04, door)) - A.finger.rotation.x) * soon(dt, hit ? 60 : 16);
  });

  /* Its legs. */
  const o = m.obj;
  const k = o ? o.scale.y || 1 : 1;
  const face = o ? o.rotation.y + B.spun : 0;
  W.legs.forEach((L, i) => {
    let to = null;
    if (L.set && o) {
      const [dx, dz] = [(L.x - o.position.x) / k, (L.z - o.position.z) / k];
      to = [dx * cos(face) - dz * sin(face), dx * sin(face) + dz * cos(face)];
    }
    L.held = tucked;
    plant(m.model, i, 0, 0, 0, to);
    if (tucked > 0.001) fold(m.model, i, tucked);
  });

  /* The light it lives by, and what trails from its shell. */
  const warm = 0.88 + 0.12 * sin(t * 1.9 + ownPhase(m)) + 0.06 * sin(t * 7.3);
  p.fire.color.setScalar(warm + (hit ? 0.35 * ramp(-0.5, -0.1, hit.s) * (1 - ramp(0.1, 0.5, hit.s)) : 0) + hides * 0.12);
  trails(m, dt);
  steps(m, hit, hide);
  return { spin: B.spun };
}

function trails(m, dt) {
  const { parts: p } = m.model;
  const B = m.crab;
  if (B.hung !== p.trail) Object.assign(B, { hung: p.trail, trail: looseChain(p.trail, SCUTTLER.homes[p.shellKind].long * U, { drag: 3.2, thick: p.shellKind === 'jar' ? 0.11 : 0.045 }) });
  const [, ty, tz] = [0, 5 * U, -7 * U];
  swingChain(B.trail, dt, { size: m.obj?.scale.x || 1, floor: m.y, body: [p.home, 0, ty * 0.4, tz, 6.4 * U] });
}

/** Spray, as its claws land and as its shell comes down. */
function steps(m, hit, hide) {
  const B = m.crab;
  const g = m.game;
  const landed = hit && hit.s >= 0 && hit.s < 0.2;
  try {
    if (landed && !B.landed) {
      const at = m.model.parts.arms[0].finger.getWorldPosition(_v);
      scatter(g, at.x, max(m.y + 0.1, at.y), at.z, [BELL.foam, BELL.brine, BELL.boneHi], hit.way === CLAP ? 12 : 7, 2.6, 0.07, 0.4, 7, 1.4);
    }
    if (hide > 0.8 && !B.sat) g?.fx?.dust?.(m.x, m.y, m.z, 4, 0.9, BELL.foam);
  } catch { /* node tests stub fx */ }
  B.landed = landed;
  B.sat = hide > 0.8;
}

/* ------------------------------------------------------------ struck down ------------------------------------------------------------ */

/** It goes over on its side with its shell, its legs run on nothing and draw in, and its light goes out. */
export function fallScuttler(m, dt, u, side) {
  const { root, parts: p, walk: W } = m.model;
  const B = (m.crab ||= fresh());
  const k = soon(dt, 16);
  const over = ramp(0.02, 0.4, u);
  const live = 1 - ramp(0.5, 1.05, u);
  const rock = u > 0.38 ? exp(-(u - 0.38) * 4.4) * sin((u - 0.38) * 14) * 0.26 : 0;
  const b = p.body;
  b.rotation.set(lerp(b.rotation.x, -0.24 * over, k), lerp(b.rotation.y, 0, k), side * (2.05 * over + rock));
  b.position.x += (0 - b.position.x) * k;
  b.position.z += (0 - b.position.z) * k;
  B.hide += (0.28 * (1 - live) - B.hide) * k;
  p.chest.position.set(0, (SCUTTLER.chest[1] - SCUTTLER.body[1]) * U, (SCUTTLER.chest[2] - SCUTTLER.body[2] - B.hide * 7.6) * U);
  ease(p.chest, 0, 0, 0, k);
  ease(p.home, 0, 0, 0, k);
  ease(p.head, 0.2 * (1 - live), 0, 0, k);
  // The eyes swing down on their stalks, the feelers lie back.
  p.eyes.forEach((e, i) => ease(e, 0.3 * sin(u * 19 + i * 2) * live + 0.9 * (1 - live), e.side * 0.5 * (1 - live), -e.side * 0.4 * (1 - live), k));
  p.feelers.forEach((f, i) => ease(f, 0.3 * sin(u * 16 + i) * live + 0.2, f.side * 0.3, 0, k));
  p.lips.forEach((l) => ease(l, -0.2, l.side * 0.3, 0, k));
  p.arms.forEach((A, i) => {
    const s = A.side;
    ease(A.arm, lerp(-0.7 * over, 0.16, 1 - live) + 0.1 * sin(u * 22 + i * 3) * live, s * lerp(0.5, -0.16, 1 - live), 0, k);
    ease(A.hand, 0.24 * (1 - live), s * -0.5 * (1 - live), 0, k);
    A.finger.rotation.x += (-(0.8 * live * over + 0.3 * (1 - live)) - A.finger.rotation.x) * k;
    A.arm.position.z += ((SCUTTLER.arm[i][2] - SCUTTLER.chest[2]) * U - A.arm.position.z) * k;
  });
  p.fire.color.setScalar(max(0.1, live * (0.8 + 0.4 * (sin(u * 47) > 0 ? 1 : 0.2)) + 0.1));
  W.legs.forEach((L, i) => {
    const mine = i & 1 ? -1 : 1;
    const curl = ramp(0.4 + 0.05 * ((i * 5) % 6), 0.95 + 0.05 * ((i * 3) % 6), u);
    const running = sin(u * 27 + i * PI + (i >> 1) * 0.8) * live;
    ease(p.hips[i], 0, mine * (SCUTTLER.legs[i >> 1].out + running * 0.24), 0, k);
    ease(L.hip, lerp(-1.7, -1.25 - 0.08 * ((i * 3) % 4), curl) + running * 0.26, 0, 0, k);
    ease(L.knee, lerp(1.1, 2.5 + 0.06 * ((i * 5) % 4), curl) - running * 0.3, 0, 0, k);
    ease(L.foot, 0.7 * curl, 0, 0, k);
    p.toes[i].rotation.y += (0 - p.toes[i].rotation.y) * k;
  });
  root.position.set(0, 0, 0);
  root.rotation.set(0, 0, 0);
  b.position.y = 0;
  const lying = under(root, [...p.ends, ...W.legs.flatMap((L) => [[L.knee, 0, 0, 0, 1.3 * U], [L.foot, 0, 0, 0, 1 * U]]), [p.arms[0].hand, 0.5 * U, 0, 4 * U, 3.8 * U], [p.arms[1].hand, 0, 0, 3.6 * U, 2.6 * U]]);
  const high = (SCUTTLER.body[1] + SCUTTLER.up) * U;
  b.position.y = lerp(high, max(lying, high * (1 - over)), over) + 0.36 * sin(over * PI);
  trails(m, dt);
}

/* ------------------------------ what World 1 and the landing tour call (src/entities/belfryAI.js) ------------------------------ */
export function animate(m, dt, { t, hk, lookSm }) {
  const { spin } = poseScuttler(m, dt, { t, hk, look: lookSm });
  if (/wind$/.test(m.state || '')) {
    const pulse = 0.05 + sin(t * 30) * 0.025;
    m.model.mat.emissive.setRGB(pulse, pulse * 0.5, pulse * 0.3);
  }
  return { rootY: 0, level: true, spin };
}

export function dead(m, dt, { u, side, bs, dissolve }) {
  const o = m.obj;
  m.gob = null;
  o.rotation.set(0, m.yaw + (m.crab?.spun || 0), 0);
  o.position.set(m.x, m.y, m.z);
  fallScuttler(m, dt, u, side);
  if (u > 0.38 && !m.crab.fell) {
    m.crab.fell = true;
    m.game?.fx?.dust?.(m.x, m.y, m.z, 6, 1.2, BELL.foam);
  }
  const k = dissolve(0.95, 0.5, FX.death, 4);
  o.scale.setScalar(bs * (1 - min(1, k * k)));
}
