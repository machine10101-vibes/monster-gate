import { GRAND_MOBS } from '../../../data/grandBosses.js';
import { makeCritter } from '../critter.js';
import { but, on, pointing, posesOf } from '../fourLegs.js';
import { LEGS, buildKennelHound } from '../houndForm.js';
import { houndBody } from '../houndMove.js';
import { LOOKS, drip, edge, scatter } from '../looks.js';

/** The Kennel Hound of Castle Sangrave (src/data/grandBestiary.js): head below its shoulders, always; it flattens itself and comes in low. */
const L = LOOKS.blood;
const { sin, cos } = Math;
const P = posesOf();
const [FL, FR, BL, BR] = ['fl', 'fr', 'bl', 'br'].map((id) => pointing(LEGS.find((l) => l.id === id)));
const STAND = P({ y: -2.2, x: 0.05, nx: 0.95, ns: 0.16, hx: -0.72, jaw: 0.12, tx: -0.12, tc: 0.05, fl: on(1, 0, 0.5), fr: on(-0.6, 0, 0.5), bl: on(0.6, 0, 0.5), br: on(-0.8, 0, 0.5) });
const FLAT = P({ y: -9, fwd: -3, x: 0.04, nx: 1.2, ns: 0.3, hx: -1.0, jaw: 0.3, tx: 0.2, tc: 0.02, fl: on(4.6, 0, 1.6), fr: on(3, 0, 1.6), bl: on(1.6, 0, 1.6), br: on(0, 0, 1.6) });

const motion = houndBody({
  scale: GRAND_MOBS.kennelhound.scale, stand: STAND,
  bite: [
    [-0.55, null],
    [-0.2, P({ y: -4.6, fwd: -4.6, x: 0.02, z: 0.1, nx: 0.9, ny: 0.5, ns: 0.6, hx: -0.8, hy: -0.4, hz: -0.4, jaw: 0.7, tx: -0.3, fl: on(2, 0, 1.2), fr: on(0, 0, 1.2), bl: on(-1, 0, 1.2), br: on(-2.4, 0, 1.2) })],
    [-0.06, P({ y: -5, fwd: -5.4, x: 0.02, z: 0.14, nx: 0.9, ny: 0.56, ns: 0.66, hx: -0.8, hy: -0.4, hz: -0.5, jaw: 0.95, tx: -0.3, fl: on(2, 0, 1.2), fr: on(0, 0, 1.2), bl: on(-1, 0, 1.2), br: on(-2.4, 0, 1.2) })],
    [0, P({ y: -3.6, fwd: 5.4, x: 0.04, nx: 0.86, hx: -0.8, hz: 0.24, jaw: 0, tx: 0.1, fl: on(6, 0, 0.8), fr: on(3, 0, 0.8), bl: on(-1, 0, 0.8, 0.4), br: on(-3, 0, 0.8, 0.5) }), 'in'],
    // And it worries at whatever it has.
    [0.09, P({ y: -4.6, fwd: 3, x: 0.08, z: -0.08, nx: 0.9, ny: 0.5, hx: -0.6, hy: 0.4, hz: 0.5, jaw: 0, tx: 0.2, fl: on(6, 0, 0.8), fr: on(3, 0, 0.8), bl: on(-1, 0, 0.8), br: on(-3, 0, 0.8) }), 'out'],
    [0.2, P({ y: -4.8, fwd: 2, x: 0.08, z: 0.08, nx: 0.9, ny: -0.5, hx: -0.6, hy: -0.4, hz: -0.5, jaw: 0, tx: 0.2, fl: on(6, 0, 0.8), fr: on(3, 0, 0.8), bl: on(-1, 0, 0.8), br: on(-3, 0, 0.8) })],
    [0.31, P({ y: -4.6, fwd: 1, x: 0.08, z: -0.05, nx: 0.9, ny: 0.4, hx: -0.6, hy: 0.3, hz: 0.4, jaw: 0.1, tx: 0.2, fl: on(5, 0, 0.8), fr: on(2, 0, 0.8), bl: on(-1, 0, 0.8), br: on(-2, 0, 0.8) })],
    [0.75, null],
  ],
  pounce: [
    [-0.55, null],
    [-0.26, FLAT],
    [-0.13, but(FLAT, { y: -10, fwd: -4.4, tx: 0.3 })],
    // Long and low, not high: under the shield.
    [-0.03, P({ y: -3, fwd: 4, rear: 0.06, nx: 0.8, hx: -0.8, jaw: 1, tx: 0.4, up: 2.2, fl: FL(-1.5, -1.3, -1.4, -0.4, 0.15), fr: FR(-1.4, -1.1, -1.2, -0.4, 0.15), bl: BL(1.2, 1.3, 1.4, 0.9), br: BR(1.3, 1.4, 1.4, 0.9) }), 'out'],
    [0.02, P({ y: -3, fwd: 7, z: 0.2, nx: 0.8, hx: -0.8, hz: 0.6, jaw: 0, tx: 0.3, up: 1.6, fl: FL(-1.3, -1.4, -1.2, -0.4, 0.2), fr: FR(-1.1, -1.2, -1, -0.4, 0.2), bl: BL(1.2, 1.4, 1.3, 0.8), br: BR(1.3, 1.5, 1.4, 0.8) }), 'in'],
    [0.2, P({ y: -7, fwd: 3, x: 0.1, z: -0.12, nx: 0.8, ny: -0.4, hx: -0.6, hz: -0.5, jaw: 0, tx: 0.3, fl: on(5, 0, 1.4), fr: on(3, 0, 1.4), bl: on(4, 0, 1.4), br: on(2, 0, 1.4) }), 'in'],
    [0.4, P({ y: -4.6, fwd: 0, x: 0.06, nx: 0.9, ny: 0.24, hx: -0.7, jaw: 0.2, tx: 0, fl: on(2, 0, 0.8), fr: on(0, 0, 0.8), bl: on(2, 0, 0.8), br: on(0, 0, 0.8) })],
    [0.75, null],
  ],
  walk: { duty: 0.66, lift: 3, bob: 0.25, roll: 0.05, nod: 0.05 },
  run: { bound: 2.4, lift: 5 },
  idle(T, t, g) {
    // It pants, and weaves its head, and never takes it off you.
    T.jaw += (0.16 + sin(t * 9) * 0.07) * (1 - g * 0.5);
    const w = sin(t * 0.8) * (1 - g);
    T.ny += w * 0.34;
    T.hy -= w * 0.36;
    T.side += w * 0.7;
    T.ty += sin(t * 1.7) * 0.12;
  },
  extra(p, T, i) {
    // The end of its chain, hanging down whatever its neck does.
    const { t } = i;
    const lean = T.x - T.rear + T.nx * 0.5;
    const swing = i.state === 'dead' ? 0 : sin(t * 3.1) * 0.08 + i.gait * sin(i.c * 2) * 0.22;
    p.chain.forEach((c, k) => c.rotation.set((k ? 0 : -lean) + swing * (1 + k * 0.4) + i.gait * 0.18, 0, sin(t * 2.3 - k) * 0.06));
  },
});

export default makeCritter('kennelhound', {
  look: L,
  build: buildKennelHound,
  height: 1.85,
  flare: [0.3, 0.02, 0.04],
  pose: motion.pose,
  fall: motion.fall,
  live(m, i) {
    if (i.state !== 'dead') drip(m, L, i.point(1.3, 0.8), { rate: i.at !== null && i.at < 0 ? 9 : 2.5 });
  },
  land: {
    bite(m, { g, yaw, point }) {
      const q = point(1.5, 0.75);
      for (const s of [-1, 1]) edge(g, L, q.x, q.y + s * 0.16, q.z, yaw, 1, { sweep: s * 1.4, thick: 0.35, life: 0.18 });
      scatter(g, q.x, q.y, q.z, L.chips, 7, 3, 0.07, 0.6, 9, 2);
    },
    pounce(m, { g, yaw, point }) {
      const q = point(1.3, 0.6);
      for (const s of [-1, 1]) edge(g, L, q.x + cos(yaw) * s * 0.2, q.y, q.z - sin(yaw) * s * 0.2, yaw + s * 0.25, 1.7, { sweep: s * 1.2, thick: 0.45, life: 0.22 });
      scatter(g, q.x, q.y, q.z, L.chips, 11, 3.6, 0.08, 0.6, 9, 2.4);
    },
  },
  tones: { wind: [92, 0.45, 'sawtooth', 0.07, 26], bite: [210, 0.08, 'sawtooth', 0.08, -110], pounce: [150, 0.16, 'sawtooth', 0.1, -70], fall: [240, 0.6, 'sawtooth', 0.05, -160] },
});
