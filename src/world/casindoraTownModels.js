import { VoxelModel, hash3, jitter, shade } from '../engine/voxel.js';
import { bundle } from './models.js';
import { cyl, cone, masonry } from './keepKit.js';

/**
 * Voxel models for the settlements of Casindora that no other kit has: the cyclopes' giant hide huts, their eye
 * totems, roasting spits and bone arches; the fisherfolk's stilt huts, drying racks and rowboats; the mining town's
 * headframe and timber houses; and the iron-barred stair down into the sewers under Falenstine. Everything faces +z.
 */

const S = 0.25;
const J = (c, x, y, z, s = 0, a = 0.05) => jitter(c, a, hash3(x, y, z, s));
const TIMBER = 0x6a4628;
const PLANK = [0x8a6238, 0x7e5832, 0x94693c];
const IRON = 0x3e4046;
const FIRE = 0xffa040;
const plank = (x, y, z) => J(PLANK[(x >> 2) % PLANK.length], x, y, z, 17, 0.05);
const stone = masonry([0x8a857e, 0x7e7a74, 0x948f88], 0x66625d, 91, 5, 3);
const hide = (seed) => (x, y, z) => J([0x8a6a48, 0x7a5c3e, 0x9a7a56][(Math.floor(y / 3) + Math.floor((x + z) / 7)) % 3], x, y, z, seed, 0.07);

/* ------------------------------------------------------------ the cyclopes ------------------------------------------------------------ */

/**
 * A cyclops hut: a ring of piled boulders, a domed roof of stitched hides over bent poles, a doorway tall enough for
 * a giant framed by two great tusks. About 9 units across and 8 high.
 */
export function buildCyclopsHut(seed = 1) {
  const R = 17;
  const m = new VoxelModel(R * 2 + 6, 40, R * 2 + 10);
  const cx = R + 3;
  const cz = R + 3;
  // Boulder wall.
  cyl(m, cx, cz, 0, 8, R, (x, y, z) => J(hash3(x >> 2, y >> 2, z >> 2, seed) > 0.5 ? 0x7a756c : 0x8c867c, x, y, z, seed, 0.1));
  // Hide dome.
  for (let y = 8; y < 34; y++) {
    const t = (y - 8) / 26;
    const r = R * Math.cos(t * Math.PI * 0.5) + 0.6;
    cyl(m, cx, cz, y, y + 1, r, hide(seed));
  }
  // Poles poking out of the crown.
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * Math.PI * 2 + seed;
    m.line(cx, 30, cz, cx + Math.cos(a) * 5, 38, cz + Math.sin(a) * 5, TIMBER, 1);
  }
  // A stitched seam band.
  for (let a = 0; a < Math.PI * 2; a += 0.05) m.set(Math.round(cx + Math.cos(a) * (R - 0.4)), 12, Math.round(cz + Math.sin(a) * (R - 0.4)), 0x4a3424);
  // The doorway, and the dark inside it.
  const front = cz + R;
  for (let y = 0; y < 20; y++) {
    const half = y < 13 ? 5 : 5 - (y - 13) * 0.75;
    for (let x = Math.floor(cx - half); x < Math.ceil(cx + half); x++) for (let z = front - 6; z <= front; z++) if (m.has(x, y, z)) m.set(x, y, z, 0x1a1410);
  }
  // Tusks either side, curving in over the door.
  for (const s of [-1, 1]) {
    let px = cx + s * 8;
    let py = 0;
    let pz = front + 2;
    for (let k = 0; k < 14; k++) {
      const nx = px - s * 0.35;
      const ny = py + 1.6;
      const nz = pz + (k < 7 ? 0.4 : -0.1);
      m.line(px, py, pz, nx, ny, nz, k > 10 ? 0xf6eedc : 0xe8dcc0, 2);
      px = nx;
      py = ny;
      pz = nz;
    }
  }
  return bundle([[m, S, cx, 0, cz]]);
}

/** A totem of stacked stones with one great carved eye that glows, the cyclopes' mark at a camp's heart. */
export function buildEyeTotem(seed = 1) {
  const m = new VoxelModel(16, 52, 16);
  let y = 0;
  for (let k = 0; k < 4; k++) {
    const r = 6 - k * 0.6;
    const h = 9;
    cyl(m, 8, 8, y, y + h, r, (x, yy, z) => J(0x6e6a64, x, yy, z, seed + k, 0.1));
    y += h;
  }
  // The eye on the top stone, facing +z: white, a red iris, a black pupil.
  for (let dy = -4; dy <= 4; dy++) for (let dx = -5; dx <= 5; dx++) {
    const d = (dx * dx) / 25 + (dy * dy) / 16;
    if (d > 1) continue;
    const c = d < 0.12 ? 0x0a0606 : d < 0.42 ? 0xd83a1a : 0xf2ece0;
    m.set(8 + dx, 31 + dy, 14, c, d < 0.42);
  }
  cone(m, 8, 8, y, 8, 4.5, 0.5, 0x5a5650);
  return bundle([[m, S, 8, 0, 8]]);
}

/** A giant's roasting spit: two forked posts, a whole beast on the spit, a fire under it. */
export function buildSpit() {
  const m = new VoxelModel(48, 28, 20);
  for (const x of [4, 42]) {
    m.box(x, 0, 9, x + 2, 18, 11, TIMBER);
    m.line(x + 1, 17, 10, x - 2, 22, 10, TIMBER, 1);
    m.line(x + 1, 17, 10, x + 4, 22, 10, TIMBER, 1);
  }
  m.box(2, 18, 9, 46, 19, 11, 0x5a3a22);
  // The roast: a long browned body.
  m.ellipsoid(24, 18, 10, 13, 5, 5, (x, y, z) => J(hash3(x, y, z, 3) > 0.8 ? 0x5a2a12 : 0x9a4a1e, x, y, z, 5, 0.08));
  // Fire and coals.
  m.ellipsoid(24, 1, 10, 9, 2, 6, (x, y, z) => J(0x2a2420, x, y, z, 8, 0.1));
  for (let k = 0; k < 7; k++) {
    const x = 18 + k * 2;
    m.line(x, 2, 10, x + (k % 2 ? 1 : -1), 6 + (k % 3) * 2, 10, k % 2 ? FIRE : 0xffd060, 2, true);
  }
  return bundle([[m, S, 24, 0, 10]]);
}

/** The rib cage of some huge beast the giants have eaten, set up as an arch. */
export function buildBoneArch(seed = 1) {
  const m = new VoxelModel(40, 40, 30);
  // Spine.
  m.line(4, 30, 15, 36, 30, 15, 0xe0d4b8, 3);
  for (let k = 0; k < 7; k++) {
    const x = 6 + k * 4.4;
    for (const s of [-1, 1]) {
      let px = x;
      let py = 30;
      let pz = 15;
      for (let j = 0; j < 8; j++) {
        const a = (j / 8) * Math.PI * 0.55;
        const nx = x;
        const ny = 30 - Math.sin(a + 0.3) * 30 * (0.8 + hash3(k, s, j, seed) * 0.05);
        const nz = 15 + s * Math.cos(a + 0.3) * 12;
        m.line(px, py, pz, nx, Math.max(0, ny), nz, (k + j) % 3 ? 0xe8dcc0 : 0xd8cca8, 2);
        px = nx;
        py = Math.max(0, ny);
        pz = nz;
      }
    }
  }
  return bundle([[m, S, 20, 0, 15]]);
}

/** A heap of boulders a cyclops sits on, or piles for throwing. */
export function buildBoulders(seed = 1) {
  const m = new VoxelModel(30, 20, 30);
  for (let k = 0; k < 5; k++) {
    const x = 8 + hash3(k, seed, 1) * 14;
    const z = 8 + hash3(k, seed, 2) * 14;
    const r = 4 + hash3(k, seed, 3) * 3;
    m.ellipsoid(x, r * 0.7, z, r, r * 0.8, r, (xx, yy, zz) => J(0x847e74, xx, yy, zz, seed + k, 0.12));
  }
  return bundle([[m, S, 15, 0, 15]]);
}

/* ------------------------------------------------------------ fisherfolk ------------------------------------------------------------ */

/** A fisher's hut on short stilts: plank walls, a steep reed thatch, a door and a lit window. `v` varies it. */
export function buildFishHut(v = 0) {
  const w = 22 + (v % 2) * 4;
  const d = 18;
  const m = new VoxelModel(w + 6, 44, d + 10);
  const x0 = 3;
  const z0 = 3;
  // Stilts and a deck in front.
  for (const [sx, sz] of [[x0, z0], [x0 + w - 2, z0], [x0, z0 + d - 2], [x0 + w - 2, z0 + d - 2], [x0, z0 + d + 4], [x0 + w - 2, z0 + d + 4]]) m.box(sx, 0, sz, sx + 2, 5, sz + 2, TIMBER);
  m.box(x0, 4, z0, x0 + w, 5, z0 + d + 6, plank);
  m.box(x0, 5, z0, x0 + w, 18, z0 + d, (x, y, z) => J(v % 2 ? 0x9a7a52 : 0x8a6a46, x, y, z, 11 + v, 0.06));
  // Door, window and a hanging lantern.
  const cx = Math.floor(x0 + w / 2);
  m.box(cx - 2, 5, z0 + d, cx + 2, 14, z0 + d + 1, 0x4a3020);
  m.box(x0 + 3, 10, z0 + d, x0 + 7, 14, z0 + d + 1, 0xffc070, 2);
  m.box(cx + 3, 14, z0 + d + 1, cx + 5, 16, z0 + d + 3, 0xffd070, 2);
  // Steep thatch, ridge along x.
  for (let k = 0; k < 14; k++) {
    for (let x = x0 - 1; x < x0 + w + 1; x++) {
      for (const z of [z0 - 1 + k, z0 + d - k]) m.set(x, 18 + k, z, J(k % 3 === 0 ? 0xb0985a : 0xc8ae6a, x, k, z, 13, 0.06));
    }
  }
  return bundle([[m, S, (w + 6) / 2, 0, (d + 10) / 2]]);
}

/** A drying rack: two A-frames and a pole hung with split fish, and a net over one end. */
export function buildFishRack() {
  const m = new VoxelModel(32, 20, 12);
  for (const x of [2, 28]) {
    m.line(x, 0, 2, x + 1, 16, 6, TIMBER, 1);
    m.line(x, 0, 10, x + 1, 16, 6, TIMBER, 1);
  }
  m.box(2, 16, 5, 30, 17, 7, TIMBER);
  for (let x = 5; x < 28; x += 3) {
    m.box(x, 10, 6, x + 1, 16, 7, hash3(x, 1, 1, 3) > 0.5 ? 0xc0c8cc : 0xd8b090);
    m.set(x, 9, 6, 0x8a9aa0);
  }
  for (let x = 20; x < 30; x++) for (let y = 4; y < 16; y++) if ((x + y) % 3 === 0) m.set(x, y, 8, 0x8a7a5a);
  return bundle([[m, S, 16, 0, 6]]);
}

/** A rowboat, pulled up or moored: clinker planks, two thwarts and the oars. */
export function buildRowboat(v = 0) {
  const m = new VoxelModel(14, 8, 30);
  for (let z = 0; z < 30; z++) {
    const t = Math.abs(z - 15) / 15;
    const half = Math.max(1, Math.round(6 * Math.sqrt(1 - t * t)));
    for (let y = 0; y < 5; y++) {
      const hw = Math.max(1, half - (y === 0 ? 2 : y === 1 ? 1 : 0));
      for (let x = 7 - hw; x < 7 + hw; x++) {
        const edge = x === 7 - hw || x === 7 + hw - 1 || y === 0 || t > 0.86;
        if (edge) m.set(x, y, z, J(v % 2 ? 0x5a7a8a : 0x8a5a3a, x, y, z, 21, 0.05));
      }
    }
  }
  for (const z of [10, 19]) m.box(3, 3, z, 11, 4, z + 2, plank);
  m.line(2, 4, 8, 12, 4, 24, 0xc8a878, 1);
  return bundle([[m, S, 7, 0, 15]]);
}

/* ------------------------------------------------------------ the mining town ------------------------------------------------------------ */

/** A mine headframe: a timber tower over the shaft with the winding wheel on top and the cage below. */
export function buildHeadframe() {
  const m = new VoxelModel(32, 80, 32);
  // Legs leaning in.
  for (const [x, z] of [[2, 2], [28, 2], [2, 28], [28, 28]]) m.line(x, 0, z, x < 16 ? 10 : 20, 64, z < 16 ? 10 : 20, TIMBER, 2);
  // Cross braces.
  for (const y of [16, 32, 48]) {
    const k = (y / 64) * 8;
    m.box(2 + k, y, 2 + k, 30 - k, y + 1, 4 + k, TIMBER);
    m.box(2 + k, y, 28 - k, 30 - k, y + 1, 30 - k, TIMBER);
    m.box(2 + k, y, 2 + k, 4 + k, y + 1, 30 - k, TIMBER);
    m.box(28 - k, y, 2 + k, 30 - k, y + 1, 30 - k, TIMBER);
  }
  // Head platform and the wheel.
  m.box(8, 64, 8, 24, 66, 24, plank);
  for (let a = 0; a < Math.PI * 2; a += 0.08) {
    m.set(Math.round(16 + Math.cos(a) * 8), Math.round(72 + Math.sin(a) * 7), 16, IRON);
    m.set(Math.round(16 + Math.cos(a) * 8), Math.round(72 + Math.sin(a) * 7), 17, IRON);
  }
  for (let k = 0; k < 4; k++) m.line(16, 72, 16, 16 + Math.cos(k * 0.785) * 8, 72 + Math.sin(k * 0.785) * 7, 16, IRON, 1);
  m.line(16, 66, 16, 16, 79, 16, IRON, 1);
  // The cage, the cable and the shaft collar.
  m.box(12, 0, 12, 20, 3, 20, stone);
  m.box(13, 3, 13, 19, 12, 19, (x, y, z) => ((x + y) % 2 ? IRON : 0x2a2a2e));
  m.box(15, 12, 15, 17, 64, 17, 0x2a2a2e);
  m.box(14, 40, 1, 18, 44, 3, 0xffd070, 2);
  return bundle([[m, S, 16, 0, 16]]);
}

/** A miner's house: a stone ground floor, a timber upper floor jettied out over it, a plank roof. */
export function buildMinerHouse(v = 0) {
  const w = 24 + (v % 3) * 2;
  const d = 18;
  const m = new VoxelModel(w + 8, 48, d + 8);
  const x0 = 4;
  const z0 = 4;
  m.box(x0, 0, z0, x0 + w, 11, z0 + d, stone);
  m.box(x0 - 1, 11, z0 - 1, x0 + w + 1, 22, z0 + d + 1, (x, y, z) => (x % 6 === 0 || y === 11 || y === 21 ? 0x4a3020 : J(v % 2 ? 0xd8c8a0 : 0xc8b890, x, y, z, 5, 0.04)));
  const cx = Math.floor(x0 + w / 2);
  m.box(cx - 2, 0, z0 + d, cx + 2, 9, z0 + d + 1, 0x4a3020);
  for (const wx of [x0 + 3, x0 + w - 7]) m.box(wx, 14, z0 + d + 1, wx + 4, 18, z0 + d + 2, 0xffc070, 2);
  for (let k = 0; k < 11; k++) {
    for (let x = x0 - 2; x < x0 + w + 2; x++) {
      for (const z of [z0 - 2 + k, z0 + d + 1 - k]) m.set(x, 22 + k, z, J(v % 2 ? 0x6a4a3a : 0x5a4a44, x, k, z, 31, 0.05));
    }
  }
  m.box(x0 + 3, 22, z0 + 6, x0 + 6, 36, z0 + 9, stone);
  return bundle([[m, S, (w + 8) / 2, 0, (d + 8) / 2]]);
}

/* ------------------------------------------------------------ Falenstine ------------------------------------------------------------ */

/**
 * The way down into the sewers: a low stone surround on three sides of a stair that drops into the dark, an iron
 * grating swung open on its hinges, a lantern on a post. The open side faces +z; walk down the stair to go in.
 */
export function buildSewerEntrance() {
  const m = new VoxelModel(28, 30, 28);
  // Surround.
  m.box(2, 0, 2, 26, 6, 6, stone);
  m.box(2, 0, 2, 6, 6, 26, stone);
  m.box(22, 0, 2, 26, 6, 26, stone);
  // The stairwell: dark, stepping down into it.
  m.box(6, 0, 6, 22, 1, 26, 0x121214);
  for (let k = 0; k < 5; k++) m.box(7, 0, 22 - k * 3, 21, 1, 25 - k * 3, shade(0x6a6660, 1 - k * 0.15));
  // An arch over the far end with the city's arms on it.
  m.box(4, 6, 2, 24, 18, 6, stone);
  for (let y = 6; y < 15; y++) {
    const half = y < 11 ? 6 : 6 - (y - 11) * 1.4;
    for (let x = Math.floor(14 - half); x < Math.ceil(14 + half); x++) m.set(x, y, 5, 0x0c0c0e);
  }
  m.box(12, 15, 6, 16, 17, 7, 0x1f3a5f);
  m.set(13, 16, 7, 0xe6b73c);
  m.set(14, 16, 7, 0xe6b73c);
  // The grating, swung back against the left wall.
  for (let z = 8; z < 24; z += 2) m.box(6, 6, z, 7, 7, z + 1, IRON);
  for (let y = 6; y < 8; y++) m.box(6, y, 8, 7, y + 1, 24, (x, yy, z) => (z % 3 === 0 ? IRON : null));
  // Lantern post.
  m.box(23, 6, 23, 25, 22, 25, IRON);
  m.box(22, 22, 22, 26, 26, 26, 0xffd070, 2);
  return bundle([[m, S, 14, 0, 14]]);
}

/** The Deep Road runs in through the Gate of Durnhal itself; this is the threshold before its doors, dark flags
 * edged with burning runes, so the way in reads clearly. */
export function buildDeepStair() {
  const m = new VoxelModel(24, 2, 20);
  m.box(2, 0, 0, 22, 1, 15, (x, y, z) => J(z % 3 === 0 ? 0x3a3836 : 0x4a4745, x, y, z, 4, 0.05));
  for (const x of [2, 21]) for (let z = 0; z < 15; z += 3) m.set(x, 1, z, 0x7fe8ff, true);
  return bundle([[m, S, 12, 0, 18]]);
}

/** Every settlement model, each made the first time it is asked for (a tile only builds what stands on it). */
const MAKERS = {
  cyclopsHuts: () => [1, 2, 3].map((s) => buildCyclopsHut(s)),
  eyeTotem: () => buildEyeTotem(1),
  spit: () => buildSpit(),
  boneArch: () => buildBoneArch(1),
  boulders: () => [1, 2].map((s) => buildBoulders(s)),
  fishHuts: () => [0, 1, 2].map((v) => buildFishHut(v)),
  fishRack: () => buildFishRack(),
  rowboats: () => [0, 1].map((v) => buildRowboat(v)),
  headframe: () => buildHeadframe(),
  minerHouses: () => [0, 1, 2].map((v) => buildMinerHouse(v)),
  sewerEntrance: () => buildSewerEntrance(),
  deepStair: () => buildDeepStair(),
};
let cache = null;
export function casindoraTownModels() {
  if (cache) return cache;
  cache = {};
  for (const [key, make] of Object.entries(MAKERS)) {
    let made = null;
    Object.defineProperty(cache, key, { enumerable: true, get: () => (made ||= make()) });
  }
  return cache;
}
