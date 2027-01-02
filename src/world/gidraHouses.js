import { BRASS_C, ONION, ROPE_C, SKIN, TAU, UP, Wall, built, chimney, dome, door, drumWall, flat, go, hash3, house, lash, loft, mix, ngon, paperLantern, pole, rect, rubble, shade, spire, sweptHip, thatchCone, timber, trio, unit, wallLamp, windowSet } from './gidraKit.js';
import { barrel, pennant, pot, sack, skull } from './furnish.js';
import { crystal } from './elvenKit.js';

/**
 * The houses of Gidra, each people's own way of building: blossom wood under rose tiles at Rosamere, painted mud rounds at
 * Asharra, slate and stone at Heartwatch, logs at Maplehearth, cane on stilts at Jadestep, white domes at the baths, caps at
 * Capstead, coral and shingle on the coast, turf on the moor, prisms at Lumenreach, hides and ribs in the bone land. `v`
 * varies each. A house stands on y 0 with its door to +z.
 */

/* ------------------------------------------------ Rosamere: blossom wood, rose tiles ------------------------------------------------ */

const ROSE = [0xb4485e, 0xc25a6e, 0xa63c54, 0xcb6c7c];
const PLUM = [0x6e3a5c, 0x7c466a, 0x62314f, 0x8a5278];
const BLOSSOM_FRAME = 0x6a2a2c;
const roseRoof = (v, o) => ({ kind: 'swept', tones: v % 3 === 2 ? PLUM : ROSE, over: 1, curl: 0.5, trim: 0x54242a, ...o });

export function blossomHouse(v = 0) {
  const base = { seed: 3 + v * 7, frame: BLOSSOM_FRAME, stones: [0xa9a6a0, 0xb8b4ac, 0x9a968f, 0xc4c0b6], wall: { kind: 'plaster', color: [0xf4e6dc, 0xf7ede2, 0xefdcd6][v % 3] }, leaf: 0x8a3a36, glass: 0xffd894, sash: [2, 3], win: [1.3, 1.2], lamps: 'paper', lampColor: v % 2 ? 0xff9ab0 : 0xffa05a };
  if (v % 4 === 0) return house({ ...base, w: 6.4, d: 5.2, h: 2.9, porch: 1.5, lights: [-2.05, 2.05], roof: roseRoof(v, { rise: 2.3 }) });
  if (v % 4 === 1) return house({ ...base, w: 7.6, d: 6.2, h: 2.9, lights: [-2.5, 2.5], side: 2, paint: 0xc24a58, roof: roseRoof(v, { rise: 2.1 }), upper: { inset: 1.15, h: 2, lights: [-1.3, 1.3], roof: roseRoof(v, { rise: 2 }) } });
  if (v % 4 === 2) return house({ ...base, w: 8.8, d: 5, h: 2.8, porch: 1.5, lights: [-3, 3], side: 1, roof: roseRoof(v, { rise: 2.2 }) });
  // A tea house: round-cornered, its front all screens.
  return house({ ...base, w: 5.6, d: 5.6, h: 2.8, porch: 1.6, lights: [-1.95, 1.95], win: [1.2, 1.5], roof: roseRoof(v, { rise: 2.9, ridge: 0, finial: 1.1 }) });
}

/* ------------------------------------------------ Hydra's Landing: a harbour of blue slates ------------------------------------------------ */

export function harbourHouse(v = 0) {
  const roofs = [[0x2f5a78, 0x386688, 0x284e6a, 0x4a7896], [0x8a4a34, 0x9a563c, 0x7c402c, 0xa8644a], [0x2f6a66, 0x3a7872, 0x285c58, 0x4a8880]];
  const base = { seed: 23 + v * 5, frame: 0x4a3626, stones: [0x8c8a86, 0x9c9a94, 0x7e7c78, 0xaaa69c], leaf: [0x2f6a7a, 0xa84a34, 0x3a6a4a][v % 3], lamps: 'iron', flowers: v % 2 === 0, shutters: [0x3a7a8c, 0xb0563c, 0x4a7a54][v % 3], glass: 0xffcf7a };
  const roof = (o) => ({ kind: 'gable', tones: roofs[v % 3], tile: { stuff: SKIN.STONE, row: 0.36, wide: 0.36 }, over: 0.45, ...o });
  if (v % 3 === 0) return house({ ...base, w: 6.6, d: 5.4, h: 2.9, lift: 0.35, wall: { kind: 'boards', color: 0xe6e0d0 }, lights: [-2.1, 2.1], side: 2, stack: [2.2, -1.2, 6.4], roof: roof({ rise: 2.9 }) });
  if (v % 3 === 1) return house({ ...base, w: 5.6, d: 6.6, h: 4.9, lift: 0.35, wall: { kind: 'plaster', color: 0xefe4cc }, brace: true, loft: [-1.5, 1.5], lights: [-1.8, 1.8], side: 2, stack: [1.7, -1.6, 9.2], roof: roof({ along: 'z', rise: 3.1 }), extra: harbourLoft });
  return house({ ...base, w: 8.6, d: 5.6, h: 3, lift: 0.35, wall: { kind: 'boards', color: 0xb8d0d2 }, lights: [-3, -1.6, 3], dx: 0.9, side: 1, stack: [-3, -1.2, 6.6], roof: roof({ rise: 3 }) });
}

/** The hoist over the door of a tall harbour house. */
function harbourLoft({ K, z, top }) {
  K.bar([0, top + 1.9, z - 0.2], [0, top + 1.9, z + 1.25], 0.16, 0.2, 0x4a3626, { up: UP, stuff: SKIN.WOOD });
  K.line([[0, top + 1.82, z + 1.05], [0, top - 1.2, z + 1.05]], 0.022, ROPE_C, { sides: 4, stuff: SKIN.ROPE });
  K.in([0, top - 1.9, z + 1.05], 0.4, () => sack(K, { r: 0.28, h: 0.6, seed: 3 }));
}

/* ------------------------------------------------ Asharra: painted mud rounds under thatch ------------------------------------------------ */

const OCHRE = [0xd89a5a, 0xc8803f, 0xe6b478, 0xb86a3c];
const PAINTS = [[0x8a2f22, 0xf0e2c0], [0x2c5a6a, 0xf0e2c0], [0x3a2a20, 0xe8c46a], [0xa8432a, 0x2e2420]];

/** One round room at `c`, radius `r`, its door (if any) at angle `a`; returns what the next one joins on to. */
function roundRoom(K, G, W, c, r, h, v, { a = Math.PI / 2, leaf = 0x7a4a24, lights = [], roof = 2.6, seed = 1 } = {}) {
  const clay = OCHRE[v % 4];
  const paint = PAINTS[(v + seed) % 4];
  K.turn(c, 'y', [[r + 0.34, 0], [r + 0.3, 0.2, shade(clay, 0.72), SKIN.STONE], [r + 0.04, 0.24, shade(clay, 0.8), SKIN.STONE]], { sides: 20 });
  const R = drumWall(K, c, r, 0.2, h, clay, { foot: shade(clay, 0.82), band: [paint, h * 0.6, 0.5, 26], seed });
  for (const [y, t] of [[h * 0.6 - 0.07, 0.09], [h * 0.6 + 0.56, 0.07]]) {
    const q = R((y - 0.2) / (h - 0.2)) + 0.012;
    K.turn(c, 'y', [[q, y - t / 2], [q, y + t / 2, paint[0], SKIN.BARE]], { sides: 20, smooth: true });
  }
  // The ends of its rafters, then the thatch.
  for (let k = 0; k < 14; k++) {
    const b = (k / 14) * TAU + 0.2;
    pole(K, [c[0] + Math.cos(b) * (r - 0.3), h + 0.34, c[2] + Math.sin(b) * (r - 0.3)], [c[0] + Math.cos(b) * (r + 1.02), h - 0.16, c[2] + Math.sin(b) * (r + 1.02)], 0.06, 0x7a5630, { sides: 5 });
  }
  thatchCone(K, c, r + 1.15, h - 0.06, h + roof, { n: 5, sides: 18, seed: v * 3 + seed });
  if (a !== null) {
    const f = flat(c, r * 0.985, a, 1.5);
    for (const s of [0, 1]) K.bar(f.at(s ? 1.42 : 0.08, 0.1, 0.04), f.at(s ? 1.34 : 0.16, 2.35, 0.1), 0.26, 0.24, shade(clay, 0.7), { up: f.n, stuff: SKIN.PLASTER });
    K.bar(f.at(-0.1, 2.44, 0.1), f.at(1.6, 2.44, 0.1), 0.24, 0.3, 0x6a4526, { up: UP, stuff: SKIN.WOOD });
    door(K, new Wall(f.at(0.22, 0, 0.1), f.u, 1.06), 0, 0.22, 1.06, 2.05, { wood: leaf, frame: 0x6a4526, trim: 0.1, seed });
    K.in(f.at(0.75, 2.78, 0.16), { yaw: Math.atan2(f.n[0], f.n[2]) }, () => skull(K, { s: 0.34, horns: 0.5 }));
  }
  for (const b of lights) {
    const f = flat(c, r * 0.97, b, 0.9);
    windowSet(K, W, new Wall(f.at(0, 0, 0.06), f.u, 0.9), 0.1, 1.15, 0.7, 0.7, { frame: 0x6a4526, glass: 0xffc060, cross: [1, 0], sill: false, seed: b });
  }
  void G;
}

export function mudHouse(v = 0) {
  const [K, G, W] = trio(v * 17 + 401);
  const q = Math.PI / 2;
  if (v % 3 === 0) roundRoom(K, G, W, [0, 0, 0], 2.9, 2.9, v, { lights: [q + 1, q - 1, q + 2.6], roof: 3 });
  else if (v % 3 === 1) {
    // Two rooms leaning together.
    roundRoom(K, G, W, [-1.2, 0, 0.3], 2.7, 3, v, { lights: [q - 0.95, q + 1.1], roof: 2.9 });
    roundRoom(K, G, W, [2.9, 0, -0.9], 1.9, 2.5, v, { a: null, lights: [q - 0.4], roof: 2.1, seed: 5 });
  } else {
    // A yard house: a round room and a granary on legs beside it.
    roundRoom(K, G, W, [-0.9, 0, 0], 2.5, 2.8, v, { lights: [q + 1.05, q - 1.05], roof: 2.7 });
    granaryAt(K, [3.1, 0, 0.4], 1.05, v);
  }
  for (let k = 0; k < 2; k++) K.in([k ? -2.7 : 2.2, 0, 2.6 + k * 0.3], k, () => pot(K, { h: 0.8 - k * 0.2, r: 0.34, form: k, clay: 0xa8562e }));
  return built(K, G, W);
}

function granaryAt(K, c, r, v) {
  for (let k = 0; k < 4; k++) {
    const a = k * (TAU / 4) + 0.78;
    pole(K, [c[0] + Math.cos(a) * r * 0.75, 0, c[2] + Math.sin(a) * r * 0.75], [c[0] + Math.cos(a) * r * 0.75, 0.95, c[2] + Math.sin(a) * r * 0.75], 0.11, 0x6a4a2a, { sides: 6 });
  }
  K.turn(c, 'y', [[r * 0.5, 0.86], [r * 0.98, 0.94, 0x8a6236, SKIN.WOOD], [r, 1.3, OCHRE[v % 4]], [r * 1.08, 2, OCHRE[(v + 1) % 4]], [r * 0.94, 2.7, OCHRE[v % 4]], [r * 0.6, 2.9, OCHRE[v % 4]]].map(([a, b, d, e]) => (d ? [a, b, d, e ?? SKIN.PLASTER] : [a, b])), { sides: 14, smooth: true });
  thatchCone(K, c, r * 1.5, 2.62, 4.1, { n: 4, sides: 13, seed: v + 9 });
}

export function granary(v = 0) {
  const [K, G, W] = trio(v * 7 + 431);
  granaryAt(K, [0, 0, 0], 1.2, v);
  return built(K, G, W);
}

/* ------------------------------------------------ Heartwatch: slate, granite, crimson ------------------------------------------------ */

const SLATE = [0x3d4450, 0x464e5c, 0x353b46, 0x525a68];
const GRANITE = [0x9c9aa0, 0xaaa8ac, 0x8c8a92, 0xb6b2b0];

export function heartHouse(v = 0) {
  const base = { seed: 61 + v * 9, frame: 0x3c2a22, stones: [0x7c7a80, 0x8a888e, 0x6e6c74, 0x96949a], wall: { kind: 'stone', tones: GRANITE }, leaf: 0x7a2a28, lamps: 'iron', glass: 0xffb85a, shutters: 0x8a2e2c };
  const gable = { kind: 'plaster', color: 0xe8dcc8 };
  const roof = (o) => ({ kind: 'gable', tones: SLATE, tile: { stuff: SKIN.STONE, row: 0.46, wide: 0.46 }, over: 0.4, gable, finials: true, ...o });
  if (v % 3 === 0) return house({ ...base, w: 6.4, d: 5.6, h: 2.8, lights: [-2.05, 2.05], side: 2, stack: [2.4, 0.2, 7.5, 0.9], roof: roof({ rise: 4.1 }) });
  if (v % 3 === 1) return house({ ...base, w: 5.6, d: 7, h: 3, lights: [-1.8, 1.8], side: 2, stack: [-2.2, -1.6, 8, 0.9], roof: roof({ along: 'z', rise: 4.5 }), extra: crimsonDrop });
  return house({ ...base, w: 8.4, d: 5.6, h: 2.9, lights: [-2.9, 2.9], side: 1, porch: 1.3, stack: [-3.1, -0.4, 7.8, 0.9], roof: roof({ rise: 4.2 }) });
}

/** The Heartkeepers' cloth down a gable. */
function crimsonDrop({ K, W, walls, x, top }) {
  const f = walls.front;
  K.of(SKIN.CLOTH);
  K.face([f.at(x - 0.42, top + 2.5, 0.12), f.at(x - 0.42, top + 0.4, 0.16), f.at(x, top, 0.16), f.at(x + 0.42, top + 0.4, 0.16), f.at(x + 0.42, top + 2.5, 0.12)], f.n, 0xa32626);
  K.face([f.at(x, top + 1.9, 0.18), f.at(x - 0.22, top + 1.5, 0.18), f.at(x, top + 0.9, 0.18), f.at(x + 0.22, top + 1.5, 0.18)], f.n, 0xf0c04a);
  K.of();
  void W;
}

/* ------------------------------------------------ Maplehearth: logs and steep shingles ------------------------------------------------ */

const AMBER = [0xa4542a, 0xb4622e, 0x944822, 0xc2743a];

export function mapleHouse(v = 0) {
  const base = { seed: 83 + v * 7, frame: 0x4e2e1a, stones: [0x86807a, 0x948e86, 0x76706a, 0xa09a90], wall: { kind: 'logs', color: [0x9a6638, 0x8a5a30, 0xa87244][v % 3] }, leaf: 0x3e5a3a, lamps: 'iron', glass: 0xffc060, flowers: v % 2 === 1, shutters: [0x3e6a48, 0xa83e24, 0x3a5a78][v % 3] };
  const gable = { kind: 'boards', color: 0xb07a44 };
  const roof = (o) => ({ kind: 'gable', tones: AMBER, over: 0.8, gable, finials: true, hang: 0.9, tile: { stuff: SKIN.WOOD, row: 0.5, wide: 0.44, ragged: 0.1 }, ...o });
  if (v % 3 === 0) return house({ ...base, w: 6.4, d: 5.8, h: 2.7, lights: [-2.05, 2.05], side: 1, stack: [2.3, -0.8, 7.9, 1], roof: roof({ rise: 4.3 }) });
  if (v % 3 === 1) return house({ ...base, w: 6.2, d: 7, h: 2.8, lights: [-2, 2], side: 2, porch: 1.9, stack: [-2.3, -1.8, 8.4, 1], roof: roof({ along: 'z', rise: 4.7 }) });
  return house({ ...base, w: 9, d: 6, h: 2.8, lights: [-3.1, 3.1], side: 2, stack: [3.2, -0.6, 8.2, 1], roof: roof({ rise: 4.4 }) });
}

/* ------------------------------------------------ Jadestep: cane on stilts under green ------------------------------------------------ */

const JADE = [0x2c7a5a, 0x348a66, 0x24694c, 0x46a07c];
const CANES = [0xc8b060, 0xb8a050, 0xd6c078, 0xa4a04a];

export function jadeHouse(v = 0) {
  const base = { seed: 107 + v * 11, frame: 0x54401f, wall: { kind: 'cane', tones: CANES }, leaf: 0x2e6a52, glass: 0xffdc9a, sash: [2, 1], win: [1.2, 1], lamps: 'paper', lampColor: v % 2 ? 0x9affc0 : 0xffb04a };
  const roof = (o) => ({ kind: 'swept', tones: JADE, over: 1.1, curl: 0.8, trim: 0x3e3016, ...o });
  if (v % 3 === 0) return house({ ...base, base: 'stilts', lift: 1.3, w: 6, d: 5, h: 2.7, porch: 1.5, lights: [-1.95, 1.95], roof: roof({ rise: 2.8 }) });
  if (v % 3 === 1) return house({ ...base, base: 'stone', lift: 0.6, stones: [0x7e9a86, 0x8eaa94, 0x6e8a78, 0x9ab4a0], w: 7.4, d: 6, h: 2.7, lights: [-2.4, 2.4], side: 2, roof: roof({ rise: 2.2 }), upper: { inset: 1.1, h: 1.9, lights: [0], roof: roof({ rise: 2.3 }) } });
  return house({ ...base, base: 'stilts', lift: 1.3, w: 5, d: 5, h: 2.7, porch: 1.4, lights: [-1.65, 1.65], win: [0.9, 1], roof: roof({ rise: 3.5, ridge: 0, finial: 1 }) });
}

/* ------------------------------------------------ Opaline Baths: white walls and domes ------------------------------------------------ */

const SEA_TILE = [0x3aa6b4, 0x4ab8c2, 0x2f95a6, 0x66ccd0];

/** A white house under a tiled dome, its door in an arch. */
export function domeHouse(v = 0) {
  const [K, G, W] = trio(v * 13 + 151);
  const w = [5.6, 7.2, 6][v % 3];
  const d = [5.6, 5.4, 6][v % 3];
  const h = [3.4, 3.1, 3.3][v % 3];
  const white = [0xf4efe6, 0xf2e6d8, 0xeef0ea][v % 3];
  const o = { K, G, W, w, d, h, white };
  whiteBlock(o, v);
  const tiles = v % 3 === 1 ? [0xe2b24e, 0xd49e3c, 0xf0c668, 0xe6b858] : SEA_TILE;
  if (v % 3 === 1) for (const s of [-1, 1]) domeOn(K, [s * w * 0.25, 0, 0], 1.5, h, 1.9, tiles, s + 2);
  else domeOn(K, [0, 0, 0], Math.min(w, d) * 0.4, h, v % 3 ? 3.2 : 2.6, tiles, 1, v % 3 ? ONION : undefined);
  return built(K, G, W);
}

function domeOn(K, c, r, y, h, tones, seed, line) {
  K.turn(c, 'y', [[r * 1.1, y - 0.05], [r * 1.1, y + 0.2, 0xe8dcc8, SKIN.PLASTER], [r * 1.0, y + 0.26, BRASS_C, SKIN.BRASS], [r * 1.0, y + 0.6, 0xf2ece0, SKIN.PLASTER], [r * 1.06, y + 0.66, BRASS_C, SKIN.BRASS], [r * 1.06, y + 0.76, BRASS_C, SKIN.BRASS]], { sides: 24, smooth: true });
  dome(K, c, r, y + 0.76, h, { tones, ribs: 8, stuff: SKIN.CLAY, seed, line });
}

function whiteBlock({ K, G, W, w, d, h, white }, v) {
  const t = { front: new Wall([-w / 2, 0, d / 2], [1, 0, 0], w), back: new Wall([w / 2, 0, -d / 2], [-1, 0, 0], w), right: new Wall([w / 2, 0, d / 2], [0, 0, -1], d), left: new Wall([-w / 2, 0, -d / 2], [0, 0, 1], d) };
  loft(K, [rect(w + 0.4, d + 0.4, 0, 0.1), rect(w + 0.3, d + 0.3, 0.3, 0.1)], 0xcabfa8);
  t.front.hole(w / 2 - 0.65, 0.3, w / 2 + 0.65, 2.5);
  for (const q of [0, 1]) t.front.hole(w / 2 + (q ? 1 : -1) * w * 0.33 - 0.45, 1.2, w / 2 + (q ? 1 : -1) * w * 0.33 + 0.45, 2.3);
  for (const s of ['left', 'right']) t[s].hole(d / 2 - 0.5, 1.2, d / 2 + 0.5, 2.3);
  for (const wall of Object.values(t)) {
    K.next();
    K.of(SKIN.PLASTER);
    const ys = [0.3, 1.2, 2.3, 2.5, h];
    for (let k = 1; k < ys.length; k++) for (const [a, b, y0, y1] of wall.course(ys[k - 1], ys[k])) K.face([wall.at(a, y0), wall.at(b, y0), wall.at(b, y1), wall.at(a, y1)], wall.n, white);
    // A band of sea-coloured tiles under the parapet.
    K.of(SKIN.CLAY);
    const n = Math.round(wall.len / 0.4);
    for (let k = 0; k < n; k++) {
      const [a, b] = [(k / n) * wall.len, ((k + 1) / n) * wall.len];
      K.face([wall.at(a + 0.02, h - 0.62, 0.03), wall.at(b - 0.02, h - 0.62, 0.03), wall.at(b - 0.02, h - 0.28, 0.03), wall.at(a + 0.02, h - 0.28, 0.03)], wall.n, [SEA_TILE[k % 4], 0xf2c14e, SEA_TILE[(k + 2) % 4]][k % 3]);
    }
  }
  K.of();
  loft(K, [rect(w + 0.3, d + 0.3, h - 0.12), rect(w + 0.34, d + 0.34, h + 0.06), rect(w - 0.2, d - 0.2, h + 0.06)], shade(white, 0.96), { stuff: SKIN.PLASTER });
  const f = t.front;
  door(K, f, w / 2 - 0.65, 0.3, 1.3, 2.2, { wood: 0x2f7c8a, frame: 0xd8c8a8, pair: true, trim: 0.2, seed: v });
  // The arch over the door, and lights to either side.
  for (let k = 0; k < 9; k++) {
    const [a, b] = [(k / 9) * Math.PI, ((k + 1) / 9) * Math.PI];
    const P = (g, r, e) => f.at(w / 2 - Math.cos(g) * r, 2.66 + Math.sin(g) * r * 0.55, e);
    K.next();
    K.hexa([P(a, 0.9, 0), P(b, 0.9, 0), P(b, 0.9, 0.14), P(a, 0.9, 0.14), P(a, 1.14, 0), P(b, 1.14, 0), P(b, 1.14, 0.14), P(a, 1.14, 0.14)], k % 2 ? SEA_TILE[1] : 0xf2e8d8, { stuff: SKIN.CLAY });
  }
  for (const q of [0, 1]) windowSet(K, W, f, w / 2 + (q ? 1 : -1) * w * 0.33 - 0.45, 1.2, 0.9, 1.1, { frame: 0xc8b48c, glass: 0xffe0a0, cross: [2, 2], seed: q });
  for (const s of ['left', 'right']) windowSet(K, W, t[s], d / 2 - 0.5, 1.2, 1, 1.1, { frame: 0xc8b48c, glass: 0xffe0a0, cross: [2, 2] });
  for (const s of [-1, 1]) wallLamp(K, G, f, w / 2 + s * 1.2, 2.35, { glass: 0xffe6a8 });
}

/* ------------------------------------------------ Capstead: caps to live in ------------------------------------------------ */

const CAPS = [[0x7a3ab0, 0x9a5ace, 0xe0c8ff], [0x1f8a8a, 0x3ab4ae, 0xc8fff4], [0xb83a78, 0xd8609a, 0xffd8ec], [0x3a4ab8, 0x5a70d8, 0xd0dcff]];

/** A stalk hollowed for a room under a broad cap, round windows lit in both. */
export function capHouse(v = 0) {
  const [K, G, W] = trio(v * 19 + 211);
  const [deep, lit, dot] = CAPS[v % 4];
  const r = [1.9, 2.3, 1.7][v % 3];
  const h = [3.1, 2.9, 4.2][v % 3];
  const c = [0, 0, 0];
  const stalk = 0xe8dcc8;
  const prof = [[1.28, 0], [1.1, 0.1], [0.98, 0.3], [0.9, 0.6], [0.92, 0.85], [1.04, 1]];
  K.turn(c, 'y', prof.map(([q, y], i) => [q * r, y * h, i ? (j) => shade(stalk, 0.94 + ((j + i) % 3) * 0.04) : 0, SKIN.PLASTER]), { sides: 18, smooth: true });
  const R = r * [1.95, 1.8, 2.15][v % 3];
  const ch = R * [0.78, 0.62, 0.95][v % 3];
  // Gills, glowing a little, then the cap.
  for (let k = 0; k < 30; k++) {
    const a = (k / 30) * TAU;
    const P = (q, y) => [Math.cos(a) * q, y, Math.sin(a) * q];
    G.face([P(r * 0.95, h - 0.04), P(R * 0.93, h - 0.02), P(R * 0.9, h + 0.14), P(r * 0.95, h + 0.3)], [-Math.sin(a), 0, Math.cos(a)], shade(lit, 0.5));
    G.face([P(r * 0.95, h - 0.04), P(R * 0.93, h - 0.02), P(R * 0.9, h + 0.14), P(r * 0.95, h + 0.3)], [Math.sin(a), 0, -Math.cos(a)], shade(lit, 0.5));
  }
  const cap = [[0.9, 0.06], [1, -0.02], [1.03, 0.08], [0.97, 0.28], [0.82, 0.55], [0.58, 0.8], [0.3, 0.95], [0, 1]];
  K.turn(c, 'y', [[r * 0.9, h + 0.24], ...cap.map(([q, y], i) => [q * R, h + y * ch, (j) => mix(deep, lit, 0.15 + i * 0.1 + ((j * 7 + i) % 3) * 0.05), SKIN.LEATHER])], { sides: 22, smooth: true });
  const top = (a, t) => {
    const k = Math.min(cap.length - 2, 2 + Math.floor(t * 5));
    const f = 2 + t * 5 - k;
    const q = cap[k][0] + (cap[k + 1][0] - cap[k][0]) * f;
    const y = cap[k][1] + (cap[k + 1][1] - cap[k][1]) * f;
    return [Math.cos(a) * q * R, h + y * ch, Math.sin(a) * q * R];
  };
  for (let k = 0; k < 16; k++) {
    const a = k * 2.4 + v;
    const t = 0.12 + hash3(k, v, 3, 1210) * 0.66;
    const p = top(a, t);
    const n = unit([Math.cos(a) * (1.1 - t), 0.35 + t, Math.sin(a) * (1.1 - t)]);
    const s = 0.16 + hash3(k, v, 4, 1210) * 0.26;
    K.turn(go(p, n, -0.03), n, [[s, 0], [s * 0.92, 0.07, dot], [s * 0.5, 0.12, dot], [0, 0.14, dot]], { sides: 9, stuff: SKIN.LEATHER });
  }
  // A round-headed door, windows in the stalk, a dormer eye in the cap.
  const f = flat(c, r * 1.13, Math.PI / 2, 1.5);
  const g = new Wall(f.at(0.28, 0, 0.06), f.u, 0.94);
  // A porch of the stalk's own flesh round the door.
  for (const s of [-1, 1]) K.line([[s * 0.72, 0, r * 1.1], [s * 0.72, 1.3, r * 1.0], [s * 0.5, 2.1, r * 0.92], [0, 2.52, r * 0.88]], 0.26, 0xe8dcc8, { sides: 7, stuff: SKIN.PLASTER });
  door(K, g, 0, 0.16, 0.94, 1.75, { wood: shade(deep, 0.9), frame: 0x5a3c28, trim: 0.13, seed: v });
  K.turn(g.at(0.47, 1.98, -0.02), g.n, [[0.62, -0.1], [0.62, 0.08, 0x5a3c28, SKIN.WOOD], [0.47, 0.1, 0x6e4c34, SKIN.WOOD], [0.45, -0.02, 0x6e4c34, SKIN.WOOD]], { sides: 14 });
  const eye = (p, n, s) => {
    K.turn(p, n, [[s + 0.1, -0.16], [s + 0.1, 0.06, 0x5a3c28, SKIN.WOOD], [s, 0.08, 0x6e4c34, SKIN.WOOD], [s, 0, 0x6e4c34, SKIN.WOOD]], { sides: 12 });
    W.next();
    W.disc(p, n, s, 0xffd070, { sides: 12 });
  };
  for (const s of [-1, 1]) {
    const a = Math.PI / 2 + s * 0.95;
    eye([Math.cos(a) * r * 0.96, h * 0.52, Math.sin(a) * r * 0.96], [Math.cos(a), 0, Math.sin(a)], 0.34);
  }
  const d = top(Math.PI / 2, 0.24);
  eye(go(d, [0, 0, 1], 0.1), [0, 0.15, 1], 0.36);
  K.line([[R * 0.45, h + ch * 0.6, -R * 0.2], [R * 0.5, h + ch * 1.02, -R * 0.24], [R * 0.47, h + ch * 1.3, -R * 0.22]], 0.15, 0x6a4a36, { sides: 7, stuff: SKIN.WOOD });
  for (let k = 0; k < 2; k++) K.chunk([-0.32 + k * 0.5, 0.03, r * 1.05 + 0.5 + k * 0.5], [0.66, 0.12, 0.46], 0x8a8698, { seed: k + v, n: 8, stuff: SKIN.STONE });
  return built(K, G, W);
}

/* ------------------------------------------------ Coilhaven and Shellrest: shingle and coral on stilts ------------------------------------------------ */

export function coralHouse(v = 0) {
  const roofs = [[0xe07a5a, 0xec8c68, 0xd06a4c, 0xf4a07c], [0x3a9aa0, 0x4aaeb0, 0x2e8a92, 0x6ac2c0], [0xe2b874, 0xd4a860, 0xeec88a, 0xc89a54]];
  const base = { seed: 131 + v * 9, base: 'stilts', lift: 1.2, frame: 0x6a5a48, wall: { kind: 'boards', color: [0xe8e0cc, 0xf0c8b0, 0xb8dcd6][v % 3] }, leaf: [0x2c7c88, 0xd05a48, 0xe0a03c][v % 3], lamps: 'iron', glass: 0xffd28a, shutters: [0xd85a4a, 0x2c7c88, 0xd88a3a][v % 3], rail: 0xb09a78 };
  const scales = { stuff: SKIN.CLAY, row: 0.38, wide: 0.44, ragged: 0.02 };
  if (v % 3 === 0) return house({ ...base, w: 6, d: 5.6, h: 3, porch: 1.7, lights: [-1.95, 1.95], roof: { kind: 'gable', along: 'z', tones: roofs[0], rise: 2.7, over: 0.6, tile: scales }, extra: shellCrest });
  if (v % 3 === 1) return house({ ...base, w: 5.2, d: 5.2, h: 2.8, porch: 1.5, lights: [-1.7, 1.7], win: [0.8, 1], roof: { kind: 'swept', tones: roofs[1], rise: 3.1, ridge: 0, over: 0.9, curl: 0.25, trim: 0x54463a, tip: 0xf4d8c0, finial: 1 } });
  return house({ ...base, w: 7.4, d: 5, h: 3, porch: 1.6, lights: [-2.5, 2.5], roof: { kind: 'gable', tones: roofs[2], rise: 2.6, over: 0.35, tile: { stuff: SKIN.STRAW, row: 0.5, wide: 0.3, ragged: 0.16 } }, extra: floats });
}

/** A great scallop on the gable of a house on the coast, a string of floats along its rail. */
function shellCrest({ K, x, z, top }) {
  const c = [0, top + 0.85, z + 0.12];
  const n = 9;
  for (let k = 0; k < n; k++) {
    const [a, b] = [0.15 + (k / n) * (Math.PI - 0.3), 0.15 + ((k + 1) / n) * (Math.PI - 0.3)];
    const m = (a + b) / 2;
    const P = (g, r, o) => [c[0] + Math.cos(g) * r, c[1] + Math.sin(g) * r, c[2] + o];
    K.next();
    K.of(SKIN.BONE);
    K.face([P(0, 0, 0.1), P(a, 0.72, 0.06), P(m, 0.8, 0.14), P(b, 0.72, 0.06)], [0, 0, 1], k % 2 ? 0xf8dcd0 : 0xf0b8a4);
    K.face([P(0, 0, -0.02), P(a, 0.72, -0.02), P(m, 0.8, -0.02), P(b, 0.72, -0.02)], [0, 0, -1], 0xd8a894);
  }
  K.of();
  floats({ K, x, z });
}

function floats({ K, x, z }) {
  for (let k = 0; k < 7; k++) K.orb([-x + 0.3 + k * 0.28, 2.1 - Math.sin((k / 6) * Math.PI) * 0.16, z + 1.66], 0.1, [0xe06a4a, 0xf0e0c0, 0x3a9aa0][k % 3], { rows: 3, sides: 6, stuff: SKIN.WOOD });
}

/* ------------------------------------------------ Torwick: crofts under turf ------------------------------------------------ */

const TURF = [0x5f7a3a, 0x6e8a44, 0x53703a, 0x7c8a48];

export function croftHouse(v = 0) {
  const long = [7.4, 6, 9.4][v % 3];
  return house({ seed: 167 + v * 5, w: long, d: 5.2, h: 2.2, lift: 0.18, frame: 0x54402c, stones: [0x6e6a68, 0x7c7874, 0x605c5c, 0x8a8680], wall: { kind: 'stone', tones: [0x7a7672, 0x8a867e, 0x6a6664, 0x98938a] }, leaf: [0x2f4a6a, 0x7a2e3a, 0x3a5a3a][v % 3], lights: long > 7 ? [-long * 0.31, long * 0.31] : [1.9], dx: long > 7 ? 0 : -0.7, win: [0.75, 0.75], side: 0, stack: [long / 2 - 0.5, 0, 5.4, 0.85], lamps: 'iron', glass: 0xffb050, roof: { kind: 'gable', tones: TURF, rise: 2.6, over: 0.55, hang: 0.3, rafters: 0, ridgeTone: 0x4c6432, tile: { stuff: SKIN.LEAF, row: 0.62, wide: 0.7, thick: 0.16, ragged: 0.2 } }, extra: turfTies });
}

/** Ropes weighted with stones, holding the turf down against the wind. */
function turfTies({ K, x, z, top }) {
  const n = Math.round((x * 2) / 1.5);
  for (let k = 0; k <= n; k++) {
    const px = -x + 0.1 + ((x * 2 - 0.2) * k) / n;
    for (const s of [-1, 1]) {
      K.line([[px, top + 2.92, 0], [px, top + 1.36, s * z * 0.56], [px, top - 0.1, s * (z + 0.72)], [px, top - 0.6, s * (z + 0.76)]], 0.03, ROPE_C, { sides: 4, stuff: SKIN.ROPE });
      K.chunk([px, top - 0.72, s * (z + 0.76)], [0.28, 0.24, 0.26], 0x8a867e, { seed: k + s, n: 7, stuff: SKIN.STONE });
    }
  }
}

/* ------------------------------------------------ Lumenreach: houses grown with prisms ------------------------------------------------ */

const PRISM = [[0xb8a0f0, 0xe0d0ff], [0x8ad0f0, 0xd8f4ff], [0xf0a8d8, 0xffe0f4]];

/** A pale house of eight sides, its roof a cluster of great prisms lit from within. */
export function prismHouse(v = 0) {
  const [K, G, W] = trio(v * 23 + 251);
  const r = [2.9, 3.3, 2.6][v % 3];
  const h = [3.2, 2.9, 4.4][v % 3];
  const [deep, pale] = PRISM[v % 3];
  const n = 8;
  const stone = 0xd8d0e6;
  const R = r / Math.cos(Math.PI / n);
  loft(K, [ngon(n, R + 0.4, 0, { spin: TAU / 16 }), ngon(n, R + 0.34, 0.26, { spin: TAU / 16 })], 0x9a90b4);
  const wide = 2 * r * Math.tan(Math.PI / n);
  for (let k = 0; k < n; k++) {
    const f = flat([0, 0, 0], r, Math.PI / 2 + (k / n) * TAU, wide);
    const isDoor = k === 0;
    const lit = k % 2 === 1;
    if (isDoor) f.hole(wide / 2 - 0.55, 0.26, wide / 2 + 0.55, 2.36);
    else if (lit) f.hole(wide / 2 - 0.3, 0.9, wide / 2 + 0.3, h - 0.6);
    K.next();
    K.of(SKIN.MARBLE);
    const ys = [0.26, 0.9, 2.36, h - 0.6, h].sort((a, b) => a - b);
    for (let j = 1; j < ys.length; j++) if (ys[j] - ys[j - 1] > 0.02) for (const [a, b, y0, y1] of f.course(ys[j - 1], ys[j])) K.face([f.at(a, y0), f.at(b, y0), f.at(b, y1), f.at(a, y1)], f.n, shade(stone, 0.96 + (k % 2) * 0.04));
    K.of();
    if (isDoor) door(K, f, wide / 2 - 0.55, 0.26, 1.1, 2.1, { wood: shade(deep, 0.62), frame: 0xf0e8fa, trim: 0.16, seed: v, knob: 0xe8e0ff });
    else if (lit) {
      W.face([f.at(wide / 2 - 0.3, 0.9, -0.06), f.at(wide / 2 + 0.3, 0.9, -0.06), f.at(wide / 2 + 0.3, h - 0.9, -0.06), f.at(wide / 2, h - 0.6, -0.06), f.at(wide / 2 - 0.3, h - 0.9, -0.06)], f.n, pale);
      for (const s of [-1, 1]) timber(K, f, [wide / 2 + s * 0.36, 0.8], [wide / 2 + s * 0.36, h - 0.55], 0.12, 0.08, 0xf0e8fa);
    }
    const e = f.at(0, 0);
    K.bar([e[0], 0.2, e[2]], [e[0], h + 0.1, e[2]], 0.24, 0.24, 0xf0e8fa, { up: unit([e[0], 0, e[2]]), stuff: SKIN.MARBLE });
  }
  loft(K, [ngon(n, R + 0.18, h - 0.04, { spin: TAU / 16 }), ngon(n, R + 0.3, h + 0.16, { spin: TAU / 16 }), ngon(n, R * 0.9, h + 0.3, { spin: TAU / 16 })], 0xf0e8fa, { stuff: SKIN.MARBLE });
  // The roof: one great prism and its ring of lesser ones, leaning out.
  const top = [3.9, 3.1, 4.6][v % 3];
  crystal(G, [0, h + 0.1, 0], [0.05, 1, 0.03], r * 0.42, top, [shade(deep, 0.72), deep, pale]);
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * TAU + 0.3;
    const q = 0.6 + hash3(k, v, 1, 1211) * 0.5;
    crystal(k % 3 ? K.of(SKIN.ICE) : G, [Math.cos(a) * r * 0.56, h + 0.1, Math.sin(a) * r * 0.56], unit([Math.cos(a) * 0.55, 1, Math.sin(a) * 0.55]), r * 0.2 * (0.8 + q * 0.4), top * 0.5 * q + 0.5, [shade(deep, 0.8), mix(deep, pale, 0.4), pale]);
  }
  K.of();
  return built(K, G, W);
}

/* ------------------------------------------------ Ribhaven: hides on great ribs ------------------------------------------------ */

const HIDES = [0xb08a5c, 0x9c7648, 0xc49e70, 0x8a6440];

/** A long tent of stitched hides over paired ribs, the ends of the ribs standing past the ridge. */
export function ribTent(v = 0) {
  const [K, G, W] = trio(v * 31 + 307);
  const len = [6.4, 8, 5][v % 3];
  const half = [2.5, 2.8, 2.2][v % 3];
  const h = [3.5, 3.9, 3.1][v % 3];
  const n = Math.round(len / 1.5);
  const arc = (t, z, o = 0) => {
    const a = t * Math.PI;
    return [Math.cos(a) * (half + o), Math.sin(a) ** 0.8 * (h + o), z];
  };
  const at = (k) => -len / 2 + (len * k) / n;
  for (let k = 0; k <= n; k++) {
    for (const s of [0, 1]) {
      const pts = [0, 0.12, 0.25, 0.36, 0.46, 0.52].map((t) => arc(s ? 1 - t : t, at(k) + (s ? 0.05 : -0.05), 0.08));
      pts.push([(s ? 1 : -1) * 0.5, h + 0.75, at(k) + (s ? 0.05 : -0.05)]);
      K.line(pts, (t) => 0.15 * (1 - t * 0.72) + 0.02, 0xe6dcc2, { sides: 6, stuff: SKIN.BONE });
    }
    K.lash?.([0, h + 0.14, at(k)], [0, 0, 1], 0.2, 0.14, 3, ROPE_C);
  }
  // The hides between the ribs, sagging a little, patched.
  const m = 9;
  for (let k = 0; k < n; k++) for (let j = 0; j < m; j++) {
    const c = shade(HIDES[Math.floor(hash3(k, Math.floor(j / 2), v, 1212) * 4)], 0.92 + hash3(k, j, v, 1213) * 0.14);
    const P = (t, q) => { const z = at(k) + (len / n) * q; const sag = Math.sin(q * Math.PI) * 0.16; return arc(t, z, -sag); };
    for (let q = 0; q < 2; q++) {
      const pts = [P(j / m, q / 2), P((j + 1) / m, q / 2), P((j + 1) / m, (q + 1) / 2), P(j / m, (q + 1) / 2)];
      const a = ((j + 0.5) / m) * Math.PI;
      const o = [Math.cos(a), Math.sin(a), 0];
      K.of(SKIN.LEATHER);
      K.next();
      K.face(pts, o, c);
      K.face(pts.map((p) => go(p, o, -0.03)), o.map((x) => -x), shade(c, 0.55));
    }
  }
  // The back closed, the front drawn aside from a dark doorway with a lamp in it.
  for (const s of [-1, 1]) {
    const z = (s * len) / 2 - s * 0.12;
    const ring = Array.from({ length: 11 }, (_, k) => arc(k / 10, z, -0.06));
    for (let k = 0; k < 10; k++) {
      const mid = (ring[k][0] + ring[k + 1][0]) / 2;
      const c = shade(HIDES[(k + v) % 4], 0.86);
      if (s < 0) K.of(SKIN.LEATHER).face([ring[k], ring[k + 1], [mid, 0, z]], [0, 0, s], c);
      else {
        // From the arch in to the edge of the doorway, which narrows to its head.
        const E = ([px, py]) => { const y = Math.min(py, 2.2); return [Math.sign(px || (k < 5 ? 1 : -1)) * (0.74 - y * 0.16), y, z + 0.06]; };
        K.of(SKIN.LEATHER);
        K.next();
        K.face([ring[k], ring[k + 1], E(ring[k + 1]), E(ring[k])], [0, 0, 1], c);
      }
    }
  }
  W.face([[-0.7, 0.02, len / 2 - 0.3], [0.7, 0.02, len / 2 - 0.3], [0.55, 2.2, len / 2 - 0.3], [-0.55, 2.2, len / 2 - 0.3]], [0, 0, 1], 0x6a3c1a);
  K.of();
  K.in([0, 2.75, len / 2 + 0.12], 0, () => skull(K, { s: 0.56, horns: 0.9 }));
  for (const s of [-1, 1]) for (let k = 0; k <= n; k++) K.chunk([s * (half + 0.2), 0.08, at(k)], [0.34, 0.26, 0.3], 0xb8ac94, { seed: k + s + v, n: 7, stuff: SKIN.STONE });
  return built(K, G, W);
}

/* ------------------------------------------------ The wind people's felt rounds ------------------------------------------------ */

/** A low drum of felt under a shallow roof, banded with woven cloth, a smoke ring at the crown. */
export function yurt(v = 0) {
  const [K, G, W] = trio(v * 37 + 349);
  const r = [2.5, 3.1, 2.2][v % 3];
  const felt = [0xf0e6d2, 0xe6d8be, 0xeee0cc][v % 3];
  const dye = [[0xc2402e, 0xf0b83a], [0x2c6a9a, 0xf4e0b0], [0x8a3a8a, 0xf0b83a]][v % 3];
  const h = 1.75;
  K.turn([0, 0, 0], 'y', [[r, 0], [r * 1.01, 0.5, felt], [r, h, shade(felt, 1.02)], [r + 0.16, h + 0.02, shade(felt, 0.9)], [r + 0.14, h + 0.12, felt], [r * 0.55, h + 0.95, shade(felt, 1.03)], [r * 0.2, h + 1.24, felt], [r * 0.2, h + 1.38, 0x7a4e2c, SKIN.WOOD], [r * 0.12, h + 1.4, 0x2a1c12, SKIN.DARK], [0, h + 1.36, 0x2a1c12, SKIN.DARK]].map(([a, b, c, d]) => (c ? [a, b, c, d ?? SKIN.CLOTH] : [a, b])), { sides: 20, smooth: true });
  for (const [y, t] of [[0.44, 0.1], [h - 0.26, 0.22]]) K.turn([0, 0, 0], 'y', [[r * 1.02, y], [r * 1.025, y + t, dye[0], SKIN.CLOTH]], { sides: 20, smooth: true });
  for (let k = 0; k < 20; k++) {
    const a = ((k + 0.5) / 20) * TAU;
    const P = (g, y, o = 0.05) => [Math.cos(g) * (r * 1.02 + o), y, Math.sin(g) * (r * 1.02 + o)];
    K.of(SKIN.CLOTH).face([P(a - 0.09, h - 0.15), P(a, h - 0.25), P(a + 0.09, h - 0.15), P(a, h - 0.05)], [Math.cos(a), 0, Math.sin(a)], dye[1]);
    // Scallops hung from the eaves.
    K.face([[Math.cos(a - 0.15) * (r + 0.17), h + 0.06, Math.sin(a - 0.15) * (r + 0.17)], [Math.cos(a + 0.15) * (r + 0.17), h + 0.06, Math.sin(a + 0.15) * (r + 0.17)], [Math.cos(a) * (r + 0.19), h - 0.14, Math.sin(a) * (r + 0.19)]], [Math.cos(a), 0, Math.sin(a)], k % 2 ? dye[0] : dye[1]);
  }
  K.of();
  for (let k = 0; k < 10; k++) {
    const a = (k / 10) * TAU;
    K.line([[Math.cos(a) * r * 0.2, h + 1.27, Math.sin(a) * r * 0.2], [Math.cos(a) * r * 0.56, h + 0.98, Math.sin(a) * r * 0.56], [Math.cos(a) * (r + 0.16), h + 0.14, Math.sin(a) * (r + 0.16)]], 0.025, ROPE_C, { sides: 3, stuff: SKIN.ROPE, ends: false });
  }
  const f = flat([0, 0, 0], r, Math.PI / 2, 1.3);
  const g = new Wall(f.at(0.15, 0, 0.14), f.u, 1);
  door(K, g, 0, 0.06, 1, 1.68, { wood: dye[0], frame: 0xd89a3a, trim: 0.16, seed: v });
  K.in([r * 0.1, h + 1.36, 0], 0, () => pole(K, [0, 0, 0], [0, 1.6, 0], 0.045, 0x6a4a2a));
  K.in([r * 0.1, h + 2.5, 0], 0.5, () => pennant(K, { len: 1, h: 0.42, color: dye[0], trim: dye[1], seed: v, fork: true }));
  return built(K, G, W);
}

/** A plain ridge tent of canvas on crossed poles, for camps. */
export function campTent(v = 0) {
  const [K, G, W] = trio(v * 11 + 379);
  const canvas = [0xd8c8a0, 0xa8582e, 0x5a7a8a, 0x7a8a4a][v % 4];
  const [w, d, h] = [1.7, 2.9, 2.35];
  for (const s of [-1, 1]) {
    for (const q of [-1, 1]) pole(K, [q * (w + 0.1), 0, (s * d) / 2], [-q * 0.24, h + 0.34, (s * d) / 2], 0.05, 0x7a5632, { sides: 5 });
    K.of(SKIN.CLOTH);
    const n = 4;
    for (let k = 0; k < n; k++) for (let j = 0; j < 3; j++) {
      const P = (a, b) => [s * w * (1 - b / 3) , h * (b / 3) - Math.sin((a / n) * Math.PI) * 0.1 * Math.sin((b / 3) * Math.PI), -d / 2 - 0.12 + (d + 0.24) * (a / n)];
      const pts = [P(k, j), P(k + 1, j), P(k + 1, j + 1), P(k, j + 1)];
      K.next();
      K.face(pts, [s * h, w, 0], shade(canvas, 0.94 + ((k + j) % 2) * 0.07));
      K.face(pts, [-s * h, -w, 0], shade(canvas, 0.55));
    }
    K.of();
  }
  pole(K, [0, h + 0.02, -d / 2 - 0.3], [0, h + 0.02, d / 2 + 0.3], 0.055, 0x7a5632, { sides: 6 });
  // The back wall and one flap tied open.
  K.of(SKIN.CLOTH).face([[-w, 0, -d / 2], [w, 0, -d / 2], [0, h, -d / 2]], [0, 0, -1], shade(canvas, 0.86));
  K.face([[-w, 0, d / 2], [-0.7, 0, d / 2 + 0.3], [0, h, d / 2]], [0, 0, 1], shade(canvas, 0.9));
  K.face([[w, 0, d / 2], [0.9, 0, d / 2 + 0.3], [0, h, d / 2]], [0, 0, 1], shade(canvas, 0.9));
  K.box(-0.5, 0, -0.9, 0.5, 0.16, 0.8, 0x8a5a3a, { stuff: SKIN.CLOTH });
  K.box(-0.4, 0.14, -0.9, 0.4, 0.3, -0.5, 0xe8dcc0, { stuff: SKIN.CLOTH });
  for (const q of [-1, 1]) for (const s of [-1, 1]) K.line([[q * w * 0.4, h * 0.6, (s * d) / 2], [q * (w + 0.7), 0.04, s * (d / 2 + 0.6)]], 0.018, ROPE_C, { sides: 3, stuff: SKIN.ROPE });
  return built(K, G, W);
}

export { barrel, chimney, lash, paperLantern, rubble, spire, sweptHip };
