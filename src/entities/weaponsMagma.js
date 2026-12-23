/**
 * Gear made from the cinderkin of the Emberdeep: black basalt crust over molten rock, living embers, black glass
 * and a little gold.
 *
 * Forged (data/catalog.js): Slagbrand (magmasword), the Basalt Breaker in one hand and in two (magmahammer,
 * magmahammer_twohand), the Crucible Staff (magmastaff), the Emberstring Longbow (magmabow) and Calderawall, the
 * shield of the Cindercrust Plate set (magmaset).
 *
 * Rare drops: Mountainbreaker, the Magma Lord's maul (kharzulmaul), the Heart of the Mountain (mountainheart, a
 * necklace), the Caldera Signet (kharzulring), the Furnace Door (skorrshield) and Ashara's Black-Glass Brand
 * (asharawand).
 *
 * Conventions match the other held weapons: grip at the origin, the weapon along +z; a blade lies flat in the x-z
 * plane; a maul's striking bar runs along x.
 */
import { MAGMA } from '../data/magmaLord.js';
import { mix } from '../engine/voxel.js';
import { J, lerp, hash3, vnoise, curve, tube, sweep, bowShape } from './monsterKit.js';
import { SHAFT, shaft, sculpt, ball3, limb3, box3, join3, band, orb, motes } from './staffKit.js';

/** The cinderkin's colours for gear: MAGMA (data/magmaLord.js) and the black glass and gold worked with it. */
export const CINDER = {
  crust: MAGMA.crust ?? 0x2a2224, crustHi: MAGMA.crustHi ?? 0x54474a, crustLo: 0x1c1618, ash: MAGMA.ash ?? 0x6a6266,
  fire: MAGMA.fire ?? 0xff6a12, fireHi: MAGMA.fireHi ?? 0xffd66a, fireDeep: MAGMA.fireDeep ?? 0xc42a06, white: MAGMA.white ?? 0xfff4c8,
  glass: 0x1e1a26, glassHi: 0x7a6a94, glassEdge: 0xc8bce0,
  gold: MAGMA.gold ?? 0xe8a020, goldHi: 0xffd060, goldLo: 0x9a6410,
  iron: 0x2c2a2e, ironHi: 0x5a565e, rivet: 0x8a8690,
};
const P = CINDER;

/** The cinderkin theme for the shared builders (hammer grips, shield and book bases). */
export const MAGMA_THEME = {
  wrap: P.crust, wrapLo: P.crustLo, wrapHi: P.crustHi, blade: P.crustHi, edge: P.glassEdge, dark: P.crustLo,
  guard: P.gold, guardHi: P.goldHi, glow: P.fire, glow2: P.fireHi, wood: P.crust, string: P.fire,
  membrane: P.fireDeep, membraneHi: P.fire, claw: P.glass, horn: P.glassHi, hornDark: P.glass,
};

/**
 * Marks a sculpt whose glowing voxels are fire or a burning eye: meshGear (humanoid.js) then draws them in their own
 * colour, past the screen's tone curve, which would bleach orange fire to peach.
 */
const hot = (r) => {
  r.M.hot = true;
  return r;
};

/* ------------------------------ materials ------------------------------ */

/** Dead crust: black basalt in plates, a grey sheen on the odd one. */
export function crustRock(x, y, z, seed = 7000) {
  // Broad facets rather than speckle: each plate of crust holds one tone, a grey sheen where a facet faces the light.
  const n = vnoise(x * 0.34, y * 0.34, z * 0.34, seed);
  const pit = hash3(x, y, z, seed + 3) < 0.04;
  return J(pit || n < 0.33 ? P.crustLo : n > 0.78 ? P.ash : n > 0.64 ? P.crustHi : P.crust, x, y, z, seed + 1, 0.03);
}
const mod = (n, m) => ((n % m) + m) % m;
/** Gold let into the rock: bright on a high side. */
const goldInlay = (x, y, z, hi = false, seed = 7005) => J(hi ? P.goldHi : hash3(x, y, z, seed) < 0.25 ? P.goldLo : P.gold, x, y, z, seed + 1, 0.03);
/**
 * Basalt with the fire showing: crust, split by seams of molten rock that glow. `open` widens the seams (0.03 is a
 * hairline crack, 0.08 a plate adrift on the melt).
 */
export function basalt(x, y, z, seed = 7010, open = 0.034) {
  const n = Math.abs(vnoise(x * 0.21, y * 0.21, z * 0.21, seed) - 0.5);
  if (n < open * 0.45) return { c: P.fireHi, g: true };
  if (n < open) return { c: P.fire, g: true };
  if (n < open * 1.7) return J(mix(P.fireDeep, P.crust, 0.55), x, y, z, seed + 1, 0.03);
  return crustRock(x, y, z, seed + 2);
}
/** Molten rock, hottest in the middle: d runs 0 at the core to 1 at the skin. */
export const melt = (d) => ({ c: d < 0.3 ? P.white : d < 0.6 ? P.fireHi : d < 0.85 ? P.fire : P.fireDeep, g: true });
/** Black glass: near black, a violet sheen where a flake catches the light, a pale line on an edge. */
export function blackGlass(x, y, z, seed = 7020, edge = false) {
  if (edge) return J(P.glassEdge, x, y, z, seed, 0.02);
  return J(hash3((x + y) >> 1, (y + z) >> 1, (z - x) >> 1, seed + 1) > 0.8 ? P.glassHi : P.glass, x, y, z, seed + 2, 0.025);
}
const goldBand = (c, z, r, h = 2, seed = 7030) => {
  band(c, z, r, P.gold, { h, seed });
  if (h > 1) shaft(c, z + h - 1, z + h - 1, r + 0.5, (x, y, zz) => J(P.goldHi, x, y, zz, seed + 1, 0.03));
};

/** A grip of cinderstone wound in gold wire. */
function wireGrip(c, z0, z1, r, seed = 7040) {
  shaft(c, z0, z1, r, (x, y, z, ang) => (((Math.round(z * 0.8 + ang * 1.6) % 5) + 5) % 5 === 0 ? J(P.gold, x, y, z, seed, 0.03) : crustRock(x, y, z, seed + 1)));
}
/** A living ember: a coal that glows in a cage of its own cooled rock. */
function emberCoal(c, p, r, seed = 7050) {
  orb(c, p, r, [P.fireDeep, P.fire, P.fireHi, P.white], { kind: 'crust', crust: P.crust, cover: 0.42, seed, glint: null });
}
/** A spike of black glass from a to b, r thick at its root. */
function glassSpike(c, a, b, r, seed = 7060) {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  tube(c, curve((t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)], len), (t) => lerp(r, 0.45, t ** 0.8), (t, d, x, y, z) => blackGlass(x, y, z, seed, t > 0.82 || (d > 0.7 && (x + y + z) % 3 === 0)));
}

/** Claws of gold closed over whatever sits at p: n of them, opening toward -z (`dir` -1) or +z. */
function goldClaws(c, p, r, n = 4, dir = -1, seed = 7070) {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + 0.6;
    tube(c, curve((t) => [p[0] + Math.cos(a) * (0.8 + Math.sin(t * Math.PI * 0.62) * r), p[1] + Math.sin(a) * (0.8 + Math.sin(t * Math.PI * 0.62) * r), p[2] - dir * r + dir * t * r * 2.1], Math.ceil(r * 3)), 0.75, (t, d, x, y, z) => goldInlay(x, y, z, t > 0.75, seed));
  }
}
/** A run of molten rock down from p, l long: white where it gathers to fall. */
function drip(c, x, y, z, l) {
  for (let k = 0; k < l; k++) c.set(x, y, z - k, k === l - 1 ? P.white : k > l - 3 ? P.fireHi : k ? P.fire : P.fireDeep, true);
}

/* ------------------------------ forged weapons ------------------------------ */

/** Slagbrand: a broad basalt blade split down its length by a seam of molten rock. */
function magmaSword(K) {
  const c = K.ctx();
  wireGrip(c, -6, 10, 2.1, 7100);
  emberCoal(c, [0, 0, -9], 3, 7101);
  // A guard of basalt, an ember burning at each end of it.
  sculpt(c, [-11, 10, -3, 2, 9, 15], box3(0, 0, 12, 9.5, 2.2, 2.4, 1.2), (q) => basalt(q.x, q.y, q.z, 7102));
  for (const d of [-1, 1]) sculpt(c, [-13, 12, -3, 2, 9, 15], ball3(d * 10.5, 0, 12, 2.2), (q) => melt(Math.hypot(q.px - d * 10.5, q.py, q.pz - 12) / 2.2));
  // A collar of gold holds each ember to the guard.
  for (const d of [-1, 1]) sculpt(c, [-10, 9, -4, 3, 8, 16], box3(d * 7.6, 0, 12, 0.9, 2.9, 3, 0.6), (q) => goldInlay(q.x, q.y, q.z, q.pz > 13.5));
  goldBand(c, 15, 3, 1, 7103);
  // Gold claws hold the pommel coal, and a hook of black glass stands up off each arm of the guard.
  goldClaws(c, [0, 0, -9], 3.4, 4, -1, 7108);
  for (const d of [-1, 1]) glassSpike(c, [d * 8, 0, 13], [d * 12.5, 0, 23], 1.6, 7109 + d);
  sweep(c, {
    z0: 16, z1: 96,
    right: (t) => 6.6 * (1 - t ** 3.2) + 0.4 + (t < 0.2 ? 1.2 * (1 - t / 0.2) : 0),
    left: (t) => 6.6 * (1 - t ** 3.2) + 0.4 + (t < 0.2 ? 1.2 * (1 - t / 0.2) : 0),
    thick: (t) => Math.round(lerp(6, 3, t)),
    paint: (p) => {
      // The edges are flaked to black glass, chipped here and there.
      if (p.ed < 1.1) return hash3(p.side, 0, p.z >> 1, 7104) < 0.16 ? null : blackGlass(p.x, p.y, p.z, 7105, true);
      if (p.ed < 2.6) return blackGlass(p.x, p.y, p.z, 7106);
      // The fuller is still molten: widest at the root, a thread at the point.
      const w = 0.3 * (1 - p.t) + 0.06;
      if (p.u < w && (p.top || p.bot)) return melt(p.u / w * 0.9);
      // Gold let into the flats at the root, in two chevrons that point down the blade.
      if ((p.top || p.bot) && p.t < 0.2) { const k = Math.round(p.z - 16 - Math.abs(p.x + 0.5) * 1.1); if (k === 4 || k === 9) return goldInlay(p.x, p.y, p.z, k === 9); }
      // Veins run out from the fuller toward the edges, a pair every hand's breadth, dying as they go.
      if ((p.top || p.bot) && p.t > 0.22 && p.t < 0.9 && p.u < 0.62 && mod(Math.round(p.z + p.u * 9), 11) === 0) return { c: p.u < 0.4 ? P.fire : P.fireDeep, g: true };
      return basalt(p.x, p.y, p.z, 7107, 0.03);
    },
  });
  return hot(c.done());
}

/** The Slagtooth: a leaf of black glass knapped to an edge, a thread of molten rock still running down its heart. */
export function magmaDagger(K) {
  const c = K.ctx();
  wireGrip(c, -5, 8, 2.1, 7110);
  sculpt(c, [-4, 3, -4, 3, -10, -4], ball3(0, 0, -7, 2.9), (q) => (q.d > 1.2 ? melt(0.5) : crustRock(q.x, q.y, q.z, 7111)));
  sculpt(c, [-7, 6, -3, 2, 8, 12], box3(0, 0, 10, 5.6, 2.2, 1.8, 1), (q) => basalt(q.x, q.y, q.z, 7112, 0.05));
  // Gold at the pommel and the root of the blade, and a barb of glass off each end of the guard.
  goldBand(c, -4, 2.3, 1, 7115);
  goldBand(c, 12, 2.6, 1, 7116);
  for (const d of [-1, 1]) for (let k = 0; k < 7; k++) {
    const x = (d > 0 ? 5 : -6) + d * (k > 4 ? 2 : k > 2 ? 1 : 0);
    for (const y of k < 4 ? [-1, 0] : [0]) c.set(x, y, 11 + k, blackGlass(x, y, 11 + k, 7117, k > 4));
    if (k === 2 || k === 4) c.set(x + d, 0, 11 + k, blackGlass(x + d, 0, 11 + k, 7117));
  }
  sweep(c, {
    z0: 12, z1: 50,
    right: (t) => 4.6 * Math.sin(Math.min(1, t * 1.25 + 0.18) * Math.PI * 0.5) * (1 - t ** 2.4) + 0.6,
    left: (t) => 4.6 * Math.sin(Math.min(1, t * 1.25 + 0.18) * Math.PI * 0.5) * (1 - t ** 2.4) + 0.6,
    thick: (t) => (t < 0.7 ? 4 : 2),
    paint: (p) => {
      if (p.ed < 1.1) return blackGlass(p.x, p.y, p.z, 7113, true);
      if (p.u < 0.22 && p.t < 0.85) return melt(0.4 + p.u * 2);
      // Knapping scars: pale flake lines slanting off the heart toward each edge.
      if ((p.top || p.bot) && mod(Math.round(p.z * 1.2 + p.u * 10), 7) === 0 && p.u > 0.3) return J(P.glassHi, p.x, p.y, p.z, 7118, 0.03);
      return blackGlass(p.x, p.y, p.z, 7114);
    },
  });
  return hot(c.done());
}

/** The Basalt Breaker's head at height Z0, s times life size: a block of column basalt, both faces open on the melt. */
function basaltHead(c, Z0, s, seed, K_ball) {
  const hx = 13 * s, hy = 6.4 * s, hz = 7.4 * s;
  const f = box3(0, 0, Z0, hx, hy, hz, 1.6 * s);
  sculpt(c, [-Math.ceil(hx) - 1, Math.ceil(hx), -Math.ceil(hy) - 1, Math.ceil(hy), Math.floor(Z0 - hz) - 1, Math.ceil(Z0 + hz)], f, (q) => {
    const face = Math.abs(q.px) > hx - 1.6;
    const r = Math.hypot(q.py / hy, (q.pz - Z0) / hz);
    // Each striking face is open on the molten rock inside, in a rim of crust.
    if (face && r < 0.72) return melt(r / 0.72);
    // A hoop of gold shrunk on behind each face, and one let into the middle of the block.
    const ax = Math.abs(q.px);
    if (q.d < 1.3 && !face && ax > hx - 4.4 * s && ax < hx - 2.6 * s) return goldInlay(q.x, q.y, q.z, ax > hx - 3.4 * s, seed + 3);
    if (q.d < 1.3 && ax < 1.1 * s) return goldInlay(q.x, q.y, q.z, mod(Math.round(q.py + q.pz), 3) === 0, seed + 4);
    // The columns: flat-sided, a dark joint between each.
    if (!face && (Math.round(q.px + hx) % Math.round(5 * s) === 0) && q.d < 1.2) return J(P.crustLo, q.x, q.y, q.z, seed, 0.03);
    return basalt(q.x, q.y, q.z, seed + 1, 0.04);
  });
  // A crown of black-glass spikes round each face, and one on top.
  for (const d of [-1, 1]) for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.5;
    const y = Math.cos(a) * hy * 0.86, z = Z0 + Math.sin(a) * hz * 0.86;
    glassSpike(c, [d * (hx - 1), y, z], [d * (hx + 5 * s), y * 1.25, Z0 + (z - Z0) * 1.25], 1.5 * s, seed + 2 + i);
  }
  glassSpike(c, [0, 0, Z0 + hz - 1], [0, 0, Z0 + hz + 8 * s], 2 * s, seed + 9);
  // Gold caps on the four upper corners, and the melt dripping from under each face.
  for (const d of [-1, 1]) for (const e of [-1, 1]) K_ball(c, d * (hx - 5.6 * s), e * (hy - 0.6), Z0 + hz - 0.6, 1.5 * s, (x, y, z) => goldInlay(x, y, z, z > Z0 + hz - 0.5, seed + 10));
  for (const d of [-1, 1]) drip(c, Math.round(d * (hx - 2.4)), 0, Math.floor(Z0 - hz) - 1, Math.round(3 + 2 * s + (d > 0 ? 2 : 0)));
}

/** A haft of fused basalt from z0 to z1, a seam of fire winding up it. */
function basaltHaft(c, z0, z1, r, seed) {
  shaft(c, z0, z1, r, (x, y, z, ang) => (((Math.round(z * 0.35 + ang * 2.2) % 14) + 14) % 14 === 0 && Math.hypot(x + 0.5, y + 0.5) > r - 1.2 ? { c: (z & 1) ? P.fire : P.fireHi, g: true } : crustRock(x, y, z, seed)));
}

function magmaHammer(K) {
  const c = K.ctx();
  basaltHaft(c, -8, 42, 2, 7120);
  wireGrip(c, -6, 12, 2.4, 7121);
  emberCoal(c, [0, 0, -10], 2.8, 7122);
  goldBand(c, 30, 2, 2, 7123);
  basaltHead(c, 45, 0.82, 7124, K.ball);
  return hot(c.done());
}

function magmaHammerTwo(K) {
  const c = K.ctx();
  basaltHaft(c, -10, 78, 2.4, 7130);
  wireGrip(c, -8, 36, 2.8, 7131);
  emberCoal(c, [0, 0, -13], 3.4, 7132);
  for (const z of [42, 60]) goldBand(c, z, 2.4, 2, 7133);
  basaltHead(c, 84, 1.25, 7134, K.ball);
  return { ...hot(c.done()), size: K.WEAPON_SIZE * 0.85 };
}

/** The Crucible Staff: three prongs of basalt open round a ball of molten rock under plates of its own crust. */
function magmaStaff(K) {
  const c = K.ctx();
  basaltHaft(c, SHAFT.foot, SHAFT.head, 2.1, 7140);
  wireGrip(c, SHAFT.grip0, SHAFT.grip1, 2.4, 7141);
  for (const z of [SHAFT.grip0 - 1, SHAFT.grip1 + 1, SHAFT.collar - 4]) goldBand(c, z, 2.3, 2, 7142);
  glassSpike(c, [0, 0, SHAFT.foot], [0, 0, SHAFT.foot - 9], 2, 7143);
  const oz = SHAFT.head + 13;
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.5;
    const pts = curve((t) => [Math.cos(a) * (2 + Math.sin(t * Math.PI * 0.8) * 9.5), Math.sin(a) * (2 + Math.sin(t * Math.PI * 0.8) * 9.5), SHAFT.collar + t * 34], 38);
    tube(c, pts, (t) => lerp(2.8, 1, t), (t, d, x, y, z) => (t > 0.88 ? blackGlass(x, y, z, 7144, true) : basalt(x, y, z, 7145 + i, 0.045)));
  }
  shaft(c, SHAFT.collar, SHAFT.head + 2, 3.3, (x, y, z) => basalt(x, y, z, 7149, 0.05));
  orb(c, [0, 0, oz], 6, [P.fireDeep, P.fire, P.fireHi, P.white], { kind: 'crust', crust: P.crust, cover: 0.4, seed: 7150 });
  motes(c, [0, 0, oz + 2], 7.5, 11, 9, [P.fireHi, P.fire, P.white], 7151, 0.8);
  // A hoop of gold joins the prongs round the coal, each prong ends in a claw of black glass bent in over it,
  // slivers of glass hang in the heat between them, and the melt runs down the haft.
  tube(c, curve((t) => [Math.cos(t * Math.PI * 2) * 9.4, Math.sin(t * Math.PI * 2) * 9.4, SHAFT.collar + 19], 60), 0.9, (t, d, x, y, z) => goldInlay(x, y, z, z > SHAFT.collar + 19, 7152));
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.5;
    const b = a + Math.PI / 3;
    glassSpike(c, [Math.cos(a) * 7.6, Math.sin(a) * 7.6, SHAFT.collar + 33], [Math.cos(a) * 2.6, Math.sin(a) * 2.6, SHAFT.collar + 45], 1.6, 7153 + i);
    glassSpike(c, [Math.cos(b) * 11, Math.sin(b) * 11, oz - 4 + i * 2], [Math.cos(b) * 12.4, Math.sin(b) * 12.4, oz + 5 + i * 2], 1.2, 7156 + i);
  }
  drip(c, 2, 1, SHAFT.collar - 1, 8);
  drip(c, -3, 0, SHAFT.collar - 1, 5);
  return hot(c.done());
}

/** The Emberstring Longbow: black basalt limbs, a seam of fire down the belly of each. */
function magmaBow(K) {
  const L = 46;
  const limbZ = (a) => -Math.round(21 * a ** 1.6) + (a > 0.8 ? Math.round(((a - 0.8) / 0.2) ** 1.3 * 8) : 0);
  return bowShape(K, {
    L, grip: 6,
    limb: (a, g) => ({ z: limbZ(a), hw: g ? 3 : Math.max(1.2, 3 * (1 - a * 0.75) + 0.6), dz: g ? 4 : a < 0.55 ? 4 : 3 }),
    paint: ({ a, x, y, z, k, dz, grip: g }) => {
      const ay = Math.floor(Math.abs(y + 0.5));
      if (g) return ((ay + x) % 4 === 0 ? J(P.gold, x, y, z, 7160, 0.03) : crustRock(x, y, z, 7161));
      if (ay === 7 || ay === 8 || ay === 22 || ay === 23) return J(ay === 8 || ay === 23 ? P.goldHi : P.gold, x, ay, z, 7162, 0.03);
      if (a > 0.9) return blackGlass(x, y, z, 7163, a > 0.96);
      // The seam of fire runs down the belly, breaking where a plate of crust has closed over it.
      if (k === dz - 1 && (x === -1 || x === 0) && hash3(0, ay >> 2, 0, 7164) > 0.22) return { c: ay % 3 ? P.fire : P.fireHi, g: true };
      return crustRock(x, ay, z, 7165);
    },
    decor: (c) => {
      for (const dir of [-1, 1]) {
        const z = limbZ(1);
        glassSpike(c, [0, dir * (L - 1), z], [0, dir * (L + 4), z + 6], 1.4, 7166);
        emberCoal(c, [0, dir * 11, limbZ(11 / L) + 3], 2, 7167);
        // Fins of black glass stand off the back of each limb, the longest nearest the grip.
        for (const [at, l] of [[17, 7], [26, 5.5], [35, 4]]) glassSpike(c, [0, dir * at, limbZ(at / L) - 1], [0, dir * (at + 3), limbZ(at / L) - 1 - l], 1.4, 7168 + at);
      }
    },
    string: { color: P.fireHi, glow: true },
  });
}

/* ------------------------------ rare drops ------------------------------ */

/** Mountainbreaker: a boulder of black crust on a haft ringed in gold, bristling with black glass, molten inside. */
export function kharzulMaulVoxels(K) {
  const c = K.ctx();
  basaltHaft(c, -12, 92, 2.8, 7200);
  wireGrip(c, -9, 38, 3.2, 7201);
  emberCoal(c, [0, 0, -16], 4, 7202);
  for (const z of [44, 62, 78]) goldBand(c, z, 2.8, 3, 7203);
  const Z0 = 104, R = 17;
  // The boulder: lumpy, broken open by cracks wide enough to show the melt turning inside.
  const f = (x, y, z) => ball3(0, 0, Z0, R + 2, R - 1, R)(x, y, z) + (vnoise(x * 0.16, y * 0.16, z * 0.16, 7204) - 0.5) * 6;
  sculpt(c, [-R - 6, R + 6, -R - 4, R + 4, Z0 - R - 4, Z0 + R + 4], f, (q) => {
    // Two hoops of gold shrunk on over the boulder, riveted, to keep it from flying apart.
    if (q.d < 1.7 && (Math.abs(q.px) < 1.7 || Math.abs(q.py) < 1.7)) return goldInlay(q.x, q.y, q.z, mod(Math.round(q.pz + q.px + q.py), 5) === 0, 7240);
    if (q.d > 4.5) return melt(0.2 + hash3(q.x >> 1, q.y >> 1, q.z >> 1, 7205) * 0.4);
    return basalt(q.x, q.y, q.z, 7206, q.d < 2 ? 0.075 : 0.2);
  });
  // Spikes of black glass all over it, longest along the striking axis.
  for (let i = 0; i < 18; i++) {
    const u = hash3(i, 1, 0, 7207) * 2 - 1;
    const a = i * 2.39996;
    const s = Math.sqrt(1 - u * u);
    const dir = [Math.cos(a) * s, u * 0.7, Math.sin(a) * s];
    if (dir[2] < -0.6) continue;
    const l = 7 + Math.abs(dir[0]) * 7 + hash3(i, 2, 0, 7208) * 3;
    glassSpike(c, [dir[0] * (R - 2), dir[1] * (R - 3), Z0 + dir[2] * (R - 2)], [dir[0] * (R + l), dir[1] * (R + l - 2), Z0 + dir[2] * (R + l)], 2.5, 7209 + i);
  }
  // A flared collar of gold seats the boulder on the haft, and a coal swings from it on a chain.
  for (let k = 0; k < 5; k++) shaft(c, 85 + k, 85 + k, 3.4 + k * 0.9, (x, y, z) => goldInlay(x, y, z, k === 4, 7241));
  for (let k = 0; k < 11; k++) c.set(7, 0, 84 - k, k % 2 ? P.gold : P.goldLo);
  emberCoal(c, [7.5, 0.5, 70.5], 2.6, 7242);
  // It drips.
  for (const [x, l] of [[-7, 5], [5, 7], [11, 4]]) for (let k = 0; k < l; k++) c.set(x, 2, Z0 - R - k, k === l - 1 ? P.white : k > l - 3 ? P.fireHi : P.fire, true);
  return { ...hot(c.done()), size: K.WEAPON_SIZE * 0.78 };
}

/** Ashara's Black-Glass Brand: a long shard of black glass, a thread of molten rock down its heart, flame at its point. */
export function asharaBrandVoxels(K) {
  const c = K.ctx();
  wireGrip(c, -6, 14, 1.9, 7300);
  emberCoal(c, [0, 0, -8], 2.6, 7301);
  goldBand(c, 14, 2, 2, 7302);
  // Claws of gold hold the root of the shard.
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.4;
    tube(c, curve((t) => [Math.cos(a) * (2.6 + Math.sin(t * Math.PI) * 1.2), Math.sin(a) * (2.6 + Math.sin(t * Math.PI) * 1.2), 16 + t * 7], 8), 0.8, (t) => (t > 0.7 ? P.goldHi : P.gold));
  }
  // The shard: six-sided, twisted a little, tapering to a needle.
  const Z0 = 16, Z1 = 52;
  for (let z = Z0; z <= Z1; z++) {
    const f = (z - Z0) / (Z1 - Z0);
    const r = 3.3 * (1 - f ** 1.6) + 0.5;
    const tw = f * 0.9;
    for (let y = -4; y <= 4; y++) for (let x = -4; x <= 4; x++) {
      const px = x + 0.5, py = y + 0.5;
      const ang = Math.atan2(py, px) + tw;
      const d = Math.hypot(px, py) * Math.cos(((((ang % (Math.PI / 3)) + Math.PI / 3) % (Math.PI / 3)) - Math.PI / 6));
      if (d > r) continue;
      const core = Math.hypot(px, py) < Math.max(0.8, r * 0.3);
      c.set(x, y, z, core ? (f > 0.8 ? P.white : z % 3 ? P.fire : P.fireHi) : blackGlass(x, y, z, 7303, d > r - 0.9 && Math.abs((((ang % (Math.PI / 3)) + Math.PI / 3) % (Math.PI / 3)) - Math.PI / 6) > 0.4), core);
    }
  }
  // Gold wire winds up the lower third of the shard, and two thorns of glass guard the hand.
  for (let s = 0; s < 90; s++) {
    const z = Z0 + 2 + s * 0.14;
    const rr = 3.3 * (1 - ((z - Z0) / (Z1 - Z0)) ** 1.6) + 1.1;
    c.set(Math.cos(s * 0.21) * rr - 0.5, Math.sin(s * 0.21) * rr - 0.5, z, s % 7 === 0 ? P.goldHi : P.gold);
  }
  for (const d of [-1, 1]) glassSpike(c, [d * 2.2, 0, 14], [d * 6.4, 0, 21], 1.2, 7304 + d);
  // A tongue of flame stands at the point.
  for (let s = 0; s < 10; s++) {
    const r = 2.2 * (1 - s / 10) ** 0.8;
    const w = Math.sin(s * 0.9) * 0.8;
    for (let y = -3; y <= 3; y++) for (let x = -3; x <= 3; x++) {
      const d = Math.hypot(x + 0.5 - w, y + 0.5);
      if (d <= r) c.set(x, y, Z1 + 1 + s, d < r * 0.45 ? P.white : s > 6 ? P.fireDeep : d < r * 0.8 ? P.fireHi : P.fire, true);
    }
  }
  return hot(c.done());
}

/**
 * The Heart of the Mountain: a knot of molten rock under plates of its own crust, gripped by four shards of black
 * glass, on a chain of basalt links and ember beads. Flat for the catalog (facing +z), or `worn` round the neck.
 */
export function mountainHeartVoxels(K, { worn = false } = {}) {
  const c = K.ctx();
  // The heart: two lobes and a point, as a heart is drawn, but of rock.
  const heart = join3(ball3(-3.6, 3, 2, 5.6, 5.6, 5), ball3(3.6, 3, 2, 5.6, 5.6, 5), limb3([-3, 0, 2], [0, -8.4, 2], 5.2, 1.2), limb3([3, 0, 2], [0, -8.4, 2], 5.2, 1.2));
  sculpt(c, [-11, 10, -11, 10, -4, 8], heart, (q) => {
    const plate = vnoise(q.x * 0.24, q.y * 0.24, q.z * 0.24, 7400) < 0.46;
    if (plate && q.d < 2.2) return crustRock(q.x, q.y, q.z, 7401);
    return melt(plate ? 0.9 : 0.25 + hash3(q.x, q.y, q.z, 7402) * 0.5);
  });
  // Four shards of black glass grip it.
  for (const [sx, sy] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) glassSpike(c, [sx * 9, sy * 4 + 2, 1], [sx * 2.6, sy * 1.6 + 1, 8.6], 1.9, 7403 + sx + sy * 2);
  for (const sx of [-1, 1]) glassSpike(c, [sx * 7, 8, 2], [sx * 12, 14, 2], 1.6, 7410 + sx);
  // A bezel of gold follows the heart's outline behind it, and three drops hang from its point and flanks.
  for (let y = -12; y <= 11; y++) for (let x = -13; x <= 12; x++) {
    const v = heart(x + 0.5, y + 0.5, 2);
    if (v > 0 && v < 1.7) for (const z of [-1, 0, 1]) c.set(x, y, z, goldInlay(x, y, z, z === 1 && mod(x + y, 4) === 0, 7413));
  }
  for (const [x, y, l] of [[0, -10, 8], [-7, -6, 5], [7, -6, 5]]) {
    for (let k = 0; k < 2; k++) c.set(x, y - k, 1, P.gold);
    glassSpike(c, [x, y - 1 - l, 1], [x, y - 2, 1], l > 6 ? 1.9 : 1.4, 7414 + x);
    c.set(x, y - l, 2, P.fireHi, true);
  }
  // The bail.
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * Math.PI * 2;
    for (const z of [1, 2]) c.set(Math.cos(a) * 2.6, 11.4 + Math.sin(a) * 2.4, z, P.gold);
  }
  const pts = [];
  for (let i = 0; i <= 120; i++) {
    const th = (i / 120) * Math.PI * 2;
    pts.push(worn ? [22 * Math.sin(th), 13 + 4 * (1 - Math.cos(th)), -22 * (1 - Math.cos(th))] : [34 * Math.sin(th), 13 + 30 * (1 - Math.cos(th)), Math.sin(th * 2) * 0.5]);
  }
  // Basalt links, every other one turned.
  tube(c, pts, worn ? 1.1 : 1.3, (t, d, x, y, z) => (Math.floor(t * 44) % 4 === 1 ? goldInlay(x, y, z, false, 7415) : Math.floor(t * 44) % 2 ? crustRock(x, y, z, 7411) : J(P.crustHi, x, y, z, 7412, 0.03)));
  for (let k = 1; k < 10; k++) {
    const p = pts[Math.round((k / 10) * 120)];
    K.ball(c, p[0], p[1], p[2], 1.7, (x, y, z, d) => (d < 0.5 ? P.fireHi : P.fire), true);
  }
  return hot(c.done());
}

/**
 * The Caldera Signet: a band of basalt with a seam of fire all the way round it, rising into a little caldera
 * spiked in black glass. The band lies in the x-y plane (the finger runs along z), the caldera on top, as the
 * other rings do (ringModels.js, which hands in its own canvas and voxel size).
 */
export function calderaSignetVoxels(canvas, size) {
  const c = canvas();
  const R = 17, r = 3.4;
  for (let s = 0; s < 220; s++) {
    const a = (s / 220) * Math.PI * 2;
    for (let j = -4; j <= 4; j++) for (let k = -4; k <= 4; k++) {
      const d = Math.hypot(j, k * 0.8);
      if (d > r) continue;
      const x = Math.cos(a) * (R + j), y = Math.sin(a) * (R + j), z = k;
      const seam = Math.abs(k) < 1 && j > 1.6;
      c.set(x, y, z, seam ? (s % 5 ? P.fire : P.fireHi) : Math.abs(k) === 3 && j > 0 ? P.gold : crustRock(Math.round(x), Math.round(y), z, 7500), seam);
    }
  }
  // The caldera: a cone of crust, its rim broken, fire welling in its mouth.
  const top = R + 3;
  for (let h = 0; h <= 11; h++) {
    const rr = 10.5 - h * 0.62;
    const mouth = 4.6;
    for (let z = -11; z <= 11; z++) for (let x = -11; x <= 11; x++) {
      const d = Math.hypot(x + 0.5, (z + 0.5) * 1.08);
      if (d > rr) continue;
      const ang = Math.atan2(z, x);
      if (h >= 8 && d < mouth) { if (h === 8 || h === 9) c.set(x, top + h, z, d < 2 ? P.white : d < 3.4 ? P.fireHi : P.fire, true); continue; }
      if (h === 11 && Math.sin(ang * 5 + 1) < -0.2) continue;
      const v = basalt(x, top + h, z, 7501, 0.05);
      if (typeof v === 'object') c.set(x, top + h, z, v.c, true); else c.set(x, top + h, z, v);
    }
  }
  // Lava running down two flanks, and spikes of black glass round the rim.
  for (const [a, l] of [[0.6, 9], [3.5, 7]]) for (let k = 0; k < l; k++) c.set(Math.cos(a) * (5.4 + k * 0.62), top + 10 - k, Math.sin(a) * (5.4 + k * 0.62), k % 3 ? P.fire : P.fireHi, true);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + 0.2;
    glassSpike(c, [Math.cos(a) * 6.4, top + 9, Math.sin(a) * 6], [Math.cos(a) * 9.5, top + 16, Math.sin(a) * 9], 1.5, 7502 + i);
  }
  // Four claws of gold climb the caldera's flanks from a collar round its foot.
  for (let s = 0; s < 72; s++) {
    const a = (s / 72) * Math.PI * 2;
    for (const h of [0, 1]) c.set(Math.cos(a) * 11.2, top + h, Math.sin(a) * 11.2 / 1.08, h ? P.goldHi : P.gold);
  }
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    for (let h = 0; h <= 9; h++) for (const w of [-0.07, 0.07]) c.set(Math.cos(a + w) * (11.2 - h * 0.62), top + h, Math.sin(a + w) * (11.2 - h * 0.62) / 1.08, h > 7 ? P.goldHi : P.gold);
  }
  return hot(c.done(size));
}

/* ------------------------------ shields ------------------------------ */

/**
 * Calderawall: a kite of lapped basalt plates, molten rock in every seam, black-glass spikes along its rim and a
 * little caldera for a boss. Flat, face up on +y, its top toward -z.
 */
export function calderawallVoxels(K) {
  const c = K.ctx();
  for (let z = -24; z <= 26; z++)
    for (let x = -21; x <= 20; x++) {
      const px = x + 0.5, pz = z + 0.5;
      // A kite: broad at the shoulders, drawn to a point at the foot.
      const w = pz < -8 ? 20 * (1 - ((-8 - pz) / 17) ** 2.4 * 0.35) : 20 * (1 - ((pz + 8) / 34.5) ** 1.5);
      if (pz < -24 || w <= 0 || Math.abs(px) > w) continue;
      const m = Math.abs(px) / w;
      const rim = m > 0.86 || pz < -22.4;
      // Plates in lapped rows; the joints between them show the melt.
      const row = Math.floor((pz + 30 + Math.abs(px) * 0.35) / 8);
      const v = (pz + 30 + Math.abs(px) * 0.35) - row * 8;
      const u = ((Math.round(px + (row & 1) * 5) % 10) + 10) % 10;
      const joint = !rim && (v < 1.1 || u === 0);
      const h = rim ? 4 : joint ? 2 : v > 5.5 ? 4 : 3;
      for (let y = 0; y < h; y++) c.set(x, y, z, J(P.crustLo, x, y, z, 7600, 0.03));
      if (joint) c.set(x, h, z, (x + z) % 4 === 0 ? P.fireHi : P.fire, true);
      else c.set(x, h, z, rim ? J(P.crustHi, x, 4, z, 7601, 0.03) : v > 5.5 ? J(P.ash, x, 4, z, 7602, 0.03) : crustRock(x, 4, z, 7603));
      // A stud of gold in the middle of every plate, and a line of it let into the rim.
      if (!rim && !joint && u === 5 && Math.abs(v - 3.6) < 0.6) c.set(x, h + 1, z, P.goldHi);
      if (rim && m > 0.9 && m < 0.96 && pz > -22) c.set(x, h, z, (z & 3) === 0 ? P.goldHi : P.gold);
    }
  // The boss: a caldera, fire welling in it.
  for (let h = 0; h <= 5; h++) {
    const rr = 8.6 - h * 0.8;
    for (let z = -9; z <= 9; z++) for (let x = -9; x <= 9; x++) {
      const d = Math.hypot(x + 0.5, z + 0.5);
      if (d > rr) continue;
      if (h >= 3 && d < 4) { if (h === 3) c.set(x, 4 + h, z - 3, d < 1.6 ? P.white : d < 2.9 ? P.fireHi : P.fire, true); continue; }
      const col = basalt(x, 4 + h, z, 7604, 0.05);
      if (typeof col === 'object') c.set(x, 4 + h, z - 3, col.c, true); else c.set(x, 4 + h, z - 3, col);
    }
  }
  // A ring of gold round the foot of the boss.
  for (let s = 0; s < 80; s++) {
    const a = (s / 80) * Math.PI * 2;
    for (const y of [5, 6]) c.set(Math.cos(a) * 9.8, y, Math.sin(a) * 9.8 - 3, y === 6 ? P.goldHi : P.gold);
  }
  // Spikes of black glass along the rim and one at the foot.
  for (const s of [-1, 1]) for (const [z, l] of [[-20, 7], [-9, 8], [2, 6], [12, 5]]) {
    const w = z < -8 ? 20 * (1 - ((-8 - z) / 17) ** 2.4 * 0.35) : 20 * (1 - ((z + 8) / 34.5) ** 1.5);
    glassSpike(c, [s * (w - 1.5), 4, z], [s * (w + l), 5.5, z - 3], 1.8, 7605 + z);
  }
  glassSpike(c, [0, 4, 24], [0, 5, 33], 2, 7620);
  for (const x of [-10, 0, 10]) glassSpike(c, [x, 4, -22], [x * 1.15, 5.5, -29 - (x === 0 ? 3 : 0)], 1.8, 7621 + x);
  const r = hot(c.done());
  r.oy += 2;
  return r;
}

/**
 * The Furnace Door: an arched slab of black iron and basalt, riveted and strapped, a barred grate in the middle of it
 * with the fire still behind the bars. Flat, face up on +y, the arch toward -z.
 */
export function furnaceDoorVoxels(K) {
  const c = K.ctx();
  const W = 18.5;
  for (let z = -27; z <= 25; z++)
    for (let x = -19; x <= 18; x++) {
      const px = x + 0.5, pz = z + 0.5;
      const inside = pz >= -8 ? Math.abs(px) <= W && pz <= 25 : Math.hypot(px, pz + 8) <= W;
      if (!inside) continue;
      const edge = pz >= -8 ? Math.min(W - Math.abs(px), 25 - pz) : W - Math.hypot(px, pz + 8);
      const frame = edge < 3;
      const strap = Math.abs(pz + 14) < 1.8 || Math.abs(pz - 17) < 1.8;
      // The grate: an arched window, upright bars across it and the fire behind them.
      const gz = pz - 2;
      const grate = gz >= -4 ? Math.abs(px) < 9 && gz < 10 : Math.hypot(px, gz + 4) < 9;
      if (grate) {
        for (let y = 0; y < 2; y++) c.set(x, y, z, J(P.crustLo, x, y, z, 7700, 0.03));
        const bar = ((Math.round(px + 9) % 5) + 5) % 5 === 0;
        const flick = vnoise(x * 0.4, 0, z * 0.3, 7701);
        c.set(x, 2, z, flick > 0.62 ? P.white : flick > 0.42 ? P.fireHi : flick > 0.25 ? P.fire : P.fireDeep, true);
        if (bar) for (let y = 3; y <= 4; y++) c.set(x, y, z, J(y === 4 ? P.ironHi : P.iron, x, y, z, 7702, 0.03));
        continue;
      }
      const lip = gz >= -4 ? Math.abs(px) < 11 && gz < 12 : Math.hypot(px, gz + 4) < 11;
      const h = frame || strap || lip ? 4 : 3;
      for (let y = 0; y < h; y++) c.set(x, y, z, J(P.crustLo, x, y, z, 7703, 0.03));
      let col;
      if (frame || lip) col = J(hash3(x, 1, z, 7704) < 0.25 ? P.ironHi : P.iron, x, 4, z, 7705, 0.03);
      else if (strap) col = J(P.ironHi, x, 4, z, 7706, 0.03);
      else {
        col = basalt(x, 4, z, 7707, 0.03);
      }
      if (typeof col === 'object') c.set(x, h, z, col.c, true); else c.set(x, h, z, col);
      // Rivets along the straps and round the frame.
      if ((strap && Math.round(px) % 6 === 0 && Math.abs(Math.abs(pz + 14) - 0) < 0.6) || (strap && Math.round(px) % 6 === 0 && Math.abs(pz - 17) < 0.6) || (frame && edge > 1 && edge < 2.2 && (x + z) % 5 === 0)) c.set(x, h + 1, z, P.rivet);
    }
  // Two hinge knuckles down one side and a ring handle on the other, too hot to hold for long.
  for (const z of [-14, 17]) for (let k = -3; k <= 3; k++) for (let y = 3; y <= 6; y++) c.set(-19 - (y > 4 ? 1 : 0), y, z + k, J(P.iron, y, z, k, 7708, 0.03));
  for (let s = 0; s < 40; s++) {
    const a = (s / 40) * Math.PI * 2;
    for (const y of [5, 6]) c.set(13 + Math.cos(a) * 3.4, y, 17 + Math.sin(a) * 3.4 - 6, s % 9 < 2 ? P.fire : P.gold, s % 9 < 2);
  }
  K.ball(c, 13, 5, 7.6, 1.6, () => P.goldLo);
  // A coal for a keystone at the top of the arch, in claws of gold, and the fire leaking out under the door.
  emberCoal(c, [0, 6, -21], 2.8, 7710);
  for (const d of [-1, 1]) for (let k = 0; k < 5; k++) c.set(d * (2 + k), 5 + (k < 2 ? 1 : 0), -21 + k * 0.5, k === 4 ? P.goldHi : P.gold);
  for (let x = -14; x <= 13; x++) if (hash3(x, 0, 0, 7711) > 0.35) c.set(x, 2, 26, hash3(x, 1, 0, 7711) > 0.6 ? P.fireHi : P.fire, true);
  const r = hot(c.done());
  r.oy += 2;
  return r;
}

/** Held models by weapon id. */
export function magmaWeapons(K) {
  return {
    magmasword: () => magmaSword(K),
    magmahammer: () => magmaHammer(K),
    magmahammer_twohand: () => magmaHammerTwo(K),
    magmastaff: () => magmaStaff(K),
    magmabow: () => hot(magmaBow(K)),
    kharzulmaul: () => kharzulMaulVoxels(K),
    asharawand: () => asharaBrandVoxels(K),
  };
}
