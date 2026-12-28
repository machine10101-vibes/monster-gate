import { both, carveForm, clamp01, ell, hoop, joinForms, less, loft, pair, path, ramp01, toneAt, vnoise } from './giantForm.js';
import { cloth, cut, fist, lit, metal, palm, thigh as thighOf, worked } from './manForm.js';
import { GLOW } from './piratePaint.js';

/**
 * Ser Brannoch, carved in pieces over the kit's man: the harness of a knight of Falenstine, that was the best in the marches, gone green; and
 * its breast forced open down the middle from within, and what forced it still in there. That is a long thing in links with two legs to each: it has
 * put its head in his helm, and looks out where he did. Caps have grown where there was a joint for them to grow in. Only his right arm has been let alone;
 * the steel of it is clean, and there is a girl's white veil tied round it. One unit is BRANNOCH_U metres; +z is the way he faces.
 */
const { abs, atan2, cos, floor, hypot, max, min, PI, round, sin } = Math;
const TAU = PI * 2;
export const BRANNOCH_U = 0.037;
export const BRANNOCH_BONES = { hip: 27, waist: 1.6, neck: [0, 15, 0.4], shoulder: [9.4, 12.2, -0.2], arm: 9.2, grip: 9.9, wrist: 8.8, leg: [3.8, 0, 0], thigh: 12.6, shin: 11.6, sole: 2.8 };
const H = { hard: true };

/* ------------------------------------------------------------ paint ------------------------------------------------------------ */

const GREEN = [0x08120f, 0x12261e, 0x1f4032, 0x326048, 0x4c8262, 0x72a884, 0xa6d2ac];
const CLEAN = [0x141a22, 0x2a3642, 0x465664, 0x6c7e8e, 0x9aacba, 0xccdae4, 0xffffff];
/** What there was of silver on him, and has gone the way of the rest. */
const DULL = [0x1c2422, 0x343f3a, 0x566459, 0x808f7c, 0xaab69c, 0xd2dabc];
const SILVER = [0x343848, 0x5a5e74, 0x868ca4, 0xb0b6ca, 0xd8deec, 0xffffff];
const RUST = 0x6e4526;
const INDIGO = [0x100f26, 0x1d1b42, 0x2f2c62, 0x444184, 0x605ca6, 0x8a88cc];
const MAIL = [0x0c1014, 0x1a2228, 0x323e44, 0x566468];
const VIOLET = [0x1e0630, 0x3a0f54, 0x5c1c80, 0x8030a8, 0xa84ad0, 0xda94f2];
const STALK = [0x66543e, 0x8c765a, 0xb49c78, 0xd8c6a0, 0xf4ead0];
const CHITIN = [0x0b0711, 0x1a1126, 0x2f2044, 0x4c3670, 0x7656a0, 0xb290d8];
const VEIL = [0x8e96ae, 0xbcc4d6, 0xe2e8f2, 0xffffff];
/** What there is alight in him, from the hottest. */
export const SPORE = [0xfff0ff, 0xf2b0ff, 0xcc62ea, 0x8a34a8].map((c) => c | GLOW);
const EYE = [0xffffff, 0xf8d0ff].map((c) => c | GLOW);

const wrap = (v, n) => ((v % n) + n) % n;
const wave = (v, step) => abs(wrap(v / step, 1) - 0.5);
/** Steel that has been down a well: green, and in places it has not got there yet, and in places it is through. */
const plate = (q, more = 0) => {
  const v = vnoise(q.x * 0.22, q.y * 0.17, q.z * 0.22, 1601);
  if (v > 0.8) return vnoise(q.x * 0.7, q.y * 0.7, q.z * 0.7, 1602) > 0.5 ? RUST : GREEN[1];
  return metal(GREEN, q, more + (v < 0.3 ? 0.1 : -0.06));
};
const steel = (q, more = 0) => metal(CLEAN, q, more);
const silver = (q, more = 0) => toneAt(SILVER, lit(q, more, { base: 0.52, top: 0.34, front: 0.1, fold: 0.4, mottle: 0.06, size: 1.2 }));
const dull = (q, more = 0) => toneAt(DULL, lit(q, more, { base: 0.42, top: 0.34, front: 0.1, fold: 0.4, mottle: 0.1, size: 1.2 }));
const mail = (q) => toneAt(MAIL, lit(q, wave(q.y + (floor((atan2(q.x, q.z) * 5) / 0.9) % 2) * 0.5, 1.1) < 0.17 ? -0.3 : 0.04));
const chitin = (q, more = 0) => toneAt(CHITIN, lit(q, more, { base: 0.42, top: 0.36, front: 0.14, fold: 0.4, mottle: 0.06, size: 1.4 }));
const inward = (q) => q.nx * q.x + q.nz * q.z < -0.2 * hypot(q.x, q.z);

/* ------------------------------------------------------------ what grows on him ------------------------------------------------------------ */

/** A shape stood at `at` and leant over by `ax` about x and `az` about z; `own(x, y, z)`: where a point is on it as it was made. */
function leant(s, at, ax, az) {
  const [cx, sx, cz, sz] = [cos(ax), sin(ax), cos(az), sin(az)];
  const P = [0, 0, 0];
  const own = (x, y, z) => { const [a, b, c] = [x - at[0], y - at[1], z - at[2]]; const u = a * cz + b * sz; const v = -a * sz + b * cz; P[0] = u; P[1] = v * cx + c * sx; P[2] = c * cx - v * sx; return P; };
  return { ...s, own, d: (x, y, z) => { own(x, y, z); return s.d(P[0], P[1], P[2]); } };
}
/** A violet cap `r` across from its middle on a stalk `h` high. */
const cap = (at, r, h, ax, az) => {
  const dome = loft('cap', 'y', [[h - 0.24 * r, 0, 0, r, r, r], [h, 0, 0, r * 0.97, r * 0.97, r * 0.97], [h + 0.3 * r, 0, 0, r * 0.76, r * 0.76, r * 0.76], [h + 0.56 * r, 0, 0, r * 0.4, r * 0.4, r * 0.4], [h + 0.74 * r, 0, 0, r * 0.12, r * 0.12, r * 0.12]], H);
  const under = (x, y, z) => { const v = hypot(x, z) / r; return y - h - 0.2 * r + 0.34 * r * v * v; };
  return [
    leant({ ...path('stalk', [[0, -0.8, 0], [0.12 * r, h * 0.5, 0], [0, h + 0.2 * r, 0]], 0.26 * r + 0.3, 0.16 * r + 0.3, H), r }, at, ax, az),
    leant({ ...dome, r, h, under, d: (x, y, z) => max(dome.d(x, y, z), -under(x, y, z)) }, at, ax, az),
  ];
};
const growth = (q) => {
  const { tag } = q;
  if (tag === 'stalk') return toneAt(STALK, lit(q, 0.08));
  if (tag !== 'cap') return 0;
  const { r, h, own, under } = q.shape;
  const [x, y, z] = own(q.x, q.y, q.z);
  const v = hypot(x, z) / r;
  // Its gills are where the light comes from.
  if (under(x, y, z) < 0.55 && v < 0.93) return wave(atan2(x, z) * 9, TAU / 2) < 0.2 ? SPORE[3] : SPORE[v < 0.45 ? 1 : 2];
  if (v > 0.9 || y < h - 0.1 * r) return VIOLET[5];
  const spot = vnoise((x * 3.4) / r, (y * 3.4) / r, (z * 3.4) / r, 1605 + round(r * 7));
  return spot > 0.72 ? 0xf0d4f4 : toneAt(VIOLET, lit(q, -0.06 + 0.1 * (1 - v)));
};
const CAPS = { K: 1.9, blend: 0.3, core: VIOLET[2], paint: (q) => (q.d > 0 ? 0 : growth(q)) };
/** On what is left of his left shoulder; at the back of the other; in the crack of his helm; and on his left hip. */
const capA = () => ({ ...CAPS, box: [-10.8, 6.2, -1, 12.4, -7.4, 8.4], shapes: [...cap([0, 0, 0], 5.9, 5.6, -0.12, 0.3), ...cap([-3.2, 0, 3], 3.1, 2.8, 0.5, 0.86), ...cap([1.6, 0, -2.6], 2.7, 3.6, -0.7, -0.2)] });
const capB = () => ({ ...CAPS, box: [-5.2, 8, -1, 9.4, -11.4, 3.4], shapes: [...cap([0, 0, 0], 4.2, 3.8, -0.8, -0.2), ...cap([3, 0.4, 0.4], 2.3, 2.4, -0.7, -0.8)] });
const capC = () => ({ ...CAPS, K: 2.2, box: [-6, 2.8, -0.9, 6.4, -3.6, 4], shapes: [...cap([0, 0, 0], 2.5, 2.7, 0.1, 0.5), ...cap([-0.6, -0.4, 1.7], 1.4, 1.4, 0.7, 0.8)] });
const capD = () => ({ ...CAPS, box: [-8, 2.6, -2, 5.6, -3.8, 5], shapes: [...cap([0, 0, 0], 3, 2.4, 0.2, 0.9), ...cap([0.2, 0.4, 2.4], 1.7, 1.6, 0.8, 0.5)] });
/** One of those that grow in steps up the side of a thing: half a plate, `r` across, out along (ux, uz). */
const shelf = (at, r, ux, uz) => ({ tag: 'shelf', hard: true, r, at, d: (x, y, z) => { const [a, b, c] = [x - at[0], y - at[1], z - at[2]]; const v = hypot(a, c); return max(v - r, abs(b - 0.12 * v) - 0.62 * (1.16 - (v / r) ** 2 * 0.7), -(a * ux + c * uz) - r * 0.35); } });
const shelfC = (q) => { const { at, r } = q.shape; const v = hypot(q.x - at[0], q.z - at[2]) / r; return q.ny < -0.3 ? STALK[4] : v > 0.86 ? 0xfae4fa : v > 0.6 ? VIOLET[4] : v > 0.34 ? VIOLET[3] : STALK[2]; };

/* ------------------------------------------------------------ his body ------------------------------------------------------------ */

const TRUNK = loft('plate', 'y', [[-3.4, 0, 0, 5.6, 4.2, 4], [-0.6, 0, 0.1, 5.5, 4.4, 4], [3, 0, 0.2, 6.8, 5.6, 4.6], [7, 0, 0.1, 8.5, 6.9, 5.5], [10.6, 0, -0.1, 9, 6.4, 5.7], [13, 0, -0.3, 7.2, 5, 5], [14.8, 0, -0.2, 4.6, 4, 4.2]], H);
const BREAST = worked(TRUNK, (x, y, z) => (z > 0 ? 1 * max(0, 1 - abs(x) / 7) * clamp01((14.6 - y) / 5) * clamp01((y - 1) / 5) : 0));
/** Where it is open: from its middle to the torn edge of it, on the side `s`. */
export const torn = (y, s = 1) => 1.1 + 2.5 * max(0, 1 - ((y - 8.2) / 6.6) ** 2) + 1.3 * (wave(y + s * 1.1, 3.1) - 0.2) + (s < 0 ? 0.5 : 0);
/** What his breast was, is hinged at his sides now: where. */
export const HINGE = [7.7, 7.6, 2.2];
const TOP = (x) => 13.7 - 0.13 * abs(x);
const LOW = (x) => 2 + 0.05 * abs(x);
const GORGET = loft('gorget', 'y', [[12, 0, -0.1, 6.6, 5.4, 5.4], [14, 0, 0, 5, 4.7, 4.8], [16.4, 0, 0.2, 4.7, 5, 5], [18, 0, 0.2, 5, 5.3, 5.3]], H);
const collar = (x, z) => 15.6 + 1.4 * ramp01(1.2, 2.6, abs(atan2(x, z)));
const chest = () => ({
  K: 1.55, box: [-11.4, 11.4, -4, 18, -8.4, 8.6], blend: 0.6, core: GREEN[0],
  shapes: [
    { tag: 'back', hard: true, d: (x, y, z) => max(abs(TRUNK.d(x, y, z)) - 0.62, z - HINGE[2] - 0.5, 0.2 - y, y - 14.8) },
    // There is a floor to it, at his belt; and what has grown over the inside of his back.
    less(loft('floor', 'y', [[-3.4, 0, 0, 5.4, 4, 3.8], [-0.6, 0, 0.1, 5.3, 4.2, 3.8], [2, 0, 0.1, 5.9, 4.8, 4.2]], H), ell('', [0, 3.4, 2.2], [4.8, 3, 4.2])),
    { tag: 'inside', hard: true, d: (x, y, z) => max(TRUNK.d(x, y, z) + 0.6, z + 2.9 - 0.05 * x * x + 0.8 * sin(y * 1.1 + x * 0.4), y - 14.4, 0.4 - y) },
    { tag: 'gorget', hard: true, d: (x, y, z) => max(abs(GORGET.d(x, y, z)) - 0.5, 12.2 + 0.1 * abs(x) - y, y - collar(x, z), (0.42 + 0.1 * (y - 12) - abs(atan2(x, z))) * 5) },
    // Lames, from there down; and his belt.
    ...[0, 1].map((i) => ({ tag: 'lame', hard: true, low: 0.7 - i * 2, d: (x, y, z) => max(abs(TRUNK.d(x, y, z) - 0.62 + 0.1 * i - 0.26 * clamp01((2.4 - i * 2 - y) / 2)) - 0.46, y - 2.9 + i * 2, 0.7 - i * 2 - y) })),
    { tag: 'belt', hard: true, d: (x, y, z) => max(abs(TRUNK.d(x, y, z) - 1.2) - 0.7, abs(y + 2.2) - 0.9) }, ell('buckle', [0, -2.2, 5.9], [1.9, 1.5, 0.7], H),
    // Over the ribs of his back.
    ...[-1, 1].flatMap((s) => [3.4, 6.4, 9.4].map((y) => path('rib', [[s * 1.2, y + 1.2, -5.9], [s * 5, y + 0.6, -4.9], [s * 8, y - 0.6, -1.6]], 0.55, 0.3, H))),
    ...[[-8.2, 4.6, -1.6, 2.6], [-8.8, 7.2, -0.6, 2.2], [-7.4, 2.4, -2.6, 2]].map(([x, y, z, r]) => shelf([x, y, z], r, -0.94, -0.2)),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'shelf') return shelfC(q);
    if (tag === 'gorget') return inward(q) ? VIOLET[0] : y > collar(x, z) - 0.8 || abs(atan2(x, z)) < 0.42 + 0.1 * (y - 12) + 0.14 ? dull(q) : plate(q, 0.04);
    if (tag === 'inside' || (tag === 'floor' && y > -0.4) || (tag === 'back' && inward(q))) {
      // A light runs in it, up and down, in threads.
      const v = abs(vnoise(x * 0.34, y * 0.22, z * 0.3, 1611) - 0.5);
      return v < 0.045 ? SPORE[1] : v < 0.1 ? SPORE[2] : v < 0.17 ? SPORE[3] : VIOLET[vnoise(x * 0.6, y * 0.6, z * 0.6, 1613) > 0.5 ? 0 : 1];
    }
    if (tag === 'floor') return mail(q);
    if (tag === 'lame') return y - q.shape.low < 0.55 ? dull(q, -0.1) : plate(q, 0.02);
    if (tag === 'belt') return abs(y + 2.2) > 0.6 ? dull(q, -0.16) : cloth(INDIGO, q, 0.04);
    if (tag === 'buckle') return dull(q, 0.1);
    if (tag === 'rib') return dull(q, -0.06);
    return abs(x) < 0.45 ? GREEN[0] : z > HINGE[2] - 0.3 ? GREEN[1] : plate(q, 0.02);
  },
});
/** Half of his breastplate: bent back along the tear, as a tin is. */
const leaf = (s) => () => ({
  K: 1.6, box: [s > 0 ? 0 : -11.4, s > 0 ? 11.4 : 0, 1.4, 14.6, HINGE[2] - 0.6, 12.4], blend: 0.2, core: GREEN[0], pivot: [s * HINGE[0], HINGE[1], HINGE[2]],
  shapes: [
    { tag: 'plate', hard: true, d: (x, y, z) => { const u = s * x - torn(y, s); const out = 2.9 * clamp01(1 - u / 2.8) ** 2; return max(abs(BREAST.d(x, y, z) - out) * 0.86 - 0.5, HINGE[2] + 0.2 - z, y - TOP(x), LOW(x) - y, -u); } },
    { tag: 'edge', hard: true, d: (x, y, z) => { const u = s * x - torn(y, s); const out = 2.9 * clamp01(1 - u / 2.8) ** 2; return max(abs(BREAST.d(x, y, z) - out - 0.5) - 0.5, HINGE[2] + 0.2 - z, min(abs(y - TOP(x) + 0.5) - 0.62, abs(y - LOW(x) - 0.5) - 0.6), 0.5 - u); } },
    ...[4.6, 10.6].map((y) => ell('hinge', [s * HINGE[0], y, HINGE[2] + 0.4], [1.1, 1.4, 1.1], H)),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'edge' || tag === 'hinge') return dull(q, 0.04);
    const u = s * x - torn(y, s);
    if (u < 0.55) return CLEAN[5];
    if (q.nz * 0.8 + q.nx * s * 0.4 < -0.16) return u < 1.8 ? SPORE[3] : VIOLET[1];
    // Two lines cut in it, down to where his belt was; and between them what is left of a tower.
    const v = s * x - 2.9 - 0.36 * y;
    if (abs(v - 0.6) < 0.2) return DULL[4];
    return u < 1.4 ? GREEN[5] : plate(q, 0.05 + (z > 6 ? 0.04 : 0));
  },
});
const hips = () => ({
  K: 1.5, box: [-7, 7, -6.4, 1.6, -6, 6], blend: 0.8, core: MAIL[0],
  shapes: [loft('mail', 'y', [[-6, 0, 0, 5.6, 4.3, 4.3], [-1, 0, 0, 5.7, 4.3, 4.1], [1.4, 0, 0, 5.3, 4, 3.9]])],
  paint: (q) => (q.d > 0 ? 0 : mail(q)),
});

/** From his belt: plates to the thigh; and the indigo of his house under them, what the well has left of it. */
const HEM = -20.4;
const SKIRT = loft('coat', 'y', [[HEM - 1.4, 0, -0.6, 9.8, 8.2, 9.8], [-13, 0, -0.3, 8.9, 7.4, 8.4], [-5, 0, 0, 7.8, 6.5, 6.7], [0.6, 0, 0, 6.4, 5.3, 5.2]]);
const pleat = (x, y, z) => (0.5 * sin(atan2(x, z) * 8 + 0.6) + 0.24 * sin(atan2(x, z) * 3)) * clamp01(-y / 8);
const COATED = worked(SKIRT, pleat);
const slit = (y) => 0.12 + 0.026 * max(0, -y);
/** It has come away in long rags. */
const coatHem = (x, z) => { const a = atan2(x, z); return HEM + 7.6 * vnoise(sin(a) * 2.6 + 4, 1, cos(a) * 2.6, 1621) ** 1.6 + 2.6 * wave(a * 3.2, 1); };
const TASSETS = 6;
const tasset = (x, z) => { const a = (atan2(x, z) / TAU) * TASSETS + 0.5; const v = abs(a - floor(a) - 0.5) * 2; return [v, -10.4 + 3.6 * v ** 2, floor(a)]; };
const skirts = () => ({
  K: 1.45, box: [-12, 12, HEM - 0.4, 1.2, -12.4, 10.4], blend: 0.1, core: INDIGO[0],
  shapes: [
    { tag: 'coat', hard: true, d: (x, y, z) => max(abs(COATED.d(x, y, z) + 0.1) - 0.56, y + 1, coatHem(x, z) - y, (slit(y) - abs(atan2(x, z))) * 7) },
    // (One of them has gone.)
    { tag: 'tasset', hard: true, d: (x, y, z) => { const [v, low, n] = tasset(x, z); return n === -1 ? 9 : max(abs(SKIRT.d(x, y, z) - 1.4 + 0.5 * v * v) - 0.52, y - 0.7, low - y, (v - 0.94) * 3); } },
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (inward(q)) return tag === 'coat' ? INDIGO[0] : GREEN[1];
    if (tag === 'tasset') { const [v, low] = tasset(x, z); return y - low < 0.8 || v > 0.86 ? dull(q, -0.04) : abs(y + 4.6) < 0.3 ? GREEN[1] : plate(q, 0.04 - 0.1 * v); }
    const up = y - coatHem(x, z);
    if (up < 1.1) return INDIGO[0];
    if (abs(atan2(x, z)) - slit(y) < 0.1) return DULL[2];
    return vnoise(atan2(x, z) * 3, y * 0.2, 1, 1623) > 0.74 ? GREEN[3] : cloth(INDIGO, q, -0.22 * pleat(x, y, z) + 0.04 - 0.1 * clamp01(-y / 20));
  },
});
/** A riding cloak, from the one shoulder; and it has been through what he has. */
export const CLOAK_AT = [2.4, 12.6, -5.4];
export const CLOAK = { low: -33, wide: 10.6 };
const cloakHem = (x) => CLOAK.low + 9 * vnoise(x * 0.3 + 9, 1, 0, 1631) ** 1.4 + 3.4 * wave(x + 2, 5.4);
const hole = (x, y) => vnoise(x * 0.32 + 3, y * 0.16, 2, 1633) - 0.8;
const hangsAt = (x, y) => -0.5 - 3.6 * ramp01(-2, CLOAK.low, y) + 0.05 * x * x * (1 - 0.6 * ramp01(0, CLOAK.low, y)) + 0.8 * cos(x * 0.9) * ramp01(-2, -22, y);
const halfOf = (y) => 6.8 + (CLOAK.wide - 6.8) * ramp01(1, CLOAK.low, y) ** 0.8;
const cloak = () => ({
  K: 1.35, box: [-11, 11, CLOAK.low - 0.4, 1.8, -6.4, 6.4], blend: 0.1, core: INDIGO[0],
  shapes: [
    { tag: 'web', hard: true, d: (x, y, z) => max(abs(z - hangsAt(x, y)) - 0.52, (abs(x) - halfOf(y)) * 0.8, y - 1.2 + (x / 7) ** 2, cloakHem(x) - y, y < -9 ? hole(x, y) * 6 : -9) },
    ell('clasp', [5.4, -0.2, 1.9], [1.8, 1.8, 1.4], H),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'clasp') return hypot(x - 5.4, y + 0.2) < 0.8 ? INDIGO[3] : silver(q, 0.08);
    const fold = 0.12 * cos(x * 0.9);
    if (z > hangsAt(x, y) + 0.1) return INDIGO[1];
    if (y - cloakHem(x) < 1 || (y < -9 && hole(x, y) > -0.03)) return INDIGO[0];
    if (vnoise(x * 0.26, y * 0.14, 3, 1635) > 0.72) return GREEN[2];
    return cloth(INDIGO, q, 0.1 - fold);
  },
});

/* ------------------------------------------------------------ his helm ------------------------------------------------------------ */

const FINE = 2;
const HELM = loft('helm', 'y', [[0.2, 0, 0.3, 4.5, 4.7, 4.7], [2.4, 0, 0.3, 4.4, 5, 4.7], [5.6, 0, 0, 4.7, 5.1, 5], [8.4, 0, -0.2, 4.3, 4.5, 4.7], [10.4, 0, -0.5, 2.9, 3, 3.3], [11.4, 0, -0.6, 1.2, 1.2, 1.4]], H);
/** The crack in it, from the brow, over on the left side: how far from the middle of that a place is. */
const crack = (x, y, z) => abs(x + 2.6 + 0.8 * sin(y * 1.3) + 0.14 * z) - 0.2 - 0.12 * clamp01(z) * 3;
const head = () => ({
  K: FINE, box: [-5.8, 5.8, -0.4, 13, -6, 6.2], blend: 0.2, core: GREEN[0],
  shapes: [
    { tag: 'helm', hard: true, d: (x, y, z) => max(abs(HELM.d(x, y, z) + 0.2) - 0.5, y < 8.9 - 0.1 * abs(x) ? z - 1.2 - 0.1 * y : -9, y > 8 ? -crack(x, y, z) : -9) },
    // The comb of it.
    { tag: 'comb', hard: true, d: (x, y, z) => { const r = hypot(y - 6.2, z + 0.4); return max(abs(x) - 0.55, abs(r - 5.6) - 0.9, 6.6 - y, z - 3.4); } },
    hoop('rim', [0, 0.6, 0.3], 4.65, 0.55, 'y', { hard: true, sq: 1.04 }), pair(ell('bolt', [4.7, 6.2, 0.2], [0.8, 1.3, 1.3], H)),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'comb') return dull(q, 0.02);
    if (tag === 'rim' || tag === 'bolt') return z > 3.4 && tag === 'rim' ? 0 : dull(q, tag === 'bolt' ? 0.1 : -0.06);
    if (inward(q) && HELM.d(x, y, z) < -0.3) return VIOLET[0];
    if (y > 8 && crack(x, y, z) < 0.6) return GREEN[5];
    return plate(q, 0.06);
  },
});
/** His visor: a beak to it, one long sight across, and it is broken away below on the left. */
export const VISOR_AT = [0, 6.2, 0.2];
const BEAK = worked(HELM, (x, y, z) => (z > 0 ? 0.7 + 1.9 * max(0, 1 - abs(x) / 3.4) * clamp01((8.4 - y) / 2.4) * clamp01((y - 0.4) / 2) : 0.5));
const gone = (x, y) => 4.4 + 0.5 * x - 1.1 * wave(x + 0.4, 1.9) - y;
const visor = () => ({
  K: FINE + 0.1, box: [-6, 6, 0.4, 10, -0.6, 9.4], blend: 0.1, core: GREEN[0], pivot: VISOR_AT,
  shapes: [
    { tag: 'visor', hard: true, d: (x, y, z) => max(abs(BEAK.d(x, y, z)) - 0.5, 0.2 - z + 0.02 * y, y - 9 + 0.12 * abs(x), 0.9 - y, x < 0.2 ? gone(x, y) : -9, min(0.86 - abs(y - 6.2 - 0.06 * abs(x)), 0.4 - abs(x) > 0 ? -1 : 9, 4 - abs(x) < 0 ? -1 : 9)) },
    { tag: 'brow', hard: true, d: (x, y, z) => max(abs(BEAK.d(x, y, z) - 0.6) - 0.5, 0.6 - z, abs(y - 7.9 - 0.06 * abs(x)) - 0.42) },
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'brow') return dull(q, 0.1);
    if (inward(q) && BEAK.d(x, y, z) < 0.1) return VIOLET[0];
    if (x < 0.2 && gone(x, y) > -0.5) return CLEAN[6];
    // It breathes on the one side only.
    if (x > 1.1 && z > 1.6 && y > 2 && y < 5.4 && wave(y, 1.25) < 0.17 && wave(x + y * 0.3, 2.3) > 0.12) return GREEN[0];
    return abs(x) < 0.4 ? DULL[4] : plate(q, 0.08);
  },
});
/** Horsehair, and it was dyed. */
export const PLUME_AT = [0, 11.4, -2.8];
const plume = () => ({
  K: 1.7, box: [-2.6, 2.6, -15.6, 4.4, -7.4, 2], blend: 0.5, core: INDIGO[1],
  shapes: [[-0.9, -11, 0.2], [0.9, -14.6, 1.1], [0, -12.6, 2]].map(([x, low, k]) => path('hair', [[x * 0.3, 0, 0.6], [x * 0.7, 2.6, -1.6], [x, 0.4, -4.2], [x * 1.3, low * 0.5, -5.2 - 0.3 * k], [x * 1.6 + 0.3 * sin(k * 3), low, -4.4 + 0.5 * sin(k * 2)]], 1.5, 0.24, { hard: true, pow: 1.4 })),
  paint: (q) => (q.d > 0 ? 0 : toneAt(INDIGO, lit(q, (wave(q.x * 1.5 + 0.2 * sin(q.y), 1) < 0.15 ? -0.26 : 0.12) - 0.1 * clamp01(-q.y / 14)))),
});

/* ------------------------------------------------------------ his arms and legs ------------------------------------------------------------ */

const SLEEVE = loft('mail', 'y', [[-9.4, 0, 0, 2.2, 2.3, 2.3], [-6, 0, 0, 2.7, 2.9, 2.8], [-2.6, 0, 0, 3.1, 3.2, 3.1], [1, 0, 0, 3, 3.1, 3.1], [2.6, 0, 0, 1.8, 2.2, 2.2]]);
/** The one side of him is as it was on the day he left; the other is not his. */
const sideOf = (s) => (s > 0 ? [steel, silver] : [plate, dull]);
export const KNOT = [0, -7, 0];
const arm = (s) => () => ({
  K: 1.6, box: [s > 0 ? -4.8 : -9.4, s > 0 ? 9.4 : 4.8, -10.2, 8.6, -7.4, 7.4], blend: 0.5, core: MAIL[0],
  shapes: [
    SLEEVE,
    { tag: 'rere', hard: true, d: (x, y, z) => max(abs(SLEEVE.d(x, y, z) - 0.7) - 0.5, y + 3.4, -9 - y) },
    ...[0, 1, 2].map((i) => ({ tag: 'lame', hard: true, up: (x, y) => y + 3.4 + i * 1.9 - 0.16 * s * x, d: (x, y, z) => { const v = y - 0.16 * s * x; return max(abs(SLEEVE.d(x, y, z) - 2.4 + i * 0.36 - 0.34 * clamp01((-1.6 - i * 1.9 - v) / 1.8)) - 0.5, v + i * 1.9 - 0.4, -3.4 - i * 1.9 - v); } })),
    cut(ell('dome', [s * 1.6, 1.4, 0], [6, 4.8, 6], H), (x, y) => -1.6 - y + 0.16 * s * x),
    // It stands up beside his neck, to turn a blow.
    { tag: 'haute', hard: true, d: (x, y, z) => max(abs(hypot((x + s * 1.4) * 1.7, z * 0.9) - 5.6 - 0.12 * (y - 3)) - 0.5, y - 7.4 + 0.14 * z * z, 2 - y, s * x + 1.4) },
    ...(s > 0 ? [hoop('veil', KNOT, 3.6, 0.8, 'y', { hard: true, h: 1.5 }), ell('veil', [3.6, -7, 1.2], [1.4, 1.6, 1.5], H)] : [shelf([-5.6, -3, 1.6], 2.8, -0.9, 0.4), shelf([-4.6, -5.6, 1], 2.2, -0.9, 0.4)]),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    const [own, trim] = sideOf(s);
    if (tag === 'shelf') return shelfC(q);
    if (tag === 'veil') return toneAt(VEIL, lit(q, wave(y + 0.3 * sin(atan2(x, z) * 3), 1.1) < 0.14 ? -0.3 : 0.16));
    if (tag === 'lame') return q.shape.up(x, y) < 0.55 ? trim(q, 0) : own(q, -0.02);
    if (tag === 'dome') { const v = y + 1.6 - 0.16 * s * x; return v < 0.7 ? trim(q, 0.04) : abs(z) < 0.35 && v > 1.4 ? (s > 0 ? SILVER[4] : DULL[4]) : own(q, 0.04); }
    if (tag === 'haute') return y > 6.4 - 0.14 * z * z ? trim(q, 0.1) : own(q, 0.02);
    return tag === 'rere' ? own(q, 0) : mail(q);
  },
});
const fore = (s) => () => ({
  K: 1.7, box: [s > 0 ? -4 : -7.6, s > 0 ? 7.6 : 4, -11, 3.2, -5, 4.6], blend: 0.4, core: MAIL[0],
  shapes: [
    loft('mail', 'y', [[-9.4, 0, 0, 1.6, 1.8, 1.7], [-5, 0, 0, 2.3, 2.4, 2.3], [0, 0, 0, 2.3, 2.3, 2.4], [1.6, 0, 0, 1.8, 1.8, 1.9]]),
    loft('plate', 'y', [[-10.2, 0, 0, 3.4, 3.4, 3.4], [-8.2, 0, 0, 2.4, 2.5, 2.4], [-4.6, 0, 0, 3, 3.1, 3], [-1.8, 0, 0, 3, 3.1, 3]], H), hoop('band', [0, -9.9, 0], 3.3, 0.45, 'y', H), hoop('band', [0, -1.9, 0], 3, 0.46, 'y', H),
    ell('cop', [0, 0.3, -0.7], [3, 2.6, 2.8], H),
    // A fan of steel, at the bend of it.
    { tag: 'fan', hard: true, d: (x, y, z) => { const [u, v] = [s * x - 2, y - 0.2]; const r = hypot(u, v); const a = atan2(v, u); return max(abs(z + 0.4 + 0.1 * u) - 0.45, r - 4.4 - 0.5 * abs(cos(a * 4)), -u); } },
    ...(s > 0 ? [] : [shelf([-3, -4.2, 0.6], 2.2, -0.9, 0.3), shelf([-3, -6.6, -0.2], 1.8, -0.9, -0.3), path('root', [[-0.6, -3, 2.4], [0.8, -6, 2.8], [-0.4, -9, 3], [0.6, -11, 2.8]], 0.5, 0.3, H)]),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, tag } = q;
    const [own, trim] = sideOf(s);
    if (tag === 'shelf') return shelfC(q);
    if (tag === 'root') return STALK[3];
    if (tag === 'band') return trim(q, 0);
    if (tag === 'fan') { const r = hypot(s * x - 2, y - 0.2); return r > 3.9 ? trim(q, 0.1) : wave(atan2(y - 0.2, s * x - 2) * 4, PI) > 0.4 ? GREEN[0] : own(q, 0.08); }
    return tag === 'mail' ? mail(q) : own(q, tag === 'cop' ? 0.1 : 0);
  },
});
const glove = (s) => (q) => { if (q.d > 0) return 0; const [own, trim] = sideOf(s); return q.tag === 'root' ? (q.shape.along(q.x, q.y, q.z) > 0.8 ? SPORE[2] : STALK[3]) : q.tag === 'finger' ? ((q.shape.along ? q.shape.along(q.x, q.y, q.z) * 3.4 : 0) % 1 < 0.2 ? GREEN[0] : own(q, 0.12)) : wave(q.y, 1.3) < 0.13 ? GREEN[0] : own(q, 0.02); };
const HAND = { K: 2.1, blend: 0.4, core: MAIL[0] };
const handR = () => ({ ...HAND, box: [-3.4, 3.4, -3.2, 2.9, -3.4, 3.4], shapes: fist(1, 1.18), paint: glove(1) });
/** It hangs open, and something has found the way out at the ends of the fingers. */
const handL = () => ({
  ...HAND, box: [-3.6, 3.6, -9.4, 2.7, -3.6, 3.8], paint: glove(-1),
  shapes: [...palm(-1, 1.18), ...[[-1.27, -7, 0.4], [-0.42, -8.8, -0.3], [0.42, -7.6, 0.5], [1.25, -6.6, -0.2]].map(([z, low, k]) => path('root', [[0.5, -3.6, z], [0.7 + 0.4 * k, (low - 3.6) / 2, z * 1.2], [0.5 - k, low, z * 1.3 + 0.3 * k]], 0.42, 0.18, H))],
});
const CUISSE = loft('cuisse', 'y', [[-12.4, 0, 0.1, 2.3, 2.5, 2.2], [-6, 0, 0.1, 2.9, 3.2, 2.9], [-1, 0, 0, 3.4, 3.6, 3.6]]);
const thigh = (s) => () => ({
  K: 1.45, box: [-4.8, 4.8, -13.8, 2.8, -4.6, 5], blend: 0.7, core: MAIL[0],
  shapes: [...thighOf('mail', s, 1.08).map((o) => ({ ...o, d: (x, y, z) => o.d(x, y / 1.06, z) })), { tag: 'cuisse', hard: true, d: (x, y, z) => max(abs(CUISSE.d(x, y, z) - 0.5) - 0.46, y + 2.4 - s * x * 0.2, -12 - y, -z - 2.4) }],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'cuisse' ? (q.y < -11.1 || q.y > -3.4 + s * q.x * 0.2 ? dull(q, -0.1) : abs(q.x) < 0.3 ? DULL[4] : plate(q, 0.02)) : mail(q)),
});
const shin = (s) => () => ({
  K: 1.6, box: [s > 0 ? -4 : -7, s > 0 ? 7 : 4, -11.9, 4.4, -4, 5.4], blend: 0.5, core: MAIL[0],
  shapes: [
    loft('plate', 'y', [[-11.6, 0, 0, 1.9, 2, 2.1], [-9, 0, 0, 2, 2, 2.3], [-4.2, 0, -0.1, 2.8, 2.7, 3.1], [-1, 0, 0, 2.7, 2.8, 2.8], [1.4, 0, 0, 2.1, 2.3, 2.1]]),
    { tag: 'keel', hard: true, d: (x, y, z) => max(abs(x) - 0.55, abs(z - 2.7 - 0.05 * y) - 0.6, y + 2.2, -10.8 - y) }, hoop('band', [0, -10.9, 0], 2.15, 0.48, 'y', H),
    ell('cop', [0, 0.5, 1.5], [3.1, 2.9, 2.5], H),
    { tag: 'fan', hard: true, d: (x, y, z) => { const [u, v] = [s * x - 2.2, y - 0.4]; const r = hypot(u, v); const a = atan2(v, u); return max(abs(z - 0.9 + 0.16 * u) - 0.45, r - 3.3 - 0.5 * abs(cos(a * 4)), -u); } },
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'keel') return DULL[4];
    if (tag === 'band') return dull(q, -0.04);
    if (tag === 'fan') return hypot(s * x - 2.2, y - 0.4) > 2.9 ? dull(q, 0.08) : plate(q, 0.06);
    if (tag === 'cop') return z > 1 && abs(hypot(x, y - 0.5) - 2) < 0.3 ? DULL[4] : plate(q, 0.12);
    return plate(q, 0.02);
  },
});
const SOLE = BRANNOCH_BONES.sole;
const foot = (s) => () => ({
  K: 1.75, box: [-3.4, 3.4, -SOLE, 2.4, -4.2, 9.6], blend: 0.4, core: MAIL[0],
  shapes: [
    path('plate', [[0, 1.4, 0], [0, -0.6, 0]], 1.95, 2.05), loft('plate', 'z', [[-2.8, 0, -1.2, 1.5, 1.3, 1.5], [-0.4, 0, -0.7, 2, 1.8, 2], [2.4, s * 0.1, -1, 2.3, 1.5, 1.7], [5, s * 0.2, -1.4, 2.1, 1, 1.3], [7.4, s * 0.1, -1.7, 1.1, 0.7, 1], [9.2, 0, -1.9, 0.4, 0.4, 0.6]]),
    { tag: 'sole', hard: true, d: (x, y, z) => max(abs(y + SOLE - 0.35) - 0.36, hypot((x - s * 0.1) / 2.1, (z - 2) / 5) * 2 - 2) }, hoop('band', [0, 1, 0], 2, 0.42, 'y', H),
    { tag: 'spur', hard: true, d: (x, y, z) => max(abs(x) - 0.35, abs(y + 0.8) - 0.5, z + 2.2, -4 - z) },
  ].map((o) => cut(o, (x, y) => -SOLE - y)),
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'band' || q.tag === 'spur' ? dull(q, 0) : q.tag === 'sole' ? GREEN[0] : wave(q.z, 1.5) < 0.12 ? GREEN[0] : plate(q, 0.04)),
});

/* ------------------------------------------------------------ his sword, and her veil ------------------------------------------------------------ */

/** Along it from the middle of his fist: the end of the pommel, where the blade begins, its point; how broad. */
export const SWORD = { butt: -11, root: 6.6, tip: 47, wide: 2.7 };
const edgeOf = (y) => (SWORD.wide - 1 * clamp01((y - SWORD.root) / 36)) * clamp01((SWORD.tip - y) / 7) ** 0.8;
const sword = () => ({
  K: 1.95, box: [-1.8, 1.8, SWORD.butt - 0.6, SWORD.tip + 0.6, -9.4, 9.4], blend: 0.05, core: CLEAN[1],
  shapes: [
    { tag: 'blade', hard: true, d: (x, y, z) => { const w = edgeOf(y) - abs(z); return max(abs(x) - 0.2 - 0.62 * clamp01(w / 1.5), -w, SWORD.root - 1.6 - y); } },
    { tag: 'grip', hard: true, d: (x, y, z) => max(hypot(x, z * 0.86) - 1.05 - 0.1 * sin(y * 0.8), abs(y + 1.6) - 6.6) },
    // A straight guard, and a lily at each end of it.
    ...[-1, 1].flatMap((k) => [path('guard', [[0, 5.6, 0], [0, 5.8, k * 7.4]], 0.95, 0.7, H), path('guard', [[0, 5.8, k * 6.8], [0, 7.6, k * 8.6]], 0.6, 0.2, H), path('guard', [[0, 5.8, k * 6.8], [0, 4, k * 8.6]], 0.6, 0.2, H), ell('guard', [0, 5.8, k * 8.4], [0.6, 0.7, 1], H)]),
    ell('boss', [0, 5.7, 0], [1.5, 1.5, 1.7], H), ell('pommel', [0, -9.6, 0], [1.2, 2.1, 2.1], H),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { y, z, tag } = q;
    if (tag === 'pommel') { const r = hypot(y + 9.6, z); return r < 0.9 ? VEIL[3] : r < 1.3 ? INDIGO[2] : silver(q, 0.06); }
    if (tag === 'guard' || tag === 'boss') return silver(q, 0.12);
    if (tag === 'grip') return wave(y + atan2(q.x, z) * 0.2, 1.25) < 0.14 ? SILVER[3] : cloth(INDIGO, q, 0.06);
    // It is the one thing about him that is still looked after.
    const w = edgeOf(y) - abs(z);
    return w < 0.7 ? CLEAN[6] : abs(z) < 0.45 && y < SWORD.tip - 14 ? CLEAN[1] : CLEAN[z > 0 ? 4 : 3];
  },
});
/** The end of it, that hangs: from the knot down, and the piece below that. */
export const TAIL = 7.4;
const tail = (low, n) => () => ({
  K: 1.8, box: [-0.9, 0.9, low - 0.4, 0.8, -3.4, 3.4], blend: 0.1, core: VEIL[1],
  shapes: [{ tag: 'silk', hard: true, d: (x, y, z) => { const v = y / low; const w = (n ? 2.2 + 0.5 * v : 1.2 + 1 * v) + 0.1; return max(abs(x - 0.36 * sin(z * 1.5 + v * 2 + n)) - 0.36, abs(z) - w, y - 0.4, low + (n ? 1.2 * abs(z) : 0) - y); } }],
  paint(q) { if (q.d > 0) return 0; const up = q.y - low - 1.2 * abs(q.z); return n && up < 1.1 && up > 0.3 ? 0x5aa05a : toneAt(VEIL, lit(q, 0.18 + 0.12 * sin(q.z * 1.5 + n))); },
});

/* ------------------------------------------------------------ what is in there ------------------------------------------------------------ */

/** Its head: it looks along +z, and its back is up. */
const maw = () => ({
  K: 2.2, box: [-4.4, 4.4, -2.8, 3, -2.8, 7], blend: 0.5, core: CHITIN[1],
  shapes: [
    ell('shield', [0, 0.5, 1.2], [3, 1.6, 2.8]), ell('shield', [0, 0.2, -1.2], [2.4, 1.4, 1.7]), ell('mouth', [0, -1, 2.4], [1.7, 1, 1.6]),
    ...both((s) => [
      path('fang', [[s * 2.4, -0.7, 0.6], [s * 3.5, -1.1, 2.9], [s * 2.6, -1.4, 5], [s * 0.7, -1.7, 6.2]], 0.95, 0.2, H),
      ell('eye', [s * 1.35, 1.15, 3], [0.86, 0.8, 0.8], H), ell('eye', [s * 2.35, 1.2, 1.8], [0.56, 0.6, 0.62], H), ell('eye', [s * 0.62, 1.95, 2.5], [0.46, 0.46, 0.46], H),
    ]),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'eye') return EYE[q.nz > 0.2 || q.ny > 0.6 ? 0 : 1];
    if (q.tag === 'fang') return q.shape.along(q.x, q.y, q.z) > 0.72 ? 0xf6e6ff : chitin(q, 0.2);
    if (q.tag === 'mouth') return wave(q.x, 1) < 0.2 ? SPORE[1] : VIOLET[2];
    return q.z < -1.2 ? CHITIN[4] : chitin(q, 0.08);
  },
});
/** One of its links, its head along +z and its back up: so long. */
export const LINK = 2.7;
const link = () => ({
  K: 2, box: [-3.9, 3.9, -1.9, 2, -1.8, 1.9], blend: 0.3, core: CHITIN[1],
  shapes: [ell('back', [0, 0.35, 0], [3.1, 1.35, 1.8], H), ell('belly', [0, -0.5, 0], [2.4, 1.2, 1.4], H), pair(ell('hip', [3, -0.3, 0.1], [0.85, 0.85, 0.9], H))],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'belly') return abs(q.x) < 0.95 && abs(q.z) < 0.8 ? SPORE[abs(q.x) < 0.5 ? 1 : 2] : VIOLET[abs(q.x) > 1.9 ? 1 : 3];
    return q.tag === 'hip' ? VIOLET[4] : q.z < -1 ? CHITIN[5] : chitin(q, 0.12);
  },
});
/** A leg of it in two lengths, each up along y from its joint. */
export const LIMB = { up: 9, low: 12.4 };
const limbA = () => ({
  K: 1.8, box: [-1.6, 1.6, -0.9, LIMB.up + 0.9, -1.6, 2.4], blend: 0.3, core: CHITIN[1],
  shapes: [path('limb', [[0, 0, 0], [0, LIMB.up * 0.5, 0.4], [0, LIMB.up, 0]], 0.86, 0.72, H), ell('joint', [0, LIMB.up, 0], [1, 0.9, 1], H), path('spine', [[0, 5.4, 0.8], [0, 6.6, 2.2]], 0.4, 0.14, H)],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'joint' ? VIOLET[5] : q.tag === 'spine' ? 0xf0d8ff : chitin(q, 0.24)),
});
const limbB = () => ({
  K: 1.8, box: [-1.4, 1.4, -0.7, LIMB.low + 0.2, -1.5, 2.6], blend: 0.3, core: CHITIN[1],
  shapes: [path('limb', [[0, 0, 0], [0, LIMB.low * 0.4, 0.9], [0, LIMB.low * 0.78, 0.6], [0, LIMB.low, 0]], 0.76, 0.16, H), path('spine', [[0, 3.4, 1.1], [0, 4.4, 2.3]], 0.36, 0.14, H)],
  paint(q) { if (q.d > 0) return 0; const t = q.y / LIMB.low; return q.tag === 'spine' ? 0xf0d8ff : t > 0.8 ? 0xf6e6ff : t > 0.68 ? VIOLET[4] : t > 0.36 && t < 0.42 ? VIOLET[4] : chitin(q, 0.2); },
});
/** What it feels with: from its brow out; and on from there. */
export const FEELER = 6;
const feeler = (n) => () => ({
  K: 1.9, box: [-0.9, 0.9, -0.9, FEELER + 0.4, -0.9, 0.9], blend: 0.1, core: CHITIN[2],
  shapes: [path('feeler', [[0, 0, 0], [0, FEELER, 0]], n ? 0.42 : 0.55, n ? 0.18 : 0.42, H)],
  paint: (q) => (q.d > 0 ? 0 : wave(q.y, 1.5) < 0.2 ? CHITIN[2] : n ? VIOLET[5] : VIOLET[4]),
});
/** One of its young: fat, and blind, and there is something alight in it. */
const larva = () => ({
  K: 1.7, box: [-4.6, 4.6, -4, 4.6, -8, 8.6], blend: 0.9, core: STALK[2],
  shapes: [
    ...[[-6, 2.2], [-3.4, 3.5], [-0.4, 4], [2.8, 3.7], [5.2, 2.8]].map(([z, r], i) => ({ ...ell('ring', [0, 0.36 * sin(i * 1.4), z], [r, r * 0.94, 2.1]), i })), ell('face', [0, 0, 7], [1.7, 1.6, 1.3], H),
    ...both((s) => [path('jaw', [[s * 0.9, -0.5, 7.6], [s * 0.5, -0.9, 8.4]], 0.4, 0.16, H), ...[-2, 0.8, 3.6].map((z) => path('foot', [[s * 1.9, -2.7, z], [s * 2.5, -3.7, z + 0.4]], 0.5, 0.2, H))]),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'face' || q.tag === 'jaw') return chitin(q, 0.2);
    if (q.tag === 'foot') return VIOLET[2];
    if (abs(abs(atan2(q.x, q.y)) - 1.5) < 0.24 && abs(wrap(q.z + 1.6, 3.1) - 1.55) < 0.8) return SPORE[1];
    return q.crease > 0.5 ? VIOLET[4] : toneAt(STALK, lit(q, 0.26));
  },
});
/** What he sends along the floor: so much of it, twisted, along +z. */
export const STRAND = 8;
const strand = () => ({
  K: 1.5, box: [-2.6, 2.6, -1.8, 3.2, -0.6, STRAND + 0.6], blend: 0.2, core: STALK[1],
  shapes: [
    ...[0, 1, 2].map((k) => ({ tag: 'root', hard: true, k, d: (x, y, z) => { const a = (z / STRAND) * TAU + (k * TAU) / 3; return max(hypot(x - 0.95 * sin(a), y - 0.95 * cos(a)) * 0.88 - 0.68, -z, z - STRAND); } })),
    path('thorn', [[0.8, 1, 2.4], [1.7, 2.8, 3.2]], 0.5, 0.14, H), path('thorn', [[-0.8, 1, 6], [-1.9, 2.4, 6.6]], 0.46, 0.14, H), ell('node', [0, 0.4, STRAND * 0.5], [1.5, 1.5, 0.9], H),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'node' ? SPORE[1] : q.tag === 'thorn' ? VIOLET[5] : q.shape.k === 0 ? toneAt(STALK, lit(q, -0.1)) : toneAt(VIOLET, lit(q, -0.12))),
});

/* ------------------------------------------------------------ all of him ------------------------------------------------------------ */

const ONCE = { chest, hips, skirts, cloak, head, visor, plume, handR, handL, sword, tailA: tail(-TAIL, 0), tailB: tail(-8, 1), capA, capB, capC, capD, maw, link, limbA, limbB, feelerA: feeler(0), feelerB: feeler(1), larva, strand };
const SIDES = { leaf, arm, fore, thigh, shin, foot };
let form = null;
export function brannochForm() {
  return (form ||= joinForms([], BRANNOCH_U, [
    ...Object.entries(ONCE).map(([k, make]) => [k, () => carveForm(make())]),
    ...Object.entries(SIDES).flatMap(([k, make]) => [1, -1].map((s) => [`${k}${s > 0 ? 'R' : 'L'}`, () => carveForm(make(s)())])),
  ]));
}
