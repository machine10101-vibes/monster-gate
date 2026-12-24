import { GRAND_MOBS } from '../../../data/grandBosses.js';
import { makeCritter } from '../critter.js';
import { ALL, feet } from '../manyLegs.js';
import { buildCogmite, miteBody } from '../miteForm.js';
import { LOOKS, edge, rise, scatter } from '../looks.js';

/** The Cogmite of the Starfall Orrery (src/data/grandBestiary.js): it runs in low, gathers itself, and snaps. */
const L = LOOKS.brass;
const { sin, cos, abs, max, min } = Math;
const FRONT = [0, 1];
const BACK = [4, 5, 6, 7];

const motion = miteBody({
  scale: GRAND_MOBS.cogmite.scale,
  // `cut`: how far its cutters stand open. `hx`: its head, down above 0. `hy`: round to its left.
  joints: [['cut', 'cutL', 'y', 1], ['cut', 'cutR', 'y', -1], ['hx', 'head', 'x', 1], ['hy', 'head', 'y', 1]],
  stand: { up: -0.02, cut: 0.12 },
  walk: { stride: 0.42, lift: 0.17, wide: 1, bob: 0.03, roll: 0.04, twist: 0.04, fast: 30 },
  bite: [
    [-0.55, null],
    // Back on its haunches with its front feet off the floor and both cutters wide.
    [-0.2, { up: 0.12, fwd: -0.24, pitch: -0.36, cut: 0.75, hx: 0.12, ...feet(FRONT, { up: 0.42, out: 0.1, fwd: 0.05 }), ...feet(BACK, { fwd: -0.08 }) }],
    [-0.06, { up: 0.16, fwd: -0.3, pitch: -0.44, cut: 0.9, hx: 0.16, ...feet(FRONT, { up: 0.5, out: 0.14, fwd: 0.02 }), ...feet(BACK, { fwd: -0.08 }) }],
    [0, { up: -0.06, fwd: 0.42, pitch: 0.16, cut: -0.24, hx: -0.12, ...feet(FRONT, { fwd: 0.32, out: 0.1 }) }, 'in'],
    // And turns what it has.
    [0.15, { up: -0.08, fwd: 0.36, pitch: 0.14, roll: 0.24, cut: -0.24, hx: -0.1, hy: 0.24, ...feet(FRONT, { fwd: 0.32, out: 0.1 }) }, 'out'],
    [0.3, { up: -0.06, fwd: 0.28, pitch: 0.1, roll: -0.16, cut: -0.18, hx: -0.06, hy: -0.18, ...feet(FRONT, { fwd: 0.26, out: 0.06 }) }],
    [0.7, null],
  ],
  pounce: [
    [-0.55, null],
    // Flat to the floor, its feet drawn in under it; and off.
    [-0.28, { up: -0.2, fwd: -0.16, pitch: 0.08, gather: 0.3, cut: 0.5 }],
    [-0.12, { up: -0.24, fwd: -0.24, pitch: 0.1, gather: 0.36, cut: 0.6 }],
    [-0.03, { sink: 0.66, up: 0.05, fwd: 0.1, pitch: -0.3, gather: 0.12, cut: 0.95, hx: -0.1, ...feet(FRONT, { up: 0.3, fwd: 0.3, out: 0.1 }), ...feet(BACK, { up: -0.1, fwd: -0.3 }) }, 'out'],
    [0.05, { sink: 0.02, up: -0.08, fwd: 0.34, pitch: 0.3, cut: -0.24, hx: 0.1, ...feet(FRONT, { fwd: 0.24, out: 0.16 }) }, 'in'],
    [0.2, { up: -0.18, fwd: 0.2, pitch: 0.1, gather: -0.12, cut: -0.24 }, 'out'],
    [0.42, { up: -0.05, fwd: 0.05, cut: 0 }],
    [0.75, null],
  ],
  idle(T, t, i, still) {
    // It tries its cutters, twice, and looks one way and the other for something out of true.
    const u = (t * 0.4) % 1;
    T.cut += max(0, sin(u * 25.2)) * (u < 0.25 ? 0.34 : 0) * still;
    T.hy += sin(t * 0.8) * 0.2 * still + i.look * 0.3;
    T.hx += sin(t * 1.3) * 0.05;
    T.cut += (1 - still) * abs(sin(t * 9)) * 0.12;
  },
  extra(p, i, m) {
    const F = (m.works ||= { n: 0 });
    F.n += i.dt * (i.state === 'dead' ? max(0, 1 - i.t * 1.2) * 5 : 1.2 + min(1, i.gait) * 4 + (i.at !== null && i.at < 0 ? 8 : 0));
    for (const w of p.wheels) w.g.rotation.x = F.n * w.by;
  },
  down: [
    [0, null],
    [0.3, { up: 0.1, cut: 0.8, pitch: -0.2, ...feet(ALL, { up: 0.1 }) }],
    [1, { up: 0, cut: 0.4, curl: 0.86, hx: 0.2 }],
  ],
  // Over on its back, with its wheels running down.
  roll: [3.05, 1.0],
});

export default makeCritter('cogmite', {
  look: L,
  build: buildCogmite,
  height: 1.5,
  flare: [0.4, 0.28, 0.08],
  pose: motion.pose,
  fall: motion.fall,
  live(m, i) {
    if (i.at !== null && i.at < 0) rise(m, L, i.point(0.8, 0.5), { rate: 14, r: 0.3, up: 1.2, size: 0.05, life: 0.4, key: 'whet' });
  },
  land: {
    bite(m, { g, point }) {
      const q = point(1.6, 0.45);
      scatter(g, q.x, q.y, q.z, [0xffffff, L.hi, L.hue], 9, 4, 0.06, 0.45, 8, 2);
    },
    pounce(m, { g, yaw, point }) {
      const q = point(1.4, 0.4);
      for (const s of [-1, 1]) edge(g, L, q.x + cos(yaw) * s * 0.2, q.y, q.z - sin(yaw) * s * 0.2, yaw + s * 0.3, 1.4, { sweep: s * 1.3, thick: 0.35, life: 0.18 });
      scatter(g, q.x, q.y, q.z, L.chips, 9, 4, 0.07, 0.6, 8, 2.4);
    },
  },
  tones: { wind: [1200, 0.3, 'square', 0.03, 600], bite: [2100, 0.04, 'square', 0.06, -1000], pounce: [560, 0.1, 'square', 0.06, -260], fall: [360, 0.5, 'triangle', 0.08, -260] },
});
