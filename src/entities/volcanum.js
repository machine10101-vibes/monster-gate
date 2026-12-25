import * as THREE from 'three';
import { VOLCANUM, volcanumForm } from './volcanumForm.js';
import { buildDragon, litFrom } from './dragonBody.js';
import { BLOWS, HOW, STAND, WAYS } from './dragonMoves.js';
import { monsterEvents } from './monsterDice.js';
import { mouthOf, roar } from './volcanumAI.js';

/**
 * Volcanum, the dragon of Cinderfall. His pieces are carved in src/entities/volcanumForm.js and hung together in
 * src/entities/dragonBody.js; here is what is his own in how he moves (src/entities/dragonMoves.js), beside the
 * Darksycle Dragon who moves by the same rules: slower and heavier, his weight rolling from foot to foot, and a fire in
 * him that beats like a heart and climbs his throat when he draws breath.
 */
const { sin, cos, max, min } = Math;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const TAU = Math.PI * 2;
/** The way his fire goes, from the furnace to the jaws. */
const FLUE = ['chest', 'neck0', 'neck1', 'neck2', 'neck3', 'neck4', 'head', 'jaw'];

const FIRE_WAYS = {
  ...WAYS,
  stand: { ...STAND, y: 1, jaw: 0.05, up: 0.05 },
  breath: 1.05, stride: 1.12, sway: 1.45,
  hunt: { y: 1.7, coil: 0.12, reach: 0.34, high: 0.8, fold: 0, beat: 0.36, rate: 2.2 },
  fly: 4.5, climb: 6.2, soar: 0.55, fury: 1.2,
  own: { slash: ['slam', 0.42], tail: ['lash', 0.5], breath: ['spit', 0.85] },
  blows: {
    ...BLOWS,
    // His neck is short: he goes in with the whole of his chest behind the jaws.
    bite: [
      { y: -1.2, lean: -0.14, chX: -0.12, coil: 0.9, reach: 0, up: -0.3, jaw: 0.5, fold: 0.05, high: 1, lift: 0.26, tail: 0.08 },
      { y: -2.6, lean: 0.2, chX: 0.16, coil: -0.35, reach: 0.72, up: 0.12, jaw: 0.02, fold: 0.42, high: 0.4, lift: -0.08, tail: 0.12 },
    ],
    slam: [
      { y: 1.4, lean: -0.72, chX: -0.08, coil: 0.5, up: -0.34, jaw: 0.75, fold: 0, high: 0.75, lift: 0.5, tail: 0.19, fore: 1, fy: -11.4, fz: 7 },
      { y: -4, lean: 0.17, chX: 0.07, coil: -0.1, reach: 0.6, up: -0.2, jaw: 0.7, fold: 0.04, high: 0, lift: -0.55, tail: 0.08, fore: 0, fy: -15, fz: 4 },
    ],
    // Drawing breath: back on his haunches, his chest thrown out and both wings up behind it.
    spit: [
      { y: -1, lean: -0.2, chX: -0.14, coil: 1, up: -0.3, jaw: 0.16, fold: 0, high: 1, lift: 0.36, tail: 0.1 },
      { y: -2.2, lean: 0.14, chX: 0.12, coil: -0.35, reach: 0.7, up: -0.1, jaw: 0.84, fold: 0.06, high: 0.35, lift: -0.16, tail: 0.06 },
    ],
  },
  how: { ...HOW, slam: { ...HOW.slam, hold: 0.42 } },
  /** Pouring it out, and raking it from side to side (src/entities/volcanumAI.js, fireStream). */
  pour(m, t) {
    const rake = sin(m.t * 3.4);
    return { y: -2, lean: 0.12, chX: 0.1, coil: -0.3, reach: 0.66, up: -0.1 + sin(t * 28) * 0.02, jaw: 0.84 + sin(t * 34) * 0.04, nY: rake * 0.5, look: rake * 0.2, fold: 0, high: 0.62, lift: 0.1, tail: 0.08 };
  },
  /** First sight of a hunter: World 1 only says that he has given chase. */
  wakes(m, g) {
    const P = g?.player?.pos;
    // Heard and felt only by those who are there.
    if (P && Math.hypot(P.x - m.x, P.z - m.z) < 60) roar(m, g);
    else m.roarT = 1.25;
  },
  light(m, p, { gather, t }) {
    // Twice, and a rest: a heart, felt a moment later the further it is from the furnace.
    const beat = (late) => max(0, sin(t * 2.4 - late)) ** 6 + 0.6 * max(0, sin(t * 2.4 - 0.55 - late)) ** 6;
    const roused = (m.enraged ? 0.16 : 0) + (m.roarT > 0 ? 0.25 : 0);
    const hot = m.state === 'breath' ? 1 : gather;
    const [hide, sail] = p.mats;
    hide.userData.glow.value = 0.34 + beat(0) * 0.16 + roused * 0.6 + hot * 0.5;
    sail.userData.glow.value = 0.5 + beat(0.5) * 0.14 + roused * 0.5 + hot * 0.2;
    p.hem.color.setScalar(min(1, 0.66 + beat(0.8) * 0.2 + roused + hot * 0.2));
    p.glowMats[0].color.setScalar(min(1, 0.7 + beat(0.6) * 0.22 + roused + hot * 0.12));
    // What he draws in climbs him a bone at a time, and stands in his open mouth.
    p.flue.forEach((f, i) => f.color.setScalar(min(1, 0.6 + beat(i * 0.09) * 0.24 + roused + 0.5 * clamp(hot * (FLUE.length + 1) - i, 0, 1))));
  },
  out(p, flick, dim) {
    p.mats[0].userData.glow.value = 0.02 + 0.5 * flick;
    p.mats[1].userData.glow.value = 0.04 + 0.4 * dim;
    // It sinks back the way it came, and the furnace is the last to go.
    p.flue.forEach((f, i) => f.color.setScalar(0.07 + 0.93 * flick * clamp(dim * 2.2 - i * 0.16, 0, 1)));
    p.glowMats[0].color.setScalar(0.07 + 0.8 * flick * dim);
    p.hem.color.setScalar(0.06 + 0.8 * dim);
  },
  /** Embers off his back, and out of the air to his mouth as he draws breath. */
  seen(m, { gather, aloft }) {
    const g = m.game;
    const [s, c] = [sin(m.yaw), cos(m.yaw)];
    const drawn = monsterEvents(m, 'gather', 44, gather > 0);
    if (gather > 0) {
      const { x, y, z } = mouthOf(m, 12);
      g.vfx.glowNow(x, y, z, 0xff6a12, 0.6 + gather * 3, 0.9);
      for (const { R } of drawn) {
        if (R() >= gather) continue;
        const a = R() * TAU;
        g.fx.emit(x + cos(a) * 1.2 * c, y + sin(a) * 1.2, z - cos(a) * 1.2 * s, -cos(a) * 2.6 * c, -sin(a) * 2.6, cos(a) * 2.6 * s, [0xff5a12, 0xffe08a][R() < 0.5 ? 0 : 1], 0.1, 0.4, 0);
      }
    }
    for (const { R } of monsterEvents(m, 'embers', aloft ? 22 : m.enraged ? 12 : 5, true)) {
      const [side, along] = [(R() - 0.5) * (aloft ? 9 : 2.6), (R() - 0.6) * 5.5];
      g.fx.emit(m.x + c * side + s * along, m.y + m.hover + 2.6 + R(), m.z - s * side + c * along, (R() - 0.5) * 0.5, aloft ? -0.9 : 0.8 + R() * 0.7, (R() - 0.5) * 0.5, [0xff5a12, 0xff9a2e, 0xffd070][Math.floor(R() * 3)], 0.07, 0.9, aloft ? 0 : -0.6);
    }
  },
  /** The ground gives under him. */
  tread(m, F, run) {
    const fx = m.game?.fx;
    fx?.dust?.(F.x, F.y + 0.06, F.z, 3, 1 + run * 0.4);
    fx?.dust?.(F.x, F.y + 0.05, F.z, 1, 0.7, 0xff6a12);
  },
};

export function buildVolcanumDragon() {
  const ember = (from, opts) => litFrom('r', 'b', from, 0.36, opts);
  return buildDragon({ form: volcanumForm(), frame: VOLCANUM, ways: FIRE_WAYS, flue: FLUE, hem: new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, side: THREE.DoubleSide }), hide: ember([0.09, 0.4]), sail: ember([0.06, 0.34], { side: THREE.DoubleSide }) });
}
