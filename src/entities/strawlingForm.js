import { both, carveForm, clamp01, ell, joinForms, lathe, less, loft, path, slab, toneAt, vnoise } from './giantForm.js';
import { GLOW } from './piratePaint.js';
import { worked } from './manForm.js';
import { BONE, COAT, CROW, EDGE, FELT, HOMESPUN, LINING, MUSTARD, RUST, SACK, STRAW, TWINE, WOOD, emberC, patchAt, rustC, sackC, strawC, twineC, wisps, woodC, wornC } from './strawPaint.js';

/**
 * The Strawling, carved over the bones of src/entities/man.js: a man-high scarecrow of straw and twine in a farmer's
 * cast-off coat, barn red and patched, burst open down the front, with coals burning in the straw behind a few bent laths. Its
 * head is a sack stuffed with straw and tied off, two odd bone buttons for eyes and a stitched mouth, under a felt hat a
 * crow has been at. Its hands are sickles bound on at the wrists. One foot is a dead man's boot, the other a splayed sheaf. It
 * still has the stake it came down from on its back, and mostly a crow on that.
 */
const { sin, cos, abs, atan2, max, min, hypot, floor, PI } = Math;
const K = 1.75;
const FINE = 2.3;
export const STRAW_U = 0.042;
export const STRAW_BONES = {
  hip: 26, waist: 1.5, neck: [0, 13.8, 0.5], shoulder: [6.2, 11.3, -0.2], arm: 9.4, grip: 9.6, wrist: 9.6, leg: [2.8, 0, 0], thigh: 12, shin: 11.4, sole: 2.6,
};
export const STRAW_AT = {
  jaw: [0, 3.1, -0.8], hat: [0, 9.3, -0.5], stake: [0, 6.6, -5.4], bar: 5.2, perch: [10.4, 0.9, 0], wing: [0.9, 2.5, 0.4], cavity: [0.3, 6.6, 3.9],
  /** From where to where along its sickles they cut, up from the wrist. */
  edge: [4, 14.5],
};
const wave = (a, n, s) => vnoise((cos(a) + 1.2) * n, (sin(a) + 1.2) * n, 3.3, s);

/* ------------------------------------------------------------ its body ------------------------------------------------------------ */

const TRUNK = [
  [-2.6, 0, 0, 4.3, 3.2, 3.2], [0, 0, 0.1, 4.6, 3.6, 3.3], [3.4, 0, 0.3, 5.1, 4.4, 3.6], [7, 0, 0.1, 5.5, 4.5, 3.9], [10, 0, -0.1, 5.7, 4, 3.8], [12, 0, -0.2, 4.6, 3.1, 3.3], [13.6, 0, 0, 2.6, 2.3, 2.4],
];
const chest = () => {
  const straw = loft('straw', 'y', TRUNK);
  const cloth = worked(loft('coat', 'y', TRUNK.map(([y, x, z, w, f, b]) => [y, x, z, w + 0.75, f + 0.7, b + 0.7])), (x, y, z) => 0.28 * sin(y * 1.3 + atan2(x, z) * 2) * vnoise(x * 0.4, y * 0.4, z * 0.4, 5));
  /** How far to the side of the opening down its front a point is. */
  const gape = (x, y) => abs(x - 0.25) - (1.5 + 1.9 * clamp01(1 - abs(y - 6.4) / 5.4) + 0.5 * (vnoise(x > 0 ? 2 : 9, y * 0.9, 3, 8) - 0.5));
  const [cx, cy, cz] = STRAW_AT.cavity;
  return {
    K, box: [-9.4, 9.4, -3.6, 17, -6.2, 8.4], blend: 1, core: STRAW[1], skin: 1.3,
    shapes: [
      less(straw, ell('hole', [cx, cy, cz + 0.9], [2.6, 3.4, 2.7])),
      { tag: 'coat', hard: true, d: (x, y, z) => max(abs(cloth.d(x, y, z)) - 0.5, z > 0 ? -gape(x, y) : -9, y - 12.9, -2.9 - y) },
      // The collar, turned up on one side and down on the other.
      { tag: 'collar', hard: true, d: (x, y, z) => { const a = atan2(x, z); const r = hypot(x, z); return max(abs(r - 3.5 - (y - 12) * 0.42) - 0.45, 11.8 - y, y - 14.4 + 1.3 * clamp01(cos(a)) - 0.7 * sin(a + 0.7) - 0.6 * wave(a, 2.4, 6), z > 0 ? 1.1 - abs(x) : -9); } },
      // Bent laths over the coals.
      ...[-1.9, 0.1, 2].map((h, i) => path('lath', [[-3.3, cy + h + 0.3, 3.4], [cx - 0.6, cy + h, 5.1], [cx + 1.2, cy + h - 0.1 + 0.3 * (i % 2), 5], [3.7, cy + h - 0.2, 3.3]], 0.44, 0.38, { hard: true })),
      // Straw standing out of the opening, the collar and both armholes.
      ...wisps('wisp', [cx, cy, 3.6], 9, (i) => { const a = i * 2.399; return [[cos(a) * 1.4, sin(a) * 1.5 - 0.35, 1.1], 3.2 + (i % 3) * 0.6, 0.42, [cos(a) * 2, sin(a) * 2.9, 0]]; }),
      ...wisps('wisp', [0, 13.3, 0], 11, (i) => { const a = i * 0.571 + 0.2; return [[sin(a), 0.1 - 0.3 * (i % 2), cos(a)], 3.7 + (i % 3) * 0.55, 0.42, [sin(a) * 1.6, 0, cos(a) * 1.4]]; }),
      ...both((s) => wisps('wisp', [s * 5.2, 11.2, -0.2], 6, (i) => { const a = i * 1.047; return [[s * 1.1, sin(a) + 0.35, cos(a)], 3.3 + (i % 2) * 0.5, 0.42, [0, sin(a) * 1.5, cos(a) * 1.5]]; })),
      // The rope the stake is tied on with.
      { tag: 'rope', hard: true, d: (x, y, z) => { const v = y - 3.6 - x * 0.62; return max(hypot(cloth.d(x, y, z) - 0.55, v * 0.85) - 0.5, z - 1.6); } },
      { tag: 'rope', hard: true, d: (x, y, z) => hypot(cloth.d(x, y, z) - 0.5, y - 0.4 + 0.3 * sin(atan2(x, z) * 2)) - 0.52 },
    ],
    paint(q) {
      if (q.d > 0) return 0;
      const { x, y, z } = q;
      switch (q.tag) {
        case 'straw': {
          const near = hypot((x - cx) / 2.8, (y - cy) / 3.6, (z - cz - 0.9) / 2.9);
          if (near < 1.14 && z > 1.2) return z < cz + 0.9 ? emberC(q, 0.62 - (z - 1.4) * 0.12) : toneAt(STRAW, 0.18);
          return strawC(q, near < 1.7 && z > 2 ? -0.18 : -0.06);
        }
        case 'wisp': return strawC(q, 0.08, 'y');
        case 'lath': return z > 4.4 && abs(x - cx) < 1.8 ? woodC(q, -0.22, 'x') : woodC(q, -0.02, 'x');
        case 'rope': return twineC(q, 0.04, x * 0.7 + y + z * 0.5);
        case 'collar': return hypot(x, z) < 3.5 + (y - 12) * 0.42 ? toneAt(LINING, 0.6) : wornC(COAT, q, 0.02);
        default: {
          if (cloth.d(x, y, z) < -0.18) return toneAt(LINING, 0.3 + 0.5 * vnoise(x, y * 0.4, z, 2));
          if (z > 0 && gape(x, y) < 0.55) return toneAt(COAT, 0.12);
          // A mustard patch on the breast, a piece of sack on the back, one of homespun low on its side.
          const a = z > 0 ? patchAt(x + 4.2, y - 8.8, 1.3, 1.5, 0.2) : patchAt(x - 1.6, y - 4.6, 2.1, 1.9, -0.18);
          if (a) return a === 2 ? toneAt(TWINE, 0.85) : z > 0 ? wornC(MUSTARD, q, 0.06) : sackC(q, -0.1);
          const b = abs(x) > 3.4 && x > 0 ? patchAt(z - 0.2, y - 2, 1.6, 1.5, 0.3) : 0;
          if (b) return b === 2 ? toneAt(TWINE, 0.8) : wornC(HOMESPUN, q, 0.12);
          // A button that is left, and the seams.
          if (z > 0 && hypot(x + 3.4, y - 3.4) < 0.7) return toneAt(BONE, 0.45);
          return wornC(COAT, q, abs(abs(x) - 5) < 0.25 && z < 0 ? -0.2 : 0);
        }
      }
    },
  };
};

const hips = () => ({
  K, box: [-6.8, 6.8, -5.4, 3.4, -5.6, 7], blend: 1, core: STRAW[1], skin: 1.3,
  shapes: [
    loft('hose', 'y', [[-4.8, 0, 0, 4.6, 2.9, 3], [-2, 0, 0, 5, 3.3, 3.5], [0.6, 0, 0.1, 4.7, 3.4, 3.2], [3.2, 0, 0.1, 4.2, 3.1, 2.9]]),
    { tag: 'belt', hard: true, d: (x, y, z) => { const r = hypot(x / 5.1, (z - 0.1) / 3.7); return hypot(abs(r - 1) * 4.2, y - 1 - 0.25 * sin(atan2(x, z) * 3)) - 0.62; } },
    ell('belt', [1.1, 0.9, 4.1], [1, 0.8, 0.8], { hard: true }), path('belt', [[1.2, 0.7, 4.6], [1.7, -1.8, 5], [1.5, -4.6, 5.1]], 0.36, 0.3, { hard: true }), path('belt', [[0.8, 0.6, 4.6], [0.4, -1.4, 5], [0.7, -3, 5.1]], 0.36, 0.3, { hard: true }),
    // Two ears of last year's corn, tied on.
    path('corn', [[-3.4, 0.2, 3.7], [-3.7, -2.2, 4.6], [-3.8, -4.4, 4.7]], 0.95, 0.5, { hard: true }), path('corn', [[-2.5, 0.2, 4], [-2.3, -2, 5], [-2.2, -3.7, 5.2]], 0.85, 0.45, { hard: true }),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'belt') return twineC(q, 0.06, q.x * 0.8 + q.y);
    if (q.tag === 'corn') return q.y > -0.6 ? strawC(q, 0.05) : (floor(q.y * 1.6 + 30) + floor(q.x * 1.7 + 30)) % 2 ? wornC(MUSTARD, q, 0.1) : wornC(COAT, q, 0.12);
    return wornC(HOMESPUN, q, -0.04);
  },
});

/** The coat from the rope down: open before it, split behind, and gone to rags along its hem. */
const skirts = () => {
  const bell = loft('coat', 'y', [[-17, 0, -0.9, 7.8, 5.4, 6.7], [-10, 0, -0.4, 6.9, 4.8, 5.6], [-5, 0, 0, 6, 4.4, 4.6], [-1, 0, 0.1, 5.3, 4, 3.9], [1.2, 0, 0.1, 5, 3.9, 3.8]]);
  const hung = worked(bell, (x, y, z) => 0.4 * sin(atan2(x, z) * 7 + 0.6) * clamp01(-y / 7));
  const rag = (x, y, z) => {
    const a = atan2(x, z);
    const r = max(1, hypot(x, z));
    const open = (abs(a) - 0.42 - 0.3 * clamp01(-y / 14)) * r;
    const split = (PI - abs(a) - 0.05 - 0.14 * clamp01((-y - 5) / 9)) * r;
    // Torn into tongues: deep nicks between them.
    const u = (a * 2.9 + 20) % 1;
    const nick = abs(u - 0.5) * 2;
    const hem = -11.5 - 3.4 * wave(a, 3, 12) + 4.6 * nick ** 3 + (a > 0 ? 1.2 : 0);
    return [min(open, split), y - hem];
  };
  return {
    K, box: [-9.6, 9.6, -16.6, 1.6, -8.8, 7.2], blend: 0.2, core: COAT[1],
    shapes: [{ tag: 'coat', hard: true, d: (x, y, z) => { const [w, v] = rag(x, y, z); return max(abs(hung.d(x, y, z)) - 0.5, y - 0.8, -w * 0.9, -v * 0.8); } }],
    paint(q) {
      if (q.d > 0) return 0;
      const { x, y, z } = q;
      const [, v] = rag(x, y, z);
      if (hung.d(x, y, z) < -0.16) return toneAt(LINING, 0.2 + 0.6 * vnoise(x, y * 0.3, z, 2));
      const a = atan2(x, z);
      const p = patchAt((a - 1.35) * 6.4, y + 7.4, 1.9, 2.1, 0.16) || patchAt((a + 2.3) * 6.2, y + 5.6, 1.7, 1.8, -0.25);
      if (p) return p === 2 ? toneAt(TWINE, 0.85) : a > 0 ? wornC(MUSTARD, q, 0.04) : sackC(q, -0.12);
      // Mud, and scorched along the edge.
      if (v < 1) return toneAt(COAT, 0.05);
      return wornC(COAT, q, 0.14 * sin(a * 7 + 0.6) - 0.16 * clamp01(1 - v / 4));
    },
  };
};

/* ------------------------------------------------------------ its head ------------------------------------------------------------ */

const SKULL = [
  [-0.6, 0, 0, 1.7, 1.7, 1.7], [0.5, 0, 0.1, 2, 2, 2], [1.5, 0.1, 0.4, 3.7, 3.6, 3.2], [3.4, 0.15, 0.5, 4.5, 4.2, 3.9], [6.2, 0.1, 0.2, 4.5, 4, 4.1], [8.8, -0.1, -0.2, 3.7, 3.2, 3.6], [10.6, -0.2, -0.3, 1.8, 1.6, 1.8],
];
const sack = () => worked(loft('sack', 'y', SKULL), (x, y, z) => 0.24 * sin(atan2(x, z) * 9) * clamp01((1.6 - y) / 1.4) + 0.14 * sin(atan2(x, z) * 6 + y) * clamp01((y - 7.5) / 2));
/** The line of its mouth: a crooked grin, up at its left. */
const lip = (x) => 2.7 + 0.1 * x * x + 0.09 * x;
const EYES = [{ x: 1.95, y: 6.5, r: 1.5 }, { x: -1.75, y: 6.75, r: 1.3 }];
const head = () => {
  const S = sack();
  const front = (x, y) => { for (let z = 5.4; z > 0; z -= 0.1) if (S.d(x, y, z) < 0) return z; return 0; };
  const gum = { tag: 'gum', hard: true, d: (x, y, z) => max(S.d(x, y, z) + 1.2, y - 4.4) };
  return {
    K: FINE, box: [-7, 7, -2.6, 12, -5.8, 6.8], blend: 0.8, core: SACK[1], skin: 1.1,
    shapes: [
      // The sack, less the piece of it below the mouth, and behind that the coals.
      { ...S, d: (x, y, z) => max(S.d(x, y, z), min(lip(x) - y + 0.24, z - 0.9, y - 0.7)) }, gum,
      // Tied off, and frilled out below the twine.
      { tag: 'tie', hard: true, d: (x, y, z) => hypot(hypot(x, z - 0.05) - 1.95, (y - 0.35) * 0.7) - 0.6 },
      { tag: 'frill', hard: true, d: (x, y, z) => { const a = atan2(x, z); const r = hypot(x, z); return max(abs(r - 1.9 - (0.1 - y) * 0.75 - 0.3 * sin(a * 8)) - 0.42, y - 0.2, -2 + 0.7 * wave(a, 3, 4) - y); } },
      // The two bottom corners of the sack, that stand up like ears.
      path('ear', [[3.2, 7.2, -0.6], [4.9, 7.6, -0.9], [6, 7.4, -0.8]], 1.2, 0.5, { hard: true }), path('ear', [[-3.2, 7.4, -0.6], [-4.9, 7.4, -0.8], [-6, 6.7, -1.2]], 1.2, 0.5, { hard: true }),
      ...EYES.map(({ x, y, r }) => { const z = front(x, y); return { tag: 'button', hard: true, x, y, r, d: (a, b, c) => { const v = hypot(a - x, b - y); return max(v - r, abs(c - z - 0.2) - (v > r - 0.42 ? 0.6 : 0.42)); } }; }),
      // Thick stitches across its mouth: they hold as it opens.
      ...[-2.75, -1.35, 0.1, 1.5, 2.8].map((x, i) => { const y = lip(x); const f = front(x, y) + 0.12; return path('stitch', [[x - 0.15, y + 0.95, front(x, y + 0.95) + 0.1], [x + 0.05, y, f], [x + 0.2 * (i % 2 ? 1 : -1), y - 0.95, front(x, y - 0.95) + 0.12]], 0.27, 0.27, { hard: true }); }),
      // Straw out of a burst seam at its temple, and at the neck.
      ...wisps('wisp', [-4, 5, 0.4], 5, (i) => [[-1.2, 0.5 - i * 0.28, 0.5 - (i % 2) * 0.6], 2 + (i % 2) * 0.6, 0.3]),
      ...wisps('wisp', [0, -0.8, 0], 9, (i) => { const a = i * 0.698 + 0.3; return [[sin(a), -0.55, cos(a)], 2.6 + (i % 3) * 0.4, 0.32, [sin(a) * 1.3, 0, cos(a) * 1.3]]; }),
    ],
    paint(q) {
      if (q.d > 0) return 0;
      const { x, y, z } = q;
      switch (q.tag) {
        case 'gum': return z > 0.4 ? emberC(q, 0.62) : toneAt(LINING, 0.4);
        case 'tie': return twineC(q, 0.05, atan2(x, z) * 2 + y);
        case 'stitch': return toneAt(LINING, q.nz > 0.5 ? 0.9 : 0.4);
        case 'wisp': return strawC(q, 0.1);
        case 'button': {
          const s = q.shape;
          const [u, v] = [abs(x - s.x), abs(y - s.y)];
          const r = hypot(u, v);
          if (r > s.r - 0.46) return toneAt(BONE, 0.45 + 0.3 * q.ny);
          // Four holes, with what is in there showing through them.
          if (max(abs(u - 0.4), abs(v - 0.4)) < 0.26) return 0xffa428 | GLOW;
          return toneAt(BONE, r < 0.3 ? 0.1 : 0.55 + 0.2 * q.ny);
        }
        case 'ear': case 'frill': return sackC(q, -0.04);
        default: {
          if (y < lip(x) + 0.5 && z > 0.8 && abs(x) < 3.9) return toneAt(SACK, 0.1);
          // A seam up over its crown, a patch on its cheek, soot round its eyes.
          if (z > 0 && abs(x + 0.2 + 0.2 * sin(y * 2)) < 0.24 && y > 6.6) return floor(y * 1.8) % 2 ? toneAt(LINING, 0.7) : sackC(q, -0.25);
          const p = z > 0 ? patchAt(x - 3.3, y - 4.6, 0.7, 0.7, 0.3) : patchAt(x + 0.5, y - 5, 1.7, 1.6, 0.2);
          if (p) return p === 2 ? toneAt(LINING, 0.6) : wornC(MUSTARD, q, -0.06);
          const soot = z > 0 ? max(...EYES.map((e) => clamp01((1.75 - hypot(x - e.x, y - e.y) / e.r) * 1.6))) : 0;
          return sackC(q, 0.2 - 0.22 * soot);
        }
      }
    },
  };
};
/** What is below its mouth: it drops as the stitches give. */
const jaw = () => {
  const S = sack();
  return {
    K: FINE, box: [-5.4, 5.4, 0.2, 4.6, 0.2, 5.8], pivot: STRAW_AT.jaw, blend: 0.2, core: SACK[1], skin: 1,
    shapes: [{ ...S, hard: true, d: (x, y, z) => max(S.d(x, y, z) - 0.06, -S.d(x, y, z) - 1.35, y - lip(x) + 0.5, 0.95 - z, 0.7 - y) }],
    paint(q) {
      if (q.d > 0) return 0;
      if (S.d(q.x, q.y, q.z) < -0.55) return toneAt(LINING, 0.4);
      return q.y > lip(q.x) - 0.75 ? toneAt(SACK, 0.12) : sackC(q, 0.16);
    },
  };
};
const hat = () => {
  const crown = loft('felt', 'y', [[-1.2, 0, 0, 4.3, 4.2, 4.2], [1.2, 0, 0, 4.2, 4, 4.1], [3.6, 0.2, -0.3, 3.5, 3.3, 3.5], [5.6, 0.7, -1.2, 2.5, 2.3, 2.6], [7.4, 1.5, -2.6, 1.6, 1.4, 1.7], [8.6, 2.2, -4, 0.8, 0.8, 1]]);
  const brim = (x, z) => { const a = atan2(x, z); const r = hypot(x, z); return [0.1 - 0.02 * (r - 4) ** 2 * (1 + 0.8 * cos(a * 2)) + 0.45 * sin(a * 3 + 1) + 0.11 * (r - 4) ** 2 * clamp01(cos(a)) ** 2, 8.3 - 1.3 * clamp01(cos(a)) + 0.9 * wave(a, 2, 14) - r, a]; };
  /** Where something has been at it. */
  const bites = [[2.5, 8.4, 1.5], [-1.9, 8.9, 1.7], [0.5, 9.3, 1.2]];
  return {
    K, box: [-9.8, 9.8, -4, 10, -9.8, 9.8], blend: 0.9, core: FELT[1], skin: 1.2,
    shapes: [
      crown,
      { tag: 'brim', hard: true, d: (x, y, z) => { const [h, edge, a] = brim(x, z); return max(abs(y - h) - 0.46, -edge, ...bites.map(([b, r, w]) => w - hypot(sin(a) * hypot(x, z) - sin(b) * r, cos(a) * hypot(x, z) - cos(b) * r))); } },
      { tag: 'band', hard: true, d: (x, y, z) => max(abs(crown.d(x, y, z) - 0.2) - 0.42, abs(y - 1.4) - 0.9) },
      // A crow's feather in the band, and straw.
      path('quill', [[-3.7, 1, 0.8], [-5, 4.2, 0], [-5.4, 7.6, -1.4]], 0.7, 0.45, { hard: true }), path('quill', [[-3.7, 1, 0.2], [-5.4, 3.2, -1.2], [-6.6, 5.2, -3]], 0.62, 0.42, { hard: true }),
      ...wisps('wisp', [3.6, 1.2, 1.6], 4, (i) => [[0.9, 0.9 - i * 0.35, 0.5 - i * 0.3], 2.8 + (i % 2), 0.36]),
    ],
    paint(q) {
      if (q.d > 0) return 0;
      switch (q.tag) {
        case 'band': return wornC(COAT, q, 0.12);
        case 'quill': return toneAt(CROW, 0.35 + 0.4 * max(0, q.ny) + 0.25 * vnoise(q.x * 2, q.y * 0.6, q.z * 2, 3));
        case 'wisp': return strawC(q, 0.08);
        case 'brim': { const [, edge] = brim(q.x, q.z); return edge < 0.7 ? toneAt(FELT, 0.8) : wornC(FELT, q, q.ny < -0.3 ? -0.24 : 0.04); }
        default: return wornC(FELT, q, 0.02);
      }
    },
  };
};

/* ------------------------------------------------------------ its limbs ------------------------------------------------------------ */

const arm = (side) => () => ({
  K, box: [-3.6, 3.6, -11.4, 3, -3.6, 3.6], blend: 1, core: STRAW[1], skin: 1.2,
  shapes: [worked(loft('coat', 'y', [[-10.6, 0, 0.1, 1.9, 1.9, 1.9], [-8.6, 0, 0, 2.2, 2.3, 2.3], [-5, 0, 0, 2.4, 2.4, 2.4], [-1.6, 0, 0, 2.7, 2.8, 2.7], [1, side * -0.2, 0, 2.4, 2.5, 2.4], [2.4, side * -0.4, 0, 1.3, 1.4, 1.4]]), (x, y, z) => 0.3 * sin(y * 1.9 + x + z * 0.5) * clamp01(1 - abs(y + 7) / 5))],
  paint(q) {
    if (q.d > 0) return 0;
    const p = side > 0 ? patchAt(q.x - 0.2, q.y + 8, 1.3, 1.4, 0.2) * (q.z < 0 ? 1 : 0) : patchAt(q.z, q.y + 4, 1.4, 1.5, -0.2) * (q.x < 0 ? 1 : 0);
    if (p) return p === 2 ? toneAt(TWINE, 0.85) : side > 0 ? wornC(MUSTARD, q, 0.04) : wornC(HOMESPUN, q, 0.12);
    return wornC(COAT, q, 0.02);
  },
});
/** The sleeve, in rags, and out of it the sheaf its arm is, bound in to nothing at the wrist. */
const fore = (side) => () => {
  const cuff = loft('coat', 'y', [[-8, 0, 0, 3, 3, 3], [-5, 0, 0, 2.6, 2.6, 2.6], [-2, 0, 0, 2.3, 2.3, 2.3], [1.4, 0, 0, 1.9, 1.9, 1.9]]);
  const hem = (x, z) => { const a = atan2(x, z); return -5.6 - 1.7 * wave(a + side, 3, 17) + 1.6 * abs((((a * 1.3 + 9) % 1) - 0.5) * 2) ** 3; };
  return {
    K, box: [-4.4, 4.4, -11, 2.2, -4.4, 4.4], blend: 0.8, core: STRAW[1], skin: 1.2,
    shapes: [
      loft('straw', 'y', [[-10, 0, 0, 1.15, 1.15, 1.15], [-8.6, 0, 0, 1.2, 1.2, 1.2], [-7, 0, 0, 1.75, 1.75, 1.75], [-4, 0, 0, 1.8, 1.8, 1.8], [0, 0, 0, 1.6, 1.6, 1.6]]),
      { tag: 'coat', hard: true, d: (x, y, z) => max(cuff.d(x, y, z), y < -3 ? -cuff.d(x, y, z) - 0.95 : -9, hem(x, z) - y) },
      { tag: 'twine', hard: true, d: (x, y, z) => hypot(hypot(x, z) - 1.35, (y + 8.7) * 0.55) - 0.55 },
      ...wisps('wisp', [0, -6.6, 0], 7, (i) => { const a = i * 0.898; return [[sin(a), -1.5, cos(a)], 3 + (i % 3) * 0.4, 0.36, [sin(a) * 1.3, 0, cos(a) * 1.3]]; }),
    ],
    paint(q) {
      if (q.d > 0) return 0;
      if (q.tag === 'straw' || q.tag === 'wisp') return strawC(q, q.y > -6 ? -0.2 : 0.02);
      if (q.tag === 'twine') return twineC(q, 0.05);
      if (cuff.d(q.x, q.y, q.z) < -0.55) return toneAt(LINING, 0.4);
      return q.y < hem(q.x, q.z) + 0.6 ? toneAt(COAT, 0.1) : wornC(COAT, q, 0);
    },
  };
};
/** Where a hand would be: the haft goes in, wound round and round with twine, and the straw is splayed about it. */
const hand = () => ({
  K, box: [-3.6, 3.6, -3.4, 3, -3.6, 3.6], blend: 0.8, core: STRAW[1], skin: 1.1,
  shapes: [
    ell('twine', [0, 0.3, 0], [1.6, 1.9, 1.6]),
    ...wisps('wisp', [0, 0.2, 0], 8, (i) => { const a = i * 0.785 + 0.2; return [[sin(a), -0.9 + 0.25 * (i % 2), cos(a)], 3.1 + (i % 3) * 0.35, 0.4, [sin(a) * 0.9, 0, cos(a) * 0.9]]; }),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'wisp' ? strawC(q, 0.05) : twineC(q, 0, q.y + q.x * 0.3)),
});
/** Its point is up along y and hooks over toward z; the edge is the inside of the hook. */
const HOOK = [[0, 2.8, 0], [0, 4.6, -1.5], [0, 7.4, -2.7], [0, 10.4, -2.3], [0, 12.9, -0.4], [0, 14.2, 2.4], [0, 14, 5.4], [0, 12.9, 7.6]];
const sickle = () => {
  const spine = path('blade', HOOK, 1.35, 0.35, { flat: 0.36, pow: 1.5 });
  const line = path('line', HOOK, 0, 0);
  return {
    K: 2, box: [-1.6, 1.6, -3.6, 16, -4.8, 8.6], blend: 0.3, core: RUST[1], skin: 1,
    shapes: [
      path('haft', [[0, -3.2, 0], [0, -1, 0.1], [0, 2.6, 0]], 0.8, 0.72, { hard: true }), { ...spine, hard: true },
      { tag: 'ferrule', hard: true, d: (x, y, z) => max(hypot(x, z) - 1, abs(y - 2.7) - 0.75) }, ell('ferrule', [0, -3, 0], [0.95, 0.6, 0.95], { hard: true }),
    ],
    paint(q) {
      if (q.d > 0) return 0;
      if (q.tag === 'haft') return woodC(q, 0.02);
      if (q.tag === 'ferrule') return rustC(q, -0.1);
      // Bright along the inside where it is whetted, rusted along its back.
      const mid = [0, 8.6, 2.6];
      const far = hypot(q.y - mid[1], q.z - mid[2]);
      const t = line.along(q.x, q.y, q.z);
      const i = min(HOOK.length - 2, floor(t * (HOOK.length - 1)));
      const f = t * (HOOK.length - 1) - i;
      const at = hypot(HOOK[i][1] + (HOOK[i + 1][1] - HOOK[i][1]) * f - mid[1], HOOK[i][2] + (HOOK[i + 1][2] - HOOK[i][2]) * f - mid[2]);
      const inside = at - far;
      if (inside > 0.12 || t > 0.93) return toneAt(EDGE, clamp01(0.6 + 0.3 * vnoise(q.y * 0.7, q.z * 0.7, 1, 4) + (t > 0.9 ? 0.2 : 0)));
      return rustC(q, 0.08);
    },
  };
};

const thigh = (side) => () => ({
  K, box: [-4.2, 4.2, -13.6, 3, -4, 4], blend: 1, core: STRAW[1], skin: 1.2,
  shapes: [worked(loft('hose', 'y', [[-13, 0, 0.2, 2.1, 2.1, 2], [-11, 0, 0.2, 2.5, 2.6, 2.3], [-6, side * 0.1, 0.1, 2.8, 2.8, 2.7], [-1, 0, 0, 3, 3.1, 3.1], [1.6, 0, 0, 2.5, 2.8, 2.8]]), (x, y, z) => 0.24 * sin(y * 1.7 + z) * clamp01(1 - abs(y + 10) / 5))],
  paint(q) {
    if (q.d > 0) return 0;
    // One knee is patched, the other is out.
    if (q.z > 0.6) {
      const p = side > 0 ? patchAt(q.x, q.y + 11, 1.5, 1.5, 0.12) : patchAt(q.x, q.y + 10.8, 1.2, 1, 0.3);
      if (p) return side > 0 ? (p === 2 ? toneAt(TWINE, 0.85) : wornC(COAT, q, 0.14)) : p === 2 ? toneAt(HOMESPUN, 0.7) : strawC(q, 0);
    }
    return wornC(HOMESPUN, q, 0);
  },
});
const shin = (side) => () => {
  const hose = loft('hose', 'y', [[-9, 0, 0, 2.7, 2.6, 2.7], [-5, 0, 0, 2.4, 2.3, 2.5], [-1, 0, 0.1, 2.3, 2.3, 2.3], [1.4, 0, 0.1, 2, 2, 1.9]]);
  const hem = (x, z) => { const a = atan2(x, z); return (side > 0 ? -5.4 : -7.6) - 1.4 * wave(a + side * 2, 3, 23) + 1.8 * abs((((a * 1.4 + 9) % 1) - 0.5) * 2) ** 3; };
  return {
    K, box: [-4.2, 4.2, -12.6, 2.2, -4.2, 4.2], blend: 0.8, core: STRAW[1], skin: 1.2,
    shapes: [
      loft('straw', 'y', [[-12, 0, 0, 1.3, 1.3, 1.3], [-10.4, 0, 0, 1.35, 1.35, 1.4], [-8.6, 0, 0, 1.9, 1.9, 1.9], [-5, 0, 0, 1.9, 1.9, 1.9], [0, 0, 0, 1.6, 1.6, 1.6]]),
      { tag: 'hose', hard: true, d: (x, y, z) => max(hose.d(x, y, z), y < -3.4 ? -hose.d(x, y, z) - 0.95 : -9, hem(x, z) - y) },
      ...[-10.3, -7.9].slice(0, side > 0 ? 2 : 1).map((h) => ({ tag: 'twine', hard: true, d: (x, y, z) => hypot(hypot(x, z) - (h < -9 ? 1.45 : 1.85), (y - h) * 0.6) - 0.5 })),
      ...(side > 0 ? wisps('wisp', [0, -6.6, 0], 6, (i) => { const a = i * 1.047; return [[sin(a), -1.7, cos(a)], 2.6, 0.36, [sin(a) * 1.4, 0, cos(a) * 1.4]]; }) : []),
    ],
    paint(q) {
      if (q.d > 0) return 0;
      if (q.tag === 'straw' || q.tag === 'wisp') return strawC(q, 0);
      if (q.tag === 'twine') return twineC(q, 0.05);
      if (hose.d(q.x, q.y, q.z) < -0.55) return toneAt(LINING, 0.4);
      return q.y < hem(q.x, q.z) + 0.55 ? toneAt(HOMESPUN, 0.1) : wornC(HOMESPUN, q, 0);
    },
  };
};
/** Its right foot: the end of the sheaf, splayed like a broom. */
const sheaf = () => ({
  K, box: [-4.4, 4.4, -2.7, 2, -3.8, 6.2], blend: 0.7, core: STRAW[1], skin: 1.1,
  shapes: [
    ell('straw', [0, -0.5, 0.2], [1.5, 1.7, 1.6]),
    ...Array.from({ length: 11 }, (_, i) => {
      const a = (i - 5) * 0.3;
      const len = 4.7 + ((i * 3) % 4) * 0.4 - abs(i - 5) * 0.12;
      return path('stalk', [[sin(a) * 0.7, -0.2, cos(a) * 0.6], [sin(a) * len * 0.55, -1.35, cos(a) * len * 0.5 + 0.3], [sin(a) * len * 0.8, -2, cos(a) * len]], 0.62, 0.46, { hard: true });
    }),
    ...Array.from({ length: 4 }, (_, i) => { const a = PI + (i - 1.5) * 0.5; return path('stalk', [[sin(a) * 0.7, -0.4, cos(a) * 0.6], [sin(a) * 2.7, -2, cos(a) * 2.6]], 0.6, 0.45, { hard: true }); }),
  ],
  paint: (q) => (q.d > 0 ? 0 : strawC(q, q.tag === 'stalk' && q.z > 3.8 ? 0.1 : -0.04, q.tag === 'stalk' ? 'z' : 'y')),
});
/** Its left: a boot split across the toe, with straw coming out of it. */
const boot = () => ({
  K, box: [-3.4, 3.4, -2.7, 3, -3.4, 6.4], blend: 0.6, core: FELT[0], skin: 1.1,
  shapes: [
    lathe('hide', [0, 2.4, -0.1], [[0, 2.2], [0.5, 2.05], [3.2, 1.85]], 'y', { wall: 0.6 }),
    loft('hide', 'z', [[-2.4, 0, -1, 1.3, 1.5, 1], [-0.8, 0, -0.8, 1.8, 1.9, 1.1], [1.2, -0.1, -1, 1.9, 1.5, 1], [3.6, -0.2, -1.1, 2.1, 1.1, 0.9], [5.2, -0.2, -1.2, 1.4, 0.8, 0.8]]),
    slab('sole', [-0.1, -2.3, 1.4], [2.1, 0.35, 3.9], 0.3), slab('sole', [0, -2.1, -1.6], [1.7, 0.5, 1.1], 0.3),
    ...wisps('wisp', [-0.2, -1.5, 4.2], 5, (i) => [[(i - 2) * 0.4, 0.12 * (i % 2), 1], 1.9 + (i % 2) * 0.3, 0.34]),
    ...wisps('wisp', [0, 1.8, 0], 7, (i) => { const a = i * 0.898; return [[sin(a), 0.5, cos(a)], 1.7, 0.34, [sin(a) * 1.2, 0, cos(a) * 1.2]]; }),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'wisp') return strawC(q, 0.05, q.y > 0.6 ? 'y' : 'z');
    if (q.tag === 'sole') return toneAt(FELT, 0.2);
    if (q.z > 3.9 && abs(q.y + 1.5) < 0.42) return toneAt(LINING, 0.3);
    return q.z > 0.8 && q.z < 3.4 && abs(q.x) < 0.8 && floor(q.z * 1.4) % 2 ? toneAt(TWINE, 0.7) : wornC(FELT, q, 0.12);
  },
});

/* ------------------------------------------------------------ what it carries ------------------------------------------------------------ */

/** The stake it came down from, snapped off below its back, and the bar its arms were tied out along. */
const stake = () => {
  const h = STRAW_AT.bar;
  return {
    K, box: [-10.4, 14, -12.4, 11.6, -2, 2.4], blend: 0.3, core: WOOD[1], skin: 1.1,
    shapes: [
      path('post', [[0.3, 11, 0], [0, 2, 0], [-0.2, -9.6, 0]], 0.95, 1.1, { hard: true }),
      path('post', [[-0.6, -9, 0.2], [-0.9, -12, 0.1]], 0.6, 0.25, { hard: true }), path('post', [[0.35, -9, -0.2], [0.5, -10.9, -0.2]], 0.5, 0.25, { hard: true }),
      path('bar', [[13.2, h + 0.3, 0.9], [0, h, 1], [-8, h - 0.5, 0.9]], 0.8, 0.86, { hard: true }), path('bar', [[-7.8, h - 0.4, 0.8], [-9.8, h - 1, 0.8]], 0.45, 0.22, { hard: true }), path('bar', [[-7.8, h - 0.6, 1.1], [-9.1, h - 0.3, 1.2]], 0.4, 0.2, { hard: true }),
      ...[1, -1].map((s) => ({ tag: 'rope', hard: true, d: (x, y, z) => { const v = (y - h) - s * x; return max(hypot(v * 0.6, max(0, hypot(x * 0.55, (y - h) * 0.55) - 1.3), max(0, abs(z - 0.5) - 1.75)) - 0.46, -9); } })),
      ell('nail', [12, h + 0.3, 1.8], [0.45, 0.45, 0.4], { hard: true }),
    ],
    paint(q) {
      if (q.d > 0) return 0;
      if (q.tag === 'rope') return twineC(q, 0.04, q.x + q.y);
      if (q.tag === 'nail') return rustC(q, 0.2);
      const broken = q.tag === 'post' ? q.y < -9.2 : q.x < -8.2;
      return broken ? toneAt(WOOD, 0.95) : woodC(q, 0, q.tag === 'post' ? 'y' : 'x');
    },
  };
};
/** A burning handful of itself: it hangs from the crook of its sickle. */
const wisp = () => ({
  K, box: [-3.4, 3.4, -3.4, 3.4, -3.4, 3.4], blend: 0.6, core: 0xff8a1c | 0, skin: 9,
  shapes: [
    ell('coal', [0, 0, 0], [1.5, 1.3, 1.5]),
    ...wisps('stalk', [0, 0, 0], 12, (i) => { const y = 1 - (i + 0.5) / 6; const a = i * 2.399; const r = Math.sqrt(1 - y * y); return [[cos(a) * r, y, sin(a) * r], 2.6 + (i % 3) * 0.35, 0.42]; }),
  ],
  paint: (q) => (q.d > 0 ? 0 : emberC(q, q.tag === 'coal' ? 0.95 : 0.95 - hypot(q.x, q.y, q.z) * 0.24)),
});
/** What is left of it: a heap of threshed straw, wide and low, a few coals in it. */
const heap = () => {
  const mound = worked(ell('straw', [0, -0.8, 0], [15, 5.6, 13]), (x, y, z) => 0.8 * (vnoise(x * 0.5, y * 0.5, z * 0.5, 3) - 0.4));
  return {
    K: 1, box: [-20, 20, 0, 8, -19, 19], blend: 0.8, core: STRAW[1], skin: 1.4,
    shapes: [
      mound,
      ...Array.from({ length: 22 }, (_, i) => { const a = i * 2.399; const r = 6 + (i % 6) * 1.9; return path('stalk', [[cos(a) * r * 0.6, 4, sin(a) * r * 0.5], [cos(a) * r, 2.2 + (i % 3) * 0.6 - r * 0.1, sin(a) * r * 0.9], [cos(a) * (r + 4), 0.6, sin(a) * (r + 3.4)]], 0.6, 0.55, { hard: true }); }),
    ],
    paint(q) {
      if (q.d > 0) return 0;
      if (q.tag === 'straw' && vnoise(q.x * 0.55, q.y * 0.5, q.z * 0.55, 77) > 0.76) return emberC(q, 0.3);
      const a = atan2(q.z, q.x);
      return strawC(q, 0, abs(cos(a)) > 0.7 ? 'x' : 'z');
    },
  };
};

/* A crow, sitting: its feet are at the origin and it looks along z. (Those that nest in Grimthresh are of the same brood.) */
export const crow = () => ({
  K: 2.2, box: [-2.4, 2.4, -0.4, 7, -6.4, 5], blend: 0.9, core: CROW[0], skin: 1.1,
  shapes: [
    ell('down', [0, 2.6, -0.3], [1.6, 1.7, 2.7], { rot: [-0.5, 0, 0] }), ell('down', [0, 4.7, 1.5], [1.15, 1.2, 1.4]), path('down', [[0, 3.4, 0.7], [0, 4.6, 1.3]], 1.2, 1),
    path('beak', [[0, 4.8, 2.4], [0, 4.7, 3.4], [0, 4.2, 4.4]], 0.62, 0.24, { hard: true }),
    path('tail', [[0, 1.9, -2], [0, 1, -5.6]], 0.9, 0.95, { hard: true, flat: 1.4 }),
    ...both((s) => [path('leg', [[s * 0.7, 1.6, 0], [s * 0.75, 0.4, 0.2]], 0.34, 0.28, { hard: true }), path('leg', [[s * 0.75, 0.2, -0.7], [s * 0.75, 0.2, 1.2]], 0.3, 0.26, { hard: true })]),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'beak' || q.tag === 'leg') return toneAt(CROW, 0.3);
    if (q.z > 1.6 && abs(abs(q.x) - 1) < 0.34 && hypot(q.y - 5, q.z - 2.1) < 0.36) return 0xff5a10 | GLOW;
    return toneAt(CROW, clamp01(0.36 + 0.36 * q.ny + 0.3 * (vnoise(q.x * 1.6, q.y * 0.8, q.z * 1.2, 9) - 0.4)));
  },
});
/** Its wing, open, out along x: three rows of feathers, the last ones fingered. */
export const wing = () => ({
  K: 2.2, box: [-0.6, 9.6, -0.8, 0.8, -5, 1.8], blend: 0.2, core: CROW[0], skin: 1,
  shapes: [
    path('arm', [[0, 0, 0], [3.4, 0, 0.9], [6.4, 0, 0.4]], 0.62, 0.45, { hard: true }),
    ...Array.from({ length: 8 }, (_, i) => { const a = 1.5 - i * 0.2; const from = [0.8 + i * 0.82, 0, 0.3 + 0.4 * sin(i * 0.4)]; const len = 3.4 + 0.3 * i; return path('quill', [from, [from[0] + cos(a) * len, i % 2 ? 0.12 : -0.12, from[2] - sin(a) * len]], 0.62, 0.42, { hard: true, flat: 1 }); }),
  ],
  paint: (q) => (q.d > 0 || abs(q.y) > 0.5 ? 0 : toneAt(CROW, q.tag === 'arm' ? 0.5 : 0.24 + 0.4 * vnoise(q.x * 1.4, 1, q.z * 0.5, 5))),
});

let form = null;
export function strawlingForm() {
  const c = (f) => () => carveForm(f());
  return (form ||= joinForms([], STRAW_U, [
    ['hips', c(hips)], ['chest', c(chest)], ['skirts', c(skirts)], ['head', c(head)], ['jaw', c(jaw)], ['hat', c(hat)],
    ['armL', c(arm(-1))], ['armR', c(arm(1))], ['foreL', c(fore(-1))], ['foreR', c(fore(1))], ['handR', c(hand), { twin: 'handL' }], ['sickle', c(sickle)],
    ['thighL', c(thigh(-1))], ['thighR', c(thigh(1))], ['shinL', c(shin(-1))], ['shinR', c(shin(1))], ['footL', c(boot)], ['footR', c(sheaf)],
    ['stake', c(stake)], ['wisp', c(wisp)], ['heap', c(heap)], ['crow', c(crow)], ['wingL', c(wing), { twin: 'wingR' }],
  ]));
}
