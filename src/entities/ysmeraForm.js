import { both, carveForm, clamp01, ell, hoop, horn, joinForms, less, loft, pair, path, table, toneAt, vnoise } from './giantForm.js';
import { cut, lit, worked } from './manForm.js';
import { LIGHT, orb, SILK, silkC, SILVER, silverC, VIOLET, wave } from './olethaForm.js';

/**
 * Ysmera, the Loom-Mother, carved in pieces. A spider as big as the temple she hangs over, black, with silver run into every seam of
 * her. On the front of her is a woman's face, white, and as still as a mask; and it is a mask, and it is cracked from the brow to the
 * chin, and it opens. Seven spindles stand round it for a crown. On her back she carries her loom: five ribs a side, that were
 * something else's, and two beams, and the cloth she is at, that comes down behind her like a train. There is one row of it to do.
 *
 * One unit is 0.05 m (the game makes her more than three times as big); +z is the way she faces. A leg is three bones, each carved out
 * along +x with its back up, and so are the two short arms at her mouth, that have a woman's hands of silver.
 */
const { abs, atan2, cos, floor, hypot, max, min, PI, sin, sqrt } = Math;
export const YS_U = 0.05;
const K = 2;
const H = { hard: true };

/** Where the pieces hang, in units: over the ground for the body, and from what each hangs on for the rest. */
export const YS = {
  body: [0, 29, 2], head: [0, 2.6, 11], belly: [0, 1.6, -10.5],
  /** Her mask: where the two halves of it are hung; and her two fangs, from her head. */
  hinge: [5.9, 0, 4.4], fang: [2.5, -7, 4.6], mouth: [0, -1.5, 9],
  palm: { hip: [5.4, -6.4, 5], upper: 9.4, fore: 9.4, hand: 6.4 },
  /** Her legs, from the front: where each comes out of her body; and where it stands, from the middle of her. */
  hips: [[7.6, -1.6, 7.4], [9, -1.8, 2.6], [9, -1.8, -2.6], [7.6, -1.6, -7.4]], feet: [[27, 41], [42, 20], [43, -9], [30, -37]],
  femur: 28, tibia: 31, claw: 25, blade: 31,
  /** Her loom, from her belly: how high the cloth is, how far it goes either way, from where and to where, and how far the row is out. */
  loom: [0, 0, 0], cloth: { y: 18.4, half: 10.4, front: -5.4, row: -12.6, back: -30 }, train: 15, spin: [0, -1.6, -36.4],
  /** Her eggs, and what is on the under side of her. */
  eggs: [[10.6, -4.4, -11], [12, -5.6, -18.4], [9.6, -6, -25.4]], egg: 3.3,
};

/* ------------------------------------------------------------ paint ------------------------------------------------------------ */

const SHELL = [0x08060e, 0x130e1e, 0x211934, 0x352a50, 0x544774, 0x8478a8];
const MASK = [0x6e6488, 0x9c92b2, 0xc6bcd2, 0xe4dce8, 0xf8f4fa];
const BONE = [0x4a3e4c, 0x7e6e74, 0xb2a29c, 0xdccfc0, 0xf6efe2];
const AMBER = [0x7a3c10, 0xb8681c, 0xe8a43c];
/** The thread that is on the spindles of her crown. */
const GOLD = [0x3a2010, 0x5e3614, 0x86561e, 0xac7a30, 0xd2a452];
const shellC = (q, more = 0) => toneAt(SHELL, lit(q, more, { base: 0.36, top: 0.36, front: 0.08, fold: 0.42, mottle: 0.12, size: 3.2 }));
const maskC = (q, more = 0) => toneAt(MASK, lit(q, more, { base: 0.62, top: 0.12, front: 0.2, fold: 0.5, mottle: 0.05, size: 3 }));
const boneC = (q, more = 0) => toneAt(BONE, lit(q, more, { base: 0.5, top: 0.26, front: 0.06, fold: 0.4, mottle: 0.2, size: 1.6 }));
/** Silver that has been let into a seam: brightest where it faces up. */
const seam = (q) => SILVER[q.ny > 0.45 ? 4 : q.ny > -0.2 ? 3 : 2];
/** Eight points: how far (u, v) is inside a star `r` across, over 0 in it. */
const star = (u, v, r) => { const a = atan2(v, u); const d = hypot(u, v); return r * (0.34 + 0.66 * abs(cos(a * 2)) ** 5 + 0.2 * abs(sin(a * 2)) ** 7) - d; };

/* ------------------------------------------------------------ what her legs come out of ------------------------------------------------------------ */

const thorax = () => ({
  K, box: [-13, 13, -9, 8.6, -14, 14.6], blend: 1.6, core: SHELL[0],
  shapes: [
    // (Her shell is drawn in between one leg and the next.)
    worked(ell('shell', [0, 0, 0], [8.6, 6.4, 11.4]), (x, y, z) => -0.55 * clamp01(1 - wave((z + 5) / 10, 1) * 3.4) * clamp01(abs(x) / 4 - 0.5)),
    ell('shell', [0, 2.4, 4.6], [6, 4.8, 7]), path('shell', [[0, 1.4, 8], [0, 2.4, 13]], 5.4, 4.6), path('shell', [[0, 0.4, -9], [0, 1.4, -13]], 3.4, 2.6),
    ...YS.hips.map(([x, y, z]) => pair(ell('hip', [x, y, z], [3, 2.9, 2.5]))),
    ...[[2.2, -9, 5.4], [3.6, -5, 6.2], [4, 0.4, 6.8], [3.4, 6, 7]].map(([x, z, y]) => pair(horn('thorn', [x, y - 1.6, z], [0.5, 1, -0.5], 4.2, 0.8))),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'thorn') return silverC(q, -0.1);
    if (tag === 'hip') return q.crease > 0.5 ? seam(q) : shellC(q, 0.06);
    if (y < -5.4) return SHELL[1];
    if (y > 2) {
      // A web of silver, let into her back.
      const o = orb(x, z + 1, 10, 2.8);
      if (o.r < 1.3) return LIGHT[1];
      if (o.r < 10 && (o.spoke < 0.34 || (o.r > 2 && o.ring < 0.32))) return seam(q);
    }
    if (wave((z + 5) / 10, 1) < 0.09 && abs(x) > 2.4) return seam(q);
    return shellC(q);
  },
});

/* ------------------------------------------------------------ her head, and what is before it ------------------------------------------------------------ */

const FACE = [[-10.6, 0, 6.2, 1.5, 2.6, 2.6], [-9, 0, 6, 2.8, 3.5, 3], [-6, 0, 5.4, 4.5, 4.5, 4], [-2, 0, 4.8, 5.8, 5.4, 5], [2, 0, 4.4, 6.5, 5.6, 5], [6, 0, 4.2, 6.2, 5.2, 5], [9, 0, 4, 4.7, 4.2, 4], [11.2, 0, 3.8, 2.2, 2.6, 2.6]];
const ROWS = table(FACE);
/** How far out her face is, there. */
export function faceZ(x, y) {
  const [a, b, f] = ROWS.at(y);
  const g = (j) => a[j] + (b[j] - a[j]) * f;
  return g(2) + g(4) * sqrt(max(0.02, 1 - (x / g(3)) ** 2));
}
/** The crack: how far over it is, from the middle, at each height. */
const CRACK = [[-11, 0.9], [-9, 1.9], [-7.4, 1], [-5.6, 2.5], [-3.4, 2.1], [-1.4, 2.4], [0.4, 1.2], [3, 1.1], [4.4, 0.2], [6.4, 0.7], [7.6, -0.5], [9.4, 0.5], [11.4, -0.2]];
const crackAt = (y) => { for (let i = 1; i < CRACK.length; i++) if (y < CRACK[i][0]) { const [[a, u], [b, v]] = [CRACK[i - 1], CRACK[i]]; return u + (v - u) * clamp01((y - a) / (b - a)); } return 0.2; };
/** Her eight eyes, on her face: x to her left, y up, and how big. The two a woman has are the first of each four. */
export const EYES = [[2.75, 1.5, 1.05], [1.5, 5.5, 0.72], [4, 4.9, 0.66], [5.3, 2.8, 0.5]];
const half = (s) => () => ({
  K: 3, box: s > 0 ? [-1.2, 7.4, -11.8, 12.4, 3.6, 12.6] : [-7.4, 3.2, -11.8, 12.4, 3.6, 12.6], blend: 0.8, core: MASK[1], pivot: [YS.hinge[0] * s, YS.hinge[1], YS.hinge[2]],
  shapes: [
    loft('face', 'y', FACE),
    // Her nose, and her brow, and her cheeks, and her lips.
    path('face', [[0, 3.6, 9], [0, 0.6, 10.3], [0, -1.7, 11.3]], 0.6, 0.85), ell('face', [0, -2, 10.4], [1.35, 0.6, 0.9]),
    pair(path('face', [[0.9, 3.5, 9.4], [2.9, 4.1, 9], [5, 3.2, 7.4]], 0.55, 0.35)), pair(ell('face', [3.9, -1.6, 7.6], [1.9, 1.6, 1.8])),
    ell('lip', [0, -4.5, 9.4], [1.8, 0.62, 1.2]), ell('lip', [0, -5.5, 9.2], [1.4, 0.7, 1.2]), ell('face', [0, -8.6, 8.4], [1.7, 1.5, 1.3]),
  ].map((o) => cut(less(o, { d: (x, y, z) => INNER.d(x, y, z + 0.9) }, ...(o.tag === 'face' ? SOCKETS : [])), (x, y, z) => max(4 - z, 0.16 - (x - crackAt(y)) * s))),
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    // The crack, and where others go off from it.
    const off = abs(x - crackAt(y));
    if (off < 0.42) return VIOLET[0];
    if (off < 3.4 && ((abs(y - 7.6 + (x - 0.2) * 0.55) < 0.2 && x < 0) || (abs(y + 3.4 - (x - 2) * 0.7) < 0.2 && x > 2) || (abs(y - 2.9 - (x - 1) * 0.9) < 0.2 && x > 1 && x < 2.6))) return VIOLET[1];
    if (z < faceZ(x, y) - 2.2 && abs(x) < 5.6) return MASK[0];
    if (tag === 'lip') return abs(y + 4.98) < 0.26 ? VIOLET[0] : toneAt([0x3a1238, 0x641e58, 0x92347c, 0xb8569a], lit(q, 0.02));
    const u = abs(x);
    for (const [i, [ex, ey, r]] of EYES.entries()) {
      const d = hypot((u - ex) / (i ? 1 : 1.5), (y - ey) * (i ? 1 : 1.25));
      if (d < r + 0.3) return VIOLET[0];
      if (d < r + 0.62) return MASK[1];
    }
    // The corners of the two that are a woman's, drawn out; her brows; what has run down from under them, and dried; and a mark on her forehead.
    if (u > 4 && u < 5.8 && abs(y - 1.4 - (u - 4) * 0.42) < 0.24) return VIOLET[0];
    if (y > 2.8 && y < 5 && u > 1 && u < 5 && abs(y - 3.3 - 0.7 * sin((u - 1) * 0.8)) < 0.26) return VIOLET[1];
    if (y < 0.4 && y > -7.6 && abs(u - 2.9 - 0.1 * (0.6 - y)) < 0.2) return VIOLET[3];
    if (star(x + 0.2, y - 9, 1.7) > 0) return LIGHT[2];
    if (hypot(u - 3.9, y + 1.8) < 1.5) return toneAt([0xb090b8, 0xd4b4d0, 0xecd2e2], lit(q));
    return maskC(q);
  },
});
const INNER = loft('in', 'y', FACE.map(([y, x, z, a, b, c]) => [y * 0.94, x, z, a - 0.7, b - 0.35, c - 0.3]));
const SOCKETS = both((s) => EYES.map(([x, y, r], i) => ell('eye', [s * x, y, faceZ(x, y) + 0.35], [r * (i ? 1 : 1.5), r * (i ? 1 : 0.8), 0.8])));

/** Seven spindles, round the top of it. */
export const CROWN = Array.from({ length: 7 }, (_, i) => ((i - 3) / 3) * 1.26);
const [NEAR, FAR] = [6.6, 23.5];
const head = () => {
  const out = (a, r, z) => [sin(a) * r * 0.94, 1.4 + cos(a) * r, z];
  const long = (i) => FAR - 1.5 * abs(i - 3);
  return {
    K, box: [-24, 24, -11.4, 26.4, -9, 9.6], blend: 1.2, core: SHELL[0],
    shapes: [
      // What is behind the mask is a hole, with a light at the back of it.
      less(ell('shell', [0, 0.2, 0], [8, 9.6, 7]), ell('hole', [0, -1.4, 7.4], [5.4, 7.4, 6.6])), ell('throat', [0, -2, 0.9], [4.2, 5.8, 1.9], H),
      { tag: 'rim', hard: true, d(x, y, z) { const [a, b] = [x / 7.1, (y - 0.2) / 11]; const r = hypot(a, b) || 1e-6; return hypot((r - 1) * min(7.1, 11) , z - 3.9) - 1.05; } },
      path('shell', [[0, 1, -3], [0, 0, -7.6]], 6, 4.4), pair(ell('jowl', [4.4, -6.6, 3], [2.7, 3, 3.2])),
      ...both((s) => [0, 1, 2, 3].map((i) => horn('tooth', [s * (4.6 - 0.2 * i * i), -1 - i * 1.7, 5.4], [-s, -0.1, 0.5], 2.3, 0.55))),
      ...CROWN.flatMap((a, i) => [
        path('spindle', [out(a, NEAR, -0.4), out(a, long(i), -3.6)], 1.05, 0.42, H), path('wool', [out(a, NEAR + 4.6, -1.6), out(a, NEAR + 7, -1.9), out(a, NEAR + 9.6, -2.3)], 1.75, 1.2), ell('whorl', out(a, NEAR + 3.2, -1), [1.9, 1.9, 1.2], H),
        ell('tip', out(a, long(i), -3.6), [0.85, 0.85, 0.85], H),
      ]),
      // And the thread that goes from one to the next.
      ...CROWN.slice(1).flatMap((b, i) => [[3.4, -1], [7, -1.9], [11, -2.8]].map(([r, z]) => path('strand', [out(CROWN[i], NEAR + r, z), out((CROWN[i] + b) / 2, NEAR + r - 1.6, z), out(b, NEAR + r, z)], 0.34, 0.34, H))),
    ],
    paint(q) {
      if (q.d > 0) return 0;
      const { x, y, z, tag } = q;
      if (tag === 'throat') { const w = hypot(x, (y + 2) * 0.74); return LIGHT[w < 1.3 ? 0 : w < 2.3 ? 1 : w < 3.3 ? 2 : 3]; }
      if (tag === 'rim') return wave(atan2(x, y) / (2 * PI), 28) < 0.3 ? SILVER[1] : silverC(q, 0.12);
      if (tag === 'tooth') return z > 6 ? SILVER[4] : BONE[2];
      if (tag === 'spindle') return silverC(q, 0.14);
      if (tag === 'whorl') return hypot(q.nx, q.ny) < 0.5 ? VIOLET[3] : silverC(q, 0.14);
      if (tag === 'wool') { const w = wave(hypot(x / 0.94, y - 1.4) / 1.1); return w < 0.24 ? GOLD[0] : toneAt(GOLD, lit(q, -0.04)); }
      if (tag === 'tip') return LIGHT[1];
      if (tag === 'strand') return SILK[5];
      if (z > 2 && hypot(x / 5.6, (y + 1.4) / 7.6) < 1) return VIOLET[0];
      if (tag === 'jowl') return shellC(q, 0.04);
      const o = orb(x, y - 1, 12, 3);
      return z < 1 && o.r > 3 && (o.spoke < 0.3 || o.ring < 0.3) ? seam(q) : shellC(q);
    },
  };
};
const fang = () => ({
  K: 2.4, box: [-2.8, 2.8, -15.4, 2.4, -2.6, 6.6], blend: 0.6, core: SHELL[0],
  shapes: [
    path('shell', [[0, 0, 0], [0.5, -3, 2.2], [0.3, -6.4, 3.2]], 2.2, 1.7), hoop('ring', [0.3, -6.8, 3.3], 1.25, 0.6, 'y', H),
    path('fang', [[0.2, -6.6, 3.2], [0.2, -9.4, 4], [-0.2, -12.2, 3], [-0.9, -14.6, 0.8]], 1.35, 0.2, { hard: true, pow: 1.2 }),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'ring') return silverC(q, 0.2);
    if (q.tag === 'fang') { const k = q.shape.along(q.x, q.y, q.z); return k > 0.84 ? LIGHT[1] : k > 0.7 ? LIGHT[2] : toneAt(MASK, 0.34 + k * 0.7 + q.nz * 0.16); }
    return abs(q.x - 0.3) < 0.4 && q.z > 2.6 ? seam(q) : shellC(q, 0.06);
  },
});

/* ------------------------------------------------------------ her legs, and the two arms at her mouth ------------------------------------------------------------ */

/** One bone of a leg, out along +x to `len`: `r0` thick there and `r1` here, bowed up by `lift`; and how many thorns it has. */
const bone = (len, r0, r1, lift, thorns, rings) => () => ({
  K, box: [-3.6, len + 1.8, -4, 6.2, -4, 4], blend: 0.5, core: SHELL[0],
  shapes: [
    path('shell', [[0, 0, 0], [len * 0.32, lift, 0], [len * 0.7, lift * 0.7, 0], [len, 0, 0]], r0, r1), ell('joint', [0, 0, 0], [r0 + 0.5, r0 + 0.5, r0 + 0.3], H),
    ...rings.map((k) => hoop('ring', [len * k, lift * 4 * k * (1 - k), 0], r0 + (r1 - r0) * k, 0.5, 'x', H)),
    ...Array.from({ length: thorns }, (_, i) => { const s = i % 2 ? 1 : -1; return horn('thorn', [len * (0.2 + (0.72 * i) / thorns), r1 * 0.8 + lift * 0.5, s * 0.6], [0.9, 1, s * 0.6], 3, 0.5); }),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, tag } = q;
    if (tag === 'ring') return silverC(q, 0.2);
    if (tag === 'thorn') return SHELL[4];
    if (tag === 'joint') return abs(q.nz) > 0.86 ? LIGHT[2] : silverC(q, -0.06);
    // A thread of silver, all down the outside of it.
    if (abs(q.nz) > 0.7 && abs(q.y - lift * 4 * (x / len) * (1 - x / len) - 0.3) < 0.26) return SILVER[2];
    return shellC(q, 0.05);
  },
});
/** The last of one: silver from half way, and it ends in nothing. */
const claw = () => ({
  K: 2.2, box: [-2.4, YS.claw + 0.2, -2.4, 3.4, -2.4, 2.4], blend: 0.3, core: SHELL[0],
  shapes: [
    path('shell', [[0, 0, 0], [YS.claw * 0.4, 0.8, 0], [YS.claw - 0.5, 0, 0]], 1.5, 0.2, H), ell('joint', [0, 0, 0], [1.9, 1.9, 1.8], H), hoop('ring', [YS.claw * 0.36, 0.75, 0], 1.1, 0.45, 'x', H),
    horn('thorn', [5, 1.2, 0.4], [0.8, 1, 0.4], 2.4, 0.4),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'joint') return abs(q.nz) > 0.86 ? LIGHT[2] : silverC(q, -0.06);
    if (q.tag !== 'shell' || q.x > YS.claw * 0.36) return silverC(q, 0.2);
    return shellC(q, 0.05);
  },
});
/** The last of the two in front: a scythe of silver, with its edge beneath. */
const blade = () => {
  const L = YS.blade;
  const back = (x) => 4.4 * sin(clamp01(x / L) ** 0.8 * PI) * 0.9;
  const deep = (x) => (x < 3 ? 1.6 : 4.6 * clamp01((x - 3) / 5) ** 0.6 * (1 - clamp01(x / L) ** 2.4) + 0.3);
  return {
    K: 2.4, box: [-2.4, L + 0.2, -3, 6, -2.2, 2.2], blend: 0.2, core: SILVER[1],
    shapes: [
      { tag: 'blade', hard: true, d(x, y, z) { const [b, w] = [back(x), deep(x)]; const v = (b - y) / w; return max(abs(z) - 0.85 * (1 - 0.8 * clamp01(v)), y - b, b - w - y, -x, x - L + 0.3); } },
      path('spine', [[0, 0, 0], [L * 0.2, back(L * 0.2) - 0.2, 0], [L * 0.45, back(L * 0.45) - 0.2, 0], [L * 0.72, back(L * 0.72) - 0.2, 0], [L * 0.94, back(L * 0.94) - 0.2, 0]], 1.35, 0.4, H), ell('joint', [0, 0, 0], [2, 2, 1.9], H),
    ],
    paint(q) {
      if (q.d > 0) return 0;
      const { x, y, tag } = q;
      if (tag === 'joint') return abs(q.nz) > 0.86 ? LIGHT[2] : silverC(q, -0.06);
      if (tag === 'spine') return wave(x, 1 / 3) < 0.2 ? SILVER[2] : x < L * 0.3 ? shellC(q, 0.1) : silverC(q, -0.08);
      const v = (back(x) - y) / deep(x);
      if (v > 0.84) return LIGHT[1];
      return v > 0.66 ? SILVER[4] : wave((x - y) / 4) < 0.14 ? SILVER[1] : SILVER[3];
    },
  };
};
const palm = (len, r0, r1) => () => ({
  K: 2.4, box: [-2.4, len + 1.4, -2.4, 2.8, -2.4, 2.4], blend: 0.4, core: SHELL[0],
  shapes: [path('shell', [[0, 0, 0], [len * 0.4, 0.6, 0], [len, 0, 0]], r0, r1, H), ell('joint', [0, 0, 0], [r0 + 0.35, r0 + 0.35, r0 + 0.35], H), hoop('joint', [len - 0.8, 0.1, 0], r1 + 0.1, 0.4, 'x', H)],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'joint' ? silverC(q, 0.1) : abs(q.nz) > 0.5 && abs(q.y - 0.3) < 0.3 ? seam(q) : shellC(q, 0.08)),
});
/** A woman's hand, long, of silver, its fingers out along +x and its thumb up. */
const hand = () => ({
  K: 2.6, box: [-1.6, YS.palm.hand + 0.4, -2.2, 2.9, -2, 2], blend: 0.4, core: SILVER[1],
  shapes: [
    ell('hand', [0.9, 0, 0], [1.7, 0.75, 1.25]), path('hand', [[0.4, 0.4, 0.4], [1.8, 1.5, 0.9], [3.2, 1.9, 0.9]], 0.5, 0.22),
    ...[-0.95, -0.32, 0.32, 0.95].map((z, i) => path('hand', [[1.8, 0, z], [3.8 - 0.3 * abs(i - 1.5), 0.45, z * 1.5], [YS.palm.hand - 0.5 * abs(i - 1.5), -0.7, z * 1.7]], 0.46, 0.18, H)),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.x > YS.palm.hand - 1.6 ? SILVER[4] : silverC(q, 0.14)),
});

/* ------------------------------------------------------------ the rest of her, and what is on it ------------------------------------------------------------ */

const BELLY = [[-36, 0, 0.4, 2, 2, 2.2], [-33, 0, 1.2, 5.6, 5, 5.2], [-28, 0, 2, 10.6, 8.8, 8.6], [-21, 0, 2.6, 13.4, 10.8, 10.4], [-14, 0, 2.4, 12.6, 10.6, 9.6], [-8, 0, 1.6, 9.2, 8, 7.2], [-3, 0, 0.6, 4.8, 4.4, 4.2], [0.6, 0, 0, 2.4, 2.4, 2.4]];
/** The seams of it go back in a point, one behind another. */
const chevron = (x, z) => (z + 40 - abs(x) * 0.55) / 6.4;
const belly = () => ({
  K, box: [-15, 15, -10, 15, -38.6, 2], blend: 1.2, core: SHELL[0],
  shapes: [
    worked(loft('shell', 'z', BELLY), (x, y, z) => (y > -4 ? -0.6 * clamp01(1 - wave(chevron(x, z) + 0.5, 1) * 5) : 0)),
    ...both((s) => [[2, -2.2, -35.6, 3.6], [3.4, 0.6, -34.6, 2.8]].map(([x, y, z, len]) => horn('spin', [s * x, y, z], [s * 0.3, -0.3, -1], len, 1.2))), horn('spin', [0, -3.4, -35], [0, -0.4, -1], 3, 1.1),
    // The ribs of the loom go down into her here.
    ...both((s) => RIBS.map((z) => ell('root', [s * ribX(z), 6.4, z], [2, 2.4, 1.7]))),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'spin') return z < -37.4 ? LIGHT[1] : silverC(q, 0.1);
    if (tag === 'root') return q.crease > 0.4 ? seam(q) : shellC(q, 0.1);
    if (y < -4.4) {
      // Two bells, mouth to mouth: her sands, and they are lit.
      const v = z + 17;
      const w = 1.1 + abs(v) * 0.62;
      if (abs(v) < 6.4 && abs(x) < w) return abs(x) < w - 1 && abs(v) < 5.4 ? LIGHT[abs(v) < 2 ? 1 : 2] : SILVER[4];
      return shellC(q, -0.04);
    }
    const w = chevron(x, z);
    if (wave(w + 0.5) < 0.13) return seam(q);
    // Stars, between one seam and the next, and none of them where another is.
    const n = floor(w);
    const u = x / 4.6 + (n % 2) * 0.5;
    const [cu, cv] = [(u - floor(u) - 0.5) * 4.6, (w - n - 0.5) * 6.4];
    const big = vnoise(floor(u) * 5.1, n * 3.7, 1.5, 1301);
    if (abs(x) > 2.6 && big > 0.42 && star(cu, cv, 0.8 + big * 1.1) > 0) return big > 0.62 ? LIGHT[1] : SILVER[4];
    return shellC(q);
  },
});
/** Where the ribs of the loom stand, and how far out they come out of her. */
const RIBS = [-7, -13, -19, -25, -31];
const ribX = (z) => (z > -9 ? 8 : z > -15 ? 10.8 : z > -22 ? 11.6 : z > -27 ? 10.4 : 7);
const { y: UP, half: WIDE, front: FRONT, row: ROW, back: BACK } = YS.cloth;
const loom = () => ({
  K, box: [-16, 16, 4, 28, -33.4, -2.6], blend: 0.4, core: BONE[1],
  shapes: [
    ...both((s) => RIBS.map((z, i) => path('rib', [[s * ribX(z), 5.4, z], [s * (ribX(z) + 2.6), 11, z], [s * 13.6, 17, z], [s * 13, 22, z - 0.4], [s * (10.4 - 0.4 * i), 26 - 0.5 * abs(i - 2), z - 1]], 1.5, 0.4))),
    // Its beams, and the cords that hold them to the ribs.
    ...[FRONT, BACK].map((z) => path('beam', [[-14.6, UP, z], [14.6, UP, z]], 1.05, 1.05, H)), ...both((s) => [FRONT, BACK].map((z) => ell('knob', [s * 14.8, UP, z], [1.2, 1.6, 1.6], H))),
    ...both((s) => [path('rail', [[s * 13.2, UP + 1.6, FRONT], [s * 13.2, UP + 1.6, BACK]], 0.5, 0.5, H)]),
    // The threads that go from the one to the other.
    ...Array.from({ length: 15 }, (_, i) => path('warp', [[(i - 7) * 1.44, UP, ROW + 0.6], [(i - 7) * 1.44, UP + (i % 2 ? 0.7 : -0.7), ROW + 3.4], [(i - 7) * 1.44, UP, FRONT]], 0.26, 0.26, H)),
    path('comb', [[-WIDE - 1.4, UP + 1.1, ROW + 3.4], [WIDE + 1.4, UP + 1.1, ROW + 3.4]], 0.42, 0.42, H),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'rib') return y > 24 ? SILVER[4] : wave(y, 1 / 5.4) < 0.12 ? SILVER[3] : boneC(q);
    if (tag === 'warp') return LIGHT[1];
    if (tag === 'beam') return abs(x) < WIDE + 0.4 && z < -20 ? clothC(x, y - UP + z) : wave(x + z, 1 / 3.4) < 0.24 ? SILVER[1] : silverC(q, 0.12);
    if (tag === 'knob') return abs(q.nx) > 0.8 ? LIGHT[2] : silverC(q, 0.1);
    return silverC(q, 0.1);
  },
});
/** What she has woven, at (x across, v along it): night, and stars, and herself, over and over. */
const clothC = (x, v) => {
  const u = abs(x);
  if (u > WIDE - 0.9) return SILVER[4];
  if (u > WIDE - 2.6) return wave(v + u * 0, 1 / 2.4) < 0.5 ? AMBER[1] : VIOLET[1];
  if (u > WIDE - 3.2) return SILVER[3];
  const w = ((v % 13) + 13) % 13 - 6.5;
  if (abs(abs(w) - 6.1) < 0.4) return SILVER[3];
  // A spider: a body, a head, and eight legs that go up and over.
  if (hypot(x / 1.2, (w + 1) / 1.7) < 1 || hypot(x, w - 1.5) < 0.95) return hypot(x, w + 1) < 0.5 ? AMBER[2] : SILVER[4];
  for (let i = 0; i < 4; i++) { const [a, b] = [1.3 - i * 1, 3.6 - i * 2.4]; const k = clamp01((u - 1) / 5); if (u > 0.8 && u < 6 && abs(w - (a + (b - a) * k + (1 - abs(k * 2 - 1)) * (i < 2 ? 1.2 : -1.2))) < 0.36) return SILVER[4]; }
  return star(u - 5.4, abs(w) - 4.6, 1) > 0 ? SILK[5] : wave(v, 1 / 1.4) < 0.34 ? VIOLET[2] : VIOLET[3];
};
const weave = (q, v, more = 0) => { const c = clothC(q.x, v); return q.nz < -0.4 && more ? VIOLET[1] : c; };
/** All of it that is over her back. */
const cloth = () => ({
  K, box: [-WIDE - 0.6, WIDE + 0.6, UP - 2.4, UP + 1.6, BACK - 0.6, ROW], blend: 0.1, core: VIOLET[1],
  shapes: [{ tag: 'cloth', hard: true, d(x, y, z) { const k = clamp01((z - BACK) / (ROW - BACK)); const sag = -1.2 * sin(k * PI) + 0.24 * sin(x * 0.9) * sin(k * PI); return max(abs(y - UP - sag) - 0.5, abs(x) - WIDE, z - ROW, BACK - z); } }],
  paint: (q) => (q.d > 0 ? 0 : clothC(q.x, q.z)),
});
/** The row she is at, from the one side of it: `half` twice over, along +x. */
const row = () => ({
  K, box: [-0.2, WIDE * 2 + 0.2, -0.8, 0.8, -0.3, 1.6], blend: 0.1, core: LIGHT[1],
  shapes: [{ tag: 'row', hard: true, d: (x, y, z) => max(abs(y) - 0.5, -x, x - WIDE * 2, -z, z - 1.4) }],
  paint: (q) => (q.d > 0 ? 0 : LIGHT[wave(q.x, 1 / 1.44) < 0.4 ? 0 : 1]),
});
const shuttle = () => ({
  K: 2.6, box: [-3.4, 3.4, -1.1, 1.3, -1.4, 1.4], blend: 0.3, core: SILVER[1],
  shapes: [less(ell('boat', [0, 0, 0], [3.2, 0.95, 1.2], H), ell('in', [0, 0.9, 0], [1.7, 0.8, 0.7])), ell('wool', [0, 0.3, 0], [1.4, 0.7, 0.55], H)],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'wool' ? LIGHT[0] : abs(q.x) > 2.4 ? LIGHT[2] : silverC(q, 0.2)),
});
/** What hangs from the end of it, down behind her: the first length of it, and the last, that ends in points. */
const train = (last) => () => {
  const L = YS.train;
  const folds = (x, y) => 0.7 * sin(x * 0.72 + 0.6) * clamp01(0.25 - y / L);
  const from = last ? -L : 0;
  return {
    K: 1.8, box: [-WIDE - 1.6, WIDE + 1.6, -L - (last ? 4.4 : 0.4), 0.8, -2, 2], blend: 0.1, core: VIOLET[1],
    shapes: [
      { tag: 'cloth', hard: true, d(x, y, z) { const w = WIDE + (y + from) * -0.03; const hem = -L - (last ? 3.6 * (1 - wave(x + 1.6, 1 / 5.2)) - 0.4 : 0.3); return max(abs(z - folds(x, y + from)) - 0.56, abs(x) - w, y - 0.6, hem - y); } },
      ...(last ? [-2, -1, 0, 1, 2].map((i) => ell('drop', [i * 5.2 * 0.98 - 0, -L - 2.4, folds(i * 5.1, -2 * L)], [0.8, 1, 0.8], H)) : []),
    ],
    paint: (q) => (q.d > 0 ? 0 : q.tag === 'drop' ? LIGHT[1] : last && q.y < -L + 1 ? SILVER[4] : weave(q, BACK + (q.y + from), 0)),
  };
};

/* ------------------------------------------------------------ what she makes ------------------------------------------------------------ */

const egg = () => ({
  K, box: [-4, 4, -4.4, 4.4, -4, 4], blend: 0.4, core: SILK[1],
  shapes: [ell('egg', [0, 0, 0], [YS.egg, YS.egg * 1.16, YS.egg]), pair(horn('tie', [0.8, 2.6, 0], [0.4, 1, 0.2], 1.8, 0.5))],
  paint(q) { if (q.d > 0) return 0; const a = atan2(q.x, q.z); const w = wave(q.y / 2 + a / PI); return w < 0.2 ? SILK[1] : q.ny < 0.3 && vnoise(q.x * 0.7, q.y * 0.7, q.z * 0.7, 1307) > 0.66 ? LIGHT[2] : silkC(q, 0.04); },
});
/** One of those that come out of them, going along +z. */
const mite = () => ({
  K: 2, box: [-8, 8, -0.2, 6.4, -7, 7], blend: 0.4, core: SHELL[0],
  shapes: [
    ell('shell', [0, 3, 1.4], [1.7, 1.4, 2]), ell('belly', [0, 3.6, -2.6], [2.4, 2.1, 2.9]), pair(ell('eye', [0.7, 3.5, 3.1], [0.45, 0.45, 0.45], H)), pair(path('fang', [[0.6, 2.6, 3.2], [0.4, 1.4, 3.8]], 0.4, 0.2, H)),
    ...both((s) => [[5.4, 5.6], [7, 2], [7, -2], [5.6, -5.8]].map(([x, z], i) => path('leg', [[s * 1.2, 3, 1.8 - i], [s * x * 0.58, 5.6, z * 0.6], [s * x, 0.3, z]], 0.5, 0.24, H))),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'eye' ? LIGHT[0] : q.tag === 'fang' ? LIGHT[2] : q.tag === 'leg' ? (q.y < 1.8 ? SILVER[4] : SHELL[3]) : q.tag === 'belly' && star(q.x, q.z + 2.6, 2.2) > 0 && q.y > 3.6 ? LIGHT[2] : shellC(q, 0.14)),
});
const glob = () => ({
  K, box: [-5.6, 5.6, -5.6, 5.6, -5.6, 5.6], blend: 0.4, core: SILK[1],
  shapes: [ell('silk', [0, 0, 0], [4.4, 4.4, 4.4]), ...[[1, 0.3, 0], [-0.4, 1, 0.4], [0, -0.6, 1], [0.3, 0.2, -1], [-1, -0.4, -0.3]].map((d) => horn('end', d.map((v) => v * 3.6), d, 2.2, 0.6))],
  paint: (q) => { if (q.d > 0) return 0; if (q.tag === 'end') return LIGHT[1]; const w = wave(q.y / 2.2 + q.x * 0.24 + atan2(q.x, q.z) / PI); return w < 0.18 ? LIGHT[2] : w < 0.3 ? SILK[1] : silkC(q, 0.14); },
});
/** An eighth of what that leaves on the floor, from the middle of it out along +z. */
export const WEB = 36;
const web = () => {
  const wide = PI / 8;
  const far = WEB * sin(wide) + 1;
  return {
    K: 1, box: [-far, far, -0.6, 5, -0.6, WEB + 1.4], blend: 0.1, core: SILK[2],
    shapes: [
      { tag: 'web', hard: true, d(x, y, z) { const [r, a] = [hypot(x, z), atan2(x, z)]; const u = a / wide; const R = r + 2.6 * (1 - u * u); const round = abs((((R / 6) % 1) + 1) % 1 - 0.5) * 6; return max(abs(y - 0.6 - 0.0016 * r * r) - 0.7, min(wide * r - abs(a) * r - 0.7, abs(a) * r - 0.6, 3 - round - 0.6), R - WEB, abs(a) * r - wide * r - 0.4); } },
      ell('mid', [0, 0.6, 0], [3.4, 1.6, 3.4], H), ...[[0.2, 11], [-0.24, 17], [0.1, 23], [-0.1, 30], [0.28, 32]].map(([a, r]) => ell('dew', [sin(a) * r, 1.4 + 0.0016 * r * r, cos(a) * r], [1.1, 1.1, 1.1], H)),
    ],
    paint: (q) => (q.d > 0 ? 0 : q.tag === 'dew' ? LIGHT[0] : q.tag === 'mid' ? LIGHT[1] : hypot(q.x, q.z) > WEB * 0.93 ? LIGHT[2] : vnoise(q.x * 0.4, 0, q.z * 0.4, 1311) > 0.5 ? SILK[5] : LIGHT[1]),
  };
};
/** A length of what she has laid in the floor, along +z: a cord, and a ladder of thread either side of it, with hooks. */
export const SNARE = 20;
const snare = () => ({
  K: 1.2, box: [-9.4, 9.4, -0.4, 6.6, -SNARE / 2, SNARE / 2], blend: 0.1, core: SILK[2],
  shapes: [
    path('cord', [[0, 1.2, -SNARE / 2 - 1], [0, 1.2, SNARE / 2 + 1]], 1.1, 1.1, H), ...both((s) => [path('edge', [[s * 8, 0.7, -SNARE / 2 - 1], [s * 8, 0.7, SNARE / 2 + 1]], 0.6, 0.6, H)]),
    ...[-6.7, 0, 6.7].flatMap((z, i) => both((s) => [path('rung', [[0, 1, z], [s * 4, 0.5, z + 1.6], [s * 8, 0.7, z + 3.2]], 0.55, 0.45, H), horn('hook', [s * (3.4 + 1.6 * (i % 2)), 0.4, z + 1.6], [s * 0.5, 1, 0.3], 5, 0.8)])),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'hook' ? (q.y > 3.4 ? LIGHT[1] : SILVER[4]) : q.tag === 'cord' ? (wave(q.z / 2.4 + q.x * 0.4) < 0.4 ? LIGHT[2] : LIGHT[0]) : SILK[5]),
});
const eye = () => ({ K: 4, box: [-1.3, 1.3, -1.3, 1.3, -1.3, 1.3], blend: 0.1, core: LIGHT[2], shapes: [ell('eye', [0, 0, 0], [1.1, 1.1, 1.1], H)], paint: (q) => (q.d > 0 ? 0 : LIGHT[hypot(q.x, q.y) < 0.5 ? 0 : hypot(q.x, q.y) < 0.85 ? 1 : 2]) });

/* ------------------------------------------------------------ all of her ------------------------------------------------------------ */

const PIECES = {
  thorax, head, belly, loom, cloth, row, shuttle, train0: train(false), train1: train(true), claw, blade, hand, egg, mite, glob, web, snare, eye,
  femur: bone(YS.femur, 2.8, 2, 1.6, 6, [0.2, 0.64]), tibia: bone(YS.tibia, 2.1, 1.4, 0.9, 6, [0.34, 0.8]), palmA: palm(YS.palm.upper, 1.7, 1.3), palmB: palm(YS.palm.fore, 1.4, 0.9), maskL: half(1), maskR: half(-1), fangL: fang,
};
let form = null;
export const ysmeraForm = () => (form ||= joinForms([], YS_U, Object.entries(PIECES).map(([k, f]) => [k, () => carveForm(f()), ...(k === 'fangL' ? [{ twin: 'fangR' }] : [])])));
