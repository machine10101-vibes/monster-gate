import { hash2, clamp } from './dice.js';
import { Slate, SHEET_SPAN, cells, cloud, dice, facing, gain, mix, mix3, noise, outline, rgb, step, tones } from './slate.js';

/**
 * How each ground is painted (the bench is slate.js, the list of sheets groundSheet.js). Stones are cut and set one by
 * one, grass is blades, litter is leaves: the ground is made of the same things that stand on it. Every painter gets a
 * fresh slate and fills it.
 */

const S = SHEET_SPAN;
const TAU = Math.PI * 2;
const grain = (i, j, s) => hash2(i & 255, j & 255, s);

const PEBBLES = [0x8a8277, 0x7f776d, 0x93897d, 0x766f67, 0x998f82, 0x857b6e, 0xa3978a, 0x7b7f82].map(rgb);
const pick = (rnd, list) => list[Math.floor(rnd() * list.length)];
/** `n` things strewn over the sheet: (x, y, rnd, i). */
const strew = (n, seed, fn) => {
  const rnd = dice(seed);
  for (let i = 0; i < n; i++) fn(rnd() * S, rnd() * S, rnd, i);
};

/* ------------------------------------------------ growing things ------------------------------------------------ */

const TURF = tones([0x477a33, 0x528a3a, 0x5f9b41, 0x6cab49]);
const BLADE = tones([0x5c9a40, 0x6cac4a, 0x7fbd55, 0x93c962]);

/** Turf: tufts of blades over a soft ground of shorter grass, with clover in drifts. */
function turf(s, seed, { tufts = 1050, keep = null, clover = true } = {}) {
  const lie = cloud(seed, 4);
  const short = noise(64, seed + 5, 32);
  s.wash((x, y, i, j) => {
    const v = lie(x, y);
    const b = grain(i, j >> 1, seed + 6);
    return [gain(TURF(v * 0.5 + short(x, y) * 0.5), b > 0.82 ? 1.1 : b < 0.12 ? 0.86 : 1), 0.44 + short(x, y) * 0.12];
  });
  strew(tufts, seed + 11, (x, y, rnd) => {
    if (keep && !keep(x, y)) return;
    const v = lie(x, y);
    const size = 0.7 + rnd() * 0.7;
    const dry = rnd() < 0.03;
    const n = 4 + Math.floor(rnd() * 4);
    const a0 = rnd() * TAU;
    for (let k = 0; k < n; k++) {
      const a = a0 + (k / n) * TAU + (rnd() - 0.5) * 0.8;
      const t = clamp(v * 0.6 + rnd() * 0.45, 0, 1);
      const root = dry ? [128, 128, 62] : gain(TURF(0.2 + t * 0.8), 0.93);
      const tip = dry ? [196, 184, 104] : BLADE(t);
      s.blade(x + Math.cos(a) * 0.015, y + Math.sin(a) * 0.015, a, (0.13 + rnd() * 0.1) * size, 0.042 + rnd() * 0.014, root, tip, { bend: (rnd() - 0.5) * 0.09, h: 0.6 + rnd() * 0.12 });
    }
  });
  if (!clover) return s;
  strew(18, seed + 21, (cx, cy, rnd) => {
    const many = 5 + Math.floor(rnd() * 6);
    for (let q = 0; q < many; q++) {
      const x = cx + (rnd() - 0.5) * 0.7;
      const y = cy + (rnd() - 0.5) * 0.7;
      if (keep && !keep(x, y)) continue;
      const a = rnd() * TAU;
      const c = gain([98, 160, 66], 0.9 + rnd() * 0.2);
      for (let k = 0; k < 3; k++) s.leaf(x, y, a + (k * TAU) / 3, 0.09, 0.085, c, { rib: 1.16, shade: 0.16, round: 0.5, h: 0.7 });
    }
  });
  return s;
}

const SNOWS = tones([0xb9cce2, 0xccd9ea, 0xdde7f2, 0xe9f0f7, 0xf4f8fc]);
/** Wind-laid snow at a point: long low drifts, each with a lit crest and a blue lee. */
function driftAt(seed) {
  const bend = noise(4, seed);
  const a = noise(4, seed + 1, 8);
  const b = noise(8, seed + 2, 16);
  const c = noise(16, seed + 3, 32);
  const f = (x, y) => {
    const u = x + bend.fine(x, y) * 1.5;
    const v = y + bend.fine(y, x) * 0.8;
    return a.fine(u, v) * 0.52 + b.fine(u, v) * 0.32 + c.fine(u, v) * 0.16;
  };
  return (x, y) => {
    const h = f(x, y);
    const up = f(x + 0.05, y + 0.07) - h;
    return [h, up];
  };
}

/* ------------------------------------------------ rock ------------------------------------------------ */

/**
 * A rock face or a rock floor: large plates, each leaning its own way, broken again into smaller facets. An edge that
 * faces the light is a bright line, one turned away a dark one, and only along some of them has the rock opened.
 */
function rock(s, seed, pal, { nx = 5, ny = 5, sx = 13, sy = 13, wall = false, open = 0.52, deep = 0.5, spread = 0.42, closed = 0.86, rim = 0.2 } = {}) {
  const big = cells(nx, seed + 3, { ny, jit: 1, stagger: true });
  const small = cells(sx, seed + 7, { ny: sy, jit: 1 });
  const wx = noise(16, seed + 1);
  const wy = noise(16, seed + 2);
  const gape = noise(16, seed + 9);
  const wear = cloud(seed + 11, 8, 1.5);
  const stain = noise(4, seed + 15);
  s.wash((x, y, i, j) => {
    const px = x + (wx(x, y) - 0.5) * 0.16;
    const py = y + (wy(x, y) - 0.5) * 0.16;
    const b = big(px, py);
    const id = b.id;
    const ax = (hash2(Math.floor(id * 9973), 1, seed) - 0.5) * 2;
    const ay = (hash2(Math.floor(id * 9973), 2, seed) - 0.5) * 2;
    let v = 0.5 + (id - 0.5) * spread - (b.ox * (0.6 + ax) + b.oy * (wall ? 0.9 + ay * 0.8 : 0.7 + ay)) * (wall ? 0.24 : 0.16);
    const face = facing(b.nx, b.ny);
    const d = b.d;
    const e = small(px + id * 5, py + id * 3);
    v += (e.id - 0.5) * 0.3 - (e.ox * (e.id - 0.3) + e.oy * 0.6) * 0.28 + (wear(x, y) - 0.5) * 0.22;
    let f = 1;
    let h = 0.55 + (v - 0.5) * 0.3;
    if (e.d < 0.028) f *= 1 + facing(e.nx, e.ny) * 0.13;
    const o = gape(x, y);
    const wide = step(open, open + 0.24, o) * 0.05;
    if (d < 0.012 + wide) {
      f *= mix(closed, deep, step(open, open + 0.16, o));
      h -= 0.3 * step(open, open + 0.16, o);
    } else if (d < 0.07 + wide) {
      f *= 1 + face * rim;
      h += 0.04;
    }
    const g = grain(i, j, seed + 14);
    if (g > 0.975) f *= 0.88;
    let c = pal(clamp(v, 0, 1));
    c = mix3(c, [c[0] * 1.06, c[1] * 0.99, c[2] * 0.88], step(0.52, 0.86, stain(x, y)));
    return [gain(c, f * (0.985 + g * 0.03)), clamp(h, 0.06, 0.95)];
  });
  return s;
}

const ROCKS = tones([0x666c73, 0x7c8289, 0x91979d, 0xa6abb0, 0xb7bcc0]);
const DARKS = tones([0x3f4248, 0x4c4f55, 0x5a5d63, 0x686c72, 0x777b81]);
const BASALTS = tones([0x222227, 0x2b2b31, 0x35353c, 0x404048, 0x4c4c56]);
const EARTHS = tones([0x5a3b25, 0x6b462c, 0x7d5636, 0x8d6643]);

/** Laid ground cut from cells: stones with chamfered corners and lit shoulders, and what lies between them. */
function setts(s, seed, o) {
  const at = cells(o.nx, seed, { ny: o.ny, jit: o.jit, stagger: o.stagger });
  const wx = noise(16, seed + 21);
  const wy = noise(16, seed + 22);
  const bow = o.bow ?? 0;
  s.wash((x, y, i, j) => {
    const c = at(x + (wx(x, y) - 0.5) * bow, y + (wy(x, y) - 0.5) * bow);
    // A corner is where two edges are near at once: it is worn off.
    const d = Math.min(c.d, (c.d + c.d2) * (o.corner ?? 0.62) - 0.012);
    const gap = o.gap * (o.uneven ? 0.7 + c.id * 0.8 : 1);
    const cover = clamp((d - gap) * 32 + 0.5, 0, 1);
    const low = cover < 1 ? o.joint(x, y, i, j, clamp(d / gap, 0, 1), c) : null;
    if (cover <= 0) return low;
    const lx = hash2(Math.floor(c.id * 9973), 3, seed) - 0.5;
    const ly = hash2(Math.floor(c.id * 9973), 4, seed) - 0.5;
    const rim = clamp((gap + o.bevel - d) * 32 + 0.5, 0, 1);
    const crown = 1 + (c.ox * lx + c.oy * ly) * (o.lean ?? 0.4);
    const top = o.stone(c.id, x, y, i, j, c);
    const f = mix(crown, 1 + facing(c.nx, c.ny) * o.edge, rim);
    const col = gain(top[0], f);
    const h = top[1] - rim * 0.12;
    return cover >= 1 ? [col, h] : [mix3(low[0], col, cover), mix(low[1], h, cover)];
  });
  return s;
}

/** Shingle: cut stones of every size, the small ones first and the big ones lying over them. */
function shingle(s, seed, counts, pal, o = {}) {
  for (const [n, size, more] of counts) strew(n, seed + Math.round(size * 1000), (x, y, rnd) => s.stone(rnd, x, y, size * (1 + rnd() * more), pick(rnd, pal), { h: 0.6 + size * 0.6, edge: 0.24, ...o }));
}

/* ------------------------------------------------ the sheets ------------------------------------------------ */

export const PAINTERS = {
  GRASS: (s) => turf(s, 11),
  DIRT(s) {
    const lie = cloud(31, 4);
    const fine = noise(64, 35);
    s.wash((x, y, i, j) => {
      const v = lie(x, y) * 0.62 + fine(x, y) * 0.38;
      return [gain(EARTHS(v), 0.96 + grain(i, j, 34) * 0.08), 0.26 + v * 0.18];
    });
    const rnd = dice(41);
    for (let k = 0; k < 13; k++) s.crack(rnd, rnd() * S, rnd() * S, rnd() * TAU, 0.6 + rnd() * 0.9, 0.035, [74, 46, 28], { lip: [150, 112, 74] });
    // Clods, then the stones trodden into them.
    strew(520, 36, (x, y, r) => s.stone(r, x, y, 0.08 + r() * r() * 0.2, EARTHS(0.35 + r() * 0.6), { h: 0.5, shade: 0.24, edge: 0.2 }));
    strew(84, 39, (x, y, r) => s.stone(r, x, y, 0.09 + r() * r() * 0.22, pick(r, PEBBLES), { h: 0.72 }));
    strew(26, 43, (x, y, r) => {
      const a = r() * TAU;
      const l = 0.12 + r() * 0.2;
      s.line(x, y, x + Math.cos(a) * l, y + Math.sin(a) * l, 0.026, 0.014, [120, 88, 56], { h: 0.6 });
    });
  },
  STONE: (s) => rock(s, 41, ROCKS),
  DARK: (s) => rock(s, 47, DARKS, { open: 0.48 }),
  COBBLE(s) {
    // Round-shouldered stones in rough courses, worn, set in earth where moss has crept in.
    const COBS = [0xd2ae78, 0xc49a64, 0xdcba84, 0xb89058, 0xd4b07c, 0xc09262, 0xae8656, 0xe0c490].map(rgb);
    const moss = noise(16, 64);
    const wear = cloud(67, 16, 1.4);
    setts(s, 61, {
      nx: 19,
      ny: 18,
      jit: 0.46,
      stagger: true,
      gap: 0.032,
      bevel: 0.055,
      edge: 0.24,
      bow: 0.08,
      corner: 0.56,
      lean: 0.55,
      joint: (x, y, i, j) => [gain(moss(x, y) > 0.58 ? [98, 110, 56] : [116, 88, 56], 0.86 + grain(i, j, 65) * 0.3), 0.16],
      stone: (id, x, y, i, j) => [gain(COBS[Math.floor(id * COBS.length)], 0.92 + wear(x, y) * 0.14 - (grain(i, j, 68) > 0.965 ? 0.1 : 0)), 0.72 + id * 0.1],
    });
  },
  BRICK(s) {
    const BRICKS = [0x9a9ca2, 0x8f9299, 0xa6a8ae, 0x888b92, 0x9fa1a6].map(rgb);
    s.wash((x, y, i, j) => [gain([88, 87, 92], 0.88 + grain(i, j, 72) * 0.2), 0.12]);
    const rnd = dice(71);
    for (let r = 0; r < 16; r++) {
      for (let k = 0; k < 8; k++) {
        const x = k + (r % 2 ? 0.5 : 0) + 0.02;
        const y = r * 0.5 + 0.02;
        laid(s, rnd, x, y, 0.96, 0.46, pick(rnd, BRICKS), { bevel: 0.045, edge: 0.22 });
      }
    }
    mottle(s, 74, 0.13);
  },
  SNOW(s) {
    const at = driftAt(81);
    const fine = noise(64, 84);
    s.wash((x, y, i, j) => {
      const [h, up] = at(x, y);
      const v = clamp(0.6 + (h - 0.5) * 0.7 - up * 7, 0, 1);
      let c = SNOWS(v * 0.92 + fine(x, y) * 0.08);
      if (grain(i, j, 85) > 0.992) c = [255, 255, 255];
      return [c, 0.42 + h * 0.35];
    });
    // Crust broken up by the wind, in flat plates.
    strew(60, 86, (x, y, r) => {
      const [h] = at(x, y);
      if (h > 0.5) s.stone(r, x, y, 0.12 + r() * 0.24, SNOWS(0.82 + r() * 0.18), { h: 0.78, edge: 0.1, shade: 0.16, lean: 0.05 });
    });
  },
  SAND(s) {
    const SANDS = tones([0xcdb478, 0xdcc88e, 0xe7d59f, 0xf1e2b3]);
    const lie = cloud(91, 4);
    const bend = noise(8, 95);
    const bend2 = noise(4, 96);
    const fade = noise(8, 97);
    // Ripples three to a metre, forking and running out.
    const wave = (x, y) => Math.sin((y * 3 + (bend.fine(x, y) - 0.5) * 1.5 + (bend2.fine(x, y) - 0.5) * 2.4 + Math.sin((x / S) * TAU) * 0.4) * TAU);
    s.wash((x, y, i, j) => {
      const r = wave(x, y);
      const next = wave(x + 0.02, y + 0.05);
      const show = step(0.3, 0.62, fade(x, y));
      const v = 0.52 + (lie(x, y) - 0.5) * 0.5 + (r - next) * 0.34 * show + (grain(i, j, 92) - 0.5) * 0.12;
      const g = grain(i, j, 94);
      let c = SANDS(v);
      if (g > 0.993) c = [252, 246, 226];
      else if (g < 0.009) c = [172, 146, 98];
      return [c, 0.32 + lie(x, y) * 0.12 + r * 0.05 * show];
    });
    strew(34, 98, (x, y, r) => s.stone(r, x, y, 0.045 + r() * 0.07, pick(r, [[190, 168, 128], [160, 138, 104], [226, 210, 176], [178, 150, 122]]), { h: 0.6, shade: 0.28 }));
  },
  FARMLAND(s) {
    // Ridges and furrows run along x, two to a world unit, each with its clods.
    const wander = noise(16, 101);
    const lie = cloud(102, 8);
    const deep = [68, 45, 31];
    const crown = [122, 87, 58];
    const at = (x, y) => wrap1((y + (wander(x, y) - 0.5) * 0.07) * 2);
    s.wash((x, y, i, j) => {
      const k = at(x, y);
      const r = Math.sin(k * TAU - Math.PI / 2 + 0.5) * 0.5 + 0.5;
      const lit = Math.cos(k * TAU - Math.PI / 2 + 0.5);
      return [gain(mix3(deep, crown, step(0.12, 0.8, r)), (1 + lit * 0.14) * (0.9 + lie(x, y) * 0.16 + grain(i, j, 103) * 0.06)), 0.2 + r * 0.4];
    });
    strew(1150, 104, (x, y, r) => {
      const row = Math.floor(y * 2) / 2 + 0.29 + (r() + r() - 1) * 0.14;
      s.stone(r, x, row, 0.05 + r() * 0.08, gain(crown, 0.86 + r() * 0.34), { h: 0.62, shade: 0.3, edge: 0.26 });
    });
    strew(70, 107, (x, y, r) => s.line(x, y, x + 0.1 + r() * 0.1, y + (r() - 0.5) * 0.12, 0.022, 0.014, [186, 158, 96], { h: 0.6, alpha: 0.9 }));
  },
  MOSS(s) {
    rock(s, 41, ROCKS);
    const bare = { c: s.c.slice(), h: s.h.slice() };
    const lie = cloud(51, 8, 1.4);
    const cover = (x, y, h) => lie(x, y) + (0.5 - h) * 0.4;
    turf(s, 14, { tufts: 900, clover: false });
    const c = s.c.slice();
    const h = s.h.slice();
    s.wash((x, y, i, j) => {
      const k = j * 256 + i;
      const q = k * 3;
      const m = cover(x, y, bare.h[k]) + (h[k] - 0.55) * 0.5;
      const t = clamp((m - 0.5) * 30, 0, 1);
      // The moss's edge throws a thin shade on the rock beside it.
      const under = 1 - step(0.4, 0.5, m) * (1 - t) * 0.26;
      return [[mix(bare.c[q] * under, c[q] * 0.84, t), mix(bare.c[q + 1] * under, c[q + 1] * 0.86, t), mix(bare.c[q + 2] * under, c[q + 2] * 0.84, t)], mix(bare.h[k], h[k] + 0.1, t)];
    });
  },
  GRAVEL(s) {
    s.wash((x, y, i, j) => [gain([98, 89, 79], 0.84 + grain(i, j, 112) * 0.3), 0.14]);
    shingle(s, 111, [[2300, 0.12, 0.5], [1300, 0.17, 0.5], [190, 0.3, 0.6]], PEBBLES);
  },
  PATH(s) {
    // Trodden earth: smooth and pale where feet fall, stones pressed flush in it, hair cracks and the odd print.
    const TRODDEN = tones([0x997548, 0xa88455, 0xb79463, 0xc7a676]);
    const lie = cloud(121, 4);
    const fine = noise(64, 123, 32);
    s.wash((x, y, i, j) => {
      const v = lie(x, y) * 0.68 + fine(x, y) * 0.32;
      return [gain(TRODDEN(v), 0.965 + grain(i, j, 122) * 0.07), 0.3 + v * 0.14];
    });
    const rnd = dice(127);
    for (let k = 0; k < 11; k++) s.crack(rnd, rnd() * S, rnd() * S, rnd() * TAU, 0.7 + rnd() * 1.1, 0.032, [128, 94, 58], { lip: [212, 178, 128], h: 0.2 });
    strew(9, 125, (x, y, r) => trail(s, r, x, y, r() * TAU, 4 + Math.floor(r() * 4), TRODDEN(0.16), { edge: -0.26, alpha: 0.5 }));
    strew(105, 124, (x, y, r) => s.stone(r, x, y, 0.08 + r() * r() * 0.2, mix3(pick(r, PEBBLES), [184, 148, 100], 0.2), { h: 0.58, shade: 0.2, edge: 0.2 }));
    strew(170, 129, (x, y, r) => s.stone(r, x, y, 0.045 + r() * 0.035, mix3(pick(r, PEBBLES), [150, 118, 78], 0.35), { h: 0.5, shade: 0.24 }));
  },
  ICE(s) {
    const ICES = tones([0x7fbde8, 0x97cdf2, 0xaedcfa, 0xc6e9ff]);
    const lie = cloud(131, 4, 1.9);
    const plate = cells(4, 135, { jit: 1 });
    const wx = noise(8, 133);
    const wy = noise(8, 134);
    const thick = noise(16, 139);
    s.wash((x, y, i, j) => {
      const c = plate(x + (wx(x, y) - 0.5) * 0.7, y + (wy(x, y) - 0.5) * 0.7);
      const g = grain(i, j, 137);
      let f = 1 + (c.id - 0.5) * 0.1;
      if (g > 0.995) return [[250, 254, 255], 0.6];
      // A frosted border where two plates have frozen together.
      const near = 1 - clamp(c.d / 0.16, 0, 1);
      let col = ICES(lie(x, y));
      col = mix3(col, [226, 245, 255], near * near * 0.55 * thick(x, y) * 1.4);
      if (c.d < 0.022) return [[240, 251, 255], 0.38];
      if (c.d < 0.05) f *= 1 + facing(c.nx, c.ny) * 0.08;
      return [gain(col, f), 0.52 + c.id * 0.06];
    });
    const rnd = dice(136);
    // Cracks go down into it: a deep blue line beside each white one.
    for (let k = 0; k < 13; k++) s.crack(rnd, rnd() * S, rnd() * S, rnd() * TAU, 1.2 + rnd() * 2.4, 0.04, [236, 249, 255], { lip: [96, 160, 212], h: 0.42, wander: 0.55, forks: 2.4 });
    strew(120, 138, (x, y, r) => s.stone(r, x, y, 0.025 + r() * 0.045, [214, 240, 255], { h: 0.55, shade: 0, edge: 0.05, alpha: 0.55 }));
  },
  FROST(s) {
    turf(s, 11, { tufts: 700, clover: false });
    strew(900, 143, (x, y, r) => s.blade(x, y, r() * TAU, 0.1 + r() * 0.1, 0.038, [150, 178, 150], [226, 238, 246], { bend: (r() - 0.5) * 0.06, h: 0.68 }));
    const c = s.c.slice();
    const h = s.h.slice();
    const lie = cloud(141, 8, 1.3);
    const at = driftAt(145);
    s.wash((x, y, i, j) => {
      const k = j * 256 + i;
      const q = k * 3;
      const m = lie(x, y) - (h[k] - 0.6) * 0.5;
      const t = clamp((m - 0.5) * 26, 0, 1);
      const under = 1 - step(0.38, 0.5, m) * (1 - t) * 0.24;
      const grass = [mix(c[q], 168, 0.16) * under, mix(c[q + 1], 190, 0.12) * under, mix(c[q + 2], 176, 0.2) * under];
      if (t <= 0) return [grass, h[k]];
      const [, up] = at(x, y);
      const snow = SNOWS(clamp(0.78 - up * 6 - (1 - step(0.5, 0.62, m)) * 0.12, 0, 1));
      return [mix3(grass, snow, t), mix(h[k], 0.78, t)];
    });
  },
  BASALT(s) {
    // The tops of basalt columns: fitted slabs a stride across, the odd one sunk.
    const wear = cloud(155, 16, 1.4);
    setts(s, 151, {
      nx: 9,
      ny: 10,
      jit: 0.5,
      stagger: true,
      gap: 0.026,
      bevel: 0.05,
      edge: 0.42,
      corner: 0.7,
      lean: 0.34,
      joint: (x, y, i, j) => [gain([24, 24, 29], 0.9 + grain(i, j, 152) * 0.3), 0.12],
      stone: (id, x, y, i, j) => [gain(BASALTS(0.18 + id * 0.55 + (wear(x, y) - 0.5) * 0.35), grain(i, j, 157) > 0.985 ? 1.5 : 1), 0.44 + id * 0.24],
    });
    const rnd = dice(158);
    for (let k = 0; k < 9; k++) s.crack(rnd, rnd() * S, rnd() * S, rnd() * TAU, 0.4 + rnd() * 0.5, 0.03, [26, 26, 31], { lip: [84, 84, 94], forks: 0 });
    strew(60, 159, (x, y, r) => s.stone(r, x, y, 0.05 + r() * 0.07, BASALTS(0.5 + r() * 0.5), { h: 0.74, edge: 0.34 }));
  },
  ASH(s) {
    const ASHES = tones([0x47474d, 0x545459, 0x626267, 0x717176]);
    const at = driftAt(161);
    s.wash((x, y, i, j) => {
      const [h, up] = at(x, y);
      const g = grain(i, j, 164);
      if (g > 0.993) return [[152, 148, 148], 0.5];
      return [gain(ASHES(clamp(0.5 + (h - 0.5) * 0.7 - up * 5.5, 0, 1)), 0.96 + grain(i, j, 163) * 0.08), 0.3 + h * 0.2];
    });
    strew(150, 165, (x, y, r) => s.stone(r, x, y, 0.05 + r() * r() * 0.16, BASALTS(0.2 + r() * 0.7), { h: 0.62, edge: 0.34 }));
  },
  CINDER(s) {
    // Crust with the fire showing in some of its cracks.
    const hot = noise(16, 183);
    const wear = cloud(186, 16, 1.4);
    setts(s, 181, {
      nx: 11,
      jit: 0.9,
      gap: 0.045,
      uneven: true,
      bevel: 0.055,
      edge: 0.4,
      bow: 0.24,
      corner: 0.62,
      lean: 0.4,
      joint: (x, y, i, j, t) => {
        const f = step(0.5, 0.62, hot(x, y));
        // Hottest in the middle of the crack.
        return [mix3([19, 18, 21], mix3([255, 168, 46], [214, 58, 8], t), f), 0.1];
      },
      stone: (id, x, y, i, j, c) => {
        const f = step(0.5, 0.66, hot(x, y)) * (1 - step(0.05, 0.2, c.d));
        return [mix3(gain(BASALTS(0.15 + id * 0.5 + (wear(x, y) - 0.5) * 0.4), 1), [150, 46, 18], f * 0.62), 0.46 + id * 0.26];
      },
    });
  },
  LAVA(s) {
    // Bright melt that winds between rafts of crust, brightest along its seams.
    const wx = noise(8, 171);
    const wy = noise(8, 172);
    const run = noise(8, 173);
    const run2 = noise(16, 174);
    const MELT = tones([0xb02c04, 0xd84a08, 0xf47414, 0xffa42c, 0xffd468]);
    s.wash((x, y) => {
      const u = x + (wx(x, y) - 0.5) * 2.4;
      const v = y + (wy(x, y) - 0.5) * 2.4;
      const vein = 1 - Math.abs(run.fine(u, v) - 0.5) * 3.4;
      const thin = 1 - Math.abs(run2.fine(u, v) - 0.5) * 4.2;
      return [MELT(clamp(0.18 + Math.max(0, vein) * 0.62 + Math.max(0, thin) * 0.3, 0, 1)), 0.2];
    });
    strew(84, 175, (x, y, r) => {
      const size = 0.2 + r() * r() * 1.25;
      const n = 6 + Math.floor(r() * 3);
      const turn = r() * TAU;
      const flat = 0.5 + r() * 0.3;
      const seed = Math.floor(r() * 1e6);
      const ring = (k) => outline(dice(seed), x, y, size * k, size * flat * k, turn, n, 0.3);
      s.cut(ring(1.16), [255, 190, 70], { h: 0.24, bevel: 0, edge: 0, shade: 0, alpha: 0.75 });
      s.cut(ring(1), mix3([74, 26, 16], [44, 22, 20], r()), { h: 0.5, bevel: size * 0.13, edge: 0.5, shade: 0, tilt: [(r() - 0.5) * 0.5, (r() - 0.5) * 0.5] });
      if (size > 0.5) s.crack(dice(seed + 1), x - size * 0.22, y, turn, size * 0.42, 0.035, [255, 132, 28], { h: 0.24, forks: 0, joint: 0.12 });
    });
  },
  OBSIDIAN(s) {
    // Glass broken in broad facets: each takes the light whole, with the rings of the blow that split it.
    const facet = cells(8, 191, { jit: 1 });
    const chip = cells(17, 195, { jit: 1 });
    s.wash((x, y, i, j) => {
      const c = facet(x, y);
      const k = Math.floor(c.id * 9973);
      const ax = (hash2(k, 5, 191) - 0.5) * 2;
      const ay = (hash2(k, 6, 191) - 0.5) * 2;
      const e = chip(x + c.id * 5, y);
      let f = 0.72 + c.id * 0.6 + (c.ox * ax + c.oy * ay) * 1.1 + (e.id - 0.5) * 0.22;
      const rings = Math.sin(Math.hypot(c.ox - ax * 0.5, c.oy - ay * 0.5) * 26);
      f *= 1 + rings * 0.07;
      let col = mix3([20, 20, 27], [44, 40, 66], clamp(f - 0.7, 0, 1));
      col = gain(col, f);
      if (c.d < 0.03) col = facing(c.nx, c.ny) > 0 ? mix3(col, [98, 94, 138], 0.25 + c.id * 0.55) : [12, 12, 17];
      else if (c.d < 0.06) col = gain(col, 1 + facing(c.nx, c.ny) * 0.4);
      else if (e.d < 0.02 && c.id > 0.45) col = gain(col, 1 + facing(e.nx, e.ny) * 0.5);
      return [col, 0.45 + c.id * 0.2];
    });
  },
  FLAGSTONE(s) {
    const FLAGS = [0xead49e, 0xdcbc8a, 0xefd9ab, 0xd6b484, 0xe4c898, 0xe0c28e].map(rgb);
    s.wash((x, y, i, j) => [gain([146, 118, 80], 0.84 + grain(i, j, 202) * 0.28), 0.14]);
    const rnd = dice(201);
    for (let by = 0; by < 4; by++) {
      for (let bx = 0; bx < 4; bx++) {
        for (const [x, y, w, h] of SLAB_PLANS[Math.floor(hash2(bx, by, 201) * 4)]) {
          const px = bx * 2 + x / 16;
          const py = by * 2 + y / 16;
          const c = pick(rnd, FLAGS);
          laid(s, rnd, px + 0.018, py + 0.018, w / 16 - 0.036, h / 16 - 0.036, c, { bevel: 0.035, edge: 0.2 });
          // A few slabs are cracked through.
          if (rnd() > 0.82) s.crack(rnd, px + 0.05, py + (h / 16) * (0.3 + rnd() * 0.4), (rnd() - 0.5) * 0.7, w / 16 - 0.12, 0.03, gain(c, 0.68), { lip: gain(c, 1.12), h: 0.3, forks: 0.6, joint: 0.16 });
        }
      }
    }
    mottle(s, 204, 0.11);
  },
  CLIFF: (s) => rock(s, 211, tones([0x5f656c, 0x7a8087, 0x92989e, 0xa8adb2, 0xbcc0c3]), { nx: 6, ny: 3, sx: 15, sy: 9, wall: true, open: 0.6, deep: 0.46, spread: 0.62, closed: 0.97, rim: 0.13 }),
  EARTH(s) {
    // A cut bank: earth in loose beds, stones held in it, roots hanging out.
    const bend = noise(4, 232);
    const bed = noise(2, 231, 16);
    const fine = noise(64, 233);
    s.wash((x, y, i, j) => {
      const v = bed.fine(x, y + (bend(x, y) - 0.5) * 0.9) * 0.62 + fine(x, y) * 0.3;
      return [gain(EARTHS(v + 0.05), 0.95 + grain(i, j, 234) * 0.1), 0.34 + v * 0.2];
    });
    strew(420, 236, (x, y, r) => s.stone(r, x, y, 0.07 + r() * 0.16, EARTHS(0.3 + r() * 0.65), { h: 0.55, shade: 0.28, edge: 0.26 }));
    strew(125, 235, (x, y, r) => s.stone(r, x, y, 0.11 + r() * r() * 0.36, pick(r, PEBBLES), { h: 0.78, shade: 0.4, reach: 0.05 }));
    strew(46, 238, (x, y, r) => {
      let px = x;
      let py = y;
      let w = 0.028 + r() * 0.03;
      let a = Math.PI / 2 + (r() - 0.5) * 0.7;
      const n = 3 + Math.floor(r() * 5);
      for (let k = 0; k < n; k++) {
        a += (r() - 0.5) * 0.7;
        const qx = px + Math.cos(a) * 0.13;
        const qy = py + Math.sin(a) * 0.13;
        s.line(px + 0.018, py + 0.01, qx + 0.018, qy + 0.01, w, w * 0.8, [70, 46, 30], { alpha: 0.6 });
        s.line(px, py, qx, qy, w, w * 0.8, [138, 104, 70], { h: 0.66 });
        px = qx;
        py = qy;
        w *= 0.82;
      }
    });
  },
  SANDSTONE(s) {
    // Beds of different hardness, each worn back its own way: a lit lip over a shadowed undercut.
    const DUNES = tones([0xb58d55, 0xc9a469, 0xdab87c, 0xe8cc94]);
    const beds = 11;
    const lines = Array.from({ length: beds }, (_, k) => ((k + (hash2(k, 1, 221) - 0.5) * 0.7) / beds) * S);
    const bend = noise(4, 222);
    const ripple = noise(16, 223);
    const lie = cloud(226, 8, 1.4);
    const seam = noise(4, 227, 64);
    s.wash((x, y, i, j) => {
      const yy = wrapS(y + (bend(x, y) - 0.5) * 0.55 + (ripple(x, y) - 0.5) * 0.12);
      let k = beds - 1;
      for (let q = 0; q < beds; q++) if (yy >= lines[q]) k = q;
      if (yy < lines[0]) k = beds - 1;
      const top = lines[k];
      const down = wrapS(yy - top);
      const tall = wrapS(lines[(k + 1) % beds] - top);
      const hard = hash2(k, 3, 221);
      let v = 0.2 + hard * 0.55 + (lie(x, y) - 0.5) * 0.3 + (seam.fine(x, yy) - 0.5) * 0.34;
      let f = 1 + (grain(i, j, 229) - 0.5) * 0.05;
      let h = 0.5 + hard * 0.28;
      if (down < 0.05) {
        f *= 1.12;
        h += 0.1;
      } else if (tall - down < 0.085) {
        f *= mix(0.62, 0.86, clamp((tall - down) / 0.085, 0, 1));
        h -= 0.26;
      } else v -= (down / tall) * 0.12;
      return [gain(DUNES(v), f), h];
    });
    const rnd = dice(224);
    // Joints go down through a bed or two; hollows where the wind has found a soft place.
    for (let k = 0; k < 22; k++) s.crack(rnd, rnd() * S, rnd() * S, Math.PI / 2 + (rnd() - 0.5) * 0.3, 0.35 + rnd() * 0.7, 0.036, [138, 102, 58], { lip: [236, 208, 154], wander: 0.35, forks: 0.4 });
    strew(26, 225, (x, y, r) => s.cut(outline(r, x, y, 0.12 + r() * 0.24, 0.07 + r() * 0.08, 0, 8, 0.2), [150, 112, 66], { h: 0.24, bevel: 0.025, edge: -0.34, shade: 0 }));
  },
  COLUMNS(s) {
    // Basalt columns side by side, each showing two or three of its faces, broken across at odd heights.
    const n = 15;
    const edge = Array.from({ length: n }, (_, k) => ((k + (hash2(k, 0, 241) - 0.5) * 0.62) / n) * S);
    const wear = noise(32, 244, 8);
    s.wash((x, y, i, j) => {
      let k = n - 1;
      for (let q = 0; q < n; q++) if (x >= edge[q]) k = q;
      if (x < edge[0]) k = n - 1;
      const w = wrapS(edge[(k + 1) % n] - edge[k]);
      const at = wrapS(x - edge[k]) / w;
      const id = hash2(k, 1, 241);
      const a = 0.22 + hash2(k, 2, 241) * 0.16;
      const b = 0.66 + hash2(k, 3, 241) * 0.16;
      // Three breaks in each, none level with its neighbour's.
      let seg = 0;
      let near = 9;
      for (let q = 0; q < 3; q++) {
        const cut = ((q + hash2(k, 10 + q, 241) * 0.8) / 3) * S + Math.abs(at - 0.5) * 0.1;
        const d = wrapS(y - cut);
        if (d < near) {
          near = d;
          seg = q;
        }
      }
      const tone = hash2(k * 3 + seg, 5, 241);
      const face = at < a ? 1.34 : at < b ? 1.02 : 0.7;
      const v = 0.24 + id * 0.24 + tone * 0.22 + (wear(x, y) - 0.5) * 0.24;
      const side = Math.min(at, 1 - at) * w;
      if (side < 0.018) return [[20, 20, 25], 0.1];
      let f = face;
      if (Math.abs(at - a) * w < 0.018) f = 1.5;
      if (near < 0.03) f *= 0.42;
      else if (near < 0.07) f *= 1.3;
      return [gain(BASALTS(v), f * (0.97 + grain(i, j, 245) * 0.06)), near < 0.03 ? 0.2 : 0.62 - Math.abs(at - 0.5) * 0.3];
    });
  },
  ICEWALL(s) {
    // Ice in tall leaning panes, clear and deep in the middle, white where they break.
    const ICES = tones([0x6fb0de, 0x8cc6ee, 0xaadaf8, 0xcbecff]);
    const pane = cells(9, 254, { ny: 4, jit: 1, stagger: true });
    const thin = cells(21, 257, { ny: 7, jit: 1 });
    const run = noise(32, 251, 4);
    s.wash((x, y, i, j) => {
      const c = pane(x, y);
      const e = thin(x + c.id * 5, y);
      const v = 0.42 + (c.id - 0.5) * 0.6 - c.oy * 0.12 - c.ox * 0.3 + (e.id - 0.5) * 0.22 + (run(x, y) - 0.5) * 0.3;
      let col = ICES(clamp(v, 0, 1));
      const face = facing(c.nx, c.ny);
      if (c.d < 0.022) col = face > -0.2 ? [238, 250, 255] : [92, 150, 198];
      else if (c.d < 0.07) col = gain(col, 1 + face * 0.14);
      else if (e.d < 0.018) col = gain(col, 1 + facing(e.nx, e.ny) * 0.12);
      if (grain(i, j, 253) > 0.994) col = [250, 254, 255];
      return [col, clamp(0.4 + v * 0.3, 0, 1)];
    });
  },
  LITTER(s) {
    // Forest floor: dark mould with fallen leaves, needles and twigs lying on it, moss coming through.
    const lie = cloud(261, 4);
    const green = noise(16, 268);
    s.wash((x, y, i, j) => {
      const v = lie(x, y);
      const c = mix3([66, 60, 34], [98, 90, 50], v);
      return [gain(mix3(c, [80, 116, 52], step(0.5, 0.68, green(x, y)) * 0.7), 0.88 + grain(i, j, 262) * 0.24), 0.34 + v * 0.12];
    });
    strew(620, 266, (x, y, r) => {
      const a = r() * TAU;
      s.blade(x, y, a, 0.1 + r() * 0.12, 0.02, [96, 74, 42], [138, 110, 62], { h: 0.44, crease: 0.05, bend: (r() - 0.5) * 0.04 });
    });
    const LEAF = [[136, 100, 52], [152, 112, 56], [116, 84, 46], [134, 126, 62], [102, 118, 54], [146, 86, 46], [120, 72, 40]];
    strew(780, 264, (x, y, r) => s.leaf(x, y, r() * TAU, 0.12 + r() * 0.12, 0.066 + r() * 0.055, gain(pick(r, LEAF), 0.86 + r() * 0.3), { h: 0.62 }));
    strew(44, 267, (x, y, r) => {
      const a = r() * TAU;
      const l = 0.16 + r() * 0.3;
      const ex = x + Math.cos(a) * l;
      const ey = y + Math.sin(a) * l;
      s.line(x + 0.02, y + 0.025, ex + 0.02, ey + 0.025, 0.034, 0.02, [44, 38, 24], { alpha: 0.6 });
      s.line(x, y, ex, ey, 0.034, 0.02, [112, 84, 56], { h: 0.72 });
      if (r() < 0.6) s.line(mix(x, ex, 0.55), mix(y, ey, 0.55), mix(x, ex, 0.55) + Math.cos(a + 0.8) * 0.1, mix(y, ey, 0.55) + Math.sin(a + 0.8) * 0.1, 0.022, 0.014, [112, 84, 56], { h: 0.72 });
    });
  },
  MUD(s) {
    // The strip a stream keeps wet: silt in smooth tongues, rounded stones, a green film and the shine of water.
    const lie = cloud(271, 4);
    const film = noise(16, 278);
    const pool = noise(8, 279, 16);
    s.wash((x, y, i, j) => {
      const v = lie(x, y);
      let c = mix3([92, 76, 52], [134, 114, 78], v);
      c = mix3(c, [88, 112, 58], step(0.6, 0.8, film(x, y)) * 0.5);
      const wet = pool(x, y);
      if (wet > 0.7) c = mix3(c, [82, 84, 78], clamp((wet - 0.7) * 24, 0, 1) * 0.7);
      return [gain(c, 0.95 + grain(i, j, 272) * 0.1), 0.24 + v * 0.14];
    });
    strew(330, 273, (x, y, r) => s.stone(r, x, y, 0.07 + r() * r() * 0.22, pick(r, PEBBLES), { h: 0.62, shade: 0.34, rough: 0.12, sides: 8 }));
    strew(26, 277, (x, y, r) => s.leaf(x, y, r() * TAU, 0.13, 0.06, [116, 92, 50], { h: 0.6 }));
  },
  PACKED(s) {
    // Snow under feet and sledge runners: grey and glazed, pocked with prints, the stones of the road showing through.
    const TRAMPLED = tones([0x7a8698, 0x909cad, 0xa4b0c0, 0xbac5d3]);
    const lie = cloud(281, 4);
    const glaze = noise(16, 289);
    s.wash((x, y, i, j) => {
      const v = lie(x, y);
      const c = mix3(TRAMPLED(v), [192, 214, 232], step(0.6, 0.86, glaze(x, y)) * 0.5);
      return [gain(c, 0.97 + grain(i, j, 282) * 0.06), 0.34 + v * 0.14];
    });
    strew(26, 283, (x, y, r) => trail(s, r, x, y, r() * TAU, 4 + Math.floor(r() * 5), TRAMPLED(0.12), { edge: -0.36, alpha: 0.8 }));
    strew(110, 285, (x, y, r) => s.stone(r, x, y, 0.05 + r() * 0.12, [204, 216, 230], { h: 0.56, shade: 0.26, edge: 0.16 }));
    strew(60, 287, (x, y, r) => s.stone(r, x, y, 0.07 + r() * 0.1, mix3(pick(r, PEBBLES), [120, 128, 142], 0.45), { h: 0.62 }));
  },
};

const wrap1 = (v) => v - Math.floor(v);
const wrapS = (v) => v - Math.floor(v / S) * S;

/** Boot prints, left and right in turn: a sole and a heel pressed in, their far rims lit. */
function trail(s, rnd, x, y, angle, steps, col, o) {
  let a = angle;
  for (let k = 0; k < steps; k++) {
    a += (rnd() - 0.5) * 0.3;
    const c = Math.cos(a);
    const d = Math.sin(a);
    const off = k % 2 ? 0.11 : -0.11;
    const fx = x + c * k * 0.44 - d * off;
    const fy = y + d * k * 0.44 + c * off;
    for (const [u, w, l] of [[0.075, 0.066, 0.115], [-0.105, 0.055, 0.052]]) {
      const at = (e, f) => [fx + c * (u + e * l) - d * f * w, fy + d * (u + e * l) + c * f * w];
      s.cut([at(-1, -0.7), at(-0.4, -1), at(0.6, -0.9), at(1, -0.3), at(1, 0.3), at(0.6, 0.9), at(-0.4, 1), at(-1, 0.7)], col, { h: 0.22, bevel: 0.026, shade: 0, ...o });
    }
  }
}

/** A dressed block, its corners knocked and its edges not quite true. */
function laid(s, rnd, x, y, w, h, col, o) {
  const c = () => (rnd() < 0.22 ? 0.05 + rnd() * 0.05 : 0.018);
  const e = () => rnd() * 0.012;
  const [a, b, d, f] = [c(), c(), c(), c()];
  const pts = [
    [x + a, y + e()],
    [x + w - b, y + e()],
    [x + w - e(), y + b],
    [x + w - e(), y + h - d],
    [x + w - d, y + h - e()],
    [x + f, y + h - e()],
    [x + e(), y + h - f],
    [x + e(), y + a],
  ];
  s.cut(pts, gain(col, 0.95 + rnd() * 0.1), { h: 0.58 + rnd() * 0.08, shade: 0, tilt: [(rnd() - 0.5) * 0.12, (rnd() - 0.5) * 0.12], ...o });
}

/** Wear over laid stone: broad stains, and pits. */
function mottle(s, seed, k) {
  const lie = cloud(seed, 8, 1.5);
  s.tone((x, y, h, i, j) => {
    if (h < 0.3) return 1;
    const g = grain(i, j, seed + 5);
    return 1 + (lie(x, y) - 0.5) * k + (g > 0.985 ? -0.12 : g < 0.01 ? 0.08 : 0);
  });
}

/** Flagstones: slabs of three sizes fitted together in blocks two units square, sixteen parts to a unit. */
const SLAB_PLANS = [
  [[0, 0, 16, 16], [16, 0, 16, 10], [16, 10, 16, 12], [0, 16, 10, 16], [10, 16, 6, 16], [16, 22, 16, 10]],
  [[0, 0, 20, 12], [20, 0, 12, 20], [0, 12, 10, 20], [10, 12, 10, 8], [10, 20, 22, 12]],
  [[0, 0, 12, 20], [12, 0, 20, 10], [12, 10, 10, 10], [22, 10, 10, 22], [0, 20, 22, 12]],
  [[0, 0, 16, 10], [16, 0, 16, 16], [0, 10, 16, 12], [16, 16, 8, 16], [24, 16, 8, 16], [0, 22, 16, 10]],
];

/** Paint a sheet by name. */
export function paint(name) {
  const s = new Slate();
  PAINTERS[name](s);
  return s;
}
