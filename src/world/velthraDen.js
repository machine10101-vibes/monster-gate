import * as THREE from 'three';
import { ClockBits } from './ambientClock.js';
import { worldSeconds } from './worldClock.js';
import { haloField, lampField, lightShafts, mistSheet, moodBlend, propYard, wallSpots } from './denCraft.js';
import { placeRuneGate } from './runeGate.js';
import { archLine, stepAside } from './denSight.js';
import { buildVelthraLand } from './velthraLand.js';
import { buildRootArch, buildRootColumn, buildRootFringe, buildSapPool, buildThrone, buildVaultRib, buildWallRoot } from './velthraProps.js';
import { noise, vnoise, segDist } from '../data/denPlans.js';
import { VELTHRA_DEN as V } from '../data/velthraDen.js';
import { VEL } from '../data/velthra.js';

const W = V.w;
const D = V.d;
const OX = V.ox;
const OZ = V.oz;
const FLOOR = V.floor;
const WALL = V.wall;

/** The green dusk of the root tunnel, and the hollow, where daylight comes down inside the elm. */
const MOOD = { fog: 0x22341c, bg: 0x101a0e, near: 22, far: 82, sky: 0xdcecb0, ground: 0x6a6038, hemi: 1.25, sun: 0xf2ffd2, sunI: 0.7 };
const MOOD_HALL = { ...MOOD, fog: 0x44602e, bg: 0x1a2a14, near: 30, far: 106, sky: 0xf0fac4, ground: 0x7a7444, hemi: 1.42, sun: 0xfaffd8, sunI: 1.1 };

const entryHall = (x, z) => x >= 39 && x < 52 && z >= 165 && z < D;

/**
 * The hollow's floor plan: open ground (the root tunnel, its chambers, the great hollow and the entry hall), with the
 * root columns standing in the hollow, and the shallow sap pools. Pure, so tests can check it.
 */
export function planVelthraDen() {
  const open = new Uint8Array(W * D);
  const hall = new Uint8Array(W * D);
  const pool = new Uint8Array(W * D);
  const hx = V.hall.x - OX;
  const hz = V.hall.z - OZ;
  for (let z = 0; z < D; z++) {
    for (let x = 0; x < W; x++) {
      const i = z * W + x;
      const cx = x + 0.5;
      const cz = z + 0.5;
      const n = noise(x, z, 91);
      let dPath = Infinity;
      for (let k = 0; k < V.path.length - 1; k++) {
        const [ax, az] = V.path[k];
        const [bx, bz] = V.path[k + 1];
        dPath = Math.min(dPath, segDist(cx, cz, ax, az, bx, bz));
      }
      let isOpen = dPath < V.halfWidth + n * 0.9;
      for (const [px, pz, pr] of V.hollows) if (Math.hypot(cx - px, cz - pz) < pr + n * 0.9) isOpen = true;
      if (entryHall(x, z)) isOpen = true;
      if (Math.hypot(cx - hx, (cz - hz) * 1.05) < V.hall.r + (n - 0.5) * 1.4) {
        isOpen = true;
        hall[i] = 1;
      }
      for (const [px, pz, pr] of V.pillars) if (Math.hypot(cx - px, cz - pz) < pr) isOpen = false;
      if ((x < 2 || z < 1 || x >= W - 2 || z >= D - 1) && !entryHall(x, z)) isOpen = false;
      open[i] = isOpen ? 1 : 0;
      if (!isOpen) hall[i] = 0;
      for (const [px, pz, pr] of V.pools) if (isOpen && Math.hypot(cx - px, cz - pz) < pr) pool[i] = 1;
    }
  }
  return { open, hall, pool };
}

/* ------------------------------- the den ------------------------------- */

/**
 * The Briarheart Hollow. A map of its own, far from the overworld: a tunnel of elm roots under briar arches, lit
 * by glowing sap, fungi and fireflies, guarded by Thornlings, winds north into the great hollow inside the elm's
 * root bowl. Velthra, the Briar Queen, waits there before her throne of thorns. The land is in velthraLand.js,
 * what stands on it in velthraProps.js.
 */
export function buildVelthraDen(world) {
  const { open, hall, pool } = planVelthraDen();
  const H = new Float32Array(W * D);
  /** Cells drawn as floor though none can be walked: under the root columns, and in the alcove the throne stands back into. */
  const hollow = new Uint8Array(W * D);
  const hx = V.hall.x - OX;
  const hz = V.hall.z - OZ;
  for (let z = 0; z < D; z++) {
    for (let x = 0; x < W; x++) {
      const i = z * W + x;
      const n = noise(x, z, 92);
      let h = FLOOR + n * 0.06;
      if (pool[i]) h = FLOOR - 0.12;
      if (!open[i]) {
        const cd = Math.hypot(x + 0.5 - hx, z + 0.5 - hz);
        const beyond = cd - V.hall.r;
        h = WALL + n * 0.9 + vnoise(x * 0.3, z * 0.3, 97) * 1.4;
        // Round the hollow the root bowl climbs in tiers to the trunk; the root columns stand as tall.
        if (V.pillars.some(([px, pz, pr]) => Math.hypot(x + 0.5 - px, z + 0.5 - pz) < pr)) hollow[i] = 1;
        if (z > 1 && z < 12 && Math.hypot((x + 0.5 - V.throne.x + OX) / 9.4, (z + 0.5 - 8.6) / 6.8) < 1) hollow[i] = 1;
        if (cd < V.hall.r) h = 15 + n * 1.5;
        else if (z < hz + V.hall.r + 6 && beyond < 14) h = (beyond < 2 ? 9 : beyond < 5 ? 13 : 17) + vnoise(x * 0.3, z * 0.3, 98) * 1.2;
      }
      H[i] = h;
    }
  }
  const group = new THREE.Group();
  group.name = 'velthra-den';
  group.visible = false;

  const sample = (x, z) => {
    const lx = Math.floor(x - OX);
    const lz = Math.floor(z - OZ);
    if (lx < 0 || lz < 0 || lx >= W || lz >= D) return WALL;
    return H[lz * W + lx];
  };
  const cellOpen = (lx, lz) => lx >= 0 && lz >= 0 && lx < W && lz < D && open[lz * W + lx] === 1;

  /* ------------------------------ what blocks a step, and what gives light ------------------------------ */
  // Set out at once (the den's shared decor and the monsters keep clear of these); the models come with prepare().
  const lights = [];
  /** What stands where, in world metres: [piece, which of them, x, y, z, yaw, scale]. */
  const stands = [];
  const put = (piece, k, x, y, z, yaw = 0, scale = 1) => stands.push([piece, k, x, y, z, yaw, scale]);

  /* ------------------------------ briar arches ------------------------------ */
  // An arch of roots and thorns spans the tunnel every dozen strides or so, set square across the way (spaced out so
  // the follow camera is seldom behind one).
  const spans = [];
  for (let k = 0; k < V.path.length - 1; k++) {
    const [ax, az] = V.path[k];
    const [bx, bz] = V.path[k + 1];
    const len = Math.hypot(bx - ax, bz - az);
    for (let s = 5; s < len - 2; s += 14) {
      const t = s / len;
      const lx = ax + (bx - ax) * t;
      const lz = az + (bz - az) * t;
      if (V.hollows.some(([px, pz, pr]) => Math.hypot(lx - px, lz - pz) < pr + 1)) continue;
      const along = Math.atan2(bx - ax, bz - az);
      // The arch's feet stand just inside the tunnel walls.
      const nx = Math.cos(along);
      const nz = -Math.sin(along);
      for (const sd of [-1, 1]) world.circle(OX + lx + nx * sd * 5.4, OZ + lz + nz * sd * 5.4, 0.9);
      if (spans.length % 2 === 0) lights.push({ x: OX + lx, y: FLOOR + 4.5, z: OZ + lz, color: 0xff6a7a });
      spans.push([lx, lz, along]);
    }
  }

  /* --------------------------- fungi and undergrowth --------------------------- */
  // Giant fungi grow from the foot of the walls; small glowing ones cluster round them. Ferns and roots fill the rest.
  let fungi = 0;
  let small = 0;
  for (let z = 3; z < D - 3; z++) {
    for (let x = 3; x < W - 3; x++) {
      const i = z * W + x;
      if (!open[i] || pool[i]) continue;
      const edge = !open[i - 1] || !open[i + 1] || !open[i - W] || !open[i + W];
      if (!edge) continue;
      const n = noise(x, z, 99);
      const wx = OX + x + 0.5;
      const wz = OZ + z + 0.5;
      if (n < 0.06 && fungi < 34) {
        put('bigMush', fungi * 3, wx, sample(wx, wz), wz, n * 80, 1.4 + (fungi % 3) * 0.45);
        world.circle(wx, wz, 0.8);
        if (fungi % 3 === 0) lights.push({ x: wx, y: FLOOR + 2.4, z: wz, color: fungi % 2 ? 0x9a7aff : 0x7aff9a });
        fungi++;
      } else if (n < 0.2 && small < 120) {
        put(['mushGlow', 'ferns', 'tuftsForest'][small % 3], small, wx, sample(wx, wz), wz, n * 40, 1 + (small % 4) * 0.25);
        small++;
      }
    }
  }
  // Old stumps and fallen logs in the chambers, and a scatter of glow caps in the middle of each.
  for (const [px, pz, pr] of V.hollows) {
    for (let k = 0; k < 5; k++) {
      const a = k * 1.4 + px * 0.2;
      const lx = Math.floor(px + Math.cos(a) * (pr - 2.4));
      const lz = Math.floor(pz + Math.sin(a) * (pr - 2.4));
      if (!cellOpen(lx, lz)) continue;
      const x = OX + lx + 0.5;
      const z = OZ + lz + 0.5;
      put(['stumps', 'mushGlow', 'logs'][k % 3], k, x, sample(x, z), z, a, k % 3 === 1 ? 1.6 : 1);
      if (k % 3 !== 1) world.circle(x, z, 0.7);
    }
    lights.push({ x: OX + px, y: FLOOR + 2, z: OZ + pz, color: 0xc8ff7a });
  }

  /* ------------------------------ the great hollow ------------------------------ */
  // The roots that vault the hollow, climbing from its rim toward the trunk overhead.
  for (let k = 0; k < 10; k++) {
    const a = (k / 10) * Math.PI * 2 + 0.3;
    // Not across the mouth of the tunnel (south).
    if (Math.abs(Math.atan2(Math.sin(a), Math.cos(a)) - Math.PI / 2) < 0.45) continue;
    const rr = V.hall.r + 1.5;
    const x = V.hall.x + Math.cos(a) * rr;
    const z = V.hall.z + Math.sin(a) * rr;
    // Each rib's local +x runs inward, toward the middle.
    // The one behind the throne climbs the back of its alcove.
    const back = Math.hypot(x - V.throne.x, z - V.throne.z) < 6 ? 5.6 : 0;
    put('rib', k, x + Math.cos(a) * back, FLOOR - 0.5, z + Math.sin(a) * back, -a + Math.PI);
  }
  // The root columns that come down to the floor.
  for (const [lx, lz, pr] of V.pillars) {
    put(pr > 2 ? 'column' : 'columnSlim', Math.round(lx), OX + lx, FLOOR, OZ + lz, lx);
    world.circle(OX + lx, OZ + lz, pr + 0.9);
    lights.push({ x: OX + lx, y: FLOOR + 2.4, z: OZ + lz + pr + 1, color: VEL.sap });
    for (let k = 0; k < 4; k++) {
      const a = k * 1.57 + lx;
      put('mushGlow', k, OX + lx + Math.cos(a) * (pr + 0.6), FLOOR, OZ + lz + Math.sin(a) * (pr + 0.6), a, 1.4);
    }
  }
  // Sap pools in the floor.
  const pools = [...V.pools];
  for (const [lx, lz] of V.pools) lights.push({ x: OX + lx, y: FLOOR + 1.2, z: OZ + lz, color: VEL.sap });
  // Pools along the tunnel too.
  for (const [lx, lz] of [[46, 158], [61, 132], [33, 97], [42, 72]]) {
    if (!cellOpen(lx, lz)) continue;
    pools.push([lx, lz, 1.4]);
    lights.push({ x: OX + lx, y: FLOOR + 1, z: OZ + lz, color: VEL.sap });
  }

  /* ------------------------------- the throne ------------------------------- */
  for (let dx = -5; dx <= 5; dx += 2) world.circle(V.throne.x + dx, V.throne.z + 0.4, 1.7);
  lights.push({ x: V.throne.x, y: FLOOR + 6, z: V.throne.z + 4, color: 0xff4a5a });
  lights.push({ x: V.throne.x - 6, y: FLOOR + 3, z: V.throne.z + 4, color: VEL.sap });
  lights.push({ x: V.throne.x + 6, y: FLOOR + 3, z: V.throne.z + 4, color: VEL.sap });

  // The way out is a rune gate across the entry hall. Walk into its opening to leave.
  const gateX = V.gate.x;
  const gateZ = V.gate.z;
  placeRuneGate(world, { name: 'velthra-den-gate', parent: group, x: gateX, z: gateZ, y: FLOOR, yaw: Math.PI, collide: false });
  for (const lx of [-3.3, 3.3]) world.circle(gateX + lx, gateZ, 0.9);
  lights.push({ x: gateX, y: FLOOR + 2.5, z: gateZ - 4, color: 0xd8ffb0 });
  // And the daylight down the trunk.
  lights.push({ x: V.hall.x, y: FLOOR + 7, z: V.hall.z - 2, color: 0xd8ff9a });

  let made = null;
  /** The land, what stands on it and the light, built the first time a hunter goes in. */
  const build = () => {
    if (made) return made;
    const time = { value: 0 };
    // Only the few nearest lamps light a scene, so what every pool, bloom and fungus sheds is laid into the ground round it.
    const lampAt = lampField(lights.map((l) => ({ x: l.x - OX, z: l.z - OZ, r: 6.5, k: 0.9, color: l.color })), W, D);
    group.add(...buildVelthraLand({ H, open, pools, hollow, lampAt, time }));

    const add = (parts, x, y, z, rot = 0, scale = 1) => {
      const g = new THREE.Group();
      for (const p of parts) g.add(new THREE.Mesh(p.geo, p.kind === 'glow' ? world.mats.glow : world.mats.solid));
      g.position.set(x, y, z);
      g.rotation.y = rot;
      g.scale.setScalar(scale);
      group.add(g);
      return g;
    };
    const arches = [buildRootArch(1), buildRootArch(2)];
    const archGroups = [];
    const archSight = [];
    spans.forEach(([lx, lz, along], k) => {
      const g = add(arches[k % 2], OX + lx, FLOOR - 0.3, OZ + lz, along, 1);
      g.name = 'velthra-briar-arch';
      archGroups.push(g);
      archSight.push({ g, line: archLine(g) });
    });

    const yard = dress();
    // Green-gold light falls through the hollow trunk overhead in a broad shaft.
    group.add(lightShafts([V.hall.x, FLOOR + 28, V.hall.z - 4], [V.hall.x, FLOOR, V.hall.z - 1], [[5.6, 9.6, 0], [2.2, 4, -3.4], [1.6, 3, 4.2]], 0xd8f08a, 0.085, time, 'velthra-light-shaft'));
    group.add(haloField([
      ...pools.map(([lx, lz, r]) => ({ x: OX + lx + 0.5, y: FLOOR + 0.5, z: OZ + lz + 0.5, r: r + 1.6, color: 0xff8a20, k: 0.2, flicker: 0.1 })),
      { x: V.throne.x, y: FLOOR + 7.2, z: V.throne.z + 0.4, r: 3, color: 0xff7a20, k: 0.24, flicker: 0.1 },
    ], time, 'velthra-halos'));
    group.add(mistSheet({ x: OX, y: FLOOR + 0.35, z: OZ, w: W, d: D }, { from: 0x7c9a5a, to: 0xd2e0a0, k: 0.12 }, time, 'velthra-mist'));
    made = { time, yard, archGroups, archSight, air: buildAir() };
    return made;
  };

  /** The models, each kind of them drawn in one go. Returns the yard that draws them. */
  const dress = () => {
    const yard = propYard(world, group, { ox: OX, oz: OZ, name: 'velthra' });
    const own = { rib: [buildVaultRib(1), buildVaultRib(2)], column: [buildRootColumn(1, 2.2)], columnSlim: [buildRootColumn(2, 1.9)] };
    for (const [piece, k, x, y, z, yaw, s] of stands) {
      const list = own[piece] ?? world.models[piece];
      yard.put(list[k % list.length], x - OX, y, z - OZ, yaw, s);
    }
    for (const [lx, lz, r] of pools) yard.one('velthra-sap-pool', buildSapPool(r, Math.round(lx * 7 + lz)), lx + 0.5, FLOOR - 0.08, lz + 0.5, lx);
    yard.one('velthra-throne', buildThrone(), V.throne.x - OX, FLOOR - 0.6, V.throne.z - OZ);
    // Roots come down the walls, and fine ones hang from their brows.
    const talls = [4.6, 5.6, 6.6];
    const roots = talls.flatMap((tall, t) => [1, 2, 3].map((k) => buildWallRoot(t * 3 + k, tall)));
    const fringes = [1, 2, 3, 4].map((k) => buildRootFringe(k));
    const taken = [];
    for (const { x, z, nx, nz, yaw, n } of wallSpots((x, z) => cellOpen(x, z) || hollow[z * W + x] === 1, W, D, 103)) {
      if (entryHall(x + nx, z + nz)) continue;
      const top = H[z * W + x] - FLOOR;
      const [fx, fz] = [x + 0.5 + nx * 0.5, z + 0.5 + nz * 0.5];
      const far = (r) => taken.every(([tx, tz]) => Math.hypot(tx - fx, tz - fz) > r);
      if (n < 0.34 && far(3.2)) {
        taken.push([fx, fz]);
        const size = top > 6.4 ? 1.5 : 1;
        let t = 0;
        for (let q = 1; q < 3; q++) if (Math.abs(talls[q] * size - top) < Math.abs(talls[t] * size - top)) t = q;
        yard.put(roots[t * 3 + (Math.floor(n * 997) % 3)], fx, FLOOR, fz, yaw, top / talls[t]);
      } else if (n > 0.42) yard.put(fringes[Math.floor(n * 997) % 4], fx - nx * 0.16, FLOOR + top - 0.12, fz - nz * 0.16, yaw, 1 + (n - 0.4) * 0.6);
    }
    yard.flush();
    return yard;
  };

  /** The fireflies and the pollen, moved on World 1's clock. Returns what moves them. */
  const buildAir = () => {
    /* ------------------------------- particles ------------------------------- */
    // Fireflies blinking through the tunnel, and pollen drifting down the shaft of light.
    const BITS = 280;
    const openCells = [];
    const hallCells = [];
    for (let i = 0; i < W * D; i++) {
      if (!open[i]) continue;
      openCells.push(i);
      if (hall[i] && Math.hypot((i % W) + 0.5 - hx, Math.floor(i / W) + 0.5 - hz) < 11) hallCells.push(i);
    }
    const pos = new Float32Array(BITS * 3);
    const col = new Float32Array(BITS * 3);
    const size = new Float32Array(BITS);
    const life = new Float32Array(BITS);
    const state = Array.from({ length: BITS }, () => ({}));
    // The bits run on World 1's clock with fixed dice (ClockBits), so every hunter in here sees the same ones.
    const clock = new ClockBits(BITS, 0x7e17);
    const R = clock.r;
    const respawn = (k) => {
      const s = state[k];
      s.pollen = k % 3 === 0;
      const cells = s.pollen ? hallCells : openCells;
      const i = cells[Math.floor(R() * cells.length)];
      s.x = OX + (i % W) + R();
      s.z = OZ + Math.floor(i / W) + R();
      s.y = s.pollen ? FLOOR + 8 + R() * 14 : FLOOR + 0.5 + R() * 3.5;
      s.vy = s.pollen ? -(0.5 + R() * 0.7) : (R() - 0.5) * 0.4;
      s.max = s.pollen ? 9 + R() * 5 : 3 + R() * 5;
    };
    for (let k = 0; k < BITS; k++) {
      const F = clock.fixed(k);
      col.set(k % 3 === 0 ? [1.0, 0.9, 0.45] : k % 3 === 1 ? [0.7, 1.0, 0.35] : [1.0, 0.78, 0.3], k * 3);
      size[k] = k % 3 === 0 ? 0.05 + F() * 0.05 : 0.1 + F() * 0.1;
      state[k].phase = F() * Math.PI * 2;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    geo.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
    geo.setAttribute('aLife', new THREE.BufferAttribute(life, 1));
    const bitMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { uScale: { value: 600 } },
      vertexShader: `
        attribute vec3 color; attribute float aSize; attribute float aLife; uniform float uScale;
        varying vec3 vCol; varying float vA;
        void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_PointSize = aSize * uScale / -mv.z; vCol = color; vA = aLife; gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `
        varying vec3 vCol; varying float vA;
        void main(){ vec2 c = gl_PointCoord - 0.5; float d = length(c); if (d > 0.5) discard; float a = vA * (1.0 - d * 1.6); gl_FragColor = vec4(vCol * a, a); }`,
    });
    const bits = new THREE.Points(geo, bitMat);
    bits.frustumCulled = false;
    bits.renderOrder = 6;
    group.add(bits);

    return () => {
      const T = worldSeconds();
      const move = (s, dt) => {
        s.age += dt;
        const wob = s.pollen ? 0.3 : 0.7;
        s.x += Math.sin(s.age * 1.7 + s.phase) * wob * dt;
        s.y += (s.vy + (s.pollen ? 0 : Math.sin(s.age * 2.3 + s.phase) * 0.3)) * dt;
        s.z += Math.cos(s.age * 1.3 + s.phase) * wob * dt;
      };
      for (let k = 0; k < BITS; k++) {
        const s = state[k];
        clock.tick(k, s, T, respawn, move);
        if (s.y < FLOOR) s.gone = true;
        pos[k * 3] = s.x;
        pos[k * 3 + 1] = s.y;
        pos[k * 3 + 2] = s.z;
        const fade = Math.sin(Math.min(1, s.age / s.max) * Math.PI);
        // Fireflies blink; pollen just glints.
        life[k] = s.pollen ? fade * 0.55 : fade * (0.35 + 0.65 * Math.max(0, Math.sin(s.age * 5 + s.phase * 3)));
        if (s.gone) life[k] = 0;
      }
      geo.attributes.position.needsUpdate = true;
      geo.attributes.aLife.needsUpdate = true;
    };
  };

  let minimap = null;

  return {
    kind: 'velthra',
    name: V.name,
    banner: V.banner,
    group,
    origin: { x: OX, z: OZ },
    w: W,
    d: D,
    get minimap() {
      return (minimap ||= paintBriarMap(open, hall, pool));
    },
    lights,
    nest: { x: V.nest.x, z: V.nest.z },
    spawn: { x: V.spawn.x, z: V.spawn.z },
    exitZ: gateZ,
    gateX,
    outside: { x: V.outer.landing.x, y: 0, z: V.outer.landing.z },
    outerGate: V.outer.gate,
    /** Where a hunter is when they come back out, for the area banner. */
    area: 'Elmstead Wood',
    areaBanner: ['Falenstine Marches', 'Elmstead Wood'],
    hint: `The Briarheart Hollow — the lair of Velthra, the Briar Queen. For hunters of level ${V.level} and up. Walk into the gate to enter.`,
    enterNote: 'Thornlings nest among the roots. Velthra, the Briar Queen, waits in the hollow under the elm. Read the ground: her thorns come up out of it.',
    /** What stands where: the Thornlings along the root tunnel, then Velthra in the great hollow. */
    posts: [
      ...V.guards.map(([x, z]) => ({ type: 'thornling', x, z, delay: 30 })),
      { type: 'velthra', x: V.nest.x, z: V.nest.z, delay: 120 },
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
      return open[lz * W + lx] === 1;
    },
    /**
     * Drifts the fireflies and the pollen. Called every frame while the hollow is on screen. `at` is the hunter: the
     * briar arch over them (and the next one back, where the follow camera looks down through it) steps aside.
     */
    update(dt, at = null, game = null) {
      if (!group.visible || !made) return;
      const { archGroups, archSight } = made;
      if (at) for (const a of archGroups) a.visible = Math.hypot(a.position.x - at.x, a.position.z - at.z) > 9;
      // And one that stands between the camera and the hunter further off.
      if (at && game?.camera) stepAside(archSight, game.camera.position, at, 3.6);
      made.time.value = worldSeconds() % 4096;
      if (game?.sky) game.sky.denMood = at ? moodBlend(MOOD, MOOD_HALL, (V.hall.r + 12 - Math.hypot(at.x - V.hall.x, at.z - V.hall.z)) / 14) : MOOD;
      if (game) made.yard.thin(game);
      made.air();
    },
  };
}

function paintBriarMap(open, hall, pool) {
  const c = document.createElement('canvas');
  c.width = W;
  c.height = D;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(W, D);
  for (let i = 0; i < W * D; i++) {
    const rgb = pool[i] ? [255, 170, 60] : hall[i] ? [120, 160, 80] : open[i] ? [92, 120, 64] : [40, 30, 22];
    img.data[i * 4] = rgb[0];
    img.data[i * 4 + 1] = rgb[1];
    img.data[i * 4 + 2] = rgb[2];
    img.data[i * 4 + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  ctx.fillStyle = '#c4243e';
  ctx.fillRect(V.throne.x - OX - 3, V.throne.z - OZ - 1, 6, 3);
  ctx.fillStyle = '#ffa424';
  ctx.fillRect(V.nest.x - OX - 2, V.nest.z - OZ - 2, 4, 4);
  return c;
}

