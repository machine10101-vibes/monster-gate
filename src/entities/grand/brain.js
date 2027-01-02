import { GRAND_BOSSES, GRAND_KITS, GRAND_KITS_BY_DEN } from '../../data/grandBosses.js';
import { makeAreaBoss } from '../areaBossAI.js';
import { manBody } from './manBody.js';
import { clearStage } from './stage.js';

/**
 * One boss of the Starfall Orrery or Castle Sangrave: its numbers and attacks from src/data/grandBosses.js, the shared
 * brain of an area boss, and what is its own here.
 *
 * `own`: { build, look (looks.js), pal, rageText, height (of its nameplate, at its own size),
 *          man   the two-legged performer's settings (manBody.js), or
 *          body  { pose, dead } for one that goes on more
 *          strikes { attack(m, b) } what each blow does to the hall as it lands (`b`, below)
 *          tones { attack: [hz, seconds, wave] } the sound of each windup
 *          live(m, i) what comes off it each frame: `i.wind` or `i.hit` names the attack, `i.at` is the seconds from its
 *            blow (below 0 as it winds up, null between attacks), `i.t` its clock, and `i.point` and `i.head` as below }
 *
 * `b`, a blow as it lands: { g the game, s the attack's numbers, x, y, z, yaw where it was struck from,
 *   marks [{ x, y, z, r }] the circles marked for it, lines [yaw, ...] the lanes, point(ahead, up, right) a place on
 *   its body in its own size (a hunter's metres, so 1.2 up is always its chest), head() its mouth or eyes,
 *   sfx(hz, seconds, wave, volume, slide), shake(k) for those near enough to feel it }
 */
/** What it drops in coin, by its level: a little over the lords of the older halls, for a good deal more trouble. */
const purse = (level) => [Math.round(level * level * 0.034 + 90), Math.round(level * level * 0.046 + 130)];

export function makeGrand(type, own) {
  const B = GRAND_BOSSES[type];
  const G = GRAND_KITS[type];
  const L = own.look;
  const pal = {
    tele: L.hue, glow: [L.hi, L.hue, L.deep, L.hi], debris: [...L.chips, L.dust].slice(0, 4), dust: L.dust,
    arc: { color: L.hue, hot: L.hi }, beam: L.hue, flare: own.flare || [0.6, 0.5, 0.4], ...own.pal,
  };
  const body = own.body || manBody({ type, kit: G.kit, rage: G.rage, scale: B.scale, dust: L.dust, ...own.man });
  return makeAreaBoss({
    type,
    def: { name: B.name, hp: B.hp, radius: B.radius, speed: B.speed, dmg: B.dmg, gold: purse(B.level), aggro: B.main ? 32 : 19, build: own.build },
    fx: { spark: [L.hi, L.hue, 0xffffff], burst: [...L.chips, L.hi], death: [L.hue, L.deep, ...L.chips], plateY: (own.height || 2.1) * B.scale, deathDur: 3.3, rageText: own.rageText },
    scale: B.scale, kit: G.kit, ring: G.ring, inside: GRAND_KITS_BY_DEN[B.den].inside, cooldown: G.cooldown, rage: G.rage,
    // The one that carries it down the hall is run; the rest are its own.
    roles: Object.fromEntries(Object.entries(B.skills).map(([k, s]) => [k, s.lunge > 0 ? 'rush' : 'own'])),
    pal, head: own.head, body, tones: own.tones, gone: clearStage,
    strikes: Object.fromEntries(Object.entries(own.strikes).map(([k, f]) => [k, told(k, (m, api) => f(m, blow(m, k, api)))])),
    live: own.live && told('live', (m, i) => own.live(m, {
      ...i,
      at: i.wind ? (i.wk - 1) * B.skills[i.wind].wind : i.hit ? i.sk * B.skills[i.hit].strike : null,
      point: (ahead = 0, up = 0, right = 0) => i.bodyPoint(m, ahead * B.scale, up * B.scale, right * B.scale),
      head: () => i.headPoint(m),
    })),
  });

  function blow(m, k, api) {
    const g = m.game;
    const s = B.skills[k];
    const from = api.stance(m);
    const spots = s.shape === 'blast' ? [G.kit.blastAt(k, from.x, from.z, from.yaw)] : /^(spots|rain)$/.test(s.shape) ? G.kit.spots(k, from.x, from.z, from.yaw) : [];
    return {
      g, s, x: from.x, y: m.y, z: from.z, yaw: from.yaw,
      marks: spots.map((q) => ({ r: s.r, ...q, y: m.y })),
      lines: s.l ? G.kit.lines(k, from.yaw) : [],
      point: (ahead = 0, up = 0, right = 0) => api.bodyPoint(m, ahead * B.scale, up * B.scale, right * B.scale),
      head: () => api.headPoint(m),
      sfx: (...a) => api.sfx(g, ...a),
      shake: (n) => api.shakeNear(m, n),
    };
  }
}

/** The brain lets no effect stop a fight; what went wrong is kept on the monster, where the tests and the film stage look. */
function told(name, f) {
  return (m, ...a) => {
    try {
      return f(m, ...a);
    } catch (e) {
      m.broke ||= `${name}: ${e.stack || e}`;
      throw e;
    }
  };
}
