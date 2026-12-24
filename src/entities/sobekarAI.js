import { clamp } from '../engine/voxel.js';
import { SOBEK, SOBEKAR_COOLDOWN, SOBEKAR_RAGE, SOBEKAR_SKILLS, SOBEKAR_STATES, pickSobekarSkill, sobekarSkillHits } from '../data/sobekar.js';
import { SOBEKAR_DEN, inSobekarDen } from '../data/sobekarDen.js';
import { TAU, angDiff, ease3, stateClock } from './beastMove.js';
import { monsterDice, monsterEvents } from './monsterDice.js';
import { crater, geyser, gust, later, scatter, shock, spray, wave } from './impactFx.js';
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
const SCALE = 2.2;

export const FX = {
  spark: [SOBEK.waterHi, SOBEK.tooth, 0xffffff],
  burst: [SOBEK.hide, SOBEK.hideHi, SOBEK.belly],
  death: [SOBEK.hide, SOBEK.hideHi, SOBEK.belly, SOBEK.sail, SOBEK.sailRim, SOBEK.water],
  tele: 0x2ec4e6,
  accel: 6,
  accelFn: (m) => (m.state === 'rush' ? 40 : m.state === 'snap' ? 26 : 6),
  knock: 0,
  stun: 0,
  plateY: 9.2,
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

/** The tail going right round him: a wall of spray thrown off it in a circle. */
function tailFx(m) {
  const g = m.game;
  const s = SOBEKAR_SKILLS.tail;
  for (let k = 0; k < 12; k++) {
    const a = m.yaw + Math.PI + (k / 12) * TAU;
    // Behind the tail as it goes round, not all at once.
    later(g, (k / 12) * s.strike * 0.55, () => {
      const [px, pz] = [m.x + Math.sin(a) * s.r * 0.82, m.z + Math.cos(a) * s.r * 0.82];
      splash(g, px, pz, 0.75);
      g.vfx.plume(px, groundAt(g, px, pz) + 0.3, pz, { color: isWet(g, px, pz) ? [SOBEK.water, SOBEK.foam] : [0xa89c78, 0x8a7a5a], count: 4, spread: 0.7, out: 1, up: 2.8, size: 0.9, life: 0.8, grow: 1.8, alpha: 0.5, lift: isWet(g, px, pz) ? -3 : 0.3, drag: 1.4, dir: { x: Math.sin(a) * 4, z: Math.cos(a) * 4 } });
    });
  }
  sfx(g, 120, 0.5, 'triangle', 0.12, -70);
  shakeNear(m, 0.3);
}

/** The jet of river water: a hard white core down the lane, sheets of spray off its sides, a burst where it ends. */
function torrentFx(m) {
  const g = m.game;
  const s = SOBEKAR_SKILLS.torrent;
  const at = m.windAt || m;
  const fx = Math.sin(m.yaw);
  const fz = Math.cos(m.yaw);
  const a = { x: at.x + fx * 6.2, y: m.y + 3.1, z: at.z + fz * 6.2 };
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
  m.beat = 0;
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
    // The rake's two swipes and the quake's landing are timed off the animation; the roar from its first frame.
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

const lerp = (a, b, k) => a + (b - a) * k;
const bump = (u) => Math.sin(clamp(u, 0, 1) * Math.PI);
const seg = (u, a, b) => clamp((u - a) / (b - a), 0, 1);

/** A neutral pose: every joint as sculpted. */
function rest() {
  return {
    y: 0, pitch: 0, roll: 0, yaw: 0, spin: 0,
    n0: 0, n1: 0, ny: 0, hx: 0, hy: 0, hz: 0, jaw: 0.05,
    tx: [0, 0, 0, 0, 0, 0], ty: [0, 0, 0, 0, 0, 0],
    au: [0, 0], az: [0, 0], af: [0, 0], ah: [0, 0],
    th: [0, 0], sh: [0, 0], mt: [0, 0], ft: [0, 0], lz: [0, 0],
    sail: 1,
  };
}

/** Where a point `fwd` ahead of his hips and `up` above the ground is in the world, for effects on his body. */
const bodyPoint = (m, fwd, up, side = 0) => ({ x: m.x + Math.sin(m.yaw) * fwd + Math.cos(m.yaw) * side, y: m.y + up, z: m.z + Math.cos(m.yaw) * fwd - Math.sin(m.yaw) * side });

export function animate(m, dt, ctx) {
  const p = m.model.parts;
  const st = m.state;
  const t = ctx.t || 0;
  const bt = stateClock(m, dt);
  const g = m.game;
  const wind = SOBEKAR_STATES.has(st) && st.endsWith('wind') ? st.slice(0, -4) : null;
  const hit = !wind && SOBEKAR_SKILLS[st] ? st : null;
  const enraged = raging(m);
  const rage = enraged ? SOBEKAR_RAGE : 1;
  const wk = wind ? clamp(bt / (SOBEKAR_SKILLS[wind].wind / rage), 0, 1) : 0;
  const sk = hit ? clamp(bt / SOBEKAR_SKILLS[hit].strike, 0, 1) : 0;
  const we = ease3(wk);
  const spd = (ctx.spd || 0) / SCALE;
  const walk = wind || (hit && hit !== 'rush') ? 0 : hit === 'rush' ? 1 : clamp(spd / 0.9, 0, 1);
  m.step = (m.step || 0) + dt * (hit === 'rush' ? 13 : 1.5 + clamp(spd, 0, 3) * 2.1);
  const ph = m.step;
  if (!wind && !hit) {
    m.beat = 0;
    if (st !== 'recover') m.windAt = null;
  }
  const fxOk = (fn) => {
    try {
      fn();
    } catch { /* node tests and the model viewer stub fx */ }
  };

  const P = rest();
  // He breathes: the ribs swell, the sail rocks a hair, the throat pouch works, the tail tip idles.
  const breath = Math.sin(t * 1.15);
  P.y = breath * 0.035;
  P.pitch = breath * 0.012;
  P.n0 = -0.04 + breath * 0.02;
  P.n1 = 0.03 - breath * 0.015 + Math.sin(t * 0.43) * 0.04;
  P.hx = 0.04 + Math.sin(t * 0.43 + 0.6) * 0.04;
  P.ny = (ctx.lookSm || 0) * 0.3 + Math.sin(t * 0.31) * 0.07;
  P.hy = (ctx.lookSm || 0) * 0.35 + Math.sin(t * 0.31 + 0.8) * 0.06;
  P.jaw = 0.06 + Math.max(0, Math.sin(t * 0.52)) * 0.08;
  for (let i = 0; i < 6; i++) {
    P.ty[i] = Math.sin(t * 0.8 - i * 0.75) * (0.035 + i * 0.012);
    P.tx[i] = Math.sin(t * 0.6 - i * 0.5) * 0.012;
  }
  for (let i = 0; i < 2; i++) {
    P.au[i] = Math.sin(t * 0.9 + i * 2) * 0.05;
    P.af[i] = Math.sin(t * 1.3 + i * 2) * 0.07;
    P.ah[i] = Math.sin(t * 1.7 + i) * 0.1;
  }

  // The walk: long, heavy strides, the weight dropping onto each foot, the tail swinging against the hips.
  if (walk > 0.02) {
    const run = hit === 'rush' ? 1.5 : 1;
    for (let i = 0; i < 2; i++) {
      const a = ph + i * Math.PI;
      const s = Math.sin(a);
      const lift = Math.max(0, Math.cos(a));
      P.th[i] = -s * 0.46 * walk * run - lift * 0.16 * walk;
      P.sh[i] = lift * 0.62 * walk * run;
      P.mt[i] = -lift * 0.7 * walk * run + Math.max(0, -s) * 0.22 * walk;
      P.ft[i] = lift * 0.5 * walk - Math.max(0, -s) * 0.25 * walk;
    }
    P.y += -Math.abs(Math.cos(ph)) * 0.16 * walk * run;
    P.roll = Math.sin(ph) * 0.045 * walk;
    P.yaw = Math.sin(ph) * 0.05 * walk;
    P.pitch += Math.cos(ph * 2) * 0.025 * walk;
    P.n0 += -Math.cos(ph * 2) * 0.04 * walk;
    P.hx += Math.cos(ph * 2 + 0.5) * 0.035 * walk;
    for (let i = 0; i < 6; i++) P.ty[i] += Math.sin(ph - 0.6 - i * 0.6) * (0.05 + i * 0.022) * walk * run;
    for (let i = 0; i < 2; i++) P.au[i] += Math.sin(ph + i * Math.PI) * 0.12 * walk;
    const foot = Math.sin(ph) > 0 ? 1 : -1;
    if (foot !== m.lastFoot) {
      m.lastFoot = foot;
      fxOk(() => {
        const at = bodyPoint(m, 0.6, 0, foot * 1.1);
        splash(g, at.x, at.z, hit === 'rush' ? 1.2 : 0.55);
        if ((ctx.dist ?? 99) < 28) g.shake(0.05 + (28 - ctx.dist) * 0.004);
        if ((ctx.dist ?? 99) < 34) sfx(g, 40, 0.14, 'sine', 0.07, -8);
      });
    }
  }

  if (wind === 'snap') {
    // The neck draws back into an S and the head rears high, jaws gaping, arms tucked: a heron about to stab.
    P.pitch += -0.14 * we;
    P.y += 0.12 * we;
    P.n0 = -0.62 * we;
    P.n1 = 0.28 * we;
    P.hx = -0.2 * we + Math.sin(t * 34) * 0.02 * we;
    P.jaw = 0.1 + 0.85 * we;
    P.ny = 0;
    P.hy = 0;
    for (let i = 0; i < 2; i++) {
      P.au[i] = 0.35 * we;
      P.af[i] = -0.5 * we;
    }
    for (let i = 0; i < 6; i++) P.tx[i] = 0.05 * we;
    P.th[0] += 0.12 * we;
    P.th[1] += 0.12 * we;
  } else if (hit === 'snap') {
    // The whole neck shoots out flat and the jaws clap shut; then he shakes what he caught like a crocodile.
    const out = 1 - Math.pow(1 - seg(sk, 0, 0.16), 3);
    const back = ease3(seg(sk, 0.62, 1));
    const shake = seg(sk, 0.2, 0.62);
    const k = out * (1 - back);
    P.pitch += 0.2 * k;
    P.y += -0.22 * k;
    P.n0 = lerp(-0.62, 0.5, out) * (1 - back);
    P.n1 = lerp(0.28, -0.05, out) * (1 - back);
    P.hx = lerp(-0.2, 0.12, out) * (1 - back);
    P.jaw = sk < 0.13 ? 0.95 : 0.02;
    P.hz = Math.sin(shake * Math.PI * 5) * 0.4 * bump(shake);
    P.hy = Math.sin(shake * Math.PI * 5 + 1) * 0.22 * bump(shake);
    P.ny = Math.sin(shake * Math.PI * 5) * 0.16 * bump(shake);
    for (let i = 0; i < 2; i++) {
      P.au[i] = -0.5 * k;
      P.af[i] = -0.2 * k;
    }
    for (let i = 0; i < 6; i++) P.tx[i] = 0.09 * k;
    P.th[0] += -0.2 * k;
    P.th[1] += 0.25 * k;
    P.sail = 1 + 0.05 * k;
  } else if (wind === 'rake') {
    // He rears, both arms thrown wide and back, the great thumb claws spread.
    P.pitch += -0.36 * we;
    P.y += 0.2 * we;
    P.n0 = 0.2 * we;
    P.n1 = 0.22 * we;
    P.hx = 0.2 * we;
    P.jaw = 0.1 + 0.45 * we;
    for (let i = 0; i < 2; i++) {
      P.au[i] = -1.15 * we;
      P.az[i] = 0.85 * we;
      P.af[i] = -0.55 * we + Math.sin(t * 30 + i) * 0.03 * we;
      P.ah[i] = -0.6 * we;
    }
    for (let i = 0; i < 6; i++) P.tx[i] = -0.06 * we;
  } else if (hit === 'rake') {
    // Right claw across, then left, his chest dropping lower with each swipe.
    const a = seg(sk, 0.02, 0.3);
    const b = seg(sk, 0.36, 0.64);
    const back = ease3(seg(sk, 0.74, 1));
    const sw = [ease3(b), ease3(a)]; // arms[0] is his left, arms[1] his right
    const drop = clamp(ease3(a) * 0.5 + ease3(b) * 0.5, 0, 1) * (1 - back);
    P.pitch += lerp(-0.36, 0.26, drop) * (1 - back);
    P.y += lerp(0.2, -0.4, drop) * (1 - back);
    P.n0 = 0.2 * (1 - back);
    P.n1 = 0.1 * (1 - back);
    P.hx = -0.25 * drop;
    P.jaw = 0.5 * (1 - back);
    P.yaw = (Math.sin(a * Math.PI) * -0.3 + Math.sin(b * Math.PI) * 0.3) * (1 - back);
    for (let i = 0; i < 2; i++) {
      const s = sw[i];
      const side = i ? -1 : 1;
      P.au[i] = lerp(-1.15, -0.75, s) * (1 - back);
      P.az[i] = lerp(0.85, -0.55, s) * (1 - back);
      P.af[i] = lerp(-0.55, -1.0, bump(s)) * (1 - back);
      P.ah[i] = lerp(-0.6, 0.5, s) * (1 - back);
      void side;
    }
    for (let i = 0; i < 6; i++) P.tx[i] = 0.07 * drop;
    P.th[0] += -0.28 * drop;
    P.th[1] += -0.28 * drop;
    const beat = sk > 0.36 ? 2 : sk > 0.04 ? 1 : 0;
    if (beat > (m.beat || 0)) {
      m.beat = beat;
      fxOk(() => rakeFx(m, beat === 1 ? -1 : 1));
    }
  } else if (wind === 'tail') {
    // He coils: hips swung away, the whole tail drawn round to one side and lifted, head looking back over it.
    P.yaw = 0.5 * we;
    P.y += -0.25 * we;
    P.roll = -0.1 * we;
    P.ny = -0.7 * we;
    P.hy = -0.4 * we;
    P.jaw = 0.3 * we;
    for (let i = 0; i < 6; i++) {
      P.ty[i] = -(0.16 + i * 0.05) * we + Math.sin(t * 26 - i) * 0.012 * we;
      P.tx[i] = 0.03 * we;
    }
    P.th[0] += 0.1 * we;
    P.th[1] += -0.15 * we;
    P.sh[0] += 0.15 * we;
    P.sh[1] += 0.2 * we;
  } else if (hit === 'tail') {
    // He swings right round: the body turns a full circle and the tail whips out straight behind it.
    const s = ease3(seg(sk, 0, 0.72));
    const back = ease3(seg(sk, 0.78, 1));
    P.spin = s * TAU;
    P.yaw = 0.5 * (1 - s);
    P.y += -0.25 * (1 - back);
    P.roll = 0.14 * bump(s);
    P.pitch += 0.06 * bump(s);
    P.jaw = 0.5 * bump(s);
    for (let i = 0; i < 6; i++) {
      P.ty[i] = lerp(-(0.16 + i * 0.05), (0.1 + i * 0.045) * bump(s), s) * (1 - back);
      P.tx[i] = -0.02 * bump(s);
    }
    for (let i = 0; i < 2; i++) {
      const a = s * TAU * 2 + i * Math.PI;
      P.th[i] += Math.sin(a) * 0.35 * bump(s);
      P.sh[i] += Math.max(0, Math.cos(a)) * 0.5 * bump(s);
      P.au[i] = -0.4 * bump(s);
      P.az[i] = 0.5 * bump(s);
    }
  } else if (wind === 'rush') {
    // Head down level with the water, sail flat out, one foot raking the mud: a bull about to charge.
    P.pitch += 0.2 * we;
    P.y += -0.3 * we;
    P.n0 = 0.34 * we;
    P.n1 = 0.02 * we;
    P.hx = -0.2 * we;
    P.jaw = 0.1 + 0.3 * we + Math.sin(t * 9) * 0.06 * we;
    P.ny = 0;
    P.hy = 0;
    const paw = Math.sin(wk * Math.PI * 3);
    P.th[0] += (-0.35 + paw * 0.4) * we;
    P.sh[0] += Math.max(0, -paw) * 0.7 * we;
    P.mt[0] += -Math.max(0, -paw) * 0.5 * we;
    P.th[1] += 0.2 * we;
    for (let i = 0; i < 2; i++) {
      P.au[i] = 0.4 * we;
      P.af[i] = -0.4 * we;
    }
    for (let i = 0; i < 6; i++) {
      P.tx[i] = 0.05 * we;
      P.ty[i] += Math.sin(t * 7 - i * 0.7) * 0.05 * we;
    }
    P.sail = 1 + 0.06 * we;
    const beat = paw < -0.6 ? 1 : paw > 0.6 ? 0 : m.beat || 0;
    if (beat !== (m.beat || 0)) {
      m.beat = beat;
      if (beat) fxOk(() => {
        const at = bodyPoint(m, -1.2, 0, 1.1);
        splash(g, at.x, at.z, 0.8);
      });
    }
  } else if (hit === 'rush') {
    // Flat out: head low and jaws wide, the tail streaming straight behind, a bow wave off his chest.
    const end = ease3(seg(sk, 0.82, 1));
    const k = 1 - end;
    P.pitch += 0.22 * k;
    P.y += -0.34 * k;
    P.n0 = 0.36 * k;
    P.hx = -0.24 * k + Math.sin(t * 40) * 0.02;
    P.jaw = 0.75 * k;
    P.ny = 0;
    P.hy = 0;
    for (let i = 0; i < 2; i++) {
      P.au[i] = 0.5 * k;
      P.af[i] = -0.5 * k;
    }
    for (let i = 0; i < 6; i++) P.tx[i] = 0.06 * k;
    P.sail = 1.06;
    fxOk(() => {
      for (const { R } of monsterEvents(m, 'wake', 40)) {
        const side = R() < 0.5 ? -1 : 1;
        const at = bodyPoint(m, 3 + R() * 3, 0, side * (1 + R() * 1.4));
        const wet = isWet(g, at.x, at.z);
        g.fx.emit(at.x, groundAt(g, at.x, at.z) + 0.2, at.z, Math.cos(m.yaw) * side * (3 + R() * 3), 4 + R() * 4, -Math.sin(m.yaw) * side * (3 + R() * 3), (wet ? WATER : MUD)[Math.floor(R() * 4)], 0.12 + R() * 0.1, 0.7, 12);
      }
    });
  } else if (wind === 'torrent') {
    // He rears his head right back and gulps, throat working, water streaming from the corners of his jaws.
    P.pitch += -0.2 * we;
    P.y += 0.14 * we;
    P.n0 = -0.5 * we;
    P.n1 = -0.3 * we;
    P.hx = -0.35 * we + Math.sin(wk * Math.PI * 6) * 0.05 * we;
    P.jaw = 0.04 + Math.max(0, Math.sin(wk * Math.PI * 6)) * 0.2 * we;
    P.ny = 0;
    P.hy = 0;
    for (let i = 0; i < 2; i++) {
      P.au[i] = 0.3 * we;
      P.az[i] = 0.25 * we;
      P.af[i] = -0.3 * we;
    }
    for (let i = 0; i < 6; i++) P.tx[i] = -0.03 * we;
    P.sail = 1 + 0.05 * we;
    fxOk(() => {
      for (const { R } of monsterEvents(m, 'gulp', 26)) {
        // Water drawn up off the pool into his mouth.
        const at = bodyPoint(m, 4.6 + (R() - 0.5) * 3, 0, (R() - 0.5) * 4);
        const y0 = groundAt(g, at.x, at.z) + 0.1;
        const mouth = bodyPoint(m, 4.4, 6.4 + 1.6 * we);
        g.fx.emit(at.x, y0, at.z, (mouth.x - at.x) * 1.6, (mouth.y - y0) * 1.7, (mouth.z - at.z) * 1.6, WATER[Math.floor(R() * 4)], 0.1 + R() * 0.08, 0.55, 0);
      }
    });
  } else if (hit === 'torrent') {
    // The head whips down and the jaws lock open: the jet pours out, his whole neck shuddering behind it.
    const out = 1 - Math.pow(1 - seg(sk, 0, 0.1), 3);
    const back = ease3(seg(sk, 0.86, 1));
    const k = out * (1 - back);
    const shud = Math.sin(t * 55) * 0.015 * k;
    P.pitch += lerp(-0.2, 0.08, out) * (1 - back);
    P.y += -0.05 * k;
    P.n0 = lerp(-0.5, 0.22, out) * (1 - back) + shud;
    P.n1 = lerp(-0.3, 0.02, out) * (1 - back);
    P.hx = lerp(-0.35, -0.08, out) * (1 - back) + shud;
    P.jaw = 0.9 * k + 0.05;
    P.ny = 0;
    P.hy = 0;
    for (let i = 0; i < 2; i++) {
      P.au[i] = 0.2 * k;
      P.az[i] = 0.45 * k;
      P.af[i] = -0.6 * k;
    }
    for (let i = 0; i < 6; i++) P.tx[i] = 0.06 * k;
    P.th[0] += 0.14 * k;
    P.th[1] += 0.14 * k;
    fxOk(() => {
      const s = SOBEKAR_SKILLS.torrent;
      const at = m.windAt || m;
      const fx = Math.sin(m.yaw);
      const fz = Math.cos(m.yaw);
      for (const { R } of monsterEvents(m, 'jet', 90, sk < 0.86)) {
        // Spray torn off the sides of the jet all down its length.
        const d = 6 + R() * (s.l - 6);
        const side = R() < 0.5 ? -1 : 1;
        const x = at.x + fx * d;
        const z = at.z + fz * d;
        const y = lerp(m.y + 3.1, groundAt(g, x, z) + 0.5, (d - 6) / (s.l - 6));
        g.fx.emit(x, y, z, fz * side * (2 + R() * 4) + fx * 8, 1 + R() * 4, -fx * side * (2 + R() * 4) + fz * 8, WATER[Math.floor(R() * 4)], 0.1 + R() * 0.12, 0.5 + R() * 0.3, 9);
      }
      for (const { R } of monsterEvents(m, 'jetend', 8, sk < 0.86)) {
        const d = 8 + R() * (s.l - 8);
        splash(g, at.x + fx * d, at.z + fz * d, 0.6);
      }
    });
  } else if (wind === 'quake') {
    // Up onto his hind legs, taller and taller, both fists lifted over his head, tail braced on the ground.
    P.pitch += -0.62 * we;
    P.y += 0.35 * we;
    P.n0 = 0.42 * we;
    P.n1 = 0.3 * we;
    P.hx = 0.2 * we;
    P.jaw = 0.1 + 0.6 * we;
    P.ny = 0;
    P.hy = 0;
    for (let i = 0; i < 2; i++) {
      P.au[i] = -1.75 * we;
      P.az[i] = 0.3 * we;
      P.af[i] = -0.3 * we;
      P.ah[i] = -0.5 * we;
    }
    for (let i = 0; i < 6; i++) P.tx[i] = (i < 2 ? -0.18 : 0.1) * we;
    P.th[0] += 0.1 * we;
    P.th[1] += 0.1 * we;
    P.sail = 1 + 0.08 * we;
  } else if (hit === 'quake') {
    // He drops: fists and chest crash into the shallows together and the wave goes out.
    const fall = Math.pow(seg(sk, 0, 0.2), 2);
    const back = ease3(seg(sk, 0.6, 1));
    const k = fall * (1 - back);
    P.pitch += lerp(-0.62, 0.34, fall) * (1 - back);
    P.y += lerp(0.35, -0.75, fall) * (1 - back) + bump(seg(sk, 0.2, 0.4)) * 0.12;
    P.n0 = lerp(0.42, -0.3, fall) * (1 - back);
    P.n1 = 0.3 * (1 - fall);
    P.hx = lerp(0.2, -0.2, fall) * (1 - back);
    P.jaw = 0.75 * (1 - back);
    P.ny = 0;
    P.hy = 0;
    for (let i = 0; i < 2; i++) {
      P.au[i] = lerp(-1.75, -0.55, fall) * (1 - back);
      P.az[i] = 0.3 * (1 - back);
      P.af[i] = lerp(-0.3, -0.75, fall) * (1 - back);
      P.ah[i] = lerp(-0.5, 0.5, fall) * (1 - back);
    }
    for (let i = 0; i < 6; i++) P.tx[i] = lerp(i < 2 ? -0.18 : 0.1, -0.1 - i * 0.02, fall) * (1 - back);
    P.th[0] += -0.5 * k;
    P.th[1] += -0.5 * k;
    P.sh[0] += 0.55 * k;
    P.sh[1] += 0.55 * k;
    if (sk > 0.2 && !(m.beat > 0)) {
      m.beat = 1;
      fxOk(() => quakeFx(m));
    }
  } else if (wind === 'roar') {
    // He crouches, head tucked low and sideways, and the sail lights from the root up.
    P.pitch += 0.12 * we;
    P.y += -0.4 * we;
    P.n0 = 0.5 * we;
    P.n1 = 0.1 * we;
    P.hx = 0.2 * we;
    P.hz = 0.25 * we;
    P.ny = 0.35 * we;
    P.hy = 0;
    P.jaw = 0.03;
    for (let i = 0; i < 2; i++) {
      P.au[i] = 0.5 * we;
      P.af[i] = -0.7 * we;
      P.th[i] += -0.25 * we;
      P.sh[i] += 0.3 * we;
    }
    for (let i = 0; i < 6; i++) {
      P.ty[i] = (0.1 + i * 0.03) * we;
      P.tx[i] = 0.02 * we;
    }
    P.sail = 1 + 0.12 * we + Math.sin(t * 40) * 0.01 * we;
  } else if (hit === 'roar') {
    // Head flung up and jaws stretched as wide as they go: he bellows, the whole of him shaking with it.
    const up = 1 - Math.pow(1 - seg(sk, 0, 0.14), 3);
    const back = ease3(seg(sk, 0.8, 1));
    const k = up * (1 - back);
    const shud = Math.sin(t * 46) * 0.03 * k;
    P.pitch += lerp(0.12, -0.3, up) * (1 - back);
    P.y += lerp(-0.4, 0.22, up) * (1 - back);
    P.n0 = lerp(0.5, -0.36, up) * (1 - back) + shud;
    P.n1 = lerp(0.1, -0.18, up) * (1 - back);
    P.hx = lerp(0.2, -0.3, up) * (1 - back) + shud;
    P.hz = Math.sin(sk * Math.PI * 3) * 0.14 * k;
    P.ny = Math.sin(sk * Math.PI * 2) * 0.3 * k;
    P.hy = 0;
    P.jaw = 1.15 * k + 0.04;
    for (let i = 0; i < 2; i++) {
      P.au[i] = -0.9 * k;
      P.az[i] = 1.0 * k;
      P.af[i] = -0.3 * k;
      P.ah[i] = -0.7 * k;
    }
    for (let i = 0; i < 6; i++) {
      P.tx[i] = -0.07 * k;
      P.ty[i] = Math.sin(t * 9 - i) * 0.06 * k;
    }
    P.sail = 1.2 - 0.1 * back;
    fxOk(() => {
      for (const { R } of monsterEvents(m, 'bellow', 50, sk < 0.8)) {
        // Spit and breath blown out of the jaws, and embers stripped off the sail.
        const mouth = bodyPoint(m, 4.8, 8.2);
        const a = m.yaw + (R() - 0.5) * 1.2;
        g.fx.emit(mouth.x, mouth.y, mouth.z, Math.sin(a) * (6 + R() * 6), 1 + R() * 4, Math.cos(a) * (6 + R() * 6), R() < 0.5 ? SOBEK.foam : SOBEK.waterHi, 0.1 + R() * 0.1, 0.6, 5);
        const sp = bodyPoint(m, -2 + R() * 5, 6 + R() * 3.5);
        g.fx.emit(sp.x, sp.y, sp.z, (R() - 0.5) * 6, 3 + R() * 5, (R() - 0.5) * 6, FIRE[Math.floor(R() * 4)], 0.12 + R() * 0.1, 0.9, -2);
      }
      for (const { R } of monsterEvents(m, 'bellowshake', 12, sk < 0.8)) if (R() < 2) shakeNear(m, 0.2);
    });
  } else if (st === 'recover') {
    // Blowing after it: head low, jaws hanging, flanks heaving.
    const k = 1 - clamp(bt / 0.5, 0, 1);
    P.n0 += 0.2 * k;
    P.jaw += 0.3 * k;
    P.y += Math.sin(t * 9) * 0.03 * k;
  }

  // Enraged: the sail burns from the root up, pulsing with his heart, and steam and embers come off it.
  m.sailHeat = lerp(m.sailHeat || 0, enraged ? 1 : wind === 'roar' ? we : 0, Math.min(1, dt * 2.5));
  const heat = m.sailHeat;
  const pulse = 0.72 + Math.sin(t * 5.2) * 0.2 + (wind === 'roar' ? we * 0.5 : 0) + (hit === 'roar' ? 0.7 * (1 - sk) : 0);
  m.model.sailMat.emissive.setRGB(0.95 * heat * pulse, 0.3 * heat * pulse, 0.05 * heat * pulse);
  m.model.mat.emissive.setRGB(0.05 * heat, 0.012 * heat, 0);
  fxOk(() => {
    g.world?.sobekarDen?.setRage?.(m.dead ? 0 : heat);
    for (const { R } of monsterEvents(m, 'sailfire', 16, heat > 0.4)) {
      const sp = bodyPoint(m, -2.5 + R() * 6, 5.6 + R() * 3.6);
      if (R() < 0.6) g.fx.emit(sp.x, sp.y, sp.z, (R() - 0.5) * 1.2, 1.5 + R() * 2.5, (R() - 0.5) * 1.2, FIRE[Math.floor(R() * 4)], 0.08 + R() * 0.08, 0.8 + R() * 0.5, -1.2);
      else g.vfx.puff(sp.x, sp.y + 0.5, sp.z, 0, 1.4, 0, 0xd8e4e4, 0.7, 1.2, { alpha: 0.35 });
    }
    // Water streams from his jaws and belly whenever he stands in the pool.
    for (const { R } of monsterEvents(m, 'drip', 7, isWet(g, m.x, m.z))) {
      const at = bodyPoint(m, R() < 0.5 ? 5 + R() * 2 : -1 + R() * 3, R() < 0.5 ? 4.6 : 3, (R() - 0.5) * 1.2);
      g.fx.emit(at.x, at.y, at.z, 0, -1, 0, WATER[Math.floor(R() * 3)], 0.07, 0.7, 14);
    }
  });

  // Apply: fast for the strikes, heavy for everything else.
  const k = Math.min(1, dt * (hit ? 26 : wind ? 11 : 6));
  const tw = (o, key, v, kk = k) => {
    o.rotation[key] += (v - o.rotation[key]) * kk;
  };
  tw(p.body, 'x', P.pitch);
  tw(p.body, 'z', P.roll);
  // The spin is set outright so a full turn does not unwind through the tween.
  p.body.rotation.y = P.spin ? P.yaw + P.spin : p.body.rotation.y + (P.yaw - (p.body.rotation.y % TAU)) * k;
  if (!P.spin && Math.abs(p.body.rotation.y) > Math.PI) p.body.rotation.y -= Math.sign(p.body.rotation.y) * TAU;
  tw(p.neck[0], 'x', P.n0);
  tw(p.neck[0], 'y', P.ny * 0.6);
  tw(p.neck[1], 'x', P.n1);
  tw(p.neck[1], 'y', P.ny * 0.4);
  tw(p.head, 'x', P.hx);
  tw(p.head, 'y', P.hy);
  tw(p.head, 'z', P.hz);
  tw(p.jaw, 'x', P.jaw, Math.min(1, dt * 30));
  p.tail.forEach((sgm, i) => {
    tw(sgm, 'x', P.tx[i] - (i === 0 ? P.pitch * 0.55 : 0));
    tw(sgm, 'y', P.ty[i] - (i === 0 ? P.yaw * 0.5 : 0));
  });
  p.arms.forEach((A, i) => {
    tw(A.up, 'x', P.au[i]);
    tw(A.up, 'z', A.side * P.az[i]);
    tw(A.fore, 'x', P.af[i]);
    tw(A.hand, 'x', P.ah[i]);
  });
  p.legs.forEach((L, i) => {
    // The legs hang from the body, so they give back its pitch and stay under him.
    tw(L.up, 'x', P.th[i] - P.pitch);
    tw(L.shin, 'x', P.sh[i]);
    tw(L.meta, 'x', P.mt[i]);
    tw(L.foot, 'x', P.ft[i]);
  });
  const sc = p.sail.scale;
  sc.y += (P.sail - sc.y) * k;
  m.rootY = (m.rootY || 0) + (P.y - (m.rootY || 0)) * k;
  return { rootY: m.rootY, rootX: 0 };
}

export function dead(m, dt, c) {
  const { u, ease, side, bs, dissolve } = c;
  const o = m.obj;
  const p = m.model.parts;
  const g = m.game;
  try {
    g.world?.sobekarDen?.setRage?.(0);
  } catch { /* no den */ }
  m.sailHeat = 0;
  // He rears once more, the fire in the sail gutters, and he goes over on his side into the shallows.
  const k0 = ease(clamp(u / 0.7, 0, 1));
  const k1 = ease(clamp((u - 0.6) / 1.0, 0, 1));
  const k2 = ease(clamp((u - 1.5) / 0.8, 0, 1));
  const a = side * Math.PI * 0.46 * k1;
  const cy = 1.6 * bs;
  o.rotation.set(0, m.yaw, a);
  const lx = -cy * Math.sin(a);
  o.position.set(m.x - lx * Math.cos(m.yaw), m.y + (cy - cy * Math.cos(a)) * 0.5, m.z + lx * Math.sin(m.yaw));
  p.body.rotation.x = -0.3 * k0 * (1 - k1);
  p.body.rotation.y = 0;
  p.neck[0].rotation.x = -0.5 * k0 * (1 - k1) + 0.35 * k2;
  p.neck[1].rotation.x = -0.2 * k0 * (1 - k1) + 0.2 * k2;
  p.head.rotation.x = -0.3 * k0 * (1 - k1) + 0.15 * k2;
  p.head.rotation.z = side * 0.3 * k2;
  p.jaw.rotation.x = 0.9 * k0 * (1 - k2 * 0.4);
  const tw = Math.exp(-clamp(u - 1.6, 0, 3) * 3) * Math.sin(u * 20) * 0.1 * k1;
  p.legs.forEach((L, i) => {
    L.up.rotation.x = -0.5 * k1 + tw * (i ? 1 : -1);
    L.shin.rotation.x = 0.7 * k1;
    L.meta.rotation.x = -0.4 * k1;
  });
  p.arms.forEach((A, i) => {
    A.up.rotation.x = -0.9 * k0 * (1 - k1) + 0.3 * k1 + tw * (i ? -1 : 1);
    A.fore.rotation.x = -0.6 * k1;
  });
  p.tail.forEach((sgm, i) => {
    sgm.rotation.y = side * 0.09 * (i + 1) * k1 + Math.sin(u * 7 - i) * 0.05 * (1 - k2);
    sgm.rotation.x = 0.04 * k1;
  });
  p.sail.scale.y = 1 - 0.12 * k2;
  const fade = Math.max(0, 1 - u / 1.2);
  m.model.sailMat.emissive.setRGB(0.9 * fade, 0.28 * fade, 0.04 * fade);
  m.model.mat.emissive.setRGB(0, 0, 0);
  const fl = c.fl || m;
  if (!fl.sobekFell && u > 1.5) {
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
  const k3 = dissolve(2.6, 1.0, FX.death, 9);
  o.scale.setScalar(bs * (1 - k3 * k3));
  void dt;
}
