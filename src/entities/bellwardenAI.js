import { clamp } from '../engine/voxel.js';
import { BELL, BELLWARDEN_COOLDOWN, BELLWARDEN_LUNGE, BELLWARDEN_RAGE, BELLWARDEN_SKILLS, BELLWARDEN_STATES, pickBellwardenSkill, bellwardenSkillHits } from '../data/bellwarden.js';
import { BELLWARDEN_DEN, inBellwardenDen } from '../data/bellwardenDen.js';
import { BELLWARDEN_POINTS } from './bellwardenModel.js';
import { TAU, angDiff, ease3 } from './beastMove.js';
import { monsterDice, monsterEvents } from './monsterDice.js';
import { crater, geyser, gust, later, scatter, shock, wave } from './impactFx.js';
import { soilOf } from './strikeFx.js';

/**
 * Bellwarden, the Drowned Belfry, in the Sunken Belfry beneath Greywatch Strand. It keeps to the drowned nave
 * (BELLWARDEN_DEN.ring), scuttling sideways round a hunter with sudden lunges, and fights with five attacks that
 * hit everyone in their area at once (src/data/bellwarden.js): a slam of the crusher claw down a short wide band
 * (crush), a sweep of the cutting claw all the way round (sweep), a toll of the great bell whose rings of sound
 * throw everyone back (toll), a tidal surge that carries it down a long line (surge) and a volley of brine and
 * barnacles spat down a wide band (spray). Each is marked on the ground while it winds up. Below half health it
 * is enraged: the windows blaze, the bell tolls between its attacks and geysers burst from the flooded floor.
 *
 * Solo, `bellwardenThink` runs it and hurts the hunter. On World 1 the server runs it and hurts every hunter in
 * the area; the client only shows the windups and the strikes (`bellwardenState`), and its geysers are spray.
 */
const SEA = BELL.glow;
const FOAM = BELL.foam;
const BRINE = BELL.brine;
const STONE = BELL.stoneMid;

export const FX = {
  spark: [BELL.boneHi, BELL.coralHi, 0xffffff],
  burst: [BELL.coral, BELL.bone, BELL.brine],
  death: [BELL.stone, BELL.stoneLo, BELL.coral, BELL.verdi, BELL.glow, BELL.barnacle],
  tele: SEA,
  accel: 5,
  accelFn: (m) => (m.state === 'surge' || m.state === 'lunge' ? 40 : 6),
  knock: 0,
  stun: 0,
  plateY: 11.9,
  deathDur: 4,
  heavy: true,
  rage: 0.5,
  rageText: 'The Bellwarden tolls in fury!',
  slowmo: true,
  lift: 0,
};

/** A short sideways dash it makes between attacks; not an attack, so the server never sends it. */
const LUNGE = { dur: 0.42, v: 15, every: [3.5, 6.5] };
/** Enraged, a geyser bursts under a hunter every so often: how long it bubbles first, how wide, how hard. */
export const GEYSER = { every: [2.2, 3.6], warn: 0.9, r: 2.3, dmg: 10, knock: 10 };

export const busy = (m) => BELLWARDEN_STATES.has(m.state);
export const holdsWarn = (m) => BELLWARDEN_STATES.has(m.state) && m.state.endsWith('wind');

const rand = ([a, b]) => a + Math.random() * (b - a);
const raging = (m) => m.enraged || m.hp < m.maxHp / 2;

/** The ground it keeps to: the nave's ring in the belfry, or a ring round its post anywhere else. */
function ringOf(m) {
  const home = m.home || { x: m.x, z: m.z };
  return inBellwardenDen(home.x, home.z) ? BELLWARDEN_DEN.ring : { x: home.x, z: home.z, r: BELLWARDEN_DEN.ring.r };
}

/** A point of the model (BELLWARDEN_POINTS) in the world, as it stands. */
function at(m, p) {
  const s = m.baseScale || 1;
  const c = Math.cos(m.yaw);
  const sn = Math.sin(m.yaw);
  return [m.x + (p[0] * c + p[2] * sn) * s, m.y + p[1] * s, m.z + (-p[0] * sn + p[2] * c) * s];
}

/** The ground marking for an attack's windup: a circle round it, or a band ahead of it. */
function telegraph(m, skill, dur) {
  const s = BELLWARDEN_SKILLS[skill];
  if (!s) return;
  if (s.shape === 'circle') m.warn('circle', s.r, s.r, dur, true);
  else m.warn('line', s.w, s.l, dur);
}

/** The bell's voice: a deep strike note with a ringing overtone. */
function bellNote(g, k = 1) {
  g.audio.tone(78, 1.4 * k, 'triangle', 0.16 * k, -6);
  g.audio.tone(156, 1.1 * k, 'sine', 0.08 * k, -4);
  g.audio.tone(233, 0.8 * k, 'sine', 0.04 * k, -3);
}

/** Rings of sound racing out from the bell across the floor. */
function tollRings(m, r, gain = 1) {
  const g = m.game;
  const [bx, by, bz] = at(m, BELLWARDEN_POINTS.bell);
  for (let i = 0; i < 4; i++) {
    g.vfx.ring(m.x, m.y + 0.25 + i * 0.05, m.z, { color: i % 2 ? BELL.verdiHi : SEA, r0: 1, r1: r * (1 + i * 0.06), life: 0.6 + i * 0.1, thick: 0.22 - i * 0.03, gain: 0.85 * gain, delay: i * 0.12 });
  }
  // The air rings too: vertical rings rolling outward from the belfry.
  for (let i = 0; i < 3; i++) g.vfx.ring(bx, by, bz, { color: BELL.glowHi, r0: 0.8, r1: 3.5 + i * 2.2, life: 0.5, thick: 0.1, gain: 0.6 * gain, axis: 'cam', delay: i * 0.1 });
  g.vfx.glow(bx, by, bz, SEA, 5 * gain, 0.5);
}

/** What the attack looks and sounds like as it lands. */
function strikeFx(m, skill) {
  const g = m.game;
  const s = BELLWARDEN_SKILLS[skill];
  if (!g || !s) return;
  const y = m.y + 0.2;
  const fx = Math.sin(m.yaw);
  const fz = Math.cos(m.yaw);
  const soil = { ...soilOf(m.type), chips: [STONE, BELL.barnacle, FOAM], dust: 0x9ab4b0 };
  try {
    if (skill === 'crush') {
      const [cx, , cz] = at(m, BELLWARDEN_POINTS.crusher);
      const x = (cx + m.x + fx * s.l * 0.6) / 2;
      const z = (cz + m.z + fz * s.l * 0.6) / 2;
      // The great claw comes down like a hammer: the flags break under it and the water in them bursts up.
      crater(g, x, m.y, z, s.w * 0.42, soil);
      geyser(g, x, m.y, z, s.w * 0.4, { color: BRINE, foam: FOAM, tall: 0.75 });
      scatter(g, x, y + 0.4, z, [FOAM, BRINE, STONE, BELL.barnacle], 30, 7, 0.16, 0.8, 9, 4);
      g.audio.tone(70, 0.5, 'sawtooth', 0.16, -30);
    } else if (skill === 'sweep') {
      // The blade claw goes right round it, driving the water off the floor in a ring.
      for (const half of [0, Math.PI]) gust(g, m.x, m.y, m.z, m.yaw + half, s.r * 1.15, { ...soil, dust: 0xb8dce4 }, { wide: Math.PI / 2, flip: 1, secs: 0.3 });
      for (let k = 0; k < 10; k++) {
        const a = (k / 10) * TAU;
        scatter(g, m.x + Math.sin(a) * s.r * 0.8, y + 0.4, m.z + Math.cos(a) * s.r * 0.8, [FOAM, BRINE], 4, 3.5, 0.13, 0.5, 6, 2);
      }
      g.audio.tone(210, 0.3, 'sawtooth', 0.1, -120);
    } else if (skill === 'toll') {
      tollRings(m, s.r, 1.2);
      // Every pool on the floor jumps as the note goes through it, the nearest first.
      for (const [rad, n] of [[s.r * 0.42, 6], [s.r * 0.72, 9], [s.r * 0.98, 12]]) {
        later(g, rad * 0.035, () => {
          for (let k = 0; k < n; k++) {
            const a = (k / n) * TAU + rad;
            const [px, pz] = [m.x + Math.cos(a) * rad, m.z + Math.sin(a) * rad];
            g.vfx.plume(px, y + 0.2, pz, { color: [BRINE, FOAM], count: 2, spread: 0.4, out: 0.6, up: 4.6, size: 0.8, life: 0.6, grow: 1.6, alpha: 0.55, lift: -4, drag: 1 });
            g.vfx.sparks(px, y + 0.3, pz, [FOAM, SEA], 5, 1.6, 0.11, 0.7, 11, 5.5);
          }
        });
      }
      shock(g, m.x, y, m.z, FOAM, s.r * 0.4);
      bellNote(g, 1.2);
      g.punch?.(0.25);
    } else if (skill === 'surge') {
      // A wall of brine runs down the line ahead of it.
      wave(g, m.x, m.y, m.z, m.yaw, 1.5, s.l, { w: s.w, color: BRINE, foam: FOAM, secs: 0.46, tall: 1.35 });
      g.audio.tone(60, 0.8, 'sawtooth', 0.14, -15);
      g.audio.tone(320, 0.6, 'square', 0.03, -200);
    } else {
      // Brine and barnacle shot from its mouth and the belfry's arches, fanning down the band.
      const [mx, my, mz] = at(m, BELLWARDEN_POINTS.mouth);
      const [bx, by, bz] = at(m, BELLWARDEN_POINTS.belfry);
      const R = monsterDice(m, 'spray');
      // The jet itself: a fan of brine from the mouth, with the shell it carries.
      for (let k = 0; k < 9; k++) {
        const a = m.yaw + (k / 8 - 0.5) * 0.62;
        const far = s.l * (0.86 + (k % 2) * 0.12);
        const [tx, tz] = [m.x + Math.sin(a) * far, m.z + Math.cos(a) * far];
        g.vfx.streak({ x: mx, y: my, z: mz }, { x: tx, y: y + 0.4, z: tz }, { color: k % 2 ? FOAM : BRINE, width: 0.55, life: 0.42 });
        later(g, 0.06 + (k % 3) * 0.05, () => geyser(g, tx, m.y, tz, 1.1, { color: BRINE, foam: FOAM, tall: 0.4 }));
      }
      g.vfx.plume(mx, my, mz, { color: [BRINE, FOAM], count: 12, spread: 0.6, out: 2, up: 0.4, size: 0.9, life: 0.7, grow: 2.2, alpha: 0.55, lift: -1.5, drag: 1.2, dir: { x: fx * 13, z: fz * 13 } });
      for (let k = 0; k < 26; k++) {
        const a = m.yaw + (R() - 0.5) * 0.7;
        const sp = 14 + R() * 10;
        const from = k % 3 ? [mx, my, mz] : [bx, by, bz];
        g.fx.emit(from[0], from[1], from[2], Math.sin(a) * sp, 2 + R() * 3, Math.cos(a) * sp, k % 4 ? BRINE : BELL.barnacle, 0.12 + R() * 0.1, 0.65, 9);
      }
      for (let k = 1; k <= 4; k++) scatter(g, m.x + fx * (s.l * k) / 4, y + 0.3, m.z + fz * (s.l * k) / 4, [FOAM, BRINE, BELL.barnacle], 8, 4, 0.12, 0.5, 6, 2);
      g.audio.tone(400, 0.45, 'sawtooth', 0.05, -300);
    }
    const P = g.player?.pos;
    if (P && Math.hypot(P.x - m.x, P.z - m.z) < 32) g.shake(skill === 'toll' ? 0.75 : skill === 'surge' ? 0.5 : skill === 'crush' ? 0.42 : 0.26);
  } catch { /* node tests stub fx */ }
}

/** Which way an attack throws a hunter: down the line for the bands, outward for the rest. */
const lineSkill = (skill) => BELLWARDEN_SKILLS[skill]?.shape === 'line';

/** The local hunter is pushed back by an attack the World 1 server landed (the server deals the damage). */
function shove(m, skill) {
  const P = m.game?.player;
  const s = BELLWARDEN_SKILLS[skill];
  if (!P || P.dead || !s || !P.knock) return;
  if (!bellwardenSkillHits(skill, m.x, m.z, m.yaw, P.pos.x, P.pos.z)) return;
  const dx = P.pos.x - m.x;
  const dz = P.pos.z - m.z;
  const d = Math.hypot(dx, dz) || 1;
  const k = s.knock * 0.6;
  if (lineSkill(skill)) P.knock.set(Math.sin(m.yaw) * k, 0, Math.cos(m.yaw) * k);
  else P.knock.set((dx / d) * k, 0, (dz / d) * k);
}

/**
 * A World 1 state change from the server: mark the windup on the ground, or show the strike landing and
 * push the hunter back if they were in it.
 */
export function bellwardenState(m, state) {
  const skill = state.endsWith('wind') ? state.slice(0, -4) : null;
  if (skill && BELLWARDEN_SKILLS[skill]) {
    m.atk = skill;
    const rage = raging(m) ? BELLWARDEN_RAGE : 1;
    telegraph(m, skill, BELLWARDEN_SKILLS[skill].wind / rage);
  } else if (BELLWARDEN_SKILLS[state]) {
    m.atk = state;
    m.clearWarn();
    m.kick = 1;
    strikeFx(m, state);
    shove(m, state);
  } else if (state === 'recover' && raging(m)) tollBetween(m);
}

/** Enraged, the bell tolls once more between attacks: a ring of sound, no harm in it. */
function tollBetween(m) {
  m.tollT = 1;
  try {
    tollRings(m, 6, 0.55);
    bellNote(m.game, 0.6);
  } catch { /* node tests stub fx */ }
}

/** Enraged: a geyser bubbles up under the hunter and bursts. Solo it hurts; on World 1 it is spray only. */
function geysers(m, dt, P, hurt) {
  const g = m.game;
  if (!g) return;
  m.geyserCd = (m.geyserCd ?? 1.5) - dt;
  if (!m.geyser && m.geyserCd <= 0 && P && Math.hypot(P.pos.x - m.x, P.pos.z - m.z) < 26) {
    m.geyserCd = rand(GEYSER.every);
    m.geyser = { x: P.pos.x + (Math.random() - 0.5) * 2, z: P.pos.z + (Math.random() - 0.5) * 2, t: 0 };
  }
  const q = m.geyser;
  if (!q) return;
  q.t += dt;
  try {
    const y = g.world.heightAt(q.x, q.z);
    if (q.t < GEYSER.warn) {
      if (Math.random() < dt * 30) g.fx.emit(q.x + (Math.random() - 0.5) * GEYSER.r * 1.4, y + 0.1, q.z + (Math.random() - 0.5) * GEYSER.r * 1.4, 0, 1.5 + Math.random() * 2, 0, FOAM, 0.1, 0.35, 6);
      if (!q.rang) {
        q.rang = true;
        g.vfx.ring(q.x, y + 0.12, q.z, { color: SEA, r0: GEYSER.r, r1: GEYSER.r * 0.3, life: GEYSER.warn, thick: 0.2, gain: 0.8, ease: 'in' });
        g.vfx.ring(q.x, y + 0.1, q.z, { color: SEA, r0: GEYSER.r, r1: GEYSER.r, life: GEYSER.warn, thick: 0.06, gain: 0.6 });
      }
      return;
    }
    m.geyser = null;
    g.vfx.prism(q.x, y, q.z, { color: BRINE, core: FOAM, w: GEYSER.r * 0.9, h: 7, segs: 5, rise: 0.12, hold: 0.35, fall: 0.4, alpha: 0.6 });
    scatter(g, q.x, y + 0.4, q.z, [FOAM, BRINE, 0x6ab8d8], 30, 6, 0.18, 1, 9, 9);
    shock(g, q.x, y, q.z, FOAM, GEYSER.r);
    g.audio.tone(180, 0.5, 'sawtooth', 0.06, -150);
    if (hurt && !P.dead && Math.hypot(P.pos.x - q.x, P.pos.z - q.z) < GEYSER.r + 0.3) P.hurt(GEYSER.dmg, q.x, q.z, GEYSER.knock);
  } catch { /* node tests stub fx */ }
}

/** The solo brain. Returns the move this frame, like the other brains. */
export function bellwardenThink(m, dt, { g, P, dist, sees, toP }) {
  let mvx = 0;
  let mvz = 0;
  const rage = m.enraged ? BELLWARDEN_RAGE : 1;
  const R = ringOf(m);
  const home = m.home || R;
  m.skillCd = (m.skillCd ?? 1.4) - dt;
  m.lungeCd = (m.lungeCd ?? rand(LUNGE.every)) - dt;

  const toward = (tx, tz, speed, stop) => {
    const ddx = tx - m.x;
    const ddz = tz - m.z;
    const d = Math.hypot(ddx, ddz);
    if (d <= stop) return;
    m.yaw += angDiff(m.yaw, Math.atan2(ddx, ddz)) * Math.min(1, dt * 2.6);
    const k = clamp(1 - Math.abs(angDiff(m.yaw, Math.atan2(ddx, ddz))) / 1.3, 0, 1);
    mvx = Math.sin(m.yaw) * speed * k;
    mvz = Math.cos(m.yaw) * speed * k;
  };
  // It never leaves the nave: a hunter outside it is only watched (or caught by a surge).
  const huntIn = Math.hypot(P.pos.x - R.x, P.pos.z - R.z) < R.r + 4;
  const st = m.state;
  if (st === 'idle' || st === 'wander') {
    if (sees) {
      m.state = 'chase';
      bellNote(g, 0.7);
      g.shake(0.3);
    } else {
      m.wanderT = (m.wanderT ?? 0) - dt;
      if (m.wanderT <= 0 || !m.target) {
        m.wanderT = 4 + Math.random() * 4;
        const a = Math.random() * TAU;
        m.target = { x: home.x + Math.cos(a) * 3, z: home.z + Math.sin(a) * 3 };
      }
      toward(m.target.x, m.target.z, m.def.speed * 0.45, 0.9);
    }
  } else if (st === 'chase') {
    if (!sees && dist > m.def.aggro * 1.4) m.state = 'idle';
    m.yaw += angDiff(m.yaw, toP) * Math.min(1, dt * 2.8);
    const facing = Math.abs(angDiff(m.yaw, toP)) < 0.6;
    const skill = m.skillCd <= 0 && facing ? pickBellwardenSkill(dist, Math.random(), m.lastSkill) : null;
    if (skill) {
      m.state = `${skill}wind`;
      m.atk = skill;
      m.lastSkill = skill;
      m.t = 0;
      m.yaw = toP;
      telegraph(m, skill, BELLWARDEN_SKILLS[skill].wind / rage);
      g.audio.tone(skill === 'toll' ? 70 : skill === 'surge' ? 85 : 120, 0.45, 'sawtooth', 0.1, -40);
    } else if (huntIn && m.lungeCd <= 0 && dist > 5 && dist < 14 && facing) {
      // A sudden lunge, sideways and in.
      m.state = 'lunge';
      m.t = 0;
      m.lungeSide = Math.random() < 0.5 ? -1 : 1;
      m.lungeCd = rand(LUNGE.every) / rage;
      scatter(g, m.x, m.y + 0.4, m.z, [FOAM, BRINE], 12, 4, 0.14, 0.5, 6, 2);
      g.audio.tone(110, 0.25, 'sawtooth', 0.08, -60);
    } else if (huntIn) {
      // The heavy sideways scuttle: it keeps its claws to the hunter and circles in.
      const side = m.scuttleSide || (m.scuttleSide = Math.random() < 0.5 ? -1 : 1);
      m.scuttleT = (m.scuttleT ?? 3) - dt;
      if (m.scuttleT <= 0) {
        m.scuttleT = 2 + Math.random() * 3;
        m.scuttleSide = -side;
      }
      const sp = m.def.speed * (m.enraged ? 1.25 : 1);
      const inK = clamp((dist - 4.6) / 4, 0, 1);
      const a = toP + side * (Math.PI / 2) * (1 - inK * 0.55);
      mvx = Math.sin(a) * sp * (0.5 + inK * 0.5);
      mvz = Math.cos(a) * sp * (0.5 + inK * 0.5);
    } else {
      toward(home.x, home.z, m.def.speed * 0.7, 1);
    }
  } else if (st === 'lunge') {
    const a = m.yaw + m.lungeSide * 0.6;
    const v = LUNGE.v * (1 - 0.6 * clamp(m.t / LUNGE.dur, 0, 1));
    mvx = Math.sin(a) * v;
    mvz = Math.cos(a) * v;
    if (m.t > LUNGE.dur) m.state = 'chase';
  } else if (st.endsWith('wind') && BELLWARDEN_SKILLS[st.slice(0, -4)]) {
    const skill = st.slice(0, -4);
    const s = BELLWARDEN_SKILLS[skill];
    if (m.t > s.wind / rage) {
      m.state = skill;
      m.t = 0;
      m.kick = 1;
      m.clearWarn();
      strikeFx(m, skill);
      if (bellwardenSkillHits(skill, m.x, m.z, m.yaw, P.pos.x, P.pos.z)) {
        const back = lineSkill(skill) ? 3 : 0;
        P.hurt(s.dmg, m.x - Math.sin(m.yaw) * back, m.z - Math.cos(m.yaw) * back, s.knock);
      }
    }
  } else if (BELLWARDEN_SKILLS[st]) {
    const s = BELLWARDEN_SKILLS[st];
    // The surge carries it down its line; the slam is a short step. The ring check below stops both at the wall.
    const run = BELLWARDEN_LUNGE[st] || 0;
    if (run && m.t < s.strike) {
      const v = (run / s.strike) * (st === 'surge' ? 1.5 * (1 - 0.66 * clamp(m.t / s.strike, 0, 1)) : 1);
      mvx = Math.sin(m.yaw) * v;
      mvz = Math.cos(m.yaw) * v;
    }
    if (m.t > s.strike) {
      m.state = 'recover';
      m.t = 0;
      m.skillCd = rand(m.enraged ? BELLWARDEN_COOLDOWN.enraged : BELLWARDEN_COOLDOWN.calm);
      if (m.enraged) tollBetween(m);
    }
  } else if (st === 'recover') {
    if (m.t > 0.5 / rage) m.state = 'chase';
  } else {
    m.state = 'chase';
  }
  // Keep inside the nave's ring: a step that would leave it is not taken (a step back toward it always is).
  const nd = Math.hypot(m.x + mvx * dt - R.x, m.z + mvz * dt - R.z);
  if (nd > R.r - 2 && nd > Math.hypot(m.x - R.x, m.z - R.z)) {
    mvx = 0;
    mvz = 0;
  }
  if (m.enraged && m.state !== 'idle') geysers(m, dt, P, true);
  return [mvx, mvz];
}

export const think = bellwardenThink;

// ------------------------------------------------------------------------------------------------ poses

const approach = (o, key, v, k) => {
  o[key] += (v - o[key]) * k;
};

/** Water running off it, the windows' light, and (enraged) their blaze. Runs solo and on World 1. */
function ambient(m, dt, t) {
  const g = m.game;
  const glow = m.model.glow;
  const rage = raging(m) && !m.dead;
  const wind = m.state.endsWith('wind') && BELLWARDEN_STATES.has(m.state);
  if (glow) {
    const base = rage ? 1 + Math.sin(t * 7) * 0.12 : 0.72 + Math.sin(t * 1.3) * 0.06;
    const flare = wind ? 0.15 + Math.sin(m.t * 22) * 0.08 : 0;
    const k = Math.min(1.25, base + flare + (m.tollT || 0) * 0.3);
    glow.color.setRGB(k, Math.min(1.25, k * (rage ? 1.05 : 1)), k);
  }
  m.tollT = Math.max(0, (m.tollT || 0) - dt * 1.5);
  if (!g || m.dead) return;
  try {
    const s = m.baseScale || 1;
    // Drips off the tower and the claws (World 1's clock and shared dice: the same drips on every screen).
    for (const { R } of monsterEvents(m, 'drip', 14)) {
      const r = R();
      const p = r < 0.5 ? BELLWARDEN_POINTS.belfry : r < 0.75 ? BELLWARDEN_POINTS.crusher : BELLWARDEN_POINTS.cutter;
      const [x, y, z] = at(m, p);
      g.fx.emit(x + (R() - 0.5) * 2 * s, y - (r < 0.5 ? 0.6 * s : 0), z + (R() - 0.5) * 2 * s, 0, -1, 0, R() < 0.5 ? BRINE : FOAM, 0.06, 0.9, 12);
    }
    const blaze = monsterEvents(m, 'blaze', 5, rage);
    const motes = monsterEvents(m, 'spire', 8, rage);
    if (rage) {
      // The windows blaze: green light pours from the belfry and the shaft.
      for (const { R } of blaze) {
        const [x, y, z] = at(m, BELLWARDEN_POINTS.belfry);
        g.vfx.glow(x, y, z, SEA, 3.2 + R() * 1.4, 0.5, { gain: 0.7 });
      }
      for (const { R } of motes) {
        const [x, y, z] = at(m, BELLWARDEN_POINTS.spire);
        g.fx.emit(x + (R() - 0.5) * 2, y, z + (R() - 0.5) * 2, 0, 1.2, 0, SEA, 0.12, 0.9, -0.8);
      }
      if (m.puppet) geysers(m, dt, g.player, false);
    }
  } catch { /* node tests stub fx */ }
}

export function animate(m, dt, ctx) {
  const p = m.model.parts;
  const st = m.state;
  const t = ctx.t || 0;
  const wind = BELLWARDEN_STATES.has(st) && st.endsWith('wind') ? st.slice(0, -4) : null;
  const hit = !wind && BELLWARDEN_SKILLS[st] ? st : null;
  const rage = raging(m) ? BELLWARDEN_RAGE : 1;
  const wk = wind ? clamp(m.t / (BELLWARDEN_SKILLS[wind].wind / rage), 0, 1) : 0;
  const sk = hit ? clamp(m.t / BELLWARDEN_SKILLS[hit].strike, 0, 1) : 0;
  const we = ease3(wk);
  const scale = m.baseScale || 1;
  const spd = (ctx.spd || 0) / scale;
  const surging = hit === 'surge';
  const lunging = st === 'lunge';
  const walk = surging || lunging ? 1.5 : clamp(spd / 0.5, 0, 1.2);
  m.step = (m.step || 0) + dt * (surging || lunging ? 16 : 1.4 + clamp(spd, 0, 3) * 4);
  const k = Math.min(1, dt * 8);
  const kf = Math.min(1, dt * 22);
  ambient(m, dt, t);

  // Pose targets, in radians and model units. Claws: arm x (- raises), arm y (+ swings to its left),
  // hand x, finger x (- opens).
  let bodyX = Math.sin(t * 0.7) * 0.012;
  let bodyYaw = 0;
  let bodyZ = 0;
  let shellX = Math.sin(t * 0.6) * 0.02;
  let shellZ = Math.sin(t * 0.45) * 0.015 + Math.sin(m.step) * 0.03 * Math.min(1, walk);
  let bell = Math.sin(t * 1.1) * 0.07 + Math.sin(m.step) * 0.08 * Math.min(1, walk);
  let headX = Math.sin(t * 1.3) * 0.05;
  let rootY = Math.abs(Math.sin(m.step)) * 0.06 * Math.min(1, walk) + Math.sin(t * 1.2) * 0.012;
  let rootX = 0;
  let tuck = 0; // legs drawn in under the tower
  const idleSnap = Math.max(0, Math.sin(t * 0.9)) ** 8;
  const claw = [
    { ax: -0.05 + Math.sin(t * 0.8) * 0.04, ay: 0, hx: 0, fx: -0.25 * idleSnap },
    { ax: -0.08 + Math.sin(t * 0.8 + 1.4) * 0.05, ay: 0, hx: 0, fx: -0.2 * Math.max(0, Math.sin(t * 1.1 + 2)) ** 8 },
  ];
  let fast = k;

  if (wind === 'crush') {
    claw[0] = { ax: -1.05 * we, ay: -0.15 * we, hx: -0.45 * we, fx: -0.55 * we };
    bodyX = -0.1 * we;
    shellX = -0.06 * we;
    headX = -0.15 * we;
  } else if (hit === 'crush') {
    const a = ease3(clamp(sk / 0.25, 0, 1));
    const back = ease3(clamp((sk - 0.55) / 0.45, 0, 1));
    claw[0] = { ax: -1.05 + 1.45 * a - 0.4 * back, ay: -0.15 + 0.15 * a, hx: -0.45 + 0.65 * a - 0.2 * back, fx: -0.55 + 0.6 * a };
    bodyX = -0.1 + 0.2 * a - 0.1 * back;
    shellX = -0.06 + 0.1 * a - 0.04 * back;
    rootY -= 0.08 * a * (1 - back);
    fast = kf;
  } else if (wind === 'sweep') {
    claw[1] = { ax: -0.3 * we, ay: 1.0 * we, hx: -0.2 * we, fx: -0.6 * we };
    bodyYaw = 0.45 * we;
    shellZ = -0.05 * we;
  } else if (hit === 'sweep') {
    // One full turn, the cutting claw flung out level and wide open.
    bodyYaw = 0.45 - (TAU + 0.45) * ease3(sk);
    claw[1] = { ax: -0.35, ay: -0.75, hx: 0.1, fx: -0.6 };
    claw[0] = { ax: -0.2, ay: 0.3, hx: 0, fx: 0 };
    shellZ = 0.08;
    fast = kf;
  } else if (wind === 'toll') {
    // It rears back on its legs and swings the bell, harder and harder.
    bodyX = -0.18 * we;
    shellX = -0.05 * we;
    rootY += 0.25 * we;
    bell = Math.sin(m.t * 9) * 0.55 * we;
    claw[0] = { ax: -0.7 * we, ay: -0.2 * we, hx: -0.3 * we, fx: -0.4 * we };
    claw[1] = { ax: -0.7 * we, ay: 0.2 * we, hx: -0.3 * we, fx: -0.4 * we };
    headX = -0.25 * we;
  } else if (hit === 'toll') {
    const d = clamp(sk / 0.2, 0, 1);
    bodyX = -0.18 + 0.28 * d - 0.1 * clamp((sk - 0.4) / 0.6, 0, 1);
    shellX = -0.05 + 0.13 * d * (1 - sk);
    rootY += 0.25 * (1 - d) - 0.12 * d * Math.exp(-sk * 4);
    bell = Math.cos(sk * Math.PI * 5) * 0.75 * (1 - sk);
    claw[0] = { ax: 0.25 * d, ay: 0, hx: 0.1, fx: 0 };
    claw[1] = { ax: 0.25 * d, ay: 0, hx: 0.1, fx: 0 };
    fast = kf;
  } else if (wind === 'surge') {
    // Crouched low behind both claws, brine boiling round its feet.
    rootY -= 0.22 * we;
    bodyX = 0.12 * we;
    claw[0] = { ax: -0.25 * we, ay: -0.35 * we, hx: 0.2 * we, fx: 0 };
    claw[1] = { ax: -0.25 * we, ay: 0.35 * we, hx: 0.2 * we, fx: 0 };
    tuck = 0.3 * we;
    for (const { R } of monsterEvents(m, 'boil', 40, !!m.game)) {
      if (R() >= we) continue;
      try {
        const a = R() * TAU;
        m.game.fx.emit(m.x + Math.cos(a) * 3.5, m.y + 0.2, m.z + Math.sin(a) * 3.5, Math.cos(a) * 1.5, 3 + R() * 3, Math.sin(a) * 1.5, R() < 0.5 ? FOAM : BRINE, 0.14, 0.6, 9);
      } catch { /* node tests stub fx */ }
    }
  } else if (hit === 'surge') {
    rootY = 0.15 + Math.abs(Math.sin(m.step)) * 0.12;
    rootX = 0.08;
    bodyX = 0.1;
    claw[0] = { ax: -0.35, ay: -0.3, hx: 0.25, fx: -0.2 };
    claw[1] = { ax: -0.35, ay: 0.3, hx: 0.25, fx: -0.2 };
    fast = kf;
    for (const { R } of monsterEvents(m, 'surgefoam', 40, !!m.game)) {
      try {
        m.game.fx.burst(m.x + (R() - 0.5) * 6, m.y + 0.3, m.z + (R() - 0.5) * 6, [FOAM, BRINE], 3, 4, 0.16, 0.6, 7, 4);
      } catch { /* node tests stub fx */ }
    }
  } else if (wind === 'spray') {
    // It draws in under the tower, claws folded over its face, and the windows swell with light.
    tuck = 0.7 * we;
    rootY -= 0.18 * we;
    headX = 0.35 * we;
    bodyZ = -0.18 * we;
    claw[0] = { ax: -0.5 * we, ay: -0.55 * we, hx: 0.6 * we, fx: 0 };
    claw[1] = { ax: -0.5 * we, ay: 0.55 * we, hx: 0.6 * we, fx: 0 };
    shellX = -0.04 * we;
  } else if (hit === 'spray') {
    const a = ease3(clamp(sk / 0.2, 0, 1));
    tuck = 0.7 * (1 - a);
    headX = 0.35 - 0.6 * a;
    bodyZ = -0.18 * (1 - a);
    bodyX = -0.1 * a;
    claw[0] = { ax: -0.5 + 0.3 * a, ay: -0.55 + 0.9 * a, hx: 0.6 - 0.6 * a, fx: -0.5 * a };
    claw[1] = { ax: -0.5 + 0.3 * a, ay: 0.55 - 0.9 * a, hx: 0.6 - 0.6 * a, fx: -0.5 * a };
    shellX = 0.05 * a;
    fast = kf;
  } else if (lunging) {
    bodyX = 0.08;
    rootX = 0.05;
    claw[0].ax = -0.3;
    claw[1].ax = -0.3;
  } else if (st === 'recover') {
    bodyX = 0.04;
    if (m.tollT > 0) bell = Math.sin(t * 9) * 0.4 * m.tollT;
  }

  // Body and shell.
  if (hit === 'sweep') p.body.rotation.y = bodyYaw;
  else {
    if (p.body.rotation.y < -Math.PI) p.body.rotation.y += TAU;
    approach(p.body.rotation, 'y', bodyYaw, fast);
  }
  approach(p.body.rotation, 'x', bodyX, fast);
  approach(p.body.position, 'z', p.bodyZ + bodyZ, fast);
  p.body.rotation.z = Math.sin(m.step) * 0.02 * Math.min(1, walk);
  approach(p.shell.rotation, 'x', shellX, fast);
  approach(p.shell.rotation, 'z', shellZ, k);
  approach(p.bell.rotation, 'x', bell, hit === 'toll' || wind === 'toll' ? kf : k);
  approach(p.bell.rotation, 'z', Math.sin(t * 0.7) * 0.04, k);

  // Head: the eye stalks swivel, the feelers twitch.
  approach(p.head.rotation, 'x', headX, fast);
  approach(p.head.rotation, 'y', (ctx.lookSm || 0) * 0.4 + Math.sin(t * 0.8) * 0.08, k);

  // Claws.
  p.claws.forEach((c, i) => {
    const q = claw[i];
    approach(c.a.rotation, 'x', q.ax, fast);
    approach(c.a.rotation, 'y', q.ay + Math.sin(m.step + i * Math.PI) * 0.05 * Math.min(1, walk), fast);
    approach(c.h.rotation, 'x', q.hx, fast);
    approach(c.f.rotation, 'x', q.fx, fast);
  });

  // Legs: a heavy scuttle, the two sides out of step, each leg lifting and reaching as it swings.
  p.legs.forEach((L) => {
    const ph = m.step + L.row * 2.1 + (L.side > 0 ? 0 : Math.PI);
    const lift = Math.max(0, Math.cos(ph));
    approach(L.u.rotation, 'z', L.side * (lift * 0.3 * walk + tuck * 0.55), fast);
    approach(L.u.rotation, 'y', L.side * (Math.sin(ph) * 0.2 * walk) * (1 - tuck), fast);
    approach(L.l.rotation, 'z', L.side * (-lift * 0.28 * walk - tuck * 0.5), fast);
  });

  // Heavy footfalls: spray when it surges or lunges.
  for (const { R } of monsterEvents(m, 'footfall', 25, surging || lunging)) {
    try {
      m.game.fx.dust(m.x + (R() - 0.5) * 6, m.y, m.z + (R() - 0.5) * 6, 2, 1.6, FOAM);
    } catch { /* node tests stub fx */ }
  }

  if (wind) {
    const pulse = 0.03 + Math.sin(m.t * 24) * 0.02 + wk * 0.05;
    m.model.mat.emissive.setRGB(pulse * 0.2, pulse, pulse * 0.8);
  }
  return { rootY, rootX };
}

export function dead(m, dt, c) {
  const { u, ease, side, bs, dissolve } = c;
  const o = m.obj;
  const p = m.model.parts;
  const root = m.model.root;
  // The crab sags out of its doorway and its legs fold; then the whole tower keels over onto its side with a
  // last stroke of the bell, and settles in the water.
  const k1 = ease(clamp(u / 1.2, 0, 1));
  const k2 = ease(clamp((u - 1.1) / 1.3, 0, 1));
  o.position.set(m.x, m.y, m.z);
  o.rotation.set(0, m.yaw, side * 0.55 * k2 * k2);
  root.rotation.set(0.04 * k1, 0, 0);
  root.position.y = -0.6 * k1 - 0.3 * k2;
  if (p.body.rotation.y < -Math.PI) p.body.rotation.y += TAU;
  p.body.rotation.y *= Math.max(0, 1 - dt * 6);
  p.body.position.z = p.bodyZ;
  p.legs.forEach((L) => {
    L.u.rotation.z = L.side * 0.9 * k1;
    L.l.rotation.z = -L.side * 0.7 * k1;
    L.u.rotation.y *= Math.max(0, 1 - dt * 5);
  });
  p.claws.forEach((cl) => {
    cl.a.rotation.x = 0.4 * k1;
    cl.h.rotation.x = 0.2 * k1;
    cl.f.rotation.x = -0.3 * k1;
  });
  p.head.rotation.x = 0.5 * k1;
  p.shell.rotation.x = -0.05 * k1;
  p.bell.rotation.x = Math.sin(u * 6) * 0.5 * Math.exp(-u * 0.8);
  if (m.model.glow) {
    const g = Math.max(0.15, 0.9 * (1 - k2));
    m.model.glow.color.setRGB(g, g, g);
  }
  const fl = c.fl || {};
  if (!fl.toll && u > 0.2) {
    fl.toll = true;
    try {
      bellNote(m.game, 1.3);
    } catch { /* node tests stub fx */ }
  }
  if (!fl.land && u > 2.3) {
    fl.land = true;
    try {
      const g = m.game;
      shock(g, m.x, m.y, m.z, FOAM, 8);
      scatter(g, m.x, m.y + 0.8, m.z, [FOAM, BRINE, STONE, BELL.coral, BELL.verdi], 40, 8, 0.2, 1.1, 8, 4);
      tollRings(m, 9, 0.8);
      g.shake(0.75);
      g.punch?.(0.4);
    } catch { /* node tests stub fx */ }
  }
  const k3 = dissolve(2.9, 1.0, FX.death, 8);
  o.scale.setScalar(bs * (1 - k3 * k3));
}
