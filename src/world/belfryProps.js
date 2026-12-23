import { VoxelModel, clamp, hash3 } from '../engine/voxel.js';
import { vnoise } from '../data/denPlans.js';
import { GLOW } from '../entities/piratePaint.js';
import { both, carveForm, ell, hoop, lathe, path, slab, toneAt, vnoise as grain } from '../entities/giantForm.js';
import { cast, castVoxels } from './denStone.js';

/**
 * The drowned church under Wreckers Strand and what the sea has carried into it, as voxel models: the piers, windows,
 * tombs, saints, bells and organ of the Sunken Belfry (src/world/bellwardenDen.js), and the boats, nets and anchors
 * that went down off the shore above. Shaped by seed alone. What grows on them is in src/world/seaProps.js.
 */

const lit = (c) => c | GLOW;
const frac = (v) => v - Math.floor(v);

/** Sea-worn ashlar, dark to light; barnacles; weed; bronze gone green; old iron; oak; rope and canvas; gilding. */
const STONE = [0x1f2b2c, 0x36474a, 0x506564, 0x6d837d, 0x8fa299, 0xb6c3b4, 0xdce2d2];
const BARNACLE = [0x9a917c, 0xc6bea8, 0xe8e0cc];
const WEED = [0x1c3a22, 0x2f5a30, 0x4d7a36, 0x7a9c44];
const VERDI = [0x14403a, 0x24685a, 0x3a907c, 0x5cb89e, 0x9ae0c6];
const BRONZE = [0x3a2210, 0x6a4422, 0x9a6a34, 0xc8944c, 0xf0c478];
const IRON = [0x181a1c, 0x2e3032, 0x4a4a4a, 0x6c6a66];
const RUST = [0x4a2414, 0x7a3e20, 0xa65c30];
const OAK = [0x1e1610, 0x34261a, 0x503a28, 0x6e5238, 0x8c6c4c];
const ROPE = [0x4a3c26, 0x7a6442, 0xa88e62];
const SAIL = [0x5a5648, 0x8a8470, 0xb4ad94, 0xd6d0b8];
const GOLD = [0x5e3f10, 0x90661c, 0xc4922e, 0xeabb48, 0xffe594];
const WAX = [0xa8a088, 0xd6d0b4, 0xf2ecd4];
const LAMP = [0x1fae90, 0x46f0c0, 0xd4fff2].map(lit);
const FLAME = [0xff9430, 0xffe6a8].map(lit);
/** The church's glass, by what it is a picture of: the deep, the shallows, the sun, a coat, a shadow, a sail. */
const GLASS = { deep: lit(0x1c50d8), blue: lit(0x3f8cff), green: lit(0x22d49a), gold: lit(0xffb63c), red: lit(0xf03a58), violet: lit(0x8a4cf0), pale: lit(0xdcfff4) };
const LEAD = 0x141a1c;

/** Stone the tide has stood in: weed at its foot, a crust of barnacles at `line`, green runs down it, pale where it is scoured. */
function worn(q, seed, more = 0, line = -1e9) {
  const n = grain(q.x * 0.2, q.y * 0.2, q.z * 0.2, seed);
  const h = hash3(Math.floor(q.x), Math.floor(q.y), Math.floor(q.z), seed + 1);
  const at = q.y - line + (n - 0.5) * 10;
  if (at < 0 && h > 0.45) return WEED[h > 0.9 ? 2 : h > 0.68 ? 1 : 0];
  if (at < 5 && h > 0.7) return BARNACLE[Math.floor(h * 97) % 3];
  if (q.ny > 0.7 && n > 0.52) return WEED[h > 0.6 ? 2 : 1];
  return toneAt(STONE, 0.46 + q.ny * 0.18 + q.nz * 0.05 - q.crease * 0.28 + (n - 0.5) * 0.34 + (h > 0.92 ? -0.12 : 0) + more);
}
/** Bronze under the sea: green all over, the metal itself where it has been struck or rubbed. */
function verdigris(q, more = 0, bare = 0) {
  const n = grain(q.x * 0.34, q.y * 0.34, q.z * 0.34, 61);
  if (n + bare > 0.8) return toneAt(BRONZE, 0.56 + q.ny * 0.3 + more);
  return toneAt(VERDI, 0.46 + q.ny * 0.28 + more - q.crease * 0.3 + (n - 0.4) * 0.5);
}
const oak = (q, seed, more = 0) => toneAt(OAK, 0.5 + q.ny * 0.24 - q.crease * 0.24 + (grain(q.x * 0.24, q.y * 0.8, q.z * 0.8, seed) - 0.5) * 0.5 + more);
const iron = (q, more = 0) => (grain(q.x * 0.5, q.y * 0.5, q.z * 0.5, 67) > 0.58 ? toneAt(RUST, 0.4 + q.ny * 0.4 + more) : toneAt(IRON, 0.44 + q.ny * 0.4 + more));
/** Paints the small tags the carved pieces share. */
function common(q, seed) {
  if (q.tag === 'lamp') return LAMP[q.ny > 0.2 ? 2 : q.ny > -0.4 ? 1 : 0];
  if (q.tag === 'flame') return FLAME[q.ny > 0.3 ? 1 : 0];
  if (q.tag === 'iron') return iron(q);
  if (q.tag === 'bronze') return verdigris(q);
  if (q.tag === 'gold') return toneAt(GOLD, 0.52 + q.ny * 0.36 - q.crease * 0.2 + (hash3(Math.floor(q.x), Math.floor(q.y), Math.floor(q.z), 71) - 0.5) * 0.2);
  if (q.tag === 'rope') return toneAt(ROPE, 0.5 + q.ny * 0.24 + (frac((q.x + q.y + q.z) * 0.5) < 0.35 ? -0.3 : 0.1));
  if (q.tag === 'wax') return toneAt(WAX, 0.6 + q.ny * 0.3);
  if (q.tag === 'weed') return WEED[Math.floor(hash3(Math.floor(q.x), Math.floor(q.y), Math.floor(q.z), 73) * 3.4)];
  if (q.tag === 'crust') return BARNACLE[Math.floor(hash3(Math.floor(q.x), Math.floor(q.y), Math.floor(q.z), 74) * 3)];
  if (q.tag === 'oak') return oak(q, seed);
  return 0;
}

/**
 * Masonry in voxels: which block a point of a wall lies in, and its colour, each block one tone, dark in the joints.
 * `y` up it, `u` along it; courses `h` high of blocks `w` long.
 */
function ashlar(u, y, seed, { h = 6, w = 12, line = -99, more = 0 } = {}) {
  const row = Math.floor(y / h);
  const off = (row & 1) * (w / 2) + Math.floor(hash3(row, 1, 2, seed) * 3);
  const col = Math.floor((u + off) / w);
  const n = hash3(row, col, 3, seed);
  if (y - row * h < 1 || u + off - col * w < 1) return STONE[1];
  const c = hash3(Math.floor(u), Math.floor(y), 7, seed);
  if (y < line + n * 5 && c > 0.5) return WEED[c > 0.86 ? 2 : c > 0.7 ? 1 : 0];
  if (y < line + 7 && c > 0.8) return BARNACLE[Math.floor(c * 90) % 3];
  // Green runs down from the joints.
  if (vnoise(u * 0.24, y * 0.05, seed + 5) > 0.68 && c > 0.3) return WEED[c > 0.75 ? 1 : 0];
  return toneAt(STONE, 0.42 + n * 0.26 + more);
}
/** Half the width of a pointed arch of half-width `R` at height `y` over its springing, struck from `k` times that radius; -1 above its point. */
const pointed = (R, y, k = 1.7) => {
  if (y <= 0) return R;
  const r = R * k;
  return y >= Math.sqrt(r * r - (r - R) ** 2) ? -1 : Math.sqrt(r * r - y * y) - (r - R);
};
const apex = (R, k = 1.7) => Math.sqrt((R * k) ** 2 - (R * k - R) ** 2);

/* ------------------------------------------------------------ windows ------------------------------------------------------------ */

/** What the lights of the windows tell of, eleven panes across: a bell, a fish, a ship, a crab, a star, an anchor. */
const TALES = {
  bell: ['.....g.....', '....ggg....', '...gGGgg...', '...gGGgg...', '...gGGgg...', '..ggGGggg..', '..ggGGggg..', '..ggggggg..', '.gggggggGg.', 'ggggggggggg', '....rrr....'],
  fish: ['...........', '....bbb....', '..bbPPbb..b', '.bbPPPPbbbb', 'bkbPPPPPbb.', 'bbbPPPPPbb.', '.bbPPPPbbbb', '..bbPPbb..b', '....bbb....', '...........', '.g..g..g..g'],
  ship: ['.....r.....', '.....krr...', '..PPPk.....', '.PPPPkPP...', '.PPPPkPPP..', 'PPPPPkPPPP.', 'PPPPPkPPPPP', '.....k.....', 'ggggggggggg', '.ggggggggg.', 'bbPbbPbbPbb'],
  crab: ['rr.......rr', 'r.rr...rr.r', 'rrr.....rrr', '.r..r.r..r.', '..rrrrrrr..', '.rrPrrrPrr.', 'rrrrrrrrrrr', '.rrrrrrrrr.', 'r..rrrrr..r', '.rr.r.r.rr.', '...........'],
  star: ['.....P.....', '.....P.....', '..g..P..g..', '...g.P.g...', '....PPP....', 'PPPPPPPPPPP', '....PPP....', '...g.P.g...', '..g..P..g..', '.....P.....', '.....P.....'],
  anchor: ['....ggg....', '....g.g....', '....ggg....', '.....g.....', '..ggggggg..', '.....g.....', '.....g.....', 'g....g....g', 'gg...g...gg', '.ggg.g.ggg.', '...ggggg...'],
};
const PANE = { g: GLASS.gold, G: GLASS.pale, r: GLASS.red, b: GLASS.blue, P: GLASS.pale, k: LEAD };
/** A light of glass: a border of set squares, tales in roundels, small diamonds between. (u, v) from the foot of its middle; half its width `R`. */
function glass(u, v, R, tall, tales, seed) {
  const side = R - Math.abs(u);
  if (side < 1) return LEAD;
  if (side < 3) return Math.floor(v / 3) & 1 ? GLASS.red : v % 3 < 1 ? LEAD : GLASS.gold;
  if (side < 4) return LEAD;
  const each = tall / tales.length;
  const k = clamp(Math.floor(v / each), 0, tales.length - 1);
  const dv = v - (k + 0.5) * each;
  const r = Math.hypot(u, dv);
  if (r < 7.6) {
    const row = TALES[tales[k]][clamp(Math.floor(5.5 - dv), 0, 10)];
    return PANE[row[clamp(Math.floor(u + 5.5), 0, 10)]] ?? (Math.floor(dv + u) & 3 ? GLASS.deep : GLASS.violet);
  }
  if (r < 8.6) return LEAD;
  const a = Math.floor((u + v) / 4);
  const b = Math.floor((u - v) / 4);
  if ((u + v) % 4 === 0 || (((u - v) % 4) + 4) % 4 === 0) return LEAD;
  const n = hash3(a, b, 3, seed);
  return n > 0.8 ? GLASS.pale : n > 0.55 ? GLASS.green : n > 0.3 ? GLASS.blue : GLASS.deep;
}

/** Where a lancet's glass is, for the light that falls through it: [metres up, half its width]. */
export const LANCET = { y: 5.4, half: 1.75 };
/** Tall lancet windows in the wall of the nave, two lights under a pierced head, in a stepped and moulded reveal. Faces +z. */
export function buildLancet(seed = 1) {
  const S = 0.125;
  const W = 48;
  const H = 88;
  const T = 9;
  const M = new VoxelModel(W, H, T);
  const names = Object.keys(TALES);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const u = x - W / 2 + 0.5;
    const far = Math.abs(u);
    const outer = pointed(21, y - 46, 1.6);
    const mid = pointed(18, y - 46, 1.6);
    const inner = pointed(15.4, y - 46, 1.6);
    if (y < 8) {
      // The sill, sloped to throw the wet off, on a row of small corbels.
      if (y > 3 && far < 23) for (let z = 0; z < 12 - (8 - y) && z < T; z++) M.set(x, y, z, ashlar(x, y, seed, { h: 4, w: 10, line: 4 }));
      else if (y <= 3 && far < 22 && Math.floor(x / 4) % 2 === 0) for (let z = 0; z < 4 + y; z++) M.set(x, y, z, STONE[2 + (y & 1)]);
      continue;
    }
    if (far > outer) continue;
    if (far > mid) {
      const cut = y > 46 && Math.floor(Math.atan2(y - 46, u) * 14) % 2 === 0;
      for (let z = 0; z < T - (cut ? 1 : 0); z++) M.set(x, y, z, y < 46 ? ashlar(z + x, y, seed, { h: 5, w: 40, line: 14, more: 0.1 }) : toneAt(STONE, cut ? 0.4 : 0.74));
      continue;
    }
    if (far > inner) {
      for (let z = 0; z < T - 3; z++) M.set(x, y, z, toneAt(STONE, (y % 13 === 0 ? 0.3 : 0.52) + (far > inner + 1.4 ? 0.12 : 0)));
      continue;
    }
    // Two lights, each pointed, and a wheel of six in the head over them.
    const w = far - 7.7;
    const light = pointed(6.7, y - 40, 1.5);
    const wheel = Math.hypot(u, y - 60);
    const bar = (z1, c) => {
      for (let z = 0; z < z1; z++) M.set(x, y, z, c);
    };
    if (y < 51 && Math.abs(w) < light) {
      // A few of them broken out, dark behind.
      const gone = vnoise(x * 0.2, y * 0.2, seed + 3) > 0.74;
      const k = u < 0 ? 0 : 1;
      if (y % 11 === 8) bar(3, IRON[2]);
      else if (!gone) bar(2, glass(Math.floor(w), y - 8, 7, 36, [names[(seed * 2 + k) % 6], names[(seed * 2 + k + 3) % 6]], seed + k));
      else bar(1, 0x0b1416);
    } else if (wheel < 6.6) {
      const a = Math.atan2(y - 60, u);
      const spoke = Math.abs(Math.sin(a * 3)) < 0.2 && wheel > 2.4;
      if (spoke) bar(4, STONE[4]);
      else bar(2, wheel < 1.2 ? GLASS.pale : wheel < 2.6 ? GLASS.gold : wheel < 3.4 ? LEAD : Math.floor(a * 3 / Math.PI + 9) & 1 ? GLASS.red : GLASS.violet);
    } else if (wheel < 8 || Math.abs(w) < light + 1.6 || far < 1.6) bar(5, toneAt(STONE, 0.62));
    else bar(2, y > 50 ? GLASS.deep : STONE[2]);
  }
  return castVoxels(M, S, W / 2, 0, 1);
}

/** The great east window: metres to the middle of its rose, its radius, half the opening and its height, for the light in it. */
export const EAST = { y: 10.35, r: 4.2, half: 6.6, top: 16.2 };
/**
 * The great window at the church's east end: a wheel of coloured glass in the head of a pointed arch, and under it the
 * four tall lights the sea came in by, broken out to stumps with the glass still in their corners. Faces +z.
 */
export function buildEastWindow(seed = 1) {
  const S = 0.15;
  const W = 200;
  const H = 126;
  const T = 12;
  const M = new VoxelModel(W, H, T);
  const R = 44;
  const spring = 34;
  const cy = 69;
  const names = ['fish', 'bell', 'ship', 'crab'];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const u = x - W / 2 + 0.5;
    const far = Math.abs(u);
    const at = (k) => pointed(R + k, y - spring, 1.55);
    const fill = (z0, z1, c) => {
      for (let z = z0; z < z1; z++) M.set(x, y, z, c);
    };
    if (far > at(12)) {
      // The wall round it, its top torn away, stepped back from the arch; buttress shafts up it.
      const top = 118 - (far / 100) ** 2 * 52 + (vnoise(x * 0.09, 3, seed) - 0.5) * 30 + (vnoise(x * 0.4, 5, seed) - 0.5) * 8;
      if (y > top) continue;
      const shaft = [66, 88].some((s) => Math.abs(far - s) < 4);
      const deep = shaft ? 11 : 7;
      const blind = !shaft && far > 71 && far < 83 && y > 22 && far - 77 < pointed(5.4, y - 52, 1.5) && 77 - far < pointed(5.4, y - 52, 1.5);
      fill(0, blind ? 4 : deep, blind ? STONE[1] : ashlar(x, y, seed, { h: 8, w: 15, line: 12, more: shaft ? 0.1 : -0.04 }));
      continue;
    }
    if (far > at(0)) {
      // Four orders of moulding, the outer two carved.
      const k = far > at(9) ? 0 : far > at(6) ? 1 : far > at(3) ? 2 : 3;
      const a = y > spring ? Math.atan2(y - spring, far + 24) * 46 : y * 0.55;
      const cut = k === 0 ? Math.floor(a) % 3 === 0 : k === 2 ? Math.floor(a * 1.4) % 2 === 0 : false;
      const c = y < 16 && hash3(x, y, 9, seed) > 0.5 ? WEED[1] : toneAt(STONE, [0.62, 0.42, 0.7, 0.54][k] + (cut ? -0.2 : 0.06) + (hash3(x >> 2, y >> 2, 4, seed) - 0.5) * 0.1);
      fill(0, T - k * 2 - (cut ? 1 : 0), c);
      continue;
    }
    const wheel = Math.hypot(u, y - cy);
    const a = Math.atan2(y - cy, u);
    const stone = (deep = 6) => fill(2, 2 + deep, toneAt(STONE, 0.6 + (hash3(x >> 1, y >> 1, 5, seed) - 0.5) * 0.14));
    if (wheel < 28) {
      // The rose: an eye, twelve petals, twenty-four small lights round them.
      const p = (a / (Math.PI * 2)) * 12 + 0.5;
      const q = Math.abs(frac(p) - 0.5) * 2;
      const pet = Math.floor(p + 24) % 12;
      const o = (a / (Math.PI * 2)) * 24;
      if (wheel > 26.2) stone(8);
      else if (wheel > 20) {
        const dot = Math.hypot((frac(o) - 0.5) * wheel * 0.2618, wheel - 23.1);
        if (dot < 2.2) fill(3, 4, Math.floor(o + 24) % 2 ? GLASS.gold : GLASS.red);
        else stone(5);
      } else if (wheel > 7) {
        const wide = Math.min(1, (wheel - 7) / 8) * 0.86 * (wheel > 16 ? Math.sqrt(Math.max(0, 1 - ((wheel - 16) / 4) ** 2)) : 1);
        // Two petals are gone, and the sky is in them.
        if (q > wide) stone(6);
        else if (pet === 7 || (pet === 8 && wheel > 13)) continue;
        else if (q > wide - 0.18) fill(3, 4, LEAD);
        else fill(3, 4, wheel > 15.5 ? GLASS.pale : wheel % 4 < 1 ? LEAD : pet % 3 === 0 ? GLASS.green : pet % 3 === 1 ? GLASS.blue : GLASS.violet);
      } else if (wheel > 5.6) stone(7);
      else {
        const row = TALES.bell[clamp(Math.floor(5.5 - (y - cy)), 0, 10)];
        fill(3, 4, PANE[row[clamp(Math.floor(u + 5.5), 0, 10)]] ?? GLASS.deep);
      }
      continue;
    }
    // Under the rose, the four lights: mullions snapped off short, some hanging from above.
    const which = Math.floor((u + R) / 22);
    const w = u + R - which * 22 - 11;
    const bar = Math.abs(w) > 9.2;
    const stump = [0, 21, 11, 27, 0][Math.round((u + R) / 22)] + vnoise(x * 0.6, 2, seed) * 5;
    const hang = [0, 9, 4, 12, 0][Math.round((u + R) / 22)] + vnoise(x * 0.6, 8, seed) * 4;
    const roof = 42 - Math.abs(u) * 0.12;
    if (y > roof + 5) {
      if (at(0) - far < 3 || wheel < 30) stone(5);
      else if (vnoise(x * 0.2, y * 0.2, seed) > 0.42) fill(3, 4, (x + y) % 5 === 0 ? LEAD : hash3(Math.floor((x + y) / 5), Math.floor((x - y + 300) / 5), 1, seed) > 0.5 ? GLASS.green : GLASS.deep);
      continue;
    }
    if (bar && (y < stump || y > roof - hang)) stone(6);
    else if (y > roof - 1.6 && Math.abs(w) < 9.3 && y < roof + 5) stone(5);
    else if (!bar) {
      const shard = 9.2 - Math.abs(w);
      const grip = vnoise(y * 0.22 + which * 9, w > 0 ? 1 : 5, seed) * 6 - 1.4;
      if ((shard < grip && (y < stump + 6 || y > roof - hang - 7)) || y > roof - 2 - vnoise(x * 0.5, 4, seed) * 5) fill(3, 4, glass(Math.floor(w), y, 10, 44, [names[which % 4]], seed));
    }
  }
  return castVoxels(M, S, W / 2, 0, 4);
}

/* ------------------------------------------------------------ the church ------------------------------------------------------------ */

/**
 * A pier of the nave: eight shafts bound round a core, on a moulded base, the tide's crust round its waist, and at its
 * head the leaves it was carved with and the ribs that sprang from them. `ribs`: [angle, metres still standing].
 */
export function buildPier(seed = 1, tall = 62, ribs = [[0, 5], [1.57, 3], [3.14, 2], [4.71, 3]], broken = false) {
  const S = 0.125;
  const reach = 46;
  const N = reach * 2;
  const H = tall + 46;
  const M = new VoxelModel(N, H, N);
  const c = reach;
  const paint = (x, y, z, r, more) => {
    const n = hash3(x, y, z, seed);
    const low = 18 + (vnoise(x * 0.3, z * 0.3, seed) - 0.5) * 12;
    if (y < low - 6 && n > 0.56) return WEED[n > 0.9 ? 2 : n > 0.74 ? 1 : 0];
    if (y < low && n > 0.6) return BARNACLE[Math.floor(n * 97) % 3];
    const drum = Math.floor(y / 9);
    return toneAt(STONE, 0.48 + (hash3(drum, Math.floor(Math.atan2(z - c, x - c) * 1.3), 2, seed) - 0.5) * 0.2 + ((z - c) / Math.max(1, r)) * 0.08 + more);
  };
  for (let y = 0; y < tall + 9; y++) {
    const base = y < 9;
    const cap = y >= tall;
    if (broken && y > tall - 10) break;
    const band = !base && !cap && (y - 9) % 22 > 19;
    for (let z = c - 16; z < c + 16; z++) for (let x = c - 16; x < c + 16; x++) {
      const dx = x + 0.5 - c;
      const dz = z + 0.5 - c;
      const d = Math.hypot(dx, dz);
      const a = Math.atan2(dz, dx);
      if (base) {
        const oct = Math.max(Math.abs(dx), Math.abs(dz), (Math.abs(dx) + Math.abs(dz)) * 0.72);
        const r = y < 4 ? 14.6 : y < 6 ? 13.4 : 12.6;
        if (oct < r) M.set(x, y, z, paint(x, y, z, r, y === 3 || y === 5 ? 0.16 : -0.04));
        continue;
      }
      if (cap) {
        // Leaves curling out under a many-sided slab.
        const k = y - tall;
        const leaf = Math.abs(Math.cos(a * 6 + (k > 3 ? 0.5 : 0)));
        const r = k > 6 ? 14.4 : 10.4 + k * 0.62 + leaf * (k % 4 === 3 ? 2.2 : 0.8);
        if (d < r) M.set(x, y, z, paint(x, y, z, r, k > 6 ? 0.18 : leaf > 0.75 ? 0.24 : -0.14));
        continue;
      }
      const s = Math.round(a / (Math.PI / 4)) * (Math.PI / 4);
      const shaft = Math.hypot(dx - Math.cos(s) * 9.6, dz - Math.sin(s) * 9.6);
      if (broken && y > tall - 18 && vnoise(x * 0.2, z * 0.2, seed + 4) * 14 < y - (tall - 18)) continue;
      if (band && d < 12.6) M.set(x, y, z, paint(x, y, z, 12, y % 22 === 7 ? 0.1 : 0.22));
      else if (shaft < 2.9) M.set(x, y, z, paint(x, y, z, 12, 0.14));
      else if (d < 8.8) M.set(x, y, z, paint(x, y, z, 9, -0.16));
    }
  }
  if (!broken) for (const [a, metres] of ribs) {
    const long = metres / S;
    const dx = Math.cos(a);
    const dz = Math.sin(a);
    for (let k = 0; k <= long; k++) {
      // Up and outward along the arch it was part of, ragged where it ends.
      const out = 9 + 34 * (1 - Math.cos((k / 62) * 1.45));
      const up = tall + 8 + 40 * Math.sin((k / 62) * 1.45);
      const left = (long - k) * 0.7;
      for (let w = -4; w <= 4; w++) for (let h = -5; h <= 5; h++) {
        const wide = h < -2 ? 4 - (-2 - h) : 4;
        if (Math.abs(w) > wide || h > left - vnoise(w * 0.5 + 9, k * 0.3, seed) * 4) continue;
        const px = c + dx * (out + h * 0.5) - dz * w;
        const pz = c + dz * (out + h * 0.5) + dx * w;
        const joint = k % 9 === 0;
        M.set(px, up + h, pz, joint ? STONE[1] : toneAt(STONE, 0.5 + (Math.abs(w) < 2 && h < -3 ? 0.2 : 0) + (hash3(k >> 3, 1, 2, seed) - 0.5) * 0.18));
      }
    }
    // Weed hangs from it.
    for (let j = 0; j < 3; j++) {
      const k = 8 + j * 9 + Math.floor(hash3(j, 5, Math.floor(a * 9), seed) * 6);
      if (k > long - 2) continue;
      const out = 9 + 34 * (1 - Math.cos((k / 62) * 1.45));
      const up = tall + 2 + 40 * Math.sin((k / 62) * 1.45);
      for (let d = 0; d < 9 + hash3(j, 6, 1, seed) * 14; d++) M.set(c + dx * out + Math.sin(d * 0.5 + j) * 0.9, up - d, c + dz * out, WEED[1 + (d % 3 === 0 ? 1 : 0)]);
    }
  }
  return castVoxels(M, S, c, 0, c);
}

/** The door of the church, at the end of the tunnel: a pointed arch in stepped orders, a saint on each side, its gable broken. `half` the opening, metres. */
export function buildPortal(half, seed = 1) {
  const S = 0.14;
  const R = Math.round(half / S);
  const W = (R + 30) * 2;
  const spring = 26;
  const H = Math.ceil(spring + apex(R + 12, 1.2) + 34);
  const T = 16;
  const M = new VoxelModel(W, H, T);
  const c = W / 2;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const u = x - c + 0.5;
    const far = Math.abs(u);
    const at = (k) => pointed(R + k, y - spring, 1.2);
    if (far <= at(0)) continue;
    const fill = (z0, z1, col) => {
      for (let z = z0; z < z1; z++) M.set(x, y, z, col);
    };
    if (far <= at(12)) {
      const k = far > at(9) ? 0 : far > at(6) ? 1 : far > at(3) ? 2 : 3;
      const a = y > spring ? Math.atan2(y - spring, far) * (R + 6) * 0.36 : y * 0.36;
      const cut = k === 0 || k === 2 ? Math.floor(a) % 2 === 0 : Math.floor(a * 0.5) % 4 === 0;
      const col = y < 10 && hash3(x, y, 9, seed) > 0.42 ? WEED[hash3(x, y, 8, seed) > 0.7 ? 1 : 0] : y < 15 && hash3(x, y, 9, seed) > 0.72 ? BARNACLE[x % 3] : toneAt(STONE, [0.66, 0.44, 0.72, 0.5][k] + (cut ? -0.18 : 0.06));
      fill(k * 1.5 + (cut ? 1 : 0), T - k * 1.5 - (cut ? 1 : 0), col);
      continue;
    }
    // The gable over it, steep, torn off down one side; crockets up its edge.
    const slope = H - 6 - far * 1.18 - (u > 0 ? Math.max(0, vnoise(x * 0.1, 2, seed) * 26 - 6) : 0);
    const wall = 44 + vnoise(x * 0.12, 7, seed) * 20;
    const crocket = Math.floor(far / 6) % 2 === 0 && y < slope + 4;
    if (y > Math.max(slope, wall) && !crocket) continue;
    const edge = y > slope - 3 && y > wall;
    fill(3, T - 3, edge ? toneAt(STONE, 0.74) : ashlar(x, y, seed, { h: 7, w: 13, line: 9 }));
    // A small wheel of glass in the gable.
    const wheel = Math.hypot(u, y - (spring + apex(R + 12, 1.2) + 10));
    if (wheel < 7) {
      const p = Math.abs(Math.sin(Math.atan2(y - (spring + apex(R + 12, 1.2) + 10), u) * 3));
      for (const z of [2, T - 3]) M.set(x, y, z, wheel > 5.6 || (p < 0.24 && wheel > 2) ? STONE[5] : wheel < 1.6 ? GLASS.pale : wheel < 2.6 ? LEAD : GLASS.green);
    }
  }
  const saints = both((s) => robed([s * (R + 21) * S / 0.12, 2, 11], seed + (s > 0 ? 1 : 0), s > 0 ? 'net' : 'lamp'));
  const form = carveForm({ K: 1, box: [-(R + 34) * S / 0.12, (R + 34) * S / 0.12, 0, 46, 0, 24], shapes: saints, blend: 1, core: STONE[1], paint: (q) => common(q, seed) || robes(q, seed) });
  return [...castVoxels(M, S, c, 0, T / 2), ...cast(form, 0.12)];
}

/** A robed saint as shapes, its feet at `p`, thirty-six high: hands folded on a sword, or holding a net, a lamp or a bell. */
function robed(p, seed, bears) {
  const at = (x, y, z) => [p[0] + x, p[1] + y, p[2] + z];
  const out = [
    slab('plinth', at(0, 0, 0), [7, 2, 6], 0.6),
    path('robe', [at(0, 3, 0), at(0, 14, -0.4), at(0, 24, 0)], 5.6, 4, { flat: 1.1 }),
    path('robe', [at(0, 24, 0), at(0, 28.4, -0.4)], 4.6, 3, { flat: 1.2 }),
    ell('face', at(0, 32, 1.1), [2.1, 2.8, 2.1]), path('hood', [at(0, 28.6, -0.6), at(0, 32, -1), at(0, 35.4, -0.8)], 3.1, 2.3),
    hoop('halo', at(0, 33, -2.6), 5.2, 0.62, 'z', { hard: true }),
    ...both((s) => [
      path('sleeve', [at(s * 4.6, 25.6, 0), at(s * 5.6, 19, 1.8), at(s * 2, 17.6, 5)], 2.5, 2.1),
      ell('hand', at(s * 1.3, 17.8, 5.6), [1.3, 1.3, 1.3], { hard: true }),
      path('fold', [at(s * 3.4, 16, 3.6), at(s * 4, 3, 5)], 1.5, 2),
    ]),
    path('fold', [at(0, 16, 4.4), at(0, 3, 6)], 1.4, 2.2),
  ];
  if (bears === 'sword') out.push(slab('iron', at(0, 10, 6.8), [0.9, 7.6, 0.5], 0.3), slab('gold', at(0, 18, 6.8), [3.4, 0.7, 0.8], 0.3), ell('gold', at(0, 21.2, 6.8), 1.1, { hard: true }));
  if (bears === 'lamp') out.push(ell('lamp', at(0, 21.4, 6.4), [1.7, 2.2, 1.7], { hard: true }), slab('bronze', at(0, 18.8, 6.4), [2.2, 0.6, 2.2], 0.3), slab('bronze', at(0, 24, 6.4), [2, 0.6, 2], 0.3));
  if (bears === 'bell') out.push(lathe('bronze', at(0, 22.6, 6.4), BELL_LINE.map(([v, r]) => [v * 0.44, r * 0.44])));
  if (bears === 'net') out.push(path('rope', [at(-3, 18, 6), at(-1, 13, 7.4), at(1, 9, 7.2)], 2.2, 1.2, { hard: true }), ell('bronze', at(1, 8, 7.4), [1.4, 0.8, 0.8], { hard: true }));
  return out;
}
/** What a robed saint is painted: sea-worn stone, its folds dark, its halo gilded still. */
function robes(q, seed) {
  if (q.tag === 'halo') return toneAt(GOLD, 0.42 + q.nz * 0.3 + (hash3(Math.floor(q.x), Math.floor(q.y), 1, seed) - 0.5) * 0.4);
  if (q.tag === 'face') {
    const eye = q.nz > 0.4 && frac(q.y * 0.5) < 0.24;
    return worn(q, seed, eye ? -0.3 : 0.26);
  }
  if (q.tag === 'hood') return worn(q, seed, -0.06);
  return worn(q, seed, (Math.sin(q.x * 2.1 + q.y * 0.12) < -0.4 ? -0.16 : 0.08) + (q.tag === 'fold' ? 0.08 : 0), q.tag === 'plinth' ? 1 : 6);
}
/** A saint for a niche of the nave, five metres tall, in its canopy of tracery. Its back to -z. */
export function buildSaint(seed = 1) {
  const bears = ['sword', 'bell', 'net', 'lamp'][seed % 4];
  const shapes = [
    slab('niche', [0, 24, -7.4], [10.6, 24, 1.8], 0.6),
    ...both((s) => [
      path('shaft', [[s * 10, 0, -4], [s * 10, 40, -4]], 1.5, 1.3, { hard: true }),
      slab('niche', [s * 10, 1, -3.6], [2.6, 1.8, 2.8], 0.5), slab('niche', [s * 10, 40.6, -3.6], [2.4, 1.2, 2.6], 0.5),
      path('shaft', [[s * 10, 41, -3.6], [s * 7.4, 47, -3.6], [0, 53, -3.6]], 1.8, 1.5, { hard: true }),
      path('shaft', [[s * 10, 41, -3.6], [s * 10, 50, -4], [s * 10, 54, -4]], 1.3, 0.3, { hard: true }),
    ]),
    path('shaft', [[0, 52, -3.6], [0, 59, -4]], 1.6, 0.4, { hard: true }), ell('gold', [0, 60, -4], 1.3, { hard: true }),
    ell('niche', [0, 47, -6.4], [8, 6, 1.6]),
    ...robed([0, 3, -0.4], seed, bears),
  ];
  const form = carveForm({
    K: 1.05, box: [-14, 14, -1, 62, -10, 9], shapes, blend: 1, core: STONE[1],
    paint(q) {
      const c = common(q, seed);
      if (c) return c;
      if (q.tag === 'niche') return worn(q, seed, frac(q.y * 0.17) < 0.12 ? -0.24 : -0.1, 5);
      if (q.tag === 'shaft') return worn(q, seed, frac(q.y * 0.1) < 0.1 ? -0.1 : 0.16, 5);
      return robes(q, seed);
    },
  });
  return cast(form, 0.102);
}

/** A chest tomb, a knight in stone on its lid with a hound at the feet, blind arches down its side. Along x, its good side to +z. */
export function buildTomb(seed = 1) {
  const shapes = [
    slab('step', [0, 1.4, 0], [25, 1.8, 13], 0.5), slab('chest', [0, 8.6, 0], [21, 6, 9.4], 0.5), slab('lid', [0, 15.4, 0], [23, 1.6, 11], 0.6),
    // The knight, head to -x: helm on a cushion, hands together, legs crossed, shield at the side.
    slab('cushion', [-15.6, 18, 0], [3.4, 1.4, 5], 1), ell('mail', [-14.6, 20.4, 0], [3, 2.7, 2.6]), ell('face', [-14.4, 21.8, 0], [1.8, 1.5, 1.6]),
    ell('coat', [-7, 19.6, 0], [6.4, 3, 4.4]), ell('coat', [1, 19, 0], [6.6, 2.5, 4.2]),
    ...both((s) => [
      path('mail', [[-9.4, 20, s * 4.2], [-5, 20.6, s * 4.6], [-6.4, 23, s * 0.9]], 1.5, 1.1), ell('hand', [-7, 23.6, s * 0.7], [2, 1.1, 0.8], { rot: [0, 0, 0.4] }),
      path('mail', [[5, 18.8, s * 2], [11, 18.8, s * 2.1], [16, 18.6, s * 1.7]], 1.9, 1.5), ell('mail', [17, 20, s * 1.8], [1.2, 2.2, 1.3]),
    ]),
    ell('hound', [19.4, 18.6, 0], [2, 2, 4]), ell('hound', [19.6, 20, 4], [1.6, 1.6, 1.8]),
    slab('shield', [-3, 19.6, 6.6], [4.6, 4, 0.9], 0.5, { rot: [0.5, 0, 0] }), slab('iron', [2, 17.8, -5.4], [11, 0.7, 0.8], 0.3), slab('gold', [-7, 17.8, -5.4], [0.7, 0.8, 3], 0.3),
    ell('crust', [16 - (seed % 3) * 14, 17.6, 8], [4.4, 1.6, 3]), ell('weed', [-20, 10, 9], [3.4, 5.4, 1.6]),
  ];
  const form = carveForm({
    K: 1.1, box: [-27, 27, -1, 26, -15, 15], shapes, blend: 1, core: STONE[1],
    paint(q) {
      const c = common(q, seed);
      if (c) return c;
      if (q.tag === 'chest' && Math.abs(q.nz) > 0.7) {
        const u = frac((q.x + 21) / 7) * 7 - 3.5;
        const v = q.y - 3;
        if (Math.abs(u) < pointed(2.5, v - 5.4, 1.4)) return Math.hypot(u, v - 4) < 1.4 ? (Math.floor((q.x + 21) / 7) % 2 ? GOLD[2] : VERDI[3]) : STONE[1];
        return worn(q, seed, 0.12, 3);
      }
      if (q.tag === 'coat') return Math.abs(q.z) < 0.7 || Math.abs(q.x + 6) < 0.7 ? toneAt(STONE, 0.86) : worn(q, seed, 0.02);
      if (q.tag === 'mail') return worn(q, seed, frac(q.x * 0.8 + q.z * 0.8) < 0.4 ? -0.1 : 0.14);
      if (q.tag === 'shield') return Math.abs(q.x + 3) < 0.8 || Math.abs(q.y - 20) < 0.7 ? GOLD[2] : toneAt([0x3a1c1c, 0x6a2a28, 0x8c3c34], 0.5 + q.ny * 0.3);
      return worn(q, seed, q.tag === 'lid' ? 0.12 : 0.04, 4);
    },
  });
  return cast(form, 0.105);
}

/** The organ: ranks of pipes in a carved case, green with the sea, its keys under weed. Ten metres tall, its back to -z. */
export function buildOrgan(seed = 1) {
  const S = 0.13;
  const W = 76;
  const H = 82;
  const T = 26;
  const M = new VoxelModel(W, H, T);
  const wood = (x, y, z, more = 0) => {
    const n = hash3(x, y >> 2, z, seed);
    if (y < 14 && n > 0.74) return BARNACLE[Math.floor(n * 90) % 3];
    return toneAt(OAK, 0.42 + (hash3(x >> 1, y >> 3, z >> 1, seed) - 0.5) * 0.4 + more);
  };
  // The case: a console between two towers of drawers and panels.
  M.box(4, 0, 2, W - 4, 26, 15, (x, y, z) => {
    const panel = (x % 11 > 1 && x % 11 < 10 && y % 12 > 2 && y % 12 < 11 && z > 13) || y % 13 === 0;
    return wood(x, y, z, panel ? -0.22 : 0.06);
  });
  M.box(24, 9, 15, 52, 12, 23, (x, y, z) => (y === 11 && z > 17 ? (x % 3 === 0 ? 0x1a1614 : 0xd8d0b8) : wood(x, y, z, 0.1)));
  M.box(24, 12, 15, 52, 15, 20, (x, y, z) => (y === 14 && z > 17 ? (x % 3 === 1 ? 0x1a1614 : 0xc8c0a8) : wood(x, y, z)));
  for (const x of [25, 50]) M.box(x, 0, 20, x + 2, 9, 22, (px, y, z) => wood(px, y, z));
  M.box(28, 0, 23, 48, 6, 26, (x, y, z) => (y < 5 && x > 29 && x < 46 ? null : wood(x, y, z, 0.12)));
  M.box(2, 26, 1, W - 2, 29, 17, (x, y, z) => (y === 27 && x % 4 < 2 && z > 15 ? GOLD[2] : wood(x, y, z, 0.16)));
  // Pipes in five towers and four flats, the mouths a dark slot with a gilded lip.
  const pipe = (x, z, r, y0, tall) => {
    for (let y = y0; y < y0 + tall; y++) {
      const foot = y < y0 + 6;
      const rr = foot ? r * (0.35 + ((y - y0) / 6) * 0.65) : r;
      for (let dz = -3; dz <= 3; dz++) for (let dx = -3; dx <= 3; dx++) {
        const d = Math.hypot(dx, dz);
        if (d > rr + 0.2) continue;
        const mouth = dz > 0 && y > y0 + 6 && y < y0 + 9 && Math.abs(dx) < r * 0.7;
        const n = grain((x + dx) * 0.3, y * 0.12, z * 0.3, seed);
        M.set(x + dx, y, z + dz, mouth ? 0x0c1212 : y === y0 + 9 && dz > 0 ? GOLD[3] : n > 0.66 ? toneAt(BRONZE, 0.66 + dx * 0.08) : toneAt(VERDI, 0.5 + dx * 0.1 + (n - 0.4) * 0.5 + (y > y0 + tall - 2 ? 0.2 : 0)));
      }
    }
  };
  const towers = [[38, 46, 3], [10, 38, 3], [66, 38, 3], [24, 30, 2], [52, 30, 2]];
  for (const [tx, tall, r] of towers) for (let k = -1; k <= 1; k++) {
    const fell = hash3(tx, k + 3, 1, seed) > 0.86;
    pipe(tx + k * (r * 2 + 0.4), 10 + (k === 0 ? 3 : 0), r - 0.2, 29, tall - Math.abs(k) * 5 - (fell ? 14 : 0));
  }
  for (const [x0, x1, a, b] of [[17, 19, 20, 24], [29, 31, 27, 32], [45, 48, 32, 27], [59, 61, 24, 20]]) for (let x = x0; x <= x1; x += 2) pipe(x, 8, 1, 29, a + ((x - x0) / Math.max(1, x1 - x0)) * (b - a));
  // Carved heads over the towers.
  for (const [tx, tall] of towers) for (let y = 0; y < 7; y++) for (let x = -8; x <= 8; x++) if (Math.abs(x) < 8 - y * 1.1) for (let z = 6; z < 15; z++) if (z < 14 || (x + y) % 3) M.set(tx + x, 29 + tall - 3 + y, z, y === 0 || Math.abs(x) > 6.4 - y * 1.1 ? GOLD[1 + ((x + y) & 1)] : wood(tx + x, y, z, 0.1));
  // Weed over one shoulder.
  for (let k = 0; k < 26; k++) for (let d = 0; d < 8 + hash3(k, 1, 1, seed) * 24; d++) M.set(4 + k + Math.sin(d * 0.4 + k) * 0.8, 29 - d, 17 + (k % 2), WEED[(d + k) % 4 === 0 ? 2 : 1]);
  return castVoxels(M, S, W / 2, 0, 2);
}

/** A pew, its carved ends still up, its back stove in, sunk at one end. Along x, one sits facing -z. */
export function buildPew(seed = 1) {
  const L = 42;
  const M = new VoxelModel(L, 22, 14);
  const tilt = seed % 2 ? 1 : -1;
  const at = (x) => Math.round((x / L - 0.5) * 3 * tilt + 1.5);
  const wood = (x, y, z, more = 0) => {
    const n = hash3(x, y, z, seed);
    if (y < 5 && n > 0.72) return BARNACLE[Math.floor(n * 90) % 3];
    return toneAt(OAK, 0.5 + more + (hash3(x >> 3, y, z >> 1, seed) - 0.5) * 0.4);
  };
  for (let x = 0; x < L; x++) {
    const d = at(x);
    const end = x < 3 || x >= L - 3;
    if (end) {
      // A carved end: a shoulder, and the finial of leaves over it.
      for (let z = 1; z < 13; z++) for (let y = 0; y < 21; y++) {
        const tall = z > 8 ? 15 - (z - 10) ** 2 * 0.1 : 10 - (z < 3 ? 3 - z : 0);
        const knob = Math.hypot(z - 10.5, y - 17.4) < 2.7;
        if (y < tall || knob) M.set(x, y + d, z, wood(x, y, z, knob ? 0.3 : (y === 7 || z === 6) ? -0.2 : 0.08));
      }
      continue;
    }
    for (let z = 2; z < 10; z++) M.set(x, 6 + d, z, wood(x, 6, z, z === 2 ? 0.2 : 0));
    if (x % 13 === 6) for (let y = 0; y < 6; y++) for (let z = 3; z < 9; z += 5) M.set(x, y + d, z, wood(x, y, z, -0.2));
    const gone = x > 15 && x < 28 && vnoise(x * 0.5, 3, seed) > 0.24;
    for (let y = 7; y < (gone ? 8 + vnoise(x * 0.9, 5, seed) * 4 : 15); y++) {
      const slat = (y - 7) % 4 === 3;
      M.set(x, y + d, 10, wood(x, y, 10, slat ? -0.25 : 0.04));
      if (y === 14) M.set(x, y + d, 11, wood(x, y, 11, 0.24));
    }
  }
  for (let k = 0; k < 9; k++) for (let y = 0; y < 5 + hash3(k, 2, 2, seed) * 5; y++) M.set(5 + k * 3.6, 14 + at(5 + k * 3.6) - y, 12, WEED[1 + ((y + k) % 3 === 0 ? 1 : 0)]);
  return castVoxels(M, 0.115, L / 2, 1, 7);
}

/** The altar, up its three steps: a gilded triptych of the bell going down, a cloth of weed, candles that burn green. Faces +z, 9.4 m wide. */
export function buildAltar(seed = 1) {
  const S = 0.125;
  const W = 78;
  const H = 62;
  const T = 38;
  const M = new VoxelModel(W, H, T);
  const c = W / 2;
  const stone = (x, y, z, more = 0) => {
    const n = hash3(x, y, z, seed);
    if (y < 5 && n > 0.62) return n > 0.86 ? BARNACLE[Math.floor(n * 97) % 3] : WEED[n > 0.76 ? 1 : 0];
    return toneAt(STONE, 0.52 + more + (hash3(x >> 3, y >> 2, z >> 3, seed) - 0.5) * 0.16);
  };
  for (let k = 0; k < 3; k++) M.box(k * 5, k * 3, 0, W - k * 5, k * 3 + 3, T - k * 5, (x, y, z) => stone(x, y, z, y % 3 === 2 ? 0.16 : -0.06));
  // The table, its front carved with a row of arches, a cross of gold in the middle one.
  M.box(16, 9, 8, W - 16, 21, 21, (x, y, z) => {
    if (z > 19) {
      const u = ((x - 16) % 9) - 4.5 + 0.5;
      if (Math.abs(u) < pointed(3.2, y - 15, 1.4)) {
        const bell = Math.abs(x - c + 0.5) < 5 && (Math.abs(u) < 1 || Math.abs(y - 15) < 1);
        return bell ? GOLD[3] : z > 20 ? null : STONE[1];
      }
    }
    return stone(x, y, z, 0.1);
  });
  M.box(14, 21, 7, W - 14, 23, 23, (x, y, z) => stone(x, y, z, 0.3));
  M.box(26, 14, 21, 52, 23, 23, (x, y, z) => (y === 14 || x === 26 || x === 51 ? GOLD[2] : z === 22 ? toneAt([0x3a1220, 0x6a1c34, 0x8c2c46], 0.5 + Math.sin(x * 0.9) * 0.3) : null));
  // The triptych: three pointed panels in gilded frames.
  for (const [px, R, base, spring] of [[c, 12, 23, 40], [c - 21, 8, 23, 34], [c + 21, 8, 23, 34]]) {
    for (let y = base; y < H; y++) for (let x = Math.floor(px - R - 2); x < px + R + 2; x++) {
      const u = x + 0.5 - px;
      const out = pointed(R + 1.6, y - spring, 1.5);
      const inn = pointed(R - 1, y - spring, 1.5);
      if (Math.abs(u) > out) continue;
      const frame = Math.abs(u) > inn || y < base + 2;
      if (frame) {
        for (let z = 5; z < 10; z++) M.set(x, y, z, GOLD[1 + ((x + y * 2) % 5 === 0 ? 2 : hash3(x, y, z, seed) > 0.6 ? 2 : 1)]);
        continue;
      }
      let col;
      const v = y - base;
      if (px === c) {
        // The bell, going down through the water, and the light over it.
        const bell = v > 9 && v < 23 && Math.abs(u) < 2.6 + Math.max(0, 23 - v) ** 1.3 * 0.12;
        const ring = Math.abs(Math.hypot(u, v - 14) - 10) < 0.7;
        col = bell ? (v < 11 ? GOLD[4] : toneAt(GOLD, 0.46 + u * 0.06)) : ring ? GLASS.pale : v > 24 ? 0xe8c878 : toneAt([0x0c2a4a, 0x1a5070, 0x3a8a90], v / 28);
      } else {
        const wave = v < 9 + Math.sin(u * 0.9) * 1.4;
        const sun = Math.hypot(u, v - 18) < 3;
        const boat = Math.abs(v - 10) < 1.4 && Math.abs(u) < 4 - (11 - v);
        const mast = Math.abs(u) < 0.8 && v > 10 && v < 16;
        col = boat || mast ? OAK[1] : sun ? GOLD[4] : wave ? toneAt([0x12405a, 0x2a7a8a, 0x8ac8c0], 0.2 + hash3(x, y, 1, seed) * 0.6) : 0x8c3a3a;
      }
      for (let z = 5; z < 7; z++) M.set(x, y, z, col & 0xffffff, (col & GLOW) !== 0);
    }
  }
  // Candles on the table and down the steps.
  const candle = (x, z, y, tall) => {
    for (let k = 0; k < tall; k++) for (const [dx, dz] of [[0, 0], [1, 0], [0, 1], [1, 1]]) M.set(x + dx, y + k, z + dz, WAX[k > tall - 2 ? 2 : k & 1]);
    M.set(x, y + tall, z, 0xd4fff2, true);
    M.set(x, y + tall + 1, z, 0x46f0c0, true);
    M.set(x + 1, y + tall, z, 0x46f0c0, true);
  };
  for (const [x, z, tall] of [[18, 17, 8], [22, 19, 5], [56, 18, 7], [60, 16, 9], [20, 13, 6]]) candle(x, z, 23, tall);
  for (let k = 0; k < 12; k++) {
    const x = 6 + k * 5.6 + hash3(k, 1, 1, seed) * 2;
    if (x > 27 && x < 49) continue;
    candle(Math.floor(x), T - 8 - (k % 3) * 3, 6 - (k % 3 === 0 ? 3 : 0), 3 + Math.floor(hash3(k, 2, 1, seed) * 5));
  }
  return castVoxels(M, S, c, 0, 18);
}

/** The iron crown that hung over the nave, come down on its chain and lying on its edge, some of its candles still burning. */
export function buildChandelier(seed = 1) {
  const n = 12;
  const shapes = [hoop('iron', [0, 3, 0], 22, 1.5, 'y', { h: 2.2, hard: true }), hoop('iron', [0, 9, 0], 12.6, 1.1, 'y', { hard: true }), hoop('gold', [0, 5.6, 0], 22.4, 0.7, 'y', { hard: true }), ell('iron', [0, 13.4, 0], [3, 3, 3], { hard: true })];
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2;
    shapes.push(path('iron', [[Math.cos(a) * 21, 3, Math.sin(a) * 21], [Math.cos(a) * 12.6, 9, Math.sin(a) * 12.6], [0, 14, 0]], 0.9, 0.9, { hard: true }));
  }
  for (let k = 0; k < n; k++) {
    const a = ((k + 0.5) / n) * Math.PI * 2;
    const x = Math.cos(a) * 22;
    const z = Math.sin(a) * 22;
    if (hash3(k, 3, 1, seed) < 0.2) continue;
    shapes.push(slab('bronze', [x, 6.2, z], [2, 0.7, 2], 0.4), path('wax', [[x, 6.6, z], [x, 10 + (k % 3), z]], 1.05, 1, { hard: true }));
    if (k % 3) shapes.push(path('lamp', [[x, 11.4 + (k % 3), z], [x, 14 + (k % 3), z]], 1, 0.3, { hard: true }));
  }
  for (let k = 0; k < 9; k++) shapes.push(hoop('iron', [2 + k * 3, 15.6 - k * 1.5 + Math.sin(k) * 0.6, 3 + k * 2.2], 1.7, 0.55, k % 2 ? 'x' : 'y', { hard: true }));
  shapes.push(path('weed', [[-16, 8, 14], [-17, 2, 17]], 1.6, 0.8), path('weed', [[8, 8, -20], [9, 1, -22]], 1.4, 0.6));
  const form = carveForm({ K: 1.05, box: [-26, 31, -1, 19, -26, 26], shapes, blend: 0.6, core: IRON[1], paint: (q) => common(q, seed) || worn(q, seed) });
  return cast(form, 0.1);
}

/** Blocks of the vault come down: ashlar, a length of moulded rib, a carved boss with a face on it. */
export function buildRubble(seed = 1) {
  const r = (k) => hash3(k, 7, 3, seed) - 0.5;
  const shapes = [];
  for (let k = 0; k < 8; k++) {
    const a = k * 0.82 + r(k);
    const d = 3 + hash3(k, 2, 2, seed) * 11;
    const h = [3 + hash3(k, 3, 1, seed) * 3.4, 2.4 + hash3(k, 4, 1, seed) * 2, 2.6 + hash3(k, 5, 1, seed) * 2];
    shapes.push(slab('block', [Math.cos(a) * d, h[1] * 0.7 + (d < 6 ? 3.4 : 0), Math.sin(a) * d], h, 0.7, { rot: [r(k + 20) * 0.9, r(k + 30) * 3, r(k + 40) * 0.8] }));
  }
  shapes.push(path('rib', [[-15, 1.6, 7], [-4, 3.6, 10], [9, 2, 12]], 2.2, 2, { hard: true }), path('rib', [[-15, 3.4, 7], [-4, 5.4, 10], [9, 3.8, 12]], 1, 0.9, { hard: true }));
  if (seed % 2) shapes.push(ell('boss', [7, 5, 8], [4, 4, 3], { hard: true }));
  shapes.push(ell('weed', [-6, 1, -9], [5, 1.4, 4]), ell('crust', [10, 1.4, -4], [4, 1.5, 3]));
  const form = carveForm({
    K: 1, box: [-20, 20, -1, 14, -18, 18], shapes, blend: 0.8, core: STONE[1],
    paint(q) {
      const c = common(q, seed);
      if (c) return c;
      if (q.tag === 'boss') return Math.hypot(Math.abs(q.x - 7) - 1.5, q.y - 5.8) < 0.8 ? STONE[0] : Math.hypot(q.x - 7, q.y - 3.6) < 0.9 ? STONE[0] : worn(q, seed, 0.2);
      return worn(q, seed, q.tag === 'rib' ? 0.14 : 0, 2);
    },
  });
  return cast(form, 0.125);
}

/* ------------------------------------------------------------ bells ------------------------------------------------------------ */

/** The line of a bell, [down from its crown, radius], 14 high: a domed shoulder, a straight waist, a lip that flares. */
const BELL_LINE = [[0, 1.6], [0.6, 3], [1.8, 4], [3.4, 4.4], [7.4, 4.9], [10, 5.7], [12, 6.9], [13.4, 7.9], [14, 7.7]];
/** A bell as shapes, hung by its crown at `p`, `k` its size. */
const bellShapes = ([x, y, z], k = 1) => [
  lathe('bronze', [x, y, z], BELL_LINE.map(([v, r]) => [v * k, r * k]), 'y', { wall: 1.3 * k }),
  hoop('rim', [x, y - 12.7 * k, z], 7.3 * k, 0.8 * k, 'y', { hard: true }), hoop('rim', [x, y - 4 * k, z], 4.5 * k, 0.5 * k, 'y', { hard: true }),
  hoop('bronze', [x, y + 1 * k, z], 1.6 * k, 0.6 * k, 'z', { hard: true }),
  path('clapper', [[x, y - 8 * k, z], [x, y - 13.6 * k, z]], 0.6 * k, 0.8 * k, { hard: true }), ell('clapper', [x, y - 14.8 * k, z], [1.5 * k, 1.7 * k, 1.5 * k], { hard: true }),
];
const bellPaint = (q) => (q.tag === 'rim' ? verdigris(q, 0.16, 0.24) : q.tag === 'clapper' ? iron(q, 0.1) : 0);

/** Small bells hung on driftwood by whoever still prays down here: three on a frame, rags of net, a green candle under them. 3.4 m tall. */
export function buildBellFrame(seed = 1) {
  const r = (k) => (hash3(k, 7, 3, seed) - 0.5) * 2;
  const shapes = [
    path('oak', [[-16, -1, 0], [-14.6, 14, r(1)], [-13.4, 31, r(2)]], 2, 1.5), path('oak', [[16, -1, 0], [14.4, 13, r(3)], [13.8, 30, r(4)]], 2, 1.4),
    path('oak', [[-18, 27, 0], [0, 29.6 + r(5), 0], [19, 27.4, 0]], 1.6, 1.3),
    ...both((s) => [path('oak', [[s * 14.4, 12, 0], [s * 17, 5, 5], [s * 18, -1, 7]], 1.3, 1.1), hoop('rope', [s * 13.8, 28, 0], 2.3, 0.7, 'x', { hard: true }), ell('stone', [s * 16.4, 0.6, 1], [5, 2.6, 4.4])]),
    ...bellShapes([-8, 25, 0], 0.62), ...bellShapes([1, 24, 0], 0.9), ...bellShapes([9.4, 25.4, 0], 0.5),
    ...[-8, 1, 9.4].map((x) => path('rope', [[x, 29, 0], [x, 25.4, 0]], 0.6, 0.6, { hard: true })),
    path('wax', [[-3, 0, 4], [-3, 4, 4]], 1.2, 1.1, { hard: true }), path('flame', [[-3, 4.6, 4], [-3, 7, 4]], 0.9, 0.3, { hard: true }),
    path('wax', [[4, 0, 3], [4, 2.6, 3]], 1.2, 1.1, { hard: true }), path('flame', [[4, 3.2, 3], [4, 5.4, 3]], 0.9, 0.3, { hard: true }),
  ];
  for (let k = 0; k < 7; k++) shapes.push(path('weed', [[-17 + k * 5.4, 28, 1.4], [-17 + k * 5.4 + r(k), 24 - hash3(k, 1, 1, seed) * 10, 1.6]], 0.8, 0.4, { hard: true }));
  const form = carveForm({ K: 1.15, box: [-22, 22, -1, 33, -7, 10], shapes, blend: 1, core: OAK[0], paint: (q) => common(q, seed) || bellPaint(q) || worn(q, seed, 0, 1) });
  return cast(form, 0.108);
}

/** A great bell, fallen: on its side in the silt, cracked up from the lip, its clapper out like a tongue. 3 m. */
export function buildFallenBell(seed = 1) {
  const shapes = [
    lathe('bronze', [-13, 13, 0], BELL_LINE.map(([v, r]) => [v * 2, r * 1.86]), 'x', { wall: 2 }),
    hoop('rim', [12.4, 13, 0], 13.8, 1.5, 'x', { hard: true }), hoop('rim', [-5, 13, 0], 8.6, 0.8, 'x', { hard: true }), hoop('rim', [5, 13, 0], 10.2, 0.8, 'x', { hard: true }),
    ...both((s) => hoop('bronze', [-15.4, 13, s * 2.2], 2.8, 1.1, 'z', { hard: true })),
    path('clapper', [[-6, 13, 0], [8, 8, 1.4], [17, 3.6, 3]], 1.2, 1.3, { hard: true }), ell('clapper', [18.6, 3, 3.2], [3, 2.8, 2.8], { hard: true }),
    ell('sand', [0, -0.4, 0], [24, 2.6, 17]), ell('weed', [-6, 24, 1], [6, 2, 5]), ell('crust', [2, 3, 11], [6, 3, 3]),
  ];
  const form = carveForm({
    K: 1.05, box: [-26, 26, -1, 28, -18, 18], shapes, blend: 0.8, core: VERDI[0],
    paint(q) {
      const c = q.tag === 'bronze' ? 0 : common(q, seed);
      if (c) return c;
      if (q.tag === 'sand') return toneAt([0x4e5a4a, 0x76806a, 0x9aa088], 0.4 + (hash3(Math.floor(q.x), 1, Math.floor(q.z), seed) - 0.5) * 0.7 + q.ny * 0.2);
      if (q.tag === 'bronze') {
        if (q.x > -8 && q.ny * (q.y - 13) + q.nz * q.z < 0) return 0x0e2420;
        // The crack, and a line of letters round the waist.
        if (q.z > 0 && q.x > -2 && Math.abs(q.y - 15 - Math.sin(q.x * 0.9) * 1.4 - q.x * 0.24) < 0.8) return 0x0a1414;
        if (q.x > -5.6 && q.x < -2.4 && hash3(Math.floor(q.x), Math.floor(Math.atan2(q.z, q.y - 13) * 9), 2, seed) > 0.5) return GOLD[2];
        return verdigris(q, 0, 0.06);
      }
      return bellPaint(q) || worn(q, seed);
    },
  });
  return cast(form, 0.12);
}

/* ------------------------------------------------------------ the boats ------------------------------------------------------------ */

/** A fishing boat run aground, over on her side: lapped planks and her painted top strake, ribs bare where the sea has been in, mast down across her with its rag of sail and net. About 7 m along x. */
export function buildWreck(seed = 1) {
  const S = 0.13;
  const L = 56;
  const T = 34;
  const M = new VoxelModel(L, 44, T);
  const zc = T / 2;
  const heel = 0.36;
  const put = (x, y, z, c, glow = false) => {
    // Heeled over about her keel.
    const dz = z - zc;
    M.set(x, 3 + y * Math.cos(heel) + dz * Math.sin(heel) * 0.9 + 4, zc + dz * Math.cos(heel) - y * Math.sin(heel) + 5, c, glow);
  };
  const paintJob = [[0x24485a, 0x34687a], [0x6a2a24, 0x8c3c30], [0x2e5a40, 0x447a54]][seed % 3];
  for (let x2 = 0; x2 < L * 2; x2++) {
    const x = x2 / 2;
    const t = x / (L - 1);
    const beam = 11.4 * Math.sin(clamp(0.2 + t * 0.94, 0, 1) * Math.PI) ** 0.55 * (t < 0.06 ? 0.9 : 1);
    const keel = Math.max(0, t - 0.7) ** 2 * 60;
    const rail = 15 + (t - 0.4) ** 2 * 16;
    for (let j = 0; j <= 36; j++) {
      const v = j / 36;
      const y = keel + (rail - keel) * v;
      const wide = beam * Math.sqrt(clamp(v * 1.3 + 0.03, 0, 1));
      const lap = frac(v * 6);
      for (const s of [-1, 1]) {
        const hole = s < 0 ? vnoise(x * 0.14, v * 2.4 + 3, seed) > 0.66 && v > 0.16 : vnoise(x * 0.12, v * 2 + 9, seed) > 0.8;
        const rib = x % 7 < 1.2 && v > 0.08;
        if (rib) for (let k = 1; k < 3; k++) put(x, y, zc + s * (wide - k), OAK[1]);
        if (hole || (x < 1.5 && s > 0)) continue;
        const strake = Math.floor(v * 6);
        const n = hash3(x >> 3, strake, s + 2, seed);
        let c = toneAt(OAK, 0.4 + n * 0.4 + (lap > 0.84 ? -0.3 : 0));
        if (strake >= 5) c = paintJob[n > 0.5 ? 1 : 0];
        const h = hash3(Math.floor(x), j, s + 2, seed + 1);
        if (v < 0.4 && h > 0.66) c = h > 0.86 ? BARNACLE[Math.floor(h * 97) % 3] : WEED[h > 0.76 ? 1 : 0];
        put(x, y, zc + s * (wide + (lap < 0.3 ? 0.6 : 0)), c);
        if (j === 36) put(x, y + 1, zc + s * wide, OAK[4]);
      }
    }
    for (let k = -1; k <= 1; k++) put(x, keel - 1, zc + k * 0.5, OAK[0]);
    if (x < 1.5) for (let z = -beam; z <= beam; z += 0.5) for (let y = 2; y < rail; y++) if (Math.abs(z) < beam * Math.sqrt(y / rail)) put(x, y, zc + z, toneAt(OAK, y % 5 === 0 ? 0.2 : 0.5));
  }
  // Thwarts across her, and the stem post standing up at the bow.
  for (const x of [16, 28, 40]) for (let z = -9; z <= 9; z += 0.5) for (let k = 0; k < 2; k++) put(x + k, 11, zc + z, OAK[3]);
  for (let k = 0; k < 24; k++) for (let w = 0; w < 2; w++) put(L - 3 + Math.sin(k * 0.1) * 1.6, k, zc + w - 1, OAK[k % 6 === 0 ? 1 : 3]);
  // Settled a hand's breadth into the ground.
  const hull = castVoxels(M, S, L / 2, 6, zc);
  const gear = carveForm({
    K: 1, box: [-30, 34, -1, 34, -24, 28], blend: 0.8, core: OAK[0],
    shapes: [
      path('oak', [[-8, 11, -4], [6, 17, 6], [22, 21, 16], [30, 22, 20]], 1.7, 1.1), path('oak', [[4, 23, -2], [16, 17, 20]], 1, 0.8, { hard: true }),
      slab('sail', [9, 12, 14], [8, 9, 0.9], 0.5, { rot: [-0.5, 0.36, 0.1] }), slab('sail', [21, 11, 20], [5, 7, 0.9], 0.5, { rot: [-0.34, 0.5, -0.12] }),
      ...[0, 1, 2, 3, 4].map((k) => path('net', [[-14 + k * 3, 12, 8], [-15 + k * 3.4, 5.6, 15], [-16 + k * 4, 0, 19]], 0.6, 0.6, { hard: true })),
      ...[0, 1, 2, 3].map((k) => path('net', [[-15, 10.6 - k * 3, 9 + k * 2.6], [1, 9.8 - k * 3, 9 + k * 2.8]], 0.5, 0.5, { hard: true })),
      ...[0, 1, 2].map((k) => ell('float', [-12 + k * 6, 1.4, 19 + (k % 2)], [1.6, 1.6, 1.6], { hard: true })),
    ],
    paint(q) {
      if (q.tag === 'sail') return grain(q.x * 0.24, q.y * 0.24, 3, seed) > 0.66 || (q.y < 6 && grain(q.x * 0.6, 2, 2, seed) > 0.5) ? 0 : toneAt(SAIL, 0.32 + (frac(q.x * 0.2) < 0.16 ? -0.24 : 0) + Math.sin(q.x * 0.9 + q.y * 0.1) * 0.14 + grain(q.x * 0.2, q.y * 0.2, 7, seed) * 0.2);
      if (q.tag === 'net') return ROPE[1];
      if (q.tag === 'float') return toneAt([0x2a6a5a, 0x46a08a, 0x9ae0c6], 0.5 + q.ny * 0.4);
      return common(q, seed);
    },
  });
  return [...hull, ...cast(gear, S)];
}

/**
 * The bow of a great ship, come in through the wall of the church: her planking and two wales, the beak under her
 * bowsprit, the drowned lady she was named for holding up a lamp, an anchor still at the cathead. She comes out along +z,
 * 11 m of her, her keel at the floor.
 */
export function buildProw(seed = 1) {
  const S = 0.15;
  const LZ = 74;
  const W = 60;
  const H = 74;
  const M = new VoxelModel(W, H, LZ);
  const c = W / 2;
  for (let z2 = 0; z2 < 124; z2++) {
    const z = z2 / 2;
    const t = z / 62;
    const keel = 4 + t ** 3 * 22;
    const rail = 46 + t ** 2 * 9;
    for (let j = 0; j <= 110; j++) {
      const v = j / 110;
      const y = keel + (rail - keel) * v;
      const full = 26 * Math.sqrt(clamp(1 - t ** (1.7 + v * 1.4), 0, 1));
      const wide = full * Math.sin(clamp(v * 1.5 + 0.1, 0, 1) * Math.PI * 0.5) * (1 - Math.max(0, v - 0.72) * 0.34);
      const strake = Math.floor(v * 15);
      const lap = frac(v * 15);
      const wale = Math.abs(v - 0.52) < 0.03 || Math.abs(v - 0.74) < 0.026;
      for (const s of [-1, 1]) {
        const n = hash3((z + strake * 5) >> 4, strake, s + 2, seed);
        const hole = vnoise(z * 0.1, v * 5 + s * 9, seed) > 0.77 && v > 0.12 && v < 0.7 && t < 0.86;
        const rib = z % 8 < 1.6;
        if (rib) for (let k = 1; k < 4; k++) M.set(c + s * (wide - k), y, z, OAK[1]);
        if (hole && !wale) continue;
        const h = hash3(Math.floor(z), j, s + 2, seed + 1);
        let col = toneAt(OAK, 0.32 + n * 0.36 + (lap > 0.8 ? -0.28 : 0));
        if (wale) col = v > 0.6 ? GOLD[1 + (Math.floor(z / 3) & 1)] : OAK[0];
        else if (v > 0.76) col = toneAt([0x123038, 0x1f4c54, 0x2f6a6c], 0.3 + n * 0.6 + (lap > 0.8 ? -0.3 : 0));
        if (v < 0.42 && h > 0.6 + v * 0.6) col = h > 0.88 ? BARNACLE[Math.floor(h * 97) % 3] : WEED[h > 0.78 ? 1 : 0];
        for (let k = 0; k < 2; k++) M.set(c + s * (wide - k + (wale ? 1 : 0)), y, z, col);
        if (j === 110) for (let k = 0; k < 3; k++) M.set(c + s * (wide - k), y + 1, z, OAK[3]);
        // A row of gunports, their lids up.
        if (Math.abs(v - 0.63) < 0.045 && z % 18 > 6 && z % 18 < 12 && t < 0.7) for (let k = 0; k < 2; k++) M.set(c + s * (wide - k), y, z, 0x0a0e10);
      }
      // Her deck, inside.
      if (j === 84) for (let x = -wide + 1; x < wide - 1; x++) if (vnoise(x * 0.2, z * 0.2, seed) < 0.72) M.set(c + x, y, z, toneAt(OAK, 0.6 + (Math.floor(x) % 3 === 0 ? -0.24 : 0)));
    }
  }
  const hull = castVoxels(M, S, c, 4, 0);
  const Y = (y) => y - 4;
  const shapes = [
    // Stem, beak, bowsprit.
    path('oak', [[0, 2, 46], [0, 12, 57], [0, 26, 62.6], [0, 42, 64], [0, 52, 63]], 2.6, 2.4), path('gilt', [[0, 40, 63], [0, 45, 71], [0, 52, 76]], 2.6, 1.4),
    path('oak', [[0, 52, 50], [0, 60, 72], [0, 67, 92]], 2.4, 1.5), ...[74, 82].map((z) => hoop('rope', [0, 60.6 + (z - 74) * 0.36, z], 2.7, 0.8, 'z', { hard: true })),
    ...both((s) => [path('gilt', [[s * 9, 47, 58], [s * 4, 45, 66], [0, 45, 71]], 1.3, 0.9, { hard: true }), path('oak', [[s * 12, 53, 50], [s * 20, 54, 56]], 1.5, 1.3), path('rope', [[s * 14, 54, 44], [s * 5, 58, 68], [0, 65, 88]], 0.55, 0.45, { hard: true })]),
    // The lady under it.
    ell('skin', [0, 50, 79], [2.3, 2.9, 2.4]), path('hair', [[0, 52, 78], [0, 50, 74.6], [0, 42, 72]], 2.6, 2.4), ell('gown', [0, 43, 77], [3.7, 4.2, 3.2]), path('gown', [[0, 41, 76.4], [0, 34, 73.6], [0, 25, 68]], 3.7, 2.2),
    path('skin', [[3, 45, 78], [5.4, 46, 82], [3, 50.6, 85.6]], 1.3, 1), path('skin', [[-3, 45, 78], [-5, 40, 79], [-1.4, 38.6, 80.6]], 1.3, 1), ell('lamp', [2.8, 53.4, 86], [1.8, 2.3, 1.8], { hard: true }), slab('bronze', [2.8, 50.9, 86], [2.1, 0.5, 2.1], 0.3), slab('bronze', [2.8, 56, 86], [1.8, 0.5, 1.8], 0.3),
    hoop('gold', [0, 53.2, 78.6], 2.5, 0.6, 'y', { hard: true }),
    // The anchor at her side, on its chain.
    path('iron', [[21, 52, 57], [21, 30, 58]], 1.3, 1.3, { hard: true }), path('iron', [[13, 34, 60], [16, 28.4, 58.6], [21, 26.6, 58], [26, 28.4, 57.4], [29, 34, 56]], 1.7, 1, { hard: true }), slab('oak', [21, 49, 57.2], [1.2, 1.2, 7], 0.5), hoop('iron', [21, 54, 57], 2, 0.7, 'x', { hard: true }),
    ...[0, 1, 2, 3, 4].map((k) => path('weed', [[-16 + k * 2.4, 46, 58 - k * 0.6], [-16.6 + k * 2.4, 34 - (k % 3) * 5, 58 - k * 0.6]], 1, 0.5, { hard: true })),
  ].map((s) => ({ ...s, d: (x, y, z) => s.d(x, y + 4, z), along: s.along && ((x, y, z) => s.along(x, y + 4, z)) }));
  const form = carveForm({
    K: 1, box: [-23, 32, Y(0), Y(70), 42, 94], shapes, blend: 0.9, core: OAK[0], pivot: [0, 0, 0],
    paint(q) {
      const c0 = common(q, seed);
      if (c0) return c0;
      if (q.tag === 'gilt') return toneAt(GOLD, 0.4 + q.ny * 0.3 + (frac(q.z * 0.3) < 0.3 ? -0.2 : 0.1));
      if (q.tag === 'skin') return toneAt([0x7a7060, 0xa89c84, 0xd4c8aa, 0xf0e8d0], 0.6 + q.ny * 0.24 - q.crease * 0.2);
      if (q.tag === 'hair') return toneAt([0x3a2010, 0x6a3c1c, 0x9a6230], 0.5 + q.ny * 0.2 + Math.sin(q.x * 2.4) * 0.24);
      if (q.tag === 'gown') return Math.abs(q.y - 34.6) < 0.8 ? GOLD[3] : toneAt([0x0f3c48, 0x1c6670, 0x38989a, 0x86d4c8], 0.44 + q.ny * 0.2 + Math.sin(q.x * 2.2) * 0.2);
      return oak(q, seed);
    },
  });
  return [...hull, ...cast(form, S)];
}

/** Half the frames of a boat turned over the way, keel up: the ribs she had, a few planks, her lantern still lit and swinging under it. `half`, metres. */
export function buildKeelArch(half, seed = 1) {
  const u = 0.125;
  const U = half / u;
  const r = (k) => (hash3(k, 7, 3, seed) - 0.5) * 2;
  const rib = (s, z, cut = 1) => {
    const pts = [[s * (U + 1), -3, z], [s * (U + 3.4), 14, z], [s * (U + 0.6), 29, z], [s * U * 0.72, 42, z], [s * U * 0.36, 50, z], [0, 54, z]];
    return pts.slice(0, Math.max(3, Math.round(pts.length * cut)));
  };
  const shapes = [
    ...both((s) => [path('frame', rib(s, 0), 2.7, 2.1), path('frame', rib(s, -11, s > 0 ? 1 : 0.68), 2.4, 1.9), path('frame', rib(s, 11, s > 0 ? 0.68 : 1), 2.4, 1.8)]),
    path('frame', [[0, 56.4, -17], [0, 57, 0], [0, 55.6, 17]], 3, 2.6),
    ...both((s) => ell('stone', [s * (U + 3), 0, 0], [6, 3.4, 12])),
  ];
  // Planks across them, on the outside, with their gaps.
  for (const s of [-1, 1]) for (let k = 0; k < 7; k++) {
    if (hash3(k, s + 2, 4, seed) < 0.3) continue;
    const t = 0.24 + k * 0.1;
    const pts = rib(s, 0);
    const f = t * (pts.length - 1);
    const i = Math.min(pts.length - 2, Math.floor(f));
    const p = pts[i].map((v, a) => v + (pts[i + 1][a] - v) * (f - i));
    const lean = Math.atan2(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]);
    const z0 = -13 + hash3(k, s + 2, 5, seed) * 9;
    const z1 = 14 - hash3(k, s + 2, 6, seed) * 10;
    shapes.push(slab('plank', [p[0] + s * 2.6 * Math.cos(lean), p[1] + 2.6 * Math.abs(Math.sin(lean)), (z0 + z1) / 2], [0.8, 2.7, (z1 - z0) / 2], 0.3, { rot: [0, 0, -lean] }));
  }
  // The lantern on its chain, a float or two, a net let down on one side.
  for (let k = 0; k < 5; k++) shapes.push(hoop('iron', [0, 52 - k * 2.4, 0], 1.1, 0.45, k % 2 ? 'x' : 'z', { hard: true }));
  shapes.push(ell('bronze', [0, 39.4, 0], [3.2, 1.6, 3.2], { hard: true }), ell('flame', [0, 34.6, 0], [2.4, 3.4, 2.4], { hard: true }), ell('bronze', [0, 30.4, 0], [3.2, 1.3, 3.2], { hard: true }));
  for (let k = 0; k < 4; k++) shapes.push(path('bronze', [[Math.cos(k * 1.571 + 0.785) * 2.9, 39, Math.sin(k * 1.571 + 0.785) * 2.9], [Math.cos(k * 1.571 + 0.785) * 2.9, 30.6, Math.sin(k * 1.571 + 0.785) * 2.9]], 0.5, 0.5, { hard: true }));
  const side = seed % 2 ? 1 : -1;
  for (let k = 0; k < 6; k++) shapes.push(path('rope', [[side * U * (0.44 + k * 0.08), 48 - k * 2.4, 3], [side * (U * (0.5 + k * 0.08) + r(k)), 30 - k * 1.2, 5]], 0.55, 0.5, { hard: true }));
  for (let k = 0; k < 4; k++) shapes.push(path('rope', [[side * U * 0.44, 44 - k * 4.4, 3.6], [side * U * 0.92, 36 - k * 4, 4.4]], 0.5, 0.5, { hard: true }));
  for (let k = 0; k < 7; k++) {
    const x = r(k + 40) * U * 0.8;
    shapes.push(path('weed', [[x, 46 - Math.abs(x) * 0.2, r(k) * 9], [x + r(k + 9), 38 - Math.abs(x) * 0.2 - hash3(k, 4, 1, seed) * 8, r(k) * 9]], 1, 0.4, { hard: true }));
  }
  const form = carveForm({
    K: 0.95, box: [-(U + 11), U + 11, -1, 62, -19, 19], shapes, blend: 1.3, core: OAK[0],
    paint(q) {
      const c = common(q, seed);
      if (c) return c;
      if (q.tag === 'stone') return worn(q, seed, -0.1, 2);
      const h = hash3(Math.floor(q.x), Math.floor(q.y), Math.floor(q.z), seed);
      if (q.y < 9 && h > 0.6) return h > 0.84 ? BARNACLE[Math.floor(h * 97) % 3] : WEED[1];
      return oak(q, seed, (q.tag === 'plank' ? 0.1 : -0.04) + (frac(q.z * 0.18) < 0.06 ? -0.2 : 0));
    },
  });
  return cast(form, u);
}

/** The jawbones of a whale, stood on end and lashed at the top, a bell hung between them. `half`, metres. */
export function buildJawArch(half, seed = 1) {
  const u = 0.125;
  const U = half / u;
  const BONE = [0x5e5644, 0x8e846a, 0xb8ae90, 0xdcd4b6, 0xf4eed6];
  const jaw = (s) => [[s * (U + 1), -4, 0], [s * (U + 5), 14, 0], [s * (U + 2.6), 32, 0], [s * U * 0.7, 50, 0], [s * U * 0.26, 60, 0], [-s * 3, 65, 0]];
  const shapes = [
    ...both((s) => [
      path('bone', jaw(s), 4.8, 2.1), ell('bone', [s * (U + 2.4), 2, 0], [6, 7, 5.4]), ell('bone', [s * (U + 7.6), 16, 0], [2.6, 7, 2.4]),
      ell('stone', [s * (U + 2), -0.6, 1], [9, 4, 8]), ell('crust', [s * (U + 3), 8, 4.6], [3, 4.4, 1.6]),
    ]),
    ...[0, 1, 2, 3].map((k) => hoop('rope', [0, 58.6 + k * 1.5, 0], 5.2, 0.9, 'y', { sq: 1.6, hard: true })),
    path('rope', [[0, 60, 0], [0, 50, 0]], 0.7, 0.7, { hard: true }),
    ...bellShapes([0, 48.6, 0], 0.92), ell('lamp', [0, 33.4, 0], [1.3, 1.5, 1.3], { hard: true }),
  ];
  for (let k = 0; k < 6; k++) {
    const s = k % 2 ? 1 : -1;
    const x = s * U * (0.3 + (k >> 1) * 0.2);
    shapes.push(path('weed', [[x, 58 - Math.abs(x) * 0.26, 1], [x + 1, 48 - Math.abs(x) * 0.3 - hash3(k, 1, 4, seed) * 9, 2]], 1, 0.4, { hard: true }));
  }
  const form = carveForm({
    K: 0.95, box: [-(U + 14), U + 14, -1, 70, -11, 12], shapes, blend: 2, core: BONE[1],
    paint(q) {
      const c = common(q, seed) || bellPaint(q);
      if (c) return c;
      if (q.tag === 'stone') return worn(q, seed, -0.1, 2);
      const n = grain(q.x * 0.24, q.y * 0.24, q.z * 0.24, seed);
      const h = hash3(Math.floor(q.x), Math.floor(q.y), Math.floor(q.z), seed);
      if (q.y < 12 && h > 0.62) return h > 0.86 ? BARNACLE[2] : WEED[h > 0.74 ? 1 : 0];
      // The cut marks of the sailors who raised it: a wave, a fish, a cross.
      if (q.nz > 0.6 && q.y > 18 && q.y < 46 && Math.abs(Math.sin(q.y * 0.9) * 1.6 - (Math.abs(q.x) - U - 1.4 + Math.max(0, q.y - 32) * 0.55)) < 0.5) return BONE[0];
      return toneAt(BONE, 0.6 + q.ny * 0.2 - q.crease * 0.3 + (n - 0.5) * 0.44);
    },
  });
  return cast(form, u);
}

/* ------------------------------------------------------------ what the fishermen left ------------------------------------------------------------ */

/** Where a storm lamp's light is, metres up. */
export const STORM_Y = 2.72;
/** A ship's lantern on a driftwood post, burning green, a coil of rope and a float at its foot. */
export function buildStormLamp(seed = 1) {
  const r = (k) => (hash3(k, 7, 3, seed) - 0.5) * 2;
  const shapes = [
    path('oak', [[-3, -1, 0], [-2.2 + r(1), 12, r(2)], [-3 + r(3), 25, 0], [-3.4, 33, 0]], 1.7, 1.2), path('oak', [[-3.4, 31, 0], [0.6, 32.4, 0], [4.4, 31.6, 0]], 1, 0.8, { hard: true }), path('oak', [[-2.8, 25, 0], [0.6, 31.4, 0]], 0.7, 0.6, { hard: true }),
    hoop('iron', [3.4, 30.4, 0], 0.9, 0.4, 'z', { hard: true }), ell('bronze', [3.4, 28.6, 0], [2.5, 1.2, 2.5], { hard: true }), ell('flame', [3.4, 25, 0], [1.9, 2.8, 1.9], { hard: true }), ell('bronze', [3.4, 21.6, 0], [2.6, 1, 2.6], { hard: true }),
    ...[0, 1, 2, 3].map((k) => path('bronze', [[3.4 + Math.cos(k * 1.571 + 0.785) * 2.3, 28.4, Math.sin(k * 1.571 + 0.785) * 2.3], [3.4 + Math.cos(k * 1.571 + 0.785) * 2.3, 21.8, Math.sin(k * 1.571 + 0.785) * 2.3]], 0.42, 0.42, { hard: true })),
    ell('stone', [-2.6, 0, 0.4], [4.8, 2.2, 4.2]), hoop('rope', [3, 0.8, 2.4], 2.6, 0.9, 'y', { hard: true }), hoop('rope', [3, 2.2, 2.4], 2.3, 0.8, 'y', { hard: true }),
    ...[0, 1, 2].map((k) => hoop('rope', [-2.6, 15 + k * 1.3, 0], 1.9, 0.6, 'y', { hard: true })),
    ell('crust', [-3.6, 4, 1], [2, 3, 1.8]), path('weed', [[-2, 16, 1.8], [-1.6, 9 + r(5), 2.4]], 1, 0.4, { hard: true }),
  ];
  const form = carveForm({ K: 1.25, box: [-9, 8, -1, 35, -5, 7], shapes, blend: 0.9, core: OAK[0], paint: (q) => common(q, seed) || worn(q, seed, 0, 1) });
  return cast(form, 0.106);
}

/** Lobster pots in a heap, a coil of line, a glass float or two that has a light in it. */
export function buildPots(seed = 1) {
  const S = 34;
  const M = new VoxelModel(S, 24, S);
  const pot = (cx, y0, cz, along) => {
    for (let k = -7; k <= 7; k++) for (let a = 0; a <= 20; a++) {
      const g = (a / 20) * Math.PI;
      const w = Math.cos(g) * 5;
      const h = Math.sin(g) * 6;
      const hoopAt = k % 7 === 0;
      const slat = a % 4 === 0;
      if (!hoopAt && !slat && hash3(k, a, cx, seed) > 0.24) continue;
      const c = hoopAt ? OAK[2] : slat ? OAK[3 + ((k + a) % 5 === 0 ? 1 : 0)] : ROPE[1];
      if (along) M.set(cx + k, y0 + h, cz + w, c);
      else M.set(cx + w, y0 + h, cz + k, c);
    }
    for (let k = -7; k <= 7; k++) for (let w = -5; w <= 5; w++) if (w % 3 === 0 || k % 7 === 0) M.set(along ? cx + k : cx + w, y0, along ? cz + w : cz + k, OAK[1]);
  };
  pot(11, 0, 11, true);
  pot(22, 0, 20, false);
  if (seed % 3) pot(13, 7, 13, false);
  if (seed % 2) pot(10, 0, 24, true);
  for (const [x, z, r, c] of [[25, 8, 3, 0], [28, 13, 2, 1]]) for (let y = 0; y < r * 2 + 1; y++) for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) if (Math.hypot(dx, y - r, dz) <= r + 0.2) M.set(x + dx, y, z + dz, c ? 0x3fd8b0 : 0x46b8f0, y > r);
  for (let k = 0; k < 90; k++) M.set(24 + Math.cos(k * 0.42) * (4.6 - k * 0.01), (k / 24) | 0, 28 + Math.sin(k * 0.42) * (4.6 - k * 0.01), ROPE[(k >> 1) % 3]);
  return castVoxels(M, 0.1, S / 2, 0, S / 2);
}

/** Nets hung to dry along the rock, two poles and a rope, floats down the edge. Its back to -z, 4.4 m wide. */
export function buildNetRack(seed = 1) {
  const W = 40;
  const H = 32;
  const M = new VoxelModel(W, H, 9);
  for (const x of [3, W - 5]) for (let y = 0; y < H; y++) for (let k = 0; k < 4; k++) M.set(x + (k & 1) + Math.sin(y * 0.1 + seed) * 0.7, y, 2 + (k >> 1), toneAt(OAK, 0.4 + hash3(x, y >> 2, k, seed) * 0.4));
  const top = (x) => H - 4 - Math.sin(((x - 4) / (W - 8)) * Math.PI) * 5;
  for (let x = 4; x < W - 4; x++) {
    M.set(x, top(x), 4, ROPE[x % 3]);
    const long = 13 + vnoise(x * 0.16, 2, seed) * 14;
    for (let d = 0; d < long; d++) {
      const z = 4 + Math.sin(x * 0.42 + d * 0.06) * 1.6 + d * 0.05;
      const y = top(x) - d;
      if ((x + d) % 4 === 0 || (x - d + 80) % 4 === 0) M.set(x, y, z, hash3(x, d, 1, seed) > 0.9 ? WEED[2] : ROPE[hash3(x, d, 2, seed) > 0.5 ? 1 : 0]);
      else if (hash3(x, d, 3, seed) > 0.985) M.set(x, y, z, 0xf0a070);
    }
    if (x % 7 === 0) for (let k = 0; k < 8; k++) M.set(x + (k & 1), top(x) - long - (k >> 2), 5 + ((k >> 1) & 1), [0xd8703a, 0x3a9a80, 0xe8dcc0][(x / 7) % 3 | 0]);
  }
  return castVoxels(M, 0.112, W / 2, 0, 3);
}

/** A great iron anchor, fluke down, its chain run out over the stones. 3.6 m. */
export function buildAnchor(seed = 1) {
  const shapes = [
    path('iron', [[-6, 1, 0], [2, 18, 0], [6, 30, 0]], 1.8, 1.4), hoop('iron', [7.2, 33, 0], 2.6, 0.9, 'z', { hard: true }), slab('oak', [5.2, 26.6, 0], [1.6, 1.6, 9], 0.6, { rot: [0, 0, -0.4] }),
    path('iron', [[-14, 13, 0], [-13, 6, 0], [-6, 1, 0], [3, 0.6, 0], [9, 5, 0]], 1.3, 1.5), slab('iron', [-14.4, 13.4, 0], [1.6, 3.6, 3], 0.6, { rot: [0, 0, 0.4] }), slab('iron', [9.6, 6, 0], [1.4, 3.4, 3], 0.6, { rot: [0, 0, -0.7] }),
    ell('stone', [0, -0.4, 0], [15, 2.6, 8]), ell('crust', [-4, 4, 1.6], [3, 3, 1.4]), path('weed', [[4, 22, 1], [5, 12, 2]], 1.2, 0.5, { hard: true }),
  ];
  for (let k = 0; k < 12; k++) shapes.push(hoop('iron', [9 + k * 0.7 + Math.sin(k) * 1.4, Math.max(1.6, 31 - k * 5), 2 + Math.max(0, k - 5) * 2.2], 1.6, 0.6, k % 2 ? 'x' : 'z', { hard: true }));
  const form = carveForm({ K: 1.05, box: [-20, 22, -1, 37, -11, 18], shapes, blend: 0.8, core: IRON[0], paint: (q) => common(q, seed) || worn(q, seed, -0.1, 1) });
  return cast(form, 0.1);
}

/** A candle set afloat on a bit of planking, for somebody. */
export function buildVotive(seed = 1) {
  const M = new VoxelModel(10, 8, 8);
  for (let x = 0; x < 10; x++) for (let z = 1 + (seed % 2); z < 7; z++) if (hash3(x, z, 1, seed) > (x === 0 || x === 9 ? 0.5 : 0.04)) M.set(x, 0, z, toneAt(OAK, 0.4 + hash3(x >> 2, z >> 1, 2, seed) * 0.5));
  const tall = 2 + (seed % 3);
  for (let y = 1; y <= tall; y++) for (let x = 4; x < 7; x++) for (let z = 3; z < 6; z++) if (y < tall || (x + z) % 2 === 0 || x === 5) M.set(x, y, z, WAX[(x + y) % 3]);
  M.set(5, tall + 1, 4, 0xd4fff2, true);
  M.set(5, tall + 2, 4, 0x46f0c0, true);
  if (seed === 2) for (const [x, z] of [[1, 2], [2, 5]]) M.set(x, 1, z, 0xf0a0b0);
  return castVoxels(M, 0.085, 5, 0, 4);
}
