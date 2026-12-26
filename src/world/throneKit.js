import { SKIN, pieces } from './joinery.js';
import { go, unit } from './cutKit.js';
import { hash3, shade } from '../engine/voxel.js';
import { Wall } from './houseKit.js';
import { archRing, offset, pointed, pointedPath, wallRound } from './dwarfKit.js';
import { TAU, gateFace, trio, vault } from './castleParts.js';
import { ashlar, paving } from './falenstineKit.js';

/**
 * What the walls of both throne halls are raised with (throneProps.js): mouldings drawn along a line, courses of stone
 * laid round openings, the openings themselves, and the great doorway. A wall's face is the plane z = 0 and looks to +z.
 */

const O = [0, 0, 0];
const UP = [0, 1, 0];
const Z = [0, 0, 1];

/**
 * A moulding: the section `prof`, a list of [a, d, color, stuff] with a along `v` and d along `n` from `o`, drawn out the whole
 * length of `u`. Each colour is that of the face from the point before; one without is left open.
 */
export function drawn(K, o, u, v, n, prof, stuff = SKIN.STONE) {
  const at = (p, t) => go(go(go(o, v, p[0]), n, p[1]), u, t);
  K.next();
  for (let k = 1; k < prof.length; k++) {
    const [a, b] = [prof[k - 1], prof[k]];
    if (b[2] == null) continue;
    K.of(b[3] ?? stuff, u).face([at(a, 0), at(a, 1), at(b, 1), at(b, 0)], go(go(O, v, a[1] - b[1]), n, b[0] - a[0]), b[2], { rims: [1, 0, 1, 0] });
  }
  return K.of();
}
/** The same level along a wall from x0 to x1, its section [y, z, …]. */
export const course = (K, x0, x1, prof, stuff) => drawn(K, [x0, 0, 0], [x1 - x0, 0, 0], [0, 1, 0], Z, prof, stuff);

/** Half the width of an opening between heights a and b, at its widest there; -1 where it is not. */
const wideAt = (path, a, b) => {
  const half = path.slice(0, (path.length + 1) >> 1);
  if (b <= half[0][1] + 0.02 || a >= half[half.length - 1][1]) return -1;
  for (let k = 1; k < half.length; k++) if (half[k][1] >= a) {
    const [p, q] = [half[k - 1], half[k]];
    return p[0] + (q[0] - p[0]) * Math.max(0, (a - p[1]) / (q[1] - p[1] || 1));
  }
  return -1;
};
/** Courses of dressed stone from x0 to x1 and y0 to y1, stopped at each of `ways`: [middle, outline, how far its own stones reach]. */
export function laid(K, x0, x1, y0, y1, tones, { row = 0.68, long = 1.3, out = 0.035, seed = 1, ways = [], z = 0, mortar = null } = {}) {
  const n = Math.max(1, Math.round((y1 - y0) / row));
  const h = (y1 - y0) / n;
  const lay = (a, b, s) => {
    let free = [[x0, x1]];
    for (const [cx, path, reach] of ways) {
      const w = wideAt(path, a, b);
      if (w >= 0) free = free.flatMap(([l, m]) => (cx + w + reach <= l || cx - w - reach >= m ? [[l, m]] : [[l, cx - w - reach], [cx + w + reach, m]]));
    }
    free.forEach(([l, m], k) => m - l > 0.08 && K.stones([l, a, z], [m - l, 0, 0], [0, b - a, 0], tones, { row: b - a, long, out, seed: s + k * 7, mortar }));
  };
  for (let r = 0; r < n; r++) {
    const [a, b] = [y0 + r * h, y0 + (r + 1) * h];
    // Beside the head of an arch the courses are laid thinner, to follow it.
    const thin = ways.some(([, path]) => wideAt(path, a, b) - Math.max(0, wideAt(path, b - 0.01, b)) > 0.24) ? 2 : 1;
    for (let k = 0; k < thin; k++) lay(a + (h * k) / thin, a + (h * (k + 1)) / thin, seed + r * 31 + k * 3);
  }
}
/** The bed those stones lie on, in one skin; with an opening in it when there is a `path`. */
export const bed = (K, x0, x1, y0, y1, color, path = null, cx = 0) => (path ? wallRound(K, path, x0, x1, y0, y1, 0, color, { cx }) : K.of(SKIN.STONE).face([[x0, y0, 0], [x1, y0, 0], [x1, y1, 0], [x0, y1, 0]], Z, color));

/** The jambs, the head and the sill of an opening, from its face back to z = -deep, drawn in by `splay`. */
export function reveal(K, path, deep, color, { splay = 0.1, sill = null, cx = 0, stuff = SKIN.STONE, z = 0 } = {}) {
  const inner = offset(path, -splay);
  K.next();
  K.of(stuff, Z);
  const mid = path[path.length >> 1][1] * 0.6 + path[0][1] * 0.4;
  for (let k = 0; k < path.length - 1; k++) {
    const [a, b, c, d] = [path[k], path[k + 1], inner[k + 1], inner[k]];
    K.face([[cx + a[0], a[1], z], [cx + b[0], b[1], z], [cx + c[0], c[1], -deep], [cx + d[0], d[1], -deep]], [-(a[0] + b[0]) / 2, a[1] > mid && b[1] > mid ? mid - (a[1] + b[1]) / 2 : 0, 0.2], color, { tones: [1, 1, 0.72, 0.72], rims: [1, 0, 0, 0] });
  }
  if (sill != null) {
    const [a, b] = [path[0], inner[0]];
    K.face([[cx - a[0], a[1], z], [cx + a[0], a[1], z], [cx + b[0], a[1] + deep * 0.3, -deep], [cx - b[0], a[1] + deep * 0.3, -deep]], [0, 1, 0.3], sill, { rims: [1, 0, 0, 0] });
  }
  K.of();
  return inner;
}

/** An outline as a convex shape against the clock, for glass. */
export const shapeOf = (path, cx = 0) => path.map(([x, y]) => [cx + x, y]);

/** Points of a round about (x, y): `n` of them, r out, from `spin` turns on. */
export const ringOf = (n, r, x = 0, y = 0, spin = 0) => Array.from({ length: n }, (_, k) => [x + Math.cos((k / n + spin) * TAU) * r, y + Math.sin((k / n + spin) * TAU) * r]);

/**
 * The doorway a ward hangs in, about its own middle: `span` m clear between its piers under a pointed arch, `orders` of
 * stone round it on both faces, a vault between them. `S`: the stone it is laid of; `more` dresses it.
 */
export function gateway({ span, h, seed, tones, mortar, orders, floor, more }) {
  const [K, G] = trio(seed);
  const way = [span / 2, h - 3.6, 3.2];
  const [half, d, top] = [span / 2 + 1.8, 1.2, h + 1.2];
  for (const [yaw, z] of [[0, d], [Math.PI, -d]]) K.in([0, 0, z], yaw, () => G.in([0, 0, z], yaw, () => {
    gateFace(K, half, top, way, tones, mortar, orders, { seed: seed + z });
    more.face(K, G, way, half, top, z > 0);
  }));
  vault(K, way, -d, d, tones, { bays: 3 });
  for (const s of [-1, 1]) {
    const w = new Wall([s * half, 0, s * d], [0, 0, -s], d * 2);
    ashlar(K, w, 0, top, { row: 0.7, long: 1.2, tones, mortar, seed: seed + s + 4 });
  }
  paving(K, -half, -d, half, d, top, { tones: floor, size: 1.2 });
  more.crown(K, G, way, half, top, d);
  return { parts: pieces(K, G), clear: h };
}

export { TAU, archRing, offset, pointed, pointedPath, trio, unit };

/** A fluted shaft from y0 to y1, `r` thick and a little thinner at its head: `n` hollows between sharp edges. */
export function fluted(K, r, y0, y1, n, color, stuff) {
  const rows = [0, 0.34, 0.68, 1].map((t) => [y0 + (y1 - y0) * t, r * (1 - 0.1 * t ** 1.7)]);
  K.next();
  K.of(stuff, UP);
  for (let k = 0; k < 3; k++) for (let j = 0; j < n * 3; j++) {
    const e = (i) => (i % 3 === 0 ? 0.93 : 1);
    const P = (i, [y, q]) => [Math.cos(((i + 0.5) / (n * 3)) * TAU) * q * e(i), y, Math.sin(((i + 0.5) / (n * 3)) * TAU) * q * e(i)];
    const t = [e(j), e(j + 1)].map((v) => (v < 1 ? 0.78 : 1.03));
    const a = ((j + 1) / (n * 3)) * TAU;
    const lean = e(j + 1) - e(j);
    K.face([P(j, rows[k]), P(j + 1, rows[k]), P(j + 1, rows[k + 1]), P(j, rows[k + 1])], [Math.cos(a) + Math.sin(a) * lean * 6, 0, Math.sin(a) - Math.cos(a) * lean * 6], shade(color, 1 + (hash3(k, 1, 7, 3) - 0.5) * 0.06), { tones: [t[0], t[1], t[1], t[0]], rims: [k ? -0.6 : 0, lean < 0 ? 0 : 1, 0, lean > 0 ? 0 : 1] });
  }
  K.of();
}

/**
 * A flight of `steps` broad steps, `w` by `d`, each `rise` high and a metre in from the one under it, a runner of cloth `run`
 * to either side up the middle of them. `edge` is the nosing's colour and stuff and the stuff of the paving; `foot(x, y, z)`
 * may put something along the foot of each.
 */
export function dais(K, w, d, tones, edge, cloth, cord, seed, { foot = null, steps = 4, rise = 0.6, run = 1.55, back = 2.6 } = {}) {
  const face = rise - 0.14;
  for (let k = 0; k < steps; k++) {
    const [x, y0, y1, z] = [w / 2 - k, k * rise, (k + 1) * rise, d - k];
    const o = { row: face, long: 1.5, out: 0.02, mortar: shade(tones[3], 0.5), seed: seed + k };
    K.stones([-x, y0, z], [x * 2, 0, 0], [0, face, 0], tones, o);
    for (const s of [-1, 1]) K.stones(s > 0 ? [x, y0, z] : [-x, y0, 0], [0, 0, -s * z], [0, face, 0], tones, o);
    // The nosing of the tread, then its paving.
    const nose = [[-0.14, 0], [-0.12, 0.07, edge.c, edge.stuff], [-0.02, 0.07, edge.c, edge.stuff], [0, 0.04, shade(edge.c, 1.1), edge.stuff], [0, -0.16, shade(edge.c, 1.08), edge.stuff]];
    drawn(K, [-x, y1, z], [x * 2, 0, 0], UP, Z, nose);
    for (const s of [-1, 1]) drawn(K, s > 0 ? [x, y1, z] : [-x, y1, 0], [0, 0, -s * z], UP, [s, 0, 0], nose);
    const deep = k < steps - 1 ? 1 : z;
    const slabs = (x0, x1, z0, z1, size, q) => {
      const [nx, nz] = [Math.max(1, Math.round((x1 - x0) / size)), Math.max(1, Math.round((z1 - z0) / size))];
      for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
        const P = (a, b) => [x0 + ((x1 - x0) * a) / nx, y1 - 0.001, z0 + ((z1 - z0) * b) / nz];
        K.next();
        K.of(edge.floor).face([P(i, j), P(i, j + 1), P(i + 1, j + 1), P(i + 1, j)], UP, tones[(i + j + q) % 2 ? 1 : 3], { rims: [-1, -1, -1, -1] });
      }
    };
    slabs(-x + 0.16, x - 0.16, z - deep, z - 0.16, 1.2, k);
    if (k < steps - 1) for (const s of [-1, 1]) slabs(s > 0 ? x - 1 : -x + 0.16, s > 0 ? x - 0.16 : -x + 1, 0, z - deep, 1.2, k + 1);
    K.of();
    foot?.(x, y0, z);
  }
  // The runner lies over every nosing.
  const line = [];
  for (let k = 0; k < steps; k++) line.push([k * rise + 0.005, d - k + 0.035], [(k + 1) * rise - 0.13, d - k + 0.035], [(k + 1) * rise - 0.02, d - k + 0.085], [(k + 1) * rise + 0.014, d - k + 0.03]);
  line.push([steps * rise + 0.014, d - steps + 1 - back]);
  const P = (x, [y, z]) => [x, y, z];
  for (let k = 0; k < line.length - 1; k++) {
    const [a, b] = [line[k], line[k + 1]];
    const n = [0, a[1] - b[1], b[0] - a[0]];
    K.next();
    for (const [x0, x1, c] of [[-run, run, cloth[k % 2]], [-run - 0.25, -run, cord], [run, run + 0.25, cord]]) K.of(SKIN.CLOTH, [1, 0, 0]).face([P(x0, a), P(x1, a), P(x1, b), P(x0, b)], n, c, { rims: [0, 1, 0, 1] });
  }
  K.of();
}
