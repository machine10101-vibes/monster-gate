import { BLOOD, BRASS } from '../../data/grandBosses.js';
import { blaze, geyser, later, rupture, scatter, upheaval } from '../impactFx.js';
import { monsterEvents } from '../monsterDice.js';

/**
 * What the attacks of the Starfall Orrery and Castle Sangrave are made of. A look is a set of colours and what it does
 * where it touches the floor (`stuff`); the shapes below lay it out as the attack is marked: a circle, a lane, a ring,
 * a sweep of a blade, a fall from the roof. All of it follows from the place and the moment, the same on every screen.
 */
const TAU = Math.PI * 2;
const look = (stuff, hi, hue, deep, chips, dust, mark = 0) => ({ stuff, hi, hue, deep, chips, dust, mark });

export const LOOKS = {
  star: look('light', BRASS.starHi, BRASS.star, BRASS.starDeep, [BRASS.star, BRASS.starHi, BRASS.starDeep], 0x6a7ab0),
  lamp: look('light', BRASS.white, 0x8fc4ff, 0x3a66c8, [BRASS.gold, BRASS.brassHi, 0x8fc4ff], 0x8a94b8),
  steam: look('steam', 0xffffff, 0xe6eef4, 0xaab8c4, [BRASS.brass, BRASS.brassHi, BRASS.brassDeep], 0xdfe6ec),
  brass: look('spark', BRASS.sunHi, BRASS.gold, BRASS.brass, [BRASS.brass, BRASS.brassHi, BRASS.brassDeep], BRASS.dust, 0x1a1208),
  sun: look('fire', BRASS.sunHi, BRASS.sun, BRASS.sunDeep, [BRASS.sun, BRASS.gold, BRASS.brassDeep], 0x6a4a2a, 0x2a1204),
  brine: look('water', 0xe8fbff, 0x5ab8d8, 0x1c5a78, [0xe8fbff, 0x5ab8d8, BRASS.verdigris], 0x9ac0cc, 0x0c2a38),
  venom: look('drip', 0xeaffd4, 0x8fe05a, 0x2a6a1c, [0x8fe05a, 0x4a9a2c, 0x1c2a5e], 0x5a7a4a, 0x16300c),
  bolt: look('shock', 0xffffff, 0x9fd8ff, 0x4a86e8, [BRASS.gold, 0x9fd8ff, BRASS.brass], 0x8a94b8, 0x10142a),
  night: look('light', 0xc8d4ff, 0x4a5ec0, 0x141c4a, [0x4a5ec0, BRASS.night, BRASS.star], 0x3a4274),
  blood: look('splash', BLOOD.bloodHi, BLOOD.blood, BLOOD.bloodDeep, [BLOOD.blood, BLOOD.bloodDeep, 0x8a0a1a], 0x5a1a24, 0x3a040c),
  silver: look('spark', 0xffffff, 0xdce4f4, 0x8a90a8, [BLOOD.silver, BLOOD.silverHi, BLOOD.silverDeep], BLOOD.dust, 0x14141c),
  moon: look('light', 0xf4f8ff, BLOOD.moon, 0x4a5a9a, [BLOOD.moon, BLOOD.silver, 0x4a4454], 0x7a7e98, 0x12141f),
  rose: look('petals', 0xffc0c8, BLOOD.rose, 0x7a0c20, [BLOOD.rose, 0xb0142c, BLOOD.thorn], 0x6a5a4a, 0x1c1408),
  meat: look('splash', 0xffb0a0, 0xb8303c, 0x5a1018, [0xb8303c, 0xe0a090, BLOOD.bone], 0x7a5a50, 0x30080c),
  iron: look('spark', 0xffd0a0, 0x9a9cab, 0x3a3a46, [0x4a4a56, 0x74748a, 0x2a2a32], 0x6a6670, 0x101014),
  candle: look('fire', BLOOD.candleHi, BLOOD.candle, 0xd8701c, [BLOOD.candle, 0xf0e4c8, 0xd8c8a0], 0x8a7a68, 0x20140a),
  stone: look('rock', 0xe8e0f0, 0xa098b0, 0x4a4454, [BLOOD.stone, 0x8a8494, 0x4a4650], BLOOD.dust, 0x100e14),
  bell: look('sound', 0xfff0c8, 0xd8a860, 0x7a5424, [0xb08040, 0xd8a860, BLOOD.stone], BLOOD.dust, 0x14100a),
  silk: look('threads', 0xffffff, 0xf0e8dc, 0xb8a890, [0xf0e8dc, BLOOD.candle, 0xd8ccb8], 0xc8bca8, 0),
  bats: look('wings', BLOOD.bloodHi, 0xa01028, BLOOD.black, [BLOOD.black, 0x3a2a36, BLOOD.bloodDeep], BLOOD.smoke, 0x140408),
  waltz: look('petals', 0xffffff, 0xf0d8dc, BLOOD.blood, [BLOOD.silverHi, BLOOD.blood, 0xffffff], BLOOD.dust, 0),
  // The Dry Cistern: its brick, what it was dug for, and what lives in it now.
  brick: look('rock', 0xffd8b0, 0xc8784c, 0x5e3828, [0xa86a4a, 0x8a5038, 0xb0a68e], 0xc8a878, 0x1a100a),
  cistern: look('water', 0xe4fffa, 0x4ac4c0, 0x1a6a70, [0xe4fffa, 0x4ac4c0, 0x8cb45c], 0xa8c0b0, 0x10302c),
  adder: look('drip', 0xf0ffb8, 0x9ae03a, 0x3c7a18, [0x9ae03a, 0xe0b040, 0x4a7a4a], 0x8a8a5a, 0x18280a),
};

const soil = (L) => ({ chips: L.chips, dust: L.dust, hot: L.mark && (L.stuff === 'fire' || L.stuff === 'shock' || L.stuff === 'splash') ? L.hue : 0 });

/** What a look does where it touches the floor, `r` across: small for a stretch of a lane, whole for a circle. */
const STUFF = {
  light(g, L, x, y, z, r, k) {
    for (let i = 0; i < Math.round(3 * k); i++) {
      const a = i * 2.4 + x;
      const d = i ? r * 0.55 : 0;
      g.vfx.prism(x + Math.cos(a) * d, y, z + Math.sin(a) * d, { w: 0.34 + r * 0.1, h: (1.6 + r * 0.7) * (i ? 0.7 : 1), color: L.hue, core: L.hi, rise: 0.06, hold: 0.12, fall: 0.34, taper: 0.3, alpha: 0.8, kind: 'light' });
    }
    scatter(g, x, y + 0.4, z, [L.hi, L.hue], Math.round(9 * k), 2.6 + r * 0.6, 0.09, 0.8, 0.8, 2.6);
  },
  steam(g, L, x, y, z, r, k) {
    g.vfx.plume(x, y + 0.2, z, { color: [L.hi, L.hue, L.deep], count: Math.round(7 * k + r), spread: r * 0.45, out: 1.2 + r * 0.35, up: 3.4, size: 0.7 + r * 0.16, life: 1.3, grow: 2.4, alpha: 0.6, lift: 1.6, drag: 1.5 });
    scatter(g, x, y + 0.3, z, L.chips, Math.round(4 * k), 4, 0.09, 0.7, 10, 4);
  },
  spark(g, L, x, y, z, r, k) {
    g.vfx.sparks(x, y + 0.25, z, [L.hi, L.hue], Math.round(12 * k), 4.5 + r * 0.6, 0.075, 0.6, 9, 4, 0.6);
    g.vfx.debris(x, y + 0.2, z, { color: L.chips, count: Math.round(5 * k + r), speed: 3 + r * 0.5, up: 5, size: [0.06, 0.16], spread: r * 0.35, life: 2 });
  },
  fire(g, L, x, y, z, r, k) {
    blaze(g, x, y, z, r * 0.45, [L.hi, L.hue], { n: Math.round(4 * k + 2), size: 0.7 + r * 0.12 });
    scatter(g, x, y + 0.3, z, [L.hi, L.hue, L.deep], Math.round(10 * k), 3.5, 0.1, 0.8, 1, 4);
  },
  water(g, L, x, y, z, r, k) {
    geyser(g, x, y, z, r * 0.8, { color: L.hue, foam: L.hi, tall: 0.55 + 0.3 * k });
  },
  drip(g, L, x, y, z, r, k) {
    g.vfx.plume(x, y + 0.2, z, { color: [L.hue, L.deep], count: Math.round(4 * k + r), spread: r * 0.5, out: 0.9, up: 1.6, size: 0.6 + r * 0.14, life: 1.5, grow: 2, alpha: 0.5, lift: 0.9 });
    g.vfx.sparks(x, y + 0.3, z, [L.hi, L.hue], Math.round(12 * k), 3 + r * 0.4, 0.11, 0.8, 11, 5, 0.3);
  },
  shock(g, L, x, y, z, r, k) {
    for (let i = 0; i < Math.round(2 * k); i++) {
      const a = i * 2.2 + z;
      g.vfx.bolt({ x: x + Math.cos(a) * r * 0.7, y: y + 2.4 + r * 0.4, z: z + Math.sin(a) * r * 0.7 }, { x, y: y + 0.1, z }, { color: L.hue, width: 0.16, jag: 0.5, life: 0.22 });
    }
    g.vfx.sparks(x, y + 0.3, z, [L.hi, L.hue], Math.round(14 * k), 5, 0.07, 0.45, 5, 3, 1);
  },
  splash(g, L, x, y, z, r, k) {
    g.vfx.sparks(x, y + 0.2, z, [L.hue, L.deep, L.hue, L.hi], Math.round(18 * k), 3.4 + r * 0.7, 0.13, 0.9, 12, 5.5, 0.2);
    g.vfx.plume(x, y + 0.2, z, { color: [L.hue, L.deep], count: Math.round(4 * k), spread: r * 0.4, out: 1.2, up: 1.8, size: 0.5 + r * 0.12, life: 0.7, grow: 1.7, alpha: 0.5, lift: -1.5 });
    g.vfx.scorch(x, z, r * 0.7, L.mark, 0.55, 6);
  },
  petals(g, L, x, y, z, r, k) {
    scatter(g, x, y + 0.6, z, L.chips, Math.round(16 * k), 3 + r * 0.4, 0.13, 1.5, 2.4, 3.4);
    g.vfx.plume(x, y + 0.2, z, { color: [L.dust], count: Math.round(3 * k), spread: r * 0.4, out: 1.4, up: 0.8, size: 0.6, life: 0.9, grow: 2, alpha: 0.35 });
  },
  rock(g, L, x, y, z, r, k) {
    g.vfx.debris(x, y + 0.2, z, { color: L.chips, count: Math.round(8 * k + r * 2), speed: 3.4 + r * 0.7, up: 6, size: [0.1, 0.3], spread: r * 0.4, life: 2.8, dust: L.dust });
    g.vfx.plume(x, y + 0.1, z, { color: [L.dust], count: Math.round(5 * k + r), spread: r * 0.5, out: 1.8, up: 1, size: 0.8 + r * 0.12, life: 1.3, grow: 2.2, alpha: 0.42 });
  },
  sound(g, L, x, y, z, r, k) {
    for (let i = 0; i < 3; i++) g.vfx.ring(x, y + 0.5 + i * 0.5, z, { color: i % 2 ? L.hi : L.hue, r0: 0.3, r1: r * (1.1 - i * 0.16), life: 0.5 + i * 0.1, thick: 0.1, delay: i * 0.07, gain: 0.7 });
    g.vfx.plume(x, y + 0.1, z, { color: [L.dust], count: Math.round(5 * k), spread: r * 0.5, out: 2.2, up: 0.5, size: 0.7, life: 1, grow: 2.2, ring: true, alpha: 0.36 });
  },
  threads(g, L, x, y, z, r, k) {
    for (let i = 0; i < Math.round(5 * k); i++) {
      const a = i * 1.26 + x;
      g.vfx.streak({ x, y: y + 0.6, z }, { x: x + Math.cos(a) * r, y: y + 0.06, z: z + Math.sin(a) * r }, { color: L.hue, width: 0.09, life: 0.7 });
    }
    scatter(g, x, y + 0.3, z, [L.hi, L.hue], Math.round(7 * k), 2.2, 0.07, 1, 2, 2);
  },
  wings(g, L, x, y, z, r, k) {
    g.vfx.plume(x, y + 0.4, z, { color: [L.deep, L.dust], count: Math.round(5 * k + r), spread: r * 0.45, out: 1.6, up: 2.6, size: 0.6 + r * 0.1, life: 0.8, grow: 1.7, alpha: 0.6, lift: 1.4 });
    scatter(g, x, y + 0.6, z, [L.deep, L.hue], Math.round(12 * k), 4, 0.14, 0.9, -1, 3);
  },
};

const tone = (g, ...a) => { try { g.audio?.tone?.(...a); } catch { /* node tests stub audio */ } };

/** A circle: what was coming lands on it. `k` is how much of its stuff is thrown up. */
export function boom(g, L, x, y, z, r, { k = 1, crack = true, light = 4 } = {}) {
  g.vfx.ring(x, y + 0.12, z, { color: L.hue, r0: 0.4, r1: r * 1.05, life: 0.42, thick: 0.26 });
  g.vfx.ring(x, y + 0.08, z, { color: L.hi, r0: 0.2, r1: r * 0.7, life: 0.26, thick: 0.4, gain: 0.8 });
  if (crack && L.stuff !== 'steam' && L.stuff !== 'threads') g.vfx.crack(x, z, Math.min(5, r * 0.85), { hot: soil(L).hot, life: 4 });
  if (L.mark) g.vfx.scorch(x, z, r * 0.8, L.mark, 0.42, 5);
  if (light) g.vfx.flash(x, y + 1.2, z, L.hue, light, 0.26, 10 + r);
  STUFF[L.stuff](g, L, x, y, z, r, k * 1.6);
}

/** A lane, `w` wide, from `from` to `to` metres out along `yaw`: it runs out over `secs`. */
export function lane(g, L, x, y, z, yaw, from, to, w, { secs = 0.2, step = 0, k = 0.6, tear = true, streak = true } = {}) {
  const [s, c] = [Math.sin(yaw), Math.cos(yaw)];
  const n = Math.max(2, Math.round((to - from) / (step || Math.max(2, w * 0.9))));
  if (streak) {
    g.vfx.streak({ x: x + s * from, y: y + 0.5, z: z + c * from }, { x: x + s * to, y: y + 0.35, z: z + c * to }, { color: L.hi, width: Math.min(1.2, w * 0.24), life: 0.22 });
    g.vfx.streak({ x: x + s * from, y: y + 0.42, z: z + c * from }, { x: x + s * to, y: y + 0.28, z: z + c * to }, { color: L.hue, width: Math.min(3.4, w * 0.7), life: 0.34 });
  }
  if (tear) rupture(g, x, y, z, yaw, from, to, soil(L), { w: w * 0.55, secs });
  for (let i = 0; i < n; i++) {
    const d = from + ((i + 0.5) / n) * (to - from);
    later(g, ((i + 0.5) / n) * secs, () => STUFF[L.stuff](g, L, x + s * d, y, z + c * d, w * 0.5, k));
  }
}

/** A ring of ground from `r0` to `r1`, outward over `secs`. */
export function hoop(g, L, x, y, z, r0, r1, { secs = 0.14, n = 10, k = 0.5, heave = true } = {}) {
  g.vfx.ring(x, y + 0.12, z, { color: L.hue, r0, r1: r1 * 1.02, life: 0.5, thick: 0.3 });
  g.vfx.ring(x, y + 0.2, z, { color: L.hi, r0: r0 * 0.8, r1: r1 * 0.9, life: 0.36, thick: 0.14, delay: 0.05 });
  if (heave) upheaval(g, x, y, z, r0, r1, soil(L), { n: 8, secs });
  const mid = (r0 + r1) / 2;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + x;
    const d = i % 2 ? mid * 0.86 : mid * 1.16;
    later(g, (i % 2) * secs, () => STUFF[L.stuff](g, L, x + Math.sin(a) * d, y, z + Math.cos(a) * d, (r1 - r0) * 0.3, k));
  }
  g.vfx.flash(x, y + 1.4, z, L.hue, 4, 0.3, r1 + 8);
}

/** The bright edge a blade leaves on the air: a flat arc `r` out round (x, z), `sweep` radians of it, middle at `yaw`. */
export function edge(g, L, x, y, z, yaw, r, { sweep = 2.4, thick = 1.1, life = 0.26 } = {}) {
  g.vfx.slashArc(x, y, z, yaw, { radius: r, thick, sweep, color: L.hue, life });
  g.vfx.slashArc(x, y + 0.05, z, yaw, { radius: r * 0.99, thick: thick * 0.35, sweep: sweep * 0.94, color: L.hi, life: life * 0.8 });
}

/** A shaft of light or a jet from one point to another. */
export function beam(g, L, a, b, width, life = 0.3) {
  g.vfx.streak(a, b, { color: L.hue, width, life });
  g.vfx.streak(a, b, { color: L.hi, width: width * 0.4, life: life * 0.8 });
}

/** Everything the attack is made of, drawn in to a point while it winds up. `rate` motes a second from `r` metres round. */
export function gather(m, L, p, { rate = 26, r = 2.4, size = 0.1, key = 'draw' } = {}) {
  for (const { R } of monsterEvents(m, key, rate)) {
    const a = R() * TAU;
    const d = r * (0.6 + R() * 0.7);
    m.game.fx.emit(p.x + Math.cos(a) * d, p.y + (R() - 0.5) * r * 1.3, p.z + Math.sin(a) * d, -Math.cos(a) * d * 2.5, 0, -Math.sin(a) * d * 2.5, [L.hi, L.hue, L.deep][(R() * 3) | 0], size, 0.38, 0);
  }
}

/** Motes rising off a body, or off the ground it is about to strike. */
export function rise(m, L, at, { rate = 14, r = 1, up = 1.2, size = 0.08, life = 0.7, g = -0.6, key = 'rise' } = {}) {
  for (const { R } of monsterEvents(m, key, rate)) {
    const a = R() * TAU;
    const d = r * Math.sqrt(R());
    m.game.fx.emit(at.x + Math.cos(a) * d, at.y + R() * 0.2, at.z + Math.sin(a) * d, 0, up * (0.6 + R() * 0.8), 0, [L.hi, L.hue, L.deep][(R() * 3) | 0], size, life, g);
  }
}

/** What falls off a thing that is wet: drops from a point, down. */
export function drip(m, L, at, { rate = 8, r = 0.3, size = 0.08, key = 'drip' } = {}) {
  for (const { R } of monsterEvents(m, key, rate)) m.game.fx.emit(at.x + (R() - 0.5) * r * 2, at.y, at.z + (R() - 0.5) * r * 2, 0, 0, 0, [L.hue, L.deep][(R() * 2) | 0], size, 0.7, 9);
}

/** The sound of a blow: `low` for its weight, `high` for what it rings on. */
export function thud(g, low = 50, high = 160, vol = 0.2) {
  tone(g, low, 0.5, 'square', vol, -low * 0.45);
  tone(g, high, 0.22, 'sawtooth', vol * 0.55, -high * 0.55);
}
export function chime(g, hz = 660, vol = 0.12, n = 3) {
  for (let i = 0; i < n; i++) later(g, i * 0.05, () => tone(g, hz * [1, 1.5, 2, 2.5][i % 4], 0.5, 'triangle', vol * (1 - i * 0.18), -20));
}
export { later, scatter, tone };
