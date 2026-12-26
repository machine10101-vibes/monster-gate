import { SWOLF, snowWolfForm } from './snowWolfForm.js';
import { buildWolf, driveWolf } from './wolfRig.js';
import { clamp, ramp } from './beastMoves.js';
import { monsterDice, monsterEvents } from './monsterDice.js';
import { scatter, shock } from './impactFx.js';

/**
 * The Giant Snow Wolf: how the wolves' rig (src/entities/wolfRig.js) goes under a beast the size of a horse. It is slow to
 * start and hard to stop; it hunts with its head slung below its shoulders. It rends what it bites, comes down on it with
 * both forepaws so that the ice cracks, rakes it with a paw, or hooks it up on its fangs from below. Left alone it lies
 * down on the ice and keeps watch, throws back its head and howls frost, digs, or shakes the snow out of its coat.
 */
const { sin, cos, max, PI } = Math;
const FROST = [0xbfeaff, 0x7fd0ff, 0xffffff, 0xe6f9ff];

/* Its blows (what the numbers mean is in src/entities/wolfRig.js). */
const REND = [
  [-0.55, {}],
  [-0.3, { low: 0.42, fwd: -0.22, neck: -0.46, head: 0.3, jaw: 0.5, arch: 0.24 }, 'out'],
  [-0.13, { low: 0.5, fwd: -0.28, neck: -0.6, head: 0.34, jaw: 1, arch: 0.3 }],
  [-0.03, { low: 0.34, fwd: 0.24, neck: 0.2, head: -0.18, jaw: 1, arch: -0.12, Rz: 0.18, Ry: 0.08 }, 'in'],
  [0.03, { low: 0.46, fwd: 0.32, neck: 0.4, head: -0.16, arch: -0.2, tilt: 0.2, Rz: 0.3 }, 'lin'],
  [0.12, { low: 0.56, fwd: 0.32, neck: 0.4, head: -0.1, worry: 1, arch: 0.05, Rz: 0.3 }],
  [0.36, { low: 0.62, fwd: 0.1, neck: 0.3, head: -0.06, worry: 1, arch: 0.24, tilt: -0.1, Rz: 0.26 }],
  [0.52, { low: 0.3, fwd: 0, neck: -0.34, head: 0, jaw: 0.6, tilt: 0.24, arch: 0, Rz: 0.1 }, 'out'],
  [0.95, {}],
];
const CRUSH = [
  [-0.55, { low: 0.3 }],
  [-0.38, { low: 0.95, fwd: -0.26, arch: 0.32, neck: 0.08, jaw: 0.3 }, 'out'],
  [-0.19, { rear: 0.62, fwd: -0.06, arch: -0.26, neck: -0.08, head: 0.24, jaw: 0.7, tail: 0.4, Lx: 0.08, Ly: 0.66, Lz: 0.26, Lt: 0.5, Rx: -0.08, Ry: 0.56, Rz: 0.2, Rt: 0.5, Hy: 0.04 }, 'out'],
  [-0.09, { rear: 0.72, fwd: 0, arch: -0.2, neck: 0, head: 0.26, jaw: 1, tail: 0.5, Lx: 0.1, Ly: 0.96, Lz: 0.44, Lt: 0.1, Rx: -0.1, Ry: 0.9, Rz: 0.4, Rt: 0.1, Hy: 0.07 }],
  [0, { low: 0.4, fwd: 0.3, neck: 0.24, head: -0.1, jaw: 0.9, arch: 0.1, Lx: 0.06, Lz: 0.44, Rx: -0.06, Rz: 0.4 }, 'in'],
  [0.09, { low: 1, fwd: 0.34, neck: 0.34, head: -0.14, jaw: 0.5, arch: 0.3, Lx: 0.06, Lz: 0.44, Rx: -0.06, Rz: 0.4 }, 'out'],
  [0.36, { low: 0.8, fwd: 0.2, neck: 0.2, head: -0.1, jaw: 0.8, arch: 0.2, Lx: 0.04, Lz: 0.36, Rx: -0.04, Rz: 0.3 }],
  [0.95, {}],
];
const RAKE = [
  [-0.55, {}],
  [-0.3, { low: 0.3, rear: 0.1, fwd: -0.14, twist: -0.3, roll: 0.05, neck: -0.12, head: 0.16, jaw: 0.4, Rx: -0.16, Ry: 0.4, Rz: 0.12, Rt: 0.7 }, 'out'],
  [-0.13, { low: 0.34, rear: 0.14, fwd: -0.18, twist: -0.44, roll: 0.07, neck: -0.18, head: 0.2, jaw: 0.6, Rx: -0.3, Ry: 0.62, Rz: 0.1, Rt: 0.8 }],
  [-0.03, { low: 0.36, rear: 0.08, fwd: 0.18, twist: 0.08, neck: 0.06, jaw: 1, Rx: -0.12, Ry: 0.52, Rz: 0.62, Rt: -0.2 }, 'in'],
  [0.04, { low: 0.42, fwd: 0.26, twist: 0.36, roll: -0.07, neck: 0.1, jaw: 1, Rx: 0.24, Ry: 0.34, Rz: 0.62, Rt: 0.2 }, 'lin'],
  [0.15, { low: 0.5, fwd: 0.22, twist: 0.5, roll: -0.1, neck: 0.14, jaw: 0.8, Rx: 0.4, Ry: 0.14, Rz: 0.44, Rt: 0.6 }, 'out'],
  [0.36, { low: 0.4, fwd: 0.08, twist: 0.24, roll: -0.04, neck: 0, jaw: 0.6, Rx: 0.2, Rz: 0.24 }],
  [0.95, {}],
];
const HOOK = [
  [-0.55, {}],
  [-0.3, { low: 0.9, fwd: -0.2, twist: -0.16, neck: 0.34, head: -0.26, tilt: -0.24, jaw: 0.4, arch: 0.24, tail: 0.6 }, 'out'],
  [-0.13, { low: 1, fwd: -0.24, twist: -0.24, neck: 0.4, head: -0.3, tilt: -0.36, jaw: 0.9, arch: 0.3, tail: 0.8 }],
  [-0.02, { low: 0.62, fwd: 0.26, twist: 0.04, neck: 0.16, head: -0.34, tilt: 0.1, jaw: 1, arch: -0.1, tail: 0.5, Lz: 0.2, Ly: 0.05 }, 'in'],
  [0.06, { low: 0.2, fwd: 0.3, twist: 0.24, neck: -0.36, head: -0.34, tilt: 0.46, jaw: 0.5, arch: -0.3, Lz: 0.26 }, 'lin'],
  [0.2, { low: 0.1, fwd: 0.26, twist: 0.34, neck: -0.62, head: -0.16, tilt: 0.6, jaw: 0.3, arch: -0.24, worry: 0.3, tail: 0.3, Lz: 0.24 }, 'out'],
  [0.44, { low: 0.24, fwd: 0.04, twist: 0.06, neck: -0.2, tilt: 0.1, jaw: 0.6, Lz: 0.1 }],
  [0.95, {}],
];

/** Digging: how far through a stroke of its paw it is, as far as it is into the habit; below 0 when it is not at it. */
const dig = (u) => (u > 0.12 && u < 0.52 ? ((u - 0.12) * 10) % 1 : -1);
/** One stroke: up and out, down on the ice, and drawn back hard. */
const drag = (c) => (c < 0 ? 0 : c < 0.4 ? -0.12 + 0.44 * ramp(0, 0.36, c) : 0.32 - 0.44 * ramp(0.42, 0.8, c));
const DIG = {
  low: 0.3, neck: 0.5, head: -0.2, digs: 1,
  Rz: (u) => drag(dig(u)), Ry: (u) => (dig(u) < 0 ? 0 : 0.22 * sin(PI * clamp(dig(u) / 0.42, 0, 1))), Rt: (u) => (dig(u) > 0.4 ? 0.3 : 0),
};
const LIE = { lie: 1, neck: (u) => 0.16 + 0.34 * ramp(0.42, 0.56, u), head: (u) => -0.06 - 0.16 * ramp(0.42, 0.56, u) };
const HOWL = { low: 0.2, arch: -0.16, Lz: 0.1, Rz: -0.04, tail: 0.6, howl: (u) => ramp(0.12, 0.18, u) * (1 - ramp(0.42, 0.5, u)) };
const SCENT = { low: 0.2, neck: 0.6, head: -0.14, scent: 1 };
const SHAKE = { low: 0.14, neck: 0.12, head: 0.06, shake: 1 };

const _at = [0, 0, 0];
/** Where its muzzle is in the world, `far` units along it. */
function muzzle(m, far = 5) {
  const e = m.model.parts.jaw.matrixWorld.elements;
  for (let i = 0; i < 3; i++) _at[i] = e[12 + i] + e[8 + i] * far * 0.05;
  return _at;
}

/** What its blow does as it lands: ice off its fangs, or the floor cracked under its paws. */
function landed(m, way, dist) {
  const g = m.game;
  if (!g || m.dead) return;
  const size = m.baseScale || 1;
  const [s, c] = [sin(m.yaw), cos(m.yaw)];
  try {
    if (way === CRUSH) {
      const [x, z] = [m.x + s * 1.1 * size, m.z + c * 1.1 * size];
      shock(g, x, m.y, z, 0xcdeeff, 2.4);
      scatter(g, x, m.y + 0.3, z, FROST, 16, 4.2, 0.11, 0.7, 8, 3.6);
      g.audio?.tone?.(58, 0.3, 'square', 0.12, -24);
      if (dist < 12) g.shake?.(0.24);
    } else {
      const [x, y, z] = way === RAKE ? [m.x + s * 1.5 * size, m.y + 0.6 * size, m.z + c * 1.5 * size] : muzzle(m);
      scatter(g, x, y, z, FROST, 7, 2.8, 0.07, 0.45, 8, way === HOOK ? 3 : 1.2);
      if (dist < 8) g.shake?.(0.1);
    }
  } catch { /* node tests stub fx */ }
}

/** Its breath on the cold air, the snow that comes off it, and its blows landing. */
function act(m, { B, C, hit, P, t, sing, shook, dist, calm }) {
  const fx = m.game?.fx;
  if (hit && hit.s >= 0 && B.was < 0) landed(m, hit.way, dist);
  B.was = hit ? hit.s : 0;
  if (!fx?.emit || dist > 60) return;
  const size = m.baseScale || 1;
  const [s, c] = [sin(m.yaw), cos(m.yaw)];
  const open = hit && hit.s < 0 ? 1 : 0;
  for (const { R } of monsterEvents(m, 'breath', C.tired > 0.3 || !calm ? 3 : 1.2, !m.dead)) {
    const [x, y, z] = muzzle(m, 6);
    fx.emit(x, y, z, s * (0.7 + open), 0.25 + 0.2 * R(), c * (0.7 + open), 0xe6f4ff, 0.12 + 0.05 * R(), 0.8, -0.3);
  }
  // A howl goes up as frost.
  for (const { R } of monsterEvents(m, 'howl', 26, sing > 0.6)) {
    const [x, y, z] = muzzle(m, 6);
    fx.emit(x, y, z, s * 1.4 + (R() - 0.5) * 0.9, 2.2 + R(), c * 1.4 + (R() - 0.5) * 0.9, FROST[(R() * 4) | 0], 0.09 + 0.07 * R(), 0.9, -0.2);
  }
  for (const { R } of monsterEvents(m, 'snow', 44, shook > 0.35)) {
    const [along, side] = [(R() * 2.4 - 1) * size, R() < 0.5 ? -1 : 1];
    fx.emit(m.x + s * along + c * side * 0.3 * size, m.y + (1 + 0.5 * R()) * size, m.z + c * along - s * side * 0.3 * size, c * side * (1.4 + R() * 1.6), 0.8 + R() * 1.6, -s * side * (1.4 + R() * 1.6), 0xf4faff, 0.06 + 0.07 * R(), 0.7, 7);
  }
  // What it digs up goes out behind it.
  const drawn = max(0, P.digs || 0) > 0.5 && P.Rt > 0.1;
  for (const { R } of monsterEvents(m, 'digs', 24, drawn)) {
    fx.emit(m.x + s * 0.9 * size - c * 0.2 * size, m.y + 0.1, m.z + c * 0.9 * size + s * 0.2 * size, -s * (1.4 + R() * 2) + (R() - 0.5), 1.4 + R() * 1.6, -c * (1.4 + R() * 2) + (R() - 0.5), FROST[(R() * 4) | 0], 0.07 + 0.07 * R(), 0.6, 9);
  }
  void t;
}

const FALLS = 0.62;
export const SNOW_WOLF = {
  form: snowWolfForm, frame: SWOLF, gait: { lift: 0.11, soft: 0.03, stride: 1, roll: 0.7, hang: 0.3 },
  ways: [REND, CRUSH, RAKE, HOOK], local: [REND, CRUSH], fly: { way: CRUSH, from: -0.12, to: -0.02, high: 0.08 },
  habits: [[0.2, HOWL, 0.52, 0.12], [0.28, LIE, 0.8, 0.2], [0.14, DIG, 0.54, 0.1], [0.14, SCENT, 0.5, 0.1], [0.08], [0.16, SHAKE, 0.24, 0.05]],
  hang: [-0.8, -0.14, 0.34], low: 5.6, stalk: 0.5, shiver: 24, worry: 25, voice: 0.62, dust: 0xe8f2fa, falls: FALLS, lies: 0.38, act,
};
export const buildSnowWolf = () => buildWolf(SNOW_WOLF);
export const { animate, dead } = driveWolf({ warn: (w) => [0, 0.05 + w * 0.02, 0.13 + w * 0.05], turns: [0xf8fbff, 0xd6e6f4, 0x7d93ab, 0x7fd0ff], falls: FALLS });
