import { GRAND_BOSSES, GRAND_KITS } from '../../../data/grandBosses.js';
import { monsterEvents } from '../../monsterDice.js';
import { makeGrand } from '../brain.js';
import { LEGS, buildBrassBull } from '../bullForm.js';
import { but, fourBody, free, on, pointing, posesOf } from '../fourLegs.js';
import { LOOKS, beam, boom, edge, gather, hoop, lane, later, rise, scatter, thud, tone } from '../looks.js';

/**
 * Korvaus, the Brass Bull, who was cast to turn the largest wheel in the Starfall Orrery and has not been told that it
 * has stopped (src/data/grandBosses.js). He gores what is in front of him and kicks what is behind; he comes down the hall
 * at whoever stands off; he rears and brings the floor up in a ring; and when the whistles on his back begin to scream
 * the boiler is about to blow, and it blows out of his mouth.
 */
const B = GRAND_BOSSES.brassbull;
const L = LOOKS.brass;
const STEAM = LOOKS.steam;
const { sin, cos, max, min } = Math;

/** `heat` is how hard the boiler is driven: the needles climb, the whistles shake and the wheels run away with it. */
const P = posesOf({ heat: 0 });
const [FL, FR, BL, BR] = ['fl', 'fr', 'bl', 'br'].map((id) => pointing(LEGS.find((l) => l.id === id)));
/** Squarely on his feet with his head down a little and to the front. */
const STAND = P({ nx: 0.12, hx: 0.02, tx: 0.06 });

const LOW = P({ y: -2, fwd: -3, x: 0.08, nx: 0.5, hx: 0.18, tx: -0.5, tc: 0.12, heat: 0.4, fl: on(3, 0, 1.5), bl: on(-3), br: on(1) });
const moves = {
  // His head goes down and aside to his right; the horns come through low from there and up.
  gore: {
    rows: [
      [-0.8, null],
      [-0.46, P({ y: -3, fwd: -5, x: 0.1, turn: -0.22, z: 0.05, nx: 0.42, ny: -0.42, hx: 0.3, hy: -0.4, hz: -0.42, tx: -0.2, ty: 0.3, fl: on(2, 0, 2), fr: on(-3, 0, 2), bl: on(1), br: on(-4), heat: 0.2 })],
      [-0.14, P({ y: -4.4, fwd: -7, x: 0.12, turn: -0.28, z: 0.07, nx: 0.5, ny: -0.5, hx: 0.34, hy: -0.46, hz: -0.5, tx: -0.3, ty: 0.4, fl: on(2, 0, 2), fr: on(-3, 0, 2), bl: on(1), br: on(-4), heat: 0.3 })],
      [0, P({ y: -4, fwd: 11, x: 0.14, turn: 0.06, nx: 0.56, ny: 0.02, hx: 0.02, hz: 0.12, tx: -0.7, fl: on(14, 0, 2), fr: on(8, 0, 2), bl: on(6, 0, 0, 0.2), br: on(10), heat: 0.3 }), 'in'],
      [0.13, P({ y: 2, fwd: 14, x: -0.17, turn: 0.2, z: -0.05, nx: -0.42, ny: 0.26, hx: -0.5, hy: 0.2, hz: 0.4, jaw: 0.2, tx: -0.3, fl: on(14, 0, 2), fr: on(8, 0, 2), bl: on(6, 0, 0, 0.3), br: on(10), heat: 0.2 }), 'out'],
      [0.36, P({ y: 1, fwd: 12, x: -0.12, turn: 0.18, z: -0.04, nx: -0.3, ny: 0.24, hx: -0.4, hy: 0.16, hz: 0.34, jaw: 0.14, fl: on(14, 0, 2), fr: on(8, 0, 2), bl: on(6), br: on(10) })],
      [0.8, null],
    ],
    strike(m, { g, yaw, marks: [q], point, shake }) {
      const at = point(2, 0.5);
      boom(g, L, q.x, q.y, q.z, q.r, { k: 0.8 });
      // Two horns, two bright hooks going up.
      for (const s of [-1, 1]) {
        const p = point(2.2, 0.3, s * 0.8);
        const r = point(2.7, 2.6, s * 1.1);
        later(g, 0.02, () => beam(g, L, p, r, 0.7, 0.26));
      }
      edge(g, L, at.x, at.y, at.z, yaw, 5.2, { sweep: 1.7, thick: 1.4, life: 0.24 });
      thud(g, 48, 260, 0.2);
      shake(0.5);
    },
  },
  // He paws the floor, once, twice; and then he is at the other end of the hall.
  bullrush: {
    carry: [-0.1, 0.4],
    rows: [
      [-1.1, null],
      [-0.9, but(LOW, { fr: free(-0.9, 0.5, 0.9, 0.5) })],
      [-0.76, but(LOW, { fwd: -4, fr: on(-9, 0.5, 0, 0.4), heat: 0.5 }), 'in'],
      [-0.6, but(LOW, { nx: 0.42, fr: free(-0.95, 0.5, 1, 0.5), heat: 0.6 })],
      [-0.46, but(LOW, { fwd: -5, y: -3, fr: on(-9, 0.5, 0, 0.4), heat: 0.7 }), 'in'],
      [-0.14, P({ y: -5, fwd: -9, x: 0.16, nx: 0.6, hx: 0.14, tx: -0.9, tc: 0.1, heat: 1, fl: on(4, 0, 1), fr: on(-2, 0, 1), bl: on(2), br: on(-3) })],
      [0, P({ y: -1, fwd: 2, x: 0.08, nx: 0.62, hx: 0.06, tx: -1, heat: 1 }), 'in'],
      [0.4, P({ y: -1, fwd: 2, x: 0.08, nx: 0.6, hx: 0.04, tx: -1, heat: 1 })],
      // Both forefeet planted, the floor coming up in front of them.
      [0.56, P({ y: -5, fwd: -4, x: -0.12, nx: 0.1, hx: -0.12, tx: -0.4, heat: 0.7, fl: on(9, 0, 2), fr: on(6, 0, 2), bl: on(9), br: on(5) }), 'out'],
      [1.1, null],
    ],
    strike(m, { g, s, x, y, z, yaw, sfx, shake }) {
      lane(g, L, x, y, z, yaw, 1, s.l, s.w, { secs: 0.4, k: 0.55 });
      for (let k = 0; k < 6; k++) {
        const d = 1.5 + k * 2.4;
        const side = k % 2 ? 1 : -1;
        later(g, 0.03 + k * 0.066, () => {
          g.vfx.plume(x + sin(yaw) * d + cos(yaw) * side, y + 0.2, z + cos(yaw) * d - sin(yaw) * side, { color: [L.dust, STEAM.deep], count: 5, spread: 0.8, out: 2, up: 1.2, size: 1, life: 1, grow: 2, alpha: 0.45 });
          sfx(66 + (k % 2) * 14, 0.12, 'square', 0.14, -30);
          shake(0.2);
        });
      }
      tone(g, 520, 0.6, 'triangle', 0.09, 260);
      thud(g, 44, 120, 0.22);
    },
  },
  // Up on his haunches with the fire of him over your head; then all of it down on two hooves.
  stamp: {
    rows: [
      [-1.1, null],
      [-0.82, P({ y: -4, fwd: -3, x: 0.1, nx: 0.3, hx: 0.2, heat: 0.3, bl: on(5), br: on(3) })],
      [-0.44, P({ y: -2, fwd: 2, rear: 0.86, nx: -0.1, hx: 0.36, jaw: 0.3, tx: 0.5, heat: 0.6, fl: FL(-0.5, -1.5, 0.1, 0.5), fr: FR(-0.2, -1.2, 0.5, 0.6), bl: on(6, 0, 2), br: on(3, 0, 2) }), 'out'],
      [-0.16, P({ y: -1, fwd: 3, rear: 1.02, nx: -0.2, hx: 0.34, jaw: 0.42, tx: 0.6, heat: 0.7, fl: FL(-0.7, -1.7, -0.1, 0.5), fr: FR(-0.5, -1.4, 0.3, 0.6), bl: on(6, 0, 2), br: on(3, 0, 2) })],
      [0, P({ y: -5, fwd: 3, x: 0.12, nx: 0.42, hx: 0.24, tx: -0.4, heat: 0.4, fl: on(6, 0, 1), fr: on(4, 0, 1), bl: on(4), br: on(1) }), 'in'],
      [0.12, P({ y: -7.4, fwd: 3, x: 0.16, nx: 0.5, hx: 0.3, tx: -0.2, heat: 0.3, fl: on(6, 0, 1), fr: on(4, 0, 1), bl: on(4), br: on(1) }), 'out'],
      [0.4, P({ y: -4, fwd: 2, x: 0.08, nx: 0.36, hx: 0.2, heat: 0.2, fl: on(6, 0, 1), fr: on(4, 0, 1), bl: on(4), br: on(1) })],
      [0.95, null],
    ],
    live(m, i) {
      if (i.at < -0.1) rise(m, L, i.point(0, 0.1), { rate: 34, r: 8, up: 1.6, size: 0.1 });
    },
    strike(m, { g, s, x, y, z, point, shake }) {
      for (const side of [-0.6, 0.6]) {
        const p = point(0.95, 0, side);
        boom(g, L, p.x, y, p.z, 1.9, { k: 0.6, light: 0 });
      }
      hoop(g, L, x, y, z, s.r0, s.r, { secs: 0.18, n: 12, k: 0.6 });
      thud(g, 36, 96, 0.26);
      later(g, 0.09, () => { tone(g, 180, 0.7, 'triangle', 0.1, -60); shake(0.4); });
      shake(0.7);
    },
  },
  // Every leg braced and his neck stretched out along the floor; the whistles scream; and it blows.
  boiler: {
    rows: [
      [-1.15, null],
      [-0.7, P({ y: -5, fwd: -5, rear: 0.14, nx: -0.34, hx: -0.24, heat: 0.7, tx: 0.2, fl: on(5, 0, 3), fr: on(3, 0, 3), bl: on(-3, 0, 2), br: on(-5, 0, 2) })],
      [-0.16, P({ y: -6, fwd: -9, rear: 0.28, nx: -0.5, hx: -0.2, heat: 1.2, tx: 0.3, fl: on(5, 0, 3), fr: on(3, 0, 3), bl: on(-3, 0, 2), br: on(-5, 0, 2) })],
      [0, P({ y: -11, fwd: 8, x: 0.16, nx: 0.42, hx: -0.44, jaw: 0.8, heat: 1, tx: -0.8, fl: on(5, 0, 3), fr: on(3, 0, 3), bl: on(-3, 0, 2, 0.2), br: on(-5, 0, 2, 0.3) }), 'in'],
      [0.7, P({ y: -10, fwd: 5, x: 0.13, nx: 0.4, hx: -0.42, jaw: 0.7, heat: 0.4, tx: -0.6, fl: on(5, 0, 3), fr: on(3, 0, 3), bl: on(-3, 0, 2, 0.1), br: on(-5, 0, 2, 0.2) })],
      [1.35, null],
    ],
    body(p, at) {
      // He shakes with it, before and while.
      const k = at < 0 ? max(0, 1 + at / 0.8) : at < 0.8 ? 1 - at / 0.8 : 0;
      p.head.rotation.y += at > 0 ? sin(at * 9) * 0.16 * k : 0;
      p.body.rotation.z += sin(at * 71) * 0.012 * k;
      p.jaw.rotation.x += sin(at * 53) * 0.05 * (at > 0 ? k : 0);
    },
    live(m, i) {
      const u = i.at < 0 ? max(0, 1 + i.at / 1) : 0;
      if (u) {
        // The whistles go off one after another along his back.
        for (const { R } of monsterEvents(m, 'whistle', 10 + 26 * u)) {
          const k = (R() * 5) | 0;
          const p = i.point(-0.14 - k * 0.13, 2.86 - k * 0.12);
          m.game.fx.emit(p.x, p.y, p.z, (R() - 0.5) * 0.8, 5 + R() * 4, (R() - 0.5) * 0.8, R() < 0.5 ? STEAM.hi : STEAM.hue, 0.16 + R() * 0.12, 0.5, -1);
        }
        gather(m, STEAM, i.head(), { rate: 22, r: 2.6 });
      } else if (i.at < 0.75) {
        // And while it lasts, it goes on coming out of him.
        for (const { R } of monsterEvents(m, 'blow', 60)) {
          const h = i.head();
          const a = m.yaw + [-1, 0, 1][(R() * 3) | 0] * 0.48 + (R() - 0.5) * 0.16;
          const v = 13 + R() * 8;
          m.game.vfx.puff(h.x, h.y - 0.4, h.z, sin(a) * v, (R() - 0.8) * 2, cos(a) * v, R() < 0.6 ? STEAM.hi : STEAM.hue, 0.6 + R() * 0.5, 0.8, { grow: 2.6, alpha: 0.5, drag: 1.4 });
        }
      }
    },
    strike(m, { g, s, x, y, z, lines, head, sfx, shake }) {
      const h = head();
      for (const a of lines) {
        lane(g, STEAM, x, y, z, a, 2.4, s.l, s.w, { secs: 0.3, k: 0.9, tear: false });
        beam(g, STEAM, h, { x: x + sin(a) * s.l, y: y + 0.5, z: z + cos(a) * s.l }, 1.4, 0.4);
      }
      scatter(g, h.x, h.y, h.z, [0xffd060, 0xff9a2c], 18, 7, 0.1, 0.6, 5, 1);
      g.vfx.flash(h.x, h.y, h.z, 0xffb060, 5, 0.3, 14);
      sfx(1900, 0.9, 'sawtooth', 0.06, -1500);
      sfx(90, 1.0, 'sawtooth', 0.18, -40);
      shake(0.6);
    },
  },
  // He looks round at what is behind him, puts his weight on his forefeet, and lets it have both barrels.
  backkick: {
    rows: [
      [-0.75, null],
      [-0.4, P({ y: -3, fwd: 4, x: 0.1, turn: -0.12, nx: 0.16, ny: -0.75, hy: -0.7, hx: 0.1, tx: 0.3, ty: 0.5, heat: 0.3, fl: on(5, 0, 1), fr: on(2, 0, 1), bl: on(6), br: on(8) })],
      [-0.12, P({ y: -4, fwd: 6, buck: 0.24, turn: -0.08, nx: 0.24, ny: -0.6, hy: -0.6, hx: 0.2, tx: -0.5, heat: 0.4, fl: on(5, 0, 1), fr: on(2, 0, 1), bl: BL(-0.9, 0.7, -0.3, 0.3), br: BR(-0.8, 0.8, -0.2, 0.3) })],
      [0, P({ y: -1, fwd: 0, buck: 0.62, nx: 0.42, ny: -0.2, hx: 0.3, hy: -0.2, tx: -1.1, tc: -0.1, heat: 0.4, fl: on(3, 0, 1), fr: on(1, 0, 1), bl: BL(0.86, 1.02, 0.98, 0.5), br: BR(0.8, 0.96, 0.94, 0.5) }), 'in'],
      [0.12, P({ y: 0, fwd: -1, buck: 0.68, nx: 0.42, ny: -0.1, hx: 0.3, tx: -1.0, tc: -0.12, heat: 0.3, fl: on(3, 0, 1), fr: on(1, 0, 1), bl: BL(0.88, 1.08, 1.02, 0.6), br: BR(0.82, 1.02, 0.98, 0.6) }), 'out'],
      [0.44, P({ y: -4, x: -0.04, nx: 0.1, hx: 0.1, tx: 0.1, fl: on(3, 0, 1), fr: on(1, 0, 1), bl: on(-5), br: on(-8) }), 'in'],
      [0.85, null],
    ],
    strike(m, { g, x, y, z, yaw, marks: [q], point, shake }) {
      boom(g, L, q.x, q.y, q.z, q.r, { k: 0.9 });
      for (const side of [-0.55, 0.55]) {
        const a = point(-1.1, 1.5, side);
        const b = point(-3.4, 1.3, side * 1.15);
        beam(g, L, a, b, 1.1, 0.24);
        scatter(g, b.x, b.y, b.z, [L.hi, L.hue], 10, 6, 0.09, 0.5, 6, 1);
      }
      g.vfx.ring(q.x, y + 1.6, q.z, { color: L.hi, r0: 0.4, r1: 2.6, life: 0.24, thick: 0.2 });
      later(g, 0.32, () => { const p = point(-1); g.fx.dust(p.x, y, p.z, 6, 1.6, L.dust); });
      void x; void z; void yaw;
      thud(g, 54, 300, 0.24);
      shake(0.6);
    },
  },
};

const G = GRAND_KITS.brassbull;
const body = fourBody({
  type: 'brassbull', scale: B.scale, dust: L.dust, kit: G.kit, rage: G.rage, ring: G.ring, inside: () => true,
  stand: STAND, more: { heat: 0 }, moves, level: [0.5, 0.35],
  gait: { duty: 0.66, lift: 6, bob: 0.7, roll: 0.035, nod: 0.05 },
  run: { half: 17, lift: 11, bound: 5, stride: 2.75, duty: 0.32, pitch: 0.12 },
  idle(T, t) {
    // He swings his head low from side to side, and his tail at flies that have been dead nine hundred years.
    T.ny += sin(t * 0.5) * 0.12;
    T.hx += max(0, sin(t * 0.37) - 0.7) * 0.5;
    T.ty += sin(t * 2.1) * 0.35 * max(0, sin(t * 0.31));
    T.heat = 0.12 + 0.06 * sin(t * 0.8);
  },
  // His forelegs go, then the rest of him; he rolls on his side and the fire goes out.
  fall: [
    [0, null],
    [0.5, P({ y: -9, fwd: 4, x: 0.3, nx: 0.4, hx: 0.3, jaw: 0.3, heat: 1, fl: FL(-0.9, 1.3, 1.6, 0.6), fr: FR(-0.8, 1.4, 1.6, 0.6), bl: on(4), br: on(2) }), 'in'],
    [1.0, P({ y: -17, fwd: 4, x: 0.02, z: 0.16, nx: 0.02, ny: 0.1, hx: -0.02, jaw: 0.2, heat: 0.4, tx: 0.4, fl: FL(-1.1, 1.2, 1.7, 0.6, 0.2), fr: FR(-1.0, 1.3, 1.7, 0.6, 0.1), bl: BL(-1.2, 0.9, -0.9, 0.2, 0.1), br: BR(-1.1, 1.0, -0.8, 0.2, 0.2) })],
    [1.55, P({ y: -18, fwd: 4, x: 0, z: 0.36, nx: 0.12, ny: 0.3, hx: -0.06, hz: 0.42, jaw: 0.34, tx: 0.5, fl: FL(-1.2, 1.1, 1.7, 0.6, 0.5), fr: FR(-1.0, 1.3, 1.7, 0.6, 0.1), bl: BL(-1.3, 0.8, -1, 0.2, 0.4), br: BR(-1.1, 1.0, -0.8, 0.2, 0.2) }), 'in'],
  ],
  last(m, at) {
    m.game.vfx.plume(at.x, at.y, at.z, { color: [STEAM.hi, STEAM.hue, STEAM.deep], count: 16, spread: 2, out: 2, up: 3, size: 1.3, life: 2.2, grow: 2.4, alpha: 0.5, lift: 1.4 });
    scatter(m.game, at.x, at.y, at.z, L.chips, 30, 6, 0.15, 1.2, 9, 4);
  },
  extra(p, i) {
    const heat = i.T.heat;
    const t = i.t;
    for (const w of p.wheels) w.g.rotation.x = i.drive * w.turn;
    p.needles.forEach((n, k) => { n.rotation.x = (k ? 1 : -1) * (-1.6 + min(1.15, heat) * 3 + sin(t * 23 + k) * 0.06 * heat); });
    // The whistles rattle on their pipe and the chimneys work up and down in their sockets.
    p.whistles.rotation.z = sin(t * 47) * 0.05 * heat;
    p.whistles.position.y = (46.6 - p.at[0]) * p.unit + max(0, heat - 0.5) * sin(t * 61) * 0.014;
    p.stacks.forEach((s, k) => {
      const k2 = 1 + sin(t * (3 + heat * 9) + k * Math.PI) * (0.012 + 0.04 * heat);
      s.scale.set(1 / k2, k2, 1 / k2);
    });
    // The ring hangs from his nose whatever his head is doing.
    const nod = p.body.rotation.x + p.neck[0].rotation.x + p.head.rotation.x;
    p.ring.rotation.x += (-nod + sin(t * 2.3) * 0.08 - p.ring.rotation.x) * min(1, i.dt * 9);
  },
});

export default makeGrand('brassbull', {
  look: L,
  height: 3.5,
  rageText: 'THE RELIEF VALVE SHEARS OFF',
  flare: [0.36, 0.13, 0.02],
  build: buildBrassBull,
  body,
  head: { fwd: 2.4, up: 1.4 },
  tones: { gore: [92, 0.5, 'sawtooth'], bullrush: [58, 0.9, 'sawtooth'], stamp: [70, 0.9, 'sawtooth'], boiler: [880, 1.0, 'triangle'], backkick: [120, 0.4, 'sawtooth'] },
  strikes: Object.fromEntries(Object.entries(moves).map(([k, v]) => [k, v.strike])),
  live(m, i) {
    // Smoke from both chimneys, harder as he is driven; and a breath at the nostrils.
    const hot = i.wind || i.hit || i.enraged;
    for (const { R } of monsterEvents(m, 'smoke', hot ? 9 : 3.5)) {
      const s = R() < 0.5 ? 1 : -1;
      const p = i.point(-0.12, 3.3, s * 0.63);
      m.game.vfx.puff(p.x, p.y, p.z, (R() - 0.5) * 0.4 - sin(m.yaw) * 0.8, 2 + R(), (R() - 0.5) * 0.4 - cos(m.yaw) * 0.8, R() < 0.5 ? 0x4a4650 : 0x6a6670, 0.7 + R() * 0.4, 1.4, { grow: 2.2, alpha: 0.42 });
    }
    if (!i.wind && !i.hit) {
      for (const { R } of monsterEvents(m, 'snort', 2.2)) {
        const h = i.head();
        for (const s of [-1, 1]) m.game.fx.emit(h.x + cos(m.yaw) * s * 0.3, h.y, h.z - sin(m.yaw) * s * 0.3, sin(m.yaw) * 2 + cos(m.yaw) * s, -0.4, cos(m.yaw) * 2 - sin(m.yaw) * s, STEAM.hi, 0.16 + R() * 0.08, 0.5, -1.2);
      }
    }
    if (i.enraged) rise(m, LOOKS.sun, i.point(-0.25, 1.4), { rate: 16, r: 1.4, up: 2, key: 'spark' });
    moves[i.wind || i.hit]?.live?.(m, i);
  },
});
