import * as THREE from 'three';
import { clamp, hash2, smoothstep, valueNoise } from '../engine/voxel.js';
import { TILE, injectCloudShadows, toonMaterial } from '../engine/materials.js';
import { LAYER, SHEET_MEAN, topLayer } from '../engine/groundSheet.js';
import { W, WATER_Y, ZONE } from './terrain.js';
import { drawnData } from './landBlend.js';
import { CoverSlots } from './coverSlots.js';
import { CoverQueue } from './coverQueue.js';
import { shiftAt } from './relax.js';

/**
 * What grows and lies on the ground close to the hunter: blades of grass, the leafy things of the forest floor,
 * pebbles, lumps of snow and cinders.
 *
 * Each piece's place, size and colour come from its world position and the ground drawn there, so everybody
 * standing in a meadow sees the same grass. Only how far out it is drawn follows the hunter, as with any detail:
 * it shrinks into the ground at the edge of the ring instead of popping. It is cover and nothing more; it blocks
 * no step, no shot and no pick-up, and it stays shorter than anything that lies on the ground to be found.
 *
 * Three instanced meshes draw all of it, filled from small chunks that are worked out once and kept.
 */

const CHUNK = 8;
/** How far out it is drawn per graphics quality, and how much of it. */
export const COVER_REACH = { low: 0, medium: 24, high: 34 };
const KINDS = ['blade', 'leaf', 'stone'];
const ROOM = { blade: 12000, leaf: 2600, stone: 2600 };
/** Floats per piece: x, y, z, turn, then red, green, blue, size. */
const STRIDE = 8;
/** Chunks built in one go while the hunter moves. */
const PER_STEP = 5;
const KEEP = 260;

const fract = (v) => v - Math.floor(v);
/** The ground shader's own noise (materials.js), so the blades follow the same lush and dry patches. */
function gdHash(x, y) {
  let a = fract(x * 0.1031);
  let b = fract(y * 0.103);
  const d = a * (b + 33.33) + b * (a + 33.33);
  a += d;
  b += d;
  return fract((a + b) * a);
}
function gdNoise(x, y) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  let fx = x - ix;
  let fy = y - iy;
  fx = fx * fx * (3 - 2 * fx);
  fy = fy * fy * (3 - 2 * fy);
  const top = gdHash(ix, iy) * (1 - fx) + gdHash(ix + 1, iy) * fx;
  const low = gdHash(ix, iy + 1) * (1 - fx) + gdHash(ix + 1, iy + 1) * fx;
  return top * (1 - fy) + low * fy;
}

/** The mean colour of a ground sheet, in linear light. */
const meanOf = (layer) => SHEET_MEAN[layer];

/**
 * What each ground carries, as pieces per cell: blades, leaves, stones. `colour` is what the stones are made of,
 * as a share of the ground's own colour.
 */
const CARRIES = {
  [LAYER.GRASS]: { blade: 2.3, leaf: 0.16, stone: 0.025, colour: [1.6, 1.0, 1.9] },
  [LAYER.MOSS]: { blade: 0.7, leaf: 0.12, stone: 0.16, colour: [1.05, 1.0, 1.1] },
  [LAYER.FROST]: { blade: 0.9, leaf: 0, stone: 0.06, colour: [1.1, 1.1, 1.12] },
  [LAYER.SNOW]: { blade: 0.035, leaf: 0, stone: 0.12, colour: [1.05, 1.06, 1.08] },
  [LAYER.SAND]: { blade: 0.03, leaf: 0, stone: 0.12, colour: [0.86, 0.8, 0.78] },
  [LAYER.DIRT]: { blade: 0.1, leaf: 0.05, stone: 0.22, colour: [1.5, 1.7, 2.0] },
  [LAYER.PATH]: { blade: 0.03, leaf: 0, stone: 0.18, colour: [0.95, 1.05, 1.25] },
  [LAYER.GRAVEL]: { blade: 0.06, leaf: 0, stone: 0.4, colour: [1.05, 1.05, 1.05] },
  [LAYER.STONE]: { blade: 0.05, leaf: 0, stone: 0.16, colour: [1.05, 1.05, 1.05] },
  [LAYER.DARK]: { blade: 0, leaf: 0, stone: 0.16, colour: [1.2, 1.2, 1.2] },
  [LAYER.ASH]: { blade: 0, leaf: 0, stone: 0.16, colour: [0.7, 0.7, 0.72] },
  [LAYER.CINDER]: { blade: 0, leaf: 0, stone: 0.22, colour: [0.8, 0.8, 0.85] },
  [LAYER.BASALT]: { blade: 0, leaf: 0, stone: 0.14, colour: [1.3, 1.3, 1.35] },
};
const BARE = new Set([ZONE.WATER, ZONE.LAKE, ZONE.FARM, ZONE.GATE, ZONE.MINE]);

/** The height of the drawn ground at a grid corner of cell (x, z), as terrain.js draws it. */
function cornerOf(d, x, z, vx, vz, smooth) {
  const { H, top } = d;
  const own = H[z * W + x];
  if (smooth) return (H[vz * W + vx] + H[vz * W + vx - 1] + H[(vz - 1) * W + vx] + H[(vz - 1) * W + vx - 1]) / 4;
  let y = own;
  for (let k = 0; k < 4; k++) {
    const j = (vz - (k >> 1)) * W + vx - (k & 1);
    const drop = own - H[j];
    if (drop > 0 && drop <= 1.001 && H[j] >= WATER_Y + 0.02 && top[j] !== TILE.LAVA) y = Math.min(y, H[j]);
  }
  return y;
}

/** The pieces of one chunk of ground, as flat arrays per kind. Exported for tests. */
export function coverChunk(land, cx, cz, { blocked = null, density = 1, precision = Float32Array } = {}) {
  const out = { blade: [], leaf: [], stone: [] };
  const d = drawnData(land);
  const { H, zone, top, tint, forest, dry } = d;
  const smooth = !!d.smooth || !!land.desert;
  const moved = [0, 0];
  for (let gz = cz * CHUNK; gz < cz * CHUNK + CHUNK; gz++) {
    for (let gx = cx * CHUNK; gx < cx * CHUNK + CHUNK; gx++) {
      const x = gx - land.x0;
      const z = gz - land.z0;
      if (x < 1 || z < 1 || x >= W - 1 || z >= W - 1) continue;
      const i = z * W + x;
      const water = d.water?.[i] > -90 ? d.water[i] : WATER_Y;
      if (BARE.has(zone[i]) || H[i] < water + 0.03 || dry?.[i]) continue;
      const layer = topLayer(top[i]);
      const has = CARRIES[layer];
      if (!has) continue;
      let steep = 0;
      let mixed = false;
      for (const j of [i - 1, i + 1, i - W, i + W]) {
        steep = Math.max(steep, Math.abs(H[j] - H[i]));
        if (topLayer(top[j]) !== layer) mixed = true;
      }
      if (steep > 1.05) continue;
      const cy = [cornerOf(d, x, z, x, z, smooth), cornerOf(d, x, z, x, z + 1, smooth), cornerOf(d, x, z, x + 1, z + 1, smooth), cornerOf(d, x, z, x + 1, z, smooth)];
      const wood = clamp(forest ? forest[i] : 0, 0, 1);
      // Grass stands in drifts, thick in one place and grazed short in the next.
      const drift = valueNoise(gx * 0.17, gz * 0.17, 5801) * 0.65 + valueNoise(gx * 0.052, gz * 0.052, 5803) * 0.35;
      const lushness = smoothstep(0.26, 0.74, drift);
      const turf = layer === LAYER.GRASS;
      const mean = meanOf(turf || layer === LAYER.MOSS || layer === LAYER.DIRT || layer === LAYER.PATH || layer === LAYER.GRAVEL || layer === LAYER.STONE ? LAYER.GRASS : layer);
      const own = meanOf(layer);
      const tr = tint[i * 3];
      const tg = tint[i * 3 + 1];
      const tb = tint[i * 3 + 2];
      for (const kind of KINDS) {
        let n = has[kind] * density;
        if (kind === 'blade') n *= (0.3 + 1.5 * lushness) * (turf ? 1 - wood * 0.55 : 1);
        else if (kind === 'leaf') n *= 0.35 + wood * 4.2;
        else if (mixed) n *= 0.4;
        if (zone[i] === ZONE.TOWN) n *= 0.55;
        const salt = kind === 'blade' ? 5811 : kind === 'leaf' ? 5821 : 5831;
        const count = Math.floor(n + hash2(gx, gz, salt));
        for (let k = 0; k < count; k++) {
          const u = hash2(gx * 7 + k, gz, salt + 1);
          const v = hash2(gx, gz * 7 + k, salt + 2);
          const r = hash2(gx * 5 + k, gz * 3, salt + 3);
          const s = hash2(gx * 3, gz * 5 + k, salt + 4);
          const at = land.shift ? shiftAt(land.shift, W, W, x + u, z + v, moved) : moved;
          const px = gx + u + at[0];
          const pz = gz + v + at[1];
          if (blocked?.(px, pz)) continue;
          // The cell is two triangles, split from its first corner to its third.
          const y = v > u ? cy[0] + (cy[1] - cy[0]) * v + (cy[2] - cy[1]) * u : cy[0] + (cy[3] - cy[0]) * u + (cy[2] - cy[3]) * v;
          let c;
          let size;
          if (kind === 'stone') {
            const shade = 0.82 + r * 0.36;
            c = [own[0] * tr * has.colour[0] * shade, own[1] * tg * has.colour[1] * shade, own[2] * tb * has.colour[2] * shade];
            size = 0.55 + s * s * 0.75;
          } else {
            const broad = gdNoise(px * 0.085 + 71, pz * 0.085 + 71) * 0.65 + gdNoise(px * 0.23 + 5, pz * 0.23 + 5) * 0.35;
            const sunny = smoothstep(0.54, 0.78, broad) * 0.6;
            const lush = smoothstep(0.46, 0.22, broad) * 0.65;
            const g = [1 + sunny * 0.14 - lush * 0.22, 1 + sunny * 0.04 - lush * 0.08, 1 - sunny * 0.3 - lush * 0.12];
            const shade = 0.9 + r * 0.3;
            const base = kind === 'leaf' ? [mean[0] * 0.62, mean[1] * 0.86, mean[2] * 0.95] : mean;
            c = [base[0] * tr * g[0] * shade, base[1] * tg * g[1] * shade, base[2] * tb * g[2] * shade];
            if (layer === LAYER.SAND || layer === LAYER.SNOW) c = [0.42 * shade, 0.33 * shade, 0.13 * shade];
            else if (!turf && layer !== LAYER.MOSS && layer !== LAYER.FROST) c = [mean[0] * 1.15 * shade, mean[1] * 0.95 * shade, mean[2] * 0.8 * shade];
            else if (turf && s > 0.93) c = [c[1] * 1.15, c[1] * 1.0, c[2] * 0.9];
            size = kind === 'leaf' ? 0.8 + s * 0.65 : (0.78 + s * 0.55) * (0.8 + lushness * 0.48);
          }
          out[kind].push(px, y, pz, r * 6.283 + s * 3, c[0], c[1], c[2], size);
        }
      }
    }
  }
  for (const kind of KINDS) out[kind] = precision.from(out[kind]);
  return out;
}

/* ------------------------------------------------ the pieces ------------------------------------------------ */

function sheetGeometry(build) {
  const pos = [];
  const tip = [];
  const idx = [];
  const quad = (p, t) => {
    const b = pos.length / 3;
    for (let k = 0; k < 4; k++) {
      pos.push(...p[k]);
      tip.push(t[k]);
    }
    idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
  };
  build(quad);
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(pos.length).map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  g.setAttribute('aTip', new THREE.Float32BufferAttribute(tip, 1));
  g.setIndex(idx);
  return g;
}

const PX = 1 / 16;

/** A tuft: blades that arch over and close to a point, and one stalk that has gone to seed. */
function bladeGeometry() {
  return sheetGeometry((quad) => {
    for (let k = 0; k < 6; k++) {
      const a = k * 2.399 + 0.4;
      const r = 0.05 + (k % 3) * 0.075;
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      const seed = k === 0;
      const h = [0.37, 0.24, 0.29, 0.2, 0.31, 0.17][k];
      const w = PX * (seed ? 0.2 : k % 2 ? 0.46 : 0.56);
      const f = a + 1.1 + k;
      const fx = Math.cos(f) * w;
      const fz = Math.sin(f) * w;
      // Up two thirds of the way, then over to a point.
      const m = h * (seed ? 0.72 : 0.62);
      const lx = Math.cos(a) * h * (seed ? 0.1 : 0.16);
      const lz = Math.sin(a) * h * (seed ? 0.1 : 0.16);
      const out = seed ? 2.2 : 3.1;
      const b = seed ? 2.3 : 0.92;
      quad([[x - fx, -0.03, z - fz], [x + fx, -0.03, z + fz], [x + fx * 0.92 + lx, m, z + fz * 0.92 + lz], [x - fx * 0.92 + lx, m, z - fz * 0.92 + lz]], [0, 0, 0.62, 0.62]);
      quad([[x - fx * b + lx, m, z - fz * b + lz], [x + fx * b + lx, m, z + fz * b + lz], [x + fx * 0.16 + lx * out, h, z + fz * 0.16 + lz * out], [x - fx * 0.16 + lx * out, h, z - fz * 0.16 + lz * out]], seed ? [0.9, 0.9, 1.25, 1.25] : [0.62, 0.62, 1, 1]);
    }
  });
}

/** A rosette of the forest floor: leaves with a crease down the middle, broad past half way and closing to a point. */
function leafGeometry() {
  return sheetGeometry((quad) => {
    for (let k = 0; k < 6; k++) {
      const a = k * 1.0472 + 0.2;
      const c = Math.cos(a);
      const s = Math.sin(a);
      const w = PX * 0.98;
      const l = k % 2 ? 0.25 : 0.33;
      const up = k % 2 ? 0.2 : 0.13;
      const at = (out, y, side) => [c * l * out - s * side, y, s * l * out + c * side];
      for (const q of [-1, 1]) {
        // Each half leans up from the crease, so the leaf catches the light on one side.
        const lit = q > 0 ? 0.12 : -0.08;
        quad([at(0, 0, 0), at(0.62, up, 0), at(0.55, up + 0.02, w * q), at(0.16, up * 0.32, w * 0.35 * q)], [0, 0.55 + lit, 0.75 + lit, 0.25]);
        quad([at(0.62, up, 0), at(1.05, up * 0.68, 0), at(1.05, up * 0.68, 0), at(0.55, up + 0.02, w * q)], [0.55 + lit, 1, 1, 0.75 + lit]);
      }
    }
  });
}

/** Three pebbles with worn shoulders, turned different ways. */
function stoneGeometry() {
  return sheetGeometry((quad) => {
    const pebble = (x, z, w, h, d, turn) => {
      const co = Math.cos(turn);
      const si = Math.sin(turn);
      const at = (u, y, v) => [x + u * co - v * si, y, z + u * si + v * co];
      const ring = (k, y) => [at((-w / 2) * k, y, (-d / 2) * k), at((-w / 2) * k, y, (d / 2) * k), at((w / 2) * k, y, (d / 2) * k), at((w / 2) * k, y, (-d / 2) * k)];
      const foot = ring(1, -0.03);
      const top = ring(0.62, h);
      quad(top, [1, 0.94, 1, 1.06]);
      const light = [0.42, 0.6, 0.66, 0.4];
      for (let i = 0; i < 4; i++) {
        const n = (i + 1) % 4;
        quad([foot[i], foot[n], top[n], top[i]], [light[i] - 0.4, light[i] - 0.4, light[i] + 0.12, light[i] + 0.12]);
      }
    };
    pebble(0, 0, PX * 3.3, PX * 1.7, PX * 2.7, 0.3);
    pebble(PX * 2.8, PX * 1.2, PX * 1.9, PX, PX * 1.8, 1.1);
    pebble(-PX * 1.4, PX * 2.7, PX * 1.5, PX * 0.8, PX * 1.5, 0.7);
  });
}

const uniforms = { uCoverAt: { value: new THREE.Vector4(0, 0, 1, 0) }, uCoverTime: { value: 0 } };

function coverMaterial() {
  const m = toonMaterial({ side: THREE.DoubleSide });
  m.name = 'ground-cover';
  m.onBeforeCompile = (shader) => {
    injectCloudShadows(shader);
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
attribute vec4 iAt;
attribute vec4 iTone;
attribute float aTip;
uniform vec4 uCoverAt;
uniform float uCoverTime;
varying vec3 vCover;`)
      .replace('#include <begin_vertex>', `
float cs = cos(iAt.w);
float sn = sin(iAt.w);
float grow = 1.0 - smoothstep(uCoverAt.z * 0.72, uCoverAt.z, distance(iAt.xz, uCoverAt.xy));
vec3 transformed = vec3(position.x * cs - position.z * sn, position.y, position.x * sn + position.z * cs) * iTone.w * vec3(1.0, grow, 1.0);
#ifdef COVER_SWAYS
float gust = sin(uCoverTime * 0.9 + iAt.x * 0.21 + iAt.z * 0.13) * 0.5 + sin(uCoverTime * 2.3 + iAt.x * 0.9 - iAt.z * 0.7) * 0.28 + 0.35;
transformed.xz += vec2(0.8, 0.42) * gust * aTip * aTip * 0.075;
#endif
transformed += iAt.xyz;
vCover = iTone.rgb * mix(COVER_ROOT, COVER_TIP, aTip);`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vCover;')
      .replace('#include <color_fragment>', 'diffuseColor.rgb *= vCover;')
      // Lit as the ground it stands on, whichever side faces the eye, so it never flickers against it.
      .replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal);\nvec3 nonPerturbedNormal = normal;');
  };
  return m;
}

/**
 * Grass for a den under the open sky, on ground of its own: `tufts` lists { x, y, z, yaw, color: [r, g, b] in linear light,
 * size } in world metres. The same blades as the world's, drawn as near the hunter and bent by the same wind.
 */
export function meadowField(tufts, name) {
  const g = bladeGeometry();
  const at = new THREE.InstancedInterleavedBuffer(new Float32Array(tufts.flatMap((t) => [t.x, t.y, t.z, t.yaw, ...t.color, t.size])), STRIDE);
  g.setAttribute('iAt', new THREE.InterleavedBufferAttribute(at, 4, 0));
  g.setAttribute('iTone', new THREE.InterleavedBufferAttribute(at, 4, 4));
  g.instanceCount = tufts.length;
  const m = coverMaterial();
  m.defines = { ...m.defines, COVER_ROOT: '0.66', COVER_TIP: '1.42', COVER_SWAYS: '' };
  m.customProgramCacheKey = () => 'ground-cover-blade';
  const mesh = new THREE.Mesh(g, m);
  mesh.name = name;
  mesh.frustumCulled = false;
  mesh.receiveShadow = true;
  return mesh;
}

export class GroundCover {
  constructor(world, createWorker = null) {
    this.ahead = new CoverQueue(createWorker);
    this.world = world;
    this.group = new THREE.Group();
    this.group.name = 'ground-cover';
    this.chunks = new Map();
    // Keep speculative work separate. Only the normal near-first pass may promote pieces
    // into the visible ring or refresh the 260-chunk backtracking cache.
    this.prepared = new Map();
    this.key = '';
    this.meshes = {};
    const make = { blade: bladeGeometry, leaf: leafGeometry, stone: stoneGeometry };
    for (const kind of KINDS) {
      const g = make[kind]();
      const at = new THREE.InstancedInterleavedBuffer(new Float32Array(ROOM[kind] * STRIDE), STRIDE);
      at.setUsage(THREE.DynamicDrawUsage);
      g.setAttribute('iAt', new THREE.InterleavedBufferAttribute(at, 4, 0));
      g.setAttribute('iTone', new THREE.InterleavedBufferAttribute(at, 4, 4));
      g.instanceCount = 0;
      const m = coverMaterial();
      m.defines = { ...m.defines, COVER_ROOT: kind === 'stone' ? '0.62' : '0.66', COVER_TIP: kind === 'stone' ? '1.12' : '1.42', ...(kind === 'stone' ? {} : { COVER_SWAYS: '' }) };
      m.customProgramCacheKey = () => `ground-cover-${kind}`;
      const mesh = new THREE.Mesh(g, m);
      mesh.name = `ground-cover-${kind}`;
      mesh.frustumCulled = false;
      mesh.castShadow = false;
      mesh.receiveShadow = true;
      mesh.matrixAutoUpdate = false;
      mesh.visible = false;
      this.group.add(mesh);
      this.meshes[kind] = { mesh, slots: new CoverSlots(at) };
    }
  }

  /** True where something stands, so no grass grows up through a floor or a trunk. */
  blocked(x, z) {
    const list = this.world.buckets?.get(Math.floor(x / 4) + ',' + Math.floor(z / 4));
    if (list) {
      for (const c of list) {
        if (c.type === 'c' ? (x - c.x) ** 2 + (z - c.z) ** 2 < c.r * c.r : Math.abs(x - c.x) < c.hw + 0.1 && Math.abs(z - c.z) < c.hd + 0.1) return true;
      }
    }
    return this.world.casindora?.floorAt(x, z) != null || !this.world.free(x, z, 0.05);
  }

  cachePieces(key, pieces, land, density) {
    const chunk = {};
    for (const kind of KINDS) {
      const a = pieces[kind];
      let n = 0;
      for (let i = 0; i < a.length; i += STRIDE) {
        if (this.blocked(a[i], a[i + 2])) continue;
        if (i !== n) a.copyWithin(n, i, i + STRIDE);
        n += STRIDE;
      }
      chunk[kind] = Float32Array.from(a.subarray(0, n));
    }
    this.prepared.set(key, { land, density, chunk });
    if (this.prepared.size > 128) this.prepared.delete(this.prepared.keys().next().value);
  }

  trim() {
    while (this.chunks.size > KEEP) this.chunks.delete(this.chunks.keys().next().value);
  }

  /** Draw the cover round (x, z). Called every frame; it does work only when a new chunk comes into reach. */
  follow(x, z, motion) {
    const q = this.world.quality || {};
    const reach = COVER_REACH[q.id] ?? COVER_REACH.high;
    uniforms.uCoverAt.value.set(x, z, Math.max(1, reach), 0);
    if (!reach || !this.world.landAt(x, z)) {
      if (this.key) for (const kind of KINDS) this.meshes[kind].mesh.visible = false;
      this.key = '';
      return;
    }
    const r = Math.ceil(reach / CHUNK);
    const cx = Math.floor(x / CHUNK);
    const cz = Math.floor(z / CHUNK);
    const near = `${cx},${cz},${reach}`;
    if (this.key === near) {
      this.ahead.advance(this, x, z, reach, motion, CHUNK, q.scatter ?? 1);
      if (this.whole) return;
    }
    const want = [];
    for (let dz = -r; dz <= r; dz++) {
      for (let dx = -r; dx <= r; dx++) {
        const mx = (cx + dx + 0.5) * CHUNK - x;
        const mz = (cz + dz + 0.5) * CHUNK - z;
        const far = Math.hypot(mx, mz);
        // A chunk stays until the hunter leaves the middle one, so a little past the ring is kept ready.
        if (far < reach + CHUNK * 1.2) want.push([far, cx + dx, cz + dz]);
      }
    }
    want.sort((a, b) => a[0] - b[0]);
    let built = 0;
    let whole = true;
    const show = [];
    for (const [, ax, az] of want) {
      const k = ax + ',' + az;
      let c = this.chunks.get(k);
      if (!c) {
        if (built >= PER_STEP) {
          whole = false;
          continue;
        }
        const land = this.world.landAt((ax + 0.5) * CHUNK, (az + 0.5) * CHUNK);
        // A streamed tile that is not built yet has no ground to cover: look again when it is.
        if (!land?.data?.top) {
          whole = false;
          continue;
        }
        const waiting = this.prepared.get(k);
        this.prepared.delete(k);
        const density = q.scatter ?? 1;
        c = waiting?.land === land && waiting.density === density
          ? waiting.chunk
          : coverChunk(land, ax, az, { blocked: (px, pz) => this.blocked(px, pz), density });
        built++;
      } else this.chunks.delete(k);
      this.chunks.set(k, c);
      show.push(c);
    }
    if (this.key === near && !built) return;
    this.key = near;
    this.whole = whole;
    this.trim();
    for (const kind of KINDS) {
      const { mesh, slots } = this.meshes[kind];
      mesh.geometry.instanceCount = slots.update(show, kind);
      mesh.visible = mesh.geometry.instanceCount > 0;
    }
  }

  tick(t) {
    uniforms.uCoverTime.value = t % 7200;
  }

  dispose() {
    this.ahead.stop();
    this.prepared.clear();
    this.chunks.clear();
    for (const kind of KINDS) {
      this.meshes[kind].mesh.geometry.dispose();
      this.meshes[kind].mesh.material.dispose();
    }
    this.group.removeFromParent();
  }
}
