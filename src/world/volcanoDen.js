import * as THREE from 'three';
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

const noise = (x, z, s = 1) => {
  const v = Math.sin(x * 12.9898 + z * 78.233 + s * 37.719) * 43758.5453;
  return v - Math.floor(v);
};

function segDist(px, pz, ax, az, bx, bz) {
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
  const pools = [[15.5, 99, 2.2], [47, 74, 2.4], [40.5, 49.5, 2.0], [22, 114, 1.6]];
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
  for (let z = 0; z < D; z++) {
    for (let x = 0; x < W; x++) {
      const i = z * W + x;
      const n = noise(x, z, 5);
      let h = FLOOR + n * 0.08;
      let tile = n > 0.55 ? TILE.CINDER : TILE.DARK_STONE;
      let r = 0.8;
      let g = 0.68;
      let b = 0.62;
      if (!open[i]) {
        h = WALL + n * 0.9;
        tile = n > 0.7 ? TILE.OBSIDIAN : TILE.BASALT;
        r = 0.52;
        g = 0.46;
        b = 0.5;
        wallCells.push(i);
      } else if (lava[i]) {
        const fl = 0.92 + n * 0.3;
        h = LAVA_H;
        tile = TILE.LAVA;
        // Deeper than the overworld's lava tint: in the dark of the den it must read as molten, not pale.
        r = 1.35 * fl;
        g = 0.62 * fl;
        b = 0.22;
      } else if (shore[i]) {
        h = FLOOR - 0.4;
        tile = TILE.OBSIDIAN;
        r = 0.9;
        g = 0.7;
        b = 0.62;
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
  const SPOUTS = V.spouts;
  const PER_SPOUT = 96;
  const DRIPS = [];
  // Lava drips down the wall of the chamber and the cave: one point for each of a ring of wall cells.
  const dripCells = wallCells.filter((i) => {
    const x = i % W;
    const z = Math.floor(i / W);
    const near = Math.hypot(x - (V.chamber.x - OX), z - (V.chamber.z - OZ)) < V.chamber.r + 3;
    return near && noise(x, z, 21) > 0.82 && ((open[i - 1] && x > 0) || (open[i + 1]) || (open[i - W]) || (open[i + W]));
  });
  for (const i of dripCells.slice(0, 26)) {
    DRIPS.push({ x: OX + (i % W) + 0.5, z: OZ + Math.floor(i / W) + 0.5 });
  }
  const N = SPOUTS.length * PER_SPOUT + DRIPS.length * 3;
  const pos = new Float32Array(N * 3);
  const col = new Float32Array(N * 3);
  const size = new Float32Array(N);
  const life = new Float32Array(N);
  const state = [];
  const palette = [[1.0, 0.42, 0.08], [1.0, 0.62, 0.16], [1.0, 0.82, 0.3], [0.9, 0.25, 0.05]];
  const respawn = (k, fresh) => {
    const s = state[k];
    if (s.kind === 'spout') {
      const [sx, sz] = SPOUTS[s.src];
      s.x = OX + sx + (Math.random() - 0.5) * 1.1;
      s.z = OZ + sz + (Math.random() - 0.5) * 1.1;
      s.y = LAVA_H + 0.1;
      // Thrown up fast enough to reach the top of the volcano, with a little spread so it reads as a fountain.
      s.vy = Math.sqrt(2 * 9 * SPOUT_APEX) * (0.55 + Math.random() * 0.45);
      const a = Math.random() * Math.PI * 2;
      const sp = Math.random() * 1.8;
      s.vx = Math.cos(a) * sp;
      s.vz = Math.sin(a) * sp;
      s.max = (2 * s.vy) / 9 + 0.3;
    } else {
      const d = DRIPS[s.src];
      s.x = d.x;
      s.z = d.z;
      s.y = WALL + 0.2 - Math.random() * 0.4;
      s.vx = 0;
      s.vz = 0;
      s.vy = -0.4;
      s.max = 1.7 + Math.random() * 1.2;
    }
    s.age = fresh ? Math.random() * s.max : 0;
  };
  for (let k = 0; k < N; k++) {
    const isSpout = k < SPOUTS.length * PER_SPOUT;
    state.push(isSpout
      ? { kind: 'spout', src: Math.floor(k / PER_SPOUT) }
      : { kind: 'drip', src: DRIPS.length ? (k - SPOUTS.length * PER_SPOUT) % DRIPS.length : 0 });
    const c = palette[k % palette.length];
    col.set(c, k * 3);
    size[k] = isSpout ? 0.9 + Math.random() * 0.9 : 0.5 + Math.random() * 0.3;
    if (!isSpout && !DRIPS.length) state[k].kind = 'none';
    if (state[k].kind !== 'none') respawn(k, true);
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
    /** Moves the lava fountains and drips. Called every frame while the den is on screen. */
    update(dt) {
      if (!group.visible) return;
      lavaMat.uniforms.uTime.value += dt;
      for (let k = 0; k < N; k++) {
        const s = state[k];
        if (s.kind === 'none') continue;
        s.age += dt;
        if (s.age >= s.max) respawn(k, false);
        if (s.kind === 'spout') s.vy -= 9 * dt;
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.z += s.vz * dt;
        // A drop that reaches the floor or the lava starts again at the wall.
        if (s.kind === 'drip' && s.y < FLOOR) respawn(k, false);
        pos[k * 3] = s.x;
        pos[k * 3 + 1] = s.y;
        pos[k * 3 + 2] = s.z;
        const u = s.age / s.max;
        life[k] = Math.max(0, s.kind === 'spout' ? (1 - u * u) * 0.9 : Math.sin(Math.min(1, u) * Math.PI) * 0.9);
      }
      geo.attributes.position.needsUpdate = true;
      geo.attributes.aLife.needsUpdate = true;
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
