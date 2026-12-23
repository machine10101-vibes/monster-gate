/**
 * Quagmaw, the Mire Hydra's weapon set, each piece cut from the hydra herself: blades of her moss-slick hide, scaled
 * and stiff as horn, edged with rows of yellowed gator teeth; grips of peat-dark hide bound in reed cord; drowned
 * lanterns of rusted bog iron, their candles of will-o'-wisp light still burning; and veins of glowing marsh gas.
 *
 * Also her two rare drops: the Jawspear (a spear of the gator head's own lower jaw) and the Wisp-Lantern (a
 * necklace).
 */
import { QUAG as P } from '../data/quagmaw.js';
import { J, lerp, shade, hash3, sweep, curve, tube, horn, crystal } from './monsterKit.js';

/** The Quagmaw theme for the shared weapon builders (hammer grips, shield and book bases). */
export const QUAG_THEME = {
  wrap: P.hide, wrapLo: P.hideLo, wrapHi: P.hideMid, blade: P.hideMid, edge: P.toothHi, dark: P.peatLo,
  guard: P.iron, guardHi: P.rustHi, glow: P.wisp, glow2: P.wispHi, wood: P.peatMid, string: P.reedHi,
  membrane: P.hideMid, membraneHi: P.slick, claw: P.tooth, horn: P.toothHi, hornDark: P.toothLo,
};

export const Q_TOOTH = { root: P.toothLo, body: P.tooth, tip: P.toothHi };
export const Q_WISP = { core: 0xeafff8, mid: P.wispHi, skin: P.wisp };

/** Moss-slick hide: overlapping scales, dark at their edges, a wet sheen on the crowns. */
export function hideCol(x, y, z, seed = 1100) {
  const cx = Math.floor((x + 40) / 3);
  const fz = (z + 400 + ((cx & 1) ? 1.5 : 0)) / 3;
  const edge = fz - Math.floor(fz) < 0.25;
  if (edge) return J(P.hideLo, x, y, z, seed, 0.04);
  const h = hash3(cx, Math.floor(fz), y >> 2, seed + 1);
  return J(h > 0.9 ? P.slick : h > 0.6 ? P.hideMid : h > 0.25 ? P.hide : P.hideHi, x, y, z, seed + 2, 0.04);
}

/** Peat-dark hide for grips and hafts, with pale root fibres through it. */
const peatCol = (x, y, z, seed = 1101) => {
  const h = hash3(x >> 1, y >> 1, z >> 1, seed);
  if (hash3(x, y, z >> 2, seed + 1) > 0.94) return J(P.reedLo, x, y, z, seed + 2, 0.04);
  return J(h > 0.75 ? P.peatHi : h > 0.4 ? P.peatMid : P.peat, x, y, z, seed + 3, 0.04);
};

/** Rusted bog iron. */
const ironCol = (x, y, z, seed = 1102) => {
  const h = hash3(x >> 1, y, z >> 1, seed);
  return J(h > 0.8 ? P.rustHi : h > 0.55 ? P.rust : h > 0.2 ? P.iron : P.ironHi, x, y, z, seed + 1, 0.04);
};

/** A fang: a tapering tooth, brown at the root, ivory to the point. */
function fang(c, pts, r0, r1 = 0.4, seed = 1103) {
  horn(c, pts, r0, r1, Q_TOOTH, { ridges: 2, seed, tipFrom: 0.72 });
}

/** Reed cord wound `turns` times round the z axis from z0 to z1 at radius r. */
function reedWrap(c, z0, z1, r, turns, seed = 1104, phase = 0) {
  const n = Math.ceil((z1 - z0) * 3);
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const a = phase + t * turns * Math.PI * 2;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    const z = lerp(z0, z1, t);
    c.set(x, y, z, J(i % 6 ? P.reed : P.reedHi, i, 0, 0, seed, 0.04));
    c.set(x * 1.04, y * 1.04, z + 0.5, P.reedLo);
  }
}

/** A grip of peat-dark hide bound in reed cord, a band of rusted iron at each end. */
function hideGrip(K, c, z0, z1, r, seed = 1105) {
  K.rod(c, z0, z1, r, (x, y, z) => peatCol(x, y, z, seed));
  reedWrap(c, z0 + 1, z1 - 1, r + 0.4, (z1 - z0) / 7, seed + 1);
  K.ringAt(c, z0, r, P.rust, 1);
  K.ringAt(c, z1, r, P.ironHi, 2);
}

/** A drowned lantern for a pommel: a little iron cage round a candle of wisp-light. */
function lanternPommel(K, c, z, r = 3) {
  K.ball(c, 0, 0, z - r * 0.8, r, (x, y, zz, d) => (d < 0.6 ? null : (Math.abs(x) > r * 0.45 && Math.abs(y) > r * 0.45) || Math.abs(zz - (z - r * 0.8)) > r * 0.6 ? ironCol(x, y, zz) : null));
  K.ball(c, 0, 0, z - r * 0.8, r * 0.62, (x, y, zz, d) => (d < 0.5 ? P.wispHi : P.wisp), true);
  K.ball(c, 0, 0, z - r * 1.8, r * 0.45, (x, y, zz) => ironCol(x, y, zz, 1106));
}

/** A bead of glowing marsh gas. */
function wispBead(K, c, x, y, z, r = 1.6) {
  K.ball(c, x, y, z, r, (xx, yy, zz, d) => (d < 0.5 ? P.wispHi : P.wisp), true);
}


/**
 * Paint for a hide blade: scaled hide on its flats, a band of tooth ivory along the edge, and a vein of glowing marsh
 * gas down the middle when `vein` is set.
 */
function hideBlade(p, o = {}) {
  const { vein = false, seed = 1110 } = o;
  const { ed, u, x, y, z, top, bot, t } = p;
  if (ed < 1.1) return J(t > 0.88 ? P.toothHi : P.tooth, x, y, z, seed, 0.03);
  if (ed < 2) return J(P.toothLo, x, y, z, seed + 1, 0.04);
  if (vein && u < 0.14 && (top || bot) && t > 0.05 && t < 0.85 && z % 7 > 0) return { c: hash3(x, y, z, seed + 2) < 0.3 ? P.wispHi : P.wisp, g: true };
  const col = hideCol(x, y, z, seed + 3);
  return top || bot ? col : shade(col, 0.88);
}

/** Gator teeth along one edge: the teeth spec sweep() takes. */
const teeth = (side, from = 0.08, to = 0.85, every = 5, len = 3) => ({ side, from, to, every, len, base: 2, col: P.tooth, tip: P.toothHi, rake: 0.5 });

/* ------------------------------- swords ------------------------------- */


/** Mirefang Greatblade: a long blade of hide on a spine of rusted bog iron, toothed down both edges, gas in the fuller. */
function quagGreatsword(K) {
  const c = K.ctx();
  hideGrip(K, c, -18, 26, 2.1, 1120);
  lanternPommel(K, c, -19, 3.6);
  K.rod(c, 27, 32, 4.4, (x, y, z) => ironCol(x, y, z, 1121));
  // The guard: a gator's jaw gaping round the blade's root, its teeth biting in.
  for (const d of [-1, 1]) {
    const pts = curve((t) => [d * (4 + Math.sin(t * 1.5) * 9), 0, 29 + t * 16], 18);
    tube(c, pts, (t) => lerp(3, 1.4, t), (t, dd, x, y, z) => hideCol(x, y, z, 1122), false, 0.8);
    for (let k = 1; k < 5; k++) {
      const p = pts[Math.round((k / 5) * (pts.length - 1))];
      fang(c, curve((t) => [p[0] - d * t * 3.4, 0, p[2] + t], 4), 1.1, 0.3, 1123 + k);
    }
  }
  wispBead(K, c, 0, 4.4, 30, 1.8);
  wispBead(K, c, 0, -4.4, 30, 1.8);
  const half = (t) => (t < 0.78 ? 8 - t * 1.6 : (8 - 0.78 * 1.6) * (1 - ((t - 0.78) / 0.22) ** 1.15)) + 0.3;
  sweep(c, {
    z0: 33, z1: 126, right: half, left: half,
    thick: (t) => Math.round(lerp(7, 3, t)),
    paint: (p) => {
      // A spine of rusted iron down the middle, the gas vein burning in it.
      if (Math.abs(p.x - p.xc + 0.5) < 1.1 && p.t > 0.04 && p.t < 0.76 && (p.top || p.bot) && p.z % 9 > 1) return { c: hash3(p.x, p.y, p.z, 1124) < 0.3 ? P.wispHi : P.wisp, g: true };
      if (Math.abs(p.x - p.xc + 0.5) < 2.2 && p.t < 0.8) return ironCol(p.x, p.y, p.z, 1125);
      return hideBlade(p, { seed: 1126 });
    },
    teeth: [teeth(1, 0.06, 0.78, 7, 4), teeth(-1, 0.09, 0.78, 7, 4)],
  });
  // Reed cord bound round the blade's root.
  for (let z = 34; z < 42; z++) for (const x of [-8.6, 8.2]) c.set(x, (z % 2) - 1, z, z % 3 ? P.reed : P.reedHi);
  return c.done();
}


/* ------------------------------- polearms ------------------------------ */

/** A long haft of peat-dark hide, reed cord wound up it, iron bands every so often. */
function hideHaft(K, c, z0, z1, r, seed = 1140) {
  K.rod(c, z0, z1, r, (x, y, z) => ((z - z0) % 26 < 2 ? ironCol(x, y, z, seed) : peatCol(x, y, z, seed + 1)));
  reedWrap(c, z0 + 4, z1 - 4, r + 0.4, (z1 - z0) / 30, seed + 2);
}


/* ---------------------------- staff and wand -------------------------- */

/**
 * Wisplantern Staff: three hide necks curl up from an iron collar like the hydra's own, each ending in a small
 * toothed head, and between them hangs a drowned lantern with a great crystal of wisp-light burning inside.
 */
function quagStaff(K) {
  const c = K.ctx();
  hideHaft(K, c, -14, 86, 2, 1170);
  hideGrip(K, c, -6, 26, 2.3, 1171);
  K.ball(c, 0, 0, -15, 3, (x, y, z) => ironCol(x, y, z, 1172));
  K.rod(c, 82, 92, 4, (x, y, z) => ironCol(x, y, z, 1173));
  for (let i = 0; i < 3; i++) {
    const ang = i * ((Math.PI * 2) / 3) + 0.4;
    const pts = curve((t) => [Math.cos(ang) * (3.5 + Math.sin(t * 2.4) * 10), Math.sin(ang) * (3.5 + Math.sin(t * 2.4) * 10), 90 + t * 36], 42);
    tube(c, pts, (t) => lerp(2.6, 1.6, t), (t, d, x, y, z) => hideCol(x, y, z, 1174 + i));
    // The head at the end of each neck, mouth open toward the lantern, with a fang or two.
    const e = pts[pts.length - 1];
    K.ball(c, e[0], e[1], e[2] + 1, 2.8, (x, y, z) => hideCol(x, y, z, 1177 + i));
    const ix = -Math.cos(ang);
    const iy = -Math.sin(ang);
    fang(c, curve((t) => [e[0] + ix * (2 + t * 3), e[1] + iy * (2 + t * 3), e[2] + 2 - t * 2], 4), 0.9, 0.3, 1180 + i);
    c.set(e[0] - iy * 1.6, e[1] + ix * 1.6, e[2] + 2, P.gatorEye, true);
  }
  // The lantern cage and its crystal of wisp-light.
  for (let z = 104; z <= 124; z++) {
    const cap = z === 104 || z === 124;
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * Math.PI * 2;
      if (!cap && k % 4) continue;
      c.set(Math.cos(a) * 5.4, Math.sin(a) * 5.4, z, ironCol(k, z, 0, 1183));
    }
  }
  crystal(c, [0, 0, 114], [0, 0, 1], 9, 4.2, Q_WISP, { seed: 1184, sides: 6, skinGlow: true });
  for (let z = 124; z <= 130; z++) c.set(0, 0, z, z % 2 ? P.iron : P.ironHi);
  return c.done();
}


/* --------------------------- the rare drops --------------------------- */


/**
 * The Wisp-Lantern of the Mire: one of the drowned lanterns caught on Quagmaw's back, small enough to wear: a cage
 * of rusted bog iron round a flame of will-o'-wisp light that never goes out, a gator tooth hanging under it, on a
 * cord of plaited reed strung with teeth and beads of glowing gas. Flat for the catalog, or worn round the neck. The
 * pendant faces +z.
 */
export function quagmawLanternVoxels(K, { worn = false } = {}) {
  const c = K.ctx();
  // The cage: a cap, a base and six bars, a flame of wisp-light inside.
  for (let y = -10; y <= 10; y++)
    for (let x = -8; x <= 8; x++)
      for (let z = -4; z <= 4; z++) {
        const r = Math.hypot(x + 0.5, z + 0.5);
        const cap = y >= 8 || y <= -8;
        if (cap) {
          if (r < 8 - Math.abs(y) * 0.2 && (y === 10 || y === -10 || r > 6)) c.set(x, y, z, ironCol(x, y, z, 1260));
          continue;
        }
        const a = Math.atan2(z + 0.5, x + 0.5);
        const bar = Math.abs(((a / (Math.PI * 2)) * 6 + 6.5) % 1 - 0.5) > 0.4;
        if (r > 6.2 && r < 7.4 && bar) c.set(x, y, z, hash3(x, y, z, 1261) > 0.6 ? P.rustHi : P.iron);
        // The glass, green with age, and the flame.
        else if (r < 5.5) {
          const flame = Math.hypot(x + 0.5, (y + 3) * 0.6, z + 0.5);
          if (flame < 4.5 - Math.max(0, y) * 0.3) c.set(x, y, z, flame < 2.2 ? 0xeafff8 : flame < 3.4 ? P.wispHi : P.wisp, true);
        }
      }
  // A ring of glowing glass panes on the front face.
  for (let y = -6; y <= 6; y++) for (let x = -5; x <= 5; x++) if ((x + y) % 4 === 0) c.set(x, y, 5, P.wispLo, true);
  // The bail on top and a gator tooth hanging under.
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    c.set(Math.cos(a) * 3, 14 + Math.sin(a) * 2.4, 0, P.ironHi);
    c.set(Math.cos(a) * 3, 14 + Math.sin(a) * 2.4, 1, P.iron);
  }
  for (let y = 10; y <= 12; y++) c.set(0, y, 0, P.iron);
  fang(c, curve((t) => [Math.sin(t * 1.2) * 2, -11 - t * 11, 0], 12), 2.2, 0.4, 1262);
  // The cord: plaited reed strung with teeth and beads of glowing gas.
  const pts = [];
  if (!worn) {
    const Rx = 30;
    const Ry = 28;
    for (let i = 0; i <= 120; i++) {
      const th = (i / 120) * Math.PI * 2;
      pts.push([Rx * Math.sin(th), 16 + Ry * (1 - Math.cos(th)), -1 + Math.sin(th * 2) * 0.5]);
    }
  } else {
    const Rn = 22;
    for (let i = 0; i <= 120; i++) {
      const th = (i / 120) * Math.PI * 2;
      pts.push([Rn * Math.sin(th), 16 + 8 * (1 - Math.cos(th)) * 0.5, -Rn * (1 - Math.cos(th))]);
    }
  }
  tube(c, pts, worn ? 1.1 : 1.25, (t) => (Math.floor(t * 50) % 2 ? P.reed : P.reedLo));
  for (let k = 1; k < 10; k++) {
    const p = pts[Math.round((k / 10) * 120)];
    if (k % 2) K.ball(c, p[0], p[1], p[2], 1.8, (x, y, z, d) => (d < 0.5 ? P.wispHi : P.wisp), true);
    else fang(c, curve((t) => [p[0], p[1] - t * 4, p[2]], 4), 1, 0.3, 1263 + k);
  }
  return c.done();
}

/**
 * Peatheart Maul (Two-Handed): a great lump of bog iron grown over with peat and barnacles round a drowned lantern,
 * gator teeth studding its faces and reeds sprouting from its crown, on a long reed-wound hide haft. Sculpted at the
 * finer voxel of the other boss two-handed hammers, the same length in the hand.
 */
function quagHammerTwo(K) {
  const c = K.ctx();
  K.rod(c, -10, 70, 2.3, (x, y, z) => peatCol(x, y, z, 1270));
  hideGrip(K, c, -8, 38, 2.8, 1271);
  reedWrap(c, 40, 70, 2.8, 2.5, 1272);
  K.ball(c, 0, 0, -11, 3.6, (x, y, z) => ironCol(x, y, z, 1273));
  wispBead(K, c, 0, 0, -14, 1.8);
  const Z0 = 84;
  for (let z = Z0 - 18; z <= Z0 + 18; z++)
    for (let y = -13; y <= 13; y++)
      for (let x = -22; x <= 22; x++) {
        const lump = hash3(x >> 2, y >> 2, z >> 2, 1274) * 0.12;
        const q = ((x + 0.5) / 21) ** 2 + ((y + 0.5) / 12) ** 2 + ((z + 0.5 - Z0) / 17) ** 2;
        if (q > 1 - lump) continue;
        if (q < 0.7) continue;
        const peaty = hash3(x >> 2, y >> 1, z >> 2, 1275) > 0.6;
        c.set(x, y, z, hash3(x, y, z, 1276) > 0.96 ? P.barnacleHi : peaty ? peatCol(x, y, z, 1277) : ironCol(x, y, z, 1278));
      }
  // The lantern set in each striking face, burning.
  for (const s of [-1, 1]) {
    for (let y = -6; y <= 6; y++) for (let z = Z0 - 7; z <= Z0 + 7; z++) {
      const r = Math.hypot(y + 0.5, z + 0.5 - Z0);
      if (r > 7) continue;
      c.set(s * 21, y, z, r < 5 ? (r < 2.6 ? 0xeafff8 : P.wisp) : P.iron, r < 5);
      if (r > 5.5) c.set(s * 22, y, z, P.rustHi);
    }
    // Teeth ringing the lantern.
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2;
      fang(c, curve((t) => [s * (21 + t * 5), Math.cos(a) * 9, Z0 + Math.sin(a) * 9], 5), 1.6, 0.35, 1279 + k);
    }
  }
  // Reeds and a cattail sprouting from the crown.
  for (let k = 0; k < 7; k++) {
    const x = -8 + k * 2.6;
    tube(c, curve((t) => [x + Math.sin(k) * t * 3, Math.cos(k * 2) * 2, Z0 + 15 + t * (10 + (k % 3) * 4)], 16), 0.6, (t) => (t > 0.85 && k % 3 === 0 ? P.cattail : t > 0.6 ? P.reedHi : P.reed));
  }
  return { ...c.done(), size: K.WEAPON_SIZE * 0.85 };
}

export function quagWeapons(K) {
  return {
    quaghammer_twohand: () => quagHammerTwo(K),
    quaggreatsword: () => quagGreatsword(K),
    quagstaff: () => quagStaff(K),
  };
}
