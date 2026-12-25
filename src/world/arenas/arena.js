import * as THREE from 'three';
import { VoxelModel, hash2, hash3, jitter, shade } from '../../engine/voxel.js';
import { toonMaterial } from '../../engine/materials.js';
import { ARENA_CENTRE, obstacleDistance } from '../../data/arenas.js';
import { fireField, haloField, lightShafts, lin, mistSheet, moteField, NOISE_GLSL, poolSheet, smokeField } from '../denCraft.js';
import { clump, tube } from '../jungleModels.js';
import { buildPiece, ICE, partsOf, SLATE, SUNK } from './pieces.js';
import { buildShrines } from './shrine.js';
import { buildCrowd, buildFlags, buildStands, FACE, jointAt, SIDES } from './shell.js';
import { POST_TOP, THEMES } from './themes.js';

/**
 * One coliseum, raised from its layout (src/data/arenas.js) and its theme (src/world/arenas/themes.js): a painted
 * floor with its pits cut in it, what stands on it, the stands and the crowd round it, a sky of its own, and fire,
 * lava, snow and sparks that all run on the world's clock, so both teams see the same thing.
 */

const { x: CX, y: FLOOR, z: CZ } = ARENA_CENTRE;
/** Floor pixels to the metre, and metres across the painted square. */
const PX = 8;
const SPAN = 44;
const TAU = Math.PI * 2;
const PIT_DEEP = { lava: 0.34, icewater: 0.24, pool: 0.2, grave: 1.15 };
const PIT_SIDE = { lava: [0x2a2226, 0x7a240a], icewater: [0xd8f0fc, 0x5f9fc8], pool: [0x7f8d78, 0x4a5a48], grave: [0x4a3a2c, 0x1c1614] };

const nearest = (list, x, z) => {
  let best = 99;
  for (const o of list) best = Math.min(best, obstacleDistance(o, x, z));
  return best;
};

/* ---------------------------------------------------- the floor ---------------------------------------------------- */

function paintFloor(arena, T, lamps) {
  const n = SPAN * PX;
  const pits = arena.obstacles.filter((o) => o.kind === 'pit');
  const stands = arena.obstacles.filter((o) => o.kind !== 'pit');
  const make = () => {
    const c = document.createElement('canvas');
    c.width = c.height = n;
    const ctx = c.getContext('2d');
    return { c, ctx, img: ctx.createImageData(n, n) };
  };
  const face = make();
  let glow = null;
  const open = new Uint8Array(n * n);
  const lights = lamps.map((l) => ({ ...l, c: lin(l.color) }));
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const x = (i + 0.5) / PX - SPAN / 2;
    const z = (j + 0.5) / PX - SPAN / 2;
    const d = Math.hypot(x, z);
    if (d > 21.8) continue;
    const at = j * n + i;
    const pit = pits.length ? nearest(pits, x, z) : 99;
    if (pit < 0) { open[at] = 1; continue; }
    const stand = nearest(stands, x, z);
    const out = T.floor({ x, z, d, a: Math.atan2(z, x), stand, pit, px: i, pz: j });
    const grain = 0.95 + hash2(i, j, 5) * 0.09;
    // Stone darkens where it meets something standing, and under the wall.
    const ao = (0.62 + 0.38 * Math.min(1, Math.max(0, stand) / 0.8)) * (0.7 + 0.3 * Math.min(1, Math.max(0, FACE - d) / 0.9));
    const lit = [1, 1, 1];
    for (const l of lights) {
      const far = Math.hypot(x - l.x, z - l.z);
      if (far >= l.r) continue;
      const w = (1 - far / l.r) ** 2 * l.k;
      for (let k = 0; k < 3; k++) lit[k] += w * l.c[k];
    }
    const o = at * 4;
    for (let k = 0; k < 3; k++) face.img.data[o + k] = Math.min(255, out.c[k] * grain * ao * lit[k]);
    face.img.data[o + 3] = 255;
    if (out.e) {
      glow ||= make();
      for (let k = 0; k < 3; k++) glow.img.data[o + k] = out.e[k];
      glow.img.data[o + 3] = 255;
    }
  }
  const texture = (pic) => {
    pic.ctx.putImageData(pic.img, 0, 0);
    const t = new THREE.CanvasTexture(pic.c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.magFilter = THREE.NearestFilter;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.anisotropy = 4;
    return t;
  };
  if (glow) for (let k = 3; k < glow.img.data.length; k += 4) glow.img.data[k] = 255;
  const mat = toonMaterial({ map: texture(face), alphaTest: 0.5 });
  if (glow) {
    mat.emissive = new THREE.Color(0xffffff);
    mat.emissiveMap = texture(glow);
  }
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(SPAN, SPAN).rotateX(-Math.PI / 2), mat);
  mesh.position.set(CX, FLOOR + 0.012, CZ);
  mesh.receiveShadow = true;
  mesh.name = 'coliseum-floor';
  return { mesh, open, n, pits, stands };
}

/** The sides of the pits, a strip of wall under every edge the floor was cut along. */
function pitWalls({ open, n, pits }) {
  const pos = [];
  const col = [];
  const idx = [];
  const colour = new THREE.Color();
  const s = 1 / PX;
  for (let j = 1; j < n - 1; j++) for (let i = 1; i < n - 1; i++) {
    if (!open[j * n + i]) continue;
    const x = i * s - SPAN / 2;
    const z = j * s - SPAN / 2;
    const pit = pits.reduce((a, b) => (obstacleDistance(b, x + s / 2, z + s / 2) < obstacleDistance(a, x + s / 2, z + s / 2) ? b : a));
    const deep = PIT_DEEP[pit.piece];
    const [hi, lo] = PIT_SIDE[pit.piece];
    for (const [dx, dz, ax, az, bx, bz] of [[0, -1, 0, 0, s, 0], [0, 1, s, s, 0, s], [-1, 0, 0, s, 0, 0], [1, 0, s, 0, s, s]]) {
      if (open[(j + dz) * n + i + dx]) continue;
      const b = pos.length / 3;
      const k = 0.82 + hash2(i, j, 6) * 0.36;
      for (const [px, py, pz, hex] of [[ax, 0, az, hi], [bx, 0, bz, hi], [bx, -deep, bz, lo], [ax, -deep, az, lo]]) {
        pos.push(x + px, py, z + pz);
        colour.setHex(shade(hex, k));
        col.push(colour.r, colour.g, colour.b);
      }
      idx.push(b, b + 2, b + 1, b, b + 3, b + 2);
    }
  }
  if (!pos.length) return null;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, toonMaterial({ vertexColors: true, side: THREE.DoubleSide }));
  mesh.position.set(CX, FLOOR + 0.012, CZ);
  mesh.name = 'coliseum-pit-walls';
  return mesh;
}

/** Still water in a round basin: `deep` and `pale` its colours, `glint` the light that moves on it. */
function waterPane(o, { deep, pale, glint, name }, time) {
  const v3 = (hex) => `vec3(${lin(hex).map((c) => c.toFixed(4)).join(', ')})`;
  const mat = new THREE.ShaderMaterial({
    fog: false,
    uniforms: { uTime: time },
    vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `
      varying vec3 vW; uniform float uTime;
      ${NOISE_GLSL}
      void main(){
        vec2 p = floor(vW.xz * 8.0) / 8.0;
        float d = length(p - vec2(${(CX + o.x).toFixed(2)}, ${(CZ + o.z).toFixed(2)})) / ${o.r.toFixed(2)};
        vec3 col = mix(${v3(deep)}, ${v3(pale)}, smoothstep(0.35, 1.05, d + (vn(p * 1.3 + uTime * 0.08) - 0.5) * 0.35));
        col += ${v3(glint)} * web(p * 1.1, uTime) * 0.55;
        float ring = fract(uTime * 0.16 + ${hash2(Math.round(o.x * 10), Math.round(o.z * 10), 3).toFixed(3)});
        col += ${v3(glint)} * smoothstep(0.05, 0.0, abs(d - ring * 1.1)) * (1.0 - ring) * 0.5;
        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
      }`,
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(o.r * 2 + 0.6, o.r * 2 + 0.6).rotateX(-Math.PI / 2), mat);
  m.position.set(CX + o.x, FLOOR - PIT_DEEP[o.piece], CZ + o.z);
  m.name = name;
  return m;
}

/** What lies in an open grave: a coffin with its lid pushed off from inside. */
function coffin() {
  const M = new VoxelModel(16, 12, 25);
  const wood = (x, y, z) => jitter([0x4a3324, 0x3c291d, 0x57402e][(x >> 1) % 3], 0.05, hash3(x, y, z, 3));
  M.box(0, 0, 0, 16, 1, 25, (x, y, z) => jitter(0x3a2c22, 0.12, hash3(x, y, z, 4)));
  const half = (z) => (z < 7 ? 2.6 + z * 0.32 : 4.8 - (z - 7) * 0.11);
  for (let z = 1; z < 22; z++) for (let x = 0; x < 16; x++) {
    const d = Math.abs(x + 0.5 - 7);
    if (d > half(z)) continue;
    const rim = d > half(z) - 1.1 || z === 1 || z === 21;
    if (rim) M.box(x, 1, z, x + 1, 5, z + 1, wood);
    else M.box(x, 1, z, x + 1, 2, z + 1, 0x6affc4, true);
  }
  for (let z = 3; z < 23; z++) for (let x = 0; x < 9; x++) if (Math.abs(x + 0.5 - 4.5) <= half(z - 2) - 0.4) M.set(x + 7 + (z >> 3), 5 + (x > 4 ? 0 : 1), z, wood(x, 9, z));
  M.box(12, 6, 8, 13, 7, 14, SLATE[4]);
  M.box(11, 6, 10, 15, 7, 11, SLATE[4]);
  return partsOf(M, 0.16, 8, 0, 12.5);
}

/** Pack ice adrift in the open water. */
function floes(o, group, mats) {
  const pal = [ICE[3], 0xf4fbff, 0xe0f2fc];
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * TAU + o.x;
    const M = new VoxelModel(9, 3, 9);
    const r = 2.2 + hash2(k, Math.round(o.x), 7) * 2;
    for (let z = 0; z < 9; z++) for (let x = 0; x < 9; x++) if (Math.hypot(x - 4, (z - 4) * 1.2) < r + hash2(x, z, k) * 0.9) { M.set(x, 0, z, ICE[0]); M.set(x, 1, z, jitter(pal[(x + z) % 3], 0.03, hash2(x, z, 8))); }
    for (const p of partsOf(M, 0.14)) {
      const m = new THREE.Mesh(p.geo, mats.solid);
      m.position.set(CX + o.x + Math.cos(a) * o.r * (0.45 + (k % 2) * 0.28), FLOOR - 0.33, CZ + o.z + Math.sin(a) * o.r * (0.45 + (k % 2) * 0.28));
      m.rotation.y = a * 1.7;
      group.add(m);
    }
  }
}

function fillPits(arena, group, world, time) {
  const lava = arena.obstacles.filter((o) => o.piece === 'lava');
  if (lava.length) {
    const cells = [];
    for (let z = -10; z < 10; z++) for (let x = -10; x < 10; x++) {
      const X = Math.floor(CX) + x;
      const Z = Math.floor(CZ) + z;
      if (nearest(lava, X + 0.5 - CX, Z + 0.5 - CZ) < 1.1) cells.push({ x: X, y: FLOOR - PIT_DEEP.lava, z: Z });
    }
    group.add(poolSheet(cells, 'lava', time, 'coliseum-lava'));
  }
  let grave = null;
  for (const o of arena.obstacles) {
    if (o.piece === 'icewater') {
      group.add(waterPane(o, { deep: 0x06233f, pale: 0x3f9cc8, glint: 0xb8ecff, name: 'coliseum-icewater' }, time));
      floes(o, group, world.mats);
    } else if (o.piece === 'pool') {
      group.add(waterPane(o, { deep: 0x0f4a44, pale: 0x4fb08c, glint: 0xd8ffd0, name: 'coliseum-pool' }, time));
      const lotus = world.models?.jungle?.lotus || [];
      for (let k = 0; k < 3 && lotus.length; k++) {
        const a = k * 2.2 + o.x;
        place(group, world.mats, lotus[k % lotus.length], o.x + Math.cos(a) * o.r * 0.55, -PIT_DEEP.pool, o.z + Math.sin(a) * o.r * 0.55, a, 0.55);
      }
    } else if (o.piece === 'grave') {
      grave ||= coffin();
      place(group, world.mats, grave, o.x, -PIT_DEEP.grave, o.z, o.a || 0, (o.hd * 2) / 4);
    }
  }
}

/* ---------------------------------------------------- what stands on it ---------------------------------------------------- */

function place(group, mats, parts, x, y, z, yaw = 0, scale = 1) {
  for (const p of parts) {
    if (!p.geo) continue;
    const m = new THREE.Mesh(p.geo, mats[p.kind] || mats.solid);
    m.position.set(CX + x, FLOOR + y, CZ + z);
    m.rotation.y = yaw;
    m.scale.setScalar(scale);
    m.castShadow = m.receiveShadow = p.kind !== 'glow' && p.kind !== 'window';
    m.name = 'coliseum-piece';
    group.add(m);
  }
}

/** Many of a few models, as instances: `spots` are [x, y, z, yaw, scale] from the middle. */
function scatter(group, mats, sets) {
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  for (const { parts, spots } of sets) {
    if (!parts || !spots.length) continue;
    for (const p of parts) {
      if (!p.geo) continue;
      const mesh = new THREE.InstancedMesh(p.geo, mats[p.kind] || mats.solid, spots.length);
      spots.forEach(([x, y, z, yaw, s], i) => mesh.setMatrixAt(i, m4.compose(new THREE.Vector3(CX + x, FLOOR + y, CZ + z), q.setFromAxisAngle(up, yaw), new THREE.Vector3(s, s, s))));
      mesh.receiveShadow = true;
      mesh.computeBoundingSphere();
      mesh.name = 'coliseum-scatter';
      group.add(mesh);
    }
  }
}

/** Places round the foot of the wall where nothing stands and nobody walks. */
function rimSpots(n, seed, keepGate = 3.4, r = 19.35) {
  const out = [];
  for (let k = 0; k < n; k++) {
    const a = ((k + hash2(k, 1, seed) * 0.8) / n) * TAU;
    // The wall is flat between the joints: nearer the middle of a bay it comes closer in.
    const x = Math.sin(a) * r;
    const z = Math.cos(a) * r;
    if (Math.abs(x) < keepGate && Math.abs(z) > 10) continue;
    out.push([x, 0, z, hash2(k, 2, seed) * TAU, 0.8 + hash2(k, 3, seed) * 0.4]);
  }
  return out;
}

const pebble = (pal, seed) => {
  const M = new VoxelModel(6, 3, 6);
  for (let z = 0; z < 6; z++) for (let x = 0; x < 6; x++) for (let y = 0; y < 3; y++) if (Math.hypot(x - 2.5, y * 1.6, z - 2.5) < 1.6 + hash3(x, y, z, seed) * 1.2) M.set(x, y, z, jitter(pal[(x + z + seed) % pal.length], 0.06, hash3(x, y, z, seed)));
  return partsOf(M, 0.1);
};

/** A big old tree seen over the top of the stands: a stout bole and heaped leaves. */
function canopy(seed) {
  const M = new VoxelModel(34, 46, 34);
  const bark = (x, y, z) => jitter(0x5c4430, 0.1, hash3(x, y >> 1, z, seed));
  tube(M, [17, 0, 17], [17 + seed, 14, 16], [16, 30, 17 + seed], 3, 1.6, bark);
  const pal = [[0x1f5f34, 0x2c7a3c, 0x44984a, 0x74b84e], [0x1c5a44, 0x267454, 0x3a9464, 0x62b474], [0x33672c, 0x4a8434, 0x6ca03e, 0x9cc452]][seed % 3];
  for (let k = 0; k < 6; k++) {
    const a = k * 1.05 + seed;
    clump(M, 17 + Math.cos(a) * (k ? 7.5 : 0), 31 + (k % 3) * 3.5, 17 + Math.sin(a) * (k ? 7.5 : 0), 8.4, 5.4, 8.4, pal, seed * 10 + k, 0.35);
  }
  return partsOf(M, 0.34, 17, 0, 17, 12);
}

/** A fern: fronds arching out of one root, light at their tips. */
function fern(seed, wide = 0) {
  const n = 26;
  const M = new VoxelModel(n, 14, n);
  const pal = seed % 2 ? [0x2b7d3a, 0x3d9845, 0x6cba50] : [0x1f6c42, 0x2f8a50, 0x58b060];
  const fronds = wide ? 6 : 9;
  for (let k = 0; k < fronds; k++) {
    const a = (k / fronds) * TAU + seed;
    const long = 8 + hash2(k, 1, seed) * 4;
    for (let q = 0; q < long; q++) {
      const t = q / long;
      const x = n / 2 + Math.cos(a) * q;
      const z = n / 2 + Math.sin(a) * q;
      const y = Math.sin(t * 2.5) * (wide ? 9 : 6.5);
      const half = wide ? Math.sin(Math.min(1, t * 1.15) * Math.PI) * 2.1 : q % 2 ? (1 - t) * 2.6 : 0.4;
      for (let w = -Math.round(half); w <= Math.round(half); w++) M.set(Math.round(x - Math.sin(a) * w), Math.round(y - Math.abs(w) * 0.3), Math.round(z + Math.cos(a) * w), w === 0 && wide ? pal[2] : pal[Math.min(2, Math.floor(t * 2.6 + (Math.abs(w) > 1 ? 0.5 : 0)))]);
    }
  }
  return partsOf(M, 0.09, n / 2, 0, n / 2, 4);
}

function dressing(arena, T, group, world, ground, mats = world.mats) {
  const J = world.models?.jungle;
  const A = world.models?.arctic;
  const Vc = world.models?.volcanic;
  const free = (n, seed, pad, from = 6, to = 18.4) => {
    const out = [];
    for (let k = 0; k < n * 4 && out.length < n; k++) {
      const a = hash2(k, 1, seed) * TAU;
      const r = from + Math.sqrt(hash2(k, 2, seed)) * (to - from);
      const x = Math.sin(a) * r;
      const z = Math.cos(a) * r;
      if (nearest(ground.pits, x, z) < pad || nearest(ground.stands, x, z) < pad * 0.6 || (Math.abs(x) < 2.2 && Math.abs(z) > 14)) continue;
      out.push([x, 0, z, hash2(k, 3, seed) * TAU, 0.7 + hash2(k, 4, seed) * 0.7]);
    }
    return out;
  };
  const spread = (models, spots, scale = 1, y = 0) => (models?.length ? models.map((parts, m) => ({ parts, spots: spots.filter((_, k) => k % models.length === m).map(([x, , z, a, s]) => [x, y, z, a, s * scale]) })) : []);
  const sets = [];
  if (arena.id === 'grand') {
    sets.push(...spread([pebble([0xd8bd86, 0xb8945c, 0xe6d2a4], 1), pebble([0xc4a468, 0x9a7c4c], 2)], [...free(46, 201, 0.4), ...rimSpots(40, 202)]));
    // Roses thrown down for the last champion.
    const rose = new VoxelModel(5, 2, 5);
    for (const [x, z] of [[2, 1], [1, 2], [2, 2], [3, 2], [2, 3]]) rose.set(x, 0, z, 0xd8324a);
    rose.set(2, 1, 2, 0xff5a70);
    rose.set(4, 0, 4, 0x3f8a3a);
    sets.push(...spread([partsOf(rose, 0.08)], free(30, 203, 0.3, 2.4, 6)));
  } else if (arena.id === 'crucible') {
    sets.push(...spread([pebble([0x4a444c, 0x2c2930], 3), pebble([0x38343c, 0x5a545e], 4)], [...free(52, 211, 0.5, 9), ...rimSpots(46, 212)], 1.2));
    const ember = new VoxelModel(3, 1, 3);
    ember.set(1, 0, 1, 0xffb236, true);
    ember.set(0, 0, 1, 0xff6a1a, true);
    ember.set(1, 0, 2, 0xff4a14, true);
    sets.push(...spread([partsOf(ember, 0.07)], free(60, 213, 0.2, 8.2, 13)));
    if (Vc?.rocks) sets.push(...spread(Vc.rocks, rimSpots(16, 214), 0.32));
  } else if (arena.id === 'frostfang') {
    if (A) {
      sets.push(...spread(A.snowMounds, rimSpots(30, 221, 3.6, 19.5), 0.62, -0.1));
      sets.push(...spread(A.iceClusters, rimSpots(18, 222, 4, 19.4), 0.4));
      sets.push(...spread(A.frostPines, Array.from({ length: SIDES }, (_, k) => { const at = jointAt(k, 4.4); return [at.x - CX, 0, at.z - CZ, k, 0.5 + hash2(k, 1, 9) * 0.14]; }), 0, -9));
    }
    sets.push(...spread([pebble([0xf4fbff, 0xd8ecf8], 5)], free(40, 223, 0.4), 0.9));
  } else if (arena.id === 'verdant' && J) {
    const ferns = [fern(1), fern(2), fern(3)];
    sets.push(...spread(ferns, rimSpots(64, 231, 3.6, 19.45), 1.05));
    sets.push(...spread([fern(4, 1), fern(5, 1)], rimSpots(26, 232, 4, 19.6), 1.25));
    sets.push(...spread([...(J.orchids || []), ...(J.heliconia || [])], rimSpots(18, 233, 4, 19.4), 0.5));
    // Growth at the foot of the walls and the tree, where nobody can stand anyway.
    const foot = [];
    ground.stands.forEach((o, k) => {
      const c = Math.cos(o.a || 0);
      const s = Math.sin(o.a || 0);
      const n = o.r ? 5 : 6;
      for (let q = 0; q < n; q++) {
        const t = (q + hash2(q, k, 234) * 0.7) / n;
        const [u, v] = o.r ? [Math.cos(t * TAU) * o.r, Math.sin(t * TAU) * o.r] : [(t * 2 - 1) * o.hw, (q % 2 ? 1 : -1) * (o.hd + 0.08)];
        foot.push([o.x + u * c + v * s, 0, o.z - u * s + v * c, t * 9 + k, 0.7 + hash2(q, k, 235) * 0.4]);
      }
    });
    sets.push(...spread(ferns, foot, 0.72));
    if (world.models.tuftsForest) sets.push(...spread(world.models.tuftsForest, free(60, 236, 0.4), 0.75));
    // Trees that have rooted in the top of the stands.
    const high = [];
    for (let k = 0; k < SIDES * 2; k++) { const a = ((k + 0.25) / (SIDES * 2)) * TAU; const r = 30.4 + hash2(k, 1, 237) * 3; high.push([Math.sin(a) * r, 0, Math.cos(a) * r, k * 1.3, 1 + hash2(k, 2, 237) * 0.35]); }
    sets.push(...spread([canopy(1), canopy(2), canopy(3)], high));
  } else if (arena.id === 'gravehollow') {
    if (Vc?.skulls) sets.push(...spread(Vc.skulls, rimSpots(16, 241, 4), 0.5));
    sets.push(...spread([pebble([0x5a5868, 0x44424f], 6)], [...free(40, 242, 0.4), ...rimSpots(24, 243)]));
    const candle = new VoxelModel(5, 5, 4);
    for (const [x, z, h] of [[0, 1, 2], [2, 0, 4], [4, 2, 1], [2, 3, 1]]) { candle.box(x, 0, z, x + 1, h, z + 1, 0xe8dcc0); candle.set(x, h, z, 0x9affdc, true); }
    sets.push(...spread([partsOf(candle, 0.11)], rimSpots(34, 244, 3.4, 19.25)));
  }
  scatter(group, mats, sets);
}

/* ---------------------------------------------------- the sky over it ---------------------------------------------------- */

/** Always round the eye, however far back the camera stands. */
export function skyDome(D, time) {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: { uTime: time, uTop: { value: new THREE.Color(D.top) }, uLow: { value: new THREE.Color(D.low) }, uCloud: { value: new THREE.Color(D.clouds ?? 0xffffff) } },
    vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0); }',
    fragmentShader: `
      varying vec3 vD; uniform float uTime; uniform vec3 uTop; uniform vec3 uLow; uniform vec3 uCloud;
      ${NOISE_GLSL}
      void main(){
        vec3 d = normalize(vD);
        float h = clamp(d.y, 0.0, 1.0);
        vec3 col = mix(uLow, uTop, pow(max(h, 0.0), 0.55));
        vec2 sky = d.xz / (h + 0.25);
        ${D.stars ? `
        vec2 g = floor(vec2(atan(d.z, d.x) * cos(floor(d.y * 12.0) / 12.0 * 1.3), asin(d.y)) * 210.0); float s = h21(g);
        col += vec3(0.85, 0.92, 1.0) * step(0.991, s) * (0.4 + 0.6 * sin(uTime * (1.0 + s * 3.0) + s * 90.0) * 0.5 + 0.3) * smoothstep(0.05, 0.4, h);` : ''}
        ${D.cloud ? `
        vec2 c = floor((sky * 3.2 + vec2(uTime * 0.012, 0.0)) * 14.0) / 14.0;
        float n = vn(c) * 0.55 + vn(c * 2.3 + 4.0) * 0.3 + vn(c * 5.1) * 0.15;
        col = mix(col, uCloud * (0.86 + 0.3 * n), smoothstep(0.5, 0.66, n) * ${Number(D.cloud).toFixed(2)} * smoothstep(0.02, 0.3, h));` : ''}
        ${D.moon ? `
        float m = length(d - normalize(vec3(-0.5, 0.42, -0.7)));
        vec2 crater = floor(d.xy * 70.0) / 70.0;
        float sea = smoothstep(0.45, 0.62, vn(crater * 26.0));
        col += vec3(0.16, 0.25, 0.42) * exp(-m * 6.5);
        col = mix(col, mix(vec3(0.62, 0.68, 0.74), vec3(0.4, 0.46, 0.56), sea), step(length(floor((d - normalize(vec3(-0.5, 0.42, -0.7))) * 110.0) / 110.0), 0.085));` : ''}
        ${D.aurora ? `
        for (int k = 0; k < 3; k++) { float f = float(k);
          float at = 0.34 + f * 0.17 + 0.09 * sin(d.x * (3.0 + f) + uTime * 0.12 + f * 2.0) + 0.05 * sin(d.x * 9.0 - uTime * 0.2 + f);
          float band = d.y - at; float curtain = exp(-max(band, 0.0) * 9.0) * smoothstep(-0.02, 0.01, band);
          curtain *= 0.45 + 0.55 * vn(vec2(d.x * 26.0 + uTime * 0.35, f * 5.0));
          col += mix(vec3(0.06, 0.9, 0.5), vec3(0.4, 0.2, 0.9), clamp(band * 5.0 + f * 0.18, 0.0, 1.0)) * curtain * 0.62; }` : ''}
        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(60, 32, 20), mat);
  mesh.renderOrder = -9;
  mesh.frustumCulled = false;
  mesh.name = 'coliseum-sky';
  return mesh;
}

/** Snow over the rink: every flake's fall is a sum of the clock, so it is the same snow on every screen. */
function snowfall(time, n = 1500) {
  const pos = [];
  const move = [];
  for (let k = 0; k < n; k++) {
    pos.push((hash2(k, 1, 91) - 0.5) * 54, hash2(k, 2, 91) * 17, (hash2(k, 3, 91) - 0.5) * 54);
    move.push(0.9 + hash2(k, 4, 91) * 1.1, hash2(k, 5, 91), 0.06 + hash2(k, 6, 91) * 0.07);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('aMove', new THREE.Float32BufferAttribute(move, 3));
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 8, 0), 42);
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    fog: false,
    uniforms: { uTime: time },
    vertexShader: `attribute vec3 aMove; varying float vA; uniform float uTime;
      void main(){ vec3 p = position; p.y = mod(p.y - uTime * aMove.x, 17.0);
        p.x += sin(uTime * 0.7 + aMove.y * 40.0) * 0.7; p.z += cos(uTime * 0.55 + aMove.y * 60.0) * 0.6;
        vec4 mv = modelViewMatrix * vec4(p, 1.0); vA = smoothstep(0.0, 1.2, p.y) * smoothstep(2.0, 6.0, -mv.z);
        gl_PointSize = clamp(aMove.z * 900.0 / -mv.z, 1.5, 9.0); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: 'varying float vA; void main(){ gl_FragColor = vec4(0.94, 0.98, 1.0, vA * 0.8); }',
  });
  const pts = new THREE.Points(geo, mat);
  pts.position.set(CX, FLOOR, CZ);
  pts.renderOrder = 6;
  pts.name = 'coliseum-snow';
  return pts;
}

/* ---------------------------------------------------- the whole ---------------------------------------------------- */

export function buildArena(world, arena, time, cheer, cut = null) {
  const T = THEMES[arena.id];
  const group = new THREE.Group();
  group.name = `coliseum-${arena.id}`;
  const { mats } = world;
  // Every lamp there is: what it lights on the floor, and what the game's own lights follow.
  const fires = [];
  const halos = [];
  const lamps = [];
  const y0 = FLOOR + POST_TOP * 0.25;
  for (let k = 0; k < SIDES; k++) {
    const at = jointAt(k, 0.25);
    fires.push({ x: at.x, y: y0, z: at.z, w: 1.5, h: 2.1 });
    halos.push({ x: at.x, y: y0 + 0.8, z: at.z, r: 3.2, color: T.fireHex, k: 0.34, flicker: 0.3 });
    lamps.push({ x: at.x - CX, z: at.z - CZ, r: 8.5, k: T.lampK ?? 0, color: T.fireHex });
  }
  const lights = lamps.map((l) => ({ x: CX + l.x * 0.95, y: y0 - 1.4, z: CZ + l.z * 0.95, color: T.lightHex ?? T.fireHex }));
  const motes = [{ x: CX, y: FLOOR + 0.3, z: CZ, r: 18, ...T.motes }];
  for (const o of arena.obstacles) {
    const X = CX + o.x;
    const Z = CZ + o.z;
    if (o.piece === 'lava') {
      const a = (o.a0 + o.a1) / 2;
      const r = (o.r0 + o.r1) / 2;
      const [x, z] = [Math.cos(a) * r, Math.sin(a) * r];
      lamps.push({ x, z, r: 6.5, k: 2.6, color: 0xff6a1a });
      lights.push({ x: CX + x, y: FLOOR + 1.1, z: CZ + z, color: 0xff6a24 });
      halos.push({ x: CX + x, y: FLOOR + 0.4, z: CZ + z, r: 4.6, color: 0xff5a14, k: 0.3, flicker: 0.12 });
      motes.push({ x: CX + x, y: FLOOR, z: CZ + z, r: 2.4, rise: 4, n: 26, color: 0xffa030, size: 0.09, speed: 0.22 });
    } else if (o.piece === 'forge') {
      fires.push({ x: X, y: FLOOR + 1.3, z: Z, w: 1.5, h: 1.9 });
      lights.push({ x: X, y: FLOOR + 2.2, z: Z, color: 0xff8a2a });
      lamps.push({ x: o.x, z: o.z, r: 6, k: 2, color: 0xff8a2a });
      motes.push({ x: X, y: FLOOR + 5, z: Z, r: 0.5, rise: 6, n: 22, color: 0xffb040, size: 0.09, speed: 0.3 });
    } else if (o.piece === 'anvil') {
      lights.push({ x: X, y: FLOOR + 3.4, z: Z, color: 0xffc060 });
      halos.push({ x: X, y: FLOOR + 2.8, z: Z, r: 3, color: 0xffa040, k: 0.4, flicker: 0.1 });
    } else if (o.piece === 'fang') {
      halos.push({ x: X, y: FLOOR + 2, z: Z, r: 3.6, color: 0x48b8ff, k: 0.3, flicker: 0.1 });
      lamps.push({ x: o.x, z: o.z, r: 6, k: 0.5, color: 0x7fe0ff });
    } else if (o.piece === 'oldtree') {
      halos.push({ x: X, y: FLOOR + 1.6, z: Z + 1.5, r: 1.8, color: 0xffa040, k: 0.16, flicker: 0.1 });
      motes.push({ x: X, y: FLOOR + 1, z: Z, r: 4, rise: 4, n: 40, color: 0x8affc0, size: 0.1, speed: 0.08 });
    } else if (o.piece === 'reaper') {
      lights.push({ x: X, y: FLOOR + 2.6, z: Z + 1, color: 0x5affb0 });
      halos.push({ x: X, y: FLOOR + 2.4, z: Z, r: 4, color: 0x3affa0, k: 0.36, flicker: 0.2 });
      lamps.push({ x: o.x, z: o.z, r: 7, k: 1.3, color: 0x5affb0 });
    } else if (o.piece === 'grave') {
      lights.push({ x: X, y: FLOOR + 0.6, z: Z, color: 0x5affb0 });
      halos.push({ x: X, y: FLOOR - 0.3, z: Z, r: 2.2, color: 0x3affa0, k: 0.24, flicker: 0.2 });
      motes.push({ x: X, y: FLOOR - 0.8, z: Z, r: 1.1, rise: 3.4, n: 20, color: 0x7affc8, size: 0.11, speed: 0.14 });
    } else if (o.piece === 'crypt' || o.piece === 'deadtree') {
      lamps.push({ x: o.x, z: o.z, r: 5, k: 0.9, color: 0x5affb0 });
    } else if (o.piece === 'idol') {
      halos.push({ x: X, y: FLOOR + 1.8, z: Z, r: 1.6, color: 0xffc24a, k: 0.22, flicker: 0.1 });
    }
  }
  const floor = paintFloor(arena, T, lamps);
  group.add(floor.mesh);
  const walls = pitWalls(floor);
  if (walls) group.add(walls);
  fillPits(arena, group, world, time);
  arena.obstacles.forEach((o, k) => {
    if (SUNK.includes(o.piece)) return;
    // Faces look in at the fight, whichever half of the ring they stand in.
    const look = ['idol', 'forge'].includes(o.piece) ? Math.atan2(-o.x, -o.z) : o.a || 0;
    place(group, mats, buildPiece(o, 1 + (k >> 1)), o.x, 0, o.z, look);
  });
  // The stands, and whatever grows on them, step aside where they come between the camera and the hunter.
  const stone = cut ? Object.fromEntries(Object.entries(mats).filter(([, m]) => m?.isMaterial).map(([k, m]) => [k, cut.wrap(m)])) : mats;
  dressing(arena, T, group, world, floor, stone);
  buildStands(T, group, stone, cut);
  const crowd = buildCrowd(T, group, time, cheer, cut);
  buildFlags(T, group, time, cut);
  const flames = [fireField(fires, time, 'coliseum-fires', T.fire), haloField(halos, time, 'coliseum-halos')];
  if (cut) for (const f of flames) cut.vanish(f.children[0].material, 'aAt.xyz');
  group.add(...flames, moteField(motes, time, 'coliseum-motes'), skyDome(T.dome, time));
  if (T.chimneys) group.add(smokeField(Array.from({ length: SIDES }, (_, k) => { const at = jointAt(k, 8.8); return { x: at.x, y: FLOOR + 15, z: at.z, r: 0.8, n: 7, rise: 9, size: 3.4, speed: 0.09 }; }), T.chimneys, time, 'coliseum-smoke'));
  if (T.snow) group.add(snowfall(time));
  if (T.mist) group.add(mistSheet({ x: CX - 21, y: FLOOR + 0.35, z: CZ - 21, w: 42, d: 42 }, T.mist, time, 'coliseum-mist'));
  if (T.shafts) group.add(lightShafts([CX + 11, FLOOR + 24, CZ - 8], [CX - 3, FLOOR, CZ + 3], [[1.2, 3, 0], [0.8, 2, 7], [0.9, 2.4, -8]], T.shafts, 0.09, time, 'coliseum-light'));
  const shrines = buildShrines(world, arena, time);
  group.add(shrines.group);
  return { id: arena.id, group, lights, mood: T.mood, crowd, shrines };
}

/** Frees everything a coliseum made for itself; what it borrowed (the world's own models and materials) stays. */
export function dropArena(world, built, cut = null) {
  const shared = new Set(Object.values(world.mats));
  const borrowed = new Set();
  for (const set of [world.models?.jungle, world.models?.arctic, world.models?.volcanic, world.models]) for (const list of Object.values(set || {})) for (const parts of Array.isArray(list) ? list : []) for (const p of Array.isArray(parts) ? parts : [parts]) if (p?.geo) borrowed.add(p.geo);
  built.group.parent?.remove(built.group);
  built.group.traverse((o) => {
    if (o.geometry && !borrowed.has(o.geometry)) o.geometry.dispose();
    if (o.isInstancedMesh) o.dispose();
    for (const m of [o.material].flat()) if (m && !shared.has(m) && !cut?.owns(m)) { m.map?.dispose(); m.emissiveMap?.dispose(); m.dispose(); }
  });
}
