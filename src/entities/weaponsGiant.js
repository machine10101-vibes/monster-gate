/**
 * Gear made from the cyclopes of the Titan's Fold: sun-browned giant's hide stitched with sinew, knucklebones the
 * size of a fist, copper-banded tusk, ash and oak, the stone of the mesa and one burning amber eye.
 *
 * Forged (data/catalog.js): Tuskcleaver (cycsword), the Knucklebone Maul in one hand and in two (cychammer,
 * cychammer_twohand), the Hearthwatch Staff (cycstaff), the Tuskhorn Longbow (cycbow) and the Hearthstone Slab, the
 * shield of the Herdking Hide set (cyclopsset).
 *
 * Rare drops: Hearth-Oak, the King's club (urgothmaul), the Eye of the Cyclops King (urgotheye, a necklace), Brakk's
 * Herding Hook (brakkscythe) and Mogra's Seeing-Stone (mograstaff). The King's Mantle is a cape (capes.js).
 *
 * Conventions match the other held weapons: grip at the origin, the weapon along +z; a blade lies flat in the x-z
 * plane; a maul's striking bar runs along x; a staff head with a face looks out along +y.
 */
import { OGRE } from '../data/cyclopsKing.js';
import { shade, mix } from '../engine/voxel.js';
import { J, lerp, hash3, vnoise, curve, tube, horn, sweep, bowShape, pathBlade } from './monsterKit.js';
import { SHAFT, shaft, sculpt, ball3, limb3, box3, melt3, band, bead } from './staffKit.js';

/** The cyclopes' colours for gear: OGRE (data/cyclopsKing.js) and the copper, tusk and timber they work. */
export const GIANT = {
  hide: 0x9a6f48, hideHi: OGRE.skin ?? 0xb98a5e, hideLo: 0x6e4c30, hideDeep: OGRE.hide ?? 0x5a4028, hidePale: 0xd6b48c,
  sinew: 0xe8dcc0, pelt: 0x5a4028, peltHi: 0x8a6240,
  bone: OGRE.bone ?? 0xe6dcc2, boneHi: 0xf6f0dc, boneLo: 0xb8a888, boneDeep: 0x8c7c60,
  tusk: 0xefe6cc, tuskHi: 0xfffaea, tuskLo: 0xc8b68e, tuskRoot: 0xa08c66,
  copper: 0xc8703a, copperHi: 0xf0a060, copperLo: 0x8a4424,
  rock: OGRE.rock ?? 0x7c6a56, rockHi: OGRE.rockHi ?? 0xb09a80, rockLo: OGRE.rockDeep ?? 0x4a3c30,
  wood: 0x6b4a2c, woodHi: 0x8a6440, woodLo: 0x4a3220, bark: 0x3c2a1c, barkHi: 0x5c4630,
  iron: 0x3a3836, ironHi: 0x6a6660, ironEdge: 0xc8c4ba,
  eye: OGRE.eye ?? 0xffc83a, eyeHi: OGRE.eyeHi ?? 0xfff2b0, eyeDeep: OGRE.eyeDeep ?? 0xd8741a, pupil: 0x2a1408,
};
const P = GIANT;

/** The cyclops theme for the shared builders (hammer grips, shield and book bases). */
export const GIANT_THEME = {
  wrap: P.hide, wrapLo: P.hideLo, wrapHi: P.hideHi, blade: P.tusk, edge: P.tuskHi, dark: P.hideDeep,
  guard: P.copper, guardHi: P.copperHi, glow: P.eye, glow2: P.eyeHi, wood: P.wood, string: P.sinew,
  membrane: P.hide, membraneHi: P.hidePale, claw: P.tusk, horn: P.tusk, hornDark: P.tuskLo,
};

export const G_TUSK = { root: P.tuskRoot, body: P.tusk, tip: P.tuskHi };

/**
 * Marks a sculpt whose glowing voxels are fire or a burning eye: meshGear (humanoid.js) then draws them in their own
 * colour, past the screen's tone curve, which would bleach orange fire to peach.
 */
const hot = (r) => {
  r.M.hot = true;
  return r;
};

/* ------------------------------ materials ------------------------------ */

/** Thick giant's hide: sun-browned, mottled, paler where it has been scraped. */
export function giantHide(x, y, z, seed = 6000) {
  const n = vnoise(x * 0.28, y * 0.28, z * 0.28, seed);
  const c = n < 0.3 ? P.hideLo : n > 0.74 ? P.hideHi : P.hide;
  return J(hash3(x >> 1, y >> 1, z >> 1, seed + 1) < 0.07 ? P.hidePale : c, x, y, z, seed + 2, 0.035);
}
/** Old bone: yellowed in broad stains, polished pale where it has been handled, pitted here and there. */
export function giantBone(x, y, z, seed = 6010) {
  const n = vnoise(x * 0.3, y * 0.3, z * 0.3, seed);
  const pit = hash3(x, y, z, seed + 3) < 0.03;
  return J(pit ? P.boneDeep : n < 0.36 ? P.boneLo : n > 0.7 ? P.boneHi : P.bone, x, y, z, seed + 1, 0.022);
}
/** Ochre paint, as the cyclopes daub it on bone, tusk and timber. It does not glow. */
export const ochre = (x, y, z, seed = 6015) => J(hash3(x, y, z, seed) < 0.28 ? P.copperLo : P.eyeDeep, x, y, z, seed + 1, 0.03);
const mod = (n, m) => ((n % m) + m) % m;
/** Hammered copper, bright along the top of a band. */
export const giantCopper = (x, y, z, seed = 6020) => J(hash3(x, y, z, seed) < 0.22 ? P.copperLo : hash3(x, y, z, seed + 1) > 0.78 ? P.copperHi : P.copper, x, y, z, seed + 2, 0.03);
/** Mesa stone in level beds, cracked here and there. */
export function mesaStone(x, y, z, seed = 6030) {
  const bed = Math.floor((z + vnoise(x * 0.2, y * 0.2, 0, seed) * 3) / 3);
  if (Math.abs(vnoise(x * 0.24, y * 0.24, z * 0.24, seed + 1) - 0.5) < 0.022) return J(P.rockLo, x, y, z, seed + 2, 0.03);
  return J(bed % 3 === 0 ? P.rockHi : bed % 3 === 1 ? P.rock : shade(P.rock, 0.88), x, y, z, seed + 3, 0.04);
}
/** Ash or oak timber with a long grain. */
export const giantWood = (x, y, z, seed = 6040) => J(shade(hash3(x, y, z >> 3, seed) < 0.24 ? P.woodLo : hash3(x, y, z >> 2, seed + 1) > 0.8 ? P.woodHi : P.wood, x + y > 0 ? 1.06 : 0.93), x, y, z, seed + 2, 0.04);

/** A grip of hide wound round the haft, a stitch of sinew spiralling up it. */
function hideGrip(c, z0, z1, r, seed = 6050) {
  shaft(c, z0, z1, r, (x, y, z, ang) => (((Math.round(z * 0.9 + ang * 1.6) % 5) + 5) % 5 === 0 ? J(P.sinew, x, y, z, seed, 0.03) : giantHide(x, y, z, seed + 1)));
}
const copperBand = (c, z, r, h = 2, seed = 6060) => {
  band(c, z, r, P.copper, { h, seed });
  // Bright along its upper lip.
  shaft(c, z + h - 1, z + h - 1, r + 0.5, (x, y, zz) => J(P.copperHi, x, y, zz, seed + 1, 0.03));
};
/** Rings of ochre painted round a haft at each z. */
const paintRings = (c, zs, r, seed = 6065) => { for (const z of zs) shaft(c, z, z, r, (x, y, zz) => ochre(x, y, zz, seed)); };
/** A thong hanging from p, `len` long, a knucklebone tied at its foot. */
function thongBone(c, p, len, seed = 6068) {
  for (let k = 0; k < len; k++) c.set(p[0], p[1], p[2] - k, k % 3 === 2 ? P.hideLo : P.sinew);
  knuckle(c, [p[0] + 0.5, p[1] + 0.5, p[2] - len - 1], 1.6, [0, 0, 1], seed);
}
/** A fist-sized knucklebone: two lobes and a waist, its long axis along `ax`. */
function knuckle(c, p, r, ax = [1, 0, 0], seed = 6070) {
  const [x, y, z] = p;
  const o = ax.map((v) => v * r * 0.8);
  const f = melt3(r * 0.5, ball3(x - o[0], y - o[1], z - o[2], r * 0.82), ball3(x + o[0], y + o[1], z + o[2], r * 0.82), limb3([x - o[0], y - o[1], z - o[2]], [x + o[0], y + o[1], z + o[2]], r * 0.5));
  const n = Math.ceil(r * 2) + 1;
  sculpt(c, [x - n, x + n, y - n, y + n, z - n, z + n].map(Math.floor), f, (q) => giantBone(q.x, q.y, q.z, seed));
}
/** An amber eye: a burning ball with a slit pupil on the face that looks along `face` ('y' or 'z'). */
function amberEye(c, p, r, face = 'y', lit = true) {
  const n = Math.ceil(r) + 1;
  sculpt(c, [p[0] - n, p[0] + n, p[1] - n, p[1] + n, p[2] - n, p[2] + n].map(Math.floor), ball3(p[0], p[1], p[2], r), (q) => {
    const dx = q.px - p[0], dy = q.py - p[1], dz = q.pz - p[2];
    const out = face === 'y' ? Math.abs(dy) : Math.abs(dz);
    const across = Math.abs(dx);
    const along = face === 'y' ? Math.abs(dz) : Math.abs(dy);
    if (out > r * 0.45 && across < Math.max(0.9, r * 0.16) && along < r * 0.62) return P.pupil;
    const d = Math.hypot(dx, dy, dz) / r;
    const col = d < 0.45 ? P.eyeHi : d < 0.86 ? P.eye : P.eyeDeep;
    return lit ? { c: col, g: true } : col;
  });
}

/* ------------------------------ forged weapons ------------------------------ */

/** Tuskcleaver: a king's tusk ground to an edge along its inner curve, notched down the back. */
function cycSword(K) {
  const c = K.ctx();
  hideGrip(c, -6, 10, 2.1, 6100);
  knuckle(c, [0, 0, -9], 2.6, [1, 0, 0], 6101);
  // The copper band at the root, a stub of tusk off each side of it for a guard.
  shaft(c, 10, 14, 3.6, (x, y, z, ang) => (z === 14 ? J(P.copperHi, x, y, z, 6102, 0.03) : z === 10 ? J(P.copperLo, x, y, z, 6102, 0.03) : z === 12 && mod(Math.round(ang * 2.5), 3) === 0 ? J(P.copperHi, x, y, z, 6102, 0.02) : giantCopper(x, y, z, 6102)));
  for (const d of [-1, 1]) horn(c, curve((t) => [d * (3 + t * 7), 0, 12 + t * t * 4], 9), 2, 0.6, G_TUSK, { ridges: 2, seed: 6103 });
  // A knucklebone and a strip of hide swing from the pommel, and teeth are set along the back above the guard.
  thongBone(c, [3, 0, -9], 6, 6110);
  for (let k = 0; k < 7; k++) c.set(-3, 1, -9 - k, k === 6 ? P.hideDeep : giantHide(-3, 1, -9 - k, 6111));
  for (const z of [20, 26, 32]) horn(c, curve((t) => [-3 - t * 4.2, 0, z + t * 3.2], 6), 1.3, 0.4, G_TUSK, { ridges: 1, seed: 6112 + z });
  sweep(c, {
    z0: 15, z1: 94,
    right: (t) => 6.4 * (1 - t ** 2.2) + 0.5,
    left: (t) => 3 * (1 - t ** 1.5) + 0.4,
    bend: (t) => 11 * t ** 2,
    thick: (t) => Math.round(lerp(6, 2, t)),
    paint: (p) => {
      // A notch in the back for every year its owner ruled.
      if (p.side < 0 && p.ed < 1.3 && p.t > 0.1 && p.t < 0.86 && p.z % 9 < 2) return null;
      if (p.t < 0.07) return p.t > 0.055 ? J(P.copperHi, p.x, p.y, p.z, 6104, 0.03) : giantCopper(p.x, p.y, p.z, 6104);
      // The ground edge: a bright bevel, and a line where the grinding stopped.
      if (p.side > 0 && p.ed < 1.4) return J(P.tuskHi, p.x, p.y, p.z, 6105, 0.02);
      if (p.side > 0 && p.ed < 2.4 && p.t > 0.1) return J(P.tuskLo, p.x, p.y, p.z, 6105, 0.02);
      // Two rings of ochre above the collar and the King's eye painted on each flat.
      if ((p.t > 0.1 && p.t < 0.125) || (p.t > 0.15 && p.t < 0.165)) return ochre(p.x, p.y, p.z, 6107);
      if (p.top || p.bot) {
        const de = Math.hypot(p.x + 0.5 - p.xc - 1.4, (p.z - 37) * 0.72);
        if (de < 0.9) return P.pupil;
        if (Math.abs(de - 2.5) < 0.7) return ochre(p.x, p.y, p.z, 6108);
        // A groove cut down the back of the blade.
        if (p.side < 0 && p.t > 0.36 && p.t < 0.84 && Math.abs(p.u - 0.3) < 0.16) return J(P.tuskRoot, p.x, p.y, p.z, 6109, 0.02);
      }
      const ring = Math.floor(p.t * 46 + p.u * 2) % 6 === 0;
      // The thick back of the tusk is yellowed; the belly is paler.
      if (p.side < 0 && p.u > 0.55) return J(ring ? P.tuskRoot : P.tuskLo, p.x, p.y, p.z, 6106, 0.025);
      return J(ring ? P.tuskLo : p.top && p.u < 0.5 ? P.tuskHi : P.tusk, p.x, p.y, p.z, 6106, 0.025);
    },
  });
  return hot(c.done());
}

/** The Runt's Tusk: a young cyclops's tusk, short and thick, ground to a point, in a collar of copper. */
export function cycDagger(K) {
  const c = K.ctx();
  hideGrip(c, -5, 8, 2.1, 6110);
  knuckle(c, [0, 0, -7], 2.5, [1, 0, 0], 6111);
  shaft(c, 8, 11, 3.4, (x, y, z, ang) => (z === 11 ? J(P.copperHi, x, y, z, 6112, 0.03) : z === 8 ? J(P.copperLo, x, y, z, 6112, 0.03) : mod(Math.round(ang * 2.5), 3) === 0 ? J(P.copperHi, x, y, z, 6112, 0.02) : giantCopper(x, y, z, 6112)));
  // A thong with a small bone at the pommel, and a wrap of sinew above the collar.
  thongBone(c, [-2, 0, -8], 4, 6118);
  const path = (t) => [5.5 * t ** 2, 0, 11 + t * 40];
  const rad = (t) => lerp(3.3, 1, t ** 0.9);
  tube(c, curve(path, 44), rad, (t, d, x, y, z) => {
    if (t > 0.86) return J(P.tuskHi, x, y, z, 6113, 0.02);
    if (t < 0.08) return J(P.tuskRoot, x, y, z, 6114, 0.03);
    // Two rings of ochre round the root.
    if (d > 0.55 && ((t > 0.13 && t < 0.165) || (t > 0.21 && t < 0.235))) return ochre(x, y, z, 6117);
    // An eye painted on each side of the root, and a groove cut down the back to let the blood run.
    if (d > 0.6 && Math.abs(y + 0.5) > rad(t) * 0.55) { const de = Math.hypot((t - 0.34) * 40, x + 0.5 - path(t)[0]); if (de < 0.9) return P.pupil; if (Math.abs(de - 2.3) < 0.6) return ochre(x, y, z, 6119); }
    if (d > 0.6 && t > 0.45 && t < 0.8 && x + 0.5 < path(t)[0] - rad(t) * 0.55 && Math.abs(y + 0.5) < 0.8) return J(P.tuskRoot, x, y, z, 6119, 0.02);
    // Ground flat along the inside of the curve, growth rings across the back.
    if (x + 0.5 > path(t)[0] + rad(t) * 0.5) return J(P.tuskHi, x, y, z, 6115, 0.02);
    return J(Math.floor(t * 16) % 4 === 0 ? P.tuskLo : P.tusk, x, y, z, 6116, 0.025);
  });
  return hot(c.done());
}

/** The knucklebone maul head at height Z0, s times life size: the bone lashed crosswise, a tusk through its crown. */
function knuckleHead(c, Z0, s, seed) {
  const R = 8.5 * s;
  const f = melt3(4 * s, ball3(-R * 0.95, 0, Z0, R), ball3(R * 0.95, 0, Z0, R), box3(0, 0, Z0, R * 0.9, R * 0.62, R * 0.7, 2));
  const n = Math.ceil(R * 2.1);
  const lash = Math.round(6 * s);
  sculpt(c, [-n, n, -Math.ceil(R) - 1, Math.ceil(R) + 1, Math.floor(Z0 - R) - 1, Math.ceil(Z0 + R) + 1], f, (q) => {
    const ax = Math.abs(q.px);
    const ang = Math.atan2(q.pz - Z0, q.py);
    // The copper band round its waist: riveted down the middle, dull along both edges.
    if (ax < 1.6 * s && q.d < 1.6) return ax < 0.8 * s ? (mod(Math.round(ang * 4), 3) === 0 ? J(P.copperHi, q.x, q.y, q.z, seed, 0.02) : giantCopper(q.x, q.y, q.z, seed)) : J(P.copperLo, q.x, q.y, q.z, seed, 0.03);
    if (q.d < 1.3) {
      // An eye painted in ochre on each lobe, on the two broad sides.
      if (Math.abs(q.py) > R * 0.5) {
        const de = Math.hypot(ax - R * 0.98, q.pz - Z0);
        if (de < Math.max(1, R * 0.11)) return P.pupil;
        if (Math.abs(de - R * 0.36) < Math.max(0.7, R * 0.07)) return ochre(q.x, q.y, q.z, seed + 5);
      }
      // Hide lashings cross either side of the band, each strap dark along one edge.
      if (ax < R * 0.52) {
        const a = mod(Math.round(q.px + q.pz), lash), b = mod(Math.round(q.px - q.pz), lash);
        if (a === 0 || b === 0) return giantHide(q.x, q.y, q.z, seed + 1);
        if (a === 1 || b === 1) return J(P.hideDeep, q.x, q.y, q.z, seed + 1, 0.03);
      }
      // A crack or two in the old bone.
      if (Math.abs(vnoise(q.x * 0.17, q.y * 0.17, q.z * 0.17, seed + 6) - 0.5) < 0.014) return J(P.boneDeep, q.x, q.y, q.z, seed + 6, 0.02);
    }
    // The joint faces at each end are worn smooth and pale, ringed like a sawn trunk.
    if (ax > R * 1.55) return J(Math.round(Math.hypot(q.py, q.pz - Z0) * 1.1) % 3 === 0 ? P.boneLo : P.boneHi, q.x, q.y, q.z, seed + 2, 0.02);
    return giantBone(q.x, q.y, q.z, seed + 3);
  });
  horn(c, curve((t) => [0, 0, Z0 + R * 0.5 + t * R * 1.1], R * 1.2), 2.4 * s, 0.6, G_TUSK, { ridges: 3, seed: seed + 4 });
  // A smaller tusk leans out of each lobe beside it, and copper nails ring both striking ends.
  for (const d of [-1, 1]) horn(c, curve((t) => [d * (R * 0.75 + t * R * 0.55), 0, Z0 + R * 0.7 + t * R * 0.75], R), 1.7 * s, 0.5, G_TUSK, { ridges: 2, seed: seed + 7 });
  for (const d of [-1, 1]) for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.5;
    bead(c, Math.round(d * R * 1.62), Math.round(Math.cos(a) * R * 0.62), Math.round(Z0 + Math.sin(a) * R * 0.62), 1.1 * s, P.copperHi);
  }
}

function cycHammer(K) {
  const c = K.ctx();
  shaft(c, -8, 44, 2, (x, y, z) => giantWood(x, y, z, 6120));
  hideGrip(c, -6, 12, 2.4, 6121);
  knuckle(c, [0, 0, -10], 2.4, [1, 0, 0], 6122);
  copperBand(c, 30, 2, 2, 6123);
  paintRings(c, [16, 18, 26], 2, 6125);
  knuckleHead(c, 46, 1, 6124);
  return hot(c.done());
}

function cycHammerTwo(K) {
  const c = K.ctx();
  shaft(c, -10, 80, 2.3, (x, y, z) => giantWood(x, y, z, 6130));
  hideGrip(c, -8, 36, 2.8, 6131);
  knuckle(c, [0, 0, -12], 3, [1, 0, 0], 6132);
  for (const z of [44, 58]) copperBand(c, z, 2.3, 2, 6133);
  paintRings(c, [40, 48, 50, 54], 2.3, 6136);
  knuckleHead(c, 84, 1.45, 6134);
  // Strips of hide hang from the lashing.
  for (const [x, l] of [[-3, 12], [3, 9], [0, 14]]) for (let k = 0; k < l; k++) c.set(x, 4 + (k > 3 ? 1 : 0), 70 - k, giantHide(x, 4, 70 - k, 6135));
  return { ...hot(c.done()), size: K.WEAPON_SIZE * 0.85 };
}

/** The Hearthwatch Staff: two tusks cradle an amber eye in a ring of knucklebones. */
function cycStaff(K) {
  const c = K.ctx();
  shaft(c, SHAFT.foot, SHAFT.head, 2.1, (x, y, z) => giantWood(x, y, z, 6140));
  hideGrip(c, SHAFT.grip0, SHAFT.grip1, 2.4, 6141);
  for (const z of [SHAFT.grip0 - 1, SHAFT.grip1 + 1, SHAFT.collar - 6]) copperBand(c, z, 2.3, 2, 6142);
  knuckle(c, [0, 0, SHAFT.foot - 2], 2.6, [1, 0, 0], 6143);
  const ez = SHAFT.head + 12;
  for (const d of [-1, 1]) horn(c, curve((t) => [d * (2 + Math.sin(t * Math.PI * 0.85) * 10), 0, SHAFT.collar + t * 34], 38), 2.8, 0.7, G_TUSK, { ridges: 5, seed: 6144 });
  amberEye(c, [0, 0, ez], 5.6, 'y');
  // Knucklebones strung on sinew round the eye.
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.39;
    knuckle(c, [Math.cos(a) * 7.6, 0, ez + Math.sin(a) * 7.6], 1.5, [-Math.sin(a), 0, Math.cos(a)], 6145 + i);
  }
  shaft(c, SHAFT.collar, SHAFT.head + 2, 3.2, (x, y, z, ang) => (mod(Math.round(z + ang * 2), 4) === 0 ? J(P.sinew, x, y, z, 6154, 0.03) : giantHide(x, y, z, 6154)));
  // Rings of ochre up the shaft, and two knucklebones swinging on thongs under the head.
  paintRings(c, [SHAFT.grip1 + 8, SHAFT.grip1 + 10, SHAFT.grip1 + 18, SHAFT.collar - 12, SHAFT.collar - 10], 2.1, 6155);
  thongBone(c, [-4, 0, SHAFT.collar - 1], 7, 6156);
  thongBone(c, [3, 0, SHAFT.collar - 1], 4, 6157);
  // A claw of copper under the eye, lashes of ochre painted on the tusks, and a point of tusk on the foot.
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    tube(c, curve((t) => [Math.cos(a) * (3 + Math.sin(t * Math.PI * 0.5) * 3.6), Math.sin(a) * (3 + Math.sin(t * Math.PI * 0.5) * 2.2), SHAFT.head + 2 + t * 7], 9), 0.9, (t, d, x, y, z) => (t > 0.75 ? J(P.copperHi, x, y, z, 6158, 0.03) : giantCopper(x, y, z, 6158)));
  }
  horn(c, curve((t) => [0, 0, SHAFT.foot - 4 - t * 8], 9), 1.8, 0.4, G_TUSK, { ridges: 2, seed: 6159 });
  return hot(c.done());
}

/** The Tuskhorn Longbow: two tusks joined root to root. */
function cycBow(K) {
  const L = 46;
  const limbZ = (a) => -Math.round(20 * a ** 1.5) + (a > 0.76 ? Math.round(((a - 0.76) / 0.24) ** 1.3 * 10) : 0);
  return bowShape(K, {
    L, grip: 6,
    limb: (a, g) => ({ z: limbZ(a), hw: g ? 3 : Math.max(1.1, 3.4 * (1 - a) + 0.9), dz: g ? 4 : a < 0.5 ? 4 : a < 0.8 ? 3 : 2 }),
    paint: ({ a, x, y, z, grip: g }) => {
      const ay = Math.floor(Math.abs(y + 0.5));
      if (g) return ((ay + x) % 4 === 0 ? J(P.sinew, x, y, z, 6160, 0.03) : giantHide(x, y, z, 6161));
      if (ay === 7 || ay === 8 || ay === 20 || ay === 21) return ay === 8 || ay === 21 ? J(P.copperHi, x, ay, z, 6162, 0.03) : giantCopper(x, ay, z, 6162);
      // Rings of ochre between the bands, and a binding of hide and sinew where each limb thins.
      if (ay === 12 || ay === 14 || ay === 16) return ochre(x, ay, z, 6166);
      if (ay >= 30 && ay <= 33) return ay === 31 ? J(P.sinew, x, ay, z, 6167, 0.03) : giantHide(x, ay, z, 6168);
      if (a > 0.92) return J(P.tuskHi, x, y, z, 6163, 0.02);
      return J(ay % 6 === 0 ? P.tuskLo : a < 0.25 ? mix(P.tuskRoot, P.tusk, a / 0.25) : P.tusk, x, y, z, 6164, 0.025);
    },
    decor: (c) => {
      for (const dir of [-1, 1]) {
        const z = limbZ(1);
        // A knucklebone hangs from each tip on a thong.
        for (let k = 1; k <= 4; k++) c.set(0, dir * (L - 2), z + 2 + k, P.sinew);
        knuckle(c, [0, dir * (L - 2), z + 8], 1.6, [0, 1, 0], 6165);
        // Spurs of tusk stand off the back of each limb, and an amber bead is set either side of the grip.
        for (const [at, l] of [[18, 6], [27, 4.5]]) horn(c, curve((t) => [0, dir * (at + t * 2.5), limbZ(at / L) - 1 - t * l], l + 2), 1.5, 0.4, G_TUSK, { ridges: 2, seed: 6169 + at });
        bead(c, 0, dir * 10, limbZ(10 / L) + 3, 1.5, P.eye);
      }
    },
    string: { color: P.sinew, glow: false },
  });
}

/* ------------------------------ rare drops ------------------------------ */

/** Hearth-Oak, the King's club: the butt of an oak, bark on, banded in copper and studded, a tusk driven through it. */
export function urgothClubVoxels(K) {
  const c = K.ctx();
  shaft(c, -12, 44, 2.7, (x, y, z) => giantWood(x, y, z, 6200));
  hideGrip(c, -9, 38, 3.1, 6201);
  knuckle(c, [0, 0, -15], 3.4, [1, 0, 0], 6202);
  const Z0 = 42, Z1 = 132;
  const rad = (f) => 3.2 + 9.4 * f ** 0.8 + Math.sin(f * 9) * 0.5;
  shaft(c, Z0, Z1, rad, (x, y, z, ang, f) => {
    const r = Math.hypot(x + 0.5, y + 0.5);
    // Heartwood in the middle, rings where the crown was torn off, ridged bark outside.
    if (r < rad(f) - 1.6) return J(f > 0.97 ? (Math.round(r) % 3 === 0 ? P.woodLo : P.woodHi) : P.wood, x, y, z, 6203, 0.04);
    const ridge = Math.sin(ang * 7 + vnoise(x * 0.2, y * 0.2, z * 0.08, 6204) * 5) > 0.2;
    return J(ridge ? P.barkHi : P.bark, x, y, z, 6205, 0.05);
  });
  // Three bands of hammered copper, each a little wider than the last.
  for (const [f, h] of [[0.16, 3], [0.46, 3], [0.78, 4]]) {
    const z = Math.round(lerp(Z0, Z1, f));
    for (let k = 0; k < h; k++) shaft(c, z + k, z + k, rad(f + k / (Z1 - Z0)) + 0.8, (x, y, zz) => (k === h - 1 ? J(P.copperHi, x, y, zz, 6206, 0.03) : giantCopper(x, y, zz, 6207)));
  }
  // Each band is studded with copper nails as big as a thumb.
  for (const [f, h] of [[0.16, 3], [0.46, 3], [0.78, 4]]) for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + f * 5;
    const r = rad(f) + 1.4;
    bead(c, Math.round(Math.cos(a) * r), Math.round(Math.sin(a) * r), Math.round(lerp(Z0, Z1, f)) + (h >> 1), 1.3, P.copperHi);
  }
  // Knucklebones and river stones hammered into the bark between the bands.
  for (let i = 0; i < 16; i++) {
    const f = 0.24 + (i / 16) * 0.7;
    if (Math.abs(f - 0.46) < 0.06 || Math.abs(f - 0.78) < 0.07) continue;
    const a = i * 2.4;
    const r = rad(f) + 0.4;
    const p = [Math.cos(a) * r, Math.sin(a) * r, lerp(Z0, Z1, f)];
    if (i % 3 === 0) bead(c, Math.round(p[0]), Math.round(p[1]), Math.round(p[2]), 1.9, i % 2 ? P.rockHi : P.rock);
    else knuckle(c, p, 1.7, [-Math.sin(a), Math.cos(a), 0], 6208 + i);
  }
  // A ball of amber cut as the hearth's eye (it does not burn), set in the wood on both broad sides in a ring of copper nails.
  for (const d of [-1, 1]) {
    const ez = Math.round(lerp(Z0, Z1, 0.62));
    const er = rad(0.62) - 1.2;
    amberEye(c, [0, d * er, ez], 3.6, 'y', false);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      bead(c, Math.round(Math.cos(a) * 5.2), Math.round(d * (er + 0.6 - Math.abs(Math.cos(a)) * 1.6)), Math.round(ez + Math.sin(a) * 5.2), 1.0, P.copperHi);
    }
  }
  // Strips of hide and a knucklebone hang from the lowest band.
  for (const [x, y, l] of [[-5, 2, 10], [4, -4, 8], [5, 3, 13]]) for (let k = 0; k < l; k++) c.set(x, y, Z0 + 12 - k, k === l - 1 ? P.hideDeep : giantHide(x, y, Z0 + 12 - k, 6232));
  // The roots were torn off at the crown: three stubs of them still stand.
  for (const [a, l] of [[0.4, 9], [2.6, 7], [4.5, 10]]) tube(c, curve((t) => [Math.cos(a) * (6 + t * 5), Math.sin(a) * (6 + t * 5), Z1 + t * l], l + 4), (t) => lerp(2.6, 0.8, t), (t, d, x, y, z) => J(t > 0.8 ? P.woodHi : P.bark, x, y, z, 6230, 0.05));
  // A tusk driven clean through below the crown.
  horn(c, curve((t) => [-25 + t * 55, 0, Z1 - 22 + Math.sin(t * Math.PI) * 4 + t * 8], 58), 3.4, 0.7, G_TUSK, { ridges: 6, seed: 6231 });
  return { ...hot(c.done()), size: K.WEAPON_SIZE * 0.78 };
}

/** Brakk's Herding Hook: an ash pole with a great iron hook honed along the inside, a bone and a bell under it. */
export function brakkHookVoxels(K) {
  const c = K.ctx();
  shaft(c, -34, 104, 2.1, (x, y, z) => J(shade(hash3(x, y, z >> 3, 6300) < 0.24 ? 0x8c8474 : 0xa49c8a, x + y > 0 ? 1.06 : 0.92), x, y, z, 6301, 0.04));
  hideGrip(c, -8, 8, 2.5, 6302);
  hideGrip(c, 22, 38, 2.5, 6303);
  bead(c, 0, 0, -36, 2.6, P.iron);
  // The socket, lashed on with hide.
  shaft(c, 92, 108, 3, (x, y, z, ang) => (((Math.round(z + ang * 2) % 4) + 4) % 4 === 0 ? J(P.sinew, x, y, z, 6304, 0.03) : giantHide(x, y, z, 6305)));
  const iron = (p) => (p.ed < 1.2 ? J(P.ironEdge, p.x, p.y, p.z, 6306, 0.02) : J(hash3(p.x, p.y, p.z, 6307) < 0.3 ? P.ironHi : P.iron, p.x, p.y, p.z, 6308, 0.04));
  // Up out of the socket, over, and back down in a hook that curls toward -x.
  pathBlade(c, { x0: 1, z0: 104, a0: 0.25, len: 74, turn: (f) => (f < 0.2 ? 0 : -4.6), side: -1, thick: 4, width: (f) => 3 + 4.4 * Math.sin(Math.min(1, f * 1.15) * Math.PI) ** 0.7 * (1 - f * 0.35), paint: iron });
  // A herd-bell of copper and a knucklebone on thongs under the hook.
  for (let k = 0; k < 9; k++) c.set(-3, 0, 96 - k, P.sinew);
  sculpt(c, [-7, 1, -4, 3, 80, 88], (x, y, z) => Math.hypot(x + 3, y) - (1.4 + (88 - z) * 0.36), (q) => (q.z === 80 ? J(P.copperHi, q.x, q.y, q.z, 6309, 0.03) : giantCopper(q.x, q.y, q.z, 6310)));
  for (let k = 0; k < 6; k++) c.set(3, 0, 96 - k, P.sinew);
  // Rings of ochre mark the pole between the grips, and strips of hide hang from the upper one.
  paintRings(c, [12, 14, 44, 46, 60], 2.1, 6312);
  for (const [x, y, l] of [[-3, 1, 9], [2, -3, 7], [2, 2, 11]]) for (let k = 0; k < l; k++) c.set(x, y, 21 - k, k === l - 1 ? P.hideDeep : giantHide(x, y, 21 - k, 6313));
  knuckle(c, [3.5, 0, 88], 1.9, [0, 0, 1], 6311);
  // A spur of tusk stands off the back of the socket, tufts of fleece are caught in the lashing, and the foot is shod.
  horn(c, curve((t) => [3 + t * 10, 0, 100 + t * 6], 12), 2.1, 0.5, G_TUSK, { ridges: 3, seed: 6314 });
  for (const [x, y, z] of [[-3, 2, 93], [2, -3, 97], [3, 2, 105], [-2, -3, 103]]) K.ball(c, x, y, z, 2.1, (xx, yy, zz) => J(hash3(xx, yy, zz, 6315) < 0.3 ? P.boneLo : P.boneHi, xx, yy, zz, 6316, 0.03));
  shaft(c, -34, -30, 2.6, (x, y, z) => J(z === -30 ? P.ironHi : P.iron, x, y, z, 6317, 0.03));
  copperBand(c, 40, 2.3, 2, 6318);
  copperBand(c, 88, 2.4, 2, 6319);
  return { ...hot(c.done()), size: K.WEAPON_SIZE * 0.92 };
}

/** Mogra's Seeing-Stone: a standing stone bound to a pole, an eye cut into each face of it in rings that glow. */
export function mograStoneVoxels(K) {
  const c = K.ctx();
  shaft(c, SHAFT.foot, SHAFT.head + 4, 2.1, (x, y, z) => giantWood(x, y, z, 6400));
  hideGrip(c, SHAFT.grip0, SHAFT.grip1, 2.4, 6401);
  copperBand(c, SHAFT.grip1 + 1, 2.3, 2, 6402);
  const zc = SHAFT.head + 20;
  // The stone: taller than wide, leaning a little, its top broken off at a slant.
  const stone = (x, y, z) => Math.max(box3(0, 0, zc, 8.2, 3.6, 19, 2.6)(x + (z - zc) * 0.06, y, z), (z - zc) - 17 - x * 0.3);
  sculpt(c, [-11, 11, -5, 5, zc - 20, zc + 21], stone, (q) => {
    const d = Math.hypot(q.px, (q.pz - (zc + 3)) * 0.82);
    if (q.d < 1.3 && Math.abs(q.py) > 2.4) {
      if (d < 1.7) return { c: P.eyeHi, g: true };
      if (Math.abs(d - 4.1) < 0.75 || Math.abs(d - 7) < 0.6) return { c: d > 6 ? P.eyeDeep : P.eye, g: true };
      // Marks cut down the foot of the stone.
      if (q.pz < zc - 8 && Math.round(q.px) % 4 === 0 && Math.round(q.pz) % 5 < 3) return J(P.rockLo, q.x, q.y, q.z, 6403, 0.03);
    }
    return mesaStone(q.x, q.y, q.z, 6404);
  });
  // Strips of hide bind the foot of the stone to the pole.
  for (const z of [zc - 17, zc - 12]) sculpt(c, [-10, 10, -5, 5, z, z + 2], (x, y, zz) => Math.min(box3(0, 0, z + 1, 9.2, 4.6, 1.4, 1)(x, y, zz), 9), (q) => (c.has(q.x, q.y, q.z) ? null : (q.x + q.z) % 5 === 0 ? J(P.sinew, q.x, q.y, q.z, 6405, 0.03) : giantHide(q.x, q.y, q.z, 6406)));
  // A tusk curls up each side of the stone from the binding, and chips of it hang in the air over the broken top.
  for (const d of [-1, 1]) horn(c, curve((t) => [d * (8 + Math.sin(t * Math.PI * 0.7) * 6.5), 0, zc - 16 + t * 20], 24), 2.4, 0.6, G_TUSK, { ridges: 4, seed: 6410 });
  for (const [x, y, z, r] of [[-4, 0, zc + 22, 1.9], [3, 1, zc + 26, 1.5], [7, -1, zc + 21, 1.2]]) K.ball(c, x, y, z, r, (xx, yy, zz) => mesaStone(xx, yy, zz, 6411));
  for (const [x, z] of [[-1, zc + 24], [5, zc + 23], [1, zc + 28]]) c.set(x, 0, z, P.eyeHi, true);
  copperBand(c, SHAFT.grip0 - 1, 2.3, 2, 6412);
  paintRings(c, [SHAFT.grip1 + 8, SHAFT.grip1 + 10, SHAFT.grip1 + 16], 2.1, 6413);
  // Two knucklebones swing under it.
  for (const [x, l] of [[-7, 9], [7, 6]]) {
    for (let k = 0; k < l; k++) c.set(x, 0, zc - 19 - k, P.sinew);
    knuckle(c, [x + 0.5, 0, zc - 20 - l], 1.9, [0, 0, 1], 6407 + l);
  }
  return hot(c.done());
}

/**
 * The Eye of the Cyclops King: the King's eye in a claw of copper between two small tusks, on a thong of hide strung
 * with knucklebones. Flat for the catalog (the eye looks out along +z), or `worn` round the neck.
 */
export function urgothEyeVoxels(K, { worn = false } = {}) {
  const c = K.ctx();
  amberEye(c, [0, 0, 2], 8.4, 'z');
  // The copper claw: a ring round the eye and four talons closing over it.
  for (let s = 0; s < 96; s++) {
    const a = (s / 96) * Math.PI * 2;
    for (const r of [9, 10]) for (const z of [1, 2, 3]) c.set(Math.cos(a) * r, Math.sin(a) * r, z, z === 3 ? P.copperHi : giantCopper(s, r, z, 6500));
  }
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    tube(c, curve((t) => [Math.cos(a) * (10 - t * 4.4), Math.sin(a) * (10 - t * 4.4), 3 + Math.sin(t * Math.PI * 0.6) * 7.4], 12), (t) => lerp(1.5, 0.6, t), (t, d, x, y, z) => (t > 0.8 ? P.copperHi : giantCopper(x, y, z, 6501)));
  }
  // A small tusk hangs each side of it, points down.
  for (const d of [-1, 1]) horn(c, curve((t) => [d * (12 + Math.sin(t * Math.PI) * 2.5), 4 - t * 19, 2], 20), 2.3, 0.5, G_TUSK, { ridges: 4, seed: 6502 });
  // A fringe of teeth under the eye, and rays cut into the copper ring.
  for (const [x, l] of [[-5, 5], [0, 8], [5, 5]]) horn(c, curve((t) => [x, -9.5 - Math.abs(x) * 0.1 - t * l, 2], l + 2), 1.5, 0.4, G_TUSK, { ridges: 2, seed: 6510 + x });
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + 0.26;
    c.set(Math.cos(a) * 9.5, Math.sin(a) * 9.5, 4, P.copperLo);
  }
  // The bail.
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * Math.PI * 2;
    for (const z of [1, 2]) c.set(Math.cos(a) * 2.6, 12.4 + Math.sin(a) * 2.4, z, P.copper);
  }
  const pts = [];
  for (let i = 0; i <= 120; i++) {
    const th = (i / 120) * Math.PI * 2;
    pts.push(worn ? [22 * Math.sin(th), 14 + 4 * (1 - Math.cos(th)), -22 * (1 - Math.cos(th))] : [34 * Math.sin(th), 14 + 30 * (1 - Math.cos(th)), Math.sin(th * 2) * 0.5]);
  }
  tube(c, pts, worn ? 1.1 : 1.25, (t, d, x, y, z) => (Math.floor(t * 60) % 6 === 0 ? P.hideLo : giantHide(x, y, z, 6503)));
  for (let k = 1; k < 8; k++) {
    const p = pts[Math.round((k / 8) * 120)];
    const q = pts[Math.round((k / 8) * 120) + 1];
    const l = Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]) || 1;
    knuckle(c, p, 1.9, [(q[0] - p[0]) / l, (q[1] - p[1]) / l, (q[2] - p[2]) / l], 6504 + k);
    // A bead of copper either side of each bone.
    for (const o of [-5, 5]) { const b = pts[Math.round((k / 8) * 120) + o]; if (b) bead(c, Math.round(b[0]), Math.round(b[1]), Math.round(b[2]), 1.3, o < 0 ? P.copperHi : P.copper); }
  }
  return hot(c.done());
}

/* ------------------------------ shield ------------------------------ */

/**
 * The Hearthstone Slab: a slab of mesa stone strapped in hide and banded in copper, an amber eye in a ring of
 * knucklebones at its middle and a tusk up each flank. Flat, face up on +y, its top toward -z.
 */
export function hearthstoneSlabVoxels(K) {
  const c = K.ctx();
  for (let z = -25; z <= 24; z++)
    for (let x = -20; x <= 19; x++) {
      const px = x + 0.5, pz = z + 0.5;
      // A rough slab: square-shouldered, chipped at two corners.
      const m = Math.max(Math.abs(px) / 19.5, Math.abs(pz) / 24.5) ** 4 + ((Math.abs(px) / 19.5) * (Math.abs(pz) / 24.5)) ** 3 * 0.6;
      const chip = (px > 12 && pz < -19 && px - pz > 35) || (px < -14 && pz > 19 && pz - px > 37);
      if (m > 1 || chip) continue;
      const rim = m > 0.72;
      const strap = Math.abs(pz + 11) < 2.5 || Math.abs(pz - 13) < 2.5;
      const h = strap ? 4 : rim ? 3 : 3 + (vnoise(x * 0.3, 0, z * 0.3, 6600) > 0.62 ? 1 : 0);
      for (let y = 0; y < h; y++) c.set(x, y, z, J(P.rockLo, x, y, z, 6601, 0.04));
      let col = mesaStone(x, z, 4, 6602);
      if (rim) col = J(P.rockHi, x, 4, z, 6603, 0.04);
      if (strap) col = Math.abs(px) % 9 < 1.6 ? giantCopper(x, 4, z, 6604) : (Math.round(px) + z) % 6 === 0 ? J(P.sinew, x, 4, z, 6605, 0.03) : giantHide(x, 4, z, 6606);
      c.set(x, h, z, col);
    }
  // The eye at its middle in a socket of bone, ringed with knucklebones.
  K.ball(c, 0, 4, 1, 7.4, (x, y, z) => giantBone(x, y, z, 6610), false, 1, 0.5);
  K.ball(c, 0, 6.6, 1, 4.6, (x, y, z, d) => (Math.abs(x + 0.5) < 1 && Math.abs(z + 0.5 - 1) < 3.2 ? P.pupil : d < 0.5 ? P.eyeHi : d < 0.86 ? P.eye : P.eyeDeep), true, 1, 0.7);
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 + 0.3;
    knuckle(c, [Math.cos(a) * 9.4, 5.2, 1 + Math.sin(a) * 9.4], 1.7, [-Math.sin(a), 0, Math.cos(a)], 6611 + i);
  }
  // Rays of ochre painted out from the eye, and a copper nail at every corner of the straps.
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2 + 0.1;
    for (let r = 12.2; r < (i % 2 ? 14.4 : 16.2); r += 0.7) { const x = Math.round(Math.cos(a) * r), z = Math.round(1 + Math.sin(a) * r * 1.1); if (Math.abs(z + 11) > 3 && Math.abs(z - 13) > 3 && Math.abs(x) < 13) c.set(x, 4, z, ochre(x, 4, z, 6630)); }
  }
  for (const z of [-11, 13]) for (const x of [-16, -6, 5, 15]) bead(c, x, 5, z, 1.2, P.copperHi);
  // A tusk curving up each flank, banded in copper at the root.
  for (const s of [-1, 1]) {
    const pts = curve((t) => [s * (15 + Math.sin(t * Math.PI) * 5.5), 5.4 + Math.sin(t * Math.PI) * 1.2, 22 - t * 42], 46);
    tube(c, pts, (t) => lerp(3, 0.7, t ** 0.9), (t, d, x, y, z) => (t < 0.12 ? giantCopper(x, y, z, 6621) : J(t > 0.86 ? P.tuskHi : Math.floor(t * 28) % 5 === 0 ? P.tuskLo : P.tusk, x, y, z, 6622, 0.025)));
  }
  const r = hot(c.done());
  r.oy += 2;
  return r;
}

/** Held models by weapon id. */
export function giantWeapons(K) {
  return {
    cycsword: () => cycSword(K),
    // cycdagger is listed with the other monster daggers (daggers.js).
    cychammer: () => cycHammer(K),
    cychammer_twohand: () => cycHammerTwo(K),
    cycstaff: () => cycStaff(K),
    cycbow: () => hot(cycBow(K)),
    urgothmaul: () => urgothClubVoxels(K),
    brakkscythe: () => brakkHookVoxels(K),
    mograstaff: () => mograStoneVoxels(K),
  };
}
