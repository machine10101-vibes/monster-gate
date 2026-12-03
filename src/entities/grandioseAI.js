import { clamp } from '../engine/voxel.js';
import { turn, angDiff } from './beastMove.js';
import { TIDE_DEN, inGrandiosePool, onTideGround } from '../data/tideDen.js';
import { buildGrandiose } from './grandioseModel.js';
import { GRAND } from './grandiosePalette.js';

/**
 * Grandiose, the water dragon of the Drowned Grotto. He never leaves the water: every point he steers to is
 * checked with inGrandiosePool, and if he is ever pushed onto the trail or platform he is put straight back.
 *
 * He circles the platform just off its edge. Each time his cooldown runs out he picks an attack by range and
 * by what he used last:
 *   bite      hunter within biteReach of the water's edge he is on: he rears up out of the water and snaps
 *   brine jet a volley of fast water bolts from the jaws, aimed at the hunter (any range)
 *   geysers   rings telegraphed under and around the hunter for ~1 s, then columns of water burst up
 *   tidal wave a broad telegraphed lane from him across the platform; a wall of water runs along it with heavy
 *             knockback. Roll through it (the roll's i-frames) or get out of the lane.
 *   whirlpool a spinning water-spout placed near the hunter that drifts after them for a few seconds and hurts
 *             anyone standing in it
 * Below half health he enrages: faster, shorter cooldowns, and the tidal wave comes twice as often.
 * Every hit goes through P.hurt, so World 1's damage path is the same as Volcanum's.
 */
const TYPE = 'grandiose';
export const TYPES = new Set([TYPE]);
export const DEFS = {
  grandiose: { name: 'Grandiose', hp: 2800, radius: 3.2, speed: 4.2, dmg: 14, gold: [1400, 2200], aggro: 34, build: buildGrandiose },
};
export const FX = {
  grandiose: {
    spark: [GRAND.foam, GRAND.water, GRAND.silver],
    burst: [GRAND.scale, GRAND.water, GRAND.foam],
    death: [GRAND.scale, GRAND.deep, GRAND.fin, GRAND.foam, GRAND.nacre],
    tele: 0x3fd0ff,
    accel: 3.5,
    knock: 0,
    stun: 0,
    plateY: 3.2,
    deathDur: 2.6,
    heavy: true,
    rage: 0.5,
    rageText: 'Grandiose churns the deep!',
    slowmo: true,
    lift: 0,
  },
};

const DUR = { bitewind: 0.55, bite: 0.3, jetwind: 0.6, jet: 0.9, geowind: 1.0, geo: 0.4, wavewind: 1.1, wave: 1.3, spoutwind: 0.7, recover: 0.6 };
const WIND = new Set(['bitewind', 'jetwind', 'wavewind', 'spoutwind']);
const BUSY = new Set(['bitewind', 'bite', 'jetwind', 'jet', 'wavewind', 'wave']);
export const busy = (m) => BUSY.has(m.state);
export const holdsWarn = (m) => WIND.has(m.state);

const PF = TIDE_DEN.platform;
const enraged = (m) => m.hp < m.maxHp * 0.5;
const mouth = (m) => {
  const s = m.baseScale || 1;
  return { x: m.x + Math.sin(m.yaw) * 3.2 * s, y: TIDE_DEN.water + 2.4 * s, z: m.z + Math.cos(m.yaw) * 3.2 * s };
};

/** The swim ring: just off the platform's edge, wherever that is open pool water. */
export function ringPoint(a, gap = 3.5) {
  for (let k = 0; k < 6; k++) {
    const r = PF.r + gap + k * 1.5;
    const x = PF.x + Math.sin(a) * r;
    const z = PF.z + Math.cos(a) * r;
    if (inGrandiosePool(x, z)) return { x, z };
  }
  return { x: TIDE_DEN.lair.x, z: TIDE_DEN.lair.z };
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
  const sp = 17;
  const tx = P.pos.x - o.x;
  const tz = P.pos.z - o.z;
  const d = Math.max(1, Math.hypot(tx, tz));
  const a = Math.atan2(tx, tz) + spread;
  const T = d / sp;
  g.spawnProjectile({
    owner: 'enemy', kind: 'waterbolt', x: o.x, y: o.y, z: o.z,
    vx: Math.sin(a) * sp, vz: Math.cos(a) * sp, vy: (P.pos.y + 0.8 - o.y) / T,
    gravity: 0, dmg: Math.max(8, m.def.dmg - 3), life: T + 0.5, r: 0.6,
  });
  g.fx.burst(o.x, o.y, o.z, GRAND.foam, 4, 2.4, 0.07, 0.3);
}

/** Puts a timed hazard on the field: geyser rings and the whirlpool live in m.hz and resolve in tickHazards. */
function addHazard(m, g, h) {
  const gy = TIDE_DEN.floor;
  if (h.warn) g.fx.telegraph(h.x, gy + 0.08, h.z, 0, 'circle', h.r, 0, 0x3fd0ff, h.t);
  (m.hz || (m.hz = [])).push(h);
}

function tickHazards(m, dt, g, P) {
  if (!m.hz) return;
  const dmg = m.def.dmg;
  for (const h of m.hz) {
    h.t -= dt;
    if (h.kind === 'geyser' && h.t <= 0 && !h.done) {
      h.done = true;
      g.fx.burst(h.x, TIDE_DEN.floor + 0.4, h.z, GRAND.foam, 18, 6.5, 0.12, 0.7);
      g.fx.ring(h.x, TIDE_DEN.floor + 0.1, h.z, GRAND.water, 12, h.r * 1.4, 0.1, 0.45);
      g.audio?.tone?.(180, 0.18, 'sine', 0.05);
      if (Math.hypot(P.pos.x - h.x, P.pos.z - h.z) < h.r) P.hurt(Math.round(dmg * 1.15), h.x, h.z, 6);
    }
    if (h.kind === 'spout') {
      // Drifts after the hunter and spins water; hurts a hunter standing in it twice a second.
      if (h.t < h.life - 0.7) {
        const dx = P.pos.x - h.x;
        const dz = P.pos.z - h.z;
        const d = Math.hypot(dx, dz) || 1;
        h.x += (dx / d) * Math.min(d, 2.1 * dt);
        h.z += (dz / d) * Math.min(d, 2.1 * dt);
        h.tick -= dt;
        if (Math.random() < dt * 30) g.fx.burst(h.x + (Math.random() - 0.5) * h.r, TIDE_DEN.floor + Math.random() * 3.5, h.z + (Math.random() - 0.5) * h.r, Math.random() < 0.5 ? GRAND.foam : GRAND.water, 1, 2, 0.08, 0.35);
        if (h.tick <= 0 && Math.hypot(P.pos.x - h.x, P.pos.z - h.z) < h.r) {
          h.tick = 0.5;
          P.hurt(Math.round(dmg * 0.55), h.x, h.z, 2);
        }
      }
      if (h.t <= 0) h.done = true;
    }
  }
  m.hz = m.hz.filter((h) => !(h.done && h.t <= 0));
}

/** The tidal wave: a wall of water running from him along his facing; one hit per wave. */
function tickWave(m, dt, g, P) {
  const w = m.wave;
  if (!w) return;
  w.front += dt * 16;
  const fx = w.x + Math.sin(w.yaw) * w.front;
  const fz = w.z + Math.cos(w.yaw) * w.front;
  for (let i = -3; i <= 3; i++) {
    const s = (i / 3) * w.half;
    const px = fx + Math.cos(w.yaw) * s;
    const pz = fz - Math.sin(w.yaw) * s;
    if (Math.random() < 0.6) g.fx.burst(px, TIDE_DEN.floor + 0.6 + Math.random() * 1.6, pz, i % 2 ? GRAND.foam : GRAND.water, 1, 3, 0.12, 0.4);
  }
  // Player position in the wave's frame.
  const rx = P.pos.x - w.x;
  const rz = P.pos.z - w.z;
  const along = rx * Math.sin(w.yaw) + rz * Math.cos(w.yaw);
  const side = rx * Math.cos(w.yaw) - rz * Math.sin(w.yaw);
  if (!w.hit && Math.abs(side) < w.half && Math.abs(along - w.front) < 1.4) {
    w.hit = true;
    P.hurt(Math.round(m.def.dmg * 1.5), fx - Math.sin(w.yaw) * 4, fz - Math.cos(w.yaw) * 4, 11);
  }
  if (w.front > w.len) m.wave = null;
}

/** Picks the next attack: range first, then variety; enrage doubles the wave's weight. */
function chooseAttack(m, c) {
  const edgeD = Math.max(0, Math.hypot(m.x - c.P.pos.x, m.z - c.P.pos.z) - 2.6 * (m.baseScale || 1));
  if (edgeD < TIDE_DEN.biteReach && m.last !== 'bite') return 'bite';
  const rage = enraged(m);
  const w = { jet: 3, geo: 3, wave: rage ? 4 : 2, spout: c.dist < 24 ? 2 : 0.5 };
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

export function think(m, dt, c) {
  const { g, P, dist, sees } = c;
  if (keepInWater(m)) m.state = 'swim';
  tickHazards(m, dt, g, P);
  tickWave(m, dt, g, P);
  m.t = (m.t || 0) + dt;
  m.cd = Math.max(0, (m.cd || 0) - dt);
  const rage = enraged(m);
  if (rage && !m.raged) {
    m.raged = true;
    m.cd = Math.min(m.cd, 0.5);
  }
  const sp = m.def.speed * (rage ? 1.3 : 1);
  const faceP = (rate) => turn(m, Math.atan2(P.pos.x - m.x, P.pos.z - m.z), rate, dt);
  const st = m.state || 'swim';

  if (st === 'bitewind') {
    faceP(4);
    m.rear = Math.min(1, m.t / DUR.bitewind);
    if (m.t >= DUR.bitewind) start(m, 'bite');
    return [0, 0];
  }
  if (st === 'bite') {
    m.rear = 1;
    if (!m.hitDone && m.t > 0.08) {
      m.hitDone = true;
      const o = mouth(m);
      const d = Math.hypot(P.pos.x - o.x, P.pos.z - o.z);
      if (d < 3.2 && P.hurt(Math.round(m.def.dmg * 1.6), m.x, m.z, 8)) g.fx.burst(P.pos.x, P.pos.y + 1, P.pos.z, GRAND.foam, 12, 4, 0.1, 0.45);
      g.fx.ring(o.x, TIDE_DEN.water + 0.1, o.z, GRAND.foam, 10, 2.4, 0.1, 0.4);
    }
    if (m.t >= DUR.bite) {
      start(m, 'recover');
      m.cd = rage ? 0.8 : 1.3;
    }
    return [0, 0];
  }
  if (st === 'jetwind') {
    faceP(3);
    if (m.t >= DUR.jetwind) {
      start(m, 'jet');
      m.shots = 0;
    }
    return [0, 0];
  }
  if (st === 'jet') {
    faceP(2.5);
    const n = rage ? 7 : 5;
    while (m.shots < n && m.t >= (m.shots * DUR.jet) / n) {
      brineBolt(m, g, P, (Math.random() - 0.5) * 0.12);
      m.shots++;
    }
    if (m.t >= DUR.jet) {
      start(m, 'recover');
      m.cd = rage ? 1.2 : 2;
    }
    return [0, 0];
  }
  if (st === 'geowind') {
    faceP(2);
    if (m.t >= DUR.geowind) {
      start(m, 'recover');
      m.cd = rage ? 1.3 : 2.2;
    }
    return [0, 0];
  }
  if (st === 'wavewind') {
    faceP(1.6);
    m.rear = Math.min(1, m.t / DUR.wavewind) * 0.7;
    if (m.t >= DUR.wavewind) {
      start(m, 'wave');
      m.clearWarn();
      m.wave = { x: m.x, z: m.z, yaw: m.yaw, front: 2, len: Math.hypot(PF.x - m.x, PF.z - m.z) + PF.r + 8, half: PF.r * 0.9, hit: false };
      g.audio?.tone?.(90, 0.5, 'sine', 0.06);
    }
    return [0, 0];
  }
  if (st === 'wave') {
    m.rear = Math.max(0, 0.7 - m.t);
    if (m.t >= DUR.wave) {
      start(m, 'recover');
      m.cd = rage ? 1.4 : 2.6;
    }
    return [0, 0];
  }
  if (st === 'spoutwind') {
    faceP(2);
    if (m.t >= DUR.spoutwind) {
      start(m, 'recover');
      m.cd = rage ? 1.2 : 2;
    }
    return [0, 0];
  }
  if (st === 'recover') {
    m.rear = Math.max(0, (m.rear || 0) - dt * 2);
    if (m.t >= DUR.recover) start(m, 'swim');
  }

  // Swimming: circle the platform just off its edge, drifting toward the hunter's side of it.
  m.rear = Math.max(0, (m.rear || 0) - dt * 2);
  const engaged = sees || dist < m.def.aggro;
  const pa = Math.atan2(P.pos.x - PF.x, P.pos.z - PF.z);
  const ma = Math.atan2(m.x - PF.x, m.z - PF.z);
  if (!m.orbitT || m.orbitT <= 0) {
    m.orbitDir = Math.random() < 0.5 ? -1 : 1;
    m.orbitT = 3 + Math.random() * 3;
  }
  m.orbitT -= dt;
  let goal;
  if (!engaged) goal = { x: TIDE_DEN.lair.x, z: TIDE_DEN.lair.z };
  else {
    const wantA = pa + clamp(angDiff(pa, ma), -0.9, 0.9) + m.orbitDir * 0.5;
    goal = ringPoint(wantA, m.cd <= 0 ? 2.8 : 4.5);
  }
  if (engaged && m.cd <= 0 && st !== 'recover') {
    const atk = chooseAttack(m, c);
    m.last = atk;
    faceP(6);
    if (atk === 'bite') start(m, 'bitewind');
    else if (atk === 'jet') start(m, 'jetwind');
    else if (atk === 'geo') {
      start(m, 'geowind');
      const n = rage ? 5 : 3;
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2;
        const r = i === 0 ? 0 : 2.5 + Math.random() * 3.5;
        addHazard(m, g, { kind: 'geyser', x: P.pos.x + Math.sin(a) * r, z: P.pos.z + Math.cos(a) * r, r: 1.9, t: 1.0 + i * 0.12, warn: true });
      }
    } else if (atk === 'wave') {
      turn(m, Math.atan2(PF.x - m.x, PF.z - m.z), 50, 1);
      start(m, 'wavewind');
      m.warn('line', PF.r * 1.8, Math.hypot(PF.x - m.x, PF.z - m.z) + PF.r + 6, DUR.wavewind);
    } else {
      start(m, 'spoutwind');
      const a = Math.random() * Math.PI * 2;
      addHazard(m, g, { kind: 'spout', x: P.pos.x + Math.sin(a) * 3, z: P.pos.z + Math.cos(a) * 3, r: 1.8, t: rage ? 6 : 4.5, life: rage ? 6 : 4.5, tick: 0, warn: true });
    }
    return [0, 0];
  }
  const dx = goal.x - m.x;
  const dz = goal.z - m.z;
  const d = Math.hypot(dx, dz);
  if (d < 0.8) {
    if (engaged) faceP(2);
    return [0, 0];
  }
  // Look one step ahead: never steer into the trail or platform.
  const nx = m.x + (dx / d) * 1.5;
  const nz = m.z + (dz / d) * 1.5;
  if (!inGrandiosePool(nx, nz) || onTideGround(nx, nz)) {
    m.orbitDir = -(m.orbitDir || 1);
    m.orbitT = 2;
    return [0, 0];
  }
  turn(m, Math.atan2(dx, dz), 2.4, dt);
  const s = Math.min(sp, d * 1.5);
  return [Math.sin(m.yaw) * s, Math.cos(m.yaw) * s];
}

/** Swim undulation, wing-fin beats, rearing out of the water and the open jaw. */
export function animate(m, dt, ctx) {
  const p = m.model.parts;
  const { t, spd } = ctx;
  const swim = Math.min(1, spd / 3) * 0.6 + 0.4;
  m.swimC = (m.swimC || 0) + dt * (1.6 + spd * 0.9);
  const c = m.swimC;
  const rear = m.rear || 0;
  const lk = Math.min(1, dt * 10);
  p.segs.forEach((s, i) => {
    const want = Math.sin(c - i * 0.62) * (0.08 + i * 0.012) * swim;
    s.rotation.y += (want - s.rotation.y) * lk;
    // Rearing: the front segments tip up, the rest stay flat in the water.
    const rx = i === 0 ? -0.5 * rear : i === 1 ? 0.25 * rear : i === 2 ? 0.15 * rear : 0;
    s.rotation.x += (rx - s.rotation.x) * lk;
  });
  p.fluke.rotation.y = Math.sin(c - 6.5) * 0.35 * swim;
  p.wings.forEach(([l, r], i) => {
    const beat = Math.sin(t * 4.2 - i * 0.7) * 0.3;
    l.rotation.z = beat;
    r.rotation.z = -beat;
  });
  p.legs.forEach((leg, i) => {
    leg.rotation.x = Math.sin(c * 1.2 + (i % 2) * Math.PI) * 0.35;
  });
  const st = m.state;
  const jaw = st === 'bitewind' ? 0.7 * Math.min(1, m.t / 0.4) : st === 'bite' ? 0.05 : st === 'jet' || st === 'jetwind' ? 0.55 : st === 'wavewind' || st === 'spoutwind' ? 0.4 : 0.05 + Math.sin(t * 1.3) * 0.04;
  p.jaw.rotation.x += (jaw - p.jaw.rotation.x) * Math.min(1, dt * 16);
  const neck = st === 'bite' ? 0.45 : st === 'bitewind' ? -0.25 : st === 'jet' ? 0.15 : 0;
  p.neck.rotation.x += (neck - p.neck.rotation.x) * Math.min(1, dt * 12);
  p.head.rotation.y = (ctx.lookSm || 0) * 0.5;
  if (st && WIND.has(st)) m.model.mat.emissive.setRGB(0.02, 0.12 + Math.sin(t * 22) * 0.06, 0.18);
  else m.model.mat.emissive.setRGB(0, 0, 0);
  // Sit low in the water: the body line rides at the surface, bobbing, and rises when he rears.
  const surface = TIDE_DEN.water - 0.55 * (m.baseScale || 1) - m.y;
  return { rootY: surface + Math.sin(t * 1.4) * 0.12 + rear * 0.6, rootX: 0 };
}

export function dead(m, dt, c) {
  const { u, ease, side, bs, dissolve } = c;
  const o = m.obj;
  const p = m.model.parts;
  // He rolls onto his side and sinks below the surface.
  const k = ease(clamp(u / 0.7, 0, 1));
  o.rotation.set(0, m.yaw, side * Math.PI * 0.6 * k);
  o.position.set(m.x, TIDE_DEN.water - 0.6 - k * 2.2, m.z);
  p.segs.forEach((s, i) => {
    s.rotation.y = side * 0.1 * i * k;
  });
  p.jaw.rotation.x = 0.5 * k;
  m.hz = null;
  m.wave = null;
  const k2 = dissolve(1.6, 0.8, [GRAND.scale, GRAND.foam, GRAND.nacre, GRAND.water], 6);
  o.scale.setScalar(bs * (1 - k2 * k2));
  void dt;
}
