import { both, carveForm, ell, hoop, path, vnoise } from '../giantForm.js';
import { GLOW } from '../piratePaint.js';
import { alloy, around, forged, forgedKind, metal, mod, riveted } from './bullForm.js';
import { C } from './castleKit.js';
import { legOf } from './fourLegs.js';

/**
 * The Kennel Hound of Castle Sangrave, carved with src/entities/giantForm.js on a coursing dog's bones, deep in the chest
 * and nothing at the waist, half as tall again as a real one: wet black velvet over a rack of ribs, red eyes, an iron
 * collar with a thorn on every link, the harness of the hunt gone to rags, and a yard of the chain it was kept on.
 * +z is forward, +y is up, x > 0 is its left. A design unit is S metres at its own size.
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

/** A tooth from a gum at `a`, down (or up) to `b`. */
const tooth = (a, b, r = 0.42) => path('fang', [a, b], r, 0.1, { hard: true });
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

/* ------------------------------------------------------------ putting it together ------------------------------------------------------------ */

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
const SPEC = [
  ...bones({ body: kennelBody, neck: kennelNeck, head: kennelHead, jaw: kennelJaw, tail: kennelTail, upper: kennelUpper, lower: kennelLower, cannon: kennelCannon, paw: kennelPaw }),
  { id: 'collar', parent: 'neck0', pivot: COLLAR, make: collar },
  ...CHAIN.map((at, i) => ({ id: `chain${i}`, parent: i ? `chain${i - 1}` : 'neck0', pivot: at, make: () => chain(i) })),
];

let kind;
export function buildKennelHound() {
  kind ||= forgedKind(SPEC, S);
  const { root, groups: g, mat } = forged(kind);
  const legs = LEGS.map((L) => legOf(L, { u: g[`${L.id}u`], l: g[`${L.id}l`], c: g[`${L.id}c`], p: g[`${L.id}p`] }, BODY));
  const parts = {
    unit: S, body: g.body, at: [BODY[1], BODY[2]], neck: NECK.map((_, i) => g[`neck${i}`]), head: g.head, jaw: g.jaw, tail: TAIL.slice(0, -1).map((_, i) => g[`tail${i}`]),
    haunch: [1.4, -9.4], withers: [1.6, 8], legs, eyes: g.head,
    chain: CHAIN.map((_, i) => g[`chain${i}`]),
    strikers: [{ node: g.jaw, kind: 'claw' }, ...legs.filter((l) => l.front).map((l) => ({ node: l.p, kind: 'claw' }))],
  };
  return { root, mat, parts, tris: kind.tris };
}
