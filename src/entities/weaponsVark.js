/**
 * Varkarn the Unbreakable's weapon set, each piece built from the Chitin Colossus itself: deep maroon chitin
 * plates lapped like its flank and edged in old gold, ringed ivory tusks for every blade, point and prong, a ruff
 * of tan mammoth fur at each collar, ruby compound eyes in gold rims, and shards of the amber crystal vein.
 */
import { VARK as P } from '../data/varkarn.js';
import { J, lerp, shade, mix, hash3, sweep, curve, tube, horn, crystal, furRing, bowShape, crossbowShape, pathBlade } from './monsterKit.js';
import { HILT, prof, outline, emboss, grip, wraps, lathe, shape, both, poly, gem } from './greatswordKit.js';
import { shaft, staffGrip, band, coil, cutGem, motes } from './staffKit.js';

/** The Varkarn theme for the shared weapon builders (hammer grips, shield and book bases). */
export const VARK_THEME = {
  wrap: P.plate, wrapLo: P.plateLo, wrapHi: P.plateHi, blade: P.tusk, edge: P.tuskHi, dark: P.plateLo,
  guard: P.gold, guardHi: P.goldHi, glow: P.crystal, glow2: P.crystalHi, wood: P.hide, string: P.furHi,
  membrane: P.fur, membraneHi: P.furHi, claw: P.tuskHi, horn: P.tusk, hornDark: P.tuskLo,
};

export const V_TUSK = { root: P.tuskLo, body: P.tusk, tip: P.tuskHi };
export const V_CRYSTAL = { core: 0xfff6d8, mid: P.crystalHi, skin: P.crystal };
export const V_FUR = [P.furLo, P.fur, P.furHi, P.furHi];

/**
 * Lapped chitin plate: rows of maroon plate `size` voxels long, each one's leading edge banded in gold with a
 * red sheen on its crown and a dark seam under the lip. `lap` bows the rows into chevrons across `across`.
 */
export function chitin(x, y, z, size = 8, across = 0, seed = 700) {
  const v = (((z + Math.round(Math.abs(across) * 0.55)) % size) + size) % size;
  if (v === 0) return J(P.gold, x, y, z, seed, 0.04);
  if (v === 1) return J(hash3(x >> 1, y, z, seed + 1) < 0.3 ? P.goldHi : P.goldLo, x, y, z, seed + 2, 0.04);
  if (v === size - 1) return J(P.plateLo, x, y, z, seed + 3, 0.04);
  const h = hash3(x >> 1, y >> 1, Math.floor(z / size), seed + 4);
  return J(v === 2 ? P.plateHi : h < 0.35 ? P.plateMid : P.plate, x, y, z, seed + 5, 0.04);
}

/** Ringed ivory, as on the tusks: pale, with a darker growth ring every few voxels. */
const ivory = (x, y, z, along, seed = 710) => J(along % 6 === 0 ? P.tuskLo : along % 6 === 3 ? P.tuskHi : P.tusk, x, y, z, seed, 0.03);

/** A tusk: a ringed ivory horn through the given points. */
function tusk(c, pts, r0, r1 = 0.5, ridges = 6, seed = 711) {
  horn(c, pts, r0, r1, V_TUSK, { ridges, seed, tipFrom: 0.84 });
}

/** A round shaft plated in gold-banded chitin. */
function plateRod(K, c, z0, z1, r, size = 9, seed = 712) {
  K.rod(c, z0, z1, r, (x, y, z) => chitin(x, y, z, size, 0, seed));
}

/** A grip bound in fur-side-out hide, with a gold ring at each end. */
function furGrip(K, c, z0, z1, r) {
  K.rod(c, z0, z1, r, (x, y, z) => {
    const ang = Math.atan2(y + 0.5, x + 0.5);
    const strip = Math.floor(z * 0.5 + ang * 1.3) & 1;
    return J(strip ? P.furLo : hash3(x, y, z, 713) < 0.25 ? P.furHi : P.fur, x, y, z, 714, 0.05);
  });
  K.ringAt(c, z0, r, P.gold, 1);
  K.ringAt(c, z1, r, P.gold, 2);
}

/** A gold pommel with a ruby facet set in its end. */
function pommel(K, c, z, r = 3) {
  K.ball(c, 0, 0, z - 1, r, (x, y, zz) => J(zz < z - 2 ? P.goldLo : P.gold, x, y, zz, 715, 0.04));
  K.ball(c, 0, 0, z - r, r * 0.5, (x, y, zz, d) => (d < 0.5 ? P.eyeHi : P.eye), true);
}

/**
 * A ruby compound eye: a faceted dark-ruby dome with hot glints, in a gold rim. `n` is the axis it faces
 * (0 x, 1 y, 2 z) and `s` the direction along it.
 */
export function rubyEye(c, p, r, n = 1, s = 1, seed = 716) {
  const R = Math.ceil(r) + 1;
  for (let k = -R; k <= R; k++)
    for (let j = -R; j <= R; j++)
      for (let i = -R; i <= R; i++) {
        const q = [i + 0.5, j + 0.5, k + 0.5];
        const out = q[n] * s;
        if (out < -0.6) continue;
        const flat = Math.hypot(q[(n + 1) % 3], q[(n + 2) % 3]);
        const d = Math.hypot(flat, out * 1.5) / r;
        if (d > 1) continue;
        const x = Math.floor(p[0] + i);
        const y = Math.floor(p[1] + j);
        const z = Math.floor(p[2] + k);
        if (flat > r * 0.72) {
          c.set(x, y, z, J(flat > r * 0.88 ? P.goldLo : P.goldHi, x, y, z, seed, 0.04));
          continue;
        }
        const glint = hash3(x, y, z, seed + 1) < 0.2 || (q[(n + 1) % 3] < -r * 0.1 && q[(n + 2) % 3] > r * 0.15 && flat < r * 0.5 && hash3(x, y, z, seed + 2) < 0.6);
        c.set(x, y, z, glint ? P.eyeHi : ((x + y + z) & 1) ? P.eye : shade(P.eye, 0.62), glint);
      }
}

/** A shard of the living vein. */
function shard(c, p, axis, len, r, seed = 717, sides = 6) {
  crystal(c, p, axis, len, r, V_CRYSTAL, { seed, sides, skinGlow: true });
}

/** A ruff of tan fur round the shaft at z. */
function ruff(c, z, R, len, seed = 718, droop = 0.55) {
  furRing(c, z, R, len, V_FUR, seed, 1.15, droop);
}

/** Paint for a tusk blade: ivory with growth rings, a white ground edge, and a gold-banded chitin spine. */
function tuskBlade(p, o = {}) {
  const { spine = 0.34, upto = 0.72, seed = 720, size = 8 } = o;
  const { ed, u, x, y, z, top, bot, t, side } = p;
  if (ed < 1.2) return J(P.tuskHi, x, y, z, seed, 0.02);
  const back = side === undefined ? u < spine : side < 0 && u > 0.12;
  if (back && t < upto) {
    const col = chitin(x, y, z, size, x, seed + 1);
    return top || bot ? col : shade(col, 0.9);
  }
  // A thin gold line where chitin gives way to ivory.
  const seam = side === undefined ? Math.abs(u - spine) < 0.06 : side < 0 && u <= 0.12;
  if (seam && t < upto) return J(P.goldHi, x, y, z, seed + 2, 0.03);
  return shade(ivory(x, y, z, z, seed + 3), top ? 1.05 : 0.92);
}

/* ------------------------------- swords ------------------------------- */

/** Ironhide Tuskblade: one curved tusk ground to an edge, in a guard of gold-banded chitin. */
function varkSword(K) {
  const c = K.ctx();
  furGrip(K, c, -6, 10, 2.1);
  pommel(K, c, -7, 3);
  // The guard: a chitin block, two short tusks for quillons, a ruby eye on each face.
  K.rod(c, 10, 15, 3.8, (x, y, z) => (z === 10 || z === 15 ? J(P.gold, x, y, z, 721, 0.04) : J(z === 12 ? P.plateHi : P.plate, x, y, z, 722, 0.04)));
  for (const d of [-1, 1]) tusk(c, curve((t) => [d * (3 + t * 9), 0, 12 + t * t * 9 + Math.sin(t * Math.PI) * 1.5], 14), 2.5, 0.5, 4);
  rubyEye(c, [0, 3.2, 12.5], 2.7, 1, 1);
  rubyEye(c, [0, -3.2, 12.5], 2.7, 1, -1, 723);
  sweep(c, {
    z0: 16, z1: 99,
    right: (t) => 5.6 * (1 - t ** 2.2) + 0.4,
    left: (t) => 4.2 * (1 - t ** 1.6) + 0.4,
    bend: (t) => 10 * t ** 2,
    thick: (t) => Math.round(lerp(5, 2, t)),
    paint: (p) => tuskBlade(p, { spine: 0.3, upto: 0.66 }),
  });
  ruff(c, 17, 3.4, 5, 724, 0.3);
  return c.done();
}

/** A beetle crest on both faces, framed by the colossus's swept tusks. */
function greatswordCrest(c) {
  const z = HILT.guard + 6;
  for (const side of [-1, 1]) {
    const arc = curve((t) => [
      side * (5 + 16 * Math.sin(t * 2.18)), 0,
      z - 1 + 20 * t * t - 3 * Math.sin(t * Math.PI),
    ], 42);
    tusk(c, arc, 4.5, 0.9, 7, 727);
    // A raised gold cuff where each tusk leaves the carapace.
    tube(c, arc.slice(12, 16), 3.9, (t, d, x, y, h) =>
      J(t === 0 || t === 1 ? P.goldHi : P.goldLo, x, y, h, 728, 0.025));
  }
  // Short fur tufts peek out under the wings, clear of the eye.
  ruff(c, z - 2, 4, 3.5, 739, 0.85);
  const wings = both(poly([[0, z - 5], [10, z - 7], [16, z - 2], [12, z + 8], [7, z + 4], [0, z + 15]]));
  emboss(c, shape([-16, 15, z - 7, z + 15], wings), {
    layers: ({ d }) => d < 1 ? 6 : d < 2 ? 8 : 10,
    paint: ({ x, y, z: h, d, px, pz }) => {
      const line = Math.abs(px) + (pz - z) * 0.65;
      const col = d < 1 ? P.goldLo : d < 2 ? P.goldHi : d < 3 ? P.plateLo
        : line > 10 ? P.plateMid : line > 9 ? P.goldHi : line > 7 ? P.plateHi : P.plateLo;
      return J(col, x, y, h, 729, 0.035);
    },
  });
  gem(c, 0, z + 1, 5.1, { core: 0xff4050, mid: 0xc20b25, rim: 0x650c1b, glint: 0xffd19c },
    { bezel: P.goldHi, pupil: 0x200e20, h: 3 });
}

/** Unbreakable Greatsword. The living vein swells into three amber diamonds under the lapped chitin. */
function varkGreatsword(K) {
  const c = K.ctx();
  grip(K, c, { wrap: wraps.cross(P.gold, P.plate, 5, 740), ferrule: P.gold, riser: P.goldHi });
  const end = HILT.pommel;
  const ruby = { core: P.eyeHi, mid: P.eye, rim: P.plateLo, glint: P.crystalHi };
  lathe(c, end - 8, end, prof([0, 1], [0.45, 5], [0.8, 4.4], [1, 3]), (x, y, z) =>
    J(z === end - 1 || z === end - 5 ? P.goldHi : z < end - 5 ? P.gold : P.plate, x, y, z, 741, 0.04), 0.8);
  gem(c, 0, end - 3.5, 2.1, ruby, { bezel: P.gold });
  K.rod(c, HILT.guard, HILT.blade, 4, P.goldLo);

  const z0 = HILT.blade + 1;
  const z1 = 127;
  const right = prof([0, 6], [0.12, 10], [0.25, 9], [0.66, 11], [0.8, 10], [0.92, 6], [1, 0.6]);
  const left = prof([0, 6], [0.14, 10], [0.56, 11], [0.75, 9], [0.87, 5], [1, 0.5]);
  const bend = (t) => 1.6 * t ** 2;
  const cells = outline({ z0, z1, right, left, bend });
  // Keep the vein on the same columns between gems. The gold rail and ivory converge toward its tip.
  for (const p of cells.values()) {
    const a = Math.abs(p.x + 1.5);
    const dz = Math.min(Math.abs(p.z - 43), Math.abs(p.z - 69), Math.abs(p.z - 95));
    const diamond = a + dz * 0.58;
    const seam = Math.min(p.wr - 4.5, (112 - p.z) * 0.72);
    p.ivory = p.off - seam;
    p.lap = (p.z + Math.round(a * 0.85)) % 14;
    p.gem = diamond;
    p.channel = Math.max(1.15 - a, 3.7 - diamond);
    if (p.z > 100) p.channel = (107 - p.z) * 0.22 - a;
  }
  emboss(c, cells, {
    layers: (p) => {
      if (p.d < 1.1) return 2;
      if (p.ivory >= 0) return p.d < 2.4 ? 4 : 6;
      if (p.d < 2.1) return 4;
      if (p.channel >= 0) return p.gem < 2.5 ? 10 : p.gem < 3.7 ? 8 : 4;
      if (p.channel > -1.1) return p.gem < 5 ? 8 : 6;
      if (p.ivory > -1) return 6;
      return p.lap < 2 ? 8 : p.lap < 11 ? 6 : 4;
    },
    paint: (p) => {
      const { x, y, z, off, d, lap } = p;
      if (p.ivory >= 0) {
        const grain = (z + Math.round(off * 0.7)) % 11;
        const col = d < 1.1 ? 0xfff5d8 : d < 2.3 ? P.tuskHi : grain === 0 ? P.tuskLo : mix(P.tusk, P.tuskHi, grain / 13);
        return J(col, x, y, z, 731, 0.025);
      }
      if (p.channel >= 0) {
        if (p.skin) return P.crystalLo;
        const col = p.gem < 1.4 ? 0xfff9cc : p.gem < 3 ? (x < -1 ? P.crystalHi : P.crystal)
          : p.channel < 0.45 ? 0xc24309 : x === -2 ? 0xff9a16 : 0xda4808;
        return { c: col, g: true };
      }
      if (d < 1.1 || p.ivory > -1 || p.channel > -1.1) return J(p.skin ? P.goldLo : P.goldHi, x, y, z, 732, 0.03);
      if (lap < 2) return J(lap === 0 ? P.goldHi : P.goldLo, x, y, z, 742, 0.035);
      const col = lap < 4 ? P.plateHi : lap < 8 ? P.plateMid : lap < 12 ? P.plate : P.plateLo;
      return J(col, x, y, z, 747, 0.05);
    },
  });
  // Each ivory hook grows out of a dark, gold-rimmed socket on the spine.
  [9, 13, 11, 8].forEach((len, i) => {
    const z = z0 + 27 + i * 20;
    const t = (z - z0) / (z1 - z0);
    const root = bend(t) - left(t) + 1.5;
    const arc = curve((s) => [root - len * Math.sin(1.35 * s), 0, z + len * (0.4 * s + 0.8 * s * s)], len * 2);
    tusk(c, arc, 3.15, 0.9, 4, 738 + i);
    tube(c, arc.slice(0, 5), (s) => 3.9 - s * 0.9, (s, d, x, y, h) =>
      J(s === 1 ? P.goldHi : s > 0.6 ? P.goldLo : P.plateMid, x, y, h, 749, 0.03));
    gem(c, root - 1.5, z + 0.5, 1.55, ruby, { bezel: P.gold });
  });
  greatswordCrest(c);
  return c.done();
}

/** Twin Gorers: a hooked beetle tusk in a gold-banded hilt, one for each hand. */
function varkDual(K) {
  const c = K.ctx();
  furGrip(K, c, -4, 8, 1.8);
  pommel(K, c, -5, 2.6);
  K.rod(c, 9, 12, 3.2, (x, y, z) => (z === 10 || z === 11 ? J(P.plate, x, y, z, 740, 0.04) : J(P.gold, x, y, z, 741, 0.04)));
  rubyEye(c, [0, 2.6, 10.5], 2, 1, 1, 742);
  rubyEye(c, [0, -2.6, 10.5], 2, 1, -1, 743);
  pathBlade(c, {
    x0: 0, z0: 12, a0: 0.12, len: 54, turn: 1.15, side: -1,
    thick: (f) => Math.round(lerp(5, 2, f)),
    width: (f) => 5.6 * (1 - f ** 1.7) + 0.5,
    paint: (p) => tuskBlade(p, { spine: 0.36, upto: 0.6, seed: 744, size: 6 }),
  });
  // A small spur of horn off the back, as on the beetles' jaws.
  tusk(c, curve((t) => [2 + t * 6, 0, 16 + t * 7], 9), 1.8, 0.4, 2, 745);
  return c.done();
}

/* ------------------------------- polearms ------------------------------ */

/** Goring Pike: a long straight tusk between two shorter ones that curve forward, like a lowered head. */
function varkSpear(K) {
  const c = K.ctx();
  plateRod(K, c, -30, 100, 2, 11, 746);
  furGrip(K, c, -6, 30, 2.3);
  furGrip(K, c, 52, 66, 2.3);
  pommel(K, c, -31, 3);
  // The socket: a chitin head ringed in gold with an eye on each face.
  K.rod(c, 94, 105, 4, (x, y, z) => (z === 94 || z === 105 || z === 99 ? J(P.gold, x, y, z, 747, 0.04) : J(z > 99 ? P.plateHi : P.plate, x, y, z, 748, 0.04)));
  rubyEye(c, [0, 3.6, 99.5], 2.6, 1, 1, 749);
  rubyEye(c, [0, -3.6, 99.5], 2.6, 1, -1, 750);
  ruff(c, 93, 3.6, 8, 751, 0.7);
  tusk(c, curve((t) => [0, 0, 104 + t * 54], 54), 3.6, 0.5, 9, 752);
  for (const d of [-1, 1]) tusk(c, curve((t) => [d * (3 + Math.sin(t * 1.5) * 9), 0, 101 + t * 30 + t * t * 4], 34), 2.6, 0.5, 6, 753);
  return c.done();
}

/** Trunkreaper Scythe: one great tusk for a blade, horn spikes along its back. */
function varkScythe(K) {
  const c = K.ctx();
  plateRod(K, c, -14, 92, 2.1, 11, 754);
  furGrip(K, c, -10, 22, 2.3);
  furGrip(K, c, 40, 54, 2.3);
  pommel(K, c, -15, 3);
  K.rod(c, 84, 95, 3.9, (x, y, z) => (z === 84 || z === 95 || z === 89 ? J(P.gold, x, y, z, 755, 0.04) : J(P.plate, x, y, z, 756, 0.04)));
  rubyEye(c, [0, 3.5, 90], 2.6, 1, 1, 757);
  rubyEye(c, [0, -3.5, 90], 2.6, 1, -1, 758);
  ruff(c, 83, 3.6, 8, 759, 0.7);
  const o = { x0: -2, z0: 94, a0: -1.15, len: 58, turn: -1.85, side: -1 };
  pathBlade(c, {
    ...o,
    thick: (f) => Math.round(lerp(6, 2, f)),
    width: (f) => 13 * (1 - f ** 1.3) + 0.6,
    paint: (p) => tuskBlade(p, { spine: 0.3, upto: 0.78, seed: 760, size: 7 }),
  });
  // Walk the same spine to stand horn spikes along the back of the blade.
  let { x0: x, z0: z, a0: a } = o;
  for (let s = 0; s <= o.len * 0.7; s += 0.5) {
    if (s > 4 && Math.abs((s % 11) - 5.5) < 0.26) {
      const nx = Math.cos(a);
      const nz = -Math.sin(a);
      const len = 7 - s * 0.05;
      const [bx, bz] = [x, z];
      tusk(c, curve((t) => [bx + nx * t * len + Math.sin(a) * t * 2, 0, bz + nz * t * len + Math.cos(a) * t * 2], len), 2.2, 0.4, 2, 761);
    }
    x += Math.sin(a) * 0.5;
    z += Math.cos(a) * 0.5;
    a += (o.turn * 0.5) / o.len;
  }
  return c.done();
}

/* ---------------------------- staff and wand -------------------------- */

/**
 * Veinheart Staff: four ringed tusks curl up from a gold-banded chitin collar and cage a great shard of the
 * living vein, with lesser shards grown round its foot. The vein itself runs down the shaft in a gold channel.
 */
function varkStaff(K) {
  const c = K.ctx();
  const CUT = { hi: 0xffd050, mid: 0xff9c14, lo: 0xd05c06, edge: 0xffeaa0 };
  const gold = (seed) => (x, y, z) => J(P.gold, x, y, z, seed, 0.04);
  pommel(K, c, -15, 3.2);
  shaft(c, -14, 86, prof([0, 2.2], [0.08, 2], [0.86, 2], [1, 3]), (x, y, z) => chitin(x, y, z, 11, 0, 762));
  // The vein, wound up the shaft from the grip to the collar.
  coil(c, 34, 82, { rad: 2.1, r: 0.85, turns: 2, paint: (f, x, y, z) => ({ c: z % 5 === 0 ? P.crystalHi : P.crystal, g: true }) });
  staffGrip(c, { wrap: (x, y, z, ang) => J(Math.floor(z * 0.5 + ang * 1.3) & 1 ? P.furLo : hash3(x, y, z, 713) < 0.25 ? P.furHi : P.fur, x, y, z, 714, 0.05), ferrule: P.gold, riser: P.goldHi });
  // Gold bands, each with a ruby stud to every side.
  for (const z of [40, 56, 72]) band(c, z, 2, P.gold, { h: 3, studs: 4, stud: { c: P.eyeHi, g: true }, seed: 761 });
  // The collar: lapped chitin between gold, a ruby eye to each side and a ruff of mammoth fur under it.
  ruff(c, 81, 4, 9, 765, 0.7);
  shaft(c, 82, 93, prof([0, 3.4], [0.25, 4.6], [0.75, 4.6], [1, 5.4]), (x, y, z) => (z === 82 || z === 93 || z === 87 || z === 88 ? gold(763)(x, y, z) : J(z > 88 ? P.plateHi : P.plateMid, x, y, z, 764, 0.04)));
  for (const s of [-1, 1]) {
    rubyEye(c, [s * 4.6, 0, 87.5], 2.3, 0, s, 770 + s);
    rubyEye(c, [0, s * 4.6, 87.5], 2.3, 1, s, 772 + s);
  }
  // Four tusks, a gold ferrule on the root of each.
  for (let i = 0; i < 4; i++) {
    const a = i * (Math.PI / 2) + Math.PI / 4;
    const R = (t) => 4 + Math.sin(t * 2.5) * 11.6;
    const pts = curve((t) => [Math.cos(a) * R(t), Math.sin(a) * R(t), 91 + t * 37], 44);
    tusk(c, pts, 3.3, 0.55, 8, 766 + i);
    tube(c, pts.slice(3, 8), 3.6, (t, d, x, y, z) => J(d > 0.7 ? P.goldHi : P.gold, x, y, z, 767, 0.04));
  }
  // The heart shard, and its lesser kin.
  cutGem(c, [0, 0, 110.5], [0, 0, 1], 31, 6.8, CUT, { sides: 6, waist: 0.4, seed: 774, band: 6 });
  for (let i = 0; i < 4; i++) {
    const a = i * (Math.PI / 2);
    cutGem(c, [Math.cos(a) * 5, Math.sin(a) * 5, 101], [Math.cos(a) * 0.6, Math.sin(a) * 0.6, 1], 13 - (i & 1) * 3, 2.7, CUT, { sides: 6, waist: 0.45, edges: false, seed: 775 + i });
  }
  motes(c, [0, 0, 116], 8, 13, 12, [P.crystalHi, P.crystal], 779, 0.5);
  return c.done();
}

/** Tuskpoint Wand: a beetle tusk capped in gold, a splinter of the vein at its tip. */
function varkWand(K) {
  const c = K.ctx();
  furGrip(K, c, -6, 19, 1.9);
  pommel(K, c, -7, 2.6);
  K.rod(c, 20, 25, 3, (x, y, z) => (z === 20 || z === 25 ? J(P.gold, x, y, z, 780, 0.04) : chitin(x, y, z, 6, 0, 781)));
  rubyEye(c, [0, 2.6, 22.5], 1.9, 1, 1, 782);
  rubyEye(c, [0, -2.6, 22.5], 1.9, 1, -1, 783);
  tusk(c, curve((t) => [-Math.sin(t * 1.3) * 4, 0, 25 + t * 30], 31), 2.7, 1.1, 6, 784);
  // A gold cap at the point holds the splinter.
  tube(c, curve((t) => [-Math.sin((0.86 + t * 0.14) * 1.3) * 4, 0, 51 + t * 4], 5), 1.9, (t, d, x, y, z) => J(P.gold, x, y, z, 785, 0.04));
  shard(c, [-4, 0, 61], [-0.12, 0, 1], 8, 3, 786);
  for (const [x, y, z] of [[-8, 2, 62], [-1, -3, 65], [-5, 3, 68]]) K.ball(c, x, y, z, 0.9, P.crystalHi, true);
  return c.done();
}

/* ----------------------------- bows ---------------------------------- */

/** Tusk limbs on a gold-banded chitin riser, with a ruby eye either side of the grip. */
function tuskBow(K, o) {
  const { L, D, recurve, grip, riser, r0, seed } = o;
  const limbZ = (a) => -Math.round(D * a ** 1.55) + (a > 0.78 ? Math.round(((a - 0.78) / 0.22) ** 1.3 * recurve) : 0);
  return bowShape(K, {
    L, grip,
    limb: (a, g) => ({ z: limbZ(a), hw: g ? 3 : a < riser ? r0 + 0.6 : Math.max(1.2, r0 * (1 - (a - riser) / (1 - riser)) + 0.9), dz: g ? 4 : a < riser ? 4 : a < 0.7 ? 3 : 2 }),
    paint: ({ a, x, y, z, grip: g }) => {
      const ay = Math.floor(Math.abs(y + 0.5));
      if (g) return J(((ay + x) & 1) ? P.furLo : hash3(x, y, z, seed) < 0.3 ? P.furHi : P.fur, x, y, z, seed + 1, 0.05);
      if (a < riser) return chitin(x, z, ay, 5, 0, seed + 2);
      if (a < riser + 0.03) return J(P.goldHi, x, y, z, seed + 3, 0.03);
      if (a > 0.9) return J(P.tuskHi, x, y, z, seed + 4, 0.02);
      if (Math.abs(a - 0.62) < 0.018) return J(P.gold, x, y, z, seed + 6, 0.04);
      return ivory(x, y, z, ay, seed + 5);
    },
    decor: (c) => {
      const ey = grip + (L * riser - grip) * 0.55;
      for (const dir of [-1, 1]) {
        const z = limbZ(ey / L);
        rubyEye(c, [3.4, dir * ey, z], 2.4, 0, 1, seed + 8);
        rubyEye(c, [-3.4, dir * ey, z], 2.4, 0, -1, seed + 9);
      }
      // A splinter of the vein glows through the arrow rest.
      for (const y of [-1, 0]) for (let z = 1; z <= 3; z++) c.set(-1, y, z, z === 2 ? P.crystalHi : P.crystal, true);
      if (o.decor) o.decor(c, limbZ);
    },
    string: { color: P.furHi, glow: false },
  });
}

/** Beetlewing Shortbow: two beetle tusks on a wing-case riser. */
function varkShortbow(K) {
  return tuskBow(K, {
    L: 32, D: 14, recurve: 7, grip: 5, riser: 0.36, r0: 2.2, seed: 790,
    decor: (c, limbZ) => {
      // Wing cases folded back off the riser: a pair of shell plates each side.
      for (const dir of [-1, 1]) for (let k = 6; k <= 13; k++) {
        const zc = limbZ(k / 32) + 2;
        const reach = Math.round(Math.sin(((k - 6) / 7) * Math.PI) * 4) + 1;
        for (let q = 1; q <= reach; q++) for (const x of [-1, 0]) c.set(x, dir * k, zc + q, q === reach ? J(P.gold, x, k, q, 791, 0.04) : J(q === 1 ? P.plateLo : P.plateMid, x, k, q, 792, 0.04));
      }
    },
  });
}

/** Mammoth Tuskbow: a longbow whose limbs are a pair of Varkarn's tusks. */
function varkBow(K) {
  return tuskBow(K, {
    L: 46, D: 22, recurve: 9, grip: 6, riser: 0.3, r0: 2.6, seed: 795,
    decor: (c, limbZ) => {
      // Horn spikes off the back of the riser, and a ruff of fur where each tusk is socketed.
      for (const dir of [-1, 1]) {
        for (const k of [8, 12]) tusk(c, curve((t) => [0, dir * (k + t * 2), limbZ(k / 46) + 2 + t * 5], 6), 1.5, 0.4, 2, 796);
        const yy = dir * 46 * 0.31;
        const zz = limbZ(0.31);
        for (let s = 0; s < 14; s++) {
          const ang = (s / 14) * Math.PI * 2;
          const l = 3 + Math.round(hash3(s, dir, 1, 797) * 3);
          for (let k = 0; k < l; k++) c.set(Math.cos(ang) * (3 + k * 0.5), yy - dir * k * 0.8, zz + Math.sin(ang) * (2.5 + k * 0.5), J(V_FUR[Math.min(3, k)], s, k, dir, 798, 0.04));
        }
      }
    },
  });
}

/** Carapace Arbalest: a stock plated in gold-banded chitin with tusk prods. */
function varkCrossbow(K) {
  return crossbowShape(K, {
    span: 25,
    stock: (x, y, z, pistol) => {
      if (pistol) return J(((z + y) & 1) ? P.furLo : P.fur, x, y, z, 800, 0.05);
      if (y === 2 && z < 14) return J(hash3(x, y, z, 801) < 0.4 ? P.furHi : P.fur, x, y, z, 802, 0.05);
      return chitin(x, y, z, 9, 0, 803);
    },
    prod: (a) => ({ z: 60 - 9 * a ** 1.6 + (a > 0.84 ? ((a - 0.84) / 0.16) * 5 : 0), th: a < 0.2 ? 6 : a < 0.6 ? 5 : a < 0.85 ? 4 : 3 }),
    prodPaint: ({ a, x, y, z }) => {
      const ax = Math.floor(Math.abs(x + 0.5));
      if (a > 0.9) return J(P.tuskHi, x, y, z, 804, 0.02);
      if (a < 0.2) return chitin(z, y, ax, 4, 0, 805);
      if (a < 0.24) return J(P.goldHi, x, y, z, 806, 0.03);
      return ivory(x, y, z, ax, 807);
    },
    stringCol: P.furHi,
    rail: (c) => {
      for (let z = 22; z <= 66; z++) for (const x of [-1, 0]) c.set(x, 3, z, J(z % 9 === 0 ? P.goldHi : P.gold, x, z, 0, 808, 0.04));
    },
    decor: (c) => {
      // The prod block: a chitin head with a gold brow, an eye each side and two small tusks thrust forward.
      for (let x = -5; x <= 4; x++) for (let y = -3; y <= 3; y++) for (let z = 55; z <= 65; z++) {
        if (y < -1 && Math.abs(x + 0.5) > 2.6) continue;
        c.set(x, y, z, z === 55 || z === 65 || y === 3 ? J(P.gold, x, y, z, 809, 0.04) : J(Math.abs(x + 0.5) > 3.5 ? P.plateHi : P.plate, x, y, z, 810, 0.04));
      }
      rubyEye(c, [0, 4.4, 60], 2.6, 1, 1, 811);
      for (const d of [-1, 1]) tusk(c, curve((t) => [d * (3.5 + Math.sin(t * 1.6) * 3), -2 + t * 1.5, 64 + t * 13], 14), 1.9, 0.4, 3, 812);
      // A second eye over the trigger, and a gold butt cap.
      rubyEye(c, [0, 3.4, 16], 2.2, 1, 1, 813);
      K.rod(c, -13, -11, 3.6, (x, y, z) => J(P.gold, x, y, z, 814, 0.04));
      // A fur cheek pad hanging off the comb of the stock.
      for (let z = -8; z <= 10; z++) for (const x of [-3, 2]) {
        const l = 2 + Math.round(hash3(x, z, 0, 815) * 3);
        for (let k = 0; k < l; k++) c.set(x, 1 - k, z, J(V_FUR[Math.min(3, k + 1)], x, k, z, 816, 0.04));
      }
    },
  });
}

export function varkWeapons(K) {
  return {
    varksword: () => varkSword(K),
    varkgreatsword: () => varkGreatsword(K),
    varkdual: () => varkDual(K),
    varkspear: () => varkSpear(K),
    varkscythe: () => varkScythe(K),
    varkstaff: () => varkStaff(K),
    varkwand: () => varkWand(K),
    varkshortbow: () => varkShortbow(K),
    varkbow: () => varkBow(K),
    varkcrossbow: () => varkCrossbow(K),
  };
}

void mix;
