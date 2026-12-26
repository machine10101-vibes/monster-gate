import * as THREE from 'three';
import { clamp } from '../engine/voxel.js';
import { FEL_BOLT, felBoltMs } from '../data/orcWarband.js';
import { DAWN, DAWN_GUARDS, HELL_BOLT, LIGHT_BOLT, THRONE_CASTERS, THRONE_GUARDS } from '../data/throneLords.js';
import { KNIGHT_BUSY, animateKnight, deadKnight, knightDur, knightHoldsWarn, knightThink } from './knightAI.js';
import { buildLightbearer } from './lightbearer.js';
import { buildThroneguard } from './throneguard.js';
import { buildDawnMarshal } from './dawnMarshal.js';
import { buildHellguard } from './hellguard.js';
import { buildHellcaster } from './hellcaster.js';
import { buildHellMarshal } from './throneGuards.js';
import { gust, scatter, shock, spray } from './impactFx.js';
import { soilOf } from './strikeFx.js';

/**
 * The knights sworn to the two thrones (src/data/throneHalls.js): Dawnspire's before the Holy Juggernaut, Hellspire's
 * before the Shadow King. They are the Holy Knight and the Demon Knight's own order, and fight as those do
 * (src/entities/knightAI.js), each with the weapon it carries (src/entities/throneGuards.js for Hellspire's; those of Dawnspire
 * have bodies of their own, throneguard.js, lightbearer.js and dawnMarshal.js):
 *
 *   Throneguard   a sun-headed glaive (dawn), a greatsword and shield (hell)
 *   Lightbearer   stands off, lifts the sun on a staff and throws a bolt of light down a marked line
 *   Hellcaster    stands off and throws the burning coal from its open hand down a marked line
 *   Ser Aurelion, the Dawn Marshal, and Malgrath, the Hell Marshal, hold the last hall before the throne
 *
 * Solo, `think` runs them. On World 1 the server runs them and sends `windup` and `attack`, which
 * src/entities/serverAnim.js turns into `wind` and `strike`; `serverState` then shows the stroke.
 */
const DAWN_ORDER = new Set(DAWN_GUARDS);
const CASTERS = new Set(THRONE_CASTERS);
const holy = (m) => DAWN_ORDER.has(m.type);
const LIGHT = [DAWN.white, DAWN.gold, DAWN.blue, 0xffffff];
const FIRE = [0xff3a1a, 0xff8a2a, 0xffd27a, 0x3a0a08];

export const TYPES = new Set(THRONE_GUARDS);

export const DEFS = {
  holythroneguard: { name: 'Holy Knight Throneguard', hp: 400, radius: 1.08, speed: 3.3, dmg: 5, gold: [95, 145], aggro: 15, build: buildThroneguard },
  holylightbearer: { name: 'Holy Knight Lightbearer', hp: 320, radius: 1.0, speed: 3.0, dmg: 6, gold: [95, 145], aggro: 16, build: buildLightbearer },
  dawnmarshal: { name: 'Ser Aurelion, the Dawn Marshal', hp: 1050, radius: 1.3, speed: 3.3, dmg: 8, gold: [260, 380], aggro: 17, build: buildDawnMarshal },
  demonthroneguard: { name: 'Demon Knight Throneguard', hp: 440, radius: 1.08, speed: 3.4, dmg: 6, gold: [100, 150], aggro: 15, build: buildHellguard },
  demonhellcaster: { name: 'Demon Knight Hellcaster', hp: 350, radius: 1.0, speed: 3.0, dmg: 6, gold: [100, 150], aggro: 16, build: buildHellcaster },
  hellmarshal: { name: 'Malgrath, the Hell Marshal', hp: 1150, radius: 1.3, speed: 3.4, dmg: 8, gold: [280, 400], aggro: 17, build: buildHellMarshal },
};

const dawnFx = {
  spark: [0xfff0b0, 0x9fd0ff, 0xffffff],
  burst: [0xdfe1e6, 0xffd27a, 0xffffff],
  death: [0xdfe1e6, 0xffd27a, 0x6fb8ff, 0xffffff],
  tele: DAWN.blue,
};
const hellFx = {
  spark: [0xff8a4a, 0xff3a1a, 0xffffff],
  burst: [0x3a3a42, 0x6a6a74, 0xff3a1a],
  death: [0x3a3a42, 0xff3a1a, 0xff8a2a, 0xffffff],
  tele: 0xff3a1a,
};
const guardFx = (side, plateY) => ({
  ...side, plateY, deathDur: 2.2, heavy: true, rage: true, rageText: 'The Eternal War!', slowmo: false, noLift: true, lift: 0, knock: 6, stun: 0.1, accel: 10,
  accelFn: (m) => (m.state === 'dash' ? 30 : 10),
});
export const FX = {
  holythroneguard: { ...guardFx(dawnFx, 4.1), deathDur: 3.5 },
  holylightbearer: { ...guardFx(dawnFx, 4.0), deathDur: 3.5 },
  dawnmarshal: { ...guardFx(dawnFx, 5.1), deathDur: 3.5 },
  demonthroneguard: { ...guardFx(hellFx, 4.1), deathDur: 3.5 },
  demonhellcaster: { ...guardFx(hellFx, 4.0), deathDur: 3.5 },
  hellmarshal: guardFx(hellFx, 5.1),
};

export const busy = (m) => KNIGHT_BUSY.has(m.state);
export const holdsWarn = (m) => knightHoldsWarn(m.state);

/* ---------------------------------------------------------------- */
/* The casters' bolt                                                 */
/* ---------------------------------------------------------------- */
const HEAD = new THREE.Vector3();
const mark = (m) => (holy(m) ? LIGHT_BOLT : HELL_BOLT);

/**
 * A caster lets its bolt go at (ax, ay, az). Solo the bolt is real. On World 1 it only shows (`looksOnly`): the server
 * decides whether it lands, and it flies for exactly as long as the server waits (felBoltMs), so a hunter who steps
 * off the line sees it miss.
 */
function throwBolt(m, ax, ay, az, looksOnly) {
  const g = m.game;
  const k = m.baseScale || 1;
  const light = holy(m);
  const at = HEAD.set(m.x + Math.sin(m.yaw) * 1.6 * k, m.y + 2.2 * k, m.z + Math.cos(m.yaw) * 1.6 * k);
  const from = m.model?.focus || m.model?.parts?.weapon;
  if (from) {
    from.updateWorldMatrix(true, false);
    from.localToWorld(at.set(0, 0, m.model.headAt ?? 1));
  }
  const dist = Math.hypot(ax - m.x, az - m.z);
  m.shotAt = [ax, ay, az];
  const T = looksOnly ? Math.max(0.12, felBoltMs(dist) / 1000 - (m.t || 0)) : Math.max(0.12, dist / FEL_BOLT.speed);
  const life = looksOnly ? T : T + (FEL_BOLT.carry + 2) / FEL_BOLT.speed;
  const col = light ? LIGHT : FIRE;
  g.spawnProjectile?.({ owner: 'enemy', kind: light ? 'lightbolt' : 'hellbolt', x: at.x, y: at.y, z: at.z, vx: (ax - at.x) / T, vy: (ay - at.y) / T, vz: (az - at.z) / T, dmg: looksOnly ? 0 : m.def.dmg, life, r: 0.3, ...(looksOnly ? { cosmetic: true, pierce: true } : {}) });
  g.vfx?.flash?.(at.x, at.y, at.z, light ? DAWN.gold : 0xff5a1a, 2.8, 0.18);
  scatter(g, at.x, at.y, at.z, col, 14, 5, 0.09, 0.32, 0, 0.6);
  g.audio.tone(light ? 720 : 200, 0.3, light ? 'triangle' : 'sawtooth', 0.11, light ? -260 : -110);
  g.audio.tone(light ? 240 : 62, 0.25, 'triangle', 0.07, 30);
}

function casterThink(m, dt, c) {
  const { g, P, dx, dz, dist, sees, toP } = c;
  const st = m.state;
  const turn = (rate) => {
    let d = (toP - m.yaw) % (Math.PI * 2);
    if (d > Math.PI) d -= Math.PI * 2;
    if (d < -Math.PI) d += Math.PI * 2;
    m.yaw += clamp(d, -rate * dt, rate * dt);
    return Math.abs(d);
  };
  const walk = (k) => [(dx / (dist || 1)) * m.def.speed * k, (dz / (dist || 1)) * m.def.speed * k];
  if (st === 'chase') {
    if (!sees && dist > m.def.aggro * 1.5) m.state = 'idle';
    const off = turn(4.4);
    if (m.cd <= 0 && sees && dist < FEL_BOLT.reach && off < 0.3) {
      m.atk = 'bolt';
      m.state = 'wind';
      m.t = 0;
      m.warn('line', mark(m).markWidth, mark(m).markLength, knightDur(m, 'wind'));
      g.audio.tone(holy(m) ? 420 : 90, 0.7, holy(m) ? 'sine' : 'sawtooth', 0.09, holy(m) ? 260 : 60);
      return [0, 0];
    }
    if (dist > FEL_BOLT.reach - 1) return walk(1);
    return dist < FEL_BOLT.near ? walk(-0.6) : [0, 0];
  }
  if (st === 'wind') {
    // It keeps its aim until the last moment, then the line is set.
    if (m.t < knightDur(m, 'wind') * 0.7) turn(3);
    if (m.t > knightDur(m, 'wind')) {
      m.clearWarn();
      m.state = 'strike';
      m.t = 0;
      m.kick = 1;
      const reach = Math.min(FEL_BOLT.reach, Math.max(1, dist));
      throwBolt(m, m.x + Math.sin(m.yaw) * reach, P.pos.y + 1, m.z + Math.cos(m.yaw) * reach, false);
    }
    return dist < FEL_BOLT.near ? walk(-0.25) : [0, 0];
  }
  if (st === 'strike') {
    if (m.t > knightDur(m, 'strike')) {
      m.state = 'recover';
      m.t = 0;
    }
    return [0, 0];
  }
  if (st === 'recover') {
    if (m.t > knightDur(m, 'recover')) {
      m.state = 'chase';
      m.cd = 0.3 + Math.random() * 0.4;
    }
    return [0, 0];
  }
  return knightThink(m, dt, c);
}

export function think(m, dt, c) {
  return CASTERS.has(m.type) ? casterThink(m, dt, c) : knightThink(m, dt, c);
}

/**
 * A World 1 state change from the server (already turned into `wind` or `strike`): which stroke it is, a caster's mark
 * on the ground, and the stroke itself as it lands. The server judges the hit.
 */
export function serverState(m, next) {
  if (next === 'wind') m.atk = CASTERS.has(m.type) ? 'bolt' : holy(m) ? 'smash' : 'cleave';
  const g = m.game;
  if (!g) return;
  try {
    if (next === 'wind' && CASTERS.has(m.type)) {
      m.warn('line', mark(m).markWidth, mark(m).markLength, Math.max(0.1, FEL_BOLT.windMs / 1000 - (m.t || 0)));
      return;
    }
    if (next !== 'strike') return;
    const s = Math.sin(m.yaw);
    const c = Math.cos(m.yaw);
    const k = m.baseScale || 1;
    if (CASTERS.has(m.type)) {
      m.clearWarn?.();
      const aim = m.serverAim || [m.x + s * FEL_BOLT.reach, m.y + 1, m.z + c * FEL_BOLT.reach];
      m.serverAim = null;
      throwBolt(m, aim[0], aim[1], aim[2], true);
    } else if (holy(m)) {
      const ix = m.x + s * 2.2 * k;
      const iz = m.z + c * 2.2 * k;
      spray(g, ix, m.y + 0.25, iz, DAWN.blue, 16, 3.6 * k, 0.1, 0.4);
      scatter(g, ix, m.y + 0.4, iz, LIGHT, 14, 4, 0.11, 0.6, 6, 2);
      g.audio.tone(58, 0.4, 'square', 0.13, -20);
    } else {
      gust(g, m.x, m.y, m.z, m.yaw, 3.1 * k, soilOf(m.type), { wide: 1, flip: 1, secs: 0.12 });
      scatter(g, m.x + s * 2.1 * k, m.y + 1.0, m.z + c * 2.1 * k, FIRE, 12, 4, 0.1, 0.55, 3, 2);
      g.audio.tone(170, 0.2, 'square', 0.12, -120);
    }
  } catch { /* node tests and the model viewer stub fx */ }
}

export function animate(m, dt, ctx) {
  return animateKnight(m, dt, ctx);
}

/** A knight goes down on its back in its armour, and the light or the fire goes out of it. */
export function dead(m, dt, { u, side, dissolve, ease, bs, fl }) {
  // Those carved anew die in their own way (src/entities/throneguard.js).
  if (m.model.kind) return void deadKnight(m, dt, { u, side, bs, dissolve });
  const p = m.model.parts;
  const g = m.game;
  const light = holy(m);
  const k = ease(clamp(u / 0.6, 0, 1));
  const bn = u > 0.6 ? Math.exp(-(u - 0.6) * 7) * Math.sin((u - 0.6) * 24) * 0.04 : 0;
  const o = m.obj;
  o.position.set(m.x, m.y, m.z);
  o.rotation.set(0, m.yaw, 0);
  m.model.root.rotation.x = -1.35 * k + bn;
  m.model.root.position.y = 0.22 * k;
  p.legL.rotation.x = -0.5 * k;
  p.legR.rotation.x = 0.3 * k;
  p.kneeL.rotation.x = 0.7 * k;
  p.kneeR.rotation.x = 0.2 * k;
  p.head.rotation.x = 0.5 * k;
  // The weapon slides down across it as the hands let go; a caster's coal goes out.
  if (m.model.coal) m.model.coal.scale.setScalar(Math.max(0.001, 1 - u * 3));
  const from = m.model.poses?.guard;
  if (from) {
    const laid = { pos: [from.pos[0] * (1 - k * 0.5), from.pos[1] - 0.14 * k, from.pos[2] - 0.08 * k], dir: [from.dir[0] - 0.5 * k, from.dir[1], from.dir[2] * (1 - k)], face: [0, 0, 1] };
    (m.model.holdHammer || m.model.holdGear)(laid);
  }
  if (!fl.land && u > 0.58) {
    fl.land = true;
    shock(g, m.x, m.y, m.z, light ? 0xfff0d0 : 0x6a5a58, 3 * bs);
    spray(g, m.x, m.y + 0.3, m.z, light ? DAWN.blue : 0xff3a1a, 20, 5, 0.12, 0.5);
    g.shake(0.3);
  }
  const k2 = dissolve(1.2, 0.9, FX[m.type].death, 5);
  o.scale.setScalar(bs * (1 - k2 * k2));
}
