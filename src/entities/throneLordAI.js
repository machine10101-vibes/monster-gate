import { DAWN_THRONE, HELL_THRONE } from '../data/throneHalls.js';
import { DAWN, HOLY_JUGGERNAUT, SHADE, SHADOW_KING, THRONE_COOLDOWN, THRONE_LORDS, THRONE_RAGE } from '../data/throneLords.js';
import { TAU } from './beastMove.js';
import { monsterEvents } from './monsterDice.js';
import { makeAreaBoss } from './areaBossAI.js';
import { blowTime, worldBlow } from './blow.js';
import { rigPose } from './bossSpecials.js';
import { attackClock } from './strokes.js';
import { buildHolyJuggernaut, JUG_KIND, maulHead } from './juggernaut.js';
import { buildShadowKing, KING_KIND, onBlade } from './shadowKing.js';
import { ramp } from './beastMoves.js';
import { poseMan } from './man.js';
import { scatter, shock } from './impactFx.js';

/**
 * The lords of the two thrones: the Holy Juggernaut, leader of the Holy Knights, and the Shadow King, leader of the
 * Demon Knights. The brain, the marks on the floor and what each blow does are the shared area boss's
 * (src/entities/areaBossAI.js, src/data/throneLords.js); this file is what is seen of it. How each of them moves is his own:
 * src/entities/juggernaut.js and src/entities/shadowKing.js, over the kit's man (src/entities/man.js).
 */
const safe = (fn) => {
  try {
    fn();
  } catch { /* node tests and the model viewer stub fx */ }
};

/** Poses a lord for this frame: a man of the kit, with a boss's attacks. `each(s, blow, at)` before he is posed: what is his own. */
function animateLord(m, dt, { t, hk, lookSm }, { api }, kind, each) {
  const at = api.phase(m, dt);
  const { st, bt, wind, hit } = at;
  const { SK } = api;
  const atk = wind || hit || (st === 'recover' && kind.blows[m.atk] ? m.atk : null);
  const [s, windS] = atk ? attackClock(worldBlow(m), blowTime(m), { state: wind ? 'wind' : hit ? 'hit' : 'rest', bt, wind: SK[atk].wind / (at.enraged ? THRONE_RAGE : 1), strike: SK[atk].strike }) : [null, 1];
  each(m, s, atk, at);
  poseMan(m, dt, { t, hk, look: lookSm, s, wind: windS, blow: atk, track: (stand) => rigPose(m, stand) });
  api.aura(m, t, at);
  return { rootY: 0, level: true };
}

/* ================================================================== */
/* The Holy Juggernaut                                                 */
/* ================================================================== */
const SUNFIRE = [DAWN.white, DAWN.gold, DAWN.blue, DAWN.goldDeep];
const MARBLE = [DAWN.marble, DAWN.marbleLo, DAWN.dust, 0xffffff];

/** The maul stands in the floor it has been driven into; and he goes down the hall at his full height. */
function heft(m, s, atk) {
  m.model.fighter.weapon.sunk = atk === 'consecrate' ? 0.16 * ramp(-0.05, 0.01, s) * (1 - ramp(0.7, 1, s)) : 0;
  m.model.walk.give = atk === 'crusade' ? 0.3 : 1;
}

/** A pillar of light comes down on the mark, and the floor rings with it. */
function pillarFx(m, { SK, kit, stance, sfx, shakeNear }) {
  const g = m.game;
  const s = SK.smite;
  const at = stance(m);
  const c = kit.blastAt('smite', at.x, at.z, at.yaw);
  const y = m.y;
  g.vfx.prism(c.x, y - 0.2, c.z, { h: 17, w: 3.4, segs: 5, taper: 0.86, color: DAWN.gold, core: DAWN.white, alpha: 0.75, rise: 0.06, hold: 0.22, fall: 0.5 });
  g.vfx.prism(c.x, y - 0.2, c.z, { h: 13, w: 1.6, segs: 4, taper: 0.9, color: DAWN.blue, core: DAWN.white, alpha: 0.8, rise: 0.05, hold: 0.34, fall: 0.4 });
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * TAU + 0.3;
    g.vfx.prism(c.x + Math.cos(a) * s.r * 0.62, y - 0.1, c.z + Math.sin(a) * s.r * 0.62, { h: 4.4, w: 0.7, segs: 3, color: DAWN.gold, core: DAWN.white, alpha: 0.6, delay: 0.04 + k * 0.02, rise: 0.08, hold: 0.16, fall: 0.35 });
  }
  g.vfx.ring(c.x, y + 0.12, c.z, { r0: 0.6, r1: s.r, life: 0.45, color: DAWN.gold, thick: 0.32 });
  g.vfx.ring(c.x, y + 0.14, c.z, { r0: 0.3, r1: s.r * 0.75, life: 0.6, color: DAWN.blue, thick: 0.2 });
  shock(g, c.x, y + 0.05, c.z, DAWN.dust, s.r);
  scatter(g, c.x, y + 0.4, c.z, SUNFIRE, 34, 7, 0.14, 0.9, 2, 7);
  g.vfx.flash(c.x, y + 2, c.z, DAWN.gold, 7, 0.35, 22);
  sfx(g, 880, 0.6, 'sine', 0.13, -560);
  sfx(g, 64, 0.5, 'square', 0.16, -24);
  shakeNear(m, 0.55);
}

const juggernaut = makeAreaBoss({
  type: 'holyjuggernaut',
  def: { name: 'The Holy Juggernaut', hp: 2000, radius: 1.9, speed: 3.1, dmg: 9, gold: [700, 950], aggro: 30, build: buildHolyJuggernaut },
  fx: {
    spark: [DAWN.white, DAWN.gold, 0xffffff],
    burst: [DAWN.marble, DAWN.gold, 0xffffff],
    death: [DAWN.marble, DAWN.gold, DAWN.blue, 0xffffff],
    plateY: 8.4,
    deathDur: 3.6,
    rageText: 'The Dawn Breaks!',
  },
  scale: 3.8,
  kit: HOLY_JUGGERNAUT,
  ring: DAWN_THRONE.ring,
  inside: DAWN_THRONE.inside,
  cooldown: THRONE_COOLDOWN,
  rage: THRONE_RAGE,
  roles: { judgment: 'slam', dawnsweep: 'sweep', crusade: 'rush', smite: 'pillar', consecrate: 'stomp', dawnfall: 'fan' },
  pal: { tele: DAWN.gold, glow: SUNFIRE, debris: MARBLE, dust: DAWN.dust, arc: { color: DAWN.gold, hot: 0xffffff }, scorch: 0x7a6238, beam: DAWN.gold, flare: [0.34, 0.27, 0.12] },
  tones: { judgment: [180, 0.6, 'triangle'], dawnsweep: [150, 0.5, 'triangle'], crusade: [110, 0.7, 'sawtooth'], smite: [520, 1.0, 'sine'], consecrate: [240, 1.0, 'triangle'], dawnfall: [660, 1.2, 'sine'] },
  strikes: { smite: pillarFx },
  live(m, { g, wind, wk, enraged }) {
    // Light gathers at the maul's head through every windup.
    if (wind) {
      const head = maulHead(m, (m.headV ||= m.obj.position.clone()));
      g.vfx.glowNow(head.x, head.y, head.z, DAWN.gold, 1.6 + wk * 3.4, 0.8);
      for (const { R } of monsterEvents(m, 'gather', 34)) {
        if (R() > 0.3 + wk) continue;
        const a = R() * TAU;
        const r = 1.6 + R() * 1.6;
        g.fx.emit(head.x + Math.cos(a) * r, head.y + (R() - 0.5) * 2.4, head.z + Math.sin(a) * r, -Math.cos(a) * r * 2.2, 0, -Math.sin(a) * r * 2.2, SUNFIRE[(R() * 4) | 0], 0.11, 0.42, 0);
      }
    }
    // Motes of light rise off him; more of them once he burns.
    for (const { R } of monsterEvents(m, 'motes', enraged ? 14 : 6)) {
      const a = R() * TAU;
      g.fx.emit(m.x + Math.cos(a) * 1.8, m.y + 0.8 + R() * 5.4, m.z + Math.sin(a) * 1.8, 0, 0.7 + R() * 0.5, 0, SUNFIRE[(R() * 3) | 0], 0.11, 1.2, -0.25);
    }
  },
});

/* ================================================================== */
/* The Shadow King                                                     */
/* ================================================================== */
const GLOAM = [SHADE.violet, SHADE.violetHi, SHADE.violetDeep, 0xffffff];
const DARK = [SHADE.shadow, SHADE.shadowHi, SHADE.violetDeep, SHADE.shadowDeep];

/** Claws of shadow come up out of the floor round the mark and close over it. */
function claspFx(m, { SK, kit, stance, sfx, shakeNear }) {
  const g = m.game;
  const s = SK.grasp;
  const at = stance(m);
  const c = kit.blastAt('grasp', at.x, at.z, at.yaw);
  const y = m.y;
  for (let k = 0; k < 9; k++) {
    const a = (k / 9) * TAU + 0.2;
    const r = s.r * (k % 2 ? 0.86 : 0.6);
    g.vfx.prism(c.x + Math.cos(a) * r, y - 0.15, c.z + Math.sin(a) * r, { kind: 'rock', solid: true, h: k % 2 ? 4.2 : 5.6, w: k % 2 ? 0.8 : 1.05, segs: 4, taper: 0.4, tilt: 0.3, color: SHADE.shadowHi, core: SHADE.violet, delay: k * 0.012, rise: 0.09, hold: 0.36, fall: 0.4 });
    scatter(g, c.x + Math.cos(a) * r, y + 0.3, c.z + Math.sin(a) * r, GLOAM, 7, 4, 0.11, 0.6, 1, 5);
  }
  g.vfx.prism(c.x, y - 0.1, c.z, { h: 6.5, w: 2.2, segs: 4, color: SHADE.violet, core: SHADE.violetHi, alpha: 0.6, rise: 0.08, hold: 0.2, fall: 0.45 });
  g.vfx.ring(c.x, y + 0.12, c.z, { r0: s.r, r1: 0.6, life: 0.4, color: SHADE.violet, thick: 0.3 });
  g.vfx.plume(c.x, y + 0.3, c.z, { color: [SHADE.shadow, SHADE.shadowHi], count: 12, spread: s.r * 0.6, out: 1.4, up: 1.6, size: 1.1, life: 1.4 });
  g.vfx.scorch(c.x, c.z, s.r * 0.8, SHADE.shadowDeep, 0.55, 5);
  g.vfx.flash(c.x, y + 1.4, c.z, SHADE.violet, 5, 0.3, 18);
  sfx(g, 48, 0.6, 'sawtooth', 0.17, 40);
  sfx(g, 210, 0.3, 'square', 0.1, -140);
  shakeNear(m, 0.55);
}

/** He goes down the hall as shadow: smoke where he stood, a rent of violet along the way he went. */
function stepFx(m, { SK, stance, sfx, shakeNear }) {
  const g = m.game;
  const s = SK.shadowstep;
  const at = stance(m);
  const fx = Math.sin(at.yaw);
  const fz = Math.cos(at.yaw);
  g.vfx.plume(at.x, m.y + 1.2, at.z, { color: [SHADE.shadow, SHADE.shadowHi, SHADE.violetDeep], count: 16, spread: 1.6, out: 1.6, up: 1.4, size: 1.5, life: 1.5, tall: 3 });
  for (const [h, w, col] of [[2.4, 4.6, SHADE.violetDeep], [2.2, 2.0, SHADE.violet], [2.2, 0.7, SHADE.violetHi]]) g.vfx.streak({ x: at.x, y: m.y + h, z: at.z }, { x: at.x + fx * s.l, y: m.y + h * 0.8, z: at.z + fz * s.l }, { color: col, width: w, life: 0.42 });
  for (let k = 1; k <= 8; k++) {
    const d = (k / 8) * s.l;
    g.vfx.plume(at.x + fx * d, m.y + 0.5, at.z + fz * d, { color: [SHADE.shadow, SHADE.shadowHi], count: 3, spread: 0.9, out: 0.8, up: 0.9, size: 1, life: 1.1 });
    scatter(g, at.x + fx * d, m.y + 1.2, at.z + fz * d, GLOAM, 6, 4, 0.1, 0.45, 1, 2);
  }
  sfx(g, 320, 0.35, 'sawtooth', 0.12, -240);
  sfx(g, 60, 0.5, 'triangle', 0.14, 50);
  shakeNear(m, 0.4);
}

/** The light goes out round him: a shell of shadow bursts from the middle of him to the edge of the mark. */
function eclipseFx(m, { SK, stance, sfx, shakeNear }) {
  const g = m.game;
  const s = SK.eclipse;
  const at = stance(m);
  const y = m.y;
  g.vfx.dome(() => ({ x: at.x, y, z: at.z }), { radius: s.r, squash: 0.62, lift: 0.4, color: SHADE.violet, life: 0.62 });
  g.vfx.ring(at.x, y + 0.12, at.z, { r0: 0.8, r1: s.r, life: 0.45, color: SHADE.violet, thick: 0.36 });
  g.vfx.ring(at.x, y + 0.16, at.z, { r0: 0.4, r1: s.r * 0.8, life: 0.6, color: SHADE.violetHi, thick: 0.14 });
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * TAU;
    const x = at.x + Math.cos(a) * s.r * 0.78;
    const z = at.z + Math.sin(a) * s.r * 0.78;
    g.vfx.plume(x, y + 0.4, z, { color: [SHADE.shadow, SHADE.shadowDeep, SHADE.violetDeep], count: 3, spread: 0.7, out: 1.2, up: 1.6, size: 1.2, life: 1.3 });
    scatter(g, x, y + 0.4, z, k % 2 ? GLOAM : DARK, 8, 6, 0.13, 0.7, 3, 5);
  }
  g.vfx.scorch(at.x, at.z, s.r * 0.85, SHADE.shadowDeep, 0.6, 6);
  g.vfx.flash(at.x, y + 2.4, at.z, SHADE.violet, 7, 0.4, 24);
  sfx(g, 36, 0.9, 'sawtooth', 0.2, -10);
  sfx(g, 260, 0.5, 'triangle', 0.12, -200);
  shakeNear(m, 0.85);
}

/** Duskreaver stands in the floor he has driven it into. */
function planted(m, s, atk) {
  m.model.fighter.weapon.sunk = atk === 'dread' || atk === 'nightfall' ? 1.2 * ramp(-0.06, 0, s) * (1 - ramp(0.6, 0.95, s)) : 0;
}

const king = makeAreaBoss({
  type: 'shadowking',
  def: { name: 'The Shadow King', hp: 2300, radius: 1.8, speed: 3.4, dmg: 10, gold: [780, 1050], aggro: 30, build: buildShadowKing },
  fx: {
    spark: [SHADE.violetHi, SHADE.violet, 0xffffff],
    burst: [SHADE.shadowHi, SHADE.violet, SHADE.violetHi],
    death: [SHADE.shadow, SHADE.shadowHi, SHADE.violet, SHADE.violetHi],
    plateY: 9.0,
    deathDur: 3.6,
    rageText: 'Night Falls!',
  },
  scale: 3.8,
  kit: SHADOW_KING,
  ring: HELL_THRONE.ring,
  inside: HELL_THRONE.inside,
  cooldown: THRONE_COOLDOWN,
  rage: THRONE_RAGE,
  roles: { reaping: 'sweep', execution: 'beam', shadowstep: 'rush', grasp: 'claws', dread: 'stomp', eclipse: 'nova', nightfall: 'fan' },
  pal: { tele: SHADE.violet, glow: GLOAM, debris: DARK, dust: SHADE.dust, arc: { color: SHADE.violet, hot: SHADE.violetHi }, scorch: SHADE.shadowDeep, beam: SHADE.violet, flare: [0.12, 0.05, 0.3] },
  tones: { execution: [96, 0.7, 'sawtooth'], shadowstep: [140, 0.7, 'triangle'], grasp: [70, 0.9, 'sawtooth'], eclipse: [52, 1.2, 'sawtooth'] },
  strikes: {
    shadowstep: stepFx, grasp: claspFx, eclipse: eclipseFx,
    // The floor splits along the line the sword came down on.
    execution(m, api) {
      api.linesFx(m, 'execution', false);
    },
  },
  live(m, { g, wind, hit, wk, enraged }) {
    if (wind || hit) {
      const v = (m.headV ||= m.obj.position.clone());
      onBlade(m, 0.72, v);
      if (wind) g.vfx.glowNow(v.x, v.y, v.z, SHADE.violet, 1.2 + wk * 2.6, 0.8);
      for (const { R } of monsterEvents(m, 'edge', 40)) {
        onBlade(m, 0.04 + R() * 0.94, v);
        g.fx.emit(v.x, v.y, v.z, (R() - 0.5) * 0.8, 0.5 + R(), (R() - 0.5) * 0.8, GLOAM[(R() * 3) | 0], 0.1, 0.5, -0.4);
      }
    }
    // Shadow smokes off the crown and the hem of the cloak.
    for (const { R } of monsterEvents(m, 'shroud', enraged ? 16 : 8)) {
      const a = R() * TAU;
      const high = R() < 0.4;
      const r = high ? 0.5 : 1.7;
      g.fx.emit(m.x + Math.cos(a) * r, m.y + (high ? 6.8 : 0.4 + R() * 1.4), m.z + Math.sin(a) * r, Math.cos(a) * 0.3, 0.7 + R() * 0.7, Math.sin(a) * 0.3, DARK[(R() * 3) | 0], 0.24, 1.3, -0.3);
    }
  },
});

/* ================================================================== */
/* Their deaths                                                        */
/* ================================================================== */
/** The Holy Juggernaut kneels beside his maul (juggernaut.js), and his light goes up out of him. */
function juggernautDies(m, dt, c) {
  const { u, dissolve, bs, fl } = c;
  const g = m.game;
  juggernaut.api.dropMarks(m);
  m.obj.position.set(m.x, m.y, m.z);
  m.obj.rotation.set(0, m.yaw, 0);
  m.model.mat.emissive.setRGB(0, 0, 0);
  JUG_KIND.die(m, dt, u, m.deadSide || 1, (piece, hard) => safe(() => {
    piece.o.getWorldPosition((m.headV ||= m.obj.position.clone()));
    g.fx.dust(m.headV.x, m.y, m.headV.z, 3, 1.2, DAWN.dust);
    g.audio.tone(piece.tone || 90, 0.25, 'triangle', Math.min(0.16, 0.03 * hard), -30);
  }));
  if (!fl.lordKnees && u > 0.45) {
    fl.lordKnees = true;
    safe(() => {
      shock(g, m.x, m.y + 0.05, m.z, DAWN.dust, 5);
      g.fx.dust(m.x, m.y, m.z, 12, 3, DAWN.dust);
      g.audio.tone(52, 0.5, 'square', 0.18, -20);
      g.shake(0.45);
    });
  }
  if (!fl.lordLight && u > 1.9) {
    fl.lordLight = true;
    safe(() => {
      g.vfx.prism(m.x, m.y - 0.2, m.z, { h: 20, w: 3, segs: 5, taper: 0.88, color: DAWN.gold, core: DAWN.white, alpha: 0.75, rise: 0.12, hold: 0.7, fall: 0.8 });
      g.vfx.ring(m.x, m.y + 0.12, m.z, { r0: 0.6, r1: 8, life: 0.7, color: DAWN.gold, thick: 0.24 });
      scatter(g, m.x, m.y + 3, m.z, SUNFIRE, 40, 6, 0.14, 1.2, -1, 5);
      g.vfx.flash(m.x, m.y + 3, m.z, DAWN.gold, 7, 0.6, 26);
      g.audio.tone(660, 1.2, 'sine', 0.14, 220);
    });
  }
  const k3 = dissolve(2.3, 1.1, juggernaut.FX.holyjuggernaut.death, 8);
  m.obj.scale.setScalar(bs * (1 - k3 * k3));
}

/** There was never anyone in the Shadow King's armour: the light goes out of it, and it falls where it stood (shadowKing.js). */
function kingDies(m, dt, c) {
  const { u, dissolve, bs, fl } = c;
  const g = m.game;
  king.api.dropMarks(m);
  m.obj.position.set(m.x, m.y, m.z);
  m.obj.rotation.set(0, m.yaw, 0);
  m.model.mat.emissive.setRGB(0, 0, 0);
  KING_KIND.die(m, dt, u, m.deadSide || 1, (piece, hard) => safe(() => {
    piece.o.getWorldPosition((m.headV ||= m.obj.position.clone()));
    g.fx.dust(m.headV.x, m.y, m.headV.z, 3, 1.2, SHADE.dust);
    g.audio.tone(piece.tone || 110, 0.22, 'square', Math.min(0.12, 0.025 * hard), -40);
  }));
  // What was in it goes up out of it.
  if (g) {
    safe(() => {
      for (const { R } of monsterEvents(m, 'leave', 46, u > 0.3 && u < 2.4)) {
        const a = R() * TAU;
        const r = R() * 1.5;
        g.fx.emit(m.x + Math.cos(a) * r, m.y + 0.6 + R() * 4.5 * (1 - 0.6 * ramp(0.7, 1.15, u)), m.z + Math.sin(a) * r, Math.cos(a) * 0.6, 1.8 + R() * 2.2, Math.sin(a) * 0.6, (R() < 0.4 ? GLOAM : DARK)[(R() * 3) | 0], 0.26, 1.4, -0.6);
      }
    });
  }
  if (!fl.lordFell && u > 1.12) {
    fl.lordFell = true;
    safe(() => {
      shock(g, m.x, m.y + 0.05, m.z, SHADE.dust, 6);
      g.vfx.ring(m.x, m.y + 0.12, m.z, { r0: 0.6, r1: 8, life: 0.7, color: SHADE.violet, thick: 0.24 });
      g.vfx.plume(m.x, m.y + 0.8, m.z, { color: [SHADE.shadow, SHADE.shadowHi, SHADE.violetDeep], count: 20, spread: 1.8, out: 2.4, up: 2.2, size: 1.6, life: 2, tall: 2 });
      scatter(g, m.x, m.y + 0.8, m.z, [...DARK, SHADE.violet], 34, 6, 0.15, 1.0, 9, 4);
      g.audio.tone(40, 1.0, 'sawtooth', 0.2, -14);
      g.shake(0.6);
    });
  }
  const k3 = dissolve(2.3, 1.1, king.FX.shadowking.death, 8);
  m.obj.scale.setScalar(bs * (1 - k3 * k3));
}

/* ================================================================== */
/* The family                                                          */
/* ================================================================== */
const LORDS = {
  holyjuggernaut: { boss: juggernaut, animate: (m, dt, ctx) => animateLord(m, dt, ctx, juggernaut, JUG_KIND, heft), dies: juggernautDies },
  shadowking: { boss: king, animate: (m, dt, ctx) => animateLord(m, dt, ctx, king, KING_KIND, planted), dies: kingDies },
};
export const TYPES = new Set(THRONE_LORDS);
/** The poses keep the blow's own time (src/entities/strokes.js). */
export const LEAD = 0;
export const DEFS = { ...juggernaut.DEFS, ...king.DEFS };
export const FX = { ...juggernaut.FX, ...king.FX };
const of = (m) => LORDS[m.type];
export const busy = (m) => of(m).boss.busy(m);
export const holdsWarn = (m) => of(m).boss.holdsWarn(m);
export const think = (m, dt, c) => of(m).boss.think(m, dt, c);
export const serverState = (m, state) => of(m).boss.serverState(m, state);
export const animate = (m, dt, ctx) => of(m).animate(m, dt, ctx);
export const dead = (m, dt, c) => of(m).dies(m, dt, c);
