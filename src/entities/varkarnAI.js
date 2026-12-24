import { clamp } from '../engine/voxel.js';
import { VARK, VARKARN_COOLDOWN, VARKARN_RAGE, VARKARN_REGROW, VARKARN_SKILLS, VARKARN_STATES, pickVarkarnSkill, varkarnSkillHits } from '../data/varkarn.js';
import { VARKARN_DEN, inVarkarnDen } from '../data/varkarnDen.js';
import { TAU, angDiff, ease3 } from './beastMove.js';
import { monsterEvents } from './monsterDice.js';
import { crater, gust, rupture, scatter, shock, upheaval } from './impactFx.js';
import { soilOf } from './strikeFx.js';

/**
 * Varkarn the Unbreakable, in the Ironhide Hollow. It keeps to the vault floor (VARKARN_DEN.ring) and fights
 * with four attacks that hit everyone in their area at once (src/data/varkarn.js): a tusk thrust down a line
 * ahead of it (gore), a whip of its armoured trunk all the way round (trunk), a long thundering rush (charge)
 * and a rearing stomp that shakes the whole hollow (quake). Each is marked on the ground while it winds up.
 * Below half health it is enraged: faster windups, barely a pause between attacks. Its plates regrow: leave
 * it alone for VARKARN_REGROW.after seconds and its health climbs back.
 *
 * Solo, `varkarnThink` runs it and hurts the hunter. On World 1 the server runs it and hurts every hunter in
 * the area; the client only shows the windups and the strikes (`varkarnState`).
 */
const AMBER = 0xffa030;
const DUST = 0xc9a86a;
const TUSK = VARK.tuskHi;

export const FX = {
  spark: [VARK.goldHi, VARK.tuskHi, 0xffffff],
  burst: [VARK.plate, VARK.gold, VARK.plateHi],
  death: [VARK.plate, VARK.plateLo, VARK.gold, VARK.tusk, VARK.crystal],
  tele: AMBER,
  accel: 5,
  accelFn: (m) => (m.state === 'charge' || m.state === 'gore' ? 40 : 5),
  knock: 0,
  stun: 0,
  plateY: 9,
  deathDur: 3.8,
  heavy: true,
  rage: 0.5,
  rageText: 'The Ironhide rages!',
  slowmo: true,
  lift: 0,
};

/** How far the rush carries it during the `charge` strike, and the tusk thrust's short lunge. */
export const CHARGE_RUN = 12;
export const GORE_LUNGE = 1.6;

export const busy = (m) => VARKARN_STATES.has(m.state);
export const holdsWarn = (m) => VARKARN_STATES.has(m.state) && m.state.endsWith('wind');

const rand = ([a, b]) => a + Math.random() * (b - a);

/** The ground it keeps to: the vault's ring in the hollow, or a ring round its post anywhere else. */
function ringOf(m) {
  const home = m.home || { x: m.x, z: m.z };
  return inVarkarnDen(home.x, home.z) ? VARKARN_DEN.ring : { x: home.x, z: home.z, r: VARKARN_DEN.ring.r };
}

/** The ground marking for an attack's windup: a circle round it, or a band ahead of it. */
function telegraph(m, skill, dur) {
  const s = VARKARN_SKILLS[skill];
  if (!s) return;
  if (s.shape === 'circle') m.warn('circle', s.r, s.r, dur, true);
  else m.warn('line', s.w, s.l, dur);
}

/** What the attack looks and sounds like as it lands. */
function strikeFx(m, skill) {
  const g = m.game;
  const s = VARKARN_SKILLS[skill];
  if (!g || !s) return;
  const y = m.y + 0.2;
  const fx = Math.sin(m.yaw);
  const fz = Math.cos(m.yaw);
  const soil = soilOf(m.type);
  try {
    if (skill === 'gore') {
      // Both tusks plough the ground and throw it up over the head.
      for (const side of [-1, 1]) rupture(g, m.x + fz * side * 1.3, m.y, m.z - fx * side * 1.3, m.yaw, 3.2, s.l + 0.8, soil, { w: 1.3, secs: 0.12, up: 1.35 });
      scatter(g, m.x + fx * s.l * 0.8, y + 1, m.z + fz * s.l * 0.8, [DUST, TUSK], 9, 4, 0.14, 0.5, 8, 3);
      g.audio.tone(130, 0.3, 'sawtooth', 0.12, -70);
    } else if (skill === 'trunk') {
      // The trunk flails right round it: a wall of dust thrown off its tip.
      for (const half of [0, Math.PI]) gust(g, m.x, m.y, m.z, m.yaw + half, s.r * 1.25, soil, { wide: Math.PI / 2, flip: 1, secs: 0.26 });
      shock(g, m.x + fx * s.r * 0.6, y, m.z + fz * s.r * 0.6, DUST, s.r * 0.35);
      g.audio.tone(100, 0.4, 'sawtooth', 0.12, -50);
    } else if (skill === 'charge') {
      // Four feet like pillars tear a road through the hollow, and the dust stands up behind it.
      for (const side of [-1, 1]) rupture(g, m.x + fz * side * 1.6, m.y, m.z - fx * side * 1.6, m.yaw, 0.5, s.l, soil, { w: 1.7, secs: 0.46, up: 0.9 });
      rupture(g, m.x, m.y, m.z, m.yaw, 0, s.l, { ...soil, hot: 0 }, { w: 2.6, secs: 0.5, up: 0.7 });
      g.audio.tone(75, 0.6, 'sawtooth', 0.15, -20);
    } else {
      // Its whole front comes down: the floor gives under its feet and heaves up all round, and the crystals in it break out.
      for (const side of [-1, 1]) crater(g, m.x + fx * 3 + fz * side * 1.7, m.y, m.z + fz * 3 - fx * side * 1.7, s.r * 0.26, soil);
      upheaval(g, m.x, m.y, m.z, s.r * 0.42, s.r, soil, { n: 14, secs: 0.2 });
      for (let k = 0; k < g.vfx.n(12); k++) {
        const a = (k / 12) * TAU + 0.13;
        const r = s.r * (k % 2 ? 0.9 : 0.62);
        const [px, pz] = [m.x + Math.sin(a) * r, m.z + Math.cos(a) * r];
        g.vfx.prism(px, g.world.heightAt(px, pz) - 0.3, pz, { w: 0.6 + (k % 3) * 0.16, h: 1.6 + (k % 4) * 0.45, segs: 5, color: VARK.crystal, core: VARK.crystalHi, taper: 0.15, solid: true, rise: 0.08, hold: 0.5, fall: 0.4, tilt: 0.4, delay: r * 0.016 });
      }
      g.vfx.ring(m.x, y + 0.1, m.z, { color: AMBER, r0: 0.6, r1: s.r * 1.08, life: 0.5, thick: 0.18, gain: 0.5 });
      g.audio.tone(55, 0.7, 'sawtooth', 0.18, -25);
    }
    const P = g.player?.pos;
    if (P && Math.hypot(P.x - m.x, P.z - m.z) < 30) g.shake(skill === 'quake' ? 0.7 : skill === 'charge' ? 0.45 : 0.28);
  } catch { /* node tests stub fx */ }
}

/** Which way an attack throws a hunter: down the line for the thrust and the rush, outward for the rest. */
const lineSkill = (skill) => VARKARN_SKILLS[skill]?.shape === 'line';

/** The local hunter is pushed back by an attack the World 1 server landed (the server deals the damage). */
function shove(m, skill) {
  const P = m.game?.player;
  const s = VARKARN_SKILLS[skill];
  if (!P || P.dead || !s || !P.knock) return;
  if (!varkarnSkillHits(skill, m.x, m.z, m.yaw, P.pos.x, P.pos.z)) return;
  const dx = P.pos.x - m.x;
  const dz = P.pos.z - m.z;
  const d = Math.hypot(dx, dz) || 1;
  const k = s.knock * 0.6;
  if (lineSkill(skill)) P.knock.set(Math.sin(m.yaw) * k, 0, Math.cos(m.yaw) * k);
  else P.knock.set((dx / d) * k, 0, (dz / d) * k);
}

/**
 * A World 1 state change from the server: mark the windup on the ground, or show the strike landing and
 * push the hunter back if they were in it.
 */
export function varkarnState(m, state) {
  const skill = state.endsWith('wind') ? state.slice(0, -4) : null;
  if (skill && VARKARN_SKILLS[skill]) {
    m.atk = skill;
    const rage = m.hp < m.maxHp / 2 ? VARKARN_RAGE : 1;
    telegraph(m, skill, VARKARN_SKILLS[skill].wind / rage);
  } else if (VARKARN_SKILLS[state]) {
    m.atk = state;
    m.clearWarn();
    m.kick = 1;
    strikeFx(m, state);
    shove(m, state);
  }
}

/** Its plates regrow once nobody has hurt it for a while. Returns true on a frame it healed. */
export function regrow(m, dt) {
  if (m.vhp == null || m.hp < m.vhp) m.calmT = 0;
  else m.calmT = (m.calmT || 0) + dt;
  let healed = false;
  if (m.calmT > VARKARN_REGROW.after && m.hp > 0 && m.hp < m.maxHp) {
    m.hp = Math.min(m.maxHp, m.hp + VARKARN_REGROW.perSecond * m.maxHp * dt);
    healed = true;
  }
  m.vhp = m.hp;
  return healed;
}

/** The solo brain. Returns the move this frame, like the other brains. */
export function varkarnThink(m, dt, { g, P, dist, sees, toP }) {
  let mvx = 0;
  let mvz = 0;
  const rage = m.enraged ? VARKARN_RAGE : 1;
  const R = ringOf(m);
  const home = m.home || R;
  m.skillCd = (m.skillCd ?? 1.4) - dt;

  if (regrow(m, dt)) {
    if (!m.regrowing) {
      m.regrowing = true;
      try {
        g.hud.floatText(...g.screenOf(m.x, m.y + FX.plateY, m.z), 'Its plates regrow', 'gold');
      } catch { /* node tests stub the hud */ }
    }
    if (Math.random() < dt * 9) {
      const a = Math.random() * TAU;
      scatter(g, m.x + Math.cos(a) * 3.2, m.y + 2 + Math.random() * 4, m.z + Math.sin(a) * 3.2, [VARK.crystal, VARK.crystalHi, VARK.goldHi], 1, 0.8, 0.14, 0.8, -1.2, 0.4);
    }
  } else if (m.calmT === 0) m.regrowing = false;

  const toward = (tx, tz, speed, stop) => {
    const ddx = tx - m.x;
    const ddz = tz - m.z;
    const d = Math.hypot(ddx, ddz);
    if (d <= stop) return;
    m.yaw += angDiff(m.yaw, Math.atan2(ddx, ddz)) * Math.min(1, dt * 2.6);
    // It walks where it faces, and only once it has turned most of the way.
    const k = clamp(1 - Math.abs(angDiff(m.yaw, Math.atan2(ddx, ddz))) / 1.3, 0, 1);
    mvx = Math.sin(m.yaw) * speed * k;
    mvz = Math.cos(m.yaw) * speed * k;
  };
  // It never leaves the vault floor: a hunter outside it is only watched (or caught by a charge).
  const huntIn = Math.hypot(P.pos.x - R.x, P.pos.z - R.z) < R.r + 4;
  const st = m.state;
  if (st === 'idle' || st === 'wander') {
    if (sees) {
      m.state = 'chase';
      g.audio.tone(60, 0.9, 'sawtooth', 0.16, -25);
      g.shake(0.3);
    } else {
      m.wanderT = (m.wanderT ?? 0) - dt;
      if (m.wanderT <= 0 || !m.target) {
        m.wanderT = 4 + Math.random() * 4;
        const a = Math.random() * TAU;
        m.target = { x: home.x + Math.cos(a) * 3, z: home.z + Math.sin(a) * 3 };
      }
      toward(m.target.x, m.target.z, m.def.speed * 0.45, 0.9);
    }
  } else if (st === 'chase') {
    if (!sees && dist > m.def.aggro * 1.4) m.state = 'idle';
    m.yaw += angDiff(m.yaw, toP) * Math.min(1, dt * 2.8);
    const facing = Math.abs(angDiff(m.yaw, toP)) < 0.6;
    const skill = m.skillCd <= 0 && facing ? pickVarkarnSkill(dist, Math.random(), m.lastSkill) : null;
    if (skill) {
      m.state = `${skill}wind`;
      m.atk = skill;
      m.lastSkill = skill;
      m.t = 0;
      m.yaw = toP;
      telegraph(m, skill, VARKARN_SKILLS[skill].wind / rage);
      g.audio.tone(skill === 'quake' ? 65 : skill === 'charge' ? 85 : 130, 0.45, 'sawtooth', 0.1, -40);
    } else if (huntIn) {
      toward(P.pos.x, P.pos.z, m.def.speed * (m.enraged ? 1.25 : 1), 4.6);
    } else {
      toward(home.x, home.z, m.def.speed * 0.7, 1);
    }
  } else if (st.endsWith('wind') && VARKARN_SKILLS[st.slice(0, -4)]) {
    const skill = st.slice(0, -4);
    const s = VARKARN_SKILLS[skill];
    if (m.t > s.wind / rage) {
      m.state = skill;
      m.t = 0;
      m.kick = 1;
      m.clearWarn();
      strikeFx(m, skill);
      if (varkarnSkillHits(skill, m.x, m.z, m.yaw, P.pos.x, P.pos.z)) {
        const back = lineSkill(skill) ? 3 : 0;
        P.hurt(s.dmg, m.x - Math.sin(m.yaw) * back, m.z - Math.cos(m.yaw) * back, s.knock);
      }
    }
  } else if (VARKARN_SKILLS[st]) {
    const s = VARKARN_SKILLS[st];
    // The rush carries it down its line; the thrust is a short lunge. The ring check below stops both at the wall.
    const run = st === 'charge' ? CHARGE_RUN : st === 'gore' ? GORE_LUNGE : 0;
    if (run && m.t < s.strike) {
      const v = (run / s.strike) * (st === 'charge' ? 1.5 * (1 - 0.66 * clamp(m.t / s.strike, 0, 1)) : 1);
      mvx = Math.sin(m.yaw) * v;
      mvz = Math.cos(m.yaw) * v;
    }
    if (m.t > s.strike) {
      m.state = 'recover';
      m.t = 0;
      m.skillCd = rand(m.enraged ? VARKARN_COOLDOWN.enraged : VARKARN_COOLDOWN.calm);
    }
  } else if (st === 'recover') {
    if (m.t > 0.5 / rage) m.state = 'chase';
  } else {
    m.state = 'chase';
  }
  // Keep inside the vault's ring: a step that would leave it is not taken (a step back toward it always is).
  const nd = Math.hypot(m.x + mvx * dt - R.x, m.z + mvz * dt - R.z);
  if (nd > R.r - 2 && nd > Math.hypot(m.x - R.x, m.z - R.z)) {
    mvx = 0;
    mvz = 0;
  }
  if (m.enraged && Math.random() < dt * 6) {
    const a = Math.random() * TAU;
    scatter(g, m.x + Math.cos(a) * 2.6, m.y + 5 + Math.random() * 2, m.z + Math.sin(a) * 2.6, [VARK.crystal, VARK.crystalLo, 0x6a6a6a], 1, 0.8, 0.16, 0.7, -0.6, 0.5);
  }
  return [mvx, mvz];
}

export const think = varkarnThink;

// ------------------------------------------------------------------------------------------------ poses

const approach = (o, key, v, k) => {
  o[key] += (v - o[key]) * k;
};
/** How far behind the root its hind feet stand (model units): it rears about them, not about its middle. */
const HIND_Z = 1.3;

export function animate(m, dt, ctx) {
  const p = m.model.parts;
  const st = m.state;
  const t = ctx.t || 0;
  const wind = VARKARN_STATES.has(st) && st.endsWith('wind') ? st.slice(0, -4) : null;
  const hit = !wind && VARKARN_SKILLS[st] ? st : null;
  const rage = m.hp < m.maxHp / 2 ? VARKARN_RAGE : 1;
  const wk = wind ? clamp(m.t / (VARKARN_SKILLS[wind].wind / rage), 0, 1) : 0;
  const sk = hit ? clamp(m.t / VARKARN_SKILLS[hit].strike, 0, 1) : 0;
  const we = ease3(wk);
  const scale = m.baseScale || 1;
  const spd = (ctx.spd || 0) / scale;
  const charging = hit === 'charge';
  const walk = charging ? 1.5 : hit === 'trunk' ? 0.7 : clamp(spd / 0.55, 0, 1);
  m.step = (m.step || 0) + dt * (charging ? 15 : hit === 'trunk' ? 12 : 1.2 + clamp(spd, 0, 3) * 3.4);
  const k = Math.min(1, dt * 9);
  const kf = Math.min(1, dt * 22);

  // Pose targets, in radians and model units.
  let headX = Math.sin(t * 0.9) * 0.03 + walk * 0.04 * Math.sin(m.step * 2);
  let headY = (ctx.lookSm || 0) * 0.35 + Math.sin(t * 0.5) * 0.05;
  let bodyZ = 0;
  let bodyYaw = 0;
  let rootX = 0;
  let rootY = Math.abs(Math.sin(m.step)) * 0.05 * Math.min(1, walk) + Math.sin(t * 1.4) * 0.012;
  let curl = 0; // every trunk joint, about x: + tucks the trunk under the chin, - raises it forward
  let trunkY = 0;
  let sway = 1;
  let rear = 0; // 0..1 reared up on its hind legs
  let paw = 0;
  let fast = k;

  if (wind === 'gore') {
    headX = 0.3 * we;
    bodyZ = -0.5 * we;
    rootX = 0.05 * we;
    curl = 0.3 * we;
    sway = 0.3;
  } else if (hit === 'gore') {
    const a = ease3(clamp(sk / 0.35, 0, 1));
    const back = ease3(clamp((sk - 0.6) / 0.4, 0, 1));
    headX = 0.3 - 0.8 * a + 0.3 * back;
    bodyZ = -0.5 + 1.25 * a - 0.5 * back;
    rootX = 0.05 - 0.13 * a;
    curl = 0.3 - 0.55 * a;
    sway = 0;
    fast = kf;
  } else if (wind === 'trunk') {
    headY = -0.7 * we;
    bodyYaw = -0.4 * we;
    curl = -0.2 * we;
    trunkY = -0.22 * we;
    headX = 0.1 * we;
    sway = 0.2;
  } else if (hit === 'trunk') {
    // One full turn, the trunk flung out level.
    bodyYaw = -0.4 + (TAU + 0.4) * ease3(sk);
    headY = 0.35;
    curl = -0.34 * Math.sin(Math.min(1, sk * 1.6) * Math.PI * 0.5);
    trunkY = 0.12;
    headX = -0.05;
    sway = 0;
    fast = kf;
  } else if (wind === 'charge') {
    headX = 0.32 * we;
    bodyZ = -0.4 * we;
    rootX = 0.06 * we;
    curl = 0.28 * we;
    paw = we;
    sway = 0.2;
  } else if (hit === 'charge') {
    headX = 0.26;
    rootX = 0.07 + Math.sin(m.step * 2) * 0.02;
    rootY = Math.abs(Math.sin(m.step)) * 0.12;
    curl = 0.3;
    sway = 0.2;
    fast = kf;
  } else if (wind === 'quake') {
    rear = we;
    headX = -0.3 * we;
    curl = -0.22 * we;
    sway = 0.4;
  } else if (hit === 'quake') {
    // It drops fast, hits at a third of the strike and settles.
    const d = clamp(sk / 0.32, 0, 1);
    rear = 1 - d * d;
    const settle = sk > 0.32 ? Math.exp(-(sk - 0.32) * 9) * Math.sin((sk - 0.32) * 26) : 0;
    rootX = 0.07 * (d >= 1 ? 1 : 0) * Math.exp(-(sk - 0.32) * 5) + settle * 0.03;
    rootY = -0.1 * (d >= 1 ? Math.exp(-(sk - 0.32) * 6) : 0);
    headX = -0.3 + 0.55 * d;
    curl = -0.22 + 0.4 * d;
    sway = 0;
    fast = kf;
  } else if (st === 'recover') {
    headX = 0.12;
    curl = 0.08;
  }

  const rearA = -0.44 * rear;
  if (rear > 0) {
    rootX += rearA;
    rootY += HIND_Z * Math.sin(-rearA) * 0.55 + 0.1 * rear;
  }

  // Head, trunk and tail.
  approach(p.head.rotation, 'x', headX, fast);
  approach(p.head.rotation, 'y', headY, fast);
  p.trunk.forEach((sg, i) => {
    const sw = sway * (1 + i * 0.4);
    approach(sg.rotation, 'x', curl * (i === 0 ? 0.7 : 1) + Math.sin(t * 0.8 - i * 0.55) * 0.035 * sw + walk * Math.sin(m.step * 2 - i * 0.6) * 0.03 * sway, fast);
    approach(sg.rotation, 'z', Math.sin(t * 1.15 - i * 0.6) * 0.06 * sw, fast);
    approach(sg.rotation, 'y', trunkY, fast);
  });
  p.tail.rotation.y = Math.sin(t * 1.7) * 0.25 + Math.sin(m.step) * 0.15 * Math.min(1, walk);
  p.tail.rotation.x = hit || wind ? -0.5 : Math.sin(t * 0.9) * 0.08;

  // Body: it sways as it walks, shifts back before a thrust and spins for the trunk sweep.
  if (hit === 'trunk') p.body.rotation.y = bodyYaw;
  else {
    if (p.body.rotation.y > Math.PI) p.body.rotation.y -= TAU;
    approach(p.body.rotation, 'y', bodyYaw, fast);
  }
  p.body.rotation.z = Math.sin(m.step) * 0.022 * Math.min(1, walk);
  approach(p.body.position, 'z', p.bodyZ + bodyZ, fast);

  // Six legs in two tripods: front-left, middle-right and rear-left step together.
  p.legs.forEach((L, i) => {
    const tripod = (L.row + (L.side > 0 ? 0 : 1)) % 2 === 0;
    const ph = m.step + (tripod ? 0 : Math.PI);
    const lift = Math.max(0, Math.cos(ph));
    let ux = -Math.sin(ph) * 0.3 * walk - lift * 0.12 * walk;
    let lx = lift * 0.55 * walk;
    if (rear > 0) {
      if (L.row === 0) {
        // Forefeet lifted and tucked, pawing the air.
        ux = ux * (1 - rear) + (-0.55 + Math.sin(t * 9 + i) * 0.08) * rear;
        lx = lx * (1 - rear) + 0.95 * rear;
      } else {
        // The others stay under it.
        ux = ux * (1 - rear) - rearA * (L.row === 2 ? 0.9 : 0.6) * rear;
        lx *= 1 - rear;
      }
    }
    if (paw > 0 && L.row === 0 && L.side > 0) {
      // Scraping the ground before a charge.
      const s = Math.sin(m.t * 10);
      ux += (-0.3 + s * 0.28) * paw;
      lx += (0.45 + s * 0.3) * paw;
    }
    approach(L.u.rotation, 'x', ux, fast);
    approach(L.l.rotation, 'x', lx, fast);
    approach(L.u.rotation, 'z', 0, k);
    approach(L.l.rotation, 'z', 0, k);
  });

  // Heavy footfalls: dust when it runs.
  for (const { R } of monsterEvents(m, 'hoofdust', 30, charging)) {
    try {
      m.game.fx.dust(m.x - Math.sin(m.yaw) * 2 + (R() - 0.5) * 5, m.y, m.z - Math.cos(m.yaw) * 2 + (R() - 0.5) * 5, 2, 1.6, DUST);
    } catch { /* node tests stub fx */ }
  }

  // The crystal in its seams flares as it winds up, and smoulders once it is enraged.
  if (wind) {
    const pulse = 0.05 + Math.sin(m.t * 24) * 0.025 + wk * 0.05;
    m.model.mat.emissive.setRGB(pulse, pulse * 0.45, 0.01);
  }
  return { rootY, rootX };
}

export function dead(m, dt, c) {
  const { u, ease, side, bs, dissolve } = c;
  const o = m.obj;
  const p = m.model.parts;
  const root = m.model.root;
  // A slow collapse: the legs buckle one tripod after the other, the fortress settles on its belly,
  // rolls onto its flank, and the head and trunk go slack.
  const k1 = ease(clamp(u / 1.5, 0, 1));
  const k1b = ease(clamp((u - 0.35) / 1.5, 0, 1));
  const k2 = ease(clamp((u - 1.5) / 1.1, 0, 1));
  const tremor = Math.sin(u * 34) * 0.012 * (1 - k2) * Math.min(1, u * 3);
  o.position.set(m.x, m.y, m.z);
  o.rotation.set(0, m.yaw, side * 0.3 * k2 + tremor);
  root.rotation.set(0.05 * k1 - 0.03 * k2, 0, 0);
  root.position.y = -(0.5 * k1 + 0.5 * k1b) + 0.1 * k2;
  if (p.body.rotation.y > Math.PI) p.body.rotation.y -= TAU;
  p.body.rotation.y *= Math.max(0, 1 - dt * 6);
  p.body.position.z = p.bodyZ;
  p.legs.forEach((L) => {
    const tripod = (L.row + (L.side > 0 ? 0 : 1)) % 2 === 0;
    const kk = tripod ? k1 : k1b;
    L.u.rotation.x += (0 - L.u.rotation.x) * Math.min(1, dt * 5);
    L.u.rotation.z = L.side * 1.22 * kk;
    L.l.rotation.z = L.side * 0.18 * kk;
    L.l.rotation.x = (L.row === 0 ? -0.5 : 0.5) * kk;
  });
  // The chin comes to rest on the ground, tusks up, the trunk slack along the floor.
  p.head.rotation.x = 0.1 * (1 - k1b) - 0.24 * k1b - 0.15 * (1 - k1) * Math.sin(u * 5);
  p.head.rotation.y = -side * 0.25 * k2;
  p.trunk.forEach((sg, i) => {
    sg.rotation.x = -0.3 * k1b + (1 - k1) * Math.sin(u * 7 - i) * 0.12;
    sg.rotation.z = -side * 0.14 * k2;
    sg.rotation.y = 0;
  });
  p.tail.rotation.x = 0.4 * k1;
  const fl = c.fl || {};
  if (!fl.land && u > 1.35) {
    fl.land = true;
    try {
      const g = m.game;
      shock(g, m.x, m.y, m.z, DUST, 7);
      scatter(g, m.x, m.y + 0.8, m.z, [DUST, VARK.plate, VARK.gold, VARK.crystal], 30, 7, 0.18, 1, 8, 3);
      g.shake(0.7);
      g.punch?.(0.4);
    } catch { /* node tests stub fx */ }
  }
  const k3 = dissolve(2.7, 1.0, FX.death, 8);
  o.scale.setScalar(bs * (1 - k3 * k3));
}
