import { hash3 } from '../engine/voxel.js';
import { carveEven, carveForm, clamp01, ell, horn, joinForms, lathe, less, loft, ramp01, shine, toneAt, vnoise } from './giantForm.js';

/**
 * The Sand Spine Worm, carved in pieces: plated rings that lap one over the next from its head to its tail, long bone
 * spines standing in iron-grey sockets along its back, and a head that is all maw: five petals of hide and tooth hinged
 * about a red ribbed throat, each ending in a talon. One unit is 0.05 m (0.13 m in the world: it is drawn at 2.6); +z is
 * the way it faces. The rings are the same three over and over, larger and smaller (src/entities/sandworm.js).
 */
const { abs, atan2, cos, floor, max, sin, sqrt, PI } = Math;
const TAU = PI * 2;
const K = 2;

const TAN = [0x38241a, 0x634630, 0x8c6a47, 0xae8b60, 0xc9a97c, 0xdfc79c];
const BAND = [0x150b07, 0x28160d, 0x3f2516, 0x5a3923, 0x775034];
const PALE = [0x5b4029, 0x86654a, 0xad8a68, 0xcbab86, 0xe4cba6];
const DUST = [0xa8854f, 0xc7a469, 0xdcc083];
const BONE = [0x4b3520, 0x7d5e3a, 0xb08d5b, 0xd8bb86, 0xf5e8c6];
const IRON = [0x0f0e0e, 0x211f1e, 0x383533, 0x55504c, 0x7a736c];
const FLESH = [0x1c0304, 0x3c080a, 0x651417, 0x902824, 0xb5463c, 0xd67464];
const TOOTH = [0x8a6c45, 0xc9ae7e, 0xeedfba, 0xfffaf0];
const SAND = [0xa98a52, 0xc3a266, 0xd6b97c, 0xe6cf98];

/** Lengths, in units: from one ring to the next, from the head's joint to its first ring, and to where its petals hang. */
export const WORM = {
  ring: 5.6, first: 4.2, hinge: [9.3, 6.6], petals: 5, tongue: [5, 5.2],
  /** How big each ring is, from its head to its tail; the tail's own piece comes after the last. */
  sizes: [0.9, 0.88, 0.93, 0.98, 1.02, 1.04, 1.04, 1.02, 0.99, 0.95, 0.9, 0.83, 0.75, 0.66, 0.56, 0.46],
  round: 10.4,
};

const lit = (q, more = 0) => clamp01(shine(q, { base: 0.5, top: 0.3, front: 0, fold: 0.4, mottle: 0.12, size: 3.6, seed: 5 }) + more);
const bone = (q, ramp = BONE) => {
  if (q.d > 0) return 0;
  const t = q.shape.along?.(q.x, q.y, q.z) ?? 0.5;
  const ringed = (t * 9) % 1 < 0.16 && t < 0.8 ? -0.24 : 0;
  return toneAt(ramp, clamp01(0.2 + t * 0.72 + q.ny * 0.12 + ringed));
};

/** Round it: how far through its length, `a` from its spine (0) to its belly (PI), which of `n` plates, and how near that plate's edge. */
const P = { a: 0, id: 0, edge: 0 };
function plate(x, y, z, n, step) {
  const a = atan2(x, y);
  const row = floor((z + 2.1) / step);
  const f = (a / TAU) * n + (row & 1) * 0.5 + 40;
  P.a = abs(a);
  P.id = hash3(((floor(f) % n) + n) % n, row, 3, 7);
  P.edge = 0.5 - abs(f - floor(f) - 0.5);
  return P;
}
const at = (rows, v) => {
  if (v <= rows[0][0]) return rows[0][1];
  for (let i = 1; i < rows.length; i++) if (v <= rows[i][0]) return rows[i - 1][1] + ((rows[i][1] - rows[i - 1][1]) * (v - rows[i - 1][0])) / (rows[i][0] - rows[i - 1][0]);
  return rows[rows.length - 1][1];
};
/** A ring of hide turned about z through `rows` [z, radius], cut into plates over its back and creased across its belly. */
const hide = (rows, n = 15) => ({
  tag: 'hide', hard: true,
  d(x, y, z) {
    const r = sqrt(x * x + (y * 1.05) ** 2);
    const p = plate(x, y, z, n, 3.3);
    const over = 1 - ramp01(1.7, 2.3, p.a);
    // Each plate is domed a little, and its edge is a groove.
    const cut = over * (p.edge < 0.09 ? 0.55 : 0.12 * (1 - 2 * p.edge)) + (1 - over) * 0.3 * (0.5 + 0.5 * cos(z * 2.4));
    const d = (r - at(rows, z) + cut) * 0.86;
    return max(d, rows[0][0] - z, z - rows[rows.length - 1][0]);
  },
});
/** Plated hide: tan with dark bands, blotched, paler and softer under it, and sand lying wherever it can. */
function skin(q, band = 0, n = 15) {
  if (q.d > 0) return 0;
  const p = plate(q.x, q.y, q.z, n, 3.3);
  const l = lit(q, (p.id - 0.5) * 0.2);
  const under = ramp01(1.75, 2.25, p.a + (vnoise(q.x / 3, q.y / 3, q.z / 3, 12) - 0.5) * 0.4);
  if (under > 0.5) return toneAt(PALE, l * 0.9 - 0.1 * (cos(q.z * 2.4) > 0.5 ? 1 : 0));
  if (p.edge < 0.09) return toneAt(BAND, l * 0.5);
  const blot = vnoise(q.x / 5 + 9, q.y / 5, q.z / 5, 21) > 0.7;
  if (q.ny > 0.62 && vnoise(q.x / 2.2, q.y / 2.2, q.z / 2.2, 33) > 0.68) return toneAt(DUST, l);
  if (band > 0.5 || (blot && band > 0)) return toneAt(BAND, l * 0.95);
  return toneAt(blot ? BAND : TAN, l + (blot ? 0 : 0.06));
}

/** A spine at angle `deg` from the top of its back, `len` long, swept back as it goes: it swims head first. */
const spine = (deg, len, r, z, R = 9.8, side = 1) => {
  const t = (deg * PI) / 180;
  const [s, c] = [sin(t) * side, cos(t)];
  const o = [s * R, c * R * 0.96, z];
  return [
    ell('socket', [s * (R + 0.2), c * (R + 0.2) * 0.96, z], [r * 1.55, r * 1.55, r * 1.75], { hard: true }),
    horn('spine', o, [s, c, -0.36], len, r, [-s * len * 0.12, -c * len * 0.12, -len * 0.5]),
  ];
};
const RING = [[-4.2, 10.3], [-3.4, 11.2], [-2.3, 11.3], [-2, 10.7], [-0.6, 10.4], [1.2, 9.9], [3.4, 9.1], [5.6, 7.8]];
/** One ring of its body; the dark band is the lip that laps over the next. */
const ring = (spines, seed) => () => carveForm({
  K: 1.8, box: [-19, 19, -12, 23, -13, 6], shell: 0, core: BAND[1],
  shapes: [hide(RING), ...spines],
  paint(q) {
    if (q.tag === 'spine') return bone(q);
    if (q.tag === 'socket') return q.d > 0 ? 0 : toneAt(IRON, lit(q, 0.02 + (vnoise(q.x * 1.3, q.y * 1.3, q.z * 1.3, seed) - 0.5) * 0.3));
    return skin(q, q.z < -2.8 + (vnoise(q.x / 1.6, q.y / 1.6, seed, 3) - 0.5) * 1.4 ? 1 : 0);
  },
});
const two = (deg, ...o) => [...spine(deg, ...o), ...spine(deg, ...o.concat(o.length > 3 ? [] : [9.8]), -1)];

const tail = () => carveEven({
  K, box: [-13, 13, -11, 13, -25, 6], shell: 0, core: BAND[1],
  shapes: [
    hide([[-21, 1.2], [-17, 3], [-12.3, 4.9], [-12, 6.3], [-8.4, 6.6], [-8, 7.4], [-4.2, 8.2], [-3.9, 9.6], [-1, 9.4], [5.6, 7.8]], 11),
    horn('spine', [0, 0, -19], [0, 0.35, -1], 6, 1.7, [0, 2.4, 0]),
    horn('spine', [2.2, 0.6, -16], [1, 0.3, -0.8], 6.5, 1.4, [-1.4, 0.6, -3]),
    horn('spine', [0, 5.4, -10], [0, 1, -0.6], 7, 1.6, [0, -1, -4]),
    horn('spine', [0, 8, -3], [0, 1, -0.45], 8, 1.8, [0, -1, -4.4]),
  ],
  paint: (q) => (q.tag === 'spine' ? bone(q) : skin(q, q.z < -8.8 && q.z > -12.4 ? 1 : 0, 11)),
});

/* ------------------------------------------------------------ its head ------------------------------------------------------------ */

/** A point `r` out from the middle of the maw, at angle `a` round it from the top. */
const round = (a, r, z) => [sin(a) * r, cos(a) * r, z];
const throat = [[-7, 1.6], [-4, 2.6], [0, 4.6], [4, 7.2], [9, 9.2]];
const inside = (z) => at(throat, z);
/** The bulb its petals hang from: hide without, and within a red throat, ribbed, with two rings of teeth raked down it. */
const head = () => carveEven({
  K: 1.95, box: [-20, 20, -19, 20, -10, 10], shell: 0, core: FLESH[1],
  shapes: [
    less(hide([[-6, 7.6], [-3.6, 9.4], [-1.2, 10.4], [0.4, 11.4], [3, 11.9], [5.6, 11.2], [7.4, 9.9]], 13), lathe('hole', [0, 0, 0], throat, 'z')),
    // Between each petal and the next a horn stands back out of an iron socket.
    ...[36, 108].flatMap((deg) => {
      const a = (deg * PI) / 180;
      return [
        ell('socket', round(a, 11, 2.2), [2.6, 2.6, 2.7], { hard: true }),
        horn('spine', round(a, 11, 2.2), [sin(a), cos(a), -0.5], 9.5, 1.9, [-sin(a) * 1.6, -cos(a) * 1.6 + 1, -4]),
      ];
    }),
    ...[[0.2, 12, 2.6, 0.62], [4, 14, 3, 0.75]].flatMap(([z, n, len, r], k) => Array.from({ length: n }, (_, i) => {
      const a = ((i + (k ? 0.5 : 0)) / n) * TAU;
      return horn('tooth', round(a, inside(z) + 0.3, z), [-sin(a), -cos(a), -0.55], len, r, [0, 0, -0.8]);
    })),
  ],
  paint(q) {
    if (q.tag === 'spine') return bone(q);
    if (q.tag === 'tooth') return bone(q, TOOTH);
    if (q.d > 0) return 0;
    if (q.tag === 'socket') return toneAt(IRON, lit(q));
    const r = sqrt(q.x * q.x + q.y * q.y);
    if (r < inside(q.z) + 1.1 || q.z > 7) return gullet(q, ramp01(-6, 6, q.z));
    return skin(q, q.z < -1.6 ? 1 : 0, 13);
  },
});
/** Wet red flesh in rings, darker the deeper in: `out` 0 to 1. */
const gullet = (q, out) => {
  const rib = 0.5 + 0.5 * sin(q.z * 2.3 + vnoise(q.x / 2, q.y / 2, q.z / 2, 8) * 2);
  return toneAt(FLESH, clamp01(out * 0.62 + rib * 0.22 - 0.05 + (vnoise(q.x, q.y, q.z, 14) - 0.5) * 0.14));
};

/** Bent across, to lie round the maw. */
const BOW = 21;
const bowed = (s) => ({ ...s, d: (x, y, z) => s.d(x, y + (x * x) / BOW, z) });
const PETAL = [[-2.4, 0, 0.1, 5.2, 1.9, 1.5], [1, 0, 0.7, 6.4, 2.3, 1.8], [5, 0, 0.5, 6.2, 2.4, 1.8], [9, 0, -1.5, 5, 2.2, 1.7], [12.4, 0, -4.4, 3.5, 1.9, 1.5], [15.2, 0, -7.2, 1.7, 1.4, 1.2]];
const inner = (x, z) => at(PETAL.map(([p, , c, , , r]) => [p, c - r]), z) - (x * x) / BOW;
const wide = (z) => at(PETAL.map(([p, , , w]) => [p, w]), z);
/** One petal of its maw, from its hinge, tooth side down: a keeled plate of hide, a red lining set with teeth, and a talon. */
const petal = (crown) => () => carveEven({
  K: 2, box: [-9, 9, -20, crown ? 15 : 9, -9, 23], shell: 0, core: FLESH[2], blend: 1,
  shapes: [
    bowed(loft('petal', 'z', PETAL)),
    bowed(loft('keel', 'z', [[-1.6, 0, 2, 1.2, 1.2, 1.6], [3, 0, 2.6, 1.5, 1.3, 1.8], [8, 0, 1, 1.2, 1.1, 1.6], [13, 0, -4, 0.8, 0.9, 1.4]], { hard: true })),
    horn('talon', [0, -6.7, 14], [0, -0.5, 0.86], 7, 1.5, [0, -3.2, -0.4]),
    ...(crown ? [ell('socket', [0, 2.8, 2.6], [2.2, 1.9, 2.4], { hard: true }), horn('spine', [0, 2.4, 2.6], [0, 1, -0.35], 11, 1.9, [0, -0.6, -6])] : []),
    // Fangs down both its edges, that lock with its neighbours', and rows of them across it.
    ...[1.2, 3.6, 6, 8.3, 10.4, 12.3].flatMap((z, i) => {
      const x = wide(z) - 0.7;
      const len = [2.4, 3.1, 3.5, 3.2, 2.8, 2.3][i];
      return [1, -1].map((s) => horn('tooth', [s * x, inner(x, z) + 1.1, z], [s * 0.42, -1, -0.12], len, 0.78, [0, 0, -0.9]));
    }),
    ...[[2.2, 2.2, 2.6], [5.6, 1.9, 2.8], [9.2, 1.6, 2.4]].flatMap(([z, x, len]) => [1, -1].map((s) => horn('tooth', [s * x, inner(x, z) + 0.5, z], [0, -1, -0.5], len, 0.72, [0, 0, -0.9]))),
  ],
  paint(q) {
    if (q.tag === 'tooth' || q.tag === 'talon') return bone(q, q.tag === 'tooth' ? TOOTH : BONE);
    if (q.tag === 'spine') return bone(q);
    if (q.d > 0) return 0;
    if (q.tag === 'socket') return toneAt(IRON, lit(q));
    const mid = at(PETAL.map(([p, , c]) => [p, c]), q.z) - (q.x * q.x) / BOW;
    if (q.y < mid - 0.25) return gullet(q, 0.62 + ramp01(0, 12, q.z) * 0.3);
    if (abs(q.x) > wide(q.z) - 0.8) return toneAt(BAND, lit(q) * 0.7);
    // Scutes across it, each lapping the next toward the tip, and a pale keel.
    const f = (q.z + 3 + abs(q.x) * 0.35) / 2.7;
    const l = lit(q, 0.02);
    if (q.tag === 'keel') return toneAt(PALE, l * 0.8);
    if (f - floor(f) < 0.16) return toneAt(BAND, l * 0.5);
    if (vnoise(q.x / 3 + 4, q.y / 3, q.z / 3, 25) > 0.66) return toneAt(BAND, l);
    return toneAt(TAN, l * 0.95 + (hash3(floor(f), q.x > 0 ? 1 : 0, 4, 9) - 0.5) * 0.12);
  },
});

/** Its tongue: fat, ridged across and grooved down the middle. */
const tongue = (len, r0, r1, end) => () => carveEven({
  K: 2.4, box: [-4, 4, -3, 3, -2, len + 3], shell: 0, core: FLESH[2],
  shapes: [loft('tongue', 'z', [[-1.4, 0, 0, r0 * 0.9, r0 * 0.55, r0 * 0.5], [0, 0, 0, r0, r0 * 0.6, r0 * 0.55], [len, 0, 0, r1, r1 * 0.6, r1 * 0.55], ...(end ? [[len + 1.9, 0, 0.2, r1 * 0.5, r1 * 0.35, r1 * 0.3]] : [[len + 1, 0, 0, r1 * 0.9, r1 * 0.5, r1 * 0.5]])])],
  paint: (q) => (q.d > 0 ? 0 : abs(q.x) < 0.45 && q.ny > 0.3 ? FLESH[1] : toneAt(FLESH, clamp01(0.62 + q.ny * 0.22 + (sin(q.z * 3.2) > 0.4 ? 0.14 : 0)))),
});

/** Sand thrown up in a ring where its body goes into the ground. */
const heap = () => carveForm({
  K: 0.9, box: [-21, 21, -2, 7, -21, 21], shell: 0, core: SAND[0],
  shapes: [{
    tag: 'sand', hard: true,
    d(x, y, z) {
      const a = atan2(x, z);
      const r = sqrt(x * x + z * z);
      const n = vnoise(sin(a) * 2.6 + 5, cos(a) * 2.6 + 5, 1, 41);
      const top = 1.6 + 4 * n;
      const w = 4.6 + 3.4 * n;
      const u = (r - 12) / w;
      return (y - top * max(0, 1 - u * u) + 0.6) * 0.7;
    },
  }],
  paint: (q) => (q.d > 0 || q.y < -1 ? 0 : toneAt(SAND, clamp01(0.42 + q.ny * 0.24 + (vnoise(q.x / 2.6, q.y, q.z / 2.6, 6) - 0.5) * 0.6))),
});

let form = null;
export const sandwormForm = () => (form ||= joinForms(null, 0.05, [
  ['neck', ring([...two(40, 5.5, 1.35, -1.6, 9.8), ...two(96, 4.4, 1.2, -1.6, 9.8)], 1)],
  ['ringA', ring([...two(21, 10, 1.9, -1.5, 9.8), ...two(78, 6.4, 1.5, -1.8, 9.8)], 2)],
  ['ringB', ring([...spine(0, 12, 2.1, -1.4), ...two(49, 8, 1.7, -1.7, 9.8), ...two(98, 4.6, 1.2, -1.8, 9.8)], 3)],
  ['tail', tail], ['head', head], ['petal', petal(false)], ['hood', petal(true)],
  ['tongue0', tongue(5, 2.6, 2.1, false)], ['tongue1', tongue(5.2, 2.1, 1.8, false)], ['tongue2', tongue(4.6, 1.8, 1.3, true)], ['heap', heap],
]));
