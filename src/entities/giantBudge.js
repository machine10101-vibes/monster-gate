import * as THREE from 'three';
import { GIANT_BUDGE_FRAME, giantBudgeForm } from './giantBudgeForm.js';
import { buildDragon, litFrom } from './dragonBody.js';
import { BLOWS, HOW, STAND, WAYS } from './dragonMoves.js';
import { monsterEvents } from './monsterDice.js';
import { giantBudgeCall } from './giantBudgeAI.js';

/**
 * The Giant Budge Dragon of the Budge Nest. Her pieces are carved in src/entities/giantBudgeForm.js and hung together in
 * src/entities/dragonBody.js; here is what is her own in how she moves (src/entities/dragonMoves.js), beside the
 * Darksycle Dragon and Volcanum who move by the same rules: old, broad and in no hurry, her whole weight rolling from
 * side to side as she walks; and the sap in her that quickens when she is roused.
 */
const { sin, cos, min } = Math;

const NEST_WAYS = {
  ...WAYS,
  stand: { ...STAND, y: 0.6, up: 0.03, jaw: 0.1, fold: 0.8 },
  breath: 0.98, stride: 0.82, sway: 1.8, wince: 0.09,
  hunt: { y: 1.1, coil: 0.16, reach: 0.26, high: 0.76, fold: 0, beat: 0.36, rate: 2 },
  // Her attacks by the names World 1 gives them (src/data/giantBudge.js).
  named: { sweep: 'lash', gust: 'gust', slam: 'slam', attack: 'slam' },
  blows: {
    ...BLOWS,
    // The tail wound up round her flank, low on her feet, and then all the way round with it, still coiled: it is
    // ten metres long, and World 1 has the sweep strike no further than five and a half.
    lash: [
      { y: -2.8, lean: 0.05, chY: -0.26, coil: 0.5, nY: -0.5, up: -0.05, jaw: 0.4, fold: 0.3, high: 0.62, lift: 0.12, tail: 0.08, curl: -1.8 },
      { y: -2.4, lean: 0.08, coil: 0.2, reach: 0.1, jaw: 0.62, fold: 0.16, high: 0.1, lift: 0.1, tail: 0.05, curl: -4.2 },
    ],
    // Up on her haunches with her wings drawn back; then beat after beat of them thrown out ahead of her.
    gust: [
      { y: 0.4, lean: -0.5, chX: -0.1, coil: 0.55, up: -0.26, jaw: 0.3, fold: 0, high: 0.5, lift: 0.5, tail: 0.13, fore: 1, fy: -9.6, fz: 5.6 },
      { y: -0.6, lean: -0.34, chX: 0.1, coil: -0.05, reach: 0.4, up: -0.04, jaw: 0.72, fold: 0, high: 0, lift: 0.1, tail: 0.11, fore: 1, fy: -9.6, fz: 4.4 },
    ],
    slam: [
      { y: 1, lean: -0.74, chX: -0.08, coil: 0.5, up: -0.34, jaw: 0.75, fold: 0, high: 0.75, lift: 0.5, tail: 0.18, fore: 1, fy: -9.8, fz: 6.4 },
      { y: -4.2, lean: 0.17, chX: 0.07, coil: -0.1, reach: 0.6, up: -0.2, jaw: 0.72, fold: 0.04, high: 0, lift: -0.55, tail: 0.1, fore: 0, fy: -13, fz: 4 },
    ],
  },
  how: { ...HOW, lash: { ...HOW.lash, hold: 0.44 }, slam: { ...HOW.slam, swing: 0.22, hold: 0.44 }, gust: { swing: 0.2, late: 0, past: 0.04, hold: 0.5, back: 0.55 } },
  /** First sight of a hunter: World 1 only says that she has given chase. */
  wakes: giantBudgeCall,
  /** Her sap: slow while she rests, quick and bright when she is hurt or about to strike. */
  light(m, p, { breath, strain, t }) {
    const roused = (m.enraged ? 0.2 + 0.1 * sin(t * 5) : 0) + (m.roarT > 0 ? 0.24 : 0) + strain * 0.26;
    p.mats[0].userData.glow.value = 0.24 + breath * 0.05 + roused * 0.6;
    p.mats[1].userData.glow.value = 0.14 + roused * 0.22;
    p.glowMats[0].color.setScalar(min(1.15, 0.74 + breath * 0.12 + roused));
  },
  out(p, flick, dim) {
    p.mats[0].userData.glow.value = 0.24 * flick;
    p.mats[1].userData.glow.value = 0.14 * dim;
    p.glowMats[0].color.setScalar(0.06 + 0.9 * flick * dim);
  },
  /** Pollen off the moss, and a leaf or two when she beats her wings. */
  seen(m) {
    const fx = m.game?.fx;
    const roused = m.state !== 'idle' && m.state !== 'wander';
    const [s, c] = [sin(m.yaw), cos(m.yaw)];
    for (const { R } of monsterEvents(m, 'pollen', m.enraged ? 9 : 4, true)) {
      const [side, along] = [(R() - 0.5) * 3.2, (R() - 0.55) * 4];
      const leaf = roused && R() < 0.3;
      fx?.emit?.(m.x + c * side + s * along, m.y + 3 + R() * 0.8, m.z - s * side + c * along, (R() - 0.5) * 0.7, leaf ? -0.3 : 0.25 + R() * 0.3, (R() - 0.5) * 0.7, leaf ? [0xa8433a, 0xdc7f3c, 0x7ba53c][Math.floor(R() * 3)] : [0xb4ff6a, 0xf0ffb0][R() < 0.5 ? 0 : 1], leaf ? 0.09 : 0.045, leaf ? 1.5 : 1.9, leaf ? 0.5 : -0.05);
    }
  },
  /** The nest shakes a little at every step. */
  tread(m, F, run) {
    const g = m.game;
    g?.fx?.dust?.(F.x, F.y + 0.06, F.z, 3, 0.9 + run * 0.4);
    const P = g?.player?.pos;
    if (P && Math.hypot(P.x - m.x, P.z - m.z) < 8) g.shake?.(0.02);
  },
};

export function buildGiantBudgeDragon() {
  // Only the brightest of her greens give back light, where the sap runs close under them; and the reds of her wings.
  return buildDragon({ form: giantBudgeForm(), frame: GIANT_BUDGE_FRAME, ways: NEST_WAYS, hide: litFrom('g', 'r', [0.3, 0.56], 0.24), sail: litFrom('r', 'b', [0.1, 0.5], 0.14, { side: THREE.DoubleSide }) });
}
