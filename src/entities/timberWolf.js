import { TWOLF, timberWolfForm } from './timberWolfForm.js';
import { buildWolf, driveWolf } from './wolfRig.js';
import { ramp } from './beastMoves.js';

/**
 * The Timberfang Wolf: how the wolves' rig (src/entities/wolfRig.js) goes under the pack of the Northern Forest. It trots
 * with its back level and its tail hanging; on the hunt its head comes down in line with its spine, its hackles go up and
 * its tail stands straight out behind. It snaps and worries at what it has hold of; springs up and hangs on by its teeth;
 * or goes in under the guard with its head on one side for the back of a knee. Left alone it sits and howls, reads the
 * ground with its nose, and shakes out its coat.
 */

/* Its blows (what the numbers mean is in src/entities/wolfRig.js). */
const SNAP = [
  [-0.55, {}],
  [-0.24, { low: 0.4, fwd: -0.2, neck: -0.34, head: 0.34, jaw: 0.55, arch: 0.2 }, 'out'],
  [-0.12, { low: 0.46, fwd: -0.24, neck: -0.42, head: 0.36, jaw: 0.9, arch: 0.26 }],
  [-0.04, { low: 0.3, rear: 0.05, fwd: 0.2, neck: 0.02, head: -0.18, jaw: 1, arch: -0.1, Ry: 0.1, Rz: 0.16, Rt: -0.2 }, 'in'],
  [0.02, { low: 0.3, rear: 0.03, fwd: 0.36, neck: 0.2, head: -0.2, arch: -0.2, Rz: 0.28 }, 'lin'],
  [0.09, { low: 0.4, fwd: 0.3, neck: 0.26, head: -0.12, arch: 0.05, worry: 1, Rz: 0.28 }],
  [0.34, { low: 0.5, fwd: 0.12, neck: 0.3, head: -0.1, arch: 0.2, worry: 1, Rz: 0.24 }],
  [0.46, { low: 0.42, fwd: -0.04, neck: 0, head: 0.1, jaw: 0.6, Rz: 0.12 }, 'out'],
  [0.9, {}],
];
const SPRING = [
  [-0.55, { low: 0.4 }],
  [-0.36, { low: 0.95, fwd: -0.2, arch: 0.3, neck: 0.06, head: -0.04, jaw: 0.3 }, 'out'],
  [-0.27, { low: 1, fwd: -0.24, arch: 0.36, neck: 0.04, head: -0.04, jaw: 0.4 }],
  [-0.16, { rear: 0.5, fwd: 0, arch: -0.3, neck: -0.2, head: 0.1, jaw: 0.9, tail: 0.3, Lx: 0.04, Ly: 0.5, Lz: 0.24, Lt: -0.5, Rx: -0.04, Ry: 0.46, Rz: 0.2, Rt: -0.5, Hz: -0.34, Hy: 0.06, Ht: 0.8 }, 'out'],
  [-0.04, { rear: 0.62, fwd: 0.2, arch: -0.2, neck: -0.14, head: 0, jaw: 1, tail: 0.5, Lx: 0.04, Ly: 0.86, Lz: 0.5, Lt: -0.5, Rx: -0.04, Ry: 0.8, Rz: 0.46, Rt: -0.5, Hz: -0.12, Hy: 0.1, Ht: 0.6 }],
  [0.02, { rear: 0.62, fwd: 0.3, arch: -0.1, neck: 0.12, head: -0.1, tail: 0.4, Lx: 0.03, Ly: 0.8, Lz: 0.56, Lt: -0.2, Rx: -0.03, Ry: 0.72, Rz: 0.52, Rt: -0.2, Hz: 0.04 }, 'lin'],
  [0.24, { rear: 0.4, low: 0.1, fwd: 0.22, neck: 0.3, head: -0.1, worry: 0.9, twist: 0.12, tail: 0.1, Lx: 0.08, Ly: 0.42, Lz: 0.5, Lt: -0.2, Rx: 0, Ry: 0.3, Rz: 0.46, Rt: -0.2, Hz: 0.06 }],
  [0.36, { rear: 0.02, low: 0.5, fwd: 0.1, neck: 0.16, head: -0.04, jaw: 0.5, Lz: 0.2, Rz: 0.16 }, 'in'],
  [0.5, { low: 0.4, fwd: -0.02, neck: 0.04, jaw: 0.6 }, 'out'],
  [0.9, {}],
];
const UNDER = [
  [-0.55, {}],
  [-0.28, { low: 0.85, fwd: -0.16, twist: -0.24, neck: 0.16, head: -0.1, jaw: 0.35, arch: 0.2 }, 'out'],
  [-0.14, { low: 0.95, fwd: -0.18, twist: -0.34, neck: 0.14, head: -0.1, tilt: 0.2, jaw: 0.7, arch: 0.26 }],
  [-0.03, { low: 0.92, fwd: 0.24, twist: 0.12, roll: 0.06, neck: 0.3, head: -0.16, tilt: 0.7, jaw: 1, arch: -0.1, Lz: 0.24, Ly: 0.05 }, 'in'],
  [0.03, { low: 0.9, fwd: 0.38, twist: 0.3, roll: 0.1, neck: 0.32, head: -0.16, tilt: 0.86, arch: -0.16, Lz: 0.34 }, 'lin'],
  [0.12, { low: 0.9, fwd: 0.3, twist: 0.36, roll: 0.1, neck: 0.3, head: -0.12, tilt: 0.7, worry: 0.5, Lz: 0.32 }],
  [0.34, { low: 0.7, fwd: 0, twist: -0.3, roll: -0.05, neck: 0.16, tilt: 0.1, worry: 0.6, arch: 0.24, Lz: 0.14 }, 'out'],
  [0.46, { low: 0.5, fwd: -0.06, twist: -0.12, neck: 0, jaw: 0.6 }],
  [0.9, {}],
];

/** What it does with itself when there is nothing to hunt. */
const SIT = { sit: 1, howl: (u) => ramp(0.2, 0.27, u) * (1 - ramp(0.44, 0.52, u)) };
const SCENT = { low: 0.16, neck: 0.62, head: -0.12, scent: 1 };
const SHAKE = { low: 0.1, neck: 0.1, head: 0.06, shake: 1 };

const FALLS = 0.5;
export const TIMBER_WOLF = {
  form: timberWolfForm, frame: TWOLF, gait: { lift: 0.13, soft: 0.02, stride: 0.92, roll: 0.8 },
  ways: [SNAP, SPRING, UNDER], local: [SNAP, SPRING], fly: { way: SPRING, from: -0.25, to: 0.01, high: 0.2 },
  habits: [[0.34, SIT, 0.66, 0.1], [0.28, SCENT, 0.5, 0.1], [0.18], [0.2, SHAKE, 0.17, 0.05]],
  hang: [-1.02, -0.12, 0.3], low: 5.2, stalk: 0.42, shiver: 30, worry: 37, voice: 1, falls: FALLS, lies: 0.24,
};
export const buildTimberWolf = () => buildWolf(TIMBER_WOLF);
export const { animate, dead } = driveWolf({ warn: (w) => [0.1 + w * 0.04, 0.05, 0], turns: [0x8c8780, 0x34322f, 0xe8dfcf, 0xa8875e], falls: FALLS });
