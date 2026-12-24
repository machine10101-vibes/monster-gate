import * as THREE from 'three';
import { GRAND_KITS } from '../../../data/grandBosses.js';
import { gearMaterial } from '../../gearMesh.js';
import { meshGear } from '../../humanoid.js';
import { forge, lit, tone as shade, ease, lerp, prof, smooth } from '../../forgeKit.js';
import { piece, stand } from '../../regalia.js';
import { makeGrand } from '../brain.js';
import { C, bloom, noise, vine, wrapT } from '../castleKit.js';
import { LOOKS, boom, gather, hoop, lane, later, rise, scatter, thud } from '../looks.js';
import { buildSuited } from '../suitRig.js';
import { P } from '../track.js';

/**
 * Rosaline Thorne, the Red Huntress: keeper of the hedge maze and of what grows at the heart of it
 * (src/data/grandBosses.js). What she shoots she has grown, long-stemmed, and it opens where it lands. She looses five
 * at once down five paths; she kneels and sends one along the ground, and it comes up all the way; she shoots straight
 * up and has curtseyed before they are down; she shuts herself up like a bud and the garden opens round her; and she
 * puts two fingers to her lips, and the pack comes out of the hedge.
 */
const L = LOOKS.rose;
const KIT = GRAND_KITS.redhuntress.kit;
const TAU = Math.PI * 2;
const SIZE = 1.72;
const CANE = { metal: false, lo: 0x161115, mid: 0x2b2126, hi: 0x5a4642 };
const clamp01 = (v) => Math.max(0, Math.min(1, v));
/** 0 before `a`, 1 after `b`, by way of a slow start and a slow stop. */
const go = (a, b, s) => ease(a, b, s);

/* ------------------------------ what she grows ------------------------------ */

const STUFF = gearMaterial();
/** Something sculpted standing (x across, front at -y, z up), made to be put down in the garden: it faces where it is turned. */
const grown = (f, size = 1) => {
  const g = new THREE.Group();
  const q = meshGear(stand(f), STUFF);
  q.rotation.x = -Math.PI / 2;
  q.scale.setScalar(size);
  g.add(q);
  return g;
};

/** What she shoots: a rose on a stem as long as an arm, shut, its own leaves for a fletching. It flies along +z. */
function stem() {
  const f = forge({ K: 1.4, x: 8, y: 8, z: [-2, 74] });
  f.tube([[0, 0, 0], [0.6, 0, 20], [-0.5, 0.4, 44], [0, 0, 60]], 0.95, (t) => (wrapT(t * 7, 1) < 0.16 ? C.thornLo : C.thorn));
  for (let i = 0; i < 5; i++) { const a = i * 2.2, z = 18 + i * 8; f.tube([[0, 0, z], [Math.cos(a) * 3.4, Math.sin(a) * 3.4, z - 2]], [0.9, 0.25], C.roseLo, { curve: false }); }
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * TAU + 0.5, [c, s] = [Math.cos(a), Math.sin(a)];
    f.tube([[0, 0, 13], [c * 3.6, s * 3.6, 8], [c * 5.6, s * 5.6, 1.4]], (t) => 1.9 * Math.sin(Math.PI * Math.min(1, t * 0.84 + 0.12)), (t, q) => (q < 0.3 ? C.thornHi : C.thorn), { flat: 1 });
  }
  f.lathe(57, 73, prof([57, 1.2], [61, 3.7], [66, 3.2], [73, 0.4]), (z, a) => { const v = wrapT(a * 0.4775 + z * 0.1, 1); return z < 61 && wrapT(a * 0.955, 1) < 0.5 ? C.thorn : v < 0.1 ? C.roseHi : v < 0.24 ? C.roseLo : C.rose; });
  const g = new THREE.Group();
  g.add(meshGear(f.done(), STUFF));
  return g;
}

/** The same, open, on the ground and as wide as a table. */
function opened() {
  const f = piece(1, 26, 26, [-3, 16]);
  bloom(f, 0, 0, 3, 15, { to: [0, 0, 1], leaves: 5, glow: true });
  return grown(f);
}

/** Canes of briar that have come up out of the ground together and leaned over. */
const thicket = (canes, roses, seed) => () => {
  const f = piece(0.8, [-38, 38], [-38, 26], [-6, 84]);
  f.orb(0, 0, -1, 13, 11, 5, (dx, dy, dz, x, y, z) => [0x3a281c, 0x4e3828, 0x2c1e16][Math.floor(noise(x, y, z, 2.6, seed) * 3)]);
  canes.forEach((pts, i) => vine(f, pts, (t) => lerp(2.7, 1, t), { ...CANE, every: 9, thorn: 7, seed: seed + i * 2 }));
  for (const [x, y, z, r, to] of roses) bloom(f, x, y, z, r, { to, leaves: 3 });
  return grown(f);
};
const CLUMPS = [
  thicket([[[2, 5, -4], [-7, 2, 20], [-5, -9, 46], [9, -20, 60], [17, -25, 50]], [[5, 3, -4], [12, 0, 18], [7, -9, 36], [-10, -17, 45], [-20, -20, 34]], [[-5, 0, -4], [-14, -4, 14], [-22, -5, 30], [-23, -3, 46]]], [[-5, -13, 49, 7, [0, -0.8, 0.6]], [-20, -21, 33, 5, [-0.7, -0.7, 0]], [-23, -3, 48, 4, [0, 0, 1]]], 3),
  thicket([[[-3, 4, -4], [6, 1, 22], [5, -6, 50], [-6, -14, 68], [-17, -22, 62]], [[-5, 2, -4], [-14, -2, 16], [-8, -10, 34], [10, -18, 42], [22, -20, 32]], [[6, 0, -4], [16, -2, 12], [24, -2, 28], [23, 2, 42]]], [[4, -11, 53, 7, [0, -0.8, 0.6]], [22, -21, 31, 5, [0.7, -0.7, 0]], [-17, -23, 61, 4.4, [-0.6, -0.8, 0]]], 8),
];

/** A length of the hedge that shuts round her: canes grown over and through one another from end to end of it. */
const hedge = (canes, roses, seed) => () => {
  const f = piece(0.62, [-66, 66], [-26, 26], [-6, 90]);
  canes.forEach(([r, ...pts], i) => vine(f, pts, (t) => r * lerp(1, 0.62, t), { ...CANE, every: 12, thorn: 7, seed: seed + i * 2 }));
  for (const [x, y, z, r, to] of roses) bloom(f, x, y, z, r, { to, leaves: 3 });
  return grown(f);
};
const HEDGES = [
  hedge([
    [3.4, [-54, 0, -4], [-40, -5, 34], [-10, 3, 62], [22, 6, 58], [46, -2, 28], [54, 0, -4]],
    [2.8, [-56, 4, 34], [-34, 8, 16], [-8, -8, 24], [16, -9, 46], [36, 6, 70], [52, 8, 64]],
    [2.5, [-22, 2, -4], [-28, -9, 26], [-14, -10, 50], [-24, -8, 72], [-38, -4, 66]],
    [2.6, [18, -2, -4], [30, -9, 16], [54, -6, 26]],
  ], [[-13, -12, 50, 7.6, [0, -0.9, 0.44]], [26, -5, 58, 6, [0.2, -0.9, 0.4]], [-39, -5, 64, 5, [-0.6, -0.6, 0.5]], [31, -12, 16, 5, [0, -1, 0]]], 21),
  hedge([
    [3.2, [-54, 0, -4], [-46, 6, 26], [-22, 6, 56], [6, -6, 70], [30, -8, 52], [24, -6, 34]],
    [3, [54, 0, -4], [44, -4, 30], [18, 4, 40], [-12, 8, 30], [-34, -6, 40], [-52, -6, 58]],
    [2.4, [-6, 0, -4], [-14, -10, 16], [-40, -6, 14], [-58, 0, 30]],
    [2.5, [30, 2, -4], [40, 8, 28], [36, 4, 58], [50, -4, 74]],
  ], [[8, -9, 69, 7, [0, -0.8, 0.6]], [-35, -10, 41, 6.4, [-0.2, -1, 0.1]], [50, -6, 74, 5, [0.4, -0.5, 0.76]], [-15, -13, 16, 5, [0, -1, 0]]], 34),
];

/** One of the pack: a lean thing of briar with a light in its ribs and roses for a mane. Its legs are its children 1 to 4. */
function hound() {
  const root = new THREE.Group();
  const bark = (k = 1) => (t, q, x, y, z, side) => shade(side > 0 ? CANE.hi : CANE.mid, k * (wrapT(t * 9, 1) < 0.22 ? 0.72 : 1));
  const f = piece(0.95, [-13, 13], [-50, 48], [24, 74]);
  f.tube([[0, 18, 39], [0, 5, 41], [0, -8, 39.4], [0, -16, 42]], prof([0, 5.6], [0.34, 4.4], [0.74, 8.4], [1, 6]), (t, q, x, y, z) => (t > 0.42 && t < 0.92 && z < 44 && z > 33 && wrapT(t * 13, 1) < 0.46 ? lit(0xb8101e) : bark()(t, q, x, y, z, x)));
  f.tube([[0, -13, 43], [0, -20, 51], [0, -26, 57]], [6, 4], bark(1.05));
  f.orb(0, -29.4, 58.6, 4.6, 6.4, 4.4, (dx, dy, dz) => (dz > 0.4 ? CANE.hi : CANE.mid));
  f.tube([[0, -32, 58], [0, -44, 54.4]], [3.3, 1.8], bark(1.1), { curve: false });
  f.tube([[0, -29, 54.6], [0, -40.4, 47]], [2.2, 1.1], bark(0.9), { curve: false });
  for (const k of [-1, 1]) {
    f.orb(k * 3, -33.4, 60.4, 1.5, 1.7, 1.4, lit(0xff3040));
    f.tube([[k * 3, -26, 61], [k * 5.6, -20, 67], [k * 5, -13, 66.4]], [2, 0.4], bark());
    for (const [y, z] of [[-41.6, 53.4], [-37.4, 54.4]]) f.tube([[k * 1.5, y, z], [k * 1.7, y - 0.4, z - 4]], [0.9, 0.3], C.boneHi, { curve: false });
    f.tube([[k * 1, -39.4, 48], [k * 1.4, -40, 51.4]], [0.8, 0.3], C.boneHi, { curve: false });
  }
  for (const [y, z, r] of [[-20, 55, 5.2], [-12, 50, 4.6], [-3, 47.6, 3.6]]) bloom(f, 0, y, z, r, { to: [0, 0.35, 0.94] });
  vine(f, [[0, 18, 41], [0, 27, 44], [0, 36, 53], [0, 41, 65]], (t) => lerp(2, 0.7, t), { ...CANE, every: 6, thorn: 4 });
  root.add(grown(f));
  const leg = (pts, r) => { const q = piece(0.95, 6, [-9, 13], [-42, 6]); q.tube(pts, r, bark()); q.tube([pts.at(-1), [0, pts.at(-1)[1] - 4.6, pts.at(-1)[2] - 0.6]], [2.2, 0.8], CANE.hi, { curve: false }); return grown(q); };
  const fore = [[[0, 0, 3], [0, 3.4, -11], [0, -0.6, -23], [0, 0, -36]], prof([0, 4], [0.4, 2.7], [1, 1.5])];
  const hind = [[[0, 0, 4], [0, -5.4, -10], [0, 6.4, -21], [0, 2, -36]], prof([0, 5.2], [0.36, 3.4], [1, 1.5])];
  for (const [x, y, [pts, r]] of [[-5.4, -11, fore], [5.4, -11, fore], [-4.6, 14, hind], [4.6, 14, hind]]) {
    const q = leg(pts, r);
    q.position.set(x * 0.015, 38 * 0.015, -y * 0.015);
    root.add(q);
  }
  return root;
}

/** Half of what grows out of her back: canes, spread like a hand behind her shoulder. */
function bower() {
  const f = piece(1.2, [-5, 52], [-5, 24], [-23, 62]);
  const cane = (pts, r, seed) => vine(f, pts, (t) => lerp(r, 0.9, t), { ...CANE, every: 5.8, thorn: 4.6, seed });
  cane([[0, 0, -20], [2, 4, -6], [5, 8, 10], [14, 11, 26], [21, 9, 41], [18, 5, 55]], 2.7, 1);
  cane([[0, 0, -12], [6, 5, 0], [19, 11, 10], [32, 11, 21], [38, 6, 34]], 2.4, 4);
  cane([[0, 0, -18], [9, 6, -14], [24, 12, -11], [38, 11, -4], [46, 5, 7]], 2.2, 7);
  // One that has come forward over her shoulder.
  cane([[3, 6, 2], [10, 11, 16], [12, 8, 27], [11, 0, 33]], 1.6, 11);
  bloom(f, 18, 3.4, 56.6, 5.4, { to: [0, -0.9, 0.44], leaves: 4 });
  bloom(f, 38.8, 4, 35.4, 4.6, { to: [0.4, -0.86, 0.3], leaves: 3 });
  bloom(f, 46.4, 3.4, 8.4, 3.8, { to: [0.5, -0.86, 0], leaves: 3 });
  bloom(f, 13.6, 8, 25.4, 3.6, { to: [0, -1, 0] });
  for (const [x, y, z, dx, dz] of [[21, 9, 38, 6, 3], [27, 10.6, 17, 1, 7], [32, 11, -8, 2, -7], [9, 9.6, 17, -6, 4]]) f.tube([[x, y, z], [x + dx * 0.6, y - 1.4, z + dz * 0.6], [x + dx * 1.2, y - 1, z + dz * 1.2]], (t) => 2.3 * Math.sin(Math.PI * Math.min(1, t * 0.84 + 0.12)), (t, q) => (q < 0.3 ? C.thornHi : C.thorn), { flat: 0.8 });
  return grown(f);
}

/** Her hair, white, in two plaits out of the hood and down over the coat; red has started to come up it from the ends. */
function plait() {
  const f = piece(1.4, [-4, 18], [-27, -8], [3, 44]);
  const way = smooth([[7.4, -11.6, 41], [9.4, -17.4, 35], [9.4, -20.6, 27], [8.6, -20.2, 17], [8.6, -18, 9]], 9), n = way.length - 1;
  f.tube(way, (t) => lerp(3.3, 2.3, t) + (wrapT(t * 8, 1) < 0.2 ? -0.35 : 0), (t, q, x, y, z) => {
    // One strand over the next, left and right in turn.
    const u = x - way[Math.min(n, Math.round(t * n))][0], v = wrapT(t * 8 + Math.abs(u) * 0.24 + (u > 0 ? 0.5 : 0), 1);
    const red = clamp01((t - 0.42 + (noise(x, y, z, 2, 9) - 0.5) * 0.24) * 1.9);
    return (red > 0.72 ? [C.roseLo, C.rose, C.roseHi] : red > 0.3 ? [0x6a2a34, 0xa85c66, 0xd08a90] : [0x6e626c, 0xb8acb2, 0xe8e0e0])[v < 0.2 ? 0 : v < 0.56 ? 2 : 1];
  }, { curve: false, flat: 0.72 });
  f.lathe(5.4, 8, 2.7, C.clothLo, { cx: 8.6, cy: -17.8 });
  bloom(f, 8.6, -18.4, 4.6, 3, { to: [0, -0.6, -0.8] });
  return grown(f);
}

/* ------------------------------ how she hunts ------------------------------ */

/** Easy, weight on one hip, the bow held out and down at her side; two fingers of the other hand near the string. */
const STAND = P({ lean: 0.02, twist: 0.3, roll: -0.03, rx: -0.55, rz: 0.5, re: -0.5, rb: 0.16, rr: 0.42, aim: 0.9, ay: 0.55, lx: -0.1, lz: 0.42, le: -1.15, ll: -0.2, lr: 0.16, kl: 0.22, kr: 0.06, crouch: 0.02, hy: -0.2 });
const AIM = { twist: -1.1, rx: -1.5, rz: 0.56, re: -0.06, aim: 1, lx: -1.2, lz: 0.5, le: -2, ll: 0.44, lr: -0.42, kl: 0.24, kr: 0.3, crouch: 0.12, hy: 0.8 };
const LOOSED = { draw: 0, lx: -0.5, lz: 1.3, le: -0.5 };

/** Where a blow of hers is laid out from: where she stood and faced as it was marked. */
const from = (m) => m.windAt || m;
const out = (o, yaw, d) => [o.x + Math.sin(yaw) * d, o.z + Math.cos(yaw) * d];
/** Up out of the ground at `a`, down again by `b`: how much of a thing that grows there stands at `s`. */
const up = (s, a, b, grow = 0.14, wither = 0.34) => (s < a ? 0 : go(a, a + grow, s) * (1 + 0.12 * Math.sin(clamp01((s - a) / (grow * 1.6)) * Math.PI)) * (1 - go(b - wither, b, s)));

const moves = {
  // Five at once, side on, the string at her cheek; each goes down a path of its own and opens at the end of it.
  bouquet: {
    rows: [
      [-0.9, null],
      // She takes them from over her shoulder, where they grow.
      [-0.6, P({ lean: -0.05, twist: -0.4, rx: -1.0, rz: 0.5, re: -0.3, rb: 0.1, rr: 0.2, aim: 1, lx: -2.75, lz: 0.42, le: -1.9, ll: 0.26, lr: -0.3, kl: 0.2, kr: 0.2, crouch: 0.05, hy: 0.35 })],
      [-0.32, P({ ...AIM, lean: 0.03, rb: 0.02, rr: 0.2, draw: 0.35 })],
      [-0.05, P({ ...AIM, lean: -0.08, twist: -1.2, rb: -0.02, rr: 0.16, draw: 0.86 })],
      [0, P({ ...AIM, ...LOOSED, lean: 0.06, twist: -0.9, rb: 0.03, rr: 0.16, lx: -1.0, lz: 1.0, le: -1.1 }), 'in'],
      [0.13, P({ ...AIM, ...LOOSED, lean: 0.12, twist: -0.78, rb: 0.3, rr: 0.5, lz: 1.45, le: -0.25 }), 'out'],
      [0.42, P({ ...AIM, ...LOOSED, lean: 0.08, twist: -0.72, rb: 0.26, rr: 0.44, lz: 1.35, le: -0.3 })],
      [0.9, null],
    ],
    stage(put, s, { m }) {
      if (s < 0) return;
      const o = from(m);
      KIT.lines('bouquet', o.yaw).forEach((a, i) => {
        const d = lerp(1.6, 16.2, clamp01(s / 0.2));
        const [x, z] = out(o, a, d);
        if (s < 0.22) put(`shot${i}`, stem, x, m.y + lerp(2.35, 0.3, clamp01(s / 0.2) ** 1.6), z, { ry: a, rx: 0.06 + 0.2 * clamp01(s / 0.2), s: SIZE });
        // They open where they come down, and a smaller one half way, where they shook a petal loose.
        for (const [k, at, r] of [[0, 15.6, 3.2], [1, 8.2 + (i & 1) * 2.6, 2]]) {
          const [px, pz] = out(o, a, at);
          put(`rose${i}${k}`, opened, px, m.y + 0.02, pz, { ry: a + i, s: r * up(s, at * 0.0128, 1.2) });
        }
      });
    },
    strike(m, { g, s, x, y, z, lines, point, sfx, shake }) {
      const at = point(0.6, 1.3);
      scatter(g, at.x, at.y, at.z, [L.hi, L.hue], 14, 5, 0.1, 0.6, 3, 2);
      for (const a of lines) {
        lane(g, L, x, y, z, a, 1.8, s.l, s.w, { secs: 0.22, step: 4.6, k: 0.3, tear: false });
        later(g, 0.2, () => boom(g, L, x + Math.sin(a) * 15.9, y, z + Math.cos(a) * 15.9, 1.9, { k: 0.4, light: 0 }));
      }
      sfx(520, 0.16, 'triangle', 0.18, -380);
      sfx(1300, 0.1, 'sawtooth', 0.05, -900);
      later(g, 0.2, () => thud(g, 84, 260, 0.14));
      shake(0.26);
    },
  },
  // On one knee, the bow laid nearly flat: it goes in at her feet and comes up all the way to the wall.
  briarshot: {
    rows: [
      [-1.05, null],
      [-0.62, P({ lean: 0.12, twist: -0.95, rx: -1.15, rz: 0.5, re: -0.2, rb: 0.2, rr: 1.2, aim: 1, draw: 0.25, lx: -1.2, lz: 0.5, le: -2, ll: 0.3, lr: -1.32, kl: 1.52, kr: 1.4, hx: 0.12, hy: 0.72 })],
      [-0.06, P({ lean: 0.2, twist: -1.1, rx: -1.12, rz: 0.56, re: -0.08, rb: 0.26, rr: 1.25, aim: 1, draw: 0.88, lx: -1.2, lz: 0.5, le: -2, ll: 0.32, lr: -1.36, kl: 1.6, kr: 1.45, hx: 0.16, hy: 0.86 })],
      [0, P({ lean: 0.3, twist: -0.7, rx: -1.0, rz: 0.8, re: -0.1, rb: 0.42, rr: 1.3, aim: 1, lx: -0.9, lz: 0.9, le: -0.9, ll: 0.32, lr: -1.36, kl: 1.6, kr: 1.45, hx: 0.05, hy: 0.6 }), 'in'],
      // Her open hand goes to the ground after it, and lifts: that is what brings the rest of it up.
      [0.2, P({ lean: 0.5, twist: 0.3, rx: -0.5, rz: 0.6, re: -0.4, rb: 0.5, rr: 1.2, aim: 1, ay: 0.4, lx: -1.0, lz: 0.16, le: -0.1, ll: 0.34, lr: -1.4, kl: 1.64, kr: 1.5, hx: -0.3, hy: -0.1 }), 'out'],
      [0.52, P({ lean: 0.16, twist: 0.5, rx: -0.4, rz: 0.7, re: -0.5, rb: 0.5, rr: 1.1, aim: 1, ay: 0.5, lx: -2.1, lz: 0.2, le: -0.3, ll: 0.32, lr: -1.36, kl: 1.6, kr: 1.45, hx: -0.3, hy: -0.3 })],
      [1.05, null],
    ],
    stage(put, s, { m }) {
      if (s < 0) return;
      const o = from(m);
      for (let i = 0; i < 11; i++) {
        const d = 2.2 + i * 1.85, t = i * 0.024;
        const [x, z] = out(o, o.yaw, d), side = i & 1 ? 1 : -1;
        put(`cane${i}`, CLUMPS[i & 1], x + Math.cos(o.yaw) * side * 0.34, m.y, z - Math.sin(o.yaw) * side * 0.34, { ry: o.yaw + side * (0.5 + (i % 3) * 0.2), s: (1.5 + (i % 3) * 0.16) * up(s, t, 1.24 + t * 0.4) });
      }
    },
    strike(m, { g, s, x, y, z, yaw, point, sfx, shake }) {
      const at = point(0.8, 0.4);
      scatter(g, at.x, at.y, at.z, [L.hi, L.hue, C.thornHi], 12, 5, 0.1, 0.5, 5, 2);
      lane(g, L, x, y, z, yaw, 1, s.l, s.w, { secs: 0.27, k: 0.42 });
      thud(g, 62, 340, 0.2);
      for (let k = 0; k < 6; k++) later(g, 0.03 + k * 0.045, () => sfx(170 + k * 46, 0.09, 'sawtooth', 0.08, -90));
      shake(0.42);
    },
  },
  // Straight up, and she does not watch them down: by the time they land she is at the bottom of a curtsey.
  roserain: {
    rows: [
      [-1.25, null],
      [-0.86, P({ lean: -0.16, twist: -0.6, rx: -2.2, rz: 0.4, re: -0.1, rb: -1.1, rr: 0.1, aim: 1, draw: 0.3, lx: -2, lz: 0.4, le: -1.9, ll: 0.36, lr: -0.36, kl: 0.2, kr: 0.24, hx: -0.55, hy: 0.4 })],
      [-0.52, P({ lean: -0.36, twist: -0.7, rx: -2.62, rz: 0.3, re: -0.04, rb: -1.5, rr: 0.05, aim: 1, draw: 1, lx: -2.1, lz: 0.4, le: -1.9, ll: 0.5, lr: -0.46, kl: 0.34, kr: 0.34, crouch: 0.1, hx: -0.72, hy: 0.4 })],
      [-0.45, P({ lean: -0.3, twist: -0.6, rx: -2.62, rz: 0.3, re: -0.04, rb: -1.5, rr: 0.05, aim: 1, lx: -1.5, lz: 1.2, le: -0.6, ll: 0.46, lr: -0.42, kl: 0.3, kr: 0.3, crouch: 0.06, hx: -0.72, hy: 0.4 }), 'in'],
      [-0.2, P({ lean: -0.12, twist: 0.3, rx: -2.0, rz: 0.7, re: -0.2, rb: -0.9, rr: 0.2, aim: 0.8, ay: 0.4, lx: -1.0, lz: 1.35, le: -0.3, ll: -0.2, lr: 0.3, kl: 0.1, kr: 0.2, hx: -0.4 })],
      [0, P({ lean: 0.36, twist: 0.1, rx: -0.5, rz: 1.12, re: -0.2, rb: 0.1, rr: 0.9, aim: 0.8, ay: 1.2, lx: -0.5, lz: 1.12, le: -0.2, ll: -0.62, lr: 0.62, kl: 0.95, kr: 1.42, crouch: 0.3, hx: 0.42 }), 'in'],
      [0.44, P({ lean: 0.42, twist: 0.1, rx: -0.42, rz: 1.18, re: -0.24, rb: 0.1, rr: 0.9, aim: 0.8, ay: 1.2, lx: -0.42, lz: 1.18, le: -0.24, ll: -0.66, lr: 0.62, kl: 1.02, kr: 1.5, crouch: 0.32, hx: 0.52 })],
      [1.05, null],
    ],
    stage(put, s, { m, p }) {
      const o = from(m);
      if (s > -0.47 && s < -0.2) {
        // Off the string, and out of sight.
        p.suit.heldSlot.getWorldPosition(AT);
        for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU, d = i ? 0.16 + (s + 0.47) * 2.4 : 0; put(`up${i}`, stem, AT.x + Math.cos(a) * d, AT.y + 0.4 + (s + 0.47) * 52, AT.z + Math.sin(a) * d, { rx: -Math.PI / 2, s: SIZE }); }
      }
      KIT.spots('roserain', o.x, o.z, o.yaw).forEach((q, i) => {
        const t0 = -0.3 + (i % 4) * 0.03;
        if (s > t0 && s < 0.04) put(`fall${i}`, stem, q.x, m.y + 0.9 + Math.max(0, -s) * 40, q.z, { rx: Math.PI / 2 - 0.12, ry: i * 1.7, s: SIZE * 1.15 });
        if (s >= 0) put(`rose${i}`, opened, q.x, m.y + 0.02, q.z, { ry: i * 1.1, s: 4 * up(s, i * 0.012, 1.3) });
      });
    },
    strike(m, { g, marks, sfx, shake }) {
      marks.forEach((q, i) => later(g, i * 0.022, () => boom(g, L, q.x, q.y, q.z, q.r, { k: 0.62, light: i ? 0 : 4 })));
      thud(g, 58, 210, 0.18);
      for (let k = 0; k < 4; k++) later(g, k * 0.05, () => sfx(620 - k * 90, 0.14, 'triangle', 0.08, -240));
      shake(0.46);
    },
  },
  // Arms crossed, head down, everything drawn in; then all of it opens, she and the garden together.
  thicket: {
    rows: [
      [-1.1, null],
      [-0.62, P({ lean: 0.34, twist: -0.1, rx: -1.05, rz: -0.42, re: -2.0, rb: -0.7, rr: 0.8, aim: 0.7, ay: 0.4, lx: -1.15, lz: -0.42, le: -2.05, ll: -0.62, lr: 0.4, kl: 1.05, kr: 1.1, crouch: 0.28, hx: 0.5, open: -0.8 })],
      [-0.1, P({ lean: 0.5, twist: -0.24, rx: -1.0, rz: -0.5, re: -2.2, rb: -0.8, rr: 0.9, aim: 0.7, ay: 0.4, lx: -1.1, lz: -0.5, le: -2.25, ll: -0.74, lr: 0.5, kl: 1.35, kr: 1.5, crouch: 0.4, hx: 0.68, open: -1 })],
      [0, P({ lean: -0.2, twist: 0.05, rx: -2.45, rz: 0.72, re: -0.1, rb: -1.1, rr: 0.3, aim: 0.5, ay: 0.6, lx: -2.45, lz: 0.72, le: -0.1, ll: -0.14, lr: 0.16, kl: 0.05, kr: 0.05, hx: -0.5, open: 1 }), 'in'],
      [0.14, P({ lean: -0.28, rx: -2.3, rz: 1.0, re: -0.12, rb: -0.9, rr: 0.4, aim: 0.5, ay: 0.9, lx: -2.3, lz: 1.0, le: -0.12, ll: -0.16, lr: 0.18, kl: 0.06, kr: 0.06, hx: -0.6, open: 1.25 }), 'out'],
      [0.5, P({ lean: -0.24, rx: -2.2, rz: 1.02, re: -0.16, rb: -0.8, rr: 0.4, aim: 0.5, ay: 0.9, lx: -2.2, lz: 1.02, le: -0.16, ll: -0.16, lr: 0.18, kl: 0.06, kr: 0.06, hx: -0.5, open: 1.1 })],
      [1.08, null],
    ],
    live(m, i) {
      if (i.at < -0.08) gather(m, L, i.point(0.1, 0.9), { rate: 26, r: 3.4, size: 0.12 });
    },
    stage(put, s, { m, t }) {
      const o = from(m);
      if (s < -0.5) return;
      // The first of it is through the ground before she opens: that ring is where not to stand.
      const show = s < 0.2 ? 0.2 * go(-0.5, -0.2, s) * (1 + 0.14 * Math.sin(t * 38)) : 0;
      for (let i = 0; i < 22; i++) {
        const far = i >= 9, n = far ? 13 : 9, k = far ? i - 9 : i;
        const a = o.yaw + ((k + (far ? 0.5 : 0)) / n) * TAU;
        const [x, z] = out(o, a, far ? 8.3 : 4.6);
        const h = Math.max(show, up(s, (far ? 0.05 : 0) + (k % 3) * 0.012, 1.26, 0.12)), size = far ? 2.6 : 2.1;
        put(`hedge${i}`, HEDGES[k & 1], x, m.y, z, { ry: a, sx: size * (0.8 + 0.2 * Math.min(1, h)), sy: size * h, sz: size });
      }
    },
    strike(m, { g, s, x, y, z, point, sfx, shake }) {
      const at = point(0, 1.5);
      scatter(g, at.x, at.y, at.z, L.chips, 26, 6, 0.13, 1.2, 3, 3);
      hoop(g, L, x, y, z, s.r0, s.r, { secs: 0.13, n: 12, k: 0.4 });
      thud(g, 48, 300, 0.22);
      for (let k = 0; k < 5; k++) later(g, k * 0.03, () => sfx(130 + k * 60, 0.12, 'sawtooth', 0.08, -60));
      shake(0.55);
    },
  },
  // Two fingers to her lips, head back; then the arm goes out, and so does everything that was waiting in the hedge.
  callthepack: {
    rows: [
      [-1.15, null],
      [-0.72, P({ lean: 0.04, twist: -0.12, rx: 0.36, rz: 0.52, re: -0.7, rb: 0.6, rr: 0.5, aim: 0.8, ay: 0.7, lx: -1.9, lz: -0.34, le: -2.12, ll: -0.1, lr: 0.14, kl: 0.05, kr: 0.05, hx: 0.05 })],
      [-0.2, P({ lean: -0.24, twist: -0.3, rx: 0.5, rz: 0.6, re: -0.8, rb: 0.7, rr: 0.5, aim: 0.8, ay: 0.7, lx: -2.05, lz: -0.3, le: -2.15, ll: -0.16, lr: 0.3, kl: 0.1, kr: 0.36, hx: -0.42 })],
      [0, P({ lean: 0.3, twist: 0.72, roll: -0.05, rx: 0.62, rz: 0.72, re: -0.2, rb: 0.5, rr: 0.4, aim: 0.8, ay: 0.9, lx: -1.55, lz: 0.02, le: -0.04, ll: -0.86, lr: 0.62, kl: 0.72, kr: 0.2, crouch: 0.16, fwd: 0.16, hy: -0.6 }), 'in'],
      [0.4, P({ lean: 0.34, twist: 0.78, roll: -0.05, rx: 0.66, rz: 0.76, re: -0.2, rb: 0.5, rr: 0.4, aim: 0.8, ay: 0.9, lx: -1.5, lz: 0.02, le: -0.06, ll: -0.9, lr: 0.64, kl: 0.78, kr: 0.2, crouch: 0.18, fwd: 0.18, hy: -0.66 })],
      [1.0, null],
    ],
    stage(put, s, { m }) {
      const o = from(m);
      if (s < -0.62) return;
      KIT.lines('callthepack', o.yaw).forEach((a, i) => {
        const wait = go(-0.62, -0.3, s), run = clamp01(s / 0.44);
        const gone = go(0.5, 0.78, s), d = 2.1 + 11.6 * run + gone * 1.4;
        const [x, z] = out(o, a, d);
        const step = (s > 0 ? d * 1.5 : 0) + i * 0.9;
        const leap = s > 0 ? Math.abs(Math.sin(step)) * 0.42 : -0.34 * go(-0.3, -0.06, s);
        const q = put(`hound${i}`, hound, x, m.y + leap, z, { ry: a, rx: s > 0 ? Math.cos(step) * 0.16 : 0.1 * go(-0.3, -0.06, s), s: 1.95 * wait * (1 - gone) });
        if (!q) return;
        const [fl, fr, hl, hr] = [1, 2, 3, 4].map((k) => q.children[k]);
        // Gathered on their haunches until she lets them go; then stretched and gathered, stretched and gathered.
        const g = s > 0 ? Math.sin(step) : 0;
        const sit = s > 0 ? 0 : go(-0.3, -0.06, s);
        fl.rotation.x = -g * 1.05 - sit * 0.5;
        fr.rotation.x = -Math.sin(step - 0.5) * 1.05 * (s > 0 ? 1 : 0) - sit * 0.4;
        hl.rotation.x = g * 1.1 - sit * 0.6;
        hr.rotation.x = Math.sin(step - 0.4) * 1.1 * (s > 0 ? 1 : 0) - sit * 0.5;
      });
    },
    strike(m, { g, s, x, y, z, lines, sfx, shake }) {
      for (const a of lines) lane(g, L, x, y, z, a, 1.4, s.l, s.w, { secs: 0.42, step: 3.4, k: 0.34, streak: false });
      lines.forEach((a, i) => later(g, 0.02 + i * 0.05, () => { sfx(170 - i * 12, 0.3, 'sawtooth', 0.11, -70); sfx(340 - i * 20, 0.16, 'square', 0.05, -160); }));
      thud(g, 54, 150, 0.2);
      shake(0.48);
    },
    live(m, i) {
      // The whistle, twice.
      if (i.at > -0.5 && i.at < -0.1) { const h = i.point(0.26, 1.62); rise(m, LOOKS.silver, h, { rate: 18, r: 0.12, up: 0.9, size: 0.05, life: 0.4, key: 'whistle' }); }
    },
  },
};
const AT = new THREE.Vector3();

export default makeGrand('redhuntress', {
  look: L,
  height: 2.45,
  rageText: 'THEY WERE WHITE WHEN SHE PLANTED THEM',
  build: () => buildSuited({
    armor: { helm: 'thorneset', chest: 'thorneset', arms: 'thorneset', legs: 'thorneset', boots: 'thorneset' },
    look: { skin: 0xe2c4bc, hairStyle: 'bald', eye: 0xd8203c, tunic: 0x511319, sleeve: 0x2a2430, pants: 0x2a2430, boots: 0x511319 },
    // Long in the leg and narrow: she has to go down paths nobody else fits.
    form: { shoulders: 0.93, hips: 0.92, head: [0.9, 0.92, 0.9], chest: [0.92, 1.04, 0.94], arm: [0.86, 1.08, 0.86], fore: [0.88, 1.08, 0.88], hand: [0.84, 0.84, 0.84], thigh: [0.9, 1.3, 0.9], shin: [0.9, 1.26, 0.9], foot: [0.9, 1, 0.92] },
    right: { kind: 'thornebow', s: 1.14 },
    arrow() {
      const g = new THREE.Group();
      const one = stem();
      const more = new THREE.Group();
      for (const i of [-2, -1, 1, 2]) { const q = one.clone(); q.rotation.y = i * 0.085; q.rotation.x = Math.abs(i) * 0.03; more.add(q); }
      g.add(one, more);
      return g;
    },
    extras(parts, H) {
      // The shield nobody gave her.
      H.shieldG.clear();
      // Her string is a tendril, and still green.
      parts.suit.string.traverse((q) => { if (q.isMesh) q.material = new THREE.MeshBasicMaterial({ color: 0x7a9a58 }); });
      parts.bower = [1, -1].map((k) => {
        const g = new THREE.Group(), q = bower();
        g.scale.x = k;
        g.add(q);
        const pivot = new THREE.Group();
        pivot.position.set(k * 0.04, 25 * 0.015, -15.4 * 0.015);
        pivot.add(g);
        H.upper.add(pivot);
        return pivot;
      });
      for (const k of [-1, 1]) {
        const q = plait();
        q.scale.set(k, 1.04, 0.96);
        H.upper.add(q);
      }
    },
  }),
  man: {
    stand: STAND,
    // She goes on the balls of her feet and does not hurry.
    walk: { stride: 0.52, knee: 0.8, arm: 0.2, twist: 0.16, roll: 0.06, lean: 0.08, bob: 0.02 },
    moves,
    idle(T, t) {
      // She listens, first one way and then the other; and now and then sees to a petal.
      const ear = Math.sin(t * 0.5) * Math.max(0, Math.sin(t * 0.23)) * 0.5;
      T.hy += ear;
      T.hx += Math.max(0, Math.sin(t * 0.23)) * -0.05;
      const tend = go(0.72, 0.95, Math.sin(t * 0.31 + 2));
      T.lx += (-1.15 - T.lx) * tend;
      T.lz += (-0.12 - T.lz) * tend;
      T.le += (-1.7 - T.le) * tend;
      T.hx += 0.34 * tend;
      T.roll += Math.sin(t * 0.8) * 0.015;
    },
    extra(p, { T, t, atk, dead, u, gait = 0, c = 0 }, m) {
      const open = dead ? -0.9 * clamp01(u / 0.8) : (T.open || 0) + (m.enraged ? 0.3 : 0);
      p.bower.forEach((g, i) => {
        const k = i ? -1 : 1;
        // Shut like a hand, or thrown wide; and always growing a little.
        g.rotation.set(0.08 - open * 0.12 + Math.sin(t * 1.1 + i) * 0.02, k * (0.12 + open * 0.3), -k * (open * 0.42 + Math.sin(t * 0.9 + i * 2) * 0.02) + Math.sin(c) * 0.03 * gait);
      });
      const a = p.suit.arrow;
      if (a) a.children[1].visible = atk === 'bouquet' || atk === 'roserain';
    },
  },
  tones: { bouquet: [300, 0.5, 'triangle'], briarshot: [120, 0.6, 'sawtooth'], roserain: [420, 0.7, 'triangle'], thicket: [90, 0.8, 'sawtooth'], callthepack: [1760, 0.34, 'sine'] },
  strikes: Object.fromEntries(Object.entries(moves).map(([k, v]) => [k, v.strike])),
  live(m, i) {
    // Something is always coming off her, and turning as it falls.
    rise(m, L, i.point(0, 1.75), { rate: i.enraged ? 9 : 4, r: 0.7, up: 0.3, size: 0.1, life: 1.5, g: 1.5, key: 'petals' });
    moves[i.wind || i.hit]?.live?.(m, i);
  },
});
