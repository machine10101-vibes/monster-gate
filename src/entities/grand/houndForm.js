import { both, carveForm, ell, hoop, lathe, path, vnoise } from '../giantForm.js';
import { GLOW } from '../piratePaint.js';
import { alloy, around, fire, forged, forgedKind, metal, mod, riveted, wheel } from './bullForm.js';
import { C } from './castleKit.js';
import { legOf } from './fourLegs.js';
import { helix } from './lionForm.js';
import { O } from './orreryKit.js';

/**
 * The two hounds, carved with src/entities/giantForm.js on one set of bones: a coursing dog's, deep in the chest and
 * nothing at the waist, half as tall again as a real one. +z is forward, +y is up, x > 0 is its left. A design unit is S
 * metres at its own size.
 *
 * The Clockwork Hound is the Orrery's: a cage of brass ribs with a bellows going inside it, a blue spring for a waist,
 * blue enamel on its skull and its thighs, a wheel in every shoulder and hip, a lamp for each eye, and a key going round
 * between its shoulders. The Kennel Hound is Castle Sangrave's: wet black velvet over a rack of ribs, red eyes, an iron
 * collar with a thorn on every link, the harness of the hunt gone to rags, and a yard of the chain it was kept on.
 */
const S = 0.052;
const TAU = Math.PI * 2;

const BODY = [0, 19, 0];
const NECK = [[0, 22.4, 9.8], [0, 26, 13.4]];
const HEAD = [0, 29.4, 16];
const JAW = [0, 28, 17.6];
export const LEGS = [1, -1].flatMap((s) => [
  { id: s > 0 ? 'fl' : 'fr', side: s, front: true, hip: [s * 3.7, 20.6, 8], knee: [s * 4.5, 13.8, 5.4], hock: [s * 4.5, 5.6, 7.4], paw: [s * 4.5, 1.7, 8.2] },
  { id: s > 0 ? 'bl' : 'br', side: s, front: false, hip: [s * 3.4, 20.4, -9.4], knee: [s * 4.5, 13.4, -5.6], hock: [s * 4.5, 7.4, -13], paw: [s * 4.5, 1.7, -10.8] },
]);
const TAIL = [[0, 22.2, -13], [0, 20, -17.4], [0, 16.6, -21], [0, 14, -25.2], [0, 13.6, -30]];
/** Nothing of a foot goes under the floor. */
const floored = (s) => ({ ...s, d: (x, y, z) => Math.max(s.d(x, y, z), -y) });

/* ------------------------------------------------------------ brass and enamel ------------------------------------------------------------ */

const BRASS = [O.brassLo, O.brassDim, O.brass, O.brassMid, O.brassHi];
const ENAMEL = [O.nightLo, O.night, O.nightMid, O.nightHi];
const brass = (q, k = 0, seed = 0) => metal(BRASS, q, k + (q.ny > 0.55 ? 1 : 0), 5, 40 + seed);
const enamel = (q, k = 0) => ENAMEL[Math.max(0, Math.min(3, Math.round(1.3 + k + q.ny * 0.9 + (vnoise(q.x / 5, q.y / 5, q.z / 5, 771) - 0.5) * 0.6)))];
const blued = (q) => (q.d > 0 ? 0 : q.ny + q.nz * 0.5 > 0.25 ? O.bluedHi : O.blued);

const RIBS = [9.4, 7, 4.6, 2.2, -0.2];
function clockBody() {
  const rib = (z, k) => {
    const [ry, w] = [6.3 - k * 0.42, 5 - k * 0.24];
    const cy = 18.8 + k * 0.3;
    return both((s) => path('rib', [[0, cy + ry, z - 1.6], [s * w * 0.7, cy + ry * 0.74, z - 1], [s * w, cy + 0.6, z], [s * w * 0.78, cy - ry * 0.68, z + 0.9], [0, cy - ry, z + 1.4]], 0.82, 0.7, { hard: true }));
  };
  return carveForm({
    K: 2, pivot: BODY, box: [-8, 8, 10, 29, -16, 15], shell: 0, blend: 1.4, core: O.brassDim,
    shapes: [
      // His breastplate, the shoulders over it, and the rack.
      { ...ell('breast', [0, 18.6, 10.2], [4.6, 6, 4]), d: (x, y, z) => Math.max(ell('', [0, 18.6, 10.2], [4.6, 6, 4]).d(x, y, z), 9.6 - z) },
      path('spine', [[0, 25.4, 9.6], [0, 25.2, 3], [0, 23.6, -4], [0, 24, -9], [0, 22.4, -13]], 1.35, 1.1, { hard: true }),
      path('keel', [[0, 12.6, 10], [0, 12.9, 4], [0, 14.4, -0.6]], 0.95, 0.8, { hard: true }),
      ...RIBS.flatMap(rib),
      // The waist is a spring, and behind it the hips.
      helix('coil', [0, 20.2, -1.6], [0, 20.8, -7.4], 2.9, 0.78, 4),
      path('rod', [[0, 20, 0], [0, 20.8, -8]], 1.1, 1.1, { hard: true }),
      ell('rump', [0, 20.6, -10], [4.2, 4.5, 4.6]),
      hoop('band', [0, 20.6, -7.4], 3.7, 0.7, 'z', { h: 1.2 }),
      lathe('boss', [0, 26.6, 5], [[0, 1.5], [1.4, 2.1]], 'y'),
    ],
    paint(q) {
      if (q.d > 0) return 0;
      const { tag, x, y, z } = q;
      if (tag === 'coil') return blued(q);
      if (tag === 'rod') return O.steelLo;
      if (tag === 'spine') return mod(z, 2.4) < 0.5 ? O.brassLo : q.ny > 0.5 ? O.brassHi : O.brassMid;
      if (tag === 'keel' || tag === 'band' || tag === 'boss') return O.brassMid;
      if (tag === 'rib') return Math.abs(q.nx) > 0.6 ? O.brassMid : q.ny > 0 ? O.brassHi : O.brass;
      if (tag === 'breast') {
        if (z < 10.4) return O.brassHi;
        // The Orrery's sun on his chest.
        const r = Math.hypot(x, y - 19);
        const ray = Math.abs(mod((Math.atan2(x, y - 19) / TAU) * 8, 1) - 0.5) * 2;
        return r < 1.4 ? O.brassWhite : r < 4 && ray > r * 0.24 ? O.brassHi : r < 4.6 ? enamel(q, -0.3) : brass(q);
      }
      return Math.abs(x) < 0.5 && y > 22 ? O.brassHi : z < -11.6 ? brass(q) : z < -11.2 ? O.brassHi : enamel(q, 0.2);
    },
  });
}
/** What breathes: a bellows with a fire in it. */
const LUNG = [0, 19, 4.6];
const lung = () => carveForm({
  K: 1.9, pivot: LUNG, box: [-4, 4, 13, 25, -1, 10], shell: 0, blend: 0.5, core: O.copperLo,
  shapes: [0, 1, 2, 3].map((k) => ell('fold', [0, 19, 7.8 - k * 2.2], [3.2 - k * 0.16, 4.7 - k * 0.3, 1.35])),
  paint: (q) => (q.d > 0 ? 0 : q.crease > 0.3 ? fire(0.7) : q.ny > 0.2 ? O.copperHi : O.copper),
});
const KEY = [0, 27.4, 5];
const key = () => carveForm({
  K: 2.2, pivot: KEY, box: [-5, 5, 26, 36, 3, 7], shell: 0, blend: 0.6, core: O.brassDim,
  shapes: [path('shaft', [[0, 26.6, 5], [0, 31, 5]], 0.75, 0.75, { hard: true }), ...both((s) => [hoop('bow', [s * 2.2, 32.6, 5], 1.9, 0.75, 'z', { h: 1.3 })]), ell('knot', [0, 32.2, 5], [0.9, 1.5, 0.9], { hard: true })],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'shaft' ? O.steelMid : q.ny > 0.3 ? O.brassHi : O.brassMid),
});

const clockNeck = (i) => {
  const [a, b] = [NECK[i], NECK[i + 1] || HEAD];
  const r = 3.4 - i * 0.55;
  return carveForm({
    K: 2, pivot: a, box: around(a, b, [5, 5, 5]), shell: 0, blend: 0.8, core: O.brassDim,
    shapes: [path('neck', [a, b], r, r - 0.4), ...[0.06, 0.52].map((t) => ell('lame', [0, a[1] + (b[1] - a[1]) * t + 0.3, a[2] + (b[2] - a[2]) * t], [r + 0.65, 0.95, r + 0.75], { hard: true, rot: [0.78, 0, 0] }))],
    paint: (q) => (q.d > 0 ? 0 : q.tag === 'lame' ? brass(q, 0.6) : enamel(q, -0.4)),
  });
};

/** A tooth from a gum at `a`, down (or up) to `b`. */
const tooth = (a, b, r = 0.42) => path('fang', [a, b], r, 0.1, { hard: true });
function clockHead() {
  return carveForm({
    K: 2.5, pivot: HEAD, box: [-6, 6, 25, 40, 9, 32], shell: 0, blend: 1.1, core: O.brassDim,
    shapes: [
      ell('skull', [0, 31, 17], [3.4, 3.1, 4.2]),
      path('snout', [[0, 30.6, 19], [0, 29.9, 24], [0, 29.4, 28.8]], 2.35, 1.45),
      ell('nose', [0, 30, 29.8], [1.15, 0.95, 0.9], { hard: true }),
      path('ridge', [[0, 34, 14.4], [0, 33.6, 18], [0, 32.4, 21], [0, 31.4, 26.6]], 0.7, 0.5, { hard: true }),
      ...both((s) => [
        // Each lamp has a hood and a rim.
        lathe('lamp', [s > 0 ? 1.7 : -3.9, 31.7, 20], [[0, 1.5], [2.2, 1.5]], 'x'),
        path('hood', [[s * 3.5, 32.6, 17.8], [s * 3.4, 33.6, 20], [s * 2.6, 32.8, 21.8]], 0.7, 0.45, { hard: true }),
        path('ear', [[s * 2.5, 33, 15.8], [s * 3.4, 35.6, 13.4], [s * 3.3, 37.4, 10]], 1.5, 0.2, { hard: true, flat: 0.55 }),
        lathe('bolt', [s > 0 ? 2.4 : -4, 28.4, 17.6], [[0, 1.4], [1.6, 1.2]], 'x'),
        tooth([s * 1.05, 28.9, 28], [s * 1.05, 26.6, 28.4], 0.5),
        ...[0, 1, 2, 3].map((k) => tooth([s * (1.3 + k * 0.18), 28.8, 26.4 - k * 1.5], [s * (1.35 + k * 0.18), 27.5, 26.5 - k * 1.5])),
      ]),
    ],
    paint(q) {
      if (q.d > 0) return 0;
      const { x, y, z, tag } = q;
      const ax = Math.abs(x);
      if (tag === 'fang') return O.steelHi;
      if (tag === 'nose') return O.soot;
      if (tag === 'ridge' || tag === 'hood') return O.brassHi;
      if (tag === 'bolt') return Math.hypot(y - 28.4, z - 17.6) < 0.6 ? O.brassLo : O.brassHi;
      if (tag === 'lamp') { const r = Math.hypot(y - 31.7, z - 20); return ax > 3.4 && r < 1.05 ? (r < 0.55 ? 0xffffff : 0xffe49a) | GLOW : O.brassLo; }
      if (tag === 'ear') return q.shape.along(x, y, z) > 0.8 || q.nx * x < 0 ? O.brassHi : enamel(q, 0.4);
      if (q.ny < -0.6 && z > 18) return O.brassLo;
      if (tag === 'snout') return Math.abs(mod(z, 3.2)) < 0.42 || y < 29 ? O.brassHi : z > 27 ? brass(q) : enamel(q, 0.2);
      return z < 14.4 ? O.brassMid : enamel(q, 0.3);
    },
  });
}
const clockJaw = () => carveForm({
  K: 2.5, pivot: JAW, box: [-5, 5, 24.6, 31, 14, 31], shell: 0, blend: 0.8, core: O.brassDim,
  shapes: [path('jaw', [[0, 27.8, 18.6], [0, 27, 23], [0, 27.2, 27.8]], 1.7, 0.95), ...both((s) => [
    path('arm', [[s * 2.7, 28.4, 17.6], [s * 1.8, 27.4, 20.6]], 0.8, 0.6, { hard: true }), tooth([s * 0.8, 27.4, 27.6], [s * 0.85, 29.3, 28.1], 0.42), ...[0, 1, 2].map((k) => tooth([s * (1 + k * 0.2), 27.6, 25.8 - k * 1.6], [s * (1.05 + k * 0.2), 28.7, 25.9 - k * 1.6], 0.36)),
  ])],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'fang' ? O.steelHi : q.tag === 'arm' ? O.brassHi : q.ny > 0.5 ? fire(0.5) : brass(q)),
});

const clockUpper = ({ side: s, front, hip, knee }) => {
  const [hx, hy, hz] = hip;
  return carveForm({
    K: 2, pivot: hip, box: around(hip, knee, [3.6, 3.4, 5, 5, 5, 5.6]), shell: 0, blend: 1.2, core: O.nightLo,
    shapes: [
      ell('limb', [hx + s * 0.1, hy - 1.4, hz + (front ? -0.4 : 0.8)], front ? [2, 4.4, 3.3] : [2.3, 5, 4.4]),
      path('limb', [[hx, hy - 3, hz + (front ? -0.8 : 1.4)], knee], front ? 2.3 : 2.9, 1.7),
      ell('joint', knee, [1.9, 1.7, 1.7], { hard: true }),
      hoop('cuff', [knee[0], knee[1] + 2.1, knee[2] + (front ? 0.8 : -1.1)], 1.9, 0.6, 'y'),
    ],
    paint: (q) => (q.d > 0 ? 0 : q.tag === 'joint' ? brass(q) : q.tag === 'cuff' ? O.brassHi : Math.abs(q.nx) < 0.3 && Math.abs(q.nz) > 0.7 ? O.brassMid : enamel(q, 0.2)),
  });
};
/** A shin of two rods with a collar at each end, and the spring that goes with it. */
const clockLower = ({ front, knee, hock }) => {
  const at = (t, z = 0) => [0, 1, 2].map((n) => knee[n] + (hock[n] - knee[n]) * t + (n === 2 ? z : 0));
  return carveForm({
    K: 2.1, pivot: knee, box: around(knee, hock, [2.8, 2.8, 3.4]), shell: 0, blend: 0.5, core: O.steelLo,
    shapes: [
      path('rod', [at(0, 0.7), at(1, 0.5)], 0.95, 0.8, { hard: true }), helix('coil', at(0.12, front ? -0.9 : -1), at(0.9, -0.8), 0.95, 0.42, 6),
      ell('collar', at(0.02), [1.75, 1.2, 1.9], { hard: true }), ell('collar', at(0.98), [1.6, 1.4, 1.7], { hard: true }),
    ],
    paint: (q) => (q.d > 0 ? 0 : q.tag === 'rod' ? (q.nz > 0.3 ? O.steelHi : O.steelMid) : q.tag === 'coil' ? blued(q) : brass(q, 0.3)),
  });
};
const clockCannon = ({ hock, paw }) => carveForm({
  K: 2.1, pivot: hock, box: around(hock, paw, [2.6, 2, 2.6]), shell: 0, blend: 0.7, core: O.brassDim,
  shapes: [path('bone', [hock, paw], 1.35, 1.2), hoop('cuff', [hock[0], hock[1] * 0.45 + paw[1] * 0.55, hock[2] * 0.45 + paw[2] * 0.55], 1.35, 0.45, 'y')],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'cuff' ? O.brassHi : brass(q)),
});
const pawForm = (skin, claw, core) => ({ paw: [x, y, z] }) => carveForm({
  K: 2.3, pivot: [x, y, z], box: [x - 3.4, x + 3.4, 0, y + 2.4, z - 2.6, z + 6.4], shell: 0, blend: 0.45, core,
  shapes: [
    ell('pad', [x, 1.7, z + 0.4], [2, 1.7, 2.3]),
    ...[-1.5, -0.5, 0.5, 1.5].flatMap((k) => [
      ell('toe', [x + k * 1.06, 1.15, z + 2.5 - Math.abs(k) * 0.5], [0.72, 1.15, 1.6]),
      path('claw', [[x + k * 1.1, 1.3, z + 3.6 - Math.abs(k) * 0.5], [x + k * 1.16, 1.2, z + 4.7 - Math.abs(k) * 0.5], [x + k * 1.18, 0.3, z + 5.3 - Math.abs(k) * 0.5]], 0.42, 0.1, { hard: true }),
    ]),
  ].map(floored),
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'claw' ? claw : skin(q)),
});
const clockPaw = pawForm((q) => brass(q, q.tag === 'toe' ? 0.6 : 0), O.steelHi, O.brassDim);
const clockTail = (i) => {
  const [a, b] = [TAIL[i], TAIL[i + 1]];
  const r = 1.35 - i * 0.24;
  return carveForm({
    K: 2.1, pivot: a, box: around(a, b, [2.6, 2.6, 2.8]), shell: 0, blend: 0.4, core: O.brassDim,
    shapes: [...[0.08, 0.36, 0.64, 0.92].map((t, k) => ell(k % 2 ? 'dark' : 'bead', [0, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t], r - k * 0.05)), ...(i === 3 ? [ell('ball', b, 1.5, { hard: true })] : [])],
    paint: (q) => (q.d > 0 ? 0 : q.tag === 'dark' ? blued(q) : q.tag === 'ball' ? O.brassHi : brass(q)),
  });
};

/** The wheels in its shoulders and its hips. */
const COGS = LEGS.map((L) => ({ id: `${L.id}g`, on: `${L.id}u`, side: L.side, r: L.front ? 2.5 : 2.9, at: [L.hip[0] + L.side * (L.front ? 2.2 : 2.5), L.hip[1] - 1, L.hip[2] + (L.front ? -0.4 : 0.6)] }));

/* ------------------------------------------------------------ velvet, iron and bone ------------------------------------------------------------ */

const COAT = [0x0d0a13, 0x1b1724, 0x2e283a, 0x4b435a, 0x766b88];
const HIDE = [0x3a2830, 0x5a424a, 0x86686c];
const IRON = alloy(C.ironLo, C.iron, C.ironMid, C.ironHi, C.edge);
/** Wet velvet: black, but wherever it turns to the sky it takes the light in long streaks. */
const coat = (q, k = 0, seed = 0) => COAT[Math.max(0, Math.min(4, Math.round(1.45 + k + q.ny * 1.15 + (vnoise(q.x / 1.8, q.y / 2.4, q.z / 6, 780 + seed) - 0.5) * 1.9 - (q.crease > 0.5 ? 1 : 0))))];
const iron = (q, k = 0) => metal(IRON, q, k - 0.6 + (q.ny > 0.5 ? 1 : 0), 4, 44);

function kennelBody() {
  const ribs = [8.4, 6.4, 4.4, 2.4, 0.4, -1.4];
  return carveForm({
    K: 2, pivot: BODY, box: [-8, 8, 9, 31, -16, 16], shell: 0.6, blend: 1.7, core: COAT[1],
    shapes: [
      ell('coat', [0, 18.4, 8], [4.5, 6.4, 5.6]),
      path('coat', [[0, 19, 7], [0, 19.6, 0], [0, 20.8, -5], [0, 20.8, -10]], 4.5, 3.1, { pow: 0.6 }),
      ell('coat', [0, 21.6, -10], [3.9, 3.9, 4.6]),
      ...both((s) => [ell('coat', [s * 2.2, 23.6, 7.4], [2, 2.7, 3.6]), ell('coat', [s * 1.9, 24, -10.4], [1.4, 1.7, 3])]),
      // Every rib of it, and every bone in its back.
      ...ribs.flatMap((z, k) => both((s) => path('rib', [[s * 1.8, 23.4 - k * 0.1, z - 1.6], [s * (4.3 - k * 0.16), 20.8, z - 0.6], [s * (4.45 - k * 0.24), 17.6, z + 0.3], [s * (2.8 - k * 0.2), 14 + k * 0.62, z + 1.2]], 0.62, 0.42, { hard: true }))),
      ...Array.from({ length: 11 }, (_, k) => ell('bone', [0, 24.9 - Math.sin((k / 10) * Math.PI) * 1.15 + (k > 8 ? -0.7 : 0), 8.6 - k * 2.1], [0.75, 0.9, 0.8])),
      // Hackles.
      ...Array.from({ length: 9 }, (_, k) => path('hackle', [[(k % 2 ? 0.7 : -0.7), 24.6, 11 - k * 1.5], [(k % 2 ? 1.1 : -1.1), 27 - k * 0.12, 9.4 - k * 1.5], [(k % 2 ? 1 : -1), 28.4 - k * 0.2, 6.6 - k * 1.5]], 1.05, 0.12, { hard: true })),
      // The harness of the hunt: a girth, a breast strap and a ring for the leash.
      { ...hoop('strap', [0, 18.8, 2.6], 5.3, 0.75, 'z', { sq: 1.14, h: 1.6 }), girth: true },
      ...both((s) => path('strap', [[s * 4.6, 21.4, 2.6], [s * 5.6, 19.4, 7.6], [s * 3.9, 17.2, 12.2], [0, 16.6, 13.9]], 0.85, 0.85, { hard: true })),
      ell('badge', [0, 16.8, 14.2], [2, 2.2, 1], { hard: true }),
      ...both((s) => ell('buckle', [s * 5.4, 19, 2.6], [0.9, 1.6, 1.6], { hard: true })),
    ],
    paint(q) {
      const { tag, x, y } = q;
      if (q.d > 0) return 0;
      if (tag === 'strap') return riveted(Math.atan2(x, y - 18.8) * 5.3, q.shape.girth ? q.z - 2.6 : 0.3, 2.4, 0.5) ? C.silverHi : Math.abs(q.z - 2.6) > 0.7 && q.shape.girth ? C.oxLo : q.ny > 0.3 ? C.oxHi : C.ox;
      if (tag === 'buckle') return C.silverHi;
      if (tag === 'badge') { const r = Math.hypot(x, y - 16.8); return r < 0.8 ? C.rose : C.silverMid; }
      if (tag === 'rib') return q.ny > 0.1 ? COAT[4] : COAT[3];
      if (tag === 'bone') return COAT[4];
      if (tag === 'hackle') return COAT[q.shape.along(x, y, q.z) > 0.6 ? 3 : 1];
      // Its belly is bald.
      if (q.ny < -0.72) return HIDE[vnoise(x / 2, y / 2, q.z / 2, 7) > 0.5 ? 1 : 0];
      return coat(q);
    },
  });
}
const kennelNeck = (i) => {
  const [a, b] = [NECK[i], NECK[i + 1] || HEAD];
  const r = 3.2 - i * 0.4;
  return carveForm({
    K: 2, pivot: a, box: around(a, b, [5.2, 5.2, 5.2]), shell: 0, blend: 1, core: COAT[1],
    shapes: [path('coat', [a, b], r, r - 0.4), ...both((s) => path('cord', [[s * 1.7, a[1] - 0.8, a[2] + 1.6], [s * 1.6, b[1] - 1.4, b[2] + 1]], 0.9, 0.7)), ...[0, 1].map((k) => path('hackle', [[0, a[1] + 1.4 + k * 1.8, a[2] - 1.4 + k * 1.8], [0, a[1] + 3.8 + k * 1.8, a[2] - 3 + k * 1.6], [0, a[1] + 4.6 + k * 1.8, a[2] - 5.2 + k * 1.6]], 1.1, 0.12, { hard: true }))],
    paint: (q) => (q.d > 0 ? 0 : q.tag === 'hackle' ? COAT[q.shape.along(q.x, q.y, q.z) > 0.55 ? 3 : 1] : coat(q, q.tag === 'cord' ? 0.4 : 0, 2)),
  });
};
/** The collar: eight links of it, a thorn standing out of each, and the ring the chain is on. */
const COLLAR = [0, 25.4, 12.6];
const TIP = [0, Math.SQRT1_2, Math.SQRT1_2];
const collar = () => {
  const at = (a, r, up = 0) => [Math.sin(a) * r, COLLAR[1] + Math.cos(a) * r * TIP[1] + up * TIP[1], COLLAR[2] - Math.cos(a) * r * TIP[2] + up * TIP[2]];
  return carveForm({
    K: 2.2, pivot: COLLAR, box: [-9, 9, 16, 35, 3, 22], shell: 0, blend: 0.4, core: C.ironLo,
    shapes: Array.from({ length: 8 }, (_, k) => {
      const a = ((k + 0.5) / 8) * TAU;
      return [
        ell('link', at(a, 4.1), [1.75, 1.35, 1.35], { hard: true, rot: [0, 0, -a] }),
        ell('rivet', at(a + TAU / 16, 4.2), [0.7, 0.85, 0.85], { hard: true }),
        path('thorn', [at(a, 4.8), at(a, 6.6, 0.2), at(a, 8, 0.9)], 0.95, 0.1, { hard: true }),
      ];
    }).flat(),
    paint: (q) => (q.d > 0 ? 0 : q.tag === 'thorn' ? (q.shape.along(q.x, q.y, q.z) > 0.45 ? C.edge : C.ironHi) : q.tag === 'rivet' ? C.ironLo : iron(q)),
  });
};
const CHAIN = [[0, 21.6, 15.6], [0, 18, 15.8], [0, 14.4, 16]];
const chain = (i) => {
  const [x, y, z] = CHAIN[i];
  return carveForm({
    K: 2.2, pivot: CHAIN[i], box: [x - 2, x + 2, y - 5, y + 1.4, z - 2, z + 2], shell: 0, blend: 0.3, core: C.ironLo,
    shapes: [0, 1, 2].map((k) => { const s = hoop('link', [x, y - 0.4 - k * 1.3, z], 0.66, 0.34, k % 2 ? 'x' : 'z'); return { ...s, hard: true, d: (px, py, pz) => s.d(px, (py - (y - 0.4 - k * 1.3)) * 0.78 + (y - 0.4 - k * 1.3), pz) }; }),
    paint: (q) => (q.d > 0 ? 0 : q.ny > 0.2 ? C.ironHi : C.ironMid),
  });
};

function kennelHead() {
  return carveForm({
    K: 2.5, pivot: HEAD, box: [-6.4, 6.4, 25, 39, 8.4, 32], shell: 0, blend: 1.2, core: COAT[1],
    shapes: [
      ell('coat', [0, 30.8, 16.8], [3.3, 3, 4.2]),
      path('coat', [[0, 30.6, 19], [0, 30, 24], [0, 29.5, 28.4]], 2.3, 1.55),
      ell('nose', [0, 30.2, 29.6], [1.25, 1, 0.9], { hard: true }),
      ...both((s) => [
        ell('coat', [s * 2.4, 29.4, 17.8], [1.5, 1.9, 2.5]),
        path('brow', [[s * 3.1, 32, 17.6], [s * 2.6, 33, 20], [s * 1, 31.9, 22.6]], 0.85, 0.5),
        // One ear is whole.
        path('ear', s > 0 ? [[2.5, 32.8, 15.4], [3.9, 35.6, 13], [4.4, 37, 9.8]] : [[-2.5, 32.8, 15.4], [-3.8, 34.8, 13.4], [-4.1, 35.4, 12]], 1.55, s > 0 ? 0.15 : 0.8, { hard: true, flat: 0.55 }),
        // Its lips do not cover them.
        path('gum', [[s * 1.2, 28.8, 27.8], [s * 1.75, 28.7, 24], [s * 1.9, 28.6, 20.6]], 0.42, 0.42, { hard: true }),
        tooth([s * 1.1, 28.7, 27.8], [s * 1.15, 26, 28.1], 0.55),
        ...[0, 1, 2, 3, 4].map((k) => tooth([s * (1.4 + k * 0.13), 28.6, 26.3 - k * 1.35], [s * (1.5 + k * 0.13), 27.2 - (k % 2) * 0.3, 26.4 - k * 1.35], 0.44)),
      ]),
    ],
    paint(q) {
      if (q.d > 0) return 0;
      const { x, y, z, tag } = q;
      const ax = Math.abs(x);
      if (tag === 'fang') return q.shape.along(x, y, z) < 0.3 ? C.bone : C.boneHi;
      if (tag === 'gum') return 0x7a2030;
      if (tag === 'nose') return q.ny > 0.4 ? 0x3a3038 : 0x100c10;
      if (q.ny < -0.6 && z > 18.6 && ax < 1.7) return 0x5a1420;
      if (ax > 1.2 && z > 19 && z < 22.4 && y > 30.4) {
        const r = Math.hypot((z - 20.8) / 1.5, (y - 31.4 - (20.8 - z) * 0.3) / 0.72);
        if (r < 1) return (r < 0.5 ? 0xffc0a0 : 0xff2a30) | GLOW;
        if (r < 1.7) return COAT[0];
      }
      if (tag === 'ear') return q.nz > 0.55 ? HIDE[1] : coat(q, 0.3, 3);
      // Old scars across its muzzle.
      if (z > 23 && y > 30.4 && Math.abs(mod(z + x * 0.9, 2.3)) < 0.42 && z < 27) return HIDE[2];
      return coat(q, tag === 'brow' ? 0.8 : z > 23 ? 0.5 : 0.1, 4);
    },
  });
}
const kennelJaw = () => carveForm({
  K: 2.5, pivot: JAW, box: [-5, 5, 23, 31, 14, 31.4], shell: 0, blend: 0.8, core: COAT[1],
  shapes: [
    path('coat', [[0, 27.9, 18.2], [0, 27.1, 22], [0, 27.3, 27.6]], 1.75, 1), ...both((s) => [path('coat', [[s * 2.2, 28.6, 17.4], [s * 1.5, 27.6, 20.8]], 1, 0.8), tooth([s * 0.85, 27.6, 27.4], [s * 0.95, 29.7, 27.9], 0.46), ...[0, 1, 2, 3].map((k) => tooth([s * (1.05 + k * 0.16), 27.7, 25.6 - k * 1.4], [s * (1.1 + k * 0.16), 28.9, 25.7 - k * 1.4], 0.38))]),
    path('tongue', [[0, 28.2, 21], [0, 28.4, 25], [0.2, 28.2, 27.6], [0.7, 26.6, 29.4], [0.8, 24.8, 29.4]], 0.85, 0.55, { hard: true, flat: 1.3 }),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'fang' ? C.boneHi : q.tag === 'tongue' ? (Math.abs(q.x) < 0.24 ? 0x8a2434 : 0xb03a48) : q.ny > 0.5 ? 0x5a1420 : coat(q, 0.2, 5)),
});

const kennelUpper = ({ side: s, front, hip, knee }) => {
  const [hx, hy, hz] = hip;
  return carveForm({
    K: 2, pivot: hip, box: around(hip, knee, [4, 3, 5.2, 4.4, 5, 6]), shell: 0, blend: 1.4, core: COAT[1],
    shapes: [
      ell('coat', [hx + s * 0.1, hy - 0.8, hz + (front ? -0.2 : 0.6)], front ? [1.8, 4.8, 2.9] : [2.1, 4.8, 4.4]),
      path('coat', [[hx, hy - 3, hz + (front ? -0.8 : 1.6)], knee], front ? 2.2 : 2.7, 1.5), ell('coat', knee, [1.6, 1.5, 1.6]),
      // The blade of its shoulder, or the point of its hip, through the skin.
      path('bone', front ? [[hx + s * 1.1, hy + 3, hz - 1.4], [hx + s * 1.5, hy - 3, hz + 1]] : [[hx + s * 0.9, hy + 2.8, hz + 0.6], [hx + s * 1.6, hy - 1.4, hz + 1.6]], 0.7, 0.5),
    ],
    paint: (q) => (q.d > 0 ? 0 : q.tag === 'bone' ? COAT[q.ny > -0.2 ? 4 : 3] : coat(q, (q.x - hx) * s < -1 ? -0.8 : 0.1, 6)),
  });
};
const kennelLower = ({ side: s, front, knee, hock }) => carveForm({
  K: 2.1, pivot: knee, box: around(knee, hock, [2.8, 2.8, 3.6]), shell: 0, blend: 0.9, core: COAT[1],
  shapes: [path('coat', [knee, hock], 1.5, 1.05), path('coat', [[knee[0], knee[1] - 0.6, knee[2] - 0.9], [(knee[0] + hock[0]) / 2, (knee[1] + hock[1]) / 2, (knee[2] + hock[2]) / 2 - 0.8]], front ? 0.9 : 1.3, 0.6), ell('coat', hock, [1.2, 1.3, front ? 1.2 : 1.6]), ...(front ? [path('wisp', [[knee[0], knee[1] - 0.4, knee[2] - 1.2], [knee[0], knee[1] - 2.4, knee[2] - 2.8]], 0.7, 0.1, { hard: true })] : [])],
  paint: (q) => (q.d > 0 ? 0 : q.nz > 0.75 ? COAT[3] : coat(q, (q.x - knee[0]) * s < -0.8 ? -0.5 : 0.2, 7)),
});
const kennelCannon = ({ front, hock, paw }) => carveForm({
  K: 2.1, pivot: hock, box: around(hock, paw, [2.8, 2, 2.8]), shell: 0, blend: 0.8, core: COAT[1],
  shapes: [path('coat', [hock, paw], 1.05, 1.05), ...(front ? [] : [0, 1].map((k) => hoop('rag', [hock[0], hock[1] - 2 - k * 1.1, hock[2] + 0.8 + k * 0.4], 1.05, 0.42, 'y')))],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'rag' ? (q.ny > 0 ? C.linen : C.linenLo) : coat(q, 0.4, 8)),
});
const kennelPaw = pawForm((q) => coat(q, q.tag === 'toe' ? 0.9 : 0.4, 9), C.boneHi, COAT[1]);
const kennelTail = (i) => {
  const [a, b] = [TAIL[i], TAIL[i + 1]];
  return carveForm({
    K: 2.1, pivot: a, box: around(a, b, [2.4, 3.4, 2.4]), shell: 0, blend: 0.6, core: COAT[1],
    shapes: [path('coat', [a, b], 1.35 - i * 0.26, 1.1 - i * 0.26), ...[0.3, 0.8].map((t) => { const c = [0, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; return path('wisp', [c, [0, c[1] - 1.4, c[2] - 0.9], [0, c[1] - 2.4 + i * 0.2, c[2] - 2]], 0.7 - i * 0.08, 0.1, { hard: true }); })],
    paint: (q) => (q.d > 0 ? 0 : q.tag === 'wisp' ? COAT[2] : coat(q, 0.3, 10)),
  });
};

/* ------------------------------------------------------------ putting them together ------------------------------------------------------------ */

const bones = (m) => [
  { id: 'body', parent: null, pivot: BODY, make: m.body },
  ...NECK.map((at, i) => ({ id: `neck${i}`, parent: i ? 'neck0' : 'body', pivot: at, make: () => m.neck(i) })),
  { id: 'head', parent: 'neck1', pivot: HEAD, make: m.head },
  { id: 'jaw', parent: 'head', pivot: JAW, make: m.jaw },
  ...TAIL.slice(0, -1).map((at, i) => ({ id: `tail${i}`, parent: i ? `tail${i - 1}` : 'body', pivot: at, make: () => m.tail(i) })),
  ...LEGS.flatMap((L) => [
    { id: `${L.id}u`, parent: 'body', pivot: L.hip, make: () => m.upper(L) },
    { id: `${L.id}l`, parent: `${L.id}u`, pivot: L.knee, make: () => m.lower(L) },
    { id: `${L.id}c`, parent: `${L.id}l`, pivot: L.hock, make: () => m.cannon(L) },
    { id: `${L.id}p`, parent: `${L.id}c`, pivot: L.paw, make: () => m.paw(L) },
  ]),
];
const SPEC = {
  clock: [
    ...bones({ body: clockBody, neck: clockNeck, head: clockHead, jaw: clockJaw, tail: clockTail, upper: clockUpper, lower: clockLower, cannon: clockCannon, paw: clockPaw }),
    { id: 'lung', parent: 'body', pivot: LUNG, make: lung },
    { id: 'key', parent: 'body', pivot: KEY, make: key },
    ...COGS.map((w) => ({ id: w.id, parent: w.on, pivot: w.at, make: () => wheel({ r: w.r, thick: 0.45, K: 2.2, spokes: 4, deep: 0.6, teeth: 12 }) })),
  ],
  kennel: [
    ...bones({ body: kennelBody, neck: kennelNeck, head: kennelHead, jaw: kennelJaw, tail: kennelTail, upper: kennelUpper, lower: kennelLower, cannon: kennelCannon, paw: kennelPaw }),
    { id: 'collar', parent: 'neck0', pivot: COLLAR, make: collar },
    ...CHAIN.map((at, i) => ({ id: `chain${i}`, parent: i ? `chain${i - 1}` : 'neck0', pivot: at, make: () => chain(i) })),
  ],
};

const kinds = {};
function build(name) {
  const kind = (kinds[name] ||= forgedKind(SPEC[name], S));
  const { root, groups: g, mat } = forged(kind);
  const legs = LEGS.map((L) => legOf(L, { u: g[`${L.id}u`], l: g[`${L.id}l`], c: g[`${L.id}c`], p: g[`${L.id}p`] }, BODY));
  const parts = {
    unit: S, body: g.body, at: [BODY[1], BODY[2]], neck: NECK.map((_, i) => g[`neck${i}`]), head: g.head, jaw: g.jaw, tail: TAIL.slice(0, -1).map((_, i) => g[`tail${i}`]),
    haunch: [1.4, -9.4], withers: [1.6, 8], legs, eyes: g.head,
    lung: g.lung, key: g.key, cogs: name === 'clock' ? COGS.map((w) => ({ g: g[w.id], turn: w.side })) : [],
    chain: name === 'kennel' ? CHAIN.map((_, i) => g[`chain${i}`]) : [],
    strikers: [{ node: g.jaw, kind: 'claw' }, ...legs.filter((l) => l.front).map((l) => ({ node: l.p, kind: 'claw' }))],
  };
  return { root, mat, parts, tris: kind.tris };
}
export const buildClockHound = () => build('clock');
export const buildKennelHound = () => build('kennel');
