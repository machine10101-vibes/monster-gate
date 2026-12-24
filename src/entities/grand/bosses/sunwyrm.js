import { GRAND_BOSSES, GRAND_KITS } from '../../../data/grandBosses.js';
import { ease3 } from '../../beastMove.js';
import { gust } from '../../impactFx.js';
import { monsterEvents } from '../../monsterDice.js';
import { makeGrand } from '../brain.js';
import { but, fourBody, on, pointing, posesOf } from '../fourLegs.js';
import { LOOKS, beam, boom, chime, edge, gather, hoop, lane, later, rise, scatter, thud, tone } from '../looks.js';
import { LEGS, WORKS, buildSunwyrm, poseWings } from '../wyrmForm.js';

/**
 * Auronax, the Sunwound Wyrm, who wound himself round the Sun Engine and went to sleep there (src/data/grandBosses.js).
 * He bites a long way in front of him, breathes the sun down three lanes of the hall, sends his tail once round it,
 * knocks down everything before him with both wings, and throws back his head so that the works come in from the roof.
 * When he is roused the Engine strikes twelve through him (src/entities/grand/specials/sunwyrm.js).
 */
const B = GRAND_BOSSES.sunwyrm;
const G = GRAND_KITS.sunwyrm;
const L = LOOKS.sun;
const GOLD = LOOKS.brass;
const { sin, cos, max, min, PI } = Math;
const TAU = PI * 2;
const clamp01 = (v) => min(1, max(0, v));
const from = (m) => m.windAt || { x: m.x, z: m.z, yaw: m.yaw };

/**
 * His wings (`open`, `lift`, `tilt` and `sweep`, as poseWings has them), and the sun in him: how far it has swollen
 * (`sun`, 1 as it hangs) and how far it has got out of its cage (`out`, in design units).
 */
const MORE = { open: 0, lift: 1.12, tilt: 0, sweep: 0, sun: 1, out: 0 };
const P = posesOf(MORE);
const [FL, FR, BL, BR] = ['fl', 'fr', 'bl', 'br'].map((id) => pointing(LEGS.find((l) => l.id === id)));
const STAND = P({ y: -2, nx: 0.05, ns: 0.05, tx: 0.1, tc: 0.025 });
/** Asleep round it, or nearly: down on his elbows, his tail brought round beside him and his chin on nothing. */
const LAIN = P({ y: -20, x: -0.03, nx: 0.74, ny: 0.42, ns: 0.6, hx: -0.86, hy: 0.2, tx: 0.43, ty: 0.4, tc: 0.012, lift: 1.0, sun: 0.94, fl: on(12, 0, 2), fr: on(9, 0, 2), bl: on(8, 0, 5), br: on(8, 0, 5) });

/** Both wings up and back, or thrown forward with their flats to the hall. */
const RAISED = { open: 1, lift: 1.15, tilt: 0, sweep: -0.42 };
const THROWN = { open: 1, lift: 0.14, tilt: -1.2, sweep: 0.95 };
const HALF = { open: 0.5, lift: 0.8 };

const DRAWN = P({ y: -7, fwd: -13, x: -0.1, nx: -0.5, ns: 1.25, hx: 0.36, jaw: 0.62, tx: 0.3, ty: -0.05, sun: 1.05, ...HALF, fl: on(7, 0, 4), fr: on(3, 0, 4), bl: on(-3, 0, 3), br: on(-7, 0, 3) });
const COILED = P({ y: -13, fwd: 3, x: 0.03, z: -0.05, turn: -0.12, nx: 0.62, ny: -0.5, ns: 0.4, hx: -0.5, hy: -0.2, jaw: 0.15, tx: 0.28, ty: 0.42, tc: 0.03, spin: -0.7, open: 0.28, lift: 0.9, fl: on(6, 0, 5), fr: on(4, 0, 5), bl: on(-2, 0, 5), br: on(1, 0, 5) });
const BREATH = P({ y: -15, fwd: 5, x: 0.1, nx: 1.02, ns: 0.2, hx: -0.96, jaw: 0.98, tx: 0.36, sun: 1.22, open: 0.75, lift: 0.95, sweep: -0.4, fl: on(10, 0, 6), fr: on(6, 0, 6), bl: on(-4, 0, 5, 0.1), br: on(-8, 0, 5, 0.1) });
const ROAR = P({ y: -5, fwd: -4, rear: 0.36, nx: -0.62, ns: -0.12, hx: -0.55, jaw: 1.05, tx: 0.42, sun: 1.2, open: 1, lift: 0.62, tilt: -0.7, sweep: -0.1, fl: on(-6, 0, 5), fr: on(-3, 0, 5), bl: on(5, 0, 4), br: on(2, 0, 4) });

const moves = {
  // His neck is drawn back into an S with the jaw off its catch; then it is all the way out, and shut.
  wyrmbite: {
    rows: [
      [-0.85, null],
      [-0.38, DRAWN],
      [-0.13, but(DRAWN, { y: -9, fwd: -16, ns: 1.45, jaw: 0.95 })],
      [-0.03, P({ y: -15, fwd: 9, x: 0.16, nx: 1.45, ns: 0.42, hx: -1.12, jaw: 1.1, tx: 0.45, open: 0.7, lift: 0.7, sweep: -0.4, fl: on(12, 0, 5), fr: on(6, 0, 5), bl: on(-6, 0, 3, 0.25), br: on(-11, 0, 3, 0.3) }), 'in'],
      [0.02, P({ y: -17, fwd: 11, x: 0.19, nx: 1.62, ns: 0.42, hx: -1.12, jaw: 0, tx: 0.5, open: 0.7, lift: 0.62, sweep: -0.45, fl: on(12, 0, 5), fr: on(6, 0, 5), bl: on(-6, 0, 3, 0.25), br: on(-11, 0, 3, 0.3) }), 'in'],
      [0.2, P({ y: -15, fwd: 8, x: 0.15, nx: 1.4, ny: 0.2, ns: 0.45, hx: -1.0, hy: 0.3, hz: 0.42, jaw: 0.04, tx: 0.4, ...HALF, fl: on(12, 0, 5), fr: on(6, 0, 5), bl: on(-6, 0, 3, 0.1), br: on(-11, 0, 3, 0.1) }), 'out'],
      [0.36, P({ y: -12, fwd: 4, x: 0.1, nx: 0.9, ny: -0.14, ns: 0.5, hx: -0.7, hy: -0.2, hz: -0.3, jaw: 0.08, tx: 0.3, ...HALF, fl: on(12, 0, 5), fr: on(6, 0, 5), bl: on(-4, 0, 3), br: on(-8, 0, 3) })],
      [0.9, null],
    ],
    strike(m, { g, x, z, yaw, marks: [q], shake }) {
      boom(g, L, q.x, q.y, q.z, q.r, { k: 1.1 });
      // Two rows of teeth meeting.
      for (const s of [-1, 1]) {
        edge(g, GOLD, q.x - sin(yaw) * 2.4, q.y + 1.5 - s * 0.5, q.z - cos(yaw) * 2.4, yaw, 5, { sweep: 1.7, thick: 1.4, life: 0.24 });
        for (let k = 0; k < 5; k++) {
          const w = (k - 2) * 0.95;
          const a = { x: q.x + cos(yaw) * w, y: q.y + (s > 0 ? 4.4 : 0.1), z: q.z - sin(yaw) * w };
          beam(g, GOLD, a, { x: a.x + sin(yaw) * 0.6, y: q.y + 1.8, z: a.z + cos(yaw) * 0.6 }, 0.5, 0.26);
        }
      }
      scatter(g, q.x, q.y + 1.2, q.z, GOLD.chips, 26, 8, 0.17, 0.9, 9, 4);
      gust(g, x, q.y, z, yaw, 8, { chips: GOLD.chips, dust: GOLD.dust }, { wide: 0.5 });
      thud(g, 40, 520, 0.26);
      tone(g, 1500, 0.09, 'square', 0.1, -900);
      shake(0.75);
    },
  },
  // He breathes in, and the sun behind his ribs swells; and then it comes up his neck and out.
  sunbreath: {
    rows: [
      [-1.35, null],
      [-0.7, P({ y: -4, fwd: -9, rear: 0.3, nx: -0.55, ns: 0.75, hx: 0.42, jaw: 0.1, tx: 0.2, sun: 1.3, open: 0.6, lift: 1.15, sweep: -0.3, fl: on(-3, 0, 5), fr: on(-6, 0, 5), bl: on(4, 0, 4), br: on(2, 0, 4) })],
      [-0.16, P({ y: -5, fwd: -12, rear: 0.4, nx: -0.75, ns: 0.95, hx: 0.55, jaw: 0.2, tx: 0.16, sun: 1.46, open: 0.8, lift: 1.25, sweep: -0.4, fl: on(-5, 0, 5), fr: on(-8, 0, 5), bl: on(5, 0, 4), br: on(3, 0, 4) })],
      [0, BREATH, 'in'],
      [1.0, but(BREATH, { y: -14, fwd: 3, nx: 0.96, sun: 0.86, jaw: 0.9 })],
      [1.7, null],
    ],
    body(p, at) {
      if (at < 0 || at > 1.05) return;
      // Right across the hall and back, and shaken by it.
      const k = min(1, at / 0.08) * (1 - clamp01((at - 0.85) / 0.2));
      const w = sin(at * 6.4) * 0.36 * k;
      p.neck.forEach((n) => { n.rotation.y += w * 0.14; });
      p.head.rotation.y += w * 0.4;
      p.body.position.z += sin(at * 57) * 0.02 * k;
      p.jaw.rotation.x += sin(at * 49) * 0.03 * k;
    },
    live(m, i) {
      const g = m.game;
      if (i.at < 0) {
        const u = clamp01(1 + i.at / 1.35);
        gather(m, L, i.point(3.5, 5), { rate: 50, r: 4.4, size: 0.16 });
        rise(m, L, i.point(0.1, 1.9), { rate: 20 + 40 * u, r: 1.6, up: 3, size: 0.14, key: 'swell' });
        return;
      }
      if (i.at > 1) return;
      for (const { R } of monsterEvents(m, 'sunbreath', 110)) {
        const w = [-0.4, 0, 0.4][(R() * 3) | 0] + (R() - 0.5) * 0.14;
        const h = i.point(4.4 + cos(w), 1.15, -sin(w) * 1.6);
        const v = 20 + R() * 12;
        const a = m.yaw + w;
        g.fx.emit(h.x, h.y, h.z, sin(a) * v, -1.6 + R() * 1.8, cos(a) * v, R() < 0.3 ? L.hi : R() < 0.7 ? L.hue : L.deep, 0.2 + R() * 0.26, 0.6 + R() * 0.25, -1.4);
      }
      for (const { R } of monsterEvents(m, 'breathfire', 26)) {
        const a = m.yaw + [-0.4, 0, 0.4][(R() * 3) | 0];
        const d = 8 + R() * 17;
        g.vfx.plume(m.x + sin(a) * d, m.y + 0.3, m.z + cos(a) * d, { color: [L.hue, L.hi, L.deep], count: 3, spread: 1.4, out: 0.8, up: 4.4, size: 1.2, life: 0.55, grow: 1.6, alpha: 0.85, lift: 2.4, drag: 1, hot: 1, dir: { x: sin(a) * 5, z: cos(a) * 5 } });
      }
    },
    strike(m, { g, s, x, y, z, lines, point, sfx, shake }) {
      const h = point(4.6, 1.1);
      for (const [k, a] of lines.entries()) {
        const far = { x: x + sin(a) * s.l, y: y + 0.6, z: z + cos(a) * s.l };
        for (const t of [0, 0.22, 0.46, 0.7]) later(g, t + k * 0.03, () => beam(g, L, h, far, 3 - t * 1.6, 0.36));
        lane(g, L, x, y, z, a, 7, s.l, s.w, { secs: 0.24, k: 1, streak: false });
        g.vfx.flash(x + sin(a) * 13, y + 2, z + cos(a) * 13, L.hue, 5, 0.9, 18);
      }
      g.vfx.glow?.(h.x, h.y, h.z, L.hi, 7, 0.9, { grow: 0.4 });
      sfx(70, 1.3, 'sawtooth', 0.2, -24);
      sfx(410, 1.1, 'triangle', 0.12, 260);
      shake(0.8);
    },
  },
  // Coiled the other way on his four feet with his tail laid up beside him; and it goes round the hall once.
  tailwheel: {
    rows: [
      [-1.2, null],
      [-0.7, COILED],
      [-0.34, but(COILED, { y: -15, spin: -0.95, ty: 0.48, turn: -0.18 })],
      [0, P({ y: -9, fwd: 0, z: 0.1, nx: 0.8, ny: 0.34, ns: 0.3, hx: -0.7, hy: 0.3, jaw: 0.5, tx: 0.42, ty: -0.13, tc: -0.035, spin: TAU * 0.5, up: 3, open: 0.55, lift: 0.75, sweep: -0.2, fl: on(4, 2, 7), fr: on(-3, 2, 7), bl: on(3, 2, 7), br: on(-3, 2, 7) }), 'in'],
      [0.3, P({ y: -11, z: 0.06, nx: 0.7, ny: 0.2, ns: 0.3, hx: -0.6, hy: 0.2, jaw: 0.4, tx: 0.42, ty: -0.12, tc: -0.03, spin: TAU * 1.02, open: 0.5, lift: 0.8, sweep: -0.2, fl: on(6, 0, 7), fr: on(-2, 0, 7), bl: on(3, 0, 7), br: on(-4, 0, 7) }), 'out'],
      [0.6, P({ y: -9, nx: 0.4, ns: 0.3, hx: -0.3, jaw: 0.2, tx: 0.2, ty: 0.12, spin: TAU, open: 0.3, lift: 0.9, fl: on(5, 0, 5), fr: on(-1, 0, 5), bl: on(3, 0, 5), br: on(-3, 0, 5) })],
      [1.15, null],
    ],
    strike(m, { g, s, x, y, z, yaw, sfx, shake }) {
      // The light off the end of it, all the way round in a quarter of a second.
      for (let k = 0; k < 8; k++) later(g, k * 0.034, () => {
        const a = yaw + PI + (k - 3) * (TAU / 8);
        edge(g, L, x, y + 0.9, z, a, s.r - 0.8, { sweep: 1.1, thick: 3.2, life: 0.32 });
        edge(g, GOLD, x, y + 1.3, z, a, s.r * 0.72, { sweep: 1, thick: 1.6, life: 0.24 });
        const d = s.r * 0.72;
        scatter(g, x + sin(a) * d, y + 0.5, z + cos(a) * d, GOLD.chips, 6, 7, 0.15, 0.8, 9, 3);
      });
      hoop(g, GOLD, x, y, z, s.r0, s.r, { secs: 0.26, n: 16, k: 0.7 });
      sfx(96, 0.7, 'sawtooth', 0.22, -50);
      sfx(300, 0.34, 'triangle', 0.12, -200);
      shake(0.8);
    },
  },
  // Up on his hind legs with both wings behind him like a sunrise; and down behind them.
  wingbeat: {
    rows: [
      [-1.1, null],
      [-0.52, P({ y: 1, fwd: -5, rear: 0.62, nx: -0.12, ns: 0.4, hx: -0.4, jaw: 0.3, tx: 0.1, tc: 0.06, ...RAISED, sun: 1.12, fl: FL(-0.7, 0.9, 0.5, 0.5, 0.3), fr: FR(-0.9, 0.7, 0.4, 0.5, 0.3), bl: on(5, 0, 5), br: on(2, 0, 5) })],
      [-0.13, P({ y: 2, fwd: -7, rear: 0.74, nx: -0.12, ns: 0.45, hx: -0.5, jaw: 0.45, tx: 0.1, tc: 0.07, ...RAISED, sweep: -0.6, sun: 1.16, fl: FL(-0.9, 0.8, 0.4, 0.5, 0.35), fr: FR(-1.1, 0.6, 0.3, 0.5, 0.35), bl: on(5, 0, 5), br: on(2, 0, 5) })],
      [0, P({ y: -11, fwd: 9, x: 0.12, nx: 0.7, ns: 0.3, hx: -0.75, jaw: 0.8, tx: 0.5, ...THROWN, fl: on(12, 0, 6), fr: on(9, 0, 6), bl: on(-3, 0, 5, 0.2), br: on(-7, 0, 5, 0.2) }), 'in'],
      [0.18, P({ y: -13, fwd: 8, x: 0.12, nx: 0.8, ns: 0.3, hx: -0.8, jaw: 0.6, tx: 0.45, ...THROWN, sweep: 1.15, lift: 0.08, fl: on(12, 0, 6), fr: on(9, 0, 6), bl: on(-3, 0, 5, 0.1), br: on(-7, 0, 5, 0.1) }), 'out'],
      [0.6, P({ y: -7, fwd: 3, nx: 0.3, ns: 0.2, hx: -0.3, jaw: 0.2, tx: 0.2, open: 0.8, lift: 0.5, tilt: -0.4, sweep: 0.3, fl: on(9, 0, 4), fr: on(6, 0, 4), bl: on(-1, 0, 3), br: on(-4, 0, 3) })],
      [1.15, null],
    ],
    strike(m, { g, s, x, y, z, yaw, sfx, shake }) {
      const [cx, cz] = [cos(yaw), -sin(yaw)];
      // The air itself, five yards broad and three abreast, with everything that was on the floor in it.
      for (const w of [-6.4, -3.2, 0, 3.2, 6.4]) {
        const [ox, oz] = [x + cx * w, z + cz * w];
        lane(g, LOOKS.steam, ox, y, oz, yaw, 3.5, s.l, 3, { secs: 0.22, k: 0.42, tear: false });
        for (let k = 0; k < 3; k++) later(g, k * 0.06, () => edge(g, k % 2 ? GOLD : LOOKS.steam, ox + sin(yaw) * (3 + k * 4), y + 0.8 + k * 0.4, oz + cos(yaw) * (3 + k * 4), yaw, 2.8, { sweep: 1.5, thick: 0.9, life: 0.3 }));
      }
      for (const w of [-0.34, 0, 0.34]) gust(g, x, y, z, yaw + w, s.l, { chips: GOLD.chips, dust: GOLD.dust }, { wide: 0.6 });
      boom(g, GOLD, x + sin(yaw) * 5, y, z + cos(yaw) * 5, 3.6, { k: 0.8 });
      sfx(58, 0.8, 'sawtooth', 0.24, -30);
      sfx(190, 0.5, 'triangle', 0.14, -120);
      shake(0.9);
    },
  },
  // Head back, wings wide, and a note that shakes the works off their pins.
  fallingworks: {
    rows: [
      [-1.4, null],
      [-0.86, P({ y: -13, fwd: 2, x: 0.05, nx: 0.95, ns: 0.4, hx: -0.4, jaw: 0, tx: 0.1, open: 0.1, lift: 0.9, sun: 1.1, fl: on(5, 0, 4), fr: on(2, 0, 4), bl: on(3, 0, 4), br: on(0, 0, 4) })],
      [-0.56, ROAR, 'out'],
      [-0.1, but(ROAR, { nx: -0.7, rear: 0.4, jaw: 1.12 })],
      [0, but(ROAR, { y: -9, nx: -0.5, rear: 0.3, jaw: 0.9, lift: 0.3 }), 'in'],
      [0.5, but(ROAR, { y: -7, nx: -0.4, rear: 0.24, jaw: 0.6, lift: 0.45 })],
      [1.3, null],
    ],
    body(p, at) {
      if (at < -0.56 || at > 0.3) return;
      const k = min(1, (at + 0.56) / 0.1) * (1 - clamp01((at - 0.05) / 0.25));
      p.head.rotation.z += sin(at * 71) * 0.04 * k;
      p.jaw.rotation.x += sin(at * 63) * 0.05 * k;
      p.wings.forEach((w) => { w.root.rotation.z += sin(at * 44) * 0.03 * k * w.side; });
    },
    stage(put, at, { m }) {
      if (at < -0.62 || at > 0.98) return;
      const o = from(m);
      G.kit.spots('fallingworks', o.x, o.z, o.yaw).forEach((q, k) => {
        const u = clamp01((at + 0.62) / 0.62);
        const make = WORKS[(k * 3 + (k > 3 ? 1 : 0)) % WORKS.length];
        const size = 1 - ease3(clamp01((at - 0.72) / 0.24));
        // Turning over as it comes, and heeled over in the floor where it stops.
        const turn = k * 1.7 + (1 - u) * (3 + (k % 3));
        const lean = [0.5, -0.36, 0.28, -0.6][k % 4];
        put(`w${k}`, make, q.x, m.y + 1.5 + 19 * (1 - u * u) - max(0, at) * 0.4, q.z, { ry: turn, rx: lean + (1 - u) * 2.2 * (k % 2 ? 1 : -1), rz: at > 0 ? sin(at * 46 + k) * 0.06 * max(0, 1 - at * 4) : 0, s: size });
      });
    },
    live(m, i) {
      if (i.at < -0.56 || i.at > 0) return;
      const g = m.game;
      for (const { R } of monsterEvents(m, 'roar', 16)) {
        const h = i.point(2.7, 5.2);
        g.vfx.ring(h.x, h.y + R() * 0.4, h.z, { color: R() < 0.5 ? L.hi : L.hue, r0: 0.6, r1: 7, life: 0.4, thick: 0.12, gain: 0.7 });
      }
      // Grit out of the roof over every mark.
      const o = from(m);
      const at = G.kit.spots('fallingworks', o.x, o.z, o.yaw);
      for (const { R } of monsterEvents(m, 'grit', 60)) {
        const q = at[(R() * at.length) | 0];
        g.fx.emit(q.x + (R() - 0.5) * 4, m.y + 11, q.z + (R() - 0.5) * 4, 0, -9 - R() * 6, 0, GOLD.chips[(R() * 3) | 0], 0.08 + R() * 0.08, 0.8, 8);
      }
    },
    strike(m, { g, marks, sfx, shake }) {
      marks.forEach((q, k) => later(g, (k % 3) * 0.02, () => {
        boom(g, GOLD, q.x, q.y, q.z, q.r, { k: 1, light: k % 3 ? 0 : 4 });
        g.vfx.plume(q.x, q.y + 0.1, q.z, { color: [GOLD.dust, L.dust], count: 7, spread: 1.6, out: 2.6, up: 1.4, size: 1.1, life: 1.2, grow: 2.2, alpha: 0.45, ring: true });
      }));
      sfx(46, 0.9, 'square', 0.24, -20);
      for (let k = 0; k < 6; k++) later(g, k * 0.05, () => sfx([523, 392, 659, 440, 330, 587][k], 0.5, 'triangle', 0.09, -40));
      shake(1);
    },
  },
};

/**
 * The Twelve Strokes: he goes up off the floor with both wings out and his neck straight ahead of him, and is the hand of
 * the clock (its ticks, and how high he is, are in specials/sunwyrm.js); and at the last stroke he comes down on the dial.
 */
const HAND = P({ y: 0, x: 0.1, nx: 1.12, ns: 0.42, hx: -0.8, jaw: 0.9, tx: 0.3, tc: -0.01, open: 1, lift: 0.16, tilt: 0, sweep: -0.1, sun: 1.3, fl: FL(0.5, -0.9, 0.9, 0.7, 0.1), fr: FR(0.5, -0.9, 0.9, 0.7, 0.1), bl: BL(0.75, 0.9, 1.1, 0.8, 0.1), br: BR(0.75, 0.9, 1.1, 0.8, 0.1) });
const WOUND = P({ y: -17, fwd: 0, x: 0.02, nx: 0.7, ns: 0.6, hx: -0.5, jaw: 0.1, tx: 0.24, open: 0.9, lift: 1.05, sweep: -0.35, sun: 1.36, fl: on(5, 0, 5), fr: on(3, 0, 5), bl: on(3, 0, 5), br: on(1, 0, 5) });
const LANDED = P({ y: -20, fwd: 2, x: 0.05, nx: 1.0, ns: 0.4, hx: -0.8, jaw: 0.8, tx: 0.3, open: 1, lift: 0.02, tilt: -0.5, sweep: 0.3, sun: 1.1, fl: on(10, 0, 9), fr: on(8, 0, 9), bl: on(-1, 0, 8), br: on(-3, 0, 8) });
const SPECIAL = [
  [-1.3, null], [-0.7, WOUND], [-0.16, but(WOUND, { y: -19, lift: 1.2 })], [0.04, HAND, 'out'], [1.3, HAND],
  [1.48, but(HAND, { x: -0.16, nx: 0.3, hx: -0.3, lift: 1.1, sweep: -0.4, fl: FL(-0.9, 0.2, 0.2, 0.4, 0.3), fr: FR(-0.9, 0.2, 0.2, 0.4, 0.3), bl: BL(-0.3, 0.5, -0.1, 0.2, 0.2), br: BR(-0.3, 0.5, -0.1, 0.2, 0.2) })],
  [1.65, LANDED, 'in'], [2.0, but(LANDED, { y: -17 })], [3.0, null],
];

const body = fourBody({
  type: 'sunwyrm', scale: B.scale, dust: L.dust, kit: G.kit, rage: G.rage, ring: G.ring, inside: () => true,
  stand: STAND, sit: LAIN, more: MORE, moves, level: [0.5, 0.4], special: SPECIAL,
  gait: { duty: 0.66, lift: 7, bob: 1, roll: 0.035, nod: 0.05 },
  idle(T, t, { rest, g }) {
    // He breathes slowly, and what is in him with him.
    const b = sin(t * 1.05);
    T.sun += b * 0.03;
    T.ns += b * 0.05;
    T.lift += b * 0.035 + 0.05 * g * sin(t * 2.4);
    T.ty += sin(t * 0.6) * 0.06 * (1 - rest);
    T.jaw += 0.05 + max(0, sin(t * 0.37) - 0.86) * 3;
    // Now and then he stretches his wings a little way, and puts them back.
    const s = ease3(clamp01((sin(t * 0.29 + 1) - 0.8) * 6)) * (1 - g);
    T.open += s * 0.32;
    T.lift += s * 0.14;
  },
  // The spring goes; he rears with his wings out, comes down on his breast, and lays his neck along the floor. The sun
  // gets out through the top of the cage and is gone.
  fall: [
    [0, null],
    [0.45, P({ y: -3, fwd: -4, rear: 0.5, nx: -0.6, hx: -0.4, jaw: 1, tx: 0, ...RAISED, sun: 1.5, fl: FL(-0.9, 0.5, 0.3, 0.5, 0.3), fr: FR(-0.6, 0.9, 0.4, 0.5, 0.2), bl: on(6, 0, 5), br: on(3, 0, 5) }), 'out'],
    [0.95, P({ y: -21, fwd: 6, x: 0.08, nx: 0.7, ns: 0.4, hx: -0.4, jaw: 0.5, tx: 0.36, open: 1, lift: 0.3, sweep: -0.1, sun: 1.2, out: 4, fl: on(14, 0, 8), fr: on(11, 0, 8), bl: on(4, 0, 9), br: on(2, 0, 9) }), 'in'],
    [1.55, P({ y: -21.5, fwd: 6, x: 0.05, z: 0.05, nx: 1.52, ny: 0.35, ns: 0.62, hx: -1.42, hz: 0.24, jaw: 0.34, tx: 0.42, ty: 0.06, open: 1, lift: -0.13, tilt: 0.05, sweep: 0.05, sun: 0.8, out: 42, fl: on(14, 0, 8), fr: on(11, 0, 8), bl: on(4, 0, 9), br: on(2, 0, 9) }), 'in'],
  ],
  last(m, at) {
    const g = m.game;
    chime(g, 262, 0.12, 6);
    scatter(g, at.x, at.y, at.z, GOLD.chips, 46, 8, 0.18, 1.4, 9, 5);
    // What was in him, on its way up.
    g.vfx.flash(at.x, at.y + 8, at.z, L.hi, 8, 0.7, 30);
    for (let k = 0; k < 3; k++) g.vfx.ring(at.x, at.y + 5 + k * 3, at.z, { color: k % 2 ? L.hue : L.hi, r0: 0.5, r1: 9 - k * 2, life: 0.8, thick: 0.2, delay: k * 0.12 });
    g.vfx.prism(at.x, at.y, at.z, { color: L.hue, core: L.hi, w: 2.4, h: 22, rise: 0.12, hold: 0.3, fall: 0.7, taper: 0.4, alpha: 0.8, kind: 'light' });
  },
  extra(p, i) {
    const { T, t } = i;
    poseWings(p.wings, T);
    for (const w of p.cogs) w.g.rotation.x = i.drive * w.turn;
    // The Sun Engine goes on turning in him whatever he does.
    const { core, shell } = p.sun;
    const base = (p.sun.base ??= core.position.y);
    const beat = 1 + sin(t * 2.1) * 0.025;
    core.position.y = base + T.out * p.unit;
    core.rotation.set(t * 0.31, t * 0.5, 0);
    core.scale.setScalar(max(0.02, min(1.12, 0.5 + T.sun * 0.5) * beat * (T.out > 8 ? 1 - ease3(clamp01((T.out - 20) / 22)) * 0.96 : 1)));
    // The shell only turns level, or its rays would foul his ribs.
    shell.rotation.y = i.drive * 0.35;
    p.crown.rotation.z = sin(t * 0.8) * 0.03;
    p.crown.scale.setScalar(1 + (T.sun - 1) * 0.35);
  },
});

export default makeGrand('sunwyrm', {
  look: L,
  height: 5.9,
  rageText: 'THE MAINSPRING UNWINDS',
  flare: [0.34, 0.17, 0.02],
  build: buildSunwyrm,
  body,
  head: { fwd: 4, up: 4.3 },
  tones: { wyrmbite: [104, 0.5, 'sawtooth'], sunbreath: [66, 1.3, 'triangle'], tailwheel: [82, 0.8, 'sawtooth'], wingbeat: [52, 0.9, 'triangle'], fallingworks: [196, 1.3, 'sawtooth'] },
  strikes: Object.fromEntries(Object.entries(moves).map(([k, v]) => [k, v.strike])),
  live(m, i) {
    // Sparks up through his ribs, and more of them as he is roused.
    rise(m, L, i.point(0.05, 2.1), { rate: i.enraged ? 34 : i.wind || i.hit ? 20 : 8, r: 1.3, up: 2.6, size: 0.12, life: 1, key: 'embers' });
    moves[i.wind || i.hit]?.live?.(m, i);
  },
});

