import { SURFACE_GLSL, FALL_GLSL } from './waterDetail.js';
import * as THREE from 'three';
import { fbm, hash2, mix, shade, smoothstep, valueNoise } from '../engine/voxel.js';
import { toonMaterial } from '../engine/materials.js';
import { withSkins } from '../engine/skins.js';
import { lantern as hung } from './furnish.js';
import { tuft } from './gilantreKit.js';
import { Joiner, SKIN, pieces } from './joinery.js';
import { J } from './models.js';
import { cushion, moss } from './roadsideKit.js';
import { buildSculptedRock } from './rockSculpt.js';
import { rune } from './villageProps.js';

/**
 * The land and set pieces of the character camp: a sculpted voxel clearing with a
 * cliff, a waterfall and a pond, a far mountain range, wind-blown grass, and the
 * detailed props (fire ring, braziers, rune stones, bedrolls) that dress it.
 * Everything here is local to the camp's origin and never touches the game world.
 */

export const CAMP_RADIUS = 34;
export const GATE_Z = -26;
/** The pond under the falls, and the cliff the water comes off. */
export const POND = { x: -18.6, z: -17.4, r: 3.9, level: -0.26 };
export const CLIFF = { x0: -28, x1: -13.5, z: -21.6, top: 6.4 };
export const FALLS = { x0: -19.7, x1: -17.7 };

const lerp = (a, b, t) => a + (b - a) * t;
const down = (a, b, x) => 1 - smoothstep(a, b, x);

/** Half-width of the paved way from the fire to the gate court at depth z (0 outside it). */
export function wayHalf(z) {
  if (z > -6.8 || z < -31) return 0;
  const k = Math.max(0, Math.min(1, (-z - 14) / 7.5));
  return 1.9 + k * k * 5.5;
}

function cliffMask(x, z) {
  return down(CLIFF.z - 0.25, CLIFF.z + 0.25, z) * smoothstep(CLIFF.x0 - 1, CLIFF.x0 + 0.6, x) * down(CLIFF.x1 - 0.6, CLIFF.x1 + 1.2, x);
}

/** Level ground under the tents and the well: [x, z, radius]. */
const PADS = [[-13.5, -8.5, 4.2], [14.5, -10, 4.2], [15.2, 2.2, 2.4]];

/** Ground height of the camp at a local (x, z). The stage round the fire is exactly 0. */
export function campHeight(x, z) {
  let h = rawHeight(x, z);
  for (const [px, pz, pr] of PADS) {
    const d = Math.hypot(x - px, z - pz);
    if (d < pr) h = lerp(h, Math.round(rawHeight(px, pz) * 10) / 10, down(pr * 0.62, pr, d));
  }
  return h;
}

function rawHeight(x, z) {
  const r = Math.hypot(x, z);
  const out = smoothstep(11.5, 23, r);
  let h = (fbm(x * 0.075 + 40, z * 0.075 + 17, 11, 4) - 0.4) * 4.4 * out;
  // The back of the clearing climbs like an amphitheatre; the front stays low under the camera.
  h += out * smoothstep(-2, 24, -z) * 3.2;
  h *= 1 - 0.9 * smoothstep(2, 11, z);
  h += smoothstep(10, 13, r) * (valueNoise(x * 0.6, z * 0.6, 5) - 0.5) * 0.22 * (1 - smoothstep(2, 9, z));
  // The way to the gate is level.
  const half = wayHalf(z);
  if (half) h *= smoothstep(half + 0.3, half + 3.4, Math.abs(x));
  // Cliff over the pond, with a notch where the stream runs off it.
  const cm = cliffMask(x, z);
  if (cm > 0) {
    let top = CLIFF.top + (fbm(x * 0.2, z * 0.2, 31, 3) - 0.5) * 1.6 + smoothstep(CLIFF.z, CLIFF.z - 9, z) * 1.5;
    if (x > FALLS.x0 && x < FALLS.x1) top -= 0.55;
    h = lerp(h, top, cm);
  }
  // Pond basin.
  const pd = Math.hypot(x - POND.x, z - POND.z);
  if (pd < POND.r + 2.2 && z > CLIFF.z + 0.25) {
    const edge = POND.r + (valueNoise(x * 0.7 + 3, z * 0.7, 9) - 0.5) * 1.2;
    h = lerp(h, -0.95, down(edge - 1.2, edge + 1.5, pd));
  }
  return h;
}

const GRASS = [0x4c8a3a, 0x5a9a42, 0x67aa4a, 0x427c34];
const DIRT = [0x7a5c3c, 0x6e5236, 0x826444];
const SLAB = [0x6c6862, 0x5c5a5f, 0x756e66, 0x525056, 0x646168];
const ROCK = [0x6a6e78, 0x5a5e68, 0x7a7e86, 0x4f525c];

/** Irregular paving: which stone a point is on, and how near its edge. */
function paving(x, z, size, seed) {
  const gx = Math.floor(x / size);
  const gz = Math.floor(z / size);
  let d1 = 9;
  let d2 = 9;
  let id = 0;
  for (let j = -1; j <= 1; j++)
    for (let i = -1; i <= 1; i++) {
      const cx = (gx + i + 0.2 + hash2(gx + i, gz + j, seed) * 0.6) * size;
      const cz = (gz + j + 0.2 + hash2(gx + i, gz + j, seed + 3) * 0.6) * size;
      const d = Math.max(Math.abs(x - cx), Math.abs(z - cz) * 1.15);
      if (d < d1) {
        d2 = d1;
        d1 = d;
        id = hash2(gx + i, gz + j, seed + 7);
      } else if (d < d2) d2 = d;
    }
  return { id, edge: d2 - d1 };
}

/**
 * What the ground is made of at a point: { kind, color, lift }.
 * kind: 'grass' | 'dirt' | 'slab' | 'rock' | 'sand' | 'bed'. `lift` raises slabs a little.
 */
export function campSurface(x, z, h) {
  const r = Math.hypot(x, z);
  const n1 = fbm(x * 0.16, z * 0.16, 3, 3);
  const n2 = hash2(Math.floor(x * 3.3), Math.floor(z * 3.3), 8);
  const cm = cliffMask(x, z);
  if (cm > 0.5) {
    if (x > FALLS.x0 && x < FALLS.x1) return { kind: 'bed', color: mix(0x2c5a6e, 0x3d7486, n2), lift: 0 };
    const mossy = n1 > 0.52 && n2 > 0.3;
    return { kind: mossy ? 'grass' : 'rock', color: mossy ? J(GRASS[3], x * 9, 1, z * 9, 2, 0.08) : shade(ROCK[Math.floor(n2 * 4)], 0.9 + n1 * 0.3), lift: 0 };
  }
  const pd = Math.hypot(x - POND.x, z - POND.z);
  if (h < POND.level + 0.06 && pd < POND.r + 3) return { kind: 'bed', color: mix(0x2f5560, 0x47705f, n2), lift: 0 };
  if (h < POND.level + 0.42 && pd < POND.r + 3.4) return { kind: 'sand', color: shade(mix(0x9a8a5e, 0x7d7350, n1), 0.92 + n2 * 0.16), lift: 0 };

  // Flagstones: a ring round the fire, and the way that widens into the gate court.
  const half = wayHalf(z);
  const ragged = (valueNoise(x * 1.3, z * 1.3, 21) - 0.5) * 1.1;
  const onRing = r > 2.5 && r < 4.5 + ragged * 0.5;
  const onWay = half && Math.abs(x) < half + ragged;
  if (onRing || onWay) {
    const p = paving(x, z, onRing ? 1.25 : 1.7, 4);
    const missing = p.id < (onRing ? 0.1 : 0.16);
    if (!missing) {
      if (p.edge < 0.16) return { kind: 'dirt', color: n2 > 0.72 ? shade(GRASS[3], 0.9) : shade(0x4a3c2e, 0.9 + n2 * 0.2), lift: 0 };
      const tone = SLAB[Math.floor(p.id * 977) % SLAB.length];
      const worn = hash2(Math.floor(x * 3.3), Math.floor(z * 3.3), 12);
      return { kind: 'slab', color: shade(tone, 0.86 + worn * 0.07 + (p.edge < 0.22 ? -0.06 : 0)), lift: 0.06 + ((p.id * 13) % 1) * 0.04 };
    }
  }
  // Trodden earth round the fire, scorched at the hearth.
  const dirtEdge = 7.7 + (fbm(x * 0.5, z * 0.5, 6, 3) - 0.5) * 2.6;
  if (r < dirtEdge || (half && Math.abs(x) < half + 1.2 + ragged)) {
    if (r < 1.9) return { kind: 'dirt', color: shade(0x3a302c, 0.85 + n2 * 0.3), lift: 0 };
    let c = DIRT[Math.floor(n2 * 3)];
    if (r < 4.9) c = mix(c, 0x6c5038, 0.55);
    if (n2 > 0.955) c = 0x8a847c; // pebbles
    if (r > dirtEdge - 0.7 && n2 > 0.55) c = shade(GRASS[0], 0.92);
    return { kind: 'dirt', color: shade(c, 0.95 + n1 * 0.1), lift: 0 };
  }
  // Steep banks show stone.
  if (h > 5.2 && n1 > 0.5) return { kind: 'rock', color: shade(ROCK[Math.floor(n2 * 4)], 0.95 + n1 * 0.2), lift: 0 };
  let g = mix(GRASS[0], GRASS[2], smoothstep(0.3, 0.7, n1));
  if (fbm(x * 0.05 + 9, z * 0.05, 14, 2) > 0.58) g = mix(g, GRASS[3], 0.6);
  if (n2 > 0.86) g = shade(g, 1.13);
  else if (n2 < 0.14) g = shade(g, 0.88);
  if (hash2(Math.floor(x * 3.3), Math.floor(z * 3.3), 19) > 0.985) g = [0xf2e6a0, 0xf0a8c8, 0xffffff][Math.floor(n2 * 3)]; // wildflowers
  return { kind: 'grass', color: g, lift: 0 };
}

const QUAD_C = new THREE.Color();

function pushQuad(out, ax, ay, az, bx, by, bz, cx, cy, cz, dx, dy, dz, nx, ny, nz, color, f = 1) {
  const base = out.p.length / 3;
  out.p.push(ax, ay, az, bx, by, bz, cx, cy, cz, dx, dy, dz);
  // Hex colours are sRGB; vertex colours are read as linear.
  QUAD_C.setHex(color);
  const r = QUAD_C.r * f;
  const g = QUAD_C.g * f;
  const b = QUAD_C.b * f;
  for (let i = 0; i < 4; i++) {
    out.n.push(nx, ny, nz);
    out.c.push(r, g, b);
  }
  out.i.push(base, base + 1, base + 2, base, base + 2, base + 3);
}

function finish(out) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(out.p, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(out.n, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(out.c, 3));
  g.setIndex(out.p.length / 3 > 65535 ? new THREE.Uint32BufferAttribute(out.i, 1) : new THREE.Uint16BufferAttribute(out.i, 1));
  g.computeBoundingSphere();
  return g;
}

/**
 * A stepped voxel heightfield: one column per cell, tops shaded by what stands above them,
 * sides drawn wherever a neighbour is lower. `sample(x, z)` gives { h, color, side }.
 */
function columns(cell, minX, maxX, minZ, maxZ, inside, sample, floor) {
  const nx = Math.ceil((maxX - minX) / cell);
  const nz = Math.ceil((maxZ - minZ) / cell);
  const H = new Float32Array(nx * nz).fill(NaN);
  const C = new Int32Array(nx * nz);
  const S = new Int32Array(nx * nz);
  const T = new Int32Array(nx * nz);
  for (let j = 0; j < nz; j++)
    for (let i = 0; i < nx; i++) {
      const x = minX + (i + 0.5) * cell;
      const z = minZ + (j + 0.5) * cell;
      if (!inside(x, z)) continue;
      const s = sample(x, z);
      H[i + j * nx] = s.h;
      C[i + j * nx] = s.color;
      S[i + j * nx] = s.side;
      T[i + j * nx] = s.tall ?? s.side;
    }
  const out = { p: [], n: [], c: [], i: [] };
  const at = (i, j) => (i < 0 || j < 0 || i >= nx || j >= nz ? NaN : H[i + j * nx]);
  const SIDES = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  for (let j = 0; j < nz; j++)
    for (let i = 0; i < nx; i++) {
      const h = H[i + j * nx];
      if (Number.isNaN(h)) continue;
      const x0 = minX + i * cell;
      const z0 = minZ + j * cell;
      const x1 = x0 + cell;
      const z1 = z0 + cell;
      // Contact shade: a taller neighbour darkens this top.
      let over = 0;
      for (const [di, dj] of SIDES) {
        const nh = at(i + di, j + dj);
        if (!Number.isNaN(nh) && nh > h + 0.04) over += Math.min(1, (nh - h) * 1.6);
      }
      pushQuad(out, x0, h, z0, x0, h, z1, x1, h, z1, x1, h, z0, 0, 1, 0, C[i + j * nx], 1 - Math.min(0.32, over * 0.13));
      for (const [di, dj] of SIDES) {
        let nh = at(i + di, j + dj);
        if (Number.isNaN(nh)) nh = floor;
        if (nh >= h - 0.001) continue;
        // A long drop shows what the bank is made of, not the turf on top of it.
        const sc = h - nh > 0.75 ? T[i + j * nx] : S[i + j * nx];
        const f = di ? 0.8 : 0.9;
        if (di === 1) pushQuad(out, x1, h, z0, x1, h, z1, x1, nh, z1, x1, nh, z0, 1, 0, 0, sc, f);
        else if (di === -1) pushQuad(out, x0, h, z1, x0, h, z0, x0, nh, z0, x0, nh, z1, -1, 0, 0, sc, f);
        else if (dj === 1) pushQuad(out, x0, h, z1, x0, nh, z1, x1, nh, z1, x1, h, z1, 0, 0, 1, sc, f);
        else pushQuad(out, x1, h, z0, x1, nh, z0, x0, nh, z0, x0, h, z0, 0, 0, -1, sc, f);
      }
    }
  return finish(out);
}

const SIDE_OF = { grass: 0x5c4630, dirt: 0x5c4630, slab: 0x4c4a50, rock: 0x565a64, sand: 0x6e6446, bed: 0x2a4852 };

/** The clearing itself, as one mesh of small voxel columns. */
export function buildCampTerrain(cell = 0.3) {
  const R = CAMP_RADIUS;
  const step = 0.1;
  return columns(cell, -R, R, -R, R, (x, z) => x * x + z * z < R * R, (x, z) => {
    let h = campHeight(x, z);
    const s = campSurface(x, z, h);
    h = Math.abs(h) < 0.05 ? 0 : Math.round(h / step) * step;
    let side = SIDE_OF[s.kind];
    if (s.kind === 'grass') side = shade(GRASS[3], 0.78 + hash2(Math.floor(x * 2), Math.floor(z * 2), 6) * 0.12);
    const stone = shade(ROCK[Math.floor(hash2(Math.floor(x * 1.5), Math.floor(z * 1.5), 3) * 4)], 0.86);
    if (s.kind === 'rock') side = stone;
    const onCliff = cliffMask(x, z) > 0.02;
    return { h: h + s.lift, color: s.color, side: onCliff ? stone : side, tall: onCliff || s.kind === 'rock' ? stone : s.kind === 'grass' || s.kind === 'dirt' ? shade(0x5c4630, 0.9) : side };
  }, -2.5);
}

/** Height of the far range at (x, z); 0 inside the clearing. */
export function peakHeight(x, z) {
  const r = Math.hypot(x, z);
  const rise = smoothstep(CAMP_RADIUS + 2, 62, r);
  const ridge = 1 - Math.abs(fbm(x * 0.028 + 7, z * 0.028 + 3, 41, 4) * 2 - 1);
  const mass = fbm(x * 0.012, z * 0.012, 47, 3);
  return campHeight(x, z) * (1 - rise) + rise * (5 + ridge * ridge * 30 * (0.45 + mass) + mass * 9);
}

/**
 * Far mountains keep their shape through the haze: fog reaches them at a fraction of its
 * strength, so they read as dusk silhouettes with lit snow instead of a flat wall.
 */
export function peakMaterial() {
  const mat = toonMaterial({ vertexColors: true });
  mat.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <fog_fragment>', `#ifdef USE_FOG
  float haze = 0.34 + smoothstep(fogNear, fogFar * 2.2, vFogDepth) * 0.5;
  gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, haze);
#endif`);
  };
  mat.customProgramCacheKey = () => 'campPeaks';
  return withSkins(mat);
}

/**
 * The clearing's ground, with a voxel grain of its own: each column top is broken into finger-width cells of
 * slightly different tone, flecked with grit, so the large steps read as earth and worn stone instead of flat tiles.
 * It fades out with distance, where the cells would only shimmer.
 */
export function groundMaterial() {
  const mat = toonMaterial({ vertexColors: true });
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vCampP;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvCampP = position;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
varying vec3 vCampP;
float campHash(vec3 p){ p = fract(p * vec3(0.1031, 0.1130, 0.0973)); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
{
  vec3 q = vCampP + 64.0;
  float fine = campHash(floor(q * 16.0 + 0.01));
  float blot = campHash(floor(q * 5.0 + 0.01) + 17.0);
  float near = 1.0 - smoothstep(9.0, 30.0, length(vViewPosition));
  float grain = (fine - 0.5) * 0.26 + (blot - 0.5) * 0.16;
  if (fine > 0.965) grain += 0.22;
  if (fine < 0.05) grain -= 0.2;
  diffuseColor.rgb *= 1.0 + grain * near;
}`);
  };
  mat.customProgramCacheKey = () => 'campGround';
  return mat;
}

/**
 * The mountains behind the trees: forest low down, bare rock where it is steep, then snow. One faceted skin over the
 * range, each facet leaning its own way, with the painted stone, snow and leaf laid on at a mountain's scale.
 */
export function buildCampPeaks(cell = 2) {
  const inner = CAMP_RADIUS - 0.4;
  const outer = 84;
  const nr = Math.round((outer - inner) / cell);
  const na = Math.round(216 / cell);
  // Rows run out from the clearing; each is an arc from one side of the view to the other, ending at z = 16.
  const P = [];
  for (let j = 0; j <= nr; j++) for (let i = 0; i <= na; i++) {
    const loose = i && i < na && j && j < nr ? 0.62 : 0;
    const r = inner + ((outer - inner) * (j + (hash2(i, j, 61) - 0.5) * loose)) / nr;
    const end = Math.asin(16 / r);
    const a = end - ((i + (hash2(i, j, 62) - 0.5) * loose) / na) * (Math.PI + end * 2);
    const [x, z] = [Math.cos(a) * r, Math.sin(a) * r];
    const h = peakHeight(x, z);
    // The first row runs in under the edge of the clearing.
    P.push([x, j ? h + (hash2(i, j, 63) - 0.5) * smoothstep(8, 16, h) * 1.5 : h - 0.5, z]);
  }
  const p = [];
  const n = [];
  const c = [];
  const s = [];
  const facet = (A, B, C, k) => {
    const [ux, uy, uz, vx, vy, vz] = [B[0] - A[0], B[1] - A[1], B[2] - A[2], C[0] - A[0], C[1] - A[1], C[2] - A[2]];
    let m = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
    const l = Math.hypot(...m) || 1;
    m = m.map((v) => v / l);
    const T = m[1] < 0 ? [A, C, B] : [A, B, C];
    if (m[1] < 0) m = m.map((v) => -v);
    const h = (A[1] + B[1] + C[1]) / 3;
    const q = hash2(k, 5, 64);
    // The snow line and the tree line wander over the range, a long way between their bends.
    const line = valueNoise(A[0] * 0.13 + 50, A[2] * 0.13 + 50, 65) * 7;
    const snow = h > 19 + line && m[1] > 0.5 - (h - 19) * 0.014;
    const rock = h > 9.5 + line * 0.8 || m[1] < 0.45;
    const tone = snow ? shade(0xe4ecf4, 0.94 + q * 0.09) : rock ? shade(mix(0x566480, 0x6c7890, q), 0.9 + m[1] * 0.2) : mix(0x37694a, 0x4c8452, q);
    QUAD_C.setHex(tone);
    for (const v of T) {
      p.push(...v);
      n.push(...m);
      c.push(QUAD_C.r, QUAD_C.g, QUAD_C.b);
      const flat = m[1] > 0.7;
      s.push((flat || Math.abs(m[0]) < Math.abs(m[2]) ? v[0] : v[2]) / 5, (flat ? v[2] : v[1]) / 5, snow ? SKIN.PLASTER : rock ? SKIN.STONE : SKIN.LEAF);
    }
  };
  for (let j = 0; j < nr; j++) for (let i = 0; i < na; i++) {
    const o = j * (na + 1) + i;
    const [a, b, d, e] = [P[o], P[o + 1], P[o + na + 2], P[o + na + 1]];
    // Cut along the ridge, not across it.
    if (Math.abs(a[1] - d[1]) < Math.abs(b[1] - e[1])) {
      facet(a, b, d, o * 2);
      facet(a, d, e, o * 2 + 1);
    } else {
      facet(a, b, e, o * 2);
      facet(b, d, e, o * 2 + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
  g.setAttribute('aSkin', new THREE.Float32BufferAttribute(s, 3));
  g.computeBoundingSphere();
  return g;
}

/* ------------------------------------------------------------------ */
/* Grass that moves in the wind                                        */
/* ------------------------------------------------------------------ */

function bladeGeometry() {
  // Three leaning blades of stacked voxels, darker at the root.
  const out = { p: [], n: [], c: [], i: [] };
  const blade = (bx, bz, hgt, leanX, leanZ, w) => {
    const segs = 2;
    for (let s = 0; s < segs; s++) {
      const y0 = (hgt * s) / segs;
      const y1 = (hgt * (s + 1)) / segs;
      const k0 = s / segs;
      const ww = w * (1 - k0 * 0.55);
      const ox = bx + leanX * k0 * k0;
      const oz = bz + leanZ * k0 * k0;
      const f = 0.62 + 0.38 * ((s + 1) / segs);
      const col = 0xffffff;
      const x0 = ox - ww;
      const x1 = ox + ww;
      const z0 = oz - ww;
      const z1 = oz + ww;
      pushQuad(out, x0, y1, z1, x0, y0, z1, x1, y0, z1, x1, y1, z1, 0, 0, 1, col, f);
      pushQuad(out, x1, y1, z0, x1, y0, z0, x0, y0, z0, x0, y1, z0, 0, 0, -1, col, f);
      pushQuad(out, x1, y1, z1, x1, y0, z1, x1, y0, z0, x1, y1, z0, 1, 0, 0, col, f * 0.9);
      pushQuad(out, x0, y1, z0, x0, y0, z0, x0, y0, z1, x0, y1, z1, -1, 0, 0, col, f * 0.9);
      if (s === segs - 1) pushQuad(out, x0, y1, z0, x0, y1, z1, x1, y1, z1, x1, y1, z0, 0, 1, 0, col, 1.08);
    }
  };
  blade(0, 0, 0.46, 0.1, 0.02, 0.036);
  blade(0.11, 0.06, 0.32, -0.05, 0.08, 0.032);
  blade(-0.09, -0.07, 0.38, -0.08, -0.04, 0.032);
  return finish(out);
}

/** Wind for an instanced toon material: tips sway, roots stay put. */
function windMaterial(uniforms) {
  const mat = toonMaterial({ vertexColors: true });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uWind = uniforms.uWind;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uWind;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
#ifdef USE_INSTANCING
{
  vec3 root = (instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
  float gust = sin(uWind * 1.6 + root.x * 0.33 + root.z * 0.21) + 0.45 * sin(uWind * 3.3 + root.x * 1.1 - root.z * 0.7);
  float bend = position.y * position.y * 2.2;
  transformed.x += gust * 0.15 * bend;
  transformed.z += cos(uWind * 1.1 + root.z * 0.4) * 0.07 * bend;
}
#endif`);
  };
  mat.customProgramCacheKey = () => 'campWind';
  return mat;
}

/** Thousands of grass clumps on the grass of the clearing, thicker toward the trees. */
export function buildCampGrass(count, rand, uniforms) {
  const mesh = new THREE.InstancedMesh(bladeGeometry(), windMaterial(uniforms), count);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const col = new THREE.Color();
  const tones = [0x5aa043, 0x4c8f38, 0x6cb04c, 0x437f33, 0x7cba56];
  let n = 0;
  for (let tries = 0; n < count && tries < count * 8; tries++) {
    const a = rand() * Math.PI * 2;
    const r = 6.5 + Math.sqrt(rand()) * 24;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    if (z > 13) continue;
    const h = campHeight(x, z);
    if (campSurface(x, z, h).kind !== 'grass') continue;
    const s = 0.8 + rand() * 1.0;
    m.compose(new THREE.Vector3(x, Math.round(h * 10) / 10, z), q.setFromAxisAngle(up, rand() * 6.28), new THREE.Vector3(s, s * (0.8 + rand() * 0.7), s));
    mesh.setMatrixAt(n, m);
    mesh.setColorAt(n, col.setHex(tones[Math.floor(rand() * tones.length)]));
    n++;
  }
  mesh.count = n;
  mesh.frustumCulled = false;
  return mesh;
}

/* ------------------------------------------------------------------ */
/* Water                                                               */
/* ------------------------------------------------------------------ */

const WATER_VERT = `
varying vec2 vUv;
varying vec3 vWorld;
#include <fog_pars_vertex>
void main(){
  vUv = uv;
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorld = wp.xyz;
  vec4 mvPosition = viewMatrix * wp;
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;
const POND_FRAG = `
uniform float uTime;
uniform vec2 uFall;
varying vec3 vWorld;
#include <fog_pars_fragment>
${SURFACE_GLSL}
void main(){
  vec2 p = vWorld.xz;
  vec3 r = waterRipple(p,uTime*.78,1.0);
  float d = length(p-uFall) + .12*(r.x-.5);
  float ring = sin(d*6.5-uTime*3.8);
  float wash = 1.0-smoothstep(.4,5.8,d);
  vec3 n = normalize(vec3(-.09*r.y,1.0,-.09*r.z + .13*ring*wash));
  vec3 V = normalize(cameraPosition-vWorld);
  float rim = 1.0-clamp(dot(n,V),0.0,1.0);
  vec3 col = mix(vec3(.036,.17,.22),vec3(.14,.44,.47),r.x);
  col += vec3(.11,.25,.22)*waterLace(p+r.yz*.08,uTime*.72);
  col = mix(col,vec3(.69,.8,.87),rim*rim*.77);
  col += vec3(.34,.54,.61)*smoothstep(.77,1.0,ring)*wash;
  float foam = (1.0-smoothstep(.22,1.72,d))*(.64+.36*r.x);
  gl_FragColor = vec4(mix(col,vec3(.91,.97,1.0),foam),.9);
  #include <fog_fragment>
}`;
const FALL_FRAG = `
uniform float uTime;
varying vec2 vUv;
#include <fog_pars_fragment>
${SURFACE_GLSL}
${FALL_GLSL}
void main(){
  gl_FragColor = fallingSheet(vUv,uTime,vec3(.12,.39,.52));
  if (gl_FragColor.a < .08) discard;
  #include <fog_fragment>
}`;
const STREAM_FRAG = `
uniform float uTime;
varying vec3 vWorld;
#include <fog_pars_fragment>
${SURFACE_GLSL}
void main(){
  vec2 p = vWorld.xz*vec2(2.1,.58)-vec2(0.0,uTime*.86);
  vec3 r = waterRipple(p,uTime*.38,1.0);
  vec3 col = mix(vec3(.055,.23,.29),vec3(.32,.64,.72),r.x);
  col += vec3(.62,.81,.86)*smoothstep(.78,1.73,r.z+.31*r.y);
  gl_FragColor = vec4(col,.91);
  #include <fog_fragment>
}`;

function waterMaterial(frag, extra = {}) {
  return new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uTime: { value: 0 }, ...extra }]),
    vertexShader: WATER_VERT,
    fragmentShader: frag,
    transparent: true,
    fog: true,
    side: THREE.DoubleSide,
  });
}

/** The stream on the cliff, the falls, and the pond they feed. Returns { group, materials }. */
export function buildCampWater() {
  const group = new THREE.Group();
  const fx = (FALLS.x0 + FALLS.x1) / 2;
  const top = CLIFF.top - 0.62;
  const pondMat = waterMaterial(POND_FRAG, { uFall: { value: new THREE.Vector2(fx, CLIFF.z + 0.5) } });
  const pond = new THREE.Mesh(new THREE.PlaneGeometry(13, 11), pondMat);
  pond.rotation.x = -Math.PI / 2;
  pond.position.set(POND.x, POND.level, POND.z + 1);
  group.add(pond);
  const fallMat = waterMaterial(FALL_FRAG);
  const fall = new THREE.Mesh(new THREE.PlaneGeometry(FALLS.x1 - FALLS.x0 - 0.2, top - POND.level + 0.2), fallMat);
  fall.position.set(fx, (top + POND.level) / 2, CLIFF.z + 0.42);
  group.add(fall);
  const streamMat = waterMaterial(STREAM_FRAG);
  const stream = new THREE.Mesh(new THREE.PlaneGeometry(FALLS.x1 - FALLS.x0, 14), streamMat);
  stream.rotation.x = -Math.PI / 2;
  stream.rotation.z = 0;
  stream.position.set(fx, top + 0.42, CLIFF.z - 6.7);
  // The stream rides the notch, which climbs toward the back.
  stream.rotation.x = -Math.PI / 2 + Math.atan2(1.5, 9) * 0.9;
  group.add(stream);
  return { group, materials: [pondMat, fallMat, streamMat], fallBase: new THREE.Vector3(fx, POND.level, CLIFF.z + 0.7) };
}

/* ------------------------------------------------------------------ */
/* The camp's gear                                                      */
/* ------------------------------------------------------------------ */

const FIELD = [0x7a7e86, 0x8a8e94, 0x6a6e76, 0x83827e, 0x74787c];
/** The joiners of one piece: what is solid, and what glows. */
const pair = (seed) => {
  const [K, G] = [new Joiner(seed), new Joiner(seed)];
  G.foot = 1;
  G.vary = 0;
  return [K, G];
};

/** The hearth: a ring of rounded, soot-dark stones round a bed of ash and live coals. */
export function buildFireRing(seed = 3) {
  const [K, G] = pair(seed);
  const q = (i, k) => hash2(i, k, seed);
  K.turn([0, 0, 0], 'y', [[1.44, 0], [1.34, 0.045, 0x4c4038, SKIN.EARTH], [1.0, 0.06, 0x57504a, SKIN.EARTH], [0.62, 0.075, 0x3a3432, SKIN.EARTH], [0, 0.085, 0x2a2624, SKIN.DARK]], { sides: 18 });
  for (let i = 0; i < 46; i++) {
    const a = i * 2.39996 + q(i, 11) * 0.5;
    const l = Math.sqrt((i + 0.5) / 46) * 1.06;
    const hot = l < 0.88 && i % 5 !== 0;
    const s = 0.045 + q(i, 12) * 0.045;
    (hot ? G : K).chunk([Math.cos(a) * l, 0.075, Math.sin(a) * l], [s * 1.25, s * 0.62, s], hot ? [0xff5a14, 0xffa030, 0xff7a1c][i % 3] : [0x2a2624, 0x4a423c][i % 2], { n: 5, seed: seed + i, turn: i, stuff: SKIN.DARK });
  }
  for (let i = 0; i < 11; i++) {
    const a = (i / 11) * Math.PI * 2 + q(i, 1) * 0.2;
    const r = (24 + q(i, 2) * 2.5) * 0.0625;
    const [rx, ry, rz] = [0.3 + q(i, 3) * 0.1, 0.22 + q(i, 4) * 0.13, 0.33 + q(i, 5) * 0.08];
    const [c, s] = [Math.cos(a), Math.sin(a)];
    K.chunk([c * r, ry * 0.62, s * r], [rx, ry, rz], FIELD[i % 5], { n: 13, seed: seed * 5 + i, turn: -a, stuff: SKIN.STONE });
    // Soot up its fire side, moss on its back, and small stones wedged in between.
    K.chunk([c * (r - 0.09), ry * 0.44, s * (r - 0.09)], [rx * 0.8, ry * 0.8, rz * 0.66], 0x35302d, { n: 8, seed: seed * 5 + i, turn: -a, stuff: SKIN.DARK });
    if (i % 3 !== 1) moss(K, [c * (r + 0.04), ry * 1.66, s * (r + 0.04)], [0.17, 0.12, 0.17], i + seed);
    const b = a + 0.285;
    K.chunk([Math.cos(b) * (r + 0.1), 0.05, Math.sin(b) * (r + 0.1)], [0.11, 0.09, 0.1], FIELD[(i + 2) % 5], { n: 6, seed: seed + i * 3, turn: i, stuff: SKIN.STONE });
  }
  return pieces(K, G);
}

/** A carved stone brazier: stepped plinth, banded pillar, iron bowl of coals. Bowl rim at y = 1.56. */
export function buildBrazier(seed = 5) {
  const [K, G] = pair(seed);
  const [dark, pale] = [0x54575f, 0x83868c];
  const gold = 0xd6a83a;
  K.of(SKIN.STONE);
  K.box(-0.61, 0, -0.61, 0.61, 0.13, 0.61, dark, { skip: 'n' });
  K.box(-0.5, 0.13, -0.5, 0.5, 0.25, 0.5, pale, { skip: 'n' });
  // The pillar, its corners cut away, in three drums.
  const oct = { sides: 8, spin: 0.0625, smooth: false, stuff: SKIN.STONE };
  K.turn([0, 0, 0], 'y', [[0.4, 0.25], [0.4, 0.32, dark], [0.335, 0.37, pale], [0.33, 0.6, pale]], oct);
  K.turn([0, 0, 0], 'y', [[0.35, 0.6], [0.355, 0.62, gold, SKIN.BRASS], [0.355, 0.76, gold, SKIN.BRASS], [0.33, 0.78, gold, SKIN.BRASS]], oct);
  K.turn([0, 0, 0], 'y', [[0.33, 0.78], [0.325, 1.0, pale], [0.42, 1.08, pale]], oct);
  // Knotwork on the band: lozenges of dark iron, one to a side.
  K.of(SKIN.IRON);
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2;
    const p = (s, y) => [Math.cos(a) * 0.331 - Math.sin(a) * s, 0.69 + y, Math.sin(a) * 0.331 + Math.cos(a) * s];
    K.next();
    K.face([p(-0.085, 0), p(0, -0.048), p(0.085, 0), p(0, 0.048)], [Math.cos(a), 0, Math.sin(a)], 0x3a3036, { rims: [1, 1, 1, 1] });
    if (k % 2 === 0) for (const y of [0.45, 0.91]) K.of(SKIN.DARK).face([p(-0.05, y - 0.69), p(0, y - 0.765), p(0.05, y - 0.69), p(0, y - 0.615)].map((v) => [v[0] * 1.004, v[1], v[2] * 1.004]), [Math.cos(a), 0, Math.sin(a)], 0x3f4248);
    K.of(SKIN.IRON);
  }
  K.box(-0.44, 1.08, -0.44, 0.44, 1.18, 0.44, dark, { stuff: SKIN.STONE });
  K.box(-0.36, 1.18, -0.36, 0.36, 1.24, 0.36, pale, { stuff: SKIN.STONE, skip: 'n' });
  // The bowl.
  const iron = 0x3a393f;
  K.turn([0, 0, 0], 'y', [[0.26, 1.24], [0.3, 1.28, iron], [0.44, 1.38, iron], [0.52, 1.53, iron], [0.545, 1.53, shade(iron, 1.3)], [0.545, 1.56, shade(iron, 1.3)], [0.5, 1.56, shade(iron, 1.3)], [0.44, 1.46, 0x26242a], [0, 1.44, 0x1c1a1c, SKIN.DARK]], { sides: 14, stuff: SKIN.IRON });
  for (const s of [-1, 1]) K.line(Array.from({ length: 6 }, (_, k) => [s * (0.49 + Math.sin((k / 5) * Math.PI) * 0.12), 1.47 - Math.sin((k / 5) * Math.PI) * 0.03, -0.1 + k * 0.04]), 0.018, shade(iron, 1.15), { sides: 5, stuff: SKIN.IRON });
  for (let i = 0; i < 26; i++) {
    const a = i * 2.39996;
    const l = Math.sqrt((i + 0.5) / 26) * 0.38;
    const hot = i % 3 !== 0;
    const s = 0.05 + hash2(i, 3, seed) * 0.025;
    (hot ? G : K).chunk([Math.cos(a) * l, 1.5, Math.sin(a) * l], [s, s * 0.75, s], hot ? [0xff6a18, 0xffb040][i % 2] : 0x2a2422, { n: 5, seed: seed + i, turn: i, stuff: SKIN.DARK });
  }
  return pieces(K, G);
}

/** A camp lantern on its hook: four iron posts round amber glass with a flame in it, under a hipped cap. Hangs from y = 0. */
export function buildLantern(seed = 1) {
  const [K, G] = pair(seed);
  K.foot = 1;
  K.in([0, -0.635, 0], 0, () => {
    G.in([0, -0.635, 0], 0, () => hung(K, G, { w: 0.26, h: 0.48, metal: 0x3a343a, cap: 0xb98a35, glass: 0xf09a34, ring: false }));
    // The flame behind the glass, seen through each pane.
    G.in([0, -0.635, 0], 0, () => {
      for (let k = 0; k < 4; k++) {
        const a = (k / 4) * Math.PI * 2;
        const p = (s, y, d) => [Math.cos(a) * d - Math.sin(a) * s, y, Math.sin(a) * d + Math.cos(a) * s];
        const out = [Math.cos(a), 0, Math.sin(a)];
        const kite = (w, y0, y1, y2, c, e) => G.face([p(0, y0, e + y0 * 0.024), p(w, y1, e + y1 * 0.024), p(0, y2, e + y2 * 0.024), p(-w, y1, e + y1 * 0.024)], out, c);
        kite(0.055, 0.07, 0.14, 0.3, 0xffc654, 0.1035);
        kite(0.028, 0.08, 0.13, 0.22, 0xfff4c4, 0.105);
      }
    });
    K.turn([0, 0, 0], 'y', [[0.05, 0.47], [0.05, 0.5, 0xb98a35, SKIN.BRASS], [0.02, 0.52, 0xb98a35, SKIN.BRASS], [0.02, 0.54, 0xb98a35, SKIN.BRASS]], { sides: 6 });
    K.line([[0, 0.52, 0], [0.028, 0.555, 0], [0, 0.59, 0], [-0.028, 0.555, 0], [0, 0.52, 0]], 0.009, 0x3a343a, { sides: 4, stuff: SKIN.IRON });
    K.line([[0, 0.575, 0.024], [0, 0.58, -0.02], [0, 0.61, -0.022], [0, 0.635, 0]], 0.009, 0x3a343a, { sides: 4, stuff: SKIN.IRON });
  });
  return pieces(K, G);
}

/** A weathered standing stone with a mossy cap and a column of glowing runes on its face. */
export function buildRuneStone(seed = 1, tall = 72) {
  const [K, G] = pair(seed * 13 + tall);
  const H = tall * 0.0625;
  const q = (i, k) => hash2(i, k, seed + 40);
  const stone = [0x62666f, 0x585c66, 0x6c7078, 0x545862];
  // Its section: a slab with the corners split off, the face at +z.
  const cut = [[-1, -0.5], [-0.58, -1], [0.62, -1], [1, -0.55], [1, 0.42], [0.6, 1], [-0.6, 1], [-1, 0.45]];
  const lean = (k) => Math.sin(k * 2.2 + seed) * 0.075;
  const levels = [0, 0.14, 0.32, 0.5, 0.68, 0.84, 1];
  const ring = levels.map((k, i) => {
    const t = 1 - k * k * 0.42;
    return cut.map(([x, z], j) => {
      const face = j === 5 || j === 6;
      const e = i && i < 6 ? 1 + (q(i * 9 + j, 1) - 0.5) * (face ? 0.06 : 0.15) : 1;
      const top = i === 6 ? -q(j, 2) * 0.32 : 0;
      return [x * 0.73 * t * e + lean(k), k * (H - 0.06) + top + (i && i < 6 && !face ? (q(i * 9 + j, 3) - 0.5) * 0.16 : 0), z * 0.46 * t * (face ? 1 : e)];
    });
  });
  K.of(SKIN.STONE);
  for (let i = 0; i < 6; i++) for (let j = 0; j < 8; j++) {
    if (j === 0) K.next();
    const n = (j + 1) % 8;
    const P = [ring[i][j], ring[i][n], ring[i + 1][n], ring[i + 1][j]];
    const o = [(P[0][0] + P[1][0]) / 2 - lean(levels[i]), 0, (P[0][2] + P[1][2]) / 2];
    const c = shade(stone[(i * 3 + j) % 4], j === 5 ? 1.08 : 0.96 + q(i * 8 + j, 4) * 0.1);
    const rims = [0, 1, 0, 1];
    // The face is true; the other sides are split across, as broken stone is.
    if (j === 5) K.face(P, [0, 0, 1], c, { rims });
    else {
      K.face([P[0], P[1], P[2]], o, c, { rims: [0, 1, 0] });
      K.face([P[0], P[2], P[3]], o, shade(c, 0.93), { rims: [0, 0, 1] });
    }
  }
  const crown = [lean(1) + 0.06, H, -0.03];
  for (let j = 0; j < 8; j++) K.face([crown, ring[6][j], ring[6][(j + 1) % 8]], [0, 1, 0], shade(stone[j % 4], 1.1), { rims: [0, 1, 0] });
  // Runes: cut into the face and lit from within, between two chiselled lines.
  const faceAt = (y) => {
    const k = y / (H - 0.06);
    let i = 0;
    while (i < 5 && levels[i + 1] < k) i++;
    const s = (k - levels[i]) / (levels[i + 1] - levels[i]);
    const z = 0.46 * (1 - levels[i] ** 2 * 0.42 + s * (levels[i] ** 2 - levels[i + 1] ** 2) * 0.42);
    return [lean(levels[i]) + s * (lean(levels[i + 1]) - lean(levels[i])), z];
  };
  const rows = Math.floor((tall * 0.62) / 9);
  const y0 = Math.floor(tall * 0.16) * 0.0625;
  for (let r = 0; r < rows; r++) {
    const y = y0 + r * 0.5625;
    const at = (a, b, d) => {
      const [x, z] = faceAt(y + b);
      return [x + a, y + b, z + d];
    };
    rune(K, at, 0.4, seed + r * 2, 0x23262e, { w: 0.34, d: 0.004 });
    rune(G, at, 0.4, seed + r * 2, 0x6fe8ff, { w: 0.17, d: 0.012 });
    K.of(SKIN.DARK);
    for (const s of [-1, 1]) K.face([at(s * 0.31, -0.08, 0.004), at(s * 0.335, -0.08, 0.004), at(s * 0.335 * 0.97, 0.45, 0.004), at(s * 0.31 * 0.97, 0.45, 0.004)], [0, 0, 1], 0x2c3038);
  }
  // Moss on its crown and shoulders, turf and split stone about its foot.
  moss(K, [lean(1) + 0.03, H + 0.015, 0], [0.33, 0.24, 0.26], seed);
  for (let k = 0; k < 6; k++) {
    const a = k * 1.05 + 0.3 + q(k, 6) * 0.4;
    const p = [Math.cos(a) * 0.76, 0.05, Math.sin(a) * 0.53];
    if (k % 2) K.chunk(p, [0.12, 0.09, 0.09], stone[k % 4], { n: 6, seed: seed + k, turn: k, stuff: SKIN.STONE });
    else tuft(K, [p[0], 0, p[2]], 0.15, { n: 6, seed: seed + k, tones: [0x4a8238, 0x5a9a42, 0x3f7230] });
  }
  K.of();
  return pieces(K, G);
}

/** A rolled-out bedroll with a blanket turned down over it, a pillow, and a pack at its foot. */
export function buildBedroll(seed = 1, blanket = 0x8e2f2a) {
  const K = new Joiner(seed + 60);
  K.foot = 0.85;
  const bed = (w, z0, z1, y, puff, nu, nv) => (i, j) => {
    const [u, v] = [(i / nu) * 2 - 1, j / nv];
    const edge = Math.min(1, (1 - Math.abs(u)) * 3.2) * Math.min(1, Math.min(v, 1 - v) * 9 + 0.25);
    return [u * w, 0.006 + y * edge + (Math.sin(v * 11 + seed) * Math.cos(u * 3 + v * 5)) * puff * edge, z0 + (z1 - z0) * v];
  };
  const out = [0, 1, 0];
  K.cloth(2, 3, (i, j) => [(i - 1) * 0.44, 0.012, -1 + j * 0.667], 0x7a6844, { out, thin: 0 });
  K.cloth(6, 8, bed(0.4, -0.97, 0.98, 0.085, 0.01, 6, 8), 0xd8ccaa, { out, thin: 0 });
  const rows = [0xf0e6cc, 0xd6a83a];
  K.cloth(6, 12, bed(0.435, -0.44, 0.9, 0.135, 0.02, 6, 12), (i, j) => (j === 0 ? rows[0] : j % 4 === 2 ? rows[1] : shade(blanket, j % 2 ? 0.98 : 1.03)), { out, thin: 0 });
  cushion(K, [0, 0.07, -0.73], [0.31, 0.12, 0.18], 0xe6dcc0);
  // The pack: a stuffed bag, its flap buckled down, a tin cup tied to it.
  const c = 0x6a4a30;
  K.next();
  K.of(SKIN.LEATHER).hexa([[-0.29, 0.07, 0.74], [0.29, 0.07, 0.74], [0.29, 0.02, 1.05], [-0.29, 0.02, 1.05], [-0.23, 0.35, 0.79], [0.23, 0.35, 0.79], [0.23, 0.33, 1.01], [-0.23, 0.33, 1.01]], c, { skip: 'n' });
  K.next();
  K.hexa([[-0.25, 0.2, 1.035], [0.25, 0.2, 1.035], [0.25, 0.19, 1.065], [-0.25, 0.19, 1.065], [-0.24, 0.36, 0.99], [0.24, 0.36, 0.99], [0.24, 0.37, 1.03], [-0.24, 0.37, 1.03]], shade(c, 1.2));
  K.hexa([[-0.24, 0.335, 0.77], [0.24, 0.335, 0.77], [0.24, 0.335, 1.03], [-0.24, 0.335, 1.03], [-0.23, 0.372, 0.79], [0.23, 0.372, 0.79], [0.23, 0.37, 1.03], [-0.23, 0.37, 1.03]], shade(c, 1.2), { skip: 'n' });
  for (const x of [-0.13, 0.13]) {
    K.box(x - 0.022, 0.37, 0.78, x + 0.022, 0.38, 1.03, 0x3a2a1a, { skip: 'n', keep: true });
    K.hexa([[x - 0.022, 0.12, 1.05], [x + 0.022, 0.12, 1.05], [x + 0.022, 0.12, 1.07], [x - 0.022, 0.12, 1.07], [x - 0.022, 0.38, 1.025], [x + 0.022, 0.38, 1.025], [x + 0.022, 0.38, 1.04], [x - 0.022, 0.38, 1.04]], 0x3a2a1a);
    K.box(x - 0.032, 0.2, 1.06, x + 0.032, 0.25, 1.075, 0xb98a35, { stuff: SKIN.BRASS, keep: true, skip: 'a' });
  }
  K.turn([0.33, 0.12, 0.92], 'x', [[0.045, 0], [0.05, 0.08, 0x9aa2aa, SKIN.IRON], [0.042, 0.08, 0xb8c0c8, SKIN.IRON], [0, 0.02, 0x5a626a, SKIN.IRON]], { sides: 8 });
  K.of();
  return pieces(K);
}

/** A log bench: a split trunk on two stub legs, bark below and pale cut wood on top. */
export function buildLogBench(seed = 1) {
  const K = new Joiner(seed + 80);
  const q = (i, k) => hash2(i, k, seed + 81);
  const [bark, wood] = [0x5f4128, 0xcfa468];
  const n = 7;
  const xs = [-1.3, -0.62, 0.1, 0.7, 1.3];
  // The bark side: half a trunk, not quite straight.
  const p = (i, j) => {
    const a = Math.PI + (j / n) * Math.PI;
    const r = 0.295 * (1 + (i % 4 ? (q(i * 8 + j, 1) - 0.5) * 0.14 : 0));
    return [xs[i], 0.485 + Math.sin(a) * r * 1.02 - (j === 0 || j === n ? 0.01 : 0), Math.cos(a) * r];
  };
  K.next();
  K.of(SKIN.ROUGH, [1, 0, 0]);
  for (let i = 0; i < 4; i++) for (let j = 0; j < n; j++) {
    const P = [p(i, j), p(i + 1, j), p(i + 1, j + 1), p(i, j + 1)];
    const a = Math.PI + ((j + 0.5) / n) * Math.PI;
    K.face([P[0], P[1], P[2]], [0, Math.sin(a), Math.cos(a)], shade(bark, 0.94 + q(i + j * 5, 2) * 0.16));
    K.face([P[0], P[2], P[3]], [0, Math.sin(a), Math.cos(a)], shade(bark, 0.94 + q(i + j * 5, 3) * 0.16));
  }
  // The seat, adzed flat, with a check run along it, and the two cut ends.
  K.next();
  K.of(SKIN.WOOD, [1, 0, 0]);
  for (let i = 0; i < 4; i++) {
    const [a, b, c, d] = [p(i, 0), p(i + 1, 0), p(i + 1, n), p(i, n)];
    const m = (u, v) => [(u[0] + v[0]) / 2, 0.5, (u[2] + v[2]) / 2 + 0.02];
    K.face([a, b, m(b, c), m(a, d)], [0, 1, 0], wood, { rims: [1, i === 3 ? 1 : 0, 0, i === 0 ? 1 : 0] });
    K.face([m(a, d), m(b, c), c, d], [0, 1, 0], shade(wood, 1.05), { rims: [0, i === 3 ? 1 : 0, 1, i === 0 ? 1 : 0] });
  }
  K.of(SKIN.DARK).face([[-0.9, 0.503, 0.05], [-0.2, 0.504, 0.03], [0.45, 0.503, 0.055], [-0.25, 0.504, 0.045]], [0, 1, 0], 0x6a4a2a);
  for (const i of [0, 4]) K.of(SKIN.END).face([...Array.from({ length: n + 1 }, (_, j) => p(i, j)), [xs[i], 0.5, 0.02]], [xs[i], 0, 0], shade(wood, 1.04), { rims: Array(n + 2).fill(1) });
  // Two stub legs let into it, moss along the north side.
  for (const x of [-0.8, 0.72]) for (const s of [-1, 1]) K.rod([x + s * 0.03, 0.028, s * 0.19], [x, 0.27, s * 0.11], [0.085, 0.075], 0x4e3520, { sides: 7, stuff: SKIN.ROUGH, ends: '' });
  for (const [x, j] of [[-0.95, 0], [-0.3, 0], [0.42, 0], [1.02, 6], [-0.5, 6]]) {
    const u = (x + 1.3) / 2.6;
    let i = 0;
    while (xs[i + 1] < x) i++;
    const [a, b] = [p(i, j), p(i, j + 1)];
    const at = (d, k) => [x + d, a[1] + (b[1] - a[1]) * k + (j ? -0.004 : 0), (a[2] + (b[2] - a[2]) * k) * 1.05];
    const w = 0.1 + q(Math.round(u * 40), 5) * 0.08;
    const [t0, t1] = j ? [1, 0.15] : [0, 0.85];
    K.next();
    K.of(SKIN.LEAF).face([at(-w, t0), at(w, t0), at(w * 0.7, (t0 + t1) / 2), at(w * 0.15, t1), at(-w * 0.5, (t0 * 2 + t1 * 3) / 5)], [0, -0.3, a[2]], [0x5f8a3c, 0x4c7432][i % 2]);
  }
  K.of();
  return pieces(K);
}

/** A mossy boulder for the pond's edge and the foot of the cliff: faceted stone, wet at the waterline. */
export function buildPondRock(seed = 1) {
  const w = (6 + hash2(seed, 1, 3) * 5) * 0.125 + 0.1;
  const d = (6 + hash2(seed, 2, 3) * 5) * 0.125 + 0.1;
  const h = (4 + hash2(seed, 3, 3) * 4.5) * 0.106;
  return buildSculptedRock({ seed, shape: ['split', 'boulder', 'slab', 'cluster'][Math.abs(seed | 0) % 4], w, d, h, vox: 0.0625, look: 'pond' });
}
