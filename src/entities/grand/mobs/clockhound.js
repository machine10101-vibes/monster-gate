import { GRAND_MOBS } from '../../../data/grandBosses.js';
import { makeCritter } from '../critter.js';
import { but, on, pointing, posesOf } from '../fourLegs.js';
import { LEGS, buildClockHound } from '../houndForm.js';
import { houndBody } from '../houndMove.js';
import { LOOKS, edge, rise, scatter } from '../looks.js';

/** The Clockwork Hound of the Starfall Orrery (src/data/grandBestiary.js): it crouches, winds back and springs, and it points when it has nothing to do. */
const L = LOOKS.brass;
const { sin, cos, max, min, tanh, PI } = Math;
const P = posesOf();
const [FL, FR, BL, BR] = ['fl', 'fr', 'bl', 'br'].map((id) => pointing(LEGS.find((l) => l.id === id)));
const STAND = P({ y: -0.4, nx: 0.06, tx: 0.5, tc: 0.16 });
const CROUCH = P({ y: -7.4, fwd: -3.4, x: 0.1, nx: 0.42, ns: 0.3, hx: -0.4, jaw: 0.1, tx: 0.75, tc: 0.1, fl: on(2.4, 0, 0.8), fr: on(1, 0, 0.8), bl: on(1, 0, 1), br: on(-0.6, 0, 1) });

const motion = houndBody({
  scale: GRAND_MOBS.clockhound.scale, stand: STAND,
  bite: [
    [-0.55, null],
    [-0.2, P({ y: -2.4, fwd: -4.4, x: -0.1, nx: -0.5, ns: 0.5, hx: 0.36, jaw: 0.5, tx: 0.8, tc: 0.2, fl: on(1.4, 0, 0.6), fr: on(-0.4, 0, 0.6), bl: on(-1, 0, 0.8), br: on(-2.4, 0, 0.8) })],
    [-0.06, P({ y: -2.8, fwd: -5, x: -0.12, nx: -0.56, ns: 0.56, hx: 0.36, jaw: 0.8, tx: 0.8, tc: 0.2, fl: on(1.4, 0, 0.6), fr: on(-0.4, 0, 0.6), bl: on(-1, 0, 0.8), br: on(-2.4, 0, 0.8) })],
    [0, P({ y: -3, fwd: 5, x: 0.12, nx: 0.9, hx: -0.72, jaw: 0, tx: 0.2, fl: on(5.4, 0, 0.6), fr: on(3, 0, 0.6), bl: on(-1, 0, 0.8, 0.4), br: on(-2.8, 0, 0.8, 0.5) }), 'in'],
    // It does not shake what it has: it turns its head a quarter round, as a key does.
    [0.16, P({ y: -3.4, fwd: 3.4, x: 0.1, nx: 0.7, hx: -0.5, hz: 0.7, jaw: 0, tx: 0.3, fl: on(5.4, 0, 0.6), fr: on(3, 0, 0.6), bl: on(-1, 0, 0.8), br: on(-2.8, 0, 0.8) }), 'out'],
    [0.4, P({ y: -2, fwd: 1, nx: 0.3, hx: -0.2, jaw: 0.2, tx: 0.4, fl: on(3, 0, 0.4), fr: on(1.4, 0, 0.4), bl: on(-0.6, 0, 0.5), br: on(-1.4, 0, 0.5) })],
    [0.72, null],
  ],
  pounce: [
    [-0.55, null],
    [-0.3, CROUCH],
    [-0.13, but(CROUCH, { y: -8.6, fwd: -5, tc: 0.2 })],
    [-0.04, P({ y: 1, fwd: 3, rear: 0.3, nx: 0.2, hx: -0.2, jaw: 0.8, tx: -0.1, up: 6, fl: FL(-1.5, -1.1, -1.3, -0.3), fr: FR(-1.2, -0.8, -1, -0.3), bl: BL(0.9, 1.0, 1.0, 0.8), br: BR(1.0, 1.1, 1.1, 0.8) }), 'out'],
    [0.02, P({ y: 0, fwd: 6, x: 0.2, nx: 0.6, hx: -0.5, jaw: 0.1, tx: 0, up: 5, fl: FL(-1.0, -1.1, -0.9, -0.3), fr: FR(-0.8, -0.9, -0.7, -0.3), bl: BL(1.1, 1.3, 1.2, 0.8), br: BR(1.2, 1.4, 1.3, 0.8) }), 'in'],
    [0.2, P({ y: -5, fwd: 3, x: 0.16, nx: 0.5, hx: -0.4, jaw: 0.1, tx: 0.6, fl: on(4, 0, 0.8), fr: on(2.4, 0, 0.8), bl: on(4, 0, 0.9), br: on(2.4, 0, 0.9) }), 'in'],
    [0.42, P({ y: -2.4, fwd: 0, nx: 0.2, hx: -0.1, jaw: 0.2, tx: 0.5, fl: on(2, 0, 0.5), fr: on(1, 0, 0.5), bl: on(2, 0, 0.5), br: on(1, 0, 0.5) })],
    [0.75, null],
  ],
  walk: { duty: 0.6, lift: 3.4, bob: 0.3, roll: 0.02, nod: 0.05, trot: true },
  idle(T, t, g) {
    // Its tail beats the half second. Now and then it stops dead and points.
    T.ty += tanh(sin(t * PI * 2) * 2.4) * 0.16;
    const s = min(1, max(0, sin(t * 0.41) - 0.5) * 5) * (1 - g);
    if (s <= 0) return;
    T.nx += s * 0.4;
    T.hx -= s * 0.36;
    T.tx += s * 0.3;
    T.tc -= s * 0.16;
    T.fwd += s * 0.8;
    T.fl = { ...on(1.6 * s, 4.4 * s, 0) };
  },
  extra(p, T, i, m) {
    const F = (m.works ||= { n: 0 });
    F.n += i.dt * (i.state === 'dead' ? max(0, 1 - i.t * 1.4) * 4 : 1.1 + i.gait * 4 + (i.at !== null && i.at < 0 ? 7 : 0));
    // The key goes round by quarters, and faster as it is about to spring.
    const q = Math.floor(F.n) + min(1, (F.n % 1) * 2.4);
    p.key.rotation.y = q * (PI / 4);
    for (const w of p.cogs) w.g.rotation.x = F.n * w.turn * 1.4;
    const b = i.state === 'dead' ? 0 : sin(i.t * (2.2 + i.gait * 4));
    p.lung.scale.set(1 + b * 0.1, 1 + b * 0.07, 1 - b * 0.12);
  },
});

export default makeCritter('clockhound', {
  look: L,
  build: buildClockHound,
  height: 2.05,
  flare: [0.4, 0.28, 0.08],
  pose: motion.pose,
  fall: motion.fall,
  live(m, i) {
    if (i.at !== null && i.at < 0) rise(m, L, i.point(0.1, 1.3), { rate: 12, r: 0.25, up: 1.4, size: 0.06, life: 0.5, key: 'wound' });
  },
  land: {
    bite(m, { g, point }) {
      const q = point(1.5, 1.0);
      scatter(g, q.x, q.y, q.z, L.chips, 7, 3.4, 0.07, 0.5, 8, 2);
    },
    pounce(m, { g, yaw, point }) {
      const q = point(1.2, 0.5);
      for (const s of [-1, 1]) edge(g, L, q.x + cos(yaw) * s * 0.2, q.y + 0.2, q.z - sin(yaw) * s * 0.2, yaw + s * 0.3, 1.6, { sweep: s * 1.3, thick: 0.4, life: 0.2 });
      scatter(g, q.x, q.y, q.z, L.chips, 10, 4, 0.08, 0.6, 8, 2.4);
    },
  },
  tones: { wind: [880, 0.4, 'square', 0.03, 500], bite: [1700, 0.05, 'square', 0.06, -900], pounce: [420, 0.12, 'square', 0.07, -240], fall: [300, 0.5, 'triangle', 0.08, -220] },
});
