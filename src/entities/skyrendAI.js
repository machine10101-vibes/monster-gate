import * as THREE from 'three';
import { clamp } from '../engine/voxel.js';
import { SKY, SKYREND_COOLDOWN, SKYREND_RAGE, SKYREND_SKILLS, SKYREND_STATES, pickSkyrendSkill, skyrendLeapTo, skyrendMarks, skyrendSkillHits } from '../data/skyrend.js';
import { SKYREND_DEN, inSkyrendDen } from '../data/skyrendDen.js';
import { TAU, angDiff, ease3, stateClock } from './beastMove.js';
import { monsterDice, monsterEvents } from './monsterDice.js';
import { sparkDice } from '../engine/sparkDice.js';
import { crater, gust, later, rupture, scatter, shock, upheaval } from './impactFx.js';
import { soilOf } from './strikeFx.js';

/**
 * Skyrend, the Tempest Gryphon, on the cliff top of the Thunderhold Aerie. It keeps to the nest arena
 * (SKYREND_DEN.ring), pacing like a great cat with its wings folded, and strikes with attacks that hit everyone in
 * their area at once (src/data/skyrend.js): a combo of talon rakes ending in a lash of its tail (rake), a dive
 * onto a spot ahead (pounce), a buffet of both wings that hurls hunters away (gale), lightning called down on a
 * scatter of marked circles (storm) and a thunderclap of its wings all round it (clap). Below half health the storm
 * wraps it: windups are shorter, the rake cuts five times, stray lightning falls round the hunter, and it can rear
 * and bring the sky down on two rings of marks round itself (tempest).
 *
 * Solo, `skyrendThink` runs it and hurts the hunter. On World 1 the server runs it and hurts every hunter in the
 * area; the client only shows the windups and the strikes (`skyrendState`), and the stray lightning is only light.
 */
const STORM = 0x6ab8ff;
const SPARKS = [SKY.boltHi, SKY.bolt, 0xffffff, SKY.boltLo];
const FEATHERS = [SKY.white, SKY.slate, SKY.slateHi, SKY.whiteLo];
const CLOUD = [SKY.cloud, SKY.cloudMid, SKY.cloudHi, SKY.slateLo];
const DUST = [0xd8d4c6, 0xb8b2a2, SKY.whiteLo];

export const FX = {
  spark: [SKY.boltHi, SKY.bolt, 0xffffff],
  burst: [SKY.slate, SKY.white, SKY.cloudHi],
  death: [SKY.slate, SKY.white, SKY.cloud, SKY.fur, SKY.bolt],
  tele: STORM,
  accel: 6,
  accelFn: (m) => (m.state === 'pounce' ? 40 : 6),
  knock: 0,
  stun: 0,
  plateY: 10,
  deathDur: 3.6,
  heavy: true,
  rage: 0.5,
  rageText: 'The Tempest Gryphon calls down the storm!',
  slowmo: true,
  lift: 0,
};

/** Enraged, stray lightning falls round the hunter every so often: how long it is marked, how wide, how hard. */
export const STRAY = { every: [1.6, 2.6], warn: 0.8, r: 1.8, dmg: 7, knock: 6 };

export const busy = (m) => SKYREND_STATES.has(m.state);
export const holdsWarn = (m) => SKYREND_STATES.has(m.state) && m.state.endsWith('wind');

const rand = ([a, b]) => a + Math.random() * (b - a);
const raging = (m) => m.enraged || m.hp < m.maxHp / 2;

/** The ground it keeps to: the arena's ring in the aerie, or a ring round its post anywhere else. */
function ringOf(m) {
  const home = m.home || { x: m.x, z: m.z };
  return inSkyrendDen(home.x, home.z) ? SKYREND_DEN.ring : { x: home.x, z: home.z, r: SKYREND_DEN.ring.r };
}

/* ------------------------------------------------------------------ lightning marks on the ground */

/**
 * The circles where its lightning will fall: a pool of ground markings of its own (the shared telegraphs have too
 * few slots for a whole storm). Each is a bright rim with a disc that fills as the strike comes.
 */
function markPool(g) {
  if (g._skyMarks) return g._skyMarks;
  const group = new THREE.Group();
  group.name = 'skyrend-marks';
  const rimGeo = new THREE.RingGeometry(0.9, 1, 40);
  const discGeo = new THREE.CircleGeometry(1, 40);
  const list = Array.from({ length: 16 }, () => {
    const rim = new THREE.Mesh(rimGeo, new THREE.MeshBasicMaterial({ color: STORM, transparent: true, opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
    const disc = new THREE.Mesh(discGeo, new THREE.MeshBasicMaterial({ color: STORM, transparent: true, opacity: 0.3, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
    for (const o of [rim, disc]) {
      o.rotation.x = -Math.PI / 2;
      o.visible = false;
      o.renderOrder = 7;
      group.add(o);
    }
    return { rim, disc };
  });
  g.scene.add(group);
  g._skyMarks = { group, list, owner: null };
  return g._skyMarks;
}

/** Marks the spots `skill` will strike, for `dur` seconds. */
function showMarks(m, skill, dur) {
  const g = m.game;
  const s = SKYREND_SKILLS[skill];
  try {
    const pool = markPool(g);
    const pts = skyrendMarks(skill, m.x, m.z, m.yaw);
    pool.owner = m;
    pool.list.forEach((e, i) => {
      const p = pts[i];
      e.rim.visible = !!p;
      e.disc.visible = !!p;
      if (!p) return;
      const y = g.world.heightAt(p.x, p.z) + 0.12 + i * 0.002;
      e.rim.position.set(p.x, y, p.z);
      e.disc.position.set(p.x, y - 0.01, p.z);
      e.rim.scale.setScalar(s.r);
      e.disc.scale.setScalar(0.01);
    });
    m.marks = { pts, t: 0, dur, r: s.r };
  } catch { /* node tests stub fx */ }
}

function updateMarks(m, dt) {
  const q = m.marks;
  if (!q) return;
  q.t += dt;
  try {
    const pool = markPool(m.game);
    if (pool.owner !== m) return;
    const k = clamp(q.t / q.dur, 0, 1);
    const pulse = 0.7 + Math.sin(q.t * 22) * 0.3;
    pool.list.forEach((e, i) => {
      if (!q.pts[i]) return;
      e.disc.scale.setScalar(Math.max(0.01, q.r * k));
      e.rim.material.opacity = 0.55 + 0.4 * pulse * k;
      e.disc.material.opacity = 0.18 + 0.2 * k;
    });
  } catch { /* node tests stub fx */ }
}

function clearMarks(m) {
  if (!m.marks) return;
  m.marks = null;
  try {
    const pool = m.game._skyMarks;
    if (!pool || pool.owner !== m) return;
    for (const e of pool.list) {
      e.rim.visible = false;
      e.disc.visible = false;
    }
  } catch { /* node tests stub fx */ }
}

function clearLeap(m) {
  if (m.leapSlot) {
    try {
      m.game.fx.cancelTelegraph(m.leapSlot);
    } catch { /* node tests stub fx */ }
    m.leapSlot = null;
  }
}

/** Off this screen in the middle of a storm: its marks go with it. */
export function gone(m) {
  clearMarks(m);
  clearLeap(m);
}

/** The ground marking for an attack's windup: a ring round it, a band ahead, the spot a pounce lands, or the marks. */
function telegraph(m, skill, dur) {
  const s = SKYREND_SKILLS[skill];
  if (!s) return;
  m.windAt = { x: m.x, z: m.z };
  if (s.shape === 'leap') {
    const at = skyrendLeapTo(m.x, m.z, m.yaw, ringOf(m));
    m.leapTo = at;
    clearLeap(m);
    try {
      const g = m.game;
      m.leapSlot = g.fx.telegraph(at.x, g.world.heightAt(at.x, at.z), at.z, 0, 'circle', s.r, s.r, STORM, dur);
    } catch { /* node tests stub fx */ }
  } else if (s.shape === 'circle') m.warn('circle', s.r, s.r, dur, true);
  else if (s.shape === 'marks') showMarks(m, skill, dur);
  else m.warn('line', s.w, s.l, dur);
}

/* ------------------------------------------------------------------ what the attacks look like */

/** A world point on the model, from one of its parts (the wrist, the crest). */
const wpos = (o, v = new THREE.Vector3()) => {
  o.updateWorldMatrix(true, false);
  return v.setFromMatrixPosition(o.matrixWorld);
};

/** One cut of the rake: a talon sweep across the band ahead, from the left or the right; the last is its tail. */
function rakeCut(m, k, last) {
  const g = m.game;
  const s = SKYREND_SKILLS.rake;
  const side = k % 2 ? -1 : 1;
  const fx = Math.sin(m.yaw);
  const fz = Math.cos(m.yaw);
  if (last) {
    // The tail lash: a wide, low sweep round its flank.
    gust(g, m.x, m.y, m.z, m.yaw, s.l * 1.15, soilOf(m.type), { wide: 1.2, flip: side, secs: 0.13 });
    scatter(g, m.x + fx * s.l * 0.6, m.y + 0.6, m.z + fz * s.l * 0.6, DUST, 10, 4, 0.12, 0.5, 6, 1);
    g.audio.tone(140, 0.2, 'sawtooth', 0.08, -60);
    return;
  }
  // The talons score the rock itself.
  rupture(g, m.x + fz * side * 1.4, m.y, m.z - fx * side * 1.4, m.yaw - side * 0.22, 2.4, s.l, { ...soilOf(m.type), hot: STORM }, { w: 1.2, secs: 0.08, up: 0.8 });
  // Three furrows of talon light.
  for (let i = -1; i <= 1; i++) {
    const off = i * 0.7;
    g.vfx.streak({ x: m.x + fx * 2 + fz * (off - side * 2.5), y: m.y + 1.2, z: m.z + fz * 2 - fx * (off - side * 2.5) }, { x: m.x + fx * (s.l - 1) + fz * (off + side * 2.5), y: m.y + 0.6, z: m.z + fz * (s.l - 1) - fx * (off + side * 2.5) }, { color: SKY.goldHi, width: 0.18, life: 0.2 });
  }
  g.vfx.sparks(m.x + fx * s.l * 0.6, m.y + 1.4, m.z + fz * s.l * 0.6, [SKY.goldHi, SKY.boltHi, 0xffffff], 8, 4, 0.07, 0.3);
  g.audio.tone(560 - k * 40, 0.08, 'sawtooth', 0.06, -300);
}

/** Lightning from the storm overhead onto one spot. */
function strikeAt(g, x, z, r, big = false) {
  const y = g.world.heightAt(x, z);
  const R = sparkDice(x, z, 'skyrend-strike', big ? 1 : 0);
  g.vfx.bolt({ x: x + (R() - 0.5) * 6, y: y + 22, z: z + (R() - 0.5) * 6 }, { x, y: y + 0.1, z }, { color: 0xb8e4ff, width: big ? 0.42 : 0.3, jag: 0.6, seg: 11, branches: 2, life: 0.3 });
  g.vfx.ring(x, y + 0.14, z, { color: STORM, r0: 0.3, r1: r * 1.1, life: 0.35, thick: 0.2, gain: 0.7 });
  crater(g, x, y, z, r * (big ? 0.8 : 0.62), { chips: [0x8a8a92, 0xb8b2a2, 0x5a5a66], dust: 0xc8ccd4, hot: STORM });
  g.vfx.glow(x, y + 0.6, z, 0xb8e4ff, r * 1.1, 0.25);
  scatter(g, x, y + 0.4, z, SPARKS, big ? 16 : 10, 6, 0.1, 0.45, 6, 2);
  g.vfx.scorch(x, z, r * 0.8, 0x1c2030, 0.45, 3);
}

/** What the attack looks and sounds like as it lands. */
function strikeFx(m, skill) {
  const R = monsterDice(m, 'strike');
  const g = m.game;
  const s = SKYREND_SKILLS[skill];
  if (!g || !s) return;
  const y = m.y + 0.2;
  const fx = Math.sin(m.yaw);
  const fz = Math.cos(m.yaw);
  try {
    if (skill === 'rake') {
      m.cuts = 1;
      rakeCut(m, 0, false);
    } else if (skill === 'pounce') {
      // Up: one great wing-beat flattens the dust.
      shock(g, m.x, y, m.z, 0xd8d4c6, 4.5);
      g.vfx.plume(m.x, y + 0.3, m.z, { color: [0xd8d4c6, 0xc0bcae], count: 16, spread: 2, out: 7, up: 0.7, size: 1.2, life: 1, grow: 2.4, ring: true, alpha: 0.45, lift: 0.3, drag: 2 });
      scatter(g, m.x, y + 1, m.z, [...DUST, ...FEATHERS], 22, 6, 0.12, 0.6, 3, 1);
      g.audio.tone(130, 0.4, 'triangle', 0.1, 60);
      m.landed = false;
    } else if (skill === 'gale') {
      // A wall of wind down the band: rings rolling outward and streaks of air and grit.
      for (let k = 0; k < 6; k++) {
        const d = 2 + k * 2.2;
        g.vfx.ring(m.x + fx * d, y + 1.2, m.z + fz * d, { color: 0xdce8f4, r0: 0.8, r1: s.w * (0.3 + k * 0.06), life: 0.55, thick: 0.12, gain: 0.35, delay: k * 0.05, axis: { x: fx, y: 0, z: fz } });
        // The wall of it: cloud and chalk dust driven flat along the ledge.
        g.vfx.plume(m.x + fx * d, y + 0.9, m.z + fz * d, { color: [0xdfe6ec, 0xc8ccc8, 0xb8b2a2], count: 6, spread: s.w * (0.2 + k * 0.045), out: 0.8, up: 0.9, size: 1 + k * 0.12, life: 0.95, grow: 2.2, alpha: 0.48, lift: 0.5, drag: 1.2, stagger: 0.12, dir: { x: fx * 14, z: fz * 14 } });
        g.vfx.debris(m.x + fx * d, y + 0.4, m.z + fz * d, { color: [...DUST, ...FEATHERS], count: 5, speed: 4, size: [0.05, 0.17], up: 3.6, spread: s.w * 0.3, life: 1.5, dir: { x: fx * 2.4, z: fz * 2.4 } });
      }
      for (let k = 0; k < 14; k++) {
        const across = (R() - 0.5) * s.w;
        const h0 = 0.4 + R() * 2.6;
        g.vfx.streak({ x: m.x + fx * 2 + fz * across, y: y + h0, z: m.z + fz * 2 - fx * across }, { x: m.x + fx * s.l + fz * across * 1.2, y: y + h0, z: m.z + fz * s.l - fx * across * 1.2 }, { color: 0xeaf2fa, width: 0.12, life: 0.3 + R() * 0.15 });
      }
      scatter(g, m.x + fx * 4, y + 0.5, m.z + fz * 4, [...DUST, ...FEATHERS], 26, 9, 0.12, 0.8, 2, 1);
      g.audio.tone(90, 0.7, 'sawtooth', 0.12, 40);
    } else if (skill === 'storm' || skill === 'tempest') {
      const pts = m.marks?.pts || skyrendMarks(skill, m.windAt?.x ?? m.x, m.windAt?.z ?? m.z, m.yaw);
      pts.forEach((p, i) => {
        later(g, skill === 'tempest' ? (i < 6 ? 0 : 0.14) : i * 0.045, () => strikeAt(g, p.x, p.z, s.r, skill === 'tempest'));
      });
      clearMarks(m);
      g.vfx.flash(m.x, m.y + 12, m.z, 0xb8dcff, skill === 'tempest' ? 6 : 4, 0.35);
      g.audio.tone(50, 0.9, 'sawtooth', 0.18, -10);
      g.audio.tone(1200, 0.15, 'square', 0.05, -900);
    } else if (skill === 'clap') {
      // The thunderclap: rings of sound and light all round it.
      for (let k = 0; k < 3; k++) g.vfx.ring(m.x, y + 0.2 + k * 0.6, m.z, { color: k ? 0xdcefff : STORM, r0: 1, r1: s.r * (1 - k * 0.1), life: 0.5, thick: 0.3 - k * 0.06, gain: 0.9, delay: k * 0.06 });
      g.vfx.ring(m.x, y + 7, m.z, { color: 0xffffff, r0: 1, r1: 6, life: 0.3, thick: 0.2, gain: 1, axis: 'cam' });
      crater(g, m.x, m.y, m.z, s.r * 0.4, soilOf(m.type));
      upheaval(g, m.x, m.y, m.z, s.r * 0.45, s.r, soilOf(m.type), { n: 12, secs: 0.12 });
      // Lightning walks out along the ground from its feet.
      for (let k = 0; k < 6; k++) {
        const a = m.yaw + (k / 6) * TAU + 0.3;
        const [ex, ez] = [m.x + Math.sin(a) * s.r, m.z + Math.cos(a) * s.r];
        g.vfx.bolt({ x: m.x + Math.sin(a) * 1.5, y: y + 5, z: m.z + Math.cos(a) * 1.5 }, { x: ex, y: g.world.heightAt(ex, ez) + 0.15, z: ez }, { color: 0xb8e4ff, width: 0.26, jag: 0.7, seg: 8, branches: 1, life: 0.3 });
      }
      scatter(g, m.x, y + 6, m.z, [...SPARKS, ...FEATHERS], 30, 8, 0.12, 0.7, 3, 2);
      g.vfx.flash(m.x, m.y + 7, m.z, 0xdcefff, 5, 0.3);
      g.audio.tone(60, 0.8, 'sawtooth', 0.2, -20);
    }
    const P = g.player?.pos;
    if (P && Math.hypot(P.x - m.x, P.z - m.z) < 32) g.shake(skill === 'tempest' ? 0.7 : skill === 'clap' ? 0.55 : skill === 'storm' ? 0.45 : skill === 'gale' ? 0.35 : 0.18);
  } catch { /* node tests stub fx */ }
}

/** The pounce's landing: a crater of chalk and feathers, and a crack of thunder. */
function landFx(m) {
  const g = m.game;
  try {
    const at = m.leapTo || { x: m.x, z: m.z };
    const gy = g.world.heightAt(at.x, at.z);
    const r = SKYREND_SKILLS.pounce.r;
    crater(g, at.x, gy, at.z, r * 0.62, soilOf(m.type));
    g.vfx.ring(at.x, gy + 0.15, at.z, { color: STORM, r0: 0.6, r1: r, life: 0.5, thick: 0.26, gain: 0.85 });
    scatter(g, at.x, gy + 0.6, at.z, [...DUST, ...FEATHERS, SKY.boltHi], 30, 7, 0.15, 0.8);
    g.vfx.bolt({ x: at.x + 2, y: gy + 20, z: at.z - 1 }, { x: at.x, y: gy + 3, z: at.z }, { color: 0xb8e4ff, width: 0.3, jag: 0.5, branches: 1, life: 0.22 });
    g.vfx.scorch(at.x, at.z, r * 0.7, 0x2a2a36, 0.4, 3);
    g.audio.tone(50, 0.7, 'sawtooth', 0.18, -25);
    const P = g.player?.pos;
    if (P && Math.hypot(P.x - at.x, P.z - at.z) < 30) g.shake(0.55);
  } catch { /* node tests stub fx */ }
}

/** Lightning leaves a hunter numb and slow; the gale leaves them reeling. */
function numb(P, s, skill) {
  if (!s.slow || P.dead) return;
  try {
    if (!(P.chillT > 0)) P.game.hud.floatText(...P.game.screenOf(P.pos.x, P.pos.y + 2.3, P.pos.z), skill === 'gale' ? 'Buffeted' : 'Numbed', 'gold');
  } catch { /* node tests stub the hud */ }
  P.chillT = Math.max(P.chillT || 0, s.slow);
}

/** Which way an attack throws a hunter: down the line for the lines, outward for the rest. */
const lineSkill = (skill) => SKYREND_SKILLS[skill]?.shape === 'line';

/** The local hunter is thrown back (and numbed) by an attack the World 1 server landed. */
function shove(m, skill) {
  const P = m.game?.player;
  const s = SKYREND_SKILLS[skill];
  if (!P || P.dead || !s || !P.knock) return;
  // Judged from where it stood as it wound up (the server may already have carried it forward).
  const x = m.windAt?.x ?? m.x;
  const z = m.windAt?.z ?? m.z;
  if (!skyrendSkillHits(skill, x, z, m.yaw, P.pos.x, P.pos.z, 0.4, ringOf(m))) return;
  let at = { x, z };
  if (s.shape === 'leap') at = m.leapTo || skyrendLeapTo(x, z, m.yaw, ringOf(m));
  if (s.shape === 'marks') {
    // Thrown out from the strike nearest them.
    let best = Infinity;
    for (const p of skyrendMarks(skill, x, z, m.yaw)) {
      const d = Math.hypot(P.pos.x - p.x, P.pos.z - p.z);
      if (d < best) {
        best = d;
        at = p;
      }
    }
  }
  const dx = P.pos.x - at.x;
  const dz = P.pos.z - at.z;
  const d = Math.hypot(dx, dz) || 1;
  const k = s.knock * 0.6;
  if (lineSkill(skill)) P.knock.set(Math.sin(m.yaw) * k, 0, Math.cos(m.yaw) * k);
  else P.knock.set((dx / d) * k, 0, (dz / d) * k);
  numb(P, s, skill);
}

/**
 * Enraged: stray lightning falls round the hunter. It is marked first, then strikes. Solo it hurts; on World 1 it is
 * light and noise only (the server runs the attacks that hurt).
 */
function strays(m, dt, P, hurt) {
  const g = m.game;
  if (!g || !P) return;
  m.strayCd = (m.strayCd ?? 1.2) - dt;
  if (!m.stray && m.strayCd <= 0 && Math.hypot(P.pos.x - m.x, P.pos.z - m.z) < 28) {
    m.strayCd = rand(STRAY.every);
    m.stray = { x: P.pos.x + (Math.random() - 0.5) * 3, z: P.pos.z + (Math.random() - 0.5) * 3, t: 0 };
    try {
      const y = g.world.heightAt(m.stray.x, m.stray.z);
      g.vfx.ring(m.stray.x, y + 0.12, m.stray.z, { color: STORM, r0: STRAY.r, r1: STRAY.r * 0.25, life: STRAY.warn, thick: 0.22, gain: 0.8, ease: 'in' });
      g.vfx.ring(m.stray.x, y + 0.1, m.stray.z, { color: STORM, r0: STRAY.r, r1: STRAY.r, life: STRAY.warn, thick: 0.07, gain: 0.6 });
    } catch { /* node tests stub fx */ }
  }
  const q = m.stray;
  if (!q) return;
  q.t += dt;
  if (q.t < STRAY.warn) return;
  m.stray = null;
  try {
    strikeAt(g, q.x, q.z, STRAY.r);
    g.audio.tone(900, 0.12, 'square', 0.04, -700);
    if (Math.hypot(P.pos.x - q.x, P.pos.z - q.z) < 30) g.shake(0.15);
  } catch { /* node tests stub fx */ }
  if (hurt && !P.dead && Math.hypot(P.pos.x - q.x, P.pos.z - q.z) < STRAY.r + 0.3) P.hurt(STRAY.dmg, q.x, q.z, STRAY.knock);
}

/**
 * A World 1 state change from the server: mark the windup on the ground, or show the strike landing and push the
 * hunter back if they were in it.
 */
export function skyrendState(m, state) {
  const skill = state.endsWith('wind') ? state.slice(0, -4) : null;
  if (skill && SKYREND_SKILLS[skill]) {
    m.atk = skill;
    const rage = raging(m) ? SKYREND_RAGE : 1;
    telegraph(m, skill, SKYREND_SKILLS[skill].wind / rage);
  } else if (SKYREND_SKILLS[state]) {
    m.atk = state;
    m.clearWarn();
    if (state !== 'pounce') clearLeap(m);
    m.kick = 1;
    strikeFx(m, state);
    shove(m, state);
  } else {
    clearLeap(m);
    clearMarks(m);
  }
}

/** The solo brain. Returns the move this frame, like the other brains. */
export function skyrendThink(m, dt, { g, P, dist, sees, toP }) {
  let mvx = 0;
  let mvz = 0;
  const rage = m.enraged ? SKYREND_RAGE : 1;
  const R = ringOf(m);
  const home = m.home || R;
  m.skillCd = (m.skillCd ?? 1.2) - dt;

  const toward = (tx, tz, speed, stop) => {
    const ddx = tx - m.x;
    const ddz = tz - m.z;
    const d = Math.hypot(ddx, ddz);
    if (d <= stop) return;
    m.yaw += angDiff(m.yaw, Math.atan2(ddx, ddz)) * Math.min(1, dt * 3);
    const k = clamp(1 - Math.abs(angDiff(m.yaw, Math.atan2(ddx, ddz))) / 1.2, 0, 1);
    mvx = Math.sin(m.yaw) * speed * k;
    mvz = Math.cos(m.yaw) * speed * k;
  };
  const huntIn = Math.hypot(P.pos.x - R.x, P.pos.z - R.z) < R.r + 4;
  const st = m.state;
  if (st === 'idle' || st === 'wander') {
    if (sees) {
      m.state = 'chase';
      g.audio.tone(820, 0.5, 'sawtooth', 0.08, -500);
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
    m.yaw += angDiff(m.yaw, toP) * Math.min(1, dt * 3.2);
    const facing = Math.abs(angDiff(m.yaw, toP)) < 0.5;
    const skill = m.skillCd <= 0 && facing && huntIn ? pickSkyrendSkill(dist, Math.random(), m.lastSkill, !!m.enraged) : null;
    if (skill) {
      m.state = `${skill}wind`;
      m.atk = skill;
      m.lastSkill = skill;
      m.t = 0;
      m.yaw = toP;
      telegraph(m, skill, SKYREND_SKILLS[skill].wind / rage);
      g.audio.tone(skill === 'tempest' || skill === 'storm' ? 1400 : skill === 'clap' ? 700 : 320, 0.35, skill === 'storm' ? 'square' : 'triangle', 0.06, -200);
    } else if (huntIn) {
      toward(P.pos.x, P.pos.z, m.def.speed * (m.enraged ? 1.3 : 1), 4.6);
    } else {
      toward(home.x, home.z, m.def.speed * 0.7, 1);
    }
  } else if (st.endsWith('wind') && SKYREND_SKILLS[st.slice(0, -4)]) {
    const skill = st.slice(0, -4);
    const s = SKYREND_SKILLS[skill];
    if (m.t > s.wind / rage) {
      m.state = skill;
      m.t = 0;
      m.kick = 1;
      m.clearWarn();
      if (skill !== 'pounce') clearLeap(m);
      m.lungeTo = skill === 'pounce' ? m.leapTo || skyrendLeapTo(m.x, m.z, m.yaw, R) : null;
      const from = m.windAt || { x: m.x, z: m.z };
      strikeFx(m, skill);
      if (skyrendSkillHits(skill, from.x, from.z, m.yaw, P.pos.x, P.pos.z, 0.4, R)) {
        // The pounce throws a hunter out from where it lands; lightning from the strike; the lines down their length.
        let at = skill === 'pounce' ? m.lungeTo : null;
        if (s.shape === 'marks') {
          let best = Infinity;
          for (const p of skyrendMarks(skill, from.x, from.z, m.yaw)) {
            const d = Math.hypot(P.pos.x - p.x, P.pos.z - p.z);
            if (d < best) {
              best = d;
              at = p;
            }
          }
        }
        const back = lineSkill(skill) ? 3 : 0;
        const fx = at ? at.x : m.x - Math.sin(m.yaw) * back;
        const fz = at ? at.z : m.z - Math.cos(m.yaw) * back;
        if (P.hurt(s.dmg, fx, fz, s.knock)) numb(P, s, skill);
      }
    }
  } else if (SKYREND_SKILLS[st]) {
    const s = SKYREND_SKILLS[st];
    // The pounce carries it forward (never out of the ring: the target was worked out inside it).
    if (m.lungeTo && m.t < s.strike * 0.7) {
      mvx = (m.lungeTo.x - m.x) * 5;
      mvz = (m.lungeTo.z - m.z) * 5;
    }
    if (m.t > s.strike) {
      m.state = 'recover';
      m.t = 0;
      m.lungeTo = null;
      clearLeap(m);
      m.skillCd = rand(m.enraged ? SKYREND_COOLDOWN.enraged : SKYREND_COOLDOWN.calm);
    }
  } else if (st === 'recover') {
    if (m.t > 0.45 / rage) m.state = 'chase';
  } else {
    m.state = 'chase';
  }
  if (m.enraged && st !== 'idle') strays(m, dt, P, true);
  // Keep inside the arena's ring: a step that would leave it is not taken (a step back toward it always is).
  const nd = Math.hypot(m.x + mvx * dt - R.x, m.z + mvz * dt - R.z);
  if (nd > R.r - 2 && nd > Math.hypot(m.x - R.x, m.z - R.z)) {
    mvx = 0;
    mvz = 0;
  }
  return [mvx, mvz];
}

export const think = skyrendThink;

// ------------------------------------------------------------------------------------------------ poses

const approach = (o, key, v, k) => {
  o[key] += (v - o[key]) * k;
};

/**
 * Sets a wing: `fold` 1 lies it along the flank, 0 spreads it; `flap` lifts it (radians, + up); `sweep` swings it
 * forward (+) or back; `lag` is how far the forearm and hand trail the beat.
 */
function poseWing(W, fold, flap, sweep, k, lag = 0) {
  const s = W.side;
  approach(W.a.rotation, 'x', -1.72 * fold, k);
  approach(W.a.rotation, 'y', s * (1.38 * fold - sweep), k);
  approach(W.a.rotation, 'z', s * flap, k);
  approach(W.b.rotation, 'y', s * 0.28 * fold, k);
  approach(W.b.rotation, 'z', s * lag * 0.5, k);
  approach(W.c.rotation, 'y', -s * 0.22 * fold, k);
  approach(W.c.rotation, 'z', s * lag * 0.4, k);
}

export function animate(m, dt, ctx) {
  const p = m.model.parts;
  const st = m.state;
  const t = ctx.t || 0;
  const bt = stateClock(m, dt);
  const g = m.game;
  const wind = SKYREND_STATES.has(st) && st.endsWith('wind') ? st.slice(0, -4) : null;
  const hit = !wind && SKYREND_SKILLS[st] ? st : null;
  const enraged = raging(m);
  const rage = enraged ? SKYREND_RAGE : 1;
  const wk = wind ? clamp(bt / (SKYREND_SKILLS[wind].wind / rage), 0, 1) : 0;
  const sk = hit ? clamp(bt / SKYREND_SKILLS[hit].strike, 0, 1) : 0;
  const we = ease3(wk);
  const scale = m.baseScale || 1;
  const spd = (ctx.spd || 0) / scale;
  const walk = hit || wind ? 0 : clamp(spd / 0.5, 0, 1);
  m.step = (m.step || 0) + dt * (1.6 + clamp(spd, 0, 3) * 3.4);
  const k = Math.min(1, dt * 8);
  const kf = Math.min(1, dt * 22);
  if (!wind && !hit && m.leapSlot) clearLeap(m);
  if (wind === 'storm' || wind === 'tempest') updateMarks(m, dt);
  else if (m.marks && !(hit === 'storm' || hit === 'tempest')) clearMarks(m);

  // Breathing, a slow weave of the neck, the head always on the hunter.
  const breathe = Math.sin(t * 1.6);
  let bodyX = breathe * 0.012;
  let bodyZ = 0;
  let neckX = Math.sin(t * 0.8) * 0.04;
  let neckY = (ctx.lookSm || 0) * 0.25 + Math.sin(t * 0.6) * 0.05;
  let headX = Math.sin(t * 1.1 + 1) * 0.05;
  let headY = (ctx.lookSm || 0) * 0.35 - Math.sin(t * 0.6) * 0.04;
  let headZ = Math.sin(t * 0.7) * 0.06;
  let jaw = 0;
  let rootY = Math.abs(Math.sin(m.step)) * 0.05 * walk + breathe * 0.02;
  let rootX = 0;
  let crouch = 0;
  let rear = 0;
  // The wings: folded, a little restless; flap/sweep/lag as in poseWing.
  let fold = 1;
  let flap = Math.sin(t * 0.9) * 0.03 + (enraged ? 0.08 : 0);
  let sweep = 0;
  let lag = 0;
  // The eagle's legs: [upper, lower] about x for each side.
  const fore = [[0, 0], [0, 0]];
  let crest = enraged ? 0.45 + Math.sin(t * 6) * 0.15 : 0;
  let tailLash = 0;
  let fast = k;

  if (wind === 'rake') {
    // Up on its haunches, one foreleg drawn back with the talons spread, wings half open to hold it there.
    rear = 0.42 * we;
    neckX = -0.2 * we;
    headX = 0.25 * we;
    fore[0] = [-1.75 * we, 0.9 * we];
    fore[1] = [-0.5 * we, 0.4 * we];
    fold = 1 - 0.5 * we;
    flap = 0.45 * we;
    crest = Math.max(crest, 0.3 * we);
  } else if (hit === 'rake') {
    // The talons rake in turn, three times (five enraged); the last stroke is the tail.
    const n = enraged ? 5 : 3;
    const ph = sk * n;
    const cutI = Math.min(n - 1, Math.floor(ph));
    const f = ph - cutI;
    const swipe = Math.sin(f * Math.PI);
    const last = cutI === n - 1;
    if (!last) {
      // One foreleg comes down through the blow as the other is drawn up for the next.
      const i = cutI % 2;
      const cut = ease3(clamp(f / 0.45, 0, 1));
      fore[i] = [-1.75 + 2.1 * cut, 0.9 - 0.95 * cut];
      fore[1 - i] = cutI === n - 2 ? [-0.5 * (1 - f), 0.3 * (1 - f)] : [-0.35 - 1.4 * ease3(f), 0.2 + 0.7 * f];
      rear = 0.42 - 0.14 * Math.sin(cut * Math.PI) - (cutI === n - 2 ? 0.28 * ease3(f) : 0);
      bodyZ = (i ? -1 : 1) * 0.2 * swipe;
      neckY = (i ? 1 : -1) * 0.3 * swipe;
      neckX = 0.18 * swipe;
      headX = 0.2;
    } else {
      // It wheels its hindquarters round and the tail lashes across.
      bodyZ = 0.06 * swipe;
      tailLash = Math.sin(f * Math.PI * 1.5) * 1.1;
      rootX = 0;
    }
    fold = 0.5;
    flap = 0.45 - 0.5 * swipe;
    fast = kf;
    if (g && (m.cuts || 0) < n && ph >= m.cuts) {
      try {
        rakeCut(m, m.cuts, m.cuts === n - 1);
      } catch { /* node tests stub fx */ }
      m.cuts = (m.cuts || 0) + 1;
    }
  } else if (wind === 'pounce') {
    // A cat's crouch, haunches bunched, wings half open.
    crouch = 0.7 * we;
    bodyX = 0.1 * we;
    fold = 1 - 0.55 * we;
    flap = 0.35 * we;
    tailLash = Math.sin(bt * 9) * 0.35 * we;
    rootY -= 0.5 * we;
    neckX = 0.2 * we;
    headX = -0.25 * we;
  } else if (hit === 'pounce') {
    // Up on one great wing-beat, then the dive, talons first.
    const air = Math.sin(clamp(sk / 0.7, 0, 1) * Math.PI);
    rootY += air * 2.4 - (sk > 0.7 ? 0.4 * (1 - (sk - 0.7) / 0.3) : 0);
    fold = sk < 0.7 ? 0 : 0.4 * ((sk - 0.7) / 0.3);
    flap = sk < 0.25 ? -0.5 + 2.4 * (sk / 0.25) : sk < 0.7 ? 0.9 - 1.3 * ((sk - 0.25) / 0.45) : -0.4 + 0.5 * ((sk - 0.7) / 0.3);
    lag = -flap * 0.6;
    bodyX = sk < 0.4 ? -0.25 * air : 0.35 * air;
    fore[0] = [-1.2 * air, 0.3];
    fore[1] = [-1.2 * air, 0.3];
    crouch = sk > 0.7 ? 0.6 * (1 - (sk - 0.7) / 0.3) : 0;
    fast = kf;
    if (!m.landed && sk >= 0.7) {
      m.landed = true;
      clearLeap(m);
      if (g) landFx(m);
    }
  } else if (wind === 'gale') {
    // It rears, wings thrown wide and back.
    rear = 0.35 * we;
    fold = 1 - we;
    flap = 0.55 * we;
    sweep = -0.45 * we;
    lag = 0.3 * we;
    fore[0] = [-0.6 * we, 0.8 * we];
    fore[1] = [-0.6 * we, 0.8 * we];
    headX = -0.2 * we;
  } else if (hit === 'gale') {
    // ...and brings them forward and down in one huge beat.
    const d = ease3(clamp(sk / 0.25, 0, 1));
    const back = ease3(clamp((sk - 0.6) / 0.4, 0, 1));
    rear = 0.35 * (1 - d);
    fold = back * 0.9;
    flap = 0.55 - 1.0 * d + 0.45 * back;
    sweep = -0.45 + 1.05 * d - 0.6 * back;
    lag = 0.3 - 0.8 * d + 0.5 * back;
    bodyX = 0.15 * d * (1 - back);
    fast = kf;
    for (const { R } of monsterEvents(m, 'galegrit', 80, g && sk < 0.6)) {
      try {
        const s = SKYREND_SKILLS.gale;
        const fx = Math.sin(m.yaw);
        const fz = Math.cos(m.yaw);
        const across = (R() - 0.5) * s.w;
        g.fx.emit(m.x + fx * 3 + fz * across, m.y + 0.5 + R() * 2, m.z + fz * 3 - fx * across, fx * 16, 0.5, fz * 16, DUST[(R() * 3) | 0], 0.1, 0.6, 0);
      } catch { /* node tests stub fx */ }
    }
  } else if (wind === 'storm') {
    // Head high, crest blazing, wings half open, the lightning gathering.
    neckX = -0.35 * we;
    headX = -0.3 * we;
    crest = Math.max(crest, we);
    fold = 1 - 0.5 * we;
    flap = 0.45 * we;
    jaw = 0.3 * we;
    for (const { R } of monsterEvents(m, 'crestbolt', 40, !!g)) {
      if (R() >= (10 + 30 * we) / 40) continue;
      try {
        const c = wpos(p.crestTip);
        g.vfx.bolt({ x: c.x, y: c.y, z: c.z }, { x: c.x + (R() - 0.5) * 4, y: c.y + 3 + R() * 4, z: c.z + (R() - 0.5) * 4 }, { color: 0xb8e4ff, width: 0.12, jag: 0.5, seg: 6, branches: 0, life: 0.12 });
      } catch { /* node tests stub fx */ }
    }
  } else if (hit === 'storm') {
    const d = ease3(clamp(sk / 0.2, 0, 1));
    neckX = -0.35 + 0.55 * d;
    headX = -0.3 + 0.45 * d;
    jaw = 0.5 * (1 - sk);
    crest = Math.max(crest, 1 - sk);
    fold = 0.5 + 0.5 * sk;
    flap = 0.45 * (1 - sk);
    fast = kf;
  } else if (wind === 'clap') {
    // Wings raised high over its back, head thrown up to scream.
    fold = 1 - we;
    flap = 1.15 * we;
    sweep = -0.15 * we;
    lag = 0.4 * we;
    neckX = -0.3 * we;
    headX = -0.45 * we;
    jaw = 0.25 * we;
    crest = Math.max(crest, 0.6 * we);
    crouch = 0.2 * we;
  } else if (hit === 'clap') {
    const d = ease3(clamp(sk / 0.18, 0, 1));
    fold = 0;
    flap = 1.15 + 0.35 * d - 1.2 * ease3(clamp((sk - 0.5) / 0.5, 0, 1));
    sweep = -0.15 + 0.3 * d;
    lag = 0.4 - 0.9 * d;
    neckX = -0.3 + 0.2 * d;
    headX = -0.45 + 0.15 * d;
    jaw = 0.9 * (1 - sk * 0.7);
    crest = Math.max(crest, 1 - sk);
    rootY -= 0.15 * d;
    fast = kf;
  } else if (wind === 'tempest') {
    // It rears onto its hind legs, wings flung wide, and the sky gathers over it.
    rear = 0.6 * we;
    fold = 1 - we;
    flap = 0.35 * we + Math.sin(bt * 14) * 0.08 * we;
    lag = 0.25 * we;
    neckX = -0.4 * we;
    headX = -0.35 * we;
    jaw = 0.4 * we;
    crest = 1;
    fore[0] = [-1.3 * we, 1.1 * we];
    fore[1] = [-1.1 * we, 1.2 * we];
    for (const { R } of monsterEvents(m, 'stormcall', 40, g)) {
      try {
        const c = wpos(p.crestTip);
        g.vfx.bolt({ x: c.x, y: c.y, z: c.z }, { x: c.x + (R() - 0.5) * 6, y: c.y + 5 + R() * 5, z: c.z + (R() - 0.5) * 6 }, { color: 0xb8e4ff, width: 0.16, jag: 0.55, seg: 7, branches: 1, life: 0.14 });
        const a = R() * TAU;
        g.fx.emit(m.x + Math.cos(a) * 10, m.y + 0.3, m.z + Math.sin(a) * 10, -Math.cos(a) * 4, 1, -Math.sin(a) * 4, CLOUD[(R() * 4) | 0], 0.16, 0.8, 0);
      } catch { /* node tests stub fx */ }
    }
  } else if (hit === 'tempest') {
    const d = ease3(clamp(sk / 0.25, 0, 1));
    rear = 0.6 * (1 - d);
    fold = d * 0.6;
    flap = 0.35 - 0.6 * d;
    neckX = -0.4 + 0.6 * d;
    headX = -0.35 + 0.4 * d;
    jaw = 0.6 * (1 - sk);
    crest = 1 - sk * 0.5;
    fore[0] = [-1.3 + 1.3 * d, 1.1 - 1.1 * d];
    fore[1] = [-1.1 + 1.1 * d, 1.2 - 1.2 * d];
    rootY -= 0.25 * d;
    fast = kf;
  } else if (st === 'recover') {
    fold = 0.9;
    flap = 0.1;
  }

  // Rearing pitches the body up about the hips.
  const pitch = -rear + bodyX;
  approach(p.body.rotation, 'x', pitch, fast);
  approach(p.body.rotation, 'z', bodyZ + Math.sin(m.step) * 0.025 * walk, fast);
  rootY += rear * 2.6;
  approach(p.neck.rotation, 'x', neckX + rear * 0.3, fast);
  approach(p.neck.rotation, 'y', neckY, k);
  approach(p.head.rotation, 'x', headX + rear * 0.2, fast);
  approach(p.head.rotation, 'y', headY, k);
  approach(p.head.rotation, 'z', headZ, k);
  approach(p.jaw.rotation, 'x', jaw * 0.55, kf);
  // The mane streams and ripples in the wind, harder when it rages.
  const gust = enraged ? 1.8 : 1;
  approach(p.mane.rotation, 'x', Math.sin(t * 2.2) * 0.06 * gust - walk * 0.08, k);
  approach(p.mane.rotation, 'z', Math.sin(t * 1.7 + 1) * 0.05 * gust, k);
  approach(p.crest.rotation, 'x', -crest * 0.18 + Math.sin(t * 3) * 0.02, k);

  // The wings.
  p.wings.forEach((W) => poseWing(W, fold, flap, sweep, fast, lag));

  // The tail swings like a lion's, and lashes in the rake.
  p.tail.forEach((sg, i) => {
    approach(sg.rotation, 'y', Math.sin(t * 1.4 - i * 0.8) * 0.1 * (1 + i * 0.6) + tailLash * (0.4 + i * 0.3), tailLash ? kf : k);
    approach(sg.rotation, 'x', -0.12 + Math.sin(t * 0.9 - i * 0.6) * 0.05 + (hit === 'pounce' ? -0.25 : 0) + walk * 0.05, k);
  });

  // Four legs in a walk: diagonal pairs together. The eagle's legs strike in the rake and the pounce.
  const ph = m.step;
  p.fore.forEach((L, i) => {
    const pair = i === 0 ? 0 : Math.PI;
    const sw = Math.sin(ph + pair);
    const lift = Math.max(0, Math.cos(ph + pair));
    approach(L.u.rotation, 'x', -sw * 0.32 * walk + fore[i][0] + crouch * 0.35 - rear * 0.4, fast);
    approach(L.l.rotation, 'x', lift * 0.45 * walk + fore[i][1] - crouch * 0.6, fast);
  });
  p.hind.forEach((L, i) => {
    const pair = i === 0 ? Math.PI : 0;
    const sw = Math.sin(ph + pair);
    const lift = Math.max(0, Math.cos(ph + pair));
    approach(L.u.rotation, 'x', sw * 0.3 * walk - crouch * 0.45 + rear * 0.6, fast);
    approach(L.l.rotation, 'x', -lift * 0.4 * walk + crouch * 0.7 - rear * 0.2, fast);
  });

  // The crest: copper glowing white-hot before the lightning; when enraged it never goes out.
  const cm = p.crestMat;
  const em = m.model.mat.emissive;
  const glow = clamp(crest, 0, 1);
  cm.emissive.setRGB(Math.max(em.r, glow * 0.55), Math.max(em.g, glow * 0.75), Math.max(em.b, glow * 1.0));
  if (wind) {
    const pulse = 0.04 + Math.sin(bt * 24) * 0.02 + wk * 0.05;
    m.model.mat.emissive.setRGB(pulse * 0.35, pulse * 0.6, pulse);
  }
  // Static crawls along the wings; storm cloud wraps it when it rages.
  for (const { R } of monsterEvents(m, 'static', 4, !!g)) {
    if (!enraged && R() >= 0.3) continue;
    try {
      const W = p.wings[(R() * 2) | 0];
      const a = wpos(W.wrist);
      const b = wpos(W.tip, new THREE.Vector3());
      g.vfx.bolt({ x: a.x, y: a.y, z: a.z }, { x: b.x, y: b.y, z: b.z }, { color: 0xb8e4ff, width: 0.1, jag: 0.4, seg: 7, branches: 0, life: 0.14 });
    } catch { /* node tests stub fx */ }
  }
  for (const { R } of monsterEvents(m, 'cloud', 14, g && enraged)) {
    try {
      const a = R() * TAU;
      const r = 3 + R() * 4;
      g.fx.emit(m.x + Math.cos(a) * r, m.y + 3 + R() * 6, m.z + Math.sin(a) * r, -Math.sin(a) * 2, 0.3, Math.cos(a) * 2, CLOUD[(R() * 4) | 0], 0.22, 1.4, -0.1);
    } catch { /* node tests stub fx */ }
  }
  if (m.puppet && enraged && g?.player) strays(m, dt, g.player, false);
  return { rootY, rootX };
}

export function dead(m, dt, c) {
  const { u, ease, side, bs, dissolve } = c;
  const o = m.obj;
  const p = m.model.parts;
  const root = m.model.root;
  clearLeap(m);
  clearMarks(m);
  // It staggers, its legs give, and it crashes onto its side with one wing flung open; the storm goes out of it.
  const k1 = ease(clamp(u / 1.1, 0, 1));
  const k2 = ease(clamp((u - 0.8) / 1.1, 0, 1));
  const tremor = Math.sin(u * 30) * 0.015 * (1 - k2) * Math.min(1, u * 3);
  o.position.set(m.x, m.y, m.z);
  o.rotation.set(0, m.yaw, side * 1.1 * k2 + tremor);
  root.position.y = -0.6 * k1 + 0.9 * k2;
  p.fore.forEach((L) => {
    L.u.rotation.x = -0.5 * k1;
    L.l.rotation.x = 0.9 * k1;
  });
  p.hind.forEach((L) => {
    L.u.rotation.x = -0.4 * k1;
    L.l.rotation.x = 0.8 * k1;
  });
  p.neck.rotation.x = 0.5 * k2 - 0.3 * (1 - k1) * Math.sin(u * 4);
  p.head.rotation.x = 0.4 * k2;
  p.head.rotation.z = -side * 0.5 * k2;
  p.jaw.rotation.x = 0.35 * k1;
  p.body.rotation.x = 0;
  p.wings.forEach((W) => {
    const up = W.side === side ? 0.6 : 0;
    W.a.rotation.x = -1.72 * (1 - k2 * 0.7);
    W.a.rotation.y = W.side * 1.38 * (1 - k2 * 0.8);
    W.a.rotation.z = W.side * (-0.2 + up) * k2;
  });
  p.tail.forEach((sg, i) => {
    sg.rotation.x = 0.12 * k1 * (i + 1);
    sg.rotation.y = side * 0.15 * k2;
  });
  p.crestMat.emissive.setRGB(0, 0, 0);
  const fl = c.fl || {};
  if (!fl.land && u > 1.5) {
    fl.land = true;
    try {
      const g = m.game;
      shock(g, m.x, m.y, m.z, 0xd8d4c6, 8);
      scatter(g, m.x, m.y + 3, m.z, [...FEATHERS, ...SPARKS], 60, 6, 0.16, 1.6, 2, 3);
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * TAU;
        g.vfx.bolt({ x: m.x, y: m.y + 3, z: m.z }, { x: m.x + Math.cos(a) * 7, y: m.y + 0.2, z: m.z + Math.sin(a) * 7 }, { color: 0xb8e4ff, width: 0.2, jag: 0.5, branches: 1, life: 0.3 });
      }
      g.shake(0.65);
      g.punch?.(0.4);
    } catch { /* node tests stub fx */ }
  }
  const k3 = dissolve(2.6, 1.0, FX.death, 8);
  o.scale.setScalar(bs * (1 - k3 * k3));
}
