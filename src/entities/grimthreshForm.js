import { Group, MeshBasicMaterial } from 'three';
import { hangForm } from './formRig.js';
import { both, carveForm, clamp01, ell, hoop, joinForms, loft, path, slab, toneAt, vnoise } from './giantForm.js';
import { GLOW } from './piratePaint.js';
import { worked } from './manForm.js';
import { crow, wing } from './strawlingForm.js';
import { COAT, CROW, EDGE, FELT, GOURD, GREEN, LINING, MUSTARD, OILED, SACK, STALK, STRAW, TWINE, WITHY, WOOD, emberC, patchAt, rustC, sackC, strawC, twineC, wisps, withyC, woodC, wornC } from './strawPaint.js';

/**
 * Grimthresh, the Wicker Harvester, carved over the bones of src/entities/man.js: a colossus as tall as a barn, made of what a
 * field leaves. His ribs are a cage of withies with a fire in it, and from the front you look straight in; round that a
 * farmer's long coat of oiled canvas, gone to rags; his arms and legs are bundles of brushwood bound in twine, too long for him.
 * His head is a gourd, carved, with the fire behind its face, under a hat with a brim like a cartwheel. He still has the beam he
 * was hung from across his back, with a bale tied under it that has caught light; pitchfork tines and sickles stick out of his
 * thatch, and crows live in all of it. In his fist is a scythe made to his size, and from his other wrist hangs a flail with a
 * burning sheaf for a swipple. One unit is 0.077 m, and he is drawn 1.8 times as big; +z is the way he faces, the scythe is on +x.
 */
const { sin, cos, abs, atan2, max, min, hypot, floor, PI } = Math;
const K = 1.6;
const FINE = 1.9;
export const GRIM_U = 0.077;
export const GRIM_BONES = {
  hip: 39, waist: 2.5, neck: [0, 21.2, 4.6], shoulder: [11.4, 18.2, 0], arm: 15.5, grip: 16.6, wrist: 16.6, leg: [4.6, 0, 0], thigh: 18, shin: 17.2, sole: 3.8,
};
export const GRIM_AT = {
  jaw: [0, 2.6, -0.6], hat: [0, 11.4, 1], fire: [0, 2.6, 0.8], bale: [0, 8.6, -12.6], lantern: [-7.4, -0.6, 6.4], nest: [-1.2, 5.6, -0.4],
  /** Where on him a crow sits: in the nest in his thatch, and on the brim of his hat. */
  perch: [[-1.2, 6.4, -0.4], [7.6, 1.5, 3.4]],
  /** What hangs from his left wrist: so many links, that long each, and the swipple after them. */
  chain: { n: 3, long: 5.4 }, swipple: 13, eyes: [[3.1, 7.4, 7], [-3.2, 7.7, 7]],
  /** The scythe, up from his fist: where its foot is, where its blade begins, and the point of it. */
  scythe: { foot: -27, head: 40, tip: [0, 24, 33] },
};
const wave = (a, n, s) => vnoise((cos(a) + 1.2) * n, (sin(a) + 1.2) * n, 3.3, s);
/** 1 at the middle of every `size`th step, 0 halfway to the next. */
const tri = (v, size) => abs((((v / size) % 1) + 1) % 1 - 0.5) * 2;
/** Withies woven over and under: how far they stand out at `u` round and `v` up. */
const woven = (u, v) => { const j = floor(v / 1.5); const over = cos((u / 3.4 + (j % 2 ? 0.5 : 0)) * 2 * PI); return 0.24 * over + 0.2 * (1 - 2 * abs((((v / 1.5) % 1) + 1) % 1 - 0.5) * 2) ; };
const weaveC = (q, u, v, more = 0) => {
  const j = floor(v / 1.5);
  const f = (((v / 1.5) % 1) + 1) % 1;
  const over = cos((u / 3.4 + (j % 2 ? 0.5 : 0)) * 2 * PI);
  return toneAt(WITHY, clamp01(0.46 + 0.16 * over + (f < 0.2 ? -0.3 : 0.12 * q.ny) + 0.18 * (vnoise(j * 1.7, u * 0.4, 2, 5) - 0.5) + more));
};

/* ------------------------------------------------------------ his body ------------------------------------------------------------ */

const CAGE = [
  [-3, 0, 0, 5.6, 4.8, 4.4], [0, 0, 0.2, 6.4, 5.8, 5], [5, 0, 0.6, 9, 7.8, 6.2], [10, 0, 0.8, 10.4, 8.8, 7.2], [14.5, 0, 0.4, 10.2, 7.8, 7.2], [18, 0, 0, 8.6, 5.6, 6.2], [20.5, 0, 0.6, 5.2, 3.8, 4.4], [22.5, 0, 1.6, 3, 2.8, 2.8],
];
const STAVES = 22;
const HOOPS = [1.2, 5.4, 9.8, 14.2, 17.4];
const cage = loft('cage', 'y', CAGE);
const coatOf = loft('coat', 'y', CAGE.map(([y, x, z, w, f, b]) => [y, x, z, w + 1.6, f + 1.4, b + 1.5]));
/** How far to the side of the coat's opening a point on it is. */
const gape = (x, y) => abs(x) - (4 + 3.4 * clamp01(1 - abs(y - 7.6) / 10) + 0.9 * (vnoise(x > 0 ? 2 : 9, y * 0.6, 3, 8) - 0.5));
/** Through the bars: 1 in the part of the cage that is open. */
const bars = (x, y, z) => z > -1.5 && abs(atan2(x, z - 0.4)) < 1.35 && y > 1 && y < 17.4;

const chest = () => {
  const cloth = worked(coatOf, (x, y, z) => 0.42 * sin(atan2(x, z) * 9 + y * 0.12) * clamp01((16 - y) / 12) + 0.3 * sin(y * 0.9 + x * 0.3) * vnoise(x * 0.3, y * 0.3, z * 0.3, 5));
  const lattice = {
    tag: 'cage', hard: true,
    d(x, y, z) {
      const s = cage.d(x, y, z);
      const a = atan2(x, z - 0.4);
      const r = hypot(x, z - 0.4);
      if (!bars(x, y, z)) return abs(s - 0.2 * woven(a * r, y)) - 0.8;
      const i = floor((a / (2 * PI)) * STAVES + 0.5);
      const stave = abs(a - (i / STAVES) * 2 * PI) * r;
      // Three of them have been broken outward: what it is that burns in there got out once.
      const gone = (i === 1 || i === 2) && y > 6 && y < 13.2 + (i === 2 ? -1.6 : 0);
      const band = min(...HOOPS.map((h, j) => abs(y - h - 0.25 * sin(a * 5 + j)) + (j === 2 && a > 0.1 && a < 0.75 ? 9 : 0)));
      return max(abs(s) - 0.72, min(gone ? 9 : stave - 0.62, band - 0.62));
    },
  };
  return {
    K, box: [-19, 19, -4.4, 29, -12, 13], blend: 0.8, core: WITHY[1], skin: 1.3,
    shapes: [
      lattice,
      // The broken ends.
      path('stub', [[1.9, 6, 9.1], [2.6, 7.8, 10.2], [3.6, 9, 11.4]], 0.62, 0.5, { hard: true }), path('stub', [[4.8, 6, 8], [6, 7.4, 9.4], [6.6, 8.3, 10.6]], 0.6, 0.48, { hard: true }), path('stub', [[2.2, 13.2, 8.6], [2.4, 11.8, 10], [2.2, 10.8, 11]], 0.62, 0.48, { hard: true }),
      // The coals he is banked with, and the bottom of the cage.
      ell('coals', [0, 0.6, 0.6], [6, 2.8, 5.2], { hard: true }),
      { tag: 'coat', hard: true, d: (x, y, z) => max(abs(cloth.d(x, y, z)) - 0.62, z > 0 ? -gape(x, y) : -9, y - 20.6, -4 - y) },
      // Its collar stands up behind his head, torn.
      { tag: 'collar', hard: true, d: (x, y, z) => { const a = atan2(x, z + 0.6); const r = hypot(x, z + 0.6); const top = 27 - 5.2 * clamp01(cos(a) + 0.5) - 2.6 * wave(a, 3, 6) + 2.2 * (tri(a, 0.62) - 0.5); return max(abs(r - 5.4 - (y - 18.6) * 0.42) - 0.62, 18.2 - y, y - top, z > 0 ? 3.2 + (y - 18) * 0.25 - abs(x) : -9); } },
      // Lapels.
      ...both((s) => ({ tag: 'lapel', hard: true, d: (x, y, z) => { const c = cloth.d(x, y, z); const u = gape(x, y); return max(abs(c - 0.9) - 0.6, x * s < 0 ? 9 : -9, -u - 0.4, u - 3 + abs(y - 13.4) * 0.42, 8.6 - y, -z); } })),
      // The beam he was hung from, and what holds it and the bale to him.
      path('beam', [[-17.6, 20.8, -7], [0, 20.3, -7.6], [17.4, 19.4, -7]], 1.2, 1.35, { hard: true }), path('beam', [[-17.4, 21.2, -6.8], [-18.8, 21.8, -6.8]], 0.6, 0.45, { hard: true }), path('beam', [[17.2, 18.9, -7.2], [18.7, 18.4, -7.2]], 0.62, 0.46, { hard: true }),
      ...both((s) => [
        { tag: 'rope', hard: true, d: (x, y, z) => { const v = x * s - 6.6 - (y - 8) * 0.12; return max(hypot((cloth.d(x, y, z) - 0.9) * 0.9, v) - 0.72, -1 - y, y - 21); } },
        { tag: 'rope', hard: true, d: (x, y, z) => { const v = hypot((y - 20.3) * 0.9, z + 7.4) - 1.75; return hypot(v, max(0, abs(x * s - 6.6) - 0.9)) - 0.6; } },
      ]),
      // Straw out of the neck of it and both armholes.
      ...wisps('wisp', [0, 19.8, 1], 15, (i) => { const a = i * 0.419 + 0.2; return [[sin(a), 0.42 - 0.45 * (i % 2), cos(a)], 6 + (i % 3) * 0.9, 0.6, [sin(a) * 3.4, 0, cos(a) * 2.6]]; }),
      ...both((s) => wisps('wisp', [s * 9.6, 17.4, 0], 9, (i) => { const a = i * 0.698; return [[s * 0.9, sin(a) + 0.2, cos(a)], 5.4 + (i % 2) * 1.2, 0.6, [0, sin(a) * 2.4, cos(a) * 2.6]]; })),
      // What his neck is.
      path('neck', [[0, 18.6, 1], [0, 21.4, 3.4], [0, 23, 5]], 2.9, 2.2, { hard: true }),
    ],
    paint(q) {
      if (q.d > 0) return 0;
      const { x, y, z } = q;
      switch (q.tag) {
        case 'cage': {
          const a = atan2(x, z - 0.4);
          // Lit from behind: every withy that has the fire at its back glows on that side.
          if (cage.d(x, y, z) < -0.15) return toneAt([0x3a0f02, 0x6a2003, 0x9c3a06, 0xc8580c], clamp01(0.75 - hypot(x * 0.5, y - 6, (z - 1) * 0.5) * 0.045)) | GLOW;
          if (!bars(x, y, z)) return weaveC(q, a * 9, y);
          const i = floor((a / (2 * PI)) * STAVES + 0.5);
          return HOOPS.some((h, j) => abs(y - h - 0.25 * sin(a * 5 + j)) < 0.6) ? withyC(q, 0.02 + (i % 2 ? 0.12 : -0.08), 'x') : withyC(q, 0.06 + 0.12 * ((i * 7) % 3 - 1), 'y');
        }
        case 'stub': return q.shape.along(x, y, z) > 0.66 ? emberC(q, 0.4) : withyC(q, -0.1);
        case 'coals': return vnoise(x * 0.7, y * 0.7, z * 0.7, 4) > 0.42 ? emberC(q, 0.62) : toneAt(LINING, 0.6);
        case 'beam': return abs(x) > 16.8 ? toneAt(WOOD, 0.95) : woodC(q, -0.02, 'x');
        case 'rope': return twineC(q, 0.04, x * 0.6 + y + z * 0.6);
        case 'wisp': return strawC(q, 0.06, 'y');
        case 'neck': return twineC(q, -0.1, y * 0.7 + z * 0.5);
        case 'collar': return hypot(x, z + 0.6) < 5.4 + (y - 18.6) * 0.42 ? toneAt(LINING, 0.5) : wornC(OILED, q, 0.02);
        case 'lapel': return gape(x, y) > 2.2 - abs(y - 13.4) * 0.42 ? toneAt(OILED, 0.1) : wornC(COAT, q, -0.06);
        default: {
          if (cloth.d(x, y, z) < -0.2) return toneAt(LINING, 0.3 + 0.5 * vnoise(x, y * 0.4, z, 2));
          if (z > 0 && gape(x, y) < 0.7) return toneAt(OILED, 0.08);
          const p = z > 0 ? patchAt(abs(x) - 9.2, y - (x > 0 ? 6 : 10.4), 1.7, 2.1, x > 0 ? 0.2 : -0.16) : patchAt(x - 4.4, y - 2, 2.4, 2.2, -0.18) || patchAt(x + 7.4, y - 13, 1.7, 2.4, 0.14);
          if (p) return p === 2 ? toneAt(TWINE, 0.85) : z > 0 ? (x > 0 ? wornC(MUSTARD, q, 0) : wornC(GREEN, q, 0.14)) : x > 0 ? wornC(COAT, q, 0.08) : sackC(q, -0.16);
          return wornC(OILED, q, abs(abs(x) - 8) < 0.3 && z < 0 ? -0.2 : 0);
        }
      }
    },
  };
};

/** The fire in him: tongues of it, two lots, that take turns. */
const flames = (list, seed) => () => ({
  K: 1.3, box: [-6.6, 6.6, -1.4, 18, -5.6, 5.8], blend: 2.4, core: 0xffc040, skin: 9,
  shapes: list.map(([x, z, h, r, bend]) => path('flame', [[x, 0, z], [x + bend * 0.4, h * 0.36, z], [x - bend * 0.5, h * 0.7, z * 0.7], [x * 0.7 + bend, h, z * 0.5]], r, 0.3, { pow: 1.3 })),
  paint(q) {
    if (q.d > 0) return 0;
    const heat = clamp01(1.02 - q.y / 17 - 0.26 * vnoise(q.x * 0.5, q.y * 0.3, q.z * 0.5, seed) + 0.1 * abs(q.nz));
    return [0x9a1c02, 0xd23c04, 0xf2650a, 0xff9420, 0xffc044, 0xffe488][min(5, floor(heat * 6.4))] | GLOW;
  },
});

const hips = () => {
  const pelvis = loft('basket', 'y', [[-7, 0, 0, 5.6, 4, 4], [-4, 0, 0, 7.4, 5, 5], [0, 0, 0, 7.4, 5.4, 5], [4, 0, 0.1, 6.4, 5, 4.6]]);
  return {
    K, box: [-10.6, 10.6, -10, 5, -7, 9.6], blend: 1, core: WITHY[1], skin: 1.3,
    shapes: [
      worked(pelvis, (x, y, z) => woven(atan2(x, z) * 7, y)),
      { tag: 'belt', hard: true, d: (x, y, z) => hypot(pelvis.d(x, y, z) - 0.7, max(0, abs(y - 1.2 - 0.35 * sin(atan2(x, z) * 3)) - 0.7)) - 0.8 },
      ell('belt', [1.6, 1.2, 6.8], [1.6, 1.4, 1.1], { hard: true }), path('belt', [[2, 0.8, 7.2], [3, -3.4, 7.8], [2.6, -8, 8]], 0.6, 0.5, { hard: true }), path('belt', [[1.2, 0.6, 7.2], [0.6, -2.8, 7.8], [1, -5.6, 8]], 0.6, 0.5, { hard: true }),
      // Last year's corn, tied on in a bunch.
      ...[[5.6, -6.4, 0.3], [7.1, -5.6, 0], [6.4, -7.6, 0.8]].map(([x, y, k]) => path('corn', [[6, 0.4, 5.4], [x, y * 0.5, 7 + k], [x + 0.2, y, 7.2 + k]], 1.35, 0.8, { hard: true })),
    ],
    paint(q) {
      if (q.d > 0) return 0;
      if (q.tag === 'belt') return twineC(q, 0.06, q.x * 0.6 + q.y);
      if (q.tag === 'corn') return q.y > -1.6 ? strawC(q, 0.04) : (floor(q.y * 1.2 + 30) + floor(q.x * 1.3 + 30)) % 2 ? wornC(MUSTARD, q, 0.1) : wornC(COAT, q, 0.14);
      return weaveC(q, atan2(q.x, q.z) * 7, q.y, -0.06);
    },
  };
};

/** The coat below his belt: open in front, split up the back, its hem in tongues. */
const skirts = () => {
  const bell = loft('coat', 'y', [[-33, 0, -1.6, 14.6, 9.6, 14], [-24, 0, -1, 12.6, 9, 11.6], [-14, 0, -0.4, 10.8, 8.4, 9.4], [-6, 0, 0, 9.4, 7.6, 8], [0, 0, 0, 8.6, 7, 7], [3, 0, 0.2, 8.2, 6.8, 6.6]]);
  const hung = worked(bell, (x, y, z) => 0.75 * sin(atan2(x, z) * 9 + 0.6) * clamp01(-y / 12));
  const rag = (x, y, z) => {
    const a = atan2(x, z);
    const r = max(1, hypot(x, z));
    const open = (abs(a) - 0.6 - 0.28 * clamp01(-y / 26)) * r;
    const split = (PI - abs(a) - 0.04 - 0.16 * clamp01((-y - 10) / 16)) * r;
    const nick = tri(a, 0.42);
    const hem = -23.5 - 6 * wave(a, 3, 12) + 7.5 * nick ** 3 + (a > 0 ? 2 : 0);
    // Holes burnt in it.
    const holes = min(...[[1.5, -16, 1.5], [-1.9, -20, 1.9], [2.5, -11, 1.2], [-1.2, -9, 1.1]].map(([b, h, w]) => hypot((a - b) * r, (y - h) * 0.7) - w * (0.8 + 0.5 * wave(a * 9, 1, 3))));
    return [min(open, split), y - hem, holes];
  };
  return {
    K, box: [-16.6, 16.6, -31, 3.4, -16.8, 10.6], blend: 0.2, core: OILED[1],
    shapes: [{ tag: 'coat', hard: true, d: (x, y, z) => { const [w, v, h] = rag(x, y, z); return max(abs(hung.d(x, y, z)) - 0.62, y - 2.4, -w * 0.9, -v * 0.8, -h); } }],
    paint(q) {
      if (q.d > 0) return 0;
      const { x, y, z } = q;
      const [, v, h] = rag(x, y, z);
      if (hung.d(x, y, z) < -0.2) return toneAt(LINING, 0.2 + 0.6 * vnoise(x, y * 0.3, z, 2));
      // Sparks still run along the edges of what has burnt.
      if (h < 0.8 && h < v) return vnoise(x * 0.9, y * 0.9, z * 0.9, 6) > 0.56 ? emberC(q, 0.36) : toneAt(LINING, 0.4);
      if (v < 1) return toneAt(OILED, 0.05);
      const a = atan2(x, z);
      const p = patchAt((a - 1.3) * 10, y + 7, 2.6, 2.9, 0.16) || patchAt((a + 2.3) * 10, y + 12.4, 2.7, 2.6, -0.25) || patchAt((a + 1.15) * 10, y + 15, 2, 2.6, 0.1) || patchAt((a - 2.4) * 10, y + 18.5, 2.3, 2.6, 0.2);
      if (p) return p === 2 ? toneAt(TWINE, 0.85) : a > 2 ? wornC(GREEN, q, 0.12) : a > 0 ? wornC(COAT, q, 0.06) : a < -2 ? sackC(q, -0.18) : wornC(MUSTARD, q, -0.02);
      return wornC(OILED, q, 0.12 * sin(a * 9 + 0.6) - 0.18 * clamp01(1 - v / 7));
    },
  };
};

/** Thatch over a shoulder; `s` 1 has the head of a pitchfork broken off in it, -1 a nest. */
const pad = (s) => () => {
  const tufts = [];
  for (const [n, rise, len, r, down] of [[13, 1.4, 9.4, 1.15, 0.9], [10, 3, 6.8, 1.1, 0.35]]) {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 2 * PI + rise;
      // Longest out over the arm, short against his neck.
      const out = 0.62 + 0.5 * clamp01(0.5 + 0.5 * sin(a) * s);
      const l = len * out;
      tufts.push(path('thatch', [[sin(a) * 1.6, rise + 1.6, cos(a) * 1.8], [sin(a) * (2 + l * 0.42), rise + 1.3 - l * down * 0.2, cos(a) * (2 + l * 0.38)], [sin(a) * (2.2 + l * 0.6), rise - l * down * 0.62, cos(a) * (2.2 + l * 0.55)]], r, 0.62, { hard: true }));
    }
  }
  const [nx, ny, nz] = GRIM_AT.nest;
  const extra = s > 0
    ? [
      path('haft', [[-1.4, 2.4, -2.4], [0.4, 6, -4]], 0.9, 0.8, { hard: true }), path('iron', [[-3, 7.4, -4.6], [0.6, 6.4, -4.2], [4, 7.2, -4]], 0.7, 0.7, { hard: true }),
      ...[[-3, 7.4, -4.6, -1.4], [0.6, 6.5, -4.2, 0.2], [4, 7.2, -4, 1.6]].map(([x, y, z, k]) => path('iron', [[x, y, z], [x + k * 0.5, y + 4.4, z - 1.4], [x + k * 0.6, y + 9, z - 0.8]], 0.66, 0.42, { hard: true })),
      // A sickle, on its back.
      path('iron', [[6.4, 0.6, 3], [9, 2.2, 4.6], [10.2, 5.2, 4.8], [8.8, 8, 4]], 0.95, 0.4, { hard: true, flat: 0.7 }),
    ]
    : [
      { tag: 'nest', hard: true, d: (x, y, z) => { const r = hypot(x - nx, z - nz); return max(hypot(max(0, abs(r - 3.6) - 0.5), (y - ny) * 0.9) - 1.25 + 0.5 * (vnoise(x * 1.1, y * 1.6, z * 1.1, 9) - 0.5), -9); } },
      ell('nest', [nx, ny - 1.2, nz], [4, 1.3, 4], { hard: true }),
      ...wisps('twig', [nx, ny, nz], 11, (i) => { const a = i * 2.2; return [[cos(a), 0.36 * ((i % 3) - 0.6), sin(a)], 3.4 + (i % 2), 0.46, [sin(a) * 3.2, 0, -cos(a) * 3.2]]; }),
      path('iron', [[-6.6, 0.4, 2.4], [-9.8, 1.6, 3.6], [-11.6, 4.4, 3.8], [-10.8, 7.6, 3.2]], 0.95, 0.4, { hard: true, flat: 0.7 }),
    ];
  return {
    K, box: [-13, 13, -6.4, 17, -9.6, 9.6], blend: 0.4, core: STRAW[0], skin: 1.2,
    shapes: [ell('thatch', [0, 1.8, 0], [4.6, 3, 4.8]), ...tufts, { tag: 'cord', hard: true, d: (x, y, z) => hypot(hypot(x, z) - 4.5, (y - 2.4) * 0.8) - 0.75 }, ...extra],
    paint(q) {
      if (q.d > 0) return 0;
      switch (q.tag) {
        case 'cord': return twineC(q, 0.02, atan2(q.x, q.z) * 4 + q.y);
        case 'haft': return woodC(q, 0);
        case 'iron': return (q.shape.along?.(q.x, q.y, q.z) ?? 0) > 0.72 ? toneAt(EDGE, 0.5) : rustC(q, 0.06);
        case 'nest': case 'twig': return withyC(q, -0.06, 'x');
        default: { const t = q.shape.along ? q.shape.along(q.x, q.y, q.z) : 0; return strawC(q, 0.02 + 0.12 * t - (t > 0.93 ? 0.3 : 0), 'y'); }
      }
    },
  };
};

/* ------------------------------------------------------------ his head ------------------------------------------------------------ */

const SKULL = [0, 6.2, 1.8];
/** Five ribs a side, deepest round its middle, and it grew lying on its left cheek. */
const gourd = (more = 0) => {
  const base = ell('rind', SKULL, [6.9 + more, 6.9 + more, 6.3 + more]);
  const cheek = ell('rind', [1.6, 4.4, 2.6], [5.4 + more, 4.6 + more, 5.2 + more]);
  return {
    tag: 'rind',
    d(x, y, z) {
      const a = atan2(x, z - SKULL[2]);
      const rib = abs(cos(a * 5 + 0.3)) ** 0.6;
      const round = clamp01(1 - abs(y - SKULL[1]) / 7.4);
      const d1 = base.d(x, y, z);
      const d2 = cheek.d(x, y, z);
      const h = max(0, 2 - abs(d1 - d2)) / 2;
      return min(d1, d2) - h * h * 0.5 + (0.85 - 0.95 * rib) * (0.3 + 0.7 * round);
    },
  };
};
/** The line of his mouth, and its teeth: `up` for those that hang. */
const lip = (x) => 2.6 + 0.085 * x * x + 0.05 * x;
const fangs = (x, up) => 1.75 * tri(x + (up ? 0.2 : 1.35), 2.5) ** 1.15;
/** Is this point in the gap of his mouth, the jaw shut? Over 0 above the edge of what hangs, for the head. */
const biteUp = (x) => lip(x) + 1.75 - fangs(x, true);
const biteLow = (x) => lip(x) - 1.95 + fangs(x, false);
const side = (ax, ay, bx, by, x, y) => { const [ux, uy] = [bx - ax, by - ay]; return ((x - ax) * uy - (y - ay) * ux) / hypot(ux, uy); };
/** An eye: a flame's shape cut slanting, its low corner by his nose. Below 0 inside it. */
const eye = (x, y) => {
  const s = x > 0 ? 1 : -1;
  const u = x * s;
  const v = y - (s > 0 ? 0 : 0.35);
  return max(side(1.1, 6.3, 5.9, 10.6, u, v) * -1, side(5.9, 10.6, 5.4, 6.2, u, v) * -1, side(5.4, 6.2, 1.1, 6.3, u, v) * -1 - 0.5 * sin(u * 2.2));
};
const nose = (x, y) => max(abs(x + 0.1) * 1.5 + (y - 6.1), 4.3 - y);
const MOUTH = 5.6;

const head = () => {
  const G = gourd();
  const inner = gourd(-1.9);
  const gap = (x, y) => max(y - biteUp(x), lip(x) - 9 - y, abs(x) - MOUTH);
  return {
    K: FINE, box: [-9.4, 9.4, -4, 14, -6.6, 11], blend: 0.8, core: GOURD[0], skin: 1.4,
    shapes: [
      { ...G, d: (x, y, z) => max(G.d(x, y, z), z > 0 ? -min(eye(x, y), nose(x, y), gap(x, y)) : -9) },
      { ...inner, tag: 'fire', hard: true, d: (x, y, z) => max(inner.d(x, y, z), 0.2 - z, 1.4 - y) },
      path('neck', [[0, -3, -2.6], [0, 0.6, -0.2]], 2.4, 2.8, { hard: true }),
      { tag: 'tie', hard: true, d: (x, y, z) => hypot(hypot(x, z + 1) - 2.9, (y + 0.9) * 0.7) - 0.75 },
      // A runner of the vine it grew on, and a leaf.
      path('vine', [[5.6, 11.6, 1.6], [7.2, 9.4, 3], [6.8, 6.4, 3.6], [8, 4.4, 3.2], [7.4, 2.6, 4.2]], 0.55, 0.42, { hard: true }),
      { tag: 'leaf', hard: true, d: (x, y, z) => { const [u, v, w] = [(z - 1.6) * 0.92, y - 7.6 - (z - 1.6) * 0.2, x - 7.6]; const a = atan2(v, u); return max(hypot(u, v) - 2.3 - 0.8 * cos(a * 5), abs(w - 0.18 * hypot(u, v)) - 0.44); } },
      ...wisps('wisp', [0, -1, -1], 9, (i) => { const a = i * 0.698; return [[sin(a), -0.5, cos(a)], 3.4 + (i % 2) * 0.6, 0.5, [sin(a) * 2, 0, cos(a) * 2]]; }),
    ],
    paint(q) {
      if (q.d > 0) return 0;
      const { x, y, z } = q;
      switch (q.tag) {
        case 'fire': return [0xd84606, 0xf87410, 0xffa62c, 0xffd460][min(3, floor(clamp01(0.5 + 0.06 * (5 - abs(y - 5)) + 0.5 * (vnoise(x * 0.6, y * 0.5, z * 0.6, 8) - 0.4)) * 4))] | GLOW;
        case 'neck': case 'tie': return twineC(q, 0, y + x * 0.2);
        case 'wisp': return strawC(q, 0.04);
        case 'vine': return toneAt(STALK, 0.45 + 0.3 * q.ny);
        case 'leaf': return toneAt(STALK, 0.4 + 0.4 * vnoise(y, z, 1, 2));
        default: return rindC(q, z > 0.4 ? min(abs(eye(x, y)), abs(nose(x, y)), abs(x) < MOUTH + 0.4 ? abs(y - biteUp(x)) : 9) : 9);
      }
    },
  };
};
/** The rind of it: dark in its grooves, bruised and blotched, burnt black round what was cut in it. */
const rindC = (q, cutAt) => {
  if (gourd().d(q.x, q.y, q.z) < -0.7) return toneAt([0x7a2604, 0xb04408, 0xd8640e], 0.5 + 0.3 * q.ny) | GLOW;
  const a = atan2(q.x, q.z - SKULL[2]);
  const rib = abs(cos(a * 5 + 0.3)) ** 0.6;
  const spot = vnoise(q.x * 0.36, q.y * 0.36, q.z * 0.36, 27);
  if (cutAt < 0.5) return toneAt(LINING, 0.7);
  return toneAt(GOURD, clamp01(0.3 + 0.36 * rib + 0.2 * q.ny - 0.26 * clamp01((1.7 - cutAt) / 1.2) - (spot > 0.68 ? 0.22 : 0) + 0.12 * (vnoise(q.x * 1.4, q.y * 0.5, q.z * 1.4, 5) - 0.5)));
};
const jaw = () => {
  const G = gourd();
  return {
    K: FINE, box: [-7.6, 7.6, -2.6, 7.6, -1, 10.4], pivot: GRIM_AT.jaw, blend: 0.2, core: GOURD[0], skin: 1.2,
    shapes: [{ ...G, hard: true, d: (x, y, z) => max(G.d(x, y, z) - 0.05, -G.d(x, y, z) - 1.7, y - biteLow(x), abs(x) - MOUTH + 0.05, 0.4 - z) }],
    paint: (q) => (q.d > 0 ? 0 : rindC(q, abs(q.y - biteLow(q.x)))),
  };
};

/** His hat: what is under `HAT` is the crown, bent over behind. */
const hat = () => {
  const crown = loft('felt', 'y', [[-2, 0, 0, 6.6, 6.4, 6.4], [1.8, 0, 0, 6.3, 6, 6.2], [5.4, -0.3, -0.6, 5.2, 4.8, 5.2], [8.6, -1.2, -2.2, 3.8, 3.4, 3.8], [11.4, -2.6, -4.6, 2.5, 2.2, 2.6], [13.4, -4, -7, 1.3, 1.2, 1.6]]);
  const brim = (x, z) => {
    const a = atan2(x, z);
    const r = hypot(x, z);
    const out = max(0, r - 6);
    return [-0.2 - 0.024 * out ** 2 * (1 + 0.9 * cos(a * 2 + 0.3)) + 0.7 * sin(a * 3 + 1) * clamp01(out / 5) + 0.058 * out ** 2 * clamp01(cos(a)) ** 2, 13.6 - 1.4 * clamp01(cos(a)) + 1.5 * wave(a, 2, 14) - r, a, r];
  };
  const bites = [[2.6, 13.2, 2.4], [-1.9, 14, 2.6], [0.62, 14.6, 1.9], [-0.7, 10.2, 0.9], [-2.7, 11, 1.1]];
  return {
    K, box: [-15.8, 15.8, -6.6, 17, -15.8, 15.8], blend: 1, core: FELT[1], skin: 1.3,
    shapes: [
      crown,
      { tag: 'brim', hard: true, d: (x, y, z) => { const [h, edge] = brim(x, z); return max(abs(y - h) - 0.64, -edge, ...bites.map(([b, r, w]) => w - hypot(x - sin(b) * r, z - cos(b) * r))); } },
      { tag: 'band', hard: true, d: (x, y, z) => max(abs(crown.d(x, y, z) - 0.3) - 0.62, abs(y - 1.9 - 0.12 * x) - 1.4) },
      path('quill', [[5.8, 2, -1.2], [8.6, 7, -2.6], [9.6, 13, -5.4]], 1, 0.6, { hard: true }), path('quill', [[5.8, 1.6, -2.2], [9.4, 5, -4.4], [11.6, 8.8, -7.4]], 0.9, 0.56, { hard: true }),
      ...wisps('wisp', [-5, 2, 3], 6, (i) => [[-0.9, 0.95 - i * 0.3, 0.6 - i * 0.24], 4.2 + (i % 2) * 1.4, 0.52]),
      // A sickle has gone through it and been left there.
      path('blade', [[-6.4, 5.4, -1.6], [-3, 5.8, 2.8], [2.2, 6.2, 5], [6.4, 6, 4.8], [8.6, 5, 2.6]], 0.6, 0.42, { hard: true }),
    ],
    paint(q) {
      if (q.d > 0) return 0;
      switch (q.tag) {
        case 'band': return wornC(COAT, q, 0.12);
        case 'quill': return toneAt(CROW, 0.35 + 0.4 * max(0, q.ny) + 0.25 * vnoise(q.x * 1.4, q.y * 0.4, q.z * 1.4, 3));
        case 'wisp': return strawC(q, 0.08);
        case 'blade': return q.ny > 0.3 ? toneAt(EDGE, 0.55) : rustC(q, 0.05);
        case 'brim': {
          const [, edge, a, r] = brim(q.x, q.z);
          if (edge < 0.9) return toneAt(FELT, 0.75);
          const p = q.ny > 0 ? patchAt((a - 2) * r, r - 10.6, 1.9, 1.7, 0.2) : 0;
          return p ? (p === 2 ? toneAt(TWINE, 0.8) : wornC(COAT, q, -0.05)) : wornC(FELT, q, q.ny < -0.3 ? -0.26 : 0.02);
        }
        default: { const p = patchAt(q.x - 1.4, q.y - 5.4, 1.5, 1.5, -0.2) * (q.z > 0 ? 1 : 0); return p ? (p === 2 ? toneAt(TWINE, 0.8) : wornC(GREEN, q, 0.1)) : wornC(FELT, q, 0); }
      }
    },
  };
};

/* ------------------------------------------------------------ his limbs ------------------------------------------------------------ */

/** A bundle of brushwood: stems side by side round a core, each a little out of true. `at` lists [y, radius] down it. */
const faggot = (tag, at, n, seed, r = 0.95) => {
  const rad = (y) => { for (let i = 1; i < at.length; i++) if (y >= at[i][0]) { const [a, b] = [at[i - 1], at[i]]; return b[1] + ((a[1] - b[1]) * (y - b[0])) / (a[0] - b[0]); } return at.at(-1)[1]; };
  const [top, low] = [at[0][0], at.at(-1)[0]];
  return Array.from({ length: n }, (_, i) => {
    const a = (i / n) * 2 * PI + 0.4 * (vnoise(i * 1.7, seed, 1, 3) - 0.5);
    const twist = 0.5 * (vnoise(i * 2.3, seed, 2, 5) - 0.5);
    const pts = [0, 0.25, 0.5, 0.75, 1].map((t) => { const y = top + (low - top) * t; const R = rad(y) - r * 0.6 + 0.5 * (vnoise(i * 3.1, t * 3, seed, 7) - 0.5); const b = a + twist * t; return [sin(b) * R, y, cos(b) * R]; });
    return path(tag, pts, r, r * 0.88, { hard: true });
  });
};
const binding = (y, r, tag = 'twine') => ({ tag, hard: true, d: (a, b, c) => hypot(hypot(a, c) - r, max(0, abs(b - y - 0.25 * sin(atan2(a, c) * 2 + y)) - 0.7)) - 0.7 });

const arm = (s) => () => {
  const sleeve = worked(loft('coat', 'y', [[-17, 0, 0.2, 3.7, 3.6, 3.7], [-13.6, 0, 0.1, 3.9, 3.8, 3.9], [-7, 0, 0, 4.1, 4.1, 4.1], [-1, 0, 0, 4.7, 4.8, 4.7], [2.4, s * -0.3, 0, 3.6, 3.8, 3.6]]), (x, y, z) => 0.42 * sin(y * 1.25 + x * 0.5 + z * 0.4) * (0.4 + 0.6 * clamp01(1 - abs(y + 13) / 6)));
  return {
    K, box: [-5.8, 5.8, -18, 4, -5.8, 5.8], blend: 1, core: OILED[1], skin: 1.3, shapes: [sleeve],
    paint(q) {
      if (q.d > 0) return 0;
      // Out at one elbow.
      const p = patchAt(q.x * (q.z < 0 ? 1 : 9), q.y + 13.4, 1.9, 2.3, 0.2 * s);
      if (p) return p === 2 ? toneAt(TWINE, 0.85) : s > 0 ? wornC(COAT, q, 0.04) : wornC(MUSTARD, q, -0.04);
      const b = q.z > 0 ? patchAt(q.x + s, q.y + 5.4, 1.5, 1.8, -0.16) : 0;
      if (b) return b === 2 ? toneAt(TWINE, 0.8) : s > 0 ? sackC(q, -0.16) : wornC(GREEN, q, 0.12);
      return wornC(OILED, q, 0);
    },
  };
};
/** Forearm: brushwood out of a torn cuff, with a sickle bound along it, its point past the elbow. */
const fore = (s) => () => {
  const cuff = worked(loft('coat', 'y', [[-12, 0, 0, 5.6, 5.4, 5.6], [-7, 0, 0, 4.6, 4.6, 4.6], [-2, 0, 0, 3.9, 3.9, 3.9], [2.4, 0, 0, 3.4, 3.4, 3.4]]), (x, y, z) => 0.4 * sin(atan2(x, z) * 6) * clamp01((-y - 3) / 6));
  const hem = (x, z) => { const a = atan2(x, z); return -7.6 - 2.6 * wave(a + s, 3, 17) + 3 * tri(a, 0.7) ** 3; };
  return {
    K, box: [-9.2, 9.2, -17.6, 4.6, -6.8, 6.8], blend: 0.4, core: WITHY[0], skin: 1.2,
    shapes: [
      ell('stem', [0, -8, 0], [2, 9, 2]), ...faggot('stem', [[1, 2.4], [-8, 2.8], [-13.6, 2.2], [-17, 2.9]], 9, s + 3, 1),
      binding(-13.8, 2.5), binding(-10.8, 2.9),
      { tag: 'coat', hard: true, d: (x, y, z) => max(cuff.d(x, y, z), y < -1 ? -cuff.d(x, y, z) - 1.25 : -9, hem(x, z) - y) },
      path('iron', [[s * 3.4, -13, 1.2], [s * 5.4, -8, 0.6], [s * 7.6, -3, -0.4], [s * 8, 1, -1.6], [s * 6.8, 4, -2.6]], 1.05, 0.42, { hard: true, flat: 0.62 }),
      ...(s < 0 ? [path('iron', [[-1, -12, 3], [-1.4, -8, 4.8], [-1.4, -4, 5.8]], 0.72, 0.44, { hard: true }), path('iron', [[1, -12, 3], [1.4, -8.6, 4.8], [1.6, -5, 5.9]], 0.72, 0.44, { hard: true })] : []),
    ],
    paint(q) {
      if (q.d > 0) return 0;
      if (q.tag === 'stem') return withyC(q, q.shape.along ? 0.24 * (vnoise(q.shape.along(1, 0, 1) * 9 + q.x, 1, q.z, 4) - 0.4) : 0);
      if (q.tag === 'twine') return twineC(q, 0.05);
      if (q.tag === 'iron') return q.nx * s > 0.4 || q.shape.along(q.x, q.y, q.z) > 0.85 ? toneAt(EDGE, 0.45 + 0.3 * vnoise(q.y, 1, 1, 2)) : rustC(q, 0.06);
      if (cuff.d(q.x, q.y, q.z) < -0.75) return toneAt(LINING, 0.4);
      return q.y < hem(q.x, q.z) + 0.8 ? toneAt(OILED, 0.08) : wornC(OILED, q, 0);
    },
  };
};
/** His right hand: four fingers of brushwood and a thumb, round the snath. */
const fistR = () => ({
  K, box: [-4.6, 4.6, -4.6, 5, -4.6, 4.8], blend: 0.4, core: WITHY[0], skin: 1.2,
  shapes: [
    ell('palm', [0, 0.6, -1.8], [2.4, 3.2, 1.7]),
    ...[-2.6, -0.9, 0.8, 2.5].map((y, i) => hoop('stem', [0, y, 0.1], 2.35, 0.86, 'y', { sq: 1 + 0.06 * (i % 2) })),
    path('stem', [[2.2, 3, -2], [3, 1.6, 0.6], [1.6, 0.4, 2.9]], 0.95, 0.7, { hard: true }), binding(3.9, 2.2),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'twine' ? twineC(q, 0.05) : withyC(q, q.tag === 'palm' ? -0.12 : 0.08 + 0.14 * sin(q.y * 3.7), q.tag === 'palm' ? 'y' : 'x')),
});
/** His left, open: a palm like a root ball, and the fingers on a joint of their own. */
const palmL = () => ({
  K, box: [-4.4, 4.4, -4, 5, -4, 4.6], blend: 0.8, core: WITHY[0], skin: 1.2,
  shapes: [ell('palm', [0, 0.4, 0], [2.7, 3.2, 1.8]), binding(3.9, 2.3), path('stem', [[2, 1.4, 0.6], [3.4, -0.8, 1.8], [3, -3.2, 3]], 1, 0.5, { hard: true })],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'twine' ? twineC(q, 0.05) : withyC(q, q.tag === 'palm' ? -0.06 : 0.08)),
});
const fingers = () => ({
  K, box: [-4, 4, -10, 1.4, -2, 4.4], blend: 0.3, core: WITHY[0], skin: 1.2,
  shapes: [-2.4, -0.8, 0.8, 2.4].map((x, i) => path('stem', [[x * 0.9, 0.4, 0], [x * 1.1, -3 - (i % 3) * 0.3, 0.7], [x * 1.2, -6.2 - (i === 1 ? 0.8 : 0), 0.9], [x * 1.1, -8.6 - (i === 1 ? 0.8 : 0) + (i === 3 ? 1 : 0), 2.6]], 0.95, 0.44, { hard: true })),
  paint: (q) => (q.d > 0 ? 0 : withyC(q, 0.06 - 0.16 * q.shape.along(q.x, q.y, q.z) + 0.14 * sin(floor(q.x + 9) * 2.4))),
});

const thigh = (s) => () => ({
  K, box: [-6, 6, -20.4, 4, -5.8, 5.8], blend: 1, core: SACK[0], skin: 1.3,
  shapes: [worked(loft('hose', 'y', [[-19.4, 0, 0.2, 3.3, 3.4, 3.1], [-16, 0, 0.2, 3.8, 4, 3.5], [-8, s * 0.1, 0.1, 4.3, 4.4, 4.2], [-1, 0, 0, 4.6, 4.8, 4.8], [2.6, 0, 0, 3.8, 4.2, 4.2]]), (x, y, z) => 0.38 * sin(y * 1.1 + z * 0.6) * clamp01(1 - abs(y + 15) / 7))],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.z > 0.8) {
      const p = patchAt(q.x - s * 0.3, q.y + 16, 2.2, 2.4, 0.14 * s);
      if (p) return s > 0 ? (p === 2 ? toneAt(TWINE, 0.85) : wornC(GREEN, q, 0.12)) : p === 2 ? toneAt(SACK, 0.6) : strawC(q, 0);
    }
    return sackC(q, -0.3);
  },
});
const shin = (s) => () => {
  const hose = loft('hose', 'y', [[-13, 0, 0, 4.3, 4.2, 4.3], [-7, 0, 0, 3.8, 3.8, 3.9], [-1, 0, 0.1, 3.5, 3.6, 3.5], [2.4, 0, 0.1, 3, 3.1, 2.9]]);
  const hem = (x, z) => { const a = atan2(x, z); return (s > 0 ? -7 : -10) - 2.2 * wave(a + s * 2, 3, 23) + 2.8 * tri(a, 0.72) ** 3; };
  return {
    K, box: [-6, 6, -18.6, 3.4, -6, 6], blend: 0.4, core: WITHY[0], skin: 1.2,
    shapes: [
      ell('stem', [0, -9, 0], [2.2, 9.6, 2.2]), ...faggot('stem', [[0, 2.4], [-9, 3], [-15, 2.4], [-18.2, 3.2]], 10, s + 9, 1.02),
      ...[-15.2, -12.4].map((h) => binding(h, h < -14 ? 2.6 : 2.9)),
      { tag: 'hose', hard: true, d: (x, y, z) => max(hose.d(x, y, z), y < -2 ? -hose.d(x, y, z) - 1.25 : -9, hem(x, z) - y) },
      ...wisps('wisp', [0, -9.4, 0], 9, (i) => { const a = i * 0.698; return [[sin(a), -1.5, cos(a)], 4.6 + (i % 2), 0.52, [sin(a) * 2.4, 0, cos(a) * 2.4]]; }),
    ],
    paint(q) {
      if (q.d > 0) return 0;
      if (q.tag === 'stem') return withyC(q, 0.02);
      if (q.tag === 'wisp') return strawC(q, 0);
      if (q.tag === 'twine') return twineC(q, 0.05);
      if (hose.d(q.x, q.y, q.z) < -0.75) return toneAt(LINING, 0.4);
      return q.y < hem(q.x, q.z) + 0.8 ? toneAt(SACK, 0.06) : sackC(q, -0.32);
    },
  };
};
/** His feet are where the bundles were cut off, splayed and trodden flat, with roots for toes. */
const foot = () => ({
  K, box: [-7.6, 7.6, -3.8, 3.4, -6.6, 10], blend: 0.6, core: WITHY[0], skin: 1.2,
  shapes: [
    ell('stem', [0, -1, 0.6], [3.6, 2.7, 4]), binding(1.6, 2.9),
    ...[-0.95, -0.55, -0.18, 0.18, 0.55, 0.95].map((a, i) => { const len = 8.8 - abs(a) * 2.2 + (i % 2) * 0.6; return path('stem', [[sin(a) * 1.8, 0, cos(a) * 1.4], [sin(a) * len * 0.62, -1.1 + (i % 2) * 0.3, cos(a) * len * 0.6], [sin(a) * len * 0.86, -2.8, cos(a) * len]], 1.45, 0.8, { hard: true }); }),
    ...[-0.6, 0.1, 0.8].map((a) => path('stem', [[-sin(a) * 1.6, -0.4, -cos(a) * 1.4], [-sin(a) * 4.4, -2.7, -cos(a) * 4.8]], 1.35, 0.85, { hard: true })),
    ...wisps('wisp', [0, 1.4, 0], 10, (i) => { const a = i * 0.628; return [[sin(a), 0.3, cos(a)], 3, 0.5, [sin(a) * 2.4, 0, cos(a) * 2.4]]; }),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'wisp' ? strawC(q, 0.04) : q.tag === 'twine' ? twineC(q, 0.05) : withyC(q, q.y < -2.6 ? -0.2 : 0.04, 'z')),
});

/* ------------------------------------------------------------ what he carries ------------------------------------------------------------ */

const { foot: FOOT, head: HEAD, tip: TIP } = GRIM_AT.scythe;
/** The middle of the blade from its heel to its point. It hooks over toward z; its edge is the inside of the curve. */
const BLADE = [[0, HEAD - 1.6, -1.6], [0, HEAD + 1, 5], [0, HEAD + 0.6, 12], [0, HEAD - 2.4, 19], [0, HEAD - 7, 25.6], [0, HEAD - 12.4, 30.6], TIP];
const blade = path('blade', BLADE, 3.5, 0.7, { pow: 1.4 });
/** Where on the blade a point is: [along it, out from its middle toward the back of it, half its width there]. */
const onBlade = (y, z) => {
  const t = blade.along(0, y, z);
  const v = min(BLADE.length - 1.001, t * (BLADE.length - 1));
  const i = floor(v);
  // Its back is the side away from what it closes round.
  const far = hypot(y - 12, z - 10);
  const d = blade.d(0, y, z);
  const w = 3.5 + (0.7 - 3.5) * t ** 1.4;
  const [a, b] = [BLADE[i], BLADE[i + 1]];
  const mid = hypot(a[1] + (b[1] - a[1]) * (v - i) - 12, a[2] + (b[2] - a[2]) * (v - i) - 10);
  return [t, far > mid ? d + w : -(d + w), w];
};
/** Pieces gone out of the edge. */
const NICKS = [[0.24, 1], [0.47, 1.4], [0.72, 0.9]];
const inBlade = (x, y, z) => {
  const [t, v, w] = onBlade(y, z);
  const nick = min(...NICKS.map(([at, r]) => hypot((t - at) * 44, v + w) - r));
  return max(abs(v) - w, abs(x) - 0.66 - 0.5 * clamp01((v - w + 1.7) / 1.2), -nick, -0.01 - t * 44, blade.d(0, y, z));
};
const scythe = () => ({
  K, box: [-3.4, 3.4, FOOT - 1, HEAD + 6, -7, TIP[2] + 1.6], blend: 0.3, core: RUST_CORE, skin: 1.1,
  shapes: [
    path('snath', [[0, FOOT, 0.4], [0, FOOT * 0.6, -0.7], [0, -5, 0], [0, 6, 0], [0, 20, 0.9], [0, 32, 0.2], [0, HEAD, -1.2]], 1.25, 1.35, { hard: true }),
    // Its two handles, a knot or so, what it is shod with.
    path('snath', [[0, 11, 0.2], [0, 11.4, -3], [0, 12.6, -5.4]], 0.95, 1.05, { hard: true }), path('snath', [[0, -17, -0.4], [0, -16.6, -3.4], [0, -15.6, -5.4]], 0.95, 1.05, { hard: true }),
    ell('snath', [0.5, 26, 0.8], [1.7, 1.5, 1.7], { hard: true }), binding(FOOT + 1.2, 1, 'iron'), ell('iron', [0, FOOT + 0.2, 0.4], [1.3, 1.6, 1.3], { hard: true }),
    ...[-7.4, -5.6, 5.4, 7.2, 14.4, 33.4].map((y) => binding(y, 1.15)),
    { tag: 'blade', hard: true, d: inBlade },
    // Wedged and ringed on.
    { tag: 'iron', hard: true, d: (x, y, z) => max(hypot(x, (z + 1) * 0.8) - 2.1, abs(y - HEAD + 1.4) - 2.6) }, path('iron', [[0, HEAD + 1.4, -1.4], [0, HEAD + 3.4, -4.6], [0, HEAD + 2.6, -6.4]], 1.2, 0.5, { hard: true }),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'snath') return woodC(q, 0.02);
    if (q.tag === 'twine') return twineC(q, 0.06);
    if (q.tag === 'iron') return rustC(q, -0.12);
    const [t, v, w] = onBlade(q.y, q.z);
    // Whetted along the inside until it shines; black iron along its back; rust between.
    if (v < -w + 1.5) return toneAt(EDGE, clamp01(0.62 + 0.4 * (vnoise(q.y * 0.5, q.z * 0.5, 1, 4) - 0.4) + (v < -w + 0.8 ? 0.2 : 0)));
    if (v > w - 1.3) return toneAt(IRON, 0.35 + 0.3 * q.ny + 0.2 * vnoise(q.y * 0.6, q.z * 0.6, 3, 5));
    return t > 0.94 ? toneAt(EDGE, 0.5) : rustC(q, 0.1 + 0.3 * (vnoise(q.y * 0.3, q.z * 0.3, 1, 12) - 0.5));
  },
});
const RUST_CORE = 0x2c1308;
const IRON = [0x0c0b0b, 0x171516, 0x242122, 0x343031, 0x474243];
/** The fire that runs along its edge once he burns. */
const heat = () => ({
  K, box: [-1.8, 1.8, 10, HEAD + 4, -1, TIP[2] + 2.4], blend: 0.1, core: 0xffa030, skin: 9,
  shapes: [{ tag: 'fire', hard: true, d: (x, y, z) => { const [t, v, w] = onBlade(y, z); const lick = 0.9 + 1.7 * tri(t * 44 + sin(t * 30) * 2, 3.4) ** 2; return max(abs(v + w + lick * 0.4) - lick * 0.5 - 0.3, abs(x) - 1, 0.04 - t, blade.d(0, y, z) - lick * 0.7); } }],
  paint(q) { if (q.d > 0) return 0; const [, v, w] = onBlade(q.y, q.z); return (v > -w - 0.5 ? 0xffc850 : v > -w - 1 ? 0xff8a1c : 0xe04806) | GLOW; },
});

/** Three links of what the flail hangs by, down from its joint. */
const links = () => {
  const { long } = GRIM_AT.chain;
  return {
    K, box: [-2, 2, -long - 1.6, 1.6, -2, 2], blend: 0.1, core: IRON[1], skin: 1,
    shapes: [0, 1, 2].map((i) => { const y = -(i + 0.5) * (long / 3); return { tag: 'iron', hard: true, d: (x, a, z) => { const [u, w] = i % 2 ? [z, x] : [x, z]; const v = a - y; return hypot(hypot(u, max(0, abs(v) - 0.7)) - 0.9, w) - 0.5; } }; }),
    paint: (q) => (q.d > 0 ? 0 : rustC(q, 0)),
  };
};
/** The swipple: a sheaf bound in two iron hoops, alight. */
const swipple = () => {
  const L = GRIM_AT.swipple;
  return {
    K, box: [-5.4, 5.4, -L - 2.6, 1.4, -5.4, 5.4], blend: 0.5, core: STRAW[1], skin: 1.2,
    shapes: [
      loft('straw', 'y', [[-L - 1, 0, 0, 2.4, 2.4, 2.4], [-L + 2, 0, 0, 3.5, 3.5, 3.5], [-6.6, 0, 0, 3.1, 3.1, 3.1], [-3, 0, 0, 2.1, 2.1, 2.1], [0, 0, 0, 1.1, 1.1, 1.1]]),
      binding(-3.4, 2.4, 'iron'), binding(-L + 3.6, 3.5, 'iron'),
      ...Array.from({ length: 6 }, (_, i) => { const a = i * 1.047; return path('iron', [[sin(a) * 3.2, -L + 3.6, cos(a) * 3.2], [sin(a) * 5.1, -L + 3.2, cos(a) * 5.1]], 0.75, 0.4, { hard: true }); }),
      ...wisps('wisp', [0, -L + 0.4, 0], 9, (i) => { const a = i * 0.698; return [[sin(a), -0.8 - 0.3 * (i % 2), cos(a)], 3 + (i % 2) * 0.6, 0.52, [sin(a) * 1.8, 0, cos(a) * 1.8]]; }),
    ],
    paint(q) {
      if (q.d > 0) return 0;
      if (q.tag === 'iron') return rustC(q, -0.05);
      const deep = clamp01((-q.y - 4.6) / 6) + (vnoise(q.x * 0.9, q.y * 0.45, q.z * 0.9, 15) - 0.5) * 0.9;
      if (deep > 0.55) return emberC(q, 0.34 + 0.4 * deep);
      return deep > 0.3 ? toneAt(LINING, 0.8) : strawC(q, 0);
    },
  };
};
/** The bale on his back: it has been smouldering for a year, and shows it. `loose` ones have caught all over. */
const bale = (loose) => () => ({
  K: loose ? 1.2 : K, box: [-8.4, 8.4, -6.6, loose ? 9 : 7, -6.4, 6.4], blend: 0.4, core: STRAW[1], skin: 1.3,
  shapes: [
    worked(slab('straw', [0, 0, 0], [6.6, 4.9, 4.4], 1.3), (x, y, z) => 0.7 * (vnoise(x * 0.5, y * 0.8, z * 0.5, 3) - 0.4)),
    ...[-3, 3].map((x) => ({ tag: 'twine', hard: true, d: (a, b, c) => max(hypot(max(abs(b) - 4.9, abs(c) - 4.4), a - x) - 0.8, -9) })),
    ...wisps('wisp', [0, 0, 0], 16, (i) => { const a = i * 2.399; const s = i % 2 ? 1 : -1; return [[s * 1.2, sin(a) * 0.8, cos(a) * 0.8], 3 + (i % 3) * 0.6, 0.55, [s * 5, sin(a) * 3.6, cos(a) * 3]]; }),
    ...(loose ? [[-4, 1.6], [0.4, -1], [4.2, 0.6]].map(([x, z]) => path('flame', [[x, 3.4, z], [x + 0.6, 6, z], [x, 8.6, z]], 1.8, 0.3, { hard: true })) : []),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'flame') return [0xffd060, 0xff8a1c, 0xe04806][min(2, floor((q.y - 3.6) / 1.9))] | GLOW;
    if (q.tag === 'twine') return twineC(q, 0.06, q.y + q.z);
    const burnt = vnoise(q.x * 0.34, q.y * 0.4, q.z * 0.34, 31) + (loose ? 0.16 : -0.02) + 0.02 * abs(q.x);
    if (burnt > 0.72) return emberC(q, 0.56);
    if (burnt > 0.62) return toneAt(LINING, 0.8);
    return strawC(q, 0.02, q.tag === 'wisp' ? 'x' : 'x');
  },
});
/** A gourd no bigger than a man, at his belt, for a lantern. */
const lantern = () => {
  const rind = { ...ell('rind', [0, -5.6, 0], [2.7, 2.5, 2.7]), d: (x, y, z) => ell('rind', [0, -5.6, 0], [2.7, 2.5, 2.7]).d(x, y, z) + 0.3 * (1 - abs(cos(atan2(x, z) * 4))) };
  const face = (x, y) => min(hypot((abs(x) - 1.05) * 1.1, y + 4.9) - 0.62, max(abs(y + 6.6 - 0.16 * x * x) - 0.5, abs(x) - 1.7));
  return {
    K: FINE, box: [-3.2, 3.2, -8.6, 0.8, -3.2, 3.2], blend: 0.4, core: GOURD[0], skin: 1,
    shapes: [{ ...rind, d: (x, y, z) => max(rind.d(x, y, z), z > 0 ? -face(x, y) : -9) }, { tag: 'fire', hard: true, d: (x, y, z) => hypot(x / 1.05, y + 5.6, z / 1.05) - 1.5 }, path('stem', [[0, -3.4, 0], [0.2, -1.6, 0], [0, 0.2, 0]], 0.62, 0.5, { hard: true })],
    paint: (q) => (q.d > 0 ? 0 : q.tag === 'fire' ? 0xffb03a | GLOW : q.tag === 'stem' ? twineC(q, 0) : q.z > 0 && face(q.x, q.y) < 0.4 ? toneAt(LINING, 0.7) : toneAt(GOURD, clamp01(0.4 + 0.3 * q.ny + 0.2 * abs(cos(atan2(q.x, q.z) * 4)) - 0.1))),
  };
};
/** One of his crows. Their eyes do not shine: there are six of them to be drawn. */
const rook = () => { const C = crow(); return { ...C, K: 1.7, paint: (q) => C.paint(q) & ~GLOW }; };
/** What is left of him: threshed straw and burst withies, with the fire still in it. */
const heap = () => ({
  K: 0.9, box: [-26, 26, 0, 13, -24, 24], blend: 1, core: STRAW[1], skin: 1.6,
  shapes: [
    worked(ell('straw', [0, -1, 0], [20, 9, 18]), (x, y, z) => 1.2 * (vnoise(x * 0.32, y * 0.32, z * 0.32, 3) - 0.4)),
    ...Array.from({ length: 20 }, (_, i) => { const a = i * 2.399; const r = 8 + (i % 6) * 2.3; return path(i % 3 ? 'stalk' : 'stem', [[cos(a) * r * 0.6, 6.4, sin(a) * r * 0.5], [cos(a) * r, 4 + (i % 3) - r * 0.14, sin(a) * r * 0.9], [cos(a) * (r + 6), 1, sin(a) * (r + 4.8)]], 0.95, 0.8, { hard: true }); }),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'straw' && vnoise(q.x * 0.34, q.y * 0.34, q.z * 0.34, 77) > 0.74) return emberC(q, 0.36);
    const run = abs(cos(atan2(q.z, q.x))) > 0.7 ? 'x' : 'z';
    return q.tag === 'stem' ? withyC(q, 0, run) : strawC(q, -0.04, run);
  },
});

let form = null;
export function grimthreshForm() {
  const c = (f) => () => carveForm(f());
  return (form ||= joinForms([], GRIM_U, [
    ['hips', c(hips)], ['chest', c(chest)], ['fireA', c(flames([[0, 0, 16.4, 2.7, 0.8], [-3, 0.6, 11.4, 2, -1], [3, -0.6, 12.6, 2.1, 1.2]], 3))], ['fireB', c(flames([[0.6, 1, 13.4, 2.4, -1.2], [-2.6, -1.4, 13.8, 2, 0.8], [3, 1.2, 9.6, 1.9, -0.6]], 8))], ['skirts', c(skirts)],
    ['head', c(head)], ['jaw', c(jaw)], ['hat', c(hat)], ['padL', c(pad(-1))], ['padR', c(pad(1))],
    ['armL', c(arm(-1))], ['armR', c(arm(1))], ['foreL', c(fore(-1))], ['foreR', c(fore(1))], ['handL', c(palmL)], ['fingers', c(fingers)], ['handR', c(fistR)],
    ['thighL', c(thigh(-1))], ['thighR', c(thigh(1))], ['shinL', c(shin(-1))], ['shinR', c(shin(1))], ['footR', c(foot), { twin: 'footL' }],
    ['scythe', c(scythe)], ['heat', c(heat)], ['links', c(links)], ['swipple', c(swipple)], ['bale', c(bale(false))], ['lantern', c(lantern)], ['heap', c(heap)],
    ['crow', c(rook)], ['wingL', c(() => ({ ...wing(), K: 1.7 })), { twin: 'wingR' }],
  ]));
}
let thrown = null;
const ablaze = new MeshBasicMaterial({ vertexColors: true, toneMapped: false });
/** The bale as he throws it, all alight. */
export function buildBale() {
  thrown ||= joinForms([], GRIM_U, [['bale', () => carveForm(bale(true)())]]);
  const root = new Group();
  hangForm(thrown, 1, undefined, ablaze).joint(root, [0, 0, 0], 'bale');
  return root;
}
