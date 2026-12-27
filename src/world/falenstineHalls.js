import { SKIN, pieces } from './joinery.js';
import { IRON_C, IRON_DARK, OAK, ROPE_C, barrel, column, crate, flame, lantern, ropeCoil } from './furnish.js';
import { chimney, door, gableRoof, post, windowSet } from './houseKit.js';
import {
  DEVICE, GOLD, ROOFS, ROOF_STUFF, SLATE, STONE, TRIM, WIN, Wall, archPts, archRing, arrowLoop, ashlar, awning, battlement, block, coneRoof, corbels, corners,
  course, finial, flag, flat, fourWalls, go, hangingSign, hash3, onWall, paving, plaster, roundBattlement, roundCorbels, roundWall, shade, stoneDoor, stoneWindow, strip, timber, wallBanner,
} from './falenstineKit.js';
import { pavilion, trio } from './falenstineWalls.js';

/**
 * Falenstine's houses and halls: timber-framed homes and shops over jettied floors, the tavern, the stable and the
 * warehouse, the stone halls of the guild, the exchange, the bank, the customs and the library, the open fish market, the
 * barracks, the cathedral and the Mage School. Every one has its door on +z and its ridge along x, but the cathedral.
 */

const TAU = Math.PI * 2;
const UP = [0, 1, 0];
const PLASTER = [0xeadfc6, 0xe2d6bb, 0xf0e6cf, 0xe6d3b0];
const TIMBER = 0x553720;
const PAINT = [0x2f5f7a, 0x7a3a30, 0x3f6a48, 0x6a4a78];

/** How high a hall's roof rises over its walls. */
const riseOf = (w, d) => Math.max(1.5, Math.round(Math.min(d, w) * 4 * 0.42) / 4);
const seedOf = (s) => [...`${s.kind}${s.v || 0}${s.sign || ''}`].reduce((q, c) => (q * 31 + c.charCodeAt(0)) % 9973, 7);

/* ------------------------------------ parts of a hall ------------------------------------ */

/** The stone foot of a hall, with its ledge, open where the door is. */
function footing(K, w, d, { h = 0.5, out = 0.22, gap = null, seed = 1, inset = 0 } = {}) {
  for (const [i, f] of Object.values(fourWalls(w + out * 2, d + out * 2)).entries()) {
    if (i === 0 && gap) f.hole(f.len / 2 - gap, 0.25, f.len / 2 + gap, h + 1);
    ashlar(K, f, 0, h - 0.06, { row: 0.45, long: 0.95, tones: STONE.map((c) => shade(c, 0.88)), seed: seed + i, out: 0.02 });
    const ledge = (a, b) => {
      K.next();
      K.of(SKIN.STONE, f.u).face([f.at(a, h - 0.06, 0.02), f.at(b, h - 0.06, 0.02), f.at(b, h, -out - inset), f.at(a, h, -out - inset)], UP, shade(TRIM, 0.92), { rims: [1, 0, 0, 0] });
    };
    if (i === 0 && gap) {
      ledge(0, f.len / 2 - gap);
      ledge(f.len / 2 + gap, f.len);
    } else ledge(0, f.len);
  }
  K.of();
}

/** A lantern hung with its foot at a point: its ironwork, and its flame among what glows. */
const lamp = (K, G, at, o) => K.in(at, 0, () => G.in(at, 0, () => lantern(K, G, o)));

/** One worn step before a door. */
const step = (K, f, l, w, y = 0.25, deep = 0.5) => {
  for (const s of [0, 1]) block(K, f, l - w / 2 + (s * w) / 2 + s * 0.01, l + (s * w) / 2, 0, y, 0, deep, shade(TRIM, 0.9 + s * 0.05), { skip: 'an', slope: 0.02 });
};

/** Where windows and posts go along a wall: `n` bays between a and b. */
const bays = (a, b, wide) => {
  const n = Math.max(1, Math.round((b - a) / wide));
  return Array.from({ length: n }, (_, k) => [a + ((b - a) * k) / n, a + ((b - a) * (k + 1)) / n]);
};

/**
 * One storey of a timber frame on a wall: sill, plate, posts, and a window, a cross, a brace or bare daub in each bay.
 * `plan` names the bays by turns; `gap` is the door's [l0, l1, y1].
 */
function framed(K, W, wall, y0, y1, plan, { gap = null, wide = 2.1, daub = PLASTER[0], frame = TIMBER, shutters = null, flowers = false, seed = 1, sillH = 1, winW = 1, winH = 1.35, cross = [1, 2] } = {}) {
  const L = wall.len;
  const list = gap ? [...bays(0, gap[0], wide), null, ...bays(gap[1], L, wide)] : bays(0, L, wide);
  if (gap) wall.hole(gap[0] + 0.24, y0 - 1, gap[1] - 0.24, gap[2]);
  const wins = [];
  const n = list.length;
  const kind = (k) => plan[Math.min(k, n - 1 - k) % plan.length];
  list.forEach((b, k) => {
    if (!b || kind(k) !== 'win') return;
    const w = Math.min(winW, b[1] - b[0] - 0.55);
    const l = (b[0] + b[1]) / 2 - w / 2;
    wins.push([l, y0 + sillH, w, k]);
    wall.hole(l, y0 + sillH, l + w, y0 + sillH + winH);
  });
  plaster(K, wall, y0, y1, daub);
  const bar = (a, b, w = 0.19, out = 0.055) => timber(K, wall, a, b, w, out, frame);
  if (gap) {
    bar([0, y0 + 0.1], [gap[0], y0 + 0.1]);
    bar([gap[1], y0 + 0.1], [L, y0 + 0.1]);
  } else bar([0, y0 + 0.1], [L, y0 + 0.1], 0.2);
  bar([0, y1 - 0.13], [L, y1 - 0.13], 0.26, 0.065);
  const [lo, hi] = [y0 + 0.2, y1 - 0.26];
  list.forEach((b, k) => {
    if (!b) return;
    if (k && list[k - 1]) bar([b[0], lo], [b[0], hi]);
    const [p, q] = [b[0] + 0.09, b[1] - 0.09];
    const what = kind(k);
    const left = k < n / 2;
    if (what === 'win') {
      const rail = y0 + sillH - 0.24;
      bar([p, rail], [q, rail], 0.15, 0.05);
      const m = (p + q) / 2;
      bar([left ? p : q, lo], [m, rail - 0.07], 0.12, 0.045);
      bar([left ? q : p, lo], [m, rail - 0.07], 0.12, 0.045);
    } else if (what === 'cross') {
      bar([p, lo], [q, hi], 0.14, 0.045);
      bar([q, lo], [p, hi], 0.14, 0.047);
    } else if (what === 'brace') bar([left ? p : q, lo], [left ? q : p, hi], 0.16, 0.045);
    else if (what === 'rail') bar([p, (lo + hi) / 2], [q, (lo + hi) / 2], 0.15, 0.045);
  });
  if (gap) for (const l of [gap[0], gap[1]]) bar([l, lo], [l, hi]);
  for (const [l, y, w, k] of wins) windowSet(K, W, wall, l, y, w, winH, { shutters, flowers, seed: seed * 7 + k, cross, trim: 0.09 });
}

/** The ends of the joists that carry a storey standing out over the one below, and the boards between them. */
function jetty(K, w, d, y, out, frame = TIMBER) {
  for (const f of Object.values(fourWalls(w - out * 2, d - out * 2))) {
    K.next();
    K.of(SKIN.WOOD, f.u).face([f.at(-out, y, out), f.at(f.len + out, y, out), f.at(f.len, y, 0), f.at(0, y, 0)], [0, -1, 0], shade(frame, 0.6));
    K.of(SKIN.WOOD, f.u).face([f.at(0, y - 0.24, 0.02), f.at(f.len, y - 0.24, 0.02), f.at(f.len, y, 0.02), f.at(0, y, 0.02)], f.n, shade(frame, 0.72));
    const n = Math.round(f.len / 0.75);
    for (let k = 0; k <= n; k++) {
      const l = 0.12 + ((f.len - 0.24) * k) / n;
      block(K, f, l - 0.09, l + 0.09, y - 0.22, y, 0, out + 0.07, shade(frame, 1.12), { stuff: SKIN.WOOD, grain: f.n, skip: 'af' });
    }
  }
  K.of();
}

/** The slopes that bound a gable on the side walls of a hall whose ridge runs along x. */
const slopes = (d, h, rise, over = 0.25) => {
  const half = d / 2 + over;
  return (y, side) => {
    const r = Math.max(0, half * (1 - (y - h) / rise));
    return side ? d / 2 + Math.min(d / 2, r) : d / 2 - Math.min(d / 2, r);
  };
};

/** A tiled roof over a hall, its ridge along x. */
function hallRoof(K, w, d, h, rise, name, { seed = 1, row = 0.44, wide = 0.5, barge = true, wood = TIMBER, over = 0.25, rafters = 0.9 } = {}) {
  const tones = ROOFS[name] || ROOFS.red;
  gableRoof(K, { ew: d / 2 + over, ey: h, ry: h + rise, len: w + over * 2, along: 'x', tiles: tones, tile: { row, wide, thick: 0.055, stuff: ROOF_STUFF[name] ?? SKIN.CLAY, seed }, ridge: shade(tones[0], 0.78), wood, barge, rafters });
}

/** A window in the front slope of a roof, under a little roof of its own. `x` is its middle, `z` its face. */
function dormer(K, W, x, z, { d, h, rise, over = 0.25, w = 1.5, high = 1.25, name = 'red', daub = PLASTER[0], frame = TIMBER, seed = 1, stone = false }) {
  const half = d / 2 + over;
  const roofY = (q) => h + rise * (1 - q / half);
  const y0 = roofY(z);
  const eave = y0 + high;
  const top = eave + w * 0.5;
  const back = (y) => half * (1 - (y - h) / rise);
  const f = new Wall([x - w / 2, 0, z], [1, 0, 0], w);
  K.next();
  K.of(stone ? SKIN.STONE : SKIN.PLASTER);
  K.face([f.at(0, y0 - 0.1), f.at(w, y0 - 0.1), f.at(w, eave), f.at(w / 2, top), f.at(0, eave)], [0, 0, 1], daub);
  for (const s of [-1, 1]) K.face([[x + (s * w) / 2, y0 - 0.1, z], [x + (s * w) / 2, eave, z], [x + (s * w) / 2, eave, back(eave)]], [s, 0, 0], shade(daub, 0.92));
  const t = 0.14;
  for (const l of [t / 2, w - t / 2]) timber(K, f, [l, y0 - 0.05], [l, eave], t, 0.05, frame);
  timber(K, f, [0, eave], [w, eave], t, 0.06, frame);
  timber(K, f, [0, y0 + 0.08], [w, y0 + 0.08], t, 0.07, frame);
  const [ww, wh] = [w - 0.62, high - 0.42];
  W.next();
  W.of(SKIN.BARE).face([f.at(w / 2 - ww / 2, y0 + 0.24, 0.02), f.at(w / 2 + ww / 2, y0 + 0.24, 0.02), f.at(w / 2 + ww / 2, y0 + 0.24 + wh, 0.02), f.at(w / 2 - ww / 2, y0 + 0.24 + wh, 0.02)], [0, 0, 1], WIN);
  archRing(K, f, archPts(w / 2, y0 + 0.24, ww, wh, 'flat'), { t: 0.09, out: 0.08, back: 0.01, color: shade(frame, 0.8), long: 9, stuff: SKIN.WOOD });
  strip(K, f, [w / 2, y0 + 0.24], [w / 2, y0 + 0.24 + wh], 0.045, 0.01, 0.05, shade(frame, 0.8));
  strip(K, f, [w / 2 - ww / 2, y0 + 0.24 + wh / 2], [w / 2 + ww / 2, y0 + 0.24 + wh / 2], 0.045, 0.01, 0.05, shade(frame, 0.8));
  const o = 0.16;
  const tones = ROOFS[name] || ROOFS.red;
  const drop = o;
  for (const s of [-1, 1]) {
    const A = [x + s * (w / 2 + o), eave - drop, z + 0.2];
    const B = [x + s * (w / 2 + o), eave - drop, back(eave - drop) - 0.1];
    K.tiles(A, B, [x, top + 0.03, back(top) - 0.1], [x, top + 0.03, z + 0.2], tones, { row: 0.4, wide: 0.45, thick: 0.05, stuff: ROOF_STUFF[name] ?? SKIN.CLAY, seed: seed + s });
    K.bar([A[0], A[1] - 0.04, A[2]], [x, top - 0.02, z + 0.2], 0.06, 0.15, frame, { up: [s, 1, 0], stuff: SKIN.WOOD });
    K.next();
    K.of(SKIN.WOOD).face([[A[0], A[1] - 0.05, A[2]], [x, top - 0.03, A[2]], [x, top - 0.03, z - 0.5], [A[0], A[1] - 0.05, z - 0.5]], [-s, -1, 0], shade(frame, 0.7));
  }
  K.bar([x, top + 0.06, z + 0.22], [x, top + 0.06, back(top) - 0.1], 0.14, 0.07, shade(tones[0], 0.78), { stuff: ROOF_STUFF[name] ?? SKIN.CLAY });
  K.of();
}

/* ------------------------------------ timber-framed halls ------------------------------------ */

/** Homes, shops, workshops and the tavern: a stone foot, daub in a timber frame, floors standing out over one another. */
function framedHall(K, G, W, spec, style) {
  const { w, d, h, v = 0, kind } = spec;
  const seed = seedOf(spec);
  const daub = PLASTER[(v + (kind === 'tavern' ? 3 : 0)) % PLASTER.length];
  const paint = PAINT[(v + kind.length) % PAINT.length];
  // A cottage has the one floor under its roof.
  const floors = h > 9 ? 3 : h < 4.6 ? 1 : 2;
  const y0 = 0.5;
  const y1 = floors === 3 ? 3.55 : floors === 1 ? h + 0.3 : Math.min(3.45, y0 + (h - y0) * 0.5);
  const out = floors === 1 ? 0 : 0.2;
  const dw = kind === 'house' ? 1.3 : 1.6;
  const dh = Math.min(2.45, y1 - 0.75);
  const low = fourWalls(w - out * 2, d - out * 2);
  const up = fourWalls(w, d);
  const m = low.front.len / 2;
  footing(K, w, d, { gap: dw / 2 + 0.3, seed, inset: out });
  // The street floor.
  const sill = y1 < 3.2 ? 0.6 : 0.85;
  const stoneFloor = kind === 'tavern' || (kind === 'house' && v % 3 === 1);
  const gap = [m - dw / 2 - 0.24, m + dw / 2 + 0.24, 0.25 + dh];
  const shop = kind === 'shop' || kind === 'workshop';
  if (stoneFloor) {
    for (const [name, f] of Object.entries(low)) {
      if (name === 'front') f.hole(gap[0], 0.2, gap[1], gap[2] + 0.24);
      ashlar(K, f, y0, y1 - 0.2, { row: 0.42, long: 0.85, seed: seed + f.len });
      const n = Math.max(2, Math.round(f.len / 3.4));
      for (let k = 0; k < n; k++) {
        const l = ((k + 0.5) / n) * f.len;
        if (name === 'front' && Math.abs(l - m) < dw / 2 + 0.95) continue;
        stoneWindow(K, W, f, l, y0 + sill, 1.05, Math.min(1.35, y1 - 1 - sill), { head: 'flat', t: 0.18, mull: 1, trans: 1, key: true });
      }
    }
    corners(K, w - out * 2, d - out * 2, y0, y1 - 0.2, { row: 0.42, long: 0.66, short: 0.4 });
  } else {
    for (const [name, f] of Object.entries(low)) {
      framed(K, W, f, y0, y1 - 0.2, name === 'front' ? (shop ? ['win'] : ['win', 'rail']) : ['cross', 'win', 'rail'], {
        gap: name === 'front' ? gap : null, wide: shop && name === 'front' ? 2.7 : 2.3, daub, seed: seed + f.len, sillH: sill - 0.05, winH: Math.min(1.4, y1 - 1.35 - sill), flowers: floors === 1 && name === 'front', winW: shop && name === 'front' ? 1.7 : 1.05, cross: shop && name === 'front' ? [3, 1] : [1, 1], shutters: name === 'front' && !shop ? paint : null,
      });
    }
    for (const x of [-1, 1]) for (const z of [-1, 1]) post(K, x * (w / 2 - out - 0.06), z * (d / 2 - out - 0.06), y0, Math.min(y1, h + 0.1), 0.3, TIMBER);
  }
  door(K, low.front, m - dw / 2, 0.25, dw, dh, { seed, wood: kind === 'house' ? paint : 0x6b4325, frame: TIMBER, pair: dw > 1.5 });
  step(K, low.front, m, dw + 0.9, 0.25, out + 0.48);
  // The floors above, each a hand's breadth out over the street.
  if (floors > 1) jetty(K, w, d, y1, out);
  const levels = floors === 3 ? [y1, y1 + (h - y1) / 2, h] : floors === 1 ? [] : [y1, h];
  for (let q = 1; q < levels.length; q++) {
    const [a, b] = [levels[q - 1], levels[q] + (q === levels.length - 1 ? 0.12 : 0)];
    for (const [name, f] of Object.entries(up)) {
      const street = name === 'front';
      const plan = street ? [['win', 'cross', 'win', 'brace'], ['cross', 'win', 'brace', 'win'], ['brace', 'win', 'win', 'cross']][(v + q) % 3] : ['brace', 'win', 'cross'];
      framed(K, W, f, a, b, plan, { daub, seed: seed + q * 5 + f.len, sillH: Math.min(1.05, (b - a) * 0.36), winH: Math.min(1.4, (b - a) * 0.46), shutters: street ? paint : null, flowers: street && kind !== 'workshop' && q === 1 });
    }
    if (q > 1) for (const f of Object.values(up)) timber(K, f, [-0.07, a], [f.len + 0.07, a], 0.26, 0.09, TIMBER);
  }
  if (floors > 1) for (const x of [-1, 1]) for (const z of [-1, 1]) post(K, x * (w / 2 - 0.06), z * (d / 2 - 0.06), y1 - 0.02, h + 0.1, 0.3, TIMBER);
  // Gables.
  const rise = riseOf(w, d);
  const shape = slopes(d, h, rise);
  for (const f of [up.left, up.right]) {
    f.holes = [];
    const c = d / 2;
    const tie = h + rise * 0.42;
    const wh = Math.min(1.2, rise * 0.26);
    f.hole(c - 0.5, h + 0.35, c + 0.5, h + 0.35 + wh);
    plaster(K, f, h + 0.1, h + rise - 0.12, daub, { shape });
    const reach = (y) => c - shape(y, 0);
    timber(K, f, [c - reach(tie) + 0.1, tie], [c + reach(tie) - 0.1, tie], 0.2, 0.06, TIMBER);
    timber(K, f, [c, tie], [c, h + rise - 0.25], 0.19, 0.055, TIMBER);
    for (const s of [-1, 1]) {
      timber(K, f, [c + s * 0.7, h + 0.05], [c + s * 0.7, tie - 0.1], 0.17, 0.055, TIMBER);
      timber(K, f, [c + s * reach(h + 0.4) * 0.86, h + 0.05], [c + s * reach(tie) * 0.55, tie - 0.1], 0.16, 0.05, TIMBER);
      timber(K, f, [c + s * 0.1, tie + 0.1], [c + s * reach(h + rise * 0.68), h + rise * 0.66], 0.14, 0.05, TIMBER);
    }
    windowSet(K, W, f, c - 0.5, h + 0.35, 1, wh, { trim: 0.09, seed });
  }
  hallRoof(K, w, d, h, rise, style.roof, { seed });
  const nd = kind === 'house' ? (v % 2 ? 1 : 2) : kind === 'tavern' ? 3 : 2;
  for (let k = 0; k < nd; k++) dormer(K, W, nd === 1 ? 0.6 : ((k + 0.5) / nd - 0.5) * (w - 1.6), d / 2 - 1.1, { d, h, rise, name: style.roof, daub, seed: seed + k });
  if (style.chimney) {
    const x = -w / 2 + 1.38;
    const top = h + rise + 1;
    chimney(K, x, 0.38, 0.8, h + rise * 0.7, top - 0.1, { pots: 2 });
  }
}

/* ------------------------------------ dressed-stone halls ------------------------------------ */

/** A gable of dressed stone on the side walls, with its coping, a lancet and a finial. */
function stoneGables(K, W, w, d, h, rise, seed, { win = true } = {}) {
  const walls = fourWalls(w, d);
  const shape = slopes(d, h, rise);
  for (const f of [walls.left, walls.right]) {
    ashlar(K, f, h - 0.02, h + rise - 0.08, { row: 0.55, long: 1.1, seed: seed + 90, shape });
    if (win) stoneWindow(K, W, f, d / 2, h + rise * 0.16, 1.2, Math.min(2.6, rise * 0.45), { head: 'point', hood: true, stoneMull: true });
  }
  const half = d / 2 + 0.25;
  for (const x of [-1, 1]) {
    const X = x * (w / 2 + 0.14);
    for (const z of [-1, 1]) {
      K.bar([X, h + 0.04, z * (half + 0.05)], [X, h + rise + 0.09, 0], 0.36, 0.2, TRIM, { up: UP, stuff: SKIN.STONE });
      K.box(X - 0.24, h - 0.45, z * (half - 0.32), X + 0.24, h + 0.25, z * (half + 0.12), shade(TRIM, 0.96), { stuff: SKIN.STONE });
    }
    K.box(X - 0.2, h + rise - 0.05, -0.2, X + 0.2, h + rise + 0.3, 0.2, TRIM, { stuff: SKIN.STONE });
  }
}

/** Columns before a hall's front carrying a pediment whose roof runs back into the hall's own. */
function portico(K, { w, d, h, rise, name, n = 6, device = null, seed = 1, pillars = 0xe6e1d4 }) {
  const z = d / 2;
  const r = 0.34;
  const top = h - 0.3;
  const front = z + 0.88;
  // The floor they stand on, in two steps.
  for (const [o, y0, y1] of [[0.98, 0, 0.25], [0.84, 0.25, 0.5]]) for (let k = 0; k < 6; k++) K.box(-w / 2 - 0.25 + ((w + 0.5) * k) / 6, y0, z, -w / 2 - 0.25 + ((w + 0.5) * (k + 1)) / 6 - 0.012, y1, z + o, shade(TRIM, 0.9 + (k % 2) * 0.05), { stuff: SKIN.STONE, skip: 'an' });
  for (let k = 0; k < n; k++) {
    const x = -w / 2 + 0.5 + ((w - 1) * k) / (n - 1);
    K.in([x, 0.5, z + 0.42], 0, () => column(K, { r, h: top - 0.5, stone: pillars, stuff: SKIN.MARBLE, flutes: 10, drums: 3, cap: true, sides: 10 }));
  }
  const f = new Wall([-w / 2 - 0.12, 0, front], [1, 0, 0], w + 0.24);
  // The beam in two bands, a row of brackets, the cornice.
  K.of(SKIN.STONE);
  K.box(-w / 2 - 0.12, top, z, w / 2 + 0.12, top + 0.42, front, shade(TRIM, 0.98), { skip: 'a' });
  K.box(-w / 2 - 0.2, top + 0.42, z, w / 2 + 0.2, top + 0.6, front + 0.07, TRIM, { skip: 'a' });
  for (let k = 0; k < w * 1.6; k++) {
    const l = ((k + 0.5) / Math.ceil(w * 1.6)) * f.len;
    block(K, f, l - 0.12, l + 0.12, top + 0.28, top + 0.42, 0, 0.07, shade(TRIM, 1.04), { skip: 'af' });
  }
  const [y0, y1] = [top + 0.6, top + 0.6 + w * 0.125];
  const half = w / 2 + 0.2;
  K.next();
  K.of(SKIN.STONE).face([[-half, y0, front - 0.12], [half, y0, front - 0.12], [0, y1, front - 0.12]], [0, 0, 1], shade(STONE[2], 1.02));
  const back = (y) => (d / 2 + 0.25) * (1 - (y - h) / rise) - 0.1;
  const tones = ROOFS[name] || ROOFS.slate;
  for (const s of [-1, 1]) {
    K.bar([s * (half + 0.06), y0 + 0.02, front - 0.04], [0, y1 + 0.1, front - 0.04], 0.36, 0.24, TRIM, { up: UP, stuff: SKIN.STONE });
    K.tiles([s * (half + 0.05), y0 + 0.04, front - 0.1], [s * (half + 0.05), y0 + 0.04, back(y0)], [0, y1 + 0.14, back(y1)], [0, y1 + 0.14, front - 0.1], tones, { row: 0.55, wide: 0.55, thick: 0.05, stuff: ROOF_STUFF[name] ?? SKIN.STONE, seed: seed + s });
    K.of(SKIN.STONE).box(s * half - 0.2, y0, front - 0.3, s * half + 0.2, y0 + 0.4, front + 0.06, shade(TRIM, 1.03));
    finial(K, [s * half, 0, front - 0.12], y0 + 0.4, y0 + 1.05, { r: 0.13 });
  }
  finial(K, [0, 0, front - 0.06], y1 + 0.18, y1 + 1, { r: 0.16 });
  K.of();
  if (device) K.in([0, y0 + 0.62, front - 0.06], 0, () => device(K));
}

const columnsOf = (w) => (w > 18 ? 8 : 6);

/** The guild, the exchange, the bank, the customs, the library and the forge: dressed stone, storey on storey. */
function stoneHall(K, G, W, spec, style) {
  const { w, d, h, v = 0, kind } = spec;
  const seed = seedOf(spec);
  const walls = fourWalls(w, d);
  const floors = style.storeys || 1;
  const y0 = 0.5;
  const rise = riseOf(w, d);
  const tall = floors > 1 ? (h - y0) / floors : h - y0;
  const dw = style.grand || style.columns ? 2.3 : 1.6;
  const dh = Math.min(style.grand || style.columns ? 3.3 : 2.6, tall - 0.7);
  footing(K, w, d, { gap: dw / 2 + 0.55, seed });
  const m = w / 2;
  for (const [i, f] of [walls.front, walls.back, walls.right, walls.left].entries()) {
    ashlar(K, f, y0, h + 0.1, { row: 0.52, long: 1.1, seed: seed + i * 3 });
    for (let q = 1; q < floors; q++) course(K, f, y0 + tall * q - 0.12, { h: 0.24, out: 0.13 });
    if (i < 2) {
      corbels(K, f, h - 0.02, { step: 0.7, out: 0.2, h: 0.3, w: 0.2 });
      course(K, f, h - 0.04, { h: 0.16, out: 0.22, slope: 0 });
    }
    // Windows, bay by bay, with a shallow pier between.
    const cols = i === 0 && style.columns ? columnsOf(w) - 1 : 0;
    const n = cols || Math.max(2, Math.round(f.len / 3.4));
    const at = (k) => (cols ? 0.5 + ((k + 0.5) / n) * (f.len - 1) : ((k + 0.5) / n) * f.len);
    for (let q = 0; q < floors; q++) for (let k = 0; k < n; k++) {
      if (cols && q && style.banner != null && (k === 1 || k === n - 2)) continue;
      const y = y0 + tall * q + (floors > 1 ? 0.95 : 1);
      if (i === 0 && q === 0 && (Math.abs(at(k) - m) < dw / 2 + 1.2 || (style.forge && at(k) > m))) continue;
      if (style.arched) stoneWindow(K, W, f, at(k), y - 0.1, 1.3, tall - 1.35, { head: 'round', t: 0.24, stoneMull: true, trans: 3, key: true, n: 6 });
      else if (kind === 'bank') stoneWindow(K, W, f, at(k), y, 1.1, 2, { head: q ? 'round' : 'flat', iron: q === 0, mull: q ? 1 : 4, trans: q ? 2 : 3, key: true });
      else if (kind === 'guildhall') stoneWindow(K, W, f, at(k), y, 1.3, tall - 1.75, { head: 'point', stoneMull: true, hood: true, trans: 2 });
      else stoneWindow(K, W, f, at(k), y, 1.1, Math.min(2, tall - 1.8), { head: q ? 'round' : 'flat', key: q === 0, trans: 2 });
    }
    if (kind !== 'smithy') for (let k = 1; k < n; k++) {
      const l = at(k - 0.5);
      if (i === 0 && Math.abs(l - m) < dw / 2 + 0.9) continue;
      block(K, f, l - 0.24, l + 0.24, y0, h - 0.35, 0, 0.12, shade(STONE[2], 1.01), { skip: 'anf' });
    }
  }
  corners(K, w, d, y0, h - 0.05, { row: 0.62 });
  stoneGables(K, W, w, d, h, rise, seed);
  hallRoof(K, w, d, h, rise, style.roof, { seed, barge: false, row: 0.5, wide: 0.56, rafters: 0, over: 0.25 });
  const f = walls.front;
  const doorY = style.columns ? 0.5 : 0.25;
  const p = stoneDoor(K, f, m, doorY, dw, dh, { head: kind === 'guildhall' ? 'point' : 'round', orders: style.grand ? 3 : 2, wood: kind === 'bank' ? 0x4a3a30 : kind === 'smithy' ? 0x4a3524 : 0x5a3a22 });
  if (!style.columns) step(K, f, m, dw + 1.6, 0.25, 0.72);
  if (kind === 'bank') {
    // The bank's leaves are plated with iron.
    for (let a = 0; a < 5; a++) for (let b = 0; b < 5; b++) onWall(K, f, m - dw * 0.4 + (a * dw * 0.8) / 4, doorY + 0.3 + b * 0.5, 0.075, () => K.turn([0, 0, 0], 'z', [[0.05, 0], [0, 0.04, 0x8a8f98]], { sides: 5, stuff: SKIN.IRON, smooth: false }));
  }
  if (style.columns) {
    const device = { exchange: (J) => DEVICE.coin(J, 1.15), bank: (J) => DEVICE.key(J, 1.5), library: (J) => DEVICE.book(J, 1.35) }[kind];
    portico(K, { w, d, h, rise, name: style.roof, n: columnsOf(w), device, seed });
  } else {
    const nd = kind === 'smithy' ? 0 : 2;
    for (let k = 0; k < nd; k++) dormer(K, W, (k ? 1 : -1) * w * 0.27, d / 2 - 1.3, { d, h, rise, name: style.roof, daub: STONE[2], frame: 0x4a3524, w: 1.7, high: 1.45, seed: seed + k, stone: true });
  }
  if (style.banner != null) {
    const y = style.columns ? h - 1.1 : y0 + tall + 2.6;
    const l = style.columns ? (w - 1) / 5 : w * 0.3;
    for (const s of [-1, 1]) wallBanner(K, f, m + s * l, y, 1.25, style.columns ? 3.4 : 4.4, { color: style.banner === GOLD ? 0xb8862a : style.banner, trim: style.banner === GOLD ? 0xf3dc9a : GOLD, d: 0.27, nu: 8, nv: 9, seed: s + 3 });
  }
  if (kind === 'guildhall') onWall(K, f, m, 0.25 + p.h + 0.75, 0.1, () => DEVICE.arms(K, 1.7));
  if (kind === 'customs') onWall(K, f, m, 0.25 + p.h + 0.8, 0.12, () => (v ? DEVICE.helm(K, 1.5) : DEVICE.anchor(K, 1.5)));
  if (style.chimney) {
    const x = -w / 2 + 1.4;
    const top = h + rise + 1;
    chimney(K, x, 0.38, 1, h + rise * 0.68, top - 0.14);
    if (style.forge) {
      flame(G, [x, top - 0.12, 0.38], 0.38, 0.2, [0xff6a14, 0xff9a2e, 0xffd07a], { seed, tongues: 4 });
      // The forge's own mouth, glowing beside the door.
      const l = w * 0.78;
      stoneWindow(K, G, f, l, 0.95, 1.5, 1.5, { head: 'round', glass: 0xff8a2a, iron: true, mull: 3, trans: 1, t: 0.26 });
    }
  }
  if (style.dome) dome(K, W, h + rise);
  if (style.flag != null) {
    K.box(w / 2 - 0.85, h - 0.1, d / 2 - 0.85, w / 2 - 0.4, h + 0.9, d / 2 - 0.4, TRIM, { stuff: SKIN.STONE });
    flag(K, [w / 2 - 0.62, 0, d / 2 - 0.62], h + 0.6, h + rise + 4.4, { w: 1.9, h: 1.6, color: style.flag, seed });
  }
  return walls;
}

/** The library's dome: a drum with lights, ribbed copper, a gilt lantern. It sits astride a ridge at height y. */
function dome(K, W, y) {
  const r = 1.95;
  const O = [0, 0, 0];
  const copper = 0x4a9a8a;
  roundWall(K, O, r, y - 1.5, y + 0.5, { row: 0.4, long: 0.75, seed: 33 });
  K.turn(O, 'y', [[r, y + 0.4], [r + 0.24, y + 0.46, TRIM], [r + 0.24, y + 0.62, TRIM], [r - 0.05, y + 0.68, TRIM]], { sides: 20, stuff: SKIN.STONE, smooth: false });
  for (let k = 0; k < 8; k++) stoneWindow(K, W, flat(O, r + 0.02, ((k + 0.5) / 8) * TAU, 1), 0.5, y - 0.62, 0.5, 0.85, { t: 0.11, out: 0.1, n: 4, trans: 0, mull: 0, sill: false });
  const P = Array.from({ length: 8 }, (_, k) => {
    const a = (k / 7) * 1.4;
    return [Math.cos(a) * (r - 0.02), y + 0.66 + Math.sin(a) * 1.6, shade(copper, k % 2 ? 0.96 : 1.02), SKIN.BRASS];
  });
  K.turn(O, 'y', P, { sides: 20, stuff: SKIN.BRASS });
  for (let k = 0; k < 10; k++) {
    const a = (k / 10) * TAU;
    K.line(P.map(([q, yy]) => [Math.cos(a) * (q + 0.02), yy + 0.02, Math.sin(a) * (q + 0.02)]), 0.055, shade(copper, 0.8), { sides: 4, stuff: SKIN.BRASS, ends: false });
  }
  K.turn(O, 'y', [[0.42, y + 2.2], [0.46, y + 2.3, GOLD], [0.3, y + 2.36, GOLD], [0.28, y + 2.7, GOLD], [0.38, y + 2.75, GOLD], [0.1, y + 3.05, GOLD]], { sides: 10, stuff: SKIN.BRASS });
  finial(K, O, y + 2.95, y + 3.5, { r: 0.09 });
}

/* ------------------------------------ boarded halls ------------------------------------ */

/** Upright boards between two heights of a wall, clear of its holes, with slats over their joints. */
function boarded(K, wall, y0, y1, color, { wide = 0.42, seed = 1, shape = null } = {}) {
  const n = Math.round(wall.len / wide);
  K.of(SKIN.WOOD, UP);
  for (let k = 0; k < n; k++) {
    const [a, b] = [(wall.len * k) / n, (wall.len * (k + 1)) / n];
    let runs = [[y0, y1]];
    if (shape) {
      const top = (l) => {
        let [lo, hi] = [y0, y1];
        for (let i = 0; i < 14; i++) {
          const q = (lo + hi) / 2;
          if (l >= shape(q, 0) - 1e-6 && l <= shape(q, 1) + 1e-6) lo = q;
          else hi = q;
        }
        return lo;
      };
      const [ta, tb] = [top(a), top(b)];
      K.next();
      if (Math.max(ta, tb) - y0 > 0.05) K.face([wall.at(a + 0.012, y0, 0.03), wall.at(b - 0.012, y0, 0.03), wall.at(b - 0.012, tb, 0.03), wall.at(a + 0.012, ta, 0.03)], wall.n, shade(color, 0.9 + hash3(k, 1, seed, 690) * 0.18), { rims: [0, 1, 0, 1] });
      continue;
    }
    for (const h of wall.holes) if (h[0] < b - 0.05 && h[2] > a + 0.05) runs = runs.flatMap(([p, q]) => [[p, Math.min(q, h[1])], [Math.max(p, h[3]), q]].filter(([s, t]) => t - s > 0.03));
    for (const [p, q] of runs) {
      K.next();
      K.face([wall.at(a + 0.012, p, 0.03), wall.at(b - 0.012, p, 0.03), wall.at(b - 0.012, q, 0.03), wall.at(a + 0.012, q, 0.03)], wall.n, shade(color, 0.9 + hash3(k, 1, seed, 690) * 0.18), { rims: [0, 1, 0, 1] });
    }
  }
  K.of();
  plaster(K, wall, y0, y1, 0x2f2015, { stuff: SKIN.DARK, out: 0, shape });
}

/** The warehouse and the stables: a braced frame of heavy posts, boarded, with great doors, lofts and hoists. */
function boardedHall(K, G, W, spec, style) {
  const { w, d, h, kind } = spec;
  const seed = seedOf(spec);
  const wood = kind === 'stable' ? 0x7d5535 : 0x86603c;
  const walls = fourWalls(w, d);
  const rise = riseOf(w, d);
  const y0 = 0.5;
  // A low one has no loft: its plate is where the others have their middle rail.
  const loft = h >= 6;
  const mid = loft ? (kind === 'stable' ? 3.7 : 4.2) : h - 0.08;
  const [dw, dh] = kind === 'stable' ? [2.6, 3.2] : [3, Math.min(3.5, h - 0.75)];
  const m = w / 2;
  footing(K, w, d, { gap: dw / 2 + 0.3, seed });
  const f = walls.front;
  f.hole(m - dw / 2, 0, m + dw / 2, 0.25 + dh);
  const boxes = kind === 'stable' ? [-6.1, -3.6, 3.6, 6.1].filter((x) => Math.abs(x) < m - 1.2).map((x) => m + x) : [];
  for (const l of boxes) f.hole(l - 0.72, y0, l + 0.72, 3);
  const frame = shade(TIMBER, 0.95);
  for (const [i, s] of [f, walls.back, walls.right, walls.left].entries()) {
    const lights = [];
    const n = Math.max(2, Math.round(s.len / 4));
    for (let k = 0; k < n; k++) {
      const l = ((k + 0.5) / n) * s.len;
      if (i === 0) continue;
      lights.push([l - 0.6, 1.7]);
      s.hole(l - 0.6, 1.7, l + 0.6, 2.6);
    }
    if (i === 0 && (loft || !boxes.length)) for (const x of loft ? (boxes.length ? [-5, 5] : [-4.2, 4.2]) : [-1, 1].map((e) => (e * (m + dw / 2)) / 2)) {
      const y = loft ? mid + 1.1 : 1.7;
      lights.push([m + x - 0.55, y]);
      s.hole(m + x - 0.55, y, m + x + 0.55, y + 0.9);
    }
    boarded(K, s, y0, h + 0.1, wood, { seed: seed + i });
    if (loft) timber(K, s, [0, mid], [s.len, mid], 0.26, 0.11, frame);
    timber(K, s, [0, h - 0.08], [s.len, h - 0.08], 0.3, 0.12, frame);
    if (i === 0) {
      timber(K, s, [0, y0 + 0.12], [boxes.length ? boxes[0] - 0.84 : m - dw / 2 - 0.24, y0 + 0.12], 0.22, 0.1, frame);
      timber(K, s, [boxes.length ? boxes.at(-1) + 0.84 : m + dw / 2 + 0.24, y0 + 0.12], [s.len, y0 + 0.12], 0.22, 0.1, frame);
    } else timber(K, s, [0, y0 + 0.12], [s.len, y0 + 0.12], 0.22, 0.1, frame);
    const np = Math.max(2, Math.round(s.len / 4));
    for (let k = 1; k < np; k++) {
      const l = (k / np) * s.len;
      if (i === 0 && (Math.abs(l - m) < dw / 2 + 0.4 || (!loft && !boxes.length))) continue;
      if (!boxes.length || i) timber(K, s, [l, y0 + 0.2], [l, mid - 0.12], 0.26, 0.1, frame);
      if (loft) timber(K, s, [l, mid + 0.12], [l, h - 0.2], 0.26, 0.1, frame);
    }
    // The corner braces keep clear of the first window.
    const foot = i ? Math.min(1.5, s.len / n / 2 - 0.68) : loft ? 1.5 : 0.7;
    for (const e of [0, 1]) {
      const q = (l) => (e ? s.len - l : l);
      if (loft) timber(K, s, [q(0.2), mid + 0.15], [q(1.7), h - 0.25], 0.18, 0.08, frame);
      if (i || !boxes.length) timber(K, s, [q(0.2), mid - 0.15], [q(foot), y0 + 0.4], 0.18, 0.08, frame);
    }
    for (const [l, y] of lights) windowSet(K, W, s, l, y, i ? 1.2 : 1.1, 0.9, { cross: [2, 0], trim: 0.1, seed });
  }
  for (const x of [-1, 1]) for (const z of [-1, 1]) post(K, x * (w / 2 - 0.05), z * (d / 2 - 0.05), y0, h + 0.1, 0.42, frame);
  const shape = slopes(d, h, rise);
  for (const s of [walls.left, walls.right]) {
    s.holes = [];
    boarded(K, s, h + 0.05, h + rise - 0.1, shade(wood, 0.94), { seed: seed + 9, shape });
    const c = d / 2;
    const tie = h + rise * 0.46;
    const reach = (y) => c - shape(y, 0);
    timber(K, s, [c - reach(tie) + 0.1, tie], [c + reach(tie) - 0.1, tie], 0.24, 0.1, frame);
    timber(K, s, [c, h], [c, h + rise - 0.3], 0.24, 0.1, frame);
    for (const e of [-1, 1]) timber(K, s, [c + e * 0.2, h + 0.15], [c + e * reach(tie) * 0.8, tie - 0.12], 0.18, 0.08, frame);
  }
  hallRoof(K, w, d, h, rise, style.roof, { seed, row: 0.5, wide: 0.46, wood: frame });
  // The great doors, cross-braced, on strap hinges.
  door(K, f, m - dw / 2, 0.25, dw, dh, { pair: true, seed, frame, wood: kind === 'stable' ? 0x7a3a2a : 0x6b4325, deep: 0.05, trim: 0.28 });
  for (const s of [-1, 1]) {
    const [a, b] = [m + s * 0.12, m + s * (dw / 2 - 0.1)];
    strip(K, f, [a, 0.45], [b, dh * 0.62], 0.16, -0.05, 0.0, shade(kind === 'stable' ? 0xd9cba8 : 0x86603c, 0.95));
    strip(K, f, [a, dh * 0.62], [b, dh * 0.62], 0.16, -0.05, 0.004, shade(kind === 'stable' ? 0xd9cba8 : 0x86603c, 1));
  }
  for (const s of [-1, 1]) block(K, f, s < 0 ? m - dw / 2 - 0.3 : m + 0.005, s < 0 ? m - 0.005 : m + dw / 2 + 0.3, 0, 0.25, 0, 0.98, shade(TRIM, 0.92 + s * 0.02), { skip: 'an', slope: 0.18 });
  // The loft: a hatch over the doors with a beam and tackle.
  if (loft) {
    const y = mid + 0.2;
    K.next();
    K.of(SKIN.DARK).face([f.at(m - 0.85, y, 0.05), f.at(m + 0.85, y, 0.05), f.at(m + 0.85, y + 1.9, 0.05), f.at(m - 0.85, y + 1.9, 0.05)], [0, 0, 1], 0x1a120c);
    K.of();
    archRing(K, f, archPts(m, y, 1.7, 1.9, 'flat'), { t: 0.2, out: 0.13, back: 0.03, color: frame, stuff: SKIN.WOOD, long: 9 });
    for (const s of [-1, 1]) onWall(K, f, m + s * 0.9, y + 0.03, 0.12, () => K.in([0, 0, 0], { yaw: s * 1.0 }, () => K.boards([s > 0 ? 0 : -0.82, 0, 0.03], [0, 1.84, 0], [0.82, 0, 0], 3, 0.05, shade(0x7a5230, 1), {})));
    const beam = f.at(m, y + 2.25, 0);
    K.bar(go(beam, f.n, -0.3), go(beam, f.n, 0.98), 0.2, 0.24, frame, { up: UP, stuff: SKIN.WOOD });
    K.bar(f.at(m, y + 1.95, 0.08), f.at(m, y + 2.16, 0.7), 0.12, 0.14, shade(frame, 1.1), { stuff: SKIN.WOOD });
    onWall(K, f, m, y + 1.98, 0.84, () => {
      K.turn([0, 0, 0], 'x', [[0.05, -0.05], [0.13, -0.05, 0x6f4c2c], [0.11, 0, 0x6f4c2c], [0.13, 0.05, 0x6f4c2c], [0.05, 0.05, 0x6f4c2c]], { sides: 9, stuff: SKIN.WOOD, smooth: false });
      K.line([[0, 0, 0.11], [0.01, -0.7, 0.1], [0, -1.35, 0.1]], 0.026, ROPE_C, { sides: 4 });
      K.line([[0, 0, -0.11], [0.02, -0.9, -0.12], [0.03, -1.7, -0.1]], 0.026, ROPE_C, { sides: 4 });
      K.line([[0, -1.33, 0.1], [0, -1.5, 0.1], [0.07, -1.56, 0.1], [0.12, -1.47, 0.1]], 0.024, IRON_DARK, { sides: 5, stuff: SKIN.IRON });
    });
  }
  if (kind === 'stable') {
    // Loose boxes: a half door to each, straw and dark behind it, a rail of tack between.
    for (const [k, l] of boxes.entries()) {
      K.next();
      K.of(SKIN.DARK).face([f.at(l - 0.72, y0, -0.5), f.at(l + 0.72, y0, -0.5), f.at(l + 0.72, 3, -0.5), f.at(l - 0.72, 3, -0.5)], [0, 0, 1], 0x1a120c);
      for (const s of [-1, 1]) K.face([f.at(l + s * 0.72, y0, 0.02), f.at(l + s * 0.72, 3, 0.02), f.at(l + s * 0.72, 3, -0.5), f.at(l + s * 0.72, y0, -0.5)], [-s, 0, 0], 0x4a3422);
      K.face([f.at(l - 0.72, 3, 0.02), f.at(l + 0.72, 3, 0.02), f.at(l + 0.72, 3, -0.5), f.at(l - 0.72, 3, -0.5)], [0, -1, 0], 0x3a281a);
      K.of();
      onWall(K, f, l, y0, 0.03, () => {
        K.boards([0.7, 0, 0], [0, 1.25, 0], [-1.4, 0, 0], 5, 0.05, (q) => shade(0x7a3a2a, 0.92 + (q % 3) * 0.07));
        for (const yy of [0.12, 1.13]) K.box(-0.7, yy - 0.08, 0, 0.7, yy + 0.08, 0.05, 0xd9cba8, { stuff: SKIN.WOOD });
        K.bar([-0.64, 0.2, 0.025], [0.64, 1.05, 0.025], 0.05, 0.13, 0xd9cba8, { up: UP, stuff: SKIN.WOOD });
        K.box(0.5, 0.9, 0.05, 0.6, 1.02, 0.09, IRON_DARK, { stuff: SKIN.IRON });
        // Straw over the sill of the half door, a manger behind.
        for (let q = 0; q < 7; q++) K.bar([-0.55 + q * 0.17, 1.27, -0.1], [-0.6 + q * 0.18 + hash3(q, k, seed, 691) * 0.1, 1.38 + hash3(q, k, seed, 692) * 0.12, 0.09], 0.05, 0.02, 0xd8b45a, { stuff: SKIN.STRAW });
      });
      archRing(K, f, archPts(l, y0, 1.44, 2.5, 'flat'), { t: 0.18, out: 0.13, back: 0, color: frame, stuff: SKIN.WOOD, long: 9 });
    }
    onWall(K, f, m + 2.12, 3.15, 0.06, () => DEVICE.shoe(K, 0.55));
    onWall(K, f, m - 2.55, 2.3, 0.06, () => {
      K.box(-0.35, -0.04, 0, 0.35, 0.04, 0.05, frame, { stuff: SKIN.WOOD });
      for (const x of [-0.24, 0, 0.24]) K.rod([x, 0, 0.05], [x, 0.05, 0.18], 0.02, OAK, { sides: 5, stuff: SKIN.WOOD });
      K.line([[-0.24, 0, 0.14], [-0.34, -0.4, 0.12], [-0.2, -0.75, 0.12], [-0.12, -0.35, 0.13], [-0.22, 0, 0.15]], 0.022, 0x4a2e1c, { sides: 4, stuff: SKIN.LEATHER });
      K.line([[0.24, 0, 0.14], [0.14, -0.3, 0.12], [0.24, -0.55, 0.12], [0.33, -0.3, 0.13], [0.25, 0, 0.15]], 0.026, ROPE_C, { sides: 4 });
    });
    lamp(K, G, f.at(m + 2.45, 2.0, 0.3), { w: 0.24, h: 0.36 });
    K.bar(f.at(m + 2.45, 2.46, 0), f.at(m + 2.45, 2.46, 0.34), 0.05, 0.05, IRON_DARK, { stuff: SKIN.IRON });
  } else {
    // Goods set down by the doors, inside the line of the footing's step.
    K.in([m - w / 2 - 2.45, 0, d / 2 + 0.42], 0.12, () => crate(K, { w: 0.66, h: 0.66 }));
    K.in([m - w / 2 + 2.4, 0, d / 2 + 0.44], 0, () => barrel(K, { r: 0.3, h: 0.72 }));
    // The harbour's own mark; a farm's barn has none.
    if (loft) onWall(K, f, m - 4.2, 2.4, 0.05, () => {
      K.boards([-0.55, -0.35, 0.05], [1.1, 0, 0], [0, 0.7, 0], 3, 0.05, 0x1f3a5f);
      K.in([0, 0, 0.08], 0, () => DEVICE.anchor(K, 0.62));
    });
  }
}

/* ------------------------------------ the open market ------------------------------------ */

/** The fish market: posts and trusses under striped canvas that rises toward the street, slabs of ice and fish below. */
function openHall(K, G, W, spec, style) {
  const { w, d, h } = spec;
  const seed = seedOf(spec);
  const [hw, hd] = [w / 2 + 0.25, d / 2 + 0.25];
  const top = (z) => h + ((z + hd) / (hd * 2)) * 2.6;
  const xs = [-w / 2 + 0.12, 0, w / 2 - 0.12];
  const zs = [-d / 2 + 0.12, 0, d / 2 - 0.12];
  for (const x of xs) {
    for (const z of zs) {
      if (!x && !z) continue;
      K.box(x - 0.26, 0, z - 0.26, x + 0.26, 0.42, z + 0.26, STONE[1], { stuff: SKIN.STONE });
      K.box(x - 0.15, 0.42, z - 0.15, x + 0.15, top(z) - 0.42, z + 0.15, TIMBER, { stuff: SKIN.WOOD, skip: 'nf' });
      for (const s of [-1, 1]) if (Math.abs(x + s) < w / 2) K.bar([x, top(z) - 1.6, z], [x + s * 1.1, top(z) - 0.5, z], 0.14, 0.16, shade(TIMBER, 1.15), { up: [0, 0, 1], stuff: SKIN.WOOD });
    }
    K.bar([x, top(-hd) - 0.24, -hd + 0.05], [x, top(hd) - 0.24, hd - 0.05], 0.22, 0.28, shade(TIMBER, 1.05), { up: UP, stuff: SKIN.WOOD });
  }
  for (const z of [...zs, -d / 4, d / 4]) K.bar([-hw + 0.1, top(z) - 0.1, z], [hw - 0.1, top(z) - 0.1, z], 0.16, 0.18, shade(TIMBER, 1.1), { up: UP, stuff: SKIN.WOOD });
  // The canvas, sagging between its purlins, scalloped all round.
  const [nu, nv] = [18, 12];
  const at = (i, j) => {
    const x = -hw + (hw * 2 * i) / nu;
    const z = hd - (hd * 2 * j) / nv;
    return [x, top(z) + 0.06 - Math.abs(Math.sin((j / nv) * Math.PI * 4)) * 0.1, z];
  };
  K.cloth(nu, nv, at, (i) => style.awning[i % 2], { out: UP, seams: true });
  const scallop = (P, Q, n, out, tone) => {
    for (let k = 0; k < n; k++) {
      const [a, b] = [k / n, (k + 1) / n].map((t) => go(go(P, P, -t), Q, t));
      const c = tone(k);
      const pts = [a, b, go(b, UP, -0.34), go(go(go(a, UP, -0.5), a, -0.5), go(b, UP, 0), 0.5), go(a, UP, -0.34)];
      K.next();
      K.of(SKIN.CLOTH, UP).face(pts, out, c, { rims: [0, 0, 1, 1, 0] });
      K.face(pts, go([0, 0, 0], out, -1), shade(c, 0.7));
    }
    K.of();
  };
  scallop([-hw, top(hd) + 0.06, hd], [hw, top(hd) + 0.06, hd], nu, [0, 0, 1], (k) => style.awning[k % 2]);
  scallop([-hw, top(-hd) + 0.06, -hd], [hw, top(-hd) + 0.06, -hd], nu, [0, 0, -1], (k) => style.awning[k % 2]);
  for (const s of [-1, 1]) scallop([s * hw, top(-hd) + 0.06, -hd], [s * hw, top(hd) + 0.06, hd], 24, [s, 0, 0], () => (s > 0 ? style.awning[(nu - 1) % 2] : style.awning[0]));
  // A back wall of boards to lean things on, and the slabs.
  const back = new Wall([w / 2, 0, -d / 2 + 0.2], [-1, 0, 0], w);
  K.boards(back.at(0, 0.1), [-w, 0, 0], [0, 1.5, 0], 5, 0.07, (k) => shade(0x7a5230, 0.92 + (k % 3) * 0.07));
  for (const l of [0.2, w / 3, (w * 2) / 3, w - 0.2]) K.box(w / 2 - l - 0.09, 0, -d / 2 + 0.18, w / 2 - l + 0.09, 1.75, -d / 2 + 0.36, TIMBER, { stuff: SKIN.WOOD });
  const tones = [0x8aa8c0, 0x9ab0a8, 0xc08a78, 0x7fa8c4, 0xb8c4cc];
  const slab = (x, z, len, k0) => K.in([x, 0, z], 0, () => {
    for (const s of [-1, 1]) K.box(s * len * 0.36 - 0.2, 0, -0.5, s * len * 0.36 + 0.2, 0.82, 0.5, STONE[1], { stuff: SKIN.STONE, skip: 'nf' });
    K.box(-len / 2, 0.82, -0.72, len / 2, 0.98, 0.72, 0xc9ccd0, { stuff: SKIN.MARBLE });
    for (const s of [-1, 1]) K.box(-len / 2, 0.98, s * 0.72, len / 2, 1.08, s * 0.64, 0x8a6238, { stuff: SKIN.WOOD });
    for (let k = 0; k < len * 9; k++) K.chunk([(hash3(k, k0, seed, 693) - 0.5) * (len - 0.3), 1.0, (hash3(k, k0, seed, 694) - 0.5) * 1.15], [0.17, 0.08, 0.14], [0xd8ecf6, 0xc4e0f0, 0xeaf6fc][k % 3], { n: 5, seed: k, stuff: SKIN.ICE });
    const n = Math.floor(len / 0.62);
    for (let k = 0; k < n; k++) for (const q of [-1, 1]) K.in([-len / 2 + 0.36 + k * 0.62, 1.12, q * 0.3], { yaw: q * 1.2 + (hash3(k, q + 2, seed, 695) - 0.5) * 0.5, roll: 0 }, () => DEVICE.fish(K, 0.62 + hash3(k, q, seed, 696) * 0.2, tones[(k + q + k0) % 5]));
  });
  slab(-3.4, -d / 2 + 2.6, 4.6, 1);
  slab(3.4, -d / 2 + 2.6, 4.6, 3);
  slab(-3.4, 2.4, 4.6, 5);
  slab(3.4, 2.4, 4.6, 7);
  // Barrels of brine, baskets, a coil, a rack of nets, two lanterns and the sign.
  for (const [x, z, r, fill] of [[-6.1, -6.4, 0.42, 0x3a78a0], [-5.2, -8.2, 0.42, null], [5.9, -8.4, 0.42, 0x3a78a0], [6.1, -1.2, 0.38, null], [-6.2, 6.8, 0.4, 0x3a78a0]]) K.in([x, 0, z], x, () => barrel(K, { r, h: 0.9, fill }));
  for (const [x, z] of [[0, -4.6], [0.2, 4.8], [-0.5, 5.7]]) K.in([x, 0, z], x * 2 + 0.3, () => {
    crate(K, { w: 0.95, h: 0.42, d: 0.7, open: true, brace: false });
    for (let k = 0; k < 4; k++) K.in([-0.24 + k * 0.16, 0.36, (k % 2) * 0.1 - 0.05], { yaw: 1.4 }, () => DEVICE.fish(K, 0.55, tones[k]));
  });
  K.in([5.6, 0, 6.6], 0, () => ropeCoil(K, { r: 0.42, thick: 0.05 }));
  for (const x of [-3.4, 3.4]) {
    K.line([[x, top(3) - 0.2, 3], [x, 3.6, 3]], 0.02, IRON_C, { sides: 4, stuff: SKIN.IRON });
    lamp(K, G, [x, 3.15, 3], { w: 0.34, h: 0.46 });
  }
  K.in([0, top(d / 2) - 1.55, d / 2 + 0.05], 0, () => {
    K.boards([-1.5, -0.45, 0.06], [3, 0, 0], [0, 0.9, 0], 3, 0.08, (k) => shade(0x1f3a5f, 0.94 + (k % 2) * 0.1));
    for (const s of [-1, 1]) {
      K.box(-1.6, s * 0.5 - 0.06, -0.06, 1.6, s * 0.5 + 0.06, 0.1, 0x3a2617, { stuff: SKIN.WOOD });
      K.line([[s * 1.2, 0.5, 0], [s * 1.2, 1.1, 0]], 0.03, ROPE_C, { sides: 4 });
    }
    K.in([0, 0, 0.12], 0, () => DEVICE.fish(K, 1.7, 0xe6b73c));
  });
}

/* ------------------------------------ the barracks ------------------------------------ */

/** The barracks: battered walls, buttresses, battlements over brackets, a turret out-hung at each corner. */
function barracks(K, G, W, spec, style) {
  const { w, d, h } = spec;
  const seed = 19;
  const walls = fourWalls(w, d);
  footing(K, w, d, { h: 0.9, gap: 2.4, seed });
  const m = w / 2;
  for (const [i, f] of [walls.front, walls.back, walls.right, walls.left].entries()) {
    ashlar(K, f, 0.9, h, { row: 0.56, long: 1.2, seed: seed + i });
    course(K, f, 5.2, { h: 0.26, out: 0.13 });
    corbels(K, f, h, { step: 0.95, out: 0.24, h: 0.45, w: 0.28 });
    course(K, f, h - 0.02, { h: 0.5, out: 0.25, slope: 0 });
    battlement(K, new Wall(f.at(1.4, 0, 0.2), f.u, f.len - 2.8), h + 0.48, { w: 1.1, gap: 0.85, h: 0.95, thick: 0.45 });
    const n = Math.round(f.len / 4);
    const at = (k) => ((k + 0.5) / n) * f.len;
    for (let k = 0; k < n; k++) {
      const gate = i === 0 && Math.abs(at(k) - m) < 3;
      if (!gate) stoneWindow(K, W, f, at(k), 1.9, 1.1, 2, { head: 'flat', iron: true, mull: 3, trans: 2, key: true });
      if (!gate || Math.abs(at(k) - m) > 2.6) stoneWindow(K, W, f, at(k), 6.5, 1.1, 2.1, { head: 'round', trans: 2 });
      if (k && !(i === 0 && Math.abs(at(k - 0.5) - m) < 3.4)) block(K, f, at(k - 0.5) - 0.4, at(k - 0.5) + 0.4, 0, h - 0.9, 0, 0.24, shade(STONE[2], 0.98), { slope: 0.5, skip: 'an' });
    }
  }
  paving(K, -w / 2, -d / 2, w / 2, d / 2, h + 0.47, { size: 2.6, tones: STONE.map((c) => shade(c, 0.84)) });
  // The long roof inside the wall walk, hipped at its ends, with two stacks.
  const [a, b, e, q] = [w / 2 - 3, d / 2 - 3, h + 1.35, h + 5];
  for (const g of Object.values(fourWalls(a * 2 - 0.7, b * 2 - 0.7, h + 0.45))) ashlar(K, g, 0, 1, { row: 0.45, long: 1.1, seed: seed + 8 });
  const P = [[-a, e, b], [a, e, b], [a, e, -b], [-a, e, -b]];
  const [R0, R1] = [[-a + b * 0.8, q, 0], [a - b * 0.8, q, 0]];
  const slate = { row: 0.6, wide: 0.6, thick: 0.055, stuff: SKIN.CLAY, seed };
  for (const [g, i, u, v] of [[0, 1, R1, R0], [1, 2, R1, R1], [2, 3, R0, R1], [3, 0, R0, R0]]) K.tiles(P[g], P[i], u, v, ROOFS.red, { ...slate, seed: seed + g });
  for (const [g, u] of [[0, R0], [1, R1], [2, R1], [3, R0]]) K.bar(P[g], u, 0.18, 0.12, shade(ROOFS.red[0], 0.76), { up: UP, stuff: SKIN.CLAY });
  K.bar(R0, R1, 0.24, 0.14, shade(ROOFS.red[0], 0.76), { up: UP, stuff: SKIN.CLAY });
  K.next();
  K.of(SKIN.WOOD).face(P, [0, -1, 0], shade(TIMBER, 0.8));
  K.of();
  for (const x of [-6, 6]) chimney(K, x, -2.2, 1, h + 3, h + 5.3, { pots: 2 });
  const f = walls.front;
  const p = stoneDoor(K, f, m, 0.25, 3, 3.6, { orders: 3, wood: 0x4a3524, t: 0.3, plank: 0.36 });
  step(K, f, m, 5, 0.25, 0.7);
  onWall(K, f, m, 0.25 + p.h + 1.5, 0.1, () => DEVICE.arms(K, 2.3, 0xa83030));
  for (const s of [-1, 1]) {
    wallBanner(K, f, m + s * 4.05, 9.1, 1.5, 5.6, { color: 0xa83030, d: 0.36, nu: 8, nv: 9, seed: s + 2 });
    wallBanner(K, f, m + s * 16, 9.1, 1.5, 5.6, { color: 0xa83030, d: 0.36, nu: 8, nv: 9, seed: s + 5 });
  }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const O = [sx * (w / 2 - 0.12), 0, sz * (d / 2 - 0.12)];
    K.turn(O, 'y', [[0.1, h - 3.4], [0.5, h - 2.7, TRIM], [0.5, h - 2.55, TRIM], [0.86, h - 2.1, shade(TRIM, 0.95)]], { sides: 16, stuff: SKIN.STONE });
    roundWall(K, O, 0.84, h - 2.1, h + 3.5, { row: 0.45, long: 0.75, seed: sx + sz + 5, per: 9 });
    K.turn(O, 'y', [[0.84, h + 0.5], [0.96, h + 0.56, TRIM], [0.96, h + 0.68, TRIM], [0.84, h + 0.74, TRIM]], { sides: 16, stuff: SKIN.STONE, smooth: false });
    for (const a of [Math.atan2(sz, 0), Math.atan2(0, sx)]) arrowLoop(K, flat(O, 0.86, a, 0.7), 0.35, h + 1.5, 1.1, { cut: false, t: 0.12, w: 0.14 });
    coneRoof(K, O, h + 3.4, 1.0, h + 5.4, { tones: ROOFS.red, stuff: SKIN.CLAY, row: 0.36, wide: 0.42, seed: 4 });
    finial(K, O, h + 5.2, h + 5.85, { r: 0.09 });
  }
}

/* ------------------------------------ the cathedral ------------------------------------ */

/**
 * The Cathedral of the Tide: a high nave between lower aisles, held by flying buttresses; a west front of three doors, a
 * rose of coloured glass and two towers with spires.
 */
function cathedral(K, G, W, spec) {
  const { w, d, h } = spec;
  const seed = 29;
  const nave = 11;
  const aisle = 8.6;
  const rise = 9.6;
  const tones = [...STONE, 0xd4cfc2];
  const roof = { row: 0.6, wide: 0.66, thick: 0.06, stuff: SKIN.STONE, seed };
  const deep = d - 5;
  footing(K, w, d, { h: 0.9, gap: 2.3, seed });
  const outer = fourWalls(w, d);
  // The aisles.
  const nb = 5;
  for (const [i, f] of [outer.right, outer.left].entries()) {
    ashlar(K, f, 0.9, aisle, { row: 0.6, long: 1.2, tones, seed: seed + i });
    corbels(K, f, aisle, { step: 0.8, out: 0.2, h: 0.32 });
    course(K, f, aisle - 0.02, { h: 0.2, out: 0.24, slope: 0 });
    for (let k = 0; k < nb; k++) {
      // Local l runs from the front on the right side and from the back on the left.
      const z = -d / 2 + (deep * (k + 0.5)) / nb;
      const l = i ? z + d / 2 : d / 2 - z;
      stoneWindow(K, W, f, l, 2, 1.8, 5, { head: 'point', t: 0.26, out: 0.2, stoneMull: true, mull: 1, trans: 4, hood: true, glass: [0xffd88a, 0xa8d4ff, 0xffb8a0][k % 3] });
    }
    // Buttresses, and the flying arches that hold the nave.
    const sx = i ? -1 : 1;
    for (let k = 0; k <= nb; k++) {
      const z = -d / 2 + 0.35 + ((deep - 0.35) * k) / nb;
      const l = i ? z + d / 2 : d / 2 - z;
      for (const [y0, y1, o] of [[0, 4.4, 0.72], [4.4, aisle + 1.6, 0.5]]) block(K, f, l - 0.45, l + 0.45, y0, y1, 0, o, shade(tones[2], 0.97), { slope: 0.55, skip: 'an' });
      K.box(sx * (w / 2 - 0.55), aisle - 0.2, z - 0.42, sx * (w / 2 + 0.48), aisle + 1.7, z + 0.42, shade(tones[1], 1), { stuff: SKIN.STONE, skip: 'n' });
      K.turn([sx * (w / 2 - 0.04), aisle + 1.7, z], 'y', [[0.56, 0], [0.62, 0.1, TRIM], [0, 2.2, shade(TRIM, 0.97)]], { sides: 4, spin: 0.125, stuff: SKIN.STONE, smooth: false });
      const A = [sx * (w / 2 - 0.5), aisle + 0.9, z];
      const B = [sx * (nave / 2), h - 3.2, z];
      const arc = Array.from({ length: 6 }, (_, q) => {
        const t = q / 5;
        return [A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * Math.sin(t * 1.571), z];
      });
      for (let q = 1; q < 6; q++) K.bar(arc[q - 1], arc[q], 0.42, 0.5, shade(tones[q % 4], 1), { up: UP, stuff: SKIN.STONE });
      K.bar([A[0], A[1] + 1.1, z], [B[0], B[1] + 1.35, z], 0.46, 0.22, TRIM, { up: UP, stuff: SKIN.STONE });
    }
    // The lean-to roof.
    const [e, r] = [sx * (w / 2 + 0.26), sx * (nave / 2)];
    const [z0, z1] = [-d / 2 - 0.2, d / 2 - 4.9];
    K.tiles([e, aisle + 0.1, z0], [e, aisle + 0.1, z1], [r, aisle + 3.6, z1], [r, aisle + 3.6, z0], SLATE, roof);
    const run = (w - nave) / 2;
    const slope = (y) => Math.min(run, Math.max(0, ((y - aisle) / 3.5) * run));
    ashlar(K, outer.back, aisle, aisle + 3.45, { row: 0.6, long: 1.2, tones, seed: seed + 9 + i, shape: i ? (y, side) => (side ? w - slope(y) : w - run) : (y, side) => (side ? run : slope(y)) });
    K.bar([sx * (w / 2 + 0.2), aisle + 0.02, -d / 2 - 0.02], [sx * (nave / 2), aisle + 3.66, -d / 2 - 0.02], 0.42, 0.24, TRIM, { up: UP, stuff: SKIN.STONE });
  }
  ashlar(K, outer.back, 0.9, aisle + 0.05, { row: 0.6, long: 1.2, tones, seed: seed + 7 });
  K.box(-nave / 2, aisle - 0.1, -d / 2 - 0.12, nave / 2, aisle + 0.2, -d / 2 + 0.52, TRIM, { stuff: SKIN.STONE, skip: 'n' });
  for (const x of [-9.3, -3.4, 3.4, 9.3]) stoneWindow(K, W, outer.back, w / 2 + x, 2.4, 1.7, 4.6, { head: 'point', t: 0.26, out: 0.2, stoneMull: true, trans: 4, hood: true, glass: Math.abs(x) > 5 ? 0xffd88a : 0xffb8a0 });
  for (const x of [-6.4, 0, 6.4]) for (const [y0, y1, o] of [[0, 4.4, 0.24], [4.4, aisle - 0.4, 0.2]]) block(K, outer.back, w / 2 + x - 0.45, w / 2 + x + 0.45, y0, y1, 0, o, shade(tones[2], 0.97), { slope: 0.1, skip: 'an' });
  // The nave: its clerestory, its back gable, its steep roof.
  const N = fourWalls(nave, d - 1, 0, 0, 0);
  for (const [i, f] of [N.right, N.left].entries()) {
    ashlar(K, f, aisle + 3.2, h, { row: 0.6, long: 1.2, tones, seed: seed + 11 + i });
    corbels(K, f, h, { step: 0.8, out: 0.22, h: 0.36 });
    course(K, f, h - 0.02, { h: 0.2, out: 0.26, slope: 0 });
    for (let k = 0; k < nb; k++) {
      const z = -d / 2 + (deep * (k + 0.5)) / nb;
      const l = i ? z + (d - 1) / 2 : (d - 1) / 2 - z;
      stoneWindow(K, W, f, l, aisle + 4.4, 1.7, h - aisle - 5.6, { head: 'point', t: 0.24, out: 0.18, stoneMull: true, trans: 4, glass: [0xa8d4ff, 0xffd88a, 0xc8a8f0][k % 3] });
    }
  }
  const half = nave / 2 + 0.3;
  const shape = (y, side) => {
    const r = Math.min(nave / 2, Math.max(0, half * (1 - (y - h) / rise)));
    return side ? nave / 2 + r : nave / 2 - r;
  };
  const west = new Wall([-7.05, 0, d / 2 - 0.1], [1, 0, 0], 14.1);
  for (const [i, f] of [N.front, N.back].entries()) {
    const g = i ? f : new Wall([-nave / 2, 0, d / 2 - 0.1], [1, 0, 0], nave);
    ashlar(K, i ? f : west, i ? aisle : 0.9, h, { row: 0.6, long: 1.2, tones, seed: seed + 15 + i });
    ashlar(K, g, h, h + rise - 0.1, { row: 0.6, long: 1.2, tones, seed: seed + 17 + i, shape });
  }
  gableRoof(K, { ew: half, ey: h, ry: h + rise, len: d - 0.9, along: 'z', cz: 0, tiles: SLATE, tile: roof, ridge: 0x343c4a, barge: false, rafters: 0, wood: 0x4a3524 });
  for (const z of [d / 2 - 0.2, -d / 2 + 0.42]) {
    for (const s of [-1, 1]) K.bar([s * (half + 0.08), h - 0.05, z], [0, h + rise + 0.22, z], 0.5, 0.3, TRIM, { up: UP, stuff: SKIN.STONE });
    for (let k = 1; k < 7; k++) for (const s of [-1, 1]) {
      // Crockets up the gable.
      const t = k / 7;
      K.chunk([s * half * (1 - t), h + rise * t + 0.36, z], [0.16, 0.2, 0.18], TRIM, { n: 6, seed: k, stuff: SKIN.STONE });
    }
    K.bar([0, h + rise + 0.2, z], [0, h + rise + 1.7, z], 0.12, 0.12, GOLD, { stuff: SKIN.BRASS });
    K.bar([-0.45, h + rise + 1.2, z], [0.45, h + rise + 1.2, z], 0.12, 0.12, GOLD, { stuff: SKIN.BRASS });
  }
  // The rose over its band, and lancets in the back wall.
  const front = new Wall([-nave / 2, 0, d / 2 - 0.1], [1, 0, 0], nave);
  rose(K, W, front, nave / 2, 14.6, 3.1);
  course(K, west, 10.2, { h: 0.35, out: 0.26, ends: false });
  course(K, west, h - 0.2, { h: 0.3, out: 0.2, ends: false });
  // The screen between nave and towers, coped, with a lancet to each side of the rose.
  for (const s of [-1, 1]) {
    const [a, b] = [Math.min(s * 5.3, s * 7.05), Math.max(s * 5.3, s * 7.05)];
    K.box(a, h - 0.3, d / 2 - 1.1, b, h + 0.14, d / 2 - 0.1, TRIM, { stuff: SKIN.STONE });
    K.next();
    K.of(SKIN.STONE).face([[a, aisle, d / 2 - 1.08], [b, aisle, d / 2 - 1.08], [b, h - 0.3, d / 2 - 1.08], [a, h - 0.3, d / 2 - 1.08]], [0, 0, -1], tones[1]);
    K.of();
    stoneWindow(K, W, west, 7.05 + s * 5.6, 12.2, 0.75, 4.2, { head: 'point', t: 0.2, mull: 0, trans: 4, hood: true });
    stoneWindow(K, W, west, 7.05 + s * 5.2, 2.4, 1, 4.6, { head: 'point', t: 0.22, mull: 1, trans: 4, hood: true, glass: 0xffd88a });
  }
  for (const x of [-1.5, 0, 1.5]) stoneWindow(K, W, front, nave / 2 + x, h + 1.1, 0.8, x ? 2.4 : 3.6, { head: 'point', t: 0.2, hood: !x, mull: 0, trans: 3 });
  for (const x of [-3, 0, 3]) stoneWindow(K, W, N.back, nave / 2 + x, aisle + 2.4, 1.8, x ? 6.2 : 7.6, { head: 'point', t: 0.26, stoneMull: true, trans: 5, glass: x ? 0xa8d4ff : 0xffc0a0 });
  const big = stoneDoor(K, front, nave / 2, 0.25, 2.8, 4.6, { head: 'point', orders: 4, t: 0.32, deep: 0.26, plank: 0.36, wood: 0x4a2e1a, n: 8 });
  for (const s of [-1, 1]) strip(K, front, [nave / 2 + s * (big.w / 2 + 0.5), 0.25 + big.h - 1.5], [nave / 2, 0.25 + big.h + 2.2], 0.3, 0, big.out + 0.08, TRIM, { stuff: SKIN.STONE });
  step(K, front, nave / 2, 6.6, 0.25, 0.95);
  // The towers.
  const tw = 6;
  for (const s of [-1, 1]) {
    const cx = s * (w / 2 - tw / 2);
    const cz = d / 2 - tw / 2 + 0.02;
    const T = fourWalls(tw, tw, 0, cx, cz);
    const top = 23.4;
    for (const [i, f] of [T.front, T.back, T.right, T.left].entries()) {
      const y0 = i === 1 ? aisle : 0.9;
      ashlar(K, f, y0, top, { row: 0.6, long: 1.2, tones, seed: seed + 21 + i + s });
      for (const y of [10.2, 16.4]) course(K, f, y, { h: 0.32, out: 0.2 });
      corbels(K, f, top, { step: 0.75, out: 0.26, h: 0.45 });
      course(K, f, top - 0.02, { h: 0.42, out: 0.28, slope: 0 });
      battlement(K, new Wall(f.at(0.5, 0, 0.22), f.u, tw - 1), top + 0.4, { w: 0.75, gap: 0.6, h: 0.8, thick: 0.3 });
      if (i !== 1) stoneWindow(K, W, f, tw / 2, 11.4, 1.2, 4, { head: 'point', t: 0.24, stoneMull: true, trans: 3, hood: true });
      // The belfry: a pair of louvred openings to each side.
      for (const x of [-1.05, 1.05]) {
        const pts = archPts(tw / 2 + x, 17.5, 1.3, 4.4, 'point', 6);
        K.next();
        K.of(SKIN.DARK).face(pts.map((p) => f.at(p[0], p[1], 0.06)), f.n, 0x1c1a1e);
        K.of();
        archRing(K, f, pts, { t: 0.22, out: 0.2, back: 0.04 });
        for (let k = 0; k < 7; k++) block(K, f, tw / 2 + x - 0.62, tw / 2 + x + 0.62, 17.7 + k * 0.5, 17.8 + k * 0.5, 0.05, 0.17, 0x5a4a3a, { slope: 0.08, stuff: SKIN.WOOD });
      }
    }
    const f = T.front;
    const side = stoneDoor(K, f, tw / 2, 0.25, 1.5, 3, { head: 'point', orders: 2, wood: 0x4a2e1a });
    stoneWindow(K, W, f, tw / 2, 0.25 + side.h + 1, 1.4, 3, { head: 'point', t: 0.24, stoneMull: true, trans: 2, hood: true, glass: 0xa8d4ff });
    step(K, f, tw / 2, 2.8, 0.25, 0.7);
    K.in([cx, 0, cz], 0, () => corners(K, tw, tw, 0.9, top - 0.4, { row: 0.9, long: 1.05, short: 0.62, out: 0.1 }));
    // The spire, with a pinnacle on each corner of the tower.
    pavilion(K, cx, cz, tw - 1.1, tw - 1.1, top + 0.45, 31, { tones: SLATE, row: 0.6, wide: 0.6, seed: seed + s });
    for (const x of [-1, 1]) for (const z of [-1, 1]) K.turn([cx + x * (tw / 2 - 0.12), top + 0.4, cz + z * (tw / 2 - 0.12)], 'y', [[0.44, 0], [0.44, 0.9, shade(TRIM, 0.96)], [0.52, 1, TRIM], [0, 2.9, TRIM]], { sides: 4, spin: 0.125, stuff: SKIN.STONE, smooth: false });
    finial(K, [cx, 0, cz], 30.7, 32, { r: 0.16 });
  }
}

/** A rose window: petals of coloured glass between stone ribs in a deep round frame. */
function rose(K, W, wall, l, y, r) {
  const n = 12;
  const P = (a, q, d) => wall.at(l + Math.cos(a) * q, y + Math.sin(a) * q, d);
  const glass = [0x5a8ad8, 0xe0507a, 0xffd23f, 0x4ab8a8];
  for (let k = 0; k < n; k++) {
    const [a, b] = [(k / n) * TAU, ((k + 1) / n) * TAU];
    const m = (a + b) / 2;
    W.next();
    W.of(SKIN.BARE);
    W.face([P(a, r * 0.22, 0.07), P(m, r * 0.22, 0.07), P(b, r * 0.22, 0.07), P(b, r * 0.62, 0.07), P(m, r * 0.66, 0.07), P(a, r * 0.62, 0.07)], wall.n, glass[k % 2 ? 0 : 1]);
    W.face([P(a, r * 0.62, 0.07), P(m, r * 0.66, 0.07), P(b, r * 0.62, 0.07), P(b, r, 0.07), P(m, r, 0.07), P(a, r, 0.07)], wall.n, glass[k % 2 ? 2 : 3]);
    W.face([P(a, r * 0.22, 0.07), P(b, r * 0.22, 0.07), wall.at(l, y, 0.07)], wall.n, 0xffe9a0);
    strip(K, wall, [l + Math.cos(a) * r * 0.2, y + Math.sin(a) * r * 0.2], [l + Math.cos(a) * r, y + Math.sin(a) * r], 0.11, 0.06, 0.2, TRIM, { stuff: SKIN.STONE });
  }
  const ring = (q, t, out, m = 24) => {
    const pts = Array.from({ length: m + 1 }, (_, k) => [l + Math.cos(Math.PI - (k / m) * TAU) * q, y + Math.sin(Math.PI - (k / m) * TAU) * q]);
    archRing(K, wall, pts, { t, out, back: 0.06, long: 9 });
  };
  ring(r * 0.2, 0.1, 0.22, 12);
  ring(r * 0.62, 0.1, 0.2, 24);
  ring(r, 0.36, 0.34, 24);
  ring(r + 0.36, 0.28, 0.24, 24);
}

/* ------------------------------------ the hall, by its kind ------------------------------------ */

const STYLES = (kind, v, sign) => ({
  house: { roof: ['red', 'blue', 'green', 'brown'][v % 4], chimney: true },
  workshop: { roof: ['brown', 'slate', 'green'][v % 3], chimney: true, awning: [0xb23a2a, 0xece0bc], sign: 'tools' },
  shop: { roof: ['blue', 'green', 'red'][v % 3], awning: [[0x2a6aa8, 0xece0bc], [0x2a8a52, 0xece0bc], [0x7a3a8a, 0xece0bc]][v % 3], sign },
  tavern: { roof: 'brown', chimney: true, sign: 'anchor', lantern: true },
  smithy: { roof: 'slate', chimney: true, forge: true, sign: 'anvil', storeys: 2 },
  guildhall: { roof: 'green', banner: 0x2f7f5a, storeys: 2, grand: true },
  exchange: { roof: 'blue', columns: true, banner: GOLD, storeys: 2 },
  bank: { roof: 'slate', columns: true, storeys: 2 },
  customs: { roof: 'blue', flag: 0x1f3a5f, storeys: 2 },
  library: { roof: 'green', columns: true, arched: true, dome: true, storeys: 2 },
  fishmarket: { awning: [0x2a6aa8, 0xece0bc] },
  warehouse: { roof: 'brown' },
  stable: { roof: 'brown' },
  barracks: {},
  cathedral: {},
}[kind] || { roof: 'red' });
const MAKERS = { house: framedHall, workshop: framedHall, shop: framedHall, tavern: framedHall, warehouse: boardedHall, stable: boardedHall, fishmarket: openHall, barracks, cathedral };

/**
 * A hall. spec: kind, w (front width, units), d (depth), h (wall height), v (variant). The door is on the +z face. Kinds
 * change the walls, roof, trim and extras.
 */
export function buildHall(spec) {
  const [K, G, W] = trio(seedOf(spec));
  const s = { v: 0, ...spec, v: spec.v || 0 };
  const style = STYLES(s.kind, s.v, s.sign);
  const make = MAKERS[s.kind] || (['smithy', 'guildhall', 'exchange', 'bank', 'customs', 'library'].includes(s.kind) ? stoneHall : framedHall);
  make(K, G, W, s, style);
  const f = fourWalls(s.w, s.d).front;
  if (style.awning && s.kind !== 'fishmarket') awning(K, new Wall(f.at(0, 0, -0.2), f.u, f.len), s.w / 2 - 2.1, s.w / 2 + 2.1, 3.22, 2.86, 1.05, style.awning);
  if (style.sign) hangingSign(K, f, s.w - (s.kind === 'smithy' ? 5.2 : 2.6), s.kind === 'smithy' ? 5.3 : 4.75, style.sign);
  if (style.lantern) {
    const [l, y] = [0.95, 2.1];
    lamp(K, G, f.at(l, y, 0.3), { w: 0.42, h: 0.6 });
    K.bar(f.at(l, y + 0.72, -0.2), f.at(l, y + 0.72, 0.34), 0.07, 0.07, IRON_DARK, { stuff: SKIN.IRON });
  }
  return pieces(K, G, W);
}

/** A little house: the Old Quarter. */
export const buildHouse = (v, w, d, h) => buildHall({ kind: 'house', w, d, h, v });

/** A round tower: the Mage School. Door on +z. */
export function buildMageTower(spec) {
  const { w, h } = spec;
  const [K, G, W] = trio(47);
  const r = w / 2 - 0.12;
  const O = [0, 0, 0];
  const violet = [0x2a3a8a, 0x34449a, 0x3a3a92, 0x24327a];
  K.turn(O, 'y', [[r + 0.5, 0], [r + 0.46, 0.9, shade(STONE[1], 0.94)], [r, 1.5, TRIM]], { sides: 32, stuff: SKIN.STONE });
  roundWall(K, O, r, 1.4, h, { row: 0.6, long: 1.25, seed: 13 });
  const band = (y, o = 0.3, hh = 0.5) => K.turn(O, 'y', [[r, y], [r + o, y + hh * 0.3, TRIM], [r + o, y + hh * 0.7, TRIM], [r, y + hh, TRIM]], { sides: 32, stuff: SKIN.STONE, smooth: false });
  for (const y of [h * 0.45, h * 0.8]) band(y);
  // Eight ribs from foot to crown, with a violet glass star over each of the great lancets between.
  for (let k = 0; k < 8; k++) {
    const f = flat(O, r - 0.12, ((k + 0.5) / 8) * TAU, 0.9);
    for (const [y0, y1, o] of [[0, h * 0.45, 0.62], [h * 0.45, h * 0.8, 0.44], [h * 0.8, h - 0.2, 0.3]]) block(K, f, 0.05, 0.85, y0, y1 + 0.2, 0, o + 0.12, shade(STONE[2], 1), { slope: 0.5, skip: 'an' });
  }
  for (let q = 0; q < 4; q++) for (let k = 0; k < 8; k++) {
    if (k % 2 && q % 2 === 0) continue;
    if (k === 2 && q === 0) continue;
    const y = 2 + q * ((h - 3.5) / 4);
    const high = q === 1 ? 3.3 : q === 3 ? 2.2 : 2.6;
    stoneWindow(K, W, flat(O, r + 0.06, (k / 8) * TAU, 3), 1.5, y, 1.25, high, { head: 'point', t: 0.24, out: 0.2, stoneMull: true, trans: 3, hood: q === 1, glass: q === 1 ? 0xc8a8ff : WIN });
  }
  const f = flat(O, r + 0.02, TAU / 4, 6);
  const p = stoneDoor(K, f, 3, 0.25, 1.7, 2.9, { head: 'point', orders: 3, wood: 0x3a2f6a, deep: 0.24, ring: GOLD });
  step(K, f, 3, 3.6, 0.25, 1);
  // The star and moon over the door.
  onWall(K, f, 3, 0.25 + p.h + 0.75, 0.2, () => {
    const pts = Array.from({ length: 10 }, (_, k) => [Math.sin((k / 10) * TAU) * (k % 2 ? 0.22 : 0.55), Math.cos((k / 10) * TAU) * (k % 2 ? 0.22 : 0.55)]);
    K.next();
    K.of(SKIN.BRASS);
    pts.forEach((a, k) => {
      const b = pts[(k + 1) % 10];
      K.face([[a[0], a[1], 0], [b[0], b[1], 0], [0, 0, 0.16]], [a[0] + b[0], a[1] + b[1], 1.4], shade(GOLD, k % 2 ? 0.88 : 1.08), { rims: [1, 0, 0] });
    });
    K.of();
  });
  // The crown: brackets, a gallery behind merlons, the great cone.
  roundCorbels(K, O, r, h + 0.02, { m: 30, out: 0.62, h: 0.7, w: 0.34 });
  const R = r + 0.68;
  K.turn(O, 'y', [[r - 0.1, h], [R, h, shade(TRIM, 0.8)], [R, h + 0.34, TRIM], [R - 0.08, h + 0.4, TRIM], [R - 0.8, h + 0.4, TRIM], [R - 0.8, h + 1.3, 0x2a2438, SKIN.DARK]], { sides: 32, stuff: SKIN.STONE, smooth: false });
  roundBattlement(K, O, R - 0.05, h + 0.4, { m: 22, h: 0.58, thick: 0.4 });
  coneRoof(K, O, h + 1.05, R + 0.08, h + 7.2, { tones: violet, stuff: SKIN.STONE, row: 0.62, wide: 0.66, seed: 3, flare: 0.2, inner: R - 0.8 });
  // Four gilt-tipped turrets' lights in the cone, and the crystal that burns at its point.
  for (let k = 0; k < 4; k++) {
    const a = ((k + 0.5) / 4) * TAU;
    const q = R * 0.62;
    const O2 = [Math.cos(a) * q, 0, Math.sin(a) * q];
    K.turn(O2, 'y', [[0.55, h + 1.6], [0.55, h + 3.6, STONE[2]], [0.72, h + 3.7, TRIM]], { sides: 10, stuff: SKIN.STONE });
    for (const s of [-0.25, 0, 0.25]) stoneWindow(K, W, flat(O2, 0.56, a + s * 3.4, 0.5), 0.25, h + 2.75, 0.26, 0.62, { t: 0.06, out: 0.07, n: 4, mull: 0, trans: 0, sill: false });
    coneRoof(K, O2, h + 3.65, 0.78, h + 5.6, { tones: violet, row: 0.32, wide: 0.36, seed: k, inner: 0.4 });
    finial(K, O2, h + 5.45, h + 6.2, { r: 0.08 });
  }
  K.turn(O, 'y', [[0.5, h + 6.6], [0.42, h + 7, GOLD], [0.2, h + 7.2, GOLD], [0.34, h + 7.35, GOLD]], { sides: 8, stuff: SKIN.BRASS });
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * TAU;
    K.line([[Math.cos(a) * 0.3, h + 7.3, Math.sin(a) * 0.3], [Math.cos(a) * 0.52, h + 7.8, Math.sin(a) * 0.52], [Math.cos(a) * 0.3, h + 8.35, Math.sin(a) * 0.3]], (t) => 0.05 * (1 - t * 0.7), GOLD, { sides: 4, stuff: SKIN.BRASS });
  }
  G.turn(O, 'y', [[0, h + 7.35], [0.34, h + 8.1, 0xb08aff], [0.26, h + 8.7, 0xc8aaff], [0, h + 9.5, 0xe2d0ff]], { sides: 6, smooth: false });
  return pieces(K, G, W);
}
