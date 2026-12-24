import * as THREE from 'three';
import { GRAND_KITS } from '../../../data/grandBosses.js';
import { gearMaterial } from '../../gearMesh.js';
import { meshGear } from '../../humanoid.js';
import { forge, lit, met, prof, ring, tone as shaded, wraps } from '../../forgeKit.js';
import { C, rivet, step, wrapT } from '../castleKit.js';
import { makeGrand } from '../brain.js';
import { buildSuited } from '../suitRig.js';
import { LOOKS, boom, chime, edge, gather, lane, later, rise, scatter, thud, tone } from '../looks.js';
import { P, along, but } from '../track.js';
import { links } from '../wear/headsman.js';

/**
 * Mordrake, the Headsman of Castle Sangrave (src/data/grandBosses.js): one prisoner a day for three hundred years, and
 * every one of them gets up and goes back down the stairs. He does everything slowly but the last part. He lets the axe
 * drop in a straight line; he turns right round with it; he hauls a chain and the cages come down off their hooks; he
 * drags the block across on another; and he throws six more with a hook on each, and pulls in what they bring.
 */
const L = LOOKS.iron;
const S = LOOKS.stone;
const TAU = Math.PI * 2;
const { sin, cos, min, max, PI } = Math;
const clamp = (v, a = 0, b = 1) => max(a, min(b, v));
const soft = (u) => u * u * (3 - 2 * u);

/* ------------------------------ what he brings into the hall ------------------------------ */

const OAK = [0x2c1e1a, 0x4a3228, 0x64463a];
const iron = (k = 1) => met(shaded(C.ironMid, step(k, 0.07)));
const [dark, lip, ground] = [met(C.ironLo), met(C.ironHi), met(C.edge)];

/**
 * The axe. The head of it was the door of the castle chapel, or was made by the man who made that: oak planks under a
 * pointed arch, strapped with hinges, a ring to knock with, a lit window; and down the side that opened, an edge.
 */
function sculptAxe() {
  const f = forge({ K: 1.45, x: [-17, 56], y: 9, z: [-46, 128] });
  const arch = (x) => 93 + Math.sqrt(max(0, 27 ** 2 - (Math.abs(x - 20.5) + 8.5) ** 2));
  f.lathe(-41, 122, prof([-41, 2.7], [0, 2.7], [44, 3.1], [122, 2.9]), (z, a) => (z < 12 ? wraps.wind(0x5a4438, 0x2a1c1a, 3.2, 0.2)(z, a) : wrapT(z, 26) < 3 ? lip : wrapT(a * 1.27, 1) < 0.14 ? OAK[0] : OAK[1]));
  // The door.
  f.fill(2, -3.6, 49, 39, 3.6, 121, (x, y, z) => {
    const e = min(x - 2, 39 - x, z - 50, (arch(x) - z) * 0.72), h = 2.5 + (e < 3 ? 0.9 : 0);
    if (e < 0 || Math.abs(y) > h) return null;
    if (e < 3) return e < 1 ? ground : e > 2.2 ? dark : iron(1.05);
    // The window over it: a round one, barred, and there is a light on inside.
    const w = Math.hypot(x - 20.5, z - 103);
    if (w < 6.4) return w > 4.8 ? lip : Math.abs(x - 20.5) < 0.9 || Math.abs(z - 103) < 0.9 ? lip : Math.abs(y) > 1.7 ? 0 : lit(w < 2.8 ? 0xff8a6a : C.blood);
    const v = wrapT(x - 2.4, 6.2), plank = Math.floor((x - 2.4) / 6.2);
    return v < 0.9 ? 0x160e0e : shaded(OAK[1], step(0.92 + (plank % 3) * 0.12 + (v > 5.4 ? 0.16 : 0), 0.08));
  });
  // Three hinges come across from the haft, each ending in a leaf.
  for (const z of [59, 75, 90.4]) {
    f.fill(-4.6, -5, z - 6, 36, 5, z + 6, (x, y, dz) => {
      const d = Math.abs(dz - z), leaf = Math.hypot((x - 30) / 5, d / 4.4), w = x < 27 ? 2.5 - max(0, x) * 0.022 : 0;
      if ((d > w && leaf > 1) || Math.abs(y) > 4.3) return null;
      return w - d < 0.8 && leaf > 0.84 ? lip : wrapT(x - 1, 8) < 1.7 && d < 0.9 ? ground : iron(0.95);
    });
  }
  // The ring, on both sides of it.
  for (const s of [-1, 1]) f.fill(24, s > 0 ? 3 : -5.4, 74, 36, s > 0 ? 5.4 : -3, 88, (x, y, z) => (Math.abs(Math.hypot(x - 30, z - 81) - 3.7) < 1.1 ? met(z > 82 ? 0xf0cc80 : 0xb48c48) : null));
  // The edge: longer than the door, above and below.
  f.fill(34, -4, 34, 56, 4, 124, (x, y, z) => {
    const out = 52 - ((z - 79) / 45) ** 2 * 9, d = out - x, at = 37 + Math.max(0, Math.abs(z - 79) - 30) ** 1.6 * 0.11;
    if (d < 0 || x < at) return null;
    if (Math.abs(y) > 0.4 + 2.6 * min(1, d / 9)) return null;
    return d < 4 ? (d < 1 ? met(0xffffff) : ground) : d < 5 ? dark : x < at + 1.2 ? lip : iron(1.1);
  });
  // A weight behind to swing it by, and what holds the haft on.
  f.block(-7.6, 0, 76, 6, 5, 9.4, (x, y, z, e) => (e < 1.1 ? ground : e < 2 ? dark : iron(1)), 1.6);
  for (const z of [70.6, 81.4]) for (const s of [-1, 1]) rivet(f, -8, s * 5, z, 1.7, C.edge, C.ironHi);
  for (const z of [48.6, 118]) ring(f, z, 3.2, C.ironHi, { w: 2 });
  f.tube([[0, 0, 119], [0, 0, 127]], [2.7, 0.4], (t) => (t > 0.5 ? ground : iron(1.1)), { curve: false });
  f.block(0, 0, -42, 4, 4, 2.6, (x, y, z, e) => (e < 0.9 ? ground : iron(1)), 1.4);
  return f.done({ whole: true });
}

const made = new Map();
/** One mesh of a sculpt, however many of him there are. */
const cast = (sculpt) => {
  if (!made.has(sculpt)) {
    const g = meshGear(sculpt(), gearMaterial());
    g.traverse((q) => { if (q.isMesh) q.userData.sharedGeo = true; });
    made.set(sculpt, g);
  }
  return made.get(sculpt).clone(true);
};
/** A thing sculpted standing (its height along z), stood up. */
const upright = (sculpt) => () => {
  const g = meshGear(sculpt(), gearMaterial());
  g.rotation.x = -PI / 2;
  const o = new THREE.Group();
  o.add(g);
  return o;
};
const along3 = (sculpt) => () => meshGear(sculpt(), gearMaterial());

/** Two and a half metres of chain, along z. */
const LINK = 2.52;
const chain = along3(() => {
  const f = forge({ K: 1, x: 8, y: 8, z: [-6, 62] });
  links(f, [[0, 0, -3.5], [0, 0, 28], [0, 0, 59.5]], 3.4, { every: 2.05 });
  return f.done({ size: 0.045 });
});
/** The hook at the end of one, its point turned back the way it came. */
const hook = along3(() => {
  const f = forge({ K: 1, x: 18, y: 5, z: [-8, 30] });
  f.fill(-5, -2, -6, 5, 2, 4, (x, y, z) => (Math.abs(Math.hypot(x, z + 1) - 3) < 1.4 ? lip : null));
  f.tube([[0, 0, 2], [0, 0, 13], [4, 0, 22], [12, 0, 22], [15, 0, 13], [12.4, 0, 6]], prof([0, 2.6], [0.6, 2.9], [0.85, 2], [1, 0.5]), (t) => (t > 0.76 ? ground : t > 0.4 ? lip : iron(1)));
  f.tube([[13, 0, 11], [9.4, 0, 13]], [1.6, 0.5], ground, { curve: false });
  return f.done({ size: 0.05 });
});
/** A gibbet: the shape of a man in iron hoops, with a lid that shuts. */
const cage = upright(() => {
  const f = forge({ K: 1, x: 24, y: 24, z: [-9, 84] });
  const R = prof([0, 20], [30, 21], [44, 19.4], [56, 11], [62, 6]);
  f.lathe(0, 3.4, 21.4, (z, a, q) => (q > 0.92 ? ground : q > 0.84 ? dark : wrapT(a * 2.546, 1) < 0.2 ? dark : iron(0.9)));
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + 0.2;
    f.tube([2, 16, 30, 44, 52, 62].map((z) => [cos(a) * R(z), sin(a) * R(z), z]), 1.35, (t, q, x, y, z, side) => (side > 0 ? lip : iron(1)));
    f.tube([[cos(a) * 14, sin(a) * 14, 1], [cos(a) * 15, sin(a) * 15, -8]], [2, 0.5], (t) => (t > 0.5 ? ground : iron(1)), { curve: false });
  }
  for (const z of [16, 31, 45]) f.lathe(z - 1.6, z + 1.6, (q) => R(q) + 1.5, (q, a, k) => (k < 0.86 ? null : Math.abs(q - z) > 1 ? lip : wrapT(a * 2.546, 1) < 0.22 ? ground : iron(1)));
  f.lathe(56, 70, prof([56, 13.4], [62, 9], [70, 2.6]), (z, a) => (z < 57.4 ? ground : z < 58.6 ? dark : wrapT(a * 1.273, 1) < 0.08 ? lip : iron(1.04)));
  f.fill(-6, -1.6, 68, 6, 1.6, 82, (x, y, z) => (Math.abs(Math.hypot(x, z - 75) - 4) < 1.5 ? lip : null));
  // The lock of it.
  f.block(0, -22, 31, 4.6, 2.6, 5, (x, y, z, e) => (e < 1 ? met(0xf0cc80) : Math.hypot(x, z - 32) < 1.5 ? dark : met(0xb48c48)), 1);
  return f.done({ size: 0.052 });
});
/** The block, on its side to run: oak, banded, scored across the top. */
const block = along3(() => {
  const f = forge({ K: 1, x: 18, y: 18, z: [-16, 16] });
  f.lathe(-14, 14, prof([-14, 14.6], [-11, 15.6], [11, 15.6], [14, 14.6]), (z, a, q, x, y) => {
    if (z > 12.4) return z > 12.9 && Math.abs(x) < 1.2 && Math.abs(y) < 11.6 ? 0 : z > 12 && Math.abs(x) < 2.4 && Math.abs(y) < 12 ? 0x7a3a32 : shaded(0xa8886a, wrapT(q * 14, 3) < 0.8 ? 0.84 : 1);
    if (z < -12.4) return shaded(0x5a4234, wrapT(q * 14, 3) < 0.8 ? 0.8 : 1);
    return wrapT(a * 2.228, 1) < 0.1 ? 0x160e0e : shaded(OAK[1], step(0.86 + wrapT(a * 2.228, 1) * 0.3, 0.1));
  });
  for (const z of [-8.6, 8.6]) f.lathe(z - 2.4, z + 2.4, 16.8, (q, a, k) => (k < 0.9 ? null : Math.abs(q - z) > 1.6 ? ground : wrapT(a * 1.592, 1) < 0.14 ? ground : iron(1)));
  f.fill(-2, 14, -5, 2, 18, 5, (x, y, z) => (Math.abs(Math.hypot(y - 15, z) - 2.8) < 1.1 ? lip : null));
  return f.done({ size: 0.062 });
});

const V = new THREE.Vector3();
/** Where his free hand is, in the hall. */
const fist = (p) => p.suit.offhand.getWorldPosition(V).clone();
/** A chain from `a` to `b`, as many lengths of it as that takes. */
function run(put, key, a, b, most = 9) {
  const d = b.clone().sub(a), l = d.length();
  if (l < 0.3) return;
  const [ry, rx] = [Math.atan2(d.x, d.z), -Math.asin(clamp(d.y / l, -1, 1))];
  const n = min(most, Math.ceil(l / LINK - 0.08));
  // Taut: the lengths share what is over between them.
  for (let i = 0; i < n; i++) {
    const k = i / n;
    put(`${key}${i}`, chain, a.x + d.x * k, a.y + d.y * k, a.z + d.z * k, { rx, ry, s: 1, sz: l / (n * LINK) });
  }
}
const stance = (m) => m.windAt || m;

/* ------------------------------ how he moves ------------------------------ */

/** The axe is carried across him in both hands, its head up by his ear on the weapon side. */
const STAND = P({ lean: 0.1, twist: 0.3, rx: -0.66, rz: -0.2, re: -1.25, rb: -1.05, aim: 1, ay: 1.0, rr: 0.1, lx: -0.55, lz: 0.05, le: -0.85, grip: 1, ll: -0.2, lr: 0.2, kl: 0.18, kr: 0.2, crouch: 0.06, hx: 0.1 });

const HELD = P({ lean: -0.24, twist: 0.18, rx: -2.78, rz: -0.34, re: -0.5, rb: -2.05, aim: 1, lx: -2.65, le: -0.5, grip: 1, ll: -0.36, lr: 0.36, kl: 0.1, kr: 0.12, up: 0.04, hx: -0.34 });
const SUNK = P({ lean: 0.78, twist: 0.12, rx: -1.02, rz: -0.36, re: -0.2, rb: 0.02, aim: 1, lx: -1.0, le: -0.3, grip: 1, ll: -0.72, lr: 0.56, kl: 0.66, kr: 0.42, crouch: 0.24, fwd: 0.14, hx: 0.1 });
const LEVEL = P({ lean: 0.2, twist: 0.4, rx: -1.15, rz: 0.1, re: -0.4, rb: 0.08, rr: -1.57, aim: 1, ay: 0.7, lx: -1.25, lz: -0.2, le: -0.3, grip: 1, ll: -0.42, lr: 0.42, kl: 0.4, kr: 0.4, crouch: 0.22, hx: 0.05 });
const FLUNG = P({ lean: -0.06, twist: 0, rx: -1.0, rz: 1.35, re: -0.12, rb: -0.5, rr: 1.2, aim: 0.8, ay: 1.1, lx: -1.0, lz: 1.4, le: -0.1, ll: -0.36, lr: 0.36, kl: 0.3, kr: 0.3, crouch: 0.16, hx: -0.3 });

const moves = {
  // Straight up, and he holds it there, so that there is time to look at it. Then he lets go of the weight of it.
  thedrop: {
    rows: [
      [-1.05, null],
      [-0.72, P({ lean: -0.04, twist: 0.2, rx: -1.7, rz: -0.3, re: -1.1, rb: -1.5, aim: 1, lx: -1.6, le: -1.0, grip: 1, ll: -0.3, lr: 0.3, kl: 0.24, kr: 0.26, crouch: 0.12, hx: -0.05 })],
      [-0.42, HELD],
      [-0.13, but(HELD, { lean: -0.3, rb: -2.2, up: 0.07, hx: -0.4 })],
      [0, SUNK, 'in'],
      [0.1, but(SUNK, { lean: 0.8, rb: 0.07, crouch: 0.28, hx: 0.2 }), 'out'],
      [0.55, but(SUNK, { lean: 0.7, rb: 0.04 })],
      [1.2, null],
    ],
    live(m, i) {
      // Its edge gathers what light there is.
      if (i.at < -0.05) gather(m, L, i.point(0.1, 2.9), { rate: 22, r: 1.8, size: 0.09 });
    },
    strike(m, { g, s, x, y, z, yaw, sfx, shake }) {
      const at = (d) => [x + sin(yaw) * d, z + cos(yaw) * d];
      const [bx, bz] = at(3.9);
      boom(g, L, bx, y, bz, 2.6, { k: 1.3, light: 5 });
      lane(g, S, x, y, z, yaw, 2.4, s.l, s.w, { secs: 0.22, k: 0.8, streak: false });
      g.vfx.streak({ x: bx, y: y + 6.4, z: bz }, { x: bx, y: y + 0.2, z: bz }, { color: L.hi, width: 2.2, life: 0.2 });
      for (let k = 0; k < 4; k++) { const [cx, cz] = at(3 + k * 2.2); later(g, 0.04 + k * 0.05, () => g.vfx.crack(cx, cz, 2.4, { hot: 0, life: 5 })); }
      thud(g, 36, 96, 0.28);
      later(g, 0.04, () => sfx(1500, 0.7, 'triangle', 0.09, -1100));
      shake(0.75);
    },
  },
  // He winds himself round behind it, holds it out flat, and turns all the way.
  fullround: {
    rows: [
      [-1.0, null],
      [-0.6, but(LEVEL, { twist: 0.9, rx: -0.9, rz: 0.9, re: -0.5, ay: 1.5, lx: -1.35, lz: -0.55, crouch: 0.3, kl: 0.5, kr: 0.55, spin: 0.3, hy: -0.5 })],
      [-0.2, but(LEVEL, { twist: 1.05, rx: -0.8, rz: 1.0, re: -0.55, rb: 0.16, ay: 1.75, lx: -1.4, lz: -0.6, crouch: 0.36, kl: 0.6, kr: 0.66, spin: 0.62, hy: -0.6 })],
      [0, but(LEVEL, { spin: -0.9 }), 'in'],
      [0.16, but(LEVEL, { lean: 0.12, spin: -3.5, ll: -0.2, lr: 0.5, kl: 0.6 }), 'lin'],
      [0.32, but(LEVEL, { lean: 0.14, spin: -5.5, ll: -0.5, lr: 0.2, kr: 0.6 }), 'lin'],
      [0.48, but(LEVEL, { lean: 0.26, twist: -0.5, spin: -TAU, ay: -0.2, crouch: 0.28 }), 'out'],
      [0.7, but(LEVEL, { lean: 0.28, twist: -0.55, spin: -TAU, ay: -0.3, rb: 0.24, crouch: 0.28 })],
      [1.3, null],
    ],
    strike(m, { g, s, x, y, z, yaw, sfx, shake }) {
      for (let k = 0; k < 6; k++) {
        const a = yaw + 0.2 - k * 1.05;
        later(g, k * 0.05, () => {
          edge(g, L, x, y + 2.1, z, a, s.r - 0.6, { sweep: 1.5, thick: 2.4, life: 0.24 });
          const [px, pz] = [x + sin(a) * (s.r - 1.2), z + cos(a) * (s.r - 1.2)];
          g.vfx.sparks(px, y + 0.4, pz, [L.hi, 0xffffff], 10, 6, 0.08, 0.5, 9, 3);
          g.fx.dust(px, y, pz, 3, 2, L.dust);
        });
      }
      g.vfx.ring(x, y + 0.14, z, { color: L.hue, r0: 1.4, r1: s.r, life: 0.5, thick: 0.2 });
      g.vfx.flash(x, y + 2, z, L.hi, 3, 0.3, 14);
      tone(g, 70, 0.6, 'sawtooth', 0.2, 60);
      later(g, 0.1, () => sfx(230, 0.4, 'sawtooth', 0.12, -160));
      later(g, 0.36, () => { thud(g, 48, 120, 0.16); shake(0.4); });
      shake(0.45);
    },
  },
  // One hand up, as far as it goes, and it closes on something. Then he sits down on it, and they fall.
  gibbets: {
    rows: [
      [-1.25, null],
      [-0.84, P({ lean: -0.1, twist: -0.3, rx: -0.2, rz: 0.7, re: -0.4, rb: 0.5, rr: 0.5, aim: 1, ay: 0.95, lx: -2.7, lz: 0.2, le: -0.5, ll: -0.24, lr: 0.3, kl: 0.2, kr: 0.24, crouch: 0.08, hx: -0.4, hy: -0.2 })],
      [-0.2, P({ lean: -0.16, twist: -0.4, rx: -0.2, rz: 0.75, re: -0.36, rb: 0.5, rr: 0.5, aim: 1, ay: 0.95, lx: -3.0, lz: 0.16, le: -0.12, ll: -0.2, lr: 0.28, kl: 0.06, kr: 0.1, up: 0.05, hx: -0.55, hy: -0.2 })],
      [0, P({ lean: 0.5, twist: 0.42, rx: -0.4, rz: 0.7, re: -0.7, rb: 0.4, rr: 0.5, aim: 1, ay: 0.95, lx: -0.85, lz: 0.05, le: -1.75, ll: -0.7, lr: 0.4, kl: 0.8, kr: 0.8, crouch: 0.4, hx: -0.15 }), 'in'],
      [0.5, P({ lean: 0.44, twist: 0.36, rx: -0.4, rz: 0.7, re: -0.7, rb: 0.42, rr: 0.5, aim: 1, ay: 0.95, lx: -0.8, lz: 0.05, le: -1.7, ll: -0.66, lr: 0.4, kl: 0.76, kr: 0.76, crouch: 0.36, hx: -0.2 })],
      [1.2, null],
    ],
    stage(put, s, { m, p, T, windS }) {
      const at = stance(m), u = s / windS;
      // The chain he hauls on, up into the dark over his head.
      if (u > -0.72 && s < 0.5) {
        const a = fist(p);
        run(put, 'haul', a, new THREE.Vector3(a.x + sin(at.yaw) * 0.2, a.y + 7.6 - (T.lx + 3) * 0.4, a.z + cos(at.yaw) * 0.2), 4);
      }
      if (u < -0.86) return;
      GRAND_KITS.headsman.kit.spots('gibbets', at.x, at.z, at.yaw).forEach((q, k) => {
        // They come in out of the roof and hang, turning; then they drop, a hair apart; then they go up again.
        const late = s - k * 0.018, down = clamp((late + 0.17) / 0.17) ** 2, back = soft(clamp((s - 0.5) / 0.55));
        const hang = 7.4 + (1 - soft(clamp((u + 0.86) / 0.4))) * 5 + sin(k * 2.1 + s * 2) * 0.1;
        const y = m.y + hang * (1 - down) + back * 13 + 0.42, sway = (1 - down) * 0.12;
        const jolt = down === 1 && s < 0.4 ? sin(s * 46) * 0.05 * (1 - s / 0.4) : 0;
        put(`cage${k}`, cage, q.x, y, q.z, { ry: k * 1.7 + (1 - down) * s * 0.7, rx: sin(s * 2.6 + k) * sway + jolt, rz: cos(s * 2.2 + k * 2) * sway });
        const top = new THREE.Vector3(q.x, y + 4, q.z);
        run(put, `drop${k}_`, top, new THREE.Vector3(q.x, max(y + 7, m.y + 12), q.z), 4);
      });
    },
    strike(m, { g, marks, sfx, shake }) {
      marks.forEach((q, i) => later(g, i * 0.018, () => {
        boom(g, i ? S : L, q.x, q.y, q.z, q.r, { k: 0.8, light: i ? 0 : 4 });
        g.vfx.sparks(q.x, q.y + 0.3, q.z, [L.hi, 0xffffff], 12, 6, 0.08, 0.6, 9, 4);
        tone(g, 170 + i * 26, 0.6, 'square', 0.07, -60);
      }));
      thud(g, 42, 210, 0.24);
      for (let k = 0; k < 4; k++) later(g, 0.08 + k * 0.06, () => sfx(820 - k * 90, 0.12, 'square', 0.04, -200));
      shake(0.7);
    },
  },
  // The block comes round on the end of a chain, low, and goes across three times over.
  dragblock: {
    rows: [
      [-1.0, null],
      [-0.6, P({ lean: 0.3, twist: -0.85, rx: -0.5, rz: 0.5, re: -1.0, rb: -1.2, rr: 1.0, aim: 0.7, ay: 0.4, lx: 0.55, lz: 0.6, le: -0.1, ll: -0.34, lr: 0.5, kl: 0.4, kr: 0.6, crouch: 0.26, hy: 0.6 })],
      [-0.16, P({ lean: 0.36, twist: -1.1, rx: -0.5, rz: 0.55, re: -1.0, rb: -1.2, rr: 1.0, aim: 0.7, ay: 0.4, lx: 0.75, lz: 0.75, le: -0.05, ll: -0.3, lr: 0.56, kl: 0.4, kr: 0.7, crouch: 0.32, side: -0.08, hy: 0.7 })],
      [0, P({ lean: 0.4, twist: -0.1, rx: -0.2, rz: 0.8, re: -0.7, rb: -0.8, rr: 1.0, aim: 0.6, ay: 0.9, lx: -1.25, lz: 0.6, le: -0.1, ll: -0.6, lr: 0.46, kl: 0.6, kr: 0.4, crouch: 0.28, fwd: 0.1 }), 'in'],
      [0.26, P({ lean: 0.34, twist: 0.95, rx: 0.1, rz: 1.0, re: -0.5, rb: -0.5, rr: 1.0, aim: 0.6, ay: 1.4, lx: -1.45, lz: -0.3, le: -0.1, ll: -0.64, lr: 0.46, kl: 0.62, kr: 0.36, crouch: 0.26, fwd: 0.1, hy: -0.5 }), 'out'],
      [0.56, P({ lean: 0.24, twist: 0.8, rx: -0.1, rz: 0.9, re: -0.7, rb: -0.7, rr: 1.0, aim: 0.6, ay: 1.2, lx: -1.1, lz: -0.2, le: -0.9, ll: -0.5, lr: 0.4, kl: 0.5, kr: 0.36, crouch: 0.22, hy: -0.4 })],
      [1.2, null],
    ],
    stage(put, s, { m, p, windS }) {
      const at = stance(m), u = s / windS;
      if (u < -0.8 || s > 0.95) return;
      // Behind him on his free side; then out, and across from that side to the other; then home along the floor.
      const a = at.yaw + along([[-0.8, -2.5], [-0.5, -2.3], [-0.14, -2.0], [0, -0.52, 'in'], [0.13, 0, 'lin'], [0.26, 0.5, 'lin'], [0.42, 0.74, 'out'], [0.95, 0.5]], s < 0 ? u * 1 : s);
      const r = along([[-0.8, 3.4], [-0.14, 5.2], [0, 11.6, 'in'], [0.13, 12.2, 'lin'], [0.26, 11.8, 'lin'], [0.42, 10.4, 'out'], [0.95, 2.6, 'in']], s < 0 ? u * 1 : s);
      const b = new THREE.Vector3(at.x + sin(a) * r, m.y + 1.02, at.z + cos(a) * r);
      const grow = soft(clamp((u + 0.8) / 0.12));
      put('block', block, b.x, b.y + max(0, sin(clamp((s + 0.12) / 0.2) * PI)) * 0.5, b.z, { ry: a + PI / 2, rx: r * 1.1 + s * 9, s: max(0.01, grow) });
      if (grow > 0.5) run(put, 'tow', fist(p), new THREE.Vector3(b.x - sin(a) * 0.9, b.y + 0.2, b.z - cos(a) * 0.9), 7);
    },
    live(m, i) {
      if (i.wind) rise(m, S, i.point(-1.4, 0.05, 1.2), { rate: 26, r: 1, up: 0.8, size: 0.12, key: 'scrape' });
    },
    strike(m, { g, s, x, y, z, yaw, lines, sfx, shake }) {
      lines.forEach((a, i) => later(g, i * 0.12, () => {
        lane(g, S, x, y, z, a, 2.2, s.l, s.w, { secs: 0.16, k: 0.6, streak: false });
        const [bx, bz] = [x + sin(a) * (s.l - 1.6), z + cos(a) * (s.l - 1.6)];
        boom(g, L, bx, y, bz, 1.9, { k: 0.8, light: 3 });
        g.vfx.slashArc(x, y + 0.5, z, a, { radius: s.l - 1.4, thick: 1.8, sweep: 0.62, color: L.hue, life: 0.22 });
        thud(g, 44 + i * 8, 130 + i * 20, 0.18);
        shake(0.4);
      }));
      sfx(120, 0.6, 'sawtooth', 0.1, 90);
    },
  },
  // Six hooks go out as his arms do. He crosses his arms on what they have caught, and leans back.
  rackchains: {
    rows: [
      [-1.1, null],
      [-0.66, P({ lean: 0.52, twist: 0.1, rx: -0.85, rz: -0.35, re: -1.9, rb: -2.0, rr: 0.6, aim: 0.9, ay: 0.5, lx: -0.85, lz: -0.35, le: -1.95, ll: -0.3, lr: 0.34, kl: 0.3, kr: 0.4, crouch: 0.3, hx: 0.3 })],
      [-0.3, P({ lean: 0.62, twist: 0.12, rx: -0.8, rz: -0.4, re: -2.0, rb: -2.1, rr: 0.6, aim: 0.9, ay: 0.5, lx: -0.8, lz: -0.4, le: -2.05, ll: -0.3, lr: 0.36, kl: 0.34, kr: 0.44, crouch: 0.36, hx: 0.4 })],
      [0, FLUNG, 'in'],
      [0.14, but(FLUNG, { lean: -0.14, rz: 1.45, lz: 1.5, hx: -0.4 }), 'out'],
      [0.5, P({ lean: -0.34, twist: 0, rx: -1.05, rz: -0.2, re: -1.7, rb: -1.7, rr: 0.8, aim: 0.8, ay: 0.4, lx: -1.05, lz: -0.2, le: -1.8, ll: -0.66, lr: 0.2, kl: 0.4, kr: 0.6, crouch: 0.26, fwd: -0.12, hx: 0.1 })],
      [0.8, P({ lean: -0.28, twist: 0, rx: -1.0, rz: -0.2, re: -1.7, rb: -1.6, rr: 0.9, aim: 0.8, ay: 0.4, lx: -1.0, lz: -0.2, le: -1.8, ll: -0.6, lr: 0.2, kl: 0.36, kr: 0.5, crouch: 0.22, fwd: -0.1, hx: 0.1 })],
      [1.5, null],
    ],
    stage(put, s, { m }) {
      if (s < -0.24 || s > 0.82) return;
      const at = stance(m), sk = GRAND_KITS.headsman.kit.skills.rackchains;
      const out = s < 0 ? clamp((s + 0.24) / 0.24) ** 0.7 : s < 0.14 ? 1 : 1 - soft(clamp((s - 0.14) / 0.62));
      const reach = 1.1 + (sk.l - 2) * out;
      GRAND_KITS.headsman.kit.lines('rackchains', at.yaw).forEach((a, k) => {
        const y = m.y + 2.2 * (1 - out * 0.86) + 0.16, from = new THREE.Vector3(at.x + sin(a) * 0.9, m.y + 2.5, at.z + cos(a) * 0.9);
        const to = new THREE.Vector3(at.x + sin(a) * reach, y, at.z + cos(a) * reach);
        run(put, `rack${k}_`, from, to, 6);
        put(`hook${k}`, hook, to.x, to.y, to.z, { ry: a, rz: k * 1.1 + (s > 0 ? s * 3 : 0), s: 1.25 });
      });
    },
    live(m, i) {
      if (i.wind) gather(m, L, i.point(0.2, 1.1), { rate: 24, r: 3.4, key: 'reel' });
    },
    strike(m, { g, s, x, y, z, lines, sfx, shake }) {
      lines.forEach((a, i) => {
        lane(g, L, x, y, z, a, 1.4, s.l, s.w, { secs: 0.1, k: 0.32, tear: false });
        const [hx, hz] = [x + sin(a) * (s.l - 1), z + cos(a) * (s.l - 1)];
        g.vfx.sparks(hx, y + 0.3, hz, [L.hi, 0xffffff], 9, 5, 0.08, 0.5, 9, 3);
        // Then everything comes the other way.
        for (let k = 0; k < 4; k++) later(g, 0.16 + k * 0.12, () => {
          const d = (s.l - 1.6) * (1 - k / 4);
          g.fx.dust(x + sin(a) * d, y, z + cos(a) * d, 2, 1.4, L.dust);
          g.vfx.streak({ x: x + sin(a) * d, y: y + 0.3, z: z + cos(a) * d }, { x: x + sin(a) * max(1, d - 3.4), y: y + 0.6, z: z + cos(a) * max(1, d - 3.4) }, { color: i % 2 ? L.hue : L.hi, width: 0.5, life: 0.2 });
        });
      });
      thud(g, 60, 380, 0.2);
      for (let k = 0; k < 7; k++) later(g, k * 0.07, () => sfx(640 + (k % 3) * 130, 0.1, 'square', 0.045, -240));
      later(g, 0.2, () => { sfx(52, 0.6, 'sawtooth', 0.16, 30); shake(0.4); });
      shake(0.5);
    },
  },
};

/** On his knees with his neck out over the floor, as he has seen it done; and nobody comes. */
const FALL = [
  [0, null],
  [0.5, P({ lean: 0.24, rx: -0.5, rz: 0.4, re: -0.5, rb: 0.7, aim: 1, ay: 0.8, rr: 0.9, lx: -0.3, lz: 0.3, le: -0.5, ll: 0.1, lr: 0, kl: 1.55, kr: 1.45, hx: 0.3 }), 'in'],
  [1.15, P({ lean: 0.72, rx: -0.3, rz: 0.8, re: -0.2, rb: 0.45, aim: 1, ay: 1.2, rr: 1.4, lx: -0.5, lz: 0.4, le: -0.4, ll: 0.1, lr: 0, kl: 1.62, kr: 1.55, hx: 0.4 })],
  [1.75, P({ lean: 1.12, rx: -0.2, rz: 1.0, re: -0.1, rb: 0.3, aim: 1, ay: 1.4, rr: 1.57, lx: 0.5, lz: 0.3, le: -0.2, ll: 0.12, lr: 0, kl: 1.66, kr: 1.6, hx: 0.9 }), 'in'],
];

const Q = new THREE.Quaternion();
const REST = new THREE.Quaternion();

export default makeGrand('headsman', {
  look: L,
  flare: [0.3, 0.14, 0.12],
  height: 2.5,
  rageText: 'ONE MORE FOR THE COUNT',
  build: () => buildSuited({
    armor: { helm: 'headsmanset', chest: 'headsmanset', arms: 'headsmanset', legs: 'headsmanset', boots: 'headsmanset' },
    look: { skin: 0xa89a94, hairStyle: 'bald', eye: 0xd01428, tunic: 0x36272a, sleeve: 0x857872, pants: 0x36272a, boots: 0x1f1618 },
    // As broad as a door himself, and the head on him is small.
    form: { shoulders: 1.3, hips: 1.2, chest: [1.22, 1.04, 1.18], head: [0.96, 0.96, 0.96], arm: [1.16, 1.06, 1.16], fore: [1.18, 1.1, 1.18], hand: [1.2, 1.15, 1.2], thigh: [1.2, 0.98, 1.16], shin: [1.18, 0.98, 1.16], foot: [1.18, 1.05, 1.14] },
    haft: -0.34,
    extras(parts, H) {
      const axe = cast(sculptAxe);
      axe.rotation.z = -PI / 2;
      H.heldSlot.add(axe);
      parts.sword = H.heldSlot;
      // The great pauldron is strapped to a hunter's breast; his own rides on the shoulder it guards.
      let pad = null;
      H.upper.traverse((q) => { if (q.userData.trophy === 'chest') pad = q; });
      const seat = new THREE.Group();
      seat.position.copy(H.armR.position);
      seat.name = 'pauldron';
      H.upper.add(seat);
      seat.add(pad);
      pad.scale.set(1.2, 1.12, 1.18);
      pad.position.set(-0.285 * 1.2, -0.51 * 1.12, 0);
      parts.pad = seat;
    },
  }),
  man: {
    stand: STAND,
    walk: { stride: 0.44, knee: 0.8, arm: 0.06, twist: 0.12, roll: 0.09, lean: 0.06, bob: 0.03, pace: 2 },
    moves,
    idle(T, t) {
      // He weighs the axe; and every so often his head goes down and round, and he counts them again.
      T.rb += sin(t * 0.9) * 0.03;
      const k = max(0, sin(t * 0.36) - 0.6) * 2.5;
      T.hx += k * 0.28;
      T.hy += sin(t * 2.4) * 0.34 * k;
      T.lean += k * 0.06;
    },
    extra(p) {
      p.pad.quaternion.copy(REST).slerp(Q.copy(p.armR.quaternion), 0.62);
    },
    fall: FALL,
    last(m, at) {
      const g = m.game;
      scatter(g, at.x, m.y + 0.6, at.z, [0xf0cc80, 0xb48c48, 0xf0cc80], 22, 4, 0.16, 1.4, 11, 5);
      for (let k = 0; k < 5; k++) later(g, k * 0.09, () => tone(g, 900 + ((k * 3) % 5) * 120, 0.16, 'square', 0.04, -140));
      later(g, 0.5, () => chime(g, 196, 0.12, 2));
    },
  },
  tones: { thedrop: [70, 0.9, 'sawtooth'], fullround: [110, 0.8, 'sawtooth'], gibbets: [330, 0.9, 'square'], dragblock: [56, 0.9, 'square'], rackchains: [260, 0.8, 'square'] },
  strikes: Object.fromEntries(Object.entries(moves).map(([k, v]) => [k, v.strike])),
  live(m, i) {
    if (i.enraged) rise(m, LOOKS.blood, i.point(0.1, 1.72), { rate: 12, r: 0.5, up: 1.4, key: 'slit' });
    moves[i.wind || i.hit]?.live?.(m, i);
  },
});

