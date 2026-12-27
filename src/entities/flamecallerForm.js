import { CIN_U, DEEP, FIRE, GLASS, HOT, RED, WHITE, flame, flameC, glassC, joinCinder, molten } from './cinderForm.js';
import { clamp01, ell, hoop, loft, path, plates, ramp01, slab, toneAt, vnoise } from './giantForm.js';
import { cut, fist, lit } from './manForm.js';

/**
 * Ashara, the Flamecaller, carved in pieces of the stuff of src/entities/cinderForm.js: a tall queen of black glass with fire where
 * the blood should be. Seven blades of it for a crown with a flame on each, hair that is fire, a collar of long splinters standing
 * up behind her; a gown and two wings of hanging ash that have never stopped burning at the hem. She carries a brand, two rods of
 * glass twisted round a fire, and over her other hand a small white sun turns in its ring.
 */
const { abs, atan2, cos, floor, hypot, max, min, sin, PI } = Math;

/** Each joint from the one it hangs on. */
export const CALLER_BONES = {
  hip: 25, waist: 1.4, neck: [0, 15.4, 0.9], shoulder: [6.1, 12.2, -0.3], arm: 10, grip: 10.2, wrist: 10.2, leg: [2.4, 0, 0], thigh: 11.4, shin: 10.8, sole: 2.8,
};

const ASH = [0x18110f, 0x33261f, 0x574439, 0x7e6757, 0xa68d79, 0xcfb7a3];
const SHELLS = plates(3.7, 611, 1.15);
const CRACKS = plates(6.2, 612, 1.4);

const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a) => { const l = hypot(...a) || 1; return a.map((v) => v / l); };
/** The place of a point in a thing that runs from `a` along `dir` with its face toward `out`: along it, across it, off its face. */
function lies(a, dir, out) {
  const w = unit(dir);
  const k = out[0] * w[0] + out[1] * w[1] + out[2] * w[2];
  const n = unit(out.map((v, i) => v - k * w[i]));
  const v = cross(w, n);
  return (x, y, z) => { const p = [x - a[0], y - a[1], z - a[2]]; return [w, v, n].map((o) => p[0] * o[0] + p[1] * o[1] + p[2] * o[2]); };
}
/** A splinter of glass: `L` long, `W` to either side at its widest and `T` thick down the middle, ground away to both edges. */
function splinter(tag, a, dir, out, L, W, T = 0.9) {
  const at = lies(a, dir, out);
  const wide = (t) => W * min(1, 0.5 + t * 1.6, (1.02 - t) * 1.7);
  return {
    tag, hard: true, L,
    d(x, y, z) { const [u, c, h] = at(x, y, z); const w = max(0.02, wide(clamp01(u / L))); return max(-u, u - L, (abs(c) / w + abs(h) / T - 1) * min(w, T) * 0.7); },
    along: (x, y, z) => clamp01(at(x, y, z)[0] / L), across: (x, y, z) => at(x, y, z)[1] / W,
  };
}
/** A strip of burnt cloth, longer than it is wide, bent back by `curl` at the end of it; it burns along its edge, and more the further down. */
function strip(a, dir, out, L, W, curl = 0, s = 0) {
  const at = lies(a, dir, out);
  const wide = (t) => W * min(1, 0.6 + t * 1.1, 0.3 + (1.02 - t) * 3) - 0.6 * vnoise(t * L * 0.5, s * 7, 1, 613);
  const side = (x, y, z) => { const [u, c] = at(x, y, z); return wide(clamp01(u / L)) - abs(c); };
  const end = (x, y, z) => { const [u, c] = at(x, y, z); return L - u - 2 * vnoise(c * 0.7, s * 5, 2, 614); };
  const rim = (x, y, z) => min(side(x, y, z), end(x, y, z));
  /** How far in from where it burns: the side of it only smoulders, but for the last of it. */
  const burnt = (x, y, z) => { const t = clamp01(at(x, y, z)[0] / L); return min(end(x, y, z) / 1.5, side(x, y, z) / (0.1 + 0.62 * ramp01(0.45, 0.95, t)) + (t < 0.5 ? 1.5 : 0)); };
  return {
    tag: 'ash', hard: true, rim, burnt, s,
    d(x, y, z) { const [u, c, h] = at(x, y, z); const t = clamp01(u / L); return max(-rim(x, y, z), -u, abs(h - curl * t * t + 0.12 * c * c / W) - 0.5); },
    along: (x, y, z) => clamp01(at(x, y, z)[0] / L), across: (x, y, z) => at(x, y, z)[1] / W,
  };
}
/** Her own skin: glass, and fire in the few cracks there are; `hot`: how hot it is under there. */
function skin(q, hot = 0.4, more = 0) {
  if (q.d > 0) return 0;
  const { edge, id } = CRACKS(q.x, q.y, q.z);
  if (edge < 0.2 && id > 0.28) return molten(hot + (vnoise(q.x * 0.4, q.y * 0.4, q.z * 0.4, 615) - 0.5) * 0.5);
  return glassC(q, SHELLS, more + 0.05 + q.nz * 0.05);
}
/** Ash that burns `rim` units in from its edge: white at the hem, going out upward. `fold` -1 to 1: in it or on it. */
function ashC(q, rim, { fold = 0, burn = 1, more = 0 } = {}) {
  const h = rim / burn + 0.5 * fold;
  if (h < 0.55) return burn > 1.2 ? WHITE : HOT;
  if (h < 1.15) return burn > 1.2 ? HOT : FIRE;
  if (h < 1.8) return FIRE;
  if (h < 2.6) return RED;
  if (h < 3.2) return DEEP;
  return toneAt(ASH, lit(q, more + 0.16 * fold - max(0, 5 - h) * 0.08, { base: 0.52, top: 0.24, front: 0.08, mottle: 0.2, size: 2.6 }));
}

/* ------------------------------------------------------------ the body ------------------------------------------------------------ */

const TRUNK = loft('skin', 'y', [[-2.4, 0, 0, 3.4, 2.6, 2.6], [1, 0, 0, 2.6, 2.1, 2.1], [4.4, 0, 0.1, 3.3, 2.7, 2.6], [8.4, 0, 0.3, 4.4, 3.4, 3], [11.4, 0, 0, 4.8, 2.9, 2.8], [13.2, 0, -0.2, 3.5, 2, 2.2], [14.4, 0, 0.1, 1.7, 1.5, 1.6], [18.4, 0, 0.8, 1.25, 1.25, 1.25]]);
/** How far (x, y, z) is from it, in the space of her chest: what an arm must stay out of. */
export const girth = (x, y, z) => TRUNK.d(x, y, z) - 1;
/** The upper edge of what she is laced into. */
const neckline = (x) => 9.9 + 0.055 * x * x - 1.5 * max(0, 1 - abs(x) / 1.6);
const BODICE = { tag: 'scale', hard: true, d: (x, y, z) => max(abs(TRUNK.d(x, y, z) - 0.5) - 0.5, y - neckline(x), -2.4 - y) };
/** The splinters of her collar stand round behind her head like rays, with room between them for her hair. */
const RAYS = [-1.5, -1.16, -0.82, -0.5, 0.5, 0.82, 1.16, 1.5].map((a, i) => splinter('ray', [sin(a) * 3.4, 11.6 + 0.6 * cos(a), -2.6 - 0.4 * cos(a)], [sin(a), cos(a) * 1.02 + 0.06, -0.34], [0, 0.3, 1], [11.4, 14.6, 13.6, 17, 17, 13.6, 14.6, 11.4][i], 2.1, 0.9));
const HEART = [0, 8.1];
const chest = () => ({
  K: 1.95, box: [-18, 18, -2.6, 30, -10, 6.4], blend: 0.8, core: GLASS[0],
  shapes: [
    TRUNK, BODICE, ...RAYS, ...[0, 1, 2].map((i) => hoop('ring', [0, 14.4 + i * 1.15, 0.1 + i * 0.22], 1.9 - i * 0.12, 0.42)),
    path('roll', [[-6.6, 12.6, -0.6], [-4, 13.4, -2], [0, 13, -3], [4, 13.4, -2], [6.6, 12.6, -0.6]], 1.15, 1.15),
    slab('clasp', [HEART[0], HEART[1], 3.9], [1.7, 1.7, 0.6], 0.3, { rot: [0, 0, PI / 4], hard: true }),
  ],
  paint(q) {
    const { x, y, z, d, tag } = q;
    if (d > 0) return 0;
    if (tag === 'ray') { const t = q.shape.along(x, y, z); return abs(q.shape.across(x, y, z)) < 0.12 && t < 0.62 ? molten(0.86 - t * 1.2) : glassC(q, SHELLS, 0.08 + 0.2 * t + (abs(q.shape.across(x, y, z)) > 0.55 ? 0.14 : 0)); }
    if (tag === 'ring') return abs(q.ny) < 0.36 ? HOT : glassC(q, SHELLS, 0.2);
    if (tag === 'clasp') { const r = max(abs(x) + abs(y - HEART[1]) * 0.98) ; return r < 1.3 ? WHITE : glassC(q, SHELLS, 0.24); }
    if (tag === 'roll') return toneAt(ASH, lit(q, 0.06, { mottle: 0.24, size: 1.8 }));
    if (tag === 'scale') {
      if (y > neckline(x) - 0.7) return HOT;
      // Scales of it, laid like a fish's, each hot along its lower edge.
      const row = floor(y / 1.8);
      const u = (((atan2(x, z) * 5.6 + (row % 2) * 0.5) % 1) + 1) % 1;
      const v = y / 1.8 - row;
      if (v < 0.4 - abs(u - 0.5) * 0.5) return v < 0.16 - abs(u - 0.5) * 0.3 ? (y > 3 ? RED : DEEP) : GLASS[0];
      return toneAt(GLASS, 0.24 + v * 0.36 + q.ny * 0.2 + q.nz * 0.1 + (vnoise(row, floor(atan2(x, z) * 5.6 + (row % 2) * 0.5), 1, 616) - 0.5) * 0.3);
    }
    return skin(q, 0.66 - abs(y - 9) * 0.03, 0.04);
  },
});

/* ------------------------------------------------------------ the head ------------------------------------------------------------ */

export const JAW = [0, 3.3, 0.3];
const LIPS = 0x4a1420;
const FACE = [ell('skin', [0, 7.7, -0.3], [4.2, 5.4, 4.7]), ell('skin', [0, 4.6, 1.5], [3.1, 3, 3.1])];
/** The blades of the crown, from the middle out: where each stands, and where its flame does. */
const CROWN = Array.from({ length: 7 }, (_, i) => { const a = (i - 3) * 0.46; const L = 9.6 - abs(i - 3) * 1.25; return { a, L, from: [sin(a) * 4.3, 10.4, cos(a) * 4.5 - 0.5], dir: unit([sin(a) * 0.36, 1, cos(a) * 0.2 - 0.02]) }; });
export const WICKS = CROWN.map(({ L, from, dir }) => from.map((v, k) => v + dir[k] * (L - 0.5)));
/** Her eyes, seen from the front: long, and a little up at the outer end. */
const eye = (x, y) => { const u = abs(x) - 2.05; const v = y - 6.9 - u * 0.28; return abs(v) / 0.72 + (u / 1.5) ** 2 - 1; };
const head = () => ({
  K: 2.3, box: [-6.6, 6.6, -1.6, 21.4, -6.4, 6.4], blend: 0.7, core: GLASS[0],
  shapes: [
    ...FACE.map((s) => cut(s, (x, y, z) => (z > 0.2 ? 3.3 - y : -9))),
    path('nose', [[0, 7.6, 4.2], [0, 6, 4.75], [0, 5.1, 5]], 0.5, 0.62), ell('nose', [0, 4.8, 4.5], [0.85, 0.5, 0.7]),
    ...[-1, 1].flatMap((k) => [ell('cheek', [k * 2.5, 5, 2.7], [1.3, 1, 1.4]), path('brow', [[k * 0.7, 7.9, 4.4], [k * 2.2, 8.5, 4.1], [k * 3.7, 8.8, 2.7]], 0.5, 0.3)]),
    path('lip', [[-1.35, 3.55, 3.9], [-0.45, 3.85, 4.4], [0, 3.7, 4.45], [0.45, 3.85, 4.4], [1.35, 3.55, 3.9]], 0.34, 0.34),
    // What there is behind her teeth.
    ell('fire', [0, 3, 1], [2, 1.2, 2.3], { hard: true }),
    hoop('band', [0, 10.7, -0.4], 4.55, 0.55, 'y', { h: 1.5 }),
    ...CROWN.map(({ L, from, dir }) => splinter('blade', from.map((v, k) => v - dir[k]), dir, [from[0], 0, from[2] + 0.5], L + 1, 1.25, 0.8)),
  ],
  paint(q) {
    const { x, y, z, d, tag } = q;
    if (d > 0) return 0;
    if (tag === 'fire') return y > 3.4 && z > 2 ? HOT : WHITE;
    if (tag === 'blade') { const t = q.shape.along(x, y, z); return t > 0.93 ? HOT : abs(q.shape.across(x, y, z)) < 0.16 && t < 0.84 && t > 0.14 ? molten(0.2 + t * 0.6) : glassC(q, SHELLS, 0.08 + t * 0.2); }
    if (tag === 'band') return abs(y - 10.7) < 0.42 && floor((atan2(x, z + 0.4) + 9) * 5) % 2 ? HOT : glassC(q, SHELLS, 0.24);
    if (tag === 'lip') return LIPS;
    if (z > 1.4 && y > 5 && y < 9) {
      const e = eye(x, y);
      if (e < 0.02) return abs(abs(x) - 2) < 0.55 ? WHITE : HOT;
      if (e < 0.75) return GLASS[0];
    }
    // From each eye a line of fire has run down.
    const run = abs(abs(x) - 2.35 - (6 - y) * 0.06);
    if (z > 1 && y < 6.2 && y > 3.3 && run < 0.3) return y > 4.9 ? HOT : FIRE;
    // Under her hair it is all fire.
    if (z < -0.6 && y > 2.6 && y < 10) return molten(0.5 + (-z) * 0.06 + (vnoise(x * 0.7, y * 0.3, z * 0.7, 617) - 0.5) * 0.6);
    // Her face is polished: paler than anything else of her, and all of a piece.
    return toneAt(GLASS, 0.56 + q.ny * 0.22 + q.nz * 0.12 - q.crease * 0.34 + (tag === 'cheek' || tag === 'nose' ? 0.1 : tag === 'brow' ? 0.02 : 0));
  },
});
const jaw = () => ({
  K: 2.3, box: [-3.4, 3.4, -3.8, 0.6, -2.4, 5.2], blend: 0.6, core: GLASS[0],
  shapes: [
    { ...ell('skin', [0, 1, 0.9], [2.95, 3.4, 3]), d: (x, y, z) => max(ell('skin', [0, 0.9, 1], [2.9, 3.3, 3.1]).d(x, y, z), y + 0.1, -1.6 - z, 1 - hypot(x / 2.1, (y - 0.5) / 1.4, (z - 0.8) / 2.3) > 0 ? 0.6 : -9) },
    ell('skin', [0, -2, 2.9], [1.1, 0.9, 1]), path('lip', [[-1.2, -0.12, 3.4], [0, -0.34, 4], [1.2, -0.12, 3.4]], 0.36, 0.36),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'lip' ? LIPS : q.ny > 0.6 && q.z > -1 && q.y > -1.4 ? FIRE : toneAt(GLASS, 0.52 + q.ny * 0.22 + q.nz * 0.12 - q.crease * 0.3)),
});

/** One flame of the seven. */
const wick = () => ({ K: 2, box: [-2.2, 2.2, -1.4, 7, -2.2, 2.2], blend: 1, core: WHITE & 0xffffff, shapes: [flame(0, -0.6, 0, 6.2, 1.25, 0.3, -0.3, 3)], paint: (q) => flameC(q, 0.02) });
const fires = (K, box, shapes, shift = 0) => () => ({ K, box, blend: 1, core: WHITE & 0xffffff, shapes, paint: (q) => flameC(q, shift) });
/** Her hair: what stands up from it behind the crown, and what comes down her back, a length hung from a length; and a lock before each shoulder. */
export const HAIR_AT = { mane: [0, 9.6, -3.2], tress: [0, 7, -4.2], fall: [0, -10.4, -1.6], locks: [0, 6.4, -1.6] };
const mane = fires(1.9, [-6, 6, -3, 13, -6, 4], [flame(0, -1.6, 0, 12.4, 2.9, 0.4, -2.6, 1), flame(-2.6, -1.4, 0.6, 8.6, 2, -1.8, -1.6, 2), flame(2.6, -1.4, 0.6, 9.4, 2, 1.8, -1.8, 4)], -0.02);
const hangs = (pts, r, r1) => path('flame', pts, r, r1, { hard: true, pow: 1.1 });
const tress = fires(1.8, [-5.6, 5.6, -13, 2.6, -5, 3.4], [
  hangs([[0, 1.4, 0], [0, -3, -1.3], [0.3, -8, -1.5], [0, -12.4, -1.8]], 3.2, 0.72), hangs([[-2.2, 1, 0.6], [-3.1, -3, 0], [-3.2, -7, -0.8], [-4, -10.6, -1.4]], 1.7, 0.3), hangs([[2.2, 1, 0.6], [3.2, -3.4, 0], [3.1, -7.6, -0.6], [4, -11.6, -1.2]], 1.7, 0.3),
], -0.1);
const fall = fires(1.8, [-4.6, 4.6, -15, 2, -4, 3], [hangs([[0, 1, 0.2], [-0.5, -4, -0.6], [0.5, -9, -0.9], [-0.4, -14.4, -2]], 2.5, 0.2), hangs([[1, 0, 0], [2, -4, -0.8], [2.2, -8, -1], [3.4, -11, -1.6]], 1.4, 0.2)], 0.14);
const locks = fires(1.9, [-7.4, 7.4, -12.4, 1.6, -3, 3.4], [-1, 1].map((s) => hangs([[s * 3.6, 1, 0], [s * 4.5, -3, 0.7], [s * 4.2, -7.4, 1.6], [s * 4.8, -11.8, 1.6]], 1.3, 0.2)), -0.04);

/* ------------------------------------------------------------ below ------------------------------------------------------------ */

const hips = () => ({
  K: 1.7, box: [-6.2, 6.2, -4.6, 2.6, -5.6, 5.6], blend: 1, core: GLASS[0],
  shapes: [loft('skin', 'y', [[-4.2, 0, 0, 3.7, 2.8, 2.8], [-1, 0, 0, 3.9, 3, 3], [2.4, 0, 0, 3, 2.3, 2.3]]), hoop('belt', [0, 0.3, 0], 4.25, 0.62, 'y', { h: 1.3 }), slab('clasp', [0, 0, 4], [1.6, 1.6, 0.7], 0.3, { rot: [0, 0, PI / 4], hard: true })],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'skin' ? glassC(q, SHELLS, 0.06) : glassC(q, SHELLS, 0.24)),
});

/** What hangs before it: plates of glass one below another, with a letter of fire in each. */
const LETTERS = ['0010001010100010101000100', '0111010001111111000101110', '1000101010001000101010001', '0010011111001000111000100', '1101100100011100010011011', '0111000100101010111000100'];
const PLATE = 3.25;
const APRON = PLATE * LETTERS.length;
const half = (y) => 2.5 - (y / APRON) * 0.7;
/** How far before her middle the gown is there. */
const before = (y) => { const l = [5.1, 6.3, 8.1, 9.9, 11.3]; const [i, k] = [min(3, floor(-y / 5.4)), -y / 5.4]; return y > 0 ? l[0] : l[i] + (l[i + 1] - l[i]) * (k - i); };
const APRONS = {
  tag: 'plate', hard: true,
  d(x, y, z) { const v = ((-y % PLATE) + PLATE) % PLATE; return max(abs(x) - half(y), abs(z - before(y) + 0.1 * x * x - 0.5 * (v / PLATE)) - 0.5, y - 0.2, -y - APRON + max(0, abs(x) - 0.3) * 0.9 - 1.6, 0.16 - v); },
};
function apronC(q) {
  const { x, y } = q;
  const n = floor(-y / PLATE);
  const v = -y - n * PLATE;
  if (q.nz > 0.4 && LETTERS[n]) { const [c, r] = [floor((x + 1.4) / 0.56), floor((v - 0.32) / 0.56)]; if (c >= 0 && c < 5 && r >= 0 && r < 5 && LETTERS[n][r * 5 + c] === '1') return n > 3 ? HOT : FIRE; }
  return half(y) - abs(x) < 0.5 || v > PLATE - 0.42 ? toneAt(GLASS, 0.7) : glassC(q, SHELLS, 0.04);
}
/** The gown: close over the hips, then wide, in deep folds with the fire showing down in them; and the hem of it. */
const HEM = -22.8;
const FOLDS = 13;
const hem = (x, z) => {
  const a = atan2(x, z) / (2 * PI) + 0.5;
  return HEM + 1.4 - 1.4 * clamp01(-z / 9) + 3.4 * vnoise(a * 17, 3, 0, 619) ** 1.5 + 1.1 * cos(atan2(x, z) * FOLDS);
};
const BELL = loft('ash', 'y', [[HEM - 1, 0, -2.2, 11.6, 9.4, 12.4], [-17, 0, -1.2, 9, 7.8, 9.2], [-11, 0, -0.3, 6.6, 5.9, 6.3], [-5, 0, 0, 5.3, 4.5, 4.5], [-1, 0, 0, 4.9, 4, 4], [1.2, 0, 0, 4, 3.2, 3.2]]);
const pleat = (x, y, z) => cos(atan2(x, z) * FOLDS + 0.5 * sin(y * 0.3));
const skirts = () => ({
  K: 1.8, box: [-14, 14, HEM - 0.4, 1.6, -16, 12], blend: 0.2, core: ASH[0],
  shapes: [APRONS, { tag: 'ash', hard: true, d: (x, y, z) => max(abs(BELL.d(x, y, z) - (0.1 + clamp01((-y - 3) / 16) * 0.95) * pleat(x, y, z)) - 0.58, y - 1.2, hem(x, z) - y) }],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'plate') return apronC(q);
    const { x, y, z } = q;
    const [up, f] = [y - hem(x, z), pleat(x, y, z)];
    const down = clamp01((-y - 5) / 16);
    // Down in the folds it is alight a long way up.
    if (f < -0.88 && down > 0.42) return molten(down * 0.86 - 0.16 + (vnoise(x * 0.3, y * 0.24, z * 0.3, 620) - 0.5) * 0.5);
    return ashC(q, up, { fold: f, burn: 1.5, more: -0.12 - down * 0.02 + (vnoise(x * 0.22, y * 0.1, z * 0.22, 621) - 0.5) * 0.24 });
  },
});
/** Two wings of ash from her shoulders to the floor. */
export const WING_AT = [4.6, 12.6, -2.2];
const wing = (s) => {
  const strips = [0, 1, 2, 3, 4].map((i) => strip([s * (i * 0.8 - 1.8), 0.4 - i * 0.12, -0.3 - (i % 2) * 0.7], [s * (-0.03 + i * 0.075), -1, -0.1 - 0.02 * (4 - i)], [s * 0.1, 0, -1], [35.4, 34, 31.6, 28.4, 24.6][i], 2.35, 2.4, i + 3 + s * 9));
  return {
    K: 1.5, box: [s > 0 ? -5.6 : -14, s > 0 ? 14 : 5.6, -37, 1.4, -8.6, 2.6], blend: 0.1, core: ASH[0], shapes: strips,
    paint(q) {
      if (q.d > 0) return 0;
      const t = q.shape.along(q.x, q.y, q.z);
      // The quill of it.
      if (abs(q.shape.across(q.x, q.y, q.z)) < 0.14 && t > 0.05 && t < 0.9) return t > 0.7 ? RED : t > 0.56 ? DEEP : ASH[1];
      return ashC(q, q.shape.burnt(q.x, q.y, q.z), { more: 0.02 - 0.2 * t + (vnoise(q.shape.s, 1, 1, 622) - 0.5) * 0.3 });
    },
  };
};

const thigh = (s) => ({ K: 1.4, box: [-3.4, 3.4, -12.6, 2.8, -3.6, 3.6], blend: 1, core: GLASS[0], shapes: [loft('skin', 'y', [[-12, 0, 0.1, 1.7, 1.8, 1.7], [-6, s * 0.1, 0, 2, 2.1, 2], [1.8, s * -0.3, 0, 2.2, 2.3, 2.3]])], paint: (q) => (q.d > 0 ? 0 : glassC(q, SHELLS, 0.06)) });
const shin = () => ({ K: 1.5, box: [-3, 3, -11.4, 2.4, -3.2, 3.2], blend: 0.8, core: GLASS[0], shapes: [loft('skin', 'y', [[-10.8, 0, 0, 1.2, 1.3, 1.3], [-6.4, 0, -0.1, 1.5, 1.5, 1.9], [-2, 0, 0, 1.7, 1.7, 2], [0.8, 0, 0.1, 1.8, 1.9, 1.7]])], paint: (q) => (q.d > 0 ? 0 : glassC(q, SHELLS, 0.06)) });
/** Shod in glass, to a point. */
const foot = () => ({
  K: 1.8, box: [-2.4, 2.4, -3, 1.6, -3, 7.4], blend: 0.7, core: GLASS[0],
  shapes: [ell('skin', [0, -0.8, -0.6], [1.6, 1.9, 1.9]), path('skin', [[0, -1.3, 0.6], [0, -1.7, 3.4], [0, -2.2, 6.6]], 1.4, 0.4), slab('heel', [0, -2.1, -1.4], [0.8, 0.8, 0.8], 0.2)].map((o) => cut(o, (x, y) => -2.8 - y)),
  paint: (q) => (q.d > 0 ? 0 : glassC(q, SHELLS, 0.1)),
});

/* ------------------------------------------------------------ arms ------------------------------------------------------------ */

const arm = (s) => ({
  K: 1.8, box: [-5.6, 5.6, -11, 3.8, -4.4, 4.4], blend: 0.9, core: GLASS[0],
  shapes: [
    loft('skin', 'y', [[-10.4, 0, 0, 1.4, 1.5, 1.5], [-5, 0, 0, 1.65, 1.75, 1.75], [0, 0, 0, 1.9, 2, 2], [2, -s * 0.4, 0, 1.5, 1.6, 1.6]]), hoop('ring', [0, -7.2, 0], 1.75, 0.42),
    ...[-0.8, 0, 0.8].map((k, i) => splinter('ray', [s * 0.1, 1.9, sin(k) * 1.1], [s * cos(k), 0.34 - i * 0.05, sin(k) * 0.9], [-s * 0.2, 1, 0], [5.2, 6.4, 5][i], 1.35, 0.7)),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'ray' ? (abs(q.shape.across(q.x, q.y, q.z)) < 0.17 ? molten(0.7 - q.shape.along(q.x, q.y, q.z) * 0.6) : glassC(q, SHELLS, 0.14)) : q.tag === 'ring' ? HOT : skin(q, 0.44)),
});
/** Gloved to the elbow in the same black glass, and three rings on it. */
const fore = () => ({
  K: 2, box: [-2.8, 2.8, -10.8, 2, -2.8, 2.8], blend: 0.7, core: GLASS[0],
  shapes: [loft('skin', 'y', [[-10.4, 0, 0, 0.95, 1.1, 1.1], [-7, 0, 0, 1.1, 1.25, 1.25], [-2.6, 0, 0, 1.5, 1.6, 1.6], [1.2, 0, 0, 1.45, 1.5, 1.5]]), ...[-9.2, -8, -6.8].map((y) => hoop('ring', [0, y, 0], 1.3 + (y + 9.2) * 0.05, 0.4)), splinter('ray', [0, -3.4, -0.9], [0, 1, -0.42], [0, 0.4, 1], 5.6, 1, 0.6)],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'ring' ? (abs(q.ny) < 0.3 ? HOT : toneAt(GLASS, 0.6)) : q.tag === 'ray' ? glassC(q, SHELLS, 0.2) : skin(q, 0.5 - q.y * 0.03)),
});
/** From each elbow two long strips trail. */
const sleeve = (s) => ({
  K: 1.6, box: [-4, 4, -18, 1.4, -5.6, 3], blend: 0.1, core: ASH[0],
  shapes: [strip([0, 0.4, -1.5], [s * 0.05, -1, -0.12], [0, 0, -1], 16.4, 1.7, 1, 31 + s), strip([s * 1.2, 0.2, -0.8], [s * 0.12, -1, 0.02], [s, 0, -0.4], 12.6, 1.5, 0.8, 34 + s), hoop('roll', [0, 0.2, 0], 1.8, 0.7)],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'roll' ? toneAt(ASH, lit(q, 0.1)) : ashC(q, q.shape.burnt(q.x, q.y, q.z), { more: 0 })),
});
/** Her left hand is long and open; her right is shut on the brand. They are hot at the ends. */
const hand = (s) => {
  const nails = (q) => { const t = q.shape.along(q.x, q.y, q.z); return t > 0.66 ? molten(0.24 + (t - 0.66) * 2) : null; };
  const paint = (q) => (q.d > 0 ? 0 : (q.tag === 'finger' && s < 0 && nails(q)) || toneAt(GLASS, 0.44 + q.ny * 0.2 + q.nz * 0.12 - q.crease * 0.24));
  if (s > 0) return { K: 2.2, box: [-3, 3, -2.8, 2.4, -3, 3], blend: 0.6, core: GLASS[0], shapes: fist(1, 1), paint };
  const fingers = [-1.35, -0.45, 0.45, 1.35].map((i) => path('finger', [[0, -2.4, i * 0.9], [0.1, -4.2, i * 1.15], [0.7, -6 + abs(i) * 0.25, i * 1.4], [1.8, -7.4 + abs(i) * 0.5, i * 1.5]], 0.6, 0.34, { hard: true }));
  return { K: 2.2, box: [-3.2, 3.4, -8.4, 1.4, -3, 4.2], blend: 0.8, core: GLASS[0], shapes: [ell('palm', [0, -1.4, 0], [0.85, 2, 1.65]), path('finger', [[0.2, -0.8, 1.3], [0.8, -2.1, 2.7], [1.8, -3.5, 3.1]], 0.66, 0.4, { hard: true }), ...fingers], paint };
};

/* ------------------------------------------------------------ what she carries ------------------------------------------------------------ */

/** The brand, from her fist: how far down the foot of it is, and where its claws begin; the sun fits between them. */
export const BUTT = 27;
export const CLAWS = 26;
export const CRADLE = CLAWS + 5.4;
const strand = (k) => path('glass', Array.from({ length: 27 }, (_, i) => { const y = -BUTT + 3 + (i / 26) * (BUTT + CLAWS - 3); const a = y * 0.42 + k * PI; return [sin(a) * 0.72, y, cos(a) * 0.72]; }), 0.66, 0.66, { hard: true });
const brand = () => ({
  K: 1.95, box: [-6, 6, -BUTT - 0.6, CLAWS + 13, -6, 6], blend: 0.4, core: GLASS[0],
  shapes: [
    { ...path('fire', [[0, -BUTT + 3, 0], [0, CLAWS, 0]], 0.62, 0.62, { hard: true }) }, strand(0), strand(1),
    path('glass', [[0, -BUTT + 4, 0], [0, -BUTT, 0]], 1.35, 0.36, { hard: true }), hoop('ring', [0, 2.6, 0], 1.25, 0.46), hoop('ring', [0, -2.6, 0], 1.25, 0.46), ell('knob', [0, CLAWS - 0.4, 0], [1.9, 1.5, 1.9], { hard: true }),
    ...[0, 1, 2, 3].map((i) => { const a = (i / 4) * 2 * PI + 0.4; const p = (o, y) => [sin(a) * o, y, cos(a) * o]; return path('claw', [p(1, CLAWS - 0.6), p(4.3, CLAWS + 2.2), p(5, CLAWS + 6), p(3.7, CLAWS + 10), p(3.1, CLAWS + 11.8)], 0.95, 0.26, { hard: true }); }),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'fire') return q.y > CLAWS - 8 ? WHITE : q.y > 2 ? HOT : FIRE;
    if (q.tag === 'ring') return HOT;
    if (q.tag === 'claw') return q.shape.along(q.x, q.y, q.z) > 0.84 ? FIRE : glassC(q, SHELLS, 0.14);
    return glassC(q, SHELLS, q.tag === 'knob' ? 0.2 : 0.16);
  },
});
/** What burns between the claws when the sun is not there. */
const torch = fires(2, [-4, 4, -2.4, 11, -4, 4], [flame(0, -1, 0, 10.4, 2.1, 0.5, -0.6, 2), flame(-1, -1.2, 0.8, 6, 1.4, -0.8, 0.4, 5), flame(1, -1.2, 0.6, 6.8, 1.4, 1, 0.2, 7)], 0.02);

/** The sun: white, with darker rivers of it going round; the fire that stands out from it; and the ring it turns in. */
export const SUN_R = 3;
const sun = () => ({
  K: 2.2, box: [-3.4, 3.4, -3.4, 3.4, -3.4, 3.4], blend: 1, core: WHITE & 0xffffff, shapes: [ell('fire', [0, 0, 0], [SUN_R, SUN_R, SUN_R])],
  paint(q) { if (q.d > 0) return 0; const w = sin(q.y * 2.1 + sin(atan2(q.z, q.x) * 3) * 0.9) + (vnoise(q.x * 0.8, q.y * 0.8, q.z * 0.8, 623) - 0.5) * 1.5; return w > 0.95 ? FIRE : w > 0.55 ? HOT : WHITE; },
});
const rays = () => {
  const dirs = [[0, 1, 0], [0, -1, 0], ...Array.from({ length: 5 }, (_, i) => [cos(i * 1.257), 0.42, sin(i * 1.257)]), ...Array.from({ length: 5 }, (_, i) => [cos(i * 1.257 + 0.63), -0.42, sin(i * 1.257 + 0.63)])].map(unit);
  return { K: 1.9, box: [-7.6, 7.6, -7.6, 7.6, -7.6, 7.6], blend: 1, core: WHITE & 0xffffff, shapes: dirs.map((d, i) => path('flame', [d.map((v) => v * 2.3), d.map((v) => v * 4.2), d.map((v, k) => v * 6.6 + [0.7, 0.4, -0.7][(k + i) % 3])], 1.15, 0.2, { hard: true })), paint: (q) => flameC(q, 0.1) };
};
const ring = () => ({
  K: 1.9, box: [-7.4, 7.4, -1.4, 1.4, -7.4, 7.4], blend: 0.2, core: GLASS[0],
  shapes: [hoop('glass', [0, 0, 0], 6.2, 0.4, 'y', { h: 1.5 }), ...Array.from({ length: 8 }, (_, i) => { const a = (i / 8) * 2 * PI; return ell('stud', [sin(a) * 6.2, 0, cos(a) * 6.2], [0.72, 0.85, 0.72], { hard: true }); })],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'stud' ? HOT : toneAt(GLASS, 0.62 + q.ny * 0.24)),
});

/** Where the pieces that are her own hang. */
export const CALLER_AT = { jaw: JAW, torch: [0, CLAWS + 1.6, 0], wing: WING_AT, wicks: WICKS, ...HAIR_AT };
const PIECES = { chest, hips, skirts, head, jaw, wick, mane, tress, fall, brand, torch, sun, rays, ring, locks, wing, arm, fore, sleeve, hand, thigh, shin, foot };

let form = null;
export function flamecallerForm() {
  if (form) return form;
  form = joinCinder(PIECES, ['chest', 'hips', 'skirts', 'head', 'jaw', 'wick', 'mane', 'tress', 'fall', 'brand', 'torch', 'sun', 'rays', 'ring', 'locks'], ['wing', 'arm', 'fore', 'sleeve', 'hand', 'thigh', 'shin', 'foot']);
  // Her fist closes on nothing of its own: the brand hangs in it, and slides.
  form.geos.haft = {};
  return form;
}
export { CIN_U };
