import * as THREE from 'three';
import { GRAND_BOSSES, GRAND_KITS, GRAND_KITS_BY_DEN } from '../../../data/grandBosses.js';
import { worldSeconds } from '../../../world/worldClock.js';
import { monsterEvents } from '../../monsterDice.js';
import { makeGrand } from '../brain.js';
import { alter, arm, but, dangle, free, on, posesOf, twoBody } from '../forms/twoLegs.js';
import { LINK, LINKS, buildLupharr } from '../forms/wolf.js';
import { LOOKS, beam, boom, edge, gather, hoop, lane, later, rise, scatter, thud, tone } from '../looks.js';

/**
 * Lupharr, the Moonbound, who was master of the hunt at Castle Sangrave (src/data/grandBosses.js). He rakes with both
 * hands; he crosses the hall in one leap and comes down claws first; he puts his head back and howls, and nobody near
 * him keeps their feet; when he is hurt he forgets himself and tears at everything in front of him; and he has the end
 * of a silver chain on his wrist, which he pays out and swings. The safe place is under it.
 */
const B = GRAND_BOSSES.moonbound;
const G = GRAND_KITS.moonbound;
const L = LOOKS.moon;
const SILVER = LOOKS.silver;
/** What a howl is made of: the moon's own colours, and nothing you can hit. */
const HOWL = { ...L, stuff: 'sound' };
const { sin, cos, max, min, PI } = Math;
const TAU = PI * 2;

/**
 * His chain: `cl` how much of it is paid out, in design units, and `cf` how far it is flung out from his wrist (0 it
 * hangs and trails on the floor). Flung, it goes off at `ca` (0 ahead of him, above 0 to his left), rising by `cr`, and
 * its end is `cw` behind the hand.
 */
const P = posesOf({ cl: 64, cf: 0, ca: PI, cr: 0, cw: 0 });

const STAND = P({
  y: -4.5, x: 0.08, sx: 0.36, nx: 0.02, hx: 0.02, tx: 0.55, tc: 0.1, ear: 0.15,
  R: arm(-0.46, 0.24, -0.46, { g: 0.12 }), L: arm(-0.36, 0.26, -0.58, { g: 0.12 }),
  r: on(-7, 0, 3), l: on(6, 0, 3),
});
/** With nobody to hunt he sits down on his haunches, as they do. */
const SIT = P({
  y: -21, fwd: -5, x: 0.02, sx: 0.36, nx: 0, hx: -0.02, tx: 1.1, tc: 0.12, cl: 84,
  R: arm(-0.6, 0.12, -0.36, { g: -0.1, w: -0.95 }), L: arm(-0.52, 0.16, -0.42, { g: -0.1, w: -0.95 }),
  r: on(5, 0, 5), l: on(8, 0, 5),
});

/** All fours, gathered to spring. */
const CROUCH = P({
  y: -21, fwd: -10, x: 0.62, sx: 0.5, nx: 0.1, hx: 0, jaw: 0.3, ear: 1, tx: 1.0, tc: 0.16, cl: 78,
  R: arm(-1.5, 0.3, -0.5, { g: -0.4, w: -0.7 }), L: arm(-1.42, 0.3, -0.5, { g: -0.4, w: -0.7 }),
  r: on(-4, 0, 5), l: on(3, 0, 5),
});
const moves = {
  // The right hand comes down across, and the left after it: a cross as wide as a cart.
  rake: {
    rows: [
      [-0.65, null],
      [-0.3, P({ y: -13, fwd: -7, x: 0.1, turn: -0.3, sx: 0.16, sy: -0.62, sz: 0.1, nx: 0.12, ny: 0.55, hy: 0.32, jaw: 0.4, ear: 0.7, tx: 0.3, ty: -0.5, R: arm(-2.1, 0.8, -1.1, { w: -0.5, g: -0.6 }), L: arm(-0.95, 0.5, -1.2, { g: -0.5 }), r: on(-15, 0, 5), l: on(10, 0, 3) }), 'out'],
      [-0.1, P({ y: -14, fwd: -8, x: 0.06, turn: -0.34, sx: 0.1, sy: -0.72, sz: 0.14, nx: 0.16, ny: 0.6, hy: 0.36, jaw: 0.55, ear: 1, tx: 0.2, ty: -0.6, R: arm(-2.35, 0.86, -1.2, { w: -0.7, g: -0.7 }), L: arm(-1.1, 0.6, -1.3, { g: -0.6 }), r: on(-15, 0, 5), l: on(10, 0, 3) })],
      [0, P({ y: -13, fwd: 18, x: 0.24, turn: 0.2, sx: 0.46, sy: 0.4, nx: 0.05, ny: -0.36, hy: -0.2, jaw: 0.7, ear: 1, tx: 0.7, ty: 0.3, R: arm(-1.62, 0.1, -0.14, { y: 0.5, w: 0.1, g: 0.1 }), L: arm(-2.2, 0.86, -0.9, { w: -0.6, g: -0.7 }), r: on(27, 0, 4), l: on(4, 0, 4, 0.3) }), 'in'],
      [0.15, P({ y: -15, fwd: 22, x: 0.28, turn: -0.2, sx: 0.54, sy: -0.46, nx: 0, ny: 0.3, hy: 0.2, jaw: 0.6, ear: 1, tx: 0.7, ty: -0.4, R: arm(-1.2, 0.02, -0.7, { y: 0.9, g: 0.5 }), L: arm(-1.62, 0.1, -0.14, { y: 0.5, w: 0.1, g: 0.1 }), r: on(27, 0, 4), l: on(6, 0, 4, 0.3) }), 'in'],
      [0.32, P({ y: -15, fwd: 21, x: 0.28, turn: -0.26, sx: 0.56, sy: -0.6, nx: -0.1, ny: 0.4, hy: 0.26, jaw: 0.4, ear: 1, tx: 0.6, ty: -0.5, R: arm(-0.9, 0.1, -0.8, { y: 0.8, g: 0.5 }), L: arm(-1.15, 0, -0.7, { y: 0.95, g: 0.5 }), r: on(27, 0, 4), l: on(6, 0, 4, 0.3) }), 'out'],
      [0.8, null],
    ],
    strike(m, { g, y, yaw, marks: [q], shake }) {
      const [s, c] = [sin(yaw), cos(yaw)];
      // Four claws to a hand: four cuts across the mark, and four more the other way.
      const cut = (side) => {
        for (let i = 0; i < 4; i++) {
          const o = (i - 1.5) * 0.72;
          const at = (u, up) => ({ x: q.x + (s + c * side) * u * 0.72 + (s - c * side) * o, y: y + up, z: q.z + (c - s * side) * u * 0.72 + (c + s * side) * o });
          beam(g, L, at(-q.r * 0.9, 2.6), at(q.r * 0.9, 0.12), 0.5, 0.24);
        }
        g.vfx.slashArc(q.x - s * 2.6, y + 2, q.z - c * 2.6, yaw, { radius: 4.6, thick: 1.7, sweep: 2.1, color: L.hue, hot: L.hi, tilt: side * 0.55, flip: side, life: 0.24 });
      };
      cut(1);
      boom(g, L, q.x, q.y, q.z, q.r, { k: 0.5 });
      later(g, 0.13, () => { cut(-1); tone(g, 420, 0.14, 'sawtooth', 0.08, -300); shake(0.3); });
      thud(g, 62, 380, 0.17);
      shake(0.4);
    },
  },
  // Down on all fours; and then he is where you were standing.
  moonleap: {
    carry: [-0.42, 0.02, 34],
    rows: [
      [-1, null],
      [-0.68, but(CROUCH, { y: -17 }), 'out'],
      [-0.44, but(CROUCH, { y: -25, fwd: -15, x: 0.7 })],
      [-0.34, P({ y: 4, x: 0.72, sx: 0.12, nx: -0.24, hx: -0.1, jaw: 0.6, ear: 1, tx: 1.4, tc: -0.06, cl: 96, cf: 1, ca: PI, cr: -0.12, R: arm(-2.7, 0.3, -0.2, { g: -0.6, w: -0.3 }), L: arm(-2.6, 0.3, -0.2, { g: -0.6, w: -0.3 }), r: free(0.95, 0.5, 0.5, 0.6), l: free(0.75, 0.6, 0.4, 0.6) }), 'out'],
      [-0.12, P({ y: 6, x: 0.95, sx: 0.34, nx: -0.1, hx: 0, jaw: 0.8, ear: 1, tx: 1.2, tc: -0.1, cl: 96, cf: 1, ca: PI, cr: 0.1, cw: 0.3, R: arm(-2.55, 0.42, -0.5, { g: -0.8, w: -0.6 }), L: arm(-2.55, 0.42, -0.5, { g: -0.8, w: -0.6 }), r: free(-0.5, 1.1, -0.4, 0.5, 0.2), l: free(-0.7, 1.2, -0.4, 0.5, 0.2) })],
      [0, P({ y: -19, x: 0.8, sx: 0.34, nx: 0.1, hx: 0.1, jaw: 0.7, ear: 1, tx: 1.5, tc: -0.12, cl: 90, cf: 0.6, ca: PI, cr: -0.1, cw: 0.3, R: arm(-1.9, 0.34, -0.16, { g: -0.3, w: -0.7 }), L: arm(-1.9, 0.34, -0.16, { g: -0.3, w: -0.7 }), r: on(2, 0, 6), l: on(6, 0, 6) }), 'in'],
      [0.12, P({ y: -28, x: 0.86, sx: 0.44, nx: 0.06, hx: 0, jaw: 0.5, ear: 1, tx: 1.2, tc: 0, cl: 84, R: arm(-1.86, 0.44, -0.6, { g: -0.2, w: -0.8 }), L: arm(-1.86, 0.44, -0.6, { g: -0.2, w: -0.8 }), r: on(2, 0, 6), l: on(6, 0, 6) }), 'out'],
      [0.42, P({ y: -25, x: 0.76, sx: 0.44, nx: 0, hx: -0.1, ny: 0.2, jaw: 0.3, ear: 0.8, tx: 1, tc: 0.1, cl: 80, R: arm(-1.74, 0.4, -0.56, { g: -0.2, w: -0.8 }), L: arm(-1.74, 0.4, -0.56, { g: -0.2, w: -0.8 }), r: on(2, 0, 6), l: on(6, 0, 6) })],
      [0.98, null],
    ],
    live(m, i) {
      if (i.at > -0.4 && i.at < 0) rise(m, L, i.point(-0.4, 1.2), { rate: 60, r: 0.9, up: 0.2, size: 0.12, life: 0.5, key: 'wake' });
      else if (i.at < -0.4) gather(m, L, i.point(0, 0.5), { rate: 16, r: 2.6 });
    },
    strike(m, { g, yaw, marks: [q], shake }) {
      boom(g, L, q.x, q.y, q.z, q.r, { k: 1.1 });
      // Two hands' worth of furrows, out from where he landed.
      for (const a of [-0.5, -0.2, 0.2, 0.5]) {
        const [s, c] = [sin(yaw + a), cos(yaw + a)];
        beam(g, L, { x: q.x - s, y: q.y + 0.2, z: q.z - c }, { x: q.x + s * q.r, y: q.y + 0.15, z: q.z + c * q.r }, 0.7, 0.4);
      }
      later(g, 0.07, () => g.vfx.ring(q.x, q.y + 0.4, q.z, { color: L.hi, r0: 1, r1: q.r * 1.25, life: 0.4, thick: 0.12 }));
      thud(g, 38, 120, 0.26);
      shake(0.75);
    },
  },
  // He bows down over it, and then his head goes back.
  howl: {
    rows: [
      [-1.2, null],
      [-0.72, P({ y: -15, x: 0.3, sx: 0.62, nx: 0.3, hx: 0.5, ear: 0.6, tx: 0.1, R: arm(-0.95, -0.1, -1.5, { y: 0.4, g: 0.7 }), L: arm(-0.95, -0.1, -1.5, { y: 0.4, g: 0.7 }), r: on(-5, 0, 4), l: on(5, 0, 4) }), 'out'],
      [-0.26, P({ y: -18, x: 0.36, sx: 0.74, nx: 0.4, hx: 0.62, ear: 1, tx: 0, R: arm(-0.95, -0.14, -1.7, { y: 0.4, g: 0.9 }), L: arm(-0.95, -0.14, -1.7, { y: 0.4, g: 0.9 }), r: on(-5, 0, 4), l: on(5, 0, 4) })],
      [0, P({ y: -7, fwd: 2, x: -0.14, sx: -0.3, nx: -0.62, hx: -0.66, jaw: 0.62, ear: 1, tx: 1, tc: 0.14, R: arm(0.62, 0.72, -0.5, { g: -0.9, w: -0.5 }), L: arm(0.62, 0.72, -0.5, { g: -0.9, w: -0.5 }), r: on(-6, 0, 6), l: on(6, 0, 6) }), 'in'],
      [0.3, P({ y: -5, fwd: 3, x: -0.18, sx: -0.36, nx: -0.7, hx: -0.72, jaw: 0.72, ear: 1, tx: 1.1, tc: 0.16, R: arm(0.76, 0.84, -0.4, { g: -1, w: -0.6 }), L: arm(0.76, 0.84, -0.4, { g: -1, w: -0.6 }), r: on(-6, 0, 6), l: on(6, 0, 6) })],
      [0.8, P({ y: -7, fwd: 2, x: -0.12, sx: -0.28, nx: -0.6, hx: -0.66, jaw: 0.5, ear: 0.9, tx: 0.9, tc: 0.16, R: arm(0.6, 0.7, -0.5, { g: -0.8, w: -0.4 }), L: arm(0.6, 0.7, -0.5, { g: -0.8, w: -0.4 }), r: on(-6, 0, 6), l: on(6, 0, 6) })],
      [1.35, null],
    ],
    shiver(p, at) {
      if (at < 0 || at > 0.95) return;
      const k = 1 - at / 0.95;
      p.jaw.rotation.x += sin(at * 62) * 0.05 * k;
      p.neck.rotation.z += sin(at * 37) * 0.03 * k;
      p.head.rotation.y += sin(at * 7) * 0.2 * k;
    },
    live(m, i) {
      if (i.at < 0) return gather(m, L, i.point(0.3, 1.2), { rate: 24, r: 3.4 });
      if (i.at < 0.8) for (const { R } of monsterEvents(m, 'breath', 30)) { const h = i.point(0.35, 2.5); m.game.fx.emit(h.x, h.y, h.z, (R() - 0.5) * 2.4 + sin(m.yaw), 3 + R() * 4, (R() - 0.5) * 2.4 + cos(m.yaw), R() < 0.5 ? L.hi : L.hue, 0.1 + R() * 0.08, 0.7, -0.5); }
    },
    strike(m, { g, s, x, y, z, point, sfx, shake }) {
      boom(g, HOWL, x, y, z, s.r, { k: 0.8 });
      const h = point(0.3, 2.3);
      for (let i = 0; i < 5; i++) g.vfx.ring(h.x, h.y - i * 0.3, h.z, { color: i % 2 ? L.hi : L.hue, r0: 0.6, r1: s.r * (0.7 + i * 0.08), life: 0.55 + i * 0.05, delay: i * 0.13, thick: 0.12, gain: 0.8 });
      // Whatever is loose on the floor goes out with it.
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * TAU + x;
        g.vfx.streak({ x: x + sin(a) * 2, y: y + 0.4, z: z + cos(a) * 2 }, { x: x + sin(a) * s.r, y: y + 0.3, z: z + cos(a) * s.r }, { color: i % 2 ? L.hue : L.hi, width: 0.3, life: 0.36 });
      }
      later(g, 0.16, () => scatter(g, x, y + 0.4, z, [L.hue, L.deep, L.dust], 26, 11, 0.1, 0.8, 3, 2));
      sfx(310, 1.3, 'triangle', 0.2, 150);
      sfx(466, 1.1, 'triangle', 0.12, 190);
      later(g, 0.3, () => sfx(622, 0.9, 'triangle', 0.08, -200));
      shake(0.5);
    },
  },
  // One, the other, one again, and then his teeth: he comes on a pace with each.
  frenzy: {
    rows: [
      [-0.9, null],
      [-0.5, P({ y: -17, fwd: -10, x: 0.4, sx: 0.4, nx: 0, hx: -0.06, jaw: 0.5, ear: 1, tx: 0.9, tc: 0.12, R: arm(0.3, 0.9, -1.5, { w: -0.5, g: -0.7 }), L: arm(0.3, 0.9, -1.5, { w: -0.5, g: -0.7 }), r: on(-14, 0, 6), l: on(6, 0, 6) }), 'out'],
      [-0.12, P({ y: -20, fwd: -13, x: 0.46, sx: 0.42, nx: -0.06, hx: -0.12, jaw: 0.7, ear: 1, tx: 1, tc: 0.14, R: arm(0.5, 1.05, -1.6, { w: -0.6, g: -0.8 }), L: arm(0.5, 1.05, -1.6, { w: -0.6, g: -0.8 }), r: on(-14, 0, 6), l: on(6, 0, 6) })],
      [0, P({ y: -17, fwd: 4, x: 0.36, turn: 0.24, sx: 0.46, sy: 0.5, nx: 0, ny: -0.4, jaw: 0.6, ear: 1, tx: 0.8, ty: 0.5, R: arm(-1.78, 0.2, -0.1, { y: 0.36, w: 0 }), L: arm(0.2, 1, -1.3, { w: -0.5, g: -0.7 }), r: on(14, 0, 5), l: on(2, 0, 5, 0.3) }), 'in'],
      [0.08, P({ y: -18, fwd: 7, x: 0.36, turn: 0.3, sx: 0.5, sy: 0.6, nx: 0, ny: -0.5, jaw: 0.6, ear: 1, tx: 0.8, ty: 0.6, R: arm(-1.3, 0, -0.8, { y: 1, g: 0.4 }), L: arm(-1.6, 1, -1, { w: -0.5, g: -0.7 }), r: on(14, 0, 5), l: on(2, 0, 5, 0.4) }), 'out'],
      [0.19, P({ y: -17, fwd: 16, x: 0.36, turn: -0.24, sx: 0.46, sy: -0.5, nx: 0, ny: 0.4, jaw: 0.6, ear: 1, tx: 0.8, ty: -0.5, L: arm(-1.78, 0.2, -0.1, { y: 0.36, w: 0 }), R: arm(0.2, 1, -1.3, { w: -0.5, g: -0.7 }), r: on(12, 0, 5, 0.3), l: on(26, 0, 5) }), 'in'],
      [0.27, P({ y: -18, fwd: 19, x: 0.36, turn: -0.3, sx: 0.5, sy: -0.6, nx: 0, ny: 0.5, jaw: 0.6, ear: 1, tx: 0.8, ty: -0.6, L: arm(-1.3, 0, -0.8, { y: 1, g: 0.4 }), R: arm(-1.6, 1, -1, { w: -0.5, g: -0.7 }), r: on(12, 0, 5, 0.4), l: on(26, 0, 5) }), 'out'],
      [0.38, P({ y: -17, fwd: 25, x: 0.4, turn: 0.2, sx: 0.46, sy: 0.4, nx: 0, ny: -0.3, jaw: 0.7, ear: 1, tx: 0.8, ty: 0.4, R: arm(-1.78, 0.2, -0.1, { y: 0.36, w: 0 }), L: arm(-0.6, 0.8, -1.3, { g: -0.6 }), r: on(34, 0, 5), l: on(22, 0, 5, 0.3) }), 'in'],
      [0.54, P({ y: -20, fwd: 34, x: 0.5, sx: 0.56, nx: 0.36, hx: 0.1, jaw: 0.95, ear: 1, tx: 1, R: arm(-0.5, 0.9, -1.4, { g: -0.4 }), L: arm(-0.5, 0.9, -1.4, { g: -0.4 }), r: on(34, 0, 5), l: on(24, 0, 5, 0.3) }), 'in'],
      [0.6, P({ y: -20, fwd: 36, x: 0.5, sx: 0.58, nx: 0.42, hx: 0.16, jaw: 0, ear: 1, tx: 1, R: arm(-0.4, 0.9, -1.4, { g: -0.4 }), L: arm(-0.4, 0.9, -1.4, { g: -0.4 }), r: on(34, 0, 5), l: on(24, 0, 5, 0.3) }), 'in'],
      [1.3, null],
    ],
    strike(m, { g, s, x, y, z, yaw, lines, shake }) {
      lines.forEach((a, k) => {
        const t = [0, 0.18, 0.36][k];
        const side = k % 2 ? -1 : 1;
        later(g, t, () => {
          lane(g, L, x, y, z, a, 0.8, s.l, s.w, { secs: 0.14, k: 0.36, streak: false });
          // Four claws' width of air, gone down the lane.
          for (let i = 0; i < 4; i++) {
            const o = (i - 1.5) * 0.56;
            const at = (d, up) => ({ x: x + sin(a) * d + cos(a) * o, y: y + up, z: z + cos(a) * d - sin(a) * o });
            beam(g, L, at(1, 1.5), at(s.l, 0.3), 0.4, 0.22);
          }
          for (const d of [2.4, 5.6]) g.vfx.slashArc(x + sin(a) * d, y + 1.7, z + cos(a) * d, a, { radius: 2.8, thick: 1.2, sweep: 2, color: L.hue, hot: L.hi, tilt: side * 0.5, flip: side, life: 0.2 });
          thud(g, 70 + k * 12, 360 + k * 60, 0.13);
          shake(0.3);
        });
      });
      later(g, 0.58, () => {
        const h = { x: x + sin(yaw) * 5, z: z + cos(yaw) * 5 };
        scatter(g, h.x, y + 2, h.z, [L.hi, L.hue], 14, 5, 0.09, 0.4, 6, 1);
        tone(g, 90, 0.16, 'square', 0.16, -40);
      });
    },
  },
  // Round his head, and round, and more of it each time: then he lets it out as far as it goes.
  brokenchain: {
    rows: [
      [-1.05, null],
      [-0.72, P({ y: -9, fwd: -2, x: 0, turn: -0.1, sx: 0.08, sy: -0.16, sz: 0.06, nx: 0.16, hx: 0.12, ear: 0.5, tx: 0.4, cl: 74, cf: 1, ca: PI * 1.0, cw: 0.7, R: arm(-2.5, 0.42, -0.5, { g: 0.9 }), L: arm(-0.75, 0.7, -0.9, { g: -0.4 }), r: on(-9, 0, 5), l: on(9, 0, 5) }), 'out'],
      [-0.18, P({ y: -11, fwd: -3, x: 0, turn: -0.4, sx: 0.06, sy: -0.4, sz: 0.1, nx: 0.16, ny: 0.4, hx: 0.12, jaw: 0.4, ear: 1, tx: 0.4, ty: -0.5, cl: 112, cf: 1, ca: PI * 1.0 - TAU * 2, cw: 0.9, R: arm(-2.5, 0.5, -0.4, { g: 0.9 }), L: arm(-0.85, 0.8, -0.8, { g: -0.4 }), r: on(-9, 0, 6), l: on(9, 0, 6) })],
      // He goes round with it, and the end of it goes round the hall.
      [0, P({ y: -13, fwd: 0, spin: -PI * 0.7, x: 0.14, sx: 0.22, sy: -0.3, nx: 0.1, jaw: 0.6, ear: 1, tx: 0.8, cl: 190, cf: 1, ca: -PI * 0.5 - TAU * 2, cw: -0.5, cr: -0.12, R: arm(-0.2, 1.42, -0.1, { g: 0.9 }), L: arm(-0.4, 1, -0.6, { g: -0.5 }), r: on(0, 0, 8), l: on(0, 0, 8) }), 'in'],
      [0.3, P({ y: -14, fwd: 0, spin: -PI * 2, x: 0.16, sx: 0.26, sy: -0.2, nx: 0.1, jaw: 0.5, ear: 1, tx: 0.8, cl: 190, cf: 1, ca: -PI * 0.5 - TAU * 2, cw: -0.6, cr: -0.14, R: arm(-0.2, 1.36, -0.1, { g: 0.9 }), L: arm(-0.4, 1, -0.6, { g: -0.5 }), r: on(0, 0, 8), l: on(0, 0, 8) })],
      [0.56, P({ y: -13, fwd: 1, spin: -PI * 2, x: 0.2, turn: -0.3, sx: 0.4, sy: -0.4, nx: 0.05, ny: 0.4, jaw: 0.3, ear: 0.8, tx: 0.6, cl: 130, cf: 0.4, ca: -PI * 0.7 - TAU * 2, cw: -0.4, cr: -0.2, R: arm(0.2, 0.7, -0.4, { g: 0.6 }), L: arm(-0.7, 0.6, -0.8, { g: -0.3 }), r: on(-8, 0, 6), l: on(8, 0, 6) }), 'out'],
      [1.1, null],
    ],
    live(m, i) {
      if (i.at > -0.75 && i.at < -0.05) for (const { R } of monsterEvents(m, 'ring', 22)) { const p = i.point((R() - 0.5) * 2.4, 2.6 + R() * 0.5, (R() - 0.5) * 2.4); m.game.fx.emit(p.x, p.y, p.z, 0, -0.4, 0, R() < 0.5 ? SILVER.hi : SILVER.hue, 0.07, 0.4, 2); }
    },
    strike(m, { g, s, x, y, z, yaw, sfx, shake }) {
      hoop(g, SILVER, x, y, z, s.r0, s.r, { secs: 0.18, n: 12, k: 0.55 });
      for (let i = 0; i < 4; i++) later(g, i * 0.05, () => edge(g, i % 2 ? L : SILVER, x, y + 0.9 + i * 0.12, z, yaw - 1.2 - i * 1.5, s.r * (0.72 + i * 0.08), { sweep: 2.2, thick: 2.2, life: 0.26 }));
      sfx(720, 0.5, 'triangle', 0.14, 500);
      sfx(1460, 0.7, 'triangle', 0.08, -700);
      thud(g, 58, 520, 0.18);
      shake(0.5);
    },
  },
};

/* ------------------------------------------------------------ the chain ------------------------------------------------------------ */

const W = new THREE.Vector3();
const M = new THREE.Matrix4();
const Z = new THREE.Vector3(0, 0, 1);
const DIR = new THREE.Vector3();
const TURN = new THREE.Quaternion();
const ROLL = new THREE.Quaternion();
const PTS = Array.from({ length: LINKS + 1 }, () => new THREE.Vector3());

/** Lays the chain from his wrist: hanging and trailing behind him, or flung out on the end of his arm. */
function layChain(p, T, { t, walk, off }) {
  const u = p.unit;
  p.arms.R.h.updateWorldMatrix(true, false);
  M.copy(p.root.matrixWorld).invert().multiply(p.arms.R.h.matrixWorld);
  W.setFromMatrixPosition(M).multiplyScalar(1 / u);
  void off;
  const floor = 1.2 - T.up;
  const drop = max(0, W.y - 1 - floor);
  const len = T.cl;
  const flung = max(0, min(1, T.cf));
  for (let i = 0; i <= LINKS; i++) {
    const s = max(0, len - (LINKS - i) * LINK);
    const q = PTS[i];
    // Hanging: down to the floor, round, and out behind him in a slack line.
    const r = min(9, drop);
    const bend = drop - r;
    const arc = (r * PI) / 2;
    let [x, y, z] = [W.x, W.y - 1 - s, W.z];
    if (s > bend) {
      const a = min(1, (s - bend) / arc) * (PI / 2);
      y = floor + r * (1 - sin(a));
      const run = r * (1 - cos(a)) + max(0, s - bend - arc);
      const far = max(0, s - bend - arc);
      z = W.z - run * 0.94;
      x = W.x - run * 0.2 + sin(far * 0.085 + walk * 5 + sin(t * 0.4) * 0.3) * min(1, far / 26) * 5;
    }
    q.set(x, y, z);
    if (flung > 0.001) {
      // Flung: the hand leads and the rest comes round after it, sinking toward its end.
      const k = s / max(1, len);
      const a = T.ca + T.cw * k * k;
      const flat = s * cos(T.cr);
      const fy = max(floor, W.y + s * sin(T.cr) - k * k * 9 + sin(k * 9 - t * 16) * 1.6 * k);
      q.x += (W.x + sin(a) * flat - q.x) * flung;
      q.z += (W.z + cos(a) * flat - q.z) * flung;
      q.y += (fy - q.y) * flung;
    }
  }
  for (let i = 0; i < LINKS; i++) {
    const g = p.chain[i];
    const [a, b] = [PTS[i], PTS[i + 1]];
    DIR.subVectors(b, a);
    const l = DIR.length();
    // What is not paid out is still round his arm.
    g.visible = l > LINK * 0.3;
    if (!g.visible) continue;
    g.position.copy(a).add(b).multiplyScalar(0.5 * u);
    TURN.setFromUnitVectors(Z, DIR.multiplyScalar(1 / l));
    g.quaternion.copy(TURN).multiply(ROLL.setFromAxisAngle(Z, (i % 2) * (PI / 2) + 0.3));
    g.scale.set(1, 1, 1);
  }
}

/* ------------------------------------------------------------ himself ------------------------------------------------------------ */

const body = twoBody({
  scale: B.scale, dust: L.dust, kit: G.kit, rage: G.rage, ring: G.ring, inside: GRAND_KITS_BY_DEN[B.den].inside,
  stand: STAND, sit: SIT, moves, level: [0.42, 0.5],
  gait: { cycle: 88, duty: 0.58, lift: 8, bob: 1.8, roll: 0.07, sway: 2.4, twist: 0.16, lean: 0.12, swing: 0.55, nod: 0.05 },
  idle(T, t, { rest }) {
    // He puts his nose up now and then, and turns his ears to things.
    const sniff = max(0, sin(t * 0.33) - 0.55) * 2.2;
    T.nx -= sniff * 0.22;
    T.hx -= sniff * 0.2 + sin(t * 9) * 0.02 * sniff;
    T.ny += sin(t * 0.47) * 0.3 * rest;
    T.ear += max(0, sin(t * 0.8 + 1)) * 0.3;
    T.ty += sin(t * 0.9) * 0.2;
    T.jaw += 0.05 + sin(t * 1.25) * 0.03;
  },
  // His knees go, and his hands; and he turns round once on the floor, as they do, and lies down.
  fall: [
    [0, null],
    [0.42, P({ y: -24, fwd: 4, x: 0.4, sx: 0.5, nx: 0.2, hx: 0.2, jaw: 0.4, ear: 1, tx: 0.4, R: arm(-1.3, 0.3, -0.5, { w: -0.6 }), L: arm(-1.2, 0.3, -0.5, { w: -0.6 }), r: on(-4, 0, 5), l: on(6, 0, 5) }), 'in'],
    [0.95, P({ y: -28, fwd: 4, x: 0.5, sx: 0.4, nx: -0.4, hx: -0.5, jaw: 0.5, ear: 0.8, tx: 0.6, R: arm(-1.6, 0.36, -0.4, { w: -0.6 }), L: arm(-1.5, 0.36, -0.5, { w: -0.6 }), r: on(-4, 0, 6), l: on(6, 0, 6) })],
    [1.55, P({ y: -34, fwd: 0, x: 0.66, z: 0.86, turn: 0.3, sx: 0.3, sy: 0.1, nx: 0.3, hx: 0.3, jaw: 0.2, ear: 0.9, tx: 0.7, R: arm(-1.2, 0.3, -0.8), L: arm(-1.4, -0.1, -0.9), r: free(-0.7, 1.0, -0.6, 0.4), l: free(-0.9, 1.1, -0.6, 0.4) }), 'in'],
    [2.2, P({ y: -36.5, fwd: 0, x: 0.8, z: 1.36, turn: 0.4, sx: 0.55, sy: 0, nx: 0.7, hx: 0.5, ear: 0.7, tx: -0.9, tc: -0.3, R: arm(-1.1, 0.1, -1.2, { g: 0.5 }), L: arm(-1.0, -0.2, -1.3, { g: 0.5 }), r: free(-1.5, 1.5, -0.6, 0.3), l: free(-1.4, 1.6, -0.6, 0.3) }), 'out'],
  ],
  beats: [0.4, 1.55],
  last(m, at) {
    scatter(m.game, at.x, at.y + 0.4, at.z, [L.hi, L.hue, SILVER.hue], 34, 3, 0.1, 1.8, -0.6, 2.4);
    tone(m.game, 392, 1.4, 'triangle', 0.1, -140);
  },
  extra(p, i) {
    moves[i.atk]?.shiver?.(p, i.at);
    dangle([
      { g: p.coat[0], x: [-0.22, 1.5], z: [-0.4, 0.2], k: 9, wag: 0.07, drag: 1 },
      { g: p.coat[1], x: [-0.22, 1.5], z: [-0.2, 0.4], k: 8, wag: 0.07, drag: 1 },
      { g: p.horn, x: [-1.2, 1.2], z: [-0.1, 0.5], k: 7, wag: 0.09 },
    ], p.root, i.dt, { t: i.t, sway: sin(i.walk * TAU) * i.g, back: i.g * 0.3 });
    layChain(p, i.T, i);
  },
});

export default makeGrand('moonbound', {
  look: L,
  height: 2.35,
  rageText: 'THE MOON IS THROUGH THE WINDOW',
  flare: [0.08, 0.11, 0.2],
  build: buildLupharr,
  body,
  head: { fwd: 0.75, up: 1.85 },
  tones: { rake: [150, 0.4, 'sawtooth'], moonleap: [84, 0.7, 'sawtooth'], howl: [196, 1.0, 'triangle'], frenzy: [118, 0.7, 'sawtooth'], brokenchain: [560, 0.9, 'triangle'] },
  strikes: Object.fromEntries(Object.entries(moves).map(([k, v]) => [k, v.strike])),
  live(m, i) {
    // His breath smokes, though the hall is not so cold as that; and the light he is bound to comes off him in motes.
    if (!i.wind && !i.hit) {
      const T = worldSeconds();
      for (const { R } of monsterEvents(m, 'pant', 12)) {
        if (sin(T * 2.5) < 0.3) continue;
        const h = i.point(0.85, 1.78);
        m.game.fx.emit(h.x, h.y, h.z, sin(m.yaw) * (1.2 + R()) + (R() - 0.5) * 0.5, 0.3 + R() * 0.4, cos(m.yaw) * (1.2 + R()) + (R() - 0.5) * 0.5, R() < 0.5 ? L.hi : 0xaab4d0, 0.12 + R() * 0.08, 0.6, -0.8);
      }
    }
    rise(m, L, i.point(-0.15, 1.6), { rate: i.enraged ? 20 : 6, r: 1.1, up: 0.9, size: 0.09, life: 1.1 });
    moves[i.wind || i.hit]?.live?.(m, i);
  },
});
void alter;
