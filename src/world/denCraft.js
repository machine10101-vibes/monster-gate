import * as THREE from 'three';
import { TILE } from '../engine/materials.js';
import { noise, vnoise } from '../data/denPlans.js';

/**
 * How the rebuilt dens are put together: rock cut in shelves, stone painted to an exact colour with the light of every
 * lamp laid into it, a skin of glowing seams and markings over floor and walls, props drawn as instances, and fire,
 * sparks, lava and falling sand that run on World 1's clock. Nothing here rolls dice of its own: the same den is the
 * same on every screen.
 */

export const NOISE_GLSL = `
  float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float vn(vec2 p){ vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(h21(i), h21(i + vec2(1.0, 0.0)), f.x), mix(h21(i + vec2(0.0, 1.0)), h21(i + vec2(1.0, 1.0)), f.x), f.y); }
  // Distance to the nearest edge between scattered plates (x), and the plate's own number (y).
  vec2 plates(vec2 p){ vec2 i = floor(p); vec2 f = fract(p); float a = 9.0; float b = 9.0; float id = 0.0;
    for (int z = -1; z <= 1; z++) for (int x = -1; x <= 1; x++) { vec2 c = vec2(float(x), float(z));
      vec2 o = c + 0.15 + 0.7 * vec2(h21(i + c), h21(i + c + 19.7)) - f; float d = dot(o, o);
      if (d < a) { b = a; a = d; id = h21(i + c + 5.3); } else if (d < b) b = d; }
    return vec2(sqrt(b) - sqrt(a), id); }
  // The net of light that moving water throws on whatever is under it or over it.
  float web(vec2 p, float t){ vec2 q = p + vec2(vn(p * 0.5 + t * 0.06), vn(p * 0.5 + 7.0 - t * 0.05)) * 1.3;
    return smoothstep(0.075, 0.0, abs(vn(q * 1.1 + vec2(t * 0.2, t * 0.12)) - vn(q * 1.45 - vec2(t * 0.15, t * 0.18)))); }`;

const c3 = (hex) => `vec3(${[16, 8, 0].map((s) => (((hex >> s) & 255) / 255).toFixed(3)).join(', ')})`;
/** Named colours for a shader: { NAME: 0xrrggbb }. */
export const glslColours = (list) => Object.entries(list).map(([k, hex]) => `#define ${k} ${c3(hex)}`).join('\n');

/** Shapes drawn on a floor with edges one pixel wide: set `aa` to the size of a pixel, in metres, first. */
export const SHAPE_GLSL = `
  float aa;
  /** 1 inside a shape, by its distance (below zero inside), with an edge one pixel wide. */
  float within(float sd){ return clamp(0.5 - sd / aa, 0.0, 1.0); }
  float line(float d, float at, float half_){ return within(abs(d - at) - half_); }
  /** Metres from the middle of the nearest of n rays round a circle, at angle a and distance d; its sign says which side. */
  float ray(float a, float d, float n, float turn){ float t = fract(a / 6.2832 * n + turn + 0.5) - 0.5; return t * d * 6.2832 / n; }
  float seg(vec2 p, vec2 a, vec2 b){ vec2 q = p - a; vec2 l = b - a; return length(q - l * clamp(dot(q, l) / dot(l, l), 0.0, 1.0)); }
  mat2 turned(float a){ return mat2(cos(a), sin(a), -sin(a), cos(a)); }
  /** Small set stones: their joints, faded out where they grow finer than the screen. */
  float setts(vec2 p, float size, out float luck){ vec2 q = p / size; luck = h21(floor(q)); vec2 e = min(fract(q), 1.0 - fract(q)) * size;
    return within(min(e.x, e.y) - size * 0.05) * clamp(1.4 - aa / size * 4.0, 0.0, 1.0); }
  /** Threads over and under. */
  float weave(vec2 p, float n){ vec2 q = p * n; float over = step(0.5, fract((floor(q.x) + floor(q.y)) * 0.5)); vec2 f = fract(q) - 0.5;
    return mix(1.0 - f.x * f.x * 3.0, 1.0 - f.y * f.y * 3.0, over) * clamp(1.6 - aa * n * 1.6, 0.0, 1.0) + 0.75 * (1.0 - clamp(1.6 - aa * n * 1.6, 0.0, 1.0)); }`;

/** Lines and shapes cut with `step` end within a pixel or so of the screen, however near one stands, in place of a row of teeth. */
export const CLEAN_GLSL = `
  float cleanStep(float a, float x){ return clamp((x - a) / max(fwidth(x - a) * 0.8, 1e-5) + 0.5, 0.0, 1.0); }
  vec2 cleanStep(vec2 a, vec2 x){ return clamp((x - a) / max(fwidth(x - a) * 0.8, vec2(1e-5)) + 0.5, 0.0, 1.0); }
  vec2 cleanStep(float a, vec2 x){ return cleanStep(vec2(a), x); }
  vec3 cleanStep(vec3 a, vec3 x){ return clamp((x - a) / max(fwidth(x - a) * 0.8, vec3(1e-5)) + 0.5, 0.0, 1.0); }
  vec3 cleanStep(float a, vec3 x){ return cleanStep(vec3(a), x); }
  #define step cleanStep`;

/** The mean colour (linear light) of each stone's own texture, so a cell can be tinted to an exact colour. */
const MEAN = new Map([
  [TILE.DIRT, [0.2169, 0.1082, 0.0524]], [TILE.STONE, [0.2598, 0.284, 0.3101]], [TILE.COBBLE, [0.4526, 0.2818, 0.1211]],
  [TILE.SAND, [0.678, 0.5473, 0.2669]], [TILE.GRAVEL, [0.223, 0.1936, 0.1571]], [TILE.DARK_STONE, [0.0964, 0.1043, 0.1132]],
  [TILE.BASALT, [0.0317, 0.0317, 0.0407]], [TILE.ASH, [0.0981, 0.0981, 0.112]], [TILE.OBSIDIAN, [0.0129, 0.0129, 0.0201]],
  [TILE.FARMLAND, [0.1263, 0.0563, 0.0263]], [TILE.FLAGSTONE, [0.7068, 0.5146, 0.2713]], [TILE.MOSS_STONE, [0.2161, 0.2744, 0.2404]],
  [TILE.PATH, [0.4065, 0.2462, 0.1126]], [TILE.BRICK, [0.2172, 0.2238, 0.2486]], [TILE.CINDER, [0.1172, 0.0389, 0.0356]],
]);
/** The walls of a den wear the stone of the shelf above them, all the way down (not dirt: the land's mesh turns that to grey stone under its third course). */
export const OWN_SIDES = new Map([...MEAN.keys()].map((t) => [t, [t, t]]));
/** What a den's land is built with: its walls take the whole of their tint. */
export const DEN_LAND = { sides: OWN_SIDES, sideTint: 1, sideGain: 1.12 };

/** A colour as linear light. */
export const lin = (hex) => {
  const c = new THREE.Color(hex);
  return [c.r, c.g, c.b];
};
/** Tint cell `i` so that its stone `tile` reads as the colour `rgb` (linear light). */
export function setStone(land, i, tile, rgb) {
  const m = MEAN.get(tile);
  land.top[i] = tile;
  for (let k = 0; k < 3; k++) land.tint[i * 3 + k] = rgb[k] / m[k];
}

/**
 * How many shelves the rock at (x, z) climbs. The follow camera looks north from above and behind the hunter, so rock
 * on its side of a floor (floor to the north of it) stays low and the rock one looks at climbs away in broad shelves.
 */
export function shelvesAt(cellOpen, x, z, { seed = 60, climb = 1 } = {}) {
  const swell = vnoise(x * 0.24, z * 0.24, seed);
  const chip = noise(x, z, seed + 1) > 0.86 ? 1 : 0;
  let north = 99;
  let south = 99;
  let side = 99;
  for (let d = 1; d <= 9; d++) {
    if (north === 99 && cellOpen(x, z - d)) north = d;
    if (south === 99 && cellOpen(x, z + d)) south = d;
    if (side === 99 && (cellOpen(x - d, z) || cellOpen(x + d, z))) side = d;
  }
  let up;
  if (north <= 5) up = (north - 1) * 0.3 + swell * 0.9 - 0.3;
  else if (south <= 6) up = (1.8 + Math.floor((south - 1) / 2) * 1.2) * climb + swell * 1.8;
  else if (side <= 6) up = (1.1 + Math.floor((side - 1) / 2) * 0.9) * climb + swell * 1.5;
  else up = 2 * climb + swell * 2.6;
  return Math.max(0, Math.round(up) + chip);
}

/**
 * The light every lamp sheds on the stone round it, as (x, z) -> [r, g, b] in local cells. Only the three nearest
 * lamps light a scene, so this is what a cave full of fires is seen by. Each lamp: { x, z, r, k, color }.
 */
export function lampField(lamps, W, D) {
  const cell = 8;
  const grid = new Map();
  const list = lamps.map((l) => ({ ...l, c: lin(l.color) }));
  for (const l of list) {
    for (let gz = Math.floor((l.z - l.r) / cell); gz <= (l.z + l.r) / cell; gz++) for (let gx = Math.floor((l.x - l.r) / cell); gx <= (l.x + l.r) / cell; gx++) {
      const key = gz * 1000 + gx;
      if (!grid.has(key)) grid.set(key, []);
      grid.get(key).push(l);
    }
  }
  const out = [0, 0, 0];
  return (x, z) => {
    out.fill(0);
    if (x < 0 || z < 0 || x > W || z > D) return out;
    for (const l of grid.get(Math.floor(z / cell) * 1000 + Math.floor(x / cell)) || []) {
      const d = Math.hypot(x - l.x, z - l.z);
      if (d >= l.r) continue;
      const w = (1 - d / l.r) ** 2 * l.k;
      for (let k = 0; k < 3; k++) out[k] += w * l.c[k];
    }
    return out;
  };
}

/** How many cells each cell lies from open floor (0 on it), up to `most`. */
export function reachOf(open, W, D, most = 9) {
  const out = new Uint8Array(W * D).fill(most);
  const queue = [];
  for (let i = 0; i < W * D; i++) if (open[i]) {
    out[i] = 0;
    queue.push(i);
  }
  for (let q = 0; q < queue.length; q++) {
    const i = queue[q];
    if (out[i] + 1 >= most) continue;
    const x = i % W;
    for (const j of [x > 0 ? i - 1 : -1, x < W - 1 ? i + 1 : -1, i - W, i + W]) {
      if (j < 0 || j >= W * D || out[j] <= out[i] + 1) continue;
      out[j] = out[i] + 1;
      queue.push(j);
    }
  }
  return out;
}

/**
 * A skin over the floor, the walls and the tops of the shelves near them, for a den's own shader to draw seams, cracks
 * and markings on. Attributes: aSurf = (u, v, kind) in metres, kind 0 floor, 1 wall (v is height above `base`), 2 top;
 * aHeat = heat(x, z) at the vertex; aWay = way(x, z). For a large den: `part` [x0, z0, x1, z1] the cells to cover,
 * `skip(i)` those that need none (the bed under a pool), `floor(i)` closed cells that are floor all the same (the foot of
 * something that stands on it), and `drop(i)` those where the floor has fallen away: its sides are walls, `v` below 0.
 */
export function skinGeometry({ open, reach, H, W, D, ox, oz, heat = () => 0, way = () => 0, deep = 7, baseOf = () => 0, skip = null, floor = null, drop = null, part = [0, 0, W, D] }) {
  const pos = [];
  const surf = [];
  const extra = [];
  const idx = [];
  const at = (x, z) => (x < 0 || z < 0 || x >= W || z >= D ? null : H[z * W + x]);
  /** A top's height at a corner, let down to a neighbour no more than a metre lower, as the land's own mesh does. */
  const weld = (x, z, vx, vz) => {
    const h = at(x, z);
    let y = h;
    for (const [cx, cz] of [[vx - 1, vz - 1], [vx - 1, vz], [vx, vz - 1], [vx, vz]]) {
      const n = at(cx, cz);
      if (n !== null && h - n > 0 && h - n <= 1.001) y = Math.min(y, n);
    }
    return y;
  };
  const quad = (corners, kind) => {
    const base = pos.length / 3;
    for (const [x, y, z, u, v] of corners) {
      pos.push(ox + x, y, oz + z);
      surf.push(u, v, kind);
      extra.push(heat(x, z), way(x, z));
    }
    idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  };
  const e = 0.055;
  for (let z = part[1]; z < Math.min(D, part[3]); z++) {
    for (let x = part[0]; x < Math.min(W, part[2]); x++) {
      const i = z * W + x;
      if (reach[i] > deep || skip?.(i) || drop?.(i)) continue;
      const h = H[i];
      const flat = open[i] || floor?.(i);
      const lift = 0.03;
      quad([[x, weld(x, z, x, z) + lift, z, x, z], [x, weld(x, z, x, z + 1) + lift, z + 1, x, z + 1], [x + 1, weld(x, z, x + 1, z + 1) + lift, z + 1, x + 1, z + 1], [x + 1, weld(x, z, x + 1, z) + lift, z, x + 1, z]], flat ? 0 : 2);
      if (flat && !drop) continue;
      const b = baseOf(i);
      const low = (cx, cz) => {
        const n = at(cx, cz);
        if (flat && !drop(cz * W + cx)) return null;
        return n !== null && h - n > 1.001 ? n : null;
      };
      let y = low(x, z + 1);
      if (y !== null) quad([[x, y, z + 1 + e, x, y - b], [x + 1, y, z + 1 + e, x + 1, y - b], [x + 1, h, z + 1 + e, x + 1, h - b], [x, h, z + 1 + e, x, h - b]], 1);
      y = low(x, z - 1);
      if (y !== null) quad([[x + 1, y, z - e, x + 1, y - b], [x, y, z - e, x, y - b], [x, h, z - e, x, h - b], [x + 1, h, z - e, x + 1, h - b]], 1);
      y = low(x + 1, z);
      if (y !== null) quad([[x + 1 + e, y, z + 1, z + 41, y - b], [x + 1 + e, y, z, z + 40, y - b], [x + 1 + e, h, z, z + 40, h - b], [x + 1 + e, h, z + 1, z + 41, h - b]], 1);
      y = low(x - 1, z);
      if (y !== null) quad([[x - e, y, z, z + 40, y - b], [x - e, y, z + 1, z + 41, y - b], [x - e, h, z + 1, z + 41, h - b], [x - e, h, z, z + 40, h - b]], 1);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('aSurf', new THREE.Float32BufferAttribute(surf, 3));
  geo.setAttribute('aExtra', new THREE.Float32BufferAttribute(extra, 2));
  geo.setIndex(new THREE.Uint32BufferAttribute(idx, 1));
  geo.computeBoundingSphere();
  return geo;
}

/**
 * The skin's material. `body` is GLSL that sets `col` (light added) and `dark` (0..1, how much of the stone under it is
 * held back), from: p (metres), kind, heat, way, vW (world position)
 * and uTime. `head` is GLSL set before it, for functions of its own.
 */
export function skinMesh(geo, body, uniforms, name, far = 76, head = '') {
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    // Light is added and seams take it away in one pass: colour + ground * (1 - alpha).
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
    fog: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -2,
    uniforms,
    vertexShader: `
      attribute vec3 aSurf; attribute vec2 aExtra; varying vec3 vS; varying vec2 vE; varying vec3 vW; varying float vFar;
      void main(){ vS = aSurf; vE = aExtra; vW = position; vec4 mv = modelViewMatrix * vec4(position, 1.0); vFar = -mv.z; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `
      varying vec3 vS; varying vec2 vE; varying vec3 vW; varying float vFar;
      uniform float uTime; ${Object.keys(uniforms).filter((k) => k !== 'uTime').map((k) => `uniform ${uniforms[k].value?.isTexture ? 'sampler2D' : uniforms[k].value?.isVector3 ? 'vec3' : uniforms[k].value?.isVector2 ? 'vec2' : 'float'} ${k};`).join(' ')}
      ${NOISE_GLSL}
      ${CLEAN_GLSL}
      ${head}
      void main(){
        vec2 p = vS.xy;
        float kind = vS.z; float heat = vE.x; float way = vE.y;
        vec3 col = vec3(0.0); float dark = 0.0;
        ${body}
        float near = smoothstep(${far.toFixed(1)}, ${(far * 0.32).toFixed(1)}, vFar);
        gl_FragColor = vec4(col * near, clamp(dark, 0.0, 1.0) * near);
      }`,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = name;
  mesh.renderOrder = 2;
  return mesh;
}

/**
 * Puts voxel models into a den: `put` for a model that stands in many places (drawn as instances, one batch per model,
 * and of each batch only the copies in sight), `one` for a piece on its own, `flush` when all are in.
 */
export function propYard(world, group, { ox, oz, name }) {
  /** What a part is drawn with: the world's own, or one it brings along (`mat`: clear ice). */
  const matOf = ({ kind, mat }) => mat ?? (kind === 'glow' ? world.mats.glow : kind === 'window' ? world.mats.window : world.mats.solid);
  const batches = new Map();
  const e = new THREE.Euler(0, 0, 0, 'YXZ');
  const q = new THREE.Quaternion();
  const drawn = [];
  const seen = new THREE.Matrix4();
  const frustum = new THREE.Frustum();
  /** A model's meshes in a group of their own, for what moves. */
  const model = (parts) => {
    const g = new THREE.Group();
    for (const p of parts) if (p.geo) g.add(new THREE.Mesh(p.geo, matOf(p)));
    return g;
  };
  return {
    model,
    /** `scale` is one number, or one for each way ([x, y, z]). */
    put(parts, lx, y, lz, yaw = 0, scale = 1, pitch = 0, roll = 0) {
      if (!batches.has(parts)) batches.set(parts, []);
      q.setFromEuler(e.set(pitch, yaw, roll));
      batches.get(parts).push(new THREE.Matrix4().compose(new THREE.Vector3(ox + lx, y, oz + lz), q, Array.isArray(scale) ? new THREE.Vector3(...scale) : new THREE.Vector3(scale, scale, scale)));
    },
    one(label, parts, lx, y, lz, yaw = 0, scale = 1) {
      const g = model(parts);
      g.name = label;
      g.position.set(ox + lx, y, oz + lz);
      g.rotation.y = yaw;
      g.scale.setScalar(scale);
      group.add(g);
      return g;
    },
    flush() {
      for (const [parts, at] of batches) {
        const meshes = parts.filter((p) => p.geo).map((p) => {
          const mesh = new THREE.InstancedMesh(p.geo, matOf(p), at.length);
          at.forEach((m, k) => mesh.setMatrixAt(k, m));
          mesh.computeBoundingSphere();
          mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
          mesh.name = `${name}-prop-${drawn.length}`;
          group.add(mesh);
          return mesh;
        });
        if (!meshes.length) continue;
        // How much room each copy takes up, whichever of its parts is the biggest.
        const whole = new THREE.Box3();
        for (const p of parts) if (p.geo) whole.union(p.geo.boundingBox || (p.geo.computeBoundingBox(), p.geo.boundingBox));
        const ball = whole.getBoundingSphere(new THREE.Sphere());
        drawn.push({ meshes, all: meshes[0].instanceMatrix.array.slice(), balls: at.map((m) => ball.clone().applyMatrix4(m)), shown: new Uint8Array(at.length).fill(1) });
      }
      batches.clear();
    },
    /**
     * Draws only the copies the camera can see: not those off the picture, nor those wholly past the end of the fog, of
     * which nothing shows. A little to spare all round, for a camera that still moves this frame.
     */
    thin({ camera, sky }) {
      if (!camera) return;
      const far = Math.max(sky?.denMood?.far ?? Infinity, sky?.fog?.far ?? 0) + 4;
      camera.updateMatrixWorld();
      frustum.setFromProjectionMatrix(seen.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
      const [ex, ey, ez] = [seen.copy(camera.matrixWorld).elements[8], seen.elements[9], seen.elements[10]];
      const { x: cx, y: cy, z: cz } = camera.position;
      for (const { meshes, all, balls, shown } of drawn) {
        let same = true;
        let n = 0;
        for (let k = 0; k < balls.length; k++) {
          const { center: c, radius } = balls[k];
          const deep = -((c.x - cx) * ex + (c.y - cy) * ey + (c.z - cz) * ez);
          const spare = radius + 3 + Math.max(0, deep) * 0.08;
          let on = deep - radius < far;
          for (let i = 0; on && i < 6; i++) on = frustum.planes[i].distanceToPoint(c) > -spare;
          if (shown[k] !== +on) {
            shown[k] = +on;
            same = false;
          }
          n += +on;
        }
        if (same) continue;
        for (const mesh of meshes) {
          const to = mesh.instanceMatrix.array;
          let at = 0;
          for (let k = 0; k < balls.length; k++) if (shown[k]) to.set(all.subarray(k * 16, k * 16 + 16), 16 * at++);
          mesh.count = n;
          mesh.visible = n > 0;
          mesh.instanceMatrix.needsUpdate = true;
        }
      }
    },
  };
}

/** One instance per entry of `list`, with an attribute for each key of `fields` ({ name: [size, entry -> numbers] }). */
function instanced(list, fields, base) {
  const geo = new THREE.InstancedBufferGeometry();
  geo.setAttribute('position', base.attributes.position);
  geo.setAttribute('uv', base.attributes.uv);
  geo.setIndex(base.index);
  for (const [key, [size, of]] of Object.entries(fields)) geo.setAttribute(key, new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap(of)), size));
  geo.instanceCount = list.length;
  const c = new THREE.Vector3();
  for (const f of list) c.add(new THREE.Vector3(f.x, f.y, f.z));
  c.multiplyScalar(1 / Math.max(1, list.length));
  geo.boundingSphere = new THREE.Sphere(c, list.reduce((r, f) => Math.max(r, Math.hypot(f.x - c.x, f.y - c.y, f.z - c.z) + (f.h || f.r || 2)), 1));
  return geo;
}

/** Splits a list into stretches of the den, so the ones out of sight are not drawn. */
function byStretch(list, size = 46) {
  const out = new Map();
  for (const f of list) {
    const key = `${Math.floor(f.x / size)},${Math.floor(f.z / size)}`;
    if (!out.has(key)) out.set(key, []);
    out.get(key).push(f);
  }
  return [...out.values()];
}

/** For what gives off light and covers what is behind it too: its colour comes multiplied by how thick it is. */
const GLOWING = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor };

/** Colours a fire runs through from its edge to its heart, as GLSL. */
const FIRE_RAMP = {
  ember: ['0.42, 0.02, 0.0', '1.0, 0.13, 0.01', '1.0, 0.42, 0.04', '1.0, 0.8, 0.28', '1.0, 0.95, 0.68'],
  hell: ['0.26, 0.0, 0.02', '0.78, 0.015, 0.05', '1.0, 0.12, 0.14', '1.0, 0.46, 0.38', '1.0, 0.9, 0.82'],
  grave: ['0.0, 0.16, 0.08', '0.01, 0.5, 0.2', '0.05, 0.95, 0.4', '0.5, 1.0, 0.66', '0.88, 1.0, 0.92'],
};

/**
 * Fires: each a flat flame that turns to face the camera, its tongues climbing and tearing off. `fires`: { x, y, z, w, h } in world metres, standing on y. `ramp` 'ember', 'grave' (green) or 'hell' (crimson).
 */
export function fireField(fires, time, name = 'fires', ramp = 'ember') {
  const base = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0);
  const [edge, low, mid, hot, heart] = FIRE_RAMP[ramp];
  const mat = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    fog: false,
    ...GLOWING,
    uniforms: { uTime: time },
    vertexShader: `
      attribute vec3 aAt; attribute vec3 aSize; varying vec2 vUv; varying vec3 vK;
      void main(){ vUv = uv; vK = aSize;
        vec2 side = normalize(vec2(viewMatrix[0][0], viewMatrix[2][0]) + 1e-5);
        vec3 w = aAt + vec3(side.x, 0.0, side.y) * position.x * aSize.x + vec3(0.0, position.y * aSize.y, 0.0);
        gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0); }`,
    fragmentShader: `
      varying vec2 vUv; varying vec3 vK; uniform float uTime;
      ${NOISE_GLSL}
      void main(){
        vec2 p = vUv;
        float t = uTime * 1.5 + vK.z * 23.0;
        float x = (p.x * 2.0 - 1.0) * (0.8 + p.y * 0.25) + (vn(vec2(p.y * 2.4 - t * 0.9, vK.z * 9.0)) - 0.5) * p.y * 1.1;
        // Three tongues of their own height, licking up out of one bed.
        float tongue = 0.0;
        for (int k = 0; k < 3; k++) { float f = float(k); float at = (f - 1.0) * 0.42 + (vn(vec2(t * 0.6, f * 7.0 + vK.z)) - 0.5) * 0.3;
          float tall = (f == 1.0 ? 0.98 : 0.66) * (0.72 + 0.4 * vn(vec2(t * 1.4 + f * 5.0, vK.z * 3.0)));
          float w = 0.44 * pow(max(0.0, 1.0 - p.y / tall), 0.7) * (0.75 + 0.5 * vn(vec2(p.y * 5.0 - t * 2.6, f * 3.0)));
          tongue = max(tongue, (w - abs(x - at)) / 0.44); }
        float bed = 0.8 * smoothstep(0.24, 0.0, p.y) * (0.95 - abs(p.x * 2.0 - 1.0)) + 0.1 * smoothstep(0.24, 0.0, p.y);
        float lick = vn(vec2(p.x * 7.0 + vK.z * 5.0, p.y * 6.0 - t * 2.4));
        // Fine threads in it, to the metre, so a great fire is as finely drawn as a candle.
        vec2 m = vec2(p.x * vK.x, p.y * vK.y);
        float thread = vn(vec2(m.x * 8.0 + vK.z * 31.0, m.y * 4.6 - t * 3.0)) * 0.6 + vn(vec2(m.x * 17.0, m.y * 9.0 - t * 4.8)) * 0.4;
        float f = max(tongue, bed) + ((lick - 0.5) * 0.34 + (thread - 0.5) * 0.3) * smoothstep(0.05, 0.4, p.y);
        float body = smoothstep(0.05, 0.3, f) * smoothstep(0.0, 0.06, p.y + bed);
        if (body < 0.004) discard;
        float heat = f * (1.18 - p.y * 0.7);
        vec3 col = mix(vec3(${edge}), vec3(${low}), smoothstep(0.1, 0.26, heat));
        col = mix(col, vec3(${mid}), smoothstep(0.26, 0.46, heat));
        col = mix(col, vec3(${hot}), smoothstep(0.46, 0.7, heat));
        col = mix(col, vec3(${heart}), smoothstep(0.72, 0.98, heat));
        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
        gl_FragColor = vec4(gl_FragColor.rgb * body, body * 0.8);
      }`,
  });
  const g = new THREE.Group();
  g.name = name;
  for (const list of byStretch(fires)) {
    const mesh = new THREE.Mesh(instanced(list, {
      aAt: [3, (f) => [f.x, f.y, f.z]],
      aSize: [3, (f) => [f.w, f.h, (f.x * 0.37 + f.z * 0.61) % 1]],
    }, base), mat);
    mesh.name = `${name}-stretch`;
    mesh.renderOrder = 5;
    g.add(mesh);
  }
  return g;
}

/** Soft light hanging round lamps, fires and crystals. `halos`: { x, y, z, r, color, k, flicker }. */
export function haloField(halos, time, name = 'halos') {
  const base = new THREE.PlaneGeometry(2, 2);
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    fog: false,
    uniforms: { uTime: time },
    vertexShader: `
      attribute vec4 aAt; attribute vec4 aCol; attribute float aFlick; varying vec2 vUv; varying vec3 vC; uniform float uTime;
      void main(){ vUv = position.xy; float s = aAt.x * 1.7 + aAt.z * 2.3;
        float f = 1.0 - aFlick * (0.5 + 0.28 * sin(uTime * 7.3 + s) + 0.22 * sin(uTime * 12.7 + s * 2.0));
        vC = aCol.rgb * aCol.a * f;
        vec4 mv = viewMatrix * vec4(aAt.xyz, 1.0); mv.xy += position.xy * aAt.w * (0.94 + 0.06 * f);
        vC *= smoothstep(80.0, 30.0, -mv.z);
        gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `
      varying vec2 vUv; varying vec3 vC;
      void main(){ float d = length(vUv); if (d > 1.0) discard; float a = pow(max(1.0 - d, 0.0), 2.2); gl_FragColor = vec4(vC * a, 1.0);
        #include <colorspace_fragment>
      }`,
  });
  const g = new THREE.Group();
  g.name = name;
  for (const list of byStretch(halos)) {
    const mesh = new THREE.Mesh(instanced(list, {
      aAt: [4, (f) => [f.x, f.y, f.z, f.r]],
      aCol: [4, (f) => [...lin(f.color), f.k ?? 0.3]],
      aFlick: [1, (f) => [f.flicker ?? 0]],
    }, base), mat);
    mesh.renderOrder = 6;
    mesh.name = `${name}-stretch`;
    g.add(mesh);
  }
  return g;
}

/**
 * Sparks, motes and grit in the air, moved by the shader from the clock alone. `from`: { x, y, z, r, rise, n, color,
 * size, speed, sway } - `n` of them rise `rise` metres (or fall, where it is negative) out of a circle `r` across.
 */
export function moteField(from, time, name = 'motes') {
  const pos = [];
  const move = [];
  const look = [];
  const col = [];
  from.forEach((f, q) => {
    for (let k = 0; k < f.n; k++) {
      const a = noise(k, q, 301) * 6.283;
      const r = Math.sqrt(noise(k, q, 302)) * f.r;
      pos.push(f.x + Math.cos(a) * r, f.y, f.z + Math.sin(a) * r);
      move.push(f.rise * (0.6 + noise(k, q, 303) * 0.6), (f.speed ?? 0.3) * (0.7 + noise(k, q, 304) * 0.6), noise(k, q, 305), f.sway ?? 0.4);
      look.push((f.size ?? 0.09) * (0.7 + noise(k, q, 306) * 0.7));
      col.push(...lin(f.color));
    }
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('aMove', new THREE.Float32BufferAttribute(move, 4));
  geo.setAttribute('aSize', new THREE.Float32BufferAttribute(look, 1));
  geo.setAttribute('aCol', new THREE.Float32BufferAttribute(col, 3));
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    fog: false,
    uniforms: { uTime: time },
    vertexShader: `
      attribute vec4 aMove; attribute float aSize; attribute vec3 aCol; varying vec3 vC; varying float vA; uniform float uTime;
      void main(){ float u = fract(uTime * aMove.y + aMove.z); float s = aMove.z * 40.0;
        vec3 q = position + vec3(sin(u * 5.0 + s) * aMove.w, u * aMove.x, cos(u * 4.0 + s * 1.7) * aMove.w);
        vec4 mv = viewMatrix * vec4(q, 1.0); vA = sin(min(1.0, u * 1.06) * 3.1416); vC = aCol;
        vA *= smoothstep(70.0, 26.0, -mv.z);
        gl_PointSize = max(1.5, aSize * 1500.0 / -mv.z); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `
      varying vec3 vC; varying float vA;
      void main(){ float d = length(gl_PointCoord - 0.5) * 2.0; if (d > 1.0) discard; float a = smoothstep(0.42, 0.12, d) + 0.42 * (1.0 - d) * (1.0 - d); gl_FragColor = vec4(vC * vA, vA * a);
        #include <colorspace_fragment>
      }`,
  });
  const points = new THREE.Points(geo, mat);
  points.name = name;
  points.frustumCulled = false;
  points.renderOrder = 7;
  return points;
}

/** The light on what a den's own shaders draw, where no other is given: none held back. A den under the open sky passes its daylight. */
const PLAIN = { value: new THREE.Vector3(1, 1, 1) };

/**
 * Fire thrown up out of a throat and falling back, on World 1's clock: `from` is a list of { x, y, z, r, vy, out, n, size }
 * in world metres - `n` gouts leave a mouth `r` across at up to `vy` metres a second, straying `out` sideways. Each cools
 * from white through orange to a black clinker as it flies.
 */
export function fountainField(from, time, name = 'fountains', g = 9) {
  const pos = [];
  const fly = [];
  const look = [];
  from.forEach((f, q) => {
    for (let k = 0; k < f.n; k++) {
      const a = noise(k, q, 311) * 6.283;
      const r = Math.sqrt(noise(k, q, 312)) * f.r;
      const b = noise(k, q, 313) * 6.283;
      const o = noise(k, q, 314) * f.out;
      const vy = f.vy * (0.45 + 0.55 * Math.sqrt(noise(k, q, 315)));
      pos.push(f.x + Math.cos(a) * r, f.y, f.z + Math.sin(a) * r);
      fly.push(Math.cos(b) * o, vy, Math.sin(b) * o, (2 * vy) / g + 0.25);
      look.push((f.size ?? 0.3) * (0.5 + noise(k, q, 316)), noise(k, q, 317));
    }
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('aFly', new THREE.Float32BufferAttribute(fly, 4));
  geo.setAttribute('aLook', new THREE.Float32BufferAttribute(look, 2));
  const mat = new THREE.ShaderMaterial({
    fog: false,
    ...GLOWING,
    uniforms: { uTime: time },
    vertexShader: `
      attribute vec4 aFly; attribute vec2 aLook; varying vec3 vC; varying vec2 vK; uniform float uTime;
      void main(){ float u = fract(uTime / aFly.w + aLook.y); float t = u * aFly.w;
        vec3 q = position + aFly.xyz * t - vec3(0.0, ${(g / 2).toFixed(2)} * t * t, 0.0);
        float heat = 1.0 - u * 0.95 - aLook.y * 0.12;
        vC = mix(vec3(0.3, 0.018, 0.004), vec3(1.0, 0.15, 0.01), smoothstep(0.12, 0.42, heat));
        vC = mix(mix(vC, vec3(1.0, 0.46, 0.05), smoothstep(0.42, 0.66, heat)), vec3(1.0, 0.86, 0.46), smoothstep(0.66, 0.92, heat));
        vK = vec2(heat, aLook.y);
        vec4 mv = viewMatrix * vec4(q, 1.0);
        gl_PointSize = max(1.5, aLook.x * (1.0 - u * 0.5) * 1150.0 / -mv.z); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `
      varying vec3 vC; varying vec2 vK;
      ${NOISE_GLSL}
      void main(){
        // A gout of it: a ragged bright lump in its own light.
        vec2 c = gl_PointCoord - 0.5;
        float d = length(c) * 2.0 + (vn(c * 7.0 + vK.y * 60.0) - 0.5) * 0.34;
        float lump = smoothstep(0.66, 0.48, d); float haze = max(0.0, 1.0 - length(c) * 2.0);
        if (lump + haze <= 0.0) discard;
        gl_FragColor = vec4(mix(vC, vC * vec3(0.5, 0.3, 0.2), smoothstep(0.1, 0.6, d) * 0.6), 1.0);
        #include <colorspace_fragment>
        gl_FragColor = vec4(gl_FragColor.rgb * (lump + haze * haze * 0.5 * vK.x), lump);
      }`,
  });
  const points = new THREE.Points(geo, mat);
  points.name = name;
  points.frustumCulled = false;
  return points;
}

/**
 * Smoke, steam or cloud rolling up in lumps, from the clock alone. `from`: { x, y, z, r, rise, n, size, speed, drift } in
 * world metres, each puff growing as it climbs; `P` is { low, high, k }: its colour at the foot and at the top (hex), and how thick it is.
 */
export function smokeField(from, P, time, name = 'smoke', light = null) {
  const pos = [];
  const move = [];
  const look = [];
  from.forEach((f, q) => {
    for (let k = 0; k < f.n; k++) {
      const a = noise(k, q, 321) * 6.283;
      const r = Math.sqrt(noise(k, q, 322)) * f.r;
      pos.push(f.x + Math.cos(a) * r, f.y, f.z + Math.sin(a) * r);
      move.push(f.rise * (0.7 + noise(k, q, 323) * 0.6), (f.speed ?? 0.12) * (0.75 + noise(k, q, 324) * 0.5), noise(k, q, 325), f.drift ?? 1);
      look.push((f.size ?? 2) * (0.7 + noise(k, q, 326) * 0.6), noise(k, q, 327));
    }
  });
  const v3 = (hex) => `vec3(${lin(hex).map((c) => c.toFixed(4)).join(', ')})`;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('aMove', new THREE.Float32BufferAttribute(move, 4));
  geo.setAttribute('aLook', new THREE.Float32BufferAttribute(look, 2));
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    fog: false,
    uniforms: { uTime: time, uLight: light ?? PLAIN },
    vertexShader: `
      attribute vec4 aMove; attribute vec2 aLook; varying float vU; varying float vA; varying float vN; uniform float uTime;
      void main(){ float u = fract(uTime * aMove.y + aMove.z); vU = u; vN = aLook.y;
        vec3 q = position + vec3((u * 0.8 + sin(u * 4.0 + aMove.z * 30.0) * 0.3) * aMove.w, u * aMove.x, cos(u * 3.0 + aMove.z * 50.0) * 0.4 * aMove.w);
        vec4 mv = viewMatrix * vec4(q, 1.0);
        vA = sin(min(1.0, u * 1.02) * 3.1416) * smoothstep(1.5, 7.0, -mv.z);
        gl_PointSize = clamp(aLook.x * (0.45 + u) * 640.0 / -mv.z, 1.0, 420.0); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `
      varying float vU; varying float vA; varying float vN; uniform vec3 uLight;
      ${NOISE_GLSL}
      void main(){
        vec2 c = gl_PointCoord - 0.5;
        float lump = vn(c * 5.0 + vN * 40.0 + vU * 1.4) * 0.55 + vn(c * 11.0 + vN * 20.0 + vU) * 0.3 + vn(c * 23.0 + vN * 9.0) * 0.15;
        float a = smoothstep(0.48, 0.1, length(c) + (lump - 0.5) * 0.4);
        a *= smoothstep(0.5, 0.42, length(c));
        if (a < 0.01) discard;
        // Lit from above, dark in its folds.
        float lie = clamp(vU * 1.5 + (lump - 0.5) * 0.9 - c.y * 0.7, 0.0, 1.0);
        gl_FragColor = vec4(mix(${v3(P.low)}, ${v3(P.high)}, lie) * uLight, a * vA * ${P.k.toFixed(3)});
        #include <colorspace_fragment>
      }`,
  });
  const points = new THREE.Points(geo, mat);
  points.name = name;
  points.frustumCulled = false;
  points.renderOrder = 5;
  return points;
}

/** The colour of molten rock at a point: plates of black crust adrift, the fire bright in the gaps and at the shore. */
const LAVA_GLSL = `
  vec3 molten(vec2 p, float edge, float t){
    vec2 q = p + vec2(vn(p * 0.35 + t * 0.05), vn(p * 0.35 + 9.0 - t * 0.04)) * 2.4;
    vec2 a = plates(q * 0.42 + vec2(t * 0.02, t * 0.013));
    float lace = vn(q * 3.7 + a.y * 9.0) * 0.6 + vn(q * 9.1) * 0.4;
    float skin = smoothstep(0.05, 0.16, a.x + (lace - 0.5) * 0.12) * smoothstep(0.25, 0.55, vn(q * 0.2 + a.y * 3.0 + t * 0.03));
    float flow = vn(q * 1.3 + vec2(0.0, t * 0.22)) * 0.5 + vn(q * 2.9 - t * 0.1) * 0.32 + vn(q * 7.3 + vec2(t * 0.17, 0.0)) * 0.18;
    // Threads of white heat where two currents meet.
    float seam = smoothstep(0.09, 0.0, abs(vn(q * 1.1 + t * 0.06) - vn(q * 1.5 - t * 0.05)));
    float heat = clamp(0.5 + (flow - 0.5) * 1.05 + seam * 0.2 + smoothstep(0.7, 0.0, edge) * 0.3, 0.0, 1.0);
    vec3 c = mix(vec3(0.05, 0.006, 0.004), vec3(0.62, 0.05, 0.004), smoothstep(0.05, 0.35, heat));
    c = mix(c, vec3(1.0, 0.24, 0.015), smoothstep(0.35, 0.62, heat));
    c = mix(c, vec3(1.0, 0.66, 0.16), smoothstep(0.62, 0.86, heat));
    c = mix(c, vec3(1.0, 0.92, 0.6), smoothstep(0.86, 1.0, heat));
    // The rafts: rough black rock, cracked across, still red in the cracks and all round the rim.
    vec2 b = plates(q * 1.3 + a.y * 7.0);
    vec3 crust = vec3(0.03, 0.021, 0.022) * (0.35 + lace * 1.5) + vec3(0.75, 0.085, 0.006) * smoothstep(0.075, 0.0, b.x) * (0.12 + 0.55 * flow);
    crust += vec3(0.8, 0.12, 0.01) * smoothstep(0.34, 0.08, a.x) * 0.3;
    return mix(c, crust, skin * 0.96); }
  // The same fire as it burns in the Pit: the red of blood, white hot at the heart of it.
  vec3 hellish(vec3 c){ float hot = smoothstep(0.45, 1.0, c.g); return vec3(c.r, c.g * 0.12 + hot * 0.6, c.r * 0.075 + hot * 0.5); }`;

/** What a still pool or a fall that is neither on fire nor in POOL_LOOK is coloured with: its deep, its shallow, the light on it, its rim, and how clear it is. */
const LIQUID = {
  water: { deep: '0.004, 0.012, 0.018', high: '0.012, 0.045, 0.06', gleam: '0.16, 0.3, 0.32', ring: '0.4, 0.5, 0.45', rim: '0.11, 0.16, 0.13', clear: ['0.94', '0.7'], fall: ['0.05, 0.22, 0.28', '0.72, 0.95, 1.0'], pace: 1 },
  gore: { deep: '0.07, 0.002, 0.006', high: '0.3, 0.008, 0.02', gleam: '0.95, 0.2, 0.2', ring: '0.7, 0.08, 0.1', rim: '0.5, 0.02, 0.035', clear: ['1.0', '0.97'], fall: ['0.2, 0.004, 0.012', '0.92, 0.09, 0.1'], pace: 0.5 },
  ichor: { deep: '0.4, 0.15, 0.008', high: '0.95, 0.46, 0.03', gleam: '1.0, 0.86, 0.42', ring: '1.0, 0.7, 0.2', rim: '1.0, 0.62, 0.1', clear: ['1.0', '0.97'], fall: ['0.6, 0.24, 0.01', '1.0, 0.78, 0.26'], pace: 0.26 },
  // What a tale is written in; and the black lagoon of a fair, with its lamps on it.
  ink: { deep: '0.002, 0.003, 0.012', high: '0.01, 0.014, 0.05', gleam: '0.3, 0.4, 0.85', ring: '0.24, 0.3, 0.6', rim: '0.008, 0.01, 0.03', clear: ['1.0', '0.94'], fall: ['0.006, 0.008, 0.03', '0.16, 0.2, 0.46'], pace: 0.6 },
  midnight: { deep: '0.006, 0.002, 0.014', high: '0.05, 0.012, 0.05', gleam: '1.0, 0.42, 0.62', ring: '0.7, 0.34, 0.44', rim: '0.16, 0.05, 0.09', clear: ['0.98', '0.9'], fall: ['0.06, 0.016, 0.06', '0.9, 0.5, 0.7'], pace: 0.7 },
};

/**
 * No floor at all, and a long way down the sky the Starfall Orrery was built to hold: clouds of light, sheets of stars
 * at three depths that slide over one another as the camera moves, a figure drawn between some of them, all of it
 * wheeling slowly round `hub`.
 */
const HEAVENS_GLSL = `
  mat2 turned(float a){ float c = cos(a); float s = sin(a); return mat2(c, -s, s, c); }
  float seg(vec2 p, vec2 a, vec2 b){ vec2 d = b - a; return length(p - a - d * clamp(dot(p - a, d) / dot(d, d), 0.0, 1.0)); }
  vec2 starIn(vec2 c, float k){ return c + 0.5 + (vec2(h21(c + 3.1 + k), h21(c + 7.7 + k)) - 0.5) * 0.66; }
  vec3 heavens(vec3 at, vec3 eye, vec2 hub, float t){
    vec3 ray = normalize(at - eye); vec2 slide = ray.xz / max(0.3, -ray.y);
    vec2 q = turned(t * 0.004) * (at.xz + slide * 30.0 - hub);
    float n = vn(q * 0.05) * 0.6 + vn(q * 0.13 + 7.0) * 0.4; float m = vn(q * 0.038 + 31.0);
    vec3 col = vec3(0.004, 0.006, 0.024);
    col += mix(vec3(0.012, 0.03, 0.17), vec3(0.12, 0.018, 0.2), smoothstep(0.35, 0.65, m)) * smoothstep(0.38, 0.8, n);
    col += vec3(0.0, 0.1, 0.13) * smoothstep(0.6, 0.92, vn(q * 0.07 - 12.0)) + vec3(0.2, 0.09, 0.02) * smoothstep(0.74, 0.96, vn(q * 0.055 + 63.0));
    for (int i = 0; i < 3; i++) {
      float k = float(i); float wide = 1.15 + k * 0.5;
      vec2 s = turned(t * (0.012 - k * 0.003)) * (at.xz + slide * (4.0 + k * 9.0) - hub);
      vec2 c = floor(s / wide); float id = h21(c + k * 17.0);
      if (id > 0.42) {
        vec2 d = abs(s - starIn(c, k) * wide); float big = step(0.9, id); float far = length(d);
        // A round point in its own haze; the great ones throw a cross of light.
        float lit = smoothstep(0.085, 0.02, far) + 0.3 * smoothstep(0.3, 0.0, far) * smoothstep(0.3, 0.0, far)
          + big * (exp(-d.x * 46.0) * smoothstep(0.42, 0.0, d.y) + exp(-d.y * 46.0) * smoothstep(0.42, 0.0, d.x)) * 0.8;
        float beat = 0.55 + 0.45 * sin(t * (1.2 + id * 2.0) + id * 40.0);
        col += mix(vec3(0.6, 0.8, 1.0), vec3(1.0, 0.82, 0.46), step(0.68, fract(id * 7.0))) * min(1.2, lit) * beat * (1.05 - k * 0.24);
      }
    }
    // The figures: from one star to the next, in gold.
    vec2 f = turned(t * 0.009) * (at.xz + slide * 9.0 - hub) / 5.2; vec2 c = floor(f); float line = 9.0; float star = 9.0;
    for (int z = -1; z <= 1; z++) for (int x = -1; x <= 1; x++) {
      vec2 o = c + vec2(float(x), float(z)); float id = h21(o + 51.0); vec2 a = starIn(o, 90.0);
      if (id > 0.4) star = min(star, length(f - a));
      if (id > 0.55 && h21(o + vec2(1.0, 0.0) + 51.0) > 0.4) line = min(line, seg(f, a, starIn(o + vec2(1.0, 0.0), 90.0)));
      if (id > 0.4 && id < 0.8 && h21(o + vec2(0.0, 1.0) + 51.0) > 0.4) line = min(line, seg(f, a, starIn(o + vec2(0.0, 1.0), 90.0)));
    }
    col += vec3(0.62, 0.4, 0.1) * smoothstep(0.016, 0.006, line) * 0.5 + vec3(1.0, 0.8, 0.4) * smoothstep(0.045, 0.02, star);
    return col; }`;

/** What a pool that is neither water nor fire looks like: GLSL that sets `col`, and `a` where it can be seen through. */
const POOL_LOOK = {
  // No floor: crystal below crystal, each course deeper and dimmer, in the colour of whichever side of the hub it is on, and light coming up between.
  prism: `
    vec3 eye = normalize(vW - cameraPosition); vec2 fall = eye.xz / max(0.25, -eye.y); col = vec3(0.004, 0.002, 0.012);
    float turn_ = fract((atan(p.y - uHub.y, p.x - uHub.x) - 1.5708) / 6.2832 + 0.03); vec3 hue = pow(max(0.5 + 0.5 * cos(6.2832 * (turn_ * 0.82 + vec3(0.0, 0.67, 0.34))), 0.0), vec3(1.6)) + 0.03;
    for (int i = 3; i >= 0; i--) { float k = float(i); vec2 q = p + fall * (1.2 + k * 3.4); vec2 s = plates(q * (0.42 + k * 0.05) + k * 17.0); float dim = 1.0 / (1.0 + k * 0.9); float top_ = step(0.34 + k * 0.06, s.y); float edge_ = smoothstep(0.09, 0.01, s.x); vec3 face = hue * (0.05 + 0.22 * fract(s.y * 9.0)) * mix(0.5, 1.1, smoothstep(0.0, 0.5, s.x)) * dim; col = mix(col, face, top_); col += hue * (edge_ * 0.5 * top_ + (1.0 - top_) * 0.05) * dim * (0.7 + 0.3 * sin(uTime * 0.7 + s.y * 30.0)); }
    col = col * 0.62 + hue * smoothstep(0.5, 0.0, lip) * 0.2; col += vec3(1.0) * step(0.965, h21(floor((p + fall * 2.0) * 3.0))) * smoothstep(0.3, 0.05, length(fract((p + fall * 2.0) * 3.0) - 0.5)) * 0.4 * (0.5 + 0.5 * sin(uTime * 1.3 + h21(floor((p + fall * 2.0) * 3.0)) * 90.0));`,
  // The tops of clouds a long way down, going slowly by, the sun on one side of them.
  clouds: `
    vec3 eye = normalize(vW - cameraPosition); vec2 fall = eye.xz / max(0.25, -eye.y); col = vec3(0.16, 0.28, 0.36);
    for (int i = 2; i >= 0; i--) { float k = float(i); vec2 q = (p + fall * (2.0 + k * 7.0)) * (0.13 - k * 0.022) + vec2(uTime * (0.018 - k * 0.004), k * 31.0); q += (vec2(vn(q * 1.7), vn(q * 1.7 + 9.0)) - 0.5) * 0.9; float c = vn(q) * 0.55 + vn(q * 2.3) * 0.28 + vn(q * 5.1) * 0.17; float lit_ = vn(q + vec2(0.16, -0.14)) * 0.55 + vn(q * 2.3 + vec2(0.3, -0.26)) * 0.28 + vn(q * 5.1) * 0.17; vec3 puff = mix(vec3(0.3, 0.38, 0.44), vec3(0.86, 0.78, 0.62), clamp(0.55 + (c - lit_) * 3.4, 0.0, 1.0)); col = mix(col, puff * (1.0 - k * 0.16), smoothstep(0.4, 0.6, c)); }
    col = mix(col, vec3(0.9, 0.84, 0.7), smoothstep(0.4, 0.0, lip) * 0.25);`,
  // Broken floor round it catches the light from below.
  stars: `col = heavens(vW, cameraPosition, uHub, uTime); col += vec3(0.1, 0.2, 0.42) * smoothstep(0.55, 0.0, lip) * (0.5 + 0.2 * sin(uTime * 0.6 + p.x * 0.2));`,
  // Thick, all but black until light lies on it, its skin drawn tight and slipping.
  blood: `
    vec2 q = p + (vec2(vn(p * 0.3 + uTime * 0.03), vn(p * 0.3 + 5.0 - uTime * 0.025)) - 0.5) * 3.4;
    float m = vn(q * 0.5 + uTime * 0.045); float n = vn(q * 0.8 - uTime * 0.04);
    col = mix(vec3(0.045, 0.001, 0.005), vec3(0.24, 0.006, 0.016), m);
    col += vec3(0.5, 0.02, 0.035) * smoothstep(0.07, 0.0, abs(m - n)) * 0.8 + vec3(1.0, 0.42, 0.38) * smoothstep(0.014, 0.0, abs(m - n)) * 0.55;
    vec2 c = floor(p / 3.1); float seed = h21(c); float t = fract(uTime * (0.07 + seed * 0.07) + seed);
    float d = length(p - (c + 0.5 + (vec2(h21(c + 3.0), h21(c + 5.0)) - 0.5) * 0.6) * 3.1);
    if (seed > 0.4) { col = mix(col, vec3(0.36, 0.012, 0.022), smoothstep(t * 0.5 + 0.02, t * 0.5 - 0.05, d) * smoothstep(0.62, 0.58, t)); col += vec3(0.8, 0.2, 0.18) * smoothstep(0.09, 0.02, abs(d - 0.45 - (t - 0.6) * 1.6)) * step(0.6, t) * (1.0 - t); }
    col = mix(col, vec3(0.02, 0.0, 0.003), smoothstep(0.32, 0.0, lip) * 0.85);`,
  // What runs under a city: thick and green, dragging scum and oil along with it, gas breaking through its skin.
  sludge: `
    vec2 q = p + (vec2(vn(p * 0.6 + uTime * 0.06), vn(p * 0.6 + 4.0 - uTime * 0.05)) - 0.5) * 1.8;
    float m = vn(q * 0.9 + uTime * 0.05); float n = vn(q * 1.4 - uTime * 0.06);
    col = mix(vec3(0.012, 0.022, 0.006), vec3(0.075, 0.115, 0.018), m);
    col += vec3(0.2, 0.32, 0.05) * smoothstep(0.05, 0.0, abs(m - n)) * 0.5;
    col += mix(vec3(0.1, 0.03, 0.12), vec3(0.02, 0.11, 0.12), vn(q * 2.2)) * smoothstep(0.62, 0.8, vn(q * 0.5 + 30.0)) * 0.5;
    float raft = vn(q * 0.8 + 60.0) * 0.6 + vn(q * 3.1) * 0.4; vec2 cell = plates(q * 4.0);
    col = mix(col, vec3(0.2, 0.23, 0.08) * (0.55 + 0.6 * cell.y) * smoothstep(0.0, 0.14, cell.x), smoothstep(0.64, 0.68, raft + smoothstep(0.35, 0.0, lip) * 0.16));
    vec2 c = floor(p / 1.7); float seed = h21(c); float t = fract(uTime * (0.12 + seed * 0.12) + seed);
    float d = length(p - (c + 0.5 + (vec2(h21(c + 3.0), h21(c + 5.0)) - 0.5) * 0.6) * 1.7);
    if (seed > 0.4) { col = mix(col, vec3(0.2, 0.36, 0.06), smoothstep(t * 0.3 + 0.02, t * 0.3 - 0.04, d) * smoothstep(0.62, 0.58, t)); col += vec3(0.24, 0.4, 0.08) * smoothstep(0.05, 0.01, abs(d - 0.28 - (t - 0.6) * 0.9)) * step(0.6, t) * (1.0 - t); }
    col = mix(col, vec3(0.02, 0.03, 0.008), smoothstep(0.16, 0.0, lip) * 0.8);`,
  // Clear, cold, and never quite still: the bed shows through it and the light nets over it.
  tide: `
    float m = vn(p * 0.6 + vec2(uTime * 0.12, uTime * 0.08));
    col = mix(vec3(0.004, 0.07, 0.1), vec3(0.02, 0.2, 0.21), m);
    col += vec3(0.42, 0.92, 0.86) * web(p, uTime) * 0.34;
    float wash = 0.16 + 0.07 * sin(uTime * 1.3 + p.x * 0.7 + p.y * 0.5) + (vn(p * 6.0 + uTime * 0.2) - 0.5) * 0.16; col = mix(col, vec3(0.62, 0.95, 0.9), smoothstep(wash + 0.05, wash - 0.03, lip) * smoothstep(0.24, 0.5, vn(p * 4.4 - uTime * 0.15)) * 0.7);
    a = mix(0.84, 0.6, smoothstep(0.4, 0.0, lip));`,
};

/**
 * Still pools: `cells` is a list of { x, y, z } (world, one square metre each, x and z its low corner; `under` for one the bank hides). `kind` is
 * 'lava', 'hellfire' (crimson), 'water', 'tide' (clear and sea green), 'blood', 'gore', 'ichor' (honey, and what spiders keep), 'ink', 'midnight' (black, with lamps on it), 'sludge' (a drain's), 'prism' (crystal all the way down, its colours round `hub`), 'clouds' (seen from above) or 'stars' (no floor, and the sky far
 * under it, turning round `hub`). The distance of every corner from the shore lights its edge.
 */
export function poolSheet(cells, kind, time, name, hub = [0, 0]) {
  const wet = new Set(cells.filter((c) => !c.under).map((c) => `${c.x},${c.z}`));
  const edgeAt = (x, z) => {
    let best = 4;
    for (let dz = -4; dz < 4; dz++) for (let dx = -4; dx < 4; dx++) if (!wet.has(`${x + dx},${z + dz}`)) best = Math.min(best, Math.hypot(dx + 0.5, dz + 0.5) - 0.7);
    return Math.max(0, best / 3.3);
  };
  const pos = [];
  const edge = [];
  const idx = [];
  const memo = new Map();
  for (const c of cells) {
    const base = pos.length / 3;
    for (const [x, z] of [[c.x, c.z], [c.x, c.z + 1], [c.x + 1, c.z + 1], [c.x + 1, c.z]]) {
      const key = `${x},${z}`;
      if (!memo.has(key)) memo.set(key, edgeAt(x, z));
      pos.push(x, c.y, z);
      edge.push(memo.get(key));
    }
    idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('aEdge', new THREE.Float32BufferAttribute(edge, 1));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  const lava = kind === 'lava' || kind === 'hellfire';
  const own = POOL_LOOK[kind];
  const solid = lava || (own && kind !== 'tide');
  const L = LIQUID[kind];
  const mat = new THREE.ShaderMaterial({
    transparent: !solid,
    depthWrite: !!solid,
    fog: false,
    uniforms: { uTime: time, uHub: { value: new THREE.Vector2(...hub) } },
    vertexShader: 'attribute float aEdge; varying float vE; varying vec3 vW; varying float vFar; void main(){ vE = aEdge; vW = position; vec4 mv = modelViewMatrix * vec4(position, 1.0); vFar = -mv.z; gl_Position = projectionMatrix * mv; }',
    fragmentShader: `
      varying float vE; varying vec3 vW; varying float vFar; uniform float uTime; uniform vec2 uHub;
      ${NOISE_GLSL}
      ${LAVA_GLSL}
      ${kind === 'stars' ? HEAVENS_GLSL : ''}
      void main(){
        vec2 p = vW.xz;
        float lip = vE + (vn(p * 2.0) - 0.5) * 0.24;
        ${own ? `
        vec3 col; float a = 1.0;
        ${own}
        gl_FragColor = vec4(col * mix(0.4, 1.0, smoothstep(110.0, 40.0, vFar)), a);` : lava ? `
        vec3 col = molten(p, lip, uTime);
        // A bubble swells and bursts here and there.
        vec2 c = floor(p / 2.6); float seed = h21(c); float t = fract(uTime * (0.14 + seed * 0.12) + seed);
        vec2 at = (c + 0.5 + (vec2(h21(c + 3.0), h21(c + 5.0)) - 0.5) * 0.6) * 2.6;
        float d = length(p - at);
        if (seed > 0.45) { col = mix(col, vec3(1.0, 0.72, 0.2), smoothstep(t * 0.5 + 0.02, t * 0.5 - 0.08, d) * smoothstep(0.52, 0.48, t)); col += vec3(0.9, 0.4, 0.06) * smoothstep(0.13, 0.03, abs(d - 0.5 - (t - 0.5) * 1.1)) * step(0.5, t) * (1.0 - t) * smoothstep(0.35, 0.7, vn(p * 3.3 + seed * 40.0)) * 1.3; }
        ${kind === 'hellfire' ? 'col = hellish(col);' : ''}
        gl_FragColor = vec4(col * mix(0.5, 1.0, smoothstep(110.0, 40.0, vFar)), 1.0);` : `
        float a = vn(p * 0.8 + vec2(uTime * 0.1, uTime * 0.06));
        float b = vn(p * 1.3 - vec2(uTime * 0.07, uTime * 0.09));
        vec3 col = mix(vec3(${L.deep}), vec3(${L.high}), a);
        // Light lying on it in broad soft shapes, and only here and there drawn out to a bright thread.
        float slick = smoothstep(0.52, 0.78, vn(p * vec2(1.1, 2.7) + vec2(uTime * 0.12, -uTime * 0.07)) * 0.5 + b * 0.5);
        col += vec3(${L.gleam}) * (slick * 0.11 + smoothstep(0.05, 0.0, abs(a - b)) * smoothstep(0.45, 0.7, vn(p * 0.33 + 17.0 + uTime * 0.03)) * 0.26);
        vec2 c = floor(p / 3.4); float seed = h21(c); float t = fract(uTime * (0.14 + seed * 0.1) + seed);
        vec2 at = (c + 0.5 + (vec2(h21(c + 3.0), h21(c + 5.0)) - 0.5) * 0.4) * 3.4;
        col += vec3(${L.ring}) * (smoothstep(0.07, 0.0, abs(length(p - at) - t)) + 0.5 * smoothstep(0.06, 0.0, abs(length(p - at) - t * 0.62))) * (1.0 - t) * (1.0 - t) * step(0.4, seed) * 0.4;
        col = mix(col, vec3(${L.rim}), smoothstep(0.3, 0.0, lip) * 0.7);
        gl_FragColor = vec4(col, mix(${L.clear[0]}, ${L.clear[1]}, smoothstep(0.3, 0.0, lip)));`}
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = name;
  mesh.renderOrder = solid ? 0 : 3;
  return mesh;
}

/**
 * Something pouring down a wall: `kind` 'lava', 'hellfire', 'blood', 'sand', 'stars' (light, falling), or one of LIQUID. `falls`: { x, y, z, yaw, w, h, out } in world metres - the
 * foot of it at (x, y, z), its face turned to `yaw`, leaning `out` metres from the wall at its foot.
 */
export function pourSheet(falls, kind, time, name, light = null) {
  const pos = [];
  const uv = [];
  const idx = [];
  const rows = 10;
  const cols = 4;
  for (const f of falls) {
    const base = pos.length / 3;
    const c = Math.cos(f.yaw);
    const s = Math.sin(f.yaw);
    for (let r = 0; r <= rows; r++) for (let k = 0; k <= cols; k++) {
      const t = r / rows; // 0 at the lip, 1 at the foot
      const u = (k / cols - 0.5) * f.w * (0.8 + t * 0.3);
      const bulge = (1 - (2 * k / cols - 1) ** 2) * 0.28 + Math.sqrt(t) * (f.out ?? 0.5);
      pos.push(f.x + c * u + s * bulge, f.y + f.h * (1 - t), f.z - s * u + c * bulge);
      uv.push(u + (f.x * 0.7 + f.z) % 17, f.h * t, t, Math.abs(2 * k / cols - 1));
    }
    for (let r = 0; r < rows; r++) for (let k = 0; k < cols; k++) {
      const a = base + r * (cols + 1) + k;
      idx.push(a, a + cols + 1, a + 1, a + 1, a + cols + 1, a + cols + 2);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('aFall', new THREE.Float32BufferAttribute(uv, 4));
  geo.setIndex(idx);
  geo.computeBoundingSphere();
  const lava = kind === 'lava' || kind === 'hellfire' || kind === 'blood';
  const L = LIQUID[kind];
  const mat = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    transparent: !lava,
    depthWrite: lava,
    fog: false,
    uniforms: { uTime: time, uLight: light ?? PLAIN },
    vertexShader: 'attribute vec4 aFall; varying vec4 vF; void main(){ vF = aFall; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `
      varying vec4 vF; uniform float uTime; uniform vec3 uLight;
      ${NOISE_GLSL}
      ${LAVA_GLSL}
      void main(){
        vec2 p = vF.xy;
        float rag = vn(vec2(p.x * 0.7, p.y * 0.8 - uTime * ${(lava ? 0.5 : 2.2 * (L?.pace ?? 1)).toFixed(2)})) - 0.5;
        if (vF.w > 0.92 + rag * 0.4) discard;
        ${lava ? `
        // Slow, thick ropes of it, the crust drawn out long.
        float s = vn(vec2(p.x * 1.7 + rag, p.y * 0.34 - uTime * 0.42)) * 0.6 + vn(vec2(p.x * 4.2, p.y * 0.8 - uTime * 0.7)) * 0.4;
        float heat = clamp(0.95 - vF.w * 0.4 - s * 0.62 + (1.0 - vF.z) * 0.1, 0.0, 1.0);
        vec3 col = mix(vec3(0.12, 0.012, 0.005), vec3(0.8, 0.09, 0.006), smoothstep(0.1, 0.35, heat));
        col = mix(col, vec3(1.0, 0.33, 0.025), smoothstep(0.35, 0.6, heat));
        col = mix(col, vec3(1.0, 0.82, 0.36), smoothstep(0.6, 0.85, heat));
        ${kind === 'hellfire' ? 'col = hellish(col);' : ''}
        ${kind === 'blood' ? 'col = mix(vec3(0.05, 0.001, 0.005), vec3(0.34, 0.008, 0.02), smoothstep(0.15, 0.6, heat)) + vec3(0.9, 0.3, 0.28) * smoothstep(0.72, 0.9, heat) * 0.6;' : ''}
        gl_FragColor = vec4(col, 1.0);` : kind === 'stars' ? `
        // Motes of it, some falling faster than others, in a thin blue veil.
        float s = 0.0;
        for (int i = 0; i < 3; i++) { float k = float(i); vec2 g = vec2(p.x * (2.2 + k), p.y * 0.9 - uTime * (1.4 + k * 0.9)); vec2 c = floor(g); s += step(0.72, h21(c + k * 9.0)) * smoothstep(0.3, 0.06, length((fract(g) - 0.5) * vec2(1.0, 0.55))) * (1.0 - k * 0.2); }
        float veil = vn(vec2(p.x * 1.6, p.y * 0.3 - uTime * 0.8));
        vec3 col = mix(vec3(0.1, 0.24, 0.6), vec3(1.0, 0.92, 0.66), min(1.0, s));
        gl_FragColor = vec4(col, (1.0 - smoothstep(0.5, 1.0, vF.w)) * max(veil * 0.34, min(1.0, s)) * mix(1.0, 0.35, vF.z));` : L ? `
        // Ropes of it, white where they break up, and all of it white at the foot.
        float s = vn(vec2(p.x * 3.4, p.y * 0.42 - uTime * ${(3.4 * L.pace).toFixed(2)})) * 0.6 + vn(vec2(p.x * 9.0, p.y * 1.0 - uTime * ${(5.2 * L.pace).toFixed(2)})) * 0.4;
        float white = smoothstep(0.5, 0.86, s + vF.z * vF.z * 0.3 + vF.w * 0.12);
        vec3 col = mix(vec3(${L.fall[0]}), vec3(${L.fall[1]}), white);
        gl_FragColor = vec4(col * uLight, (1.0 - smoothstep(0.66, 1.0, vF.w)) * (${kind === 'water' ? '0.42' : '0.8'} + white * 0.5));` : `
        float s = vn(vec2(p.x * 5.0, p.y * 0.7 - uTime * 3.2)) * 0.6 + vn(vec2(p.x * 11.0, p.y * 1.6 - uTime * 5.0)) * 0.4;
        vec3 col = mix(vec3(0.42, 0.24, 0.08), vec3(0.95, 0.68, 0.32), s);
        gl_FragColor = vec4(col, (1.0 - smoothstep(0.55, 1.0, vF.w)) * (0.45 + s * 0.5) * mix(1.0, 0.55, vF.z));`}
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = name;
  mesh.renderOrder = lava ? 0 : 4;
  return mesh;
}

/**
 * Open water over a cave's bed: `cells` is a list of { x, y, z, deep } (world, one square metre each, x and z its low
 * corner; deep 0 at the shore to 1 over the deeps). Its shallows are clear, its deeps dark, it breaks in foam along
 * every shore, and it throws back the light `litAt(x, z)` ([r, g, b], linear) that falls on it. `P` is { shallow, deep,
 * crest } as hex colours. `drips` opens rings on it where water falls from the roof; `foam` is how white its shores are.
 */
export function seaSheet(cells, P, litAt, time, name, { drips = false, foam = 1, shore = null } = {}) {
  const wet = new Map(cells.map((c) => [`${c.x},${c.z}`, c]));
  const memo = new Map();
  const corner = (x, z) => {
    const key = `${x},${z}`;
    if (memo.has(key)) return memo.get(key);
    let near = 5;
    for (let dz = -5; dz < 5; dz++) for (let dx = -5; dx < 5; dx++) if (!wet.has(`${x + dx},${z + dz}`)) near = Math.min(near, Math.hypot(Math.max(0, dx > 0 ? dx : -dx - 1), Math.max(0, dz > 0 ? dz : -dz - 1)));
    if (shore) near = Math.min(near, shore(x, z));
    let deep = 0;
    let n = 0;
    for (const [dx, dz] of [[0, 0], [-1, 0], [0, -1], [-1, -1]]) {
      const c = wet.get(`${x + dx},${z + dz}`);
      if (c) {
        deep += c.deep;
        n++;
      }
    }
    const out = { sea: [near / 4, deep / Math.max(1, n)], lit: [...litAt(x, z)] };
    memo.set(key, out);
    return out;
  };
  const pos = [];
  const sea = [];
  const glow = [];
  const idx = [];
  for (const c of cells) {
    const base = pos.length / 3;
    for (const [x, z] of [[c.x, c.z], [c.x, c.z + 1], [c.x + 1, c.z + 1], [c.x + 1, c.z]]) {
      const at = corner(x, z);
      pos.push(x, c.y, z);
      sea.push(...at.sea);
      glow.push(...at.lit);
    }
    idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('aSea', new THREE.Float32BufferAttribute(sea, 2));
  geo.setAttribute('aLit', new THREE.Float32BufferAttribute(glow, 3));
  geo.setIndex(idx);
  geo.computeBoundingSphere();
  const v3 = (hex) => `vec3(${lin(hex).map((c) => c.toFixed(4)).join(', ')})`;
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    fog: true,
    uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), uTime: time },
    vertexShader: `
      attribute vec2 aSea; attribute vec3 aLit; varying vec2 vSea; varying vec3 vLit; varying vec3 vW;
      #include <fog_pars_vertex>
      void main(){ vSea = aSea; vLit = aLit; vW = position; vec4 mvPosition = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `
      varying vec2 vSea; varying vec3 vLit; varying vec3 vW; uniform float uTime;
      #include <fog_pars_fragment>
      ${NOISE_GLSL}
      void main(){
        vec2 p = vW.xz;
        float swell = vn(p * 0.2 + vec2(uTime * 0.11, -uTime * 0.05));
        float deep = clamp(vSea.y + (swell - 0.5) * 0.24, 0.0, 1.0);
        float net = web(p * 0.62, uTime * 1.2);
        float fine = web(p * 1.5 + 40.0, uTime * 1.5);
        vec3 col = mix(${v3(P.shallow)}, ${v3(P.deep)}, smoothstep(0.02, 0.62, deep));
        col += ${v3(P.crest)} * (net * (0.16 + 0.5 * swell) + fine * 0.12) * mix(1.0, 0.5, deep);
        // The lamps, broken up in it.
        col += vLit * (0.1 + 0.55 * net + 0.35 * fine + 0.5 * smoothstep(0.7, 0.92, vn(p * 2.4 + vec2(uTime * 0.7, -uTime * 0.5))));
        // Foam creeps up every shore and slides back, and a thinner line follows it in.
        float wash = vSea.x + (vn(p * 1.4) - 0.5) * 0.2 - 0.05 * sin(uTime * 0.8 + vn(p * 0.2) * 12.0);
        float torn = smoothstep(0.32, 0.52, vn(p * 2.8 + uTime * 0.12) * 0.65 + vn(p * 7.9 - uTime * 0.2) * 0.35);
        float foam = smoothstep(0.17, 0.1, wash) * torn + 0.5 * smoothstep(0.05, 0.0, abs(wash - 0.36 - 0.05 * sin(uTime * 0.5))) * smoothstep(0.42, 0.62, vn(p * 2.2 - uTime * 0.1));
        col = mix(col, vec3(0.42, 0.66, 0.68) + vLit * 0.4, clamp(foam, 0.0, 1.0) * ${(0.7 * foam).toFixed(2)});
        vec2 spot = floor(vW.xz * 5.0); float glint = step(0.98, h21(spot + floor(uTime * 1.6))) * smoothstep(0.34, 0.0, length(fract(vW.xz * 5.0) - 0.5)) * sin(fract(uTime * 1.6) * 3.1416) * smoothstep(0.45, 0.8, swell);
        col += vec3(0.5, 0.75, 0.8) * glint;
        ${drips ? `
        // Drops from the roof: a ring opens where each lands.
        vec2 yard = floor(vW.xz / 2.6);
        float beat = uTime * 0.42 + h21(yard) * 9.0;
        vec2 fell = (yard + 0.3 + 0.4 * vec2(h21(yard + floor(beat)), h21(yard + floor(beat) + 7.0))) * 2.6;
        float out1 = length(p - fell);
        float age = fract(beat);
        float ring = smoothstep(0.1, 0.03, abs(out1 - age * 1.1)) * (1.0 - age) * step(0.45, h21(yard + floor(beat) + 3.0));
        col += vec3(0.4, 0.62, 0.62) * ring;
        glint = max(glint, ring * 0.6);` : ''}
        gl_FragColor = vec4(col, clamp(mix(0.42, 0.9, smoothstep(0.0, 0.5, deep)) + foam * ${(0.4 * foam).toFixed(2)} + glint, 0.0, 1.0));
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = name;
  mesh.renderOrder = 3;
  return mesh;
}

/** Mist lying over a floor or a water, in two slow layers from `y`: `P` is { from, to, k } (colours as hex, k how thick). */
export function mistSheet({ x, y, z, w, d }, P, time, name) {
  const v3 = (hex) => `vec3(${lin(hex).map((c) => c.toFixed(4)).join(', ')})`;
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    fog: false,
    uniforms: { uTime: time },
    vertexShader: 'varying vec3 vW; varying float vFar; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vec4 mv = viewMatrix * w; vFar = -mv.z; gl_Position = projectionMatrix * mv; }',
    fragmentShader: `
      varying vec3 vW; varying float vFar; uniform float uTime;
      ${NOISE_GLSL}
      void main(){
        vec2 p = vW.xz * 0.11 + vec2(uTime * 0.035, uTime * 0.02) + vW.y;
        p += vec2(vn(p * 0.8 + uTime * 0.02), vn(p * 0.8 + 5.0)) * 1.2;
        float f = vn(p) * 0.55 + vn(p * 2.4 - uTime * 0.05) * 0.3 + vn(p * 5.1) * 0.15;
        float a = smoothstep(0.42, 0.8, f) * ${P.k.toFixed(3)} * smoothstep(74.0, 34.0, vFar);
        gl_FragColor = vec4(mix(${v3(P.from)}, ${v3(P.to)}, f), a);
        #include <colorspace_fragment>
      }`,
  });
  const g = new THREE.Group();
  g.name = name;
  for (const [up, k] of [[0, 0], [0.6, 1]]) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat);
    m.rotation.x = -Math.PI / 2;
    m.position.set(x + w / 2, y + up, z + d / 2 + k);
    m.renderOrder = 4;
    m.name = `${name}-layer`;
    g.add(m);
  }
  return g;
}

/** Paints cell `i` with stone of colour `base` under a cave's own dusk and the lamps' light `shed` (from lampField). */
export function paintStone(land, i, tile, base, shed, gain = 1) {
  setStone(land, i, tile, [base[0] * (1 + shed[0] * gain), base[1] * (1 + shed[1] * gain), base[2] * (1 + shed[2] * gain)]);
}

/** Every rock cell with floor beside it: { x, z, nx, nz, yaw, n }, n its own number 0..1, yaw turned to the floor. */
export function wallSpots(cellOpen, W, D, seed) {
  const out = [];
  for (let z = 2; z < D - 2; z++) for (let x = 2; x < W - 2; x++) {
    if (cellOpen(x, z)) continue;
    const side = [[0, 1], [1, 0], [-1, 0], [0, -1]].find(([dx, dz]) => cellOpen(x + dx, z + dz));
    if (side) out.push({ x, z, nx: side[0], nz: side[1], yaw: Math.atan2(side[0], side[1]), n: noise(x, z, seed) });
  }
  return out;
}

/** Keeps things apart: room(x, z, r) is true, and takes the place, when nothing taken before lies within r of it. */
export function spacing() {
  const used = [];
  return (x, z, r) => {
    for (const [ux, uz] of used) if (Math.hypot(ux - x, uz - z) < r) return false;
    used.push([x, z]);
    return true;
  };
}

/** Distance from (x, z) to a line through `path`. */
export function wayDist(path, x, z) {
  let best = Infinity;
  for (let k = 0; k < path.length - 1; k++) {
    const [ax, az] = path[k];
    const dx = path[k + 1][0] - ax;
    const dz = path[k + 1][1] - az;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
    best = Math.min(best, Math.hypot(x - ax - dx * t, z - az - dz * t));
  }
  return best;
}

/** Where a point lies by a line through `path`: `along` it 0..1, and how far `off` it, less than 0 on its left. */
export function wayAt(path, x, z) {
  const lens = [0];
  for (let k = 1; k < path.length; k++) lens.push(lens[k - 1] + Math.hypot(path[k][0] - path[k - 1][0], path[k][1] - path[k - 1][1]));
  let best = Infinity;
  const out = { along: 0, off: 0, length: lens.at(-1) };
  for (let k = 0; k < path.length - 1; k++) {
    const [ax, az] = path[k];
    const dx = path[k + 1][0] - ax;
    const dz = path[k + 1][1] - az;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
    const far = Math.hypot(x - ax - dx * t, z - az - dz * t);
    if (far >= best) continue;
    best = far;
    out.along = (lens[k] + (lens[k + 1] - lens[k]) * t) / out.length;
    out.off = far * (dx * (z - az) - dz * (x - ax) < 0 ? -1 : 1);
  }
  return out;
}

/** Where an arch stands across the way: from wall to wall at a point `t` along the stretch from a to b. */
export function archAcross(cellOpen, [ax, az], [bx, bz], t, min = 4.4, max = 8) {
  const along = Math.atan2(bx - ax, bz - az);
  const nx = Math.cos(along);
  const nz = -Math.sin(along);
  const px = ax + (bx - ax) * t;
  const pz = az + (bz - az) * t;
  const reach = (s) => {
    let d = 0;
    while (d < max + 2 && cellOpen(Math.floor(px + nx * s * d), Math.floor(pz + nz * s * d))) d += 0.25;
    return d;
  };
  const R = reach(1);
  const L = reach(-1);
  const mid = (R - L) / 2;
  return { x: px + nx * mid, z: pz + nz * mid, along, half: Math.max(min, Math.min(max, (R + L) / 2 + 0.2)), nx, nz };
}

const _a = new THREE.Color();
const _b = new THREE.Color();
/** A den's light part way (k 0..1) between two moods. */
export function moodBlend(from, to, k) {
  if (k <= 0) return from;
  if (k >= 1) return to;
  const out = {};
  for (const key of ['near', 'far', 'hemi', 'sunI']) out[key] = from[key] + (to[key] - from[key]) * k;
  for (const key of ['fog', 'bg', 'sky', 'ground', 'sun']) out[key] = _a.setHex(from[key]).lerp(_b.setHex(to[key]), k).getHex();
  return out;
}

/** Light slanting down through a hole in the rock, from `from` to `to` ([x, y, z]), in a few leaning shafts [r0, r1, dx]. */
export function lightShafts(from, to, shafts, color, k, time, name) {
  const g = new THREE.Group();
  g.name = name;
  const [r, gr, b] = lin(color);
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    fog: false,
    uniforms: { uTime: time },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `
      varying vec2 vUv; uniform float uTime;
      ${NOISE_GLSL}
      void main(){
        float ray = 0.3 + 0.7 * vn(vec2(vUv.x * 26.0, uTime * 0.12));
        float a = smoothstep(0.0, 0.3, vUv.y) * smoothstep(1.0, 0.86, vUv.y) * ray * (0.7 + 0.3 * vn(vec2(uTime * 0.09, 2.0))) * ${k.toFixed(3)};
        gl_FragColor = vec4(vec3(${r.toFixed(3)}, ${gr.toFixed(3)}, ${b.toFixed(3)}) * a, 1.0);
      }`,
  });
  const a = new THREE.Vector3(...from);
  const z = new THREE.Vector3(...to);
  const axis = a.clone().sub(z);
  for (const [r0, r1, dx] of shafts) {
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, axis.length(), 24, 1, true), mat);
    shaft.position.copy(a).add(z).multiplyScalar(0.5);
    shaft.position.x += dx;
    shaft.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), axis.clone().normalize());
    shaft.renderOrder = 5;
    shaft.name = `${name}-ray`;
    g.add(shaft);
  }
  return g;
}

/** The colour of a den's map, cell by cell: `at(i, x, z)` gives [r, g, b]. */
export function paintMap(W, D, at) {
  const c = document.createElement('canvas');
  c.width = W;
  c.height = D;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(W, D);
  for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) {
    const i = z * W + x;
    const rgb = at(i, x, z);
    for (let k = 0; k < 3; k++) img.data[i * 4 + k] = rgb[k];
    img.data[i * 4 + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  return c;
}

/** The light of one kind of room, for a den's `kindMoods` (src/world/wardedDen.js): fog, the dark behind it, the light from above and below, the lamp over all. */
export const roomLight = (fog, bg, sky, ground, sun, more = {}) => ({ fog, bg, near: 26, far: 96, sky, ground, hemi: 1.6, sun, sunI: 0.95, ...more });

const bothSides = new Map();
/** The same paint drawn from behind too, for a model turned in a glass (a scale of -1). */
export function twoSided(mat) {
  if (mat.side === THREE.DoubleSide) return mat;
  if (!bothSides.has(mat)) bothSides.set(mat, Object.assign(mat.clone(), { side: THREE.DoubleSide }));
  return bothSides.get(mat);
}
/** Turns a model of the prop yard's in a glass, left for right. */
export function mirrored(g) {
  g.scale.x *= -1;
  for (const m of g.children) m.material = twoSided(m.material);
  return g;
}
