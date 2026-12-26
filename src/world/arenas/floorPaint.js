import { hash2 } from '../../engine/dice.js';
import { obstacleDistance } from '../../data/arenas.js';

/**
 * The floor of a coliseum as a picture: one square of pixels painted by its theme (src/world/arenas/floors.js), which
 * says of every pixel its colour, its own light and how high it stands. The height is never built: the slope of it
 * against the sun is worked into the colour, so slabs have edges and sand has ripples at no cost to draw. Free of
 * three, so that a worker can lay the fine coat (floorWorker.js) while the match is called.
 */

/** Metres across the painted square, how far out from its middle it is painted, and the face of the wall round it. */
export const SPAN = 44;
const EDGE = 21.8;
const FACE = 19.7;

export const nearest = (list, x, z) => {
  let best = 99;
  for (const o of list) best = Math.min(best, obstacleDistance(o, x, z));
  return best;
};

/** `fn(x, z)` measured `per` times to the metre and drawn smooth between: what changes slowly need not be asked at every pixel. */
export function field(fn, per = 4) {
  const n = SPAN * per + 2;
  const at = new Float32Array(n * n);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) at[j * n + i] = fn(i / per - SPAN / 2, j / per - SPAN / 2);
  const ways = (v) => {
    const p = Math.min(n - 2, Math.max(1, (v + SPAN / 2) * per));
    const k = Math.min(n - 2, Math.max(1, Math.round(p)));
    return [k, p - k];
  };
  // A curve through every three of them and not a line through two, or the light would find the corners in it.
  return (x, z) => {
    const [i, f] = ways(x);
    const [j, g] = ways(z);
    const [a, b, c] = [0.5 * (0.5 - f) ** 2, 0.75 - f * f, 0.5 * (0.5 + f) ** 2];
    const o = j * n + i;
    const row = (q) => at[q - 1] * a + at[q] * b + at[q + 1] * c;
    return row(o - n) * 0.5 * (0.5 - g) ** 2 + row(o) * (0.75 - g * g) + row(o + n) * 0.5 * (0.5 + g) ** 2;
  };
}

/** Marks laid on a floor one by one (prints, pebbles, leaves, cuts), kept by the square metre they touch. */
function bucketed(marks) {
  const cells = Array.from({ length: SPAN * SPAN }, () => null);
  const at = (v) => Math.min(SPAN - 1, Math.max(0, Math.floor(v + SPAN / 2)));
  for (const m of marks) {
    m.cos = Math.cos(m.a || 0);
    m.sin = Math.sin(m.a || 0);
    const w = Math.abs(m.cos) * m.l + Math.abs(m.sin) * m.w;
    const t = Math.abs(m.sin) * m.l + Math.abs(m.cos) * m.w;
    for (let j = at(m.z - t); j <= at(m.z + t); j++) for (let i = at(m.x - w); i <= at(m.x + w); i++) (cells[j * SPAN + i] ||= []).push(m);
  }
  return (x, z) => cells[at(z) * SPAN + at(x)];
}

/**
 * Paints the floor of `arena` with `floor` (its painter), `per` pixels to the metre: a square of RGBA, then a second of
 * its own light if it has any. `lamps` are what burns over it, each { x, z, r, k, c: linear colour }; `sun` its way.
 */
export function coat({ arena, lamps, sun, per }, floor) {
  const n = SPAN * per;
  const pits = arena.obstacles.filter((o) => o.kind === 'pit');
  const stands = arena.obstacles.filter((o) => o.kind !== 'pit');
  const { at: paint, marks = [] } = floor(arena);
  const near = field((x, z) => nearest(stands, x, z));
  const nearPit = field((x, z) => nearest(pits, x, z));
  const onIt = bucketed(marks);
  const glare = [0, 1, 2].map((k) => field((x, z) => lamps.reduce((sum, l) => sum + Math.max(0, 1 - Math.hypot(x - l.x, z - l.z) / l.r) ** 2 * l.k * l.c[k], 1), 2));

  const col = new Float32Array(n * n * 3);
  const high = new Float32Array(n * n);
  /** How much of each pixel is floor: the edge of a pit is drawn as finely as its shape. */
  const held = new Uint8Array(n * n);
  let glow = null;
  const from = (j) => Math.max(1, Math.floor(n / 2 - Math.sqrt(Math.max(0, EDGE ** 2 - ((j + 0.5) / per - SPAN / 2) ** 2)) * per));
  for (let j = 1; j < n - 1; j++) {
    const z = (j + 0.5) / per - SPAN / 2;
    for (let i = from(j); i < n - from(j); i++) {
      const x = (i + 0.5) / per - SPAN / 2;
      const o = j * n + i;
      let pit = nearPit(x, z);
      if (pit < 0.9) pit = nearest(pits, x, z);
      if (pit < -2 / per) continue;
      held[o] = Math.max(1, Math.min(255, (pit * per + 0.5) * 255));
      const out = paint({ x, z, d: Math.sqrt(x * x + z * z), a: Math.atan2(z, x), stand: near(x, z), pit: Math.max(0, pit), px: i, pz: j });
      let { c, h = 0 } = out;
      if (!out.e) for (const m of onIt(x, z) || []) {
        const [dx, dz] = [x - m.x, z - m.z];
        const e = ((dx * m.cos + dz * m.sin) / m.l) ** 2 + ((dz * m.cos - dx * m.sin) / m.w) ** 2;
        if (e > 1 || (m.on && !m.on(out))) continue;
        h += m.h * (1 - e);
        if (m.c) c = [c[0] + (m.c[0] - c[0]) * m.k, c[1] + (m.c[1] - c[1]) * m.k, c[2] + (m.c[2] - c[2]) * m.k];
      }
      col[o * 3] = c[0]; col[o * 3 + 1] = c[1]; col[o * 3 + 2] = c[2];
      high[o] = h;
      if (out.e) { glow ||= new Uint8ClampedArray(n * n * 4); for (let q = 0; q < 3; q++) glow[o * 4 + q] = out.e[q]; }
    }
  }

  // The sun across all of that: what rises toward it is lit from behind, and dark on this side.
  const face = new Uint8ClampedArray(n * n * (glow ? 8 : 4));
  const flat = Math.hypot(sun[0], sun[2]);
  const [kx, kz] = [(sun[0] / flat) * per * 0.75, (sun[2] / flat) * per * 0.75];
  for (let j = 1; j < n - 1; j++) {
    const z = (j + 0.5) / per - SPAN / 2;
    for (let i = from(j); i < n - from(j); i++) {
      const o = j * n + i;
      if (!held[o]) continue;
      const x = (i + 0.5) / per - SPAN / 2;
      const [w, e, s, t] = [held[o - 1] ? o - 1 : o, held[o + 1] ? o + 1 : o, held[o - n] ? o - n : o, held[o + n] ? o + n : o];
      const slope = (high[e] - high[w]) * kx + (high[t] - high[s]) * kz;
      // Stone darkens where it meets something standing, and under the wall.
      const d = Math.sqrt(x * x + z * z);
      const k = Math.min(1.42, Math.max(0.56, 1 - slope)) * (0.965 + hash2(i, j, 5) * 0.07)
        * (0.62 + 0.38 * Math.min(1, Math.max(0, near(x, z)) / 0.8)) * (0.7 + 0.3 * Math.min(1, Math.max(0, FACE - d) / 0.9));
      for (let q = 0; q < 3; q++) face[o * 4 + q] = col[o * 3 + q] * k * glare[q](x, z);
      face[o * 4 + 3] = held[o];
    }
  }
  if (glow) {
    for (let k = 3; k < glow.length; k += 4) glow[k] = 255;
    face.set(glow, n * n * 4);
  }
  return face;
}
