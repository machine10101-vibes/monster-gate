import { carveForm, clamp01, ell, joinForms, lathe, lerp, less, path, slab, toneAt, vnoise } from '../giantForm.js';
import { lit, palm } from '../manForm.js';
import { GLOW } from '../piratePaint.js';
import { CARD, GILT, INK, JET, WAX, folded, gilt, mirrored, wax, zig } from './foldPaint.js';

/**
 * Vellora, the Paper Queen, cut out in pieces. She is card, and there is no more behind her than there is before: the white queen on the one side (+z, the way she faces)
 * and the black queen on the other, face and all, with a line of gilt all the way round where they are stuck together. A hundred pleats to the gown; a castle for a
 * crown; and a rook on the end of her sceptre. One unit is QUEEN_U metres. (How she goes about it: src/entities/grand/paperqueen.js.)
 */
const { abs, atan2, floor, hypot, max, PI, sin } = Math;
export const QUEEN_U = 0.04;
export const QUEEN_BONES = { hip: 27, waist: 1.4, neck: [0, 15, 0], shoulder: [5.4, 12.6, 0], arm: 8.8, grip: 10.2, wrist: 8.8, leg: [2.4, 0, 0], thigh: 12.4, shin: 12, sole: 2.6 };
const H = { hard: true };
/** Turned on a lathe, and standing on its foot at `c`: [how high, how wide], from the foot of it. */
const turned = (tag, c, prof) => ({ tag, hard: true, d(x, y, z) { const v = y - c[1]; let R = prof[0][1]; for (let i = 1; i < prof.length; i++) { const [[a, r], [b, w]] = [prof[i - 1], prof[i]]; if (v > a) R = lerp(r, w, clamp01((v - a) / (b - a))); } return max((hypot(x - c[0], z - c[2]) - R) * 0.9, prof[0][0] - v, v - prof[prof.length - 1][0]); } });
/** Where the two sides of her are stuck together, and which one (x, y, z) is on. */
const SEAM = 0.34;
/** Card: `flat` how bright it is by the way it is turned, the white of it or the black; `q.z` decides. Lines on it are ruled the other way about. */
const ramps = (z) => (z > 0 ? [CARD, JET] : [JET, CARD]);
const light = (q, more = 0) => lit({ ...q, nz: abs(q.nz) }, more, { base: 0.5, top: 0.24, front: 0.16, fold: 0.26, mottle: 0.05, size: 3, seed: 701 });
const card = (q, more = 0, z = q.z) => (abs(z) < SEAM ? gilt(q) : toneAt(ramps(z)[0], light(q, z > 0 ? more : more - 0.06)));
/** What is ruled on it. */
const ruled = (q, z = q.z) => toneAt(ramps(z)[1], z > 0 ? light(q, -0.1) : light(q, -0.16));

/* ------------------------------ her gown ------------------------------ */

export const PLEATS = 50;
const HEM = -25.9;
/** How wide and how deep it is at `y`. */
const gown = (y) => { const t = clamp01(-y / 26); return [4.7 + 3 * clamp01(t * 3.4) ** 0.8 + 5.4 * t ** 1.5, 3.2 + 1.8 * clamp01(t * 3.4) ** 0.8 + 4 * t ** 1.5]; };
const pleat = (x, y, z) => { const [w, k] = gown(y); return (atan2(x / w, z / k) / (2 * PI)) * PLEATS + 0.5; };
const skirts = () => ({
  K: 2.25, box: [-17, 17, HEM - 0.7, 1.4, -12, 12], blend: 0.2, core: JET[1],
  shapes: [{ tag: 'gown', hard: true, d(x, y, z) { const [w, k] = gown(y); const t = clamp01(-y / 26); const r = hypot(x / w, z / k); const f = zig(pleat(x, y, z)); return max(abs((r - 1) * lerp(k, w, abs(x) / (abs(x) + abs(z) + 0.01)) + (1 - f) * (0.25 + 1.05 * t)) - 0.42, HEM - 0.5 * f - y, y - 1); } }],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z } = q;
    const a = pleat(x, y, z);
    const f = zig(a);
    const i = floor(a);
    const out = x * q.nx + z * q.nz > 0;
    if (!out) return toneAt(z > 0 ? CARD : JET, 0.24 + 0.1 * f);
    // The line down each side of her, and the gilt round the foot of it.
    if (abs(atan2(x, z)) > 1.53 && abs(atan2(x, z)) < 1.62) return gilt(q);
    if (y < HEM + 0.7) return gilt(q, -0.06);
    const shade = (a - i > 0.5 ? 0.16 : -0.14) + 0.2 * (f - 0.5) + 0.08 * (y / 26);
    const [own, other] = ramps(z);
    const row = floor((y - HEM - 1.4) / 2.5);
    // A board of three ranks round the hem of it; a castle wall above that, ruled; and a thin stripe at the knee.
    if (row >= 0 && row < 3) return toneAt((((i + 100) >> 1) + row) % 2 ? own : other, 0.52 + shade * 0.8);
    if (y > HEM + 9.3 && y < HEM + 10.2 + (((i + 100) >> 1) % 2 ? 1.3 : 0)) return toneAt(other, 0.46 + shade * 0.5);
    if (y > -9 && y < -8.3) return toneAt(GILT, 0.5 + shade);
    return toneAt(own, 0.6 + shade + (vnoise(x * 0.16, y * 0.16, z * 0.16, 703) - 0.5) * 0.12);
  },
});

/* ------------------------------ her middle ------------------------------ */

const BODICE = [folded('bodice', mirrored([[3.1, -0.4, 0], [0, -0.4, 2.5], [0, -0.4, -2.5], [5.4, 8.6, 0], [0, 7.8, 4.1], [0, 7.8, -4.1], [4.6, 12.4, 0], [0, 12.6, 1.8], [0, 12.6, -1.8]]))];
const SEAL = [0, 9.1, 3.9];
/** Her collar stands behind her head like a fan: pleated too, and open at the front. */
const RUFF = 10.6;
const ruff = { tag: 'ruff', hard: true, d(x, y, z) { const [u, v] = [x, y - 12.6]; const r = hypot(u, v); const a = atan2(u, v); const f = zig((a / PI) * 13 + 0.5); return max(abs(z + 0.2 - (f - 0.5) * 1.6 * clamp01(r / RUFF)) - 0.4, r - RUFF - 0.9 * f, 2.6 - r, abs(a) - 2.0); } };
const chest = () => ({
  K: 2.5, box: [-12.4, 12.4, -3, 24.6, -4.8, 5], blend: 0.3, core: CARD[1],
  shapes: [
    ...BODICE, path('neck', [[0, 11.6, 0], [0, 16, 0]], 1.6, 1.25), path('waist', [[0, -2.4, 0], [0, 1, 0]], 3, 3), ruff,
    { ...ell('seal', SEAL, [1.7, 1.7, 0.8], H) }, ell('seal', [-0.5, 7.5, 4.2], [0.6, 0.9, 0.45], H),
    // A chain of gilt from shoulder to shoulder, on the one side and on the other.
    ...[1, -1].map((s) => path('chain', [[-4.9, 11.6, 0.6 * s], [-2.4, 9.8, 2.9 * s], [0, 9.2, 4 * s], [2.4, 9.8, 2.9 * s], [4.9, 11.6, 0.6 * s]], 0.42, 0.42, H)),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'seal') { const r = hypot(x, y - SEAL[1]); return tag === 'seal' && r < 1 && r > 0.5 ? WAX[1] : wax(q, 0.04); }
    if (tag === 'chain') return gilt(q, 0.06);
    if (tag === 'ruff') {
      const r = hypot(x, y - 12.6);
      const f = zig((atan2(x, y - 12.6) / PI) * 13 + 0.5);
      const front = q.nz > 0;
      if (r > RUFF - 0.1 + 0.9 * f) return gilt(q);
      if (abs(r - RUFF + 1.9) < 0.3) return toneAt(front ? JET : CARD, 0.5);
      return toneAt(front ? CARD : JET, 0.34 + 0.34 * f + 0.02 * (r - 6));
    }
    if (tag === 'neck' || tag === 'waist') return card(q, tag === 'neck' ? -0.12 : -0.1, z + 0.001);
    if (abs(z) < SEAM) return gilt(q);
    // Laced, and boned: lines ruled from her waist.
    const f = q.shape.at(x, y, z);
    if (y > 0.4 && y < 7.4 && abs(x) < 0.34) return gilt(q, -0.08);
    if (y > 0.4 && y < 7.8 && abs(abs(x) - 1.1 - 0.14 * y) < 0.2) return ruled(q);
    return toneAt(ramps(z)[0], 0.56 + f.n[0] * 0.16 + f.n[1] * 0.2);
  },
});
const hips = () => ({ K: 2, box: [-5, 5, -4, 2.8, -4, 4], blend: 0.5, core: CARD[1], shapes: [ell('hip', [0, -0.6, 0], [4.2, 3, 2.9]), slab('belt', [0, 1, 0], [3.9, 0.9, 3], 0.6, H)], paint: (q) => (q.d > 0 ? 0 : q.tag === 'belt' ? gilt(q) : card(q)) });

/* ------------------------------ her head, which has a face on the back of it too ------------------------------ */

const TOP = 9.2;
const head = () => ({
  K: 3.1, box: [-4.6, 4.6, -1.8, TOP + 1, -3.9, 3.9], blend: 0.5, core: CARD[1],
  shapes: [
    ell('face', [0, 4.2, 0], [2.75, 4.1, 2.5]), ell('face', [0, 1.5, 0], [1.9, 1.9, 2.1]), path('neck', [[0, -1.4, 0], [0, 1.4, 0]], 1.2, 1.3),
    ...[1, -1].flatMap((s) => [
      path('face', [[0, 5.3, 2.2 * s], [0, 3.7, 2.95 * s]], 0.34, 0.5), ...[1, -1].map((e) => path('brow', [[0.45 * e, 5.5, 2.5 * s], [1.3 * e, 6, 2.3 * s], [2.2 * e, 5.6, 1.5 * s]], 0.24, 0.18, H)),
      ell('lips', [0, 1.95, 2.05 * s], [0.7, 0.34, 0.5], H),
    ]),
    // Her hair, rolled up on either side like the scrolls of a column.
    ...[1, -1].map((e) => lathe('hair', [3.5 * e, 5.3, 0], [[-1.6, 1.5], [1.6, 1.5]], 'z', H)), ell('hair', [0, 7.1, 0], [3, 2.1, 2.5]),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'hair') {
      if (abs(z) < SEAM) return gilt(q);
      const r = hypot(abs(x) - 3.5, y - 5.3);
      // The scroll of it.
      if (abs(x) > 2 && y < 6.9 && abs(z) > 1.3) { const t = (r - (atan2(y - 5.3, abs(x) - 3.5) / (2 * PI)) * 0.72) / 0.72; return t - floor(t) < 0.34 ? ruled(q) : card(q, -0.16); }
      return (y + abs(x) * 0.3) * 0.8 % 1 < 0.22 ? ruled(q, z) : card(q, -0.16);
    }
    if (tag === 'lips') return WAX[3];
    if (tag === 'brow') return ruled(q);
    // Her eyes: lids lowered; there is a line under them. And one spot of red on each cheek, quite round.
    const s = z > 0 ? 1 : -1;
    if (abs(z) > 0.9 && tag === 'face') {
      const u = (abs(x) - 1.2) / 0.78;
      const v = y - 4.55;
      if (abs(u) < 1 && v < 0.34 * (1 - u * u) && v > -0.5 * (1 - u * u)) return v > 0.04 ? (s > 0 ? INK[1] : CARD[3]) : abs(u + 0.1) < 0.44 ? 0xffb040 | GLOW : s > 0 ? CARD[5] : JET[1];
      if (abs(v + 0.66 + 0.2 * u * u) < 0.13 && abs(u) < 1.1) return ruled(q);
      if (hypot(abs(x) - 1.85, y - 3.2) < 0.42) return WAX[3];
    }
    return card(q, 0.04, z + 0.001);
  },
});
/** Four walls and a parapet; an arrow slit to each side; somebody is at home. */
export const CROWN = [0, 7.6, 0];
const wallAt = (y) => (y < 4.6 ? 3.05 : 3.9);
const merlon = (x, z) => zig((atan2(x, z) / (2 * PI)) * 8 + 0.25) > 0.46;
const castle = (tag, r, h, top, teeth) => ({ tag, hard: true, d: (x, y, z) => { const e = hypot(x, z); return max(e - (y < top ? r : r * 1.26), (y > top + 0.4 ? r * 0.82 : 0) - e, -y, y - h + (zig((atan2(x, z) / (2 * PI)) * teeth + 0.25) > 0.46 ? 0 : 1.7)); } });
const crown = () => ({
  K: 2.9, box: [-4.4, 4.4, -0.5, 8.6, -4.4, 4.4], blend: 0.1, core: GILT[1],
  shapes: [less({ tag: 'wall', hard: true, d: (x, y, z) => { const e = hypot(x, z); return max(e - wallAt(y), (y > 5 ? 3.1 : 0) - e, -y, y - (merlon(x, z) ? 8 : 6.3)); } }, ...[0, PI / 2].map((a) => slab('slit', [0, 2.7, 0], [a ? 4 : 0.42, 1.3, a ? 0.42 : 4], 0.1, H))), ell('lamp', [0, 2.6, 0], [2.3, 1.8, 2.3], H)],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z } = q;
    if (q.tag === 'lamp') return 0xffa838 | GLOW;
    if (y < 0.7 || (y > 4.4 && y < 5.1) || q.ny > 0.7 && y > 5.8) return gilt(q, 0.04);
    if (abs(z) < SEAM && abs(x) > 1) return gilt(q);
    // Courses of stone, ruled.
    const row = floor(y / 1.5);
    const a = (atan2(x, z) / (2 * PI)) * 10 + (row % 2) * 0.5;
    if (y / 1.5 - row < 0.2 || a - floor(a) < 0.1) return toneAt(ramps(z)[1], 0.5);
    return card(q, 0, z);
  },
});

/* ------------------------------ her arms; and what nobody sees ------------------------------ */

const arm = (s) => ({ K: 2.4, box: [-3.6, 3.6, -10, 2.8, -2.8, 2.8], blend: 0.4, core: CARD[1], shapes: [path('arm', [[0, 0, 0], [0, -8.9, 0]], 1.35, 1.1), folded('puff', mirrored([[1.6, 1.9, 0], [0, 1.9, 1.5], [0, 1.9, -1.5], [2.8, -0.8, 0], [0, -0.8, 2.5], [0, -0.8, -2.5], [1.4, -3.6, 0], [0, -3.6, 1.4], [0, -3.6, -1.4]]))], paint: (q) => (q.d > 0 ? 0 : q.tag === 'puff' ? (abs(q.z) < SEAM ? gilt(q) : toneAt(ramps(q.z)[0], 0.56 + 0.12 * q.nx * s + 0.2 * q.shape.at(q.x, q.y, q.z).n[1])) : card(q, -0.06)) });
/** A sleeve with the end of it cut long, to a point, and slit; it is as flat as it was cut. */
const fore = () => ({
  K: 2.4, box: [-3.4, 3.4, -13, 1.9, -6.4, 2.6], blend: 0.3, core: CARD[1],
  shapes: [path('arm', [[0, 0, 0], [0, -9.2, 0]], 1.2, 0.86), folded('sleeve', mirrored([[1.4, 0.6, 0], [0, 0.6, 1.3], [0, 0.6, -1.3], [2.5, -7, 0.4], [0, -7.4, 2.2], [1.7, -8, -3.4], [0, -12, -5.6]]))],
  paint(q) { if (q.d > 0) return 0; if (q.tag === 'arm') return card(q, -0.04); const f = q.shape.at(q.x, q.y, q.z); return f.edge < 0.28 || abs(q.x) < SEAM ? gilt(q) : q.y < -6.4 && f.edge > 0.5 && f.edge < 0.9 ? ruled(q, f.n[2] + 0.2) : toneAt(ramps(f.n[2] + 0.2)[0], 0.56 + 0.2 * f.n[1] + 0.14 * f.n[0]); },
});
const hand = (s, grips) => ({ K: 3, box: [-2.4, 2.4, -3.6, 2, -2, 2.2], blend: 0.4, core: CARD[1], shapes: grips ? [path('hand', [[0, 1.5, 0], [0, 0.3, 0]], 0.84, 1), slab('hand', [0.3 * s, -0.2, 0], [0.95, 1.25, 1.15], 0.5), ...[-0.75, -0.25, 0.25, 0.75].map((z) => path('finger', [[0.9 * s, 0.4, z * 1.2], [0.2 * s, -1.2, z * 1.3], [-0.9 * s, -0.6, z * 1.2]], 0.36, 0.34, H))] : palm(s, 0.84), paint: (q) => (q.d > 0 ? 0 : q.y > 1 ? gilt(q) : toneAt(CARD, light(q, 0))) });
const limb = (tag, y0, r0, y1, r1) => () => ({ K: 1.7, box: [-3, 3, y1 - 1.6, y0 + 2.4, -3, 3], blend: 0.3, core: CARD[1], shapes: [path(tag, [[0, y0, 0], [0, y1, 0]], r0, r1)], paint: (q) => (q.d > 0 ? 0 : card(q, -0.1)) });
/** One shoe of hers is white, and the other is too, in front. */
const foot = () => ({ K: 2.3, box: [-2.2, 2.2, -2.7, 2, -2.8, 6.6], blend: 0.4, core: CARD[1], shapes: [folded('shoe', mirrored([[1.2, 1.2, -0.6], [0, 1.5, 1], [1.4, -2.5, -1.8], [1.8, -2.5, 1.6], [0, -2.5, 6.2], [0, -0.9, 3.6], [0, -2.5, -2.4]]))], paint: (q) => (q.d > 0 ? 0 : q.y < -1.9 ? GILT[2] : card(q, 0, q.z - 0.6)) });

/* ------------------------------ her sceptre ------------------------------ */

/** By where her fist is on it. */
export const ROD = { top: 31, butt: -21 };
const sceptre = () => ({
  K: 2.5, box: [-4.6, 4.6, ROD.butt - 0.8, ROD.top + 0.8, -4.6, 4.6], blend: 0.2, core: GILT[1],
  shapes: [
    path('rod', [[0, ROD.butt + 2, 0], [0, 20, 0]], 0.72, 0.72), turned('ferrule', [0, 0, 0], [[ROD.butt, 0.2], [ROD.butt + 2.6, 1.05], [ROD.butt + 3.2, 0.9]]), ...[-3.2, 3.2].map((y) => turned('ring', [0, y, 0], [[-0.5, 1.05], [0.5, 1.05]])),
    turned('foot', [0, 18, 0], [[0, 0.8], [0.8, 2.9], [2, 3.1], [2.8, 1.9]]), turned('rook', [0, 20.6, 0], [[0, 2.3], [5, 1.8], [6, 2.7]]), { ...castle('rook', 2.5, 4.4, 1.6, 6), d: ((c) => (x, y, z) => c.d(x, y - (ROD.top - 4.4), z))(castle('rook', 2.5, 4.4, 1.6, 6)) },
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'rod') { const a = atan2(x, z) / (2 * PI) + y / 5.6; return toneAt(a * 2 - floor(a * 2) < 0.5 ? CARD : JET, 0.52 + 0.24 * q.nx); }
    if (tag === 'rook') return y > ROD.top - 3 && y < ROD.top - 2.5 || q.ny > 0.7 ? gilt(q, 0.04) : abs(z) < SEAM ? gilt(q) : abs(x) < 0.4 && y > 22.6 && y < 24.8 ? GILT[0] : card(q, 0.02);
    return gilt(q, 0.06);
  },
});

/* ------------------------------ her people ------------------------------ */

const base = (r, h) => [turned('base', [0, 0, 0], [[0, r], [h * 0.5, r], [h * 0.62, r * 0.84], [h, r * 0.8]])];
const chessman = (shapes, box, black, K = 1.9) => () => ({
  K, box, blend: 0.4, core: black ? JET[1] : CARD[1], shapes,
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'ring' || (q.tag === 'base' && q.y > 0.9 && q.y < 1.5)) return gilt(q, 0.02);
    if (q.tag === 'eye') return 0xffa838 | GLOW;
    if (q.tag === 'slit') return GILT[0];
    const c = light(q, black ? 0.04 : 0);
    if (q.tag === 'mane') return toneAt(black ? CARD : JET, c - 0.06);
    return toneAt(black ? JET : CARD, c + (q.crease ? -0.1 : 0));
  },
});
/** A pawn: a ball, a collar, and a foot to stand on. */
const PAWN = [...base(3.7, 2.2), turned('body', [0, 2, 0], [[0, 2.9], [2.6, 1.7], [6, 1.25]]), turned('ring', [0, 7.8, 0], [[-0.5, 2], [0.5, 2]]), ell('body', [0, 10.4, 0], [2.5, 2.5, 2.5])];
/** A knight: only the horse of it was ever wanted. */
const KNIGHT = [
  ...base(5.2, 2.8), path('body', [[0, 2.6, -0.6], [0, 7, -1.4]], 4.3, 3.7), path('body', [[0, 7, -1.4], [0, 11.6, -0.8], [0, 14.2, 0.8]], 3.7, 2.8), path('body', [[0, 14, 0.8], [0, 13, 4.2], [0, 11.6, 6.8]], 2.8, 1.7), path('body', [[0, 11.8, 2.2], [0, 10.9, 5.9]], 1.8, 1.2),
  ...[1, -1].flatMap((s) => [path('body', [[1 * s, 15.4, 0], [1.3 * s, 18.3, -0.4]], 0.85, 0.2, H), ell('eye', [2.5 * s, 13.9, 2.4], [0.5, 0.6, 0.6], H), ell('slit', [0.95 * s, 12, 7.5], [0.4, 0.34, 0.4], H)]),
  ...[0, 1, 2, 3, 4, 5].map((i) => { const t = i / 5; const [y, z] = [15.8 - 11.4 * t, -2.2 - 3 * sin(1.3 * (1 - (1 - t) ** 2)) - 0.4]; return path('mane', [[0, y, z + 1.4], [0, y + 0.5, z], [0, y - 1, z - 1.2]], 1.15, 0.4, H); }),
];
/** And the rook, as there is one at every corner of the board. */
const ROOK = [...base(5.6, 3), turned('body', [0, 2.8, 0], [[0, 4.3], [3, 3.4], [10.6, 3.1], [12, 4.3]]), ((c) => ({ ...c, d: (x, y, z) => c.d(x, y - 11.6, z) }))(castle('body', 3.9, 5.4, 1.4, 8)), turned('ring', [0, 12, 0], [[-0.4, 4.4], [0.4, 4.4]]), turned('ring', [0, 3.6, 0], [[-0.4, 4.3], [0.4, 4.3]]), ...[0, PI / 2].map((a) => slab('slit', [0, 8, 0], [a ? 3.5 : 0.5, 1.5, a ? 0.5 : 3.5], 0.1, H))];
/** One square of the board, and it is hers, or it is nobody's. */
export const SQUARE = 21;
const square = (black) => () => ({ K: 1.05, box: [-SQUARE / 2, SQUARE / 2, 0, 1, -SQUARE / 2, SQUARE / 2], blend: 0.1, core: black ? JET[1] : CARD[1], shapes: [{ tag: 'square', hard: true, d: (x, y, z) => max(abs(x) - SQUARE / 2, abs(z) - SQUARE / 2, -y, y - 1) }], paint: (q) => { const e = SQUARE / 2 - max(abs(q.x), abs(q.z)); return q.d > 0 ? 0 : e > 0.9 && e < 1.9 ? GILT[3] : black ? JET[vnoise(q.x * 0.3, q.z * 0.3, 1, 707) > 0.5 ? 1 : 2] : CARD[vnoise(q.x * 0.3, q.z * 0.3, 1, 707) > 0.5 ? 2 : 3]; } });

let form = null;
export function paperqueenForm() {
  const twins = [['thigh', limb('leg', 0, 2.1, -12.2, 1.6)], ['shin', limb('leg', 0, 1.6, -11.6, 1)], ['foot', foot]].map(([k, f]) => [`${k}R`, () => carveForm(f()), { twin: `${k}L` }]);
  return (form ||= joinForms([], QUEEN_U, [
    ['chest', () => carveForm(chest())], ['hips', () => carveForm(hips())], ['skirts', () => carveForm(skirts())], ['head', () => carveForm(head())], ['crown', () => carveForm(crown())],
    ['armR', () => carveForm(arm(1))], ['armL', () => carveForm(arm(-1))], ['foreR', () => carveForm(fore()), { twin: 'foreL' }], ['handR', () => carveForm(hand(1, true))], ['handL', () => carveForm(hand(-1))], ...twins,
    ['sword', () => carveForm(sceptre())],
  ]));
}
let men = null;
/** Hers, and the other side's. They are all hers. */
export const chessmen = () => (men ||= joinForms([], QUEEN_U, [0, 1].flatMap((b) => [
  [`pawn${b}`, () => carveForm(chessman(PAWN, [-4.2, 4.2, -0.2, 13.4, -4.2, 4.2], b)())], [`knight${b}`, () => carveForm(chessman(KNIGHT, [-5.8, 5.8, -0.2, 19, -6.6, 8.8], b)())],
  [`rook${b}`, () => carveForm(chessman(ROOK, [-6.2, 6.2, -0.2, 17.6, -6.2, 6.2], b, 1.7)())], [`square${b}`, () => carveForm(square(b)())],
])));
