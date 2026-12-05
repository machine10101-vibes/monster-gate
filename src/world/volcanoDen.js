import * as THREE from 'three';
import { ClockBits } from './ambientClock.js';
import { worldSeconds } from './worldClock.js';
import { TILE } from '../engine/materials.js';
import { buildTerrainMeshes } from './terrain.js';
import { placeRuneGate } from './runeGate.js';
import { VOLCANO_DEN as V } from '../data/volcanoDen.js';

const W = V.w;
const D = V.d;
const OX = V.ox;
const OZ = V.oz;
const FLOOR = V.floor;
const WALL = V.wall;
const LAVA_H = 0.9;
/** How far above the lake the fire climbs: well past the walls, toward the mouth of the volcano. */
const SPOUT_APEX = 46;

export const noise = (x, z, s = 1) => {
  const v = Math.sin(x * 12.9898 + z * 78.233 + s * 37.719) * 43758.5453;
  return v - Math.floor(v);
};

/** Smooth value noise (0..1) for floor patches and wall strata, so the ground reads in patches, not a checkerboard. */
export function vnoise(x, z, s = 1) {
  const x0 = Math.floor(x);
  const z0 = Math.floor(z);
  const fx = x - x0;
  const fz = z - z0;
  const u = fx * fx * (3 - 2 * fx);
  const v = fz * fz * (3 - 2 * fz);
  const a = noise(x0, z0, s);
  const b = noise(x0 + 1, z0, s);
  const c = noise(x0, z0 + 1, s);
  const d = noise(x0 + 1, z0 + 1, s);
  return (a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + d * u) * v;
}

export function segDist(px, pz, ax, az, bx, bz) {
  const dx = bx - ax;
  const dz = bz - az;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(px - (ax + dx * t), pz - (az + dz * t));
}

/** The den's floor plan: which cells are open ground, lava, or wall. Pure, so tests can check it. */
export function planVolcanoDen() {
  const open = new Uint8Array(W * D);
  const lava = new Uint8Array(W * D);
  const shore = new Uint8Array(W * D);
  const cz0 = V.chamber.z - OZ;
  const cx0 = V.chamber.x - OX;
  const lx0 = V.lake.x - OX;
  const lz0 = V.lake.z - OZ;
  // Small lava pools set into the pockets, off the walking line.
  const pools = [[15.5, 99, 2.2], [47, 74, 2.4], [40.5, 49.5, 2.0], [22, 114, 1.6], ...V.falls.map(([fx, fz]) => [fx, fz, 1.8])];
  for (let z = 0; z < D; z++) {
    for (let x = 0; x < W; x++) {
      const i = z * W + x;
      const cx = x + 0.5;
      const cz = z + 0.5;
      const n = noise(x, z, 3);
      let dPath = Infinity;
      for (let k = 0; k < V.path.length - 1; k++) {
        const [ax, az] = V.path[k];
        const [bx, bz] = V.path[k + 1];
        dPath = Math.min(dPath, segDist(cx, cz, ax, az, bx, bz));
      }
      let isOpen = dPath < V.halfWidth + n * 0.9;
      for (const [px, pz, pr] of V.pockets) if (Math.hypot(cx - px, cz - pz) < pr + n * 0.9) isOpen = true;
      if (x >= 26 && x < 38 && z >= 131 && z < 143) isOpen = true;
      const cd = Math.hypot(cx - cx0, cz - cz0);
      if (cd < V.chamber.r + (n - 0.5) * 1.4) isOpen = true;
      // The outer ring of the map is always wall, except the open hall at the entry.
      if ((x < 2 || z < 1 || x >= W - 2 || z >= D - 1) && !(x >= 26 && x < 38 && z >= 131 && z < 143)) isOpen = false;
      open[i] = isOpen ? 1 : 0;
      const ld = Math.hypot(cx - lx0, cz - lz0);
      if (isOpen && ld < V.lake.r + (n - 0.5) * 1.2) lava[i] = 1;
      else if (isOpen && ld < V.lake.r + 1.8) shore[i] = 1;
      for (const [px, pz, pr] of pools) if (isOpen && Math.hypot(cx - px, cz - pz) < pr) lava[i] = 1;
    }
  }
  return { open, lava, shore };
}

/**
 * The Volcano Den. A map of its own, far from the overworld. A long winding cave runs from the entry
 * gate to the crater chamber, where a lake of lava fills the middle: fire spouts up from it toward the
 * mouth of the volcano and lava drips down the walls. Volcanum waits on the far shore.
 */
export function buildVolcanoDen(world) {
  const { open, lava, shore } = planVolcanoDen();
  const H = new Float32Array(W * D);
  const zone = new Uint8Array(W * D);
  const top = new Uint8Array(W * D);
  const tint = new Float32Array(W * D * 3);
  const pathMask = new Float32Array(W * D);
  const slope = new Float32Array(W * D);
  const forest = new Float32Array(W * D);
  const wallCells = [];
  // Distance to the nearest lava, for the heat glow on the ground around it.
  const heat = new Float32Array(W * D).fill(99);
  for (let i = 0; i < W * D; i++) if (lava[i]) heat[i] = 0;
  for (let pass = 0; pass < 6; pass++) {
    for (let z = 1; z < D - 1; z++) {
      for (let x = 1; x < W - 1; x++) {
        const i = z * W + x;
        heat[i] = Math.min(heat[i], heat[i - 1] + 1, heat[i + 1] + 1, heat[i - W] + 1, heat[i + W] + 1);
      }
    }
  }
  const ccx = V.chamber.x - OX;
  const ccz = V.chamber.z - OZ;
  for (let z = 0; z < D; z++) {
    for (let x = 0; x < W; x++) {
      const i = z * W + x;
      const n = noise(x, z, 5);
      const patch = vnoise(x * 0.16, z * 0.16, 11) * 0.7 + vnoise(x * 0.45, z * 0.45, 12) * 0.3;
      let h = FLOOR + n * 0.08;
      // Patches of pale ash, dark stone and ember-flecked cinder.
      let tile = patch < 0.36 ? TILE.ASH : patch < 0.62 ? TILE.DARK_STONE : TILE.CINDER;
      const warm = Math.max(0, 1 - heat[i] / 6);
      let r = 0.78 + warm * 0.42 + n * 0.05;
      let g = 0.66 + warm * 0.06;
      let b = 0.6 - warm * 0.18;
      if (!open[i]) {
        // The crater wall behind Volcanum climbs in terraces, so the chamber reads as the inside of a cone.
        const cd = Math.hypot(x + 0.5 - ccx, z + 0.5 - ccz);
        const beyond = cd - V.chamber.r;
        const crater = z < ccz + 8 && beyond < 14;
        h = WALL + n * 0.9;
        if (crater) h = beyond < 2 ? 7.2 : beyond < 4.5 ? 10.2 : beyond < 7.5 ? 13.4 : 16.4;
        h += vnoise(x * 0.3, z * 0.3, 13) * 0.8;
        const strata = vnoise(x * 0.2, z * 0.6, 14);
        tile = strata > 0.68 ? TILE.OBSIDIAN : strata < 0.3 ? TILE.ASH : TILE.BASALT;
        r = 0.5 + strata * 0.12;
        g = 0.44 + strata * 0.06;
        b = 0.48;
        wallCells.push(i);
      } else if (lava[i]) {
        const fl = 0.92 + n * 0.3;
        h = LAVA_H;
        tile = TILE.LAVA;
        r = 1.35 * fl;
        g = 0.62 * fl;
        b = 0.22;
      } else if (shore[i]) {
        h = FLOOR - 0.4;
        tile = TILE.OBSIDIAN;
        r = 1.05;
        g = 0.66;
        b = 0.5;
      }
      H[i] = h;
      top[i] = tile;
      tint[i * 3] = r;
      tint[i * 3 + 1] = g;
      tint[i * 3 + 2] = b;
    }
  }
  const data = { H, zone, top, tint, pathMask, slope, forest };
  const land = buildTerrainMeshes(data, world.mats.terrain, { width: W, depth: D, ox: OX, oz: OZ });
  const group = new THREE.Group();
  group.name = 'volcano-den';
  group.add(land);
  group.visible = false;

  const sample = (x, z) => {
    const lx = Math.floor(x - OX);
    const lz = Math.floor(z - OZ);
    if (lx < 0 || lz < 0 || lx >= W || lz >= D) return 30;
    return H[lz * W + lx];
  };

  const add = (parts, x, y, z, rot = 0, scale = 1) => {
    const g = new THREE.Group();
    for (const p of parts) {
      const mat = p.kind === 'glow' ? world.mats.glow : p.kind === 'window' ? world.mats.window : world.mats.solid;
      if (!p.geo) continue;
      g.add(new THREE.Mesh(p.geo, mat));
    }
    g.position.set(x, y, z);
    g.rotation.y = rot;
    g.scale.setScalar(scale);
    group.add(g);
  };

  const lights = [];
  const volc = world.models.volcanic;

  // Lava glows: the lake lights the whole chamber, and the pools light their pockets.
  lights.push({ x: V.lake.x, y: 5, z: V.lake.z, color: 0xff6a1a });
  lights.push({ x: V.lake.x - 9, y: 4, z: V.lake.z - 4, color: 0xff5a12 });
  lights.push({ x: V.lake.x + 9, y: 4, z: V.lake.z + 4, color: 0xff5a12 });
  lights.push({ x: V.nest.x, y: 5, z: V.nest.z + 2, color: 0xff4a10 });
  for (const [px, pz] of [[15.5, 99], [47, 74], [40.5, 49.5], [22, 114]]) lights.push({ x: OX + px, y: 3, z: OZ + pz, color: 0xff6a1a });

  // Braziers along the cave, one at every bend, so the way is lit.
  const braziers = [[28, 132], [36, 132], [27, 121], [22, 107], [30, 93], [38, 82], [47, 69], [39, 57]];
  for (const [lx, lz] of braziers) {
    const x = OX + lx;
    const z = OZ + lz;
    if (!open[Math.floor(lz) * W + Math.floor(lx)]) continue;
    add(volc.brazierDemon[0], x, sample(x, z), z, noise(lx, lz) * 6, 1);
    world.circle(x, z, 0.5);
    lights.push({ x, y: sample(x, z) + 2.2, z, color: 0xff7a24 });
  }

  // Rock and spire dressing on the edges of the open ground, never in the walking line.
  let spires = 0;
  let rocks = 0;
  for (let z = 4; z < D - 3; z++) {
    for (let x = 3; x < W - 3; x++) {
      const i = z * W + x;
      if (!open[i] || lava[i] || shore[i]) continue;
      const edge = !open[i - 1] || !open[i + 1] || !open[i - W] || !open[i + W];
      if (!edge) continue;
      const n = noise(x, z, 9);
      const wx = OX + x + 0.5;
      const wz = OZ + z + 0.5;
      if (n > 0.93 && spires < 46) {
        add(volc.obsidianSpires[spires % 3], wx, sample(wx, wz), wz, n * 40, 0.7 + (spires % 3) * 0.12);
        world.circle(wx, wz, 0.55);
        spires++;
      } else if (n < 0.1 && rocks < 70) {
        add(volc.rocks[rocks % 4], wx, sample(wx, wz), wz, n * 60, 0.8 + (rocks % 3) * 0.2);
        world.circle(wx, wz, 0.45);
        rocks++;
      }
    }
  }

  // Skull piles near the guards' pockets: the guards have been here a long time.
  for (const [lx, lz] of [[24, 103], [37, 79], [33, 55]]) {
    const x = OX + lx;
    const z = OZ + lz;
    if (open[lz * W + lx]) add(volc.skulls[0], x, sample(x, z), z, lx, 1);
  }

  // The way out is a rune gate across the entry hall. Walk into its opening to leave.
  const gateX = V.gate.x;
  const gateZ = V.gate.z;
  placeRuneGate(world, { name: 'volcano-den-gate', parent: group, x: gateX, z: gateZ, y: FLOOR, yaw: Math.PI, collide: false });
  for (const lx of [-3.3, 3.3]) world.circle(gateX + lx, gateZ, 0.9);

  /* ---------------------------- lava particles ---------------------------- */
  // One additive point cloud carries four kinds of fire: spouts from the lake, drips down the walls,
  // splashes where the lavafalls land, and embers rising everywhere through the hot air.
  const SPOUTS = V.spouts;
  const FALLS = V.falls.map(([fx, fz]) => ({ x: OX + fx, z: OZ + fz }));
  const PER_SPOUT = 96;
  const PER_DRIP = 3;
  const PER_FALL = 26;
  const EMBERS = 170;
  const DRIPS = [];
  // Lava drips down the wall of the chamber: one point for each of a ring of wall cells beside open ground.
  const dripCells = wallCells.filter((i) => {
    const x = i % W;
    const z = Math.floor(i / W);
    const near = Math.hypot(x - (V.chamber.x - OX), z - (V.chamber.z - OZ)) < V.chamber.r + 3;
    return near && noise(x, z, 21) > 0.8 && (open[i - 1] || open[i + 1] || open[i - W] || open[i + W]);
  });
  for (const i of dripCells.slice(0, 30)) {
    DRIPS.push({ x: OX + (i % W) + 0.5, z: OZ + Math.floor(i / W) + 0.5, y: H[i] + 0.2 });
  }
  const emberCells = [];
  for (let i = 0; i < W * D; i++) if (open[i] && !lava[i] && noise(i % W, Math.floor(i / W), 31) > 0.45) emberCells.push(i);
  const kinds = [
    ...Array.from({ length: SPOUTS.length * PER_SPOUT }, (_, k) => ({ kind: 'spout', src: Math.floor(k / PER_SPOUT) })),
    ...Array.from({ length: DRIPS.length * PER_DRIP }, (_, k) => ({ kind: 'drip', src: k % DRIPS.length })),
    ...Array.from({ length: FALLS.length * PER_FALL }, (_, k) => ({ kind: 'splash', src: k % FALLS.length })),
    ...Array.from({ length: emberCells.length ? EMBERS : 0 }, () => ({ kind: 'ember', src: 0 })),
  ];
  const N = kinds.length;
  const pos = new Float32Array(N * 3);
  const col = new Float32Array(N * 3);
  const size = new Float32Array(N);
  const life = new Float32Array(N);
  const state = kinds;
  const palette = [[1.0, 0.42, 0.08], [1.0, 0.62, 0.16], [1.0, 0.82, 0.3], [0.9, 0.25, 0.05]];
  // The bits run on World 1's clock with fixed dice (ClockBits), so every hunter in here sees the same ones.
  const clock = new ClockBits(N, 0x7015);
  const R = clock.r;
  const respawn = (k) => {
    const s = state[k];
    if (s.kind === 'spout') {
      const [sx, sz] = SPOUTS[s.src];
      s.x = OX + sx + (R() - 0.5) * 1.1;
      s.z = OZ + sz + (R() - 0.5) * 1.1;
      s.y = LAVA_H + 0.1;
      // Thrown up fast enough to reach the top of the volcano, with a little spread so it reads as a fountain.
      s.vy = Math.sqrt(2 * 9 * SPOUT_APEX) * (0.55 + R() * 0.45);
      const a = R() * Math.PI * 2;
      const sp = R() * 1.8;
      s.vx = Math.cos(a) * sp;
      s.vz = Math.sin(a) * sp;
      s.max = (2 * s.vy) / 9 + 0.3;
    } else if (s.kind === 'drip') {
      const d = DRIPS[s.src];
      s.x = d.x + (R() - 0.5) * 0.5;
      s.z = d.z + (R() - 0.5) * 0.5;
      s.y = d.y - R() * 0.4;
      s.vx = 0;
      s.vz = 0;
      s.vy = -0.4;
      s.max = 1.7 + R() * 1.2;
    } else if (s.kind === 'splash') {
      const f = FALLS[s.src];
      s.x = f.x + (R() - 0.5) * 1.6;
      s.z = f.z + (R() - 0.5) * 0.8;
      s.y = LAVA_H + 0.15;
      const a = R() * Math.PI * 2;
      const sp = 0.6 + R() * 1.6;
      s.vx = Math.cos(a) * sp;
      s.vz = Math.sin(a) * sp;
      s.vy = 2.4 + R() * 3.2;
      s.max = 0.5 + R() * 0.5;
    } else {
      const i = emberCells[Math.floor(R() * emberCells.length)];
      s.x = OX + (i % W) + R();
      s.z = OZ + Math.floor(i / W) + R();
      s.y = FLOOR + R() * 1.5;
      s.vx = (R() - 0.5) * 0.5;
      s.vz = (R() - 0.5) * 0.5;
      s.vy = 0.6 + R() * 1.4;
      s.max = 3 + R() * 3.5;
    }
  };
  const SIZE = { spout: [0.9, 0.9], drip: [0.5, 0.3], splash: [0.6, 0.5], ember: [0.22, 0.2] };
  for (let k = 0; k < N; k++) {
    const F = clock.fixed(k);
    const c = palette[k % palette.length];
    col.set(state[k].kind === 'ember' ? palette[2 - (k % 2)] : c, k * 3);
    const [s0, s1] = SIZE[state[k].kind];
    size[k] = s0 + F() * s1;
    state[k].phase = F() * Math.PI * 2;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
  geo.setAttribute('aLife', new THREE.BufferAttribute(life, 1));
  const fireMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
    uniforms: { uScale: { value: 600 } },
    vertexShader: `
      attribute vec3 color; attribute float aSize; attribute float aLife; uniform float uScale;
      varying vec3 vCol; varying float vA;
      void main(){
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = aSize * uScale / -mv.z;
        vCol = color; vA = aLife;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      varying vec3 vCol; varying float vA;
      void main(){
        vec2 c = gl_PointCoord - 0.5; float d = length(c) * 2.0;
        float a = pow(max(0.0, 1.0 - d), 1.5) * vA;
        gl_FragColor = vec4(vCol * a, a);
      }`,
  });
  const fire = new THREE.Points(geo, fireMat);
  fire.frustumCulled = false;
  fire.renderOrder = 6;
  group.add(fire);

  // A soft glow over every lava cell, like the lava of the overworld.
  const glowPos = [];
  const glowCol = [];
  for (let z = 0; z < D; z++) {
    for (let x = 0; x < W; x++) {
      const i = z * W + x;
      if (!lava[i]) continue;
      glowPos.push(OX + x + 0.5, H[i] + 0.15, OZ + z + 0.5);
      glowCol.push(1.0, 0.42, 0.08);
    }
  }
  const glowGeo = new THREE.BufferGeometry();
  glowGeo.setAttribute('position', new THREE.Float32BufferAttribute(glowPos, 3));
  glowGeo.setAttribute('color', new THREE.Float32BufferAttribute(glowCol, 3));
  glowGeo.setAttribute('aSize', new THREE.Float32BufferAttribute(new Array(glowPos.length / 3).fill(1.6), 1));
  glowGeo.setAttribute('aLife', new THREE.Float32BufferAttribute(new Array(glowPos.length / 3).fill(0.55), 1));
  const glow = new THREE.Points(glowGeo, fireMat);
  glow.renderOrder = 5;
  group.add(glow);

  // The molten surface: a quad over every lava cell, drawn with a moving crust of dark and white-hot veins.
  const surfPos = [];
  const surfIdx = [];
  for (let z = 0; z < D; z++) {
    for (let x = 0; x < W; x++) {
      const i = z * W + x;
      if (!lava[i]) continue;
      const y = H[i] + 0.04;
      const k = surfPos.length / 3;
      surfPos.push(OX + x, y, OZ + z, OX + x + 1, y, OZ + z, OX + x + 1, y, OZ + z + 1, OX + x, y, OZ + z + 1);
      surfIdx.push(k, k + 2, k + 1, k, k + 3, k + 2);
    }
  }
  const surfGeo = new THREE.BufferGeometry();
  surfGeo.setAttribute('position', new THREE.Float32BufferAttribute(surfPos, 3));
  surfGeo.setIndex(surfIdx);
  const lavaMat = new THREE.ShaderMaterial({
    toneMapped: false,
    uniforms: { uTime: { value: 0 } },
    vertexShader: `varying vec2 vP; void main(){ vP = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      varying vec2 vP; uniform float uTime;
      float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      float noise(vec2 p){ vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(h(i), h(i + vec2(1.0, 0.0)), f.x), mix(h(i + vec2(0.0, 1.0)), h(i + vec2(1.0, 1.0)), f.x), f.y); }
      void main(){
        vec2 p = vP * 0.5; float t = uTime * 0.3;
        float n = noise(p + vec2(t, -t * 0.7)) * 0.6 + noise(p * 2.3 - vec2(t * 1.3, t)) * 0.4;
        vec3 crust = vec3(0.26, 0.04, 0.02); vec3 mid = vec3(1.0, 0.34, 0.04); vec3 hot = vec3(1.0, 0.8, 0.28);
        vec3 c = mix(crust, mid, smoothstep(0.34, 0.56, n));
        c = mix(c, hot, smoothstep(0.64, 0.86, n));
        gl_FragColor = vec4(c, 1.0);
      }`,
  });
  const surface = new THREE.Mesh(surfGeo, lavaMat);
  surface.frustumCulled = false;
  group.add(surface);

  // One clock for every moving lava surface: the lake, the falls and the fissures.
  const uTime = { value: 0 };
  lavaMat.uniforms.uTime = uTime;

  /* ------------------------------- lavafalls ------------------------------- */
  // Lava pours down the terraced crater wall behind Volcanum into the pools at its foot.
  const fallMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    toneMapped: false,
    uniforms: { uTime },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      varying vec2 vUv; uniform float uTime;
      float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      float noise(vec2 p){ vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(h(i), h(i + vec2(1.0, 0.0)), f.x), mix(h(i + vec2(0.0, 1.0)), h(i + vec2(1.0, 1.0)), f.x), f.y); }
      void main(){
        float flow = noise(vec2(vUv.x * 4.0, vUv.y * 7.0 + uTime * 2.2)) * 0.65 + noise(vec2(vUv.x * 9.0, vUv.y * 15.0 + uTime * 3.4)) * 0.35;
        float edge = smoothstep(0.0, 0.22, vUv.x) * smoothstep(1.0, 0.78, vUv.x);
        float body = edge * (0.55 + flow * 0.6);
        if (body < 0.18) discard;
        vec3 c = mix(vec3(0.5, 0.06, 0.02), vec3(1.0, 0.42, 0.05), smoothstep(0.3, 0.6, flow));
        c = mix(c, vec3(1.0, 0.86, 0.4), smoothstep(0.68, 0.9, flow) * edge);
        gl_FragColor = vec4(c, clamp(body * 1.4, 0.0, 1.0));
      }`,
  });
  for (const f of FALLS) {
    // A ribbon leaning back up the terraces: wide at the foot, from the pool to high on the crater wall.
    const z0 = f.z - 1.2;
    const geo = new THREE.BufferGeometry();
    const top = 17.5;
    const w0 = 1.1;
    const w1 = 0.7;
    geo.setAttribute('position', new THREE.Float32BufferAttribute([
      f.x - w0, LAVA_H, z0, f.x + w0, LAVA_H, z0, f.x + w1, top, z0 - 6.5, f.x - w1, top, z0 - 6.5,
    ], 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2));
    geo.setIndex([0, 1, 2, 0, 2, 3]);
    const fall = new THREE.Mesh(geo, fallMat);
    fall.renderOrder = 4;
    fall.frustumCulled = false;
    group.add(fall);
    lights.push({ x: f.x, y: 3, z: f.z, color: 0xff5a12 });
  }

  /* ------------------------------ glowing fissures ------------------------------ */
  // Thin cracks of lava in the floor of the chamber and the pockets. Decoration: they can be walked over.
  const crackPos = [];
  const crackIdx = [];
  const crackSeeds = [
    ...Array.from({ length: 9 }, (_, k) => {
      const a = (k / 9) * Math.PI * 2 + 0.4;
      const r = V.lake.r + 4 + (k % 3) * 2.2;
      return [V.lake.x - OX + Math.cos(a) * r, V.lake.z - OZ + Math.sin(a) * r, a + Math.PI / 2];
    }),
    ...V.pockets.map(([px, pz], k) => [px + 2, pz - 1, k * 1.7]),
  ];
  crackSeeds.forEach(([cx, cz, heading], k) => {
    let x = cx;
    let z = cz;
    let a = heading;
    for (let step = 0; step < 9; step++) {
      const nx = x + Math.cos(a) * 1.1;
      const nz = z + Math.sin(a) * 1.1;
      const i = Math.floor(nz) * W + Math.floor(nx);
      if (nx < 1 || nz < 1 || nx >= W - 1 || nz >= D - 1 || !open[i] || lava[i] || shore[i]) break;
      const y = H[i] + 0.035;
      const wdt = 0.05 + noise(k, step, 41) * 0.05;
      const px = -Math.sin(a) * wdt;
      const pz = Math.cos(a) * wdt;
      const b = crackPos.length / 3;
      crackPos.push(OX + x + px, y, OZ + z + pz, OX + x - px, y, OZ + z - pz, OX + nx - px, y, OZ + nz - pz, OX + nx + px, y, OZ + nz + pz);
      crackIdx.push(b, b + 2, b + 1, b, b + 3, b + 2);
      x = nx;
      z = nz;
      a += (noise(k, step, 43) - 0.5) * 1.1;
    }
  });
  const crackGeo = new THREE.BufferGeometry();
  crackGeo.setAttribute('position', new THREE.Float32BufferAttribute(crackPos, 3));
  crackGeo.setIndex(crackIdx);
  const crackMat = new THREE.ShaderMaterial({
    toneMapped: false,
    uniforms: { uTime },
    vertexShader: `varying vec2 vP; void main(){ vP = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `varying vec2 vP; uniform float uTime;
      void main(){ float p = 0.5 + 0.5 * sin(uTime * 1.8 + vP.x * 0.9 + vP.y * 0.7);
        gl_FragColor = vec4(mix(vec3(0.95, 0.24, 0.03), vec3(1.0, 0.72, 0.25), p), 1.0); }`,
  });
  const cracks = new THREE.Mesh(crackGeo, crackMat);
  cracks.frustumCulled = false;
  group.add(cracks);

  /* ------------------------------ heat haze ------------------------------ */
  // An orange haze over the lake that lights the shore and the smoke above it.
  const hazeMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
    uniforms: { uTime },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `varying vec2 vUv; uniform float uTime;
      void main(){ float d = length(vUv - 0.5) * 2.0; float a = pow(max(0.0, 1.0 - d), 2.0) * (0.34 + 0.06 * sin(uTime * 1.3));
        gl_FragColor = vec4(vec3(1.0, 0.42, 0.1) * a, a); }`,
  });
  const haze = new THREE.Mesh(new THREE.PlaneGeometry(V.lake.r * 3.4, V.lake.r * 3.4), hazeMat);
  haze.rotation.x = -Math.PI / 2;
  haze.position.set(V.lake.x, LAVA_H + 0.6, V.lake.z);
  haze.renderOrder = 5;
  group.add(haze);

  /* -------------------------------- smoke -------------------------------- */
  // Dark smoke rolls up off the lake, the lavafalls and the vents, and thins as it climbs.
  const vents = [[10, 26], [54, 26], [18, 96], [44, 80], [33, 57]].filter(([vx, vz]) => open[vz * W + vx] && !lava[vz * W + vx]);
  for (const [vx, vz] of vents) {
    const x = OX + vx + 0.5;
    const z = OZ + vz + 0.5;
    add(volc.vents[(vx + vz) % 2], x, sample(x, z), z, vx, 1);
    world.circle(x, z, 0.6);
    lights.push({ x, y: sample(x, z) + 1.2, z, color: 0xff5a12 });
  }
  const smokeSrc = [
    ...Array.from({ length: 6 }, () => ({ x: V.lake.x, z: V.lake.z, r: V.lake.r * 0.8, y: LAVA_H })),
    ...FALLS.map((f) => ({ x: f.x, z: f.z, r: 1.2, y: LAVA_H })),
    ...vents.map(([vx, vz]) => ({ x: OX + vx + 0.5, z: OZ + vz + 0.5, r: 0.3, y: sample(OX + vx, OZ + vz) + 1 })),
  ];
  const SMOKE = 70;
  const sPos = new Float32Array(SMOKE * 3);
  const sSize = new Float32Array(SMOKE);
  const sLife = new Float32Array(SMOKE);
  const sState = Array.from({ length: SMOKE }, (_, k) => ({ src: smokeSrc[k % smokeSrc.length] }));
  const smokeBits = new ClockBits(SMOKE, 0x7016);
  const smokeRespawn = (k) => {
    const s = sState[k];
    const R = smokeBits.r;
    const a = R() * Math.PI * 2;
    const r = R() * s.src.r;
    s.x = s.src.x + Math.cos(a) * r;
    s.z = s.src.z + Math.sin(a) * r;
    s.y = s.src.y + 0.4;
    s.vx = (R() - 0.5) * 0.5;
    s.vz = (R() - 0.5) * 0.5 - 0.15;
    s.vy = 1.1 + R() * 1.2;
    s.max = 6 + R() * 5;
  };
  const smokeMove = (s, dt) => {
    s.age += dt;
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.z += s.vz * dt;
  };
  const smokeGeo = new THREE.BufferGeometry();
  smokeGeo.setAttribute('position', new THREE.BufferAttribute(sPos, 3));
  smokeGeo.setAttribute('aSize', new THREE.BufferAttribute(sSize, 1));
  smokeGeo.setAttribute('aLife', new THREE.BufferAttribute(sLife, 1));
  const smokeMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { uScale: { value: 600 } },
    vertexShader: `
      attribute float aSize; attribute float aLife; uniform float uScale; varying float vA;
      void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_PointSize = aSize * uScale / -mv.z; vA = aLife; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `
      varying float vA;
      void main(){ vec2 c = gl_PointCoord - 0.5; float d = length(c) * 2.0; float a = pow(max(0.0, 1.0 - d), 1.8) * vA;
        gl_FragColor = vec4(vec3(0.11, 0.08, 0.07), a); }`,
  });
  const smoke = new THREE.Points(smokeGeo, smokeMat);
  smoke.frustumCulled = false;
  smoke.renderOrder = 7;
  group.add(smoke);

  /* ------------------------------ Volcanum's nest ------------------------------ */
  // A crown of obsidian spires on the crater wall behind him, bones of what came before, and two braziers.
  for (let k = 0; k < 9; k++) {
    const a = Math.PI + 0.25 + (k / 8) * (Math.PI - 0.5);
    const x = V.nest.x + Math.cos(a) * 7.5;
    const z = V.nest.z + Math.sin(a) * 6;
    add(volc.obsidianSpires[k % 3], x, sample(x, z), z, a * 3, 1.1 + (k % 3) * 0.25);
  }
  for (const [dx, dz, kind] of [[-4.5, 2.5, 'ribs'], [5, 3, 'skulls'], [-2, 4.5, 'skulls'], [3.5, -1.5, 'ribs']]) {
    const x = V.nest.x + dx;
    const z = V.nest.z + dz;
    add(volc[kind][0], x, sample(x, z), z, dx, 1);
  }
  for (const dx of [-6, 6]) {
    const x = V.nest.x + dx;
    const z = V.nest.z + 5;
    add(volc.brazierDemon[0], x, sample(x, z), z, 0, 1.2);
    world.circle(x, z, 0.55);
    lights.push({ x, y: sample(x, z) + 2.4, z, color: 0xff7a24 });
  }

  const walk = new Uint8Array(W * D);
  for (let i = 0; i < W * D; i++) walk[i] = open[i] && !lava[i] ? 1 : 0;

  const minimap = paintDenMap(open, lava);

  return {
    kind: 'volcano',
    name: V.name,
    banner: V.banner,
    group,
    origin: { x: OX, z: OZ },
    w: W,
    d: D,
    minimap,
    lights,
    nest: { x: V.nest.x, z: V.nest.z },
    spawn: { x: V.spawn.x, z: V.spawn.z },
    exitZ: gateZ,
    gateX,
    outside: { x: V.outer.landing.x, y: 0, z: V.outer.landing.z },
    outerGate: V.outer.gate,
    enterNote: 'Lava Budge Dragons guard the long cave. Volcanum waits beyond the lava lake.',
    /** What stands where: the Lava Budge Dragons along the cave, then Volcanum on the far shore. */
    posts: [
      ...V.dragons.map(([x, z]) => ({ type: 'lavabudgedragon', x, z, delay: 45 })),
      { type: 'volcanum', x: V.nest.x, z: V.nest.z, delay: 120 },
    ],
    state: [],
    cool: 0,
    respawn: 0,
    hinted: false,
    heightAt: sample,
    contains(x, z) {
      return x >= OX && z >= OZ && x < OX + W && z < OZ + D;
    },
    walkable(x, z) {
      const lx = Math.floor(x - OX);
      const lz = Math.floor(z - OZ);
      if (lx < 0 || lz < 0 || lx >= W || lz >= D) return false;
      return walk[lz * W + lx] === 1;
    },
    /** Moves the lava, the fire, the embers and the smoke. Called every frame while the den is on screen. */
    update(dt) {
      if (!group.visible) return;
      uTime.value += dt;
      const T = worldSeconds();
      const move = (s, dt) => {
        s.age += dt;
        if (s.kind === 'spout' || s.kind === 'splash') s.vy -= 9 * dt;
        else if (s.kind === 'ember') {
          // An ember wavers on the heat: a fixed waver for each one, so it wavers the same way on every screen.
          s.vx += Math.sin(s.age * 4.7 + s.phase * 5) * dt * 0.7;
          s.vz += Math.cos(s.age * 3.9 + s.phase * 3) * dt * 0.7;
        }
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.z += s.vz * dt;
      };
      for (let k = 0; k < N; k++) {
        const s = state[k];
        clock.tick(k, s, T, respawn, move);
        // A drop that reaches the floor or the lava is gone until it starts again at the wall.
        if (s.kind === 'drip' && s.y < FLOOR) s.gone = true;
        pos[k * 3] = s.x;
        pos[k * 3 + 1] = s.y;
        pos[k * 3 + 2] = s.z;
        const u = Math.min(1, s.age / s.max);
        life[k] = s.kind === 'spout' ? (1 - u * u) * 0.9
          : s.kind === 'splash' ? (1 - u) * 0.95
            : s.kind === 'ember' ? Math.sin(u * Math.PI) * (0.55 + 0.35 * Math.sin(s.age * 9 + k))
              : Math.sin(u * Math.PI) * 0.9;
        if (s.gone) life[k] = 0;
      }
      geo.attributes.position.needsUpdate = true;
      geo.attributes.aLife.needsUpdate = true;
      for (let k = 0; k < SMOKE; k++) {
        const s = sState[k];
        smokeBits.tick(k, s, T, smokeRespawn, smokeMove);
        const u = s.age / s.max;
        sPos[k * 3] = s.x;
        sPos[k * 3 + 1] = s.y;
        sPos[k * 3 + 2] = s.z;
        sSize[k] = 2.2 + u * 7;
        sLife[k] = Math.sin(u * Math.PI) * 0.42;
      }
      smokeGeo.attributes.position.needsUpdate = true;
      smokeGeo.attributes.aSize.needsUpdate = true;
      smokeGeo.attributes.aLife.needsUpdate = true;
    },
  };
}

function paintDenMap(open, lava) {
  const c = document.createElement('canvas');
  c.width = W;
  c.height = D;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(W, D);
  for (let i = 0; i < W * D; i++) {
    let rgb = [38, 30, 34];
    if (lava[i]) rgb = [255, 112, 30];
    else if (open[i]) rgb = [104, 66, 52];
    img.data[i * 4] = rgb[0];
    img.data[i * 4 + 1] = rgb[1];
    img.data[i * 4 + 2] = rgb[2];
    img.data[i * 4 + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  ctx.fillStyle = '#ff2a10';
  ctx.fillRect(V.nest.x - OX - 2, V.nest.z - OZ - 2, 4, 4);
  return c;
}
