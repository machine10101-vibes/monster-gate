/**
 * Daggers: a forged shape for each metal, and one for every monster line, each sculpted from its own
 * monster's parts. A dagger's blade is about half a sword's.
 *
 * Coordinates match the other held weapons: the grip sits at the origin and the weapon runs along +z. Flat blades
 * lie in the x-z plane (width on x, thickness on y) with the cutting edge, or the inside of a hook, toward +x.
 */
import { BUDGE } from '../data/budge.js';
import { DARK } from '../data/darksycle.js';
import { VOLC } from '../data/volcanum.js';
import { YETI } from '../data/yeti.js';
import { VARK } from '../data/varkarn.js';
import { MORROW } from '../data/morrowgaunt.js';
import { BELL } from '../data/bellwarden.js';
import { VEL } from '../data/velthra.js';
import { SKY } from '../data/skyrend.js';
import { QUAG } from '../data/quagmaw.js';
import { GRIM } from '../data/grimthresh.js';
import { SOBEK } from '../data/sobekar.js';
import { slateHide, spineBone, scute, sailFin } from './weaponsSobek.js';
import { cycDagger } from './weaponsGiant.js';
import { magmaDagger } from './weaponsMagma.js';
import { HOLY, DEMON } from '../data/knights.js';
import { TIDE } from './weaponsGrand.js';
import { J, lerp, shade, mix, hash3, vnoise, sweep, curve, tube, horn, crystal, eyeGem, pathBlade, scaleCol, spiralGrip, scaleGrip } from './monsterKit.js';
import { prof } from './greatswordKit.js';

/** The butt and the top of the grip, and where a blade starts, in voxels along the weapon. */
const G0 = -5;
const G1 = 8;
const B0 = 12;

// The jungle, desert and knight lines have no shared theme: these are the colours of their other weapons.
const TIGER = { orange: 0xe07a1c, orangeHi: 0xf59a40, black: 0x17110d, blackHi: 0x34261a, claw: 0xf6ecd0, clawLo: 0xb89a6a, fur: [0xc8c2b4, 0xf2eee4, 0xffffff, 0xffffff] };
const RAPTOR = { olive: 0x7d8438, oliveLo: 0x555c26, tan: 0xbba76a, claw: 0xe9dfbc, clawHi: 0xfffbe6, clawLo: 0x9c8e66, scute: 0x676a60, scuteHi: 0xa6aaae, eye: 0xe8962a };
const PIRATE = { wrap: 0x7a4a26, wrapLo: 0x4a2c14, blade: 0xc6ccd6, edge: 0xf4f8ff, dark: 0x7d8693, guard: 0xd2a22c, guardHi: 0xffd95a, glow: 0xffd95a, red: 0xa82424, redHi: 0xd83a3a };
const CURSED = { bone: 0xdcd3b4, boneLo: 0xa89f84, boneHi: 0xf3ecd2, rust: 0x8c6c52, rustLo: 0x3d2c20, edge: 0xb9a78b, blood: 0x5e1410, gold: 0xd2a22c, glow: 0x4cf08a, glowHi: 0xc8ffd8 };
const WORM = { tan: 0xb38a4f, tanHi: 0xe3bf84, brown: 0x5e4024, pale: 0xffe2a4, socket: 0x6c6a66, socketHi: 0x94918a, throat: 0x8e2a2a, fang: 0xf2e6c8 };
const SCORP = { chitin: 0xae782e, chitinHi: 0xe5b462, seam: 0x684528, gland: 0xd5ad54, barb: 0x3a2210, barbTip: 0x1a0e06, venom: 0xc8f04a };
const REX = { grn: 0x56702e, grnLo: 0x3d5222, red: 0x8a2a24, bone: 0xdccfac, boneLo: 0xa8996f, claw: 0x8a8c90, clawLo: 0x5c5e62, clawTip: 0xc8cace };
const WARDEN = { night: 0x333746, nightHi: 0x4a4f62, ember: 0xff5632, day: 0xdce3e1, dayLo: 0xb4bcc0, rune: 0x95d9ff, gold: 0xb99855, goldHi: 0xf6d891, wrap: 0x5c5f6a, wrapLo: 0x3c3f48 };

const HORN = { root: BUDGE.hornDark, body: BUDGE.horn, tip: BUDGE.claw };
const TUSK = { root: VARK.tuskLo, body: VARK.tusk, tip: VARK.tuskHi };
const ANTLER = { root: MORROW.boneLo, body: MORROW.bone, tip: MORROW.boneHi };
const CORAL = { root: TIDE.coralLo, body: TIDE.coral, tip: TIDE.coralHi };
const ICE = { core: YETI.glowHi, mid: YETI.glow, skin: YETI.ice };

/** A glowing line laid on both flats of whatever is already sculpted, along x = xOf(z). */
function seam(c, xOf, z0, z1, col, skip = 0) {
  for (let z = z0; z <= z1; z++) {
    if (skip && z % skip === skip - 1) continue;
    const x = Math.floor(xOf(z));
    for (let y = 8; y >= 0; y--) if (c.has(x, y, z)) { c.set(x, y, z, col, true); break; }
    for (let y = -9; y < 0; y++) if (c.has(x, y, z)) { c.set(x, y, z, col, true); break; }
  }
}

// Indexed by metal rank. Width at heel, waist and belly, tip offset,
// guard span and sweep, pommel radius and blade end (in grip coordinates).
const FORGED = [
  [3, 4, 5, 0, 5, 0, 3, 44],     // Copper leaf
  [5, 4, 3, -3, 6, -3, 2, 46],   // Iron clip point
  [4, 3, 2, 0, 9, 0, 3, 50],     // Steel stiletto
  [3, 3, 4, 7, 7, 4, 2, 49],     // Mithril crescent
  [6, 4, 6, 0, 8, -4, 4, 46],    // Adamite spade
  [5, 4, 4, 0, 7, 3, 3, 49],     // Titanium lance
  [4, 3, 5, -5, 9, 4, 4, 48],    // Platinum falcon
  [5, 3, 4, 0, 8, 5, 3, 50],     // Rune wave
  [6, 5, 4, 5, 9, 6, 4, 49],     // Dragonite fang
];

export function metalDagger(K, T, rank = 0) {
  const c = K.ctx();
  const [heel, waist, belly, tip, span, turn, cap, end] = FORGED[rank];
  const bright = rank >= 7;
  K.wrapRod(c, T, G0, G1, 1.9);
  for (const z of [G0, G1]) K.ringAt(c, z, 2, T.guardHi, 1);
  // Faceted end caps and inset pins on both faces.
  for (let z = -11; z < G0; z++) {
    const d = Math.abs(z + 8);
    const radius = Math.max(1, cap - (rank % 2 ? d : Math.floor(d / 2)));
    for (let x = -radius; x < radius; x++) for (let y = -2; y < 2; y++) {
      const pin = Math.abs(x + .5) + d < 2;
      c.set(x, y, z, pin ? T.glow : d === 2 ? T.edge : T.guard, pin && bright);
    }
  }
  for (let x = -span; x < span; x++) {
    const d = Math.floor(Math.abs(x + .5));
    const u = d / (span - 1);
    const sweepDir = rank === 3 || rank === 6 ? Math.sign(x + .5) : 1;
    const base = 9 + Math.round(turn * sweepDir * u * u);
    const depth = d < 3 ? 3 : 2;
    for (let y = -depth; y < depth; y++) for (let h = -1; h <= 2; h++) {
      const jewel = d + Math.abs(h) <= 1;
      c.set(x, y, base + h, jewel ? T.glow : h === 2 || u > .85 ? T.guardHi : T.guard, jewel && bright);
    }
  }
  const width = prof([0, heel], [.30, waist], [.63, belly], [1, .55]);
  const bend = t => rank === 7 ? 2 * Math.sin(t * Math.PI * 3) : tip * t * t;
  sweep(c, {
    z0: B0, z1: end, bend, right: width,
    left: t => rank === 8 && t < .65 ? width(t) + (Math.floor(t * 36) % 6) * .48 : width(t),
    thick: (t, u) => t > .83 || (rank >= 3 && u < .24 && t < .66) ? 2 : 4,
    paint: ({ x, y, z, t, u, ed, side }) => {
      if (ed < .95) return J(T.edge, x, y, z, 7, .02);
      if (rank >= 3 && u < .24 && t < .66) {
        if (bright && z % 6 !== 0) return { c: T.glow, g: true };
        return rank === 5 && z % 8 < 5 ? 0x56e5ff : T.dark;
      }
      return J(shade(T.blade, side < 0 ? .76 : 1.06), x, y, z, 9, .035);
    },
  });
  return c.done();
}

/** Orc: one slab of iron, a straight back, a deep belly and the point clipped off the spine. No guard at all. */
function orcDagger(K) {
  const T = K.THEMES.orc;
  const c = K.ctx();
  spiralGrip(K, c, G0, G1, 2.1, T.wrap, T.wrapLo, null);
  K.ringAt(c, G0, 2.1, T.wrapHi, 1);
  K.ringAt(c, G1, 2.1, T.wrapHi, 2);
  K.rod(c, G0 - 2, G0 - 1, 1.5, (x, y, z) => J(T.dark, x, y, z, 301, 0.05));
  const z0 = G1 + 1;
  const z1 = 47;
  const clip = (t) => (t > 0.7 ? ((t - 0.7) / 0.3) ** 1.4 : 0);
  sweep(c, {
    z0, z1,
    bend: (t) => 4.5 * clip(t),
    left: (t) => 2.6 * (1 - clip(t)) + 0.2,
    right: (t) => (t < 0.05 ? 3 : 3.2 + 4.6 * Math.sin(Math.PI * t ** 0.85) ** 0.8) * (1 - clip(t) * 0.9) + 0.3,
    thick: 4,
    paint: (p) => {
      if (p.side > 0 && p.ed < 1.4) return J(T.edge, p.x, p.y, p.z, 302, 0.03);
      if (p.side < 0 && p.ed < 1) return J(T.dark, p.x, p.y, p.z, 303, 0.04);
      if (hash3(p.x, p.y, p.z, 304) < 0.05) return 0x7a4a2c;
      return J(shade(T.blade, 0.86 + vnoise(p.x * 0.4, p.y, p.z * 0.25, 305) * 0.3), p.x, p.y, p.z, 306, 0.03);
    },
  });
  // Notches hacked out of the edge.
  for (let z = z0 + 5; z < z1 - 8; z++) {
    const h = hash3(z, 3, 0, 307);
    if (h > 0.17) continue;
    let x = 14;
    while (x > 0 && !c.has(x, 0, z)) x--;
    for (let y = -3; y <= 2; y++) { c.clear(x, y, z); if (h < 0.07) c.clear(x - 1, y, z); }
  }
  return c.done();
}

// Sweep a tapered horn, feather or spur in the plane of the blade.
function spur(c, [x0, z0], [cx, cz], [x1, z1], radius, root, mid, tip) {
  const length = Math.hypot(cx - x0, cz - z0) + Math.hypot(x1 - cx, z1 - cz);
  const path = curve(t => [
    lerp(lerp(x0, cx, t), lerp(cx, x1, t), t), 0,
    lerp(lerp(z0, cz, t), lerp(cz, z1, t), t),
  ], length);
  tube(c, path, t => lerp(radius, 0.96, t ** 1.5),
    (t, d) => t > 0.74 ? tip : t < 0.22 || d > 0.92 ? root : mid);
}

// A raised setting on both faces. Anchor each tier into the collar beneath it.
function bezel(c, cx, cz, rx, rz, rim, recess, stone, lit) {
  for (let x = cx - rx; x < cx + rx; x++) for (let z = cz - rz; z < cz + rz; z++) {
    const d = Math.abs(x + 0.5 - cx) / rx + Math.abs(z + 0.5 - cz) / rz;
    if (d > 1) continue;
    const h = d < 0.5 ? 5 : 4;
    const col = d > 0.72 ? rim : d > 0.5 ? recess : shade(stone, z >= cz ? 1.22 : 0.88);
    for (let y = -h; y < h; y++) c.set(x, y, z, col, lit && d <= 0.5);
  }
}

// Short overlapping tufts stay attached even at the dagger's small scale.
function ruff(c, z, radius, length, colors, seed) {
  for (let i = 0; i < 14; i++) {
    const angle = i * Math.PI / 7;
    const reach = length * (0.58 + 0.45 * hash3(i, 0, 0, seed));
    const path = curve(t => {
      const r = radius - 1 + reach * t;
      return [r * Math.cos(angle), r * Math.sin(angle), z + 1 - t * t * 2];
    }, reach + 2);
    tube(c, path, t => 1.45 - 0.42 * t, t => colors[Math.floor(3.99 * t)]);
  }
}

function binding(K, c, metal, cord) {
  for (const z of [G0, G1 - 1]) K.rod(c, z, z + 1, 2.65, (x, y, h) => h === z ? shade(metal, 0.63) : metal);
  for (let z = G0 + 2; z < G1 - 1; z++) {
    const a = (z - G0) * Math.PI / 4;
    for (const side of [-1, 1]) c.set(side * Math.cos(a) * 2, side * Math.sin(a) * 2, z, cord);
  }
}

/** Budge Dragon: the ridged tip of one horn in a collar of green scale, an ember-green vein winding up it. */
function budgeDagger(K) {
  const T = K.THEMES.budge;
  const c = K.ctx();
  spiralGrip(K, c, G0, G1, 2, T.wrap, T.wrapLo, T.guard);
  K.ball(c, 0, 0, G0 - 2, 2.8, (x, y, z) => J(T.guardHi, x, y, z, 310, 0.04), false, 0.8);
  tube(c, curve((t) => [0, 0, G0 - 4 - t * 4], 4), (t) => lerp(1.4, 0.4, t), (t, d, x, y, z) => J(BUDGE.claw, x, y, z, 311, 0.03));
  K.rod(c, G1 + 1, B0, 3.6, (x, y, z) => scaleCol(BUDGE.scaleLo, BUDGE.scale, BUDGE.scaleHi, x + 4, y + 4, z, 2, 312));
  K.ringAt(c, G1 + 1, 3.6, T.guard, 3);
  // Two horn nubs sweep up off the collar, like the dragon's own.
  for (const d of [-1, 1]) horn(c, curve((t) => [d * (3 + t * 5), 0, B0 - 1 + t * t * 6], 9), 1.7, 0.5, HORN, { ridges: 2, seed: 313 });
  const path = (t) => -5 * t ** 2;
  horn(c, curve((t) => [path(t), 0, B0 + t * 36], 38), 3.5, 0.5, HORN, { ridges: 7, seed: 314 });
  for (let z = B0 + 3; z <= B0 + 27; z++) {
    const t = (z - B0) / 36;
    const r = lerp(3.5, 0.5, t ** 0.9) - 0.5;
    const a = z * 0.5;
    const x = Math.floor(path(t) + Math.cos(a) * r);
    const y = Math.floor(Math.sin(a) * r);
    if (c.has(x, y, z)) c.set(x, y, z, T.glow, true);
  }
  seam(c, z => path((z - B0) / 36), 15, 39, T.glow, 7);
  // A ridged emerald brow between two swept horns.
  for (const s of [-1, 1]) {
    spur(c, [s * 2, 12], [s * 8, 13], [s * 9, 22], 2.3, BUDGE.scaleLo, BUDGE.scaleHi, BUDGE.claw);
    spur(c, [s * 1, 10], [s * 5, 8], [s * 7, 9], 1.7, BUDGE.scale, BUDGE.scaleHi, T.guardHi);
  }
  bezel(c, 0, 13, 4, 5, T.guard, BUDGE.scaleLo, T.glow, true);
  binding(K, c, T.guard, BUDGE.scaleHi);
  return c.done();
}

/** Darksycle Dragon: a small sickle of scythe horn honed on the inside, runes down the flat, a gloom core at the guard. */
function duskDagger(K) {
  const c = K.ctx();
  scaleGrip(K, c, G0, G1, 2, [DARK.scaleLo, DARK.scale, DARK.scaleHi], DARK.trim);
  tube(c, curve((t) => [t * t * 4, 0, G0 - 1 - t * 6], 7), (t) => lerp(2.2, 0.5, t), (t, d, x, y, z) => J(t > 0.7 ? DARK.edge : DARK.bladeDark, x, y, z, 320, 0.03));
  // Wing points either side of the core.
  for (const d of [-1, 1]) tube(c, curve((t) => [d * (2 + t * 5.5), 0, G1 + 2.5 - t * t * 2.5], 7), (t) => lerp(1.8, 0.5, t), (t, dd, x, y, z) => J(t > 0.75 ? DARK.edge : DARK.trim, x, y, z, 321, 0.04));
  K.orb(c, 0, 0, G1 + 2.5, 3, DARK.glowHi, DARK.glow, 0x7a2ad8);
  pathBlade(c, {
    x0: -2, z0: B0 - 1, a0: -0.25, len: 44, turn: 1.55, side: 1, thick: 4,
    width: (f) => 1 + 6.6 * Math.sin(Math.PI * Math.min(1, f * 1.2 + 0.12)) ** 0.7 * (1 - f * 0.5),
    paint: (p) => {
      if (p.u > 0.81) return J(DARK.edge, p.x, p.y, p.z, 322, 0.02);
      if (p.u < 0.2) return J(DARK.bladeDark, p.x, p.y, p.z, 323, 0.03);
      if ((p.top || p.bot) && p.u > 0.3 && p.u < 0.46 && p.f > 0.08 && p.f < 0.82 && Math.floor(p.f * 26) % 3 !== 2) return { c: DARK.glow, g: true };
      return J(shade(DARK.blade, p.top ? 1.03 : 0.93), p.x, p.y, p.z, 324, 0.03);
    },
  });
  // Chipped hooks on the spine of the sickle.
  for (const [x, z] of [[-2, 20], [-2, 26], [0, 32]]) {
    spur(c, [x, z], [x - 3, z], [x - 4, z - 3], 1.6, DARK.bladeDark, DARK.trim, DARK.glowHi);
  }
  // A pair of hooked bat wings enclosing the gloom core.
  for (const s of [-1, 1]) {
    spur(c, [s * 2, 11], [s * 9, 16], [s * 10, 8], 2.3, DARK.bladeDark, DARK.trim, DARK.edge);
    spur(c, [s * 3, 11], [s * 6, 12], [s * 7, 7], 1.7, DARK.membrane, DARK.membraneHi, DARK.glow);
  }
  bezel(c, 0, 11, 4, 5, DARK.edge, DARK.scaleLo, DARK.glow, true);
  binding(K, c, DARK.trim, DARK.membraneHi);
  return c.done();
}

/** Snow Yeti: one long shard of glacier ice, blue at the heart, lesser shards at its root and a ruff of rime fur. */
function frostDagger(K) {
  const c = K.ctx();
  spiralGrip(K, c, G0, G1, 2, YETI.leather, YETI.leatherLo, YETI.trimLo);
  K.orb(c, 0, 0, G0 - 3, 2.7, YETI.glowHi, YETI.glow, YETI.iceDeep);
  sweep(c, {
    z0: B0 - 1, z1: 50,
    right: prof([0, 2.4], [0.22, 4.6], [0.4, 3.8], [1, 0.3]),
    left: prof([0, 2.2], [0.12, 3.6], [0.5, 3.2], [0.62, 2.2], [1, 0.3]),
    thick: (t) => Math.round(lerp(6, 2, t)),
    paint: (p) => {
      if (p.u < 0.2 && p.t > 0.04 && p.t < 0.72) return { c: p.t < 0.3 ? YETI.glowHi : YETI.glow, g: true };
      if (p.ed < 1) return J(YETI.furWhite, p.x, p.y, p.z, 332, 0.02);
      const facet = p.side > 0 ? (p.u > 0.55 ? YETI.iceHi : YETI.ice) : p.u > 0.5 ? YETI.ice : YETI.iceDeep;
      return J(shade(facet, p.top ? 1.04 : 0.95), p.x, p.y, p.z, 333, 0.025);
    },
  });
  ruff(c, G1 + 1, 2.2, 4.5, [YETI.furLo, YETI.fur, YETI.furHi, YETI.furWhite], 334);
  // A fan of broken ice with a frostheart inside its fur collar.
  for (const s of [-1, 1]) {
    spur(c, [s * 2, 13], [s * 5, 15], [s * 6, 24], 1.8, YETI.iceDeep, YETI.ice, YETI.frost);
    spur(c, [s * 2, 12], [s * 6, 14], [s * 9, 18], 2.3, YETI.iceDeep, YETI.glow, YETI.iceHi);
    crystal(c, [s * 3, 0, 14], [s * 0.35, 0, 1], 13, 1.9, ICE, { seed: 336 });
  }
  bezel(c, 0, 14, 4, 6, YETI.trim, YETI.iceDeep, YETI.glowHi, true);
  binding(K, c, YETI.trim, YETI.leatherHi);
  return c.done();
}

/** Volcanum: a leaf of knapped cinder scale, every flake a scallop in the edge, lava in a crack down the middle. */
function cinderDagger(K) {
  const c = K.ctx();
  scaleGrip(K, c, G0, G1, 2.1, [VOLC.scaleLo, VOLC.scale, VOLC.scaleHi], VOLC.trim);
  K.orb(c, 0, 0, G0 - 3, 2.8, VOLC.glowHi, VOLC.glow, 0xc83a0a);
  K.rod(c, G1 + 1, G1 + 3, 3, (x, y, z) => J(VOLC.scaleHi, x, y, z, 340, 0.05));
  K.rod(c, G1 + 2, G1 + 2, 3.3, VOLC.glow, true);
  const z0 = B0;
  const z1 = 49;
  const flake = (t, s) => (hash3(Math.round(t * (z1 - z0)) >> 1, s, 0, 341) - 0.5) * 1.6;
  const leaf = (t) => 0.5 + 6 * Math.sin(Math.PI * t ** 0.6) ** 0.85;
  sweep(c, {
    z0, z1,
    right: (t) => leaf(t) + (t < 0.92 ? flake(t, 1) : 0),
    left: (t) => leaf(t) * 0.92 + (t < 0.92 ? flake(t, 2) : 0),
    thick: 4,
    paint: (p) => {
      const dx = p.x + 0.5 - p.xc;
      if (p.t > 0.05 && p.t < 0.84 && Math.abs(dx - 1.1 * Math.sin(p.z * 0.45)) < 0.75) return { c: hash3(p.x, p.y, p.z, 342) < 0.3 ? VOLC.glowHi : VOLC.glow, g: true };
      if (p.ed < 0.85 && p.t > 0.22) return { c: VOLC.glow, g: true };
      if (p.ed < 1.5) return J(0x6a6a7a, p.x, p.y, p.z, 343, 0.03);
      const facet = hash3((p.x + (p.z >> 2)) >> 1, 0, p.z >> 2, 344);
      return J(facet < 0.3 ? VOLC.scaleHi : facet < 0.75 ? VOLC.blade : VOLC.scale, p.x, p.y, p.z, 345, 0.03);
    },
  });
  // A miniature pair of Volcanum's wings around the hearth.
  for (const s of [-1, 1]) {
    spur(c, [s * 2, 11], [s * 10, 11], [s * 11, 21], 2.6, VOLC.bladeDark, VOLC.membraneHi, VOLC.claw);
    spur(c, [s * 3, 11], [s * 10, 10], [s * 10, 6], 1.9, VOLC.scaleHi, VOLC.trim, VOLC.glowHi);
    seam(c, z => s * (z - 19) * 0.66, 20, 26, VOLC.glow);
    seam(c, z => s * (z - 30) * 0.53, 31, 37, VOLC.glowHi);
  }
  bezel(c, 0, 13, 5, 6, VOLC.trim, VOLC.bladeDark, VOLC.glow, true);
  binding(K, c, VOLC.trim, VOLC.membraneHi);
  return c.done();
}

/** Varkarn: a short thick tusk through a collar of lapped chitin plate edged in gold, vein crystal in the pommel. */
function tuskDagger(K) {
  const c = K.ctx();
  spiralGrip(K, c, G0, G1, 2.1, VARK.hide, VARK.hideLo, VARK.gold);
  K.rod(c, G0 - 3, G0, 2.1, VARK.goldLo);
  crystal(c, [0, 0, G0 - 4], [0, 0, 1], 5.5, 2.4, { core: 0xfff6d8, mid: VARK.crystalHi, skin: VARK.crystal }, { seed: 350 });
  horn(c, curve((t) => [-10 * t ** 1.7, 0, B0 + 1 + t * 33], 38), 4.6, 0.96, TUSK, { ridges: 6, seed: 351 });
  K.rod(c, G1 + 1, G1 + 2, 4.7, (x, y, z) => J(hash3(x >> 1, y >> 1, 0, 352) < 0.3 ? VARK.plateMid : VARK.plate, x, y, z, 353, 0.04));
  K.ringAt(c, G1 + 1, 4.7, VARK.gold, 3);
  K.rod(c, G1 + 3, B0 + 1, 3.9, (x, y, z) => J(x + y > 1 ? VARK.plateHi : VARK.plateMid, x, y, z, 354, 0.04));
  K.ringAt(c, G1 + 3, 3.9, VARK.goldHi, 4);
  // A ruby eye in each flat of the collar.
  for (const y of [3, -4]) for (const x of [-1, 0]) for (const z of [G1 + 4, G1 + 5]) c.set(x, y, z, z === G1 + 5 ? VARK.eyeHi : VARK.eye, true);
  ruff(c, G1, 2.4, 3.6, [VARK.furLo, VARK.fur, VARK.furHi, VARK.furHi], 355);
  // Gold staples follow the bend of the tusk.
  for (const z of [19, 24, 28]) K.ball(c, -10 * ((z - 13) / 34) ** 1.7, 0, z, 4.2 - (z - 19) * 0.12,
    (x, y, h, d) => d > 0.78 ? VARK.goldHi : VARK.goldLo, false, 0.31);
  // Overlapping cheek plates and two smaller tusks of the same ivory.
  for (const s of [-1, 1]) {
    spur(c, [s * 4, 11], [s * 10, 12], [s * 9, 20], 2.2, VARK.tuskLo, VARK.tusk, VARK.tuskHi);
    for (let i = 0; i < 3; i++) {
      const x = s * (4 - i);
      K.ball(c, x, 0, 11 + i * 2, 3, (a, b, z, d) => d > 0.78 ? VARK.gold : VARK.plateMid, false, 0.8);
    }
  }
  bezel(c, 0, 13, 4, 4, VARK.goldHi, VARK.plateLo, VARK.eye, true);
  binding(K, c, VARK.gold, VARK.hideHi);
  return c.done();
}

/** Morrowgaunt: one tine of antler, a brow tine forking off it to catch a blade, grave-fire in a crack down the beam. */
function tineDagger(K) {
  const c = K.ctx();
  const bronze = (x, y, z) => J(hash3(x, y, z, 360) < 0.22 ? MORROW.verdigris : z % 2 ? MORROW.bronze : MORROW.bronzeHi, x, y, z, 361, 0.04);
  spiralGrip(K, c, G0, G1, 2, MORROW.hide, MORROW.hideHi, MORROW.bronze);
  K.ball(c, 0, 0, G0 - 2, 2.8, bronze, false, 0.8);
  K.ball(c, 0, 0, G0 - 4.6, 1.3, MORROW.fire, true);
  K.rod(c, G1 + 1, B0 - 1, 3, bronze);
  K.ringAt(c, B0, 3.2, MORROW.boneLo, 5);
  const beam = (t) => 1.5 * Math.sin(Math.PI * t) - 4.5 * t ** 2;
  horn(c, curve((t) => [beam(t), 0, B0 + t * 37], 40), 3, 0.5, ANTLER, { ridges: 5, seed: 362 });
  horn(c, curve((t) => [1.5 + t * 8.5, 0, B0 + 3 + t * 4 + t * t * 9], 17), 2.1, 0.96, ANTLER, { ridges: 3, seed: 363 });
  // Moss where the antler meets the bronze.
  c.each((x, y, z, col, g) => {
    if (!g && z >= B0 && z <= B0 + 9 && hash3(x, y, z, 364) < 0.2 - (z - B0) * 0.018) c.set(x, y, z, hash3(x, y, z, 365) < 0.4 ? MORROW.mossHi : MORROW.moss);
  });
  seam(c, (z) => beam((z - B0) / 37) + Math.sin(z * 0.7) * 0.7, B0 + 5, B0 + 29, MORROW.fire, 7);
  // Staggered tines branch out of the bronze socket.
  horn(c, curve(t => [-2 - 7 * t, 0, 13 + 8 * t * t], 12), 2.2, 0.65, ANTLER, { ridges: 3, seed: 366 });
  horn(c, curve(t => [5 + 7 * t, 0, 18 + 3 * t + 3 * t * t], 10), 1.6, 0.65, ANTLER, { ridges: 2, seed: 367 });
  for (const s of [-1, 1]) spur(c, [s * 2, 11], [s * 5, 9], [s * 6, 6], 1.7, MORROW.bronze, MORROW.verdigris, MORROW.mossHi);
  bezel(c, 0, 12, 4, 5, MORROW.bronzeHi, MORROW.verdigris, MORROW.fire, true);
  binding(K, c, MORROW.bronze, MORROW.mossHi);
  return c.done();
}

/** Bellwarden: the last two joints of a walking leg, coral red to a bone-white point, a bell for a pommel. */
function legDagger(K) {
  const c = K.ctx();
  spiralGrip(K, c, G0, G1, 2, BELL.rope, BELL.ropeLo, BELL.verdi);
  // The bell, mouth away from the hand, sea-green light inside it.
  for (let k = 0; k <= 6; k++) K.rod(c, G0 - 1 - k, G0 - 1 - k, 1.5 + k * 0.36, (x, y, z) => J(k === 6 ? BELL.bronzeHi : k % 3 === 1 ? BELL.verdiLo : BELL.verdi, x, y, z, 370, 0.04));
  K.ball(c, 0, 0, G0 - 8.4, 1.3, BELL.glow, true);
  K.rod(c, G1 + 1, B0, 3.3, (x, y, z) => (hash3(x, y, z, 371) < 0.2 ? BELL.barnacle : J(z === G1 + 1 || z === B0 ? BELL.verdiHi : BELL.verdi, x, y, z, 372, 0.04)));
  const shell = (x, y, z) => {
    const h = hash3(x >> 1, y >> 1, z >> 1, 373);
    return J(h < 0.12 ? BELL.coralLo : y > 0 ? BELL.coralMid : BELL.coral, x, y, z, 374, 0.04);
  };
  tube(c, curve((t) => [0.5 * t, 0, B0 + 1 + t * 15], 17), (t) => 2.3 + 1.7 * Math.sin(Math.PI * (0.12 + 0.88 * t)) ** 0.8, (t, d, x, y, z) => shell(x, y, z));
  tube(c, curve((t) => [1 + 7 * t ** 1.5, 0, B0 + 18 + t * 21], 24), (t) => lerp(2.9, 0.45, t ** 0.8), (t, d, x, y, z) => (t > 0.62 ? J(BELL.boneHi, x, y, z, 375, 0.02) : t > 0.5 ? J(BELL.bone, x, y, z, 376, 0.03) : shell(x, y, z)));
  K.ball(c, 0.8, 0, B0 + 17.5, 2.7, (x, y, z) => J(BELL.bone, x, y, z, 377, 0.03));
  // Bone spurs along the inside of the last joint.
  for (const t of [0.14, 0.3, 0.45]) {
    const x = 1 + 7 * t ** 1.5 + lerp(2.9, 0.45, t ** 0.8) - 0.5;
    tube(c, curve((s) => [x + s * 3, 0, B0 + 18 + t * 21 + s * 1.5], 4), (s) => lerp(1.25, 0.95, s), (s, d, xx, y, z) => J(BELL.boneHi, xx, y, z, 378, 0.02));
  }
  // A sea-bronze claw cradles the first red joint.
  for (const s of [-1, 1]) {
    spur(c, [s * 2, 11], [s * 10, 12], [s * 7, 20], 2.3, BELL.bronzeLo, BELL.verdiHi, BELL.boneHi);
    K.ball(c, s * 5, 0, 12, 2, BELL.bronzeHi);
  }
  for (const z of [17, 23]) K.ringAt(c, z, z === 17 ? 4 : 3.6, BELL.coralHi, 2);
  bezel(c, 0, 12, 4, 4, BELL.bronzeHi, BELL.verdiLo, BELL.glow, true);
  binding(K, c, BELL.bronzeHi, BELL.verdi);
  return c.done();
}

/** Velthra: one blackthorn, needle-straight and red at the root, growing out of a crimson bloom with sap at its heart. */
function thornDagger(K) {
  const c = K.ctx();
  K.rod(c, G0, G1, 2, (x, y, z) => {
    const briar = (((Math.floor(z * 0.6 + Math.atan2(y + 0.5, x + 0.5)) % 4) + 4) % 4) === 0;
    return J(briar ? VEL.leaf : hash3(x, y, z >> 1, 380) < 0.4 ? VEL.barkLo : VEL.bark, x, y, z, 381, 0.05);
  });
  K.ball(c, 0, 0, G0 - 2.5, 2.7, (x, y, z, d) => J(d > 0.7 ? VEL.petal : VEL.petalLo, x, y, z, 382, 0.04));
  K.ball(c, 0, 0, G0 - 5.2, 1.1, VEL.sap, true);
  // Sepals under the bloom.
  for (let a = 0; a < 5; a++) {
    const ang = (a / 5) * Math.PI * 2;
    tube(c, curve((t) => [Math.cos(ang) * (2 + t * 4), Math.sin(ang) * (2 + t * 4), G1 + 1 - t * 1.5], 5), (t) => lerp(1.2, 0.94, t), (t, d, x, y, z) => J(t > 0.6 ? VEL.leafHi : VEL.leaf, x, y, z, 383, 0.04));
  }
  // The bloom: five petals round three, pale at the lip.
  const petal = (x, y, z, d) => J(d > 0.78 ? VEL.petalLip : d > 0.5 ? VEL.petalHi : VEL.petal, x, y, z, 384, 0.04);
  for (let a = 0; a < 5; a++) {
    const ang = (a / 5) * Math.PI * 2 + 0.3;
    K.ball(c, Math.cos(ang) * 3.7, Math.sin(ang) * 3.7, G1 + 2.6, 2.8, petal, false, 0.7);
  }
  for (let a = 0; a < 3; a++) {
    const ang = (a / 3) * Math.PI * 2 + 1.1;
    K.ball(c, Math.cos(ang) * 1.9, Math.sin(ang) * 1.9, G1 + 4.3, 2.2, (x, y, z, d) => J(d > 0.7 ? VEL.petalHi : VEL.petalLo, x, y, z, 385, 0.04), false, 0.8);
  }
  K.rod(c, G1 + 5, G1 + 6, 2.2, VEL.sap, true);
  tube(c, curve((t) => [0, 0, G1 + 5 + t * 37], 40), (t) => lerp(3, 1, t ** 0.85), (t, d, x, y, z) => {
    if (t < 0.13) return J(VEL.rose, x, y, z, 386, 0.03);
    if (t < 0.2) return J(VEL.roseLo, x, y, z, 387, 0.03);
    if (t > 0.92) return J(VEL.roseHi, x, y, z, 388, 0.02);
    return J(x + y >= 0 ? VEL.thornHi : VEL.thorn, x, y, z, 389, 0.03);
  });
  // Two prickles hooking back off the root.
  for (const [d, z] of [[1, G1 + 12], [-1, G1 + 16]]) {
    tube(c, curve((t) => [d * (1 + t * 4.2), 0, z + t * 1.5 - t * t * 3.5], 6), (t) => lerp(1.3, 0.35, t), (t, dd, x, y, zz) => J(t > 0.6 ? VEL.roseHi : VEL.thornHi, x, y, zz, 390, 0.03));
  }
  // Long hooked sepals behind the rose and a vein of luminous sap.
  for (const s of [-1, 1]) {
    spur(c, [s * 3, 10], [s * 11, 11], [s * 9, 19], 2.1, VEL.leafLo, VEL.leafHi, VEL.rose);
    spur(c, [s * 1, 12], [s * 5, 17], [s * 5, 21], 2, VEL.petalLo, VEL.petal, VEL.petalLip);
  }
  for (const s of [-1, 1]) K.ball(c, 0, s * 5, 12, 2.3, (x, y, z, d) => d < 0.7 ? VEL.sapHi : VEL.petalLo, true);
  seam(c, z => 0.8 * Math.sin(z * 0.35), 17, 46, VEL.roseHi, 6);
  binding(K, c, VEL.barkSilver, VEL.rose);
  return c.done();
}

/** Skyrend: a flight feather hardened to a blade, barred slate and white, talon gold on the trailing edge. */
function quillDagger(K) {
  const c = K.ctx();
  // The bare quill for a grip, verdigris at its root, tempest hide bound round the middle.
  K.rod(c, G0, G1, 1.9, (x, y, z) => {
    if (z >= G0 + 3 && z <= G1 - 2) return J(Math.floor(z * 0.5 + Math.atan2(y + 0.5, x + 0.5) * 1.3) & 1 ? SKY.fur : SKY.furLo, x, y, z, 400, 0.05);
    return J(z < G0 + 2 ? SKY.verdigris : SKY.copper, x, y, z, 401, 0.04);
  });
  K.ringAt(c, G0 + 2, 1.9, SKY.copperHi, 1);
  K.ringAt(c, G1 - 1, 1.9, SKY.copperHi, 2);
  eyeGem(c, [0, 0, G0 - 3], 2.8, SKY.eye, SKY.pad, SKY.copper);
  const z0 = G1 + 1;
  const z1 = 50;
  const bend = (t) => -3.5 * t ** 2;
  const splits = [z0 + 17, z0 + 28];
  sweep(c, {
    z0, z1, bend,
    right: prof([0, 0.9], [0.1, 1.2], [0.22, 5.4], [0.5, 7], [0.8, 5.4], [0.94, 2.6], [1, 0.4]),
    left: prof([0, 0.9], [0.1, 1.1], [0.22, 2.2], [0.6, 2.8], [0.9, 1.6], [1, 0.3]),
    thick: (t, u) => (u < 0.22 ? 4 : 2),
    paint: (p) => {
      const dx = Math.abs(p.x + 0.5 - p.xc);
      if (dx < 1) return J(p.t < 0.2 ? SKY.copper : mix(SKY.copper, SKY.gold, Math.min(1, (p.t - 0.2) * 2)), p.x, p.y, p.z, 402, 0.03);
      // Barbs run out from the shaft and up toward the point; the vane has split along two of them.
      const k = p.z - Math.round(dx * 0.9);
      if (p.side > 0 && p.u > 0.34 && splits.includes(k)) return null;
      if (p.side > 0 && p.ed < 1.2) return J(SKY.goldHi, p.x, p.y, p.z, 403, 0.02);
      const bar = (((k % 10) + 10) % 10) < 3;
      return J(bar ? SKY.white : k & 1 ? SKY.slate : SKY.slateMid, p.x, p.y, p.z, 404, 0.03);
    },
  });
  seam(c, (z) => bend((z - z0) / (z1 - z0)), z0 + 8, z1 - 8, SKY.bolt, 3);
  ruff(c, G1 + 1, 1.8, 3, [SKY.cloud, SKY.cloudHi, SKY.white, SKY.whiteHi], 405);
  // Two short flight feathers at each side of the storm eye.
  for (const s of [-1, 1]) {
    spur(c, [0, 10], [s * 7, 12], [s * 10, 20], 2.25, SKY.slateLo, SKY.slateHi, SKY.whiteHi);
    spur(c, [0, 9], [s * 6, 9], [s * 9, 13], 1.8, SKY.copper, SKY.gold, SKY.goldHi);
  }
  bezel(c, 0, 12, 4, 4, SKY.gold, SKY.slateLo, SKY.bolt, true);
  binding(K, c, SKY.copperHi, SKY.verdigris);
  return c.done();
}

/** Quagmaw: one great yellowed gator tooth rooted in a gum of moss-slick hide, lesser teeth beside it, marsh gas in the root. */
function fangDagger(K) {
  const c = K.ctx();
  spiralGrip(K, c, G0, G1, 2.1, QUAG.peatMid, QUAG.reed, null);
  K.ball(c, 0, 0, G0 - 2, 2.8, (x, y, z) => J(hash3(x, y, z, 410) < 0.3 ? QUAG.peatHi : QUAG.peat, x, y, z, 411, 0.05), false, 0.85);
  K.ringAt(c, G0, 2.2, QUAG.reedHi, 1);
  const tooth = (t, d, x, y, z) => {
    if (t > 0.86) return J(QUAG.toothHi, x, y, z, 412, 0.02);
    const stain = hash3(x, y, 0, 413) < 0.22;
    return J(t < 0.12 ? QUAG.toothLo : stain ? shade(QUAG.tooth, 0.86) : QUAG.tooth, x, y, z, 414, 0.03);
  };
  tube(c, curve((t) => [-3 * t ** 2, 0, G1 + 5 + t * 37], 39), (t) => lerp(4.3, 0.5, t ** 0.75), tooth);
  for (const d of [-1, 1]) tube(c, curve((t) => [d * (4 + t * 2.4), 0, G1 + 4 + t * (d > 0 ? 9 : 7)], 9), (t) => lerp(1.7, 0.4, t), tooth);
  K.ball(c, 0, 0, G1 + 3.5, 5.2, (x, y, z) => scaleCol(QUAG.hideLo, QUAG.hide, QUAG.slick, x + 8, y + 8, z, 3, 415), false, 0.6);
  K.ringAt(c, G1 + 1, 2.7, QUAG.reedHi, 2);
  for (const s of [-1, 1]) K.ball(c, 0, s * 3.9, G1 + 3.5, 1.9, (x, y, z, d) => (d < 0.5 ? QUAG.wispHi : QUAG.wisp), true);
  for (const s of [-1, 1]) {
    spur(c, [s * 2, 18], [s * 6, 22], [s * 5, 26], 1.9, QUAG.toothLo, QUAG.tooth, QUAG.toothHi);
  }
  // A split lower jaw and nesting rows of short crocodile teeth.
  for (const s of [-1, 1]) {
    spur(c, [s * 2, 10], [s * 9, 11], [s * 9, 16], 2.4, QUAG.hideLo, QUAG.slick, QUAG.toothHi);
    spur(c, [s * 4, 11], [s * 6, 10], [s * 7, 7], 1.7, QUAG.moss, QUAG.tooth, QUAG.toothHi);
  }
  for (const y of [-5, 5]) eyeGem(c, [0, y, 12], 3.4, QUAG.wisp, QUAG.pupil, QUAG.brass);
  binding(K, c, QUAG.reedHi, QUAG.moss);
  return c.done();
}

/** Grimthresh: one blade of a pair of sheep shears, a rusted triangle honed pale, a coal in a wicker knot for a pommel. */
function shearDagger(K) {
  const c = K.ctx();
  K.wrapRod(c, K.THEMES.grim, G0, G1, 2, GRIM.twine, GRIM.twineLo);
  const cz = G0 - 3.5;
  K.orb(c, 0, 0, cz, 2.4, GRIM.flameCore, GRIM.flameHi, GRIM.ember);
  K.ball(c, 0, 0, cz, 3.5, (x, y, z, d) => (d > 0.7 && ((x + z + 40) % 3 === 0 || (x - z + 40) % 3 === 0 || (y + z + 40) % 3 === 0) ? J(GRIM.wicker, x, y, z, 420, 0.06) : null));
  const z0 = G1 + 2;
  const z1 = 49;
  sweep(c, {
    z0, z1,
    left: (t) => (t > 0.9 ? 0.3 + 1.9 * (1 - (t - 0.9) / 0.1) : 2.2),
    right: (t) => (t < 0.05 ? 2.6 : 0.4 + 9.2 * (1 - t) ** 1.15),
    thick: 4,
    paint: (p) => {
      if (p.side > 0 && p.ed < 1.9) return J(p.ed < 1 ? GRIM.edge : GRIM.ironHi, p.x, p.y, p.z, 421, 0.02);
      if (p.side < 0 && p.ed < 1) return J(GRIM.ironLo, p.x, p.y, p.z, 422, 0.04);
      const n = vnoise(p.x * 0.32, p.y * 0.5, p.z * 0.3, 423);
      return J(n > 0.62 ? GRIM.rustHi : n > 0.52 ? GRIM.rust : n < 0.3 ? GRIM.ironMid : GRIM.iron, p.x, p.y, p.z, 424, 0.04);
    },
  });
  // The pivot the other blade swung on.
  for (let x = 1; x <= 4; x++) for (let z = z0 + 5; z <= z0 + 8; z++) {
    const d = Math.hypot(x - 2.5, z - z0 - 6.5);
    if (d > 1.9) continue;
    for (const y of [2, -3]) c.set(x, y, z, d < 0.9 ? GRIM.ironLo : GRIM.ironHi);
  }
  ruff(c, G1 + 1, 2.2, 3.5, [GRIM.strawLo, GRIM.straw, GRIM.strawHi, GRIM.strawPale], 425);
  K.ringAt(c, G1 + 1, 2.2, GRIM.twineHi, 3);
  // The iron finger bow of the shears, wrapped in straw at its shoulder.
  tube(c, curve(t => [-1 - 7 * Math.sin(Math.PI * t), 0, 13 - 19 * t], 30), 1.4,
    (t, d) => t < 0.2 ? GRIM.strawHi : d > 0.68 ? GRIM.ironHi : GRIM.ironLo);
  for (let i = 0; i < 3; i++) {
    spur(c, [-1, 10], [-5, 12 + i], [-8 + 2 * i, 13 + 3 * i], 1.4, GRIM.wicker, GRIM.straw, GRIM.strawPale);
  }
  bezel(c, 3, z0 + 7, 3, 3, GRIM.ironHi, GRIM.ironLo, GRIM.ember, true);
  seam(c, () => -1, 20, 38, GRIM.emberLo, 5);
  return c.done();
}

/** Sobekar: one hooked thumb claw, short and thick, in a knuckle of spine bone with a fin of his sail down its back. */
function gaffDagger(K) {
  const c = K.ctx();
  K.rod(c, G0, G1, 2.1, (x, y, z) => slateHide(x, y, z, 470));
  K.ringAt(c, G0, 2.1, SOBEK.boneHi, 1);
  K.ringAt(c, G1, 2.1, SOBEK.boneHi, 2);
  // Pommel: a knob of black scute and a small fang.
  K.ball(c, 0, 0, G0 - 2, 2.9, (x, y, z) => scute(x, y, z, 471), false, 0.85);
  tube(c, curve((t) => [-t * 1.5, 0, G0 - 4 - t * 5], 6), (t) => lerp(1.5, 0.96, t), (t, d, x, y, z) => J(t > 0.6 ? SOBEK.toothHi : SOBEK.tooth, x, y, z, 472, 0.02));
  // The knuckle the claw grew from.
  K.ball(c, 0, 0, G1 + 3.5, 4.8, (x, y, z) => spineBone(x, y, z, 473), false, 0.75, 0.8);
  for (const y of [3, -4]) for (const x of [-1, 0]) c.set(x, y, G1 + 3, SOBEK.eye, true);
  // The claw: straight and heavy for most of its length, then it comes round to a gaff point.
  const path = (t) => [-1.5 + 10 * t ** 3.2 + Math.sin(t * Math.PI) * -2.2, 0, G1 + 5 + t * 37];
  const rad = (t) => lerp(4.9, 0.96, t ** 0.9);
  tube(c, curve(path, 42), rad, (t, d, x, y, z) => {
    if (t > 0.88) return J(SOBEK.clawHi, x, y, z, 474, 0.03);
    if (t < 0.1) return J(SOBEK.boneLo, x, y, z, 475, 0.04);
    const p = path(t);
    // Pale along the inside of the hook, growth rings across the back.
    if (x + 0.5 > p[0] + rad(t) * 0.45) return J(SOBEK.clawHi, x, y, z, 476, 0.03);
    return J(Math.floor(t * 18) % 5 === 0 ? SOBEK.clawLo : SOBEK.claw, x, y, z, 477, 0.035);
  }, false, 0.55);
  // A fin of sail down the back of the claw: bone spines and the membrane between, barred in blue.
  sailFin(c, {
    base: (s) => { const t = 0.08 + s * 0.44; const p = path(t); return [p[0] - rad(t) + 1.2, 0, p[2]]; },
    up: [-1, 0, 0.12], h: (s) => 2.5 + 4.8 * Math.sin(Math.PI * (0.12 + s * 0.88)) ** 0.8, n: 4, len: 17, thick: [0, -1, 0], spots: false, over: 0.6, r: 0.9, seed: 479,
  });
  // Teal crest feathers bound at the guard.
  ruff(c, G1 + 1, 2.2, 3.2, [SOBEK.crestLo, SOBEK.crest, SOBEK.crest, SOBEK.crestHi], 478);
  K.ringAt(c, G1 + 1, 2.2, SOBEK.boneHi, 3);
  binding(K, c, SOBEK.boneHi, SOBEK.band);
  return c.done();
}

/** Grandiose: a kris of nacre, the blade a ripple running out to the point, coral claws for a guard and a pearl below. */
function krisDagger(K) {
  const c = K.ctx();
  scaleGrip(K, c, G0, G1, 2, [TIDE.scaleLo, TIDE.scale, TIDE.scaleHi], TIDE.silver);
  K.ball(c, 0, 0, G0 - 1.5, 2.5, (x, y, z) => J(TIDE.silver, x, y, z, 430, 0.04), false, 0.6);
  K.orb(c, 0, 0, G0 - 4, 2.4, 0xffffff, TIDE.pearl, TIDE.glowHi);
  const z0 = G1 + 3;
  const z1 = 50;
  const w = (t) => 0.5 + 3.9 * (1 - t ** 1.5);
  sweep(c, {
    z0, z1,
    bend: (t) => 3.6 * Math.sin(t * Math.PI * 4.5) * (1 - t * 0.7),
    right: (t) => w(t) + (t < 0.12 ? 3 * (1 - t / 0.12) : 0),
    left: w,
    thick: 4,
    paint: (p) => {
      const dx = Math.abs(p.x + 0.5 - p.xc);
      if (p.ed < 1.1) return J(TIDE.silverHi, p.x, p.y, p.z, 431, 0.02);
      if (dx < 0.9 && p.t > 0.1 && p.t < 0.8) return { c: p.z % 4 === 0 ? TIDE.glowHi : TIDE.glow, g: true };
      return J([TIDE.nacre, TIDE.nacreHi, TIDE.nacreLo][((p.z >> 1) + (p.side > 0 ? 1 : 0)) % 3], p.x, p.y, p.z, 432, 0.02);
    },
  });
  // The guard: a long claw and a short one, as a kris has.
  K.rod(c, G1 + 1, G1 + 3, 2.8, (x, y, z) => J(TIDE.coral, x, y, z, 433, 0.04));
  horn(c, curve((t) => [2 + t * 8, 0, G1 + 2 + t * t * 7], 12), 1.9, 0.45, CORAL, { ridges: 3, seed: 434 });
  horn(c, curve((t) => [-2 - t * 4.5, 0, G1 + 2 + t * t * 3.5], 7), 1.7, 0.45, CORAL, { ridges: 2, seed: 435 });
  // Branches of coral grow around a pearl at the hilt.
  for (const s of [-1, 1]) {
    spur(c, [s * 3, 11], [s * 10, 10], [s * 12, 14], 1.8, TIDE.coralLo, TIDE.coral, TIDE.coralHi);
    spur(c, [s * 5, 11], [s * 8, 9], [s * 7, 6], 1.65, TIDE.coralLo, TIDE.coralHi, TIDE.pearl);
  }
  K.ball(c, 0, 0, 12, 4.2, TIDE.silver);
  for (const y of [-3.5, 3.5]) K.orb(c, 0, y, 12, 2.7, 0xffffff, TIDE.pearl, TIDE.glow);
  binding(K, c, TIDE.silver, TIDE.glow);
  return c.done();
}

/** Bengal Tiger: two claws bound side by side into one forked blade, striped hide and a tuft of white fur. */
function clawsDagger(K) {
  const c = K.ctx();
  const stripe = (x, y, z) => J((((z + Math.round(Math.atan2(y + 0.5, x + 0.5) * 1.5)) % 4) + 4) % 4 < 2 ? TIGER.orange : TIGER.black, x, y, z, 440, 0.04);
  K.rod(c, G0, G1, 2.1, stripe);
  K.ball(c, 0, 0, G0 - 2, 2.7, (x, y, z) => J(TIGER.black, x, y, z, 441, 0.05), false, 0.8);
  K.ringAt(c, G0, 2.2, TIGER.blackHi, 1);
  const claw = (t, d, x, y, z) => {
    if (t > 0.86) return J(0xffffff, x, y, z, 442, 0.02);
    if (t < 0.1) return J(TIGER.clawLo, x, y, z, 443, 0.04);
    return J(Math.floor(t * 14) % 4 === 0 ? shade(TIGER.claw, 0.9) : TIGER.claw, x, y, z, 444, 0.03);
  };
  for (const [x0, len, hook] of [[-3, 34, 8], [3, 28, 11]]) tube(c, curve((t) => [x0 + hook * t ** 2, 0, G1 + 4 + t * len], len + 4), (t) => lerp(3.2, 1.1, t ** 0.8), claw, false, 0.7);
  K.ball(c, 0, 0, G1 + 3.5, 5.2, stripe, false, 0.62, 0.62);
  ruff(c, G1 + 1, 2.6, 4, TIGER.fur, 445);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const z = 16 + i * 3;
      K.ball(c, s * 3 + i * 0.35, 0, z, 3.1 - i * 0.22, i === 1 ? TIGER.orange : TIGER.blackHi, false, 0.38);
    }
  }
  // Twin striped knuckles above a white whisker fan.
  for (const s of [-1, 1]) {
    spur(c, [s * 3, 10], [s * 8, 10], [s * 10, 14], 2, TIGER.blackHi, TIGER.fur[0], TIGER.fur[3]);
    K.ball(c, s * 3, 0, 13, 3.4, stripe, false, 1.15);
    bezel(c, s * 3, 13, 2, 3, TIGER.black, TIGER.orange, TIGER.orangeHi, false);
  }
  binding(K, c, TIGER.clawLo, TIGER.orangeHi);
  return c.done();
}

/** Battle Raptor: the killing claw, ground bright along the inside of the hook, with a bone ring for a finger. */
function killingClaw(K) {
  const c = K.ctx();
  K.rod(c, G0, G1, 2.1, (x, y, z) => {
    const h = hash3(x >> 1, y >> 1, z >> 1, 450);
    return J(h < 0.36 ? RAPTOR.olive : h < 0.7 ? RAPTOR.oliveLo : RAPTOR.tan, x, y, z, 451, 0.03);
  });
  K.ringAt(c, G0, 2.1, RAPTOR.scuteHi, 1);
  K.ringAt(c, G1, 2.1, RAPTOR.scuteHi, 2);
  for (let a = 0; a < 40; a++) {
    const ang = (a / 40) * Math.PI * 2;
    K.ball(c, Math.cos(ang) * 3.7, 0, G0 - 5.4 + Math.sin(ang) * 3.7, 1.3, (x, y, z) => J(RAPTOR.claw, x, y, z, 452, 0.03));
  }
  K.rod(c, G0 - 2, G0, 2.2, RAPTOR.scuteHi);
  const R = 25;
  const zc = G1 + 4;
  tube(c, curve((t) => [R * (1 - Math.cos(t * 1.45)) - 0.5, 0, zc + R * Math.sin(t * 1.45)], 40), (t) => lerp(3.8, 0.45, t ** 0.85), (t, d, x, y, z) => {
    if (t > 0.9) return J(RAPTOR.clawHi, x, y, z, 453, 0.02);
    if (t < 0.12) return J(RAPTOR.clawLo, x, y, z, 454, 0.04);
    const inner = Math.hypot(x + 0.5 - (R - 0.5), z + 0.5 - zc) < R - lerp(3.8, 0.45, t ** 0.85) * 0.3;
    return J(inner ? RAPTOR.clawHi : Math.floor(t * 16) % 4 === 0 ? shade(RAPTOR.claw, 0.88) : RAPTOR.claw, x, y, z, 455, 0.03);
  }, false, 0.6);
  K.rod(c, G1 + 1, G1 + 3, 3.1, (x, y, z) => J((x + z) & 1 ? RAPTOR.scute : RAPTOR.scuteHi, x, y, z, 456, 0.04));
  for (const y of [3, -4]) for (const x of [-1, 0]) c.set(x, y, G1 + 2, RAPTOR.eye, true);
  // A row of olive scutes follows the outside of the sickle.
  for (let i = 0; i < 4; i++) {
    const x = R * (1 - Math.cos(i * 0.21)) - 2;
    const z = zc + i * 5;
    spur(c, [x, z], [x - 4, z], [x - 6 + i, z - 3], 2 - i * 0.2, RAPTOR.oliveLo, RAPTOR.olive, RAPTOR.clawHi);
  }
  for (const y of [-3, 3]) eyeGem(c, [0, y, 13], 3.4, RAPTOR.eye, RAPTOR.oliveLo, RAPTOR.scuteHi);
  binding(K, c, RAPTOR.scuteHi, RAPTOR.tan);
  return c.done();
}

/** Pirate: a straight, narrow dirk under a small ribbed shell of gold, a red tassel knotted to the pommel. */
function dirkDagger(K) {
  const c = K.ctx();
  K.wrapRod(c, PIRATE, G0, G1, 1.9);
  K.ringAt(c, G0, 1.9, PIRATE.guard, 1);
  K.ringAt(c, G1, 1.9, PIRATE.guard, 2);
  K.ball(c, 0, 0, G0 - 2.5, 2.6, (x, y, z, d) => J(d > 0.7 ? PIRATE.guardHi : PIRATE.guard, x, y, z, 460, 0.04));
  for (let k = 0; k < 7; k++) {
    const x = 2 + Math.round(k * 0.5);
    c.set(x, 0, G0 - 3 - k, k % 3 === 2 ? PIRATE.redHi : PIRATE.red);
    c.set(x - 1, 0, G0 - 3 - k, PIRATE.red);
    if (k > 3) c.set(x + 1, 0, G0 - 3 - k, PIRATE.red);
  }
  // The shell, cupped over the hand.
  for (let y = -5; y < 5; y++)
    for (let x = -4; x < 8; x++) {
      const r = Math.hypot((x + 0.5 - 1.5) / 6, (y + 0.5) / 4.6);
      if (r > 1) continue;
      const rib = Math.floor((Math.atan2(y + 0.5, x - 1) + Math.PI) * 2.6) % 2 === 0;
      const z = G1 + 3 - Math.round(2.2 * r ** 1.6);
      for (let k = 0; k < 2; k++) c.set(x, y, z - k, J(r > 0.84 ? PIRATE.guardHi : rib ? PIRATE.guard : shade(PIRATE.guard, 0.8), x, y, z, 461, 0.04));
    }
  // A knuckle bow from the shell to the pommel, as on the crew's cutlasses.
  tube(c, curve((t) => [3 + 3.8 * Math.sin(Math.PI * t) ** 0.8, 0, lerp(G1 + 2, G0 - 2, t)], 22), 0.95, (t, d, x, y, z) => J(Math.floor(t * 22) % 5 === 0 ? PIRATE.guardHi : PIRATE.guard, x, y, z, 462, 0.04));
  K.blade(c, PIRATE, { z0: G1 + 4, z1: 51, w0: 6, tip: 0.6, fuller: 'groove', fz: [0.05, 0.6] });
  // Gilded ribs radiate from the ruby on the shell.
  for (const d of [-1, 1]) for (let i = 0; i < 3; i++) {
    const x = d * (10 - 2 * i);
    spur(c, [0, 11], [x * 0.7, 9 + i * 2], [x, 11 + i * 3], 1.55, PIRATE.guard, PIRATE.guardHi, PIRATE.guard);
  }
  bezel(c, 0, 11, 4, 4, PIRATE.guardHi, PIRATE.wrapLo, PIRATE.redHi, false);
  // Gold wire laid into the fuller.
  for (let z = 16; z < 34; z++) for (const y of [-1, 0]) {
    if (c.has(0, y, z)) c.set(0, y, z, z % 5 ? PIRATE.guard : PIRATE.guardHi);
  }
  return c.done();
}

/** Cursed Pirate: a cutlass snapped off short and jammed into the end of a bone, green fire along the break. */
function shivDagger(K) {
  const c = K.ctx();
  const bone = (x, y, z) => J(hash3(x, y, z >> 2, 470) < 0.2 ? CURSED.boneLo : CURSED.bone, x, y, z, 471, 0.04);
  K.rod(c, G0, G1, 1.9, bone);
  for (const d of [-1, 1]) K.ball(c, d * 2, 0, G0 - 1.5, 2.6, bone);
  K.ball(c, 0, 0, G1 + 1.5, 3.3, bone, false, 0.8);
  K.ringAt(c, G1 - 2, 1.9, CURSED.gold, 1);
  const z0 = G1 + 3;
  // The break runs up toward the edge and leaves a point there.
  const snap = (x) => 36 + (x + 5) * 0.9 + (hash3(x, 0, 0, 472) - 0.5) * 3;
  sweep(c, {
    z0, z1: 48,
    bend: (t) => -2.5 * t * t,
    right: () => 4.8,
    left: () => 3.6,
    thick: 4,
    paint: (p) => {
      const top = snap(p.x);
      if (p.z > top) return null;
      if (p.z > top - 1.3) return { c: CURSED.glow, g: true };
      if (p.side > 0 && p.ed < 1.2) return J(CURSED.edge, p.x, p.y, p.z, 473, 0.03);
      const dx = p.x + 0.5 - p.xc;
      if (Math.abs(dx + 1.2) < 0.8 && p.z % 3 !== 0 && p.z < top - 5) return { c: shade(CURSED.glow, 0.8), g: true };
      const n = vnoise(p.x * 0.4, p.y, p.z * 0.3, 474);
      if (p.side > 0 && n > 0.6) return J(CURSED.blood, p.x, p.y, p.z, 475, 0.05);
      return J(n < 0.34 ? CURSED.rustLo : CURSED.rust, p.x, p.y, p.z, 476, 0.05);
    },
  });
  // Broken crossbones behind a skull with two green eye sockets.
  for (const s of [-1, 1]) {
    spur(c, [0, 11], [s * 4, 13], [s * 8, 16], 1.9, CURSED.boneLo, CURSED.bone, CURSED.boneHi);
    spur(c, [0, 12], [s * 4, 10], [s * 7, 8], 1.6, CURSED.boneLo, CURSED.bone, CURSED.boneHi);
    K.ball(c, s * 7, 0, 15, 1.9, CURSED.bone);
  }
  for (const y of [-3, 3]) {
    K.ball(c, 0, y, 12, 4.1, CURSED.boneHi, false, 1, 0.56);
    K.ball(c, 0, y, 9, 2.7, CURSED.boneLo, false, 1, 0.75);
  }
  for (const y of [-5, 5]) for (const s of [-1, 1]) K.ball(c, s * 2, y, 12, 1.5, CURSED.glow, true);
  binding(K, c, CURSED.gold, CURSED.blood);
  return c.done();
}

/** Sand Spine Worm: one slim horn-tusk in an iron-grey socket, on a grip ringed like the worm, its maw for a pommel. */
function spineDagger(K) {
  const c = K.ctx();
  for (let z = G0; z <= G1; z++) {
    const k = (z - G0) % 4;
    K.rod(c, z, z, 1.9 + [0.15, 0.75, 0.75, 0.15][k], (x, y, zz) => J(k === 0 ? WORM.brown : hash3(x >> 1, y >> 1, zz, 480) < 0.3 ? WORM.tanHi : WORM.tan, x, y, zz, 481, 0.04));
  }
  K.ball(c, 0, 0, G0 - 2.5, 3.1, (x, y, z) => J(hash3(x >> 1, y >> 1, z >> 1, 482) < 0.3 ? WORM.brown : WORM.tan, x, y, z, 483, 0.04));
  K.rod(c, G0 - 6, G0 - 5, 1.7, WORM.throat);
  for (let a = 0; a < 6; a++) c.set(Math.round(Math.cos(a * 1.047) * 2.1 - 0.5), Math.round(Math.sin(a * 1.047) * 2.1 - 0.5), G0 - 6, WORM.fang);
  tube(c, curve((t) => [2.6 * Math.sin(Math.PI * t) - 5 * t * t, 0, G1 + 5 + t * 38], 40), (t) => lerp(3.8, 1, t ** 0.9), (t, d, x, y, z) => J(t > 0.9 ? WORM.pale : Math.floor(t * 11) & 1 ? WORM.brown : d > 0.75 ? WORM.tanHi : WORM.tan, x, y, z, 484, 0.03));
  K.rod(c, G1 + 1, G1 + 4, 3.3, (x, y, z) => J(z === G1 + 4 ? WORM.socketHi : WORM.socket, x, y, z, 485, 0.05));
  // The worm's plated maw flares into alternating paired teeth.
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) {
    const a = s * (8 - 1.5 * i);
    spur(c, [0, 10 + i * 3], [a, 10 + i * 3], [a, 15 + i * 4], 2.1, WORM.brown, WORM.tanHi, WORM.fang);
  }
  bezel(c, 0, 12, 4, 4, WORM.socketHi, WORM.brown, WORM.throat, false);
  return c.done();
}

/** Desert Scorpion: the sting itself, a curved barb growing out of the swollen gland, on three segments of the tail. */
function stingDagger(K) {
  const c = K.ctx();
  for (let z = G0; z <= G1; z++) {
    const k = (z - G0) % 5;
    K.rod(c, z, z, 1.8 + [0.1, 0.6, 0.85, 0.6, 0.1][k], (x, y, zz) => J(k === 0 ? SCORP.seam : y > 0 ? SCORP.chitinHi : SCORP.chitin, x, y, zz, 490, 0.04));
  }
  K.ball(c, 0, 0, G0 - 2, 2.6, (x, y, z) => J(SCORP.seam, x, y, z, 491, 0.05));
  const barb = (t) => [12 * t ** 1.8, 0, G1 + 10 + 30 * t - 6 * t * t];
  tube(c, curve(barb, 36), (t) => lerp(3.2, 1, t ** 0.85), (t, d, x, y, z) => J(t > 0.72 ? SCORP.barbTip : t > 0.4 ? SCORP.barb : SCORP.seam, x, y, z, 492, 0.03));
  K.ball(c, 0, 0, G1 + 6.5, 4.8, (x, y, z, d) => J(d > 0.8 && y > 0 ? SCORP.chitinHi : z > G1 + 8 ? SCORP.gland : SCORP.chitin, x, y, z, 493, 0.04), false, 1.25, 0.85);
  K.ringAt(c, G1 + 1, 2.4, SCORP.seam, 3);
  // A bead of venom at the point.
  const [tx, , tz] = barb(0.985);
  K.ball(c, tx, 0, tz, 1.2, SCORP.venom, true);
  // Opposed pincers surround a translucent venom sac.
  for (const s of [-1, 1]) {
    spur(c, [s * 2, 12], [s * 13, 13], [s * 8, 23], 2.5, SCORP.seam, SCORP.chitinHi, SCORP.barbTip);
    spur(c, [s * 7, 16], [s * 5, 16], [s * 5, 20], 1.7, SCORP.chitin, SCORP.chitinHi, SCORP.barb);
  }
  bezel(c, 0, 15, 4, 6, SCORP.chitinHi, SCORP.seam, SCORP.venom, true);
  seam(c, z => 12 * ((z - 18) / 26) ** 1.8, 19, 35, SCORP.venom, 5);
  return c.done();
}

/** Demon Knight: a jagged spike of black plate, barbed down one edge, a red crack along the flat, two horns for a guard. */
function hellDagger(K) {
  const c = K.ctx();
  const plate = (x, y, z) => J(DEMON.plate[Math.floor(hash3(x >> 1, y, z >> 1, 500) * 5)], x, y, z, 501, 0.03);
  K.wrapRod(c, K.THEMES.iron, G0, G1, 2, DEMON.leather, DEMON.leatherLo);
  K.ringAt(c, G0, 2, DEMON.steelHi, 1);
  K.ringAt(c, G1, 2, DEMON.steelHi, 2);
  K.ball(c, 0, 0, G0 - 2, 2.7, plate);
  tube(c, curve((t) => [0, 0, G0 - 3 - t * 5], 5), (t) => lerp(1.6, 0.4, t), (t, d, x, y, z) => (t > 0.7 ? DEMON.spikeTip : plate(x, y, z)));
  for (const y of [2, -3]) for (const x of [-1, 0]) c.set(x, y, G0 - 2, DEMON.glow, true);
  K.rod(c, G1 + 1, G1 + 3, 3, plate);
  const SPIKE = { root: DEMON.plate[1], body: DEMON.plateHi, tip: DEMON.spikeTip };
  for (const d of [-1, 1]) horn(c, curve((t) => [d * (2.5 + t * 6), 0, G1 + 2 + t * t * 6], 10), 2, 0.5, SPIKE, { ridges: 2, seed: 502 });
  sweep(c, {
    z0: G1 + 4, z1: 50,
    right: (t) => 0.5 + 4.4 * (1 - t) ** 0.85,
    left: (t) => 0.4 + 3 * (1 - t) ** 0.9,
    thick: 4,
    paint: (p) => {
      const dx = p.x + 0.5 - p.xc;
      if (p.t > 0.04 && p.t < 0.86 && Math.abs(dx - 0.9 * Math.sin(p.z * 0.55)) < 0.7) return { c: hash3(p.x, p.y, p.z, 503) < 0.35 ? DEMON.glowMid : DEMON.glow, g: true };
      if (p.ed < 1) return J(DEMON.edge, p.x, p.y, p.z, 504, 0.03);
      return plate(p.x, p.y, p.z);
    },
  });
  // Barbs raked back toward the hand.
  for (const t of [0.16, 0.36, 0.56]) {
    const ex = 4.4 * (1 - t) ** 0.85;
    const ez = G1 + 4 + t * 38;
    tube(c, curve((s) => [ex + s * 4.6, 0, ez + 1 - s * s * 4.5], 7), (s) => lerp(1.7, 0.6, s), (s, d, x, y, z) => (s > 0.6 ? J(DEMON.spikeTip, x, y, z, 505, 0.03) : plate(x, y, z)), false, 0.8);
  }
  return c.done();
}

/** Keep Warden: one straight blade, half black iron edged in ember and half white steel marked in blue, on a turned guard. */
function wardenDagger(K) {
  const c = K.ctx();
  const gold = (x, y, z) => J(WARDEN.gold, x, y, z, 510, 0.04);
  K.wrapRod(c, K.THEMES.iron, G0, G1, 1.9, WARDEN.wrap, WARDEN.wrapLo);
  K.ringAt(c, G0, 1.9, WARDEN.goldHi, 1);
  K.ringAt(c, G1, 1.9, WARDEN.goldHi, 2);
  K.ball(c, 0, 0, G0 - 2.5, 2.9, (x, y, z) => (x === 0 || x === -1 ? gold(x, y, z) : J(x < 0 ? WARDEN.night : WARDEN.day, x, y, z, 511, 0.03)));
  // One quillon turns to the point and the other to the pommel.
  K.rod(c, G1 + 1, G1 + 3, 2.8, gold);
  for (const d of [-1, 1]) {
    tube(c, curve((t) => [d * (2 + t * 6.5), 0, G1 + 2 - d * t * t * 6], 10), (t) => lerp(1.8, 1, t), (t, dd, x, y, z) => gold(x, y, z));
    K.ball(c, d * 8.5 - 0.5, 0, G1 + 2 - d * 6, 1.8, (x, y, z) => J(d < 0 ? WARDEN.nightHi : WARDEN.day, x, y, z, 512, 0.03));
  }
  const w = (t) => (t < 0.6 ? 3.6 : 0.4 + 3.2 * (1 - (t - 0.6) / 0.4) ** 0.9);
  const z0 = G1 + 4;
  sweep(c, {
    z0, z1: 50, right: w, left: w, thick: 4,
    paint: (p) => {
      const night = p.x + 0.5 < p.xc;
      if (p.ed < 1.1) return night ? { c: WARDEN.ember, g: true } : J(WARDEN.rune, p.x, p.y, p.z, 513, 0.02);
      return J(shade(night ? WARDEN.night : WARDEN.day, p.top ? 1.04 : 0.94), p.x, p.y, p.z, 514, 0.03);
    },
  });
  // A cross on the white half and an ember on the black, on both flats.
  for (const y of [1, -2]) {
    for (let z = z0 + 3; z <= z0 + 8; z++) c.set(1, y, z, WARDEN.rune, true);
    for (const x of [0, 2]) c.set(x, y, z0 + 6, WARDEN.rune, true);
    for (const [x, z] of [[-2, z0 + 4], [-3, z0 + 5], [-2, z0 + 5], [-2, z0 + 6]]) c.set(x, y, z, WARDEN.ember, true);
  }
  return c.done();
}

/** Tyrant Rex: one grey toe claw, thick at the root, lashed with striped hide to a knuckle of bone. */
function toeclawDagger(K) {
  const c = K.ctx();
  const hide = (x, y, z) => {
    const f = (((z + Math.round(Math.atan2(y + 0.5, x + 0.5) * 2)) % 5) + 5) % 5;
    return f === 0 ? J(REX.red, x, y, z, 520, 0.05) : J(hash3(x, y, z >> 1, 521) < 0.6 ? REX.grn : REX.grnLo, x, y, z, 522, 0.05);
  };
  const bone = (x, y, z) => J(hash3(x >> 1, y >> 1, z >> 1, 523) < 0.15 ? REX.boneLo : REX.bone, x, y, z, 524, 0.04);
  K.rod(c, G0, G1, 2.1, hide);
  K.ringAt(c, G0, 2.1, REX.bone, 1);
  K.ringAt(c, G1, 2.1, REX.bone, 2);
  K.ball(c, 0, 0, G0 - 2.5, 2.9, bone);
  tube(c, curve((t) => [8 * t ** 1.9, 0, G1 + 4 + t * 39], 42), (t) => lerp(4.6, 0.6, t ** 0.8), (t, d, x, y, z) => {
    if (t > 0.88) return J(REX.clawTip, x, y, z, 525, 0.02);
    const tone = t < 0.25 ? mix(REX.clawLo, REX.claw, t / 0.25) : REX.claw;
    return J(Math.floor(t * 12) % 4 === 0 ? shade(tone, 0.82) : d > 0.78 ? shade(tone, 1.08) : tone, x, y, z, 526, 0.035);
  }, false, 0.72);
  for (const d of [-1, 1]) K.ball(c, d * 3, 0, G1 + 2.5, 3.3, bone);
  // The lashing round the root of the claw.
  for (const z of [G1 + 6, G1 + 7, G1 + 9, G1 + 10]) K.rod(c, z, z, 4.9, (x, y, zz) => (Math.abs(y + 0.5) < 3.6 ? hide(x, y, zz) : null));
  // A serrated jaw of bone against the broad grey claw.
  for (let i = 0; i < 4; i++) {
    const a = i * 0.95;
    spur(c, [a - 1, 16 + i * 5], [a - 6, 17 + i * 5], [a - 9 + i, 13 + i * 5], 2.1 - i * 0.2, REX.clawLo, REX.boneLo, REX.bone);
  }
  for (const s of [-1, 1]) spur(c, [s * 2, 10], [s * 9, 12], [s * 9, 7], 2.4, REX.boneLo, REX.bone, REX.clawTip);
  bezel(c, 0, 11, 4, 4, REX.bone, REX.grnLo, REX.red, false);
  binding(K, c, REX.boneLo, REX.red);
  return c.done();
}

/** Holy Knight: a slim white blade with a rune lit down the flat, a gold cross for a guard and another for a pommel. */
function mercyDagger(K) {
  const c = K.ctx();
  const gold = (x, y, z) => J(HOLY.gold, x, y, z, 530, 0.04);
  K.wrapRod(c, K.THEMES.iron, G0, G1, 1.9, 0xe8e4d8, HOLY.goldLo);
  K.ringAt(c, G0, 1.9, HOLY.goldHi, 1);
  K.ringAt(c, G1, 1.9, HOLY.goldHi, 2);
  // The pommel cross.
  for (let y = -1; y <= 0; y++) {
    for (let z = G0 - 8; z <= G0 - 1; z++) for (const x of [-1, 0]) c.set(x, y, z, gold(x, y, z));
    for (let x = -3; x <= 2; x++) for (const z of [G0 - 5, G0 - 4]) c.set(x, y, z, gold(x, y, z));
    for (const x of [-1, 0]) for (const z of [G0 - 5, G0 - 4]) c.set(x, y, z, HOLY.glowMid, true);
  }
  // The guard: a straight bar flared at each end, a cross lit in the middle of it.
  const gz = G1 + 2;
  for (let x = -9; x < 9; x++) {
    const u = Math.abs(x + 0.5) / 9;
    const hz = u > 0.78 ? 2 : 1;
    const hy = u < 0.3 ? 2 : 1;
    for (let z = gz - hz + 1; z <= gz + hz; z++) for (let y = -hy; y < hy; y++) c.set(x, y, z, J(u > 0.78 ? HOLY.goldHi : HOLY.gold, x, y, z, 531, 0.04));
  }
  for (const y of [2, -3]) {
    for (let z = gz - 1; z <= gz + 2; z++) for (const x of [-1, 0]) c.set(x, y, z, HOLY.glowMid, true);
    for (let x = -2; x <= 1; x++) c.set(x, y, gz + 1, HOLY.glowHi, true);
  }
  const w = (t) => 0.4 + 2.6 * (1 - t ** 2.2);
  sweep(c, {
    z0: G1 + 5, z1: 52, right: w, left: w, thick: 4,
    paint: (p) => {
      const dx = Math.abs(p.x + 0.5 - p.xc);
      if (dx < 0.6 && p.t > 0.06 && p.t < 0.8 && p.z % 6 < 4) return { c: HOLY.glowMid, g: true };
      if (p.ed < 1) return J(0xffffff, p.x, p.y, p.z, 532, 0.01);
      return J(shade(HOLY.plate[0], p.side < 0 ? 0.92 : 1.03), p.x, p.y, p.z, 533, 0.02);
    },
  });
  return c.done();
}

const SCULPTS = {
  orcdagger: orcDagger,
  budgedagger: budgeDagger,
  darkdagger: duskDagger,
  yetidagger: frostDagger,
  volcdagger: cinderDagger,
  varkdagger: tuskDagger,
  morrowdagger: tineDagger,
  belldagger: legDagger,
  velthdagger: thornDagger,
  skyrdagger: quillDagger,
  quagdagger: fangDagger,
  grimdagger: shearDagger,
  sobekdagger: gaffDagger,
  cycdagger: cycDagger,
  magmadagger: magmaDagger,
  granddagger: krisDagger,
  tigerdagger: clawsDagger,
  raptordagger: killingClaw,
  piratedagger: dirkDagger,
  curseddagger: shivDagger,
  sandwormdagger: spineDagger,
  scorpiondagger: stingDagger,
  demondagger: hellDagger,
  wardendagger: wardenDagger,
  rexdagger: toeclawDagger,
  holydagger: mercyDagger,
};

/** Held kinds of the monster daggers. */
export const MONSTER_DAGGERS = Object.keys(SCULPTS);

export function monsterDaggers(kit) {
  return Object.fromEntries(Object.entries(SCULPTS).map(([id, sculpt]) => [id, () => sculpt(kit)]));
}
