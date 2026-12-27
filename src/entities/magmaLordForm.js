import { BAKED, CIN_U, CRUST, DEEP, FIRE, GLASS, HOT, RED, WHITE, columnC, crust, flame, flameC, glassC, joinCinder, melt, prism } from './cinderForm.js';
import { ell, horn, less, loft, path, plates, ramp01, slab, toneAt, vnoise } from './giantForm.js';
import { cut, fist, lit, palm } from './manForm.js';

/**
 * Kharzul, the Magma Lord, carved in pieces of the stuff of src/entities/cinderForm.js: the mountain, got up on two legs. The cone of it
 * is his back, with the crater smoking behind his head and lava running down between his shoulders; the heart of it burns behind ribs of
 * basalt; the columns that stand along its foot are his shoulders and his forearms; and from his belt hangs a fall of lava that has
 * cooled in ropes and is alight yet at the hem. His skull is the fire itself. He wears the rock over it for a face, in two halves.
 * His maul is a boulder of black glass, spiked, in the grip of one long column.
 */
const { abs, atan2, cos, floor, hypot, max, min, sin, PI } = Math;

/** Each joint from the one it hangs on. */
export const LORD_BONES = {
  hip: 22, waist: 2, neck: [0, 14.6, 6.4], shoulder: [15.6, 12.4, 0.4], arm: 10.8, grip: 12.8, wrist: 12.8, leg: [6.6, 0, 0], thigh: 9, shin: 9.4, sole: 3.6,
};

/** Rock that came out as froth and rusted; what settles on every ledge of him; what the vents leave round their lips; and lava that has cooled in ropes. */
/** His basalt is blacker than his people's, and bluer. */
const BASALT = [0x131216, 0x222026, 0x36333a, 0x4c484f, 0x686268, 0x8a8385];
/** The rock of his face, bleached. */
const IDOL = [0x1f1b19, 0x3a3430, 0x5c544d, 0x81776d, 0xa79b8e, 0xccc0b0];
const SCORIA = [0x1b0a07, 0x311510, 0x4a221a, 0x663328, 0x84473a];
const ASH = [0x35312e, 0x524d49, 0x726c66, 0x948d85, 0xb3aca2];
const SULPHUR = [0x4a3a14, 0x7d611c, 0xb08c2a, 0xd8b848];
const ROPE = [0x0c0a0b, 0x1a1617, 0x2c2627, 0x443d3e, 0x635b5a, 0x8a817d];

const SLABS = plates(9.6, 611, 0.85);
const SCALES = plates(7.4, 612, 1.1);

/** Ash lies wherever it can. */
const ashen = (q, c, at = 0.72) => (c && q.ny > at && vnoise(q.x * 0.34, q.y * 0.34, q.z * 0.34, 613) > 0.42 ? toneAt(ASH, 0.42 + (vnoise(q.x * 0.9, q.y * 0.9, q.z * 0.9, 614) - 0.4) * 0.7) : c);

/* ------------------------------------------------------------ his body ------------------------------------------------------------ */

const TRUNK = loft('crust', 'y', [[-4, 0, 0, 8.4, 6.8, 6.6], [0, 0, 0, 9.8, 7.8, 7.4], [4, 0, 0, 11.6, 8.8, 8.6], [8.4, 0, 0, 13.2, 9, 9.4], [12.2, 0, -0.6, 12.8, 7.6, 9.8], [15.2, 0, -1, 9.4, 5.6, 8], [17.4, 0, -0.6, 5.2, 3.8, 5]]);
/** The cone: from the small of his back, `LEAN` back from upright, `TALL` to the lip. */
const LEAN = 0.82;
const FOOT = [0, 8, -4.6];
const TALL = 16;
const LIP = 5.2;
const [UP_Y, UP_Z] = [cos(LEAN), -sin(LEAN)];
/** (x, y, z) as the cone has it: how far up it, how far out, and which way round, 0 where it faces back and down. */
function onCone(x, y, z) {
  const [b, c] = [y - FOOT[1], z - FOOT[2]];
  const h = b * UP_Y + c * UP_Z;
  const v = b * -UP_Z + c * UP_Y;
  return { h, r: hypot(x * 0.9, v), a: atan2(x, -v) };
}
/** Its lip, broken down on the side the lava leaves by. */
const lip = (a) => TALL + 0.9 * sin(a * 3 + 1.1) + 0.6 * sin(a * 7) - 3 * max(0, 1 - abs(a) / 0.6);
/** Its side: gullied, and stepped where one flow lies on another. */
const LAYER = 2.7;
const layer = (h, a) => h / LAYER + 0.22 * sin(a * 2.3) + 0.1 * sin(a * 5 + 2);
const slope = (h, a) => { const u = layer(h, a); return LIP + 8 * max(0, 1 - h / TALL) ** 1.5 + 0.55 * (1 - (u - floor(u))) + 0.5 * sin(a * 9 + 1.7 * sin(h * 0.5)) * min(1, (TALL - h) / 5); };
const CONE = { tag: 'cone', d(x, y, z) { const { h, r, a } = onCone(x, y, z); return max((r - slope(h, a)) * 0.8, h - lip(a), -h - 6); } };
const CRATER = { d(x, y, z) { const { h, r } = onCone(x, y, z); return max(r - LIP + 1.4 + (TALL - h) * 0.12, TALL - 4.6 - h); } };
/** Where the fire stands in it. */
export const VENT_AT = [0, FOOT[1] + (TALL - 4) * UP_Y, FOOT[2] + (TALL - 4) * UP_Z];
/** How far from the middle of the stream on his back: it winds, and it forks. */
const stream = (h, r, a) => {
  const w = 1.6 * sin(h * 0.46 + 0.6);
  const u = a * r;
  return min(abs(u - w) - 1.5 - 0.5 * vnoise(h * 0.6, 3, 0, 615), h < 9 ? abs(u - w - (9 - h) * 0.62) - 0.95 : 9);
};

/** The hollow his heart hangs in. */
const HOLLOW = ell('', [0, 4.2, 8], [5.6, 5.6, 7.6]);
const BULK = [TRUNK, ell('crust', [0, 11.6, -4.6], [11.6, 6.4, 6.4])];
/** How far (x, y, z) is from him, in the space of his chest: what an arm must stay out of. */
export const girth = (x, y, z) => min(...BULK.map((s) => s.d(x, y, z)), CONE.d(x, y, z));

const chest = () => ({
  K: 1.7, box: [-15, 15, -4.6, 24, -22, 13], blend: 1.4, shell: 1.2, core: CRUST[0], skin: 1.4,
  shapes: [
    ...BULK.map((s) => less(s, HOLLOW)), less(CONE, CRATER),
    // The great plates of his breast, and the ring of columns his neck comes up through.
    ...[-1, 1].flatMap((s) => [less(ell('plate', [s * 6, 11.6, 4.4], [6.2, 4.4, 5], { rot: [0.2, s * 0.34, s * -0.12], hard: true }), HOLLOW), path('yoke', [[s * 12, 14.6, -1.6], [s * 7, 17.2, 0.4], [s * 3.6, 17, 3]], 2.5, 2.1, { hard: true })]),
    path('crust', [[0, 13, 0.4], [0, 17.4, 5.2]], 5, 4),
    slab('sill', [0, -1.5, 6.8], [4.6, 1.1, 2.6], 0.5),
  ],
  paint(q) {
    const { x, y, z, tag, d } = q;
    if (HOLLOW.d(x, y, z) < 0.8 && z > 0 && tag !== 'cone') return d > 0 ? 0 : HOLLOW.d(x, y, z) < 0.25 && z < 8.4 ? melt(q, 0.86 - hypot(x, y - 4) * 0.05 - max(0, z - 5) * 0.08) : BAKED[z > 9 ? 1 : 2];
    if (tag === 'cone') {
      if (d > 0) return 0;
      const { h, r, a } = onCone(x, y, z);
      if (CRATER.d(x, y, z) < 0.3 && h > TALL - 5) return h < TALL - 3.6 ? melt(q, 0.95 - r * 0.05) : BAKED[h > TALL - 2 ? 1 : 3];
      const f = stream(h, r, a);
      if (abs(a) < 1.7 && f < 0) return melt(q, 0.4 + h * 0.03 - max(0, f + 1) * 0.2);
      if (abs(a) < 1.7 && f < 0.7) return BAKED[1];
      const u = layer(h, a);
      const n = floor(u);
      const l = 0.36 + q.ny * 0.24 + q.nz * 0.06 + (vnoise(x * 0.5, y * 0.5, z * 0.5, 616) - 0.5) * 0.4;
      // Sulphur round the lip of it, then ash, and the flows it is built of below that.
      if (h > lip(a) - 1.5 - 0.7 * vnoise(a * 4, h, 0, 617)) return toneAt(SULPHUR, l + 0.3);
      if (h > TALL - 5.6 + 1.4 * sin(a * 6)) return toneAt(ASH, l + 0.1);
      if (u - n > 0.86) return CRUST[0];
      return toneAt([BASALT, SCORIA, CRUST, BASALT, SCORIA, CRUST][((n % 6) + 6) % 6], l);
    }
    const near = hypot(x / 11, (y - 5) / 10, (z - 8) / 12);
    if (tag === 'plate' || tag === 'yoke') {
      if (d > 0) return 0;
      const { edge, id } = SCALES(x + 3, y, z);
      if (tag === 'plate' && edge < 0.2 && id > 0.4) return melt(q, 0.6 - near * 0.3);
      return ashen(q, toneAt(BASALT, 0.34 + q.ny * 0.26 + q.nz * 0.12 + (id - 0.5) * 0.12 + (edge < 0.8 ? 0.1 : 0) - q.crease * 0.3));
    }
    if (tag === 'sill') return d > 0 ? 0 : toneAt(BASALT, 0.4 + q.ny * 0.3);
    return crust(q, SLABS, z < -4 ? 0.3 : 0.86 - near * 0.44, { rise: 1.2, gap: 0.42 });
  },
});

/** The heart of him: a drop of the fire under the mountain, turning over. */
const HEART_AT = [0, 4.2, 4.4];
const heart = () => ({
  K: 1.6, box: [-5, 5, -5, 5.4, -4.4, 4.8], blend: 1.2, core: HOT & 0xffffff,
  shapes: [ell('core', [0, 0, 0.6], [4.6, 4.8, 4.2]), ...[[2.6, 2, 1.6, 1.5], [-2.8, -1.4, 1.8, 1.6], [-1.2, 3, 1.6, 1.3], [1.6, -2.8, 1.8, 1.4]].map(([x, y, z, r]) => ell('core', [x, y, z], r))],
  paint(q) {
    if (q.d > 0) return 0;
    const n = vnoise(q.x * 0.46 + 3, q.y * 0.46, q.z * 0.46, 621);
    // Skin forms on it and tears.
    return n > 0.66 ? (n > 0.72 ? DEEP : RED) : n > 0.54 ? FIRE : hypot(q.x, q.y) < 2.7 ? WHITE : HOT;
  },
});

/** His ribs, three to a side, hung at the flank: columns that have been bent. */
export const RIB_AT = [7.6, 4.2, 6.4];
const rib = (s) => ({
  K: 1.75, box: [-9, 9, -6.6, 6.8, -3.4, 8.4], blend: 0.2, core: CRUST[0],
  shapes: [[4.4, 0.9], [0.3, 0.2], [-3.8, -0.5]].map(([y, r], i) => path('rib', [[s * 0.8, y + 0.3, -1.6], [s * 0.6, y + r * 0.4, 1.8], [s * -2, y - 0.2, 4.4], [s * -4.6, y - 0.9, 5.6], [s * -6.9, y - 1.4 + i * 0.12, 5.7]], 1.3, 0.8, { hard: true })),
  paint(q) {
    if (q.d > 0) return 0;
    const t = q.shape.along(q.x, q.y, q.z);
    if (q.nz < -0.35 || (t > 0.97 && q.nz < 0.3)) return t > 0.3 ? RED : BAKED[3];
    const joint = (t * 6.2) % 1;
    if (joint < 0.1) return CRUST[0];
    return toneAt(BASALT, 0.42 + q.ny * 0.3 + q.nz * 0.14 + ((floor(t * 6.2) * 7) % 3) * 0.05);
  },
});

/** What stands in the crater. */
const vent = () => ({
  K: 1.4, box: [-5.4, 5.4, -1.6, 14.4, -6, 5], blend: 0.4, core: HOT & 0xffffff,
  shapes: [flame(0, -1.2, 0, 13.6, 2.5, 0.8, -2.6, 1), flame(-2, -1.2, 0.8, 9.4, 1.9, -1, -1.6, 3), flame(2.2, -1.2, -0.4, 8.2, 1.8, 1.4, -1.8, 6), flame(0.4, -1.2, 2, 6, 1.4, 0, 0.6, 9)],
  paint: (q) => flameC(q, 0.02),
});

/* ------------------------------------------------------------ head ------------------------------------------------------------ */

const SKULL = loft('skull', 'y', [[-0.8, 0, 1.4, 2.8, 3.6, 3], [0.6, 0, 1, 3.7, 4.6, 4], [2.8, 0, 0.2, 4.8, 5.1, 4.6], [5.4, 0, 0, 5.2, 5.2, 5.2], [8, 0, -0.4, 5, 4.8, 5], [10, 0, -0.8, 3.4, 3.2, 3.6], [10.8, 0, -0.9, 1.6, 1.6, 1.8]]);
const SOCKET = [-1, 1].map((s) => ell('', [s * 2.5, 4.7, 5.2], [1.6, 1.15, 2.4], { rot: [0, 0, s * 0.3] }));
const NOSE = [-1, 1].map((s) => ell('', [s * 0.55, 2.5, 5.6], [0.6, 1, 1.4], { rot: [0, 0, s * 0.3] }));
/** One horn: out, back, and up over him. */
const HORN = (s) => path('horn', [[s * 3.6, 8.2, -0.6], [s * 7.6, 9.6, -1.6], [s * 11, 12.4, -1.6], [s * 12.4, 16.4, 0], [s * 11.2, 20.4, 2]], 2.3, 0.35, { hard: true, pow: 1.2 });
const HORNS = [-1, 1].map(HORN);
/** Between them, the crown: five columns. */
const CROWN = [[0, 8.6, 3, 8, 1.25], [-2.3, 8.4, 2.3, 6, 1.05], [2.3, 8.4, 2.3, 6.4, 1.05], [-4.2, 7.8, 0.6, 4.6, 0.95], [4.2, 7.8, 0.6, 4.4, 0.95], [-1.3, 9, 0.2, 4.6, 1.1], [1.5, 9, -0.4, 5.4, 1.1]].map(([x, y, z, h, r], i) => prism('column', [x, y, z], [x * 0.07, 1, -0.1], h, r, { turn: i * 0.7, cut: [0.3 - i * 0.12, 0.2] }));
const ROOF = plates(5.4, 631, 1);
const head = () => ({
  K: 2.2, box: [-14.4, 14.4, -1.6, 21.6, -7, 7.6], blend: 0.4, core: FIRE & 0xffffff, skin: 1.4,
  shapes: [less(SKULL, ...SOCKET, ...NOSE), slab('teeth', [0, -0.4, 5], [2.5, 0.8, 1.2], 0.3), ...HORNS, ...CROWN, ell('cap', [0, 6.4, -1.4], [5.9, 4.7, 5.6], { hard: true })],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'horn') {
      const t = q.shape.along(x, y, z);
      if (t < 0.12) return toneAt(BASALT, 0.4 + q.ny * 0.3);
      // Glass, ringed, with the fire drawn up through it to the point.
      const ring = (t * 13) % 1;
      if (t > 0.86) return t > 0.94 ? HOT : FIRE;
      if (ring < 0.1 + t * 0.22) return t > 0.5 ? FIRE : t > 0.3 ? RED : DEEP;
      return toneAt(GLASS, 0.32 + q.ny * 0.22 + q.nz * 0.12 + (ring > 0.8 ? 0.2 : 0));
    }
    if (tag === 'column') return ashen(q, columnC(q, { ramp: BASALT, foot: 0.14, step: 2.6, more: 0.06 }), 0.85);
    if (tag === 'cap') return ashen(q, crust(q, ROOF, 0.4, { rise: 0.01, gap: 0.26, ramp: BASALT }), 0.8);
    if (tag === 'teeth') return (abs(x) % 1.24) < 0.3 ? DEEP : HOT;
    // The skull is as hot as the heart is: only the hollows of it are dark.
    const eye = min(SOCKET[0].d(x, y, z), SOCKET[1].d(x, y, z));
    if (eye < 0.3 && z > 1.5) return hypot(abs(x) - 2.7, (y - 4.6) * 1.2) < 1.2 ? WHITE : z > 4.4 ? RED : FIRE;
    if (min(NOSE[0].d(x, y, z), NOSE[1].d(x, y, z)) < 0.3 && z > 3) return BAKED[1];
    const l = 0.5 + q.ny * 0.2 + q.nz * 0.16 - q.crease * 0.8 - (eye < 1 ? 0.24 : 0) + (vnoise(x * 0.6, y * 0.6, z * 0.6, 632) - 0.5) * 0.3 - (abs(x) > 3.4 && y < 3 ? 0.2 : 0);
    return l > 0.6 ? HOT : l > 0.34 ? FIRE : l > 0.18 ? RED : DEEP;
  },
});

/** The face he wears: rock, a hand thick, in two halves that hang from his temples. What runs from the eyes of it has run a long time. */
export const MASK_AT = [6.4, 4.4, 0.6];
const [MX, MY, MZ] = MASK_AT;
const SLIT = (s) => slab('', [s * 2.85, 4.7, 6.4], [1.65, 0.85, 3.4], 0.25, { rot: [0, 0, s * 0.36] });
const FACE = (x, y, z) => SKULL.d(x, y, z);
const mask = (s) => {
  const slit = SLIT(s);
  const at = (o) => ({ ...o, d: (x, y, z) => o.d(x + s * MX, y + MY, z + MZ) });
  const side = { d: (x, y, z) => max(x * -s + 0.16, slit.d(x, y, z) * -1, -z + 0.2, 0.9 - y + abs(x) * -0.1) };
  const trim = (o) => at({ ...o, d: (x, y, z) => max(o.d(x, y, z), side.d(x, y, z)) });
  // It is cut like an idol's: a brow like a lintel, a wedge of a nose, cheeks that slope away flat, a lip turned down.
  return {
    K: 2.4, box: [s > 0 ? -7 : -3, s > 0 ? 3 : 7, -4.4, 6.6, -1.4, 11.4], blend: 0.5, core: CRUST[0], skin: 1.3,
    shapes: [
      trim({ tag: 'mask', d: (x, y, z) => { const d = FACE(x, y, z); return max(d - 1.7, 0.6 - d); } }),
      trim(path('brow', [[0, 6.2, 7.4], [s * 2.8, 7.2, 6.6], [s * 5.3, 8, 3.4], [s * 6.4, 7.8, 0.6]], 1.25, 0.95, { hard: true })),
      trim(path('nose', [[0, 7, 6.8], [0, 4.4, 7.7], [0, 2.4, 8.2]], 1.15, 1.75, { hard: true })),
      trim(path('cheek', [[s * 1.7, 2.2, 7.2], [s * 4, 2.9, 5.8], [s * 5.8, 4.4, 2.8]], 1, 1.25, { hard: true })),
      trim(path('lip', [[0, 1.3, 7.2], [s * 2.4, 1.5, 6.6], [s * 4.4, 0.7, 4.6]], 0.7, 0.85, { hard: true })),
      at(ell('pin', [s * 6.3, 4.4, 0.8], [1.3, 1.7, 1.7], { hard: true })),
    ],
    paint(q) {
      if (q.d > 0) return 0;
      const [x, y, z] = [q.x + s * MX, q.y + MY, q.z + MZ];
      const u = x * s;
      if (q.tag === 'pin') return toneAt(GLASS, 0.5 + q.ny * 0.3);
      // The inside of it, and the edges that meet, have been next to the fire.
      if (q.nz < -0.3 || u < 0.3) return u < 0.3 ? BAKED[2] : vnoise(x * 0.8, y * 0.8, 0, 633) > 0.66 ? RED : BAKED[vnoise(x * 0.5, y * 0.5, 3, 634) > 0.5 ? 3 : 2];
      const e = slit.d(x, y, z);
      if (e < 0.3) return BAKED[3];
      const tear = abs(u - 3.2 - 0.35 * sin(y * 1.7) - (4.4 - y) * 0.1) - 0.34;
      if (y < 4.2 && q.tag !== 'nose' && tear < 0) return y > 2 ? HOT : FIRE;
      if (y < 4.2 && q.tag !== 'nose' && tear < 0.34) return BAKED[1];
      const l = 0.5 + q.ny * 0.26 + q.nz * 0.1 - q.crease * 0.5 + (q.tag === 'mask' ? -0.08 : 0.1);
      return ashen(q, toneAt(IDOL, l), 0.8);
    },
  };
};

/** The jaw of the skull, plated under the chin; his beard is stone that dripped. */
export const JAW_AT = [0, 0.2, 0.4];
const BEARD = [[0, 6, 6.2, 1.25], [-1.9, 5, 5.7, 1.15], [1.9, 5.2, 5.7, 1.15], [-3.4, 3.8, 4.2, 1.1], [3.4, 3.6, 4.2, 1.1], [-4.4, 2.6, 2, 1], [4.4, 2.8, 2, 1]].map(([x, L, z, r], i) => path('drip', [[x, -2, z], [x * 1.02, -2 - L * 0.5, z + 0.5], [x * 0.98, -2.4 - L, z + 0.3]], r, 0.3, { hard: true, k: i }));
const jaw = () => ({
  K: 2.2, box: [-6, 6, -9.4, 1.4, -1.6, 8.2], blend: 0.3, core: CRUST[0],
  shapes: [path('chin', [[-4.6, 0, 0], [-3.9, -1.5, 3.6], [-1.8, -2.2, 6], [0, -2.4, 6.5], [1.8, -2.2, 6], [3.9, -1.5, 3.6], [4.6, 0, 0]], 1.25, 1.25, { hard: true }), slab('floor', [0, -1.7, 2.4], [3.2, 0.5, 3], 0.3), slab('teeth', [0, -0.7, 5.3], [2.4, 0.7, 0.9], 0.3), ...BEARD],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y } = q;
    if (q.tag === 'teeth') return (abs(x) % 1.2) < 0.3 ? DEEP : HOT;
    if (q.tag === 'floor') return melt(q, 0.6);
    if (q.tag === 'drip') { const t = q.shape.along(x, y, q.z); return t > 0.9 ? FIRE : t > 0.8 ? BAKED[3] : toneAt(IDOL, 0.34 + q.nz * 0.2 + q.ny * 0.1 + (sin(t * 24) > 0.5 ? 0.12 : 0)); }
    return q.ny > 0.5 && q.nz < 0.2 ? BAKED[2] : toneAt(IDOL, 0.46 + q.ny * 0.24 + q.nz * 0.12);
  },
});

/* ------------------------------------------------------------ the shoulders ------------------------------------------------------------ */

/** Columns stand on them as they stand along a cliff. The maul has lain on the right one so long that they are worn down to stumps under it. */
const STAND = [[0.4, 0, 12.6, 1.8], [4.3, 0.4, 9.4, 1.7], [2.4, 3.7, 7.4, 1.65], [-1.8, 3.4, 9.6, 1.65], [-3.6, -0.2, 7, 1.6], [-1.4, -3.8, 9, 1.7], [2.8, -3.6, 11, 1.75], [5.4, -3.4, 6.4, 1.5], [5.2, 3.8, 5, 1.5]];
const EAVES = [[7.2, 3.4, 1.9, 9.4, 1.8], [7.2, 3.4, -1.9, 9, 1.8], [6.2, 2.2, 5.2, 8, 1.7], [6.2, 2.2, -5.2, 7.6, 1.7], [3.2, 0.8, 7.4, 6, 1.5], [3.2, 0.8, -7.4, 6, 1.5]];
const cap = (s) => {
  const worn = s > 0;
  const [tall, more] = worn ? [0.16, 1] : [1, 0];
  const DOME = ell('dome', [s * 0.6, 0.2, 0], [6.4, 5, 6.6]);
  return {
    K: 1.75, box: [-15, 15, -5.4, 17, -10.4, 10.4], blend: 0.2, core: RED & 0xffffff,
    shapes: [
      cut(DOME, (x, y) => -2 - y),
      ...STAND.map(([x, z, h, r], i) => prism('column', [s * x, 0.8, z], [s * (x * 0.035 + 0.04), 1, z * 0.035], 3.2 + h * tall + more * 0.2, r, { turn: i * 0.5, cut: worn ? [0.1, s * 0.22] : [0.34 * sin(i * 2.1), 0.3 * cos(i * 1.7)] })),
      ...EAVES.map(([x, y, z, L, r], i) => prism('eave', [s * (x - 4.4), y - 0.4, z * 0.74], [s * 1, -0.42 - abs(z) * 0.03, z * 0.1], L, r, { turn: i * 0.6, cut: [0.3 * sin(i * 3), 0.24] })),
    ],
    paint(q) {
      if (q.d > 0) return 0;
      if (q.tag === 'dome') return q.ny > 0.1 ? melt(q, 0.62) : crust(q, SCALES, 0.4, { rise: 0.01 });
      return ashen(q, columnC(q, { ramp: BASALT, foot: q.tag === 'eave' ? 0.1 : worn ? 0.3 : 0.24, step: 6.6, more: 0.06 }), 0.86);
    },
  };
};
/** The fire that comes up between them. */
const flames = (s) => ({
  K: 1.4, box: [-7.4, 7.4, -1, 15.4, -6.4, 5.4], blend: 0.4, core: HOT & 0xffffff,
  shapes: (s < 0 ? [[-2.6, 1.8, 14, 1.9, -0.8, -2.2, 1], [-2.2, -2, 12, 1.8, -1.2, -1.8, 4], [1.6, 1.4, 9.4, 1.5, 0.8, -1.4, 7], [-5, -1.6, 8, 1.4, -1.6, -1.2, 2]] : [[-2.6, 4.6, 7.4, 1.5, -0.8, 0.8, 1], [6.6, 1, 8.4, 1.6, 2, -1, 4], [-2.4, -4.8, 9.4, 1.6, -0.8, -1.8, 7], [5.4, -5, 6, 1.4, 1, -1, 2]]).map(([x, z, h, r, lx, lz, k]) => flame(x, -0.8, z, h, r, lx, lz, k)),
  paint: (q) => flameC(q, 0.04),
});

/* ------------------------------------------------------------ below ------------------------------------------------------------ */

const hips = () => ({
  K: 1.5, box: [-12, 12, -8, 4, -9.6, 9.6], blend: 1.2, shell: 1, core: CRUST[0],
  shapes: [loft('crust', 'y', [[-7.4, 0, 0, 6.4, 4.6, 4.8], [-3.4, 0, 0, 9.2, 6.6, 6.8], [0.8, 0, 0, 9.2, 7, 6.8], [3.4, 0, 0, 7.6, 5.8, 5.6]])],
  paint: (q) => crust(q, SCALES, 0.6, { rise: 1 }),
});

/** The fall of lava from his belt: `TONGUES` of it, each with its own length, wrinkled as it slowed. */
const TONGUES = 11;
const LONG = [11.6, 8.6, 10, 8.2, 10.8, 9, 9, 10.6, 8.4, 10.2, 8.8];
const BELL = loft('', 'y', [[-13, 0, 0, 13, 11, 10.4], [-7, 0, 0, 12, 9.8, 9.4], [-2, 0, 0, 10.6, 8.4, 8.2], [1.6, 0, 0, 10, 7.8, 7.6]]);
/** Which of them (x, z) is on, how far across it (-1 to 1), and how far up from the end of it `y` is. */
function tongueAt(x, y, z) {
  const u = (atan2(x, z) / (2 * PI)) * TONGUES + 0.5 + 0.14 * sin(y * 0.5 + floor(y / 40));
  const i = floor(u);
  const across = (u - i - 0.5) * 2;
  const n = ((i % TONGUES) + TONGUES) % TONGUES;
  return { across, n, up: y + LONG[n] - 2.4 * across * across * across * across - 0.6 * across * across };
}
/** The ropes across it, sagging in the middle and closer together toward the end. */
const ropes = (across, up) => sin((up ** 0.86 * 2.1 + 1.5 * across * across) * 2);
const skirts = () => ({
  K: 1.62, box: [-15.4, 15.4, -12.4, 2.6, -13, 13.6], blend: 0.1, core: ROPE[0],
  shapes: [
    { tag: 'fall', hard: true, d(x, y, z) { const { across, up } = tongueAt(x, y, z); const r = BELL.d(x, y, z); return max(r - 0.7 - 0.9 * (1 - across * across) - 0.3 * ropes(across, max(0, up)) - (up < 1.8 ? 0.5 : 0), -0.6 - r, y - 1, (0.2 - up) * 0.8); } },
    // The band of black rock that holds it: blocks, and one great one before.
    { tag: 'belt', hard: true, d: (x, y, z) => { const a = atan2(x, z) * 10; const k = abs(((a / 3.5 + 50.5) % 1) - 0.5) * 3.5; return max(BELL.d(x, y, z) - 2.2, -0.4 - BELL.d(x, y, z), abs(y - 0.4) - 1.6, 0.16 - k); } },
    prism('seal', [0, 0.2, 8], [0, 0.04, 1], 3.6, 3.5, { turn: PI / 6 }),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'seal') { const r = hypot(x, y - 0.4); return q.nz > 0.6 ? (abs(r - 1.9) < 0.36 ? FIRE : r < 0.8 ? HOT : toneAt(BASALT, r > 2.6 ? 0.8 : 0.56)) : columnC(q, { ramp: BASALT, foot: 0, step: 20 }); }
    if (tag === 'belt') return toneAt(BASALT, 0.42 + q.ny * 0.34 + q.nz * 0.06 + (vnoise(floor(atan2(x, z) * 10 / 3.5 + 50.5) * 1.7, 0, 0, 641) - 0.5) * 0.24);
    const { across, up, n } = tongueAt(x, y, z);
    const rope = ropes(across, max(0, up));
    const v = up + 1.4 * vnoise(x * 0.5, n, z * 0.5, 642);
    if (q.nz * z + q.nx * x < -2) return up < 5 ? RED : BAKED[2];
    if (v < 1.7) return HOT;
    if (v < 2.8) return FIRE;
    if (rope < -0.72 + 0.09 * max(0, 7 - v) || abs(across) > 0.95) return v < 4 ? FIRE : v < 6 ? RED : v < 8 ? DEEP : ROPE[0];
    if (v < 3.6) return BAKED[3];
    return toneAt(ROPE, 0.3 + rope * 0.26 + q.ny * 0.16 + (1 - abs(across)) * 0.12);
  },
});

const thigh = (s) => ({
  K: 1.5, box: [-6.8, 6.8, -11.6, 4.8, -6.6, 6.6], blend: 1.2, shell: 1, core: CRUST[0],
  shapes: [loft('crust', 'y', [[-10.2, 0, 0, 4.4, 4.4, 4.4], [-5.6, s * 0.1, 0, 5, 5, 4.9], [0, 0, 0, 5.1, 5.2, 5.1], [3, 0, 0, 4, 4.2, 4.2]])],
  paint: (q) => crust(q, SCALES, 0.52 + q.y * 0.02, { rise: 1 }),
});
/** Below the knee he is cliff: bed on bed, each with its own ledge. */
const BEDS = [[1.4, 5, 0], [-0.9, 5.7, 2], [-3.4, 5.1, 1], [-5.4, 5.9, 0], [-7.6, 5.3, 2], [-9, 4.6, 1]];
const bed = (y) => { let i = 0; while (i < BEDS.length - 1 && y < BEDS[i + 1][0] + 1) i++; return i; };
const shin = (s) => ({
  K: 1.6, box: [-7.4, 7.4, -11, 4.6, -7.4, 8.4], blend: 0.3, core: DEEP & 0xffffff,
  shapes: [
    { tag: 'bed', d(x, y, z) { const i = bed(y); const [top, R] = BEDS[i]; const a = atan2(x, z); const low = i < BEDS.length - 1 ? BEDS[i + 1][0] + 1 : -10; const r = R - 0.5 + 0.5 * vnoise(cos(a) * 2 + i * 7, sin(a) * 2, i, 651) * 1.6 + 0.36 * sin(a * 5 + i * 2); return max(hypot(x, z * 0.96) - r * (0.86 + 0.14 * min(1, (top + 1 - y) * 0.8)), y - 2.4, low + 0.28 - y); } },
    { tag: 'melt', hard: true, d: (x, y, z) => max(hypot(x, z) - 4.4, y - 2, -10 - y) },
    prism('knee', [0, -1.6, 3.4], [0, 0.42, 1], 4.2, 3.1, { turn: 0.2, cut: [0.3, 0] }),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'melt') return melt(q, 0.5);
    if (q.tag === 'knee') return ashen(q, columnC(q, { ramp: BASALT, foot: 0, step: 9, more: 0.1 }));
    const l = 0.38 + q.ny * 0.28 + q.nz * 0.1 + (vnoise(q.x * 0.7, q.y * 1.4, q.z * 0.7, 652) - 0.5) * 0.4;
    return ashen(q, toneAt([BASALT, SCORIA, CRUST][BEDS[bed(q.y)][2]], l), 0.8);
  },
});
const foot = (s) => ({
  K: 1.6, box: [-7.6, 7.6, -3.4, 3.4, -7.6, 11], blend: 0.4, core: CRUST[0],
  shapes: [
    loft('rock', 'y', [[-4.4, 0, 0.6, 6.6, 6.2, 6.6], [-2, 0, 0.3, 6.2, 6, 6.2], [0.8, 0, 0, 5.2, 5, 5.2], [2.4, 0, 0, 4.2, 4.2, 4.2]]),
    ...[-1, 0, 1].map((i) => prism('toe', [i * 3.7 + s * 0.1, -1.7, 3.2 - abs(i) * 0.8], [i * 0.14, -0.05, 1], 6 - abs(i) * 0.7, 2.25, { turn: 0.52, cut: [0.3, i * 0.14] })),
  ].map((o) => cut(o, (x, y) => -3.3 - y)),
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'toe') return columnC(q, { ramp: BASALT, foot: 0.3, step: 20, more: 0.12 });
    return q.y < -2.5 && q.ny > -0.4 ? BAKED[2] : ashen(q, crust(q, SCALES, 0.36, { rise: 0.01, gap: 0.3 }), 0.8);
  },
});

/* ------------------------------------------------------------ arms ------------------------------------------------------------ */

const ARM = loft('crust', 'y', [[-12, 0, 0, 3.8, 3.8, 3.8], [-7, 0, 0, 4.6, 4.8, 4.6], [-1, 0, 0, 5, 5.2, 5.2], [2.6, 0, 0, 4.2, 4.4, 4.4]]);
const arm = () => ({
  K: 1.5, box: [-7, 7, -13, 4.4, -7, 7], blend: 1, shell: 1, core: CRUST[0],
  shapes: [ARM, { tag: 'band', hard: true, d: (x, y, z) => { const a = ((atan2(x, z) / PI) * 4 + 8) % 1; return max(ARM.d(x, y, z) - 1.7, abs(y + 7.6) - 1.3, (0.07 - min(a, 1 - a)) * 4); } }],
  paint: (q) => (q.tag === 'band' ? (q.d > 0 ? 0 : toneAt(BASALT, 0.46 + q.ny * 0.34 + q.nz * 0.08)) : crust(q, SCALES, 0.56, { rise: 1 })),
});
/** A sheaf of columns from the elbow to the wrist, the outer ones standing up past the joint; the melt shows between them. */
const SHEAF = 8;
const fore = (s) => ({
  K: 1.7, box: [-8.4, 8.4, -12.6, 7.6, -8.4, 8.4], blend: 0.2, core: RED & 0xffffff,
  shapes: [
    { tag: 'melt', hard: true, d: (x, y, z) => max(hypot(x, z) - 4.9 + max(0, -8 - y) * 0.3, y - 1.6, -12.4 - y) }, ell('elbow', [0, 0.4, 0], [4.4, 4, 4.4]),
    ...Array.from({ length: SHEAF }, (_, i) => {
      const a = (i / SHEAF) * 2 * PI + 0.2;
      const [x, z] = [cos(a), sin(a)];
      // Away from him and behind the elbow they are longest; on the inside of it there is room to bend.
      const up = 0.6 + max(0, x * s) * 3.4 + max(0, -z) * 3 - max(0, z) * 1.6 + (i % 3) * 0.5;
      return prism('column', [x * 4.3, -10.6 + (i % 2) * 0.8, z * 4.3], [x * 0.09, 1, z * 0.09], 10.6 + up, 1.78, { turn: a, cut: [0.3 * sin(i * 2), 0.36 * cos(i)] });
    }),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'melt') return melt(q, 0.68);
    if (q.tag === 'elbow') return crust(q, SCALES, 0.6, { rise: 0.01 });
    return ashen(q, columnC(q, { ramp: BASALT, foot: 0.05, step: 7.4, more: 0.06 }), 0.9);
  },
});
const HAND = 2.9;
const hand = (s) => ({
  K: 1.8, box: [-7.4, 7.4, -11.4, 5.6, -7.2, 7.8], blend: 0.5, core: CRUST[0],
  shapes: s > 0 ? fist(1, HAND) : palm(-1, HAND),
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'finger') {
      const between = abs((((q.z / HAND + 4.55) / 0.735) % 1) - 0.5) > 0.4 && abs(q.z) < HAND * 1.2;
      return between ? (q.ny > -0.6 ? RED : DEEP) : toneAt(BASALT, lit(q, q.shape.along(q.x, q.y, q.z) < 0.34 ? 0.2 : 0.06, { mottle: 0.14, size: 2 }));
    }
    return toneAt(BASALT, lit(q, 0.06, { mottle: 0.24, size: 1.8 }));
  },
});

/* ------------------------------------------------------------ the maul ------------------------------------------------------------ */

/** Up the haft from his fist: the middle of the glass, how far it reaches to the front and the back, and how thick it is. */
const HEAD_AT = 25;
const [REACH, THICK] = [10.4, 7.4];
const SHELLS = plates(8.4, 661, 1);
/** Where it was struck from its bed: one flat face after another. */
const FACES = Array.from({ length: 11 }, (_, i) => { const [a, b] = [i * 2.4, -0.8 + (i / 10) * 1.6]; return [cos(a) * cos(b), sin(b), sin(a) * cos(b), 0.8 + 0.12 * ((i * 5) % 3)]; });
const GLOB = { tag: 'glass', hard: true, d(x, y, z) { const [u, v, w] = [x / THICK, (y - HEAD_AT) / 8, z / REACH]; let d = (hypot(u, v, w) - 1) * 7.6; for (const [a, b, c, r] of FACES) d = max(d, (u * a + v * b + w * c - r) * 7.6); return d; } };
const SPIKES = [[0, 2, 7.4, 0, 0.1, 1, 6.4, 2.5], [3.4, -2.6, 6.6, 0.5, -0.3, 1, 5, 2], [-3.6, -1.6, 6.4, -0.6, -0.1, 1, 5.2, 2], [0, 1.4, -7.2, 0, 0.2, -1, 6, 2.4], [3.2, -2, -6.4, 0.5, -0.2, -1, 4.8, 1.9], [-3.4, 1, -6.2, -0.7, 0.2, -1, 4.6, 1.9], [5.4, 1.4, 1, 1, 0.3, 0.1, 5, 2.1], [-5.4, 2, -1, -1, 0.3, 0, 5, 2.1], [0.4, 6.4, 1.4, 0.1, 1, 0.2, 5.4, 2.2], [2.6, 5, -3, 0.5, 1, -0.5, 4, 1.7]]
  .map(([x, y, z, a, b, c, L, r]) => horn('spike', [x, HEAD_AT + y, z], [a, b, c], L, r));
const HAFT = prism('haft', [0, -12.4, 0], [0, 1, 0], 31, 1.95, { turn: 0.3 });
const maul = () => ({
  K: 1.75, box: [-12, 12, -14.6, 39, -15.4, 15.4], blend: 0.1, core: GLASS[0],
  shapes: [
    GLOB, ...SPIKES, HAFT, prism('butt', [0, -14, 0], [0, 1, 0], 3, 2.8, { turn: 0.8 }), prism('butt', [0, HEAD_AT - 10.2, 0], [0, 1, 0], 2.4, 3.1, { turn: 0.8 }),
    // The haft is split at the head into four, and has closed on the glass.
    ...[0.6, 2.2, 3.8, 5.3].map((a) => path('claw', [[cos(a) * 1.6, HEAD_AT - 9.6, sin(a) * 1.6], [cos(a) * 6.6, HEAD_AT - 6.4, sin(a) * 7.6], [cos(a) * 8, HEAD_AT - 0.6, sin(a) * 9.6], [cos(a) * 6.2, HEAD_AT + 4, sin(a) * 7.6]], 1.6, 0.6, { hard: true })),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'glass') { const { edge, id } = SHELLS(x, y, z); return edge < 0.34 && id > 0.3 ? melt(q, 0.76) : edge < 0.7 && id > 0.3 ? BAKED[1] : glassC(q, SHELLS, 0.06); }
    if (tag === 'spike') { const t = q.shape.along(x, y, z); return t < 0.18 ? BAKED[2] : toneAt(GLASS, 0.24 + q.ny * 0.22 + abs(q.nx) * 0.18 + t * 0.34); }
    if (tag === 'claw') return toneAt(BASALT, 0.42 + q.ny * 0.26 + q.nz * 0.1 + (sin(q.shape.along(x, y, z) * 18) > 0.8 ? -0.24 : 0));
    if (tag === 'butt') return columnC(q, { ramp: BASALT, foot: 0, step: 20, more: 0.16 });
    // Worn smooth where he holds it, and cracked at the joints everywhere else.
    if (abs(y) < 5.4) return toneAt(SCORIA, 0.4 + q.nz * 0.2 + q.nx * 0.1 + (((y + x * 0.6 + 40) % 1.8) < 0.5 ? -0.24 : 0));
    const joint = (y + 40.3) % 4.4;
    return joint < 0.4 ? (y > 8 ? FIRE : RED) : columnC(q, { ramp: BASALT, foot: 0, step: 40, more: 0.08 });
  },
});

/** What he scoops out of the floor. */
const BALL = 6;
const LUMPS = plates(5.2, 671, 1);
const boulder = () => ({
  K: 1.45, box: [-8, 8, -8, 8, -8, 8], blend: 1.2, shell: 0.9, core: FIRE & 0xffffff,
  shapes: [ell('crust', [0, 0, 0], [BALL, BALL * 0.94, BALL]), ell('crust', [2.6, 2.4, 1.4], 3.8), ell('crust', [-2.8, -1.6, 2.4], 3.8), ell('crust', [0.6, -2.4, -2.8], 3.8)],
  paint(q) { const { edge } = LUMPS(q.x, q.y, q.z); return q.d <= 0 && edge < 1 ? melt(q, 1 - edge * 0.5) : crust(q, LUMPS, 0.95, { rise: 0.9, gap: 0.8, ramp: BAKED }); },
});

/** Where the pieces that are his own hang, and what else of him the way he moves has to know. */
export const LORD_AT = { jaw: JAW_AT, heart: HEART_AT, rib: RIB_AT, mask: MASK_AT, vent: VENT_AT, cap: LORD_BONES.shoulder, flame: [0, 3.4, 0], maul: [HEAD_AT, REACH, THICK], butt: -14, block: BALL, horn: [12, 18, 1.4] };
const PIECES = { chest, heart, rib, vent, head, mask, jaw, cap, flames, hips, skirts, thigh, shin, foot, arm, fore, hand, maul, boulder };

let form = null;
export function magmaLordForm() {
  return (form ||= joinCinder(PIECES, ['chest', 'heart', 'vent', 'head', 'jaw', 'hips', 'skirts', 'maul', 'boulder'], ['rib', 'mask', 'cap', 'flames', 'arm', 'fore', 'thigh', 'shin', 'foot', 'hand']));
}
export { CIN_U };
