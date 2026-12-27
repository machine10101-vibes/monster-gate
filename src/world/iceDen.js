import * as THREE from 'three';
import { ClockBits } from './ambientClock.js';
import { worldSeconds } from './worldClock.js';
import { haloField, lampField, lightShafts, moodBlend, propYard } from './denCraft.js';
import { buildIceAbyss, buildIceLand } from './iceLand.js';
import { buildFrostBrazier, buildFrozenBlock, buildIceFall, buildIcePillar, buildIceThrone, buildIcicleFringe } from './iceProps.js';
import { placeRuneGate } from './runeGate.js';
import { buildTorch } from './models.js';
import { noise, vnoise, planIceDen } from '../data/denPlans.js';
import { ICE_DEN as V } from '../data/iceDen.js';

// The floor plan lives in src/data/denPlans.js, so World 1 can read it too.
export { planIceDen };

const W = V.w;
const D = V.d;
const OX = V.ox;
const OZ = V.oz;
const FLOOR = V.floor;
const WALL = V.wall;
const LAKE_H = FLOOR - 0.12;
const DEEP_H = -9;
/** Height of the crack in the roof over the lake: the light and the snow fall from here. */
const ROOF = 34;

/** The blue dusk inside a glacier, and the hall, where daylight comes down through the roof. */
const MOOD = { fog: 0x2c5a86, bg: 0x14304e, near: 22, far: 84, sky: 0xc4e4ff, ground: 0x4a78a8, hemi: 1.5, sun: 0xdcefff, sunI: 0.8 };
const MOOD_HALL = { ...MOOD, fog: 0x4a7eaa, bg: 0x1e4266, near: 30, far: 108, sky: 0xdcf0ff, ground: 0x5c8cba, hemi: 1.62, sun: 0xf0f8ff, sunI: 1.15 };

/**
 * The Frozen Throne. A map of its own, far from the overworld. A long winding ice cave runs from the
 * entry gate to a vast frozen hall: a frozen lake under a crack in the roof, where light and snow fall
 * in; crevasses that drop away into blue dark; pillars of ice holding up the roof; frozen waterfalls
 * down the far wall; and the Ravenous Snow Yeti King on a throne of ice. The land is in iceLand.js,
 * what stands on it in iceProps.js.
 */
export function buildIceDen(world) {
  const { open, lake, deep, dais } = planIceDen();
  const H = new Float32Array(W * D);
  const hx = V.hall.x - OX;
  const hz = V.hall.z - OZ;
  // Distance to open ground, so walls grow taller the deeper they are and the edges carry the icicles.
  const depth = new Float32Array(W * D).fill(99);
  for (let i = 0; i < W * D; i++) if (open[i]) depth[i] = 0;
  for (let pass = 0; pass < 8; pass++) {
    for (let z = 1; z < D - 1; z++) {
      for (let x = 1; x < W - 1; x++) {
        const i = z * W + x;
        depth[i] = Math.min(depth[i], depth[i - 1] + 1, depth[i + 1] + 1, depth[i - W] + 1, depth[i + W] + 1);
      }
    }
  }
  for (let z = 0; z < D; z++) {
    for (let x = 0; x < W; x++) {
      const i = z * W + x;
      const n = noise(x, z, 6);
      let h = FLOOR + n * 0.07;
      if (!open[i]) {
        // The far wall of the hall climbs in glacier terraces behind the throne.
        const cd = Math.hypot(x + 0.5 - hx, z + 0.5 - hz);
        const beyond = cd - V.hall.r;
        const back = z < hz + 6 && beyond < 14;
        // Low enough at the lip for the follow camera to see over, climbing further back into the ice.
        h = WALL + Math.min(2.6, Math.max(0, depth[i] - 1) * 0.55) + n * 0.7;
        if (back) h = beyond < 2.5 ? 9 : beyond < 5.5 ? 12.5 : beyond < 9 ? 16 : 19.5;
        h += vnoise(x * 0.3, z * 0.3, 23) * 0.9;
      } else if (deep[i]) h = DEEP_H;
      else if (lake[i]) h = LAKE_H;
      else if (dais[i]) h = FLOOR + 0.45;
      H[i] = h;
    }
  }
  const group = new THREE.Group();
  group.name = 'ice-den';
  group.visible = false;

  // Heights for standing on. A crevasse reads as its lip, so a World 1 monster that the server walks
  // across one stays at floor level instead of sinking into the dark (hunters cannot step in at all).
  const stand = H.map((h, i) => (deep[i] ? FLOOR : h));
  const sample = (x, z) => {
    const lx = Math.floor(x - OX);
    const lz = Math.floor(z - OZ);
    if (lx < 0 || lz < 0 || lx >= W || lz >= D) return 30;
    return stand[lz * W + lx];
  };
  const cellOpen = (lx, lz) => lx >= 0 && lz >= 0 && lx < W && lz < D && open[lz * W + lx] === 1;

  /* ------------------------------ what blocks a step, and what gives light ------------------------------ */
  // Set out at once (the den's shared decor and the monsters keep clear of these); the models come with prepare().
  const lights = [];
  const flames = [];
  /** What stands where, in world metres: [piece, which of them, x, y, z, yaw, scale]. */
  const stands = [];
  const add = (piece, k, x, y, z, yaw = 0, scale = 1) => stands.push([piece, k, x, y, z, yaw, scale]);

  // The light from the roof falls on the lake; the crevasses glow from far below.
  lights.push({ x: V.lake.x, y: 7, z: V.lake.z, color: 0xbfeaff });
  lights.push({ x: V.lake.x - 10, y: 5, z: V.lake.z - 2, color: 0x7fd0ff });
  lights.push({ x: V.lake.x + 10, y: 5, z: V.lake.z - 2, color: 0x7fd0ff });
  for (const [cx, cz] of V.crevasses) lights.push({ x: OX + cx, y: 1, z: OZ + cz, color: 0x3aa8ff });

  // Blue-flame torches along the cave, at the bends, so the way is lit.
  const torches = [[28, 140], [36, 140], [36, 125], [42, 112], [49, 100], [40, 90], [29, 82], [18, 75], [17, 62], [25, 55], [28, 50], [36, 50]];
  for (const [lx, lz] of torches) {
    if (!cellOpen(lx, lz)) continue;
    const x = OX + lx + 0.5;
    const z = OZ + lz + 0.5;
    add('torch', 0, x, sample(x, z), z, noise(lx, lz) * 6, 1.25);
    world.circle(x, z, 0.2);
    lights.push({ x, y: sample(x, z) + 2, z, color: 0x5ad8ff });
  }

  /* ------------------------------ ice dressing ------------------------------ */
  // Ice crystals, spires, frosted rocks and drifts along the edges of the open ground, never in the walking line.
  let crystals = 0;
  let rocks = 0;
  let drifts = 0;
  const edgeCells = [];
  for (let z = 3; z < D - 3; z++) {
    for (let x = 3; x < W - 3; x++) {
      const i = z * W + x;
      if (!open[i] || deep[i] || lake[i] || dais[i]) continue;
      const edge = !open[i - 1] || !open[i + 1] || !open[i - W] || !open[i + W];
      if (!edge) continue;
      edgeCells.push(i);
      const n = noise(x, z, 19);
      const wx = OX + x + 0.5;
      const wz = OZ + z + 0.5;
      if (n > 0.9 && crystals < 60) {
        const big = crystals % 4 === 0;
        add(big ? 'iceSpires' : 'iceClusters', crystals % (big ? 3 : 4), wx, sample(wx, wz), wz, n * 40, big ? 0.9 : 1.1 + (crystals % 3) * 0.2);
        world.circle(wx, wz, big ? 0.7 : 0.5);
        if (crystals % 3 === 0) lights.push({ x: wx, y: sample(wx, wz) + 1.2, z: wz, color: 0x7fe8ff });
        crystals++;
      } else if (n < 0.08 && rocks < 50) {
        add(rocks % 3 === 0 ? 'snowBoulders' : 'snowRocks', rocks % (rocks % 3 === 0 ? 2 : 3), wx, sample(wx, wz), wz, n * 60, 0.7 + (rocks % 3) * 0.18);
        world.circle(wx, wz, 0.5);
        rocks++;
      } else if (n > 0.45 && n < 0.5 && drifts < 50) {
        add('snowMounds', drifts % 4, wx, sample(wx, wz), wz, n * 30, 0.9);
        drifts++;
      }
    }
  }

  // Icicles hang from the lip of every wall, down its face.
  let rows = 0;
  for (const i of edgeCells) {
    const x = i % W;
    const z = Math.floor(i / W);
    if (noise(x, z, 27) < 0.45 || rows >= 220) continue;
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const j = (z + dz) * W + (x + dx);
      if (open[j]) continue;
      const wx = OX + x + 0.5 + dx * 0.27;
      const wz = OZ + z + 0.5 + dz * 0.27;
      // The fringe runs along the wall, under the snow that hangs over it, its back against the face.
      add('fringe', rows % 3, wx, H[j] - 0.26, wz, Math.atan2(-dx, -dz));
      rows++;
      break;
    }
  }

  // Ice ribs grow from the outside wall of each hollow, clear of the path.
  for (const [cx, cz, radius] of V.hollows) {
    for (let i = 0; i < 12; i++) {
      const a = i * Math.PI / 6;
      const x = Math.floor(cx + Math.cos(a) * (radius + 0.6));
      const z = Math.floor(cz + Math.sin(a) * (radius + 0.6));
      if (cellOpen(x, z)) continue;
      // (Lower on the camera's side of the way.)
      add('iceSpires', i % 3, OX + x + 0.5, FLOOR, OZ + z + 0.5, a, (1.35 + noise(x, z, 59)) * (Math.sin(a) > 0.3 ? 0.42 : 1));
    }
  }

  // Bones in the wolf hollows: the packs have been fed here a long time.
  for (const [lx, lz, k] of [[49, 108, 0], [21, 86, 1], [17, 70, 0], [42, 100, 1]]) {
    if (!cellOpen(lx, lz)) continue;
    const x = OX + lx + 0.5;
    const z = OZ + lz + 0.5;
    add('ribCage', k, x, sample(x, z), z, lx, 0.55);
    world.circle(x, z, 0.9);
  }
  for (const [lx, lz] of [[41, 108], [28, 86], [24, 64]]) {
    if (!cellOpen(lx, lz)) continue;
    const x = OX + lx + 0.5;
    const z = OZ + lz + 0.5;
    add('tusks', lx % 2, x, sample(x, z), z, lz, 0.6);
  }
  // Hunters who came before, frozen where they fell.
  for (const [lx, lz, k] of [[11, 33, 0], [53, 34, 1], [25, 46, 1], [40, 46, 0], [47, 112, 0]]) {
    if (!cellOpen(lx, lz)) continue;
    const x = OX + lx + 0.5;
    const z = OZ + lz + 0.5;
    add('frozen', k, x, sample(x, z), z, noise(lx, lz) * 6, 1);
    world.circle(x, z, 0.9);
  }

  /* ------------------------------ pillars & throne ------------------------------ */
  V.pillars.forEach(([px, pz, pr], k) => {
    const x = OX + px;
    const z = OZ + pz;
    add('pillar', k % 2, x, FLOOR - 0.2, z, k * 1.3, 0.78);
    world.circle(x, z, pr * 1.3);
    lights.push({ x, y: 3.5, z, color: 0x9fe4ff });
  });

  // The Yeti King's throne, a cold fire to either side of it.
  add('throne', 0, V.throne.x, FLOOR + 0.45, V.throne.z, 0, 1);
  world.circle(V.throne.x, V.throne.z - 0.6, 3.2);
  lights.push({ x: V.throne.x, y: 6, z: V.throne.z + 1.5, color: 0x7fe8ff });
  for (const dx of [-6.5, 6.5]) {
    const x = V.throne.x + dx;
    const z = V.throne.z + 3;
    add('brazier', 0, x, sample(x, z), z, 0, 1.3);
    world.circle(x, z, 0.6);
    lights.push({ x, y: sample(x, z) + 2.8, z, color: 0x5ad8ff });
    flames.push({ x, y: sample(x, z) + 2.15, z, r: 0.45 });
  }
  for (let k = 0; k < 7; k++) {
    const a = Math.PI + 0.35 + (k / 6) * (Math.PI - 0.7);
    const x = V.throne.x + Math.cos(a) * 10;
    const z = V.throne.z + 2 + Math.sin(a) * 5;
    if (!cellOpen(Math.floor(x - OX), Math.floor(z - OZ))) continue;
    add('iceSpires', k % 3, x, sample(x, z), z, a * 3, 1.1 + (k % 3) * 0.3);
    world.circle(x, z, 0.8);
  }
  // The King's leavings around the dais.
  for (const [dx, dz, kind, s] of [[-4.2, 6.5, 'ribCage', 0.5], [4.6, 7, 'tusks', 0.7], [-7, 9, 'tusks', 0.6]]) {
    const x = V.throne.x + dx;
    const z = V.throne.z + dz;
    add(kind, 0, x, sample(x, z), z, dx, s);
  }

  // The way out is a rune gate across the entry hall. Walk into its opening to leave.
  const gateX = V.gate.x;
  const gateZ = V.gate.z;
  placeRuneGate(world, { name: 'ice-den-gate', parent: group, x: gateX, z: gateZ, y: FLOOR, yaw: Math.PI, collide: false });
  for (const lx of [-3.3, 3.3]) world.circle(gateX + lx, gateZ, 0.9);

  /* ------------------------------- frozen falls ------------------------------- */
  // Waterfalls that froze as they fell, down the terraces of the far wall.
  const FALLS = V.icefalls.map(([fx, fz]) => ({ x: OX + fx, z: OZ + fz }));
  for (const f of FALLS) {
    // A frozen splash at the foot.
    add('iceClusters', 3, f.x, FLOOR, f.z + 1.2, f.x, 1.3);
    world.circle(f.x, f.z + 1.2, 1.1);
    lights.push({ x: f.x, y: 3, z: f.z + 1.5, color: 0xa8e6ff });
  }

  let made = null;
  /** The land, what stands on it and the air, built the first time a hunter goes in. */
  const build = () => {
    if (made) return made;
    const time = { value: 0 };
    // Only the few nearest lamps light a scene, so what every torch, crystal and pillar sheds is laid into the ice round it.
    const lampAt = lampField(lights.map((l) => ({ x: l.x - OX, z: l.z - OZ, r: 6.5, k: 1, color: l.color })), W, D);
    group.add(...buildIceLand({ H, open, deep, lampAt, time }));
    // Down in the crevasses, light, and mist turning in it.
    group.add(buildIceAbyss([...deep.keys()].filter((i) => deep[i]), DEEP_H + 0.6, time));
    const yard = dress();
    // Daylight comes down through a crack in the roof light onto the lake.
    group.add(lightShafts([V.lake.x - 2.5, ROOF, V.lake.z - 5], [V.lake.x, FLOOR, V.lake.z], [[2.4, 5.4, 0], [1.1, 2.6, -2.6], [0.8, 1.9, 3.4]], 0xbfe2ff, 0.075, time, 'ice-den-daylight'));
    group.add(haloField([
      ...stands.filter(([piece]) => piece === 'torch').map(([, , x, y, z]) => ({ x, y: y + 2.1, z, r: 1.7, color: 0x3aa8f0, k: 0.16, flicker: 0.24 })),
      ...flames.map((f) => ({ x: f.x, y: f.y + 0.8, z: f.z, r: 2.8, color: 0x2c98e8, k: 0.2, flicker: 0.18 })),
      { x: V.throne.x, y: FLOOR + 6.2, z: V.throne.z + 0.6, r: 4, color: 0x2c98e8, k: 0.14, flicker: 0.08 },
    ], time, 'ice-den-halos'));
    made = { time, yard, air: buildAir() };
    return made;
  };

  /** The models, each kind of them drawn in one go. Returns the yard that draws them. */
  const dress = () => {
    const yard = propYard(world, group, { ox: OX, oz: OZ, name: 'ice-den' });
    const own = {
      torch: [buildTorch(5, [0x5ad8ff, 0xd8f6ff])],
      fringe: [1, 2, 3].map((s) => buildIcicleFringe(s)),
      frozen: [buildFrozenBlock(1), buildFrozenBlock(2)],
      pillar: [buildIcePillar(1), buildIcePillar(2)],
      brazier: [buildFrostBrazier()],
      throne: [buildIceThrone()],
    };
    for (const [piece, k, x, y, z, yaw, s] of stands) yard.put((own[piece] ?? world.models.arctic[piece])[k], x - OX, y, z - OZ, yaw, s);
    FALLS.forEach((f, k) => {
      // The ice lies on the terraces as they climb behind it.
      const lx = Math.floor(f.x - OX);
      const line = [[0, 0]];
      for (let z = Math.floor(f.z - OZ); z >= 0 && f.z - OZ - z < 8; z--) {
        const [y0, y1] = [H[(z + 1) * W + lx], H[z * W + lx]];
        const at = z + 1 - (f.z - OZ);
        if (y1 > y0 + 1) line.push([at + 0.12, y0 - FLOOR + 0.12], [at + 0.02, y1 - FLOOR - 0.08]);
      }
      line.push([line.at(-1)[0] - 1.4, line.at(-1)[1] + 0.1]);
      yard.one('ice-den-fall', buildIceFall(k + 1, line.slice(1)), f.x - OX, FLOOR, f.z - OZ);
    });
    yard.flush();
    return yard;
  };

  /** Snow, glints and the mist, moved on World 1's clock. Returns what moves them. */
  const buildAir = () => {
    /* ------------------------------- particles ------------------------------- */
    // One additive cloud: snow falling through the roof light, snow drifting everywhere, frost
    // glinting on the walls and the blue flames of the braziers.
    const SNOW_SHAFT = 160;
    const SNOW_DRIFT = 140;
    const SPARKS = 150;
    const PER_FLAME = 30;
    const sparkCells = edgeCells.filter((i) => noise(i % W, Math.floor(i / W), 33) > 0.35);
    const openCells = [];
    for (let i = 0; i < W * D; i++) if (open[i] && !deep[i]) openCells.push(i);
    const kinds = [
      ...Array.from({ length: SNOW_SHAFT }, () => ({ kind: 'shaft' })),
      ...Array.from({ length: SNOW_DRIFT }, () => ({ kind: 'snow' })),
      ...Array.from({ length: sparkCells.length ? SPARKS : 0 }, () => ({ kind: 'spark' })),
      ...Array.from({ length: flames.length * PER_FLAME }, (_, k) => ({ kind: 'flame', src: k % flames.length })),
    ];
    const N = kinds.length;
    const pos = new Float32Array(N * 3);
    const col = new Float32Array(N * 3);
    const size = new Float32Array(N);
    const life = new Float32Array(N);
    const state = kinds;
    // The bits run on World 1's clock with fixed dice (ClockBits), so every hunter in here sees the same ones.
    const clock = new ClockBits(N, 0x1ce0);
    const R = clock.r;
    const respawn = (k) => {
      const s = state[k];
      if (s.kind === 'shaft') {
        const a = R() * Math.PI * 2;
        const r = Math.sqrt(R()) * 5.5;
        s.x = V.lake.x + Math.cos(a) * r;
        s.z = V.lake.z + Math.sin(a) * r;
        s.y = ROOF - R() * 3;
        s.vy = -(1.2 + R() * 1.2);
        s.vx = 0;
        s.vz = 0;
        s.max = (s.y - LAKE_H) / -s.vy;
      } else if (s.kind === 'snow') {
        const i = openCells[Math.floor(R() * openCells.length)];
        s.x = OX + (i % W) + R();
        s.z = OZ + Math.floor(i / W) + R();
        s.y = FLOOR + 3 + R() * 9;
        s.vy = -(0.4 + R() * 0.5);
        s.vx = 0;
        s.vz = 0;
        s.max = 8 + R() * 8;
      } else if (s.kind === 'spark') {
        const i = sparkCells[Math.floor(R() * sparkCells.length)];
        s.x = OX + (i % W) + R();
        s.z = OZ + Math.floor(i / W) + R();
        s.y = FLOOR + 0.3 + R() * 4.5;
        s.vx = 0;
        s.vy = 0;
        s.vz = 0;
        s.max = 0.6 + R() * 1.6;
      } else {
        const f = flames[s.src];
        const a = R() * Math.PI * 2;
        const r = R() * f.r;
        s.x = f.x + Math.cos(a) * r;
        s.z = f.z + Math.sin(a) * r;
        s.y = f.y;
        s.vx = (R() - 0.5) * 0.3;
        s.vz = (R() - 0.5) * 0.3;
        s.vy = 1.2 + R() * 1.4;
        s.max = 0.5 + R() * 0.5;
      }
    };
    const SIZE = { shaft: [0.16, 0.14], snow: [0.12, 0.12], spark: [0.16, 0.22], flame: [0.7, 0.5] };
    const COLOR = { shaft: [0.85, 0.94, 1.0], snow: [0.7, 0.82, 0.92], spark: [0.75, 0.95, 1.0] };
    for (let k = 0; k < N; k++) {
      const F = clock.fixed(k);
      const kind = state[k].kind;
      col.set(kind === 'flame' ? (k % 3 === 0 ? [0.75, 0.97, 1.0] : [0.25, 0.7, 1.0]) : COLOR[kind], k * 3);
      const [s0, s1] = SIZE[kind];
      size[k] = s0 + F() * s1;
      state[k].phase = F() * Math.PI * 2;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    geo.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
    geo.setAttribute('aLife', new THREE.BufferAttribute(life, 1));
    const glowMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
      uniforms: { uScale: { value: 600 } },
      vertexShader: `
        attribute vec3 color; attribute float aSize; attribute float aLife; uniform float uScale;
        varying vec3 vCol; varying float vA;
        void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_PointSize = aSize * uScale / -mv.z; vCol = color; vA = aLife; gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `
        varying vec3 vCol; varying float vA;
        void main(){ vec2 c = gl_PointCoord - 0.5; float d = length(c) * 2.0; float a = pow(max(0.0, 1.0 - d), 1.5) * vA; gl_FragColor = vec4(vCol * a, a); }`,
    });
    const glitter = new THREE.Points(geo, glowMat);
    glitter.frustumCulled = false;
    glitter.renderOrder = 6;
    group.add(glitter);

    /* -------------------------------- cold mist -------------------------------- */
    // Mist rises out of the crevasses and creeps across the lake and the floor of the hall.
    const mistSrc = [
      ...V.crevasses.flatMap(([cx, cz, cr]) => [0, 1, 2].map(() => ({ x: OX + cx, z: OZ + cz, r: cr * 0.8, y: FLOOR - 1.5, rise: 0.9 }))),
      ...Array.from({ length: 6 }, () => ({ x: V.lake.x, z: V.lake.z, r: V.lake.r, y: LAKE_H + 0.2, rise: 0.12 })),
      ...FALLS.map((f) => ({ x: f.x, z: f.z + 1.5, r: 1.5, y: FLOOR + 0.2, rise: 0.25 })),
      { x: V.throne.x, z: V.throne.z + 5, r: 6, y: FLOOR + 0.3, rise: 0.1 },
    ];
    const MIST = 80;
    const mPos = new Float32Array(MIST * 3);
    const mSize = new Float32Array(MIST);
    const mLife = new Float32Array(MIST);
    const mState = Array.from({ length: MIST }, (_, k) => ({ src: mistSrc[k % mistSrc.length] }));
    const mistBits = new ClockBits(MIST, 0x1ce1);
    const mistRespawn = (k) => {
      const s = mState[k];
      const R = mistBits.r;
      const a = R() * Math.PI * 2;
      const r = R() * s.src.r;
      s.x = s.src.x + Math.cos(a) * r;
      s.z = s.src.z + Math.sin(a) * r;
      s.y = s.src.y;
      s.vx = (R() - 0.5) * 0.6;
      s.vz = (R() - 0.5) * 0.6;
      s.vy = s.src.rise * (0.6 + R() * 0.8);
      s.max = 7 + R() * 6;
    };
    // Mist drifts in straight lines, so it is placed outright.
    const mistMove = (s, dt) => {
      s.age += dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.z += s.vz * dt;
    };
    const mistGeo = new THREE.BufferGeometry();
    mistGeo.setAttribute('position', new THREE.BufferAttribute(mPos, 3));
    mistGeo.setAttribute('aSize', new THREE.BufferAttribute(mSize, 1));
    mistGeo.setAttribute('aLife', new THREE.BufferAttribute(mLife, 1));
    const mistMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { uScale: { value: 600 } },
      vertexShader: `
        attribute float aSize; attribute float aLife; uniform float uScale; varying float vA;
        void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_PointSize = aSize * uScale / -mv.z; vA = aLife; gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `
        varying float vA;
        void main(){ vec2 c = gl_PointCoord - 0.5; float d = length(c) * 2.0; float a = pow(max(0.0, 1.0 - d), 2.0) * vA;
          gl_FragColor = vec4(vec3(0.86, 0.94, 1.0), a); }`,
    });
    const mist = new THREE.Points(mistGeo, mistMat);
    mist.frustumCulled = false;
    mist.renderOrder = 7;
    group.add(mist);

    const step = () => {
      const T = worldSeconds();
      const move = (s, dt) => {
        s.age += dt;
        if (s.kind === 'shaft' || s.kind === 'snow') {
          // Flakes sway as they fall.
          s.x += Math.sin(s.age * 1.3 + s.phase) * 0.35 * dt;
          s.z += Math.cos(s.age * 1.1 + s.phase) * 0.35 * dt;
        }
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.z += s.vz * dt;
      };
      for (let k = 0; k < N; k++) {
        const s = state[k];
        clock.tick(k, s, T, respawn, move);
        if ((s.kind === 'shaft' || s.kind === 'snow') && s.y < FLOOR) s.gone = true;
        pos[k * 3] = s.x;
        pos[k * 3 + 1] = s.y;
        pos[k * 3 + 2] = s.z;
        const u = Math.min(1, s.age / s.max);
        life[k] = s.kind === 'spark' ? Math.pow(Math.sin(u * Math.PI), 3) * 0.95
          : s.kind === 'flame' ? (1 - u) * 0.9
            : s.kind === 'shaft' ? Math.min(1, u * 6) * 0.85
              : Math.sin(u * Math.PI) * 0.6;
        if (s.gone) life[k] = 0;
      }
      geo.attributes.position.needsUpdate = true;
      geo.attributes.aLife.needsUpdate = true;
      for (let k = 0; k < MIST; k++) {
        const s = mState[k];
        mistBits.tick(k, s, T, mistRespawn, mistMove);
        const u = s.age / s.max;
        mPos[k * 3] = s.x;
        mPos[k * 3 + 1] = s.y;
        mPos[k * 3 + 2] = s.z;
        mSize[k] = 2.4 + u * 6;
        mLife[k] = Math.sin(u * Math.PI) * 0.26;
      }
      mistGeo.attributes.position.needsUpdate = true;
      mistGeo.attributes.aSize.needsUpdate = true;
      mistGeo.attributes.aLife.needsUpdate = true;
    };
    return step;
  };

  const walk = new Uint8Array(W * D);
  for (let i = 0; i < W * D; i++) walk[i] = open[i] && !deep[i] ? 1 : 0;

  let minimap = null;

  return {
    kind: 'ice',
    name: V.name,
    banner: V.banner,
    group,
    origin: { x: OX, z: OZ },
    w: W,
    d: D,
    get minimap() {
      return (minimap ||= paintIceMap(open, lake, deep));
    },
    lights,
    nest: { x: V.nest.x, z: V.nest.z },
    spawn: { x: V.spawn.x, z: V.spawn.z },
    exitZ: gateZ,
    gateX,
    outside: { x: V.outer.landing.x, y: 0, z: V.outer.landing.z },
    outerGate: V.outer.gate,
    /** Where a hunter is when they come back out, for the area banner. */
    area: 'Rimefang Mesa',
    areaBanner: ['Home of the Yetis', 'Rimefang Mesa'],
    hint: 'The Frozen Throne — walk into the gate',
    enterNote: 'Giant Snow Wolves guard the ice cave. The Yeti King waits on his frozen throne.',
    /** What stands where: the Giant Snow Wolves along the cave, then the Yeti King before his throne. */
    posts: [
      ...V.wolves.map(([x, z]) => ({ type: 'giantsnowwolf', x, z, delay: 45 })),
      { type: 'yetiking', x: V.nest.x, z: V.nest.z, delay: 120 },
    ],
    state: [],
    cool: 0,
    respawn: 0,
    hinted: false,
    prepare() {
      build();
    },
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
    /** Moves the light in the ice, the snow, the glints, the flames and the mist. Called every frame while the den is on screen. */
    update(dt, at = null, game = null) {
      if (!group.visible || !made) return;
      made.time.value = worldSeconds() % 4096;
      if (game?.sky) game.sky.denMood = at ? moodBlend(MOOD, MOOD_HALL, (V.hall.r + 12 - Math.hypot(at.x - V.hall.x, at.z - V.hall.z)) / 14) : MOOD;
      if (game) made.yard.thin(game);
      made.air();
    },
  };
}

function paintIceMap(open, lake, deep) {
  const c = document.createElement('canvas');
  c.width = W;
  c.height = D;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(W, D);
  for (let i = 0; i < W * D; i++) {
    let rgb = [34, 52, 74];
    if (deep[i]) rgb = [8, 18, 36];
    else if (lake[i]) rgb = [120, 196, 236];
    else if (open[i]) rgb = [196, 222, 240];
    img.data[i * 4] = rgb[0];
    img.data[i * 4 + 1] = rgb[1];
    img.data[i * 4 + 2] = rgb[2];
    img.data[i * 4 + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  ctx.fillStyle = '#7fe8ff';
  ctx.fillRect(V.nest.x - OX - 2, V.nest.z - OZ - 2, 4, 4);
  return c;
}
