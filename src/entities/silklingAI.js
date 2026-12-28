import { GREAT_MOBS } from '../data/greatMobs.js';
import { angDiff } from './beastMove.js';
import { DONE, animate, buildSilkling, dead as bodyDead } from './silkling.js';

/**
 * A Silkling, one of Ysmera's lesser daughters: it comes fast, rears up over a hunter and brings its fangs down. On
 * World 1 the server runs it (`windup`, `attack`); solo, `think` does. Its body is src/entities/silklingForm.js and how it moves
 * src/entities/silkling.js.
 */
const MOB = GREAT_MOBS.silkling;
const WIND = 0.55;
const BITE = 0.32;
const REACH = 2.9;
const PAL = { tele: 0xa45aff, glow: [0xa45aff, 0xe0c0ff, 0xa45aff, 0xffffff], debris: [0x443a52, 0x8c80a4, 0x2a2434, 0xe4def2], dust: 0x9a90b0 };
const TYPES = new Set(['silkling']);
const DEFS = { silkling: { name: MOB.name, hp: MOB.hp, radius: MOB.radius, speed: MOB.speed, dmg: MOB.dmg, gold: MOB.gold, aggro: MOB.aggro, build: buildSilkling } };
const FX = { silkling: { spark: [0xe0c0ff, 0xa45aff, 0xffffff], burst: [0x443a52, 0x8c80a4, 0x7ae03a], death: [0x2a2434, 0x64587a, 0x7ae03a, 0xffffff], tele: PAL.tele, accel: 12, accelFn: () => 12, knock: 1.2, stun: 0.24, plateY: MOB.plateY, deathDur: DONE.gone + DONE.dust, heavy: true, rage: false, lift: 0, noLift: true } };

const busy = (m) => m.state === 'windup' || m.state === 'attack';
const holdsWarn = (m) => m.state === 'windup';
const sfx = (g, ...a) => { try { g.audio.tone(...a); } catch { /* node tests stub audio */ } };

function think(m, dt, { g, P, dist, sees, toP }) {
  let mvx = 0;
  let mvz = 0;
  const home = m.home || { x: m.x, z: m.z };
  m.skillCd = (m.skillCd ?? 0.4) - dt;
  const go = (yaw, speed) => {
    m.yaw += angDiff(m.yaw, yaw) * Math.min(1, dt * 6);
    mvx = Math.sin(m.yaw) * speed;
    mvz = Math.cos(m.yaw) * speed;
  };
  if (m.state === 'idle' || m.state === 'wander') {
    if (sees) m.state = 'chase';
    else if (Math.hypot(home.x - m.x, home.z - m.z) > 1) go(Math.atan2(home.x - m.x, home.z - m.z), m.def.speed * 0.4);
  } else if (m.state === 'chase') {
    if (!sees && dist > m.def.aggro * 1.4) m.state = 'idle';
    else if (dist < REACH && m.skillCd <= 0) {
      m.state = 'windup';
      m.t = 0;
      m.yaw = toP;
      m.warn('line', 2, REACH + 0.6, WIND);
      sfx(g, 260, 0.3, 'sawtooth', 0.06, 120);
    } else if (dist > REACH * 0.7) go(toP, m.def.speed);
    else m.yaw += angDiff(m.yaw, toP) * Math.min(1, dt * 6);
  } else if (m.state === 'windup') {
    if (m.t > WIND) {
      m.state = 'attack';
      m.t = 0;
      m.clearWarn();
      if (dist < REACH + 0.6 && Math.abs(angDiff(m.yaw, toP)) < 0.8 && Math.abs(P.pos.y - m.y) < 3) P.hurt(m.def.dmg, m.x, m.z, 5);
    }
  } else if (m.state === 'attack') {
    if (m.t > BITE) {
      m.state = 'recover';
      m.t = 0;
      m.skillCd = 0.8 + Math.random() * 0.7;
    }
  } else if (m.t > 0.4) m.state = 'chase';
  return [mvx, mvz];
}

const PIECES = { tone: sfx, dust: PAL.dust, death: FX.silkling.death };
const dead = (m, dt, c) => bodyDead(m, dt, c, PIECES);

export const silkling = { TYPES, DEFS, FX, busy, holdsWarn, think, animate, dead };
