import * as THREE from 'three';
import { hangForm } from '../formRig.js';
import { clamp01, ell, loft, path, toneAt, vnoise } from '../giantForm.js';
import { lit } from '../manForm.js';
import { scatter } from '../grand/looks.js';
import { bodyOf } from './carve.js';
import { GIDRA_LOOKS } from './looks.js';
import { plain } from './paint.js';

/**
 * What only the Jade Court has (src/entities/gidra/jade.js): curls cut as a temple carver cuts them, plates laced in rows, paper with writing on it, beads on a string,
 * and a few ways to turn a shape about once it is made. All of it is for the carving of src/entities/gidra/carve.js.
 */
const { abs, atan2, cos, floor, hypot, PI, sin } = Math;
const TAU = PI * 2;
const norm = (v) => { const l = hypot(...v) || 1; return v.map((a) => a / l); };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const wrap = (v) => v - floor(v);

/* ------------------------------------------------------------ shapes turned about ------------------------------------------------------------ */

const through = (s, f) => ({ ...s, d: (x, y, z) => s.d(...f(x, y, z)), ...(s.along && { along: (x, y, z) => s.along(...f(x, y, z)) }), ...(s.coil && { coil: (x, y, z) => s.coil(...f(x, y, z)) }) });
/** The shape on the other side of it. */
export const flip = (s) => through(s, (x, y, z) => [-x, y, z]);
/** The shape turned by `a` radians about the line through `p` that runs along `axis` ('x', 'y' or 'z'), the way a joint would turn it. */
export function turned(s, p, axis, a) {
  const [c, n] = [cos(a), -sin(a)];
  const [i, j] = { x: [1, 2], y: [2, 0], z: [0, 1] }[axis];
  return through(s, (...v) => { const [u, w] = [v[i] - p[i], v[j] - p[j]]; v[i] = p[i] + u * c - w * n; v[j] = p[j] + u * n + w * c; return v; });
}

/* ------------------------------------------------------------ curls ------------------------------------------------------------ */

/** How far round a spiral of `turns` a place is, 0 to 1 and over again, seen from along `n`; and how far out. */
function spiral(c, n, r, turns, hand = 1) {
  const w = norm(n);
  const u = norm(cross(abs(w[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0], w));
  const v = cross(w, u);
  const out = [0, 0];
  return (x, y, z) => {
    const [a, b, e] = [x - c[0], y - c[1], z - c[2]];
    const [p, q] = [a * u[0] + b * u[1] + e * u[2], (a * v[0] + b * v[1] + e * v[2]) * hand];
    out[1] = hypot(p, q) / r;
    out[0] = wrap(out[1] * turns - atan2(q, p) / TAU);
    return out;
  };
}
/** A lock of a carved mane: a knob wound up like a snail, its eye looking along `n`. */
export function curl(tag, c, r, n, { turns = 1.7, hand = 1, deep = 0.16 } = {}) {
  const ball = ell(tag, c, r, { hard: true });
  const big = typeof r === 'number' ? r : Math.max(...r);
  const coil = spiral(c, n, big, turns, hand);
  return { ...ball, hard: true, coil, d: (x, y, z) => { const d = ball.d(x, y, z); return d > 1.5 ? d : d + (coil(x, y, z)[0] < 0.3 ? deep * big : 0); } };
}
/** How one is painted: its groove in `inlay` (or dark), what stands up between in `ramp`. */
export const curled = (ramp, { inlay = null, more = 0 } = {}) => (q) => {
  if (!q.shape.coil) return plain(ramp, more, { mottle: 0.2 })(q);
  const [k] = q.shape.coil(q.x, q.y, q.z);
  if (k < 0.34) return inlay ? toneAt(inlay, lit(q, 0.02, { mottle: 0.04 })) : toneAt(ramp, lit(q, more - 0.34, { mottle: 0.04 }));
  return toneAt(ramp, lit(q, more + 0.05, { base: 0.48, top: 0.3, mottle: 0 }));
};
/** A spiral drawn on a flank or a shoulder: true where its line is. */
export const scroll = (c, n, r, turns = 2, wide = 0.24) => { const at = spiral(c, n, r, turns); return (q) => { const [k, out] = at(q.x, q.y, q.z); return out < 1 && k < wide && q.nx * n[0] + q.ny * n[1] + q.nz * n[2] > 0.1; }; };

/** A cloud as it is carved on a temple step: knobs in a row, smaller to its ends. */
export const puffs = (tag, list, o = {}) => list.map(([x, y, z, r]) => ell(tag, [x, y, z], r, o));
/** Beads on a string through `pts`, every one `r` big. `big` of them, by their place, are bigger. */
export function beads(tag, pts, r, { gap = 2.05, big = [], alt = tag } = {}) {
  const legs = pts.slice(1).map((p, i) => hypot(...p.map((v, j) => v - pts[i][j])));
  const all = legs.reduce((a, b) => a + b, 0);
  const n = Math.max(2, Math.round(all / (r * gap)));
  return Array.from({ length: n + 1 }, (_, i) => {
    let d = (i / n) * all;
    let j = 0;
    while (j < legs.length - 1 && d > legs[j]) d -= legs[j++];
    return ell(big.includes(i) ? alt : tag, pts[j].map((v, k) => v + ((pts[j + 1][k] - v) * d) / legs[j]), big.includes(i) ? r * 1.5 : r, { hard: true });
  });
}
/** A sleeve, a skirt or a hood: a loft hollowed to `wall` thick, and open where `open(x, y, z)` is above zero. */
export function hollow(tag, axis, rows, wall, open) {
  const s = loft(tag, axis, rows);
  return { ...s, hard: true, d: (x, y, z) => { const d = s.d(x, y, z); return Math.max(d, -(d + wall), open(x, y, z)); } };
}
/** A hanging sheet: `w(k)` half as wide as it is `k` of the way down, `z(k, x)` how far out it hangs there, `len` long from `y0`; its hem is cut by `hem(x)`, 0 to 1. */
export const hanging = (tag, y0, len, w, z, { thick = 0.45, hem = () => 0, x0 = 0 } = {}) => ({
  tag, hard: true, along: (x, y) => (y0 - y) / len,
  d: (x, y, zz) => { const k = clamp01((y0 - y) / len); return Math.max((abs(zz - z(k, x - x0)) - thick) * 0.8, abs(x - x0) - w(k), y - y0, y0 - len * (1 - hem(x - x0)) - y); },
});

/* ------------------------------------------------------------ painters ------------------------------------------------------------ */

/** Small plates laced in rows: each lit along its top, its foot in shadow, and the cord (`lace`) between them. `u` runs round it, `v` up it; `tall` and `wide` in units. */
export const laced = (ramp, lace, { u = (q) => atan2(q.x, q.z) * 5, v = (q) => q.y, tall = 1.9, wide = 1.5, more = 0 } = {}) => (q) => {
  const r = v(q) / tall;
  const k = wrap(r);
  const c = wrap(u(q) / wide + (floor(r) & 1) * 0.5);
  if (k > 0.8) return toneAt(lace, lit(q, c > 0.5 ? 0.1 : -0.1, { mottle: 0 }));
  return toneAt(ramp, lit(q, more + (c < 0.2 ? -0.24 : 0.06) + (k - 0.4) * 0.34, { mottle: 0.05 }));
};
/** Paper, with a column of writing down it: `u` across and `v` down, in units; `half` how far across the writing goes. */
export const written = (paper, ink, { u = (q) => q.x, v = (q) => q.y, half = 1, size = 2.2, more = 0 } = {}) => (q) => {
  const [a, b] = [u(q), v(q) / size];
  const n = floor(b);
  const [x, y] = [a / half, (b - n) * 1.25];
  // Each sign is a few strokes out of six, which ones by its place in the column.
  if (abs(x) < 1 && y < 1) {
    const has = (i) => vnoise(n * 1.7 + 0.5, i * 1.3 + 0.5, 0.5, 97) > 0.42;
    if ((abs(y - 0.5) < 0.12 && has(1)) || (abs(x) < 0.2 && has(2)) || (abs(y - 0.88) < 0.12 && has(3)) || (abs(y - 0.12) < 0.12 && !has(1)) || (x < -0.66 && has(4)) || (x > 0.66 && !has(4))) return ink;
  }
  return toneAt(paper, lit(q, more, { mottle: 0.05 }));
};
/** Stone that was jade all through once: where the weather has been at it (`where(q)`, 0 to 1 and more), it has gone grey. */
export const weathered = (clean, grey, where, size = 4) => (q) => (vnoise(q.x / size, q.y / size, q.z / size, 53) < where(q) ? grey(q) : clean(q));

/* ------------------------------------------------------------ places in the hall ------------------------------------------------------------ */

/** The spot `out` metres along `yaw` from (x, z), and `side` to its left. */
export const spot = (x, z, yaw, out, side = 0) => [x + sin(yaw) * out + cos(yaw) * side, z + cos(yaw) * out - sin(yaw) * side];
/** Where (x, y, z), in units from the joint `id`, is in the hall just now. */
export function placeOf(m, spec, id, at = [0, 0, 0]) {
  const o = m.model.parts[id];
  o.updateWorldMatrix(true, false);
  return o.localToWorld(new THREE.Vector3(...at).multiplyScalar(spec.U));
}
/** A thing to put on the stage (src/entities/grand/stage.js), carved about the origin: `size` metres a unit. */
export const prop = (size, K, bounds, shapes, paint) => () => {
  const form = bodyOf({ U: size, K, joints: { it: [null, [0, 0, 0]] }, pieces: { it: shapes() }, paint, bounds });
  const g = new THREE.Group();
  hangForm(form, size).joint(g, [0, 0, 0], 'it');
  return g;
};

const [RIVER, MIST, JADE] = [GIDRA_LOOKS.river, GIDRA_LOOKS.cloud, GIDRA_LOOKS.jade];
/** Water where it comes down. */
export const splash = (g, x, y, z, r, k = 1) => {
  g.vfx.ring(x, y + 0.14, z, { color: RIVER.hi, r0: r * 0.2, r1: r, life: 0.4, thick: 0.3 });
  for (let n = 0; n < 6; n++) { const [px, pz] = spot(x, z, (n / 6) * TAU + r, r * 0.55); scatter(g, px, y + 0.4, pz, [RIVER.hi, RIVER.hue, JADE.hue], 5, 4 * k, 0.17, 1, 11, 6 * k); }
  g.vfx.plume(x, y + 0.5, z, { color: [RIVER.hi, MIST.hue], count: 6, spread: r * 0.4, out: 1.5, up: 2.6 * k, size: 1.2, life: 0.9, grow: 2, alpha: 0.4 });
};
export const fork = (g, a, b, w = 0.3) => g.vfx.bolt?.(a, b, { color: JADE.hue, width: w, jag: 0.9, life: 0.26 });

/* ------------------------------------------------------------ water, as it is carved ------------------------------------------------------------ */

export const WATER = [0x061826, 0x0c3048, 0x14506e, 0x287694, 0x5ca6bc, 0xb4dce4];
export const MILK = [0x5c5a5e, 0x88847e, 0xb0a89c, 0xcec6b6, 0xe2dccc, 0xf4f0e4];
/** Waves (the rolled part of them curls), and the foam there is on them. */
export const SEA = (() => {
  const roll = curled(WATER, { inlay: MILK, more: 0.02 });
  return { wave: (q) => (q.shape.coil ? roll(q) : toneAt(WATER, lit(q, 0.04 + 0.16 * sin(q.z * 0.9 + q.y * 1.6)))), foam: plain(MILK, 0.12, { mottle: 0.05 }) };
})();
/** One wave by itself, four metres across and three high, about to go over towards +z, and with fingers on it. */
export const BREAKER = (() => {
  const roll = path('wave', [[0, 3, -16], [0, 9, -10], [0, 18, -5], [0, 25, 1], [0, 27, 8], [0, 23, 12.6]], 5.4, 2.2, { hard: true });
  /** How high it is there, by what it is in the middle. */
  const tall = (x) => 1 - 0.34 * (x / 22) ** 2 + 0.05 * sin(x * 0.7);
  const claw = (x, i) => { const t = tall(x); const k = 0.8 + 0.3 * ((i * 7) % 3) / 2; return [path('foam', [[x, 26.4 * t, 7], [x + 0.6, 25 * t, 12.6], [x, 20.4 * t, 15.4 + k], [x - 0.5, 16.6 * t, 13.6 + k]], 2.2, 0.5, { hard: true }), ell('foam', [x + 1.6, 28.6 * t, 5 - (i % 2) * 4], 2 * k, { hard: true })]; };
  return prop(0.1, 0.8, [-26, 26, 0, 34, -24, 20], () => [
    { ...roll, d: (x, y, z) => Math.max(roll.d(0, y / tall(x), z) * 0.9, abs(x) - 22 + 0.3 * abs(y - 12) + 0.05 * Math.min(0, z + 4) ** 2) }, loft('wave', 'z', [[-22, 0, 1, 14, 1.4, 1], [-14, 0, 2, 20, 7, 2], [-5, 0, 3, 20, 9, 3], [3, 0, 2, 17, 4, 2], [9, 0, 1, 12, 1.4, 1]], { hard: true }), ...[-16, -11.4, -7, -2.4, 2, 6.8, 11.4, 16].flatMap(claw),
  ], {
    foam: SEA.foam,
    // Dark below, where it is deep, and light comes through the top of it; and down the back of it what ran over.
    wave: (q) => { const run = vnoise(q.x / 2.2, q.y / 9, q.z / 9, 21); return run > 0.7 && q.y > 9 ? toneAt(MILK, lit(q, -0.1)) : toneAt(WATER, lit(q, -0.34 + q.y / 52 + 0.12 * sin(q.y * 0.9 - q.z * 0.7), { mottle: 0.05 })); },
  });
})();
