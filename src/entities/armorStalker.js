import { VOXEL_GLOW, VoxelModel, hash3, jitter, mix, shade } from '../engine/voxel.js';

/**
 * The Stalker sets worn (src/data/rogueSets.js): a rogue's cut of a monster's armor.
 *
 * Nothing here is drawn from scratch. The set the cut is made from is painted first, by its own painter, and then pared:
 * every voxel that stands more than two off the body is taken away, so the hide, scale, shell or silk stays and its
 * pauldrons, crests, horns, mantles and skirts go. Over that goes what every rogue wears, in the set's own darkest
 * tone and its own metal: a close cowl and a half mask, two belts crossed on the hips with pouches, two straps crossed
 * on the chest, wrapped forearms with a knife along the wrist, a sheath on the thigh, and wrapped soft treads.
 *
 * The canvases are the hunter's (see armorBeasts.js for their layout).
 */

const J = (c, x, y, z, s = 0, a = 0.045) => jitter(c, a, hash3(x, y, z, s));
const RGB = 0xffffff;
const chan = (c) => [(c >> 16) & 255, (c >> 8) & 255, c & 255];
const lum = (c) => { const [r, g, b] = chan(c); return (0.299 * r + 0.587 * g + 0.114 * b) / 255; };
const sat = (c) => { const [r, g, b] = chan(c); const hi = Math.max(r, g, b); return hi ? (hi - Math.min(r, g, b)) / hi : 0; };
const apart = (a, b) => { const p = chan(a); const q = chan(b); return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) / 441; };

/**
 * The tones of a set, read off its own chest piece painted on a blank body: `main` the colour most of it is, `metal`
 * its brightest trim, and `glow` the colour of its lights, if it has any.
 */
function tonesOf(base) {
  const M = new VoxelModel(26, 56, 18);
  M.box(5, 17, 5, 21, 36, 13, 0x010101);
  const before = M.data.slice();
  base.paintChest(M, (y) => y + 16);
  const buckets = new Map();
  const glows = new Map();
  let total = 0;
  for (let i = 0; i < M.data.length; i++) {
    const v = M.data[i];
    if (!v || v === before[i]) continue;
    const c = v & RGB;
    if (v & VOXEL_GLOW) { glows.set(c, (glows.get(c) || 0) + 1); continue; }
    const [r, g, b] = chan(c);
    const key = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4);
    const k = buckets.get(key) || { n: 0, r: 0, g: 0, b: 0 };
    k.n++; k.r += r; k.g += g; k.b += b;
    buckets.set(key, k);
    total++;
  }
  const list = [...buckets.values()].map((k) => ({ n: k.n, c: (Math.round(k.r / k.n) << 16) | (Math.round(k.g / k.n) << 8) | Math.round(k.b / k.n) })).sort((a, b) => b.n - a.n);
  const main = list[0]?.c ?? 0x5a4636;
  let metal = 0x9aa0a8;
  let best = 0;
  for (const k of list) {
    if (k.n < total * 0.012 || apart(k.c, main) < 0.22) continue;
    const score = lum(k.c) + sat(k.c) * 0.5;
    if (score > best) { best = score; metal = k.c; }
  }
  const glow = [...glows.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
  return { main, metal, glow };
}

/** The rogue's own materials, in a set's tones. */
function stuffOf(tones, seed) {
  // Straps of the set's own stuff, tanned darker: black belts on a pale set would stripe it.
  const strapC = mix(shade(tones.main, 0.46), 0x2a1c14, 0.32);
  const underC = mix(shade(tones.main, 0.52), 0x16141a, 0.35);
  return {
    seed,
    glow: tones.glow,
    /** The set's own stuff, dyed down: the cowl, the mask and whatever the pared set leaves bare. */
    hide: (x, y, z, s = 0) => J(shade(tones.main, (x + y * 2 + z) % 5 === 0 ? 0.6 : 0.68), x, y, z, seed + s),
    under: (x, y, z, s = 1) => J(underC, x, y, z, seed + s),
    seam: (x, y, z, s = 2) => J(shade(underC, 0.7), x, y, z, seed + s, 0.03),
    strap: (x, y, z, s = 3) => J(strapC, x, y, z, seed + s, 0.05),
    strapHi: (x, y, z, s = 4) => J(shade(strapC, 1.5), x, y, z, seed + s, 0.05),
    metal: (x, y, z, s = 5) => J(((x + y + z) & 3) === 0 ? tones.metal : shade(tones.metal, 0.82), x, y, z, seed + s, 0.03),
    metalHi: (x, y, z, s = 6) => J(shade(tones.metal, 1.08), x, y, z, seed + s, 0.03),
    steel: (x, y, z, s = 7) => J(0x98a2ac, x, y, z, seed + s, 0.03),
    grip: (x, y, z, s = 8) => J(0x4a3020, x, y, z, seed + s),
  };
}

/** Take back whatever a painter put further than `reach` voxels from what was there before it painted. */
function pare(M, before, reach = 1) {
  const { sx, sy, sz } = M;
  const gone = [];
  for (let z = 0; z < sz; z++) for (let y = 0; y < sy; y++) for (let x = 0; x < sx; x++) {
    const i = x + sx * (y + sy * z);
    if (M.data[i] === before[i] || !M.data[i] || before[i]) continue;
    let near = false;
    for (let dz = -reach; dz <= reach && !near; dz++) for (let dy = -reach; dy <= reach && !near; dy++) for (let dx = -reach; dx <= reach; dx++) {
      const X = x + dx; const Y = y + dy; const Z = z + dz;
      if (X < 0 || Y < 0 || Z < 0 || X >= sx || Y >= sy || Z >= sz) continue;
      if (before[X + sx * (Y + sy * Z)]) { near = true; break; }
    }
    if (!near) gone.push(i);
  }
  for (const i of gone) M.data[i] = 0;
}

/** The shell a limb's armor is painted on is one voxel round the limb; anything past it is left off. */
const closeArm = (set) => (x, y, z, c, g) => { if (c !== null && c !== undefined && x >= 2 && x <= 10 && z >= 2 && z <= 10) set(x, y, z, c, g); };
const closeLeg = (set) => (x, y, z, c, g) => { if (c !== null && c !== undefined && x >= 2 && x <= 10 && z >= 2 && z <= (y < 5 ? 13 : 10)) set(x, y, z, c, g); };

/** A band round a limb at row y. */
function ring(set, y, fn, x0 = 2, x1 = 10, z0 = 2, z1 = 10) {
  for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) if (x === x0 || x === x1 || z === z0 || z === z1) set(x, y, z, fn(x, y, z));
}

/** A buckle on a front face: a square ring of metal round a dark tongue. */
function buckle(set, S, x0, y0, z, w = 4, hgt = 3) {
  for (let y = 0; y < hgt; y++) for (let x = 0; x < w; x++) {
    const rim = !x || !y || x === w - 1 || y === hgt - 1;
    set(x0 + x, y0 + y, z, rim ? S.metalHi(x0 + x, y0 + y, z) : S.strap(x0 + x, y0 + y, z));
  }
}

/**
 * Painter for one Stalker set. `base` is the painter of the set it is cut down from (looked up when first used, so the
 * two can be registered in either order) and `n` a number of its own, to seed its grain.
 */
export function makeStalkerArmor(baseOf, n = 0) {
  let cache = null;
  const kit = () => {
    if (cache) return cache;
    const base = baseOf();
    cache = { base, S: stuffOf(tonesOf(base), 5200 + n * 37) };
    return cache;
  };
  return {
    paintHelm(H, rowY) {
      const { base, S } = kit();
      const before = H.data.slice();
      base.paintHelm(H, rowY);
      pare(H, before, 2);
      // The face is a rogue's: whatever visor or jaw the set had is opened from the brow down.
      for (let y = rowY(0); y <= rowY(9); y++) for (let z = 14; z < H.sz; z++) for (let x = 5; x <= 14; x++) {
        const i = H.idx(x, y, z);
        if (H.data[i] !== before[i]) H.data[i] = before[i];
      }
      // A cowl drawn close wherever the pared helm leaves the head bare: over the crown, down the sides and the nape.
      const bare = (x, y, z) => H.inside(x, y, z) && !before[H.idx(x, y, z)];
      const skull = (x, y, z) => H.inside(x, y, z) && !!before[H.idx(x, y, z)];
      for (let y = rowY(0); y <= rowY(14) + 4; y++) for (let z = 1; z <= 18; z++) for (let x = 1; x <= 18; x++) {
        if (!bare(x, y, z) || H.data[H.idx(x, y, z)]) continue;
        if (z >= 14 && x >= 5 && x <= 14 && y < rowY(10)) continue;
        if (!(skull(x - 1, y, z) || skull(x + 1, y, z) || skull(x, y - 1, z) || skull(x, y, z - 1) || skull(x, y, z + 1))) continue;
        H.set(x, y, z, z < 5 ? S.under(x, y, z) : S.hide(x, y, z));
      }
      const set = (x, y, z, c, g) => H.set(x, y, z, c, g);
      // Drawn in about the brow and temples.
      for (let x = 4; x <= 15; x++) set(x, rowY(10), 17, x % 3 === 0 ? S.metal(x, 10, 17) : S.strap(x, 10, 17));
      for (let r = 6; r <= 9; r++) for (const x of [4, 15]) set(x, rowY(r), 17, S.strap(x, r, 17));
      // The half mask, from the bridge of the nose down over the chin.
      for (let r = 0; r <= 5; r++) for (let x = 4; x <= 15; x++) {
        const mid = Math.abs(x - 9.5);
        if (r === 5 && mid > 2.6 && mid < 4.6) continue;
        const z = mid < 2 ? 18 : mid < 4.6 ? 17 : 16;
        const edge = r === 0 || (r === 5 && mid < 2.6) || (r === 4 && mid >= 4.6);
        set(x, rowY(r), z, edge ? S.seam(x, r, z) : S.under(x, rowY(r), z, 9));
        set(x, rowY(r), z - 1, S.under(x, rowY(r), z - 1, 9));
        if (z > 16) set(x, rowY(r), 16, S.under(x, r, 16, 9));
      }
      // One stud of the set's own light at the temple, where it has a light.
      if (S.glow !== null) for (const x of [4, 15]) set(x, rowY(8), 17, S.glow, true);
      // The mask's knot and two tails behind.
      for (let k = 0; k < 6; k++) for (const x of [6, 7, 12, 13]) set(x + (x < 10 ? -1 : 1) * (k >> 2), rowY(4) - k, 1, k === 5 ? S.seam(x, k, 1) : S.under(x, k, 1, 10));
    },
    paintChest(T, ty) {
      const { base, S } = kit();
      const before = T.data.slice();
      base.paintChest(T, ty);
      pare(T, before, 2);
      const set = (x, y, z, c, g) => T.set(x, ty(y), z, c, g);
      // Two belts crossed on the hips, one over the other, a pouch on each side of the buckle.
      for (let x = 3; x <= 22; x++) for (const z of [15, 2]) {
        const a = Math.round((x - 12.5) * 0.22);
        for (const k of [0, 1]) {
          set(x, 4 + a + k, z, S.strap(x, k, z));
          set(x, 4 - a + k, z, k ? S.strapHi(x, k, z) : S.strap(x, k, z, 11));
        }
      }
      for (let z = 3; z <= 14; z++) for (const x of [3, 22]) for (const y of [2, 3, 6, 7]) set(x, y, z, S.strap(x, y, z));
      buckle(set, S, 11, 3, 16);
      for (const x0 of [5, 17]) for (let x = 0; x < 4; x++) for (let y = 0; y < 4; y++) {
        set(x0 + x, 1 + y, 16, y >= 2 ? S.strapHi(x0 + x, y, 16) : S.under(x0 + x, 1 + y, 16, 12));
        if (y === 1 && x === 1) set(x0 + x, 1 + y, 17, S.metal(x, y, 17));
      }
      // Two straps crossed on the chest and the back, ringed where they meet, a throwing knife under one of them.
      for (let k = 0; k <= 10; k++) for (const a of [0, 1]) {
        const y = 18 - k;
        set(6 + k + a, y, 15, a ? S.strapHi(k, y, 15) : S.strap(k, y, 15));
        set(19 - k - a, y, 15, a ? S.strapHi(k, y, 16) : S.strap(k, y, 16));
        set(6 + k + a, y, 3, S.strap(k, y, 3));
        set(19 - k - a, y, 3, S.strapHi(k, y, 3));
      }
      for (const x of [12, 13]) for (const y of [12, 13]) set(x, y, 16, S.metalHi(x, y, 16));
      for (let k = 0; k < 6; k++) set(8, 9 + k, 16, k < 3 ? S.steel(8, k, 16) : k === 3 ? S.metal(8, k, 16) : S.grip(8, k, 16));
      if (S.glow !== null) set(12, 12, 17, S.glow, true);
    },
    paintArm(A, rawSet, parts) {
      const { base, S } = kit();
      base.paintArm(A, closeArm(rawSet), parts);
      const set = rawSet;
      // The forearm wrapped twice, the knuckles padded.
      ring(set, 9, (x, yy, z) => S.strap(x, yy, z));
      for (const x of [4, 6, 8]) set(x, 3, 10, S.metal(x, 3, 10));
      // A knife sheathed along the outside of the forearm, hilt to the elbow.
      for (let y = 6; y <= 14; y++) for (const z of [6, 7]) set(11, y, z, y < 11 ? S.strapHi(11, y, z) : y === 11 ? S.metalHi(11, y, z) : y === 14 ? S.metal(11, y, z) : S.grip(11, y, z));
      // One strap high on the arm, buckled outside.
      ring(set, 21, (x, y, z) => S.strap(x, y, z));
      for (const z of [5, 6]) set(11, 21, z, S.metalHi(11, 21, z));
    },
    paintLeg(rawSet, flags) {
      if (!flags.legs && !flags.boots) return;
      const { base, S } = kit();
      base.paintLeg(closeLeg(rawSet), flags);
      const set = rawSet;
      if (flags.legs) {
        // Two thigh straps holding a sheath with its knife.
        for (const y of [17, 21]) for (let z = 3; z <= 9; z++) set(11, y, z, S.strap(11, y, z));
        ring(set, 21, (x, yy, z) => S.strap(x, yy, z));
        for (let y = 14; y <= 21; y++) for (const z of [5, 6, 7]) set(11, y, z, y === 14 ? S.metal(11, y, z) : z === 6 ? S.strapHi(11, y, z) : S.strap(11, y, z));
        for (let y = 22; y <= 24; y++) set(11, y, 6, y === 22 ? S.metalHi(11, y, 6) : S.grip(11, y, 6));
      }
      if (flags.boots) {
        // Soft treads: wrapped to the calf, a dark sole, the toe split.
        for (const y of [6, 11]) ring(set, y, (x, yy, z) => (y === 11 ? S.strapHi(x, yy, z) : S.strap(x, yy, z)));
        for (let x = 2; x <= 10; x++) for (let z = 2; z <= 13; z++) set(x, 0, z, S.seam(x, 0, z, 13));
        for (let y = 1; y <= 3; y++) set(6, y, 13, S.seam(6, y, 13, 14));
      }
    },
  };
}

/* ------------------------------ sculpted pieces ------------------------------ */

/**
 * What stays as it was made round each joint, in centimetres from the joint: `ax` across, `bf` before and `bb` behind,
 * `top` above (null where a piece has nothing over it), `cx` where the limb's middle lies. Past these a sculpt is
 * drawn in.
 */
const CLOSE = {
  head: { ax: 22.5, bf: 22.5, bb: 22.5, top: 41 },
  chest: { ax: 25.5, bf: 16.5, bb: 16.5, top: null },
  back: { ax: 25.5, bf: 16.5, bb: 16.5, top: null },
  shoulder: { ax: 14, bf: 14, bb: 14, top: 19 },
  forearm: { ax: 14, bf: 14, bb: 14, top: null },
  hand: { ax: 14, bf: 16, bb: 14, top: null },
  thigh: { ax: 15.5, bf: 15.5, bb: 15.5, top: null, cx: 1.5 },
  knee: { ax: 15.5, bf: 15.5, bb: 15.5, top: null, cx: 1.5 },
  foot: { ax: 15.5, bf: 26, bb: 15.5, top: null, cx: 1.5 },
};
/** How much of its height a horn, a pauldron, a fin or a skirt's flare keeps. */
const RELIEF = 0.28;
const ROUND = 3;
const DUSK = 0.88;

/**
 * A sculpted piece of a set (a whole helm or cuirass of regalia.js, or a trophy of monsterTrophies.js) drawn in close
 * for a rogue: what lies near the joint `at` stays where it is, and whatever stands out past that keeps two fifths of
 * its height, so horns become studs, pauldrons become caps and a flared skirt hangs straight. Colours go a shade
 * darker; lights keep theirs.
 */
export function slimSculpt(r, at) {
  const E = CLOSE[at];
  if (!E) return r;
  const { M, ox, oy, oz } = r;
  const cm = r.size * 100;
  const N = new VoxelModel(M.sx, M.sy, M.sz);
  // A standing sculpt has its height along z and its front at -y; a trophy has y up and its front at +z.
  const stand = !!r.stand;
  const cx = stand ? E.cx || 0 : 0;
  const at3 = (X, F, U) => {
    const x = Math.round(X / cm + ox);
    const y = Math.round((stand ? -F : U) / cm + oy);
    const z = Math.round((stand ? U : F) / cm + oz);
    return M.inside(x, y, z) ? M.data[M.idx(x, y, z)] : 0;
  };
  const STEPS = [0, -0.4, 0.4, -0.2, 0.2];
  for (let k = 0; k < M.sz; k++) for (let j = 0; j < M.sy; j++) for (let i = 0; i < M.sx; i++) {
    const X = (i - ox) * cm - cx;
    const F = stand ? -(j - oy) * cm : (k - oz) * cm;
    const U = stand ? (k - oz) * cm : (j - oy) * cm;
    const b = F > 0 ? E.bf : E.bb;
    const q = (Math.abs(X / E.ax) ** ROUND + Math.abs(F / b) ** ROUND) ** (1 / ROUND);
    const high = E.top !== null && U > E.top;
    let v = 0;
    if (q <= 1 && !high) v = M.data[M.idx(i, j, k)];
    else {
      // The widest this voxel is across, as a share of its distance out, for the soundings through it.
      const dq = q > 1 ? cm / Math.max(1, Math.hypot(X, F)) * q : 0;
      for (const t of STEPS) {
        const qq = q > 1 ? Math.max(1, q + t * dq) : q;
        const s = q > 1 ? (1 + (qq - 1) / RELIEF) / q : 1;
        const u = high ? E.top + Math.max(0, U + t * cm - E.top) / RELIEF : U;
        v = at3(X * s + cx, F * s, u);
        if (v) break;
      }
    }
    if (!v) continue;
    N.data[N.idx(i, j, k)] = v & VOXEL_GLOW ? v : (v & ~RGB) | shade(v & RGB, DUSK);
  }
  return { ...r, M: N };
}
