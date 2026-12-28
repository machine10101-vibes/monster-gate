import { both, carveForm, ell, hoop, lathe, path, vnoise } from '../giantForm.js';
import { IRON, alloy, around, fire, forged, forgedKind, mod, wheel } from './bullForm.js';
import { legOf } from './fourLegs.js';
import { helix } from './clockPaint.js';
import { O } from './orreryKit.js';

/**
 * Auronax, the Sunwound Wyrm, carved with src/entities/giantForm.js. +z is forward, +y is up, x > 0 is his left. A design
 * unit is S metres at his own size; the game scales him up (GRAND_BOSSES).
 *
 * He wound himself round the light and slept, and the machine took him for a part. So there is hardly any chest to him:
 * a cage of gold ribs, and in the cage the Sun Engine's own sun, its brass shell cracked and the light coming out, in two
 * rings that still turn. The mainspring is wound round his backbone from the neck to the tail. Gold scales are lapped
 * over all the rest, with the furnace showing at every joint; his wings are two fans of five blades, folded; and a half
 * ring of rays stands behind his horns like a sunrise.
 */
const S = 0.05;
const TAU = Math.PI * 2;
const { sin, cos, abs, max, min, hypot, atan2, sqrt, floor, PI } = Math;

export const GOLD = alloy(0x4a260a, 0x86500f, 0xb4741c, 0xd6962c, 0xf2c65c);
const STRAW = alloy(0x6e4c22, 0x9a7440, 0xbf9a62, 0xe0c28c);
const BLUE = alloy(0x1a2a5c, 0x2e4a8a, 0x4a72c0, 0x7aa4ee);

/* ------------------------------------------------------------ scales, tubes and springs ------------------------------------------------------------ */

/**
 * Lapped scales: `u` runs the way they lie and `v` round him, `size` of one. Each goes from the shadow of the one above it
 * to a bright lip at its rounded tip, and stands up as it goes. His back takes the light and his underside does not.
 * Returns the colour, or 0 where there is only air above it.
 */
function scaled(q, u, v, size = 6, ramp = GOLD) {
  const t = u / size;
  let row = floor(t);
  const across = (n) => mod(v / size + (n & 1) * 0.5, 1) - 0.5;
  let a = across(row);
  let e = t - row + 1.7 * a * a;
  // Past the tip of this one it is the next row's that shows.
  if (e > 1) { row += 1; a = across(row); e = t - row + 1.7 * a * a; }
  if (q.d > 0.1 + 0.9 * max(0, e)) return 0;
  const lit = q.ny > 0.3 ? 1 : q.ny < -0.5 ? -1 : 0;
  return ramp[e > 0.76 ? 3 + max(0, lit) : max(1, min(3, (e > 0.3 ? 2 : 1) + lit))];
}

/** A straight piece of him from `a` to `b`, flat at the ends. `up` is 1 where his back is above the way it runs, -1 below. */
function tube(tag, a, b, r0, r1, up = 1) {
  const L = hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const [ux, uy, uz] = [(b[0] - a[0]) / L, (b[1] - a[1]) / L, (b[2] - a[2]) / L];
  const k = up / (hypot(uy, uz) || 1);
  const [ny, nz] = [uz * k, -uy * k];
  const run = (x, y, z) => (x - a[0]) * ux + (y - a[1]) * uy + (z - a[2]) * uz;
  return {
    tag, hard: true, L,
    d(x, y, z) {
      const s = run(x, y, z);
      const [px, py, pz] = [x - a[0] - ux * s, y - a[1] - uy * s, z - a[2] - uz * s];
      return max((sqrt(px * px + py * py + pz * pz) - r0 - (r1 - r0) * min(1, max(0, s / L))) * 0.94, -s, s - L);
    },
    run,
    /** How far round from his back, in radians. */
    round(x, y, z) { const s = run(x, y, z); return atan2(x - a[0] - ux * s, (y - a[1] - uy * s) * ny + (z - a[2] - uz * s) * nz); },
  };
}

/** The mainspring: a coil of wire `r` thick, `R` out from the line through `pts` (which all lie down his middle), a turn to every `pitch`. */
function mainspring(tag, pts, R, r, pitch) {
  const seg = [];
  let total = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const [dy, dz] = [pts[i + 1][1] - pts[i][1], pts[i + 1][2] - pts[i][2]];
    const len = hypot(dy, dz);
    seg.push({ y: pts[i][1], z: pts[i][2], uy: dy / len, uz: dz / len, len, from: total });
    total += len;
  }
  const lay = 1 / hypot(1, pitch / (TAU * R));
  return {
    tag, hard: true, d(x, y, z) {
      let best = 1e9;
      let s = 0;
      let n = 0;
      for (const g of seg) {
        const [py, pz] = [y - g.y, z - g.z];
        const t = min(g.len, max(0, py * g.uy + pz * g.uz));
        const [oy, oz] = [py - g.uy * t, pz - g.uz * t];
        const far = x * x + oy * oy + oz * oz;
        if (far < best) { best = far; s = g.from + t; n = oy * g.uz - oz * g.uy; }
      }
      const off = mod(s - (atan2(x, n) / TAU) * pitch + pitch / 2, pitch) - pitch / 2;
      return max(hypot(sqrt(best) - R, off * lay) - r, 0.5 - s, s - total + 0.5);
    },
  };
}
const sprung = (q) => (q.d > 0 ? 0 : BLUE[q.ny + q.nz * 0.3 > 0.45 ? 3 : q.ny > -0.2 ? 2 : 1]);

/* ------------------------------------------------------------ the cage and what is in it ------------------------------------------------------------ */

const BODY = [0, 38, 0];
/** The captive sun hangs here, and the ribs stand round it. */
const SUN = [0, 37, 1];
const RIBS = [-13.4, -7, 1, 9, 15.4];
const GRIP = 2.35;
const cage = (z) => sqrt(max(0.05, 1 - ((z - 1) / 30) ** 2));
const SPINE = [[0, 46, 30], [0, 52.4, 22], [0, 56, 12], [0, 56.6, 1], [0, 54.8, -10], [0, 49.6, -21], [0, 42.4, -31]];

function body() {
  const ribs = RIBS.map((z0, i) => {
    const [a, b] = [17.4 * cage(z0), 17.6 * cage(z0)];
    // Each is a talon: broad at the back, leaning, and closed on the sun by its point.
    return { tag: 'rib', i, hard: true, d(x, y, z) {
      const [u, v] = [x / a, (y - SUN[1]) / b];
      const t = abs(atan2(u, v)) / GRIP;
      const thin = 1 - 0.72 * t * t * t;
      const lean = z - z0 - t * 2.4 + 1.6;
      return max(abs(hypot(u, v) - 1 + max(0, t - 0.6) ** 2 * 0.5) * a - 1.45 * thin, abs(lean) - 1.6 * thin, (t - 1) * 9);
    } };
  });
  const shapes = [
    ...ribs,
    path('beam', SPINE, 2.5, 2.3, { hard: true }), mainspring('spring', SPINE, 4.3, 0.95, 3.5),
    ell('hide', [0, 44, 27.6], [11.4, 9, 7.6]), ell('hide', [0, 33.6, 27.2], [11, 11.4, 7.4]),
    ell('hide', [0, 37.6, -26], [11, 10.8, 8.6]),
    ...both((s) => [
      ell('hide', [s * 10.4, 41, 24.6], [5, 8.4, 6.6]), ell('hide', [s * 9.4, 37.4, -25.4], [5, 8.8, 7]),
      // Where each wing goes in.
      ell('socket', [s * 8.4, 54, 16], [4.4, 4.2, 4.6], { hard: true }),
    ]),
  ];
  return carveForm({
    K: 1.27, pivot: BODY, box: [-19, 19, 15, 63, -37, 38], shapes, shell: 1, blend: 3, core: O.brassLo, paint(q) {
      const { x, y, z, d, tag } = q;
      if (tag === 'spring') return sprung(q);
      if (tag === 'beam') return d > 0 ? 0 : mod(z, 3.6) < 1 ? IRON[3] : IRON[1];
      if (tag === 'socket') return d > 0 ? 0 : hypot(y - 54, z - 16) < 2.2 && abs(q.nx) > 0.5 ? fire(0.7) : IRON[2];
      if (tag === 'rib') {
        if (d > 0) return 0;
        const t = abs(atan2(x, y - SUN[1])) / GRIP;
        // The inside of every rib is lit by what it is keeping in.
        const inward = -(q.nx * x + q.ny * (y - SUN[1])) / (hypot(x, y - SUN[1]) || 1);
        if (inward > 0.5) return 0xffa63c;
        if (inward > 0.1) return GOLD[2];
        return t > 0.84 ? GOLD[4] : abs(t - 0.34) < 0.035 || abs(t - 0.66) < 0.035 ? GOLD[4] : t < 0.34 ? GOLD[2] : GOLD[3];
      }
      // Hide: scales lying back from the breast, straw plates down the throat of it.
      if (z > 0 && q.nz > 0.35 && abs(x) < 6 && y < 45) {
        const v = mod(y + abs(x) * 0.35, 3.9);
        return d > (v < 1 ? 0.75 : 0) ? 0 : v < 1 ? STRAW[3] : v > 3.3 ? STRAW[0] : STRAW[v > 2.4 ? 1 : 2];
      }
      if (z > 0 && z < 22 && q.nz < -0.3) return d > 0 ? 0 : abs(x) < 9 ? fire(0.45) : GOLD[1];
      if (z < 0 && z > -20 && q.nz > 0.3) return d > 0 ? 0 : abs(x) < 9 ? fire(0.4) : GOLD[1];
      return scaled(q, z > 0 ? 40 - z + y * 0.3 : -z, atan2(x, y - 38) * 13, 6.6);
    },
  });
}

/** The light itself: white at the heart of it, with the fire crawling over it. */
const sunCore = () => carveForm({
  K: 1.25, pivot: SUN, box: [-13, 13, SUN[1] - 13, SUN[1] + 13, SUN[2] - 13, SUN[2] + 13], core: 0xffe9a0, shapes: [ell('sun', SUN, 11.8)],
  paint(q) {
    if (q.d > 0) return 0;
    const n = vnoise(q.x / 4.4, q.y / 4.4, q.z / 4.4, 810) * 0.7 + vnoise(q.x / 2, q.y / 2, q.z / 2, 811) * 0.3;
    return fire(n > 0.5 ? 0.95 : n > 0.41 ? 0.78 : n > 0.34 ? 0.55 : 0.35);
  },
});
/**
 * Its shell of beaten brass, or what is left of it: broken open above, cracked through below, with a belt marked off in
 * degrees and a dozen rays that come out between his ribs, some of them snapped off short. The belt has slipped to one side.
 */
const SLIP = 0.42;
const sunShell = () => {
  const [c, k] = [cos(SLIP), sin(SLIP)];
  /** Out along the belt, up from it, and forward. */
  const belt = (x, y, z) => [x * c - (y - SUN[1]) * k, x * k + (y - SUN[1]) * c, z - SUN[2]];
  const place = (a, R) => { const [u, w] = [sin(a) * R, cos(a) * R]; return [u * c, SUN[1] - u * k, SUN[2] + w]; };
  return carveForm({
    K: 1.2, pivot: SUN, box: [-24, 24, SUN[1] - 17, SUN[1] + 17, SUN[2] - 16, SUN[2] + 16], core: O.brassLo,
    shapes: [
      { tag: 'shell', hard: true, d(x, y, z) {
        const [u, h, w] = belt(x, y, z);
        const R = sqrt(u * u + h * h + w * w);
        // Where the noise runs through its middle the brass is cracked right through.
        const crack = 1.5 - abs(vnoise(x / 8, y / 8, z / 8, 815) - 0.5) * 15;
        const gone = h * 0.6 - 2.4 + (vnoise(x / 5, y / 5, z / 5, 816) - 0.5) * 8;
        return max(abs(R - 13.4) - 0.8, abs(h) > 1.7 ? max(crack, gone) : abs(R - 13.6) - 1.2);
      } },
      ...Array.from({ length: 12 }, (_, i) => {
        const a = ((i + 0.5) / 12) * TAU;
        const l = abs(sin(a)) < 0.5 ? 0.2 : [1, 1, 1, 0.8, 1, 1, 1, 0.8, 0.42, 1, 1, 1][i];
        return path('ray', [place(a, 13), place(a, 14 + 11.4 * l)], 2.3, l < 0.5 ? 1.7 : 0.25, { hard: true });
      }),
    ],
    paint(q) {
      if (q.d > 0) return 0;
      if (q.tag === 'ray') return q.shape.along(q.x, q.y, q.z) > 0.55 ? GOLD[4] : GOLD[3];
      const [u, h, w] = belt(q.x, q.y, q.z);
      if (abs(h) < 1.7) return abs(h) > 0.9 ? GOLD[4] : mod(atan2(u, w) * 13.6, 2.67) < 0.9 ? O.nightLo : O.cream;
      return O[['brassDim', 'brass', 'brassMid'][floor(vnoise(q.x / 6, q.y / 6, q.z / 6, 817) * 2.99)]];
    },
  });
};

/* ------------------------------------------------------------ neck and tail ------------------------------------------------------------ */

const NECK = [[0, 46, 30], [0, 51.4, 38], [0, 59.4, 43.4], [0, 69, 45], [0, 78, 48.2], [0, 84, 55.4]];
const NECK_R = [9, 8, 7.1, 6.3, 5.8, 5.4];
const TAIL = [[0, 42, -31], [0, 33, -41], [0, 22.4, -50.4], [0, 13.2, -60.6], [0, 7.8, -73], [0, 6, -86], [0, 5.2, -99], [0, 4.8, -111], [0, 4.6, -122]];
const TAIL_R = [8.6, 7.4, 6.2, 5.2, 4.4, 3.8, 3.2, 2.6, 2];

/** A length of him: scales over the back, straw plates under it, a spine or two in a collar of blue spring, and the light in the joint. */
function length(pts, radii, i, up, end = null) {
  const [a, b] = [pts[i], pts[i + 1]];
  const L = hypot(b[1] - a[1], b[2] - a[2]);
  const u = [0, (b[1] - a[1]) / L, (b[2] - a[2]) / L];
  const n = [0, u[2] * up, -u[1] * up];
  const at = (s, h, x = 0) => [x, a[1] + u[1] * s + n[1] * h, a[2] + u[2] * s + n[2] * h];
  const [r0, r1] = [radii[i], radii[i + 1]];
  const hide = tube('hide', at(1.1, 0), at(L - 0.7, 0), r0, r1, up);
  const spikes = [0.52];
  const shapes = [
    hide, ell('light', a, [r0 * 0.86, r0 * 0.86, r0 * 0.86], { hard: true }),
    ...spikes.flatMap((t) => {
      const r = r0 + (r1 - r0) * t;
      const h = 2.6 + r * 0.8;
      return [
        path('spine', [at(L * t, r - 1), at(L * t - up * 1.4, r + h * 0.6), at(L * t - up * 4.6, r + h * 1.2)], 1 + r * 0.16, 0.3, { hard: true }),
        helix('spring', at(L * t, r - 0.4), at(L * t - up * 0.8, r + h * 0.42), 1.7 + r * 0.16, 0.75, 2),
      ];
    }),
    ...(end ? end(b) : []),
  ];
  const m = radii[i] * 2.2 + 3;
  const box = around(a, b, [r0 + 2, r0 + 3, r0 + 3, r0 + 2, m * 0.8 + 4, r0 + 3]);
  if (end) { box[4] -= 21; box[0] -= 11; box[1] += 11; }
  return carveForm({
    K: 1.3, pivot: a, box, shapes, shell: 0.9, core: GOLD[0], paint(q) {
      const { x, y, z, d, tag } = q;
      if (tag === 'light') return d > 0 ? 0 : fire(0.55 + (vnoise(x / 2, y / 2, z / 2, 820) - 0.5) * 0.6);
      if (tag === 'spring') return sprung(q);
      if (tag === 'spine') return d > 0 ? 0 : q.shape.along(x, y, z) > 0.55 ? GOLD[4] : GOLD[3];
      if (tag === 'blade') return d > 0 ? 0 : q.shape.along(x, y, z) > 0.55 ? GOLD[4] : q.shape.along(x, y, z) < 0.2 ? fire(0.7) : GOLD[3];
      const s = q.shape.run(x, y, z);
      const w = q.shape.round(x, y, z);
      const r = r0 + (r1 - r0) * (s / L);
      if (s < 0.8 || s > q.shape.L - 0.8) return d > 0 ? 0 : IRON[1];
      if (abs(w) > 2.18) {
        const v = mod(s, 3.4);
        return d > (v < 1 ? 0.75 : 0) ? 0 : v < 1 ? STRAW[3] : v > 2.8 ? STRAW[0] : STRAW[2];
      }
      if (abs(w) > 2.0) return d > 0 ? 0 : GOLD[1];
      return scaled(q, up > 0 ? q.shape.L - s : s, w * r, max(3.6, r * 0.8));
    },
  });
}
/** What his tail ends in: a ray of the sun, and two more on either side. */
const sting = (b) => [
  path('blade', [[0, b[1], b[2] + 3], [0, b[1] + 0.6, b[2] - 8], [0, b[1], b[2] - 22]], 3, 0.3, { hard: true, pow: 1.5, flat: 1.25 }),
  ...both((s) => [
    path('blade', [[s, b[1], b[2] + 2], [s * 6, b[1] + 0.4, b[2] - 5], [s * 8.4, b[1], b[2] - 15]], 2.2, 0.3, { hard: true, pow: 1.4 }),
    path('blade', [[s, b[1], b[2] + 3], [s * 8, b[1] + 0.2, b[2] - 0.6], [s * 12.4, b[1], b[2] - 7]], 1.9, 0.3, { hard: true, pow: 1.4 }),
  ]),
];

/* ------------------------------------------------------------ the head, the jaw and the crown ------------------------------------------------------------ */

const HEAD = NECK[5];
const JAW = [0, 81, 59];
const CROWN = [0, 86, 53];
function head() {
  const shapes = [
    ell('hide', [0, 85.4, 59.6], [7.4, 6, 8]),
    path('hide', [[0, 85.4, 62], [0, 83.8, 71], [0, 82.8, 79]], 5.8, 3.6),
    ell('hide', [0, 83.2, 79.6], [3.9, 2.8, 2.6]),
    ell('light', HEAD, [4.6, 4.6, 4.6], { hard: true }),
    // A keel down his face, and the brows.
    path('keel', [[0, 91, 57], [0, 90.4, 63], [0, 88, 71], [0, 86.2, 78]], 1.5, 1, { hard: true }),
    path('horn', [[0, 86, 77], [0, 89, 77.6], [0, 92, 75.4]], 1.4, 0.3, { hard: true }),
    ...both((s) => [
      ell('hide', [s * 5, 82.4, 61], [3.2, 3.8, 5.4]),
      path('brow', [[s * 2.6, 88.4, 70.4], [s * 5.4, 90, 65.4], [s * 7.6, 90.4, 59], [s * 8.8, 90.6, 53.6]], 1.5, 1, { hard: true }),
      // Two long horns, two short, and a spur at the corner of the jaw.
      path('horn', [[s * 4.8, 89.6, 57], [s * 8, 95, 50], [s * 10.6, 98, 40], [s * 11.6, 97, 29], [s * 10.6, 92.6, 20]], 2.6, 0.4, { hard: true, pow: 1.2 }),
      path('horn', [[s * 7.4, 84.6, 56], [s * 11, 84.6, 49], [s * 13, 83, 40.6]], 1.8, 0.3, { hard: true }),
      path('horn', [[s * 7, 80.4, 59], [s * 9.6, 77.8, 54.4], [s * 10.4, 75.4, 49]], 1.3, 0.25, { hard: true }),
      ell('nostril', [s * 2.6, 84.8, 80], [1.2, 0.9, 1.1], { hard: true }),
      // Teeth: a great one at the front, and the rest behind it.
      path('tooth', [[s * 2.7, 81.6, 79.6], [s * 2.8, 78.8, 80.6], [s * 2.6, 76.2, 80]], 1.05, 0.2, { hard: true }),
      ...[0, 1, 2, 3, 4].map((k) => path('tooth', [[s * (3.4 + k * 0.42), 81.6, 76.6 - k * 3.1], [s * (3.6 + k * 0.42), 79 + (k % 2) * 0.6, 76.4 - k * 3.1]], 0.85, 0.18, { hard: true })),
    ]),
  ];
  return carveForm({
    K: 1.6, pivot: HEAD, box: [-15, 15, 74, 101, 18, 84], shapes, shell: 0.8, blend: 1.8, core: GOLD[0], paint(q) {
      const { x, y, z, d, tag } = q;
      const ax = abs(x);
      if (tag === 'horn') {
        if (d > 0) return 0;
        const t = q.shape.along(x, y, z);
        return t > 0.72 ? GOLD[4] : mod(t * 13, 1) < 0.34 ? IRON[1] : t > 0.4 ? STRAW[2] : IRON[3];
      }
      if (tag === 'tooth') return d > 0 ? 0 : O.creamHi;
      if (tag === 'light') return d > 0 ? 0 : fire(0.7);
      if (tag === 'nostril') return d > 0 ? 0 : hypot(ax - 2.6, y - 84.8) < 0.8 ? fire(0.7) : IRON[0];
      if (tag === 'brow' || tag === 'keel') return d > 0 ? 0 : mod(z, 3) < 0.8 ? GOLD[2] : GOLD[4];
      // Eyes like the peep-hole of a furnace.
      if (ax > 3.6 && y > 85 && y < 89.6 && z > 62 && z < 70) {
        const u = z - 66;
        const r = hypot(u / 2.8, (y - 87.3 + u * 0.16) / 1.15);
        if (r < 1) return d > 0 ? 0 : abs(u) < 0.45 ? 0x1c0e04 : fire(r < 0.6 ? 0.95 : 0.7);
        if (r < 1.45) return d > 0 ? 0 : IRON[0];
      }
      // The roof of his mouth.
      if (q.ny < -0.6 && ax < 3.6 && z > 61 && y < 82.4) return d > 0 ? 0 : fire(0.85 - (z - 61) * 0.025);
      if (q.ny < -0.3 && z > 61) return d > 0 ? 0 : GOLD[1];
      return scaled(q, 85 - z, atan2(x, y - 84) * 6.5, 4.2);
    },
  });
}
const jaw = () => carveForm({
  K: 1.6, pivot: JAW, box: [-9, 9, 72, 84, 55, 82], shell: 0.7, blend: 1.4, core: GOLD[0],
  shapes: [
    path('hide', [[0, 79.6, 60], [0, 77.4, 67], [0, 77.6, 77.4]], 4.6, 2.6, { flat: 1.15 }),
    ...both((s) => [
      ell('hide', [s * 5, 79.6, 60.4], [2.2, 2.8, 3.8]),
      path('tooth', [[s * 2.1, 78.8, 78], [s * 2.2, 81.6, 78.8]], 0.9, 0.2, { hard: true }),
      ...[0, 1, 2, 3].map((k) => path('tooth', [[s * (2.7 + k * 0.45), 79, 75 - k * 3.1], [s * (2.9 + k * 0.45), 81, 75 - k * 3.1]], 0.75, 0.18, { hard: true })),
      path('horn', [[s * 1.8, 75.6, 75], [s * 2.2, 72.8, 73]], 0.9, 0.2, { hard: true }),
    ]),
  ],
  paint(q) {
    const { x, y, z, d, tag } = q;
    if (tag === 'tooth') return d > 0 ? 0 : O.creamHi;
    if (tag === 'horn') return d > 0 ? 0 : IRON[2];
    if (q.ny > 0.5) return d > 0 ? 0 : abs(x) < 2.4 + (77 - z) * 0.06 ? fire(0.95 - (z - 60) * 0.03) : GOLD[1];
    if (q.ny < -0.5) { const v = mod(z, 3.2); return d > (v < 1 ? 0.6 : 0) ? 0 : v < 1 ? STRAW[3] : STRAW[1]; }
    return scaled(q, 85 - z, atan2(x, 84 - y) * 6, 4.2);
  },
});
/** Half a ring of the sun's rays, standing behind his head. */
const BAND = hoop('band', [0, 86, 52], 10.4, 1, 'z', { h: 0.9 });
const RAYS = Array.from({ length: 11 }, (_, k) => (k / 10 - 0.5) * 3.7);
const crown = () => carveForm({
  K: 1.6, pivot: CROWN, box: [-24, 24, 76, 110, 48, 56], core: GOLD[1],
  shapes: [
    { ...BAND, d: (x, y, z) => max(BAND.d(x, y, z), 84 - y - abs(x) * 0.42) },
    ...RAYS.map((a, k) => ({ ...path('ray', [[sin(a) * 9.6, 86 + cos(a) * 9.6, 52], [sin(a) * (k % 2 ? 16 : 22), 86 + cos(a) * (k % 2 ? 16 : 22), 50.4]], 1.5, 0.2, { hard: true, pow: 1.2 }), k })),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'band') return mod(atan2(q.x, q.y - 86) * 10.4, 2.4) < 0.8 ? GOLD[4] : GOLD[2];
    const t = q.shape.along(q.x, q.y, q.z);
    return t < 0.16 ? fire(0.75) : t > 0.7 ? GOLD[4] : q.shape.k % 2 ? GOLD[2] : GOLD[3];
  },
});

/* ------------------------------------------------------------ legs ------------------------------------------------------------ */

export const LEGS = [1, -1].flatMap((s) => [
  { id: s > 0 ? 'fl' : 'fr', side: s, front: true, hip: [s * 13, 41, 24], knee: [s * 16.8, 27, 18], hock: [s * 17.4, 12.6, 25], paw: [s * 17.4, 4.6, 27] },
  { id: s > 0 ? 'bl' : 'br', side: s, front: false, hip: [s * 12, 38, -25.6], knee: [s * 16.8, 26, -16], hock: [s * 17.4, 13.6, -29.6], paw: [s * 17.4, 4.6, -26] },
]);
/** The thigh, in scales as broad as a shield. */
function upper({ side: s, front, hip, knee }, cog) {
  const c = [hip[0] + s * 1.4, hip[1] - 2, hip[2] + (front ? -1 : 2)];
  /** There is a round window in the flank of it, with a wheel turning over the fire. */
  const window = (x, y, z) => max(hypot(y - cog.at[1], z - cog.at[2]) - cog.r - 0.8, (cog.at[0] - x) * s - 1.9);
  const sunk = (q) => ({ ...q, d: (x, y, z) => max(q.d(x, y, z), -window(x, y, z)) });
  return carveForm({
    K: 1.27, pivot: hip, box: around(hip, knee, [9, 6, 10, 9, 12, 12]), blend: 2.4, shell: 0.9, core: GOLD[0],
    shapes: [sunk(ell('hide', c, front ? [6.2, 11, 8.6] : [6.4, 11.4, 10])), hoop('well', [cog.at[0] - s * 0.7, cog.at[1], cog.at[2]], cog.r + 1.2, 0.9, 'x', { h: 1.7 }), path('hide', [[hip[0] + s, hip[1] - 6, hip[2] + (front ? -2 : 3)], knee], 6, 4.4), ell('light', knee, 4.6, { hard: true })],
    paint(q) {
      if (q.tag === 'light') return q.d > 0 ? 0 : abs(q.nx) > 0.8 ? GOLD[4] : fire(0.6);
      if (q.tag === 'well') return q.d > 0 ? 0 : GOLD[4];
      const r = hypot(q.y - cog.at[1], q.z - cog.at[2]);
      if ((q.x - hip[0]) * s > 0 && r < cog.r + 1.3) return q.d > 0 ? 0 : r < cog.r * 0.8 ? fire(0.75 - (r / cog.r) * 0.4) : IRON[0];
      if ((q.x - hip[0]) * s < -3) return q.d > 0 ? 0 : GOLD[1];
      return scaled(q, hip[1] + 12 - q.y, q.z - c[2] + 40, 5.6);
    },
  });
}
/** The shin: a spring wound tight round a rod of light, and a gold greave over the front of it. */
function lower({ front, knee, hock }) {
  const at = (t, z = 0) => knee.map((v, i) => v + (hock[i] - v) * t + (i === 2 ? z : 0));
  return carveForm({
    K: 1.3, pivot: knee, box: around(knee, hock, [6, 4.4, 6.4]), shell: 0, core: IRON[0],
    shapes: [
      tube('light', at(0.12), at(0.96), 1.9, 1.7), helix('spring', at(0.2), at(0.92), 3, 0.75, 6),
      path('greave', [at(0.1, front ? 2 : 2.6), at(0.5, front ? 3.4 : 4), at(0.98, front ? 2.4 : 2.2)], 2.6, 2.1, { hard: true, flat: 1.5 }),
      ell('hock', hock, 3.8, { hard: true }), path('spur', [at(0.98, -2), [hock[0], hock[1] + 2.6, hock[2] - 6.4]], 1.7, 0.3, { hard: true }),
    ],
    paint(q) {
      if (q.d > 0) return 0;
      if (q.tag === 'light') return fire(0.8);
      if (q.tag === 'spring') return sprung(q);
      if (q.tag === 'hock') return abs(q.nx) > 0.75 ? GOLD[4] : IRON[2];
      if (q.tag === 'spur') return GOLD[q.shape.along(q.x, q.y, q.z) > 0.5 ? 4 : 2];
      const t = q.shape.along(q.x, q.y, q.z);
      return t < 0.13 || t > 0.86 ? GOLD[4] : t < 0.2 || t > 0.8 ? GOLD[1] : abs(q.nx) < 0.45 ? GOLD[3] : GOLD[2];
    },
  });
}
const cannon = ({ hock, paw }) => carveForm({
  K: 1.3, pivot: hock, box: around(hock, paw, [5, 1.4, 5, 5, 2, 5]), core: IRON[0], shell: 0,
  shapes: [path('shaft', [hock, paw], 2.9, 3.2, { hard: true }), hoop('cuff', [(hock[0] + paw[0]) / 2, (hock[1] + paw[1]) / 2, (hock[2] + paw[2]) / 2], 3, 0.9, 'y', { h: 1.6 })],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'cuff' ? GOLD[4] : IRON[2]),
});
/** Three talons at the toe and one behind. */
const talons = ({ paw: [x, y, z] }) => carveForm({
  K: 1.3, pivot: [x, y, z], box: [x - 10.5, x + 10.5, 0, y + 4, z - 12, z + 17], core: GOLD[0], shell: 0.5, blend: 1.6,
  shapes: [
    ell('hide', [x, 4.2, z + 0.4], [4.8, 4, 4.8]),
    ...[-1, 0, 1].flatMap((k) => {
      const [dx, dz] = [k * 0.5, 1 - abs(k) * 0.16];
      const at = (d, h) => [x + k * 1.6 + dx * d, h, z + 1 + dz * d];
      return [path('hide', [at(0, 3.6), at(4, 3.8), at(7.6, 2.4)], 2.5, 1.9), path('claw', [at(7.4, 2.8), at(10.6, 3.2), at(14, 0.4)], 1.5, 0.25, { hard: true })];
    }),
    path('hide', [[x, 3.8, z - 2], [x, 3, z - 5.4]], 2.4, 1.7), path('claw', [[x, 3, z - 5.2], [x, 3, z - 7.6], [x, 0.4, z - 10]], 1.3, 0.25, { hard: true }),
  ].map((q) => ({ ...q, d: (a, b, c) => max(q.d(a, b, c), -b) })),
  paint(q) {
    if (q.tag === 'claw') return q.d > 0 ? 0 : q.shape.along(q.x, q.y, q.z) > 0.55 ? 0xfff6d8 : GOLD[4];
    return scaled(q, q.z - z + 20, q.x - x + 30, 3.8);
  },
});

/* ------------------------------------------------------------ wings ------------------------------------------------------------ */

/** Where each wing goes in, how long its two bones are, and its blades from the longest to the shortest. */
const WING = [10.4, 54.4, 16];
const ARM = 26;
const FORE = 31;
const BLADES = [66, 62, 56, 48, 38];
/** The bones are modelled straight out from the shoulder, and turned when he moves. */
const bone = (len, r0, r1, n) => (s) => carveForm({
  K: 1.4, box: [s > 0 ? -4 : -len - 5, s > 0 ? len + 5 : 4, -5, 5, -6, 6], core: IRON[0], shell: 0.7, blend: 1,
  shapes: [path('bone', [[0, 0, 0], [s * len, 0, 0]], r0, r1, { hard: true }), path('ram', [[s * 2, -0.6, -r0 - 0.8], [s * (len - 2), -0.4, -r1 - 0.8]], 0.95, 0.95, { hard: true }), ell('joint', [0, 0, 0], [r0 + 0.8, r0 + 0.2, r0 + 0.8], { hard: true })],
  paint(q) {
    if (q.tag === 'ram') return q.d > 0 ? 0 : abs(q.x) > len * 0.5 ? O.steelHi : O.copper;
    if (q.tag === 'joint') return q.d > 0 ? 0 : abs(q.ny) > 0.8 ? GOLD[4] : fire(0.65);
    const v = mod((abs(q.x) / len) * n, 1);
    return q.d > (v > 0.8 ? 0.7 : 0) ? 0 : v > 0.8 ? GOLD[4] : v < 0.08 ? GOLD[0] : q.ny > 0.3 ? GOLD[3] : GOLD[2];
  },
});
/** A blade like the hand of a great clock: gold at the edges, blued in the flat, cut through where it is widest, with sunlight in the cuts. */
const blade = (L, k) => (s) => {
  const wide = (t) => 5.8 * (0.34 + 0.66 * sin(PI * min(1, 0.1 + t * 0.78)) ** 0.8) * min(1, (1 - t) * 3.4) ** 0.7;
  const mid = (t) => -t * t * 5 + sin(t * PI) * 1.2;
  return carveForm({
    K: 1.15, box: [s > 0 ? -3 : -L - 1, s > 0 ? L + 1 : 3, -2, 2, -13, 8], core: BLUE[0], shell: 0,
    shapes: [{ tag: 'blade', hard: true, d(x, y, z) {
      const t = (x * s) / L;
      const c = min(1, max(0, t));
      const w = wide(c);
      const e = abs(z - mid(c));
      return max((e - w) * 0.9, abs(y) - 1.05 + (e / (w + 0.1)) * 0.5, -x * s - 1.4, x * s - L);
    } }, ell('pin', [0, 0, 0], [2.6, 1.7, 2.6], { hard: true })],
    paint(q) {
      if (q.d > 0) return 0;
      if (q.tag === 'pin') return GOLD[4];
      const t = max(0, (q.x * s) / L);
      const w = wide(min(1, t));
      const off = q.z - mid(min(1, t));
      const e = w - abs(off);
      if (e < 1.05 || t > 0.93) return GOLD[off > 0 ? 4 : 3];
      if (abs(off) < 0.75) return GOLD[3];
      // The cuts.
      const cut = mod(t * L, 9);
      if (t > 0.1 && t < 0.72 && cut > 1.6 && cut < 7.4 && abs(abs(off) - w * 0.48) < 0.7) return fire(0.9 - t * 0.6);
      return BLUE[(k + floor(t * L / 9)) % 2 ? 1 : 0];
    },
  });
};

/* ------------------------------------------------------------ what falls in from the roof ------------------------------------------------------------ */

/** A piece of the Orrery's works as the stage wants it, `size` metres to a design unit, standing on its own middle. */
const thing = (make, size) => () => forged(forgedKind([{ id: 'it', parent: null, pivot: [0, 0, 0], make }], size)).root;
const BRASS = [O.brassLo, O.brassDim, O.brass, O.brassMid, O.brassHi];
/** A great wheel, a blued one, a clock weight with its hook, and a bob off a pendulum. Each is some five metres over. */
export const WORKS = [
  thing(() => wheel({ r: 12, teeth: 22, spokes: 6, thick: 1.6, axis: 'z', K: 1.5, ramp: BRASS, hub: 0.26 }), 0.21),
  thing(() => wheel({ r: 12, teeth: 16, spokes: 5, thick: 1.9, axis: 'z', K: 1.5, ramp: [...BLUE, 0xa8c8f8], hub: 0.3 }), 0.2),
  thing(() => carveForm({
    K: 1.5, box: [-7, 7, -13, 15, -7, 7], core: O.brassLo,
    shapes: [lathe('weight', [0, -12, 0], [[0, 4], [1.4, 5.6], [3, 5.6], [3.4, 4.9], [18, 4.9], [18.4, 5.6], [20, 5.6], [21.6, 3.4]], 'y'), path('hook', [[0, 9, 0], [0, 12, 0], [2.6, 13.6, 0]], 1.2, 0.9, { hard: true })],
    paint: (q) => (q.d > 0 ? 0 : q.tag === 'hook' ? IRON[2] : hypot(q.x, q.z) > 5 ? O.brassHi : mod(q.y, 5) < 0.7 ? O.brassDim : mod(atan2(q.x, q.z), PI / 2) < 0.24 ? O.brassMid : O.brass),
  }), 0.2),
  thing(() => carveForm({
    K: 1.5, box: [-13, 13, -13, 13, -4, 4], core: O.brassLo,
    shapes: [ell('bob', [0, 0, 0], [11, 11, 3]), hoop('rim', [0, 0, 0], 11, 1.3, 'z')],
    paint(q) {
      if (q.d > 0) return 0;
      if (q.tag === 'rim') return O.brassHi;
      // The sun's face, as every bob in the hall has it.
      const r = hypot(q.x, q.y);
      const ray = abs(mod((atan2(q.x, q.y) / TAU) * 12, 1) - 0.5) * 2;
      return r < 4.4 ? GOLD[4] : r < 5.2 ? BLUE[0] : ray > r * 0.085 ? GOLD[3] : BLUE[r < 9.6 ? 1 : 0];
    },
  }), 0.2),
];

/* ------------------------------------------------------------ putting him together ------------------------------------------------------------ */

const COGS = LEGS.map((L) => ({ id: `cog_${L.id}`, on: `${L.id}u`, r: L.front ? 5.2 : 5.8, at: [L.hip[0] + L.side * 6.6, L.hip[1] - (L.front ? 0.6 : 1.4), L.hip[2] + (L.front ? -1 : 1.6)] }));
const SPEC = [
  { id: 'body', parent: null, pivot: BODY, make: body },
  { id: 'core', parent: 'body', pivot: SUN, make: sunCore },
  { id: 'shell', parent: 'body', pivot: SUN, make: sunShell },
  ...NECK.slice(0, -1).map((at, i) => ({ id: `neck${i}`, parent: i ? `neck${i - 1}` : 'body', pivot: at, make: () => length(NECK, NECK_R, i, 1) })),
  { id: 'head', parent: 'neck4', pivot: HEAD, make: head },
  { id: 'jaw', parent: 'head', pivot: JAW, make: jaw },
  { id: 'crown', parent: 'head', pivot: CROWN, make: crown },
  ...TAIL.slice(0, -1).map((at, i) => ({ id: `tail${i}`, parent: i ? `tail${i - 1}` : 'body', pivot: at, make: () => length(TAIL, TAIL_R, i, -1, i === TAIL.length - 2 ? sting : null) })),
  ...LEGS.flatMap((L) => [
    { id: `${L.id}u`, parent: 'body', pivot: L.hip, make: () => upper(L, COGS.find((w) => w.on === `${L.id}u`)) },
    { id: `${L.id}l`, parent: `${L.id}u`, pivot: L.knee, make: () => lower(L) },
    { id: `${L.id}c`, parent: `${L.id}l`, pivot: L.hock, make: () => cannon(L) },
    { id: `${L.id}p`, parent: `${L.id}c`, pivot: L.paw, make: () => talons(L) },
  ]),
  ...COGS.map((w) => ({ id: w.id, parent: w.on, pivot: w.at, make: () => wheel({ r: w.r, teeth: 12, spokes: 5, thick: 0.9, K: 1.4, ramp: BLUE, hub: 0.3 }) })),
  ...[1, -1].flatMap((s) => [
    { id: `wing${s}`, parent: 'body', pivot: [s * WING[0], WING[1], WING[2]] },
    { id: `arm${s}`, parent: `wing${s}`, pivot: [s * WING[0], WING[1], WING[2]], make: () => bone(ARM, 3.4, 2.7, 2)(s) },
    { id: `fore${s}`, parent: `arm${s}`, pivot: [s * (WING[0] + ARM), WING[1], WING[2]], make: () => bone(FORE, 2.8, 2.1, 2)(s) },
    ...BLADES.map((L, k) => ({ id: `blade${s}${k}`, parent: `fore${s}`, pivot: [s * (WING[0] + ARM + FORE), WING[1] + (2 - k) * 0.7, WING[2]], make: () => blade(L, k)(s) })),
  ]),
];

/**
 * Sets his wings: `open` from folded (0) to a fan (1), `lift` the turn of them upward from level, `tilt` how far the fan
 * is turned to face ahead, and `sweep` how far the whole of it is brought forward. The right goes a little after the left.
 */
const FOLDED = { arm: 1.02, fore: -1.16, blades: [1.72, 1.76, 1.8, 1.84, 1.88] };
const FANNED = { arm: -0.12, fore: 0.12, blades: [-0.02, 0.3, 0.62, 0.94, 1.26] };
export function poseWings(wings, { open, lift, tilt, sweep }) {
  for (const w of wings) {
    const s = w.side;
    const k = s > 0 ? 1 : 0.95;
    const at = (a, b) => a + (b - a) * open * k;
    const arm = at(FOLDED.arm, FANNED.arm);
    const fore = at(FOLDED.fore, FANNED.fore);
    w.root.rotation.set(tilt * k, -sweep * s * k, lift * s * (s > 0 ? 1 : 0.98));
    w.arm.rotation.y = arm * s;
    w.fore.rotation.y = (fore - arm) * s;
    w.blades.forEach((b, i) => { b.rotation.y = (at(FOLDED.blades[i], FANNED.blades[i]) - fore) * s; });
  }
}

let kind = null;
export function buildSunwyrm() {
  kind ||= forgedKind(SPEC, S);
  const { root, groups: g, mat } = forged(kind);
  const legs = LEGS.map((L) => legOf(L, { u: g[`${L.id}u`], l: g[`${L.id}l`], c: g[`${L.id}c`], p: g[`${L.id}p`] }, BODY));
  const wings = [1, -1].map((s) => {
    g[`wing${s}`].rotation.order = 'YZX';
    return { side: s, root: g[`wing${s}`], arm: g[`arm${s}`], fore: g[`fore${s}`], blades: BLADES.map((_, k) => g[`blade${s}${k}`]) };
  });
  const parts = {
    unit: S, body: g.body, at: [BODY[1], BODY[2]], neck: NECK.slice(0, -1).map((_, i) => g[`neck${i}`]), head: g.head, jaw: g.jaw, crown: g.crown,
    tail: TAIL.slice(0, -1).map((_, i) => g[`tail${i}`]),
    haunch: [0, -25.6], withers: [3, 24], legs, wings, eyes: g.head,
    sun: { core: g.core, shell: g.shell },
    cogs: COGS.map((w) => ({ g: g[w.id], turn: 6.4 / w.r })),
    strikers: [{ node: g.jaw, kind: 'blade' }, { node: g[`tail${TAIL.length - 2}`], kind: 'tail' }, ...wings.map((w) => ({ node: w.blades[0], kind: 'blade' })), ...legs.filter((l) => l.front).map((l) => ({ node: l.p, kind: 'claw' }))],
  };
  g.head.scale.setScalar(1.18);
  poseWings(wings, { open: 0, lift: 1.2, tilt: 0, sweep: 0 });
  return { root, mat, parts, tris: kind.tris };
}
