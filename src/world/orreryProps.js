import { VoxelModel, hash3 } from '../engine/voxel.js';
import { both, carveForm, ell, path, toneAt, vnoise } from '../entities/giantForm.js';
import { GLOW } from '../entities/piratePaint.js';
import { cast, castVoxels } from './denStone.js';

/**
 * What the Starfall Orrery (src/world/starfallOrrery.js) is built out of: midnight stone and worked brass, enamel, glass
 * and lamplight. Everything here is turned, sawn and riveted on one small bench (`bench` below), in metres, and painted
 * in flat steps with its edges a step brighter, so that it reads as machined at a distance and meshes into few faces.
 * A model stands on y 0 and faces +z unless it says otherwise.
 */
const TAU = Math.PI * 2;
const CUT = -1;
const mod = (v, n) => ((v % n) + n) % n;
const times = (n, fn) => Array.from({ length: n }, (_, i) => fn(i));
/** How far apart two angles are. */
const apart = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));

/* ------------------------------------------------------------ colours, dark to light ------------------------------------------------------------ */

export const T = {
  night: [0x161f45, 0x202c5e, 0x2c3c7a, 0x3e5298, 0x6a88cc],
  slate: [0x1c2230, 0x2a3244, 0x3a455c, 0x515e7a, 0x8696b4],
  brass: [0x583810, 0x8c6420, 0xba8832, 0xdcae54, 0xfbe4a6],
  gold: [0x7a4e10, 0xb07a1c, 0xdca22e, 0xf6c84e, 0xfff0b0],
  copper: [0x4e2010, 0x803e1c, 0xb06030, 0xd68a50, 0xf6c090],
  iron: [0x1e222c, 0x323948, 0x4c5568, 0x6e798e, 0xa8b4c8],
  steel: [0x38425a, 0x5a6684, 0x8490ac, 0xb0bcd2, 0xeaf0fa],
  blued: [0x182a5c, 0x274488, 0x3c64b4, 0x6a94e0, 0xb8d4ff],
  green: [0x1c403a, 0x30665a, 0x4c8c7a, 0x78b49e, 0xbce4d2],
  ivory: [0x8e7e60, 0xbcad8a, 0xdfd3b4, 0xf4ebd6, 0xfffcf4],
  wood: [0x30201a, 0x4a2e1e, 0x6a462a, 0x8e6840, 0xbc9664],
  ink: [0x0a0e20, 0x10172e, 0x182142, 0x22305c, 0x384c88],
  violet: [0x1c1234, 0x301e56, 0x4a2e84, 0x7048ba, 0xb08cf4],
  sea: [0x0e3440, 0x18505e, 0x267484, 0x44a0a8, 0x98dcd8],
  red: [0x3c1012, 0x641c1c, 0x8e2c28, 0xb84a3c, 0xe88a70],
  soot: [0x100e10, 0x1a171a, 0x282428, 0x3a3438, 0x5a5258],
};
/** The same for what shines of itself. */
export const L = {
  lamp: [0xe88a24, 0xffb84a, 0xffd886, 0xfff4d4],
  star: [0x3a6cc8, 0x74aef6, 0xb4d8ff, 0xf2f9ff],
  sun: [0xe07810, 0xffa828, 0xffd464, 0xfff8d8],
  venom: [0x6a2cc8, 0x9a58f4, 0xc898ff, 0xf2e4ff],
  ember: [0xb01c06, 0xf04a10, 0xff8a2a, 0xffd484],
  tide: [0x0c6a72, 0x2ab0ac, 0x7ae8d8, 0xdcfff6],
};
/** A tone of a ramp, `l` 0 to 1. */
const tone = (ramp, l) => ramp[Math.max(0, Math.min(ramp.length - 1, Math.floor(l * ramp.length)))];
const lit = (ramp, l) => tone(ramp, l) | GLOW;
/** Metal gone patchy: broad flat patches a step up or down. */
const patchy = (ramp, seed = 1, size = 0.5, by = 1) => (x, y, z, l, edge) => {
  const n = hash3(Math.floor(x / size), Math.floor(y / size), Math.floor(z / size), seed);
  return tone(ramp, l + (edge ? 0.2 : 0) + (n > 0.8 ? 0.2 * by : n < 0.16 ? -0.2 * by : 0));
};
/** Stone in courses `up` high of blocks `long` long, dark in the joints; `u` runs along the wall. */
const coursed = (ramp, up = 0.6, long = 1.1, seed = 3, axis = 'x') => (x, y, z, l, edge) => {
  const row = Math.floor(y / up);
  const u = (axis === 'x' ? x : z) + (mod(row, 2) ? long / 2 : 0);
  if (y - row * up < 0.1 || mod(u, long) < 0.1) return tone(ramp, l - 0.22);
  const n = hash3(row, Math.floor(u / long), 5, seed);
  return tone(ramp, l + (edge ? 0.2 : 0) + (n > 0.7 ? 0.2 : n < 0.24 ? -0.12 : 0));
};

/* ------------------------------------------------------------ the bench ------------------------------------------------------------ */

/**
 * A model being put together, `u` voxels to the metre, in the box [x0, x1, y0, y1, z0, z1]. Every piece takes `skin`: one
 * of the ramps above, a colour, or (x, y, z, level, edge) -> colour, 0 to leave what is there and CUT to take it away.
 */
function bench(u, [x0, x1, y0, y1, z0, z1]) {
  const M = new VoxelModel(Math.round((x1 - x0) * u), Math.round((y1 - y0) * u), Math.round((z1 - z0) * u));
  const { sx, sy, sz, data } = M;
  const e = 1 / u;
  const low = (v, from) => Math.max(0, Math.ceil((v - from) * u - 0.501));
  const top = (v, from, n) => Math.min(n - 1, Math.ceil((v - from) * u - 0.501) - 1);
  const wear = (skin) => (typeof skin === 'function' ? skin : typeof skin === 'number' ? () => skin : (x, y, z, l, edge) => tone(skin, l + (edge ? 0.2 : 0)));
  const b = {
    M, e, u,
    fill(a0, a1, b0, b1, c0, c1, fn) {
      const [i0, i1, j0, j1, k0, k1] = [low(a0, x0), top(a1, x0, sx), low(b0, y0), top(b1, y0, sy), low(c0, z0), top(c1, z0, sz)];
      for (let k = k0; k <= k1; k++) for (let j = j0; j <= j1; j++) {
        const y = y0 + (j + 0.5) / u;
        const z = z0 + (k + 0.5) / u;
        for (let i = i0, at = i0 + sx * (j + sy * k); i <= i1; i++, at++) {
          const c = fn(x0 + (i + 0.5) / u, y, z);
          if (c === CUT) data[at] = 0;
          else if (c) data[at] = (c & 0xffffff) | (c & GLOW ? GLOW : 0) | (1 << 24);
        }
      }
      return b;
    },
    /** A sawn block. */
    box(a0, a1, b0, b1, c0, c1, skin, l = 0.5) {
      const w = wear(skin);
      return b.fill(a0, a1, b0, b1, c0, c1, (x, y, z) => {
        const on = (x - a0 < e || a1 - x < e ? 1 : 0) + (y - b0 < e || b1 - y < e ? 1 : 0) + (z - c0 < e || c1 - z < e ? 1 : 0);
        return w(x, y, z, l, on > 1);
      });
    },
    /**
     * A thing turned on a lathe about the axis 'x', 'y' or 'z' through `c`, from `h0` to `h1` along it. `R` is how far out
     * it goes, a number or (h, angle) -> metres, `r0` how far in it is hollow.
     */
    turn(axis, c, h0, h1, R, skin, { r0 = 0, l = 0.5, a0 = 0, a1 = TAU, shade = 0.1 } = {}) {
      const w = wear(skin);
      const far = typeof R === 'number' ? R : Math.max(...times(9, (i) => times(16, (k) => R(h0 + ((h1 - h0) * i) / 8, (k / 16) * TAU))).flat()) * 1.06 + e;
      const [cx, cy, cz] = c;
      const span = { x: [cx + h0, cx + h1, cy - far, cy + far, cz - far, cz + far], y: [cx - far, cx + far, cy + h0, cy + h1, cz - far, cz + far], z: [cx - far, cx + far, cy - far, cy + far, cz + h0, cz + h1] }[axis];
      return b.fill(...span, (x, y, z) => {
        const [h, p, q] = axis === 'y' ? [y - cy, x - cx, z - cz] : axis === 'x' ? [x - cx, z - cz, y - cy] : [z - cz, x - cx, y - cy];
        const r = Math.sqrt(p * p + q * q);
        if (r > far) return 0;
        const a = Math.atan2(q, p);
        const out = typeof R === 'number' ? R : R(h, a);
        const inn = typeof r0 === 'number' ? r0 : r0(h, a);
        if (r > out || r < inn || (a1 - a0 < TAU - 0.01 && mod(a - a0, TAU) > a1 - a0)) return 0;
        const end = h - h0 < e || h1 - h < e;
        const rim = r > out - e || r < inn + e;
        // The side of it that faces the light, in four steps.
        const side = rim && !end ? Math.round(Math.cos(a - (axis === 'y' ? 2.2 : 1.2)) * 2) * 0.5 * shade * 2 : 0;
        return w(x, y, z, l + side, end && rim, r, a, h);
      });
    },
    /** A rod from `p` to `q`, `r` thick. */
    rod(p, q, r, skin, l = 0.5) {
      const w = wear(skin);
      const v = [q[0] - p[0], q[1] - p[1], q[2] - p[2]];
      const len = v[0] * v[0] + v[1] * v[1] + v[2] * v[2] || 1e-6;
      return b.fill(Math.min(p[0], q[0]) - r, Math.max(p[0], q[0]) + r, Math.min(p[1], q[1]) - r, Math.max(p[1], q[1]) + r, Math.min(p[2], q[2]) - r, Math.max(p[2], q[2]) + r, (x, y, z) => {
        const k = Math.max(0, Math.min(1, ((x - p[0]) * v[0] + (y - p[1]) * v[1] + (z - p[2]) * v[2]) / len));
        const [dx, dy, dz] = [x - p[0] - v[0] * k, y - p[1] - v[1] * k, z - p[2] - v[2] * k];
        if (dx * dx + dy * dy + dz * dz > r * r) return 0;
        return w(x, y, z, l + (dy > r * 0.5 ? 0.2 : dy < -r * 0.5 ? -0.2 : 0), false, k);
      });
    },
    /** A ball, or an egg with three radii. */
    ball(c, r, skin, l = 0.5) {
      const w = wear(skin);
      const [rx, ry, rz] = typeof r === 'number' ? [r, r, r] : r;
      return b.fill(c[0] - rx, c[0] + rx, c[1] - ry, c[1] + ry, c[2] - rz, c[2] + rz, (x, y, z) => {
        const [dx, dy, dz] = [(x - c[0]) / rx, (y - c[1]) / ry, (z - c[2]) / rz];
        const d = dx * dx + dy * dy + dz * dz;
        if (d > 1) return 0;
        return w(x, y, z, l + Math.round((dy * 0.8 + dz * 0.3 - dx * 0.2) * 3) * 0.1, false, Math.sqrt(d));
      });
    },
    /** A hoop of thickness `r` and radius `R` round `axis` through `c`. */
    hoop(axis, c, R, r, skin, l = 0.5, tall = r) {
      const w = wear(skin);
      const m = R + r;
      const t = tall;
      const span = { x: [c[0] - t, c[0] + t, c[1] - m, c[1] + m, c[2] - m, c[2] + m], y: [c[0] - m, c[0] + m, c[1] - t, c[1] + t, c[2] - m, c[2] + m], z: [c[0] - m, c[0] + m, c[1] - m, c[1] + m, c[2] - t, c[2] + t] }[axis];
      return b.fill(...span, (x, y, z) => {
        const [h, p, q] = axis === 'y' ? [y - c[1], x - c[0], z - c[2]] : axis === 'x' ? [x - c[0], z - c[2], y - c[1]] : [z - c[2], x - c[0], y - c[1]];
        const o = Math.sqrt(p * p + q * q) - R;
        if ((o * o) / (r * r) + (h * h) / (t * t) > 1) return 0;
        return w(x, y, z, l + (o > r * 0.4 ? 0.2 : o < -r * 0.5 ? -0.2 : 0), false, o, Math.atan2(q, p));
      });
    },
    parts: () => castVoxels(M, 1 / u, -x0 * u, -y0 * u, -z0 * u),
  };
  return b;
}

/**
 * How far out a gear of `n` teeth goes at angle `a`: `R` to the tips, `deep` the teeth. The teeth taper, and one stands
 * at angle 0.
 */
const teeth = (R, n, deep) => (h, a) => {
  const t = Math.abs(mod((a * n) / TAU + 0.5, 1) - 0.5);
  return t < 0.2 ? R : t < 0.29 ? R - deep * ((t - 0.2) / 0.09) : R - deep;
};
/** The pitch of every gear that meshes with another: a tooth every `PITCH` metres round its pitch circle. */
export const PITCH = 0.82;
/** How far from its middle a gear of `n` teeth meets the next. */
export const gearRadius = (n) => (n * PITCH) / TAU;

/**
 * A gear lying flat, its middle at (0, 0, 0) and its thickness `t` centred there: `n` teeth, a rim, a hub and `spokes`
 * arms. `skin` is the metal, `web` what fills between the arms (a plate thinner than the rim) if anything does.
 */
function gearInto(b, c, n, { t = 0.4, spokes = 6, skin = T.brass, web = null, hub = 0.22, rim = 0.2, bend = 0, R = gearRadius(n) + 0.15, deep = 0.36, broken = null, l = 0.5, bore = 0 } = {}) {
  const root = R - deep;
  const inner = root * (1 - rim);
  const core = R * hub;
  const wide = Math.max(0.16, root * 0.1);
  const edge = teeth(R, n, deep);
  const cut = broken ? (h, a) => (apart(a, broken) < TAU / n / 2 ? root - 0.05 : edge(h, a)) : edge;
  b.turn('y', c, -t / 2, t / 2, cut, (x, y, z, lv, e, r, a, h) => {
    const flat = Math.abs(h) > t / 2 - b.e;
    if (r > root - b.e) return tone(skin, lv + (e ? 0.2 : 0));
    if (r > inner) return tone(skin, l + (flat ? (r > root - b.e * 2.4 ? -0.2 : r < inner + b.e * 1.5 ? 0.2 : 0) : -0.2));
    if (bore && r < bore) return CUT;
    if (r < core) return tone(skin, l + (flat ? (r > core - b.e * 1.2 ? 0.2 : r < core * 0.5 ? -0.2 : 0) : -0.2));
    const s = mod(((a + (bend * (r - core)) / (inner - core)) * spokes) / TAU + 0.5, 1) - 0.5;
    const off = (Math.abs(s) * TAU * r) / spokes;
    if (spokes && off < wide) return Math.abs(h) > t * 0.38 ? 0 : tone(skin, l + (off > wide - b.e ? 0.2 : 0) - (Math.abs(h) > t * 0.38 - b.e ? 0 : 0.2));
    if (web && Math.abs(h) < t * 0.2) return typeof web === 'function' ? web(x, y, z, l, false, r, a) : tone(web, l);
    return 0;
  });
  return b;
}

/** A gear as a model of its own, for what turns. */
export function buildGear(n, more = {}) {
  const R = (more.R ?? gearRadius(n) + 0.15) + 0.1;
  const t = more.t ?? 0.4;
  const b = bench(more.u ?? 9, [-R, R, -t / 2 - 0.2, t / 2 + 0.3, -R, R]);
  gearInto(b, [0, 0, 0], n, more);
  // The pin it turns on.
  const pin = Math.max(0.12, R * 0.07);
  b.turn('y', [0, 0, 0], -t / 2 - 0.1, t / 2 + 0.2, pin * 1.7, more.pin ?? T.steel, { l: 0.5 });
  b.turn('y', [0, 0, 0], t / 2 + 0.1, t / 2 + 0.3, pin, more.pin ?? T.steel, { l: 0.7 });
  return b.parts();
}

/* ------------------------------------------------------------ the walls ------------------------------------------------------------ */

/** How wide a bay of wall is, and how high the walls stand that a hunter looks at, at the sides, and on the camera's side. */
export const BAY = 1.8;
export const WALL = { tall: 7.8, mid: 6.55, low: 2.8 };
/** Stars pricked through dark glass over (u, v), one here and there bright: a level, or 0 where there is none. */
const starAt = (u, v, seed, many = 0.3, size = 0.6) => {
  const [cu, cv] = [Math.floor(u / size), Math.floor(v / size)];
  const h = hash3(cu, cv, seed, 25);
  if (h > many) return 0;
  const [x, y] = [(cu + 0.2 + hash3(cu, cv, seed, 26) * 0.6) * size, (cv + 0.2 + hash3(cu, cv, seed, 27) * 0.6) * size];
  const [dx, dy] = [Math.abs(u - x), Math.abs(v - y)];
  if (h < many * 0.24 && Math.min(dx, dy) < 0.05 && Math.max(dx, dy) < 0.2) return 0.9;
  return Math.max(dx, dy) < 0.06 ? 0.7 : 0;
};
/** Night glass: a deep blue that is lighter low down, with stars in it. */
const nightGlass = (seed, many = 0.34, ramp = L.star, deep = [0x0c1a4a, 0x12266a, 0x1a3890, 0x2450b4]) => (x, y) => {
  const s = starAt(x, y, seed, many);
  if (s) return lit(ramp, s);
  return tone(deep, 0.8 - mod(y * 0.16 + hash3(Math.floor(x * 2), Math.floor(y * 1.4), seed, 9) * 0.16, 1) * 0.7) | GLOW;
};

/**
 * One bay of a hall's wall, BAY wide, its face at z 0 and its back in the rock. `kind` is what is set into it: 'plain',
 * 'window' (a tall window of night glass), 'dial' (a gauge), 'pipes', 'cog' (a wheel behind a slot) or 'grille' (lamplight
 * behind bars). `P`: { stone, trim, enamel, glow }, ramps; `seed` turns the blocks.
 */
export function buildBay(kind, tall, P, seed = 1) {
  const H = tall;
  const w = BAY / 2;
  const b = bench(10, [-w, w, 0, H, -0.7, 0.3]);
  const stone = coursed(P.stone, 0.6, 1.1, seed);
  b.box(-w, w, 0, H, -0.7, 0, (x, y, z, l, edge) => stone(x + w * seed, y, z, 0.42, edge));
  // The skirting and the brass let in over it.
  b.box(-w, w, 0, 0.5, 0, 0.2, P.stone, 0.24).box(-w, w, 0.5, 0.6, 0, 0.14, P.trim, 0.5);
  const frame = (x0, x1, y0, y1, d = 0.1, inner = null) => {
    b.box(x0, x1, y0, y1, 0, d, P.trim, 0.5);
    b.fill(x0 + 0.1, x1 - 0.1, y0 + 0.1, y1 - 0.1, -0.12, d + 0.1, (x, y, z) => (z > -0.02 ? CUT : inner ? inner(x, y, z) : 0));
  };
  const enamel = (x, y) => (starAt(x + seed, y, seed, 0.16, 0.5) ? lit(P.glow, 0.6) : tone(P.enamel, 0.42 + (hash3(Math.floor(x * 1.6), Math.floor(y * 1.6), seed, 4) > 0.7 ? 0.2 : 0)));
  // Low down a panel of enamel in every bay.
  frame(-0.66, 0.66, 0.84, 2.2, 0.1, enamel);
  // A belt with rivets, and what the bay is for over it.
  if (H > 3) b.box(-w, w, 2.42, 2.76, 0, 0.16, (x, y, z, l, edge) => (Math.abs(y - 2.59) < 0.08 && mod(x + 0.05, 0.3) < 0.12 ? tone(P.trim, 0.9) : tone(P.trim, edge ? 0.7 : 0.45)));
  const top = H - 1.1;
  if (H > 3) {
    if (kind === 'window') {
      const [y0, y1] = [3.1, top - 0.3];
      const inside = (x, y, grow = 0) => Math.abs(x) < 0.6 + grow && y > y0 - grow && (y < y1 - 0.6 || Math.hypot(x, y - y1 + 0.6) < 0.6 + grow);
      const glass = nightGlass(seed * 7, 0.42, P.glow);
      b.fill(-0.8, 0.8, y0 - 0.2, y1 + 0.2, -0.16, 0.12, (x, y, z) => {
        if (!inside(x, y, 0.13)) return 0;
        if (!inside(x, y)) return tone(P.trim, z > 0.02 ? 0.72 : 0.3);
        // Leads: one up the middle, and a pane's edge every so often.
        if (z > -0.02) return CUT;
        if (Math.abs(x) < 0.06 || Math.abs(mod(y - y0, 0.9) - 0.85) < 0.05) return tone(P.trim, 0.3);
        return glass(x + 4, y);
      });
    } else if (kind === 'dial') {
      const cy = 4.2;
      const hand = 2.4 - hash3(seed, 2, 3, 4) * 1.9;
      b.turn('z', [0, cy, 0], -0.02, 0.16, 0.74, P.trim, { l: 0.5 });
      b.fill(-0.62, 0.62, cy - 0.62, cy + 0.62, -0.02, 0.2, (x, y, z) => {
        const r = Math.hypot(x, y - cy);
        if (r > 0.6) return 0;
        if (z > 0.1) return CUT;
        const a = Math.atan2(y - cy, x);
        if (r < 0.1 || (r < 0.46 && apart(a, hand) * r < 0.07)) return tone(T.red, 0.7);
        return r > 0.44 && mod((a * 24) / TAU, 1) < 0.4 && a > -0.9 ? T.ink[1] : tone(T.ivory, 0.6);
      });
      b.rod([0, cy - 0.8, 0.06], [0, 2.7, 0.06], 0.1, P.trim).rod([0, cy + 0.8, 0.06], [0, top, 0.06], 0.1, P.trim);
    } else if (kind === 'pipes') {
      for (const [x, r, ramp] of [[-0.5, 0.18, T.copper], [0, 0.13, P.trim], [0.44, 0.22, T.green]]) {
        b.turn('y', [x, 0, 0.08], 2.76, top + 0.1, r, ramp, { l: 0.5, shade: 0.16 });
        for (const y of [3.4, 5.3]) if (y < top) b.turn('y', [x, y, 0.08], 0, 0.16, r + 0.08, P.trim, { l: 0.6 });
      }
      b.turn('z', [0.44, 4.4, 0.08], 0.1, 0.22, 0.3, T.red, { r0: 0.14, l: 0.6 });
    } else if (kind === 'cog') {
      const cy = 4.5;
      b.fill(-0.8, 0.8, cy - 1.2, cy + 1.2, -0.5, 0.2, (x, y, z) => (Math.abs(x) < 0.68 && Math.abs(y - cy) < 1.1 ? (z > -0.4 ? CUT : tone(T.soot, 0.5)) : z < 0.12 && z > 0 ? tone(P.trim, 0.5) : 0));
      const [t, R] = [0.24, 1.5];
      const edge = teeth(R, 14, 0.3);
      b.fill(-0.68, 0.68, cy - 1.1, cy + 1.1, -0.34, -0.34 + t, (x, y, z) => {
        const r = Math.hypot(x + 0.9, y - cy);
        const a = Math.atan2(y - cy, x + 0.9);
        if (r > edge(0, a + seed)) return 0;
        const front = z > -0.34 + t - 0.1;
        return r > 1 ? tone(P.trim, front ? (r > 1.14 ? 0.5 : 0.3) : 0.3) : r > 0.86 ? tone(P.trim, 0.72) : Math.abs(Math.sin(a * 3)) * r < 0.2 ? tone(P.trim, 0.5) : 0;
      });
    } else if (kind === 'grille') {
      const [y0, y1] = [3.2, top - 0.5];
      b.fill(-0.62, 0.62, y0 - 0.1, y1 + 0.1, -0.2, 0.12, (x, y, z) => {
        const inn = Math.abs(x) < 0.52 && y > y0 && y < y1;
        if (!inn) return z > 0 ? tone(P.trim, 0.5) : 0;
        if (mod(x + 0.06, 0.24) < 0.12) return z < 0.04 && z > -0.08 ? tone(T.iron, 0.5) : z > 0.04 ? CUT : 0;
        return z > -0.1 ? CUT : lit(L.lamp, 0.95 - Math.abs(y - (y0 + y1) / 2) / (y1 - y0) * 1.3);
      });
    } else {
      frame(-0.66, 0.66, 3.1, top - 0.3, 0.08);
      b.turn('z', [0, (3.1 + top - 0.3) / 2, 0], 0, 0.1, (h, a) => 0.14 + 0.44 * Math.abs(Math.cos(a * 2)) ** 7, P.trim, { l: 0.7 });
    }
  }
  // The cornice: a course of brass, teeth, and the coping.
  b.box(-w, w, top, top + 0.24, 0, 0.18, P.trim, 0.5);
  b.box(-w, w, top + 0.24, H - 0.4, 0, 0.1, P.stone, 0.5);
  b.fill(-w, w, top + 0.3, H - 0.46, 0.1, 0.22, (x, y) => (mod(x + w, 0.45) < 0.24 ? tone(P.trim, y > H - 0.6 ? 0.72 : 0.45) : 0));
  b.box(-w, w, H - 0.4, H, -0.7, 0.3, (x, y, z, l, edge) => (z > 0.18 || y < H - 0.3 ? tone(P.trim, edge ? 0.74 : 0.5) : mod(x + w * seed, 0.9) < 0.1 || z < -0.6 ? tone(P.stone, 0.24) : tone(P.stone, 0.62)));
  return b.parts();
}

/** What stands between two bays: a pilaster, a little prouder than the wall. */
export function buildRib(tall, P) {
  const b = bench(10, [-0.3, 0.3, 0, tall + 0.2, -0.6, 0.5]);
  b.box(-0.26, 0.26, 0, tall, -0.6, 0.24, P.stone, 0.62);
  b.box(-0.3, 0.3, 0, 0.7, 0, 0.36, P.trim, 0.34);
  b.box(-0.06, 0.06, 0.7, tall - 0.8, 0.24, 0.32, P.trim, 0.56);
  for (let y = 1.4; y < tall - 1; y += 1.5) b.box(-0.3, 0.3, y, y + 0.14, 0, 0.32, P.trim, 0.5);
  // A capital like the end of an axle, and a stud of light in it.
  b.box(-0.3, 0.3, tall - 0.8, tall + 0.2, -0.6, 0.4, P.trim, 0.5);
  b.turn('z', [0, tall - 0.34, 0], 0.4, 0.5, 0.2, P.trim, { l: 0.72 });
  b.turn('z', [0, tall - 0.34, 0], 0.4, 0.5, 0.11, () => lit(P.glow, 0.7));
  return b.parts();
}

/** The column in a corner of a hall, where two walls meet. */
export function buildColumn(tall, P) {
  const b = bench(9, [-0.75, 0.75, 0, tall + 0.7, -0.75, 0.75]);
  b.turn('y', [0, 0, 0], 0, 0.36, 0.72, P.stone, { l: 0.3 });
  b.turn('y', [0, 0, 0], 0.36, 0.66, 0.62, P.trim, { l: 0.5 });
  // Eight flutes, with a brass wire down every other one.
  b.turn('y', [0, 0, 0], 0.66, tall - 0.6, (h, a) => (Math.abs(mod((a * 8) / TAU, 1) - 0.5) < 0.16 ? 0.44 : 0.52), (x, y, z, l, edge, r, a) => (r < 0.46 && mod((a * 4) / TAU, 1) < 0.5 ? tone(P.trim, 0.6) : tone(P.stone, l)), { l: 0.56, shade: 0.12 });
  for (const y of tall > 4 ? [2.2, 2.6, tall - 2] : [tall - 1.4]) b.turn('y', [0, 0, 0], y, y + 0.2, 0.6, P.trim, { l: 0.56 });
  // Its head is a gear, and a ball of brass on that.
  b.turn('y', [0, 0, 0], tall - 0.6, tall - 0.1, (h) => 0.5 + (h - tall + 0.6) * 0.4, P.trim, { l: 0.44 });
  b.turn('y', [0, 0, 0], tall - 0.1, tall + 0.2, teeth(0.74, 10, 0.16), P.trim, { l: 0.6 });
  b.ball([0, tall + 0.36, 0], 0.32, P.trim, 0.6);
  return b.parts();
}

/** The post at each side of a way out of a hall, a lamp's glass let into every face of it. */
export function buildJamb(tall, P) {
  const b = bench(9, [-0.7, 0.7, 0, tall + 1, -0.7, 0.7]);
  b.box(-0.7, 0.7, 0, 0.6, -0.7, 0.7, P.stone, 0.3).box(-0.62, 0.62, 0.6, 0.78, -0.62, 0.62, P.trim, 0.5);
  b.box(-0.52, 0.52, 0.78, tall, -0.52, 0.52, coursed(P.stone, 0.7, 1.4, 6), 0.52);
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) b.box(sx * 0.52 - 0.1, sx * 0.52 + 0.1, 0.78, tall, sz * 0.52 - 0.1, sz * 0.52 + 0.1, P.trim, 0.5);
  if (tall > 4) for (const s of [-1, 1]) for (const axis of ['x', 'z']) {
    const put = (d0, d1, y0, y1, half, skin) => (axis === 'x' ? b.box(Math.min(s * d0, s * d1), Math.max(s * d0, s * d1), y0, y1, -half, half, skin) : b.box(-half, half, y0, y1, Math.min(s * d0, s * d1), Math.max(s * d0, s * d1), skin));
    put(0.5, 0.62, 2, 4.4, 0.3, P.trim);
    put(0.5, 0.63, 2.12, 4.28, 0.2, (x, y) => lit(P.glow, 0.9 - Math.abs(y - 3.2) * 0.5));
  }
  b.box(-0.7, 0.7, tall - 0.1, tall + 0.26, -0.7, 0.7, P.trim, 0.5);
  b.turn('y', [0, 0, 0], tall + 0.26, tall + 1, (h) => 0.56 - (h - tall - 0.26) * 0.66, P.trim, { l: 0.56 });
  return b.parts();
}

/* ------------------------------------------------------------ figures ------------------------------------------------------------ */

const DIGIT = [[7, 5, 5, 5, 7], [2, 6, 2, 2, 7], [7, 1, 7, 4, 7], [7, 1, 3, 1, 7], [5, 5, 7, 1, 1], [7, 4, 7, 1, 7], [7, 4, 7, 5, 7], [7, 1, 2, 2, 2], [7, 5, 7, 5, 7], [7, 5, 7, 1, 7]];
/** Whether the figure `n` (0 to 9), three dots wide and five high, covers (u, v), each -0.5 to 0.5 across it. */
export const digitAt = (n, u, v) => {
  const [cx, cy] = [Math.floor((u + 0.5) * 3), Math.floor((0.5 - v) * 5)];
  return cx >= 0 && cx < 3 && cy >= 0 && cy < 5 && ((DIGIT[n][cy] >> (2 - cx)) & 1) === 1;
};
const ROMAN = ['', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];
/** The strokes of a clock's numeral `n`, in a box about its middle one high: [x0, y0, x1, y1] each. */
export const romanStrokes = (n) => {
  const out = [];
  const wide = { I: 0.26, V: 0.5, X: 0.52 };
  const all = [...ROMAN[n]].reduce((w, c) => w + wide[c], 0);
  let x = -all / 2;
  for (const c of ROMAN[n]) {
    const [l, r] = [x + 0.06, x + wide[c] - 0.06];
    if (c === 'I') out.push([(l + r) / 2, -0.5, (l + r) / 2, 0.5]);
    else if (c === 'V') out.push([l, 0.5, (l + r) / 2, -0.5], [(l + r) / 2, -0.5, r, 0.5]);
    else out.push([l, 0.5, r, -0.5], [l, -0.5, r, 0.5]);
    x += wide[c];
  }
  return out;
};
const offLine = (px, py, x0, y0, x1, y1) => {
  const [dx, dy] = [x1 - x0, y1 - y0];
  const k = Math.max(0, Math.min(1, ((px - x0) * dx + (py - y0) * dy) / (dx * dx + dy * dy || 1e-9)));
  return Math.hypot(px - x0 - dx * k, py - y0 - dy * k);
};

/* ------------------------------------------------------------ the great wheels ------------------------------------------------------------ */

/** How high the stone is that every great wheel stands on. */
export const PLINTH = 0.8;
/** That stone, 3.5 m from its middle to its edge: two steps, brass let into their lips, and stars in the top. */
export function buildPlinth(P) {
  const b = bench(8, [-3.6, 3.6, 0, 1, -3.6, 3.6]);
  const ring = (n, l) => (x, y, z, lv, edge, r, a) => (edge ? tone(P.trim, 0.62) : mod((a * n) / TAU, 1) * TAU * r < n * 0.11 ? tone(P.stone, l - 0.22) : tone(P.stone, l + (hash3(Math.floor((mod(a, TAU) * n) / TAU), n, 1, 4) > 0.6 ? 0.2 : 0)));
  b.turn('y', [0, 0, 0], 0, 0.42, 3.5, ring(18, 0.42));
  b.turn('y', [0, 0, 0], 0.42, PLINTH, 3.14, (x, y, z, l, edge, r, a) => {
    if (edge || (r > 2.66 && r < 2.8)) return tone(P.trim, 0.62);
    if (y < PLINTH - b.e) return tone(P.stone, mod((a * 24) / TAU, 1) < 0.16 ? 0.7 : 0.3);
    return r > 2.8 ? (mod((a * 24) / TAU, 1) < 0.24 ? tone(P.trim, 0.5) : tone(P.enamel, 0.42)) : tone(P.stone, 0.24);
  });
  return b.parts();
}

/**
 * The nine wheels that turn in the galleries, one to each, 3.3 m out at the most and standing on the plinth. Each is
 * { still, moving }: what stands and what goes round, `moving` as [parts, x, y, z, (seconds) -> how far it has turned].
 */
const beat = (t, from = 0.72) => Math.floor(t) + Math.max(0, Math.min(1, ((t % 1) - from) / (1 - from))) ** 2;
export const WHEELS = [
  // The winding drum: a cable on it, bars to turn it by, and a ratchet to hold it.
  () => {
    const b = bench(8, [-3.3, 3.3, 0, 3.1, -3.3, 3.3]);
    gearInto(b, [0, 0.35, 0], 22, { R: 3.1, t: 0.5, spokes: 8, web: T.night, skin: T.brass });
    b.turn('y', [0, 0, 0], 0.6, 2.1, 1.7, (x, y, z, l, edge, r, a) => (r < 1.5 ? tone(T.wood, 0.5) : mod(y * 3.4 + a / TAU, 1) < 0.34 ? tone(T.gold, 0.12) : tone(T.gold, l)), { l: 0.56, shade: 0.14 });
    b.turn('y', [0, 0, 0], 2.1, 2.4, (h, a) => 2.1 - mod((a * 20) / TAU, 1) * 0.34, T.steel, { l: 0.5 });
    b.turn('y', [0, 0, 0], 2.4, 2.5, 1.5, T.brass, { l: 0.6 });
    for (let k = 0; k < 4; k++) {
      const [c, s] = [Math.cos((k * TAU) / 4 + 0.4), Math.sin((k * TAU) / 4 + 0.4)];
      b.rod([0, 2.7, 0], [c * 2.2, 2.7, s * 2.2], 0.16, T.steel).rod([c * 2.2, 2.7, s * 2.2], [c * 3, 2.7, s * 3], 0.2, T.wood, 0.6).ball([c * 3.05, 2.7, s * 3.05], 0.24, T.brass, 0.6);
    }
    b.turn('y', [0, 0, 0], 2.5, 3.1, (h) => 0.72 - (h - 2.5) * 0.6, T.brass, { l: 0.6 });
    const s = bench(8, [-3.4, 3.4, 0, 3, -3.4, 3.4]);
    // The pawl that clicks along its teeth, on a post of its own.
    s.box(2.2, 2.9, 0, 2.3, 2, 2.6, T.iron, 0.5).box(2.1, 3, 2.3, 2.5, 1.9, 2.7, T.brass, 0.5).rod([2.5, 2.6, 2.3], [1.4, 2.35, 1.5], 0.14, T.steel, 0.7);
    return { still: s.parts(), moving: [[b.parts(), 0, 0, 0, (t) => beat(t * 0.8) * 0.0785]] };
  },
  // The idle gear: nothing drives it and it drives nothing, but it turns.
  () => {
    const b = bench(8, [-3.4, 3.4, 0, 3.3, -3.4, 3.4]);
    gearInto(b, [0, 0.55, 0], 24, { R: 3.3, t: 0.7, spokes: 6, bend: 0.9, deep: 0.4, hub: 0.3 });
    gearInto(b, [0, 1.2, 0], 12, { R: 1.7, t: 0.5, spokes: 0, web: T.blued, skin: T.copper, hub: 0.5 });
    b.turn('y', [0, 0, 0], 1.4, 2.1, (h) => 0.5 - (h - 1.4) * 0.44, T.brass, { l: 0.6 });
    // A star on the end of its axle.
    b.fill(-0.9, 0.9, 1.9, 3.3, -0.9, 0.9, (x, y, z) => {
      const d = Math.min(Math.hypot(x, z) * 3.4 + Math.abs(y - 2.6) * 1.3, Math.hypot(x, y - 2.6) * 3.4 + Math.abs(z) * 1.3, Math.hypot(z, y - 2.6) * 3.4 + Math.abs(x) * 1.3);
      return d < 0.92 ? lit(L.star, 1 - d * 0.7) : 0;
    });
    return { still: [], moving: [[b.parts(), 0, 0, 0, (t) => t * 0.16]] };
  },
  // The long winding: the cone a chain is wound on, that pulls as hard at the end of the week as at the start.
  () => {
    const b = bench(8, [-3.4, 3.4, 0, 3.5, -3.4, 3.4]);
    gearInto(b, [0, 0.25, 0], 26, { R: 3.3, t: 0.4, spokes: 0, web: T.night, hub: 0.7, rim: 0.12, deep: 0.3 });
    const R = (h) => 2.7 - (h - 0.4) * 0.56;
    b.turn('y', [0, 0, 0], 0.4, 3, (h, a) => R(h) - (mod(h * 2 - a / TAU, 1) < 0.5 ? 0 : 0.2), (x, y, z, l, edge, r, a) => {
      const g = mod(y * 2 - a / TAU, 1);
      if (g > 0.5) return tone(T.brass, l - 0.1);
      // The chain, link by link.
      return mod((a * R(y) * 1.9) / 1, 1) < 0.42 ? tone(T.steel, l + 0.1) : tone(T.iron, 0.34);
    }, { l: 0.56, shade: 0.12 });
    b.turn('y', [0, 0, 0], 3, 3.2, 1.4, T.brass, { l: 0.6 }).turn('y', [0, 0, 0], 3.2, 3.5, 0.6, T.steel, { l: 0.6 });
    return { still: [], moving: [[b.parts(), 0, 0, 0, (t) => -t * 0.22]] };
  },
  // The broken tooth: it goes until the gap comes round, stops, and thinks better of it.
  () => {
    const b = bench(8, [-3.4, 3.4, 0, 2, -3.4, 3.4]);
    const at = (6 * TAU) / 18;
    const crack = (r) => at + 0.2 * Math.sin(r * 3.1) - (3.2 - r) * 0.07;
    gearInto(b, [0, 0.7, 0], 18, { R: 3.3, t: 0.7, spokes: 4, deep: 0.46, hub: 0.34, rim: 0.3, broken: at, skin: T.copper });
    b.fill(-3.4, 3.4, 0, 1.2, -3.4, 3.4, (x, y, z) => { const r = Math.hypot(x, z); return r > 1.5 && apart(Math.atan2(z, x), crack(r)) * r < 0.1 ? CUT : 0; });
    // Two straps bolted over the crack.
    for (const r of [2.1, 2.75]) {
      const [cx, cz, tx, tz] = [Math.cos(crack(r)) * r, Math.sin(crack(r)) * r, -Math.sin(at), Math.cos(at)];
      b.rod([cx - tx * 0.55, 1.12, cz - tz * 0.55], [cx + tx * 0.55, 1.12, cz + tz * 0.55], 0.17, T.iron, 0.6);
      for (const k of [-1, 1]) b.ball([cx + tx * 0.5 * k, 1.2, cz + tz * 0.5 * k], 0.15, T.steel, 0.8);
    }
    b.turn('y', [0, 0, 0], 1, 1.9, (h) => 0.7 - (h - 1) * 0.3, T.iron, { l: 0.6 });
    const s = bench(8, [-3.4, 3.4, 0, 1, -3.4, 3.4]);
    // The tooth, where it fell.
    s.box(1.9, 2.6, 0, 0.36, 2, 2.5, T.copper, 0.6).box(-1, 1, 0, 0.3, -1, 1, T.iron, 0.4);
    return { still: s.parts(), moving: [[b.parts(), 0, 0, 0, (t) => { const u = (t % 14) / 14; return (Math.floor(t / 14) + (u < 0.72 ? u * 1.32 : u < 0.8 ? 0.95 - Math.sin((u - 0.72) * 39) * 0.012 : 0.95 + (u - 0.8) * 0.25)) * TAU; }]] };
  },
  // The slow wheel: a map of the stars as thick as a millstone. Once round in the time it takes a mountain to notice.
  () => {
    const b = bench(8, [-3.3, 3.3, 0, 1.9, -3.3, 3.3]);
    const stars = times(38, (i) => [Math.sqrt(hash3(i, 1, 7, 3)) * 2.3, hash3(i, 2, 7, 3) * TAU, hash3(i, 3, 7, 3)]).map(([r, a, n]) => [Math.cos(a) * r, Math.sin(a) * r, n]);
    b.turn('y', [0, 0, 0], 0.1, 1.4, (h) => (h > 0.5 && h < 1 ? 3.05 : 3.25), (x, y, z, l, edge, r, a) => {
      if (y > 1.4 - b.e) {
        if (r > 3) return tone(T.brass, 0.62);
        if (r > 2.5) return mod((a * 12) / TAU, 1) < 0.05 ? tone(T.brass, 0.7) : mod((a * 60) / TAU, 1) < 0.24 && r > 2.8 ? tone(T.brass, 0.5) : tone(T.ivory, 0.5);
        if (r > 2.4) return tone(T.brass, 0.5);
        for (let i = 0; i < stars.length; i++) {
          const [sx, sz, n] = stars[i];
          if (Math.max(Math.abs(x - sx), Math.abs(z - sz)) < (n > 0.7 ? 0.13 : 0.07)) return lit(L.star, 0.9);
          if (i % 4 !== 3 && i + 1 < stars.length && offLine(x, z, sx, sz, stars[i + 1][0], stars[i + 1][1]) < 0.05 && Math.hypot(sx - stars[i + 1][0], sz - stars[i + 1][1]) < 2) return tone(T.gold, 0.6);
        }
        return tone(T.night, hash3(Math.floor(x * 1.3), Math.floor(z * 1.3), 1, 5) > 0.6 ? 0.42 : 0.24);
      }
      if (y > 0.5 && y < 1) return mod((a * 24) / TAU, 1) < 0.5 ? tone(T.blued, l) : tone(T.brass, 0.4);
      return tone(T.brass, edge ? 0.72 : l);
    }, { l: 0.5 });
    b.turn('y', [0, 0, 0], 1.4, 1.9, (h) => 0.5 - (h - 1.4) * 0.6, T.gold, { l: 0.6 });
    return { still: [], moving: [[b.parts(), 0, 0, 0, (t) => t * 0.03]] };
  },
  // The quiet train: three arbors, each wheel turning the next one's pinion.
  () => {
    const wheel = (big, small, y0, y1, ramp, top) => {
      const R = Math.max(gearRadius(big || small), gearRadius(small || big)) + 0.3;
      const b = bench(8, [-R, R, 0, top, -R, R]);
      b.turn('y', [0, 0, 0], 0, top, 0.16, T.steel, { l: 0.6 });
      if (small) gearInto(b, [0, y0, 0], small, { t: 0.5, spokes: 0, hub: 0.9, rim: 0.05, skin: T.steel, deep: 0.3 });
      if (big) gearInto(b, [0, y1, 0], big, { t: 0.4, spokes: 5, skin: ramp, deep: 0.34 });
      return b;
    };
    const A = wheel(16, 0, 0, 0.6, T.brass, 1.3);
    const B = wheel(14, 6, 0.6, 1.3, T.copper, 2);
    const C = wheel(0, 6, 1.3, 0, T.brass, 2.8);
    // A fan on the last of them, to keep it quiet.
    C.fill(-1.2, 1.2, 2, 2.6, -1.2, 1.2, (x, y, z) => (Math.min(Math.abs(x), Math.abs(z)) < 0.08 && Math.hypot(x, z) < 1.08 ? tone(T.blued, Math.hypot(x, z) > 0.96 ? 0.8 : 0.5) : 0));
    const s = bench(8, [-3.3, 3.3, 0, 0.3, -3.3, 3.3]);
    s.turn('y', [0, 0, 0], 0, 0.14, 3, T.iron, { l: 0.3 });
    return {
      still: s.parts(),
      moving: [
        [A.parts(), -1.25, 0.14, 0.3, (t) => t * 0.2],
        [B.parts(), 1.55, 0.14, -0.35, (t) => -t * 0.2 * (16 / 6) + 0.1],
        [C.parts(), -0.87, 0.14, -1.3, (t) => t * 0.2 * (16 / 6) * (14 / 6) + 0.3],
      ],
    };
  },
  // The second hand: a clock's face laid on its back, and the only one of its hands that is right.
  () => {
    const s = bench(8, [-3.4, 3.4, 0, 0.9, -3.4, 3.4]);
    const marks = times(12, (k) => {
      const a = (k * TAU) / 12 - TAU / 4;
      return romanStrokes(k || 12).map(([x0, y0, x1, y1]) => {
        const put = (u, v) => { const [r, o] = [2.45 + v * 0.8, u * 0.8]; return [Math.cos(a) * r - Math.sin(a) * o, Math.sin(a) * r + Math.cos(a) * o]; };
        return [...put(x0, y0), ...put(x1, y1)];
      });
    }).flat();
    s.turn('y', [0, 0, 0], 0, 0.7, 3.3, (x, y, z, l, edge, r, a) => {
      if (y < 0.7 - s.e || r > 3.1) return tone(T.brass, edge ? 0.72 : l);
      if (r > 2.94) return mod((a * 60) / TAU + 0.15, 1) < 0.3 ? T.ink[1] : tone(T.ivory, 0.7);
      if (marks.some((m) => offLine(x, z, ...m) < 0.07)) return T.ink[1];
      return r > 1.9 ? tone(T.ivory, 0.62) : r > 1.8 ? tone(T.brass, 0.5) : tone(T.blued, hash3(Math.floor(a * 4), Math.floor(r * 3), 2, 8) > 0.6 ? 0.42 : 0.24);
    }, { l: 0.44 });
    const hand = (len, wide, ramp, y, tail) => {
      const b = bench(8, [-3, 3, y, y + 0.3, -0.7, 0.7]);
      b.fill(-tail, len, y, y + 0.2, -0.7, 0.7, (x, yy, z) => (Math.abs(z) < wide * (x < 0 ? 1.3 : 1 - (x / len) * 0.7) ? tone(ramp, Math.abs(z) < wide * 0.4 ? 0.7 : 0.4) : 0));
      b.turn('y', [0, 0, 0], y, y + 0.3, 0.44, ramp, { l: 0.6 });
      if (tail > 0.6) b.turn('y', [-tail + 0.2, 0, 0], y, y + 0.3, 0.42, ramp, { l: 0.5 });
      return b.parts();
    };
    return { still: s.parts(), moving: [[hand(1.7, 0.2, T.steel, 0.72, 0.4), 0, 0, 0, () => 2.2], [hand(2.6, 0.16, T.steel, 0.9, 0.5), 0, 0, 0, () => -0.9], [hand(2.9, 0.08, T.red, 1.1, 1), 0, 0, 0, (t) => -(beat(t, 0.86) % 60) * (TAU / 60) + TAU / 4]] };
  },
  // The counting wheel: four drums of figures. Nobody has found out what it counts.
  () => ({
    still: [],
    moving: times(4, (k) => {
      const R = 3.24 - k * 0.66;
      const y0 = 0.05 + k * 0.6;
      const b = bench(10, [-R - 0.1, R + 0.1, y0, y0 + (k === 3 ? 1.4 : 0.6), -R - 0.1, R + 0.1]);
      const ramp = [T.night, T.brass, T.night, T.gold][k];
      b.turn('y', [0, 0, 0], y0, y0 + 0.6, R, (x, y, z, l, edge, r, a) => {
        const at = mod((a * 10) / TAU, 10);
        const [n, c] = [Math.floor(at), (at % 1) - 0.5];
        if (Math.abs(c) > 0.46 || edge) return tone(T.brass, 0.72);
        // Read from outside, looking in over the edge: every figure stands on the rim.
        const on = y > y0 + 0.6 - b.e ? digitAt(n, (-c * TAU * r) / 10 / 0.4, (R - 0.34 - r) / 0.5) : digitAt(n, (-c * TAU * R) / 10 / 0.4, (y - y0 - 0.3) / 0.5);
        if (y > y0 + 0.6 - b.e && r < R - 0.64) return tone(T.brass, 0.42);
        return on ? (k % 2 ? T.ink[0] : lit(L.lamp, 0.8)) : tone(ramp, y > y0 + 0.6 - b.e ? 0.5 : l);
      }, { l: 0.42 });
      if (k === 3) b.turn('y', [0, 0, 0], y0 + 0.6, y0 + 1.3, (h) => 0.6 - (h - y0 - 0.6) * 0.6, T.brass, { l: 0.6 });
      return [b.parts(), 0, 0, 0, (t) => beat((t * 0.5) / 10 ** k, k ? 0.96 : 0.6) * (TAU / 10)];
    }),
  }),
  // The last winding: a barrel with the lid off and its spring still blue, and the key left in it.
  () => {
    const s = bench(8, [-3.4, 3.4, 0, 1.6, -3.4, 3.4]);
    s.turn('y', [0, 0, 0], 0, 0.3, 3.3, T.brass, { l: 0.44 });
    s.turn('y', [0, 0, 0], 0.3, 1.5, 3.3, (x, y, z, l, edge, r, a) => (y > 0.5 && y < 1.2 && mod((a * 14) / TAU, 1) < 0.5 && r > 3 ? CUT : tone(T.brass, edge ? 0.74 : l)), { r0: 2.98, l: 0.5 });
    const turns = (r, a) => mod(r * 2.4 - a / TAU, 1);
    s.turn('y', [0, 0, 0], 0.3, 1.3, 2.9, (x, y, z, l, edge, r, a) => {
      if (turns(r, a) > 0.42) return 0;
      return y > 1.3 - s.e ? (turns(r, a) < 0.22 ? lit(L.star, 0.8 - r * 0.2) : tone(T.blued, 0.8)) : tone(T.blued, 0.3);
    }, { r0: 0.6 });
    s.turn('y', [0, 0, 0], 0.3, 0.31 + s.e, 2.96, T.ink, { l: 0.3 });
    const b = bench(8, [-1.9, 1.9, 0.3, 4, -0.5, 0.5]);
    b.turn('y', [0, 0, 0], 0.3, 2.2, 0.42, T.steel, { l: 0.5 }).turn('y', [0, 0, 0], 1.5, 1.7, 0.5, T.brass, { l: 0.6 });
    for (const k of [-1, 1]) b.turn('z', [k * 0.92, 2.9, 0], -0.2, 0.2, 0.92, T.brass, { r0: 0.44, l: 0.6 });
    b.box(-0.3, 0.3, 2.1, 3.1, -0.24, 0.24, T.brass, 0.6);
    return { still: s.parts(), moving: [[b.parts(), 0, 0, 0, (t) => -beat(t * 0.5, 0.4) * (TAU / 8)]] };
  },
];

/* ------------------------------------------------------------ the water clock ------------------------------------------------------------ */

/**
 * The water clock in the Vestibule of Hours, 3 m from its middle to its edge: three basins, one over the other, and a glass
 * on top that the water rises in. `lips` are where it runs over: [angle, how far out, y it leaves, y it lands].
 */
export const WATER_CLOCK = {
  glass: [4.5, 6.3],
  lips: [...times(4, (k) => [k * (TAU / 4) + TAU / 8, 1.16, 4.12, 2.86]), ...times(6, (k) => [k * (TAU / 6) + 0.26, 2.06, 2.7, 0.7])],
};
export function buildWaterClock(P) {
  const b = bench(9, [-3.1, 3.1, 0, 7.4, -3.1, 3.1]);
  const water = (x, y, z, l, edge, r, a) => lit(L.tide, 0.14 + (Math.sin(r * 7 + a * 2) > 0.72 ? 0.3 : 0) + (hash3(Math.floor(x * 3), Math.floor(z * 3), 1, 6) > 0.9 ? 0.4 : 0));
  // The foot: a stone basin with the hours cut round it, brass lips, water in it.
  b.turn('y', [0, 0, 0], 0, 0.24, 3, P.stone, { l: 0.24 });
  b.turn('y', [0, 0, 0], 0.24, 0.9, 2.92, (x, y, z, l, edge, r, a) => {
    if (r < 2.5) return y < 0.6 ? tone(P.stone, 0.24) : CUT;
    if (y > 0.9 - b.e * 1.5) return tone(P.trim, edge ? 0.74 : 0.5);
    const c = mod((a * 24) / TAU, 1);
    return c < 0.1 ? tone(P.trim, 0.5) : y > 0.42 && y < 0.7 && c > 0.4 && c < 0.7 ? lit(P.glow, 0.6) : tone(P.enamel, l);
  }, { l: 0.44 });
  b.turn('y', [0, 0, 0], 0.5, 0.64, 2.52, water);
  // A stem of four fish standing on their heads, and the basins they hold up.
  b.turn('y', [0, 0, 0], 0.5, 2.3, (h, a) => 0.5 + 0.18 * Math.abs(Math.cos(a * 2)) + Math.max(0, 1.1 - h) * 0.5, (x, y, z, l, edge, r, a) => (mod(y * 3.4 + Math.abs(Math.cos(a * 2)), 1) < 0.3 ? tone(T.green, l - 0.2) : tone(T.green, l)), { l: 0.54 });
  const bowl = (y0, y1, R, stem) => b.turn('y', [0, 0, 0], y0, y1, (h) => stem + (R - stem) * Math.min(1, ((h - y0) / (y1 - y0)) * 1.5) ** 0.6, (x, y, z, l, edge, r) => (y > y1 - 0.24 && r < R - 0.22 ? CUT : tone(P.trim, edge ? 0.74 : l)), { l: 0.5 }).turn('y', [0, 0, 0], y1 - 0.26, y1 - 0.12, R - 0.2, water);
  bowl(2.2, 2.9, 2, 0.7);
  b.turn('y', [0, 0, 0], 2.6, 3.8, (h) => 0.34 + Math.abs(h - 3.2) * 0.2, P.trim, { l: 0.56 });
  bowl(3.6, 4.3, 1.1, 0.4);
  for (const [a, r, y] of WATER_CLOCK.lips) b.rod([Math.cos(a) * (r - 0.3), y, Math.sin(a) * (r - 0.3)], [Math.cos(a) * r, y - 0.04, Math.sin(a) * r], 0.14, P.trim, 0.7);
  // The glass, in a cage of four bars, marked off in hours it is the only one to keep.
  const [g0, g1] = WATER_CLOCK.glass;
  b.turn('y', [0, 0, 0], 4.1, g0, 0.62, P.trim, { l: 0.5 });
  for (let k = 0; k < 4; k++) b.rod([Math.cos(k * TAU / 4) * 0.56, g0, Math.sin(k * TAU / 4) * 0.56], [Math.cos(k * TAU / 4) * 0.56, g1, Math.sin(k * TAU / 4) * 0.56], 0.09, P.trim, 0.6);
  for (let k = 1; k < 9; k++) b.turn('y', [0, 0, 0], g0 + k * 0.2, g0 + k * 0.2 + 0.06, 0.52, P.trim, { r0: k % 2 ? 0.46 : 0.4, l: 0.6 });
  b.turn('y', [0, 0, 0], g1, g1 + 0.2, 0.66, P.trim, { l: 0.6 }).turn('y', [0, 0, 0], g1 + 0.2, g1 + 0.9, (h) => 0.5 * Math.cos((h - g1 - 0.2) * 2), P.trim, { l: 0.6 });
  return b.parts();
}
/** What rises in the glass: water a metre high, a brass float on it at y 0, and the pointer that stands out over the marks. */
export function buildFloat() {
  const b = bench(9, [-1.4, 1.4, -1.8, 0.4, -0.5, 0.5]);
  b.turn('y', [0, 0, 0], -1.8, 0, 0.38, (x, y, z, l, edge, r, a) => lit(L.tide, 0.3 + (y > -0.12 ? 0.4 : Math.sin(a * 3 + y * 4) > 0.8 ? 0.2 : 0)));
  b.turn('y', [0, 0, 0], 0, 0.2, 0.4, T.gold, { l: 0.6 }).rod([0, 0.1, 0], [1.05, 0.1, 0], 0.08, T.gold, 0.7);
  b.fill(0.9, 1.4, -0.2, 0.4, -0.12, 0.12, (x, y) => (Math.abs(y - 0.1) < (1.36 - x) * 0.6 ? tone(T.red, 0.62) : 0));
  return b.parts();
}
/** The wheel that the water turns on its way down, 0.85 m across its half, on an axle along z. */
export function buildBucketWheel() {
  const b = bench(10, [-0.95, 0.95, -0.95, 0.95, -0.35, 0.35]);
  for (const z of [-0.3, 0.2]) b.turn('z', [0, 0, z], 0, 0.1, 0.8, (x, y, zz, l, e, r, a) => (r > 0.62 || r < 0.2 || Math.abs(Math.sin(a * 3)) * r < 0.08 ? tone(T.brass, r > 0.72 ? 0.7 : 0.5) : 0));
  for (let k = 0; k < 9; k++) {
    const [c, s] = [Math.cos((k * TAU) / 9), Math.sin((k * TAU) / 9)];
    b.rod([c * 0.6, s * 0.6, -0.2], [c * 0.6, s * 0.6, 0.2], 0.1, T.wood, 0.5).rod([c * 0.84, s * 0.84, -0.2], [c * 0.84, s * 0.84, 0.2], 0.1, T.wood, 0.7);
  }
  b.rod([0, 0, -0.35], [0, 0, 0.35], 0.12, T.steel, 0.6);
  return b.parts();
}

/* ------------------------------------------------------------ the Escapement ------------------------------------------------------------ */

/** Where the Escapement's parts hang, over the top of its plinth: the wheel's axle, and the pin of the anchor and pendulum. */
export const ESCAPE = { axle: 3.4, pin: 7.4, teeth: 15, R: 3.05 };
/** The wheel, standing on its edge: its axle runs along z, and its teeth all lean one way. */
export function buildEscapeWheel() {
  const { R, teeth: n } = ESCAPE;
  const b = bench(9, [-3.2, 3.2, -3.2, 3.2, -0.5, 0.5]);
  b.turn('z', [0, 0, 0], -0.24, 0.24, (h, a) => R - 0.66 * mod((a * n) / TAU, 1) ** 0.8, (x, y, z, l, edge, r, a) => {
    const face = Math.abs(z) > 0.24 - b.e;
    if (r > 2.3) return tone(T.brass, face ? (r > 2.42 ? 0.6 : 0.3) : 0.42);
    if (r > 1.9) return tone(T.brass, face ? (r < 2 ? 0.74 : 0.5) : 0.3);
    if (r < 0.7) return tone(T.brass, face ? (r > 0.58 ? 0.3 : 0.6) : 0.3);
    const off = Math.abs(mod((a * 5) / TAU + 0.5, 1) - 0.5) * (TAU / 5) * r;
    return off < 0.24 - (r - 0.7) * 0.06 ? tone(T.brass, off < 0.1 && face ? 0.62 : 0.42) : 0;
  });
  b.rod([0, 0, -0.5], [0, 0, 0.5], 0.3, T.steel, 0.6);
  return b.parts();
}
/** The anchor that lets it go a tooth at a time, hung from its pin: rubies in its two pallets. */
export function buildAnchor() {
  const b = bench(9, [-3, 3, -2.5, 1.1, -0.4, 0.4]);
  for (const s of [-1, 1]) {
    b.fill(-3, 3, -2.5, 0.8, -0.24, 0.24, (x, y, z) => {
      if (x * s < 0) return 0;
      // Two arms bowed like a ship's anchor.
      const r = Math.hypot(x, y + 2.5);
      const a = Math.atan2(y + 2.5, Math.abs(x));
      if (Math.abs(r - 2.62) > 0.16 + a * 0.14 || a < 0.14) return 0;
      return tone(T.steel, Math.abs(z) > 0.24 - b.e ? (Math.abs(r - 2.62) < 0.08 + a * 0.06 ? 0.7 : 0.44) : r > 2.62 ? 0.62 : 0.3);
    });
    b.box(Math.min(s * 2.2, s * 2.7), Math.max(s * 2.2, s * 2.7), -2.36, -1.9, -0.3, 0.3, (x, y, z, l, e) => lit(L.ember, 0.3 + (e ? 0.3 : 0)));
  }
  b.turn('z', [0, 0.1, 0], -0.34, 0.34, 0.6, T.brass, { l: 0.56 }).turn('z', [0, 0.1, 0], -0.4, 0.4, 0.26, T.steel, { l: 0.7 });
  return b.parts();
}
/** The pendulum, hung from the same pin: its bob has the moon on it, asleep. */
export function buildPendulum() {
  const b = bench(9, [-1.4, 1.4, -6.4, 0.5, -0.4, 0.5]);
  b.box(-0.12, 0.12, -5, 0.3, -0.1, 0.1, T.steel, 0.6).box(-0.3, 0.3, -1.6, -1.3, -0.16, 0.16, T.brass, 0.6).box(-0.3, 0.3, -3.3, -3, -0.16, 0.16, T.brass, 0.6);
  b.turn('z', [0, -5.1, 0], -0.3, 0.3, (h) => 1.2 - Math.abs(h) * 0.7, T.brass, { l: 0.5 });
  b.fill(-1.1, 1.1, -6.2, -4, 0.1, 0.5, (x, y, z) => {
    const [u, v] = [x, y + 5.1];
    const r = Math.hypot(u, v);
    if (r > 0.98 || z > 0.4) return 0;
    // The face looks out of the left of a full disc; the dark of the moon is enamel.
    if (Math.hypot(u - 0.5, v) < 0.7) return z < 0.32 ? (starAt(u + 9, v, 5, 0.4, 0.3) ? lit(L.star, 0.8) : tone(T.night, 0.42)) : 0;
    if (Math.abs(v - 0.2) < 0.06 && u > -0.7 && u < -0.36) return T.ink[1];
    if (Math.abs(v + 0.36) < 0.05 && u > -0.56 && u < -0.2) return T.red[1];
    return tone(T.ivory, r > 0.86 ? 0.44 : 0.72);
  });
  b.turn('y', [0, -6.4, 0], 0, 0.3, (h) => h * 0.7 + 0.06, T.gold, { l: 0.6 });
  return b.parts();
}
/** What it all hangs in: two columns behind the wheel, a beam across them, and the bearing in front. */
export function buildEscapeFrame(P) {
  const b = bench(8, [-3, 3, 0, 9, -1.9, 0.9]);
  for (const s of [-1, 1]) {
    b.box(s * 2.4 - 0.4, s * 2.4 + 0.4, 0, 0.5, -1.7, -0.8, P.trim, 0.4).box(s * 2.4 - 0.28, s * 2.4 + 0.28, 0.5, 7.6, -1.55, -0.95, (x, y, z, l, e) => (mod(y, 1.5) < 0.16 ? tone(P.trim, 0.6) : tone(P.stone, e ? 0.7 : 0.5)));
    // Struts, crossed.
    b.rod([s * 2.2, 1, -1.25], [-s * 2.2, 6.6, -1.25], 0.13, P.trim, 0.5);
  }
  b.box(-3, 3, 7.5, 8.2, -1.75, -0.75, (x, y, z, l, e) => (Math.abs(y - 7.85) < 0.16 && mod(x + 3, 0.6) < 0.24 ? tone(P.trim, 0.8) : tone(P.trim, e ? 0.7 : 0.45)));
  b.box(-0.3, 0.3, 6.9, 7.8, -1.2, 0.8, P.trim, 0.5).box(-0.4, 0.4, 2.9, 3.9, -1.7, -0.6, P.trim, 0.44);
  for (const s of [-1, 1]) b.turn('y', [s * 2.4, 0, -1.25], 8.2, 8.9, (h) => 0.4 * Math.cos((h - 8.2) * 2), P.trim, { l: 0.6 });
  return b.parts();
}

/* ------------------------------------------------------------ the Mainspring ------------------------------------------------------------ */

/** How the great spring lies: its coils `R` out from the arbor, `up` high, `gap` from one to the next. */
export const SPRING = { R: 5.2, up: 3, gap: 0.62, r0: 1.1 };
/**
 * The mainspring of the heavens, standing on its edge in the hub: a ribbon of blue steel as wide as a road is, wound
 * until one loses count, gone straw and violet where it has been worked hardest. Its outer end runs off to +x.
 */
export function buildMainspring() {
  const { R, up, gap, r0 } = SPRING;
  const b = bench(8, [-R - 0.2, R + 0.2, 0, up + 1, -R - 0.2, R + 0.2]);
  b.turn('y', [0, 0, 0], 0, 0.16, R, T.ink, { l: 0.3 });
  const heat = (r, a) => 0.5 + 0.5 * Math.sin(a * 2 + r * 1.7);
  b.turn('y', [0, 0, 0], 0.1, up, R, (x, y, z, l, edge, r, a) => {
    const at = mod((r - r0) / gap - a / TAU, 1);
    if (at > 0.5) return 0;
    const h = heat(r, a);
    const ramp = h > 0.93 ? T.violet : h > 0.86 && r > 3 ? T.gold : T.blued;
    if (y > up - b.e) return tone(ramp, at < 0.2 ? 0.9 : 0.64);
    return tone(ramp, r > R - 0.4 ? (mod(y, 1) < 0.13 ? 0.3 : l) : 0.3 - (up - y) * 0.06);
  }, { r0, l: 0.5, shade: 0.12 });
  // The arbor it was wound on, and the hook that holds its inner end.
  b.turn('y', [0, 0, 0], 0, up + 0.5, r0 - 0.1, T.brass, { l: 0.5 }).turn('y', [0, 0, 0], up + 0.5, up + 0.8, teeth(1.3, 12, 0.3), T.brass, { l: 0.6 });
  b.turn('y', [0, 0, 0], up + 0.8, up + 1, 0.5, T.steel, { l: 0.7 });
  return b.parts();
}
/**
 * The crack in it, as long as a hand, and the piece of string that somebody tied round it. Stands against the outermost
 * coil, whose face is at z 0 and whose top edge is at y SPRING.up: the string goes over the edge and down the back.
 */
export function buildCrack() {
  const { up } = SPRING;
  const b = bench(20, [-0.7, 0.7, up - 1.5, up + 0.35, -0.5, 0.4]);
  // A patch of the steel itself, bright round the break.
  b.box(-0.6, 0.6, up - 1.4, up + 0.02, -0.34, 0.06, (x, y, z, l, edge) => {
    const jag = 0.06 * Math.sin(y * 17) + 0.05 * Math.sin(y * 41);
    const down = up - y;
    if (Math.abs(x - jag) < 0.045 - down * 0.03 && down < 0.62) return lit(L.sun, 0.9 - down * 0.7);
    if (Math.abs(x - jag) < 0.13 && down < 0.7) return tone(T.gold, 0.5);
    if (Math.abs(x - jag) < 0.2 && down < 0.76) return tone(T.violet, 0.62);
    return z > 0 && (Math.abs(x) > 0.54 || down > 1.34) ? 0 : tone(T.blued, edge ? 0.8 : 0.6);
  });
  const string = (x, y, z, l) => tone([0x9a6a4a, 0xd8c49a, 0xf6ead0, 0xfffaf0], l + (mod(x * 9 + y * 13, 1) < 0.4 ? -0.24 : 0.1));
  // Twice round, and a bow.
  for (const [y, tilt] of [[up - 0.3, 0.08], [up - 0.42, -0.06]]) b.rod([-0.62, y - tilt, 0.1], [0.62, y + tilt, 0.1], 0.05, string, 0.6);
  b.rod([0.1, up - 0.36, 0.1], [0.1, up + 0.06, 0.1], 0.05, string, 0.6).rod([0.1, up + 0.06, 0.1], [0.1, up + 0.06, -0.4], 0.05, string, 0.7).rod([0.1, up + 0.06, -0.4], [0.1, up - 1, -0.4], 0.05, string, 0.4);
  b.hoop('z', [-0.16, up - 0.24, 0.18], 0.17, 0.05, string, 0.7).hoop('z', [0.36, up - 0.24, 0.18], 0.17, 0.05, string, 0.7).ball([0.1, up - 0.34, 0.18], 0.09, string, 0.6);
  b.rod([0.1, up - 0.36, 0.18], [-0.14, up - 0.86, 0.16], 0.045, string, 0.6).rod([0.1, up - 0.36, 0.18], [0.3, up - 0.94, 0.14], 0.045, string, 0.6);
  return b.parts();
}
/** The outer end of the spring where it runs off round the hall: 2 m of the ribbon on its edge. */
export function buildRibbon() {
  const { up } = SPRING;
  const b = bench(8, [-1.05, 1.05, 0, up, -0.2, 0.2]);
  b.box(-1.05, 1.05, 0.1, up, -0.17, 0.17, (x, y, z) => (y > up - b.e ? tone(T.blued, 0.9) : tone(T.blued, mod(y, 1) < 0.13 ? 0.24 : 0.5)));
  return b.parts();
}

/* ------------------------------------------------------------ the signs of the nine Houses ------------------------------------------------------------ */

const arc = (cx, cy, r, a0, a1, n = 10) => times(n, (i) => {
  const [p, q] = [a0 + ((a1 - a0) * i) / n, a0 + ((a1 - a0) * (i + 1)) / n];
  return [cx + Math.cos(p) * r, cy + Math.sin(p) * r, cx + Math.cos(q) * r, cy + Math.sin(q) * r];
});
/** Each House's sign as strokes in a box from -1 to 1, y up, in the order the Houses are met. */
export const SIGNS = [
  // The Lantern.
  [[-0.5, -0.7, 0.5, -0.7], [-0.42, -0.7, -0.5, 0.3], [0.42, -0.7, 0.5, 0.3], [-0.62, 0.3, 0.62, 0.3], [-0.5, 0.3, 0, 0.62], [0.5, 0.3, 0, 0.62], ...arc(0, 0.76, 0.16, 0, TAU, 8), [0, -0.5, 0, 0.02], [-0.12, -0.34, 0.12, -0.34]],
  // The Bull.
  [...arc(0, -0.32, 0.5, 0, TAU, 16), ...arc(0, 0.86, 0.68, -2.9, -0.24, 10)],
  // The Archer.
  [[-0.7, -0.7, 0.7, 0.7], [0.7, 0.7, 0.12, 0.7], [0.7, 0.7, 0.7, 0.12], [-0.56, 0.02, -0.02, -0.56], ...arc(-0.1, -0.1, 0.86, -0.6, 2.17, 10)],
  // The Twins.
  [[-0.32, -0.56, -0.32, 0.56], [0.32, -0.56, 0.32, 0.56], ...arc(0, 1.36, 1.02, -2.3, -0.84, 8), ...arc(0, -1.36, 1.02, 0.84, 2.3, 8)],
  // The Tide.
  [-0.48, 0, 0.48].flatMap((y) => times(12, (i) => [-0.84 + i * 0.14, y + Math.sin(i * 1.05) * 0.16, -0.7 + i * 0.14, y + Math.sin((i + 1) * 1.05) * 0.16])),
  // The Scales.
  [[0, -0.76, 0, 0.7], [-0.4, -0.76, 0.4, -0.76], [-0.74, 0.5, 0.74, 0.5], [-0.74, 0.5, -0.96, -0.1], [-0.74, 0.5, -0.5, -0.1], [0.74, 0.5, 0.96, -0.1], [0.74, 0.5, 0.5, -0.1], ...arc(-0.73, -0.1, 0.24, Math.PI, TAU, 5), ...arc(0.73, -0.1, 0.24, Math.PI, TAU, 5)],
  // The Sting.
  [[-0.8, -0.5, -0.8, 0.46], ...arc(-0.56, 0.4, 0.24, 0, Math.PI, 5), [-0.32, -0.5, -0.32, 0.46], ...arc(-0.08, 0.4, 0.24, 0, Math.PI, 5), [0.16, 0.4, 0.16, -0.36], ...arc(0.46, -0.36, 0.3, Math.PI, TAU, 6), [0.76, -0.36, 0.76, 0.3], [0.76, 0.42, 0.5, 0.1], [0.76, 0.42, 0.98, 0.1]],
  // The Lion.
  [...arc(0, 0, 0.42, 0, TAU, 14), ...times(12, (i) => [0.56, 0.86].flatMap((r) => [Math.cos((i / 12) * TAU) * r, Math.sin((i / 12) * TAU) * r])), [-0.16, 0.08, -0.12, 0.08], [0.16, 0.08, 0.12, 0.08], [0, -0.04, 0, -0.16]],
  // The Wright.
  [[0, 0.74, -0.52, -0.76], [0, 0.74, 0.52, -0.76], [-0.3, -0.1, 0.3, -0.1], ...arc(0, 0.76, 0.12, 0, TAU, 6), ...arc(0, 0.2, 0.92, -2.3, -0.84, 8)],
];
/** How far (u, v) is from the strokes of House `k`'s sign. */
export const signOff = (k, u, v) => SIGNS[k].reduce((d, s) => Math.min(d, offLine(u, v, ...s)), 9);
/** The colours of each House, in the same order: what its stone, its brass, its enamel and its light are. */
export const HOUSE_LOOK = [
  { stone: T.night, trim: T.brass, enamel: T.ink, glow: L.lamp },
  { stone: T.soot, trim: T.copper, enamel: T.iron, glow: L.ember },
  { stone: T.slate, trim: T.steel, enamel: T.blued, glow: L.star },
  { stone: T.ivory, trim: T.gold, enamel: T.night, glow: L.sun },
  { stone: T.sea, trim: T.green, enamel: T.sea, glow: L.tide },
  { stone: T.blued, trim: T.gold, enamel: T.ivory, glow: L.lamp },
  { stone: T.violet, trim: T.iron, enamel: T.ink, glow: L.venom },
  { stone: T.wood, trim: T.gold, enamel: T.red, glow: L.sun },
  { stone: T.slate, trim: T.brass, enamel: T.violet, glow: L.lamp },
];
/** A House's sign on a disc `R` across its half, standing on its edge at (0, y, z) and facing +z. */
function medal(b, y, z, R, k, P, deep = 0.16) {
  b.turn('z', [0, y, z], 0, deep, R, P.trim, { l: 0.5 });
  b.fill(-R, R, y - R, y + R, z, z + deep + b.e, (x, yy, zz) => {
    const [u, v] = [x / (R * 0.78), (yy - y) / (R * 0.78)];
    if (Math.hypot(u, v) > 1.08 || zz > z + deep) return 0;
    return zz > z + deep - b.e ? (signOff(k, u, v) < 0.11 ? lit(P.glow, 0.85) : tone(P.enamel, 0.3)) : 0;
  });
}

/* ------------------------------------------------------------ lamps, rails and bridges ------------------------------------------------------------ */

/** A lamp on a post, 3.4 m: six panes of glass under a brass hat. */
export function buildLamp(P, glow = L.lamp) {
  const b = bench(11, [-0.6, 0.6, 0, 3.7, -0.6, 0.6]);
  b.turn('y', [0, 0, 0], 0, 0.16, 0.5, P.trim, { l: 0.36 }).turn('y', [0, 0, 0], 0.16, 0.5, (h) => 0.42 - (h - 0.16) * 0.9, P.trim, { l: 0.5 });
  b.turn('y', [0, 0, 0], 0.5, 2.2, (h) => (Math.abs(h - 1.3) < 0.08 ? 0.18 : 0.1), P.trim, { l: 0.5 });
  b.turn('y', [0, 0, 0], 2.2, 2.4, (h) => 0.12 + (h - 2.2) * 1.4, P.trim, { l: 0.44 });
  const hex = (r) => (h, a) => r / Math.cos(mod(a, TAU / 6) - TAU / 12);
  b.turn('y', [0, 0, 0], 2.4, 3.04, hex(0.3), (x, y, z, l, edge, r, a) => (Math.abs(mod(a, TAU / 6) - TAU / 12) > 0.4 ? tone(P.trim, 0.6) : lit(glow, 0.95 - Math.abs(y - 2.66) * 1.4)));
  b.turn('y', [0, 0, 0], 3.04, 3.4, (h, a) => hex(0.44 - (h - 3.04) * 0.96)(h, a), P.trim, { l: 0.5 }).ball([0, 3.5, 0], 0.11, P.trim, 0.7);
  return b.parts();
}
/** The same lamp's head on a bracket: its back is against a wall at z 0, y 0 is the glass's middle. */
export function buildSconce(P, glow = L.lamp) {
  const b = bench(11, [-0.5, 0.5, -0.9, 0.9, 0, 1.1]);
  b.box(-0.24, 0.24, -0.8, 0.4, 0, 0.1, P.trim, 0.5).rod([0, -0.6, 0.1], [0, -0.44, 0.64], 0.08, P.trim).rod([0, 0.3, 0.1], [0, -0.4, 0.5], 0.05, P.trim);
  const hex = (r) => (h, a) => r / Math.cos(mod(a, TAU / 6) - TAU / 12);
  b.turn('y', [0, 0, 0.62], -0.42, -0.28, 0.3, P.trim, { l: 0.5 });
  b.turn('y', [0, 0, 0.62], -0.28, 0.3, hex(0.28), (x, y, z, l, edge, r, a) => (Math.abs(mod(a, TAU / 6) - TAU / 12) > 0.4 ? tone(P.trim, 0.6) : lit(glow, 0.95 - Math.abs(y) * 1.5)));
  b.turn('y', [0, 0, 0.62], 0.3, 0.7, (h, a) => hex(0.42 - (h - 0.3) * 0.9)(h, a), P.trim, { l: 0.5 });
  return b.parts();
}

/** How far apart the posts of a chain stand. */
export const SPAN = 1.9;
/** A post beside a drop, with an eye for the chain at each side. */
export function buildBollard(P) {
  const b = bench(11, [-0.26, 0.26, 0, 1.4, -0.26, 0.26]);
  b.turn('y', [0, 0, 0], 0, 0.16, 0.25, P.trim, { l: 0.34 }).turn('y', [0, 0, 0], 0.16, 1.02, (h) => 0.13 + (Math.abs(h - 0.9) < 0.07 ? 0.07 : 0), P.trim, { l: 0.5 }).ball([0, 1.16, 0], 0.18, P.trim, 0.6);
  return b.parts();
}
/** The chain between two of them, along x. */
export function buildChain(ramp = T.brass) {
  const w = SPAN / 2;
  const b = bench(14, [-w, w, 0.4, 1.1, -0.12, 0.12]);
  const n = 13;
  for (let i = 0; i < n; i++) {
    const x = -w + ((i + 0.5) * SPAN) / n;
    const y = 0.96 - Math.cos((x / w) * (Math.PI / 2)) * 0.4;
    if (i % 2) b.fill(x - 0.11, x + 0.11, y - 0.08, y + 0.08, -0.05, 0.05, (px, py) => (Math.max(Math.abs(px - x) / 0.11, Math.abs(py - y) / 0.08) > 0.5 ? tone(ramp, 0.6) : 0));
    else b.box(x - 0.1, x + 0.1, y - 0.045, y + 0.045, -0.09, 0.09, ramp, 0.42);
  }
  return b.parts();
}

/**
 * What a floor is laid on, where it has broken off: 1 m of it, seen from the drop (+z). Flags hang over, a lath of brass is
 * torn out, and under them are the joists. y 0 is the floor.
 */
export function buildBrink(seed, P) {
  const b = bench(9, [-0.6, 0.6, -1.7, 0.1, -0.5, 0.6]);
  const out = (x) => 0.1 + hash3(Math.floor(x * 3.4 + seed * 3), seed, 1, 12) * 0.4;
  b.fill(-0.56, 0.56, -0.26, 0.045, -0.5, 0.6, (x, y, z) => (z > out(x) ? 0 : y > 0 ? (z > out(x) - 0.14 ? tone(P.trim, 0.62) : tone(P.stone, 0.62)) : tone(P.stone, z > out(x) - 0.14 ? 0.3 : 0.5)));
  b.fill(-0.56, 0.56, -1.7, -0.26, -0.5, 0.12, (x, y, z) => {
    const down = -0.26 - y;
    if (down > 0.5 + hash3(Math.floor(x * 5), seed, 2, 12) * 1.1) return 0;
    return down < 0.2 ? tone(P.trim, z > 0 ? 0.5 : 0.3) : tone(P.stone, 0.3);
  });
  // A joist's end sticks out, and now and then a pipe that led somewhere.
  b.box(-0.4 + (seed % 3) * 0.3, -0.16 + (seed % 3) * 0.3, -0.6, -0.36, -0.3, 0.36 + (seed % 2) * 0.2, P.trim, 0.5);
  if (seed % 2) b.turn('z', [0.3, -0.9, 0], -0.3, 0.42, 0.13, T.copper, { r0: 0.07, l: 0.5 });
  return b.parts();
}

/** Two metres of the bridge into a House, its way along z, 2.6 m of floor to either side and a railing past that. */
export function buildBridge(P) {
  const w = 3.1;
  const b = bench(8, [-w, w, -0.9, 1.4, -1, 1]);
  b.fill(-2.5, 2.5, -0.2, 0.05, -1, 1, (x, y, z) => {
    if (y < 0) return tone(P.trim, 0.3);
    const ax = Math.abs(x);
    // A rack of teeth down both sides, plates between with a lath over the joint, and a line of stars down the middle.
    if (ax > 2.24) return mod(z, 0.5) < 0.26 ? tone(P.trim, 0.72) : tone(T.ink, 0.5);
    if (ax > 2.1 || Math.abs(mod(z + 0.5, 1) - 0.5) < 0.07) return tone(P.trim, 0.7);
    if (ax < 0.36) return Math.max(ax, Math.abs(mod(z, 1) - 0.5)) < 0.13 || (Math.min(ax, Math.abs(mod(z, 1) - 0.5)) < 0.07 && Math.max(ax, Math.abs(mod(z, 1) - 0.5)) < 0.26) ? lit(P.glow, 0.7) : tone(P.enamel, 0.3);
    if (ax < 0.5) return tone(P.trim, 0.5);
    return Math.max(Math.abs(mod(ax - 0.5, 0.8) - 0.4), Math.abs(mod(z, 1) - 0.5)) > 0.32 && mod(ax * 3, 1) < 0.5 ? tone(P.trim, 0.3) : tone(P.trim, 0.45);
  });
  for (const s of [-1, 1]) {
    // The girder under each side, and the railing on it.
    b.box(s > 0 ? 2.5 : -w, s > 0 ? w : -2.5, -0.9, 0.24, -1, 1, (x, y, z, l) => (y > 0.1 ? tone(P.trim, 0.62) : y < -0.7 ? tone(P.trim, 0.5) : Math.abs(mod(z + (y + 0.7) * (mod(z, 2) < 1 ? 1 : -1), 1) - 0.5) < 0.1 ? tone(P.trim, 0.6) : tone(P.stone, l - 0.2)));
    for (const z of [-0.5, 0.5]) b.turn('y', [s * 2.8, 0, z], 0.24, 1.14, (h) => (Math.abs(h - 0.7) < 0.09 ? 0.15 : 0.08), P.trim, { l: 0.5 });
    b.box(s * 2.8 - 0.1, s * 2.8 + 0.1, 1.1, 1.24, -1, 1, P.trim, 0.62).box(s * 2.8 - 0.05, s * 2.8 + 0.05, 0.6, 0.7, -1, 1, P.trim, 0.5);
  }
  return b.parts();
}
/** The narrower one over the Tide's moat, its way along z: `w` metres of floor to either side. */
export function buildFootbridge(P, w) {
  const b = bench(8, [-w - 0.5, w + 0.5, -1.2, 1.2, -1, 1]);
  b.fill(-w, w, -0.2, 0.05, -1, 1, (x, y, z) => (y < 0 ? tone(T.wood, 0.3) : Math.abs(x) > w - 0.24 ? tone(P.trim, 0.62) : mod(z, 0.4) < 0.1 ? tone(T.wood, 0.1) : tone(T.wood, 0.4 + (hash3(Math.floor(z / 0.4), x > 0 ? 1 : 0, 3, 5) > 0.6 ? 0.2 : 0))));
  for (const s of [-1, 1]) {
    b.box(s > 0 ? w : -w - 0.4, s > 0 ? w + 0.4 : -w, -0.6, 0.2, -1, 1, P.trim, 0.45);
    b.turn('y', [s * (w + 0.2), 0, 0], -1.2, 1.1, 0.12, P.trim, { l: 0.5 }).box(s * (w + 0.2) - 0.09, s * (w + 0.2) + 0.09, 0.96, 1.12, -1, 1, P.trim, 0.62);
  }
  return b.parts();
}

/* ------------------------------------------------------------ the wards ------------------------------------------------------------ */

/** The rings that shut a way: how far out each lies, and how thick it is. The way is 3.5 m from its middle to its wall. */
export const WARD_RINGS = [[3.42, 0.17], [2.44, 0.14], [1.48, 0.12]];
/**
 * Half of ring `k` of a ward and the arms that carry it, hinged on the y axis at the wall of the way and reaching to +x,
 * its middle 3.5 m off at x 3.5, y 0. The one from the other wall is the same thing turned round.
 */
export function buildWardLeaf(k, P) {
  const [R, r] = WARD_RINGS[k];
  const b = bench(9, [-0.2, 3.5, -3.6, 3.6, -0.3, 0.3]);
  const c = 3.5;
  b.fill(0, c, -R - r, R + r, -0.2, 0.2, (x, y, z) => {
    const [dx, d] = [x - c, Math.hypot(x - c, y)];
    if (Math.abs(d - R) > r || Math.abs(z) > 0.2 - Math.abs(d - R) * 0.4) return 0;
    const a = Math.atan2(y, dx);
    const n = Math.round(R * 7);
    if (Math.abs(z) > 0.1 && Math.abs(d - R) < r * 0.5) return mod((a * n) / TAU, 1) < 0.36 ? lit(P.glow, 0.8) : tone(P.trim, 0.3);
    return tone(P.trim, d > R ? 0.66 : 0.44);
  });
  // Teeth on the inner side, that the next ring's pass between.
  if (k < 2) b.fill(0, c, -R, R, -0.1, 0.1, (x, y) => { const d = Math.hypot(x - c, y); return d < R - r + 0.02 && d > R - r - 0.2 && mod((Math.atan2(y, x - c) * Math.round(R * 6)) / TAU, 1) < 0.46 ? tone(P.trim, 0.56) : 0; });
  for (const y of k === 0 ? [-0.9, 0.9] : [0]) b.rod([0, y * 1.6, 0], [c - Math.sqrt(R * R - y * y) + 0.05, y, 0], 0.09, P.trim, 0.5);
  b.turn('y', [0, 0, 0], k === 0 ? -1.7 : -0.24 - k * 0.1, k === 0 ? 1.7 : 0.24 + k * 0.1, 0.15 + k * 0.02, P.trim, { l: 0.5 });
  return b.parts();
}
/** One of the two posts before a ward: its House's sign, on both sides, and a lamp on top. */
export function buildWardPost(k, P) {
  const b = bench(9, [-1, 1, 0, 6.2, -1, 1]);
  b.turn('y', [0, 0, 0], 0, 0.4, (h, a) => 0.98 / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a)), 0.8), P.stone, { l: 0.3 });
  b.box(-0.74, 0.74, 0.4, 0.62, -0.74, 0.74, P.trim, 0.5);
  b.box(-0.6, 0.6, 0.62, 4.4, -0.5, 0.5, coursed(P.stone, 0.63, 1.2, k + 2), 0.5);
  for (const s of [-1, 1]) b.box(s * 0.6 - 0.12, s * 0.6 + 0.12, 0.62, 4.4, -0.56, 0.56, P.trim, 0.45);
  const front = bench(9, [-1, 1, 0, 6.2, -1, 1]);
  medal(front, 2.7, 0.5, 0.92, k, P, 0.3);
  // The same disc on the back of it.
  const { sx, sy, sz, data } = b.M;
  for (let z = 0; z < sz; z++) for (let y = 0; y < sy; y++) for (let x = 0; x < sx; x++) {
    const v = front.M.data[x + sx * (y + sy * z)];
    if (v) for (const [i, j] of [[x, z], [sx - 1 - x, sz - 1 - z]]) data[i + sx * (y + sy * j)] = v;
  }
  b.box(-0.8, 0.8, 4.4, 4.7, -0.7, 0.7, P.trim, 0.56);
  b.turn('y', [0, 0, 0], 4.7, 5.5, (h, a) => 0.42 / Math.cos(mod(a, TAU / 6) - TAU / 12), (x, y, z, l, edge, r, a) => (Math.abs(mod(a, TAU / 6) - TAU / 12) > 0.42 ? tone(P.trim, 0.6) : lit(P.glow, 0.95 - Math.abs(y - 5) * 0.9)));
  b.turn('y', [0, 0, 0], 5.5, 6.2, (h) => 0.62 - (h - 5.5) * 0.8, P.trim, { l: 0.56 });
  return b.parts();
}
/** The hoop that joins the two posts over the way, `R` across its half: its middle is at y 0. */
export function buildWardHoop(R, P) {
  const b = bench(8, [-R - 0.4, R + 0.4, 0, R + 0.9, -0.4, 0.4]);
  b.turn('z', [0, 0, 0], -0.22, 0.22, R + 0.2, (x, y, z, l, edge, r, a) => (y < 0 ? 0 : Math.abs(z) > 0.22 - b.e && Math.abs(r - R) < 0.1 ? (mod((a * 60) / TAU, 1) < 0.4 ? lit(P.glow, 0.6) : tone(P.trim, 0.3)) : tone(P.trim, r > R ? 0.7 : 0.44)), { r0: R - 0.2 });
  b.fill(-R - 0.4, R + 0.4, 0, R + 0.5, -0.12, 0.12, (x, y) => { const r = Math.hypot(x, y); return r > R + 0.18 && r < R + 0.42 && mod((Math.atan2(y, x) * 48) / TAU, 1) < 0.5 ? tone(P.trim, 0.56) : 0; });
  b.turn('z', [0, R, 0], -0.34, 0.34, 0.86, P.trim, { r0: 0.52, l: 0.6 });
  return b.parts();
}
