import { addWoodFire } from './woodFire.js';
import * as THREE from 'three';
import { ClockBits, seedHash, spotSeed } from './ambientClock.js';
import { worldSeconds } from './worldClock.js';
import { placeRuneGate } from './runeGate.js';
import { hungStone, jambStone } from './coveMouth.js';
import { markGateDressing } from './gateClearing.js';
import { lampField } from './denCraft.js';
import { buildTent } from './models.js';
import { noise, vnoise, segDist } from './volcanoDen.js';
import { buildCoveLand, buildCoveWater } from './coveLand.js';
import { buildGibbet, buildHammock, buildMessTable, buildPowderKegs, buildWardFrame, wardEyes } from './coveProps.js';
import { CASTLE_Y, DECK_Y, RAIL_LAMPS, SHIP, Z_CASTLE, Z_STERN, buildBrokenBow, buildFallenMast, buildGoldHeap, buildMizzen, buildRampSheet, buildRampWedge, buildSovereignTide } from './coveShip.js';
import { PIRATE_COVE as V, planPirateCove, pirateCoveFloorAt, coveGrottoShape, coveCrew, coveGuardId, coveWardDepth, coveWardSide, coveWardStep } from '../data/pirateCove.js';

export { buildBrokenBow, buildFallenMast, buildGoldHeap, buildMizzen, buildSovereignTide };

const W = V.w;
const D = V.d;
const OX = V.ox;
const OZ = V.oz;
const FLOOR = V.floor;
const WALL = V.wall;
const pick = (arr, n) => (arr && arr.length ? arr[n % arr.length] : null);
const CX = (V.deck.x0 + V.deck.x1) / 2;
/** Where the mizzen stands on the sterncastle (local cells). */
const MIZZEN = { x: CX, z: 15.5 };

/** Local cells on the wreck or within two cells of it (or its ramp): the instance's own decor keeps off them. */
function nearWreck(lx, lz) {
  return (lx >= V.deck.x0 - 3 && lx < V.deck.x1 + 3 && lz >= V.castle.z0 - 2 && lz < V.deck.z1 + 3) || (lx >= V.ramp.x0 - 3 && lx < V.ramp.x1 + 3 && lz >= V.ramp.z0 && lz < V.ramp.z1 + 2);
}

/**
 * Blacktide Cove. A map of its own, far from the overworld: a tunnel of wet black rock under Blacktide Rock winds
 * north past three smugglers' camps to a sand beach on a great flooded grotto, where the Sovereign Tide lies
 * wrecked in the shallows. The Pirate King holds her deck.
 */
export function buildPirateCove(world) {
  const { open, grotto, wet, deck, ramp, hull } = planPirateCove();
  const H = new Float32Array(W * D);
  const postAt = (x, z) => {
    for (let k = 0; k < V.posts.length; k++) {
      const [px, pz, pr] = V.posts[k];
      const d = Math.hypot(x + 0.5 - px, z + 0.5 - pz);
      if (d < pr) return { k, t: 1 - d / pr };
    }
    return null;
  };
  for (let z = 0; z < D; z++) {
    for (let x = 0; x < W; x++) {
      const i = z * W + x;
      let h = wet[i] || hull[i] || ramp[i] ? V.shallows : FLOOR;
      if (!open[i] && !hull[i]) {
        const beyond = Math.max(0, coveGrottoShape(x + 0.5, z + 0.5) - 1);
        h = WALL + vnoise(x * 0.17, z * 0.17, 97) * 2.4;
        // Round the grotto the cavern wall climbs high in shelves of black rock.
        if (z < V.grotto.cz + V.grotto.rz + 4 && beyond < 0.9) h = (beyond < 0.1 ? 10 : beyond < 0.32 ? 14 : 18) + vnoise(x * 0.19, z * 0.19, 98) * 2;
        const post = postAt(x, z);
        // Sea stacks standing out of the shallows; the bow and the fallen mast lie on low rock of their own.
        if (post) h = post.k >= 6 ? V.shallows : V.water + 0.6 + post.t * (3.2 + (post.k % 3) * 1.3);
        else if (ramp[i - 1] || ramp[i + 1]) h = V.shallows - 0.2;
      }
      H[i] = h;
    }
  }
  const group = new THREE.Group();
  group.name = 'pirate-cove';
  group.visible = false;

  const cell = (x, z) => {
    const lx = Math.floor(x - OX);
    const lz = Math.floor(z - OZ);
    return lx < 0 || lz < 0 || lx >= W || lz >= D ? -1 : lz * W + lx;
  };
  /** The ground under (x, z): the floor the World 1 server walks its pirates on, and the rock and timber round it. */
  const sample = (x, z) => {
    const i = cell(x, z);
    if (i < 0) return WALL;
    const f = pirateCoveFloorAt(x, z);
    if (f !== null) return f;
    if (hull[i]) return z - OZ < Z_CASTLE ? CASTLE_Y : DECK_Y;
    return H[i];
  };
  const cellOpen = (lx, lz) => lx >= 0 && lz >= 0 && lx < W && lz < D && open[lz * W + lx] === 1;
  /** Open all round, so a prop of radius `r` stands clear of the walls. */
  const roomy = (lx, lz, r) => {
    for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) if (!cellOpen(Math.floor(lx + dx), Math.floor(lz + dz))) return false;
    return true;
  };

  const add = (parts, x, y, z, rot = 0, scale = 1) => {
    const g = new THREE.Group();
    for (const p of parts || []) {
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
  const m = world.models;
  const JM = m.jungle || {};

  const time = { value: 0 };

  /* ------------------------------ the Sovereign Tide ------------------------------ */
  const ship = add(buildSovereignTide(), OX + SHIP.x0, SHIP.y0, OZ + SHIP.z0);
  ship.name = 'pirate-cove-wreck';
  const mizzen = add(buildMizzen(), OX + MIZZEN.x, CASTLE_Y, OZ + MIZZEN.z);
  mizzen.name = 'pirate-cove-mizzen';
  add(buildRampWedge(), OX + V.ramp.x0 - 1, SHIP.y0, OZ + V.ramp.z0);
  const sheet = add(buildRampSheet(), OX + (V.ramp.x0 + V.ramp.x1) / 2, DECK_Y, OZ + V.ramp.z0);
  sheet.rotation.x = Math.atan2(DECK_Y - V.shallows, V.ramp.z1 - V.ramp.z0);
  sheet.name = 'pirate-cove-ramp';
  // Her bow lies on its side to the south-east; the mainmast's top came down on the beach to the south-west.
  {
    const [bx, bz] = V.posts[6];
    const bow = add(buildBrokenBow(), OX + bx, V.shallows - 0.2, OZ + bz, 2.2, 0.82);
    bow.rotation.order = 'YXZ';
    bow.rotation.z = 0.5;
    bow.name = 'pirate-cove-bow';
    const [mx, mz] = V.posts[7];
    add(buildFallenMast(), OX + mx, V.shallows + 0.1, OZ + mz, 0.5, 1).name = 'pirate-cove-mast';
  }
  // Gold: heaped on the sterncastle either side of the helm, and spilled in the shallows by the ramp.
  const heaps = [1, 2, 3].map((s) => buildGoldHeap(s * 7));
  const chest = pick(JM.treasureChest, 0);
  for (const [lx, lz, s, k] of [[39.5, 19.6, 1.3, 0], [50.5, 19.4, 1.5, 1], [45, 13, 1.2, 2]]) {
    add(heaps[k], OX + lx, CASTLE_Y, OZ + lz, k * 1.3, s);
    lights.push({ x: OX + lx, y: CASTLE_Y + 1.4, z: OZ + lz + 1.2, color: 0xffd23f });
  }
  if (chest) add(chest, OX + 42.2, CASTLE_Y, OZ + 20.2, 0, 1.1);
  for (const [lx, lz, s, k] of [[36.8, 51.4, 1.5, 1], [53.4, 50.6, 1.3, 2], [32.6, 37.5, 1.6, 0]]) {
    add(heaps[k], OX + lx, V.shallows - 0.1, OZ + lz, k * 2.1, s);
    world.circle(OX + lx, OZ + lz, 1.05 * s);
    lights.push({ x: OX + lx, y: V.water + 1.2, z: OZ + lz, color: 0xffd23f });
  }
  // Lanterns: either side of the cabin doors, along the rails, and on the taffrail.
  for (const s of [-1, 1]) {
    lights.push({ x: OX + CX + s * 2.4, y: DECK_Y + 2, z: OZ + Z_CASTLE + 0.8, color: 0xffb040 });
    for (const lz of [RAIL_LAMPS[0], RAIL_LAMPS[2]]) lights.push({ x: OX + CX + s * 8.8, y: DECK_Y + 2.4, z: OZ + lz, color: 0xffb040 });
  }
  lights.push({ x: OX + CX, y: DECK_Y + 2.2, z: OZ + Z_CASTLE + 3, color: 0xffc860 });
  lights.push({ x: OX + CX, y: CASTLE_Y + 2.6, z: OZ + Z_STERN + 1, color: 0xffb040 });
  // Moonlight through a hole in the roof, falling on the deck.
  const shaftMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    fog: false,
    uniforms: { uTime: time },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      varying vec2 vUv; uniform float uTime;
      void main(){
        float ray = 0.5 + 0.5 * sin(vUv.x * 30.0 + sin(uTime * 0.3 + vUv.x * 6.0) * 2.0);
        float a = smoothstep(0.0, 0.35, vUv.y) * (1.0 - vUv.y * 0.3) * ray * 0.07;
        gl_FragColor = vec4(vec3(0.7, 0.86, 1.0) * a, a);
      }`,
  });
  for (const [dx, dz, r0, r1, tilt] of [[0, 0, 4, 8, 0.12], [-6, 9, 2, 4.4, 0.2], [7, -4, 1.8, 4, 0.16]]) {
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, 26, 20, 1, true), shaftMat);
    shaft.position.set(V.nest.x + dx, DECK_Y + 13, V.nest.z + dz);
    shaft.rotation.x = tilt;
    shaft.name = 'pirate-cove-moonlight';
    shaft.renderOrder = 5;
    group.add(shaft);
  }
  lights.push({ x: V.nest.x, y: DECK_Y + 6, z: V.nest.z, color: 0x9fc8ff });
  // Torches at the foot of the ramp, and cold light on the sea stacks.
  for (const lx of [V.ramp.x0 - 2.5, V.ramp.x1 + 2.5]) {
    const x = OX + lx;
    const z = OZ + V.ramp.z1 + 1.5;
    add(pick(JM.tikiTorch, 0) || m.torch, x, V.shallows, z, 0, 1.15);
    world.circle(x, z, 0.2);
    lights.push({ x, y: V.water + 2.5, z, color: 0xffa040 });
  }
  for (let k = 0; k < 6; k++) {
    const [px, pz, pr] = V.posts[k];
    lights.push({ x: OX + px, y: V.water + 1.4, z: OZ + pz + pr + 1, color: k % 2 ? 0x46d8c0 : 0x5a9cff });
  }

  /* ------------------------------ the camps and the tunnel ------------------------------ */
  const pathDist = (lx, lz) => {
    let best = Infinity;
    for (let k = 0; k < V.path.length - 1; k++) best = Math.min(best, segDist(lx, lz, V.path[k][0], V.path[k][1], V.path[k + 1][0], V.path[k + 1][1]));
    return best;
  };
  const guardDist = (lx, lz) => Math.min(...V.guards.map(([, gx, gz]) => Math.hypot(OX + lx - gx, OZ + lz - gz)));
  const tents = [buildTent(31, 0x26262e, 0x9a1e28), buildTent(32, 0x7a1820, 0x1a1a20)];
  const kegs = [buildPowderKegs(0), buildPowderKegs(1)];
  const hammocks = [buildHammock(0), buildHammock(1)];
  const table = buildMessTable(3);
  const gibbet = buildGibbet(4);
  const bigHeaps = [buildGoldHeap(41), buildGoldHeap(53)];
  // What each cave holds, as [parts, collision radius, light, scale, light height]. The first things listed get the
  // best places round the rim; a cave takes as many as fit clear of the way through and of its crew.
  const STOCK = {
    // The Powder Store: kegs under a red lamp, guns waiting for carriages, shot and cargo.
    powder: [
      [kegs[0], 1.5, 0xff5a3a, 1, 2.6], [pick(JM.cannon, 0), 0.9, null, 1.1], [kegs[1], 1.5, null, 1], [pick(JM.cargoStack, 0), 1.3, null, 1],
      [pick(JM.lanternPost, 0), 0.3, 0xffc870, 1, 2.4], [kegs[0], 1.5, null, 0.9], [pick(JM.cannon, 1), 0.9, null, 1.1], [m.crate[0], 0.55, null, 1.2],
      [pick(JM.pirateFlag, 0), 0.3, null, 1], [kegs[1], 1.5, 0xff5a3a, 1, 2.6], [m.barrel[0], 0.5, null, 1.2], [pick(JM.ropeCoil, 0), 0.4, null, 1],
      [pick(JM.lanternPost, 1), 0.3, 0xffc870, 1, 2.4], [m.crate[1], 0.55, null, 1.2],
    ],
    // The Crew's Quarters: tents and hammocks round a cook-fire, the mess table, their sea chests.
    quarters: [
      [tents[0], 1.7, null, 1], [hammocks[0], 1.5, null, 1], [m.orcFire, 0.7, 0xff8a3a, 1.1, 1.2], [table, 1.6, 0xffc860, 1, 1.8],
      [tents[1], 1.7, null, 1], [hammocks[1], 1.5, null, 1], [pick(JM.lanternPost, 0), 0.3, 0xffc870, 1, 2.4], [m.barrel[1], 0.5, null, 1.2],
      [pick(JM.pirateFlag, 1), 0.3, null, 1], [hammocks[0], 1.5, null, 1], [pick(JM.cargoStack, 1), 1.3, null, 1], [m.orcFire, 0.7, 0xff8a3a, 1, 1.2],
      [m.crate[0], 0.55, null, 1.2], [pick(JM.lanternPost, 1), 0.3, 0xffc870, 1, 2.4],
    ],
    // The Hoard: the captain's share in heaps, strongboxes, and a gibbet for whoever last counted it wrong.
    hoard: [
      [bigHeaps[0], 1.7, 0xffd23f, 1.7, 1.6], [chest, 0.7, 0xffd23f, 1.2, 1.4], [gibbet, 0.5, null, 1], [bigHeaps[1], 1.5, 0xffd23f, 1.5, 1.5],
      [pick(JM.skullTotems, 0), 0.5, 0x46d8c0, 1, 2.2], [heaps[0], 1.1, 0xffd23f, 1.1, 1.3], [chest, 0.7, null, 1.1], [pick(JM.lanternPost, 0), 0.3, 0xffc870, 1, 2.4],
      [bigHeaps[0], 1.5, 0xffd23f, 1.4, 1.5], [pick(JM.skullTotems, 1), 0.5, 0x46d8c0, 1, 2.2], [pick(JM.cargoStack, 0), 1.3, null, 1], [heaps[1], 1.1, null, 1.2],
      [pick(JM.pirateFlag, 0), 0.3, null, 1], [chest, 0.7, 0xffd23f, 1.1, 1.4],
    ],
  };
  const wardDist = (lx, lz) => Math.min(...V.wards.map((w) => Math.hypot(OX + lx - w.x, OZ + lz - w.z)));
  V.caves.forEach((cave, c) => {
    const taken = [];
    const stock = STOCK[cave.id] || [];
    let item = 0;
    const put = (lx, lz, face) => {
      if (item >= stock.length) return false;
      const [parts, r, light, scale = 1, lightY = 2.4] = stock[item];
      if (!parts) {
        item++;
        return false;
      }
      if (!roomy(lx, lz, Math.ceil(r)) || pathDist(lx, lz) < 3.6 + r || guardDist(lx, lz) < 1.6 + r || wardDist(lx, lz) < 6) return false;
      if (taken.some(([tx, tz, tr]) => Math.hypot(lx - tx, lz - tz) < tr + r + 0.6)) return false;
      taken.push([lx, lz, r]);
      const x = OX + lx;
      const z = OZ + lz;
      const prop = add(parts, x, FLOOR, z, face, scale);
      if (parts.woodFireScale) addWoodFire(prop, world.mats, 0, 0, 0, 0, parts.woodFireScale);
      world.circle(x, z, r);
      if (light) lights.push({ x, y: FLOOR + lightY, z, color: light });
      item++;
      return true;
    };
    // Round the rim of the main chamber, starting on a different side in each cave, then two rings further in.
    for (const inset of [1.6, 4.6, 7.4]) {
      for (let a = 0; a < 26 && item < stock.length; a++) {
        const ang = c * 1.9 + inset + a * ((Math.PI * 2) / 26) * 7;
        const reach = cave.r - inset - (stock[item]?.[1] || 1);
        const lx = cave.x + Math.cos(ang) * reach;
        const lz = cave.z + Math.sin(ang) * reach;
        put(lx, lz, Math.atan2(cave.x - lx, cave.z - lz));
      }
    }
    // And in the side chambers.
    for (const [px, pz, pr] of cave.lobes) {
      for (let a = 0; a < 10 && item < stock.length; a++) {
        const ang = a * 2.4 + c;
        const reach = a === 0 ? 0 : pr - 1.8 - (stock[item]?.[1] || 1);
        const lx = px + Math.cos(ang) * reach;
        const lz = pz + Math.sin(ang) * reach;
        put(lx, lz, Math.atan2(cave.x - lx, cave.z - lz));
      }
    }
    // The side chambers are lit too: nobody should have to hunt the last gunner in the dark.
    for (const [px, pz] of cave.lobes) lights.push({ x: OX + px, y: FLOOR + 4.5, z: OZ + pz, color: cave.id === 'hoard' ? 0xffd880 : cave.id === 'powder' ? 0xff8a50 : 0xffb870 });
    // A lamp hung high over the middle of each cave, so its crew are seen from the way in.
    lights.push({ x: OX + cave.x, y: FLOOR + 5.5, z: OZ + cave.z, color: cave.id === 'hoard' ? 0xffd880 : cave.id === 'powder' ? 0xffa060 : 0xffb870 });
  });
  // Torches where the tunnel turns, one step in from the nearest wall.
  V.path.slice(1, -1).forEach(([px, pz], k) => {
    let best = null;
    for (let a = 0; a < 16; a++) {
      const ang = (a / 16) * Math.PI * 2 + k;
      for (let d = 2; d < 12; d += 0.5) {
        const lx = px + Math.cos(ang) * d;
        const lz = pz + Math.sin(ang) * d;
        if (cellOpen(Math.floor(lx), Math.floor(lz))) continue;
        if (!best || d < best.d) best = { d, x: px + Math.cos(ang) * (d - 1), z: pz + Math.sin(ang) * (d - 1) };
        break;
      }
    }
    if (!best || !cellOpen(Math.floor(best.x), Math.floor(best.z)) || guardDist(best.x, best.z) < 1.5 || wardDist(best.x, best.z) < 4) return;
    const x = OX + best.x;
    const z = OZ + best.z;
    add(m.torch, x, FLOOR, z, 0, 1.2);
    world.circle(x, z, 0.15);
    lights.push({ x, y: FLOOR + 2, z, color: 0xffa040 });
  });
  // Wet rock and boulders along the walls, never in the walking line and never against the wreck.
  let rocks = 0;
  for (let z = 3; z < D - 3; z++) {
    for (let x = 3; x < W - 3; x++) {
      const i = z * W + x;
      if (!open[i] || rocks >= 60 || deck[i] || ramp[i] || nearWreck(x, z)) continue;
      const edgeCell = !open[i - 1] || !open[i + 1] || !open[i - W] || !open[i + W];
      if (!edgeCell || noise(x, z, 100) > 0.07 || pathDist(x + 0.5, z + 0.5) < 3 || guardDist(x + 0.5, z + 0.5) < 2 || wardDist(x + 0.5, z + 0.5) < 5) continue;
      const wx = OX + x + 0.5;
      const wz = OZ + z + 0.5;
      add(rocks % 3 === 0 ? m.boulders[rocks % 2] : m.rocks[rocks % 4], wx, sample(wx, wz) - 0.05, wz, x * z, 0.8 + (rocks % 3) * 0.3);
      world.circle(wx, wz, 0.5);
      rocks++;
    }
  }
  // Flotsam on the beach: a rowboat hauled up, an anchor, driftwood.
  for (const [parts, lx, lz, rot, r] of [[pick(JM.rowboat, 0), 58.5, 71.5, 0.7, 1.4], [pick(JM.anchor, 0), 31.5, 69.5, 1.1, 0.7], [pick(JM.driftwood, 1), 66.5, 66.5, 2.2, 0.6], [pick(JM.ropeCoil, 0), 37.5, 68.5, 0, 0]]) {
    if (!parts || !roomy(lx, lz, 1) || guardDist(lx, lz) < 2.5) continue;
    add(parts, OX + lx, FLOOR - 0.05, OZ + lz, rot, 1);
    if (r) world.circle(OX + lx, OZ + lz, r);
  }

  // The way out is a rune gate across the entry hall. Walk into its opening to leave.
  const gateX = V.gate.x;
  const gateZ = V.gate.z;
  placeRuneGate(world, { name: 'pirate-cove-gate', parent: group, x: gateX, z: gateZ, y: FLOOR, yaw: Math.PI, collide: false });
  for (const lx of [-3.3, 3.3]) world.circle(gateX + lx, gateZ, 0.9);
  lights.push({ x: gateX, y: FLOOR + 2.5, z: gateZ - 4, color: 0xffc870 });

  /* --------------------------------- the wards --------------------------------- */
  // A curtain of black tide across the way out of each cave and across the gangway. It stands while any of its crew
  // does (World 1 says who is standing, so it is up or down on every screen at once) and stops a hunter going in.
  const wardMat = () => new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    fog: false,
    uniforms: { uTime: time, uShut: { value: 1 } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      varying vec2 vUv; uniform float uTime; uniform float uShut;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float n(vec2 p){ vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(h(i), h(i + vec2(1.0, 0.0)), f.x), mix(h(i + vec2(0.0, 1.0)), h(i + vec2(1.0, 1.0)), f.x), f.y); }
      void main(){
        // Water falling in ropes, with a slow sideways drift and a skull-pale glint running down it now and then.
        float fall = n(vec2(vUv.x * 22.0, vUv.y * 2.6 + uTime * 1.7));
        float drift = n(vec2(vUv.x * 5.0 + uTime * 0.2, vUv.y * 1.4 + uTime * 0.6));
        float rope = smoothstep(0.42, 0.9, fall * 0.7 + drift * 0.45);
        vec3 col = mix(vec3(0.0, 0.03, 0.05), vec3(0.06, 0.5, 0.52), rope);
        col += vec3(0.55, 0.95, 0.9) * smoothstep(0.86, 1.0, fall) * 0.5;
        float foot = smoothstep(0.12, 0.0, vUv.y);
        col = mix(col, vec3(0.75, 0.95, 0.95), foot * 0.6);
        // As it falls away it drains from the top.
        float gone = smoothstep(uShut * 1.25 - 0.25, uShut * 1.25, vUv.y);
        float a = (0.66 + rope * 0.26 + foot * 0.1) * (1.0 - gone) * smoothstep(1.0, 0.94, vUv.y);
        gl_FragColor = vec4(col, a);
      }`,
  });
  const eyeGeo = wardEyes();
  const wards = V.wards.map((w, k) => {
    // The rock either side of the way: the frame's ribs stand against it.
    const side = [-1, 1].map((dir) => {
      let d = 1.5;
      while (d < w.half && cellOpen(Math.floor(w.x - OX + -w.nz * d * dir), Math.floor(w.z - OZ + w.nx * d * dir))) d += 0.25;
      return d;
    });
    const span = Math.max(4, side[0] + side[1] - 0.6);
    const mid = (side[1] - side[0]) / 2;
    const x = w.x + -w.nz * mid;
    const z = w.z + w.nx * mid;
    const y = sample(w.x, w.z);
    const yaw = Math.atan2(-w.nx, -w.nz);
    const frame = add(buildWardFrame(span, k), x, y - 0.1, z, yaw, 1);
    frame.name = `pirate-cove-ward-frame-${w.crew}`;
    const mat = wardMat();
    const curtain = new THREE.Mesh(new THREE.PlaneGeometry(span, 6), mat);
    curtain.position.set(x, y + 3, z);
    curtain.rotation.y = yaw;
    curtain.renderOrder = 5;
    curtain.name = `pirate-cove-ward-${w.crew}`;
    group.add(curtain);
    // The skull's eyes: red while the ward stands, sea-green once it has fallen.
    const eyes = new THREE.Mesh(eyeGeo, new THREE.MeshBasicMaterial({ color: 0xff3a2a, fog: false }));
    eyes.position.copy(frame.position);
    eyes.rotation.y = yaw;
    group.add(eyes);
    lights.push({ x: x - w.nx * 2.2, y: y + 4.2, z: z - w.nz * 2.2, color: 0x8af0dc });
    return { ...w, mat, curtain, eyes, ids: coveCrew(w.crew).map(coveGuardId), posts: coveCrew(w.crew), shut: true, left: null, t: 1 };
  });
  let wardCheck = 0;
  let wardSaid = 0;
  const wardFrom = { x: V.spawn.x, z: V.spawn.z };
  /** How many of a ward's crew still stand, by World 1's word where it runs the cove, else by the den's own posts. */
  const crewStanding = (game, ward, den) => {
    const online = game.mmo?.ws?.readyState === 1 && game.mmo.you?.guest === false;
    if (online) {
      const seen = new Map((game.mmo.entities?.monsters || []).map((e) => [e.id, e]));
      // A guard this screen has not been told about yet is taken to be standing.
      return ward.ids.filter((id) => !seen.has(id) || (seen.get(id).alive !== false && seen.get(id).hp > 0)).length;
    }
    return ward.posts.filter((i) => !den.state[i]?.spawned || (game.monsters || []).some((mm) => mm.denPost === `piratecove:${i}` && !mm.dead && !mm.remove)).length;
  };
  /** Keep the wards: who stands, which curtains are up, and the hunter held at one that is. */
  const tendWards = (game, den, dt, at) => {
    wardCheck -= dt;
    if (wardCheck <= 0) {
      wardCheck = 0.25;
      for (const w of wards) {
        const left = crewStanding(game, w, den);
        const shut = left > 0;
        const near = at && Math.hypot(at.x - w.x, at.z - w.z) < 45;
        if (w.left !== null && shut !== w.shut && near) {
          if (!shut) {
            game.hud?.banner?.(w.name, 'The ward falls', 2600);
            game.audio?.tone?.(220, 0.9, 'triangle', 0.1, 330);
            game.fx?.ring?.(w.x, sample(w.x, w.z) + 0.2, w.z, 0x46d8c0, 18, 6, 0.12, 0.8);
          } else game.hud?.toast?.(`${w.name}: the crew stand again, and the ward is back.`, 3200);
        }
        w.shut = shut;
        w.left = left;
        w.eyes.material.color.setHex(shut ? 0xff3a2a : 0x46ffc8);
      }
    }
    for (const w of wards) {
      w.t += ((w.shut ? 1 : 0) - w.t) * Math.min(1, dt * 2.2);
      w.mat.uniforms.uShut.value = w.t;
      w.curtain.visible = w.t > 0.02;
    }
    if (!at) return;
    for (const w of wards) {
      if (!w.shut) continue;
      const held = coveWardStep(w, wardFrom.x, wardFrom.z, at.x, at.z);
      if (!held) continue;
      at.x = held.x;
      at.z = held.z;
      at.y = sample(held.x, held.z);
      wardSaid -= dt;
      if (wardSaid <= 0) {
        wardSaid = 3.5;
        game.hud?.toast?.(`The Blacktide ward holds. ${w.left} of the crew of ${w.name === 'The gangway' ? 'the gangway' : w.name} still stand${w.left === 1 ? 's' : ''}.`, 3000);
        game.fx?.ring?.(held.x, at.y + 0.2, held.z, 0x46d8c0, 10, 2.2, 0.1, 0.4);
      }
    }
    wardFrom.x = at.x;
    wardFrom.z = at.z;
  };

  /* ------------------------------ the land and the tide ------------------------------ */
  const land = buildCoveLand({ H, plan: { open, hull, ramp }, lampAt: lampField(lights.map((l) => ({ x: l.x - OX, z: l.z - OZ, r: 7.5, k: 0.55, color: l.color })), W, D), time });
  group.add(...land.meshes, buildCoveWater({ wet, hull }, land.lay, time));

  /* ------------------------------- particles ------------------------------- */
  // Water dripping from the roof all through the cave, and motes of gold light drifting over the grotto.
  const BITS = 280;
  const openCells = [];
  const grottoCells = [];
  for (let i = 0; i < W * D; i++) {
    if (!open[i]) continue;
    openCells.push(i);
    if (grotto[i]) grottoCells.push(i);
  }
  const pos = new Float32Array(BITS * 3);
  const col = new Float32Array(BITS * 3);
  const size = new Float32Array(BITS);
  const life = new Float32Array(BITS);
  const state = Array.from({ length: BITS }, () => ({}));
  // The bits run on World 1's clock with fixed dice (ClockBits), so every hunter in here sees the same ones.
  const clock = new ClockBits(BITS, 0xb1ac);
  const R = clock.r;
  const respawn = (k) => {
    const s = state[k];
    s.drip = k % 2 === 0;
    const cells = s.drip ? openCells : grottoCells;
    const i = cells[Math.floor(R() * cells.length)];
    s.x = OX + (i % W) + R();
    s.z = OZ + Math.floor(i / W) + R();
    s.floor = sample(s.x, s.z);
    s.y = s.drip ? FLOOR + 9 + R() * 6 : s.floor + 0.4 + R() * 4;
    s.vy = s.drip ? -(5 + R() * 4) : 0.12 + R() * 0.25;
    s.max = s.drip ? 2.6 : 5 + R() * 5;
  };
  for (let k = 0; k < BITS; k++) {
    const F = clock.fixed(k);
    col.set(k % 2 === 0 ? [0.7, 0.9, 1.0] : k % 4 === 1 ? [1.0, 0.82, 0.36] : [1.0, 0.92, 0.6], k * 3);
    size[k] = k % 2 === 0 ? 0.05 + F() * 0.03 : 0.07 + F() * 0.07;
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
      void main(){ vec2 c = gl_PointCoord - 0.5; if (abs(c.x) + abs(c.y) > 0.5) discard; gl_FragColor = vec4(vCol * vA, vA); }`,
  });
  const bits = new THREE.Points(geo, bitMat);
  bits.frustumCulled = false;
  bits.renderOrder = 6;
  group.add(bits);
  // Ripple rings where drips land on the water.
  const ripples = [];
  const rippleGeo = new THREE.RingGeometry(0.8, 1, 24);
  rippleGeo.rotateX(-Math.PI / 2);
  for (let k = 0; k < 16; k++) {
    const mat = new THREE.MeshBasicMaterial({ color: 0xc8f0ff, transparent: true, opacity: 0, depthWrite: false });
    const r = new THREE.Mesh(rippleGeo, mat);
    r.visible = false;
    r.renderOrder = 4;
    group.add(r);
    ripples.push({ mesh: r, t: 1 });
  }
  let nextRipple = 0;
  const splash = (x, z) => {
    const r = ripples[nextRipple++ % ripples.length];
    r.mesh.position.set(x, V.water + 0.02, z);
    r.t = 0;
    r.mesh.visible = true;
  };
  /** True over open water: not on the wreck, though the tide runs under her. */
  const wetCell = (x, z) => {
    const i = cell(x, z);
    return i >= 0 && wet[i] === 1 && !hull[i] && !ramp[i];
  };

  const minimap = paintCoveMap(open, wet, hull, deck, ramp);

  return {
    kind: 'piratecove',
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
    area: 'Shellbeach',
    areaBanner: ['The Monster Gate', 'Shellbeach'],
    hint: `Blacktide Cove — the lair of Captain Blacktide, the Pirate King. For hunters of level ${V.level} and up. Walk into the gate to enter.`,
    enterNote: 'Three caves of the Pirate King\'s crew lie ahead. A ward of black tide shuts the way out of each until every pirate in that cave is down. The King waits on the deck of his wreck beyond them.',
    /** What stands where: the crew along the way, then the Pirate King on his deck. */
    posts: [
      ...V.guards.map(([type, x, z]) => ({ type, x, z, delay: V.crewRespawn })),
      { type: 'pirateking', x: V.nest.x, z: V.nest.z, delay: 120 },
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
      const i = cell(x, z);
      return i >= 0 && open[i] === 1;
    },
    /** True over the shallow water (for splashes). */
    wet: wetCell,
    /** The instance's own decor (stalagmites, shells) keeps off the wreck and the water against her sides. */
    noDecor(x, z) {
      return nearWreck(Math.floor(x - OX), Math.floor(z - OZ)) || V.wards.some((w) => Math.abs(coveWardDepth(w, x, z)) < 2.5 && Math.abs(coveWardSide(w, x, z)) < w.half + 1);
    },
    /** The wards, for the map and for tests: where each hangs, whether it is up and how many of its crew stand. */
    wards,
    /** Drips, motes, ripples, the tide and the wards. Called every frame while the cove is on screen. */
    update(dt, at = null, game = null) {
      if (!group.visible) return;
      time.value += dt;
      if (game) tendWards(game, this, dt, at);
      const T = worldSeconds();
      // A drip that reaches the water ends there (half of them ring it: fixed by where it fell, so on every screen).
      // `live` is false while a bit is run on to where the clock has it, so no ripple is drawn for that.
      const move = (s, dt, live) => {
        s.age += dt;
        if (s.gone) return;
        if (s.drip && s.y < Math.max(V.water, s.floor)) {
          if (live && wetCell(s.x, s.z) && seedHash(spotSeed(s.x, s.z, 0xb1a)) < 0.5) splash(s.x, s.z);
          s.gone = true;
          return;
        }
        if (!s.drip) {
          s.x += Math.sin(s.age * 1.3 + s.phase) * 0.2 * dt;
          s.z += Math.cos(s.age * 1.1 + s.phase) * 0.2 * dt;
        }
        s.y += s.vy * dt;
      };
      for (let k = 0; k < BITS; k++) {
        const s = state[k];
        clock.tick(k, s, T, respawn, move);
        pos[k * 3] = s.x;
        pos[k * 3 + 1] = s.y;
        pos[k * 3 + 2] = s.z;
        life[k] = s.gone ? 0 : s.drip ? 0.8 : Math.sin(Math.min(1, s.age / s.max) * Math.PI) * 0.8;
      }
      geo.attributes.position.needsUpdate = true;
      geo.attributes.aLife.needsUpdate = true;
      for (const r of ripples) {
        if (r.t >= 1) continue;
        r.t = Math.min(1, r.t + dt * 1.4);
        r.mesh.scale.setScalar(0.15 + r.t * 0.9);
        r.mesh.material.opacity = (1 - r.t) * 0.55;
        if (r.t >= 1) r.mesh.visible = false;
      }
    },
  };
}

function paintCoveMap(open, wet, hull, deck, ramp) {
  const c = document.createElement('canvas');
  c.width = W;
  c.height = D;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(W, D);
  for (let i = 0; i < W * D; i++) {
    const rgb = deck[i] || ramp[i] ? [150, 116, 74] : hull[i] ? [74, 52, 40] : wet[i] && open[i] ? [52, 110, 116] : open[i] ? [104, 100, 92] : [26, 28, 34];
    img.data[i * 4] = rgb[0];
    img.data[i * 4 + 1] = rgb[1];
    img.data[i * 4 + 2] = rgb[2];
    img.data[i * 4 + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  ctx.fillStyle = '#d8a830';
  ctx.fillRect(V.nest.x - OX - 2, V.nest.z - OZ - 2, 4, 4);
  // The wards, as short teal bars across the way.
  ctx.strokeStyle = '#46d8c0';
  ctx.lineWidth = 1.5;
  for (const w of V.wards) {
    ctx.beginPath();
    ctx.moveTo(w.x - OX + w.nz * 4, w.z - OZ - w.nx * 4);
    ctx.lineTo(w.x - OX - w.nz * 4, w.z - OZ + w.nx * 4);
    ctx.stroke();
  }
  return c;
}

/** One of the great stones of the cave mouth: a pillar either side, the slab across them, or a boulder wedged under it. */
const mouthStone = (seed, shape, w, d, h) => (shape === 'standing' ? jambStone({ seed, w, d, h }) : hungStone({ seed, w, d, h, brow: shape === 'slab' }));

/**
 * The cave mouth of Blacktide Rock on the Shellbeach coast, and the rune gate standing in it.
 *
 * The land builder raises the rock and cuts the bay (coveRockAt, src/data/pirateCove.js); a height map cannot hang a
 * roof, so the mouth itself is built here: two standing stones for jambs, a great slab laid across them for the brow,
 * and the dark of the cave behind the gate. In front, where the crew come and go: torches, skull totems, a strongbox
 * and cargo not carried down yet, the boat they came ashore in, and their flag on the rock's crown.
 */
export function placeCoveGate(world) {
  const g = V.outer.gate;
  const R = V.outer.rock;
  const M = R.mouth;
  const JM = world.models.jungle || {};
  // The whole way in from the shore is kept clear, so the mouth can be seen from the beach and the dock, and nothing
  // the jungle's planting passes leave on the rock itself stays: a palm does not root in a sea cliff.
  const site = placeRuneGate(world, { name: 'cove-gate', x: g.x, z: g.z, yaw: g.yaw, clear: { lane: M.inset + 16, half: M.half + 2 }, clearAlso: [{ x: R.x, z: R.z, r: R.r * 1.05 }] });
  const y0 = site?.y ?? world.heightAt(g.x, g.z);
  // `d` strides across the mouth (landward positive), `f` strides out in front of the gate.
  const side = (d, f) => [g.x + Math.cos(g.yaw) * d + Math.sin(g.yaw) * f, g.z - Math.sin(g.yaw) * d + Math.cos(g.yaw) * f];
  const SEA = 0.35;

  // The dark of the cave: nothing behind the gate is lit, and nobody walks round the gate into it.
  if (site?.group) {
    const deep = M.back - 0.4;
    const tall = M.roof + 1.4;
    const dark = new THREE.Mesh(new THREE.BoxGeometry(M.half * 2 + 4, tall, deep), new THREE.MeshBasicMaterial({ color: 0x04060a }));
    dark.name = 'cove-mouth-dark';
    dark.position.set(0, tall / 2 - 0.8, -(2.3 + deep / 2));
    site.group.add(dark);
  }
  for (let d = -M.half; d <= M.half + 0.01; d += 1.5) {
    const [x, z] = side(d, -2.9);
    world.circle(x, z, 1.3);
  }

  const stone = (parts, d, f, y, rot, r) => {
    const [x, z] = side(d, f);
    world.putAt(parts, x, z, rot, 1, { y });
    if (r) world.circle(x, z, r);
    markGateDressing(world, x, z);
  };
  // The jambs stand in the tide on the seaward side and in the sand on the other; the brow lies across them.
  stone(mouthStone(411, 'standing', 5.5, 6.5, M.roof + 4.5), -(M.half + 1.6), 1.4, SEA - 1.4, g.yaw + 0.25, 2.5);
  stone(mouthStone(412, 'standing', 5, 6, M.roof + 3.5), M.half + 1.6, 1.0, SEA - 1.4, g.yaw - 0.2, 2.3);
  stone(mouthStone(413, 'slab', M.half * 2 + 10, M.back + 8, 7), 0, (3 - M.back - 5) / 2, y0 + M.roof - 0.4, g.yaw, 0);
  // Two stones wedged under the brow round off the corners of the opening.
  stone(mouthStone(414, 'boulder', 5.5, 4.5, 4.6), -(M.half - 1), -1.2, y0 + M.roof - 4.1, g.yaw + 0.4, 0);
  stone(mouthStone(415, 'boulder', 5, 4.5, 4.2), M.half - 0.8, -1.4, y0 + M.roof - 3.7, g.yaw - 0.5, 0);

  const put = (parts, d, f, rot, scale, r, light, afloat = false) => {
    if (!parts) return;
    const [x, z] = side(d, f);
    const h = world.heightAt(x, z);
    // Nothing of the crew's stands in the sea but the boat.
    if (h < SEA && !afloat) return;
    world.putAt(parts, x, z, rot, scale, afloat ? { y: Math.max(h, SEA - 0.2) } : {});
    if (r) world.circle(x, z, r);
    markGateDressing(world, x, z);
    if (light) world.lightSpots.push({ x, y: h + 2.3, z, color: light });
  };
  put(pick(JM.tikiTorch, 0), -3.7, 3.4, 0, 1, 0.15, 0xffa040);
  put(pick(JM.tikiTorch, 0), 3.7, 3.4, 0, 1, 0.15, 0xffa040);
  put(pick(JM.skullTotems, 0), -5, 7.6, g.yaw, 1, 0.4, 0xff7a3a);
  put(pick(JM.skullTotems, 1), 8.6, 7.6, g.yaw, 1, 0.4, 0xff7a3a);
  put(pick(JM.pirateFlag, 1), 11.5, 10.5, g.yaw - 0.3, 1, 0.3);
  put(pick(JM.treasureChest, 0), 6.2, 4.4, g.yaw - 0.6, 1, 0.7, 0xffd23f);
  put(pick(JM.cargoStack, 1), 10.5, 13.5, g.yaw + 0.5, 1, 1.2);
  put(pick(JM.ropeCoil, 0), -3.2, 9.5, 0, 1, 0);
  put(pick(JM.rowboat, 0), -7.5, 14, g.yaw + 1.2, 1, 1.3, null, true);
  // Their colours on the crown of the rock, where a ship can see them from the sea.
  const flag = pick(JM.pirateFlag, 0);
  if (flag) {
    world.putAt(flag, R.x, R.z, g.yaw, 2.4);
    world.circle(R.x, R.z, 0.5);
    markGateDressing(world, R.x, R.z);
  }
  world.lightSpots.push({ x: g.x + Math.sin(g.yaw) * 2, y: y0 + 2.4, z: g.z + Math.cos(g.yaw) * 2, color: 0xffc870 });
}
