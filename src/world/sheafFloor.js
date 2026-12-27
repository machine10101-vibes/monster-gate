import * as THREE from 'three';
import { clamp, hash3 } from '../engine/voxel.js';
import { toonMaterial } from '../engine/materials.js';
import { NOISE_GLSL, SHAPE_GLSL, glslColours } from './denCraft.js';
import { segDist } from '../data/denPlans.js';
import { GRIMTHRESH_DEN as V } from '../data/grimthreshDen.js';

/**
 * What lies underfoot in the cellars of the Last Sheaf, and the barn's loft over their walls: one mesh, drawn by one
 * shader, so a nail is as sharp under the hunter's boots as across the hall. The way down is trodden earth, each threshing
 * floor a round of oak boards in a kerb of field stone, the harvest hall flagged round its rim and boarded inside, with a
 * sun-wheel of pale wood let into the boards where Grimthresh stands. A small sheet tells the shader how far each spot is
 * from the walls and the way, another how much lamplight falls there.
 */

const { w: W, d: D, ox: OX, oz: OZ, floor: FLOOR } = V;
/** How far back from the open ground the barn's loft is dressed, in cells: beyond it the dark takes over. */
export const LOFT_REACH = 11;
/** The loft's frame: a bay is this many strides across (x) and along (z), a timber on each of its edges. */
export const BAY_X = 4;
export const BAY_Z = 6;
/** Where dusk light falls into the hall through the burned barn floor: [dx, dz from the hall's middle, top and foot radius]. */
export const SHAFTS = [[0, -2, 4, 7], [-13, 8, 2, 3.6], [12, 12, 2.4, 4], [9, -14, 1.8, 3]];

/** What a bay of the loft holds: 0 boards, 1 thatch, 2 loose hay, 3 nothing but the dark and a cobweb. */
export function bayKind(bx, bz) {
  const h = hash3(bx, 5, bz, 984);
  return h < 0.44 ? 0 : h < 0.7 ? 1 : h < 0.88 ? 2 : 3;
}

/**
 * How high the loft's deck lies over each wall cell: level across each bay of the frame, at the top of the highest
 * wall under it (so nothing of the wall pokes through), and the wall's own height where there is no loft. Drawn
 * only: heightAt keeps giving the wall under it.
 */
export function sheafDeck(H, loft) {
  const deck = Float32Array.from(H);
  const top = new Map();
  const key = (x, z) => Math.floor(x / BAY_X) * 1000 + Math.floor(z / BAY_Z);
  for (let z = 0; z < D; z++)
    for (let x = 0; x < W; x++) {
      const i = z * W + x;
      if (loft[i]) top.set(key(x, z), Math.max(top.get(key(x, z)) || 0, H[i]));
    }
  for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) if (loft[z * W + x]) deck[z * W + x] = top.get(key(x, z)) + 0.04;
  return deck;
}
/** How many cells each closed cell is from open ground (1 = the wall's own edge; 0 = open, or further than the reach). */
export function sheafLoftDist(open) {
  const dist = new Uint8Array(W * D);
  let ring = [];
  for (let i = 0; i < W * D; i++) if (open[i]) ring.push(i);
  const seen = new Uint8Array(W * D);
  for (const i of ring) seen[i] = 1;
  for (let d = 1; d <= LOFT_REACH && ring.length; d++) {
    const next = [];
    for (const i of ring) {
      const x = i % W;
      const z = (i - x) / W;
      for (let dz = -1; dz <= 1; dz++)
        for (let dx = -1; dx <= 1; dx++) {
          const qx = x + dx;
          const qz = z + dz;
          if (qx < 0 || qz < 0 || qx >= W || qz >= D) continue;
          const q = qz * W + qx;
          if (seen[q]) continue;
          seen[q] = 1;
          dist[q] = d;
          next.push(q);
        }
    }
    ring = next;
  }
  return dist;
}

/* ------------------------------------------------ the ground's shape ------------------------------------------------ */

/**
 * The laid floor and the loft's decks as bare arrays: one flat sheet over every open cell, a deck over every loft cell at
 * its height in `deck`, and boards down each step from one deck to the next. `corner(x, z)` eases the corners that a wall
 * passes. `lay` says what each corner is of: [0, 0, 0] the floor, [1, kind of bay, its luck] a deck, [2, metres along,
 * metres down] a step.
 */
export function sheafGround(ground, loft, deck, corner) {
  const [pos, nor, lay, idx] = [[], [], [], []];
  const quad = (P, n, L) => {
    const b = pos.length / 3;
    /** How far the triangle i, j, k faces along n. */
    const facing = (i, j, k) => {
      const [u, v] = [j, k].map((e) => P[e].map((c, x) => c - P[i][x]));
      return (u[1] * v[2] - u[2] * v[1]) * n[0] + (u[2] * v[0] - u[0] * v[2]) * n[1] + (u[0] * v[1] - u[1] * v[0]) * n[2];
    };
    P.forEach((p, k) => {
      pos.push(...p);
      nor.push(...n);
      lay.push(...L[k]);
    });
    // Eased corners can bend a cell inward: it is cut along the diagonal that leaves both halves facing the right way.
    const back = facing(0, 1, 2) + facing(0, 2, 3) < 0;
    const cuts = [[0, 1, 2, 0, 2, 3], [1, 2, 3, 1, 3, 0]].map((c) => (back ? [c[0], c[2], c[1], c[3], c[5], c[4]] : c));
    const worst = cuts.map((c) => Math.min(facing(c[0], c[1], c[2]), facing(c[3], c[4], c[5])));
    idx.push(...cuts[worst[1] > worst[0] + 1e-6 ? 1 : 0].map((k) => b + k));
  };
  const UP = [0, 1, 0];
  const at = (x, y, z) => {
    const c = corner(x, z);
    return c ? [OX + c[0], y, OZ + c[1]] : [OX + x, y, OZ + z];
  };
  const plain = (x, z) => !corner(x, z) && !corner(x + 1, z) && !corner(x, z + 1) && !corner(x + 1, z + 1);
  const sheet = (x0, z0, x1, z1, y, L) => quad([at(x0, y, z0), at(x0, y, z1), at(x1, y, z1), at(x1, y, z0)], UP, [L, L, L, L]);
  for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) {
    if (!ground[z * W + x]) continue;
    let to = x + 1;
    if (plain(x, z)) while (to < W && ground[z * W + to] && plain(to, z)) to++;
    sheet(x, z, to, z + 1, FLOOR + 0.075, [0, 0, 0]);
    x = to - 1;
  }
  for (let bz = 0; bz * BAY_Z < D; bz++) for (let bx = 0; bx * BAY_X < W; bx++) {
    const L = [1, bayKind(bx, bz), hash3(bx, 6, bz, 984)];
    const cells = [];
    for (let z = bz * BAY_Z; z < Math.min(D, (bz + 1) * BAY_Z); z++) for (let x = bx * BAY_X; x < Math.min(W, (bx + 1) * BAY_X); x++) if (loft[z * W + x]) cells.push([x, z]);
    if (!cells.length) continue;
    const y = deck[cells[0][1] * W + cells[0][0]];
    if (cells.length === BAY_X * BAY_Z && cells.every(([x, z]) => plain(x, z))) sheet(bx * BAY_X, bz * BAY_Z, (bx + 1) * BAY_X, (bz + 1) * BAY_Z, y, L);
    else for (const [x, z] of cells) sheet(x, z, x + 1, z + 1, y, L);
  }
  for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) {
    const t = deck[z * W + x];
    if (!loft[z * W + x]) continue;
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const [qx, qz] = [x + dx, z + dz];
      if (qx < 0 || qz < 0 || qx >= W || qz >= D || !loft[qz * W + qx]) continue;
      const b = deck[qz * W + qx];
      if (t - b < 0.05) continue;
      const A = dx ? [x + (dx > 0), z] : [x, z + (dz > 0)];
      const B = dx ? [A[0], z + 1] : [x + 1, A[1]];
      const u = dx ? z : x;
      quad([at(A[0], t, A[1]), at(B[0], t, B[1]), at(B[0], b, B[1]), at(A[0], b, A[1])], [dx, 0, dz], [[2, u, 0], [2, u + 1, 0], [2, u + 1, t - b], [2, u, t - b]]);
    }
  }
  return { pos, nor, lay, idx };
}

/* ------------------------------------------------ what is drawn on it ------------------------------------------------ */

const f = (v) => v.toFixed(3);
const vec2 = (x, z) => `vec2(${f(x)}, ${f(z)})`;
const local = (p) => vec2(p.x - OX, p.z - OZ);

const DRAWN = `
${glslColours({
    EARTH_LO: 0x2a2016, EARTH_HI: 0x826840, STONE_LO: 0x3f3a34, STONE_HI: 0x7a7266, FLAG_LO: 0x37312c, FLAG_HI: 0x716859, JOINT: 0x1f1914, PLANK_LO: 0x38251a, PLANK_HI: 0x94714a,
    SEAM: 0x160e09, NAIL: 0x2a2522, PALE_LO: 0x94723c, PALE_HI: 0xceab6a, STRAW_LO: 0x93702a, STRAW_HI: 0xeccd70, CHAFF: 0xeedb98, GRAIN_LO: 0x9c7228, GRAIN_HI: 0xe6bf5a,
    LOFT_LO: 0x1c120a, LOFT_HI: 0x68482c, THATCH_LO: 0x3a2a10, THATCH_HI: 0xc6a252, WEB: 0xa8a598, HOLE: 0x080503, CHAR: 0x100b08, ASH: 0x4c4640,
  })}
  /** The grain of a sawn board: x across it, y along. */
  vec3 wood(vec2 p, float luck, vec3 lo, vec3 hi){
    float near_ = clamp(1.6 - aa * 16.0, 0.0, 1.0);
    float bend = vn(vec2(p.x * 2.0 + luck * 9.0, p.y * 0.45)) * 1.5;
    float broad = vn(vec2(p.x * 12.0 + luck * 37.0 + bend, p.y * 0.55 + luck * 5.0)) - 0.5;
    float fine_ = vn(vec2(p.x * 58.0 + luck * 71.0, p.y * 1.9)) - 0.5;
    return mix(lo, hi, clamp(0.2 + luck * 0.5 + (broad * 0.6 + fine_ * 0.42) * near_, 0.0, 1.0)); }
  /** Sawn boards running along y, butted end to end, nailed at both ends. */
  vec3 boards(vec2 p, float wide, float long_, float seed, vec3 lo, vec3 hi, out float seam, out float luck){
    float row = floor(p.x / wide);
    float x = p.x - row * wide;
    float al = p.y / long_ + h21(vec2(row, seed)) * 3.0;
    float part_ = floor(al);
    float y = (al - part_) * long_;
    luck = h21(vec2(row + seed * 3.1, part_));
    vec3 c = wood(vec2(x + row * 0.37, p.y), luck, lo, hi);
    // A knot in some, the grain parting round it.
    vec2 k = vec2(x - wide * (0.25 + 0.5 * h21(vec2(part_, row + 7.0))), y - long_ * (0.2 + 0.6 * h21(vec2(part_ + 3.0, row))));
    float r = length(k * vec2(1.0, 0.5)) + (h21(vec2(row, part_ + 9.0)) > 0.45 ? 9.0 : 0.0);
    c = mix(c, lo * 0.75, within(r - 0.024) * 0.9 + (line(r, 0.042, 0.005) + line(r, 0.064, 0.005)) * 0.4);
    float ends = min(y, long_ - y);
    float side = min(x, wide - x);
    c *= 1.0 + 0.2 * within(x - 0.034) - 0.2 * within(wide - x - 0.03) - 0.14 * within(ends - 0.03);
    float nail = length(vec2(abs(x - wide * 0.5) - wide * 0.27, ends - 0.13));
    c = mix(c, c * 0.45, within(nail - 0.031));
    c = mix(c, NAIL * 1.7, within(nail - 0.02));
    seam = within(min(side, ends) - 0.011);
    return mix(c, SEAM, seam); }
  /** Field stone: edge is how many metres inside its joint, lit the side of it that takes the light. */
  vec3 stone(vec2 p, float luck, float edge, float lit){
    float grit = vn(p * 2.1 + luck * 30.0) * 0.5 + vn(p * 7.0 + luck * 11.0) * 0.3 + vn(p * 25.0) * 0.2;
    vec3 c = mix(FLAG_LO, FLAG_HI, clamp(0.14 + luck * 0.6 + (grit - 0.5) * 0.85, 0.0, 1.0));
    c *= 1.0 + 0.2 * within(edge - 0.075) * lit;
    // Some have split across.
    float turn_ = luck * 40.0;
    float split = dot(p, vec2(cos(turn_), sin(turn_)));
    split = abs(fract(split * 0.45 + luck * 7.0 + (vn(p * 3.1) - 0.5) * 0.22 + (vn(p * 11.0) - 0.5) * 0.05) - 0.5) / 0.45;
    c = mix(c, JOINT, within(split - 0.012) * step(0.7, luck) * 0.85);
    return mix(c, mix(JOINT, EARTH_LO, vn(p * 5.0)), within(edge - 0.028)); }
  /** Metres inside a stone with worn corners, in its own corner frame. */
  float worn(vec2 s, vec2 size, float round_){ vec2 q = abs(s - size * 0.5) - size * 0.5 + round_; return round_ - length(max(q, 0.0)) - min(max(q.x, q.y), 0.0); }
  vec3 flags(vec2 p){
    float row = floor(p.y / 1.3);
    float lx = p.x + mod(row, 2.0) * 0.85 + h21(vec2(row, 2.0)) * 0.5;
    float id = floor(lx / 1.7);
    vec2 s = vec2(lx - id * 1.7, p.y - row * 1.3);
    float luck = h21(vec2(id, row) + 4.0);
    float edge = worn(s, vec2(1.7, 1.3), 0.17) + (vn(p * 4.5) - 0.5) * 0.05 + (vn(p * 15.0) - 0.5) * 0.02;
    return stone(p, luck, edge, s.x / 1.7 + s.y / 1.3 < 1.0 ? 1.0 : -0.8); }
  /** A ring of kerb stones of radius r and half width h. */
  vec3 kerb(vec2 p, float a, float d, float r, float h, float seed){
    float n = floor(r * 6.2832 / 0.95);
    float t = (a / 6.2832 + 0.5) * n;
    float id = floor(t);
    vec2 s = vec2((t - id) * 0.95, d - r + h);
    float edge = worn(s, vec2(0.95, h * 2.0), 0.13) + (vn(p * 6.0) - 0.5) * 0.045;
    return stone(p, h21(vec2(id, seed)), edge, s.y > h ? -0.7 : 1.0); }
  /** Stalks of straw lying every way, one to a patch: how much of one is here, and its shade. */
  void stalks(inout vec3 c, vec2 p, float size, float few, float seed){
    vec2 q = turned(seed) * p / size + seed * 3.7;
    vec2 i = floor(q);
    if (h21(i + seed) > few) return;
    float a = h21(i + 3.1 + seed) * 6.2832;
    vec2 s = turned(a) * ((fract(q) - 0.5) * size);
    float luck = h21(i + 8.3);
    s.y += (s.x * s.x - 0.006) * (luck - 0.5) * 0.55 / size;
    float long_ = size * (0.24 + 0.22 * h21(i + 5.9));
    float w = 0.006 + 0.005 * luck;
    float thin = min(1.0, 2.0 * w / aa);
    c *= 1.0 - 0.45 * within(max(abs(s.x) - long_, abs(s.y - 0.014) - w)) * thin;
    float on = within(max(abs(s.x) - long_, abs(s.y) - w)) * thin;
    c = mix(c, mix(STRAW_LO, STRAW_HI, clamp(luck * 0.8 + 0.2 - s.y / w * 0.18, 0.0, 1.0)), on); }
  /** An ear of wheat let into the wood: u across it, t along from its foot, l long. */
  float wheat(vec2 q, float l){
    float stem = max(abs(q.x) - 0.022, max(-q.y, q.y - l));
    float t = q.y - l * 0.42;
    float n = floor(t / 0.2);
    vec2 g = vec2(abs(q.x) - 0.105, t - (n + 0.5) * 0.2);
    g = turned(-0.55) * g;
    float grain_ = length(g * vec2(1.0, 0.42)) - 0.047;
    if (t < 0.0 || t > l * 0.58) grain_ = 9.0;
    float tip = length((q - vec2(0.0, l + 0.08)) * vec2(1.0, 0.42)) - 0.045;
    return min(min(stem, grain_), tip); }

  vec3 floorOf(vec2 p, float wall, float way, out vec3 glow){
    glow = vec3(0.0);
    vec3 c = vec3(0.0);
    float seam = 0.0;
    float luck = 0.0;
    float straw = 0.1;
    float chaff = 0.0;
    float fray = (vn(p * 2.3) - 0.5) * 0.7 + (vn(p * 7.0) - 0.5) * 0.25;
    float hall = within(length((p - HALL) * vec2(1.0, 1.05)) - HALL_R + 0.5 + fray);
    float entry = within(max(abs(p.x - 45.5) - 6.5, 165.0 - p.y + fray));
    // The way down: trodden earth, paler where the carts went, stones and their ruts worn into it.
    if (hall < 1.0 && entry < 1.0) {
      float clod = vn(p * 0.42) * 0.5 + vn(p * 1.8) * 0.28 + vn(p * 6.5) * 0.14 + vn(p * 27.0) * 0.08;
      float trail = clamp(1.0 - way / 2.8, 0.0, 1.0);
      c = mix(EARTH_LO, EARTH_HI, clamp(0.05 + clod * 0.6 + trail * 0.34, 0.0, 1.0));
      vec2 s = plates(p * 2.3);
      float in_ = s.x / 2.3 - 0.075 - fract(s.y * 91.0) * 0.05;
      float some = step(0.8, s.y) * within(-in_);
      c = mix(c, c * 0.7, step(0.8, s.y) * within(-in_ - 0.022));
      c = mix(c, mix(STONE_LO, STONE_HI, clamp(fract(s.y * 57.0) * 0.6 + vn(p * 11.0) * 0.4 + 0.1 * step(0.05, in_), 0.0, 1.0)), some);
      float rut = way - 1.15 - (vn(p * 0.35 + 9.0) - 0.5) * 0.35 + (vn(p * 5.0) - 0.5) * 0.09;
      float soft = smoothstep(0.3, 0.62, vn(p * 0.6 + 4.0)) * (0.75 + 0.5 * vn(p * vec2(9.0, 9.0)));
      c *= 1.0 + soft * (0.24 * smoothstep(0.13, 0.02, abs(rut - 0.2)) + 0.1 * smoothstep(0.13, 0.02, abs(rut + 0.2)) - 0.34 * smoothstep(0.17, 0.03, abs(rut)));
      straw = 0.16 + trail * 0.26 + (vn(p * 0.22) - 0.5) * 0.24;
    }
    if (entry > 0.0) {
      c = mix(c, flags(p), entry);
      straw = mix(straw, 0.1, entry);
    }
    // The threshing floors: oak boards in a kerb, grain and chaff left where the flails fell.
    for (int k = 0; k < 3; k++) {
      vec3 h = k == 0 ? HOLLOW0 : k == 1 ? HOLLOW1 : HOLLOW2;
      vec2 q = p - h.xy;
      float d = length(q);
      if (d > h.z - 1.2) continue;
      vec3 b = boards(k == 1 ? p : p.yx, 0.46, 2.9, 960.0 + float(k), PLANK_LO, PLANK_HI, seam, luck);
      b *= 1.0 + 0.2 * smoothstep(h.z, 0.0, d);
      float heap = vn(p * 0.6 + 21.0 * float(k + 1)) + (vn(p * 9.0) - 0.5) * 0.12 + (vn(p * 31.0) - 0.5) * 0.12;
      b *= 1.0 - 0.35 * smoothstep(0.7, 0.76, heap);
      b = mix(b, mix(GRAIN_LO, GRAIN_HI, clamp(vn(p * 36.0) * 0.9 + (heap - 0.74) * 2.0, 0.0, 1.0)), within((0.755 - heap) * 0.5));
      b = mix(kerb(p, atan(q.y, q.x), d, h.z - 2.15, 0.36, 957.0 + float(k)), b, within(d - h.z + 2.5));
      float on = within(d - h.z + 1.8);
      c = mix(c, b, on);
      straw = mix(straw, 0.1, on);
      chaff = 0.35 * on * smoothstep(h.z, h.z * 0.3, d);
    }
    if (hall > 0.0) {
      vec2 q = p - NEST;
      float d = length(q);
      float a = atan(q.y, q.x);
      vec3 b;
      float few = 0.12;
      if (d > RING - 0.32) {
        b = flags(p);
        b = mix(b, kerb(p, a, d, RING, 0.36, 955.0), within(d - RING - 0.37));
      } else {
        b = boards(p, 0.5, 3.4, 954.0, PLANK_LO, PLANK_HI, seam, luck);
        b *= 1.0 + 0.1 * within(d - 12.0);
        // Two hoops of bog oak round the wheel, pinned with pale pegs.
        for (int k = 0; k < 2; k++) {
          float r = k == 0 ? 12.0 : 18.0;
          float hoop = within(abs(d - r) - 0.17);
          if (hoop > 0.0) {
            vec3 w = wood(vec2(d, a * r), 0.2, SEAM * 1.2, PLANK_LO);
            w = mix(w, PALE_HI, within(length(vec2(ray(a, d, r * 2.0, 0.0), d - r)) - 0.045));
            b = mix(b, w, hoop);
            b *= 1.0 - 0.5 * line(abs(d - r), 0.17, 0.016);
            seam *= 1.0 - hoop;
          }
        }
        few = 0.06;
        chaff = 0.06;
      }
      // The sun-wheel: a hub, twelve spokes and a rim of pale wood, an ear of wheat between each two spokes.
      if (d < 6.3) {
        float cell = floor((a / 6.2832 + 0.5) * 12.0);
        vec3 w = wood(vec2(ray(a, d, 12.0, 0.5), d), h21(vec2(cell, 3.0)), SEAM * 1.3, PLANK_LO * 1.35);
        float u = ray(a, d, 12.0, 0.5);
        float ear_ = wheat(vec2(u, d - 1.75), 2.9);
        w = mix(w, SEAM, within(ear_ - 0.016));
        w = mix(w, mix(PALE_LO, PALE_HI, 0.45 + 0.5 * step(0.0, u)), within(ear_));
        float v = ray(a, d, 12.0, 0.0);
        float spoke = max(abs(v) - (0.24 - d * 0.012), max(1.1 - d, d - 5.4));
        w = mix(w, SEAM, within(spoke - 0.025));
        w = mix(w, wood(vec2(v, d), h21(vec2(floor((a / 6.2832 + 0.5) * 12.0 + 0.5), 5.0)) * 0.5 + 0.3, PALE_LO, PALE_HI) * (v > 0.0 ? 1.06 : 0.94), within(spoke));
        float felloe = ray(a, d, 12.0, 0.25);
        vec3 rim = wood(vec2(d, a * 5.6), h21(vec2(floor((a / 6.2832 + 0.5) * 12.0 + 0.25), 8.0)) * 0.6 + 0.2, PALE_LO, PALE_HI);
        rim *= 1.0 + 0.16 * within(abs(d - 5.88) - 0.05) - 0.16 * within(abs(d - 5.36) - 0.05);
        rim = mix(rim, SEAM, within(abs(felloe) - 0.012));
        rim = mix(rim, PLANK_LO * 0.7, within(length(vec2(abs(felloe) - 0.2, d - 5.62)) - 0.045));
        w = mix(w, SEAM, within(abs(d - 5.62) - 0.36));
        w = mix(w, rim, within(abs(d - 5.62) - 0.33));
        // The hub: a turned boss with a twelve-petalled sun in it.
        vec3 hub = wood(vec2(d * 2.0, a * 3.0), 0.55, PALE_LO, PALE_HI);
        hub *= 1.0 + 0.2 * sin(d * 26.0) * smoothstep(0.8, 1.0, d);
        float petal = max(abs(ray(a, d, 12.0, 0.5)) - 0.16 * sin(clamp(d / 0.92, 0.0, 1.0) * 3.1416), d - 0.9);
        hub = mix(hub, mix(PLANK_LO, SEAM, 0.4), within(d - 0.94));
        hub = mix(hub, PALE_HI, within(petal));
        hub = mix(hub, PLANK_LO, within(d - 0.24));
        hub = mix(hub, PALE_HI, within(d - 0.19));
        w = mix(w, SEAM, within(d - 1.36));
        w = mix(w, hub, within(d - 1.32));
        float on = within(d - 6.12);
        b = mix(b, SEAM, within(d - 6.2));
        b = mix(b, w, on);
        few *= 1.0 - 0.6 * on;
        seam *= 1.0 - on;
      }
      c = mix(c, b, hall);
      straw = mix(straw, few, hall);
    }
    // Straw and chaff trodden in, thicker where feet push it: along the walls.
    straw += 0.22 * smoothstep(1.6, 0.4, wall) * vn(p * 0.7);
    stalks(c, p, 0.52, straw, 0.4);
    stalks(c, p, 0.38, straw * 0.9, 1.1);
    stalks(c, p, 0.27, straw * 0.8, 2.3);
    vec2 fleck = fract(p * 9.0) - 0.5;
    float which = h21(floor(p * 9.0));
    c = mix(c, CHAFF * (0.75 + 0.3 * which), within((length(turned(which * 6.0) * (fleck - (which - 0.5) * 0.4) * vec2(1.0, 2.2)) - 0.13) / 9.0) * step(which, chaff * 0.3 + 0.012) * min(1.0, 0.03 / aa));
    // Scorched round the pit, fire still alive between the boards.
    float pd = length(p - PIT);
    if (pd < 11.0) {
      float sc = clamp(1.0 - (pd - 3.2) / 6.8, 0.0, 1.0) * (0.62 + vn(p * 0.8) * 0.5 + (vn(p * 3.4) - 0.5) * 0.4);
      vec3 burnt = mix(c * 0.2, CHAR, 0.4);
      burnt = mix(burnt, ASH * (0.6 + 0.5 * vn(p * 9.0)), smoothstep(0.55, 0.8, vn(p * 1.6 + 3.0)) * smoothstep(7.0, 4.0, pd) * 0.75);
      vec2 s = plates(p * vec2(5.0, 2.6));
      burnt = mix(burnt, vec3(0.01), smoothstep(0.1, 0.03, s.x) * smoothstep(0.5, 0.9, sc) * 0.8);
      c = mix(c, burnt, smoothstep(0.12, 0.62, sc) * 0.96);
      float alive = smoothstep(0.45, 0.95, sc) * smoothstep(0.42, 0.62, vn(p * 1.1 + 12.0));
      glow += vec3(1.0, 0.27, 0.03) * alive * (seam * 0.9 + smoothstep(0.07, 0.01, s.x) * 0.55);
      vec2 g = fract(p * 5.0) - 0.5;
      float spark = h21(floor(p * 5.0) + 6.0);
      glow += vec3(1.0, 0.4, 0.07) * smoothstep(0.17, 0.05, length(g - (vec2(fract(spark * 31.0), fract(spark * 57.0)) - 0.5) * 0.5)) * step(1.0 - sc * 0.07, spark);
    }
    // Paler where the dusk falls through the roof.
    for (int k = 0; k < 4; k++) {
      vec3 s = k == 0 ? SHAFT0 : k == 1 ? SHAFT1 : k == 2 ? SHAFT2 : SHAFT3;
      float t = max(0.0, 1.0 - length(p - s.xy) / s.z);
      c += (vec3(1.0, 0.89, 0.67) - c) * vec3(0.2, 0.17, 0.11) * t * (1.0 - smoothstep(9.0, 3.0, pd));
    }
    return c * (0.6 + 0.4 * smoothstep(0.0, 1.7, wall)); }

  vec3 loftOf(vec2 p, vec3 lay, float d){
    float seam; float luck;
    float k = 0.3 + 0.7 * pow(clamp(1.0 - (d - 1.0) / 10.0, 0.0, 1.0), 1.5);
    // The step down to a lower bay, boarded upright.
    if (lay.x > 1.5) return boards(lay.yz, 0.4, 5.0, 41.0, LOFT_LO, LOFT_HI, seam, luck) * k * (0.92 - 0.3 * smoothstep(0.0, 3.0, lay.z));
    vec2 q = mod(p, vec2(${f(BAY_X)}, ${f(BAY_Z)}));
    vec3 c;
    float straw = 0.16;
    if (lay.y < 0.5) {
      // Loft boards, laid along or across the bay, the odd one gone.
      vec2 b = lay.z > 0.5 ? p : p.yx;
      c = boards(b, 0.5, 2.7, floor(lay.z * 40.0), LOFT_LO, LOFT_HI, seam, luck);
      float gone = step(luck, 0.08);
      c = mix(c, HOLE, gone * (1.0 - 0.5 * within(fract(b.x / 0.5) * 0.5 - 0.05)));
      straw *= 1.0 - gone;
    } else if (lay.y < 1.5) {
      // Thatch laid in courses, the butts of each lit, its shadow on the next.
      float ragged = (vn(vec2(p.x * 13.0, floor(q.y / 0.67) + lay.z * 9.0)) - 0.5) * 0.2 + (vn(vec2(p.x * 41.0, 3.0)) - 0.5) * 0.09;
      float y = q.y + ragged;
      float course = floor(y / 0.67);
      float up = y / 0.67 - course;
      float reed = vn(vec2(p.x * 52.0 + course * 17.0, y * 1.6)) * 0.62 + vn(vec2(p.x * 17.0 + course * 5.0, y * 0.9)) * 0.38;
      c = mix(THATCH_LO, THATCH_HI, clamp(0.12 + up * 0.55 + (reed - 0.5) * 0.95, 0.0, 1.0));
      c *= 0.42 + 0.58 * smoothstep(0.0, 0.2, up);
      float rot = vn(p * 0.9 + lay.z * 30.0) + (vn(p * vec2(11.0, 3.0)) - 0.5) * 0.22;
      c = mix(c, HOLE, smoothstep(0.78, 0.83, rot));
      c *= 1.0 - 0.45 * smoothstep(0.66, 0.78, rot);
      straw = 0.05;
    } else if (lay.y < 2.5) {
      // Loose hay over the boards.
      c = boards(p, 0.5, 2.7, floor(lay.z * 40.0), LOFT_LO, LOFT_HI, seam, luck) * 0.8;
      float deep = vn(p * 0.55 + lay.z * 20.0) + (vn(p * 6.0) - 0.5) * 0.2;
      vec2 h = p + vec2(vn(p * 1.7), vn(p * 1.7 + 9.0)) * 1.2;
      float strand = vn(vec2(h.x * 6.0, h.y * 34.0)) * 0.5 + vn(vec2(h.x * 31.0, h.y * 7.0)) * 0.5;
      c = mix(c, mix(THATCH_LO, THATCH_HI, clamp(0.25 + (strand - 0.5) * 1.5 + deep * 0.35, 0.0, 1.0)), smoothstep(0.3, 0.42, deep));
      straw = 0.4;
    } else {
      // Open to the dark below, a cobweb spun out of one corner.
      vec2 w = q - vec2(0.36, 0.52);
      c = HOLE + LOFT_HI * 0.22 * within(abs(fract(q.y / 1.5 + 0.2) - 0.5) * 1.5 - 0.17) * (0.5 + 0.7 * vn(vec2(q.x * 1.2, q.y * 14.0)));
      float r = length(w);
      float t = atan(w.y, w.x) / 1.5708 * 6.0;
      float mid_ = fract(t) - 0.5;
      float thread = min(1.0, 0.012 / aa);
      float strand = within((0.5 - abs(mid_)) * r * 0.26 - 0.005);
      float hoop = r * (1.0 + 0.3 * (0.25 - mid_ * mid_)) / 0.36;
      hoop = within(abs(fract(hoop) - 0.5) * 0.36 - 0.0045);
      float tear = smoothstep(0.75, 0.6, vn(p * 1.3 + 5.0));
      c = mix(c, WEB, max(strand, hoop) * thread * tear * step(r, 2.8 + 0.3 * sin(t * 3.0)) * 0.6);
      straw = 0.0;
    }
    stalks(c, p, 0.5, straw, 0.7);
    stalks(c, p, 0.36, straw, 1.9);
    // Darker under the timbers.
    vec2 e = min(q, vec2(${f(BAY_X)}, ${f(BAY_Z)}) - q);
    return c * k * (0.62 + 0.38 * smoothstep(0.15, 0.7, min(e.x, e.y))); }`;

/* ------------------------------------------------ the mesh ------------------------------------------------ */

/** Texels to the metre of the sheet of distances, and how many metres full strength stands for. */
const PX = 3;
const FAR = { wall: 2.5, way: 4, loft: LOFT_REACH + 1 };

function texture(data, w, h) {
  const t = new THREE.DataTexture(data, w, h);
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
}

/** How far each spot is from the walls' own line, from the middle of the way, and (over the loft) from the open ground. */
function reachSheet(ground, loft, runs) {
  const [w, h] = [W * PX + 1, D * PX + 1];
  const data = new Uint8Array(w * h * 4);
  const wall = new Float32Array(w * h).fill(FAR.wall);
  for (const { a, b } of runs) {
    const [x0, x1, z0, z1] = [Math.min(a[0], b[0]), Math.max(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[1], b[1])].map((v, k) => Math.round((v + (k % 2 ? FAR.wall : -FAR.wall)) * PX));
    for (let z = Math.max(0, z0); z <= Math.min(h - 1, z1); z++) for (let x = Math.max(0, x0); x <= Math.min(w - 1, x1); x++) wall[z * w + x] = Math.min(wall[z * w + x], segDist(x / PX, z / PX, a[0], a[1], b[0], b[1]));
  }
  const deep = (x, z) => {
    const [cx, cz] = [clamp(x, 0, W - 1), clamp(z, 0, D - 1)];
    return loft[cz * W + cx] || (ground[cz * W + cx] ? 0 : FAR.loft);
  };
  for (let z = 0; z < h; z++) for (let x = 0; x < w; x++) {
    const [px, pz] = [x / PX, z / PX];
    const o = (z * w + x) * 4;
    let way = FAR.way;
    for (let k = 0; k < V.path.length - 1; k++) way = Math.min(way, segDist(px, pz, ...V.path[k], ...V.path[k + 1]));
    const [cx, cz] = [Math.floor(px - 0.5), Math.floor(pz - 0.5)];
    const [u, v] = [px - 0.5 - cx, pz - 0.5 - cz];
    const back = (deep(cx, cz) * (1 - u) + deep(cx + 1, cz) * u) * (1 - v) + (deep(cx, cz + 1) * (1 - u) + deep(cx + 1, cz + 1) * u) * v;
    data[o] = Math.round((wall[z * w + x] / FAR.wall) * 255);
    data[o + 1] = Math.round((way / FAR.way) * 255);
    data[o + 2] = Math.round((back / FAR.loft) * 255);
    data[o + 3] = 255;
  }
  return texture(data, w, h);
}

/** The lamplight on the floor, two texels to the metre: each lamp a soft round of its own colour. */
function lampSheet(pools) {
  const [w, h] = [W * 2, D * 2];
  const sum = new Float32Array(w * h * 3);
  for (const q of pools) {
    const [x, z, r] = [(q.x - OX) * 2, (q.z - OZ) * 2, q.r * 2];
    const c = new THREE.Color(q.color);
    for (let j = Math.max(0, Math.floor(z - r)); j < Math.min(h, z + r); j++) for (let i = Math.max(0, Math.floor(x - r)); i < Math.min(w, x + r); i++) {
      const t = Math.hypot(i + 0.5 - x, j + 0.5 - z) / r;
      if (t >= 1) continue;
      const k = q.k * (t < 0.35 ? 1 - (t / 0.35) * 0.5 : 0.5 * (1 - (t - 0.35) / 0.65));
      const o = (j * w + i) * 3;
      sum[o] += c.r * k;
      sum[o + 1] += c.g * k;
      sum[o + 2] += c.b * k;
    }
  }
  const data = new Uint8Array(w * h * 4).fill(255);
  for (let k = 0; k < w * h; k++) for (let i = 0; i < 3; i++) data[k * 4 + i] = Math.min(255, Math.round(sum[k * 3 + i] * 255));
  return texture(data, w, h);
}

/** The floor and the loft, ready to stand in the den: { mesh, flicker }. `runs` is every stretch of wall, [x, z] in the den's own cells. */
export function laySheafFloor({ ground, loft, deck, corner, runs, pools }) {
  const g = sheafGround(ground, loft, deck, corner);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(g.pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(g.nor, 3));
  geo.setAttribute('aLay', new THREE.Float32BufferAttribute(g.lay, 3));
  geo.setIndex(g.idx);
  geo.computeBoundingSphere();
  const flicker = { value: 1 };
  const uniforms = { uReach: { value: reachSheet(ground, loft, runs) }, uLamps: { value: lampSheet(pools) }, uFlicker: flicker };
  const mat = toonMaterial();
  mat.polygonOffset = true;
  mat.polygonOffsetFactor = -3;
  mat.polygonOffsetUnits = -3;
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 aLay;\nvarying vec3 vLay;\nvarying vec2 vFloor;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvLay = aLay;\nvFloor = position.xz - ${vec2(OX, OZ)};`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vLay; varying vec2 vFloor; uniform sampler2D uReach; uniform sampler2D uLamps; uniform float uFlicker;
        #define HALL ${local(V.hall)}
        #define HALL_R ${f(V.hall.r)}
        #define NEST ${local(V.nest)}
        #define RING ${f(V.ring.r)}
        #define PIT ${local(V.pit)}
        ${V.hollows.map(([x, z, r], k) => `#define HOLLOW${k} vec3(${f(x)}, ${f(z)}, ${f(r)})`).join('\n')}
        ${SHAFTS.map(([dx, dz, , r], k) => `#define SHAFT${k} vec3(${f(V.hall.x - OX + dx + 1.2)}, ${f(V.hall.z - OZ + dz)}, ${f(r * 1.15)})`).join('\n')}
        ${NOISE_GLSL}
        ${SHAPE_GLSL}
        ${DRAWN}`)
      .replace('#include <map_fragment>', `
        vec2 spot = vLay.x > 1.5 ? vLay.yz : vFloor;
        aa = max(max(length(dFdx(spot)), length(dFdy(spot))), 1e-4) * 0.8;
        vec3 reach = texture2D(uReach, (vFloor * ${f(PX)} + 0.5) / ${vec2(W * PX + 1, D * PX + 1)}).rgb * vec3(${f(FAR.wall)}, ${f(FAR.way)}, ${f(FAR.loft)});
        vec3 lamp_ = texture2D(uLamps, vFloor / ${vec2(W, D)}).rgb;
        vec3 floorGlow = vec3(0.0);
        vec3 drawn = vLay.x < 0.5 ? floorOf(vFloor, reach.x, reach.y, floorGlow) : loftOf(vFloor, vLay, reach.z);
        diffuseColor.rgb *= pow(clamp(drawn, 0.0, 1.0), vec3(2.2));`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        lamp_ = mix(vec3(dot(lamp_, vec3(0.45, 0.4, 0.15))) * vec3(1.0, 0.8, 0.55), lamp_, 0.4);
        totalEmissiveRadiance += diffuseColor.rgb * lamp_ * lamp_ * (2.4 * uFlicker) + floorGlow * (0.4 + 0.6 * uFlicker);`);
  };
  mat.customProgramCacheKey = () => 'sheaf-floor';
  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  mesh.name = 'grimthresh-floor';
  return { mesh, flicker };
}
