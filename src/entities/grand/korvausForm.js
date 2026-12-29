import { both, carveEven, carveForm, clamp01, ell, hoop, joinForms, lathe, loft, pair, path, slab, sleeves, toneAt, vnoise } from '../giantForm.js';
import { cut, lit } from '../manForm.js';
import { GLOW } from '../piratePaint.js';
import { PIT, fract, wheel } from './clockPaint.js';

/**
 * Korvaus, the Brass Bull, carved in pieces. +z is the way he faces, +y up, x > 0 his left; one unit is 0.05 m at his own size, and the game draws
 * him larger (GRAND_BOSSES). All of him is carved where he stands, his legs too, and every piece hangs from the joint named for it in KORVAUS.
 *
 * He is cast as the old kings had their bulls cast: rows of tight curls on the brow, the neck and the dewlap, a rosette on the shoulder, everything
 * else plain, heavy plate. Between the shoulder and the haunch there is no plate, only the drum of his boiler with the fire showing through the
 * ribs of it, and in front of that, on each side, a flywheel with its rod and crank. A chimney stands behind each shoulder, a rank of whistles
 * down his back, a pressure gauge between his horns. The plate has gone straw, bronze, violet and blue where the fire has been at it. And he has
 * his yoke on: the oak beam of the wheel he was made to turn, with a yard of broken chain at each end.
 */
const { abs, atan2, cos, floor, hypot, max, min, sin, PI } = Math;
const TAU = PI * 2;
export const KORVAUS_U = 0.05;

export const KORVAUS = {
  body: [0, 36, 4], rump: [0, 37, -12], neck: [0, 43, 17], head: [0, 41.6, 29], jaw: [0, 35, 35], ring: [0, 28, 52.6],
  ear: [8.6, 41.6, 30.4], horn: [7.2, 45.4, 31.6], dial: [0, 47.4, 41.2], needle: 0.9,
  blade: [12, 48, 10], arm: [11.4, 31, 12], fore: [11.8, 16.6, 13], hoof: [11.8, 5.6, 12.4],
  thigh: [10, 38, -19], shank: [11.6, 27, -14.6], hock: [11.4, 16.2, -23.8], toes: [11.4, 5.6, -21.6],
  /** How far a hoof's own joint is off the floor. */
  pad: 5.6,
  /** The flywheel, how far from its middle the crank pin is, the rod up from that to the crosshead, and how far out they are. */
  fly: [13.8, 32.6, -4.6], crank: 4.6, rod: 9, slide: 15.9,
  stack: [8.2, 53, 3], lid: [12.2, 66.8, -9.4],
  pipes: [[51.6, 0.4, 1], [47, -2.8, 0.86], [46, -5.7, 0.73], [45.8, -8.3, 0.61], [45.6, -10.6, 0.5]], pipe: 11.6,
  tail: [[0, 47.4, -29.4], [0, 38.4, -34], [0, 28.8, -35.6]], tuft: [0, 19.4, -35.4],
  chain: [19.6, 54.2, 18.4], link: 4.6,
  /** The rams behind each leg: [the end on the upper joint, the end on the lower], in the places they have as he stands. */
  rams: { fore: [[11.6, 28.6, 7], [11.8, 13.8, 9]], hind: [[10.2, 42.4, -29.4], [11.8, 21.4, -24.2]] },
};
const V = KORVAUS;

/* ------------------------------------------------------------ what he is made of ------------------------------------------------------------ */

const BRASS = [0x1e0d02, 0x432204, 0x6e3e07, 0x9a5e0c, 0xc08218, 0xe8b040];
const COPPER = [0x200905, 0x421408, 0x6c270e, 0x963f18, 0xbc602c];
const STEEL = [0x10141c, 0x1f2632, 0x343e50, 0x546176, 0x8896ae];
const IRON = [0x0a0a0d, 0x141419, 0x212128, 0x33333c, 0x4c4c58];
const BRONZE = [0x220c04, 0x451a07, 0x6e2f0c, 0x934616, 0xb86a2e];
const VIOLET = [0x120716, 0x24102a, 0x3c1e42, 0x563458, 0x745072];
const BLUE = [0x060916, 0x0c1430, 0x14224c, 0x203770, 0x3a589c];
const OAK = [0x1c0f07, 0x331d0d, 0x4e2f16, 0x6b4422, 0x8c5e34];
const CREAM = [0xb09a6c, 0xd8c492, 0xf2e4b8];
const RED = 0xc02414;
const NIGHT = 0x14100c;

/** One piece of plate, broad and quiet: what shows is the shape of it. `more` lifts it a tone or two. */
const cast = (ramp, q, more = 0) => toneAt(ramp, lit(q, more, { base: 0.5, top: 0.32, front: 0.1, fold: 0.36, mottle: 0.16, size: 5 }));
const brass = (q, more = 0) => cast(BRASS, q, more);
const iron = (q, more = 0) => cast(IRON, q, more);
const copper = (q, more = 0) => cast(COPPER, q, more);
/** Brass that has been in the fire: `h` from 0, cold, to 1, blue. */
const burnt = (q, h, more = 0) => {
  const v = h + (vnoise(q.x / 4, q.y / 4, q.z / 4, 720) - 0.5) * 0.26;
  return cast(v < 0.26 ? BRASS : v < 0.46 ? BRONZE : v < 0.66 ? VIOLET : BLUE, q, more);
};
/** Fire by how hot it is: 0 dull red, 1 white. */
const fire = (h) => (h > 0.86 ? 0xfff0b8 : h > 0.64 ? 0xffce58 : h > 0.42 ? 0xff9626 : h > 0.2 ? 0xe65612 : 0x9a2a08) | GLOW;
/** How far (u, v) is from the middle of the nearest rivet of a row, one every `gap` along u: 1 at the edge of its head. */
const rivet = (u, v, gap, r = 0.9) => hypot((fract(u / gap) - 0.5) * gap, v) / r;
const HEAD = BRASS[4];
const curl = (c, r) => ell('curl', c, r, { hard: true });
/** A tight curl of cast copper: bright on the crown of it, dark in the turn. */
const curled = (q) => copper(q, 0.1 - 0.34 * q.crease);
const solid = (paint) => (q) => (q.d > 0 ? 0 : paint(q));

/* ------------------------------------------------------------ the boiler and the plate over it ------------------------------------------------------------ */

const FORE = 0;
const HULL = loft('hull', 'z', [
  [-2, 0, 36, 13, 14.4, 13.4], [3, 0, 37, 14.6, 18.8, 15.2], [8, 0, 38, 14.8, 21, 16.8], [13, 0, 38, 14, 19.6, 17.4], [18, 0, 37.6, 11.8, 15.4, 16.6], [22, 0, 37, 9, 11, 14], [25, 0, 36.4, 6, 7, 10.4],
], { hard: true });
const DRUM = 33;
const drum = lathe('drum', [0, DRUM, -20], [[0, 9], [4, 11.2], [26, 11.8], [30, 11]], 'z');
const round = (x, y) => atan2(abs(x), y - DRUM);

/** Rows of curls over a shape, half of them: `[z, how far round from the ridge, size]`. */
function curls(shape, rows, cy, out = 0.4) {
  return rows.map(([z, a, r]) => {
    let far = 6;
    for (let i = 0; i < 18; i++) far -= shape.d(sin(a) * far, cy + cos(a) * far, z);
    return curl([sin(a) * (far + out), cy + cos(a) * (far + out), z], [r, r, r * 1.05]);
  });
}

const HUMP = [16.4, 13, 9.6, 6.2].flatMap((z, i) => [0, 0.2, 0.4, 0.6, 0.8].map((a) => [z + (floor(a * 5 + 0.1) & 1) * 1.4, a + 0.001, 2.05 - i * 0.14]));

const hull = () => carveEven({
  K: 1.7, pivot: V.body, box: [-20, 20, 15, 62, -19, 28], blend: 0.8, shell: 0.9, core: BRASS[0],
  shapes: [
    cut(HULL, (x, y, z) => FORE - z), drum,
    ...curls(HULL, HUMP, 38),
    // What the chimneys stand in, the pipe the whistles stand on, and the ash-pan.
    pair(ell('socket', [8.2, 52.4, 3.2], [4.2, 3, 4.2], { hard: true })),
    path('main', [[0, 49.6, 0.6], [0, 45, -2.6], [0, 45, -13]], 1.9, 1.7, { hard: true }),
    slab('pan', [0, 21.4, -6], [6, 2, 8], 1.2),
    // Over each wheel the cylinder that drives it, on a bracket of its own, with the steam pipe to it.
    pair(lathe('cylinder', [V.slide, 57.4, V.fly[2]], [[0, 1.4], [0.6, 3.1], [2, 3.1], [2.1, 2.6], [9.4, 2.6], [9.5, 3.2], [10.8, 3.2]], 'y')),
    pair(path('bracket', [[7, 42, V.fly[2]], [12, 46.4, V.fly[2]], [V.slide, 49.6, V.fly[2]]], 1.9, 1.5, { hard: true })),
    pair(path('steam', [[2, 45, -8.8], [7.6, 50.6, -9.2], [13, 55, -8], [V.slide, 55, -6]], 1.05, 1.05, { hard: true })),
  ],
  paint(q) {
    const { x, y, z, d, tag } = q;
    const a = abs(x);
    if (tag === 'curl') return d > 0 ? 0 : curled(q);
    if (tag === 'socket') return d > 0 ? 0 : iron(q, 0.1);
    if (tag === 'main') return d > 0 ? 0 : fract(z / 2.7) < 0.24 ? brass(q, 0.2) : copper(q);
    if (tag === 'pan') return d > 0 ? 0 : fract(z / 3) < 0.26 ? IRON[0] : iron(q);
    if (tag === 'cylinder') return d > 0 ? 0 : y > 55.2 || y < 48 ? brass(q, 0.2) : fract(y / 1.7) < 0.3 ? iron(q) : iron(q, 0.24);
    if (tag === 'bracket') return d > 0 ? 0 : iron(q, 0.1);
    if (tag === 'steam') return d > 0 ? 0 : copper(q, 0.14);
    if (tag === 'drum') {
      const w = round(x, y);
      if (w > 0.7 && w < 2.5) {
        // The fire behind the ribs: white at the grate, dull red under the crown of the boiler.
        const rib = fract((z + 0.4) / 2.9) < 0.36;
        if (rib) return d > 0.6 ? 0 : burnt(q, 0.42 + (w - 0.7) * 0.3, -0.06);
        return d > -0.2 ? 0 : fire(0.24 + (w - 0.7) * 0.42 + (vnoise(x * 0.3, y * 0.3, z * 0.6, 6) - 0.5) * 0.6);
      }
      const off = (fract((z + 0.2) / 5.8) - 0.5) * 5.8;
      if (abs(off) < 0.9) return d > (rivet(w * 12, off, 3.1) < 1 ? 0.9 : 0.5) ? 0 : rivet(w * 12, off, 3.1) < 1 ? HEAD : copper(q, 0.06);
      return d > 0 ? 0 : burnt(q, 0.56 - abs(w - 0.7) * 0.4, -0.04);
    }
    // The grate in his breast.
    const dy = (y - 28) / 6.6;
    const dx = a / 4.7;
    const door = hypot(dx, dy);
    if (z > 18 && q.nz > 0.35 && door < 1.24) {
      if (door > 1) return d > 0.7 ? 0 : iron(q, 0.2);
      if (abs(a - 1.6) < 0.5 || abs(a - 4.4) < 0.4 || abs(y - 28) < 0.45) return d > 0.3 ? 0 : IRON[1];
      return d > 0 ? 0 : fire(0.95 - (y - 22) / 12 + (vnoise(x * 0.5, y * 0.4, z, 5) - 0.5) * 0.4);
    }
    // The plate over his shoulders: a rolled edge, rivets inside it, a seam before and behind the shoulder, and the colours the heat has left.
    const edge = z - FORE;
    const run = atan2(a, y - 36) * 15;
    if (edge < 1.7) return d > 0.8 ? 0 : brass(q, 0.16);
    const bolt = rivet(run, edge - 3.2, 3.5) < 1;
    if (bolt) return d > 0.7 ? 0 : HEAD;
    if (d > 0) return 0;
    const seam = abs(z - 14.6 - (y - 36) * 0.14);
    if (seam < 0.4) return BRASS[0];
    if (rivet(run, seam - 1.7, 3.9, 0.8) < 1) return BRASS[4];
    const pipe = hypot(a - 8.2, z - 3.2);
    return burnt(q, max(0.86 - edge * 0.12, y > 46 ? 0.9 - pipe * 0.075 : 0), 0.02);
  },
});

const RUMP = loft('rump', 'z', [
  [-32, 0, 38, 3, 3, 3], [-30, 0, 37.6, 7.4, 8.4, 7.6], [-26, 0, 37, 10.6, 12.4, 10.8], [-20.6, 0, 36.6, 12, 14, 12.2], [-15, 0, 36, 12.6, 13.6, 12.8], [-9, 0, 35.4, 12.9, 13, 13],
], { hard: true });
const HIND = -10.4;
const rump = () => carveEven({
  K: 1.7, pivot: V.rump, box: [-15, 15, 19, 56, -34, -8], blend: 0.8, shell: 0.9, core: BRASS[0],
  shapes: [
    cut(RUMP, (x, y, z) => z - HIND),
    path('ridge', [[0, 49.4, -11.6], [0, 51, -20], [0, 49, -27], [0, 46.4, -30.4]], 1.6, 1.3, { hard: true }),
    pair(ell('socket', [10.2, 42.6, -28.8], [2.2, 2.4, 2.2], { hard: true })),
  ],
  paint(q) {
    const { x, y, z, d, tag } = q;
    if (tag === 'ridge') return d > 0 ? 0 : fract(z / 2.8) < 0.3 ? copper(q, -0.1) : copper(q, 0.12);
    if (tag === 'socket') return d > 0 ? 0 : iron(q, 0.1);
    const edge = HIND - z;
    const run = atan2(abs(x), y - 36) * 13;
    if (edge < 1.7) return d > 0.8 ? 0 : brass(q, 0.16);
    if (rivet(run, edge - 3.2, 3.5) < 1) return d > 0.7 ? 0 : HEAD;
    if (d > 0) return 0;
    const seam = abs(z + 24.4 + (y - 36) * 0.12);
    if (seam < 0.4) return BRASS[0];
    if (rivet(run, seam - 1.7, 3.9, 0.8) < 1) return BRASS[4];
    return burnt(q, 0.8 - edge * 0.12, 0.02);
  },
});

/** His flywheel: six arms, a toothed rim, the crank pin and, across from it, the weight that balances it. */
const fly = () => carveForm({
  K: 2, box: [-2, 4, -10, 10, -10, 10], blend: 0.3, core: BRASS[1],
  shapes: [
    wheel('rim', 8.7, 1.1, 24, 6, { deep: 1.1, rim: 0.74, hub: 0.24, arm: 0.85 }),
    { tag: 'weight', hard: true, d: (x, y, z) => max(abs(x) - 1.2, hypot(y, z) - 6.8, 4.6 - hypot(y, z), y + 2.4) },
    lathe('hub', [-1, 0, 0], [[0, 2.4], [2.9, 2.4], [3, 1.4], [3.8, 1.4]], 'x'),
    lathe('pin', [0, V.crank, 0], [[0, 1.7], [1.7, 1.7], [1.8, 1], [3.6, 1]], 'x'),
  ],
  paint: solid((q) => {
    const r = hypot(q.y, q.z);
    if (q.tag === 'pin') return cast(STEEL, q, 0.16);
    if (q.tag === 'hub') return copper(q, q.x > 2 ? 0.3 : 0.06);
    if (q.tag === 'weight') return iron(q, 0.16);
    return r > 7.5 ? brass(q, 0.24) : r > 6.4 ? iron(q, 0.12) : brass(q, 0.12);
  }),
});
/** The rod up from the crank pin: an eye at each end and a groove down it. */
const rod = () => carveForm({
  K: 2, box: [-1.4, 1.4, -2.8, V.rod + 2.4, -2.6, 2.6], blend: 0.4, core: STEEL[1],
  shapes: [
    { tag: 'rod', hard: true, d: (x, y, z) => max(abs(x) - 0.6, abs(z) - 1.35 + y * 0.04, -y, y - V.rod) },
    lathe('eye', [-0.9, 0, 0], [[0, 2.3], [1.8, 2.3]], 'x'), lathe('eye', [-0.8, V.rod, 0], [[0, 1.8], [1.6, 1.8]], 'x'),
  ],
  paint: solid((q) => (q.tag === 'eye' ? brass(q, 0.2) : abs(q.z) < 0.5 ? cast(STEEL, q, -0.1) : cast(STEEL, q, 0.24))),
});
/** What it hangs from, that goes up and down in the cylinder. */
const cross = () => carveForm({
  K: 2, box: [-1.6, 1.6, -1.8, 11.6, -1.8, 1.8], core: STEEL[1],
  shapes: [slab('block', [0, 0, 0], [1, 1.3, 1.5], 0.3), path('bar', [[0, 0, 0], [0, 10.4, 0]], 0.9, 0.9, { hard: true })],
  paint: solid((q) => (q.tag === 'bar' ? cast(STEEL, q, 0.34) : brass(q, 0.1))),
});

const FLUE = [[8.2, 52, 3.4], [9, 58, 2.8], [10.2, 63.4, 0.2], [11.6, 68, -4.4]];
const chimney = () => {
  const dir = [1.4, 4.6, -4.6];
  const l = hypot(...dir);
  const u = dir.map((v) => v / l);
  const [mx, my, mz] = FLUE[3];
  /** How far along the mouth's own line, and how far off it. */
  const mouth = (x, y, z) => {
    const v = (x - mx) * u[0] + (y - my) * u[1] + (z - mz) * u[2];
    return [v, Math.sqrt(max(0, (x - mx) ** 2 + (y - my) ** 2 + (z - mz) ** 2 - v * v))];
  };
  return carveForm({
    K: 1.8, pivot: V.stack, box: [4, 18, 50, 74, -12, 8], core: IRON[0], blend: 0.4,
    shapes: [
      path('flue', FLUE, 2.8, 2.5, { hard: true }),
      { tag: 'mouth', hard: true, d(x, y, z) { const [v, r] = mouth(x, y, z); return max(r - (v > 1.4 ? 4.3 : 2.8 + max(0, v + 1.6) * 0.5), -v - 2.4, v - 2.7, v > 0.5 ? 2.9 - r : -9); } },
      ...[[8.4, 54.6, 3.2], [9.4, 60.4, 2]].map((c) => ell('band', c, [3.6, 0.9, 3.6], { hard: true })),
    ],
    paint: solid((q) => {
      if (q.tag === 'band') return brass(q, 0.16);
      if (q.tag === 'mouth') { const [v, r] = mouth(q.x, q.y, q.z); return v > 0.3 && r < 3.1 ? (v < 1.2 ? fire(0.5) : PIT) : v > 1.3 ? brass(q, 0.1) : cast(BLUE, q, 0.1); }
      const t = q.shape.along(q.x, q.y, q.z);
      return t < 0.55 ? iron(q, 0.1) : burnt(q, 0.36 + (t - 0.55) * 1.3);
    }),
  });
};
/** The flap over the mouth of it, hinged at its hinder edge: it lies ahead of its hinge. */
const lid = () => carveForm({
  K: 2, box: [-5, 5, -1.4, 1.4, -1.6, 9.8], core: COPPER[1], shapes: [lathe('lid', [0, 0.5, 4.6], [[0, 4.2], [1, 4.8]], 'y'), path('hinge', [[-2, 0, 0], [2, 0, 0]], 1, 1, { hard: true }), ell('knob', [0, 0.8, 4.6], 1.1, { hard: true })],
  paint: solid((q) => (q.tag === 'lid' ? iron(q, q.ny > 0 ? 0.12 : -0.2) : brass(q, 0.1))),
});
/** One of his whistles, ten units tall: a cap, a slot, and a brass lip under it. */
const pipe = () => carveForm({
  K: 2.2, box: [-2.4, 2.4, -2, 14.2, -2.4, 2.4], core: COPPER[0],
  shapes: [lathe('pipe', [0, V.pipe, 0], [[0, 1.45], [12.6, 1.45]], 'y'), lathe('cap', [0, V.pipe + 2, 0], [[0, 0.7], [0.6, 1.8], [1.5, 2], [2, 2]], 'y'), lathe('foot', [0, 1.2, 0], [[0, 1.8], [2.4, 2.1]], 'y')],
  paint: solid((q) => {
    if (q.tag !== 'pipe') return copper(q, 0.16);
    const v = V.pipe - q.y;
    return v > 1.6 && v < 3.2 && q.nz > -0.2 ? PIT : v > 3.2 && v < 4.2 ? copper(q, 0.2) : brass(q, 0.16);
  }),
});

/* ------------------------------------------------------------ his neck, and what he has round it ------------------------------------------------------------ */

const NECK = loft('neck', 'z', [[11, 0, 42, 10.6, 12.6, 14.4], [16, 0, 42.6, 10.8, 11.8, 14.6], [22, 0, 42.6, 9.8, 10.2, 13], [28, 0, 41.6, 8.4, 8, 10], [32, 0, 41, 7, 6, 7.6]], { hard: true });
const MANE = [29, 26, 23.2].flatMap((z, i) => [0.001, 0.24, 0.48, 0.72, 0.96].map((a, k) => [z + (k & 1) * 1.3, a, 1.95 - 0.06 * i]));
const DEWLAP = path('dewlap', [[0, 32.6, 32], [0, 27.4, 27.6], [0, 23.6, 22], [0, 22.8, 17]], 2.4, 3, { hard: true });
const neck = () => carveEven({
  K: 1.7, pivot: V.neck, box: [-13, 13, 17, 58, 9, 35], blend: 0.8, shell: 0.7, core: BRASS[0],
  shapes: [NECK, ...curls(NECK, MANE, 42), DEWLAP, ...both((s) => [0.12, 0.32, 0.52, 0.72, 0.92].map((t) => {
    const i = min(2, floor(t * 3));
    const f = t * 3 - i;
    const [p, n] = [[[0, 32.6, 32], [0, 27.4, 27.6], [0, 23.6, 22], [0, 22.8, 17]][i], [[0, 32.6, 32], [0, 27.4, 27.6], [0, 23.6, 22], [0, 22.8, 17]][i + 1]];
    return curl([s * 1.7, p[1] + (n[1] - p[1]) * f - 1, p[2] + (n[2] - p[2]) * f + 0.4], [1.7, 1.8, 1.8]);
  }))],
  paint(q) {
    const { x, y, z, d, tag } = q;
    if (tag === 'curl' || tag === 'dewlap') return d > 0 ? 0 : tag === 'curl' ? curled(q) : copper(q, -0.2);
    // Lames that lap one over the next toward his head.
    const v = fract((z - 1.2 + abs(y - 42) * 0.06) / 5.4);
    if (v < 0.2) return d > 0.5 ? 0 : brass(q, 0.18);
    if (rivet(atan2(abs(x), y - 41) * 11, (v - 0.42) * 5.4, 3.3, 0.8) < 1) return d > 0.5 ? 0 : HEAD;
    return d > 0 ? 0 : brass(q, v > 0.86 ? -0.3 : 0);
  },
});

/** The beam of the wheel he turned, sawn through at both ends, on its iron bow. */
const YOKE = [[0, 55.6, 19], [6, 57.6, 18.8], [12, 57, 18.6], [19.6, 54.6, 18.4]];
const yoke = () => carveEven({
  K: 1.9, pivot: V.neck, box: [-24, 24, 19, 62, 14, 26], blend: 0.4, core: OAK[0],
  shapes: [
    pair(path('beam', YOKE, 2.9, 2.3, { hard: true })),
    pair(path('bow', [[11, 58, 18.6], [12.4, 47, 19.4], [11, 34, 20.4], [6, 24.6, 21.2], [0, 21.8, 21.6]], 1.15, 1.15, { hard: true })),
    pair(ell('nut', [11, 60.2, 18.6], [1.9, 1.3, 1.9], { hard: true })),
    ...[[8.4, 57.6, 18.7, 3.4], [15.4, 56, 18.5, 3]].map(([x, y, z, r]) => pair(lathe('strap', [x - 0.8, y, z], [[0, r], [1.6, r]], 'x'))),
    pair(hoop('staple', [19.6, 53.6, 18.4], 1.8, 0.6, 'x')),
  ],
  paint: solid((q) => {
    if (q.tag !== 'beam') return iron(q, q.tag === 'nut' ? 0.3 : 0.14);
    if (abs(q.x) > 20.6) return OAK[4];
    return cast(OAK, q, (vnoise(q.x * 0.12, q.y * 1.1, q.z * 1.1, 61) - 0.5) * 0.5);
  }),
});
const link = (turn) => carveForm({
  K: 2.2, box: [-2.4, 2.4, -6, 1.4, -2.4, 2.4], core: IRON[0], shapes: [hoop('link', [0, -V.link / 2, 0], 1.55, 0.6, turn ? 'x' : 'z', { sq: 1 })].map((s) => ({ ...s, d: (x, y, z) => s.d(x, -V.link / 2 + (y + V.link / 2) * 0.58, z) })),
  paint: solid((q) => iron(q, 0.24)),
});

/* ------------------------------------------------------------ his head ------------------------------------------------------------ */

const EYE = [6.5, 40, 40];
const head = () => carveEven({
  K: 2.2, pivot: V.head, box: [-13, 13, 23, 54, 25, 55], blend: 1.6, core: BRASS[0],
  shapes: [
    ell('skull', [0, 41, 33.4], [8, 7.4, 7.6]),
    path('skull', [[0, 39.6, 36], [0, 35, 42.6], [0, 31.6, 48]], 7, 5),
    pair(ell('skull', [4.8, 36, 36], [3.6, 5.6, 5.4])),
    ell('nose', [0, 31, 49.4], [6.2, 4.6, 3.9], { hard: true }),
    // A plate of iron down his face.
    path('blaze', [[0, 42.4, 42.6], [0, 39.4, 46], [0, 36, 49.2]], 2.7, 2.1, { hard: true, flat: 1.4 }),
    pair(path('brow', [[2.8, 44.4, 41.6], [6.2, 43.4, 41], [9, 40.4, 37]], 1.8, 1.1, { hard: true })),
    pair(ell('eye', EYE, [1.5, 1.35, 2.2], { hard: true, rot: [0.3, 0.5, 0] })),
    pair(ell('nostril', [3.3, 31.2, 52.2], [1.9, 1.6, 1.3], { hard: true })),
    pair(ell('root', [7.2, 45.4, 31.6], [4, 3.8, 4], { hard: true })),
    // The curls between his horns.
    ...[[0, 49.4, 33.6], [0, 47.6, 29.4]].map((c) => curl(c, 2)),
    ...[[3.2, 48.8, 33], [2.4, 47.6, 36], [3.4, 47.4, 29.6], [5.4, 46.2, 36.4], [6.2, 47.6, 28.8]].map((c) => pair(curl(c, 1.9))),
    pair(slab('teeth', [2.6, 26.8, 48], [1.7, 0.8, 1.8], 0.3)),
  ],
  paint: solid((q) => {
    const { x, y, z, tag } = q;
    const a = abs(x);
    switch (tag) {
      case 'curl': return curled(q);
      case 'root': return iron(q, 0.16);
      case 'eye': return fire(hypot(y - EYE[1], z - EYE[2] - 0.4) < 0.7 ? 0.9 : 0.5);
      case 'nostril': return hypot((a - 3.3) / 1.3, (y - 31.2) / 1.1) < 1 ? fire(0.5) : IRON[1];
      case 'brow': return iron(q, 0.26);
      case 'teeth': return fract(a / 1.5) < 0.2 ? PIT : CREAM[1];
      case 'nose': return iron(q, 0.12);
      case 'blaze': return rivet(y, a - 2.4, 3.2, 0.7) < 1 ? HEAD : a > 3.1 ? IRON[0] : cast(STEEL, q, -0.02);
      default: {
        // The pit his eye is in.
        if (hypot(a - EYE[0], (y - EYE[1]) * 1.1, (z - EYE[2]) * 0.7) < 2.6) return PIT;
        const seam = abs(z - 41.4 + (y - 33) * 0.5);
        if (seam < 0.36) return BRASS[0];
        if (a > 3 && rivet(y, seam - 1.4, 2.9, 0.7) < 1) return HEAD;
        return burnt(q, (z - 40) * 0.055, 0.02);
      }
    }
  }),
});
/** A horn as long as a man: blued steel, two bands of brass, and gold where it has been honed. */
const HORN = [[6.4, 45.2, 31.8], [13, 46.4, 30.8], [20, 48, 32.4], [25.6, 52.2, 37], [27.4, 58.6, 42.4], [25.4, 64.4, 46.6]];
const hornOf = () => carveForm({
  K: 2.1, pivot: V.horn, box: [5, 32, 40, 67, 26, 49], core: STEEL[0],
  shapes: [path('horn', HORN, 3.7, 0.3, { hard: true, pow: 1.2 }), ...[[10.4, 46, 31.2, 4.1], [17, 47.3, 31.7, 3.6]].map(([x, y, z, r]) => lathe('band', [x - 0.8, y, z], [[0, r], [1.7, r]], 'x'))],
  paint: solid((q) => {
    if (q.tag === 'band') return brass(q, 0.18);
    const t = q.shape.along(q.x, q.y, q.z);
    return t > 0.88 ? cast(CREAM, q, 0.1) : t > 0.66 ? brass(q, 0.1) : t > 0.6 ? copper(q, 0.1) : fract(t * 26) < 0.3 && t < 0.42 ? cast(STEEL, q, -0.24) : cast(STEEL, q, 0.04);
  }),
});
const ear = () => carveForm({
  K: 2.1, pivot: V.ear, box: [6, 20, 36, 47, 25, 34], core: BRASS[0], blend: 0.3,
  shapes: [ell('ear', [13.4, 40.6, 29.6], [5.8, 2.7, 1.3], { hard: true, rot: [0.24, 0.2, -0.16] }), path('stem', [V.ear, [10.6, 41.2, 30.2]], 1.4, 1.2, { hard: true })],
  paint: solid((q) => (q.tag === 'stem' ? iron(q, 0.2) : q.nz > 0.3 && hypot((q.x - 13) / 4.2, (q.y - 40.7) / 1.5) < 1 ? copper(q, -0.24) : brass(q, 0.1))),
});
const jaw = () => carveEven({
  K: 2.2, pivot: V.jaw, box: [-8, 8, 20, 36, 32, 52], blend: 1.2, core: IRON[0],
  shapes: [path('jaw', [[0, 32.4, 36.6], [0, 28.2, 42.4], [0, 26, 47.4]], 4.8, 3.5, { flat: 1.14 }), pair(slab('teeth', [1.5, 27.6, 49], [1.5, 1.1, 0.8], 0.3)), ell('lip', [0, 25.4, 48.6], [4, 2.2, 2.2], { hard: true })],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'teeth') return fract(q.x / 1.5 + 0.5) < 0.2 ? PIT : CREAM[1];
    if (q.tag === 'lip') return iron(q, 0.12);
    // The mouth of the furnace.
    if (q.ny > 0.5 && abs(q.x) < 3.4 && q.z > 38) return fire(0.7 - abs(q.x) * 0.12);
    return abs(q.z - 41) < 0.36 ? BRASS[0] : rivet(q.y, q.z - 42.6, 2.8, 0.7) < 1 ? HEAD : brass(q, -0.06);
  },
});
const ring = () => carveForm({
  K: 2.4, pivot: V.ring, box: [-5, 5, 18, 30, 50.6, 54.6], core: BRASS[2], shapes: [hoop('ring', [0, 24, 52.6], 3.5, 0.9, 'z')], paint: solid((q) => brass(q, 0.24)),
});
/** The gauge between his horns: a cream face, the last third of it red. */
const DIAL = 3.5;
const dial = () => carveForm({
  K: 3, box: [-5, 5, -5, 5, -2.4, 1.6], core: BRASS[1], shapes: [lathe('face', [0, 0, -2], [[0, DIAL], [2.2, DIAL]], 'z'), hoop('rim', [0, 0, 0.4], DIAL, 0.8, 'z')],
  paint: solid((q) => {
    if (q.tag === 'rim') return brass(q, 0.24);
    const a = atan2(q.x, q.y);
    const r = hypot(q.x, q.y);
    if (r > 1.5 && r < 2.9 && abs(a) < 2.4 && a > 0.9) return RED;
    return r > 1.9 && abs(a) < 2.4 && fract(a / 0.58) < 0.26 ? NIGHT : CREAM[r > 2.6 ? 1 : 2];
  }),
});
const needle = () => carveForm({
  K: 3.4, box: [-0.9, 0.9, -1.2, 3, -0.5, 0.6], core: NIGHT, shapes: [slab('needle', [0, 1, 0], [0.34, 1.7, 0.2], 0.05), ell('boss', [0, 0, 0.1], [0.8, 0.8, 0.4], { hard: true })], paint: solid((q) => (q.tag === 'boss' ? BRASS[5] : NIGHT)),
});

/* ------------------------------------------------------------ his legs ------------------------------------------------------------ */

/** The plate over his shoulder, with a rosette of eight leaves on it. */
const blade = () => carveForm({
  K: 2.1, pivot: V.blade, box: [6, 21, 23, 53, 2, 23], blend: 1, shell: 0.7, core: BRASS[0],
  shapes: [ell('plate', [12.4, 38.4, 12.8], [5, 13.4, 8.7], { hard: true }), ell('boss', [17.2, 39, 13], [1.5, 2, 2], { hard: true })],
  paint(q) {
    const { x, y, z, d, tag } = q;
    if (tag === 'boss') return d > 0 ? 0 : brass(q, 0.3);
    const r = hypot((y - 38.4) / 13.4, (z - 12.8) / 8.7);
    if (r > 0.86 && x > 12) return d > 0.7 ? 0 : brass(q, 0.16);
    if (r > 0.6 && x > 12 && rivet(atan2(z - 12.8, y - 38.4) * 8, (r - 0.74) * 10, 2.8, 0.85) < 1) return d > 0.6 ? 0 : HEAD;
    const [a, far] = [atan2(z - 13, y - 39), hypot(y - 39, z - 13)];
    if (far < 6.6 && x > 14) {
      const leaf = abs(fract((a / TAU) * 8) - 0.5) * 2;
      if (far > 5.9) return d > 0.4 ? 0 : copper(q, 0.14);
      const inside = leaf < 0.86 - max(0, far - 3.6) * 0.26;
      return d > (inside ? 0.6 : 0) ? 0 : inside ? brass(q, leaf < 0.2 ? 0 : 0.24) : iron(q, -0.06);
    }
    return d > 0 ? 0 : burnt(q, 0.72 - (z - 4) * 0.09, -0.02);
  },
});
/** A plate over the front and the outside of a limb between two heights, with a rolled edge above and below. */
const greave = (q, lo, hi, out = 0.7) => {
  const { y, d } = q;
  if (y < lo || y > hi || !(q.nz > -0.35 || q.nx > 0.55)) return null;
  const rim = min(y - lo, hi - y) < 1;
  return d > (rim ? out + 0.3 : out) ? 0 : rim ? brass(q, 0.2) : brass(q, -0.02);
};
const arm = () => carveForm({
  K: 1.8, pivot: V.arm, box: [4, 20, 11, 39, 4, 21], blend: 1.6, shell: 1, core: IRON[0],
  shapes: [path('limb', [[11.4, 33, 11.4], [11.8, 25, 11.8], V.fore], 6, 3.5), ell('limb', [11.6, 28, 10], [4.6, 5.4, 5]), ell('knee', [11.8, 16.8, 13.4], [3.8, 3.5, 3.7], { hard: true })],
  paint(q) {
    if (q.tag === 'knee') return q.d > 0 ? 0 : abs(q.nx) > 0.8 && hypot(q.y - 16.8, q.z - 13.4) < 1.6 ? HEAD : q.nz > 0.2 ? brass(q, 0.1) : iron(q, 0.1);
    const g = greave(q, 20, 27);
    return g ?? (q.d > 0 ? 0 : iron(q, 0.06));
  },
});
/** A steel shaft in two collars. */
const shaft = (from, to, pivot, box) => () => carveForm({
  K: 2, pivot, box, blend: 0.8, core: IRON[0],
  shapes: [
    path('shaft', [from, to], 2.9, 2.6), ...[0.26, 0.84].map((t) => ell('collar', from.map((v, i) => v + (to[i] - v) * t), [3.6, 1, 3.6], { hard: true })),
    path('cord', [[from[0], from[1] - 2, from[2] - 2.6], [to[0], to[1] + 1.4, to[2] - 2.6]], 1, 0.9, { hard: true }),
  ],
  paint: solid((q) => (q.tag === 'collar' ? brass(q, 0.16) : q.tag === 'cord' ? copper(q, 0) : cast(STEEL, q, -0.16))),
});
/** A cloven hoof, shod in iron worn bright. */
const hoofAt = ([x, y, z]) => () => carveForm({
  K: 2, pivot: [x, y, z], box: [x - 6.4, x + 6.4, 0, y + 3.4, z - 6, z + 10], blend: 0.8, core: IRON[0],
  shapes: [
    path('pastern', [[x, y, z], [x, 3.6, z + 1.2]], 3.3, 3.6), lathe('coronet', [x, 5, z + 1.2], [[0, 4.1], [1.3, 4.6]], 'y'),
    ...both((s) => [{ tag: 'claw', hard: true, d(px, py, pz) {
      const u = (px - x) * s;
      return max(0.4 - u, u - 5.4 + py * 0.3 + max(0, pz - z - 3) * 0.42, py - 4, 0.02 - py, z - 3.8 - pz, pz - z - 8.2 + py * 0.5 + u * 0.5);
    } }, ell('dew', [x + s * 1.8, 5, z - 3.6], [1.2, 1.5, 1.2], { hard: true })]),
  ],
  paint: solid((q) => (q.tag === 'coronet' ? brass(q, 0.14) : q.tag === 'claw' ? (q.y < 1.1 ? cast(STEEL, q, 0.1) : iron(q, q.y < 2 ? -0.2 : 0)) : iron(q, 0.06))),
});
const thigh = () => carveForm({
  K: 1.8, pivot: V.thigh, box: [2, 20, 22, 52, -32, -7], blend: 1.4, shell: 0.8, core: BRASS[0],
  shapes: [ell('plate', [11, 38, -20.4], [5, 12, 9.4], { hard: true }), path('limb', [[10.6, 32, -18], V.shank], 5, 4.2), ell('knee', [11.8, 27, -13.8], [4.4, 4.4, 4.2], { hard: true })],
  paint(q) {
    const { x, y, z, d, tag } = q;
    if (tag === 'knee') return d > 0 ? 0 : hypot(y - 27, z + 13.8) < 1.8 && q.nx > 0.7 ? HEAD : brass(q, 0.1);
    if (tag === 'limb') return d > 0 ? 0 : iron(q, 0.06);
    const r = hypot((y - 38) / 12, (z + 20.4) / 9.4);
    if (r > 0.86 && x > 11) return d > 0.7 ? 0 : brass(q, 0.16);
    if (r > 0.6 && x > 11 && rivet(atan2(z + 20.4, y - 38) * 8, (r - 0.74) * 10, 2.8, 0.85) < 1) return d > 0.6 ? 0 : HEAD;
    return d > 0 ? 0 : burnt(q, 0.74 + (z + 12) * 0.09, -0.02);
  },
});
const shank = () => carveForm({
  K: 1.8, pivot: V.shank, box: [5, 18, 11, 32, -29, -8], blend: 1.4, shell: 1, core: IRON[0],
  shapes: [path('limb', [V.shank, [11.6, 22, -18.6], V.hock], 4.6, 3), ell('hock', [11.4, 16.4, -24.6], [3.5, 3.4, 3.7], { hard: true }), ell('horn', [11.8, 21.4, -23.4], [1.7, 1.8, 1.7], { hard: true })],
  paint(q) {
    if (q.tag !== 'limb') return q.d > 0 ? 0 : q.tag === 'hock' && abs(q.nx) > 0.8 ? brass(q, 0.24) : iron(q, 0.12);
    return greave(q, 18.4, 24.4) ?? (q.d > 0 ? 0 : iron(q, 0.06));
  },
});
/** A ram's two halves: the barrel hung from its upper end, and the bright bar that goes up into it from the lower. */
const barrel = () => carveForm({
  K: 2, box: [-2.4, 2.4, -11, 2.2, -2.4, 2.4], core: COPPER[0], shapes: [lathe('barrel', [0, 0, 0], [[0, 1.6], [9.6, 1.6]], 'y'), lathe('band', [0, -8.4, 0], [[0, 2], [1.5, 2]], 'y'), ell('eye', [0, 0, 0], [1.4, 1.9, 1.9], { hard: true })],
  paint: solid((q) => (q.tag === 'barrel' ? copper(q, 0.06) : brass(q, 0.16))),
});
const bar = () => carveForm({
  K: 2, box: [-2, 2, -2, 10.6, -2, 2], core: STEEL[1], shapes: [path('bar', [[0, 0, 0], [0, 10, 0]], 0.9, 0.9, { hard: true }), ell('eye', [0, 0, 0], [1.3, 1.7, 1.7], { hard: true })],
  paint: solid((q) => (q.tag === 'eye' ? brass(q, 0.1) : cast(STEEL, q, 0.24))),
});

/* ------------------------------------------------------------ his tail ------------------------------------------------------------ */

const TAIL = [...V.tail, V.tuft];
const tail = (i) => () => carveForm({
  K: 1.9, pivot: TAIL[i], box: [-4, 4, TAIL[i + 1][1] - 2, TAIL[i][1] + 3, min(TAIL[i][2], TAIL[i + 1][2]) - 4, max(TAIL[i][2], TAIL[i + 1][2]) + 4], core: IRON[0],
  shapes: [sleeves('cable', [TAIL[i], TAIL[i + 1]], 2 - i * 0.2, 1.8 - i * 0.2, 4, 0.6)], paint: solid((q) => (fract(q.shape.along(q.x, q.y, q.z) * 4) > 0.7 ? brass(q, 0.1) : iron(q, 0.2))),
});
/** The end of it: a knot of the same curls, drawn down to a point. */
const tuft = () => carveForm({
  K: 1.9, pivot: V.tuft, box: [-5, 5, 5, 23, -41, -30], core: COPPER[0],
  shapes: [
    lathe('band', [0, 21, -35.4], [[0, 1.8], [1, 2.5], [2.4, 2.5]], 'y'),
    ...Array.from({ length: 13 }, (_, k) => { const [y, a] = [17.6 - k * 0.8, k * 2.4]; const r = 2 * sin(PI * clamp01(0.24 + (k / 13) * 0.72)); return curl([sin(a) * r, y, -35.4 + cos(a) * r], 1.95 - k * 0.07); }),
  ],
  paint: solid((q) => (q.tag === 'band' ? brass(q, 0.2) : curled(q))),
});

let made = null;
export const korvausForm = () => (made ||= joinForms([], KORVAUS_U, [
  ['hull', hull], ['rump', rump], ['flyL', fly, { twin: 'flyR' }], ['rodL', rod, { twin: 'rodR' }], ['crossL', cross, { twin: 'crossR' }],
  ['stackL', chimney, { twin: 'stackR' }], ['lid', lid], ['pipe', pipe], ['neck', neck], ['yoke', yoke], ['linkA', () => link(0)], ['linkB', () => link(1)],
  ['head', head], ['hornL', hornOf, { twin: 'hornR' }], ['earL', ear, { twin: 'earR' }], ['jaw', jaw], ['ring', ring], ['dial', dial], ['needle', needle],
  ['bladeL', blade, { twin: 'bladeR' }], ['armL', arm, { twin: 'armR' }], ['foreL', shaft(V.fore, V.hoof, V.fore, [7, 17, 3, 20, 7, 18]), { twin: 'foreR' }], ['hoofL', hoofAt(V.hoof), { twin: 'hoofR' }],
  ['thighL', thigh, { twin: 'thighR' }], ['shankL', shank, { twin: 'shankR' }], ['hockL', shaft(V.hock, V.toes, V.hock, [6.4, 16.4, 3, 20, -29, -16]), { twin: 'hockR' }], ['toesL', hoofAt(V.toes), { twin: 'toesR' }],
  ['barrel', barrel], ['bar', bar], ['tailA', tail(0)], ['tailB', tail(1)], ['tailC', tail(2)], ['tuft', tuft],
]));
