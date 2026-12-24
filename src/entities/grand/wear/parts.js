import { hash3 } from '../../../engine/voxel.js';
import { forge, lit, met, tone, blend, lerp, prof, line, ease, less, disc, bar, any } from '../../forgeKit.js';
import { O, brass, tarnished, heated, starlight, sunlight, venomlight, rivet as brassRivet, cog, coil, star, wrapT, noise, step } from '../orreryKit.js';
import { C, silver, iron, velvet, wet, rivet as silverRivet, vine, bloom } from '../castleKit.js';

/**
 * What the monsters of the two grand instances leave to be made into something (GRAND_PARTS in src/data/grandGear.js,
 * whose words are the brief of each): as it lies on the ground, in a bag and in the catalogue.
 *
 * Sculpted standing, x across, z up, the front at -y; gearModels.js puts the foot on the ground and makes it the size of
 * the other materials.
 */
const TAU = Math.PI * 2;
const { abs, sin, cos, hypot, atan2, max, min, floor, sqrt, sign } = Math;
/** A run of broken edge: how far in it is bitten at `u`, in units. */
const broken = (u, deep, seed, wide = 3) => { const i = floor(u / wide), k = wrapT(u, wide) / wide; return deep * lerp(hash3(i, 3, 0, seed), hash3(i + 1, 3, 0, seed), k); };

/* ------------------------------ the Starfall Orrery ------------------------------ */

/** One tooth and what it broke away with: bright where it met the next wheel, an elven note cut in the rim. */
function starbrass() {
  const f = forge({ K: 1.9, x: 24, y: 9, z: [-2, 44] });
  // A slice of the wheel's rim, its middle far below; the tooth stands up out of it.
  const rim = (x, z) => hypot(x, z + 40);
  const body = (x, z) => max(rim(x, z) - 61, 45.5 - rim(x, z) + broken(x, 3.4, 31), abs(x) - 17.5 + broken(z, 3.6, 32 + (x > 0)) + (z < 8 ? (8 - z) * 0.25 : 0));
  const tooth = (x, z) => max(abs(x) - lerp(9.4, 5.4, ease(20, 40, z)), 16 - z, z - 40.5);
  f.slab(-20, 0, 20, 42, any(body, tooth), (d) => min(6, 3.4 + d * 1.6), (d, y, x, z, h) => {
    const worn = tooth(x, z) < 0 && z > 23 && abs(x) > lerp(9.4, 5.4, ease(20, 40, z)) - 1.6;
    if (worn || z > 39) return met(O.brassWhite);
    if (d < 1 && rim(x, z) < 49) return met(O.brassLo);
    const r = rim(x, z);
    if (abs(r - 58.4) < 0.5 || abs(r - 50.6) < 0.5) return met(O.brassLo);
    if (r > 51 && r < 58 && abs(y) > h - 1.2) {
      // The note: strokes of elven script, still alight.
      const u = wrapT(atan2(x, z + 40) * 54, 6.2), v = (r - 51.8) / 5.4;
      if (v > 0 && v < 1 && (abs(u - 2 - sin(v * 5) * 1.1) < 0.5 || (abs(v - 0.3) < 0.1 && u > 2 && u < 4.6))) return starlight(0.3 + v * 0.5);
      return met(O.brassDim);
    }
    return d < 1.1 ? met(O.brassHi) : brass(x, y, z, z > 28 ? 1.12 : 1);
  });
  for (const s of [-1, 1]) star(f, 0, s * 5.6, 28, 4.6, { to: [0, s, 0], points: 4, thick: 1.1 });
  for (const x of [-12.4, 12.4]) for (const s of [-1, 1]) brassRivet(f, x, s * 5.8, 9.6, 1.5);
  return f.done({ whole: true });
}

/** A curved pane out of the dome, a strip of its frame still on one side, and other stars in it. */
function starglass() {
  const f = forge({ K: 1.9, x: 24, y: [-10, 10], z: [-2, 46] });
  const at = (x, z) => -6 + ((x * x) + (z - 22) ** 2) * 0.013;
  const figure = [[-9, 11], [-5, 18], [2, 20], [6, 28], [1, 35], [11, 14]];
  const links = [[0, 1], [1, 2], [2, 3], [3, 4], [2, 5]];
  const shape = (x, z) => max(x - 13.4 - broken(z, 2.2, 41, 5) + abs(z - 24) * 0.16, -15.4 - x, z - 41 + (x + 15) * 0.52 + broken(x, 1.6, 42, 4), 1.6 - z + max(0, x - 2) * 0.62 + broken(x, 1.4, 43, 4));
  f.fill(-20, -10, 0, 20, 10, 44, (x, y, z) => {
    const d = -shape(x, z), s = at(x, z);
    if (d < 0 || abs(y - s) > 1.3) return null;
    if (x < -13) return abs(wrapT(z, 9) - 4.5) < 1 ? met(O.brassWhite) : met(x < -14.4 ? O.brassHi : O.brass);
    if (d < 1) return lit(O.nightHi);
    if (d < 1.9) return O.nightHi;
    for (const [a, b] of figure) { const r = hypot(x - a, z - b); if (r < 0.95) return lit(0xffffff); if (r < 1.7) return lit(O.star); }
    for (const [i, j] of links) if (bar(...figure[i], ...figure[j], 0.32)(x, z) < 0) return lit(0x7a9ae0);
    if (noise(x, 0, z, 1.05, 44) > 0.975) return lit(0xbcd2ff);
    // A drift of cloud across it, in three steps.
    const c = sin(x * 0.22 + z * 0.13) + sin(z * 0.31 - x * 0.1);
    return c > 1 ? O.nightMid : c > 0.1 ? O.night : O.nightLo;
  });
  // The frame's foot, bent where it tore away.
  f.tube([[-14.4, at(-14, 0) + 1, 4], [-15.6, at(-14, 0) + 1.6, 0.6], [-18.6, at(-14, 0) + 1, -0.8]], 1.5, met(O.brass));
  for (const z of [6, 15, 24, 33]) brassRivet(f, -14.4, at(-14.4, z) - 1.4, z, 1.2);
  return f.done({ whole: true });
}

/** A plate off the shoulder, thick as a thumb, riveted down one edge, the boiler's colours run through it. */
function bullbrass() {
  const f = forge({ K: 1.8, x: 26, y: [-12, 12], z: [-2, 42] });
  const at = (x, z) => -5 + x * x * 0.022 + (z - 20) ** 2 * 0.006;
  const shape = (x, z) => { const r = 4; const qx = abs(x + 1) - 19 + r + abs(z - 20) * 0.1, qz = abs(z - 20) - 19 + r; return hypot(max(qx, 0), max(qz, 0)) + min(max(qx, qz), 0) - r + (x > 8 && z > 26 ? broken(x + z, 5, 51, 4) * ease(26, 40, z) : 0); };
  f.fill(-24, -12, 0, 24, 12, 41, (x, y, z) => {
    const d = -shape(x, z), s = at(x, z), h = min(2.5, 1.2 + d * 0.8);
    if (d < 0 || abs(y - s) > h) return null;
    if (d < 1.1) return met(O.brassHi);
    if (x < -12.6) return x < -12 && x > -13.2 ? met(O.brassLo) : met(O.brass);
    if (x < -11.8) return met(O.brassLo);
    // Heat runs out from the low corner: blue, plum, straw, then plain brass.
    const h1 = hypot(x + 6, (z - 5) * 0.9) / 34 + sin(x * 0.3 + z * 0.2) * 0.04;
    return h1 < 0.2 ? heated(0.9) : h1 < 0.36 ? heated(0.6) : h1 < 0.47 ? heated(0.35) : h1 < 0.62 ? heated(0.1) : brass(x, y, z, 1.05);
  });
  for (const z of [5, 12.4, 19.8, 27.2, 34.6]) brassRivet(f, -16, at(-16, z) - 2.4, z, 2.1);
  // A crease where a horn was turned aside once.
  f.fill(-2, -12, 20, 12, 0, 34, (x, y, z) => (abs((z - 21) - (x + 1) * 0.9) < 0.6 && y < at(x, z) - 1.5 && x < 11 ? 0 : null));
  return f.done({ whole: true });
}

/** The little furnace, its door shut, breathing through its nose. */
function boilerheart() {
  const f = forge({ K: 1.8, x: 20, y: 16, z: [-1, 44] });
  f.lathe(5, 29, (z) => 13 - (abs(z - 17) / 12) ** 4 * 2.4, (z, a, q, x, y) => {
    if (abs(z - 6.6) < 1 || abs(z - 27.4) < 1) return met(O.brassHi);
    if (q < 0.8) return O.soot;
    if (abs(wrapT(a * 4, TAU) - 3.14) < 0.24) return met(O.brassLo);
    return brass(x, y, z, z > 20 ? 1.1 : 1);
  }, { flat: 0.92 });
  f.lathe(29, 35, (z) => lerp(11, 4.6, ease(29, 35, z)), (z, a, q, x, y) => heated(z < 31 ? 0.1 : 0.6, 1.05), { flat: 0.92 });
  f.lathe(34, 42, (z) => (z > 39.6 ? 5.4 : 3.8), (z) => met(z > 39.6 ? O.copperHi : O.copper));
  f.fill(-3, -3, 40, 3, 3, 42, (x, y) => (hypot(x, y) < 2.8 ? lit(O.ember) : null));
  // The door: a round of iron with a grate in it, and the coals behind.
  f.fill(-9, -15.4, 7, 9, -9, 26, (x, y, z) => {
    const r = hypot(x, z - 16.4);
    if (r > 8.4 || y < -14.4) return null;
    if (r > 6.6) return met(r > 7.6 ? O.brassHi : O.brassMid);
    return wrapT(x + 1.1, 3.3) < 1.1 ? met(O.steelLo) : y < -13 ? 0 : lit(z < 14 ? 0xffd27a : z < 18 ? O.ember : 0xd8481a);
  });
  for (const z of [12, 21]) f.block(-9, -12.6, z, 2.6, 2, 1.3, met(O.brassHi));
  f.tube([[7.6, -14, 14.4], [10.4, -14.6, 16.4], [7.6, -14, 18.4]], 1.1, met(O.brassWhite));
  // Two nostrils above it, and what comes out of them.
  for (const s of [-1, 1]) { f.tube([[s * 3.4, -11, 28.4], [s * 4.4, -14.4, 29]], 1.9, met(O.brass)); f.orb(s * 4.4, -14.6, 29, 1.2, 1, 1.2, lit(O.ember)); }
  for (const [x, y] of [[-8, -7], [8, -7], [-8, 7], [8, 7]]) f.tube([[x * 0.8, y * 0.8, 6.4], [x * 1.2, y * 1.2, 3], [x * 1.3, y * 1.35, 0.6]], [2, 2.4], met(O.brassMid));
  for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; brassRivet(f, cos(a) * 12.4, sin(a) * 11.4, 25, 0.95); }
  return f.done({ whole: true });
}

/** A scale off the pump-house crab: green brass, barnacles, and a ring of numbers for the height of the tide. */
function tideshell() {
  const f = forge({ K: 1.8, x: 24, y: [-13, 9], z: [-1, 42] });
  const R = (a) => 19 + sin(a * 9) * 0.7 - (sin(a) < -0.4 ? (-0.4 - sin(a)) * 5 : 0);
  const at = (r) => 5 - sqrt(max(0, 1 - (r / 23) ** 2)) * 12;
  f.fill(-22, -13, 0, 22, 9, 42, (x, y, z) => {
    const dz = z - 21, r = hypot(x, dz), a = atan2(dz, x), e = R(a), s = at(r);
    if (r > e || abs(y - s) > 1.7) return null;
    if (y > s + 0.6) return O.verdigrisLo;
    if (e - r < 1.3) return met(O.brassHi);
    // The tide gauge: a dark band with a stroke to every hour and a figure between.
    if (r > 11.4 && r < 15.4) {
      const u = wrapT(a * 9.6, TAU * 0.8), v = r - 11.4;
      if (v < 0.6 || v > 3.4) return met(O.brassHi);
      return u < 0.6 ? met(O.brassWhite) : u > 1.8 && u < 3.6 && hash3(floor(a * 12), floor(v * 1.2), 1, 52) > 0.45 ? met(O.brassHi) : O.verdigrisLo;
    }
    if (r < 4.6) return r > 3.6 ? met(O.brassHi) : met(O.brass);
    // Ribs from the middle outward; between them the green has run down from every seam.
    const u = wrapT(a * 5.5 / Math.PI, 1), n = hash3(floor(a * 5.5 / Math.PI), 0, 0, 53);
    if (abs(u - 0.5) < 0.09) return O.verdigrisLo;
    const run = (r > 15.4 ? (r - 15.4) / 4 : (r - 4.6) / 6.8) + sin(u * 9 + n * 6) * 0.14;
    return run > 0.35 + n * 0.5 ? (run > 0.7 + n * 0.3 ? O.verdigrisHi : O.verdigris) : met(u < 0.5 ? O.brassMid : O.brass);
  });
  // Barnacles, crowded along one side of the rim and a few on the other.
  for (let i = 0; i < 17; i++) {
    const h = (k) => hash3(i, k, 0, 54);
    const a = i < 12 ? -0.62 + (i / 11) * 1.9 : 2.5 + (i - 12) * 0.3, r = 18.8 - h(1) * 3.6, q = 1.1 + h(2) * 1.5, x = cos(a) * r, z = 21 + sin(a) * r, y = at(r);
    f.fill(x - q, y - q * 1.6, z - q, x + q, y + 0.6, z + q, (px, py, pz) => {
      const t = (y - py) / (q * 1.6), rr = hypot(px - x, pz - z);
      if (rr > lerp(q, q * 0.5, t)) return null;
      return t > 0.7 && abs(px - x) < q * 0.16 && rr < q * 0.4 ? 0x7a705c : wrapT(atan2(pz - z, px - x) * 1.6, 1) < 0.34 ? 0xa29880 : t > 0.6 ? 0xe2dac2 : 0xc6bca2;
    });
  }
  return f.done({ whole: true });
}

/** A valve with the sea behind it, a quarter turned. */
function tidevalve() {
  const f = forge({ K: 1.9, x: 20, y: 15, z: [-1, 42] });
  const bronze = (x, y, z, k = 1) => tarnished(x, y, z, k);
  f.tube([[-17, 0, 11], [17, 0, 11]], 6, (t, q, x, y, z) => bronze(x, y, z), { curve: false });
  f.orb(0, 0, 11.4, 9.6, 8.6, 9.6, (dx, dy, dz, x, y, z) => (abs(dz) < 0.09 ? met(O.brassHi) : bronze(x, y, z, 1.08)));
  for (const s of [-1, 1]) {
    f.fill(s > 0 ? 13.6 : -18, -9, 1, s > 0 ? 18 : -13.6, 9, 21, (x, y, z) => { const r = hypot(y, z - 11); return r > 9.4 ? null : r < 4.4 && abs(x) > 16.6 ? lit(r < 2.4 ? 0xbfeeff : 0x3f9fc8) : r > 8.4 ? met(O.brassHi) : met(O.brass); });
    for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + 0.3; f.orb(s * 18, cos(a) * 7, 11 + sin(a) * 7, 1.2, 1.2, 1.2, met(O.brassWhite)); }
  }
  f.lathe(19, 31, line([19, 5], [22, 4.4], [22.1, 3], [31, 2.6]), (z) => met(z < 22 ? O.brassHi : wrapT(z, 1.8) < 0.7 ? O.brassLo : O.brassMid));
  // The wheel on top, tipped a little toward whoever holds it.
  f.fill(-13, -13, 28, 13, 13, 37, (x, y, z) => {
    const h = z - 32.6 - y * 0.2, r = hypot(x, y);
    if (abs(h) > 1.7 || r > 12.6) return null;
    const a = atan2(y, x);
    if (r > 9.8) return hypot(r - 11.2, h) < 1.7 ? (abs(wrapT(a * 5, TAU) - 3.14) < 0.5 ? met(O.brassWhite) : met(O.brassHi)) : null;
    return r < 3 ? met(O.brassWhite) : abs(wrapT(a * 5, TAU) - 3.14) < 7 / r && abs(h) < 1 ? met(O.brassMid) : null;
  });
  // It weeps.
  for (const [x, z, r] of [[3.6, 0.6, 1.7], [3.6, 3.4, 1.1]]) f.orb(x, -5.8, z + 1, r, r, r * 1.3, lit(0x9fe0f4));
  f.tube([[3.6, -7, 7], [3.6, -6.4, 3]], 0.7, lit(0x6fc4e4));
  return f.done({ whole: true });
}

/** A lapped plate, light as a biscuit, its stars pricked right through. */
function nightchitin() {
  const f = forge({ K: 1.9, x: 25, y: [-14, 8], z: [-1, 46] });
  const stars = [[-11, 19], [-4, 25], [3, 23], [10, 28], [6, 35], [-7, 35], [12, 18], [1, 14]];
  const links = [[0, 1], [1, 2], [2, 3], [3, 4], [1, 5], [2, 6], [2, 7]];
  // One plate and the edge of the next lapped over it, each running out to a hooked corner either side.
  const leaf = (dz, k) => {
    const T = 34 - k * 4;
    f.fill(-24, -14, 0, 24, 8, 46, (x, y, z) => {
      const ax = abs(x), v = (z - dz) / T, w = lerp(13.5, 22.5, ease(0, 0.5, v)) - ease(0.7, 1, v) * 3.4;
      const top = 1 - (ax / 23) ** 2 * 0.24, foot = (ax / 22) ** 2 * 0.34 + (wrapT(ax + 1.6, 6.4) < 1 ? 0.045 : 0);
      const s = 4 - sqrt(max(0, 1 - (x / 25) ** 2)) * 13 + v * 3.4 + k * 2.4 - sin(min(1, max(0, v)) * Math.PI) * 2;
      if (v < foot || v > top || ax > w || abs(y - s) > 1.25) return null;
      const edge = min(w - ax, (top - v) * T, (v - foot) * T);
      if (edge < 0.9) return O.bluedHi;
      if (edge < 2.2) return O.nightHi;
      if (!k) {
        for (const [a, b] of stars) { const r = hypot(x - a, z - b); if (r < 1) return lit(0xffffff); if (r < 1.8) return lit(O.star); }
        for (const [i, j] of links) if (bar(...stars[i], ...stars[j], 0.34)(x, z) < 0) return O.bluedHi;
      }
      // Growth lines that follow the lower edge, and a keel down the middle.
      if (ax < 1) return 0x34469a;
      const g = wrapT((v - foot * 0.8) * T, 7.4);
      return g < 0.7 ? 0x2a3878 : edge < 5 ? 0x1c2450 : g > 5.6 ? 0x181f44 : 0x10142c;
    });
  };
  leaf(11, 1);
  leaf(1, 0);
  for (const s of [-1, 1]) f.tube([[s * 19, 2.6, 13], [s * 22, 3, 8], [s * 20.4, 1.4, 3.4]], [2, 0.5], (t) => (t > 0.5 ? O.bluedHi : O.nightHi));
  return f.done({ whole: true });
}

/** What the tail carries, set hard, still on the tip of the sting. */
function stingglass() {
  const f = forge({ K: 1.9, x: [-18, 18], y: 14, z: [-1, 46] });
  const R = prof([6, 7], [10, 10], [17, 12.4], [24, 10.4], [31, 5], [37, 1.9], [44, 0.5]);
  f.lathe(6, 44, R, (z, a, q, x, y) => {
    // Something coils in it: a bright thread turning up through clear violet, told on the skin where it comes near.
    const c = z * 0.3 + 0.6, near = wrapT(a - c + Math.PI, TAU) - Math.PI, k = abs(near) * R(z);
    if (z < 33 && k < 1.5) return venomlight(1);
    if (z < 34 && k < 3.4) return venomlight(0.5);
    if (hypot(x + 5.4, y + 9) < 1.9 && z > 17 && z < 24) return lit(0xffffff);
    if (z > 36) return venomlight(0.6);
    const u = atan2(y, x) + 1.57, side = abs(wrapT(u + Math.PI, TAU) - Math.PI);
    return side > 1.05 ? lit(0x4a1c94) : z < 12 ? lit(0x5a24aa) : side > 0.6 ? lit(0x6a30c4) : lit(0x8444e0);
  });
  // The hook it hung from, broken off short, holding it like a claw.
  f.orb(0, 0, 4, 8, 7.6, 4.6, (dx, dy, dz) => (dz < -0.5 ? O.nightHi : abs(dx) < 0.14 ? O.nightMid : 0x12162e));
  for (const [a, l] of [[-0.35, 17], [0.95, 13], [2.5, 16], [3.7, 14], [5, 11]]) f.tube([[cos(a) * 4, sin(a) * 4, 4], [cos(a) * 11.4, sin(a) * 11, 7.4], [cos(a) * 13.6, sin(a) * 13, l]], [3, 0.8], (t, q, x, y, z, s) => (t > 0.8 ? O.bluedHi : abs(s) < 1.1 && t > 0.2 ? O.nightMid : 0x12162e));
  return f.done({ whole: true });
}

/** A sheaf of mane, sprung like watch hands. */
function manequill() {
  const f = forge({ K: 1.9, x: [-22, 24], y: 8, z: [-1, 62] });
  const quill = (x0, lean, len, y0, k) => {
    const X = (t) => x0 + lean * t * len * 0.4 + sin(t * 2.6) * lean * 6;
    f.fill(-22, y0 - 1.4, 2, 24, y0 + 1.4, 2 + len, (x, y, z) => {
      const t = (z - 3) / (len - 2); if (t < 0 || t > 1) return null;
      const dx = x - X(t), w = prof([0, 0.9], [0.2, 1.1], [0.32, 3.4], [0.7, 3], [1, 0.3])(t);
      if (abs(dx) > w || abs(y - y0) > lerp(1.3, 0.6, abs(dx) / max(0.6, w))) return null;
      if (abs(dx) < 0.62) return met(O.brassWhite);
      if (t > 0.3 && wrapT(z + abs(dx) * 1.2, 3) < 0.55) return met(O.brassLo);
      return met(tone(t > 0.86 ? O.brassHi : dx < 0 ? O.brassMid : O.brass, k));
    });
  };
  quill(-3, -0.6, 48, 3.4, 0.86);
  quill(3, 0.72, 52, 1.4, 0.94);
  quill(-1, -0.24, 57, -1, 1);
  quill(1.4, 0.24, 46, -3.4, 1.08);
  // Bound where they are held: a cord of the plush and a ring.
  f.lathe(8, 13, 5.2, (z, a) => (wrapT(z * 1.1 + a * 0.4, 1.4) < 0.5 ? 0x8a5a24 : 0xc89048), { flat: 1.05 });
  f.lathe(12.6, 14.4, 5.8, met(O.brassHi), { flat: 1.05 });
  f.lathe(6.8, 8.4, 5.8, met(O.brassHi), { flat: 1.05 });
  f.tube([[4, -4, 10], [9, -5, 7], [10, -4, 1]], [1.2, 0.8], (t) => (t > 0.8 ? met(O.brassHi) : 0xc89048));
  return f.done({ whole: true });
}

/** Blue steel wound almost solid, in the half of its barrel that is left. */
function ninthspring() {
  const f = forge({ K: 1.9, x: [-22, 26], y: 10, z: [-1, 44] });
  const cz = 21;
  f.fill(-20, -6, 0, 26, 6, 42, (x, y, z) => {
    const r = hypot(x, z - cz), a = atan2(z - cz, x);
    if (r > 18.4 || abs(y) > 5) return null;
    if (r < 3.4) return r < 1.6 ? null : met(O.brassHi);
    // One ribbon, wound: bright on the edge of every turn.
    const turn = wrapT(r - (a / TAU) * 2.5, 2.5);
    if (turn < 0.55) return abs(y) > 3.6 ? null : O.nightLo;
    return heated(r > 15.6 ? 0.55 : turn > 1.9 ? 0.95 : 0.6, abs(y) > 4.2 ? 1.12 : 0.92);
  });
  // The end that got away: up off the coil in one long curl.
  f.fill(-4, -4.4, 24, 26, 4.4, 44, (x, y, z) => { const t = (x + 2) / 24; if (t < 0 || t > 1) return null; const s = 38.6 - t * t * 11 + sin(t * 3.4) * 3.4; return abs(z - s) < 1.1 ? heated(t > 0.86 ? 0.1 : 0.9, 1.1) : null; });
  f.orb(22.6, 0, 28, 2.4, 4.6, 2.4, met(O.brassHi));
  // The barrel, broken round the top, with its number.
  f.fill(-22, -7, -1, 22, 7, 42, (x, y, z) => {
    const r = hypot(x, z - cz), a = atan2(z - cz, x);
    if (r < 18.6 || r > 21.2 || z > 26 + broken(x, 6, 71, 4)) return null;
    return abs(y) > 5.8 ? met(O.brassHi) : abs(wrapT(a * 6, TAU) - 3.14) < 0.3 ? met(O.brassLo) : brass(x, y, z);
  });
  // IX
  for (const [x0, z0, x1, z1] of [[-3.4, 1, -3.4, 7], [-0.6, 1, 3.6, 7], [3.6, 1, -0.6, 7]]) f.tube([[x0, -7.2, z0 + 0.4], [x1, -7.2, z1 - 0.6]], 0.75, met(O.brassWhite));
  f.fill(-6, -7, 0, 6, -5, 8.4, (x, y, z) => (abs(x) < 5.6 && z < 8 ? met(O.brassDim) : null));
  for (const [x0, z0, x1, z1] of [[-3.4, 1, -3.4, 7], [-0.6, 1, 3.6, 7], [3.6, 1, -0.6, 7]]) f.tube([[x0, -7.2, z0 + 0.4], [x1, -7.2, z1 - 0.6]], 0.75, met(O.brassWhite));
  return f.done({ whole: true });
}

/** A scale as big as a dinner plate: gold outside, and a window worn through to the works. */
function wyrmscale() {
  const f = forge({ K: 1.9, x: 23, y: [-13, 9], z: [-1, 52] });
  const W = prof([0, 3], [0.1, 11], [0.36, 19], [0.62, 18], [0.84, 11], [1, 0.6]);
  const at = (x, z) => 2 - sqrt(max(0, 1 - (x / 25) ** 2)) * 10 + ((z - 24) / 24) ** 2 * 3.4;
  const hole = (x, z) => hypot(x, (z - 19) * 1.05);
  f.fill(-22, -13, 0, 22, 9, 51, (x, y, z) => {
    const t = z / 50, w = W(t), s = at(x, z);
    if (abs(x) > w || abs(y - s) > 1.9) return null;
    const e = w - abs(x), r = hole(x, z);
    if (r < 8.4) return y > s + 0.5 ? O.brassLo : null;
    if (r < 10) return met(O.brassWhite);
    if (e < 1.2) return met(O.brassWhite);
    const keel = abs(x) < 1.2 && z > 28;
    if (keel) return met(O.brassHi);
    // Growth rings, five of them, each a step brighter.
    const g = hypot(x * 1.05, (z - 2) * 0.72) / 7.2, k = wrapT(g, 1);
    return k < 0.12 ? met(O.brassDim) : met(tone(blend(O.brass, O.sun, 0.34 + min(0.5, floor(g) * 0.1)), k > 0.7 ? 1.14 : 1));
  });
  const y0 = at(0, 19);
  f.fill(-9, y0, 10, 9, y0 + 3, 28, (x, y, z) => (hole(x, z) < 9 ? (hole(x, z) < 5 ? sunlight(0.75) : sunlight(0.4)) : null));
  cog(f, -2.6, y0 + 0.2, 20.4, 5.4, { thick: 1, teeth: 12, spokes: 5 });
  cog(f, 4.4, y0 - 0.6, 15.2, 3.4, { thick: 0.9, teeth: 9, spokes: 0 });
  cog(f, 4.2, y0 + 0.6, 24.4, 2.8, { thick: 0.9, teeth: 8, spokes: 0, col: [O.steelLo, O.blued, O.bluedHi] });
  return f.done({ whole: true });
}

/** A length of the great spring, flat as a sword, still trying to be straight. */
function wyrmcoil() {
  const f = forge({ K: 1.9, x: [-19, 19], y: 8, z: [-1, 54] });
  // Two and a half turns at the foot, opening into one long upright sweep.
  const P = [];
  for (let i = 0; i <= 46; i++) { const a = -1.4 + (i / 46) * 13.4, r = 2.4 + (i / 46) * 11.4; P.push([cos(a) * r, 15 + sin(a) * r]); }
  P.push([14.6, 26], [12, 36], [5, 44], [-4, 49], [-13, 50.4]);
  const len = [0]; for (let i = 1; i < P.length; i++) len.push(len[i - 1] + hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
  const total = len[len.length - 1];
  f.fill(-19, -6.4, 0, 19, 6.4, 53, (x, y, z) => {
    let best = 9, t = 0, side = 1;
    for (let i = 1; i < P.length; i++) {
      const [ax, az] = P[i - 1], vx = P[i][0] - ax, vz = P[i][1] - az, k = max(0, min(1, ((x - ax) * vx + (z - az) * vz) / (vx * vx + vz * vz)));
      const dx = x - ax - vx * k, dz = z - az - vz * k, d = hypot(dx, dz);
      if (d < best) { best = d; t = (len[i - 1] + (len[i] - len[i - 1]) * k) / total; side = sign(dx * vz - dz * vx); }
    }
    if (best > 1.15 || abs(y) > 5.4 - ease(0.94, 1, t) * 3) return null;
    if (abs(y) > 4.6) return met(O.steelHi);
    // Blued along its length with a straw line where it ran hottest.
    const w = wrapT(t * 5 + 0.2, 1);
    return heated(w < 0.14 ? 0.1 : w < 0.26 ? 0.35 : w < 0.7 ? 0.62 : 0.92, side > 0 ? 1.12 : 0.92);
  });
  for (const s of [-1, 1]) f.orb(0, s * 4.8, 15, 2.7, 1.5, 2.7, met(O.brassHi));
  f.tube([[0, -5, 15], [0, 5, 15]], 1.6, met(O.brass), { curve: false });
  for (const [t, y] of [[0.965, 0], [0.965, 3], [0.965, -3]]) f.orb(lerp(-4, -13, 0.7), y, 50.6, 0.9, 0.9, 1.6, met(O.brassWhite));
  return f.done({ whole: true });
}

/** A splinter of the brass sun: white down the middle, cool enough at the edge to hold. */
function sunshard() {
  const f = forge({ K: 1.9, x: [-20, 20], y: [-13, 10], z: [-1, 56] });
  // Long and jagged, thick down the middle.
  const pts = [[-7, 1], [-13, 12], [-9, 19], [-14.6, 28], [-6, 38], [-7.4, 44], [1, 54], [4.4, 42], [9.6, 35], [8, 27], [14, 18], [9, 11], [10, 3], [2, 0]];
  const inside = (x, z) => {
    let hit = false, d = 1e9;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const [ax, az] = pts[j], [bx, bz] = pts[i];
      if ((az > z) !== (bz > z) && x < ((bx - ax) * (z - az)) / (bz - az) + ax) hit = !hit;
      const vx = bx - ax, vz = bz - az, k = max(0, min(1, ((x - ax) * vx + (z - az) * vz) / (vx * vx + vz * vz)));
      d = min(d, hypot(x - ax - vx * k, z - az - vz * k));
    }
    return hit ? d : -d;
  };
  f.fill(-19, -9, 0, 19, 9, 55, (x, y, z) => {
    const d = inside(x, z);
    if (d < 0 || abs(y) > min(6.4, 1.2 + d * 1.05)) return null;
    // Brass at the rim, the hours cut in it; then it glows; then it is too bright to look at.
    const h = d + sin(z * 0.8 + x * 0.5) * 0.3;
    if (h > 5.4) return lit(0xffffff);
    if (h > 4.2) return lit(0xfff0b0);
    if (h > 3.3) return lit(0xffc850);
    if (h > 2.6) return lit(0xff9a30);
    if (h > 2) return met(O.brassLo);
    return wrapT(z + abs(x) * 0.3, 4.4) < 0.8 ? met(O.brassLo) : met(d < 0.9 ? O.brassWhite : O.brassHi);
  });
  for (const [x, z, r] of [[-16, 41, 1.3], [15, 33, 1], [12, 47, 1.2]]) f.orb(x, 0, z, r, r, r * 1.5, lit(0xffe08a));
  return f.done();
}

/* ------------------------------ Castle Sangrave ------------------------------ */

/** The thorn of the house, as it is stamped on everything: three spines on a short stem. */
const thorn = (x, z, r) => {
  const u = x / r, v = z / r;
  return (abs(u) < 0.13 && v > -0.8 && v < 0.8) || (v > -0.1 && v < 0.62 && abs(abs(u) - (v + 0.1) * 0.86) < 0.13 && abs(u) < 0.62) || (abs(u) < 0.42 && abs(v + 0.44) < 0.1);
};

/** Buttons, a buckle and a bent spoon, black in the folds. */
function gravesilver() {
  const f = forge({ K: 2, x: [-22, 22], y: [-13, 13], z: [-1, 46] });
  const old = (x, y, z, k = 1) => (noise(x, y, z, 2.6, 81) < 0.2 ? met(C.silverLo) : silver(x, y, z, k));
  // The spoon stands behind, its stem bent like a neck, the thorn on its end.
  f.tube([[2, 5, 1], [3, 5, 12], [-1, 5, 22], [-8, 4, 29], [-7, 3, 36]], prof([0, 2.2], [0.5, 1.3], [1, 1.7]), (t, q, x, y, z) => old(x, y, z, 1.05), { flat: 0.7 });
  f.fill(-15, 0, 30, 1, 7, 46, (x, y, z) => { const dx = (x + 7) / 6, dz = (z - 38) / 7.4, r = hypot(dx, dz); if (r > 1) return null; const s = 3.4 + (1 - r * r) * 2.4; return abs(y - s) > 0.95 ? null : r > 0.86 ? met(C.silverHi) : r < 0.3 && y < s ? met(C.silverHi) : old(x, y, z); });
  // A buckle, standing.
  f.slab(3, 1, 21, 21, (x, z) => max(abs(x - 12) - 7.6, abs(z - 11) - 9.4, 3 - abs(x - 12) - (abs(z - 11) > 6 ? 9 : 0)), 1.9, (d, y, x, z) => (d < 0.7 ? met(C.silverHi) : thorn(x - 12, z - 18, 2.6) ? met(C.silverLo) : old(x, y, z)), { cy: -2 });
  f.tube([[5.4, -2, 11], [12, -5, 11.4], [19.4, -3, 11]], [1.2, 0.8], met(C.silverHi));
  // Buttons: one flat to the front, two lying where they rolled.
  const button = (x, y, z, r, flat) => f.orb(x, y, z, r, flat ? r : r * 0.4, flat ? r * 0.36 : r, (dx, dy, dz) => { const [a, b] = flat ? [dx, dy] : [dx, dz], q = hypot(a, b); return q > 0.8 ? met(C.silverHi) : thorn(a, b, 0.72) ? met(C.silverLo) : q > 0.68 ? met(C.silverLo) : met(C.silverMid); }, 3);
  button(-11, -6, 8, 8, false);
  button(-1, -8, 5, 5, false);
  button(9, -9.6, 2, 4.8, true);
  button(-3, 0, 1.6, 4.4, true);
  f.fill(-20, -12, -1, 20, 9, 0.6, (x, y, z) => ((x / 19) ** 2 + ((y + 1) / 10) ** 2 < 1 ? C.velvetLo : null));
  return f.done({ whole: true });
}

/** A fold of the red livery with the braid still on it. */
function wintervelvet() {
  const f = forge({ K: 1.8, x: 25, y: [-17, 13], z: [-1, 40] });
  // One length of cloth folded back and forth on itself: soft round turns at either end, never an edge.
  const H = 6.2;
  f.fill(-25, -13, 0, 25, 12, 32, (x, y, z) => {
    const sag = (1 - (x / 22) ** 2) * 1.4 * (z / 28), zz = z - 3.4 + sag, i = max(0, min(3, floor((zz + H / 2) / H))), v = (zz - i * H) / H;
    const w = 17.4 - abs(y + 0.5) * 0.06 + sin(i * 2.4) * 0.8;
    if (y > 10.6 - abs(v) * 1.4 || y < -11 + abs(v) * 2.6) return null;
    // Two layers touch flat; at an end one of them turns into the next.
    const turnRight = i % 2 === 0;
    const j = turnRight ? i + (v > 0 ? 0.5 : -0.5) : i;
    const end = abs(x) - w;
    if (end > 0) {
      const over = (x > 0) === (wrapT(j < 0 ? 1 : floor(i), 2) === 0);
      const c = over ? (i + 0.5) * H : (i - 0.5) * H, q = hypot(end, zz - (v > 0 === over ? c : i * H)) / (H * 0.62);
      if (q > 1 || end > H * 0.6) return null;
      return velvet(x * 1.4 + z, 0.2 + q * 0.5, q > 0.7 ? 1.14 : 0.94, 0.5);
    }
    if (abs(v) > 0.44) return C.velvetLo;
    return velvet(x + i * 5 + sin(z) * 0.6, 0.15 + abs(v) * 0.6, y < -8 ? 1.12 : 1, 0.42);
  });
  // The loose end of it, thrown over the pile and hanging down the front, silver braid along its hem.
  f.fill(-16, -17, 6, 16, 12, 36, (x, y, z) => {
    const u = (x + 13) / 26; if (u < 0 || u > 1) return null;
    const fold = sin(u * 12.5) * 1.5, hem = 8 + u * 8 + sin(u * 12.5 + 0.8) * 0.9;
    const over = y > -9 && abs(z - 28.2 - fold * 0.35 + (1 - (x / 22) ** 2) * -0.6) < 1.1 && y < 7 - u * 5;
    const corner = hypot(y + 9, z - 24.6) < 4.6 + fold * 0.3 && hypot(y + 9, z - 24.6) > 2.4 && y < -8.8 && z > 24.4;
    const down = z <= 24.6 && z > hem && abs(y + 12.6 + fold * 0.6) < 1.1;
    if (!over && !corner && !down) return null;
    if (down && z < hem + 2.4) return z < hem + 0.7 || z > hem + 1.8 ? met(C.silverHi) : met(C.silverDim);
    return velvet(u * 26, down ? 0.5 - (z - hem) * 0.02 : 0.2, 1.12, 0.48);
  });
  for (let i = 0; i < 3; i++) silverRivet(f, -8.4 + i * 1.2, -14.4, 21.6 - i * 4.4, 1.7);
  bloom(f, 11.4, -8.4, 30.4, 5, { to: [0.1, -0.9, 0.5], cols: [C.silverDim, C.silverMid, C.silverHi], metal: true });
  return f.done({ whole: true });
}

/** The pelt, hung as a furrier would: heavier on one side, silver at the tips. */
function moonpelt() {
  const f = forge({ K: 1.8, x: 25, y: 9, z: [-1, 52] });
  // A skin pegged out by the neck: four legs, a ragged tail, the hair lying down it in long locks.
  const W = prof([0, 2.4], [0.1, 3.4], [0.16, 11], [0.3, 13.4], [0.5, 13], [0.7, 15.6], [0.84, 13.4], [0.93, 9], [1, 7]);
  const legs = (t) => (t < 0.32 ? 8.4 * max(0, 1 - abs(t - 0.2) / 0.11) : 7.4 * max(0, 1 - abs(t - 0.78) / 0.1));
  const lock = (x, z) => {
    let top = -1, out = null;
    // Each lock hangs over the ones below it, wherever it starts: the topmost one at (x, z) is what is seen.
    for (let c = -1; c <= 1; c++) {
      const i = floor(x / 3.1) + c, cx = (i + 0.5) * 3.1 + sin(z * 0.24 + i) * 0.9, u = abs(x - cx) / 2.3;
      if (u > 1) continue;
      const L = 10.5, o = hash3(i, 1, 0, 91) * L, v = wrapT(z + o, L) / L, k = floor((z + o) / L), n = hash3(i, k, 0, 92);
      const w = v < 0.45 ? sqrt(v / 0.45) : 1;
      if (u > w) continue;
      const h = (1 - v) * 0.7 + n * 0.3;
      if (h > top) { top = h; out = [n, v, u / w]; }
    }
    return out;
  };
  f.fill(-24, -8, 0, 24, 8, 51, (x, y, z) => {
    const t = z / 50, heavy = x > 0 ? 1.12 : 0.96, l = lock(x, z), w = (W(t) + legs(t)) * heavy + (l ? (1 - l[1]) * 1.2 : -1);
    const s = sin(x * 0.2 + 0.6) * 1.5 + sin(z * 0.16) * 1.1, thick = (1.8 + (l ? (1 - l[2] ** 2) * (1.1 + (1 - l[1]) * 0.7) : 0)) * heavy;
    if (abs(x) > w || y > s + 1 || y < s - thick) return null;
    if (y > s + 0.2) return C.boneLo;
    const back = max(0, 1 - abs(x) / 8), deep = [0x686f86, 0x555b70, 0x3e4254][min(2, floor(back * 3))];
    if (!l) return tone(deep, 0.66);
    const [n, v, u] = l;
    if (v < 0.1 && n > 0.3) return 0xe6ecf8;
    if (v < 0.24) return n > 0.55 ? 0xc0c8da : 0x9098ae;
    return u > 0.76 ? tone(deep, 0.72) : u < 0.3 && n > 0.4 ? tone(deep, 1.3) : tone(deep, 0.95 + floor(n * 3) * 0.08);
  });
  // The silver that burned him has left its mark: a bright ring round one wrist.
  f.fill(17, -7, 5, 25, 4, 15, (x, y, z) => (f.has(x, y, z) && abs(x - 19.4) < 0.9 ? met(C.silverHi) : null));
  for (const s of [-1, 1]) f.orb(s * 9, -2, 45, 1.8, 3.4, 1.8, met(C.silverHi));
  f.tube([[-9, -5, 45], [0, -5.4, 49.6], [9, -5, 45]], 0.85, 0x7a5a3a);
  return f.done({ whole: true });
}

/** One link, pulled out straight, and half of the next. */
function silverlink() {
  const f = forge({ K: 2, x: [-14, 18], y: 13, z: [-1, 52] });
  // Round bar, forged: a light side, a dark side and hammer flats, no two the same length.
  const bars = (k = 1) => (t, q, x, y, z, s) => { const flat = wrapT(t * 11 + hash3(floor(t * 11), 0, 0, 95) * 0.3, 1); return met(tone(s < -1.1 ? C.silverHi : s > 1.4 ? C.silverDim : flat < 0.1 ? C.silver : C.silverMid, k)); };
  const torn = (from, k = 1) => (t, q, x, y, z, s) => (t > from ? met(C.white) : bars(k)(t, q, x, y, z, s));
  f.tube([[-5, 0, 41], [-6.6, 0, 34], [-4.4, 0, 22], [-5.4, 0, 9], [0, 0, 2.6], [5.4, 0, 9], [5.6, 0, 16]], (t) => 2.8 - 0.8 * sin(t * Math.PI), bars());
  f.tube([[-5, 0, 41], [0, 0, 47], [5.4, 0, 41], [7, 0, 34], [11.4, -1, 27]], prof([0, 2.8], [0.7, 2.5], [1, 0.7]), torn(0.86));
  f.tube([[5.6, 0, 16], [7.4, -1, 21], [11.6, -3, 23]], [2.3, 0.6], torn(0.7));
  // The next one, seen edge on, open at the bottom.
  f.tube([[0, -8, 30], [0, -9.4, 38], [0, -5.4, 44], [0, 0, 43.4], [0, 5.4, 44], [0, 9.4, 38], [0, 8.4, 31]], (t) => 2.5 - 1.4 * abs(t - 0.5) ** 3 * 6, (t, q, x, y, z, s) => (abs(t - 0.5) > 0.46 ? met(C.white) : bars(0.88)(t, q, x, y, z, s)));
  // Scorched where it touched him.
  f.fill(-10, -5, 12, 0, 5, 30, (x, y, z) => (f.has(x, y, z) && abs(z - 21) < 6.4 + sin(x * 2 + y) * 1.6 ? (abs(z - 21) < 3 ? 0x2a2228 : 0x5a4a52) : null));
  f.orb(-4.4, -2.6, 21, 0.9, 0.8, 1.4, lit(0xbfd4ff));
  return f.done({ whole: true });
}

/** A butcher's hook with a bright point and a number on its tag. */
function larderhook() {
  const f = forge({ K: 2, x: [-20, 20], y: 9, z: [-1, 54] });
  f.tube([[-9, 0, 40], [-8, 0, 48], [0, 0, 51], [7, 0, 46], [5, 0, 37], [0, 0, 29], [-3, 0, 20]], prof([0, 0.7], [0.14, 2], [1, 2.8]), (t, q, x, y, z) => (t < 0.05 ? met(C.edge) : iron(x, y, z)));
  f.tube([[-3, 0, 20], [-2, 0, 9], [6, 0, 3], [14, 0, 9], [15, 0, 20], [12, 0, 28]], prof([0, 2.8], [0.6, 2.9], [0.86, 1.7], [1, 0.3]), (t, q, x, y, z) => (t > 0.8 ? met(C.edge) : t > 0.72 ? met(C.ironHi) : iron(x, y, z)));
  f.lathe(19, 25, 3.6, (z) => met(abs(z - 22) > 2 ? C.ironHi : C.ironLo), { cx: -1.8 });
  // The tag: brass, on a ring, with the count punched in it.
  f.tube([[-1, -3, 27], [-7, -5, 26], [-10, -4, 23.4]], 0.7, met(C.ironHi));
  const seven = (x, z) => abs(z - 14.8) < 0.9 && x > -13 && x < -7.4 || (z < 15 && z > 7.6 && abs(x + 8.4 + (14.8 - z) * 0.34) < 0.9);
  f.slab(-18, 3, -3, 24, (x, z) => { const qx = abs(x + 10.4) - 4.6, qz = abs(z - 13) - 8; return hypot(max(qx, 0), max(qz, 0)) + min(max(qx, qz), 0) - 1.6; }, 1.2, (d, y, x, z) => (hypot(x + 10.4, z - 20.4) < 1.4 ? 0 : d < 0.8 ? met(0xe0b060) : seven(x, z) ? 0x3a2410 : met(noise(x, 0, z, 3, 97) > 0.7 ? 0xb88838 : 0x9a6c26)), { cy: -4.4 });
  return f.done({ whole: true });
}

/** Four kinds of hide and a bit of tablecloth, in neat herringbone. */
function larderhide() {
  const f = forge({ K: 1.8, x: 24, y: 8, z: [-1, 44] });
  const seams = [[-22, 24, -2, 21], [-2, 21, 22, 25], [-2, 21, -5, -2], [-5, 44, -2, 21], [9, 23, 13, 46]];
  const kinds = [0x8a5a3a, 0xc8a888, 0x5a4038, 0xa87868];
  f.fill(-23, -6, 0, 23, 6, 43, (x, y, z) => {
    const w = 19 - broken(z, 2.4, 101, 6) - (abs(z - 21) / 21) ** 6 * 2, top = 41 - broken(x, 2.6, 102, 6), foot = 1 + broken(x, 2.6, 103, 6), s = sin(x * 0.24 + z * 0.12) * 1.3 + sin(z * 0.2) * 0.8;
    if (abs(x) > w || z > top || z < foot || abs(y - s) > 1.2) return null;
    if (y > s + 0.3) return 0x9a7a62;
    for (const [ax, az, bx, bz] of seams) {
      const vx = bx - ax, vz = bz - az, l = hypot(vx, vz), k = ((x - ax) * vx + (z - az) * vz) / l, d = ((x - ax) * vz - (z - az) * vx) / l;
      if (k < 0 || k > l) continue;
      if (abs(d) < 0.45) return 0x2a1a14;
      // Herringbone: short stitches slanting in from either side.
      if (abs(d) < 3 && wrapT(k + abs(d) * 0.8, 3.1) < 1.05) return C.linenHi;
    }
    const left = x < -2 + (z > 21 ? (21 - z) * 0.13 : (z - 21) * 0.14), up = z > 22 + x * 0.12;
    const q = left ? (up ? 0 : 1) : up ? (x > 9 + (z - 23) * 0.18 ? 4 : 2) : 3;
    if (q === 4) return (wrapT(x, 5) < 2.5) === (wrapT(z, 5) < 2.5) ? C.velvetMid : C.linen;
    const edge = min(w - abs(x), top - z, z - foot);
    const n = noise(x, 0, z, 3.4, 104 + q);
    if (q === 1 && abs(wrapT(x * 0.7 + z * 0.5, 7) - 3.5) < 0.5) return tone(kinds[1], 0.8);
    if (q === 2 && n > 0.72) return 0x3a2822;
    return tone(kinds[q], edge < 1.2 ? 0.76 : n > 0.76 ? 1.1 : 1);
  });
  // The twine's end, and the needle still in it.
  f.tube([[13, -1.6, 38], [17, -4, 33], [15, -5.4, 27], [18, -5, 22]], 0.6, C.linenHi);
  f.tube([[18, -5, 22], [15.4, -6, 12]], [0.9, 0.3], met(C.edge), { curve: false });
  return f.done({ whole: true });
}

/** The spare, in its jar, still at work. */
function larderheart() {
  const f = forge({ K: 1.9, x: 17, y: 17, z: [-1, 48] });
  const cz = 18.6;
  const heart = (x, y, z) => { const u = x / 9.6, v = (z - cz) / 10.2, w = y / 7.6, a = u * u + w * w * 1.1 + v * v - 0.62; return a * a * a - u * u * v * v * v * 1.5 - w * w * v * v * v * 0.12; };
  // The glass is told by its edges and its highlights: what is in it has to be seen. The brine glows behind the heart.
  f.lathe(1, 36, line([1, 12.4], [2, 13.4], [30, 13.4], [34, 10.4], [36, 10.4]), (z, a, q, x, y) => {
    if (q > 0.93) {
      if (y > 0.5) return 0x9ab8a8;
      if (abs(a + 2.4) < 0.1 && z > 5 && z < 30) return lit(0xf4fff8);
      if (abs(a + 2.12) < 0.05 && z > 8 && z < 22) return lit(0xf4fff8);
      return null;
    }
    if (z > 32 || q > 0.88 || y < 3) return null;
    const r = hypot(x, z - cz);
    if (hash3(floor(x / 1.6), 0, floor(z / 1.6), 112) > 0.965 && r > 10) return lit(0xfff0c0);
    if (z > 30) return 0xf6dca8;
    return r < 11 ? lit(0xf0a850) : r < 13.4 ? 0xe0903c : z < 6 ? 0x9a5420 : 0xc4742c;
  });
  f.fill(-10, -10, 7, 10, 10, 31, (x, y, z) => {
    if (heart(x, y, z) > 0) return null;
    // Two great veins that fork, and the light coming and going under them.
    const v1 = abs(x - 1.4 - sin(z * 0.4) * 1.4), v2 = abs(x + 3.4 + (z - 20) * 0.5);
    if (y < 0 && (v1 < 0.6 || (v2 < 0.55 && z > 14 && z < 25))) return wet(1);
    if (hypot(x + 4.4, z - 24.6) < 2 && y < -2) return lit(0xffc0b0);
    return x < -1 && z > 18 ? wet(0.6) : z < 13 ? wet(0.2) : wet(0.36);
  });
  for (const s of [-1, 1]) f.tube([[s * 2.6, 0, 27], [s * 3.4, 0, 30.6], [s * 5.4, 1, 33]], 1.9, (t) => (t > 0.8 ? 0x5a0c18 : t > 0.6 ? 0xd8404a : 0xa0182c));
  f.lathe(1, 3.4, 13.6, (z) => (z < 1.8 ? 0x5a7a6a : 0xa8c8b8));
  // Waxed cloth over the mouth, and the string round it with a tag on.
  f.lathe(33.6, 36.6, 11.4, (z) => met(z > 35.8 ? C.silverHi : C.silverMid));
  f.lathe(35.6, 42, (z) => lerp(13.4, 9.6, ease(35.6, 41.6, z)) + sin(z) * 0.2, (z, a) => ((wrapT(a * 2.4, 1) < 0.5) === (wrapT(z * 0.4, 1) < 0.5) ? C.velvetMid : C.linen));
  f.lathe(37.4, 39.2, 12.2, (z, a) => (wrapT(a * 6 + z, 1) < 0.3 ? C.boneLo : C.bone));
  f.tube([[7, -10.6, 38], [11, -12, 33], [11.4, -12.4, 13]], 0.6, C.bone);
  f.slab(5, 3, 18, 14, (x, z) => max(abs(x - 11.2) - 4.6, abs(z - 8.6) - 4), 0.7, (d, y, x, z) => (d < 0.6 ? C.boneLo : abs(z - 10.2) < 0.45 || abs(z - 7.8) < 0.45 ? 0x3a2a24 : C.linenHi), { cy: -12.4 });
  return f.done({ whole: true });
}

/** A hank of her thread, waxed, with a flame at one end that does not eat it. */
function candlesilk() {
  const f = forge({ K: 1.9, x: 18, y: 11, z: [-1, 56] });
  // Many threads laid side by side: lines that run the way the hank runs, with a slow twist.
  const strand = (t, q, x, y, z, s) => { const v = wrapT(s * 0.52 + t * 3.4, 1); return v < 0.24 ? C.waxLo : v > 0.72 ? 0xffffff : v > 0.5 ? C.linenHi : C.wax; };
  for (const [k, w] of [[1, 3], [-1, 2.7]]) f.tube([[k * 1.4, k * 2, 21], [k * 10.4, k * 1.4, 31], [k * 8.4, 0, 41], [0, -k * 1, 44.6], [-k * 6, -k * 2, 38], [-k * 2, k * 1.4, 24]], w, strand);
  for (const [k, w] of [[1, 3], [-1, 2.7]]) f.tube([[k * 1.4, -k * 2, 23], [k * 9.4, k * 1.4, 14], [k * 7.4, 0, 5], [0, k * 1, 2.8], [-k * 5.4, -k * 2, 8], [-k * 2, k * 1.4, 20]], w, strand);
  f.lathe(18, 26, (z) => 6.6 + abs(z - 22) * 0.3, (z, a) => (wrapT(z, 2.2) < 0.7 ? C.velvetLo : C.velvetMid), { flat: 0.9 });
  silverRivet(f, 0, -6.8, 22, 2.2);
  // The end of it, stood up and alight; a drop or two of wax that has run.
  f.tube([[2, -1, 44], [3, -1, 48], [2.4, -1, 50]], [1.3, 0.8], C.wax);
  f.lathe(48.6, 55.8, prof([48.6, 0.7], [50.4, 2.7], [52.6, 1.8], [55.8, 0.2]), (z, a, q, x, y) => (z < 49.8 ? lit(0x7ab0ff) : hypot(x - 2.4, z - 51) < 1.5 && y < -1 ? lit(0xffffff) : z > 53.4 ? lit(0xffb040) : lit(C.candle)), { cx: 2.4, cy: -1 });
  f.tube([[-8.4, -1.6, 9], [-9, -2, 1.4]], [0.9, 1.7], C.wax);
  return f.done({ whole: true });
}

/** One of eight: a red bead behind a black lid, looking up. */
function widoweye() {
  const f = forge({ K: 2, x: 20, y: 17, z: [-1, 40] });
  const cz = 17, look = [-0.12, -0.86, 0.5];
  f.orb(0, 0, cz, 13, 12.6, 13, (dx, dy, dz, x, y, z) => {
    const n = hypot(dx, dy, dz) || 1, c = (dx * look[0] + dy * look[1] + dz * look[2]) / n;
    if (hypot(dx, dy, dz) < 0.8) return 0x2a060c;
    if (c > 0.985) return lit(0x18040a);
    const a = atan2(dx, dz);
    if (c > 0.93) return lit(0xffd0a0);
    if (c > 0.8) return lit(abs(wrapT(a * 5, 1) - 0.5) < 0.2 ? 0xff8a50 : 0xff3a34);
    if (c > 0.55) return lit(wrapT(a * 7, 1) < 0.34 ? 0xc01828 : 0xe0202e);
    if (hypot(dx + 0.45, dy + 0.7, dz - 0.5) < 0.17) return lit(0xffffff);
    return c > 0.2 ? lit(0x8a0c1c) : 0x4a0812;
  });
  // The lid: a black hood drawn half down over it, with stiff hairs, and her silk still stuck to the back.
  f.orb(0, 1, cz + 0.6, 15.4, 14.6, 15.4, (dx, dy, dz, x, y, z) => {
    const r = hypot(dx, dy, dz), open = dy * -0.9 + dz * 0.32 + 0.1 * abs(dx) + (dz < 0 ? dz * 0.25 : 0);
    if (r < 0.9 || open > 0.36) return null;
    if (open > 0.27) return 0x5a4a5c;
    return abs(wrapT(atan2(dx, dz) * 3.2, 1) - 0.5) < 0.1 ? 0x2e2632 : noise(x, y, z, 3, 121) > 0.76 ? 0x2a2230 : 0x17121b;
  });
  for (let i = 0; i < 13; i++) { const a = (i / 13) * TAU, y0 = hash3(i, 1, 0, 122) * 6 - 1, r = sqrt(max(0, 1 - (y0 / 15) ** 2)) * 15; const x = cos(a) * r, z = cz + sin(a) * r; if (z < 2) continue; f.tube([[x * 0.94, y0 + 1, cz + (z - cz) * 0.94], [x * 1.18, y0 + 2.6, cz + (z - cz) * 1.2]], [1, 0.34], 0x120e16); }
  f.fill(-11, -9, -1, 11, 11, 3, (x, y, z) => ((x / 10.4) ** 2 + ((y - 1) / 9) ** 2 < 1 - z * 0.12 ? (noise(x, y, z, 2, 123) > 0.6 ? 0xffffff : C.linen) : null));
  return f.done({ whole: true });
}

/** A slab of the belfry, square on one side where the masons left it; on the other it had begun to be a wing. */
function fiendstone() {
  const f = forge({ K: 1.8, x: [-22, 26], y: [-13, 10], z: [-1, 50] });
  const face = (u, v, w) => (u < 1.5 || v < 1.5 ? 0xb4afba : u < 2.4 || v < 2.4 ? C.stoneLo : wrapT(w, 3.1) < 0.4 ? 0x64606c : C.stone);
  // Feathers of slate first, so that the bone lies over their roots.
  for (const [x0, z0, l, a, y0] of [[22, 40, 28, 0.02, 3], [18.4, 38, 31, 0.1, 1.4], [14, 35, 29, 0.2, -0.4], [9.6, 31, 24, 0.3, -2]])
    f.blade({ path: [[x0, z0], [x0 + 1 - a * 6, z0 - l * 0.5], [x0 - 1 - a * 20, z0 - l]], l: prof([0, 2.4], [0.5, 3.8], [1, 0.5]), r: prof([0, 2.4], [0.5, 3.6], [1, 0.5]), h: 1.5, bevel: 1.4, cy: y0 }, (p) => (p.d < 0.8 ? 0xa8b2c0 : abs(p.s) < 0.5 ? 0x3a414c : wrapT(p.a + abs(p.s) * 1.2, 3.2) < 0.7 ? 0x4a525e : 0x66707e));
  // The block: tooled margins, chisel lines across the face, one corner gone.
  f.fill(-20, -7, 1, 5, 7, 31, (x, y, z) => {
    const u = min(x + 19.4, 4.6 - x + 9), v = min(z - 1.4, 30.6 - z);
    if (u < 0 || v < 0 || abs(y) > 6.4 || x > 4 - broken(z, 4, 131, 3) || hypot(x + 19.4, z - 30.6) < 7 + broken(x * 2 + z, 2.6, 132, 2)) return null;
    if (z > 26.4 + sin(x * 0.7) * 1.6 && y > -9 && x < -1) return z > 29 + sin(x) * 0.8 ? C.moss : C.lichen;
    if (y > 5.6) return C.stoneLo;
    // The mason's mark: an arrow with a bar.
    const mx = x + 11.4, mz = z - 13.4;
    if (y < -5.6 && ((abs(mx) < 0.6 && abs(mz) < 5) || (abs(abs(mx) - (5 - mz) * 0.7) < 0.7 && mz > 1 && mz < 5) || (abs(mz + 3) < 0.55 && abs(mx) < 3))) return 0x2c2932;
    return face(u, v, x + z * 0.2);
  });
  // Cords of stone muscle drawing out of it to the root of the wing.
  for (const [pts, r] of [
    [[[-8, -6, 5], [1, -8.4, 9], [6, -7, 19], [4, -4, 31]], [1, 3.4]],
    [[[-7, -6, 12], [0, -8.8, 17], [3, -6, 26], [2, -3, 34]], [1, 3.6]],
    [[[-9, -6, 20], [-4, -8.4, 24], [0, -5, 30], [1, -2, 37]], [1, 3.4]],
  ]) f.tube(pts, prof([0, r[0]], [0.45, r[1]], [1, 2.6]), (t, q, x, y, z, s) => (t > 0.12 && abs(wrapT(s, 1.7) - 0.85) < 0.2 ? 0x5a5662 : s < -0.8 ? 0xb4afba : s > 1.8 ? 0x5a5662 : C.stoneHi));
  // The bone of it, and the hook at the bend.
  f.tube([[1, -2, 30], [5, -2, 39], [13, 0, 43], [22, 2, 41]], prof([0, 4.2], [0.5, 3.2], [1, 1.8]), (t, q, x, y, z, s) => (abs(wrapT(t * 9, 1) - 0.5) < 0.09 ? 0x5a5662 : s < -0.6 ? 0xb4afba : s > 1.6 ? 0x5a5662 : C.stoneHi));
  f.tube([[4, -2, 39], [2, -3, 45], [6, -5, 49]], [2.4, 0.4], (t) => (t > 0.5 ? 0xd8d4de : 0x8a8592));
  // The cold comes off it, out of the seam between the two.
  f.tube([[-6, -7.4, 27], [-9, -7.2, 21], [-7.4, -7.2, 15], [-9.6, -7.2, 8], [-8, -7.2, 3]], [0.8, 0.5], lit(0x9fd0e8));
  return f.done({ whole: true });
}

/** A shard of the great bell, its lip and a band of letters on it. */
function tollbronze() {
  const f = forge({ K: 1.8, x: 25, y: [-14, 10], z: [-1, 48] });
  const R = prof([0, 27], [0.1, 25.4], [0.3, 22], [0.7, 19.4], [1, 18]);
  const crack = [[-6, 0], [-3.4, 9], [-7, 17], [-3, 27], [-5.4, 35], [-3, 46]];
  const split = (x, z) => { for (let i = 1; i < crack.length; i++) if (z >= crack[i - 1][1] && z < crack[i][1]) return abs(x - lerp(crack[i - 1][0], crack[i][0], (z - crack[i - 1][1]) / (crack[i][1] - crack[i - 1][1]))); return 9; };
  f.fill(-24, -14, 0, 24, 10, 47, (x, y, z) => {
    const t = z / 46, r = hypot(x, y - 14), e = r - R(t), h = t < 0.12 ? 2.8 : 1.9;
    const w = 20 - t * 4 - broken(z, 4.6, 141 + (x > 0), 5) - (x > 0 ? max(0, z - 20) * 0.42 : 0), top = 45 - broken(x, 5, 143, 5) + x * 0.12;
    if (y > 9 || abs(e) > h || abs(x) > w || z > top) return null;
    const edge = min(w - abs(x), top - z), c = split(x, z);
    if (c < 0.75 - t * 0.4 && e > 0.3) return 0;
    if (edge < 1.1) return met(0xe0a860);
    if (e < -0.4 * h) return met(0x3a3026);
    if (c < 1.5 - t * 0.6) return met(0xe0a860);
    if (z < 5) return z < 1.6 || z > 4 ? met(C.bronzeHi) : met(0x8a6a34);
    // The words round it: nobody has read them off a whole bell since.
    if (z > 19 && z < 29) {
      if (z < 20 || z > 28) return met(0xc89a54);
      const u = wrapT(x + 40, 5.6), i = floor((x + 40) / 5.6), v = z - 20.9;
      const on = (k, p) => hash3(i, k, 0, 144) > p;
      const stroke = v > 0 && v < 6.2 && u > 1 && u < 4.8 && ((u < 2.1 && on(1, 0.2)) || (u > 3.7 && on(2, 0.4)) || (abs(v - (on(3, 0.5) ? 3.1 : 5.6)) < 0.6) || (abs(v - 0.6) < 0.6 && on(4, 0.6)));
      return stroke ? met(0xf0c880) : met(0x4a4a38);
    }
    // Green runs down from the band and from the top, in streaks.
    const n = hash3(floor(x / 1.7), 0, 0, 145), from = z > 29 ? (45 - z) / 16 : (19 - z) / 14;
    return from < n * 0.9 ? (from < n * 0.45 ? 0x74ae90 : C.bronze) : met(n > 0.6 ? 0x9a7a40 : 0x86683a);
  });
  return f.done({ whole: true });
}

export const parts = {
  materials: {
    starbrass, starglass, bullbrass, boilerheart, tideshell, tidevalve, nightchitin, stingglass, manequill, ninthspring, wyrmscale, wyrmcoil, sunshard,
    gravesilver, wintervelvet, moonpelt, silverlink, larderhook, larderhide, larderheart, candlesilk, widoweye, fiendstone, tollbronze,
  },
};
