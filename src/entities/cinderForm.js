import { GLOW } from './piratePaint.js';
import { carveForm, clamp01, joinForms, path, toneAt, vnoise } from './giantForm.js';
import { lit } from './manForm.js';

/**
 * What the cinderkin of the Emberdeep are made of, for the carving kit (src/entities/giantForm.js): crust in broad plates with the
 * melt showing only in the cracks between them, basalt that has cooled into six-sided columns, black glass that breaks in shells,
 * bone baked brown, iron that has run and set, and fire. Each of them is carved over these by a form of its own
 * (src/entities/cinderThrallForm.js is the first). One unit is CIN_U metres; +z is the way they face.
 */
const { abs, cos, hypot, max, min, sin, PI } = Math;
export const CIN_U = 0.042;

/* ------------------------------------------------------------ colours, dark to light ------------------------------------------------------------ */

export const CRUST = [0x0d0908, 0x1a1311, 0x2a211d, 0x3d312b, 0x54463e, 0x726157];
/** Crust beside a crack, still baking. */
export const BAKED = [0x1c0805, 0x300d06, 0x4a1507, 0x6b220a];
export const COLUMN = [0x110e0d, 0x211c1a, 0x35302c, 0x4b4540, 0x655e58, 0x857d75];
export const IRON = [0x17110e, 0x2c211a, 0x483629, 0x67503d, 0x8b6f55, 0xb29474];
export const BAKEDBONE = [0x24160d, 0x452c1b, 0x6d492e, 0x967047, 0xbd9763, 0xdfc08c];
export const GLASS = [0x050405, 0x0c090d, 0x161218, 0x27202c, 0x413747, 0x776a7b, 0xc4b7c0];
export const SCORCHED = [0x120906, 0x24130b, 0x3b2112, 0x55331d, 0x72492b];
export const WHITE = 0xffeeb4 | GLOW;
export const HOT = 0xffc040 | GLOW;
export const FIRE = 0xff7c18 | GLOW;
export const RED = 0xd8400a | GLOW;
export const DEEP = 0x861a04 | GLOW;

/** Molten rock at the heat `h`, 0 (all but out) to 1. */
export const molten = (h) => (h > 0.84 ? WHITE : h > 0.62 ? HOT : h > 0.38 ? FIRE : h > 0.18 ? RED : DEEP);
/** The same, moving: broad veins in it, hotter and cooler. */
export const melt = (q, h) => molten(h + (vnoise(q.x * 0.42, q.y * 0.42, q.z * 0.42, 401) - 0.5) * 0.4);

/* ------------------------------------------------------------ rock ------------------------------------------------------------ */

/**
 * Crust over a body: `at` (plates in src/entities/giantForm.js) breaks it, `gap` is how wide the cracks run, `rise` how far a plate stands up from
 * them. `heat`: how hot it is in there; under 0.1 a crack is only dark. The carved form needs a shell of `rise`.
 */
export function crust(q, at, heat, { gap = 0.34, rise = 0.9, ramp = CRUST, more = 0 } = {}) {
  const { x, y, z, d } = q;
  if (d > rise) return 0;
  let { edge, id } = at(x, y, z);
  if (edge < gap + 0.3) {
    // Where the side of a plate lies along the skin it would open a wide sheet of fire: look a step in and a step out.
    const { nx, ny, nz } = q;
    for (const s of [-1.2, 1.2]) {
      const c = at(x + nx * s, y + ny * s, z + nz * s);
      if (c.edge > edge) ({ edge, id } = c);
    }
  }
  if (edge < gap) return d > 0 ? 0 : heat < 0.1 ? ramp[0] : melt(q, heat);
  const lift = (0.4 + id * 0.6) * rise * min(1, 0.4 + (edge - gap) * 0.9);
  if (d > lift) return 0;
  const l = 0.4 + (id - 0.5) * 0.3 + q.ny * 0.27 + q.nz * 0.08 + more;
  if (edge < gap + 0.26 && heat >= 0.1) return toneAt(BAKED, 0.3 + heat * 0.55 + q.ny * 0.15);
  // Worn pale where its upper edge catches the light.
  return toneAt(ramp, edge < gap + 1 && q.ny > 0.2 ? l + 0.18 : l);
}

const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a) => { const l = hypot(...a) || 1; return a.map((v) => v / l); };
/**
 * A column of basalt from `a` along `v`, `L` long and `r` to its corners: `n` flat sides, its end broken off at a slant (`cut`).
 * `side(x, y, z)`: which way the side a point is on faces, and how near it is to a corner; `along`: how far up it, 0 to 1.
 */
export function prism(tag, a, v, L, r, { turn = 0, cut = [0, 0], n = 6 } = {}) {
  const w = unit(v);
  const u = unit(cross(w, abs(w[1]) > 0.94 ? [0, 0, 1] : [0, 1, 0]));
  const t = cross(w, u);
  const flat = r * cos(PI / n);
  const ways = Array.from({ length: n }, (_, i) => { const k = turn + (i / n) * 2 * PI; return [cos(k), sin(k)]; });
  const out = ways.map(([c, s]) => u.map((o, i) => o * c + t[i] * s));
  const at = (x, y, z) => {
    const p = [x - a[0], y - a[1], z - a[2]];
    const [h, b, c] = [w, u, t].map((o) => p[0] * o[0] + p[1] * o[1] + p[2] * o[2]);
    let [m, m2, k] = [-9, -9, 0];
    for (let i = 0; i < n; i++) {
      const d = b * ways[i][0] + c * ways[i][1] - flat;
      if (d > m) { m2 = m; m = d; k = i; } else if (d > m2) m2 = d;
    }
    return { h, m, near: m - m2, k, top: h - L - cut[0] * b - cut[1] * c };
  };
  return {
    tag, hard: true, r, L,
    d: (x, y, z) => { const { h, m, top } = at(x, y, z); return max(m, top, -h); },
    along: (x, y, z) => clamp01(at(x, y, z).h / L),
    side: (x, y, z) => { const { h, m, near, k, top } = at(x, y, z); return top > m ? { way: w, near: 9, top: true, h } : { way: out[k], near, top: false, h }; },
  };
}
/** The colour of a column: each side one flat tone by the light on it, pale along the corners, cracked across, and baking at its `foot`. */
export function columnC(q, { ramp = COLUMN, foot = 0.2, more = 0, step = 4.6 } = {}) {
  if (q.d > 0) return 0;
  const { x, y, z, shape: s } = q;
  const { way, near, top, h } = s.side(x, y, z);
  const l = 0.34 + way[1] * 0.3 + way[2] * 0.12 + way[0] * 0.14 + more;
  if (top) return toneAt(ramp, l + 0.16);
  if (h / s.L < foot) return h / s.L < foot * 0.5 ? DEEP : BAKED[h / s.L < foot * 0.75 ? 3 : 1];
  const joint = ((h + s.L * 3.7) % step + step) % step;
  return joint < 0.42 ? ramp[1] : toneAt(ramp, near < 0.22 ? l + 0.12 : l);
}

/** Black glass, as it comes off the core: shells bitten out of it one after another, rings in each, a pale ridge where two meet. `at`: which shell a point is in (plates). */
export function glassC(q, at, more = 0) {
  const { x, y, z } = q;
  const { edge, id } = at(x, y, z);
  const ring = sin((edge * 2.3 + id * 5) * 1.7);
  const l = 0.2 + (id - 0.5) * 0.34 + max(0, q.ny) * 0.16 + abs(q.nx) * 0.06 + (ring > 0.72 ? 0.13 : 0) + more;
  return toneAt(GLASS, edge < 0.26 ? l + 0.22 : l);
}

/** Bone that has been in the fire: brown, black in the folds. */
export const boneC = (q, more = 0) => toneAt(BAKEDBONE, lit(q, more, { base: 0.5, top: 0.26, front: 0.1, fold: 0.6, mottle: 0.2, size: 1.7 }));
/** Iron that has been red hot and is rust now. */
export const ironC = (q, more = 0) => toneAt(IRON, lit(q, more, { base: 0.44, top: 0.36, front: 0.1, fold: 0.4, mottle: 0.24, size: 1.1 }));

/* ------------------------------------------------------------ fire ------------------------------------------------------------ */

/** A tongue of fire standing at (x, y, z): `h` tall, `r` thick at the foot, leaning (`lx`, `lz`) by its tip; `s`: which one it is. */
export function flame(x, y, z, h, r, lx = 0, lz = 0, s = 0) {
  const bend = (i) => sin(s * 2.4 + i * 2.1) * r * 0.42;
  return path('flame', [0, 0.28, 0.56, 0.8, 1].map((t, i) => [x + lx * t ** 1.5 + (i ? bend(i) : 0), y + h * t, z + lz * t ** 1.5 + (i ? bend(i + 1.7) : 0)]), r, 0.24, { hard: true, pow: 1.4 });
}
/** Its colour: white at the foot, red at the tip, in long licks. */
export function flameC(q, shift = 0) {
  if (q.d > 0) return 0;
  const t = q.shape.along(q.x, q.y, q.z) + (vnoise(q.x * 0.5, q.y * 0.2, q.z * 0.5, 312) - 0.5) * 0.5 + shift;
  return t < 0.16 ? WHITE : t < 0.42 ? HOT : t < 0.72 ? FIRE : RED;
}

/* ------------------------------------------------------------ putting it together ------------------------------------------------------------ */

/** `once`: the pieces there is one of; `both`: those made for either side, `P[k](side)`. */
export function joinCinder(P, once, both = ['arm', 'fore', 'thigh', 'shin', 'foot', 'hand']) {
  const list = once.map((k) => [k, () => carveForm(P[k]())]);
  for (const k of both) for (const s of [1, -1]) list.push([`${k}${s > 0 ? 'R' : 'L'}`, () => carveForm(P[k](s))]);
  return joinForms([], CIN_U, list);
}
