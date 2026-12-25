import * as THREE from 'three';
import { budgeForm } from './budgeForm.js';
import { buildDragon, litFrom } from './dragonBody.js';
import { BLOWS, HOW, STAND, WAYS } from './dragonMoves.js';

/**
 * The Budge Dragon (its pieces: src/entities/budgeForm.js), hung together and moved as its mother and the other dragons
 * are (src/entities/dragonBody.js, src/entities/dragonMoves.js), but like the young thing it is: quick on its feet, its
 * wings working away at a flight they are not strong enough for, and everything it does done with the whole of itself.
 */
const { max, min, sin } = Math;

const YOUNG = {
  ...WAYS,
  stand: { ...STAND, y: 0.3, up: 0.02, jaw: 0.05, fold: 0.9 },
  breath: 2.1, stride: 0.31, stay: [0.64, 0.5], trail: [-1, -1.1], lifts: 0.7, sway: 0.75, wince: 0.06,
  hunt: { y: -0.6, coil: 0.06, reach: 0.34, high: 0.5, fold: 0.06, beat: 0.62, rate: 9 },
  blows: {
    ...BLOWS,
    // Down on its forefeet with its neck drawn in; then out after its own jaws.
    bite: [
      { y: -1.6, lean: 0.1, chX: -0.16, coil: 0.8, reach: -0.1, up: -0.24, jaw: 0.5, fold: 0.05, high: 0.9, lift: 0.25, tail: 0.1 },
      { y: -0.7, lean: 0.02, chX: 0.1, coil: -0.45, reach: 0.9, up: 0.1, jaw: 0.02, fold: 0.45, high: 0.35, lift: -0.05, tail: 0.02 },
    ],
    // It has not got the weight for it, but it has seen its mother do it.
    lash: [
      { y: -1.7, lean: 0.04, chY: -0.26, coil: 0.4, nY: -0.5, up: -0.05, jaw: 0.35, fold: 0.3, high: 0.6, lift: 0.12, tail: 0.1 },
      { y: -1.4, lean: 0.07, coil: 0, reach: 0.3, jaw: 0.62, fold: 0.2, high: 0.1, lift: 0.1, tail: 0.06 },
    ],
    // Up on its hind legs, pawing, and down on what it wants with both forefeet.
    slam: [
      { y: 1, lean: -0.78, chX: -0.08, coil: 0.35, up: -0.2, jaw: 0.6, fold: 0, high: 0.7, lift: 0.5, tail: 0.2, fore: 1, fy: -6.8, fz: 4.6 },
      { y: -2.3, lean: 0.16, chX: 0.08, coil: -0.15, reach: 0.6, up: -0.06, jaw: 0.7, fold: 0.04, high: 0, lift: -0.5, tail: 0.05, fore: 0, fy: -9.8, fz: 3.4 },
    ],
    spit: [
      { y: -0.5, lean: -0.14, chX: -0.14, coil: 0.8, up: -0.3, jaw: 0.4, fold: 0, high: 0.9, lift: 0.3, tail: 0.08 },
      { y: -1.2, lean: 0.12, chX: 0.1, coil: -0.35, reach: 0.65, up: -0.02, jaw: 0.8, fold: 0.1, high: 0.2, lift: -0.2, tail: 0.03 },
    ],
  },
  how: { ...HOW, bite: { swing: 0.12, past: 0.12, hold: 0.18 }, slam: { ...HOW.slam, swing: 0.17, hold: 0.26 } },
  // Its feet as it spins on them.
  spun: { fy: -9.8, fz: 0.4, hy: -9.4, hz: 1 },
  own: { bite: ['bite', 0.34], spit: ['spit', 0.75] }, fury: 1.3,
  light(m, p, { breath, gather, strain, t }) {
    p.mats[0].userData.glow.value = 0.12 + strain * 0.1;
    p.mats[1].userData.glow.value = 0.12 + strain * 0.2 + breath * 0.02;
    p.glowMats[0].color.setScalar(min(1.1, 0.82 + breath * 0.06 + max(strain, gather) * (0.24 + 0.08 * sin(t * 30))));
  },
  out(p, flick, dim) {
    p.mats[0].userData.glow.value = 0.12 * flick;
    p.mats[1].userData.glow.value = 0.12 * dim;
    p.glowMats[0].color.setScalar(0.06 + 0.9 * flick * dim);
  },
  tread: (m, F, run) => run > 0.4 && m.game?.fx?.dust?.(F.x, F.y + 0.04, F.z, 1, 0.4 + run * 0.2),
};

export function buildBudgeDragon() {
  const form = budgeForm('green');
  return buildDragon({ form, frame: form.frame, ways: YOUNG, hide: litFrom('g', 'r', [0.34, 0.6], 0.12), sail: litFrom('g', 'r', [0.1, 0.5], 0.12, { side: THREE.DoubleSide }) });
}
