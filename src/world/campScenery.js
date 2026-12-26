import { SURFACE_GLSL, FALL_GLSL } from './waterDetail.js';
import * as THREE from 'three';
import { VoxelModel, fbm, hash2, hash3, mix, shade, smoothstep, valueNoise } from '../engine/voxel.js';
import { toonMaterial } from '../engine/materials.js';
import { withSkins } from '../engine/skins.js';
import { J, blob, bundle, cyl } from './models.js';
import { buildSculptedRock } from './rockSculpt.js';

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
  const mat = withSkins(toonMaterial({ vertexColors: true }));
  mat.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <fog_fragment>', `#ifdef USE_FOG
  float haze = 0.34 + smoothstep(fogNear, fogFar * 2.2, vFogDepth) * 0.5;
  gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, haze);
#endif`);
  };
  mat.customProgramCacheKey = () => 'campPeaks';
  return mat;
}

/**
 * The clearing's ground, with a voxel grain of its own: each column top is broken into finger-width cells of
 * slightly different tone, flecked with grit, so the large steps read as earth and worn stone instead of flat tiles.
 * It fades out with distance, where the cells would only shimmer.
 */
export function groundMaterial() {
  const mat = withSkins(toonMaterial({ vertexColors: true }));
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

/** A ring of stepped mountains behind the trees: forest low down, bare rock, then snow. */
export function buildCampPeaks(cell = 2) {
  const inner = CAMP_RADIUS - 0.4;
  const outer = 84;
  return columns(cell, -outer, outer, -outer, 16, (x, z) => {
    const r2 = x * x + z * z;
    return r2 > inner * inner && r2 < outer * outer;
  }, (x, z) => {
    const h = Math.round(peakHeight(x, z) / 1.2) * 1.2;
    const n = hash2(Math.floor(x), Math.floor(z), 5);
    let c;
    if (h > 21 + n * 5) c = shade(0xe4ecf4, 0.9 + n * 0.12);
    else if (h > 12 + n * 4) c = shade(mix(0x4a5870, 0x5f6c84, n), 1);
    else c = shade(mix(0x3a6e4a, 0x4a8050, n), 1);
    return { h, color: c, side: h > 12 ? shade(0x4c5874, 0.85 + n * 0.2) : shade(0x345c40, 0.9) };
  }, -2.5);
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
  const mat = withSkins(toonMaterial({ vertexColors: true }));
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
/* Voxel props                                                         */
/* ------------------------------------------------------------------ */

const STONE = (x, y, z, s) => J(mix(0x6a6e76, 0x8a8e94, hash3(x >> 1, y >> 1, z >> 1, s)), x, y, z, s, 0.08);

/** The hearth: a ring of rounded, soot-dark stones round a bed of ash and live coals. */
export function buildFireRing(seed = 3) {
  const M = new VoxelModel(64, 12, 64);
  const G = new VoxelModel(64, 12, 64);
  cyl(M, 32, 32, 0, 1, 21, (x, y, z) => (hash3(x, y, z, seed) > 0.45 ? J(0x3a3432, x, y, z, seed, 0.2) : J(0x57504a, x, y, z, seed, 0.15)));
  for (let x = 14; x < 50; x++)
    for (let z = 14; z < 50; z++) {
      const d = Math.hypot(x - 31.5, z - 31.5);
      if (d < 15 && hash3(x, 1, z, seed + 2) > 0.72) G.set(x, 1, z, hash3(x, 2, z, seed) > 0.5 ? 0xff5a14 : 0xffa030, true);
      else if (d < 17 && hash3(x, 1, z, seed + 4) > 0.7) M.set(x, 1, z, J(0x2a2624, x, 1, z, seed, 0.25));
    }
  const n = 11;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + hash2(i, 1, seed) * 0.2;
    const r = 24 + hash2(i, 2, seed) * 2.5;
    const rx = 4.4 + hash2(i, 3, seed) * 2.2;
    const ry = 3 + hash2(i, 4, seed) * 2.2;
    const rz = 4.2 + hash2(i, 5, seed) * 2;
    const cx = 32 + Math.cos(a) * r;
    const cz = 32 + Math.sin(a) * r;
    blob(M, cx, ry * 0.75, cz, rx, ry, rz, (x, y, z) => {
      const inward = Math.hypot(x - 32, z - 32) < r - 1;
      let c = STONE(x, y, z, seed + i);
      if (inward) c = mix(c, 0x26221f, 0.55); // soot on the fire side
      else if (y > ry * 1.25 && hash3(x, y, z, seed + 9) > 0.7) c = J(0x4e8f3c, x, y, z, seed, 0.1);
      return c;
    }, seed + i * 7, 0.45);
  }
  return bundle([[M, 0.0625, 32, 0, 32], [G, 0.0625, 32, 0, 32]]);
}

/** A carved stone brazier: stepped plinth, banded pillar, iron bowl of coals. Bowl rim at y = 1.56. */
export function buildBrazier(seed = 5) {
  const M = new VoxelModel(22, 28, 22);
  const s = (x, y, z) => STONE(x, y, z, seed);
  const dark = (x, y, z) => J(0x44464e, x, y, z, seed, 0.08);
  M.box(1, 0, 1, 21, 2, 21, dark);
  M.box(3, 2, 3, 19, 4, 19, s);
  M.box(6, 4, 6, 16, 17, 16, s);
  // Chamfer the pillar and cut a band of knotwork into it.
  for (let y = 4; y < 17; y++) for (const [x, z] of [[6, 6], [15, 6], [6, 15], [15, 15]]) M.clear(x, y, z);
  for (let i = 7; i < 15; i++) {
    const c = i % 2 ? 0xd6a83a : 0x8a6a22;
    for (const [x, z] of [[i, 6], [i, 15], [6, i], [15, i]]) M.set(x, 11, z, c);
    for (const [x, z] of [[i, 6], [i, 15], [6, i], [15, i]]) if (i % 3 === 0) M.set(x, 8, z, 0x3a3c44);
  }
  M.box(4, 17, 4, 18, 19, 18, dark);
  M.box(5, 19, 5, 17, 20, 17, s);
  const iron = (x, y, z) => J(0x25242a, x, y, z, seed, 0.12);
  cyl(M, 11, 11, 20, 21, 5, iron);
  cyl(M, 11, 11, 21, 23, 7.2, iron);
  cyl(M, 11, 11, 23, 25, 8.4, iron);
  for (let x = 2; x < 20; x++)
    for (let z = 2; z < 20; z++) if (Math.hypot(x - 10.5, z - 10.5) < 7.1) M.clear(x, 24, z);
  for (let x = 4; x < 18; x++)
    for (let z = 4; z < 18; z++) if (Math.hypot(x - 10.5, z - 10.5) < 6.6) M.set(x, 23, z, J(0x1c1a1c, x, 23, z, seed, 0.2));
  const G = new VoxelModel(22, 28, 22);
  for (let x = 4; x < 18; x++)
    for (let z = 4; z < 18; z++) if (Math.hypot(x - 10.5, z - 10.5) < 6.2 && hash3(x, 24, z, seed) > 0.4) G.set(x, 24, z, hash3(x, 3, z, seed) > 0.5 ? 0xff6a18 : 0xffb040, true);
  return bundle([[M, 0.0625, 11, 0, 11], [G, 0.0625, 11, 0, 11]]);
}

/** A camp lantern on its hook: four iron posts round amber glass with a flame in it, under a stepped cap. Hangs from y = 0. */
export function buildLantern(seed = 1) {
  const M = new VoxelModel(12, 20, 12);
  const G = new VoxelModel(12, 20, 12);
  const iron = (x, y, z) => J(0x2f2a30, x, y, z, seed, 0.16);
  const brass = (x, y, z) => J(0xb98a35, x, y, z, seed, 0.12);
  M.box(2, 0, 2, 10, 1, 10, iron);
  M.box(1, 1, 1, 11, 2, 11, brass);
  for (const [x, z] of [[2, 2], [9, 2], [2, 9], [9, 9]]) M.box(x, 2, z, x + 1, 11, z + 1, iron);
  M.box(1, 11, 1, 11, 12, 11, brass);
  M.box(2, 12, 2, 10, 13, 10, iron);
  M.box(3, 13, 3, 9, 14, 9, iron);
  M.box(4, 14, 4, 8, 15, 8, brass);
  M.box(5, 15, 5, 7, 20, 7, iron);
  for (let y = 2; y < 11; y++)
    for (let x = 3; x < 9; x++)
      for (let z = 3; z < 9; z++) {
        const heart = Math.hypot(x - 5.5, z - 5.5) + Math.abs(y - 5) * 0.45;
        G.set(x, y, z, heart < 3.1 ? 0xfff0b4 : heart < 4.4 ? 0xffb648 : 0xe07a22, true);
      }
  return bundle([[M, 0.032, 6, 20, 6], [G, 0.032, 6, 20, 6]]);
}

/** A weathered standing stone with a mossy cap and a column of glowing runes on its face. */
export function buildRuneStone(seed = 1, tall = 72) {
  const sx = 26;
  const sz = 18;
  const M = new VoxelModel(sx, tall + 2, sz);
  const G = new VoxelModel(sx, tall + 2, sz);
  for (let y = 0; y < tall; y++) {
    const k = y / tall;
    const taper = 1 - k * k * 0.42;
    const lean = Math.sin(k * 2.2 + seed) * 1.2;
    const hx = (sx / 2 - 1.5) * taper;
    const hz = (sz / 2 - 1.5) * taper;
    for (let x = 0; x < sx; x++)
      for (let z = 0; z < sz; z++) {
        const dx = Math.abs(x + 0.5 - sx / 2 - lean) / hx;
        const dz = Math.abs(z + 0.5 - sz / 2) / hz;
        const edge = Math.max(dx, dz) + (dx + dz) * 0.18;
        if (edge > 1.12 + (hash3(x >> 1, y >> 2, z >> 1, seed) - 0.5) * 0.22) continue;
        if (y > tall - 5 && hash3(x, y, z, seed + 3) > 0.55 + (tall - y) * 0.08) continue;
        let c = J(mix(0x4a4d58, 0x62666f, hash3(x >> 1, y >> 1, z >> 1, seed + 1)), x, y, z, seed, 0.07);
        if (hash3(x >> 2, y, z >> 2, seed + 5) > 0.9) c = shade(c, 0.72); // cracks
        if ((y > tall * 0.78 || y < 5) && hash3(x, y, z, seed + 6) > 0.52) c = J(0x447a36, x, y, z, seed, 0.12);
        M.set(x, y, z, c);
      }
  }
  // Runes: a column of glyphs cut into the front face and lit from within.
  const GLYPHS = [
    ['x.x', '.x.', 'x.x', '.x.', 'x.x'],
    ['xxx', 'x..', 'xx.', 'x..', 'x..'],
    ['.x.', 'xxx', '.x.', '.x.', 'x.x'],
    ['x.x', 'x.x', 'xxx', '..x', '..x'],
    ['xxx', '..x', '.x.', 'x..', 'xxx'],
  ];
  const rows = Math.floor((tall * 0.62) / 9);
  for (let r = 0; r < rows; r++) {
    const glyph = GLYPHS[(seed + r * 2) % GLYPHS.length];
    const y0 = Math.floor(tall * 0.16) + r * 9;
    const lean = Math.round(Math.sin((y0 / tall) * 2.2 + seed) * 1.2);
    for (let gy = 0; gy < 5; gy++)
      for (let gx = 0; gx < 3; gx++) {
        if (glyph[4 - gy][gx] !== 'x') continue;
        for (let px = 0; px < 2; px++) {
          const x = sx / 2 - 3 + gx * 2 + px + lean;
          const y = y0 + gy;
          // Find the front face here and set the rune into it.
          for (let z = sz - 1; z >= sz / 2; z--) {
            if (!M.has(x, y, z)) continue;
            M.clear(x, y, z);
            G.set(x, y, z, 0x6fe8ff, true);
            break;
          }
        }
      }
  }
  return bundle([[M, 0.0625, sx / 2, 0, sz / 2], [G, 0.0625, sx / 2, 0, sz / 2]]);
}

/** A rolled-out bedroll with a blanket and a pack at its head. */
export function buildBedroll(seed = 1, blanket = 0x8e2f2a) {
  const M = new VoxelModel(16, 8, 34);
  M.box(1, 0, 1, 15, 1, 33, (x, y, z) => J(0x6b5a3c, x, y, z, seed, 0.1));
  M.box(2, 1, 2, 14, 2, 32, (x, y, z) => J(0xcfc3a2, x, y, z, seed, 0.06));
  M.box(1, 1, 9, 15, 3, 30, (x, y, z) => J((z + (x >> 2)) % 6 < 1 ? 0xd6a83a : blanket, x, y, z, seed, 0.08));
  M.box(3, 2, 3, 13, 4, 8, (x, y, z) => J(0xe6dcc0, x, y, z, seed, 0.05)); // pillow
  blob(M, 8, 3, 31, 5, 3.4, 2.6, (x, y, z) => J(0x5a4028, x, y, z, seed, 0.12), seed, 0.25);
  M.box(7, 2, 30, 9, 6, 33, 0x3a2a1a);
  return bundle([[M, 0.0625, 8, 0, 17]]);
}

/** A log bench: a split trunk on two stub legs, bark below and pale cut wood on top. */
export function buildLogBench(seed = 1) {
  const M = new VoxelModel(44, 12, 12);
  for (let x = 1; x < 43; x++)
    for (let y = 3; y < 9; y++)
      for (let z = 1; z < 11; z++) {
        const d = Math.hypot((y - 3) * 1.25, z - 5.5);
        if (d > 5.2 + (hash3(x >> 2, y, z, seed) - 0.5) * 0.8) continue;
        const end = x < 3 || x > 40;
        let c = y === 8 || end ? J(d < 2.2 ? 0xc9a56a : 0xddb97c, x, y, z, seed, 0.07) : J(0x5a3d24, x, y, z, seed, 0.14);
        if (!end && y < 8 && hash3(x, y, z, seed + 2) > 0.9) c = 0x4e8f3c;
        M.set(x, y, z, c);
      }
  for (const x0 of [6, 33]) M.box(x0, 0, 3, x0 + 5, 3, 9, (x, y, z) => J(0x4a3220, x, y, z, seed, 0.14));
  return bundle([[M, 0.0625, 22, 0, 6]]);
}

/** A mossy boulder for the pond's edge and the foot of the cliff: faceted stone, wet at the waterline. */
export function buildPondRock(seed = 1) {
  const w = (6 + hash2(seed, 1, 3) * 5) * 0.125 + 0.1;
  const d = (6 + hash2(seed, 2, 3) * 5) * 0.125 + 0.1;
  const h = (4 + hash2(seed, 3, 3) * 4.5) * 0.106;
  return buildSculptedRock({ seed, shape: ['split', 'boulder', 'slab', 'cluster'][Math.abs(seed | 0) % 4], w, d, h, vox: 0.0625, look: 'pond' });
}
