import { clamp } from '../engine/voxel.js';
import { VEL, VELTHRA_COOLDOWN, VELTHRA_RAGE, VELTHRA_SKILLS, VELTHRA_STATES, pickVelthraSkill, velthraLeapTo, velthraSkillHits } from '../data/velthra.js';
import { VELTHRA_DEN, inVelthraDen } from '../data/velthraDen.js';
import { TAU, angDiff, ease3, stateClock } from './beastMove.js';
import { monsterDice, monsterEvents } from './monsterDice.js';
import { crater, gust, later, rupture, scatter, shock, upheaval } from './impactFx.js';
import { soilOf } from './strikeFx.js';

/**
 * Velthra, the Briar Queen, in the Briarheart Hollow. She keeps to the great hollow (VELTHRA_DEN.ring), swaying
 * like a mantis that has seen its prey, and strikes with attacks that hit everyone in their area at once
 * (src/data/velthra.js): a blur of both scythes ahead of her (flurry), a lunge that drives one scythe through a
 * long narrow line (impale), briars that burst up out of the ground in a line toward the hunter (thorns), a
 * choking storm of pollen from her crown that slows (pollen) and a wing-beat that carries her up and onto a new
 * spot (leap). Below half health her flowers burst into blood-red bloom: windups are shorter, the flurry cuts five
 * times instead of three, and every bloom on her can open at once and ring her with thorns (bloom).
 *
 * Solo, `velthraThink` runs her and hurts the hunter. On World 1 the server runs her and hurts every hunter in the
 * area; the client only shows the windups and the strikes (`velthraState`).
 */
const ROSE = 0xff3a5a;
const POLLEN = [VEL.pollen, VEL.sapHi, 0xfff6c0, VEL.leafHi];
const PETALS = [VEL.petal, VEL.petalHi, VEL.petalLip, VEL.rose];
const BLOOD = [VEL.blood, VEL.bloodHi, VEL.petal, VEL.roseHi];

export const FX = {
  spark: [VEL.roseHi, VEL.sapHi, 0xffffff],
  burst: [VEL.bark, VEL.leaf, VEL.petal],
  death: [VEL.bark, VEL.barkLo, VEL.petal, VEL.leaf, VEL.sap],
  tele: ROSE,
  accel: 6,
  accelFn: (m) => (m.state === 'impale' || m.state === 'leap' ? 40 : 6),
  knock: 0,
  stun: 0,
  plateY: 10,
  deathDur: 3.6,
  heavy: true,
  rage: 0.5,
  rageText: 'The Briar Queen blooms in fury!',
  slowmo: true,
  lift: 0,
};

export const busy = (m) => VELTHRA_STATES.has(m.state);
export const holdsWarn = (m) => VELTHRA_STATES.has(m.state) && m.state.endsWith('wind');

const rand = ([a, b]) => a + Math.random() * (b - a);
const raging = (m) => m.enraged || m.hp < m.maxHp / 2;

/** The ground she keeps to: the hollow's ring in the den, or a ring round her post anywhere else. */
function ringOf(m) {
  const home = m.home || { x: m.x, z: m.z };
  return inVelthraDen(home.x, home.z) ? VELTHRA_DEN.ring : { x: home.x, z: home.z, r: VELTHRA_DEN.ring.r };
}

/** Where a forward lunge of `reach` ends, by the same rule the World 1 server uses: never out of her ring. */
function lungeTo(m, reach, ring) {
  for (let d = reach; d > 0; d -= 0.5) {
    const x = m.x + Math.sin(m.yaw) * d;
    const z = m.z + Math.cos(m.yaw) * d;
    if (Math.hypot(x - ring.x, z - ring.z) > ring.r - 2) continue;
    return { x, z };
  }
  return { x: m.x, z: m.z };
}

function clearLeap(m) {
  if (m.leapSlot) {
    try {
      m.game.fx.cancelTelegraph(m.leapSlot);
    } catch { /* node tests stub fx */ }
    m.leapSlot = null;
  }
}

/** The ground marking for an attack's windup: a circle round her, a band ahead, or the spot a leap lands on. */
function telegraph(m, skill, dur) {
  const s = VELTHRA_SKILLS[skill];
  if (!s) return;
  m.windAt = { x: m.x, z: m.z };
  if (s.shape === 'leap') {
    const at = velthraLeapTo(m.x, m.z, m.yaw, ringOf(m));
    m.leapTo = at;
    clearLeap(m);
    try {
      const g = m.game;
      m.leapSlot = g.fx.telegraph(at.x, g.world.heightAt(at.x, at.z), at.z, 0, 'circle', s.r, s.r, ROSE, dur);
    } catch { /* node tests stub fx */ }
  } else if (s.shape === 'circle') m.warn('circle', s.r, s.r, dur, true);
  else m.warn('line', s.w, s.l, dur);
}

/** One cut of the flurry: a blur of blackthorn across the band ahead of her, from the left or the right. */
function cut(m, k) {
  const g = m.game;
  const s = VELTHRA_SKILLS.flurry;
  const side = k % 2 ? -1 : 1;
  const fx = Math.sin(m.yaw);
  const fz = Math.cos(m.yaw);
  gust(g, m.x, m.y, m.z, m.yaw, s.l * 0.95, { ...soilOf(m.type), chips: [VEL.petal, VEL.leaf, VEL.roseHi], hot: 0 }, { wide: 0.7, flip: side, secs: 0.09 });
  g.vfx.sparks(m.x + fx * s.l * 0.6, m.y + 1.6, m.z + fz * s.l * 0.6, [VEL.roseHi, VEL.thornHi, 0xffffff], 6, 4, 0.07, 0.3);
  g.audio.tone(520 - k * 40, 0.08, 'sawtooth', 0.06, -300);
}

/** The briars bursting up out of the ground along a line, the nearest first. */
function eruptLine(m, l, w, from = 1.5) {
  const R = monsterDice(m, 'eruptLine');
  const g = m.game;
  const fx = Math.sin(m.yaw);
  const fz = Math.cos(m.yaw);
  const n = Math.round((l - from) / 1.6);
  for (let k = 0; k <= n; k++) {
    const d = from + (k / n) * (l - from);
    for (const off of [-w * 0.28, w * 0.28, 0]) {
      if (off === 0 && k % 2) continue;
      const jx = (R() - 0.5) * 0.6;
      const x = m.x + fx * d + fz * off + jx;
      const z = m.z + fz * d - fx * off + jx;
      const gy = g.world.heightAt(x, z);
      g.vfx.prism(x, gy - 0.2, z, { w: 0.55 + R() * 0.3, h: 2.2 + R() * 1.8 + (off === 0 ? 1 : 0), segs: 5, color: VEL.thorn, core: VEL.rose, taper: 0.12, solid: true, rise: 0.09, hold: 0.45, fall: 0.35, tilt: 0.25, delay: k * 0.035 });
    }
    const x = m.x + fx * d;
    const z = m.z + fz * d;
    scatter(g, x, m.y + 0.3, z, [0x5a4028, VEL.leaf, VEL.rose], 5, 3.5, 0.12, 0.5, 6, 2);
  }
}

/** A ring of thorns bursting up all round her: the bloom. */
function eruptRing(m, r) {
  const R = monsterDice(m, 'eruptRing');
  const g = m.game;
  for (const [rad, n] of [[3.4, 9], [6.2, 15], [r - 0.6, 22]]) {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + rad;
      const x = m.x + Math.cos(a) * rad;
      const z = m.z + Math.sin(a) * rad;
      const gy = g.world.heightAt(x, z);
      g.vfx.prism(x, gy - 0.2, z, { w: 0.6 + R() * 0.3, h: 2.4 + R() * 1.6, segs: 5, color: VEL.thorn, core: VEL.bloodHi, taper: 0.12, solid: true, rise: 0.1, hold: 0.45, fall: 0.35, tilt: 0.3, delay: rad * 0.03 });
    }
  }
}

/** What the attack looks and sounds like as it lands. */
function strikeFx(m, skill) {
  const g = m.game;
  const s = VELTHRA_SKILLS[skill];
  if (!g || !s) return;
  const y = m.y + 0.2;
  const fx = Math.sin(m.yaw);
  const fz = Math.cos(m.yaw);
  try {
    if (skill === 'flurry') {
      m.cuts = 1;
      cut(m, 0);
    } else if (skill === 'impale') {
      const to = lungeTo(m, s.lunge, ringOf(m));
      const ex = to.x + fx * (s.l - s.lunge);
      const ez = to.z + fz * (s.l - s.lunge);
      g.vfx.streak({ x: m.x + fx * 2, y: m.y + 2.6, z: m.z + fz * 2 }, { x: ex, y: m.y + 1.6, z: ez }, { color: ROSE, width: 0.5, life: 0.3 });
      rupture(g, m.x, m.y, m.z, m.yaw, 3, s.l, { ...soilOf(m.type), hot: VEL.rose }, { w: 1.2, secs: 0.14, up: 0.9 });
      scatter(g, ex, m.y + 1.4, ez, [VEL.roseHi, VEL.thornHi, VEL.sapHi], 14, 5, 0.12, 0.45, 4, 1);
      g.audio.tone(180, 0.28, 'sawtooth', 0.12, -120);
    } else if (skill === 'thorns') {
      eruptLine(m, s.l, s.w);
      rupture(g, m.x, m.y, m.z, m.yaw, 1.5, s.l, soilOf(m.type), { w: 2.1, secs: 0.42 });
      g.audio.tone(70, 0.6, 'sawtooth', 0.15, -20);
    } else if (skill === 'pollen') {
      m.puff = 1;
      g.vfx.glow(m.x + fx * 2.5, m.y + 6.5, m.z + fz * 2.5, VEL.pollen, 5, 0.5, { grow: 1.2 });
      for (let k = 0; k < 4; k++) {
        const d = 2 + k * 2.6;
        later(g, 0.12 + k * 0.13, () => g.vfx.plume(m.x + fx * d, y + 1.6, m.z + fz * d, { color: [VEL.pollen, 0xb8a040, 0xe8dc8a], count: 9, spread: s.w * (0.16 + k * 0.07), out: 0.5, up: 0.3, size: 1.1 + k * 0.14, life: 1.8, grow: 2, alpha: 0.46, lift: -0.35, drag: 1.1, stagger: 0.12, dir: { x: fx * 4, z: fz * 4 } }));
      }
      g.audio.tone(240, 0.8, 'triangle', 0.08, -140);
    } else if (skill === 'leap') {
      // Up: a gust from the wings blows the pollen and petals flat.
      shock(g, m.x, y, m.z, VEL.leafHi, 4);
      scatter(g, m.x, y + 1, m.z, [VEL.leafHi, VEL.pollen, VEL.petal], 18, 6, 0.12, 0.6, 3, 1);
      g.audio.tone(140, 0.4, 'triangle', 0.1, 60);
      m.landed = false;
    } else if (skill === 'bloom') {
      eruptRing(m, s.r);
      upheaval(g, m.x, m.y, m.z, 2.4, s.r, soilOf(m.type), { n: 14, secs: 0.24 });
      g.vfx.ring(m.x, y + 0.1, m.z, { color: VEL.bloodHi, r0: 0.6, r1: s.r * 1.05, life: 0.6, thick: 0.3, gain: 0.9 });
      scatter(g, m.x, m.y + 7, m.z, BLOOD, 40, 7, 0.16, 1.1, 3, 2);
      g.vfx.flash(m.x, m.y + 6, m.z, VEL.bloodHi, 4, 0.3);
      g.audio.tone(60, 0.9, 'sawtooth', 0.18, -20);
    }
    const P = g.player?.pos;
    if (P && Math.hypot(P.x - m.x, P.z - m.z) < 30) g.shake(skill === 'bloom' ? 0.6 : skill === 'thorns' ? 0.45 : skill === 'impale' ? 0.3 : 0.18);
  } catch { /* node tests stub fx */ }
}

/** The leap's landing: a ring of torn earth and petals where she comes down. */
function landFx(m) {
  const g = m.game;
  try {
    const at = m.leapTo || { x: m.x, z: m.z };
    const gy = g.world.heightAt(at.x, at.z);
    crater(g, at.x, gy, at.z, VELTHRA_SKILLS.leap.r * 0.6, soilOf(m.type));
    g.vfx.ring(at.x, gy + 0.15, at.z, { color: ROSE, r0: 0.6, r1: VELTHRA_SKILLS.leap.r, life: 0.5, thick: 0.24, gain: 0.8 });
    scatter(g, at.x, gy + 0.6, at.z, [0x5a4028, VEL.leaf, VEL.petal, VEL.pollen], 26, 6, 0.15, 0.8);
    g.audio.tone(55, 0.6, 'sawtooth', 0.16, -25);
    const P = g.player?.pos;
    if (P && Math.hypot(P.x - at.x, P.z - at.z) < 30) g.shake(0.5);
  } catch { /* node tests stub fx */ }
}

/** Pollen leaves a hunter choking and slow. */
function choke(P, s) {
  if (!s.slow || P.dead) return;
  try {
    if (!(P.chillT > 0)) P.game.hud.floatText(...P.game.screenOf(P.pos.x, P.pos.y + 2.3, P.pos.z), 'Choked by pollen', 'gold');
  } catch { /* node tests stub the hud */ }
  P.chillT = Math.max(P.chillT || 0, s.slow);
}

/** Which way an attack throws a hunter: down the line for the lines, outward for the rest. */
const lineSkill = (skill) => VELTHRA_SKILLS[skill]?.shape === 'line';

/** The local hunter is pushed back (and choked) by an attack the World 1 server landed. */
function shove(m, skill) {
  const P = m.game?.player;
  const s = VELTHRA_SKILLS[skill];
  if (!P || P.dead || !s || !P.knock) return;
  // Judged from where she stood as she wound up (the server may already have carried her forward).
  const x = m.windAt?.x ?? m.x;
  const z = m.windAt?.z ?? m.z;
  const at = s.shape === 'leap' ? m.leapTo || velthraLeapTo(x, z, m.yaw, ringOf(m)) : { x, z };
  if (s.shape === 'leap' ? Math.hypot(P.pos.x - at.x, P.pos.z - at.z) > s.r + 0.4 : !velthraSkillHits(skill, x, z, m.yaw, P.pos.x, P.pos.z)) return;
  const dx = P.pos.x - at.x;
  const dz = P.pos.z - at.z;
  const d = Math.hypot(dx, dz) || 1;
  const k = s.knock * 0.6;
  if (lineSkill(skill)) P.knock.set(Math.sin(m.yaw) * k, 0, Math.cos(m.yaw) * k);
  else P.knock.set((dx / d) * k, 0, (dz / d) * k);
  choke(P, s);
}

/**
 * A World 1 state change from the server: mark the windup on the ground, or show the strike landing and push the
 * hunter back if they were in it.
 */
export function velthraState(m, state) {
  const skill = state.endsWith('wind') ? state.slice(0, -4) : null;
  if (skill && VELTHRA_SKILLS[skill]) {
    m.atk = skill;
    const rage = raging(m) ? VELTHRA_RAGE : 1;
    telegraph(m, skill, VELTHRA_SKILLS[skill].wind / rage);
  } else if (VELTHRA_SKILLS[state]) {
    m.atk = state;
    m.clearWarn();
    if (state !== 'leap') clearLeap(m);
    m.kick = 1;
    strikeFx(m, state);
    shove(m, state);
  } else clearLeap(m);
}

/** The solo brain. Returns the move this frame, like the other brains. */
export function velthraThink(m, dt, { g, P, dist, sees, toP }) {
  let mvx = 0;
  let mvz = 0;
  const rage = m.enraged ? VELTHRA_RAGE : 1;
  const R = ringOf(m);
  const home = m.home || R;
  m.skillCd = (m.skillCd ?? 1.2) - dt;

  const toward = (tx, tz, speed, stop) => {
    const ddx = tx - m.x;
    const ddz = tz - m.z;
    const d = Math.hypot(ddx, ddz);
    if (d <= stop) return;
    m.yaw += angDiff(m.yaw, Math.atan2(ddx, ddz)) * Math.min(1, dt * 3.2);
    const k = clamp(1 - Math.abs(angDiff(m.yaw, Math.atan2(ddx, ddz))) / 1.2, 0, 1);
    mvx = Math.sin(m.yaw) * speed * k;
    mvz = Math.cos(m.yaw) * speed * k;
  };
  const huntIn = Math.hypot(P.pos.x - R.x, P.pos.z - R.z) < R.r + 4;
  const st = m.state;
  if (st === 'idle' || st === 'wander') {
    if (sees) {
      m.state = 'chase';
      g.audio.tone(220, 0.7, 'triangle', 0.12, -120);
      g.shake(0.2);
    } else {
      m.wanderT = (m.wanderT ?? 0) - dt;
      if (m.wanderT <= 0 || !m.target) {
        m.wanderT = 4 + Math.random() * 4;
        const a = Math.random() * TAU;
        m.target = { x: home.x + Math.cos(a) * 3, z: home.z + Math.sin(a) * 3 };
      }
      toward(m.target.x, m.target.z, m.def.speed * 0.4, 0.9);
    }
  } else if (st === 'chase') {
    if (!sees && dist > m.def.aggro * 1.4) m.state = 'idle';
    m.yaw += angDiff(m.yaw, toP) * Math.min(1, dt * 3.4);
    const facing = Math.abs(angDiff(m.yaw, toP)) < 0.5;
    const skill = m.skillCd <= 0 && facing && huntIn ? pickVelthraSkill(dist, Math.random(), m.lastSkill, !!m.enraged) : null;
    if (skill) {
      m.state = `${skill}wind`;
      m.atk = skill;
      m.lastSkill = skill;
      m.t = 0;
      m.yaw = toP;
      telegraph(m, skill, VELTHRA_SKILLS[skill].wind / rage);
      g.audio.tone(skill === 'bloom' ? 90 : skill === 'thorns' ? 110 : 300, 0.4, 'triangle', 0.08, -60);
    } else if (huntIn) {
      toward(P.pos.x, P.pos.z, m.def.speed * (m.enraged ? 1.3 : 1), 4.2);
    } else {
      toward(home.x, home.z, m.def.speed * 0.7, 1);
    }
  } else if (st.endsWith('wind') && VELTHRA_SKILLS[st.slice(0, -4)]) {
    const skill = st.slice(0, -4);
    const s = VELTHRA_SKILLS[skill];
    if (m.t > s.wind / rage) {
      m.state = skill;
      m.t = 0;
      m.kick = 1;
      m.clearWarn();
      if (skill !== 'leap') clearLeap(m);
      m.lungeTo = skill === 'impale' ? lungeTo(m, s.lunge, R) : skill === 'leap' ? m.leapTo || velthraLeapTo(m.x, m.z, m.yaw, R) : null;
      strikeFx(m, skill);
      if (velthraSkillHits(skill, m.x, m.z, m.yaw, P.pos.x, P.pos.z, 0.4, R)) {
        // The leap throws a hunter out from where she lands; the lines down their length.
        const at = skill === 'leap' ? m.lungeTo : null;
        const back = lineSkill(skill) ? 3 : 0;
        const fx = at ? at.x : m.x - Math.sin(m.yaw) * back;
        const fz = at ? at.z : m.z - Math.cos(m.yaw) * back;
        if (P.hurt(s.dmg, fx, fz, s.knock)) choke(P, s);
      }
    }
  } else if (VELTHRA_SKILLS[st]) {
    const s = VELTHRA_SKILLS[st];
    // The impale and the leap carry her forward (never out of the ring: the target was worked out inside it).
    if (m.lungeTo && m.t < s.strike * (st === 'leap' ? 0.7 : 0.5)) {
      const k = st === 'leap' ? 5 : 12;
      mvx = (m.lungeTo.x - m.x) * k;
      mvz = (m.lungeTo.z - m.z) * k;
    }
    if (m.t > s.strike) {
      m.state = 'recover';
      m.t = 0;
      m.lungeTo = null;
      clearLeap(m);
      m.skillCd = rand(m.enraged ? VELTHRA_COOLDOWN.enraged : VELTHRA_COOLDOWN.calm);
    }
  } else if (st === 'recover') {
    if (m.t > 0.45 / rage) m.state = 'chase';
  } else {
    m.state = 'chase';
  }
  // Keep inside the hollow's ring: a step that would leave it is not taken (a step back toward it always is).
  const nd = Math.hypot(m.x + mvx * dt - R.x, m.z + mvz * dt - R.z);
  if (nd > R.r - 2 && nd > Math.hypot(m.x - R.x, m.z - R.z)) {
    mvx = 0;
    mvz = 0;
  }
  return [mvx, mvz];
}

export const think = velthraThink;

// ------------------------------------------------------------------------------------------------ poses

const approach = (o, key, v, k) => {
  o[key] += (v - o[key]) * k;
};

export function animate(m, dt, ctx) {
  const p = m.model.parts;
  const st = m.state;
  const t = ctx.t || 0;
  const bt = stateClock(m, dt);
  const g = m.game;
  const wind = VELTHRA_STATES.has(st) && st.endsWith('wind') ? st.slice(0, -4) : null;
  const hit = !wind && VELTHRA_SKILLS[st] ? st : null;
  const enraged = raging(m);
  const rage = enraged ? VELTHRA_RAGE : 1;
  const wk = wind ? clamp(bt / (VELTHRA_SKILLS[wind].wind / rage), 0, 1) : 0;
  const sk = hit ? clamp(bt / VELTHRA_SKILLS[hit].strike, 0, 1) : 0;
  const we = ease3(wk);
  const scale = m.baseScale || 1;
  const spd = (ctx.spd || 0) / scale;
  const walk = hit || wind ? 0 : clamp(spd / 0.5, 0, 1);
  m.step = (m.step || 0) + dt * (1.4 + clamp(spd, 0, 3) * 3.6);
  const k = Math.min(1, dt * 8);
  const kf = Math.min(1, dt * 24);
  if (!wind && !hit && m.leapSlot) clearLeap(m);

  // A mantis that has seen its prey: she sways side to side, slow, never quite still.
  const sway = Math.sin(t * 1.3) * 0.07;
  let chestX = Math.sin(t * 0.9) * 0.03;
  let chestY = sway * 0.6 + (ctx.lookSm || 0) * 0.25;
  let chestZ = -sway * 0.5;
  let headX = Math.sin(t * 1.1 + 1) * 0.05;
  let headY = (ctx.lookSm || 0) * 0.3 - sway * 0.8;
  let headZ = sway * 1.2;
  let rootY = Math.abs(Math.sin(m.step)) * 0.04 * walk + Math.sin(t * 1.3) * 0.02;
  let rootX = 0;
  let crouch = 0;
  let wing = 0; // 0 folded .. 1 flared
  let crown = enraged ? 1.22 : 1;
  // Arms: [coxa, femur, scythe] about x for each side, and a spread about z.
  const arm = [[0.05, 0, 0], [0.05, 0, 0]];
  const spread = [0, 0];
  let fast = k;

  if (wind === 'flurry') {
    chestX = -0.18 * we;
    for (const a of arm) a.splice(0, 3, -0.6 * we, -0.3 * we, -1.3 * we);
    crouch = 0.3 * we;
  } else if (hit === 'flurry') {
    // Both scythes chop in turn, three times (five enraged).
    const n = enraged ? 5 : 3;
    const ph = sk * n;
    chestX = 0.12;
    arm.forEach((a, i) => {
      const s = Math.max(0, Math.sin((ph + i * 0.5) * Math.PI));
      a.splice(0, 3, -0.6 + 1.1 * s, -0.3 + 0.2 * s, -1.4 + 1.0 * s);
    });
    chestY = Math.sin(ph * Math.PI) * 0.18;
    fast = kf;
    if (g && (m.cuts || 0) < n && ph >= m.cuts) {
      try {
        cut(m, m.cuts);
      } catch { /* node tests stub fx */ }
      m.cuts = (m.cuts || 0) + 1;
    }
  } else if (wind === 'impale') {
    // She rears back, the right scythe cocked.
    chestX = -0.4 * we;
    headX = 0.25 * we;
    arm[1].splice(0, 3, -1.0 * we, -0.6 * we, -1.6 * we);
    arm[0].splice(0, 3, -0.2 * we, 0, -0.3 * we);
    rootX = -0.04 * we;
  } else if (hit === 'impale') {
    const a = ease3(clamp(sk / 0.3, 0, 1));
    const back = ease3(clamp((sk - 0.65) / 0.35, 0, 1));
    chestX = -0.4 + 0.85 * a - 0.45 * back;
    headX = 0.25 - 0.1 * a;
    arm[1].splice(0, 3, -1.0 - 0.45 * a + 1.45 * back, -0.6 + 0.9 * a - 0.3 * back, -1.6 - 0.5 * a + 2.1 * back);
    rootX = 0.08 * a * (1 - back);
    fast = kf;
  } else if (wind === 'thorns') {
    // Both scythes raised high over her crown.
    chestX = -0.3 * we;
    for (const a of arm) a.splice(0, 3, -1.4 * we, -0.5 * we, -1.9 * we);
    wing = 0.25 * we;
  } else if (hit === 'thorns') {
    // ...and plunged into the ground ahead.
    const d = ease3(clamp(sk / 0.22, 0, 1));
    const up = ease3(clamp((sk - 0.7) / 0.3, 0, 1));
    chestX = -0.3 + 0.75 * d - 0.45 * up;
    for (const a of arm) a.splice(0, 3, -1.4 + 1.75 * d - 0.35 * up, -0.5 + 0.6 * d - 0.1 * up, -1.9 + 1.2 * d + 0.7 * up);
    rootY -= 0.25 * d * (1 - up);
    fast = kf;
  } else if (wind === 'pollen') {
    // Head thrown back, her crown swelling.
    chestX = -0.22 * we;
    headX = -0.45 * we;
    crown *= 1 + 0.3 * we;
    wing = 0.35 * we;
    for (const a of arm) a.splice(0, 3, -0.2 * we, 0, -0.2 * we);
  } else if (hit === 'pollen') {
    chestX = -0.22 + 0.45 * ease3(clamp(sk / 0.2, 0, 1));
    headX = -0.45 + 0.75 * ease3(clamp(sk / 0.2, 0, 1));
    crown *= 1.3 - 0.3 * sk;
    wing = 0.35 * (1 - sk);
    // The storm pours out of her crown for the whole strike.
    for (const { R } of monsterEvents(m, 'storm', 90, g)) {
      try {
        const s = VELTHRA_SKILLS.pollen;
        const fx = Math.sin(m.yaw);
        const fz = Math.cos(m.yaw);
        for (let i = 0; i < 3; i++) {
          const across = (R() - 0.5) * s.w * 0.55;
          const v = 6 + R() * 6;
          g.fx.emit(m.x + fx * 2, m.y + 6.6, m.z + fz * 2, fx * v + fz * across, -1.6 - R() * 1.5, fz * v - fx * across, POLLEN[(R() * 4) | 0], 0.12 + R() * 0.1, 0.9 + R() * 0.4, 0);
        }
      } catch { /* node tests stub fx */ }
    }
  } else if (wind === 'leap') {
    // A crouch, wings flaring wider and wider.
    crouch = 0.6 * we;
    wing = we;
    chestX = 0.15 * we;
    for (const a of arm) a.splice(0, 3, -0.3 * we, 0, -0.6 * we);
    rootY -= 0.4 * we;
    for (const { R } of monsterEvents(m, 'leapdrift', 30, g)) {
      if (R() >= we) continue;
      try {
        g.fx.emit(m.x + (R() - 0.5) * 8, m.y + 4 + R() * 3, m.z + (R() - 0.5) * 8, 0, -1, 0, POLLEN[(R() * 4) | 0], 0.1, 0.6, 0);
      } catch { /* node tests stub fx */ }
    }
  } else if (hit === 'leap') {
    // Up on one wing-beat, scythes spread, and down again.
    const air = Math.sin(clamp(sk / 0.7, 0, 1) * Math.PI);
    rootY += air * 1.9 - (sk > 0.7 ? 0.3 * (1 - (sk - 0.7) / 0.3) : 0);
    wing = 1 - clamp((sk - 0.55) / 0.3, 0, 1) * 0.8;
    chestX = -0.2 * air + (sk > 0.7 ? 0.25 : 0);
    for (const a of arm) a.splice(0, 3, -1.0 * air + (sk > 0.7 ? 0.3 : 0), -0.4 * air, -1.5 * air - (sk > 0.7 ? 0.6 : 0));
    crouch = sk > 0.7 ? 0.5 * (1 - (sk - 0.7) / 0.3) : 0;
    fast = kf;
    if (!m.landed && sk >= 0.7) {
      m.landed = true;
      clearLeap(m);
      if (g) landFx(m);
    }
  } else if (wind === 'bloom') {
    // Arms flung wide, wings open, every flower swelling.
    chestX = -0.32 * we;
    headX = -0.3 * we;
    for (const a of arm) a.splice(0, 3, -0.8 * we, -0.2 * we, -1.2 * we);
    spread[0] = 0.7 * we;
    spread[1] = 0.7 * we;
    wing = we;
    crown *= 1 + 0.4 * we;
    for (const { R } of monsterEvents(m, 'petalring', 40, g)) {
      try {
        const a = R() * TAU;
        g.fx.emit(m.x + Math.cos(a) * 9, m.y + 0.3, m.z + Math.sin(a) * 9, -Math.cos(a) * 3, 1.5, -Math.sin(a) * 3, PETALS[(R() * 4) | 0], 0.12, 0.7, 0);
      } catch { /* node tests stub fx */ }
    }
  } else if (hit === 'bloom') {
    const d = ease3(clamp(sk / 0.25, 0, 1));
    chestX = -0.32 + 0.5 * d;
    headX = -0.3 + 0.4 * d;
    for (const a of arm) a.splice(0, 3, -0.8 + 0.9 * d, -0.2, -1.2 + 0.8 * d);
    spread[0] = 0.7 * (1 - d);
    spread[1] = 0.7 * (1 - d);
    wing = 1 - d;
    crown *= 1.4 - 0.4 * sk;
    rootY -= 0.2 * d;
    fast = kf;
  } else if (st === 'recover') {
    chestX = 0.06;
    for (const a of arm) a.splice(0, 3, 0.1, 0, 0.1);
  }

  // The prothorax and the head: the sway, the strikes, a head that never stops tracking.
  approach(p.chest.rotation, 'x', chestX, fast);
  approach(p.chest.rotation, 'y', chestY, fast);
  approach(p.chest.rotation, 'z', chestZ, k);
  approach(p.head.rotation, 'x', headX, fast);
  approach(p.head.rotation, 'y', headY, k);
  approach(p.head.rotation, 'z', headZ, k);
  // The forelimbs.
  p.arms.forEach((A, i) => {
    approach(A.a.rotation, 'x', arm[i][0], fast);
    approach(A.b.rotation, 'x', arm[i][1], fast);
    approach(A.c.rotation, 'x', arm[i][2], fast);
    approach(A.a.rotation, 'z', A.side * spread[i], fast);
  });
  // The abdomen sways behind her; its tip drags its roots.
  p.tail.forEach((sg, i) => {
    approach(sg.rotation, 'y', Math.sin(t * 1.3 - i * 0.7) * 0.06 * (1 + i * 0.5), k);
    approach(sg.rotation, 'x', Math.sin(t * 0.8 - i * 0.6) * 0.025 + (hit === 'leap' ? 0.12 : 0), k);
  });
  // The wings lift and spread to flare, and buzz in the air.
  const buzz = hit === 'leap' ? Math.sin(t * 60) * 0.12 : wind === 'leap' ? Math.sin(t * 30) * 0.06 * wing : 0;
  p.wings.forEach((W) => {
    approach(W.g.rotation, 'z', W.side * (0.9 * wing + buzz), fast);
    approach(W.g.rotation, 'y', -W.side * 0.85 * wing, fast);
    approach(W.g.rotation, 'x', -0.35 * wing, fast);
  });
  // Four walking legs, diagonal pairs together; they bend when she crouches.
  p.legs.forEach((L) => {
    const pair = (L.row + (L.side > 0 ? 0 : 1)) % 2 === 0;
    const ph = m.step + (pair ? 0 : Math.PI);
    const lift = Math.max(0, Math.cos(ph));
    approach(L.u.rotation, 'x', -Math.sin(ph) * 0.28 * walk, k);
    approach(L.u.rotation, 'z', L.side * (lift * 0.2 * walk - crouch * 0.25), k);
    approach(L.l.rotation, 'z', L.side * crouch * 0.3, k);
  });
  p.body.rotation.z = Math.sin(m.step) * 0.02 * walk + sway * 0.25;

  // The crown: it swells in her attacks, and when she rages every flower bursts into blood-red bloom.
  const cs = p.crown.scale.x + (crown - p.crown.scale.x) * k;
  p.crown.scale.setScalar(cs);
  const cm = p.crownMat;
  const em = m.model.mat.emissive;
  if (enraged) {
    const pulse = 0.18 + Math.sin(t * 5) * 0.08;
    cm.color.setRGB(1, 0.42, 0.42);
    cm.emissive.setRGB(Math.max(em.r, pulse), em.g * 0.5, em.b * 0.5);
  } else {
    cm.color.setRGB(1, 1, 1);
    cm.emissive.copy(em);
  }
  p.wingMat.emissive.copy(em);
  if (wind) {
    const pulse = 0.05 + Math.sin(bt * 24) * 0.025 + wk * 0.06;
    m.model.mat.emissive.setRGB(pulse, pulse * 0.25, pulse * 0.12);
  }
  // Pollen drifts round her always; petals fall from her when she rages.
  for (const { R } of monsterEvents(m, 'pollen', 10, !!g)) {
    if (!enraged && R() >= 0.4) continue;
    try {
      const a = R() * TAU;
      const r = 1 + R() * 3;
      const petal = enraged && R() < 0.6;
      g.fx.emit(m.x + Math.cos(a) * r, m.y + 6 + R() * 3, m.z + Math.sin(a) * r, (R() - 0.5) * 0.6, petal ? -0.8 : 0.2, (R() - 0.5) * 0.6, petal ? BLOOD[(R() * 4) | 0] : POLLEN[(R() * 4) | 0], petal ? 0.13 : 0.08, 1.6, petal ? 0.4 : -0.05);
    } catch { /* node tests stub fx */ }
  }
  return { rootY, rootX };
}

export function dead(m, dt, c) {
  const { u, ease, side, bs, dissolve } = c;
  const o = m.obj;
  const p = m.model.parts;
  const root = m.model.root;
  clearLeap(m);
  // She folds: the legs buckle out, the prothorax topples forward, the scythes curl in like a dead mantis's,
  // the wings droop, and her crown sheds its petals.
  const k1 = ease(clamp(u / 1.2, 0, 1));
  const k2 = ease(clamp((u - 0.9) / 1.2, 0, 1));
  const tremor = Math.sin(u * 30) * 0.015 * (1 - k2) * Math.min(1, u * 3);
  o.position.set(m.x, m.y, m.z);
  o.rotation.set(0, m.yaw, side * 0.22 * k2 + tremor);
  root.position.y = -0.9 * k1;
  root.rotation.x = 0.08 * k2;
  p.legs.forEach((L) => {
    L.u.rotation.x *= Math.max(0, 1 - dt * 5);
    L.u.rotation.z = L.side * -0.6 * k1;
    L.l.rotation.z = L.side * 0.5 * k1;
  });
  p.chest.rotation.x = 0.85 * k2 - 0.25 * (1 - k1) * Math.sin(u * 4);
  p.chest.rotation.y *= Math.max(0, 1 - dt * 4);
  p.head.rotation.x = 0.4 * k2;
  p.head.rotation.z = -side * 0.4 * k2;
  p.arms.forEach((A) => {
    A.a.rotation.x = 0.35 * k1;
    A.b.rotation.x = 0.5 * k1;
    A.c.rotation.x = 0.4 * k1;
    A.a.rotation.z = 0;
  });
  p.wings.forEach((W) => {
    W.g.rotation.z = -W.side * 0.35 * k2;
    W.g.rotation.y = -W.side * 0.2 * k2;
    W.g.rotation.x = 0;
  });
  p.tail.forEach((sg, i) => {
    sg.rotation.x = 0.1 * k1 * (i + 1);
    sg.rotation.y = side * 0.1 * k2;
  });
  p.crown.scale.setScalar(1 - 0.3 * k2);
  const fl = c.fl || {};
  if (!fl.land && u > 1.6) {
    fl.land = true;
    try {
      const g = m.game;
      shock(g, m.x, m.y, m.z, 0x6a4a2a, 7);
      scatter(g, m.x, m.y + 3, m.z, [...PETALS, VEL.leaf, VEL.sap], 50, 5, 0.16, 1.6, 2, 3);
      g.shake(0.6);
      g.punch?.(0.4);
    } catch { /* node tests stub fx */ }
  }
  const k3 = dissolve(2.6, 1.0, FX.death, 8);
  o.scale.setScalar(bs * (1 - k3 * k3));
}
