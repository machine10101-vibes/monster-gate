import { hash3 } from '../engine/voxel.js';
import { forge, met, tone, blend, lerp, prof } from './forgeKit.js';
import { wrapT } from './forgedBeasts.js';
import { HOUSE, at, cell } from './grandHouse.js';
import { TAU, both, round, drip } from './grandParts.js';
import { stood } from './materialsPitTomb.js';

/**
 * Catalog, bag, Exchange and ground models of what the ten monsters of Castle Hollowmere and the Loomdeep leave behind
 * (src/data/grandGear.js), in the fine grain and the colours of what is made from them (grandHouse.js). Sculpted
 * standing, as the parts from the Hellmaw and the Tomb of Riddles are (materialsPitTomb.js).
 */

/**
 * A curved plate standing on its edge: `w(v)` half wide at v of the way up (0 to 1), `h` tall, bowed `bow` toward the
 * front at the middle and `lean` at the top. paint(x, z, side, v, front) is given the distance in from its side.
 */
function shell(f, w, h, bow, lean, paint, { thick = 1.5, z0 = 0.6 } = {}) {
  let m = 0;
  for (let i = 0; i <= 20; i++) m = Math.max(m, w(i / 20));
  f.fill(-m, -bow - Math.abs(lean) - 3, z0, m, bow + Math.abs(lean) + 3, z0 + h, (x, y, z) => {
    const v = (z - z0) / h, side = w(v) - Math.abs(x);
    if (v < 0 || v > 1 || side < 0) return null;
    const s = y + (1 - (x / m) ** 2) * bow * Math.sin(Math.PI * (0.15 + v * 0.7)) - lean * v, t = thick * Math.min(1, side / 1.6 + 0.35);
    return Math.abs(s) > t ? null : paint(x, z, side, v, s < 0);
  });
}
/** A sheet of hide or cloth hung a little loose. */
function sheet(f, w, z0, z1, wave, paint, thick = 1) {
  f.fill(-w - 2, -8, z0 - 3, w + 2, 8, z1 + 1, (x, y, z) => { const s = Math.sin(x * 0.3 + z * 0.09) * wave + Math.sin(z * 0.24) * wave * 0.6; return Math.abs(y - s) > thick ? null : paint(x, z, y < s - 0.1); });
}

/* ------------------------------ Castle Hollowmere ------------------------------ */

/** A strip of black hide, a line across it where the collar was. */
function kennelpelt() {
  const f = forge({ K: 1.8, x: 17, y: 9, z: [-4, 46] }), H = HOUSE.grimmaul;
  const lock = (x, z) => { const c = Math.floor(x / 1.9), n = hash3(c, 0, 5, 77) * 5.2; return wrapT(z + n, 5.2) / 5.2; };
  f.fill(-15, -6, -1, 15, 6, 44, (x, y, z) => {
    const edge = hash3(Math.floor(x / 1.9), 0, 1, 90) * 3.4, w = 10.6 + Math.sin(z * 0.2) * 1.5 + hash3(0, 0, Math.floor(z / 2.6), 91) * 2.2, s = Math.sin(x * 0.3 + z * 0.1) * 1.2;
    if (Math.abs(x) > w || z < 1.4 + edge || z > 42 - edge * 0.5) return null;
    const scar = Math.abs(z - 27 + Math.sin(x * 0.3) * 0.8) < 2.1, up = scar ? 0.9 : 1.4 + (1 - lock(x, z)) * 1.5;
    if (y > s + 1 || y < s - up) return null;
    if (y > s + 0.2) return tone(0x9a6a58, 0.9 + cell(x, z, 2) * 0.2);
    if (scar) return wrapT(x, 4.4) < 1.4 ? 0x7a2430 : tone(0x8a6a60, 0.9 + cell(x, z, 1.4) * 0.2);
    return Math.abs(x) < 2.6 && hash3(Math.floor(x / 1.9), Math.floor(z / 3), 0, 92) > 0.4 ? H.soft[1] : H.soften(x, z, 1.1);
  });
  return stood(f.done(), 1.2);
}
/** Scored all down one side from biting chain. */
function kennelfang() {
  const f = forge({ K: 2.1, x: [-13, 15], y: 9, z: [-2, 45] }), H = HOUSE.grimmaul;
  f.tube([[-4, 0, 7], [4, 0, 17], [5, 0, 30], [-4, 0, 43]], prof([0, 6.2], [0.4, 5], [0.8, 2.4], [1, 0.3]), (t, q, x, y, z, side) => {
    if (side < -2 && t > 0.16 && t < 0.74 && Math.abs(wrapT(z + x * 0.5, 4.6) - 1) < 0.5) return H.bone[0];
    return t < 0.2 ? H.bone[1] : tone(blend(H.bone[1], H.bone[3], (t - 0.2) * 1.8), 0.94 + cell(side * 2, z, 2.4) * 0.12);
  }, { flat: 0.8 });
  f.tube([[-8.4, 0, 1.4], [-7, 0, 3.6], [-3.6, 0, 8.6]], [5.4, 6.6], (t, q, x, y, z) => (t > 0.86 ? H.extra[2] : tone(H.extra[1], 0.86 + cell(x + y, z, 1.8) * 0.3)), { flat: 0.86 });
  return stood(f.done(), 1.2);
}
/** Wiping it dry makes no difference. */
function weepingstone() {
  const f = forge({ K: 1.6, x: 18, y: 15, z: [-1, 32] }), H = HOUSE.vorgrath;
  const run = (x) => [[-6.4, 0.9], [-1, 1.3], [5.6, 1]].some(([a, w], i) => Math.abs(x - a - Math.sin(x + i) * 0.2) < w);
  f.block(0, 0, 13.6, 14, 10.4, 13, (x, y, z, e) => {
    const chip = cell(x + y, z + y, 3.4, 93);
    if (e < 1.2 && chip > 0.72) return null;
    if (y < -9 && run(x + Math.sin(z * 0.5) * 0.7) && z < 22) return H.fire(0.5 + hash3(Math.floor(x), 0, Math.floor(z / 1.6), 94) * 0.5);
    const top = z > 24.6 && cell(x, y, 3.4, 95) > 0.34;
    return top || (e < 1.6 && chip < 0.2) ? at(H.soft, 0.4 + cell(x, z + y, 1.4) * 0.4) : H.plate(x + 40 + (Math.abs(x) > 12.6 ? y : 0), z + 5.2, y < -9 ? 1.05 : 0.95);
  }, 1.6);
  // The eye in the face of it, and what it has cried.
  f.orb(-1, -10, 20, 4.4, 1.8, 3, (dx, dy, dz) => (Math.hypot(dx, dz) > 0.82 ? at(H.hard, 0.8) : Math.abs(dx) < 0.16 ? 0x0c1424 : H.fire(1 - Math.hypot(dx, dz) * 0.7)));
  f.fill(-13, -15, 0, 10, -8, 1.6, (x, y) => (Math.hypot((x + 1.4) / 9.4, (y + 11.4) / 3.2) < 1 ? H.fire(0.5 + cell(x, y, 1.6) * 0.4) : null));
  return stood(f.done(), 1.05);
}
/** The mason did the first hand's breadth. */
function gargoylehorn() {
  const f = forge({ K: 1.9, x: [-18, 20], y: 9, z: [-1, 42] }), H = HOUSE.vorgrath;
  const P = [[-9, 0, 5], [2, 0, 10], [10, 0, 20], [6, 0, 33], [-6, 0, 37], [-13, 0, 29], [-8, 0, 22]];
  f.tube(P, prof([0, 7], [0.3, 5.8], [0.7, 3.4], [1, 0.4]), (t, q, x, y, z, side) => {
    if (t < 0.24) return Math.abs(wrapT(x * 0.8 + z * 0.4 + y * 0.3, 2.4) - 0.5) < 0.42 ? at(H.hard, 0.85) : at(H.hard, 0.5);
    return tone(at(H.hard, 0.34 + t * 0.5), wrapT(t * 15, 1) < 0.2 ? 0.7 : side > 0 ? 1.06 : 0.96);
  }, { flat: 0.84 });
  f.orb(-11, 0, 4, 7.4, 6.6, 4, (dx, dy, dz, x, y, z) => (cell(x, z + y, 2.2, 96) > 0.5 ? at(H.soft, 0.5) : H.plate(x, z)));
  for (const [x, z] of [[-4, 12.6], [4.4, 17]]) f.orb(x, -4.4, z, 1.5, 1.4, 1.2, at(H.soft, 0.6));
  return stood(f.done(), 1.2);
}
/** Three squares that do not match. */
function stitchedhide() {
  const f = forge({ K: 1.8, x: 19, y: 8, z: [-2, 38] }), H = HOUSE.patchwork;
  const skins = [[0x64786a, 0x849a8a, 0x48584e], [0x7e5c64, 0x9e7a80, 0x5e424a], [0x56647e, 0x74849e, 0x3c485e]];
  sheet(f, 17, 1, 36, 1.4, (x, z, front) => {
    const a = z > 18.5 + Math.sin(x * 0.4) * 0.8 ? (x < 1.4 + Math.sin(z * 0.5) ? 0 : 1) : 2;
    const w = a === 2 ? 14.6 - Math.abs(z - 9) * 0.1 : a ? 16 : 15.4, hz = a === 2 ? 2 + cell(x, 0, 3, 97) : 35 - cell(x, 0, 4, 98) * 2 - (a ? 2 : 0);
    if (Math.abs(x) > w - cell(0, z, 3, 99) || (a === 2 ? z < hz : z > hz)) return null;
    if (!front) return 0xb89a8a;
    const seamZ = Math.abs(z - 18.5 - Math.sin(x * 0.4) * 0.8), seamX = a === 2 ? 9 : Math.abs(x - 1.4 - Math.sin(z * 0.5));
    if (Math.min(seamZ, seamX) < 0.5) return 0x14100e;
    if ((seamZ < 2.2 && wrapT(x, 3.4) < 1) || (seamX < 2.2 && wrapT(z, 3.4) < 1)) return 0x1c1410;
    const [m, h, l] = skins[a], n = cell(x, z, 2.7, 9);
    return n > 0.72 ? h : n < 0.2 ? l : m;
  });
  // The cords stand proud of it, and the needle's end hangs.
  f.tube([[13, -3, 19], [15.4, -4, 14], [13.6, -3, 9], [15, -3, 4]], 0.5, 0x2a1e18);
  both((k) => f.orb(k * 12.6, -1, 31.6, 1.8, 2.6, 1.8, (dx, dy, dz) => H.trimT(dx + dz < -0.2 ? 0.8 : 1.1)));
  return stood(f.done(), 1.1);
}
/** A spark still walks up it whenever there is weather. */
function stormrod() {
  const f = forge({ K: 2, x: 14, y: 12, z: [-1, 56] }), H = HOUSE.patchwork, cu = (k) => met(tone(0xc07c40, k));
  f.lathe(0, 3.4, (z) => 9 - z * 0.3, (z, a, q, x, y) => (z > 2.6 && Math.abs(Math.hypot(x, y) - 6.8) < 0.8 && wrapT(a * 1.28, 1) < 0.3 ? H.trimT() : H.plate(x + y, z)), { sides: 8 });
  for (const z0 of [3.4, 15]) f.lathe(z0, z0 + 10.4, (z) => { const v = wrapT(z - z0, 3.4) / 3.4; return 3.2 + Math.sin(v * Math.PI) * 2.6; }, (z, a, q) => (wrapT(z - z0, 3.4) < 0.5 ? 0xa8b0b8 : wrapT(a + 1.8, TAU) < 0.8 ? 0xffffff : 0xe2e8ea));
  f.lathe(2, 49, 1.7, (z) => cu(wrapT(z, 6) < 0.6 ? 0.74 : 1.02));
  for (const z of [14.2, 26.4]) f.lathe(z - 0.8, z + 1.2, 3.4, cu(0.86));
  f.orb(0, 0, 50.4, 3, 3, 3, (dx, dy, dz) => cu(1.05 + dz * 0.25));
  for (const [s, h0] of [[0, 0], [2.6, 0.5]]) { let p = [Math.cos(s) * 5, Math.sin(s) * 5, 29 + h0 * 8]; for (let i = 1; i < 7; i++) { const a = s + i * 1.05, r = 5.4 - i * 0.25 + (i % 2) * 1.8, n = [Math.cos(a) * r, Math.sin(a) * r, 29 + h0 * 8 + i * 3]; f.tube([p, n], 0.5, H.fire(i % 2 ? 1 : 0.7), { curve: false }); p = n; } f.tube([p, [0, 0, 50]], 0.44, H.fire(0.8), { curve: false }); }
  return stood(f.done(), 1.35);
}

/* ------------------------------ the Loomdeep ------------------------------ */

/** Something very small is caught in the third band. */
function amberchitin() {
  const f = forge({ K: 1.8, x: 18, y: 12, z: [-1, 40] }), H = HOUSE.khezzik;
  shell(f, prof([0, 12], [0.55, 15.4], [0.9, 10], [1, 6]), 36, 6, 2, (x, z, side, v, front) => {
    const b = wrapT(z + Math.cos(x * 0.2) * 2.4, 7), row = Math.floor((z + Math.cos(x * 0.2) * 2.4) / 7);
    if (!front) return tone(H.hard[1], 0.9 + cell(x, z, 2) * 0.2);
    if (side < 1) return H.hard[4];
    if (b < 2.4) { const e = Math.hypot((x - 4) / 1.9, (b - 1.2) * 1.1); return row === 2 && e < 1 ? 0x2a1408 : H.fire(b < 0.5 || b > 1.9 ? 0.4 : 0.8); }
    return tone(at(H.hard, 0.3 + (b / 7) * 0.4), cell(x, z, 1.9, 5) < 0.12 ? 0.76 : 1);
  });
  both((k) => f.tube([[k * 12.4, 0, 8], [k * 15.6, 0, 11], [k * 16.6, -1, 15.4]], [1.7, 0.3], H.tusk));
  return stood(f.done(), 1.15);
}
/** Do not warm it. */
function amberbarb() {
  const f = forge({ K: 2, x: [-15, 17], y: 10, z: [-1, 46] }), H = HOUSE.khezzik;
  f.orb(-5, 0, 9, 8, 7, 8.6, (dx, dy, dz, x, y, z) => { const v = wrapT(z + dx * 2, 4.4); return v < 0.8 ? H.fire(0.6) : tone(at(H.hard, 0.35 + v * 0.1), 1); });
  f.tube([[-3, 0, 14], [6, 0, 21], [10, 0, 31], [4, 0, 41], [-7, 0, 43]], prof([0, 5.4], [0.4, 4], [0.8, 1.8], [1, 0.3]), (t, q, x, y, z, side) => (Math.abs(side) < 0.7 && t > 0.1 && t < 0.86 && y < 0 ? H.fire(0.85) : t > 0.8 ? H.bone[3] : tone(blend(H.bone[0], H.bone[2], t * 1.2), wrapT(t * 8, 1) < 0.14 ? 0.7 : 1)));
  for (const [x, z] of [[9.4, 22], [13, 30]]) f.tube([[x - 2, 0, z], [x + 2.2, 0, z + 0.6], [x + 4, 0, z - 1.8]], [1.2, 0.2], H.tusk);
  f.orb(-8.4, 0, 40.4, 1.9, 1.8, 2.5, (dx, dy, dz) => H.fire(dx < -0.1 && dz > 0.1 ? 1 : 0.72));
  f.orb(-9, 0, 2, 4.4, 4.6, 2.8, (dx, dy, dz, x, y, z) => H.plate(x, z));
  return stood(f.done(), 1.2);
}
/** Held against white flowers it is very hard to see. */
function palechitin() {
  const f = forge({ K: 1.8, x: 16, y: 12, z: [-1, 42] }), H = HOUSE.siccara;
  shell(f, prof([0, 3], [0.3, 11], [0.62, 13.4], [0.86, 9], [1, 0.6]), 39, 5, 4, (x, z, side, v, front) => {
    if (side < 1.3) return at(H.soft, 0.35);
    if (Math.abs(x) < 0.5) return at(H.soft, 0.5);
    const vein = Math.abs(wrapT(z * 0.34 - Math.abs(x) * 0.5, 2) - 1) < 0.14;
    return !front ? at(H.soft, 0.7) : vein ? at(H.soft, 0.72) : blend(0xfffaf2, H.soft[3], Math.max(0, 1 - side / 7) * 0.8 + (v < 0.2 ? 0.3 : 0));
  }, { thick: 1.3 });
  f.orb(0, 0.4, 2.6, 4.2, 3.6, 2.8, (dx, dy, dz) => at(H.hard, 0.6 + dz * 0.3));
  for (const [x, z] of [[-7, 20], [6, 27], [2, 13]]) f.orb(x, -5.6, z, 1.1, 0.9, 1.1, H.fire(0.9));
  return stood(f.done(), 1.2);
}
/** It wants to close on whatever is holding it. */
function reapingclaw() {
  const f = forge({ K: 1.9, x: [-18, 18], y: 9, z: [-1, 50] }), H = HOUSE.siccara;
  const P = [[-6, 0, 8], [6, 0, 16], [11, 0, 28], [5, 0, 40], [-10, 0, 47]], w = prof([0, 4.6], [0.5, 4], [1, 0.4]);
  f.tube(P, w, (t, q, x, y, z, side) => (t > 0.86 ? H.soft[1] : side > 2.4 ? 0xffffff : side < -2 ? H.soft[3] : Math.abs(side) < 0.5 ? H.fire(0.7) : tone(at(H.hard, 0.6 + t * 0.35), wrapT(t * 9, 1) < 0.1 ? 0.84 : 1)), { flat: 0.6 });
  for (let i = 0; i < 9; i++) { const t = 0.14 + i * 0.09, k = t * 4, j = Math.min(3, Math.floor(k)), p = [lerp(P[j][0], P[j + 1][0], k - j), lerp(P[j][2], P[j + 1][2], k - j)], d = [P[j + 1][0] - P[j][0], P[j + 1][2] - P[j][2]], l = Math.hypot(...d), n = [-d[1] / l, d[0] / l], s = i % 2 ? 4.2 : 6; f.tube([[p[0] + n[0] * 2, 0, p[1] + n[1] * 2], [p[0] + n[0] * (3.4 + s), 0, p[1] + n[1] * (3.4 + s)]], [1.5, 0.2], (q) => (q > 0.6 ? H.soft[1] : H.soft[2]), { curve: false }); }
  f.orb(-8, 0, 6.4, 6.4, 5, 6, (dx, dy, dz, x, y, z) => H.plate(x, z));
  f.orb(-8, -4.4, 7, 2.2, 1.4, 2.2, H.fire(0.85));
  return stood(f.done(), 1.25);
}
/** It hums if you hold it to your teeth. */
function hornetplate() {
  const f = forge({ K: 1.8, x: 19, y: 12, z: [-1, 34] }), H = HOUSE.vesskir;
  shell(f, prof([0, 15], [0.6, 17], [0.94, 12.4], [1, 9]), 31, 7, 1, (x, z, side, v, front) => {
    const b = wrapT(z + Math.cos(x * 0.18) * 2.8, 10);
    if (!front) return tone(H.hard[1], 0.9 + cell(x, z, 2) * 0.2);
    if (side < 0.9) return H.hard[4];
    if (b < 0.7 || Math.abs(b - 5) < 0.4) return H.hard[0];
    return b < 5 ? tone(H.soft[b < 1.7 ? 4 : 3], cell(x, z, 2.4) > 0.8 ? 0.9 : 1) : tone(H.hard[2], b > 8.6 ? 1.5 : 1);
  });
  for (const x of [-9, 0, 9]) f.orb(x, -7 + Math.abs(x) * 0.24, 17, 1.3, 1, 1.3, H.fire(0.8));
  return stood(f.done(), 1.1);
}
/** Barbed all the way up and hollow all the way down. */
function matriarchsting() {
  const f = forge({ K: 2, x: 14, y: 11, z: [-1, 60] }), H = HOUSE.vesskir;
  f.lathe(8, 57, prof([8, 4.6], [30, 3.2], [57, 0.3]), (z, a, q, x, y) => (Math.abs(x) < 0.8 && y < 0 && z < 50 ? H.fire(0.95 - wrapT(z, 5) * 0.05) : tone(z > 48 ? 0xfff0a8 : at(H.hard, 0.3 + z * 0.007), wrapT(z, 8) < 0.7 ? 0.7 : 1)));
  for (let i = 0; i < 5; i++) both((k) => { const z = 18 + i * 7.4, r = 4 - i * 0.5; f.tube([[k * r * 0.7, 0, z + 2], [k * (r + 3.4 - i * 0.3), 0, z], [k * (r + 4.6 - i * 0.4), 0, z - 3.4]], [1.4, 0.2], (t) => (t > 0.6 ? 0xfff0a8 : H.soft[2])); });
  f.orb(0, 0, 6, 7.4, 6.8, 6, (dx, dy, dz, x, y, z) => (wrapT(z, 4) < 2 ? H.soft[3] : H.hard[2]));
  both((k) => f.tube([[k * 5, 0, 5], [k * 9, 0, 7], [k * 10.4, 0, 11.4]], [1.6, 0.3], H.hard[3]));
  drip(f, H, 1.4, -2, 30, 4, 0.8, 0.9);
  return stood(f.done(), 1.4);
}
/** They settle toward the light, whichever way the light is. */
function moondust() {
  const f = forge({ K: 2, x: 13, y: 13, z: [-1, 34] }), H = HOUSE.lumivane;
  f.lathe(0, 24, prof([0, 7.6], [2, 9.6], [17, 9.6], [21, 6.6], [24, 7]), (z, a, q, x, y) => {
    const top = 10 + x * 0.46 + Math.sin(x * 0.7) * 0.5, n = cell(x + y * 2, z, 1.4, 12);
    if (z < 1.4) return H.trimT();
    if (z < top) return n > 0.84 ? H.fire(1) : H.fire(0.42 + n * 0.3);
    if (n > 0.95) return H.fire(0.9);
    return wrapT(a + 2.2, TAU) < 0.34 ? 0xffffff : 0x9aa4cc;
  });
  f.lathe(23.4, 25, 7.6, H.trimT());
  f.lathe(25, 29, prof([25, 7.6], [27, 6.4], [29, 2.4]), (z, a) => at(H.soft, wrapT(a * 2.6, 1) < 0.4 ? 0.4 : 0.74));
  f.lathe(20.4, 22, 7.8, (z, a) => (wrapT(a * 3 + z, 1) < 0.5 ? H.extra[2] : H.extra[1]));
  // A label with the moon on it.
  f.fill(-4.4, -10.4, 12.4, 4.4, -7, 20, (x, y, z) => { const r = Math.hypot(x, y); if (r > 10.1 || r < 9 || z > 19.4 || z < 13) return null; const m = Math.hypot(x, z - 16.2), k = Math.hypot(x - 1.2, z - 16.6); return m < 2.4 && k > 2 ? H.extra[0] : 0xf4f0e0; });
  return stood(f.done(), 1.05);
}
/** It points at the nearest lamp. */
function moonfeeler() {
  const f = forge({ K: 1.9, x: [-16, 26], y: 7, z: [-1, 58] }), H = HOUSE.lumivane;
  const at2 = (t) => [-6 + t * 4 + t ** 3 * 18, 2 + Math.sin(t * 1.5) * 50];
  const P = Array.from({ length: 9 }, (_, i) => { const p = at2(i / 8); return [p[0], 0, p[1]]; });
  f.tube(P, [1.6, 0.5], (t) => at(H.soft, 0.96 - (wrapT(t * 22, 1) < 0.24 ? 0.4 : 0)));
  for (let i = 2; i < 30; i++) {
    const t = i / 30, p = at2(t), q = at2(t + 0.02), d = [q[0] - p[0], q[1] - p[1]], l = Math.hypot(...d), len = 12 * Math.sin(Math.PI * Math.min(1, t * 0.9 + 0.08)) ** 0.8;
    both((k) => { const n = [(d[1] / l) * k, (-d[0] / l) * k]; f.tube([[p[0], 0, p[1]], [p[0] + n[0] * len * 0.6 + (d[0] / l) * len * 0.3, 0, p[1] + n[1] * len * 0.6 + (d[1] / l) * len * 0.3], [p[0] + n[0] * len + (d[0] / l) * len * 0.8, 0, p[1] + n[1] * len + (d[1] / l) * len * 0.8]], [0.74, 0.3], (s) => (s > 0.86 ? H.fire(0.95) : at(H.soft, 0.7 + s * 0.3))); });
  }
  f.orb(-6, 0, 2.6, 3.8, 3.6, 3, (dx, dy, dz) => at(H.soft, 0.5 + dz * 0.3));
  return stood(f.done(), 1.35);
}
/** Damp, and very strong. */
function birthsilk() {
  const f = forge({ K: 1.7, x: 21, y: 13, z: [-1, 26] }), H = HOUSE.omm;
  // Folded back and forth on itself, the last fold hanging over the front.
  for (let i = 0; i < 5; i++) f.block(Math.sin(i * 2.1) * 1, 0, 2.2 + i * 3.7, 16.4 - i * 0.5, 9.4, 1.95, (x, y, z, e) => {
    const lip = Math.abs(x) > 14.2 - i * 0.5;
    return lip ? H.soft[wrapT(z, 1.2) < 0.5 ? 3 : 4] : i % 2 ? tone(at(H.hard, 0.9), 0.94 + cell(x, z, 3) * 0.08) : H.soften(x * 1.4, z * 2 + i * 7 + y, 1);
  }, 2.2);
  f.fill(-6, -13, 0, 9, -8, 21, (x, y, z) => { const s = -10.4 - Math.sin(z * 0.5) * 0.5 - (20 - z) * 0.05, w = 6.6 - cell(0, z, 3) * 0.6; if (Math.abs(x - 1.4) > w || Math.abs(y - s) > 0.9 || z < 3 + Math.abs(x) * 0.2) return null; return Math.abs(x - 1.4) > w - 1 ? H.soft[2] : H.soften(x * 1.2, z * 1.6, 1.02); });
  f.tube([[-16, -5, 15], [-4, -11, 13], [8, -11, 12], [16, -5, 11]], 1, (t) => (wrapT(t * 16, 1) < 0.4 ? H.soft[2] : H.soft[1]));
  for (const [x, z, l] of [[-10, 8, 4], [12, 12, 6]]) drip(f, H, x, -9.8, z, l, 0.9, 0.72);
  return stood(f.done(), 1.05);
}
/** There are a great many of them. */
function milktooth() {
  const f = forge({ K: 2, x: 18, y: 10, z: [-1, 32] }), H = HOUSE.omm;
  const tooth = (x, y, z, s, lean) => {
    f.orb(x + lean, y, z + 14 * s, 6 * s, 5 * s, 6 * s, (dx, dy, dz) => (dz > 0.62 && Math.hypot(dx, dy) < 0.34 ? H.bone[1] : dx < -0.2 && dz > 0.1 && dz < 0.6 && dy < 0 ? 0xffffff : H.bone[2]), 3);
    for (const [a, b] of [[-3, 0], [3, 0]]) f.tube([[x + lean + a * s * 0.8, y + b, z + 11 * s], [x + a * s * 1.1, y + b, z + 5 * s], [x + a * s * 0.7, y + b, z]], [2.7 * s, 0.6 * s], (t) => blend(H.bone[2], H.soft[3], t * 1.1 - 0.2));
    f.lathe(z + 8.6 * s, z + 10.2 * s, 4.6 * s, (q, a) => (wrapT(a * 2, 1) < 0.3 ? H.soft[2] : H.soft[3]), { cx: x + lean * 0.8, cy: y, flat: 0.8 });
  };
  tooth(0, 0, 4, 1.3, 0); tooth(-11, 1.4, 1, 0.8, -1); tooth(11, 0.6, 1, 0.94, 1.2);
  f.orb(0, 0, 1.6, 15, 6.4, 2.6, (dx, dy, dz, x, y) => tone(H.soft[2], 0.86 + cell(x, y, 2) * 0.26));
  drip(f, H, 3.4, -6, 5, 3, 0.8, 0.8);
  return stood(f.done(), 1.05);
}
/** Cut to slide under the ring in front of it. */
function centiplate() {
  const f = forge({ K: 1.8, x: 21, y: 12, z: [-1, 34] }), H = HOUSE.skolath;
  shell(f, prof([0, 14.6], [0.7, 15.6], [1, 12]), 26, 6.4, 0, (x, z, side, v, front) => {
    if (!front) return H.extra[0];
    if (v > 0.84) return tone(H.extra[1], 0.94 + cell(x, z, 2) * 0.14);
    if (v > 0.79) return H.extra[2];
    if (side < 1.2 || v < 0.06) return H.hard[5];
    return Math.abs(x) < 0.7 ? H.hard[1] : tone(at(H.hard, 0.4 + v * 0.44), cell(x, z, 1.8, 5) < 0.12 ? 0.76 : Math.abs(wrapT(Math.abs(x), 6) - 3) < 0.4 ? 0.88 : 1);
  }, { thick: 1.7 });
  both((k) => { f.tube([[k * 13, 0, 13], [k * 17, 0, 15], [k * 19.4, -1, 9], [k * 17.4, -2, 2.4]], [2, 0.4], (t) => (t > 0.84 ? H.dark : wrapT(t * 3, 1) < 0.14 ? H.soft[1] : H.soft[3])); f.orb(k * 12.4, -1.6, 13, 2.4, 2.4, 2.4, (dx, dy, dz) => (dz > 0.1 ? H.fire(0.8) : H.soft[2])); });
  return stood(f.done(), 1.1);
}
/** Two or three steps before it remembers. */
function centileg() {
  const f = forge({ K: 2, x: [-16, 18], y: 8, z: [-1, 46] }), H = HOUSE.skolath;
  const P = [[-10, 0, 9], [-6, 0, 26], [2, 0, 40], [10, 0, 30], [13, 0, 14], [9, 0, 1]];
  f.tube(P, prof([0, 4.4], [0.3, 3.4], [0.7, 2.5], [1, 0.3]), (t, q, x, y, z, side) => (t > 0.86 ? H.dark : wrapT(t * 5, 1) < 0.1 ? H.hard[2] : tone(blend(H.soft[2], H.soft[4], t), side > 0 ? 1.06 : 0.92)));
  for (const t of [1, 2, 3, 4]) f.orb(P[t][0], 0, P[t][2], 3.9 - t * 0.4, 3.8 - t * 0.4, 3.5 - t * 0.35, (dx, dy, dz) => tone(H.soft[3], 1 + dz * 0.2));
  for (let i = 0; i < 6; i++) { const x = lerp(4, 14, i / 6), z = 38 - i * 4.4; f.tube([[x, 0, z], [x + 4, 0, z + 1.4]], [0.6, 0.2], H.hard[2], { curve: false }); }
  f.orb(-11, 0, 6, 6, 5.4, 6, (dx, dy, dz, x, y, z) => H.plate(x, z));
  return stood(f.done(), 1.2);
}
/** Black until it moves, and silver when it does. */
function starsilk() {
  const f = forge({ K: 1.9, x: 17, y: 10, z: [-1, 48] }), H = HOUSE.ysmera;
  // A hank, twisted once and looped through itself.
  const n = 26;
  for (let k = 0; k < 7; k++) {
    const o = (k / 7) * TAU, pts = Array.from({ length: n + 1 }, (_, i) => { const a = (i / n) * TAU, tw = a * 2 + o, r = 2.5; return [Math.sin(a) * (9.4 + Math.cos(tw) * r), Math.sin(tw) * r, 23 - Math.cos(a) * (18 + Math.cos(tw) * r)]; });
    f.tube(pts, 1.5, (t, q) => (k === 0 ? H.fire(1 - q * 0.4) : k === 3 ? met(H.trim[1]) : wrapT(t * 60 + k, 1) < 0.3 ? H.soft[4] : H.soft[1 + (k % 3)]), { curve: false });
  }
  f.lathe(20, 26, 5.4, (z, a) => (wrapT(z * 0.9 + a / TAU, 1) < 0.3 ? H.trimT() : met(H.hard[2])), { cx: 9.4 });
  for (const [x, z] of [[-9, 34], [-12, 18], [3, 42], [6, 6], [-3, 4]]) f.orb(x, -4, z, 0.9, 0.9, 0.9, H.fire(1));
  f.tube([[9, -4, 20], [12, -5, 14], [10, -4, 8], [13, -4, 2]], 0.5, H.fire(0.95));
  return stood(f.done(), 1.2);
}
/** It gets longer if it is not watched. */
function silverspinneret() {
  const f = forge({ K: 2, x: 16, y: 13, z: [-1, 44] }), H = HOUSE.ysmera;
  f.lathe(0, 29, prof([0, 8.6], [4, 9], [16, 6.2], [26, 3.4], [29, 4.2]), (z, a, q) => (z > 28 && q < 0.6 ? 0x0a080e : wrapT(z, 5) < 0.8 ? met(H.hard[2]) : wrapT(a * 1.28 + z * 0.06, 1) < 0.16 ? met(tone(H.trim[0], 1)) : H.trimT(0.9 + (z / 29) * 0.2)));
  round(5, (c, s) => f.tube([[c * 7, s * 7, 3], [c * 10.4, s * 10.4, 9], [c * 9, s * 9, 17], [c * 6.4, s * 6.4, 21]], [1.9, 0.4], (t) => (t > 0.8 ? H.trimT(1.15) : met(H.hard[3]))), 0.5);
  f.tube([[0, 0, 28], [1, 0, 34], [6, -2, 39], [10, -3, 35], [8, -4, 28], [12, -5, 20], [10, -5, 10], [13, -6, 1]], 0.62, (t) => H.fire(wrapT(t * 12, 1) < 0.5 ? 1 : 0.7));
  f.orb(0, 0, 29.6, 1.8, 1.8, 1.8, H.fire(1));
  return stood(f.done(), 1.15);
}
/** Sharp enough to pass between two threads without touching either. */
function loommotherleg() {
  const f = forge({ K: 1.9, x: [-18, 18], y: 8, z: [-1, 60] }), H = HOUSE.ysmera;
  f.tube([[-12, 0, 40], [-6, 0, 52], [4, 0, 56], [11, 0, 44], [12, 0, 24], [8, 0, 1]], prof([0, 4.2], [0.25, 4.4], [0.6, 2.8], [1, 0.2]), (t, q, x, y, z, side) => (t > 0.9 || [0.2, 0.44, 0.66].some((k) => Math.abs(t - k) < 0.022) ? H.trimT(1.1) : Math.abs(side) < 0.44 && y < 0 && t > 0.24 ? H.fire(0.7) : tone(at(H.hard, 0.36), side > 0 ? 1.3 : 0.94)), { flat: 0.8 });
  for (let i = 0; i < 7; i++) { const z = 42 - i * 5, x = 11.4 + Math.sin(i * 0.5) * 0.6; f.tube([[x + 1, 0, z], [x + 4.6 - i * 0.3, 0, z + 2]], [0.7, 0.2], met(H.trim[1]), { curve: false }); }
  f.orb(-12.6, 0, 38, 5, 4.6, 5, (dx, dy, dz, x, y, z) => (Math.hypot(dx, dz) < 0.34 && dy < 0 ? H.fire(0.95) : H.plate(x, z)));
  f.tube([[-13, -1, 34], [-15, -2, 28], [-12.6, -2, 22], [-14.4, -2, 16]], 0.5, H.fire(0.95));
  return stood(f.done(), 1.4);
}

export const GRAND_PARTS = {
  kennelpelt, kennelfang, weepingstone, gargoylehorn, stitchedhide, stormrod, amberchitin, amberbarb, palechitin, reapingclaw, hornetplate, matriarchsting,
  moondust, moonfeeler, birthsilk, milktooth, centiplate, centileg, starsilk, silverspinneret, loommotherleg,
};
