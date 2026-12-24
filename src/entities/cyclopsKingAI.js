import { CYCLOPS_KING, CYCLOPS_KING_COOLDOWN, CYCLOPS_KING_RAGE, CYCLOPS_KING_RING, CYCLOPS_KING_SCALE, OGRE, inTitanFold } from '../data/cyclopsKing.js';
import { makeAreaBoss } from './areaBossAI.js';
import { buildCyclopsKing } from './giantModel.js';

/**
 * Urgoth, the Cyclops King, before his hearth at the end of the Titan's Fold. He keeps to the middle of his cave
 * (CYCLOPS_KING_RING) and strikes with attacks that hit everyone in their area at once (src/data/cyclopsKing.js):
 * the oak comes down on the floor in front of him (clubfall), goes round in a flat arc (clubsweep), he puts his
 * head down and runs a line (charge), tears a boulder out of the floor and throws it (rockthrow), and stamps so the
 * floor heaves in a ring (stomp). Below half health his eye catches fire: windups are shorter, and what the eye
 * looks along burns (gaze).
 *
 * The brain and the strokes are the shared area boss's (src/entities/areaBossAI.js).
 */
const DUST = [OGRE.dust, OGRE.rockHi, OGRE.rock, 0xf2e6cc];
const STONE = [OGRE.rock, OGRE.rockHi, OGRE.rockDeep, OGRE.dust];
const EYE = [OGRE.eye, OGRE.eyeHi, OGRE.eyeDeep, 0xffffff];

const boss = makeAreaBoss({
  type: 'cyclopsking',
  // Level 200: above Black Rock (hp 4000, dmg 15). Bigger and a little slower, and every blow is heavier.
  def: { name: 'Urgoth, the Cyclops King', hp: 4600, radius: 2.3, speed: 3.1, dmg: 16, gold: [1700, 2300], aggro: 30, build: buildCyclopsKing },
  fx: {
    spark: [0xf2e6cc, OGRE.dust, 0xffffff],
    burst: [OGRE.skin, OGRE.hide, OGRE.bone],
    death: [OGRE.skinDeep, OGRE.hide, OGRE.bone, OGRE.rock, 0xffffff],
    plateY: 8.9,
    deathDur: 3.4,
    rageText: 'The Eye Burns!',
  },
  scale: CYCLOPS_KING_SCALE,
  kit: CYCLOPS_KING,
  ring: CYCLOPS_KING_RING,
  inside: inTitanFold,
  cooldown: CYCLOPS_KING_COOLDOWN,
  rage: CYCLOPS_KING_RAGE,
  roles: { clubfall: 'slam', clubsweep: 'sweep', charge: 'rush', rockthrow: 'throw', stomp: 'stomp', gaze: 'beam' },
  // A giant's blows raise dust and break stone; only his eye burns.
  pal: { tele: 0xffb347, glow: DUST, debris: STONE, dust: OGRE.dust, arc: { color: OGRE.dust, hot: 0xfff6e0 }, beam: OGRE.eyeDeep, flare: [1.2, 0.8, 0.2] },
  live(m, { g, enraged, windAs, hitAs, headPoint, t }) {
    // Once enraged the eye smokes with fire, and it blazes through the gaze.
    if (!enraged && windAs !== 'beam') return;
    const hp = headPoint(m);
    if (Math.sin(t * 40) > (windAs === 'beam' || hitAs === 'beam' ? -0.4 : 0.6)) g.fx.emit(hp.x + (Math.random() - 0.5) * 0.5, hp.y + 0.3, hp.z + (Math.random() - 0.5) * 0.5, 0, 1.6 + Math.random(), 0, EYE[(Math.random() * 4) | 0], 0.1, 0.5, -0.6);
  },
});

export const { TYPES, DEFS, FX, busy, holdsWarn, think, animate, dead, serverState } = boss;
/** The poses keep the blow's own time (src/entities/strokes.js). */
export const LEAD = 0;
export const cyclopsKingState = serverState;
