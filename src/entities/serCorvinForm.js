import { feathers, vane } from './dawnForm.js';
import { both, carveForm, clamp01, ell, hoop, joinForms, less, loft, pair, path, ramp01, slab, toneAt, vnoise } from './giantForm.js';
import { cloth, cut, fist, lit, metal, palm, thigh as thighOf, worked } from './manForm.js';
import { GLOW } from './piratePaint.js';

/**
 * Ser Corvin, the Headless, of Castle Hollowmere, carved in pieces over the kit's man: the captain of the Duke's guard, in blue steel lapped
 * like feathers, with a raven's head on each shoulder, plumes behind his collar and a cape cut like a wing. A green fire stands where his head
 * ought to be. The head itself he carries by the hair, helmet and all, and it is what he sees with. His sword is Nevermourn; and there is
 * a horse, when he wants one, that is made of the same fire. One unit is CORVIN_U metres; +z is the way he faces.
 */
const { abs, atan2, cos, floor, hypot, max, min, sin, PI } = Math;
export const CORVIN_U = 0.036;
export const CORVIN_BONES = { hip: 26, waist: 1.6, neck: [0, 15.2, 0.2], shoulder: [8.6, 12.4, -0.2], arm: 9.4, grip: 10, wrist: 9, leg: [3.5, 0, 0], thigh: 12, shin: 11.2, sole: 2.8 };
const H = { hard: true };
const K = 1.9;
const FINE = 2.3;

/* ------------------------------------------------------------ paint ------------------------------------------------------------ */

const STEEL = [0x090d16, 0x131b2a, 0x1f2b42, 0x314262, 0x4b628c, 0x7c96c0, 0xc6d6ee];
const QUILL = [0x080a10, 0x10151f, 0x1b2433, 0x2b384e, 0x445775, 0x6f86ab];
const SILVER = [0x31343f, 0x555a69, 0x838a9c, 0xb3bbcb, 0xdce2ec, 0xffffff];
const COAT = [0x0a0f1a, 0x121b2c, 0x1d2b44, 0x2c4062, 0x415a84];
const LINED = [0x062826, 0x0a3d39, 0x10564f, 0x1a746a];
const SASH = [0x20040a, 0x3f0a13, 0x65111d, 0x8d1a28, 0xb42c36];
const MAIL = [0x0c0f16, 0x1b202b, 0x313846, 0x525b6c];
const FLESH = [0x303a42, 0x55636a, 0x839190, 0xb0b9b0, 0xd4d8cb, 0xf0f1e4];
const HAIR = [0x07070b, 0x12131a, 0x20222c, 0x353947, 0x5d6374];
const CUT = [0x1a0408, 0x4a0c14, 0x8a1c26];
const DARK = 0x04070a;
/** Soul fire, from the outside of it in. */
export const SOUL = [0x064541, 0x0b6f66, 0x17a896, 0x3ae0c8, 0x8ff6e6, 0xe8fffb].map((c) => c | GLOW);

const wave = (v, step) => abs((((v / step) % 1) + 1) % 1 - 0.5);
const steel = (q, more = 0) => metal(STEEL, q, more + (vnoise(q.x * 0.5, q.y * 0.5, q.z * 0.5, 1201) - 0.5) * 0.16);
const silver = (q, more = 0) => toneAt(SILVER, lit(q, more, { base: 0.5, top: 0.34, front: 0.12, fold: 0.42, mottle: 0.1, size: 1 }));
const mail = (q) => toneAt(MAIL, lit(q, wave(q.y + (floor((atan2(q.x, q.z) * 5) / 0.9) % 2) * 0.5, 1.1) < 0.17 ? -0.3 : 0.06));
/** A plate cut like a feather: its edge is bright, its quill dark, and it goes under the next. */
const plumed = (ramp, q, more = 0, rim = 0.62, edge = SILVER[2]) => {
  const [v, up] = q.shape.feather(q.x, q.y, q.z);
  if (up < rim) return edge;
  if (v > 0.93) return ramp[0];
  return toneAt(ramp, lit(q, more + 0.16 - 0.06 * min(6, up) - 0.1 * v * v, { mottle: 0.04 }));
};
/** One long one, black, with its barbs. */
const vaned = (q, more = 0, x = q.x, tip = 0.93) => {
  const [t, v, , rim] = q.shape.at(x, q.y, q.z);
  if (rim < 0.5 || t > tip) return QUILL[4];
  return abs(v) < 0.26 ? QUILL[0] : toneAt(QUILL, lit(q, more + 0.12 * t, { mottle: 0.05 }));
};
const inward = (q) => q.nx * q.x + q.nz * q.z < -0.2 * hypot(q.x, q.z);
/** Fire: white at the root of it, `k` 0, and dark at the tip. */
const burning = (k) => SOUL[k < 0.1 ? 5 : k < 0.28 ? 4 : k < 0.58 ? 3 : k < 0.82 ? 2 : 1];
const blaze = (q) => (q.d > 0 ? 0 : burning(clamp01(q.shape.along(q.x, q.y, q.z) + 0.24 * (vnoise(q.x * 0.6, q.y * 0.3, q.z * 0.6, 1203) - 0.5))));
/** A tongue of it from `p`, `h` high, leaning by `lx`, `lz`. */
const tongue = (p, h, r, lx = 0, lz = 0, turn = 0) => path('flame', [p, [p[0] + lx * 0.2 + sin(turn) * r * 0.7, p[1] + h * 0.36, p[2] + lz * 0.2 + cos(turn) * r * 0.7], [p[0] + lx * 0.6 - sin(turn) * r * 0.6, p[1] + h * 0.7, p[2] + lz * 0.6 - cos(turn) * r * 0.6], [p[0] + lx, p[1] + h, p[2] + lz]], r, 0.16, H);

/* ------------------------------------------------------------ his body ------------------------------------------------------------ */

const TRUNK = loft('mail', 'y', [[-3, 0, 0, 5.6, 4.2, 4], [0, 0, 0.1, 5.5, 4.2, 3.9], [3.4, 0, 0.1, 6.2, 4.8, 4.2], [7, 0, 0, 7.6, 5.6, 4.8], [10, 0, -0.1, 8.5, 5.7, 5.1], [12.2, 0, -0.3, 7.9, 4.7, 4.8], [13.8, 0, -0.3, 5.6, 3.6, 3.9], [15.4, 0, -0.1, 3.4, 2.9, 3]]);
/** His breastplate comes to a keel. */
const BREAST = worked(TRUNK, (x, y, z) => (z > 0 ? 1.25 * max(0, 1 - abs(x) / 5) * clamp01((14 - y) / 5) * clamp01((y - 2) / 4) : 0));
const COLLAR = loft('gorget', 'y', [[11.6, 0, -0.1, 6.4, 4.9, 5], [13.4, 0, 0, 5.1, 4.5, 4.7], [15.4, 0, 0.1, 4.5, 4.4, 4.6], [18, 0, 0.1, 5.1, 5, 5.5], [20.4, 0, 0, 6.2, 6, 7]], H);
/** Its rim: low before his throat, and high behind. */
const rimAt = (x, z) => { const a = abs(atan2(x, z)); return 15.6 + 3.4 * ramp01(0.5, 2.4, a) + 0.5 * wave(a * 1.75, 1) * 2; };
/** The raven, white, with its wings spread. Below zero inside it. */
const RAVEN = (x, y) => {
  const u = abs(x);
  const v = y - 9.7;
  const body = max(hypot(x / 1.05, (v + 0.3) / 2.7) - 1, -9);
  const top = 1.9 + 0.42 * u - 0.052 * u * u;
  const low = top - 3.6 - 0.12 * u + 1.9 * wave(u + 0.2, 2.4) + 0.05 * u * u;
  const wings = max(u - 6.7, 0.6 - u, v - top, low - v);
  const head = min(hypot(x - 0.35, v - 3.3) - 1.02, max(abs(v - 3.35 + 0.12 * (x - 1)) - 0.42 * clamp01((3.3 - x) / 1.6), 0.8 - x, x - 3.1));
  const tail = max(abs(x) - 0.7 - 0.3 * (-v - 2.4), v + 2, -4.7 - v);
  return min(body, wings, head, tail);
};
const chest = () => ({
  K: 1.55, box: [-11, 11, -3.4, 20.6, -7.8, 8.8], blend: 0.7, shell: 0.3, core: MAIL[0],
  shapes: [
    TRUNK,
    { tag: 'plate', hard: true, d: (x, y, z) => max(abs(BREAST.d(x, y, z) - 0.8) - 0.5, y - 13.6 + 0.1 * abs(x), 4.2 - 0.12 * abs(x) - y) },
    { tag: 'raven', hard: true, d: (x, y, z) => max(abs(BREAST.d(x, y, z) - 1.4) - 0.42, RAVEN(x, y) * 0.8, 1 - z) },
    { tag: 'lip', hard: true, d: (x, y, z) => max(abs(BREAST.d(x, y, z) - 1) - 0.66, abs(y - 13.2 + 0.1 * abs(x)) - 0.42) },
    // Two rows of steel feathers from his ribs to his belt.
    feathers('feather', TRUNK, 0.5, { top: 5.4, low: 1.4, step: PI / 4, deep: 1.9, lip: 0.5 }), feathers('feather', TRUNK, 0.2, { top: 3, low: -1.2, step: PI / 4, deep: 1.9, turn: 0.5, lip: 0.6 }),
    // The Duke's colours, twice round his middle, and his belt over them.
    { tag: 'sash', hard: true, d: (x, y, z) => max(abs(TRUNK.d(x, y, z) - 1.1 - 0.24 * sin(y * 4 + atan2(x, z) * 1.4)) - 0.6, abs(y - 0.3 + 0.5 * sin(atan2(x, z))) - 1.5) },
    { tag: 'belt', hard: true, d: (x, y, z) => max(abs(TRUNK.d(x, y, z) - 1.3) - 0.66, abs(y + 1.9) - 0.8) }, slab('buckle', [0, -1.7, 5.8], [1.6, 1.3, 0.6], 0.4),
    // The collar that was made for a head.
    { tag: 'gorget', hard: true, d: (x, y, z) => max(abs(COLLAR.d(x, y, z)) - 0.52, 11.8 + 0.12 * abs(x) - y, y - rimAt(x, z)) },
    ...[0.62, -0.62].map((a) => ell('stud', [sin(a) * 5, 13.4, cos(a) * 4.8], [0.6, 0.6, 0.6], H)),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    switch (tag) {
      case 'plate': return z > 0 && abs(x) < 0.4 ? STEEL[5] : z < 0 && abs(x) < 0.4 ? STEEL[0] : y < 5 - 0.12 * abs(x) ? silver(q, -0.2) : steel(q, 0.04);
      case 'raven': return silver(q, 0.14 + (abs(x) > 1.4 && wave(abs(x) + 0.2, 2.4) > 0.4 && y < 10.6 ? -0.4 : 0));
      case 'lip': case 'stud': return silver(q, -0.04);
      case 'feather': return plumed(STEEL, q, -0.02);
      case 'sash': return cloth(SASH, q, 0.2 * sin(y * 4 + atan2(x, z) * 1.4));
      case 'belt': return wave(atan2(x, z) * 5.4, 1.7) < 0.1 && abs(y + 1.9) < 0.4 ? SILVER[3] : toneAt(QUILL, lit(q, 0.04));
      case 'buckle': return hypot(x, y + 1.7) < 0.7 ? SOUL[3] : silver(q);
      case 'gorget': {
        const up = rimAt(x, z) - y;
        if (inward(q)) return y > 16.4 ? LINED[2] : y > 14.6 ? LINED[3] : LINED[1];
        return up < 0.8 ? silver(q, 0.06) : up < 1.2 ? STEEL[0] : steel(q, 0.02);
      }
      default: return mail(q);
    }
  },
});
const hips = () => ({
  K: 1.7, box: [-7.6, 7.6, -7.4, 1.4, -6.4, 6.4], blend: 0.8, core: MAIL[0],
  shapes: [
    loft('mail', 'y', [[-5.4, 0, 0, 5.8, 4.4, 4.4], [-1, 0, 0, 5.8, 4.4, 4.2], [1.4, 0, 0, 5.5, 4.2, 4]]),
    // The knot of his sash, and the ends of it.
    ell('sash', [-6, -0.6, 2.6], [1.4, 1.5, 1.3], H), ...[[-6.6, -6.6, 4], [-7, -5, 1.6]].map((e) => path('sash', [[-6, -0.8, 2.8], [(-6 + e[0]) / 2 - 0.6, -3.4, (2.8 + e[2]) / 2 + 0.4], e], 0.9, 0.6, { hard: true, flat: 0.5 })),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'sash' ? cloth(SASH, q, 0.1) : mail(q)),
});

/** What hangs from his belt: two rows of steel feathers, and his coat, split before and behind for the saddle. */
const HEM = -19;
const SKIRT = loft('coat', 'y', [[HEM - 1.4, 0, -0.6, 9.6, 8.2, 10], [-12, 0, -0.3, 8.8, 7.6, 8.4], [-5, 0, 0, 7.9, 6.8, 6.8], [0.6, 0, 0, 6.8, 5.6, 5.4]]);
const pleat = (x, y, z) => (0.42 * sin(atan2(x, z) * 10 + 0.6) + 0.24 * sin(atan2(x, z) * 4)) * clamp01(-y / 8);
const COATED = worked(SKIRT, pleat);
const turnOf = (x, z) => abs(atan2(x, z));
const slitAt = (y) => 0.2 + 0.3 * clamp01(-y / 19);
const coatHem = (x, z) => { const a = atan2(x, z); return HEM + 1.4 * vnoise(sin(a) * 4, 1, cos(a) * 4, 1205) + (vnoise(a * 5, 2, 0, 1207) > 0.68 ? 2 : 0) + (z > 0 ? 1.6 : 0); };
const skirts = () => ({
  K: 1.4, box: [-11.4, 11.4, HEM - 0.4, 1.2, -12, 10], blend: 0.1, core: COAT[0],
  shapes: [
    { tag: 'coat', hard: true, d: (x, y, z) => max(abs(COATED.d(x, y, z) + 0.1) - 0.56, y + 1, coatHem(x, z) - y, (slitAt(y) - turnOf(x, z)) * 7, (turnOf(x, z) - PI + 0.14 * clamp01((-y - 7) / 6)) * 7) },
    feathers('feather', SKIRT, 1, { top: -1, low: (a) => -9 + 1.8 * max(0, sin(a)), step: PI / 5, deep: 2.3, lip: 0.4, keep: (x, y, z) => (0.16 - turnOf(x, z)) * 6 }),
    feathers('feather', SKIRT, 1.2, { top: 0.8, low: (a) => -4 + 0.9 * max(0, sin(a)), step: PI / 5, deep: 2.2, turn: 0.5, lip: 0.6, keep: (x, y, z) => (0.05 - turnOf(x, z)) * 6 }),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'feather') return inward(q) ? STEEL[0] : plumed(STEEL, q, -0.02);
    if (inward(q)) return cloth(LINED, q, 0);
    const up = y - coatHem(x, z);
    if (turnOf(x, z) - slitAt(y) < 0.1 || (up < 1.5 && up > 0.7)) return silver(q, -0.24);
    return up < 0.7 ? COAT[0] : cloth(COAT, q, -0.2 * pleat(x, y, z) + 0.04);
  },
});

/** His cape, from the collar to his heels: a mantle of short feathers, and under it the long ones of a wing. */
export const CAPE_AT = [0, 13.2, -5];
const LOW = -35;
const half = (y) => 6.8 + 5.4 * ramp01(1, LOW, y);
const behind = (x, y) => -0.7 - 4 * ramp01(-2, LOW, y) + (x / half(y)) ** 2 * (4.6 - 1.4 * ramp01(0, LOW, y)) + 0.5 * cos(x * 1.05) * ramp01(-4, -26, y);
/** The long ones: how far across the one there is at (x, y) this is, and where it ends. */
const flight = (x, y) => { const w = 2 * (half(y) / 5); const i = floor(x / w + 0.5); return [abs(x / w - i) * 2, LOW + 3.4 * vnoise(i * 3.7, 2, 0, 1209) + 0.16 * i * i, i]; };
const capeHem = (x, y) => { const [v, low] = flight(x, y); return low + 3 * v ** 2.4; };
/** The rows of short ones over them: how deep a row is, and how broad a feather. */
const ROW = 4.2;
const BROAD = 3.4;
const rowOf = (x, y) => { const r = floor(-y / ROW); const u = x / BROAD + (r % 2) * 0.5; return [abs(u - floor(u + 0.5)) * 2, -y / ROW - r, r]; };
const cape = () => ({
  K: 1.4, box: [-13, 13, LOW - 0.6, 1.8, -7.4, 5], blend: 0.1, core: QUILL[0],
  shapes: [
    { tag: 'long', hard: true, d: (x, y, z) => { const [v, low] = flight(x, y); return max(abs(z - behind(x, y) + 0.3 * (1 - v * v)) - 0.46, (abs(x) - half(y)) * 0.8, y + 6, capeHem(x, y) - y, y < low + 13 ? (v - 0.9) * 2.4 : -9); } },
    { tag: 'short', hard: true, d: (x, y, z) => { const [v, k] = rowOf(x, y); return max(abs(z - behind(x, y) + 0.7 + 0.8 * k * (1 - 0.5 * v * v)) - 0.6, (abs(x) - half(y) - 0.2) * 0.8, y - 1.2 + (x / 6.6) ** 2 * 1.1, -16.4 + 1.8 * v * v - y); } },
    // It is held at each shoulder.
    pair(ell('clasp', [6.1, 0, 1.8], [1.5, 1.5, 1.2], H)),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'clasp') return hypot(abs(x) - 6.1, y) < 0.7 ? SOUL[2] : silver(q);
    if (z > behind(x, y) + 0.1) return cloth(LINED, q, 0.1 * cos(x * 1.05));
    if (tag === 'short') { const [v, k, r] = rowOf(x, y); const e = 0.98 - 0.62 * v * v; return k > e + 0.04 ? QUILL[0] : k > e - 0.16 ? QUILL[4] : v > 0.88 ? QUILL[0] : toneAt(QUILL, 0.16 + 0.42 * k + 0.12 * vnoise(floor(x / BROAD + (r % 2) * 0.5) * 3, r, 0, 1211)); }
    const [v, low, i] = flight(x, y);
    if (v > 0.86) return QUILL[0];
    if (y - capeHem(x, y) < 0.9) return QUILL[4];
    return toneAt(QUILL, 0.24 + 0.18 * vnoise(i * 5, 1, 0, 1213) + 0.2 * clamp01((low + 9 - y) / 9) + q.nz * -0.06);
  },
});
/** The plumes that stand behind his collar: they rise when he does. */
export const PLUME_AT = [3, 14.2, -3.8];
const plumes = (s) => () => ({
  K: 1.55, box: [s > 0 ? -4 : -13, s > 0 ? 13 : 4, -2.4, 12.4, -8.4, 1.6], blend: 0.05, core: QUILL[0],
  shapes: [[-0.6, 11.4, -4, 2.5], [3, 10.6, -5, 2.4], [6.6, 8.2, -5.2, 2.3], [9.8, 4.6, -4.8, 2]].map(([x, y, z, w], i) => vane('plume', [s * (-1.4 + i * 0.7), -1 - i * 0.16, -0.4 + 0.2 * (i % 2)], [s * x, y, z], [y, -s * x, 0], w, 0.32, { bend: s * -0.5 })),
  paint: (q) => (q.d > 0 ? 0 : vaned(q, 0.08)),
});

/* ------------------------------------------------------------ where his head was ------------------------------------------------------------ */

/** The stump of it, down in the collar. */
const head = () => ({
  K: FINE, box: [-4.4, 4.4, -3, 1.6, -4.4, 4.4], blend: 0.2, core: CUT[0],
  shapes: [loft('flesh', 'y', [[-3, 0, -0.2, 3.3, 3, 3], [-0.6, 0, -0.1, 3, 2.9, 2.9], [0.5, 0, 0, 2.7, 2.6, 2.6]]), { tag: 'cut', hard: true, d: (x, y, z) => max(hypot(x, z) - 2.6, abs(y - 0.5) - 0.4) }, slab('bone', [0, 0.6, -0.8], [0.9, 0.6, 0.8], 0.3)],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'bone') return SOUL[5];
    if (q.tag === 'cut') return q.ny > 0.3 ? (hypot(q.x, q.z) > 2.2 ? CUT[2] : SOUL[hypot(q.x, q.z) > 1.5 ? 2 : 4]) : CUT[1];
    return q.y > -0.5 + 0.5 * sin(atan2(q.x, q.z) * 5) ? CUT[1] : toneAt(FLESH, lit(q, -0.1));
  },
});
/** What stands on it instead, in two fires, one inside the other. */
const blazeA = () => ({ K: 1.9, skin: 99, box: [-5.6, 5.6, -1.6, 18, -7, 5.6], blend: 0.05, core: SOUL[3], shapes: [tongue([0, -1, 0], 17, 2.5, -1, -4.4, 0.4), tongue([-1.4, -1, 0.7], 12.4, 1.9, -2.8, -2, 2), tongue([1.5, -1, 0.4], 13.6, 1.9, 3, -2.8, 4.1)], paint: blaze });
const blazeB = () => ({ K: 1.9, skin: 99, box: [-6, 6, -1.6, 11.6, -6.6, 6], blend: 0.05, core: SOUL[3], shapes: [0.3, 1.6, 2.7, 3.9, 5.3].map((a, i) => tongue([sin(a) * 2.2, -1, cos(a) * 2.2], 7 + 3.6 * vnoise(i * 3.3, 1, 0, 1215), 1.3, sin(a) * 1.8, cos(a) * 1.8 - 1.6, a * 2.3)), paint: blaze });

/* ------------------------------------------------------------ and his head ------------------------------------------------------------ */

/**
 * As he carries it, from his fist: how far down the nape of it is, that sits on his neck; an eye; the hinge of its jaw; and where it was cut.
 * Everything in it is carved from its own chin up, `NAPE` below his hand.
 */
export const NAPE = 17;
const down = ([x, y, z]) => [x, y - NAPE, z];
export const FACE_EYE = down([1.7, 6.7, 4]);
export const HINGE = down([0, 4.4, -0.2]);
export const CUT_AT = down([0, 0, -0.6]);
const lower = (s) => ({ ...s, d: (x, y, z) => s.d(x, y + NAPE, z), ...(s.along && { along: (x, y, z) => s.along(x, y + NAPE, z) }), ...(s.at && { at: (x, y, z) => s.at(x, y + NAPE, z) }) });
const HELM = ell('helm', [0, 8.2, -0.6], [4.9, 5.2, 5.5]);
const VISAGE = loft('flesh', 'y', [[2, 0, 0.2, 2.6, 2.8, 2.8], [4.4, 0, 0.3, 3.3, 3.8, 3.4], [6.4, 0, 0.1, 3.7, 3.9, 4], [9, 0, -0.4, 3.7, 3.9, 4.4], [11.6, 0, -0.6, 2.6, 2.6, 3]]);
/** How far below the edge of his helm, before his face. */
const brimAt = (x, z) => (z > 0 ? 8.3 - 5.6 * ramp01(2.5, 4.2, abs(x)) : 2.7 - 0.5 * clamp01(-z / 6));
const wisp = (pts, r0, r1) => path('hair', pts, r0, r1, H);
const face = () => ({
  K: 1.9, box: [-9.4, 9.4, -NAPE - 5.6, 4, -10.4, 11.4], blend: 0.35, core: FLESH[0],
  shapes: [
    less(VISAGE, ...[-1, 1].map((s) => ell('', [s * 1.7, 6.7, 4.4], [1.2, 0.86, 1.5], { rot: [0, 0, s * -0.12] }))),
    path('flesh', [[-2.8, 7.7, 3.2], [0, 7.4, 3.9], [2.8, 7.7, 3.2]], 0.62, 0.62), pair(ell('flesh', [2.4, 5.4, 2.9], [1.2, 0.66, 1])), path('flesh', [[0, 7.3, 3.7], [0, 6, 4.8], [0, 4.8, 4.9]], 0.46, 0.74),
    ...both((s) => [ell('ember', [s * 1.68, 6.65, 3.2], [0.92, 0.66, 0.6], H), path('hair', [[s * 0.9, 7.9, 4.1], [s * 2.2, 8.3, 3.9], [s * 3.2, 7.9, 3]], 0.42, 0.22, H), path('hair', [[s * 0.2, 4, 4.6], [s * 1.6, 3.6, 4.4], [s * 2.8, 2.4, 3.7], [s * 3.4, 1.2, 3.6]], 0.72, 0.2, H)]),
    // What is in his mouth, now.
    ell('ember', [0, 3.2, 1.9], [1.6, 0.8, 1.5], H), path('flesh', [[-1.6, 3.6, 3.4], [0, 3.6, 4], [1.6, 3.6, 3.4]], 0.4, 0.4, H),
    path('neck', [[0, 3.4, -1], [0, 0.2, -0.8]], 2.4, 2.5, H), { tag: 'cut', hard: true, d: (x, y, z) => max(hypot(x, z + 0.8) - 2.4, abs(y + 0.2) - 0.36) },
    // His helm: a raven, with its bill for the peak of it.
    { tag: 'helm', hard: true, d: (x, y, z) => max(abs(HELM.d(x, y, z) - 0.16) - 0.5, brimAt(x, z) - y, 1.8 - hypot(x, z + 0.6) - (y < 11 ? 9 : 0)) },
    { tag: 'helm', hard: true, d: (x, y, z) => max(abs(loftTail.d(x, y, z)) - 0.44, z + 2, y - 5.2, 1.8 - y) },
    { tag: 'brim', hard: true, d: (x, y, z) => max(abs(HELM.d(x, y, z) - 0.4) - 0.62, abs(y - brimAt(x, z) - 0.3) - 0.44, -0.4 - z) }, path('ridge', [[0, 12.9, 1.8], [0, 11.6, 4.4], [0, 10, 5.4]], 0.6, 0.6, H),
    path('bill', [[0, 9.4, 4], [0, 9.7, 7], [0, 8.2, 10.6]], 2.3, 0.24, { hard: true, flat: 0.74 }), pair(ell('stud', [3.1, 10, 4.1], [0.85, 0.85, 0.7], H)),
    hoop('ring', [0, 13, -0.6], 2.1, 0.62, 'y', H),
    ...both((s) => [[6.8, 14.4, -5.4, 1.7], [8, 10.4, -7, 1.7]].map(([x, y, z, w], i) => vane('wing', [s * 4.9, 8.6 - i * 1.4, 0.6 - i * 0.6], [s * x, y, z], [0, 1, 0.5], w, 0.32)).concat(ell('ring', [s * 5.2, 7.9, 0.4], [0.8, 1.2, 1.2], H))),
    // His hair, that he is held by; and what there is of it below.
    wisp([[0, 12.4, -0.6], [0.2, 14.6, -0.2], [0, NAPE + 0.6, 0]], 1.7, 0.95), wisp([[0, NAPE + 0.4, 0], [1, NAPE + 2.8, -1], [2.2, NAPE + 1.4, -3], [2.2, NAPE - 2.4, -4]], 0.9, 0.22), wisp([[0, NAPE + 0.4, 0], [-1, NAPE + 2.4, -0.6], [-2.4, NAPE + 0.6, -2], [-2.6, NAPE - 2, -2.4]], 0.7, 0.2),
    ...[[-2.7, -4.4, 0], [-1, -5, 1.2], [1.1, -4.7, 0.4], [2.7, -3.8, 1.8]].map(([x, y, k]) => wisp([[x, 3.4, -3.4], [x * 1.12, -0.4, -4.2], [x * 1.2 + 0.4 * sin(k), y, -3.8]], 1, 0.24)),
  ].map(lower),
  paint(q) {
    if (q.d > 0) return 0;
    const { x, z, tag } = q;
    const y = q.y + NAPE;
    switch (tag) {
      case 'ember': return y > 5 ? SOUL[hypot(abs(x) - 1.68, y - 6.65) < 0.4 ? 5 : 3] : SOUL[z > 2.6 ? 2 : 3];
      case 'hair': return toneAt(HAIR, lit(q, 0.08 + (wave(atan2(x, z) * 3 + x * 1.4, 1) < 0.16 ? 0.24 : 0)));
      case 'cut': return hypot(x, z + 0.8) > 1.9 ? CUT[2] : SOUL[hypot(x, z + 0.8) > 1.1 ? 2 : 4];
      case 'neck': return y < 0.9 + 0.5 * sin(atan2(x, z) * 5) ? CUT[1] : toneAt(FLESH, lit(q, -0.14));
      case 'helm': return inward(q) && y < 6 ? STEEL[0] : steel(q, 0.08);
      case 'brim': case 'ridge': case 'ring': return silver(q, -0.02);
      case 'stud': return hypot(abs(x) - 3.1, y - 10) < 0.42 ? SOUL[4] : silver(q, -0.1);
      case 'bill': return abs(y - (9.55 - 0.036 * (z - 6) ** 2) + 0.5) < 0.24 ? DARK : z > 9.4 ? silver(q) : toneAt(QUILL, lit(q, 0.16));
      case 'wing': { const [t, v, , rim] = q.shape.at(x, q.y, z); return rim < 0.45 || t > 0.9 ? SILVER[4] : abs(v) < 0.24 ? SILVER[0] : silver(q, -0.3); }
      default:
    }
    // His face: he has not slept, and he is not going to.
    const u = hypot((abs(x) - 1.7) / 1.5, (y - 6.65) / 1.2);
    if (z > 1.6 && u < 0.9) return DARK;
    if (z > 1.6 && u < 1.2) return FLESH[0];
    const gaunt = abs(x) > 1.8 && y < 5 && y > 2.4 ? -0.26 : 0;
    return toneAt(FLESH, lit(q, 0.06 + gaunt, { base: 0.54, top: 0.2, front: 0.12, fold: 0.44, mottle: 0.1, size: 1.5 }));
  },
});
/** The tail of the helm, over the nape. */
const loftTail = loft('helm', 'y', [[1.4, 0, -1.2, 6, 5, 7.6], [3, 0, -0.9, 5.4, 5, 6.4], [5.4, 0, -0.6, 4.9, 5, 5.5]]);
/** Its jaw, from the hinge: with his beard on it. */
const chin = () => ({
  K: 1.9, box: [-4, 4, -8.4, 0.8, -1.6, 7.4], blend: 0.4, core: FLESH[0],
  shapes: [
    ...both((s) => [path('flesh', [[s * 2.7, 0, 0.2], [s * 2.5, -1.9, 1.4], [0, -3, 3.9]], 0.8, 1.1)]), ell('flesh', [0, -2.7, 3.7], [1.6, 0.9, 1]), path('flesh', [[-1.5, -1.3, 3.5], [0, -1.35, 4.1], [1.5, -1.3, 3.5]], 0.42, 0.42, H),
    path('hair', [[0, -2.7, 4.4], [0, -5, 5], [0.2, -7.8, 4.6]], 1.5, 0.2, H), ...both((s) => [path('hair', [[s * 2.9, 0, 0.8], [s * 2.4, -2.5, 2.4], [s * 0.7, -3.8, 4.2]], 0.6, 0.8, H)]),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'hair' ? (wave(q.x * 1.6 + q.y * 0.2, 1) < 0.14 ? HAIR[4] : toneAt(HAIR, lit(q, 0.1))) : toneAt(FLESH, lit(q, -0.06))),
});

/* ------------------------------------------------------------ arms and legs ------------------------------------------------------------ */

const SLEEVE = loft('mail', 'y', [[-9.4, 0, 0, 2.2, 2.3, 2.3], [-6, 0, 0, 2.7, 2.9, 2.8], [-2.6, 0, 0, 3.1, 3.2, 3.1], [1, 0, 0, 3, 3.1, 3.1], [2.6, 0, 0, 1.8, 2.2, 2.2]]);
/** A raven looks out over each of his shoulders, one each way. */
const arm = (s) => () => ({
  K: 1.55, box: [s > 0 ? -4.4 : -11.4, s > 0 ? 11.4 : 4.4, -10, 6.4, -5.8, 6.2], blend: 0.6, shell: 0.3, core: MAIL[0],
  shapes: [
    SLEEVE,
    ...[0, 1, 2].map((i) => ({ tag: 'lame', hard: true, up: (y) => y + 2.6 + i * 2.2, d: (x, y, z) => max(abs(SLEEVE.d(x, y, z) - 0.9 + i * 0.22 - 0.26 * clamp01((-1 - i * 2.2 - y) / 2)) - 0.46, y + i * 2.2 - 0.6, -2.6 - i * 2.2 - y) })),
    ell('crown', [s * 1.3, 1.9, 0], [4.5, 3.4, 4.6]), ell('head', [s * 4, 1.9, 0.9], [3.1, 2.9, 3.1]),
    path('bill', [[s * 5.6, 2.2, 1.2], [s * 8.6, 1.8, 2], [s * 11, -1, 2.6]], 2, 0.26, H), path('gape', [[s * 5.8, 0, 1.2], [s * 8, -0.8, 1.8]], 1.2, 0.34, H),
    ...[3.6, -1.8].map((z) => ell('ember', [s * 5, 2.9, z], [1, 0.9, 0.7], H)),
    // Hackles, up toward his collar.
    ...[-2.6, 0, 2.6].map((z) => vane('hackle', [s * 2, 3.6, z * 0.8], [s * -3.4, 6 - abs(z) * 0.4, z * 1.5 - 0.6], [0, 0, 1], 1.5, 0.4)),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'lame') return q.shape.up(y) < 0.66 ? silver(q, -0.24) : steel(q, 0.02);
    if (tag === 'crown') return y < -0.6 ? silver(q, -0.2) : steel(q, 0.06);
    if (tag === 'head') return hypot(s * x - 5, y - 2.9) < 1.7 && abs(z - 0.9) > 2 ? QUILL[0] : s * x < 2.2 ? silver(q, -0.2) : toneAt(QUILL, lit(q, 0.14));
    if (tag === 'bill') return abs(y - 1.1 + 0.05 * (s * x - 5.4) ** 2 * 1.1) < 0.24 ? DARK : silver(q, -0.1);
    if (tag === 'gape') return silver(q, -0.24);
    if (tag === 'ember') return SOUL[4];
    if (tag === 'hackle') return vaned(q, 0.1);
    return mail(q);
  },
});
const fore = (s) => () => ({
  K: 1.7, box: [-5.6, 5.6, -10.8, 5.4, -8.6, 4.4], blend: 0.5, core: MAIL[0],
  shapes: [
    loft('mail', 'y', [[-9.2, 0, 0, 1.6, 1.8, 1.7], [-5, 0, 0, 2.4, 2.5, 2.4], [0, 0, 0, 2.3, 2.3, 2.4], [1.6, 0, 0, 1.8, 1.8, 1.9]]),
    loft('plate', 'y', [[-9.4, 0, 0, 2.5, 2.7, 2.6], [-8.4, 0, 0, 2.2, 2.4, 2.3], [-4.6, 0, 0, 2.9, 3, 2.9], [-1.8, 0, 0, 2.9, 3, 2.9]], H), hoop('band', [0, -9.1, 0], 2.5, 0.44, 'y', H), hoop('band', [0, -1.9, 0], 2.9, 0.44, 'y', H),
    // The cop of the elbow, and three feathers off it.
    ell('cop', [0, 0.3, -0.8], [2.8, 2.3, 2.6], H), ...[[1.2, 3.8, -5.4, 1.5], [0.2, 0.8, -7.4, 1.5]].map(([x, y, z, w]) => vane('quill', [s * 1.6, 0.2, -1.6], [s * (x + 1.6), y, z], [0, 1, 0.4], w, 0.34)),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'quill') { const [t, v, , rim] = q.shape.at(x, y, z); return rim < 0.5 || t > 0.9 ? SILVER[2] : steel(q, 0.04); }
    if (tag === 'band') return silver(q, -0.04);
    if (tag === 'cop') return hypot(x, y - 0.3) < 0.7 && z < 0 ? SILVER[4] : steel(q, 0.1);
    // There is a light under it, down the outside of his arm.
    if (tag === 'plate') return s * x > 0 && abs(z) < 0.42 && y < -3.2 && y > -7.8 ? SOUL[3] : s * x > 0 && abs(z) < 0.9 && y < -2.8 && y > -8.2 ? STEEL[0] : steel(q, 0.02);
    return mail(q);
  },
});
const glove = (q) => (q.d > 0 ? 0 : q.tag === 'finger' ? ((q.shape.along ? q.shape.along(q.x, q.y, q.z) * 3.4 : 0) % 1 < 0.2 ? STEEL[0] : steel(q, 0.12)) : q.y > 0.6 ? silver(q, -0.1) : wave(q.y, 1.3) < 0.13 ? STEEL[0] : steel(q, 0.06));
const SIZE = 1.16;
const handR = () => ({ K: FINE, box: [-3.4, 3.4, -3.2, 2.8, -3.4, 3.4], blend: 0.4, core: MAIL[0], shapes: fist(1, SIZE), paint: glove });
const fistL = () => ({ K: FINE, box: [-3.4, 3.4, -3.2, 2.8, -3.4, 3.4], blend: 0.4, core: MAIL[0], shapes: fist(-1, SIZE), paint: glove });
const handL = () => ({ K: FINE, box: [-3.4, 3.4, -5.8, 2.6, -3.4, 3.6], blend: 0.4, core: MAIL[0], shapes: palm(-1, SIZE), paint: glove });

const thigh = (s) => () => ({
  K: 1.5, box: [-4.6, 4.6, -13, 2.8, -4.4, 4.8], blend: 0.7, core: MAIL[0],
  shapes: [...thighOf('mail', s, 1.05), { tag: 'cuisse', hard: true, d: (x, y, z) => max(abs(CUISSE.d(x, y, z) - 0.5) - 0.46, y + 2.6 - s * x * 0.2, -11.4 - y, -z - 1 + 0.1 * s * x) }],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'cuisse' ? (q.y < -10.5 || q.y > -3.6 + s * q.x * 0.2 ? silver(q, -0.1) : abs(q.x) < 0.3 ? STEEL[5] : steel(q)) : mail(q)),
});
const CUISSE = loft('cuisse', 'y', [[-11.8, 0, 0.1, 2.1, 2.3, 2], [-6, 0, 0.1, 2.7, 3, 2.7], [-1, 0, 0, 3.2, 3.4, 3.4]]);
/** A beak for each knee, and a light down the shin. */
const shin = () => () => ({
  K: 1.7, box: [-3.8, 3.8, -11.6, 3.4, -4, 6.6], blend: 0.6, core: MAIL[0],
  shapes: [
    loft('plate', 'y', [[-11, 0, 0, 1.8, 1.9, 2], [-8.4, 0, 0, 1.9, 1.9, 2.2], [-4, 0, -0.1, 2.6, 2.4, 3], [-1, 0, 0, 2.5, 2.5, 2.6], [1.4, 0, 0, 2, 2.2, 2]]),
    { tag: 'keel', hard: true, d: (x, y, z) => max(abs(x) - 0.7, abs(z - 2.6 - 0.04 * y) - 0.7, y + 2, -10.4 - y) }, hoop('band', [0, -10.4, 0], 2, 0.46, 'y', H),
    ell('cop', [0, 0.4, 1.6], [2.7, 2.4, 2], H), path('bill', [[0, 0.8, 3], [0, 0.6, 4.6], [0, -1.2, 6]], 1.25, 0.18, H), ...both((k) => [vane('quill', [k * 1.8, 0.4, 0.8], [k * 3.5, 2.6, -2.4], [0, 1, 0.3], 1.1, 0.34)]),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'keel') return abs(x) < 0.34 && z > 2.6 + 0.04 * y ? SOUL[3] : silver(q, -0.2);
    if (tag === 'band' || tag === 'bill') return silver(q, -0.02);
    if (tag === 'quill') return q.shape.at(x, y, z)[3] < 0.4 ? SILVER[3] : steel(q);
    return tag === 'cop' ? steel(q, 0.1) : steel(q, -0.02);
  },
});
const SOLE = CORVIN_BONES.sole;
/** Steel shoes, made like the feet of a bird. */
const foot = (s) => () => ({
  K, box: [-4, 4, -SOLE, 2.4, -6.4, 8.8], blend: 0.4, core: MAIL[0],
  shapes: [
    path('plate', [[0, 1.4, 0], [0, -0.6, 0]], 1.9, 2), loft('plate', 'z', [[-2.4, 0, -1.2, 1.4, 1.2, 1.5], [-0.4, 0, -0.7, 1.9, 1.6, 2], [2, s * 0.1, -1, 2.1, 1.4, 1.7], [4, s * 0.2, -1.4, 2, 1, 1.3]]),
    ...[[-2, 6.6], [0.1, 8.2], [2.1, 6.8]].map(([x, z]) => path('claw', [[s * 0.2 + x * 0.5, -1.2, 3], [s * 0.2 + x, -1, z - 2.2], [s * 0.2 + x * 1.16, -2.4, z]], 1, 0.28, H)), path('claw', [[0, -1.4, -2], [0, -1.2, -3.8], [0, -2.4, -5.6]], 0.8, 0.24, H),
    { tag: 'sole', hard: true, d: (x, y, z) => max(abs(y + SOLE - 0.35) - 0.36, hypot((x - s * 0.1) / 2, (z - 1) / 3.9) * 2 - 2) }, hoop('band', [0, 1, 0], 2, 0.4, 'y', H),
  ].map((o) => cut(o, (x, y) => -SOLE - y)),
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'claw' ? silver(q, q.y < -1.8 ? 0.1 : -0.16) : q.tag === 'band' ? silver(q, -0.1) : q.tag === 'sole' ? STEEL[0] : wave(q.z, 1.5) < 0.12 ? STEEL[0] : steel(q)),
});

/* ------------------------------------------------------------ Nevermourn ------------------------------------------------------------ */

/** Along it from the middle of his fist: the end of the pommel, where the blade begins, its point; and how far out its edges are. */
export const SWORD = { butt: -10.6, root: 8.4, tip: 48, wide: 2.9 };
export const edgeOf = (y) => (SWORD.wide - 0.9 * clamp01((y - SWORD.root) / 32)) * clamp01((SWORD.tip - y) / 7) ** 0.75;
/** How far up it the fire runs. */
const RUNS = SWORD.tip - 11;
const sword = () => ({
  K: 2.1, box: [-2.2, 2.2, SWORD.butt - 0.6, SWORD.tip + 0.6, -10.6, 10.6], blend: 0.05, core: STEEL[1],
  shapes: [
    { tag: 'blade', hard: true, d: (x, y, z) => { const w = edgeOf(y) - abs(z); return max(abs(x) - 0.16 - 0.62 * clamp01(w / 1.5) + (abs(z) < 0.62 && y < RUNS ? 0.3 : 0), -w, SWORD.root - 1.4 - y); } },
    { tag: 'fire', hard: true, d: (x, y, z) => max(abs(x) - 0.56, abs(z) - 0.5, y - RUNS, SWORD.root - y) },
    { tag: 'grip', hard: true, d: (x, y, z) => max(hypot(x, z * 0.86) - 1.02 - 0.12 * sin(y * 0.8), abs(y + 0.2) - 6.2) }, ...[-6.4, 6].map((y) => hoop('silver', [0, y, 0], 1, 0.46, 'y', H)),
    // Two wings for the guard of it; and a drop of the fire in a claw.
    ell('silver', [0, 7.4, 0], [1.7, 1.7, 1.9], H), ...[-1, 1].flatMap((k) => [[12.6, 6.4, 1.7], [9.4, 8.6, 1.6], [6, 8, 1.4]].map(([y, z, w]) => vane('wing', [0, 7.2, k * 1], [0, y, k * z], [0, 1, k * -0.6], w, 0.5))),
    ell('drop', [0, -8.4, 0], [1.4, 1.8, 1.4], H), ...[0, 1, 2, 3].map((i) => { const a = (i + 0.5) * PI * 0.5; return path('silver', [[sin(a) * 0.9, -6.6, cos(a) * 0.9], [sin(a) * 1.75, -8.4, cos(a) * 1.75], [0, -10.4, 0]], 0.42, 0.3, H); }),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'fire' || (tag === 'blade' && abs(z) < 0.5 && y < RUNS && y > SWORD.root)) return SOUL[y < 18 ? 4 : y < 28 ? 3 : 2];
    if (tag === 'drop') return SOUL[y > -8 ? 4 : 3];
    if (tag === 'silver') return silver(q);
    if (tag === 'grip') return wave(y + atan2(x, z) * 0.2, 1.25) < 0.14 ? SILVER[2] : toneAt(QUILL, lit(q, 0.06));
    if (tag === 'wing') { const [t, v, , rim] = q.shape.at(x, y, z); return rim < 0.45 || t > 0.9 ? SILVER[3] : abs(v) < 0.24 ? QUILL[0] : toneAt(QUILL, lit(q, 0.16)); }
    const w = edgeOf(y) - abs(z);
    return w < 0.55 ? SILVER[4] : w < 0.85 ? STEEL[3] : steel(q, 0.12);
  },
});
/** What runs along it when he has breathed on it: from its root. */
const kindle = () => ({
  K: 1.35, skin: 99, box: [-2.6, 2.6, -1, SWORD.tip - SWORD.root + 6, -7, 7], blend: 0.05, core: SOUL[3],
  shapes: [
    { tag: 'heart', hard: true, d: (x, y, z) => max(abs(x) - 1.1, abs(z) - edgeOf(y + SWORD.root) - 0.5, y - SWORD.tip + SWORD.root - 0.6, -y) },
    ...Array.from({ length: 16 }, (_, i) => { const y = 0.4 + i * 2.3; const k = i % 2 ? 1 : -1; const w = edgeOf(y + SWORD.root); const h = 7 + 4 * vnoise(i * 1.7, 4, 0, 1219); return path('flame', [[0, y, k * w * 0.8], [0.7 * sin(i * 2), y + h * 0.36, k * (w + 1.5)], [0.9 * sin(i * 3), y + h * 0.7, k * (w + 2)], [0, y + h, k * (w + 1.2)]], 1.15, 0.12, H); }),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'heart' ? SOUL[abs(q.z) < 1.2 ? 5 : 4] : burning(clamp01(0.24 + 0.8 * q.shape.along(q.x, q.y, q.z)))),
});

/* ------------------------------------------------------------ his horse ------------------------------------------------------------ */

/** From the saddle: the joints of its neck, its legs (before, behind), and how long the two halves of a leg are. */
export const STEED = { neck: [0, -1.4, 12.6], fore: [4, -7.6, 10.4], hind: [4.2, -5.6, -12.6], upper: 13, lower: 14.6 };
/** It is all of fire: it is only shaded so that it can be seen what it is. */
const soul = (q, more = 0) => SOUL[max(0, min(5, floor(lit(q, more, { base: 0.42, top: 0.32, front: 0.14, fold: 0.5, mottle: 0.2, size: 2 }) * 6)))];
const lick = (pts, r) => path('flame', pts, r, 0.16, H);
const licks = (q, more = 0) => (q.d > 0 ? 0 : q.tag === 'flame' ? burning(clamp01(q.shape.along(q.x, q.y, q.z) * 0.8 + 0.2)) : q.tag === 'tack' ? SOUL[0] : q.tag === 'eye' ? SOUL[5] : soul(q, more));
const barrel = () => ({
  K: 1.15, skin: 99, box: [-9, 9, -15.6, 6, -40, 18], blend: 1.6, core: SOUL[1],
  shapes: [
    loft('horse', 'z', [[-18, 0, -4, 3.4, 3.4, 3.6], [-14, 0, -4.4, 6.2, 5, 6.4], [-9, 0, -5, 6.4, 5, 6.2], [-2, 0, -6.2, 6.2, 5.6, 6.6], [5, 0, -6, 6.8, 6, 7.4], [11, 0, -4.4, 6.2, 6.4, 7.2], [15.6, 0, -2.4, 3.8, 5, 5.6]]),
    pair(ell('horse', [4, -5.8, -12.6], [3.6, 6, 5.2])), pair(ell('horse', [4, -5.6, 10.4], [3.2, 6, 4.4])),
    { tag: 'tack', hard: true, d: (x, y, z) => max(abs(hypot(x / 7, (y + 6) / 6.4) * 6.7 - 6.9) - 0.5, abs(z - 5.6) - 0.8) },
    lick([[0, -2, -17], [0.6, 2.4, -23], [-0.8, -3, -31], [0.8, -7, -39]], 2.6), lick([[-1, -3, -17], [-2.4, 0, -23], [-1.8, -7, -30]], 1.9), lick([[1, -3, -17], [2.6, -2, -23], [3, -10, -30]], 1.9),
  ],
  paint: (q) => licks(q),
});
const crest = () => ({
  K: 1.3, skin: 99, box: [-5, 5, -7, 24, -8, 26], blend: 1.1, core: SOUL[1],
  shapes: [
    path('horse', [[0, -1.6, -1.4], [0, 6, 3.4], [0, 13.6, 7]], 5.6, 3.1, { flat: 0.66 }), path('horse', [[0, 15, 6.6], [0, 13.2, 12.6], [0, 9, 20]], 3.2, 1.9, { flat: 0.74 }), ell('horse', [0, 11.8, 10.4], [2.2, 3.4, 3]), path('horse', [[0, 10.6, 11], [0, 6.4, 18.6]], 1.5, 1),
    pair(path('horse', [[1.5, 17, 5.6], [2, 21.4, 5.4]], 1, 0.16, H)), pair(ell('eye', [2.1, 14.4, 11.6], [0.7, 0.8, 1], H)), pair(ell('eye', [1.4, 9.2, 20.4], [0.5, 0.6, 0.6], H)),
    { tag: 'tack', hard: true, d: (x, y, z) => { const t = (z - 6.6) * 0.86 - (y - 15) * 0.5; return max(hypot(x * 1.3, (z - 6.6) * 0.5 + (y - 15) * 0.86 + 1) - 4, min(abs(t - 11) - 0.45, abs(t - 4) - 0.45)); } },
    // Its mane.
    ...[[1.4, 2.4], [5, 2.9], [8.6, 3.1], [12, 3], [15.4, 2.7]].map(([y, r], i) => lick([[0, y, -2 + y * 0.56], [0.8 * sin(i * 2), y + 3.6, -5.4 + y * 0.5], [1.4 * sin(i * 3 + 1), y + 3.4, -8 + y * 0.42]], r * 0.62)),
  ],
  paint: (q) => licks(q, 0.04),
});
const legUp = () => ({ K: 1.2, skin: 99, box: [-3.6, 3.6, -14.2, 4, -4, 4], blend: 0.8, core: SOUL[1], shapes: [loft('horse', 'y', [[-13.4, 0, 0, 1.5, 1.7, 1.7], [-7, 0, 0, 2, 2.4, 2.2], [-1, 0, 0, 2.8, 3.4, 3.2], [3, 0, 0, 1.8, 2.4, 2.4]])], paint: (q) => licks(q) });
const legLow = () => ({
  K: 1.35, skin: 99, box: [-3, 3, -STEED.lower, 1.8, -7, 3.4], blend: 0.6, core: SOUL[1],
  shapes: [loft('horse', 'y', [[-11.6, 0, 0.4, 1.4, 1.5, 1.5], [-9, 0, 0, 1.1, 1.2, 1.2], [-3, 0, 0, 1.2, 1.3, 1.3], [0.6, 0, 0, 1.6, 1.8, 1.8]]), loft('hoof', 'y', [[-14.6, 0, 1, 2, 2.4, 1.9], [-11.6, 0, 0.6, 1.5, 1.7, 1.5]], H), lick([[0, -11.4, -1], [0.8, -10.4, -4], [0, -8, -6.6]], 1.2), lick([[0.6, -11, 0], [2, -8.8, -2], [2, -6, -3.6]], 0.9), lick([[-0.6, -11, 0], [-2, -8.8, -2], [-2, -6, -3.6]], 0.9)],
  paint: (q) => (q.tag === 'hoof' && q.d <= 0 ? SOUL[4] : licks(q)),
});

/* ------------------------------------------------------------ what goes up out of him ------------------------------------------------------------ */

/** A raven, of the same fire; and one of its wings, from the shoulder of it. */
const raven = () => ({
  K: 2, skin: 99, box: [-2.6, 2.6, -2.6, 4, -8, 7], blend: 0.5, core: SOUL[2],
  shapes: [loft('horse', 'z', [[-4, 0, 0, 1, 0.8, 0.8], [-1, 0, 0, 1.9, 1.6, 1.7], [1.6, 0, 0.4, 1.6, 1.5, 1.5]]), ell('horse', [0, 1.4, 3], [1.4, 1.4, 1.6]), path('eye', [[0, 1.3, 4], [0, 0.8, 6.4]], 0.7, 0.14, H), { tag: 'horse', hard: true, d: (x, y, z) => max(abs(y - 0.1) - 0.4, abs(x) - 0.7 - 0.36 * (-z - 3.4), z + 3.4, -7.4 - z + 0.4 * abs(x)) }],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'eye' ? SOUL[5] : soul(q, 0.1)),
});
const wingOf = (s) => () => ({
  K: 1.8, skin: 99, box: [s > 0 ? -0.6 : -11, s > 0 ? 11 : 0.6, -0.9, 0.9, -7.4, 2.6], blend: 0.05, core: SOUL[2],
  shapes: [{ tag: 'horse', hard: true, d: (x, y, z) => { const u = s * x; const back = u < 5 ? -4.4 - 0.3 * u : -5.9 + (u - 5) * 0.86; return max(abs(y) - 0.42, -u, u - 10.4, z - 1.6 + 0.16 * max(0, u - 4) ** 1.2, back + 1.2 * wave(u, 1.7) - z); } }],
  paint: (q) => (q.d > 0 ? 0 : wave(s * q.x, 1.7) > 0.42 && q.z < -1 ? SOUL[1] : SOUL[q.z > 0.4 ? 4 : q.z > -2.4 ? 3 : 2]),
});

/* ------------------------------------------------------------ all of him ------------------------------------------------------------ */

const ONCE = { chest, hips, skirts, cape, head, blazeA, blazeB, face, chin, handR, handL, fistL, sword, kindle, barrel, crest, legUp, legLow, raven };
const SIDES = { arm, fore, thigh, shin, foot, plumes, wing: wingOf };
let form = null;
export function serCorvinForm() {
  return (form ||= joinForms([], CORVIN_U, [
    ...Object.entries(ONCE).map(([k, make]) => [k, () => carveForm(make())]),
    ...Object.entries(SIDES).flatMap(([k, make]) => [1, -1].map((s) => [`${k}${s > 0 ? 'R' : 'L'}`, () => carveForm(make(s)())])),
  ]));
}
