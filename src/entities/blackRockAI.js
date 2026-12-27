import { clamp } from '../engine/voxel.js';
import { BLACK_ROCK_COOLDOWN, BLACK_ROCK_RAGE, BLACK_ROCK_RING, BLACK_ROCK_SCALE, BLACK_ROCK_SKILLS, BLACK_ROCK_STATES, EMBER, blackRockBlastAt, blackRockLines, blackRockSkillHits, inBlackDelve, pickBlackRockSkill } from '../data/blackRock.js';
import { TAU, angDiff, stateClock } from './beastMove.js';
import { monsterEvents } from './monsterDice.js';
import { KING_KIND, buildBlackRock, kingTrack } from './blackRock.js';
import { TORN } from './tornBlock.js';
import { fallMan, poseMan } from './man.js';
import { blowTime, worldBlow } from './blow.js';
import { rigPose } from './bossSpecials.js';
import { attackClock } from './strokes.js';
import { crater, gust, rupture, scatter, shock, upheaval } from './impactFx.js';

/** The floor of his hall: slag and forge stone, with fire under it. */
const FORGE = { chips: [0x3a3230, 0x554a44, 0x2a2422], dust: 0x6c625a, hot: EMBER.fire };

/**
 * Black Rock, the Dark Dwarf King, before his throne at the end of the Blackrock Delve. He keeps to the middle of
 * the throne hall (BLACK_ROCK_RING) and strikes with attacks that hit everyone in their area at once
 * (src/data/blackRock.js): the warhammer comes down on the floor a stride ahead (hammerfall), goes round in a flat
 * arc before him (sweep), he puts his shoulder down and runs a line (rush), tears a block out of the floor and
 * throws it far down the hall (boulder), and stamps so the floor heaves in a ring (quake). Below half health the
 * mountain wakes in him: windups are shorter and he can drive the hammer's spike into the floor so three cracks of
 * fire run out across the hall (fissures).
 *
 * His body and the way he swings are in src/entities/blackRock.js. Solo,
 * `think` runs him and hurts the hunter. On World 1 the server runs him and hurts every hunter in the area; the
 * client only shows the windups and the strikes (`blackRockState`).
 */
export const TYPES = new Set(['blackrockking']);
/** The poses keep the blow's own time (src/entities/strokes.js). */
export const LEAD = 0;

export const DEFS = {
  // Level 180: above the Dark Prince (hp 3600, dmg 14). Slower than him, and every blow is heavier.
  blackrockking: { name: 'Black Rock, the Dark Dwarf King', hp: 4000, radius: 1.45, speed: 3.0, dmg: 15, gold: [1400, 1900], aggro: 30, build: buildBlackRock },
};

const KING_FX = {
  spark: [EMBER.spark, EMBER.fire, 0xffffff],
  burst: [EMBER.soot, EMBER.iron, EMBER.fire],
  death: [EMBER.soot, EMBER.rock, EMBER.iron, EMBER.fire, 0xffffff],
  tele: EMBER.fire,
  accel: 7,
  accelFn: (m) => (m.state === 'rush' ? 40 : 7),
  knock: 0,
  stun: 0,
  plateY: 3.7,
  deathDur: 3.4,
  heavy: true,
  rage: 0.5,
  rageText: 'The Mountain Wakes!',
  slowmo: true,
  lift: 0,
  noLift: true,
};
export const FX = { blackrockking: KING_FX };

export const busy = (m) => BLACK_ROCK_STATES.has(m.state);
export const holdsWarn = (m) => BLACK_ROCK_STATES.has(m.state) && m.state.endsWith('wind');

const SK = BLACK_ROCK_SKILLS;
const SCALE = BLACK_ROCK_SCALE;
const FIRE = [EMBER.fire, EMBER.fireHi, EMBER.fireDeep, 0xffffff];
const STONE = [EMBER.rock, EMBER.rockHi, EMBER.soot, 0x0e0c10];
const SLAG = [EMBER.rock, EMBER.fireDeep, EMBER.fire, EMBER.soot];
const rand = ([a, b]) => a + Math.random() * (b - a);
const raging = (m) => m.enraged || m.hp < m.maxHp / 2;
const lineSkill = (skill) => SK[skill]?.shape === 'line' || SK[skill]?.shape === 'fan';

/** The ground he keeps to: the middle of the throne hall, or a ring round his post anywhere else. */
function ringOf(m) {
  const home = m.home || { x: m.x, z: m.z };
  return inBlackDelve(home.x, home.z) ? BLACK_ROCK_RING : { x: home.x, z: home.z, r: 10 };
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

/** The fissures' two outer cracks are marks of their own; they go when the windup does. */
function dropMarks(m) {
  for (const k of m.sideMarks || []) if (k.slot.owner === m) m.game?.fx?.cancelTelegraph?.(k.slot);
  m.sideMarks = null;
}

/**
 * Keeps an attack's marks where the attack will land: the circle of the hammerfall and the boulder lies out ahead
 * of him, not under him, and the fissures' outer cracks fan out either side of the middle one.
 */
function placeMarks(m, skill) {
  const s = SK[skill];
  const g = m.game;
  if (!s || !g) return;
  const gy = (g.world?.heightAt?.(m.x, m.z) ?? m.y) + 0.1;
  if (s.shape === 'blast' && m.teleSlot?.owner === m && m.teleSlot.active) {
    const c = blackRockBlastAt(skill, m.x, m.z, m.yaw);
    m.teleSlot.mesh.position.set(c.x, gy, c.z);
  }
  for (const k of m.sideMarks || []) {
    if (k.slot.owner !== m || !k.slot.active) continue;
    const yaw = m.yaw + k.side * s.spread;
    k.slot.mesh.position.set(m.x + Math.sin(yaw) * s.l * 0.5, gy, m.z + Math.cos(yaw) * s.l * 0.5);
    k.slot.mesh.rotation.y = yaw;
  }
}

function telegraph(m, skill, dur) {
  const s = SK[skill];
  if (!s) return;
  m.windAt = { x: m.x, z: m.z, yaw: m.yaw };
  dropMarks(m);
  if (s.shape === 'ring') m.warn('ring', s.r, s.r0, dur, true);
  else if (s.shape === 'line') m.warn('line', s.w, s.l, dur);
  else if (s.shape === 'blast') {
    m.warn('circle', s.r, s.r, dur, true);
    // A mark that is not kept under his feet (src/entities/monsters.js placeWarn): placeMarks keeps it ahead of him.
    m.teleKind = 'dive';
  } else if (s.shape === 'fan') {
    m.warn('line', s.w, s.l, dur);
    const fx = m.game?.fx;
    if (fx?.telegraph) {
      m.sideMarks = [-1, 1].map((side) => {
        const slot = fx.telegraph(m.x, m.y, m.z, m.yaw + side * s.spread, 'line', s.w, s.l, KING_FX.tele, dur);
        slot.owner = m;
        return { slot, side };
      });
    }
  }
  placeMarks(m, skill);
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
/** Where he stood and faced as he wound up: the server may already have carried him on by the time a strike shows. */
const stance = (m) => m.windAt || { x: m.x, z: m.z, yaw: m.yaw };

/** The hammer lands: the floor breaks under it, stone flies and fire shows in the cracks. */
function hammerfallFx(m) {
  const g = m.game;
  const s = SK.hammerfall;
  const at = stance(m);
  const c = blackRockBlastAt('hammerfall', at.x, at.z, at.yaw);
  shock(g, c.x, m.y + 0.05, c.z, EMBER.fire, s.r);
  g.vfx.ring(c.x, m.y + 0.12, c.z, { r0: 0.5, r1: s.r, life: 0.4, color: EMBER.fireHi, thick: 0.3 });
  scatter(g, c.x, m.y + 0.3, c.z, STONE, 26, 7, 0.16, 0.9, 14, 6);
  scatter(g, c.x, m.y + 0.3, c.z, FIRE, 16, 5, 0.1, 0.5, 4, 3);
  crater(g, c.x, m.y, c.z, s.r, FORGE);
  g.vfx.flash(c.x, m.y + 1, c.z, EMBER.fire, 5, 0.25, 16);
  sfx(g, 52, 0.5, 'square', 0.2, -25);
  sfx(g, 140, 0.2, 'sawtooth', 0.12, -90);
  shakeNear(m, 0.7);
}

/** The flat arc: a broad band of forge light across his front, and grit thrown off the floor under it. */
function sweepFx(m) {
  const g = m.game;
  const s = SK.sweep;
  const at = stance(m);
  gust(g, at.x, m.y, at.z, at.yaw, s.l, FORGE, { flip: -1 });
  sfx(g, 110, 0.35, 'sawtooth', 0.14, -70);
  shakeNear(m, 0.35);
}

/** The rush: dust and sparks down the line he ran, and a wall of grit where he pulls up. */
function rushFx(m) {
  const g = m.game;
  const s = SK.rush;
  const at = stance(m);
  const fx = Math.sin(at.yaw);
  const fz = Math.cos(at.yaw);
  for (let k = 0; k <= 6; k++) {
    const d = (k / 6) * s.l;
    g.fx.dust(at.x + fx * d, m.y, at.z + fz * d, 4, 1.8, EMBER.rockHi);
    if (k % 2 === 0) scatter(g, at.x + fx * d, m.y + 0.3, at.z + fz * d, FIRE, 6, 4, 0.08, 0.35, 6, 2);
  }
  g.vfx.streak({ x: at.x, y: m.y + 1.4, z: at.z }, { x: at.x + fx * s.l, y: m.y + 1.4, z: at.z + fz * s.l }, { color: EMBER.fireDeep, width: 3.2, life: 0.28 });
  sfx(g, 70, 0.5, 'sawtooth', 0.16, 40);
  sfx(g, 200, 0.2, 'square', 0.08, -120);
  shakeNear(m, 0.45);
}

/** The block lands and breaks apart: stone, fire and a ring of dust. */
function boulderFx(m) {
  const g = m.game;
  const s = SK.boulder;
  const at = stance(m);
  const c = blackRockBlastAt('boulder', at.x, at.z, at.yaw);
  shock(g, c.x, m.y + 0.05, c.z, EMBER.fire, s.r);
  g.vfx.ring(c.x, m.y + 0.12, c.z, { r0: 0.6, r1: s.r, life: 0.45, color: EMBER.fire, thick: 0.3 });
  scatter(g, c.x, m.y + 0.5, c.z, STONE, 34, 8, 0.2, 1.0, 15, 7);
  scatter(g, c.x, m.y + 0.5, c.z, FIRE, 18, 6, 0.1, 0.5, 3, 3);
  for (let k = 0; k < 6; k++) g.fx.dust(c.x + Math.cos(k) * s.r * 0.6, m.y, c.z + Math.sin(k) * s.r * 0.6, 3, 1.6, EMBER.rockHi);
  crater(g, c.x, m.y, c.z, s.r, FORGE);
  g.vfx.flash(c.x, m.y + 1, c.z, EMBER.fire, 5, 0.25, 18);
  sfx(g, 46, 0.6, 'square', 0.2, -20);
  sfx(g, 180, 0.25, 'sawtooth', 0.1, -120);
  shakeNear(m, 0.65);
}

/** The stamp: the floor heaves in a ring round him and stone jumps all along it. */
function quakeFx(m) {
  const g = m.game;
  const s = SK.quake;
  const at = stance(m);
  const mid = (s.r0 + s.r) / 2;
  g.vfx.ring(at.x, m.y + 0.1, at.z, { r0: s.r0, r1: s.r, life: 0.55, color: EMBER.fire, thick: 0.34 });
  shock(g, at.x, m.y + 0.05, at.z, EMBER.fireDeep, s.r);
  upheaval(g, at.x, m.y, at.z, s.r0, s.r, FORGE);
  sfx(g, 40, 0.8, 'square', 0.22, -12);
  sfx(g, 90, 0.4, 'sawtooth', 0.12, -40);
  shakeNear(m, 0.8);
}

/** Three cracks of fire run out from the hammer's spike. */
function fissuresFx(m) {
  const g = m.game;
  const s = SK.fissures;
  const at = stance(m);
  for (const yaw of blackRockLines('fissures', at.yaw)) {
    const fx = Math.sin(yaw);
    const fz = Math.cos(yaw);
    g.vfx.streak({ x: at.x, y: m.y + 0.3, z: at.z }, { x: at.x + fx * s.l, y: m.y + 0.3, z: at.z + fz * s.l }, { color: EMBER.fireHi, width: 1.2, life: 0.3 });
    g.vfx.streak({ x: at.x, y: m.y + 0.25, z: at.z }, { x: at.x + fx * s.l, y: m.y + 0.25, z: at.z + fz * s.l }, { color: EMBER.fireDeep, width: 3.4, life: 0.5 });
    rupture(g, at.x, m.y, at.z, yaw, 1.2, s.l, FORGE, { w: s.w * 0.62, secs: 0.24 });
  }
  shock(g, at.x, m.y + 0.05, at.z, EMBER.fire, 4);
  g.vfx.flash(at.x, m.y + 1.2, at.z, EMBER.fire, 6, 0.4, 22);
  sfx(g, 38, 1.0, 'sawtooth', 0.22, -8);
  sfx(g, 160, 0.5, 'square', 0.12, -100);
  shakeNear(m, 0.9);
}

function strikeFx(m, skill) {
  const g = m.game;
  if (!g || !SK[skill]) return;
  try {
    if (skill === 'hammerfall') hammerfallFx(m);
    else if (skill === 'sweep') sweepFx(m);
    else if (skill === 'rush') rushFx(m);
    else if (skill === 'boulder') boulderFx(m);
    else if (skill === 'quake') quakeFx(m);
    else if (skill === 'fissures') fissuresFx(m);
  } catch { /* node tests stub fx */ }
}

function windFx(m, skill) {
  const g = m.game;
  if (!g) return;
  const tone = { hammerfall: [120, 0.5, 'sawtooth'], sweep: [150, 0.4, 'sawtooth'], rush: [80, 0.6, 'sawtooth'], boulder: [60, 0.8, 'square'], quake: [50, 0.9, 'sawtooth'], fissures: [44, 1.1, 'sawtooth'] }[skill];
  if (tone) sfx(g, tone[0], tone[1], tone[2], 0.1, -30);
}

/** The local hunter is pushed back by an attack the World 1 server landed. */
function shove(m, skill) {
  const P = m.game?.player;
  const s = SK[skill];
  if (!P || P.dead || !s || !P.knock) return;
  if (Math.abs(P.pos.y - m.y) > 4) return;
  // Judged from where he stood as he wound up (the server may already have carried him forward).
  const at = stance(m);
  if (!blackRockSkillHits(skill, at.x, at.z, at.yaw, P.pos.x, P.pos.z)) return;
  const k = s.knock * 0.6;
  if (lineSkill(skill)) return void P.knock.set(Math.sin(at.yaw) * k, 0, Math.cos(at.yaw) * k);
  // The rest throw a hunter away from where the blow landed.
  const c = s.shape === 'blast' ? blackRockBlastAt(skill, at.x, at.z, at.yaw) : at;
  const dx = P.pos.x - c.x;
  const dz = P.pos.z - c.z;
  const d = Math.hypot(dx, dz) || 1;
  P.knock.set((dx / d) * k, 0, (dz / d) * k);
}

/**
 * A World 1 state change from the server: mark the windup on the floor, or show the strike landing and push the
 * hunter back if they were in it.
 */
export function blackRockState(m, state) {
  const skill = state.endsWith('wind') ? state.slice(0, -4) : null;
  if (skill && SK[skill]) {
    m.atk = skill;
    const rage = raging(m) ? BLACK_ROCK_RAGE : 1;
    telegraph(m, skill, SK[skill].wind / rage);
    windFx(m, skill);
  } else if (SK[state]) {
    m.atk = state;
    m.clearWarn();
    dropMarks(m);
    if (!m.windAt) m.windAt = { x: m.x, z: m.z, yaw: m.yaw };
    strikeFx(m, state);
    shove(m, state);
  } else dropMarks(m);
}
export const serverState = blackRockState;

/** The solo brain. Returns the move this frame, like the other brains. */
export function think(m, dt, { g, P, dist, sees, toP }) {
  let mvx = 0;
  let mvz = 0;
  const rage = m.enraged ? BLACK_ROCK_RAGE : 1;
  const R = ringOf(m);
  const home = m.home || R;
  m.skillCd = (m.skillCd ?? 1.2) - dt;

  const toward = (tx, tz, speed, stop) => {
    const ddx = tx - m.x;
    const ddz = tz - m.z;
    const d = Math.hypot(ddx, ddz);
    if (d <= stop) return;
    m.yaw += angDiff(m.yaw, Math.atan2(ddx, ddz)) * Math.min(1, dt * 3.5);
    const k = clamp(1 - Math.abs(angDiff(m.yaw, Math.atan2(ddx, ddz))) / 1.2, 0, 1);
    mvx = Math.sin(m.yaw) * speed * k;
    mvz = Math.cos(m.yaw) * speed * k;
  };
  const huntIn = Math.hypot(P.pos.x - R.x, P.pos.z - R.z) < R.r + 4;
  const st = m.state;
  if (st === 'idle' || st === 'wander') {
    if (sees) {
      m.state = 'chase';
      sfx(g, 70, 0.8, 'sawtooth', 0.12, -20);
    } else toward(home.x, home.z, m.def.speed * 0.5, 0.6);
  } else if (st === 'chase') {
    if (!sees && dist > m.def.aggro * 1.4) m.state = 'idle';
    m.yaw += angDiff(m.yaw, toP) * Math.min(1, dt * 3.5);
    const facing = Math.abs(angDiff(m.yaw, toP)) < 0.5;
    const skill = m.skillCd <= 0 && facing && huntIn ? pickBlackRockSkill(dist, Math.random(), m.lastSkill, !!m.enraged) : null;
    if (skill) {
      m.state = `${skill}wind`;
      m.atk = skill;
      m.lastSkill = skill;
      m.t = 0;
      m.yaw = toP;
      telegraph(m, skill, SK[skill].wind / rage);
      windFx(m, skill);
    } else if (huntIn) toward(P.pos.x, P.pos.z, m.def.speed * (m.enraged ? 1.25 : 1), 3.2);
    else toward(home.x, home.z, m.def.speed * 0.7, 0.6);
  } else if (st.endsWith('wind') && SK[st.slice(0, -4)]) {
    const skill = st.slice(0, -4);
    const s = SK[skill];
    if (m.t > s.wind / rage) {
      m.state = skill;
      m.t = 0;
      m.clearWarn();
      dropMarks(m);
      m.lungeTo = s.lunge ? lungeTo(m, s.lunge, R) : null;
      strikeFx(m, skill);
      if (Math.abs(P.pos.y - m.y) <= 4 && blackRockSkillHits(skill, m.x, m.z, m.yaw, P.pos.x, P.pos.z)) {
        // The lines throw a hunter down their length; the rest away from where the blow landed.
        const c = s.shape === 'blast' ? blackRockBlastAt(skill, m.x, m.z, m.yaw) : m;
        const back = lineSkill(skill) ? 3 : 0;
        P.hurt(s.dmg, c.x - Math.sin(m.yaw) * back, c.z - Math.cos(m.yaw) * back, s.knock);
      }
    }
  } else if (SK[st]) {
    const s = SK[st];
    // The rush carries him forward (never out of the ring: the target was worked out inside it).
    if (m.lungeTo && m.t < s.strike * 0.8) {
      mvx = (m.lungeTo.x - m.x) * 6;
      mvz = (m.lungeTo.z - m.z) * 6;
    }
    if (m.t > s.strike) {
      m.state = 'recover';
      m.t = 0;
      m.lungeTo = null;
      m.skillCd = rand(m.enraged ? BLACK_ROCK_COOLDOWN.enraged : BLACK_ROCK_COOLDOWN.calm);
    }
  } else if (st === 'recover') {
    if (m.t > 0.55 / rage) m.state = 'chase';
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

/** The attack he is in, if any: { name, s: seconds from its landing (below zero in the windup), wind, up: how far through the windup }. */
function attackOf(m, bt) {
  const st = m.state;
  const rage = raging(m) ? BLACK_ROCK_RAGE : 1;
  const wind = BLACK_ROCK_STATES.has(st) && st.endsWith('wind') ? st.slice(0, -4) : null;
  const hit = !wind && SK[st] ? st : null;
  const name = wind || hit || (st === 'recover' && KING_KIND.blows[m.atk] ? m.atk : null);
  if (!name) return null;
  // His blow keeps World 1's time (src/entities/strokes.js): the hammer is on the floor as it lands.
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
  if (wind) placeMarks(m, wind);
  else if (m.sideMarks) dropMarks(m);
  // He covers the length of the hall faster than legs like his can: his boots skid.
  m.model.walk.give = way?.name === 'rush' ? 0.3 : 1;
  m.throwTo = SK.boulder.off / (m.baseScale || SCALE);
  poseMan(m, dt, { t, hk, look: lookSm, s: way ? way.s : null, wind: way?.wind, blow: way?.name, track: (stand) => rigPose(m, stand) || (way && kingTrack(stand, way.s, way.wind, way.name)) });

  if (g) {
    // Grit jumps off the floor where the hammerfall and the boulder will land; fire shows along the fissures.
    if (wind === 'hammerfall' || wind === 'boulder') {
      safe(() => {
        const s = SK[wind];
        const at = blackRockBlastAt(wind, m.x, m.z, m.yaw);
        for (const { R } of monsterEvents(m, 'grit', 18)) {
          const a = R() * TAU;
          const r = R() * s.r;
          g.fx.emit(at.x + Math.cos(a) * r, m.y + 0.1, at.z + Math.sin(a) * r, 0, 1 + R() * 1.4, 0, STONE[(R() * 4) | 0], 0.08, 0.4, -3);
        }
      });
    }
    if (wind === 'boulder' && wk < TORN) {
      safe(() => {
        const at = bodyPoint(m, 1.2, 0.2, 0.8);
        for (const { R } of monsterEvents(m, 'tear', 30)) g.fx.emit(at.x + (R() - 0.5), at.y, at.z + (R() - 0.5), (R() - 0.5) * 3, 2 + R() * 3, (R() - 0.5) * 3, SLAG[(R() * 4) | 0], 0.11, 0.6, -9);
      });
    }
    if (wind === 'quake') {
      safe(() => {
        const s = SK.quake;
        for (const { R } of monsterEvents(m, 'shiver', 26)) {
          const a = R() * TAU;
          const r = s.r0 + R() * (s.r - s.r0);
          g.fx.emit(m.x + Math.cos(a) * r, m.y + 0.1, m.z + Math.sin(a) * r, 0, 0.8 + R() * 1.2, 0, STONE[(R() * 4) | 0], 0.08, 0.4, -3);
        }
      });
    }
    if (wind === 'fissures') {
      safe(() => {
        const s = SK.fissures;
        for (const { R } of monsterEvents(m, 'seam', 36)) {
          const yaw = blackRockLines('fissures', m.yaw)[(R() * 3) | 0];
          const d = R() * s.l * wk;
          g.fx.emit(m.x + Math.sin(yaw) * d, m.y + 0.1, m.z + Math.cos(yaw) * d, 0, 1.4 + R() * 2, 0, FIRE[(R() * 4) | 0], 0.09, 0.5, -0.6);
        }
      });
    }
    if (hit === 'rush') {
      safe(() => {
        for (const { R } of monsterEvents(m, 'trail', 40)) g.fx.emit(m.x + (R() - 0.5) * 1.6, m.y + 0.1 + R() * 0.5, m.z + (R() - 0.5) * 1.6, 0, 1.2, 0, STONE[(R() * 4) | 0], 0.12, 0.5, -1);
      });
    }
    if (enraged && (st === 'chase' || wind || hit)) {
      safe(() => {
        for (const { R } of monsterEvents(m, 'cinder', 10)) g.fx.emit(m.x + (R() - 0.5) * 1.8, m.y + 0.5 + R() * 2.6, m.z + (R() - 0.5) * 1.8, 0, 1.2 + R(), 0, FIRE[(R() * 4) | 0], 0.07, 0.8, -0.8);
      });
    }
  }

  // A windup shows through his iron like a forge through its door; once the mountain wakes he smoulders between them.
  if (m.flash <= 0) {
    if (wind) {
      const k = 0.03 + wk * 0.05 + Math.sin(t * 30) * 0.012;
      m.model.mat.emissive.setRGB(k * 1.3, k * 0.42, 0);
    } else if (enraged) m.model.mat.emissive.setRGB(0.026 + Math.sin(t * 5) * 0.008, 0.007 + Math.sin(t * 5) * 0.002, 0);
    else m.model.mat.emissive.setRGB(0, 0, 0);
  }

  return { rootY: 0, level: true };
}

/** He stands his hammer on the floor and sinks behind it onto his knees; the fire goes out of him, the haft slips from his hands, and he falls like a wall. */
export function dead(m, dt, c) {
  const o = m.obj;
  const g = m.game;
  const fl = c.fl || m;
  dropMarks(m);
  o.position.set(m.x, m.y, m.z);
  o.rotation.set(0, m.yaw, 0);
  fallMan(m, dt, c.u, m.deadSide || 1);
  m.model.mat.emissive.setRGB(0, 0, 0);
  if (!fl.kingKnees && c.u > KING_KIND.fall.knees - 0.1) {
    fl.kingKnees = true;
    safe(() => {
      g.fx.dust(m.x, m.y, m.z, 8, 2, EMBER.rockHi);
      sfx(g, 60, 0.4, 'square', 0.16, -25);
    });
  }
  if (!fl.kingFell && c.u > KING_KIND.fall.down) {
    fl.kingFell = true;
    safe(() => {
      const at = bodyPoint(m, 2.2, 0);
      shock(g, at.x, m.y + 0.05, at.z, EMBER.fire, 3.8);
      scatter(g, at.x, m.y + 0.5, at.z, [EMBER.iron, EMBER.fire, 0xffffff], 28, 5, 0.13, 1.0, 9, 4);
      g.shake(0.6);
      g.punch?.(0.3);
      sfx(g, 40, 0.9, 'square', 0.2, -12);
    });
  }
  const k3 = c.dissolve(2.4, 0.9, KING_FX.death, 7);
  o.scale.setScalar(c.bs * (1 - k3 * k3));
}
