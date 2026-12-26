import { clamp } from '../engine/voxel.js';
import { SOBEK, SOBEKAR_COOLDOWN, SOBEKAR_RAGE, SOBEKAR_SKILLS, SOBEKAR_STATES, pickSobekarSkill, sobekarSkillHits } from '../data/sobekar.js';
import { SOBEKAR_DEN, inSobekarDen } from '../data/sobekarDen.js';
import { TAU, angDiff } from './beastMove.js';
import { falling } from './beastMoves.js';
import { monsterDice, monsterEvents } from './monsterDice.js';
import { crater, geyser, gust, scatter, shock, spray, wave } from './impactFx.js';
import { OVER, fallSobekar, mouthOf, poseSobekar } from './sobekar.js';
import { soilOf } from './strikeFx.js';

/**
 * Sobekar, the River King, in the flooded hall at the bottom of the Primeval Basin. He keeps to the hall
 * (SOBEKAR_DEN.ring) and strikes with attacks that hit everyone in their area at once (src/data/sobekar.js): the
 * long jaws shoot out and clap shut (snap), both hooked claws rake across the ground ahead (rake), he swings right
 * round and his paddle tail sweeps a circle (tail), he ploughs down a long line head low (rush), he rears, fills his
 * throat and blasts a jet of river water down a lane (torrent), and he rears on his hind legs and comes down on both
 * fists so a wave runs out through the shallows in a ring (quake). Below half health his sail burns like a furnace:
 * windups are shorter and he can bellow a circle all round him (roar).
 *
 * Solo, `sobekarThink` runs him and hurts the hunter. On World 1 the server runs him and hurts every hunter in the
 * area; the client only shows the windups and the strikes (`sobekarState`).
 */
const WATER = [SOBEK.water, SOBEK.waterHi, SOBEK.foam, SOBEK.waterLo];
const FOAM = [SOBEK.foam, SOBEK.waterHi, 0xffffff];
const MUD = [0x4a3e2a, 0x6a5a3c, SOBEK.bellyLo, SOBEK.waterLo];
const FIRE = [SOBEK.sailGlowHi, SOBEK.sailGlow, SOBEK.sailRim, 0xfff0c0];

export const FX = {
  spark: [SOBEK.waterHi, SOBEK.tooth, 0xffffff],
  burst: [SOBEK.hide, SOBEK.hideHi, SOBEK.belly],
  death: [SOBEK.hide, SOBEK.hideHi, SOBEK.belly, SOBEK.sail, SOBEK.sailRim, SOBEK.water],
  tele: 0x2ec4e6,
  accel: 6,
  accelFn: (m) => (m.state === 'rush' ? 40 : m.state === 'snap' ? 26 : 6),
  knock: 0,
  stun: 0,
  plateY: 10.4,
  deathDur: 3.6,
  heavy: true,
  rage: 0.5,
  rageText: 'The River King\'s sail burns!',
  slowmo: true,
  lift: 0,
};

export const busy = (m) => SOBEKAR_STATES.has(m.state);
export const holdsWarn = (m) => SOBEKAR_STATES.has(m.state) && m.state.endsWith('wind');

const rand = ([a, b]) => a + Math.random() * (b - a);
const raging = (m) => m.enraged || m.hp < m.maxHp / 2;
const lineSkill = (skill) => SOBEKAR_SKILLS[skill]?.shape === 'line';

/** The ground he keeps to: the flooded hall's ring in the den, or a ring round his post anywhere else. */
function ringOf(m) {
  const home = m.home || { x: m.x, z: m.z };
  return inSobekarDen(home.x, home.z) ? SOBEKAR_DEN.ring : { x: home.x, z: home.z, r: SOBEKAR_DEN.ring.r };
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

function telegraph(m, skill, dur) {
  const s = SOBEKAR_SKILLS[skill];
  if (!s) return;
  m.windAt = { x: m.x, z: m.z, yaw: m.yaw };
  if (s.shape === 'circle') m.warn('circle', s.r, s.r, dur, true);
  else if (s.shape === 'ring') m.warn('ring', s.r, s.r0, dur, true);
  else m.warn('line', s.w, s.l, dur);
}

const sfx = (g, ...a) => {
  try {
    g.audio.tone(...a);
  } catch { /* node tests stub audio */ }
};
const shakeNear = (m, amt) => {
  const P = m.game?.player?.pos;
  if (P && Math.hypot(P.x - m.x, P.z - m.z) < 36) m.game.shake(amt);
};
const groundAt = (g, x, z) => {
  const den = g.world?.sobekarDen;
  if (den?.wet?.(x, z)) return den.waterY;
  return g.world.heightAt(x, z);
};
const isWet = (g, x, z) => !!g.world?.sobekarDen?.wet?.(x, z);

/** A splash where something heavy hits the shallows (or a gout of earth on dry ground). */
function splash(g, x, z, size = 1) {
  const wet = isWet(g, x, z);
  const y = groundAt(g, x, z);
  scatter(g, x, y + 0.2, z, wet ? WATER : MUD, Math.round(10 * size), 4.5 * size, 0.13, 0.7, 11, 3.2 * size);
  if (wet) {
    g.vfx.ring(x, y + 0.06, z, { r0: 0.4, r1: 2.6 * size, life: 0.7, color: SOBEK.foam, thick: 0.22 });
    scatter(g, x, y + 0.2, z, FOAM, Math.round(6 * size), 2.5, 0.09, 0.5, 6, 1);
  } else g.fx.dust(x, y, z, Math.round(5 * size), 1.6 * size);
}

/** The jaws clapping shut on the line ahead: a row of spray down it and a crack of foam where the teeth meet. */
function snapFx(m) {
  const g = m.game;
  const s = SOBEKAR_SKILLS.snap;
  const at = m.windAt || m;
  const fx = Math.sin(m.yaw);
  const fz = Math.cos(m.yaw);
  for (let k = 0; k < 6; k++) {
    const d = 3.5 + (k / 5) * (s.l - 3.5);
    splash(g, at.x + fx * d, at.z + fz * d, 0.7);
  }
  const jx = at.x + fx * (s.l - 1.5);
  const jz = at.z + fz * (s.l - 1.5);
  scatter(g, jx, m.y + 2.4, jz, [SOBEK.toothHi, SOBEK.foam, 0xffffff], 16, 6, 0.11, 0.4, 4, 1);
  g.vfx.flash(jx, m.y + 2.4, jz, SOBEK.waterHi, 2.5, 0.2, 10);
  sfx(g, 190, 0.14, 'square', 0.14, -150);
  sfx(g, 70, 0.3, 'sawtooth', 0.1, -30);
  shakeNear(m, 0.35);
}

/** One swipe of a thumb claw across the band ahead: a low arc of bone white, earth and water thrown along it. */
function rakeFx(m, side) {
  const g = m.game;
  const s = SOBEKAR_SKILLS.rake;
  const at = m.windAt || m;
  const fx = Math.sin(m.yaw);
  const fz = Math.cos(m.yaw);
  const cx = at.x + fx * 2.5;
  const cz = at.z + fz * 2.5;
  gust(g, at.x, m.y, at.z, m.yaw, s.l * 1.2, { ...soilOf(m.type), chips: MUD }, { wide: 1, flip: side, secs: 0.16 });
  for (let k = 0; k < 5; k++) {
    const a = m.yaw + side * (-1 + (k / 4) * 2);
    splash(g, cx + Math.sin(a) * (s.l - 3), cz + Math.cos(a) * (s.l - 3), 0.6);
  }
  sfx(g, side > 0 ? 300 : 250, 0.2, 'sawtooth', 0.09, -200);
  shakeNear(m, 0.22);
}

/** The tail coming round: what it throws up follows it (tailWake). */
function tailFx(m) {
  sfx(m.game, 120, 0.5, 'triangle', 0.12, -70);
  shakeNear(m, 0.3);
}

/** How far ahead of him, and how high, his jaws are as he pours the river out (`POUR` in src/entities/sobekar.js). */
export const JET = [8, 3.4];
/** The jet of river water: a hard white core down the lane, sheets of spray off its sides, a burst where it ends. */
function torrentFx(m) {
  const g = m.game;
  const s = SOBEKAR_SKILLS.torrent;
  const at = m.windAt || m;
  const fx = Math.sin(m.yaw);
  const fz = Math.cos(m.yaw);
  const a = { x: at.x + fx * JET[0], y: m.y + JET[1], z: at.z + fz * JET[0] };
  const b = { x: at.x + fx * s.l, y: groundAt(g, at.x + fx * s.l, at.z + fz * s.l) + 0.5, z: at.z + fz * s.l };
  g.vfx.streak(a, b, { color: SOBEK.waterHi, width: 2.6, life: s.strike * 0.9 });
  g.vfx.streak(a, b, { color: 0xffffff, width: 1.1, life: s.strike * 0.8 });
  g.vfx.streak(a, b, { color: SOBEK.water, width: 4.2, life: s.strike * 0.6 });
  g.vfx.flash(a.x, a.y, a.z, SOBEK.waterHi, 4, 0.4, 16);
  scatter(g, b.x, b.y + 0.4, b.z, WATER, 40, 8, 0.15, 0.9, 10, 4);
  geyser(g, b.x, b.y - 0.4, b.z, 2.6, { color: SOBEK.water, foam: SOBEK.foam });
  wave(g, at.x, m.y, at.z, m.yaw, 7, s.l, { w: s.w, color: SOBEK.water, foam: SOBEK.foam, secs: 0.24, tall: 0.6 });
  g.vfx.ring(b.x, b.y, b.z, { r0: 0.5, r1: 5, life: 0.6, color: SOBEK.foam, thick: 0.22 });
  sfx(g, 420, s.strike, 'sawtooth', 0.09, -260);
  sfx(g, 90, s.strike, 'square', 0.07, 20);
  shakeNear(m, 0.4);
}

/** Both fists coming down: a wave runs out through the shallows and geysers go up all round the ring. */
function quakeFx(m) {
  const g = m.game;
  const s = SOBEKAR_SKILLS.quake;
  const R = monsterDice(m, 'quake');
  const fx = m.x + Math.sin(m.yaw) * 3.4;
  const fz = m.z + Math.cos(m.yaw) * 3.4;
  crater(g, fx, groundAt(g, fx, fz), fz, s.r * 0.3, { ...soilOf(m.type), chips: MUD });
  geyser(g, fx, groundAt(g, fx, fz), fz, 2.8, { color: SOBEK.water, foam: SOBEK.foam, tall: 0.9 });
  g.vfx.ring(m.x, groundAt(g, m.x, m.z) + 0.1, m.z, { r0: s.r0, r1: s.r, life: 0.55, color: SOBEK.waterHi, thick: 0.22 });
  g.vfx.ring(m.x, groundAt(g, m.x, m.z) + 0.15, m.z, { r0: s.r0 * 0.8, r1: s.r * 0.92, life: 0.7, color: SOBEK.foam, thick: 0.22, delay: 0.08 });
  for (const rr of [0.42, 0.68, 0.94]) {
    const n = Math.round(8 + rr * 10);
    for (let k = 0; k < n; k++) {
      const a = (k / n) * TAU + R() * 0.3;
      const r = s.r0 + (s.r - s.r0) * rr;
      const x = m.x + Math.sin(a) * r;
      const z = m.z + Math.cos(a) * r;
      const y = groundAt(g, x, z);
      g.vfx.prism(x, y - 0.2, z, { w: 0.55 + R() * 0.35, h: 2.2 + R() * 2.2, segs: 4, color: SOBEK.water, core: SOBEK.foam, taper: 0.55, rise: 0.1, hold: 0.16, fall: 0.4, delay: rr * 0.28 });
      if (k % 2 === 0) scatter(g, x, y + 0.4, z, WATER, 5, 5, 0.12, 0.8, 11, 5);
    }
  }
  g.vfx.debris(fx, groundAt(g, fx, fz) + 0.2, fz, { color: MUD, count: 16, speed: 8 });
  sfx(g, 46, 0.7, 'square', 0.18, -20);
  sfx(g, 180, 0.5, 'triangle', 0.08, -120);
  shakeNear(m, 0.7);
  g.punch?.(0.35);
}

/** The bellow with the sail alight: rings of heat roll out from him and embers pour off the sail. */
function roarFx(m) {
  const g = m.game;
  const s = SOBEKAR_SKILLS.roar;
  const y = groundAt(g, m.x, m.z) + 0.15;
  for (let k = 0; k < 4; k++) g.vfx.ring(m.x, y + k * 0.05, m.z, { r0: 1, r1: s.r, life: 0.5 + k * 0.08, color: k % 2 ? SOBEK.sailGlowHi : SOBEK.sailGlow, thick: 0.22, delay: k * 0.14 });
  shock(g, m.x, y, m.z, SOBEK.sailGlowHi, s.r * 0.7);
  spray(g, m.x, m.y + 0.6, m.z, SOBEK.foam, 40, s.r * 1.6, 0.14, 0.7);
  scatter(g, m.x, m.y + 7.5, m.z, FIRE, 60, 9, 0.16, 1.3, -1.5, 3);
  g.vfx.flash(m.x, m.y + 6, m.z, SOBEK.sailGlow, 6, 0.6, 30);
  for (let k = 0; k < 10; k++) {
    const a = (k / 10) * TAU;
    splash(g, m.x + Math.sin(a) * s.r * 0.6, m.z + Math.cos(a) * s.r * 0.6, 0.9);
  }
  sfx(g, 52, 1.2, 'sawtooth', 0.22, -22);
  sfx(g, 104, 0.9, 'square', 0.09, -40);
  sfx(g, 31, 1.1, 'sine', 0.2, 0);
  shakeNear(m, 0.9);
  g.punch?.(0.4);
}

function strikeFx(m, skill) {
  const g = m.game;
  if (!g || !SOBEKAR_SKILLS[skill]) return;
  try {
    if (skill === 'snap') snapFx(m);
    else if (skill === 'tail') tailFx(m);
    else if (skill === 'torrent') torrentFx(m);
    else if (skill === 'rush') {
      const at = m.windAt || m;
      for (const side of [-1, 1]) wave(g, at.x + Math.cos(m.yaw) * side * 1.7, m.y, at.z - Math.sin(m.yaw) * side * 1.7, m.yaw + side * 0.06, 1, SOBEKAR_SKILLS.rush.l * 0.8, { w: 2.2, color: SOBEK.water, foam: SOBEK.foam, secs: 0.5, tall: 1.1 });
      sfx(g, 48, 0.8, 'sawtooth', 0.16, 30);
      shakeNear(m, 0.3);
    }
    // The rake's two swipes, the quake's landing and the tail's wake go by the pose (`during`); the roar from its first frame.
    else if (skill === 'roar') roarFx(m);
  } catch { /* node tests stub fx */ }
}

function windFx(m, skill) {
  const g = m.game;
  if (!g) return;
  const tone = { snap: [150, 0.4, 'sawtooth'], rake: [210, 0.4, 'triangle'], tail: [120, 0.5, 'triangle'], rush: [60, 0.8, 'sawtooth'], torrent: [300, 0.9, 'sine'], quake: [80, 0.8, 'sawtooth'], roar: [44, 1.2, 'sawtooth'] }[skill];
  if (tone) sfx(g, tone[0], tone[1], tone[2], 0.09, skill === 'torrent' ? 180 : -40);
}

/** The torrent leaves a hunter drenched and slowed. */
function slow(P, s) {
  if (!s.slow || P.dead) return;
  try {
    if (!(P.chillT > 0)) P.game.hud.floatText(...P.game.screenOf(P.pos.x, P.pos.y + 2.3, P.pos.z), 'Swept off your feet', 'gold');
  } catch { /* node tests stub the hud */ }
  P.chillT = Math.max(P.chillT || 0, s.slow);
}

/** The local hunter is pushed back (and slowed) by an attack the World 1 server landed. */
function shove(m, skill) {
  const P = m.game?.player;
  const s = SOBEKAR_SKILLS[skill];
  if (!P || P.dead || !s || !P.knock) return;
  // Judged from where he stood as he wound up (the server may already have carried him forward).
  const x = m.windAt?.x ?? m.x;
  const z = m.windAt?.z ?? m.z;
  if (!sobekarSkillHits(skill, x, z, m.yaw, P.pos.x, P.pos.z)) return;
  const dx = P.pos.x - x;
  const dz = P.pos.z - z;
  const d = Math.hypot(dx, dz) || 1;
  const k = s.knock * 0.6;
  if (lineSkill(skill)) P.knock.set(Math.sin(m.yaw) * k, 0, Math.cos(m.yaw) * k);
  else P.knock.set((dx / d) * k, 0, (dz / d) * k);
  slow(P, s);
}

/**
 * A World 1 state change from the server: mark the windup on the ground, or show the strike landing and push the
 * hunter back if they were in it.
 */
export function sobekarState(m, state) {
  const skill = state.endsWith('wind') ? state.slice(0, -4) : null;
  if (skill && SOBEKAR_SKILLS[skill]) {
    m.atk = skill;
    const rage = raging(m) ? SOBEKAR_RAGE : 1;
    telegraph(m, skill, SOBEKAR_SKILLS[skill].wind / rage);
    windFx(m, skill);
  } else if (SOBEKAR_SKILLS[state]) {
    m.atk = state;
    m.clearWarn();
    if (!m.windAt) m.windAt = { x: m.x, z: m.z, yaw: m.yaw };
    strikeFx(m, state);
    shove(m, state);
  }
}

/** The solo brain. Returns the move this frame, like the other brains. */
export function sobekarThink(m, dt, { g, P, dist, sees, toP }) {
  let mvx = 0;
  let mvz = 0;
  const rage = m.enraged ? SOBEKAR_RAGE : 1;
  const R = ringOf(m);
  const home = m.home || R;
  m.skillCd = (m.skillCd ?? 1.2) - dt;

  const toward = (tx, tz, speed, stop) => {
    const ddx = tx - m.x;
    const ddz = tz - m.z;
    const d = Math.hypot(ddx, ddz);
    if (d <= stop) return;
    m.yaw += angDiff(m.yaw, Math.atan2(ddx, ddz)) * Math.min(1, dt * 2.4);
    const k = clamp(1 - Math.abs(angDiff(m.yaw, Math.atan2(ddx, ddz))) / 1.2, 0, 1);
    mvx = Math.sin(m.yaw) * speed * k;
    mvz = Math.cos(m.yaw) * speed * k;
  };
  const huntIn = Math.hypot(P.pos.x - R.x, P.pos.z - R.z) < R.r + 4;
  const st = m.state;
  if (st === 'idle' || st === 'wander') {
    if (sees) {
      m.state = 'chase';
      sfx(g, 70, 1, 'sawtooth', 0.14, -30);
      g.shake(0.3);
    } else {
      m.wanderT = (m.wanderT ?? 0) - dt;
      if (m.wanderT <= 0 || !m.target) {
        m.wanderT = 5 + Math.random() * 4;
        const a = Math.random() * TAU;
        m.target = { x: home.x + Math.cos(a) * 5, z: home.z + Math.sin(a) * 5 };
      }
      toward(m.target.x, m.target.z, m.def.speed * 0.35, 1.2);
    }
  } else if (st === 'chase') {
    if (!sees && dist > m.def.aggro * 1.4) m.state = 'idle';
    m.yaw += angDiff(m.yaw, toP) * Math.min(1, dt * 2.8);
    const facing = Math.abs(angDiff(m.yaw, toP)) < 0.5;
    const skill = m.skillCd <= 0 && facing && huntIn ? pickSobekarSkill(dist, Math.random(), m.lastSkill, !!m.enraged) : null;
    if (skill) {
      m.state = `${skill}wind`;
      m.atk = skill;
      m.lastSkill = skill;
      m.t = 0;
      m.yaw = toP;
      telegraph(m, skill, SOBEKAR_SKILLS[skill].wind / rage);
      windFx(m, skill);
    } else if (huntIn) {
      toward(P.pos.x, P.pos.z, m.def.speed * (m.enraged ? 1.3 : 1), 6);
    } else {
      toward(home.x, home.z, m.def.speed * 0.7, 1);
    }
  } else if (st.endsWith('wind') && SOBEKAR_SKILLS[st.slice(0, -4)]) {
    const skill = st.slice(0, -4);
    const s = SOBEKAR_SKILLS[skill];
    if (m.t > s.wind / rage) {
      m.state = skill;
      m.t = 0;
      m.clearWarn();
      m.lungeTo = s.lunge ? lungeTo(m, s.lunge, R) : null;
      strikeFx(m, skill);
      if (sobekarSkillHits(skill, m.x, m.z, m.yaw, P.pos.x, P.pos.z)) {
        // The lines throw a hunter down their length; the rest away from him.
        const back = lineSkill(skill) ? 3 : 0;
        if (P.hurt(s.dmg, m.x - Math.sin(m.yaw) * back, m.z - Math.cos(m.yaw) * back, s.knock)) slow(P, s);
      }
    }
  } else if (SOBEKAR_SKILLS[st]) {
    const s = SOBEKAR_SKILLS[st];
    // The snap and the rush carry him forward (never out of the ring: the target was worked out inside it).
    if (m.lungeTo && m.t < s.strike * (st === 'rush' ? 0.85 : 0.4)) {
      const k = st === 'rush' ? 5 : 10;
      mvx = (m.lungeTo.x - m.x) * k;
      mvz = (m.lungeTo.z - m.z) * k;
    }
    if (m.t > s.strike) {
      m.state = 'recover';
      m.t = 0;
      m.lungeTo = null;
      m.skillCd = rand(m.enraged ? SOBEKAR_COOLDOWN.enraged : SOBEKAR_COOLDOWN.calm);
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

export const think = sobekarThink;

// ---------------------------------------------------------------------------------------------------- the body

/** Where a point `fwd` ahead of his hips and `up` above the ground is in the world, for effects on his body. */
const bodyPoint = (m, fwd, up, side = 0) => ({ x: m.x + Math.sin(m.yaw) * fwd + Math.cos(m.yaw) * side, y: m.y + up, z: m.z + Math.cos(m.yaw) * fwd - Math.sin(m.yaw) * side });

/** Each foot as it comes down: the shallows go up round it, and the ground jumps under whoever is near. */
function tread(m, L) {
  const P = m.game?.player?.pos;
  if (!P) return;
  try {
    splash(m.game, L.x, L.z, m.state === 'rush' ? 1.2 : 0.55);
    const far = Math.hypot(P.x - m.x, P.z - m.z);
    if (far < 28) m.game.shake(0.05 + (28 - far) * 0.004);
    if (far < 34) sfx(m.game, 40, 0.14, 'sine', 0.07, -8);
  } catch { /* node tests and the model viewer stub fx */ }
}

/** The sail over his back, in metres from his hips: somewhere on it, `r` 0 to 1 along it and `h` 0 to 1 up it. */
const onSail = (m, r, h) => bodyPoint(m, -1.5 + r * 5, 4.6 + h * 3 * Math.sin((0.1 + r * 0.8) * Math.PI));

/** What each blow throws up as it goes, frame by frame. */
function during(m, act, { round, whole }) {
  const g = m.game;
  const { name, s, wind } = act;
  const den = isWet(g, m.x, m.z);
  if (name === 'rake') {
    // The right claw as it comes across, and then the left.
    const beat = s < 0 ? 0 : s < 0.3 ? 1 : 2;
    if (beat > (m.beat || 0) && whole) rakeFx(m, beat === 1 ? -1 : 1);
    m.beat = beat;
  } else if (name === 'quake') {
    if (s >= 0 && !(m.beat > 0) && whole) quakeFx(m);
    m.beat = s >= 0 ? 1 : 0;
  } else if (name === 'tail' && round > 0) tailWake(m, round);
  else if (name === 'rush') {
    // Mud off the foot that rakes, and a bow wave off his chest.
    if (s < 0) for (const { R } of monsterEvents(m, 'paw', 18, (s > -0.62 * wind && s < -0.46 * wind) || (s > -0.34 * wind && s < -0.18 * wind))) {
      const at = bodyPoint(m, -0.6 - R(), 0, -1);
      g.fx.emit(at.x, groundAt(g, at.x, at.z) + 0.1, at.z, -Math.sin(m.yaw) * (3 + R() * 4), 2 + R() * 3, -Math.cos(m.yaw) * (3 + R() * 4), (den ? WATER : MUD)[Math.floor(R() * 4)], 0.14 + R() * 0.1, 0.7, 12);
    }
    else if (s < 0.7) for (const { R } of monsterEvents(m, 'wake', 40)) {
      const side = R() < 0.5 ? -1 : 1;
      const at = bodyPoint(m, 3 + R() * 3, 0, side * (1 + R() * 1.4));
      g.fx.emit(at.x, groundAt(g, at.x, at.z) + 0.2, at.z, Math.cos(m.yaw) * side * (3 + R() * 3), 4 + R() * 4, -Math.sin(m.yaw) * side * (3 + R() * 3), (isWet(g, at.x, at.z) ? WATER : MUD)[Math.floor(R() * 4)], 0.12 + R() * 0.1, 0.7, 12);
    }
  } else if (name === 'torrent') {
    const o = mouthOf(m, 0.6);
    // Drawn up off the pool into his mouth; and then the spray torn off the jet all down its length.
    if (s < -0.1) for (const { R } of monsterEvents(m, 'gulp', 26)) {
      const at = bodyPoint(m, 4.6 + (R() - 0.5) * 3, 0, (R() - 0.5) * 4);
      const y = groundAt(g, at.x, at.z) + 0.1;
      g.fx.emit(at.x, y, at.z, (o.x - at.x) * 1.7, (o.y - y) * 1.8, (o.z - at.z) * 1.7, WATER[Math.floor(R() * 4)], 0.1 + R() * 0.08, 0.55, 0);
    }
    const S = SOBEKAR_SKILLS.torrent;
    const at = m.windAt || m;
    const [fx, fz] = [Math.sin(m.yaw), Math.cos(m.yaw)];
    const flowing = s >= 0 && s < 0.84;
    for (const { R } of monsterEvents(m, 'jet', 90, flowing)) {
      const u = R();
      const side = R() < 0.5 ? -1 : 1;
      const [x, z] = [o.x + (at.x + fx * S.l - o.x) * u, o.z + (at.z + fz * S.l - o.z) * u];
      const y = o.y + (groundAt(g, x, z) + 0.5 - o.y) * u;
      g.fx.emit(x, y, z, fz * side * (2 + R() * 4) + fx * 8, 1 + R() * 4, -fx * side * (2 + R() * 4) + fz * 8, WATER[Math.floor(R() * 4)], 0.1 + R() * 0.12, 0.5 + R() * 0.3, 9);
    }
    for (const { R } of monsterEvents(m, 'jetend', 8, flowing)) {
      const d = 8 + R() * (S.l - 8);
      splash(g, at.x + fx * d, at.z + fz * d, 0.6);
    }
  }
}

/** The wall of water that follows his tail round. */
function tailWake(m, round) {
  const g = m.game;
  const n = Math.floor((round / TAU) * 12);
  if (n < (m.wake ?? 0)) m.wake = 0;
  for (; (m.wake ?? 0) < n; m.wake = (m.wake || 0) + 1) {
    const a = m.yaw + Math.PI + ((m.wake || 0) / 12) * TAU;
    const [px, pz] = [m.x + Math.sin(a) * SOBEKAR_SKILLS.tail.r * 0.82, m.z + Math.cos(a) * SOBEKAR_SKILLS.tail.r * 0.82];
    const wet = isWet(g, px, pz);
    splash(g, px, pz, 0.75);
    g.vfx.plume(px, groundAt(g, px, pz) + 0.3, pz, { color: wet ? [SOBEK.water, SOBEK.foam] : [0xa89c78, 0x8a7a5a], count: 4, spread: 0.7, out: 1, up: 2.8, size: 0.9, life: 0.8, grow: 1.8, alpha: 0.5, lift: wet ? -3 : 0.3, drag: 1.4, dir: { x: Math.sin(a) * 4, z: Math.cos(a) * 4 } });
  }
}

/** What comes off him whatever he is doing: spit as he roars, embers and steam off the sail once it burns, and the river he stands in. */
function always(m, loud, heat) {
  const g = m.game;
  for (const { R } of monsterEvents(m, 'bellow', 50, loud > 0.4)) {
    const o = mouthOf(m, 0.7);
    const a = m.yaw + (R() - 0.5) * 1.2;
    g.fx.emit(o.x, o.y, o.z, Math.sin(a) * (6 + R() * 6), 1 + R() * 4, Math.cos(a) * (6 + R() * 6), R() < 0.5 ? SOBEK.foam : SOBEK.waterHi, 0.1 + R() * 0.1, 0.6, 5);
    if (!(heat > 0.3)) continue;
    const e = onSail(m, R(), R());
    g.fx.emit(e.x, e.y, e.z, (R() - 0.5) * 6, 3 + R() * 5, (R() - 0.5) * 6, FIRE[Math.floor(R() * 4)], 0.12 + R() * 0.1, 0.9, -2);
  }
  for (const { R } of monsterEvents(m, 'bellowshake', 12, loud > 0.4)) if (R() < 2) shakeNear(m, 0.2);
  for (const { R } of monsterEvents(m, 'sailfire', 16, heat > 0.4)) {
    const e = onSail(m, R(), 0.4 + R() * 0.7);
    if (R() < 0.6) g.fx.emit(e.x, e.y, e.z, (R() - 0.5) * 1.2, 1.5 + R() * 2.5, (R() - 0.5) * 1.2, FIRE[Math.floor(R() * 4)], 0.08 + R() * 0.08, 0.8 + R() * 0.5, -1.2);
    else g.vfx.puff(e.x, e.y + 0.5, e.z, 0, 1.4, 0, 0xd8e4e4, 0.7, 1.2, { alpha: 0.35 });
  }
  for (const { R } of monsterEvents(m, 'drip', 7, isWet(g, m.x, m.z))) {
    const at = R() < 0.5 ? mouthOf(m, R()) : bodyPoint(m, -1 + R() * 3, 2.5, (R() - 0.5) * 1.2);
    g.fx.emit(at.x, at.y, at.z, 0, -1, 0, WATER[Math.floor(R() * 3)], 0.07, 0.7, 14);
  }
}

export function animate(m, dt, ctx) {
  m.model.walk.tread ||= tread;
  const { act, whole, round, cry, cried, loud } = poseSobekar(m, dt, { t: ctx.t || 0, hk: ctx.hk || 0, look: ctx.lookSm || 0 });
  const t = ctx.t || 0;
  const winding = act && act.s < 0 ? 1 + act.s / act.wind : 0;
  if (!act) {
    m.beat = 0;
    m.wake = 0;
    if (m.state !== 'recover') m.windAt = null;
  }

  // Half dead, the sail burns: what is red in it, from the root up, in time with his heart. The bars stay dark.
  const roaring = act?.name === 'roar';
  m.sailHeat = (m.sailHeat || 0) + ((raging(m) ? 1 : roaring ? winding : 0) - (m.sailHeat || 0)) * Math.min(1, dt * 2.5);
  const heat = m.sailHeat;
  const beat = 0.78 + Math.sin(t * 5.2) * 0.2 + (roaring ? winding * 0.5 : 0) + loud * 0.6;
  m.model.sailMat.userData.glow.value = 0.1 + 0.12 * cry + heat * beat * 1.5;
  m.model.mat.emissive.setRGB(0.05 * heat, 0.012 * heat, 0);
  try {
    m.game.world?.sobekarDen?.setRage?.(m.dead ? 0 : heat);
    if (cried) {
      sfx(m.game, 52, 1.5, 'sawtooth', 0.16, -18);
      sfx(m.game, 88, 1.2, 'sawtooth', 0.07, 24);
    }
    if (act) during(m, act, { round, whole });
    always(m, loud, heat);
  } catch { /* node tests and the model viewer stub fx */ }
  return { rootY: 0, rootX: 0, spin: round };
}

export function dead(m, dt, { u, side, bs, dissolve, fl = m }) {
  const o = m.obj;
  const g = m.game;
  try {
    g.world?.sobekarDen?.setRage?.(0);
  } catch { /* no den */ }
  m.sailHeat = 0;
  // Over on his side into the shallows, and the fire in the sail goes out.
  const roll = side * Math.min(1.02, falling(u, OVER).over) * 1.5;
  o.rotation.set(0, m.yaw, roll);
  o.position.set(m.x, m.y + fallSobekar(m, dt, u, side, roll) * bs, m.z);
  m.model.sailMat.userData.glow.value = 0.05 + 1.1 * Math.max(0, 1 - u / 1.2);
  m.model.mat.emissive.setRGB(0, 0, 0);
  if (!fl.sobekFell && u > OVER * 0.96) {
    fl.sobekFell = true;
    try {
      for (let i = 0; i < 9; i++) {
        const at = bodyPoint(m, -9 + i * 2.2, 0, side * -2.5);
        splash(g, at.x, at.z, 1.3);
      }
      shock(g, m.x, m.y + 0.1, m.z, SOBEK.foam, 9);
      g.shake(0.8);
      g.punch?.(0.4);
      sfx(g, 40, 0.9, 'square', 0.2, -15);
    } catch { /* node tests stub fx */ }
  }
  const k = dissolve(2.6, 1.0, FX.death, 9);
  o.scale.setScalar(bs * (1 - k * k));
}
