/**
 * Quagmaw, the Mire Hydra's weapon set, each piece cut from the hydra herself: blades of her moss-slick hide, scaled
 * and stiff as horn, edged with rows of yellowed gator teeth; grips of peat-dark hide bound in reed cord; drowned
 * lanterns of rusted bog iron, their candles of will-o'-wisp light still burning; and veins of glowing marsh gas.
 *
 * Also her two rare drops: the Jawspear (a spear of the gator head's own lower jaw) and the Wisp-Lantern (a
 * necklace).
 */
import { QUAG as P } from '../data/quagmaw.js';
import { J, lerp, shade, hash3, sweep, curve, tube, horn, crystal, bowShape, crossbowShape, pathBlade } from './monsterKit.js';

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
 * A gator jaw for a guard: two jawbones of hide sweeping forward either side of the blade from z, gaping, with a row
 * of teeth along each pointing in at the blade.
 */
function jawGuard(K, c, z, w, len, seed = 1107) {
  K.rod(c, z - 2, z + 2, w * 0.55, (x, y, zz) => hideCol(x, y, zz, seed));
  for (const d of [-1, 1]) {
    const pts = curve((t) => [d * (w * 0.45 + Math.sin(t * 1.4) * w * 0.55), 0, z + t * len], len);
    tube(c, pts, (t) => lerp(2.6, 1.2, t), (t, dd, x, y, zz) => (t > 0.85 ? J(P.hideHi, x, y, zz, seed, 0.04) : hideCol(x, y, zz, seed + 1)), false, 0.8);
    for (let k = 1; k < 6; k++) {
      const p = pts[Math.round((k / 6) * (pts.length - 1))];
      fang(c, curve((t) => [p[0] - d * t * 3, 0, p[2] + t * 1.2], 4), 1, 0.3, seed + k);
    }
  }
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

/** Gatorjaw Saber: a broad blade of scaled hide like a gator's snout, both edges toothed, a gaping jaw for a guard. */
function quagSword(K) {
  const c = K.ctx();
  hideGrip(K, c, -6, 10, 2.1);
  lanternPommel(K, c, -7, 3);
  jawGuard(K, c, 12, 6, 9, 1111);
  sweep(c, {
    z0: 15, z1: 98,
    right: (t) => 4.8 * (1 - t ** 2.4) + 0.4,
    left: (t) => 4.8 * (1 - t ** 2.4) + 0.4,
    thick: (t) => Math.round(lerp(5, 2, t)),
    paint: (p) => hideBlade(p, { vein: true, seed: 1112 }),
    teeth: [teeth(1, 0.12, 0.8, 6, 3), teeth(-1, 0.15, 0.8, 6, 3)],
  });
  // Nostril bumps near the point, like the end of a gator's snout.
  for (const x of [-1.5, 1.5]) c.set(x, 2, 90, P.hideLo);
  return c.done();
}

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

/** Bogfang Twins: a hooked fang blade in each hand, toothed along the inside of the hook. */
function quagDual(K) {
  const c = K.ctx();
  hideGrip(K, c, -4, 8, 1.8, 1130);
  lanternPommel(K, c, -5, 2.4);
  K.rod(c, 9, 12, 3, (x, y, z) => ironCol(x, y, z, 1131));
  const o = { x0: 0, z0: 12, a0: 0.12, len: 54, turn: 1.2, side: -1 };
  pathBlade(c, {
    ...o,
    thick: (f) => Math.round(lerp(5, 2, f)),
    width: (f) => 5.2 * (1 - f ** 1.6) + 0.5,
    paint: (p) => {
      const { ed, x, y, z, f, top, bot } = p;
      if (ed < 1.1) return J(f > 0.85 ? P.toothHi : P.tooth, x, y, z, 1132, 0.03);
      const col = hideCol(x, y, z, 1133);
      return top || bot ? col : shade(col, 0.88);
    },
  });
  // Teeth along the inside of the hook.
  let { x0: x, z0: z, a0: a } = o;
  for (let s = 0; s <= o.len * 0.8; s += 0.35) {
    if (s > 6 && Math.abs((s % 5) - 2.5) < 0.18) {
      const nx = -Math.cos(a);
      const nz = Math.sin(a);
      for (let k = 0; k < 3; k++) for (const yy of [-1, 0]) c.set(x - nx * (1 + k), yy, z - nz * (1 + k) + k * 0.5, k > 1 ? P.toothHi : P.tooth);
    }
    x += Math.sin(a) * 0.35;
    z += Math.cos(a) * 0.35;
    a += (o.turn * 0.35) / o.len;
  }
  return c.done();
}

/* ------------------------------- polearms ------------------------------ */

/** A long haft of peat-dark hide, reed cord wound up it, iron bands every so often. */
function hideHaft(K, c, z0, z1, r, seed = 1140) {
  K.rod(c, z0, z1, r, (x, y, z) => ((z - z0) % 26 < 2 ? ironCol(x, y, z, seed) : peatCol(x, y, z, seed + 1)));
  reedWrap(c, z0 + 4, z1 - 4, r + 0.4, (z1 - z0) / 30, seed + 2);
}

/** A drowned lantern hanging from a hook at (x, y, z) on a short chain. */
function hangLantern(K, c, x, y, z, s = 1) {
  for (let k = 0; k < 4; k++) c.set(x, y, z - k, k % 2 ? P.iron : P.ironHi);
  const top = z - 4;
  const h = Math.round(6 * s);
  const r = Math.round(2 * s);
  for (let dz = 0; dz < h; dz++)
    for (let dy = -r; dy <= r; dy++)
      for (let dx = -r; dx <= r; dx++) {
        const cap = dz === 0 || dz === h - 1;
        const corner = Math.abs(dx) === r && Math.abs(dy) === r;
        const inner = Math.abs(dx) < r && Math.abs(dy) < r;
        if (cap) c.set(x + dx, y + dy, top - dz, ironCol(x + dx, y + dy, top - dz));
        else if (corner) c.set(x + dx, y + dy, top - dz, hash3(dx, dy, dz, 1141) > 0.5 ? P.rustHi : P.iron);
        else if (inner) c.set(x + dx, y + dy, top - dz, dz < h / 2 ? P.wispHi : P.wisp, true);
      }
}

/** Eeljaw Pike: an eel's lantern jaw for a head, long and narrow, needle teeth down both edges, lit from within. */
function quagSpear(K) {
  const c = K.ctx();
  hideHaft(K, c, -30, 100, 2, 1150);
  hideGrip(K, c, -6, 30, 2.3, 1151);
  K.ball(c, 0, 0, -31, 3, (x, y, z) => ironCol(x, y, z, 1152));
  K.rod(c, 94, 104, 3.8, (x, y, z) => hideCol(x, y, z, 1153));
  K.ringAt(c, 98, 3.8, P.rust, 3);
  // A fin frill at the collar, and a lantern hanging off it.
  for (let z = 94; z < 106; z++) for (let q = 4; q < 4 + Math.round(Math.sin(((z - 94) / 12) * Math.PI) * 5); q++) c.set(q, 0, z, q > 6 ? P.wispLo : P.hideMid);
  hangLantern(K, c, -4, 0, 100, 0.8);
  sweep(c, {
    z0: 104, z1: 160,
    right: (t) => 3.4 * (1 - t ** 1.5) + 0.4,
    left: (t) => 3.4 * (1 - t ** 1.5) + 0.4,
    thick: (t) => Math.round(lerp(5, 2, t)),
    paint: (p) => {
      // The lantern jaw glows from within down its middle.
      if (p.u < 0.35 && !p.top && !p.bot && p.t < 0.8) return { c: p.t < 0.4 ? P.wispHi : P.wisp, g: true };
      return hideBlade(p, { seed: 1154 });
    },
    teeth: [teeth(1, 0.08, 0.8, 4, 2), teeth(-1, 0.1, 0.8, 4, 2)],
  });
  return c.done();
}

/** Reedreaper Scythe: a hooked blade of hide like the hydra's neck fin, toothed along its edge, on a reed-bound haft. */
function quagScythe(K) {
  const c = K.ctx();
  hideHaft(K, c, -14, 92, 2.1, 1160);
  hideGrip(K, c, -10, 22, 2.3, 1161);
  hideGrip(K, c, 40, 54, 2.3, 1162);
  K.ball(c, 0, 0, -15, 3, (x, y, z) => ironCol(x, y, z, 1163));
  K.rod(c, 84, 95, 3.8, (x, y, z) => ironCol(x, y, z, 1164));
  wispBead(K, c, 0, 3.8, 90, 1.6);
  wispBead(K, c, 0, -3.8, 90, 1.6);
  const o = { x0: -2, z0: 94, a0: -1.15, len: 58, turn: -1.85, side: -1 };
  pathBlade(c, {
    ...o,
    thick: (f) => Math.round(lerp(6, 2, f)),
    width: (f) => 12 * (1 - f ** 1.3) + 0.6,
    paint: (p) => {
      const { ed, x, y, z, f, top, bot, u } = p;
      if (ed < 1.1) return J(f > 0.85 ? P.toothHi : P.tooth, x, y, z, 1165, 0.03);
      if (ed < 2) return J(P.toothLo, x, y, z, 1166, 0.04);
      // Fin rays of glowing gas fanning across the blade.
      if ((top || bot) && u > 0.2 && u < 0.85 && Math.floor(f * 30) % 5 === 0) return { c: P.wispLo, g: true };
      const col = hideCol(x, y, z, 1167);
      return top || bot ? col : shade(col, 0.88);
    },
  });
  // Teeth along the cutting edge, and reeds tied at the socket.
  let { x0: x, z0: z, a0: a } = o;
  for (let s = 0; s <= o.len * 0.82; s += 0.5) {
    const f = s / o.len;
    const nx = -Math.cos(a);
    const nz = Math.sin(a);
    const wd = 12 * (1 - f ** 1.3) + 0.6;
    if (s > 4 && Math.abs((s % 4.5) - 2.25) < 0.26) for (let k = 1; k <= 3; k++) for (const yy of [-1, 0]) c.set(x + nx * (wd + k) - Math.sin(a) * k * 0.4, yy, z + nz * (wd + k) - Math.cos(a) * k * 0.4, k > 2 ? P.toothHi : P.tooth);
    x += Math.sin(a) * 0.5;
    z += Math.cos(a) * 0.5;
    a += (o.turn * 0.5) / o.len;
  }
  for (let k = 0; k < 5; k++) tube(c, curve((t) => [2 + k * 0.6, -1 + (k % 2) * 2, 84 - t * (12 + k * 2)], 14), 0.55, (t, d, xx, yy, zz) => (t > 0.85 ? P.cattail : P.reed));
  return c.done();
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

/** Bogling Lure Wand: a Bogling's lure-antenna on a reed grip, its bulb of lantern-light glowing at the tip. */
function quagWand(K) {
  const c = K.ctx();
  hideGrip(K, c, -6, 19, 1.9, 1190);
  lanternPommel(K, c, -7, 2.4);
  K.rod(c, 20, 24, 2.8, (x, y, z) => ironCol(x, y, z, 1191));
  const pts = curve((t) => [Math.sin(t * 2.2) * 6, 0, 24 + t * 34], 36);
  tube(c, pts, (t) => lerp(2, 0.9, t), (t, d, x, y, z) => (Math.floor(t * 12) % 3 === 0 ? P.hideHi : hideCol(x, y, z, 1192)));
  const e = pts[pts.length - 1];
  K.ball(c, e[0], 0, e[2] + 3, 3.4, (x, y, z, d) => (d < 0.45 ? P.lanternHi : d < 0.8 ? P.lantern : P.wisp), true);
  for (const s of [-1, 1]) tube(c, curve((t) => [e[0] + s * t * 3, 0, e[2] - 1 - t * 4], 5), 0.6, () => P.weed);
  return c.done();
}

/* ----------------------------- bows ---------------------------------- */

/** Hide limbs off an iron riser, teeth standing along their backs, a lantern at the grip. */
function hideBow(K, o) {
  const { L, D, recurve, grip, riser, r0, seed } = o;
  const limbZ = (a) => -Math.round(D * a ** 1.55) + (a > 0.78 ? Math.round(((a - 0.78) / 0.22) ** 1.3 * recurve) : 0);
  return bowShape(K, {
    L, grip,
    limb: (a, g) => ({ z: limbZ(a), hw: g ? 3 : a < riser ? r0 + 0.6 : Math.max(1.2, r0 * (1 - (a - riser) / (1 - riser)) + 0.9), dz: g ? 4 : a < riser ? 4 : a < 0.7 ? 3 : 2 }),
    paint: ({ a, x, y, z, grip: g }) => {
      const ay = Math.floor(Math.abs(y + 0.5));
      if (g) return peatCol(x, y, z, seed);
      if (a < riser) return ironCol(x, z, ay, seed + 1);
      if (a > 0.9) return J(P.toothHi, x, y, z, seed + 2, 0.02);
      if ((ay + (x + 4) * 2 + z) % 9 === 0) return J(P.reed, x, y, z, seed + 3, 0.03);
      return hideCol(x, ay, z, seed + 4);
    },
    decor: (c) => {
      const ey = grip + (L * riser - grip) * 0.55;
      for (const dir of [-1, 1]) {
        const z = limbZ(ey / L);
        // A bead of wisp-light either side of the riser.
        for (const x of [-3, 3]) c.set(x, dir * ey, z, P.wisp, true);
        // Teeth standing off the back of each limb.
        for (const k of [0.45, 0.6, 0.75]) {
          const yy = dir * Math.round(L * k);
          const zz = limbZ(k);
          fang(c, curve((t) => [0, yy + dir * t * 1.2, zz + 1 + t * 3.6], 4), 1.1, 0.3, seed + 7);
        }
      }
      for (const y of [-1, 0]) for (let z = 1; z <= 3; z++) c.set(-1, y, z, z === 2 ? P.wispHi : P.wisp, true);
      if (o.decor) o.decor(c, limbZ);
    },
    string: { color: P.reedHi, glow: false },
  });
}

/** Reedsnap Shortbow: two short hide limbs off a knot of iron. */
function quagShortbow(K) {
  return hideBow(K, { L: 32, D: 14, recurve: 7, grip: 5, riser: 0.36, r0: 2.2, seed: 1200 });
}

/** Hydraneck Longbow: hide limbs ending in small gator heads, a fin of glowing gas down each. */
function quagBow(K) {
  return hideBow(K, {
    L: 46, D: 22, recurve: 9, grip: 6, riser: 0.3, r0: 2.6, seed: 1210,
    decor: (c, limbZ) => {
      for (const dir of [-1, 1]) {
        for (let k = 15; k <= 36; k++) {
          const zc = limbZ(k / 46) + 2;
          const reach = Math.round(Math.sin(((k - 15) / 21) * Math.PI) * 4) + 1;
          for (let q = 1; q <= reach; q++) c.set(0, dir * k, zc + q, q === reach ? P.wispLo : (k + q) % 5 === 0 ? P.wisp : P.hideMid, (k + q) % 5 === 0);
        }
        // A small head at the limb's tip, an eye glowing.
        const zt = limbZ(1);
        for (let dy = 0; dy < 4; dy++) for (const x of [-1, 0]) c.set(x, dir * (46 + dy), zt + 1, hideCol(x, dy, zt, 1211));
        c.set(1, dir * 47, zt + 1, P.gatorEye, true);
        c.set(-2, dir * 47, zt + 1, P.gatorEye, true);
      }
    },
  });
}

/** Drowned Arbalest: a stock of hide and bog iron, gator-jaw prods toothed along their fronts, a lantern over the trigger. */
function quagCrossbow(K) {
  return crossbowShape(K, {
    span: 25,
    stock: (x, y, z, pistol) => (pistol ? peatCol(x, y, z, 1220) : y === 2 && z % 6 === 0 ? J(P.rustHi, x, y, z, 1221, 0.03) : z % 14 < 2 ? ironCol(x, y, z, 1222) : hideCol(x, y, z, 1223)),
    prod: (a) => ({ z: 60 - 9 * a ** 1.6 + (a > 0.84 ? ((a - 0.84) / 0.16) * 5 : 0), th: a < 0.2 ? 6 : a < 0.6 ? 5 : a < 0.85 ? 4 : 3 }),
    prodPaint: ({ a, x, y, z }) => {
      if (a > 0.9) return J(P.toothHi, x, y, z, 1224, 0.02);
      if (a < 0.2) return ironCol(x, y, z, 1225);
      if ((Math.floor(Math.abs(x + 0.5)) + y) % 6 === 0) return J(P.tooth, x, y, z, 1226, 0.03);
      return hideCol(x, y, z, 1227);
    },
    stringCol: P.reedHi,
    rail: (c) => {
      for (let z = 22; z <= 66; z++) for (const x of [-1, 0]) c.set(x, 3, z, J(z % 8 === 0 ? P.rustHi : P.iron, x, z, 0, 1228, 0.04));
    },
    decor: (c) => {
      for (let x = -5; x <= 4; x++) for (let y = -3; y <= 3; y++) for (let z = 55; z <= 65; z++) {
        if (y < -1 && Math.abs(x + 0.5) > 2.6) continue;
        c.set(x, y, z, hideCol(x, y, z, 1229));
      }
      // Teeth along the front of the prods' root, and a lantern over the trigger.
      for (const d of [-1, 1]) for (let k = 0; k < 4; k++) fang(c, curve((t) => [d * (5 + k * 3), 0, 64 + t * 4], 4), 1, 0.3, 1230 + k);
      hangLantern(K, c, 0, 4, 22, 0.7);
      K.rod(c, -13, -11, 3.6, (x, y, z) => ironCol(x, y, z, 1235));
      reedWrap(c, -10, 12, 3.4, 3, 1236);
    },
  });
}

/* --------------------------- the rare drops --------------------------- */

/**
 * The Jawspear of the Mire Hydra: the gator head's own lower jaw on a haft of her neck bones. The haft is a column of
 * bone vertebrae in moss-slick hide, wound with reed; the head is the jaw itself, two long jawbones meeting in a point
 * like a spearhead with a row of yellowed teeth standing up along each, the mouth inside it glowing with marsh gas, and
 * a drowned lantern hanging under the hinge.
 */
export function quagmawSpearVoxels(K) {
  const c = K.ctx();
  // The haft: vertebrae, hide between them.
  K.rod(c, -30, 96, 2.3, (x, y, z) => ((z + 30) % 9 < 3 ? J(P.bone, x, y, z, 1240, 0.04) : hideCol(x, y, z, 1241)));
  for (let z = -24; z < 90; z += 9) K.ringAt(c, z, 2.6, P.toothLo, 1);
  hideGrip(K, c, -6, 30, 2.6, 1242);
  K.ball(c, 0, 0, -32, 3.4, (x, y, z) => J(P.bone, x, y, z, 1243, 0.04));
  wispBead(K, c, 0, 0, -35, 1.6);
  // The hinge: a knuckle of hide and bone.
  K.ball(c, 0, 0, 98, 5.2, (x, y, z) => hideCol(x, y, z, 1244));
  for (const s of [-1, 1]) c.set(s * 5, 1, 100, P.gatorEye, true);
  // The jaw: two jawbones from the hinge to a point, a groove of glowing gas between them.
  const jawW = (t) => 6.2 * (1 - t ** 1.3) + 0.6;
  sweep(c, {
    z0: 100, z1: 172,
    right: jawW, left: jawW,
    thick: (t) => Math.round(lerp(6, 2, t)),
    paint: (p) => {
      const { ed, u, x, y, z, top, bot, t } = p;
      if (u < 0.32 && t < 0.86 && (top || bot)) return { c: t < 0.5 ? P.wispHi : P.wisp, g: true };
      if (u < 0.36) return J(P.mouth, x, y, z, 1245, 0.04);
      if (ed < 1.2) return J(t > 0.88 ? P.toothHi : P.bone, x, y, z, 1246, 0.03);
      const col = hideCol(x, y, z, 1247);
      return top || bot ? col : shade(col, 0.86);
    },
  });
  // Teeth: a row standing out from each jawbone, longest at the front of the jaw, interleaved.
  for (let k = 0; k < 13; k++) {
    const t = 0.06 + k * 0.068;
    const z = 100 + t * 72;
    const w = jawW(t);
    for (const s of [-1, 1]) {
      const len = 4.4 - k * 0.18 + (k % 3 === 1 ? 1.4 : 0);
      fang(c, curve((u) => [s * (w + u * len), (k % 2) - 0.5, z + u * len * 0.45], len), 1.2 - k * 0.04, 0.3, 1248 + k);
    }
  }
  // Weed trailing from the hinge, and a drowned lantern hanging under it.
  for (const s of [-1, 1]) tube(c, curve((t) => [s * (3 + t * 2), -1, 96 - t * 14], 14), (t) => lerp(0.9, 0.4, t), (t) => (t > 0.7 ? P.mossHi : P.weed));
  hangLantern(K, c, 0, -5, 96, 1);
  return c.done();
}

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
    quagmawspear: () => quagmawSpearVoxels(K),
    quagsword: () => quagSword(K),
    quaggreatsword: () => quagGreatsword(K),
    quagdual: () => quagDual(K),
    quagspear: () => quagSpear(K),
    quagscythe: () => quagScythe(K),
    quagstaff: () => quagStaff(K),
    quagwand: () => quagWand(K),
    quagshortbow: () => quagShortbow(K),
    quagbow: () => quagBow(K),
    quagcrossbow: () => quagCrossbow(K),
  };
}
