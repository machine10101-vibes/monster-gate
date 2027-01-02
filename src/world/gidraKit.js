import { clamp, hash3, mix, shade } from '../engine/voxel.js';
import { BRASS_C, IRON_DARK, ROPE_C, SKIN, TAU, UP, go, lash, lerp3, loft, ngon, pieces, pole, rect, rubble, trio as joiners, unit } from './dwarfKit.js';
import { Wall, chimney, clad, door, fourWalls, gableRoof, laid, plaster, post, steps, timber, windowSet } from './houseKit.js';
import { flat } from './falenstineKit.js';
import { lantern } from './furnish.js';

/**
 * What Gidra's towns are built with: swept hip roofs with turned-up corners, domes, painted mud drums, houses put together
 * from a base, a wall, a roof and what hangs on them. The houses themselves are in gidraHouses.js and gidraHalls.js.
 * A building stands on y 0 with its door to +z.
 */

/** A tone of a list, by place. */
const tone = (list, a, b, seed) => (Array.isArray(list) ? list[Math.floor(hash3(a, b, seed, 1201) * list.length)] : list);

/** Three joiners for the solid, the glowing and the windows. Whatever frame the first is put in, the others follow. */
export function trio(seed) {
  const [K, G, W] = joiners(seed);
  const own = K.in.bind(K);
  K.in = (at, turn, fn) => own(at, turn, () => G.in(at, turn, () => W.in(at, turn, fn)));
  return [K, G, W];
}

/** Joiners' parts, the lit ones drawn as windows (they light up at dusk) and the rest as they are. */
export const built = (K, G, W) => pieces(K, G, W);

/* ------------------------------------------------ roofs ------------------------------------------------ */

/**
 * A hipped roof that sweeps: shallow at the eaves and steep at the ridge, its corners turned up. `w` by `d` at the eaves
 * (height `ey`), a ridge `ridge` long at `ry` along x (0 for a pyramid). `inner` [w, d] is the wall it sits on: the
 * soffit runs in to it. `curl` is how far the corners lift.
 */
export function sweptHip(K, { w, d, ey, ry, ridge = Math.max(0, w - d), inner = [w - 1.4, d - 1.4], curl = 0.5, bend = 0.5, tones, stuff = SKIN.CLAY, row = 0.42, wide = 0.4, thick = 0.06, trim = 0x4a2a20, cap = null, tip = BRASS_C, seed = 1, x = 0, z = 0, finial = 0 }) {
  const [a, b] = [w / 2, d / 2];
  const H = ry - ey;
  const rise = (v) => v * (1 - bend) + v * v * bend;
  const kick = (u, v) => Math.abs(u) ** 5 * (1 - v) ** 3;
  // One of the four faces: `s` its side, along x or along z; u from -1 to 1 along the eave, v from it to the ridge.
  const faces = [1, -1].flatMap((s) => [
    { len: a, top: ridge / 2, run: b, out: [0, 0, s], P: (u, v, o = 0) => { const k = kick(u, v); return [x + u * (a + (ridge / 2 - a) * v) * (1 + k * 0.05), ey + H * rise(v) + curl * k + o, z + s * b * (1 - v) * (1 + k * 0.05)]; } },
    { len: b, top: 0, run: a - ridge / 2, out: [s, 0, 0], P: (u, v, o = 0) => { const k = kick(u, v); return [x + s * (a + (ridge / 2 - a) * v) * (1 + k * 0.05), ey + H * rise(v) + curl * k + o, z + u * b * (1 - v) * (1 + k * 0.05)]; } },
  ]);
  const n = Math.max(3, Math.round(Math.hypot(b, H) / row));
  faces.forEach((f, q) => {
    K.of(stuff);
    for (let r = 0; r < n; r++) {
      const [v0, v1] = [r / n, Math.min(1, (r + 1.12) / n)];
      const half = f.len + (f.top - f.len) * v0;
      const m = Math.max(1, Math.round((half * 2) / wide));
      const off = (r % 2) * 0.5;
      for (let k = off ? -1 : 0; k < m; k++) {
        const u0 = clamp(((k + off) / m) * 2 - 1, -1, 1);
        const u1 = clamp(((k + off + 1) / m) * 2 - 1, -1, 1);
        if (u1 - u0 < 0.01) continue;
        const up = thick * (0.8 + hash3(r, k + 1, seed + q, 1202) * 0.5);
        const c = shade(tone(tones, r, k + 1, seed + q), 0.93 + hash3(k + 1, r, seed + q, 1203) * 0.14);
        const A = [f.P(u0, v0, up), f.P(u1, v0, up), f.P(u1, v1, 0.012), f.P(u0, v1, 0.012)];
        K.next();
        K.face(f.top === 0 && v1 === 1 && ridge === 0 ? A.slice(0, 3) : A, [f.out[0] * H, f.run, f.out[2] * H], c, { rims: [1, -1, 0, -1], tones: [1.06, 1.06, 0.8, 0.8] });
        K.face([A[0], A[1], f.P(u1, v0, -0.02), f.P(u0, v0, -0.02)], f.out, shade(c, 0.72));
      }
    }
    // The soffit, in to the head of the wall.
    K.of(SKIN.WOOD, f.out[0] ? [0, 0, 1] : [1, 0, 0]);
    const m = 6;
    for (let k = 0; k < m; k++) {
      const [u0, u1] = [(k / m) * 2 - 1, ((k + 1) / m) * 2 - 1];
      const In = (u) => (f.out[0] ? [x + f.out[0] * inner[0] / 2, ey - 0.1, z + u * inner[1] / 2] : [x + u * inner[0] / 2, ey - 0.1, z + f.out[2] * inner[1] / 2]);
      K.face([f.P(u0, 0, -0.03), f.P(u1, 0, -0.03), In(u1), In(u0)], [0, -1, 0], shade(trim, 1.25));
    }
    // The board along the eave.
    K.line(Array.from({ length: 9 }, (_, k) => f.P((k / 8) * 2 - 1, 0, -0.03)), 0.065, trim, { sides: 4, stuff: SKIN.WOOD, ends: false });
  });
  // The hips, capped with round tiles, each ending in a turned-up horn.
  const c = cap ?? shade(tone(tones, 1, 1, 1), 0.8);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const f = faces[sz > 0 ? 0 : 2];
    const pts = [0, 0.1, 0.25, 0.45, 0.7, 1].map((v) => f.P(sx, v, 0.07));
    const e = go(pts[0], unit([sx, 0.55, sz]), 0.34 + curl * 0.3);
    K.line([e, ...pts], (t) => (t < 0.01 ? 0.03 : 0.1), (t) => (t < 0.18 ? tip : c), { sides: 6, stuff, ends: true });
  }
  if (ridge > 0.2) {
    const h = ridge / 2 + 0.12;
    loft(K, [rect(h * 2, 0.34, ry - 0.06, 0, x, z), rect(h * 2 + 0.06, 0.3, ry + 0.14, 0, x, z), rect(h * 2 + 0.1, 0.16, ry + 0.26, 0, x, z)], c, { stuff });
    for (const s of [-1, 1]) {
      K.line([[x + s * (h - 0.1), ry + 0.1, z], [x + s * (h + 0.16), ry + 0.3, z], [x + s * (h + 0.2), ry + 0.62, z], [x + s * (h - 0.04), ry + 0.86, z]], (t) => 0.13 * (1 - t * 0.8), tip, { sides: 6, stuff: SKIN.BRASS });
    }
  }
  if (finial) spire(K, [x, ry, z], finial, tip);
  K.of();
}

/** A gilt spire of beads and rings standing on `o`, `h` high. */
export function spire(K, o, h, color = BRASS_C) {
  const r = h * 0.13;
  K.turn(o, 'y', [[r * 1.5, -0.06], [r * 1.5, h * 0.06, color], [r * 0.6, h * 0.12, color], [r * 1.15, h * 0.24, color], [r * 0.5, h * 0.36, color], [r * 0.8, h * 0.46, color], [r * 0.32, h * 0.56, color], [r * 0.5, h * 0.66, color], [0, h, color]], { sides: 8, stuff: SKIN.BRASS });
}

/** A dome of `m` staves on a drum of radius r at height y, `h` high; `line` its profile as [out, up] shares. */
export const ROUND = [[1, 0], [1.02, 0.12], [0.98, 0.3], [0.86, 0.52], [0.66, 0.74], [0.4, 0.9], [0.14, 0.99], [0, 1]];
export const ONION = [[0.94, 0], [1.06, 0.1], [1.1, 0.24], [1.0, 0.4], [0.76, 0.55], [0.46, 0.68], [0.22, 0.8], [0.08, 0.92], [0, 1]];
export function dome(K, c, r, y, h, { line = ROUND, tones, ribs = 8, rib = BRASS_C, sides = ribs * 3, stuff = SKIN.PLASTER, tip = 1.1, tipColor = BRASS_C, seed = 1 } = {}) {
  const at = ([o, u]) => [o * r, y + u * h];
  K.turn(c, 'y', line.map((p, i) => [...at(p), i ? (j) => shade(tone(tones, i, j, seed), 0.95 + ((i + j) % 2) * 0.05) : 0, stuff]), { sides, smooth: true });
  if (ribs && rib !== null) for (let k = 0; k < ribs; k++) {
    const a = (k / ribs) * TAU;
    K.line(line.slice(0, -1).map((p) => { const [o, u] = at(p); return [c[0] + Math.cos(a) * (o + 0.03), u + 0.02, c[2] + Math.sin(a) * (o + 0.03)]; }), 0.055, rib, { sides: 4, stuff: SKIN.BRASS, ends: false });
  }
  if (tip) spire(K, [c[0], y + h - 0.04, c[2]], tip, tipColor);
}

/** Thatch laid on a cone in `n` ragged courses, from radius r at y0 up to y1, bound at its point. */
export function thatchCone(K, c, r, y0, y1, { n = 5, tones = [0xc8a258, 0xb88e46, 0xd6b46c, 0xa87f3c], sides = 18, seed = 1, sag = 0.1, knot = 0x7a5a2c, drop = 0.34 } = {}) {
  const H = y1 - y0;
  K.of(SKIN.STRAW ?? SKIN.ROPE, UP);
  const R = (t) => r * (1 - t) * (1 + Math.sin(t * Math.PI) * sag) + 0.1 * t;
  for (let q = 0; q < n; q++) {
    const [t0, t1] = [q / n, Math.min(1, (q + 1.15) / n)];
    for (let k = 0; k < sides; k++) {
      const P = (i, t, out, dy) => {
        const a = ((i + (q % 2) * 0.5) / sides) * TAU;
        return [c[0] + Math.cos(a) * (R(t) + out), y0 + H * t + dy, c[2] + Math.sin(a) * (R(t) + out)];
      };
      const j = (i) => hash3(q, (i + sides) % sides, seed, 1204);
      const col = shade(tones[Math.floor(hash3(q, k, seed, 1205) * tones.length)], 0.92 + j(k) * 0.16);
      const A = [P(k, t0, 0.13, -drop * (q ? 0.4 : 1) * j(k)), P(k + 1, t0, 0.13, -drop * (q ? 0.4 : 1) * j(k + 1)), P(k + 1, t1, 0.02, 0), P(k, t1, 0.02, 0)];
      const mid = ((k + 0.5 + (q % 2) * 0.5) / sides) * TAU;
      const out = [Math.cos(mid) * H, r, Math.sin(mid) * H];
      K.next();
      K.face(A, out, col, { rims: [1, 0, 0, 0], tones: [1.1, 1.1, 0.76, 0.76] });
      K.face([A[0], A[1], P(k + 1, t0, -0.1, 0.02), P(k, t0, -0.1, 0.02)], [Math.cos(mid) * 0.4, -1, Math.sin(mid) * 0.4], shade(col, 0.55));
    }
  }
  K.of();
  K.turn(c, 'y', [[0.2, y1 - 0.34], [0.26, y1 - 0.2, knot, SKIN.ROPE], [0.17, y1, knot, SKIN.ROPE], [0.24, y1 + 0.3, tones[2], SKIN.ROPE], [0, y1 + 0.55, tones[0], SKIN.ROPE]], { sides: 8 });
}

/* ------------------------------------------------ walls ------------------------------------------------ */

/** A drum of daub or dressed stone from y0 to y1: radius r at its foot, r1 at its head, belled a little. */
export function drumWall(K, c, r, y0, y1, color, { r1 = r * 0.94, sides = 20, stuff = SKIN.PLASTER, foot = null, band = null, seed = 1 } = {}) {
  const H = y1 - y0;
  const R = (t) => r + (r1 - r) * t + Math.sin(t * Math.PI) * r * 0.02;
  const rows = [0, 0.18, 0.45, 0.75, 1];
  K.turn(c, 'y', rows.map((t, i) => [R(t), y0 + H * t, i ? (j) => shade(i === 1 && foot ? foot : color, 0.96 + hash3(i, j, seed, 1206) * 0.07) : 0, stuff]), { sides, smooth: true });
  // Painted teeth round it, a hand high.
  if (band) {
    const [col, at, h, n = sides * 2] = band;
    K.of(SKIN.BARE);
    for (let k = 0; k < n; k++) {
      const P = (i, y, d = 0.02) => { const a = (i / n) * TAU; const q = R((y - y0) / H) / Math.cos(Math.PI / sides) + d; return [c[0] + Math.cos(a) * q, y, c[2] + Math.sin(a) * q]; };
      const m = ((k + 0.5) / n) * TAU;
      K.next();
      K.face([P(k, at), P(k + 1, at), P(k + 0.5, at + h)], [Math.cos(m), 0, Math.sin(m)], Array.isArray(col) ? col[k % col.length] : col);
    }
    K.of();
  }
  return R;
}

/** Logs laid along a wall from y0 to y1, their ends crossing at the corners. */
export function logWall(K, wall, y0, y1, color, { r = 0.17, over = 0.32, seed = 1, stag = 0 } = {}) {
  const n = Math.max(1, Math.round((y1 - y0) / (r * 1.86)));
  const h = (y1 - y0) / n;
  for (let k = 0; k < n; k++) {
    const y = y0 + (k + 0.5) * h + stag * h * 0.5;
    if (y > y1 + 0.02) continue;
    const cut = wall.course(y - 0.02, y + 0.02);
    const spans = cut.length ? cut : [];
    for (const [l0, l1] of spans) {
      const a = l0 < 0.02 ? l0 - over : l0;
      const b = l1 > wall.len - 0.02 ? l1 + over : l1;
      if (b - a < 0.1) continue;
      K.next();
      const c = shade(color, 0.88 + hash3(k, Math.round(l0 * 3), seed, 1207) * 0.24);
      pole(K, wall.at(a, y, -r * 0.55), wall.at(b, y, -r * 0.55), r, c, { r1: r * 0.97, sides: 7 });
    }
  }
}

/** Canes stood side by side along a wall between two heights, tied with two bands of cord. */
export function caneWall(K, wall, y0, y1, tones, { r = 0.11, seed = 1, ties = [0.25, 0.78] } = {}) {
  const n = Math.round(wall.len / (r * 1.9));
  for (let k = 0; k < n; k++) {
    const l = ((k + 0.5) / n) * wall.len;
    const c = shade(tones[Math.floor(hash3(k, 1, seed, 1208) * tones.length)], 0.92 + hash3(k, 2, seed, 1208) * 0.16);
    for (const [l0, l1, a, b] of wall.course(y0, y1)) {
      if (l < l0 || l > l1) continue;
      K.next();
      const m = (a + b) / 2 + (hash3(k, 3, seed, 1208) - 0.5) * 0.5;
      const P = (y) => wall.at(l, y, 0);
      K.turn(P(a), UP, b - a > 0.8 ? [[r, 0], [r * 1.1, m - a, c, SKIN.WOOD], [r, b - a, shade(c, 1.1), SKIN.WOOD]] : [[r, 0], [r, b - a, c, SKIN.WOOD]], { sides: 4, grain: 'along', vary: false });
    }
  }
  for (const t of ties) for (const [l0, l1] of wall.course(y0 + (y1 - y0) * t - 0.01, y0 + (y1 - y0) * t + 0.01)) K.bar(wall.at(l0, y0 + (y1 - y0) * t, r), wall.at(l1, y0 + (y1 - y0) * t, r), 0.05, 0.1, ROPE_C, { up: UP, stuff: SKIN.ROPE });
}

/** A paper lantern of six ribs hung on a cord from p, `s` its size. */
export function paperLantern(K, G, p, s = 1, color = 0xff8a5a, trim = 0x3a2018) {
  const [x, y, z] = p;
  K.line([[x, y, z], [x, y - 0.16 * s, z]], 0.014, 0x2c2420, { sides: 3, ends: false });
  G.turn([x, y - 0.66 * s, z], 'y', [[0.1, 0.02], [0.19, 0.12, shade(color, 0.92)], [0.23, 0.24, color], [0.19, 0.38, mix(color, 0xffffff, 0.2)], [0.1, 0.48, color]].map(([r, h, c]) => [r * s, h * s, c]), { sides: 8, smooth: true, vary: false });
  for (const [h, r] of [[0, 0.12], [0.47, 0.12]]) K.turn([x, y - 0.66 * s, z], 'y', [[r * s * 0.6, h * s], [r * s, h * s + 0.012, trim], [r * s, h * s + 0.05 * s, trim], [r * s * 0.5, h * s + 0.065 * s, trim]], { sides: 8, stuff: SKIN.WOOD });
  K.line([[x, y - 0.66 * s, z], [x, y - 0.9 * s, z]], 0.02 * s, 0xc8302e, { sides: 4, stuff: SKIN.CLOTH });
}

/** An iron lantern on a bracket, out from a wall at [l, y]. */
export function wallLamp(K, G, wall, l, y, { out = 0.42, glass = 0xffcf7a } = {}) {
  const p = wall.at(l, y, out);
  K.line([wall.at(l, y + 0.1, 0), wall.at(l, y + 0.24, out * 0.5), p], 0.026, IRON_DARK, { sides: 4, stuff: SKIN.IRON });
  K.in([p[0], p[1] - 0.42, p[2]], 0, () => { lantern(K, G, { w: 0.2, h: 0.3, glass, sides: 4 }); });
}

/* ------------------------------------------------ houses ------------------------------------------------ */

/**
 * A house of one room or two storeys. Its look is in `o`:
 *  - `w`, `d`, `h`: the walls, `lift` how high its floor stands on its base (`base`: 'stone', 'stilts' or none);
 *  - `wall`: { kind: 'plaster' | 'boards' | 'logs' | 'stone' | 'cane', color };
 *  - `frame`: the tone of its posts, sills and braces; `brace` puts a cross in the bays;
 *  - `roof`: { kind: 'swept' | 'gable', along, over, rise, ...what sweptHip or gableRoof take };
 *  - `lights`: windows of the front as offsets from its middle, `side` how many in each end wall, `form` of the glass;
 *  - `porch`: how deep a veranda runs along the front, `stack` a chimney, `lamps` what hangs by the door,
 *  - `upper`: a second storey { in, h, roof } set back by `in`.
 */
export function house(o) {
  const { w, d, h, seed = 1, lift = 0.5, base = 'stone', wall, frame = 0x4a2f1c, stones = [0x8a8f96, 0x9aa0a6, 0x7c8288, 0xa6a39a], roof, lights = [], side = 1, glass = 0xffc866, win = [0.9, 1], shutters = null, flowers = false, sash = [1, 1], dw = 1.15, dh = 2.15, dx = 0, leaf = 0x6b4325, pair = false, porch = 0, rail = frame, stack = null, lamps = null, lampColor, brace = false, postW = 0.24, loft: up = [], upper = null, extra = null, paint = null } = o;
  const [K, G, W] = trio(seed * 41 + Math.round(w * 7));
  const [x, z] = [w / 2, d / 2];
  const top = lift + h;
  if (base === 'stone') {
    for (const t of Object.values(fourWalls(w + 0.3, d + 0.3))) laid(K, t, 0, lift, stones, { row: 0.26, long: 0.5, seed });
    K.box(-x - 0.18, lift - 0.02, -z - 0.18, x + 0.18, lift + 0.04, z + 0.18, shade(stones[1], 1.08), { stuff: SKIN.STONE });
  } else if (base === 'stilts') {
    const nx = Math.max(2, Math.round(w / 2.4));
    for (let i = 0; i <= nx; i++) for (const pz of [-z + 0.2, 0, z - 0.2, ...(porch ? [z + porch - 0.2] : [])]) {
      pole(K, [-x + 0.2 + (i * (w - 0.4)) / nx, -0.5, pz], [-x + 0.2 + (i * (w - 0.4)) / nx, lift - 0.1, pz], 0.15, shade(frame, 0.9 + hash3(i, pz, seed, 1209) * 0.25), { sides: 6, ends: '' });
    }
    K.box(-x - 0.1, lift - 0.2, -z - 0.1, x + 0.1, lift, z + 0.1, shade(frame, 1.15), { stuff: SKIN.WOOD });
  }
  const walls = fourWalls(w, d, 0);
  const f = walls.front;
  f.hole(x + dx - dw / 2, lift, x + dx + dw / 2, lift + dh);
  const wy = lift + Math.min(h - win[1] - 0.45, 1.05);
  for (const l of lights) f.hole(x + l - win[0] / 2, wy, x + l + win[0] / 2, wy + win[1]);
  for (const l of up) f.hole(x + l - 0.45, lift + 3.1, x + l + 0.45, lift + 4.2);
  const ends = Array.from({ length: side }, (_, k) => d * ((k + 1) / (side + 1)));
  for (const s of ['left', 'right']) for (const l of ends) walls[s].hole(l - win[0] / 2, wy, l + win[0] / 2, wy + win[1]);
  for (const t of Object.values(walls)) skin(K, t, lift, top, wall, seed);
  // The frame: sill, head, corner posts, studs beside the openings.
  if (wall.kind !== 'logs' && wall.kind !== 'stone') {
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) post(K, sx * x, sz * z, lift, top, postW, frame);
    for (const t of Object.values(walls)) {
      timber(K, t, [0, lift + 0.1], [t.len, lift + 0.1], 0.2, 0.06, frame);
      timber(K, t, [0, top - 0.1], [t.len, top - 0.1], 0.2, 0.06, frame);
      if (brace) {
        const n = Math.max(2, Math.round(t.len / 2.1));
        for (let k = 1; k < n; k++) {
          const l = (k / n) * t.len;
          if (t.holes.some((q) => l > q[0] - 0.2 && l < q[2] + 0.2)) continue;
          timber(K, t, [l, lift + 0.2], [l, top - 0.2], 0.15, 0.045, frame);
        }
        for (const s of [0, 1]) if (t !== f || !lights.length) timber(K, t, [s ? t.len - 0.15 : 0.15, lift + 0.25], [s ? t.len * 0.72 : t.len * 0.28, top - 0.2], 0.13, 0.04, shade(frame, 1.1));
      }
    }
  }
  if (paint) timber(K, f, [0.2, top - 0.42], [w - 0.2, top - 0.42], 0.3, 0.05, paint);
  door(K, f, x + dx - dw / 2, lift, dw, dh, { wood: leaf, frame: shade(frame, 0.9), trim: 0.17, pair, seed });
  for (const l of lights) windowSet(K, W, f, x + l - win[0] / 2, wy, win[0], win[1], { frame: shade(frame, 0.85), glass, shutters, flowers, seed: seed + l, cross: sash });
  for (const l of up) windowSet(K, W, f, x + l - 0.45, lift + 3.1, 0.9, 1.1, { frame: shade(frame, 0.85), glass, shutters, seed: seed + l, cross: sash });
  for (const s of ['left', 'right']) for (const l of ends) windowSet(K, W, walls[s], l - win[0] / 2, wy, win[0], win[1], { frame: shade(frame, 0.85), glass, shutters, seed: seed + l, cross: sash });
  // The veranda: a deck, posts and a rail, under the eaves, or under its own slope where the eaves are too short.
  const pt = roof.kind === 'swept' ? top - 0.1 : top - 0.72;
  if (porch) {
    if (roof.kind !== 'swept') {
      const [a, b] = [[z, top - 0.06], [z + porch + 0.35, pt + 0.06]];
      K.face([[-x - 0.2, b[1] - 0.05, b[0]], [x + 0.2, b[1] - 0.05, b[0]], [x + 0.2, a[1] - 0.05, a[0]], [-x - 0.2, a[1] - 0.05, a[0]]], [0, -1, 0], shade(frame, 0.8), { stuff: SKIN.WOOD });
      K.tiles([-x - 0.25, b[1], b[0]], [x + 0.25, b[1], b[0]], [x + 0.25, a[1], a[0]], [-x - 0.25, a[1], a[0]], roof.tones, { row: 0.4, wide: 0.42, thick: 0.05, seed: seed + 4, stuff: SKIN.WOOD, ...roof.tile });
    }
    K.boards([-x - 0.1, lift, z + porch], [w + 0.2, 0, 0], [0, 0, -porch], Math.round(porch / 0.3), 0.1, (k) => shade(rail, 1.15 + (k % 2) * 0.1));
    if (base === 'stone') for (const s of [-1, 1]) K.box(s < 0 ? -x - 0.1 : x - 0.5, 0, z, s < 0 ? -x + 0.5 : x + 0.1, lift - 0.1, z + porch, stones[0], { stuff: SKIN.STONE });
    const ps = [-x + 0.15, dx - dw / 2 - 0.45, dx + dw / 2 + 0.45, x - 0.15];
    for (const px of ps) {
      K.box(px - 0.1, lift, z + porch - 0.3, px + 0.1, pt, z + porch - 0.1, frame, { grain: 'y' });
      K.in([px, pt, z + porch - 0.2], 0, () => loft(K, [rect(0.2, 0.2, -0.3), rect(0.42, 0.26, -0.06), rect(0.42, 0.26, 0.02)], shade(frame, 1.15), { stuff: SKIN.WOOD }));
    }
    K.bar([-x, pt, z + porch - 0.2], [x, pt, z + porch - 0.2], 0.2, 0.2, frame, { up: UP, stuff: SKIN.WOOD });
    for (const [p, q] of [[ps[0], ps[1]], [ps[2], ps[3]]]) {
      if (q - p < 0.5) continue;
      for (const y of [0.42, 0.8]) K.bar([p, lift + y, z + porch - 0.2], [q, lift + y, z + porch - 0.2], 0.07, 0.09, rail, { up: UP, stuff: SKIN.WOOD });
      for (let k = 1, n = Math.round((q - p) / 0.34); k < n; k++) K.box(p + ((q - p) * k) / n - 0.025, lift + 0.42, z + porch - 0.225, p + ((q - p) * k) / n + 0.025, lift + 0.8, z + porch - 0.175, rail);
    }
  }
  // Steps up to the door.
  if (lift > 0.2) {
    const n = Math.max(1, Math.round(lift / 0.27));
    for (let k = 0; k < n; k++) K.box(dx - dw / 2 - 0.25, 0, z + porch + (n - 1 - k) * 0.32, dx + dw / 2 + 0.25, (lift * (k + 1)) / (n + 0.5), z + porch + (n - k) * 0.32, base === 'stilts' ? shade(frame, 1.3) : shade(stones[1], 1 + (k % 2) * 0.05), { stuff: base === 'stilts' ? SKIN.WOOD : SKIN.STONE });
  }
  const cover = (r, W0, D0, y, sd) => {
    const over = r.over ?? 0.7;
    if (r.kind === 'swept') return sweptHip(K, { ...r, w: W0 + over * 2, d: D0 + over * 2 + (r === roof ? porch * 2 * 0 : 0), ey: y - 0.1 + (r.up ?? 0), ry: y + r.rise, inner: [W0, D0], ridge: r.ridge ?? Math.max(0, W0 - D0 + 0.6), seed: sd });
    const along = r.along || 'x';
    const [len, half] = along === 'x' ? [W0, D0 / 2] : [D0, W0 / 2];
    const slope = r.rise / half;
    for (const s of along === 'x' ? ['left', 'right'] : ['front', 'back']) {
      const t = (along === 'x' ? fourWalls(W0, D0, 0) : fourWalls(W0, D0, 0))[s];
      skin(K, t, y, y + r.rise - 0.12, r.gable || wall, sd + 3, (yy, end) => (end ? half * 2 - (yy - y) / slope : (yy - y) / slope));
      if (wall.kind !== 'logs') timber(K, t, [half, y], [half, y + r.rise - 0.3], 0.16, 0.05, frame);
    }
    return gableRoof(K, { ew: half + over, ey: y - over * slope + 0.02, ry: y + r.rise + 0.06, len: len + (r.hang ?? 0.5) * 2, along, tiles: r.tones, tile: { row: 0.4, wide: 0.42, thick: 0.05, ragged: 0.05, stuff: SKIN.WOOD, seed: sd, ...r.tile }, wood: frame, ridge: r.ridgeTone, finial: !!r.finials, rafters: r.rafters ?? 1 });
  };
  if (upper) {
    const { inset = 0.8, h: uh = 1.9, roof: ur = roof, lights: ul = [0] } = upper;
    const [uw, ud] = [w - inset * 2, d - inset * 2];
    // The lower roof is a skirt round the storey above.
    sweptHip(K, { ...roof, w: w + (roof.over ?? 0.7) * 2, d: d + (roof.over ?? 0.7) * 2, ey: top - 0.1, ry: top + (upper.skirt ?? 1.25), ridge: uw, inner: [w, d], seed, finial: 0 });
    const ub = top + 0.35;
    const U = fourWalls(uw, ud, 0);
    for (const l of ul) U.front.hole(uw / 2 + l - 0.45, ub + 0.75, uw / 2 + l + 0.45, ub + 1.55);
    for (const t of Object.values(U)) {
      skin(K, t, ub, ub + uh, wall, seed + 9);
      for (const y of [ub + uh - 0.1, ub + 0.55]) timber(K, t, [0, y], [t.len, y], 0.18, 0.06, frame);
    }
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) post(K, (sx * uw) / 2, (sz * ud) / 2, ub, ub + uh, postW * 0.9, frame);
    for (const l of ul) windowSet(K, W, U.front, uw / 2 + l - 0.45, ub + 0.75, 0.9, 0.8, { frame: shade(frame, 0.85), glass, seed: seed + 5, cross: sash });
    cover(ur, uw, ud, ub + uh, seed + 2);
  } else cover(roof, w, d, top, seed);
  if (stack) chimney(K, stack[0], stack[1], stack[3] ?? 0.72, top * 0.5, stack[2], { color: stones, cap: 0x6d6862, pots: 1 });
  if (lamps) for (const s of [-1, 1]) {
    const lx = dx + s * (dw / 2 + 0.5);
    if (lamps === 'paper') paperLantern(K, G, [lx, (porch ? pt : lift + dh + 0.35), z + (porch ? porch - 0.2 : 0.42)], 0.9, lampColor);
    else if (s > 0) wallLamp(K, G, f, x + lx, lift + dh - 0.1, { glass: lampColor });
  }
  extra?.({ K, G, W, walls, x, z, top, lift });
  return built(K, G, W);
}

/** One wall's stuff between two heights; `shape` cuts it to a gable. */
export function skin(K, t, y0, y1, { kind, color, tones = null }, seed, shape = null) {
  if (kind === 'plaster') plaster(K, t, y0, y1, color, { shape });
  else if (kind === 'boards') clad(K, t, y0, y1, color, { row: 0.27, long: 2.4, seed, shape });
  else if (kind === 'shingle' || (shape && kind !== 'stone')) clad(K, t, y0, y1, color, { row: 0.3, long: 1.3, seed, shape });
  else if (kind === 'logs') logWall(K, t, y0, y1, color, { seed, stag: t.u[0] ? 0 : 1 });
  else if (kind === 'cane') caneWall(K, t, y0, y1, tones, { seed });
  else if (shape) plaster(K, t, y0, y1, tones[0], { shape, stuff: SKIN.STONE });
  else laid(K, t, y0, y1, tones, { row: 0.3, long: 0.56, seed });
}

export { BRASS_C, ROPE_C, SKIN, TAU, UP, Wall, chimney, clamp, door, flat, fourWalls, go, hash3, laid, lash, lerp3, loft, mix, ngon, plaster, pole, rect, rubble, shade, steps, timber, unit, windowSet };
