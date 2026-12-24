import { GRAND_BOSSES, GRAND_KITS, GRAND_KITS_BY_DEN } from '../../../data/grandBosses.js';
import { monsterEvents } from '../../monsterDice.js';
import { ease } from '../../forgeKit.js';
import { makeGrand } from '../brain.js';
import { MASONRY, buildNoctharyx, quill } from '../forms/gargoyle.js';
import { arm, dangle, free, on, posesOf, twoBody } from '../forms/twoLegs.js';
import { LOOKS, boom, chime, edge, gather, hoop, lane, later, scatter, thud, tone } from '../looks.js';

/**
 * Noctharyx, the Belfry Fiend (src/data/grandBosses.js). It rakes with one hand and then the other; it gets up on the
 * air and comes down the length of the tower bell first; it hits its own bell with its fist, and the sound of that is
 * out by the walls before it is loud underneath; it beats its wings, and what comes off them is slate; and it puts its
 * head back and calls, and the tower, which it is part of, lets go of some of itself.
 */
const B = GRAND_BOSSES.belfryfiend;
const G = GRAND_KITS.belfryfiend;
const KIT = G.kit;
const L = LOOKS.stone;
const BRONZE = LOOKS.bell;
const { sin, cos, max, min, PI } = Math;
const TAU = PI * 2;
const clamp01 = (v) => max(0, min(1, v));
const lerp = (a, b, k) => a + (b - a) * k;

/** Its own: `wo` how far the wings are open (0 shut behind it, 1 out flat), `wu` how far up they are, `wf` how far round to the front. */
const P = posesOf({ wo: 0, wu: 0, wf: 0 });

const STAND = P({
  y: -7, fwd: -3, x: 0.24, sx: 0.22, nx: -0.05, hx: 0.02, tx: 0.1, wo: 0.16, wu: 0.06,
  R: arm(-0.34, 0.24, -0.62, { w: 0.1 }), L: arm(-0.2, 0.26, -0.72, { w: 0.1 }),
  r: on(-5, 0, 2.4), l: on(5, 0, 2.4),
});
/** With nobody there it is what it was made to be: squatting on its heels, its hands between its feet, looking out. */
const SIT = P({
  y: -21, fwd: -7, x: 0.42, sx: 0.36, nx: -0.12, hx: -0.06, tx: 0.7, tc: 0.1, wo: 0.04, wu: 0.12,
  R: arm(-1.0, 0.02, -0.38, { w: -0.95, g: -0.5 }), L: arm(-1.0, 0.02, -0.38, { w: -0.95, g: -0.5 }),
  r: on(0, 0, 6), l: on(0, 0, 6),
});

const from = (m) => m.windAt || m;

const moves = {
  // One hand, and as that is noticed the other.
  talons: {
    rows: [
      [-0.7, null],
      [-0.4, P({ y: -10, fwd: -5, x: 0.1, turn: -0.2, sx: 0.02, sy: -0.55, sz: 0.1, nx: 0.05, ny: 0.5, jaw: 0.3, wo: 0.7, wu: 0.5, R: arm(-1.9, 0.95, -0.9, { g: -1, w: -0.4 }), L: arm(-0.7, 0.3, -1.1, { g: -0.6 }), r: on(-9, 0, 3), l: on(9, 0, 3) }), 'out'],
      [-0.1, P({ y: -9, fwd: -8, x: 0.06, turn: -0.26, sx: -0.04, sy: -0.7, sz: 0.14, nx: 0.05, ny: 0.62, jaw: 0.55, wo: 0.8, wu: 0.66, R: arm(-2.3, 1.05, -0.8, { g: -1, w: -0.5 }), L: arm(-0.6, 0.36, -1.2, { g: -0.6 }), r: on(-9, 0, 3), l: on(9, 0, 3) })],
      [0, P({ y: -15, fwd: 9, x: 0.42, turn: 0.2, sx: 0.4, sy: 0.4, nx: -0.1, ny: -0.3, jaw: 0.7, wo: 0.7, wu: -0.1, wf: 0.2, R: arm(-1.1, -0.1, -0.2, { y: 0.6, g: -0.5, w: 0.2 }), L: arm(-1.2, 0.9, -0.9, { g: -1 }), r: on(-9, 0, 3, 0.4), l: on(13, 0, 3) }), 'in'],
      [0.16, P({ y: -15, fwd: 12, x: 0.44, turn: -0.22, sx: 0.42, sy: -0.5, nx: -0.1, ny: 0.4, jaw: 0.8, wo: 0.8, wu: 0.1, wf: 0.1, R: arm(-0.1, 0.4, -0.7), L: arm(-1.05, -0.1, -0.2, { y: 0.6, g: -0.5, w: 0.2 }), r: on(-9, 0, 3, 0.4), l: on(13, 0, 3) }), 'in'],
      [0.36, P({ y: -14, fwd: 11, x: 0.4, turn: -0.2, sx: 0.4, sy: -0.5, nx: -0.1, ny: 0.4, jaw: 0.4, wo: 0.7, wu: 0.2, R: arm(-0.1, 0.4, -0.7), L: arm(-0.8, -0.1, -0.3, { y: 0.6, g: -0.3, w: 0.2 }), r: on(-9, 0, 3, 0.4), l: on(13, 0, 3) })],
      [0.8, null],
    ],
    strike(m, { g, yaw, marks: [q], point, sfx, shake }) {
      const at = point(0.3, 0.7);
      for (const k of [0, 1]) later(g, k * 0.15, () => {
        for (const j of [0, 1, 2]) edge(g, L, at.x, at.y + 1 - j * 0.62, at.z, yaw + (k ? 0.24 : -0.24), 6 - j * 0.3, { sweep: 1.9, thick: 0.5, life: 0.22 });
        scatter(g, q.x, q.y + 1, q.z, L.chips, 10, 6, 0.12, 0.6, 9, 3);
        sfx(k ? 520 : 640, 0.18, 'sawtooth', 0.09, -380);
      });
      boom(g, L, q.x, q.y, q.z, q.r, { k: 0.8 });
      thud(g, 58, 420, 0.18);
      shake(0.44);
    },
  },
  // Down on its hams, and up; it turns over at the top; and the bell gets there first.
  belldive: {
    carry: [-0.42, 0.03, 62],
    rows: [
      [-1.05, null],
      [-0.66, P({ y: -19, fwd: -6, x: 0.5, sx: 0.4, nx: -0.3, hx: -0.2, jaw: 0.2, tx: 0.3, wo: 1, wu: 0.55, wf: -0.2, R: arm(0.6, 0.4, -0.6), L: arm(0.6, 0.4, -0.6), r: on(0, 0, 4), l: on(2, 0, 4) }), 'out'],
      [-0.42, P({ y: -22, fwd: -7, x: 0.56, sx: 0.44, nx: -0.34, hx: -0.24, jaw: 0.3, tx: 0.3, wo: 1, wu: 0.78, wf: -0.2, R: arm(0.8, 0.44, -0.5), L: arm(0.8, 0.44, -0.5), r: on(0, 0, 4), l: on(2, 0, 4) })],
      [-0.28, P({ y: 2, x: 0.3, sx: -0.1, nx: -0.2, jaw: 0.5, tx: 0.5, wo: 1, wu: -0.7, wf: 0.1, R: arm(0.4, 0.5, -0.3), L: arm(0.4, 0.5, -0.3), r: free(0.4, 0.4, -0.3, 0.8, 0.1), l: free(0.3, 0.6, -0.3, 0.8, 0.1) }), 'out'],
      [-0.1, P({ y: 6, x: 1.3, sx: -0.1, nx: -0.4, hx: -0.4, jaw: 0.8, tx: 0.2, tc: 0, wo: 0.42, wu: 0.3, R: arm(0.5, 0.3, -0.2), L: arm(0.5, 0.3, -0.2), r: free(0.3, 0.3, -0.2, 0.9, 0.1), l: free(0.2, 0.4, -0.2, 0.9, 0.1) })],
      [0, P({ y: -13, fwd: 2, x: 0.86, sx: 0.3, nx: -0.4, hx: -0.4, jaw: 0.9, tx: 0.5, wo: 0.8, wu: 0.7, R: arm(-1.9, 0.36, -0.2, { g: -0.8, w: -0.4 }), L: arm(-1.9, 0.36, -0.2, { g: -0.8, w: -0.4 }), r: on(-7, 0, 5, 0.4), l: on(-1, 0, 5) }), 'in'],
      // It ploughs on a way, its wings up to stop itself.
      [0.16, P({ y: -20, fwd: -2, x: 0.56, sx: 0.5, nx: -0.3, hx: -0.3, jaw: 0.6, tx: 0.6, wo: 1, wu: 0.8, wf: 0.3, R: arm(-1.35, 0.3, -0.24, { g: -0.6, w: -0.5 }), L: arm(-1.35, 0.3, -0.24, { g: -0.6, w: -0.5 }), r: on(1, 0, 6), l: on(6, 0, 6) }), 'out'],
      [0.5, P({ y: -19, fwd: -3, x: 0.5, sx: 0.46, nx: -0.3, hx: -0.3, jaw: 0.4, tx: 0.6, wo: 0.9, wu: 0.66, wf: 0.2, R: arm(-1.25, 0.3, -0.26, { g: -0.5, w: -0.5 }), L: arm(-1.25, 0.3, -0.26, { g: -0.5, w: -0.5 }), r: on(1, 0, 6), l: on(6, 0, 6) })],
      [1.2, null],
    ],
    live(m, i) {
      if (i.at < -0.42) gather(m, L, i.point(0, 0.2), { rate: 14, r: 3 });
    },
    strike(m, { g, s, x, y, z, yaw, sfx, shake }) {
      const o = from(m);
      lane(g, L, o.x, y, o.z, o.yaw ?? yaw, 1.6, s.l, s.w, { secs: 0.24, k: 0.8 });
      boom(g, L, x, y, z, s.w * 0.6, { k: 1.1 });
      thud(g, 36, 260, 0.28);
      sfx(330, 0.8, 'triangle', 0.14, -30);
      sfx(660, 0.4, 'sine', 0.06, -20);
      shake(0.8);
    },
  },
  // It holds the bell off its chest with the one hand, and with the other hits it.
  toll: {
    rows: [
      [-1.25, null],
      [-0.86, P({ y: -9, fwd: -2, x: 0.1, turn: -0.12, sx: 0.1, sy: -0.4, nx: 0.24, ny: 0.24, hx: 0.24, jaw: 0, wo: 0.5, wu: 0.4, R: arm(0.3, 0.62, -1.9, { g: 1, w: 0.1 }), L: arm(-0.86, 0.06, -1.1, { y: 0.24, g: 0.4 }), r: on(-8, 0, 4), l: on(7, 0, 4) }), 'out'],
      [-0.14, P({ y: -8, fwd: -5, x: 0, turn: -0.24, sx: -0.08, sy: -0.75, sz: 0.1, nx: 0.2, ny: 0.55, hx: 0.2, jaw: 0.2, wo: 0.9, wu: 0.66, wf: -0.2, R: arm(0.75, 0.75, -2.1, { g: 1, w: 0.1 }), L: arm(-1.0, 0.06, -0.9, { y: 0.24, g: 0.4 }), r: on(-8, 0, 4), l: on(7, 0, 4) })],
      [0, P({ y: -12, fwd: 4, x: 0.24, turn: 0.16, sx: 0.2, sy: 0.5, nx: -0.1, ny: -0.3, hx: -0.1, jaw: 0.9, wo: 1, wu: 0.1, wf: 0.3, R: arm(-0.74, 0.04, -1.5, { y: 0.36, g: 1, w: 0.3 }), L: arm(-0.5, 0.7, -0.6, { g: -0.8 }), r: on(-8, 0, 4, 0.3), l: on(10, 0, 4) }), 'in'],
      [0.14, P({ y: -10, fwd: 1, x: 0.06, turn: 0.1, sx: -0.12, sy: 0.3, nx: -0.24, ny: -0.1, hx: -0.3, jaw: 1, wo: 1, wu: 0.4, wf: 0, R: arm(-0.3, 0.8, -0.9, { g: 0.6 }), L: arm(-0.3, 0.9, -0.7, { g: -0.8 }), r: on(-8, 0, 4), l: on(10, 0, 4) }), 'out'],
      [0.6, P({ y: -10, fwd: 0, x: 0.06, sx: -0.1, nx: -0.24, hx: -0.3, jaw: 0.8, wo: 1, wu: 0.5, wf: 0, R: arm(-0.3, 0.8, -0.9), L: arm(-0.3, 0.9, -0.7, { g: -0.6 }), r: on(-8, 0, 4), l: on(10, 0, 4) })],
      [1.2, null],
    ],
    shiver(p, at) {
      // The whole of it hums, being stone.
      if (at < 0 || at > 0.8) return;
      const k = sin(at * 96) * 0.022 * (1 - at / 0.8);
      p.chest.rotation.z += k;
      p.head.rotation.z -= k * 2;
      p.wings.forEach((w) => { w.a.rotation.z += k * 1.6; });
    },
    live(m, i) {
      if (i.at < -0.1) gather(m, BRONZE, i.point(0.42, 1.38), { rate: 16, r: 1.8, size: 0.09 });
    },
    strike(m, { g, s, x, y, z, point, sfx, shake }) {
      const at = point(0.42, 1.38);
      scatter(g, at.x, at.y, at.z, [BRONZE.hi, 0xffffff, BRONZE.hue], 22, 6, 0.1, 0.5, 5, 2);
      for (let k = 0; k < 3; k++) later(g, k * 0.13, () => { g.vfx.ring(x, at.y - k * 0.8, z, { color: k ? BRONZE.hue : BRONZE.hi, r0: 0.8, r1: s.r - k * 1.6, life: 0.44, thick: 0.12 }); });
      hoop(g, BRONZE, x, y, z, s.r0, s.r, { secs: 0.24, n: 16, k: 0.7, heave: true });
      // Cracked: two notes that ought to be one.
      sfx(196, 1.8, 'triangle', 0.22, -4);
      sfx(208, 1.7, 'sine', 0.16, -2);
      sfx(98, 2, 'sine', 0.2, -1);
      later(g, 0.02, () => tone(g, 588, 0.6, 'square', 0.03, -30));
      thud(g, 52, 700, 0.14);
      shake(0.62);
    },
  },
  // Its wings go back as far as they will, and come round, and again; and there is that much less of them.
  stonegale: {
    rows: [
      [-1.1, null],
      [-0.7, P({ y: -10, fwd: -3, x: 0, sx: -0.14, nx: 0.1, hx: 0.1, jaw: 0.1, tx: 0.2, wo: 1, wu: 0.3, wf: -0.5, R: arm(0.3, 0.6, -0.8), L: arm(0.3, 0.6, -0.8), r: on(-6, 0, 5), l: on(6, 0, 5) }), 'out'],
      [-0.12, P({ y: -13, fwd: -8, x: -0.1, sx: -0.3, nx: 0.16, hx: 0.16, jaw: 0.3, tx: 0.3, wo: 1, wu: 0.62, wf: -0.85, R: arm(0.6, 0.7, -0.7), L: arm(0.6, 0.7, -0.7), r: on(-6, 0, 5), l: on(6, 0, 5) })],
      [0, P({ y: -14, fwd: 6, x: 0.34, sx: 0.34, nx: -0.3, hx: -0.24, jaw: 0.8, wo: 1, wu: -0.12, wf: 1.0, R: arm(-0.6, 0.5, -1.4), L: arm(-0.6, 0.5, -1.4), r: on(-6, 0, 5, 0.3), l: on(10, 0, 5) }), 'in'],
      [0.18, P({ y: -13, fwd: 3, x: 0.2, sx: 0.12, nx: -0.2, hx: -0.14, jaw: 0.6, wo: 1, wu: 0.5, wf: -0.3, R: arm(-0.3, 0.6, -1.2), L: arm(-0.3, 0.6, -1.2), r: on(-6, 0, 5), l: on(10, 0, 5) })],
      [0.36, P({ y: -14, fwd: 6, x: 0.34, sx: 0.32, nx: -0.3, hx: -0.24, jaw: 0.8, wo: 1, wu: -0.1, wf: 0.95, R: arm(-0.6, 0.5, -1.4), L: arm(-0.6, 0.5, -1.4), r: on(-6, 0, 5, 0.3), l: on(10, 0, 5) }), 'in'],
      [0.62, P({ y: -11, fwd: 2, x: 0.24, sx: 0.2, nx: -0.1, jaw: 0.3, wo: 0.8, wu: 0.3, wf: 0, R: arm(-0.3, 0.4, -0.9), L: arm(-0.3, 0.4, -0.9), r: on(-6, 0, 4), l: on(8, 0, 4) })],
      [1.15, null],
    ],
    stage(put, s, { m }) {
      if (s < -0.04 || s > 1.3) return;
      const o = from(m);
      const k = KIT.skills.stonegale;
      for (let i = 0; i < 18; i++) {
        const lane3 = (i % 3) - 1;
        const beat = i < 9 ? 0 : 0.36;
        const t = s - beat - Math.floor((i % 9) / 3) * 0.035;
        if (t < 0) continue;
        const a = o.yaw + lane3 * k.spread;
        // Each comes down somewhere of its own, on its point, and stands there.
        const land = lerp(5, k.l - 0.6, ((i * 5 + 2) % 18) / 17);
        const off = (((i * 7) % 5) / 4 - 0.5) * (k.w * 0.66);
        const f = clamp01(t / (land / 46));
        const d = lerp(2, land, f);
        const y = f < 1 ? lerp(3.4, 0.55, f * f) : 0.55;
        const gone = ease(1.0, 1.3, s);
        put(`quill${i}`, quill, o.x + sin(a) * d + cos(a) * off * f, m.y + y - gone * 0.8, o.z + cos(a) * d - sin(a) * off * f, { ry: a, rx: f < 1 ? 0.14 : 0.95 + (i % 4) * 0.08, rz: f < 1 ? t * 26 + i : (i % 5) * 0.4, s: 1.15 });
      }
    },
    strike(m, { g, s, x, y, z, lines, point, shake }) {
      for (const [k, wait] of [0, 0.34].entries()) later(g, wait, () => {
        lines.forEach((a) => lane(g, L, x, y, z, a, 2.2, s.l, s.w, { secs: 0.24, k: k ? 0.3 : 0.5, tear: false, streak: !k }));
        const at = point(0.5, 1);
        scatter(g, at.x, at.y, at.z, L.chips, 18, 9, 0.13, 0.7, 6, 2);
        tone(g, 150, 0.36, 'sawtooth', 0.1, -90);
        for (let j = 0; j < 5; j++) later(g, 0.1 + j * 0.03, () => tone(g, 1300 + (j % 3) * 260, 0.05, 'triangle', 0.05, -400));
        thud(g, 70, 240, 0.12);
        shake(k ? 0.24 : 0.42);
      });
    },
  },
  // Head back, wings up, and a note no bell has; then both fists on the floor, and the roof has heard.
  masonry: {
    rows: [
      [-1.25, null],
      [-0.84, P({ y: -3, fwd: -3, x: -0.02, sx: -0.24, nx: -0.4, hx: -0.4, jaw: 0.9, tx: 0.2, wo: 1, wu: 0.66, wf: 0.1, R: arm(-1.0, 1.1, -1.2, { g: -0.8 }), L: arm(-1.0, 1.1, -1.2, { g: -0.8 }), r: on(-4, 0, 4), l: on(4, 0, 4) }), 'out'],
      [-0.4, P({ y: -2, fwd: -4, x: -0.06, sx: -0.3, nx: -0.44, hx: -0.44, jaw: 1, tx: 0.2, wo: 1, wu: 0.8, wf: 0.1, R: arm(-1.1, 1.2, -1.2, { g: -0.8 }), L: arm(-1.1, 1.2, -1.2, { g: -0.8 }), r: on(-4, 0, 4), l: on(4, 0, 4) })],
      [-0.12, P({ y: 1, fwd: -5, x: -0.1, sx: -0.3, nx: -0.1, hx: -0.1, jaw: 0.6, tx: 0.3, wo: 1, wu: 0.86, wf: -0.2, R: arm(-2.75, 0.2, -0.5, { g: 1 }), L: arm(-2.75, 0.2, -0.5, { g: 1 }), r: on(-4, 0, 4, 0.5), l: on(4, 0, 4, 0.5) })],
      [0, P({ y: -20, fwd: 2, x: 0.62, sx: 0.5, nx: -0.4, hx: -0.3, jaw: 0.7, tx: 0.5, wo: 0.9, wu: -0.1, wf: 0.4, R: arm(-1.5, 0.1, -0.2, { g: 1, w: 0.2 }), L: arm(-1.5, 0.1, -0.2, { g: 1, w: 0.2 }), r: on(-5, 0, 6, 0.2), l: on(5, 0, 6) }), 'in'],
      [0.44, P({ y: -21, fwd: 1, x: 0.6, sx: 0.5, nx: -0.4, hx: -0.34, jaw: 0.4, tx: 0.5, wo: 0.7, wu: 0.2, wf: 0.3, R: arm(-1.42, 0.12, -0.24, { g: 1, w: 0.2 }), L: arm(-1.42, 0.12, -0.24, { g: 1, w: 0.2 }), r: on(-5, 0, 6), l: on(5, 0, 6) })],
      [1.15, null],
    ],
    shiver(p, at) {
      if (at > -0.84 && at < -0.2) { const k = sin(at * 70) * 0.03; p.head.rotation.y += k; p.jaw.rotation.x += k; }
    },
    live(m, i) {
      // Dust comes down first, out of the joints of the vault.
      if (i.at < -0.9 || i.at > 0) return;
      const o = from(m);
      const at = KIT.spots('masonry', o.x, o.z, o.yaw);
      for (const { R } of monsterEvents(m, 'mortar', 60)) {
        const q = at[min(at.length - 1, (R() * at.length) | 0)];
        m.game.fx.emit(q.x + (R() - 0.5) * 2, m.y + 7 + R() * 2, q.z + (R() - 0.5) * 2, 0, -2 - R() * 2, 0, R() < 0.5 ? 0xb8b09a : L.hue, 0.09 + R() * 0.1, 0.8, 7);
      }
    },
    stage(put, s, { m }) {
      const o = from(m);
      KIT.spots('masonry', o.x, o.z, o.yaw).forEach((q, i) => {
        const a = o.yaw + i * 2.3;
        const t0 = -0.4 - (i % 3) * 0.03;
        if (s < t0 || s > 1.35) return;
        const side = i % 2 ? 1 : -1;
        const f = clamp01(s / t0);
        // It buries itself a little, and tips over on to a face.
        const lie = [0.24, 1.5, 1.35, -0.7, 0.3, 1.45, -0.3][i];
        const settle = s < 0 ? 1 : 1 - ease(0, 0.16, s);
        const sink = ease(0.95, 1.35, s);
        put(`block${i}`, MASONRY[i], q.x, m.y + [0.7, 0.86, 0.6, 0.62, 0.72, 0.86, 0.6][i] * 1.35 + 14 * f ** 1.5 + settle * (s < 0 ? 0.3 : 0.24) - sink * 2.2, q.z, { ry: a, rx: lie * (1 - settle) + s * 3 * side * (s < 0 ? 1 : 0), rz: s < 0 ? s * 2 * side : 0.12 * side * (1 - settle), s: 1.5 });
      });
    },
    strike(m, { g, marks, point, sfx, shake }) {
      marks.forEach((q, i) => later(g, i * 0.02, () => {
        boom(g, L, q.x, q.y, q.z, q.r, { k: 1, light: i ? 0 : 4 });
        g.fx.dust(q.x, q.y, q.z, 5, 2.6, L.dust);
      }));
      const at = point(0.7, 0.1);
      g.vfx.ring(at.x, at.y + 0.2, at.z, { color: L.hi, r0: 0.6, r1: 4, life: 0.34, thick: 0.18 });
      thud(g, 34, 140, 0.3);
      for (let k = 0; k < 6; k++) later(g, 0.03 + k * 0.06, () => sfx(110 - (k % 3) * 18, 0.16, 'square', 0.1, -50));
      shake(0.78);
    },
  },
};

/* ------------------------------------------------------------ itself ------------------------------------------------------------ */

/** The wings, as the pose has them: shut they lie back behind it, points down; open they are out flat to either side. */
function layWings(p, T, beat) {
  const shut = 1 - T.wo;
  for (const w of p.wings) {
    const s = w.side;
    w.a.rotation.set(0, s * (shut * 1.08 - T.wf * 0.8), s * (T.wu + beat - shut * 0.12), 'YZX');
    w.h.rotation.set(0, s * (shut * 0.62 - T.wf * 0.55), s * (T.wu * 0.35 + beat * 0.8 - shut * 0.95), 'YZX');
  }
}

const body = twoBody({
  scale: B.scale, dust: L.dust, kit: KIT, rage: G.rage, ring: G.ring, inside: GRAND_KITS_BY_DEN[B.den].inside,
  stand: STAND, sit: SIT, moves, level: [0.4, 0.45], lies: 0.2,
  // It stalks, as a big bird does, and its wings shift for balance.
  gait: { cycle: 64, duty: 0.6, lift: 9, bob: 1.4, roll: 0.06, sway: 2.6, twist: 0.12, lean: 0.1, swing: 0.3, nod: 0.05, wide: 1.4 },
  idle(T, t, { rest }) {
    // It looks at one thing and then, all at once, at another.
    const n = Math.floor(t / 1.7);
    const look = (k) => sin(k * 12.9898) * 0.5;
    const turn = lerp(look(n - 1), look(n), ease(0, 0.09, (t / 1.7) % 1));
    T.ny += turn * 0.6;
    T.hy += turn * 0.5;
    T.hz += turn * 0.24;
    // And settles its wings.
    const shrug = max(0, sin(t * 0.7) - 0.82) * 5;
    T.wo += shrug * 0.2 * (1 - rest * 0.5);
    T.wu += shrug * 0.16;
    T.sx += sin(t * 1.1) * 0.014 * (1 - rest);
  },
  // It gets back, a joint at a time, into the shape it was cut in; and then it is only stone, and not very good stone.
  fall: [
    [0, null],
    [0.4, P({ y: -5, fwd: -4, x: -0.06, sx: -0.3, nx: -0.36, hx: -0.4, jaw: 1, wo: 1, wu: 0.7, wf: -0.2, R: arm(-0.6, 1.1, -0.9, { g: -1 }), L: arm(-0.6, 1.1, -0.9, { g: -1 }), r: on(-6, 0, 4), l: on(4, 0, 4) }), 'out'],
    [0.95, P({ y: -19, fwd: -2, x: 0.5, sx: 0.4, nx: 0.1, hx: 0.2, jaw: 0.5, wo: 0.7, wu: -0.2, wf: 0.2, R: arm(-1.25, 0.1, -0.24, { w: -0.4 }), L: arm(-0.8, 0.3, -0.8), r: on(-3, 0, 6), l: on(3, 0, 6) }), 'in'],
    [1.4, P({ y: -21.5, fwd: -6, x: 0.44, sx: 0.36, nx: -0.1, hx: -0.06, jaw: 0.3, tx: 0.7, tc: 0.1, wo: 0.2, wu: 0.2, wf: 0.2, R: arm(-1.0, 0.02, -0.38, { w: -0.95, g: -0.5 }), L: arm(-1.0, 0.02, -0.38, { w: -0.95, g: -0.5 }), r: on(0, 0, 6), l: on(0, 0, 6) })],
    [1.7, P({ y: -21.5, fwd: -6, x: 0.46, z: 0.03, sx: 0.4, nx: 0.24, hx: 0.3, hz: 0.2, jaw: 0.1, tx: 0.7, tc: 0.1, wo: 0.1, wu: -0.1, wf: 0.1, R: arm(-1.0, 0.02, -0.38, { w: -0.95, g: -0.5 }), L: arm(-1.0, 0.02, -0.38, { w: -0.95, g: -0.5 }), r: on(0, 0, 6), l: on(0, 0, 6) }), 'in'],
    [2.0, P({ y: -21.8, fwd: -6, x: 0.46, z: 0.05, sx: 0.42, nx: 0.3, hx: 0.36, hz: 0.24, jaw: 0.1, tx: 0.7, tc: 0.1, wo: 0.08, wu: -0.16, wf: 0.1, R: arm(-1.0, 0.02, -0.38, { w: -0.95, g: -0.5 }), L: arm(-1.0, 0.02, -0.38, { w: -0.95, g: -0.5 }), r: on(0, 0, 6), l: on(0, 0, 6) })],
  ],
  beats: [0.95, 1.7],
  last(m, at) {
    scatter(m.game, at.x, at.y + 1.4, at.z, [...L.chips, 0x6d7d92], 44, 5, 0.18, 1.3, 10, 4);
    chime(m.game, 196, 0.16, 3);
  },
  extra(p, i) {
    const T = i.T;
    const air = clamp01(T.up / 20);
    layWings(p, T, sin(i.walk * TAU) * 0.05 * i.g + sin(i.t * 1.2) * 0.015 * (1 - air));
    moves[i.atk]?.shiver?.(p, i.at);
    // Struck, the bell goes out from its chest and comes back, and again, each time not so far.
    const rung = i.atk === 'toll' && i.at > 0 ? sin(i.at * 11) * Math.exp(-i.at * 2.2) * 0.9 : 0;
    const held = i.atk === 'toll' && i.at < 0 ? 0.24 * ease(-1, -0.7, i.at) : 0;
    dangle([
      { g: p.bell, x: [-1.35, 0.06], z: [-0.5, 0.5], k: rung ? 40 : 12, wag: 0.07, lean: -max(0, rung) - held },
      { g: p.clapper, x: [-0.42, 0.42], z: [-0.42, 0.42], k: rung ? 30 : 6, wag: 0.16, lean: rung * 0.7 },
    ], p.root, i.dt, { t: i.t, sway: sin(i.walk * TAU * 2) * i.g });
  },
});

export default makeGrand('belfryfiend', {
  look: L,
  height: 2.5,
  rageText: 'THE TOWER ANSWERS IT',
  flare: [0.16, 0.13, 0.08],
  build: buildNoctharyx,
  body,
  head: { fwd: 0.6, up: 1.95 },
  tones: { talons: [480, 0.3, 'sawtooth'], belldive: [130, 0.6, 'sawtooth'], toll: [98, 0.9, 'sine'], stonegale: [170, 0.7, 'sawtooth'], masonry: [740, 0.9, 'sawtooth'] },
  strikes: Object.fromEntries(Object.entries(moves).map(([k, v]) => [k, v.strike])),
  live(m, i) {
    // Grit comes off it whenever it moves; and the candles are still lit.
    for (const { R } of monsterEvents(m, 'grit', i.enraged ? 14 : 5)) {
      const q = i.point((R() - 0.5) * 0.7, 0.9 + R() * 0.8, (R() - 0.5) * 1.1);
      m.game.fx.emit(q.x, q.y, q.z, (R() - 0.5) * 0.5, -0.4, (R() - 0.5) * 0.5, L.chips[(R() * L.chips.length) | 0], 0.06 + R() * 0.07, 0.9, 9);
    }
    moves[i.wind || i.hit]?.live?.(m, i);
  },
});
