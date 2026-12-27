import * as THREE from 'three';
import { CYCLOPS_KING, CYCLOPS_KING_COOLDOWN, CYCLOPS_KING_RAGE, CYCLOPS_KING_RING, CYCLOPS_KING_SCALE, CYCLOPS_KING_SKILLS, OGRE, inTitanFold } from '../data/cyclopsKing.js';
import { makeAreaBoss } from './areaBossAI.js';
import { rigPose } from './bossSpecials.js';
import { buildCyclopsKing, urgothTrack } from './cyclopsKing.js';
import { fallMan, poseMan } from './man.js';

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
const _eye = new THREE.Vector3();
const EYE = [OGRE.eye, OGRE.eyeHi, OGRE.eyeDeep, 0xffffff];

const boss = makeAreaBoss({
  type: 'cyclopsking',
  // Level 200: above Black Rock (hp 4000, dmg 15). Bigger and a little slower, and every blow is heavier.
  def: { name: 'Urgoth, the Cyclops King', hp: 4600, radius: 2.3, speed: 3.1, dmg: 16, gold: [1700, 2300], aggro: 30, build: buildCyclopsKing },
  fx: {
    spark: [0xf2e6cc, OGRE.dust, 0xffffff],
    burst: [OGRE.skin, OGRE.hide, OGRE.bone],
    death: [OGRE.skinDeep, OGRE.hide, OGRE.bone, OGRE.rock, 0xffffff],
    plateY: 10.2,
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
  pal: { tele: 0xffb347, glow: DUST, debris: STONE, dust: OGRE.dust, arc: { color: OGRE.dust, hot: 0xfff6e0 }, beam: OGRE.eyeDeep, flare: [0.34, 0.2, 0.05] },
  body: {
    pose(p, { dt, t, ctx, atk, s, windS }, m) {
      // He covers the length of the cave faster than legs like his can: his feet skid.
      m.model.walk.give = atk === 'charge' ? 0.3 : 1;
      m.throwTo = CYCLOPS_KING_SKILLS.rockthrow.off / (m.baseScale || CYCLOPS_KING_SCALE);
      poseMan(m, dt, { t, hk: ctx.hk, look: ctx.lookSm, s: atk ? s : null, wind: windS, blow: atk, track: (stand) => rigPose(m, stand) || (atk && urgothTrack(stand, s, windS, atk)) });
      return { rootY: 0, level: true };
    },
    dead(m, dt, c) {
      const o = m.obj;
      o.position.set(m.x, m.y, m.z);
      o.rotation.set(0, m.yaw, 0);
      fallMan(m, dt, c.u, m.deadSide || 1);
      m.model.mat.emissive.setRGB(0, 0, 0);
    },
  },
  // Where the eye is as he bends over the line it burns.
  head: { fwd: 0.57, up: 1.25 },
  live(m, { g, enraged, windAs, hitAs, t }) {
    // Once enraged the eye throws sparks, and it pours them through the gaze.
    if (!enraged && windAs !== 'beam') return;
    const at = m.model.parts.eye.getWorldPosition(_eye);
    if (Math.sin(t * 40) > (windAs === 'beam' || hitAs === 'beam' ? -0.4 : 0.6)) g.fx.emit(at.x + (Math.random() - 0.5) * 0.5, at.y + 0.5, at.z + (Math.random() - 0.5) * 0.5, 0, 1.6 + Math.random(), 0, EYE[(Math.random() * 4) | 0], 0.1, 0.5, -0.6);
  },
});

export const { TYPES, DEFS, FX, busy, holdsWarn, think, animate, dead, serverState } = boss;
/** The poses keep the blow's own time (src/entities/strokes.js). */
export const LEAD = 0;
export const cyclopsKingState = serverState;
