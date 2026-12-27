import { HELL, PIT_TYRANT, PIT_TYRANT_COOLDOWN, PIT_TYRANT_RAGE, PIT_TYRANT_RING, PIT_TYRANT_SCALE, PIT_TYRANT_SKILLS, inHellmaw } from '../data/pitTyrant.js';
import { makeAreaBoss } from './areaBossAI.js';
import { soon } from './beastMoves.js';
import { rigPose } from './bossSpecials.js';
import { poseMan } from './man.js';
import { DOWN, buildPitTyrant, sealed, tyrantTrack } from './pitTyrant.js';

/**
 * Malzagoth, the Pit Tyrant, before the Pit Throne at the end of the Hellmaw. He keeps to the middle of his hall
 * (PIT_TYRANT_RING) and strikes with attacks that hit everyone in their area at once (src/data/pitTyrant.js): the
 * great sword comes down on the floor in front of him (hellcleave), goes round in a flat arc (reaping), he opens his
 * wings and comes down the hall behind his horns (wingrush), draws a ball of brimstone out of the air and throws it
 * (doomfall), and stamps so hellfire goes out in a ring (hoofquake). Below half health his windups are shorter and he
 * breathes three tongues of hellfire down the hall (hellbreath).
 *
 * The brain is the shared area boss's (src/entities/areaBossAI.js); how he moves is his own (src/entities/pitTyrant.js).
 */
const FIRE = [HELL.fire, HELL.fireHi, HELL.fireDeep, HELL.white];
const RUBBLE = [HELL.horn, HELL.iron, HELL.fireDeep, HELL.smoke];

const boss = makeAreaBoss({
  type: 'pittyrant',
  // Level 245: the strongest thing under Casindora, above the Magma Lord (hp 5200, dmg 17).
  def: { name: 'Malzagoth, the Pit Tyrant', hp: 5900, radius: 2.5, speed: 3.2, dmg: 18, gold: [2300, 3100], aggro: 31, build: buildPitTyrant },
  fx: {
    spark: [HELL.white, HELL.fire, 0xffffff],
    burst: [HELL.hide, HELL.fire, HELL.fireHi],
    death: [HELL.hideDeep, HELL.hide, HELL.fire, HELL.fireHi, HELL.white],
    plateY: 13.7,
    deathDur: 3.4,
    rageText: 'The Pit Opens!',
  },
  scale: PIT_TYRANT_SCALE,
  kit: PIT_TYRANT,
  ring: PIT_TYRANT_RING,
  inside: inHellmaw,
  cooldown: PIT_TYRANT_COOLDOWN,
  rage: PIT_TYRANT_RAGE,
  roles: { hellcleave: 'slam', reaping: 'sweep', wingrush: 'rush', doomfall: 'hurl', hoofquake: 'stomp', hellbreath: 'breath' },
  pal: { tele: HELL.fire, glow: FIRE, debris: RUBBLE, dust: HELL.ash, arc: { color: HELL.fire, hot: HELL.fireHi }, scorch: 0x14040a, beam: HELL.fire, flare: [0.1, 0.008, 0.012] },
  head: { fwd: 0.62, up: 1.86 },
  body: {
    gone: DOWN.gone,
    pose(p, { dt, t, ctx, atk, s, windS }, m) {
      // He is half in the air as he comes down the hall: his hooves skid.
      const W = m.model.walk;
      W.give = atk === 'wingrush' ? 0.3 : W.give + (1 - W.give) * soon(dt, 5);
      m.throwTo = PIT_TYRANT_SKILLS.doomfall.off / (m.baseScale || PIT_TYRANT_SCALE);
      poseMan(m, dt, { t, hk: ctx.hk, look: ctx.lookSm, s: atk ? s : null, wind: windS, blow: atk, track: (stand) => rigPose(m, stand) || (atk && tyrantTrack(stand, s, windS, atk)) });
      return { rootY: 0, level: true };
    },
    dead(m, dt, c) {
      const o = m.obj;
      o.position.set(m.x, m.y, m.z);
      o.rotation.set(0, m.yaw, 0);
      sealed(m, dt, c.u, m.deadSide || 1);
      m.model.mat.emissive.setRGB(0, 0, 0);
    },
  },
});

export const { TYPES, DEFS, FX, busy, holdsWarn, think, animate, dead, serverState } = boss;
/** The poses keep the blow's own time (src/entities/strokes.js). */
export const LEAD = 0;
export const pitTyrantState = serverState;
