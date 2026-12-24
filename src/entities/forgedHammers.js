/**
 * The monsters' one-handed hammers. Each head is its own sculpture, in the round, standing at z = 44 on a haft made of
 * the same beast's leavings (BEASTS in forgedBeasts.js, WILDS in forgedWilds.js). None shares an outline with another
 * or with its own two-handed version (tests/monster-weapons.test.js).
 */
import { hash3 } from '../engine/voxel.js';
import { BUDGE } from '../data/budge.js';
import { DARK } from '../data/darksycle.js';
import { YETI } from '../data/yeti.js';
import { VOLC } from '../data/volcanum.js';
import { VARK } from '../data/varkarn.js';
import { MORROW } from '../data/morrowgaunt.js';
import { BELL } from '../data/bellwarden.js';
import { VEL } from '../data/velthra.js';
import { SKY } from '../data/skyrend.js';
import { QUAG } from '../data/quagmaw.js';
import { GRIM } from '../data/grimthresh.js';
import { TIDE } from './weaponsGrand.js';
import { forge, lit, met, tone, blend, lerp, prof, wraps, ring, gem, shard, plume, horn, pelt, flame, eye, poly } from './forgeKit.js';
import { BEASTS, claw, tuft, rose, scales, facets, wrapT, wood } from './forgedBeasts.js';
import { WILDS, TIG, RAP, PIR, CUR, REX, ORC, skull } from './forgedWilds.js';

const Z = 44;
const noise = (x, y, z, s, seed) => hash3(Math.floor(x / s), Math.floor(y / s), Math.floor(z / s), seed);

/** A drum lying across the haft. r(t) runs from the left face to the right; paint(x, angle, k, y, z, end, skin). */
function drum(f, x0, x1, z, r, paint, { sides = 0, flat = 1, cy = 0, turn = 0 } = {}) {
  const R = typeof r === 'function' ? r : () => r;
  let m = 0;
  for (let q = 0; q <= 24; q++) m = Math.max(m, R(q / 24));
  if (sides) m /= Math.cos(Math.PI / sides);
  f.fill(x0, cy - m * flat, z - m, x1, cy + m * flat, z + m, (x, y, q) => {
    if (x < x0 || x > x1) return null;
    const dy = (y - cy) / flat, dz = q - z, ang = Math.atan2(dy, dz) + turn;
    let d = Math.hypot(dy, dz);
    if (sides) { const w = (Math.PI * 2) / sides; d *= Math.cos((((ang + w / 2) % w) + w) % w - w / 2); }
    const rr = R((x - x0) / (x1 - x0));
    return d <= rr ? paint(x, ang, d / rr, y, q, Math.min(x - x0, x1 - x), rr - d) : null;
  });
}
/** A round plate standing out of both cheeks at (x, z). paint(dx, dz, d). */
function boss(f, x, z, r, out, paint) {
  const t = f.top(x, z) + out;
  f.fill(x - r, -t, z - r, x + r, t, z + r, (px, py, pz) => { const d = Math.hypot(px - x, pz - z) / r; return d <= 1 && Math.abs(py) < t - (d > 0.86 ? 0.5 : 0) ? paint(px - x, pz - z, d) : null; });
}
/** The haft, its binding, rings and pommel; then the head. */
export const hammer = (b, head, { neck = 34, grip = 12.6, K = 2.1 } = {}) => () => {
  const f = forge({ K, x: 40, y: 17, z: [-18, 88] });
  f.lathe(-7, neck + 4, 2.05, b.haft);
  f.lathe(-5, grip, (z) => 2.3 + Math.sin(((z + 5) / (grip + 5)) * Math.PI) * 0.3, b.wrap);
  ring(f, -5, 2.2, b.ring); ring(f, grip + 0.4, 2.2, b.ring); ring(f, neck - 8, 2.05, b.ring, { w: 0.9 });
  b.pommel(f, -6, 0.95);
  head(f, b);
  return f.done();
};
/** Studs round a drum at x. */
const studs = (f, x, r, n, c, size = 0.9, z = Z) => { for (let i = 0; i < n; i++) { const a = ((i + 0.5) / n) * Math.PI * 2; f.orb(x, Math.sin(a) * r, z + Math.cos(a) * r, size, size, size, c); } };
/** Rock or slag, broken into flat faces, with bright cracks where `crack` is given. */
const broken = (lo, mid, hi, s = 4, seed = 1) => (x, y, z) => {
  const a = noise(x + y * 0.4, y, z - x * 0.3, s, seed), b = noise(x, y, z, 0.9, seed + 1);
  return tone(a > 0.7 ? hi : a > 0.3 ? mid : lo, 0.92 + b * 0.16);
};
/** Distance to the nearest of a set of wandering cracks. */
const cracks = (x, z, k = 1) => Math.min(Math.abs(Math.sin(x * 0.27 * k + Math.sin(z * 0.5) * 0.9) * 3.4), Math.abs(Math.sin(z * 0.3 * k + Math.sin(x * 0.42 + 1) * 1.1) * 3.2));

/* ---------------------------------- hides of their own ---------------------------------- */

const SAND = { lo: 0x7a5c38, mid: 0xb89464, hi: 0xdcc090, pale: 0xf2e2ba, gum: 0x9a4438, gumLo: 0x4e1a18, tooth: 0xfaf0d2, hide: 0x6e4a2a };
const STING = { lo: 0x5e3c12, mid: 0xa8742a, hi: 0xdaa84a, pale: 0xf6dc92, dark: 0x2a1a0c, venom: 0xff7a1a };
const HELL = { lo: 0x120c0e, mid: 0x241a1e, hi: 0x44343a, edge: 0x7a5a5e, fire: 0xff4a10, core: 0xffc850, red: 0xc01808 };
const DAY = { white: 0xe8ecee, whiteLo: 0xb4bcc4, black: 0x1e1f28, blackHi: 0x3e4050, gold: 0xc8983a, goldHi: 0xf4cf72, goldLo: 0x7c5a1c, blue: 0x4ab0ff, blueHi: 0xc8ecff };
const smith = (c, hi, lo) => (f, z, s = 1) => { f.orb(0, 0, z - 1.6 * s, 2.9 * s, 2.9 * s, 2.5 * s, (dx, dy, dz) => met(Math.abs(dz) < 0.18 ? lo : dz > 0.3 ? hi : c)); f.orb(0, 0, z - 4 * s, 1.3 * s, 1.3 * s, 1 * s, met(hi)); };
const SANDY = { ring: SAND.hi, haft: wood(0x7a5a34), wrap: wraps.cross(0x9a7244, 0x4a3018, SAND.pale, 4.6), pommel(f, z, s = 1) { f.orb(0, 0, z - 1, 2.6 * s, 2.6 * s, 2.2 * s, SAND.mid); claw(f, [[0, 0, z - 2], [0.6, 0, z - 5], [3, 0, z - 7]], 1.7 * s, SAND.lo, SAND.hi, SAND.pale, 4); } };
const STINGER = { ring: STING.pale, haft: (z) => { const k = wrapT(z, 5.4); return k < 0.7 ? STING.dark : tone(STING.mid, 0.82 + k * 0.08); }, wrap: (z, ang) => { const k = wrapT(z + Math.abs(ang) * 0.5, 3.6); return k < 0.6 ? STING.dark : tone(k > 2.8 ? STING.hi : STING.mid, 0.9 + k * 0.05); }, pommel(f, z, s = 1) { f.orb(0, 0, z - 1.4, 2.7 * s, 2.7 * s, 2.4 * s, (dx, dy, dz) => (dz < -0.5 ? STING.dark : STING.hi)); claw(f, [[0, 0, z - 3], [-0.6, 0, z - 5.6], [-3, 0, z - 7]], 1.4 * s, STING.dark, STING.mid, STING.pale); } };
const DEMON = { ring: 0x8a4a3a, haft: (z, ang) => (cracks(z * 1.6, ang * 5) < 0.3 ? lit(HELL.fire) : tone(HELL.mid, 0.9 + noise(z, ang * 2, 0, 1.6, 4) * 0.3)), wrap: wraps.wind(0x7a1c14, 0x2a0a08, 2.6), pommel(f, z, s = 1) { f.orb(0, 0, z - 1.6, 2.9 * s, 2.9 * s, 2.5 * s, (dx, dy, dz) => (Math.abs(dz) < 0.2 ? lit(HELL.fire) : HELL.hi)); for (const k of [-1, 1]) claw(f, [[k * 1.4, 0, z - 3], [k * 3.4, 0, z - 4.6], [k * 2.4, 0, z - 7]], 1 * s, HELL.lo, HELL.hi, HELL.edge); } };
const WARDEN = { ring: DAY.gold, haft: (z) => met(wrapT(z, 6) < 0.6 ? DAY.goldLo : 0xb8c0c8), wrap: (z, ang) => (wrapT(z / 5 + ang / (Math.PI * 2), 1) < 0.5 ? DAY.black : DAY.white), pommel(f, z, s = 1) { f.orb(0, 0, z - 1.6, 2.9 * s, 2.9 * s, 2.7 * s, (dx, dy, dz) => (Math.abs(dx) < 0.16 ? met(DAY.goldHi) : dx < 0 ? DAY.black : DAY.white)); } };
const HOLY = { ring: DAY.goldHi, haft: (z, ang) => { const k = wrapT(z, 3); return k < 0.8 ? met(DAY.goldHi) : tone(0x8a6236, 0.9 + Math.sin(ang * 4) * 0.08); }, wrap: wraps.wind(0x6a4a2a, 0xd8b45c, 3.2), pommel: smith(DAY.gold, DAY.goldHi, DAY.goldLo) };
/** What the desert, the demon and the keep's knights bind their weapons with. */
export const HIDES = { sandworm: SANDY, scorpion: STINGER, demon: DEMON, warden: WARDEN, holy: HOLY };
export { SAND, STING, HELL, DAY };
const CROSS = [[0.13, 0.9], [0.62, 0.13]];
/** A cross in the unit square, its bar a little above the middle. */
const cross = (x, z) => (Math.abs(x) < CROSS[0][0] && Math.abs(z) < CROSS[0][1]) || (Math.abs(x) < CROSS[1][0] && Math.abs(z - 0.26) < CROSS[1][1]);

/* ---------------------------------------- the heads --------------------------------------- */

export const FORGED_HAMMERS = {
  // Horn War Hammer: a scale-banded head, a great tusk of budge horn sweeping up off each side, a spike on the crown.
  budgemaul: hammer(BEASTS.budge, (f) => {
    drum(f, -12, 12, Z, prof([0, 7.6], [0.1, 9.2], [0.5, 8.4], [0.9, 9.2], [1, 7.6]), (x, ang, k, y, z, e, d) => {
      if (e < 1.6) return k > 0.7 ? BUDGE.hornDark : k > 0.62 ? BUDGE.scaleLo : tone(BUDGE.horn, 0.9 + wrapT(k * 5, 1) * 0.16);
      if (e < 4) return d < 1 ? (e < 2.2 || e > 3.5 ? BUDGE.bellyDark : BUDGE.belly) : BUDGE.scale;
      return scales(ang * 8.6, x + 40, BUDGE.scaleLo, BUDGE.scale, BUDGE.scaleHi, 2.8);
    });
    for (const k of [-1, 1]) {
      f.tube([[k * 10, 0, Z - 2], [k * 19, 0, Z - 5], [k * 25, 0, Z + 3], [k * 23, 0, Z + 15]], [4.6, 0.4], horn(BUDGE.hornDark, BUDGE.horn, BUDGE.tooth, 11));
      claw(f, [[k * 6, 0, Z + 8], [k * 9, 0, Z + 12], [k * 8.4, 0, Z + 17]], 1.7, BUDGE.hornDark, BUDGE.horn, BUDGE.tooth, 4);
    }
    claw(f, [[0, 0, Z + 7], [0.4, 0, Z + 16], [-2.4, 0, Z + 25]], 3.4, BUDGE.hornDark, BUDGE.horn, BUDGE.tooth, 8);
    eye(f, 0, Z, 3.4, BUDGE.eye, { h: 9.6, rim: BUDGE.bellyDark });
    BEASTS.budge.collar(f, 28, 35);
  }),

  // Duskbreaker: an eight-sided face of dusk bone, a gloom core humming in the middle, twin blade-spikes behind.
  darkhammer: hammer(BEASTS.dark, (f) => {
    drum(f, -19, -5, Z, prof([0, 8], [0.08, 9.4], [0.3, 9.4], [0.44, 7], [1, 7]), (x, ang, k, y, z, e, d) => {
      const g = wrapT(ang + Math.PI / 8, Math.PI / 4) / (Math.PI / 4);
      if (x < -18.2) return k > 0.86 ? DARK.edge : k > 0.76 ? DARK.trim : k < 0.34 ? DARK.trim : tone(DARK.blade, 0.95 + noise(0, y, z, 2, 3) * 0.1);
      if (x < -14) return g < 0.07 || g > 0.93 ? DARK.edge : tone(DARK.blade, 0.86 + g * 0.16);
      return g < 0.08 || g > 0.92 ? DARK.trim : scales(ang * 7, x + 40, DARK.scaleLo, DARK.scale, DARK.scaleHi, 2.2);
    }, { sides: 8 });
    f.orb(0, 0, Z, 8.4, 7.6, 9.4, (dx, dy, dz, x, y, z) => scales(z, x + y * 0.5, DARK.scaleLo, DARK.scale, DARK.scaleHi, 2.4));
    const edge = BEASTS.dark.skin({ cut: -1 });
    f.blade({ path: [[3, Z + 5], [14, Z + 12], [25, Z + 11], [33, Z + 1]], l: prof([0, 4], [0.4, 4.4], [1, 0]), r: prof([0, 3], [0.4, 2.8], [1, 0]), h: 2.2, bevel: 3 }, (p) => edge({ ...p, u: -p.u, side: -p.side }));
    f.blade({ path: [[3, Z - 5], [13, Z - 6], [22, Z - 10], [27, Z - 20]], l: prof([0, 3], [0.4, 3], [1, 0]), r: prof([0, 3], [0.4, 3.4], [1, 0]), h: 2, bevel: 3 }, edge);
    gem(f, 0, Z, 4.2, [0xb040ff, 0xf0c8ff, 0x6a14c0], { rim: DARK.trim, sides: 8 });
    for (const [a, b] of [[-1, 1], [1, 1], [1, -1], [-1, -1]]) for (const y of [-1, 1]) claw(f, [[a * 6, y * 6, Z + b * 6], [a * 4.4, y * 9, Z + b * 4.4], [a * 1.8, y * 10.2, Z + b * 1.8]], 1.1, DARK.scaleHi, DARK.blade, DARK.edge);
    claw(f, [[-2, 0, Z + 8], [-5, 0, Z + 13], [-10, 0, Z + 15]], 1.8, DARK.scaleHi, DARK.blade, DARK.edge);
    BEASTS.dark.collar(f, 28, 35);
  }),

  // Avalanche: a six-sided block of glacier with the frostheart caged in it, bursting into shards behind.
  yetihammer: hammer(BEASTS.yeti, (f) => {
    const ice = [YETI.ice, 0x6ab4e4, 0x9ad4f2, YETI.iceHi];
    drum(f, -19, 8, Z, prof([0, 8.6], [0.07, 10.2], [0.5, 9.4], [1, 9.8]), (x, ang, k, y, z, e, d) => {
      const g = wrapT(ang + Math.PI / 6, Math.PI / 3) / (Math.PI / 3);
      if (x < -18) return k > 0.88 ? 0xffffff : facets(y + 30, z, ice, 7);
      if (g < 0.05 || g > 0.95) return YETI.iceHi;
      return facets(x + 40, ang * 9, ice, 7);
    }, { sides: 6 });
    for (const x of [-12.4, 4]) drum(f, x - 1.6, x + 1.6, Z, 10.6, (px, ang, k, y, z, e, d) => (d > 1.4 ? null : e < 0.5 ? YETI.trimLo : tone(YETI.leatherHi, 0.94 + Math.sin(ang * 9) * 0.08)), { sides: 6 });
    for (const [a, l, r] of [[1.2, 19, 2.4], [0.62, 23, 3], [0.04, 25, 3.5], [-0.5, 21, 2.9], [-1.05, 16, 2.2]]) for (const y of [0, a > 1 || a < -1 ? 0 : 3.2, a > 1 || a < -1 ? 0 : -3.2].slice(0, a > 1 || a < -1 ? 1 : 3)) {
      const q = y ? 0.72 : 1;
      shard(f, [4, y, Z + Math.sin(a) * 4], [4 + Math.cos(a) * l * q, y * 1.6, Z + Math.sin(a) * l * q], r * (y ? 0.8 : 1), [0x5aa8dc, YETI.iceHi, YETI.ice], { glow: false });
    }
    gem(f, -4, Z, 3.7, [0x18b8ff, 0xe0faff, 0x0a6cc8], { rim: YETI.trim, sides: 6 });
    for (const [x, l] of [[-15, 9], [-9, 6], [-5, 8]]) f.tube([[x, 0, Z - 7], [x + 0.4, 0, Z - 9 - l]], [1.8, 0.3], (t) => blend(YETI.ice, 0xffffff, t));
    f.orb(0, 0, 33.4, 6, 6, 3.6, pelt(YETI.fur, YETI.furHi, YETI.furWhite));
    tuft(f, 32, 3.6, 8, [YETI.furHi, YETI.furWhite, YETI.fur], 14);
  }),

  // Caldera: two jaws of basalt round an open hearth, bolted through, with a horn off each shoulder.
  volchammer: hammer(BEASTS.volc, (f) => {
    const rock = broken(VOLC.scaleLo, VOLC.scale, VOLC.scaleHi, 4.4, 5);
    f.orb(0, 0, Z, 9, 7.8, 8, (dx, dy, dz, x, y, z) => { const h = Math.hypot(x, z - Z) + (noise(x, y, z, 1.6, 9) - 0.5) * 3.4; return lit(h < 2.6 ? 0xffe89a : h < 5 ? 0xffa824 : 0xf04a08); }, 2.6);
    for (const k of [-1, 1]) {
      drum(f, k > 0 ? 7 : -21, k > 0 ? 21 : -7, Z, k > 0 ? prof([0, 8.6], [0.3, 10.6], [0.8, 9.8], [1, 8]) : prof([0, 8], [0.2, 9.8], [0.7, 10.6], [1, 8.6]), (x, ang, kk, y, z, e, d) => {
        const out = Math.abs(x) > 20.2, c = out ? cracks(y + 7, z, 1.4) : cracks(x, ang * 9, 1.3);
        if (out && kk < 0.4) return lit(kk < 0.26 ? 0xffa02a : 0xe84408);
        if (c < 0.4) return lit(0xffa02a); if (c < 0.8) return lit(0xe04008);
        return rock(x, y, z);
      }, { sides: 8 });
      claw(f, [[k * 13, 0, Z + 7], [k * 21, 0, Z + 12], [k * 20, 0, Z + 24]], 3.2, 0x5a2410, VOLC.scaleHi, 0x8a8a94, 6);
      for (const y of [-1, 1]) f.tube([[k * 2.9, y * 5, Z + 8], [k * 3.3, y * 8.8, Z + 4], [k * 3.3, y * 8.8, Z - 4], [k * 2.9, y * 5, Z - 8]], 1, VOLC.scaleHi);
    }
    for (const [a, b] of [[Z + 7, Z + 10], [Z - 10, Z - 7]]) f.block(0, 0, (a + b) / 2, 7, 6, 1.9, (x, y, z, e) => (e < 0.5 ? VOLC.trim : rock(x, y, z)), 0.8);
    BEASTS.volc.collar(f, 28, 35);
  }),

  // Colossus Footfall: Varkarn's skull in miniature, domed and gold banded, tusks off the striking face, a fur ruff.
  varkhammer: hammer(BEASTS.vark, (f) => {
    f.orb(3, 0, Z + 1, 15, 9.8, 11, (dx, dy, dz, x, y, z) => {
      if (Math.abs(dy) < 0.09 && dz > 0) return met(VARK.goldHi);
      const b = wrapT(x + dz * dz * 3 + 1, 7);
      if (dx > -0.7 && b < 1.3) return met(b < 0.4 ? VARK.goldLo : VARK.gold);
      return tone(noise(x, y, z, 1.8, 3) > 0.76 ? VARK.plateHi : VARK.plateMid, 0.9 + dz * 0.2 + dy * dy * 0.1);
    }, 2.3);
    f.orb(-11, 0, Z - 1.4, 7.4, 7, 7.4, (dx, dy, dz, x, y, z) => (dx < -0.55 ? tone(VARK.tuskLo, 0.8 + noise(x, y, z, 1.2, 3) * 0.3) : Math.abs(dz + 0.4) < 0.1 ? VARK.plateLo : tone(VARK.plate, 1.2 + dz * 0.15)), 2.4);
    for (const y of [-1, 1]) {
      f.tube([[-11, y * 5.4, Z - 5], [-20, y * 8, Z - 9], [-29, y * 7, Z - 3], [-31, y * 4, Z + 8]], [3.3, 0.4], horn(VARK.tuskLo, VARK.tusk, VARK.tuskHi, 9));
      f.tube([[-9, y * 3, Z + 6], [-12, y * 4.4, Z + 13], [-9, y * 5, Z + 19]], [2, 0.35], horn(VARK.tuskLo, VARK.tusk, VARK.tuskHi, 6));
      for (let i = 0; i < 4; i++) claw(f, [[2 + i * 4, y * 3.4, Z + 10.4 - i * i * 0.5], [4 + i * 4.4, y * 4, Z + 14.6 - i * i * 0.6], [7 + i * 4.8, y * 4, Z + 16.4 - i * i * 0.8]], 1.2, VARK.tuskLo, VARK.tusk, VARK.tuskHi);
    }
    gem(f, -4.4, Z + 1.4, 2.9, [0xd80c28, 0xff7a90, 0x7a0414], { rim: VARK.goldHi });
    f.orb(0, 0, 32.4, 5.4, 5.4, 3, pelt(VARK.furLo, VARK.fur, VARK.furHi));
    tuft(f, 31.4, 3.6, 9, [VARK.fur, VARK.furHi, VARK.furLo], 15);
  }),

  // Barrow Stag Skull: the skull laid across the haft, green fire in the sockets, antlers off the crown.
  morrowhammer: hammer(BEASTS.morrow, (f) => {
    const bone = (x, y, z) => { const c = cracks(x * 1.3 + 5, z * 1.3, 1.2); return c < 0.24 ? MORROW.boneLo : tone(noise(x, y, z, 5, 2) > 0.7 ? MORROW.boneHi : MORROW.bone, 0.93 + noise(x, y, z, 0.9, 3) * 0.13); };
    f.orb(5, 0, Z + 2, 10, 7.6, 9, (dx, dy, dz, x, y, z) => bone(x, y, z));
    f.tube([[2, 0, Z + 1], [-9, 0, Z - 2.4], [-23, 0, Z - 5.4]], (t) => lerp(7.4, 3.5, t ** 0.8), (t, q, x, y, z) => (t > 0.9 && z > Z - 6 ? MORROW.hideLo : Math.abs(y) < 0.4 && z > Z ? MORROW.boneLo : bone(x, y, z)), { flat: 0.86 });
    f.tube([[8, 0, Z - 5], [-3, 0, Z - 9.4], [-17, 0, Z - 11]], [3.2, 1.5], (t, q, x, y, z) => tone(bone(x, y, z), 0.86), { flat: 1.3 });
    for (let i = 0; i < 6; i++) for (const y of [-1, 1]) f.tube([[-15 + i * 2.6, y * (2.6 + i * 0.34), Z - 7 + i * 0.4], [-15.4 + i * 2.6, y * (2.6 + i * 0.34), Z - 10]], [0.95, 0.5], MORROW.boneHi);
    f.face(-6, Z - 4, 8, Z + 8, (x, z) => { const d = Math.hypot((x - 1) / 3.6, (z - Z - 2.6) / 3.1); return d < 0.6 ? lit(d < 0.34 ? 0xd8ffe0 : 0x2cf07a) : d < 1 ? MORROW.hideLo : d < 1.2 ? MORROW.boneHi : null; }, 3);
    for (const y of [-1, 1]) flame(f, 1.4, y * 8, Z + 3.6, 6, 1.6, [0x14a85a, 0x3cff8a, 0xd8ffe4], { lean: 2, seed: y });
    for (const [x, r] of [[-11, 6], [12.6, 6.8]]) drum(f, x - 1.7, x + 1.7, x < 0 ? Z - 3 : Z + 1.4, r, (px, ang, k, y, z, e, d) => (d > 1.6 ? null : e < 0.5 ? met(MORROW.bronzeHi) : noise(px, y, z, 1.5, 3) > 0.74 ? MORROW.verdigris : met(MORROW.bronze)), { flat: x < 0 ? 0.92 : 1 });
    for (const y of [-1, 1]) {
      const H = horn(MORROW.boneLo, MORROW.bone, MORROW.boneHi, 9);
      f.tube([[6, y * 3.6, Z + 9], [16, y * 7, Z + 15], [20, y * 9, Z + 26], [13, y * 10, Z + 38]], [2.3, 0.4], H);
      f.tube([[11, y * 5, Z + 11.6], [5, y * 7, Z + 17], [3, y * 8, Z + 25]], [1.5, 0.35], H);
      f.tube([[18.6, y * 8, Z + 20], [12, y * 9.4, Z + 25], [9, y * 10, Z + 32]], [1.3, 0.35], H);
      f.tube([[17, y * 7.4, Z + 16], [25, y * 9, Z + 19], [28, y * 10, Z + 27]], [1.4, 0.35], H);
    }
    BEASTS.morrow.collar(f, 27, 34);
  }),

  // Crusher Knell: a verdigris bell laid mouth first, clenched in the crusher claw.
  bellhammer: hammer(BEASTS.bell, (f) => {
    drum(f, -21, 5, Z, prof([0, 11.4], [0.1, 10.2], [0.24, 8.2], [0.6, 7], [0.9, 6.4], [1, 4]), (x, ang, k, y, z, e, d) => {
      if (x < -12 && k < 0.8 - (x + 21) * 0.02) return x < -13.4 ? 0 : lit(k < 0.4 ? 0xc8fff0 : 0x1ce0a8);
      if (x < -19 || Math.abs(x + 14.4) < 0.7 || Math.abs(x + 11.6) < 0.5) return met(d < 0.7 ? BELL.bronzeHi : BELL.bronze);
      if (Math.abs(x + 17) < 1 && wrapT(ang * 3.2, 1) < 0.5) return met(BELL.bronzeHi);
      return tone(noise(x, ang * 5, 0, 2.2, 7) > 0.8 ? met(BELL.bronze) : BELL.verdi, 0.88 + noise(x, ang * 7, 0, 1.1, 8) * 0.26);
    });
    f.tube([[-12, 0, Z], [-19, 0, Z - 1]], 0.9, met(BELL.bronze)); f.orb(-19.4, 0, Z - 1, 2.6, 2.6, 2.6, met(BELL.bronzeHi));
    const shell = (x, y, z, k = 0) => (noise(x, y, z, 1.6, 4) > 0.84 ? BELL.coralLo : tone(BELL.coralMid, 0.92 + k + noise(x, y, z, 0.9, 5) * 0.12));
    f.orb(12, 0, Z, 10, 9, 11, (dx, dy, dz, x, y, z) => (dy * dy > 0.7 && noise(x, y, z, 2.4, 6) > 0.6 ? BELL.coralHi : shell(x, y, z, dz * 0.14)), 2.2);
    f.tube([[13, 0, Z + 8], [4, 0, Z + 14.6], [-7, 0, Z + 14], [-13.4, 0, Z + 7]], (t) => lerp(5.4, 0.8, t ** 1.3), (t, q, x, y, z) => (t > 0.78 ? blend(BELL.coralHi, BELL.boneHi, (t - 0.78) * 6) : shell(x, y, z, 0.05)));
    f.tube([[13, 0, Z - 8], [5, 0, Z - 13], [-6, 0, Z - 13], [-12, 0, Z - 7.4]], (t) => lerp(4.6, 0.7, t ** 1.3), (t, q, x, y, z) => (t > 0.78 ? blend(BELL.coralHi, BELL.boneHi, (t - 0.78) * 6) : shell(x, y, z, -0.06)));
    for (const [x, z, r] of [[3, 17, 1.7], [9, 15.4, 2], [15, 12, 2], [20, 6, 1.9], [21.6, -1, 1.6]]) for (const y of [-2.6, 2.6]) f.orb(x, y, Z + z - 1.6, r, r, r, (dx, dy, dz) => tone(BELL.boneHi, 0.95 + dz * 0.08));
    for (let i = 0; i < 4; i++) { f.orb(0.4 - i * 3, 0, Z + 9.6 - i * 0.3, 1.3, 1.7, 1.3, BELL.boneHi); }
    BEASTS.bell.collar(f, 25, 31.6);
  }),

  // Rootheart: elm roots grown into a knot round a bead of lit sap, a cut burl at either end for a face.
  velthhammer: hammer(BEASTS.velth, (f) => {
    f.orb(0, 0, Z, 8, 7, 7.6, (dx, dy, dz, x, y, z) => lit(noise(x, y, z + Math.sin(x), 1.8, 5) > 0.66 ? 0xffe28c : Math.abs(dy) > 0.82 ? 0xffc040 : 0xf08a10));
    const bark = (s) => (t, q, x, y, z, side) => tone(noise(x + y, z, s, 1.3, 7) > 0.78 ? VEL.barkHi : VEL.barkMid, (side > 0 ? 1.12 : 0.84) + Math.sin(t * 60 + s) * 0.05);
    for (let i = 0; i < 9; i++) {
      const a = i * 0.7, tip = Math.sin(i * 2.1) * 0.9, pts = [];
      for (let q = 0; q <= 8; q++) { const w = (q / 8) * Math.PI * 2 * 0.92 + i; const px = Math.cos(w) * 10.6, py = Math.sin(w) * 8.4, pz = Math.sin(w + a) * 9.4 * Math.cos(tip) + px * Math.sin(tip) * 0.5; pts.push([px * 1.05, py, Z + pz]); }
      f.tube(pts, [2.2, 1.3], bark(i));
    }
    for (const k of [-1, 1]) {
      drum(f, k > 0 ? 9 : -18, k > 0 ? 18 : -9, Z, k > 0 ? prof([0, 6], [0.5, 7.4], [0.9, 8.4], [1, 7.4]) : prof([0, 7.4], [0.1, 8.4], [0.5, 7.4], [1, 6]), (x, ang, kk, y, z, e) => (Math.abs(x) > 17.4 ? tone(wrapT(kk * 8.4 + Math.sin(ang * 3) * 0.3, 1.7) < 0.5 ? VEL.barkMid : VEL.rootHi, 0.95) : tone(VEL.barkMid, 0.8 + Math.sin(ang * 7 + Math.sin(x * 0.7)) * 0.2)));
      for (const [x, z, dx, dz] of [[14, 7, 3, 8], [15, -7, 4, -7], [7, 9, 1, 8.4]]) claw(f, [[k * x, 0, Z + z], [k * (x + dx * 0.4), 0, Z + z + dz * 0.6], [k * (x + dx), 0, Z + z + dz]], 1.8, VEL.thornHi, VEL.rose, 0xffa0a8);
      for (const y of [-1, 1]) claw(f, [[k * 13, y * 6.4, Z + 3], [k * 14, y * 10, Z + 4], [k * 16, y * 13, Z + 3]], 1.3, VEL.thornHi, VEL.rose, 0xffa0a8);
    }
    f.tube([[0, 0, Z + 9], [3, 0, Z + 14], [-2, 0, Z + 18], [1, 0, Z + 23]], [2, 0.5], bark(3));
    plume(f, -0.6, Z + 17, -0.9, 9, 2.6, { lo: VEL.leafLo, mid: VEL.leaf, hi: VEL.leafHi, vein: VEL.mossHi }, {}); plume(f, 1, Z + 21, 0.8, 8, 2.3, { lo: VEL.leafLo, mid: VEL.leaf, hi: VEL.leafHi, vein: VEL.mossHi }, {});
    rose(f, 0, 0, 32, 5, [VEL.petalLo, VEL.petal, VEL.petalHi]);
    for (const k of [-1, 1]) plume(f, k * 3, 31, k * 2.1, 9, 2.6, { lo: VEL.leafLo, mid: VEL.leaf, hi: VEL.leafHi, vein: VEL.mossHi }, {});
  }),

  // Thunderhold: a squared block of storm flint in copper bands, a crest of copper quills, talons down the haft.
  skyrhammer: hammer(BEASTS.skyr, (f) => {
    const flint = broken(SKY.slateLo, SKY.slate, SKY.slateMid, 4, 11);
    f.block(0, 0, Z, 18, 7.8, 8.8, (x, y, z, e) => { const c = cracks(x, z + y, 1.1); return Math.abs(x) > 17 ? tone(SKY.whiteLo, 0.85 + noise(x, y, z, 1.4, 5) * 0.2) : c < 0.32 && Math.abs(x) < 14 ? lit(0x5aa8ff) : e < 0.8 ? SKY.slateHi : flint(x, y, z); }, 3.4);
    for (const x of [-11.6, 11.6]) f.block(x, 0, Z, 2, 9, 10, (px, y, z, e) => { const u = Math.abs(px - x); return met(u > 1.5 ? SKY.copperHi : Math.abs(wrapT(y + z, 4) - 2) < 0.4 ? SKY.copperLo : noise(px, y, z, 2, 6) > 0.8 ? SKY.verdigris : SKY.copper); }, 2.6);
    boss(f, 0, Z, 5.6, 1, (dx, dz, d) => { const a = wrapT(Math.atan2(dz, dx) / (Math.PI / 4), 1); return met(d > 0.86 ? SKY.goldHi : a < 0.14 ? SKY.copperLo : SKY.copperHi); });
    gem(f, 0, Z, 3.4, [0xffb010, 0xfff6c0, 0xd06808], { rim: SKY.goldLo });
    for (let i = 0; i < 7; i++) { const q = i - 3; f.tube([[q * 3.4, 0, Z + 7.4], [q * 4.4, 0, Z + 15 - Math.abs(q) * 0.8], [q * 5.8, 0, Z + 22 - Math.abs(q) * 2]], [1.5, 0.4], (t) => met(t < 0.3 ? SKY.copperLo : t > 0.8 ? SKY.whiteHi : SKY.copperHi)); }
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + Math.PI / 4, c = Math.cos(a), s = Math.sin(a); f.tube([[c * 4, s * 4, 36], [c * 6.6, s * 6.6, 31.6], [c * 4.6, s * 4.6, 26.6], [c * 2.4, s * 2.4, 24]], [1.9, 0.5], (t) => met(t > 0.6 ? SKY.goldHi : wrapT(t * 8, 1) < 0.25 ? SKY.goldLo : SKY.gold)); }
    BEASTS.skyr.collar(f, 24, 28);
  }),

  // Peatheart: a lump of bog iron with a drowned lantern still burning inside, gator teeth at both ends, reeds on top.
  quaghammer: hammer(BEASTS.quag, (f) => {
    f.fill(-18, -11, Z - 12, 18, 11, Z + 12, (x, y, z) => {
      const dx = x / 16, dy = y / 9.4, dz = (z - Z) / 10, d = Math.hypot(dx, dy, dz) + (noise(x, y, z, 3.4, 5) - 0.5) * 0.16 + (noise(x, y, z, 1.3, 6) - 0.5) * 0.06;
      if (d > 1) return null;
      if (dz > 0.34 + noise(x, y, 0, 2.4, 7) * 0.4) return tone(noise(x, y, z, 1.2, 3) > 0.6 ? QUAG.mossHi : QUAG.moss, 1);
      const n = noise(x, y, z, 2.6, 8);
      return n > 0.74 ? QUAG.rustHi : n > 0.5 ? met(QUAG.ironHi) : tone(QUAG.peatMid, 0.8 + n * 0.6);
    });
    f.block(0, 0, Z - 0.6, 6, 10, 6.6, (x, y, z, e) => { const u = Math.abs(x), v = Math.abs(z - Z + 0.6); return u > 4.9 || v > 5.5 ? met(e < 0.5 ? QUAG.brassHi : QUAG.brass) : Math.abs(y) < 8.8 ? lit(Math.hypot(u, v) < 2.6 ? 0xe0fff4 : Math.hypot(u, v) < 4 ? 0x5af4c8 : 0x18c898) : u < 0.6 || v < 0.6 ? met(QUAG.brass) : null; }, 0.8);
    for (const k of [-1, 1]) for (let i = 0; i < 7; i++) { const a = (i / 7) * Math.PI * 2; claw(f, [[k * 11, Math.sin(a) * 6, Z + Math.cos(a) * 6.4], [k * 17, Math.sin(a) * 7, Z + Math.cos(a) * 7.4], [k * 21, Math.sin(a) * 5, Z + Math.cos(a) * 5.4]], 1.6, QUAG.toothLo, QUAG.tooth, QUAG.toothHi); }
    for (const [x, y, z, q] of [[-9, 8, 5, 1.2], [-11, 7, 2.4, 0.9], [-9.4, 7.4, -5, 1.5], [-10, -7.6, 3, 1.4], [9, 7.6, -5, 1.5], [11.4, 6.6, -3, 1], [10, -8, 5, 1.3], [9, 7.6, 4.6, 1], [-8, -8, -5, 1.2]]) f.orb(x, y, Z + z, q, 1.5, q, (dx, dy, dz) => tone(wrapT(Math.atan2(dz, dx) * 1.3, 1) < 0.3 ? QUAG.barnacle : QUAG.barnacleHi, dy * Math.sign(y) > 0.8 ? 0.75 : 1));
    for (const [x, l, b, c] of [[-6, 19, -5, 1], [-3, 23, -1.6, 0], [1, 26, 1, 1], [4, 21, 4, 0], [7, 17, 8, 0], [-8, 13, -9, 0]]) {
      f.tube([[x, 0, Z + 7], [x + b * 0.3, 0, Z + l * 0.6], [x + b, 0, Z + l]], (t) => (c && t > 0.66 && t < 0.93 ? 1.6 : 0.9 - t * 0.4), (t, q, px, py, pz) => (c && t > 0.66 && t < 0.93 ? tone(QUAG.cattailHi, 0.86 + noise(px, py, pz, 0.8, 2) * 0.24) : blend(QUAG.reedLo, QUAG.reedHi, t)));
    }
    f.tube([[-12, 5, Z - 6], [-13, 6, Z - 13], [-11.6, 6, Z - 18]], [1, 0.4], QUAG.weed); f.tube([[9, -5, Z - 7], [10.4, -6, Z - 13], [9, -6, Z - 19]], [1, 0.4], QUAG.weed);
    ring(f, 32, 2.8, QUAG.brass, { w: 1.4 });
  }),

  // Threshing Maul: a block of old ash in rusted hoops, a coal in a wicker knot at its heart, fork tines off the back.
  grimhammer: hammer(BEASTS.grim, (f, b) => {
    drum(f, -18, 13, Z, prof([0, 8.4], [0.06, 9.4], [0.5, 10], [0.94, 9.2], [1, 8.4]), (x, ang, k, y, z, e) => {
      if (x < -17.2 || x > 12.2) return tone(wrapT(k * 9 + Math.sin(ang * 2) * 0.35, 1.5) < 0.45 ? GRIM.wood : 0xa8845a, noise(y, z, 0, 1.2, 3) > 0.9 ? 0.7 : 1);
      const s = wrapT(ang / (Math.PI / 5), 1);
      return s < 0.06 ? GRIM.woodLo : tone(GRIM.woodHi, 0.84 + noise(ang * 10, 0, 0, 1, 4) * 0.2 + Math.sin(x * 0.4 + Math.floor(ang / (Math.PI / 5)) * 2) * 0.06);
    });
    for (const x of [-14.4, -7.4, 3.4, 9.6]) { drum(f, x - 1.5, x + 1.5, Z, 10.9, (px, ang, k, y, z, e, d) => (d > 1.8 ? null : e < 0.4 ? GRIM.ironHi : noise(px, ang * 6, 0, 1.3, 5) > 0.5 ? GRIM.rustHi : noise(px, ang * 6, 0, 1.3, 6) > 0.5 ? GRIM.rust : met(GRIM.ironMid))); studs(f, x, 10.9, 10, met(GRIM.ironHi), 0.8); }
    for (const y of [-1, 1]) f.orb(-2, y * 8.6, Z, 4.4, 4, 4.4, (dx, dy, dz, x, py, z) => { const u = wrapT(x + z, 2.2), v = wrapT(x - z, 2.2); return u < 0.8 ? GRIM.wickerHi : v < 0.8 ? GRIM.wicker : lit(Math.hypot(dx, dz) < 0.5 ? 0xffe08a : 0xff6a0a); });
    f.block(14.4, 0, Z, 2, 3, 8.4, (x, y, z, e) => (e < 0.5 ? GRIM.ironHi : GRIM.rust), 0.6);
    for (const q of [-1, 0, 1]) f.tube([[15, 0, Z + q * 6.6], [22, 0, Z + q * 7.8 + 0.6], [32, 0, Z + q * 6.4 + 4]], [1.6, 0.35], (t, k, x, y, z) => met(t > 0.66 ? GRIM.edge : noise(x, y, z, 1.4, 5) > 0.6 ? GRIM.rustHi : GRIM.ironHi));
    b.collar(f, 27, 34);
  }),

  // Breakwater: the pearl face of a tide-scale drum, and behind it the wave itself coming over.
  grandhammer: hammer(BEASTS.grand, (f, b) => {
    drum(f, -20, 3, Z, prof([0, 9], [0.1, 10.2], [0.24, 10.2], [0.34, 8.4], [1, 8.4]), (x, ang, k, y, z, e, d) => {
      if (x < -15.4) return x > -16.2 || x < -19 ? TIDE.coralHi : wrapT(ang * 2.55, 1) < 0.24 ? TIDE.coralLo : TIDE.coral;
      return met(scales(ang * 8.4, x + 40, TIDE.scaleLo, TIDE.scale, TIDE.scaleHi, 2.8));
    });
    f.orb(-19.6, 0, Z, 4, 6.8, 6.8, (dx, dy, dz) => lit(dy < -0.2 && dz > 0.3 ? 0xf4ffff : Math.hypot(dy, dz) > 0.84 ? 0x18a8e0 : 0x86dcf4));
    const curl = [[0, Z - 6], [8, Z + 3], [13, Z + 14], [22, Z + 17], [29, Z + 10], [27, Z + 1], [20, Z + 2]];
    f.blade({ path: curl, l: prof([0, 6], [0.34, 9], [0.7, 4], [1, 0]), r: prof([0, 6], [0.34, 7], [0.7, 4], [1, 0]), h: (t) => lerp(7.6, 2.4, t), bevel: 5 }, (p) => {
      if (p.side < 0 && p.d < 1.7 + noise(p.a, p.y, 0, 1.4, 5) * 1.6) return noise(p.a, p.y, p.s, 0.8, 6) > 0.2 ? 0xf4fcff : 0xc0ecf4;
      const w = wrapT(p.s * 1.1 + Math.sin(p.a * 0.16) * 1.4, 3.2);
      return w < 0.5 ? lit(0x4ad8f8) : w < 1 ? TIDE.memHi : tone(p.t > 0.5 ? TIDE.scaleHi : TIDE.scale, 0.9 + p.t * 0.4 + p.u * 0.1);
    });
    for (const [x, z, r] of [[14, 24, 1.3], [20, 25.6, 1.6], [31.6, 15, 1.2], [33, 7, 1.5], [18, 28.6, 1]]) f.orb(x, 0, Z + z - 2.6, r, r, r, 0xf4fcff);
    for (const [x, y] of [[0, 1], [0, -1]]) { boss(f, -6.4 + x, Z, 4.2, 0.6, (dx, dz, d) => (d > 0.8 ? met(TIDE.silverHi) : null)); f.orb(-6.4, y * 7.8, Z, 3.1, 2.6, 3.1, (dx, dy, dz) => lit(dx < -0.1 && dz > 0.25 ? 0xf4ffff : Math.hypot(dx, dz) > 0.8 ? 0x18a8e0 : 0x8ae4f8)); }
    f.tube([[-6, 0, Z + 7], [-9, 0, Z + 13], [-14, 0, Z + 16]], [1.8, 0.6], TIDE.coralHi); f.tube([[-8, 0, Z + 11], [-6.4, 0, Z + 15], [-8, 0, Z + 18]], [1.2, 0.5], TIDE.coral);
    b.collar(f, 27, 34);
  }),

  // Stripeclaw Crusher: a paw round a bronze face, its hooks turned down behind.
  tigerhammer: hammer(WILDS.tiger, (f) => {
    drum(f, -19, -7, Z, prof([0, 9], [0.1, 10.4], [0.46, 10.4], [0.62, 8.4], [1, 8.4]), (x, ang, k, y, z, e, d) => {
      if (x < -18.2) return met(k > 0.88 ? TIG.bronzeHi : wrapT(k * 4, 1) < 0.18 ? 0x6a4420 : TIG.bronze);
      return met(x < -13.4 && wrapT(ang * 1.91, 1) < 0.14 ? 0x6a4420 : Math.abs(x + 13.8) < 0.6 ? TIG.bronzeHi : tone(TIG.bronze, 0.94 + noise(x, y, z, 1.6, 3) * 0.12));
    });
    const fur = (x, y, z, dz = 0) => { const k = wrapT((x + Math.sin(z * 0.5 + y * 0.3) * 1.3) / 5.4, 1); return k < 0.32 ? TIG.black : tone(k > 0.7 ? TIG.furHi : TIG.fur, 0.92 + dz * 0.12 + noise(x, y, z * 0.4, 0.8, 2) * 0.12); };
    drum(f, -9, 6, Z, 8.2, (x, ang, k, y, z) => fur(x, y, z));
    f.orb(-7.6, 0, Z, 2.6, 9.4, 9.4, pelt(0xd8d0c0, TIG.white, 0xffffff));
    f.orb(8, 0, Z + 1, 10, 9.4, 10.4, (dx, dy, dz, x, y, z) => fur(x, y, z, dz), 2.2);
    for (const y of [-6.6, -2.3, 2.3, 6.6]) {
      f.orb(15.4, y, Z - 1.6, 4.8, 2.5, 6.4, (dx, dy, dz, x, yy, z) => (dz < -0.62 ? TIG.white : fur(x * 0.6, yy, z, dz)));
      claw(f, [[17, y, Z - 5], [23, y * 1.04, Z - 9], [23.4, y * 1.04, Z - 19]], 2.1, TIG.clawLo, TIG.claw, 0xffffff);
    }
    claw(f, [[4, 0, Z + 9], [9, 0, Z + 15], [16, 0, Z + 16]], 2.2, TIG.clawLo, TIG.claw, 0xffffff);
    boss(f, 2, Z + 1, 3.4, 0.8, (dx, dz, d) => met(d > 0.78 ? TIG.bronzeHi : 0x7a5024)); gem(f, 2, Z + 1, 2, [TIG.eye, 0xfff3a0, 0x9a6a08], { rz: 2, glow: true });
    WILDS.tiger.collar(f, 28, 35);
  }),

  // Talonfall: a narrow angled head of raptor chitin like a beak, and the killing claw behind it.
  raptorhammer: hammer(WILDS.raptor, (f) => {
    f.slab(-25, Z - 11, 12, Z + 13, poly([[-25, Z - 4], [-21, Z + 5], [-8, Z + 11], [7, Z + 10], [11, Z + 2], [7, Z - 8], [-7, Z - 9], [-18, Z - 8]]), (d, x) => Math.min(6.8, 2.4 + d * 1.5) * (x < -14 ? lerp(0.62, 1, (x + 25) / 11) : 1), (d, y, x, z) => {
      if (d < 1.1) return met(RAP.chitinHi);
      if (d < 1.7) return RAP.chitinLo;
      if (x < -15) return met(tone(RAP.chitinHi, 0.8 + noise(x, y, z, 1.6, 3) * 0.2));
      const n = noise(x + z * 0.4, 0, z, 2.6, 5);
      return d > 2.6 ? (wrapT(x + z * 0.4, 2.6) < 0.36 || wrapT(z, 2.6) < 0.36 ? RAP.chitinLo : n > 0.72 ? RAP.tanHi : n > 0.5 ? RAP.tan : n > 0.22 ? RAP.olive : RAP.red) : RAP.chitin;
    });
    f.tube([[5, 0, Z + 3], [18, 0, Z + 9], [28, 0, Z + 2], [27, 0, Z - 15]], [6, 0.4], horn(RAP.clawLo, RAP.claw, RAP.clawHi, 12));
    for (const y of [-1, 1]) f.tube([[6, y * 5, Z - 3], [14, y * 7.4, Z - 2], [18, y * 7, Z - 8], [15, y * 6, Z - 15]], [2.6, 0.35], horn(RAP.clawLo, RAP.claw, RAP.clawHi, 7));
    drum(f, 4.6, 8.4, Z + 1.8, 7.6, (x, ang, k, y, z, e, d) => (e < 0.7 ? met(RAP.chitinHi) : scales(ang * 6, x + 30, RAP.oliveLo, RAP.olive, RAP.tan, 2)));
    for (let i = 0; i < 4; i++) plume(f, 2 - i * 3, Z + 8.6 + (i === 0 ? 0 : 0.4), 0.7 - i * 0.12, 15 - i * 2, 1.8, { lo: RAP.oliveLo, mid: i & 1 ? RAP.red : RAP.olive, hi: RAP.tanHi, vein: RAP.tan }, { y: (i & 1 ? 1 : -1) * 0.8 });
    gem(f, -10, Z + 3.4, 2, [RAP.eye, 0xffe09a, 0x9a4a08], { rim: RAP.chitinHi });
    WILDS.raptor.collar(f, 27, 34);
  }),

  // Quartermaster's Goldbreaker: a shipwright's maul: a cask of salt-dark staves, a flared brass face, an iron peen.
  piratehammer: hammer(WILDS.pirate, (f) => {
    drum(f, -9, 10, Z, prof([0, 7.6], [0.5, 9.2], [1, 7.6]), (x, ang, k, y, z) => { const s = wrapT(ang / (Math.PI / 6), 1); return s < 0.08 ? 0x24140a : tone(0x5a3820, 0.86 + noise(ang * 12, 0, 0, 1, 4) * 0.24 + Math.sin(x * 0.7 + Math.floor(ang / (Math.PI / 6)) * 1.7) * 0.05); });
    for (const x of [-6.6, 7.6]) { drum(f, x - 1.3, x + 1.3, Z, 9.5, (px, ang, k, y, z, e, d) => (d > 1.8 ? null : met(e < 0.5 ? 0x8a929c : 0x4a525c))); studs(f, x, 9.5, 8, met(PIR.goldHi), 0.8); }
    drum(f, -23, -8, Z, prof([0, 10.6], [0.05, 11.6], [0.2, 11.6], [0.36, 8.4], [0.7, 6.8], [1, 7.4]), (x, ang, k, y, z, e, d) => {
      if (x < -22) return met(k > 0.9 ? PIR.goldHi : Math.abs(k - 0.62) < 0.05 ? PIR.goldLo : tone(PIR.gold, 0.95 + noise(0, y, z, 1.6, 2) * 0.1));
      if (x < -18.6) return met(wrapT(ang * 3.82, 1) < 0.2 ? PIR.goldLo : PIR.goldHi);
      return met(Math.abs(x + 12) < 0.6 ? PIR.goldLo : PIR.gold);
    });
    f.slab(9, Z - 9, 26, Z + 9, poly([[9, Z - 8], [9, Z + 8], [14, Z + 8.4], [25, Z + 3], [25, Z - 1.4], [14, Z - 7]]), (d, x) => (x < 14 ? 7.4 : lerp(7.4, 4.4, (x - 14) / 11)) * Math.min(1, 0.7 + d * 0.3), (d, y, x, z) => met(d < 0.8 ? PIR.steel.edge : Math.abs(x - 14) < 0.5 ? PIR.steel.lo : tone(PIR.steel.base, 0.86 + noise(x, y, z, 1.7, 4) * 0.2)));
    boss(f, 0.4, Z, 5.6, 0.9, (dx, dz, d) => met(d > 0.86 ? (wrapT(Math.atan2(dz, dx) * 4, 1) < 0.4 ? PIR.goldLo : PIR.goldHi) : d > 0.76 ? PIR.goldLo : PIR.goldHi));
    for (const y of [-1, 1]) skull(f, 0.4, y * 9.2, Z + 0.8, 0.78, [0x8a6414, 0xf4d070, 0xffe89a], 0, 0x4a300a);
    for (const y of [-1, 1]) for (const k of [-1, 1]) f.tube([[0.4 - k * 3.6, y * 9.9, Z - 3.8], [0.4 + k * 3.6, y * 9.9, Z + 3.6]], 0.55, met(PIR.goldLo));
    for (let i = 0; i < 4; i++) ring(f, 28.6 + i * 1.7, 2.5, i & 1 ? 0xb89a62 : 0xd8bc84, { w: 1 });
    f.tube([[2.6, 2, 30], [6, 3, 26], [5.4, 3, 20]], [0.9, 0.6], 0xb89a62); f.orb(5.4, 3, 19, 1.3, 1.3, 1.6, 0xd8bc84);
    f.tube([[0, 0, Z + 7], [0, 0, Z + 13]], [2.4, 1.8], met(PIR.gold)); f.orb(0, 0, Z + 14.4, 2.8, 2.8, 2.4, met(PIR.goldHi));
  }),

  // Deadman's Grudge: a yellowed skull clamped between two rusted striking blocks, grave fire on its crown.
  cursedhammer: hammer(WILDS.cursed, (f) => {
    const rust = (x, y, z, e = 9) => { const n = noise(x, y, z, 2.2, 7) * 0.5 + noise(x, y, z, 0.8, 8) * 0.5; return e < 0.6 ? met(CUR.ironHi) : n > 0.6 ? CUR.rustHi : n > 0.42 ? CUR.rust : met(tone(CUR.iron, 0.86 + n * 0.4)); };
    for (const k of [-1, 1]) {
      drum(f, k > 0 ? 7 : -21, k > 0 ? 21 : -7, Z - 1, k > 0 ? prof([0, 6.4], [0.4, 6.4], [0.5, 9], [0.94, 9], [1, 8]) : prof([0, 8], [0.06, 9], [0.5, 9], [0.6, 6.4], [1, 6.4]), (x, ang, kk, y, z, e, d) => (Math.abs(x) > 20.2 && kk < 0.5 ? rust(x, y, z, Math.abs(kk - 0.4) * 9) : rust(x, y, z, d)), { sides: 8 });
      studs(f, k * 17, 9.2, 8, met(CUR.ironHi), 1.1, Z - 1);
      if (k > 0) f.face(8, Z - 9, 21, Z + 8, (x, z) => (Math.abs(Math.sin(x * 0.8) * 1.6 + z - Z + 1) < 0.5 ? lit(CUR.fire) : null));
      else f.face(-21, Z - 9, -8, Z + 8, (x, z) => (Math.abs(Math.sin(x * 0.7 + 1) * 1.8 + z - Z + 1) < 0.5 ? lit(CUR.fire) : null));
    }
    skull(f, 0, 0, Z + 4, 2.7, [CUR.boneLo, 0xd8c890, 0xf0e4b8], CUR.fire);
    f.fill(-11, -10, Z + 7.4, 11, 10, Z + 10.4, (x, y, z) => { const d = Math.hypot(x / 10.6, y / 9.4); return d < 1 && d > 0.84 ? rust(x, y, z, Math.min(z - Z - 7.4, Z + 10.4 - z)) : null; });
    for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3 + 0.5; f.orb(Math.cos(a) * 10.4, Math.sin(a) * 9.2, Z + 8.9, 1.1, 1.1, 1.1, met(CUR.ironHi)); }
    flame(f, 0, 0, Z + 12, 17, 5, [0x0c9a48, 0x28e070, 0xd0ffdc], { lean: 3, seed: 2 });
    flame(f, -5, 0, Z + 10.6, 10, 3, [0x0c9a48, 0x28e070, 0xd0ffdc], { lean: -2, seed: 4 }); flame(f, 5, 0, Z + 10.6, 11, 3, [0x0c9a48, 0x28e070, 0xd0ffdc], { lean: 3, seed: 6 });
    for (const y of [-1, 1]) for (const k of [-1, 1]) { f.tube([[-k * 9, y * 3.4, 25], [k * 9, y * 3.4, 33.6]], 1.3, CUR.bone); for (const e of [-1, 1]) for (const q of [-1, 1]) f.orb(e * k * 9.8 + q * 0.7, y * 3.4, 29.3 + e * 4.6 - q * e * 1, 1.6, 1.5, 1.6, CUR.boneHi); }
    ring(f, 29.2, 3.6, CUR.rustHi, { w: 1.6 });
  }),

  // Dunebreaker: worm plates lapped like a dune from the ribbed face down to the breaker spine.
  sandwormhammer: hammer(SANDY, (f) => {
    const n = 8;
    for (let i = n - 1; i >= 0; i--) {
      const t = i / (n - 1), x = -20 + i * 5, z = Z + Math.sin(t * 2.4) * 4 - t * 3, r = lerp(10.6, 3.6, t ** 1.1);
      drum(f, x, x + 7, z, (q) => r * lerp(1, 0.78, q), (px, ang, k, y, pz, e, d) => { const a = (px - x) / 7, up = Math.cos(ang); return a < 0.1 ? SAND.pale : a < 0.16 ? SAND.lo : tone(up < -0.4 ? SAND.pale : noise(px * 0.4, ang * 4, i, 1, 5) > 0.7 ? SAND.hi : SAND.mid, 1.06 - a * 0.36 + Math.sin(ang * 9 + px) * 0.05); });
      if (i < 7) for (const y of [-1, 0, 1]) claw(f, [[x + 2, y * r * 0.5, z + r * (y ? 0.8 : 0.94)], [x + 4, y * r * 0.62, z + r + 3.2 - t * 1.4], [x + 7.4, y * r * 0.66, z + r + 4.4 - t * 2]], 1.4 - t * 0.5, SAND.lo, SAND.hi, SAND.pale);
    }
    f.tube([[17, 0, Z + 1], [27, 0, Z - 3], [35, 0, Z - 12]], [4, 0.35], horn(SAND.lo, SAND.hi, SAND.pale, 10));
    drum(f, -21.4, -18, Z, 9.4, (x, ang, k) => (k > 0.86 ? SAND.hi : k > 0.72 ? SAND.gum : x < -19 && k < 0.6 ? 0 : tone(SAND.gumLo, 0.8 + wrapT(k * 4, 1) * 0.5)));
    for (const [r, m, l] of [[8, 12, 3], [5.4, 9, 2.4]]) for (let i = 0; i < m; i++) { const a = (i / m) * Math.PI * 2; f.tube([[-20.4, Math.sin(a) * r, Z + Math.cos(a) * r], [-20.4 - l, Math.sin(a) * r * 0.62, Z + Math.cos(a) * r * 0.62]], [1.1, 0.3], SAND.tooth); }
    for (let i = 0; i < 4; i++) for (const k of [-1, 1]) f.tube([[-5 * k, 8.6 * (i & 1 ? 1 : -1), Z + 3 - (i >> 1) * 3], [0, 9.4 * (i & 1 ? 1 : -1), Z - 2 - (i >> 1) * 2], [4 * k, 6 * (i & 1 ? 1 : -1), Z - 9]], 0.8, SAND.hide);
    f.lathe(27, 35, prof([27, 2.3], [31, 3.4], [35, 2.6]), wraps.wind(0x9a7244, 0x4a3018, 1.9)); tuft(f, 29, 2.8, 6, [SAND.hi, SAND.pale, SAND.mid], 9);
  }),

  // Stingtail Mauler: a scorpion on the haft, both pincers wide and the sting raised over them.
  scorpionhammer: hammer(STINGER, (f) => {
    const shell = (x, y, z, k = 0) => tone(noise(x, y, z, 2, 5) > 0.76 ? STING.hi : STING.mid, 0.92 + k + noise(x, y, z, 0.8, 6) * 0.1);
    f.orb(0, 0, Z - 1, 10, 8.4, 8.4, (dx, dy, dz, x, y, z) => { const w = wrapT(z + dx * dx * 3, 4); return w < 0.5 ? STING.dark : w < 1.1 ? STING.pale : shell(x, y, z, dz * 0.1); }, 2.3);
    for (const k of [-1, 1]) {
      f.tube([[k * 7, 0, Z - 1], [k * 13, 0, Z - 3], [k * 17, 0, Z]], [4, 3.4], (t, q, x, y, z) => (Math.abs(t - 0.55) < 0.05 ? STING.dark : shell(x, y, z)));
      f.orb(k * 20, 0, Z + 1.6, 7, 6.6, 7.4, (dx, dy, dz, x, y, z) => (Math.abs(dy) > 0.86 ? STING.hi : shell(x, y, z, dz * 0.14)));
      f.tube([[k * 21, 0, Z + 6], [k * 28, 0, Z + 13], [k * 37, 0, Z + 9.6]], (t) => lerp(4.4, 0.5, t), (t, q, x, y, z) => (t > 0.8 ? STING.pale : z < Z + 7 && t > 0.3 ? STING.dark : shell(x, y, z, 0.05)));
      f.tube([[k * 21, 0, Z - 2.4], [k * 29, 0, Z - 4], [k * 36, 0, Z + 3]], (t) => lerp(3.6, 0.5, t), (t, q, x, y, z) => (t > 0.8 ? STING.pale : shell(x, y, z, -0.06)));
      for (let i = 0; i < 3; i++) f.tube([[k * (27.6 + i * 2.6), 0, Z + 8.4 - i * 0.4], [k * (28 + i * 2.6), 0, Z + 5.6 - i * 0.3]], [1, 0.4], STING.pale);
      for (const y of [-1, 1]) for (let i = 0; i < 2; i++) f.tube([[k * 5, y * 6, Z - 4], [k * (9 + i * 2), y * (11 - i), Z - 4 - i * 2], [k * (8 + i * 3), y * (11 - i), Z - 14 - i]], [1.2, 0.35], (t) => (t > 0.7 ? STING.dark : STING.hi));
    }
    const tail = [[2, 0, Z + 7, 4.4], [6.4, 0, Z + 13, 4], [8.4, 0, Z + 19.6, 3.7], [6.4, 0, Z + 26, 3.4], [0.6, 0, Z + 30, 3.2], [-6, 0, Z + 29.6, 3.9]];
    for (let i = 1; i < tail.length; i++) f.tube([tail[i - 1].slice(0, 3), tail[i].slice(0, 3)], 2.2, STING.dark);
    for (const [x, y, z, r] of tail) f.orb(x, y, z, r, r, r, (dx, dy, dz, px, py, pz) => (Math.abs(dx * 0.4 + dz * 0.9 + 0.72) < 0.14 ? STING.dark : shell(px, py, pz, (dx + dz) * 0.06)));
    f.tube([[-7.6, 0, Z + 29], [-13, 0, Z + 25], [-12, 0, Z + 16]], [2.9, 0.35], (t) => (t > 0.45 ? lit(blend(STING.venom, 0xffd080, (t - 0.45) * 1.6)) : STING.dark));
    for (const x of [-1, 1]) { gem(f, x * 3, Z + 2.6, 1.3, [0xff7a1a, 0xffd080, 0x8a2a08], {}); }
    f.lathe(28, 35, prof([28, 2.4], [32, 3.8], [35, 3]), (z) => (wrapT(z, 2.4) < 0.5 ? STING.dark : STING.hi));
  }),

  // Orc Breaker: a lump of rough iron, flat one end, a chipped wedge the other, lashed to the handle with hide.
  orcwarhammer: hammer(WILDS.orc, (f) => {
    const iron = (x, y, z, d) => { const n = noise(x, y, z, 2.8, 5), m = noise(x, y, z, 1, 6); return d < 0.8 ? met(ORC.edge) : d < 1.5 ? met(ORC.ironHi) : n > 0.84 ? 0x6e4628 : met(tone(n > 0.5 ? ORC.iron : 0x545a62, 0.84 + m * 0.26)); };
    f.slab(-21, Z - 12, 27, Z + 13, poly([[-20, Z - 10], [-21, Z + 10], [-14, Z + 11], [-13, Z + 9], [6, Z + 9.6], [13, Z + 8], [26, Z + 13], [24, Z + 7], [26, Z + 4], [23.6, Z + 1], [25, Z - 5], [22, Z - 8], [22.6, Z - 11], [12, Z - 6], [5, Z - 8.4], [-13, Z - 8.6], [-14, Z - 11]]), (d, x) => { const base = x < -13.4 ? 10 : x < 7 ? 8.2 : lerp(8.2, 0.9, (x - 7) / 18); return Math.min(base, base * 0.7 + d * 1.3); }, (d, y, x, z, h) => (x > 18 ? met(x > 22 ? ORC.edge : ORC.ironHi) : iron(x, y, z, Math.min(d, h - Math.abs(y) < 0.4 ? 9 : d))));
    for (const y of [-1, 1]) {
      for (const [a, b] of [[-1, 1], [1, -1]]) for (const o of [-1.5, 0, 1.5]) f.tube([[a * 5 + o, y * 8.8, Z - 9], [o, y * 9.2, Z], [b * 5 + o, y * 8.8, Z + 10]], 0.8, o ? ORC.hide : ORC.hideHi);
      for (const [x, z] of [[-10, 5.6], [-10, -5.6], [9.6, 4], [9.6, -4]]) f.orb(x, y * (x > 0 ? 7.2 : 8.2), Z + z, 1.5, 1.3, 1.5, (dx, dy, dz) => met(dz > 0.1 ? ORC.edge : ORC.ironHi));
    }
    for (const x of [-4.4, 0, 4.4]) for (const s of [1, -1]) f.tube([[x, -8, Z + s * 9.6], [x, 8, Z + s * 9.6]], 0.8, ORC.hideHi);
    for (const x of [-9, -3, 3]) { f.orb(x, 0, Z + 9.4, 2.4, 2.4, 1.4, met(ORC.ironLo)); f.tube([[x, 0, Z + 9.6], [x + 0.6, 0, Z + 18 - Math.abs(x + 3) * 0.3]], [1.9, 0.3], (t) => met(t > 0.6 ? ORC.edge : ORC.iron)); }
    for (const [y, z] of [[-5, 5], [5, 5], [-5, -5], [5, -5], [0, 0]]) f.tube([[-20, y, Z + z], [-24.6, y, Z + z]], [2.2, 0.4], (t) => met(t > 0.6 ? ORC.edge : ORC.ironHi));
    f.lathe(26, 36, prof([26, 2.4], [31, 3.6], [36, 3]), wraps.rag(ORC.hideHi, ORC.hideLo, 5)); tuft(f, 28, 2.6, 8, [ORC.hideHi, ORC.hide, ORC.hideLo], 7);
    claw(f, [[2.4, 1, 27], [5, 2, 23], [4, 2, 18]], 1.2, ORC.boneLo, ORC.bone, 0xf0e6c8);
  }),

  // Hellforged Ruin: jagged black plate split by hellfire, a horned face, an ember hung in the crown of horns.
  demonhammer: hammer(DEMON, (f) => {
    const plate = (x, ang, k, y, z, e, d) => {
      const end = e < 0.9, c = end ? cracks(y * 1.2 + 4, z, 1.5) : cracks(x + 3, ang * 9, 1.5);
      if (c < 0.36) return lit(HELL.core); if (c < 0.95) return lit(noise(x, y, z, 2, 4) > 0.5 ? HELL.fire : HELL.red);
      const g = wrapT(ang + Math.PI / 6, Math.PI / 3) / (Math.PI / 3);
      return g < 0.05 || g > 0.95 ? HELL.edge : tone(noise(x, ang * 5, 0, 3, 6) > 0.6 ? HELL.hi : HELL.mid, 0.9 + noise(x, y, z, 1, 7) * 0.2);
    };
    drum(f, -17, 15, Z - 1, (t) => { const s = Math.floor(t * 7), v = t * 7 - s; return [9.8, 8.6, 9.6, 8.2, 9.4, 8.6, 8][Math.min(6, s)] - v * 1.4; }, plate, { sides: 6 });
    for (const y of [-1, 1]) {
      for (const s of [-1, 1]) f.tube([[-14, y * 5, Z + s * 5.4], [-23, y * 7, Z + s * 8], [-30, y * 3.4, Z + s * 4.4]], [2.9, 0.35], horn(HELL.lo, HELL.hi, 0xb09090, 7));
      f.tube([[8, y * 4, Z + 6], [17, y * 7, Z + 11], [20, y * 8, Z + 22], [13, y * 5, Z + 32]], [3.2, 0.35], horn(HELL.lo, HELL.hi, 0xb09090, 12));
      f.tube([[-5, y * 4, Z + 7], [-11, y * 7, Z + 13], [-10, y * 7, Z + 22]], [2.4, 0.35], horn(HELL.lo, HELL.hi, 0xb09090, 8));
    }
    f.orb(3, 0, Z + 15.6, 5, 5, 5, (dx, dy, dz, x, y, z) => { const h = noise(x, y, z, 1.9, 3) * 0.6 + noise(x, y, z, 0.8, 5) * 0.4; return lit(h + (0.8 - Math.hypot(dx, dz)) * 0.5 > 0.72 ? HELL.core : h > 0.3 ? HELL.fire : HELL.red); });
    flame(f, 3, 0, Z + 19, 11, 3.2, [HELL.red, HELL.fire, HELL.core], { lean: -2, seed: 3 });
    for (const [x, z] of [[-8, -9], [2, -9.4], [10, -8]]) claw(f, [[x, 0, Z + z + 1], [x + 1, 0, Z + z - 4], [x + 3.4, 0, Z + z - 7]], 2, HELL.lo, HELL.hi, HELL.edge);
    gem(f, 0, Z - 1, 3.4, [HELL.fire, 0xffe08a, HELL.red], { rim: 0x8a4a3a, sides: 6 });
    f.lathe(27, 35, prof([27, 2.4], [32, 4.2], [35, 3]), (z, ang) => (cracks(z * 2, ang * 6) < 0.5 ? lit(HELL.fire) : HELL.mid), { sides: 6 });
  }),

  // Fieldwarden Balance: night on one arm, wreathed in embers; day on the other, marked with a pale blue cross.
  wardenhammer: hammer(WARDEN, (f) => {
    f.lathe(30, Z + 16, prof([30, 2.4], [34, 4], [38, 2.8], [Z + 12, 2.8], [Z + 16, 3.6]), (z) => met(wrapT(z, 5) < 0.6 ? DAY.goldLo : z > 36 && z < Z + 10 ? DAY.gold : DAY.goldHi));
    f.tube([[-15, 0, Z + 9], [-9, 0, Z + 15], [0, 0, Z + 17], [9, 0, Z + 15], [15, 0, Z + 9]], 2.2, (t, q, x) => met(Math.abs(x) < 3.6 ? DAY.goldHi : wrapT(t * 14, 1) < 0.2 ? DAY.goldLo : DAY.gold));
    f.orb(-13, 0, Z - 1, 10.4, 9.8, 10.4, (dx, dy, dz, x, y, z) => { const c = cracks(x * 1.3, z * 1.3 + y, 1.4); return Math.abs(dz) < 0.1 ? met(DAY.gold) : c < 0.4 ? lit(0xffb040) : c < 0.9 ? lit(0xe03c0c) : tone(noise(x, y, z, 2.6, 3) > 0.6 ? DAY.blackHi : DAY.black, 1); });
    for (const [x, z, h, r, l, s] of [[-20, 4, 12, 2.8, -4, 1], [-15, 7, 14, 3, -2, 2], [-23, -2, 9, 2.4, -4, 5], [-9.6, 8.4, 8, 2, 1, 3]]) flame(f, x, 0, Z + z, h, r, [0xd02c08, 0xff7a1a, 0xffd870], { lean: l, seed: s });
    f.block(13.6, 0, Z - 1, 9.6, 9, 9.8, (x, y, z, e) => { const u = (x - 13.6) / 9.6, v = (z - Z + 1) / 9.8; if (e < 1.3) return met(e < 0.6 ? DAY.goldHi : DAY.gold); if (Math.abs(y) > 8 && cross(u * 1.1, v * 1.1)) return lit(Math.abs(u) < 0.05 || Math.abs(v - 0.24) < 0.05 ? 0xe4f6ff : DAY.blue); if (x > 22.4 && cross(y / 8.4, v * 1.1)) return lit(DAY.blue); return tone(DAY.white, 0.94 + noise(x, y, z, 1.6, 4) * 0.08); }, 1.2);
    for (const k of [-1, 1]) for (const s of [-1, 1]) f.orb(13.6 + k * 8.6, 0, Z - 1 + s * 8.8, 1.9, 9.4, 1.9, met(DAY.goldHi));
    gem(f, 0, Z + 17, 2.8, [DAY.blue, DAY.blueHi, 0x1a6ac0], { rim: DAY.goldHi });
    for (const k of [-1, 0, 1]) f.tube([[k * 1.6, 0, Z + 19], [k * 4, 0, Z + 25 - Math.abs(k) * 2], [k * 5, 0, Z + 29 - Math.abs(k) * 4]], [1.5, 0.35], met(DAY.goldHi));
  }),

  // Skullcrusher: the knuckle of a rex thigh bone, both ends ringed with its toe claws, striped hide round the waist.
  rexhammer: hammer(WILDS.rex, (f) => {
    drum(f, -17, 17, Z, prof([0, 7.4], [0.06, 9.8], [0.2, 10.4], [0.36, 7], [0.64, 7], [0.8, 10.4], [0.94, 9.8], [1, 7.4]), (x, ang, k, y, z, e) => {
      const lobe = Math.abs(Math.sin(ang)) * 0.14;
      if (e < 2.6 && noise(x, y, z, 0.8, 3) > 0.72) return REX.boneLo;
      return tone(noise(x, y, z, 4, 2) > 0.7 ? REX.fang : REX.bone, 0.9 + lobe + Math.sin(ang * 6 + x * 0.12) * 0.05 + noise(x, y, z, 0.8, 4) * 0.08);
    });
    drum(f, -6, 6, Z, prof([0, 7.6], [0.5, 8.4], [1, 7.6]), (x, ang, k, y, z, e) => (e < 0.9 ? REX.boneLo : wrapT(x / 4.4 + Math.sin(ang * 2) * 0.25, 1) < 0.3 ? REX.red : scales(ang * 7, x + 30, REX.grnLo, REX.grn, REX.grnHi, 2)));
    for (const k of [-1, 1]) for (let i = 0; i < 7; i++) { const a = (i / 7) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); f.tube([[k * 8.4, s * 9, Z + c * 9], [k * 15, s * 13.4, Z + c * 13.4], [k * 22, s * 11, Z + c * 11], [k * 26, s * 7.4, Z + c * 7.4]], [2.6, 0.35], horn(REX.clawLo, REX.claw, REX.clawTip, 7)); }
    for (const y of [-1, 1]) for (const k of [-1, 1]) claw(f, [[k * 3, y * 3.6, Z + 7], [k * 4.4, y * 5, Z + 12], [k * 2.4, y * 5.4, Z + 17]], 1.7, REX.fangLo, REX.fang, 0xffffff);
    eye(f, 0, Z, 2.8, REX.eye, { h: 8.8, rim: REX.boneLo });
    WILDS.rex.collar(f, 27, 34);
  }),

  // Smiterfall: a block of runed stone in a gold frame under a gable, blue crosses alight on every side.
  holyhammer: hammer(HOLY, (f) => {
    const stone = (x, y, z) => tone(noise(x, y, z, 4.6, 3) > 0.6 ? 0xc6c8c4 : 0xaeb2b0, 0.92 + noise(x, y, z, 0.9, 4) * 0.14);
    f.block(0, 0, Z + 1, 15, 9.4, 11, (x, y, z, e) => {
      const v = z - Z - 1;
      if (e < 2) return met(e < 0.7 ? DAY.goldHi : e < 1.3 ? DAY.gold : DAY.goldLo);
      if (Math.abs(y) > 8.4) {
        if (cross(x / 7.4, v / 8.6)) return lit(Math.abs(x) < 0.5 || Math.abs(v - 2.2) < 0.5 ? 0xf0faff : DAY.blue);
        const ax = Math.abs(x) - 9.4, r = Math.abs(v) - 5;
        if (Math.abs(ax) < 2.2 && Math.abs(r) < 2.4 && (Math.abs(ax) < 0.4 || Math.abs(Math.abs(ax) + r - 1.2) < 0.42)) return lit(0x6cc0ff);
      }
      if (Math.abs(x) > 14 && cross(y / 7.4, v / 8.6)) return lit(DAY.blue);
      return stone(x, y, z);
    }, 1);
    f.slab(-13, Z + 11, 13, Z + 27, poly([[-13, Z + 11.4], [-7, Z + 15], [-3.4, Z + 21], [0, Z + 27], [3.4, Z + 21], [7, Z + 15], [13, Z + 11.4]]), (d) => Math.min(6, 3 + d), (d, y, x, z) => (d < 1.4 ? met(d < 0.6 ? DAY.goldHi : DAY.gold) : stone(x, y, z)));
    gem(f, 0, Z + 16.4, 2.4, [DAY.blue, DAY.blueHi, 0x1a6ac0], { rim: DAY.goldHi });
    for (const k of [-1, 1]) { f.tube([[k * 14, 0, Z + 11], [k * 15, 0, Z + 20]], [2, 0.4], met(DAY.goldHi)); f.orb(k * 14, 0, Z + 11.6, 2.4, 2.4, 1.6, met(DAY.gold)); for (const q of [-1, 1]) f.orb(k * 14.4, q * 8.8, Z - 9.4, 1.8, 1.8, 1.8, met(DAY.goldHi)); }
    f.lathe(27, 34.6, prof([27, 2.4], [30, 3.4], [34.6, 6]), (z, ang) => met(wrapT(ang * 1.91, 1) < 0.2 ? DAY.goldLo : DAY.gold));
  }),

  // Fortressbreaker of Varkarn: the living vein between two lapped plates, his tusks sweeping off both faces.
  varkarnhammer: hammer(BEASTS.vark, (f) => {
    for (const k of [-1, 1]) {
      for (let i = 2; i >= 0; i--) {
        const x0 = 5 + i * 6, x1 = x0 + 9, r = [12, 11.4, 10][i];
        drum(f, k > 0 ? x0 : -x1, k > 0 ? x1 : -x0, Z + 1, (t) => { const q = k > 0 ? t : 1 - t; return r * (q < 0.12 ? 0.92 + q * 0.6 : 1 - (q - 0.12) * 0.16); }, (x, ang, kk, y, z, e, d) => {
          const q = Math.abs(x) - x0;
          if (Math.abs(x) > 24.4) return kk > 0.84 ? met(VARK.goldHi) : kk < 0.36 ? met(VARK.gold) : tone(VARK.plate, 0.9 + wrapT(kk * 5, 1) * 0.3);
          if (q < 1.7) return met(q < 0.5 ? VARK.goldLo : wrapT(ang * 3.2, 1) < 0.24 ? VARK.goldLo : VARK.goldHi);
          return tone(noise(x, ang * 6, 0, 1.7, 5) > 0.78 ? VARK.plateHi : VARK.plateMid, 1.1 - q * 0.05 + Math.cos(ang) * 0.08);
        });
      }
      for (const y of [-1, 1]) {
        f.tube([[k * 21, y * 6, Z - 4], [k * 32, y * 9, Z - 7], [k * 38, y * 8, Z + 3], [k * 35, y * 5, Z + 17]], [3.6, 0.4], horn(VARK.tuskLo, VARK.tusk, VARK.tuskHi, 10));
        for (const [x, l] of [[6, 13], [12, 10], [18, 7]]) claw(f, [[k * x, y * 4, Z + 11], [k * (x + 2.4), y * 5, Z + 12 + l * 0.6], [k * (x + 1.4), y * 5, Z + 12 + l]], 1.9, VARK.tuskLo, VARK.tusk, VARK.tuskHi, 5);
      }
      gem(f, k * 13, Z + 1, 3.2, [0xd80c28, 0xff7a90, 0x7a0414], { rim: VARK.goldHi });
    }
    const amber = [0xff8a08, 0xffc648, 0xc85000];
    shard(f, [0, 0, Z - 11], [0, 0, Z + 31], 7.6, amber, { root: 0.4 });
    for (const [x, y, a, l] of [[-4, 4, -5, 22], [4, -4, 5, 24], [4.4, 4, 6, 18], [-4.4, -4, -6, 19]]) shard(f, [x * 0.6, y, Z], [x + a * 0.6, y * 1.6, Z + l], 3.2, amber);
    for (const y of [-1, 1]) f.tube([[-6, y * 9, Z - 6], [0, y * 11, Z - 7.4], [6, y * 9, Z - 6]], 1.5, met(VARK.goldHi));
    f.orb(0, 0, 31.4, 6.2, 6.2, 3.4, pelt(VARK.furLo, VARK.fur, VARK.furHi));
    tuft(f, 30.4, 4, 10, [VARK.fur, VARK.furHi, VARK.furLo], 17);
  }, { grip: 16, K: 1.8 }),
};
