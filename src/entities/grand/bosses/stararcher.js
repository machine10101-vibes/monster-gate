import * as THREE from 'three';
import { GRAND_KITS } from '../../../data/grandBosses.js';
import { forge, lerp, lit, met, tone as shade } from '../../forgeKit.js';
import { gearMaterial } from '../../gearMesh.js';
import { meshGear } from '../../humanoid.js';
import { makeGrand } from '../brain.js';
import { buildSuited } from '../suitRig.js';
import { LOOKS, beam, boom, chime, gather, lane, later, rise, scatter, thud, tone } from '../looks.js';
import { P } from '../track.js';
import { O, starlight, wrapT } from '../orreryKit.js';

/**
 * Seretha Farshot, the star archer of the Starfall Orrery (src/data/grandBosses.js). She shot at the stars while they
 * moved, and when the sky stopped she went on shooting. Three at once off a bow laid flat; one, a very long way; a
 * handful straight up, that come down where one is about to be. Whoever gets close is left with the place she was
 * standing, and an arrow in it; and an arrow stood in the floor runs out six ways to hold what it finds.
 */
const TYPE = 'stararcher';
const L = LOOKS.star;
const KIT = GRAND_KITS[TYPE].kit;
const TAU = Math.PI * 2;
const clamp01 = (v) => Math.max(0, Math.min(1, v));

/* ------------------------------ her arrows ------------------------------ */

/** A star arrow, its nock at the origin and its point along +z: a silver shaft, three blue feathers, a star for a head. */
function starArrow() {
  const f = forge({ K: 2.4, x: 7, y: 7, z: [-2, 76] });
  f.lathe(-1, 62, 0.75, (z) => met(wrapT(z, 12) < 1.4 ? O.silverHi : O.silverMid));
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * TAU + 0.5, [c, s] = [Math.cos(a), Math.sin(a)];
    f.fill(-6, -6, 1, 6, 6, 15, (x, y, z) => {
      const u = x * c + y * s, w = Math.abs(y * c - x * s), top = z < 4 ? (z - 1) * 1.1 : 3.4 * (1 - ((z - 4) / 11) ** 1.6) + 0.6;
      return u < 0.3 || u > top || w > 0.3 ? null : u > top - 0.8 ? 0x9db8ea : k ? 0x3b5590 : 0x5f7dbe;
    });
  }
  // The head: a star with four long points, two of them along the shaft.
  f.fill(-6, -6, 54, 6, 6, 75, (x, y, z) => {
    const v = z - 62, r = Math.min(Math.hypot(x, y * 2.6), Math.hypot(y, x * 2.6)), q = (r / 5.6) ** 0.6 + (Math.abs(v) / (v > 0 ? 12.5 : 7)) ** 0.6;
    return q > 1 ? null : starlight(1.15 - q * 0.8);
  });
  return f.done();
}
/** The same in flight, with the light it leaves behind it: a comet. */
function comet() {
  const g = new THREE.Group();
  const a = meshGear(starArrow(), gearMaterial());
  a.position.z = -0.95;
  g.add(a);
  const f = forge({ K: 0.62, x: 9, y: 9, z: [-150, 6] });
  for (const [x, y, w, l, h] of [[0, 0, 3.4, 140, 0.9], [2.6, 1.4, 1.9, 96, 0.55], [-2.4, 1.8, 1.7, 82, 0.55], [0.4, -2.8, 1.8, 70, 0.4]]) f.tube([[0, 0, 2], [x, y, -l * 0.4], [x * 1.4, y * 1.4, -l]], (t) => w * (1 - t) ** 0.8 + 0.2, (t) => starlight(h * (1 - t * 0.9)));
  g.add(meshGear(f.done(), gearMaterial()));
  return g;
}
/** A star on the floor where a thread of the pinning ends, flat, 1 m to its points. */
function pinStar() {
  const f = forge({ K: 0.7, x: 68, y: [-2, 3], z: [-68, 68] });
  f.fill(-67, 0, -67, 67, 2, 67, (x, y, z) => {
    const q = (Math.abs(x) / 66) ** 0.52 + (Math.abs(z) / 66) ** 0.52, r = Math.hypot(x, z);
    return y < 0 || y > 1.5 ? null : q < 1 ? starlight(1.15 - q * 0.9) : r > 40 && r < 43 ? lit(0x4a86e8) : null;
  });
  return meshGear(f.done(), gearMaterial());
}
/** Her braid, out of the hood and down over the shoulder she does not shoot from. */
function braid() {
  const f = forge({ K: 1.5, x: [-20, 2], y: [-26, 2], z: [-48, 12] });
  const line = [[-7.6, -9, 8], [-10.6, -14, 0], [-11, -18.6, -10], [-10.4, -19.6, -24], [-10.8, -18.6, -38]];
  for (let k = 0; k < 3; k++) {
    const pts = [];
    for (let i = 0; i <= 26; i++) {
      const t = i / 26, q = t * (line.length - 1), j = Math.min(line.length - 2, Math.floor(q)), c = line[j].map((v, e) => lerp(v, line[j + 1][e], q - j)), a = t * TAU * 2.6 + (k / 3) * TAU;
      pts.push([c[0] + Math.cos(a) * 1.7, c[1] + Math.sin(a) * 1.1, c[2]]);
    }
    f.tube(pts, (t) => lerp(2.3, 1.5, t), (t, q, x, y, z, side) => shade([0x8c4a26, 0xa25a2e, 0x743a1e][k], side > 0 ? 1.12 : 0.94));
  }
  f.lathe(-41.4, -37.6, 2.8, (z) => met(z > -38.6 || z < -40.4 ? O.silverHi : O.silver), { cx: -10.8, cy: -18.6 });
  f.tube([[-10.8, -18.6, -41], [-11, -18.4, -46.6]], (t) => lerp(2.2, 0.6, t), 0x8c4a26);
  return { ...f.done(), stand: true };
}
const made = {};
/** A model made once and shared by every one of her there will be. */
const shared = (name, make) => {
  const o = (made[name] ||= make()).clone(true);
  o.traverse((q) => { if (q.isMesh) q.userData.sharedGeo = true; });
  return o;
};
const arrowMesh = () => { const g = new THREE.Group(); g.add(meshGear(starArrow(), gearMaterial())); return g; };
const braidMesh = () => { const g = new THREE.Group(), w = meshGear(braid(), gearMaterial()); w.rotation.x = -Math.PI / 2; g.add(w); return g; };

/** What the leathers cover altogether is left off her, and what the cloak hides, and the shield she has no use for. */
function covered(H) {
  const joints = new Set(Object.values(H));
  const bare = (o, all) => {
    for (const c of [...o.children]) {
      if (joints.has(c) || (c.userData.trophy && !all)) continue;
      if (!c.isMesh) { bare(c, all); continue; }
      c.removeFromParent();
      if (!c.userData.sharedGeo) c.geometry.dispose();
    }
  };
  for (const j of ['legL', 'legR', 'kneeL', 'kneeR']) bare(H[j]);
  for (const j of ['shieldG', 'shieldBack', 'backTrophy']) bare(H[j], true);
}

/* ------------------------------ how she moves ------------------------------ */

/** Easy on one hip, the bow upright beside her, her left hand at her belt: she has all night. */
const STAND = P({ lean: -0.04, twist: 0.22, roll: 0.03, rx: -0.5, rz: 0.4, re: -0.86, rb: -0.1, rr: 0.16, aim: 1, lx: 0.22, lz: 0.5, le: -1.3, ll: -0.2, lr: 0.16, kl: 0.14, kr: 0.06, hx: 0.02, hy: -0.16 });
/** Side on, the bow arm out before her and the string at her cheek. */
const DRAWN = { twist: -0.86, rx: -1.5, rz: 0.86, re: -0.06, aim: 1, hy: 0.72 };
/** Where the attack was aimed when she began it. */
const from = (m) => m.windAt || { x: m.x, z: m.z, yaw: m.yaw };

const moves = {
  // The bow laid flat, low, and three on the string together.
  threestars: {
    rows: [
      [-0.95, null],
      [-0.62, P({ ...DRAWN, lean: 0.16, twist: -0.5, rx: -0.9, rz: 0.52, re: -0.7, rb: 0.1, rr: 1.3, draw: 0.16, ll: 0.3, lr: -0.36, kl: 0.34, kr: 0.42, crouch: 0.16, hx: 0.06, hy: 0.4 })],
      [-0.12, P({ ...DRAWN, lean: 0.22, twist: -0.72, rx: -1.16, rz: 0.74, re: -0.14, rb: 0.03, rr: 1.46, draw: 0.78, ll: 0.62, lr: -0.72, kl: 0.4, kr: 0.86, crouch: 0.3, hx: -0.04, hy: 0.62 })],
      [0, P({ ...DRAWN, lean: 0.3, twist: -0.84, rx: -1.24, rz: 0.86, re: -0.06, rb: 0.03, rr: 1.46, draw: 0, lx: -0.4, lz: 1.5, le: -0.5, ll: 0.66, lr: -0.78, kl: 0.4, kr: 0.9, crouch: 0.32, hx: -0.08, hy: 0.7 }), 'in'],
      [0.36, P({ ...DRAWN, lean: 0.24, twist: -0.9, rx: -1.1, rz: 0.92, re: -0.12, rb: 0.2, rr: 1.36, draw: 0, lx: 0.3, lz: 1.6, le: -0.3, ll: 0.6, lr: -0.7, kl: 0.36, kr: 0.8, crouch: 0.28, hx: -0.06, hy: 0.7 })],
      [0.9, null],
    ],
    stage(put, at, { m }) {
      if (at < 0 || at > 0.42) return;
      const w = from(m), s = KIT.skills.threestars;
      KIT.lines('threestars', w.yaw).forEach((yaw, j) => {
        const d = Math.min(s.l, 1.6 + at * 62), [sn, cs] = [Math.sin(yaw), Math.cos(yaw)];
        put(`three${j}`, comet, w.x + sn * d, m.y + lerp(1.7, 0.9, d / s.l), w.z + cs * d, { ry: yaw, rx: 0.05, rz: at * 20 + j, s: 1.7 * clamp01((0.42 - at) * 10), sz: Math.min(1, d / 5) });
      });
    },
    live(m, i) {
      if (i.at > -0.6 && i.at < -0.03) for (let j = -1; j < 2; j++) gather(m, L, i.point(0.94, 0.86, 0.28 + j * 0.16), { rate: 14, r: 0.9, size: 0.09, key: `three${j}` });
    },
    strike(m, { g, s, x, y, z, lines, point, sfx, shake }) {
      const a = point(0.8, 0.92, 0.2);
      g.vfx.flash(a.x, a.y, a.z, L.hue, 5, 0.22, 12);
      for (const w of lines) {
        const [sn, cs] = [Math.sin(w), Math.cos(w)], far = { x: x + sn * s.l, y: y + 0.8, z: z + cs * s.l };
        beam(g, L, a, far, 0.7, 0.34);
        g.vfx.streak({ x: x + sn * 1.6, y: y + 0.12, z: z + cs * 1.6 }, { x: far.x, y: y + 0.12, z: far.z }, { color: L.hue, width: s.w * 0.8, life: 0.4, flat: true });
        for (let k = 1; k <= 5; k++) later(g, k * 0.05, () => scatter(g, x + sn * (s.l * k) / 5, y + 1, z + cs * (s.l * k) / 5, [L.hi, L.hue, L.deep], 7, 2.8, 0.1, 0.7, 2, 1.4));
        later(g, 0.28, () => {
          g.vfx.ring(far.x, y + 0.7, far.z, { color: L.hue, axis: { x: sn, y: 0, z: cs }, r0: 0.2, r1: 1.5, life: 0.36, thick: 0.18 });
          g.vfx.prism(far.x, y, far.z, { w: 0.5, h: 2.4, color: L.hue, core: 0xffffff, rise: 0.04, hold: 0.1, fall: 0.3, taper: 0.1, alpha: 0.8, kind: 'light' });
        });
      }
      for (let k = 0; k < 3; k++) later(g, k * 0.03, () => { tone(g, 150 + k * 40, 0.24, 'triangle', 0.14, -60); sfx(1320 + k * 260, 0.3, 'sine', 0.07, -500); });
      shake(0.3);
    },
  },
  // One, a very long way.
  farshot: {
    rows: [
      [-1.2, null],
      [-0.86, P({ ...DRAWN, lean: 0.04, twist: -0.6, rx: -1.86, rz: 0.62, re: -0.36, rb: -0.5, draw: 0.12, ll: 0.2, lr: -0.3, kl: 0.1, kr: 0.24, crouch: 0.05, hx: -0.16, hy: 0.5 })],
      [-0.44, P({ ...DRAWN, lean: -0.1, twist: -0.98, rx: -1.54, rz: 1.0, rb: 0.02, draw: 0.8, ll: 0.46, lr: -0.62, kl: 0.42, kr: 0.34, crouch: 0.16, fwd: -0.1, hx: 0.04, hy: 0.84 })],
      [-0.05, P({ ...DRAWN, lean: -0.14, twist: -1.04, rx: -1.56, rz: 1.06, rb: 0.02, draw: 0.86, ll: 0.5, lr: -0.68, kl: 0.5, kr: 0.36, crouch: 0.2, fwd: -0.14, hx: 0.06, hy: 0.9 })],
      [0, P({ ...DRAWN, lean: -0.04, twist: -1.12, rx: -1.6, rz: 1.14, re: 0, rb: 0.02, draw: 0, lx: 0.2, lz: 1.72, le: -0.1, ll: 0.5, lr: -0.72, kl: 0.4, kr: 0.44, crouch: 0.18, fwd: -0.02, hx: 0.02, hy: 0.96 }), 'in'],
      [0.24, P({ ...DRAWN, lean: 0.06, twist: -1.1, rx: -1.5, rz: 1.12, re: -0.02, rb: 0.5, draw: 0, lx: 0.36, lz: 1.66, le: -0.2, ll: 0.46, lr: -0.66, kl: 0.34, kr: 0.44, crouch: 0.15, hx: -0.02, hy: 0.94 })],
      [0.55, P({ ...DRAWN, lean: 0.06, twist: -1.0, rx: -1.36, rz: 1.02, re: -0.1, rb: 0.66, draw: 0, lx: 0.3, lz: 1.4, le: -0.4, ll: 0.4, lr: -0.6, kl: 0.3, kr: 0.4, crouch: 0.12, hx: -0.04, hy: 0.86 })],
      [1.1, null],
    ],
    stage(put, at, { m }) {
      if (at < 0 || at > 0.4) return;
      const w = from(m), s = KIT.skills.farshot, d = Math.min(s.l, 2 + at * 104), [sn, cs] = [Math.sin(w.yaw), Math.cos(w.yaw)];
      put('far', comet, w.x + sn * d, m.y + lerp(2.4, 1.2, d / s.l), w.z + cs * d, { ry: w.yaw, rx: 0.05, rz: at * 26, s: 3.2 * clamp01((0.4 - at) * 8), sz: Math.min(1, d / 9) });
    },
    live(m, i) {
      if (i.at < -0.04 && i.at > -0.9) gather(m, L, i.point(1.2, 1.32, 0.1), { rate: 44, r: 2.4, size: 0.12 });
    },
    strike(m, { g, s, x, y, z, yaw, point, sfx, shake }) {
      const a = point(1.2, 1.32, 0.05), [sn, cs] = [Math.sin(yaw), Math.cos(yaw)], far = { x: x + sn * s.l, y: y + 1.1, z: z + cs * s.l };
      beam(g, L, a, far, 1.5, 0.5);
      later(g, 0.08, () => beam(g, L, a, far, 0.8, 0.5));
      g.vfx.flash(a.x, a.y, a.z, L.hue, 7, 0.3, 16);
      lane(g, L, x, y, z, yaw, 1.8, s.l, s.w, { secs: 0.2, k: 0.5 });
      // The air it goes through closes behind it in rings.
      for (let k = 1; k <= 6; k++) later(g, k * 0.034, () => { const d = (s.l * k) / 6; g.vfx.ring(x + sn * d, y + 1.3, z + cs * d, { color: k & 1 ? L.hi : L.hue, axis: { x: sn, y: 0, z: cs }, r0: 0.3, r1: s.w * (0.6 + k * 0.05), life: 0.4, thick: 0.14 }); });
      later(g, 0.2, () => boom(g, L, far.x, y, far.z, 1.9, { k: 0.7, light: 4 }));
      tone(g, 96, 0.6, 'triangle', 0.24, -50);
      thud(g, 60, 420, 0.14);
      later(g, 0.03, () => sfx(1980, 0.7, 'sine', 0.1, -1500));
      shake(0.6);
    },
  },
  // Straight up, a handful; she has her back half turned by the time they come down.
  starfall: {
    rows: [
      [-1.3, null],
      [-0.98, P({ ...DRAWN, lean: -0.1, twist: -0.4, rx: -2.0, rz: 0.42, re: -0.5, rb: -1.0, draw: 0.2, ll: -0.1, lr: 0.14, kl: 0.1, kr: 0.12, hx: -0.4, hy: 0.2 })],
      [-0.62, P({ ...DRAWN, lean: -0.3, twist: -0.46, rx: -2.62, rz: 0.48, re: -0.04, rb: -1.44, draw: 0.82, ll: -0.34, lr: 0.34, kl: 0.42, kr: 0.36, crouch: 0.12, hx: -0.66, hy: 0.2 })],
      [-0.54, P({ ...DRAWN, lean: -0.26, twist: -0.4, rx: -2.78, rz: 0.42, re: 0, rb: -1.46, draw: 0, lx: -0.6, lz: 1.5, le: -0.3, ll: -0.3, lr: 0.32, kl: 0.36, kr: 0.32, crouch: 0.08, hx: -0.7, hy: 0.2 }), 'in'],
      [-0.2, P({ lean: -0.1, twist: 0.1, rx: -2.2, rz: 0.4, re: -0.2, rb: -1.2, aim: 1, lx: -1.9, lz: 0.5, le: -0.5, ll: -0.1, lr: 0.2, kl: 0.14, kr: 0.18, hx: -0.5 })],
      [0, P({ lean: 0.2, twist: 0.62, roll: 0.06, rx: 0.42, rz: 0.86, re: -0.24, rb: 0.5, rr: 0.3, aim: 1, ay: 0.9, lx: -1.0, lz: 0.6, le: -0.16, ll: -0.5, lr: 0.46, kl: 0.5, kr: 0.36, crouch: 0.14, hx: 0.3, hy: -0.4 }), 'in'],
      [0.4, P({ lean: 0.14, twist: 0.7, roll: 0.05, rx: 0.36, rz: 0.84, re: -0.3, rb: 0.46, rr: 0.3, aim: 1, ay: 0.92, lx: -0.8, lz: 0.7, le: -0.24, ll: -0.46, lr: 0.42, kl: 0.44, kr: 0.34, crouch: 0.12, hx: 0.22, hy: -0.46 })],
      [0.95, null],
    ],
    stage(put, at, { m }) {
      const w = from(m);
      if (at > -0.56 && at < -0.26) {
        // Going up, all of them, in a sheaf.
        for (let j = 0; j < 7; j++) {
          const u = (at + 0.56) / 0.3, a = (j / 7) * TAU, d = 0.3 + u * 1.6;
          put(`up${j}`, comet, w.x + Math.sin(w.yaw) * 0.6 + Math.sin(a) * d, m.y + 4 + u * 13, w.z + Math.cos(w.yaw) * 0.6 + Math.cos(a) * d, { rx: -Math.PI / 2 + 0.1 * Math.cos(a), ry: 0, s: 1.2, sz: 0.6 });
        }
      }
      if (at > -0.36 && at < 0.5) KIT.spots('starfall', w.x, w.z, w.yaw).forEach((q, j) => {
        const u = clamp01((at + 0.36 - j * 0.014) / (0.36 - j * 0.014)), h = lerp(16, 1.5, u);
        const lean = 0.22, sn = Math.sin(w.yaw), cs = Math.cos(w.yaw);
        put(`fall${j}`, comet, q.x + sn * -lean * (h - 1.5), m.y + h, q.z + cs * -lean * (h - 1.5), { rx: Math.PI / 2 - lean, ry: w.yaw, s: 2 * clamp01((0.5 - at) * 6), sz: at > 0 ? Math.max(0.24, 1 - at * 8) : 1 });
      });
    },
    live(m, i) {
      if (i.at < -0.56) gather(m, L, i.point(0.3, 2.3, 0.1), { rate: 30, r: 1.6 });
    },
    strike(m, { g, marks, sfx, shake }) {
      marks.forEach((q, i) => later(g, i * 0.022, () => {
        boom(g, L, q.x, q.y, q.z, q.r, { k: 0.55, light: i < 2 ? 4 : 0 });
        g.vfx.prism(q.x, q.y, q.z, { w: 0.5, h: 4.4, color: L.hue, core: 0xffffff, rise: 0.03, hold: 0.12, fall: 0.46, taper: 0.06, alpha: 0.8, kind: 'light' });
        sfx(1500 + (i % 4) * 220, 0.3, 'sine', 0.06, -900);
      }));
      thud(g, 58, 520, 0.18);
      chime(g, 990, 0.08, 4);
      shake(0.5);
    },
  },
  // Down like a cat, and up, and back over the lot of them; the arrow goes in where she was.
  vault: {
    rows: [
      [-0.8, null],
      [-0.42, P({ lean: 0.5, twist: -0.5, rx: -1.0, rz: 0.7, re: -0.8, rb: 0.3, rr: 1.35, aim: 1, draw: 0.1, ll: -0.7, lr: 0.5, kl: 1.3, kr: 1.2, crouch: 0.58, hx: -0.36, hy: 0.4 })],
      [-0.16, P({ lean: 0.56, twist: -0.6, rx: -1.04, rz: 0.74, re: -0.8, rb: 0.3, rr: 1.4, aim: 1, draw: 0.3, ll: -0.76, lr: 0.5, kl: 1.4, kr: 1.3, crouch: 0.62, hx: -0.4, hy: 0.44 })],
      [0, P({ lean: 0.5, twist: -0.8, rx: -1.0, rz: 0.8, re: -0.04, rb: 1.05, aim: 1, draw: 0, lx: 0.1, lz: 1.6, le: -0.2, ll: -1.1, lr: -0.5, kl: 1.5, kr: 1.2, up: 0.95, tip: -0.22, hx: 0.36, hy: 0.6 }), 'in'],
      [0.2, P({ lean: 0.3, twist: -0.7, rx: -1.0, rz: 0.72, re: -0.1, rb: 0.9, aim: 1, lx: 0.4, lz: 1.5, le: -0.4, ll: -1.3, lr: -0.9, kl: 1.7, kr: 1.6, up: 1.2, tip: -0.34, hx: 0.3, hy: 0.5 }), 'out'],
      [0.42, P({ lean: 0.1, twist: -0.4, rx: -0.8, rz: 0.8, re: -0.3, rb: 0.5, aim: 1, lx: -0.2, lz: 1.1, le: -0.4, ll: -0.5, lr: 0.1, kl: 0.7, kr: 0.6, up: 0.5, tip: -0.1, hx: 0.12, hy: 0.3 })],
      [0.58, P({ lean: 0.46, twist: -0.3, rx: -0.6, rz: 0.9, re: -0.4, rb: 0.3, aim: 1, lx: -0.9, lz: 0.4, le: -0.3, ll: -0.7, lr: 0.56, kl: 1.2, kr: 1.2, crouch: 0.5, hx: -0.3, hy: 0.2 }), 'in'],
      [1.05, null],
    ],
    stage(put, at, { m }) {
      if (at < -0.03 || at > 0.62) return;
      const w = from(m), u = clamp01((at + 0.03) / 0.05), h = lerp(3.4, 1.5, u);
      put('stuck', comet, w.x + Math.sin(w.yaw) * lerp(-0.6, 0.2, u), m.y + h, w.z + Math.cos(w.yaw) * lerp(-0.6, 0.2, u), { rx: Math.PI / 2 - 0.3, ry: w.yaw, s: 2 * clamp01((0.62 - at) * 6), sz: at > 0.04 ? Math.max(0.24, 1 - (at - 0.04) * 8) : 1 });
    },
    live(m, i) {
      if (i.at < 0) rise(m, L, i.point(0, 0.1), { rate: 34, r: 1.2, up: 1.2 });
      else if (i.at < 0.5) rise(m, L, i.point(0, 0.6), { rate: 40, r: 0.5, up: -0.6, key: 'wake' });
    },
    strike(m, { g, x, y, z, marks: [q], sfx, shake }) {
      boom(g, L, q.x, q.y, q.z, q.r, { k: 1, light: 6 });
      g.vfx.prism(x, y, z, { w: 1, h: 5, color: L.hue, core: 0xffffff, rise: 0.03, hold: 0.12, fall: 0.4, taper: 0.06, alpha: 0.85, kind: 'light' });
      // Eight points to the star it goes off in, along the floor.
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * TAU, d = q.r * (k & 1 ? 0.6 : 0.98);
        g.vfx.streak({ x: q.x, y: q.y + 0.14, z: q.z }, { x: q.x + Math.sin(a) * d, y: q.y + 0.14, z: q.z + Math.cos(a) * d }, { color: L.hi, width: 0.9, life: 0.44, flat: true });
      }
      g.vfx.plume(x, y + 0.1, z, { color: [L.dust, 0x8a96c0], count: 10, ring: true, spread: 1.2, out: 4.6, up: 0.7, size: 0.7, life: 0.8, grow: 2, alpha: 0.5 });
      thud(g, 62, 240, 0.2);
      tone(g, 130, 0.3, 'triangle', 0.18, -40);
      sfx(1760, 0.5, 'sine', 0.09, -1200);
      shake(0.5);
    },
  },
  // One in her hand, held up for the light to find; then down on a knee and into the floor with it, and it goes six ways.
  pinning: {
    rows: [
      [-1.1, null],
      [-0.7, P({ lean: -0.12, twist: -0.24, rx: -0.5, rz: 0.8, re: -0.3, rb: -0.3, rr: 0.4, aim: 1, lx: -2.5, lz: 0.2, le: -0.5, ll: -0.24, lr: 0.2, kl: 0.1, kr: 0.12, hx: -0.4, hy: 0.1 })],
      [-0.16, P({ lean: -0.2, twist: -0.36, rx: -0.4, rz: 1.0, re: -0.2, rb: -0.3, rr: 0.5, aim: 1, lx: -2.95, lz: 0.14, le: -0.24, ll: -0.3, lr: 0.24, kl: 0.06, kr: 0.12, up: 0.05, hx: -0.56, hy: 0.12 })],
      [0, P({ lean: 0.76, twist: 0.3, rx: 0.5, rz: 0.94, re: -0.3, rb: -0.5, rr: 0.7, aim: 1, lx: -1.12, lz: 0.02, le: -0.1, ll: -1.42, lr: 0.34, kl: 1.5, kr: 1.62, hx: 0.24 }), 'in'],
      [0.5, P({ lean: 0.7, twist: 0.26, rx: 0.46, rz: 0.94, re: -0.34, rb: -0.5, rr: 0.7, aim: 1, lx: -1.06, lz: 0.02, le: -0.12, ll: -1.4, lr: 0.32, kl: 1.48, kr: 1.6, hx: -0.24 })],
      [1.05, null],
    ],
    stage(put, at, { m }) {
      if (at < 0.02 || at > 0.6) return;
      const w = from(m), s = KIT.skills.pinning;
      KIT.lines('pinning', w.yaw).forEach((yaw, j) => {
        const u = clamp01((at - 0.02) / 0.14), k = clamp01((0.6 - at) * 6), d = s.l * u;
        put(`pin${j}`, pinStar, w.x + Math.sin(yaw) * d, m.y + 0.12, w.z + Math.cos(yaw) * d, { ry: at * 2.4 + yaw, s: 1.15 * k * (0.3 + 0.7 * u) });
      });
    },
    live(m, i) {
      if (i.at < -0.04) gather(m, L, i.point(0.1, 2.5, -0.2), { rate: 34, r: 1.8 });
      else if (i.at > 0) rise(m, L, i.point(0.7, 0.1, -0.1), { rate: 30, r: 0.5, up: 2.6 });
    },
    strike(m, { g, s, x, y, z, lines, point, sfx, shake }) {
      const c = point(0.62, 0, -0.1);
      boom(g, L, c.x, y, c.z, 1.6, { k: 0.5, light: 5 });
      lines.forEach((a, i) => {
        const [sn, cs] = [Math.sin(a), Math.cos(a)], far = { x: x + sn * s.l, y: y + 0.16, z: z + cs * s.l };
        for (const [w, col, life] of [[s.w * 0.9, L.deep, 0.62], [0.6, L.hi, 0.56]]) g.vfx.streak({ x: x + sn * 0.6, y: y + 0.16, z: z + cs * 0.6 }, far, { color: col, width: w, life, flat: true });
        lane(g, L, x, y, z, a, 1.6, s.l, s.w, { secs: 0.16, k: 0.26, tear: false, streak: false, step: 3.2 });
        later(g, 0.15, () => { g.vfx.ring(far.x, y + 0.14, far.z, { color: L.hue, r0: 0.2, r1: 1.5, life: 0.5, thick: 0.2 }); sfx(1100 + i * 130, 0.24, 'triangle', 0.05, -200); });
      });
      thud(g, 58, 300, 0.2);
      chime(g, 740, 0.11, 4);
      shake(0.5);
    },
  },
};

export default makeGrand(TYPE, {
  look: L,
  height: 2.3,
  rageText: 'LET US SEE HOW FAR YOU GET',
  build: () => buildSuited({
    armor: { helm: 'farshotset', chest: 'farshotset', arms: 'farshotset', legs: 'farshotset', boots: 'farshotset', cape: 'serethacloak' },
    look: { skin: 0xd8ae8c, hairStyle: 'bald', hair: 0x8c4a26, eye: 0x7ab8ff, ears: 'elf', tunic: 0x212b4c, sleeve: 0x212b4c, pants: 0x212b4c, boots: 0x212b4c, seed: 23 },
    // Long in the leg and the arm, narrow, a small head carried high.
    form: { shoulders: 0.86, hips: 0.92, head: [0.88, 0.9, 0.88], chest: [0.88, 1.04, 0.88], arm: [0.78, 1.06, 0.78], fore: [0.8, 1.06, 0.8], hand: [0.8, 0.8, 0.8], thigh: [0.86, 1.3, 0.86], shin: [0.86, 1.3, 0.86], foot: [0.82, 0.9, 0.96] },
    right: { kind: 'serethabow', s: 1.2 },
    arrow: () => { const a = shared('arrow', arrowMesh); a.scale.setScalar(0.98); return a; },
    extras(parts, H) {
      covered(H);
      H.head.add(shared('braid', braidMesh));
      // The one she plants: in her left fist, its point down.
      const pin = shared('arrow', arrowMesh);
      pin.rotation.x = Math.PI / 2;
      pin.position.set(0, 0.5, 0);
      pin.visible = false;
      parts.pin = pin;
      H.offhand.add(pin);
    },
  }),
  man: {
    stand: STAND,
    walk: { stride: 0.5, knee: 0.8, arm: 0.2, twist: 0.12, roll: 0.03, lean: 0.07, bob: 0.02 },
    moves,
    idle(T, t) {
      // Now and then a look up, at where they used to go by.
      const up = Math.max(0, Math.sin(t * 0.42) - 0.55) * 2.2;
      T.hx -= up * 0.5;
      T.lean -= up * 0.08;
      T.rx -= up * 0.16;
      T.roll += Math.sin(t * 0.7) * 0.012;
    },
    extra(p, i) {
      p.pin.visible = !i.dead && i.atk === 'pinning' && i.at > -i.windS * 0.8 && i.at < 0.6;
    },
  },
  tones: { threestars: [660, 0.4, 'triangle'], farshot: [220, 0.9, 'triangle'], starfall: [880, 0.6, 'sine'], vault: [330, 0.3, 'triangle'], pinning: [494, 0.7, 'sine'] },
  strikes: Object.fromEntries(Object.entries(moves).map(([k, v]) => [k, v.strike])),
  live(m, i) {
    // What comes loose at the shoulders of the cloak, and goes out at the hem.
    rise(m, L, i.point(-0.34, 1.3, 0.1), { rate: i.enraged ? 16 : 6, r: 0.4, up: -1.5, size: 0.08, life: 0.9, g: 0.4, key: 'cloak' });
    if (i.enraged) rise(m, L, i.point(0, 0.15), { rate: 16, r: 1.1, up: 2.2, key: 'rage' });
    moves[i.wind || i.hit]?.live?.(m, i);
  },
});
