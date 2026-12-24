import { both, carveForm, ell, hoop, lathe, path, slab, vnoise } from '../giantForm.js';
import { GLOW } from '../piratePaint.js';
import { around, fire, forged, forgedKind, mod, riveted, wheel } from './bullForm.js';
import { legOf } from './fourLegs.js';
import { O } from './orreryKit.js';

/**
 * Regulon, the Clockwork Lion, carved with src/entities/giantForm.js. +z is forward, +y is up, x > 0 is his left. A design
 * unit is S metres at his own size; the game scales him up (GRAND_BOSSES).
 *
 * A king's toy the height of a gate: tawny plush piped with gold over a brass frame, a mane of brass quills in two rings
 * that stand up when he is angry, a jaw on a hinge with the sun behind it, and a round window right through his chest with
 * a train of wheels running in it. Blue springs stand behind his heels. One more, the one that broke at the ninth hour,
 * has burst a seam in his flank and wags there.
 */
const S = 0.05;
const TAU = Math.PI * 2;

/* ------------------------------------------------------------ plush, piping and springs ------------------------------------------------------------ */

const PLUSH = [0x6e4018, 0x98602a, 0xbd7f38, 0xd69c50, 0xe9bc74];
const PALE = [0xa87a48, 0xc89c68, 0xe2bf8c, 0xf2dcb2, 0xfbeed2];
/** Plush: a broad nap, lighter where it faces up, with a long soft grain down the body. */
const plush = (q, ramp = PLUSH, k = 0, seed = 0) => {
  const n = vnoise(q.x / 3.4, q.y / 3.4, q.z / 7, 760 + seed);
  const i = 1.9 + k + q.ny * 0.75 + (n - 0.5) * 1.7 - (q.crease > 0.5 ? 0.9 : 0);
  return ramp[Math.max(0, Math.min(4, Math.round(i)))];
};
const PIPING = (q) => (q.ny + q.nz * 0.4 > 0.1 ? O.brassHi : O.brassMid);
/** A coil of wire `r` thick wound round the line from `a` to `b`, `R` from it. */
export function helix(tag, a, b, R, r, turns) {
  const v = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const L = Math.hypot(...v);
  const u = v.map((n) => n / L);
  // Any two directions across it will do.
  const s = Math.abs(u[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
  let e = [u[1] * s[2] - u[2] * s[1], u[2] * s[0] - u[0] * s[2], u[0] * s[1] - u[1] * s[0]];
  const m = Math.hypot(...e);
  e = e.map((n) => n / m);
  const f = [u[1] * e[2] - u[2] * e[1], u[2] * e[0] - u[0] * e[2], u[0] * e[1] - u[1] * e[0]];
  const pitch = L / turns;
  const lay = 1 / Math.hypot(1, pitch / (TAU * R));
  return {
    tag, hard: true, d(x, y, z) {
      const [px, py, pz] = [x - a[0], y - a[1], z - a[2]];
      const t = px * u[0] + py * u[1] + pz * u[2];
      const p = px * e[0] + py * e[1] + pz * e[2];
      const q = px * f[0] + py * f[1] + pz * f[2];
      const off = mod(t - (Math.atan2(q, p) / TAU) * pitch + pitch / 2, pitch) - pitch / 2;
      return Math.max(Math.hypot(Math.hypot(p, q) - R, off * lay) - r, -t - r, t - L - r);
    },
  };
}
const blued = (q) => (q.d > 0 ? 0 : q.ny + q.nz * 0.5 > 0.25 ? O.bluedHi : O.blued);

/* ------------------------------------------------------------ the body, and the window through it ------------------------------------------------------------ */

const BODY = [0, 28, 0];
const NECK = [0, 34, 15];
const HEAD = [0, 39.6, 22.6];
const JAW = [0, 37, 26.8];
/** The window: a hole in either side of him with a light at the bottom of it. */
const WIN = { y: 28.8, z: -0.6, r: 5.9, deep: 2.6 };
const winR = (y, z) => Math.hypot(y - WIN.y, z - WIN.z);

function body() {
  const holed = (s) => ({ ...s, d: (x, y, z) => Math.max(s.d(x, y, z), Math.min(WIN.r - winR(y, z), Math.abs(x) - WIN.deep)) });
  const shapes = [
    ell('fur', [0, 28.6, 12], [9.2, 10, 9.6]),
    ell('fur', [0, 34.8, 10.4], [6.4, 5, 8]),
    holed(path('fur', [[0, 28.8, 11], [0, 28.2, -2], [0, 29.2, -14]], 9, 8)),
    ell('fur', [0, 29.4, -15.4], [8.4, 9, 8]),
    // Piping down his back and his belly, round the ribs, and the rims of the window.
    path('pipe', [[0, 40, 11], [0, 37.4, 1.4], [0, 37.2, -9], [0, 38.4, -15.6], [0, 34.4, -22.6]], 0.8, 0.8, { hard: true }),
    ...both((s) => [hoop('rim', [s * 8.4, WIN.y, WIN.z], WIN.r + 0.8, 1.15, 'x', { h: 1.5 })]),
  ];
  return carveForm({
    K: 1.7, pivot: BODY, box: [-13, 13, 16, 44, -27, 25], shapes, shell: 0.6, blend: 2.4, core: PLUSH[1], paint(q) {
      const { x, y, z, d, tag } = q;
      const r = winR(y, z);
      if (tag === 'rim') {
        const a = Math.atan2(z - WIN.z, y - WIN.y);
        return d > 0 ? 0 : Math.abs(q.nx) > 0.6 && mod(a / TAU * 12, 1) < 0.34 ? O.brassWhite : O.brassMid;
      }
      if (tag === 'pipe') return d > 0 ? 0 : PIPING(q);
      if (d > 0) return 0;
      // Down the hole: brass walls, and amber light at the bottom.
      if (r < WIN.r + 0.3 && Math.abs(x) < 8.4 && Math.abs(q.nx) > 0.5 && Math.abs(x) < WIN.deep + 1) return fire(r < 1.8 ? 0.95 : r < 3.6 ? 0.7 : r < 4.8 ? 0.5 : 0.3);
      if (r < WIN.r + 0.5 && Math.abs(x) < 8.4) return mod(x, 1.6) < 0.5 ? O.brassLo : O.brassDim;
      // Seams, piped with gold: round the ribs and round the haunch.
      if (Math.abs(z + 9.8 - (y - 28) * 0.12) < 0.42) return O.brassHi;
      const belly = Math.max(0, -q.ny) * 1.2 + (24 - y) * 0.12;
      return belly > 0.9 ? plush(q, PALE, 0.4, 2) : plush(q, PLUSH, 0, 1);
    },
  });
}

/** The spring that broke, and the slit it broke out of. */
const BURST = [6.4, 34.4, -11.6];
const burst = () => carveForm({
  K: 2, pivot: BURST, box: [4, 18, 32, 50, -20, -5], core: O.blued,
  shapes: [helix('coil', BURST, [11.6, 44.4, -14.4], 2, 0.6, 4.6), path('end', [[11.4, 44.4, -12.4], [13.6, 46.6, -13], [14.4, 46, -14.8]], 0.55, 0.35, { hard: true }), ell('lip', [6.8, 34.6, -11.6], [1.4, 1, 3.4], { hard: true, rot: [0, 0, -0.5] })],
  paint: (q) => (q.tag === 'lip' ? (q.d > 0 ? 0 : O.brassLo) : blued(q)),
});

/* ------------------------------------------------------------ neck, mane and head ------------------------------------------------------------ */

const neck = () => carveForm({
  K: 1.7, pivot: NECK, box: [-11, 11, 21, 50, 8, 31], shell: 0, blend: 2, core: PLUSH[0],
  shapes: [path('fur', [[0, 31.4, 13.6], [0, 35.6, 18.6], [0, 39.4, 23]], 8.4, 6.6), hoop('ring', [0, 36.6, 19], 7.6, 1.1, 'z', { sq: 0.7, h: 1.6 })],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'ring' ? O.brassMid : plush(q, PLUSH, -1.3, 3)),
});

/** A sector of the mane, standing straight up from the middle of its ring: `n` quills broad as blades, lying back one over another. */
const quills = (R, L, n, wide, copper) => carveForm({
  K: 1.9, pivot: [0, R, 0], box: [-(R + L) * 0.55, (R + L) * 0.55, R - 3, R + L + 2, -L * 0.95 - 2, 3], core: copper ? O.copperLo : O.brassDim,
  shapes: Array.from({ length: n }, (_, j) => {
    const a = (j / (n - 1) - 0.5) * wide;
    const under = j % 2;
    const l = L * (1 - Math.abs(j - (n - 1) / 2) * 0.04 - under * 0.14);
    const at = (r, z) => [Math.sin(a) * r, Math.cos(a) * r, z - under * 1.1];
    const quill = path('quill', [at(R - 1.8, 0.6), at(R + l * 0.34, -l * 0.06), at(R + l * 0.74, -l * 0.34), at(R + l, -l * 0.78)], 2.15, 0.3, { hard: true, pow: 1.7, flat: 0.72 });
    return { ...quill, a, under };
  }),
  paint(q) {
    if (q.d > 0) return 0;
    const t = q.shape.along(q.x, q.y, q.z);
    // The rib down the middle of each, and the edge of it.
    const off = Math.abs(q.x * Math.cos(q.shape.a) - q.y * Math.sin(q.shape.a));
    const ramp = copper ? [O.copperLo, 0x7c3c1a, O.copper, O.copperHi] : [O.brassDim, O.brass, O.brassMid, O.brassHi];
    if (t < 0.12) return ramp[0];
    if (off < 0.45 && t < 0.8) return ramp[Math.min(3, 2 + (t > 0.4 ? 1 : 0))];
    return ramp[Math.min(3, Math.max(0, (t < 0.4 ? 1 : t < 0.78 ? 2 : 3) - q.shape.under))];
  },
});
/** The two rings of it: the long dark one behind on his neck, the bright one round his face. `k` is how long each sector is. */
const MANE = [
  { id: 'back', on: 'neck', at: [0, 37.4, 19.4], R: 7, L: 13.6, n: 5, wide: 0.7, copper: true, k: [0.88, 0.96, 1.04, 1.02, 0.94, 1.02, 1.04, 0.96] },
  { id: 'face', on: 'head', at: [0, 40.6, 24], R: 6.6, L: 9.6, n: 5, wide: 0.7, copper: false, k: [0.94, 1, 1.05, 1, 1, 1.05, 1, 0.94], turn: Math.PI / 8 },
];

const IX = ['X.X.X', 'X.X.X', 'X..X.', 'X.X.X', 'X.X.X'];
/** The dial on his brow leans back by this much. */
const LEAN = 0.6;
function head() {
  const shapes = [
    ell('fur', [0, 41.2, 26.2], [7, 6.4, 6.8]),
    ell('muzzle', [0, 38, 33], [4.6, 3.3, 4.8]),
    path('fur', [[0, 43.8, 29], [0, 41.2, 35]], 2.8, 2.2),
    ell('nose', [0, 40.5, 37], [2.3, 1.4, 1.3], { hard: true }),
    // The brass brow, and what hour it is.
    path('brow', [[-6.8, 42.8, 28.4], [-3.6, 44.8, 32], [0, 45.4, 32.6], [3.6, 44.8, 32], [6.8, 42.8, 28.4]], 1.3, 1.3, { hard: true }),
    slab('dial', [0, 48.2, 29.8], [4.2, 3, 1], 1.1, { rot: [-LEAN, 0, 0] }),
    ...both((s) => [
      ell('muzzle', [s * 2.4, 37.6, 35], [2.7, 2.5, 2.8]),
      ell('fur', [s * 5, 38.8, 28.4], [3, 3.4, 3.8]),
      ell('ear', [s * 6.6, 47.6, 25.6], [3.1, 3.1, 1.3], { hard: true, rot: [0, s * -0.3, 0] }),
      // The hinge of his jaw, and his fangs.
      lathe('bolt', [s > 0 ? 6.4 : -8, 37, 26.8], [[0, 1.9], [1.6, 1.7]], 'x'),
      path('fang', [[s * 2.5, 36.4, 35.8], [s * 2.5, 34.4, 36.6], [s * 2.3, 32.4, 36.4]], 0.95, 0.2, { hard: true }),
      ...[0, 1, 2].map((k) => path('fang', [[s * (3.3 - k * 0.1), 36, 33.6 - k * 1.7], [s * 3.2, 34.6, 33.6 - k * 1.7]], 0.62, 0.15, { hard: true })),
    ]),
  ];
  return carveForm({
    K: 2.1, pivot: HEAD, box: [-11, 11, 31, 53, 18, 40], shapes, shell: 0, blend: 1.4, core: PLUSH[1], paint(q) {
      const { x, y, z, d, tag } = q;
      if (d > 0) return 0;
      const ax = Math.abs(x);
      if (tag === 'fang') return y < 33.4 ? O.creamHi : O.brassHi;
      if (tag === 'bolt') return Math.hypot(y - 37, z - 26.8) < 0.7 ? O.brassLo : O.brassHi;
      if (tag === 'nose') return q.ny > 0.3 ? 0x5a3626 : 0x2c1a16;
      if (tag === 'brow') return PIPING(q);
      if (tag === 'dial') {
        // The figure nine, on the face of it.
        const v = (y - 48.2) * Math.cos(LEAN) - (z - 29.8) * Math.sin(LEAN);
        if (q.nz > 0.2 && IX[2 - Math.round(v / 0.82)]?.[2 + Math.round(x / 0.82)] === 'X') return O.brassWhite;
        return Math.max(ax / 4.2, Math.abs(v) / 3) > 0.8 ? O.brassHi : O.night;
      }
      if (tag === 'ear') return Math.hypot(ax - 6.6, y - 47.6) > 2.3 ? O.brassHi : q.nz > 0 ? PALE[1] : PLUSH[2];
      // The roof of his mouth is lit from inside.
      if (q.ny < -0.55 && y < 36.9 && ax < 3 && z > 26) return fire(0.75);
      if (ax > 1.9 && ax < 5.4 && y > 39.6 && y < 43.6 && z > 29) {
        const u = ax - 3.6;
        const r = Math.hypot(u / 1.6, (y - 41.6 - u * 0.24) / 1.1);
        if (r < 1) return Math.abs(u + 0.1) < 0.4 ? 0x1a1008 : (r < 0.7 ? 0xffe08a : 0xffa62c) | GLOW;
        if (r < 1.5) return 0x3a200e;
      }
      if (tag === 'muzzle') {
        if (ax < 0.35 && z > 35.6 && y < 39.6) return 0x5a3626;
        return riveted(z, y - 37.4, 1.7, 0.36) && ax > 3 ? O.brassMid : plush(q, PALE, 0.4, 5);
      }
      if (z < 29 && y > 38 && ax > 5.4) return plush(q, PLUSH, -0.6, 4);
      return plush(q, PLUSH, 0.2, 4);
    },
  });
}
const jaw = () => carveForm({
  K: 2.1, pivot: JAW, box: [-7, 7, 26, 40, 24, 40], shell: 0, blend: 1.2, core: O.brassLo,
  shapes: [
    path('jaw', [[0, 36, 27.2], [0, 34.2, 31], [0, 34.2, 35.2]], 3.9, 2.7, { flat: 1.15 }),
    ...both((s) => [path('arm', [[s * 6, 37, 26.8], [s * 5, 35, 29.4], [s * 3.4, 34, 33]], 1.1, 0.8, { hard: true }), path('fang', [[s * 2, 35, 36.4], [s * 2, 37.8, 37]], 0.8, 0.18, { hard: true })]),
    // His beard: a tuft of quills under the chin.
    ...[-1, 0, 1].map((k) => path('beard', [[k * 1.6, 32.4, 34.6], [k * 2.2, 29.4, 34.4], [k * 1.9, 26.8, 32.6 + Math.abs(k)]], 1.4, 0.25, { hard: true })),
  ],
  paint(q) {
    const { x, y, z, d, tag } = q;
    if (d > 0) return 0;
    if (tag === 'fang') return y > 36.8 ? O.creamHi : O.brassHi;
    if (tag === 'arm') return O.brassMid;
    if (tag === 'beard') return q.shape.along(x, y, z) > 0.6 ? O.brassHi : O.brass;
    // What the sun comes out of.
    if (q.ny > 0.45) return Math.abs(x) < 2.2 ? fire(z < 31 ? 0.95 : 0.7) : O.brassDim;
    return plush(q, PALE, 0, 6);
  },
});

/* ------------------------------------------------------------ legs and tail ------------------------------------------------------------ */

export const LEGS = [1, -1].flatMap((s) => [
  { id: s > 0 ? 'fl' : 'fr', side: s, front: true, hip: [s * 7.6, 30.6, 13], knee: [s * 8.6, 20.4, 9], hock: [s * 8.8, 8.6, 12.2], paw: [s * 8.8, 3.4, 13.4] },
  { id: s > 0 ? 'bl' : 'br', side: s, front: false, hip: [s * 6.8, 29.6, -15.4], knee: [s * 8.2, 20.2, -9.8], hock: [s * 8.4, 10, -18.8], paw: [s * 8.4, 3.4, -15.8] },
]);

/** Shoulder or haunch: plush, with a star of brass and enamel let into it. */
function upper({ side: s, front, hip, knee }) {
  const c = [hip[0] + s * 2.6, hip[1] - 1.4, hip[2] + (front ? -0.6 : 0.8)];
  const shapes = [
    front ? ell('fur', [hip[0] - s * 0.4, hip[1] - 1.6, hip[2] - 0.6], [4.8, 8.8, 7.2]) : ell('fur', [hip[0] - s * 0.2, hip[1] - 2, hip[2] + 0.8], [5, 9.2, 8.2]),
    path('fur', [[hip[0], hip[1] - 5, hip[2] - (front ? 1.6 : -2)], knee], front ? 5 : 5.6, front ? 3.8 : 4),
    ell('plate', c, [2.9, 5.4, 5.4], { hard: true }),
  ];
  return carveForm({
    K: 1.7, pivot: hip, box: around(hip, knee, [6.4, 5, 9.6, 7.4, 9.4, 10.4]), shapes, blend: 1.8, shell: 0, core: PLUSH[1], paint(q) {
      const { x, y, z, d, tag } = q;
      if (d > 0) return 0;
      if (tag === 'plate') {
        const a = Math.atan2(z - c[2], y - c[1]);
        const r = Math.hypot(y - c[1], z - c[2]);
        if (r > 4.1) return O.brassHi;
        // A star of eight points.
        return r < 1 + 2.7 * Math.abs(Math.cos(a * 4)) ** 3 ? (r < 1.1 ? O.brassWhite : O.brassMid) : O.night;
      }
      if (Math.abs(y - knee[1] - 2.8) < 0.45) return O.brassHi;
      return plush(q, PLUSH, (x - hip[0]) * s < -2 ? -0.7 : 0, front ? 7 : 8);
    },
  });
}
function lower({ side: s, front, knee, hock }) {
  const mid = [(knee[0] + hock[0]) / 2, (knee[1] + hock[1]) / 2, (knee[2] + hock[2]) / 2 + (front ? -0.3 : 0.8)];
  return carveForm({
    K: 1.9, pivot: knee, box: around(knee, hock, [5, 4, 5.4]), blend: 1.4, shell: 0, core: PLUSH[1],
    shapes: [path('fur', [knee, mid, hock], front ? 3.9 : 4, front ? 3.2 : 2.7), ell('fur', hock, [3.3, 3, 3.3]), hoop('cuff', [hock[0], hock[1] + 2.8, hock[2] + (front ? -0.8 : 2.2)], 3, 0.75, 'y')],
    paint: (q) => (q.d > 0 ? 0 : q.tag === 'cuff' ? O.brassHi : q.nz < -0.5 && !front ? O.brass : plush(q, PLUSH, (q.x - knee[0]) * s < -2 ? -0.7 : 0, 9)),
  });
}
const cannon = ({ front, hock, paw }) => carveForm({
  K: 1.9, pivot: hock, box: around(hock, paw, [4.4, 3, 4.4, 4.4, 3, 4.4]), core: PLUSH[1], shell: 0, blend: 1.2,
  shapes: [path('fur', [hock, [paw[0], paw[1] + 0.8, paw[2]]], front ? 3.3 : 2.9, 3.3)],
  paint: (q) => (q.d > 0 ? 0 : plush(q, PLUSH, 0.1, 10)),
});
/** A paw as broad as a drum, and four brass claws. */
const paw = ({ paw: [x, y, z] }) => carveForm({
  K: 1.9, pivot: [x, y, z], box: [x - 7, x + 7, 0, y + 5, z - 5, z + 12], core: PLUSH[1], shell: 0, blend: 0.8,
  shapes: [
    ell('fur', [x, 3.6, z + 0.8], [4.8, 3.6, 5]),
    ...[-1.5, -0.5, 0.5, 1.5].flatMap((k) => [
      ell('toe', [x + k * 2.35, 2.5, z + 5.2 - Math.abs(k) * 0.8], [1.55, 2.5, 2.7]),
      path('claw', [[x + k * 2.45, 2.7, z + 7 - Math.abs(k) * 0.8], [x + k * 2.6, 2.3, z + 9 - Math.abs(k) * 0.8], [x + k * 2.65, 0.5, z + 10 - Math.abs(k) * 0.8]], 0.8, 0.2, { hard: true }),
    ]),
  ].map((s) => ({ ...s, d: (px, py, pz) => Math.max(s.d(px, py, pz), -py) })),
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'claw' ? (q.shape.along(q.x, q.y, q.z) > 0.6 ? O.brassWhite : O.brassHi) : q.tag === 'toe' ? plush(q, PALE, 0.3, 11) : plush(q, PLUSH, 0.3, 11)),
});
/** The spring behind a heel. */
const heel = ({ front, hock, paw: p }) => {
  const a = [hock[0], hock[1] + (front ? 4 : 4.4), hock[2] - (front ? 4.6 : 3.4)];
  const b = [p[0], p[1] + 1.6, p[2] - (front ? 5 : 5.4)];
  return carveForm({
    K: 2, pivot: b, box: around(a, b, [3, 2, 3]), core: O.blued,
    shapes: [helix('coil', b, a, 1.6, 0.5, front ? 4 : 4.4), ell('cap', a, [2, 0.8, 2], { hard: true }), ell('cap', b, [2, 0.8, 2], { hard: true })],
    paint: (q) => (q.tag === 'cap' ? (q.d > 0 ? 0 : O.brassMid) : blued(q)),
  });
};

const TAIL = [[0, 33.4, -22.4], [0, 32, -29.6], [0, 28, -35.6], [0, 23.6, -40.6], [0, 21.8, -47], [0, 23.4, -53]];
const tail = (i) => {
  const [a, b] = [TAIL[i], TAIL[i + 1]];
  const tuft = i === TAIL.length - 2;
  return carveForm({
    K: 1.9, pivot: a, box: around(a, b, tuft ? [6, 6, 9, 6, 7, 3] : [3, 3, 3]), core: PLUSH[1], shell: 0, blend: 1,
    shapes: [
      path('fur', [a, b], 1.9 - i * 0.14, 1.75 - i * 0.14), ell('ring', a, [2.3 - i * 0.14, 2.3 - i * 0.14, 0.8], { hard: true, rot: [Math.atan2(b[1] - a[1], -(b[2] - a[2])), 0, 0] }),
      ...(tuft ? Array.from({ length: 9 }, (_, k) => {
        const w = (k / 8) * TAU;
        const r = k === 8 ? 0 : 2.6;
        return path('quill', [[0, b[1] - 0.4, b[2] + 1.6], [Math.cos(w) * r, b[1] + Math.sin(w) * r, b[2] - 2.4], [Math.cos(w) * r * 0.5, b[1] + 0.4 + Math.sin(w) * r * 0.5, b[2] - 7.4]], 1.3, 0.2, { hard: true });
      }) : []),
    ],
    paint: (q) => (q.d > 0 ? 0 : q.tag === 'ring' ? O.brassHi : q.tag === 'quill' ? (q.shape.along(q.x, q.y, q.z) > 0.55 ? O.brassHi : O.brass) : plush(q, PLUSH, 0, 12)),
  });
};

/* ------------------------------------------------------------ what he throws ------------------------------------------------------------ */

/** A thing of its own, as the stage wants it, in metres: `make` gives the carving. */
const thing = (make) => () => { const r = forged(forgedKind([{ id: 'it', parent: null, pivot: [0, 0, 0], make }], S)); return r.root; };
/** One quill off his mane, point ahead. */
export const quill = thing(() => carveForm({
  K: 1.9, box: [-2, 2, -2, 2, -9, 8], core: O.brassDim, shapes: [path('quill', [[0, 0, -8], [0, 0.3, 0], [0, 0, 7.6]], 1.25, 0.2, { hard: true, pow: 1.6 })],
  paint: (q) => (q.d > 0 ? 0 : q.z < -6.4 ? O.copper : q.z < -2 ? O.brassMid : q.z < 4 ? O.brassHi : O.brassWhite),
}));
/** The sun he keeps behind his teeth: a ball of light with a crust of it broken off all round. */
export const sunOrb = thing(() => carveForm({
  K: 2, box: [-5, 5, -5, 5, -5, 5], core: 0xffd060,
  shapes: [ell('sun', [0, 0, 0], 3.1), ...Array.from({ length: 12 }, (_, k) => { const y = 1 - (2 * k + 1) / 12; const r = Math.sqrt(1 - y * y); const a = k * 2.4; const d = [Math.cos(a) * r, y, Math.sin(a) * r]; return path('ray', [d.map((v) => v * 2.6), d.map((v) => v * 4.6)], 0.9, 0.15, { hard: true }); })],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'ray' ? fire(0.5) : fire(0.72 + (vnoise(q.x * 0.7, q.y * 0.7, q.z * 0.7, 9) - 0.5) * 0.7)),
}));

/* ------------------------------------------------------------ putting him together ------------------------------------------------------------ */

/** The train in the window, one on each side: where each wheel turns, how large it is, and how fast it goes. */
const TRAIN = [[1.7, -1.5, 3.1, 1], [-1.6, 1.7, 2.6, -1.19], [-2.2, -2.7, 1.7, 1.82]];
const TRAINS = [1, -1].flatMap((s) => TRAIN.map(([y, z, r, turn], k) => ({ id: `train${s}${k}`, r, turn: turn * (3.1 / r) ** 0, at: [s * (6.6 - (k % 2) * 0.9), WIN.y + y, WIN.z + z] })));

const SPEC = [
  { id: 'body', parent: null, pivot: BODY, make: body },
  { id: 'burst', parent: 'body', pivot: BURST, make: burst },
  { id: 'neck', parent: 'body', pivot: NECK, make: neck },
  { id: 'head', parent: 'neck', pivot: HEAD, make: head },
  { id: 'jaw', parent: 'head', pivot: JAW, make: jaw },
  // Every sector of a ring is the same one, turned: the first is made, and the rest borrow it.
  ...MANE.flatMap((M) => M.k.flatMap((_, k) => [
    { id: `${M.id}ring${k}`, parent: M.on, pivot: M.at },
    { id: `${M.id}${k}`, parent: `${M.id}ring${k}`, pivot: [M.at[0], M.at[1] + M.R, M.at[2]], make: k ? null : () => quills(M.R, M.L, M.n, M.wide, M.copper) },
  ])),
  ...TRAINS.map((w) => ({ id: w.id, parent: 'body', pivot: w.at, make: () => wheel({ r: w.r, thick: 0.45, K: 2.4, spokes: 4, deep: 0.8, teeth: Math.round(w.r * 4) }) })),
  ...TAIL.slice(0, -1).map((at, i) => ({ id: `tail${i}`, parent: i ? `tail${i - 1}` : 'body', pivot: at, make: () => tail(i) })),
  ...LEGS.flatMap((L) => [
    { id: `${L.id}u`, parent: 'body', pivot: L.hip, make: () => upper(L) },
    { id: `${L.id}l`, parent: `${L.id}u`, pivot: L.knee, make: () => lower(L) },
    { id: `${L.id}c`, parent: `${L.id}l`, pivot: L.hock, make: () => cannon(L) },
    { id: `${L.id}p`, parent: `${L.id}c`, pivot: L.paw, make: () => paw(L) },
    { id: `${L.id}s`, parent: `${L.id}c`, pivot: [L.paw[0], L.paw[1] + 1.6, L.paw[2] - (L.front ? 5 : 5.4)], make: () => heel(L) },
  ]),
];

let kind = null;
export function buildClockworkLion() {
  if (!kind) {
    kind = forgedKind(SPEC, S);
    for (const M of MANE) M.k.forEach((_, k) => { if (k) kind.geos[`${M.id}${k}`] = kind.geos[`${M.id}0`]; });
  }
  const { root, groups: g, mat } = forged(kind);
  const legs = LEGS.map((L) => legOf(L, { u: g[`${L.id}u`], l: g[`${L.id}l`], c: g[`${L.id}c`], p: g[`${L.id}p`] }, BODY));
  const mane = MANE.map((M) => M.k.map((k, i) => {
    const a = (i / M.k.length) * TAU + (M.turn || 0);
    g[`${M.id}ring${i}`].rotation.z = a;
    const q = g[`${M.id}${i}`];
    q.scale.setScalar(k);
    return { g: q, k, a };
  }));
  const parts = {
    unit: S, body: g.body, at: [BODY[1], BODY[2]], neck: [g.neck], head: g.head, jaw: g.jaw, tail: TAIL.slice(0, -1).map((_, i) => g[`tail${i}`]),
    haunch: [1.6, -15.4], withers: [3, 13], legs, eyes: g.head, mane, burst: g.burst,
    heels: LEGS.map((L) => g[`${L.id}s`]),
    train: TRAINS.map((w) => ({ g: g[w.id], turn: w.turn })),
    strikers: [...legs.filter((l) => l.front).map((l) => ({ node: l.p, kind: 'claw' })), { node: g.jaw, kind: 'claw' }],
  };
  return { root, mat, parts, tris: kind.tris };
}
