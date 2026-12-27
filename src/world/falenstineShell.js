import { hash3, mix, shade } from '../engine/voxel.js';
import { SKIN, pieces } from './joinery.js';
import { KEEP } from '../data/falenstine.js';
import { roomAt } from './falenstineFloor.js';
import { PALE_STONE, STONE, TRIM, GOLD, Wall, archPts, archRing, ashlar, block, corbels, crownOn, onWall, stoneWindow, strip } from './falenstineKit.js';
import { trio } from './falenstineWalls.js';
import { IRON_DARK, lantern } from './furnish.js';

/**
 * The walls of Castle Falenstine's three storeys, from the plan's cells (src/data/falenstine.js): each of the fifteen rooms has
 * its own, of stone, marble, brick, daub, panelling or painted plaster. Walls between rooms are LOW, so the hunter is never
 * hidden behind one; the walls round a storey go up to HIGH with windows in them, and are drawn from inside alone.
 */

export const LOW = 4.5;
export const HIGH = 9.2;
const UP = [0, 1, 0];
const OAK = 0x7a4c2a;
const WALNUT = 0x563420;
const GREY = [0x8f959e, 0x838993, 0x9aa0a8, 0x767c87];
const DARK_GREY = [0x6c7480, 0x606874, 0x788090, 0x565e6a];
const HONEY = [0xd2c29c, 0xc6b48c, 0xdccdaa, 0xbca982];
const BRICK = [0xa8583a, 0x9a4e34, 0xb46444, 0x8c4630];

/** What each room's walls are: `kind` the way they are built, then its colours; `glass` its windows. */
const LOOKS = {
  'great-hall': { kind: 'stone', tones: HONEY, trim: 0xe2d6b6, band: 0x8a2028, mark: 'lozenge', glass: 0xffd28a },
  kitchens: { kind: 'brick', wash: 0xe8dcc0, glass: 0xffe2a8 },
  guardroom: { kind: 'stone', tones: GREY, trim: 0xb0b4ba, band: 0x24406e, mark: 'chevron', glass: 0xffd28a },
  servants: { kind: 'timber', wash: 0xe2d2ac, glass: 0xffe2a8 },
  armory: { kind: 'stone', tones: DARK_GREY, trim: 0x8c939e, band: 0x4a1c1e, mark: 'stud', glass: 0xffc070 },
  'throne-room': { kind: 'marble', wash: 0xe6ddcc, panel: 0x4c2470, dado: 0x5a3a70, glass: 0xd8b0ff },
  council: { kind: 'panel', wood: WALNUT, wash: 0x2c5a46, mark: 'crown', glass: 0xffe2a8 },
  library: { kind: 'panel', wood: OAK, wash: 0x24487a, mark: 'leaf', glass: 0xffe2a8 },
  ballroom: { kind: 'marble', wash: 0xf2ead8, panel: 0xa8c4d8, dado: 0xc8a0a0, glass: 0xffeec4 },
  chapel: { kind: 'arcade', tones: PALE_STONE, wash: 0x1e3a78, glass: 0x9cc8ff },
  gallery: { kind: 'marble', wash: 0xeee2c8, panel: 0x7c2230, dado: 0x6e2a34, glass: 0xffe2a8 },
  chambers: { kind: 'panel', wood: WALNUT, wash: 0x5a2a7c, mark: 'flower', glass: 0xffd8a0 },
  treasury: { kind: 'vault', tones: DARK_GREY, glass: 0xffc870 },
  observatory: { kind: 'stars', wood: WALNUT, wash: 0x16244e, glass: 0x8ab4ff },
  'war-room': { kind: 'panel', wood: OAK, wash: 0x7a2420, mark: 'sword', glass: 0xffd28a },
};
export const lookOf = (room) => LOOKS[room];

const MARBLE = SKIN.MARBLE;

/** A moulding from y to y + h where the wall is whole at that height. */
function rail(K, s, y, h, out, color, { stuff = SKIN.STONE, slope = 0, skip = 'a' } = {}) {
  for (const [a, b] of s.course(y, y + h)) for (let l = a; l < b - 0.01;) {
    const e = b - l < 5.6 ? b : l + 4;
    block(K, s, l, e, y, y + h, 0, out, shade(color, 0.97 + hash3(Math.round(l), y * 7, s.len, 911) * 0.06), { stuff, slope, skip });
    l = e;
  }
}
/** One flat coat of paint or plaster, in lengths so its shades can differ a little. */
function coat(K, s, y0, y1, color, stuff = SKIN.PLASTER, d = 0.004, over = s.course(y0, y1)) {
  K.of(stuff, s.u);
  for (const [a, b] of over) { K.next(); K.face([s.at(a, y0, d), s.at(b, y0, d), s.at(b, y1, d), s.at(a, y1, d)], s.n, color); }
  K.of();
}
/** A flat figure laid on a wall: `pts` in metres from (l, y). */
function mark(K, s, l, y, pts, color, d = 0.02, stuff = SKIN.BRASS) {
  K.next();
  K.of(stuff).face(pts.map(([a, b]) => s.at(l + a, y + b, d)), s.n, color, { rims: pts.length < 5 ? pts.map(() => 1) : undefined });
  K.of();
}
const ring = (r, n, spin = 0, squash = 1) => Array.from({ length: n }, (_, k) => [Math.cos((k / n) * Math.PI * 2 + spin) * r, Math.sin((k / n) * Math.PI * 2 + spin) * r * squash]);

/** What is painted over and over on plaster. */
const MARKS = {
  crown(K, s, l, y, c) { onWall(K, s, l, y, 0, () => crownOn(K, () => 0.012, 0, 0.3, c)); },
  leaf(K, s, l, y, c) { for (const q of [-0.9, 0, 0.9]) mark(K, s, l, y, [[0, -0.12], [Math.sin(q) * 0.12 + 0.05 * Math.cos(q), 0.04 * Math.cos(q)], [Math.sin(q) * 0.22, Math.cos(q) * 0.2], [Math.sin(q) * 0.12 - 0.05 * Math.cos(q), 0.06 * Math.cos(q)]], c, 0.012); },
  flower(K, s, l, y, c) {
    for (let k = 0; k < 5; k++) { const a = k * 1.2566 + 1.5708; const p = (r, o) => [Math.cos(a + o) * r, Math.sin(a + o) * r]; mark(K, s, l, y, [p(0.04, 0), p(0.13, -0.36), p(0.19, 0), p(0.13, 0.36)], c, 0.012); }
  },
  sword(K, s, l, y, c) { for (const q of [-1, 1]) { strip(K, s, [l - q * 0.14, y - 0.18], [l + q * 0.14, y + 0.18], 0.035, 0, 0.014, c, { stuff: SKIN.BRASS }); strip(K, s, [l - q * 0.15, y - 0.06], [l - q * 0.04, y - 0.14], 0.03, 0, 0.018, c, { stuff: SKIN.BRASS }); } },
};
/** The band painted under a wall's head, and what runs along it. */
function frieze(K, s, y0, y1, look) {
  coat(K, s, y0, y1, look.band, SKIN.PLASTER, 0.02);
  for (const y of [y0 - 0.05, y1 - 0.04]) rail(K, s, y, 0.09, 0.06, GOLD, { stuff: SKIN.BRASS });
  const m = (y0 + y1) / 2;
  for (const [a, b] of s.course(y0, y1)) {
    const n = Math.max(1, Math.round((b - a) / 1.15));
    for (let k = 0; k < n; k++) {
      const l = a + ((k + 0.5) / n) * (b - a);
      if (look.mark === 'lozenge') {
        if (k % 3 === 1) onWall(K, s, l, m, 0, () => crownOn(K, () => 0.03, 0.02, 0.42, GOLD));
        else { mark(K, s, l, m, [[-0.24, 0], [0, -0.17], [0.24, 0], [0, 0.17]], GOLD, 0.03); mark(K, s, l, m, [[-0.12, 0], [0, -0.085], [0.12, 0], [0, 0.085]], look.band, 0.036, SKIN.PLASTER); }
      } else if (look.mark === 'chevron') for (const q of [-0.2, 0.12]) { strip(K, s, [l + q, m - 0.16], [l + q + 0.17, m], 0.07, 0.02, 0.034, 0xc8ced8, { stuff: SKIN.IRON }); strip(K, s, [l + q + 0.17, m], [l + q, m + 0.16], 0.07, 0.02, 0.034, 0xc8ced8, { stuff: SKIN.IRON }); }
      else K.turn(s.at(l, m, 0.02), s.n, [[0.13, 0], [0.12, 0.04, 0x8d939e], [0, 0.09, 0xa8aeb8]], { sides: 6, stuff: SKIN.IRON, smooth: false });
    }
  }
}
/** A flat pier against the wall, on a foot and under a head: `gilt` rings it. */
function pier(K, s, l, top, { w = 0.72, out = 0.14, color = TRIM, stuff = SKIN.STONE, gilt = false } = {}) {
  const h = w / 2;
  block(K, s, l - h - 0.09, l + h + 0.09, 0, 0.42, 0, out + 0.07, color, { slope: 0.05, skip: 'an', stuff });
  block(K, s, l - h, l + h, 0.42, top - 0.34, 0, out, shade(color, 0.94), { skip: 'anf', stuff });
  // A sunk field down its face.
  block(K, s, l - h * 0.5, l + h * 0.5, 0.62, top - 0.56, out, out + 0.02, shade(color, 1.05), { skip: 'a', stuff });
  if (gilt) for (const y of [0.42, top - 0.4]) block(K, s, l - h - 0.03, l + h + 0.03, y, y + 0.07, 0, out + 0.04, GOLD, { stuff: SKIN.BRASS });
  block(K, s, l - h - 0.06, l + h + 0.06, top - 0.33, top - 0.2, 0, out + 0.05, color, { stuff });
  block(K, s, l - h - 0.13, l + h + 0.13, top - 0.2, top, 0, out + 0.1, shade(color, 1.05), { stuff });
}
/** Framed boards from y0 to y1: stiles, rails and a raised field in each. */
function panels(K, s, y0, y1, wood, wide = 1.2) {
  coat(K, s, y0, y1, shade(wood, 0.72), SKIN.WOOD, 0.006);
  for (const y of [y0, y1 - 0.16]) rail(K, s, y, 0.16, 0.055, shade(wood, 1.02), { stuff: SKIN.WOOD });
  for (const [a, b] of s.course(y0, y1)) {
    const n = Math.max(1, Math.round((b - a) / wide));
    const w = (b - a) / n;
    for (let k = 0; k <= n; k++) {
      const l = Math.min(b - 0.07, Math.max(a + 0.07, a + k * w));
      block(K, s, l - 0.07, l + 0.07, y0 + 0.16, y1 - 0.16, 0, 0.05, shade(wood, 0.96 + hash3(k, 4, s.len, 912) * 0.1), { stuff: SKIN.WOOD, grain: UP, skip: 'anf' });
      if (k < n) block(K, s, a + k * w + 0.19, a + (k + 1) * w - 0.19, y0 + 0.28, y1 - 0.28, 0, 0.04, shade(wood, 1 + hash3(k, 5, s.len, 912) * 0.16), { stuff: SKIN.WOOD, grain: UP, taper: 0.02 });
    }
  }
}
/** Marks set in rows over plaster, every other row moved over. */
function sprinkle(K, s, y0, y1, what, color, step = 1.05) {
  const rows = Math.max(1, Math.floor((y1 - y0) / 0.75));
  for (let r = 0; r < rows; r++) {
    const y = y0 + ((r + 0.5) / rows) * (y1 - y0);
    for (const [a, b] of s.course(y - 0.25, y + 0.25)) {
      const n = Math.floor((b - a) / step);
      for (let k = 0; k < n - (r % 2); k++) MARKS[what](K, s, a + (b - a - (n - 1) * step) / 2 + (k + (r % 2) / 2) * step, y, color);
    }
  }
}

/** A wall up to LOW, by the way it is built. `piers` are where along it something stands out, `seed` its own luck. */
const BUILD = {
  stone(K, s, look, piers, seed) {
    rail(K, s, 0, 0.3, 0.1, shade(look.trim, 0.86), { slope: 0.03, skip: 'an' });
    ashlar(K, s, 0.3, 2.9, { row: 0.65, long: 1.4, tones: look.tones, seed });
    frieze(K, s, 2.95, 3.6, look);
    ashlar(K, s, 3.62, LOW - 0.2, { row: 0.68, long: 1.6, tones: look.tones, seed: seed + 1 });
    for (const l of piers) pier(K, s, l, 2.9, { color: look.trim });
  },
  brick(K, s, look, piers, seed) {
    rail(K, s, 0, 0.24, 0.1, 0x8e8478, { slope: 0.03, skip: 'an' });
    ashlar(K, s, 0.24, 1.5, { row: 0.21, long: 0.62, tones: BRICK, mortar: 0xb8a88c, seed, out: 0.02, gap: 0.03 });
    rail(K, s, 1.5, 0.14, 0.1, OAK, { stuff: SKIN.WOOD });
    coat(K, s, 1.64, LOW - 0.2, look.wash);
    // A band of glazed tiles over the rail, and a beam under the head.
    for (const [a, b] of s.course(1.64, 2.1)) { const n = Math.round((b - a) / 0.46); for (let k = 0; k < n; k++) { const l = a + ((k + 0.5) / n) * (b - a); block(K, s, l - 0.21, l + 0.21, 1.67, 2.09, 0, 0.03, k % 2 ? 0x3c6ea0 : 0xe8e2d0, { stuff: MARBLE, skip: 'a' }); mark(K, s, l, 1.88, ring(0.1, 4), k % 2 ? 0xe8e2d0 : 0x3c6ea0, 0.035, MARBLE); } }
    rail(K, s, 3.7, 0.3, 0.12, shade(OAK, 0.85), { stuff: SKIN.WOOD });
    for (const l of piers) { block(K, s, l - 0.16, l + 0.16, 1.64, 3.7, 0, 0.12, shade(OAK, 0.92), { stuff: SKIN.WOOD, grain: UP, skip: 'anf' }); for (const q of [-1, 1]) strip(K, s, [l + q * 0.12, 3], [l + q * 0.75, 3.72], 0.18, 0, 0.1, shade(OAK, 0.88)); }
  },
  timber(K, s, look, piers, seed) {
    rail(K, s, 0, 0.34, 0.1, 0x8e8478, { slope: 0.03, skip: 'an' });
    coat(K, s, 0.34, LOW - 0.2, look.wash);
    for (const y of [0.34, 2.2, 4]) rail(K, s, y, 0.26, 0.1, shade(OAK, 0.8), { stuff: SKIN.WOOD });
    for (const [a, b] of s.course(0.6, 2.2)) {
      const n = Math.max(1, Math.round((b - a) / 2.4));
      const w = (b - a) / n;
      for (let k = 0; k <= n; k++) {
        const l = Math.min(b - 0.13, Math.max(a + 0.13, a + k * w));
        block(K, s, l - 0.13, l + 0.13, 0.6, 4, 0, 0.085, shade(OAK, 0.78 + hash3(k, 6, seed, 912) * 0.1), { stuff: SKIN.WOOD, grain: UP, skip: 'anf' });
        if (k < n) { const q = (k + seed) % 2; strip(K, s, [a + (k + q) * w + (q ? -0.12 : 0.12), 0.6], [a + (k + 1 - q) * w + (q ? 0.12 : -0.12), 2.2], 0.17, 0, 0.07, shade(OAK, 0.84)); }
      }
    }
  },
  marble(K, s, look, piers) {
    rail(K, s, 0, 0.36, 0.12, 0xd8d0c0, { slope: 0.04, skip: 'an', stuff: MARBLE });
    coat(K, s, 0.36, 1.35, look.dado, MARBLE);
    rail(K, s, 1.35, 0.14, 0.1, 0xe8e2d4, { stuff: MARBLE });
    coat(K, s, 1.49, LOW - 0.2, look.wash);
    // Between the piers, fields of silk in gilt frames.
    for (const [a, b] of s.course(1.6, 4.1)) {
      const cuts = [a, ...piers.filter((l) => l > a && l < b), b];
      for (let k = 1; k < cuts.length; k++) {
        const [p, q] = [cuts[k - 1] + (k > 1 ? 0.7 : 0.35), cuts[k] - (k < cuts.length - 1 ? 0.7 : 0.35)];
        const n = Math.max(1, Math.round((q - p) / 2.7));
        for (let i = 0; i < n; i++) {
          const [x0, x1] = [p + ((q - p) * i) / n + 0.13, p + ((q - p) * (i + 1)) / n - 0.13];
          if (x1 - x0 < 0.5) continue;
          coat(K, s, 1.75, 3.95, look.panel, SKIN.CLOTH, 0.012, [[x0, x1]]);
          for (const [f, t] of [[[x0, 1.75], [x1, 1.75]], [[x1, 1.75], [x1, 3.95]], [[x1, 3.95], [x0, 3.95]], [[x0, 3.95], [x0, 1.75]]]) strip(K, s, f, t, 0.09, 0, 0.045, GOLD, { stuff: SKIN.BRASS });
          // The dado has a slab of its own under each.
          block(K, s, x0 + 0.05, x1 - 0.05, 0.52, 1.2, 0, 0.025, mix(look.dado, 0xffffff, 0.24), { stuff: MARBLE, skip: 'a' });
          for (let g = 0; g < Math.round((x1 - x0) / 0.62); g++) for (let r = 0; r < 3; r++) MARKS.flower(K, s, x0 + ((g + 0.5) * (x1 - x0)) / Math.round((x1 - x0) / 0.62), 2.1 + r * 0.72 + (g % 2 ? 0.18 : -0.05), mix(look.panel, GOLD, 0.45));
        }
      }
    }
    rail(K, s, 4.12, 0.08, 0.07, GOLD, { stuff: SKIN.BRASS });
    for (const l of piers) pier(K, s, l, LOW - 0.2, { color: 0xeee8da, stuff: MARBLE, gilt: true });
  },
  panel(K, s, look) {
    rail(K, s, 0, 0.26, 0.09, shade(look.wood, 0.8), { stuff: SKIN.WOOD, skip: 'an' });
    panels(K, s, 0.26, 2, look.wood);
    rail(K, s, 2, 0.11, 0.12, shade(look.wood, 1.16), { stuff: SKIN.WOOD });
    coat(K, s, 2.11, 4.05, look.wash);
    sprinkle(K, s, 2.25, 4, look.mark, mix(look.wash, GOLD, 0.6));
    rail(K, s, 4.05, 0.1, 0.07, GOLD, { stuff: SKIN.BRASS });
    rail(K, s, 4.15, 0.16, 0.1, look.wood, { stuff: SKIN.WOOD });
  },
  arcade(K, s, look, piers, seed) {
    rail(K, s, 0, 0.7, 0.2, 0xd8d2c2, { slope: 0.05, skip: 'an' });
    ashlar(K, s, 0.7, LOW - 0.2, { row: 0.6, long: 1.2, tones: look.tones, seed });
    for (const [a, b] of s.course(0.8, 4)) {
      const n = Math.max(1, Math.round((b - a) / 1.9));
      const w = (b - a) / n;
      for (let k = 0; k < n; k++) {
        const l = a + (k + 0.5) * w;
        const pts = archPts(l, 0.8, w - 0.42, 3.1, 'point', 8);
        K.next();
        K.of(SKIN.PLASTER).face(pts.map((p) => s.at(p[0], p[1], 0.06)), s.n, k % 2 ? look.wash : shade(look.wash, 1.16));
        K.of();
        archRing(K, s, pts, { t: 0.14, out: 0.18, back: 0.05, color: TRIM, long: 1.6 });
        for (let q = 0; q < 6; q++) mark(K, s, l + (q % 2 ? 0.3 : -0.26) * (w / 1.9) * (q > 3 ? 0.6 : 1), 1.15 + q * 0.37, [[-0.07, 0], [0, -0.09], [0.07, 0], [0, 0.09]], GOLD, 0.066);
      }
      // A shaft stands before every meeting of two arches.
      for (let k = 0; k <= n; k++) K.turn(s.at(Math.min(b - 0.1, Math.max(a + 0.1, a + k * w)), 0.7, 0.12), 'y', [[0.14, 0], [0.14, 0.12, TRIM], [0.085, 0.2, TRIM], [0.085, 1.86, 0xb4bcd0], [0.15, 2.1, TRIM], [0.15, 2.2, TRIM]], { sides: 8, stuff: SKIN.STONE });
    }
  },
  vault(K, s, look, piers, seed) {
    rail(K, s, 0, 0.4, 0.14, 0x4c5460, { slope: 0.04, skip: 'an' });
    ashlar(K, s, 0.4, LOW - 0.2, { row: 0.95, long: 1.9, tones: look.tones, seed, out: 0.05, gap: 0.09, mortar: 0x30353e });
    for (const y of [1.18, 3.05]) {
      rail(K, s, y, 0.24, 0.09, 0x3c4048, { stuff: SKIN.IRON });
      for (const [a, b] of s.course(y, y + 0.24)) { const n = Math.round((b - a) / 0.8); for (let k = 0; k < n; k++) K.turn(s.at(a + ((k + 0.5) / n) * (b - a), y + 0.12, 0.09), s.n, [[0.075, 0], [0.06, 0.035, GOLD], [0, 0.05, GOLD]], { sides: 6, stuff: SKIN.BRASS, smooth: false }); }
    }
    for (const l of piers) block(K, s, l - 0.14, l + 0.14, 0.4, LOW - 0.2, 0, 0.1, 0x3c4048, { stuff: SKIN.IRON, skip: 'anf' });
  },
  stars(K, s, look, piers, seed) {
    rail(K, s, 0, 0.26, 0.09, shade(look.wood, 0.8), { stuff: SKIN.WOOD, skip: 'an' });
    panels(K, s, 0.26, 1.5, look.wood);
    rail(K, s, 1.5, 0.11, 0.12, GOLD, { stuff: SKIN.BRASS });
    coat(K, s, 1.61, LOW - 0.2, look.wash);
    heavens(K, s, 1.8, LOW - 0.35, seed);
  },
};

/** Gilt stars over a painted night, some of them joined into figures. */
function heavens(K, s, y0, y1, seed) {
  for (const [a, b] of s.course(y0, y1)) {
    const n = Math.floor((b - a) * (y1 - y0) * 0.55);
    let was = null;
    for (let k = 0; k < n; k++) {
      const l = a + 0.25 + hash3(k, 1, seed, 913) * (b - a - 0.5);
      const y = y0 + 0.1 + hash3(k, 2, seed, 913) * (y1 - y0 - 0.2);
      const r = 0.06 + hash3(k, 3, seed, 913) ** 3 * 0.17;
      // Two crossed splinters of gilt, the smaller stars one.
      const c = k % 5 ? 0xf0d890 : 0xd8e6ff;
      for (const [p, q] of r > 0.1 ? [[r, r * 0.24], [r * 0.24, r], [r * 0.4, r * 0.4]] : [[r * 0.7, r * 0.7]]) mark(K, s, l, y, [[-p, 0], [0, -q], [p, 0], [0, q]], c, 0.012);
      if (was && Math.hypot(was[0] - l, was[1] - y) < 1.9) strip(K, s, was, [l, y], 0.018, 0, 0.01, 0xa88c4c, { stuff: SKIN.BRASS });
      was = [l, y];
    }
  }
}

/** The wall over LOW, round a storey: more of the room's own, a window to every bay, and the ends of the roof's timbers. */
function dressHigh(K, G, s, look, bays, seed) {
  const wood = look.kind === 'panel' || look.kind === 'stars';
  const stone = look.tones ?? (look.kind === 'marble' || look.kind === 'arcade' ? PALE_STONE : look.kind === 'brick' ? BRICK : HONEY);
  rail(K, s, LOW - 0.2, 0.34, 0.16, look.kind === 'marble' ? 0xeee8da : wood ? shade(look.wood, 1.1) : look.trim ?? TRIM, { slope: 0.05, stuff: wood ? SKIN.WOOD : SKIN.STONE });
  if (look.kind === 'marble' || look.kind === 'timber' || look.kind === 'brick' || wood) {
    coat(K, s, LOW + 0.14, 8.3, look.kind === 'stars' ? look.wash : shade(look.wash, 0.94));
    if (look.kind === 'stars') heavens(K, s, LOW + 0.3, 8.2, seed + 9);
  } else ashlar(K, s, LOW + 0.14, 8.3, { row: 0.76, long: 1.7, tones: stone, seed: seed + 2 });
  const point = look.kind === 'arcade';
  for (let k = 0; k < bays; k++) {
    const l = ((k + 0.5) / bays) * s.len;
    const w = point ? 1.9 : 1.6;
    if (s.holes.some((h) => l + w > h[0] && l - w < h[2])) continue;
    if (point) stained(K, G, s, l, 4.9, w, 3.2, k + seed);
    else stoneWindow(K, G, s, l, 5.15, w, 2.6, { head: 'round', glass: look.glass, mull: 1, trans: 3, out: 0.2, t: 0.22, color: look.kind === 'marble' ? 0xeee8da : TRIM, hood: look.kind === 'stone' });
    if (look.kind === 'timber' || look.kind === 'brick') for (const q of [-1, 1]) block(K, s, l + q * (s.len / bays / 2) - 0.14, l + q * (s.len / bays / 2) + 0.14, LOW + 0.14, 8.3, 0, 0.1, shade(OAK, 0.82), { stuff: SKIN.WOOD, grain: UP, skip: 'anf' });
    else if (look.kind === 'marble' && k) pierHigh(K, s, (k / bays) * s.len);
  }
  // The plate the roof lies on, and its beams coming out of it.
  corbels(K, s, 8.3, { step: 1.9, w: 0.34, h: 0.5, out: 0.42, color: wood || look.wash ? shade(OAK, 0.9) : look.trim ?? TRIM });
  rail(K, s, 8.3, 0.3, 0.46, shade(OAK, 0.8), { stuff: SKIN.WOOD });
  const n = Math.round(s.len / 1.9);
  for (let k = 0; k < n; k++) { const l = ((k + 0.5) / n) * s.len; block(K, s, l - 0.17, l + 0.17, 8.6, 8.98, 0, 0.75 + (k % 2) * 0.12, shade(OAK, 0.88 + (k % 3) * 0.05), { stuff: SKIN.WOOD, grain: s.n, skip: 'a' }); }
  rail(K, s, 8.98, HIGH - 8.98, 0.3, shade(OAK, 0.7), { stuff: SKIN.WOOD });
}
const pierHigh = (K, s, l) => { block(K, s, l - 0.3, l + 0.3, LOW + 0.14, 8, 0, 0.12, 0xe6e0d2, { stuff: MARBLE, skip: 'anf' }); block(K, s, l - 0.4, l + 0.4, 7.7, 8, 0, 0.18, GOLD, { stuff: SKIN.BRASS }); };

/** A pointed light of coloured glass: quarries in lead, a roundel in the head, the tide and its star in the middle. */
function stained(K, G, s, l, y, w, h, seed) {
  const pts = archPts(l, y, w, h, 'point', 10);
  const COL = [0x2f6ad0, 0x2450a8, 0x3c9ad0, 0xb03040, 0xd8a030, 0x3a9a6a];
  const top = (dx) => y + h - w * 0.866 + Math.sqrt(Math.max(0, w * w - (Math.abs(dx) + w / 2) ** 2));
  const [nx, ny] = [6, 11];
  G.of(SKIN.BARE);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const [a, b] = [-w / 2 + (w * i) / nx, -w / 2 + (w * (i + 1)) / nx];
    const [c, d] = [y + (h * j) / ny, y + (h * (j + 1)) / ny];
    const [ta, tb] = [Math.min(d, top(a)), Math.min(d, top(b))];
    if (Math.max(ta, tb) <= c + 0.01) continue;
    const [mx, my] = [(a + b) / 2, (c + d) / 2 - y - h * 0.5];
    const r = Math.hypot(mx, my * 0.9);
    const col = r < 0.36 ? 0xffe090 : r < 0.62 ? 0xd8a030 : my < -0.4 && (i + j) % 2 ? 0x3cb0c0 : i === 0 || i === nx - 1 ? COL[3 + ((j + seed) % 3)] : COL[(i * 2 + j + seed) % 3];
    G.next();
    G.face([[a, c], [b, c], [b, Math.max(c, tb)], [a, Math.max(c, ta)]].map((p) => s.at(l + p[0], p[1], 0.065)), s.n, shade(col, 0.8 + hash3(i, j, seed, 914) * 0.3));
  }
  G.of();
  for (let i = 1; i < nx; i++) { const x = -w / 2 + (w * i) / nx; strip(K, s, [l + x, y], [l + x, top(x)], i === nx / 2 ? 0.07 : 0.022, 0.06, i === nx / 2 ? 0.13 : 0.08, 0x2a2830, { stuff: SKIN.IRON }); }
  for (let j = 1; j < ny; j++) { const yy = y + (h * j) / ny; let x = w / 2; while (x > 0.05 && top(x) < yy) x -= 0.05; if (x > 0.1) strip(K, s, [l - x, yy], [l + x, yy], 0.022, 0.06, 0.08, 0x2a2830, { stuff: SKIN.IRON }); }
  archRing(K, s, pts, { t: 0.26, out: 0.24, back: 0.03, color: TRIM });
  archRing(K, s, archPts(l, y, w + 0.52, h + 0.3, 'point', 10), { t: 0.12, out: 0.32, color: shade(TRIM, 1.04), foot: true, long: 3 });
  block(K, s, l - w / 2 - 0.4, l + w / 2 + 0.4, y - 0.2, y, 0, 0.36, TRIM, { slope: 0.06 });
}

/** An arched way through the outer wall, `w` wide, to the stairs: they go up inside it, or (`down`) under the floor. */
function stairArch(K, G, s, l, { w, h, down, tones }) {
  const pts = archPts(l, 0, w, h, 'round', 12);
  const D = down ? 6.4 : 4.4;
  // What is left of the square hole over the arch.
  const mid = pts.slice(1, -1);
  for (let k = 1; k < mid.length; k++) { K.next(); K.of(SKIN.STONE).face([mid[k - 1], mid[k], [mid[k][0], h + 0.1], [mid[k - 1][0], h + 0.1]].map((p) => s.at(p[0], p[1], 0.02)), s.n, tones[k % 4]); }
  K.of();
  archRing(K, s, pts, { t: 0.36, out: 0.2, back: -D, color: TRIM, long: 0.8 });
  archRing(K, s, archPts(l, 0, w + 0.72, h + 0.36, 'round', 12), { t: 0.12, out: 0.3, color: GOLD, long: 2.4, stuff: SKIN.BRASS });
  // The far end, a door in it with light behind.
  const foot = down ? -3.6 : 0;
  const end = new Wall(s.at(l - w / 2, foot, -D), s.u, w);
  ashlar(K, end, 0, h - foot, { row: 0.6, long: 1.2, tones: tones.map((c) => shade(c, down ? 0.34 : 0.7)), seed: 5 });
  const [dw, dh, dy] = down ? [1.8, 2.9, 0] : [2.2, 2.5, 5.4];
  const door = archPts(w / 2, dy, dw, dh, 'round', 8);
  G.next();
  G.of(SKIN.BARE).face(door.map((p) => end.at(p[0], p[1], 0.06)), end.n, 0xc87a30);
  G.of();
  archRing(K, end, door, { t: 0.2, out: 0.16, back: 0.03, color: TRIM });
  if (!down) return;
  const n = 9;
  const [rise, run] = [3.6 / n, 0.56];
  for (let k = 0; k < n; k++) {
    const [y, d] = [-k * rise, -0.1 - k * run];
    for (const [a, b, c, st] of [[-w / 2, -0.95, tones[k % 4], SKIN.STONE], [-0.95, 0.95, 0x8a2430, SKIN.CLOTH], [0.95, w / 2, tones[(k + 2) % 4], SKIN.STONE]]) {
      K.next();
      K.of(st).face([s.at(l + a, y, d), s.at(l + b, y, d), s.at(l + b, y, d - run), s.at(l + a, y, d - run)], UP, c, { rims: [1, 0, 0, 0] });
      K.face([s.at(l + a, y - rise, d - run), s.at(l + b, y - rise, d - run), s.at(l + b, y, d - run), s.at(l + a, y, d - run)], s.n, shade(c, 0.7));
    }
  }
  K.next();
  K.of(SKIN.STONE).face([s.at(l - w / 2, -3.6, -0.1 - n * run), s.at(l + w / 2, -3.6, -0.1 - n * run), s.at(l + w / 2, -3.6, -D), s.at(l - w / 2, -3.6, -D)], UP, tones[1]);
  // A lamp on a chain under the vault.
  onWall(K, s, l, h - 1.75, -2.4, () => {
    K.rod([0, 0.5, 0], [0, 1.8, 0], 0.025, IRON_DARK, { sides: 5, stuff: SKIN.IRON });
    onWall(G, s, l, h - 1.75, -2.4, () => lantern(K, G, { w: 0.42, h: 0.56, metal: 0x8a6a2a }));
  });
  // The sides of the well under the floor, the edge of the floor, and a post with a lamp to either hand.
  for (const q of [-1, 1]) {
    const side = q < 0 ? new Wall(s.at(l - w / 2, -3.6, -D), s.n, D) : new Wall(s.at(l + w / 2, -3.6, 0), s.n.map((v) => -v), D);
    ashlar(K, side, 0, 3.6, { row: 0.6, long: 1.2, tones: tones.map((c) => shade(c, 0.6)), seed: 8 + q });
    onWall(K, s, l + q * (w / 2 + 0.62), 0, 0.42, () => {
      K.box(-0.26, 0, -0.26, 0.26, 1.5, 0.26, TRIM, { stuff: SKIN.STONE, skip: 'n' });
      K.box(-0.33, 1.5, -0.33, 0.33, 1.66, 0.33, shade(TRIM, 1.04), { stuff: SKIN.STONE });
      K.orb([0, 1.9, 0], 0.24, GOLD, { rows: 6, sides: 10, stuff: SKIN.BRASS });
    });
  }
}

/** Where the stairs go through the outer walls: { level, z (which end), down }. */
const STAIRS = [{ level: 1, end: 0 }, { level: 2, end: 0 }, { level: 2, end: 1, down: true }, { level: 3, end: 1, down: true }];
/** The cells, in the castle's map, that a stair down takes out of the floor under the outer wall. */
export const isStairwell = (f, x, z) => STAIRS.some((q) => q.down && q.level === f.level) && x >= 337 && x < 343 && z >= f.z1 - 2;

/**
 * The walls of one floor. Returns { walls, lamps }: `walls` holds the models by the side of the storey they close, { n, s, w, e }, and
 * those between rooms, `in`, so that a side the camera looks through can be left out; `lamps` are the spots where a light belongs on
 * a wall, { x, z, yaw, room, out, side } in the floor's own cells.
 */
export function buildFloorShell(plan, f) {
  const hands = Object.fromEntries(['in', 'n', 's', 'w', 'e'].map((k, i) => [k, trio(140 + (f.level || 0) * 5 + i)]));
  const [w, d] = [f.x1 - f.x0, f.z1 - f.z0];
  const cell = (x, z) => (x < 0 || z < 0 || x >= w || z >= d ? 0 : plan.cls[(f.z0 + z) * plan.W + f.x0 + x]);
  const wall = (x, z) => cell(x, z) === 10;
  const lamps = [];
  const face = (o, u, len, room, outer) => {
    const s = new Wall(o, u, len);
    const seed = Math.round(o[0] * 3 + o[2] * 7);
    const side = !outer ? 'in' : s.n[2] > 0.5 ? 'n' : s.n[2] < -0.5 ? 's' : s.n[0] > 0.5 ? 'w' : 'e';
    const [K, G] = hands[side];
    const look = LOOKS[room];
    const stair = outer && s.n[2] ? STAIRS.find((q) => q.level === f.level && (q.end ? s.n[2] < 0 : s.n[2] > 0)) : null;
    /** How far along the wall the stairs' middle lies. */
    const at = stair && Math.abs(340 - f.x0 - o[0]);
    const hall = room === 'great-hall' || room === 'throne-room' || room === 'gallery';
    if (stair && hall) s.hole(at - (stair.down ? 2.6 : 3.95), 0, at + (stair.down ? 2.6 : 3.95), stair.down ? 5.3 : 8.1);
    const bays = Math.max(1, Math.round(len / 9.5));
    const piers = [];
    for (let k = 1; k < bays; k++) {
      const l = (k / bays) * len;
      if (!s.holes.some((h) => l > h[0] - 0.8 && l < h[2] + 0.8)) piers.push(l);
    }
    BUILD[look.kind](K, s, look, piers, seed);
    const on = piers.length ? piers : len > 6 ? [len / 2] : [];
    for (const l of on) { const p = s.at(l, 0); lamps.push({ x: p[0], z: p[2], yaw: Math.atan2(s.n[0], s.n[2]), room, out: look.kind === 'marble' ? 0.16 : look.kind === 'stone' ? 0.15 : 0.12, side }); }
    if (outer) dressHigh(K, G, s, look, bays, seed);
    else rail(K, s, LOW - 0.2, 0.2, 0.13, shade(TRIM, 1.02));
    if (stair && hall) stairArch(K, G, s, at, { w: stair.down ? 5.2 : 7.9, h: stair.down ? 5.2 : 8, down: stair.down, tones: look.tones ?? PALE_STONE });
  };
  // Along each line between cells, the runs where a room meets its wall, parted where one room gives way to the next.
  const runs = (n, side) => {
    const out = [];
    for (let k = 0; k < n; k++) {
      const v = side(k);
      const last = out[out.length - 1];
      if (last && last.v === v && last.b === k) last.b = k + 1;
      else if (v != null) out.push({ v, a: k, b: k + 1 });
    }
    return out;
  };
  const look = (x, z, i, j) => (wall(x, z) && (cell(x + i, z + j) === 9 || cell(x + i, z + j) === 11) ? roomAt(f.x0 - KEEP.lx0 + x + i + 0.5, f.z0 + z + j + 0.5) : null);
  const edge = (x, z) => x < 2 || z < 2 || x >= w - 2 || z >= d - 2;
  for (let z = 0; z < d; z++) {
    for (const { v, a, b } of runs(w, (x) => look(x, z, 0, 1))) face([a, 0, z + 1], [1, 0, 0], b - a, v, edge(5, z));
    for (const { v, a, b } of runs(w, (x) => look(x, z, 0, -1))) face([b, 0, z], [-1, 0, 0], b - a, v, edge(5, z));
  }
  for (let x = 0; x < w; x++) {
    for (const { v, a, b } of runs(d, (z) => look(x, z, 1, 0))) face([x + 1, 0, b], [0, 0, -1], b - a, v, edge(x, 5));
    for (const { v, a, b } of runs(d, (z) => look(x, z, -1, 0))) face([x, 0, a], [0, 0, 1], b - a, v, edge(x, 5));
  }
  // Where a wall between rooms meets the one round the storey, a buttress goes on up from it to the roof.
  for (const x of [f.hall.x0 - 2 - f.x0, f.hall.x1 - f.x0]) for (const [side, s] of [['n', new Wall([x, 0, 2], [1, 0, 0], 2)], ['s', new Wall([x + 2, 0, d - 2], [-1, 0, 0], 2)]]) {
    const [K] = hands[side];
    ashlar(K, s, LOW, 8.3, { row: 0.76, long: 1.2, tones: PALE_STONE, seed: x });
    block(K, s, 0.3, 1.7, LOW, 7.6, 0, 0.34, shade(TRIM, 0.95), { skip: 'anf', slope: 0.2 });
    block(K, s, 0.16, 1.84, LOW, 5, 0, 0.44, TRIM, { slope: 0.14, skip: 'an' });
    block(K, s, 0.2, 1.8, 7.6, 7.95, 0, 0.44, shade(TRIM, 1.04));
    block(K, s, 0, 2, 7.95, 8.3, 0, 0.5, TRIM);
    rail(K, s, 8.3, 0.3, 0.46, shade(OAK, 0.8), { stuff: SKIN.WOOD });
    block(K, s, 0.75, 1.25, 8.6, 8.98, 0, 1, shade(OAK, 0.9), { stuff: SKIN.WOOD, grain: s.n, skip: 'a' });
    rail(K, s, 8.98, HIGH - 8.98, 0.3, shade(OAK, 0.7), { stuff: SKIN.WOOD });
  }
  const [K] = hands.in;
  // The tops of the walls between rooms: a coping in long slabs, a gilt ball at every end.
  const done = new Set();
  const inner = (i, j) => wall(i, j) && !edge(i, j);
  K.of(SKIN.STONE);
  for (let z = 2; z < d - 2; z++) for (let x = 2; x < w - 2; x++) {
    if (!inner(x, z) || done.has(z * w + x)) continue;
    const free = (i, j) => inner(i, j) && !done.has(j * w + i);
    let [a, b] = [1, 1];
    while (a < 3 && free(x + a, z)) a++;
    while (b < 3 && Array.from({ length: a }, (_, i) => free(x + i, z + b)).every(Boolean)) b++;
    for (let j = 0; j < b; j++) for (let i = 0; i < a; i++) done.add((z + j) * w + x + i);
    K.next();
    K.face([[x, LOW, z + b], [x + a, LOW, z + b], [x + a, LOW, z], [x, LOW, z]], UP, shade(TRIM, 0.84 + ((x * 7 + z * 3) % 5) * 0.03), { rims: [-1, -1, -1, -1] });
  }
  K.of();
  doorPosts(K, f, cell);
  return { walls: Object.fromEntries(Object.entries(hands).map(([k, [J, G]]) => [k, pieces(J, G)])), lamps };
}

/** A pier to either hand of every doorway between rooms, a gilt ball on each. */
function doorPosts(K, f, cell) {
  const post = (x, z) => {
    K.box(x - 0.42, 0, z - 0.42, x + 0.42, 0.5, z + 0.42, shade(TRIM, 0.94), { stuff: SKIN.STONE, skip: 'n' });
    K.box(x - 0.34, 0.5, z - 0.34, x + 0.34, LOW - 0.3, z + 0.34, TRIM, { stuff: SKIN.STONE, skip: 'nf' });
    for (const y of [0.5, LOW - 0.42]) K.box(x - 0.38, y, z - 0.38, x + 0.38, y + 0.09, z + 0.38, GOLD, { stuff: SKIN.BRASS });
    K.box(x - 0.46, LOW - 0.3, z - 0.46, x + 0.46, LOW + 0.1, z + 0.46, shade(TRIM, 1.03), { stuff: SKIN.STONE });
    K.turn([x, LOW + 0.1, z], 'y', [[0.3, 0], [0.3, 0.08, TRIM], [0.14, 0.18, TRIM], [0.12, 0.24, GOLD, SKIN.BRASS]], { sides: 10, stuff: SKIN.STONE });
    K.orb([x, LOW + 0.56, z], 0.27, GOLD, { rows: 7, sides: 12, stuff: SKIN.BRASS });
  };
  for (const x of [f.hall.x0 - 2, f.hall.x1]) for (const r of f.rooms) {
    if ((r.side === 'E') !== (x < 340)) continue;
    const m = (r.z0 + r.z1) / 2 - f.z0;
    for (const z of [m - 3, m + 3]) for (const e of [0.12, 1.88]) post(x - f.x0 + e, z + (z < m ? -0.1 : 0.1));
  }
  for (const [a, b] of [[300, 306], [374, 380]]) for (const x of [a - 0.1, b + 0.1]) for (const z of [38.2, 40.8]) if (cell(Math.floor(x - f.x0 + (x === a - 0.1 ? 0.5 : -0.5)), 39)) post(x - f.x0, z);
}
