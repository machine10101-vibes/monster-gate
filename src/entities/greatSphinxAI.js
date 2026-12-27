import { GREAT_SPHINX, GREAT_SPHINX_COOLDOWN, GREAT_SPHINX_RAGE, GREAT_SPHINX_RING, GREAT_SPHINX_SCALE, SUN, inRiddleTomb } from '../data/greatSphinx.js';
import { makeAreaBoss } from './areaBossAI.js';
import { monsterEvents } from './monsterDice.js';
import { scatter } from './impactFx.js';
import { DOWN, blowsAway, buildGreatSphinx, placeObelisk, poseSphinx, toStone } from './sphinx.js';

/**
 * Ankharet, the Great Sphinx, before her dais at the end of the Tomb of Riddles. She keeps to the middle of her hall
 * (GREAT_SPHINX_RING) and strikes with attacks that hit everyone in their area at once (src/data/greatSphinx.js): a
 * forepaw comes down in front of her (pawfall), both rake across (clawrend), she springs down the hall (pounce), looks
 * up and an obelisk falls (obeliskfall), and comes down off her hind legs so the light goes out from under her in a ring
 * (sunstamp). Below half health the sun stands behind her head, her windups are shorter, and she opens her eyes (sungaze).
 *
 * The brain is the shared area boss's (src/entities/areaBossAI.js); how she moves is her own (src/entities/sphinx.js).
 * With nobody to ask, she lies with her paws out in front of her.
 */
const LIGHT = [SUN.sun, SUN.sunHi, SUN.sunDeep, SUN.white];
const STONE = [SUN.sand, SUN.sandDeep, SUN.gold, SUN.linenDeep];

function pose(p, { dt, t, ctx }, m) {
  const { rootY, hit } = poseSphinx(m, dt, { t, hk: ctx.hk, look: ctx.lookSm });
  placeObelisk(m, hit, t);
  return { rootY, rootX: 0 };
}

/** She lies down where she is, and is stone, and then sand. */
function dead(m, dt, c, { safe, sfx, fl }) {
  const g = m.game;
  m.obj.position.set(m.x, m.y, m.z);
  m.obj.rotation.set(0, m.yaw, 0);
  const how = toStone(m, dt, c.u);
  m.model.mat.emissive.setRGB(0, 0, 0);
  safe(() => blowsAway(m, how));
  if (!fl.bossFell && c.u > DOWN.laid - 0.2) {
    fl.bossFell = true;
    safe(() => {
      for (let i = 0; i < 8; i++) g.fx.dust(m.x + Math.sin(i * 0.8) * 4, m.y, m.z + Math.cos(i * 0.8) * 4, 4, 2, SUN.sand);
      g.shake(0.4);
      sfx(g, 60, 1, 'triangle', 0.2, -16);
    });
  }
  if (!fl.bossStone && c.u > DOWN.set) {
    fl.bossStone = true;
    safe(() => {
      scatter(g, m.x + Math.sin(m.yaw) * 3, m.y + 7, m.z + Math.cos(m.yaw) * 3, LIGHT, 26, 3, 0.12, 1.1, 1, 2);
      sfx(g, 44, 0.7, 'square', 0.16, -8);
    });
  }
}

const boss = makeAreaBoss({
  type: 'greatsphinx',
  // Level 230: above the Magma Lord (hp 5200, dmg 17) and below the Pit Tyrant.
  def: { name: 'Ankharet, the Great Sphinx', hp: 5500, radius: 2.9, speed: 3.4, dmg: 17, gold: [2150, 2900], aggro: 30, build: buildGreatSphinx },
  fx: {
    spark: [SUN.white, SUN.sun, 0xffffff],
    burst: [SUN.fur, SUN.gold, SUN.sunHi],
    death: [SUN.furDeep, SUN.fur, SUN.gold, SUN.lapis, SUN.sunHi],
    plateY: 12.2,
    deathDur: 4.4,
    rageText: 'She Opens Her Eyes!',
  },
  scale: GREAT_SPHINX_SCALE,
  kit: GREAT_SPHINX,
  ring: GREAT_SPHINX_RING,
  inside: inRiddleTomb,
  cooldown: GREAT_SPHINX_COOLDOWN,
  rage: GREAT_SPHINX_RAGE,
  roles: { pawfall: 'slam', clawrend: 'sweep', pounce: 'rush', obeliskfall: 'fall', sunstamp: 'stomp', sungaze: 'breath' },
  pal: { tele: SUN.sun, glow: LIGHT, debris: STONE, dust: SUN.sand, arc: { color: SUN.gold, hot: SUN.white }, beam: SUN.sun, flare: [0.26, 0.17, 0.035] },
  head: { fwd: 1.66, up: 3.72 },
  body: { pose, dead, gone: DOWN.gone },
  live(m, { g, enraged, st, headPoint }) {
    // Motes of light drift up round her; thicker when she is hurt.
    const k = GREAT_SPHINX_SCALE;
    for (const { R } of monsterEvents(m, 'mote', enraged ? 20 : 7)) {
      const a = R() * Math.PI * 2;
      const r = (0.8 + R() * 1.2) * k;
      g.fx.emit(m.x + Math.cos(a) * r, m.y + R() * 2.6 * k, m.z + Math.sin(a) * r, 0, 0.6 + R() * 0.8, 0, LIGHT[(R() * 4) | 0], 0.09, 1.1, -0.3);
    }
    if (enraged && st !== 'idle') {
      const at = headPoint(m);
      for (const { R } of monsterEvents(m, 'eye', 12)) g.fx.emit(at.x + (R() - 0.5) * 1.4, at.y, at.z + (R() - 0.5) * 1.4, (R() - 0.5), 1.4 + R(), (R() - 0.5), LIGHT[(R() * 4) | 0], 0.1, 0.5, -0.6);
    }
  },
});

export const { TYPES, DEFS, FX, busy, holdsWarn, think, animate, dead: fallen, serverState } = boss;
export { fallen as dead };
/** The poses keep the blow's own time (src/entities/strokes.js). */
export const LEAD = 0;
export const greatSphinxState = serverState;
