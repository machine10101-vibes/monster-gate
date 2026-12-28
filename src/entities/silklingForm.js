import { carveForm, clamp01, ell, joinForms, loft, pair, path, ramp01, shine, toneAt, vnoise } from './giantForm.js';
import { GLOW } from './piratePaint.js';

/**
 * A Silkling, one of Ysmera's lesser daughters, carved in pieces: a spider the size of a cart, in plum velvet and grey. Eight eyes, two
 * of them for looking at you; jaws like a pair of boxing gloves with a black fang folded under each; two feelers; and a great soft body
 * behind, with her mother's white mask on the front of it, so that it looks at you over her own head. On her breast, where it shows
 * when she rears, is a mark like an hourglass. There are silver bands on her legs, and the first pair ends in blades.
 *
 * One unit is 0.05 m; +z is the way she faces, +x her left. A leg hangs from its hip and is carved straight down, its outer side towards
 * +z; the hip is what turns it out from the body (src/entities/silkling.js).
 */
const { abs, atan2, hypot, max, PI, sin } = Math;
const K = 1.8;

const VELVET = [0x0c0916, 0x181226, 0x271d3c, 0x392c54, 0x503f70, 0x705c92];
const ASH = [0x2b2937, 0x454253, 0x656174, 0x89859a, 0xaeaabd, 0xd2cfdd];
const SILVER = [0x596079, 0x8b93ab, 0xb8c0d4, 0xdce2ee, 0xffffff];
const MASK = [0x7c7686, 0xa8a2ae, 0xd0cad0, 0xeeeaea, 0xffffff];
const HORN = [0x050409, 0x0f0c18, 0x211b30, 0x453b5c, 0x8d82a8];
const EYE = [0x5a18b0, 0x9a3cf0, 0xc47aff, 0xe6c0ff].map((c) => c | GLOW);
const VENOM = [0x4ad81e, 0x8cf04a, 0xd0ff9a].map((c) => c | GLOW);

/** Where the pieces hang, in units: over the ground for the body, and from what each hangs on for the rest. */
export const SILK = {
  body: [0, 13, 0], belly: [0, 0.8, -7.6], spin: [0, 1.2, -32], jaw: [2.2, -0.4, 10], fang: [0.3, -5, 1.9], palp: [4.7, -1.6, 9], palpA: 6.4, palpB: 6.6,
  /** Each leg from the front: where its hip is, which way it points (from straight ahead), how far out it stands, and its two bones. */
  legs: [
    { hip: [5.6, -1.6, 5.4], out: 0.5, stand: 22, upper: 15.4, lower: 24 },
    { hip: [7, -1.8, 1.8], out: 1.14, stand: 20, upper: 14, lower: 22 },
    { hip: [7, -1.8, -1.8], out: 1.86, stand: 19, upper: 13.4, lower: 21 },
    { hip: [5.6, -1.6, -5], out: 2.5, stand: 23, upper: 15.4, lower: 24 },
  ],
};

const lit = (q, more = 0) => clamp01(shine(q, { base: 0.44, top: 0.32, front: 0.05, fold: 0.4, mottle: 0.1, size: 3.4, seed: 21 }) + more);
/** Velvet: soft and close, lit along whatever is uppermost, with a tuft here and there standing off it. */
const coat = (q, ramp, more = 0, thick = 0.6) => {
  if (q.d > 0) {
    const tuft = vnoise(q.x * 0.9, q.y * 0.9 + q.z * 0.35, q.z * 0.5, 22);
    if (q.d > thick || tuft < 0.62) return 0;
    more += 0.1;
  }
  return toneAt(ramp, lit(q, more));
};
const flat = (q, ramp, more = 0) => (q.d > 0 ? 0 : toneAt(ramp, lit(q, more)));
/** Hard and black, with one long gleam on it. */
const polish = (q, more = 0) => (q.d > 0 ? 0 : toneAt(HORN, clamp01(0.16 + ramp01(0.4, 1, q.ny * 0.7 + q.nz * 0.5) * 0.7 + more)));

/** Her eyes: the pair that looks at you, one out to each side of those, and four more up on the head. */
const EYES = [[2.25, 3.2, 10.7, 1.95], [5.1, 3.9, 8.7, 1.25], [1.9, 6.4, 8.3, 0.95], [5, 6.3, 5.4, 1.05]];
const thorax = () => carveForm({
  K, box: [-11, 11, -8, 9.4, -11, 14], shell: 0.9, blend: 1.6, core: VELVET[0],
  shapes: [
    ell('shell', [0, 0.4, -0.6], [8, 4.8, 8.8]),
    ell('shell', [0, 2.6, 5.4], [5.9, 4.4, 5.2]),
    ell('breast', [0, -2.6, 0], [5.6, 3.6, 7]),
    pair(ell('brow', [3.1, 5, 8.6], [3, 1.3, 2.2], { rot: [0.2, 0.3, -0.35] })),
    ...EYES.map(([x, y, z, r]) => pair(ell('eye', [x, y, z], r, { hard: true }))),
    ...SILK.legs.map(({ hip: [x, y, z] }) => pair(ell('socket', [x - 0.2, y + 0.1, z], [2.5, 2.2, 2.2]))),
    path('waist', [[0, 0.6, -6], [0, 0.8, -9.4]], 2.6, 2.2),
  ],
  paint(q) {
    const { y, z } = q;
    const x = abs(q.x);
    if (q.tag === 'eye') {
      if (q.d > 0) return 0;
      const [ex, ey, ez, r] = EYES.reduce((a, b) => (hypot(x - a[0], y - a[1], z - a[2]) - a[3] < hypot(x - b[0], y - b[1], z - b[2]) - b[3] ? a : b));
      // A spark of white up and to one side of it, a dark slit in the big ones, and violet round that.
      const [dx, dy] = [(q.x - Math.sign(q.x) * ex) / r, (y - ey) / r];
      if (hypot(dx + 0.34, dy - 0.44) < 0.28 && z > ez) return 0xffffff | GLOW;
      if (r > 1.5 && abs(dx) < 0.2 && abs(dy) < 0.62 && z > ez) return HORN[0];
      return hypot(dx, dy) > 0.86 ? HORN[1] : toneAt(EYE, clamp01(0.62 - dy * 0.42));
    }
    // What she shows when she gets up on her hind legs.
    if (y < -3.6 && q.ny < -0.5) return q.d > 0 ? 0 : x < 0.7 + abs(z) * 0.5 && abs(z) < 4.6 ? toneAt(EYE, 0.3 + abs(z) * 0.1) : flat(q, VELVET, 0.16);
    if (q.tag === 'socket' || q.tag === 'breast') return coat(q, VELVET, 0.02);
    if (q.tag === 'waist') return flat(q, VELVET, -0.1);
    if (q.tag === 'brow') return coat(q, ASH, 0.16);
    // A pale stripe back from between the eyes, and a pale hem; the rest is dark, with a groove to every leg.
    const stripe = 1.5 + ramp01(-1, -8, z) * -0.6 + ramp01(2, 7, z) * 0.9;
    if (x < stripe && y > 1) return coat(q, ASH, 0.12);
    if (y < 0.8 && y > -1.6) return coat(q, ASH, 0.02);
    const ray = z < 4 && abs(sin(atan2(z + 1, x) * 3.4)) < 0.16;
    return coat(q, VELVET, ray ? -0.22 : 0.08);
  },
});

/** How far round the great body a point of it is, from straight ahead (0) up over the top (90) to the back (180), in degrees. */
const BELLY = { at: [0, 4.4, -14.6], r: [10.8, 10.4, 13.4] };
/** Her mother's mask: null off it, or 'rim', 'eye', 'tear', 'mouth', 'face'. */
export function maskAt(x, y, z) {
  const round = (atan2((y - BELLY.at[1]) / BELLY.r[1], (z - BELLY.at[2]) / BELLY.r[2]) * 180) / PI;
  const v = (round - 58) / 34;
  // Broad across the brow and narrow at the chin.
  const u = x / (6.1 * (1 - 0.4 * max(0, -v)));
  const r = hypot(u, v);
  if (r > 1 || y < BELLY.at[1] - 4) return null;
  const a = abs(u) - 0.42;
  const b = v - 0.14 - a * 0.62;
  if (hypot(a / 0.27, b / 0.19) < 1) return 'eye';
  if (abs(a + 0.02) < 0.075 && v < 0 && v > -0.62) return 'tear';
  if (abs(v + 0.68) < 0.06 && abs(u) < 0.2) return 'mouth';
  return r > 0.87 ? 'rim' : 'face';
}
const abdomen = () => carveForm({
  K: 1.7, box: [-12.6, 12.6, -8, 16.6, -34, 3], shell: 1, blend: 2.4, core: VELVET[0],
  shapes: [
    ell('soft', BELLY.at, BELLY.r),
    path('waist', [[0, 0, 0.8], [0, 1, -4]], 2, 3.4),
    ell('soft', [0, 1.6, -26], [5, 4.8, 4]),
    ...[-1, 1].flatMap((s) => [path('nip', [[s * 1.4, 2, -28.6], [s * 1.5, 1.8, -32]], 1.35, 0.6, { hard: true }), path('nip', [[s * 1.2, -0.4, -28], [s * 1, -0.8, -30.6]], 1.1, 0.5, { hard: true })]),
  ],
  paint(q) {
    const { x, y, z } = q;
    if (q.tag === 'nip') return flat(q, SILVER, 0.06);
    const on = maskAt(x, y, z);
    if (on === 'eye') return q.d > -0.5 ? 0 : HORN[0];
    if (on === 'mouth') return q.d > 0 ? 0 : HORN[1];
    if (on) return q.d > 0.5 ? 0 : on === 'tear' ? VELVET[5] : toneAt(MASK, clamp01((on === 'rim' ? 0.24 : 0.56) + q.ny * 0.16 + q.nz * 0.12 + (vnoise(x * 0.4, y * 0.4, z * 0.4, 23) - 0.5) * 0.2));
    const [ax, ey] = [abs(x), (y - BELLY.at[1]) / BELLY.r[1]];
    // Silver arrows down her back to where the thread comes from, each fainter than the last.
    const round = (atan2(ey, (z - BELLY.at[2]) / BELLY.r[2]) * 180) / PI;
    const v = ((round - ax * 3.4 - 90) % 25 + 25) % 25;
    if (round - ax * 3.4 > 90 && round < 190 && ax < 8.6 - (round - 98) * 0.055 && v < 8.4) return coat(q, SILVER, -0.06, 0.4);
    if (ey < -0.42) return coat(q, VELVET, 0.02);
    return coat(q, VELVET, vnoise(x * 0.15 + 5, y * 0.15, z * 0.15, 24) > 0.52 ? 0.08 : -0.05);
  },
});

/** The left jaw: a soft swollen thing with a groove down it, and the fang that folds against it. */
const jaw = () => carveForm({
  K: 2, box: [-3.4, 3.8, -7, 3, -1.6, 5.2], shell: 0.6, blend: 1, core: VELVET[0],
  shapes: [ell('jaw', [0.1, -0.8, 1], [2.2, 2.4, 2.2]), ell('jaw', [0.35, -3.3, 1.7], [2, 2.6, 1.9]), ell('knuckle', [0.3, -5.1, 1.8], [1.3, 1.1, 1.3])],
  paint: (q) => (q.tag === 'knuckle' ? polish(q, 0.1) : coat(q, q.y < -3.4 ? VELVET : ASH, q.y < -3.4 ? 0.2 : abs(q.x - 0.2) < 0.55 && q.z > 1.6 ? 0.3 : 0.04, 0.45)),
});
const FANG = [[0, 0.4, 0], [-0.1, -2, 1.2], [-0.4, -4.2, 0.9], [-1, -5.8, -0.4]];
const fang = () => carveForm({
  K: 2.4, box: [-2.4, 1.6, -6.6, 1.6, -1.6, 3], shell: 0.1, blend: 0.4, core: HORN[0],
  shapes: [path('fang', FANG, 1.12, 0.22)],
  paint(q) {
    if (q.d > 0) return 0;
    const t = q.shape.along(q.x, q.y, q.z);
    return t > 0.78 ? toneAt(VENOM, clamp01(0.3 + q.ny * 0.3 + q.nz * 0.3)) : polish(q, 0.08);
  },
});

/** The two joints of a feeler, running forward from where each hangs; the end of it is soft and pale. */
const palpA = () => carveForm({
  K: 2, box: [-2.2, 2.2, -2.2, 2.4, -1.6, SILK.palpA + 1.6], shell: 0.5, blend: 0.8, core: VELVET[0],
  shapes: [path('palp', [[0, 0, -0.4], [0, 0.7, SILK.palpA * 0.5], [0, 0, SILK.palpA]], 1.25, 1.1)],
  paint: (q) => coat(q, q.z > SILK.palpA - 1.4 ? VELVET : ASH, 0.02, 0.4),
});
const palpB = () => carveForm({
  K: 2, box: [-2.2, 2.2, -2.2, 2.4, -1.4, SILK.palpB + 2], shell: 0.6, blend: 0.8, core: VELVET[0],
  shapes: [path('palp', [[0, 0, 0], [0, 0.2, SILK.palpB - 2]], 1, 0.95), ell('tip', [0, 0.1, SILK.palpB - 1], [1.35, 1.3, 2.2])],
  paint: (q) => coat(q, q.tag === 'tip' ? ASH : VELVET, q.tag === 'tip' ? 0.02 : 0.1, 0.5),
});

/** A leg's bone, hanging straight down: thick in the middle, a silver garter above the knee, grey along its outer side. */
const femur = (long, r) => () => carveForm({
  K: 1.9, box: [-3, 3, -long - 2, 2, -3.4, 3.4], shell: 0.6, blend: 0.7, core: VELVET[0],
  shapes: [
    loft('leg', 'y', [[-long - 0.9, 0, 0, r * 0.62, r * 0.7, r * 0.7], [-long + 1, 0, 0, r * 0.84, r * 0.95, r * 0.9], [-long * 0.42, 0, 0, r, r * 1.22, r * 1.1], [-1.4, 0, 0, r * 0.8, r * 0.84, r * 0.84], [0.8, 0, 0, r * 0.6, r * 0.6, r * 0.6]]),
  ],
  paint(q) {
    const t = -q.y / long;
    // Grey along the side of it that is uppermost, dark under, and one garter.
    if (t > 0.76 && t < 0.88) return coat(q, SILVER, -0.14, 0.35);
    return q.z > -0.2 && t > 0.1 && t < 0.76 ? coat(q, ASH, -0.16 + t * 0.12, 0.5) : coat(q, VELVET, t > 0.88 ? 0.06 : -0.06, 0.4);
  },
});
/** Shin and foot in one, bowed, banded with silver, down to a black point; a blade as long as a hand on the first pair. */
const shin = (long, r, blade) => () => carveForm({
  K: 1.9, box: [-2.6, 2.6, -long - 0.9, 2, -2.4, 4], shell: 0.5, blend: 0.5, core: VELVET[0],
  shapes: [
    path('leg', [[0, 0.6, 0], [0, -long * 0.3, 1.5], [0, -long * 0.66, 0.9], [0, -long + (blade ? 5 : 2), 0.1]], r, r * 0.46),
    ...(blade
      ? [path('claw', [[0, -long + 6.4, 0.2], [0, -long + 3, 1.3], [0, -long, 0]], 1.15, 0.3, { hard: true })]
      : [path('claw', [[0, -long + 2.6, 0.1], [0, -long, 0]], 0.8, 0.32, { hard: true })]),
  ],
  paint(q) {
    const t = -q.y / long;
    if (q.y < -long + 0.2) return 0;
    if (q.tag === 'claw') return blade ? (q.d > 0 ? 0 : q.z > 0.55 ? toneAt(SILVER, clamp01(0.7 + q.nz * 0.3)) : polish(q, 0.16)) : polish(q);
    if (t > 0.42 && t < 0.52) return coat(q, SILVER, -0.12, 0.35);
    return coat(q, VELVET, 0.06 - t * 0.24, 0.35);
  },
});

let form = null;
export function silklingForm() {
  if (form) return form;
  form = joinForms([], 0.05, [
    ['body', thorax], ['belly', abdomen],
    ['jawL', jaw, { twin: 'jawR' }], ['fangL', fang, { twin: 'fangR' }], ['palpAL', palpA, { twin: 'palpAR' }], ['palpBL', palpB, { twin: 'palpBR' }],
    ...SILK.legs.flatMap(({ upper, lower }, i) => [[`femurL${i}`, femur(upper, i ? 1.9 : 2.2), { twin: `femurR${i}` }], [`shinL${i}`, shin(lower, i ? 1.5 : 1.75, !i), { twin: `shinR${i}` }]]),
  ]);
  return form;
}
