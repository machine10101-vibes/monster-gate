import * as THREE from 'three';
import { GRAND_BOSSES, GRAND_KITS, GRAND_KITS_BY_DEN } from '../../../data/grandBosses.js';
import { monsterEvents } from '../../monsterDice.js';
import { ease } from '../../forgeKit.js';
import { makeGrand } from '../brain.js';
import { CAST, STORES, buildGristle, castHook, castLink, rail } from '../forms/larder.js';
import { arm, dangle, free, on, posesOf, twoBody } from '../forms/twoLegs.js';
import { LOOKS, beam, boom, drip, gather, lane, later, scatter, thud, tone } from '../looks.js';

/**
 * Gristle, the Stitched Larder (src/data/grandBosses.js). It chops, which it is good at; it swings a hook round on its
 * chain and lets it go down the floor, and whoever it finds comes back with it; it has eaten something, and holds its
 * belly, and is sick in three directions; it gets off the ground, which nobody expects, and comes down flat; and it
 * takes hold of the rail in the roof and pulls, and the rest of the larder comes down.
 */
const B = GRAND_BOSSES.larderthing;
const G = GRAND_KITS.larderthing;
const KIT = G.kit;
const L = LOOKS.meat;
const IRON = LOOKS.iron;
/** What it had for dinner: gravy. */
const GRAVY = { ...LOOKS.meat, hi: 0xf6e2ac, hue: 0xb8843a, deep: 0x5e3c18, chips: [0xb8843a, 0x7a5224, 0xe0c080], dust: 0x8a7450, mark: 0x2c1a08 };
/** And what the pantry is made of. */
const STORE = { ...LOOKS.stone, hi: 0xffe2b0, hue: 0xc89858, deep: 0x6a4626, chips: [0x86643e, 0x5a3c22, 0xe0c080, 0xb8683a], dust: 0x9a8868, mark: 0x1a1008 };
const { sin, cos, max, min, PI } = Math;
const TAU = PI * 2;
const clamp01 = (v) => max(0, min(1, v));
const lerp = (a, b, k) => a + (b - a) * k;

/**
 * Its own: `cl` how much chain is paid out of its left hand, in design units; `cs` how far that is swung out from
 * hanging, and `ca` which way, round from straight down by way of ahead; `gone` 1 while the hook is out down the hall.
 */
const P = posesOf({ cl: 7, cs: 0, ca: 0, gone: 0 });

const STAND = P({
  y: -2.5, x: 0.04, sx: 0.1, nx: 0.02, hx: 0.02, jaw: 0.06,
  R: arm(-0.3, 0.1, -0.34), L: arm(-0.42, 0.24, -0.85),
  r: on(-3, 0, 1.4), l: on(3, 0, 1.4),
});
/** With nobody there it sits down on the floor with its legs out, like something put down. */
const SIT = P({
  y: -24.5, x: -0.05, sx: 0.32, nx: 0.12, hx: 0.16, jaw: 0.16, cl: 3,
  R: arm(-0.42, 0.24, -0.62, { w: 0.1 }), L: arm(-0.6, -0.08, -1.05),
  r: free(-1.36, 0.24, 0, 0.35, 0.16), l: free(-1.4, 0.3, 0, 0.3, 0.14),
});

/** Where a blow of its was laid out from. */
const from = (m) => m.windAt || m;
const AT = new THREE.Vector3();

const moves = {
  // The big arm goes up and over, hangs there, and comes down as it has ten thousand times.
  slabchop: {
    rows: [
      [-0.95, null],
      [-0.58, P({ y: -4, fwd: -4, x: -0.06, turn: -0.12, sx: -0.18, sy: -0.34, sz: 0.08, nx: 0.1, ny: 0.3, jaw: 0.2, R: arm(-2.3, 0.28, -0.6, { w: -0.3 }), L: arm(-1.15, 0.2, -0.5), r: on(-8, 0, 2), l: on(8, 0, 2) }), 'out'],
      [-0.14, P({ y: -2, fwd: -7, x: -0.1, turn: -0.16, sx: -0.3, sy: -0.44, sz: 0.12, nx: 0.16, ny: 0.36, hx: 0.05, jaw: 0.42, R: arm(-2.75, 0.3, -0.9, { w: -0.4 }), L: arm(-1.35, 0.16, -0.36), r: on(-8, 0, 2, 0.1), l: on(8, 0, 2) })],
      [0, P({ y: -11, fwd: 9, x: 0.34, turn: 0.1, sx: 0.5, sy: 0.3, nx: -0.05, ny: -0.2, jaw: 0.5, R: arm(-1.42, 0.02, -0.06, { y: 0.24, w: 0.62 }), L: arm(0.3, 0.4, -0.7), r: on(-8, 0, 2, 0.4), l: on(15, 0, 3) }), 'in'],
      [0.12, P({ y: -14, fwd: 10, x: 0.4, turn: 0.12, sx: 0.56, sy: 0.34, nx: -0.05, ny: -0.2, jaw: 0.3, R: arm(-1.4, 0.02, -0.12, { y: 0.24, w: 0.54 }), L: arm(0.4, 0.44, -0.7), r: on(-8, 0, 2, 0.4), l: on(15, 0, 3) }), 'out'],
      // It is in the floor, and has to be worked out of it.
      [0.36, P({ y: -13, fwd: 10, x: 0.38, turn: 0.12, sx: 0.54, sy: 0.32, nx: 0.05, ny: -0.2, jaw: 0.1, R: arm(-1.4, 0.02, -0.12, { y: 0.24, w: 0.56 }), L: arm(-0.6, 0.3, -0.8), r: on(-8, 0, 2, 0.4), l: on(15, 0, 3) })],
      [0.98, null],
    ],
    strike(m, { g, y, yaw, marks: [q], shake }) {
      boom(g, IRON, q.x, q.y, q.z, q.r, { k: 1.1 });
      boom(g, L, q.x, q.y, q.z, q.r * 0.6, { k: 0.4, light: 0, crack: false });
      const [s, c] = [sin(yaw), cos(yaw)];
      // The cut itself, in the flags.
      beam(g, IRON, { x: q.x - s * q.r, y: y + 0.2, z: q.z - c * q.r }, { x: q.x + s * q.r, y: y + 0.15, z: q.z + c * q.r }, 0.9, 0.4);
      thud(g, 40, 300, 0.26);
      later(g, 0.04, () => tone(g, 1250, 0.35, 'triangle', 0.08, -700));
      shake(0.62);
    },
  },
  // Round, and round, and away it goes.
  meathook: {
    rows: [
      [-1.1, null],
      [-0.78, P({ y: -4, fwd: -2, turn: 0.2, sx: 0, sy: 0.3, nx: 0.05, ny: -0.3, jaw: 0.1, cl: 22, cs: 1, ca: -0.5, L: arm(-0.3, 0.75, -0.5), R: arm(-0.5, 0.16, -0.5), r: on(5, 0, 2), l: on(-7, 0, 2) }), 'out'],
      [-0.12, P({ y: -7, fwd: -7, x: -0.04, turn: 0.42, sx: -0.08, sy: 0.5, nx: 0.05, ny: -0.6, jaw: 0.4, cl: 30, cs: 1, ca: -0.9 + TAU * 2, L: arm(0.2, 0.9, -0.6), R: arm(-0.9, 0.12, -0.3), r: on(9, 0, 2), l: on(-10, 0, 3) })],
      [0, P({ y: -9, fwd: 11, x: 0.2, turn: -0.3, sx: 0.34, sy: -0.5, nx: -0.1, ny: 0.5, jaw: 0.6, cl: 30, cs: 1, ca: 1.3 + TAU * 2, gone: 1, L: arm(-1.5, 0.05, -0.06), R: arm(0.5, 0.34, -0.5), r: on(13, 0, 2), l: on(-8, 0, 3, 0.5) }), 'in'],
      [0.24, P({ y: -9, fwd: 13, x: 0.22, turn: -0.34, sx: 0.36, sy: -0.55, nx: -0.1, ny: 0.55, jaw: 0.5, cl: 30, cs: 1, ca: 1.4 + TAU * 2, gone: 1, L: arm(-1.42, 0, -0.04), R: arm(0.5, 0.34, -0.5), r: on(13, 0, 2), l: on(-8, 0, 3, 0.5) })],
      // It leans back on it with everything it weighs.
      [0.62, P({ y: -13, fwd: -11, x: -0.26, turn: 0.3, sx: -0.16, sy: 0.5, nx: 0.16, ny: -0.4, jaw: 0.3, cl: 26, cs: 1, ca: 1.1 + TAU * 2, gone: 1, L: arm(-0.5, 0.3, -1.5), R: arm(-1.0, 0.1, -0.5), r: on(13, 0, 3), l: on(-8, 0, 3) })],
      [0.8, P({ y: -9, fwd: -8, x: -0.14, turn: 0.2, sx: 0, sy: 0.34, nx: 0.1, ny: -0.3, jaw: 0.2, cl: 10, cs: 0, ca: TAU * 2, L: arm(-0.4, 0.3, -1.4), R: arm(-0.7, 0.1, -0.5), r: on(9, 0, 3), l: on(-6, 0, 3) })],
      [1.4, null],
    ],
    stage(put, s, { m }) {
      if (s < 0 || s > 0.72) return;
      m.model.parts.grip.getWorldPosition(AT);
      const o = from(m);
      const [sn, cs] = [sin(o.yaw), cos(o.yaw)];
      // Out in a fifth of a second; then it comes home along the floor, slowly at first.
      const d = s < 0.2 ? lerp(2.4, 17.6, 1 - (1 - s / 0.2) ** 2) : s < 0.3 ? 17.6 : lerp(17.6, 2.6, ease(0.3, 0.72, s));
      const y = m.y + (s < 0.2 ? lerp(2, 0.5, s / 0.2) : 0.42);
      const [hx, hz] = [o.x + sn * d, o.z + cs * d];
      put('hook', castHook, hx, y, hz, { ry: o.yaw, rx: s < 0.24 ? -PI / 2 - s * 1.2 : PI / 2 + 0.16, s: 1.25 });
      const [vx, vy, vz] = [hx - AT.x, y - AT.y, hz - AT.z];
      const l = Math.hypot(vx, vy, vz) || 1;
      const slack = s < 0.2 ? 0.5 : s < 0.34 ? 0.5 * (1 - (s - 0.2) / 0.14) : 0;
      const run = Math.hypot(vx, vz);
      const n = Math.ceil(l / CAST);
      // Whole lengths of it from the hook back; what is left over is in its fist.
      for (let i = 0; i < n; i++) {
        const k = 1 - ((i + 0.5) * CAST) / l;
        if (k < 0.02) break;
        const bow = (q) => sin(q * PI * 3 + s * 30) * slack * sin(q * PI);
        put(`link${i}`, castLink, AT.x + vx * k, max(m.y + 0.14, AT.y + vy * k + bow(k)), AT.z + vz * k, { ry: Math.atan2(vx, vz), rx: -Math.atan2(vy, run) - (cos(k * PI * 3 + s * 30) * slack * PI * 3 * sin(k * PI)) / l });
      }
    },
    strike(m, { g, s, x, y, z, yaw, sfx, shake }) {
      lane(g, IRON, x, y, z, yaw, 1.6, s.l, s.w, { secs: 0.2, k: 0.4 });
      thud(g, 60, 480, 0.18);
      for (let k = 0; k < 7; k++) later(g, 0.02 + k * 0.03, () => sfx(900 + (k % 3) * 160, 0.05, 'square', 0.05, -300));
      // And back: it is dragged along the floor, and so is whoever is on it.
      later(g, 0.32, () => {
        for (let k = 0; k < 7; k++) later(g, k * 0.055, () => { const d = 17 - k * 2.2; scatter(g, x + sin(yaw) * d, y + 0.2, z + cos(yaw) * d, [IRON.hi, IRON.hue, L.hue], 7, 3, 0.09, 0.4, 7, 2); sfx(420 - k * 30, 0.07, 'sawtooth', 0.07, -120); });
        shake(0.34);
      });
      shake(0.32);
    },
  },
  // It puts both hands on its belly and looks up, as people do; and then it cannot help it.
  retch: {
    rows: [
      [-1.1, null],
      [-0.7, P({ y: -7, fwd: 1, x: 0.14, sx: 0.4, nx: 0.24, hx: 0.3, hz: 0.12, jaw: 0, cl: 2, R: arm(-0.62, -0.02, -1.25, { y: 0.5, w: 0.5 }), L: arm(-0.55, -0.1, -1.6), r: on(-2, 0, 4), l: on(2, 0, 4) }), 'out'],
      [-0.42, P({ y: -9, fwd: 0, x: 0.16, sx: 0.46, nx: 0.3, hx: 0.36, hz: -0.14, jaw: 0, cl: 2, R: arm(-0.66, -0.04, -1.3, { y: 0.5, w: 0.5 }), L: arm(-0.6, -0.12, -1.65), r: on(-2, 0, 4), l: on(2, 0, 4) })],
      [-0.1, P({ y: -3, fwd: -7, x: -0.14, sx: -0.32, nx: -0.36, hx: -0.4, jaw: 0.1, cl: 2, R: arm(-0.5, 0.04, -1.3, { y: 0.4, w: 0.6 }), L: arm(-0.45, 0, -1.65), r: on(-2, 0, 4), l: on(2, 0, 4) })],
      [0, P({ y: -12, fwd: 5, x: 0.3, sx: 0.44, nx: 0.1, hx: 0.04, jaw: 0.85, cl: 2, R: arm(0.2, 0.62, -0.6), L: arm(0.24, 0.7, -0.7), r: on(-7, 0, 5), l: on(9, 0, 5) }), 'in'],
      [0.24, P({ y: -13, fwd: 6, x: 0.32, sx: 0.46, nx: 0.1, ny: 0.34, hy: 0.2, hx: 0, jaw: 0.95, cl: 2, R: arm(0.26, 0.66, -0.6), L: arm(0.3, 0.74, -0.7), r: on(-7, 0, 5), l: on(9, 0, 5) })],
      [0.48, P({ y: -13, fwd: 6, x: 0.32, sx: 0.46, nx: 0.1, ny: -0.34, hy: -0.2, hx: 0, jaw: 0.95, cl: 2, R: arm(0.26, 0.66, -0.6), L: arm(0.3, 0.74, -0.7), r: on(-7, 0, 5), l: on(9, 0, 5) })],
      [0.8, P({ y: -8, fwd: 1, x: 0.14, sx: 0.4, nx: 0.2, hx: 0.3, jaw: 0.3, cl: 4, R: arm(-0.6, 0.06, -0.9), L: arm(-1.5, 0.1, -1.9), r: on(-4, 0, 3), l: on(5, 0, 3) })],
      [1.35, null],
    ],
    shiver(p, at) {
      // It is coming up.
      if (at > -0.7 && at < -0.1) { const k = sin(at * 44) * 0.03 * (1 + (at + 0.7) * 2); p.chest.rotation.x += k; p.head.rotation.z += k * 1.6; }
      if (at > 0 && at < 0.6) p.jaw.rotation.x += sin(at * 70) * 0.05;
    },
    live(m, i) {
      const h = i.point(0.62, 1.62);
      if (i.at < -0.1) return drip(m, GRAVY, h, { rate: 8, r: 0.3 });
      if (i.at < 0 || i.at > 0.6) return undefined;
      for (const { R } of monsterEvents(m, 'sick', 90)) {
        const a = m.yaw + (R() - 0.5) * 1.1;
        const v = 9 + R() * 7;
        m.game.fx.emit(h.x, h.y, h.z, sin(a) * v, 1 + R() * 2.4, cos(a) * v, [GRAVY.hue, GRAVY.deep, GRAVY.hi, GRAVY.hue][(R() * 4) | 0], 0.14 + R() * 0.12, 0.8, 13);
      }
      return undefined;
    },
    strike(m, { g, s, x, y, z, lines, sfx, shake }) {
      lines.forEach((a) => {
        lane(g, GRAVY, x, y, z, a, 2.4, s.l, s.w, { secs: 0.36, k: 0.6, tear: false, streak: false });
        g.vfx.streak({ x: x + sin(a) * 2, y: y + 3, z: z + cos(a) * 2 }, { x: x + sin(a) * s.l * 0.8, y: y + 0.4, z: z + cos(a) * s.l * 0.8 }, { color: GRAVY.hue, width: 1.5, life: 0.34 });
      });
      for (let k = 0; k < 5; k++) later(g, k * 0.09, () => sfx(96 + (k % 2) * 40, 0.12, 'sawtooth', 0.13, -30));
      thud(g, 54, 130, 0.14);
      shake(0.36);
    },
  },
  // Down it goes on its hams; and up; and it opens its arms to you.
  bellyflop: {
    carry: [-0.44, 0.02, 40],
    rows: [
      [-1.15, null],
      [-0.7, P({ y: -15, fwd: -4, x: 0.24, sx: 0.4, nx: -0.1, hx: -0.1, jaw: 0.2, cl: 4, R: arm(0.7, 0.36, -0.4), L: arm(0.7, 0.4, -0.4), r: on(0, 0, 4), l: on(2, 0, 4) }), 'out'],
      [-0.44, P({ y: -20, fwd: -6, x: 0.34, sx: 0.46, nx: -0.16, hx: -0.16, jaw: 0.3, cl: 4, R: arm(0.95, 0.4, -0.3), L: arm(0.95, 0.44, -0.3), r: on(0, 0, 4), l: on(2, 0, 4) })],
      [-0.3, P({ y: 2, x: 0.2, sx: -0.1, nx: -0.05, jaw: 0.6, cl: 12, R: arm(-2.5, 0.6, -0.2), L: arm(-2.5, 0.6, -0.2), r: free(0.2, 0.2, 0, 0.5, 0.1), l: free(0.1, 0.3, 0, 0.5, 0.1) }), 'out'],
      [-0.12, P({ y: 6, x: 0.86, sx: -0.24, nx: -0.24, hx: -0.2, jaw: 0.8, cl: 16, R: arm(-1.9, 1.15, -0.2), L: arm(-1.9, 1.15, -0.2), r: free(0.3, 0.5, 0, 0.6, 0.3), l: free(0.16, 0.7, 0, 0.6, 0.3) })],
      [0, P({ y: -17, fwd: -6, x: 1.42, sx: -0.04, nx: -0.34, hx: -0.42, jaw: 0.9, cl: 10, R: arm(-1.7, 1.2, -0.1), L: arm(-1.7, 1.25, -0.1), r: free(0.1, 0.1, 0, 0.7, 0.3), l: free(0.06, 0.16, 0, 0.7, 0.3) }), 'in'],
      // It goes on arriving for a while.
      [0.09, P({ y: -20.5, fwd: -6, x: 1.46, sx: 0.06, nx: -0.2, hx: -0.3, jaw: 0.5, cl: 10, R: arm(-1.6, 1.3, -0.1), L: arm(-1.6, 1.3, -0.1), r: free(0.0, 0.5, 0, 0.6, 0.3), l: free(0, 0.6, 0, 0.6, 0.3) }), 'out'],
      [0.24, P({ y: -15.5, fwd: -6, x: 1.4, sx: -0.06, nx: -0.36, hx: -0.4, jaw: 0.4, cl: 10, R: arm(-1.6, 1.3, -0.1), L: arm(-1.6, 1.3, -0.1), r: free(0.1, 0.1, 0, 0.7, 0.3), l: free(0.06, 0.16, 0, 0.7, 0.3) })],
      [0.42, P({ y: -18, fwd: -6, x: 1.42, sx: 0, nx: -0.3, hx: -0.36, jaw: 0.3, cl: 10, R: arm(-1.5, 1, -0.4), L: arm(-1.5, 1, -0.4), r: free(0.1, 0.1, 0, 0.7, 0.3), l: free(0.06, 0.16, 0, 0.7, 0.3) })],
      [0.95, P({ y: -18, fwd: -7, x: 0.75, sx: 0.4, nx: -0.1, hx: -0.1, jaw: 0.3, cl: 6, R: arm(-1.5, 0.4, -0.5), L: arm(-1.5, 0.4, -0.5), r: on(-3, 0, 4, 0.2), l: on(3, 0, 4) })],
      [1.55, null],
    ],
    live(m, i) {
      if (i.at < -0.44) gather(m, L, i.point(0, 0.3), { rate: 12, r: 2.4 });
    },
    strike(m, { g, marks: [q], sfx, shake }) {
      boom(g, L, q.x, q.y, q.z, q.r, { k: 0.8 });
      boom(g, STORE, q.x, q.y, q.z, q.r * 0.92, { k: 1.2, light: 0 });
      later(g, 0.08, () => { g.vfx.ring(q.x, q.y + 0.3, q.z, { color: STORE.hi, r0: 2, r1: q.r * 1.15, life: 0.46, thick: 0.18 }); sfx(120, 0.24, 'triangle', 0.16, -60); });
      later(g, 0.24, () => { for (let k = 0; k < 5; k++) { const a = k * 1.26 + q.x; g.fx.dust(q.x + sin(a) * 3, q.y, q.z + cos(a) * 3, 3, 2, STORE.dust); } thud(g, 48, 90, 0.12); });
      thud(g, 32, 86, 0.3);
      shake(0.9);
    },
  },
  // It reaches up into the dark, finds the rail, and hangs its whole weight on it.
  pantry: {
    rows: [
      [-1.15, null],
      [-0.74, P({ y: 0, x: -0.1, sx: -0.24, nx: -0.36, hx: -0.4, jaw: 0.3, cl: 2, R: arm(-2.75, 0.1, -0.35, { w: 0.3 }), L: arm(-2.9, 0.16, -0.1), r: on(-2, 0, 1, 0.3), l: on(2, 0, 1, 0.3) }), 'out'],
      [-0.14, P({ y: 1, x: -0.12, sx: -0.28, nx: -0.4, hx: -0.44, jaw: 0.5, cl: 2, R: arm(-2.85, 0.08, -0.12, { w: 0.2 }), L: arm(-2.98, 0.12, -0.02), r: on(-2, 0, 1, 0.45), l: on(2, 0, 1, 0.45) })],
      [0, P({ y: -20, fwd: 1, x: 0.34, sx: 0.5, nx: 0.06, hx: 0.12, jaw: 0.7, cl: 2, R: arm(-1.1, 0.3, -0.7), L: arm(-1.15, 0.3, -0.7), r: on(-3, 0, 5), l: on(4, 0, 5) }), 'in'],
      [0.34, P({ y: -19, fwd: 1, x: 0.36, sx: 0.54, nx: 0.24, hx: 0.3, jaw: 0.2, cl: 2, R: arm(-1.5, 0.34, -1.5), L: arm(-1.6, 0.34, -1.6), r: on(-3, 0, 5), l: on(4, 0, 5) })],
      [0.7, P({ y: -10, fwd: 0, x: 0.1, sx: 0.2, nx: -0.1, ny: 0.4, hx: -0.1, jaw: 0.2, cl: 3, R: arm(-0.7, 0.24, -0.8), L: arm(-0.8, 0.3, -1.1), r: on(-3, 0, 4), l: on(4, 0, 4) })],
      [1.2, null],
    ],
    shiver(p, at) {
      if (at < -0.72 || at > -0.12) return;
      const k = sin(at * 52) * 0.03;
      p.chest.rotation.z += k;
      p.hips.rotation.z -= k * 0.5;
    },
    stage(put, s, { m }) {
      const o = from(m);
      const [sn, cs] = [sin(o.yaw), cos(o.yaw)];
      // The rail comes into the light as it is taken hold of, shakes, and is pulled down out of the roof in front of it.
      if (s > -0.74 && s < 0.6) {
        const fall = s < 0 ? 0 : ease(0, 0.1, s);
        const h = lerp(7.1 + (1 - ease(-0.74, -0.5, s)) * 5, 0.34, s < -0.1 ? 0 : clamp01((s + 0.1) / 0.14) ** 1.6);
        const x = 0.5 + fall * 1.8;
        put('rail', rail, o.x + sn * x, m.y + h + (s < -0.12 ? sin(s * 52) * 0.07 : 0), o.z + cs * x, { ry: o.yaw, rz: s < 0 ? sin(s * 26) * 0.03 : 0.04 * (1 - fall), s: 1.5 * (1 - ease(0.42, 0.6, s)) });
      }
      KIT.spots('pantry', o.x, o.z, o.yaw).forEach((q, i) => {
        const a = o.yaw + i * 1.9;
        const t0 = -0.34 - (i % 3) * 0.03;
        if (s < t0 || s > 1.25) return;
        const side = i % 2 ? 1 : -1;
        // It comes down turning, bounces the once, and rolls a little way.
        const hop = s > 0 ? max(0, sin(min(1, s / 0.3) * PI)) * 0.9 : 0;
        const rest = [0.62, 0.62, 0.3, 0.52, 0.6, 0.62, 0.3][i];
        const y = s < 0 ? rest + 13 * (s / t0) ** 1.4 : rest + hop;
        const run = min(0.3, max(0, s)) * 1.6 * side;
        const lie = [1.5, 1.5, 0.06, 1.2, 0.05, 1.45, 0.1][i];
        const turn = s < 0 ? s * 9 * side : 0;
        const size = 1.75 * (s > 0.9 ? 1 - ease(0.9, 1.25, s) : 1);
        // A ham hangs from its string: the middle of it is a way down.
        const drop = i === 0 || i === 5 ? 0.9 : 0;
        put(`store${i}`, STORES[i], q.x + sin(a) * run, m.y + y + drop * (s < 0 ? 1 : 1 - ease(0, 0.24, s)), q.z + cos(a) * run, { ry: a, rx: s < 0 ? lie + turn : lie, s: size });
      });
    },
    strike(m, { g, marks, point, sfx, shake }) {
      marks.forEach((q, i) => later(g, i * 0.018, () => boom(g, i % 3 === 0 ? L : STORE, q.x, q.y, q.z, q.r, { k: 0.6, light: i ? 0 : 4 })));
      const at = point(0.9, 0.2);
      scatter(g, at.x, at.y, at.z, [IRON.hi, IRON.hue], 16, 5, 0.1, 0.5, 8, 3);
      thud(g, 44, 170, 0.24);
      // Pans, mostly.
      for (let k = 0; k < 6; k++) later(g, 0.02 + k * 0.05, () => sfx([880, 620, 1180, 740, 990, 560][k], 0.16, 'triangle', 0.08, -160));
      shake(0.6);
    },
  },
};

/* ------------------------------------------------------------ the hook on its chain ------------------------------------------------------------ */

const W = new THREE.Vector3();
const E = new THREE.Vector3();
const M = new THREE.Matrix4();
/** A link of the chain it carries is this long, end to end with the next. */
const STEP = 6.4;

/** From its left hand: hanging, or swung out on `ca`; and none of it while the hook is out down the hall. */
function layHook(p, T, { t, walk, g }) {
  const u = p.unit;
  p.grip.updateWorldMatrix(true, false);
  M.copy(p.root.matrixWorld).invert().multiply(p.grip.matrixWorld);
  W.setFromMatrixPosition(M).multiplyScalar(1 / u);
  const swing = clamp01(T.cs);
  const here = T.gone < 0.5;
  // Hung, it swings a little with the walk, and never through the floor.
  const hung = sin(walk * TAU) * 0.2 * g + sin(t * 1.4) * 0.04;
  const a = hung + (T.ca - hung) * swing;
  const floor = 1 - T.up;
  const len = swing > 0.02 ? T.cl : min(T.cl, max(0, W.y - 21.5 - floor));
  for (let i = 0; i < p.links.length; i++) {
    const s = len - i * STEP;
    const o = p.links[i];
    o.visible = here && s > STEP * 0.25;
    if (!o.visible) continue;
    const d = max(0, s - STEP * 0.5);
    o.position.set(W.x * u, (W.y - cos(a) * d) * u, (W.z + sin(a) * d) * u);
    // A link lies along z: turned down the line of the chain, every other one on its side.
    o.rotation.set(PI / 2 - a, 0, (i % 2) * (PI / 2), 'XYZ');
  }
  p.hook.visible = here;
  E.set(W.x, W.y - cos(a) * len, W.z + sin(a) * len);
  p.hook.position.copy(E).multiplyScalar(u);
  p.hook.rotation.set(-a, swing > 0.5 ? 0 : 0.3, 0);
}

/* ------------------------------------------------------------ itself ------------------------------------------------------------ */

const body = twoBody({
  scale: B.scale, dust: L.dust, kit: KIT, rage: G.rage, ring: G.ring, inside: GRAND_KITS_BY_DEN[B.den].inside,
  stand: STAND, sit: SIT, moves, level: [0.3, 0.42], lies: 0.7,
  // It does not so much walk as fall from one foot to the other.
  gait: { cycle: 58, duty: 0.64, lift: 7, bob: 1.6, roll: 0.1, sway: 4.4, twist: 0.13, lean: 0.06, swing: 0.3, nod: 0.03, wide: 1 },
  idle(T, t, { rest }) {
    // It chews; and looks at the cleaver, and at its other hand, and does not seem to follow it.
    T.jaw += max(0, sin(t * 2.6)) * 0.12 * (0.4 + 0.6 * max(0, sin(t * 0.4)));
    const look = max(0, sin(t * 0.27) - 0.6) * 2.4;
    T.ny += (sin(t * 0.54) > 0 ? 1 : -1) * look * 0.3;
    T.hx += look * 0.16;
    T.sx += sin(t * 0.9) * 0.03 * rest;
  },
  // Its knees go; the lights in it go out, one and two and three; and then it is only a larder again.
  fall: [
    [0, null],
    [0.45, P({ y: -13, fwd: -2, x: 0.1, sx: 0.36, nx: 0.3, hx: 0.3, jaw: 0.5, R: arm(-0.5, 0.2, -0.3), L: arm(-0.9, 0, -1.3), r: on(-4, 0, 4), l: on(4, 0, 4) }), 'in'],
    [1.0, P({ y: -15, fwd: -4, x: -0.06, sx: 0.02, nx: -0.3, hx: -0.3, jaw: 0.3, R: arm(-0.2, 0.3, -0.2), L: arm(-0.8, 0.1, -1.2), r: on(-4, 0, 5), l: on(4, 0, 5) })],
    [1.55, P({ y: -18, fwd: 4, x: 1.36, sx: 0.04, nx: -0.16, ny: 0.5, hx: -0.1, jaw: 0.4, R: arm(-1.7, 0.9, -0.2), L: arm(-1.5, 1, -0.4), r: free(0.1, 0.1, 0, 0.7, 0.2), l: free(0.1, 0.2, 0, 0.7, 0.2) }), 'in'],
    [1.75, P({ y: -21.5, fwd: 4, x: 1.44, sx: 0.12, nx: -0.06, ny: 0.7, hx: 0, jaw: 0.3, R: arm(-1.6, 1.0, -0.2), L: arm(-1.5, 1.1, -0.4), r: free(0.1, 0.16, 0, 0.7, 0.3), l: free(0.1, 0.24, 0, 0.7, 0.3) }), 'out'],
    [2.0, P({ y: -20, fwd: 4, x: 1.42, sx: 0.08, nx: -0.06, ny: 0.7, hx: 0, jaw: 0.24, R: arm(-1.6, 1.0, -0.2), L: arm(-1.5, 1.1, -0.4), r: free(0.1, 0.16, 0, 0.7, 0.3), l: free(0.1, 0.24, 0, 0.7, 0.3) })],
  ],
  beats: [0.45, 1.55],
  last(m, at) {
    scatter(m.game, at.x, at.y + 0.5, at.z, [...STORE.chips, L.hue], 30, 5, 0.13, 1.2, 9, 4);
    for (const [k, hz] of [980, 640, 1240].entries()) later(m.game, 0.1 + k * 0.14, () => tone(m.game, hz, 0.24, 'triangle', 0.07, -200));
  },
  extra(p, i, m) {
    moves[i.atk]?.shiver?.(p, i.at);
    const T = i.T;
    const lift = -max(0, -min(p.legs.r.u.rotation.x, p.legs.l.u.rotation.x)) * 0.7;
    // Low down, the sacking lies out on the floor behind it.
    const laid = i.dead ? 0 : Math.acos(clamp01((41 + T.y + T.up) / 30));
    dangle([
      { g: p.apron, x: [-1.5, 0.12], z: [-0.16, 0.16], k: 9, wag: 0.05, lean: lift },
      { g: p.sacking, x: [-0.12, 1.5], z: [-0.16, 0.16], k: 9, wag: 0.05, lean: laid },
      { g: p.tins, x: [-1.3, 1.3], z: [-0.1, 1.2], k: 8, wag: 0.12 },
      ...p.hung.map((g, k) => ({ g, x: [-0.12, 1.5], z: [-0.5, 0.5], k: 7 - k, wag: 0.1 })),
    ], p.root, i.dt, { t: i.t, sway: sin(i.walk * TAU) * i.g });
    // The hat is always a little behind the rest of it.
    p.hat.rotation.z = -T.sz * 0.3 + sin(i.t * 1.7) * 0.02 + sin(i.walk * TAU + 0.6) * 0.09 * i.g;
    p.hat.rotation.x = -0.02 - T.nx * 0.12;
    // Three hearts, and they do not agree.
    p.jars.forEach((g, k) => {
      const rate = (m.enraged ? 2.2 : 1.2) + k * 0.17;
      const beat = max(0, sin(i.t * rate * TAU + k * 2)) ** 6 + 0.5 * max(0, sin(i.t * rate * TAU + k * 2 - 1.1)) ** 6;
      const out = i.dead ? 1 - ease(0.35 + k * 0.4, 0.75 + k * 0.4, i.u) : 1;
      g.scale.setScalar(max(0.02, (0.94 + beat * 0.14) * out));
    });
    layHook(p, T, i);
  },
});

export default makeGrand('larderthing', {
  look: L,
  height: 2.6,
  rageText: 'IT IS STILL HUNGRY',
  flare: [0.2, 0.09, 0.05],
  build: buildGristle,
  body,
  head: { fwd: 0.6, up: 1.95 },
  tones: { slabchop: [92, 0.6, 'sawtooth'], meathook: [240, 0.7, 'triangle'], retch: [70, 0.8, 'sawtooth'], bellyflop: [110, 0.7, 'triangle'], pantry: [180, 0.8, 'square'] },
  strikes: Object.fromEntries(Object.entries(moves).map(([k, v]) => [k, v.strike])),
  live(m, i) {
    // It drips, and it is warm in there.
    drip(m, GRAVY, i.point(0.36, 0.86), { rate: 3, r: 0.5 });
    for (const { R } of monsterEvents(m, 'warm', i.enraged ? 22 : 7)) {
      const q = i.point(0.5, 1.36 + (R() - 0.5) * 0.3, (R() - 0.5) * 0.4);
      m.game.fx.emit(q.x, q.y, q.z, sin(m.yaw) * 0.6, 0.9 + R(), cos(m.yaw) * 0.6, R() < 0.5 ? 0xffb45a : 0xff7a2c, 0.07 + R() * 0.05, 0.8, -0.8);
    }
    moves[i.wind || i.hit]?.live?.(m, i);
  },
});
