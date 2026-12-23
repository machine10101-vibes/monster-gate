import { VoxelModel, hash3, jitter } from '../engine/voxel.js';
import { bundle } from './models.js';

/**
 * What the crew of Blacktide Cove keep in their three caves, and the frame a ward hangs in. Voxel models, built once
 * and placed by src/world/pirateCove.js.
 */
const VS = 0.125;
const J = (c, x, y, z, s = 0, a = 0.06) => jitter(c, a, hash3(x, y, z, s));
const TIMBER = [0x3a2a1c, 0x46321f, 0x523a25];
const IRON = 0x2c2e34;
const IRON_HI = 0x4a4e58;
const ROPE = 0x7a6846;
const BONE = 0xd8d2c0;
const tim = (x, y, z, s) => TIMBER[Math.floor(hash3(x >> 1, y >> 2, z >> 1, s) * 3)];
// Wreck timber left to the salt: pale enough to stand out against black rock by lamplight.
const BLEACHED = [0x6a5a46, 0x7a6850, 0x8a765a];
const bleached = (x, y, z, s) => BLEACHED[Math.floor(hash3(x >> 1, y >> 2, z >> 1, s) * 3)];

/** A keg on its end: staves, two iron hoops, a bung. `mark` paints the powder mark on its side. */
function keg(M, cx, y0, cz, r, h, seed, mark) {
  for (let y = 0; y < h; y++) {
    const belly = r + Math.sin((y / (h - 1)) * Math.PI) * 1.1;
    const hoop = y === 2 || y === h - 3;
    for (let z = -r - 2; z <= r + 2; z++)
      for (let x = -r - 2; x <= r + 2; x++) {
        const d = Math.hypot(x, z);
        if (d > belly + 0.3) continue;
        const rim = d > belly - 1.2;
        let c = hoop && rim ? IRON : y === h - 1 ? J(0x5a4028, x, y, z, seed) : rim ? J(Math.floor((Math.atan2(z, x) + 4) * 2.2) % 2 ? 0x6a4a2e : 0x74522f, x, y, z, seed) : 0x3a2a1c;
        if (mark && rim && z > 0 && Math.abs(x) < 2.6 && y > h * 0.34 && y < h * 0.72 && (Math.abs(Math.abs(x) - (y - h * 0.34) * 0.9) < 1 || Math.abs(Math.abs(x) - (h * 0.72 - y) * 0.9) < 1)) c = 0xc21f27;
        M.set(cx + x, y0 + y, cz + z, c);
      }
  }
}

/** A stack of powder kegs marked with a red cross, one of them on its side with a length of slow match glowing. */
export function buildPowderKegs(seed = 0) {
  const M = new VoxelModel(40, 26, 34);
  keg(M, 11, 0, 12, 5, 12, seed + 1, true);
  keg(M, 25, 0, 11, 5, 12, seed + 2, true);
  keg(M, 18, 0, 23, 5, 12, seed + 3, seed % 2 === 0);
  keg(M, 18, 12, 14, 5, 12, seed + 4, true);
  // Slow match trailing off the top keg, its end alight.
  M.line(18, 24, 14, 24, 25, 18, ROPE, 1);
  M.set(25, 25, 19, 0xffa040, true);
  M.set(25, 24, 19, 0xff5a1e, true);
  // Loose shot and a powder scoop on the floor.
  for (const [x, z] of [[31, 20], [33, 23], [30, 24], [6, 22]]) for (let dy = 0; dy < 2; dy++) for (let dx = 0; dx < 2; dx++) for (let dz = 0; dz < 2; dz++) M.set(x + dx, dy, z + dz, IRON_HI);
  return bundle([[M, VS, 20, 0, 17]]);
}

/** A hammock slung between two posts, a blanket bundled in it and a sea chest under it. */
export function buildHammock(seed = 0) {
  const L = 44;
  const M = new VoxelModel(L, 24, 16);
  for (const x of [2, L - 4]) {
    for (let y = 0; y < 21; y++) for (let dx = 0; dx < 2; dx++) for (let dz = 0; dz < 2; dz++) M.set(x + dx, y, 7 + dz, tim(x + dx, y, dz, seed + 5));
  }
  const cloth = seed % 2 ? [0x8a2a2e, 0x9a3236] : [0x8a826a, 0x9a9278];
  for (let x = 4; x < L - 4; x++) {
    const t = (x - 4) / (L - 9);
    const sag = 17 - Math.sin(t * Math.PI) * 9;
    const half = Math.round(1 + Math.sin(t * Math.PI) * 4);
    for (let z = -half; z <= half; z++) M.set(x, Math.round(sag + Math.abs(z) * 0.5), 8 + z, J(cloth[(x >> 2) % 2], x, 0, z, seed + 6));
    if (t > 0.3 && t < 0.7) for (let z = -2; z <= 2; z++) M.set(x, Math.round(sag) + 1, 8 + z, J(0x2c2c36, x, 1, z, seed + 7));
  }
  // The sea chest.
  for (let x = 15; x < 27; x++) for (let z = 4; z < 12; z++) for (let y = 0; y < 5; y++) M.set(x, y, z, y === 4 || x === 15 || x === 26 ? IRON : J(0x5a3a22, x, y, z, seed + 8));
  M.set(21, 3, 12, 0xd8a830);
  return bundle([[M, VS, L / 2, 0, 8]]);
}

/** The mess table: planks on two barrels, with bottles, tankards, a spitted fish and a candle. */
export function buildMessTable(seed = 0) {
  const M = new VoxelModel(40, 22, 22);
  keg(M, 8, 0, 11, 4, 9, seed + 9, false);
  keg(M, 31, 0, 11, 4, 9, seed + 10, false);
  for (let x = 1; x < 39; x++) for (let z = 3; z < 19; z++) M.set(x, 9, z, J(z % 5 === 0 ? 0x4a321e : 0x6a4a2c, x, 9, z, seed + 11));
  // Bottles.
  for (const [x, z, c] of [[7, 7, 0x2e6a3a], [12, 14, 0x6a2e2a], [27, 6, 0x2e6a3a], [33, 13, 0x2a3e6a]]) {
    for (let y = 10; y < 14; y++) for (let dx = 0; dx < 2; dx++) for (let dz = 0; dz < 2; dz++) M.set(x + dx, y, z + dz, c);
    M.set(x, 14, z, c);
    M.set(x, 15, z, 0xc8b890);
  }
  // Tankards and a plate of fish.
  for (const [x, z] of [[16, 6], [22, 15], [30, 16]]) for (let y = 10; y < 12; y++) for (let dx = 0; dx < 2; dx++) for (let dz = 0; dz < 2; dz++) M.set(x + dx, y, z + dz, 0x8a8e96);
  for (let x = 17; x < 24; x++) for (let z = 9; z < 12; z++) M.set(x, 10, z, x < 22 ? 0x9aa6b0 : 0x6a7680);
  // The candle.
  for (let y = 10; y < 14; y++) M.set(20, y, 5, 0xe8dcc0);
  M.set(20, 14, 5, 0xffc860, true);
  M.set(20, 15, 5, 0xff8a2a, true);
  // A bench either side.
  for (const z of [0, 20]) for (let x = 5; x < 35; x++) for (let dz = 0; dz < 2; dz++) {
    M.set(x, 5, z + dz, J(0x5a3e26, x, 5, z, seed + 12));
    if (x === 7 || x === 32) for (let y = 0; y < 5; y++) M.set(x, y, z + dz, 0x46321f);
  }
  return bundle([[M, VS, 20, 0, 11]]);
}

/** An iron gibbet cage on a post, with what is left of somebody who crossed the captain. */
export function buildGibbet(seed = 0) {
  const M = new VoxelModel(22, 44, 16);
  for (let y = 0; y < 42; y++) for (let dx = 0; dx < 2; dx++) for (let dz = 0; dz < 2; dz++) M.set(3 + dx, y, 7 + dz, tim(dx, y, dz, seed + 13));
  for (let x = 3; x < 16; x++) for (let dz = 0; dz < 2; dz++) M.set(x, 41, 7 + dz, tim(x, 41, dz, seed + 14));
  M.line(4, 30, 8, 10, 41, 8, 0x46321f, 1);
  for (let y = 36; y < 41; y++) M.set(14, y, 8, y % 2 ? IRON : IRON_HI);
  // The cage: hoops and bars.
  for (let y = 16; y < 36; y++) {
    const r = y > 32 ? 4 - (y - 32) : y < 18 ? 2 + (y - 16) : 4;
    for (let a = 0; a < 16; a++) {
      const ang = (a / 16) * Math.PI * 2;
      const x = Math.round(14 + Math.cos(ang) * r);
      const z = Math.round(8 + Math.sin(ang) * r);
      if (a % 4 === 0 || y === 18 || y === 25 || y === 32) M.set(x, y, z, a % 2 ? IRON : IRON_HI);
    }
  }
  // The bones.
  for (let y = 19; y < 26; y++) M.set(14, y, 8, BONE);
  for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) for (let dy = 0; dy < 3; dy++) M.set(14 + dx, 26 + dy, 8 + dz, dy === 1 && dz === 1 && dx !== 0 ? 0x1a1a1e : BONE);
  for (const s of [-1, 1]) {
    M.line(14, 24, 8, 14 + s * 2, 20, 9, BONE, 1);
    M.set(14 + s, 22, 7, BONE);
  }
  return bundle([[M, VS, 4, 0, 8]]);
}

/**
 * The frame a ward hangs in: two ship's ribs driven into the rock either side of the way, a spar lashed across their
 * heads with chain hanging from it, and a skull nailed up at the middle. `span` is the clear width between the ribs
 * in metres. The curtain and the skull's light are drawn by the den.
 */
export function buildWardFrame(span, seed = 0) {
  const S = 0.2;
  const n = Math.round(span / S);
  const H = 30;
  const M = new VoxelModel(n + 16, H + 15, 12);
  const x0 = 8;
  const x1 = x0 + n;
  for (const [x, dir] of [[x0 - 4, 1], [x1, -1]]) {
    for (let y = 0; y < H + 2; y++) {
      // Each rib leans in a little as it rises, as a ship's frame does.
      const lean = Math.round(((y / H) ** 2) * 3) * dir;
      for (let dx = 0; dx < 4; dx++) for (let dz = 2; dz < 6; dz++) M.set(x + dx + lean, y, dz, y % 9 === 4 ? IRON : bleached(x + dx, y, dz, seed + 15));
    }
    // Barnacles and weed at the foot.
    for (let k = 0; k < 14; k++) M.set(x + Math.floor(hash3(k, 1, 0, seed) * 5), Math.floor(hash3(k, 2, 0, seed) * 6), 1 + Math.floor(hash3(k, 3, 0, seed) * 6), k % 3 ? 0x8a8a78 : 0x2e4a34);
  }
  for (let x = x0 - 6; x < x1 + 6; x++) for (let y = H; y < H + 3; y++) for (let dz = 2; dz < 5; dz++) M.set(x, y, dz, x % 13 === 5 ? ROPE : bleached(x, y, dz, seed + 16));
  // Chain hanging from the spar in loops.
  const loops = Math.max(2, Math.round(n / 14));
  for (let k = 0; k < loops; k++) {
    const a = x0 + (n * k) / loops;
    const b = x0 + (n * (k + 1)) / loops;
    for (let x = Math.round(a); x <= Math.round(b); x++) {
      const t = (x - a) / (b - a || 1);
      M.set(x, Math.round(H - 1 - Math.sin(t * Math.PI) * 4), 3, x % 2 ? IRON : IRON_HI);
    }
  }
  // Gilt knee braces, banded uprights and lantern brackets.
  const cx = Math.round((x0 + x1) / 2);
  const gold = 0xcb9138;
  for (const dir of [-1, 1]) {
    const post = dir < 0 ? x0 : x1;
    for (const y of [3, 11, 18, 25, 30]) {
      const u = post + dir * (2 - Math.round(3 * (y / H) ** 2));
      M.box(u-3,y,1,u+3,y+2,7,IRON);
      M.box(u-2,y,7,u+2,y+1,8,gold);
    }
    M.line(post,22,6,post-dir*8,30,6,0x663728,2);
    M.line(post,23,8,post-dir*8,31,8,gold,1);
    M.line(post,21,5,post-dir*2,21,8,IRON_HI,1);
    for (let j=0;j<10;j++) {
      const u = cx + dir*(5+j);
      M.box(u,31,5,u+1,34+Math.floor(j*.54),7,0x701325);
      M.set(u,34+Math.floor(j*.54),6,gold);
    }
  }
  // Carve the sockets through the ivory mask so both eyes show the ward state.
  const mask = ['...#####...','.#########.','###########','###########','#...###...#','#...###...#','##..###..##','.####.####.','..##...##..','..#######..','..#.#.#.#..'];
  for (let row=0;row<mask.length;row++) for (let j=0;j<11;j++) {
    const x=cx+j-5, y=41-row;
    if (mask[row][j]==='#') M.box(x,y,6,x+1,y+1,10-(Math.abs(j-5)>3?1:0),row>8 ? 0xc9ae82 : BONE);
    else if (row>2 && row<8) M.set(x,y,6,0x120c14);
  }
  for (let dx=-5;dx<=5;dx++) {
    const h = Math.abs(dx)%5 < 2 ? 45 : 43;
    M.box(cx+dx,41,6,cx+dx+1,h,9,gold);
    M.set(cx+dx,41,9,dx%3 ? gold : 0xb71227);
  }
  return bundle([[M, S, x0 + n / 2, 0, 4]]);
}
