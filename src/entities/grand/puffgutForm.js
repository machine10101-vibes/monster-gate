import { both, carveForm, clamp01, ell, hoop, joinForms, path, slab, toneAt, vnoise } from '../giantForm.js';
import { lit, worked } from '../manForm.js';
import { GLOW } from '../piratePaint.js';
import { BARK, FLESH, GILLS, MOSS, RED, SPOT, WOOD, moss, nub, sprout, wood } from './sporePaint.js';

/**
 * Puffgut, the Bellows Toad, carved in pieces. +z is the way he faces, +y up; one unit is 0.05 m at his own size, and the game draws him larger
 * (src/data/lowCasBosses.js). All of him is carved where he sits, and every piece hangs from the joint named for it in TOAD.
 *
 * A toad as big as a hay wagon, with more warts than road. He has sat so long in the one place that there is a garden on his back: moss, and ferns, and a row of
 * puffballs; and somebody has been up there and put a peg in at each end of it. He was the smith's bellows, and has the throat for it.
 */
const { abs, atan2, cos, floor, hypot, max, min, PI, sin } = Math;
const H = { hard: true };
export const TOAD_U = 0.05;
export const TOAD = {
  body: [0, 11, -4], head: [0, 20, 10.5], jaw: [0, 17.4, 10], sac: [0, 15.4, 15], tongue: [0, 17.2, 17], eye: [8.6, 27.4, 17.6],
  arm: [12.6, 14.6, 9], fore: [17.6, 9, 6.4], hand: [14.6, 2.6, 13.6], thigh: [10.6, 9.6, -12], shin: [19, 12.6, -1.6], foot: [17, 2.6, -13.4],
  /** What grows on him, by where it stands: the puffballs in their row, with how big each is; and the ferns. */
  puffs: [[0.8, 29.6, 1.6, 4.1], [-0.8, 28.6, -6.6, 4.9], [1, 25.4, -14.4, 4.3], [-0.6, 20.2, -20.6, 3.3]], ferns: [[-9.6, 25.4, -3], [9.4, 25, -8], [-7, 21.4, -16]],
  /** How long a piece of his tongue is. */
  link: 14,
};
const V = TOAD;

const TOADS = [0x14130a, 0x2a2812, 0x46421c, 0x625c2a, 0x807a3c, 0xa39c56];
const BELLY = [0x4e442a, 0x7c6e46, 0xa89a68, 0xcabd8c, 0xe2d8ac];
const MOUTH = [0x2c0c12, 0x561a22, 0x86323a, 0xb25056, 0xd07a7a];
const GOLD = [0x8a5a10, 0xd8981c, 0xffcc3a, 0xffe88a].map((c) => c | GLOW);

/* ------------------------------ hide ------------------------------ */

const lumps = (x, y, z) => clamp01((vnoise(x * 0.42, y * 0.42, z * 0.42, 951) - 0.62) * 6) * 1.1 + clamp01((vnoise(x * 0.95, y * 0.95, z * 0.95, 953) - 0.68) * 6) * 0.45;
const warty = (s, k = 1) => worked(s, (x, y, z) => k * lumps(x, y, z));
/** Blotched on top, pale and speckled below; each wart has a light top and a dark ring round it. */
const hideC = (q, more = 0) => {
  const { x, y, z } = q;
  const w = lumps(x, y, z);
  const under = clamp01((9.5 - y + 3 * vnoise(x * 0.3, y * 0.3, z * 0.3, 955)) / 4) * clamp01(0.6 - q.ny);
  if (under > 0.45) return toneAt(BELLY, lit(q, more - 0.14 * (vnoise(x * 0.8, y * 0.8, z * 0.8, 957) > 0.66), { base: 0.5, mottle: 0.1 }));
  if (w > 0.85) return toneAt(TOADS, lit(q, 0.3 + more));
  const blotch = vnoise(x * 0.17, y * 0.17, z * 0.17, 959) + 0.24 * vnoise(x * 0.5, y * 0.5, z * 0.5, 961) > 0.7;
  return toneAt(TOADS, lit(q, more + (w > 0.05 && w < 0.5 ? -0.16 : 0) + (blotch ? -0.24 : 0.02), { base: 0.48, top: 0.24, front: 0.08, fold: 0.34, mottle: 0.1 }));
};

/* ------------------------------ the whole middle of him, and what grows on it ------------------------------ */

const HULL = [ell('hide', [0, 14.4, -5], [17.4, 12.4, 17.4]), ell('hide', [0, 18.6, 4.6], [15, 10.6, 10.6]), ell('hide', [0, 11.4, -16], [14, 9.4, 9.6]), ell('hide', [0, 10.6, 5], [14.6, 8.6, 11])];
const hullD = (x, y, z) => { let b = 99; for (const s of HULL) { const d = s.d(x, y, z); const h = clamp01(0.5 + (b - d) / 6); b = b + (d - b) * h - 1.5 * h * (1 - h); } return b; };
const over = (x, z) => 21.4 + 2.2 * sin(x * 0.5 + 1) + 2.4 * vnoise(x * 0.4, 1, z * 0.4, 963) - 0.34 * max(0, -z - 6) + 0.05 * x * x * 0.3;
const MOSSY = { tag: 'moss', hard: true, d: (x, y, z) => max(hullD(x, y, z) - 1.1 - 0.8 * vnoise(x * 0.7, y * 0.7, z * 0.7, 965), -hullD(x, y, z) - 1, over(x, z) - y, z - 7 - 2 * sin(x * 0.7)) };
/** The pegs at either end of the row. */
const PEGS = [[3.4, 31.2, 7], [-3.2, 19, -25.4]];
const hull = () => ({
  K: 1.35, pivot: V.body, box: [-20, 20, 0.6, 38, -29, 17.6], blend: 3, core: TOADS[0],
  shapes: [
    ...HULL.map((s) => warty(s)), MOSSY,
    ...PEGS.map(([x, y, z]) => slab('wood', [x, y, z], [0.75, 4.4, 0.75], 0.2, { rot: [z > 0 ? 0.1 : -0.5, 0, 0.06] })), slab('label', [3.6, 34.6, 8], [2.1, 1.3, 0.35], 0.1, { rot: [0.1, 0.2, 0.12] }),
    // Small ones, here and there.
    ...sprout([-5, 27, 3.4], [-0.3, 1, 0.3], 3.4, 2), ...sprout([-7.6, 26, 5], [-0.5, 1, 0.5], 2.2, 1.3), ...sprout([6.8, 27, 3.8], [0.4, 1, 0.3], 2.8, 1.6), ...sprout([12.6, 21.4, -4], [1, 1, 0], 2.6, 1.6), ...sprout([-13.6, 20, -9], [-1, 1, -0.2], 2.6, 1.7), ...sprout([5.6, 21.6, -18], [0.4, 1, -0.5], 2.6, 1.7),
    nub('stone', [5.4, 27, -2], [2, 1.4, 1.6]), nub('stone', [-5.6, 24, -10.4], [1.7, 1.2, 2]),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'moss') return moss(q, 0.02 + (vnoise(x * 0.25, y * 0.25, z * 0.25, 967) - 0.5) * 0.3);
    if (tag === 'wood') return wood(q, x, y, 0.1);
    if (tag === 'label') return abs(y - 34.6 - 0.1 * x) < 0.34 && abs(x - 3.6) < 1.3 ? WOOD[0] : WOOD[5];
    if (tag === 'sprout') return vnoise(x * 1.7, y * 1.7, z * 1.7, 969) > 0.7 ? SPOT[4] : toneAt(RED, lit(q, 0.14));
    if (tag === 'stem') return FLESH[4];
    if (tag === 'stone') return toneAt([0x24241f, 0x42423a, 0x66665a, 0x8a8a7a], lit(q, 0.06));
    return hideC(q);
  },
});

/* ------------------------------ his head ------------------------------ */

/** Where his mouth is: nearly all the way round him, and it turns up at the ends. */
const lip = (x, z) => 17.2 + 0.018 * x * x - 0.05 * (z - 10) * (z > 10 ? 1 : 0);
const SKULL = [ell('hide', [0, 19.6, 13], [15.6, 8.6, 11.6]), ell('hide', [0, 19, 19.6], [11.6, 5.6, 7]), ...both((s) => ell('hide', [s * 8.2, 25, 15.8], [5, 4.6, 5.4])), ...both((s) => ell('hide', [s * 12.4, 23, 7], [4, 3.2, 6.4], { rot: [0.3, s * 0.3, 0] }))];
const head = () => ({
  K: 1.6, pivot: V.head, box: [-18, 18, 12, 32.4, -1, 28.4], blend: 2.2, core: TOADS[0],
  shapes: [...SKULL.map((s, i) => { const w = warty(s, i > 1 ? 1 : 0.7); return { ...w, d: (x, y, z) => max(w.d(x, y, z), (lip(x, z) - y) * 0.9) }; })],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z } = q;
    if (q.ny < -0.5 && y < lip(x, z) + 1.4) return hypot(x / 15, (z - 12) / 12) > 0.9 ? TOADS[1] : toneAt(MOUTH, lit(q, 0.2 + 0.1 * sin(z * 1.1)));
    // His lip is a paler line; and his nostrils.
    if (y < lip(x, z) + 1.1) return BELLY[3];
    if (hypot(abs(x) - 2.6, y - 22.4, z - 25) < 1) return TOADS[0];
    // A dark bar down from under each eye.
    if (z > 12 && y < 23 && abs(abs(x) - 11.4 - 0.2 * (y - 20)) < 1.1) return TOADS[1];
    return hideC(q, 0.04);
  },
});
const CHIN = [ell('hide', [0, 16.2, 12.6], [15, 6, 11.4]), ell('hide', [0, 16, 19.4], [11.4, 4.4, 7.2])];
const jaw = () => ({
  K: 1.6, pivot: V.jaw, box: [-17, 17, 8.8, 23, 0, 28], blend: 2, core: MOUTH[0],
  shapes: [
    ...CHIN.map((s) => { const w = warty(s, 0.4); return { ...w, d: (x, y, z) => max(w.d(x, y, z), (y - lip(x, z) + 0.3) * 0.9) }; }),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z } = q;
    if (q.ny > 0.5 && y > lip(x, z) - 1.6) return hypot(x / 14.4, (z - 12) / 13) > 0.92 ? BELLY[2] : toneAt(MOUTH, lit(q, 0.06 + 0.1 * sin(z * 0.9)));
    if (y > lip(x, z) - 1.5) return BELLY[3];
    return y > 14 && q.ny > -0.5 && abs(x) > 9 ? hideC(q, 0) : toneAt(BELLY, lit(q, -0.12 * (vnoise(x, y, z, 971) > 0.6)));
  },
});
/** Gold, with a bar across it. The lid of it is the skin over the top. */
const EYE_R = 4.3;
const eye = () => ({
  K: 2, pivot: V.eye, box: [3.6, 14, 22, 33, 12, 23.4], blend: 0.3, core: TOADS[0],
  shapes: [ell('ball', [8.8, 27.6, 17.8], [EYE_R, EYE_R, EYE_R]), { tag: 'lid', hard: true, d: (x, y, z) => { const r = hypot(x - 8.8, y - 27.6, z - 17.8); return max(r - EYE_R - 0.7, EYE_R - 0.9 - r, 1.1 + 0.34 * (z - 17.8) + 0.16 * (x - 8.8) - (y - 27.6)); } }],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'lid') return q.y - 27.6 < 1.7 + 0.34 * (q.z - 17.8) + 0.16 * (q.x - 8.8) ? TOADS[5] : toneAt(TOADS, lit(q, 0.1));
    // Which way he looks: out, and ahead.
    const [a, b, c] = [(q.x - 8.8) / EYE_R, (q.y - 27.6) / EYE_R, (q.z - 17.8) / EYE_R];
    const [u, v, f] = [a * 0.86 - c * 0.5, b, a * 0.5 + c * 0.86];
    if (f < 0.1) return TOADS[2];
    if (abs(v) < 0.2 - 0.14 * abs(u) && abs(u) < 0.66) return 0x0a0804;
    const r = hypot(u, v);
    return r > 0.84 ? TOADS[0] : GOLD[r > 0.68 ? 0 : r > 0.5 ? 1 : vnoise(q.x * 2, q.y * 2, q.z * 2, 973) > 0.6 ? 1 : 2];
  },
});
/** The bag of him, blown half up: in pleats, as it was for the smith. */
const pleat = (x, z) => sin(atan2(x, z - 11) * 15);
const SAC = ell('sac', [0, 10.8, 15.6], [12.4, 7.4, 9.8]);
/** (Nothing of it comes up into his mouth.) */
const under = (s) => ({ ...s, d: (x, y, z) => max(s.d(x, y, z), y - 15.4) });
const sac = () => ({
  K: 1.5, pivot: V.sac, box: [-14, 14, 2.6, 19.6, 4.6, 26.8], blend: 0.4, core: BELLY[0],
  shapes: [under(worked(SAC, (x, y, z) => 0.5 * pleat(x, z) * clamp01(1.3 - abs(y - 11) / 7)))],
  paint(q) { if (q.d > 0) return 0; const p = pleat(q.x, q.z); return p < -0.62 ? BELLY[1] : vnoise(q.x * 0.6, q.y * 0.6, q.z * 0.6, 975) > 0.74 ? TOADS[3] : toneAt(BELLY, lit(q, 0.06 + 0.1 * p, { base: 0.54, top: 0.1, mottle: 0.08 })); },
});
const tongue = () => ({
  K: 1.5, box: [-3.2, 3.2, -2, 2, -0.8, V.link + 0.8], blend: 0.3, core: MOUTH[1],
  shapes: [path('tongue', [[0, 0, 0], [0, 0, V.link]], 1.5, 1.5, { hard: true, flat: 1.6 })],
  paint: (q) => (q.d > 0 ? 0 : abs(q.x) < 0.4 && q.ny > 0 ? MOUTH[1] : toneAt(MOUTH, lit(q, 0.24 - 0.14 * (vnoise(q.x * 1.3, q.y, q.z * 0.8, 977) > 0.6)))),
});
/** The end of it, that sticks. */
const lash = () => ({
  K: 1.6, box: [-5.4, 5.4, -4, 4, -3, 8.6], blend: 1, core: MOUTH[1],
  shapes: [ell('tongue', [0, 0, 3], [4, 2.7, 4.4]), ...both((s) => ell('tongue', [s * 2.1, 0, 5.4], [2.3, 2.1, 2.6])), nub('leaf', [1.4, 2.5, 2.4], [1.7, 0.5, 2.3])],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'leaf' ? MOSS[4] : vnoise(q.x * 1.1, q.y * 1.1, q.z * 1.1, 979) > 0.66 ? MOUTH[4] : toneAt(MOUTH, lit(q, 0.3))),
});

/* ------------------------------ what he sits on ------------------------------ */

/** A web between toes that go out from `c`: [which way, how far]. */
const webbed = (c, toes, r, thick = 0.5) => {
  const end = ([a, l]) => [c[0] + sin(a) * l, 0.9, c[2] + cos(a) * l];
  return [
    ...toes.map((t) => path('toe', [c, [c[0] + sin(t[0]) * t[1] * 0.5, 1.7, c[2] + cos(t[0]) * t[1] * 0.5], end(t)], r * 1.25, r * 0.8, H)), ...toes.map((t) => nub('pad', end(t), [r * 1.05, r * 0.8, r * 1.05])),
    { tag: 'web', hard: true, d: (x, y, z) => {
      const [u, w] = [x - c[0], z - c[2]];
      const a = atan2(u, w);
      const l = hypot(u, w);
      let i = 0;
      while (i < toes.length - 2 && a > toes[i + 1][0]) i++;
      const [p, n] = [toes[i], toes[i + 1]];
      const t = clamp01((a - p[0]) / (n[0] - p[0]));
      const out = (p[1] + (n[1] - p[1]) * t) * (0.86 - 0.34 * sin(t * PI));
      return max(l - out, (p[0] - a) * l, (a - n[0]) * l, abs(y - 1 - 1.4 * clamp01(1 - l / 9)) - thick);
    } },
  ];
};
const legC = (q) => (q.tag === 'web' ? toneAt(BELLY, lit(q, -0.24 + 0.1 * sin(hypot(q.x, q.z) * 1.6))) : q.tag === 'pad' ? BELLY[2] : hideC(q, 0.02));
const limb = (pivot, box, K, shapes) => () => ({ K, pivot, box, blend: 1.4, core: TOADS[0], shapes, paint: (q) => (q.d > 0 ? 0 : legC(q)) });
const arm = limb(V.arm, [5.6, 23.6, 3, 21.6, 0.6, 15.6], 1.5, [warty(path('hide', [V.arm, [15.8, 12.4, 7.4], V.fore], 5.8, 4.2), 0.7)]);
const fore = limb(V.fore, [9.4, 23, -0.4, 14.4, 1.4, 18.4], 1.6, [warty(path('hide', [V.fore, [17, 5.6, 9.6], V.hand], 4.4, 2.9), 0.6)]);
const hand = limb(V.hand, [3.4, 22, -0.2, 6.6, 8, 25], 1.7, [ell('hide', [14.6, 2.8, 13.6], [3.3, 2.7, 3.4]), ...webbed([14.6, 2.3, 13.8], [[-1.2, 8], [-0.62, 9.4], [-0.02, 9.6], [0.56, 7.4]], 1.15)]);
const thigh = limb(V.thigh, [3.6, 25.6, 1.4, 20.6, -20.6, 5], 1.4, [warty(path('hide', [V.thigh, [16, 11.6, -7.4], V.shin], 7.4, 4.9), 0.9)]);
const shin = limb(V.shin, [12, 25, -0.4, 18.6, -18.6, 4], 1.5, [warty(path('hide', [V.shin, [19.4, 7, -7.6], V.foot], 4.9, 3), 0.8)]);
const foot = limb(V.foot, [7.4, 30, -0.2, 6.4, -19, 7.6], 1.6, [path('hide', [V.foot, [17.4, 2.8, -7.6], [17.8, 2.4, -3.4]], 3, 2.5), ...webbed([17.6, 2.2, -5], [[-0.62, 9.6], [-0.24, 11.4], [0.14, 12], [0.52, 10.8], [0.98, 8]], 1.2)]);

/* ------------------------------ his garden ------------------------------ */

/** A puffball: round, cracked like old cheese, a hole in the top of it, on a bit of a neck. It stands on the origin. Gone off, there is only the cup of it. */
const ball = (r, burst) => () => ({
  K: 1.6, box: [-r * 1.3, r * 1.3, -2.4, r * 2.1, -r * 1.3, r * 1.3], blend: 0.8, core: GILLS[0],
  shapes: burst
    ? [path('ball', [[0, -2, 0], [0, 0.6, 0]], r * 0.5, r * 0.6), { tag: 'cup', hard: true, d: (x, y, z) => max(abs(hypot(x, (y - r) * 1.1, z) - r) - 0.5, y - r * (0.55 + 0.34 * abs(sin(atan2(x, z) * 2.5)))) }]
    : [path('ball', [[0, -2, 0], [0, r * 0.5, 0]], r * 0.55, r * 0.7), worked(ell('ball', [0, r, 0], [r, r * 0.94, r]), (x, y, z) => 0.5 * clamp01((vnoise(x * 0.9, y * 0.9, z * 0.9, 981) - 0.58) * 6) * clamp01(y / r)), hoop('ball', [0, r * 1.92, 0], r * 0.24, r * 0.12, 'y', H)],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'cup') return hypot(q.x, (q.y - r) * 1.1, q.z) < r ? 0x3c2c1a : toneAt(GILLS, lit(q, 0.1));
    if (!burst && hypot(q.x, q.z) < r * 0.2 && q.y > r) return 0x2a1e12;
    return toneAt(SPOT, lit(q, 0.1 - 0.34 * clamp01(1 - q.y / (r * 0.9)) - (vnoise(q.x * 0.9, q.y * 0.9, q.z * 0.9, 981) < 0.44 ? 0.1 : 0), { mottle: 0.1 }));
  },
});
const FRONDS = [[0, 9, 0.5], [0.9, 8, 0.8], [1.9, 8.6, 0.7], [2.8, 7.4, 0.95], [3.8, 8.6, 0.7], [4.8, 8, 0.85], [5.6, 7.2, 0.6]];
const fern = () => ({
  K: 1.5, box: [-10, 10, -1.6, 9.4, -10, 10], blend: 0.2, core: MOSS[1],
  shapes: FRONDS.flatMap(([a, l, low]) => {
    const at = (t) => [sin(a) * l * (0.2 + 0.8 * t) * t ** 0.3, l * (0.95 - 0.3 * low) * sin(t * (1.5 + low)) * 0.94, cos(a) * l * (0.2 + 0.8 * t) * t ** 0.3];
    return [path('rib', [[0, -1, 0], at(0.25), at(0.5), at(0.75), at(1)], 0.6, 0.42, H), ...[0.3, 0.46, 0.62, 0.78, 0.92].flatMap((t) => both((s) => { const p = at(t); const w = 2.3 * (1.15 - t); return path('leaf', [p, [p[0] + cos(a) * s * w, p[1] - 0.5 * w, p[2] - sin(a) * s * w]], 0.55, 0.3, H); }))];
  }),
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'rib' ? MOSS[2] : toneAt(MOSS, lit(q, 0.2))),
});

let made = null;
export const puffgutForm = () => (made ||= joinForms([], TOAD_U, [
  ['hull', () => carveForm(hull())], ['head', () => carveForm(head())], ['jaw', () => carveForm(jaw())], ['eyeL', () => carveForm(eye()), { twin: 'eyeR' }], ['sac', () => carveForm(sac())], ['tongue', () => carveForm(tongue())], ['lash', () => carveForm(lash())],
  ['armL', () => carveForm(arm()), { twin: 'armR' }], ['foreL', () => carveForm(fore()), { twin: 'foreR' }], ['handL', () => carveForm(hand()), { twin: 'handR' }],
  ['thighL', () => carveForm(thigh()), { twin: 'thighR' }], ['shinL', () => carveForm(shin()), { twin: 'shinR' }], ['footL', () => carveForm(foot()), { twin: 'footR' }],
  ...V.puffs.map(([, , , r], i) => [`puff${i}`, () => carveForm(ball(r, false)())]), ['cup', () => carveForm(ball(4.2, true)())], ['fern', () => carveForm(fern())],
]));
