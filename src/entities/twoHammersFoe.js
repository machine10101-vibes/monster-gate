/**
 * Two-handed war hammers taken from the humanoid foes, each one sculpted from its owner rather than cast from a
 * shared block: the Pirate's deck gun on an anchor-shod spar, the Cursed Pirate's great skull biting a rusted
 * yoke, the Orc Scout's riveted slab with a tusk beak, the Demon Knight's horned hell-helm, and the Keep Warden's
 * head split between Dawnspire and Hellspire.
 *
 * Conventions match the other held weapons: grip at the origin, haft along +z, striking faces on -x / +x.
 * These are sculpted at twice the old hammer's resolution, so one voxel here is WEAPON_SIZE * FINE.
 */
import { HOLY, DEMON } from '../data/knights.js';
import { J, lerp, clamp01, shade, mix, hash3, vnoise, ridge, curve, tube, horn, furRing, veins } from './monsterKit.js';

/** Voxel scale against WEAPON_SIZE: half the old two-handed hammer's 1.25. */
const FINE = 0.625;

/* ------------------------------------------------------------------ */
/* primitives                                                         */
/* ------------------------------------------------------------------ */

const put = (c, x, y, z, v) => {
  if (v == null) return;
  if (typeof v === 'object') c.set(x, y, z, v.c, !!v.g);
  else c.set(x, y, z, v);
};

/** Fill a box from an implicit painter fn(px, py, pz, x, y, z), sampled at voxel centres. */
function fill(c, x0, x1, y0, y1, z0, z1, fn) {
  for (let z = z0; z <= z1; z++)
    for (let y = y0; y <= y1; y++)
      for (let x = x0; x <= x1; x++) put(c, x, y, z, fn(x + 0.5, y + 0.5, z + 0.5, x, y, z));
}

/** Round shaft along z. r may vary with z; fn(x, y, z, ang, d) with d 0 at the core -> 1 at the skin. */
function rodZ(c, z0, z1, r, fn) {
  for (let z = z0; z <= z1; z++) {
    const rr = typeof r === 'function' ? r(z) : r;
    const n = Math.ceil(rr) + 1;
    for (let y = -n; y < n; y++)
      for (let x = -n; x < n; x++) {
        const d = Math.hypot(x + 0.5, y + 0.5);
        if (d > rr) continue;
        put(c, x, y, z, fn(x, y, z, Math.atan2(y + 0.5, x + 0.5), d / rr));
      }
  }
}

/** Round solid along x about (y = cy, z = cz). */
function rodX(c, x0, x1, cy, cz, r, fn) {
  for (let x = x0; x <= x1; x++) {
    const rr = typeof r === 'function' ? r(x) : r;
    if (rr <= 0) continue;
    const n = Math.ceil(rr) + 1;
    for (let z = Math.floor(cz - n); z <= Math.ceil(cz + n); z++)
      for (let y = Math.floor(cy - n); y <= Math.ceil(cy + n); y++) {
        const d = Math.hypot(y + 0.5 - cy, z + 0.5 - cz);
        if (d > rr) continue;
        put(c, x, y, z, fn(x, y, z, d / rr, d));
      }
  }
}

/** Round solid along y about (x = cx, z = cz). */
function rodY(c, y0, y1, cx, cz, r, fn) {
  const n = Math.ceil(r) + 1;
  for (let y = y0; y <= y1; y++)
    for (let z = Math.floor(cz - n); z <= Math.ceil(cz + n); z++)
      for (let x = Math.floor(cx - n); x <= Math.ceil(cx + n); x++) {
        const d = Math.hypot(x + 0.5 - cx, z + 0.5 - cz);
        if (d <= r) put(c, x, y, z, fn(x, y, z, d / r));
      }
}

function ball(c, cx, cy, cz, r, fn, sx = 1, sy = 1, sz = 1) {
  const n = Math.ceil(r) + 1;
  for (let z = Math.floor(cz - n * sz); z <= Math.ceil(cz + n * sz); z++)
    for (let y = Math.floor(cy - n * sy); y <= Math.ceil(cy + n * sy); y++)
      for (let x = Math.floor(cx - n * sx); x <= Math.ceil(cx + n * sx); x++) {
        const d = Math.hypot((x + 0.5 - cx) / sx, (y + 0.5 - cy) / sy, (z + 0.5 - cz) / sz);
        if (d <= r) put(c, x, y, z, typeof fn === 'function' ? fn(x, y, z, d / r) : fn);
      }
}

/** Tapered spike from p along dir (any direction), length len, base radius r0. col(t, x, y, z). */
function cone(c, p, dir, len, r0, col, r1 = 0.5, flatY = 1) {
  const l = Math.hypot(...dir) || 1;
  tube(c, curve((t) => [p[0] + (dir[0] / l) * len * t, p[1] + (dir[1] / l) * len * t, p[2] + (dir[2] / l) * len * t], len), (t) => lerp(r0, r1, t), (t, d, x, y, z) => col(t, x, y, z, d), false, flatY);
}

/** Recolour voxels that sit on an outer corner (two or more open sides): a cheap bevel highlight. */
function edgeLight(c, test, col, min = 2) {
  const hits = [];
  c.each((x, y, z, v, g) => {
    if (g || !test(x, y, z, v)) return;
    const open = !c.has(x + 1, y, z) + !c.has(x - 1, y, z) + !c.has(x, y + 1, z) + !c.has(x, y - 1, z) + !c.has(x, y, z + 1) + !c.has(x, y, z - 1);
    if (open >= min) hits.push([x, y, z, v]);
  });
  for (const [x, y, z, v] of hits) c.set(x, y, z, typeof col === 'function' ? col(x, y, z, v) : col);
}

const pick = (arr, x, y, z, s) => arr[Math.min(arr.length - 1, Math.floor(hash3(x, y, z, s) * arr.length))];
const finish = (K, c) => ({ ...c.done(), size: K.WEAPON_SIZE * FINE });
/** Spiral binding: true on alternate turns. */
const spiral = (z, ang, pitch = 0.3, turns = 1) => (Math.floor(z * pitch + (ang / Math.PI) * turns + 64) & 1) === 1;

/* ------------------------------------------------------------------ */
/* Pirate: Broadside                                                   */
/* ------------------------------------------------------------------ */

const PIR = {
  brass: [0x8a6a22, 0xb98a2c, 0xd3a53c, 0xecc65e],
  coin: 0xf6d868,
  iron: [0x26292e, 0x33373d, 0x43484f, 0x5d636b],
  timber: [0x38271a, 0x463122, 0x553d2a, 0x66492f],
  red: [0x6a1c18, 0x8a2820, 0xa5382a],
  rope: [0x7a6130, 0x9a7c3e, 0xb5964f],
  soot: 0x15110f,
  ember: 0xff7a1a,
  emberHi: 0xffd27a,
};

/** Broadside: a deck gun lashed to its carriage for a head, on a ship's spar shod with an anchor. */
function pirateHammer(K) {
  const P = PIR;
  const c = K.ctx();
  const ZB = 132;
  const brass = (x, y, z, s = 0) => J(P.brass[hash3(x >> 1, y >> 1, z >> 1, 900 + s) < 0.3 ? 3 : 2], x, y, z, 901 + s, 0.03);
  const brassLo = (x, y, z) => J(P.brass[1], x, y, z, 902, 0.03);
  const iron = (x, y, z, k = 1) => J(P.iron[k], x, y, z, 903, 0.04);
  const timber = (x, y, z, along) => J(P.timber[1 + Math.floor(hash3(along >> 3, (x + y) >> 2, 0, 904) * 3)], x, y, z, 905, 0.04);
  const rope = (x, y, z, turn, tw) => (turn === 0 ? P.rope[0] : J(P.rope[(tw & 1) + 1], x, y, z, 906, 0.03));

  // Spar: salt-dark timber, red leather for the hands, a rope seizing under the gun.
  rodZ(c, -9, ZB - 26, 4.2, (x, y, z, a) => J(P.timber[1 + ((Math.floor((a + 4) * 2.2) + (z >> 4)) % 3)], x, y, z, 907, 0.04));
  rodZ(c, -6, 46, 4.8, (x, y, z, a) => {
    const turn = spiral(z, a, 0.22, 1);
    return J(turn ? P.red[1] : (((z * 0.22 + a / Math.PI + 64) % 1) + 1) % 1 < 0.2 ? P.red[0] : P.red[2], x, y, z, 908, 0.04);
  });
  for (const [z0, z1, r] of [[-9, -7, 5.6], [47, 49, 5.6], [62, 63, 5.2], [104, 106, 5.6]]) rodZ(c, z0, z1, r, (x, y, z) => (z === z0 ? brassLo(x, y, z) : brass(x, y, z)));
  rodZ(c, 76, 99, 5.4, (x, y, z, a) => rope(x, y, z, (z - 76) % 3, Math.floor(a * 3 + z)));
  // A tail of the seizing left to hang.
  tube(c, curve((t) => [5 + t * 1.5, 1 + Math.sin(t * 3) * 1.2, 77 - t * 11], 12), 1.3, (t, d, x, y, z) => (t > 0.86 ? P.rope[2] : rope(x, y, z, z % 3, x + y)));

  // Anchor for a pommel: shank, stock across, and two flukes turned back up toward the hands.
  rodZ(c, -31, -10, 2.7, (x, y, z) => iron(x, y, z, x + y > 0 ? 2 : 1));
  ball(c, 0, 0, -11, 5.2, (x, y, z, d) => (d > 0.75 ? brassLo(x, y, z) : brass(x, y, z, 1)));
  rodY(c, -10, 9, 0, -16, 2.1, (x, y, z) => brass(x, y, z, 2));
  for (const s of [-1, 1]) ball(c, 0, s * 10, -16, 3, (x, y, z) => brass(x, y, z, 3));
  for (const s of [-1, 1]) {
    const arm = (a) => [s * 13 * Math.sin(a), 0, -22 - 12 * Math.cos(a)];
    tube(c, curve((t) => arm(t * 1.7), 24), (t) => lerp(3.1, 2.4, t), (t, d, x, y, z) => iron(x, y, z, z > -24 || d < 0.5 ? 2 : 1));
    const e = arm(1.7);
    // The palm of the fluke: a flat spade, bright where the seabed has scoured it.
    tube(c, curve((t) => [e[0] - s * t * 2.2, 0, e[2] + t * 9], 9), (t) => (t < 0.25 ? lerp(3, 4.6, t / 0.25) : lerp(4.6, 0.6, (t - 0.25) / 0.75)), (t, d, x, y, z) => (t > 0.7 || d > 0.8 ? iron(x, y, z, 3) : iron(x, y, z, 2)), false, 0.55);
  }
  ball(c, 0, 0, -34, 3.6, (x, y, z) => iron(x, y, z, 2));

  // Carriage: a stepped timber bed with two cheeks that cradle the gun, iron-strapped.
  rodZ(c, ZB - 29, ZB - 26, 7.2, (x, y, z) => (z === ZB - 29 ? brassLo(x, y, z) : brass(x, y, z, 4)));
  fill(c, -18, 17, -17, 16, ZB - 26, ZB + 2, (px, py, pz, x, y, z) => {
    const ax = Math.abs(px);
    const ay = Math.abs(py);
    const dz = pz - ZB;
    const bed = dz < -11 && ay < 14 && ax < 17 - Math.max(0, -19 - dz) * 0.9;
    // Cheeks step down toward the breech, as on a naval truck carriage.
    const top = px > 4 ? 2 : px > -6 ? -1 : -5;
    const cheek = ay >= 11 && ay < 16.5 && ax < 17 - Math.max(0, -19 - dz) * 0.9 && dz < top && dz >= -24;
    if (!bed && !cheek) return null;
    if (cheek && ay > 15.4) {
      if (Math.abs(ax - 12) < 1.6) return (Math.round(dz) + 40) % 6 === 0 ? brass(x, y, z, 5) : iron(x, y, z, 1);
      // A gold piece nailed to each cheek.
      const r = Math.hypot(px, dz + 15);
      if (r < 6) return r > 4.6 ? brassLo(x, y, z) : Math.abs(Math.abs(px) - Math.abs(dz + 15)) < 0.8 && r < 3.6 ? brassLo(x, y, z) : J(P.coin, x, y, z, 909, 0.02);
    }
    if (bed && dz < -23.2) return iron(x, y, z, 1);
    return timber(x, y, z, x + 64);
  });
  for (const s of [-1, 1]) for (const [x, dz] of [[-15, -8], [15, -8], [-15, -20], [15, -20]]) c.set(x - (x > 0 ? 1 : 0), s > 0 ? 16 : -17, ZB + dz, P.brass[3]);

  // The gun: breech ring and cascabel behind, a flared brass muzzle in front.
  const X0 = -31;
  const X1 = 33;
  const body = (x) => lerp(14, 11.2, clamp01((x + 27) / 53));
  const prof = (x) => {
    if (x < -27) return x === X0 ? 13 : 15.4;
    if (x >= 29) return x === X1 ? 13.2 : 14.6;
    if (x >= 26) return 12.2 + (x - 26) * 0.8;
    if (x >= -12 && x <= -9) return body(x) + 1.5;
    if (x >= 6 && x <= 8) return body(x) + 1.4;
    if (x >= 14 && x <= 19) return body(x) + 1.6;
    return body(x);
  };
  rodX(c, X0, X1, 0, ZB, prof, (x, y, z, d, dd) => {
    if (x >= 27 && dd < 6.2) return x === 27 ? { c: dd < 3.2 ? P.emberHi : P.ember, g: true } : null;
    if (x >= 29 && dd < 7.6) return P.soot;
    if (x < -27 || x >= 26 || (x >= -12 && x <= -9) || (x >= 6 && x <= 8)) return d > 0.93 && (x === -28 || x === 31 || x === -10 || x === 7) ? J(P.brass[3], x, y, z, 910, 0.02) : x === X0 || x === X1 || x === 26 || x === -12 || x === 6 ? brassLo(x, y, z) : brass(x, y, z, 6);
    if (x >= 14 && x <= 19) return rope(x, y, z, (x - 14) % 3, y + z);
    // Black iron, with a worn sheen along the crown and the flanks.
    const up = (z + 0.5 - ZB) / Math.max(1, dd);
    const side = Math.abs(y + 0.5) / Math.max(1, dd);
    return iron(x, y, z, up > 0.86 || side > 0.93 ? 3 : up > 0.45 ? 2 : up < -0.6 ? 0 : 1);
  });
  rodX(c, -34, -32, 0, ZB, 3.2, (x, y, z) => brassLo(x, y, z));
  ball(c, -38, 0, ZB, 4.8, (x, y, z, d) => (d > 0.8 ? brass(x, y, z, 7) : brassLo(x, y, z)));
  // Trunnions seated on the cheeks.
  rodY(c, -19, 18, -1, ZB - 2, 3.7, (x, y, z, d) => (Math.abs(y + 0.5) > 17 ? (d < 0.5 ? P.brass[3] : brass(x, y, z, 8)) : iron(x, y, z, 2)));
  // Vent and a lit match-cord at the breech.
  tube(c, curve((t) => [-21 - t * 3, 0, ZB + 14 + t * 6], 7), 1.1, (t, d, x, y, z) => (t > 0.72 ? { c: t > 0.88 ? P.emberHi : P.ember, g: true } : P.rope[1]));
  rodX(c, -23, -20, 0, ZB + 14, 2, (x, y, z) => brass(x, y, z, 9));
  return finish(K, c);
}

/* ------------------------------------------------------------------ */
/* Cursed Pirate: Deadman's Grudge                                     */
/* ------------------------------------------------------------------ */

const CUR = {
  bone: [0x8a7a54, 0xae9d6e, 0xcbbb8c, 0xe2d6aa],
  stain: 0x5e5034,
  pit: 0x0d0906,
  rust: [0x2b2725, 0x3b3430, 0x54402f, 0x74472a, 0x96592c],
  rag: [0x2c2b24, 0x3d3b30, 0x514d3c],
  fire: 0x2fbf6a,
  fireHi: 0x8cffb4,
  fireCore: 0xdcffe6,
};

/** Deadman's Grudge: a great skull clenched on a rusted iron yoke, crossed bones behind it, on a thigh bone. */
function cursedHammer(K) {
  const P = CUR;
  const c = K.ctx();
  const ZS = 141;
  const bone = (x, y, z, lift = 0) => {
    const n = vnoise(x * 0.16, y * 0.16, z * 0.16, 920);
    const k = n < 0.3 ? 0 : n < 0.55 ? 1 : n < 0.82 ? 2 : 3;
    return J(P.bone[Math.max(0, Math.min(3, k + lift))], x, y, z, 921, 0.03);
  };
  const rust = (x, y, z) => {
    const n = vnoise(x * 0.22, y * 0.22, z * 0.22, 922);
    return J(n > 0.68 ? P.rust[4] : n > 0.54 ? P.rust[3] : n > 0.4 ? P.rust[2] : P.rust[1], x, y, z, 923, 0.05);
  };
  const longBone = (a, b, r, seed) => {
    const dx = b[0] - a[0];
    const dz = b[2] - a[2];
    const l = Math.hypot(dx, dz);
    tube(c, curve((t) => [lerp(a[0], b[0], t), 0, lerp(a[2], b[2], t)], l), (t) => r * (1 + 0.35 * Math.abs(t - 0.5) ** 2 * 4), (t, d, x, y, z) => bone(x, y, z + seed));
    for (const [p, s] of [[a, -1], [b, 1]]) for (const k of [-1, 1]) ball(c, p[0] + (s * dx / l) * 1 - (k * dz / l) * r * 0.95, 0, p[2] + (s * dz / l) * 1 + (k * dx / l) * r * 0.95, r * 1.35, (x, y, z, d) => bone(x, y, z + seed, d > 0.7 ? 1 : 0));
  };

  // Thigh-bone haft: knuckled at both ends, bound in grave rags for the hands, hooped in rust.
  rodZ(c, -8, 110, (z) => 3.7 + 1.5 * clamp01((8 - z) / 14) ** 1.5 + 1.2 * clamp01((z - 92) / 18), (x, y, z) => (ridge(x, y, z, 0.11, 924) < 0.022 ? J(P.stain, x, y, z, 925, 0.04) : bone(x, y, z)));
  for (const k of [-1, 1]) ball(c, k * 3.6, 0, -11, 5.6, (x, y, z, d) => bone(x, y, z, d > 0.75 ? 1 : 0), 1, 1.05, 1.1);
  rodZ(c, -2, 46, 4.7, (x, y, z, a) => {
    const u = (((z * 0.19 + a / Math.PI + 64) % 2) + 2) % 2;
    if (hash3(Math.floor(z * 0.19 + a / Math.PI + 64), 0, 0, 926) < 0.16 && u % 1 > 0.3) return null;
    return J(u % 1 < 0.16 ? P.rag[0] : u < 1 ? P.rag[1] : P.rag[2], x, y, z, 927, 0.05);
  });
  // Frayed rag ends.
  for (const [a, z0] of [[0.6, 47], [3.5, 46], [2.2, -3]]) tube(c, curve((t) => [Math.cos(a) * (5 + t * 2), Math.sin(a) * (5 + t * 2), z0 - t * 8], 9), 1.2, (t, d, x, y, z) => J(P.rag[t > 0.6 ? 2 : 1], x, y, z, 928, 0.05));
  for (const [z0, z1] of [[52, 55], [88, 91]]) rodZ(c, z0, z1, 5.7, (x, y, z, a) => (z === z0 + 1 && Math.floor(a * 2.5 + 8) % 2 === 0 ? J(P.rust[4], x, y, z, 929, 0.04) : rust(x, y, z)));

  // Crossed bones, run through behind the jaw so an end stands out past each corner.
  longBone([-25, 0, 89], [31, 0, 164], 2.6, 0);
  longBone([25, 0, 89], [-31, 0, 164], 2.6, 40);

  // The yoke: an iron bar through the teeth with a heavy striking block on each end.
  const inBlock = (px, py, pz) => {
    const ax = Math.abs(px);
    const ay = Math.abs(py);
    const dz = pz - 119;
    if (ax < 13 || ax > 37) return 0;
    const cap = ax > 32;
    const hy = cap ? 15 : 13.5;
    const hz = cap ? 16.5 : 15;
    if (ay > hy || Math.abs(dz) > hz) return 0;
    if (ay + Math.abs(dz) > hy + hz - 3.2) return 0;
    if (ax > 36 && (ay > hy - 1.5 || Math.abs(dz) > hz - 1.5)) return 0;
    return cap ? 2 : 1;
  };
  fill(c, -38, 37, -16, 15, 102, 136, (px, py, pz, x, y, z) => {
    const k = inBlock(px, py, pz);
    if (!k) return null;
    const ax = Math.abs(px);
    const ay = Math.abs(py);
    const dz = Math.abs(pz - 119);
    if (k === 2) return ax < 33.2 || ax > 36 ? J(P.rust[0], x, y, z, 930, 0.05) : rust(x + 9, y, z);
    // Riveted plates on the flanks, pitted and flaking.
    const flank = !inBlock(px, py + Math.sign(py), pz) || !inBlock(px, py, pz + Math.sign(pz - 119));
    if (flank && (Math.abs(ax - 22.5) < 0.6 || Math.abs(Math.max(ay, dz) - 6.5) < 0.6 && false)) return J(P.rust[0], x, y, z, 931, 0.04);
    if (flank && (Math.round(ax) === 16 || Math.round(ax) === 29) && (Math.round(dz) % 7 === 3 || Math.round(ay) % 7 === 3)) return J(0x8f8472, x, y, z, 932, 0.04);
    return hash3(x >> 1, y >> 1, z >> 1, 933) < 0.1 ? J(P.rust[0], x, y, z, 934, 0.05) : rust(x, y, z);
  });

  // The skull, a face on each flat so it glares whichever way the hammer is carried.
  const skull = (px, py, pz) => {
    const ax = Math.abs(px);
    const ay = Math.abs(py);
    if ((px / 16) ** 2 + (py / 17.2) ** 2 + ((pz - ZS) / 15) ** 2 <= 1) return 1;
    if (pz >= 122 && pz < 136 && (ax / 12.6) ** 4 + (ay / 15.6) ** 4 <= 1) return 2;
    if (pz >= 106 && pz < 117) {
      const w = lerp(8.2, 11.6, (pz - 106) / 11);
      if ((ax / w) ** 4 + (ay / (w + 3.4)) ** 4 <= 1) return 3;
    }
    if (pz >= 117 && pz < 122 && ax < 11 && ay < 13.2) return 4;
    return 0;
  };
  fill(c, -17, 16, -18, 17, 105, 157, (px, py, pz, x, y, z) => {
    const k = skull(px, py, pz);
    if (!k) return null;
    const ax = Math.abs(px);
    const ay = Math.abs(py);
    if (k === 4) return ay > 9 ? rust(x, y, z) : P.pit;
    // Eye sockets: deep pits with gravefire at the back.
    const er = Math.hypot((ax - 6.6) / 4.9, (pz - 138.5) / 4.4);
    if (er < 1 && ay > 8.5) {
      if (ay > 12.2) return null;
      if (ay > 10.4) return er < 0.72 ? { c: er < 0.36 ? P.fireCore : P.fireHi, g: true } : P.pit;
      return er < 0.8 ? { c: P.fire, g: true } : P.pit;
    }
    if (er < 1.28 && ay > 12) return J(P.bone[0], x, y, z, 935, 0.03);
    // Nose: a notched hollow.
    if (pz > 124.5 && pz < 132.5 && ax < (132.5 - pz) * 0.42 + 0.4 && ay > 10) return ay > 13 ? null : P.pit;
    // Teeth, clenched on the bar.
    if ((k === 2 && pz < 125.2) || (k === 3 && pz > 113.8)) {
      if (ay > 12.4 && ax < 10.4) return Math.floor((px + 40) / 1.5) % 2 ? J(P.bone[3], x, y, z, 936, 0.02) : J(0x3a2f20, x, y, z, 937, 0.03);
    }
    const open = !skull(px, py + Math.sign(py), pz) || !skull(px + Math.sign(px), py, pz) || !skull(px, py, pz + 1);
    if (!open) return P.bone[1];
    if (ridge(x, y, z, 0.1, 938) < 0.016 && pz > 128) return J(P.stain, x, y, z, 939, 0.04);
    // Cheekbone shadow and a brow line.
    if (k === 2 && pz > 133 && ay > 13) return bone(x, y, z, -1);
    return bone(x, y, z, k === 1 && pz > ZS + 6 ? 1 : 0);
  });
  // The bar shows as a dark line in the bite.
  fill(c, -13, 12, -16, 15, 118, 120, (px, py, pz, x, y, z) => (Math.abs(py) > 12.6 && Math.abs(py) < 15 && Math.abs(px) < 12.4 ? rust(x, y, z + 3) : null));

  // A split crown, and gravefire licking up out of it.
  for (let x = -9; x <= 8; x++) {
    const y = Math.round(Math.sin(x * 0.9) * 2.2);
    for (let z = 158; z > 140; z--) if (c.has(x, y, z)) { c.set(x, y, z, x & 1 ? P.fireHi : P.fire, true); break; }
  }
  for (const [bx, by, h, r, ph] of [[0, 0, 15, 3.4, 0], [-6, 3, 9, 2.4, 1.7], [6, -3, 10, 2.5, 3.1], [3, 7, 7, 2, 4.4], [-3, -7, 8, 2.1, 5.2]]) {
    tube(c, curve((t) => [bx + Math.sin(t * 4 + ph) * 1.8 * t, by + Math.cos(t * 3.4 + ph) * 1.6 * t, 152 + t * h], h), (t) => lerp(r, 0.5, t ** 0.8), (t, d) => ({ c: t < 0.35 && d < 0.6 ? P.fireCore : t < 0.7 ? P.fireHi : P.fire, g: true }));
  }
  // The curse seeps through the cracked iron.
  veins(c, (x, y, z) => Math.abs(x) > 13 && z > 102 && z < 136, { scale: 0.09, width: 0.018, glow: P.fire, hot: P.fireHi, seed: 940 });
  return finish(K, c);
}

/* ------------------------------------------------------------------ */
/* Orc Scout: Orc Breaker                                              */
/* ------------------------------------------------------------------ */

const ORC = {
  iron: [0x34363a, 0x4a4d52, 0x666a70, 0x8e9298],
  rust: 0x5e4334,
  ivory: [0xa39373, 0xcbbd9b, 0xe4d9bc, 0xf5edd9],
  leather: [0x24160f, 0x342117, 0x452d1f, 0x573a28],
  hide: [0x4c3524, 0x5f4530, 0x73553a],
  fur: [0x2b2622, 0x3d3530, 0x51463f, 0x7f7268],
  wood: [0x3a281a, 0x4a3524, 0x5a4230],
};

/** Orc Breaker: a lopsided slab of hammered iron plates with a boar tusk lashed on for a beak. */
function orcHammer(K) {
  const P = ORC;
  const c = K.ctx();
  const ZC = 130;
  const TUSK = { root: P.ivory[0], body: P.ivory[1], tip: P.ivory[3] };
  const iron = (x, y, z, k) => J(P.iron[k], x, y, z, 950, 0.05);

  // Haft: a rough-cut limb, never straightened.
  rodZ(c, -8, ZC - 16, (z) => 4.3 + 0.7 * (vnoise(z * 0.12, 0, 0, 951) - 0.5), (x, y, z, a) => {
    if (hash3(Math.floor(a * 1.3 + 9), z >> 3, 0, 952) < 0.05) return J(P.wood[0], x, y, z, 953, 0.04);
    return J(P.wood[1 + ((Math.floor(a * 2.3 + 9) + (z >> 5)) & 1)], x, y, z, 954, 0.05);
  });
  // Broad hide strips for the hands, edge over edge.
  rodZ(c, -5, 46, 5, (x, y, z, a) => {
    const v = (((z + a * 2.2 + 64) % 9) + 9) % 9;
    const turn = Math.floor((z + a * 2.2 + 64) / 9);
    return J(v < 1 ? P.leather[0] : v < 2 ? P.hide[2] : P.hide[turn & 1], x, y, z, 955, 0.05);
  });
  for (const z of [-6, 47]) rodZ(c, z, z + 1, 5.6, (x, y, zz) => J(P.leather[1], x, y, zz, 956, 0.05));
  // Butt: an iron shoe hammered to a point.
  rodZ(c, -13, -7, 5.6, (x, y, z, a) => (z === -10 && Math.floor(a * 2 + 8) % 2 === 0 ? iron(x, y, z, 3) : iron(x, y, z, z === -7 || z === -13 ? 0 : 1)));
  cone(c, [0, 0, -13], [0.12, 0, -1], 11, 4.4, (t, x, y, z) => iron(x, y, z, t > 0.7 ? 3 : t > 0.35 ? 2 : 1));
  // Iron langets nailed down the haft under the head.
  for (let z = 92; z <= ZC - 16; z++) for (const s of [-1, 1]) for (let x = -2; x <= 1; x++) c.set(x, s > 0 ? 5 : -6, z, (z - 92) % 6 === 2 && (x === -1 || x === 0) ? P.iron[3] : iron(x, s, z, z === 92 ? 0 : 1));
  // A string of teeth and a lashed trophy bone.
  rodZ(c, 85, 86, 5.5, (x, y, z) => J(P.leather[2], x, y, z, 957, 0.05));
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + 0.4;
    const l = 6 + hash3(i, 0, 0, 958) * 4;
    cone(c, [Math.cos(a) * 6, Math.sin(a) * 6, 85], [Math.cos(a) * 0.25, Math.sin(a) * 0.25, -1], l, 1.9, (t, x, y, z) => J(P.ivory[t > 0.6 ? 3 : t < 0.2 ? 0 : 2], x, y, z, 959, 0.03));
  }
  tube(c, curve((t) => [7.5 + t * 1.5, -1 + t * 2, 54 + t * 24], 24), (t) => 1.9 + 1.5 * Math.max(0, Math.abs(t - 0.5) * 2 - 0.72) / 0.28, (t, d, x, y, z) => J(P.ivory[t < 0.1 || t > 0.9 ? 2 : 1], x, y, z, 960, 0.04));
  for (const z of [60, 72]) rodZ(c, z, z + 2, 5.4, (x, y, zz, a) => J(P.leather[(zz + Math.floor(a * 2 + 8)) & 1 ? 2 : 3], x, y, zz, 961, 0.05));
  for (const z of [60, 72]) tube(c, curve((t) => [8 + Math.cos(t * 6.283) * 2.9, (z - 60) / 12 + Math.sin(t * 6.283) * 2.9, z + 1], 19), 1, (t, d, x, y, zz) => J(P.leather[3], x, y, zz, 962, 0.05));

  // The slab: taller at the face than at the back, the face itself split to a chipped wedge.
  const X0 = -10;
  const X1 = 33;
  const lim = (px) => {
    const u = (px - X0) / (X1 - X0);
    const nick = px > 9 && px < 13 ? 2.5 : px > 17 && px < 19 ? 1.2 : 0;
    return [ZC - 14 - 9 * u, ZC + 13 + 7 * u * u - nick, 12.5 + 2 * u];
  };
  const slab = (px, py, pz) => {
    if (px < X0 || px > X1) return 0;
    const [zl, zh, hy] = lim(px);
    const band = (px >= 22 && px < 27) || px < X0 + 4;
    const g = band ? 1.6 : 0;
    const ay = Math.abs(py);
    if (pz < zl - g || pz > zh + g || ay > hy + g) return 0;
    if (Math.min(pz - zl + g, zh + g - pz) + (hy + g - ay) < 2.6) return 0;
    if (px > 27) {
      // Wedge face, with bites out of the edge.
      const w = px - 27;
      const chip = Math.max(0, vnoise(py * 0.3 + 5, pz * 0.3, 2, 963) - 0.56) * 14;
      if (ay > hy - w * 0.85 - chip * 0.4 + 1) return 0;
      if (w > 6 - chip - Math.max(0, Math.abs(pz - ZC - 1) - 16) * 0.5) return 0;
    }
    return band ? 2 : 1;
  };
  fill(c, X0, X1, -17, 16, ZC - 26, ZC + 23, (px, py, pz, x, y, z) => {
    const k = slab(px, py, pz);
    if (!k) return null;
    const open = !slab(px, py + Math.sign(py), pz) || !slab(px, py, pz + 1) || !slab(px, py, pz - 1) || !slab(px + 1, py, pz) || !slab(px - 1, py, pz);
    if (!open) return P.iron[1];
    if (k === 2) {
      // Straps: black iron with a row of dome rivets.
      const along = Math.round(Math.abs(py) > lim(px)[2] ? pz : py * 1.01 + 300);
      const mid = px < 0 ? Math.abs(px - (X0 + 2)) < 1 : Math.abs(px - 24.5) < 1;
      return mid && ((along % 6) + 6) % 6 < 2 ? iron(x, y, z, 3) : iron(x, y, z, 0);
    }
    if (px > 27) return hash3(x >> 1, y >> 1, z >> 1, 964) < 0.2 ? iron(x, y, z, 1) : iron(x, y, z, px > 30 ? 3 : 2);
    // Plates beaten flat and butted together: each a different iron, dark at the seams.
    const s1 = px - (6 + (pz - ZC) * 0.22);
    const s2 = pz - (ZC + 2 - px * 0.16);
    if (Math.abs(s1) < 0.7 || (Math.abs(s2) < 0.7 && s1 > 0)) return J(P.iron[0], x, y, z, 965, 0.04);
    const plate = (s1 > 0 ? 1 : 0) + (s2 > 0 && s1 > 0 ? 2 : 0);
    if ((Math.abs(Math.abs(s1) - 2.5) < 0.6 && ((Math.round(pz) % 7) + 7) % 7 === 0) || (s1 > 2 && Math.abs(Math.abs(s2) - 2.5) < 0.6 && ((Math.round(px) % 6) + 6) % 6 === 0)) return iron(x, y, z, 3);
    const n = vnoise(x * 0.2, y * 0.2, z * 0.2, 966);
    const base = [P.iron[1], P.iron[2], mix(P.iron[1], P.rust, 0.45), P.iron[1]][plate];
    return J(n > 0.7 ? mix(base, P.rust, 0.5) : n < 0.28 ? shade(base, 0.85) : base, x, y, z, 967, 0.05);
  });
  // Dome rivet heads standing proud of the plates.
  for (const s of [-1, 1]) for (const [x, dz] of [[1, -11], [1, 9], [14, -15], [15, 13], [19, -3], [9, 1]]) c.set(x, s > 0 ? Math.floor(lim(x)[2]) + 1 : -Math.floor(lim(x)[2]) - 2, ZC + dz, P.iron[3]);
  // Crude spikes hammered through the crown and the chin, none of them true.
  for (const [x, up, len, r, lean] of [[5, 1, 9, 3.6, -0.15], [16, 1, 15, 4.6, 0.12], [15, -1, 9, 3.8, 0.2]]) {
    const z0 = up > 0 ? lim(x)[1] : lim(x)[0];
    cone(c, [x, 0, z0 - up * 2], [lean, 0, up], len + 2, r, (t, xx, y, z) => iron(xx, y, z, t > 0.72 ? 3 : t < 0.2 ? 0 : 1));
  }

  // The beak: a boar tusk socketed in the back of the slab and lashed down with hide.
  const beak = (t) => {
    const a = t * 1.55;
    return [X0 + 2 - 31 * Math.sin(a), 0, ZC + 4 - 29 * (1 - Math.cos(a))];
  };
  horn(c, curve(beak, 50), 8.2, 0.8, TUSK, { ridges: 9, seed: 968, tipFrom: 0.86 });
  for (const [t0, t1, k] of [[0.07, 0.12, 2], [0.15, 0.2, 3], [0.23, 0.27, 2]]) tube(c, curve((t) => beak(lerp(t0, t1, t)), 4), (t) => lerp(8.2, 0.8, lerp(t0, t1, t) ** 0.9) + 1.1, (t, d, x, y, z) => (d > 0.8 ? J(P.leather[(x + y + z) % 5 === 0 ? k - 1 : k], x, y, z, 969, 0.05) : null));
  // Thongs crossed over the socket strap.
  for (const s of [-1, 1]) for (let x = X0 - 1; x <= X0 + 9; x++) for (let z = ZC - 16; z <= ZC + 14; z++) {
    const y = s > 0 ? Math.floor(lim(x + 0.5)[2] + (x < X0 + 4 ? 1.6 : 0)) + 1 : -Math.floor(lim(x + 0.5)[2] + (x < X0 + 4 ? 1.6 : 0)) - 2;
    if (!c.has(x, y - s, z)) continue;
    const a = (((x * 1.6 + z) % 12) + 12) % 12;
    const b = (((x * 1.6 - z) % 12) + 12) % 12;
    if (a < 2 || b < 2) c.set(x, y, z, J(P.leather[a < 2 && b < 2 ? 3 : 2], x, y, z, 970, 0.05));
  }
  // A second tusk, snapped short, above the first.
  horn(c, curve((t) => [X0 + 3 - t * 13, 0, ZC + 13 + t * 9 + t * t * 3], 16), 4.6, 2.6, { root: P.ivory[0], body: P.ivory[1], tip: P.ivory[0] }, { ridges: 4, seed: 971, tipFrom: 0.9 });
  // Wolf-fur ruff under the head.
  rodZ(c, ZC - 22, ZC - 16, 6.4, (x, y, z) => J(P.leather[1], x, y, z, 972, 0.05));
  furRing(c, ZC - 18, 6.2, 10, P.fur, 973, 1.1, 0.75);
  return finish(K, c);
}

/* ------------------------------------------------------------------ */
/* Demon Knight: Hellforged Ruin                                       */
/* ------------------------------------------------------------------ */

const demonPlate = (x, y, z, k = 0) => J(pick(DEMON.plate, x >> 2, y >> 2, z >> 2, 980 + k), x, y, z, 981 + k, 0.08);
const demonEdge = (x, y, z) => J(hash3(x, y, z, 982) < 0.3 ? DEMON.steelHi : DEMON.edge, x, y, z, 983, 0.06);

/** A black steel haft half: spiked collars, an ember seam and a talon pommel. `half` -1/0/1 limits it to one side of x. */
function demonHaft(c, z0, z1, half = 0) {
  const D = DEMON;
  const keep = (x) => !half || (half < 0 ? x < 0 : x >= 0);
  rodZ(c, z0, z1, 4.1, (x, y, z, a) => (keep(x) ? (Math.floor(a * 1.9 + 8) % 3 === 0 ? J(D.steel[4], x, y, z, 984, 0.05) : J(pick(D.steel, 0, Math.floor(a * 1.9 + 8), z >> 3, 985), x, y, z, 986, 0.05)) : null));
}

/** Hellforged Ruin: the Demon Knight's horned helm for a head, jaws full of hellfire, a ripping spike behind. */
function demonHammer(K) {
  const D = DEMON;
  const c = K.ctx();
  const ZC = 131;
  const HORN = { root: D.spike[3], body: D.spike[0], tip: D.spikeTip };

  demonHaft(c, -8, ZC - 20);
  rodZ(c, -3, 46, 4.8, (x, y, z, a) => {
    const v = (((z * 0.3 - a / Math.PI * 1.0 + 64) % 2) + 2) % 2;
    return J(v % 1 < 0.14 ? D.leatherLo : v < 1 ? D.leather : D.leatherHi, x, y, z, 987, 0.05);
  });
  // Spiked collars up the haft, each with an ember bead between the points.
  for (const [z, r] of [[-5, 5.8], [48, 5.8], [72, 5.6], [96, 5.8]]) {
    rodZ(c, z - 1, z + 1, r, (x, y, zz) => (zz === z ? demonEdge(x, y, zz) : demonPlate(x, y, zz)));
    if (z < 0) continue;
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + (z === 72 ? Math.PI / 4 : 0);
      cone(c, [Math.cos(a) * r, Math.sin(a) * r, z], [Math.cos(a), Math.sin(a), 0.5], 6, 2, (t, x, y, zz) => (t > 0.6 ? D.spikeTip : J(D.spike[2], x, y, zz, 988, 0.06)));
    }
  }
  for (let z = 52; z < 94; z++) if (z % 4 < 2 && Math.abs(z - 72) > 4) for (const [x, y] of [[4, 0], [-5, -1]]) c.set(x, y, z, z % 8 < 2 ? D.glowMid : D.glow, true);
  // Pommel: a talon cage round a coal.
  rodZ(c, -10, -7, 5.2, (x, y, z) => demonPlate(x, y, z, 1));
  ball(c, 0, 0, -13, 3.6, (x, y, z, d) => (d < 0.5 ? D.glowCore : d < 0.8 ? D.glowHi : D.glowMid));
  c.each((x, y, z, col, g) => { if (z < -9 && z > -18 && !g && Math.hypot(x, y, z + 13) < 3.7) c.set(x, y, z, col, true); });
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    tube(c, curve((t) => [Math.cos(a) * (5 - 4.6 * t * t + Math.sin(t * Math.PI) * 1.5), Math.sin(a) * (5 - 4.6 * t * t + Math.sin(t * Math.PI) * 1.5), -9 - t * 14], 15), (t) => lerp(1.9, 0.6, t), (t, d, x, y, z) => (t > 0.8 ? D.spikeTip : J(D.spike[0], x, y, z, 989, 0.06)));
  }

  // The helm, looking down +x: skull, snout to the striking face, and a slung jaw.
  const head = (px, py, pz) => {
    const ay = Math.abs(py);
    const dz = pz - ZC;
    // Jaw: hinged at the back, hanging open a crack.
    if (px > -8 && px < 30 && dz < -13.5 && dz > -23 + Math.max(0, px - 18) * 0.45 && ay < 11.5 - Math.max(0, px - 22) * 0.3) {
      if (ay + (-13.5 - dz) * 0 > 11.5) return 0;
      if (dz < -21 + Math.max(0, px - 18) * 0.45 && ay > 9.5) return 0;
      return 3;
    }
    if (px >= -15 && px <= 10) {
      const hz1 = 16 - Math.max(0, -9 - px) * 0.9;
      if (ay <= 14 && dz >= -11.5 && dz <= hz1 && ay + Math.max(0, dz - hz1 + 5) < 16.5) return 1;
    }
    if (px > 10 && px <= 31) {
      const hy = 12.5 - (px - 10) * 0.07;
      const top = 11 - (px - 10) * 0.32;
      if (ay <= hy && dz >= -11.5 && dz <= top && ay + Math.max(0, dz - top + 4) < hy + 1.5) return px > 27 ? 4 : 2;
    }
    // Brow: a heavy plate overhanging each eye.
    if (px >= 1 && px <= 17 && ay <= 16 && ay > 9 && dz >= 7.5 + (px - 1) * -0.18 && dz <= 12.5 - (px - 1) * 0.2) return 5;
    return 0;
  };
  fill(c, -16, 31, -17, 16, ZC - 24, ZC + 17, (px, py, pz, x, y, z) => {
    const k = head(px, py, pz);
    if (!k) return null;
    const ay = Math.abs(py);
    const dz = pz - ZC;
    const sy = Math.sign(py);
    const side = !head(px, py + sy, pz);
    // The striking face: a raised rim round a branded sigil.
    if (k === 4 && !head(px + 1, py, pz)) {
      const rim = !head(px, py + sy * 2, pz) || !head(px, py, pz + 2) || !head(px, py, pz - 2);
      if (rim) return demonEdge(x, y, z);
      const v = Math.abs(ay - (dz + 9) * 0.5);
      if ((v < 1.1 && dz > -8 && dz < 4) || (Math.abs(dz - 1) < 1 && ay < 7.5)) return { c: v < 0.5 ? D.glowHi : D.glow, g: true };
      return J(D.deep + 0x0a0a0c, x, y, z, 990, 0.1);
    }
    if (k === 5) return side || !head(px, py, pz + 1) ? demonEdge(x, y, z) : demonPlate(x, y, z, 2);
    if (side && k !== 3) {
      // Slanted burning eye under the brow.
      const e = (px - 3) / 12;
      if (e > 0 && e < 1 && dz > 1.6 + e * 1.2 && dz < 2.4 + e * 1.2 + (1 - e) * 5.2 * Math.min(1, e * 5)) return { c: e > 0.3 && e < 0.75 && dz < 5.5 ? D.glowCore : e < 0.2 ? D.glow : D.glowHi, g: true };
    }
    // Hellfire in the gape, seen between the fangs.
    if (dz > -15.6 && dz < -11.5 + 2 && px > -2 && px < 28) {
      if (k === 3 && dz > -15.5 && ay > 5) return null;
      if (dz < -9.5 && ay > 9.5 && k !== 3) return { c: hash3(x, y, z, 991) < 0.35 ? D.glowHi : D.glowMid, g: true };
    }
    if (k === 3 && dz > -15.5) return { c: hash3(x, y, z, 992) < 0.3 ? D.glowCore : D.glowHi, g: true };
    // Plate seams.
    if (side && (Math.abs(px - 10.5) < 0.6 || Math.abs(px + 6.5) < 0.6 || (px > 10 && Math.abs(dz - 2.5 + (px - 10) * 0.15) < 0.6))) return J(D.deep + 0x060608, x, y, z, 993, 0.1);
    return demonPlate(x, y, z, k);
  });
  // Fangs across the gape: steel wedges, upper and lower interleaved.
  for (const s of [-1, 1]) {
    for (const [x, len, up] of [[3, 4, 0], [9, 5, 0], [15, 5, 0], [21, 6, 0], [26, 5, 0], [6, 3, 1], [12, 4, 1], [18, 4, 1], [24, 4, 1]]) {
      for (let k = 0; k < len; k++) {
        const w = Math.max(0, Math.round(1.6 * (1 - k / len)));
        for (let q = -w; q <= w; q++) for (const yy of s > 0 ? [10, 11] : [-11, -12]) c.set(x + q, yy, up ? ZC - 16 + k : ZC - 12 - k, k >= len - 2 ? D.spikeTip : J(D.steelHi, x + q, yy, k, 994, 0.06));
      }
    }
  }
  // Two great fangs flank the striking face.
  for (const s of [-1, 1]) cone(c, [28, s * 9.5, ZC - 11], [0.25, 0, -1], 10, 2.6, (t, x, y, z) => (t > 0.6 ? D.spikeTip : J(D.steelHi, x, y, z, 995, 0.06)));

  // Horns: off the temples, back and out, then hooking up and forward.
  for (const s of [-1, 1]) {
    horn(c, curve((t) => [-3 - 21 * Math.sin(t * 2.5) * (1 - t * 0.2), s * (12 + 10 * Math.sin(t * 2.3)), ZC + 11 + 30 * t ** 1.15], 50), 6.4, 0.7, HORN, { ridges: 8, seed: 996, tipFrom: 0.88 });
    rodX(c, -9, 3, s * 12, ZC + 12, 7.4, (x, y, z, d) => (c.has(x, y, z) ? null : d > 0.7 ? demonEdge(x, y, z) : demonPlate(x, y, z, 3)));
  }
  // Crest of spines between them.
  for (const [x, len] of [[8, 5], [2, 8], [-5, 10], [-11, 7]]) cone(c, [x, 0, ZC + 15 - Math.max(0, -9 - x) * 0.9], [-0.45, 0, 1], len, 2.6, (t, xx, y, z) => (t > 0.65 ? D.spikeTip : J(D.spike[0], xx, y, z, 997, 0.06)), 0.5, 0.7);

  // The back spike: a hooked, ragged blade for pulling a shield down.
  fill(c, -42, -15, -6, 5, ZC - 16, ZC + 14, (px, py, pz, x, y, z) => {
    const t = (-15 - px) / 27;
    if (t < 0 || t > 1) return null;
    const zc = ZC + 2 - t * t * 13;
    const hz = lerp(11, 0.9, t ** 0.8) + (Math.floor(px + 60) % 6 < 2 && t < 0.75 ? -2.2 : 0);
    const dz = pz - zc;
    const hy = lerp(5.5, 0.9, t) * (1 - (Math.abs(dz) / Math.max(1, hz)) ** 1.5 * 0.75);
    if (Math.abs(dz) > hz || Math.abs(py) > hy) return null;
    if (Math.abs(dz) > hz - 1.4 || t > 0.86) return J(D.spikeTip, x, y, z, 998, 0.05);
    if (Math.abs(dz) < 1 && t < 0.7 && Math.abs(py) > hy - 1.2) return { c: (x & 3) === 0 ? D.glowHi : D.glow, g: true };
    return demonPlate(x, y, z, 4);
  });
  rodX(c, -18, -15, 0, ZC + 1, 12.5, (x, y, z, d) => (Math.abs(y + 0.5) > 13 ? null : d > 0.8 ? demonEdge(x, y, z) : demonPlate(x, y, z, 5)));
  // Collar under the helm.
  rodZ(c, ZC - 26, ZC - 20, 6.6, (x, y, z) => (z === ZC - 23 ? demonEdge(x, y, z) : demonPlate(x, y, z, 6)));

  edgeLight(c, (x, y, z, v) => z > ZC - 24 && x > -16 && x < 28 && (v & 0xff) < 0x50 && ((v >> 16) & 0xff) < 0x50, demonEdge, 3);
  // Hellfire fissures through the black plate.
  veins(c, (x, y, z, v) => z > ZC - 24 && z < ZC + 17 && x > -16 && x < 28 && ((v >> 16) & 0xff) < 0x48, { scale: 0.1, width: 0.03, glow: D.crack, hot: D.glowMid, seed: 999 });
  return finish(K, c);
}

/* ------------------------------------------------------------------ */
/* Keep Warden: Fieldwarden Balance                                    */
/* ------------------------------------------------------------------ */

/** Fieldwarden Balance: one head, two armies. Dawnspire's white-and-gold block on +x, Hellspire's black claw on -x. */
function wardenHammer(K) {
  const H = HOLY;
  const D = DEMON;
  const c = K.ctx();
  const ZC = 131;
  const white = (x, y, z, k = 0) => J(pick(H.plate, x >> 2, y >> 2, z >> 2, 1010 + k), x, y, z, 1011 + k, 0.03);
  const gold = (x, y, z, s = 0) => (((x + y + z) & 3) === 0 ? J(H.goldHi, x, y, z, 1012 + s, 0.03) : J(H.gold, x, y, z, 1013 + s, 0.04));
  const goldLo = (x, y, z) => J(H.goldLo, x, y, z, 1014, 0.04);
  const HORN = { root: D.spike[3], body: D.spike[0], tip: D.spikeTip };

  // Haft split down its length: black steel on the dark side, white enamel on the light.
  rodZ(c, -8, ZC - 20, 4.1, (x, y, z, a) => {
    if (x < 0) return Math.floor(a * 1.9 + 8) % 3 === 0 ? J(D.steel[4], x, y, z, 1015, 0.05) : J(pick(D.steel, 0, Math.floor(a * 1.9 + 8), z >> 3, 1016), x, y, z, 1017, 0.05);
    return z % 12 === 0 ? goldLo(x, y, z) : white(x, y, z, 1);
  });
  // Grip: black and white leather laid in alternate turns.
  rodZ(c, -3, 46, 4.8, (x, y, z, a) => {
    const v = (((z * 0.16 + a / Math.PI + 64) % 2) + 2) % 2;
    if (v % 1 < 0.1) return J(0x6a6e78, x, y, z, 1018, 0.04);
    return v < 1 ? J(0xd9d9dc, x, y, z, 1019, 0.03) : J(0x24242a, x, y, z, 1020, 0.06);
  });
  for (const [z, r] of [[-5, 5.7], [48, 5.7], [74, 5.4], [98, 5.7]]) rodZ(c, z - 1, z + 1, r, (x, y, zz) => (x < 0 ? (zz === z ? demonEdge(x, y, zz) : demonPlate(x, y, zz)) : zz === z ? gold(x, y, zz) : goldLo(x, y, zz)));
  // Each side marks its own half of the haft: ember beads, and a pale blue inlay.
  for (let z = 54; z < 94; z++) {
    if (Math.abs(z - 74) < 4) continue;
    if (z % 4 < 2) c.set(-5, -1, z, z % 8 < 2 ? D.glowMid : D.glow, true);
    if (z % 6 < 4) c.set(4, 0, z, z % 6 === 1 ? H.glowCore : H.glowHi, true);
  }
  for (const s of [-1, 1]) for (let i = 0; i < 2; i++) cone(c, [-4, s * 4, 48 + i * 50], [-0.8, s, 0.4], 6, 2, (t, x, y, z) => (t > 0.6 ? D.spikeTip : J(D.spike[2], x, y, z, 1021, 0.06)));
  // Pommel: a split sphere, a blue gem and a coal looking out opposite ways.
  ball(c, 0, 0, -12, 6, (x, y, z, d) => (x < 0 ? (d > 0.8 ? demonEdge(x, y, z) : demonPlate(x, y, z)) : d > 0.8 ? gold(x, y, z, 1) : goldLo(x, y, z)));
  ball(c, 5, 0, -12, 2.6, (x, y, z, d) => ({ c: d < 0.5 ? H.glowCore : H.glowHi, g: true }));
  ball(c, -5, 0, -12, 2.6, (x, y, z, d) => ({ c: d < 0.5 ? D.glowCore : D.glowMid, g: true }));
  cone(c, [-2, 0, -17], [-0.5, 0, -1], 8, 2.6, (t, x, y, z) => (t > 0.6 ? D.spikeTip : J(D.spike[0], x, y, z, 1022, 0.06)));
  ball(c, 2.5, 0, -19, 2.6, (x, y, z) => (x < 0 ? null : gold(x, y, z, 2)));

  // Dawnspire half: a squared block of white plate, gold-bound, stepped to the striking face.
  const holy = (px, py, pz) => {
    if (px < 0 || px > 34) return 0;
    const ay = Math.abs(py);
    const az = Math.abs(pz - ZC);
    const band = px >= 3 && px < 8;
    const cap = px >= 26;
    const hy = band ? 15.5 : cap ? 14.5 : 13;
    const hz = band ? 18.5 : cap ? 17.5 : 16;
    if (ay > hy || az > hz) return 0;
    if (ay > hy - 2 && az > hz - 2) return 0;
    if (px > 32 && (ay > hy - 2 || az > hz - 2)) return 0;
    return band ? 2 : cap ? 3 : 1;
  };
  const crossAt = (u, v, len, arm, at) => {
    const dv = Math.abs(u) <= 1.5 && Math.abs(v) <= len ? 0 : Math.max(Math.abs(u) - 1.5, Math.abs(v) - len);
    const dh = Math.abs(v - at) <= 1.5 && Math.abs(u) <= arm ? 0 : Math.max(Math.abs(v - at) - 1.5, Math.abs(u) - arm);
    return Math.min(dv, dh);
  };
  const crossCol = (d, x, y, z) => (d <= 0 ? { c: (x + y + z) & 1 ? H.glowCore : H.glowHi, g: true } : d <= 1 ? { c: H.glow, g: true } : null);
  fill(c, 0, 33, -16, 15, ZC - 19, ZC + 18, (px, py, pz, x, y, z) => {
    const k = holy(px, py, pz);
    if (!k) return null;
    const dz = pz - ZC;
    const sy = Math.sign(py);
    if (k === 2) return px < 4 || px > 7 ? goldLo(x, y, z) : gold(x, y, z, 3);
    if (!holy(px + 1, py, pz)) {
      // The striking face: a blue cross let into a gold-framed panel.
      const rim = !holy(px, py + sy * 2, pz) || !holy(px, py, pz + 2) || !holy(px, py, pz - 2);
      if (rim) return gold(x, y, z, 4);
      return crossCol(crossAt(py, dz, 11, 7, 3), x, y, z) || white(x, y, z, 2);
    }
    if (k === 3) return px < 27 || !holy(px, py + sy * 2, pz) && !holy(px, py, pz + Math.sign(dz) * 2) ? gold(x, y, z, 5) : white(x, y, z, 3);
    if (!holy(px, py + sy, pz)) {
      // Flank: the cross again, on a sunk panel.
      const u = px - 17;
      if (Math.abs(u) > 7.5 || Math.abs(dz) > 13.5) return white(x, y, z, 4);
      if (Math.abs(u) > 6.5 || Math.abs(dz) > 12.5) return gold(x, y, z, 6);
      return crossCol(crossAt(u, dz, 10, 5, 3), x, y, z) || J(H.plateLo, x, y, z, 1023, 0.03);
    }
    if (!holy(px, py, pz + Math.sign(dz))) return Math.abs(px - 17) < 1 || Math.abs(py) < 1 ? gold(x, y, z, 7) : white(x, y, z, 5);
    return white(x, y, z, 6);
  });
  // A gold wing-fin for a crest on the light side.
  fill(c, 2, 26, -2, 1, ZC + 16, ZC + 34, (px, py, pz, x, y, z) => {
    const u = (px - 2) / 23;
    const h = 17 * (1 - u) ** 0.7 * (0.8 + 0.2 * Math.cos(u * 14));
    const dz = pz - (ZC + 16);
    if (dz > h || dz < 0) return null;
    if (Math.abs(py) > 1 && dz > h - 3) return null;
    return dz > h - 1.6 || px < 3.4 ? gold(x, y, z, 8) : (Math.floor(px * 0.9 + dz * 0.5) % 4 === 0 ? goldLo(x, y, z) : gold(x, y, z, 9));
  });

  // Hellspire half: black plate drawn out to a three-clawed face, saw-backed, cracked with ember.
  const dark = (px, py, pz) => {
    if (px >= 0 || px < -27) return 0;
    const t = -px / 27;
    const ay = Math.abs(py);
    const az = Math.abs(pz - ZC);
    const saw = ((Math.floor(-px) % 7) + 7) % 7;
    const hz = 18.5 - t * 4 + (saw < 3 && px < -3 ? 3 - saw : 0) * 1.4;
    const hy = 14.5 - t * 3.5;
    if (ay > hy || az > hz) return 0;
    if (ay + az * 0.6 > hy + hz * 0.6 - 3) return 0;
    return 1;
  };
  fill(c, -27, -1, -16, 15, ZC - 24, ZC + 23, (px, py, pz, x, y, z) => {
    if (!dark(px, py, pz)) return null;
    const dz = pz - ZC;
    const sy = Math.sign(py);
    if (!dark(px, py + sy, pz)) {
      // A burning eye on each flank, answering the cross.
      const e = (-px - 6) / 13;
      if (e > 0 && e < 1 && dz > -1 + e * 3 && dz < 0.5 + e * 3 + (1 - e) * 6 * Math.min(1, e * 4)) return { c: e > 0.25 && e < 0.7 && dz < 4.5 ? D.glowCore : D.glowHi, g: true };
      if (Math.abs(px + 21.5) < 0.6 || Math.abs(px + 3.5) < 0.6) return J(D.deep + 0x060608, x, y, z, 1024, 0.1);
    }
    return demonPlate(x, y, z, 7);
  });
  // Three claws for a striking face, and a horn off the crown.
  for (const [y, dz, len] of [[0, 9, 13], [-6, -7, 11], [6, -7, 11]]) cone(c, [-25, y, ZC + dz], [-1, y * 0.02, dz * 0.03], len, 5.2, (t, x, yy, z) => (t > 0.62 ? D.spikeTip : t < 0.15 ? demonEdge(x, yy, z) : J(D.spike[1], x, yy, z, 1025, 0.06)), 0.6);
  horn(c, curve((t) => [-9 - 17 * Math.sin(t * 1.9), 0, ZC + 14 + 25 * t ** 1.1 - 4 * t * t], 34), 5.6, 0.7, HORN, { ridges: 7, seed: 1026, tipFrom: 0.88 });
  cone(c, [-8, 0, ZC - 15], [-0.7, 0, -1], 11, 3.6, (t, x, y, z) => (t > 0.62 ? D.spikeTip : J(D.spike[0], x, y, z, 1027, 0.06)));
  edgeLight(c, (x, y, z, v) => x < -1 && x > -27 && z > ZC - 24 && z < ZC + 24 && ((v >> 16) & 0xff) < 0x48 && (v & 0xff) < 0x50, demonEdge, 3);
  veins(c, (x, y, z, v) => x < -1 && x > -27 && z > ZC - 24 && z < ZC + 24 && ((v >> 16) & 0xff) < 0x48, { scale: 0.11, width: 0.032, glow: D.crack, hot: D.glowMid, seed: 1028 });

  // The seam: a gold-and-iron keel right round the head where the halves are riveted.
  fill(c, -2, 1, -17, 16, ZC - 21, ZC + 20, (px, py, pz, x, y, z) => {
    const ay = Math.abs(py);
    const az = Math.abs(pz - ZC);
    if (ay > 16.5 || az > 20 || (ay > 14.5 && az > 18) || (ay < 14 && az < 17.5)) return null;
    return x < 0 ? demonEdge(x, y, z) : gold(x, y, z, 10);
  });
  rodZ(c, ZC - 26, ZC - 20, 6.6, (x, y, z) => (x < 0 ? (z === ZC - 23 ? demonEdge(x, y, z) : demonPlate(x, y, z, 6)) : z === ZC - 23 ? gold(x, y, z, 11) : goldLo(x, y, z)));
  // A divided jewel on each flank where the two halves meet: blue to the light, ember to the dark.
  for (const s of [-1, 1]) ball(c, 0, s * 15.5, ZC, 4.4, (x, y, z, d) => (d > 0.78 ? (x < 0 ? demonEdge(x, y, z) : gold(x, y, z, 12)) : x < 0 ? { c: d < 0.4 ? D.glowCore : D.glowMid, g: true } : { c: d < 0.4 ? H.glowCore : H.glowMid, g: true }), 1, 0.6, 1);
  return finish(K, c);
}

void mix;
void demonHaft;

export function foeTwoHammers(K) {
  return {
    piratehammer_twohand: () => pirateHammer(K),
    cursedhammer_twohand: () => cursedHammer(K),
    orcwarhammer_twohand: () => orcHammer(K),
    demonhammer_twohand: () => demonHammer(K),
    wardenhammer_twohand: () => wardenHammer(K),
  };
}
