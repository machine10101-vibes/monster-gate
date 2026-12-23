import { SURFACE_GLSL, waterSky, SKY_WATER_GLSL, FALL_GLSL } from './waterDetail.js';
import * as THREE from 'three';
import { profileAt } from './casindoraTerrain.js';
import { CAS_ORIGIN, CAS_TILE, CAS_COLS, CAS_ROWS } from '../data/casindora.js';

/**
 * Casindora's water: the sea and the lakes in each tile (on the world's own water shader), the rivers as ribbons
 * that run downhill at their own level with the current flowing along them, the waterfalls as falling sheets with
 * foam and mist at the foot, and one wide sea under the whole continent for the tiles not yet built.
 */

const T = CAS_TILE;

let riverMat = null;
let fallMat = null;
let mistMat = null;
const uTime = { value: 0 };

/** The river shader: the world water's colours, with its ripples carried downstream. */
function riverMaterial(base) {
  if (riverMat) return riverMat;
  riverMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: true,
    fog: true,
    uniforms: THREE.UniformsUtils.merge([
      THREE.UniformsLib.fog,
      {
        uLight: { value: 1 },
        uDeep: { value: new THREE.Color(0x1c5a7e) },
        uShallow: { value: new THREE.Color(0x5cbcc4) },
        uFoam: { value: new THREE.Color(0xffffff) },
      },
    ]),
    vertexShader: `
      #include <fog_pars_vertex>
      attribute vec3 aFlow; // along (cells), across (-1..1), speed
      varying vec3 vFlow;
      varying vec3 vWorld;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorld = wp.xyz;
        vFlow = aFlow;
        vec4 mvPosition = viewMatrix * wp;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `
      #include <common>
      #include <fog_pars_fragment>
      uniform float uTime;
      uniform float uLight;
      uniform vec3 uDeep;
      uniform vec3 uShallow;
      uniform vec3 uFoam;
      varying vec3 vFlow;
      varying vec3 vWorld;
      ${SURFACE_GLSL}
      ${SKY_WATER_GLSL}
      void main() {
        // Keep phase continuous over changes in slope. Speed adds whitewater
        // without multiplying elapsed time by a varying per-vertex value.
        float along = vFlow.x - uTime*1.45;
        float across = vFlow.y;
        float edge = 1.0 - abs(across);
        float fast = smoothstep(1.2,4.8,vFlow.z);
        float detail = 1.0 - smoothstep(10.0,48.0,distance(cameraPosition,vWorld));
        vec2 flow = vec2(across*4.6,along*.56);
        vec3 r = waterRipple(flow,uTime*.38,detail);
        float eddy = waterField(flow*vec2(3.8,1.2) + r.yz*.23).x;
        vec3 col = mix(uShallow, uDeep, smoothstep(.04,.87,edge));
        col += vec3(.08,.17,.12)*waterLace(flow+r.yz*.07,uTime*.55)*(1.0-edge)*detail;
        col = waterLight(col,vWorld,r,.086+.06*fast,detail,1.0);
        float fringe = 1.0 - smoothstep(.01,.19,edge + (r.x-.5)*.13);
        float white = smoothstep(.66,.92,eddy)*(.13+.65*fast)*detail;
        float bank = fringe*smoothstep(.16,.64,eddy+.24-edge);
        col = mix(col,uFoam*(1.0-.78*uWaterNight),max(white,bank*.87));
        gl_FragColor = vec4(col*uLight, .84 + .16*edge);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  });
  Object.assign(riverMat.uniforms, waterSky);
  riverMat.uniforms.uTime = uTime;
  void base;
  return riverMat;
}

function fallMaterial() {
  if (fallMat) return fallMat;
  fallMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    fog: true,
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {}]),
    vertexShader: `
      #include <fog_pars_vertex>
      varying vec2 vUv;
      void main(){ vUv = uv; vec4 mvPosition = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `
      #include <common>
      #include <fog_pars_fragment>
      uniform float uTime; varying vec2 vUv;
      ${SURFACE_GLSL}
      ${FALL_GLSL}
      void main(){
        gl_FragColor = fallingSheet(vUv, uTime, vec3(.065,.34,.48));
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  });
  fallMat.uniforms.uTime = uTime;
  return fallMat;
}

function mistMaterial() {
  if (!mistMat) mistMat = new THREE.PointsMaterial({ color: 0xeaf7ff, size: 0.6, transparent: true, opacity: 0.5, depthWrite: false });
  return mistMat;
}

export function tickCasindoraWater(t, light = 1) {
  uTime.value = t;
  if (riverMat) riverMat.uniforms.uLight.value = light;
}

/** World x, z of a continent cell. */
const wx = (X) => X + CAS_ORIGIN.x;
const wz = (Z) => Z + CAS_ORIGIN.z;

/**
 * Sea and lake water for one tile, on the world's water material: a quad per wet cell at its own level, with the
 * depth and distance-to-shore the shader foams by. River cells are left to the ribbons.
 */
export function buildTileWater(data, cx, cz, waterMat) {
  const { H, water, kind } = data;
  const N = T;
  // Distance (cells, capped) from each water cell to dry ground, by two chamfer passes.
  const dist = new Float32Array(N * N);
  const isWet = (i) => kind[i] === 1 || kind[i] === 2;
  // A river's own cells are water too (its ribbon is drawn over them): no foam line where it meets a lake or the sea.
  for (let i = 0; i < N * N; i++) dist[i] = isWet(i) || kind[i] === 3 ? 8 : 0;
  for (let z = 0; z < N; z++)
    for (let x = 0; x < N; x++) {
      const i = z * N + x;
      if (!dist[i]) continue;
      if (x > 0) dist[i] = Math.min(dist[i], dist[i - 1] + 1);
      if (z > 0) dist[i] = Math.min(dist[i], dist[i - N] + 1);
    }
  for (let z = N - 1; z >= 0; z--)
    for (let x = N - 1; x >= 0; x--) {
      const i = z * N + x;
      if (!dist[i]) continue;
      if (x < N - 1) dist[i] = Math.min(dist[i], dist[i + 1] + 1);
      if (z < N - 1) dist[i] = Math.min(dist[i], dist[i + N] + 1);
    }
  const pos = [];
  const depth = [];
  const shore = [];
  const idx = [];
  const X0 = wx(cx * T);
  const Z0 = wz(cz * T);
  const at = (x, z) => dist[Math.min(N - 1, Math.max(0, z)) * N + Math.min(N - 1, Math.max(0, x))];
  for (let z = 0; z < N; z++) {
    for (let x = 0; x < N; x++) {
      const i = z * N + x;
      if (!isWet(i)) continue;
      const y = water[i];
      const d = Math.max(0, y - H[i]);
      const b = pos.length / 3;
      pos.push(X0 + x, y, Z0 + z, X0 + x, y, Z0 + z + 1, X0 + x + 1, y, Z0 + z + 1, X0 + x + 1, y, Z0 + z);
      depth.push(d, d, d, d);
      // Corner shore distance: the least of the cells meeting there, less half a cell, so foam hugs the sand.
      const c = (ax, az) => Math.max(0, Math.min(at(ax - 1, az - 1), at(ax, az - 1), at(ax - 1, az), at(ax, az)) - 0.5);
      shore.push(c(x, z), c(x, z + 1), c(x + 1, z + 1), c(x + 1, z));
      idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
    }
  }
  if (!pos.length) return null;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('aDepth', new THREE.Float32BufferAttribute(depth, 1));
  geo.setAttribute('aShore', new THREE.Float32BufferAttribute(shore, 1));
  geo.setIndex(pos.length / 3 > 65535 ? new THREE.Uint32BufferAttribute(idx, 1) : new THREE.Uint16BufferAttribute(idx, 1));
  geo.computeBoundingSphere();
  const mesh = new THREE.Mesh(geo, waterMat);
  mesh.name = 'cas-water';
  mesh.renderOrder = 2;
  return mesh;
}

/**
 * The stretch of every river whose points fall in this tile, as a ribbon at the river's own level. Each tile draws
 * the segments that start inside it, so neighbouring tiles meet without overlap.
 */
export function buildTileRivers(plan, cx, cz) {
  const X0 = cx * T;
  const Z0 = cz * T;
  const pos = [];
  const flow = [];
  const idx = [];
  for (const r of plan.rivers) {
    const p = r.line.pts;
    const [bx0, bz0, bx1, bz1] = r.line.box;
    if (bx1 < X0 - 2 || bx0 > X0 + T + 2 || bz1 < Z0 - 2 || bz0 > Z0 + T + 2) continue;
    const STEP = 2;
    let prev = -1;
    for (let i = 0; i < p.length; i += STEP) {
      const [x, z] = p[i];
      // Where the river has reached the sea the sea's own water takes over.
      if (r.level[i] <= 0.3) {
        prev = -1;
        continue;
      }
      // In a lake the lake's own water is drawn; the ribbon starts a little inside the shore so the two overlap.
      if (r.inLake?.[i] && r.inLake[Math.min(p.length - 1, i + 4)] && r.inLake[Math.max(0, i - 4)]) {
        prev = -1;
        continue;
      }
      const inside = x >= X0 && x < X0 + T && z >= Z0 && z < Z0 + T;
      // Keep one point past the tile so the ribbon reaches the next tile's first point.
      if (!inside && prev < 0) continue;
      const a = p[Math.max(0, i - 1)];
      const b = p[Math.min(p.length - 1, i + 1)];
      let tx = b[0] - a[0];
      let tz = b[1] - a[1];
      const tl = Math.hypot(tx, tz) || 1;
      tx /= tl;
      tz /= tl;
      const w = r.width[i] + 0.9;
      const L = r.level[i] + 0.04;
      // Faster water where the bed falls.
      const j = Math.min(p.length - 1, i + 6);
      const speed = 1.2 + Math.min(4, (r.level[i] - r.level[j]) * 4);
      const base = pos.length / 3;
      pos.push(wx(x - tz * w), L, wz(z + tx * w), wx(x + tz * w), L, wz(z - tx * w));
      flow.push(r.line.s[i], -1, speed, r.line.s[i], 1, speed);
      if (prev >= 0) idx.push(prev, prev + 1, base, prev + 1, base + 1, base);
      prev = base;
      if (!inside) break;
    }
  }
  if (!pos.length) return null;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('aFlow', new THREE.Float32BufferAttribute(flow, 3));
  geo.setIndex(idx);
  geo.computeBoundingSphere();
  const mesh = new THREE.Mesh(geo, riverMaterial());
  mesh.name = 'cas-river';
  mesh.renderOrder = 2;
  return mesh;
}

/** The waterfalls in this tile: a curved falling sheet, foam at the foot and mist rising off it. */
export function buildTileFalls(plan, cx, cz) {
  const X0 = cx * T;
  const Z0 = cz * T;
  const group = new THREE.Group();
  group.name = 'cas-falls';
  const mists = [];
  for (const f of plan.falls) {
    if (f.x < X0 || f.x >= X0 + T || f.z < Z0 || f.z >= Z0 + T) continue;
    const drop = f.top - f.bottom;
    const half = f.half + 0.4;
    const segs = 10;
    const pos = [];
    const uv = [];
    const idx = [];
    // Across the river, and the way it flows.
    const ax = -f.dz;
    const az = f.dx;
    for (let r = 0; r <= segs; r++) {
      const t = r / segs;
      const y = f.top + 0.05 - drop * (t * t * 0.85 + t * 0.15);
      const out = Math.sqrt(t) * Math.min(2.2, 0.6 + drop * 0.18);
      for (const sx of [-1, -0.5, 0, 0.5, 1]) {
        pos.push(wx(f.x + ax * sx * half + f.dx * out), y, wz(f.z + az * sx * half + f.dz * out));
        uv.push((sx + 1) / 2, 1 - t);
      }
    }
    for (let r = 0; r < segs; r++)
      for (let c = 0; c < 4; c++) {
        const a = r * 5 + c;
        idx.push(a, a + 5, a + 1, a + 1, a + 5, a + 6);
      }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx);
    geo.computeBoundingSphere();
    const sheet = new THREE.Mesh(geo, fallMaterial());
    sheet.renderOrder = 3;
    group.add(sheet);
    const footX = f.x + f.dx * (Math.min(2.2, 0.6 + drop * 0.18) + 0.8);
    const footZ = f.z + f.dz * (Math.min(2.2, 0.6 + drop * 0.18) + 0.8);
    const foam = new THREE.Mesh(new THREE.CircleGeometry(1, 18), new THREE.MeshBasicMaterial({ color: 0xf4fbff, transparent: true, opacity: 0.75, depthWrite: false }));
    foam.rotation.x = -Math.PI / 2;
    foam.position.set(wx(footX), f.bottom + 0.08, wz(footZ));
    foam.scale.set(half + 1.4, half + 1.4, 1);
    foam.renderOrder = 3;
    group.add(foam);
    const COUNT = Math.round(24 + drop * 6);
    const mp = new Float32Array(COUNT * 3);
    const seeds = Array.from({ length: COUNT }, (_, i) => ({ ox: (((i * 7919) % 97) / 97 - 0.5) * 2 * (half + 1), oz: (((i * 104729) % 89) / 89) * 2.6, sp: 0.4 + ((i * 31) % 17) / 17, ph: ((i * 13) % 29) / 29 }));
    const mgeo = new THREE.BufferGeometry();
    mgeo.setAttribute('position', new THREE.BufferAttribute(mp, 3));
    const mist = new THREE.Points(mgeo, mistMaterial());
    mist.frustumCulled = false;
    mist.renderOrder = 4;
    group.add(mist);
    mists.push({ mist, seeds, x: wx(footX), z: wz(footZ), y: f.bottom, ax, az, dx: f.dx, dz: f.dz, rise: Math.min(4, 1 + drop * 0.4) });
  }
  if (!group.children.length) return null;
  group.userData.tick = (t) => {
    for (const m of mists) {
      const a = m.mist.geometry.attributes.position.array;
      m.seeds.forEach((s, i) => {
        const k = (t * s.sp * 0.35 + s.ph) % 1;
        a[i * 3] = m.x + m.ax * s.ox + m.dx * (s.oz + k * 1.5);
        a[i * 3 + 1] = m.y + 0.2 + k * m.rise;
        a[i * 3 + 2] = m.z + m.az * s.ox + m.dz * (s.oz + k * 1.5);
      });
      m.mist.geometry.attributes.position.needsUpdate = true;
    }
  };
  return group;
}

/** One quiet sea under the whole continent and a margin round it, for the tiles that are not built. */
export function buildFarSea(waterMat) {
  const M = 4;
  const x0 = CAS_ORIGIN.x - M * T;
  const z0 = CAS_ORIGIN.z - M * T;
  const x1 = CAS_ORIGIN.x + (CAS_COLS + M) * T;
  const z1 = CAS_ORIGIN.z + (CAS_ROWS + M) * T;
  const geo = new THREE.BufferGeometry();
  const y = 0.24;
  geo.setAttribute('position', new THREE.Float32BufferAttribute([x0, y, z0, x0, y, z1, x1, y, z1, x1, y, z0], 3));
  geo.setAttribute('aDepth', new THREE.Float32BufferAttribute([3, 3, 3, 3], 1));
  geo.setAttribute('aShore', new THREE.Float32BufferAttribute([8, 8, 8, 8], 1));
  geo.setIndex([0, 1, 2, 0, 2, 3]);
  geo.computeBoundingSphere();
  const mesh = new THREE.Mesh(geo, waterMat);
  mesh.name = 'cas-far-sea';
  mesh.renderOrder = 1;
  return mesh;
}

export { profileAt };
