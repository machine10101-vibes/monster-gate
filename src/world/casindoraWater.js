import { FALL_DETAIL_GLSL, FOAM_GLSL, SURFACE_GLSL, plungeMaterial, waterSky, SKY_WATER_GLSL } from './waterDetail.js';
import * as THREE from 'three';
import { profileAt } from './casindoraTerrain.js';
import { fleckMap } from './flecks.js';
import { shiftAt } from './relax.js';
import { shoreField, waterSheet } from './shoreField.js';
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
      attribute vec4 aFlow; // along (cells), across (-1..1), speed, and how much of a river it still is: 2 in its bed, 1 at its mouth, 0 out in a lake or the sea
      varying vec4 vFlow;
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
      varying vec4 vFlow;
      varying vec3 vWorld;
      ${SURFACE_GLSL}
      ${FOAM_GLSL}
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
        // The same small detail as the sea's, drawn out along the current and carried down it.
        vec2 bedAt = vec2(across*2.6, along);
        vec2 small = texture2D(uWaterDetail, bedAt*vec2(.19,.075)).rg*2.0 - 1.0 + (texture2D(uWaterDetail, bedAt*vec2(.37,.16) + vec2(.3,-uTime*.05)).rg*2.0 - 1.0)*.6;
        r.yz = r.yz*.62 + small*1.5;
        r.x += (small.x+small.y)*.10;
        float eddy = waterField(flow*vec2(3.8,1.2) + r.yz*.23).x;
        vec3 col = mix(uShallow, uDeep, smoothstep(.04,.87,edge));
        col += vec3(.08,.17,.12)*lightNet(vWorld.xz+r.yz*.09,uTime)*(1.0-edge)*detail;
        col = waterLight(col,vWorld,r,.086+.06*fast,detail,1.0);
        // Past its mouth a river has no banks to break on, and it thins away into the water it runs into.
        float bed = smoothstep(.55,1.0,vFlow.w);
        float fringe = (1.0 - smoothstep(.01,.19,edge + (r.x-.5)*.13))*smoothstep(1.0,2.0,vFlow.w);
        float white = foamLace(bedAt*vec2(.40,.16), smoothstep(.46,.90,eddy)*(.16+.80*fast))*(.35+.65*detail);
        float bank = foamLace(bedAt*vec2(.52,.29), fringe*(.42+.7*eddy));
        col = mix(col,uFoam*(1.0-.78*uWaterNight),max(white,bank*.87));
        // Clear at the banks, where the bed shows through, and closed over midstream.
        gl_FragColor = vec4(col*uLight, max(mix(smoothstep(.0,.7,edge),.62 + .36*smoothstep(.05,.62,edge),bed), max(white,bank))*smoothstep(.0,.85,vFlow.w));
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
      attribute vec2 aSpan;
      varying vec2 vUv; varying vec2 vSpan;
      void main(){ vUv = uv; vSpan = aSpan; vec4 mvPosition = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `
      #include <common>
      #include <fog_pars_fragment>
      uniform float uTime; uniform float uWaterNight; varying vec2 vUv; varying vec2 vSpan;
      ${FOAM_GLSL}
      ${FALL_DETAIL_GLSL}
      void main(){
        gl_FragColor = fallingRopes(vUv, uTime, vec3(.065,.34,.48), vSpan);
        gl_FragColor.rgb *= 1.0-.66*uWaterNight;
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  });
  Object.assign(fallMat.uniforms, waterSky, { uTime });
  return fallMat;
}

function mistMaterial() {
  if (!mistMat) mistMat = new THREE.PointsMaterial({ color: 0xeaf7ff, map: fleckMap('puff'), size: 1.15, transparent: true, opacity: 0.42, depthWrite: false });
  return mistMat;
}

export function tickCasindoraWater(t, light = 1) {
  uTime.value = t;
  if (riverMat) riverMat.uniforms.uLight.value = light;
}

/** How many points of its course a river runs on into the lake or sea it reaches. */
const MOUTH = 8;

/** The grid of tiles the water lies on: Casindora's, unless a caller says another continent's (gidraLand.js). */
const CAS_GRID = { origin: CAS_ORIGIN, cols: CAS_COLS, rows: CAS_ROWS };

/**
 * Sea and lake water for one tile, on the world's water material: a quad per wet cell at its own level, with the
 * depth and distance-to-shore the shader foams by. River cells are left to the ribbons.
 */
export function buildTileWater(data, cx, cz, waterMat, shift = null, { origin } = CAS_GRID) {
  const { H, water, kind } = data;
  const N = T;
  const isWet = (i) => kind[i] === 1 || kind[i] === 2;
  const near = (v) => Math.min(N - 1, Math.max(0, v));
  const cellOf = (x, z) => near(z) * N + near(x);
  let any = false;
  for (let i = 0; i < N * N && !any; i++) any = isWet(i);
  if (!any) return null;
  // A river's own cells are water too (its ribbon is drawn over them): no foam line where it meets a lake or the sea.
  // Past the tile's edge the ground is taken to run on as it is at the edge.
  const field = shoreField(N, N, (x, z) => !kind[cellOf(x, z)], (x, z) => {
    const i = cellOf(x, z);
    return Math.max(0, water[i] - H[i]);
  });
  // Nor at the corners of its mouth, where the bank stops and the river runs in.
  const atRiver = (vx, vz) => kind[cellOf(vx, vz)] === 3 || kind[cellOf(vx - 1, vz)] === 3 || kind[cellOf(vx, vz - 1)] === 3 || kind[cellOf(vx - 1, vz - 1)] === 3;
  const sheet = waterSheet();
  const moved = [0, 0];
  const X0 = origin.x + cx * T;
  const Z0 = origin.z + cz * T;
  for (let z = 0; z < N; z++) {
    for (let x = 0; x < N; x++) {
      const i = z * N + x;
      if (!isWet(i)) continue;
      const y = water[i];
      let least = 9;
      let mx = 0;
      let mz = 0;
      const ring = [[x, z], [x, z + 1], [x + 1, z + 1], [x + 1, z]].map(([vx, vz]) => {
        const at = shift ? shiftAt(shift, N, N, vx, vz, moved) : moved;
        const d = atRiver(vx, vz) ? Math.max(1, field.shore(vx, vz)) : field.shore(vx, vz);
        least = Math.min(least, d);
        const px = X0 + vx + at[0];
        const pz = Z0 + vz + at[1];
        mx += px / 4;
        mz += pz / 4;
        return [px, y, pz, field.deep(vx, vz), d];
      });
      const mid = least < 0.9 ? field.middle(x, z) : null;
      sheet.cell(ring, mid && [mx, y, mz, mid[1], mid[0]]);
    }
  }
  const { pos, idx } = sheet;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('aDepth', new THREE.Float32BufferAttribute(sheet.deep, 1));
  geo.setAttribute('aShore', new THREE.Float32BufferAttribute(sheet.shore, 1));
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
export function buildTileRivers(plan, cx, cz, { origin } = CAS_GRID) {
  const wx = (X) => X + origin.x;
  const wz = (Z) => Z + origin.z;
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
    // In a lake, and where the river has reached the sea, that water is drawn on its own. The ribbon runs on into it
    // for MOUTH points and fades out over them.
    const open = (i) => r.level[i] <= 0.3 || !!r.inLake?.[i];
    const steps = (i, wet) => {
      for (let k = 0; k < MOUTH; k++) if ((i - k >= 0 && open(i - k) === wet) || (i + k < p.length && open(i + k) === wet)) return k;
      return MOUTH;
    };
    const pastMouth = (i) => steps(i, false);
    // A course can begin or stop sooner than that out in a lake: it is gone by its own end.
    let head = 0;
    let tail = 0;
    while (head < p.length && open(head)) head++;
    while (tail < p.length && open(p.length - 1 - tail)) tail++;
    const last = Math.floor((p.length - 1) / STEP) * STEP;
    /** 2 in the river's own bed, down to 1 at its mouth, and to 0 where it is gone. */
    const bedAt = (i, out) => {
      if (!out) return 1 + Math.min(1, (steps(i, true) - 1) / 3);
      return Math.min(1 - out / MOUTH, i < head ? i / head : 1, i >= p.length - tail ? (last - i) / tail : 1);
    };
    for (let i = 0; i < p.length; i += STEP) {
      const [x, z] = p[i];
      const out = pastMouth(i);
      if (out === MOUTH && (prev < 0 || pastMouth(i - STEP) === MOUTH)) {
        prev = -1;
        if (i + STEP >= p.length || pastMouth(i + STEP) === MOUTH) continue;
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
      const L = Math.max(r.level[i], 0.28) + 0.04;
      const bed = bedAt(i, out);
      // Faster water where the bed falls.
      const j = Math.min(p.length - 1, i + 6);
      const speed = 1.2 + Math.min(4, (r.level[i] - r.level[j]) * 4);
      const base = pos.length / 3;
      pos.push(wx(x - tz * w), L, wz(z + tx * w), wx(x + tz * w), L, wz(z - tx * w));
      flow.push(r.line.s[i], -1, speed, bed, r.line.s[i], 1, speed, bed);
      // Facing up: wound the other way the ribbon was culled, and a river was a hole down to the far sea.
      if (prev >= 0) idx.push(prev, base, prev + 1, prev + 1, base, base + 1);
      prev = base;
      if (!inside) break;
    }
  }
  if (!pos.length) return null;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('aFlow', new THREE.Float32BufferAttribute(flow, 4));
  geo.setIndex(idx);
  geo.computeBoundingSphere();
  const mesh = new THREE.Mesh(geo, riverMaterial());
  mesh.name = 'cas-river';
  // Over the lake or the sea it thins out into.
  mesh.renderOrder = 2.5;
  return mesh;
}

/** The waterfalls in this tile: a curved falling sheet, foam at the foot and mist rising off it. */
export function buildTileFalls(plan, cx, cz, { origin } = CAS_GRID) {
  const wx = (X) => X + origin.x;
  const wz = (Z) => Z + origin.z;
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
    const span = [];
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
        span.push(half * 2, drop);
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
    geo.setAttribute('aSpan', new THREE.Float32BufferAttribute(span, 2));
    geo.setIndex(idx);
    geo.computeBoundingSphere();
    const sheet = new THREE.Mesh(geo, fallMaterial());
    sheet.renderOrder = 3;
    group.add(sheet);
    const footX = f.x + f.dx * (Math.min(2.2, 0.6 + drop * 0.18) + 0.8);
    const footZ = f.z + f.dz * (Math.min(2.2, 0.6 + drop * 0.18) + 0.8);
    const foam = new THREE.Mesh(new THREE.CircleGeometry(1, 18), plungeMaterial(uTime));
    foam.rotation.x = -Math.PI / 2;
    foam.position.set(wx(footX), f.bottom + 0.08, wz(footZ));
    foam.scale.set(half + 2.2, half + 2.2, 1);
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

/** The far sea lies this high, and drops to this under a tile that is built. */
const FAR_SEA = 0.24;
const SUNK_SEA = -3.6;

/**
 * One quiet sea under the whole continent and a margin round it, for the tiles that are not built. A built tile has
 * water of its own: `userData.under(cx, cz, true)` drops the far sea out of its way there, or it showed as blue
 * scraps wherever a river's bank dips below the sea's level beside the water.
 */
export function buildFarSea(waterMat, { origin, cols: gridCols, rows: gridRows } = CAS_GRID) {
  const M = 4;
  const cols = gridCols + M * 2;
  const rows = gridRows + M * 2;
  const pos = [];
  const idx = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = origin.x + (c - M) * T;
      const z = origin.z + (r - M) * T;
      const base = pos.length / 3;
      pos.push(x, FAR_SEA, z, x, FAR_SEA, z + T, x + T, FAR_SEA, z + T, x + T, FAR_SEA, z);
      idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }
  }
  const n = pos.length / 3;
  const geo = new THREE.BufferGeometry();
  const at = new THREE.Float32BufferAttribute(pos, 3);
  geo.setAttribute('position', at);
  geo.setAttribute('aDepth', new THREE.Float32BufferAttribute(new Float32Array(n).fill(3), 1));
  geo.setAttribute('aShore', new THREE.Float32BufferAttribute(new Float32Array(n).fill(8), 1));
  geo.setIndex(idx);
  geo.computeBoundingSphere();
  const mesh = new THREE.Mesh(geo, waterMat);
  mesh.name = 'cas-far-sea';
  mesh.renderOrder = 1;
  mesh.userData.under = (cx, cz, built) => {
    const first = ((cz + M) * cols + cx + M) * 4;
    for (let k = 0; k < 4; k++) at.setY(first + k, built ? SUNK_SEA : FAR_SEA);
    at.needsUpdate = true;
  };
  return mesh;
}

export { profileAt };
