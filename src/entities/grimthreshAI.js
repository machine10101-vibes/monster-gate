import * as THREE from 'three';
import { clamp } from '../engine/voxel.js';
import { GRIM, GRIMTHRESH_COOLDOWN, GRIMTHRESH_RAGE, GRIMTHRESH_SKILLS, GRIMTHRESH_STATES, grimthreshBaleAt, grimthreshSkillHits, pickGrimthreshSkill } from '../data/grimthresh.js';
import { GRIMTHRESH_DEN, inGrimthreshDen } from '../data/grimthreshDen.js';
import { buildBale } from './grimthreshModel.js';
import { TAU, angDiff, ease3, stateClock } from './beastMove.js';
import { heldEvents, monsterDice, monsterEvents } from './monsterDice.js';
import { worldSeconds } from '../world/worldClock.js';
import { blaze, crater, gust, later, rupture, scatter, shock, upheaval } from './impactFx.js';
import { soilOf } from './strikeFx.js';

/**
 * Grimthresh, the Wicker Harvester, in the harvest hall under the burned tithe barn. He keeps to the hall
 * (GRIMTHRESH_DEN.ring), lurching on his straw legs with the fire in his cage guttering, and strikes with attacks
 * that hit everyone in their area at once (src/data/grimthresh.js): his scythe reaps all the way round him (reap),
 * comes down over his hat onto a line ahead (slam), his burning flail whirls and lashes the ground ahead (flail),
 * the murder of crows that nests in him dives down a lane (crows), he tears the blazing bale off his back and hurls
 * it (bale), and stalks of grain spear up out of the ground in a ring round him (sheaves). Below half health the fire
 * in his cage roars out through the wicker: embers rain round him, windups are shorter, the reap goes round twice
 * and the fire can burst out of him in a ring of flame (pyre).
 *
 * Solo, `grimthreshThink` runs him and hurts the hunter. On World 1 the server runs him and hurts every hunter in
 * the area; the client only shows the windups and the strikes (`grimthreshState`).
 */
const EMBER = 0xff6a1a;
const FIRE = [GRIM.flameCore, GRIM.flameHi, GRIM.flame, GRIM.ember];
const EMBERS = [GRIM.ember, GRIM.flame, GRIM.flameHi, GRIM.emberLo];
const CHAFF = [GRIM.straw, GRIM.strawHi, GRIM.strawPale, GRIM.husk];
const EARTH = [0x4a3a28, 0x6a5238, GRIM.huskLo, GRIM.strawLo];
const CROWS = [GRIM.crow, GRIM.crowLo, GRIM.crowHi, GRIM.crowSheen];

export const FX = {
  spark: [GRIM.flameHi, GRIM.strawHi, 0xffffff],
  burst: [GRIM.straw, GRIM.wicker, GRIM.coat],
  death: [GRIM.straw, GRIM.strawHi, GRIM.wicker, GRIM.ember, GRIM.coat, GRIM.crow],
  tele: EMBER,
  accel: 5,
  accelFn: (m) => (m.state === 'slam' ? 30 : 5),
  knock: 0,
  stun: 0,
  plateY: 12.5,
  deathDur: 3.8,
  heavy: true,
  rage: 0.5,
  rageText: 'The Harvester\'s cage fire roars!',
  slowmo: true,
  lift: 0,
};

export const busy = (m) => GRIMTHRESH_STATES.has(m.state);
export const holdsWarn = (m) => GRIMTHRESH_STATES.has(m.state) && m.state.endsWith('wind');

const rand = ([a, b]) => a + Math.random() * (b - a);
const raging = (m) => m.enraged || m.hp < m.maxHp / 2;

/** The ground he keeps to: the harvest hall's ring in the den, or a ring round his post anywhere else. */
function ringOf(m) {
  const home = m.home || { x: m.x, z: m.z };
  return inGrimthreshDen(home.x, home.z) ? GRIMTHRESH_DEN.ring : { x: home.x, z: home.z, r: GRIMTHRESH_DEN.ring.r };
}

/** Where a forward lunge of `reach` ends, by the same rule the World 1 server uses: never out of his ring. */
function lungeTo(m, reach, ring) {
  for (let d = reach; d > 0; d -= 0.5) {
    const x = m.x + Math.sin(m.yaw) * d;
    const z = m.z + Math.cos(m.yaw) * d;
    if (Math.hypot(x - ring.x, z - ring.z) > ring.r - 2) continue;
    return { x, z };
  }
  return { x: m.x, z: m.z };
}

function clearBaleMark(m) {
  if (!m.baleSlot) return;
  try {
    if (m.baleSlot.owner === m) m.game.fx.cancelTelegraph(m.baleSlot);
  } catch { /* node tests stub fx */ }
  m.baleSlot = null;
}

/** The ground marking for an attack's windup: a circle or a ring round him, a band ahead, or where the bale lands. */
function telegraph(m, skill, dur) {
  const s = GRIMTHRESH_SKILLS[skill];
  if (!s) return;
  m.windAt = { x: m.x, z: m.z, yaw: m.yaw };
  if (s.shape === 'lob') {
    const at = grimthreshBaleAt(m.x, m.z, m.yaw);
    m.baleAt = at;
    clearBaleMark(m);
    try {
      const g = m.game;
      m.baleSlot = g.fx.telegraph(at.x, g.world.heightAt(at.x, at.z), at.z, 0, 'circle', s.r, s.r, EMBER, dur + 0.45);
      m.baleSlot.owner = m;
    } catch { /* node tests stub fx */ }
  } else if (s.shape === 'circle') m.warn('circle', s.r, s.r, dur, true);
  else if (s.shape === 'ring') m.warn('ring', s.r, s.r0, dur, true);
  else m.warn('line', s.w, s.l, dur);
}

const sfx = (g, ...a) => {
  try {
    g.audio.tone(...a);
  } catch { /* node tests stub audio */ }
};
const shakeNear = (m, x, z, amt) => {
  const P = m.game?.player?.pos;
  if (P && Math.hypot(P.x - x, P.z - z) < 32) m.game.shake(amt);
};

/** One full turn of the reap: a long low arc of rust and fire all the way round him, chaff flying off it. */
function reapArc(m, turn, turns) {
  const g = m.game;
  const s = GRIMTHRESH_SKILLS.reap;
  const life = (s.strike * 0.8) / turns;
  // The scythe mows a full circle: the stubble and dust fly off it, and fire runs along the edge once he burns.
  for (const half of [0, Math.PI]) later(g, half ? life * 0.45 : 0, () => gust(g, m.x, m.y, m.z, m.yaw + half + Math.PI / 2 - 0.6, s.r * 1.2, { chips: CHAFF, dust: 0xb8a070, hot: turn ? EMBER : 0 }, { wide: Math.PI / 2, flip: -1, secs: life * 0.5 }));
  for (let k = 0; k < 10; k++) {
    const a = (k / 10) * TAU;
    scatter(g, m.x + Math.sin(a) * s.r * 0.8, m.y + 0.6, m.z + Math.cos(a) * s.r * 0.8, CHAFF, 4, 4, 0.1, 0.6, 5, 1.5);
  }
  sfx(g, 260 - turn * 40, 0.4, 'sawtooth', 0.1, -180);
}

/** The scythe biting into the ground ahead: a crack of fire runs down the line, throwing earth and sparks. */
function slamCrack(m) {
  const R = monsterDice(m, 'slam');
  const g = m.game;
  const s = GRIMTHRESH_SKILLS.slam;
  const at = m.windAt || m;
  const fx = Math.sin(m.yaw);
  const fz = Math.cos(m.yaw);
  const n = 9;
  for (let k = 0; k <= n; k++) {
    const d = 3 + (k / n) * (s.l - 3);
    const x = at.x + fx * d + (R() - 0.5) * 0.6;
    const z = at.z + fz * d + (R() - 0.5) * 0.6;
    const gy = g.world.heightAt(x, z);
    g.vfx.prism(x, gy - 0.3, z, { w: 0.7 + R() * 0.4, h: 1.2 + R() * 1.2, segs: 4, color: 0x3a2a1c, core: EMBER, taper: 0.3, solid: true, rise: 0.06, hold: 0.35, fall: 0.4, tilt: 0.5, delay: k * 0.025 });
    scatter(g, x, gy + 0.3, z, k % 2 ? EARTH : EMBERS, 5, 4, 0.13, 0.6, 9, 3);
    if (k % 3 === 0) g.vfx.scorch(x, z, 1.6, 0x1a0e08, 0.5, 5);
  }
  const ex = at.x + fx * 7;
  const ez = at.z + fz * 7;
  crater(g, ex, m.y, ez, 2.6, soilOf(m.type));
  rupture(g, at.x, m.y, at.z, m.yaw, 3, s.l, soilOf(m.type), { w: 1.9, secs: 0.24 });
  g.vfx.flash(ex, m.y + 2, ez, EMBER, 3, 0.25);
  sfx(g, 60, 0.6, 'sawtooth', 0.18, -25);
  shakeNear(m, ex, ez, 0.6);
}

/** One lash of the burning flail: ahead, then left, then right. */
function lash(m, k) {
  const g = m.game;
  const s = GRIMTHRESH_SKILLS.flail;
  const at = m.windAt || m;
  const fx = Math.sin(m.yaw);
  const fz = Math.cos(m.yaw);
  const off = [0, 1, -1, 0][k % 4] * s.w * 0.28;
  const d = s.l * (0.55 + (k % 2) * 0.15);
  const x = at.x + fx * d + fz * off;
  const z = at.z + fz * d - fx * off;
  const gy = g.world.heightAt(x, z);
  crater(g, x, gy, z, 1.8, soilOf(m.type));
  blaze(g, x, gy, z, 0.9, [GRIM.flameCore, GRIM.flame], { n: 5, turn: k, tall: 0.9 });
  scatter(g, x, gy + 0.4, z, FIRE, 16, 6, 0.14, 0.7, 4, 3);
  scatter(g, x, gy + 0.3, z, CHAFF, 8, 4, 0.1, 0.8, 6, 2);
  g.vfx.ring(x, gy + 0.15, z, { color: EMBER, r0: 0.4, r1: 3.2, life: 0.4, thick: 0.3, gain: 0.9 });
  g.vfx.scorch(x, z, 2.2, 0x1a0e08, 0.5, 5);
  g.vfx.glow(x, gy + 1, z, GRIM.flame, 3, 0.35, { grow: 0.8 });
  sfx(g, 140 - k * 12, 0.25, 'sawtooth', 0.12, -60);
  shakeNear(m, x, z, 0.3);
}

/** The blazing bale comes down: it bursts in a ball of fire and flying straw. */
function baleLand(m, at) {
  const g = m.game;
  const s = GRIMTHRESH_SKILLS.bale;
  const gy = g.world.heightAt(at.x, at.z);
  crater(g, at.x, gy, at.z, s.r * 0.7, soilOf(m.type));
  blaze(g, at.x, gy, at.z, s.r * 0.35, [GRIM.flameCore, GRIM.flameHi], { n: 6, tall: 1.3, size: 1.3 });
  blaze(g, at.x, gy, at.z, s.r * 0.78, [GRIM.flameHi, GRIM.flame], { n: 10, turn: 0.4, tall: 0.8 });
  g.vfx.ring(at.x, gy + 0.15, at.z, { color: GRIM.flameHi, r0: 0.6, r1: s.r, life: 0.5, thick: 0.35, gain: 1 });
  scatter(g, at.x, gy + 1, at.z, FIRE, 40, 8, 0.18, 0.9, 3, 4);
  scatter(g, at.x, gy + 1, at.z, CHAFF, 30, 7, 0.12, 1.4, 6, 4);
  g.vfx.glow(at.x, gy + 1.5, at.z, GRIM.flame, 6, 0.5, { grow: 1.2 });
  g.vfx.flash(at.x, gy + 2, at.z, EMBER, 4, 0.35);
  g.vfx.scorch(at.x, at.z, s.r * 0.9, 0x140a06, 0.6, 6);
  sfx(g, 50, 0.8, 'sawtooth', 0.18, -20);
  shakeNear(m, at.x, at.z, 0.55);
}

/** Stalks of grain spear up out of the ground in a ring round him, from just beyond his feet to the ring's edge. */
function sheafRing(m) {
  const R = monsterDice(m, 'sheaf');
  const g = m.game;
  const s = GRIMTHRESH_SKILLS.sheaves;
  const at = m.windAt || m;
  for (let rad = s.r0 + 0.8; rad <= s.r - 0.4; rad += 2.1) {
    const n = Math.round(rad * 1.9);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + rad * 0.7;
      const x = at.x + Math.cos(a) * rad;
      const z = at.z + Math.sin(a) * rad;
      const gy = g.world.heightAt(x, z);
      g.vfx.prism(x, gy - 0.3, z, { w: 0.35 + R() * 0.2, h: 2.4 + R() * 1.6, segs: 4, color: GRIM.straw, core: GRIM.grainHi, taper: 0.06, solid: true, rise: 0.08, hold: 0.55, fall: 0.35, tilt: 0.3, delay: (rad - s.r0) * 0.035 });
    }
    g.vfx.ring(at.x, m.y + 0.2, at.z, { color: GRIM.grainHi, r0: rad - 0.5, r1: rad + 0.8, life: 0.4, thick: 0.25, gain: 0.7, delay: (rad - s.r0) * 0.035 });
  }
  upheaval(g, at.x, m.y, at.z, s.r0, s.r, { chips: EARTH, dust: 0xa89468, hot: 0 }, { n: 14, secs: 0.26 });
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * TAU;
    scatter(g, at.x + Math.cos(a) * s.r * 0.7, m.y + 0.5, at.z + Math.sin(a) * s.r * 0.7, CHAFF, 5, 4, 0.1, 0.9, 5, 3);
  }
  sfx(g, 75, 0.7, 'sawtooth', 0.15, 30);
  shakeNear(m, at.x, at.z, 0.45);
}

/** Enraged: the fire bursts out through the wicker of his cage in a ring of flame all round him. */
function pyreNova(m) {
  const R = monsterDice(m, 'pyre');
  const g = m.game;
  const s = GRIMTHRESH_SKILLS.pyre;
  const y = m.y + 0.2;
  g.vfx.ring(m.x, y + 0.1, m.z, { color: EMBER, r0: 1, r1: s.r * 1.05, life: 0.6, thick: 0.45, gain: 1 });
  for (const [rad, n] of [[3.4, 7], [6.8, 11], [s.r - 0.8, 15]]) later(g, rad * 0.02, () => blaze(g, m.x, m.y, m.z, rad, [GRIM.flameCore, GRIM.flame], { n, turn: rad, tall: 1.2, size: 1.3 }));
  g.vfx.ring(m.x, m.y + 7, m.z, { color: GRIM.flame, r0: 1, r1: 9, life: 0.5, thick: 0.3, gain: 0.8, axis: 'cam' });
  for (let k = 0; k < 24; k++) {
    const a = (k / 24) * TAU;
    const r = s.r * (0.5 + (k % 3) * 0.2);
    const x = m.x + Math.cos(a) * r;
    const z = m.z + Math.sin(a) * r;
    g.vfx.prism(x, g.world.heightAt(x, z) - 0.2, z, { w: 0.8, h: 2.5 + R() * 2, segs: 5, color: GRIM.ember, core: GRIM.flameCore, taper: 0.1, solid: false, rise: 0.08, hold: 0.25, fall: 0.35, tilt: 0.2, delay: r * 0.02 });
  }
  scatter(g, m.x, m.y + 7, m.z, FIRE, 60, 10, 0.2, 1.1, 2, 3);
  g.vfx.glow(m.x, m.y + 7, m.z, GRIM.flameHi, 10, 0.5, { grow: 1.6 });
  g.vfx.flash(m.x, m.y + 6, m.z, EMBER, 5, 0.45);
  g.vfx.scorch(m.x, m.z, s.r * 0.95, 0x140a06, 0.55, 6);
  sfx(g, 45, 1, 'sawtooth', 0.2, -10);
  shakeNear(m, m.x, m.z, 0.75);
}

/** What the attack looks and sounds like as it starts landing; the rest plays out in `animate`. */
function strikeFx(m, skill) {
  const g = m.game;
  const s = GRIMTHRESH_SKILLS[skill];
  if (!g || !s) return;
  m.beat = 0;
  try {
    if (skill === 'reap') {
      sfx(g, 320, 0.3, 'triangle', 0.08, -200);
    } else if (skill === 'crows') {
      scatter(g, m.x, m.y + 11, m.z, CROWS, 30, 6, 0.16, 1.2, 1, 2);
      for (let k = 0; k < 4; k++) sfx(g, 900 - k * 120, 0.12, 'square', 0.05, -500, k * 0.09);
      shakeNear(m, m.x, m.z, 0.2);
    } else if (skill === 'bale') {
      sfx(g, 180, 0.4, 'triangle', 0.1, -80);
    } else if (skill === 'sheaves') {
      sheafRing(m);
    } else if (skill === 'pyre') {
      pyreNova(m);
    }
  } catch { /* node tests stub fx */ }
}

/** Crows leave a hunter pecked and slowed; the grain snares them. */
function slow(P, s, skill) {
  if (!s.slow || P.dead) return;
  try {
    if (!(P.chillT > 0)) P.game.hud.floatText(...P.game.screenOf(P.pos.x, P.pos.y + 2.3, P.pos.z), skill === 'crows' ? 'Mobbed by crows' : 'Snared by the grain', 'gold');
  } catch { /* node tests stub the hud */ }
  P.chillT = Math.max(P.chillT || 0, s.slow);
}

/** Which way an attack throws a hunter: down the line for the lines, outward for the rest. */
const lineSkill = (skill) => GRIMTHRESH_SKILLS[skill]?.shape === 'line';

/** The local hunter is pushed back (and slowed) by an attack the World 1 server landed. */
function shove(m, skill) {
  const P = m.game?.player;
  const s = GRIMTHRESH_SKILLS[skill];
  if (!P || P.dead || !s || !P.knock) return;
  // Judged from where he stood as he wound up (the server may already have carried him forward).
  const x = m.windAt?.x ?? m.x;
  const z = m.windAt?.z ?? m.z;
  if (!grimthreshSkillHits(skill, x, z, m.yaw, P.pos.x, P.pos.z)) return;
  const at = s.shape === 'lob' ? grimthreshBaleAt(x, z, m.yaw) : { x, z };
  const dx = P.pos.x - at.x;
  const dz = P.pos.z - at.z;
  const d = Math.hypot(dx, dz) || 1;
  const k = s.knock * 0.6;
  if (lineSkill(skill)) P.knock.set(Math.sin(m.yaw) * k, 0, Math.cos(m.yaw) * k);
  else P.knock.set((dx / d) * k, 0, (dz / d) * k);
  slow(P, s, skill);
}

/**
 * A World 1 state change from the server: mark the windup on the ground, or show the strike landing and push the
 * hunter back if they were in it.
 */
export function grimthreshState(m, state) {
  const skill = state.endsWith('wind') ? state.slice(0, -4) : null;
  if (skill && GRIMTHRESH_SKILLS[skill]) {
    m.atk = skill;
    const rage = raging(m) ? GRIMTHRESH_RAGE : 1;
    telegraph(m, skill, GRIMTHRESH_SKILLS[skill].wind / rage);
  } else if (GRIMTHRESH_SKILLS[state]) {
    m.atk = state;
    m.clearWarn();
    if (!m.windAt) m.windAt = { x: m.x, z: m.z, yaw: m.yaw };
    m.kick = 1;
    strikeFx(m, state);
    shove(m, state);
  } else clearBaleMark(m);
}

/** The solo brain. Returns the move this frame, like the other brains. */
export function grimthreshThink(m, dt, { g, P, dist, sees, toP }) {
  let mvx = 0;
  let mvz = 0;
  const rage = m.enraged ? GRIMTHRESH_RAGE : 1;
  const R = ringOf(m);
  const home = m.home || R;
  m.skillCd = (m.skillCd ?? 1.4) - dt;

  const toward = (tx, tz, speed, stop) => {
    const ddx = tx - m.x;
    const ddz = tz - m.z;
    const d = Math.hypot(ddx, ddz);
    if (d <= stop) return;
    m.yaw += angDiff(m.yaw, Math.atan2(ddx, ddz)) * Math.min(1, dt * 2.6);
    const k = clamp(1 - Math.abs(angDiff(m.yaw, Math.atan2(ddx, ddz))) / 1.2, 0, 1);
    mvx = Math.sin(m.yaw) * speed * k;
    mvz = Math.cos(m.yaw) * speed * k;
  };
  const huntIn = Math.hypot(P.pos.x - R.x, P.pos.z - R.z) < R.r + 4;
  const st = m.state;
  if (st === 'idle' || st === 'wander') {
    if (sees) {
      m.state = 'chase';
      g.audio.tone(110, 0.9, 'sawtooth', 0.1, -40);
      g.shake(0.25);
    } else {
      m.wanderT = (m.wanderT ?? 0) - dt;
      if (m.wanderT <= 0 || !m.target) {
        m.wanderT = 5 + Math.random() * 4;
        const a = Math.random() * TAU;
        m.target = { x: home.x + Math.cos(a) * 3, z: home.z + Math.sin(a) * 3 };
      }
      toward(m.target.x, m.target.z, m.def.speed * 0.35, 0.9);
    }
  } else if (st === 'chase') {
    if (!sees && dist > m.def.aggro * 1.4) m.state = 'idle';
    m.yaw += angDiff(m.yaw, toP) * Math.min(1, dt * 3);
    const facing = Math.abs(angDiff(m.yaw, toP)) < 0.5;
    const skill = m.skillCd <= 0 && facing && huntIn ? pickGrimthreshSkill(dist, Math.random(), m.lastSkill, !!m.enraged) : null;
    if (skill) {
      m.state = `${skill}wind`;
      m.atk = skill;
      m.lastSkill = skill;
      m.t = 0;
      m.yaw = toP;
      telegraph(m, skill, GRIMTHRESH_SKILLS[skill].wind / rage);
      g.audio.tone(skill === 'pyre' ? 70 : skill === 'crows' ? 600 : 160, 0.45, skill === 'crows' ? 'square' : 'triangle', 0.07, -60);
    } else if (huntIn) {
      toward(P.pos.x, P.pos.z, m.def.speed * (m.enraged ? 1.3 : 1), 5);
    } else {
      toward(home.x, home.z, m.def.speed * 0.7, 1);
    }
  } else if (st.endsWith('wind') && GRIMTHRESH_SKILLS[st.slice(0, -4)]) {
    const skill = st.slice(0, -4);
    const s = GRIMTHRESH_SKILLS[skill];
    if (m.t > s.wind / rage) {
      m.state = skill;
      m.t = 0;
      m.kick = 1;
      m.clearWarn();
      m.lungeTo = s.lunge ? lungeTo(m, s.lunge, R) : null;
      strikeFx(m, skill);
      if (grimthreshSkillHits(skill, m.x, m.z, m.yaw, P.pos.x, P.pos.z)) {
        // The lines throw a hunter down their length; the bale out from where it lands; the rest away from him.
        const at = s.shape === 'lob' ? grimthreshBaleAt(m.x, m.z, m.yaw) : null;
        const back = lineSkill(skill) ? 3 : 0;
        const fx = at ? at.x : m.x - Math.sin(m.yaw) * back;
        const fz = at ? at.z : m.z - Math.cos(m.yaw) * back;
        if (P.hurt(s.dmg, fx, fz, s.knock)) slow(P, s, skill);
      }
    }
  } else if (GRIMTHRESH_SKILLS[st]) {
    const s = GRIMTHRESH_SKILLS[st];
    // The slam carries him a step forward (never out of the ring: the target was worked out inside it).
    if (m.lungeTo && m.t < s.strike * 0.4) {
      mvx = (m.lungeTo.x - m.x) * 10;
      mvz = (m.lungeTo.z - m.z) * 10;
    }
    if (m.t > s.strike) {
      m.state = 'recover';
      m.t = 0;
      m.lungeTo = null;
      m.skillCd = rand(m.enraged ? GRIMTHRESH_COOLDOWN.enraged : GRIMTHRESH_COOLDOWN.calm);
    }
  } else if (st === 'recover') {
    if (m.t > 0.5 / rage) m.state = 'chase';
  } else {
    m.state = 'chase';
  }
  // Keep inside the hall's ring: a step that would leave it is not taken (a step back toward it always is).
  const nd = Math.hypot(m.x + mvx * dt - R.x, m.z + mvz * dt - R.z);
  if (nd > R.r - 2 && nd > Math.hypot(m.x - R.x, m.z - R.z)) {
    mvx = 0;
    mvz = 0;
  }
  return [mvx, mvz];
}

export const think = grimthreshThink;

// ------------------------------------------------------------------------------------------------ the hurled bale

/** The blazing bale in flight from his hand to where it lands; it bursts there. */
function throwBale(m) {
  const R = monsterDice(m, 'bale');
  const g = m.game;
  const to = m.windAt ? grimthreshBaleAt(m.windAt.x, m.windAt.z, m.yaw) : grimthreshBaleAt(m.x, m.z, m.yaw);
  const lx = Math.cos(m.yaw);
  const lz = -Math.sin(m.yaw);
  const bs = m.baseScale || 1;
  const from = { x: m.x + lx * 1.6 * bs - Math.sin(m.yaw) * 0.5, y: m.y + 5.4 * bs, z: m.z + lz * 1.6 * bs - Math.cos(m.yaw) * 0.5 };
  let mesh = null;
  if (g?.scene && THREE.Object3D) {
    try {
      mesh = buildBale();
      mesh.scale.setScalar(bs);
      mesh.position.set(from.x, from.y, from.z);
      g.scene.add(mesh);
    } catch { mesh = null; }
  }
  m.bales ||= [];
  m.bales.push({ mesh, from, to, t: 0, dur: 0.42, spin: (R() - 0.5) * 8 });
}

/** Off this screen with a bale in the air: it goes with him. */
export function gone(m) {
  clearBaleMark(m);
  for (const b of m.bales || []) b.mesh?.parent?.remove(b.mesh);
  m.bales = null;
}

function tickBales(m, dt) {
  if (!m.bales?.length) return;
  const g = m.game;
  for (const b of m.bales) {
    b.t += dt;
    const k = clamp(b.t / b.dur, 0, 1);
    const gy = g?.world ? g.world.heightAt(b.to.x, b.to.z) : 0;
    const x = b.from.x + (b.to.x - b.from.x) * k;
    const z = b.from.z + (b.to.z - b.from.z) * k;
    const y = b.from.y + (gy + 0.8 - b.from.y) * k + Math.sin(k * Math.PI) * 4;
    if (b.mesh) {
      b.mesh.position.set(x, y, z);
      b.mesh.rotation.x += b.spin * dt;
      b.mesh.rotation.y += b.spin * 0.6 * dt;
    }
    try {
      for (const { R } of heldEvents(m, b, 'trail', 60)) g.fx.emit(x, y + 0.5, z, (R() - 0.5) * 2, 1.5, (R() - 0.5) * 2, EMBERS[(R() * 4) | 0], 0.14, 0.5, -1);
      if (k >= 1 && !b.done) {
        b.done = true;
        clearBaleMark(m);
        baleLand(m, b.to);
      }
    } catch { /* node tests stub fx */ }
    if (k >= 1) b.done = true;
  }
  for (const b of m.bales) if (b.done && b.mesh) b.mesh.parent?.remove(b.mesh);
  m.bales = m.bales.filter((b) => !b.done);
}

// ------------------------------------------------------------------------------------------------ poses

const approach = (o, key, v, k) => {
  o[key] += (v - o[key]) * k;
};

/** The murder that wheels round his hat, and dives down a lane when he calls it. Local (model) coordinates. */
function flyCrows(m, dt, t, mode, q, enraged) {
  const p = m.model.parts;
  const k = Math.min(1, dt * 6);
  p.wheel.forEach((c, i) => {
    let x;
    let y;
    let z;
    let head;
    const speed = c.speed * (mode === 'call' ? 2.4 : enraged ? 1.5 : 1);
    c.a = (c.a ?? c.phase) + dt * speed;
    // On World 1 the wheel keeps to World 1's clock, so every screen shows each crow at the same place on it.
    if (m.serverAuthoritative && mode !== 'call') c.a += angDiff(c.a, c.phase + (worldSeconds() % 3600) * speed) * Math.min(1, dt * 0.8);
    const r = c.r * (mode === 'call' ? 0.6 : 1);
    const ox = Math.cos(c.a) * r;
    const oz = Math.sin(c.a) * r;
    const oy = c.y + Math.sin(t * 2 + c.phase) * 0.35 + (mode === 'call' ? 1.2 : 0);
    if (mode === 'dive') {
      // Each crow in turn: down out of the air onto the lane, along it, and up again at the far end.
      const u = clamp((q - i * 0.1) / 0.7, 0, 1);
      const lane = 2 + (i / 3) * 9;
      const side = (i % 2 ? 1 : -1) * 0.8;
      const dx = side;
      const dy = 0.7;
      const dz = lane;
      if (u < 0.55) {
        const w = ease3(u / 0.55);
        x = ox + (dx - ox) * w;
        y = oy + (dy - oy) * w;
        z = oz + (dz - oz) * w;
      } else {
        const w = (u - 0.55) / 0.45;
        x = dx;
        y = dy + w * w * 5;
        z = dz + w * 5;
      }
      head = 0;
      c.g.position.set(x, y, z);
    } else {
      x = ox;
      y = oy;
      z = oz;
      head = Math.atan2(-Math.sin(c.a), Math.cos(c.a));
      c.g.position.x += (x - c.g.position.x) * k;
      c.g.position.y += (y - c.g.position.y) * k;
      c.g.position.z += (z - c.g.position.z) * k;
    }
    c.g.rotation.y += angDiff(c.g.rotation.y, head) * k;
    c.g.rotation.z = mode === 'dive' ? 0 : 0.35;
    const flap = Math.sin(t * (mode === 'idle' ? 11 : 20) + c.phase * 3);
    for (const w of c.wings) w.g.rotation.z = w.side * (0.15 + flap * 0.75);
  });
}

export function animate(m, dt, ctx) {
  const p = m.model.parts;
  const st = m.state;
  const t = ctx.t || 0;
  const bt = stateClock(m, dt);
  const g = m.game;
  const wind = GRIMTHRESH_STATES.has(st) && st.endsWith('wind') ? st.slice(0, -4) : null;
  const hit = !wind && GRIMTHRESH_SKILLS[st] ? st : null;
  const enraged = raging(m);
  const rage = enraged ? GRIMTHRESH_RAGE : 1;
  const wk = wind ? clamp(bt / (GRIMTHRESH_SKILLS[wind].wind / rage), 0, 1) : 0;
  const sk = hit ? clamp(bt / GRIMTHRESH_SKILLS[hit].strike, 0, 1) : 0;
  const we = ease3(wk);
  const scale = m.baseScale || 1;
  const spd = (ctx.spd || 0) / scale;
  const walk = hit || wind ? 0 : clamp(spd / 0.45, 0, 1);
  m.step = (m.step || 0) + dt * (1.2 + clamp(spd, 0, 3) * 3.2);
  const k = Math.min(1, dt * 7);
  const kf = Math.min(1, dt * 22);
  if (!wind && !hit) {
    m.beat = 0;
    if (st !== 'recover') m.windAt = null;
  }
  if (!(wind === 'bale') && !m.bales?.length && m.baleSlot && !hit) clearBaleMark(m);
  tickBales(m, dt);

  // A scarecrow come loose from its pole: he lolls and sways, his head tipping, never quite upright.
  const sway = Math.sin(t * 0.9) * 0.06;
  let bodyX = 0;
  let chestX = 0.06 + Math.sin(t * 0.7) * 0.025;
  let chestY = sway * 0.5 + (ctx.lookSm || 0) * 0.25;
  let chestZ = -sway * 0.4;
  let headX = Math.sin(t * 0.8 + 1) * 0.06;
  let headY = (ctx.lookSm || 0) * 0.35;
  let headZ = 0.14 + sway * 1.4;
  let rootY = Math.abs(Math.sin(m.step)) * 0.05 * walk;
  let rootX = 0;
  let crouch = 0;
  let fire = enraged ? 1.18 : 1;
  let spin = null;
  // Arms: [upper about x, spread about z, forearm about x]; 0 is the left (the flail), 1 the right (the scythe).
  const arm = [[0.08, 0.12, -0.25], [0.05, 0.1, -0.2]];
  const scy = [0, 0, 0];
  const fl = [0, 0];
  let flailSpin = 0;
  let crows = 'idle';
  let crowQ = 0;
  let fast = k;
  let baleShow = 1;

  if (wind === 'reap') {
    // He crouches and twists away, the scythe swung out low behind him.
    crouch = 0.35 * we;
    spin = -0.6 * we;
    chestX = 0.12 * we;
    arm[1] = [0.35 * we, 0.5 * we, -0.3 * we];
    scy[2] = 2.15 * we;
    arm[0] = [-0.3 * we, 0.6 * we, -0.4 * we];
    headZ = 0.14 * (1 - we);
  } else if (hit === 'reap') {
    // Round he goes on his pole, once (twice enraged), the scythe level and the blade skimming the ground.
    const turns = enraged ? 2 : 1;
    const e = ease3(clamp(sk / 0.82, 0, 1));
    spin = -0.6 + (turns * TAU + 0.6) * e;
    crouch = 0.35 * (1 - clamp((sk - 0.8) / 0.2, 0, 1));
    chestX = 0.12;
    arm[1] = [0.1, 0.55, -0.2];
    scy[2] = 2.15;
    arm[0] = [-0.3, 0.7, -0.4];
    fast = kf;
    const turnAt = (n) => n / turns;
    while (g && (m.beat || 0) < turns && e >= turnAt(m.beat || 0) - 0.02) {
      try {
        reapArc(m, m.beat || 0, turns);
      } catch { /* node tests stub fx */ }
      m.beat = (m.beat || 0) + 1;
    }
    for (const { R } of monsterEvents(m, 'reapchaff', 50, g)) {
      try {
        const a = m.yaw + spin + Math.PI / 2;
        g.fx.emit(m.x - Math.sin(a) * 7, m.y + 0.8, m.z - Math.cos(a) * 7, 0, 2, 0, CHAFF[(R() * 4) | 0], 0.12, 0.6, 4);
      } catch { /* node tests stub fx */ }
    }
  } else if (wind === 'slam') {
    // The scythe goes up over his hat in both hands, the blade hanging behind him.
    chestX = -0.3 * we;
    headX = -0.15 * we;
    arm[1] = [-2.9 * we, 0.05, -0.2 * we];
    arm[0] = [-2.7 * we, -0.25 * we, -0.4 * we];
    scy[0] = 2.1 * we;
    rootY += 0.15 * we;
  } else if (hit === 'slam') {
    // ...and comes down: the blade bites into the ground ahead of him.
    const d = ease3(clamp(sk / 0.22, 0, 1));
    const up = ease3(clamp((sk - 0.72) / 0.28, 0, 1));
    chestX = -0.3 + 0.75 * d - 0.35 * up;
    headX = -0.15 + 0.35 * d;
    arm[1] = [-2.9 + 1.75 * d + 0.9 * up, 0.05, -0.2];
    arm[0] = [-2.7 + 1.65 * d + 0.9 * up, -0.25 * (1 - up), -0.4];
    scy[0] = 2.1 + 0.85 * d - 2.6 * up;
    crouch = 0.35 * d * (1 - up);
    fast = kf;
    if (g && !m.beat && sk >= 0.2) {
      m.beat = 1;
      try {
        slamCrack(m);
      } catch { /* node tests stub fx */ }
    }
  } else if (wind === 'flail') {
    // The flail goes up and whirls over his head, faster and faster, its straw roaring.
    arm[0] = [-2.75 * we, 0.2 * we, -0.15 * we];
    chestX = -0.12 * we;
    chestY = 0.2 * we;
    m.flailA = (m.flailA || 0) + dt * (4 + we * 14);
    flailSpin = m.flailA;
    fl[1] = 1.25 * we;
    for (const { R } of monsterEvents(m, 'flailembers', 40, g)) {
      if (R() >= we) continue;
      try {
        const a = m.flailA;
        const lx = Math.cos(m.yaw);
        const lz = -Math.sin(m.yaw);
        g.fx.emit(m.x + lx * 2 * scale + Math.cos(a) * 3, m.y + 12 * scale * 0.55, m.z + lz * 2 * scale + Math.sin(a) * 3, 0, 1, 0, EMBERS[(R() * 4) | 0], 0.15, 0.5, -1);
      } catch { /* node tests stub fx */ }
    }
  } else if (hit === 'flail') {
    // Three lashes (four enraged): ahead, to his left, to his right, ahead again.
    const n = enraged ? 4 : 3;
    const ph = sk * n;
    const j = Math.min(n - 1, Math.floor(ph));
    const s = Math.sin(clamp(ph - j, 0, 1) * Math.PI);
    const dir = [0, 1, -1, 0][j];
    arm[0] = [-2.6 + 1.9 * s, 0.2 + dir * 0.35 * s, -0.2];
    chestY = dir * 0.35 * s;
    chestX = -0.1 + 0.3 * s;
    fl[0] = -1.2 * s;
    fl[1] = 0.3 * (1 - s);
    fast = kf;
    if (g && (m.beat || 0) < n && ph >= (m.beat || 0) + 0.45) {
      try {
        lash(m, m.beat || 0);
      } catch { /* node tests stub fx */ }
      m.beat = (m.beat || 0) + 1;
    }
  } else if (wind === 'crows') {
    // Head thrown back, arms flung wide: the crows rise screaming out of his coat and gather over him.
    headX = -0.55 * we;
    chestX = -0.3 * we;
    arm[0] = [-0.6 * we, 0.95 * we, -0.2];
    arm[1] = [-0.6 * we, 0.95 * we, -0.2];
    crows = 'call';
    for (const { R } of monsterEvents(m, 'crowcall', 25, g)) {
      try {
        const a = R() * TAU;
        g.fx.emit(m.x + Math.cos(a) * 2, m.y + 9 + R() * 3, m.z + Math.sin(a) * 2, Math.cos(a) * 2, 2.5, Math.sin(a) * 2, CROWS[(R() * 4) | 0], 0.14, 0.9, -0.5);
      } catch { /* node tests stub fx */ }
    }
  } else if (hit === 'crows') {
    // ...and he flings them at the hunter: the murder pours down the lane.
    const d = ease3(clamp(sk / 0.2, 0, 1));
    headX = -0.55 + 0.75 * d;
    chestX = -0.3 + 0.45 * d;
    arm[0] = [-0.6 - 0.8 * d, 0.95 - 0.7 * d, -0.2];
    arm[1] = [-0.6 - 0.8 * d, 0.95 - 0.7 * d, -0.2];
    crows = 'dive';
    crowQ = sk;
    fast = kf;
    for (const { R } of monsterEvents(m, 'crowdive', 70, g)) {
      try {
        const s = GRIMTHRESH_SKILLS.crows;
        const at = m.windAt || m;
        const fx = Math.sin(m.yaw);
        const fz = Math.cos(m.yaw);
        const along = (0.15 + R() * 0.85) * s.l * Math.min(1, sk * 1.6);
        const across = (R() - 0.5) * s.w;
        g.fx.emit(at.x + fx * along + fz * across, m.y + 0.6 + R() * 2, at.z + fz * along - fx * across, fx * 7, -0.5, fz * 7, CROWS[(R() * 4) | 0], 0.16 + R() * 0.1, 0.5, 0);
        if (R() < 0.15) scatter(g, at.x + fx * along, m.y + 0.8, at.z + fz * along, [GRIM.crowEye, GRIM.crow], 3, 2, 0.08, 0.3, 4, 1);
      } catch { /* node tests stub fx */ }
    }
  } else if (wind === 'bale') {
    // He reaches over his shoulder and tears the blazing bale off his back.
    arm[0] = [-3.25 * we, -0.2 * we, -0.7 * we];
    chestX = -0.25 * we;
    chestY = 0.35 * we;
    headX = -0.1 * we;
    if (wk > 0.6) baleShow = 0;
    for (const { R } of monsterEvents(m, 'baleembers', 30, g && wk > 0.6)) {
      try {
        g.fx.emit(m.x - Math.sin(m.yaw) * 2, m.y + 8 * scale * 0.55, m.z - Math.cos(m.yaw) * 2, 0, 1.6, 0, EMBERS[(R() * 4) | 0], 0.16, 0.5, -1);
      } catch { /* node tests stub fx */ }
    }
  } else if (hit === 'bale') {
    // ...and hurls it overarm.
    const d = ease3(clamp(sk / 0.25, 0, 1));
    arm[0] = [-3.25 + 2.2 * d, -0.2, -0.7 + 0.5 * d];
    chestX = -0.25 + 0.5 * d;
    chestY = 0.35 - 0.65 * d;
    baleShow = 0;
    fast = kf;
    if (g && !m.beat && sk >= 0.12) {
      m.beat = 1;
      throwBale(m);
    }
  } else if (wind === 'sheaves') {
    // He lifts the scythe in both hands, snath down like a stake.
    arm[1] = [-1.3 * we, 0.05, -0.4 * we];
    arm[0] = [-1.2 * we, -0.35 * we, -0.5 * we];
    scy[0] = 1.5 * we;
    chestX = -0.1 * we;
    rootY += 0.2 * we;
    headX = 0.25 * we;
  } else if (hit === 'sheaves') {
    // ...and drives it into the earth.
    const d = ease3(clamp(sk / 0.15, 0, 1));
    const up = ease3(clamp((sk - 0.75) / 0.25, 0, 1));
    arm[1] = [-1.3 + 0.7 * d + 0.6 * up, 0.05, -0.4];
    arm[0] = [-1.2 + 0.6 * d + 0.6 * up, -0.35 * (1 - up), -0.5];
    scy[0] = 1.5 - 0.3 * d - 1.2 * up;
    chestX = -0.1 + 0.4 * d * (1 - up);
    crouch = 0.45 * d * (1 - up);
    headX = 0.25 * (1 - up);
    fast = kf;
  } else if (wind === 'pyre') {
    // Arms flung wide, the cage fire swelling until it pours out between the withies.
    arm[0] = [-0.4 * we, 1.25 * we, -0.15];
    arm[1] = [-0.4 * we, 1.25 * we, -0.15];
    scy[2] = -0.6 * we;
    chestX = -0.38 * we;
    headX = -0.4 * we;
    fire *= 1 + 0.25 * we;
    for (const { R } of monsterEvents(m, 'pyrebuild', 60, g)) {
      try {
        const a = R() * TAU;
        const r = 9 + R() * 3;
        g.fx.emit(m.x + Math.cos(a) * r, m.y + 0.6, m.z + Math.sin(a) * r, -Math.cos(a) * 9, 3.5, -Math.sin(a) * 9, EMBERS[(R() * 4) | 0], 0.15, 0.9, 0);
      } catch { /* node tests stub fx */ }
    }
  } else if (hit === 'pyre') {
    const d = ease3(clamp(sk / 0.2, 0, 1));
    arm[0] = [-0.4 - 0.5 * d, 1.25 + 0.2 * d, -0.15];
    arm[1] = [-0.4 - 0.5 * d, 1.25 + 0.2 * d, -0.15];
    chestX = -0.38 + 0.2 * d;
    headX = -0.4 + 0.2 * d;
    fire *= 1.25 + 0.12 * (1 - sk) - 0.25 * sk;
    rootY -= 0.15 * d;
    fast = kf;
  } else if (st === 'recover') {
    chestX = 0.14;
    baleShow = 0.5;
  }

  // His legs: a heavy stride, the straw feet dragging; they fold when he crouches.
  p.legs.forEach((L) => {
    const ph = m.step + (L.side > 0 ? 0 : Math.PI);
    approach(L.u.rotation, 'x', -Math.sin(ph) * 0.34 * walk - crouch * 0.55, k);
    approach(L.l.rotation, 'x', Math.max(0, Math.sin(ph + 0.9)) * 0.55 * walk + crouch * 1.0, k);
    approach(L.u.rotation, 'z', L.side * (0.03 + crouch * 0.12), k);
  });
  rootY -= crouch * 0.85;
  bodyX = crouch * 0.25;
  // The arms swing with the stride unless they are busy.
  if (!wind && !hit) {
    arm[0][0] += Math.sin(m.step) * 0.22 * walk;
    arm[1][0] -= Math.sin(m.step) * 0.12 * walk;
  }

  // The torso, the head lolling on its stuffed neck.
  if (spin !== null) p.body.rotation.y = spin;
  else {
    p.body.rotation.y = angDiff(0, p.body.rotation.y);
    approach(p.body.rotation, 'y', 0, k);
  }
  approach(p.body.rotation, 'x', bodyX, fast);
  p.body.rotation.z = Math.sin(m.step) * 0.035 * walk + sway * 0.3;
  approach(p.chest.rotation, 'x', chestX, fast);
  approach(p.chest.rotation, 'y', chestY, fast);
  approach(p.chest.rotation, 'z', chestZ, k);
  approach(p.head.rotation, 'x', headX, fast);
  approach(p.head.rotation, 'y', headY, k);
  approach(p.head.rotation, 'z', headZ, k);
  p.hat.rotation.z = Math.sin(t * 1.7) * 0.03 + Math.sin(m.step) * 0.04 * walk;
  p.hat.rotation.x = -0.1 - Math.max(0, -p.head.rotation.x) * 0.25;
  p.arms.forEach((A, i) => {
    approach(A.a.rotation, 'x', arm[i][0], fast);
    approach(A.a.rotation, 'z', A.side * arm[i][1], fast);
    approach(A.b.rotation, 'x', arm[i][2], fast);
  });
  approach(p.scythe.rotation, 'x', scy[0], fast);
  approach(p.scythe.rotation, 'y', scy[1], fast);
  approach(p.scythe.rotation, 'z', scy[2], fast);
  // The flail: it hangs and swings with him, whirls overhead in the windup and lags behind each lash.
  if (wind === 'flail') {
    p.flail.rotation.y = flailSpin;
    approach(p.flail.rotation, 'z', fl[1], kf);
    approach(p.flail.rotation, 'x', 0, kf);
  } else {
    p.flail.rotation.y *= Math.max(0, 1 - dt * 6);
    approach(p.flail.rotation, 'x', fl[0] + Math.sin(t * 2.1) * 0.08 + Math.sin(m.step) * 0.25 * walk, hit === 'flail' ? Math.min(1, dt * 10) : k);
    approach(p.flail.rotation, 'z', fl[1] + Math.sin(t * 1.6) * 0.06, k);
  }
  // The coat tails flap behind him.
  p.coat.forEach((cg) => {
    const flap = Math.sin(t * 2.3 + cg.side * 1.3) * 0.05 + Math.sin(m.step * 2) * 0.06 * walk + (spin !== null && hit ? 0.35 : 0);
    if (cg.side === 0) approach(cg.g.rotation, 'x', -flap - walk * 0.08, k);
    else approach(cg.g.rotation, 'z', cg.side * (flap + crouch * 0.2), k);
  });
  // The bale on his back: gone when he has thrown it, and back again (tied on fresh) when he is done.
  const bsx = p.bale.scale.x + (baleShow - p.bale.scale.x) * Math.min(1, dt * (baleShow ? 2 : 30));
  p.bale.scale.setScalar(Math.max(0.001, bsx));
  p.bale.visible = bsx > 0.05;
  // The fire in his cage: flickering always, roaring when he rages.
  const flick = 1 + Math.sin(t * 13) * 0.04 + Math.sin(t * 23 + 1) * 0.03;
  const fs = p.fire.scale.x + (fire * flick - p.fire.scale.x) * Math.min(1, dt * 10);
  p.fire.scale.set(fs, fs * (1 + Math.sin(t * 9) * 0.05), fs);
  // The perched crows bob and peck; the rest wheel round his hat.
  p.perched.forEach((c, i) => {
    const peck = Math.max(0, Math.sin(t * 1.3 + i * 2.1)) ** 8;
    c.g.rotation.x = peck * 0.6;
    c.g.position.y = c.y + Math.abs(Math.sin(t * 3 + i)) * 0.02;
    c.g.rotation.y = c.yaw + Math.sin(t * 0.7 + i) * 0.5;
  });
  flyCrows(m, dt, t, crows, crowQ, enraged);

  // The glow of the windup on his straw, and a red heat over all of him when he rages.
  const em = m.model.mat.emissive;
  if (wind) {
    const pulse = 0.012 + Math.sin(bt * 22) * 0.006 + wk * 0.018;
    em.setRGB(pulse, pulse * 0.4, pulse * 0.08);
  } else if (enraged) {
    const pulse = 0.018 + Math.sin(t * 4.5) * 0.01;
    em.setRGB(pulse, pulse * 0.25, 0);
  }
  // Chaff and embers drift off him always; embers rain round him when he rages.
  for (const { R } of monsterEvents(m, 'chaff', 22, !!g)) {
    if (!enraged && R() >= 5 / 22) continue;
    try {
      const a = R() * TAU;
      const ember = enraged || R() < 0.4;
      if (enraged && R() < 0.7) {
        const r = 2 + R() * 8;
        g.fx.emit(m.x + Math.cos(a) * r, m.y + 9 + R() * 5, m.z + Math.sin(a) * r, (R() - 0.5) * 0.8, -1.5, (R() - 0.5) * 0.8, EMBERS[(R() * 4) | 0], 0.12, 1.6, 2);
      } else {
        const r = R() * 1.5;
        g.fx.emit(m.x + Math.cos(a) * r, m.y + 6.5 * scale * 0.55 + R() * 2, m.z + Math.sin(a) * r, (R() - 0.5) * 0.6, ember ? 1.6 : 0.2, (R() - 0.5) * 0.6, ember ? EMBERS[(R() * 4) | 0] : CHAFF[(R() * 4) | 0], ember ? 0.09 : 0.1, 1.6, ember ? -0.4 : 0.6);
      }
    } catch { /* node tests stub fx */ }
  }
  return { rootY, rootX };
}

export function dead(m, dt, c) {
  const { u, ease, side, bs, dissolve } = c;
  const o = m.obj;
  const p = m.model.parts;
  const root = m.model.root;
  clearBaleMark(m);
  for (const b of m.bales || []) b.mesh?.parent?.remove(b.mesh);
  m.bales = [];
  // The straw gives out: his knees fold, he topples forward onto them and down, the fire in his cage gutters out,
  // the scythe falls from his hand and the crows burst up out of him and scatter.
  const k1 = ease(clamp(u / 1.1, 0, 1));
  const k2 = ease(clamp((u - 0.8) / 1.2, 0, 1));
  const tremor = Math.sin(u * 26) * 0.015 * (1 - k2) * Math.min(1, u * 3);
  o.position.set(m.x, m.y, m.z);
  o.rotation.set(0, m.yaw, side * 0.12 * k2 + tremor);
  p.body.rotation.y *= Math.max(0, 1 - dt * 4);
  root.position.y = -2.1 * k1 - 0.6 * k2;
  root.rotation.x = 0.55 * k2;
  p.legs.forEach((L) => {
    L.u.rotation.x = -1.1 * k1;
    L.l.rotation.x = 1.7 * k1;
    L.u.rotation.z = L.side * 0.15 * k1;
  });
  p.chest.rotation.x = 0.45 * k2 - 0.2 * (1 - k1) * Math.sin(u * 4);
  p.chest.rotation.y *= Math.max(0, 1 - dt * 4);
  p.head.rotation.x = 0.5 * k2;
  p.head.rotation.z = side * (0.25 + 0.45 * k2);
  p.arms.forEach((A) => {
    A.a.rotation.x = -0.2 * k1 + 0.4 * k2;
    A.a.rotation.z = A.side * 0.5 * k2;
    A.b.rotation.x = -0.2;
  });
  p.scythe.rotation.z = 1.4 * k1;
  p.scythe.rotation.x = -0.3 * k1;
  p.fire.scale.setScalar(Math.max(0.05, 1.2 * (1 - k2)));
  p.wheel.forEach((cr, i) => {
    const a = cr.phase + i;
    cr.g.position.set(Math.cos(a) * (cr.r + u * 6), cr.y + u * 5, Math.sin(a) * (cr.r + u * 6));
    cr.g.rotation.y = Math.atan2(Math.cos(a), Math.sin(a));
    for (const w of cr.wings) w.g.rotation.z = w.side * Math.sin(u * 22 + i) * 0.8;
    cr.g.scale.setScalar(Math.max(0.001, 1.35 * (1 - clamp((u - 1.4) / 0.8, 0, 1))));
  });
  p.perched.forEach((cr, i) => {
    cr.g.position.y = cr.y + u * u * 2;
    cr.g.rotation.y = cr.yaw + u * (i ? 3 : -3);
    cr.g.scale.setScalar(Math.max(0.001, 1.25 * (1 - clamp((u - 0.4) / 0.5, 0, 1))));
  });
  const fl = c.fl || {};
  if (!fl.land && u > 1.7) {
    fl.land = true;
    try {
      const g = m.game;
      shock(g, m.x, m.y, m.z, 0x6a4a2a, 8);
      scatter(g, m.x, m.y + 3, m.z, [...CHAFF, ...EMBERS], 70, 6, 0.16, 1.8, 2, 3);
      scatter(g, m.x, m.y + 6, m.z, CROWS, 24, 6, 0.16, 1.4, -1, 3);
      g.shake(0.6);
      g.punch?.(0.4);
    } catch { /* node tests stub fx */ }
  }
  const k3 = dissolve(2.8, 1.0, FX.death, 8);
  o.scale.setScalar(bs * (1 - k3 * k3));
}
