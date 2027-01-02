import { GRAND_MOBS } from '../../data/grandBosses.js';
import { clamp } from '../../engine/voxel.js';
import { ease3, stateClock, strike, turn } from '../beastMove.js';
import { PLAIN, blowTime, worldBlow } from '../blow.js';
import { attackClock } from '../strokes.js';
import { tone } from './looks.js';

/**
 * The brain of the small things that run about the Starfall Orrery and Castle Sangrave on more than two legs: the
 * clockwork hound and the cogmite, the kennel hound and the candle crawler. World 1 says where each is and when it winds
 * up and strikes (src/entities/serverAnim.js: a bite or a pounce, whichever its dice give); this times the body to it.
 *
 * `own`: { look (looks.js), build, height (of its nameplate, at its own size),
 *          pace     how many radians of its gait a metre takes (2.4)
 *          pose(p, i, m)   lays the body for this frame; may return { rootY, rootX, spin }.
 *            i: { dt, t, spd, dist (of the hunter), gait (0 to 1), c the gait's own clock, look how far the head turns to the hunter, hk the jolt
 *                 of a hit, state, atk 'bite' | 'pounce' | 'leap' | 'snap' | null, at the seconds from the moment its teeth close (below 0 as
 *                 it winds up, null between blows), wind how long this windup is, point(ahead, up, right) a place on it }
 *          fall(p, k, i, m)  the same as it goes down, k from 0 to 1; may return { side (how far it rolls over), y }
 *          dead(m, dt, c)  in place of `fall`, for one whose end is all its own
 *          live(m, i)      what comes off it as it goes
 *          third           'leap' or 'snap', for one that has that as well as a bite and a pounce
 *          land { bite, pounce, leap, snap }(m, b)   what its blow does beside the marks strikeFx.js leaves; b: { g, x, y, z, yaw, point }
 *          tones { wind, bite, pounce, leap, snap, fall }: [hz, seconds, wave, volume, slide] }
 */
// (`windP` and `strikeP` are those of one that throws: src/entities/gidra/puppet.js.)
const WIND = { bitewind: 'bite', pouncewind: 'pounce', leapwind: 'leap', snapwind: 'snap', windP: 'strikeP' };
const HIT = new Set(Object.values(WIND));
const { sin, cos, hypot } = Math;

export function makeCritter(type, own) {
  const B = GRAND_MOBS[type];
  const L = own.look;
  const TYPES = new Set([type]);
  const DEFS = { [type]: { name: B.name, hp: B.hp, radius: B.radius, speed: B.speed, dmg: B.dmg, gold: [Math.round(B.level * 1.5), Math.round(B.level * 2.1)], aggro: B.aggro, build: own.build } };
  const FX = { [type]: { spark: [L.hi, L.hue, 0xffffff], burst: L.chips, death: [L.hue, ...L.chips], tele: L.hue, accel: 15, knock: 2.6, stun: 0.14, plateY: (own.height || 1.4) * B.scale, deathDur: 2, heavy: false } };
  const busy = (m) => HIT.has(m.state);
  const holdsWarn = (m) => !!WIND[m.state];
  const say = (m, key) => { const s = own.tones?.[key]; if (s) tone(m.game, s[0], s[1], s[2] || 'square', s[3] ?? 0.05, s[4] || 0); };
  const pointOf = (m) => (ahead = 0, up = 0, right = 0) => {
    const [s, c, k] = [sin(m.yaw), cos(m.yaw), B.scale];
    return { x: m.x + (s * ahead - c * right) * k, y: m.y + up * k, z: m.z + (c * ahead + s * right) * k };
  };

  /** Where World 1 does not drive it (the landing tour): it runs in, snaps from close by and pounces from further off. */
  function think(m, dt, c) {
    const { P, dist, sees } = c;
    const to = (state) => { m.state = state; m.t = 0; m.hitDone = false; };
    const [ahead, side] = [sin(m.yaw), cos(m.yaw)];
    if (WIND[m.state]) {
      turn(m, Math.atan2(P.pos.x - m.x, P.pos.z - m.z), 2.4, dt);
      if (m.t >= PLAIN.wind) { m.clearWarn(); to(WIND[m.state]); }
      return [0, 0];
    }
    if (HIT.has(m.state)) {
      if (!m.hitDone && m.t > 0.06) {
        m.hitDone = true;
        strike(m, P, { dmg: m.def.dmg, reach: m.state === 'bite' ? 2.6 : 3.2, arc: 0.8, knock: 3, col: L.chips });
      }
      if (m.t >= PLAIN.strike) { m.cd = 1.1; to('recover'); }
      const v = { bite: 2, snap: 0 }[m.state] ?? 9;
      return [ahead * v, side * v];
    }
    if (m.state === 'recover') {
      if (m.t >= PLAIN.rest) to('chase');
      return [0, 0];
    }
    if (!sees || hypot(m.x - m.home.x, m.z - m.home.z) > 34) {
      const [hx, hz] = [m.home.x - m.x, m.home.z - m.z];
      const d = hypot(hx, hz);
      if (d < 1.2) { m.state = 'idle'; return [0, 0]; }
      turn(m, Math.atan2(hx, hz), 3, dt);
      return [(hx / d) * m.def.speed * 0.5, (hz / d) * m.def.speed * 0.5];
    }
    m.state = 'chase';
    turn(m, Math.atan2(P.pos.x - m.x, P.pos.z - m.z), 5, dt);
    if ((m.cd || 0) <= 0 && dist < 5) {
      m.sprung = (m.sprung || 0) + (dist < 2.7 ? 0 : 1);
      to(dist < 2.7 ? 'bitewind' : own.third && m.sprung % 2 ? `${own.third}wind` : 'pouncewind');
      m.warn('line', 2, dist < 2.7 ? 2.8 : 4.6, PLAIN.wind);
      return [0, 0];
    }
    const v = dist > 2.1 ? m.def.speed : 0;
    return [ahead * v, side * v];
  }

  /** Where it is in a blow, in seconds from the moment it lands, and how long the windup is. */
  function clock(m, bt) {
    const st = m.state;
    const wind = WIND[st];
    if (wind || HIT.has(st)) m.lastBlow = wind || st;
    const atk = wind || (HIT.has(st) ? st : st === 'recover' ? m.lastBlow : null);
    if (!atk) return [null, null, PLAIN.wind];
    return [atk, ...attackClock(worldBlow(m), blowTime(m), { state: wind ? 'wind' : HIT.has(st) ? 'hit' : 'rest', bt, wind: PLAIN.wind, strike: PLAIN.strike })];
  }

  function animate(m, dt, ctx) {
    const bt = stateClock(m, dt);
    const { spd, t, hk, lookSm } = ctx;
    const [atk, at, wind] = clock(m, bt);
    m.gaitC = (m.gaitC || 0) + dt * (0.6 + ((own.pace || 2.4) * spd) / B.scale);
    const i = { dt, t, spd, dist: ctx.dist || 0, gait: clamp(spd / (B.speed * 0.55), 0, 1), c: m.gaitC, look: lookSm || 0, hk, state: m.state, atk, at, wind, point: pointOf(m) };
    const told = (f, ...a) => { try { return f?.(...a); } catch (e) { m.broke ||= `${type}: ${e.stack || e}`; return null; } };
    const r = own.pose(m.model.parts, i, m) || {};
    const em = m.model.mat?.emissive;
    if (WIND[m.state] && em) {
      const u = clamp(1 + at / wind, 0, 1) ** 2 * 0.2;
      const f = own.flare || [0.6, 0.45, 0.2];
      em.setRGB(f[0] * u, f[1] * u, f[2] * u);
    }
    // Each blow once: as it begins to wind up, and as it lands.
    const n = m.blow ? `${m.blow.name}${m.blow.n}` : 'local';
    if (at !== null && at < 0 && m.windN !== n) { m.windN = n; m.landN = null; told(say, m, 'wind'); }
    if (at !== null && at >= 0 && at < 0.3 && m.landN !== n) {
      m.landN = n;
      told(say, m, atk);
      told(own.land?.[atk], m, { g: m.game, x: m.x, y: m.y, z: m.z, yaw: m.yaw, point: i.point });
    }
    if (at === null) m.windN = m.landN = null;
    told(own.live, m, i);
    return { rootY: r.rootY || 0, rootX: r.rootX || 0, spin: r.spin || 0 };
  }

  /** Its legs go from under it, it rolls over on its side and comes apart. */
  function dead(m, dt, c) {
    const { u, dissolve, side, bs, fl } = c;
    const k = ease3(clamp(u / 0.5, 0, 1));
    const i = { dt, t: u, spd: 0, gait: 0, c: m.gaitC || 0, look: 0, hk: 0, state: 'dead', atk: null, at: null, wind: PLAIN.wind, point: pointOf(m) };
    const r = own.fall?.(m.model.parts, k, i, m) || {};
    m.obj.position.set(m.x, m.y + (r.y || 0) * bs, m.z);
    m.obj.rotation.set(0, m.yaw, side * (r.side ?? 1.2) * k);
    if (!fl.critterFell && u > 0.42) {
      fl.critterFell = true;
      m.game.fx.dust?.(m.x, m.y, m.z, 7, 1.8, L.dust);
      say(m, 'fall');
    }
    const k2 = dissolve(1, 0.8, FX[type].death, 3);
    m.obj.scale.setScalar(bs * (1 - k2 * k2));
  }

  return { TYPES, DEFS, FX, busy, holdsWarn, think, animate, dead: own.dead || dead };
}
