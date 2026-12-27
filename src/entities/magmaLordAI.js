import { MAGMA, MAGMA_LORD, MAGMA_LORD_COOLDOWN, MAGMA_LORD_RAGE, MAGMA_LORD_RING, MAGMA_LORD_SCALE, MAGMA_LORD_SKILLS, inEmberdeep } from '../data/magmaLord.js';
import { makeAreaBoss } from './areaBossAI.js';
import { soon } from './beastMoves.js';
import { rigPose } from './bossSpecials.js';
import { buildMagmaLord, lordTrack, subside } from './magmaLord.js';
import { poseMan } from './man.js';

/**
 * Kharzul, the Magma Lord, before his crucible at the end of the Emberdeep. He keeps to the middle of his hall
 * (MAGMA_LORD_RING) and strikes with attacks that hit everyone in their area at once (src/data/magmaLord.js): the
 * maul comes down on the floor in front of him (maulfall), goes round in a flat arc trailing fire (lavasweep), he
 * goes down the hall like a flow of lava (surge), scoops a ball of molten rock out of the floor and throws it
 * (meteor), and strikes the ground so fire bursts up in a ring (eruption). Below half health the mountain's fire
 * comes up through him: windups are shorter and he sends three rivers of fire across the hall (firestorm).
 *
 * The brain and the strokes are the shared area boss's (src/entities/areaBossAI.js).
 */
const FIRE = [MAGMA.fire, MAGMA.fireHi, MAGMA.fireDeep, MAGMA.white];
const SLAG = [MAGMA.crust, MAGMA.crustHi, MAGMA.fireDeep, MAGMA.crustDeep];

const boss = makeAreaBoss({
  type: 'magmalord',
  // Level 220: the last of the Casindora dens, above the Cyclops King (hp 4600, dmg 16).
  def: { name: 'Kharzul, the Magma Lord', hp: 5200, radius: 2.3, speed: 3.1, dmg: 17, gold: [2000, 2700], aggro: 30, build: buildMagmaLord },
  fx: {
    spark: [MAGMA.white, MAGMA.fire, 0xffffff],
    burst: [MAGMA.crust, MAGMA.fire, MAGMA.fireHi],
    death: [MAGMA.crustDeep, MAGMA.crustHi, MAGMA.fire, MAGMA.fireHi, MAGMA.white],
    plateY: 11.2,
    deathDur: 3.4,
    rageText: 'The Mountain Burns!',
  },
  scale: MAGMA_LORD_SCALE,
  kit: MAGMA_LORD,
  ring: MAGMA_LORD_RING,
  inside: inEmberdeep,
  cooldown: MAGMA_LORD_COOLDOWN,
  rage: MAGMA_LORD_RAGE,
  roles: { maulfall: 'slam', lavasweep: 'sweep', surge: 'rush', meteor: 'throw', eruption: 'stomp', firestorm: 'fan' },
  pal: { tele: MAGMA.fire, glow: FIRE, debris: SLAG, dust: MAGMA.ash, arc: { color: MAGMA.fire, hot: MAGMA.fireHi }, scorch: 0x160804, flare: [0.1, 0.03, 0.01] },
  body: {
    pose(p, { dt, t, ctx, atk, s, windS }, m) {
      // He covers the length of the hall faster than legs like his can: his feet skid, and go on skidding as he stops.
      const W = m.model.walk;
      W.give = atk === 'surge' ? 0.3 : W.give + (1 - W.give) * soon(dt, 5);
      m.throwTo = MAGMA_LORD_SKILLS.meteor.off / (m.baseScale || MAGMA_LORD_SCALE);
      poseMan(m, dt, { t, hk: ctx.hk, look: ctx.lookSm, s: atk ? s : null, wind: windS, blow: atk, track: (stand) => rigPose(m, stand) || (atk && lordTrack(stand, s, windS, atk)) });
      return { rootY: 0, level: true };
    },
    dead(m, dt, c) {
      const o = m.obj;
      o.position.set(m.x, m.y, m.z);
      o.rotation.set(0, m.yaw, 0);
      subside(m, dt, c.u, m.deadSide || 1);
      m.model.mat.emissive.setRGB(0, 0, 0);
    },
  },
});

export const { TYPES, DEFS, FX, busy, holdsWarn, think, animate, dead, serverState } = boss;
/** The poses keep the blow's own time (src/entities/strokes.js). */
export const LEAD = 0;
export const magmaLordState = serverState;
