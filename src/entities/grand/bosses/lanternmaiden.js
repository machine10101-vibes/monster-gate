import * as THREE from 'three';
import { GRAND_KITS } from '../../../data/grandBosses.js';
import { forge, lerp, lit, poly, tone as shade } from '../../forgeKit.js';
import { gearMaterial } from '../../gearMesh.js';
import { meshGear } from '../../humanoid.js';
import { makeGrand } from '../brain.js';
import { buildSuited } from '../suitRig.js';
import { LOOKS, beam, boom, chime, gather, hoop, lane, later, rise, scatter, thud, tone } from '../looks.js';
import { P } from '../track.js';
import { O, wrapT } from '../orreryKit.js';
import { hangLamp } from '../wear/lantern.js';

/**
 * Ilvane, the Lantern Maiden: the first Keeper of the Starfall Orrery, at the head of its stair with the lamps still lit
 * (src/data/grandBosses.js). She has good manners and says good evening. She snuffs what comes close, as one puts a hand
 * over a wick; she sends the moths out of her sleeve; she reaches up for a chain nobody else can see and the lamps come
 * down; she kneels, and the light goes out from her in a ring; and she lowers her staff and shows one the way out.
 */
const TYPE = 'lanternmaiden';
const L = LOOKS.lamp;
const DARK = LOOKS.night;
const KIT = GRAND_KITS[TYPE].kit;
const TAU = Math.PI * 2;
const clamp01 = (v) => Math.max(0, Math.min(1, v));

/* ------------------------------ what she brings into the hall ------------------------------ */

/** The right wing of a moth of light: a fore wing and a hind wing, a ringed eye on each. */
function mothWing() {
  const f = forge({ K: 1.15, x: [-2, 20], y: 2, z: [-14, 12] });
  const fore = poly([[0, 3.4], [5, 8], [12, 10.6], [17.6, 9.6], [17, 5], [12, 1], [5, -1], [0, -1]]);
  const hind = poly([[0, 1], [7, 0.6], [11.4, -2.4], [11, -7], [7.4, -11], [5.8, -13], [4.2, -9.6], [1.4, -4.4]]);
  f.fill(-1, 0, -13.4, 18, 0.5, 11, (x, y, z) => {
    if (y < 0 || y > 0.8) return null;
    const a = -fore(x, z), b = -hind(x, z), d = Math.max(a, b);
    if (d <= 0) return null;
    const eye = Math.min(Math.hypot(x - 11.4, z - 5.8) / 2.7, Math.hypot(x - 7.2, z + 5.6) / 2.3);
    if (eye < 1) return lit(eye < 0.45 ? 0x16264e : 0xffffff);
    return lit(d < 1.2 ? 0x2f62c4 : d < 2.2 ? 0xe6f2ff : d > 3.6 && d < 4.6 ? 0x5a96ee : x < 5 ? 0xcfe4ff : 0x8fc0fa);
  });
  return f.done();
}
/** A moth, facing +z, its wings two groups that beat about its back: `children[0]` and `children[1]`. */
function moth() {
  const g = new THREE.Group();
  for (const k of [1, -1]) {
    const side = new THREE.Group();
    const w = meshGear(mothWing(), gearMaterial());
    side.add(w);
    side.scale.x = k;
    g.add(side);
  }
  const f = forge({ K: 1.3, x: 6, y: 4, z: [-10, 13] });
  f.tube([[0, 0, 5], [0, 0.4, 0], [0, 0, -8]], (t) => lerp(2.1, 0.8, t), (t) => (wrapT(t * 6, 1) < 0.4 ? 0xb9c6e4 : 0xf4efe2));
  for (const k of [-1, 1]) f.tube([[k * 0.6, 0.8, 5], [k * 2.4, 1.6, 8.6], [k * 4.4, 1.8, 11]], 0.55, 0xf4efe2);
  g.add(meshGear(f.done(), gearMaterial()));
  return g;
}
/** How a moth's wings stand, `beat` turns into its stroke. */
const flap = (o, beat) => {
  const a = Math.sin(beat * TAU) * 0.85 + 0.25;
  o.children[0].rotation.z = a;
  o.children[1].rotation.z = -a;
};
/** One of the hall's lamps, as they hang over it: hers, but heavier, a length of chain still on it. */
function hallLamp() {
  const f = forge({ K: 1.1, x: 13, y: 13, z: [-16, 34] });
  hangLamp(f, 0, 0, 17, 8.4, { h: 12, moth: false, rim: 11.6 });
  for (let i = 0; i < 5; i++) f.orb(0, 0, 18.6 + i * 3, i & 1 ? 0.8 : 1.6, i & 1 ? 1.6 : 0.8, 1.9, i & 1 ? O.brass : O.brassHi);
  const g = new THREE.Group();
  const w = meshGear(f.done(), gearMaterial());
  w.rotation.x = -Math.PI / 2;
  g.add(w);
  return g;
}

/** Two long locks of hair the colour of ash, that have come out of the hood. */
function locks() {
  const f = forge({ K: 1.4, x: 14, y: [-28, -4], z: [-28, 18] });
  for (const k of [-1, 1]) for (const [a, b, r, c] of [[0, 0, 2.3, 0xdcd6cc], [1.5, 1.6, 1.8, 0xf3eee4], [-1.4, 2, 1.7, 0xbcb6b2]]) {
    f.tube([[k * (7.6 + a * 0.4), -10.6, 14], [k * (9 + a * 0.7), -14.4, 4 - b], [k * (9.6 + a), -19.4 - b * 0.4, -6], [k * (8 + a), -22.6, -15 - b * 2], [k * (9 + a * 0.6), -22.4, -22 - b * 2]], (t) => r * (0.7 + Math.sin(Math.min(1, t * 1.05) * Math.PI) * 0.5) * (t > 0.8 ? 1 - (t - 0.8) * 3.6 : 1), (t, q, x, y, z, side) => shade(c, side > 0 ? 1.05 : 0.94));
  }
  return { ...f.done(), stand: true };
}
const made = {};
/** A model made once and shared by every one of her there will be. */
const shared = (name, make) => {
  const o = (made[name] ||= make()).clone(true);
  o.traverse((q) => { if (q.isMesh) q.userData.sharedGeo = true; });
  return o;
};
const lockMesh = () => { const g = new THREE.Group(), w = meshGear(locks(), gearMaterial()); w.rotation.x = -Math.PI / 2; g.add(w); return g; };

/** What the robes cover altogether is left off, her legs to the ankle and her arms to the elbow; and the shield she never had. */
function robed(H) {
  const joints = new Set(Object.values(H));
  const bare = (o, all) => {
    for (const c of [...o.children]) {
      if (joints.has(c) || (c.userData.trophy && !all)) continue;
      if (!c.isMesh) { bare(c, all); continue; }
      c.removeFromParent();
      if (!c.userData.sharedGeo) c.geometry.dispose();
    }
  };
  for (const j of ['legL', 'legR', 'kneeL', 'kneeR', 'armL', 'armR']) bare(H[j]);
  for (const j of ['shieldG', 'shieldBack']) bare(H[j], true);
}

/* ------------------------------ how she moves ------------------------------ */

/** Upright, the staff stood beside her, the other hand a little out: as one waits at the head of a stair. */
const STAND = P({ lean: -0.02, twist: -0.12, rx: -0.5, rz: 0.36, re: -0.98, rb: -1.5, aim: 1, lx: -0.34, lz: 0.26, le: -0.62, ll: -0.07, lr: 0.1, kl: 0.06, kr: 0.12, hx: 0.05 });
/** Where a moth is, `u` of the way down its lane: it does not fly straight. */
const waver = (u, j) => Math.sin(u * 8 + j * 2.1) * 0.42 * Math.min(1, u * 5);

const moves = {
  // She brings the lamp in under her hand, bows over it, and it is out: then both arms go wide and low, as in a curtsy.
  snuff: {
    rows: [
      [-0.9, null],
      [-0.56, P({ lean: 0.04, twist: 0.34, rx: -0.72, rz: -0.12, re: -0.62, rb: -1.5, aim: 1, lx: -2.5, lz: 0.02, le: -0.5, ll: -0.16, lr: 0.16, kl: 0.14, kr: 0.2, crouch: 0.05, hx: 0.04 })],
      [-0.13, P({ lean: 0.3, twist: 0.4, rx: -0.62, rz: -0.14, re: -0.8, rb: -1.24, aim: 1, lx: -2.1, lz: -0.06, le: -0.66, ll: -0.24, lr: 0.22, kl: 0.24, kr: 0.34, crouch: 0.22, hx: 0.4 })],
      [0, P({ lean: 0.24, twist: -0.12, rx: -0.42, rz: 1.18, re: -0.16, rb: -0.5, aim: 1, ay: 1.25, lx: -0.42, lz: 1.32, le: -0.12, ll: -0.62, lr: 0.62, kl: 0.6, kr: 0.62, crouch: 0.16, hx: -0.12 }), 'in'],
      [0.24, P({ lean: 0.16, twist: -0.2, rx: -0.5, rz: 1.42, re: -0.14, rb: -0.7, aim: 1, ay: 1.4, lx: -0.5, lz: 1.6, le: -0.1, ll: -0.64, lr: 0.64, kl: 0.62, kr: 0.64, crouch: 0.17, hx: -0.2 }), 'out'],
      [0.44, P({ lean: 0.1, twist: -0.18, rx: -0.5, rz: 1.2, re: -0.3, rb: -0.9, aim: 1, ay: 1.1, lx: -0.5, lz: 1.35, le: -0.24, ll: -0.5, lr: 0.5, kl: 0.5, kr: 0.5, crouch: 0.14, hx: -0.1 })],
      [0.95, null],
    ],
    live(m, i) {
      if (i.at < -0.1) gather(m, L, i.point(0.72, 1.12, -0.24), { rate: 30, r: 3.4 });
    },
    strike(m, { g, x, y, z, yaw, marks: [q], sfx, shake }) {
      // All the light there was comes in to her hand; then the dark goes out, and it has an edge to it.
      g.vfx.ring(x, y + 1.3, z, { color: L.hi, r0: q.r * 0.7, r1: 0.3, life: 0.16, thick: 0.2 });
      for (let k = 0; k < 3; k++) g.vfx.ring(x, y + 0.14 + k * 0.5, z, { color: k ? DARK.hue : 0xb8c8ff, r0: 0.5, r1: q.r * (1.04 - k * 0.12), life: 0.44 + k * 0.08, thick: 0.34 - k * 0.08, delay: 0.05 });
      g.vfx.scorch(q.x, q.z, q.r * 0.94, 0x070a18, 0.62, 2.6);
      g.vfx.flash(x, y + 1.4, z, L.hue, 3, 0.12, 9);
      // What a wick does when it is put out.
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * TAU + 0.4;
        g.vfx.plume(x + Math.sin(a) * q.r * 0.62, y + 0.1, z + Math.cos(a) * q.r * 0.62, { color: [0x0e1430, 0x1c2650, 0x3a4a80], count: 5, spread: 0.6, out: 0.7, up: 3.8, size: 0.62, life: 1.4, grow: 2.1, alpha: 0.66, lift: 1.8 });
      }
      for (let k = 0; k < 5; k++) {
        const a = (k / 5) * TAU + yaw;
        g.vfx.streak({ x: x + Math.sin(a) * 0.5, y: y + 1.2, z: z + Math.cos(a) * 0.5 }, { x: x + Math.sin(a + 0.24) * q.r * 0.96, y: y + 0.12, z: z + Math.cos(a + 0.24) * q.r * 0.96 }, { color: DARK.hue, width: 0.7, life: 0.34 });
      }
      scatter(g, x, y + 1.2, z, [L.hi, L.hue, DARK.hue], 26, 6.4, 0.1, 0.6, 1, 1.2);
      thud(g, 48, 118, 0.18);
      sfx(620, 0.4, 'sine', 0.12, -520);
      shake(0.4);
    },
  },
  // The left sleeve goes back like a wing, and comes through open; what was asleep in it goes down the hall three ways.
  moths: {
    rows: [
      [-1.1, null],
      [-0.72, P({ lean: 0.02, twist: -0.72, roll: -0.05, rx: -0.95, rz: 0.28, re: -0.7, rb: -1.42, aim: 1, lx: 0.55, lz: 0.72, le: -0.5, ll: 0.12, lr: -0.24, kl: 0.24, kr: 0.2, crouch: 0.06, hx: 0.06, hy: 0.5 })],
      [-0.15, P({ lean: 0.04, twist: -1.0, roll: -0.1, rx: -1.1, rz: 0.26, re: -0.6, rb: -1.36, aim: 1, lx: 0.82, lz: 1.06, le: -0.3, ll: 0.2, lr: -0.34, kl: 0.4, kr: 0.26, crouch: 0.13, hx: 0.08, hy: 0.66 })],
      [0, P({ lean: 0.2, twist: 0.62, roll: 0.04, rx: 0.1, rz: 0.86, re: -0.5, rb: -1.7, aim: 1, lx: -1.62, lz: 0.2, le: -0.08, ll: -0.62, lr: 0.5, kl: 0.42, kr: 0.2, crouch: 0.1, fwd: 0.14, hx: -0.1, hy: -0.4 }), 'in'],
      [0.5, P({ lean: 0.16, twist: 0.7, roll: 0.05, rx: 0.16, rz: 0.92, re: -0.55, rb: -1.72, aim: 1, lx: -1.82, lz: 0.3, le: -0.02, ll: -0.6, lr: 0.5, kl: 0.4, kr: 0.2, crouch: 0.09, fwd: 0.14, hx: -0.16, hy: -0.46 })],
      [1.05, null],
    ],
    stage(put, at, { m, windS }) {
      const from = m.windAt || m, s = KIT.skills.moths;
      const [sn, cs] = [Math.sin(from.yaw), Math.cos(from.yaw)];
      const near = (ahead, up, right) => [from.x + sn * ahead - cs * right, m.y + up, from.z + cs * ahead + sn * right];
      const lanes = KIT.lines('moths', from.yaw);
      for (let j = 0; j < 12; j++) {
        const u = (at - 0.02 - (j >> 2) * 0.07 - (j % 3) * 0.03) / 0.56;
        if (at < 0.02) {
          // They come awake about her sleeve.
          const k = clamp01((at + windS * 0.8 - j * 0.03) / 0.35), a = at * 5 + j * 2.4, d = 0.5 + (j % 4) * 0.28;
          const w = clamp01((at + 0.12) / 0.14);
          const [x, y, z] = near(lerp(-0.7, 1.2, w) + Math.sin(a) * d, 2.1 + Math.cos(a * 0.8 + j) * 0.7, lerp(-1.3, -0.4, w) + Math.cos(a) * d);
          const o = put(`moth${j}`, moth, x, y, z, { ry: a + 1.6, rx: -0.3, s: 1.5 * k });
          if (o) flap(o, at * 5 + j * 0.37);
          continue;
        }
        const v = clamp01(u), yaw = lanes[j % lanes.length], d = lerp(1.2, s.l, v), off = waver(v, j) * s.w * 0.6 + ((j >> 2) - 1) * 0.42;
        const [ls, lc] = [Math.sin(yaw), Math.cos(yaw)];
        const o = put(`moth${j}`, moth, from.x + ls * d - lc * off, m.y + 1.5 + Math.sin(v * 7 + j) * 0.45, from.z + lc * d + ls * off, { ry: yaw + Math.cos(v * 8 + j * 2.1) * 0.3, rx: -0.12, rz: Math.sin(v * 6 + j) * 0.3, s: 2.6 * clamp01((1.12 - u) * 5) });
        if (o) flap(o, at * 7 + j * 0.37);
      }
    },
    live(m, i) {
      if (i.at < 0) rise(m, L, i.point(-0.3, 0.9, -0.62), { rate: 24, r: 0.9, up: 1.8 });
    },
    strike(m, { g, s, x, y, z, lines, point, sfx, shake }) {
      const at = point(0.7, 1.2, -0.2);
      scatter(g, at.x, at.y, at.z, [L.hi, L.hue, 0xf4efe2], 22, 5, 0.12, 0.7, 0.6, 1.4);
      for (const a of lines) {
        const [sn, cs] = [Math.sin(a), Math.cos(a)];
        g.vfx.streak({ x: x + sn * 1.2, y: y + 0.14, z: z + cs * 1.2 }, { x: x + sn * s.l, y: y + 0.14, z: z + cs * s.l }, { color: L.deep, width: s.w * 0.9, life: 0.7, flat: true });
        // Dust off their wings, all the way down, and the floor lit where they have been.
        for (let k = 1; k <= 8; k++) later(g, 0.02 + k * 0.066, () => {
          const d = (s.l * k) / 8 - 0.4, px = x + sn * d, pz = z + cs * d;
          g.vfx.ring(px, y + 0.1, pz, { color: k & 1 ? L.hue : L.hi, r0: 0.3, r1: s.w * 0.56, life: 0.4, thick: 0.16 });
          scatter(g, px, y + 1.4, pz, [L.hi, L.hue, 0xf4efe2], 7, 2.2, 0.1, 1.0, 1.6, 0.4);
          g.vfx.plume(px, y + 1.2, pz, { color: [0xbcd8ff, L.hue], count: 2, spread: 0.7, out: 0.6, up: 0.2, size: 0.42, life: 0.8, grow: 1.6, alpha: 0.3, lift: -0.4 });
        });
      }
      chime(g, 880, 0.1, 4);
      for (let k = 0; k < 5; k++) later(g, k * 0.09, () => sfx(190 + k * 12, 0.08, 'triangle', 0.09, -60));
      shake(0.25);
    },
  },
  // Up on her toes with one hand, for the chain; she pulls, the staff goes up as the hand comes down, and it is all over the floor.
  lampfall: {
    rows: [
      [-1.25, null],
      [-0.86, P({ lean: -0.1, twist: -0.1, roll: 0.08, rx: -0.3, rz: 0.62, re: -0.8, rb: -1.5, aim: 1, lx: -2.6, lz: 0.16, le: -0.5, ll: 0.02, lr: 0.06, kl: 0.04, kr: 0.1, hx: -0.46 })],
      [-0.52, P({ lean: -0.14, twist: -0.14, roll: 0.13, rx: -0.2, rz: 0.72, re: -0.7, rb: -1.5, aim: 1, lx: -3.0, lz: 0.08, le: -0.06, ll: 0.04, lr: 0.02, kl: 0, kr: 0.02, up: 0.06, hx: -0.6 })],
      [-0.28, P({ lean: 0.1, twist: 0.2, roll: -0.12, rx: -2.5, rz: 0.3, re: -0.5, rb: -1.5, aim: 1, lx: -0.9, lz: 0.16, le: -1.7, ll: -0.2, lr: 0.2, kl: 0.3, kr: 0.34, crouch: 0.12, hx: -0.4 }), 'in'],
      [-0.12, P({ lean: 0.04, twist: 0.16, roll: -0.12, rx: -2.75, rz: 0.3, re: -0.4, rb: -1.5, aim: 1, lx: -0.7, lz: 0.2, le: -1.8, ll: -0.2, lr: 0.2, kl: 0.26, kr: 0.3, crouch: 0.1, hx: -0.44 })],
      [0, P({ lean: 0.36, twist: -0.06, rx: -1.12, rz: 0.3, re: -0.62, rb: -1.52, aim: 1, lx: -0.3, lz: 0.72, le: -0.7, ll: -0.5, lr: 0.44, kl: 0.6, kr: 0.6, crouch: 0.26, hx: 0.16 }), 'in'],
      [0.36, P({ lean: 0.3, twist: -0.06, rx: -1.05, rz: 0.32, re: -0.66, rb: -1.52, aim: 1, lx: -0.3, lz: 0.86, le: -0.6, ll: -0.48, lr: 0.42, kl: 0.56, kr: 0.56, crouch: 0.24, hx: 0.02 })],
      [0.95, null],
    ],
    stage(put, at, { m }) {
      if (at > 0.02) return;
      const from = m.windAt || m;
      KIT.spots('lampfall', from.x, from.z, from.yaw).forEach((q, j) => {
        // They light up in the roof one by one, and hang there until she pulls.
        const k = clamp01((at + 1.02 - j * 0.05) / 0.22), u = clamp01((at + 0.4) / 0.4), high = 7.6 + (j % 3) * 0.5;
        const swing = Math.sin(at * 6 + j) * 0.1 * (1 - u) + (j & 1 ? 0.5 : -0.4) * u * u;
        put(`lamp${j}`, hallLamp, q.x, m.y + lerp(high, 0.52, u * u), q.z, { s: 2.7 * k, rz: swing, rx: swing * 0.6, ry: j });
      });
    },
    live(m, i) {
      if (i.at < -0.3) rise(m, L, i.point(0.1, 1.9, -0.25), { rate: 20, r: 0.4, up: 2.6 });
    },
    strike(m, { g, y, marks, point, sfx, shake }) {
      const at = point(0.5, 0, 0.3);
      boom(g, L, at.x, y, at.z, 1.5, { k: 0.3, light: 2, crack: false });
      marks.forEach((q, i) => later(g, i * 0.025, () => {
        boom(g, L, q.x, q.y, q.z, q.r, { k: 0.7, light: i < 2 ? 4 : 0 });
        // Glass and brass, and the flame that was in it.
        g.vfx.debris(q.x, q.y + 0.5, q.z, { color: [O.brass, O.brassHi, 0x8fc4ff, 0xe6f2ff], count: 12, speed: 6, up: 5, size: [0.08, 0.26], spread: 0.5, life: 2.4 });
        g.vfx.prism(q.x, q.y, q.z, { w: 0.9, h: 2.6, color: L.hue, core: 0xffffff, rise: 0.04, hold: 0.16, fall: 0.5, taper: 0.1, alpha: 0.85, kind: 'light' });
        sfx(1900 + i * 160, 0.18, 'triangle', 0.07, -900);
      }));
      thud(g, 56, 720, 0.2);
      later(g, 0.05, () => tone(g, 2600, 0.3, 'sine', 0.05, -1500));
      shake(0.55);
    },
  },
  // Down on one knee, the staff stood before her in both hands and her head bowed on it. The light leaves her; not at her feet.
  gutter: {
    rows: [
      [-1.15, null],
      [-0.72, P({ lean: -0.04, rx: -1.62, rz: 0.1, re: -0.86, rb: -1.57, aim: 1, lx: -1.7, lz: 0.02, le: -0.8, grip: 1, ll: -0.08, lr: 0.08, kl: 0.06, kr: 0.08, hx: -0.1 })],
      [-0.22, P({ lean: -0.12, rx: -2.15, rz: 0.1, re: -0.62, rb: -1.57, aim: 1, lx: -2.2, lz: 0.02, le: -0.6, grip: 1, ll: -0.1, lr: 0.1, kl: 0.04, kr: 0.08, up: 0.03, hx: -0.34 })],
      [0, P({ lean: 0.24, rx: -1.62, rz: 0.1, re: -0.55, rb: -1.57, aim: 1, lx: -1.7, lz: 0.02, le: -0.5, grip: 1, ll: -1.38, lr: 0.3, kl: 1.44, kr: 1.6, hx: 0.36 }), 'in'],
      [0.6, P({ lean: 0.34, rx: -1.72, rz: 0.1, re: -0.5, rb: -1.57, aim: 1, lx: -1.8, lz: 0.02, le: -0.45, grip: 1, ll: -1.4, lr: 0.3, kl: 1.46, kr: 1.62, hx: 0.6 })],
      [1.15, null],
    ],
    live(m, i) {
      if (i.at < -0.05) gather(m, L, i.point(0.5, 2.2), { rate: 26, r: 2.6 });
      else if (i.at > 0) rise(m, L, i.point(0.3, 0.1), { rate: 30, r: 1.6, up: 1.6 });
    },
    strike(m, { g, s, x, y, z, point, sfx, shake }) {
      const at = point(0.62);
      boom(g, L, at.x, y, at.z, 1.8, { k: 0.4, light: 3, crack: false });
      hoop(g, L, x, y, z, s.r0, s.r, { secs: 0.18, n: 14, k: 0.6 });
      for (let k = 0; k < 3; k++) later(g, k * 0.07, () => g.vfx.ring(x, y + 0.7 - k * 0.2, z, { color: k ? L.hue : L.hi, r0: s.r0, r1: s.r, life: 0.55, thick: 0.18 }));
      // The place at her feet that it leaves alone, for as long as one could want it.
      g.vfx.ring(x, y + 0.1, z, { color: 0xffe2a0, r0: s.r0 * 0.84, r1: s.r0 * 0.9, life: 0.9, thick: 0.1, gain: 0.9 });
      thud(g, 54, 330, 0.2);
      chime(g, 440, 0.12, 4);
      later(g, 0.1, () => sfx(300, 0.8, 'sine', 0.1, -210));
      shake(0.5);
    },
  },
  // The staff comes down level under her arm, and she puts the lamp out before her to see by.
  longwick: {
    rows: [
      [-1.05, null],
      [-0.66, P({ lean: 0.02, twist: 0.62, rx: 0.36, rz: 0.3, re: -1.42, rb: -0.1, aim: 1, ay: 0.06, lx: -0.9, lz: 0.1, le: -0.8, grip: 1, ll: -0.34, lr: 0.34, kl: 0.3, kr: 0.36, crouch: 0.12, hx: -0.02, hy: -0.42 })],
      [-0.14, P({ lean: -0.04, twist: 0.86, rx: 0.62, rz: 0.32, re: -1.5, rb: -0.06, aim: 1, ay: 0.06, lx: -0.8, lz: 0.1, le: -0.9, grip: 1, ll: -0.34, lr: 0.42, kl: 0.26, kr: 0.56, crouch: 0.2, fwd: -0.14, hx: -0.06, hy: -0.6 })],
      [0, P({ lean: 0.34, twist: -0.42, rx: -1.3, rz: 0.12, re: -0.26, rb: 0.02, aim: 1, lx: -1.3, lz: 0.1, le: -0.5, grip: 1, ll: -0.9, lr: 0.66, kl: 0.84, kr: 0.16, crouch: 0.12, fwd: 0.22, hx: -0.2, hy: 0.2 }), 'in'],
      [0.56, P({ lean: 0.3, twist: -0.38, rx: -1.26, rz: 0.12, re: -0.32, rb: 0.0, aim: 1, lx: -1.26, lz: 0.1, le: -0.56, grip: 1, ll: -0.88, lr: 0.64, kl: 0.82, kr: 0.16, crouch: 0.12, fwd: 0.2, hx: -0.18, hy: 0.18 })],
      [1.1, null],
    ],
    live(m, i) {
      if (i.at < -0.04) gather(m, L, i.point(0.9, 0.95, 0.3), { rate: 34, r: 2.2 });
    },
    strike(m, { g, s, x, y, z, yaw, point, sfx, shake }) {
      const a = point(1.5, 0.98), far = { x: x + Math.sin(yaw) * s.l, y: y + 0.9, z: z + Math.cos(yaw) * s.l };
      // One long flame, held steady, then let go.
      for (let k = 0; k < 6; k++) later(g, k * 0.1, () => beam(g, L, a, far, 2.3 - k * 0.24, 0.2));
      g.vfx.flash(a.x, a.y, a.z, L.hue, 6, 0.5, 16);
      lane(g, L, x, y, z, yaw, 2, s.l, s.w, { secs: 0.24, k: 0.42, streak: false });
      for (let k = 1; k <= 4; k++) later(g, k * 0.05, () => { const d = (s.l * k) / 4; g.vfx.ring(x + Math.sin(yaw) * d, y + 1, z + Math.cos(yaw) * d, { color: L.hi, axis: { x: Math.sin(yaw), y: 0, z: Math.cos(yaw) }, r0: 0.3, r1: s.w * 0.62, life: 0.32, thick: 0.16 }); });
      thud(g, 72, 540, 0.16);
      tone(g, 784, 0.8, 'sine', 0.12, -90);
      later(g, 0.05, () => sfx(1176, 0.6, 'triangle', 0.07, -200));
      shake(0.45);
    },
  },
};

/** Three moths that never leave her, each on a round of its own. */
const ROUNDS = [[0.92, 0.7, 1.86, 0.16, 0], [0.74, -0.9, 1.5, 0.22, 2.1], [1.08, 0.56, 1.16, 0.2, 4.4]];

export default makeGrand(TYPE, {
  look: L,
  height: 2.5,
  rageText: 'GOOD NIGHT, THEN',
  build: () => buildSuited({
    armor: { helm: 'lanternset', chest: 'lanternset', arms: 'lanternset', legs: 'lanternset', boots: 'lanternset' },
    look: { skin: 0xf0dccc, hairStyle: 'bald', hair: 0xdcd6cc, eye: 0x4a90e0, ears: 'elf', tunic: 0x334676, sleeve: 0x334676, pants: 0xe8dcc0, boots: 0x334676, seed: 11 },
    // An elf, and the first of them: long from the hip down, narrow in the shoulder, small in the hand.
    form: { shoulders: 0.84, hips: 0.92, head: [0.92, 0.94, 0.92], chest: [0.92, 1.05, 0.92], arm: [0.76, 1.04, 0.78], fore: [0.86, 1.05, 0.88], hand: [0.8, 0.8, 0.8], thigh: [0.94, 1.28, 0.94], shin: [0.94, 1.26, 0.94], foot: [0.86, 0.9, 0.9] },
    right: { kind: 'ilvanestaff', s: 1.04, z: -0.5 },
    haft: 0.36,
    extras(parts, H) {
      robed(H);
      H.head.add(shared('locks', lockMesh));
      const swarm = new THREE.Group();
      for (let j = 0; j < 3; j++) { const o = shared('moth', moth); o.scale.setScalar(0.5); swarm.add(o); }
      parts.swarm = swarm;
      parts.hip.add(swarm);
    },
  }),
  man: {
    stand: STAND,
    // She does not walk so much as arrive.
    walk: { stride: 0.2, knee: 0.26, arm: 0.07, twist: 0.05, roll: 0.02, lean: 0.05, bob: 0.012 },
    moves,
    idle(T, t) {
      // Now and then she lifts the lamp to see who it is, and inclines her head to them.
      const see = Math.max(0, Math.sin(t * 0.5) - 0.5) * 2;
      T.rx -= see * 0.5;
      T.re += see * 0.2;
      T.hx += Math.max(0, Math.sin(t * 0.5 - 0.7) - 0.6) * 0.9;
      T.lean += Math.max(0, Math.sin(t * 0.5 - 0.7) - 0.6) * 0.2;
      T.lx -= Math.max(0, Math.sin(t * 0.5 - 0.7) - 0.6) * 0.8;
    },
    extra(p, i, m) {
      const t = i.dead ? 9 + i.u : i.t;
      const gone = i.dead ? clamp01(i.u / 1.4) : 0;
      const out = i.atk === 'moths' ? clamp01((i.at + i.windS * 0.8) * 4) * clamp01(1.4 - i.at) : 0;
      ROUNDS.forEach(([r, w, h, dip, a0], j) => {
        const o = p.swarm.children[j], a = a0 + t * w * 1.5;
        o.position.set(Math.sin(a) * (r + gone * 1.6), h - 0.86 + Math.sin(t * 1.9 + j * 2) * dip + gone * (1.4 + j * 0.5), Math.cos(a) * (r + gone * 1.6));
        o.rotation.set(-0.2, a + (w > 0 ? 1.57 : -1.57), Math.sin(t * 1.3 + j) * 0.3);
        o.scale.setScalar(Math.max(0.001, 0.5 * (1 - out) * (1 - gone * gone)));
        flap(o, t * 3.4 + j * 0.31);
      });
      void m;
    },
  },
  tones: { snuff: [260, 0.7, 'sine'], moths: [523, 0.5, 'triangle'], lampfall: [392, 0.8, 'triangle'], gutter: [294, 0.9, 'sine'], longwick: [587, 0.7, 'sine'] },
  strikes: Object.fromEntries(Object.entries(moves).map(([k, v]) => [k, v.strike])),
  live(m, i) {
    // The light in the lamps she wears, going up past her face.
    rise(m, L, i.point(0.05, 1.5, 0.34), { rate: 3, r: 0.2, up: 0.7, size: 0.06, key: 'wickR' });
    rise(m, L, i.point(0.05, 1.5, -0.34), { rate: 3, r: 0.2, up: 0.7, size: 0.06, key: 'wickL' });
    if (i.enraged) rise(m, L, i.point(0, 0.15), { rate: 18, r: 1.3, up: 2, key: 'rage' });
    moves[i.wind || i.hit]?.live?.(m, i);
  },
});
