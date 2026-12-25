import { GIANT_BUDGE_COOLDOWN, GIANT_BUDGE_RAGE, GIANT_BUDGE_SKILLS, giantSkillHits, pickGiantSkill } from '../data/giantBudge.js';
import { BUDGE_NEST } from '../data/budgeNest.js';
import { crater, gust, scatter, shock, upheaval } from './impactFx.js';
import { soilOf } from './strikeFx.js';

/**
 * The Giant Budge Dragon of the Budge Nest. It keeps to its nest and fights with three attacks that hit
 * everyone in their area at once (src/data/giantBudge.js): a tail sweep all the way round, a wing gust
 * down a line ahead of it, and a rearing slam that shakes the nest. Each is marked on the ground while it
 * winds up. Below half health it is enraged: faster windups, barely a pause between attacks.
 *
 * Solo, this brain runs it and hurts the hunter. On World 1 the server runs it (server/world.js
 * tickGiantBudge) and hurts every hunter in the area; the client only shows the windups and the strikes
 * (`giantBudgeState`).
 */
const TAU = Math.PI * 2;
const GREEN = 0x8cff6a;
const WIND = 0xd8ffe0;
const DUST = 0xb99a6a;

function angDiff(a, b) {
  let d = (b - a) % TAU;
  if (d > Math.PI) d -= TAU;
  if (d < -Math.PI) d += TAU;
  return d;
}

const rand = ([a, b]) => a + Math.random() * (b - a);

/** The ground marking for an attack's windup: a circle round it, or a band ahead of it. */
function telegraph(m, skill, dur) {
  const s = GIANT_BUDGE_SKILLS[skill];
  if (!s) return;
  if (s.shape === 'circle') m.warn('circle', s.r, s.r, dur, true);
  else m.warn('line', s.w, s.l, dur);
}

/** First sight of a hunter: she rears her head and calls, and it is heard and felt by those who are there. */
export function giantBudgeCall(m, g) {
  m.roarT = 1.25;
  const P = g?.player?.pos;
  if (!P || Math.hypot(P.x - m.x, P.z - m.z) > 60) return;
  g.audio?.tone?.(90, 0.6, 'sawtooth', 0.14, -40);
  g.shake?.(0.2);
}

/** What the attack looks and sounds like as it lands. */
function strikeFx(m, skill) {
  const g = m.game;
  const s = GIANT_BUDGE_SKILLS[skill];
  if (!g || !s) return;
  const y = m.y + 0.2;
  try {
    if (skill === 'sweep') {
      // The tail scythes right round it and drives the turf out in a circle.
      for (const half of [0, Math.PI]) gust(g, m.x, m.y, m.z, m.yaw + half, s.r * 1.1, soilOf(m.type), { wide: Math.PI / 2, flip: -1, secs: 0.24 });
      shock(g, m.x, y, m.z, DUST, s.r * 0.45);
      g.audio.tone(110, 0.35, 'sawtooth', 0.12, -60);
    } else if (skill === 'gust') {
      for (let k = 1; k <= 6; k++) {
        const d = (k / 6) * s.l;
        const x = m.x + Math.sin(m.yaw) * d;
        const z = m.z + Math.cos(m.yaw) * d;
        // Leaves, torn grass and dust tumbling along in front of the wind.
        g.vfx.plume(x, y + 0.7, z, { color: [0xdcead0, DUST], count: 4, spread: s.w * 0.36, out: 0.6, up: 0.9, size: 0.7 + k * 0.1, life: 0.75, grow: 2.2, alpha: 0.42, lift: 0.4, drag: 1.2, dir: { x: Math.sin(m.yaw) * 9, z: Math.cos(m.yaw) * 9 } });
        g.vfx.debris(x, y + 0.6, z, { color: [0x5a9a3a, 0x7ab84a, DUST], count: 4, speed: 3, size: [0.05, 0.14], up: 3, spread: s.w * 0.3, life: 1.4, dir: { x: Math.sin(m.yaw) * 2, z: Math.cos(m.yaw) * 2 } });
        for (const off of [-0.32, 0.05, 0.3]) g.vfx.streak({ x: x - Math.sin(m.yaw) * 2 + Math.cos(m.yaw) * off * s.w, y: y + 0.7 + (k % 3) * 0.5, z: z - Math.cos(m.yaw) * 2 - Math.sin(m.yaw) * off * s.w }, { x: x + Math.sin(m.yaw) * 1.6 + Math.cos(m.yaw) * off * s.w * 1.15, y: y + 0.8 + (k % 3) * 0.5, z: z + Math.cos(m.yaw) * 1.6 - Math.sin(m.yaw) * off * s.w * 1.15 }, { color: WIND, width: 0.1, life: 0.26 + k * 0.03 });
      }
      g.audio.tone(260, 0.4, 'triangle', 0.1, -180);
    } else {
      crater(g, m.x, m.y, m.z, s.r * 0.5, soilOf(m.type));
      upheaval(g, m.x, m.y, m.z, s.r * 0.5, s.r * 0.98, soilOf(m.type), { n: 12, secs: 0.16 });
      g.vfx.ring(m.x, y + 0.1, m.z, { color: GREEN, r0: 0.5, r1: s.r * 1.1, life: 0.5, thick: 0.2, gain: 0.5 });
      scatter(g, m.x, y + 0.3, m.z, [DUST, 0x6a5232, 0x8cff6a], 22, 6, 0.16, 0.7);
      g.audio.tone(70, 0.5, 'sawtooth', 0.16, -30);
    }
    const P = g.player?.pos;
    if (P && Math.hypot(P.x - m.x, P.z - m.z) < 22) g.shake(skill === 'slam' ? 0.5 : 0.25);
  } catch { /* node tests stub fx */ }
}

/** The local hunter is pushed back by an attack the World 1 server landed (the server deals the damage). */
function shove(m, skill) {
  const P = m.game?.player;
  const s = GIANT_BUDGE_SKILLS[skill];
  if (!P || P.dead || !s || !P.knock) return;
  if (!giantSkillHits(skill, m.x, m.z, m.yaw, P.pos.x, P.pos.z)) return;
  const dx = P.pos.x - m.x;
  const dz = P.pos.z - m.z;
  const d = Math.hypot(dx, dz) || 1;
  const k = s.knock * 0.6;
  if (skill === 'gust') P.knock.set(Math.sin(m.yaw) * k, 0, Math.cos(m.yaw) * k);
  else P.knock.set((dx / d) * k, 0, (dz / d) * k);
}

/**
 * A World 1 state change from the server: mark the windup on the ground, or show the strike landing and
 * push the hunter back if they were in it.
 */
export function giantBudgeState(m, state) {
  const skill = state.endsWith('wind') ? state.slice(0, -4) : null;
  if (skill && GIANT_BUDGE_SKILLS[skill]) {
    m.atk = skill;
    const rage = m.hp < m.maxHp / 2 ? GIANT_BUDGE_RAGE : 1;
    telegraph(m, skill, GIANT_BUDGE_SKILLS[skill].wind / rage);
  } else if (GIANT_BUDGE_SKILLS[state]) {
    m.atk = state;
    m.clearWarn();
    m.kick = 1;
    strikeFx(m, state);
    shove(m, state);
  }
}

/** The solo brain. Returns the move this frame, like the other brains. */
export function giantBudgeThink(m, dt, { g, P, dx, dz, dist, sees, toP }) {
  let mvx = 0;
  let mvz = 0;
  const rage = m.enraged ? GIANT_BUDGE_RAGE : 1;
  const R = BUDGE_NEST.ring;
  const home = m.home;
  m.skillCd = (m.skillCd ?? 1.2) - dt;
  m.roarT = Math.max(0, (m.roarT || 0) - dt);
  const toward = (tx, tz, speed, stop) => {
    const ddx = tx - m.x;
    const ddz = tz - m.z;
    const d = Math.hypot(ddx, ddz);
    if (d <= stop) return;
    mvx = (ddx / d) * speed;
    mvz = (ddz / d) * speed;
    m.yaw += angDiff(m.yaw, Math.atan2(ddx, ddz)) * Math.min(1, dt * 4);
  };
  // It never leaves the nest: a hunter outside it is only watched (or caught by a gust).
  const huntIn = Math.hypot(P.pos.x - R.x, P.pos.z - R.z) < R.r + 4;
  if (m.state === 'idle' || m.state === 'wander') {
    if (sees) {
      m.state = 'chase';
      giantBudgeCall(m, g);
    } else {
      m.wanderT -= dt;
      if (m.wanderT <= 0) {
        m.wanderT = 3 + Math.random() * 3;
        const a = Math.random() * TAU;
        m.target = { x: home.x + Math.cos(a) * 3, z: home.z + Math.sin(a) * 3 };
      }
      toward(m.target.x, m.target.z, m.def.speed * 0.5, 0.7);
    }
  } else if (m.state === 'chase') {
    if (!sees && dist > m.def.aggro * 1.4) m.state = 'idle';
    m.yaw += angDiff(m.yaw, toP) * Math.min(1, dt * 5);
    const skill = m.skillCd <= 0 ? pickGiantSkill(dist, Math.random(), m.lastSkill) : null;
    if (skill) {
      m.state = `${skill}wind`;
      m.atk = skill;
      m.lastSkill = skill;
      m.t = 0;
      m.yaw = toP;
      telegraph(m, skill, GIANT_BUDGE_SKILLS[skill].wind / rage);
      g.audio.tone(skill === 'slam' ? 80 : 140, 0.4, 'sawtooth', 0.1, -40);
    } else if (huntIn) {
      toward(P.pos.x, P.pos.z, m.def.speed * (m.enraged ? 1.2 : 1), 3);
    } else {
      toward(home.x, home.z, m.def.speed * 0.7, 0.8);
    }
  } else if (m.state.endsWith('wind') && GIANT_BUDGE_SKILLS[m.state.slice(0, -4)]) {
    const skill = m.state.slice(0, -4);
    const s = GIANT_BUDGE_SKILLS[skill];
    if (m.t > s.wind / rage) {
      m.state = skill;
      m.t = 0;
      m.kick = 1;
      m.clearWarn();
      strikeFx(m, skill);
      if (giantSkillHits(skill, m.x, m.z, m.yaw, P.pos.x, P.pos.z)) {
        const fx = skill === 'gust' ? m.x - Math.sin(m.yaw) * 3 : m.x;
        const fz = skill === 'gust' ? m.z - Math.cos(m.yaw) * 3 : m.z;
        P.hurt(s.dmg, fx, fz, s.knock);
      }
    }
  } else if (GIANT_BUDGE_SKILLS[m.state]) {
    if (m.t > GIANT_BUDGE_SKILLS[m.state].strike) {
      m.state = 'recover';
      m.t = 0;
      m.skillCd = rand(m.enraged ? GIANT_BUDGE_COOLDOWN.enraged : GIANT_BUDGE_COOLDOWN.calm);
    }
  } else if (m.state === 'recover') {
    if (m.t > 0.4 / rage) m.state = 'chase';
  } else {
    m.state = 'chase';
  }
  // Keep inside the nest wall.
  const nx = m.x + mvx * dt;
  const nz = m.z + mvz * dt;
  if (Math.hypot(nx - R.x, nz - R.z) > R.r - 2) {
    mvx = 0;
    mvz = 0;
  }
  if (m.enraged && Math.random() < dt * 5) scatter(g, m.x + Math.sin(m.yaw) * 5.4, m.y + 4, m.z + Math.cos(m.yaw) * 5.4, [0x9a9a9a, 0x6a6a6a], 1, 0.8, 0.16, 0.7, -0.6, 0.5);
  return [mvx, mvz];
}
