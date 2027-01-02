import { carveForm, clamp01, ell, hoop, joinForms, loft, path, slab, toneAt, vnoise } from '../giantForm.js';
import { cloth, fist, lit, metal } from '../manForm.js';
import { GILT, HIDE, gilt, leather } from './foldPaint.js';

/**
 * A hare out of the margin of a page, in pieces (how it goes about it: src/entities/grand/mobs/marginhare.js). It is a hare first: a long face with the eyes at the sides of
 * it, a split lip and two teeth, a narrow chest, great haunches, a hock that goes back, and feet as long as its shin. Somebody has dressed it. It is drawn in brown ink, in
 * short strokes the way the fur lies, with a line round whatever there is; and the red of its coat and the blue of its hood have gone over that line, here and there.
 * One unit is HARE_U metres; +z is the way it faces.
 */
const { abs, atan2, cos, floor, hypot, max, min, PI, sin } = Math;
export const HARE_U = 0.036;
export const HARE_BONES = { hip: 17, waist: 1.2, neck: [0, 10.4, 1.6], shoulder: [4, 8.2, 0.8], arm: 6.4, grip: 8, wrist: 7.2, leg: [2.9, 0, 0], thigh: 7.6, shin: 7.2, sole: 2.2 };
const H = { hard: true };
const FUR = [0x241509, 0x422a16, 0x664626, 0x86623a, 0xa37f52, 0xc2a478];
const PALE = [0x4a3c2a, 0x746048, 0x988264, 0xb5a080, 0xcdbb9a, 0xe0d2b4];
const RED = [0x2c0a0c, 0x521416, 0x7c2020, 0x9c2e2a, 0xba4a40, 0xd47868];
const BLUE = [0x0a1026, 0x141c3c, 0x202c56, 0x30406e, 0x465886, 0x6c80a8];
const LINE = 0x2c1a0c;
const both = (make) => [...make(-1), ...make(1)];
const wrap = (v) => v - floor(v);
/** The strokes that it was drawn with, the way the fur lies. */
const stroke = (q, lean = 0.3) => { const n = floor((q.x + q.z * 0.82 + q.y * lean) * 2.3); const by = wrap(sin(n * 12.9) * 43.7); return by > 0.42 && wrap(q.y * 0.2 + by * 7) < 0.3; };
const fur = (q, { pale = 0, more = 0, lean, line = 0.82 } = {}) => {
  if (q.crease > line) return LINE;
  if (stroke(q, lean)) return pale > 0.5 ? PALE[2] : FUR[2];
  return toneAt(pale > 0.5 ? PALE : FUR, lit(q, more, { base: 0.52, top: 0.22, front: 0.08, fold: 0.3, mottle: 0.14, size: 2.2, seed: 743 }));
};
/** Over the line: some of the colour of a thing on the fur beside it. `d`: how far that is from the edge. */
const over = (q, ramp, d, plain) => (d < 0.25 + 1.5 * max(0, vnoise(q.x * 0.5, q.y * 0.5, q.z * 0.5, 745) - 0.42) * 2 ? toneAt(ramp, lit(q, -0.02)) : plain);

/* ------------------------------ its body, in a red coat ------------------------------ */

const TRUNK = loft('fur', 'y', [[-2.6, 0, 0.1, 3.9, 3.5, 3.4], [1.4, 0, 0.7, 4, 3.9, 3.2], [5.4, 0, 1, 3.7, 3.7, 3.1], [8.6, 0, 1, 3, 3, 2.7], [11, 0, 1.2, 1.9, 2, 1.9]]);
/** A tabard: a hole for the head, and the rest hangs; it is open down the sides. */
const coat = (x, y, z) => max(abs(TRUNK.d(x, y, z) - 0.66) - 0.42, abs(x) - 3.9 + 0.1 * max(0, 6 - y), y - 9.6);
const chest = () => ({
  K: 2.4, box: [-6, 6, -4, 13.4, -5.4, 7.2], blend: 0.5, core: FUR[1],
  shapes: [
    TRUNK, ell('ruff', [0, 9.4, 3.4], [2.5, 2.3, 1.7]), { tag: 'coat', hard: true, d: coat },
    // What was left of the cord of the hood, for a belt; and a strap across it for the horn.
    { tag: 'belt', hard: true, d: (x, y, z) => max(abs(TRUNK.d(x, y, z) - 1.15) - 0.4, abs(y + 0.9) - 0.72) }, { tag: 'strap', hard: true, d: (x, y, z) => max(abs(TRUNK.d(x, y, z) - 1.2) - 0.32, abs(y - 4.2 - x * 0.95) - 0.62) },
    slab('buckle', [0.4, -0.9, 5.2], [1.1, 1.1, 0.5], 0.3, H),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'belt') return leather(q, abs(y + 0.9) > 0.5 ? -0.14 : 0.06);
    if (tag === 'strap') return leather(q, 0.1);
    if (tag === 'buckle') return abs(x - 0.4) < 0.5 && abs(y + 0.9) < 0.5 ? HIDE[0] : gilt(q);
    if (tag === 'coat') {
      const edge = 3.9 - 0.1 * max(0, 6 - y) - abs(x);
      if (edge < 0.45) return gilt(q);
      if (edge < 0.8) return LINE;
      // A gold snail on the front of it, and it is not pleased.
      if (z > 0) { const r = hypot(x, y - 5); const t = (r - (atan2(y - 5, x) / (2 * PI)) * 1) / 1; if (r < 2.1) return wrap(t) < 0.42 ? LINE : gilt(q, 0.1); if (y > 2.4 && y < 3.2 && abs(x) < 3 || hypot(x - 2.6, y - 3.8) < 0.7) return gilt(q, 0.1); }
      return cloth(RED, q, 0.06);
    }
    return over(q, RED, TRUNK.d(x, y, z) > -1.5 ? abs(x) - 3.9 : 9, fur(q, { pale: tag === 'ruff' || z > 1.8 ? 1 : 0 }));
  },
});
const hips = () => ({
  K: 2.1, box: [-5.6, 5.6, -5, 4.2, -7.4, 5], blend: 0.9, core: FUR[1],
  shapes: [ell('fur', [0, -0.3, -0.2], [4.2, 3.9, 3.8]), ...both((s) => [ell('fur', [s * 2.5, -1.4, -0.8], [2.6, 3.2, 3.2])]), ell('scut', [0, 1.1, -4.9], [1.8, 2.1, 1.8])],
  paint(q) { if (q.d > 0) return 0; if (q.tag === 'scut') return q.y > 1.9 && q.z > -5.4 ? fur(q, { more: -0.3 }) : fur(q, { pale: 1, more: 0.14 }); return fur(q, { pale: q.z > 2.4 ? 1 : 0 }); },
});
/** The two tails of the coat, before and behind, cut in points. */
const HANG = loft('tail', 'y', [[-9, 0, 0, 5.4, 5.6, 5.4], [-4, 0, 0, 5, 5.2, 5], [1.2, 0, 0.3, 4.7, 4.8, 4]]);
const points = (x) => -8.4 + 1.5 * abs(wrap(x / 3.1 + 0.5) - 0.5) * 2;
const skirts = () => ({
  K: 2.1, box: [-6.4, 6.4, -9.4, 2, -6.6, 6.8], blend: 0.2, core: RED[0],
  shapes: [{ tag: 'tail', hard: true, d: (x, y, z) => max(abs(HANG.d(x, y, z) + 0.25 * sin(x * 2) * clamp01(-y / 6)) - 0.42, points(x) - y, y - 1.6, abs(x) - 3.6, 1.6 - abs(z)) }],
  paint(q) { if (q.d > 0) return 0; const e = min(q.y - points(q.x), 3.6 - abs(q.x)); return e < 0.5 ? gilt(q) : e < 0.9 ? LINE : cloth(RED, q, 0.04 + 0.1 * sin(q.x * 2)); },
});

/* ------------------------------ its head, in a hood ------------------------------ */

/** Where each ear comes out through the hood. */
export const EAR = [1.5, 8.1, -0.9];
const EYE = [2.6, 5.4, 2.3];
const SKULL = [ell('fur', [0, 4.7, 0.2], [3, 3.5, 3.6]), path('fur', [[0, 4.4, 1.8], [0, 3.1, 5.2]], 2.75, 1.75), ...both((s) => [ell('pad', [s * 0.85, 2.5, 6.1], [1.1, 1, 1.15]), ell('fur', [s * 1.7, 3.1, 2.6], [1.4, 1.6, 2.2])])];
const hoodAt = (x, y, z) => hypot(x / 4, (y - 4.6) / 4.5, (z + 0.8) / 4.3) - 1;
const face = (y) => 0.5 - 0.36 * max(0, y - 5) + 0.14 * max(0, 4 - y);
const head = () => ({
  K: 3, box: [-5.8, 5.8, -3.6, 10, -6.4, 8.4], blend: 0.6, core: FUR[1],
  shapes: [
    ...SKULL, ell('nose', [0, 3.5, 7], [0.62, 0.5, 0.5], H), ell('chin', [0, 1.3, 4.3], [1.1, 0.8, 1.7]), slab('teeth', [0, 1.35, 6.35], [0.62, 0.95, 0.35], 0.2, H),
    ...both((s) => [ell('eye', [s * EYE[0], EYE[1], EYE[2]], [0.72, 1.15, 1.2], H), path('lid', [[s * 2.5, 6.3, 1.1], [s * 2.7, 6.75, 2.2], [s * 2.2, 6.1, 3.4]], 0.27, 0.27, H)]), path('fur', [[0, -2.6, -0.4], [0, 2, 0]], 2, 2.4),
    // The hood: open in front, a cape to it that lies on the shoulders, and the end of it hanging behind.
    { tag: 'hood', hard: true, d: (x, y, z) => max(abs(hoodAt(x, y, z) * 4.2) - 0.45, z - face(y)) }, { tag: 'cape', hard: true, d: (x, y, z) => { const t = clamp01((1.6 - y) / 4); return max(abs(hypot(x / (3.3 + 2.1 * t), (z + 0.2) / (3.2 + 2 * t)) - 1) * 4 - 0.45, y - 1.8, -2.3 - 0.9 * abs(wrap(atan2(x, z) / (2 * PI) * 11) - 0.5) * 2 - y); } },
    path('tail', [[0, 7.2, -4.6], [0, 5, -5.6], [0.5, 1.6, -5.4]], 1.1, 0.5, H),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'eye') { const s = x > 0 ? 1 : -1; const r = hypot(y - EYE[1], z - EYE[2] - 0.1); if (hypot(y - EYE[1] - 0.42, z - EYE[2] - 0.45) < 0.34 && x * s > 2.9) return 0xf4ead2; return r < 0.66 ? 0x0c0806 : r < 1.02 ? 0xc07a20 : LINE; }
    if (tag === 'lid') return LINE;
    if (tag === 'nose') return 0x7a3c34;
    if (tag === 'teeth') return abs(x) < 0.1 ? LINE : 0xd8cca8;
    if (tag === 'chin') return fur(q, { pale: 1 });
    if (tag === 'pad') {
      // Split down the middle; and where its whiskers are.
      if (abs(x) < 0.16) return LINE;
      return (floor(y * 2.4) + floor(z * 2.4)) % 3 === 0 && y > 2 && y < 3 ? FUR[1] : fur(q, { pale: 1, more: 0.04 });
    }
    if (tag === 'hood' || tag === 'cape' || tag === 'tail') {
      const inside = tag === 'hood' ? hoodAt(x, y, z) < -0.02 : false;
      if (inside) return BLUE[0];
      if (tag === 'hood' && (z > face(y) - 0.55 || hypot(abs(x) - EAR[0], y - EAR[1] - 0.4, z - EAR[2]) < 1.55)) return gilt(q);
      if (tag === 'cape' && y < -2.3 + 0.55) return gilt(q);
      return q.crease > 0.86 ? LINE : cloth(BLUE, q, 0.02);
    }
    return over(q, BLUE, max(0, (face(y) - z) * -1 + 0.1), fur(q, { pale: z > 3.4 && y < 3.6 || hypot(y - EYE[1], z - EYE[2]) < 1.6 && hypot(y - EYE[1], z - EYE[2]) > 1.25 ? 1 : 0, lean: 0.2, line: 0.95 }));
  },
});
/** An ear as long as its head, cupped, and black at the tip. */
const ear = (s) => () => ({
  K: 2.7, box: [-2.4, 2.4, -0.8, 14.6, -2, 2], blend: 0.3, core: FUR[1],
  shapes: [{ tag: 'ear', hard: true, d: (x, y, z) => { const t = clamp01(y / 14); const w = 0.75 + 1.25 * sin(PI * min(1, t * 1.08 + 0.04)) ** 0.8; const cup = z + 0.1 - 0.9 * (x / w) ** 2 * (1 - t * 0.5); return max(abs(x) - w, abs(cup) - 0.42, -0.5 - y, y - 14); } }],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y } = q;
    if (y > 11.8 + 0.4 * sin(x * 4)) return FUR[0];
    const t = clamp01(y / 14); const w = 0.75 + 1.25 * sin(PI * min(1, t * 1.08 + 0.04)) ** 0.8;
    if (q.nz > 0.2 && abs(x) < w - 0.5) return stroke(q, 1.4) ? FUR[2] : toneAt([0x3c2018, 0x62382c, 0x865242, 0xa46e58, 0xba8a70, 0xd0a68a], 0.44 + 0.02 * y + s * 0.02);
    return y < 0.6 ? LINE : fur(q, { lean: 1.4 });
  },
});

/* ------------------------------ its limbs ------------------------------ */

const arm = (s) => () => ({ K: 2.3, box: [-3, 3, -8, 2.4, -3, 3], blend: 0.5, core: FUR[1], shapes: [loft('fur', 'y', [[-7.2, 0, 0, 1.15, 1.25, 1.25], [-4, 0, 0, 1.4, 1.5, 1.5], [-0.6, s * 0.1, 0, 1.75, 1.9, 1.8], [1.6, 0, 0, 1.1, 1.2, 1.2]])], paint: (q) => (q.d > 0 ? 0 : over(q, RED, q.y > 0.4 ? 0 : 9, fur(q, { more: 0.02 }))) });
const fore = () => ({ K: 2.5, box: [-2.4, 2.4, -8.4, 1.8, -2.4, 2.4], blend: 0.5, core: FUR[1], shapes: [loft('fur', 'y', [[-7.6, 0, 0, 0.95, 1.05, 1], [-4, 0, 0, 1.1, 1.2, 1.2], [-0.4, 0, 0, 1.35, 1.35, 1.5], [1.2, 0, 0, 0.9, 0.9, 1]])], paint: (q) => (q.d > 0 ? 0 : fur(q, { pale: q.z < -0.7 ? 1 : 0, more: q.y < -6 ? 0.1 : 0 })) });
const hand = (s) => () => ({ K: 2.9, box: [-2.4, 2.4, -2.2, 2.4, -2.4, 2.6], blend: 0.35, core: FUR[1], shapes: fist(s, 0.9), paint: (q) => (q.d > 0 ? 0 : q.crease > 0.66 ? LINE : fur(q, { pale: 1, more: -0.05 })) });
/** A haunch is most of a hare. */
const thigh = (s) => () => ({ K: 2.1, box: [-4.2, 4.2, -9.6, 3.2, -5, 4.6], blend: 1, core: FUR[1], shapes: [ell('fur', [s * 0.4, -2.2, -0.6], [2.9, 4.5, 3.9], { rot: [0.25, 0, 0] }), path('fur', [[s * 0.2, -4, 0], [0, -7.6, 0.3]], 2.6, 1.8)], paint: (q) => (q.d > 0 ? 0 : fur(q, { lean: 0.9 })) });
/** Back to the hock, and then down. */
const shin = () => ({
  K: 2.4, box: [-2.8, 2.8, -8.6, 2.4, -5, 2.6], blend: 0.7, core: FUR[1],
  shapes: [path('fur', [[0, 0.2, 0.3], [0, -2.6, -0.9], [0, -5.3, -2.6]], 1.85, 1.1), path('fur', [[0, -5.3, -2.6], [0, -6.6, -1.5], [0, -7.3, -0.3]], 1.15, 1.2), ell('fur', [0, -5.2, -3.1], [0.85, 0.9, 0.8])],
  paint: (q) => (q.d > 0 ? 0 : fur(q, { pale: q.z < -3 ? 1 : 0, lean: 0.9 })),
});
const foot = () => ({
  K: 2.4, box: [-2.2, 2.2, -2.3, 1.8, -3.4, 7.8], blend: 0.5, core: FUR[1],
  shapes: [path('fur', [[0, -0.5, -2], [0, -0.6, 2], [0, -1, 5]], 1.25, 1.2), ...[-1, 0, 1].map((i) => path('toe', [[i * 0.9, -1, 4.4], [i * 1.05, -1.3, 6.8 - abs(i) * 0.5]], 0.85, 0.66, H))].map((o) => ({ ...o, d: (x, y, z) => max(o.d(x, y, z), -2.16 - y) })),
  paint: (q) => (q.d > 0 ? 0 : q.y < -1.7 ? PALE[1] : q.crease > 0.6 && q.tag === 'toe' ? LINE : q.tag === 'toe' && q.z > 6.4 && q.y < -1.1 ? FUR[0] : fur(q, { pale: q.y < -0.9 ? 1 : 0, lean: 0.1 })),
});

/* ------------------------------ what it has got hold of ------------------------------ */

/** By where its fist is on it. */
export const AXE = { butt: -8, top: 15.4, at: 12.4, edge: 6.4 };
const STEEL = [0x1c2026, 0x343a42, 0x555d66, 0x7c858e, 0xa6afb6, 0xd0d6da];
const axe = () => ({
  K: 2.5, box: [-1.8, 1.8, AXE.butt - 0.8, AXE.top + 0.8, -3.6, AXE.edge + 0.6], blend: 0.2, core: HIDE[1],
  shapes: [
    path('haft', [[0, AXE.butt, 0], [0, 0, 0.25], [0, AXE.top - 0.6, 0]], 0.72, 0.66, H), ...[-1.6, 0, 1.6].map((y) => hoop('wrap', [0, y, 0.2], 0.8, 0.3, 'y', { h: 1.1, hard: true })),
    // Bearded: the edge of it comes down further than the back.
    { tag: 'blade', hard: true, d: (x, y, z) => { const t = clamp01((z - 0.6) / (AXE.edge - 0.6)); const [lo, hi] = [11.2 - 3.6 * t ** 1.5, 13.9 + 1.4 * t ** 2]; return max(abs(x) - 0.86 * (1 - 0.8 * t), lo - y, y - hi, -0.9 - z, z - AXE.edge + 0.075 * (y - 11.4) ** 2); } }, slab('poll', [0, 12.5, -1.3], [0.95, 1.3, 0.9], 0.3, H),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'haft') return leather(q, wrap(q.y * 0.3 + q.x) < 0.14 ? -0.16 : 0.16);
    if (q.tag === 'wrap') return toneAt(RED, lit(q, 0.06));
    const e = AXE.edge - 0.075 * (q.y - 11.4) ** 2 - q.z;
    if (q.tag === 'blade' && e < 0.7) return STEEL[5];
    if (q.tag === 'blade' && abs(hypot(q.y - 12.3, q.z - 2.7) - 0.95) < 0.24) return GILT[4];
    return q.tag === 'blade' && e < 1.1 ? STEEL[1] : metal(STEEL, q, 0);
  },
});
/** A snail's house, by the strap inside it. It was empty. It says that it was empty. */
export const SHELL = { z: 2.6, top: 6.5 };
const TURNS = 2.4;
/** Where the tube of it is when it has gone `t` of the way in: its middle, how far out that is, and how thick it is. */
const whorl = (t) => { const a = -0.6 + t * PI * 2 * TURNS; const r = 4.2 * (1 - t) ** 1.2; return [r * cos(a), r * sin(a), SHELL.z + 3.4 * t ** 0.8, 2.15 * (1 - t) ** 0.85 + 0.55]; };
const WHORL = Array.from({ length: 73 }, (_, i) => whorl(i / 72));
/** The nearest of it, how far in that is, and the next whorl to that: the line between two is where they are as near. */
function spiral(x, y, z) {
  let [d, at, next] = [99, 0, 99];
  WHORL.forEach(([a, b, c, w], i) => { const e = hypot(x - a, y - b, z - c) - w; if (e < d) [d, at] = [e, i]; });
  WHORL.forEach(([a, b, c, w], i) => { if (abs(i - at) > 14) next = min(next, hypot(x - a, y - b, z - c) - w); });
  return [d, at / 72, next - d];
}
const shell = () => ({
  K: 2.3, box: [-7.4, 7.4, -7.4, 7.4, -1.4, 7.6], blend: 0.2, core: FUR[0],
  shapes: [{ tag: 'shell', hard: true, d: (x, y, z) => spiral(x, y, z)[0] }, ell('back', [0, 0, SHELL.z - 1], [5.2, 5.2, 1], H), path('strap', [[0, 2.6, 1.4], [0, 1, 0.2], [0, -1, 0.2], [0, -2.6, 1.4]], 0.5, 0.5, H)],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'strap') return leather(q, 0.1);
    if (q.tag === 'back' || q.nz < -0.4) return leather(q, -0.1);
    const [, t, seam] = spiral(q.x, q.y, q.z);
    if (seam < 0.4) return LINE;
    const SNAIL = [0x2e1a10, 0x56341e, 0x80522e, 0xa47446, 0xc29a68, 0xdcc096];
    // Growth lines across it, and one dark band all the way in.
    const out = hypot(q.x, q.y) - 4.2 * (1 - t) ** 1.2;
    return toneAt(SNAIL, lit(q, (wrap(t * 26) < 0.22 ? -0.16 : 0.02) + (out > 0.5 - 0.5 * t && out < 1.2 - t ? -0.2 : 0.06), { base: 0.5, top: 0.2, front: 0.16, fold: 0.1, mottle: 0.1 }));
  },
});
/** Its horn, by the end that one blows. */
export const HORN = { hold: [0, -1, 3.2], bell: [0, 2.4, 9.6] };
const CURVE = [[0, 0, 0], [0, -0.7, 1.8], [0, -1.1, 4], [0, -0.7, 6.4], [0, 0.6, 8.4], [0, 2.4, 9.6]];
const horn = () => ({
  K: 2.6, box: [-2.6, 2.6, -2.6, 4.6, -0.8, 12], blend: 0.2, core: PALE[0],
  shapes: [...CURVE.slice(0, -1).map((a, i) => path('horn', [a, CURVE[i + 1]], 0.42 + i * 0.3, 0.72 + i * 0.3, H)), ...[[0, -1, 2.9, 1], [0, -0.3, 7.1, 1.7]].map(([x, y, z, r]) => hoop('band', [x, y, z], r, 0.35, 'z', { h: 0.8, hard: true })), ell('mouth', [0, 2.7, 9.8], [1.5, 1.4, 1.1], H)],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'band' ? gilt(q, 0.06) : q.tag === 'mouth' ? HIDE[0] : q.z < 0.5 ? gilt(q) : toneAt(PALE, lit(q, q.z > 8 ? -0.16 : 0.02))),
});

let form = null;
export const hareForm = () => (form ||= joinForms([], HARE_U, [
  ['chest', () => carveForm(chest())], ['hips', () => carveForm(hips())], ['skirts', () => carveForm(skirts())], ['head', () => carveForm(head())], ['earR', () => carveForm(ear(1)())], ['earL', () => carveForm(ear(-1)())],
  ['armR', () => carveForm(arm(1)())], ['armL', () => carveForm(arm(-1)())], ['foreR', () => carveForm(fore()), { twin: 'foreL' }], ['handR', () => carveForm(hand(1)())], ['handL', () => carveForm(hand(-1)())],
  ['thighR', () => carveForm(thigh(1)())], ['thighL', () => carveForm(thigh(-1)())], ['shinR', () => carveForm(shin()), { twin: 'shinL' }], ['footR', () => carveForm(foot()), { twin: 'footL' }],
  ['axe', () => carveForm(axe())], ['shell', () => carveForm(shell())], ['horn', () => carveForm(horn())],
]));
