import * as THREE from 'three';
import { makeGrand } from '../brain.js';
import { buildSuited } from '../suitRig.js';
import { LOOKS, boom, chime, gather, hoop, lane, later, rise, scatter, thud } from '../looks.js';
import { P, along } from '../track.js';
import { GRAND_KITS } from '../../../data/grandBosses.js';
import { meshGear } from '../../humanoid.js';
import { gearMaterial } from '../../gearMesh.js';
import { forge, met, tone } from '../../forgeKit.js';
import { O, cog, coil, dial, noise, rivet, starlight, step, sunlight, wrapT } from '../orreryKit.js';
import { GOLD, RED, STEEL, hoop as band, leather, world } from '../wear/starwright.js';
import { monsterEvents } from '../../monsterDice.js';
import { clamp } from '../../../engine/voxel.js';

/**
 * Orsolen, the Mad Starwright, Keeper of the ninth hall of the Starfall Orrery (src/data/grandBosses.js): a very old elf
 * who built the place and has not stopped. He has the Armillary in one hand and the Master Spanner in the other, a beard
 * to his apron, and whatever he was in the middle of going round him on nothing at all. He fights with his work: he sends
 * the small wheels round the room, he knocks a great one off its arbor and it rolls, he pulls on the wrong chain and a
 * sphere comes down with only half its plates on, he puts the spanner across the terminals, and he drops everything.
 */
const B = LOOKS.brass, STAR = LOOKS.star, BOLT = LOOKS.bolt, SUN = LOOKS.sun;
const KIT = GRAND_KITS.starwright.kit, SK = KIT.skills;
const TAU = Math.PI * 2, U = 0.015;
/** Where the attack is struck from: it follows him for the first of the windup and is then where it was. */
const from = (m) => { const at = m.windAt || m; return [at.x, at.z, at.yaw]; };
/** A place `ahead` of (x, z) and `out` to his weapon side. */
const beside = (x, z, yaw, ahead, out) => ({ x: x + Math.sin(yaw) * ahead + Math.cos(yaw) * out, z: z + Math.cos(yaw) * ahead - Math.sin(yaw) * out });
/** A sculpt stood up: its z is the way up, its -y the way it looks. */
const upright = (f, o) => { const g = new THREE.Group(), m = meshGear(f.done(o), gearMaterial()); m.rotation.x = -Math.PI / 2; g.add(m); return g; };

/* ------------------------------ what he is working on ------------------------------ */

/** A wheel off its arbor, on edge about its own middle: rim, spokes, and a hub on both sides. */
const wheel = (col, teeth, spokes) => () => {
  const f = forge({ K: 1.1, x: 44, y: 9, z: [-44, 44] });
  cog(f, 0, 0, 0, 40, { thick: 4.6, teeth, spokes, col, hub: 0.2 });
  for (const k of [-1, 1]) {
    cog(f, 0, k * 5, 0, 13, { thick: 2, teeth: 11, spokes: 0, col: col === RED ? GOLD : RED });
    f.orb(0, k * 7, 0, 4.6, 2, 4.6, (x, y, z) => met(z > 0 ? O.brassWhite : O.brassHi));
  }
  return upright(f);
};
const greatWheel = wheel(GOLD, 26, 6), redWheel = wheel(RED, 18, 5), steelWheel = wheel(STEEL, 20, 4);
/** The same small, for what goes round him. */
const small = (col, teeth) => () => { const f = forge({ K: 1.15, x: 12, y: 3, z: [-12, 12] }); cog(f, 0, 0, 0, 10, { thick: 1.5, teeth, spokes: 4, col }); f.orb(0, 0, 0, 2.4, 2.6, 2.4, met(O.brassWhite)); return upright(f); };
const mote = (o) => () => { const f = forge({ K: 1.1, x: 9, y: 9, z: [-9, 9] }); world(f, 0, 0, 0, 6, o); if (o.ring) band(f, [0, 0, 0], 8, [0.94, 0, 0.34], [0, 1, 0], { w: 1.4, thick: 1.2, marks: 0, edge: 0.2 }); return upright(f); };

/** The sphere: a heaven of brass ribs, plated and enamelled on the one side and not yet on the other, lit from within. */
const sphere = () => {
  const f = forge({ K: 0.85, x: 45, y: 45, z: [-45, 45] });
  const R = 40;
  f.fill(-R, -R, -R, R, R, R, (x, y, z) => {
    const d = Math.hypot(x, y, z);
    if (d > R || d < R - 4.4) return null;
    const a = Math.atan2(y, x), lat = Math.asin(clamp(z / d, -1, 1)), c = Math.cos(lat);
    const rib = Math.abs(wrapT((a / TAU) * 12 + 0.5, 1) - 0.5) * (TAU / 12) * c * R < 2, ring = Math.abs(wrapT(lat / 0.52 + 0.5, 1) - 0.5) * 0.52 * R < 1.8;
    if (rib || ring) return met(d > R - 1.4 ? O.brassHi : rib && ring ? O.brassWhite : O.brassMid);
    // Plated from the front round to the one side, and a plate missing here and there even of those.
    const pa = Math.floor((a / TAU) * 12), pl = Math.floor(lat / 0.52);
    if (Math.sin(a - 0.4) + z / R * 0.5 < 0.05 || noise(pa, pl, 0, 1, 71) > 0.84 || d > R - 1.1) return null;
    const land = Math.sin(x * 0.11 + 1) + Math.sin(y * 0.13 + 2.3) + Math.sin(z * 0.12) > 0.75;
    const star = noise(x, y, z, 3.4, 72) > 0.955;
    return star ? starlight(0.85) : land ? met(O.brass) : tone(O.nightHi, step(0.86 + 0.24 * (z / R)));
  });
  f.orb(0, 0, 0, 12, 12, 12, (dx, dy, dz) => sunlight(0.5 + (dz + 1) * 0.25));
  for (const [a, b] of [[[0, 0, -38], [0, 0, 38]], [[-38, 0, 0], [38, 0, 0]]]) f.tube([a, b], 1.8, met(O.steelMid), { curve: false });
  return upright(f);
};
/** The chain it hung by, which is what came away. */
const link = () => {
  const f = forge({ K: 1, x: 6, y: 6, z: [0, 200] });
  for (let n = 0; n < 20; n++) {
    const z = 5 + n * 10, r = [];
    for (let i = 0; i <= 14; i++) { const a = (i / 14) * TAU, u = Math.cos(a) * 3.4; r.push([n & 1 ? u : 0, n & 1 ? 0 : u, z + Math.sin(a) * 6.4]); }
    f.tube(r, 1.2, met(n % 3 ? O.steelMid : O.steelHi), { curve: false });
  }
  return upright(f);
};

/** A terminal: a brass ball on a glass rod on a wooden foot, with a coil round the bottom of it. */
const terminal = () => {
  const f = forge({ K: 1.2, x: 15, y: 15, z: [0, 88] });
  f.lathe(0, 7, (z) => 13 - z * 0.5, (z, a, q) => (z > 5.6 && q > 0.8 ? met(O.brassMid) : O.wood));
  f.lathe(7, 66, 3, (z) => (wrapT(z, 9) < 1.6 ? 0xd8f0ff : 0x7aa8d0));
  coil(f, [[0, 0, 9], [0, 0, 34]], 6, 8, 1.3);
  f.lathe(62, 67, 6, met(O.brassMid));
  f.orb(0, 0, 76, 10, 10, 10, (x, y, z) => met(z > 0.3 ? O.brassWhite : z > -0.3 ? O.brassHi : O.brassMid));
  return upright(f);
};

/** What falls out of his arms. None of it is finished. */
const HALVES = [
  () => { // A clock on three legs, with its spring out.
    const f = forge({ K: 1.2, x: 26, y: 14, z: [0, 62] });
    dial(f, 0, 0, 36, 19, { thick: 5 });
    for (const [x, y] of [[-12, -7], [12, -7], [0, 9]]) f.tube([[x * 0.6, y * 0.3, 21], [x, y, 9], [x * 1.3, y * 1.2, 1]], [2.4, 1.5], met(O.brassMid));
    coil(f, [[8, -5, 52], [15, -7, 57], [20, -5, 50]], 3.4, 6, 1);
    for (const k of [-1, 1]) f.orb(k * 12, 0, 54, 5, 4, 4, (x, y, z) => (z < -0.2 ? null : met(O.brassHi)));
    return upright(f);
  },
  () => { // A world on a stand, a third of it still bare.
    const f = forge({ K: 1.2, x: 24, y: 24, z: [0, 62] });
    f.lathe(0, 5, (z) => 14 - z, met(O.brassMid)); f.lathe(5, 15, 2.6, met(O.brassHi));
    f.orb(0, 0, 36, 17, 17, 17, (dx, dy, dz) => {
      const a = Math.atan2(dy, dx), r = Math.hypot(dx, dy, dz);
      if (a > 0.6 && a < 2.7 && r > 0.6) return Math.abs(wrapT(a * 2.2, 1) - 0.5) < 0.12 && r > 0.88 ? met(O.brassHi) : null;
      return r < 0.62 ? sunlight(0.7) : dz > 0.8 ? O.creamHi : Math.sin(dx * 4) + Math.sin(dy * 3.4 + 1) + Math.sin(dz * 4 + 2) > 0.7 ? met(O.verdigrisHi) : O.nightHi;
    });
    band(f, [0, 0, 36], 21, [0, 0, 1], [0.8, 0.6, 0], { w: 3, thick: 2, marks: 24 });
    return upright(f);
  },
  () => { // Four wheels and a crank that turn each other and nothing else.
    const f = forge({ K: 1.2, x: 30, y: 14, z: [0, 58] });
    f.block(0, 0, 3, 24, 9, 3, (x, y, z, e) => (e < 1.4 ? met(O.brassMid) : O.woodHi), 1);
    for (const [x, z, r, c, k] of [[-9, 24, 16, GOLD, -3], [14, 19, 10, RED, -3], [6, 43, 9, STEEL, 2], [-14, 45, 6, RED, 2]]) { cog(f, x, k, z, r, { thick: 2, col: c }); f.tube([[x, -7, z], [x, 7, z]], 1.8, met(O.brassWhite), { curve: false }); }
    for (const x of [-9, 14]) f.tube([[x, 5, 4], [x, 5, 24]], 1.8, met(O.steelMid), { curve: false });
    f.tube([[-9, 5, 24], [-14, 5, 45], [6, 5, 43], [14, 5, 19]], 1.4, met(O.steelHi), { curve: false });
    f.tube([[14, -7, 19], [24, -8, 19], [24, -13, 19]], 1.5, met(O.copperHi), { curve: false });
    return upright(f);
  },
  () => { // A boiler, with a tap in it and no bottom.
    const f = forge({ K: 1.2, x: 22, y: 20, z: [0, 62] });
    f.lathe(8, 44, (z) => 14 + Math.sin((z - 8) / 36 * Math.PI) * 2, (z, a, q, x, y) => (q < 0.7 ? O.soot : Math.abs(z - 14) < 1.4 || Math.abs(z - 38) < 1.4 ? met(O.brassHi) : met(wrapT((a / TAU) * 8, 1) < 0.08 ? O.copperLo : noise(x, y, z, 7, 73) > 0.7 ? O.copperHi : O.copper)));
    f.orb(0, 0, 44, 13, 13, 6, (x, y, z) => (z < 0 ? null : met(O.copperHi)));
    f.tube([[0, 0, 49], [0, 0, 56], [7, 0, 60], [14, 0, 56]], 2.6, met(O.brassMid));
    dial(f, 0, -15.4, 27, 7, { thick: 1.6 });
    for (let k = 0; k < 4; k++) { const a = k * TAU / 4 + 0.8; f.tube([[Math.cos(a) * 11, Math.sin(a) * 11, 10], [Math.cos(a) * 15, Math.sin(a) * 15, 1]], 1.9, met(O.steelMid), { curve: false }); }
    return upright(f);
  },
];

/* ------------------------------ his body ------------------------------ */

const HAIR = [0xa8a8b4, 0xd4d4dc, 0xf4f4f8];
const strands = (x, y, z, k = 1) => { const s = Math.sin(x * 1.25 + Math.sin(z * 0.16) * 1.4); return tone(s > 0.45 ? HAIR[2] : s < -0.62 ? HAIR[0] : HAIR[1], step(k)); };
/** His beard: long, forked, thin at the ends, with a small wheel it caught in once and which he has got used to. */
const beard = () => {
  const f = forge({ K: 1, x: 17, y: [-24, 8], z: [-46, 8] });
  f.fill(-14, -22, -44, 14, 4, 5, (x, y, z) => {
    const t = clamp(-z / 42, 0, 1), fork = clamp((t - 0.5) / 0.5, 0, 1), side = x < 0 ? -1 : 1;
    const cx = side * fork * (5.4 + (side > 0 ? 1.4 : 0)), w = (9.4 + Math.sin(Math.min(1, t * 2.4) * Math.PI) * 1.8) * (1 - fork * 0.62) * (z > 0 ? 1 - z * 0.05 : 1);
    const u = (x - cx) / w, end = -41 + (side > 0 ? 0 : 5) + Math.abs(u) * 9;
    if (Math.abs(u) > 1 || z < end) return null;
    const q = y + 4 + Math.sin(Math.min(1, t * 1.7) * Math.PI / 2) * 8, h = Math.sqrt(1 - u * u) * (4.4 - t * 2.2);
    return Math.abs(q) > h ? null : strands(x, y, z, 1.06 - t * 0.12 - (Math.abs(u) > 0.8 ? 0.08 : 0));
  });
  // The moustache, one side of it scorched.
  for (const k of [-1, 1]) f.tube([[0, -7, 4], [k * 5, -9, 3.4], [k * 10, -7.4, -1], [k * 13.4, -6.4, -7]], [3, 0.9], (t, q, x, y, z) => (k < 0 && t > 0.8 ? 0x5a4a44 : strands(x, y, z * 2, 1.06)));
  cog(f, 4.4, -14.6, -21, 5, { thick: 1.2, teeth: 10, spokes: 4, col: GOLD });
  return upright(f);
};
const SKIN = 0xd8b8a4, FLUSH = 0xc88c7c;
/** What stands out from under the cap at the back and the sides, his ears and nose, and a stick of chalk behind the ear. */
const hair = () => {
  const f = forge({ K: 1, x: 30, y: [-24, 24], z: [-10, 20] });
  for (const k of [-1, 1]) f.tube([[k * 13, -3, 7], [k * 20, 0, 9.6], [k * 28, 5, 13.6]], [4, 0.8], (t, q, x, y) => (t > 0.76 ? FLUSH : t < 0.6 && y < 0 && q < 0.75 ? 0xa87464 : SKIN));
  f.tube([[0, -13, 10], [0, -18.4, 6.6], [0, -17.8, 4]], [2.2, 3.3], (t) => (t > 0.55 ? FLUSH : SKIN));
  for (const k of [-1, 1]) for (const [a, l, z] of [[0.15, 9, 9], [0.5, 10, 4], [0.9, 10, 8], [1.2, 9, 2]]) {
    const c = Math.cos(a), s = Math.sin(a);
    f.tube([[k * c * 11, s * 11, z], [k * c * (12 + l * 0.6), s * (12 + l * 0.6), z + 1.6], [k * c * (12 + l), s * (12 + l), z - 3.4]], [3.4, 0.7], (t, q, x, y, zz) => strands(x, y, zz * 2));
  }
  f.tube([[17.6, -7, 13.4], [17.6, 5, 11.6]], 1.4, (t) => (t < 0.3 ? 0xffffff : 0xe0e4ee), { curve: false });
  return upright(f);
};
/** On his back, a quiver of plans: rolls of them, a set square and a long rule, in a leather case with one strap done up. */
const plans = () => {
  const f = forge({ K: 1, x: [-20, 26], y: [13, 36], z: [2, 78] });
  const at = (s, a = 0, b = 0) => [-9 + s * 0.3 + a, 26 + b, 6 + s];
  f.tube([at(0), at(34)], 7.6, (t, q, x, y, z) => (q < 0.8 && t > 0.9 ? O.soot : t > 0.93 || t < 0.05 || Math.abs(t - 0.5) < 0.05 ? met(O.brassMid) : leather(x, z, 11, 1)), { curve: false });
  for (const [a, b, l, c] of [[-3.4, 0, 56, O.creamHi], [2.6, 3, 62, O.cream], [1.2, -3.4, 50, 0xc8d4ee]]) f.tube([at(30, a, b), at(l, a * 1.4, b * 1.3)], 2.9, (t, q) => (t > 0.93 ? (q < 0.4 ? O.creamLo : q < 0.6 ? O.nightHi : c) : Math.abs(t - 0.62) < 0.06 ? 0x9a2a1c : tone(c, q > 0.5 ? 1 : 0.9)), { curve: false });
  // The rule, and the square hung on the end of it.
  f.tube([at(20, 6, 0), at(68, 8, 1)], 1.3, (t) => (wrapT(t * 12, 1) < 0.24 ? 0x6a5020 : 0xe8c878), { curve: false });
  f.fill(6, 25, 54, 26, 29, 72, (x, y, z) => { const u = x - 8.4, v = z - 55; return Math.abs(y - 27) > 0.9 || u < 0 || v < 0 || u + v > 15.6 ? null : u > 3 && v > 3 && u + v < 12 ? null : met(u < 1 || v < 1 ? O.brassHi : O.brassMid); });
  rivet(f, -8, 18.2, 22, 1.6, O.brassWhite);
  return upright(f);
};

/** What goes round him, by turns a wheel and a world: [what, how far out, how high, how large]. */
const ROUND = [
  [small(GOLD, 14), 0.98, 0.1, 1.25], [mote({ seed: 3, band: true, ring: true }), 1.1, 0.42, 1], [small(RED, 11), 0.94, 0.24, 0.9],
  [small(STEEL, 12), 1.06, -0.06, 1.05], [mote({ sea: O.verdigris, land: O.verdigrisHi, seed: 9 }), 0.98, 0.34, 0.8], [small(GOLD, 10), 1.12, 0.2, 0.75], [mote({ sea: O.copper, land: O.copperHi, cap: O.brassWhite, seed: 5 }), 1, 0.02, 1],
];

function build() {
  return buildSuited({
    armor: { helm: 'starwrightset', chest: 'starwrightset', arms: 'starwrightset', legs: 'starwrightset', boots: 'starwrightset' },
    look: { skin: 0xd8b8a4, hairStyle: 'bald', eye: 0x9accff, tunic: 0x1f2e6c, sleeve: 0x1f2e6c, pants: 0xfaf3df, boots: 0x74492a },
    // Tall once. The robes were cut for him then.
    form: { shoulders: 0.98, head: [1.04, 1.04, 1.04], chest: [0.96, 1.04, 0.96], arm: [0.9, 1.08, 0.9], fore: [0.9, 1.08, 0.9], hand: [0.96, 0.96, 0.96], thigh: [0.94, 1.14, 0.94], shin: [0.9, 1.1, 0.9] },
    right: { kind: 'orsolenstaff', s: 1.06, z: -0.3 },
    left: { kind: 'orsolenhammer', s: 1.02 },
    extras(parts, H) {
      H.shieldG.clear();
      const chin = parts.beard = new THREE.Group();
      chin.position.set(0, 0.012, 0.2);
      chin.add(beard());
      H.head.add(chin, hair());
      const pack = new THREE.Group();
      pack.add(plans());
      H.upper.add(pack);
      const about = parts.about = new THREE.Group();
      about.position.y = 0.52;
      parts.work = ROUND.map(([make, , , s]) => { const g = new THREE.Group(); g.add(make()); g.scale.setScalar(s); about.add(g); return g; });
      parts.hip.add(about);
    },
  });
}

/* ------------------------------ how he moves ------------------------------ */

/** Bent over it, the staff stood beside him and the spanner over his other arm. */
const STAND = P({ lean: 0.2, twist: 0.06, rx: -0.62, rz: 0.42, re: -0.95, rb: -1.5, aim: 1, lx: -0.1, lz: 0.42, le: -0.85, wl: 0.25, ll: -0.12, lr: 0.14, kl: 0.2, kr: 0.2, crouch: 0.03, hx: -0.16, hy: -0.1 });
const GEARS = 11, Q = new THREE.Quaternion(), V = new THREE.Vector3();
/** The wheels of gearorbit, `s` seconds from the blow: [how far out, how far round, how high]. */
function orbit(n, s, windS) {
  const inner = n < 4, a0 = inner ? (n / 4) * TAU + 0.4 : ((n - 4) / 7) * TAU, { r0, r } = SK.gearorbit;
  const out = clamp(1 + s / (windS * 0.55), 0, 1) ** 1.6, goal = inner ? r0 + 1.7 : r - 1.9;
  const turn = s < 0 ? -2.4 * (s / windS) ** 2 : 5.2 * (1 - (1 - clamp(s / 0.8, 0, 1)) ** 2);
  return [1.6 + (goal - 1.6) * out, a0 + (inner ? -1 : 1) * turn, s < -0.12 ? 1 : clamp(-s / 0.12, 0, 1)];
}

const moves = {
  // The staff goes up and round, and the small wheels go out after it, and come down on their edges.
  gearorbit: {
    rows: [
      [-1.15, null],
      [-0.74, P({ lean: 0.06, twist: -0.5, rx: -1.7, rz: 0.7, re: -0.9, rb: -1.3, ay: 0.7, aim: 1, lx: -0.7, lz: 0.9, le: -0.5, wl: -0.5, ll: -0.3, lr: 0.24, kl: 0.3, kr: 0.3, crouch: 0.06, hx: -0.3, hy: 0.3 })],
      [-0.42, P({ lean: -0.1, twist: 0.4, rx: -2.7, rz: 0.4, re: -0.4, rb: -1.1, ay: -0.8, aim: 1, lx: -1.0, lz: 1.3, le: -0.2, wl: -0.2, ll: -0.1, lr: 0.12, kl: 0.1, kr: 0.1, hx: -0.5 })],
      [-0.12, P({ lean: -0.18, twist: -0.3, rx: -2.95, rz: 0.24, re: -0.15, rb: -1.75, ay: 0.4, aim: 1, lx: -1.3, lz: 1.5, le: -0.1, wl: -0.3, ll: -0.12, lr: 0.14, kl: 0.05, kr: 0.05, up: 0.04, hx: -0.6 })],
      [0, P({ lean: 0.24, twist: 0.2, rx: -0.95, rz: 0.75, re: -0.5, rb: -1.5, aim: 1, lx: -1.1, lz: 1.55, le: -0.05, wl: -0.1, ll: -0.6, lr: 0.4, kl: 0.8, kr: 0.6, crouch: 0.16, hx: -0.1 }), 'in'],
      [0.5, P({ lean: 0.2, twist: 0.5, rx: -0.95, rz: 0.75, re: -0.5, rb: -1.5, aim: 1, lx: -1.0, lz: 1.4, le: -0.2, wl: -0.1, ll: -0.55, lr: 0.38, kl: 0.7, kr: 0.55, crouch: 0.14, hx: -0.2, hy: 0.5 })],
      [1.1, null],
    ],
    stage(put, s, { m, windS }) {
      const [x, z, yaw] = from(m), k = clamp(1 + s / windS, 0, 1) * 4 - 0.6, gone = clamp((s - 0.7) / 0.35, 0, 1);
      if (k <= 0 || gone >= 1) return;
      for (let n = 0; n < GEARS; n++) {
        const [d, a, up] = orbit(n, s, windS), R = n < 4 ? 1.05 : 1.55, size = clamp(k, 0, 1) * (1 - gone), dir = n < 4 ? -1 : 1;
        // On its edge and rolling round the ring; before that, spinning on its way out.
        put(`g${n}`, [greatWheel, redWheel, steelWheel][n % 3], x + Math.sin(yaw + a) * d, m.y + R * size + up * (1.5 + (n % 3) * 0.5), z + Math.cos(yaw + a) * d, { ry: yaw + a + (dir < 0 ? Math.PI : 0), rx: up * 0.5, rz: ((a * d) / R) * -dir - s * 3 * up, s: (R / (40 * U)) * size });
      }
    },
    live(m, i) {
      if (i.at < 0) gather(m, STAR, i.point(0.1, 2.9, -0.3), { rate: 22, r: 2.6 });
      rise(m, STAR, { x: m.x, y: m.y + 0.1, z: m.z }, { rate: 12, r: SK.gearorbit.r0 * 0.9, up: 1.2, key: 'safe' });
    },
    strike(m, { g, s, x, y, z, yaw, sfx, shake }) {
      hoop(g, B, x, y, z, s.r0, s.r, { n: 12, k: 0.6 });
      for (let n = 0; n < GEARS; n++) for (let j = 0; j < 4; j++) later(g, j * 0.11, () => {
        const [d, a] = orbit(n, j * 0.11, s.wind);
        g.vfx.sparks(x + Math.sin(yaw + a) * d, y + 0.15, z + Math.cos(yaw + a) * d, [B.hi, B.hue], 9, 4, 0.08, 0.45, 9, 3, 0.4);
      });
      for (const [r, L] of [[s.r0 + 1.7, STAR], [s.r - 1.9, B]]) g.vfx.ring(x, y + 0.14, z, { color: L.hue, r0: r - 0.2, r1: r + 0.2, life: 0.7, thick: 0.2 });
      thud(g, 58, 420, 0.22);
      for (let j = 0; j < 6; j++) later(g, j * 0.07, () => sfx(520 + (j % 2) * 160, 0.08, 'square', 0.05, -90));
      shake(0.5);
    },
  },

  // One turn of the spanner under the great wheel, and it is off, and it is not stopping.
  loosegear: {
    rows: [
      [-1.05, null],
      [-0.66, P({ lean: 0.4, twist: 0.35, rx: -0.4, rz: 0.8, re: -0.6, rb: -1.4, aim: 1, lx: -1.35, lz: 0.1, le: -0.5, wl: -0.1, ll: -0.5, lr: 0.36, kl: 0.7, kr: 0.5, crouch: 0.12, hx: -0.3 })],
      [-0.16, P({ lean: 0.16, twist: -1.0, rx: -0.5, rz: 1.0, re: -0.5, rb: -1.3, aim: 1, lx: 0.7, lz: 0.75, le: -0.5, wl: 0.9, ll: -0.56, lr: 0.42, kl: 0.6, kr: 0.8, crouch: 0.2, fwd: -0.14, hx: -0.1, hy: 0.7 })],
      [0, P({ lean: 0.5, twist: 0.35, rx: -0.2, rz: 1.1, re: -0.4, rb: -1.3, aim: 1, lx: -0.75, lz: 0.1, le: -0.05, wl: 0.55, ll: -0.85, lr: 0.6, kl: 0.8, kr: 0.3, crouch: 0.16, fwd: 0.24, hx: -0.3 }), 'in'],
      [0.13, P({ lean: 0.16, twist: 0.95, rx: 0.1, rz: 1.2, re: -0.4, rb: -1.3, aim: 1, lx: -2.3, lz: -0.2, le: -0.3, wl: -1.9, ll: -0.8, lr: 0.6, kl: 0.6, kr: 0.2, crouch: 0.08, fwd: 0.3, hx: -0.1, hy: -0.5 }), 'out'],
      // He watches it go, and it was the wrong one.
      [0.55, P({ lean: 0.1, twist: 0.5, rx: -0.3, rz: 0.9, re: -0.6, rb: -1.4, aim: 1, lx: -2.5, lz: 0.5, le: -1.6, wl: -2.0, ll: -0.5, lr: 0.4, kl: 0.4, kr: 0.2, crouch: 0.05, fwd: 0.16, hx: -0.1, hy: -0.2 })],
      [1.1, null],
    ],
    stage(put, s, { m, windS }) {
      const [x, z, yaw] = from(m), R = 1.95, { l } = SK.loosegear;
      const come = clamp((s + windS) / (windS * 0.45), 0, 1), far = 2.4 + (s < 0 ? 0 : (l - 3) * (1 - (1 - clamp(s / 0.42, 0, 1)) ** 1.7)), gone = clamp((s - 0.62) / 0.3, 0, 1);
      if (come <= 0 || gone >= 1) return;
      for (const [key, make, r, out, late] of [['great', greatWheel, R, 0, 0], ['red', redWheel, 0.85, 1.15, 1.7], ['steel', steelWheel, 0.7, -1.2, 2.6]]) {
        const d = Math.max(1.4, far - late * (s < 0 ? 0.3 : 1)), q = beside(x, z, yaw, d, out);
        // Down from above on nothing, a turn at a time; at the end it goes round once more and lies down.
        const hop = s > 0 && s < 0.42 ? Math.abs(Math.sin(s * 22 + late)) * 0.3 : 0;
        put(key, make, q.x, m.y + r * (1 - gone * 0.86) + (1 - come) ** 2 * 7 + hop, q.z, { ry: yaw + Math.PI / 2 + gone * 1.2, rx: gone * 1.4 * (out < 0 ? -1 : 1), rz: d / r + Math.sin(s * 60) * 0.02 * (s < 0 ? 1 : 0), s: (r / (40 * U)) * clamp(come * 3, 0, 1) });
      }
    },
    live(m, i) {
      if (i.at < -0.4) for (const { R } of monsterEvents(m, 'nut', 16)) { const p = i.point(1.1, 1.05); i.g.fx.emit(p.x, p.y, p.z, (R() - 0.5) * 4, 2 + R() * 2, (R() - 0.5) * 4, R() > 0.5 ? B.hi : B.hue, 0.08, 0.4, 9); }
    },
    strike(m, { g, s, x, y, z, yaw, sfx, shake }) {
      const c = beside(x, z, yaw, 2.4, 0);
      g.vfx.flash(c.x, y + 1.2, c.z, B.hue, 5, 0.2, 12);
      g.vfx.sparks(c.x, y + 1.2, c.z, [0xffffff, B.hi, B.hue], 26, 7, 0.1, 0.6, 8, 4, 0.6);
      lane(g, B, x, y, z, yaw, 1.6, s.l, s.w, { secs: 0.4, k: 0.6, streak: false });
      // The teeth leave a row of holes on either side of the rut.
      for (let n = 1; n < 9; n++) later(g, n * 0.045, () => {
        for (const k of [-1, 1]) { const q = beside(x, z, yaw, 1.6 + (s.l - 2) * (n / 9), k * s.w * 0.3); g.vfx.debris(q.x, y + 0.2, q.z, { color: B.chips, count: 3, speed: 3, up: 5, size: [0.08, 0.2], spread: 0.3, life: 1.6 }); }
        if (n % 2) { sfx(84 - n * 3, 0.14, 'square', 0.12, -20); shake(0.16); }
      });
      thud(g, 62, 760, 0.24);
      shake(0.5);
    },
  },

  // He hooks the chain with the spanner and leans on it. It is not that chain. He gets the staff over his head.
  fallingsphere: {
    rows: [
      [-1.3, null],
      [-0.86, P({ lean: -0.14, twist: 0.3, rx: -0.5, rz: 0.6, re: -0.9, rb: -1.5, aim: 1, lx: -2.9, lz: 0.12, le: -0.1, wl: -2.9, ll: -0.1, lr: 0.12, kl: 0, kr: 0, up: 0.05, hx: -0.6 })],
      [-0.6, P({ lean: 0.34, twist: 0.24, rx: -0.4, rz: 0.6, re: -0.9, rb: -1.5, aim: 1, lx: -1.75, lz: 0.1, le: -1.0, wl: -2.4, ll: -0.5, lr: 0.3, kl: 0.9, kr: 0.7, crouch: 0.2, hx: -0.5 }), 'in'],
      [-0.36, P({ lean: -0.12, twist: 0.1, rx: -0.6, rz: 0.7, re: -1.0, rb: -1.5, aim: 1, lx: -1.5, lz: 0.5, le: -0.7, wl: -1.4, ll: -0.2, lr: 0.2, kl: 0.2, kr: 0.2, hx: -0.7 })],
      [-0.1, P({ lean: 0.1, twist: 0, rx: -1.9, rz: 0.1, re: -1.0, rb: -0.3, rr: 1.57, ay: -0.9, aim: 1, lx: -2.0, lz: 0.2, le: -1.5, wl: -2.3, ll: -0.7, lr: -0.3, kl: 1.4, kr: 1.0, crouch: 0.26, fwd: -0.2, hx: 0.1 })],
      [0, P({ lean: 0.46, twist: 0, rx: -2.2, rz: 0.1, re: -1.1, rb: -0.1, rr: 1.57, ay: -1.2, aim: 1, lx: -2.3, lz: 0.2, le: -1.7, wl: -2.6, ll: -1.2, lr: -0.7, kl: 2.0, kr: 1.7, crouch: 0.34, fwd: -0.26, hx: 0.5 }), 'in'],
      [0.36, P({ lean: 0.4, twist: 0, rx: -2.2, rz: 0.1, re: -1.0, rb: -0.1, rr: 1.57, ay: -1.2, aim: 1, lx: -2.3, lz: 0.24, le: -1.6, wl: -2.5, ll: -1.1, lr: -0.6, kl: 1.8, kr: 1.5, crouch: 0.3, fwd: -0.22, hx: 0.2 })],
      [1.05, null],
    ],
    stage(put, s, { m, windS }) {
      const [x, z, yaw] = from(m), q = KIT.blastAt('fallingsphere', x, z, yaw), R = SK.fallingsphere.r * 0.62, w = windS / SK.fallingsphere.wind;
      // The chain he has hold of comes down into reach and away up again when it is let go.
      const c = beside(x, z, yaw, 0.9, -0.75), t = s / w, reach = t < -0.86 ? clamp((t + 1.3) / 0.36, 0, 1) : t < -0.6 ? 1.32 : 1.32 - clamp((t + 0.6) / 0.3, 0, 1) * 1.6;
      if (t < -0.2) put('chain', link, c.x, m.y + 4.6 + (1 - reach) * 8, c.z, { s: 3.6 });
      const f = -t / 0.62, gone = clamp((s - 0.75) / 0.45, 0, 1);
      if (f > 1.6 || gone >= 1) return;
      const high = f > 1 ? 17 - Math.sin(f * 20) * 0.1 : 17 * (1 - (1 - Math.max(0, f)) ** 2), roll = s > 0 ? 0.35 * (1 - Math.exp(-s * 4)) + Math.sin(s * 9) * 0.1 * Math.exp(-s * 3) : f * 0.8;
      put('sphere', sphere, q.x, m.y + R * (0.8 - gone * 1.8) + (s < 0 ? high : Math.abs(Math.sin(clamp(s / 0.24, 0, 1) * Math.PI)) * 0.5), q.z, { ry: yaw + 0.4, rx: roll, rz: roll * 0.6, s: R / (40 * U) });
      // Three of its plates did not come down with it, and then do.
      if (s > 0) for (let n = 0; n < 3; n++) { const a = yaw + n * 2.1 + 0.6, d = R + clamp(s / 0.5, 0, 1) * 1.6, k = clamp(s / 0.5, 0, 1); put(`w${n}`, [redWheel, steelWheel, greatWheel][n], q.x + Math.sin(a) * d, m.y + 0.2 + Math.sin(k * Math.PI) * 2.2, q.z + Math.cos(a) * d, { ry: a, rx: -k * 1.45, rz: s * 6, s: 1.5 * (1 - gone) }); }
    },
    live(m, i) {
      const q = KIT.blastAt('fallingsphere', ...from(m));
      if (i.at < 0) rise(m, SUN, { x: q.x, y: m.y + 0.1, z: q.z }, { rate: 26, r: SK.fallingsphere.r * 0.8, up: 1.4 });
    },
    strike(m, { g, marks: [q], sfx, shake }) {
      boom(g, SUN, q.x, q.y, q.z, q.r, { k: 1, light: 7 });
      boom(g, B, q.x, q.y, q.z, q.r * 0.7, { k: 1.2, light: 0, crack: false });
      g.vfx.debris(q.x, q.y + 1.4, q.z, { color: [O.nightHi, ...B.chips], count: 26, speed: 7, up: 8, size: [0.14, 0.42], spread: q.r * 0.4, life: 2.8, dust: B.dust });
      scatter(g, q.x, q.y + 1.6, q.z, [STAR.hi, STAR.hue], 20, 6, 0.1, 1, 3, 4);
      thud(g, 34, 150, 0.3);
      chime(g, 392, 0.1, 4);
      later(g, 0.2, () => sfx(240, 0.6, 'triangle', 0.1, -120));
      shake(0.9);
    },
  },

  // The staff is stood down as one terminal and he lays the spanner across to it. He has been told about this.
  sparkgap: {
    rows: [
      [-1.1, null],
      [-0.7, P({ lean: 0.1, twist: -0.2, rx: -1.35, rz: 0.12, re: -0.4, rb: -1.55, aim: 1, lx: -0.6, lz: 1.35, le: -0.5, wl: -0.7, ll: -0.24, lr: 0.24, kl: 0.2, kr: 0.2, hx: -0.2 })],
      [-0.18, P({ lean: -0.06, twist: -0.45, rx: -1.45, rz: 0.05, re: -0.3, rb: -1.55, aim: 1, lx: -1.5, lz: 1.6, le: -0.7, wl: -1.5, ll: -0.3, lr: 0.3, kl: 0.24, kr: 0.3, crouch: 0.04, fwd: -0.06, hx: -0.1, hy: -0.5 })],
      [0, P({ lean: 0.3, twist: 0.5, rx: -1.4, rz: 0.1, re: -0.35, rb: -1.5, aim: 1, lx: -1.55, lz: -0.5, le: -0.2, wl: -1.3, ll: -0.4, lr: 0.34, kl: 0.5, kr: 0.3, crouch: 0.08, fwd: 0.1, hx: 0.1 }), 'in'],
      [0.08, P({ lean: -0.2, twist: 0.1, rx: -1.7, rz: 0.4, re: -0.1, rb: -1.6, aim: 1, lx: -1.9, lz: 0.5, le: -0.1, wl: -1.9, ll: -0.7, lr: 0.7, kl: 0.1, kr: 0.1, up: 0.32, hx: -0.5 }), 'out'],
      [0.34, P({ lean: -0.24, twist: 0.06, rx: -1.8, rz: 0.5, re: -0.1, rb: -1.6, aim: 1, lx: -2.0, lz: 0.7, le: -0.1, wl: -2.0, ll: -0.8, lr: 0.6, kl: 0.2, kr: 0.2, up: 0.36, hx: -0.5 })],
      [0.56, P({ lean: 0.36, twist: 0, rx: -0.9, rz: 0.4, re: -0.8, rb: -1.45, aim: 1, lx: -0.3, lz: 0.3, le: -0.5, wl: 0, ll: -0.7, lr: -0.3, kl: 1.2, kr: 0.8, crouch: 0.2, hx: 0.4 }), 'in'],
      [1.15, null],
    ],
    // While it goes through him nothing on him keeps still.
    body(p, s) {
      if (s < 0 || s > 0.44) return;
      const j = Math.sin(s * 170) * 0.09;
      p.body.rotation.z += j; p.head.rotation.z -= j * 1.6; p.armL.rotation.z += j * 1.4; p.armR.rotation.x += j; p.legL.rotation.z = j; p.legR.rotation.z = -j;
    },
    stage(put, s, { m, windS }) {
      const [x, z, yaw] = from(m), { l } = SK.sparkgap, gone = clamp((s - 0.6) / 0.35, 0, 1);
      KIT.lines('sparkgap', yaw).forEach((a, k) => [0.42, 0.95].forEach((d, n) => {
        const up = clamp((s + windS * (0.92 - n * 0.16 - k * 0.03)) / 0.2, 0, 1), j = s > 0 && s < 0.4 ? Math.sin(s * 150 + k) * 0.03 : 0;
        if (up > 0 && gone < 1) put(`t${k}${n}`, terminal, x + Math.sin(a) * l * d, m.y - (1 - up * (2 - up)) * 2.6 - gone * 2.8, z + Math.cos(a) * l * d, { ry: a, rz: j, s: n ? 1.75 : 1.45 });
      }));
    },
    live(m, i) {
      if (!(i.at < 0.42)) return;
      const [x, z, yaw] = from(m), { l } = SK.sparkgap, top = i.point(0.62, 2.7, -0.2), A = KIT.lines('sparkgap', yaw);
      // Small ones first, across whichever gap they like.
      for (const { R } of monsterEvents(m, 'gap', i.at < 0 ? 12 : 26)) {
        const a = A[(R() * A.length) | 0], far = R() > 0.5, end = { x: x + Math.sin(a) * l * 0.42, y: m.y + 1.7, z: z + Math.cos(a) * l * 0.42 };
        i.g.vfx.bolt(far ? { x: x + Math.sin(a) * l * 0.95, y: m.y + 2, z: z + Math.cos(a) * l * 0.95 } : top, end, { color: BOLT.hue, width: i.at < 0 ? 0.07 : 0.16, jag: 0.4, life: 0.14 });
      }
    },
    strike(m, { g, s, x, y, z, lines, point, sfx, shake }) {
      const top = point(0.62, 2.7, -0.2);
      g.vfx.flash(top.x, top.y, top.z, BOLT.hue, 9, 0.34, 26);
      lines.forEach((a, k) => {
        lane(g, BOLT, x, y, z, a, 1, s.l, s.w, { secs: 0.14, k: 0.5, tear: false });
        const at = (d, up) => ({ x: x + Math.sin(a) * s.l * d, y: y + up, z: z + Math.cos(a) * s.l * d });
        for (let j = 0; j < 4; j++) later(g, j * 0.09 + (k % 3) * 0.02, () => {
          g.vfx.bolt(top, at(0.42, 1.7), { color: BOLT.hue, width: 0.3, jag: 0.8, life: 0.12 });
          g.vfx.bolt(at(0.42, 1.7), at(0.95, 2), { color: BOLT.hi, width: 0.26, jag: 0.9, life: 0.12 });
          g.vfx.bolt(at(0.5 + j * 0.14, 2), at(0.46 + j * 0.15, 0.1), { color: BOLT.hue, width: 0.2, jag: 0.5, life: 0.14 });
        });
      });
      thud(g, 60, 900, 0.22);
      for (let j = 0; j < 7; j++) later(g, j * 0.05, () => sfx(1200 - (j % 3) * 260, 0.06, 'sawtooth', 0.06, -500));
      shake(0.6);
    },
  },

  // An armful of it, more than he can hold, and then he is not holding it.
  unfinished: {
    rows: [
      [-1.15, null],
      [-0.7, P({ lean: 0.52, twist: 0.15, rx: -0.9, rz: 0.5, re: -1.3, rb: -0.9, ay: 1.0, aim: 1, lx: -1.0, lz: 0.4, le: -1.3, wl: -1.2, ll: -0.6, lr: -0.4, kl: 1.2, kr: 1.1, crouch: 0.22, hx: 0.1 })],
      [-0.4, P({ lean: -0.16, twist: -0.2, roll: 0.12, rx: -1.0, rz: 0.4, re: -1.5, rb: -1.2, ay: 0.9, aim: 1, lx: -1.0, lz: 0.3, le: -1.6, wl: -1.4, ll: -0.4, lr: 0.2, kl: 0.6, kr: 0.3, side: 0.12, hx: -0.4 })],
      [-0.24, P({ lean: -0.2, twist: 0.2, roll: -0.14, rx: -1.05, rz: 0.4, re: -1.5, rb: -1.3, ay: 0.9, aim: 1, lx: -1.05, lz: 0.3, le: -1.6, wl: -1.4, ll: 0.1, lr: -0.4, kl: 0.3, kr: 0.8, side: -0.12, hx: -0.4 })],
      [0, P({ lean: -0.3, twist: 0, rx: -2.5, rz: 1.1, re: -0.1, rb: -0.7, ay: 1.4, aim: 1, lx: -2.5, lz: 1.15, le: -0.1, wl: -2.7, ll: -0.7, lr: 0.3, kl: 0.4, kr: 0.2, up: 0.03, hx: -0.5 }), 'out'],
      [0.24, P({ lean: 0.1, twist: 0, rx: -1.0, rz: 1.35, re: -0.7, rb: -0.7, ay: 1.4, aim: 1, lx: -1.0, lz: 1.35, le: -0.7, wl: -1.6, ll: -0.3, lr: 0.24, kl: 0.4, kr: 0.3, crouch: 0.06, hx: 0.1 })],
      [0.6, P({ lean: 0.14, twist: 0.3, rx: -0.9, rz: 1.2, re: -0.9, rb: -1, ay: 1.2, aim: 1, lx: -0.9, lz: 1.2, le: -0.9, wl: -1.6, ll: -0.26, lr: 0.22, kl: 0.36, kr: 0.26, crouch: 0.05, hx: 0.2, hy: 0.6 })],
      [1.15, null],
    ],
    stage(put, s, { m, windS }) {
      const [x, z, yaw] = from(m), gone = clamp((s - 0.75) / 0.35, 0, 1), t = s / windS;
      if (gone >= 1) return;
      KIT.spots('unfinished', x, z, yaw).forEach((q, n) => {
        // In his arms, one on another; up; down on the mark.
        const held = beside(x, z, yaw, 0.95 + (n % 2) * 0.3, ((n % 4) - 1.5) * 0.42), h0 = 2.1 + Math.floor(n / 3) * 0.75, k = clamp((t + 0.24) / 0.24, 0, 1), pick = clamp((t + 0.72 - n * 0.04) / 0.1, 0, 1);
        if (pick <= 0) return;
        const wob = k ? 0 : Math.sin(t * 40 + n) * 0.09, size = (0.85 + k * 1.05) * pick * (1 - gone);
        const y = k < 1 ? h0 * (1 - k) + Math.sin(k * Math.PI) * 5.4 : Math.abs(Math.sin(clamp(s / 0.16, 0, 1) * Math.PI)) * 0.24;
        put(`h${n}`, HALVES[n % 4], held.x + (q.x - held.x) * k, m.y + y, held.z + (q.z - held.z) * k, { ry: yaw + n * 1.3 + k * 4, rx: k < 1 ? Math.sin(k * Math.PI) * 2.4 : 0.16 * Math.sin(n * 4), rz: wob + (s > 0 ? Math.sin(n * 2.7) * 0.3 * clamp(s / 0.12, 0, 1) : 0), s: size });
      });
    },
    live(m, i) {
      if (i.at < 0) for (const [n, q] of KIT.spots('unfinished', ...from(m)).entries()) rise(m, B, { x: q.x, y: m.y + 0.1, z: q.z }, { rate: 6, r: q.r * 0.8, up: 1, key: `u${n}` });
    },
    strike(m, { g, marks, sfx, shake }) {
      marks.forEach((q, n) => later(g, (n % 4) * 0.025, () => {
        boom(g, [B, LOOKS.steam, STAR, SUN][n % 4], q.x, q.y, q.z, q.r, { k: 0.6, light: n < 3 ? 3 : 0, crack: n % 2 === 0 });
        g.vfx.debris(q.x, q.y + 0.6, q.z, { color: [...B.chips, O.nightHi], count: 8, speed: 4.6, up: 7, size: [0.08, 0.26], spread: 0.8, life: 2.2 });
        sfx([330, 180, 494, 262][n % 4], 0.24, n % 2 ? 'square' : 'triangle', 0.07, -80);
      }));
      thud(g, 48, 280, 0.22);
      shake(0.55);
    },
  },
};

export default makeGrand('starwright', {
  look: B,
  height: 2.35,
  rageText: 'NOBODY TOUCH ANYTHING',
  pal: { tele: 0xffc45a, arc: { color: STAR.hue, hot: STAR.hi } },
  build,
  man: {
    stand: STAND,
    walk: { stride: 0.34, knee: 0.62, arm: 0.2, twist: 0.08, roll: 0.07, lean: 0.06, bob: 0.02, pace: 2.6 },
    moves,
    idle(T, t) {
      // He counts something on the ceiling, loses his place, and looks at the spanner as if somebody had handed it to him.
      const up = clamp(Math.sin(t * 0.5) * 3 - 1.4, 0, 1), down = clamp(Math.sin(t * 0.5 + Math.PI) * 3 - 1.4, 0, 1);
      T.hx += -0.34 * up + 0.3 * down + Math.sin(t * 5.2) * 0.03 * up;
      T.hy += Math.sin(t * 1.7) * 0.2 * up - 0.4 * down;
      T.lx += -0.5 * down;
      T.le += -0.3 * down;
      T.wl += -0.5 * down + Math.sin(t * 6) * 0.05 * up;
      T.lean -= 0.1 * up;
    },
    fall: [
      [0, null],
      // He has just thought of it.
      [0.5, P({ lean: 0.1, twist: -0.1, rx: -0.5, rz: 0.6, re: -0.8, rb: -1.5, aim: 1, lx: -2.3, lz: 0.3, le: -0.9, wl: -2.4, ll: 0.1, lr: 0, kl: 1.4, kr: 1.3, hx: -0.4 })],
      [1.1, P({ lean: 0.3, twist: 0.1, rx: -0.6, rz: 0.6, re: -0.9, rb: -1.3, aim: 1, lx: -0.8, lz: 0.4, le: -1.4, wl: -0.8, ll: 0.12, lr: 0, kl: 1.6, kr: 1.5, hx: 0.5 })],
      [1.75, P({ lean: 0.1, roll: 0.05, rx: -0.9, rz: 1.1, re: -0.3, rb: -1.5, aim: 1, lx: -0.6, lz: 0.5, le: -0.7, wl: -1.65, ll: 0.16, lr: 0.1, kl: 0.5, kr: 0.3, hx: -0.2, tip: 1.42, up: 0.2 }), 'in'],
    ],
    extra(p, i, m) {
      // Falling, the rig leaves the left hand's weapon where it was; it is laid down with him here.
      if (i.dead && m.pose) m.pose.wl = along([[0, 0.25], [0.5, -2.4], [1.1, -0.8], [1.75, -1.65]], i.u);
      const k = Math.min(1, i.dt * 9), t = i.dead ? m.workT ?? 0 : (m.workT = i.t);
      // What goes round him has its own places to be; he borrows it for two of his attacks, and when he falls it falls.
      const lent = i.atk === 'gearorbit' || i.atk === 'unfinished' ? clamp(Math.min((i.at + i.windS) / 0.3, (1.5 - i.at) / 0.4), 0, 1) : 0;
      p.about.rotation.set(0.16, 0, -0.12);
      let floor = 0;
      if (i.dead) {
        // They come down flat on the floor and stay level, whichever way he goes over.
        p.hip.updateWorldMatrix(true, false);
        p.about.quaternion.copy(p.hip.getWorldQuaternion(Q)).invert();
        floor = (m.y + 0.16 - p.about.getWorldPosition(V).y) / p.hip.getWorldScale(new THREE.Vector3()).y;
      }
      p.work.forEach((g, n) => {
        const [, out, up, s] = ROUND[n], a = (n / ROUND.length) * TAU + t * 0.75, drop = i.dead ? clamp((i.u - 0.1 - n * 0.03) * 1.6, 0, 1) ** 2 : 0;
        g.position.set(Math.sin(a) * out, (up + Math.sin(t * 1.3 + n * 2) * 0.05) * (1 - drop) + floor * drop, Math.cos(a) * out);
        g.rotation.set(0.24 + drop * 1.3, a + 0.5, t * (n % 2 ? 1.6 : -2.1));
        g.scale.setScalar(Math.max(0.001, s * (1 - lent)));
      });
      if (!(i.atk === 'sparkgap' && i.at > 0 && i.at < 0.44)) p.legL.rotation.z = p.legR.rotation.z = 0;
      const lift = clamp(-(p.head.rotation.x || 0) - i.sp.lean * 0.7, -0.6, 0.7);
      p.beard.rotation.x += (lift - p.beard.rotation.x) * k;
      p.beard.rotation.z = Math.sin(i.c || 0) * 0.06 * (i.gait || 0);
    },
  },
  tones: { gearorbit: [330, 0.8, 'triangle'], loosegear: [120, 0.7, 'square'], fallingsphere: [523, 1.0, 'triangle'], sparkgap: [880, 0.8, 'sawtooth'], unfinished: [262, 0.7, 'square'] },
  strikes: Object.fromEntries(Object.entries(moves).map(([k, v]) => [k, v.strike])),
  live(m, i) {
    // The sun in the Armillary, and a spark from one of his things to another.
    rise(m, SUN, i.point(0.42, 2.72, -0.5), { rate: i.enraged ? 10 : 3, r: 0.2, up: 0.5, key: 'egg' });
    for (const { R } of monsterEvents(m, 'jump', i.enraged ? 3 : 0.7)) {
      const [a, b] = [R() * TAU, R() * TAU];
      i.g.vfx.bolt(i.point(Math.cos(a), 1.35 + R() * 0.3, Math.sin(a)), i.point(Math.cos(b), 1.35 + R() * 0.3, Math.sin(b)), { color: BOLT.hue, width: 0.06, jag: 0.24, life: 0.16 });
    }
    if (i.enraged) rise(m, B, i.point(0, 0.2), { rate: 14, r: 0.9, up: 1.6, key: 'wrath' });
    moves[i.wind || i.hit]?.live?.(m, i);
  },
});
