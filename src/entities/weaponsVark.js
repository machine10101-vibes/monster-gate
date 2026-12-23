/**
 * Varkarn the Unbreakable's weapon set, each piece built from the Chitin Colossus itself: deep maroon chitin
 * plates lapped like its flank and edged in old gold, ringed ivory tusks for every blade, point and prong, a ruff
 * of tan mammoth fur at each collar, ruby compound eyes in gold rims, and shards of the amber crystal vein.
 */
import { VARK as P } from '../data/varkarn.js';
import { J, shade, mix, hash3, curve, tube, horn, furRing } from './monsterKit.js';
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


/** A tusk: a ringed ivory horn through the given points. */
function tusk(c, pts, r0, r1 = 0.5, ridges = 6, seed = 711) {
  horn(c, pts, r0, r1, V_TUSK, { ridges, seed, tipFrom: 0.84 });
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


/** A ruff of tan fur round the shaft at z. */
function ruff(c, z, R, len, seed = 718, droop = 0.55) {
  furRing(c, z, R, len, V_FUR, seed, 1.15, droop);
}


/* ------------------------------- swords ------------------------------- */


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


/* ----------------------------- bows ---------------------------------- */


export function varkWeapons(K) {
  return {
    varkgreatsword: () => varkGreatsword(K),
    varkstaff: () => varkStaff(K),
  };
}

void mix;
