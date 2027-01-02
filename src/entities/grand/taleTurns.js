import { carveForm, ell, path, slab, toneAt, web } from '../giantForm.js';
import { greedyGeometry } from '../greedyMesh.js';
import { GLOW } from '../piratePaint.js';

/**
 * What the Unwritten Tale's weapons call off the page (src/systems/storybookProcs.js, drawn by src/engine/risers.js): a leaf
 * lying flat and the same leaf folded shut, a white rook, the squares it holds, a paper crane, a drop of ink and a full
 * stop. Each stands on y = 0, 0.1 m to a unit, and faces +z.
 */
const U = 0.1;
const carve = (K, box, shapes, paint, core = 0x6a624e) => () => {
  const m = carveForm({ K, box, shapes, paint: (q) => (q.d > 0 ? 0 : paint(q)), core, blend: 0.6 });
  return greedyGeometry(m.M, U / K, m.ox, m.oy, m.oz, 1, true);
};
const PAPER = [0x6e6650, 0x8e8670, 0xaca48e, 0xc6bea8, 0xdcd6c4], BONE = [0x6c6450, 0x908872, 0xb4ac94, 0xd0c8b2, 0xe6e0d0], WET = [0x07080c, 0x10121c, 0x1a1e30, 0x2c3450];
const shaded = (ramp, q, more = 0) => toneAt(ramp, 0.5 + q.ny * 0.24 + q.nx * 0.12 + q.nz * 0.1 - q.crease * 0.3 + more);
/** Lines of writing on a page, `u` across it and `v` up. */
const written = (u, v) => ((v % 2.4) + 2.4) % 2.4 < 0.85 && Math.sin(u * 1.7 + Math.floor(v / 2.4) * 2.3) + Math.sin(u * 0.63 + Math.floor(v / 2.4)) > -0.7;
const ink = (q) => (q.nx < -0.35 && q.ny > 0.66 ? 0xb8c8f8 : shaded(WET, q));

/** One square of the board, ruled round a little inside its edge. */
const square = (face, rim) => carve(1.6, [-5, 5, 0, 1, -5, 5], [slab('square', [0, 0.4, 0], [4.5, 0.32, 4.5], 0.1)], (q) => { const e = 4.5 - Math.max(Math.abs(q.x), Math.abs(q.z)); return e > 0.7 && e < 1.3 ? rim : face; });

export const PAGES = {
  white: square(0xc6bea8, 0x8a2420),
  red: square(0x8a2420, 0xc6bea8),
  // Creased down the middle already, and lying where the foe is standing.
  leaf: carve(1.4, [-15, 15, 0, 2, -12, 12], [slab('page', [0, 0.7, 0], [13.6, 0.5, 10.6], 0.1)], (q) => {
    const e = Math.min(13.6 - Math.abs(q.x), 10.6 - Math.abs(q.z));
    return e < 0.9 ? PAPER[4] : Math.abs(q.x) < 0.5 ? PAPER[0] : e > 2 && written(q.z, q.x) ? 0x3c3842 : PAPER[3];
  }),
  // Shut: one fold, standing up on its two edges, the corner of it turned over.
  shut: carve(1.4, [-7, 7, 0, 27, -12, 12], [
    web('page', [-4.6, 0.4, -10.6], [-0.5, 24, -10.6], [-4.6, 0.4, 10.6], [-0.5, 24, 10.6], 0.6, { dip: 0 }), web('page', [4.6, 0.4, -10.6], [0.5, 24, -10.6], [4.6, 0.4, 10.6], [0.5, 24, 10.6], 0.6, { dip: 0 }),
  ], (q) => {
    const e = Math.min(10.6 - Math.abs(q.z), q.y - 0.4);
    return q.y > 23 || e < 0.9 ? PAPER[4] : q.y + q.z > 27 ? PAPER[4] : q.y + q.z > 26 ? PAPER[0] : e > 2 && q.y < 21.6 && written(q.z, q.y) ? 0x3c3842 : shaded(PAPER, q, q.x > 0 ? 0.1 : -0.06);
  }),
  rook: carve(2, [-7, 7, 0, 21, -7, 7], [
    path('foot', [[0, 1.2, 0], [0, 1.4, 0]], 5.6, 5.6, { hard: true }), ell('foot', [0, 3.4, 0], [4.8, 1.6, 4.8]), path('body', [[0, 4, 0], [0, 13.4, 0]], 3.9, 2.7), ell('ring', [0, 13.6, 0], [4.1, 0.9, 4.1], { hard: true }),
    ...Array.from({ length: 6 }, (_, i) => { const a = (i / 6) * Math.PI * 2; return slab('tooth', [Math.sin(a) * 3.3, 16.9, Math.cos(a) * 3.3], [1.1, 2.5, 1.1], 0.3, { rot: [0, a, 0] }); }), ell('ring', [0, 15, 0], [4, 1.3, 4]),
  ], (q) => (q.tag === 'ring' && Math.abs(q.y - 13.6) < 0.35 ? 0x9c2420 : q.y < 0.9 ? 0x6c1a1c : Math.hypot(q.x, q.z) < 2.3 && q.y > 15.6 ? BONE[0] : shaded(BONE, q)), 0x6c6450),
  crane: carve(2.6, [-11, 11, 0, 10, -9, 10], [
    web('wing', [-0.4, 3.6, 2.6], [-10.4, 8, -0.6], [-0.4, 3.6, -2.8], [-10.4, 7.4, -1.4], 0.36, { dip: 0 }), web('wing', [0.4, 3.6, 2.6], [10.4, 8, -0.6], [0.4, 3.6, -2.8], [10.4, 7.4, -1.4], 0.36, { dip: 0 }),
    path('body', [[0, 3.4, -3], [0, 2.7, 0], [0, 3.4, 3]], 0.7, 0.7), ell('body', [0, 3, 0], [1.1, 1.6, 2.8]), path('neck', [[0, 3.2, 2.4], [0, 7.6, 6.8]], 0.9, 0.5), path('beak', [[0, 7.6, 6.8], [0, 6.3, 9.2]], 0.6, 0.2), path('tail', [[0, 3.2, -2.4], [0, 7.4, -7.8]], 0.9, 0.25),
  ], (q) => (q.tag === 'beak' ? WET[1] : q.tag === 'neck' && q.y > 7.1 ? 0x9c2420 : q.tag === 'wing' && Math.abs(q.z + Math.abs(q.x) * 0.09) < 0.3 ? PAPER[1] : q.tag === 'wing' && Math.abs(q.x) > 7.8 ? WET[2] : shaded(PAPER, q, q.z > 0 ? 0.16 : 0))),
  drop: carve(3, [-2, 2, 0, 6, -2, 2], [ell('ink', [0, 1.7, 0], [1.6, 1.6, 1.6]), path('ink', [[0, 2.2, 0], [0, 5.4, 0]], 1.1, 0.15)], ink, WET[0]),
  // The end of it.
  stop: carve(2.2, [-7, 7, 0, 13, -7, 7], [ell('ink', [0, 6.3, 0], [6, 6, 6])], (q) => (q.nx < -0.38 && q.ny > 0.6 ? 0xe8f0ff : q.ny < -0.3 && q.ny > -0.55 ? 0x3a62d0 | GLOW : ink(q)), WET[0]),
};
