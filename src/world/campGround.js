import * as THREE from 'three';
import { toonMaterial } from '../engine/materials.js';
import { hash2, valueNoise } from '../engine/voxel.js';
import { NOISE_GLSL, SHAPE_GLSL, lin } from './denCraft.js';

/**
 * The ground of the hunter camp: one eased skin over the clearing's heights. What it is made of (turf, trodden earth,
 * stone, sand, the pond's bed) is laid into its corners, and drawn on it to the pixel: blades that lie with the lie of the
 * land, whole flagstones with moss in their joints, pebbles pressed into the earth, soot round the fire, beds in the cliff.
 */

const KIND = { grass: -1, dirt: 0, slab: 0, rock: 1, sand: 2, bed: 3 };

/** `height(x, z)` and `surface(x, z, h)` of the clearing out to `R`, as a mesh with a corner every `cell` metres. */
export function easedGround({ R, cell, height, surface }) {
  const N = Math.ceil((R * 2) / cell) + 1;
  const at = (i) => -R + i * cell;
  const near = (i, j) => Math.hypot(at(i), at(j)) <= R + cell * 0.5;
  const H = new Float32Array(N * N);
  const W = new Float32Array(N * N * 4);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    if (Math.hypot(at(i), at(j)) > R + cell * 2) continue;
    const k = i + j * N;
    H[k] = height(at(i), at(j));
    const kind = KIND[surface(at(i), at(j), H[k]).kind];
    if (kind >= 0) W[k * 4 + kind] = 1;
  }
  const h = (i, j) => H[Math.max(0, Math.min(N - 1, i)) + Math.max(0, Math.min(N - 1, j)) * N];
  const index = new Int32Array(N * N).fill(-1);
  const [pos, nor, col, land, idx] = [[], [], [], [], []];
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    if (!near(i, j)) continue;
    index[i + j * N] = pos.length / 3;
    const [x, z, y] = [at(i), at(j), h(i, j)];
    const [gx, gz] = [(h(i + 1, j) - h(i - 1, j)) / (cell * 2), (h(i, j + 1) - h(i, j - 1)) / (cell * 2)];
    const l = Math.hypot(gx, 1, gz);
    // A steep face is rough: it bulges and draws in, so a cliff is no curtain.
    const steep = Math.max(0, Math.min(1, (Math.hypot(gx, gz) - 1.2) / 2));
    const out = steep ? (valueNoise(x * 0.9, y * 0.8 + z * 0.3, 71) - 0.42) * 0.9 * steep : 0;
    pos.push(x - (gx / l) * out, y, z - (gz / l) * out);
    const wild = steep * 0.7;
    const n = [-gx / l + (hash2(i, j, 5) - 0.5) * wild, 1 / l + (hash2(i, j, 6) - 0.5) * wild * 0.5, -gz / l + (hash2(i, j, 7) - 0.5) * wild];
    const m = Math.hypot(...n);
    nor.push(n[0] / m, n[1] / m, n[2] / m);
    // Hollows and the feet of banks lie in shade.
    const bowl = (h(i + 2, j) + h(i - 2, j) + h(i, j + 2) + h(i, j - 2)) / 4 - y;
    const shade = 1 - Math.max(0, Math.min(0.34, bowl * 0.5));
    col.push(shade, shade, shade);
    for (let q = 0; q < 4; q++) {
      let s = 0;
      for (let v = -1; v <= 1; v++) for (let u = -1; u <= 1; u++) {
        const [a, b] = [Math.max(0, Math.min(N - 1, i + u)), Math.max(0, Math.min(N - 1, j + v))];
        s += W[(a + b * N) * 4 + q] * (u || v ? 0.09 : 0.28);
      }
      land.push(s);
    }
  }
  for (let j = 0; j < N - 1; j++) for (let i = 0; i < N - 1; i++) {
    const [a, b, c, d] = [index[i + j * N], index[i + 1 + j * N], index[i + 1 + (j + 1) * N], index[i + (j + 1) * N]];
    if (a < 0 || b < 0 || c < 0 || d < 0) continue;
    // Cut each square along the diagonal that lies closest to the land.
    if (Math.abs(pos[a * 3 + 1] - pos[c * 3 + 1]) < Math.abs(pos[b * 3 + 1] - pos[d * 3 + 1])) idx.push(a, d, c, a, c, b);
    else idx.push(a, d, b, b, d, c);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('aLand', new THREE.Float32BufferAttribute(land, 4));
  g.setIndex(pos.length / 3 > 65535 ? new THREE.Uint32BufferAttribute(idx, 1) : new THREE.Uint16BufferAttribute(idx, 1));
  g.computeBoundingSphere();
  return g;
}

const c3 = (hex) => `vec3(${lin(hex).map((v) => v.toFixed(4)).join(', ')})`;

const HEAD = `
varying vec3 vCampP;
varying vec3 vCampN;
varying vec4 vLand;
${NOISE_GLSL}
${SHAPE_GLSL}
/** The flagstone under p: how far in from its edge (x), its own number (y) and its middle (zw), in stones. */
vec4 flagAt(vec2 p){
  vec2 i = floor(p); vec2 f = fract(p); float a = 9.0; float b = 9.0; float id = 0.0; vec2 mid = p;
  for (int z = -1; z <= 1; z++) for (int x = -1; x <= 1; x++) {
    vec2 c = vec2(float(x), float(z));
    vec2 s = c + 0.18 + 0.64 * vec2(h21(i + c + 2.1), h21(i + c + 23.7));
    float d = dot(s - f, s - f);
    if (d < a) { b = a; a = d; id = h21(i + c + 5.3); mid = i + s; } else if (d < b) b = d;
  }
  return vec4(sqrt(b) - sqrt(a), id, mid);
}
/** 1 where a flagstone whose middle is at c was laid: the ring round the fire, and the way that widens to the gate. */
float laid(vec2 c){
  float rag = (vn(c * 1.3 + 40.0) - 0.5) * 1.1;
  float d = length(c);
  float k = clamp((-c.y - 14.0) / 7.5, 0.0, 1.0);
  float way = step(c.y, -6.4) * step(-31.0, c.y) * step(abs(c.x), 1.9 + k * k * 5.5 + rag);
  return max(way, step(2.3, d) * step(d, 4.7 + rag * 0.5));
}
vec3 campGround(vec2 p, vec3 at, vec3 up, vec4 land){
  aa = max(length(fwidth(p)) * 0.7, 1e-4);
  float fineOn = clamp(1.35 - aa * 26.0, 0.0, 1.0);
  float big = vn(p * 0.22 + 60.0); float mid = vn(p * 0.95 + 9.0); float small = vn(p * 4.3); float grit = vn(p * 19.0);
  // Turf: blades that lie with the lie of the land, darker where it is thick, clover and a few fallen leaves in it.
  vec2 lie = turned(big * 5.0) * p;
  float blade = vn(lie * vec2(31.0, 6.5)) * 0.6 + vn(lie * vec2(57.0, 12.0) + 5.0) * 0.4;
  vec3 turf = mix(${c3(0x356b2c)}, ${c3(0x6cae4c)}, clamp(big * 0.55 + mid * 0.5 - 0.06, 0.0, 1.0));
  turf *= 1.0 + (blade - 0.5) * 0.85 * fineOn + (small - 0.5) * 0.3;
  vec2 leaf = plates(p * 2.6 + 11.0);
  float down = step(0.955, leaf.y) * within((0.34 - leaf.x) * 0.38) * clamp(1.6 - aa * 9.0, 0.0, 1.0);
  turf = mix(turf, mix(${c3(0x9a7a34)}, ${c3(0xa8562c)}, h21(vec2(leaf.y * 91.0, 3.0))), down * 0.85);
  // Trodden earth: hollows of damp, grit, and pebbles pressed into it.
  vec3 earth = mix(${c3(0x4e3824)}, ${c3(0x8a6844)}, clamp(mid * 0.5 + small * 0.5, 0.0, 1.0));
  earth *= 1.0 + (grit - 0.5) * 0.4 * fineOn;
  vec2 peb = plates(p * 4.2);
  float stone = step(0.84, peb.y) * within((0.3 - peb.x) * 0.24) * clamp(1.5 - aa * 14.0, 0.0, 1.0);
  earth = mix(earth, ${c3(0x8d867c)} * (0.7 + 0.5 * h21(vec2(peb.y * 77.0, 1.0))) * (0.8 + 0.4 * smoothstep(0.3, 0.75, peb.x)), stone);
  float bare = smoothstep(0.38, 0.6, land.x + (small - 0.5) * 0.55 + (mid - 0.5) * 0.3 + (blade - 0.5) * 0.25);
  vec3 c = mix(turf, earth, bare);
  // Flagstones, whole ones, each with its own tone, a worn face, a lit and a shaded lip, and moss and earth between.
  const float S = 1.42;
  vec2 bent = p + (vec2(vn(p * 1.9), vn(p * 1.9 + 31.0)) - 0.5) * 0.24;
  vec4 f = flagAt(bent / S);
  float here = laid(f.zw * S) * step(0.13, f.y);
  if (here > 0.5) {
    float in_ = (f.x - 0.1 - small * 0.05) * S * 0.6;
    vec3 slab = mix(${c3(0x565459)}, ${c3(0x858078)}, h21(vec2(f.y * 53.0, 7.0)));
    slab = mix(slab, ${c3(0x7a6c5c)}, step(0.72, h21(vec2(f.y * 31.0, 2.0))) * 0.6);
    slab *= 0.86 + small * 0.2 + mid * 0.12 + (grit - 0.5) * 0.22 * fineOn;
    float e = flagAt((bent - vec2(0.03, 0.05)) / S).x;
    slab *= 1.0 + clamp((e - f.x) * 9.0, -0.4, 0.45) * (1.0 - smoothstep(0.02, 0.16, in_));
    float split = step(0.62, h21(vec2(f.y * 17.0, 4.0))) * within(abs(vn(p * 1.7 + f.y * 40.0) - 0.5) * 0.45 - 0.006) * clamp(1.4 - aa * 22.0, 0.0, 1.0);
    slab *= 1.0 - split * 0.55;
    vec3 joint = mix(${c3(0x2e251c)}, ${c3(0x4c7a34)}, smoothstep(0.42, 0.62, mid * 0.6 + small * 0.4)) * (0.8 + blade * 0.4);
    float grown = smoothstep(0.62, 0.8, mid + (small - 0.5) * 0.5) * (1.0 - smoothstep(0.0, 0.16, in_));
    c = mix(joint, mix(slab, turf * 0.8, grown * 0.75), within(-in_));
  }
  // The pond's shore: sand, and the wet bed below the waterline.
  vec3 sand = mix(${c3(0x8d7d54)}, ${c3(0xb8a676)}, small * 0.6 + mid * 0.4) * (1.0 + (grit - 0.5) * 0.3 * fineOn);
  c = mix(c, sand, smoothstep(0.36, 0.6, land.z + land.w + (small - 0.5) * 0.4));
  vec3 bed = mix(${c3(0x2b4c54)}, ${c3(0x4c7466)}, small) * (0.8 + 0.4 * smoothstep(0.05, 0.4, plates(p * 2.2).x));
  c = mix(c, bed, smoothstep(0.3, 0.7, land.w));
  // Bare rock on the cliff and the steep banks, in beds that dip, with moss on whatever lies level.
  float steep = smoothstep(0.3, 0.52, 1.0 - up.y + (small - 0.5) * 0.16);
  float rocky = max(smoothstep(0.42, 0.62, land.y + (small - 0.5) * 0.4), steep);
  if (rocky > 0.01) {
    float y = at.y + p.x * 0.09 + (vn(vec2(p.x * 0.5, at.y)) - 0.5) * 0.5;
    float layer = floor(y * 2.1); float in2 = fract(y * 2.1);
    vec3 rock = mix(${c3(0x4a4e58)}, ${c3(0x858a90)}, h21(vec2(layer, 3.0)) * 0.6 + small * 0.4);
    float side = abs(p.x) + p.y * 0.4;
    rock *= 0.82 + 0.3 * vn(vec2(side * 1.6 + layer * 7.0, y * 3.0)) + (vn(vec2(side * 12.0, y * 9.0)) - 0.5) * 0.25 * fineOn;
    rock *= 1.0 - 0.5 * within((min(in2, 1.0 - in2) - 0.05) * 0.4);
    rock = mix(rock, turf * 0.85, smoothstep(0.7, 0.92, up.y + (mid - 0.5) * 0.4) * 0.85);
    c = mix(c, rock, rocky);
  }
  // Soot and ash round the hearth.
  float d = length(p) + (small - 0.5) * 0.7;
  c = mix(c, ${c3(0x1c1816)}, (1.0 - smoothstep(1.3, 2.7, d)) * 0.82);
  c = mix(c, ${c3(0x9a948c)}, (1.0 - smoothstep(1.2, 2.9, d)) * smoothstep(0.66, 0.8, grit) * 0.4 * fineOn);
  return c;
}`;

/** The camp's ground, lit like everything else in the world. */
export function groundMaterial() {
  const mat = toonMaterial({ vertexColors: true });
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 aLand;\nvarying vec3 vCampP;\nvarying vec3 vCampN;\nvarying vec4 vLand;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvCampP = position; vCampN = normal; vLand = aLand;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${HEAD}`)
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= campGround(vCampP.xz, vCampP, normalize(vCampN), vLand);');
  };
  mat.customProgramCacheKey = () => 'campGround2';
  return mat;
}
