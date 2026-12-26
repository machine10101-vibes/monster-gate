import { SKIN, pieces, trio } from './dwarfKit.js';
import { carve } from './carveKit.js';
import { TAU, UP, along, blobby, cross, dot, go, hash3, lerp3, limb, mix, polar, shade, shell, stonesRound, sub, unit, vnoise } from './formKit.js';
import { crust, curve, moss, strand, tuft, weed } from './drownedKit.js';
import { chest } from './villageProps.js';
import { BRONZE, GOLD, KELP, LAMP, STONE, blade, bronze, dragonHead, egg, meet, melt, ramp, rod, stone, tideline, worn } from './tideKit.js';

/**
 * What the people of the lagoon built under Mirrormere for the dragon they feared: the drowned temple that the Drowned
 * Grotto (src/world/tideDen.js) is dressed with. Sea-dragons of pale stone, columns, lamps, stones cut with the tide's
 * own sign, a fallen king, and what Grandiose has been paid over the years. Metres, y up; shaped by seed alone.
 */

const luck = (seed, salt) => (a, b = 0) => hash3(a, b, seed, salt);
const RUBBLE = [STONE[2], STONE[3], STONE[1], STONE[4]];

/* ------------------------------------------------------------ the sea-dragons ------------------------------------------------------------ */

/**
 * Two stone sea-dragons rising from the water on either side of the way, their necks meeting over it, one great pearl
 * held alight between their jaws. `half` is how far each stands from the middle, in metres. It spans along x.
 */
export function buildDragonArch(half, seed = 1) {
  const [K, G] = trio(seed);
  const line = 1.35;
  const rows = 72;
  for (const s of [-1, 1]) {
    const way = curve([[s * half, -1.75, 0], [s * (half + 0.42), 1.75, 0], [s * half * 0.98, 5.25, 0], [s * half * 0.72, 7.75, 0], [s * half * 0.42, 8.85, 0], [s * 2.62, 8.62, 0], [s * 2.2, 8.45, 0]], 7);
    const thick = (t) => 0.86 - t * 0.36 + Math.sin(Math.min(1, t * 4) * Math.PI) * 0.05;
    // Scales everywhere, their lips lapping the row above by turns; banded plates down the throat.
    const m = way.length - 1;
    const sides = 14;
    const spot = (j, k) => {
      const q = (((j % sides) + sides) % sides / sides) * TAU;
      const belly = Math.cos(q) < -0.6;
      const row = k >> 1;
      const lap = k % 2 ? 0.94 : 0.06;
      const t = Math.max(0, Math.min(m - 0.001, ((row + lap + (belly ? 0 : j % 2 ? 0.25 : -0.25)) * 2 * m) / rows));
      const i = Math.floor(t);
      const f = unit(sub(way[i + 1], way[i]));
      const out = [f[1] * s, -f[0] * s, 0];
      const r = thick(t / m) * (k % 2 ? 0.93 : 1.05);
      return { p: go(go(lerp3(way[i], way[i + 1], t - i), out, Math.cos(q) * r), [0, 0, 1], Math.sin(q) * r), n: go([0, 0, Math.sin(q)], out, Math.cos(q)), belly };
    };
    K.of(SKIN.STONE);
    shell(K, sides, rows - 1, (j, k) => spot(j, k).p, null, {
      wrap: true, side: s, smooth: 0.35, stuff: SKIN.STONE,
      paint: (j, k) => {
        const { p, n, belly } = spot(j, k);
        return worn(p, n, seed + (s > 0 ? 5 : 0), (k % 2 ? 0.02 : -0.2) + (belly ? 0.14 : 0.04) + (hash3(j, k >> 1, seed, 759) - 0.5) * 0.12, line);
      },
    });
    // A crest of blades up the outside of the neck.
    for (let k = 0; k < 11; k++) {
      const i = 9 + k * 2.6;
      const [a, b] = [way[Math.floor(i)], way[Math.floor(i) + 1]];
      const f = unit(sub(b, a));
      const out = [f[1] * s, -f[0] * s, 0];
      const r = thick(i / (way.length - 1));
      const long = 0.95 - Math.abs(k - 4) * 0.055;
      blade(K, go(lerp3(a, b, i % 1), out, r * 0.84), go(go([0, 0, 0], out, long), f, -long * 0.62), go([0, 0, 0], f, 0.24), 0.07, BRONZE[k % 2 ? 2 : 1]);
    }
    dragonHead(K, G, [s * 2.52, 8.42, 0], { yaw: -s * TAU * 0.25, pitch: 0.36 }, { gape: 1.2, seed: seed * 3 + s, step: 0.14 });
    tideline(K, [s * (half + 0.36), 0, 0], 0.88, 1.0, 1.9, seed * 7 + s, { weeds: 7, shells: 16, len: 0.9 });
  }
  pearl(G, [0, 7.05, 0], 0.58, seed, { sides: 14, rows: 8 });
  return pieces(K, G);
}

/** A pearl that is alight: pale at the top, blue below, its bands drifting round it. */
function pearl(G, c, r, seed, { sides = 18, rows = 11 } = {}) {
  blobby(G, c, r, null, {
    sides, rows, stuff: SKIN.BARE, smooth: 0,
    paint: (i, j) => {
      const v = (j / rows) * 0.9 + 0.12 + (vnoise(Math.cos((i / sides) * TAU) * 1.6 + 7 + j * 0.3, Math.sin((i / sides) * TAU) * 1.6 + 7, seed) - 0.5) * 0.7;
      return ramp([0x4ab4e8, 0x8fdcff, 0xd2f4ff, 0xffffff, 0xffffff], v);
    },
  });
}

/** Where the water leaves the mouth of the spout below: metres up from its foot and out from the wall. */
export const SPOUT = { y: 4.05, z: 3.2 };
/** A great stone dragon's head set in the cave's wall, jaws wide, for the lake above to pour through. Its back is to -z. */
export function buildDragonSpout(seed = 1) {
  const [K, G] = trio(seed);
  const c = [0, 4.65];
  const line = 2.6;
  // The ring of stone it is set in: voussoirs, a wave cut round their faces.
  const n = 22;
  for (let k = 0; k < n; k++) {
    const [a, b] = [((k + 0.03) / n) * TAU, ((k + 0.97) / n) * TAU];
    const m = (a + b) / 2;
    const r1 = 3.32 + luck(seed, 742)(k) * 0.12;
    const at = (q, r, z) => [c[0] + Math.cos(q) * r, c[1] + Math.sin(q) * r, z];
    const z1 = 0.05 + luck(seed, 742)(k, 1) * 0.08;
    const e = 0.07;
    const tone = worn([Math.cos(m) * 3, c[1] + Math.sin(m) * 3, 0], [0, Math.sin(m) * 0.6, 1], seed, (luck(seed, 742)(k, 2) - 0.5) * 0.16, line);
    K.of(SKIN.STONE).next();
    const [i0, i1, o0, o1] = [at(a + e / 3, 2.42 + e, z1), at(b - e / 3, 2.42 + e, z1), at(a + e / 3, r1 - e, z1), at(b - e / 3, r1 - e, z1)];
    K.face([i0, o0, o1, i1], [0, 0, 1], tone);
    K.face([o0, o1, at(b, r1, z1 - e), at(a, r1, z1 - e)], [Math.cos(m), Math.sin(m), 0.8], shade(tone, 1.16));
    K.face([i0, i1, at(b, 2.42, z1 - e), at(a, 2.42, z1 - e)], [-Math.cos(m), -Math.sin(m), 0.8], shade(tone, 0.9));
    K.face([at(a, r1, z1 - e), at(b, r1, z1 - e), at(b, r1, -1), at(a, r1, -1)], [Math.cos(m), Math.sin(m), 0], shade(tone, 0.86));
    K.face([at(a, 2.42, z1 - e), at(b, 2.42, z1 - e), at(b, 2.42, -1), at(a, 2.42, -1)], [-Math.cos(m), -Math.sin(m), 0], shade(tone, 0.6));
    // Two blocks of it hold one length of the wave.
    const wave = Array.from({ length: 4 }, (_, i) => {
      const q = a + ((b - a) * i) / 3;
      return at(q, 2.87 + Math.sin(q * 11) * 0.2, z1 + 0.012);
    });
    for (let i = 0; i < 3; i++) for (const [w0, w1, tint] of [[-0.075, 0.03, STONE[0]], [0.03, 0.08, STONE[5]]]) {
      const [p, q] = [wave[i], wave[i + 1]];
      const o = (v, w) => go(v, unit([v[0], v[1] - c[1], 0]), w);
      K.face([o(p, w0), o(p, w1), o(q, w1), o(q, w0)], [0, 0, 1], tint);
    }
  }
  // Its neck coming out of the dark.
  K.face(Array.from({ length: 16 }, (_, k) => [Math.cos((k / 16) * TAU) * 2.5, c[1] + Math.sin((k / 16) * TAU) * 2.5, -0.9]), [0, 0, 1], 0x121d24);
  limb(K, [[0, 4.5, -0.95], [0, 4.85, -0.2], [0, 5.05, 0.7]], (t, q) => (1.95 - t * 0.6) * (Math.round((q / TAU) * 18) % 2 ? 1.03 : 0.96), null, {
    sides: 18, smooth: 0.5, stuff: SKIN.STONE, paint: (t, q, k, j) => worn([Math.sin(q) * 2, 4.7 + Math.cos(q) * 2, 0], [0, Math.cos(q), 0.3], seed, ((j + k) % 2 ? 0.08 : -0.12) - (1 - t) * 0.2, line),
  });
  dragonHead(K, G, [0, 5.0, 0.12], { size: 2.02 }, { gape: 1.55, seed, line: -0.8, step: 0.115, throat: true, swept: 0.45 });
  for (let k = 0; k < 7; k++) {
    const q = Math.PI * (1.12 + k * 0.127);
    weed(K, [Math.cos(q) * 3.0, c[1] + Math.sin(q) * 3.0, 0.14], { n: 4, len: 0.9 + luck(seed, 743)(k) * 0.6, w: 0.13, wide: 0.6, seed: seed * 7 + k });
  }
  for (let k = 0; k < 4; k++) moss(K, [-1.6 + k * 1.1, c[1] + Math.sqrt(3.38 ** 2 - (-1.6 + k * 1.1) ** 2) - 0.02, -0.4], 0.4, seed * 5 + k, 0.1);
  return pieces(K, G);
}

/* ------------------------------------------------------------ what stands along the way ------------------------------------------------------------ */

/** A lamp for the trail: a bronze sea-serpent wound up a post, a blue light caged above its head. */
export function buildSerpentLamp(seed = 1) {
  const [K, G] = trio(seed);
  // Two steps of stone, the tide's crust on them, and the post.
  K.of(SKIN.STONE);
  K.turn([0, 0, 0], 'y', [[0.47, -0.05], [0.47, 0.17, stone(0.3)], [0.43, 0.21, stone(0.7)], [0.34, 0.22, stone(0.55)], [0.34, 0.36, stone(0.42)], [0.3, 0.4, stone(0.74)], [0.2, 0.41, stone(0.5)]], { sides: 8, smooth: false, spin: 0.3927 });
  K.turn([0, 0, 0], 'y', [[0.19, 0.4], [0.17, 0.52, stone(0.44)], [0.125, 0.6, stone(0.7)], [0.115, 1.6, stone(0.56)], [0.105, 2.86, stone(0.62)], [0.15, 2.95, stone(0.76)]], { sides: 8 });
  // The serpent: three turns and a half up the post, its back scaled, its head reared out under the lamp.
  const up = (t) => {
    const a = t * 22 + seed;
    const r = 0.235 - t * 0.02;
    return [Math.cos(a) * r, 0.42 + t * 2.36, Math.sin(a) * r];
  };
  const end = up(1);
  const f = unit([end[0], 0, end[2]]);
  const way = [...along(up, 46), go(go(end, f, 0.08), UP, 0.06), go(go(end, f, 0.17), UP, 0.09)];
  K.of(SKIN.BRASS);
  limb(K, way, (t) => 0.028 + Math.sin(Math.min(1, t * 1.5 + 0.06) * Math.PI * 0.5) * 0.066, null, {
    sides: 6, stuff: SKIN.BRASS, smooth: 0.7,
    paint: (t, q, k, j) => bronze(Math.cos(q) * 0.16 + ((k + j) % 2 ? 0.66 : 0.38), k, j, seed),
  });
  const h = way.at(-1);
  blobby(K, go(h, f, 0.07), [0.13, 0.085, 0.13], null, { sides: 7, rows: 4, stuff: SKIN.BRASS, paint: (i, j) => bronze(0.3 + j * 0.14, i, j, seed) });
  limb(K, [go(h, f, 0.1), go(go(h, f, 0.26), UP, -0.02)], (t) => 0.085 - t * 0.035, null, { sides: 6, capB: BRONZE[2], stuff: SKIN.BRASS, paint: (t, q) => bronze(0.55 + Math.cos(q) * 0.25) });
  const e = [-f[2], 0, f[0]];
  for (const s of [-1, 1]) {
    G.orb(go(go(go(h, f, 0.12), e, s * 0.085), UP, 0.05), 0.024, 0x7ffcff, { rows: 3, sides: 5 });
    blade(K, go(go(go(h, f, 0.0), e, s * 0.08), UP, 0.0), go(go([0, 0, 0], e, s * 0.2), f, -0.1), [0, 0.09, 0], 0.012, BRONZE[2]);
  }
  // The lamp: a shell for its foot, four bars, a roof drawn up to a point, and the light.
  K.turn([0, 0, 0], 'y', [[0.12, 2.92], [0.31, 3.0, BRONZE[2], SKIN.BRASS], [0.34, 3.05, BRONZE[3], SKIN.BRASS], [0.3, 3.08, BRONZE[1], SKIN.BRASS], [0, 3.08, BRONZE[1], SKIN.BRASS]], { sides: 8 });
  for (let k = 0; k < 4; k++) {
    const [x, , z] = polar(k * TAU / 4 + 0.785, 0.285);
    K.of(SKIN.BRASS).line([[x, 3.05, z], [x * 1.12, 3.45, z * 1.12], [x, 3.88, z]], 0.026, BRONZE[2], { sides: 5, stuff: SKIN.BRASS, ends: false });
  }
  K.turn([0, 0, 0], 'y', [[0, 3.86], [0.36, 3.85, BRONZE[0], SKIN.BRASS], [0.37, 3.9, BRONZE[3], SKIN.BRASS], [0.2, 3.98, BRONZE[2], SKIN.BRASS], [0.1, 4.08, BRONZE[2], SKIN.BRASS], [0.045, 4.12, BRONZE[1], SKIN.BRASS], [0.06, 4.17, BRONZE[4], SKIN.BRASS], [0, 4.25, BRONZE[3], SKIN.BRASS]], { sides: 8 });
  G.turn([0, 0, 0], 'y', [[0, 3.1], [0.15, 3.13, LAMP[0]], [0.225, 3.3, LAMP[1]], [0.19, 3.5, LAMP[2]], [0.09, 3.68, LAMP[1]], [0, 3.8, LAMP[1]]], { sides: 9 });
  tuft(K, polar(seed + 2, 0.46, 0), { n: 5, len: 0.36, w: 0.07, seed: seed * 3, from: seed + 1, to: seed + 3 });
  crust(K, (a, b) => {
    const q = (Math.floor(a * 8) + 0.5) * TAU / 8 + (a * 8 % 1 - 0.5) * 0.5;
    return [[Math.cos(q) * 0.445, 0.04 + b * 0.12, Math.sin(q) * 0.445], [Math.cos(q), 0.1, Math.sin(q)]];
  }, 7, 0.035, seed);
  return pieces(K, G);
}

/** One stone of the trail's kerb, a metre long, a running wave cut in its outer face (+z). `seed` 3 and 4 have lost a piece. */
export function buildKerb(seed) {
  const [K] = trio(seed);
  const s = luck(seed, 744);
  const n = 5;
  const X = Array.from({ length: n + 1 }, (_, i) => (i / n - 0.5) * 1.0);
  const lost = (i) => (seed > 2 ? [0.3, 0.17, 0.05, 0, 0, 0][seed === 3 ? i : n - i] * (0.8 + s(i, 1) * 0.4) : 0) + s(i, 2) * 0.012;
  // Across it from the way to the water: its inner foot, its broken edges, its crown.
  const across = (i) => {
    const d = lost(i);
    return [[0, -0.22], [0.52 - d, -0.225], [0.6 - d, -0.16], [0.62 - d * 1.1, 0.13], [0.55 - d, 0.215], [0.5 - d, 0.235], [0, 0.235]];
  };
  const tones = [0.34, 0.62, 0.72, 0.64, 0.5, 0.46];
  K.of(SKIN.STONE);
  shell(K, n, 6, (i, j) => [X[i], across(i)[j][0], across(i)[j][1]], (i, j) => shade(stone(tones[j] - (seed > 2 && lost(i) > 0.08 && j > 0 && j < 4 ? -0.1 : 0)), 0.93 + hash3(i >> 1, j, seed, 745) * 0.14), { stuff: SKIN.STONE, smooth: 0.15 });
  for (const e of [0, n]) K.face(across(e).map(([y, z]) => [X[e], y, z]), [e ? 1 : -1, 0, 0], stone(0.4), { stuff: SKIN.STONE });
  // The wave, dark in its groove and light along its lower lip.
  K.next();
  const m = 8;
  const y = (i) => 0.27 + Math.sin((i / m) * TAU) * 0.11;
  for (let i = 0; i < m; i++) for (const [a, b, c] of [[-0.012, 0.034, stone(0.1)], [-0.034, -0.012, stone(0.84)]]) {
    const [p, q] = [(i / m - 0.5) * 0.98, ((i + 1) / m - 0.5) * 0.98];
    K.face([[p, y(i) + a, 0.239], [p, y(i) + b, 0.239], [q, y(i + 1) + b, 0.239], [q, y(i + 1) + a, 0.239]], [0, 0, 1], c, { stuff: SKIN.STONE });
  }
  return pieces(K);
}

/** The flutes of a column at radius r: arrises and hollows by turns, `n` of them. */
const FLUTES = 12;
const fluted = (j) => (j % 2 ? 0.915 : 1);
/** A drum of a column, standing on y0 and `h` high, `r0` to `r1` thick; `top(i)` breaks its upper edge. */
function drum(K, y0, h, r0, r1, seed, { top = null, line = -1e9, cap = false, foot = false } = {}) {
  const nu = FLUTES * 2;
  const turn = hash3(seed, 1, 3, 746) * 0.05;
  const rows = [[0, 0.95], [0.05, 1], [0.35, 1], [0.68, 1], [0.95, 1], [1, 0.95]];
  const at = (i, k) => {
    const m = ((i % nu) + nu) % nu;
    const [t, w] = rows[k];
    const q = (m / nu) * TAU + turn;
    const high = top && k > 3 ? top(m) : h;
    const y = y0 + (k > 3 ? high - (k === 4 ? Math.min(0.09, high * 0.05) : 0) : t * (top ? Math.min(h, top(m)) : h));
    const r = (r0 + (r1 - r0) * t) * w * (t > 0 && t < 1 ? fluted(m) : 0.98);
    return [Math.cos(q) * r, y, Math.sin(q) * r];
  };
  const tone = (hash3(seed, 2, 3, 746) - 0.5) * 0.12;
  shell(K, nu, rows.length - 1, at, null, {
    wrap: true, smooth: 0.35, stuff: SKIN.STONE,
    paint: (i, k, p) => worn(p, [p[0], 0, p[2]].map((v) => v / 1.2), seed, tone + (i % 2 ? -0.2 : 0.08) + (k === 0 || k === 5 ? -0.12 : 0), line),
  });
  const rim = (k) => Array.from({ length: nu }, (_, i) => at(i, k));
  if (cap) {
    // The bed it broke at: a ring part way in, lying lower or higher as it broke, and the middle.
    const R = rim(5);
    const mean = R.reduce((v, p) => v + p[1], 0) / nu;
    const rough = Math.max(...R.map((p) => p[1])) - Math.min(...R.map((p) => p[1]));
    const inner = R.map((p, i) => {
      const q = R[(i + nu - 1) % nu];
      return [p[0] * 0.56, (p[1] + q[1]) * 0.3 + mean * 0.4 + (hash3(i >> 1, 5, seed, 746) - 0.6) * rough * 0.4, p[2] * 0.56];
    });
    const c = [0, inner.reduce((v, p) => v + p[1], 0) / nu, 0];
    const tone_ = (i, k) => stone(0.6 + (hash3(i >> 1, k, seed, 746) - 0.5) * 0.2);
    for (let i = 0; i < nu; i++) {
      const n = (i + 1) % nu;
      K.face([R[i], R[n], inner[n], inner[i]], UP, tone_(i, 4), { stuff: SKIN.STONE });
      K.face([inner[i], inner[n], c], UP, tone_(i, 6), { stuff: SKIN.STONE });
    }
  }
  if (foot) K.face(rim(0), [0, -1, 0], stone(0.5), { stuff: SKIN.STONE });
  return at;
}
/** A capital of eight scallops opening out under a slab, on y0, 1.76 high; one that has lost its slab shows the bed it lay on. */
function capital(K, y0, r, seed, slab = true) {
  K.turn([0, y0, 0], 'y', [[r * 1.0, -0.02], [r * 1.09, 0.05, stone(0.7), SKIN.STONE], [r * 1.0, 0.12, stone(0.46), SKIN.STONE], [r * 1.02, 0.4, stone(0.36), SKIN.STONE], [r * 1.24, 1.2, stone(0.34), SKIN.STONE]], { sides: 16 });
  for (let k = 0; k < 8; k++) {
    const m = (k / 8) * TAU;
    const at = (i, j) => {
      const u = (i / 6 - 0.5) * 2;
      const t = j / 3;
      const q = m + u * 0.4 * (0.24 + Math.sin(Math.min(1, t * 1.02) * 1.75) * 0.8);
      const lip = r * (1.03 + t ** 1.7 * 0.62) * (1 - u * u * 0.06 * t) * (i % 2 ? 0.965 : 1.02);
      return [Math.cos(q) * lip, y0 + 0.12 + t * (1.1 - u * u * 0.34), Math.sin(q) * lip];
    };
    shell(K, 6, 3, at, null, { stuff: SKIN.STONE, smooth: 0.4, paint: (i, j) => shade(stone(0.42 + j * 0.13 + (hash3(k, 1, seed, 747) - 0.5) * 0.1), i % 2 ? 0.76 : 1.1) });
    // The lip of the shell, turned over.
    for (let i = 0; i < 6; i++) {
      const [p, q] = [at(i, 3), at(i + 1, 3)];
      const back = (v) => [v[0] * 0.9, v[1] - 0.03, v[2] * 0.9];
      K.face([p, q, back(q), back(p)], UP, stone(0.8), { stuff: SKIN.STONE });
    }
  }
  if (!slab) {
    K.of(SKIN.STONE).turn([0, y0, 0], 'y', [[r * 1.24, 1.2], [r * 1.3, 1.3, stone(0.5)], [0, 1.27, stone(0.7)]], { sides: 16 });
    return;
  }
  const w = 1.5;
  for (const [a, b, o, c] of [[1.22, 1.34, 0.16, 0.42], [1.34, 1.66, 0, 0.58], [1.66, 1.74, 0.07, 0.74]]) K.of(SKIN.STONE).box(-w + o, y0 + a, -w + o, w - o, y0 + b, w - o, stone(c), { stuff: SKIN.STONE });
}

/** A fluted column of the drowned temple. Whole ones carry a capital of shells; `broken` ones end where they snapped. */
export function buildTideColumn(seed, tall = 52, broken = false) {
  const [K] = trio(seed);
  const s = luck(seed, 748);
  const H = tall * 0.125 - 0.125;
  const line = 3.05;
  K.of(SKIN.STONE);
  K.turn([0, 0, 0], 'y', [[1.46, -0.125], [1.46, 0.3, (k) => shade(mix(stone(0.32), KELP[1], 0.42), 0.9 + s(k, 1) * 0.2)], [1.4, 0.38, stone(0.5)], [1.24, 0.38, mix(stone(0.4), KELP[2], 0.4)], [1.34, 0.5, mix(stone(0.44), KELP[1], 0.3)], [1.32, 0.62, stone(0.54)], [1.12, 0.72, mix(stone(0.6), KELP[2], 0.3)]], { sides: 18, smooth: false });
  const n = Math.max(1, Math.round((H - 0.7) / 1.88));
  const each = (H - 0.7) / n;
  const r = (y) => 1.09 - (y / H) * 0.12;
  for (let k = 0; k < n; k++) {
    const y = 0.7 + k * each;
    const last = broken && k === n - 1;
    const slope = s(3) * TAU;
    const top = last ? (i) => {
      const q = (i / (FLUTES * 2)) * TAU;
      return Math.max(0.24, each * 0.62 + Math.cos(q - slope) * each * 0.3 + (vnoise(Math.cos(q) * 2 + 5, Math.sin(q) * 2 + 5, seed) - 0.5) * 0.9);
    } : null;
    drum(K, y, each, r(y), r(y + each), seed * 9 + k, { line, top, cap: last });
  }
  if (broken) {
    stonesRound(K, 1.75, 5, 0.34, RUBBLE, seed, { spread: 0.24 });
    for (let k = 0; k < 2; k++) moss(K, [0.2 + k * 0.3 - 0.3, H - each * 0.52 + 0.06, (k - 0.5) * 0.5], 0.26, seed + k, 0.1);
  } else capital(K, H, 0.98, seed);
  tideline(K, [0, 0, 0], 1.02, Math.min(1.4, H * 0.32), Math.min(3.0, H * 0.42), seed, { weeds: 8, shells: 22, len: 0.8 });
  for (let k = 0; k < 4; k++) tuft(K, polar(k * 1.7 + seed, 1.4, 0.0), { n: 5, len: 0.5, w: 0.09, seed: seed * 5 + k, from: k * 1.7 + seed - 1.2, to: k * 1.7 + seed + 1.2 });
  return pieces(K);
}

/** Drums of a column that fell, lying in a row where they rolled, the last with its shells to the sky. */
export function buildFallenColumn(seed) {
  const [K] = trio(seed);
  const s = luck(seed, 749);
  for (let k = 0; k < 3; k++) {
    const z = (s(k, 1) - 0.5) * 0.74;
    const yaw = (s(k, 2) - 0.5) * 0.3;
    K.in([-3.56 + k * 2.46, 0.68, z], { yaw, roll: -TAU / 4 }, () => {
      // (Lying down: its own up is along x.)
      K.in([0, 0, 0], s(k, 3) * 3, () => {
        if (k < 2) drum(K, 0, 2.1, 1.0, 0.98, seed * 4 + k, { foot: true, top: (i) => 2.1 - (hash3(i >> 2, k, seed, 750) > 0.6 ? 0.22 : 0), cap: true });
        else {
          drum(K, 0, 0.92, 0.99, 0.97, seed * 4 + k, { foot: true });
          capital(K, 0.9, 0.95, seed, false);
        }
      });
    });
    // Moss along its back, weed down its sides, barnacles in its flutes.
    for (let m = 0; m < 3; m++) moss(K, [-3.2 + k * 2.46 + m * 0.62, 1.58 + (k === 2 && m > 1 ? 0.3 : 0), z + (s(k, m + 4) - 0.5) * 0.5], 0.3, seed * 3 + k * 5 + m, 0.09);
    for (const e of [-1, 1]) weed(K, [-2.6 + k * 2.46, 1.35, z + e * 0.72], { n: 6, len: 0.9, w: 0.1, wide: 1.3, side: [1, 0, 0], out: [0, 0.42, e * 0.9], seed: seed * 13 + k * 2 + e, off: 0.06 });
    crust(K, (a, b) => {
      const q = 0.1 + b * 0.8;
      const e = a > 0.5 ? 1 : -1;
      return [[-3.4 + k * 2.46 + (a * 2 % 1) * 1.7, 0.68 + Math.sin(q) * 0.95, z + e * Math.cos(q) * 0.97], [0, Math.sin(q), e * Math.cos(q)]];
    }, 7, 0.06, seed + k);
  }
  for (let k = 0; k < 6; k++) K.of(SKIN.STONE).chunk([-3 + s(k, 8) * 6, 0.05, (k % 2 ? 1 : -1) * (1.0 + s(k, 9) * 0.25)], [0.2 + s(k, 10) * 0.16, 0.16, 0.2], RUBBLE[k % 4], { seed: seed * 7 + k, n: 7, turn: k, under: 0.4 });
  for (let k = 0; k < 4; k++) tuft(K, [-2.6 + k * 1.7, 0, (k % 2 ? 1 : -1) * 0.92], { n: 5, len: 0.5, w: 0.09, seed: seed * 2 + k, from: k % 2 ? 0.3 : 3.5, to: k % 2 ? 2.8 : 5.9 });
  return pieces(K);
}

/** A tide-stone: a tall slab cut with the sign of the lagoon, a wave that turns in on itself, alight in its grooves. */
export function buildTideStone(seed) {
  const [K, G] = trio(seed);
  const s = luck(seed, 751);
  const H = 5.05;
  const e = 0.11;
  const wide = (y) => {
    const t = y / H;
    return 1.36 - t * 0.28 - Math.max(0, t - 0.74) ** 1.7 * 4.6 + (hash3(Math.round(y * 2.2), 1, seed, 752) - 0.5) * 0.07;
  };
  const rows = 13;
  // Round it at a height: the front, its broken edges, its rough back.
  const at = (i, j) => {
    const y = -0.13 + (j / rows) * (H + 0.13);
    const w = wide(Math.max(0, y));
    const chip = hash3(i, j, seed, 753) > 0.72 ? 0.07 : 0;
    const P = [[-w, -0.3], [-w, 0.4], [-w + e + chip, 0.52], [-w * 0.34, 0.52], [w * 0.34, 0.52], [w - e - chip, 0.52], [w, 0.4], [w, -0.3], [w * 0.6, -0.5], [0, -0.56], [-w * 0.6, -0.5]];
    const [x, z] = P[((i % 11) + 11) % 11];
    return [x, y, z * (1 - Math.max(0, y / H - 0.86) * 0.9)];
  };
  K.of(SKIN.STONE);
  shell(K, 11, rows, at, null, {
    wrap: true, side: -1, smooth: 0.3, stuff: SKIN.STONE,
    paint: (i, j, p) => worn(p, [0, 0, p[2]], seed, (i % 11 > 1 && i % 11 < 6 ? 0.02 : -0.06) + (p[1] / H) * 0.08 + (s(i, j + 40) - 0.5) * 0.1, 1.0),
  });
  K.face(Array.from({ length: 11 }, (_, i) => at(i, rows)), UP, stone(0.74), { stuff: SKIN.STONE });
  // The sign, cut deep: dark at the edge of its groove, light down in it.
  const cutLine = (pts, w) => {
    const z = 0.523;
    for (let k = 0; k + 1 < pts.length; k++) {
      const [a, b] = [pts[k], pts[k + 1]];
      const n = (i) => {
        const [p, q] = [pts[Math.max(0, i - 1)], pts[Math.min(pts.length - 1, i + 1)]];
        const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
        return [-(q[1] - p[1]) / l, (q[0] - p[0]) / l];
      };
      const [u, v] = [n(k), n(k + 1)];
      const strip = (S, r0, r1, c, d) => S.face([[a[0] + u[0] * r0, a[1] + u[1] * r0, z + d], [a[0] + u[0] * r1, a[1] + u[1] * r1, z + d], [b[0] + v[0] * r1, b[1] + v[1] * r1, z + d], [b[0] + v[0] * r0, b[1] + v[1] * r0, z + d]], [0, 0, 1], c, { stuff: S === K ? SKIN.STONE : SKIN.BARE });
      strip(K, -w, w, 0x14303a, 0);
      const t = k / (pts.length - 2);
      strip(G, -w * 0.52, w * 0.52, mix(LAMP[0], LAMP[1], 0.3 + 0.7 * Math.sin(t * Math.PI)), 0.004);
      const low = (u[1] + v[1]) / 2;
      if (Math.abs(low) > 0.25) strip(K, low > 0 ? -w - 0.035 : w, low > 0 ? -w : w + 0.035, stone(0.88), 0.002);
    }
  };
  const flip = seed % 2 ? 1 : -1;
  cutLine(Array.from({ length: 47 }, (_, k) => {
    const a = (k / 46) * TAU * 2.45;
    const r = 0.06 + (k / 46) * 0.86;
    return [Math.cos(a + 0.6) * r * flip, 3.05 + Math.sin(a + 0.6) * r];
  }), 0.062);
  for (const y of [0.98, 1.46]) cutLine(Array.from({ length: 17 }, (_, k) => [(k / 16 - 0.5) * 1.9, y + Math.sin((k / 16) * TAU * 2 + seed) * 0.12]), 0.05);
  // Small marks down both edges, a hand's breadth each.
  for (const x of [-1, 1]) for (let k = 0; k < 5; k++) K.box(x * (wide(1.9 + k * 0.5) - 0.24) - 0.045, 1.9 + k * 0.5, 0.519, x * (wide(1.9 + k * 0.5) - 0.24) + 0.045, 2.02 + k * 0.5, 0.526, stone(0.14), { stuff: SKIN.STONE, skip: 'budlr' });
  for (let k = 0; k < 5; k++) weed(K, [-1.0 + k * 0.5, 0.75 + s(k, 1) * 0.5, 0.53], { n: 3, len: 0.7, w: 0.1, wide: 0.34, seed: seed * 7 + k });
  for (const x of [-0.5, 0.2]) moss(K, [x, H - 0.02, 0], 0.24, seed * 3 + x * 10, 0.1);
  crust(K, (a, b) => [[(a - 0.5) * 2.4, 0.2 + b * 0.7, 0.52], [0, 0, 1]], 10, 0.06, seed);
  for (let k = 0; k < 5; k++) tuft(K, [-1.15 + k * 0.58, 0, 0.54], { n: 4, len: 0.42, w: 0.08, seed: seed * 4 + k, from: 0.3, to: 2.8 });
  stonesRound(K, 1.5, 5, 0.2, RUBBLE, seed, { squash: 0.5 });
  return pieces(K, G);
}

/* ------------------------------------------------------------ the fallen king ------------------------------------------------------------ */

/** The head of a colossus, crowned and bearded, lying where it came down, the water to its cheek. It looks to +z. */
export function buildFallenKing(seed = 1) {
  const [K] = trio(seed);
  const s = luck(seed, 754);
  const line = 0.55;
  const parts = [egg([0, 2.55, 0], [1.46, 1.92, 1.5]), rod([0, 3.2, 1.3], [0, 2.42, 1.86], 0.15, 0.24), egg([0, 2.36, 1.7], [0.36, 0.2, 0.24]), rod([-1.0, 3.3, 1.02], [-0.16, 3.2, 1.5], 0.22, 0.17), rod([1.0, 3.3, 1.02], [0.16, 3.2, 1.5], 0.22, 0.17), rod([-0.36, 1.82, 1.5], [0.36, 1.82, 1.5], 0.15), rod([-0.28, 1.62, 1.46], [0.28, 1.62, 1.46], 0.17), egg([0, 1.2, 1.3], [0.5, 0.4, 0.36])];
  for (const e of [-1, 1]) parts.push(egg([e * 0.72, 2.3, 1.02], [0.5, 0.46, 0.5]), egg([e * 1.5, 2.66, 0], [0.2, 0.46, 0.34]));
  const flesh = melt(0.24, ...parts);
  const sockets = [-1, 1].map((e) => egg([e * 0.6, 2.88, 1.5], [0.38, 0.23, 0.3]));
  const lids = [-1, 1].map((e) => egg([e * 0.6, 2.85, 1.2], [0.31, 0.21, 0.26]));
  const face = (x, y, z) => Math.min(Math.max(flesh(x, y, z), -Math.min(sockets[0](x, y, z), sockets[1](x, y, z))), lids[0](x, y, z), lids[1](x, y, z));
  K.of(SKIN.STONE);
  carve(K, face, [-1.95, 0.1, -1.75, 1.95, 4.35, 2.35], {
    step: 0.185, smooth: 0.8, stuff: SKIN.STONE, seed,
    color: (p, n) => {
      const lid = p[2] > 1.1 && Math.abs(Math.abs(p[0]) - 0.6) < 0.36 && Math.abs(p[1] - 2.86) < 0.24;
      return worn(p, n, seed, lid ? (p[1] < 2.8 ? -0.3 : 0.06) : p[2] > 1.3 && Math.abs(p[1] - 1.72) < 0.05 && Math.abs(p[0]) < 0.5 ? -0.4 : 0, line);
    },
  });
  // The line of his mouth and of his closed eyes, and a crack from crown to jaw.
  const drawn = (pts, w, c) => {
    const P = pts.map(([x, y]) => meet(face, [x, y, 3], [0, 0, -1]));
    K.next();
    for (let k = 0; k + 1 < P.length; k++) {
      const [[a, n], [b, m]] = [P[k], P[k + 1]];
      const e = unit(cross(sub(b, a), n));
      const [wa, wb] = [w * Math.sin(((k + 0.3) / P.length) * Math.PI), w * Math.sin(((k + 1.3) / P.length) * Math.PI)];
      K.face([go(go(a, e, -wa), n, 0.02), go(go(a, e, wa), n, 0.02), go(go(b, e, wb), m, 0.02), go(go(b, e, -wb), m, 0.02)], go(n, m, 1), c, { stuff: SKIN.STONE });
    }
  };
  drawn(Array.from({ length: 7 }, (_, k) => [(k / 6 - 0.5) * 0.9, 1.72 + Math.cos((k / 6 - 0.5) * 3) * 0.03]), 0.035, STONE[0]);
  for (const e of [-1, 1]) drawn(Array.from({ length: 6 }, (_, k) => [e * 0.6 + (k / 5 - 0.5) * 0.58, 2.8 - Math.sin((k / 5) * Math.PI) * 0.09]), 0.032, STONE[0]);
  drawn(Array.from({ length: 14 }, (_, k) => [0.62 + Math.sin(k * 0.9) * 0.16 + (s(k, 1) - 0.5) * 0.16, 4.0 - k * 0.2]), 0.05, STONE[0]);
  drawn(Array.from({ length: 5 }, (_, k) => [0.56 - k * 0.13, 3.65 - k * 0.08 + (s(k, 2) - 0.5) * 0.1]), 0.03, STONE[0]);
  // The beard: locks like running water, each with its own curl, and a moustache over them.
  const lock = (P, r, k) => limb(K, curve(P, 2), (t, q) => r * (1 - t * 0.72) * (1 + 0.1 * Math.cos(q * 2)), null, {
    sides: 6, stuff: SKIN.STONE, smooth: 0.7, capB: stone(0.4),
    paint: (t, q, m, j) => worn(go(P[0], sub(P.at(-1), P[0]), t), [0, Math.cos(q) * 0.5, 0.6], seed, ((m + j) % 3 === 0 ? -0.2 : 0.06) + (s(k, 5) - 0.5) * 0.12, line),
  });
  for (let k = -5; k <= 5; k++) {
    const x = k * 0.27;
    const a = Math.abs(k);
    lock([[x, 1.62 + a * 0.09, 1.34 - a * a * 0.026], [x * 1.16, 1.0, 1.56 - a * 0.1], [x * 1.12 + Math.sin(k * 2.1) * 0.12, 0.2, 1.5 - a * 0.1], [x * 1.05 + Math.sin(k * 2.1) * 0.34, -0.72 + a * 0.1, 1.2 - a * 0.12]], 0.27, k + 9);
  }
  for (const e of [-1, 1]) {
    lock([[e * 0.08, 2.0, 1.76], [e * 0.42, 1.9, 1.7], [e * 0.78, 1.55, 1.42], [e * 0.86, 1.16, 1.36]], 0.15, 20 + e);
    // Hair before and behind the ear.
    for (let k = 0; k < 4; k++) {
      const a = 0.35 + k * 0.62;
      const [c, d] = [Math.cos(a), Math.sin(a)];
      lock([[e * 1.34 * c + e * 0.1, 3.7, 0.5 - d * 1.36], [e * (1.5 * c + 0.1), 2.7, 0.56 - d * 1.62], [e * (1.44 * c + 0.12), 1.5, 0.5 - d * 1.6], [e * (1.2 * c + 0.1), 0.2, 0.5 - d * 1.3]], 0.3, 30 + k + e);
    }
  }
  // The crown: a band of green bronze, gold still in its cuts, tall leaves and a stone at the foot of each.
  K.of(SKIN.BRASS);
  K.turn([0, 0, -0.06], 'y', [[1.36, 3.86], [1.6, 3.9, BRONZE[1], SKIN.BRASS], [1.66, 3.97, GOLD[2], SKIN.BRASS], [1.6, 4.03, BRONZE[3], SKIN.BRASS], [1.58, 4.32, (k) => bronze(0.44, k, 1), SKIN.BRASS], [1.66, 4.37, GOLD[3], SKIN.BRASS], [1.6, 4.44, GOLD[2], SKIN.BRASS], [1.36, 4.44, BRONZE[1], SKIN.BRASS], [1.34, 4.0, BRONZE[0], SKIN.BRASS]], { sides: 18 });
  for (let k = 0; k < 9; k++) {
    const a = (k / 9) * TAU + TAU / 4;
    const [c, d] = [Math.cos(a), Math.sin(a)];
    const h = k % 2 ? 0.72 : 1.16;
    if (k === 3) continue;
    const p = [c * 1.5, 4.42, d * 1.5 - 0.06];
    blade(K, p, [c * 0.18, h, d * 0.18], [-d * 0.25, 0, c * 0.25], 0.08, k % 2 ? BRONZE[2] : BRONZE[3]);
    K.of(SKIN.BRASS).orb(go(p, [c * 0.19, h, d * 0.19], 1), 0.07, GOLD[3], { rows: 4, sides: 6 });
    K.of(SKIN.ICE).orb([c * 1.6, 4.18, d * 1.6 - 0.06], [0.1, 0.1, 0.1], k % 3 ? 0x2aa8a0 : 0xa83248, { rows: 4, sides: 6 });
  }
  moss(K, [-0.5, 4.32, 0.2], 0.6, seed, 0.12);
  crust(K, (a, b) => {
    const q = 0.2 + a * 2.7;
    return meet(face, [Math.cos(q) * 3, 1.5 + b * 0.7, Math.sin(q) * 3], [-Math.cos(q), 0, -Math.sin(q)]);
  }, 20, 0.075, seed);
  return pieces(K);
}

/** His hand, still up out of the water, still holding the trident. */
export function buildKingsTrident(seed = 1) {
  const [K] = trio(seed);
  const line = 0.55;
  const tone = (p, n, more = 0) => worn(p, n, seed, more, line);
  // The forearm, its sinews drawn, and the cuff of bronze at the wrist.
  const arm = curve([[0, -0.92, -0.1], [0.05, 0.2, 0.0], [0.05, 1.1, 0.1], [0, 2.1, 0.2]], 3);
  K.of(SKIN.STONE);
  limb(K, arm, (t, q) => (0.72 - t * 0.27 + Math.sin(t * 2.6) * 0.06) * (1 + 0.05 * Math.cos(q * 3 + 0.6)), null, { sides: 13, up: [0, 0, 1], stuff: SKIN.STONE, smooth: 0.8, paint: (t, q, k, j) => tone(go(arm[k], [Math.sin(q), 0, Math.cos(q)], 0.6), [0, 0, 0.6], (hash3(k, j, seed, 755) - 0.5) * 0.12 + 0.05 * Math.cos(q * 3 + 0.6)) });
  K.turn([0.02, 1.5, 0.13], 'y', [[0.5, 0], [0.62, 0.03, GOLD[2], SKIN.BRASS], [0.65, 0.09, BRONZE[2], SKIN.BRASS], [0.6, 0.13, BRONZE[1], SKIN.BRASS], [0.6, 0.3, (k) => bronze(0.5, k, 2), SKIN.BRASS], [0.65, 0.34, BRONZE[3], SKIN.BRASS], [0.6, 0.41, GOLD[3], SKIN.BRASS], [0.44, 0.42, BRONZE[1], SKIN.BRASS]], { sides: 16 });
  // The back of the hand, and four fingers and a thumb shut round the shaft.
  carve(K, melt(0.2, egg([0.1, 2.42, 0.06], [0.5, 0.56, 0.44]), egg([0.3, 2.62, 0.2], [0.3, 0.42, 0.4]), rod([0, 1.9, 0.16], [0.06, 2.3, 0.1], 0.4, 0.44)), [-0.6, 1.7, -0.6, 0.85, 3.2, 0.8], { step: 0.14, smooth: 0.8, stuff: SKIN.STONE, seed, color: (p, n) => tone(p, n) });
  for (let k = 0; k < 4; k++) {
    const y = 2.92 - k * 0.265;
    const o = (k === 0 || k === 3 ? 0.03 : 0) + k * 0.012;
    const way = curve([[0.52 - o, y - 0.02, 0.3], [0.4 - o, y + 0.03, 0.62 - o], [0.02, y, 0.72 - o], [-0.36 + o, y - 0.03, 0.5], [-0.32, y - 0.05, 0.16]], 3);
    limb(K, way, (t) => 0.165 - t * 0.03 - (Math.abs(t - 0.52) < 0.05 ? 0.012 : 0), null, { sides: 8, stuff: SKIN.STONE, smooth: 0.8, capB: stone(0.5), paint: (t, q) => tone(way[Math.round(t * 12)], [0, Math.cos(q), 0.2], Math.abs(t - 0.26) < 0.05 || Math.abs(t - 0.52) < 0.05 ? -0.14 : 0.04) });
  }
  const thumb = curve([[-0.24, 2.2, 0.2], [-0.42, 2.56, 0.42], [-0.3, 2.9, 0.56], [0.0, 3.08, 0.5]], 3);
  limb(K, thumb, (t) => 0.19 - t * 0.06, null, { sides: 8, stuff: SKIN.STONE, smooth: 0.8, capB: stone(0.6), paint: (t, q) => tone(thumb[Math.round(t * 9)], [0, Math.cos(q), 0.2], 0.04) });
  // The shaft: bronze, wound with wire at the grip, ringed above it.
  const X = (y) => Math.sin(y * 0.087) * 0.23;
  K.of(SKIN.BRASS);
  K.line(along((t) => [X(-1.15 + t * 7.9), -1.15 + t * 7.9, 0.1 * (1 - t)], 9), (t) => 0.15 - t * 0.02, (t) => bronze(0.44, Math.round(t * 9)), { sides: 9, stuff: SKIN.BRASS });
  for (const y of [3.45, 3.62, 5.0, 6.2, 6.36]) K.turn([X(y), y, 0.045], 'y', [[0.14, 0], [0.2, 0.03, GOLD[2], SKIN.BRASS], [0.2, 0.08, GOLD[3], SKIN.BRASS], [0.14, 0.11, BRONZE[1], SKIN.BRASS]], { sides: 9 });
  // The three tines: a bar that sweeps up to either side, long blades with their barbs.
  const o = X(6.7);
  K.turn([o, 6.44, 0.02], 'y', [[0.15, 0], [0.26, 0.1, GOLD[2], SKIN.BRASS], [0.3, 0.22, GOLD[3], SKIN.BRASS], [0.2, 0.36, GOLD[1], SKIN.BRASS], [0.13, 0.46, GOLD[2], SKIN.BRASS]], { sides: 10 });
  const gilt = (v) => ramp(GOLD, 0.52 + v);
  for (const e of [-1, 0, 1]) {
    const top = e ? 7.35 : 7.75;
    const way = e ? curve([[o, 6.62, 0], [o + e * 0.5, 6.62, 0], [o + e * 0.93, 6.92, 0], [o + e * 0.97, top, 0]], 4) : [[o, 6.8, 0], [o, top, 0]];
    K.line(way, (t) => 0.15 - t * 0.03, (t) => gilt((t - 0.5) * 0.2), { sides: 8, stuff: SKIN.BRASS, ends: false });
    const p = way.at(-1);
    blade(K, go(p, UP, -0.12), [0, e ? 1.75 : 2.05, 0], [0.15, 0, 0], 0.09, GOLD[2], { tip: GOLD[4] });
    for (const s of [-1, 1]) blade(K, go(p, UP, 0.42), [s * 0.36, -0.36, 0], [s * 0.05, 0.2, 0], 0.05, GOLD[2], { tip: GOLD[3] });
  }
  // What the water has hung on it.
  for (let k = 0; k < 4; k++) weed(K, [-0.6 + k * 0.4, 2.24 + (k % 2) * 0.1, k % 2 ? 0.72 : 0.5], { n: 3, len: 0.7, w: 0.09, wide: 0.24, seed: seed * 5 + k });
  strand(K, curve([[o + 0.6, 6.55, 0.14], [o + 0.7, 5.9, 0.2], [o + 0.56, 5.2, 0.1]], 3), 0.16, KELP[2]);
  strand(K, curve([[o - 0.5, 6.55, 0.14], [o - 0.44, 6.0, 0.2], [o - 0.56, 5.6, 0.1]], 3), 0.13, KELP[1]);
  tideline(K, [0.03, 0, -0.02], 0.7, 0.5, 1.1, seed, { weeds: 5, shells: 12, len: 0.6 });
  return pieces(K);
}

/* ------------------------------------------------------------ what he keeps ------------------------------------------------------------ */

/** The Tide's Heart: a scallop as wide as a ship's sail standing at the back of the pool, and in it the great pearl the lagoon rises and falls by. Its back is to -z. */
export function buildTideHeart() {
  const [K, G] = trio(11);
  const NACRE = [0x4c5f86, 0x8c9cc0, 0xb8c4dc, 0xdcd8ec, 0xfaf2f6];
  const ribs = 13;
  const nu = ribs * 6;
  const rows = 11;
  /** The bowl of the shell: `i` across it, `j` from its hinge to its rim. */
  const bowl = (d) => (i, j) => {
    const a = ((i / nu) * 2 - 1) * 1.4;
    const rib = Math.cos((i / 6) * TAU);
    const r = 0.05 + (j / rows) * 0.95;
    const reach = (7.55 + rib * 0.2 * r) * (1 - Math.max(0, Math.abs(a) - 0.95) * 0.42) * r;
    const out = 0.42 + r ** 1.7 * 1.55 + rib * (0.06 + r * 0.15) + (j % 2 ? 0.02 : 0) + d;
    return [Math.sin(a) * reach, 0.2 + Math.cos(a) * reach * 0.985, out - 0.5];
  };
  const [front, back] = [bowl(0.16), bowl(-0.14)];
  shell(K, nu, rows, front, null, {
    stuff: SKIN.BONE, smooth: 0.85, side: -1,
    paint: (i, j) => {
      const rib = Math.cos((i / 6) * TAU);
      const v = 0.42 + rib * 0.2 + (j / rows) * 0.3 + (vnoise(i * 0.15, j * 0.5, 7) - 0.5) * 0.3 - (j % 3 === 2 ? 0.14 : 0);
      // A blush and a green down in the mother of pearl.
      const c = ramp(NACRE, v);
      return mix(c, vnoise(i * 0.08 + 9, j * 0.34, 9) > 0.5 ? 0xf0b8d8 : 0x9ff0e4, Math.abs(vnoise(i * 0.08 + 9, j * 0.34, 9) - 0.5) * 0.7);
    },
  });
  shell(K, nu, rows, back, null, { stuff: SKIN.STONE, smooth: 0.8, side: 1, paint: (i, j) => shade(stone(0.42 + Math.cos((i / 6) * TAU) * 0.14), j % 2 ? 0.88 : 1.06) });
  // Its rim, gilded, and a stone at the end of each rib.
  K.of(SKIN.BRASS);
  const rim = Array.from({ length: nu + 1 }, (_, i) => lerp3(front(i, rows), back(i, rows), 0.5));
  K.line(rim, 0.17, (t) => ramp(GOLD, 0.62 + Math.sin(t * nu * TAU / 6) * 0.2), { sides: 6, stuff: SKIN.BRASS });
  for (let k = 0; k < ribs; k += 2) K.of(SKIN.ICE).orb(go(rim[k * 6 + (k === 0 ? 1 : 0)], [0, 0.02, 0.16], 1), 0.16, k % 4 ? 0x3ad0c0 : 0x5a8cf0, { rows: 4, sides: 7 });
  // The rock it is rooted in, stepped, wet, and what has climbed it.
  const s = luck(5, 756);
  for (let k = 0; k < 15; k++) {
    const x = -5.6 + k * 0.8;
    const far = Math.abs(x) / 6;
    const h = (0.9 + s(k, 1) * 0.55) * (1 - far ** 3 * 0.8);
    K.of(SKIN.STONE).chunk([x, h * 0.25, 0.1 + s(k, 2) * 0.7 + (1 - far) * 0.5], [0.62 + s(k, 3) * 0.24, h, 0.6 + (1 - far) * 0.45], stone(0.16 + s(k, 4) * 0.24), { seed: 40 + k, n: 8, turn: s(k, 5) * 3, under: 0.6 });
    if (k % 2) moss(K, [x, h * 0.92, 0.3 + (1 - far) * 0.6], 0.34, 60 + k, 0.12);
    else tuft(K, [x + 0.2, h * 0.6, 0.9 + (1 - far) * 0.7], { n: 5, len: 0.6, w: 0.1, seed: 70 + k, from: 0.2, to: 2.9 });
  }
  crust(K, (a, b) => {
    const i = Math.round(a * nu);
    const j = 1 + Math.round(b * 2);
    return [front(i, j), [0, 0.2, 1]];
  }, 16, 0.12, 3);
  // The cup the pearl lies in, and the pearl.
  K.of(SKIN.BRASS);
  for (let k = 0; k < 7; k++) {
    const a = (k / 6 - 0.5) * 2.3;
    blade(K, [Math.sin(a) * 1.05, 0.75, 1.3 + Math.cos(a) * 0.95], [Math.sin(a) * 0.75, 1.05, Math.cos(a) * 0.62], [Math.cos(a) * 0.32, 0, -Math.sin(a) * 0.32], 0.1, BRONZE[3], { tip: GOLD[3] });
  }
  pearl(G, [0, 2.25, 1.3], 1.65, 3, { sides: 22, rows: 13 });
  return pieces(K, G);
}

/** A coin lying at `p`, tipped toward `n`. */
function coin(K, p, n, r, color) {
  K.next();
  const f = unit(n);
  const u = unit(cross(f, Math.abs(f[0]) > 0.8 ? [0, 0, 1] : [1, 0, 0]));
  const v = cross(f, u);
  const ring = (d) => Array.from({ length: 7 }, (_, k) => go(go(go(p, u, Math.cos((k / 7) * TAU) * r), v, Math.sin((k / 7) * TAU) * r), f, d));
  const [a, b] = [ring(0), ring(r * 0.26)];
  K.face(b, f, color, { stuff: SKIN.BRASS, rims: Array(7).fill(1) });
  for (let k = 0; k < 7; k++) if (dot(sub(a[k], p), UP) > -r * 0.5) K.face([a[k], a[(k + 1) % 7], b[(k + 1) % 7], b[k]], sub(a[k], p), shade(color, 0.74), { stuff: SKIN.BRASS });
}

/** A heap of what the lagoon's people sank here to be left alone: coin, cups, crowns, chests burst open, pearls. */
export function buildSunkenHoard(seed) {
  const [K, G] = trio(seed);
  const s = luck(seed, 757);
  const H = 0.82 + (seed % 2) * 0.16;
  const top = (x, z) => H * (1 - Math.min(1, Math.hypot(x, z) / 2.08) ** 1.5) + (vnoise(x * 2.6 + 9, z * 2.6 + 9, seed) - 0.5) * 0.26 * (1 - Math.min(1, Math.hypot(x, z) / 2.1) ** 4);
  const lie = (x, z) => unit([top(x - 0.06, z) - top(x + 0.06, z), 0.12, top(x, z - 0.06) - top(x, z + 0.06)]);
  // The heap, its gold in drifts, then the coins that lie loose on it.
  const [nu, nv] = [34, 11];
  K.of(SKIN.BRASS);
  shell(K, nu, nv, (i, j) => {
    const r = ((nv - j) / nv) * (2.02 + 0.12 * Math.sin((((i % nu) + nu) % nu / nu) * TAU * 3 + seed));
    const [x, , z] = polar((((i % nu) + nu) % nu / nu) * TAU + j * 0.09, r);
    return [x, j ? Math.max(-0.02, top(x, z)) : -0.05, z];
  }, (i, j) => ramp(GOLD, 0.3 + hash3(i, j, seed, 758) * 0.42), { wrap: true, stuff: SKIN.BRASS, smooth: 0.35 });
  for (let k = 0; k < 130; k++) {
    const r = Math.sqrt(s(k, 1)) * 2.12;
    const [x, , z] = polar(s(k, 2) * TAU, r);
    const n = unit(go(lie(x, z), [s(k, 3) - 0.5, 0.2, s(k, 4) - 0.5], 0.7));
    coin(K, [x, Math.max(0, top(x, z)) + 0.012, z], n, 0.062 + s(k, 5) * 0.03, k % 9 ? ramp(GOLD, 0.52 + s(k, 6) * 0.42) : 0xc8d0d4);
  }
  const put = (a, r) => polar(a + seed, r);
  const on = (p, sunk = 0) => [p[0], Math.max(0, top(p[0], p[2])) - sunk, p[2]];
  // Two chests: one shut, one burst, its lid hanging and its coin run out.
  K.in(on(put(3.5, 1.18), 0.12), { yaw: 0.8 + seed, pitch: 0.12, roll: -0.16 }, () => chest(K, { w: 1.0, d: 0.68, h: 0.72, wood: 0x6a4426, metal: BRONZE[2], lock: GOLD[3], feet: false }));
  K.in(on(put(0.7, 0.95), 0.1), { yaw: 2.4 + seed, pitch: 0.1, roll: 0.12 }, () => {
    const [x, z, h] = [0.52, 0.34, 0.46];
    K.of(SKIN.WOOD);
    for (const e of [-1, 1]) {
      K.box(-x, 0, e * z - 0.03, x, h, e * z + 0.03, 0x6a4426, { stuff: SKIN.WOOD });
      K.box(e * x - 0.03, 0, -z, e * x + 0.03, h, z, 0x5a3a20, { stuff: SKIN.WOOD });
      for (const q of [-0.32, 0.32]) K.box(q - 0.04, 0, e * (z + 0.03) - 0.012, q + 0.04, h + 0.012, e * (z + 0.03) + 0.012, BRONZE[2], { stuff: SKIN.BRASS });
    }
    K.of(SKIN.BRASS).mound(0, 0, [x - 0.02, z - 0.02], 0.24, [GOLD[2], GOLD[3], GOLD[4]], { seed, rings: 2, sides: 10, y: h - 0.08, rough: 0.4 });
    for (let k = 0; k < 14; k++) coin(K, [(s(k, 11) - 0.5) * 0.8, h + 0.1 + s(k, 12) * 0.05, (s(k, 13) - 0.5) * 0.46], [s(k, 14) - 0.5, 0.9, s(k, 15) - 0.5], 0.07, ramp(GOLD, 0.6 + s(k, 16) * 0.35));
    // The lid, thrown back.
    K.in([0, h, -z - 0.02], { pitch: -1.9 }, () => {
      const arc = Array.from({ length: 6 }, (_, k) => [Math.cos(Math.PI * (1 - k / 5)) * z + z, Math.sin(Math.PI * (k / 5)) * 0.24]);
      for (let k = 0; k < 5; k++) for (const e of [1, -1]) K.face([[-x, arc[k][1], arc[k][0]], [x, arc[k][1], arc[k][0]], [x, arc[k + 1][1], arc[k + 1][0]], [-x, arc[k + 1][1], arc[k + 1][0]]], [0, e * (0.2 + arc[k][1] + arc[k + 1][1]), e * (arc[k][0] + arc[k + 1][0] - z * 2)], e > 0 ? 0x6a4426 : 0x3c2614, { stuff: SKIN.WOOD });
      for (const q of [-0.32, 0.32]) K.line(arc.map(([w, y]) => [q, y + 0.01, w]), 0.032, BRONZE[2], { sides: 4, stuff: SKIN.BRASS });
    });
  });
  // A crown, cups, a dish, and a string of pearls run out over the coin.
  K.in(on(put(2.1, 0.5), 0.02), { yaw: 1, pitch: 0.3, roll: 0.16 }, () => {
    K.turn([0, 0, 0], 'y', [[0.29, 0], [0.33, 0.01, GOLD[2], SKIN.BRASS], [0.34, 0.05, GOLD[4], SKIN.BRASS], [0.33, 0.13, GOLD[3], SKIN.BRASS], [0.34, 0.17, GOLD[4], SKIN.BRASS], [0.29, 0.17, GOLD[2], SKIN.BRASS], [0.28, 0.02, GOLD[1], SKIN.BRASS]], { sides: 14 });
    for (let k = 0; k < 7; k++) {
      const [x, , z] = polar((k / 7) * TAU, 0.32);
      blade(K, [x, 0.16, z], [x * 0.16, k % 2 ? 0.17 : 0.27, z * 0.16], [-z * 0.32, 0, x * 0.32], 0.02, GOLD[3], { tip: GOLD[4] });
      K.of(SKIN.ICE).orb([x * 1.06, 0.09, z * 1.06], 0.036, k % 2 ? 0x2fd0b0 : 0xd0344c, { rows: 3, sides: 6 });
    }
  });
  for (const [a, r, tip, S] of [[4.7, 0.75, 1.25, 1], [1.5, 1.5, 0.2, 0.85], [5.6, 1.35, -1.2, 0.9]]) K.in(go(on(put(a, r)), UP, Math.abs(tip) > 1 ? 0.09 : -0.02), { yaw: a, pitch: tip, size: S }, () => K.turn([0, 0, 0], 'y', [[0.1, 0], [0.09, 0.025, GOLD[2], SKIN.BRASS], [0.025, 0.05, GOLD[3], SKIN.BRASS], [0.025, 0.14, GOLD[2], SKIN.BRASS], [0.045, 0.16, GOLD[4], SKIN.BRASS], [0.1, 0.2, GOLD[3], SKIN.BRASS], [0.13, 0.34, GOLD[3], SKIN.BRASS], [0.115, 0.34, GOLD[4], SKIN.BRASS], [0.08, 0.22, GOLD[1], SKIN.BRASS], [0, 0.2, GOLD[0], SKIN.BRASS]], { sides: 10 }));
  K.in(go(on(put(5.2, 0.6)), UP, 0.03), { pitch: 0.34, roll: 0.24 }, () => K.turn([0, 0, 0], 'y', [[0.14, 0], [0.3, 0.05, GOLD[2], SKIN.BRASS], [0.33, 0.07, GOLD[4], SKIN.BRASS], [0.29, 0.06, GOLD[3], SKIN.BRASS], [0.14, 0.02, GOLD[2], SKIN.BRASS], [0, 0.03, GOLD[3], SKIN.BRASS]], { sides: 16 }));
  for (let k = 0; k < 22; k++) {
    const p = on(put(4.4 + k * 0.075, 0.35 + k * 0.066 + Math.sin(k * 0.8) * 0.06));
    G.orb(go(p, UP, 0.03), 0.036, k % 3 ? 0xdff6ff : 0xffffff, { rows: 3, sides: 6 });
  }
  for (let k = 0; k < 9; k++) {
    const p = on(put(k * 2.1 + 0.4, 0.5 + (k % 4) * 0.4));
    const c = [0x2fd0b0, 0xd0344c, 0x4a7cf0, 0xb060e0][k % 4];
    if (k % 3) K.of(SKIN.ICE).crystal(go(p, UP, -0.02), unit([s(k, 21) - 0.5, 0.8, s(k, 22) - 0.5]), 0.17, 0.062, (t) => shade(c, 0.7 + t * 0.7), { sides: 6, bands: 1, seed: seed + k, shoulder: 0.5, neck: 0.95, foot: 0.4 });
    else G.orb(go(p, UP, 0.05), 0.085, 0xcaf2ff, { rows: 5, sides: 8 });
  }
  return pieces(K, G);
}
