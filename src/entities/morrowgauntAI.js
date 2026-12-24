import * as THREE from 'three';
import { clamp } from '../engine/voxel.js';
import { MORROW, MORROW_COOLDOWN, MORROW_LUNGE, MORROW_RAGE, MORROW_SKILLS, MORROW_STATES, morrowSkillHits, pickMorrowSkill, tollCentre } from '../data/morrowgaunt.js';
import { MORROW_DEN, inMorrowDen } from '../data/morrowgauntDen.js';
import { TAU, angDiff, ease3 } from './beastMove.js';
import { monsterDice, monsterEvents } from './monsterDice.js';
import { crater, gust, rupture, scatter, shock, upheaval } from './impactFx.js';
import { soilOf } from './strikeFx.js';

/**
 * Morrowgaunt, the Barrow Stag, in the burial chamber of the Antlered Barrow. It keeps to the chamber floor
 * (MORROW_DEN.ring) and fights with five attacks that hit everyone in their area at once (src/data/morrowgaunt.js):
 * a sweep of its antlers across the ground ahead (sweep), a rearing stamp that sends a ring of grave-fire across
 * the floor (stamp), a spectral charge that leaves ghost stags in its wake (charge), a toll of its grave lanterns
 * that tears grasping hands of green fire out of the ground ahead of it (toll), and a mournful bellow down a long
 * cone (bellow). Each is marked on the ground while it winds up. Below half health it is enraged: the fire in its
 * ribs flares, its antlers ignite, its windups shorten and it barely pauses between attacks.
 *
 * Solo, `morrowThink` runs it and hurts the hunter. On World 1 the server runs it and hurts every hunter in the
 * area; the client only shows the windups and the strikes (`morrowState`).
 */
const GREEN = MORROW.fire;
const PALE = MORROW.fireHi;
const MIST = MORROW.mist;
const PEAT = 0x3a3228;

export const FX = {
  spark: [MORROW.fireHi, MORROW.boneHi, 0xffffff],
  burst: [MORROW.hide, MORROW.bone, MORROW.fire],
  death: [MORROW.hide, MORROW.hideLo, MORROW.bone, MORROW.fire, MORROW.fireHi, MORROW.bronze],
  tele: GREEN,
  accel: 5,
  accelFn: (m) => (m.state === 'charge' || m.state === 'sweep' ? 40 : 5),
  knock: 0,
  stun: 0,
  plateY: 15,
  deathDur: 4.2,
  heavy: true,
  rage: 0.5,
  rageText: 'The Barrow Stag blazes!',
  slowmo: true,
  lift: 0,
};

export const busy = (m) => MORROW_STATES.has(m.state);
export const holdsWarn = (m) => MORROW_STATES.has(m.state) && m.state.endsWith('wind');

const rand = ([a, b]) => a + Math.random() * (b - a);

/** The ground it keeps to: the chamber's ring in the barrow, or a ring round its post anywhere else. */
function ringOf(m) {
  const home = m.home || { x: m.x, z: m.z };
  return inMorrowDen(home.x, home.z) ? MORROW_DEN.ring : { x: home.x, z: home.z, r: MORROW_DEN.ring.r };
}

/** The ground marking for an attack's windup: a circle round it, a band ahead of it, or a circle well ahead. */
function telegraph(m, skill, dur) {
  const s = MORROW_SKILLS[skill];
  if (!s) return;
  if (s.shape === 'circle') m.warn('circle', s.r, s.r, dur, true);
  else if (s.shape === 'ahead') {
    try {
      const c = tollCentre(m.x, m.z, m.yaw);
      const g = m.game;
      m.aheadSlot = g.fx.telegraph(c.x, g.world.heightAt(c.x, c.z), c.z, m.yaw, 'circle', s.r, s.r, GREEN, dur);
      m.aheadSlot.owner = m;
    } catch { /* node tests stub fx */ }
  } else m.warn('line', s.w, s.l, dur);
}

function clearAhead(m) {
  if (!m.aheadSlot) return;
  try {
    if (m.aheadSlot.owner === m) m.game.fx.cancelTelegraph(m.aheadSlot);
  } catch { /* node tests stub fx */ }
  m.aheadSlot = null;
}

/** A ghost stag: a pale green after-image of its body, left behind as it charges, fading as it drifts. */
function ghostStag(m) {
  const g = m.game;
  if (!g?.scene || !m.model?.root || !THREE.Object3D) return;
  m.ghosts ||= [];
  if (m.ghosts.length > 7) return;
  const mat = new THREE.MeshBasicMaterial({ color: 0x5affa8, transparent: true, opacity: 0.32, depthWrite: false, blending: THREE.AdditiveBlending });
  const copy = m.obj.clone(true);
  copy.traverse((o) => {
    if (o.isMesh) o.material = mat;
  });
  g.scene.add(copy);
  m.ghosts.push({ obj: copy, mat, t: 0, life: 0.9, vx: -Math.sin(m.yaw) * 1.5, vz: -Math.cos(m.yaw) * 1.5 });
}

/** Off this screen in the middle of a charge: the ghosts behind him go with him. */
export function gone(m) {
  for (const gh of m.ghosts || []) gh.obj.parent?.remove(gh.obj);
  m.ghosts = null;
}

function tickGhosts(m, dt) {
  if (!m.ghosts?.length) return;
  for (const gh of m.ghosts) {
    gh.t += dt;
    const k = gh.t / gh.life;
    gh.mat.opacity = 0.32 * (1 - k) * (1 - k);
    gh.obj.position.x += gh.vx * dt;
    gh.obj.position.z += gh.vz * dt;
    gh.obj.position.y += dt * 0.6;
  }
  const done = m.ghosts.filter((gh) => gh.t >= gh.life);
  for (const gh of done) {
    gh.obj.parent?.remove(gh.obj);
    gh.mat.dispose();
  }
  if (done.length) m.ghosts = m.ghosts.filter((gh) => gh.t < gh.life);
}

/** What the attack looks and sounds like as it lands. */
function strikeFx(m, skill) {
  const g = m.game;
  const s = MORROW_SKILLS[skill];
  if (!g || !s) return;
  const y = m.y + 0.2;
  const fx = Math.sin(m.yaw);
  const fz = Math.cos(m.yaw);
  const v = g.vfx;
  const soil = { ...soilOf(m.type), chips: [PEAT, MORROW.moss, MORROW.boneLo], dust: 0x6a6656 };
  try {
    if (skill === 'sweep') {
      // The antlers rake the ground: five furrows torn through the turf, one tine to each, with grave-fire down in them.
      gust(g, m.x, m.y, m.z, m.yaw, s.l * 1.25, soil, { wide: 1.1, flip: 1, secs: 0.2 });
      for (let k = -2; k <= 2; k++) {
        const a = m.yaw + k * 0.45;
        scatter(g, m.x + Math.sin(a) * s.l * 0.7, y + 0.3, m.z + Math.cos(a) * s.l * 0.7, [PEAT, MORROW.moss, MORROW.bone], 6, 4, 0.14, 0.5, 9, 2);
      }
      g.audio.tone(140, 0.32, 'sawtooth', 0.12, -60);
    } else if (skill === 'stamp') {
      // Both hooves come down: the ground cracks and a ring of grave-fire runs out to the edge of the marking.
      for (const side of [-1, 1]) crater(g, m.x + fx * 2.6 + fz * side * 1.2, m.y, m.z + fz * 2.6 - fx * side * 1.2, s.r * 0.26, soil);
      upheaval(g, m.x, m.y, m.z, s.r * 0.4, s.r * 0.96, soil, { n: 12, secs: 0.2 });
      v.ring(m.x, y + 0.1, m.z, { color: GREEN, r0: 0.8, r1: s.r * 1.05, life: 0.6, thick: 0.3, gain: 1.1 });
      for (let i = 0; i < v.n(14); i++) {
        const a = (i / 14) * TAU;
        const r = s.r * 0.9;
        v.prism(m.x + Math.cos(a) * r, y - 0.1, m.z + Math.sin(a) * r, { w: 0.55, h: 2.4 + (i % 3) * 0.6, segs: 4, color: GREEN, core: PALE, rise: 0.08, hold: 0.12, fall: 0.4, taper: 0.4, alpha: 0.75 });
      }
      v.scorch?.(m.x, m.z, s.r * 0.9, 0x0a1a10, 0.4, 5);
      scatter(g, m.x + fx * 2, y + 0.4, m.z + fz * 2, [PEAT, MORROW.boneLo, GREEN], 30, 7, 0.18, 0.9);
      g.audio.tone(50, 0.8, 'sawtooth', 0.2, -25);
    } else if (skill === 'charge') {
      for (let k = 0; k <= 7; k++) {
        const d = (k / 7) * s.l;
        const x = m.x + fx * d;
        const z = m.z + fz * d;
        // Grave-fire stands up in its hoofprints.
        v.prism(x + fz * (k % 2 ? 0.9 : -0.9), y - 0.2, z - fx * (k % 2 ? 0.9 : -0.9), { w: 0.6, h: 2.2 + (k % 3) * 0.5, segs: 4, color: GREEN, core: PALE, rise: 0.07, hold: 0.16, fall: 0.45, taper: 0.35, alpha: 0.75, delay: k * 0.065 });
      }
      for (const side of [-1, 1]) rupture(g, m.x + fz * side * 1.1, m.y, m.z - fx * side * 1.1, m.yaw, 0.5, s.l, soil, { w: 1.5, secs: 0.5 });
      v.plume(m.x, y + 1.2, m.z, { color: [MIST, 0x8aa89a], count: 14, spread: 2, out: 1.4, up: 0.8, size: 1.3, life: 1.3, grow: 2, alpha: 0.4, dir: { x: fx * 6, z: fz * 6 } });
      g.audio.tone(70, 0.7, 'sawtooth', 0.16, -15);
    } else if (skill === 'toll') {
      // Grasping hands of green fire tear up out of the ground in the marked circle; spirit bolts rain into it.
      const c = tollCentre(m.x, m.z, m.yaw);
      const gy = g.world.heightAt(c.x, c.z);
      v.ring(c.x, gy + 0.1, c.z, { color: GREEN, r0: s.r * 1.1, r1: 0.4, life: 0.55, thick: 0.3, gain: 1, ease: 'lin' });
      upheaval(g, c.x, gy, c.z, 0.6, s.r, soil, { n: 10, secs: 0.18 });
      v.plume(c.x, gy + 0.4, c.z, { color: [MIST, 0x7ab894, MORROW.fireDeep], count: 16, spread: s.r * 0.7, out: 0.8, up: 2.2, size: 1.3, life: 1.4, grow: 2, alpha: 0.45, lift: 1.2 });
      for (let i = 0; i < v.n(9); i++) {
        const a = (i / 9) * TAU + 0.3;
        const r = (i % 3 === 0 ? 0.6 : 0.55 + (i % 2) * 0.35) * s.r;
        const hx = c.x + Math.cos(a) * r;
        const hz = c.z + Math.sin(a) * r;
        // A hand: a forearm with four splayed fingers.
        v.prism(hx, gy - 0.2, hz, { w: 0.45, h: 2.6, segs: 4, color: MORROW.fireLo, core: PALE, rise: 0.1, hold: 0.2, fall: 0.35, taper: 0.7, alpha: 0.8 });
        for (let f = 0; f < 4; f++) {
          const fa = a + (f - 1.5) * 0.5;
          v.spark(hx, gy + 2.4, hz, Math.cos(fa) * 2.2, 4, Math.sin(fa) * 2.2, f % 2 ? GREEN : PALE, 0.14, 0.45, 9, 0.6);
        }
      }
      const R = monsterDice(m, 'bolts');
      for (let i = 0; i < v.n(12); i++) {
        const a = R() * TAU;
        const r = R() * s.r;
        v.spark(c.x + Math.cos(a) * r, gy + 8 + R() * 3, c.z + Math.sin(a) * r, 0, -18, 0, i % 2 ? GREEN : PALE, 0.18, 0.5, 20, 0.9);
      }
      scatter(g, c.x, gy + 0.4, c.z, [PEAT, GREEN, MORROW.boneLo], 22, 6, 0.16, 0.8);
      g.audio.tone(220, 0.6, 'triangle', 0.12, -120);
      g.audio.tone(330, 0.8, 'sine', 0.08, -160);
    } else if (skill === 'bellow') {
      // A mournful bellow: rings of pale mist roll down the line, and grave-dust is blown off the floor.
      for (let k = 1; k <= 6; k++) {
        const d = (k / 6) * s.l;
        v.ring(m.x + fx * d, m.y + 2.2, m.z + fz * d, { axis: { x: fx, y: 0, z: fz }, color: k % 2 ? MIST : GREEN, r0: 0.6 + k * 0.4, r1: 1.4 + k * 0.75, life: 0.45, thick: 0.22, gain: 0.45, delay: k * 0.05 });
        // Its breath: cold mist rolling down the line, tearing the moss off the floor as it goes.
        v.plume(m.x + fx * d, y + 1.3, m.z + fz * d, { color: [MIST, 0x9ac8b0, 0xd8e8e0], count: 6, spread: 0.7 + k * 0.4, out: 0.8, up: 0.5, size: 1 + k * 0.16, life: 1.1, grow: 2, alpha: 0.5, lift: 0.5, drag: 1.3, stagger: 0.08, dir: { x: fx * 11, z: fz * 11 } });
        v.debris(m.x + fx * d, y + 0.2, m.z + fz * d, { color: soil.chips, count: 4, speed: 3, size: [0.06, 0.16], up: 3, spread: k * 0.35, life: 1.4, dir: { x: fx * 2, z: fz * 2 } });
      }
      g.audio.tone(90, 1.1, 'sawtooth', 0.14, -30);
      g.audio.tone(60, 1.2, 'triangle', 0.1, -10);
    }
    const P = g.player?.pos;
    if (P && Math.hypot(P.x - m.x, P.z - m.z) < 32) g.shake(skill === 'stamp' ? 0.75 : skill === 'charge' ? 0.5 : skill === 'bellow' ? 0.4 : 0.3);
  } catch { /* node tests stub fx */ }
}

/** Which way an attack throws a hunter: down the line for the bands, outward from the middle for the circles. */
const lineSkill = (skill) => MORROW_SKILLS[skill]?.shape === 'line';

function knockFrom(m, skill) {
  if (MORROW_SKILLS[skill]?.shape === 'ahead') return tollCentre(m.x, m.z, m.yaw);
  return { x: m.x, z: m.z };
}

/** The local hunter is pushed back by an attack the World 1 server landed (the server deals the damage). */
function shove(m, skill) {
  const P = m.game?.player;
  const s = MORROW_SKILLS[skill];
  if (!P || P.dead || !s || !P.knock) return;
  if (!morrowSkillHits(skill, m.x, m.z, m.yaw, P.pos.x, P.pos.z)) return;
  const o = knockFrom(m, skill);
  const dx = P.pos.x - o.x;
  const dz = P.pos.z - o.z;
  const d = Math.hypot(dx, dz) || 1;
  const k = s.knock * 0.6;
  if (lineSkill(skill)) P.knock.set(Math.sin(m.yaw) * k, 0, Math.cos(m.yaw) * k);
  else P.knock.set((dx / d) * k, 0, (dz / d) * k);
}

/**
 * A World 1 state change from the server: mark the windup on the ground, or show the strike landing and push
 * the hunter back if they were in it.
 */
export function morrowState(m, state) {
  const skill = state.endsWith('wind') ? state.slice(0, -4) : null;
  if (skill && MORROW_SKILLS[skill]) {
    m.atk = skill;
    const rage = m.hp < m.maxHp / 2 ? MORROW_RAGE : 1;
    telegraph(m, skill, MORROW_SKILLS[skill].wind / rage);
  } else if (MORROW_SKILLS[state]) {
    m.atk = state;
    m.clearWarn();
    clearAhead(m);
    m.kick = 1;
    strikeFx(m, state);
    shove(m, state);
  }
}

/** The solo brain. Returns the move this frame, like the other brains. */
export function morrowThink(m, dt, { g, P, dist, sees, toP }) {
  let mvx = 0;
  let mvz = 0;
  const rage = m.enraged ? MORROW_RAGE : 1;
  const R = ringOf(m);
  const home = m.home || R;
  m.skillCd = (m.skillCd ?? 1.5) - dt;

  const toward = (tx, tz, speed, stop) => {
    const ddx = tx - m.x;
    const ddz = tz - m.z;
    const d = Math.hypot(ddx, ddz);
    if (d <= stop) return;
    m.yaw += angDiff(m.yaw, Math.atan2(ddx, ddz)) * Math.min(1, dt * 2.4);
    // It walks where it faces, and only once it has turned most of the way.
    const k = clamp(1 - Math.abs(angDiff(m.yaw, Math.atan2(ddx, ddz))) / 1.3, 0, 1);
    mvx = Math.sin(m.yaw) * speed * k;
    mvz = Math.cos(m.yaw) * speed * k;
  };
  // It never leaves the chamber floor: a hunter outside it is only watched (or caught by a charge or a toll).
  const huntIn = Math.hypot(P.pos.x - R.x, P.pos.z - R.z) < R.r + 4;
  const st = m.state;
  if (st === 'idle' || st === 'wander') {
    if (sees) {
      m.state = 'chase';
      g.audio.tone(55, 1.2, 'sawtooth', 0.16, -20);
      g.audio.tone(82, 1.0, 'triangle', 0.1, -15);
      g.shake(0.35);
    } else {
      m.wanderT = (m.wanderT ?? 0) - dt;
      if (m.wanderT <= 0 || !m.target) {
        m.wanderT = 5 + Math.random() * 4;
        const a = Math.random() * TAU;
        m.target = { x: home.x + Math.cos(a) * 3.5, z: home.z + Math.sin(a) * 3.5 };
      }
      toward(m.target.x, m.target.z, m.def.speed * 0.4, 0.9);
    }
  } else if (st === 'chase') {
    if (!sees && dist > m.def.aggro * 1.4) m.state = 'idle';
    m.yaw += angDiff(m.yaw, toP) * Math.min(1, dt * 2.6);
    const facing = Math.abs(angDiff(m.yaw, toP)) < 0.55;
    const skill = m.skillCd <= 0 && facing ? pickMorrowSkill(dist, Math.random(), m.lastSkill) : null;
    if (skill) {
      m.state = `${skill}wind`;
      m.atk = skill;
      m.lastSkill = skill;
      m.t = 0;
      m.yaw = toP;
      telegraph(m, skill, MORROW_SKILLS[skill].wind / rage);
      g.audio.tone(skill === 'stamp' ? 60 : skill === 'toll' ? 180 : skill === 'bellow' ? 75 : 120, 0.5, skill === 'toll' ? 'triangle' : 'sawtooth', 0.1, -40);
    } else if (huntIn) {
      toward(P.pos.x, P.pos.z, m.def.speed * (m.enraged ? 1.3 : 1), 5);
    } else {
      toward(home.x, home.z, m.def.speed * 0.6, 1);
    }
  } else if (st.endsWith('wind') && MORROW_SKILLS[st.slice(0, -4)]) {
    const skill = st.slice(0, -4);
    const s = MORROW_SKILLS[skill];
    if (m.t > s.wind / rage) {
      m.state = skill;
      m.t = 0;
      m.kick = 1;
      m.clearWarn();
      clearAhead(m);
      strikeFx(m, skill);
      if (morrowSkillHits(skill, m.x, m.z, m.yaw, P.pos.x, P.pos.z)) {
        const o = knockFrom(m, skill);
        const back = lineSkill(skill) ? 3 : 0;
        P.hurt(s.dmg, o.x - Math.sin(m.yaw) * back, o.z - Math.cos(m.yaw) * back, s.knock);
      }
    }
  } else if (MORROW_SKILLS[st]) {
    const s = MORROW_SKILLS[st];
    // The charge carries it down its line; the sweep is a short step into the swing. The ring check below stops both.
    const run = MORROW_LUNGE[st] || 0;
    if (run && m.t < s.strike) {
      const v = (run / s.strike) * (st === 'charge' ? 1.5 * (1 - 0.66 * clamp(m.t / s.strike, 0, 1)) : 1);
      mvx = Math.sin(m.yaw) * v;
      mvz = Math.cos(m.yaw) * v;
    }
    if (m.t > s.strike) {
      m.state = 'recover';
      m.t = 0;
      m.skillCd = rand(m.enraged ? MORROW_COOLDOWN.enraged : MORROW_COOLDOWN.calm);
    }
  } else if (st === 'recover') {
    if (m.t > 0.55 / rage) m.state = 'chase';
  } else {
    m.state = 'chase';
  }
  // Keep inside the chamber's ring: a step that would leave it is not taken (a step back toward it always is).
  const nd = Math.hypot(m.x + mvx * dt - R.x, m.z + mvz * dt - R.z);
  if (nd > R.r - 2 && nd > Math.hypot(m.x - R.x, m.z - R.z)) {
    mvx = 0;
    mvz = 0;
  }
  return [mvx, mvz];
}

export const think = morrowThink;

// ------------------------------------------------------------------------------------------------ poses

const approach = (o, key, v, k) => {
  o[key] += (v - o[key]) * k;
};
/** How far behind the root its hind hooves stand (model units): it rears about them, not about its middle. */
const HIND_Z = 1.25;

/**
 * The eerie gait: each hoof hangs in the air at the top of its step before it comes down, so the stag seems to
 * place every foot. `ph` is the leg's phase; returns [swing -1..1, lift 0..1].
 */
function stalk(ph) {
  const u = ((ph / TAU) % 1 + 1) % 1;
  if (u < 0.62) return [1 - (u / 0.62) * 2, 0];
  const v = (u - 0.62) / 0.38;
  // Lift fast, hang, then reach forward and drop.
  const hang = v < 0.25 ? v / 0.25 : v < 0.65 ? 1 : 1 - (v - 0.65) / 0.35;
  const swing = -1 + 2 * ease3(clamp((v - 0.15) / 0.75, 0, 1));
  return [swing, hang];
}

export function animate(m, dt, ctx) {
  const p = m.model.parts;
  const st = m.state;
  const t = ctx.t || 0;
  const wind = MORROW_STATES.has(st) && st.endsWith('wind') ? st.slice(0, -4) : null;
  const hit = !wind && MORROW_SKILLS[st] ? st : null;
  const enraged = m.hp < m.maxHp / 2;
  const rage = enraged ? MORROW_RAGE : 1;
  const wk = wind ? clamp(m.t / (MORROW_SKILLS[wind].wind / rage), 0, 1) : 0;
  const sk = hit ? clamp(m.t / MORROW_SKILLS[hit].strike, 0, 1) : 0;
  const we = ease3(wk);
  const scale = m.baseScale || 1;
  const spd = (ctx.spd || 0) / scale;
  const charging = hit === 'charge';
  const gallop = charging || (enraged && spd > 1.2);
  const walk = charging ? 1.4 : clamp(spd / 0.5, 0, 1);
  m.step = (m.step || 0) + dt * (charging ? 13 : gallop ? 8 + spd * 1.5 : 1 + clamp(spd, 0, 3) * 2.6);
  const k = Math.min(1, dt * 8);
  const kf = Math.min(1, dt * 20);
  tickGhosts(m, dt);

  // Pose targets, in radians and model units.
  let neckX = Math.sin(t * 0.7) * 0.03 + walk * 0.05 * Math.sin(m.step * 2);
  let headX = Math.sin(t * 0.55 + 1) * 0.04;
  let headY = (ctx.lookSm || 0) * 0.3 + Math.sin(t * 0.37) * 0.06;
  let headZ = Math.sin(t * 0.45) * 0.03;
  let jaw = 0.04 + Math.max(0, Math.sin(t * 0.8)) * 0.04;
  let bodyX = 0;
  let rootX = 0;
  let rootY = Math.sin(t * 1.1) * 0.02;
  let rear = 0;
  let crouch = 0;
  let paw = 0;
  let shake = 0;
  let fast = k;
  let swingAmp = 1;

  if (wind === 'sweep') {
    // It drops its crown low and draws it back across to one side.
    neckX = 0.42 * we;
    headX = 0.25 * we;
    headY = -0.95 * we;
    headZ = 0.25 * we;
    crouch = 0.25 * we;
  } else if (hit === 'sweep') {
    const a = ease3(clamp(sk / 0.45, 0, 1));
    const back = ease3(clamp((sk - 0.7) / 0.3, 0, 1));
    neckX = 0.42 - 0.1 * a - 0.2 * back;
    headX = 0.25;
    headY = -0.95 + 1.9 * a - 0.95 * back;
    headZ = 0.25 - 0.5 * a + 0.25 * back;
    crouch = 0.25 * (1 - back);
    fast = kf;
    swingAmp = 2.4;
  } else if (wind === 'stamp') {
    rear = we;
    neckX = -0.35 * we;
    headX = -0.25 * we;
    jaw = 0.1 + 0.25 * we;
  } else if (hit === 'stamp') {
    // It drops fast, hits at a third of the strike and shudders.
    const d = clamp(sk / 0.3, 0, 1);
    rear = 1 - d * d;
    const settle = sk > 0.3 ? Math.exp(-(sk - 0.3) * 8) * Math.sin((sk - 0.3) * 30) : 0;
    rootX = 0.06 * (d >= 1 ? 1 : 0) * Math.exp(-(sk - 0.3) * 5) + settle * 0.03;
    rootY = -0.12 * (d >= 1 ? Math.exp(-(sk - 0.3) * 6) : 0);
    neckX = -0.35 + 0.75 * d;
    headX = -0.25 + 0.4 * d;
    jaw = 0.3 * (1 - d) + 0.1;
    fast = kf;
    swingAmp = 2.6;
  } else if (wind === 'charge') {
    // Antlers lowered like a lance, a forehoof scraping the earth.
    neckX = 0.55 * we;
    headX = 0.45 * we;
    crouch = 0.35 * we;
    paw = we;
  } else if (hit === 'charge') {
    neckX = 0.5;
    headX = 0.4;
    rootX = 0.06 + Math.sin(m.step * 2) * 0.03;
    rootY = Math.abs(Math.sin(m.step)) * 0.16;
    fast = kf;
    swingAmp = 2;
    if (monsterEvents(m, 'ghost', 16).length) ghostStag(m);
  } else if (wind === 'toll') {
    // Head thrown up, the crown shaken so every lantern on it swings and flares.
    neckX = -0.45 * we;
    headX = -0.3 * we;
    shake = we;
    jaw = 0.12;
  } else if (hit === 'toll') {
    const d = ease3(clamp(sk / 0.25, 0, 1));
    neckX = -0.45 + 0.85 * d;
    headX = -0.3 + 0.55 * d;
    shake = 1 - d;
    fast = kf;
    swingAmp = 3;
  } else if (wind === 'bellow') {
    // It draws back, the chest swelling, the jaw slowly falling open.
    neckX = -0.55 * we;
    headX = -0.5 * we;
    bodyX = -0.12 * we;
    rear = 0.16 * we;
    jaw = 0.1 + 0.45 * we;
    crouch = 0.12 * we;
  } else if (hit === 'bellow') {
    // The whole neck is thrown forward behind it, and shakes with the sound until the breath runs out.
    const thrust = ease3(clamp(sk / 0.16, 0, 1)) * (1 - ease3(clamp((sk - 0.8) / 0.2, 0, 1)));
    neckX = -0.55 + 1.2 * thrust + 0.4 * clamp((sk - 0.8) / 0.2, 0, 1);
    headX = -0.5 + 0.35 * thrust + Math.sin(sk * 58) * 0.05 * thrust;
    headZ = Math.sin(sk * 47) * 0.05 * thrust;
    jaw = 0.3 + 0.65 * thrust;
    bodyX = 0.1 * thrust;
    crouch = 0.3 * thrust;
    swingAmp = 2.2;
    fast = kf;
    for (const { R } of monsterEvents(m, 'crownmist', 30)) {
      try {
        const g = m.game;
        const hx = m.x + Math.sin(m.yaw) * 5.6 * scale / 2;
        const hz = m.z + Math.cos(m.yaw) * 5.6 * scale / 2;
        scatter(g, hx, m.y + 7, hz, [MIST, GREEN, 0xffffff], 3, 6, 0.2, 0.7, -0.5, 0.2);
      } catch { /* node tests stub fx */ }
    }
  } else if (st === 'recover') {
    neckX = 0.2;
    headX = 0.1;
    jaw = 0.12;
  }

  const rearA = -0.5 * rear;
  if (rear > 0) {
    rootX += rearA;
    rootY += HIND_Z * Math.sin(-rearA) * 0.55 + 0.1 * rear;
  }

  // Neck, head and jaw.
  approach(p.neck.rotation, 'x', neckX, fast);
  approach(p.head.rotation, 'x', headX, fast);
  approach(p.head.rotation, 'y', headY, fast);
  approach(p.head.rotation, 'z', headZ + shake * Math.sin(m.t * 38) * 0.16, shake ? kf : fast);
  approach(p.jaw.rotation, 'x', jaw, fast);
  approach(p.body.rotation, 'x', bodyX, k);
  p.body.rotation.z = Math.sin(m.step) * 0.02 * Math.min(1, walk);
  approach(p.body.position, 'y', p.bodyY - crouch * 0.12, fast);
  p.tail.rotation.y = Math.sin(t * 1.3) * 0.2;
  p.tail.rotation.x = hit || wind ? -0.4 : Math.sin(t * 0.8) * 0.1;

  // The lanterns swing on their chains, lagging the head; the shrouds stream behind.
  const hv = (p.head.rotation.y - (m.prevHeadY ?? p.head.rotation.y)) / Math.max(dt, 1e-3);
  m.prevHeadY = p.head.rotation.y;
  m.lanternSwing = (m.lanternSwing || 0) * Math.exp(-dt * 1.2) + clamp(hv, -6, 6) * dt * 0.6 + shake * Math.sin(m.t * 30) * dt * 3;
  p.lanterns.forEach((L, i) => {
    const ph = i * 1.7;
    approach(L.rotation, 'z', Math.sin(t * 1.6 + ph) * 0.12 * swingAmp + m.lanternSwing * (i % 2 ? 1 : -1) * 0.4 - p.head.rotation.z, kf);
    approach(L.rotation, 'x', Math.cos(t * 1.3 + ph) * 0.1 * swingAmp - p.head.rotation.x - p.neck.rotation.x + (charging ? 0.5 : 0), kf);
  });
  p.shrouds.forEach((S, i) => {
    const flow = (charging ? 0.9 : 0.15) + walk * 0.2;
    approach(S.rotation, 'x', -flow - p.head.rotation.x * 0.8 - p.neck.rotation.x * 0.8 + Math.sin(t * 2.3 + i * 1.9) * 0.08 * (1 + walk), k);
    approach(S.rotation, 'z', Math.sin(t * 1.7 + i) * 0.1 + Math.sin(t * 5.1 + i * 2.3) * 0.04 * flow * 3, k);
  });

  // Legs: the stalking walk, a bounding gallop when it charges, rearing, and pawing before a charge.
  p.legs.forEach((L) => {
    // Lateral sequence: left hind, left fore, right hind, right fore.
    const order = L.front ? (L.side > 0 ? 0.25 : 0.75) : L.side > 0 ? 0 : 0.5;
    let ux = 0;
    let lx = 0;
    if (gallop) {
      const off = L.front ? (L.side > 0 ? 0.15 : 0) : L.side > 0 ? 0.55 : 0.45;
      const ph = m.step + off * TAU;
      const sw = Math.sin(ph);
      const lift = Math.max(0, Math.cos(ph));
      ux = (L.front ? -0.55 : 0.5) * sw * walk;
      lx = (L.front ? 0.9 : -0.7) * lift * walk;
    } else {
      const [swing, lift] = stalk(m.step + order * TAU);
      ux = -swing * 0.3 * walk - lift * (L.front ? 0.35 : -0.15) * walk;
      lx = lift * (L.front ? 0.85 : -0.75) * walk;
    }
    ux += crouch * (L.front ? -0.35 : 0.45);
    lx += crouch * (L.front ? 0.5 : -0.4);
    if (rear > 0) {
      if (L.front) {
        // Forehooves lifted and folded, striking at the air.
        ux = ux * (1 - rear) + (-0.85 + Math.sin(t * 8 + L.side) * 0.12) * rear;
        lx = lx * (1 - rear) + 1.3 * rear;
      } else {
        ux = ux * (1 - rear) - rearA * 0.95 * rear;
        lx = lx * (1 - rear) - 0.25 * rear;
      }
    }
    if (paw > 0 && L.front && L.side > 0) {
      const s = Math.sin(m.t * 11);
      ux += (-0.35 + s * 0.3) * paw;
      lx += (0.55 + s * 0.35) * paw;
    }
    approach(L.u.rotation, 'x', ux, fast);
    approach(L.l.rotation, 'x', lx, fast);
  });

  try {
    const g = m.game;
    // Mist pours off it, all the time; heavier when it moves.
    for (const { R } of monsterEvents(m, 'mist', 16)) {
      if (R() >= (6 + walk * 10) / 16) continue;
      const a = R() * TAU;
      const r = 1.4 + R() * 1.8;
      scatter(g, m.x + Math.cos(a) * r, m.y + 0.4 + R() * 2, m.z + Math.sin(a) * r, [MIST, 0xb8d8cc, 0x7aa898], 1, 0.4, 0.42, 1.8, -0.3, 0.25);
    }
    // Hoofbeats throw up peat when it charges.
    for (const { R } of monsterEvents(m, 'peat', 30, charging)) g.fx.dust(m.x - Math.sin(m.yaw) * 2 + (R() - 0.5) * 4, m.y, m.z - Math.cos(m.yaw) * 2 + (R() - 0.5) * 4, 2, 1.6, PEAT);
    // Spirit fire rises off the ribs, and off the burning crown once it is enraged.
    for (const { R } of monsterEvents(m, 'ribfire', 18)) {
      if (!enraged && R() >= 5 / 18) continue;
      const s = R() < 0.5 ? 1 : -1;
      const fx = Math.sin(m.yaw);
      const fz = Math.cos(m.yaw);
      const side = 1.2 * scale;
      scatter(g, m.x + fz * side * s + fx * 0.6, m.y + 5.6, m.z - fx * side * s + fz * 0.6, [GREEN, PALE, MORROW.fireLo], 1, 0.6, 0.15, 0.7, -2, 0.6);
    }
    for (const { R } of monsterEvents(m, 'crownfire', 14, enraged)) {
      const s = R() < 0.5 ? 1 : -1;
      const fx = Math.sin(m.yaw);
      const fz = Math.cos(m.yaw);
      const out = (1.2 + R() * 3) * scale * 0.6;
      scatter(g, m.x + fz * out * s + fx * 2.2, m.y + 11 + R() * 3, m.z - fx * out * s + fz * 2.2, [GREEN, PALE, 0xffffff], 1, 0.8, 0.18, 0.6, -3, 0.8);
    }
  } catch { /* node tests stub fx */ }

  // Enraged: the antlers burn. The fire in its seams flares as it winds up.
  if (p.blaze) p.blaze.visible = enraged && !m.dead;
  if (wind) {
    // Kept faint: on the peat-black hide any more reads as a green beast rather than a black one.
    const pulse = 0.012 + Math.sin(m.t * 22) * 0.008 + wk * 0.02;
    m.model.mat.emissive.setRGB(pulse * 0.3, pulse, pulse * 0.6);
  } else if (enraged) {
    const pulse = 0.008 + Math.sin(t * 6) * 0.004;
    m.model.mat.emissive.setRGB(pulse * 0.3, pulse, pulse * 0.6);
  }
  return { rootY, rootX };
}

export function dead(m, dt, c) {
  const { u, ease, side, bs, dissolve } = c;
  const o = m.obj;
  const p = m.model.parts;
  const root = m.model.root;
  tickGhosts(m, dt);
  if (p.blaze) p.blaze.visible = u < 1.2;
  // It staggers, the forelegs fold, it goes down on its knees, then over onto its flank, and the crown comes to
  // rest on the floor. The fire pours out of its ribs as it dissolves.
  const k1 = ease(clamp(u / 1.2, 0, 1));
  const k2 = ease(clamp((u - 0.9) / 1.3, 0, 1));
  const k3 = ease(clamp((u - 1.9) / 1.0, 0, 1));
  const tremor = Math.sin(u * 30) * 0.01 * (1 - k3) * Math.min(1, u * 3);
  o.position.set(m.x, m.y, m.z);
  o.rotation.set(0, m.yaw, side * 0.75 * k3 + tremor);
  root.rotation.set(0.18 * k1 - 0.14 * k2, 0, 0);
  root.position.y = -(0.9 * k1 + 0.7 * k2) + 0.35 * k3;
  p.legs.forEach((L) => {
    const kk = L.front ? k1 : k2;
    L.u.rotation.x = (L.front ? -0.4 : 0.9) * kk;
    L.l.rotation.x = (L.front ? 1.9 : -1.6) * kk;
  });
  p.neck.rotation.x = 0.3 * k1 - 0.1 * k3;
  p.head.rotation.x = 0.25 * k1 + 0.2 * k3;
  p.head.rotation.y = -side * 0.4 * k3;
  p.jaw.rotation.x = 0.35 * k2;
  p.lanterns.forEach((L, i) => {
    L.rotation.z = Math.sin(u * 3 + i) * 0.5 * (1 - k3) + side * 0.6 * k3;
  });
  const fl = c.fl || {};
  if (!fl.kneel && u > 1.1) {
    fl.kneel = true;
    try {
      m.game.fx.shockwave(m.x, m.y, m.z, PEAT, 5);
      m.game.shake(0.5);
    } catch { /* node tests stub fx */ }
  }
  if (!fl.land && u > 2.6) {
    fl.land = true;
    try {
      const g = m.game;
      shock(g, m.x, m.y, m.z, PEAT, 8);
      scatter(g, m.x, m.y + 1.2, m.z, [PEAT, MORROW.bone, GREEN, PALE], 36, 8, 0.2, 1.1, 6, 3);
      g.vfx?.ring?.(m.x, m.y + 0.15, m.z, { color: GREEN, r0: 1, r1: 11, life: 0.8, thick: 0.3, gain: 1 });
      g.shake(0.8);
      g.punch?.(0.4);
    } catch { /* node tests stub fx */ }
  }
  for (const { R } of monsterEvents(m, 'soul', 30, u > 1.5)) {
    try {
      m.game.fx.burst(m.x + (R() - 0.5) * 3, m.y + 2 + R() * 3, m.z + (R() - 0.5) * 3, [GREEN, PALE, MIST], 2, 1.4, 0.2, 1, -3, 1);
    } catch { /* node tests stub fx */ }
  }
  const k4 = dissolve(3.1, 1.1, FX.death, 9);
  o.scale.setScalar(bs * (1 - k4 * k4));
}
