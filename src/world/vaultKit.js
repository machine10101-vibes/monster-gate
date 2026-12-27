import { hash3 } from '../engine/voxel.js';
import { Joiner, SKIN, pieces, shade } from './joinery.js';
import { BRASS_C, IRON_C, IRON_DARK, OAK_DARK, lantern } from './furnish.js';
import { course, field, fieldBox } from './gilantreKit.js';

/** The strongroom's shell in metres at scale 1: 6.4 by 5.2 outside, walls .3 thick and 3.1 to the top, the floor .2 up. */
const [HX, HZ, T, TOP, FLOOR] = [3.2, 2.6, 0.3, 3.1, 0.2];
/** Half the doorway, and its head. */
const [DX, DY] = [1.1, 2.5];
const WALLS = [0x9a958c, 0x8c877e, 0xa7a196, 0x837e76];
const PLINTH = [0x68635d, 0x5e5a55, 0x716b64];
const PALE = [0xc2bcae, 0xb4ae9f, 0xccc6b8];
const SLATE = [0x4a5160, 0x3f4653, 0x545c6b, 0x474e5e];
const FLAGS = [0x7f7b73, 0x8c877e, 0x77736c, 0x86817a];
const TINTS = [0x6a4328, 0x4a5160, 0x7a2a2a, 0x2f5a46];
const UP = [0, 1, 0];

/** A barred window through a wall: its reveal, three bars, a sill and a lintel. It looks out along +z. */
function barred(K, x0, x1, y0, y1) {
  const [zi, zo] = [HZ - T, HZ];
  K.of(SKIN.STONE);
  K.next();
  K.face([[x0, y0, zi], [x0, y1, zi], [x0, y1, zo], [x0, y0, zo]], [1, 0, 0], PLINTH[2]);
  K.face([[x1, y0, zi], [x1, y1, zi], [x1, y1, zo], [x1, y0, zo]], [-1, 0, 0], PLINTH[2]);
  K.face([[x0, y1, zi], [x1, y1, zi], [x1, y1, zo], [x0, y1, zo]], [0, -1, 0], PLINTH[1]);
  K.box(x0 - 0.09, y0 - 0.1, zi - 0.02, x1 + 0.09, y0 + 0.012, zo + 0.07, PALE[0], { keep: true });
  K.box(x0 - 0.12, y1, zo - 0.02, x1 + 0.12, y1 + 0.19, zo + 0.04, PALE[1], { skip: 'a' });
  const n = Math.round((x1 - x0) / 0.19);
  for (let k = 1; k < n; k++) K.box(x0 + ((x1 - x0) * k) / n - 0.022, y0, HZ - 0.17, x0 + ((x1 - x0) * k) / n + 0.022, y1, HZ - 0.126, IRON_C, { stuff: SKIN.IRON, skip: 'nf' });
  K.box(x0, (y0 + y1) / 2 - 0.025, HZ - 0.178, x1, (y0 + y1) / 2 + 0.025, HZ - 0.118, IRON_DARK, { stuff: SKIN.IRON, skip: 'bd' });
}

/** One lock box on a shelf: its lid, an iron strap and a gilt hasp. It stands on y with its back to z = 0, w wide. */
function lockBox(K, x, y, w, h, d, tint) {
  K.next();
  K.of(SKIN.WOOD, [1, 0, 0]);
  K.box(x, y, 0, x + w, y + h * 0.68, d, tint, { skip: 'naf' });
  K.box(x - 0.008, y + h * 0.68, 0, x + w + 0.008, y + h, d + 0.012, shade(tint, 1.14), { skip: 'a', keep: true });
  K.of(SKIN.IRON);
  for (const q of [0.16, 0.84]) K.face([[x + w * q - 0.02, y, d + 0.004], [x + w * q + 0.02, y, d + 0.004], [x + w * q + 0.02, y + h * 0.68, d + 0.004], [x + w * q - 0.02, y + h * 0.68, d + 0.004]], [0, 0, 1], IRON_DARK);
  K.box(x + w / 2 - 0.035, y + h * 0.42, d + 0.004, x + w / 2 + 0.035, y + h * 0.78, d + 0.035, BRASS_C, { stuff: SKIN.BRASS, skip: 'a' });
}

/** A rack of lock boxes along x from 0 to w, its back at z = 0: three shelves on end boards. */
function shelves(K, w, n, seed) {
  const d = 0.3;
  [0.0, 0.78, 1.58].forEach((y, r) => {
    for (let k = 0; k < n; k++) {
      const q = w / n;
      const s = 0.8 + hash3(k, r, seed, 711) * 0.12;
      lockBox(K, k * q + (q * (1 - s)) / 2, y, q * s, 0.46 + hash3(k, r, seed, 712) * 0.1, d - 0.05, TINTS[Math.floor(hash3(k, r, seed, 713) * 4)]);
    }
    K.box(-0.02, y + 0.68, 0, w + 0.02, y + 0.74, d, OAK_DARK, { stuff: SKIN.WOOD, skip: 'abd', keep: true });
  });
  for (const x of [0, w / 2, w]) K.box(x - 0.03, 0, 0, x + 0.03, 2.4, d + 0.01, OAK_DARK, { stuff: SKIN.WOOD, skip: 'an', keep: true });
}

/** The gold key over the door, 1.3 long, lying along x in the plane z = 0. */
function goldKey(K) {
  K.of(SKIN.BRASS);
  K.turn([-0.44, 0, 0], 'z', [[0.055, 0], [0.13, 0, BRASS_C], [0.13, 0.04, BRASS_C], [0.055, 0.04, BRASS_C], [0.055, 0, BRASS_C]], { sides: 10, smooth: false });
  K.box(-0.33, -0.026, 0, 0.6, 0.026, 0.04, BRASS_C, { skip: 'a' });
  K.box(-0.33, -0.05, 0, -0.28, 0.05, 0.05, BRASS_C, { skip: 'a' });
  for (const x of [0.32, 0.5]) K.box(x, -0.12, 0, x + 0.08, -0.02, 0.036, BRASS_C, { skip: 'a' });
  K.of();
}

/** The keeper's scales, .6 high. */
function scales(K) {
  K.of(SKIN.BRASS);
  K.turn([0, 0, 0], 'y', [[0.1, 0], [0.09, 0.03, BRASS_C], [0.02, 0.06, BRASS_C], [0.016, 0.5, BRASS_C], [0.035, 0.54, BRASS_C], [0, 0.6, BRASS_C]], { sides: 7 });
  K.bar([-0.3, 0.5, 0], [0.3, 0.52, 0], 0.024, 0.03, BRASS_C);
  for (const s of [-1, 1]) {
    const [x, y] = [s * 0.29, 0.51 + s * 0.01];
    for (const a of [0.4, 2.5, 4.6]) K.bar([x, y, 0], [x + Math.cos(a) * 0.1, y - 0.28, Math.sin(a) * 0.1], 0.006, 0.006, BRASS_C, { skip: 'nf' });
    K.turn([x, y - 0.3, 0], 'y', [[0, 0], [0.08, 0.004, BRASS_C], [0.115, 0.035, BRASS_C], [0.07, 0.014, shade(BRASS_C, 0.8)], [0, 0.01, shade(BRASS_C, 0.8)]], { sides: 8 });
  }
  K.of();
}

/**
 * A stone strongroom a hunter can walk into: ashlar walls with iron bands and pale quoins, barred windows, an iron-framed
 * door under a gold key, racks of lock boxes and the keeper's counter inside. The walls and floor are one model and the
 * slate roof another, so the roof can be lifted off while someone is inside. Faces local +Z. Returns { body, roof }.
 */
export function buildVaultHall(seed = 31, scale = 1) {
  const K = new Joiner(seed);
  const G = new Joiner(seed);
  G.foot = 1;
  G.vary = 0;
  const all = (fn) => K.in([0, 0, 0], { size: scale }, () => G.in([0, 0, 0], { size: scale }, fn));
  all(() => {
    const X = HX - T;
    const Z = HZ - T;
    const y0 = 0.7;
    const o = { row: 0.3, long: 0.56, stuff: SKIN.STONE, proud: 0.07, out: 0.02 };
    const win = (a, b) => (y) => (y > 1.3 && y < 2.2 ? [a, b] : null);
    // The plinth, in long dark blocks, open at the door.
    const back = Math.PI;
    K.in([0, 0, 0], back, () => course(K, -HX - 0.03, HX + 0.03, 0, y0, HZ - 0.2, HZ + 0.04, 6, PLINTH, { skip: 'na', ends: false }));
    for (const s of [-1, 1]) {
      course(K, s < 0 ? -HX - 0.03 : DX, s < 0 ? -DX : HX + 0.03, 0, y0, HZ - 0.2, HZ + 0.04, 2, PLINTH, { skip: 'na', ends: false });
      K.in([0, 0, 0], (s * Math.PI) / 2, () => course(K, -HZ, HZ, 0, y0, HX - 0.2, HX + 0.04, 5, PLINTH, { skip: 'na', ends: false }));
    }
    // Ashlar over it, outside and in.
    const H = TOP - y0;
    field(K, [HX, y0, -HZ], [-1, 0, 0], HX * 2, H, WALLS, { ...o, seed });
    field(K, [HX, y0, HZ], [0, 0, -1], HZ * 2, H, WALLS, { ...o, seed: seed + 1, open: win(HZ - 0.45, HZ + 0.45) });
    field(K, [-HX, y0, -HZ], [0, 0, 1], HZ * 2, H, WALLS, { ...o, seed: seed + 2, open: win(HZ - 0.45, HZ + 0.45) });
    field(K, [-HX, y0, HZ], [1, 0, 0], HX - DX, H, WALLS, { ...o, seed: seed + 3, open: win(HX - 2.5, HX - 1.8) });
    field(K, [DX, y0, HZ], [1, 0, 0], HX - DX, H, WALLS, { ...o, seed: seed + 4, open: win(1.8 - DX, 2.5 - DX) });
    field(K, [-DX, DY, HZ], [1, 0, 0], DX * 2, TOP - DY, WALLS, { ...o, seed: seed + 5 });
    const i = { row: 0.6, long: 1, stuff: SKIN.STONE, proud: 0 };
    K.foot = 1;
    field(K, [-X, FLOOR, -Z], [1, 0, 0], X * 2, TOP - FLOOR, WALLS, { ...i, seed: seed + 6 });
    const inner = { ...i, row: 0.3, long: 0.7 };
    for (const s of [-1, 1]) {
      const u = [0, 0, s];
      field(K, [s * X, FLOOR, -s * Z], u, Z * 2, 0.5, WALLS, { ...inner, seed: seed + 7 + s });
      field(K, [s * X, y0, -s * Z], u, Z * 2, H, WALLS, { ...inner, seed: seed + 10 + s, open: win(Z - 0.45, Z + 0.45) });
      const [l, a] = [X - DX, s > 0 ? X : -DX];
      field(K, [a, FLOOR, Z], [-1, 0, 0], l, 0.5, WALLS, { ...inner, seed: seed + 13 + s });
      field(K, [a, y0, Z], [-1, 0, 0], l, H, WALLS, { ...inner, seed: seed + 16 + s, open: s > 0 ? win(X - 2.5, X - 1.8) : win(1.8 - DX, 2.5 - DX) });
    }
    field(K, [DX, DY, Z], [-1, 0, 0], DX * 2, TOP - DY, WALLS, { ...inner, seed: seed + 20 });
    // The top of the wall, seen when the roof is off.
    K.of(SKIN.STONE);
    for (const s of [-1, 1]) {
      K.next();
      K.face([[-HX, TOP, s * HZ], [HX, TOP, s * HZ], [HX, TOP, s * Z], [-HX, TOP, s * Z]], UP, PALE[1]);
      K.face([[s * HX, TOP, -Z], [s * HX, TOP, Z], [s * X, TOP, Z], [s * X, TOP, -Z]], UP, PALE[1]);
    }
    // Flagstones.
    const [nx, nz] = [7, 6];
    for (let a = 0; a < nx; a++) for (let b = 0; b < nz; b++) {
      const q = (k) => -X + (k / nx) * X * 2;
      const r = (k) => -Z + (k / nz) * Z * 2;
      K.next();
      K.face([[q(a), FLOOR, r(b)], [q(a + 1), FLOOR, r(b)], [q(a + 1), FLOOR, r(b + 1)], [q(a), FLOOR, r(b + 1)]], UP, FLAGS[Math.floor(hash3(a, b, seed, 710) * 4)], { rims: [-1, -1, -1, -1] });
    }
    K.foot = 0.62;
    // The threshold and the worn doorstep.
    K.box(-DX, 0, Z, DX, FLOOR, HZ + 0.02, PLINTH[2], { skip: 'nbd' });
    course(K, -1.3, 1.3, 0, 0.1, HZ, HZ + 0.4, 3, PLINTH, { skip: 'na', top: 0.02 });
    // Quoins, long and short by turns, and the iron bands round the walls.
    for (const x of [-1, 1]) for (const z of [-1, 1]) for (let k = 0; k < 9; k++) {
      const [ya, yb] = [k ? 0.4 + k * 0.3 : 0.05, 0.7 + k * 0.3];
      const [lx, lz] = k % 2 ? [0.42, 0.68] : [0.68, 0.42];
      const e = k ? 0.075 : 0.1;
      const [a, b] = [[x * (HX + e), x * (HX + e - lx)], [z * (HZ + e), z * (HZ + e - lz)]].map((v) => v.sort((p, q) => p - q));
      K.next();
      K.of(SKIN.STONE).box(a[0], ya, b[0], a[1], yb, b[1], PALE[Math.floor(hash3(k, x + 2, z + 2, 714 + seed) * 3)], { skip: 'n' + (k < 8 ? 'f' : ''), keep: true });
    }
    const band = (y, w, at, turn, cut = null) => K.in([0, 0, 0], turn, () => {
      for (const [a, b] of cut ? [[-w, -cut], [cut, w]] : [[-w, w]]) {
        K.box(a, y, at - 0.01, b, y + 0.1, at + 0.032, IRON_C, { stuff: SKIN.IRON, skip: 'abd', keep: true });
        for (let p = a + 0.25; p < b - 0.1; p += 0.62) K.box(p - 0.022, y + 0.028, at + 0.032, p + 0.022, y + 0.072, at + 0.052, shade(IRON_C, 1.35), { stuff: SKIN.IRON, skip: 'a' });
      }
    });
    for (const y of [0.98, 2.74]) {
      band(y, HX - 0.3, HZ, 0, y < 2 ? 1.3 : null);
      band(y, HX - 0.3, HZ, Math.PI);
      for (const s of [-1, 1]) band(y, HZ - 0.3, HX, (s * Math.PI) / 2);
    }
    // Barred windows, either side of the door and high in the side walls.
    barred(K, -2.5, -1.8, 1.3, 2.2);
    barred(K, 1.8, 2.5, 1.3, 2.2);
    for (const s of [-1, 1]) K.in([s * (HX - HZ), 0, 0], (s * Math.PI) / 2, () => barred(K, -0.45, 0.45, 1.3, 2.2));
    // The doorway: an iron frame, two studded leaves swung open against the inside of the front wall.
    K.of(SKIN.IRON);
    for (const s of [-1, 1]) K.box(...(s > 0 ? [DX] : [-DX - 0.2]), 0.02, Z - 0.1, ...(s > 0 ? [DX + 0.2] : [-DX]), DY, HZ + 0.1, IRON_C, { skip: 'nf' });
    K.box(-DX - 0.2, DY, Z - 0.1, DX + 0.2, DY + 0.2, HZ + 0.1, IRON_C, { keep: true });
    for (const s of [-1, 1]) for (let k = 0; k < 4; k++) K.box(s * (DX + 0.1) - 0.03, 0.45 + k * 0.6, HZ + 0.1, s * (DX + 0.1) + 0.03, 0.51 + k * 0.6, HZ + 0.125, shade(IRON_C, 1.35), { skip: 'a' });
    for (const s of [-1, 1]) {
      const [a, b] = s > 0 ? [1.32, 2.32] : [-2.32, -1.32];
      K.boards([b, FLOOR, Z - 0.11], [a - b, 0, 0], [0, DY - 0.1 - FLOOR, 0], 1, 0.09, OAK_DARK, { skip: 'n' });
      K.of(SKIN.WOOD);
      for (let k = 0; k < 4; k++) K.face([[a + 0.02 + k * 0.245, FLOOR + 0.02, Z - 0.205], [a + 0.24 + k * 0.245, FLOOR + 0.02, Z - 0.205], [a + 0.24 + k * 0.245, DY - 0.12, Z - 0.205], [a + 0.02 + k * 0.245, DY - 0.12, Z - 0.205]], [0, 0, -1], shade(OAK_DARK, 1.05 + (k % 2) * 0.12), { rims: [1, 1, 1, 1] });
      for (const y of [0.42, 1.25, 2.08]) K.box(a, y, Z - 0.24, b, y + 0.09, Z - 0.2, IRON_DARK, { stuff: SKIN.IRON, skip: 'c' });
      K.turn([s > 0 ? b - 0.14 : a + 0.14, 1.05, Z - 0.22], 'z', [[0.035, -0.02], [0.06, -0.02, BRASS_C], [0.06, 0, BRASS_C], [0.035, 0, BRASS_C], [0.035, -0.02, BRASS_C]], { sides: 7, stuff: SKIN.BRASS, smooth: false });
    }
    // The sign over the door: a gold key on a dark board.
    K.box(-0.82, 2.71, HZ, 0.82, 3.07, HZ + 0.13, OAK_DARK, { stuff: SKIN.WOOD, skip: 'a', keep: true });
    K.in([-0.08, 2.9, HZ + 0.13], 0, () => goldKey(K));
    // Racks of lock boxes along the back wall and the right side.
    K.foot = 1;
    K.in([-X + 0.05, FLOOR, -Z], 0, () => shelves(K, X * 2 - 0.1, 9, seed));
    K.in([X, FLOOR, -1.7], -Math.PI / 2, () => shelves(K, 1.2, 2, seed + 40));
    // The keeper's counter, with a ledger, a pen and a pair of scales on it.
    const [c0, c1] = [-2.9, -0.5];
    course(K, c0, c1, FLOOR, 1, -0.58, -0.22, 4, PALE, { skip: 'nf' });
    K.boards([c0, 1, -0.12], [c1 - c0 + 0.1, 0, 0], [0, 0, -0.58], 2, 0.1, (k) => shade(0x6a4328, 0.94 + k * 0.1), { both: true });
    K.in([-2.3, 1.1, -0.42], 0.08, () => {
      K.box(-0.24, 0, -0.17, 0.24, 0.014, 0.17, 0x7a2a2a, { stuff: SKIN.LEATHER, skip: 'n', keep: true });
      for (const s of [-1, 1]) {
        const p = (x, y) => [[x, y, -0.155], [x, y, 0.155]];
        const [a, b, c] = [p(0, 0.03), p(s * 0.12, 0.052), p(s * 0.225, 0.02)];
        K.of(SKIN.PLASTER);
        K.face([a[0], a[1], b[1], b[0]], [s * -0.1, 1, 0], 0xefe2c8);
        K.face([b[0], b[1], c[1], c[0]], [s * 0.2, 1, 0], 0xefe2c8);
      }
      for (const s of [-1, 1]) for (let k = 0; k < 4; k++) K.of(SKIN.DARK).face([[s * 0.13, 0.054, -0.11 + k * 0.05], [s * 0.2, 0.034, -0.11 + k * 0.05], [s * 0.2, 0.034, -0.1 + k * 0.05], [s * 0.13, 0.054, -0.1 + k * 0.05]], UP, 0x4a3a2a);
    });
    K.turn([-1.9, 1.1, -0.36], 'y', [[0.045, 0], [0.05, 0.05, 0x2f3a5a], [0.025, 0.07, 0x2f3a5a], [0, 0.066, 0x16181f]], { sides: 7, stuff: SKIN.ICE });
    K.bar([-1.9, 1.15, -0.36], [-1.82, 1.42, -0.4], 0.006, 0.045, 0xf0ece0, { stuff: SKIN.CLOTH, to: [1, 0.4] });
    K.in([-1.05, 1.1, -0.42], 0, () => scales(K));
    for (let k = 0; k < 5; k++) K.turn([-1.5 + (k % 3) * 0.075, 1.1, -0.34 - (k >> 1) * 0.05], 'y', [[0.034, 0], [0.034, 0.02 + (k % 3) * 0.022, BRASS_C], [0, 0.02 + (k % 3) * 0.022, 0xf0cc6a]], { sides: 7, stuff: SKIN.BRASS, smooth: false });
    // A lamp either side of the keeper, hung from the rack.
    for (const x of [-2.72, -0.1]) {
      K.bar([x, 2.62, -Z + 0.02], [x, 2.62, -Z + 0.42], 0.03, 0.03, IRON_DARK, { stuff: SKIN.IRON });
      K.in([x, 2.24, -Z + 0.4], 0, () => G.in([x, 2.24, -Z + 0.4], 0, () => lantern(K, G, { w: 0.2, h: 0.34, glass: 0xffd27a, bars: false })));
    }
  });

  // The roof: a steep hipped cap of slates over a dark eave, lead on its hips, a gold finial.
  const R = new Joiner(seed + 1);
  R.foot = 1;
  R.in([0, 0, 0], { size: scale }, () => {
    const [ex, ez, tx, tz, y0, y1] = [HX + 0.3, HZ + 0.3, 1.02, 0.3, 0.14, 1.78];
    const p = (x, z) => [x * ex, y0, z * ez];
    const q = (x, z) => [x * tx, y1, z * tz];
    for (const [a, b] of [[[-1, 1], [1, 1]], [[1, 1], [1, -1]], [[1, -1], [-1, -1]], [[-1, -1], [-1, 1]]]) R.tiles(p(...a), p(...b), q(...b), q(...a), SLATE, { row: 0.34, wide: 0.46, thick: 0.04, stuff: SKIN.STONE, ragged: 0.025 });
    // The boards the slates are nailed to, dark in the gaps between them.
    R.of(SKIN.DARK);
    const d = (v) => [v[0], v[1] - 0.012, v[2]];
    for (const [a, b] of [[[-1, 1], [1, 1]], [[1, 1], [1, -1]], [[1, -1], [-1, -1]], [[-1, -1], [-1, 1]]]) R.face([d(p(...a)), d(p(...b)), d(q(...b)), d(q(...a))], [a[0] + b[0], 1, a[1] + b[1]], 0x23262e);
    for (const x of [-1, 1]) for (const z of [-1, 1]) R.bar([x * (ex - 0.02), y0 + 0.02, z * (ez - 0.02)], [x * tx, y1 + 0.02, z * tz], 0.13, 0.07, 0x6b727e, { stuff: SKIN.IRON });
    R.box(-tx - 0.08, y1 - 0.04, -tz - 0.08, tx + 0.08, y1 + 0.05, tz + 0.08, 0x6b727e, { stuff: SKIN.IRON, keep: true });
    // The eave: a moulded board all round, and boards under it.
    R.of(SKIN.WOOD);
    for (const s of [-1, 1]) {
      R.box(-ex, 0, s > 0 ? ez - 0.07 : -ez, ex, 0.15, s > 0 ? ez : -ez + 0.07, OAK_DARK, { keep: true, grain: [1, 0, 0] });
      R.box(s > 0 ? ex - 0.07 : -ex, 0, -ez + 0.07, s > 0 ? ex : -ex + 0.07, 0.15, ez - 0.07, OAK_DARK, { keep: true, skip: 'ac', grain: [0, 0, 1] });
    }
    R.face([[-ex, 0.03, -ez], [ex, 0.03, -ez], [ex, 0.03, ez], [-ex, 0.03, ez]], [0, -1, 0], shade(OAK_DARK, 0.8));
    R.of(SKIN.BRASS);
    R.turn([0, y1 + 0.05, 0], 'y', [[0.16, 0], [0.13, 0.05, BRASS_C], [0.045, 0.12, BRASS_C], [0.04, 0.28, BRASS_C], [0.11, 0.35, BRASS_C], [0.13, 0.43, BRASS_C], [0.1, 0.52, BRASS_C], [0.03, 0.58, BRASS_C], [0, 0.67, BRASS_C]], { sides: 9 });
    R.of();
  });
  return { body: pieces(K, G), roof: pieces(R) };
}

/**
 * Stone courses under a vault whose floor stands above lower ground on one side: `drop` units deep, under the walls
 * and the doorstep. Its top is at y 0, where the hall's floor begins; where the ground is high it is simply buried.
 */
export function buildVaultFooting(drop, seed = 31, scale = 1) {
  const h = Math.max(1, Math.round((drop / scale) * 10)) / 10;
  const K = new Joiner(seed);
  K.foot = 1;
  K.in([0, 0, 0], { size: scale }, () => {
    const o = { row: Math.min(0.34, h), long: 0.8, stuff: SKIN.STONE, proud: 0.06, out: 0.03, seed };
    const [x, z] = [HX + 0.1, HZ + 0.1];
    fieldBox(K, -x, -h, -z, x, 0, z, PLINTH, o);
    fieldBox(K, -1.3, -h, z, 1.3, 0, HZ + 0.4, PLINTH, { ...o, sides: 'ZxX', seed: seed + 9 });
    K.of(SKIN.STONE);
    K.face([[-x, 0, -z], [x, 0, -z], [x, 0, z], [-x, 0, z]], UP, PLINTH[0]);
    K.of();
  });
  return pieces(K);
}
