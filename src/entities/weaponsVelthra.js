/**
 * Velthra, the Briar Queen's weapon set, each piece grown from the mantis queen herself: polished blackthorn for
 * every blade and point, serrated in rose red like her scythes, grips of elm bark wound with briar, crimson blooms
 * whose hearts well with glowing amber sap, and leaves and leaf-wing membrane veined in gold.
 *
 * Also her two rare drops: the Briar Queen's Scythe (one of her own forelimbs) and the Bloodbloom (a necklace).
 */
import { VEL as P } from '../data/velthra.js';
import { J, lerp, shade, hash3, sweep, curve, tube, horn, crystal, bowShape, crossbowShape, pathBlade } from './monsterKit.js';

/** The Velthra theme for the shared weapon builders (hammer grips, shield and book bases). */
export const VELTH_THEME = {
  wrap: P.bark, wrapLo: P.barkLo, wrapHi: P.barkHi, blade: P.thorn, edge: P.roseHi, dark: P.thornLo,
  guard: P.petal, guardHi: P.petalHi, glow: P.sap, glow2: P.sapHi, wood: P.bark, string: P.leafHi,
  membrane: P.wing, membraneHi: P.wingHi, claw: P.rose, horn: P.thornHi, hornDark: P.thorn,
};

export const V_THORN = { root: P.thorn, body: P.thornHi, tip: P.roseHi };
export const V_SAP = { core: 0xfff6d8, mid: P.sapHi, skin: P.sap };

/** Elm bark: grey-brown plates split by dark fissures, a silver sheen on their crowns. */
export function bark(x, y, z, seed = 900) {
  const ang = Math.atan2(y + 0.5, x + 0.5);
  if (Math.abs(Math.sin(ang * 3 + z * 0.35)) < 0.18) return J(P.barkLo, x, y, z, seed, 0.04);
  const h = hash3(x >> 1, y >> 1, z >> 2, seed + 1);
  return J(h > 0.86 ? P.barkSilver : h > 0.55 ? P.barkMid : h > 0.2 ? P.bark : P.barkHi, x, y, z, seed + 2, 0.04);
}

/** Polished blackthorn: near black, with a long highlight running down it. */
const thornCol = (x, y, z, seed = 901) => J((x + y + Math.floor(z / 3)) % 7 === 0 ? P.thornHi : hash3(x, y, z >> 1, seed) < 0.25 ? P.thornLo : P.thorn, x, y, z, seed + 1, 0.04);

/** A thorn: a tapering blackthorn horn reddening toward its point. */
function thorn(c, pts, r0, r1 = 0.4, seed = 902) {
  horn(c, pts, r0, r1, V_THORN, { ridges: 3, seed, tipFrom: 0.7 });
}

/** A briar vine wound `turns` times round the z axis from z0 to z1 at radius r, with thorns standing off it. */
function briarWrap(c, z0, z1, r, turns, seed = 903, phase = 0, bare = []) {
  const n = Math.ceil((z1 - z0) * 3);
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const a = phase + t * turns * Math.PI * 2;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    const z = lerp(z0, z1, t);
    c.set(x, y, z, J(i % 5 ? P.thorn : P.thornHi, i, 0, 0, seed, 0.04));
    c.set(x * 1.1, y * 1.1, z + 0.5, P.thorn);
    if (hash3(i, seed, 1, 904) > 0.88 && !bare.some(([lo, hi]) => z >= lo - 1 && z <= hi + 1)) {
      c.set(x * 1.4, y * 1.4, z, P.thornHi);
      c.set(x * 1.7, y * 1.7, z + 1, P.rose);
    }
  }
}

/** A grip of elm bark bound with briar, a ring of leaves at each end. */
function barkGrip(K, c, z0, z1, r, seed = 905, bare = []) {
  K.rod(c, z0, z1, r, (x, y, z) => bark(x, y, z, seed));
  briarWrap(c, z0 + 1, z1 - 1, r + 0.4, (z1 - z0) / 9, seed + 1, 0, bare);
  K.ringAt(c, z0, r, P.leaf, 1);
  K.ringAt(c, z1, r, P.leafHi, 2);
}

/** A knot of bark for a pommel, with a bead of glowing sap set in its end. */
function pommel(K, c, z, r = 3) {
  K.ball(c, 0, 0, z - 1, r, (x, y, zz) => bark(x, y, zz, 906));
  K.ball(c, 0, 0, z - r, r * 0.5, (x, y, zz, d) => (d < 0.5 ? P.sapHi : P.sap), true);
}

/**
 * A crimson bloom facing along axis `n` (0 x, 1 y, 2 z) in direction s: five petals pale at the lip round a heart
 * of glowing sap.
 */
export function bloom(c, p, r, n = 1, s = 1, seed = 907, blood = false) {
  const R = Math.ceil(r) + 1;
  for (let k = -R; k <= R; k++)
    for (let j = -R; j <= R; j++)
      for (let i = -R; i <= R; i++) {
        const q = [i + 0.5, j + 0.5, k + 0.5];
        const a = q[(n + 1) % 3];
        const b = q[(n + 2) % 3];
        const out = q[n] * s;
        const d = Math.hypot(a, b);
        if (d > r) continue;
        // The petals cup outward toward their lips.
        const cup = (d / r) ** 2 * r * 0.5 - 0.4;
        if (Math.abs(out - cup) > 0.8) continue;
        const ang = Math.atan2(b, a);
        const lobe = Math.cos(ang * 5 + seed) * 0.5 + 0.5;
        if (d > r * (0.68 + 0.32 * lobe)) continue;
        const x = Math.floor(p[0] + i);
        const y = Math.floor(p[1] + j);
        const z = Math.floor(p[2] + k);
        if (d < r * 0.3) {
          c.set(x, y, z, d < r * 0.16 ? P.sapHi : P.sap, true);
          continue;
        }
        const lip = d > r * (0.56 + 0.32 * lobe);
        const col = blood ? (lip ? P.bloodHi : lobe < 0.3 ? P.blood : P.petal) : lip ? P.petalLip : lobe < 0.3 && d > r * 0.45 ? P.petalLo : hash3(x, y, z, seed) > 0.6 ? P.petalHi : P.petal;
        c.set(x, y, z, J(col, x, y, z, seed + 1, 0.04));
      }
}

/** A leaf lying in the x-z plane, pointing along (dx, dz), with a gold midrib. */
function leafAt(c, p, dx, dz, len, w, seed = 908) {
  const l = Math.hypot(dx, dz) || 1;
  const ux = dx / l;
  const uz = dz / l;
  for (let s = 0; s <= len; s += 0.5) {
    const f = s / len;
    const ww = Math.sin(Math.PI * f) ** 0.8 * w;
    for (let q = -ww; q <= ww; q += 0.5) {
      const x = p[0] + ux * s - uz * q;
      const z = p[2] + uz * s + ux * q;
      const mid = Math.abs(q) < 0.5;
      c.set(x, p[1] + Math.abs(q) * 0.15, z, mid ? P.vein : J(Math.abs(q) > ww - 0.7 ? P.leafLo : f > 0.5 ? P.leafHi : P.leaf, Math.round(x), 0, Math.round(z), seed, 0.04));
    }
  }
}

/** A bead of glowing sap. */
function sapBead(K, c, x, y, z, r = 1.6) {
  K.ball(c, x, y, z, r, (xx, yy, zz, d) => (d < 0.5 ? P.sapHi : P.sap), true);
}

/**
 * Paint for a blackthorn blade: polished black, a rose-red serrated cutting edge (the serrations themselves are
 * teeth on the sweep), and a vein of sap down the middle when `vein` is set.
 */
function thornBlade(p, o = {}) {
  const { vein = false, seed = 910 } = o;
  const { ed, u, x, y, z, top, bot, t } = p;
  if (ed < 1.1) return J(t > 0.9 ? P.roseHi : P.rose, x, y, z, seed, 0.03);
  if (ed < 2) return J(P.roseLo, x, y, z, seed + 1, 0.04);
  if (vein && u < 0.14 && (top || bot) && t > 0.05 && t < 0.85 && z % 7 > 0) return { c: hash3(x, y, z, seed + 2) < 0.3 ? P.sapHi : P.sap, g: true };
  const col = thornCol(x, y, z, seed + 3);
  return top || bot ? col : shade(col, 0.9);
}

/** Rose-red serrations: the teeth spec sweep() takes for one edge. */
const serrate = (side, from = 0.08, to = 0.85, every = 4, len = 3) => ({ side, from, to, every, len, base: 2, col: P.rose, tip: P.roseHi, rake: 0.7 });

/* ------------------------------- swords ------------------------------- */

/** Briarqueen Thornblade: a curved blade of blackthorn, serrated in rose, a bloom at the guard. */
function velthSword(K) {
  const c = K.ctx();
  barkGrip(K, c, -6, 10, 2.1);
  pommel(K, c, -7, 3);
  // The guard: two thorns curling forward, a bloom on each face.
  K.rod(c, 10, 14, 3.6, (x, y, z) => bark(x, y, z, 911));
  for (const d of [-1, 1]) thorn(c, curve((t) => [d * (3 + t * 8), 0, 12 + t * t * 8 + Math.sin(t * Math.PI) * 2], 12), 2.2, 0.4, 912);
  bloom(c, [0, 3.4, 12], 3.4, 1, 1, 913);
  bloom(c, [0, -3.4, 12], 3.4, 1, -1, 914);
  sweep(c, {
    z0: 15, z1: 98,
    right: (t) => 5.4 * (1 - t ** 2.2) + 0.4,
    left: (t) => 3.8 * (1 - t ** 1.6) + 0.4,
    bend: (t) => 9 * t ** 2,
    thick: (t) => Math.round(lerp(5, 2, t)),
    paint: (p) => thornBlade(p, { vein: true, seed: 915 }),
    teeth: [serrate(1, 0.1, 0.8, 5, 3)],
  });
  leafAt(c, [0, 0, 15], 1, 0.3, 7, 2, 916);
  leafAt(c, [0, 0, 15], -1, 0.3, 7, 2, 917);
  return c.done();
}

/** Thornheart Greatsword: a broad blackthorn blade serrated down both edges, sap burning in the fuller. */
function velthGreatsword(K) {
  const c = K.ctx();
  // No thorn spurs where the two fists close.
  barkGrip(K, c, -18, 26, 2.1, 905, [[-17, -9], [-4, 4]]);
  pommel(K, c, -19, 3.6);
  K.rod(c, 27, 32, 4.4, (x, y, z) => bark(x, y, z, 920));
  // Two great thorns for a guard, sweeping up beside the blade.
  for (const d of [-1, 1]) thorn(c, curve((t) => [d * (4 + Math.sin(t * 1.5) * 14), 0, 29 + t * t * 18 - Math.sin(t * Math.PI) * 3], 28), 3.2, 0.5, 921);
  bloom(c, [0, 4.2, 30], 4.6, 1, 1, 922);
  bloom(c, [0, -4.2, 30], 4.6, 1, -1, 923);
  const right = (t) => (t < 0.8 ? 8.2 : 8.2 * (1 - ((t - 0.8) / 0.2) ** 1.2)) + 0.3;
  const left = (t) => (t < 0.8 ? 8.2 : 8.2 * (1 - ((t - 0.8) / 0.2) ** 1.2)) + 0.3;
  sweep(c, {
    z0: 33, z1: 126, right, left,
    thick: (t) => Math.round(lerp(7, 3, t)),
    paint: (p) => {
      // The sap vein down the fuller, briar wound round the base of the blade.
      if (Math.abs(p.x - p.xc + 0.5) < 1.1 && p.t > 0.04 && p.t < 0.78 && (p.top || p.bot) && p.z % 9 > 1) return { c: hash3(p.x, p.y, p.z, 924) < 0.3 ? P.sapHi : P.sap, g: true };
      return thornBlade(p, { seed: 925 });
    },
    teeth: [serrate(1, 0.06, 0.78, 6, 4), serrate(-1, 0.06, 0.78, 6, 4)],
  });
  for (let z = 34; z < 48; z++) {
    const a = z * 0.7;
    c.set(Math.cos(a) * 9, Math.sin(a) * 4, z, P.thornHi);
    c.set(-Math.cos(a) * 9, -Math.sin(a) * 4, z, P.thorn);
  }
  leafAt(c, [0, 0, 34], 1, 0.6, 9, 2.5, 926);
  leafAt(c, [0, 0, 34], -1, 0.6, 9, 2.5, 927);
  return c.done();
}

/** Twin Mantis Scythes: a hooked blade like her own forelimb in each hand, serrated on the inside of the hook. */
function velthDual(K) {
  const c = K.ctx();
  barkGrip(K, c, -4, 8, 1.8);
  pommel(K, c, -5, 2.6);
  K.rod(c, 9, 12, 3, (x, y, z) => bark(x, y, z, 930));
  bloom(c, [0, 2.6, 10.5], 2.4, 1, 1, 931);
  bloom(c, [0, -2.6, 10.5], 2.4, 1, -1, 932);
  const o = { x0: 0, z0: 12, a0: 0.1, len: 54, turn: 1.25, side: -1 };
  pathBlade(c, {
    ...o,
    thick: (f) => Math.round(lerp(5, 2, f)),
    width: (f) => 5.4 * (1 - f ** 1.7) + 0.5,
    paint: (p) => {
      const { ed, x, y, z, f, top, bot } = p;
      if (ed < 1.1) return J(f > 0.85 ? P.roseHi : P.rose, x, y, z, 933, 0.03);
      const col = thornCol(x, y, z, 934);
      return top || bot ? col : shade(col, 0.9);
    },
  });
  // Rose serrations along the inside of the hook.
  let { x0: x, z0: z, a0: a } = o;
  for (let s = 0; s <= o.len * 0.8; s += 0.35) {
    if (s > 6 && Math.abs((s % 5) - 2.5) < 0.18) {
      const nx = -Math.cos(a);
      const nz = Math.sin(a);
      for (let k = 0; k < 3; k++) for (const yy of [-1, 0]) c.set(x - nx * (1 + k), yy, z - nz * (1 + k) + k * 0.6, k > 1 ? P.roseHi : P.rose);
    }
    x += Math.sin(a) * 0.35;
    z += Math.cos(a) * 0.35;
    a += (o.turn * 0.35) / o.len;
  }
  return c.done();
}

/* ------------------------------- polearms ------------------------------ */

/** A long haft of elm bark, briar wound up it. */
function barkHaft(K, c, z0, z1, r, seed = 940) {
  K.rod(c, z0, z1, r, (x, y, z) => bark(x, y, z, seed));
  briarWrap(c, z0 + 4, z1 - 4, r + 0.4, (z1 - z0) / 26, seed + 1);
}

/** The Impaler: one long thorn for a point, serrated in rose, two curling thorns and a bloom at its collar. */
function velthSpear(K) {
  const c = K.ctx();
  barkHaft(K, c, -30, 100, 2, 941);
  barkGrip(K, c, -6, 30, 2.3, 942);
  pommel(K, c, -31, 3);
  K.rod(c, 94, 104, 3.8, (x, y, z) => bark(x, y, z, 943));
  K.ringAt(c, 98, 3.8, P.petal, 3);
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2;
    leafAt(c, [Math.cos(a) * 3, Math.sin(a) * 3, 94], Math.cos(a), -0.6, 8, 2, 944 + k);
  }
  bloom(c, [0, 4, 99], 3.4, 1, 1, 950);
  bloom(c, [0, -4, 99], 3.4, 1, -1, 951);
  sweep(c, {
    z0: 104, z1: 160,
    right: (t) => 3.6 * (1 - t ** 1.4) + 0.4,
    left: (t) => 3.6 * (1 - t ** 1.4) + 0.4,
    thick: (t) => Math.round(lerp(5, 2, t)),
    paint: (p) => thornBlade(p, { vein: true, seed: 952 }),
    teeth: [serrate(1, 0.1, 0.75, 6, 3), serrate(-1, 0.1, 0.75, 6, 3)],
  });
  for (const d of [-1, 1]) thorn(c, curve((t) => [d * (3 + Math.sin(t * 1.6) * 8), 0, 101 + t * 22], 24), 2.2, 0.4, 953);
  return c.done();
}

/** Mantis Reaper: a scythe blade of blackthorn on a bark haft, its inner edge serrated in rose. */
function velthScythe(K) {
  const c = K.ctx();
  barkHaft(K, c, -14, 92, 2.1, 960);
  barkGrip(K, c, -10, 22, 2.3, 961);
  barkGrip(K, c, 40, 54, 2.3, 962);
  pommel(K, c, -15, 3);
  K.rod(c, 84, 95, 3.8, (x, y, z) => bark(x, y, z, 963));
  bloom(c, [0, 3.8, 90], 3.4, 1, 1, 964);
  bloom(c, [0, -3.8, 90], 3.4, 1, -1, 965);
  const o = { x0: -2, z0: 94, a0: -1.15, len: 58, turn: -1.85, side: -1 };
  pathBlade(c, {
    ...o,
    thick: (f) => Math.round(lerp(6, 2, f)),
    width: (f) => 12 * (1 - f ** 1.3) + 0.6,
    paint: (p) => {
      const { ed, x, y, z, f, top, bot, u } = p;
      if (ed < 1.1) return J(f > 0.85 ? P.roseHi : P.rose, x, y, z, 966, 0.03);
      if (ed < 2) return J(P.roseLo, x, y, z, 967, 0.04);
      if (u < 0.12 && (top || bot) && f < 0.7 && z % 6) return { c: P.sap, g: true };
      const col = thornCol(x, y, z, 968);
      return top || bot ? col : shade(col, 0.9);
    },
  });
  // Rose serrations along the cutting edge, and thorns along the back.
  let { x0: x, z0: z, a0: a } = o;
  for (let s = 0; s <= o.len * 0.82; s += 0.5) {
    const f = s / o.len;
    const nx = Math.cos(a) * -1;
    const nz = -Math.sin(a) * -1;
    const wd = 12 * (1 - f ** 1.3) + 0.6;
    if (s > 4 && Math.abs((s % 4.5) - 2.25) < 0.26) for (let k = 1; k <= 3; k++) for (const yy of [-1, 0]) c.set(x + nx * (wd + k) - Math.sin(a) * k * 0.5, yy, z + nz * (wd + k) - Math.cos(a) * k * 0.5, k > 2 ? P.roseHi : P.rose);
    if (s > 6 && Math.abs((s % 12) - 6) < 0.26) {
      const bx = x;
      const bz = z;
      thorn(c, curve((t) => [bx - nx * t * 6 + Math.sin(a) * t * 2, 0, bz - nz * t * 6 + Math.cos(a) * t * 2], 7), 1.8, 0.35, 969);
    }
    x += Math.sin(a) * 0.5;
    z += Math.cos(a) * 0.5;
    a += (o.turn * 0.5) / o.len;
  }
  return c.done();
}

/* ---------------------------- staff and wand -------------------------- */

/** Bloomheart Staff: briars curl up from a bark collar to cradle a great bloom with a heart of living sap. */
function velthStaff(K) {
  const c = K.ctx();
  barkHaft(K, c, -14, 86, 2, 970);
  barkGrip(K, c, -6, 26, 2.3, 971);
  pommel(K, c, -15, 3);
  K.rod(c, 82, 92, 4, (x, y, z) => bark(x, y, z, 972));
  for (let i = 0; i < 5; i++) {
    const ang = i * ((Math.PI * 2) / 5) + 0.3;
    thorn(c, curve((t) => [Math.cos(ang) * (3.5 + Math.sin(t * 2.6) * 10), Math.sin(ang) * (3.5 + Math.sin(t * 2.6) * 10), 90 + t * 34], 40), 2.4, 0.45, 973 + i);
    leafAt(c, [Math.cos(ang) * 4, Math.sin(ang) * 4, 88], Math.cos(ang), -0.4, 9, 2.4, 978 + i);
  }
  // The bloom opens upward round its heart of sap.
  bloom(c, [0, 0, 108], 10, 2, 1, 983);
  crystal(c, [0, 0, 110], [0, 0, 1], 9, 4.6, V_SAP, { seed: 984, sides: 6, skinGlow: true });
  for (const [x, y, z] of [[6, 3, 118], [-5, -4, 121], [-3, 6, 115], [4, -6, 116]]) sapBead(K, c, x, y, z, 1.1);
  // Sap running down the haft from the collar.
  for (const [x, y] of [[2, 1], [-2, -1]]) tube(c, curve((t) => [x, y, 82 - t * 18], 18), (t) => lerp(1.1, 0.5, t), (t, d, xx, yy, zz) => (zz % 4 === 0 ? null : { c: t < 0.3 ? P.sapHi : P.sap, g: true }));
  return c.done();
}

/** Thornling Wand: a single long thorn on a bark grip, a seed of glowing sap caught at its point. */
function velthWand(K) {
  const c = K.ctx();
  barkGrip(K, c, -6, 19, 1.9, 990);
  pommel(K, c, -7, 2.6);
  K.rod(c, 20, 24, 2.8, (x, y, z) => bark(x, y, z, 991));
  bloom(c, [0, 2.4, 22], 2.4, 1, 1, 992);
  bloom(c, [0, -2.4, 22], 2.4, 1, -1, 993);
  thorn(c, curve((t) => [-Math.sin(t * 1.3) * 4, 0, 24 + t * 32], 33), 2.4, 0.9, 994);
  for (let s = 0; s < 4; s++) {
    const z = 30 + s * 6;
    const xb = -Math.sin(((z - 24) / 32) * 1.3) * 4;
    thorn(c, curve((t) => [xb + (s % 2 ? 1 : -1) * t * 4, 0, z + t * 3], 5), 1, 0.3, 995 + s);
  }
  crystal(c, [-4, 0, 61], [-0.12, 0, 1], 6, 2.6, V_SAP, { seed: 999, sides: 6, skinGlow: true });
  return c.done();
}

/* ----------------------------- bows ---------------------------------- */

/** Thorn limbs from a bark riser, wound in briar, with a bloom either side of the grip. */
function briarBow(K, o) {
  const { L, D, recurve, grip, riser, r0, seed } = o;
  const limbZ = (a) => -Math.round(D * a ** 1.55) + (a > 0.78 ? Math.round(((a - 0.78) / 0.22) ** 1.3 * recurve) : 0);
  return bowShape(K, {
    L, grip,
    limb: (a, g) => ({ z: limbZ(a), hw: g ? 3 : a < riser ? r0 + 0.6 : Math.max(1.2, r0 * (1 - (a - riser) / (1 - riser)) + 0.9), dz: g ? 4 : a < riser ? 4 : a < 0.7 ? 3 : 2 }),
    paint: ({ a, x, y, z, grip: g }) => {
      const ay = Math.floor(Math.abs(y + 0.5));
      if (g) return bark(x, y, z, seed);
      if (a < riser) return bark(x, z, ay, seed + 1);
      if (a > 0.9) return J(P.roseHi, x, y, z, seed + 2, 0.02);
      // A briar spiralling round each limb.
      if ((ay + (x + 4) * 2 + z) % 9 === 0) return J(P.rose, x, y, z, seed + 3, 0.03);
      return thornCol(x, ay, z, seed + 4);
    },
    decor: (c) => {
      const ey = grip + (L * riser - grip) * 0.55;
      for (const dir of [-1, 1]) {
        const z = limbZ(ey / L);
        bloom(c, [3.2, dir * ey, z], 2.6, 0, 1, seed + 5);
        bloom(c, [-3.2, dir * ey, z], 2.6, 0, -1, seed + 6);
        // Thorns standing off the back of each limb.
        for (const k of [0.45, 0.6, 0.75]) {
          const yy = dir * Math.round(L * k);
          const zz = limbZ(k);
          thorn(c, curve((t) => [0, yy + dir * t * 1.5, zz + 1 + t * 4], 5), 1.2, 0.3, seed + 7);
        }
      }
      // A bead of sap glowing in the arrow rest.
      for (const y of [-1, 0]) for (let z = 1; z <= 3; z++) c.set(-1, y, z, z === 2 ? P.sapHi : P.sap, true);
      if (o.decor) o.decor(c, limbZ);
    },
    string: { color: P.leafHi, glow: false },
  });
}

/** Thornling Shortbow: two short thorn limbs off a knot of bark. */
function velthShortbow(K) {
  return briarBow(K, { L: 32, D: 14, recurve: 7, grip: 5, riser: 0.36, r0: 2.2, seed: 1000 });
}

/** Leafwing Longbow: thorn limbs, each with a leaf-wing veined in gold folded along its back. */
function velthBow(K) {
  return briarBow(K, {
    L: 46, D: 22, recurve: 9, grip: 6, riser: 0.3, r0: 2.6, seed: 1010,
    decor: (c, limbZ) => {
      for (const dir of [-1, 1]) {
        for (let k = 15; k <= 36; k++) {
          const zc = limbZ(k / 46) + 2;
          const reach = Math.round(Math.sin(((k - 15) / 21) * Math.PI) * 5) + 1;
          for (let q = 1; q <= reach; q++) c.set(0, dir * k, zc + q, q === reach ? P.wingLo : (k + q) % 5 === 0 ? P.vein : q < 3 ? P.wing : P.wingHi, (k + q) % 5 === 0);
        }
      }
    },
  });
}

/** Briarlock Crossbow: a bark stock bound in briar, thorn prods and a bloom over the trigger. */
function velthCrossbow(K) {
  return crossbowShape(K, {
    span: 25,
    stock: (x, y, z, pistol) => (pistol ? bark(x, y, z, 1020) : y === 2 && z % 6 === 0 ? J(P.thornHi, x, y, z, 1021, 0.03) : bark(x, y, z, 1022)),
    prod: (a) => ({ z: 60 - 9 * a ** 1.6 + (a > 0.84 ? ((a - 0.84) / 0.16) * 5 : 0), th: a < 0.2 ? 6 : a < 0.6 ? 5 : a < 0.85 ? 4 : 3 }),
    prodPaint: ({ a, x, y, z }) => {
      if (a > 0.9) return J(P.roseHi, x, y, z, 1023, 0.02);
      if (a < 0.2) return bark(x, y, z, 1024);
      if ((Math.floor(Math.abs(x + 0.5)) + y) % 7 === 0) return J(P.rose, x, y, z, 1025, 0.03);
      return thornCol(x, y, z, 1026);
    },
    stringCol: P.leafHi,
    rail: (c) => {
      for (let z = 22; z <= 66; z++) for (const x of [-1, 0]) c.set(x, 3, z, J(z % 8 === 0 ? P.thornHi : P.thorn, x, z, 0, 1027, 0.04));
    },
    decor: (c) => {
      for (let x = -5; x <= 4; x++) for (let y = -3; y <= 3; y++) for (let z = 55; z <= 65; z++) {
        if (y < -1 && Math.abs(x + 0.5) > 2.6) continue;
        c.set(x, y, z, bark(x, y, z, 1028));
      }
      bloom(c, [0, 4.4, 60], 3, 1, 1, 1029);
      for (const d of [-1, 1]) thorn(c, curve((t) => [d * (3.5 + Math.sin(t * 1.6) * 3), -2 + t * 1.5, 64 + t * 12], 13), 1.8, 0.35, 1030);
      bloom(c, [0, 3.4, 16], 2.4, 1, 1, 1031);
      K.rod(c, -13, -11, 3.6, (x, y, z) => bark(x, y, z, 1032));
      for (let z = -8; z <= 10; z += 3) leafAt(c, [-3, 1, z], -1, 0.4, 5, 1.5, 1033 + z);
    },
  });
}

/* --------------------------- the rare drops --------------------------- */

/**
 * The Briar Queen's Scythe: one of Velthra's own forelimbs. Its femur, polished blackthorn studded with two rows
 * of rose-tipped spines and bound in her bark, is the haft; her tibia is the blade, a great hooked scythe serrated
 * in rose red along its whole inner edge, and a crimson bloom opens at the joint with sap running from its heart.
 */
export function velthraScytheVoxels(K) {
  const c = K.ctx();
  // The haft: her femur, banded in bark where it was joined.
  K.rod(c, -16, 92, 2.4, (x, y, z) => (z % 22 < 4 ? bark(x, y, z, 1040) : thornCol(x, y, z, 1041)));
  barkGrip(K, c, -10, 22, 2.6, 1042);
  barkGrip(K, c, 42, 54, 2.6, 1043);
  K.ball(c, 0, 0, -17, 3.4, (x, y, z) => bark(x, y, z, 1044));
  sapBead(K, c, 0, 0, -20, 1.8);
  for (let z = 58; z <= 86; z += 5) {
    for (const d of [-1, 1]) thorn(c, curve((t) => [d * (2 + t * 3.5), -t * 1.2, z + t * 2.5], 5), 1.2, 0.3, 1045 + z);
  }
  // The joint: a knuckle of bark and a bloom with sap running from its heart.
  K.ball(c, 0, 0, 94, 5, (x, y, z) => bark(x, y, z, 1046));
  bloom(c, [0, 5, 94], 5, 1, 1, 1047, true);
  bloom(c, [0, -5, 94], 5, 1, -1, 1048, true);
  for (const [x, y] of [[1, 4], [-1, -4]]) tube(c, curve((t) => [x, y, 90 - t * 16], 16), (t) => lerp(1.1, 0.4, t), (t, d, xx, yy, zz) => (zz % 3 === 0 ? null : { c: t < 0.3 ? P.sapHi : P.sap, g: true }));
  // The blade: her tibia, a great hook of blackthorn.
  const o = { x0: -2, z0: 96, a0: -1.0, len: 70, turn: -2.25, side: -1 };
  pathBlade(c, {
    ...o,
    thick: (f) => Math.round(lerp(7, 2, f)),
    width: (f) => 12.5 * (1 - f ** 1.5) + 0.8,
    paint: (p) => {
      const { ed, x, y, z, f, top, bot, u } = p;
      if (ed < 1.2) return J(f > 0.85 ? P.roseHi : P.rose, x, y, z, 1049, 0.03);
      if (ed < 2.2) return J(P.roseLo, x, y, z, 1050, 0.04);
      if (u < 0.1 && (top || bot) && f > 0.04 && f < 0.75 && z % 5) return { c: hash3(x, y, z, 1051) < 0.3 ? P.sapHi : P.sap, g: true };
      const col = thornCol(x, y, z, 1052);
      return top || bot ? col : shade(col, 0.88);
    },
  });
  // Rose serrations the whole length of the cutting edge, and a spur at the point like the tarsus claw.
  let { x0: x, z0: z, a0: a } = o;
  for (let s = 0; s <= o.len * 0.9; s += 0.4) {
    const f = s / o.len;
    const nx = -Math.cos(a);
    const nz = Math.sin(a);
    const wd = 12.5 * (1 - f ** 1.5) + 0.8;
    if (s > 3 && Math.abs((s % 3.6) - 1.8) < 0.21) {
      for (let k = 1; k <= 3; k++) for (const yy of [-1, 0]) c.set(x + nx * (wd + k) - Math.sin(a) * k * 0.6, yy, z + nz * (wd + k) - Math.cos(a) * k * 0.6, k > 2 ? P.roseHi : P.rose);
    }
    x += Math.sin(a) * 0.4;
    z += Math.cos(a) * 0.4;
    a += (o.turn * 0.4) / o.len;
  }
  return c.done();
}

/**
 * The Bloodbloom: one of the flowers of Velthra's crown in full, blood-red rage, its heart a bead of glowing amber
 * sap, caged in blackthorn briar on a chain of thorn links and sap seeds. Flat for the catalog, or worn round the
 * neck. The pendant faces +z.
 */
export function velthraBloomVoxels(K, { worn = false } = {}) {
  const c = K.ctx();
  // Leaves behind the flower.
  for (let k = 0; k < 6; k++) {
    const ang = (k / 6) * Math.PI * 2 + 0.25;
    for (let s = 0; s <= 15; s += 0.5) {
      const f = s / 15;
      const ww = Math.sin(Math.PI * f) * 3.4;
      for (let q = -ww; q <= ww; q += 0.5) {
        const x = Math.cos(ang) * (6 + s) - Math.sin(ang) * q;
        const y = Math.sin(ang) * (6 + s) + Math.cos(ang) * q;
        c.set(x, y, -2, Math.abs(q) < 0.5 ? P.vein : f > 0.6 ? P.leafHi : P.leaf, Math.abs(q) < 0.5 && f < 0.5);
      }
    }
  }
  // The bloom: two rings of blood-red petals cupping forward round the heart.
  for (let y = -16; y <= 16; y++)
    for (let x = -16; x <= 16; x++) {
      const d = Math.hypot(x + 0.5, y + 0.5);
      if (d > 15.5) continue;
      const ang = Math.atan2(y + 0.5, x + 0.5);
      const outer = Math.cos(ang * 5) * 0.5 + 0.5;
      const inner = Math.cos(ang * 5 + Math.PI) * 0.5 + 0.5;
      if (d < 5) {
        // The heart: a dome of glowing sap.
        const h = Math.round(Math.sqrt(Math.max(0, 25 - d * d)) * 0.7);
        for (let z = 0; z <= 2 + h; z++) c.set(x, y, z, d < 2.6 ? 0xfff6d8 : d < 4 ? P.sapHi : P.sap, true);
        continue;
      }
      const inPetal = d < 9.5 + inner * 2.5;
      const outPetal = d < 11 + outer * 4.5;
      if (!inPetal && !outPetal) continue;
      const z = Math.round(inPetal ? 2 + (d - 5) * 0.45 : (d - 5) * 0.3);
      const lip = inPetal ? d > 8.5 + inner * 2.5 : d > 9.6 + outer * 4.5;
      const col = lip ? P.bloodHi : inPetal ? (hash3(x, y, 1, 1060) > 0.6 ? P.petal : P.bloodHi) : outer < 0.25 ? P.blood : hash3(x, y, 2, 1061) > 0.7 ? P.petal : P.blood;
      c.set(x, y, z, J(col, x, y, z, 1062, 0.04));
      c.set(x, y, z - 1, J(shade(col, 0.7), x, y, z, 1063, 0.04));
    }
  // A cage of blackthorn briar round the bloom, rose-tipped thorns standing off it.
  for (let i = 0; i < 160; i++) {
    const t = i / 160;
    const a = t * Math.PI * 2;
    const r = 16 + Math.sin(a * 7) * 0.8;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    const z = 1 + Math.sin(a * 5) * 1.4;
    c.set(x, y, z, J(i % 9 ? P.thorn : P.thornHi, i, 0, 0, 1064, 0.04));
    c.set(x, y, z - 1, P.thornLo);
    if (i % 16 === 3) {
      for (let k = 1; k <= 3; k++) c.set(x + Math.cos(a) * k, y + Math.sin(a) * k, z + k * 0.3, k > 2 ? P.roseHi : k > 1 ? P.rose : P.thornHi);
    }
  }
  // The bail: a knot of thorns at the top, a ring for the chain.
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    c.set(Math.cos(a) * 3, 21 + Math.sin(a) * 2.2, 0, P.thornHi);
    c.set(Math.cos(a) * 3, 21 + Math.sin(a) * 2.2, 1, P.thorn);
  }
  for (const s of [-1, 1]) thorn(c, curve((t) => [s * (2 + t * 6), 17 + t * 4, 1 + t], 7), 1.3, 0.3, 1065);
  // The chain: thorn links with a seed of sap every so often.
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
  tube(c, pts, worn ? 1.1 : 1.25, (t, d, x, y, z) => (Math.floor(t * 40) % 2 ? P.thorn : P.thornHi));
  for (let k = 1; k < 8; k++) {
    const p = pts[Math.round((k / 8) * 120)];
    K.ball(c, p[0], p[1], p[2], 1.9, (x, y, z, d) => (d < 0.5 ? P.sapHi : P.sap), true);
  }
  return c.done();
}

/**
 * Rootbound Maul (Two-Handed): a great burl of elm bark on a long briar-wound haft, studded with blackthorn thorns,
 * a blood-red bloom with a sap heart on each striking face and leaves fanning from the socket. Sculpted at the finer
 * voxel of the other boss two-handed hammers (twoHammersBoss.js), the same length in the hand.
 */
function velthHammerTwo(K) {
  const c = K.ctx();
  K.rod(c, -10, 70, 2.3, (x, y, z) => bark(x, y, z, 1070));
  barkGrip(K, c, -8, 38, 2.8, 1071);
  briarWrap(c, 40, 70, 2.8, 2.5, 1072);
  K.ball(c, 0, 0, -11, 3.6, (x, y, z) => bark(x, y, z, 1073));
  sapBead(K, c, 0, 0, -14, 1.8);
  const Z0 = 84;
  // The burl: a lumpy ellipsoid of bark, broader at the faces.
  for (let z = Z0 - 18; z <= Z0 + 18; z++)
    for (let y = -13; y <= 13; y++)
      for (let x = -22; x <= 22; x++) {
        const lump = hash3(x >> 2, y >> 2, z >> 2, 1074) * 0.12;
        const q = ((x + 0.5) / 21) ** 2 + ((y + 0.5) / 12) ** 2 + ((z + 0.5 - Z0) / 17) ** 2;
        if (q > 1 - lump) continue;
        if (q < 0.7) continue;
        c.set(x, y, z, bark(x, y, z, 1075));
      }
  // Thorns off the crown and the flanks.
  for (const [x, y, z, dx, dy, dz, l] of [[0, 0, Z0 + 16, 0, 0, 1, 10], [-10, 0, Z0 + 13, -0.4, 0, 1, 8], [10, 0, Z0 + 13, 0.4, 0, 1, 8], [0, 11, Z0 + 4, 0, 1, 0.4, 7], [0, -11, Z0 + 4, 0, -1, 0.4, 7], [8, 10, Z0 - 6, 0.3, 1, -0.2, 6], [-8, -10, Z0 - 6, -0.3, -1, -0.2, 6]]) {
    thorn(c, curve((t) => [x + dx * t * l, y + dy * t * l, z + dz * t * l], l), 2.4, 0.4, 1076 + z);
  }
  // A bloom on each striking face.
  bloom(c, [20, 0, Z0], 9, 0, 1, 1077, true);
  bloom(c, [-20, 0, Z0], 9, 0, -1, 1078, true);
  // Leaves fanning from the socket.
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2;
    leafAt(c, [Math.cos(a) * 3, Math.sin(a) * 3, Z0 - 17], Math.cos(a), -0.5, 9, 2.4, 1080 + k);
  }
  return { ...c.done(), size: K.WEAPON_SIZE * 0.85 };
}

export function velthWeapons(K) {
  return {
    velthhammer_twohand: () => velthHammerTwo(K),
    velthrascythe: () => ({ ...velthraScytheVoxels(K), size: K.WEAPON_SIZE * 0.85 }),
    velthsword: () => velthSword(K),
    velthgreatsword: () => velthGreatsword(K),
    velthdual: () => velthDual(K),
    velthspear: () => velthSpear(K),
    velthscythe: () => velthScythe(K),
    velthstaff: () => velthStaff(K),
    velthwand: () => velthWand(K),
    velthshortbow: () => velthShortbow(K),
    velthbow: () => velthBow(K),
    velthcrossbow: () => velthCrossbow(K),
  };
}
