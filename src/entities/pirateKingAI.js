import { clamp } from '../engine/voxel.js';
import { KING, PIRATE_KING_COOLDOWN, PIRATE_KING_RAGE, PIRATE_KING_SKILLS, PIRATE_KING_STATES, pickPirateKingSkill, pirateKingSkillHits } from '../data/pirateKing.js';
import { PIRATE_COVE, inPirateCove } from '../data/pirateCove.js';
import { TAU, angDiff, stateClock } from './beastMove.js';
import { ramp } from './beastMoves.js';
import { monsterEvents } from './monsterDice.js';
import { fallMan, poseMan } from './man.js';
import { KING_KIND, buildPirateKing, muzzleOf, whirl } from './pirateKing.js';
import { blowTime, worldBlow } from './blow.js';
import { rigPose } from './bossSpecials.js';
import { attackClock } from './strokes.js';
import { gust, rupture, scatter, shock, upheaval } from './impactFx.js';

/** The deck: planks, splinters and spray. */
const DECK = { chips: [0x8a6a44, 0xb08a58, 0x5a4430], dust: 0xb0a48c, hot: 0 };
const BLAST = { ...DECK, hot: 0xff8a2a };

/**
 * Captain Blacktide, the Pirate King, on the deck of his wrecked flagship at the end of Blacktide Cove. He keeps
 * to the deck (PIRATE_COVE.ring) and strikes with attacks that hit everyone in their area at once
 * (src/data/pirateKing.js): the great cutlass comes down on the line ahead (cleave), he whirls it all the way round
 * him (sweep), he levels his blunderbuss and fires down a long lane (shot), he rushes the length of a line behind
 * the point of the blade (board), and he scatters lit grenadoes that burst in a ring (powder). Below half health
 * the black tide rises in him: windups are shorter and he can drive the cutlass into the deck so the tide bursts
 * out all round (tide).
 *
 * Solo, `think` runs him and hurts the hunter. On World 1 the server runs him and hurts every hunter in the area;
 * the client only shows the windups and the strikes (`pirateKingState`).
 */
export const TYPES = new Set(['pirateking']);
/** The poses keep the blow's own time (src/entities/strokes.js). */
export const LEAD = 0;

export const DEFS = {
  // Level 140: above Sobekar (hp 2800, dmg 12). A swordsman, quicker on his feet than the great beasts.
  pirateking: { name: 'Captain Blacktide, the Pirate King', hp: 3200, radius: 1.3, speed: 3.2, dmg: 13, gold: [1000, 1500], aggro: 30, build: buildPirateKing },
};

const KING_FX = {
  spark: [KING.spark, KING.flash, 0xffffff],
  burst: [KING.coat, KING.gold, 0xffffff],
  death: [KING.coat, KING.gold, 0x1c181c, KING.tideHi, 0xffffff],
  tele: 0xffb030,
  accel: 8,
  accelFn: (m) => (m.state === 'board' ? 40 : m.state === 'cleave' ? 24 : 8),
  knock: 0,
  stun: 0,
  plateY: 4.4,
  deathDur: 3.4,
  heavy: true,
  rage: 0.5,
  rageText: 'The Black Tide rises!',
  slowmo: true,
  lift: 0,
  noLift: true,
};
export const FX = { pirateking: KING_FX };

export const busy = (m) => PIRATE_KING_STATES.has(m.state);
export const holdsWarn = (m) => PIRATE_KING_STATES.has(m.state) && m.state.endsWith('wind');

const SK = PIRATE_KING_SKILLS;
const SMOKE = [KING.smoke, KING.smokeHi, 0x2a2830];
const POWDER = [KING.flash, KING.flashHi, KING.fire, 0xffffff];
const TIDE = [KING.tide, KING.tideHi, KING.tideFoam, 0x0c1420];
const rand = ([a, b]) => a + Math.random() * (b - a);
const raging = (m) => m.enraged || m.hp < m.maxHp / 2;
const lineSkill = (skill) => SK[skill]?.shape === 'line';

/** The deck he keeps to: the wreck's ring in the cove, or a ring round his post anywhere else. */
function ringOf(m) {
  const home = m.home || { x: m.x, z: m.z };
  return inPirateCove(home.x, home.z) ? PIRATE_COVE.ring : { x: home.x, z: home.z, r: PIRATE_COVE.ring.r };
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
  const s = SK[skill];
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
/** A point `fwd` ahead of him, `side` to his left and `up` above his feet, for effects on his body. */
const bodyPoint = (m, fwd, up, side = 0) => ({ x: m.x + Math.sin(m.yaw) * fwd - Math.cos(m.yaw) * side, y: m.y + up, z: m.z + Math.cos(m.yaw) * fwd + Math.sin(m.yaw) * side });

/** The great cutlass coming down: a tall arc of steel and a spray of splinters down the line. */
function cleaveFx(m) {
  const g = m.game;
  const s = SK.cleave;
  const at = m.windAt || m;
  const fx = Math.sin(m.yaw);
  const fz = Math.cos(m.yaw);
  rupture(g, at.x, m.y, at.z, m.yaw, 2.4, s.l, DECK, { w: s.w * 0.6, secs: 0.12 });
  sfx(g, 150, 0.22, 'square', 0.14, -110);
  sfx(g, 60, 0.3, 'sawtooth', 0.1, -20);
  shakeNear(m, 0.35);
}

/** The whirl: the blade leaves a full circle of light at chest height. */
function sweepFx(m) {
  const g = m.game;
  const s = SK.sweep;
  g.vfx.ring(m.x, m.y + 0.1, m.z, { r0: 1, r1: s.r, life: 0.45, color: 0xffe2a0, thick: 0.2 });
  gust(g, m.x, m.y, m.z, m.yaw, s.r, DECK, { wide: Math.PI, flip: -1, secs: 0.34 });
  sfx(g, 220, 0.4, 'square', 0.11, -150);
  shakeNear(m, 0.25);
}

/** The blunderbuss: a sheet of flame at the muzzle, a streak of shot down the lane, and a bank of smoke. */
function shotFx(m) {
  const g = m.game;
  const s = SK.shot;
  const at = m.windAt || m;
  const fx = Math.sin(m.yaw);
  const fz = Math.cos(m.yaw);
  const a = m.model?.parts.gun ? muzzleOf(m) : bodyPoint(m, 2.6, 2.5, 0.6);
  const b = { x: at.x + fx * s.l, y: m.y + 1.2, z: at.z + fz * s.l };
  g.vfx.streak(a, b, { color: KING.flashHi, width: 1.1, life: 0.16 });
  g.vfx.streak(a, b, { color: KING.flash, width: 2.4, life: 0.22 });
  g.vfx.flash(a.x, a.y, a.z, KING.flash, 5, 0.22, 18);
  scatter(g, a.x, a.y, a.z, POWDER, 22, 9, 0.12, 0.3, 2, 0.6);
  for (let k = 0; k < 5; k++) g.vfx.puff(a.x + fx * k * 0.7, a.y + 0.1 * k, a.z + fz * k * 0.7, fx * (1.6 - k * 0.2), 0.5, fz * (1.6 - k * 0.2), SMOKE[k % 3], 1.1 + k * 0.22, 1.5);
  for (let k = 1; k <= 5; k++) scatter(g, at.x + fx * (s.l * k) / 5, m.y + 0.3, at.z + fz * (s.l * k) / 5, [KING.spark, 0x8a6a44], 5, 3.4, 0.09, 0.4, 9, 1.6);
  sfx(g, 90, 0.35, 'square', 0.2, -60);
  sfx(g, 900, 0.12, 'sawtooth', 0.08, -700);
  shakeNear(m, 0.45);
}

/** The grenadoes going off all round the ring. */
function powderFx(m) {
  const g = m.game;
  const s = SK.powder;
  const at = m.windAt || m;
  const mid = (s.r0 + s.r) / 2;
  for (let k = 0; k < 10; k++) {
    const a = (k / 10) * TAU + 0.3;
    const r = mid + (k % 2 ? 1.6 : -1.4);
    const x = at.x + Math.cos(a) * r;
    const z = at.z + Math.sin(a) * r;
    scatter(g, x, m.y + 0.4, z, POWDER, 14, 7, 0.13, 0.5, 8, 4);
    g.vfx.puff(x, m.y + 0.8, z, 0, 1.4, 0, SMOKE[k % 3], 1.6, 1.6);
    if (k % 3 === 0) g.vfx.flash(x, m.y + 1, z, KING.fire, 4, 0.25, 14);
  }
  upheaval(g, at.x, m.y, at.z, s.r0, s.r, BLAST, { n: 8 });
  g.vfx.ring(at.x, m.y + 0.1, at.z, { r0: s.r0, r1: s.r, life: 0.5, color: KING.fire, thick: 0.3 });
  sfx(g, 70, 0.5, 'square', 0.2, -30);
  sfx(g, 40, 0.7, 'sawtooth', 0.14, -10);
  shakeNear(m, 0.6);
}

/** The black tide bursting out of the deck all round him. */
function tideFx(m) {
  const g = m.game;
  const s = SK.tide;
  const at = m.windAt || m;
  g.vfx.ring(at.x, m.y + 0.12, at.z, { r0: 0.6, r1: s.r, life: 0.7, color: KING.tideHi, thick: 0.5 });
  g.vfx.ring(at.x, m.y + 0.2, at.z, { r0: 0.3, r1: s.r * 0.8, life: 0.9, color: KING.tideFoam, thick: 0.22 });
  for (let k = 0; k < 14; k++) {
    const a = (k / 14) * TAU;
    const r = 2 + (k % 3) * 2.2;
    scatter(g, at.x + Math.cos(a) * r, m.y + 0.3, at.z + Math.sin(a) * r, TIDE, 10, 6.5, 0.14, 0.8, 10, 4.5);
  }
  shock(g, at.x, m.y + 0.06, at.z, KING.tideFoam, s.r);
  g.vfx.flash(at.x, m.y + 1.6, at.z, KING.tideHi, 4, 0.4, 18);
  sfx(g, 46, 1.0, 'sawtooth', 0.2, -12);
  sfx(g, 130, 0.5, 'square', 0.1, -80);
  shakeNear(m, 0.8);
}

function strikeFx(m, skill) {
  const g = m.game;
  if (!g || !SK[skill]) return;
  try {
    if (skill === 'cleave') cleaveFx(m);
    else if (skill === 'sweep') sweepFx(m);
    else if (skill === 'shot') shotFx(m);
    else if (skill === 'powder') powderFx(m);
    else if (skill === 'tide') tideFx(m);
    else if (skill === 'board') {
      sfx(g, 60, 0.6, 'sawtooth', 0.16, 40);
      shakeNear(m, 0.3);
    }
  } catch { /* node tests stub fx */ }
}

function windFx(m, skill) {
  const g = m.game;
  if (!g) return;
  const tone = { cleave: [140, 0.4, 'sawtooth'], sweep: [200, 0.5, 'triangle'], shot: [520, 0.25, 'square'], board: [80, 0.7, 'sawtooth'], powder: [640, 0.9, 'sawtooth'], tide: [50, 1.1, 'sawtooth'] }[skill];
  if (tone) sfx(g, tone[0], tone[1], tone[2], 0.09, skill === 'powder' ? 220 : -40);
}

/** The local hunter is pushed back by an attack the World 1 server landed. */
function shove(m, skill) {
  const P = m.game?.player;
  const s = SK[skill];
  if (!P || P.dead || !s || !P.knock) return;
  if (Math.abs(P.pos.y - m.y) > 4) return;
  // Judged from where he stood as he wound up (the server may already have carried him forward).
  const x = m.windAt?.x ?? m.x;
  const z = m.windAt?.z ?? m.z;
  if (!pirateKingSkillHits(skill, x, z, m.yaw, P.pos.x, P.pos.z)) return;
  const dx = P.pos.x - x;
  const dz = P.pos.z - z;
  const d = Math.hypot(dx, dz) || 1;
  const k = s.knock * 0.6;
  if (lineSkill(skill)) P.knock.set(Math.sin(m.yaw) * k, 0, Math.cos(m.yaw) * k);
  else P.knock.set((dx / d) * k, 0, (dz / d) * k);
}

/**
 * A World 1 state change from the server: mark the windup on the deck, or show the strike landing and push the
 * hunter back if they were in it.
 */
export function pirateKingState(m, state) {
  const skill = state.endsWith('wind') ? state.slice(0, -4) : null;
  if (skill && SK[skill]) {
    m.atk = skill;
    const rage = raging(m) ? PIRATE_KING_RAGE : 1;
    telegraph(m, skill, SK[skill].wind / rage);
    windFx(m, skill);
  } else if (SK[state]) {
    m.atk = state;
    m.clearWarn();
    if (!m.windAt) m.windAt = { x: m.x, z: m.z, yaw: m.yaw };
    strikeFx(m, state);
    shove(m, state);
  }
}
export const serverState = pirateKingState;

/** The solo brain. Returns the move this frame, like the other brains. */
export function think(m, dt, { g, P, dist, sees, toP }) {
  let mvx = 0;
  let mvz = 0;
  const rage = m.enraged ? PIRATE_KING_RAGE : 1;
  const R = ringOf(m);
  const home = m.home || R;
  m.skillCd = (m.skillCd ?? 1.2) - dt;

  const toward = (tx, tz, speed, stop) => {
    const ddx = tx - m.x;
    const ddz = tz - m.z;
    const d = Math.hypot(ddx, ddz);
    if (d <= stop) return;
    m.yaw += angDiff(m.yaw, Math.atan2(ddx, ddz)) * Math.min(1, dt * 4);
    const k = clamp(1 - Math.abs(angDiff(m.yaw, Math.atan2(ddx, ddz))) / 1.2, 0, 1);
    mvx = Math.sin(m.yaw) * speed * k;
    mvz = Math.cos(m.yaw) * speed * k;
  };
  const huntIn = Math.hypot(P.pos.x - R.x, P.pos.z - R.z) < R.r + 4;
  const st = m.state;
  if (st === 'idle' || st === 'wander') {
    if (sees) {
      m.state = 'chase';
      sfx(g, 90, 0.8, 'sawtooth', 0.12, -30);
    } else toward(home.x, home.z, m.def.speed * 0.5, 0.6);
  } else if (st === 'chase') {
    if (!sees && dist > m.def.aggro * 1.4) m.state = 'idle';
    m.yaw += angDiff(m.yaw, toP) * Math.min(1, dt * 4);
    const facing = Math.abs(angDiff(m.yaw, toP)) < 0.5;
    const skill = m.skillCd <= 0 && facing && huntIn ? pickPirateKingSkill(dist, Math.random(), m.lastSkill, !!m.enraged) : null;
    if (skill) {
      m.state = `${skill}wind`;
      m.atk = skill;
      m.lastSkill = skill;
      m.t = 0;
      m.yaw = toP;
      telegraph(m, skill, SK[skill].wind / rage);
      windFx(m, skill);
    } else if (huntIn) toward(P.pos.x, P.pos.z, m.def.speed * (m.enraged ? 1.25 : 1), 3);
    else toward(home.x, home.z, m.def.speed * 0.7, 0.6);
  } else if (st.endsWith('wind') && SK[st.slice(0, -4)]) {
    const skill = st.slice(0, -4);
    const s = SK[skill];
    if (m.t > s.wind / rage) {
      m.state = skill;
      m.t = 0;
      m.clearWarn();
      m.lungeTo = s.lunge ? lungeTo(m, s.lunge, R) : null;
      strikeFx(m, skill);
      if (Math.abs(P.pos.y - m.y) <= 4 && pirateKingSkillHits(skill, m.x, m.z, m.yaw, P.pos.x, P.pos.z)) {
        // The lines throw a hunter down their length; the rest away from him.
        const back = lineSkill(skill) ? 3 : 0;
        P.hurt(s.dmg, m.x - Math.sin(m.yaw) * back, m.z - Math.cos(m.yaw) * back, s.knock);
      }
    }
  } else if (SK[st]) {
    const s = SK[st];
    // The cleave and the boarding rush carry him forward (never out of the ring: the target was worked out inside it).
    if (m.lungeTo && m.t < s.strike * (st === 'board' ? 0.85 : 0.4)) {
      const k = st === 'board' ? 6 : 10;
      mvx = (m.lungeTo.x - m.x) * k;
      mvz = (m.lungeTo.z - m.z) * k;
    }
    if (m.t > s.strike) {
      m.state = 'recover';
      m.t = 0;
      m.lungeTo = null;
      m.skillCd = rand(m.enraged ? PIRATE_KING_COOLDOWN.enraged : PIRATE_KING_COOLDOWN.calm);
    }
  } else if (st === 'recover') {
    if (m.t > 0.5 / rage) m.state = 'chase';
  } else m.state = 'chase';
  // Keep to the deck: a step that would leave the ring is not taken (a step back toward it always is).
  const nd = Math.hypot(m.x + mvx * dt - R.x, m.z + mvz * dt - R.z);
  if (nd > R.r - 2 && nd > Math.hypot(m.x - R.x, m.z - R.z)) {
    mvx = 0;
    mvz = 0;
  }
  return [mvx, mvz];
}

// ---------------------------------------------------------------------------------------------------- the body

const safe = (fn) => {
  try {
    fn();
  } catch { /* node tests and the model viewer stub fx */ }
};

/** The attack he is in, if any: { name, s: seconds from its landing (below zero in the windup), wind }. */
function attackOf(m, bt) {
  const st = m.state;
  const rage = raging(m) ? PIRATE_KING_RAGE : 1;
  const wind = PIRATE_KING_STATES.has(st) && st.endsWith('wind') ? st.slice(0, -4) : null;
  const hit = !wind && SK[st] ? st : null;
  const name = wind || hit || (st === 'recover' && KING_KIND.blows[m.atk] ? m.atk : null);
  if (!name) return null;
  // His blow keeps World 1's time (src/entities/strokes.js): the blade is on its mark as it lands.
  const [s, windS] = attackClock(worldBlow(m), blowTime(m), { state: wind ? 'wind' : hit ? 'hit' : 'rest', bt, wind: SK[name].wind / rage, strike: SK[name].strike });
  return { name, s, wind: windS, up: wind ? clamp(bt / (SK[name].wind / rage), 0, 1) : 0, hit };
}

export function animate(m, dt, { t, hk, lookSm }) {
  const st = m.state === 'dead' ? 'idle' : m.state;
  const bt = stateClock(m, dt);
  const g = m.game;
  const way = attackOf(m, bt);
  const wind = way && st.endsWith('wind') ? way.name : null;
  const hit = way?.hit;
  const wk = way?.up || 0;
  const enraged = raging(m);
  if (!way) m.windAt = null;
  // The cutlass goes into the deck and stands in it while the tide comes up; and he boards at his full height.
  m.model.fighter.weapon.sunk = way?.name === 'tide' ? 0.62 * ramp(-0.1, 0.02, way.s) * (1 - ramp(0.8, 1.15, way.s)) : 0;
  m.model.walk.give = way?.name === 'board' ? 0.3 : 1;
  poseMan(m, dt, { t, hk, look: lookSm, s: way ? way.s : null, wind: way?.wind, blow: way?.name, track: (stand) => rigPose(m, stand) });

  // Sparks spit from the fuses round him while the grenadoes burn down; the tide wells up under him.
  if (wind === 'powder' && g) {
    safe(() => {
      const s = SK.powder;
      for (const { R } of monsterEvents(m, 'fuse', 26)) {
        const a = R() * TAU;
        const r = s.r0 + R() * (s.r - s.r0);
        const at = m.windAt || m;
        g.fx.emit(at.x + Math.cos(a) * r, m.y + 0.2, at.z + Math.sin(a) * r, (R() - 0.5) * 1.5, 2 + R() * 2, (R() - 0.5) * 1.5, POWDER[(R() * 4) | 0], 0.07, 0.35, 6);
      }
    });
  }
  if (wind === 'tide' && g) {
    safe(() => {
      for (const { R } of monsterEvents(m, 'well', 30)) {
        const a = R() * TAU;
        const r = R() * SK.tide.r * wk;
        g.fx.emit(m.x + Math.cos(a) * r, m.y + 0.1, m.z + Math.sin(a) * r, 0, 1.2 + R() * 1.6, 0, TIDE[(R() * 4) | 0], 0.1, 0.6, -0.4);
      }
    });
  }
  if (enraged && g && (st === 'chase' || wind || hit)) {
    safe(() => {
      for (const { R } of monsterEvents(m, 'drip', 9)) g.fx.emit(m.x + (R() - 0.5) * 1.4, m.y + 0.6 + R() * 2.6, m.z + (R() - 0.5) * 1.4, 0, -0.6, 0, TIDE[(R() * 4) | 0], 0.08, 0.7, 2);
    });
  }

  // Windups flare gold through the coat; once the tide is in him he glows a cold dark blue between them.
  if (m.flash <= 0) {
    if (wind) {
      const k = 0.05 + wk * 0.07 + Math.sin(t * 30) * 0.02;
      if (wind === 'tide') m.model.mat.emissive.setRGB(0.01, k * 0.6, k * 1.1);
      else m.model.mat.emissive.setRGB(k * 1.2, k * 0.7, 0.01);
    } else if (enraged) m.model.mat.emissive.setRGB(0.002, 0.016 + Math.sin(t * 5) * 0.006, 0.036 + Math.sin(t * 5) * 0.01);
    else m.model.mat.emissive.setRGB(0, 0, 0);
  }
  return { rootY: 0, level: true, spin: way?.name === 'sweep' ? whirl(way.s) : 0 };
}

/** He goes down on his knees and pitches forward on the deck; the cutlass and the blunderbuss fall from his hands and the hat off his head. */
export function dead(m, dt, c) {
  const o = m.obj;
  const g = m.game;
  const fl = c.fl || m;
  o.position.set(m.x, m.y, m.z);
  o.rotation.set(0, m.yaw, 0);
  fallMan(m, dt, c.u, m.deadSide || 1);
  m.model.mat.emissive.setRGB(0, 0, 0);
  if (!fl.kingKnees && c.u > 0.62) {
    fl.kingKnees = true;
    safe(() => {
      g.fx.dust(m.x, m.y, m.z, 6, 1.8, 0xb08a58);
      sfx(g, 70, 0.4, 'square', 0.14, -30);
    });
  }
  if (!fl.kingFell && c.u > KING_KIND.fall.down) {
    fl.kingFell = true;
    safe(() => {
      const at = bodyPoint(m, 2.2, 0);
      shock(g, at.x, m.y + 0.05, at.z, 0xd9c9a0, 3.4);
      scatter(g, at.x, m.y + 0.5, at.z, [KING.gold, KING.flash, 0xffffff], 26, 5, 0.12, 1.0, 9, 4);
      g.shake(0.5);
      g.punch?.(0.3);
      sfx(g, 44, 0.8, 'square', 0.18, -15);
    });
  }
  const k3 = c.dissolve(2.4, 0.9, KING_FX.death, 7);
  o.scale.setScalar(c.bs * (1 - k3 * k3));
}
