import { BRASS_C, ONION, ROPE_C, SKIN, TAU, UP, Wall, built, dome, door, drumWall, flat, go, hash3, house, loft, mix, ngon, paperLantern, pole, rect, shade, spire, sweptHip, thatchCone, timber, trio, unit, wallLamp, windowSet } from './gidraKit.js';
import { coneRoof, flag, roundBattlement, roundCorbels, roundWall } from './falenstineKit.js';
import { brazier, lantern, skull } from './furnish.js';

/**
 * What each town of Gidra is known by from afar: the Rose Pagoda, the Lion Hall, the Ninth Light over the landing, the Keep
 * of the Heartkeepers, the Jade Stair tower, the Opal Dome, the moor's old broch, the Long Lodge. Each stands on y 0 with its
 * door to +z. `HALL_SIZE` gives their feet, for the walls a hunter meets.
 */

const ROSE = [0xb4485e, 0xc25a6e, 0xa63c54, 0xcb6c7c];
const FRAME = 0x6a2a2c;

/** A tower of `tiers` square storeys, each under its own swept skirt and smaller than the last. */
function pagoda(o) {
  const { seed, tiers, w: w0, step, h, tones, trim, frame, wall, glass, lampColor, leaf, base, tip, curl, rail } = o;
  const [K, G, W] = trio(seed);
  // A stepped terrace of stone with a stair to the door.
  loft(K, [rect(w0 + 4.6, w0 + 4.6, 0), rect(w0 + 4.4, w0 + 4.4, 0.5)], base);
  loft(K, [rect(w0 + 2.6, w0 + 2.6, 0.5), rect(w0 + 2.4, w0 + 2.4, 1)], shade(base, 1.08));
  for (let k = 0; k < 4; k++) K.box(-1.5, 0, w0 / 2 + 1.3 + (3 - k) * 0.42, 1.5, 0.25 * (k + 1), w0 / 2 + 1.3 + (4 - k) * 0.42, shade(base, 1 + (k % 2) * 0.06), { stuff: SKIN.STONE });
  let y = 1;
  for (let t = 0; t < tiers; t++) {
    const w = w0 - step * t;
    const hh = h * (t ? 0.82 - t * 0.03 : 1);
    const last = t === tiers - 1;
    for (let q = 0; q < 4; q++) {
      const a = (q * TAU) / 4;
      const f = flat([0, 0, 0], w / 2, Math.PI / 2 + a, w);
      const g = new Wall(f.at(0, y, 0), f.u, w);
      const main = t === 0 && q === 0;
      if (main) g.hole(w / 2 - 0.9, 0, w / 2 + 0.9, 2.4);
      const wy = t ? 0.62 : 1;
      const ww = t ? w * 0.2 : 1;
      const spots = t ? [w / 2] : [w * 0.22, w * 0.78];
      for (const l of spots) g.hole(l - ww / 2, wy, l + ww / 2, wy + Math.min(1.2, hh - wy - 0.6));
      const ys = [0, ...g.holes.flatMap((b) => [b[1], b[3]]), hh].sort((a1, b1) => a1 - b1);
      K.of(SKIN.PLASTER);
      for (let k = 1; k < ys.length; k++) if (ys[k] - ys[k - 1] > 0.02) for (const [l0, l1, a0, a1] of g.course(ys[k - 1], ys[k])) K.face([g.at(l0, a0), g.at(l1, a0), g.at(l1, a1), g.at(l0, a1)], g.n, wall);
      K.of();
      for (const b of [0.1, hh - 0.14]) timber(K, g, [0, b], [w, b], 0.24, 0.07, frame);
      const n = Math.max(3, Math.round(w / 1.6));
      for (let k = 0; k <= n; k++) {
        const l = (k / n) * w;
        if (g.holes.some((b) => l > b[0] - 0.06 && l < b[2] + 0.06)) continue;
        timber(K, g, [l, 0.1], [l, hh - 0.1], k === 0 || k === n ? 0.34 : 0.16, k === 0 || k === n ? 0.1 : 0.06, frame);
      }
      if (main) door(K, g, w / 2 - 0.9, 0, 1.8, 2.4, { wood: leaf, frame, pair: true, trim: 0.2, seed });
      for (const l of spots) windowSet(K, W, g, l - ww / 2, wy, ww, Math.min(1.2, hh - wy - 0.6), { frame: shade(frame, 0.85), glass, cross: [2, 2], seed: t + q });
      // A rail round every storey but the first, standing on the skirt below.
      if (t && rail) {
        const r = w / 2 + 0.72;
        const e = flat([0, 0, 0], r, Math.PI / 2 + a, r * 2);
        for (const b of [0.35, 0.72]) K.bar(e.at(0, y + b), e.at(r * 2, y + b), 0.07, 0.08, rail, { up: UP, stuff: SKIN.WOOD });
        for (let k = 0; k <= 6; k++) { const p = e.at((k / 6) * r * 2, y); K.box(p[0] - 0.05, y - 0.2, p[2] - 0.05, p[0] + 0.05, y + 0.84, p[2] + 0.05, rail); }
      }
    }
    const over = 1.7 - t * 0.08;
    const next = w - step;
    const ey = y + hh - 0.1;
    const rise = last ? w * 0.62 : 1.3;
    sweptHip(K, { w: w + over * 2, d: w + over * 2, ey, ry: ey + rise, ridge: last ? 0 : next, inner: [w, w], curl, tones, trim, tip, seed: seed + t, finial: last ? 2.8 : 0, row: 0.46, wide: 0.5 });
    if (!last) {
      // The skirt's top is flat where the storey above stands: two more faces close it front to back.
      for (const s of [-1, 1]) K.face([[-next / 2, ey + rise, 0], [next / 2, ey + rise, 0], [next / 2, ey + rise - 0.02, s * 0.3], [-next / 2, ey + rise - 0.02, s * 0.3]], UP, trim);
    }
    // Lanterns under the corners.
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) paperLantern(K, G, [sx * (w / 2 + over * 0.72), ey + curl * 0.42, sz * (w / 2 + over * 0.72)], t ? 0.8 : 1.1, lampColor);
    y = ey + (last ? rise : rise * 0.62);
  }
  return built(K, G, W);
}

/** Five storeys over Petalmere under rose tiles. */
export const rosePagoda = () => pagoda({ seed: 701, tiers: 5, w: 8.4, step: 1.25, h: 3.5, tones: ROSE, trim: 0x54242a, frame: FRAME, wall: 0xf6eadf, glass: 0xffd894, lampColor: 0xff8a6a, leaf: 0x9a3036, base: 0xb4b0a8, tip: BRASS_C, curl: 0.7, rail: 0xa63c40 });

/** The tower at the head of the Jade Stair. */
export const jadeTower = () => pagoda({ seed: 719, tiers: 3, w: 7.2, step: 1.5, h: 3.3, tones: [0x2c7a5a, 0x348a66, 0x24694c, 0x46a07c], trim: 0x3e3016, frame: 0x54401f, wall: 0xe6e0c4, glass: 0xffdc9a, lampColor: 0x9affc0, leaf: 0x2e6a52, base: 0x86a08e, tip: 0xd8c060, curl: 1, rail: 0x6a5228 });

/** Two red posts and two beams over the road into Rosamere, a bell hung between them. */
export function petalGate() {
  const [K, G, W] = trio(733);
  const red = 0xb8343a;
  for (const s of [-1, 1]) {
    K.turn([s * 3.4, 0, 0], [-s * 0.05, 1, 0], [[0.5, 0], [0.5, 0.4, 0x3a3438, SKIN.STONE], [0.34, 0.5, red, SKIN.WOOD], [0.28, 6.2, red, SKIN.WOOD]], { sides: 10 });
    paperLantern(K, G, [s * 4.3, 5.1, 0], 1.3, 0xff9ab0);
  }
  K.bar([-3.9, 4.9, 0], [3.9, 4.9, 0], 0.3, 0.46, shade(red, 0.94), { up: UP, stuff: SKIN.WOOD });
  // The upper beam rises to its ends, capped with tile.
  for (const [y, w, t, c] of [[6.05, 0.44, 0.34, red], [6.38, 0.7, 0.2, 0x3a3038]]) K.line([-1, -0.72, -0.4, 0, 0.4, 0.72, 1].map((u) => [u * 5.1, y + Math.abs(u) ** 2.6 * 0.55, 0]), w * 0.5, c, { sides: 4, stuff: SKIN.WOOD });
  void 0;
  K.box(-0.42, 5.14, -0.1, 0.42, 5.9, 0.1, 0x2c4a6a);
  for (const s of [-1, 1]) K.in([0, 5.52, s * 0.11], s > 0 ? 0 : Math.PI, () => { for (let k = 0; k < 5; k++) { const a = (k / 5) * TAU + Math.PI / 2; G.face([[0, 0, 0.01], [Math.cos(a - 0.5) * 0.18, Math.sin(a - 0.5) * 0.18, 0.01], [Math.cos(a) * 0.28, Math.sin(a) * 0.28, 0.01], [Math.cos(a + 0.5) * 0.18, Math.sin(a + 0.5) * 0.18, 0.01]], [0, 0, 1], 0xffc0d4); } });
  return built(K, G, W);
}

/** The light over Hydra's Landing: a tapering white tower banded blue, a gallery and a lamp in glass. */
export function ninthLight() {
  const [K, G, W] = trio(751);
  const c = [0, 0, 0];
  K.turn(c, 'y', [[3.9, 0], [3.8, 0.9, 0x8c8a86, SKIN.STONE], [3.3, 1, 0xa4a098, SKIN.STONE]], { sides: 18 });
  const rows = [[3, 1], [2.72, 3.6], [2.46, 6.2], [2.22, 8.8], [2.02, 11.4], [1.9, 13]];
  rows.slice(1).forEach(([r, y], i) => drumWall(K, c, rows[i][0], rows[i][1], y, i % 2 ? 0x2f6a8a : 0xf2ece0, { r1: r, sides: 18, seed: i }));
  for (const [a, y] of [[1.57, 5], [3.4, 7.4], [0.2, 9.8], [1.57, 11.6]]) {
    const r = 3 - (y - 1) * 0.094;
    const f = flat(c, r, a, 0.8);
    windowSet(K, W, new Wall(f.at(0, 0, 0.02), f.u, 0.8), 0.15, y, 0.5, 0.8, { frame: 0x3a4a5a, glass: 0xffcf7a, cross: [1, 1] });
  }
  const f = flat(c, 3.02, Math.PI / 2, 1.8);
  door(K, new Wall(f.at(0.35, 0, 0.14), f.u, 1.1), 0, 1, 1.1, 2.1, { wood: 0x2f6a8a, frame: 0xd8d0c0, trim: 0.18 });
  for (let k = 0; k < 4; k++) K.box(-1, 0, 3.7 + (3 - k) * 0.34, 1, 0.25 * (k + 1), 3.7 + (4 - k) * 0.34, 0xa4a098, { stuff: SKIN.STONE });
  // The gallery.
  roundCorbels(K, c, 1.9, 13, { m: 14, color: 0xd8d0c0 });
  K.turn(c, 'y', [[1.8, 12.9], [2.9, 13.05, 0xd8d0c0, SKIN.STONE], [2.9, 13.25, 0xe4dccc, SKIN.STONE], [1.2, 13.27, 0xb8b0a0, SKIN.STONE]], { sides: 18 });
  for (let k = 0; k < 16; k++) { const a = (k / 16) * TAU; K.line([[Math.cos(a) * 2.75, 13.2, Math.sin(a) * 2.75], [Math.cos(a) * 2.75, 14.2, Math.sin(a) * 2.75]], 0.035, 0x2c3440, { sides: 4, stuff: SKIN.IRON, ends: false }); }
  for (const y of [13.7, 14.2]) K.line(Array.from({ length: 17 }, (_, k) => [Math.cos((k / 16) * TAU) * 2.75, y, Math.sin((k / 16) * TAU) * 2.75]), 0.04, 0x2c3440, { sides: 4, stuff: SKIN.IRON, ends: false });
  // The lamp.
  W.turn(c, 'y', [[1.28, 13.4], [1.28, 15.4, 0xffe6a0]], { sides: 10 });
  G.turn(c, 'y', [[0.1, 13.6], [0.5, 14, 0xfff4cc], [0.55, 14.6, 0xffffff], [0.1, 15.1, 0xfff4cc]], { sides: 8, smooth: true });
  for (let k = 0; k < 10; k++) { const a = (k / 10) * TAU; K.line([[Math.cos(a) * 1.32, 13.3, Math.sin(a) * 1.32], [Math.cos(a) * 1.32, 15.5, Math.sin(a) * 1.32]], 0.05, 0x2c3440, { sides: 4, stuff: SKIN.IRON, ends: false }); }
  dome(K, c, 1.6, 15.4, 1.3, { tones: [0xa84a34, 0xb85a42], ribs: 10, rib: 0x2c3440, stuff: SKIN.CLAY, tip: 1.2 });
  return built(K, G, W);
}

/** The Lion Hall of Asharra: a great painted drum under three thatches, a horned gate with a gold sun, two drum towers. */
export function lionHall() {
  const [K, G, W] = trio(769);
  const clay = 0xd08a4a;
  const c = [0, 0, 0];
  const q = Math.PI / 2;
  K.turn(c, 'y', [[7.5, 0], [7.4, 0.5, 0xa06a3c, SKIN.STONE], [6.3, 0.55, 0xb47a48, SKIN.STONE]], { sides: 28 });
  const R = drumWall(K, c, 6.2, 0.5, 5.2, clay, { r1: 5.9, sides: 28, foot: shade(clay, 0.8), band: [[0x8a2f22, 0xf0e2c0, 0x2c5a6a, 0xf0e2c0], 3.1, 1, 44] });
  for (const y of [3.02, 4.2]) K.turn(c, 'y', [[R((y - 0.5) / 4.7) + 0.02, y - 0.08], [R((y - 0.5) / 4.7) + 0.02, y + 0.06, 0x8a2f22, SKIN.BARE]], { sides: 28, smooth: true });
  for (let k = 0; k < 20; k++) { const b = (k / 20) * TAU; pole(K, [Math.cos(b) * 5.5, 5.7, Math.sin(b) * 5.5], [Math.cos(b) * 7.9, 4.9, Math.sin(b) * 7.9], 0.1, 0x7a5630, { sides: 5 }); }
  thatchCone(K, c, 8, 4.95, 9.6, { n: 6, sides: 28, seed: 3, sag: 0.05 });
  drumWall(K, c, 2.9, 7.4, 9.5, clay, { r1: 2.8, sides: 18, band: [[0x8a2f22, 0xf0e2c0], 8.5, 0.55, 24] });
  thatchCone(K, c, 4, 9.2, 12.2, { n: 4, sides: 20, seed: 5 });
  spire(K, [0, 12.6, 0], 2, BRASS_C);
  // The gate: two horns of ivory over a deep porch, and the sun above it.
  const f = flat(c, 6.1, q, 4);
  for (const s of [-1, 1]) {
    K.bar([s * 1.75, 0.4, 6.3], [s * 1.55, 4.3, 6.6], 0.8, 0.9, shade(clay, 0.74), { up: [0, 0, 1], stuff: SKIN.PLASTER });
    K.line([[s * 2, 3.9, 6.9], [s * 2.9, 5.1, 7.5], [s * 2.5, 6.7, 7.9], [s * 1.2, 7.7, 7.9]], (t) => 0.3 * (1 - t * 0.85), 0xefe4cc, { sides: 8, stuff: SKIN.BONE });
    K.turn([s * 1.98, 3.8, 6.9], [s * 0.4, 1, 0.2], [[0.38, -0.2], [0.38, 0.2, BRASS_C, SKIN.BRASS], [0.3, 0.3, BRASS_C, SKIN.BRASS]], { sides: 10 });
    K.in([s * 3.1, 0.5, 7.6], 0, () => brazier(K, G, { h: 1.1, r: 0.4, metal: 0x6a4a2a }));
  }
  K.bar([-2.3, 4.5, 6.6], [2.3, 4.5, 6.6], 0.7, 0.6, 0x6a4526, { up: UP, stuff: SKIN.WOOD });
  door(K, new Wall(f.at(0.9, 0, 0.32), f.u, 2.2), 0, 0.5, 2.2, 3, { wood: 0x8a4a24, frame: 0x5a3820, pair: true, trim: 0.22 });
  K.turn([0, 5.6, 7.5], [0, 0.25, 1], [[1, -0.1], [1.04, 0.02, BRASS_C], [0.84, 0.1, 0xf4c84a], [0.5, 0.16, 0xffd868], [0, 0.18, 0xffe890]], { sides: 20, stuff: SKIN.BRASS });
  for (let k = 0; k < 12; k++) { const a = (k / 12) * TAU; K.in([0, 5.6, 7.5], { pitch: 0.25 }, () => K.face([[Math.cos(a - 0.13) * 1.02, Math.sin(a - 0.13) * 1.02, 0], [Math.cos(a + 0.13) * 1.02, Math.sin(a + 0.13) * 1.02, 0], [Math.cos(a) * 1.55, Math.sin(a) * 1.55, 0]], [0, 0, 1], 0xf0bc3e, { stuff: SKIN.BRASS })); }
  for (const b of [q + 0.85, q - 0.85, q + 1.6, q - 1.6]) { const e = flat(c, 6.02, b, 1.2); windowSet(K, W, new Wall(e.at(0, 0, 0.1), e.u, 1.2), 0.1, 1.5, 1, 1.1, { frame: 0x6a4526, glass: 0xffc060, cross: [2, 1] }); }
  // Two drum towers stand with it.
  for (const s of [-1, 1]) {
    const t = [s * 7.6, 0, 2.2];
    drumWall(K, t, 1.7, 0, 5.6, shade(clay, 1.06), { r1: 1.45, sides: 16, foot: shade(clay, 0.8), band: [[0x2c5a6a, 0xf0e2c0], 4.1, 0.8, 18] });
    thatchCone(K, t, 2.5, 5.45, 8, { n: 4, sides: 15, seed: 7 + s });
    const e = flat(t, 1.5, q, 0.7);
    windowSet(K, W, new Wall(e.at(0, 0, 0.1), e.u, 0.7), 0.1, 2.3, 0.5, 0.9, { frame: 0x6a4526, glass: 0xffc060, cross: [1, 1] });
  }
  return built(K, G, W);
}

/** The Keep of the Heartkeepers: a round tower of pale granite under slate, its beacon bowl always lit. */
export function heartKeep() {
  const [K, G, W] = trio(787);
  const c = [0, 0, 0];
  const T = [0x9c9aa0, 0xaaa8ac, 0x8c8a92, 0xb6b2b0];
  const slate = [0x3d4450, 0x464e5c, 0x353b46, 0x525a68];
  K.turn(c, 'y', [[5.3, 0], [5.1, 1, 0x7c7a80, SKIN.STONE], [4.5, 1.1, 0x8a888e, SKIN.STONE]], { sides: 20 });
  roundWall(K, c, 4.4, 1, 10.4, { r1: 4.1, tones: T, mortar: 0x6a686c, row: 0.72, long: 1.3 });
  roundCorbels(K, c, 4.1, 10.4, { m: 18, color: 0x8a888e });
  K.turn(c, 'y', [[4, 10.3], [4.7, 10.5, 0x8a888e, SKIN.STONE], [4.7, 11, 0x9c9aa0, SKIN.STONE], [2, 11.02, 0x7c7a80, SKIN.STONE]], { sides: 20 });
  roundBattlement(K, c, 4.6, 11, { m: 12, h: 0.9, color: 0xa4a2a6, cap: 0xc0bcb8 });
  roundWall(K, c, 2.7, 11, 14, { r1: 2.6, tones: T, mortar: 0x6a686c, row: 0.7, long: 1.2 });
  coneRoof(K, c, 13.9, 3.5, 19, { tones: slate, stuff: SKIN.STONE, row: 0.6, wide: 0.6, flare: 0.16 });
  flag(K, c, 19, 22.4, { w: 2.2, h: 1.3, color: 0xa32626, badge: 0xf0c04a, seed: 3, sign: [[0, 0.5], [0.3, 0], [0, -0.5], [-0.3, 0]] });
  // Long cloths of crimson between the lights.
  for (let k = 0; k < 8; k++) {
    const a = Math.PI / 2 + ((k + 0.5) / 8) * TAU;
    const f = flat(c, 4.32, a, 1.3);
    if (k % 2) {
      K.of(SKIN.CLOTH);
      K.face([f.at(0.1, 10, 0.06), f.at(0.1, 5.4, 0.18), f.at(0.65, 4.7, 0.2), f.at(1.2, 5.4, 0.18), f.at(1.2, 10, 0.06)], f.n, 0xa32626);
      K.face([f.at(0.65, 8.6, 0.16), f.at(0.3, 7.7, 0.17), f.at(0.65, 6.6, 0.19), f.at(1, 7.7, 0.17)], f.n, 0xf0c04a);
      K.of();
    } else for (const y of [3.6, 7]) windowSet(K, W, new Wall(f.at(0, 0, 0.08), f.u, 1.3), 0.35, y, 0.6, 1.5, { frame: 0x6a686c, glass: 0xffb85a, cross: [1, 2] });
  }
  const f = flat(c, 4.42, Math.PI / 2, 3);
  for (const s of [-1, 1]) K.box(s < 0 ? -1.7 : 1.05, 0, 4.2, s < 0 ? -1.05 : 1.7, 4, 5.5, 0x8a888e, { stuff: SKIN.STONE });
  loft(K, [rect(3.8, 1.7, 4, 0, 0, 4.9), rect(3.9, 1.8, 4.4, 0, 0, 4.9), rect(0.4, 1.6, 5.8, 0, 0, 4.9)], 0x464e5c);
  door(K, new Wall(f.at(0.5, 0, 0.35), f.u, 2), 0, 0.9, 2, 2.7, { wood: 0x6a2a28, frame: 0x6a686c, pair: true, trim: 0.14 });
  for (let k = 0; k < 4; k++) K.box(-1.3, 0, 5.1 + (3 - k) * 0.36, 1.3, 0.23 * (k + 1), 5.1 + (4 - k) * 0.36, 0x9c9aa0, { stuff: SKIN.STONE });
  return built(K, G, W);
}

/** The Long Lodge of Maplehearth, two storeys of log under a shingle roof to the ground, an antlered gable. */
export function longLodge() {
  return house({ seed: 811, w: 11.4, d: 9.4, h: 3.8, lift: 0.7, frame: 0x4e2e1a, stones: [0x86807a, 0x948e86, 0x76706a, 0xa09a90], wall: { kind: 'logs', color: 0x93602f }, leaf: 0x3e5a3a, lamps: 'iron', glass: 0xffc060, shutters: 0xa83e24, flowers: true, lights: [-3.9, 3.9], win: [1.3, 1.4], side: 2, dw: 2, dh: 2.7, pair: true, porch: 2.4, stack: [-3.6, -2.6, 13, 1.5], roof: { kind: 'gable', along: 'z', tones: [0xa4542a, 0xb4622e, 0x944822, 0xc2743a], rise: 7.6, over: 1, hang: 1.2, finials: true, gable: { kind: 'boards', color: 0xb07a44 }, tile: { stuff: SKIN.WOOD, row: 0.6, wide: 0.55, ragged: 0.1 } }, extra: ({ K, W, walls, x, top }) => {
    const f = walls.front;
    for (const [l, y, s] of [[x - 2.2, 1, 1.2], [x + 1, 1, 1.2], [x - 0.6, 3.2, 1.2]]) windowSet(K, W, new Wall(f.at(0, 0, 0.14), f.u, f.len), l, top + y, s, 1.2, { frame: 0x3e2414, glass: 0xffc060, cross: [1, 1] });
    K.in(f.at(x, top + 2.75, 0.3), 0, () => {
      skull(K, { s: 0.8, horns: 0 });
      for (const s of [-1, 1]) {
        K.line([[s * 0.2, 0.4, 0], [s * 0.9, 0.9, 0.2], [s * 1.5, 1.7, 0.1], [s * 1.4, 2.4, 0]], (t) => 0.1 * (1 - t * 0.7), 0xd8c4a0, { sides: 6, stuff: SKIN.BONE });
        for (const [p, q] of [[[0.9, 0.9, 0.2], [0.9, 1.7, 0.3]], [[1.35, 1.4, 0.15], [1.95, 1.9, 0.2]]]) K.line([[s * p[0], p[1], p[2]], [s * q[0], q[1], q[2]]], (t) => 0.07 * (1 - t * 0.7), 0xd8c4a0, { sides: 5, stuff: SKIN.BONE });
      }
    });
  } });
}

/** The Opal Dome: the great bath of the springs, a dome over an arcade between four slim towers. */
export function opalDome() {
  const [K, G, W] = trio(829);
  const tiles = [0x3aa6b4, 0x4ab8c2, 0x2f95a6, 0x66ccd0];
  const white = 0xf4efe6;
  loft(K, [ngon(8, 8.2, 0, { spin: TAU / 16 }), ngon(8, 8, 0.4, { spin: TAU / 16 })], 0xcabfa8);
  loft(K, [ngon(8, 7.3, 0.4, { spin: TAU / 16 }), ngon(8, 7.2, 0.8, { spin: TAU / 16 })], 0xd8cdb6);
  const r = 5.9;
  const wide = 2 * r * Math.tan(Math.PI / 8);
  for (let k = 0; k < 8; k++) {
    const a = Math.PI / 2 + (k / 8) * TAU;
    const f = flat([0, 0, 0], r, a, wide);
    const m = wide / 2;
    const open = k === 0 ? 1.05 : 0.95;
    f.hole(m - open, 0.8, m + open, 3.4);
    K.of(SKIN.PLASTER);
    for (const [y0, y1] of [[0.8, 3.4], [3.4, 5.6]]) for (const [l0, l1, b0, b1] of f.course(y0, y1)) K.face([f.at(l0, b0), f.at(l1, b0), f.at(l1, b1), f.at(l0, b1)], f.n, white);
    K.of();
    // Each side's arch of tiles, a lattice of light in it (a door in the front one).
    for (let j = 0; j < 10; j++) {
      const P = (t, q, e) => f.at(m - Math.cos(t * Math.PI) * q, 3.3 + Math.sin(t * Math.PI) * q * 0.8, e);
      const [t0, t1] = [j / 10, (j + 1) / 10];
      K.next();
      K.hexa([P(t0, open, 0), P(t1, open, 0), P(t1, open, 0.16), P(t0, open, 0.16), P(t0, open + 0.3, 0), P(t1, open + 0.3, 0), P(t1, open + 0.3, 0.16), P(t0, open + 0.3, 0.16)], j % 2 ? tiles[j % 4] : 0xf2c14e, { stuff: SKIN.CLAY });
    }
    W.face([...Array.from({ length: 9 }, (_, j) => { const t = (j / 8) * Math.PI; return f.at(m + Math.cos(t) * open, 3.3 + Math.sin(t) * open * 0.8, 0.02); })], f.n, 0xffe6b0);
    if (k === 0) door(K, f, m - open, 0.8, open * 2, 2.5, { wood: 0x2f7c8a, frame: 0xd8c8a8, pair: true, trim: 0.14 });
    else windowSet(K, W, f, m - open + 0.05, 1, open * 2 - 0.1, 2.3, { frame: 0xd8c8a8, glass: 0xffe0a0, cross: [3, 3], sill: true });
    const e = f.at(0, 0);
    K.turn([e[0], 0.8, e[2]], 'y', [[0.42, 0], [0.42, 0.3, 0xe0d4bc], [0.3, 0.4, white], [0.27, 4.2, white], [0.42, 4.6, BRASS_C, SKIN.BRASS], [0.42, 4.9, white]], { sides: 10, stuff: SKIN.MARBLE });
  }
  for (const [y, h] of [[5.1, 0.34]]) for (let k = 0; k < 8; k++) { const f = flat([0, 0, 0], r, Math.PI / 2 + (k / 8) * TAU, wide); for (let j = 0; j < 10; j++) K.face([f.at((j / 10) * wide + 0.02, y, 0.03), f.at(((j + 1) / 10) * wide - 0.02, y, 0.03), f.at(((j + 1) / 10) * wide - 0.02, y + h, 0.03), f.at((j / 10) * wide + 0.02, y + h, 0.03)], f.n, j % 3 ? tiles[j % 4] : 0xf2c14e, { stuff: SKIN.CLAY }); }
  loft(K, [ngon(8, 6.7, 5.55, { spin: TAU / 16 }), ngon(8, 6.8, 5.85, { spin: TAU / 16 }), ngon(8, 5.4, 6, { spin: TAU / 16 })], white, { stuff: SKIN.PLASTER });
  K.turn([0, 0, 0], 'y', [[5, 5.9], [5, 7.2, white, SKIN.PLASTER], [5.3, 7.3, BRASS_C, SKIN.BRASS], [5.3, 7.5, BRASS_C, SKIN.BRASS]], { sides: 28, smooth: true });
  for (let k = 0; k < 16; k++) { const a = (k / 16) * TAU; const f = flat([0, 0, 0], 5.02, a, 0.6); W.face([f.at(0.1, 6.2, 0.02), f.at(0.5, 6.2, 0.02), f.at(0.5, 6.8, 0.02), f.at(0.3, 7.02, 0.02), f.at(0.1, 6.8, 0.02)], f.n, 0xffe0a0); }
  dome(K, [0, 0, 0], 5, 7.5, 5.6, { tones: tiles, ribs: 16, sides: 32, stuff: SKIN.CLAY, tip: 2.4, line: ONION });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const c = [sx * 7.2, 0, sz * 7.2];
    K.turn(c, 'y', [[1.1, 0], [1.05, 0.6, 0xcabfa8, SKIN.STONE], [0.8, 0.7, white], [0.66, 9, white], [1.1, 9.4, 0xf2c14e, SKIN.CLAY], [1.1, 9.7, white], [0.7, 9.72, white]].map(([a, b, d, e]) => (d ? [a, b, d, e ?? SKIN.PLASTER] : [a, b])), { sides: 12, smooth: false });
    for (let k = 0; k < 6; k++) { const a = (k / 6) * TAU; K.line([[c[0] + Math.cos(a) * 0.72, 9.7, c[2] + Math.sin(a) * 0.72], [c[0] + Math.cos(a) * 0.72, 11, c[2] + Math.sin(a) * 0.72]], 0.08, white, { sides: 6, stuff: SKIN.MARBLE, ends: false }); }
    G.orb([c[0], 10.3, c[2]], 0.32, 0xffe6a8, { rows: 5, sides: 8 });
    dome(K, c, 0.95, 10.95, 1.5, { tones: tiles, ribs: 6, stuff: SKIN.CLAY, tip: 1, line: ONION });
    for (const y of [3.4, 6.2]) K.turn(c, 'y', [[0.84, y], [0.84, y + 0.3, tiles[1], SKIN.CLAY]], { sides: 12 });
  }
  void wallLamp;
  return built(K, G, W);
}

/** The broch of Torwick: a hollow tower of dry stone, older than the town, a fire kept in its crown. */
export function broch() {
  const [K, G, W] = trio(853);
  const T = [0x7a7672, 0x8a867e, 0x6a6664, 0x98938a];
  const c = [0, 0, 0];
  let prev = [5.2, 0];
  for (const [r, y] of [[4.6, 2.4], [4.15, 4.8], [3.85, 7.2], [3.75, 9.4]]) {
    roundWall(K, c, prev[0], prev[1], y, { r1: r, tones: T, mortar: 0x4a4644, row: 0.48, long: 0.95, seed: y });
    prev = [r, y];
  }
  K.turn(c, 'y', [[3.75, 9.4], [4, 9.5, 0x8a867e, SKIN.STONE], [4, 9.9, 0x98938a, SKIN.STONE], [2.9, 9.92, 0x7a7672, SKIN.STONE], [2.8, 9.2, 0x5a5654, SKIN.STONE], [0, 9.2, 0x5a5654, SKIN.STONE]], { sides: 22 });
  for (let k = 0; k < 11; k++) { const a = (k / 11) * TAU; K.chunk([Math.cos(a) * 3.45, 10.15, Math.sin(a) * 3.45], [0.95, 0.7, 0.7], T[k % 4], { seed: k, n: 8, stuff: SKIN.STONE }); }
  const f = flat(c, 5.1, Math.PI / 2, 2.4);
  for (const s of [-1, 1]) K.bar([s * 0.95, 0, 5.35], [s * 0.8, 2.5, 5], 0.6, 0.8, 0x8a867e, { up: [0, 0, 1], stuff: SKIN.STONE });
  K.bar([-1.5, 2.75, 5], [1.5, 2.75, 5], 0.6, 0.9, 0x98938a, { up: UP, stuff: SKIN.STONE });
  door(K, new Wall(f.at(0.6, 0, 0.02), f.u, 1.2), 0, 0.1, 1.2, 2.2, { wood: 0x3a4a6a, frame: 0x4a3626, trim: 0.14 });
  for (const [a, y] of [[2.3, 4.2], [0.8, 5.6], [3.8, 6.6], [5.2, 4.6]]) { const r = y < 4.8 ? 4.3 : 3.95; const e = flat(c, r, a, 0.7); windowSet(K, W, new Wall(e.at(0, 0, 0.08), e.u, 0.7), 0.15, y, 0.4, 0.8, { frame: 0x5a5654, glass: 0xffb050, cross: [0, 1] }); }
  for (const s of [-1, 1]) K.in([s * 1.5, 7.4, Math.sqrt(3.85 ** 2 - 2.25) + 0.1], 0, () => {
    K.of(SKIN.CLOTH).face([[-0.5, 0, 0], [0.5, 0, 0], [0.5, -2.2, 0.25], [0, -2.7, 0.3], [-0.5, -2.2, 0.25]], [0, 0, 1], s < 0 ? 0x2f4a7a : 0x4a6a3a);
    for (let j = 0; j < 4; j++) K.face([[-0.5, -0.3 - j * 0.5, 0.05 + j * 0.055], [0.5, -0.3 - j * 0.5, 0.05 + j * 0.055], [0.5, -0.4 - j * 0.5, 0.06 + j * 0.055], [-0.5, -0.4 - j * 0.5, 0.06 + j * 0.055]], [0, 0, 1], 0xe8d8a0);
    K.of();
  });
  K.in([0, 9.2, 0], 0, () => brazier(K, G, { h: 1, r: 0.9, metal: 0x3a3430 }));
  return built(K, G, W);
}

/** The great hearth of Gidra's camps: a ring of stones, seats of log round it. The fire itself is the world's own. */
export function campHearth(v = 0) {
  const [K, G, W] = trio(877 + v);
  for (let k = 0; k < 11; k++) { const a = (k / 11) * TAU; K.chunk([Math.cos(a) * 0.95, 0.14, Math.sin(a) * 0.95], [0.5, 0.36, 0.42], [0x7c7874, 0x8c8884, 0x6a6662][k % 3], { seed: k + v, n: 7, stuff: SKIN.STONE }); }
  for (let k = 0; k < 4; k++) { const a = (k / 4) * TAU + 0.4 + v; const t = [-Math.sin(a), 0, Math.cos(a)]; const o = [Math.cos(a) * 2.5, 0.28, Math.sin(a) * 2.5]; pole(K, go(o, t, -0.8), go(o, t, 0.8), 0.26, 0x7a5632, { r1: 0.24, sides: 8 }); }
  const out = built(K, G, W);
  out.woodFireScale = 0.9;
  return out;
}

/** The feet of each hall: [half width, half depth, or 0 for a round of the first], for the walls round them. */
export const HALL_SIZE = { rosePagoda: [6.5, 6.5], jadeTower: [5.9, 5.9], ninthLight: [3.9, 0], lionHall: [7.3, 0], heartKeep: [5.2, 0], longLodge: [6, 5], opalDome: [7.9, 0], broch: [5.2, 0] };
export { hash3, lantern, mix, ROPE_C, unit };
