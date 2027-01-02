import { both, carveForm, clamp01, ell, hoop, joinForms, lathe, loft, path, plates, slab, toneAt, vnoise } from '../giantForm.js';
import { cut, lit, worked } from '../manForm.js';
import { CANVAS, CREAM, GILT, LEAF, PLUM, ROSE, SCARLET, TEAL, gilt, iron, silk, striped, wool } from './gildPaint.js';

/**
 * A Dancing Bear of the Midnight Carnival, carved in pieces over the kit's man with a bear's bones: short bowed legs on flat feet, a back like a hill, and
 * the weight of him all before. A ruff; a little red fez; a waistcoat that has been let out with patches until it is mostly patches; and a ring in
 * his nose, with a length of chain hanging from it that is fixed to nothing. (How he goes about it: src/entities/grand/mobs/dancingbear.js.)
 */
const { abs, atan2, cos, floor, hypot, max, min, PI, sin } = Math;
export const BEAR_U = 0.04;
const U = BEAR_U;
export const BEAR_BONES = { hip: 16.4, waist: 2, neck: [0, 18.2, 3.4], shoulder: [7.4, 14.2, 0.4], arm: 8.2, grip: 9.4, wrist: 9.4, leg: [4.3, 0, 0], thigh: 7.2, shin: 6.4, sole: 2.8 };
const H = { hard: true };

const FUR = [0x180e08, 0x2c1a0f, 0x452b1a, 0x5f3e27, 0x7c5638, 0x9c7450];
/** About the muzzle he is gone grey. */
const GREY = [0x2a2018, 0x4a3a2c, 0x6c5844, 0x8a745c, 0xa69078, 0xc0ac94];
const PAD = [0x0e0a0a, 0x1c1516, 0x2e2424, 0x443636, 0x5c4a48, 0x7c6864];
const CLAW = [0x1a1510, 0x342a20, 0x544636, 0x786650, 0x9c8a70, 0xc2b294];
/** It hangs in locks, and the locks have a light side. `v` is down it. */
const fur = (q, more = 0, ramp = FUR, v = q.y) => toneAt(ramp, lit(q, more + (vnoise(q.x * 1.25, v * 0.34, q.z * 1.25, 921) - 0.5) * 0.42, { base: 0.47, top: 0.2, front: 0.04, fold: 0.34, mottle: 0.1 }));
const shag = (amp, long = 0.3) => (x, y, z) => amp * (vnoise(x * 0.8, y * long, z * 0.8, 923) * 1.6 - 0.6 + 0.25 * sin(y * 1.3 + x * 0.9 + z * 0.7));
const claw = (p, to, r = 0.5) => path('claw', [p, [(p[0] + to[0]) / 2, (p[1] + to[1]) / 2 + 0.35, (p[2] + to[2]) / 2 + 0.2], to], r, 0.16, H);

/* ------------------------------ his trunk, and what is done up over it ------------------------------ */

const TRUNK = loft('fur', 'y', [[-3.4, 0, 0.2, 7.2, 6.4, 5.4], [0, 0, 0.9, 8.2, 8.9, 5.7], [4, 0, 1, 8.5, 9.3, 5.9], [8, 0, 0.6, 8.2, 7.8, 6.6], [12, 0, 0, 7.8, 5.9, 7.1], [15.4, 0, 0.3, 6.6, 5, 6.6], [18, 0, 1.4, 4.9, 4.2, 5], [20, 0, 2.2, 3.9, 3.6, 3.9]]);
const SHOULDER = (s) => ell('fur', [s * 6.9, 13.4, 0.2], [3.3, 3.5, 3.9]);
/** How far out it is from the line it does up on: it does not, quite, except at the buttons. */
const BUTTONS = [-0.9, 2.5, 5.9];
const gapes = (y) => 0.35 + 1.15 * sin(PI * clamp01((((y + 0.9) / 3.4) % 1 + 1) % 1)) ** 2 + max(0, y - 6.2) * 0.72;
const opens = (x, y) => abs(x) - gapes(y);
const arms = (x, y, z) => hypot((y - 13.1) * 0.86, z - 0.4) - 4.5 + max(0, 6.3 - abs(x)) * 9;
const COAT = { tag: 'coat', hard: true, d: (x, y, z) => max(abs(TRUNK.d(x, y, z) - 0.56) - 0.42, -2.6 - 0.8 * abs(sin(x * 0.5)) - y, y - 15.6, z > 0 ? -opens(x, y) : -9, -arms(x, y, z)) };
const QUILT = plates(5.6, 925);
const SCRAP = [null, PLUM, TEAL, CANVAS, null, ROSE, LEAF, CREAM];
/** What it was is striped; what it is, is whatever there was. */
function patchwork(q) {
  const { x, y, z } = q;
  const a = atan2(x, z) * 7;
  const p = QUILT(a * 0.62, y, 0);
  const [id, e] = [floor(p.id * 7.99), p.edge];
  const was = () => striped(q, a, 1.5, SCARLET, CREAM, 0.02);
  if (!SCRAP[id]) return was();
  // Stitched round, and not by a tailor.
  if (e < 0.2) return PLUM[1];
  if (e < 0.6 && e > 0.3 && sin((a * 0.62 + y) * 4.4) > 0.35) return CREAM[3];
  if (id === 2 && hypot((a * 0.62 * 0.9 - floor(a * 0.62 * 0.9) - 0.5), (y * 0.9 - floor(y * 0.9) - 0.5)) < 0.24) return CREAM[3];
  if (id === 5 && abs(sin((a * 0.62 - y) * 2.4)) < 0.3) return wool(ROSE, q, 0.24);
  if (id === 7 && (abs(sin(y * 2.2)) < 0.24 || abs(sin(a * 1.4)) < 0.24)) return LEAF[2];
  return wool(SCRAP[id], q, 0.04);
}
const RUFF = { at: [0, 17.4, 1.7], r: 8.3, tip: 0.3 };
const flute = (x, z) => 1.05 * sin(atan2(x, z) * 15);
const ruff = { tag: 'ruff', hard: true, d(x, y, z) {
  const [u, v, w] = [x - RUFF.at[0], y - RUFF.at[1], z - RUFF.at[2]];
  const [h, f] = [v * cos(RUFF.tip) + w * sin(RUFF.tip), w * cos(RUFF.tip) - v * sin(RUFF.tip)];
  const r = hypot(u, f);
  const k = clamp01((r - 3.6) / 4);
  return max((abs(h - flute(u, f) * k + 0.4 * k) - 0.44) * 0.6, r - RUFF.r - 0.3 * sin(atan2(u, f) * 30), 3.4 - r);
} };
const chest = () => ({
  K: 1.85, box: [-10.6, 10.6, -3.8, 21.2, -8.8, 10.8], blend: 1.4, core: FUR[0],
  shapes: [
    worked(TRUNK, shag(0.5)), ...both((s) => worked(SHOULDER(s), shag(0.5))), COAT, ruff,
    ...BUTTONS.flatMap((y, i) => { const z = 0.9 + [8.6, 9.9, 9.4][i]; return i === 1 ? [path('thread', [[-0.9, y, z], [0.6, y, z]], 0.22, 0.2, H)] : [lathe('button', [0.5, y, z - 0.2], [[0, 1.05], [0.5, 1.05], [0.8, 0.7]], 'z'), path('thread', [[-1.1, y, z], [0.5, y, z + 0.1]], 0.24, 0.24, H)]; }),
    slab('pocket', [-5.3, 2.6, 7.2], [1.9, 0.45, 0.5], 0.3, { rot: [-0.05, -0.62, 0.08] }),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'ruff') { const r = hypot(x, (z - RUFF.at[2]) / cos(RUFF.tip)); return r > RUFF.r - 0.9 ? wool(SCARLET, q, 0.1) : wool(CREAM, q, -0.06 - 0.12 * clamp01((6 - r) / 3) + 0.2 * flute(x, z) * 0.5); }
    if (tag === 'button') return gilt(q, 0.06);
    if (tag === 'thread') return CREAM[4];
    if (tag === 'pocket') return wool(PLUM, q, 0.1);
    if (tag === 'coat') {
      // A braid all round the edge of it, where there is any left.
      const e = z > 0 ? min(opens(x, y), 99) : 99;
      const rim = min(e, arms(x, y, z), y + 2.6 + 0.8 * abs(sin(x * 0.5)));
      return rim < 0.62 && vnoise(x * 0.4, y * 0.4, 3, 927) < 0.72 ? gilt(q, -0.04) : patchwork(q);
    }
    return fur(q, z > 3 && abs(x) < 3 ? 0.1 : 0);
  },
});
const hips = () => ({
  K: 1.7, box: [-9.4, 9.4, -7.4, 3.4, -9.6, 9], blend: 1.6, core: FUR[0],
  shapes: [
    worked(loft('fur', 'y', [[-6.4, 0, -0.2, 5.2, 4.2, 4.6], [-3.4, 0, 0, 7.4, 6.2, 6], [0, 0, 0.4, 8, 7.6, 6.2], [3, 0, 0.6, 7.8, 7.4, 5.8]]), shag(0.5)),
    ...both((s) => worked(ell('fur', [s * 3.8, -2, -3], [3.8, 4.2, 3.8]), shag(0.5))), worked(ell('fur', [0, -0.4, -7.4], [1.7, 1.9, 1.9]), shag(0.5)),
  ],
  paint: (q) => (q.d > 0 ? 0 : fur(q, q.z < -6.4 ? 0.1 : 0)),
});

/* ------------------------------ his head ------------------------------ */

export const HEAD = { eye: [2.7, 6.1, 5.15], jaw: [0, 2.3, 2.4], ring: [0, 2.9, 10.2], fez: [1.2, 9.3, -0.4] };
const MUZZLE = loft('snout', 'z', [[2.4, 0, 3.6, 3.4, 2.6, 2.2], [5, 0, 3.7, 2.75, 2.1, 1.5], [7.6, 0, 3.6, 2.2, 1.65, 1.2], [9.6, 0, 3.6, 1.8, 1.35, 0.9]]);
const head = () => ({
  K: 2.5, box: [-7.4, 7.4, -4.6, 12, -6.4, 11.4], blend: 1.1, core: FUR[0],
  shapes: [
    worked(ell('fur', [0, 5.2, 0.4], [5.1, 4.5, 5]), shag(0.3, 0.5)), worked(path('fur', [[0, -3, -2.4], [0, 2.4, -0.6]], 4.5, 4.4), shag(0.4)),
    ...both((s) => worked(ell('fur', [s * 3.9, 2.9, 0.6], [2.4, 3, 2.9]), shag(0.6, 0.4))), cut(MUZZLE, (x, y) => 2.5 - y),
    ell('fur', [0, 7.5, 2.4], [3.1, 1.6, 2.2]), ...both((s) => path('fur', [[s * 0.9, 7.5, 4.4], [s * 2.7, 8, 4.1], [s * 4.1, 7.4, 2.7]], 0.66, 0.6)),
    ...both((s) => ell('eye', HEAD.eye.map((v, i) => (i ? v : v * s)), [1.1, 1.1, 0.9], H)), ...both((s) => ell('rim', [s * 2.8, 5.95, 4.2], [1.85, 1.75, 1.05], H)),
    // (The lids of him have come down a little way, and stayed.)
    ...both((s) => cut(ell('lid', [s * 2.7, 6.15, 5.05], [1.4, 1.35, 1.1], H), (x, y) => 6.75 - y + 0.22 * (abs(x) - 2.7))), ...both((s) => path('bag', [[s * 1.8, 4.85, 5.6], [s * 2.8, 4.6, 5.4], [s * 3.8, 4.95, 4.7]], 0.34, 0.28, H)),
    ell('nose', [0, 4.6, 9.6], [1.5, 0.95, 1.1], H), ...both((s) => path('upper', [[s * 1.7, 2.9, 5.4], [s * 1.5, 2.55, 8], [s * 0.4, 2.8, 9.9]], 0.62, 0.5)),
    ...both((s) => cut(ell('ear', [s * 4.5, 9.1, -0.9], [2, 2.05, 1.15], { rot: [-0.1, s * 0.4, s * -0.3], hard: true }), (x, y, z) => -(hypot((abs(x) - 4.6) / 1.15, (y - 9.3) / 1.2, (z - 0.5) / 0.95) - 1) * 0.9)),
    ...both((s) => path('tooth', [[s * 1.15, 2.7, 8.3], [s * 1.2, 1.5, 8.5]], 0.36, 0.14, H)),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'eye') return hypot(x + 0.3 - Math.sign(x) * 2.75, y - 6.4) < 0.36 && q.nz > 0.1 ? 0xd8d0c0 : hypot(abs(x) - 2.7, y - 6) < 0.8 ? 0x0c0808 : 0x4a2410;
    if (tag === 'rim') return fur(q, 0.34);
    if (tag === 'lid') return fur(q, -0.08);
    if (tag === 'bag') return fur(q, -0.16);
    if (tag === 'nose') return y > 4.9 && abs(x) < 0.7 ? PAD[4] : hypot(abs(x) - 0.72, y - 4.5) < 0.34 && q.nz > 0.3 ? PAD[0] : PAD[2];
    if (tag === 'tooth') return CREAM[4];
    if (tag === 'ear') return q.nz > 0.1 && hypot(abs(x) - 4.6, y - 9.2) < 1.2 ? toneAt(GREY, lit(q, -0.24)) : fur(q, 0.05);
    if (q.ny < -0.6 && y < 3 && z > 4) return 0x2a1210;
    const old = clamp01((z - 4.4) / 2.4) * (tag === 'snout' || tag === 'upper' ? 1 : 0.5);
    if (old > 0.3 + 0.5 * vnoise(x * 1.6, y * 1.6, z * 0.7, 929)) return fur(q, 0.02, GREY, z);
    return fur(q, tag === 'snout' ? 0.08 : 0);
  },
});
const jaw = () => ({
  K: 2.5, box: [-3.2, 3.2, -1.4, 3.4, -0.4, 9.6], pivot: HEAD.jaw, blend: 0.8, core: FUR[0],
  shapes: [loft('skin', 'z', [[0.4, 0, 1.4, 2.7, 1, 1.5], [3.6, 0, 1.4, 2.3, 0.9, 1.5], [6.6, 0, 1.6, 1.8, 0.7, 1.3], [8.8, 0, 1.9, 1.1, 0.5, 0.9]]), ell('tongue', [0, 2, 5.6], [1, 0.5, 2.8], H), ...both((s) => path('tooth', [[s * 1, 2, 8], [s * 1.05, 3, 8.1]], 0.32, 0.13, H))],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'tongue' ? toneAt(ROSE, lit(q, 0)) : q.tag === 'tooth' ? CREAM[4] : q.ny > 0.6 && abs(q.x) < 1.8 ? 0x2a1210 : q.z > 4.8 - vnoise(q.x, q.y, q.z, 931) * 2 ? fur(q, 0, GREY, q.z) : fur(q)),
});
/** It is too small for him, and it is kept on with elastic. */
const fez = () => ({
  K: 2.5, box: [-3.2, 3.2, -1, 5.6, -3.2, 3.2], blend: 0.1, core: SCARLET[0],
  shapes: [lathe('fez', [0, 4.4, 0], [[0, 1.7], [0.3, 2], [4.4, 2.75], [5, 2.75]]), hoop('band', [0, 0, 0], 2.7, 0.32, 'y', { h: 1.6, hard: true }), ell('knob', [0, 4.6, 0], [0.45, 0.35, 0.45], H), path('cord', [[0, 4.7, 0], [1.2, 4.75, 0.6], [2.2, 4.3, 1.1]], 0.24, 0.24, H)],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'band' ? gilt(q, -0.04) : q.tag === 'fez' ? wool(SCARLET, q, vnoise(q.x, q.y, q.z, 933) > 0.72 ? -0.1 : 0.08) : silk(q, 0.1)),
});
export const TASSEL = [2.3, 4.2, 1.15];
const tasselP = () => ({
  K: 2.5, box: [-1, 1, -4, 0.6, -1, 1], blend: 0.1, core: 0x121018,
  shapes: [path('cord', [[0, 0.2, 0], [0, -1, 0]], 0.2, 0.22, H), ell('knob', [0, -1.1, 0], [0.55, 0.5, 0.55], H), lathe('fall', [0, -1.3, 0], [[0, 0.45], [0.8, 0.62], [2.4, 0.8]])],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'knob' ? gilt(q) : silk(q, sin(atan2(q.x, q.z) * 7) > 0.2 ? 0.2 : 0)),
});
/** Through his nose, and it hangs over his lip. */
const ring = () => ({
  K: 3, box: [-1.7, 1.7, -2.8, 0.6, -0.9, 0.9], blend: 0.1, core: GILT[0],
  shapes: [hoop('ring', [0, -1.1, 0], 1.2, 0.32, 'z', H)], paint: (q) => (q.d > 0 ? 0 : gilt(q, 0.04)),
});
/** Two links of it, and there are seven such. */
export const LINK = 2.5;
const link = () => ({
  K: 3, box: [-0.9, 0.9, -2.9, 0.5, -0.9, 0.9], blend: 0.1, core: 0x1c1c22,
  shapes: [0, 1].map((i) => { const c = -0.62 - i * 1.25; return { tag: 'link', hard: true, d: (x, y, z) => { const [u, w] = i ? [z, x] : [x, z]; const v = y - c; return hypot(hypot(u, max(0, abs(v) - 0.36)) - 0.46, w) - 0.22; } }; }),
  paint: (q) => (q.d > 0 ? 0 : iron(q, vnoise(q.x * 2, q.y * 2, q.z * 2, 935) > 0.7 ? -0.14 : 0.12)),
});

/* ------------------------------ his arms and legs ------------------------------ */

const arm = (s) => () => ({
  K: 1.75, box: [-5, 5, -10.8, 4, -5, 5], blend: 1.2, core: FUR[0],
  shapes: [worked(ell('fur', [s * 0.3, -0.8, 0], [3.9, 4.2, 4.1]), shag(0.5)), worked(loft('fur', 'y', [[-9.6, 0, 0, 2.7, 2.9, 3], [-6, 0, 0, 3.1, 3.2, 3.5], [-2, s * 0.2, 0, 3.6, 3.7, 3.9], [1, 0, 0, 3, 3.2, 3.4]]), shag(0.6))],
  paint: (q) => (q.d > 0 ? 0 : fur(q)),
});
const fore = (s) => () => ({
  K: 1.75, box: [-4.6, 4.6, -10.8, 2.8, -5.4, 4.6], blend: 1, core: FUR[0],
  shapes: [worked(loft('fur', 'y', [[-9.8, 0, 0, 2.5, 2.3, 2.5], [-7, 0, -0.1, 3, 2.7, 3.2], [-3, 0, -0.1, 3.3, 3.1, 3.7], [0, 0, 0, 2.9, 3, 3.1], [1.8, 0, 0, 2.2, 2.4, 2.4]]), shag(0.8)),
    // (The one arm has a cuff on it, from a shirt he has not got.)
    ...(s < 0 ? [hoop('cuff', [0, -8.4, 0], 2.9, 0.62, 'y', { h: 2, hard: true }), ell('stud', [-3.5, -8.4, 0], [0.5, 0.6, 0.6], H)] : [])],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'cuff' ? wool(CREAM, q, -0.1) : q.tag === 'stud' ? gilt(q) : fur(q, q.y < -7 ? -0.08 : 0)),
});
/** A paw: the pads of it behind (so that they are under when it comes down), and five claws as long as your fingers. */
export const PAW = { claw: -6.4, out: 1.2 };
const hand = () => () => ({
  K: 2.1, box: [-4, 4, -7.2, 2.6, -3.8, 3.4], blend: 0.9, core: FUR[0],
  shapes: [
    worked(ell('fur', [0, -0.9, 0], [3.1, 3.1, 2.2]), shag(0.3, 0.6)), ell('pad', [0, -1.4, -1.5], [2.1, 1.5, 0.85], H),
    ...[-2.3, -1.15, 0, 1.15, 2.3].flatMap((x, i) => { const y = -3.1 + 0.16 * (i - 2) ** 2; return [ell('fur', [x, y, 0], [0.86, 1.2, 1.25]), ell('pad', [x, y - 0.5, -1.05], [0.5, 0.55, 0.45], H), claw([x, y - 0.8, 0.5], [x * 1.12, PAW.claw + 0.16 * (i - 2) ** 2, -1.1], 0.48)]; }),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'pad' ? toneAt(PAD, lit(q, 0.1)) : q.tag === 'claw' ? toneAt(CLAW, lit(q, -0.1 + 0.07 * (-q.y - 3))) : fur(q, -0.1)),
});
const thigh = (s) => () => ({
  K: 1.7, box: [-5.6, 5.6, -9.6, 3.4, -5.4, 5.6], blend: 1.2, core: FUR[0],
  shapes: [worked(loft('fur', 'y', [[-8.6, s * 0.2, 0.2, 3.2, 3.4, 3.2], [-5, s * 0.5, 0.3, 4.1, 4.2, 3.9], [-1, s * 0.3, 0, 4.4, 4.5, 4.5], [2, 0, 0, 3.6, 3.8, 4]]), shag(0.6))],
  paint: (q) => (q.d > 0 ? 0 : fur(q)),
});
const shin = (s) => () => ({
  K: 1.75, box: [-4.4, 4.4, -7.6, 2.8, -4.6, 4.4], blend: 1, core: FUR[0],
  shapes: [worked(loft('fur', 'y', [[-6.8, 0, -0.1, 2.6, 2.5, 2.7], [-4, s * 0.1, -0.2, 2.9, 2.7, 3.3], [-1, s * 0.1, 0, 3.1, 3.1, 3.1], [1.8, 0, 0.1, 2.5, 2.7, 2.5]]), shag(0.7))],
  paint: (q) => (q.d > 0 ? 0 : fur(q, q.y < -4.6 ? -0.08 : 0)),
});
/** Flat on the floor, as his are and a dog's are not. */
const foot = (s) => () => ({
  K: 2, box: [-4, 4, -2.8, 2.4, -3.6, 9], blend: 0.9, core: FUR[0],
  shapes: [
    worked(loft('fur', 'z', [[-2.8, 0, -1.3, 1.9, 1.6, 1.4], [-1, 0, -0.7, 2.6, 2.3, 2], [2, s * 0.1, -1, 2.9, 2, 1.75], [4.6, s * 0.2, -1.3, 3.1, 1.5, 1.45], [5.8, s * 0.2, -1.5, 2.7, 1, 1.2]]), shag(0.25, 0.6)),
    ...[-2.3, -1.15, 0, 1.15, 2.3].flatMap((x, i) => { const z = 5.7 - 0.2 * (i - 2) ** 2; return [ell('fur', [s * 0.2 + x, -1.6, z], [0.85, 1, 1.15]), claw([s * 0.2 + x, -1.45, z + 0.7], [s * 0.2 + x * 1.1, -2.45, z + 2.7], 0.44)]; }),
  ],
  paint: (q) => (q.d > 0 || q.y < -2.8 ? 0 : q.tag === 'claw' ? toneAt(CLAW, lit(q, 0)) : q.ny < -0.8 ? PAD[1] : fur(q, -0.1, FUR, q.z)),
});

let form = null;
export function bearForm() {
  return (form ||= joinForms([], U, [
    ['chest', () => carveForm(chest())], ['hips', () => carveForm(hips())], ['head', () => carveForm(head())], ['jaw', () => carveForm(jaw())], ['fez', () => carveForm(fez())], ['tassel', () => carveForm(tasselP())],
    ['ring', () => carveForm(ring())], ['link', () => carveForm(link())],
    ...[['R', 1], ['L', -1]].flatMap(([k, s]) => [[`arm${k}`, () => carveForm(arm(s)())], [`fore${k}`, () => carveForm(fore(s)())], [`hand${k}`, () => carveForm(hand(s)())], [`thigh${k}`, () => carveForm(thigh(s)())], [`shin${k}`, () => carveForm(shin(s)())], [`foot${k}`, () => carveForm(foot(s)())]]),
  ]));
}
