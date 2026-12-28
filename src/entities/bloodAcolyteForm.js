import { carveForm, clamp01, ell, hoop, joinForms, less, links, loft, pair, path, toneAt, vnoise } from './giantForm.js';
import { cloth, cut, fist, lit, worked } from './manForm.js';
import { GLOW } from './piratePaint.js';

/**
 * A Blood Acolyte of Castle Hollowmere, carved in pieces over the kit's man. The Duke's bargain had a priest in it, and the priest had
 * students, and they still keep the hours: each of them has the dial of one of the castle's clocks on his shoulders, up behind his hood
 * like a saint's, with the same hour at every one of its twelve places and both hands stopped at it. In front he is thin and red: a hood
 * the colour of an old wound, a cloth over his eyes with the Duke's sun on it, a stole of bone down to the hem. There is a silver cup in
 * his right hand, on a chain, and over the left, which does not touch it, a bead of blood. One unit is ACOLYTE_U metres; +z is the way he faces.
 */
const { abs, atan2, cos, floor, hypot, max, PI, sin } = Math;
export const ACOLYTE_U = 0.034;
export const ACOLYTE_BONES = { hip: 25, waist: 1.4, neck: [0, 13.6, 1.1], shoulder: [5.7, 10.9, 0], arm: 9.2, grip: 9.9, wrist: 9.9, leg: [2.5, 0, 0], thigh: 11.6, shin: 11, sole: 2.4 };

/* ------------------------------------------------------------ paint ------------------------------------------------------------ */

const ROBE = [0x17040b, 0x2a0711, 0x420b19, 0x5c1220, 0x7a1c2a, 0x9c3340];
const MANTLES = [0x0b080e, 0x17111c, 0x251b2c, 0x382940, 0x503c58];
const LINING = [0x0a0508, 0x160a10, 0x261019, 0x391722];
const BONE = [0x5c4e3c, 0x86745a, 0xb09c7a, 0xd6c49e, 0xf2e6c6];
const SILVER = [0x1b1d25, 0x343844, 0x565c6a, 0x828a98, 0xb4bcc6, 0xe8eef2];
const ENAMEL = [0x07070c, 0x10111a, 0x1c1e2b, 0x2b2e40];
const SKIN = [0x4e4048, 0x7a6668, 0xa38c86, 0xc8b2a6, 0xe4d4c6];
const STAIN = [0x24040a, 0x460710, 0x6c0c18, 0x921424];
const GOLD = [0x3a260c, 0x684818, 0x9c7028, 0xcc9c40, 0xf0cc74];
const DARK = 0x08060a;
const BLOOD = [0xfff0ea, 0xff7a70, 0xff2230, 0xc4081c, 0x7c0412].map((c) => c | GLOW);

/** Old velvet: the light runs down the folds of it, and the nap has gone where it is handled. */
const robeC = (q, more = 0) => cloth(ROBE, q, more, { base: 0.46, top: 0.2, front: 0.06, fold: 0.42 });
/** Silver nobody has cleaned: black in every corner. */
const silver = (q, more = 0) => toneAt(SILVER, lit(q, more - (vnoise(q.x * 0.7, q.y * 0.7, q.z * 0.7, 901) > 0.62 ? 0.2 : 0), { base: 0.5, top: 0.32, front: 0.12, fold: 0.5, mottle: 0.12, size: 1.1 }));
const gold = (q, more = 0) => toneAt(GOLD, lit(q, more, { base: 0.5, top: 0.32, front: 0.1, fold: 0.4, mottle: 0.12, size: 1.2 }));
const boneC = (q, more = 0) => cloth(BONE, q, more, { base: 0.6 });
/** On the inside of whatever goes round him. */
const inward = (q) => q.nx * q.x + q.nz * (q.z + 0.6) < -0.2 * hypot(q.x, q.z);
/** The Duke's sun, `r` to the ends of its rays: 1 inside it. */
const sun = (u, v, r, rays = 8) => { const d = hypot(u, v) / r; if (d < 0.48) return 1; const a = ((atan2(u, v) / (2 * PI)) * rays + 20) % 1; return d < 1 && abs(a - 0.5) < 0.5 * (1 - d) + 0.06 ? 1 : 0; };
const K = 1.8;
const FINE = 2.3;

/* ------------------------------------------------------------ his body ------------------------------------------------------------ */

/** Narrow, and a little bowed under what he carries. */
const TRUNK = loft('robe', 'y', [[-2.6, 0, 0, 3.8, 2.6, 2.7], [1, 0, 0, 3.7, 2.5, 2.6], [4.6, 0, 0, 4.5, 3, 3.1], [8.6, 0, 0.1, 5.4, 3, 3.5], [11, 0, 0.3, 4.9, 2.5, 3.2], [12.8, 0, 0.8, 3, 2, 2.4], [14, 0, 1, 1.9, 1.7, 1.8]]);
const FOLDED = worked(TRUNK, (x, y, z) => 0.2 * sin(atan2(x, z) * 8 + y * 0.12) * clamp01((9.5 - y) / 5));
/** The mantle over his shoulders, down to a point before and behind. */
const MANTLE = loft('mantle', 'y', [[2.4, 0, 0, 6.9, 4.3, 4.6], [6, 0, 0.1, 7.2, 4.1, 4.5], [9.4, 0, 0.2, 7, 3.6, 4.1], [11.6, 0, 0.4, 5.4, 3, 3.5], [13.2, 0, 0.9, 3.4, 2.5, 2.8], [14.4, 0, 1.1, 2.6, 2.2, 2.4]], { hard: true });
const mantleEnd = (x) => 3.6 + 0.56 * abs(x);
/** A stole of bone round his neck and down both sides of his breast. */
const stoleAt = (x, y) => abs(abs(x) - 1.9 - 0.05 * max(0, y - 6)) - 1.15;
const chest = () => ({
  K, box: [-8.4, 8.4, -3, 15.4, -6.8, 6], blend: 0.7, shell: 0.3, core: ROBE[0],
  shapes: [
    FOLDED,
    { tag: 'mantle', hard: true, d: (x, y, z) => max(abs(worked(MANTLE, (a, b, c) => 0.22 * sin(atan2(a, c) * 11) * clamp01((11 - b) / 6)).d(x, y, z)) - 0.42, mantleEnd(x) - y, y - 14.2) },
    { tag: 'stole', hard: true, d: (x, y, z) => max(abs(MANTLE.d(x, y, z) - 0.55) - 0.4, stoleAt(x, y), -z - 0.6, y - 13.6, 1.4 - y) },
    { tag: 'stole', hard: true, d: (x, y, z) => max(abs(FOLDED.d(x, y, z) - 0.7) - 0.4, stoleAt(x, y), -z, y - 4.6, -3 - y) },
    // A rope for a belt, three times round.
    { tag: 'rope', hard: true, d: (x, y, z) => max(abs(TRUNK.d(x, y, z) - 0.7) - 0.62, abs(y + 0.4) - 1.15) },
    ell('knot', [1.7, -0.4, 3.6], [0.95, 1.1, 0.8], { hard: true }),
    // What holds the dial: a yoke of silver on his shoulders, and the stem of it up his back.
    pair(path('yoke', [[0, 9, -4.4], [2.6, 11.4, -3.9], [4.6, 12, -1.4], [4.5, 11.3, 1.6], [3.4, 9.4, 3.7]], 0.62, 0.42, { hard: true })), path('yoke', [[0, 3.4, -4.2], [0, 9, -4.9], [0, 13, -5.4]], 0.7, 0.62, { hard: true }), ell('boss', [0, 9, -4.9], [1.3, 1.3, 0.8], { hard: true }),
  ],
  paint(q) {
    const { x, y, z, tag } = q;
    if (q.d > 0) return 0;
    if (tag === 'rope') return toneAt(GOLD, lit(q, (abs((((atan2(x, z) * 6 + y * 1.1) % 1) + 1) % 1 - 0.5) < 0.16 ? -0.34 : 0) + (abs((((y + 1.55) / 0.77) % 1 + 1) % 1 - 0.5) > 0.36 ? -0.3 : 0)));
    if (tag === 'knot') return gold(q);
    if (tag === 'yoke' || tag === 'boss') return silver(q, tag === 'boss' ? 0.1 : 0);
    if (tag === 'stole') return stoleC(q, abs(x) - 1.9 - 0.05 * max(0, y - 6), y);
    if (tag === 'mantle') {
      if (inward(q)) return LINING[1];
      const e = y - mantleEnd(x);
      return e < 0.6 ? gold(q, 0.06) : e < 1.1 ? MANTLES[0] : e < 2.3 && abs((((x * 0.5) % 1) + 1) % 1 - 0.5) < (2.3 - e) * 0.34 ? silver(q, 0.06) : cloth(MANTLES, q, 0.08, { base: 0.46, top: 0.24, fold: 0.4 });
    }
    return robeC(q, -0.04);
  },
});
/** Bone, a dark hem to it, and the sun on it over and over. `u` from the middle of the strip, `v` along it. */
function stoleC(q, u, v) {
  if (abs(u) > 0.82) return GOLD[abs(u) > 1 ? 1 : 3];
  const s = ((v + 60) % 4.4) - 2.2;
  return sun(u, s, 0.86, 6) ? STAIN[2] : abs(abs(s) - 1.7) < 0.2 ? BONE[1] : boneC(q, -0.06);
}

const hips = () => ({
  K, box: [-5.4, 5.4, -5, 2, -5, 5], blend: 0.7, core: ROBE[0],
  shapes: [loft('robe', 'y', [[-4.6, 0, 0, 4.4, 3.3, 3.5], [-1, 0, 0, 4.2, 3, 3.1], [1.6, 0, 0, 3.8, 2.6, 2.7]])],
  paint: (q) => (q.d > 0 ? 0 : robeC(q, -0.2)),
});

/** To the floor, and it has dragged there for three hundred years. */
const HEM = -23.6;
const BELL = loft('robe', 'y', [[HEM - 1, 0, -1, 8.4, 6.6, 8.6], [-17, 0, -0.5, 7, 5.6, 6.6], [-9, 0, 0, 5.8, 4.7, 5], [-2.6, 0, 0, 4.8, 3.8, 3.9], [0.8, 0, 0, 4.2, 3.1, 3.2]]);
const PLEATS = 13;
const HUNG = worked(BELL, (x, y, z) => (0.62 * sin(atan2(x, z) * PLEATS) + 0.2 * sin(atan2(x, z) * 5 + 1)) * clamp01(-y / 14));
const hemAt = (x, z) => { const a = atan2(x, z) * 9; const n = vnoise(sin(a / 9) * 6, 3, cos(a / 9) * 6, 911); return HEM + 3.4 * max(0, n - 0.35) * (0.5 + 0.5 * abs(sin(a))); };
/** The panel before him, to his feet: where its edge is at `y`. */
const panel = (y) => 2.9 - y * 0.055;
const SKIRT_K = 1.66;
const SEWN = ['...x...', '.x.x.x.', '..xxx..', 'xxxxxxx', '..xxx..', '.x.x.x.', '...x...', '.......', '...x...', '...x...'];
const skirts = () => ({
  K: SKIRT_K, box: [-10, 10, HEM - 0.4, 1.2, -10.4, 8.8], blend: 0.2, core: LINING[1],
  shapes: [
    { tag: 'robe', hard: true, d: (x, y, z) => max(abs(HUNG.d(x, y, z)) - 0.46, y - 0.7, hemAt(x, z) - y) },
    { tag: 'panel', hard: true, d: (x, y, z) => max(abs(BELL.d(x, y, z) - 1.02) - 0.42, abs(x) - panel(y), y - 0.4, HEM + 2.2 + 0.4 * abs(x) - y, -z) },
    // The ends of his belt.
    path('rope', [[1.7, 0, 5.2], [3.6, -3, 5.6], [4.3, -11.6, 6.4]], 0.36, 0.36, { hard: true }), path('rope', [[1.5, 0, 5.2], [3, -2.6, 5.9], [3.5, -8.8, 6.7]], 0.36, 0.36, { hard: true }), ell('knot', [4.3, -12.2, 6.5], [0.8, 1.1, 0.7], { hard: true }), ell('knot', [3.5, -9.4, 6.8], [0.8, 1.1, 0.7], { hard: true }),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'rope') return toneAt(GOLD, lit(q, abs((((y * 1.1 + x) % 1) + 1) % 1 - 0.5) < 0.18 ? -0.34 : 0));
    if (tag === 'knot') return y < (x > 3.9 ? -12.6 : -9.8) ? toneAt(BONE, lit(q, abs((((x * 2.4) % 1) + 1) % 1 - 0.5) < 0.2 ? -0.3 : 0)) : gold(q);
    if (tag === 'panel') {
      const w = panel(y);
      const low = y - (HEM + 2.2 + 0.4 * abs(x));
      if (w - abs(x) < 0.5 || low < 0.6) return gold(q, 0.02);
      if (w - abs(x) < 0.95 || low < 1) return STAIN[1];
      // Down the middle of it, suns, and between them a drop.
      if (SEWN[10 - (floor((y + 60) * SKIRT_K) % 11)]?.[floor(x * SKIRT_K + 3.5)] === 'x') return STAIN[2];
      return boneC(q, -0.02 - 0.24 * clamp01((-y - 15) / 8));
    }
    if (inward(q)) return toneAt(LINING, lit(q, -0.1));
    const v = y - hemAt(x, z);
    if (v < 0.5) return STAIN[0];
    // Wet, a good way up: he comes from the baths.
    const wet = clamp01((-y - 14 - 4 * vnoise(x * 0.3, 1, z * 0.3, 913)) / 6);
    return robeC(q, 0.12 * sin(atan2(x, z) * PLEATS) + 0.06 - 0.26 * wet);
  },
});

/* ------------------------------------------------------------ his head ------------------------------------------------------------ */

const HOOD = loft('hood', 'y', [[-3.4, 0, -0.6, 5, 4, 4], [-0.6, 0, -0.5, 4.7, 4.4, 4], [3, 0, -0.4, 4.9, 4.9, 4.3], [6.6, 0, -0.5, 4.6, 4.8, 4.3], [9, 0, -0.9, 3.3, 3.8, 3.5], [10.8, 0, -1.6, 1.6, 2, 2.1], [12, 0, -2.2, 0.5, 0.7, 0.8]], { hard: true });
/** The opening of it: pointed above, and wide at his chin. */
const mouth = (x, y) => hypot(x / 3.75, (y - 2.5) / (y > 2.5 ? 6 : 6.6)) - 1;
const SKULL = ell('skin', [0, 4.6, 0.5], [3.05, 3.9, 3.4]);
const head = () => ({
  K: 2.2, box: [-5.6, 5.6, -4.4, 13, -6, 5.8], blend: 0.6, core: LINING[0],
  shapes: [
    path('neck', [[0, -3.4, -1], [0, 1, -0.6]], 1.6, 1.5),
    // A long face, that has not eaten: nothing in it but bones.
    SKULL, ell('skin', [0, 1.3, 1.7], [1.9, 2.2, 2.1]), pair(ell('skin', [2, 3.2, 2.7], [0.9, 0.6, 0.9])), path('nose', [[0, 4.6, 3.8], [0, 3, 4.8], [0, 2.4, 4.5]], 0.46, 0.6), path('skin', [[-0.9, -0.5, 3], [0, -0.7, 3.4], [0.9, -0.5, 3]], 0.65, 0.65),
    // Bound over his eyes, and the ends of it down behind his ears.
    { tag: 'band', hard: true, d: (x, y, z) => max(SKULL.d(x, y, z) - 0.5, abs(y - 4.9 - 0.1 * abs(x)) - 1.2) },
    { tag: 'hood', hard: true, d: (x, y, z) => max(abs(HOOD.d(x, y, z)) - 0.5, z > 0 ? -mouth(x, y) * 3 : -9, -3.4 - y) },
    { tag: 'rim', hard: true, d: (x, y, z) => max(abs(HOOD.d(x, y, z) - 0.2) - 0.72, abs(mouth(x, y) - 0.09) * 3 - 0.32, -z, -3.2 - y) },
  ],
  paint(q) {
    const { x, y, z, tag } = q;
    if (q.d > 0) return 0;
    if (tag === 'rim') return abs((((atan2(x, y - 2.5) * 5) % 1) + 1) % 1 - 0.5) < 0.24 ? GOLD[4] : gold(q, 0);
    if (tag === 'hood') return inward(q) ? LINING[z > 1 ? 1 : 0] : robeC(q, 0.1 + 0.08 * sin(atan2(x, z) * 9 + y * 0.3));
    if (tag === 'neck') return toneAt(SKIN, lit(q, -0.3));
    if (tag === 'band') {
      if (z < 0.6) return LINING[2];
      const r = hypot(x, y - 4.9);
      // It is the sun that looks at you.
      if (r < 0.36) return BLOOD[0];
      if (r < 0.9) return BLOOD[2];
      return sun(x, (y - 4.9) * 1.3, 2.7, 8) ? BLOOD[3] : toneAt(BONE, lit(q, abs(abs(y - 4.9 - 0.1 * abs(x)) - 1.1) < 0.2 ? -0.36 : 0.04));
    }
    if (z > 1) {
      if (abs(y - 1.1 - 0.05 * abs(x)) < 0.26 && abs(x) < 1.6) return DARK;
      // He has had some of it, and it has run.
      if (abs(x) < 1.25 && y < 1.75 && y > 0.45) return STAIN[3];
      if (y <= 0.6 && (abs(x - 0.6) < 0.26 || (abs(x + 0.5) < 0.26 && y > -0.7))) return STAIN[2];
      if (hypot(abs(x) - 2, (y - 1.9) * 0.7) < 0.75) return SKIN[1];
      if (tag === 'nose' && y < 2.7) return SKIN[1];
    }
    return toneAt(SKIN, lit(q, 0.12 - 0.3 * clamp01((1.5 - z) / 2), { fold: 0.5 }));
  },
});

/* ------------------------------------------------------------ the dial ------------------------------------------------------------ */

/** Its middle, from the joint of his chest; and how far out its places and its rim are. */
export const DIAL_AT = [0, 21, -5.4];
export const DIAL = { places: 9.1, rim: 11.2 };
const turnOf = (x, y) => ((atan2(x, y) / (2 * PI)) * 12 + 24.5) % 1 - 0.5;
/** XII, upright at every place, a voxel to a stroke. */
const XII = ['x.x.x.x', 'x.x.x.x', '.x..x.x', 'x.x.x.x', 'x.x.x.x'];
const DIAL_K = 2.1;
function twelve(x, y) {
  const a = Math.round((atan2(x, y) / (2 * PI)) * 12) * (PI / 6);
  return XII[4 - floor((y - cos(a) * DIAL.places) * DIAL_K + 2.5)]?.[floor((x - sin(a) * DIAL.places) * DIAL_K + 3.5)] === 'x';
}
const dial = () => ({
  K: DIAL_K, box: [-15.2, 15.2, -15.2, 17, -1.7, 1.7], blend: 0.1, core: ENAMEL[0],
  shapes: [
    { tag: 'plate', hard: true, d: (x, y, z) => { const r = hypot(x, y); return max(abs(z) - 0.42, r - 11.1, 7 - r); } },
    hoop('rim', [0, 0, 0], DIAL.rim, 0.75, 'z', { hard: true }), hoop('rim', [0, 0, 0], 6.9, 0.55, 'z', { hard: true }),
    // Its works, from the middle out to the ring, and the stem it stands on.
    ...[0.5, 1.5, 2.5, 3.5, 4.5, 5.5].map((k) => { const a = (k / 6) * 2 * PI; return path('spoke', [[sin(a) * 1, cos(a) * 1, -0.5], [sin(a) * 6.9, cos(a) * 6.9, -0.2]], 0.34, 0.3, { hard: true }); }), ell('hub', [0, 0, -0.3], [1.5, 1.5, 0.9], { hard: true }), path('stem', [[0, -11, 0], [0, -13.4, 0.2]], 0.9, 0.8, { hard: true }),
    // Thorns all round it, the one at midnight twice as long.
    ...Array.from({ length: 12 }, (_, i) => { const a = (i / 12) * 2 * PI; const L = i === 0 ? 16.6 : i % 3 === 0 ? 14.6 : 13.2; return i === 6 ? null : path('thorn', [[sin(a) * 11.3, cos(a) * 11.3, 0], [sin(a) * L, cos(a) * L, 0]], i % 3 ? 0.55 : 0.8, 0.14, { hard: true }); }).filter(Boolean),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag !== 'plate') return tag === 'hub' && hypot(x, y) < 0.7 ? BLOOD[3] : silver(q, tag === 'rim' ? 0.12 : 0);
    if (z < -0.1 && q.nz < 0) return silver(q, -0.3);
    // Every place has the same hour in it.
    const r = hypot(x, y);
    const u = turnOf(x, y) * ((2 * PI) / 12) * r;
    if (twelve(x, y)) return SILVER[5];
    if (abs(abs(u) - r * 0.262) < 0.22 && abs(r - DIAL.places) > 1.3) return GOLD[3];
    return toneAt(ENAMEL, 0.5 + 0.3 * vnoise(x * 0.5, y * 0.5, 0, 917));
  },
});
/** The hands, from the middle up: the hour, and the minute, whose end is a drop. */
const HANDS = { hour: 7.6, minute: 12 };
const hour = () => ({
  K: FINE, box: [-1.6, 1.6, -2.4, 8.6, -0.8, 0.8], blend: 0.1, core: GOLD[1],
  shapes: [path('gold', [[0, -1.8, 0], [0, 7.4, 0]], 0.5, 0.36, { hard: true, flat: 0.8 }), { tag: 'gold', hard: true, d: (x, y, z) => max(abs(z) - 0.34, abs(x) + abs(y - 6) * 0.6 - 1.3) }],
  paint: (q) => (q.d > 0 ? 0 : gold(q, 0.16)),
});
const minute = () => ({
  K: FINE, box: [-1.7, 1.7, -3.4, 13.4, -0.9, 0.9], blend: 0.1, core: GOLD[1],
  shapes: [path('gold', [[0, -2.6, 0], [0, 9.4, 0]], 0.46, 0.3, { hard: true, flat: 0.8 }), hoop('gold', [0, -2.7, 0], 0.7, 0.28, 'z', { hard: true }), ell('drop', [0, 10, 0], [1.1, 1.1, 0.7], { hard: true }), path('drop', [[0, 10.4, 0], [0, 12.6, 0]], 0.8, 0.14, { hard: true })],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'drop' ? BLOOD[hypot(q.x, q.y - 10) < 0.5 ? 1 : 2] : gold(q, 0.16)),
});

/* ------------------------------------------------------------ arms and legs ------------------------------------------------------------ */

const CAP = loft('cap', 'y', [[-5, 0.3, 0, 2.7, 2.8, 2.8], [-2, 0.2, 0, 2.6, 2.8, 2.8], [0.6, 0, 0, 2.3, 2.6, 2.6], [2, -0.4, 0, 1.4, 1.8, 1.8]], { hard: true });
const capEnd = (x) => -4.2 + 0.5 * max(0, 2 - x);
const arm = (s) => () => ({
  K, box: [-3.8, 3.8, -10.4, 3, -3.6, 3.6], blend: 0.8, shell: 0.3, core: ROBE[0],
  shapes: [
    worked(loft('robe', 'y', [[-9.6, 0, 0, 1.9, 2, 2], [-6, 0, 0, 1.9, 2, 2], [-2, s * 0.1, 0, 2, 2.1, 2.1], [1, 0, 0, 1.9, 1.9, 1.9]]), (x, y, z) => 0.18 * sin(atan2(x, z) * 5 + y * 0.5)),
    // The mantle goes on over the top of it.
    { tag: 'cap', hard: true, d: (x, y, z) => max(CAP.d(x * s, y, z), capEnd(x * s) - y) }, ell('stud', [s * 2.5, -0.4, 0], [0.7, 0.9, 0.9], { hard: true }),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'stud') return silver(q, 0.2);
    if (q.tag !== 'cap') return robeC(q, 0.02);
    const e = q.y - capEnd(q.x * s);
    return e < 0.6 ? gold(q, 0.06) : e < 1.1 ? MANTLES[0] : cloth(MANTLES, q, 0.08, { base: 0.46, top: 0.24, fold: 0.4 });
  },
});
/** Thin, and red to the elbow; the sleeve over it is its own piece. */
const fore = (s) => () => ({
  K: 2, box: [-2.6, 2.6, -10.8, 2, -2.6, 2.6], blend: 0.6, shell: 0.3, core: STAIN[0],
  shapes: [loft('skin', 'y', [[-10.2, 0, 0, 0.95, 1.05, 1], [-6, 0, 0, 1.1, 1.2, 1.2], [-2.4, 0, 0, 1.4, 1.5, 1.5], [0.8, 0, 0, 1.5, 1.6, 1.6]]), ...(s > 0 ? [hoop('cuff', [0, -8.7, 0], 1.35, 0.42), hoop('cuff', [0, -7.7, 0], 1.35, 0.42)] : [])],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'cuff' ? silver(q, 0.1) : stainC(q, 0.5 - (q.y + 10) * 0.12)),
});
/** Skin, and as much of it as is red: `k` 1, all. It goes up him in runs. */
const stainC = (q, k) => (k + (vnoise(q.x * 1.4, q.y * 0.4, q.z * 1.4, 921) - 0.5) * 0.9 > 0.42 ? toneAt(STAIN, lit(q, 0.12)) : toneAt(SKIN, lit(q, 0.02)));
/** A sleeve like a bell, that hangs from his elbow whichever way he points: slit, lined in black, and hemmed in gold. */
const SLEEVE = 11.4;
const FALL = loft('robe', 'y', [[-SLEEVE - 1, 0, -1.4, 3.1, 2.4, 3.2], [-7, 0, -0.9, 2.8, 2.3, 2.9], [-3, 0, -0.4, 2.4, 2.1, 2.4], [0.6, 0, 0, 2.05, 2.1, 2.1], [1.8, 0, 0, 1.5, 1.6, 1.6]]);
const sleeveEnd = (z) => -SLEEVE + 0.62 * max(0, z + 2.4);
const sleeve = () => ({
  K, box: [-4.2, 4.2, -SLEEVE - 0.6, 2.2, -5.4, 3.4], blend: 0.2, core: LINING[0],
  shapes: [{ tag: 'robe', hard: true, d: (x, y, z) => max(abs(worked(FALL, (a, b, c) => 0.24 * sin(atan2(a, c) * 7) * clamp01(-b / 6)).d(x, y, z)) - 0.42, y - 1.4, sleeveEnd(z) - y, z > 0.4 && y < -1.6 ? 1.2 * clamp01((-y - 1.6) / 5) + 0.3 - abs(x) : -9) }],
  paint(q) {
    if (q.d > 0) return 0;
    const v = q.y - sleeveEnd(q.z);
    if (inward(q)) return LINING[1];
    return v < 0.6 ? gold(q, 0) : v < 1 ? ROBE[0] : robeC(q, 0.08 * sin(atan2(q.x, q.z) * 7) + 0.04);
  },
});
const handC = (q) => (q.d > 0 ? 0 : q.tag === 'finger' && q.shape.along(q.x, q.y, q.z) > 0.86 ? DARK : stainC(q, 0.8));
/** The right is shut on the stem of the cup. */
const handR = () => ({ K: FINE, box: [-2.6, 2.6, -2.8, 2.4, -2.8, 2.8], blend: 0.5, core: STAIN[0], shapes: fist(1, 0.86), paint: handC });
/** The left lies open under what hangs over it: long fingers, a little up at the ends. Its palm looks along -x, toward him. */
const handL = () => ({
  K: FINE, box: [-3.4, 3.4, -7.4, 2, -3.4, 3.8], blend: 0.7, core: STAIN[0],
  shapes: [
    path('skin', [[0, 1.6, 0], [0, 0, 0]], 0.95, 1), ell('skin', [0, -1.2, 0], [0.75, 1.8, 1.45]),
    ...[-1.05, -0.35, 0.35, 1.05].map((z) => path('finger', [[0, -2.2, z * 0.95], [0.1, -4, z * 1.35], [0.8, -5.4 + abs(z) * 0.4, z * 1.7], [1.7, -6.3 + abs(z) * 0.7, z * 1.8]], 0.48, 0.26, { hard: true })),
    path('finger', [[0.1, -0.6, 1.1], [0.6, -1.8, 2.3], [1.4, -2.9, 2.8]], 0.52, 0.3, { hard: true }),
  ],
  paint: handC,
});

const thigh = () => () => ({ K: 1.5, box: [-3, 3, -12.6, 2.4, -3, 3], blend: 0.8, core: LINING[0], shapes: [loft('cloth', 'y', [[-11.8, 0, 0, 1.6, 1.7, 1.7], [-6, 0, 0, 1.9, 2, 2], [1, 0, 0, 2.2, 2.3, 2.3]])], paint: (q) => (q.d > 0 ? 0 : toneAt(LINING, lit(q))) });
const shin = () => () => ({ K: 1.6, box: [-2.6, 2.6, -11.8, 2, -2.6, 2.6], blend: 0.8, core: LINING[0], shapes: [loft('cloth', 'y', [[-11, 0, 0, 1.15, 1.2, 1.3], [-6, 0, 0, 1.4, 1.4, 1.7], [0.8, 0, 0, 1.6, 1.7, 1.6]])], paint: (q) => (q.d > 0 ? 0 : toneAt(LINING, lit(q))) });
/** Bare, and what he has walked through is on them. */
const foot = (s) => () => ({
  K: 2, box: [-2.4, 2.4, -2.6, 2, -2.8, 5.4], blend: 0.6, core: STAIN[0],
  shapes: [
    path('skin', [[0, 0.8, -0.2], [0, -0.8, 0.2]], 1.05, 1.1), path('skin', [[0, -1.2, -1.2], [s * 0.1, -1.1, 1.2], [s * 0.15, -1.5, 3]], 1.05, 1), ...[-0.95, -0.35, 0.25, 0.85].map((x, i) => ell('toe', [(x + 0.1) * 1 * s, -1.85, 4 - 0.16 * i], [0.4, 0.42, 0.75], { hard: true })),
  ].map((o) => cut(o, (x, y) => -2.41 - y)),
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'toe' && q.z > 4.3 && q.ny > 0.2 ? DARK : stainC(q, 0.9 + q.y * 0.3)),
});

/* ------------------------------------------------------------ what he has in his hands ------------------------------------------------------------ */

/** The cup, from the middle of his fist on the stem of it: how high its lip is, and what is in it. */
export const CUP = { lip: 6.6, full: 5.6, foot: -3.3 };
const BOWL = loft('silver', 'y', [[1.5, 0, 0, 0.8, 0.8, 0.8], [2.4, 0, 0, 1.9, 1.9, 1.9], [3.8, 0, 0, 2.5, 2.5, 2.5], [5.4, 0, 0, 2.6, 2.6, 2.6], [CUP.lip + 0.6, 0, 0, 2.8, 2.8, 2.8]], { hard: true });
const cup = () => ({
  K: FINE, box: [-4, 4, -4.2, 8.4, -4, 4], blend: 0.1, core: SILVER[0],
  shapes: [
    cut(less(BOWL, loft('', 'y', [[2.8, 0, 0, 1.3, 1.3, 1.3], [4, 0, 0, 1.9, 1.9, 1.9], [8, 0, 0, 2.2, 2.2, 2.2]])), (x, y) => y - CUP.lip), hoop('lip', [0, CUP.lip - 0.2, 0], 2.6, 0.34), path('silver', [[0, -3, 0], [0, 2, 0]], 0.62, 0.62, { hard: true }), ell('knop', [0, 1.3, 0], [1, 0.55, 1], { hard: true }),
    loft('silver', 'y', [[CUP.foot, 0, 0, 2, 2, 2], [CUP.foot + 0.7, 0, 0, 1.7, 1.7, 1.7], [CUP.foot + 1.6, 0, 0, 0.7, 0.7, 0.7]], { hard: true }), { tag: 'blood', hard: true, d: (x, y, z) => max(hypot(x, z) - 2.1, abs(y - CUP.full) - 0.4) }, hoop('ring', [0, CUP.foot + 0.6, -2.2], 0.5, 0.24, 'x', { hard: true }),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'blood') return BLOOD[vnoise(x * 0.9, 0, z * 0.9, 931) > 0.62 ? 2 : 3];
    if (tag === 'lip') return SILVER[5];
    if (tag === 'knop') return gold(q, 0.1);
    // Suns round the bowl of it, and it has been filled too often.
    const u = (((atan2(x, z) / (2 * PI)) * 5 + 5.5) % 1 - 0.5) * 3.2;
    if (y > 2.2 && hypot(x, z) > 1.8) { if (y > 4 && vnoise(atan2(x, z) * 2.4 + 9, y * 0.16, 1, 933) > 0.64) return STAIN[3]; if (sun(u, y - 4, 1.25, 8)) return gold(q, 0.24); }
    return silver(q, 0.14);
  },
});
/** The chain between his wrist and the foot of it, in two halves: how long one is, where it is made fast on his forearm and on the cup. */
export const CHAIN = { half: 4, wrist: [0, -8.2, -1.6], ring: [0, -2.7, -2.6] };
const chain = () => ({ K: FINE, box: [-1.4, 1.4, -5, 1, -1.4, 1.4], blend: 0.1, core: SILVER[0], shapes: links('link', [0, 0, 0], [0, -CHAIN.half, 0], 0, 0.62), paint: (q) => (q.d > 0 ? 0 : silver(q, 0.16)) });
/** What hangs over his other hand, and never keeps still: the heart of it, and the skin. */
export const BEAD = 2.05;
const bead = () => ({
  K: 2.5, box: [-2.8, 2.8, -2.8, 2.8, -2.8, 2.8], blend: 0.4, core: BLOOD[3] & 0xffffff,
  shapes: [ell('blood', [0, 0, 0], [BEAD, BEAD, BEAD])],
  paint(q) {
    if (q.d > 0) return 0;
    // Lit from above and before, as if there were a window.
    const h = hypot(q.x + 0.7, q.y - 0.9, q.z - 1.5);
    return BLOOD[h < 0.55 ? 0 : h < 1 ? 1 : q.ny < -0.5 || vnoise(q.x * 0.9, q.y * 0.9, q.z * 0.9, 941) > 0.66 ? 3 : 2];
  },
});
/** And drops of the same, on their way up out of the cup. */
const drop = () => ({ K: 2.5, box: [-1, 1, -1.2, 1.4, -1, 1], blend: 0.3, core: BLOOD[3] & 0xffffff, shapes: [ell('blood', [0, -0.2, 0], [0.72, 0.72, 0.72]), path('blood', [[0, 0, 0], [0, 1.1, 0]], 0.5, 0.1)], paint: (q) => (q.d > 0 ? 0 : BLOOD[q.y > 0.2 && q.z > 0 ? 1 : 2]) });

const ONCE = { chest, hips, skirts, head, dial, hour, minute, sleeve, handR, handL, cup, chain, bead, drop };
const SIDES = { arm, fore, thigh, shin, foot };
let form = null;
export function bloodAcolyteForm() {
  if (form) return form;
  const list = Object.entries(ONCE).map(([k, f]) => [k, () => carveForm(f())]);
  for (const [k, f] of Object.entries(SIDES)) for (const s of [1, -1]) list.push([`${k}${s > 0 ? 'R' : 'L'}`, () => carveForm(f(s)())]);
  return (form = joinForms([], ACOLYTE_U, list));
}
