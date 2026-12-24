import { clamp } from '../engine/voxel.js';
import { bendWing } from './dragonWing.js';
import { turn, angDiff } from './beastMove.js';
import { TIDE_DEN, inGrandiosePool, onTideGround } from '../data/tideDen.js';
import { buildGrandiose } from './grandioseModel.js';
import { GRAND } from './grandiosePalette.js';
import { geyser as column, scatter, spray, wave as breaker } from './impactFx.js';
import { blowTime, keysAt, worldBlow } from './blow.js';

/**
 * Grandiose, the water dragon of the Drowned Grotto. He is huge (TIDE_DEN.scale times his model, some 26 cells
 * nose to tail) and never leaves the water: every point he steers to is checked with inGrandiosePool, and if he is
 * ever pushed onto the trail or platform he is put straight back.
 *
 * He circles the platform just off its edge, surging round to the far side or diving under to come up somewhere
 * else. Each time his cooldown runs out he picks an attack by range and by what he used last:
 *   bite       hunter near the edge he is on: he rears up out of the water and snaps (twice when enraged)
 *   body slam  he heaves his bulk up over the platform's rim and crashes down on a telegraphed circle
 *   brine jet  a volley of fast water bolts from the jaws, aimed at the hunter (a fan of three when enraged)
 *   geysers    rings telegraphed under and around the hunter, then columns of water burst up
 *   tidal wave a broad telegraphed lane from him across the platform; a wall of water runs along it with heavy
 *              knockback. Roll through it or get out of the lane. Enraged, a second wave follows at an angle.
 *   hydro beam a pressurised jet that sweeps across the whole platform: roll through it or stand behind its start
 *   whirlpool  spinning water-spouts that drift after the hunter and hurt anyone standing in them
 *   dive       he sinks out of sight, swims under, and erupts at the platform's edge beside the hunter
 * Below half health he enrages with a roar that rings the platform with geysers: faster, shorter cooldowns, and
 * the maelstrom keeps throwing up geysers on its own. Below a quarter he grows desperate and barely rests.
 * Every hit goes through P.hurt, so World 1's damage path is the same as Volcanum's.
 */
const TYPE = 'grandiose';
/** How much bigger than his model he is drawn; his reach and attacks grow with it. */
export const SCALE = TIDE_DEN.scale;
export const TYPES = new Set([TYPE]);
export const DEFS = {
  grandiose: { name: 'Grandiose', hp: 4200, radius: 5.4, speed: 5.6, dmg: 17, gold: [1800, 2800], aggro: 40, build: buildGrandiose },
};
const FAST = new Set(['surge', 'under']);
export const FX = {
  grandiose: {
    spark: [GRAND.foam, GRAND.water, GRAND.silver],
    burst: [GRAND.scale, GRAND.water, GRAND.foam],
    death: [GRAND.scale, GRAND.deep, GRAND.fin, GRAND.foam, GRAND.nacre],
    tele: 0x3fd0ff,
    accel: 3.5,
    accelFn: (m) => (FAST.has(m.state) ? 7 : 3.5),
    knock: 0,
    stun: 0,
    plateY: 8.8,
    deathDur: 3,
    heavy: true,
    rage: 0.5,
    rageText: 'Grandiose churns the deep!',
    slowmo: true,
    lift: 0,
  },
};

const DUR = {
  bitewind: 0.45, bite: 0.3, bite2wind: 0.3, jetwind: 0.5, jet: 1.1, geowind: 0.8, wavewind: 1.0, wave: 1.3,
  spoutwind: 0.6, slamwind: 1.1, slam: 0.55, breathwind: 0.9, breath: 1.8, dive: 0.6, under: 1.8, breachwind: 0.85,
  breach: 0.5, roar: 1.3, surge: 1.5, recover: 0.45,
};
const WIND = new Set(['bitewind', 'bite2wind', 'jetwind', 'wavewind', 'spoutwind', 'slamwind', 'breathwind', 'breath', 'breachwind', 'roar']);
const BUSY = new Set(['bitewind', 'bite', 'bite2wind', 'jetwind', 'jet', 'wavewind', 'wave', 'slamwind', 'slam', 'breathwind', 'breath', 'dive', 'under', 'breachwind', 'breach', 'roar']);
export const busy = (m) => BUSY.has(m.state);
export const holdsWarn = (m) => WIND.has(m.state);

const PF = TIDE_DEN.platform;
const enraged = (m) => m.hp < m.maxHp * 0.5;
const desperate = (m) => m.hp < m.maxHp * 0.25;
const scaleOf = (m) => m.baseScale || 1;
const mouth = (m) => {
  const s = scaleOf(m);
  return { x: m.x + Math.sin(m.yaw) * 3.2 * s, y: TIDE_DEN.water + 2.4 * s * (0.5 + 0.5 * Math.min(1, m.rear || 0)), z: m.z + Math.cos(m.yaw) * 3.2 * s };
};
/** How far past his body's centre his jaws reach. */
export const jawReach = (s = SCALE) => 3.2 * s;

/** The swim ring: just off the platform's edge, wherever that is open pool water (nudged round if it is not). */
export function ringPoint(a, gap = 3.5) {
  for (const da of [0, 0.35, -0.35, 0.7, -0.7, 1.05, -1.05, 1.5, -1.5]) {
    for (let k = 0; k < 4; k++) {
      const r = PF.r + gap + k * 1.5;
      const x = PF.x + Math.sin(a + da) * r;
      const z = PF.z + Math.cos(a + da) * r;
      if (inGrandiosePool(x, z)) return { x, z };
    }
  }
  return { x: TIDE_DEN.lair.x, z: TIDE_DEN.lair.z };
}

/** Water his bulk can swim through: in the pool and clear of the platform's rim by a few cells. */
const RIM_CLEAR = 3.5;
export function swimOk(x, z) {
  return inGrandiosePool(x, z) && Math.hypot(x - PF.x, z - PF.z) > PF.r + RIM_CLEAR;
}

/** The point on the platform's rim facing a pool position, pulled in by `inset`. */
function rimPoint(x, z, inset = 2) {
  const a = Math.atan2(x - PF.x, z - PF.z);
  return { x: PF.x + Math.sin(a) * (PF.r - inset), z: PF.z + Math.cos(a) * (PF.r - inset) };
}

/** Pushes him back into the pool if anything (knockback, a bad step) moved him out of it. */
export function keepInWater(m) {
  if (inGrandiosePool(m.x, m.z)) {
    m.lastWet = { x: m.x, z: m.z };
    return false;
  }
  const back = m.lastWet || { x: TIDE_DEN.lair.x, z: TIDE_DEN.lair.z };
  m.x = back.x;
  m.z = back.z;
  m.vx = 0;
  m.vz = 0;
  return true;
}

function brineBolt(m, g, P, spread) {
  const o = mouth(m);
  const sp = 19;
  const tx = P.pos.x - o.x;
  const tz = P.pos.z - o.z;
  const d = Math.max(1, Math.hypot(tx, tz));
  const a = Math.atan2(tx, tz) + spread;
  const T = d / sp;
  g.spawnProjectile({
    owner: 'enemy', kind: 'waterbolt', x: o.x, y: o.y, z: o.z,
    vx: Math.sin(a) * sp, vz: Math.cos(a) * sp, vy: (P.pos.y + 0.8 - o.y) / T,
    gravity: 0, dmg: Math.max(10, m.def.dmg - 3), life: T + 0.6, r: 0.85,
  });
  scatter(g, o.x, o.y, o.z, GRAND.foam, 6, 3, 0.1, 0.35);
}

/**
 * Puts a timed hazard on the field; they live in m.hz and resolve in tickHazards.
 *   blast: a telegraphed circle that erupts once when its timer runs out (geysers, the slam, the breach)
 *   spout: a whirlpool that drifts after the hunter until its timer runs out
 */
function addHazard(m, g, h) {
  const gy = TIDE_DEN.floor;
  if (h.warn) g.fx.telegraph(h.x, gy + 0.08, h.z, 0, 'circle', h.r, 0, 0x3fd0ff, h.t);
  (m.hz || (m.hz = [])).push(h);
}

function geyser(m, g, x, z, t, r = 2.3) {
  addHazard(m, g, { kind: 'blast', x, z, r, t, warn: true, dmg: 1.15, knock: 6, size: 1 });
}

function tickHazards(m, dt, g, P) {
  if (!m.hz) return;
  const dmg = m.def.dmg;
  for (const h of m.hz) {
    h.t -= dt;
    if (h.kind === 'blast' && h.t <= 0 && !h.done) {
      h.done = true;
      const k = h.size || 1;
      scatter(g, h.x, TIDE_DEN.floor + 0.4, h.z, GRAND.foam, Math.round(18 * k), 6.5 * k, 0.14, 0.8);
      scatter(g, h.x, TIDE_DEN.floor + 0.6, h.z, GRAND.water, Math.round(10 * k), 5 * k, 0.12, 0.6);
      spray(g, h.x, TIDE_DEN.floor + 0.1, h.z, GRAND.water, 14, h.r * 1.4, 0.1, 0.45);
      g.audio?.tone?.(k > 1 ? 70 : 180, 0.2 * k, 'sine', 0.05 * k);
      if (k > 1 && Math.hypot(P.pos.x - h.x, P.pos.z - h.z) < 26) g.shake?.(0.25 + 0.1 * k);
      if (Math.hypot(P.pos.x - h.x, P.pos.z - h.z) < h.r) P.hurt(Math.round(dmg * h.dmg), h.x, h.z, h.knock);
    }
    if (h.kind === 'spout') {
      // Drifts after the hunter and spins water; hurts a hunter standing in it twice a second.
      if (h.t < h.life - 0.7) {
        const dx = P.pos.x - h.x;
        const dz = P.pos.z - h.z;
        const d = Math.hypot(dx, dz) || 1;
        h.x += (dx / d) * Math.min(d, h.sp * dt);
        h.z += (dz / d) * Math.min(d, h.sp * dt);
        h.tick -= dt;
        if (Math.random() < dt * 40) scatter(g, h.x + (Math.random() - 0.5) * h.r, TIDE_DEN.floor + Math.random() * 5, h.z + (Math.random() - 0.5) * h.r, Math.random() < 0.5 ? GRAND.foam : GRAND.water, 1, 2.4, 0.1, 0.4);
        if (h.tick <= 0 && Math.hypot(P.pos.x - h.x, P.pos.z - h.z) < h.r) {
          h.tick = 0.5;
          P.hurt(Math.round(dmg * 0.6), h.x, h.z, 2.5);
        }
      }
      if (h.t <= 0) h.done = true;
    }
  }
  m.hz = m.hz.filter((h) => !(h.done && h.t <= 0));
}

/** Tidal waves: walls of water running from him along a heading; one hit per wave. */
function tickWaves(m, dt, g, P) {
  if (!m.waves) return;
  for (const w of m.waves) {
    if (w.delay > 0) {
      w.delay -= dt;
      continue;
    }
    w.front += dt * 17;
    const fx = w.x + Math.sin(w.yaw) * w.front;
    const fz = w.z + Math.cos(w.yaw) * w.front;
    for (let i = -4; i <= 4; i++) {
      const s = (i / 4) * w.half;
      const px = fx + Math.cos(w.yaw) * s;
      const pz = fz - Math.sin(w.yaw) * s;
      if (Math.random() < 0.6) scatter(g, px, TIDE_DEN.floor + 0.6 + Math.random() * 2.4, pz, i % 2 ? GRAND.foam : GRAND.water, 1, 3.4, 0.14, 0.45);
    }
    // Player position in the wave's frame.
    const rx = P.pos.x - w.x;
    const rz = P.pos.z - w.z;
    const along = rx * Math.sin(w.yaw) + rz * Math.cos(w.yaw);
    const side = rx * Math.cos(w.yaw) - rz * Math.sin(w.yaw);
    if (!w.hit && Math.abs(side) < w.half && Math.abs(along - w.front) < 1.6) {
      w.hit = true;
      P.hurt(Math.round(m.def.dmg * 1.6), fx - Math.sin(w.yaw) * 4, fz - Math.cos(w.yaw) * 4, 12);
    }
  }
  m.waves = m.waves.filter((w) => w.front <= w.len);
  if (!m.waves.length) m.waves = null;
}

function launchWave(m, yaw, delay = 0) {
  const len = Math.hypot(PF.x - m.x, PF.z - m.z) + PF.r + 8;
  (m.waves || (m.waves = [])).push({ x: m.x, z: m.z, yaw, front: 3 * scaleOf(m) * 0.5, len, half: PF.r * 1.1, hit: false, delay });
}

/** The hydro beam: a jet from his jaws to `len`, hitting a hunter within `half` of its line every 0.3 s. */
function tickBeam(m, dt, g, P) {
  const b = m.beam;
  const o = mouth(m);
  const sx = Math.sin(m.yaw);
  const sz = Math.cos(m.yaw);
  for (let i = 0; i < 9; i++) {
    const u = Math.random() * b.len;
    scatter(g, o.x + sx * u, TIDE_DEN.floor + 0.4 + Math.max(0, (o.y - TIDE_DEN.floor) * (1 - u / 8)), o.z + sz * u, i % 3 ? GRAND.water : GRAND.foam, 1, 1.6, 0.16, 0.25);
  }
  if (Math.random() < dt * 20) scatter(g, o.x + sx * b.len, TIDE_DEN.floor + 0.3, o.z + sz * b.len, GRAND.foam, 3, 3.5, 0.1, 0.4);
  b.tick -= dt;
  const rx = P.pos.x - o.x;
  const rz = P.pos.z - o.z;
  const along = rx * sx + rz * sz;
  const side = Math.abs(rx * sz - rz * sx);
  if (b.tick <= 0 && along > 0 && along < b.len && side < b.half) {
    b.tick = 0.3;
    P.hurt(Math.round(m.def.dmg * 0.7), o.x, o.z, 4);
  }
}

/** Picks the next attack: range first, then variety; enrage doubles the wave's weight and favours the beam. */
function chooseAttack(m, c) {
  const s = scaleOf(m);
  const edgeD = Math.max(0, Math.hypot(m.x - c.P.pos.x, m.z - c.P.pos.z) - 2.6 * s);
  const rage = enraged(m);
  if (edgeD < TIDE_DEN.biteReach && m.last !== 'bite' && m.last !== 'slam') return Math.random() < 0.6 ? 'bite' : 'slam';
  const w = {
    jet: 3,
    geo: 3,
    wave: rage ? 4 : 2,
    spout: c.dist < 30 ? 2 : 0.5,
    breath: rage ? 3.5 : 2.5,
    dive: m.last === 'dive' ? 0 : 2,
    slam: edgeD < 9 ? 2.5 : 0,
  };
  if (m.last && w[m.last]) w[m.last] *= 0.25;
  let sum = 0;
  for (const k in w) sum += w[k];
  let r = Math.random() * sum;
  for (const k in w) if ((r -= w[k]) <= 0) return k;
  return 'jet';
}

function start(m, state) {
  m.state = state;
  m.t = 0;
  m.hitDone = false;
}

/** Rest after an attack: shorter when enraged, shorter still when desperate. */
function rest(m, base) {
  start(m, 'recover');
  m.cd = base * (desperate(m) ? 0.45 : enraged(m) ? 0.6 : 0.8);
}

function snap(m, g, P) {
  const o = mouth(m);
  const d = Math.hypot(P.pos.x - o.x, P.pos.z - o.z);
  if (d < 1.9 * scaleOf(m) && P.hurt(Math.round(m.def.dmg * 1.7), m.x, m.z, 9)) scatter(g, P.pos.x, P.pos.y + 1, P.pos.z, GRAND.foam, 14, 4.5, 0.12, 0.5);
  spray(g, o.x, TIDE_DEN.water + 0.1, o.z, GRAND.foam, 12, 3.2, 0.12, 0.45);
  scatter(g, o.x, TIDE_DEN.water + 0.4, o.z, GRAND.water, 10, 4, 0.12, 0.5);
}

/** The roar on enraging: rears up and rings the platform with geysers. */
function roar(m, g, P) {
  start(m, 'roar');
  g.shake?.(0.5);
  g.audio?.tone?.(55, 1.1, 'sawtooth', 0.07);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.random() * 0.3;
    geyser(m, g, PF.x + Math.sin(a) * (PF.r - 2.5), PF.z + Math.cos(a) * (PF.r - 2.5), DUR.roar + 0.2 + i * 0.08, 2.4);
  }
  geyser(m, g, P.pos.x, P.pos.z, DUR.roar + 0.9, 2.6);
}

export function think(m, dt, c) {
  const { g, P, dist, sees } = c;
  if (keepInWater(m)) {
    if (!BUSY.has(m.state)) m.state = 'swim';
  }
  tickHazards(m, dt, g, P);
  tickWaves(m, dt, g, P);
  m.t = (m.t || 0) + dt;
  m.cd = Math.max(0, (m.cd || 0) - dt);
  m.surgeCd = Math.max(0, (m.surgeCd ?? 4) - dt);
  const s = scaleOf(m);
  const rage = enraged(m);
  const engaged = sees || dist < m.def.aggro;
  // Anything that is not one of his own states (a fresh spawn's idle, a flinch) is swimming.
  if (!BUSY.has(m.state) && m.state !== 'recover' && m.state !== 'surge') m.state = 'swim';
  const st = m.state;
  if (rage && !m.raged && engaged && !BUSY.has(st)) {
    m.raged = true;
    roar(m, g, P);
    return [0, 0];
  }
  // The maelstrom: once enraged, geysers keep bursting under the hunter on their own.
  if (m.raged && engaged && !m.dead) {
    m.maelT = (m.maelT ?? 4) - dt;
    if (m.maelT <= 0) {
      m.maelT = desperate(m) ? 3 : 4.5;
      geyser(m, g, P.pos.x + (Math.random() - 0.5) * 3, P.pos.z + (Math.random() - 0.5) * 3, 1.1);
    }
  }
  const sp = m.def.speed * (desperate(m) ? 1.5 : rage ? 1.3 : 1);
  const faceP = (rate) => turn(m, Math.atan2(P.pos.x - m.x, P.pos.z - m.z), rate, dt);
  m.sub = Math.max(0, (m.sub || 0) - (st === 'dive' || st === 'under' || st === 'breachwind' ? 0 : dt * 3));

  if (st === 'roar') {
    faceP(2);
    m.rear = Math.min(1.3, m.t / 0.4 * 1.3);
    if (Math.random() < dt * 25) spray(g, m.x, TIDE_DEN.water + 0.1, m.z, GRAND.foam, 10, 4 + m.t * 8, 0.12, 0.4);
    if (m.t >= DUR.roar) rest(m, 0.8);
    return [0, 0];
  }
  if (st === 'bitewind' || st === 'bite2wind') {
    faceP(5);
    m.rear = Math.min(1, m.t / DUR[st]);
    if (m.t >= DUR[st]) {
      m.second = st === 'bite2wind';
      start(m, 'bite');
    }
    return [0, 0];
  }
  if (st === 'bite') {
    m.rear = 1;
    if (!m.hitDone && m.t > 0.06) {
      m.hitDone = true;
      snap(m, g, P);
    }
    // The lunge: he throws his head forward, carrying his body a little way after it.
    const ahead = inGrandiosePool(m.x + Math.sin(m.yaw) * 2, m.z + Math.cos(m.yaw) * 2);
    const lunge = m.t < 0.18 && ahead ? 9 : 0;
    if (m.t >= DUR.bite) {
      if (rage && !m.second) start(m, 'bite2wind');
      else rest(m, 1.5);
    }
    return [Math.sin(m.yaw) * lunge, Math.cos(m.yaw) * lunge];
  }
  if (st === 'slamwind') {
    // He heaves his bulk up out of the water, higher than for a bite, then comes down on the rim.
    turn(m, Math.atan2(m.slamAt.x - m.x, m.slamAt.z - m.z), 3, dt);
    m.rear = Math.min(1.6, (m.t / DUR.slamwind) * 1.6);
    if (Math.random() < dt * 20) scatter(g, m.x, TIDE_DEN.water + 0.3, m.z, GRAND.foam, 2, 3, 0.1, 0.4);
    if (m.t >= DUR.slamwind) start(m, 'slam');
    return [0, 0];
  }
  if (st === 'slam') {
    m.rear = Math.max(-0.4, 1.6 - m.t * 12);
    if (!m.hitDone && m.t > 0.12) {
      m.hitDone = true;
      spray(g, m.slamAt.x, TIDE_DEN.floor + 0.1, m.slamAt.z, GRAND.foam, 18, 9, 0.14, 0.55);
      spray(g, m.slamAt.x, TIDE_DEN.floor + 0.2, m.slamAt.z, GRAND.water, 14, 6, 0.12, 0.5);
    }
    if (m.t >= DUR.slam) rest(m, 1.8);
    return [0, 0];
  }
  if (st === 'jetwind') {
    faceP(3);
    m.rear = Math.min(0.6, m.t / DUR.jetwind);
    if (m.t >= DUR.jetwind) {
      start(m, 'jet');
      m.shots = 0;
    }
    return [0, 0];
  }
  if (st === 'jet') {
    faceP(2.6);
    m.rear = 0.6;
    const n = rage ? 9 : 6;
    while (m.shots < n && m.t >= (m.shots * DUR.jet) / n) {
      brineBolt(m, g, P, (Math.random() - 0.5) * 0.1);
      if (rage) {
        brineBolt(m, g, P, 0.22);
        brineBolt(m, g, P, -0.22);
      }
      m.shots++;
    }
    if (m.t >= DUR.jet) rest(m, 2);
    return [0, 0];
  }
  if (st === 'geowind') {
    faceP(2);
    m.rear = 0.4 * Math.sin(Math.min(1, m.t / DUR.geowind) * Math.PI);
    if (m.t >= DUR.geowind) rest(m, 2.2);
    return [0, 0];
  }
  if (st === 'wavewind') {
    m.rear = Math.min(1, m.t / DUR.wavewind) * 0.9;
    if (m.t >= DUR.wavewind) {
      start(m, 'wave');
      m.clearWarn();
      launchWave(m, m.yaw);
      if (rage) launchWave(m, m.yaw + (Math.random() < 0.5 ? -0.45 : 0.45), 0.6);
      g.audio?.tone?.(80, 0.6, 'sine', 0.07);
      g.shake?.(0.3);
    }
    return [0, 0];
  }
  if (st === 'wave') {
    m.rear = Math.max(0, 0.9 - m.t * 1.5);
    if (m.t >= DUR.wave) rest(m, 2.6);
    return [0, 0];
  }
  if (st === 'breathwind') {
    // Turns to the start of the sweep; the beam's line is telegraphed along his facing.
    turn(m, m.beam.from, 4, dt);
    m.rear = Math.min(0.9, m.t / DUR.breathwind);
    if (Math.random() < dt * 30) {
      const o = mouth(m);
      scatter(g, o.x, o.y, o.z, GRAND.eye, 1, 1.2, 0.1, 0.3);
    }
    if (m.t >= DUR.breathwind) {
      start(m, 'breath');
      m.yaw = m.beam.from;
      m.warn('line', m.beam.half * 2, m.beam.len, DUR.breath);
      g.audio?.tone?.(320, DUR.breath, 'sawtooth', 0.03);
    }
    return [0, 0];
  }
  if (st === 'breath') {
    m.rear = 0.9;
    const u = Math.min(1, m.t / DUR.breath);
    m.yaw = m.beam.from + (m.beam.to - m.beam.from) * u;
    tickBeam(m, dt, g, P);
    if (m.t >= DUR.breath) {
      m.clearWarn();
      rest(m, 2.4);
    }
    return [0, 0];
  }
  if (st === 'spoutwind') {
    faceP(2);
    m.rear = 0.5 * Math.sin(Math.min(1, m.t / DUR.spoutwind) * Math.PI);
    if (m.t >= DUR.spoutwind) rest(m, 2);
    return [0, 0];
  }
  if (st === 'dive') {
    // He sinks out of sight, leaving a ring of foam.
    m.sub = Math.min(1, m.t / DUR.dive);
    if (m.t < dt * 1.5) spray(g, m.x, TIDE_DEN.water + 0.1, m.z, GRAND.foam, 16, 6, 0.14, 0.5);
    if (m.t >= DUR.dive) {
      start(m, 'under');
      m.diveTo = ringPoint(Math.atan2(P.pos.x - PF.x, P.pos.z - PF.z), jawReach(s) * 0.75);
    }
    return [0, 0];
  }
  if (st === 'under') {
    // Fast underwater swim to the edge nearest the hunter; only a wake of bubbles shows where he is.
    m.sub = 1;
    const dx = m.diveTo.x - m.x;
    const dz = m.diveTo.z - m.z;
    const d = Math.hypot(dx, dz);
    if (Math.random() < dt * 14) spray(g, m.x, TIDE_DEN.water + 0.05, m.z, GRAND.foam, 8, 2.5, 0.1, 0.5);
    if (d < 1.5 || m.t >= DUR.under) {
      faceP(50);
      start(m, 'breachwind');
      m.slamAt = rimPoint(m.x, m.z, 3);
      const h = Math.hypot(P.pos.x - m.slamAt.x, P.pos.z - m.slamAt.z);
      if (h < 7) m.slamAt = { x: (m.slamAt.x + P.pos.x) / 2, z: (m.slamAt.z + P.pos.z) / 2 };
      addHazard(m, g, { kind: 'blast', x: m.slamAt.x, z: m.slamAt.z, r: 5.2, t: DUR.breachwind + 0.12, warn: true, dmg: 1.9, knock: 13, size: 1.8 });
      return [0, 0];
    }
    const nx = m.x + (dx / d) * 1.5;
    const nz = m.z + (dz / d) * 1.5;
    if (!swimOk(nx, nz)) {
      m.diveTo = { x: m.x, z: m.z };
      return [0, 0];
    }
    turn(m, Math.atan2(dx, dz), 5, dt);
    const v = Math.min(sp * 2.2, d * 3);
    return [(dx / d) * v, (dz / d) * v];
  }
  if (st === 'breachwind') {
    m.sub = 1;
    turn(m, Math.atan2(m.slamAt.x - m.x, m.slamAt.z - m.z), 6, dt);
    if (Math.random() < dt * 30) scatter(g, m.x + (Math.random() - 0.5) * 6, TIDE_DEN.water + 0.2, m.z + (Math.random() - 0.5) * 6, GRAND.foam, 1, 2.5, 0.12, 0.4);
    if (m.t >= DUR.breachwind) {
      start(m, 'breach');
      scatter(g, m.x, TIDE_DEN.water + 1, m.z, GRAND.foam, 30, 9, 0.16, 0.9);
      g.audio?.tone?.(60, 0.6, 'sine', 0.08);
    }
    return [0, 0];
  }
  if (st === 'breach') {
    // He erupts out of the water and crashes onto the rim.
    m.sub = Math.max(0, 1 - m.t * 5);
    m.rear = m.t < 0.2 ? 1.5 : Math.max(-0.3, 1.5 - (m.t - 0.2) * 9);
    if (m.t >= DUR.breach) rest(m, 1.6);
    return [0, 0];
  }
  if (st === 'recover') {
    m.rear = Math.max(0, (m.rear || 0) - dt * 2);
    if (m.t >= DUR.recover) start(m, 'swim');
  }

  // Swimming: circle the platform just off its edge, drifting toward the hunter's side of it, now and then
  // surging round to another side at speed.
  m.rear = (m.rear || 0) * Math.max(0, 1 - dt * 3);
  const pa = Math.atan2(P.pos.x - PF.x, P.pos.z - PF.z);
  const ma = Math.atan2(m.x - PF.x, m.z - PF.z);
  if (!m.orbitT || m.orbitT <= 0) {
    m.orbitDir = Math.random() < 0.5 ? -1 : 1;
    m.orbitT = 2.5 + Math.random() * 2.5;
  }
  m.orbitT -= dt;
  const surging = st === 'surge';
  if (surging && (m.t >= DUR.surge || Math.hypot(m.surgeTo.x - m.x, m.surgeTo.z - m.z) < 2)) start(m, 'swim');
  let goal;
  if (!engaged) goal = { x: TIDE_DEN.lair.x, z: TIDE_DEN.lair.z };
  else if (m.state === 'surge') goal = m.surgeTo;
  else {
    const wantA = pa + clamp(angDiff(pa, ma), -0.9, 0.9) + m.orbitDir * 0.5;
    goal = ringPoint(wantA, m.cd <= 0 ? jawReach(s) * 0.8 : jawReach(s) * 1.15);
  }
  if (engaged && m.state === 'swim' && m.cd > 0.6 && m.surgeCd <= 0) {
    // Surge: a burst of speed round the platform to a new angle on the hunter.
    m.surgeCd = rage ? 4 : 6.5;
    start(m, 'surge');
    m.surgeTo = ringPoint(pa + (Math.random() < 0.5 ? -1 : 1) * (0.9 + Math.random() * 0.8), jawReach(s));
    spray(g, m.x, TIDE_DEN.water + 0.1, m.z, GRAND.foam, 12, 5, 0.12, 0.4);
    goal = m.surgeTo;
  }
  if (engaged && m.cd <= 0 && m.state === 'swim') {
    const atk = chooseAttack(m, c);
    m.last = atk;
    faceP(6);
    if (atk === 'bite') start(m, 'bitewind');
    else if (atk === 'jet') start(m, 'jetwind');
    else if (atk === 'slam') {
      start(m, 'slamwind');
      // He crashes down on the hunter's spot, as far as his bulk can reach over the rim.
      const reach = jawReach(s) + 4;
      const dx = P.pos.x - m.x;
      const dz = P.pos.z - m.z;
      const d = Math.hypot(dx, dz) || 1;
      const k = Math.min(1, reach / d);
      m.slamAt = { x: m.x + dx * k, z: m.z + dz * k };
      addHazard(m, g, { kind: 'blast', x: m.slamAt.x, z: m.slamAt.z, r: 5.5, t: DUR.slamwind + 0.12, warn: true, dmg: 2.1, knock: 14, size: 2 });
    } else if (atk === 'geo') {
      start(m, 'geowind');
      const n = rage ? 7 : 4;
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2;
        const r = i === 0 ? 0 : 2.5 + Math.random() * 4.5;
        geyser(m, g, P.pos.x + Math.sin(a) * r, P.pos.z + Math.cos(a) * r, 0.95 + i * 0.12);
      }
      // A second ring a beat later where the hunter has run to.
      if (rage) m.geoEcho = 0.9;
    } else if (atk === 'wave') {
      turn(m, Math.atan2(PF.x - m.x, PF.z - m.z), 50, 1);
      start(m, 'wavewind');
      m.warn('line', PF.r * 2.2, Math.hypot(PF.x - m.x, PF.z - m.z) + PF.r + 6, DUR.wavewind);
    } else if (atk === 'breath') {
      // The sweep crosses the platform: from one side of the hunter to the other.
      const toP = Math.atan2(P.pos.x - m.x, P.pos.z - m.z);
      const dir = Math.random() < 0.5 ? -1 : 1;
      const arc = rage ? 0.75 : 0.6;
      m.beam = { from: toP - dir * arc, to: toP + dir * arc, len: Math.hypot(PF.x - m.x, PF.z - m.z) + PF.r + 4, half: 1.3, tick: 0 };
      start(m, 'breathwind');
      m.warn('line', 2.6, m.beam.len, DUR.breathwind);
    } else if (atk === 'dive') {
      start(m, 'dive');
      g.audio?.tone?.(110, 0.4, 'sine', 0.05);
    } else {
      start(m, 'spoutwind');
      const n = rage ? 2 : 1;
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2;
        const life = rage ? 6.5 : 5;
        addHazard(m, g, { kind: 'spout', x: P.pos.x + Math.sin(a) * 3.5, z: P.pos.z + Math.cos(a) * 3.5, r: 2.5, t: life, life, tick: 0, sp: rage ? 2.9 : 2.4, warn: true });
      }
    }
    return [0, 0];
  }
  if (m.geoEcho != null) {
    m.geoEcho -= dt;
    if (m.geoEcho <= 0) {
      m.geoEcho = null;
      for (let i = 0; i < 3; i++) {
        const a = Math.random() * Math.PI * 2;
        geyser(m, g, P.pos.x + Math.sin(a) * (i ? 3 : 0), P.pos.z + Math.cos(a) * (i ? 3 : 0), 0.9 + i * 0.1);
      }
    }
  }
  const dx = goal.x - m.x;
  const dz = goal.z - m.z;
  const d = Math.hypot(dx, dz);
  if (d < 1) {
    if (engaged) faceP(2.4);
    return [0, 0];
  }
  // Look ahead: never steer into the trail or platform.
  const nx = m.x + (dx / d) * 2;
  const nz = m.z + (dz / d) * 2;
  if (!swimOk(nx, nz) || onTideGround(nx, nz)) {
    m.orbitDir = -(m.orbitDir || 1);
    m.orbitT = 2;
    if (surging) start(m, 'swim');
    const ox = m.x - PF.x;
    const oz = m.z - PF.z;
    const od = Math.hypot(ox, oz) || 1;
    // Hard against the rim: back off it; otherwise just hold and turn.
    return od < PF.r + RIM_CLEAR + 1 ? [(ox / od) * sp * 0.5, (oz / od) * sp * 0.5] : [0, 0];
  }
  const fast = surging ? 2.3 : 1;
  turn(m, Math.atan2(dx, dz), surging ? 3.6 : 2.6, dt);
  if (surging && Math.random() < dt * 18) {
    const bx = m.x - Math.sin(m.yaw) * 4 * s;
    const bz = m.z - Math.cos(m.yaw) * 4 * s;
    scatter(g, bx, TIDE_DEN.water + 0.3, bz, GRAND.foam, 2, 3, 0.12, 0.45);
  }
  const v = Math.min(sp * fast, d * 1.6);
  // He swims where his head points, so turns are wide arcs, not slides; if his heading would run him into the
  // rim or the trail he swims straight for his goal instead, and if even that is blocked he backs off the rim.
  let hx = Math.sin(m.yaw);
  let hz = Math.cos(m.yaw);
  if (!swimOk(m.x + hx * 2, m.z + hz * 2)) {
    hx = dx / d;
    hz = dz / d;
    if (!swimOk(m.x + hx * 2, m.z + hz * 2)) {
      const ox = m.x - PF.x;
      const oz = m.z - PF.z;
      const od = Math.hypot(ox, oz) || 1;
      hx = ox / od;
      hz = oz / od;
    }
  }
  return [hx * v, hz * v];
}

/** The poses here keep the blow's own time on World 1 (src/entities/blow.js). */
export const LEAD = 0;

/**
 * World 1's bite: he heaves up out of the water with the jaws wide, hangs there, and throws his whole front down on
 * the hunter, the mouth shutting as it lands and the pool going up round him. Keys as in keysAt (src/entities/blow.js).
 */
const REST = { rear: 0, neck: 0, jaw: 0.05, roll: 0 };
const BITE = [
  [-0.55, REST], [-0.24, { rear: 1.7, neck: -0.55, jaw: 0.8, roll: 0.16 }, 'out'], [-0.12, { rear: 1.8, neck: -0.62, jaw: 0.95, roll: 0.18 }, 'lin'],
  [0, { rear: -0.35, neck: 0.42, jaw: 0.12, roll: -0.05 }, 'in'], [0.09, { rear: -0.6, neck: 0.3, jaw: 0, roll: -0.08 }, 'out'], [0.6, REST],
];

function worldBite(m) {
  const b = m.serverAuthoritative && !m.dead ? worldBlow(m) : null;
  const s = b ? blowTime(m) : null;
  if (s === null) return null;
  const [from, to, k] = keysAt(BITE, s, b.wind);
  const pose = Object.fromEntries(Object.keys(REST).map((key) => [key, from[key] + (to[key] - from[key]) * k]));
  if (s >= 0 && !b.splash) {
    b.splash = true;
    try {
      const g = m.game;
      const bs = scaleOf(m);
      const [fx, fz] = [Math.sin(m.yaw), Math.cos(m.yaw)];
      const sea = { color: GRAND.water, foam: GRAND.foam };
      for (const side of [-1, 1]) column(g, m.x + fx * 1.6 * bs + fz * side * 0.9 * bs, TIDE_DEN.water, m.z + fz * 1.6 * bs - fx * side * 0.9 * bs, 1.3 * bs, { ...sea, tall: 0.85 });
      for (const off of [-0.5, 0, 0.5]) breaker(g, m.x, TIDE_DEN.water, m.z, m.yaw + off, 2.2 * bs, 4.6 * bs, { ...sea, w: 1.6 * bs, secs: 0.2, tall: 0.8 });
    } catch { /* node tests stub fx */ }
  }
  return pose;
}

/** Swim undulation, wing-fin beats, rearing out of the water, diving under it and the open jaw. */
export function animate(m, dt, ctx) {
  const p = m.model.parts;
  const { t, spd } = ctx;
  const st = m.state;
  const swim = Math.min(1, spd / 4) * 0.7 + 0.3;
  m.swimC = (m.swimC || 0) + dt * (1.4 + spd * 0.8);
  const c = m.swimC;
  const bite = worldBite(m);
  if (bite) m.rear = bite.rear;
  else if (m.serverAuthoritative) m.rear = 0;
  const rear = m.rear || 0;
  const lift = Math.max(0, rear);
  const lk = bite ? Math.min(1, dt * 40) : Math.min(1, dt * 10);
  // A travelling wave down the body, growing toward the tail; turning bends the whole body into the turn.
  const bend = clamp(m.yawRate || 0, -2, 2) * 0.05;
  p.segs.forEach((s, i) => {
    const want = Math.sin(c - i * 0.62) * (0.07 + i * 0.016) * swim - bend;
    s.rotation.y += (want - s.rotation.y) * lk;
    // Rearing: the front segments tip up, the rest stay flat in the water; a slam drives them down past flat.
    const rx = i === 0 ? -0.5 * rear : i === 1 ? 0.28 * lift : i === 2 ? 0.16 * lift : 0;
    // Swimming fast, the body rolls up and down through the surface as well.
    const roll = Math.sin(c * 0.9 - i * 0.8) * 0.05 * swim * (1 - Math.min(1, lift));
    s.rotation.x += (rx + roll - s.rotation.x) * lk;
  });
  p.fluke.rotation.y = Math.sin(c - 6.5) * 0.45 * swim;
  const beatRate = st === 'surge' || st === 'under' ? 7 : 4.2;
  p.wings.forEach(([l, r], i) => {
    const ph = t * beatRate - i * 0.7;
    const beat = 0.12 + Math.sin(ph) * (0.36 + lift * 0.25);
    l.rotation.z = beat;
    r.rotation.z = -beat;
    p.wingJoints[i].forEach((joints, q) => bendWing(joints, q ? -1 : 1, { ph, beat: 1, fold: st === 'under' ? 0.4 : 0.12 }, lk));
  });
  p.legs.forEach((leg, i) => {
    leg.rotation.x = Math.sin(c * 1.2 + (i % 2) * Math.PI) * 0.35;
  });
  const jaw = bite ? bite.jaw : st === 'bitewind' || st === 'bite2wind' ? 0.75 * Math.min(1, m.t / 0.3)
    : st === 'bite' ? 0.05
    : st === 'jet' || st === 'jetwind' || st === 'breath' ? 0.6
    : st === 'breathwind' ? 0.35 * Math.min(1, m.t / 0.6)
    : st === 'roar' || st === 'slamwind' || st === 'breach' ? 0.7
    : st === 'wavewind' || st === 'spoutwind' ? 0.45 : 0.05 + Math.sin(t * 1.3) * 0.04;
  p.jaw.rotation.x += (jaw - p.jaw.rotation.x) * Math.min(1, dt * (bite ? 45 : 16));
  const neck = bite ? bite.neck : st === 'bite' ? 0.45 : st === 'bitewind' || st === 'bite2wind' ? -0.25 : st === 'jet' || st === 'breath' ? 0.15 : st === 'slam' ? 0.5 : st === 'roar' ? -0.35 : 0;
  p.neck.rotation.x += (neck - p.neck.rotation.x) * Math.min(1, dt * (bite ? 40 : 12));
  p.head.rotation.y = (ctx.lookSm || 0) * 0.5 + (st === 'roar' ? Math.sin(t * 9) * 0.12 : 0);
  if (st && WIND.has(st)) m.model.mat.emissive.setRGB(0.02, 0.12 + Math.sin(t * 22) * 0.06, 0.18);
  else if (m.raged) m.model.mat.emissive.setRGB(0.01, 0.04 + Math.sin(t * 3) * 0.02, 0.07);
  else m.model.mat.emissive.setRGB(0, 0, 0);
  // Sit low in the water: the body line rides at the surface, bobbing, rises when he rears, and sinks out of
  // sight when he dives.
  const bs = scaleOf(m);
  const surface = TIDE_DEN.water - 0.25 * bs - m.y;
  const sub = m.sub || 0;
  return { rootY: surface + Math.sin(t * 1.4) * 0.12 * bs + lift * 0.6 * bs - sub * 3.2 * bs, rootX: 0, spin: bite ? bite.roll : 0 };
}

export function dead(m, dt, c) {
  const { u, ease, side, bs, dissolve } = c;
  const o = m.obj;
  const p = m.model.parts;
  // He rolls onto his side and sinks below the surface.
  const k = ease(clamp(u / 0.7, 0, 1));
  o.rotation.set(0, m.yaw, side * Math.PI * 0.6 * k);
  o.position.set(m.x, TIDE_DEN.water - 0.6 * scaleOf(m) - k * 2.2 * scaleOf(m), m.z);
  p.segs.forEach((s, i) => {
    s.rotation.y = side * 0.1 * i * k;
  });
  p.wingJoints.forEach((pair) => pair.forEach((joints, q) => bendWing(joints, q ? -1 : 1, { fold: 0.9 }, Math.min(1, dt * 5))));
  p.jaw.rotation.x = 0.5 * k;
  m.hz = null;
  m.wave = null;
  const k2 = dissolve(1.6, 0.8, [GRAND.scale, GRAND.foam, GRAND.nacre, GRAND.water], 6);
  o.scale.setScalar(bs * (1 - k2 * k2));
}
