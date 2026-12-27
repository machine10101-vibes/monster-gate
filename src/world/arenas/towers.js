import { hash3, mix, shade } from '../../engine/voxel.js';
import { SKIN } from '../joinery.js';
import { fourWalls } from '../houseKit.js';
import { ashlar, block, stoneWindow } from '../falenstineKit.js';
import { lancet, lavaCrack, pinnacle } from '../castleParts.js';
import { creeper, cushion, fern, GILT, icicle, pieces, polar, TAU, trio } from './pieceKit.js';
import { STYLE } from './stands.js';

/**
 * The towers at the joints of the stands, each a coliseum's own: metres from the tower's middle, y up from the sand. What
 * the stands hide is left out, so they start at LOW. A flagstaff is set at the theme's `towerTop` (themes.js).
 */

const LOW = 5.4;
const UP = [0, 1, 0];
const pick = (list, a, b = 0, c = 0) => list[Math.floor(hash3(a, b, c, 941) * list.length)];
/** The sides anybody can see: the one that looks at the fight, and the two beside it. */
const seen = (w) => { const { back, left, right } = fourWalls(w, w); return [back, left, right]; };
/** A band of stone or metal right round a square tower. */
const band = (K, r, y0, y1, color, stuff) => K.box(-r, y0, -r, r, y1, r, color, { stuff });

/** Sandstone with marble bands, dark arched windows, a red tiled cap and a gilt ball on it. */
function grand([K], S) {
  const w = 3.6;
  const W = trio(9)[2];
  for (const wall of seen(w)) {
    ashlar(K, wall, LOW, 11.1, { tones: S.tones, mortar: S.mortar, seed: 21, row: 0.5, long: 1.05, out: 0.035 });
    for (const l of [0.95, w - 0.95]) stoneWindow(K, W, wall, l, 9.35, 0.72, 1.35, { t: 0.17, out: 0.14, color: S.trims[0], glass: 0x2a1c12, mull: 0, trans: 0 });
    for (const [l0, l1] of [[-0.05, 0.42], [w - 0.42, w + 0.05]]) for (let y = LOW, k = 0; y < 11; y += 0.62, k++) block(K, wall, l0, l1, y + 0.01, y + 0.61, 0, k % 2 ? 0.1 : 0.07, S.trims[k % 5], { skip: 'an', stuff: SKIN.MARBLE });
  }
  // The dark of the windows, for the panes above went to a Joiner that is thrown away.
  for (const wall of seen(w)) for (const l of [0.95, w - 0.95]) { K.next(); K.of(SKIN.DARK).face([wall.at(l - 0.36, 9.35, 0.05), wall.at(l + 0.36, 9.35, 0.05), wall.at(l + 0.36, 10.66, 0.05), wall.at(l - 0.36, 10.66, 0.05)], wall.n, 0x2a1c12, { tones: [1.3, 1.3, 0.6, 0.6] }); }
  const r = w / 2;
  for (const y of [5.75, 8.6]) { band(K, r + 0.14, y, y + 0.22, S.trims[1], SKIN.MARBLE); band(K, r + 0.1, y + 0.22, y + 0.34, GILT, SKIN.BRASS); }
  band(K, r + 0.1, 11.1, 11.3, GILT, SKIN.BRASS);
  band(K, r + 0.22, 11.3, 11.62, S.trims[0], SKIN.MARBLE);
  band(K, r + 0.34, 11.62, 11.95, S.trims[3], SKIN.MARBLE);
  for (const s of [-1, 1]) for (const e of [-1, 0, 1]) for (const [x, z] of e ? [[s * 1.86, e * 1.86]] : [[s * 1.86, 0], [0, s * 1.86]]) {
    K.box(x - 0.24, 11.95, z - 0.24, x + 0.24, 12.42, z + 0.24, pick(S.trims, x * 9, z * 9), { stuff: SKIN.MARBLE, skip: 'n' });
    K.next();
    K.of(SKIN.MARBLE).turn([x, 12.42, z], 'y', [[0.4, 0, S.trims[3]], [0.4, 0.07, S.trims[3]], [0, 0.32, S.trims[0]]], { sides: 4, spin: 0.125, smooth: false, stuff: SKIN.MARBLE });
  }
  // The cap: rings of red tile, each course its own shades.
  const rings = 6;
  for (let q = 0; q < rings; q++) {
    const [a, b] = [q / rings, (q + 1) / rings];
    const R = (t) => 1.78 * (1 - t) ** 0.92 + 0.05;
    const n = Math.max(8, Math.round(R(a) * 9));
    for (let k = 0; k < n; k++) {
      const [p, e] = [(k / n) * TAU, ((k + 0.96) / n) * TAU];
      const c = pick([0xb8442e, 0xa23a26, 0xc85a3e, 0x96341f], k, q, 3);
      const [r0, r1, y0, y1] = [R(a) + 0.05, R(b), 11.95 + a * 1.75, 11.95 + b * 1.75];
      K.next();
      K.of(SKIN.CLAY).face([polar(p, r0, y0), polar(e, r0, y0), polar(e, r1, y1 + 0.02), polar(p, r1, y1 + 0.02)], [Math.cos((p + e) / 2), 0.9, Math.sin((p + e) / 2)], c, { rims: [1, 1, 0, 1] });
    }
  }
  K.turn([0, 13.62, 0], 'y', [[0.12, 0], [0.16, 0.05], [0.07, 0.12], [0.06, 0.38]], { sides: 8, stuff: SKIN.BRASS, color: GILT });
}

/** A round tower of black stone drawn in by iron hoops, fire in its cracks and in the bowl on its head. */
function crucible([K, G], S) {
  const R = (y) => 2.3 - y * 0.055;
  const hoop = [6.0, 8.9, 11.8];
  for (let q = 0; q < 3; q++) {
    const [a, b] = [q ? hoop[q - 1] + 0.42 : LOW, hoop[q]];
    K.drum([0, 0, 0], R((a + b) / 2) + 0.05, a, b, S.tones, { row: 0.5, long: 0.95, out: 0.04, mortar: S.mortar, seed: 5 + q, r1: R(b), top: false });
    K.turn([0, b, 0], 'y', [[R(b) + 0.02, 0], [R(b) + 0.16, 0.04, 0x5b5964], [R(b) + 0.16, 0.36, 0x5b5964], [R(b) - 0.02, 0.42, 0x4a4852]], { sides: 18, stuff: SKIN.IRON, color: 0x5b5964 });
    for (let k = 0; k < 14; k++) K.of(SKIN.IRON).orb(polar((k / 14) * TAU, R(b) + 0.17, b + 0.2), 0.05, 0x8d8b96, { rows: 3, sides: 6 });
  }
  for (let k = 0; k < 6; k++) {
    // Slits with the fire inside behind them.
    const a = (k / 6) * TAU + 0.26;
    const at = (o, y, d) => { const r = R(y) + d; const c = [Math.cos(a), Math.sin(a)]; return [c[0] * r - c[1] * o, y, c[1] * r + c[0] * o]; };
    const n = [Math.cos(a), 0, Math.sin(a)];
    G.next();
    G.of(SKIN.BARE).face([at(-0.15, 9.7, 0.1), at(0.15, 9.7, 0.1), at(0.15, 10.5, 0.1), at(-0.15, 10.5, 0.1)], n, 0xffa838).face([at(-0.15, 10.5, 0.1), at(0.15, 10.5, 0.1), at(0.15, 11.1, 0.1), at(0, 11.32, 0.1), at(-0.15, 11.1, 0.1)], n, 0xf0641a);
    for (const s of [-1, 1]) K.bar(at(s * 0.22, 9.6, 0.1), at(s * 0.22, 11.1, 0.1), 0.14, 0.2, 0x5b5964, { stuff: SKIN.IRON, up: n });
    K.bar(at(-0.34, 9.6, 0.12), at(0.34, 9.6, 0.12), 0.24, 0.14, 0x5b5964, { stuff: SKIN.IRON, up: UP });
    for (const s of [-1, 1]) K.bar(at(s * 0.24, 11.08, 0.1), at(0, 11.44, 0.1), 0.14, 0.2, 0x5b5964, { stuff: SKIN.IRON, up: n });
  }
  for (const [k, y] of [[0, 6.6], [2, 6.9], [4, 6.5]]) {
    const a = (k / 6) * TAU + 0.8;
    const wall = { u: [-Math.sin(a), 0, Math.cos(a)], n: [Math.cos(a), 0, Math.sin(a)], len: 2, at: (l, yy, d = 0) => { const b = a + l / R(yy); return [Math.cos(b) * (R(yy) + 0.05 + d), yy, Math.sin(b) * (R(yy) + 0.05 + d)]; } };
    lavaCrack(K, G, wall, 0, y, 1.9, 7 + k, { w: 0.1 });
  }
  // The head: a crown of iron claws round a bowl of fire, a mast standing in the middle of it.
  K.rod([0, 12.3, 0], [0, 14.6, 0], 0.11, 0x4a4852, { sides: 8, stuff: SKIN.IRON });
  K.turn([0, 12.22, 0], 'y', [[1.66, 0], [1.72, 0.1], [1.9, 0.5], [1.96, 0.62], [1.7, 0.66], [1.6, 0.4]], { sides: 18, stuff: SKIN.IRON, color: 0x56545f });
  G.turn([0, 12.5, 0], 'y', [[1.62, 0.1, 0xff6a1a], [1.1, 0.2, 0xffa030], [0.5, 0.28, 0xffd060], [0, 0.3, 0xffe890]], { sides: 14, color: 0xff8a24, stuff: SKIN.BARE });
  for (let k = 0; k < 7; k++) G.chunk(polar(k * 0.9, 0.4 + (k % 3) * 0.42, 12.76), 0.24, [0xffc850, 0xff7a20, 0xe04a10][k % 3], { n: 6, seed: k, stuff: SKIN.BARE });
  for (let k = 0; k < 8; k++) K.of(SKIN.DARK).chunk(polar(k * 0.8 + 0.3, 0.7 + (k % 2) * 0.6, 12.74), 0.22, 0x2a2226, { n: 6, seed: k + 9 });
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * TAU;
    K.line([polar(a, 1.8, 12.5), polar(a, 2.24, 13.3), polar(a, 2.2, 14.3), polar(a, 1.72, 15.3)], (t) => 0.19 * (1 - t * 0.86), (t) => mix(0x4a4852, 0x9a98a4, t * t), { sides: 6, stuff: SKIN.IRON });
  }
}

/** A cluster of ice spires standing in a drift of snow. */
function frostfang([K]) {
  const spire = (x, z, h, r, k) => {
    icicle(K, [x, LOW - 0.6, z], [x * 0.055 + 0.01, 1, z * 0.055], h - LOW + 0.6, r, { deep: 0x4f9ccc, pale: 0xe2f6ff, turn: k * 1.7, sides: k ? 6 : 7 });
  };
  [[0, 0, 14.4, 1.5], [-1.2, 0.7, 10.4, 0.92], [1.2, 0.4, 11.4, 0.98], [0, -1.25, 9.6, 0.94], [0.8, 1.45, 8.4, 0.8], [-1.0, -0.95, 12.0, 0.86], [1.15, -1.0, 8.6, 0.66], [-1.75, -0.4, 7.8, 0.6]].forEach(([x, z, h, r], k) => spire(x, z, h, r, k));
  K.mound(0, 0, [2.5, 2.4], 0.95, [0xe4eef9, 0xd2e2f2, 0xc2d6ea], { y: 5.72, rings: 4, sides: 14, seed: 3 });
  for (let k = 0; k < 6; k++) K.of(SKIN.ICE).chunk(polar(k * 1.1 + 0.4, 2.0, 6.0), [0.34, 0.3, 0.28], [0x8fd0f0, 0xc4ebfc][k % 2], { n: 7, seed: k });
  K.of();
}

/** A great stone head with the forest on it, its eyes alight; the wall over it has fallen in steps. */
function verdant([K, G], S) {
  const w = 3.8;
  const r = w / 2;
  for (const wall of seen(w)) ashlar(K, wall, LOW, 8.9, { tones: S.tones, mortar: S.mortar, seed: 33, row: 0.5, long: 1.05, out: 0.05 });
  for (const [y, h] of [[5.55, 0.3], [8.6, 0.32]]) band(K, r + 0.12, y, y + h, 0x3fae94, SKIN.MARBLE);
  K.box(-r, 8.9, -r, r, 9.1, r, S.tones[3], { stuff: SKIN.STONE });
  // A mast for the flag, wedged with stones.
  K.rod([0, 9.1, 0], [0, 12.1, 0], 0.1, 0x6b4c30, { sides: 8, stuff: SKIN.WOOD });
  for (let k = 0; k < 6; k++) K.of(SKIN.STONE).chunk(polar(k * 1.05, 0.26, 9.2), [0.2, 0.18, 0.17], pick(S.tones, k, 8), { n: 7, seed: k });
  // Corner by corner, what is left of the storey above.
  const left = [];
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
    if (i && i < 3 && j && j < 3) continue;
    const n = Math.round(hash3(i, j, 3, 942) * 6.4);
    for (let q = 0; q < n; q++) {
      const [x, z, y] = [-r + i * (w / 4), -r + j * (w / 4), 9.1 + q * 0.48];
      K.box(x + 0.015 + hash3(i, q, j, 943) * 0.04, y, z + 0.015, x + w / 4 - 0.015, y + 0.47, z + w / 4 - 0.015 - hash3(j, q, i, 943) * 0.04, pick(S.tones, i, j, q), { stuff: SKIN.STONE, skip: 'n' });
    }
    left.push([-r + (i + 0.5) * (w / 4), 9.1 + n * 0.48, -r + (j + 0.5) * (w / 4)]);
  }
  left.forEach((p, k) => {
    if (hash3(k, 1, 7, 942) > 0.3) cushion(K, p, [0.46, 0.44], 0.13, k);
    if (hash3(k, 2, 7, 942) > 0.6) fern(K, p, 0.6, 6, k);
    const o = p[2] < -1 ? [0, 0, -1] : p[0] < -1 ? [-1, 0, 0] : p[0] > 1 ? [1, 0, 0] : null;
    if (o) creeper(K, [p[0] + o[0] * 0.52, p[1], p[2] + o[2] * 0.52], o, 1.2 + hash3(k, 3, 7, 942) * 2.6, { seed: k, size: 0.18, flower: k % 4 ? null : 0xffd24a });
  });
  // The face, on the side of the fight.
  K.in([0, 0, -r], Math.PI, () => G.in([0, 0, -r], Math.PI, () => {
    const stone = (x0, y0, x1, y1, d, c, t = 0.05) => {
      K.next();
      K.of(SKIN.STONE).hexa([[x0, y0, 0], [x1, y0, 0], [x1 - t, y0 + t, d], [x0 + t, y0 + t, d], [x0, y1, 0], [x1, y1, 0], [x1 - t, y1 - t, d], [x0 + t, y1 - t, d]], c, { skip: 'a' });
    };
    for (const s of [-1, 1]) {
      K.next();
      K.of(SKIN.STONE).hexa([[s * 0.12, 7.62, 0], [s * 1.5, 7.82, 0], [s * 1.42, 7.86, 0.36], [s * 0.14, 7.66, 0.46], [s * 0.12, 8.02, 0], [s * 1.5, 8.3, 0], [s * 1.42, 8.24, 0.3], [s * 0.14, 7.98, 0.42]], S.trims[1], { skip: 'a' });
      stone(...(s < 0 ? [-1.3, 7.02, -0.36, 7.64] : [0.36, 7.02, 1.3, 7.64]), 0.12, 0x23301f, 0.02);
      G.of(SKIN.BARE).orb([s * 0.83, 7.34, 0.14], [0.27, 0.2, 0.1], 0xffc24a, { rows: 5, sides: 10 });
      K.of(SKIN.DARK).orb([s * 0.83, 7.34, 0.22], [0.09, 0.14, 0.05], 0x1c1410, { rows: 4, sides: 8 });
      stone(...(s < 0 ? [-1.55, 6.05, -0.7, 6.95] : [0.7, 6.05, 1.55, 6.95]), 0.26, S.trims[2], 0.12);
      K.turn([s * 1.72, 6.8, 0.02], 'z', [[0.3, 0, 0x3fae94], [0.3, 0.16, 0x56c8ac], [0.18, 0.2, 0xe0ac3c], [0, 0.22, 0xe0ac3c]], { sides: 12, stuff: SKIN.MARBLE, color: 0x3fae94 });
    }
    K.next();
    K.of(SKIN.STONE).hexa([[-0.42, 6.45, 0], [0.42, 6.45, 0], [0.36, 6.45, 0.56], [-0.36, 6.45, 0.56], [-0.2, 7.9, 0], [0.2, 7.9, 0], [0.14, 7.86, 0.4], [-0.14, 7.86, 0.4]], S.trims[0], { skip: 'a' });
    for (const [y, h, d, c] of [[6.12, 0.22, 0.4, S.trims[1]], [5.6, 0.24, 0.42, S.trims[3]]]) stone(-0.92, y, 0.92, y + h, d, c, 0.08);
    stone(-0.86, 5.82, 0.86, 6.14, 0.1, 0x1a2117, 0.01);
    for (let k = 0; k < 6; k++) stone(-0.66 + k * 0.24, 5.88, -0.48 + k * 0.24, 6.12, 0.28, 0xe0dcc4, 0.03);
  }));
}

/** A gothic tower: a stair turret at each corner, tall windows with a cold light in them, a slate spire. */
function gravehollow([K, G], S) {
  const w = 3.6;
  const r = w / 2;
  const tones = S.tones.map((c) => shade(c, 1.1));
  for (const wall of seen(w)) {
    wall.hole(w / 2 - 0.6, 7.1, w / 2 + 0.6, 9.9);
    ashlar(K, wall, LOW, 11.5, { tones: S.tones, mortar: S.mortar, seed: 44, row: 0.52, long: 1.05, out: 0.035 });
    lancet(K, G, wall, w / 2, 7.1, 1.2, 3.1, [0x1f6a52, 0x2f9a74, 0x48c496, 0x7affcf, 0xb4ffe4], { t: 0.2, out: 0.18, color: S.trims[0], mull: 1, trans: 3, iron: true, hood: true });
    K.next();
    K.of(SKIN.STONE);
    for (const s of [-1, 1]) K.face([wall.at(w / 2 + s * 0.6, 9.12, 0.02), wall.at(w / 2 + s * 0.6, 9.91, 0.02), wall.at(w / 2, 9.91, 0.02)], wall.n, S.tones[1], { rims: [0, 0, 0] });
  }
  band(K, r + 0.12, 5.7, 5.95, S.trims[1], SKIN.STONE);
  band(K, r + 0.14, 10.55, 10.78, S.trims[2], SKIN.STONE);
  band(K, r + 0.22, 11.5, 11.8, S.trims[0], SKIN.STONE);
  for (const x of [-r, r]) for (const z of [-r, r]) {
    K.turn([x, 0, z], 'y', [[0.42, LOW], [0.42, 8.2, tones[1]], [0.5, 8.26, S.trims[1]], [0.5, 8.42, S.trims[1]], [0.4, 8.5, tones[2]], [0.4, 11.8, tones[0]], [0.52, 11.9, S.trims[0]], [0.52, 12.1, S.trims[0]]], { sides: 8, stuff: SKIN.STONE, smooth: false, color: tones[0] });
    pinnacle(K, [x, 12.0, z], 1.75, 0.3, tones, { trim: S.trims[0], band: SKIN.STONE });
  }
  // The spire, course upon course of slate.
  const rows = 11;
  for (let q = 0; q < rows; q++) {
    const at = (t) => [1.86 * (1 - t) ** 1.06 + 0.04, 11.8 + t * 4.7];
    const [[a, y0], [b, y1]] = [at(q / rows), at((q + 1) / rows)];
    for (let f = 0; f < 4; f++) K.in([0, 0, 0], (f * Math.PI) / 2, () => {
      const n = Math.max(1, Math.round(a * 3.1));
      for (let k = 0; k < n; k++) {
        const [u, v] = [(k / n) * 2 - 1 + (k ? 0.01 : 0), ((k + 1) / n) * 2 - 1 - (k < n - 1 ? 0.01 : 0)];
        const lift = 0.035 + hash3(k, q, f, 944) * 0.03;
        K.next();
        K.of(SKIN.STONE, UP).face([[u * a, y0 - 0.03, a + lift], [v * a, y0 - 0.03, a + lift], [v * b, y1, b], [u * b, y1, b]], [0, 0.4, 1], shade(pick(S.tones, k, q, f), 0.92), { rims: [1, 1, 0, 1] });
      }
    });
  }
  for (const s of [-1, 1]) for (const t of [-1, 1]) for (let q = 1; q < 8; q++) {
    const h = q / 8.4;
    const e = 1.86 * (1 - h) ** 1.06 + 0.04;
    K.bar([s * e, 11.8 + h * 4.7, t * e], [s * (e + 0.16), 11.94 + h * 4.7, t * (e + 0.16)], 0.13, 0.12, S.trims[1], { stuff: SKIN.STONE, to: [0.5, 0.6] });
  }
}

const TOWERS = { grand, crucible, frostfang, verdant, gravehollow };

export function buildTower(id) {
  const J = trio(71 + id.length);
  TOWERS[id](J, STYLE[id]);
  return pieces(...J);
}
