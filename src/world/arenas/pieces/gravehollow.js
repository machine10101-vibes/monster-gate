import { hash3, mix, shade } from '../../../engine/voxel.js';
import { Block, grain } from '../carve.js';
import { ashlar, BONE, darkIron, oak, SLATE, steel } from '../stone.js';

/** What stands among the graves of Gravehollow. */

const TAU = Math.PI * 2;
const slate = grain(SLATE, 71, 3, 0.02);
const brick = ashlar(SLATE, 0x211f2a, 72, 8, 5);
const bone = grain(BONE, 74, 2, 0.02);
const wisp = grain([0x6affc4, 0x9affdc, 0x46e6a8], 73, 1, 0);
const cap = (i, j, k) => shade(slate(i, j, k), 1.24);

/** A skull `s` across, looking out along `a`. */
function skull(B, x, y, z, s, a) {
  const [c, n] = [Math.cos(a), Math.sin(a)];
  B.ball(x, y, z, s * 0.5, s * 0.5, s * 0.5, bone);
  B.ball(x + c * s * 0.2, y - s * 0.38, z + n * s * 0.2, s * 0.32, s * 0.24, s * 0.32, bone);
  for (const q of [-1, 1]) B.ball(x + c * s * 0.42 - n * q * s * 0.2, y - s * 0.02, z + n * s * 0.42 + c * q * s * 0.2, s * 0.13, s * 0.15, s * 0.13, 0x14101c);
}

/** Grey-green bloom on the tops of old slabs, and leaves caught in the corners. */
function lichen(B, seed, much = 0.3) {
  const { M } = B;
  for (let k = 0; k < M.sz; k++) for (let i = 0; i < M.sx; i++) {
    if (hash3(i >> 2, 0, k >> 2, seed) * 0.75 + hash3(i, 0, k, seed) * 0.25 > much) continue;
    const j = B.top(i, k);
    if (j > 1 && !(M.data[M.idx(i, j, k)] & (1 << 25))) M.set(i, j, k, mix(M.data[M.idx(i, j, k)] & 0xffffff, hash3(i, j, k, seed) > 0.5 ? 0x7c8f6a : 0x5f7560, 0.7));
  }
}

function candle(B, x, y, z, h) {
  B.box(x - 0.05, y, z - 0.05, x + 0.05, y + h, z + 0.05, 0xe8dcc0);
  B.box(x - 0.09, y, z - 0.09, x + 0.09, y + 0.05, z + 0.09, 0xcfc2a4);
  B.box(x - 0.03, y + h, z - 0.03, x + 0.05, y + h + 0.12, z + 0.05, 0xa8ffe0, true);
}

/** A lantern of black iron with the green light the place is known for. */
function lantern(B, x, y, z, s = 1) {
  B.box(x - 0.2 * s, y, z - 0.2 * s, x + 0.2 * s, y + 0.07, z + 0.2 * s, darkIron);
  B.box(x - 0.13 * s, y + 0.07, z - 0.13 * s, x + 0.13 * s, y + 0.5 * s, z + 0.13 * s, wisp, true);
  for (const a of [-1, 1]) for (const b of [-1, 1]) B.box(x + a * 0.16 * s - 0.04, y, z + b * 0.16 * s - 0.04, x + a * 0.16 * s + 0.04, y + 0.52 * s, z + b * 0.16 * s + 0.04, darkIron);
  B.turned([[y + 0.5 * s, 0.26 * s], [y + 0.72 * s, 0.06]], darkIron, { cx: x, cz: z });
}

/** Death himself in black stone, scythe over his shoulder, a green lantern held out for the next one. */
export function reaper({ r }) {
  const B = new Block(r * 2 + 1.5, 7.7, r * 2 + 1.5, 0.09);
  B.turned([[0, r], [0.22, r], [0.22, r - 0.08], [0.32, r - 0.08]], (i, j, k, a, d) => (d < 0.14 && (a * 16) % 1 < 0.06 ? 0x1a1822 : slate(i, j, k)));
  // A ring of letters cut in the step, still burning.
  B.turned([[0.32, r - 0.16], [0.4, r - 0.16]], (i, j, k, a) => ((a * 26) % 1 < 0.6 && hash3(Math.floor(a * 104), 0, 0, 6) > 0.35 ? wisp(i, j, k) : null), { from: r - 0.32, glow: true });
  B.turned([[0.32, r - 0.36], [0.98, r - 0.42]], (i, j, k, a) => brick(Math.round(a * 92), j));
  for (let q = 0; q < 10; q++) { const a = (q / 10) * TAU; B.ball(Math.cos(a) * (r - 0.42), 0.66, Math.sin(a) * (r - 0.42), 0.2, 0.26, 0.2, 0x14121b); skull(B, Math.cos(a) * (r - 0.34), 0.68, Math.sin(a) * (r - 0.34), 0.3, a); }
  B.turned([[0.98, r - 0.3], [1.1, r - 0.26], [1.18, r - 0.34]], cap);

  const robe = grain([0x2b2838, 0x232030, 0x343144], 75, 3, 0.03);
  const folds = (a, t) => Math.sin(a * TAU * 11 + t * 2.5 + Math.sin(a * TAU * 3) * 1.2);
  // The robe: heavy folds spilling over the step, in at the waist, out again to the shoulders.
  B.turned({ y0: 1.1, y1: 5, most: 1.4, r: (y, a) => {
    const t = (y - 1.1) / 3.9;
    const body = t < 0.62 ? 1.16 - t * 0.98 : 0.55 + Math.sin(((t - 0.62) / 0.38) * Math.PI * 0.62) * 0.2;
    return body * (1 + 0.1 * folds(a, t) * (1 - t * 0.7)) + (t < 0.05 ? 0.06 : 0);
  } }, (i, j, k, a) => {
    const t = (j * B.v - 1.1) / 3.9;
    const f = folds(a, t);
    if (t < 0.07 && hash3(Math.floor(a * 60), 0, 0, 8) * 0.09 > t) return null;
    return shade(robe(i, j, k), f < -0.3 ? 0.62 : f > 0.5 ? 1.24 : 0.95);
  });
  B.turned([[2.9, 0.68], [3.06, 0.67]], (i, j, k, a) => ((a * 9) % 1 < 0.3 ? bone(i, j, k) : 0x5a4a34), { from: 0.4 });
  // Shoulders, and the cowl: deep, with a skull well back in it.
  B.ball(0, 4.66, 0, 0.94, 0.44, 0.56, (i, j, k) => shade(robe(i, j, k), i % 5 === 0 ? 0.8 : 1.1));
  B.ball(0, 5.5, -0.06, 0.6, 0.78, 0.64, (i, j, k) => shade(robe(i, j, k), (i + j) % 6 === 0 ? 0.84 : 1.12));
  B.bend([0, 6.0, -0.2], [0, 6.5, -0.4], [0, 6.05, -0.9], 0.34, 0.08, robe);
  B.fill(-0.44, 4.9, 0.12, 0.44, 6.1, 0.9, (x, y) => (Math.hypot(x / 0.4, (y - 5.48) / 0.58) < 1 ? -1 : null));
  B.ball(0, 5.55, 0.06, 0.34, 0.4, 0.32, bone);
  B.box(-0.2, 5.02, 0.02, 0.2, 5.3, 0.32, (i, j, k) => (j % 2 && i % 2 ? 0x2a2530 : bone(i, j, k)));
  for (const x of [-0.15, 0.15]) { B.ball(x, 5.56, 0.34, 0.12, 0.13, 0.1, 0x120f18); B.box(x - 0.06, 5.5, 0.28, x + 0.06, 5.62, 0.46, 0x8affd0, true); }
  B.box(-0.05, 5.36, 0.3, 0.05, 5.47, 0.42, 0x120f18);
  // Arms: wide sleeves, and bone where the hands should be.
  const sleeve = (a, b, c) => { B.bend(a, b, c, 0.32, 0.4, (i, j, k, t) => shade(robe(i, j, k), (i + j + k) % 5 === 0 ? 0.76 : 1.06), false, 8); };
  sleeve([-0.72, 4.6, 0], [-1.15, 4.1, 0.2], [-1.12, 3.7, 0.62]);
  sleeve([0.72, 4.6, 0], [1.2, 4.2, 0.2], [1.24, 3.95, 0.75]);
  B.ball(-1.13, 3.75, 0.92, 0.17, 0.17, 0.17, bone);
  B.ball(1.25, 3.95, 1.05, 0.16, 0.14, 0.2, bone);
  // The scythe: a snath with a bend in it, and the blade, longer than a man, its edge worn bright.
  B.bend([-1.05, 1.0, 1.0], [-1.3, 4.2, 0.95], [-0.92, 7.05, 0.5], 0.075, 0.07, (i, j, k, t) => (Math.abs(t - 0.3) < 0.015 || Math.abs(t - 0.62) < 0.015 ? 0xb09a5a : oak(i, j, k)), false, 16);
  for (let q = 0; q < 46; q++) {
    const t = q / 45;
    const x = -1.02 + t * 2.75;
    const y = 7.08 + Math.sin(t * 2.0) * 0.42 - t * t * 1.25;
    const deep = 0.42 * (1 - t) ** 0.7 + 0.05;
    B.fill(x - 0.05, y - deep, 0.4, x + 0.06, y + 0.07, 0.56, (px, py, pz, i, j, k) => (py > y - 0.02 ? darkIron(i, j, k) : py < y - deep + 0.1 ? 0xeaf2fa : steel(i, j, k)));
  }
  // The lantern on its chain.
  B.limb([1.27, 3.85, 1.12], [1.27, 3.2, 1.12], 0.04, 0.04, darkIron);
  lantern(B, 1.27, 2.42, 1.12, 1.15);
  lichen(B, 77, 0.18);
  return B;
}

/** A house for the dead: pitched slate, columns at the corners, a barred door and a light on inside. */
export function crypt({ hw, hd }) {
  const B = new Block(hw * 2 + 0.2, 5.4, hd * 2 + 0.2, 0.1);
  B.box(-hw, 0, -hd, hw, 0.22, hd, slate);
  B.box(-hw + 0.1, 0.22, -hd + 0.1, hw - 0.1, 0.4, hd - 0.1, cap);
  B.fill(-hw + 0.24, 0.4, -hd + 0.24, hw - 0.24, 2.6, hd - 0.24, (x, y, z, i, j, k) => (Math.abs(x) > hw - 0.34 ? brick(k + 50, j, 1) : brick(i + 50, j, 2)));
  // Blind arches along the sides, each with somebody standing in it.
  for (const s of [-1, 1]) for (const z of [-0.9, 0, 0.9]) {
    const [a, b] = [s * (hw - 0.44), s * (hw - 0.2)];
    B.fill(Math.min(a, b), 0.6, z - 0.32, Math.max(a, b), 2.1, z + 0.32, (x, y, w) => { const h = y - 1.55; return Math.abs(w - z) > 0.3 || (h > 0 && Math.hypot(h, w - z) > 0.3) ? null : -1; });
    B.fill(Math.min(s * (hw - 0.54), s * (hw - 0.44)), 0.6, z - 0.32, Math.max(s * (hw - 0.54), s * (hw - 0.44)), 2.1, z + 0.32, () => 0x1c1a25);
    B.limb([s * (hw - 0.4), 0.62, z], [s * (hw - 0.42), 1.42, z], 0.17, 0.1, (i, j, k) => shade(slate(i, j, k), 1.2));
    B.ball(s * (hw - 0.4), 1.6, z, 0.11, 0.13, 0.11, cap);
  }
  for (const x of [-1, 1]) for (const z of [-1, 1]) {
    const [cx, cz] = [x * (hw - 0.24), z * (hd - 0.24)];
    B.box(cx - 0.24, 0.4, cz - 0.24, cx + 0.24, 0.6, cz + 0.24, cap);
    B.turned({ y0: 0.6, y1: 2.4, most: 0.2, r: (y, a) => ((a * 8) % 1 < 0.3 ? 0.15 : 0.2) }, slate, { cx, cz });
    B.box(cx - 0.24, 2.4, cz - 0.24, cx + 0.24, 2.6, cz + 0.24, cap);
  }
  B.box(-hw, 2.6, -hd, hw, 2.78, hd, (i, j, k) => (j === 27 ? cap(i, j, k) : slate(i, j, k)));
  // The roof: slates in rows, each a little proud of the one under, sagging where one has gone.
  B.fill(-hw, 2.78, -hd, hw, 4.5, hd, (x, y, z, i, j, k) => {
    const h = 1.5 * (1 - Math.abs(x) / hw);
    const row = Math.floor((y - 2.78) / 0.3);
    const step = (y - 2.78 - row * 0.3) / 0.3;
    if (y - 2.78 > h + (1 - step) * 0.1) return null;
    const gable = Math.abs(z) > hd - 0.18;
    if (!gable && Math.abs(z) > hd - 0.05) return null;
    if (gable) return y - 2.78 > h - 0.16 ? cap(i, j, k) : brick(i + 50, j, 3);
    const tile = Math.floor(k / 4 + (row % 2) * 0.5);
    if (hash3(tile, row, x > 0 ? 1 : 0, 31) > 0.95) return 0x1c1a25;
    return shade(slate(i >> 2, row, tile), step < 0.35 ? 1.3 : (k + (row % 2) * 2) % 4 === 0 ? 0.6 : 0.86 + hash3(tile, row, 2, 31) * 0.24);
  });
  B.box(-0.14, 4.2, -hd, 0.14, 4.42, hd, (i, j, k) => (k % 6 < 2 ? cap(i, j, k) : slate(i, j, k)));
  // Both gables have a barred door with light behind the bars, so neither side of the ring has the better view.
  for (const s of [-1, 1]) {
    const face = s * (hd - 0.2);
    const span = (a, b) => [Math.min(face + s * a, face + s * b), Math.max(face + s * a, face + s * b)];
    const arch = (x, y, w) => (y < 1.6 ? Math.abs(x) < w : Math.hypot(x, (y - 1.6) * 0.8) < w);
    const [z0, z1] = span(-0.3, 0.1);
    B.fill(-0.72, 0.4, z0, 0.72, 2.5, z1, (x, y, z, i, j, k) => (arch(x, y, 0.52) ? -1 : arch(x, y, 0.7) ? cap(i, j, k) : null));
    const [g0, g1] = span(-0.3, -0.2);
    B.fill(-0.52, 0.4, g0, 0.52, 2.3, g1, (x, y) => (arch(x, y, 0.52) ? (y < 0.9 ? 0xa8ffe0 : y < 1.4 ? 0x5fe0b0 : 0x2f9a78) : null), true);
    const [b0, b1] = span(-0.1, 0);
    B.fill(-0.52, 0.4, b0, 0.52, 2.3, b1, (x, y, z, i, j, k) => (arch(x, y, 0.52) && (i % 3 === 0 || j === 9 || j === 15) ? darkIron(i, j, k) : null));
    // A winged skull over the door, urns on the corners, a finial at the peak.
    skull(B, 0, 3.4, s * (hd - 0.1), 0.42, s * Math.PI / 2);
    for (const q of [-1, 1]) {
      B.bend([q * 0.2, 3.36, s * (hd - 0.1)], [q * 0.5, 3.66, s * (hd - 0.08)], [q * 0.8, 3.2, s * (hd - 0.1)], 0.13, 0.06, bone);
      B.turned([[2.78, 0.16], [2.86, 0.09], [3.06, 0.2], [3.24, 0.17], [3.3, 0.08], [3.42, 0.03]], cap, { cx: q * (hw - 0.2), cz: s * (hd - 0.2) });
      candle(B, q * 0.86, 0.4, s * (hd - 0.05), 0.2 + (q > 0 ? 0.1 : 0));
    }
    B.box(-0.07, 4.4, s * (hd - 0.12) - 0.07, 0.07, 5.2, s * (hd - 0.12) + 0.07, cap);
    B.box(-0.26, 4.82, s * (hd - 0.12) - 0.07, 0.26, 4.96, s * (hd - 0.12) + 0.07, cap);
  }
  lichen(B, 21, 0.3);
  return B;
}

/** A tree that has seen too much: split bole, clutching roots, boughs like fingers, and lanterns hung to find it by. */
export function deadtree({ r }, seed = 1) {
  const B = new Block(6.4, 6.6, 6.4, 0.1);
  const bark = grain([0x4c434a, 0x584e54, 0x3e363e], 81, 2, 0.03);
  const skin = (i, j, k, t, d) => shade(bark(i, j >> 1, k), (i * 2 + k * 3 + (j >> 2)) % 6 === 0 && d > 0.1 ? 0.62 : 1.05);
  B.bend([0, 0, 0], [0.42, 1.8, -0.2], [-0.16, 3.7, 0.12], r * 0.62, 0.2, skin, false, 16);
  for (let q = 0; q < 8; q++) {
    const a = (q / 8) * TAU + 0.2;
    B.bend([Math.cos(a) * r * 0.3, 0.8, Math.sin(a) * r * 0.3], [Math.cos(a) * r * 0.75, 0.42, Math.sin(a) * r * 0.75], [Math.cos(a + 0.3) * r * 1.0, 0, Math.sin(a + 0.3) * r * 1.0], 0.2, 0.08, skin);
  }
  // A hollow like a mouth.
  B.fill(-0.3, 1.2, 0, 0.6, 2, 0.8, (x, y) => (Math.hypot((x - 0.16) / 0.17, (y - 1.62) / 0.3) < 1 ? -1 : null));
  B.fill(-0.1, 1.3, -0.1, 0.4, 1.9, 0.06, () => 0x15111a);
  const bough = (from, a, len, up, thick, depth, key) => {
    const bend = (hash3(key, 1, seed, 4) - 0.5) * 1.1;
    const end = [from[0] + Math.cos(a + bend) * len, from[1] + up, from[2] + Math.sin(a + bend) * len];
    const mid = [from[0] + Math.cos(a) * len * 0.72, from[1] + up * 0.16, from[2] + Math.sin(a) * len * 0.72];
    B.bend(from, mid, end, thick, thick * 0.4, skin, false, 8);
    if (!depth) return;
    for (let q = 0; q < 2 + (depth > 1 ? 1 : 0); q++) {
      const t = 0.5 + q * 0.24;
      const p = [0, 1, 2].map((c) => (1 - t) ** 2 * from[c] + 2 * t * (1 - t) * mid[c] + t * t * end[c]);
      bough(p, a + bend + (q % 2 ? 1 : -1) * (0.7 + hash3(key, q, seed, 5) * 0.4), len * 0.5, up * (0.42 + hash3(key, q, seed, 6) * 0.3), thick * 0.5, depth - 1, key * 5 + q + 1);
    }
  };
  for (let q = 0; q < 6; q++) {
    const y = 1.9 + q * 0.32;
    bough([0.16 - q * 0.05, y, -0.06 + q * 0.03], q * 2.3 + seed, 1.75 - q * 0.12, 1.5 + hash3(q, 2, seed, 7) * 0.8, 0.17 - q * 0.012, q < 5 ? 2 : 1, q + 1);
  }
  for (const [x, z, y] of [[1.15, 0.3, 1.75], [-0.95, 0.85, 2.15]]) {
    B.limb([x, y + 0.72, z], [x, 3.4, z], 0.03, 0.03, (i, j, k) => (B.M.has(i, j, k) ? null : j % 3 ? 0x6b5a44 : 0x4a3c2c));
    lantern(B, x, y, z, 0.95);
  }
  // Crows.
  for (const [i, k] of [[0.3, 0.3], [0.62, 0.55]]) {
    const [x, z] = [Math.floor(B.M.sx * i), Math.floor(B.M.sz * k)];
    const j = B.top(x, z);
    if (j < 20) continue;
    const [cx, cy, cz] = [(x + 0.5 - B.cx) * B.v, (j + 1.6) * B.v, (z + 0.5 - B.cz) * B.v];
    B.ball(cx, cy, cz, 0.12, 0.13, 0.2, 0x17141d);
    B.ball(cx, cy + 0.17, cz + 0.14, 0.09, 0.09, 0.09, 0x17141d);
    B.box(cx - 0.03, cy + 0.12, cz + 0.2, cx + 0.05, cy + 0.2, cz + 0.32, 0xc09a3c);
  }
  return B;
}

/** A grave: its owner in stone along the lid, and the headstone that says who. Three kinds of stone, told apart by `seed`. */
export function tomb({ hw, hd }, seed = 1) {
  const B = new Block(hw * 2 + 0.1, 2.5, hd * 2 + 0.1, 0.08);
  B.box(-hw, 0, -hd, hw, 0.2, hd, slate);
  B.fill(-hw + 0.08, 0.2, -hd + 0.36, hw - 0.08, 0.72, hd - 0.08, (x, y, z, i, j, k) => {
    // Panels cut into the sides, a light in one of the cracks.
    const side = Math.abs(x) > hw - 0.17;
    const u = (((z + 9) / 0.56) % 1) - 0.5;
    if (side && Math.abs(u) < 0.36 && y > 0.3 && y < 0.62) return Math.abs(x) > hw - 0.13 ? null : Math.abs(u) < 0.06 || Math.abs(y - 0.5) < 0.05 ? cap(i, j, k) : shade(slate(i, j, k), 0.6);
    return slate(i, j, k);
  });
  B.box(-hw, 0.72, -hd + 0.28, hw, 0.84, hd, cap);
  // The effigy: a hunter lying with a sword on their breast, a hound at their feet.
  const effigy = (i, j, k) => shade(slate(i, j, k), 1.46);
  B.limb([0, 0.9, -hd + 0.95], [0, 0.9, hd - 0.62], 0.25, 0.17, effigy);
  B.ball(0, 1.0, -hd + 0.66, 0.16, 0.16, 0.18, effigy);
  B.box(-0.28, 0.84, -hd + 0.48, 0.28, 0.94, -hd + 0.86, cap);
  B.box(-0.04, 1.06, -hd + 0.98, 0.05, 1.17, hd - 0.74, (i, j, k) => shade(slate(i, j, k), 1.75));
  B.box(-0.2, 1.06, -hd + 1.12, 0.2, 1.17, -hd + 1.22, (i, j, k) => shade(slate(i, j, k), 1.75));
  B.ball(0, 0.95, hd - 0.32, 0.22, 0.14, 0.15, effigy);
  // The headstone, back against the end of it.
  const kind = seed % 3;
  B.fill(-hw, 0.2, -hd, hw, 2.4, -hd + 0.3, (x, y, z, i, j, k) => {
    const u = Math.abs(x);
    const w = hw - 0.06;
    const tall = kind === 0 ? 1.55 + Math.sqrt(Math.max(0, 0.42 - x * x)) * 0.9 : kind === 1 ? 2.2 - u * 0.75 : 1.86 + (u < 0.24 ? 0.32 : u > w - 0.16 ? 0.16 : 0);
    if (u > w || y > tall) return null;
    const rim = u > w - 0.1 || y > tall - 0.12;
    if (!rim && z > -hd + 0.22) return null;
    // A crack across one corner, letters in rows, and a sign over them.
    if (Math.abs(y - 1.72 + x * 0.9) < 0.035 && x > 0.1) return 0x1a1822;
    const line = !rim && y > 0.95 && y < 1.32 && Math.floor(y / 0.08) % 2 === 0 && u < 0.42 && hash3(i >> 1, j, 0, seed) > 0.3;
    return line ? 0x23212d : rim ? cap(i, j, k) : slate(i, j, k);
  });
  if (kind === 1) skull(B, 0, 1.56, -hd + 0.24, 0.3, Math.PI / 2);
  else { B.box(-0.05, 1.42, -hd + 0.16, 0.05, 1.86, -hd + 0.32, bone); B.box(-0.17, 1.62, -hd + 0.16, 0.17, 1.72, -hd + 0.32, bone); }
  candle(B, -hw + 0.16, 0.84, -hd + 0.44, 0.24);
  candle(B, hw - 0.16, 0.84, -hd + 0.4, 0.14);
  candle(B, hw - 0.18, 0.84, hd - 0.16, 0.18);
  lichen(B, seed + 30, 0.3);
  return B;
}

/** Railings between stone posts, one length bent where somebody got out. */
export function fence({ hw, hd }) {
  const B = new Block(hw * 2 + 0.5, 2.1, hd * 2 + 0.2, 0.08);
  B.box(-hw, 0, -0.22, hw, 0.22, 0.22, (i, j, k) => brick(i, j + 2, 1));
  for (const y of [0.42, 1.14]) B.box(-hw, y, -0.05, hw, y + 0.08, 0.05, darkIron);
  let q = 0;
  for (let x = -hw + 0.3; x < hw - 0.2; x += 0.24, q++) {
    const bent = q > 9 && q < 13 ? (q - 11) * 0.12 : 0;
    const tall = 1.42 - Math.abs(bent) * 0.8;
    B.limb([x, 0.2, 0], [x + bent, tall, bent * 0.8], 0.035, 0.035, darkIron);
    B.box(x + bent - 0.07, tall, bent * 0.8 - 0.04, x + bent + 0.09, tall + 0.09, bent * 0.8 + 0.05, darkIron);
    B.box(x + bent - 0.03, tall + 0.08, bent * 0.8 - 0.03, x + bent + 0.05, tall + 0.24, bent * 0.8 + 0.05, 0x9aa2b0);
  }
  for (const x of [-hw + 0.02, 0, hw - 0.02]) {
    B.box(x - 0.2, 0, -0.26, x + 0.2, 1.3, 0.26, (i, j, k) => brick(i, j, k > B.cz ? 1 : 2));
    B.box(x - 0.26, 1.3, -0.32, x + 0.26, 1.42, 0.32, cap);
    if (x) B.turned([[1.42, 0.2], [1.8, 0.03]], cap, { cx: x });
    else { skull(B, 0, 1.68, 0.02, 0.42, Math.PI / 2); skull(B, 0, 1.68, -0.02, 0.42, -Math.PI / 2); }
  }
  lichen(B, 40, 0.3);
  return B;
}
