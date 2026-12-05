/**
 * Skyrend, the Tempest Gryphon's weapon set, each piece made from the gryphon itself: hooked talon gold for every
 * blade and point, slate-blue pinions barred in white for guards, fans and fletching, silver-grey tempest hide for
 * the grips, copper lightning-rod quills green with verdigris, storm eyes burning gold, and blue-white lightning
 * crawling in the fullers.
 *
 * Also its two rare drops: Pinionbolt, Glaive of the Tempest (a glaive of its own pinion) and the Eye of the
 * Tempest (a necklace).
 */
import { SKY as P } from '../data/skyrend.js';
import { J, lerp, shade, hash3, sweep, curve, tube, crystal, bowShape, crossbowShape, pathBlade } from './monsterKit.js';
import { HILT } from './greatswordKit.js';

/** The Skyrend theme for the shared weapon builders (hammer grips, shield and book bases). */
export const SKYR_THEME = {
  wrap: P.fur, wrapLo: P.furLo, wrapHi: P.furHi, blade: P.gold, edge: P.goldHi, dark: P.slateLo,
  guard: P.copper, guardHi: P.copperHi, glow: P.bolt, glow2: P.boltHi, wood: P.slate, string: P.whiteHi,
  membrane: P.slateMid, membraneHi: P.white, claw: P.goldHi, horn: P.gold, hornDark: P.goldLo,
};

export const S_BOLT = { core: P.boltHi, mid: P.bolt, skin: P.boltLo };
export const S_EYE = { core: P.eyeHi, mid: P.eye, skin: P.gold };

/** Talon gold: banded like a claw's growth rings, a long polished highlight down it. */
export const goldCol = (x, y, z, seed = 1200) => {
  const h = hash3(x, y, z >> 1, seed);
  if ((x + y + Math.floor(z / 3)) % 9 === 0) return J(P.goldHi, x, y, z, seed + 1, 0.03);
  return J(Math.floor(z / 7) % 4 === 0 ? P.goldLo : h < 0.2 ? shade(P.gold, 0.9) : P.gold, x, y, z, seed + 2, 0.035);
};

/** Tempest hide: silver-grey lion fur dappled with slate. */
export const hideCol = (x, y, z, seed = 1210) => {
  const h = hash3(x >> 1, y >> 1, z >> 1, seed);
  return J(h > 0.84 ? P.slateMid : h > 0.6 ? P.furHi : h > 0.18 ? P.fur : P.furLo, x, y, z, seed + 1, 0.045);
};

/** Copper gone green in patches: the lightning-rod quills of its crest. */
export const copperCol = (x, y, z, seed = 1220) => {
  const h = hash3(x >> 1, y >> 1, z >> 1, seed);
  return J(h > 0.82 ? P.verdigris : h > 0.55 ? P.copperHi : h > 0.15 ? P.copper : P.copperLo, x, y, z, seed + 1, 0.04);
};

/** Slate ash wood for the long hafts, a grain running down it. */
const slateWood = (x, y, z, seed = 1230) => J((z >> 2) % 3 === 0 ? P.slateLo : x + y > 0 ? P.slateMid : P.slate, x, y, z, seed, 0.05);

const norm = (v) => {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
};
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

/**
 * A pinion feather from `root` along `dir`, its vanes spread along `side`: a white rachis, slate vanes barred
 * in white like a hawk's, tips darker, the leading vane narrower than the trailing one. `curl` lifts the vane
 * edges along the feather's normal; `bolt` lights the rachis with crawling lightning.
 */
export function feather(c, root, dir, side, len, w, o = {}) {
  const { seed = 1240, curl = 0.6, bolt = false, lead = 0.55, two = false, white = false } = o;
  const d = norm(dir);
  const s0 = norm(side);
  const n = norm(cross(d, s0));
  const s = cross(n, d);
  for (let t = 0; t <= len; t += 0.5) {
    const f = t / len;
    const ww = w * (f < 0.15 ? f / 0.15 : 1) * (f > 0.7 ? Math.sqrt(Math.max(0, 1 - (f - 0.7) / 0.3)) : 1);
    for (let q = -ww * lead; q <= ww; q += 0.5) {
      const qq = Math.abs(q) / Math.max(0.5, q < 0 ? ww * lead : ww);
      const lift = curl * qq * qq;
      const x = root[0] + d[0] * t + s[0] * q + n[0] * lift;
      const y = root[1] + d[1] * t + s[1] * q + n[1] * lift;
      const z = root[2] + d[2] * t + s[2] * q + n[2] * lift;
      if (Math.abs(q) < 0.6) {
        if (bolt && f > 0.1 && f < 0.9 && Math.floor(t * 2) % 5 !== 0) c.set(x, y, z, hash3(Math.round(t), 1, 2, seed) < 0.3 ? P.boltHi : P.bolt, true);
        else c.set(x, y, z, f < 0.2 ? P.whiteLo : P.whiteHi);
        if (two) c.set(x + n[0], y + n[1], z + n[2], P.white);
        continue;
      }
      // White bars across the vane, slanting back from the rachis like a hawk's barring.
      const bar = Math.floor((t - Math.abs(q) * 0.5) / 3) % 2 === 0;
      const tip = f > 0.86 || qq > 0.92;
      const col = white ? (bar ? P.whiteHi : P.white) : tip ? P.slateLo : bar && qq > 0.15 ? (q < 0 ? P.whiteLo : P.white) : q < 0 ? P.slateMid : P.slate;
      c.set(x, y, z, J(col, Math.round(x), Math.round(y), Math.round(z), seed, 0.04));
    }
  }
}

/** A jagged lightning streak from a to b, in glowing voxels. */
export function lightning(c, a, b, seed = 1250, jag = 1.4) {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const n = Math.max(2, Math.round(len / 3));
  let prev = a;
  for (let i = 1; i <= n; i++) {
    const f = i / n;
    const off = i === n ? 0 : (hash3(i, seed, 3, 1251) - 0.5) * 2 * jag;
    const off2 = i === n ? 0 : (hash3(i, seed, 7, 1252) - 0.5) * 2 * jag;
    const p = [lerp(a[0], b[0], f) + off, lerp(a[1], b[1], f) + off2 * 0.4, lerp(a[2], b[2], f) + off2 * 0.5];
    const m = Math.ceil(Math.hypot(p[0] - prev[0], p[1] - prev[1], p[2] - prev[2]) * 2);
    for (let k = 0; k <= m; k++) {
      const g = k / m;
      c.set(lerp(prev[0], p[0], g), lerp(prev[1], p[1], g), lerp(prev[2], p[2], g), (i + k) % 4 === 0 ? P.boltHi : P.bolt, true);
    }
    prev = p;
  }
}

/** A storm eye: a gold iris round a black-blue pupil lit from inside, in a ring of copper. Faces along axis n (0 x, 1 y, 2 z). */
export function stormEye(c, p, r, n = 1, s = 1) {
  const R = Math.ceil(r) + 1;
  for (let k = -R; k <= R; k++)
    for (let j = -R; j <= R; j++)
      for (let i = -R; i <= R; i++) {
        const q = [i + 0.5, j + 0.5, k + 0.5];
        const out = q[n] * s;
        const a = q[(n + 1) % 3];
        const b = q[(n + 2) % 3];
        const d = Math.hypot(a, b);
        if (d > r) continue;
        const dome = Math.sqrt(Math.max(0, 1 - (d / r) ** 2)) * r * 0.45;
        if (out < -0.5 || out > dome + 0.5) continue;
        const x = Math.floor(p[0] + i);
        const y = Math.floor(p[1] + j);
        const z = Math.floor(p[2] + k);
        if (d > r * 0.8) c.set(x, y, z, J(d > r * 0.92 ? P.copperLo : P.copper, x, y, z, 1260, 0.04));
        else if (d < r * 0.22) c.set(x, y, z, P.boltHi, true);
        else if (d < r * 0.36) c.set(x, y, z, P.boltLo, true);
        else c.set(x, y, z, d < r * 0.55 ? P.eyeHi : P.eye, true);
      }
}

/** A grip of tempest hide bound with a slate thong, copper bands at each end. */
function hideGrip(K, c, z0, z1, r, seed = 1270) {
  K.rod(c, z0, z1, r, (x, y, z) => {
    const ang = Math.atan2(y + 0.5, x + 0.5);
    return (Math.floor(z * 0.5 + ang * 1.2) & 3) === 0 ? J(P.slateLo, x, y, z, seed, 0.04) : hideCol(x, y, z, seed + 1);
  });
  K.ringAt(c, z0, r, P.copper, 1);
  K.ringAt(c, z1, r, P.copperHi, 2);
}

/** A copper pommel cap with a storm eye in its end. */
function pommel(K, c, z, r = 3) {
  K.ball(c, 0, 0, z - 1, r, (x, y, zz) => copperCol(x, y, zz, 1280));
  K.ball(c, 0, 0, z - r, r * 0.5, (x, y, zz, d) => (d < 0.5 ? P.eyeHi : P.eye), true);
}

/** A tuft of storm-grey down. */
function downTuft(K, c, x0, y0, z0, r, seed = 1290) {
  K.ball(c, x0, y0, z0, r, (x, y, z) => {
    const h = hash3(x, y, z, seed);
    return h > 0.7 ? P.cloudHi : h > 0.3 ? P.cloudMid : P.cloud;
  });
  for (let i = 0; i < 10; i++) {
    const a = hash3(i, 1, 1, seed) * Math.PI * 2;
    const b = (hash3(i, 2, 1, seed) - 0.5) * 2.2;
    for (let k = 0; k <= 2; k++) c.set(x0 + Math.cos(a) * (r + k), y0 + Math.sin(a) * (r + k), z0 + b - k * 0.6, k === 2 ? P.cloudHi : P.cloudMid);
  }
}

/** A long haft of slate ash banded in copper. */
function slateHaft(K, c, z0, z1, r, seed = 1300, every = 18) {
  K.rod(c, z0, z1, r, (x, y, z) => (((z - z0) % every) < 2 ? copperCol(x, y, z, seed) : slateWood(x, y, z, seed + 1)));
}

/* ------------------------------- swords ------------------------------- */

/** Paint for a talon blade: gold, a bright edge, and a vein of lightning meandering down the middle. */
function talonBlade(p, o = {}) {
  const { vein = true, seed = 1310 } = o;
  const { ed, x, y, z, top, bot, t, xc } = p;
  if (ed < 1.1) return J(t > 0.9 ? P.whiteHi : P.goldHi, x, y, z, seed, 0.03);
  if (ed < 2) return J(P.gold, x, y, z, seed + 1, 0.03);
  const vx = (xc ?? 0) + Math.sin(z * 0.45) * 1.3 + Math.sin(z * 0.17) * 0.8;
  if (vein && (top || bot) && t > 0.04 && t < 0.86 && Math.abs(x + 0.5 - vx) < 0.8) return { c: z % 5 ? P.bolt : P.boltHi, g: true };
  const col = goldCol(x, y, z, seed + 2);
  return top || bot ? col : shade(col, 0.88);
}

/** Talonbrand Saber: one hooked talon for a blade, swept pinions for a guard, a copper quill at the cross. */
function skyrSword(K) {
  const c = K.ctx();
  hideGrip(K, c, -6, 10, 2.1);
  pommel(K, c, -7, 3);
  K.rod(c, 10, 13, 3.4, (x, y, z) => copperCol(x, y, z, 1320));
  // Two pinions each side, swept back like folded wings.
  for (const d of [-1, 1]) {
    feather(c, [d * 2.5, 0, 12], [d * 1, 0, -0.55], [0, 0, 1], 15, 2.6, { seed: 1321, lead: 0.4 });
    feather(c, [d * 2.5, 0, 11], [d * 0.8, 0, -0.95], [0, 0, 1], 11, 2.2, { seed: 1322, lead: 0.4 });
  }
  stormEye(c, [0, 3.4, 11.5], 2.6, 1, 1);
  stormEye(c, [0, -3.4, 11.5], 2.6, 1, -1);
  // The copper quill standing up at the cross, along the back of the blade.
  tube(c, curve((t) => [-4 - t * 2, 0, 12 + t * 14], 16), (t) => lerp(1.2, 0.5, t), (t, d, x, y, z) => (t > 0.85 ? { c: P.boltHi, g: true } : copperCol(x, y, z, 1323)));
  sweep(c, {
    z0: 14, z1: 97,
    right: (t) => 5.2 * (1 - t ** 2.4) + 0.4,
    left: (t) => 3 * (1 - t ** 1.4) + 0.4,
    bend: (t) => 12 * t ** 2.6,
    thick: (t) => Math.round(lerp(5, 2, t)),
    paint: (p) => talonBlade(p, { seed: 1324 }),
  });
  return c.done();
}

/**
 * Stormcaller Greatsword: a long straight blade of hammered talon gold with a copper storm-rod down the fuller,
 * lightning branching off it, a guard of spread pinions and a storm eye in the pommel. On the shared hilt.
 */
function skyrGreatsword(K) {
  const c = K.ctx();
  hideGrip(K, c, HILT.grip0, HILT.grip1, 2.1, 1330);
  K.rod(c, HILT.riser, HILT.riser + 1, 2.75, (x, y, z) => copperCol(x, y, z, 1331));
  K.ball(c, 0, 0, HILT.pommel - 2, 3.2, (x, y, z) => copperCol(x, y, z, 1332));
  K.ball(c, 0, 0, HILT.pommel - 4.6, 1.7, (x, y, z, d) => (d < 0.5 ? P.eyeHi : P.eye), true);
  K.rod(c, HILT.guard, HILT.blade, 4.2, (x, y, z) => (z === HILT.guard || z === HILT.blade ? J(P.goldHi, x, y, z, 1333, 0.03) : copperCol(x, y, z, 1334)));
  // The guard: a pair of wings spread from the cross, three pinions a side, lifting toward their tips.
  for (const d of [-1, 1]) {
    feather(c, [d * 3.5, 0, 11], [d, 0, 0.45], [0, 0, 1], 19, 3, { seed: 1335, lead: 0.4, bolt: true });
    feather(c, [d * 3.5, 0, 10], [d, 0, 0.05], [0, 0, 1], 16, 2.6, { seed: 1336, lead: 0.4 });
    feather(c, [d * 3.5, 0, 9], [d, 0, -0.35], [0, 0, 1], 12, 2.2, { seed: 1337, lead: 0.4 });
  }
  stormEye(c, [0, 4.4, 10.5], 3.2, 1, 1);
  stormEye(c, [0, -4.4, 10.5], 3.2, 1, -1);
  const z0 = HILT.blade + 1;
  const z1 = 124;
  const half = (t) => (t < 0.82 ? 7.6 - t * 1.2 : (7.6 - 0.82 * 1.2) * (1 - ((t - 0.82) / 0.18) ** 1.25)) + 0.3;
  sweep(c, {
    z0, z1, right: half, left: half,
    thick: (t) => Math.round(lerp(7, 3, t)),
    paint: (p) => {
      const off = Math.abs(p.x + 0.5 - p.xc);
      // The storm-rod down the fuller, lightning crawling inside it.
      if (p.t < 0.8 && off < 1.6 && (p.top || p.bot)) {
        if (off < 0.7 && p.z % 6 !== 0) return { c: p.z % 4 ? P.bolt : P.boltHi, g: true };
        return copperCol(p.x, p.y, p.z, 1338);
      }
      return talonBlade(p, { vein: false, seed: 1339 });
    },
  });
  // Lightning branching off the rod toward the edges.
  for (const [zA, d, len] of [[30, 1, 5], [44, -1, 5], [58, 1, 4.5], [72, -1, 4.5], [86, 1, 4], [98, -1, 3.5]]) {
    for (const y of [-4, 3]) lightning(c, [d * 1.4, y, zA], [d * len, y, zA + 6], 1340 + zA, 0.7);
  }
  return c.done();
}

/** Gryphon's Rakes: a hooked gold talon in each hand, a tuft of storm-grey down at the pommel. */
function skyrDual(K) {
  const c = K.ctx();
  hideGrip(K, c, -4, 8, 1.8, 1350);
  downTuft(K, c, 0, 0, -6, 2.4, 1351);
  K.rod(c, 9, 11, 3, (x, y, z) => copperCol(x, y, z, 1352));
  feather(c, [2.5, 0, 10], [1, 0, -0.7], [0, 0, 1], 8, 1.8, { seed: 1353, lead: 0.4 });
  feather(c, [-2.5, 0, 10], [-1, 0, -0.7], [0, 0, 1], 8, 1.8, { seed: 1354, lead: 0.4 });
  const o = { x0: 0, z0: 11, a0: 0.2, len: 50, turn: 1.6, side: -1 };
  pathBlade(c, {
    ...o,
    thick: (f) => Math.round(lerp(6, 2, f)),
    width: (f) => 5 * (1 - f ** 1.5) + 0.6,
    paint: (p) => {
      const { ed, x, y, z, f, top, bot, u } = p;
      if (ed < 1.1) return J(f > 0.85 ? P.whiteHi : P.goldHi, x, y, z, 1355, 0.03);
      if (u < 0.2 && (top || bot) && f > 0.06 && f < 0.75 && z % 4) return { c: P.bolt, g: true };
      const col = goldCol(x, y, z, 1356);
      return top || bot ? col : shade(col, 0.88);
    },
  });
  return c.done();
}

/* ------------------------------- polearms ------------------------------ */

/** Divebeak Spear: a hooked gold beak for a point, a storm eye either side of it, pinions streaming below. */
function skyrSpear(K) {
  const c = K.ctx();
  slateHaft(K, c, -30, 100, 2, 1360);
  hideGrip(K, c, -6, 30, 2.3, 1361);
  pommel(K, c, -31, 3);
  K.rod(c, 94, 104, 3.6, (x, y, z) => copperCol(x, y, z, 1362));
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2 + 0.3;
    feather(c, [Math.cos(a) * 3, Math.sin(a) * 3, 95], [Math.cos(a) * 0.45, Math.sin(a) * 0.45, -1], [-Math.sin(a), Math.cos(a), 0], 15, 2.2, { seed: 1363 + k, lead: 0.5, curl: 0.3 });
  }
  // The beak: broad at the cere, its upper mandible hooking over at the point.
  sweep(c, {
    z0: 104, z1: 156,
    right: (t) => 5.8 * (1 - t ** 1.1) + 0.4,
    left: (t) => 3.4 * (1 - t ** 0.75) + 0.4,
    bend: (t) => -7 * t ** 3,
    thick: (t) => Math.round(lerp(7, 2, t)),
    paint: (p) => {
      if (p.t < 0.12) return J(p.t < 0.06 ? P.goldLo : P.gold, p.x, p.y, p.z, 1369, 0.04);
      return talonBlade(p, { seed: 1370 });
    },
  });
  stormEye(c, [0.5, 3.6, 109], 2.2, 1, 1);
  stormEye(c, [0.5, -3.6, 109], 2.2, 1, -1);
  return c.done();
}

/** Galecleaver Scythe: a sweeping blade cut from one great pinion, edged in talon gold, a crackling quill at the socket. */
function skyrScythe(K) {
  const c = K.ctx();
  slateHaft(K, c, -14, 92, 2.1, 1380);
  hideGrip(K, c, -10, 22, 2.3, 1381);
  hideGrip(K, c, 40, 54, 2.3, 1382);
  pommel(K, c, -15, 3);
  K.rod(c, 84, 95, 3.6, (x, y, z) => copperCol(x, y, z, 1383));
  tube(c, curve((t) => [2 + t * 5, 0, 90 + t * 12 - t * t * 4], 14), (t) => lerp(1.2, 0.5, t), (t, d, x, y, z) => (t > 0.8 ? { c: P.boltHi, g: true } : copperCol(x, y, z, 1384)));
  lightning(c, [7, 0, 98], [10, 0, 104], 1385, 1);
  const o = { x0: -2, z0: 94, a0: -1.2, len: 58, turn: -1.7, side: -1 };
  pathBlade(c, {
    ...o,
    thick: (f, u) => Math.round(lerp(5, 2, f) * (u > 0.5 ? 0.7 : 1)),
    width: (f) => 11 * (1 - f ** 1.35) + 0.6,
    paint: (p) => {
      const { ed, x, y, z, f, top, bot, u } = p;
      if (ed < 1.2) return J(f > 0.85 ? P.whiteHi : P.goldHi, x, y, z, 1386, 0.03);
      if (ed < 2.2) return J(P.gold, x, y, z, 1387, 0.03);
      // The rachis, lightning inside it; the vane barred slate and white.
      if (u < 0.12) return top || bot ? (z % 5 && f < 0.75 ? { c: P.bolt, g: true } : P.whiteHi) : P.white;
      const bar = Math.floor(f * 16 - u * 2) % 2 === 0;
      const col = bar ? (u > 0.3 ? P.white : P.whiteLo) : u > 0.75 ? P.slateLo : P.slate;
      return J(top || bot ? col : shade(col, 0.85), x, y, z, 1388, 0.04);
    },
  });
  return c.done();
}

/* ---------------------------- staff and wand -------------------------- */

/** Lightning-Rod Staff: a copper rod whose crown of three prongs cages a storm eye, pinions fanned under the head. */
function skyrStaff(K) {
  const c = K.ctx();
  K.rod(c, -14, 94, 2, (x, y, z) => copperCol(x, y, z, 1390));
  hideGrip(K, c, -6, 26, 2.3, 1391);
  pommel(K, c, -15, 3);
  K.rod(c, 88, 98, 3.8, (x, y, z) => (z === 88 || z === 98 ? J(P.goldHi, x, y, z, 1392, 0.03) : copperCol(x, y, z, 1393)));
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2;
    feather(c, [Math.cos(a) * 3.4, Math.sin(a) * 3.4, 91], [Math.cos(a), Math.sin(a), -0.9], [-Math.sin(a), Math.cos(a), 0], 14, 2.2, { seed: 1394 + k, lead: 0.5, curl: 0.3 });
  }
  // Three prongs bowing out and back in to a point over the eye.
  const tips = [];
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.5;
    const pts = curve((t) => [Math.cos(a) * (2.6 + Math.sin(t * Math.PI * 0.9) * 10), Math.sin(a) * (2.6 + Math.sin(t * Math.PI * 0.9) * 10), 97 + t * 34], 40);
    tube(c, pts, (t) => lerp(1.9, 0.8, t), (t, d, x, y, z) => (t > 0.92 ? J(P.goldHi, x, y, z, 1400, 0.02) : copperCol(x, y, z, 1401 + i)));
    tips.push(pts[Math.round(pts.length * 0.62)]);
  }
  // The storm eye, held in the cage, and the lightning leaping to it from the prongs.
  K.orb(c, 0, 0, 114, 6.4, P.eyeHi, P.eye, P.bolt);
  for (let i = 0; i < 3; i++) lightning(c, tips[i], [0, 0, 114], 1405 + i, 1.1);
  crystal(c, [0, 0, 133], [0, 0, 1], 4, 1.8, S_BOLT, { seed: 1408, sides: 4, skinGlow: true });
  return c.done();
}

/** Staticpin Wand: a Stormfledgling's pin feather in a copper ferrule, a spark snapping at its tip. */
function skyrWand(K) {
  const c = K.ctx();
  hideGrip(K, c, -6, 17, 1.9, 1410);
  pommel(K, c, -7, 2.6);
  K.rod(c, 18, 25, 2.6, (x, y, z) => (z === 21 ? J(P.goldHi, x, y, z, 1411, 0.03) : copperCol(x, y, z, 1412)));
  feather(c, [0, 0, 25], [0.05, 0, 1], [1, 0, 0], 40, 3.6, { seed: 1413, lead: 0.7, curl: 0.8, bolt: true, two: true });
  for (const d of [-1, 1]) lightning(c, [d * 2, 0, 50], [d * 4.5, 0, 60], 1414 + d, 0.6);
  crystal(c, [2, 0, 69], [0.05, 0, 1], 5, 2.2, S_BOLT, { seed: 1416, sides: 4, skinGlow: true });
  return c.done();
}

/* ----------------------------- bows ---------------------------------- */

/** Bow limbs of pinion shaft from a hide riser, feathers along their backs, down at the nocks. */
function pinionBow(K, o) {
  const { L, D, recurve, grip, riser, r0, seed, gold = false } = o;
  const limbZ = (a) => -Math.round(D * a ** 1.55) + (a > 0.8 ? Math.round(((a - 0.8) / 0.2) ** 1.3 * recurve) : 0);
  return bowShape(K, {
    L, grip,
    limb: (a, g) => ({ z: limbZ(a), hw: g ? 3 : a < riser ? r0 + 0.6 : Math.max(1.2, r0 * (1 - (a - riser) / (1 - riser)) + 0.9), dz: g ? 4 : a < riser ? 4 : a < 0.7 ? 3 : 2 }),
    paint: ({ a, x, y, z, grip: g }) => {
      if (g) return hideCol(x, y, z, seed);
      if (a < riser) return Math.abs(y) % 6 < 1 ? copperCol(x, y, z, seed + 1) : hideCol(x, z, y, seed + 2);
      if (a > 0.92) return J(P.goldHi, x, y, z, seed + 3, 0.02);
      if (gold) return goldCol(x, y, z, seed + 4);
      return J(Math.abs(x + 0.5) < 1 ? P.whiteHi : P.whiteLo, x, y, z, seed + 5, 0.04);
    },
    decor: (c) => {
      for (const dir of [-1, 1]) {
        // Pinions laid along the back of each limb, pointing toward the tip.
        const n = o.feathers;
        for (let k = 0; k < n; k++) {
          const a = riser + (k + 0.4) * ((0.86 - riser) / n);
          const yy = dir * Math.round(L * a);
          feather(c, [0, yy, limbZ(a) + 1.5], [0, dir * 1, 0.5], [1, 0, 0], o.flen, o.fw, { seed: seed + 10 + k, lead: 0.6, curl: 0.4 });
        }
        downTuft(K, c, 0, dir * (L - 1), limbZ(1) + 2, 1.6, seed + 20);
      }
      // A storm-gold bead in the arrow rest.
      for (const y of [-1, 0]) for (let z = 1; z <= 3; z++) c.set(-1, y, z, z === 2 ? P.eyeHi : P.eye, true);
    },
    string: { color: P.whiteHi, glow: false },
  });
}

/** Fledgling Shortbow: two short limbs of pinion shaft, fledgling down at each nock. */
function skyrShortbow(K) {
  return pinionBow(K, { L: 32, D: 13, recurve: 6, grip: 5, riser: 0.34, r0: 2.2, seed: 1420, feathers: 2, flen: 9, fw: 2 });
}

/** Skyreach Longbow: limbs of talon gold, each backed by great pinions, sprung from a copper-banded riser. */
function skyrBow(K) {
  return pinionBow(K, { L: 46, D: 20, recurve: 10, grip: 6, riser: 0.28, r0: 2.6, seed: 1440, gold: true, feathers: 3, flen: 12, fw: 2.6 });
}

/** Thunderbolt Arbalest: a hide stock on a copper frame, talon prods swept back like wings, a copper quill sight. */
function skyrCrossbow(K) {
  return crossbowShape(K, {
    span: 26,
    stock: (x, y, z, pistol) => (pistol ? hideCol(x, y, z, 1460) : y === 2 || z % 10 === 0 ? copperCol(x, y, z, 1461) : hideCol(x, y, z, 1462)),
    prod: (a) => ({ z: 61 - 13 * a ** 1.3 + (a > 0.86 ? ((a - 0.86) / 0.14) * 4 : 0), th: a < 0.2 ? 6 : a < 0.6 ? 5 : a < 0.85 ? 4 : 3 }),
    prodPaint: ({ a, x, y, z }) => {
      if (a > 0.9) return J(P.goldHi, x, y, z, 1463, 0.02);
      if (a < 0.16) return copperCol(x, y, z, 1464);
      return goldCol(x, y, z, 1465);
    },
    stringCol: P.whiteHi,
    rail: (c) => {
      for (let z = 22; z <= 66; z++) for (const x of [-1, 0]) c.set(x, 3, z, z % 8 === 0 ? P.copperHi : J(P.copper, x, z, 0, 1466, 0.04));
    },
    decor: (c) => {
      // Feathers trailing back off each prod, like the pinions of a stooping wing.
      for (const d of [-1, 1]) {
        for (let k = 0; k < 3; k++) {
          const a = 0.35 + k * 0.2;
          const x = d * a * 26;
          const z = 61 - 13 * a ** 1.3;
          feather(c, [x, 0, z - 1.5], [d * 0.35, 0, -1], [1, 0, 0], 13 - k * 2, 2.2, { seed: 1467 + k, lead: 0.5, curl: 0.3 });
        }
      }
      for (let x = -5; x <= 4; x++) for (let y = -3; y <= 3; y++) for (let z = 56; z <= 65; z++) {
        if (y < -1 && Math.abs(x + 0.5) > 2.6) continue;
        c.set(x, y, z, copperCol(x, y, z, 1470));
      }
      stormEye(c, [0, 4, 60.5], 3, 1, 1);
      // The copper quill sight, and a storm eye over the trigger.
      tube(c, curve((t) => [0, 4 + t * 4, 30 + t * 12], 14), (t) => lerp(1, 0.5, t), (t, d, x, y, z) => (t > 0.85 ? { c: P.boltHi, g: true } : copperCol(x, y, z, 1471)));
      stormEye(c, [0, 3.4, 14], 2.2, 1, 1);
      K.rod(c, -13, -11, 3.6, (x, y, z) => copperCol(x, y, z, 1472));
    },
  });
}

/* ---------------------------- the maul ------------------------------- */

/**
 * Thunderhold Maul (Two-Handed): a block of storm-dark flint on a long hide-wound haft, a copper cap with a
 * lightning sigil on each striking face, a storm eye on each cheek, a crest of copper quills along the crown and
 * gold talons gripping the head at the socket. At the finer voxel of the other boss two-handed hammers.
 */
function skyrHammerTwo(K) {
  const c = K.ctx();
  slateHaft(K, c, -10, 70, 2.3, 1480, 14);
  hideGrip(K, c, -8, 38, 2.8, 1481);
  K.ball(c, 0, 0, -11, 3.6, (x, y, z) => copperCol(x, y, z, 1482));
  K.ball(c, 0, 0, -14, 1.8, (x, y, z, d) => (d < 0.5 ? P.eyeHi : P.eye), true);
  const Z0 = 84;
  for (let z = Z0 - 14; z <= Z0 + 14; z++)
    for (let y = -11; y <= 11; y++)
      for (let x = -23; x <= 23; x++) {
        const ax = Math.abs(x + 0.5);
        const ay = Math.abs(y + 0.5);
        const az = Math.abs(z + 0.5 - Z0);
        // An octagonal block, bevelled on every long edge.
        if (ay + az > 20 || ax > 23) continue;
        if (ax > 19 && ay + az > 15) continue;
        const shell = ax > 21 || ay > 9.5 || az > 12.5 || ay + az > 18.5;
        if (!shell) continue;
        let col;
        if (ax > 20.5) col = copperCol(x, y, z, 1483);
        else if (Math.abs(ax - 12) < 1.2) col = J(P.copperHi, x, y, z, 1484, 0.03);
        else {
          const h = hash3(x >> 2, y >> 2, z >> 2, 1485);
          col = J(h > 0.8 ? P.slateMid : h > 0.3 ? P.slateLo : P.cloudLo, x, y, z, 1486, 0.04);
        }
        c.set(x, y, z, col);
      }
  // A lightning sigil burnt into each striking face.
  for (const s of [-1, 1]) {
    const zig = [[0, 9], [-3, 2], [2, 1], [-1, -9]];
    for (let i = 0; i < zig.length - 1; i++) {
      const [ya, za] = zig[i];
      const [yb, zb] = zig[i + 1];
      for (let k = 0; k <= 16; k++) {
        const f = k / 16;
        const y = lerp(ya, yb, f);
        const z = Z0 + lerp(za, zb, f);
        for (const dy of [0, 1]) c.set(s * 23 + (s > 0 ? 0 : -1), y + dy, z, P.boltHi, true);
      }
    }
  }
  stormEye(c, [0, 11, Z0], 6, 1, 1);
  stormEye(c, [0, -12, Z0], 6, 1, -1);
  // A crest of copper quills along the crown.
  for (let i = 0; i < 7; i++) {
    const x = -15 + i * 5;
    const h = 9 + (3 - Math.abs(i - 3)) * 2;
    tube(c, curve((t) => [x - t * 3, 0, Z0 + 14 + t * h], h), (t) => lerp(1.6, 0.6, t), (t, d, xx, yy, zz) => (t > 0.86 ? { c: P.boltHi, g: true } : copperCol(xx, yy, zz, 1487 + i)));
  }
  // Gold talons gripping the head at the socket.
  for (const [a, b] of [[0.6, 1], [2.5, -1], [3.8, 1], [5.6, -1]]) {
    tube(c, curve((t) => [Math.cos(a) * (3 + t * 9), Math.sin(a) * (3 + t * 6), Z0 - 24 + t * 12 + Math.sin(t * Math.PI) * 2 * b], 16), (t) => lerp(2, 0.6, t), (t, d, x, y, z) => (t > 0.85 ? J(P.goldHi, x, y, z, 1495, 0.02) : goldCol(x, y, z, 1496)));
  }
  return { ...c.done(), size: K.WEAPON_SIZE * 0.85 };
}

/* --------------------------- the rare drops --------------------------- */

/**
 * Pinionbolt, Glaive of the Tempest: one of Skyrend's own great primaries, its shaft stiffened into a blade of
 * talon gold and lightning, mounted on a long haft of slate ash bound in tempest hide. A gold talon hooks back
 * off the socket and a copper quill crest stands over the storm eye at its collar.
 */
export function skyrendGlaiveVoxels(K) {
  const c = K.ctx();
  slateHaft(K, c, -30, 112, 2.2, 1500, 16);
  hideGrip(K, c, -8, 30, 2.5, 1501);
  hideGrip(K, c, 56, 70, 2.5, 1502);
  // A spike of gold for a butt, a storm eye above it.
  tube(c, curve((t) => [0, 0, -30 - t * 8], 8), (t) => lerp(2.6, 0.6, t), (t, d, x, y, z) => goldCol(x, y, z, 1503));
  K.rod(c, 104, 116, 4, (x, y, z) => (z === 104 || z === 116 ? J(P.goldHi, x, y, z, 1504, 0.03) : copperCol(x, y, z, 1505)));
  stormEye(c, [0, 4, 110], 3.2, 1, 1);
  stormEye(c, [0, -4, 110], 3.2, 1, -1);
  // The talon hooking back off the socket.
  tube(c, curve((t) => [-3 - Math.sin(t * 1.6) * 12, 0, 112 - t * 6 + Math.sin(t * Math.PI) * 6], 22), (t) => lerp(2.6, 0.5, t), (t, d, x, y, z) => (t > 0.85 ? J(P.whiteHi, x, y, z, 1506, 0.02) : goldCol(x, y, z, 1507)));
  // The blade: the pinion itself, a long gold edge on its leading vane, lightning in its rachis.
  const o = { x0: 1, z0: 116, a0: 0.12, len: 66, turn: -0.5, side: 1 };
  pathBlade(c, {
    ...o,
    thick: (f, u) => Math.round(lerp(6, 2, f) * (u > 0.6 ? 0.7 : 1)),
    width: (f) => (f < 0.12 ? 4 + f * 40 : 8.8 * (1 - ((f - 0.12) / 0.88) ** 2.2)) + 0.6,
    paint: (p) => {
      const { ed, x, y, z, f, top, bot, u } = p;
      if (ed < 1.3) return J(f > 0.88 ? P.whiteHi : P.goldHi, x, y, z, 1508, 0.03);
      if (ed < 2.6) return goldCol(x, y, z, 1509);
      const bar = Math.floor(f * 20 - u * 3) % 2 === 0;
      const col = bar ? (u > 0.35 ? P.white : P.whiteLo) : u > 0.8 ? P.slateLo : P.slate;
      return J(top || bot ? col : shade(col, 0.85), x, y, z, 1510, 0.04);
    },
  });
  // The trailing vane, narrower, barred, behind the rachis.
  pathBlade(c, {
    ...o, side: -1,
    thick: (f) => Math.round(lerp(4, 2, f)),
    width: (f) => 4 * (1 - f ** 1.6) + 0.5,
    paint: (p) => {
      const { ed, x, y, z, f, u } = p;
      if (u < 0.18) return z % 4 && f < 0.85 ? { c: z % 3 ? P.bolt : P.boltHi, g: true } : P.whiteHi;
      if (ed < 1) return J(P.slateLo, x, y, z, 1511, 0.04);
      return J(Math.floor(f * 20 + u * 3) % 2 ? P.slateMid : P.whiteLo, x, y, z, 1512, 0.04);
    },
  });
  // Lightning arcing off the edge.
  for (const [z, len] of [[132, 6], [150, 5], [166, 4]]) lightning(c, [9, 0, z], [9 + len, 0, z + 5], 1513 + z, 0.9);
  return c.done();
}

/**
 * The Eye of the Tempest: one of Skyrend's storm-gold eyes, still lit from inside, set in a copper ring and a
 * sunburst of its slate and white feathers, clasped by four gold talons, on a chain of copper links and gold
 * beads. Flat for the catalog, or worn round the neck. The pendant faces +z.
 */
export function skyrendEyeVoxels(K, { worn = false } = {}) {
  const c = K.ctx();
  // The sunburst of feathers behind the eye.
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * Math.PI * 2 + 0.13;
    const len = k % 2 ? 9 : 12;
    feather(c, [Math.cos(a) * 6, Math.sin(a) * 6, -2 - (k % 2)], [Math.cos(a), Math.sin(a), 0], [-Math.sin(a), Math.cos(a), 0], len, k % 2 ? 2 : 2.6, { seed: 1520 + k, lead: 0.6, curl: 0.2, white: k % 4 === 1 });
  }
  // The copper ring, and the eye domed proud of it.
  for (let y = -9; y <= 9; y++)
    for (let x = -9; x <= 9; x++) {
      const d = Math.hypot(x + 0.5, y + 0.5);
      if (d > 8.6) continue;
      if (d > 6.6) {
        for (let z = -1; z <= 1; z++) c.set(x, y, z, J(d > 7.8 ? P.copperLo : (x + y) % 5 === 0 ? P.verdigris : P.copper, x, y, z, 1533, 0.04));
        continue;
      }
      const h = Math.round(Math.sqrt(Math.max(0, 1 - (d / 6.6) ** 2)) * 3);
      for (let z = -1; z <= 1 + h; z++) {
        let col;
        if (d < 1.6) col = P.boltHi;
        else if (d < 2.6) col = P.boltLo;
        else if (d < 4.2) col = P.eyeHi;
        else col = (Math.floor(Math.atan2(y + 0.5, x + 0.5) * 4) & 1) ? P.eye : P.gold;
        c.set(x, y, z, col, true);
      }
    }
  // Four gold talons clasping it from the corners.
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * Math.PI * 2 + Math.PI / 4;
    tube(c, curve((t) => [Math.cos(a) * (12 - t * 6), Math.sin(a) * (12 - t * 6), 1 + Math.sin(t * Math.PI) * 3], 10), (t) => lerp(1.8, 0.6, t), (t, d, x, y, z) => (t > 0.8 ? J(P.goldHi, x, y, z, 1534, 0.02) : goldCol(x, y, z, 1535)));
  }
  // Lightning flicking off the rim.
  for (const [a, b] of [[0.4, 1], [2.6, 2], [4.4, 3]]) lightning(c, [Math.cos(a) * 9, Math.sin(a) * 9, 2], [Math.cos(a) * 15, Math.sin(a) * 15, 2.5], 1536 + b, 0.8);
  // The bail: a copper ring at the top for the chain.
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    c.set(Math.cos(a) * 3, 21 + Math.sin(a) * 2.2, 0, P.copperHi);
    c.set(Math.cos(a) * 3, 21 + Math.sin(a) * 2.2, 1, P.copper);
  }
  // The chain: copper links, a gold bead every so often.
  const pts = [];
  if (!worn) {
    const Rx = 34;
    const Ry = 30;
    for (let i = 0; i <= 120; i++) {
      const th = (i / 120) * Math.PI * 2;
      pts.push([Rx * Math.sin(th), 21 + Ry * (1 - Math.cos(th)), -1 + Math.sin(th * 2) * 0.5]);
    }
  } else {
    const Rn = 22;
    for (let i = 0; i <= 120; i++) {
      const th = (i / 120) * Math.PI * 2;
      pts.push([Rn * Math.sin(th), 21 + 8 * (1 - Math.cos(th)) * 0.5, -Rn * (1 - Math.cos(th))]);
    }
  }
  tube(c, pts, worn ? 1.1 : 1.25, (t) => (Math.floor(t * 40) % 2 ? P.copper : P.copperHi));
  for (let k = 1; k < 8; k++) {
    const p = pts[Math.round((k / 8) * 120)];
    K.ball(c, p[0], p[1], p[2], 1.9, (x, y, z, d) => (d < 0.5 ? P.goldHi : P.gold));
  }
  return c.done();
}

export function skyrWeapons(K) {
  return {
    skyrhammer_twohand: () => skyrHammerTwo(K),
    skyrendglaive: () => ({ ...skyrendGlaiveVoxels(K), size: K.WEAPON_SIZE * 0.9 }),
    skyrsword: () => skyrSword(K),
    skyrgreatsword: () => skyrGreatsword(K),
    skyrdual: () => skyrDual(K),
    skyrspear: () => skyrSpear(K),
    skyrscythe: () => skyrScythe(K),
    skyrstaff: () => skyrStaff(K),
    skyrwand: () => skyrWand(K),
    skyrshortbow: () => skyrShortbow(K),
    skyrbow: () => skyrBow(K),
    skyrcrossbow: () => skyrCrossbow(K),
  };
}
