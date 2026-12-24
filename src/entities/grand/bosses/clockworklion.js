import * as THREE from 'three';
import { GRAND_BOSSES, GRAND_KITS } from '../../../data/grandBosses.js';
import { monsterEvents } from '../../monsterDice.js';
import { makeGrand } from '../brain.js';
import { but, fourBody, on, pointing, posesOf } from '../fourLegs.js';
import { LEGS, buildClockworkLion, quill, sunOrb } from '../lionForm.js';
import { LOOKS, beam, boom, chime, edge, gather, hoop, lane, later, rise, scatter, thud, tone } from '../looks.js';

/**
 * Regulon, the Clockwork Lion, who was to roar on the hour and has been stuck at the ninth since his spring broke
 * (src/data/grandBosses.js). He mauls with both paws, pounces on whoever stands off, sits back and breathes in for the
 * ninth roar, shakes the quills out of his mane in eight directions, and opens his mouth on the sun.
 */
const B = GRAND_BOSSES.clockworklion;
const G = GRAND_KITS.clockworklion;
const L = LOOKS.brass;
const SUN = LOOKS.sun;
const { sin, cos, max, min, PI } = Math;
const TAU = PI * 2;
const clamp01 = (v) => min(1, max(0, v));
const AT = new THREE.Vector3();
const DIR = new THREE.Vector3();
const Q = new THREE.Quaternion();
const from = (m) => m.windAt || { x: m.x, z: m.z, yaw: m.yaw };

/** `bristle` lifts the quills of his mane (below 0 flat along his neck, 1 standing straight out); `shed` is how much of them has gone. */
const P = posesOf({ bristle: 0, shed: 0 });
const [FL, FR, BL, BR] = ['fl', 'fr', 'bl', 'br'].map((id) => pointing(LEGS.find((l) => l.id === id)));
const STAND = P({ nx: 0.04, tx: 0.12, tc: -0.05 });
/** Upright on his haunches with his forefeet together, as he was made to sit. */
const SIT = P({ y: -13.4, fwd: 3, rear: 0.74, nx: 0.06, hx: 0.06, tx: -0.5, tc: 0.12, fl: on(-13.6, 0, -2.4), fr: on(-13.6, 0, -2.4), bl: on(9, 0, 4), br: on(9, 0, 4), bristle: -0.12 });

const CROUCH = P({ y: -11, fwd: -8, x: 0.1, nx: 0.02, hx: -0.1, tx: -0.24, tc: -0.12, bristle: -0.7, fl: on(3, 0, 2), fr: on(1, 0, 2), bl: on(6, 0, 3), br: on(4, 0, 3) });
const BRACED = P({ y: -7, fwd: -4, x: 0.08, nx: 0, hx: -0.02, jaw: 0.25, tx: 0.3, bristle: 0.3, fl: on(7, 0, 5), fr: on(5, 0, 5), bl: on(-3, 0, 3), br: on(-5, 0, 3) });
const moves = {
  // Up on his hind legs with both paws wide; then both come together on whatever is there, and rake back.
  maul: {
    rows: [
      [-0.7, null],
      [-0.4, P({ y: -2, fwd: 0, rear: 0.62, z: 0.06, nx: 0.06, hx: 0.1, jaw: 0.5, tx: -0.3, bristle: 0.7, fl: FL(-1.35, -2.1, -1.5, -0.5, 0.75), fr: FR(-1.0, -1.7, -1.1, -0.5, 0.5), bl: on(8, 0, 2), br: on(4, 0, 2) })],
      [-0.12, P({ y: -1, fwd: 1, rear: 0.7, z: 0.08, nx: 0.08, hx: 0.12, jaw: 0.7, tx: -0.4, bristle: 0.8, fl: FL(-1.55, -2.35, -1.7, -0.5, 0.85), fr: FR(-1.3, -2.1, -1.4, -0.5, 0.7), bl: on(8, 0, 2), br: on(4, 0, 2) })],
      [0, P({ y: -7, fwd: 14, x: 0.12, nx: 0.12, hx: 0.06, jaw: 0.7, tx: 0.5, bristle: 0.5, fl: on(23, 0, -6), fr: on(17, 0, -5), bl: on(6, 0, 2, 0.3), br: on(1, 0, 2, 0.4) }), 'in'],
      [0.16, P({ y: -9, fwd: 9, x: 0.16, turn: 0.08, nx: 0.16, hx: 0.1, jaw: 0.4, tx: 0.5, bristle: 0.4, fl: on(8, 0, 1), fr: on(4, 0, 1), bl: on(6, 0, 2, 0.1), br: on(1, 0, 2, 0.1) }), 'out'],
      [0.42, P({ y: -6, fwd: 5, x: 0.1, nx: 0.1, jaw: 0.2, bristle: 0.2, fl: on(8, 0, 1), fr: on(4, 0, 1), bl: on(5, 0, 1), br: on(1, 0, 1) })],
      [0.82, null],
    ],
    strike(m, { g, yaw, marks: [q], point, shake }) {
      boom(g, L, q.x, q.y, q.z, q.r, { k: 0.75 });
      // Four claws to a paw, and both paws closing.
      for (const s of [-1, 1]) {
        const at = point(1, 0.7 + s * 0.12, s * 0.35);
        edge(g, L, at.x, at.y, at.z, yaw + s * 0.5, 4.4, { sweep: s * 1.6, thick: 0.9, life: 0.24 });
      }
      for (let k = -1.5; k < 2; k++) later(g, 0.03, () => beam(g, L, point(2.9, 0.12, k * 0.3), point(1.1, 0.06, k * 0.36), 0.4, 0.34));
      thud(g, 58, 380, 0.2);
      shake(0.45);
    },
  },
  // Down on his belly with his hindquarters working; then the whole hall is behind him.
  pounce: {
    carry: [-0.34, 0.03, 34],
    rows: [
      [-0.95, null],
      [-0.6, CROUCH],
      [-0.36, but(CROUCH, { y: -13, fwd: -11, bristle: -0.9, tx: -0.1 })],
      [-0.24, P({ y: 2, fwd: 6, rear: 0.3, nx: -0.06, hx: 0, jaw: 0.4, tx: 0.2, bristle: -0.3, fl: FL(-1.2, -1.5, -1.3, -0.3, 0.2), fr: FR(-1.0, -1.3, -1.1, -0.3, 0.2), bl: BL(0.7, 1.0, 0.9, 0.5), br: BR(0.6, 0.95, 0.9, 0.5) }), 'out'],
      [-0.08, P({ y: 2, fwd: 6, x: 0.12, nx: 0.04, hx: 0.06, jaw: 0.8, tx: 0.5, bristle: 0.5, fl: FL(-1.35, -1.1, -0.9, -0.2, 0.25), fr: FR(-1.25, -1.0, -0.8, -0.2, 0.25), bl: BL(0.2, 0.9, 0.2, 0.4), br: BR(0.1, 0.8, 0.1, 0.4) })],
      [0, P({ y: -8, fwd: 3, x: 0.18, nx: 0.1, hx: 0.12, jaw: 0.9, tx: 0.7, bristle: 1, fl: on(14, 0, 2), fr: on(11, 0, 2), bl: BL(-0.7, 0.8, -0.6, 0.2, 0.1), br: BR(-0.8, 0.7, -0.7, 0.2, 0.1) }), 'in'],
      [0.12, P({ y: -13, fwd: 1, x: 0.1, nx: 0.12, hx: 0.12, jaw: 0.4, tx: 0.4, bristle: 0.7, fl: on(14, 0, 2), fr: on(11, 0, 2), bl: on(10, 0, 3), br: on(8, 0, 3) }), 'out'],
      [0.5, P({ y: -7, fwd: 0, nx: 0.06, jaw: 0.15, bristle: 0.2, fl: on(8, 0, 1), fr: on(5, 0, 1), bl: on(6, 0, 1), br: on(4, 0, 1) })],
      [0.95, null],
    ],
    body(p, at) {
      // The wriggle before it.
      if (at > -0.62 && at < -0.3) p.body.rotation.y += sin(at * 34) * 0.07;
    },
    strike(m, { g, marks: [q], yaw, shake }) {
      boom(g, L, q.x, q.y, q.z, q.r, { k: 1.1 });
      for (const s of [-1, 1]) for (let k = -1; k < 2; k++) {
        const [cx, cz] = [cos(yaw), -sin(yaw)];
        const w = s * 1.3 + k * 0.4;
        beam(g, L, { x: q.x + cx * w - sin(yaw) * 1.6, y: q.y + 0.2, z: q.z + cz * w - cos(yaw) * 1.6 }, { x: q.x + cx * w * 1.3 + sin(yaw) * 1.8, y: q.y + 0.1, z: q.z + cz * w * 1.3 + cos(yaw) * 1.8 }, 0.45, 0.32);
      }
      thud(g, 42, 200, 0.24);
      shake(0.7);
    },
  },
  // He sits back and breathes in, and everything within nine yards of him wishes that it were not.
  ninthroar: {
    rows: [
      [-1.25, null],
      [-0.75, P({ y: -10, fwd: -3, rear: 0.5, nx: -0.24, hx: 0.42, jaw: 0.16, tx: -0.4, bristle: -0.6, fl: on(-9, 0, 1), fr: on(-5, 0, 1), bl: on(7, 0, 3), br: on(4, 0, 3) })],
      [-0.14, P({ y: -11, fwd: -5, rear: 0.62, nx: -0.4, hx: 0.62, jaw: 0.24, tx: -0.5, bristle: -1, fl: on(-11, 0, 1), fr: on(-7, 0, 1), bl: on(7, 0, 3), br: on(4, 0, 3) })],
      [0, P({ y: -1, fwd: 6, rear: 0.4, nx: -0.26, hx: -0.6, jaw: 1.15, tx: 0.7, bristle: 1.45, fl: on(9, 0, 6), fr: on(3, 0, 6), bl: on(1, 0, 3), br: on(4, 0, 3) }), 'in'],
      [0.75, P({ y: -1, fwd: 4, rear: 0.34, nx: -0.28, hx: -0.54, jaw: 1.02, tx: 0.6, bristle: 1.3, fl: on(9, 0, 6), fr: on(3, 0, 6), bl: on(1, 0, 3), br: on(4, 0, 3) })],
      [1.35, null],
    ],
    body(p, at) {
      if (at < 0 || at > 1) return;
      const k = min(1, at / 0.05) * (1 - at);
      p.head.rotation.y += sin(at * 11) * 0.2 * k;
      p.head.rotation.z += sin(at * 67) * 0.03 * k;
      p.jaw.rotation.x += sin(at * 58) * 0.06 * k;
    },
    live(m, i) {
      // The air goes in, along the floor and up.
      if (i.at < -0.06) for (const { R } of monsterEvents(m, 'breath', 46)) {
        const h = i.head();
        const a = R() * TAU;
        const r = 5 + R() * 4;
        const [x, z] = [m.x + sin(a) * r, m.z + cos(a) * r];
        m.game.fx.emit(x, m.y + 0.2 + R() * 0.5, z, (h.x - x) * 1.7, (h.y - m.y) * 1.5, (h.z - z) * 1.7, R() < 0.6 ? L.dust : L.hi, 0.08 + R() * 0.06, 0.55, 0);
      }
    },
    strike(m, { g, s, x, y, z, head, sfx, shake }) {
      // Nine rings, one for every hour he has got to.
      for (let k = 0; k < 9; k++) {
        later(g, k * 0.075, () => {
          const h = head();
          g.vfx.ring(h.x, h.y, h.z, { color: k % 3 ? L.hue : L.hi, r0: 0.6, r1: 4.2 + k * 0.5, life: 0.4, thick: 0.16 });
          g.vfx.ring(x, y + 0.08, z, { color: k % 2 ? L.hi : L.hue, r0: 1.4, r1: s.r, life: 0.42, thick: 0.34 });
          sfx(104 - k * 5, 0.2, 'sawtooth', 0.13, -16);
          shake(0.24);
        });
      }
      hoop(g, L, x, y, z, 1.4, s.r - 0.6, { secs: 0.3, n: 10, k: 0.5 });
      tone(g, 74, 1.1, 'sawtooth', 0.2, -30);
      tone(g, 148, 0.9, 'sawtooth', 0.1, -50);
      chime(g, 440, 0.07, 3);
    },
  },
  // He folds up like a hedgehog; and then he shakes himself.
  manequills: {
    rows: [
      [-1.15, null],
      [-0.6, P({ y: -13, fwd: -3, x: 0.06, nx: 0.62, hx: 0.6, jaw: 0, tx: -0.9, tc: -0.5, bristle: -1, fl: on(-7, 0, -1), fr: on(-4, 0, -1), bl: on(9, 0, 1), br: on(6, 0, 1) })],
      [-0.12, P({ y: -15, fwd: -4, x: 0.08, nx: 0.8, hx: 0.75, jaw: 0, tx: -1, tc: -0.6, bristle: -1.2, fl: on(-9, 0, -1), fr: on(-5, 0, -1), bl: on(10, 0, 1), br: on(7, 0, 1) })],
      [0, P({ y: -1, fwd: 1, nx: 0.06, hx: 0.14, jaw: 0.4, tx: 0.7, tc: 0.12, bristle: 1.5, fl: on(2, 0, 4), fr: on(-1, 0, 4), bl: on(1, 0, 4), br: on(-2, 0, 4) }), 'in'],
      [0.05, P({ y: -1, fwd: 1, nx: 0.06, hx: 0.14, jaw: 0.4, tx: 0.7, tc: 0.12, bristle: 1.5, shed: 1, fl: on(2, 0, 4), fr: on(-1, 0, 4), bl: on(1, 0, 4), br: on(-2, 0, 4) })],
      [0.62, P({ y: -3, nx: 0.1, hx: 0.1, jaw: 0.1, tx: 0.2, bristle: 0.6, shed: 1, fl: on(2, 0, 3), fr: on(-1, 0, 3), bl: on(1, 0, 3), br: on(-2, 0, 3) })],
      [1.3, null],
    ],
    body(p, at) {
      if (at < -0.05 || at > 0.75) return;
      const k = min(1, (at + 0.05) / 0.06) * (1 - at / 0.75);
      p.body.rotation.z += sin(at * 44) * 0.13 * k;
      p.neck[0].rotation.z += sin(at * 44 - 0.8) * 0.2 * k;
      p.head.rotation.z += sin(at * 44 - 1.5) * 0.34 * k;
    },
    stage(put, at, { m }) {
      if (at < 0 || at > 1) return;
      const o = from(m);
      G.kit.lines('manequills', o.yaw).forEach((a, i) => {
        // Three to a line, side by side, one after another; they stand in the floor where they come down.
        for (let k = 0; k < 3; k++) {
          const d = 13 - ((k * 5 + i * 3) % 7) * 1.35;
          const t = clamp01((at - k * 0.02) / (0.05 + d * 0.016));
          const w = (k - 1) * 0.55;
          const r = 1.5 + (d - 1.5) * t;
          const [x, z] = [o.x + sin(a) * r + cos(a) * w, o.z + cos(a) * r - sin(a) * w];
          const y = m.y + 3.9 * (1 - t ** 1.7) + (t < 1 ? 0.2 : 0);
          put(`q${i}${k}`, quill, x, y, z, { ry: a, rx: t < 1 ? 0.25 + t * 0.5 : 0.95 + sin(at * 60 + i) * 0.1 * max(0, 1 - (at - 0.25) * 4), s: 2.2 * (1 - clamp01((at - 0.7) / 0.25)) });
        }
      });
    },
    strike(m, { g, s, x, y, z, lines, point, sfx, shake }) {
      for (const a of lines) lane(g, L, x, y, z, a, 1.6, s.l, s.w, { secs: 0.24, k: 0.32, tear: false });
      const h = point(0.9, 1.9);
      scatter(g, h.x, h.y, h.z, L.chips, 24, 7, 0.12, 0.6, 6, 2);
      for (let k = 0; k < 8; k++) later(g, 0.02 + k * 0.03, () => sfx(1500 - k * 110, 0.07, 'triangle', 0.09, -400));
      thud(g, 90, 900, 0.14);
      shake(0.4);
    },
  },
  // Every claw in the floor and his jaw off its catch, and there is the sun behind it.
  sunmouth: {
    rows: [
      [-1.15, null],
      [-0.66, but(BRACED, { rear: 0.2, nx: -0.2, bristle: -0.4 })],
      [-0.14, but(BRACED, { y: -8, fwd: -10, rear: 0.34, nx: -0.44, hx: -0.12, jaw: 0.6, bristle: 0.9, tx: 0.1 })],
      [0, P({ y: -12, fwd: 9, x: 0.16, nx: 0.3, hx: -0.12, jaw: 1.1, bristle: 1.35, tx: 0.8, fl: on(7, 0, 5), fr: on(5, 0, 5), bl: on(-3, 0, 3, 0.2), br: on(-5, 0, 3, 0.2) }), 'in'],
      [0.72, P({ y: -11, fwd: 5, x: 0.13, nx: 0.27, hx: -0.12, jaw: 1, bristle: 1.2, tx: 0.7, fl: on(7, 0, 5), fr: on(5, 0, 5), bl: on(-3, 0, 3, 0.1), br: on(-5, 0, 3, 0.1) })],
      [1.35, null],
    ],
    body(p, at) {
      if (at < 0 || at > 0.8) return;
      const k = 1 - at / 0.8;
      p.head.rotation.y += sin(at * 7.8) * 0.24 * k;
      p.body.position.z += sin(at * 60) * 0.012 * k;
    },
    stage(put, at, { p, t }) {
      // It swells between his teeth before it comes out.
      const k = at < 0 ? clamp01((at + 0.85) / 0.75) : max(0, 1 - at / 0.75);
      if (k <= 0) return;
      p.jaw.getWorldPosition(AT);
      DIR.set(0, 0.1, 1).applyQuaternion(p.head.getWorldQuaternion(Q));
      put('sun', sunOrb, AT.x + DIR.x * 1.05, AT.y + DIR.y * 1.05, AT.z + DIR.z * 1.05, { ry: t * 2.4, rz: t * 1.7, s: (0.25 + 0.75 * k) * (1 + sin(t * 31) * 0.06) * 1.7 });
    },
    live(m, i) {
      if (i.at < 0) gather(m, SUN, i.head(), { rate: 40, r: 3.2 });
      else if (i.at < 0.75) for (const { R } of monsterEvents(m, 'sunburst', 56)) {
        const h = i.head();
        const a = m.yaw + [-1, 0, 1][(R() * 3) | 0] * 0.4 + (R() - 0.5) * 0.14;
        const v = 14 + R() * 8;
        m.game.fx.emit(h.x, h.y, h.z, sin(a) * v, -2.4 - R() * 1.5, cos(a) * v, R() < 0.35 ? SUN.hi : R() < 0.7 ? SUN.hue : SUN.deep, 0.14 + R() * 0.16, 0.65, -0.6);
      }
    },
    strike(m, { g, s, x, y, z, lines, head, sfx, shake }) {
      const h = head();
      for (const a of lines) {
        lane(g, SUN, x, y, z, a, 2.2, s.l, s.w, { secs: 0.26, k: 0.8 });
        beam(g, SUN, h, { x: x + sin(a) * s.l, y: y + 0.4, z: z + cos(a) * s.l }, 1.35, 0.5);
      }
      g.vfx.flash(h.x, h.y, h.z, SUN.hue, 6, 0.4, 16);
      sfx(330, 0.9, 'triangle', 0.14, 220);
      sfx(82, 0.9, 'sawtooth', 0.14, -30);
      chime(g, 880, 0.08, 4);
      shake(0.55);
    },
  },
};

const body = fourBody({
  type: 'clockworklion', scale: B.scale, dust: L.dust, kit: G.kit, rage: G.rage, ring: G.ring, inside: () => true,
  stand: STAND, sit: SIT, more: { bristle: 0, shed: 0 }, moves, level: [0.55, 0.45],
  gait: { duty: 0.62, lift: 6.5, bob: 0.8, roll: 0.045, nod: 0.05 },
  run: { half: 18, lift: 10, bound: 5, stride: 2.8 },
  idle(T, t, { rest, g }) {
    // His tail keeps time: a stroke each way to the second, with a stop at either end.
    T.ty += Math.tanh(sin(t * PI) * 2.6) * (0.3 + 0.35 * rest) * (1 - 0.6 * g);
    T.bristle += 0.12 * sin(t * 0.9) + 0.2 * g;
    T.nx += max(0, sin(t * 0.33) - 0.8) * 0.6;
  },
  // He sits down, as he was made to; then his forelegs slide out, and the last of the spring runs down.
  fall: [
    [0, null],
    [0.5, P({ y: -10, rear: 0.5, nx: 0.1, hx: 0.3, jaw: 0.4, tx: -0.3, bristle: 0.9, fl: on(-4, 0, 2), fr: on(-6, 0, 2), bl: on(9, 0, 4), br: on(9, 0, 4) })],
    [1.05, P({ y: -20, fwd: 4, rear: 0.06, nx: 0.24, hx: 0.12, jaw: 0.24, tx: -0.3, bristle: -0.3, fl: FL(-1.35, -1.45, -1.5, 0.9, 0.12), fr: FR(-1.25, -1.5, -1.5, 0.9, 0.2), bl: BL(-1.3, 1.0, -1.35, 0.9, 0.3), br: BR(-1.2, 1.1, -1.3, 0.9, 0.35) }), 'in'],
    [1.7, P({ y: -21, fwd: 4, z: 0.2, nx: 0.36, ny: 0.24, hx: 0.06, hz: 0.42, jaw: 0.34, tx: -0.34, bristle: -0.9, fl: FL(-1.4, -1.5, -1.5, 0.9, 0.2), fr: FR(-1.3, -1.5, -1.5, 0.9, 0.3), bl: BL(-1.3, 1.0, -1.35, 0.9, 0.5), br: BR(-1.2, 1.1, -1.3, 0.9, 0.35) }), 'in'],
  ],
  last(m, at) {
    chime(m.game, 330, 0.1, 5);
    scatter(m.game, at.x, at.y, at.z, L.chips, 34, 6, 0.13, 1.2, 9, 4);
  },
  extra(p, i, m) {
    const { T, t } = i;
    // The mane: the ring behind follows the ring in front, and a breath goes round it.
    const Q0 = (m.manes ||= [T.bristle, T.bristle]);
    Q0[0] += (T.bristle - Q0[0]) * min(1, i.dt * 18);
    Q0[1] += (T.bristle - Q0[1]) * min(1, i.dt * 26);
    p.mane.forEach((ring, r) => ring.forEach((q, k) => {
      q.g.rotation.x = Q0[r] * 0.62 + sin(t * 1.6 + q.a * 2 + r) * 0.04;
      q.g.scale.setScalar(q.k * max(0.24, 1 - T.shed * 0.76 * (0.8 + 0.2 * ((k * 3) % 4) / 3)));
    }));
    for (const w of p.train) w.g.rotation.x = i.drive * w.turn * 1.6;
    // The one that got out.
    const stir = i.atk ? 0.3 : 0.12 + 0.12 * (i.gait || 0);
    p.burst.rotation.set(sin(t * 7.3) * stir * 0.7, 0, sin(t * 9.1 + 1) * stir);
    p.burst.scale.y = 1 + sin(t * 12.7) * stir * 0.5;
    // The springs at his heels take his weight as his feet do.
    p.heels.forEach((h, k) => { const leg = p.legs[k]; h.scale.y = min(1.2, max(0.55, 1 + (leg.c.rotation.x + leg.l.rotation.x * 0.3) * 0.55)); });
  },
});

export default makeGrand('clockworklion', {
  look: L,
  height: 3.2,
  rageText: 'THE SPRING LETS GO',
  flare: [0.4, 0.2, 0.03],
  build: buildClockworkLion,
  body,
  head: { fwd: 1.9, up: 1.9 },
  tones: { maul: [128, 0.45, 'sawtooth'], pounce: [176, 0.35, 'sawtooth'], ninthroar: [62, 1.2, 'triangle'], manequills: [620, 0.6, 'triangle'], sunmouth: [220, 1.0, 'triangle'] },
  strikes: Object.fromEntries(Object.entries(moves).map(([k, v]) => [k, v.strike])),
  live(m, i) {
    if (i.enraged) rise(m, SUN, i.point(-0.1, 1.4), { rate: 14, r: 1.4, up: 2, key: 'spark' });
    moves[i.wind || i.hit]?.live?.(m, i);
  },
});
