import { MAGMA, MAGMA_LORD, MAGMA_LORD_COOLDOWN, MAGMA_LORD_RAGE, MAGMA_LORD_RING, MAGMA_LORD_SCALE, inEmberdeep } from '../data/magmaLord.js';
import { makeAreaBoss } from './areaBossAI.js';
import { buildMagmaLord } from './giantModel.js';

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
    plateY: 10.4,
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
  pal: { tele: MAGMA.fire, glow: FIRE, debris: SLAG, dust: MAGMA.ash, arc: { color: MAGMA.fire, hot: MAGMA.fireHi }, scorch: 0x160804, flare: [1.4, 0.5, 0] },
  live(m, { g, enraged, bodyPoint, t }) {
    // He burns: embers climb off his shoulders and his horns all the time, and thicker once the mountain burns.
    const k = MAGMA_LORD_SCALE;
    const n = enraged ? 3 : 1;
    if (Math.sin(t * 37) < 0.2) return;
    for (let i = 0; i < n; i++) {
      const side = Math.random() < 0.5 ? -1 : 1;
      const at = Math.random() < 0.6 ? bodyPoint(m, 0, 1.52 * k, side * 0.42 * k) : bodyPoint(m, 0, 1.95 * k, side * 0.16 * k);
      g.fx.emit(at.x + (Math.random() - 0.5) * 0.8, at.y, at.z + (Math.random() - 0.5) * 0.8, (Math.random() - 0.5) * 0.6, 1.6 + Math.random() * 1.6, (Math.random() - 0.5) * 0.6, FIRE[(Math.random() * 4) | 0], 0.11, 0.7, -0.8);
    }
  },
});

export const { TYPES, DEFS, FX, busy, holdsWarn, think, animate, dead, serverState } = boss;
/** The poses keep the blow's own time (src/entities/strokes.js). */
export const LEAD = 0;
export const magmaLordState = serverState;
