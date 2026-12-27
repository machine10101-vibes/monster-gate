import { clamp } from '../engine/voxel.js';
import { GRIM, GRIMTHRESH_COOLDOWN, GRIMTHRESH_RAGE, GRIMTHRESH_SKILLS, GRIMTHRESH_STATES, grimthreshBaleAt, grimthreshSkillHits, pickGrimthreshSkill } from '../data/grimthresh.js';
import { GRIMTHRESH_DEN, inGrimthreshDen } from '../data/grimthreshDen.js';
import { buildBale } from './grimthreshForm.js';
import { TAU, angDiff } from './beastMove.js';
import { heldEvents, monsterDice, monsterEvents } from './monsterDice.js';
import { monsterVoice } from '../net/hunterSound.js';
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
 *
 * This file has his brain, the marks on the ground, and what flies and is heard. How he moves, and when in a blow each of
 * those comes, is in src/entities/grimthresh.js; his body is src/entities/grimthreshForm.js.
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
export const raging = (m) => m.enraged || m.hp < m.maxHp / 2;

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

export function clearBaleMark(m) {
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
      m.baleSlot = g.fx.telegraph(at.x, g.world.heightAt(at.x, at.z), at.z, 0, 'circle', s.r, s.r, EMBER, dur + 0.05);
      m.baleSlot.owner = m;
    } catch { /* node tests stub fx */ }
  } else if (s.shape === 'circle') m.warn('circle', s.r, s.r, dur, true);
  else if (s.shape === 'ring') m.warn('ring', s.r, s.r0, dur, true);
  else m.warn('line', s.w, s.l, dur);
}

const safe = (f) => {
  try {
    f();
  } catch { /* node tests stub fx */ }
};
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
export function reapArc(m, turn, turns) {
  const g = m.game;
  const s = GRIMTHRESH_SKILLS.reap;
  const life = (s.strike * 0.8) / turns;
  // The scythe mows a full circle: the stubble and dust fly off it, and fire runs along the edge once he burns.
  safe(() => {
    for (const half of [0, Math.PI]) later(g, half ? life * 0.45 : 0, () => gust(g, m.x, m.y, m.z, m.yaw - half, s.r * 1.2, { chips: CHAFF, dust: 0xb8a070, hot: turn ? EMBER : 0 }, { wide: Math.PI / 2, flip: -1, secs: life * 0.5 }));
    for (let k = 0; k < 10; k++) {
      const a = (k / 10) * TAU;
      scatter(g, m.x + Math.sin(a) * s.r * 0.8, m.y + 0.6, m.z + Math.cos(a) * s.r * 0.8, CHAFF, 4, 4, 0.1, 0.6, 5, 1.5);
    }
  });
  sfx(g, 260 - turn * 40, 0.4, 'sawtooth', 0.1, -180);
}

/** The scythe biting into the ground ahead: a crack of fire runs down the line, throwing earth and sparks. */
export const slamCrack = (m) => safe(() => {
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
});

/** Which way each lash of the flail goes: ahead of him, out on the side it hangs, across him, and ahead again. */
export const LASHES = [0, -1, 1, 0];
/** Lash `k` of the burning flail strikes the ground at [x, z] in his own space, in metres of the model. */
export const lash = (m, k, [lx, lz]) => safe(() => {
  const g = m.game;
  const by = m.baseScale || 1;
  const at = m.windAt || m;
  const [s0, c0] = [Math.sin(m.yaw), Math.cos(m.yaw)];
  const x = at.x + (s0 * lz + c0 * lx) * by;
  const z = at.z + (c0 * lz - s0 * lx) * by;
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
});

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

/** What the attack looks and sounds like as it starts landing; the rest comes as he does it (src/entities/grimthresh.js). */
function strikeFx(m, skill) {
  const g = m.game;
  const s = GRIMTHRESH_SKILLS[skill];
  if (!g || !s) return;
  try {
    if (skill === 'reap') {
      sfx(g, 320, 0.3, 'triangle', 0.08, -200);
    } else if (skill === 'crows') {
      scatter(g, m.x, m.y + 12, m.z, CROWS, 30, 6, 0.16, 1.2, 1, 2);
      for (let k = 0; k < 4; k++) sfx(g, 900 - k * 120, 0.12, 'square', 0.05, -500, k * 0.09);
      shakeNear(m, m.x, m.z, 0.2);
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

/** The blazing bale in flight from his hand (`at`, in the world) to where it lands, `dur` seconds from now, and bursts. */
export function throwBale(m, at, dur) {
  const R = monsterDice(m, 'bale');
  const g = m.game;
  const to = m.windAt ? grimthreshBaleAt(m.windAt.x, m.windAt.z, m.yaw) : grimthreshBaleAt(m.x, m.z, m.yaw);
  const from = { x: at.x, y: at.y, z: at.z };
  let mesh = null;
  if (g?.scene) {
    try {
      mesh = buildBale();
      mesh.scale.setScalar(m.baseScale || 1);
      mesh.position.set(from.x, from.y, from.z);
      mesh.rotation.set(-1.2, m.yaw, 0.5);
      g.scene.add(mesh);
    } catch { mesh = null; }
  }
  m.bales ||= [];
  m.bales.push({ mesh, from, to, t: 0, dur, spin: 7 + R() * 4 });
  sfx(g, 180, 0.4, 'triangle', 0.1, -80);
}

/** Off this screen with a bale in the air: it goes with him. */
export function gone(m) {
  clearBaleMark(m);
  for (const b of m.bales || []) b.mesh?.parent?.remove(b.mesh);
  m.bales = null;
}

export function tickBales(m, dt) {
  if (!m.bales?.length) return;
  const g = m.game;
  for (const b of m.bales) {
    b.t += dt;
    const k = clamp(b.t / b.dur, 0, 1);
    const gy = g?.world ? g.world.heightAt(b.to.x, b.to.z) : 0;
    const x = b.from.x + (b.to.x - b.from.x) * k;
    const z = b.from.z + (b.to.z - b.from.z) * k;
    const y = b.from.y + (gy + 0.8 - b.from.y) * k + Math.sin(k * Math.PI) * 2.4;
    if (b.mesh) {
      b.mesh.position.set(x, y, z);
      b.mesh.rotation.x += b.spin * dt;
      b.mesh.rotation.y += b.spin * 0.3 * dt;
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

// ------------------------------------------------------------------------------------------------ what comes off him

/** The murder goes up, screaming. */
export const crowsUp = (m) => safe(() => {
  const g = m.game;
  scatter(g, m.x, m.y + 11, m.z, CROWS, 18, 4, 0.16, 1.2, -0.5, 3);
  for (let k = 0; k < 3; k++) sfx(g, 760 + k * 90, 0.14, 'square', 0.035, -300, k * 0.11);
});

/**
 * What comes off him this frame. `hit`: the attack he is in; `hot`: how high the fire in him is; and where in the world the
 * point of his blade, the end of his flail, his fire and his left hand are, each a function.
 */
export function sheds(m, { hit, rage, hot, held, pace, hk, stirs, blade, end, fire, hand }) {
  const g = m.game;
  if (!g?.fx) return;
  const name = hit?.name;
  const [winds, strikes] = [!!hit && hit.s < 0, !!hit && hit.s >= 0];
  const by = m.baseScale || 1;
  const puff = (v, R, wide, vx, vy, vz, cols, size, life, pull) => g.fx.emit(v.x + (R() - 0.5) * wide, v.y + (R() - 0.5) * wide, v.z + (R() - 0.5) * wide, vx, vy, vz, cols[(R() * cols.length) | 0], size, life, pull);
  safe(() => {
    // Sparks go up out of his ribs, and straw drops off him at every step.
    for (const { R } of monsterEvents(m, 'cinders', 26, hot > 0.02 || rage)) if (R() < 0.16 + hot * 0.6 + stirs * 0.4) puff(fire(), R, 1.1, (R() - 0.5) * 0.7, 1.4 + R() * 1.6, (R() - 0.5) * 0.7, EMBERS, 0.07 + R() * 0.06, 0.7 + R() * 0.7, -0.8);
    for (const { R } of monsterEvents(m, 'chaff', 12, pace > 0.2 || hk > 0.3 || !!hit)) {
      const a = R() * TAU;
      const r = 0.8 + R() * 1.4;
      g.fx.emit(m.x + Math.cos(a) * r, m.y + 5 + R() * 4, m.z + Math.sin(a) * r, (R() - 0.5) * 0.9, 0.2, (R() - 0.5) * 0.9, CHAFF[(R() * 4) | 0], 0.09, 1.4, 1.6);
    }
    // Embers rain round him once the fire has got hold of him.
    for (const { R } of monsterEvents(m, 'rain', 16, rage)) {
      const a = R() * TAU;
      const r = 2 + R() * 8;
      g.fx.emit(m.x + Math.cos(a) * r, m.y + 9 + R() * 5, m.z + Math.sin(a) * r, (R() - 0.5) * 0.8, -1.5, (R() - 0.5) * 0.8, EMBERS[(R() * 4) | 0], 0.12, 1.6, 2);
    }
    for (const { R } of monsterEvents(m, 'reapchaff', 60, name === 'reap' && strikes && hit.s < (rage ? 0.84 : 0.6))) puff(blade(), R, 1.2, 0, 1.6 + R() * 1.6, 0, rage && R() < 0.5 ? EMBERS : CHAFF, 0.12, 0.6, 4);
    // The swipple drips fire wherever it is, and leaves a wheel of it over his head.
    for (const { R } of monsterEvents(m, 'flailembers', 48, true)) if (R() < (name === 'flail' && hit.s < 1 ? 0.95 : 0.12)) puff(end(), R, 0.6, (R() - 0.5) * 0.5, 0.6 + R(), (R() - 0.5) * 0.5, EMBERS, 0.1 + R() * 0.06, 0.4 + R() * 0.3, -0.6);
    for (const { R } of monsterEvents(m, 'crowcall', 25, name === 'crows' && winds)) {
      const a = R() * TAU;
      g.fx.emit(m.x + Math.cos(a) * 2.6, m.y + 11 + R() * 5, m.z + Math.sin(a) * 2.6, -Math.sin(a) * 3, 0.6, Math.cos(a) * 3, CROWS[(R() * 4) | 0], 0.14, 0.9, 0.6);
    }
    for (const { R } of monsterEvents(m, 'crowdive', 70, name === 'crows' && strikes && hit.s < 1)) {
      const s = GRIMTHRESH_SKILLS.crows;
      const at = m.windAt || m;
      const [fx, fz] = [Math.sin(m.yaw), Math.cos(m.yaw)];
      const along = (0.15 + R() * 0.85) * s.l * Math.min(1, 0.3 + hit.s * 1.4);
      const across = (R() - 0.5) * s.w;
      g.fx.emit(at.x + fx * along + fz * across, m.y + 0.6 + R() * 2, at.z + fz * along - fx * across, fx * 7, -0.5, fz * 7, CROWS[(R() * 4) | 0], 0.16 + R() * 0.1, 0.5, 0);
      if (R() < 0.15) scatter(g, at.x + fx * along, m.y + 0.8, at.z + fz * along, [GRIM.crowEye, GRIM.crow], 3, 2, 0.08, 0.3, 4, 1);
    }
    for (const { R } of monsterEvents(m, 'baleembers', 44, held)) puff(hand(), R, 1.6, (R() - 0.5) * 0.8, 1.6, (R() - 0.5) * 0.8, EMBERS, 0.16, 0.5, -1);
    // The air is drawn in to it from all round before it bursts.
    for (const { R } of monsterEvents(m, 'pyrebuild', 60, name === 'pyre' && winds)) {
      const a = R() * TAU;
      const r = 8 + R() * 4;
      g.fx.emit(m.x + Math.cos(a) * r, m.y + 0.6 + R() * 2, m.z + Math.sin(a) * r, -Math.cos(a) * 9, 4.4, -Math.sin(a) * 9, EMBERS[(R() * 4) | 0], 0.15, 0.9, 0);
    }
    // Where he strikes, his own height shakes the ground.
    if (by > 0 && name === 'sheaves' && strikes && hit.s < 0.05) g.vfx?.glow?.(m.x, m.y + 1, m.z, GRIM.grainHi, 4, 0.3, { grow: 1 });
  });
}

/** A piece of him comes down at [x, z] from where he stood. */
export const lands = (m, x, z, hard) => safe(() => m.game?.fx?.dust?.(m.x + x, m.y, m.z + z, hard > 4 ? 6 : 3, 1.2, GRIM.straw));

const voice = (m) => monsterVoice(m.game, m);
/** His fall: his knees on the floor; the fire going up in him and the withies letting go; and the rest of him coming down. */
export function falls(m, u, B, bursts) {
  const g = m.game;
  const D = (B.fell ||= {});
  const once = (k, when, f) => {
    if (D[k] || u < when) return;
    D[k] = true;
    safe(f);
  };
  once('knees', 0.6, () => {
    g?.fx?.dust?.(m.x, m.y, m.z, 14, 3, 0xb8a070);
    g?.shake?.(0.3);
    voice(m).tone(52, 0.4, 'square', 0.1, -16);
  });
  once('burst', bursts, () => {
    scatter(g, m.x, m.y + 6, m.z, FIRE, 50, 9, 0.2, 1.1, 2, 4);
    scatter(g, m.x, m.y + 6, m.z, CHAFF, 40, 7, 0.14, 1.7, 3, 4);
    scatter(g, m.x, m.y + 9, m.z, CROWS, 22, 6, 0.16, 1.4, -1, 3);
    g?.vfx?.glow?.(m.x, m.y + 6, m.z, GRIM.flameHi, 8, 0.5, { grow: 1.4 });
    g?.vfx?.flash?.(m.x, m.y + 6, m.z, EMBER, 4, 0.4);
    g?.punch?.(0.4);
    voice(m).tone(70, 0.9, 'sawtooth', 0.16, -40);
  });
  once('down', bursts + 1.15, () => {
    shock(g, m.x, m.y, m.z, 0x6a4a2a, 8);
    scatter(g, m.x, m.y + 1.4, m.z, [...CHAFF, ...EMBERS], 50, 5, 0.16, 1.6, 3, 3);
    g?.shake?.(0.6);
    voice(m).tone(38, 0.5, 'square', 0.14, -14);
  });
}
