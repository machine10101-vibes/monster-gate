import { HELL, PIT_TYRANT, PIT_TYRANT_COOLDOWN, PIT_TYRANT_RAGE, PIT_TYRANT_RING, PIT_TYRANT_SCALE, inHellmaw } from '../data/pitTyrant.js';
import { makeAreaBoss } from './areaBossAI.js';
import { ease3 } from './beastMove.js';
import { buildPitTyrant } from './giantModel.js';
import { monsterEvents } from './monsterDice.js';

/**
 * Malzagoth, the Pit Tyrant, before the Pit Throne at the end of the Hellmaw. He keeps to the middle of his hall
 * (PIT_TYRANT_RING) and strikes with attacks that hit everyone in their area at once (src/data/pitTyrant.js): the
 * great sword comes down on the floor in front of him (hellcleave), goes round in a flat arc (reaping), he opens his
 * wings and comes down the hall behind his horns (wingrush), draws a ball of brimstone out of the air and throws it
 * (doomfall), and stamps so hellfire goes out in a ring (hoofquake). Below half health his windups are shorter and he
 * breathes three tongues of hellfire down the hall (hellbreath).
 *
 * The brain and the strokes are the shared area boss's (src/entities/areaBossAI.js); his wings and tail are his own.
 */
const FIRE = [HELL.fire, HELL.fireHi, HELL.fireDeep, HELL.white];
const RUBBLE = [HELL.horn, HELL.iron, HELL.fireDeep, HELL.smoke];

/** How far his wings are open in each part of an attack, 0 folded to 1 wide. */
const OPEN = { rush: [1, 1], hurl: [0.75, 0.9], stomp: [1, 0.55], breath: [1, 1], slam: [0.7, 0.35], sweep: [0.4, 0.6] };

/** Wings and tail. Folded, the hands of the wings hang down behind him like a cloak; they never touch the floor. */
function wingsAndTail(p, { dt, t, gait, c, windAs, hitAs, wk, sk, enraged, dead, k0 = 0, k1 = 0 }) {
  const want = dead ? 0.5 * k0 : windAs ? OPEN[windAs][0] * ease3(Math.min(1, wk * 1.8)) : hitAs ? OPEN[hitAs][1] : enraged ? 0.36 : 0.16;
  p.open = (p.open ?? 0.16) + (want - (p.open ?? 0.16)) * Math.min(1, dt * (hitAs ? 12 : 5));
  const f = p.open;
  // A slow beat when he stands, a hard one when he runs or stamps.
  const beat = dead ? 0 : hitAs === 'rush' ? Math.sin(t * 16) * 0.3 : hitAs === 'stomp' ? -Math.sin(sk * Math.PI) * 0.5 : Math.sin(t * 1.4) * 0.05 + Math.sin(c * 2) * 0.05 * gait;
  for (const w of p.wings) {
    const k = w.side;
    w.arm.rotation.set(0.12 - f * 0.1 - 0.5 * k1, k * (1.06 - f * 0.86), k * (0.1 * f + beat - 0.7 * k1));
    w.hand.rotation.set(0, k * (0.6 - f * 0.7), -k * (1.02 * (1 - f) - beat * 0.8 + 0.3 * k1));
  }
  p.tail.forEach((g, i) => {
    const lift = [0.42, 0.1, -0.06, -0.22][i];
    const sway = dead ? 0 : Math.sin(t * (1.1 + (enraged ? 0.7 : 0)) - i * 0.8) * (0.1 + i * 0.05) + Math.sin(c - i * 0.7) * 0.09 * gait;
    const whip = hitAs === 'sweep' ? Math.sin(sk * Math.PI) * 0.4 : 0;
    g.rotation.set(dead ? 0.3 * k1 * (i ? -0.2 : 1) : (hitAs === 'rush' || windAs === 'rush' ? 0.24 : 0) + lift, sway + whip, 0);
  });
}

const boss = makeAreaBoss({
  type: 'pittyrant',
  // Level 245: the strongest thing under Casindora, above the Magma Lord (hp 5200, dmg 17).
  def: { name: 'Malzagoth, the Pit Tyrant', hp: 5900, radius: 2.5, speed: 3.2, dmg: 18, gold: [2300, 3100], aggro: 31, build: buildPitTyrant },
  fx: {
    spark: [HELL.white, HELL.fire, 0xffffff],
    burst: [HELL.hide, HELL.fire, HELL.fireHi],
    death: [HELL.hideDeep, HELL.hide, HELL.fire, HELL.fireHi, HELL.white],
    plateY: 12.4,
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
  pal: { tele: HELL.fire, glow: FIRE, debris: RUBBLE, dust: HELL.ash, arc: { color: HELL.fire, hot: HELL.fireHi }, scorch: 0x14040a, beam: HELL.fire, flare: [0.34, 0.02, 0.035] },
  ends: { slam: { rb: -0.1 }, stomp: { rb: 0.5 } },
  head: { fwd: 0.3, up: 1.62 },
  extra: wingsAndTail,
  live(m, { g, enraged, bodyPoint }) {
    // Hellfire climbs out of his crown all the time, and out of his chest too once the pit opens.
    const k = PIT_TYRANT_SCALE;
    for (const { R } of monsterEvents(m, 'crown', enraged ? 26 : 13)) {
      const chest = enraged && R() < 0.4;
      const at = chest ? bodyPoint(m, 0.3 * k, 1.2 * k, (R() - 0.5) * 0.4 * k) : bodyPoint(m, 0, 2.05 * k, (R() - 0.5) * 0.5 * k);
      g.fx.emit(at.x + (R() - 0.5) * 0.6, at.y, at.z + (R() - 0.5) * 0.6, (R() - 0.5) * 0.6, 1.4 + R() * 1.8, (R() - 0.5) * 0.6, FIRE[(R() * 4) | 0], 0.11, 0.75, -0.8);
    }
  },
});

export const { TYPES, DEFS, FX, busy, holdsWarn, think, animate, dead, serverState } = boss;
/** The poses keep the blow's own time (src/entities/strokes.js). */
export const LEAD = 0;
export const pitTyrantState = serverState;
