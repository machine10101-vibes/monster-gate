import { carveForm, ell, hoop, joinForms, lathe, loft, pair, path } from '../giantForm.js';
import { cut } from '../manForm.js';
import { GLOW } from '../piratePaint.js';
import { BRASS, COPPER, ENAMEL, PIT, STAR, STEEL, brass, copper, enamel, fract, helix, jewel, pair3, plain, steel, stuff, wheel } from './clockPaint.js';

/**
 * The Clockwork Hound of the Starfall Orrery, carved in pieces: a coursing dog, all chest and leg, and every joint of it an engine. Its
 * breast is a shell of night-blue enamel with the sun on it; behind that are four brass ribs, and the drum with its mainspring can be seen
 * going round between them. It has no belly: its waist is a coil of blued steel on a rod, that is drawn shut when it crouches and flies
 * open when it springs. Its neck is another, under four brass lames that part as it shoots its head out. The key stands up out of its back,
 * and its tail ends in the bob of a clock.
 *
 * One unit is 0.05 m; +z is the way it faces. Every piece is carved about the joint it hangs from (src/entities/wolfRig.js, which moves
 * it, and src/entities/grand/mobs/clockhound.js for what no wolf has); of two that match it is the left one.
 */
const { abs, atan2, cos, hypot, max, PI, sin, sqrt } = Math;
const TAU = PI * 2;
const K = 2;
const H = { hard: true };

/** Where the pieces hang, in units: over the ground for the chest, and from what each hangs on for the rest. */
export const CLOCK = {
  chest: [0, 24.2, 6], loin: [0, 1.4, -7.6], rump: [0, -0.2, -7.4], neck: [0, 3.6, 7.2], head: [0, 8.6, 5.4], jaw: [0, -0.8, 1.8], ear: [1.6, 3, -0.6], big: 1,
  hackle: [0, 5.4, 3.2], mane: [0, 3.6, -2.4],
  blade: [2.9, 0.4, 3.4], arm: [0.5, -3.8, 1.3], fore: 8.4, wrist: 10.6, thigh: [2.8, -1.6, -2.8], shank: 9.2, hock: 10.6, toes: [0, -6, 2.4],
  tail: [0, 1.7, -7], tails: [5.8, 6.2, 5.6], paw: 2.8, pad: 1.2,
  // Where its feet belong as it stands (how far out, how far forward), how far down it lies, and how high its spine is on its side.
  under: [[0.8, 10.4], [0.96, -15.8]], lie: 11.5, flat: 11,
  /** Where its neck bends, from the foot of it; its key and its drum, from its chest; and the wheels at its shoulders and its knees. */
  bend: [0, 4.6, 2.6], coil: 5, key: [0, 6.2, -2.8], drum: [0, -1.2, -2.8], cogF: [2.75, -3.8, 1.3], cogK: [2, -9.2, 0.2],
  /** How long its waist is. */
  waist: 6.6,
};

/* ------------------------------------------------------------ the body ------------------------------------------------------------ */

/** A sun of eight rays, `R` to the tips of them, at (u, v) from its middle. */
const sun = (u, v, R) => { const r = hypot(u, v); return r < R * (0.42 + 0.58 * max(0, cos(atan2(u, v) * 4)) ** 3); };
/** How far a place on a plate is towards its edge, 1 at it: brass round the edge, and enamel within. */
const plate = (q, edge, rim = 0.8) => (edge > rim ? brass(q, 0.18) : enamel(q, 0.02));

const chest = () => ({
  K, box: [-5.8, 5.8, -9.4, 7.8, -9, 12.6], core: BRASS[1], blend: 1,
  shapes: [
    cut(ell('shell', [0, 0.1, 5.6], [4.3, 6.6, 5.9], H), (x, y, z) => 2.4 - z),
    path('bright', [[0, 5.2, 9.4], [0, 5.9, 4], [0, 5.4, -3], [0, 3.4, -7.6]], 1.05, 0.9, H), path('bright', [[0, -7, 6], [0, -7.5, 1.4], [0, -5.4, -4.6], [0, -2.4, -7.6]], 0.95, 0.75, H),
    ...[4.35, 4.3, 4, 3.5].map((w, i) => {
      const z = 1 - i * 2.4;
      return pair(path('rib', [[0.4, 5.5 - i * 0.3, z + 0.9], [w * 0.74, 4.2 - i * 0.2, z + 0.5], [w, 0.4, z - 0.2], [w * 0.8, -4.4 + i * 0.55, z + 0.3], [0.4, -7.2 + i * 1.3, z + 1.2]], 0.56, 0.48, H));
    }),
    hoop('bright', [0, 1.4, -7.5], 3, 0.85, 'z'), lathe('bright', [0, 7, -2.8], [[0, 1.4], [0.8, 2.2], [1.8, 2.2]]),
    // What the drum turns on.
    pair(ell('jewel', [4.4, -1.2, -2.8], [0.7, 0.9, 0.9], H)),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'rib') return brass(q, q.nx * Math.sign(x) > 0.5 ? 0.16 : 0);
    if (tag !== 'shell') return stuff(q);
    if (z < 3.3) return brass(q, 0.18);
    // On its breast the sun, and a line of gold about it.
    const r = hypot(x, y + 1.6);
    if (z > 8.4 && sun(x, y + 1.6, 3.4)) return BRASS[r < 1 ? 5 : 4];
    if (z > 6 && abs(hypot(x / 3.9, (y + 0.8) / 5.2) - 0.96) < 0.06) return brass(q, 0.2);
    return enamel(q, 0.04);
  },
});

/** The drum: its mainspring wound flat inside, with the light behind it. */
const drum = () => ({
  K, box: [-3.2, 3.2, -5.4, 5.4, -5.4, 5.4], core: BRASS[1],
  shapes: [
    { tag: 'wound', hard: true, d(x, y, z) { const r = hypot(y, z); return max(r - 4, abs(x) - (fract(r / 1.7 - atan2(z, y) / TAU) < 0.5 ? 2.6 : 1.6)); } },
    wheel('bright', 5, 0.7, 16, 5, { deep: 1, rim: 0 }), lathe('steel', [-2.9, 0, 0], [[0, 0.9], [5.8, 0.9]], 'x'),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag !== 'wound') return stuff(q);
    const r = hypot(q.y, q.z);
    if (r > 3.6) return brass(q);
    return abs(q.x) > 1.9 ? ENAMEL[abs(q.nx) > 0.6 ? 3 : 1] : (r < 1.6 ? 0xffe6a0 : r < 2.8 ? 0xffb43c : 0xe07818) | GLOW;
  },
});
/** The key, and the wheel at the foot of it, turning about the height of it. */
const key = () => ({
  K: 2.2, box: [-5, 5, -0.4, 9.6, -3.4, 3.4], core: BRASS[1],
  shapes: [
    { tag: 'bright', hard: true, d: (x, y, z) => { const [r, u] = [hypot(x, z), fract((atan2(x, z) / TAU) * 14)]; return max(r - 2.2 - (abs(u - 0.5) < 0.27 ? 0.8 : 0), abs(y - 0.9) - 0.5); } },
    path('steel', [[0, 0, 0], [0, 4.8, 0]], 0.75, 0.75, H), pair(hoop('bow', [2.35, 6.2, 0], 1.75, 0.72, 'z', { h: 1.2 })), ell('bow', [0, 4.7, 0], [1.1, 1, 1], H), pair3(ell('jewel', [0, 6.2, 0.8], [0.7, 0.8, 0.5], H)), ell('bow', [0, 6.2, 0], [0.9, 1.3, 0.8], H),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'bow' ? brass(q, 0.1) : stuff(q)),
});

/** What its waist slides on; and the waist, along -z, as long as it is at rest. */
const loin = () => ({ K, box: [-1.6, 1.6, -1.6, 1.6, -8, 1], core: STEEL[1], shapes: [path('steel', [[0, 0, 0.4], [0, 0, -7]], 0.85, 0.85, H)], paint: (q) => (q.d > 0 ? 0 : STEEL[q.ny > 0.3 ? 5 : q.ny > -0.4 ? 3 : 1]) });
const waist = () => ({
  K, box: [-4, 4, -4, 4, -CLOCK.waist - 1, 1], core: ENAMEL[1], shapes: [helix('spring', [0, 0, 0], [0, 0, -CLOCK.waist], 2.75, 0.72, 3.5)],
  paint: (q) => (q.d > 0 ? 0 : spring(q)),
});
/** Steel that has been blued, with the light along the top of it. */
const spring = (q) => (q.ny + q.nz * 0.3 > 0.55 ? STEEL[4] : ENAMEL[q.ny > 0 ? 4 : q.ny > -0.6 ? 3 : 2]);

const rump = () => ({
  K, box: [-4.8, 4.8, -5.4, 6.2, -9.4, 2.4], core: ENAMEL[0], blend: 1,
  shapes: [
    cut(ell('shell', [0, 0, -2.8], [4, 4.7, 5.6], H), (x, y, z) => z - 0.8), hoop('bright', [0, 0, 1], 3, 0.85, 'z'), lathe('bright', [0, 0, -0.6], [[0, 1.8], [2.4, 1.8], [3, 1.4]], 'z'),
    path('bright', [[0, 4.2, 0.6], [0, 4.8, -2.4], [0, 3.4, -6]], 0.8, 0.7, H), lathe('bright', [0, 1.7, -8.6], [[0, 1.3], [0.8, 1.9], [2.6, 2]], 'z'),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag !== 'shell') return stuff(q);
    return q.z > -0.2 || abs(q.z + 5.6) < 0.4 ? brass(q, 0.16) : enamel(q, 0.02);
  },
});

/* ------------------------------------------------------------ its legs ------------------------------------------------------------ */

const blade = () => {
  const [c, s] = [cos(0.34), sin(0.34)];
  return {
    K, box: [-2.6, 3, -6.6, 7.2, -5.2, 4.6], core: ENAMEL[0], blend: 1,
    shapes: [ell('shell', [-0.1, 0.9, -0.5], [1.5, 5.2, 3.7], { hard: true, rot: [-0.34, 0, 0.14] }), path('bright', [[0.2, -1.6, 0.7], [0.5, -3.8, 1.3]], 1.5, 1.7, H)],
    paint(q) {
      if (q.d > 0) return 0;
      if (q.tag !== 'shell') return stuff(q);
      const [u, v] = [q.y - 0.9, q.z + 0.5];
      const [a, b] = [u * c - v * s, u * s + v * c];
      return sun(b, a - 1, 1.8) && q.nx > 0 ? BRASS[4] : plate(q, hypot(a / 5.2, b / 3.7), 0.78);
    },
  };
};
/** A wheel for a joint to turn, seen from the side. */
const cog = (R, n) => () => ({
  K: 2.4, box: [-1.2, 1.6, -R - 0.6, R + 0.6, -R - 0.6, R + 0.6], core: BRASS[1],
  shapes: [wheel('bright', R, 0.5, n, 4, { deep: 1.05, rim: 0.66, hub: 0.36, arm: 0.5 }), ell('screw', [0.4, 0, 0], [0.9, 0.9, 0.9], H)],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'screw' ? stuff(q) : BRASS[abs(q.nx) > 0.6 ? 4 : 2]),
});
const arm = () => ({
  K, box: [-2.8, 2.8, -9.4, 2.6, -3.4, 3.4], core: ENAMEL[0], blend: 0.8,
  shapes: [
    loft('shell', 'y', [[-7.4, 0, 0, 1.2, 1.3, 1.4], [-5, 0, 0, 1.5, 1.9, 1.9], [-2, 0, 0.1, 1.75, 2.5, 2.4], [0.4, 0, 0, 1.6, 2.2, 2.2], [1.6, 0, 0, 1, 1.4, 1.4]], H),
    lathe('bright', [0, -5.6, 0], [[0, 1.6], [0.5, 1.95], [1.6, 1.75], [2, 1.5]]), pair(ell('bright', [1.2, -8.4, 0], [0.6, 1.5, 1.5], H)),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'shell' ? (abs(q.x) < 0.5 && q.nz > 0.5 ? brass(q, 0.2) : enamel(q, 0.06)) : stuff(q)),
});
/** Two rods, and the spring that takes the weight between them; a greave over the front. */
const fore = () => ({
  K, box: [-2.4, 2.4, -12, 2.2, -2.8, 2.8], core: STEEL[1],
  shapes: [
    lathe('steel', [-1.7, 0, 0], [[0, 1.2], [3.4, 1.2]], 'x'), pair(ell('screw', [1.7, 0, 0], [0.4, 0.8, 0.8], H)), path('steel', [[0, -0.6, 0.7], [0, -10.2, 0.4]], 0.72, 0.66, H),
    helix('spring', [0, -2, -1], [0, -8.6, -0.9], 0.85, 0.4, 6), cut(lathe('greave', [0, -1.6, 0.1], [[0, 1.3], [1, 1.95], [4.4, 1.6], [6, 1.1]]), (x, y, z) => -0.1 - z), lathe('bright', [0, -8.8, 0], [[0, 1.2], [0.6, 1.55], [1.2, 1.55], [2, 1.2]]),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'spring' ? spring(q) : q.tag === 'greave' ? (q.y < -2.9 && q.y > -6.2 && q.nz > 0.4 && abs(q.x) < 1.1 ? enamel(q, 0.12) : brass(q, 0.12)) : stuff(q)),
});

/** The dog in the sky, on its haunch: where its stars are (height, and how far forward), and which are joined to which. */
const STARS = [[1.5, 2, 0.8], [2.2, -0.6, 0.45], [-0.2, -2.4, 0.45], [-2.4, -0.6, 0.45], [-1, 2.9, 0.4], [-5, -1.6, 0.5], [-4.4, 1.4, 0.4]];
const JOINED = [[0, 1], [1, 2], [2, 3], [0, 4], [3, 5], [3, 6]];
const HAUNCH = [[0.2, -1.8, -0.2], [2.35, 5.8, 4.7]];
const onHaunch = ([y, z]) => { const [[a, b, c], [p, q, r]] = HAUNCH; return [a + p * sqrt(max(0, 1 - ((y - b) / q) ** 2 - ((z - c) / r) ** 2)), y, z]; };
const stars = STARS.map(onHaunch);
const threads = JOINED.map(([a, b]) => path('line', [0, 0.25, 0.5, 0.75, 1].map((k) => onHaunch([STARS[a][0] + (STARS[b][0] - STARS[a][0]) * k, STARS[a][1] + (STARS[b][1] - STARS[a][1]) * k])), 0.3, 0.3));
const thigh = () => ({
  K, box: [-3.2, 3.4, -10.8, 5, -5.8, 5.6], core: ENAMEL[0], blend: 1,
  shapes: [
    ell('shell', HAUNCH[0], HAUNCH[1], H), loft('shell', 'y', [[-8.2, 0, 0.3, 1.3, 1.5, 1.6], [-5, 0, 0.3, 1.8, 2.8, 2.7], [-3, 0, 0, 2, 3.6, 3.6]], H),
    lathe('bright', [0, -7, 0.3], [[0, 1.7], [0.5, 2.1], [1.3, 1.9]]), pair(ell('bright', [1.2, -9.2, 0.2], [0.6, 1.5, 1.5], H)),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag !== 'shell') return stuff(q);
    if (y > -7 && hypot((y + 1.8) / 5.8, (z + 0.2) / 4.7) > 0.92) return brass(q, 0.1);
    if (x > 0) {
      for (let i = 0; i < stars.length; i++) if (hypot(x - stars[i][0], y - stars[i][1], z - stars[i][2]) < STARS[i][2]) return STAR;
      for (const l of threads) if (l.d(x, y, z) < 0.06) return BRASS[4];
    }
    return enamel(q, 0.02);
  },
});
const shank = () => ({
  K, box: [-2.4, 2.4, -12, 2.2, -3.2, 2.8], core: STEEL[1],
  shapes: [
    lathe('steel', [-1.7, 0, 0], [[0, 1.2], [3.4, 1.2]], 'x'), pair(ell('screw', [1.7, 0, 0], [0.4, 0.8, 0.8], H)), path('steel', [[0, -0.6, 0.4], [0, -10.4, 0]], 0.8, 0.68, H),
    helix('spring', [0, -2.2, -1.5], [0, -9.4, -1.3], 0.85, 0.4, 6), cut(lathe('greave', [0, -1.4, 0.1], [[0, 1.4], [1, 2], [3.8, 1.6], [5.4, 1.1]]), (x, y, z) => -0.5 - z), path('steel', [[0, -9.6, -1.4], [0, -10.6, -0.4]], 0.6, 0.7, H),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'spring' ? spring(q) : q.tag === 'greave' ? (q.y < -2.6 && q.y > -5.4 && q.nz > 0.4 && abs(q.x) < 1.1 ? enamel(q, 0.12) : brass(q, 0.12)) : stuff(q)),
});
const hock = () => ({
  K, box: [-2.2, 2.2, -7.4, 2.2, -2.8, 4.4], core: BRASS[1], blend: 0.6,
  shapes: [
    path('bright', [[0, 0, -0.2], [0, -5.8, 2.3]], 1.15, 0.95, H), path('bright', [[0, 1, -1.7], [0, -0.8, -0.6]], 0.75, 0.8, H), lathe('steel', [-1.8, 0, 0], [[0, 1.1], [3.6, 1.1]], 'x'),
    hoop('steel', [0, -3.4, 1.35], 1.15, 0.5, 'y'), hoop('steel', [0, -4.8, 1.9], 1.05, 0.45, 'y'),
  ],
  paint: plain,
});
/** A paw: four toes of brass on a pad, and a steel claw to each. `y0` is where the ground is. */
const pad = (y0, z0, big) => [-1.3, -0.45, 0.45, 1.3].flatMap((x, i) => {
  const far = i % 3 ? 0.6 : 0;
  return [
    path('bright', [[x * 0.7 * big, y0 + 1.4 * big, z0 + 0.6 * big], [x * big, y0 + 1.5 * big, z0 + (1.8 + far) * big], [x * 1.12 * big, y0 + 0.8 * big, z0 + (2.8 + far) * big]], 0.72 * big, 0.6 * big, H),
    path('claw', [[x * 1.12 * big, y0 + 0.9 * big, z0 + (3 + far) * big], [x * 1.2 * big, y0 + 0.36, z0 + (4.4 + far) * big]], 0.48, 0.2, H),
  ];
});
const paintPaw = (y0) => (q) => (q.y < y0 || q.d > 0 ? 0 : q.tag === 'claw' ? STEEL[5] : q.tag === 'sole' ? copper(q) : stuff(q));
const paw = () => ({
  K: 2.2, box: [-2.9, 2.9, -CLOCK.paw, 1.8, -2.6, 6.8], core: BRASS[1], blend: 0.5,
  shapes: [ell('steel', [0, 0, 0], [1.3, 1.3, 1.3], H), path('bright', [[0, -0.6, 0.1], [0, -1.6, 0.4]], 1.15, 1.4, H), ell('sole', [0, -CLOCK.paw + 1, 0.4], [1.8, 1.1, 2.1], H), ...pad(-CLOCK.paw, 0.5, 1.16)], paint: paintPaw(-CLOCK.paw),
});
const toes = () => ({
  K: 2.2, box: [-2.7, 2.7, -CLOCK.pad, 1.8, -2.2, 6.4], core: BRASS[1], blend: 0.5,
  shapes: [ell('steel', [0, 0.1, 0], [1.2, 1.2, 1.2], H), ell('sole', [0, -0.2, -0.1], [1.6, 1, 1.9], H), ...pad(-CLOCK.pad, 0, 1.06)], paint: paintPaw(-CLOCK.pad),
});

/* ------------------------------------------------------------ its neck and its head ------------------------------------------------------------ */

/** What is round a line that goes up and forward from the joint, as its neck does: `f` of how far out from it, and how far along. */
const slant = atan2(CLOCK.bend[2], CLOCK.bend[1]);
const [CS, SN] = [cos(slant), sin(slant)];
const round = (tag, f) => ({ tag, hard: true, d: (x, y, z) => f(hypot(x, z * CS - y * SN), y * CS + z * SN) });
const lathed = (prof) => (r, v) => {
  let d = max(prof[0][0] - v, v - prof[prof.length - 1][0]);
  for (let i = 1; i < prof.length; i++) if (v <= prof[i][0] || i === prof.length - 1) { const [[a, p], [b, q]] = [prof[i - 1], prof[i]]; d = max(d, (r - p - ((q - p) * (v - a)) / (b - a)) * 0.9); break; }
  return d;
};
/** The collar it all comes up out of, with a stud for every hour that shows. */
const neck = () => {
  const studs = Array.from({ length: 10 }, (_, i) => { const a = (i / 10) * TAU + PI / 10; return [sin(a) * 4, cos(a) * 4]; });
  return {
    K, box: [-5.4, 5.4, -5.4, 5.6, -5.4, 5.6], core: BRASS[1],
    shapes: [
      round('collar', lathed([[-2.2, 3.4], [-1.2, 4.1], [0.6, 3.8], [1.4, 3.2]])), round('steel', lathed([[-2, 2.6], [2, 2.4]])),
      ...studs.map(([x, v]) => ell('stud', [x, -v * SN - 0.4 * CS, v * CS - 0.4 * SN], 0.95, H)),
    ],
    paint(q) {
      if (q.d > 0) return 0;
      if (q.tag === 'stud') return q.z > 3.2 && abs(q.x) < 1.6 ? jewel(q) : steel(q, 0.12);
      if (q.tag !== 'collar') return stuff(q);
      const v = q.y * CS + q.z * SN;
      return v > 0.7 || v < -1.2 ? brass(q, 0.2) : enamel(q, 0.1);
    },
  };
};
/** A lame of it: a cup open at both ends, `r` across the top. */
const lame = (r, blue = false) => () => ({
  K, box: [-4.4, 4.4, -4.4, 4.4, -4.4, 4.4], core: BRASS[1],
  shapes: [round('lame', (d, v) => max(lathed([[-1.5, r + 0.75], [-0.9, r + 0.85], [1.3, r]])(d, v), r - 0.75 - d))],
  paint: (q) => (q.d > 0 ? 0 : q.y * CS + q.z * SN < -0.7 ? BRASS[4] : blue ? enamel(q, 0.08) : brass(q, -0.04)),
});
/** What is under them, along +y, and as long as it is at rest. */
const coil = () => ({
  K, box: [-2.6, 2.6, -0.8, CLOCK.coil + 0.8, -2.6, 2.6], core: ENAMEL[1],
  shapes: [helix('spring', [0, 0, 0], [0, CLOCK.coil, 0], 1.55, 0.5, 4), path('steel', [[0, 0, 0], [0, CLOCK.coil, 0]], 0.62, 0.62, H)], paint: (q) => (q.d > 0 ? 0 : q.tag === 'spring' ? spring(q) : steel(q)),
});

const EYE = [1.95, 1.9, 4.1];
const head = () => ({
  K: 2.4, box: [-4.4, 4.4, -3.4, 5, -4, 15], core: ENAMEL[0], blend: 1.2,
  shapes: [
    ell('shell', [0, 1.3, 1], [2.6, 2.6, 3.9]), path('shell', [[0, 1.3, 3.2], [0, 0.7, 7.6], [0, 0.3, 12.4]], 1.95, 1.05, { flat: 0.94 }),
    path('bright', [[0, 4, -2], [0, 3.9, 1.4], [0, 2.7, 4.8], [0, 1.5, 11.4]], 0.62, 0.42, H), ell('nose', [0, 0.6, 13.2], [0.95, 0.85, 0.95], H),
    // The edge of its lip; the hoods over its lamps; the wheel its jaw is worked by.
    pair(path('bright', [[1.9, -0.4, 2.6], [1.5, -0.6, 7], [0.95, -0.5, 12.2]], 0.5, 0.42, H)),
    pair(ell('lamp', EYE, [0.95, 0.85, 1.3], H)), pair(path('bright', [[1.7, 3, 5.8], [2.5, 3, 4], [2.6, 2, 2.2]], 0.5, 0.55, H)), pair(path('bright', [[1.7, 1.1, 5.6], [2.5, 0.8, 3.8], [2.6, 1.6, 2.2]], 0.36, 0.4, H)),
    pair({ ...wheel('cog', 2.1, 0.5, 11, 1, { deep: 0.7, rim: 0 }), d: (x, y, z) => wheel('cog', 2.1, 0.5, 11, 1, { deep: 0.7, rim: 0 }).d(x - 2.35, y + 0.6, z - 1.6) }), pair(ell('jewel', [2.9, -0.6, 1.6], [0.5, 0.7, 0.7], H)),
    lathe('bright', [0, 0.9, -3.3], [[0, 2.1], [1, 2.5], [1.6, 2.5]], 'z'),
    ...[0, 1, 2, 3, 4].map((i) => pair(path('tooth', [[1.55 - i * 0.12, -0.8, 5 + i * 1.35], [1.55 - i * 0.12, -1.7, 5.1 + i * 1.35]], 0.42, 0.16, H))), pair(path('tooth', [[0.85, -0.6, 11.7], [0.95, -2.7, 12]], 0.55, 0.16, H)),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'lamp') { const r = hypot(y - EYE[1], z - EYE[2] - 0.5); return (r < 0.45 ? 0xffffff : r < 0.8 ? 0xffe08a : 0xff9c28) | GLOW; }
    if (tag === 'tooth') return STEEL[5];
    if (tag === 'nose') return COPPER[q.ny > 0.4 ? 2 : 0];
    if (tag === 'cog') return brass(q, abs(q.nx) > 0.6 ? 0.2 : -0.06);
    if (tag !== 'shell') return stuff(q);
    // The roof of its mouth; and the slots it hears itself through.
    if (y < -0.4 && q.ny < -0.5) return COPPER[1];
    if (z < -0.6 && z > -2.4 && y > 0.2 && y < 2.6 && abs(x) > 1.4 && fract(z / 0.9) < 0.42) return PIT;
    return abs(z - 9.6) < 0.36 ? brass(q, 0.2) : enamel(q, 0.08);
  },
});
const jaw = () => ({
  K: 2.4, box: [-3, 3, -2.8, 2.4, -1.6, 11.6], core: BRASS[1], blend: 0.6,
  shapes: [
    pair(path('bright', [[1.7, 0.4, 0], [1.6, -0.6, 2], [1.1, -0.8, 6], [0.5, -0.5, 10]], 0.72, 0.6, H)), path('sole', [[0, -0.5, 1.6], [0, -0.55, 9.6]], 1.2, 0.7, { hard: true, flat: 1.2 }), ell('bright', [0, -0.5, 10], [0.95, 0.65, 0.95], H),
    ...[0, 1, 2, 3].map((i) => pair(path('tooth', [[1.4 - i * 0.14, 0, 4 + i * 1.35], [1.4 - i * 0.14, 0.85, 4.1 + i * 1.35]], 0.4, 0.16, H))), pair(path('tooth', [[0.65, -0.1, 9.7], [0.75, 1.5, 10]], 0.45, 0.15, H)),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'tooth' ? STEEL[5] : q.tag !== 'sole' ? stuff(q) : q.ny > 0.4 ? COPPER[2] : abs(q.z - 3.4) < 0.4 || abs(q.z - 7) < 0.4 ? BRASS[3] : enamel(q, 0.34)),
});
/** An ear: a leaf of brass, enamelled on the outside of it, and laid back. */
const ear = () => ({
  K: 2.4, box: [-1.6, 2.8, -1.4, 7.2, -4.6, 1.2], core: BRASS[1],
  shapes: [loft('leaf', 'y', [[-1, 0, 0, 0.9, 0.6, 0.7], [0.9, 0.2, -0.3, 1.5, 0.45, 0.5], [2.8, 0.5, -1.1, 1.35, 0.36, 0.42], [4.8, 0.8, -2.2, 0.8, 0.3, 0.34], [6.4, 1, -3.2, 0.25, 0.24, 0.24]], H)],
  paint(q) {
    if (q.d > 0) return 0;
    const mid = abs(q.x - 0.1 - max(0, q.y) * 0.15) / (1.5 - max(0, q.y - 1.6) * 0.24);
    return q.nz < 0.1 && mid < 0.72 && q.y > 0 && q.y < 5.4 ? enamel(q, 0.12) : brass(q, q.nz > 0.3 ? -0.16 : 0.12);
  },
});
/** What it puts up along its back when it means it: blades of brass. */
const quills = (n, len, tall) => () => ({
  K, box: [-1.4, 1.4, -1.8, tall + 1.6, -len / 2 - tall, len / 2 + 1.4], core: BRASS[1],
  shapes: Array.from({ length: n }, (_, i) => {
    const z = len * (0.5 - (n > 1 ? i / (n - 1) : 0.5));
    const up = tall * (1 - 0.12 * abs(i - (n - 1) / 2));
    return path('quill', [[0, -1, z], [0, up * 0.55, z - up * 0.24], [0, up, z - up * 0.7]], 0.85, 0.14, { hard: true, flat: 0.72 });
  }),
  paint: (q) => (q.d > 0 ? 0 : q.shape.along(q.x, q.y, q.z) > 0.62 ? STEEL[4] : brass(q, 0.16)),
});

/* ------------------------------------------------------------ its tail ------------------------------------------------------------ */

const beads = (len, r0, r1, n) => () => ({
  K, box: [-2, 2, -2, 2, -len - 0.9, 1.6], core: BRASS[1],
  shapes: Array.from({ length: n }, (_, i) => { const u = i / (n - 1); return ell(i % 2 ? 'steel' : 'bright', [0, 0, -len * u], (r0 + (r1 - r0) * u) * (i % 2 ? 0.8 : 1), H); }),
  paint: plain,
});
/** The rod, and the bob on the end of it. */
const bob = () => {
  const at = -CLOCK.tails[2];
  return {
    K, box: [-3.4, 3.4, -1.6, 1.6, at - 3.4, 1.4], core: BRASS[1],
    shapes: [path('steel', [[0, 0, 0], [0, 0, at]], 0.6, 0.5, H), ell('bob', [0, 0, at], [2.7, 1, 2.7], H), hoop('bright', [0, 0, at], 2.5, 0.5, 'y')],
    paint(q) {
      if (q.d > 0) return 0;
      if (q.tag !== 'bob') return stuff(q);
      const [u, v] = [q.x, q.z - at];
      return hypot(u, v) < 0.7 ? jewel(q) : sun(u, v, 2) ? BRASS[5] : enamel(q, 0.1);
    },
  };
};

/* ------------------------------------------------------------ all of it ------------------------------------------------------------ */

const [A, B] = CLOCK.tails;
const PIECES = {
  chest, drum, key, loin, waist, rump, bladeL: blade, cogF: cog(3, 10), cogK: cog(2.4, 9), armL: arm, foreL: fore, pawL: paw, thighL: thigh, shankL: shank, hockL: hock, toesL: toes,
  neck, lameA: lame(2.95, true), lameB: lame(2.65), lameC: lame(2.4, true), lameD: lame(2.15), coil, head, jaw, earL: ear, hackle: quills(4, 5.4, 2.6), mane: quills(2, 1.8, 2.8),
  tailA: beads(A, 1.4, 1.15, 7), tailB: beads(B, 1.1, 0.85, 8), tailC: bob,
};
const TWINS = Object.fromEntries(['blade', 'arm', 'fore', 'paw', 'thigh', 'shank', 'hock', 'toes', 'ear'].map((k) => [`${k}L`, `${k}R`]));
let form = null;
export const clockhoundForm = () => (form ||= joinForms([], 0.05, Object.entries(PIECES).map(([k, f]) => [k, () => carveForm(f()), ...(TWINS[k] ? [{ twin: TWINS[k] }] : [])])));
