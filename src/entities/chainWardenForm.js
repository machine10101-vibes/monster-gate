import { carveForm, clamp01, ell, hoop, horn, joinForms, less, links, loft, pair, path, ramp01, slab, toneAt, vnoise } from './giantForm.js';
import { cut, fist, lit } from './manForm.js';
import { BLACKENED, BLOOD, DIM, FIRE, GATE, HIDE, HOT, KERATIN, LEATHER, PALE, RAW, bolt, gateC, hideC, isBolt, keratinC, toothC } from './pitForm.js';

/**
 * Krazhul, the Chain-Warden, carved in pieces of the stuff of src/entities/pitForm.js. He has the keys of every cage in the Hellmaw on
 * his coat, and carries one of the cells with him, wall and all, with somebody in it. Whoever muzzled him had a sense of humour: the
 * lock is on the front of it, where everyone sees it but him, and the key hangs round his neck.
 */
const { abs, atan2, cos, floor, hypot, max, min, sin, PI } = Math;
/** He is drawn three times over: his unit is a smaller one than the others'. */
export const GAOL_U = 0.034;

/** Each joint from the one it hangs on. */
export const GAOLER_BONES = {
  hip: 25.2, waist: 1.6, neck: [0, 13.4, 4], shoulder: [11.4, 11.6, 0], arm: 10, grip: 11, wrist: 11, leg: [4.5, 0, 0], thigh: 10.9, shin: 11.1, sole: 3.2,
};

const COAT = [0x0b0909, 0x161110, 0x241c19, 0x362a24, 0x4c3b31, 0x695244];
const BRASS = [0x34200a, 0x5e4014, 0x8f6622, 0xc4933a, 0xf0cd78];
const MORTAR = [0x1c1416, 0x33272a, 0x4d3d3f, 0x6b5856];

const coatC = (q, u = 0, more = 0) => (q.d > 0 ? 0 : toneAt(COAT, lit(q, more + 0.1 * sin(u) + (vnoise(q.x * 1.1, q.y * 1.1, q.z * 1.1, 671) > 0.7 ? 0.1 : 0), { base: 0.46, top: 0.28, front: 0.1, fold: 0.36, mottle: 0.16, size: 1.8 })));
/** The iron of a gaol, that nobody has cleaned. */
const ironC = (q, more = 0, rust = 0.8) => gateC(q, more - 0.15, 0.5 + rust * 0.42);
const brassC = (q, more = 0) => (q.d > 0 ? 0 : toneAt(BRASS, lit(q, more, { base: 0.5, top: 0.36, front: 0.14, fold: 0.4, mottle: 0.16, size: 1.2 })));

/* ------------------------------------------------------------ chain ------------------------------------------------------------ */

/** Chain wound about `S` from `y0` up to `y1`, `pitch` a turn and `n` links to each. One lies flat, the next stands on its edge. */
function wound(S, y0, y1, pitch, n, way = 1) {
  const at = (x, y, z) => {
    const u = atan2(x, z) / (2 * PI);
    const t = (y - y0) / pitch - way * u;
    const turn = Math.round(t);
    const link = (u * way + turn) * n;
    return [(t - turn) * pitch, link - floor(link), ((floor(link) % 2) + 2) % 2];
  };
  return {
    tag: 'chain', hard: true, at,
    d(x, y, z) {
      const [w, l, flat] = at(x, y, z);
      const out = S.d(x, y, z) - 0.55;
      const k = hypot(w / (flat ? 1.35 : 0.6), out / (flat ? 0.7 : 1.2), max(0, abs(l - 0.5) * 2 - 0.45) * 1.25) - 1;
      return max(k * 0.55, y0 - 1 - y, y - y1 - 1);
    },
  };
}
const chainC = (q) => { const [w, l, flat] = q.shape.at(q.x, q.y, q.z); return q.d > 0 ? 0 : flat && hypot(w * 1.2, (l - 0.5) * 2.4) < 0.6 ? GATE[0] : ironC(q, 0.3, 0.9); };
/** Laid along a line of points, link by link. */
function laid(pts, r, tag = 'chain0') {
  const out = [];
  let i = 0;
  let [x, y, z] = pts[0];
  for (let k = 1; k < pts.length; k++) {
    const [a, b, c] = pts[k];
    const d = hypot(a - x, b - y, c - z);
    if (d < 1.75 * r) continue;
    out.push(ell(tag, [(a + x) / 2, (b + y) / 2, (c + z) / 2], i++ % 2 ? [r, r * 1.15, r * 0.55] : [r * 0.62, r * 1.15, r], { hard: true }));
    [x, y, z] = [a, b, c];
  }
  return out;
}

/* ------------------------------------------------------------ the body ------------------------------------------------------------ */

const HULL = loft('coat', 'y', [[-2.6, 0, 0, 6.8, 5.2, 4.8], [1.6, 0, 0.3, 7.8, 6.5, 5.4], [5.6, 0, 0.5, 9.2, 7, 6.6], [9.4, 0, 0.2, 10.2, 6.6, 7], [12.4, 0, -0.2, 8.8, 5, 6], [14.6, 0, 0.8, 5.2, 3.8, 4.4]]);
/** How far (x, y, z) is from it, in the space of his chest: what an arm must stay out of. */
export const girth = (x, y, z) => HULL.d(x, y, z);
/** The front of it (or the back) at (x, y), `out` before that. */
const face = (x, y, out, way = 1) => { let [a, b] = [0, 14]; for (let i = 0; i < 18; i++) { const c = (a + b) / 2; if (HULL.d(x, y, way * c) > out) b = c; else a = c; } return [x, y, way * a]; };
const span = (n, f) => Array.from({ length: n + 1 }, (_, i) => f(i / n));
const sash = (s, way) => laid(span(60, (t) => face(s * (8.4 - 15.4 * t), 11.8 - 12.6 * t, 0.5, way)), 1.05);
/** What goes round his own neck. */
const RING = [0, 13, 1.8];
const chest = () => ({
  K: 1.72, box: [-15, 15, -3.4, 19, -11, 10.6], blend: 1.4, shell: 0.3, core: COAT[0],
  shapes: [
    HULL, pair(ell('coat', [10, 11, -0.4], [4.4, 4, 5])), pair(path('coat', [[10.4, 12.6, -0.8], [5.6, 14.6, -1.4], [0, 14.2, -1.4]], 2.7, 3)), path('hide', [[0, 11.4, 0.4], [0, 14.4, 3.2]], 3.6, 3.2),
    ...sash(1, 1), ...sash(-1, 1), ...sash(1, -1), ...sash(-1, -1),
    hoop('collar', RING, 5, 1.25, 'y', { hard: true }), slab('collar', [0, 12.7, 7.2], [1.5, 1.5, 1.1], 0.35), hoop('chain0', [0, 11.2, 8], 1, 0.42, 'z'),
    // Where the chains he drags are made fast between his shoulders.
    ell('collar', [0, 9.4, -7.4], [2.1, 2.1, 1], { hard: true }), hoop('chain0', [0, 8.2, -8.8], 1.7, 0.55, 'z'),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'chain0') return ironC(q, 0.26, 0.84);
    if (tag === 'collar') return z > 7 && hypot(x, y - 12.7) < 0.6 ? GATE[0] : isBolt(atan2(x, z - 1.8) * 5, y - 13, 2.62, 0.5) ? ironC(q, 0.36, 1) : ironC(q, 0.14, 0.72);
    if (tag === 'hide') return hideC(q, 0.2);
    // Buttoned across to his left, with studs.
    if (z > 0 && y < 13) { const e = x + 1.6 + (y - 5) * 0.2; if (abs(e) < 0.34) return COAT[0]; if (isBolt(y + 0.6, e - 1.3, 2.9, 0.52)) return BRASS[3]; }
    if (z < 0 && abs(x) < 0.32) return COAT[0];
    return coatC(q, x * 1.1 + z * 0.5);
  },
});

/** The key that fits nothing down there. It is made of what the lock is made of. */
export const TOKEN_AT = [0, 11, 8.8];
const token = () => ({
  K: 2.3, box: [-2.6, 2.6, -10.6, 0.8, -1.1, 1.1], blend: 0.1, core: GATE[0],
  shapes: [
    hoop('bow', [0, -2, 0], 1.65, 0.55, 'z'), pair(horn('bow', [1.1, -0.8, 0], [0.7, 1, 0], 1.7, 0.5)), slab('bow', [0, -4, 0], [1.05, 0.5, 0.75], 0.2),
    slab('bit', [0, -6.6, 0], [0.55, 3.2, 0.55], 0.2), slab('bit', [1.2, -9.2, 0], [1.2, 0.55, 0.5], 0.15), slab('bit', [1.05, -7.6, 0], [1.05, 0.5, 0.5], 0.15),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'bit' ? (q.y < -8.6 ? HOT : q.y < -6.4 ? FIRE : BLOOD) : brassC(q, 0.14)),
});

/* ------------------------------------------------------------ the head ------------------------------------------------------------ */

const SKULL = ell('hide', [0, 4.2, 0], [4.3, 4.6, 4.8]);
const HORN = [[2.6, 7, 0], [6, 9, -0.6], [8.6, 11.8, 0.2]];
/** Sawn off here, and which way that faces. */
const [SAWN, WAY] = [[8.3, 11.5, 0.1], [0.67, 0.72, 0.18]];
const capped = (x, y, z) => { const [a, b, c] = [x - SAWN[0], y - SAWN[1], z - SAWN[2]]; const t = a * WAY[0] + b * WAY[1] + c * WAY[2]; return max(hypot(a - t * WAY[0], b - t * WAY[1], c - t * WAY[2]) - 2.35, abs(t) - 1.4); };
/** In iron from here down. */
const MUZ = loft('muzzle', 'z', [[-1.6, 0, 0.2, 4.7, 2.8, 4], [2.4, 0, 0, 5, 3, 4.6], [6, 0, -0.5, 4.5, 2.9, 4.2], [9, 0, -0.9, 3.7, 2.6, 3.4]]);
const head = () => ({
  K: 2, box: [-11.6, 11.6, -4.6, 15.2, -7, 8], blend: 0.9, shell: 0.3, core: HIDE[0],
  shapes: [
    SKULL, path('hide', [[0, -3.4, -2.6], [0, 1.6, -0.6]], 3.3, 3.5), ell('hide', [0, 1.8, 2.6], [3.5, 2.2, 2.8]), ell('hide', [0, 3.2, 4.4], [1.2, 1.5, 1.3]),
    path('hide', [[-4, 5.5, 2], [-2.2, 5.9, 4.4], [0, 4.9, 5], [2.2, 5.9, 4.4], [4, 5.5, 2]], 0.85, 0.9), pair(horn('hide', [3.9, 3.6, -0.8], [1, 0.36, -0.5], 4.4, 1.1, [0, 0.6, -0.4])),
    ...[-1.9, -0.95, 0, 0.95, 1.9].map((x) => path('tooth', [[x, 0.7, 4.7 - 0.24 * x * x], [x, -0.9, 4.9 - 0.24 * x * x]], 0.5, 0.26, { hard: true })),
    // Sawn short, and capped so that they stay so.
    pair(path('horn', HORN, 2.4, 1.95, { hard: true })), pair({ tag: 'iron', hard: true, d: capped }), pair(hoop('iron', [9.5, 13.4, 0.5], 0.95, 0.4, 'z')),
    // The straps of it, over his crown and round behind.
    { tag: 'strap', hard: true, d: (x, y, z) => max(SKULL.d(x, y, z) - 0.62 - bolt(z * 1.0 + y * 0.6, x, 2.3, 0.5) * 0.7, abs(x) - 0.95, 1 - y) }, { tag: 'strap', hard: true, d: (x, y, z) => max(SKULL.d(x, y, z) - 0.55, abs(y - 3 - z * 0.06) - 0.85, z - 1) },
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'horn') return keratinC(q, 9, 0.12, 0.6);
    if (tag === 'iron') return ironC(q, 0.26, 0.86);
    if (tag === 'strap') return abs(x) < 0.5 && ((z + y * 0.6 + 20) / 2.3) % 1 > 0.32 && ((z + y * 0.6 + 20) / 2.3) % 1 < 0.68 ? GATE[6] : ironC(q, 0.12, 0.7);
    if (tag === 'tooth') return toothC(q);
    const ax = abs(x);
    if (z > 1.6) {
      const e = hypot((ax - 2) * 0.72, y - 4.5 - (ax - 2) * 0.34);
      if (e < 0.82) return e < 0.42 ? PALE : HOT;
      if (e < 1.35) return BLACKENED[0];
      if (y < 0.4) return RAW[0];
    }
    // The skin under the straps has not seen the light since the seal was cut.
    return hideC(q, 0.5 * ramp01(4.4, 8, y) + 0.5 * ramp01(1, -4, z), 0.05, { raw: 0.5 * ramp01(2.6, 1, y), scars: 1.4 });
  },
});
/** What he has not been able to open for nine hundred years. */
export const JAW = [0, 0.4, 0.6];
const maw = () => ({
  K: 2.1, box: [-4.6, 4.6, -4, 1.8, -1.4, 5.8], blend: 0.7, core: RAW[0],
  shapes: [
    path('hide', [[-3.3, 0.4, 0], [-2.7, -1.6, 2.6], [0, -2.2, 3.9], [2.7, -1.6, 2.6], [3.3, 0.4, 0]], 1.05, 1.1), ell('hide', [0, -1.9, 2.2], [2.4, 1.1, 2.4]),
    ...[-2, -1, 0, 1, 2].map((x) => path('tooth', [[x, -1.5, 4.2 - 0.3 * x * x], [x, 0.4, 4.4 - 0.3 * x * x]], 0.48, 0.24, { hard: true })),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'tooth' ? toothC(q) : q.ny > 0.6 && q.z < 3.6 ? FIRE : hideC(q, 0, 0, { raw: 0.7 })),
});

/** The slots he breathes through: three to a side, and one each side of the lock. */
const slot = (x, y, z) => min(...[1.3, 3, 6.4].map((c) => max(abs(z - c) - 0.5, abs(y + 0.8) - 2, 2.4 - abs(x))));
const PLATE = 10;
const KEYHOLE = (x, y) => min(hypot(x, y - 0.15) - 1.45, max(abs(x) - 0.7 - max(0, -0.8 - y) * 0.26, abs(y + 1.7) - 1.55));
const HOLLOW = loft('', 'z', [[-3, 0, 0.6, 4.6, 3.4, 4], [2.4, 0, 0.4, 4.4, 3, 4], [6.6, 0, -0.2, 3.6, 2.4, 3.4]]);
const muzzle = () => ({
  K: 2.05, box: [-6.8, 6.8, -6.4, 5, -3, 12], blend: 0.2, core: GATE[0],
  shapes: [
    less(cut({ ...MUZ, hard: true }, (x, y, z) => max(y - 2.6 - 0.08 * z, z - PLATE)), HOLLOW),
    // Bands, bolted on over the plates of it.
    ...[-0.6, 4.7, 8.2].map((c, i) => ({ tag: 'band', hard: true, c, i, d: (x, y, z) => max(MUZ.d(x, y, min(z, 9)) - 0.55 - bolt(atan2(x, -y - 0.5) * 4.6, z - c, 2.4, 0.46), -(MUZ.d(x, y, min(z, 9)) + 0.4), abs(z - c) - 0.8, y - 3 - 0.08 * z) })),
    { tag: 'band', hard: true, c: 0, i: 3, d: (x, y, z) => max(abs(MUZ.d(x, y, min(z, 9)) - 0.2) - 0.6, abs(y - 2.3 - 0.08 * z) - 0.75, z - PLATE) },
    pair(hoop('band', [5.6, 1, -1], 1.05, 0.42, 'x')),
    // And the lock.
    less({ tag: 'lock', hard: true, d: (x, y, z) => max(hypot(x, y + 0.9) - 3.5, abs(z - PLATE) - 0.9) }, { d: (x, y, z) => max(KEYHOLE(x, y), PLATE + 0.1 - z) }), hoop('rim', [0, -0.9, PLATE + 0.8], 3.2, 0.5, 'z'),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'lock') return KEYHOLE(x, y) < 0.1 && z > PLATE - 0.6 ? HOT : GATE[1];
    if (tag === 'rim') return brassC(q, 0.06);
    if (tag === 'band') return q.shape.i < 3 && isBolt(atan2(x, -y - 0.5) * 4.6, z - q.shape.c, 2.4, 0.46) ? ironC(q, 0.4, 1) : ironC(q, 0.16, 0.74);
    if (slot(x, y, z) < 0 && MUZ.d(x, y, z) > -0.9) return abs(y + 1) > 1.7 ? BLOOD : FIRE;
    if (HOLLOW.d(x, y, z) < 0.6 && MUZ.d(x, y, z) < -0.5) return GATE[0];
    return ironC(q, 0.04, 0.68);
  },
});

/* ------------------------------------------------------------ below ------------------------------------------------------------ */

const PELVIS = loft('coat', 'y', [[-5, 0, 0, 6, 4.6, 5], [-2, 0, 0, 7.4, 5.8, 5.8], [1.6, 0, 0.1, 7.2, 5.8, 5.4], [2.6, 0, 0.2, 6.2, 5, 4.6]]);
const belt = (x, y, z) => max(PELVIS.d(x, y, z) - 1.2, abs(y + 0.2) - 1.35);
const hips = () => ({
  K: 1.72, box: [-10.4, 10.4, -6.6, 3.2, -8.6, 9.6], blend: 1, shell: 0.3, core: COAT[0],
  shapes: [PELVIS, { tag: 'belt', hard: true, d: belt }, hoop('buckle', [0, -0.3, 7.2], 2.1, 0.62, 'z'), slab('buckle', [0, -0.3, 7.4], [0.5, 2.2, 0.5], 0.2), hoop('chain0', [8.2, -1.8, 3], 1, 0.42, 'x')],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'belt' ? (isBolt(atan2(q.x, q.z) * 8, q.y + 0.2, 2.51, 0.5) ? ironC(q, 0.4, 1) : toneAt(LEATHER, lit(q, 0.06))) : q.tag === 'buckle' || q.tag === 'chain0' ? ironC(q, 0.32, 1) : coatC(q)),
});

/** A key, hung from (0, 0) and `L` long: how far (u, v) is from it. `kind` 2 is a shackle. */
const ward = (u, v, L, kind) => (kind === 2
  ? min(max(abs(hypot(u, v + 2.4) - 1.25) - 0.36, -v - 3), max(abs(u) - 1.7, abs(v + 3.2) - 0.42))
  : min(abs(hypot(u, v + 1.2) - 0.95) - 0.34, max(abs(u) - 0.34, v + 2, -L - v), max(abs(u - 0.8) - 0.8, abs(v + L - 0.4) - 0.36), max(abs(u - 0.7) - 0.7, abs(v + L - 1.6) - 0.34)));
const NAILS = 15;
/** Round the coat at (angle `a`, height `y`): which nail is nearest, and how far from what hangs on it. */
function hungOn(a, y) {
  let best = [9, 0];
  const n0 = floor((a / (2 * PI) + 0.5) * NAILS);
  for (const row of [0, 1]) for (const n of [n0 - 1, n0, n0 + 1]) {
    const id = ((n % NAILS) + NAILS) % NAILS;
    const r = vnoise(id * 3.3 + row * 7.7, 1.7, 0, 672);
    if (r < 0.2) continue;
    const at = ((n + 0.5 + (row ? 0.5 : 0) - 1) / NAILS - 0.5) * 2 * PI + 2 * PI / NAILS;
    const L = 4.4 + 2.6 * vnoise(id * 5.1, row * 3.3, 1, 673);
    const d = ward((a - at) * 9.6, y + (row ? 9.2 : 3.4) + 1.6 * vnoise(id * 2.2, row, 2, 674), L, r > 0.74 ? 2 : r > 0.5 ? 1 : 0);
    if (d < best[0]) best = [d, r > 0.74 ? 2 : r > 0.5 ? 1 : 0];
  }
  return best;
}
const BELL = loft('coat', 'y', [[-18.4, 0, -0.6, 11.4, 9.2, 10.6], [-9, 0, -0.3, 9.4, 7.8, 8.4], [-2, 0, 0, 8, 6.5, 6.5], [0.6, 0, 0, 7.4, 5.9, 5.9]]);
const hem = (x, z) => { const a = atan2(x, z); return -16.4 + 1.6 * vnoise(a * 3.1 + 9, 1, 0, 675) + 0.9 * max(0, sin(a * 9 + 1)) ** 2; };
/** Open before him, wider toward the hem. */
const parting = (x, y, z) => (z > 0 ? 1.1 + 0.16 * max(0, -y - 3) - abs(x) : -9);
const skirts = () => ({
  K: 1.66, box: [-13, 13, -17.4, 0.4, -12.6, 11.2], blend: 0.1, core: COAT[0],
  shapes: [
    { tag: 'coat', hard: true, d: (x, y, z) => max(abs(BELL.d(x, y, z) - 0.42 * sin(atan2(x, z) * 13)) - 0.6, y + 0.4, hem(x, z) - y, parting(x, y, z)) },
    { tag: 'ward', hard: true, d: (x, y, z) => { const out = BELL.d(x, y, z) - 0.9; return out > 1.4 || out < -1.2 ? max(abs(out) - 0.6, 0.4) : max(abs(out) - 0.72, hungOn(atan2(x, z), y)[0], parting(x, y, z) + 1); } },
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    const a = atan2(x, z);
    if (tag === 'ward') return hungOn(a, y)[1] === 0 ? brassC(q, 0.1) : ironC(q, 0.34, hungOn(a, y)[1] === 1 ? 0.6 : 0.94);
    if (BELL.d(x, y, z) < -0.3) return toneAt(HIDE, lit(q, -0.24));
    return y - hem(x, z) < 0.8 || parting(x, y, z) > -0.8 ? COAT[1] : coatC(q, a * 13, -0.02 - 0.1 * clamp01(-y / 18));
  },
});
/** The great ring at his belt. */
export const KEYS_AT = [8.4, -2.6, 3];
const keys = () => {
  const key = (tag, tilt, x0, L) => {
    const at = (y, z) => { const v = y + 4.2; return [z * cos(tilt) + v * sin(tilt), v * cos(tilt) - z * sin(tilt)]; };
    return { tag, hard: true, d: (x, y, z) => { const [u, v] = at(y, z); return max(abs(x - x0) - 0.45, ward(u, v, L, 0)); } };
  };
  return {
    K: 2.1, box: [-2.6, 2.6, -13.6, 0.8, -5.6, 5.6], blend: 0.05, core: GATE[0],
    shapes: [hoop('ring', [0, -2.4, 0], 2.4, 0.44, 'x'), key('brass', 0.42, 0.9, 7.6), key('iron', 0.1, 0, 8.6), key('brass', -0.2, -0.9, 6.8), key('iron', -0.56, 0.4, 7.2)],
    paint: (q) => (q.tag === 'brass' ? brassC(q, 0.12) : ironC(q, 0.34, q.tag === 'ring' ? 1 : 0.7)),
  };
};

const thigh = (s) => ({
  K: 1.66, box: [-5.6, 5.6, -12, 4, -5.6, 5.8], blend: 1, core: COAT[0],
  shapes: [loft('coat', 'y', [[-11, 0, 0, 3.2, 3.4, 3.4], [-6, s * 0.1, 0.3, 3.9, 4.2, 4], [-1, 0, 0, 4.4, 4.5, 4.6], [2.6, 0, 0, 3.4, 3.6, 3.6]])],
  paint: (q) => coatC(q, q.y * 1.3 + q.x * 0.5, -0.08),
});
const GREAVE = loft('iron', 'y', [[-9.6, 0, 0, 3.2, 3.4, 3.4], [-4, 0, -0.1, 4, 4.1, 4.4], [0, 0, 0.2, 3.9, 4.4, 4], [2.6, 0, 0.6, 3, 4, 3.2]]);
const shin = () => ({
  K: 1.75, box: [-5.8, 5.8, -11.6, 4.4, -6, 7], blend: 0.8, shell: 0.2, core: COAT[0],
  shapes: [
    loft('coat', 'y', [[-9.8, 0, 0, 2.6, 2.8, 2.8], [-4, 0, -0.2, 3.3, 3.2, 3.8], [0, 0, 0, 3.3, 3.4, 3.4], [2.2, 0, 0, 2.8, 3, 3]]),
    { tag: 'iron', hard: true, d: (x, y, z) => max(abs(GREAVE.d(x, y, z) - 0.2 * (abs(x) < 0.7 ? 1.6 : 0) - bolt(y + 1, abs(x) - 2.7, 3, 0.5)) - 0.5, 0.2 - z, abs(y + 3.2) - 6.2 + 0.1 * x * x) },
    ...[-1.4, -6.4].map((y) => ({ tag: 'belt', hard: true, d: (x, Y, z) => max(abs(GREAVE.d(x, Y, z)) - 0.42, abs(Y - y) - 0.72, z - 0.4) })),
    // The irons they put on him, and three links of what was on them.
    hoop('ankle', [0, -8.8, 0], 3.5, 0.95, 'y', { hard: true }), hoop('ankle', [3.9, -8.8, -1.4], 1, 0.42, 'x'),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'coat' ? coatC(q, q.y * 1.4) : q.tag === 'belt' ? toneAt(LEATHER, lit(q, 0.1)) : q.tag === 'ankle' ? ironC(q, 0.3, 0.8) : isBolt(q.y + 1, abs(q.x) - 2.7, 3, 0.5) ? ironC(q, 0.4, 1) : ironC(q, 0.1, 0.7)),
});
const foot = () => ({
  K: 1.75, box: [-4.6, 4.6, -3.6, 3.4, -5.6, 8.4], blend: 0.7, core: COAT[0],
  shapes: [
    ell('coat', [0, 0.6, -0.2], [3.3, 2.8, 3.5]), slab('coat', [0, -1.4, 1.6], [3.4, 1.7, 5.2], 1.4, { hard: false }),
    { tag: 'iron', hard: true, d: (x, y, z) => max(ell('', [0, -1.6, 3.6], [3.9, 2.5, 4.2]).d(x, y, z), 3.2 - z) }, slab('sole', [0, -2.75, 1.2], [3.7, 0.5, 6], 0.3), slab('sole', [0, -2.4, -3.2], [3.3, 0.8, 1.7], 0.3),
    { tag: 'iron', hard: true, d: (x, y, z) => max(slab('', [0, -1.2, 1.4], [3.75, 2, 1], 0.6).d(x, y, z), -2.6 - y) },
  ].map((o) => cut(o, (x, y) => -3.21 - y)),
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'iron' ? (isBolt(q.x, q.z - 4, 1.9, 0.42) && q.y > -1.4 ? ironC(q, 0.4, 1) : ironC(q, 0.14, 0.72)) : q.tag === 'sole' ? GATE[q.y < -2.8 ? 1 : 2] : coatC(q, q.z * 1.2, 0.02)),
});

/* ------------------------------------------------------------ arms ------------------------------------------------------------ */

const ARM = loft('hide', 'y', [[-10.8, 0, 0, 2.9, 3, 3], [-6, 0, 0.3, 3.7, 4.1, 3.7], [-1, 0, 0, 4.3, 4.4, 4.4], [2.4, 0, 0, 3.8, 3.8, 3.8]]);
/** What is left of a sleeve, and on his right a manacle that was made for something larger. */
const CUFF = ell('iron', [0.6, -0.4, 0], [5.6, 5.4, 5.9]);
const SLEEVE = ell('', [0, 0.2, 0], [4.9, 4.8, 5]);
const cuffed = (s) => (x, y, z) => { const rib = abs(abs(y - 0.2) - 3) < 0.9 ? 0.5 : 0; return max(abs(CUFF.d(s * x, y, z) - rib) - 0.55 - bolt(atan2(s * x, z) * 5.4, abs(y - 0.2) - 3, 2.4, 0.5), abs(y - 0.4) - 4.1, -s * x - 1.6 - y * 0.2); };
const arm = (s) => ({
  K: 1.72, box: [-8, 8, -12, 6.6, -7.2, 7.2], blend: 1, shell: 0.2, core: HIDE[0],
  shapes: [
    ARM, ...(s > 0 ? [{ tag: 'iron', hard: true, d: cuffed(s) }, hoop('iron', [6.8, -0.2, 0], 1.7, 0.55, 'z')]
      : [{ tag: 'coat', hard: true, d: (x, y, z) => max(abs(SLEEVE.d(x, y, z) - 0.24 * sin(atan2(x, z) * 9)) - 0.5, 0.4 - 2.6 * vnoise(atan2(x, z) * 2.4, 0, 0, 676) - 1.6 * (sin(atan2(x, z) * 5) > 0.5 ? 1 : 0) - y) }]),
    wound(ARM, s > 0 ? -8.2 : -7.6, s > 0 ? -5.8 : -4, 4.2, 9, s),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'chain') return chainC(q);
    if (q.tag === 'iron') return isBolt(atan2(q.x, q.z) * 5.4, abs(q.y - 0.2) - 3, 2.4, 0.5) ? ironC(q, 0.42, 1) : ironC(q, abs(abs(q.y - 0.2) - 3) < 1 ? 0.24 : 0.04, 0.68);
    if (q.tag === 'coat') return coatC(q, atan2(q.x, q.z) * 9, -0.08);
    return hideC(q, 0.12 + 0.3 * ramp01(1, -4, q.z), 0.06, { scars: 1.6 });
  },
});
const FORE = loft('hide', 'y', [[-11.4, 0, 0, 2.2, 2.3, 2.3], [-8, 0, 0, 2.9, 3, 3], [-3.6, 0, 0, 4, 4.2, 4], [-0.4, 0, 0, 3.6, 3.7, 3.7], [1.8, 0, 0, 2.8, 2.9, 2.9]]);
const fore = (s) => ({
  K: 1.75, box: [-6, 6, -12.6, 4, -6, 6], blend: 0.9, shell: 0.2, core: HIDE[0],
  shapes: [FORE, ell('hide', [0, 0.2, -0.4], [3.7, 3.4, 3.8]), wound(FORE, -6.6, -2.2, 4.4, 9, -s), hoop('iron', [0, -9.6, 0], 2.8, 1, 'y', { hard: true }), hoop('iron', [s * 3.6, -9.6, 0], 0.95, 0.4, 'z')],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'chain' ? chainC(q) : q.tag === 'iron' ? ironC(q, 0.28, 0.8) : hideC(q, 0.1 + 0.7 * ramp01(-6, -11, q.y), 0.05)),
});
const HAND = 1.72;
const hand = (s) => ({ K: 1.95, box: [-4.4, 4.4, -6.8, 4, -4.4, 4.6], blend: 0.4, core: BLACKENED[0], shapes: fist(s, HAND), paint: (q) => (q.d > 0 ? 0 : q.tag === 'finger' && q.shape.along(q.x, q.y, q.z) > 0.86 ? KERATIN[1] : hideC(q, 0.86, q.crease > 0.5 ? -0.2 : 0.08)) });

/* ------------------------------------------------------------ the cell ------------------------------------------------------------ */

/** Half as wide as this, its foot and where its round top begins, and from the back of it to the front. He has it by a bar behind it, at (0, 0, 0). */
export const CELL = { wide: 6.8, low: -13.4, spring: 8, back: 1.6, front: 7.2 };
const { wide: CW, low: LOW, spring: SPRING, back: BACK, front: FRONT } = CELL;
/** Inside the arch of it, below zero. */
const arch = (x, y, w, low, top = SPRING) => (y > top ? hypot(x, y - top) - w : max(abs(x) - w, low - y));
const cell = () => ({
  K: 1.72, box: [-11.4, 9.4, LOW - 1.4, SPRING + CW + 1.6, -1.4, FRONT + 1.4], blend: 0.1, core: GATE[0],
  shapes: [
    // Hollow, and open before.
    { tag: 'plate', hard: true, d: (x, y, z) => max(arch(x, y, CW, LOW), abs(z - (BACK + FRONT) / 2) - (FRONT - BACK) / 2, -max(arch(x, y, CW - 1.5, LOW + 1.4), BACK + 1.1 - z)) },
    { tag: 'frame', hard: true, d: (x, y, z) => max(abs(arch(x, y, CW, LOW) + 0.5) - 1.15 - bolt(y > SPRING ? atan2(x, y - SPRING) * CW : y, z - FRONT, 2.8, 0.55), abs(z - FRONT + 0.2) - 1) },
    ...[-9.4, -1.8, 6.2].map((y0) => ({ tag: 'frame', hard: true, y0, d: (x, y, z) => max(arch(x, y, CW + 0.55, LOW - 1), abs(y - y0) - 1, abs(z - 3.4) - 2.4, -max(arch(x, y, CW - 1, LOW), BACK + 0.4 - z)) })),
    // Straps for his arm, the bar in his fist, and what came out of the wall along with it.
    path('bar', [[0, -4.4, BACK], [0, -3, 0], [0, 3, 0], [0, 4.4, BACK]], 0.8, 0.8, { hard: true }),
    ...[[-8.2, 9.6, 3.4, 2, 1.7, 2.3], [-8.8, 5.8, 4.4, 2.3, 1.6, 2.2], [-8, 2.4, 3.8, 1.5, 1.5, 2], [-8.4, -7.4, 4, 2, 1.7, 2.4], [-8, -11, 3.6, 1.6, 1.6, 2]].map(([x, y, z, a, b, c], i) => slab('stone', [x, y, z], [a, b, c], 0.5, { rot: [0.1 * (i % 3) - 0.1, 0.14 * (i % 2), 0.12 * ((i % 3) - 1)] })),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'stone') return vnoise(x * 1.7, y * 1.7, z * 1.7, 677) > 0.72 ? MORTAR[3] : toneAt(MORTAR, lit(q, -0.02, { mottle: 0.3 }));
    if (tag === 'frame') return z > FRONT - 1 && isBolt(y > SPRING ? atan2(x, y - SPRING) * CW : y, z - FRONT, 2.8, 0.55) ? ironC(q, 0.42, 1) : ironC(q, 0.16, 0.7);
    if (tag === 'bar') return toneAt(LEATHER, lit(q, 0.1));
    // Black inside; the marks on the back wall are days.
    if (arch(x, y, CW - 1.3, LOW + 1.2) < 0 && z > BACK + 0.4) return z < BACK + 1.6 && abs(y + 3) < 6 && ((x + 9) * 1.1) % 1 < 0.4 && ((y + 20) / 3.2) % 1 < 0.6 ? GATE[3] : z < BACK + 1.6 && y < LOW + 3 ? DIM : GATE[0];
    return ironC(q, abs(((y + 40) / 7.6) % 1 - 0.5) < 0.04 ? -0.2 : 0.02, 0.62);
  },
});
/** The door of it, that hangs here, on its hinges. */
export const GATE_AT = [-(CW - 1.7), 0, FRONT - 0.1];
const GX = GATE_AT[0];
const WIN = { x: 0, y: 6.2, w: 3.7, h: 3.4 };
const pane = (X, y) => max(abs(X) - WIN.w, abs(y - WIN.y) - WIN.h);
const BARS = [-2.3, 0, 2.3];
const gate = () => ({
  K: 1.95, box: [-1.4, 12.2, LOW + 0.6, SPRING + CW, -1.4, 2.4], blend: 0.1, core: GATE[0],
  shapes: [
    { tag: 'plate', hard: true, d: (x, y, z) => { const X = x + GX; return max(arch(X, y, CW - 1.7, LOW + 1.6), abs(z) - 0.75, -pane(X, y)); } },
    { tag: 'strap', hard: true, d: (x, y, z) => { const X = x + GX; const k = pane(X, y); return max(k - 1.1 - 0, -k, abs(z - 0.5) - 0.75); } },
    ...BARS.map((X) => path('bar', [[X - GX, WIN.y - WIN.h, 0.2], [X - GX, WIN.y + WIN.h, 0.2]], 0.42, 0.42, { hard: true })),
    ...[-9.4, -1, 1.2].slice(0, 2).map((y0) => ({ tag: 'strap', hard: true, y0, d: (x, y, z) => max(abs(y - y0) - 1.05 * clamp01((10.6 - x) / 3 + 0.4), abs(z - 0.6) - 0.8 - bolt(x, y - y0, 2.2, 0.5), 0.2 - x, x - 9.4) })),
    ...[-9.4, -1].map((y) => path('hinge', [[0, y - 1.5, 0.6], [0, y + 1.5, 0.6]], 1.05, 1.05, { hard: true })),
    // Its own lock, that his key does not fit either.
    slab('lock', [9.1, -4.6, 1], [1.5, 2.1, 1], 0.3),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'lock') return z > 1.4 && min(hypot(x - 9.1, y + 4.2) - 0.5, max(abs(x - 9.1) - 0.25, abs(y + 5) - 0.8)) < 0 ? GATE[0] : brassC(q, -0.04);
    if (tag === 'strap') return q.shape.y0 != null && isBolt(x, y - q.shape.y0, 2.2, 0.5) ? ironC(q, 0.42, 1) : ironC(q, 0.2, 0.74);
    if (tag === 'bar') return GATE[q.nx > 0.5 ? 2 : 1];
    if (tag === 'hinge') return ironC(q, 0.26, 0.8);
    // Scratched, from the outside as well.
    return abs(((x * 0.8 + y * 0.5 + 40) / 2.7) % 1 - 0.5) < 0.05 && vnoise(x * 0.5, y * 0.5, 1, 678) > 0.56 ? GATE[5] : ironC(q, abs(((x + 0.6) / 2.2) % 1 - 0.5) < 0.05 ? -0.2 : 0.02, 0.6);
  },
});
/** Who is in it: pale, and mostly eyes. */
export const INMATE_AT = [0, WIN.y, 4.6];
const PALLID = [0x2a2022, 0x7d6b6a, 0xb39f9a, 0xd8c8bf, 0xf0e4da];
const inmate = () => ({
  K: 2.3, box: [-3.4, 3.4, -7, 3.6, -2.6, 4], blend: 0.7, core: PALLID[0],
  shapes: [
    ell('skin', [0, 0.6, -0.2], [2.5, 2.7, 2.2]), ell('skin', [0, -1.5, 0.3], [1.5, 1.3, 1.5]), path('skin', [[0, -2, -0.6], [0, -5, -1.2]], 1, 1.5),
    // Eight fingers, over the bars.
    ...[-1, 1].flatMap((s) => [-0.9, -0.3, 0.3, 0.9].map((k) => path('finger', [[s * 1.48 + k * 0.05, -1.9 + k * 1.05, 1.6], [s * 1.9, -1.9 + k * 1.05, 3.1], [s * 2.6, -1.9 + k * 1.05, 3.1], [s * 2.9, -2 + k * 1.05, 2]], 0.36, 0.3, { hard: true }))),
    ...[-1, 1].map((s) => path('skin', [[s * 2.1, -2.2, 1.4], [s * 2.2, -5.4, 0]], 0.8, 0.6)),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'skin' && z > 0.3 && y > -1) { const e = hypot(abs(x) - 0.95, y - 0.7); if (e < 0.8) return e < 0.4 ? PALE : HOT; if (e < 1.2) return PALLID[0]; }
    if (tag === 'skin' && z > 0.6 && hypot(x, y + 1.7) < 0.62) return PALLID[0];
    return toneAt(PALLID, lit(q, tag === 'finger' ? 0.24 : 0.16, { mottle: 0.12 }));
  },
});

/* ------------------------------------------------------------ the glaive ------------------------------------------------------------ */

const [HEEL, TIP] = [16, 35.6];
const up = (y) => (y - HEEL) / (TIP - HEEL);
const edgeAt = (y) => { const t = clamp01(up(y)); return 1.2 + 5.8 * sin(PI * (0.1 + 0.78 * t)) - 0.9 * max(0, 1 - abs(y - 21.4) / 0.9) - 0.7 * max(0, 1 - abs(y - 28.6) / 0.8); };
const backAt = (y) => { const t = clamp01(up(y)); return -1.9 + 5.4 * t ** 4.4; };
/** The hook on the back of it, for pulling. */
const HOOKED = [[0, 19.4, -1.4], [0, 23.4, -4.4], [0, 22.8, -8.6], [0, 18.6, -10.4], [0, 14.6, -8.8]];
/** Where the shackles ride along the back of the blade. */
export const RINGS_AT = [26, 28.6, 31].map((y) => [0, y, backAt(y) + 0.8]);
export const GLAIVE = { tip: TIP - 0.4, edge: [HEEL + 2, TIP - 1, 6.4], butt: -21, hook: [0, 15, -9], blade: 26 };
const glaive = () => ({
  K: 1.95, box: [-2.4, 2.4, -21.8, 36.6, -12.4, 8.6], blend: 0.1, core: GATE[0], skin: 0.9,
  shapes: [
    { tag: 'blade', hard: true, d: (x, y, z) => { const [e, b] = [edgeAt(y) - z, z - backAt(y)]; return max(abs(x) - 0.24 - 0.7 * clamp01(e / 2.6), -e, -b, HEEL - y, y - TIP) * 0.8; } },
    path('hook', HOOKED, 1.35, 0.3, { hard: true, pow: 1.2 }),
    slab('socket', [0, 15.6, 0], [1.5, 2.8, 1.9], 0.4), slab('socket', [0, 12.4, 0], [1.25, 1, 1.25], 0.3), hoop('socket', [0, 17.6, 0], 1.7, 0.5, 'y'),
    path('haft', [[0, -18.4, 0], [0, 13, 0]], 0.98, 0.98, { hard: true }), path('wrap', [[0, -4, 0], [0, 4.6, 0]], 1.22, 1.22, { hard: true }), slab('socket', [0, -17.8, 0], [1.3, 1, 1.3], 0.3), path('spike', [[0, -18.4, 0], [0, -21.4, 0]], 1.05, 0.2, { hard: true }),
    ...[7.4, 9.6].map((y) => hoop('socket', [0, y, 0], 0.95, 0.5, 'y')),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'blade') {
      const e = edgeAt(y) - z;
      if (e < 0.75) return GATE[6];
      if (e < 2) return toneAt(GATE, 0.7 + (vnoise(y * 2, z * 0.4, 0, 679) - 0.5) * 0.3);
      // It has been in the fire, and it has not gone out: names, one under the other.
      const w = z - (backAt(y) + 1.9);
      if (abs(w) < 0.85 && y > HEEL + 3 && y < TIP - 5 && abs(x) > 0.3) return ((y * 1.05) % 1 < 0.62 && vnoise(floor(y * 1.05), floor(w * 2.4), 0, 680) > 0.36) ? FIRE : BLOOD;
      return ironC(q, 0.06, 0.74);
    }
    if (tag === 'hook') { const t = q.shape.along(x, y, z); return t > 0.9 ? HOT : t > 0.76 ? FIRE : t > 0.64 ? BLOOD : ironC(q, 0.24, 0.8); }
    if (tag === 'wrap') return toneAt(LEATHER, lit(q, 0.1) - (((y + z * 0.3 + 40) / 1.2) % 1 < 0.26 ? 0.24 : 0));
    if (tag === 'haft') return toneAt(COAT, 0.44 + q.nz * 0.14 + (vnoise(x * 2, y * 0.2, z * 2, 681) - 0.5) * 0.6);
    return ironC(q, 0.26, 0.78);
  },
});
const ring = () => ({ K: 2.2, box: [-0.9, 0.9, -3.8, 0.9, -2.2, 2.2], blend: 0.05, core: GATE[0], shapes: [hoop('ring', [0, -1.4, 0], 1.4, 0.42, 'x')], paint: (q) => ironC(q, 0.36, 0.9) });

/** The chains he drags: so many lengths of this, and an open shackle on the end of each, longer by `over` than one of them. */
export const DRAG = { at: [[-1.6, 7.4, -9], [1.6, 7.4, -9]], n: 9, length: 4.9, over: 2.8 };
const link = () => ({ K: 1.95, box: [-1.4, 1.4, -DRAG.length - 1, 1, -1.4, 1.4], blend: 0.1, core: GATE[0], shapes: links('iron', [0, 0, 0], [0, -DRAG.length, 0], 0, 0.95), paint: (q) => ironC(q, 0.24, 0.78) });
const shackle = () => ({
  K: 1.95, box: [-3.6, 3.6, -7.6, 1.2, -1.4, 1.4], blend: 0.1, core: GATE[0],
  shapes: [...links('iron', [0, 0, 0], [0, -1.9, 0], 0, 0.95), pair(path('iron', [[0, -2.2, 0], [2.3, -3, 0], [2.7, -5.2, 0], [1.9, -6.9, 0]], 0.8, 0.7, { hard: true }))],
  paint: (q) => ironC(q, 0.32, 0.82),
});

/** Where the pieces that are his own hang. */
export const GAOLER_AT = { jaw: JAW, token: TOKEN_AT, keys: KEYS_AT, gate: GATE_AT, inmate: INMATE_AT };
const ONCE = { chest, token, head, maw, muzzle, hips, skirts, keys, cell, gate, inmate, glaive, ring, link, shackle };
const SIDES = { arm, fore, hand, thigh, shin, foot };
let form = null;
export function chainWardenForm() {
  return (form ||= joinForms([], GAOL_U, [
    ...Object.entries(ONCE).map(([k, make]) => [k, () => carveForm(make())]),
    ...Object.entries(SIDES).flatMap(([k, make]) => [1, -1].map((s) => [`${k}${s > 0 ? 'R' : 'L'}`, () => carveForm(make(s))])),
  ]));
}
