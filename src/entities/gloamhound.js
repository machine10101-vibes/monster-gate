import * as THREE from 'three';
import { MORROW } from '../data/morrowgaunt.js';
import { HOUND, gloamhoundForm } from './gloamhoundForm.js';
import { buildWolf, driveWolf } from './wolfRig.js';
import { clamp, ramp, soon, spring } from './beastMoves.js';
import { looseChain, swingChain } from './looseChain.js';
import { monsterEvents, ownPhase } from './monsterDice.js';
import { scatter, shock } from './impactFx.js';

/**
 * The Gloamhound: how the wolves' rig (src/entities/wolfRig.js) goes under the dead hounds of the Antlered Barrow. It runs
 * long and low with its rag and its chain streaming behind it, and stops all at once. It springs from its hind legs and
 * comes down with both paws; it snaps and wrenches; or it throws its neck round so that the broken chain on its collar
 * cracks like a whip. Left alone it sits and bays, lies with its head up, noses along the floor, scratches at the collar
 * it was buried in, or shakes itself so that the chain rattles.
 *
 * The lantern under its throat and the chain are left to swing (src/entities/looseChain.js). The fire in it is one light:
 * it breathes with the hound, flares as it gathers itself to strike, and goes out when it falls.
 */
const { sin, cos, abs, max } = Math;
const U = 0.05;
export const GLOAMHOUND_SCALE = 1.15;
const SPARKS = [MORROW.fireHi, MORROW.fire, 0xffffff, MORROW.fireLo];

/* Its blows (what the numbers mean is in src/entities/wolfRig.js); `cx`, `cy` and `cz` are what drags at the end of its chain: to its left, up and forward. */
const POUNCE = [
  [-0.55, { low: 0.3 }],
  [-0.36, { low: 1, fwd: -0.3, arch: 0.36, neck: 0.16, head: -0.14, jaw: 0.3 }, 'out'],
  [-0.27, { low: 1, fwd: -0.34, arch: 0.42, neck: 0.12, head: -0.12, jaw: 0.45 }],
  [-0.15, { rear: 0.4, fwd: 0, arch: -0.34, neck: -0.1, head: 0, jaw: 0.9, tail: 0.4, Lx: 0.06, Ly: 0.5, Lz: 0.44, Lt: -0.5, Rx: -0.06, Ry: 0.44, Rz: 0.4, Rt: -0.5, Hz: -0.5, Hy: 0.1, Ht: 0.9 }, 'out'],
  [-0.03, { rear: 0.3, fwd: 0.24, arch: -0.24, neck: 0, head: -0.06, jaw: 1, tail: 0.6, Lx: 0.06, Ly: 0.62, Lz: 0.66, Lt: -0.4, Rx: -0.06, Ry: 0.56, Rz: 0.62, Rt: -0.4, Hz: -0.2, Hy: 0.14, Ht: 0.6 }],
  [0.04, { rear: 0.06, low: 0.4, fwd: 0.4, arch: 0, neck: 0.3, head: -0.2, jaw: 0.8, tail: 0.5, Lx: 0.06, Ly: 0.12, Lz: 0.6, Rx: -0.06, Ry: 0.1, Rz: 0.56, Hz: 0.12 }, 'in'],
  [0.12, { low: 0.9, fwd: 0.4, neck: 0.42, head: -0.16, arch: 0.2, Lx: 0.06, Lz: 0.52, Rx: -0.06, Rz: 0.48, Hz: 0.16 }, 'out'],
  [0.32, { low: 0.84, fwd: 0.24, neck: 0.36, head: -0.1, worry: 0.8, arch: 0.2, Lx: 0.04, Lz: 0.36, Rx: -0.04, Rz: 0.3, Hz: 0.08 }],
  [0.5, { low: 0.5, fwd: 0, neck: 0, jaw: 0.6, arch: 0.1 }, 'out'],
  [0.9, {}],
];
const BITE = [
  [-0.55, {}],
  [-0.26, { low: 0.36, fwd: -0.24, twist: 0.12, neck: -0.42, head: 0.36, tilt: -0.2, jaw: 0.5, arch: 0.26 }, 'out'],
  [-0.12, { low: 0.42, fwd: -0.28, twist: 0.16, neck: -0.5, head: 0.4, tilt: -0.3, jaw: 1, arch: 0.32 }],
  [-0.03, { low: 0.3, fwd: 0.26, neck: 0.12, head: -0.2, tilt: 0.1, jaw: 1, arch: -0.16, Rz: 0.2, Ry: 0.08 }, 'in'],
  [0.03, { low: 0.34, fwd: 0.4, neck: 0.3, head: -0.2, tilt: 0.24, arch: -0.22, Rz: 0.32 }, 'lin'],
  [0.1, { low: 0.46, fwd: 0.32, neck: 0.32, head: -0.12, worry: 1, arch: 0.06, Rz: 0.32 }],
  [0.34, { low: 0.56, fwd: 0.06, neck: 0.26, head: -0.08, worry: 1, arch: 0.26, Rz: 0.24 }],
  [0.48, { low: 0.3, fwd: -0.04, neck: -0.2, head: 0.1, jaw: 0.6, Rz: 0.1 }, 'out'],
  [0.9, {}],
];
const LASH = [
  [-0.55, {}],
  [-0.3, { low: 0.4, fwd: -0.14, twist: 0.4, roll: 0.08, neck: 0.2, head: -0.1, tilt: 0.3, arch: 0.2, jaw: 0.3, cx: 0.4, cy: 0.1, cz: -0.5 }, 'out'],
  [-0.14, { low: 0.46, fwd: -0.18, twist: 0.6, roll: 0.12, neck: 0.12, head: 0, tilt: 0.4, arch: 0.24, jaw: 0.5, cx: 0.7, cy: 0.5, cz: -0.2 }],
  [-0.05, { low: 0.3, rear: 0.1, fwd: 0.14, twist: 0, neck: -0.16, head: 0.1, tilt: 0, jaw: 0.9, cx: 1.2, cy: 0.3, cz: 2.4, Ry: 0.14, Rz: 0.16 }, 'in'],
  [0.02, { low: 0.28, rear: 0.06, fwd: 0.24, twist: -0.44, roll: -0.12, neck: 0.04, head: 0, tilt: -0.4, jaw: 1, cx: -0.6, cy: -0.1, cz: 3, Rz: 0.28 }, 'lin'],
  [0.12, { low: 0.36, fwd: 0.22, twist: -0.66, roll: -0.12, neck: 0.12, tilt: -0.3, jaw: 0.8, cx: -0.3, cy: -1.2, cz: 0.4, Rz: 0.28 }, 'out'],
  [0.18, { low: 0.38, fwd: 0.18, twist: -0.6, roll: -0.1, neck: 0.12, tilt: -0.24, jaw: 0.7, cx: 0.4, cy: -1.4, cz: 0.4, Rz: 0.24 }],
  [0.34, { low: 0.3, fwd: 0.06, twist: -0.3, roll: -0.04, neck: 0, jaw: 0.5, cx: 0.4, cy: -0.4, cz: 0.1, Rz: 0.12 }],
  [0.9, {}],
];

/* What it does with itself when there is nothing to hunt; `Kx`, `Ky`, `Kz` and `Kt` are its left hind foot's own. */
const BAY = { sit: 1, howl: (u) => ramp(0.2, 0.27, u) * (1 - ramp(0.42, 0.5, u)) };
const LIE = { lie: 1, neck: (u) => 0.1 + 0.4 * ramp(0.34, 0.46, u) * (1 - ramp(0.66, 0.7, u)), head: (u) => -0.04 - 0.2 * ramp(0.34, 0.46, u) * (1 - ramp(0.66, 0.7, u)) };
const SCENT = { low: 0.2, neck: 0.62, head: -0.1, scent: 1 };
const SHAKE = { low: 0.12, neck: 0.12, head: 0.06, shake: 1 };
/** At it with its foot in bursts, with a rest between them. */
const claws = (u) => (u > 0.12 && u < 0.5 && (u * 9) % 1 < 0.72 ? 1 : 0);
const SCRATCH = {
  sit: 1, tilt: -0.5, neck: 0.16, head: 0.1, twist: 0.3, roll: -0.1, claws,
  Kx: 0.2, Ky: 0.62, Kz: 0.46, Kt: -0.4,
};

const fresh = () => ({ glow: 1, flap: { x: 0, v: 0 }, out: { x: 0, v: 0 } });
const _p = new THREE.Vector3();
/** Where a point of one of its pieces is in the world. */
const spot = (node, x, y, z) => _p.set(x * U, y * U, z * U).applyMatrix4(node.matrixWorld);

/** What its blow does as it lands: the floor struck by its paws, sparks off its teeth, or the crack at the end of its chain. */
function landed(m, way, dist) {
  const g = m.game;
  if (!g || m.dead) return;
  const p = m.model.parts;
  try {
    if (way === POUNCE) {
      const [x, z] = [m.x + sin(m.yaw) * 1.2, m.z + cos(m.yaw) * 1.2];
      shock(g, x, m.y, z, MORROW.fire, 1.5);
      scatter(g, x, m.y + 0.25, z, SPARKS, 10, 3.2, 0.08, 0.5, 6, 2.2);
      g.fx?.dust?.(x, m.y, z, 5, 1.2, 0x3a3228);
      if (dist < 9) g.shake?.(0.1);
    } else {
      const at = way === LASH ? spot(p.chain[3], 0, -HOUND.link, 0) : spot(p.jaw, 0, 0, 8 * HOUND.big);
      scatter(g, at.x, at.y, at.z, SPARKS, way === LASH ? 9 : 6, 2.8, 0.06, 0.4, 6, 1);
      if (way === LASH) g.audio?.tone?.(1500, 0.05, 'square', 0.04 * clamp(1.3 - dist / 20, 0, 1), -900);
    }
  } catch { /* node tests stub fx */ }
}

/** The lantern, the chain, the rag and the fire: everything on it that has a life of its own. `rough` is how it goes. */
function loose(m, dt, { t, pull = null, run = 0, up = 0, dim = 0, bright = 0 }) {
  const { parts: p, flame } = m.model;
  const L = (m.loose ||= fresh());
  const o = { size: m.obj?.scale.x || 1, floor: m.y, body: [p.body, 0, -2 * U, 4.4 * U, 6 * U] };
  swingChain((L.lamp ||= looseChain([p.lamp], 5.4 * U, { drag: 4, thick: 0.05 })), dt, o);
  swingChain((L.chain ||= looseChain(p.chain, HOUND.link * U, { drag: 3.4, thick: 0.03 })), dt, { ...o, pull });
  // The rag lies along its sides, streams as it runs and flies up as it leaps.
  const back = spring(L.flap, run * 0.7 + up * 0.5, 60, 8, dt);
  const out = spring(L.out, run * 0.16 + up * 0.5 + abs(m.yawRate || 0) * 0.08, 70, 7, dt);
  p.pall.forEach((c, i) => {
    const flutter = sin(t * 11 - i * 1.3) * 0.12 * run + sin(t * 1.7 + i * 2) * 0.03;
    c.rotation.set(back + flutter, 0, (i ? -1 : 1) * (0.05 + max(0, out) + flutter * 0.6) * (1 - dim));
  });
  // The fire: slow as a breath, quick in its flicker.
  const f = ownPhase(m) + t;
  const want = (0.86 + 0.12 * sin(f * 2.2) + 0.06 * sin(f * 9.7) + bright) * (1 - dim) + 0.02 * dim;
  L.glow += (want - L.glow) * soon(dt, 16);
  flame.color.setScalar(L.glow);
  const blaze = p.tail[2];
  const lick = 1 - 0.94 * dim;
  blaze.scale.set((1 + 0.1 * sin(f * 12.3)) * lick, (1 + 0.14 * sin(f * 9.1 + 1)) * lick, (1 + 0.12 * sin(f * 7.7) + 0.24 * run + 0.2 * bright) * lick);
}

function act(m, { B, hit, P, t, dt, run, sing, dist, calm }) {
  if (hit && hit.s >= 0 && B.was < 0) landed(m, hit.way, dist);
  B.was = hit ? hit.s : 0;
  const [s, c] = [sin(m.yaw), cos(m.yaw)];
  let pull = null;
  if (P.cx || P.cy || P.cz) {
    const [x, y, z] = [P.cx * 100, P.cy * 100, P.cz * 100];
    pull = [c * x + s * z, y, -s * x + c * z];
  }
  const rouse = hit ? 0.6 * ramp(-0.5, -0.1, hit.s) * (1 - ramp(0, 0.4, hit.s)) : sing * 0.5;
  loose(m, dt, { t, pull, run, up: hit && hit.way === POUNCE ? ramp(-0.26, -0.16, hit.s) * (1 - ramp(0, 0.12, hit.s)) : 0, bright: rouse + (calm ? 0 : 0.1) });
  const fx = m.game?.fx;
  if (!fx?.emit || dist > 50) return;
  const p = m.model.parts;
  // Sparks out between its ribs, and mist off its tail.
  for (const { R } of monsterEvents(m, 'ember', 3 + 5 * run + 10 * rouse)) {
    const side = R() < 0.5 ? -1 : 1;
    const at = spot(p.body, side * 4, -2 + R() * 4, -6 + R() * 7);
    fx.emit(at.x, at.y, at.z, side * c * 0.3, 0.5 + 0.6 * R(), -side * s * 0.3, SPARKS[(R() * 2) | 0], 0.035 + 0.025 * R(), 0.7, -0.6);
  }
  for (const { R } of monsterEvents(m, 'mist', 3 + 8 * run)) {
    const at = spot(p.tail[2], (R() - 0.5) * 2, (R() - 0.5) * 2, -HOUND.tails[2] * R());
    fx.emit(at.x, at.y, at.z, (R() - 0.5) * 0.2, 0.25 + 0.2 * R(), (R() - 0.5) * 0.2, R() < 0.3 ? MORROW.fire : MORROW.mist, 0.07 + 0.06 * R(), 0.8, -0.3);
  }
  for (const { R } of monsterEvents(m, 'bay', 24, sing > 0.6)) {
    const at = spot(p.jaw, 0, 0, 8 * HOUND.big);
    fx.emit(at.x, at.y, at.z, s * 0.8 + (R() - 0.5) * 0.7, 1.8 + R(), c * 0.8 + (R() - 0.5) * 0.7, R() < 0.5 ? MORROW.mist : MORROW.fire, 0.07 + 0.06 * R(), 0.9, -0.2);
  }
}

/** As it falls: the rag drops, the chain and the lantern go down with it, and the fire goes out. */
const drop = (m, dt, { D, u }) => loose(m, dt, { t: u, run: 0, dim: ramp(0.05, 1, D.limp) });

const FALLS = 0.5;
export const GLOAMHOUND = {
  form: gloamhoundForm, frame: HOUND, gait: { lift: 0.14, soft: 0.02, stride: 1, roll: 0.8 },
  ways: [POUNCE, BITE, LASH], local: [BITE, POUNCE], names: [/bite/, /pounce/], late: 0.3, fly: { way: POUNCE, from: -0.26, to: 0.03, high: 0.36 },
  habits: [[0.24, BAY, 0.62, 0.1], [0.2, LIE, 0.76, 0.16], [0.18, SCRATCH, 0.52, 0.1], [0.16, SCENT, 0.5, 0.1], [0.08], [0.14, SHAKE, 0.2, 0.05]],
  hang: [-0.72, 0.06, 0.34], low: 6, stalk: 0.46, shiver: 28, worry: 34, voice: 0.72, falls: FALLS, lies: 0.24, act, drop,
  fire: () => new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }),
  more(joint, { parts: p }) {
    p.lamp = joint(p.neck, HOUND.lamp, 'lamp');
    p.chain = [];
    for (let i = 0; i < 4; i++) p.chain.push(joint(i ? p.chain[i - 1] : p.neck, i ? [0, -HOUND.link, 0] : HOUND.chain, i < 3 ? 'chain' : 'chainEnd'));
    p.pall = [1, -1].map((side) => joint(p.loin, [side * HOUND.pall[0], HOUND.pall[1], HOUND.pall[2]], side > 0 ? 'pallL' : 'pallR'));
    p.strikers.push({ node: p.chain[3], kind: 'claw' });
  },
};
export const buildGloamhound = () => buildWolf(GLOAMHOUND);
export const { animate, dead } = driveWolf({ warn: (w) => [0.008 + w * 0.006, 0.05 + w * 0.03, 0.025 + w * 0.015], turns: [MORROW.hide, MORROW.hideLo, MORROW.bone, MORROW.fire, MORROW.mist], falls: FALLS });
