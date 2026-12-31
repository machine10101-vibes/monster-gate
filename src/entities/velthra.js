import * as THREE from 'three';
import { toonMaterial } from '../engine/materials.js';
import { VEL, VELTHRA_RAGE, VELTHRA_SKILLS } from '../data/velthra.js';
import { VELTHRA, velthraForm } from './velthraForm.js';
import { hangForm } from './formRig.js';
import { giveFeet } from './footfall.js';
import { crabLegs, ends, plant, stoodAt } from './crabLegs.js';
import { blowTime, worldBlow } from './blow.js';
import { carriage, clamp, ease, glance, lerp, poseAt, ramp, soon, spring, under } from './beastMoves.js';
import { monsterJitter, ownPhase } from './monsterDice.js';
import { scatter, shock } from './impactFx.js';
import { FX, clearLeap, cut, drifts, landFx, raging } from './velthraAI.js';

/**
 * Velthra, the Briar Queen: how her pieces (src/entities/velthraForm.js) hang together, and how she goes. She stalks on four
 * roots that take hold where they are set down, rocking as a mantis does, with her face held still on whoever she is after and
 * her scythes folded before her. Her blows: both scythes cut across in turn, three times and five when she is angry (flurry);
 * she draws herself back and drives the right one home at the full stretch of her body (impale); she raises both over her
 * crown and plunges them into the ground, and holds it while the briars run (thorns); she throws back her head, and bows, and
 * her wings beat what falls from her crown at the hunter (pollen); she crouches, and one beat of her wings carries her up and
 * over (leap); she shuts herself up like a bud, and flowers all at once (bloom); and with her wings spread, so that there are
 * two great eyes behind her own, she crosses her scythes over the hunter (Crossing Scythes). Below half her health every rose
 * on her opens, red as blood. Left alone she cleans a scythe in her jaws, sways as a branch does, opens her wings and looks
 * whether anyone has seen, bends round to her brood, or puts her face to the ground. Struck down, she opens them once more; her
 * forelegs go, and she comes down over them and folds up as a dead insect does, and the seeds in her go dark.
 */
const U = 0.05;
/** How much bigger than her model she is drawn. */
export const VELTHRA_SCALE = 2;
const S = VELTHRA;
const { sin, cos, max, min, PI, abs, exp } = Math;
const NEVER = { test: () => false };
const AT_IT = /wind|attack|flurry|impale|thorns|pollen|leap|bloom|crossscythe|recover/;
const UP = new THREE.Vector3(0, 1, 0);
/** What her roses are dyed with, before she is angry. */
const CRIMSON = [0.44, 0.085, 0.125];
const from = (a, b, side = 1) => a.map((v, i) => (v - b[i]) * (i ? 1 : side));
const metres = (a) => a.map((v) => v * U);

/* ------------------------------------------------------------ how she hangs together ------------------------------------------------------------ */

const weigh = (root) => { let n = 0; root.traverse((o) => { if (o.isMesh) n += o.geometry.index.count / 3; }); return n; };
let lies = null;
export function buildVelthra() {
  // The light of the seeds is one thing, that of her eyes (and those on her wings) another.
  const fire = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  const eyes = fire.clone();
  const mat = toonMaterial({ vertexColors: true, emissive: new THREE.Color(0x000000) });
  const roses = toonMaterial({ vertexColors: true, emissive: new THREE.Color(0x000000) });
  const form = velthraForm();
  const { joint } = hangForm(form, U, mat, fire);
  const { joint: red } = hangForm(form, U, roses, fire);
  const { joint: seen } = hangForm(form, U, mat, eyes);
  const root = new THREE.Group();
  const body = joint(root, S.body, 'body');
  const tail = [];
  S.tail.forEach((at, i) => tail.push(joint(i ? tail[i - 1] : body, from(at, i ? S.tail[i - 1] : S.body), i < 3 ? `pod${i}` : 'train')));
  const chest = joint(body, from(S.chest, S.body), 'chest');
  const head = seen(chest, from(S.head, S.chest), 'head');
  const crown = red(head, from(S.crown, S.head), 'crown');
  const pairOf = (id) => [1, -1].map((side) => Object.assign(joint(head, from(S[id], S.head, side), `${id}${side > 0 ? 'L' : 'R'}`), { side }));
  const [jaws, feelers] = ['jaw', 'feeler'].map(pairOf);
  const arms = [1, -1].map((side) => {
    const s = side > 0 ? 'L' : 'R';
    const a = joint(chest, from(S.arm, S.chest, side), `coxa${s}`);
    const b = joint(a, from(S.elbow, S.arm, side), `femur${s}`);
    const c = joint(b, from(S.wrist, S.elbow, side), `scythe${s}`);
    a.rotation.order = 'YXZ';
    return { a, b, c, side };
  });
  const wings = [1, -1].map((side) => {
    const s = side > 0 ? 'L' : 'R';
    return { g: joint(body, from(S.wing, S.body, side), `fore${s}`), fan: seen(body, from(S.hind, S.body, side), `hind${s}`), side };
  });
  const blooms = S.blooms.map(([on, at, way, size], i) => {
    const [hold, base] = { chest: [chest, S.chest], body: [body, S.body], train: [tail[3], S.tail[3]] }[on];
    const stem = joint(hold, from(at, base));
    stem.quaternion.setFromUnitVectors(UP, new THREE.Vector3(...way).normalize());
    return Object.assign(red(stem, [0, 0, 0], 'bloom'), { size, own: ((i * 5) % 6) / 6 });
  });
  const legs = crabLegs(joint, { body, chest }, S, 'foot');
  const model = {
    root, body, mat, tris: weigh(root),
    parts: {
      body, chest, head, crown, jaws, feelers, arms, wings, blooms, tail, fire, eyes, roses, legs: legs.map((l) => l.hip), hips: legs.map((l) => l.coxa), toes: legs.map((l) => l.toe),
      strikers: arms.map((A) => ({ node: A.c, kind: 'claw' })),
    },
  };
  const p = model.parts;
  // What of her can touch the ground: the roots she trails, the points and the backs of her scythes, and all that she can lie on.
  lies ||= Object.fromEntries(['body', 'pod0', 'pod1', 'pod2', 'train', 'chest', 'head'].map((id) => [id, ends([form.geos[id].solid])]));
  p.trails = lies.train.map((at) => [tail[3], ...at, 0]);
  p.points = arms.map((A) => [[A.c, ...metres(S.point), 0.3 * U], [A.c, 0, -15 * U, 5 * U, 3 * U], [A.c, 0, 0, 0, 2.5 * U], [A.b, 0, 0, 0, 2.8 * U]]);
  p.ends = [[body, 'body'], [tail[0], 'pod0'], [tail[1], 'pod1'], [tail[2], 'pod2'], [chest, 'chest'], [head, 'head']].flatMap(([g, id]) => lies[id].map((at) => [g, ...at, 0]));
  giveFeet(model, {
    legs: legs.map((l) => ({ hip: l.hip, knee: l.knee, foot: l.foot, swivel: l.coxa, bend: 1, wide: 0.6, sole: S.sole * U, toe: 0.1, heel: 0.1 })),
    lift: 0.3, soft: 0.02, stride: 0.8, heels: false, roll: 0, busy: AT_IT, air: NEVER, round: 0.5, tread,
  });
  model.walk.legs.forEach((L, i) => {
    L.rest.set(legs[i].rest[0] * U, S.sole * U, legs[i].rest[1] * U);
    plant(model, i);
  });
  spreadWings(model, 0, 0);
  openRoses(model, 0);
  roses.color.setRGB(...CRIMSON);
  return model;
}
/** Turns a limb up from its own root until none of `balls` on it, `far` metres out, is under the floor. */
function holdUp(root, limb, balls, floor, far, way = -1) {
  for (let i = 0; i < 3; i++) {
    const d = under(root, balls, floor);
    if (d < 0.002) return;
    limb.rotateX(way * min(0.5, d / far));
  }
}
/** Leaf mould comes up where a root takes hold. */
function tread(m, L) {
  try {
    m.game?.fx?.dust?.(L.x, L.y, L.z, 1, 0.5, VEL.barkMid);
  } catch { /* node tests stub fx */ }
}
/** Her leaves lifted (`wing`) and the fans under them opened (`fan`), 0 to 1; `beat` is added to how far they are up. */
function spreadWings(model, wing, fan, beat = [0, 0]) {
  const f = min(fan, wing * 1.4);
  for (const w of model.parts.wings) {
    w.g.rotation.set(0.86 * wing + beat[0], -w.side * 0.62 * wing, w.side * (0.34 * wing + beat[0] * 0.5));
    w.fan.rotation.set(lerp(-0.2, 1.02, f) + beat[1], 0, -w.side * 0.26 * f);
    w.fan.scale.x = lerp(0.1, 1, f);
    w.fan.visible = f > 0.004;
  }
}
/** The roses on her: 0 all but those in her crown are buds, 1 open, and more. */
function openRoses(model, open, swell = 0, t = 0) {
  const { crown, blooms } = model.parts;
  crown.scale.setScalar(max(0.5, 1 + 0.16 * open + 0.34 * swell));
  for (const b of blooms) {
    const mine = clamp(open * 1.5 - b.own * 0.5 + swell * 0.6, 0, 1.6);
    const wide = lerp(0.46, 1.1, mine) + 0.02 * sin(t * 1.7 + b.own * 9);
    b.scale.set(wide * b.size, lerp(0.8, 1, mine) * b.size, wide * b.size);
  }
}

/* ------------------------------------------------------------ her blows ------------------------------------------------------------ */

/* What she does with her body, in the blow's own time. low, fwd: units of the model, down and forward; pitch (nose down), yaw, roll; cx, cy, cz: her
   throat's own; hx, hy: her face's own (up is less than 0). Her scythes: up (from the shoulder), out (to the side), tw (rolled over), el (the elbow let out), sc
   (the blade swung out from the arm); with L or R before them, one's own. wing, fan: 0 to 1; beat: how hard they beat; rose: her roses swelling, or
   shut (less than 0); pod: her tail lifted; jaw; quiver, worry; air: her roots off the ground, and dash: with the forelegs reaching and the hind legs trailing. */
const arm = (side, o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [side + k, v]));
const COCKED = { up: 0.72, out: 0.8, tw: 0.1, el: -0.24, sc: 0.62 };
const ACROSS = { up: -0.1, out: -0.24, tw: 0.24, el: 0.63, sc: 1.32 };
const PAST = { up: -0.2, out: -0.5, tw: 0.34, el: 0.7, sc: 0.8 };
const PLUNGED = { up: 0.06, out: -0.07, tw: 0, el: 1.02, sc: 1.42 };
/** One scythe and then the other, `n` cuts of them; the first with the right, from her right to her left. */
function flurry(n) {
  const gap = VELTHRA_SKILLS.flurry.strike / n;
  const rows = [
    [-0.55, {}],
    [-0.28, { low: 2, fwd: -4, cx: -0.18, cy: -0.4, hy: 0.3, wing: 0.18, jaw: 0.5, ...COCKED }, 'out'],
    [-0.08, { low: 2.4, fwd: -5, cx: -0.22, cy: -0.5, hy: 0.4, wing: 0.24, jaw: 0.7, quiver: 1, ...COCKED }],
  ];
  for (let k = 0; k < n; k++) {
    const [hits, waits, way] = k % 2 ? ['L', 'R', -1] : ['R', 'L', 1];
    const body = { low: 4, fwd: 4 + k, cx: 0.16, wing: 0.16, jaw: 0.9 };
    rows.push([k * gap, { ...body, cy: way * 0.36, hy: -way * 0.26, ...arm(hits, ACROSS), ...arm(waits, k ? PAST : COCKED) }, 'in']);
    rows.push([(k + 0.5) * gap, { ...body, cy: way * 0.52, hy: -way * 0.36, roll: way * 0.04, ...arm(hits, PAST), ...arm(waits, COCKED) }, 'out']);
  }
  return [...rows, [0.98, { low: 2, cx: 0.06, wing: 0.05, el: 0.1 }], [1.4, {}]];
}
const ACTS = {
  flurry: flurry(3),
  fury: flurry(5),
  impale: [
    [-0.55, {}],
    [-0.3, { low: 1, fwd: -9, pitch: -0.06, cx: -0.32, cy: -0.42, hy: 0.4, hx: 0.2, wing: 0.3, Rup: 0.9, Rout: 0.5, Rel: -0.36, Rsc: 0.3, Lup: 0.24, Lout: 0.3, Lsc: 0.2, jaw: 0.3 }, 'out'],
    [-0.08, { low: 2, fwd: -12, pitch: -0.08, cx: -0.4, cy: -0.5, hy: 0.46, hx: 0.24, wing: 0.42, Rup: 1.05, Rout: 0.56, Rel: -0.44, Rsc: 0.2, Lup: 0.3, Lout: 0.4, Lsc: 0.3, jaw: 0.6, quiver: 1 }],
    [0, { low: 7, fwd: -6, pitch: 0.05, cx: 0.3, cy: 0.34, hy: -0.26, hx: -0.24, wing: 0.7, Rup: 0.17, Rout: 0.1, Rtw: -0.1, Rel: 0.67, Rsc: 1.55, Lup: 0.1, Lout: 0.7, Lel: 0.1, Lsc: -0.3, jaw: 1, dash: 1 }, 'in'],
    [0.2, { low: 8, fwd: -7, pitch: 0.05, cx: 0.32, cy: 0.34, hy: -0.26, hx: -0.26, wing: 0.6, Rup: 0.17, Rout: 0.1, Rtw: -0.1, Rel: 0.67, Rsc: 1.55, Lup: 0.1, Lout: 0.6, Lsc: -0.3, jaw: 1, dash: 0.7 }],
    [0.42, { low: 6, fwd: -5, cx: 0.24, cy: 0.16, hy: -0.1, hx: -0.12, wing: 0.3, Rup: 0.1, Rel: 0.7, Rsc: 1.1, jaw: 0.5, worry: 0.6 }],
    [1, {}],
  ],
  thorns: [
    [-0.55, {}],
    [-0.3, { low: -4, fwd: -4, pitch: -0.08, cx: -0.24, hx: 0.16, wing: 0.4, up: 0.9, out: 0.3, el: -0.3, sc: 1.5, jaw: 0.4 }, 'out'],
    [-0.08, { low: -6, fwd: -6, pitch: -0.12, cx: -0.32, hx: 0.24, wing: 0.55, up: 1.15, out: 0.34, el: -0.34, sc: 2.2, jaw: 0.7, quiver: 1 }],
    [0, { low: 9, fwd: 7, pitch: 0.06, cx: 0.34, hx: -0.4, wing: 0.7, jaw: 1, rose: 0.3, pod: 0.3, ...PLUNGED }, 'in'],
    [0.14, { low: 10.4, fwd: 7, pitch: 0.07, cx: 0.38, hx: -0.44, wing: 0.6, jaw: 0.9, rose: 0.3, pod: 0.3, ...PLUNGED }],
    [0.6, { low: 10, fwd: 7, pitch: 0.07, cx: 0.37, hx: -0.4, wing: 0.4, jaw: 0.6, rose: 0.2, pod: 0.2, quiver: 0.7, ...PLUNGED }],
    [0.78, { low: 1, fwd: 1, cx: 0, up: 0.6, el: 0.3, sc: 0.7, wing: 0.2 }, 'out'],
    [1.3, {}],
  ],
  pollen: [
    [-0.55, {}],
    [-0.28, { low: -2, fwd: -4, cx: -0.26, hx: -0.4, wing: 0.5, fan: 0.3, rose: 0.8, up: 0.1, out: 0.7, sc: 0.2, jaw: 0.3 }, 'out'],
    [-0.06, { low: -3, fwd: -6, cx: -0.34, hx: -0.55, wing: 0.7, fan: 0.6, rose: 1.2, up: 0.1, out: 0.9, sc: 0.3, jaw: 0.4, quiver: 0.7 }],
    [0.06, { low: 4, fwd: 6, cx: 0.34, hx: 0.12, wing: 0.9, fan: 0.9, beat: 1, rose: 0.7, up: -0.1, out: 0.9, el: 0.1, sc: 0.4, jaw: 1, pod: 0.2 }, 'in'],
    [0.8, { low: 4, fwd: 6, cx: 0.32, hx: 0.1, wing: 0.9, fan: 0.9, beat: 1, rose: 0.2, up: -0.1, out: 0.8, el: 0.1, sc: 0.3, jaw: 0.9, pod: 0.2 }],
    [1.1, { low: 1, cx: 0.05, wing: 0.3, fan: 0.2, beat: 0.2, rose: -0.2 }],
    [1.6, {}],
  ],
  leap: [
    [-0.55, {}],
    [-0.3, { low: 6, fwd: -3, cx: 0.1, hx: -0.14, wing: 0.6, fan: 0.2, up: 0.3, out: 0.3, jaw: 0.3 }, 'out'],
    [-0.06, { low: 10, fwd: -5, pitch: -0.04, cx: 0.16, hx: -0.2, wing: 1, fan: 0.9, up: 0.4, out: 0.4, sc: 0.2, jaw: 0.5, beat: 0.3, quiver: 1, pod: -0.12 }],
    [0.04, { low: -8, fwd: 4, pitch: -0.2, cx: -0.1, hx: 0.24, wing: 0.7, fan: 0.9, up: 0.9, out: 0.5, el: -0.2, sc: 1.2, jaw: 0.8, beat: 1.2, pod: -0.6, air: 1 }, 'in'],
    [0.3, { pitch: -0.04, cx: -0.2, hx: 0.16, wing: 1, fan: 1, up: 1.1, out: 0.5, el: -0.3, sc: 1.9, jaw: 1, beat: 1.2, pod: 0.2, air: 1 }],
    [0.5, { pitch: 0.12, cx: 0, wing: 1, fan: 1, up: 1.1, out: 0.4, el: -0.3, sc: 1.9, jaw: 1, beat: 0.6, pod: 0.5, air: 0.8 }],
    [0.56, { low: 9, fwd: -4, pitch: 0.06, cx: 0.3, hx: -0.3, wing: 0.9, fan: 0.8, jaw: 1, pod: 0.4, ...PLUNGED, sc: 1.5 }, 'in'],
    [0.7, { low: 11, fwd: -3, pitch: 0.07, cx: 0.34, hx: -0.34, wing: 0.7, fan: 0.5, jaw: 0.7, pod: 0.3, ...PLUNGED, sc: 1.4 }],
    [1, { low: 3, cx: 0.08, wing: 0.2, el: 0.4, sc: 0.5 }],
    [1.5, {}],
  ],
  // Shut up like a bud; and she flowers.
  bloom: [
    [-0.55, {}],
    [-0.36, { low: 11, cx: 0.36, hx: 0.46, up: 0.4, out: -0.62, tw: -0.5, el: 0.1, sc: -0.2, rose: -1, pod: 0.5 }, 'out'],
    [-0.07, { low: 14, cx: 0.44, hx: 0.6, up: 0.43, out: -0.72, tw: -0.6, el: 0.1, sc: -0.24, rose: -1.3, pod: 0.7, quiver: 1.7 }],
    [0.03, { low: -8, pitch: -0.1, cx: -0.3, hx: -0.3, wing: 1, fan: 1, up: 0.4, out: 1.1, tw: -0.9, el: -0.1, sc: 1.6, rose: 1.8, jaw: 1, pod: -0.3 }, 'in'],
    [0.34, { low: -7, pitch: -0.1, cx: -0.28, hx: -0.26, wing: 1, fan: 1, up: 0.36, out: 1.05, tw: -0.9, el: -0.1, sc: 1.5, rose: 1.3, jaw: 1, pod: -0.3, quiver: 0.5 }],
    [0.9, { low: 1, cx: -0.06, wing: 0.5, fan: 0.5, up: 0.1, out: 0.4, tw: -0.3, sc: 0.4, rose: 0.3 }],
    [1.6, {}],
  ],
  crossscythe: [
    [-0.55, {}],
    [-0.28, { low: -3, fwd: -4, cx: -0.24, cy: -0.24, hy: 0.2, wing: 0.9, fan: 0.9, jaw: 0.6, ...COCKED, up: 0.9, out: 1 }, 'out'],
    [-0.08, { low: -4, fwd: -6, cx: -0.3, cy: -0.36, hy: 0.3, wing: 1, fan: 1, jaw: 0.9, quiver: 1, ...COCKED, up: 1, out: 1.05 }],
    [0.02, { low: 4, fwd: 5, cx: 0.22, cy: 0.4, hy: -0.3, wing: 0.9, fan: 1, jaw: 1, ...arm('R', ACROSS), ...arm('L', { ...COCKED, up: 0.95, out: 1 }) }, 'in'],
    [0.16, { low: 4, fwd: 6, cx: 0.2, cy: 0.56, hy: -0.4, wing: 0.9, fan: 1, jaw: 1, ...arm('R', PAST), ...arm('L', { ...COCKED, up: 1, out: 1.05 }) }, 'out'],
    [0.3, { low: 2, fwd: 5, cx: 0.06, cy: 0.5, hy: -0.4, wing: 1, fan: 1, jaw: 1, ...arm('R', PAST), ...arm('L', { ...COCKED, up: 1, out: 1.1 }) }],
    [0.42, { low: 6, fwd: 8, cx: 0.28, cy: -0.4, hy: 0.3, wing: 0.9, fan: 1, jaw: 1, ...arm('L', ACROSS), ...arm('R', PAST) }, 'in'],
    [0.62, { low: 6, fwd: 8, cx: 0.26, cy: -0.56, hy: 0.4, wing: 0.8, fan: 0.9, jaw: 0.8, ...arm('L', PAST), ...arm('R', PAST) }, 'out'],
    [1.1, { low: 2, cx: 0.05, wing: 0.4, fan: 0.4 }],
    [1.7, {}],
  ],
};
/** How long her leap is in the air, and how high (metres of the model). */
const FLIES = 0.56;
const HIGH = 2;
const aloft = (s) => (s > 0 && s < FLIES ? 4 * HIGH * (s / FLIES) * (1 - s / FLIES) : 0);

/** What she is doing, how far into it and how long she winds up: { name, s, wind, whole } or null. */
export function blowOf(m) {
  const c = m.special;
  if (c) return { name: 'crossscythe', s: c.s, wind: c.wind, whole: c.broken ? max(0, 1 - c.gone / 0.35) : 1 };
  const b = worldBlow(m);
  if (b) return VELTHRA_SKILLS[b.name] ? { name: b.name, s: blowTime(m), wind: b.wind, whole: 1 } : null;
  // On the landing tour she keeps her own times (src/entities/velthraAI.js).
  const st = m.state || '';
  const name = st === 'recover' ? m.atk : st.replace(/wind$/, '');
  const K = VELTHRA_SKILLS[name];
  if (!K) return null;
  const wind = K.wind / (m.enraged ? VELTHRA_RAGE : 1);
  return { name, s: st === 'recover' ? K.strike + m.t : st.endsWith('wind') ? m.t - wind : m.t, wind, whole: 1 };
}

/** What she does with herself when there is nobody about, and how much of the time between two thoughts it takes. */
const HABITS = [['cleans', 0.28, 0.66], ['sways', 0.46, 0.8], ['shows', 0.64, 0.5], ['tends', 0.84, 0.6], ['scents', 1.01, 0.62]];
const EVERY = 13;
const still = () => ({ x: 0, v: 0 });
const fresh = () => ({ calm: 1, does: 0, P: {}, open: 0, wing: 0, fan: 0, rose: 0, jaw: 0, look: 0, tip: 0, off: [], far: 0, tail: [0, 1, 2, 3].map(() => [still(), still()]), whip: [0, 1, 2, 3].map(still) });

/* ------------------------------------------------------------ her pose this frame ------------------------------------------------------------ */

export function poseVelthra(m, dt, { t, hk = 0, look = 0 }) {
  const { parts: p, walk: W, root } = m.model;
  const B = (m.queen ||= fresh());
  const C = carriage(m, dt, { t, look, breaths: 1, every: 4.6 });
  const { pace, run, a } = C;
  const calm = /^(idle|wander)$/.test(m.state || 'idle') && !m.special;
  const rage = raging(m);
  const hit = blowOf(m);
  const P = hit ? poseAt(ACTS[hit.name === 'flurry' && rage ? 'fury' : hit.name], hit.s, hit.wind, B.P) : B.P;
  if (!hit) for (const k in P) P[k] = 0;
  // One first seen in the middle of a blow has not gathered herself for it: she comes into it by degrees.
  if (hit && (B.s == null || hit.s < B.s - 0.2)) Object.assign(B, { full: hit.s < -0.4, seen: 0 });
  if (hit) {
    B.seen += dt;
    const whole = hit.whole * (B.full ? 1 : ramp(0, 0.4, B.seen));
    if (whole < 1) for (const k in P) P[k] *= whole;
  }
  B.s = hit ? hit.s : null;
  const v = (k) => P[k] || 0;

  /* Her habits. */
  const G = glance(m, t + 30, EVERY);
  let habit = 0;
  if (calm) {
    const way = HABITS.find(([, upTo]) => G.what < upTo);
    if (way[0] !== B.habit && B.does < 0.05) B.habit = way[0];
    if (way[0] === B.habit) habit = ramp(0.03, 0.12, G.into) * (1 - ramp(way[2], way[2] + 0.09, G.into)) * ramp(0.7, 1, C.still);
  }
  B.does += (habit - B.does) * soon(dt, calm ? 4 : 10);
  const own = (name) => (B.habit === name && !hit ? B.does : 0);
  const [cleans, sways, shows, tends, scents] = ['cleans', 'sways', 'shows', 'tends', 'scents'].map(own);
  B.calm += ((calm ? 1 : 0) - B.calm) * soon(dt, 4);
  const ready = (1 - B.calm) * (hit ? 0 : 1);
  B.open += ((rage ? 1 : 0) - B.open) * soon(dt, 1.8);

  const jit = monsterJitter(m, 'queen', 30);
  const shiver = v('quiver') * (jit() - 0.5);
  const worry = v('worry') * sin(t * 22);
  const quick = soon(dt, hit ? 46 : 11);

  /* A mantis rocks from side to side: with the wind, when she is at peace; to judge how far off you are, when she is not. */
  const wind = sin(t * 1.25 + ownPhase(m)) * 0.75 + sin(t * 2.1 + 1) * 0.25;
  const rocks = wind * (lerp(1.1, 4.4, sways) * C.still * B.calm + 3 * ready * C.still);
  const step = pace * 1.5 * sin(2 * a + 0.5);

  /* Her trunk between her legs. */
  const b = p.body;
  const low = v('low') + 1.4 * run + hk * 2.4 + ready * 1.2 + scents * 7 + tends * 1.6 + sways * 0.8 * (1 + wind) - shows * 2;
  const quickly = soon(dt, hit ? 46 : 16);
  const high = S.body[1] * U + C.rise * 0.6 + C.breath * 0.012 - low * U;
  B.high = lerp(B.high ?? high, high, soon(dt, hit ? 46 : 20));
  b.position.y = B.high;
  b.position.x += (rocks * U - C.roll * 0.5 + shiver * 0.6 * U - b.position.x) * quickly;
  b.position.z += ((S.body[2] + v('fwd') + step - hk * 2.6 + scents * 3) * U - b.position.z) * quickly;
  const pitch = v('pitch') + C.pitch * 0.8 + scents * 0.08 - hk * 0.05;
  const roll = v('roll') + C.roll * 0.8 - rocks * 0.012 + shiver * 0.012;
  ease(b, pitch, v('yaw') + C.yaw0 * 0.8, roll, quickly);

  /* Her throat, and her face, which gives back whatever her body does: it is always on whoever she is after. */
  B.look += (C.yaw * (calm ? 1.3 : 1) * (1 - B.does * 0.8) - B.look) * soon(dt, 9);
  B.tip += (C.tilt * (calm ? 2 : 1) * (1 - B.does) - B.tip) * soon(dt, 8);
  const nib = sin(t * 9);
  if (tends > 0.02) B.turned ||= G.yaw < 0 ? -1 : 1;
  else B.turned = 0;
  const round = tends * B.turned;
  const cx = v('cx') - step * 0.011 - hk * 0.24 + C.breath * 0.012 + scents * 0.62 + cleans * 0.1 - shows * 0.16 + tends * 0.16 + ready * 0.04;
  const cy = v('cy') + B.look * 0.36 - C.yaw0 * 0.8 + round * 0.95 + scents * 0.24 * sin(t * 0.9);
  const cz = v('cz') - roll * 0.5 - rocks * 0.014 + round * 0.14;
  ease(p.chest, cx, cy, cz, quick);
  p.chest.scale.setScalar(1 + C.breath * 0.006);
  // (What she has bowed with her throat she lifts again with her face, except where the blow says otherwise.)
  const hx = v('hx') - (hit ? 0 : (cx + pitch) * 0.86) + C.nod * 0.5 - C.high * 0.12 * (1 - B.does) + hk * 0.3 + cleans * (0.3 + 0.04 * nib) + scents * 0.2 + round * round * 0.24;
  const hy = v('hy') + B.look * 0.7 - (hit ? 0 : rocks * 0.02) + round * 1.0 - cleans * 0.3 + worry * 0.16 + hk * 0.2 * (m.flashDir?.x > 0 ? 1 : -1);
  const hz = B.tip - (roll + cz) * 0.8 + worry * 0.12 + round * 0.2 + cleans * 0.16;
  ease(p.head, hx, hy, hz, quick);

  /* Her jaws and her feelers. */
  const chew = 0.5 + 0.5 * sin(t * (calm ? 1.4 : 5) + ownPhase(m));
  const gape = hit ? v('jaw') : 0.08 + 0.2 * chew * (0.5 + 0.5 * ready) + 0.2 * ready + cleans * 0.2 * (1 + nib) + shows * 0.6 + hk * 0.7;
  B.jaw += (gape - B.jaw) * soon(dt, hit ? 50 : 12);
  for (const j of p.jaws) j.rotation.set(0.08 * B.jaw, j.side * B.jaw * 0.62, 0);
  p.feelers.forEach((f, i) => {
    const lash = sin(t * (1.1 + 1.6 * pace + ready) + i * 2.1 + ownPhase(m)) * 0.13 + sin(t * 3.3 + i) * 0.03 + scents * 0.2 * sin(t * 5 + i * PI);
    const back = max(hk, v('jaw') * 0.6, run * 0.3);
    const x = spring(B.whip[i], lash - back * 0.6 - v('fwd') * 0.02 - C.rise * 1.5 + scents * 0.8, 60, 6, dt);
    const y = spring(B.whip[i + 2], f.side * (0.1 * sin(t * 0.8 + i * 1.7) - back * 0.3 - scents * 0.2) - (m.yawRate || 0) * 0.08 - rocks * 0.03, 50, 6, dt);
    f.rotation.set(x, y, 0);
  });

  /* Her scythes: folded before her; ready, once she has seen you; and one of them drawn through her jaws. */
  p.arms.forEach((A, i) => {
    const s = A.side;
    const n = i ? 'R' : 'L';
    const of = (k) => v(k) + v(n + k);
    const mine = i ? cleans : 0;
    const draw = 0.5 - 0.5 * cos(t * 2.4);
    const up = of('up') + 0.03 * sin(t * 1.1 + i * 1.9) + ready * (0.2 + 0.05 * wind * s) + hk * 0.42 + shows * 0.5 + pace * 0.06 * sin(a + i * PI) + mine * lerp(0.42, 0.7, draw);
    const out = of('out') + 0.03 * sin(t * 0.8 + i) + ready * 0.12 + shows * 0.7 - hk * 0.16 - mine * 0.62 + scents * 0.16;
    ease(A.a, -up, s * out, s * (of('tw') + mine * -0.3), quick);
    A.b.rotation.x += (of('el') - ready * 0.1 - shows * 0.1 + mine * lerp(0.1, 0.36, draw) + hk * 0.1 - A.b.rotation.x) * quick;
    A.c.rotation.x += (-(of('sc') + ready * 0.24 + shows * 0.7 - hk * 0.16 + mine * lerp(0.1, 0.62, draw) - B.calm * 0.05) - A.c.rotation.x) * quick;
  });

  /* The pod she carries: it breathes, comes after her, and is lifted out of the way; her roots trail. */
  const lash = clamp((m.yawRate || 0) * 0.1, -0.22, 0.22);
  p.tail.forEach((g, i) => {
    const [sx, sy] = B.tail[i];
    const idly = sin(t * 0.9 - i * 0.7 + ownPhase(m));
    const x = spring(sx, v('pod') * 0.2 + idly * 0.016 - C.rise * 0.5 + tends * 0.1 + shows * 0.08 + (i === 3 ? 0.06 * run - v('pod') * 0.4 : 0), 60, 7, dt);
    const y = spring(sy, -lash * (0.6 + 0.3 * i) - rocks * 0.012 * (1 + i * 0.4) + sin(t * 0.7 - i * 0.8) * 0.02 + pace * 0.03 * sin(a - i * 0.7) - round * 0.12, 40, 6, dt);
    g.rotation.set(x, y, 0);
    if (i < 3) g.scale.setScalar(1 + 0.012 * sin(C.puff - i * 0.9) + (i ? 0 : tends * 0.02));
  });

  /* Her wings; and behind them the eyes she shows whoever has made her angry. */
  const wing = clamp(v('wing') + shows + hk * 0.3 + B.open * ready * 0.42 + 0.02 * (1 + C.breath) * B.calm, 0, 1);
  const fan = clamp(v('fan') + shows + B.open * ready * 0.3 + hk * B.open * 0.2, 0, 1);
  B.wing += (wing - B.wing) * soon(dt, hit ? 36 : 6);
  B.fan += (fan - B.fan) * soon(dt, hit ? 30 : 5);
  const beats = v('beat');
  const show = shows * 0.05 * sin(t * 17);
  spreadWings(m.model, B.wing, B.fan, [beats * 0.3 * sin(t * 34) + show + shiver * 0.03, beats * 0.2 * sin(t * 34 - 0.9) + show * 0.7]);

  /* Her roses: they open when she is angry, and nothing shuts them. */
  B.rose += (v('rose') + 0.05 * sin(t * 1.1) - hk * 0.4 - B.rose) * soon(dt, hit ? 34 : 6);
  openRoses(m.model, B.open, B.rose, t);

  /* What of her would be in the ground is held off it: her roots always, her scythes when they are not meant to be in it. */
  const floor = W.drop / (m.obj?.scale.y || 1);
  const flies = hit?.name === 'leap' ? aloft(hit.s) * hit.whole : 0;
  holdUp(root, p.tail[3], p.trails, floor - flies + 0.2 * U, 22 * U, 1);
  const stuck = hit && (hit.name === 'thorns' || hit.name === 'leap') ? 4 * U : -0.4 * U;
  p.arms.forEach((A, i) => holdUp(root, A.a, p.points[i], floor - flies - stuck, 44 * U));

  /* Her legs: on the ground where she set them, or, as she flies and as she drives home a scythe, off it. */
  const dash = v('dash');
  const mine = max(v('air'), dash) > 0.01;
  B.far = mine ? max(B.far, v('air'), dash) : 0;
  const face = m.obj?.rotation.y || 0;
  W.legs.forEach((L, i) => {
    const stood = stoodAt(m, L, face);
    L.held = mine ? 1 : 0;
    if (!mine) {
      B.off[i] = stood ? [stood[0] - L.rest.x, stood[1] - L.rest.z] : [0, 0];
      return plant(m.model, i, 0, 0, 0, stood);
    }
    const [x, z] = B.off[i] || [0, 0];
    const fore = i < 2;
    const air = v('air');
    const dangle = air * (0.1 * sin(t * 9 + i * 2) + (fore ? 0.1 : -0.5));
    plant(m.model, i, x * (1 - B.far) - L.rest.x * 0.3 * air, (0.12 + 0.05 * i) * dash + (fore ? 0.5 : 0.24) * air, z * (1 - B.far) + dangle + (fore ? 0.7 : -0.8) * dash);
  });

  /* The light in her: the seeds beat like hearts, one light for all of them, twice as fast when she hunts; and the eyes. */
  const heart = (x) => max(0, sin(x)) ** 6 + 0.6 * max(0, sin(x - 0.9)) ** 6;
  const beat = lerp(heart(t * 7.6), heart(t * 3.8), B.calm);
  const gathers = hit ? ramp(-0.6, -0.1, hit.s) * (1 - ramp(0.1, 0.6, hit.s)) : 0;
  const lit = 0.8 + 0.22 * beat + 0.5 * gathers + tends * 0.2 - hk * 0.3;
  p.fire.color.setRGB(lit, lit * lerp(1, 0.66, B.open), lit * lerp(1, 0.5, B.open));
  const eye = 0.96 + 0.14 * ready + 0.2 * gathers - cleans * 0.1;
  p.eyes.color.setRGB(eye, eye * lerp(1, 0.6, B.open), eye * lerp(1, 0.4, B.open));
  const em = m.model.mat.emissive;
  const flush = B.open * (0.02 + 0.02 * sin(t * 5));
  p.roses.color.setRGB(lerp(CRIMSON[0], 0.27, B.open), lerp(CRIMSON[1], 0.006, B.open), lerp(CRIMSON[2], 0.014, B.open));
  p.roses.emissive.setRGB(max(em.r, flush), em.g * lerp(1, 0.5, B.open), em.b * lerp(1, 0.5, B.open));
  m.model.mat.color.setScalar(1);
  return { rootY: flies, hit, rage };
}

/* ------------------------------------------------------------ struck down ------------------------------------------------------------ */

/** When her forelegs give, when the rest do, and when she is down: seconds after she is struck down. */
export const FELL = { kneels: 0.7, lands: 1.6 };
/** She rears with her wings open; her forelegs go and she comes down over them; and she draws up her legs and lies over. */
export function fallVelthra(m, dt, u, side) {
  const { root, parts: p, walk: W, mat } = m.model;
  const B = (m.queen ||= fresh());
  const k = soon(dt, 13);
  const rears = ramp(0, 0.24, u) * (1 - ramp(0.36, 0.7, u));
  const front = ramp(0.4, 0.86, u) ** 1.4;
  const rear = ramp(0.95, FELL.lands, u) ** 1.7;
  const live = 1 - ramp(1.1, 2.2, u);
  const limp = ramp(1.2, 2.5, u);
  const jolt = u > FELL.lands ? exp(-(u - FELL.lands) * 6) * abs(sin((u - FELL.lands) * 12)) : 0;
  const shakes = sin(u * 31) * live * ramp(0.05, 0.3, u);
  const b = p.body;
  root.position.set(0, 0, 0);
  root.rotation.set(0, 0, 0);
  b.rotation.set(lerp(b.rotation.x, -0.16 * rears + 0.36 * front * (1 - rear) + 0.02 * rear, k), lerp(b.rotation.y, side * 0.12 * rear, k), lerp(b.rotation.z, side * (0.34 * rear + 0.05 * jolt) + 0.02 * shakes, k));
  b.position.x += (0 - b.position.x) * k;
  b.position.z += ((S.body[2] - 4 * rears + 6 * front) * U - b.position.z) * k;
  // Her throat goes down along the ground, and her cheek comes to rest on it.
  ease(p.chest, -0.34 * rears + 0.4 * front * (1 - rear) + 1.02 * rear + 0.03 * shakes, side * (0.14 * rear + 0.1 * shakes), side * 0.1 * rear, k);
  ease(p.head, -0.3 * rears - 0.2 * front - 0.52 * rear + 0.08 * shakes, side * 0.3 * rear + 0.14 * shakes, side * 0.4 * limp, k);
  for (const j of p.jaws) j.rotation.y += (j.side * (0.8 * live + 0.2) - j.rotation.y) * k;
  p.feelers.forEach((f, i) => ease(f, 0.26 * sin(u * 17 + i * 2) * live + 1.1 * limp, f.side * 0.3 * limp, 0, soon(dt, 5)));
  p.arms.forEach((A, i) => {
    const s = A.side;
    const flail = sin(u * 19 + i * 2.4) * live;
    // Flung up; put out to save herself; and drawn in.
    ease(A.a, -(0.9 * rears + 0.1 * front * (1 - rear) + 0.3 * flail * (1 - rear) - 0.2 * limp), s * (0.8 * rears + 0.7 * front - 0.1 * limp), s * -0.3 * front, k);
    A.b.rotation.x += (0.6 * front * (1 - rear) - 0.2 * rears - A.b.rotation.x) * k;
    A.c.rotation.x += (-(1.2 * rears + 0.8 * front * (1 - rear) - 0.2 * limp) - A.c.rotation.x) * k;
  });
  p.tail.forEach((g, i) => {
    ease(g, [0.05, 0.09, 0.12, 0.2][i] * rear + 0.02 * shakes, side * -0.06 * (i + 1) * rear, 0, soon(dt, 8));
    g.scale.setScalar(1);
  });
  // Her wings start open, and go slack.
  const opens = ramp(0, 0.16, u) * lerp(1, 0.16, ramp(0.6, 2, u));
  B.wing += (opens - B.wing) * soon(dt, 14);
  B.fan += (min(1, opens * 1.1) - B.fan) * soon(dt, 12);
  spreadWings(m.model, B.wing, B.fan, [0.1 * sin(u * 40) * live * opens, 0.08 * sin(u * 40 - 1) * live * opens]);
  B.rose += ((rears * 1.2 - 1.2 * limp) - B.rose) * soon(dt, 8);
  openRoses(m.model, B.open * (1 - 0.7 * limp), B.rose);
  // She lies on whatever of her is lowest; and what sticks out is laid on the ground beside her.
  b.position.y = 0;
  const lying = under(root, p.ends);
  const high = (S.body[1] + 3 * rears) * U;
  b.position.y = max(lying, lerp(high, lying, max(front * 0.42, rear)) + 0.06 * jolt);
  holdUp(root, p.tail[3], p.trails, 0.2 * U, 22 * U, 1);
  p.arms.forEach((A, i) => holdUp(root, A.a, p.points[i], 0.3 * U, 44 * U));
  W.legs.forEach((L, i) => {
    const mine = i & 1 ? -1 : 1;
    const { out } = S.legs[i >> 1];
    const down = i < 2 ? front : rear;
    // Slid out from under her, and then drawn up as a dead insect's are.
    const curls = ramp(1.5 + 0.1 * ((i * 3) % 4), 2.5, u);
    const far = lerp(0.62 * down, -0.62, curls);
    const kick = max(0, sin(u * 21 + i * 2.4)) * live * down;
    plant(m.model, i, mine * sin(out) * far, 0.14 * kick + 0.2 * rears * (i < 2 ? 1 : 0), cos(out) * far);
  });
  // The seeds go dark: a light that is going out jumps before it goes.
  const jumps = sin(u * 39) > 0 || u < 0.4 ? 1 : 0.4;
  p.fire.color.setScalar(max(0.06, live * jumps));
  p.eyes.color.setScalar(max(0.1, 1 - ramp(1.2, 1.9, u)));
  const dry = ramp(1.4, 2.6, u);
  mat.color.setRGB(lerp(1, 0.62, dry), lerp(1, 0.48, dry), lerp(1, 0.4, dry));
  const red = lerp(p.roses.color.r, 0.34, soon(dt, dry * 3));
  p.roses.color.setRGB(red, min(p.roses.color.g, lerp(1, 0.12, dry)), min(p.roses.color.b, lerp(1, 0.1, dry)));
  p.roses.emissive.setScalar(0);
}

/* ------------------------------ what World 1 and the landing tour call (src/entities/briarAI.js) ------------------------------ */

export function animate(m, dt, { t, hk = 0, lookSm = 0 }) {
  const { rootY, hit, rage } = poseVelthra(m, dt, { t, hk, look: lookSm });
  const g = m.game;
  const name = hit && !m.special ? hit.name : null;
  if (m.leapSlot && name !== 'leap') clearLeap(m);
  if (name === 'flurry' && hit.s >= 0 && g) {
    const n = rage ? 5 : 3;
    while ((m.cuts || 0) < n && hit.s >= ((m.cuts || 0) * VELTHRA_SKILLS.flurry.strike) / n) {
      try {
        cut(m, m.cuts || 0);
      } catch { /* node tests stub fx */ }
      m.cuts = (m.cuts || 0) + 1;
    }
  }
  if (name === 'leap' && hit.s >= FLIES && !m.landed) {
    m.landed = true;
    clearLeap(m);
    if (g) landFx(m);
  }
  drifts(m, name, hit ? hit.s : 0, hit ? hit.wind : 1, rage);
  if (hit && hit.s < 0) {
    const k = 1 + hit.s / max(0.1, hit.wind);
    const pulse = 0.05 + sin(t * 24) * 0.025 + clamp(k, 0, 1) * 0.06;
    m.model.mat.emissive.setRGB(pulse, pulse * 0.25, pulse * 0.12);
  }
  return { rootY, level: true };
}

export function dead(m, dt, c) {
  const { u, side, bs, dissolve } = c;
  const o = m.obj;
  clearLeap(m);
  o.position.set(m.x, m.y, m.z);
  o.rotation.set(0, m.yaw, 0);
  fallVelthra(m, dt, u, side);
  const fl = c.fl || {};
  if (!fl.land && u > FELL.lands) {
    fl.land = true;
    try {
      const g = m.game;
      shock(g, m.x, m.y, m.z, 0x6a4a2a, 7);
      scatter(g, m.x, m.y + 3, m.z, [VEL.petal, VEL.petalHi, VEL.petalLip, VEL.rose, VEL.leaf, VEL.sap], 50, 5, 0.16, 1.6, 2, 3);
      g.shake(0.6);
      g.punch?.(0.4);
    } catch { /* node tests stub fx */ }
  }
  const k = dissolve(2.6, 1.0, FX.death, 8);
  o.scale.setScalar(bs * (1 - k * k));
}
