import * as THREE from 'three';
import { TILE } from '../engine/materials.js';
import { seededRng } from './ambientClock.js';
import { W, ZONE, WATER_SURFACE } from './terrain.js';

/**
 * Mirrormere Falls on the Lagoon (world tile 53): a river runs south from the open ocean, through the jungle,
 * to the lip of a gorge, and falls into the small lake below. The lake sits in the gorge, well under sea level,
 * so it has a surface of its own; the waterfall pours from the river's surface down to it.
 *
 * Shared by the terrain (carveTideFalls), the water (lake surface, skip test) and the dressing (the falls).
 * Positions are world coordinates unless named local.
 */
export const LAGOON_ORIGIN = { x: -288, z: 0 };
const L = (lx, lz) => ({ x: LAGOON_ORIGIN.x + lx, z: LAGOON_ORIGIN.z + lz });

export const TIDE_FALLS = {
  /** River centre line, local cells, from the ocean down to the gorge lip. */
  river: [[117, -2], [116, 6], [114, 13], [114.5, 20], [117, 26.5]],
  riverHalf: 3,
  riverBed: -1.2,
  /** The lake in the gorge: an ellipse, its surface and its bed. */
  lake: { ...L(118, 36), rx: 9, rz: 7.5, surface: -2.2, bed: -4.4 },
  /** The lip the river pours over: the north edge of the lake. */
  lip: { ...L(117, 28.5), w: 5.6 },
  /** How far the gorge's walls reach past the lake's edge. */
  wall: 3.2,
};

export function lakeNorm(x, z) {
  const k = TIDE_FALLS.lake;
  return Math.hypot((x - k.x) / k.rx, (z - k.z) / k.rz);
}

/** True for a world cell whose water is the lake's own surface, not the sea-level sheet. */
export function inFallsLake(x, z) {
  return lakeNorm(x, z) < 1.16;
}

function segDist(px, pz, ax, az, bx, bz) {
  const dx = bx - ax;
  const dz = bz - az;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(px - (ax + dx * t), pz - (az + dz * t));
}

export function riverDistLocal(lx, lz) {
  const P = TIDE_FALLS.river;
  let best = Infinity;
  for (let i = 0; i < P.length - 1; i++) best = Math.min(best, segDist(lx, lz, P[i][0], P[i][1], P[i + 1][0], P[i + 1][1]));
  return best;
}

/** Carves the river and sinks the lake into its gorge. Runs on the Lagoon's land after the coasts are shaped. */
export function carveTideFalls(lands, reslope) {
  const land = lands.find((l) => l.kind === 'lagoon');
  if (!land?.data) return;
  const { H, top, tint, zone, pathMask, forest, slope } = land.data;
  const F = TIDE_FALLS;
  const k = F.lake;
  for (let lz = 0; lz < 60; lz++) {
    for (let lx = 90; lx < 146; lx++) {
      const i = lz * W + lx;
      const x = LAGOON_ORIGIN.x + lx + 0.5;
      const z = LAGOON_ORIGIN.z + lz + 0.5;
      const n = lakeNorm(x, z);
      const rd = riverDistLocal(lx + 0.5, lz + 0.5);
      const wobble = Math.sin(lx * 0.7 + lz * 1.3) * 0.25;
      if (n < 1) {
        // The lake bed: deep in the middle, shelving up at the edges.
        H[i] = k.bed + (1 - Math.cos(Math.min(1, n) * Math.PI * 0.5)) * 1.2;
        top[i] = n < 0.6 ? TILE.GRAVEL : TILE.SAND;
        zone[i] = ZONE.WATER;
        if (forest) forest[i] = 0;
        if (pathMask) pathMask[i] = 0;
        continue;
      }
      const wallD = (n - 1) * Math.min(k.rx, k.rz);
      const riverEnd = lz < F.lip.z - LAGOON_ORIGIN.z + 0.5;
      if (rd < F.riverHalf + wobble && riverEnd) {
        // The river channel, at sea level, so the ocean runs into it.
        const t = rd / F.riverHalf;
        H[i] = Math.min(H[i], F.riverBed + t * t * 0.9);
        top[i] = TILE.SAND;
        zone[i] = ZONE.WATER;
        if (forest) forest[i] = 0;
        if (pathMask) pathMask[i] = 0;
        continue;
      }
      if (wallD < F.wall) {
        // The gorge: sheer mossy stone straight up from the water to the jungle floor.
        const lip = Math.max(H[i], 1.6 + wobble);
        H[i] = wallD < 0.9 ? Math.min(lip, k.surface + 0.6 + wallD * 3.2) : lip;
        top[i] = wallD < 1.6 ? TILE.MOSS_STONE : top[i] === TILE.SAND ? TILE.GRASS : top[i];
        if (wallD < 1.6) {
          tint[i * 3] = 0.82;
          tint[i * 3 + 1] = 0.9;
          tint[i * 3 + 2] = 0.84;
        }
        if (zone[i] === ZONE.WATER) zone[i] = ZONE.FOREST;
        if (forest) forest[i] = Math.min(forest[i], 0.2);
        continue;
      }
      if (rd < F.riverHalf + 2.2 && riverEnd) {
        // Banks: low sand and mossy stones down to the water, clear of trees.
        const t = (rd - F.riverHalf) / 2.2;
        H[i] = Math.min(H[i], 0.45 + t * 0.9);
        top[i] = t < 0.5 ? TILE.SAND : TILE.MOSS_STONE;
        if (forest) forest[i] = 0;
      }
    }
  }
  reslope(H, slope);
}

/** The lake's own water surface, drawn with the world's water material. */
export function buildFallsLake(world) {
  const k = TIDE_FALLS.lake;
  const pos = [];
  const depth = [];
  const shore = [];
  const idx = [];
  const x0 = Math.floor(k.x - k.rx - 2);
  const z0 = Math.floor(k.z - k.rz - 2);
  const edge = (x, z) => Math.max(0, (1.04 - lakeNorm(x, z)) * Math.min(k.rx, k.rz));
  for (let z = z0; z < k.z + k.rz + 2; z++) {
    for (let x = x0; x < k.x + k.rx + 2; x++) {
      if (lakeNorm(x + 0.5, z + 0.5) > 1.1) continue;
      const base = pos.length / 3;
      for (const [cx, cz] of [[x, z], [x, z + 1], [x + 1, z + 1], [x + 1, z]]) {
        pos.push(cx, k.surface, cz);
        depth.push(Math.min(2, 0.3 + edge(cx, cz)));
        // Foam under the falls as well as along the gorge walls.
        const lipD = Math.hypot(cx - TIDE_FALLS.lip.x, (cz - TIDE_FALLS.lip.z) * 1.4) - 1.2;
        shore.push(Math.max(0, Math.min(edge(cx, cz) * 1.4, lipD * 0.35)));
      }
      idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('aDepth', new THREE.Float32BufferAttribute(depth, 1));
  geo.setAttribute('aShore', new THREE.Float32BufferAttribute(shore, 1));
  geo.setIndex(idx);
  geo.computeBoundingSphere();
  const mesh = new THREE.Mesh(geo, world.waterMat);
  mesh.name = 'mg-water';
  mesh.renderOrder = 2;
  return mesh;
}

/** The waterfall: a falling sheet, churning foam at its foot and drifting mist. Returns { group, update(t) }. */
export function buildFalls() {
  const F = TIDE_FALLS;
  const top = WATER_SURFACE;
  const foot = F.lake.surface;
  const group = new THREE.Group();
  group.name = 'mirrormere-falls';
  const uTime = { value: 0 };
  const sheetMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: { uTime },
    vertexShader: `
      varying vec2 vUv;
      void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      uniform float uTime; varying vec2 vUv;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float n(vec2 p){ vec2 i = floor(p); vec2 f = fract(p); f = f*f*(3.0-2.0*f);
        return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
      void main(){
        float y = vUv.y;
        float s = n(vec2(vUv.x * 14.0, y * 3.0 + uTime * 2.6)) * 0.6 + n(vec2(vUv.x * 34.0, y * 7.0 + uTime * 4.1)) * 0.4;
        vec3 deep = vec3(0.18, 0.52, 0.66);
        vec3 white = vec3(0.92, 0.97, 1.0);
        vec3 col = mix(deep, white, smoothstep(0.42, 0.85, s) * 0.85 + (1.0 - y) * 0.35);
        float edge = smoothstep(0.0, 0.12, vUv.x) * smoothstep(1.0, 0.88, vUv.x);
        float a = (0.72 + s * 0.28) * edge;
        gl_FragColor = vec4(col, a);
        #include <colorspace_fragment>
      }`,
  });
  // A curved sheet: it leaves the lip moving forward, then drops.
  const segs = 10;
  const pos = [];
  const uv = [];
  const idx = [];
  const half = F.lip.w / 2;
  for (let r = 0; r <= segs; r++) {
    const t = r / segs;
    const y = top - (top - foot) * t * t * 0.9 - (top - foot) * 0.1 * t;
    const z = F.lip.z + Math.sqrt(t) * 1.3;
    for (const sx of [-1, -0.5, 0, 0.5, 1]) {
      pos.push(F.lip.x + sx * half * (1 - t * 0.08), y, z);
      uv.push((sx + 1) / 2, 1 - t);
    }
  }
  for (let r = 0; r < segs; r++) {
    for (let c = 0; c < 4; c++) {
      const a = r * 5 + c;
      idx.push(a, a + 5, a + 1, a + 1, a + 5, a + 6);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const sheet = new THREE.Mesh(geo, sheetMat);
  sheet.renderOrder = 3;
  group.add(sheet);

  // Foam where the falls hit the lake.
  const foamMat = new THREE.MeshBasicMaterial({ color: 0xf4fbff, transparent: true, opacity: 0.8, depthWrite: false });
  const foam = new THREE.Mesh(new THREE.CircleGeometry(1, 20), foamMat);
  foam.rotation.x = -Math.PI / 2;
  foam.position.set(F.lip.x, foot + 0.04, F.lip.z + 1.6);
  foam.scale.set(half + 1.2, 1.8, 1);
  foam.renderOrder = 3;
  group.add(foam);

  // Mist and spray drifting up from the foot.
  const COUNT = 70;
  const mp = new Float32Array(COUNT * 3);
  // Fixed dice and World 1's clock (update), so the spray is the same on every screen.
  const rng = seededRng(0x7a11, COUNT);
  const seed = Array.from({ length: COUNT }, (_, i) => ({ ox: (rng() * 2 - 1) * (half + 0.8), oz: rng() * 2.4, sp: 0.4 + rng() * 0.9, ph: rng(), i }));
  const mgeo = new THREE.BufferGeometry();
  mgeo.setAttribute('position', new THREE.BufferAttribute(mp, 3));
  const mist = new THREE.Points(mgeo, new THREE.PointsMaterial({ color: 0xe8f6ff, size: 0.55, transparent: true, opacity: 0.55, depthWrite: false }));
  mist.frustumCulled = false;
  mist.renderOrder = 4;
  group.add(mist);

  return {
    group,
    update(t) {
      uTime.value = t;
      foam.scale.set(half + 1.2 + Math.sin(t * 3.1) * 0.25, 1.8 + Math.sin(t * 2.3) * 0.2, 1);
      foamMat.opacity = 0.72 + Math.sin(t * 4.7) * 0.08;
      for (const s of seed) {
        const life = (t * s.sp * 0.35 + s.ph) % 1;
        mp[s.i * 3] = F.lip.x + s.ox + Math.sin(t + s.i) * 0.3;
        mp[s.i * 3 + 1] = foot + 0.1 + life * 2.6;
        mp[s.i * 3 + 2] = F.lip.z + 0.8 + s.oz + life * 0.8;
      }
      mgeo.attributes.position.needsUpdate = true;
    },
  };
}
