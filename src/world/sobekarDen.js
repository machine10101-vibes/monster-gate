import { SURFACE_GLSL, FALL_GLSL } from './waterDetail.js';
import * as THREE from 'three';
import { ClockBits } from './ambientClock.js';
import { worldSeconds } from './worldClock.js';
import { hash3 } from '../engine/voxel.js';
import { placeRuneGate } from './runeGate.js';
import { archLine, stepAside } from './denSight.js';
import { markGateDressing } from './gateClearing.js';
import { buildGorgeLand } from './gorgeLand.js';
import { buildAmber, buildBonePile, buildCycad, buildGreatRib, buildHornSkull, buildHorsetails, buildNest, buildRibArch } from './gorgeProps.js';
import { buildSculptedRock } from './rockSculpt.js';
import { noise, vnoise, segDist } from './volcanoDen.js';
import { SOBEKAR_DEN as V } from '../data/sobekarDen.js';

const W = V.w;
const D = V.d;
const OX = V.ox;
const OZ = V.oz;
const FLOOR = V.floor;
const WALL = V.wall;
const WATER = FLOOR + V.water;
/** How high the stream's bed lies on top of the far wall, and on the shelf it breaks on halfway down. */
const LIP = 12.7;
const SHELF = 9.1;
const entryHall = (x, z) => x >= 39 && x < 52 && z >= 165 && z < D;

/**
 * The basin's floor plan: open ground (the gorge, its nesting grounds, the flooded basin and the entry hall), with
 * the great fossil ribs standing in the basin and the deep pool under the falls left closed. Pure, so tests can check
 * it. `wet` marks the flooded cells (the basin floor and the pool).
 */
export function planSobekarDen() {
  const open = new Uint8Array(W * D);
  const hall = new Uint8Array(W * D);
  const floor = new Uint8Array(W * D);
  const wet = new Uint8Array(W * D);
  const hx = V.hall.x - OX;
  const hz = V.hall.z - OZ;
  const px = V.pool.x - OX;
  const pz = V.pool.z - OZ;
  for (let z = 0; z < D; z++) {
    for (let x = 0; x < W; x++) {
      const i = z * W + x;
      const cx = x + 0.5;
      const cz = z + 0.5;
      const n = noise(x, z, 291);
      let dPath = Infinity;
      for (let k = 0; k < V.path.length - 1; k++) {
        const [ax, az] = V.path[k];
        const [bx, bz] = V.path[k + 1];
        dPath = Math.min(dPath, segDist(cx, cz, ax, az, bx, bz));
      }
      let isOpen = dPath < V.halfWidth + n * 0.9;
      for (const [fx, fz, fr] of V.hollows) {
        const d = Math.hypot(cx - fx, cz - fz);
        if (d < fr + n * 0.9) isOpen = true;
        if (d < fr - 2.2) floor[i] = 1;
      }
      if (entryHall(x, z)) isOpen = true;
      if (Math.hypot(cx - hx, (cz - hz) * 1.05) < V.hall.r + (n - 0.5) * 1.4) {
        isOpen = true;
        hall[i] = 1;
        wet[i] = 1;
      }
      for (const [qx, qz, qr] of V.posts) if (Math.hypot(cx - qx, cz - qz) < qr) isOpen = false;
      const inPool = Math.hypot(cx - px, cz - pz) < V.pool.r;
      if (inPool) {
        isOpen = false;
        wet[i] = 1;
      }
      if ((x < 2 || z < 1 || x >= W - 2 || z >= D - 1) && !entryHall(x, z)) isOpen = false;
      open[i] = isOpen ? 1 : 0;
      if (!isOpen) {
        hall[i] = 0;
        floor[i] = 0;
        if (!inPool) wet[i] = 0;
      }
    }
  }
  return { open, hall, floor, wet };
}

/* ------------------------------- shaders ------------------------------- */

/** The basin's water: clear and green over pale sand, ripples running out from the falls, bright where the sky falls on it. */
function basinWaterMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { uTime: { value: 0 }, uRage: { value: 0 }, uFalls: { value: new THREE.Vector2(V.pool.x, V.pool.z) } },
    vertexShader: `
      attribute float aEdge; attribute float aDeep; attribute float aThin; varying vec2 vP; varying float vEdge; varying float vDeep; varying float vThin;
      void main(){ vP = position.xz; vEdge = aEdge; vDeep = aDeep; vThin = aThin; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      ${SURFACE_GLSL}
      varying vec2 vP; varying float vEdge; varying float vDeep; varying float vThin; uniform float uTime; uniform float uRage; uniform vec2 uFalls;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float n(vec2 p){ vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(h(i), h(i + vec2(1.0, 0.0)), f.x), mix(h(i + vec2(0.0, 1.0)), h(i + vec2(1.0, 1.0)), f.x), f.y); }
      void main(){
        vec2 p = vP * 0.5;
        float a = n(p + vec2(uTime * 0.11, uTime * 0.07));
        float b = n(p * 2.1 - vec2(uTime * 0.13, -uTime * 0.09));
        float caustic = smoothstep(0.1, 0.0, abs(a - b));
        float d = distance(vP, uFalls);
        float rings = sin(d * 1.6 - uTime * 2.6) * 0.5 + 0.5;
        rings = smoothstep(0.75, 1.0, rings) * smoothstep(30.0, 3.0, d);
        vec3 shallow = vec3(0.2, 0.52, 0.44);
        vec3 deep = vec3(0.03, 0.2, 0.24);
        vec3 col = mix(shallow, deep, vDeep);
        col = mix(col, col * 1.25, a * 0.4);
        col += vec3(0.7, 0.95, 0.8) * caustic * 0.22;
        col += vec3(0.85, 1.0, 0.95) * rings * 0.2;
        col = poolDetail(col, vP, uTime, vec3(.54,.9,.82), 1.0-vDeep);
        col = mix(col, vec3(1.0, 0.45, 0.14), uRage * (caustic * 0.55 + 0.07));
        float edge = smoothstep(0.45, 0.0, vEdge);
        float foam = edge * smoothstep(0.35, 0.75, n(vP * 2.4 + vec2(uTime * 0.3, 0.0)));
        col = mix(col, vec3(0.92, 0.99, 0.96), foam * 0.7);
        // White water under the falls, thinning out over the pool.
        vec2 foot = (vP - vec2(${V.falls.x.toFixed(1)}, ${(OZ + 7.7).toFixed(1)})) * vec2(0.62, 1.0);
        float churn = smoothstep(3.6, 0.5, length(foot)) * smoothstep(0.25, 0.7, n(vP * 2.2 + vec2(0.0, -uTime * 1.6)) * 0.6 + n(vP * 5.0 + vec2(uTime * 0.7, -uTime * 2.4)) * 0.4 + smoothstep(2.0, 0.3, length(foot)) * 0.45);
        col = mix(col, vec3(0.93, 0.99, 0.98), churn * 0.85); foam = max(foam, churn);
        float alpha = mix(0.42, 0.86, vDeep) + caustic * 0.1 + foam * 0.3 + rings * 0.1 - edge * 0.18;
        // It runs out over the sand at the mouth of the gorge in thin tongues, a line of froth at their ends.
        float reach = vThin * 3.0 - 0.7 - n(vP * 0.9 + vec2(0.0, uTime * 0.12)) * 1.1 - sin(uTime * 0.7 + vP.x * 0.6) * 0.16;
        float lap = smoothstep(0.0, 1.3, reach);
        float froth = smoothstep(0.0, 0.08, reach) * smoothstep(0.34, 0.1, reach) * (0.4 + 0.6 * n(vP * 5.0));
        gl_FragColor = vec4(mix(col, vec3(0.92, 0.99, 0.96), froth * step(vThin, 0.99)), clamp(max(alpha * lap, froth * 0.6 * step(vThin, 0.99)), 0.0, 0.95));
      }`,
  });
}

/** Falling water: white streaks running down a sheet, thin at the lip, breaking into spray at the foot. */
function fallsMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: { uTime: { value: 0 } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      varying vec2 vUv; uniform float uTime;
      ${SURFACE_GLSL}
      ${FALL_GLSL}
      void main(){
        gl_FragColor = fallingSheet(vUv, uTime, vec3(.14,.49,.47));
      }`,
  });
}

/** A flat-topped boulder standing out of the shallows, wet and dark at the waterline and furred with moss on top. */
export function buildBasinRock(seed) {
  const h = 9 + (seed % 3) * 4;
  const w = (13 - (seed % 2) * 2) * 0.32 + 0.1;
  const d = (11 + (seed % 3)) * 0.32 + 0.1;
  return buildSculptedRock({ seed, shape: ['ledges', 'slab', 'slab'][seed % 3], w, d, h: Math.min(3.04, h * 0.216 - 0.16), vox: 0.125, look: 'basin' });
}

/** A sheet of falling water over points [z, y, half width]: its middle bellied out, its foot frayed. `uv` runs down it by its length. */
function fallRibbon(run) {
  const curve = new THREE.CatmullRomCurve3(run.map(([z, y, w]) => new THREE.Vector3(w, y, z)), false, 'centripetal');
  const [nu, nv] = [8, 34];
  const pos = [];
  const uv = [];
  const idx = [];
  for (let j = 0; j <= nv; j++) {
    const p = curve.getPointAt(j / nv);
    const f = curve.getTangentAt(j / nv);
    for (let i = 0; i <= nu; i++) {
      const u = (i / nu) * 2 - 1;
      // (Out from the rock where it falls, up from its bed where it runs.)
      const belly = (1 - u * u) * 0.24 * (p.x / 2.4);
      pos.push(u * p.x, p.y + belly * Math.max(0, f.z) * 0.3, p.z - belly * f.y);
      uv.push(i / nu, 1 - j / nv);
      if (i < nu && j < nv) idx.push(j * (nu + 1) + i, (j + 1) * (nu + 1) + i, (j + 1) * (nu + 1) + i + 1, j * (nu + 1) + i, (j + 1) * (nu + 1) + i + 1, j * (nu + 1) + i + 1);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  return geo;
}

/* ------------------------------- the den ------------------------------- */

/**
 * The Primeval Basin. A map of its own, far from the overworld: a fern-choked gorge winds north under fossil ribs,
 * past raptor nests, to a flooded basin under the open sky where a waterfall comes down the far wall.
 */
export function buildSobekarDen(world) {
  const { open, hall, floor, wet } = planSobekarDen();
  const H = new Float32Array(W * D);
  const hx = V.hall.x - OX;
  const hz = V.hall.z - OZ;
  const plx = V.pool.x - OX;
  const plz = V.pool.z - OZ;
  for (let z = 0; z < D; z++) {
    for (let x = 0; x < W; x++) {
      const i = z * W + x;
      const n = noise(x, z, 292);
      let h = FLOOR + n * 0.06;
      // The basin's bed lies a little lower toward the pool.
      if (hall[i]) h = FLOOR + n * 0.04 - Math.max(0, 1 - (Math.hypot(x + 0.5 - plx, z + 0.5 - plz) - V.pool.r) / 10) * 0.06;
      if (!open[i]) {
        const cd = Math.hypot(x + 0.5 - hx, z + 0.5 - hz);
        const beyond = cd - V.hall.r;
        const pd = Math.hypot(x + 0.5 - plx, z + 0.5 - plz);
        if (pd < V.pool.r) {
          // The plunge pool: its bed drops away under the falls.
          h = FLOOR - 1.4 - (1 - pd / V.pool.r) * 1.6;
        } else {
          h = WALL + n * 0.9 + vnoise(x * 0.3, z * 0.3, 297) * 1.6;
          // Round the basin the sinkhole's walls climb in broken steps to the jungle floor far above.
          if (cd < V.hall.r) h = 13 + n * 1.2;
          else if (z < hz + V.hall.r + 6 && beyond < 16) h = (beyond < 2 ? 8.5 : beyond < 5 ? 12 : beyond < 9 ? 15.5 : 18) + vnoise(x * 0.3, z * 0.3, 298) * 1.4;
        }
      }
      H[i] = h;
    }
  }
  const group = new THREE.Group();
  group.name = 'sobekar-den';
  group.visible = false;

  const sample = (x, z) => {
    const lx = Math.floor(x - OX);
    const lz = Math.floor(z - OZ);
    if (lx < 0 || lz < 0 || lx >= W || lz >= D) return WALL;
    return H[lz * W + lx];
  };
  const cellOpen = (lx, lz) => lx >= 0 && lz >= 0 && lx < W && lz < D && open[lz * W + lx] === 1;
  const wetCell = (lx, lz) => lx >= 0 && lz >= 0 && lx < W && lz < D && wet[lz * W + lx] === 1;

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
    return g;
  };

  const lights = [];
  const jm = world.models?.jungle || {};
  const some = (list, k) => (list && list.length ? list[k % list.length] : null);

  /* ------------------------------ fossil ribs over the gorge ------------------------------ */
  // A pair of fossil ribs spans the gorge every dozen strides or so, set square across it (spaced out so the follow
  // camera is seldom behind one; the one over the hunter steps aside, see update).
  const arches = [buildRibArch(1), buildRibArch(2)];
  let archN = 0;
  const archGroups = [];
  const archSight = [];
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
      const g = add(arches[archN % 2], OX + lx, FLOOR - 0.3, OZ + lz, along, 1);
      g.name = 'sobekar-rib-arch';
      archGroups.push(g);
      archSight.push({ g, line: archLine(g) });
      // The ribs' feet stand just inside the walls of the gorge.
      const nx = Math.cos(along);
      const nz = -Math.sin(along);
      for (const sd of [-1, 1]) world.circle(OX + lx + nx * sd * 5.4, OZ + lz + nz * sd * 5.4, 0.7);
      if (archN % 2 === 1) lights.push({ x: OX + lx, y: FLOOR + 5.5, z: OZ + lz, color: 0xbfe89a });
      archN++;
    }
  }

  /* --------------------------- fern, cycads, amber and bones --------------------------- */
  // Fern and broad leaves crowd the foot of every wall; cycads and horsetails stand among them, amber breaks out of
  // the stone here and there and old bones lie drifted against it.
  const cycads = [1, 2, 3].map((s) => buildCycad(s));
  const horsetails = [1, 2, 3].map((s) => buildHorsetails(s));
  const ambers = [1, 2, 3].map((s) => buildAmber(s));
  const bonePiles = [1, 2].map((s) => buildBonePile(s));
  const rocks = [1, 2, 3].map((s) => buildBasinRock(s));
  let fernN = 0;
  let cycadN = 0;
  let amberN = 0;
  let boneN = 0;
  let tailN = 0;
  for (let z = 3; z < D - 3; z++) {
    for (let x = 3; x < W - 3; x++) {
      const i = z * W + x;
      if (!open[i]) continue;
      const edge = !open[i - 1] || !open[i + 1] || !open[i - W] || !open[i + W];
      if (!edge) continue;
      const n = noise(x, z, 299);
      const wx = OX + x + 0.5;
      const wz = OZ + z + 0.5;
      if (entryHall(x, z) && z > D - 8) continue;
      // Not round the plunge pool: the falls and their spray stand there.
      if (Math.hypot(x + 0.5 - plx, z + 0.5 - plz) < V.pool.r + 2.5) continue;
      if (n < 0.045 && cycadN < 30) {
        add(cycads[cycadN % 3], wx, sample(wx, wz) - 0.05, wz, n * 90 + x, 1 + (cycadN % 3) * 0.14);
        world.circle(wx, wz, 0.75);
        cycadN++;
      } else if (n > 0.955 && amberN < 26) {
        add(ambers[amberN % 3], wx, sample(wx, wz) - 0.1, wz, n * 60, 1 + (amberN % 2) * 0.35);
        world.circle(wx, wz, 0.9);
        if (amberN % 2 === 0) lights.push({ x: wx, y: FLOOR + 1.6, z: wz, color: 0xffb040 });
        amberN++;
      } else if (n > 0.9 && n < 0.925 && boneN < 14 && !hall[i]) {
        add(bonePiles[boneN % 2], wx, sample(wx, wz), wz, n * 300, 1);
        world.circle(wx, wz, 1.3);
        boneN++;
      } else if (n > 0.6 && n < 0.67 && tailN < 44) {
        add(horsetails[tailN % 3], wx, sample(wx, wz) - 0.05, wz, n * 50, 1 + (tailN % 3) * 0.2);
        tailN++;
      } else if (n < 0.56 && fernN < 230 && (x + z) % 2 === 0) {
        const list = fernN % 5 === 0 ? jm.bigLeaves : fernN % 5 === 3 ? (jm.heliconia || jm.tropBush) : jm.ferns || world.models?.ferns;
        const parts = some(list, fernN);
        if (parts) add(parts, wx, sample(wx, wz) - 0.05, wz, n * 70, 0.9 + (fernN % 4) * 0.18);
        fernN++;
      }
    }
  }
  // Curtains of vine down the gorge walls, a pace back from the open ground.
  if (jm.vineCurtain?.length) {
    let vines = 0;
    for (let z = 4; z < D - 4 && vines < 46; z += 3) {
      for (let x = 4; x < W - 4 && vines < 46; x += 2) {
        const i = z * W + x;
        if (open[i] || !(open[i - 1] || open[i + 1] || open[i - W] || open[i + W])) continue;
        if (noise(x, z, 300) > 0.4) continue;
        const face = open[i - 1] ? -Math.PI / 2 : open[i + 1] ? Math.PI / 2 : open[i - W] ? Math.PI : 0;
        add(jm.vineCurtain[vines % jm.vineCurtain.length], OX + x + 0.5 + Math.sin(face) * 0.55, FLOOR + 3.2 + (vines % 3) * 0.5, OZ + z + 0.5 + Math.cos(face) * 0.55, face, 1.1);
        vines++;
      }
    }
  }

  /* ------------------------------ the nesting grounds ------------------------------ */
  const nests = [1, 2, 3].map((s) => buildNest(s));
  const skulls = [buildHornSkull(1), buildHornSkull(2)];
  V.hollows.forEach(([px, pz, pr], h) => {
    // Nests in a loose ring, the biggest in the middle; a horned skull lies against the wall.
    add(nests[h % 3], OX + px, FLOOR, OZ + pz, h, 1.25);
    world.circle(OX + px, OZ + pz, 2.2);
    for (let k = 0; k < 5; k++) {
      const a = k * 1.257 + px * 0.2 + 0.6;
      const lx = Math.floor(px + Math.cos(a) * (pr - 2.2));
      const lz = Math.floor(pz + Math.sin(a) * (pr - 2.2));
      if (!cellOpen(lx, lz)) continue;
      const x = OX + lx + 0.5;
      const z = OZ + lz + 0.5;
      if (k === 1) {
        const g = add(skulls[h % 2], x, sample(x, z) - 0.2, z, -a + Math.PI / 2, 1);
        g.name = 'sobekar-horn-skull';
        world.circle(x, z, 2.4);
      } else if (k === 3) {
        add(ambers[(h + k) % 3], x, sample(x, z) - 0.1, z, a, 1.5);
        world.circle(x, z, 1);
        lights.push({ x, y: FLOOR + 1.8, z, color: 0xffb040 });
      } else {
        add(nests[(h + k) % 3], x, sample(x, z), z, a, 0.9);
        world.circle(x, z, 1.5);
      }
    }
    lights.push({ x: OX + px, y: FLOOR + 3.4, z: OZ + pz, color: 0xd8f0a8 });
  });

  /* ------------------------------ the flooded basin ------------------------------ */
  // One sheet over every wet cell; it deepens to green over the plunge pool and foams where it laps rock.
  const waterMat = basinWaterMaterial();
  {
    const pos = [];
    const edge = [];
    const deep = [];
    const thin = [];
    const idx = [];
    // How far a corner lies from the nearest cell that `is` holds for, up to `most` metres.
    const farFrom = (x, z, most, is) => {
      let best = most;
      for (let dz = -most - 1; dz <= most; dz++) for (let dx = -most - 1; dx <= most; dx++) if (is(x + dx, z + dz)) best = Math.min(best, Math.hypot(Math.max(dx, -dx - 1, 0), Math.max(dz, -dz - 1, 0)));
      return best;
    };
    const dryCell = (x, z) => cellOpen(x, z) && !wetCell(x, z);
    for (let z = 0; z < D; z++) {
      for (let x = 0; x < W; x++) {
        // (And a cell in under the walls, whose feet are not square.)
        if (!wetCell(x, z) && (dryCell(x, z) || ![-1, 0, 1].some((j) => [-1, 0, 1].some((i) => wetCell(x + i, z + j))))) continue;
        const base = pos.length / 3;
        for (const [cx, cz] of [[x, z], [x, z + 1], [x + 1, z + 1], [x + 1, z]]) {
          pos.push(OX + cx, WATER, OZ + cz);
          edge.push(farFrom(cx, cz, 3, (i, j) => !wetCell(i, j)) / 3);
          deep.push(Math.max(0, Math.min(1, 1 - (Math.hypot(cx - plx, cz - plz) - V.pool.r * 0.6) / 7)));
          thin.push(farFrom(cx, cz, 3, dryCell) / 3);
        }
        idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('aEdge', new THREE.Float32BufferAttribute(edge, 1));
    geo.setAttribute('aDeep', new THREE.Float32BufferAttribute(deep, 1));
    geo.setAttribute('aThin', new THREE.Float32BufferAttribute(thin, 1));
    geo.setIndex(new THREE.Uint32BufferAttribute(idx, 1));
    geo.computeBoundingSphere();
    const water = new THREE.Mesh(geo, waterMat);
    water.name = 'sobekar-water';
    water.renderOrder = 3;
    group.add(water);
  }
  // The falls: a stream that comes over the far wall, breaks on a shelf and goes on down into the plunge pool; a thinner one
  // off the rock at either side. Each is a ribbon laid over points [z, y, half width] at x, bellied out toward the hunter.
  const fallsMat = fallsMaterial();
  const cz = OZ - V.falls.z;
  for (const [x, run] of [
    [V.falls.x, [[0.2, LIP + 0.2, 2.2], [2.9, LIP + 0.16, 2.4], [3.75, LIP + 0.02, 2.5], [4.2, LIP - 0.6, 2.5], [4.45, LIP - 1.8, 2.5], [4.62, SHELF + 0.5, 2.55], [5.0, SHELF + 0.2, 2.5], [6.0, SHELF + 0.16, 2.2], [6.55, SHELF - 0.05, 2.12], [6.95, SHELF - 0.9, 2.15], [7.2, SHELF - 2.8, 2.25], [7.4, SHELF - 5.2, 2.4], [7.55, WATER - 0.05, 2.6]]],
    [V.falls.x - 4.5, [[6.7, 14.35, 0.5], [7.9, 14.25, 0.55], [8.45, 13.8, 0.55], [8.68, 12.4, 0.5], [8.78, 9.5, 0.55], [8.84, 6, 0.65], [8.9, WATER - 0.05, 0.8]]],
    [V.falls.x + 5.6, [[6.8, 14.2, 0.4], [7.9, 14.05, 0.42], [8.42, 13.6, 0.42], [8.64, 12.2, 0.4], [8.74, 9.5, 0.45], [8.8, 6, 0.55], [8.86, WATER - 0.05, 0.7]]],
  ]) {
    const sheet = new THREE.Mesh(fallRibbon(run), fallsMat);
    sheet.position.set(x, 0, V.falls.z + cz);
    sheet.name = 'sobekar-falls';
    sheet.renderOrder = 4;
    group.add(sheet);
  }
  lights.push({ x: V.falls.x, y: FLOOR + 5, z: V.falls.z + 4, color: 0xbff4ff });
  lights.push({ x: V.pool.x, y: FLOOR + 1.5, z: V.pool.z + 3, color: 0x8ae8e0 });

  // The great ribs that stand out of the floor, each leaning in toward the middle.
  const ribs = [buildGreatRib(1), buildGreatRib(2)];
  V.posts.forEach(([lx, lz, pr], k) => {
    const toMid = Math.atan2(hz - lz, hx - lx);
    const g = add(ribs[k % 2], OX + lx, FLOOR - 0.4, OZ + lz, -toMid, 1);
    g.name = 'sobekar-great-rib';
    world.circle(OX + lx, OZ + lz, pr + 0.5);
    lights.push({ x: OX + lx + Math.cos(toMid) * 3, y: FLOOR + 3, z: OZ + lz + Math.sin(toMid) * 3, color: 0xcfe8b0 });
  });
  // Cycads, horsetails and boulders round the rim, standing in the shallows; lotus out on the water.
  for (let k = 0; k < 22; k++) {
    const a = (k / 22) * Math.PI * 2 + 0.11;
    const s = Math.atan2(Math.sin(a), Math.cos(a));
    // Not across the mouth of the gorge (south), nor in front of the falls (north).
    if (Math.abs(s - Math.PI / 2) < 0.38 || Math.abs(s + Math.PI / 2) < 0.5) continue;
    const rr = V.hall.r - 2.4 - (k % 3) * 0.6;
    const x = V.hall.x + Math.cos(a) * rr;
    const z = V.hall.z + Math.sin(a) * rr;
    if (!cellOpen(Math.floor(x - OX), Math.floor(z - OZ))) continue;
    const kind = k % 4;
    if (kind === 0) add(rocks[k % 3], x, FLOOR - 0.1, z, a * 3, 1.3 + (k % 3) * 0.3);
    else if (kind === 2) add(cycads[k % 3], x, FLOOR, z, a * 5, 1.5);
    else add(horsetails[k % 3], x, FLOOR - 0.1, z, a * 2, 1.5);
    world.circle(x, z, kind === 0 ? 1.7 : 0.8);
  }
  if (jm.lotus?.length) {
    for (let k = 0; k < 26; k++) {
      const a = hash3(k, 1, 2, 301) * Math.PI * 2;
      const rr = 8 + hash3(k, 3, 4, 302) * (V.hall.r - 12);
      const x = V.hall.x + Math.cos(a) * rr;
      const z = V.hall.z + Math.sin(a) * rr;
      if (!cellOpen(Math.floor(x - OX), Math.floor(z - OZ))) continue;
      add(jm.lotus[k % jm.lotus.length], x, WATER + 0.01, z, a * 4, 0.9 + (k % 3) * 0.25);
    }
  }
  // A horned skull and a drift of bones on the basin's rim, either side of the way in.
  for (const [sd, k] of [[-1, 0], [1, 1]]) {
    const x = V.hall.x + sd * 15;
    const z = V.hall.z + V.hall.r - 9;
    if (!cellOpen(Math.floor(x - OX), Math.floor(z - OZ))) continue;
    add(skulls[k], x, FLOOR - 0.35, z, sd > 0 ? Math.PI * 0.75 : Math.PI * 0.25, 1.25).name = 'sobekar-horn-skull';
    world.circle(x, z, 2.8);
  }

  // The way out is a rune gate across the entry hall. Walk into its opening to leave.
  const gateX = V.gate.x;
  const gateZ = V.gate.z;
  placeRuneGate(world, { name: 'sobekar-den-gate', parent: group, x: gateX, z: gateZ, y: FLOOR, yaw: Math.PI, collide: false });
  for (const lx of [-3.3, 3.3]) world.circle(gateX + lx, gateZ, 0.9);
  lights.push({ x: gateX, y: FLOOR + 2.5, z: gateZ - 4, color: 0xd8ffd0 });

  /* ------------------------------ shafts of light ------------------------------ */
  // Daylight falls green and gold through the canopy far overhead onto the water.
  const shaftMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    fog: false,
    uniforms: { uTime: { value: 0 } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      varying vec2 vUv; uniform float uTime;
      void main(){
        float ray = 0.55 + 0.45 * sin(vUv.x * 34.0 + sin(uTime * 0.25 + vUv.x * 8.0) * 2.2);
        float a = smoothstep(0.0, 0.3, vUv.y) * (1.0 - vUv.y * 0.4) * ray * 0.085;
        gl_FragColor = vec4(vec3(0.82, 1.0, 0.62) * a, a);
      }`,
  });
  for (const [dx, dz, r0, r1] of [[0, 0, 5, 9], [-14, 9, 2.2, 4], [13, 11, 2.6, 4.4], [10, -13, 2, 3.4], [-11, -10, 2.4, 4]]) {
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, 26, 20, 1, true), shaftMat);
    shaft.position.set(V.hall.x + dx, FLOOR + 13, V.hall.z + dz);
    shaft.rotation.z = 0.09;
    shaft.name = 'sobekar-light-shaft';
    shaft.renderOrder = 5;
    group.add(shaft);
    lights.push({ x: V.hall.x + dx, y: FLOOR + 6, z: V.hall.z + dz, color: 0xe8ffc0 });
  }

  /* ------------------------------ the land ------------------------------ */
  // The amber lays its gold on the ground round it, the open sky its paler light.
  const lamps = lights.map((l) => ({ x: l.x, z: l.z, c: new THREE.Color(l.color), k: l.color === 0xffb040 ? 1 : 0.3, r2: l.color === 0xffb040 ? 42 : 90 }));
  const lampAt = (wx, wz) => {
    const sum = [0, 0, 0];
    for (const l of lamps) {
      const d2 = (wx - l.x) ** 2 + (wz - l.z) ** 2;
      if (d2 >= l.r2) continue;
      const w = (1 - d2 / l.r2) ** 2 * l.k;
      sum[0] += l.c.r * w;
      sum[1] += l.c.g * w;
      sum[2] += l.c.b * w;
    }
    return sum;
  };
  // Drawn a little otherwise than the game is told: the great ribs stand in the basin's own bed, and the stream over the far wall
  // has cut itself a channel.
  const drawn = H.slice();
  for (const [qx, qz, qr] of V.posts) for (let z = Math.floor(qz - qr) - 1; z <= qz + qr + 1; z++) for (let x = Math.floor(qx - qr) - 1; x <= qx + qr + 1; x++) if (!open[z * W + x]) drawn[z * W + x] = FLOOR;
  for (let x = 42; x < 48; x++) for (let z = 0; z < 6; z++) drawn[z * W + x] = z < 4 ? LIP : SHELF;
  const land = buildGorgeLand({ H: drawn, open, hall, floor, wet, lampAt });
  for (const m of land.meshes) group.add(m);

  /* ------------------------------- particles ------------------------------- */
  // Dragonflies and fireflies down the gorge, leaves drifting down into the basin, and spray off the foot of the falls.
  const BITS = 320;
  const openCells = [];
  const hallCells = [];
  for (let i = 0; i < W * D; i++) {
    if (!open[i]) continue;
    openCells.push(i);
    if (hall[i]) hallCells.push(i);
  }
  const pos = new Float32Array(BITS * 3);
  const col = new Float32Array(BITS * 3);
  const size = new Float32Array(BITS);
  const life = new Float32Array(BITS);
  const state = Array.from({ length: BITS }, () => ({}));
  // The bits run on World 1's clock with fixed dice (ClockBits), so every hunter in here sees the same ones.
  const clock = new ClockBits(BITS, 0x50be);
  const R = clock.r;
  const respawn = (k) => {
    const s = state[k];
    s.kind = k % 4;
    if (s.kind === 0) {
      // Spray: thrown up and out from the foot of the falls.
      const a = R() * Math.PI;
      s.x = V.falls.x + (R() - 0.5) * 7;
      s.z = V.falls.z + 1.6 + R() * 1.2;
      s.y = WATER + 0.2;
      s.vx = Math.cos(a) * 1.6;
      s.vz = 0.6 + Math.sin(a) * 1.8;
      s.vy = 1.6 + R() * 2.4;
      s.max = 0.9 + R() * 0.9;
    } else if (s.kind === 1) {
      // A leaf turning as it comes down into the basin.
      const i = hallCells[Math.floor(R() * hallCells.length)];
      s.x = OX + (i % W) + R();
      s.z = OZ + Math.floor(i / W) + R();
      s.y = FLOOR + 9 + R() * 7;
      s.vx = 0;
      s.vz = 0;
      s.vy = -0.9 - R() * 0.6;
      s.max = 8 + R() * 5;
    } else {
      // A dragonfly or a firefly, low over the ground.
      const i = openCells[Math.floor(R() * openCells.length)];
      s.x = OX + (i % W) + R();
      s.z = OZ + Math.floor(i / W) + R();
      s.y = FLOOR + 0.6 + R() * 2.6;
      s.vx = 0;
      s.vz = 0;
      s.vy = 0;
      s.max = 4 + R() * 5;
    }
  };
  for (let k = 0; k < BITS; k++) {
    const F = clock.fixed(k);
    const kind = k % 4;
    col.set(kind === 0 ? [0.9, 1.0, 1.0] : kind === 1 ? [0.5, 0.8, 0.28] : kind === 2 ? [0.3, 0.95, 0.85] : [0.95, 1.0, 0.5], k * 3);
    size[k] = kind === 0 ? 0.08 + F() * 0.08 : kind === 1 ? 0.1 + F() * 0.06 : 0.06 + F() * 0.05;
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

  const minimap = paintBasinMap(open, hall, floor, wet);
  let rage = 0;

  return {
    kind: 'sobekar',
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
    /** Where a hunter is when they come back out, for the area banner. */
    area: 'Southmead',
    areaBanner: ['Noreldin', 'Southmead Jungle'],
    hint: `The Primeval Basin — the lair of Sobekar, the River King, at the bottom of a sinkhole in the jungle. For hunters of level ${V.level} and up. Walk into the gate to enter.`,
    enterNote: 'Sickleclaw Raptors guard their nests along the gorge. Sobekar, the River King, lies in the flooded basin. Mind his tail: it sweeps all the way round.',
    /** What stands where: the raptors down the gorge, then Sobekar in the basin. */
    posts: [
      ...V.guards.map(([x, z]) => ({ type: 'sickleraptor', x, z, delay: 30 })),
      { type: 'sobekar', x: V.nest.x, z: V.nest.z, delay: 120 },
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
      return open[lz * W + lx] === 1;
    },
    /** True over the basin's water (for splashes). */
    wet(x, z) {
      return wetCell(Math.floor(x - OX), Math.floor(z - OZ));
    },
    waterY: WATER,
    /** Tints the water toward fire while Sobekar's sail burns (0..1). */
    setRage(k) {
      rage = Math.max(0, Math.min(1, k));
    },
    /**
     * Moves the water, the falls and the drifting bits. Called every frame while the basin is on screen. `at` is the
     * hunter: the fossil ribs over them (and the next back, where the follow camera looks down through them) step aside.
     */
    update(dt, at = null, game = null) {
      if (!group.visible) return;
      if (at) for (const a of archGroups) a.visible = Math.hypot(a.position.x - at.x, a.position.z - at.z) > 9;
      // And one that stands between the camera and the hunter further off.
      if (at && game?.camera) stepAside(archSight, game.camera.position, at, 3.6);
      const T = worldSeconds();
      // The shaders get the shared clock wrapped to an hour: a float cannot hold the whole of it and still move.
      const ST = T % 3600;
      shaftMat.uniforms.uTime.value = ST;
      waterMat.uniforms.uTime.value = ST;
      land.time.value = ST;
      fallsMat.uniforms.uTime.value = ST;
      waterMat.uniforms.uRage.value += (rage - waterMat.uniforms.uRage.value) * Math.min(1, dt * 3);
      const move = (s, dt) => {
        s.age += dt;
        if (s.kind === 0) {
          s.vy -= 6 * dt;
          s.x += s.vx * dt;
          s.y += s.vy * dt;
          s.z += s.vz * dt;
        } else if (s.kind === 1) {
          s.x += Math.sin(s.age * 1.3 + s.phase) * 0.9 * dt;
          s.z += Math.cos(s.age * 1.1 + s.phase) * 0.9 * dt;
          s.y += s.vy * dt;
        } else {
          // Dragonflies dart and hang; fireflies wander.
          const dart = s.kind === 2 ? 2.4 : 0.5;
          s.x += Math.sin(s.age * (s.kind === 2 ? 3.1 : 1.1) + s.phase) * dart * dt;
          s.z += Math.cos(s.age * (s.kind === 2 ? 2.3 : 0.9) + s.phase * 1.7) * dart * dt;
          s.y += Math.sin(s.age * 1.9 + s.phase) * 0.25 * dt;
        }
      };
      for (let k = 0; k < BITS; k++) {
        const s = state[k];
        clock.tick(k, s, T, respawn, move);
        if (s.y < FLOOR) s.gone = true;
        pos[k * 3] = s.x;
        pos[k * 3 + 1] = s.y;
        pos[k * 3 + 2] = s.z;
        const fade = Math.sin(Math.min(1, s.age / s.max) * Math.PI);
        life[k] = s.kind === 0 ? fade * 0.6 : s.kind === 1 ? fade * 0.5 : s.kind === 2 ? fade * 0.55 : fade * (0.35 + 0.65 * Math.max(0, Math.sin(s.age * 5 + s.phase * 3)));
        if (s.gone) life[k] = 0;
      }
      geo.attributes.position.needsUpdate = true;
      geo.attributes.aLife.needsUpdate = true;
    },
  };
}

function paintBasinMap(open, hall, floor, wet) {
  const c = document.createElement('canvas');
  c.width = W;
  c.height = D;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(W, D);
  for (let i = 0; i < W * D; i++) {
    const rgb = wet[i] && !open[i] ? [20, 78, 92] : hall[i] ? [62, 140, 128] : floor[i] ? [170, 150, 104] : open[i] ? [70, 104, 58] : [30, 34, 24];
    img.data[i * 4] = rgb[0];
    img.data[i * 4 + 1] = rgb[1];
    img.data[i * 4 + 2] = rgb[2];
    img.data[i * 4 + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  ctx.fillStyle = '#eafcff';
  ctx.fillRect(V.falls.x - OX - 4, V.falls.z - OZ - 1, 8, 2);
  ctx.fillStyle = '#ffd27a';
  ctx.fillRect(V.nest.x - OX - 2, V.nest.z - OZ - 2, 4, 4);
  return c;
}

/* ------------------------------- the gate in the Southmead jungle ------------------------------- */

/**
 * The rune gate in the Southmead jungle and its dressing: two great fossil ribs standing behind it like tusks, a
 * horned skull half buried beside it, amber breaking the ground and a raptor nest with a clutch of eggs at its foot.
 */
export function placeBasinGate(world) {
  const g = V.outer.gate;
  placeRuneGate(world, { name: 'basin-gate', x: g.x, z: g.z, yaw: g.yaw });
  const side = (d, f) => [g.x + Math.cos(g.yaw) * d + Math.sin(g.yaw) * f, g.z - Math.sin(g.yaw) * d + Math.cos(g.yaw) * f];
  const put = (parts, d, f, rot, scale, r) => {
    const [x, z] = side(d, f);
    world.putAt(parts, x, z, rot, scale);
    if (r) world.circle(x, z, r);
    markGateDressing(world, x, z);
    return [x, z];
  };
  const ribs = [buildGreatRib(1), buildGreatRib(2)];
  // The ribs stand behind the arch, one either side, leaning in over it.
  put(ribs[0], -5.4, -3.4, -g.yaw + Math.PI, 0.62, 1.2);
  put(ribs[1], 5.4, -3.4, -g.yaw, 0.62, 1.2);
  put(buildHornSkull(1), -7.5, 1.5, g.yaw + 0.7, 0.95, 2.4);
  const ambers = [1, 2, 3].map((s) => buildAmber(s));
  for (let i = 0; i < 5; i++) {
    const a = (i - 2) * 0.62;
    const [x, z] = put(ambers[i % 3], Math.sin(a) * 6.6 + (i === 2 ? 0 : 0), -4.2 - Math.cos(a) * 1.8, a * 3, 1.3 + (i % 2) * 0.5, 0.5);
    if (i % 2 === 0) world.lightSpots.push({ x, y: world.heightAt(x, z) + 1.4, z, color: 0xffb040 });
  }
  put(buildNest(2), 6.2, 2.4, 0.4, 1, 1.6);
  put(buildCycad(2), 8.6, -1, 1.2, 1.2, 0.7);
  put(buildCycad(1), -9.4, -2.6, 0.3, 1.1, 0.7);
  put(buildBonePile(1), 4.2, -4.6, g.yaw, 1, 1.2);
  world.lightSpots.push({ x: g.x + Math.sin(g.yaw) * 2, y: world.heightAt(g.x, g.z) + 2.4, z: g.z + Math.cos(g.yaw) * 2, color: 0xbff4d0 });
}
