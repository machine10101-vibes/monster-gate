import { Vector3 } from 'three';
import { clamp } from '../engine/voxel.js';
import { NOCT, DARK_PRINCE_COOLDOWN, DARK_PRINCE_RAGE, DARK_PRINCE_SKILLS, DARK_PRINCE_STATES, pickDarkPrinceSkill, darkPrinceSkillHits } from '../data/darkPrince.js';
import { SUNLESS_COURT, inSunlessCourt } from '../data/sunlessCourt.js';
import { TAU, angDiff, stateClock } from './beastMove.js';
import { ramp } from './beastMoves.js';
import { monsterEvents } from './monsterDice.js';
import { fallMan, poseMan } from './man.js';
import { PRINCE_KIND, buildSunlessPrince, whirl } from './sunlessPrince.js';
import { blowTime, worldBlow } from './blow.js';
import { rigPose } from './bossSpecials.js';
import { attackClock } from './strokes.js';
import { gust, rupture, scatter, shock, upheaval } from './impactFx.js';

/** The floor of his hall: black marble, with violet light under it. */
const HALL = { chips: [0x2a2438, 0x3c3450, 0x1a1626], dust: 0x5c5470, hot: NOCT.violet };

/**
 * Prince Noctyr, the Dark Prince, before his throne at the end of the Sunless Court. He keeps to the middle of the
 * throne hall (SUNLESS_COURT.ring) and strikes with attacks that hit everyone in their area at once
 * (src/data/darkPrince.js): the sabre comes down on the line ahead (rend), he turns once with the blade held out
 * (crescent), a lance of shadow runs down a long lane from his left hand (lance), he goes to shadow and crosses the
 * floor down a line (shadowstep), and he lifts a black sun whose fire falls in a ring (eclipse). Below half health
 * the dark rises in him: windups are shorter and he can drive the sabre into the floor so the dark comes up all
 * round (nightfall).
 *
 * His body and how he moves it are src/entities/sunlessPrince.js. Solo, `think` runs him and hurts the hunter. On World 1 the
 * server runs him and hurts every hunter in the area; the client only shows the windups and the strikes (`darkPrinceState`).
 */
export const TYPES = new Set(['darkprince']);
/** The poses keep the blow's own time (src/entities/strokes.js). */
export const LEAD = 0;

export const DEFS = {
  // Level 160: above the Pirate King (hp 3200, dmg 13). Quicker than him, and his reach is longer.
  darkprince: { name: 'Prince Noctyr, the Dark Prince', hp: 3600, radius: 1.25, speed: 3.4, dmg: 14, gold: [1200, 1700], aggro: 30, build: buildSunlessPrince },
};

const PRINCE_FX = {
  spark: [NOCT.spark, NOCT.violet, 0xffffff],
  burst: [NOCT.coat, NOCT.silver, 0xffffff],
  death: [NOCT.coat, NOCT.silver, NOCT.shadow, NOCT.violet, 0xffffff],
  tele: NOCT.violet,
  accel: 8,
  accelFn: (m) => (m.state === 'shadowstep' ? 44 : m.state === 'rend' ? 24 : 8),
  knock: 0,
  stun: 0,
  plateY: 4.3,
  deathDur: 3.4,
  heavy: true,
  rage: 0.5,
  rageText: 'The Sun goes out!',
  slowmo: true,
  lift: 0,
  noLift: true,
};
export const FX = { darkprince: PRINCE_FX };

export const busy = (m) => DARK_PRINCE_STATES.has(m.state);
export const holdsWarn = (m) => DARK_PRINCE_STATES.has(m.state) && m.state.endsWith('wind');

const SK = DARK_PRINCE_SKILLS;
const SHADE = [NOCT.shadow, NOCT.shadowHi, 0x0a0612];
const LIGHT = [NOCT.violet, NOCT.violetHi, NOCT.violetDeep, 0xffffff];
const DUSK = [NOCT.shadow, NOCT.violetDeep, NOCT.violet, 0x05030a];
const rand = ([a, b]) => a + Math.random() * (b - a);
const raging = (m) => m.enraged || m.hp < m.maxHp / 2;
const lineSkill = (skill) => SK[skill]?.shape === 'line';

/** The ground he keeps to: the middle of the throne hall, or a ring round his post anywhere else. */
function ringOf(m) {
  const home = m.home || { x: m.x, z: m.z };
  return inSunlessCourt(home.x, home.z) ? SUNLESS_COURT.ring : { x: home.x, z: home.z, r: 10 };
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

/** The sabre coming down: a tall arc of violet light and a seam of shadow torn down the line. */
function rendFx(m) {
  const g = m.game;
  const s = SK.rend;
  const at = m.windAt || m;
  const fx = Math.sin(m.yaw);
  const fz = Math.cos(m.yaw);
  rupture(g, at.x, m.y, at.z, m.yaw, 2.4, s.l, HALL, { w: s.w * 0.6, secs: 0.12 });
  sfx(g, 170, 0.22, 'square', 0.13, -120);
  sfx(g, 60, 0.3, 'sawtooth', 0.1, -20);
  shakeNear(m, 0.35);
}

/** The turn: the blade leaves a full circle of violet light, and a dark crescent follows it out. */
function crescentFx(m) {
  const g = m.game;
  const s = SK.crescent;
  g.vfx.ring(m.x, m.y + 0.1, m.z, { r0: 1, r1: s.r, life: 0.45, color: NOCT.violetDeep, thick: 0.24 });
  gust(g, m.x, m.y, m.z, m.yaw, s.r, HALL, { wide: Math.PI, flip: -1, secs: 0.34 });
  sfx(g, 240, 0.4, 'triangle', 0.11, -160);
  shakeNear(m, 0.25);
}

/** Where the black sun is; a brain without a body has it where his left hand would be. */
const sunPoint = (m) => m.model?.parts?.orb?.getWorldPosition(new Vector3()) || bodyPoint(m, 2.4, 2.5, 0.6);

/** The lance: the black sun itself, a streak of shadow with a violet heart down the lane, and dark smoke where it left his hand. */
function lanceFx(m) {
  const g = m.game;
  const s = SK.lance;
  const at = m.windAt || m;
  const fx = Math.sin(m.yaw);
  const fz = Math.cos(m.yaw);
  const a = sunPoint(m);
  const b = { x: at.x + fx * s.l, y: m.y + 1.2, z: at.z + fz * s.l };
  g.vfx.streak(a, b, { color: NOCT.violetHi, width: 0.9, life: 0.18 });
  g.vfx.streak(a, b, { color: NOCT.violetDeep, width: 2.6, life: 0.26 });
  g.vfx.flash(a.x, a.y, a.z, NOCT.violet, 5, 0.22, 18);
  scatter(g, a.x, a.y, a.z, LIGHT, 20, 8, 0.12, 0.3, 0, 0.6);
  for (let k = 0; k < 4; k++) g.vfx.puff(a.x + fx * k * 0.7, a.y + 0.1 * k, a.z + fz * k * 0.7, fx * (1.4 - k * 0.2), 0.4, fz * (1.4 - k * 0.2), SHADE[k % 3], 1 + k * 0.2, 1.3);
  for (let k = 1; k <= 6; k++) scatter(g, at.x + fx * (s.l * k) / 6, m.y + 0.6, at.z + fz * (s.l * k) / 6, DUSK, 5, 3, 0.09, 0.45, 0, 1.6);
  sfx(g, 320, 0.35, 'triangle', 0.16, -220);
  sfx(g, 70, 0.4, 'sawtooth', 0.1, 20);
  shakeNear(m, 0.4);
}

/** He comes out of the shadow at the far end of the line: smoke where he went in, a cut of light where he came out. */
function stepFx(m) {
  const g = m.game;
  const s = SK.shadowstep;
  const at = m.windAt || m;
  const fx = Math.sin(m.yaw);
  const fz = Math.cos(m.yaw);
  for (let k = 0; k < 5; k++) g.vfx.puff(at.x + (k - 2) * 0.3, m.y + 0.6 + k * 0.5, at.z, 0, 0.9, 0, SHADE[k % 3], 1.5, 1.2);
  g.vfx.streak({ x: at.x, y: m.y + 1.6, z: at.z }, { x: at.x + fx * s.l, y: m.y + 1.6, z: at.z + fz * s.l }, { color: NOCT.violetDeep, width: 3, life: 0.3 });
  for (let k = 1; k <= 5; k++) scatter(g, at.x + fx * (s.l * k) / 5, m.y + 1, at.z + fz * (s.l * k) / 5, DUSK, 7, 3.4, 0.1, 0.5, 0, 2);
  sfx(g, 60, 0.6, 'sawtooth', 0.16, 60);
  sfx(g, 420, 0.25, 'triangle', 0.08, -300);
  shakeNear(m, 0.3);
}

/** The black sun's fire coming down all round the ring. */
function eclipseFx(m) {
  const g = m.game;
  const s = SK.eclipse;
  const at = m.windAt || m;
  const mid = (s.r0 + s.r) / 2;
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * TAU + 0.3;
    const r = mid + (k % 2 ? 1.8 : -1.6);
    const x = at.x + Math.cos(a) * r;
    const z = at.z + Math.sin(a) * r;
    g.vfx.streak({ x, y: m.y + 9, z }, { x, y: m.y + 0.2, z }, { color: k % 2 ? NOCT.violet : NOCT.violetDeep, width: 1.6, life: 0.28 });
    scatter(g, x, m.y + 0.4, z, LIGHT, 12, 6, 0.13, 0.5, 6, 4);
    if (k % 3 === 0) g.vfx.flash(x, m.y + 1, z, NOCT.violet, 4, 0.25, 14);
  }
  upheaval(g, at.x, m.y, at.z, s.r0, s.r, HALL, { n: 8 });
  g.vfx.ring(at.x, m.y + 0.1, at.z, { r0: s.r0, r1: s.r, life: 0.5, color: NOCT.violet, thick: 0.3 });
  sfx(g, 90, 0.5, 'square', 0.18, -40);
  sfx(g, 520, 0.4, 'triangle', 0.1, -380);
  shakeNear(m, 0.6);
}

/** The dark coming up out of the floor all round him. */
function nightfallFx(m) {
  const g = m.game;
  const s = SK.nightfall;
  const at = m.windAt || m;
  g.vfx.ring(at.x, m.y + 0.12, at.z, { r0: 0.6, r1: s.r, life: 0.7, color: NOCT.violetDeep, thick: 0.55 });
  g.vfx.ring(at.x, m.y + 0.2, at.z, { r0: 0.3, r1: s.r * 0.8, life: 0.9, color: NOCT.violetHi, thick: 0.2 });
  for (let k = 0; k < 16; k++) {
    const a = (k / 16) * TAU;
    const r = 2 + (k % 3) * 2.4;
    scatter(g, at.x + Math.cos(a) * r, m.y + 0.3, at.z + Math.sin(a) * r, DUSK, 10, 6.5, 0.14, 0.8, -2, 4.5);
  }
  shock(g, at.x, m.y + 0.06, at.z, NOCT.violet, s.r);
  g.vfx.flash(at.x, m.y + 1.6, at.z, NOCT.violetDeep, 4, 0.4, 18);
  sfx(g, 42, 1.0, 'sawtooth', 0.2, -10);
  sfx(g, 150, 0.5, 'square', 0.1, -90);
  shakeNear(m, 0.8);
}

function strikeFx(m, skill) {
  const g = m.game;
  if (!g || !SK[skill]) return;
  try {
    if (skill === 'rend') rendFx(m);
    else if (skill === 'crescent') crescentFx(m);
    else if (skill === 'lance') lanceFx(m);
    else if (skill === 'eclipse') eclipseFx(m);
    else if (skill === 'nightfall') nightfallFx(m);
    else if (skill === 'shadowstep') stepFx(m);
  } catch { /* node tests stub fx */ }
}

function windFx(m, skill) {
  const g = m.game;
  if (!g) return;
  const tone = { rend: [150, 0.4, 'sawtooth'], crescent: [220, 0.5, 'triangle'], lance: [480, 0.3, 'triangle'], shadowstep: [70, 0.7, 'sawtooth'], eclipse: [560, 0.9, 'triangle'], nightfall: [46, 1.1, 'sawtooth'] }[skill];
  if (tone) sfx(g, tone[0], tone[1], tone[2], 0.09, skill === 'eclipse' ? 200 : -40);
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
  if (!darkPrinceSkillHits(skill, x, z, m.yaw, P.pos.x, P.pos.z)) return;
  const dx = P.pos.x - x;
  const dz = P.pos.z - z;
  const d = Math.hypot(dx, dz) || 1;
  const k = s.knock * 0.6;
  if (lineSkill(skill)) P.knock.set(Math.sin(m.yaw) * k, 0, Math.cos(m.yaw) * k);
  else P.knock.set((dx / d) * k, 0, (dz / d) * k);
}

/**
 * A World 1 state change from the server: mark the windup on the floor, or show the strike landing and push the
 * hunter back if they were in it.
 */
export function darkPrinceState(m, state) {
  const skill = state.endsWith('wind') ? state.slice(0, -4) : null;
  if (skill && SK[skill]) {
    m.atk = skill;
    const rage = raging(m) ? DARK_PRINCE_RAGE : 1;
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
export const serverState = darkPrinceState;

/** The solo brain. Returns the move this frame, like the other brains. */
export function think(m, dt, { g, P, dist, sees, toP }) {
  let mvx = 0;
  let mvz = 0;
  const rage = m.enraged ? DARK_PRINCE_RAGE : 1;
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
    const skill = m.skillCd <= 0 && facing && huntIn ? pickDarkPrinceSkill(dist, Math.random(), m.lastSkill, !!m.enraged) : null;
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
      if (Math.abs(P.pos.y - m.y) <= 4 && darkPrinceSkillHits(skill, m.x, m.z, m.yaw, P.pos.x, P.pos.z)) {
        // The lines throw a hunter down their length; the rest away from him.
        const back = lineSkill(skill) ? 3 : 0;
        P.hurt(s.dmg, m.x - Math.sin(m.yaw) * back, m.z - Math.cos(m.yaw) * back, s.knock);
      }
    }
  } else if (SK[st]) {
    const s = SK[st];
    // The rend and the shadowstep carry him forward (never out of the ring: the target was worked out inside it).
    if (m.lungeTo && m.t < s.strike * (st === 'shadowstep' ? 0.85 : 0.4)) {
      const k = st === 'shadowstep' ? 6 : 10;
      mvx = (m.lungeTo.x - m.x) * k;
      mvz = (m.lungeTo.z - m.z) * k;
    }
    if (m.t > s.strike) {
      m.state = 'recover';
      m.t = 0;
      m.lungeTo = null;
      m.skillCd = rand(m.enraged ? DARK_PRINCE_COOLDOWN.enraged : DARK_PRINCE_COOLDOWN.calm);
    }
  } else if (st === 'recover') {
    if (m.t > 0.5 / rage) m.state = 'chase';
  } else m.state = 'chase';
  // Keep to his ground: a step that would leave the ring is not taken (a step back toward it always is).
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
  const rage = raging(m) ? DARK_PRINCE_RAGE : 1;
  const wind = DARK_PRINCE_STATES.has(st) && st.endsWith('wind') ? st.slice(0, -4) : null;
  const hit = !wind && SK[st] ? st : null;
  const name = wind || hit || (st === 'recover' && PRINCE_KIND.blows[m.atk] ? m.atk : null);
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
  // The sabre goes into the floor and stands in it while the dark comes up; and he crosses the hall at his full height.
  m.model.fighter.weapon.sunk = way?.name === 'nightfall' ? 0.5 * ramp(-0.1, 0.02, way.s) * (1 - ramp(0.8, 1.15, way.s)) : 0;
  m.model.walk.give = way?.name === 'shadowstep' ? 0.3 : 1;
  poseMan(m, dt, { t, hk, look: lookSm, s: way ? way.s : null, wind: way?.wind, blow: way?.name, track: (stand) => rigPose(m, stand) });

  // Going to shadow: he is all but gone for the middle of the shadowstep, and whole again as the cut lands.
  const veil = hit === 'shadowstep' ? Math.sin(clamp(bt / SK.shadowstep.strike * 1.25, 0, 1) * Math.PI) : 0;
  m.model.root.scale.set(1 - veil * 0.72, 1 - veil * 0.08, 1 + veil * 0.3);

  // Motes of violet light gather round the ring while the black sun hangs; the dark wells up under him.
  if (wind === 'eclipse' && g) {
    safe(() => {
      const s = SK.eclipse;
      for (const { R } of monsterEvents(m, 'mote', 26)) {
        const a = R() * TAU;
        const r = s.r0 + R() * (s.r - s.r0);
        const at = m.windAt || m;
        g.fx.emit(at.x + Math.cos(a) * r, m.y + 6 + R() * 3, at.z + Math.sin(a) * r, 0, -(3 + R() * 3), 0, LIGHT[(R() * 4) | 0], 0.07, 0.4, 0);
      }
    });
  }
  if (wind === 'nightfall' && g) {
    safe(() => {
      for (const { R } of monsterEvents(m, 'well', 30)) {
        const a = R() * TAU;
        const r = R() * SK.nightfall.r * wk;
        g.fx.emit(m.x + Math.cos(a) * r, m.y + 0.1, m.z + Math.sin(a) * r, 0, 1.2 + R() * 1.6, 0, DUSK[(R() * 4) | 0], 0.1, 0.6, -0.4);
      }
    });
  }
  if (hit === 'shadowstep' && g) {
    safe(() => {
      for (const { R } of monsterEvents(m, 'trail', 40)) g.fx.emit(m.x + (R() - 0.5) * 1.2, m.y + 0.4 + R() * 2.8, m.z + (R() - 0.5) * 1.2, 0, 0.5, 0, DUSK[(R() * 4) | 0], 0.11, 0.5, -0.3);
    });
  }
  if (enraged && g && (st === 'chase' || wind || hit)) {
    safe(() => {
      for (const { R } of monsterEvents(m, 'drip', 9)) g.fx.emit(m.x + (R() - 0.5) * 1.4, m.y + 0.6 + R() * 2.6, m.z + (R() - 0.5) * 1.4, 0, 0.7, 0, DUSK[(R() * 4) | 0], 0.08, 0.7, -0.5);
    });
  }

  // Windups flare violet through his coat; once the dark is in him he smoulders a deep violet between them.
  if (m.flash <= 0) {
    if (wind) {
      const k = 0.03 + wk * 0.05 + Math.sin(t * 30) * 0.012;
      m.model.mat.emissive.setRGB(k * 0.7, k * 0.2, k * 1.4);
    } else if (enraged) m.model.mat.emissive.setRGB(0.014 + Math.sin(t * 5) * 0.004, 0.002, 0.034 + Math.sin(t * 5) * 0.008);
    else m.model.mat.emissive.setRGB(0, 0, 0);
  }

  return { rootY: 0, level: true, spin: way?.name === 'crescent' ? whirl(way.s) : 0 };
}

/** The black sun goes out over his hand; he goes down on his knees, the sabre falls, and he pitches forward before his throne with the crown rolling away from him. */
export function dead(m, dt, c) {
  const o = m.obj;
  const g = m.game;
  const fl = c.fl || m;
  o.position.set(m.x, m.y, m.z);
  o.rotation.set(0, m.yaw, 0);
  m.model.root.scale.setScalar(1);
  fallMan(m, dt, c.u, m.deadSide || 1);
  m.model.mat.emissive.setRGB(0, 0, 0);
  if (!fl.princeKnees && c.u > 0.75) {
    fl.princeKnees = true;
    safe(() => {
      g.fx.dust(m.x, m.y, m.z, 6, 1.8, NOCT.shadowHi);
      sfx(g, 70, 0.4, 'square', 0.14, -30);
    });
  }
  if (!fl.princeFell && c.u > PRINCE_KIND.fall.down) {
    fl.princeFell = true;
    safe(() => {
      const at = bodyPoint(m, 2.2, 0);
      shock(g, at.x, m.y + 0.05, at.z, NOCT.violet, 3.4);
      scatter(g, at.x, m.y + 0.5, at.z, [NOCT.silver, NOCT.violet, 0xffffff], 26, 5, 0.12, 1.0, 9, 4);
      g.shake(0.5);
      g.punch?.(0.3);
      sfx(g, 44, 0.8, 'square', 0.18, -15);
    });
  }
  const k3 = c.dissolve(2.4, 0.9, PRINCE_FX.death, 7);
  o.scale.setScalar(c.bs * (1 - k3 * k3));
}
