import { buildFishCrates, buildMooringLine, buildNetRack, buildPotStack, buildRopeCoil, buildRowboat } from './windwardModels.js';
import { addWoodFire } from './woodFire.js';
import * as THREE from 'three';
import { TILE } from '../engine/materials.js';
import { hash3 } from '../engine/voxel.js';
import { buildTerrainMeshes, ZONE, WATER_Y } from './terrain.js';
import { noise } from './volcanoDen.js';
import { CRATE_SCALE, buildStorageCrate as makeStorageCrate } from './storageCrate.js';
import { buildFalenstineModels, buildFloorShell } from './falenstineModels.js';
import { SMITHY_SIZE, placeSmithy } from './smithy.js';
import {
  CASTLE_FLOORS, CELL, FALENSTINE as V, FALENSTINE_BUILDINGS, FALENSTINE_FURNITURE, FALENSTINE_STALLS, FALENSTINE_WARPS, KEEP,
  SHORE_LANDING, keepWorldOf, planFalenstine, planKeep, warpWorld,
} from '../data/falenstine.js';
import { falenstineFolk } from '../data/falenstineFolk.js';
import { GATES } from '../data/falenstineCountry.js';
import { dressCountry } from './falenstineCountry.js';
import { casindoraTownModels } from './casindoraTownModels.js';
import { SEWER_STAIR } from '../data/casindoraDens.js';

const pick = (arr, n) => (arr && arr.length ? arr[n % arr.length] : null);
const QUARTER = [0, Math.PI / 2, Math.PI, -Math.PI / 2];
const FACE_ROT = { S: 0, E: Math.PI / 2, N: Math.PI, W: -Math.PI / 2 };
const BLOCKING = new Set([CELL.WALL, CELL.BUILDING, CELL.PROP]);

/** Group cells that block movement into rectangles: [centre x, centre z, half x, half z] in local cells. */
export function blockerRects(cls, W, D, only = BLOCKING) {
  const rects = [];
  let open = [];
  for (let z = 0; z <= D; z++) {
    const runs = [];
    if (z < D) {
      let x = 0;
      while (x < W) {
        if (!only.has(cls[z * W + x])) { x++; continue; }
        const x0 = x;
        while (x < W && only.has(cls[z * W + x])) x++;
        runs.push([x0, x]);
      }
    }
    const next = [];
    for (const r of runs) {
      const prev = open.find((o) => o.x0 === r[0] && o.x1 === r[1] && o.z1 === z);
      if (prev) {
        prev.z1 = z + 1;
        next.push(prev);
      } else next.push({ x0: r[0], x1: r[1], z0: z, z1: z + 1 });
    }
    for (const o of open) if (!next.includes(o)) rects.push(o);
    open = next;
  }
  for (const o of open) rects.push(o);
  return rects.map((o) => [(o.x0 + o.x1) / 2, (o.z0 + o.z1) / 2, (o.x1 - o.x0) / 2, (o.z1 - o.z0) / 2]);
}

/** A `put` that adds a model's parts to `group` at a world position. */
function putter(group, mats) {
  return (parts, x, y, z, rot = 0, scale = 1) => {
    const g = new THREE.Group();
    for (const p of parts || []) {
      if (!p.geo) continue;
      const mat = p.kind === 'glow' ? mats.glow : p.kind === 'window' ? mats.window : mats.solid;
      g.add(new THREE.Mesh(p.geo, mat));
    }
    g.position.set(x, y, z);
    g.rotation.y = rot;
    g.scale.setScalar(scale);
    group.add(g);
    return g;
  };
}

/** Where the galleon's gangplank comes ashore, a little aft of amidships: clear of her guns and of the arrival spot. */
const GANGWAY = { x: 170.9, z: V.ship.z - 3.6 };

/** Quay goods, in harbor cells: [kind, x, z, turn, radius]. Clear of the benches, the lamps, the folk and the anglers. */
const QUAY_GOODS = [
  ['crate0', 171.2, 178.6, 0.2, 0.6], ['crate1', 172.4, 179.4, 0.7, 0.6], ['barrel0', 170.6, 180.2, 0, 0.45], ['fish', 172, 190.2, 0.3, 0.6],
  ['barrel1', 172.6, 215.4, 0.4, 0.45], ['crate0', 171.4, 216.2, 1.1, 0.6], ['crate1', 171.6, 217.7, 0.1, 0.6], ['coil', 169.9, 206.6, 0, 0], ['coil', 169.9, 188.4, 0, 0],
  ['crate1', 172.2, 226, 0.5, 0.6], ['barrel0', 170.9, 226.6, 0, 0.45],
  ['pots', 88.2, 180.4, 0.1, 0.8], ['fish', 88.6, 188, 1.2, 0.6], ['rack', 87.4, 201, 0, 1.4], ['fish', 89.2, 206.2, 0.2, 0.6], ['coil', 90.2, 203, 0, 0],
  ['pots', 88.3, 217.4, -0.1, 0.8], ['barrel1', 88, 226.2, 0.3, 0.45], ['crate0', 89.2, 226.8, 0.9, 0.6],
  ['crate0', 146.6, 173, 0.3, 0.6], ['crate1', 147.9, 172.4, 1, 0.6], ['crate0', 154.6, 172.6, 0.1, 0.6], ['barrel0', 155.8, 173.2, 0, 0.45], ['coil', 153.4, 174.6, 0, 0],
];

/**
 * The harbor's stone quays: a coped edge on a weeded ashlar wall round the three sides of the basin, ladders let
 * into it, bollards along it, the crane on the north quay, goods waiting for a hold, rowboats on the west side, and the
 * galleon's lines and gangplank.
 */
function dressQuays(world, put, M, m) {
  const y = V.quay;
  const B = V.basin;
  // Lengths of 8 along an edge from a to b, the last one cut to fit.
  const edge = (a, b, at, seed) => {
    for (let t = a, i = 0; t < b - 0.01; t += 8, i++) {
      const len = Math.min(8, b - t);
      at(t + len / 2, M.quayEdge(len, len === 8 && i % 3 === 1, seed + (i % 2)));
    }
  };
  edge(B.z0, B.z1, (z, parts) => put(parts, B.x0, y, z, Math.PI / 2), 1);
  edge(B.z0, B.z1, (z, parts) => put(parts, B.x1, y, z, -Math.PI / 2), 1);
  edge(B.x0, B.x1, (x, parts) => put(parts, x, y, B.z0, 0), 3);
  const bollard = (x, z, tied) => {
    put(M.bollard(tied ? 1 : 0), x, y, z);
    world.circle(V.ox + x, V.oz + z, 0.3);
  };
  // The anglers' stands on the west quay (casindoraFishing.js) keep the edge between the bollards.
  for (const z of [181, 186, 194.5, 202, 209.5, 219, 225]) bollard(B.x0 - 1, z, z === 202);
  for (const z of [180, 188, 194.5, 206.5, 214, 222]) bollard(B.x1 + 1, z, true);
  for (let x = 100; x <= 164; x += 8) if (x !== 124 && x !== 132) bollard(x, B.z0 - 1, false);
  put(M.crane(), 150.5, y, 174, 0);
  world.box(V.ox + 150.5, V.oz + 173.8, 1.25, 1.4);
  const kit = { crate0: pick(m.crate, 0), crate1: pick(m.crate, 1), barrel0: pick(m.barrel, 0), barrel1: pick(m.barrel, 1), fish: buildFishCrates(3), pots: buildPotStack(2), coil: buildRopeCoil(6), rack: buildNetRack(3) };
  for (const [kind, x, z, turn, r] of QUAY_GOODS) {
    put(kit[kind], x, y, z, turn);
    if (r) world.circle(V.ox + x, V.oz + z, r);
  }
  const line = (a, b, sag) => put(buildMooringLine(Math.hypot(b[0] - a[0], b[2] - a[2]), b[1] - a[1], sag), a[0], a[1], a[2], Math.atan2(-(b[2] - a[2]), b[0] - a[0]));
  // Rowboats on the west side, between the anglers.
  for (const [z, scheme] of [[202, 'green'], [221.6, 'red']]) {
    put(buildRowboat({ scheme, seed: 14 + Math.round(z), scale: 1.1 }), B.x0 + 1.7, WATER_Y, z, Math.PI / 2 + 0.05);
    line([B.x0 - 0.75, y + 0.3, z === 202 ? 202 : 219], [B.x0 + 1.4, WATER_Y + 0.5, z - 2], 0.12);
  }
  // The galleon: her lines to the east quay's bollards, and the gangplank to her waist.
  const X = V.ship.x, Z = V.ship.z, rail = WATER_Y + 3.45;
  for (const [bz, along, half, h, sag] of [[180, -18.5, 4.2, 4.6, 0.3], [188, -11, 5.3, 4.4, 0.25], [206.5, 5.5, 5.7, 3.4, 0.2], [214, 12, 4.9, 3.6, 0.3], [222, 15.5, 4.1, 3.9, 0.6]]) {
    line([B.x1 + 0.8, y + 0.35, bz], [X + half, WATER_Y + h, Z + along], sag);
  }
  const run = Math.round((GANGWAY.x - (X + 5.6)) * 10) / 10;
  put(M.gangway(run, Math.round((rail - y - 0.1) * 10) / 10), GANGWAY.x, y, GANGWAY.z, Math.PI);
  world.box(V.ox + (GANGWAY.x + B.x1) / 2, V.oz + GANGWAY.z, (GANGWAY.x - B.x1) / 2, 0.8);
}

/** The storage crate model as a group at (x, y, z). */
function crateAt(world, group, x, y, z, rot) {
  const kit = makeStorageCrate(7);
  const g = new THREE.Group();
  g.name = 'falenstine-storage-crate';
  g.position.set(x, y, z);
  g.rotation.y = rot;
  g.scale.setScalar(CRATE_SCALE);
  const add = (parts, parent) => {
    for (const p of parts) {
      const mat = p.kind === 'glow' ? world.mats.glow : p.kind === 'window' ? world.mats.window : world.mats.solid;
      parent.add(new THREE.Mesh(p.geo, mat));
    }
  };
  add(kit.body, g);
  const lid = new THREE.Group();
  lid.position.set(kit.hinge.x, kit.hinge.y, kit.hinge.z);
  add(kit.lid, lid);
  g.add(lid);
  const flag = new THREE.Group();
  flag.position.set(kit.flagAt.x, kit.flagAt.y, kit.flagAt.z);
  add(kit.flag, flag);
  lid.add(flag);
  group.add(g);
  return { x, y, z, group: g, lid, flag, open: false, name: 'Vault Crate' };
}

/* ============================== the city, in the open world ============================== */

/**
 * Raises Falenstine on the four lands falenstineLand.js made: the curtain wall and its towers, the two harbor arms
 * and chain, the castle keep and ward, every building, the market, the royal galleon, and the people. Everything is
 * placed in the open world; blockers go through world.box, people through world.extraFolk.
 */
export function dressFalenstine(world) {
  const plan = planFalenstine();
  const { cls, W, D } = plan;
  const M = buildFalenstineModels();
  const OX = V.ox;
  const OZ = V.oz;
  const put0 = putter(world.group, world.mats);
  const gy = (lx, lz) => world.heightAt(OX + lx, OZ + lz);
  const put = (parts, lx, y, lz, rot = 0, scale = 1) => put0(parts, OX + lx, y, OZ + lz, rot, scale);
  const light = (lx, y, lz, color = 0xffc866) => world.lightSpots.push({ x: OX + lx, y, z: OZ + lz, color });
  const m = world.models;

  /* ------------------------------ walls and towers ------------------------------ */
  const run = (ax, az, bx, bz, h) => {
    const horiz = az === bz;
    const len = horiz ? bx - ax : bz - az;
    for (let t = 0; t < len - 0.01; t += 20) {
      const l = Math.min(20, len - t);
      const parts = M.wall(Math.round(l * 4) / 4, h);
      if (horiz) put(parts, ax + t, V.ground, az, 0);
      else put(parts, ax, V.ground, az + t, -Math.PI / 2);
    }
  };
  const tower = (lx, lz, r = 3.8, h = 13, roof = 'blue') => put(M.tower(r, h, roof, true), lx, V.ground, lz);
  run(30, 31.5, V.northGate.x0, 31.5, 8);
  run(V.northGate.x1, 31.5, 250, 31.5, 8);
  run(31.5, 30, 31.5, GATES.west.z - GATES.west.w / 2, 8);
  run(31.5, GATES.west.z + GATES.west.w / 2, 31.5, 232, 8);
  run(248.5, 30, 248.5, GATES.east.z - GATES.east.w / 2, 8);
  run(248.5, GATES.east.z + GATES.east.w / 2, 248.5, 232, 8);
  run(30, 230.5, 92, 230.5, 8);
  run(168, 230.5, 250, 230.5, 8);
  put(M.gatehouse(), 130, V.ground, 31.5, 0);
  put(M.gatehouse(), 31.5, V.ground, GATES.west.z, -Math.PI / 2);
  put(M.gatehouse(), 248.5, V.ground, GATES.east.z, Math.PI / 2);
  for (const [lx, lz] of [[31.5, 31.5], [248.5, 31.5], [31.5, 230.5], [248.5, 230.5]]) tower(lx, lz, 4.2, 15);
  for (const lx of [72, 190]) tower(lx, 31.5, 3.4, 12);
  for (const lz of [70, 160]) {
    tower(31.5, lz, 3.4, 12);
    tower(248.5, lz, 3.4, 12);
  }
  for (const lx of [60, 200]) tower(lx, 230.5, 3.4, 12);
  // The castle ward wall, with its gate towers.
  run(86, 37, 174, 37, 5);
  run(87, 36, 87, 124, 5);
  run(173, 36, 173, 124, 5);
  run(86, 123, V.ward.gate.x0, 123, 5);
  run(V.ward.gate.x1, 123, 174, 123, 5);
  for (const [lx, lz] of [[87, 37], [173, 37], [87, 123], [173, 123], [V.ward.gate.x0, 123], [V.ward.gate.x1, 123]]) tower(lx, lz, 2.6, 9, 'red');

  /* ------------------------------ the harbor arms ------------------------------ */
  put(M.armWest(), 102, V.ground, 229, 0);
  put(M.armEast(), 158, V.ground, 229, 0);
  put(M.chain(), 130, WATER_Y + 1.1, 257, 0);
  for (let z = 172; z < 229; z += 12) {
    for (const x of [86, 174]) {
      put(m.lamp, x, V.quay, z, 0);
      light(x, V.quay + 3, z);
    }
  }
  light(158, 17, 258, 0xfff0b0);
  light(102, 16, 258, 0xffd9a0);
  // The sewer stair on the quay: the way down into the Falenstine Sewers (src/data/casindoraDens.js).
  {
    const { lx, lz } = SEWER_STAIR;
    const y = gy(lx, lz);
    put(casindoraTownModels().sewerEntrance, lx, y, lz, 0);
    world.box(OX + lx, OZ + lz - 2.5, 3, 0.5);
    world.box(OX + lx - 2.5, OZ + lz, 0.5, 3);
    world.box(OX + lx + 2.5, OZ + lz, 0.5, 3);
    light(lx + 2.5, y + 6, lz + 2.5, 0xffd070);
  }

  /* ---------------------------------- the castle ---------------------------------- */
  const keepCx = (V.keep.x0 + V.keep.x1) / 2;
  const keepCz = (V.keep.z0 + V.keep.z1) / 2;
  put(M.keep(), keepCx, gy(keepCx, keepCz), keepCz, 0);
  for (const sx of [-1, 1]) {
    for (const lz of [108, 114, 120]) {
      put(m.lamp, keepCx + sx * 9.5, V.ground, lz, 0);
      light(keepCx + sx * 9.5, 3.4, lz);
    }
  }
  for (const f of FALENSTINE_FURNITURE) if (f.kind === 'statue' && f.x < 276) put(M.statue(), f.x, V.ground, f.z, f.x < 130 ? 0.5 : -0.5);
  let treeN = 0;
  for (let z = 40; z < 120; z += 3) {
    for (let x = 90; x < 172; x += 3) {
      if (cls[z * W + x] !== CELL.LAWN) continue;
      if (Math.abs(x - keepCx) < 33 && z > V.keep.z0 - 4 && z < 120) continue;
      const hsh = hash3(x, 0, z, 77);
      if (hsh > 0.9 && treeN < 26) {
        put(pick(m.oaks, x + z), x + 0.5, V.ground, z + 0.5, hsh * 6, 0.8);
        treeN++;
      } else if (hsh > 0.78) put(pick(m.bushes, x * 3 + z), x + 0.5, V.ground, z + 0.5, hsh * 4, 1);
      else if (hsh > 0.6) put(pick(m.flowers, x + z * 2), x + 0.5, V.ground, z + 0.5, 0, 1);
    }
  }
  light(130, 7, 100, 0xffe6a8);

  /* --------------------------------- the buildings --------------------------------- */
  for (const bd of FALENSTINE_BUILDINGS) {
    const horiz = bd.face === 'E' || bd.face === 'W';
    const spec = { kind: bd.kind, w: horiz ? bd.d : bd.w, d: horiz ? bd.w : bd.d, h: bd.h, v: bd.v, sign: bd.sign };
    const dir = { E: [1, 0], W: [-1, 0], S: [0, 1], N: [0, -1] }[bd.face];
    if (bd.kind === 'smithy') {
      // The walk-in smithy, its door flush with the street front of the lot.
      const scale = 1.6;
      const back = (horiz ? bd.w : bd.d) / 2 - (SMITHY_SIZE.d / 2) * scale - 0.3;
      placeSmithy(world, { x: OX + bd.x + dir[0] * back, z: OZ + bd.z + dir[1] * back, y: V.ground, rot: FACE_ROT[bd.face], scale, seed: 318, roof: 'slate', name: 'Ironvale' });
    } else put(M.hall(spec), bd.x, V.ground, bd.z, FACE_ROT[bd.face]);
    const reach = (horiz ? bd.w : bd.d) / 2 + 1.2;
    light(bd.x + dir[0] * reach + dir[1] * 2.5, 4, bd.z + dir[1] * reach + dir[0] * 2.5);
  }
  FALENSTINE_STALLS.forEach((s, i) => put(M.stall(s.c, i), s.x, V.ground, s.z, 0));
  put(M.fountain(), V.fountain.x, V.ground, V.fountain.z);
  light(V.fountain.x, 5, V.fountain.z, 0xbfe8ff);
  for (const z of [110, 128, 146, 164]) {
    for (const x of [120, 140]) {
      put(m.lamp, x, V.ground, z, 0);
      light(x, 3.4, z);
    }
  }
  dressQuays(world, put, M, m);
  // The royal galleon at the east quay, and its gangway.
  const J = m.jungle;
  const shipParts = J?.shipRoyal ? pick(J.shipRoyal, 0) : null;
  let ship = null;
  if (shipParts) {
    ship = put(shipParts, V.ship.x, WATER_Y, V.ship.z, -Math.PI / 2);
    for (const dz of [-14, -5, 5, 14]) light(V.ship.x, 6, V.ship.z + dz, 0xffd9a0);
  }
  // Trees and gardens between the houses, pines on the hills outside, rocks on the beach.
  let tree = 0;
  for (let z = 36; z < 228; z += 2) {
    for (let x = 34; x < 246; x += 2) {
      if (cls[z * W + x] !== CELL.GROUND) continue;
      let free = true;
      for (let dz = -4; dz <= 4 && free; dz += 2) for (let dx = -4; dx <= 4; dx += 2) if (cls[(z + dz) * W + x + dx] !== CELL.GROUND) { free = false; break; }
      if (!free) continue;
      const hsh = hash3(x, 3, z, 91);
      if (hsh > 0.93 && tree < 70) {
        put(pick(m.oaks, x * 5 + z), x + 0.5, V.ground, z + 0.5, hsh * 9, 0.75 + (hsh % 0.3));
        tree++;
      } else if (hsh > 0.86) put(pick(m.bushes, x + z), x + 0.5, V.ground, z + 0.5, hsh * 5, 1);
      else if (hsh > 0.8) put(pick(m.flowers, x), x + 0.5, V.ground, z + 0.5, 0, 1);
    }
  }
  for (let i = 0; i < 90; i++) {
    const hx = hash3(i, 1, 1, 5);
    const hz = hash3(i, 2, 2, 6);
    let lx;
    let lz;
    const side = i % 3;
    if (side === 0) { lx = 20 + hx * 248; lz = 18 + hz * 12; }
    else if (side === 1) { lx = 16 + hx * 12; lz = 20 + hz * 210; }
    else { lx = 252 + hx * 14; lz = 20 + hz * 210; }
    const ix = Math.floor(lx);
    const iz = Math.floor(lz);
    if (cls[iz * W + ix] !== CELL.VOID || gy(lx, lz) < 0.8) continue;
    put(pick(m.pines, i), lx, gy(lx, lz), lz, hx * 6, 1.1 + hz * 0.5);
  }
  for (let i = 0; i < 24; i++) {
    const lx = 36 + hash3(i, 9, 1, 2) * 200;
    const lz = 236 + hash3(i, 9, 2, 3) * 8;
    if (cls[Math.floor(lz) * W + Math.floor(lx)] !== CELL.VOID || (lx > 88 && lx < 172)) continue;
    const y = gy(lx, lz);
    if (y > 0.3) put(pick(m.rocks, i), lx, y, lz, i, 0.9);
  }

  const country = dressCountry(world, { M, put, light, OX, OZ, plan });

  /* --------------------------------- blockers --------------------------------- */
  // Walls, buildings, stalls and the fountain stop movement. The harbor's water stops it by its depth.
  for (const [cx, cz, hw, hd] of blockerRects(cls, W, D)) world.box(OX + cx, OZ + cz, hw, hd);

  /* ------------------------------ people and stations ------------------------------ */
  const folk = falenstineFolk();
  world.npcSpots ||= {};
  world.extraFolk ||= [];
  for (const p of folk) {
    world.npcSpots[`fal-${p.key}`] = { x: p.x, z: p.z };
    if (!p.floor) world.extraFolk.push({ ...p, spot: `fal-${p.key}` });
  }
  const at = (key) => folk.find((p) => p.key === key);
  const stationOf = (key, name) => {
    const p = at(key);
    return { x: p.x, y: V.ground, z: p.z, name };
  };
  const stations = { alchemy: stationOf('zerith', "Zerith's Apothecary") };
  const bank = FALENSTINE_BUILDINGS.find((b) => b.id === 'bank');
  const crateX = bank.x - bank.w / 2 - 2.6;
  const crateZ = bank.z + 6;
  stations.storage = crateAt(world, world.group, OX + crateX, V.ground, OZ + crateZ, -Math.PI / 2);
  light(crateX, 3, crateZ);

  let shipT = 0;
  return {
    kind: 'falenstine-city',
    country,
    name: V.name,
    spawn: { x: OX + V.spawn.x, z: OZ + V.spawn.z, yaw: V.spawn.yaw },
    folk,
    stations,
    warps: FALENSTINE_WARPS.filter((w) => w.from === 'city').map(warpWorld),
    lastArea: null,
    /** The ship rides the swell. Called every frame in the open world. */
    update(dt) {
      if (!ship) return;
      shipT += dt;
      ship.position.y = WATER_Y + Math.sin(shipT * 0.9) * 0.05;
      ship.rotation.z = Math.sin(shipT * 0.7) * 0.012;
    },
    /** The walled city and its harbor. */
    contains(x, z) {
      return x >= OX && z >= OZ && x < OX + W && z < OZ + D;
    },
  };
}

/* ============================ the castle's floors: a den ============================ */

const KW = KEEP.lx1 - KEEP.lx0;
const KD = KEEP.d;
const KOX = KEEP.ox + KEEP.lx0;
const KOZ = KEEP.oz;

/**
 * The castle's three floors as a den (the interface the Budge Nest follows): a map far off the open world that the
 * castle door leads into. Floors are joined by stairs (warps); the great doors lead back out to the forecourt.
 */
export function buildFalenstineKeep(world) {
  const plan = planKeep();
  const { cls } = plan;
  const M = buildFalenstineModels();
  const N = KW * KD;
  const H = new Float32Array(N);
  const zone = new Uint8Array(N);
  const top = new Uint8Array(N);
  const tint = new Float32Array(N * 3);
  const walk = new Uint8Array(N);
  for (let z = 0; z < KD; z++) {
    for (let x = 0; x < KW; x++) {
      const i = z * KW + x;
      const c = cls[z * plan.W + KEEP.lx0 + x];
      const gx = KEEP.lx0 + x;
      const n = noise(gx, z, 6);
      let h = 0.9;
      let tile = TILE.DARK_STONE;
      let r = 0.6;
      let g = 0.6;
      let b = 0.66;
      if (c === CELL.FLOOR || c === CELL.PROP) {
        h = V.ground;
        // Swept flags, pale and blue-grey by turns, four paces to a square.
        tile = TILE.FLAGSTONE;
        const pale = ((gx >> 2) + (z >> 2)) % 2;
        r = (pale ? 0.98 : 0.52) + n * 0.08;
        g = (pale ? 0.95 : 0.57) + n * 0.08;
        b = (pale ? 0.9 : 0.7) + n * 0.08;
        walk[i] = c === CELL.FLOOR ? 1 : 0;
      } else if (c === CELL.INWALL) {
        h = V.ground;
        tile = TILE.STONE;
        r = 1;
        g = 1;
        b = 1;
      }
      H[i] = h;
      zone[i] = ZONE.FIELD;
      top[i] = tile;
      tint[i * 3] = r;
      tint[i * 3 + 1] = g;
      tint[i * 3 + 2] = b;
    }
  }
  const data = { H, zone, top, tint, pathMask: new Float32Array(N), slope: new Float32Array(N), forest: new Float32Array(N) };
  const land = buildTerrainMeshes(data, world.mats.terrain, { width: KW, depth: KD, ox: KOX, oz: KOZ });
  const group = new THREE.Group();
  group.name = 'falenstine-keep';
  group.add(land);
  group.visible = false;
  const put0 = putter(group, world.mats);
  const put = (parts, lx, y, lz, rot = 0, scale = 1) => put0(parts, KEEP.ox + lx, y, KEEP.oz + lz, rot, scale);
  const lights = [];
  const light = (lx, y, lz, color = 0xffc866) => lights.push({ x: KEEP.ox + lx, y, z: KEEP.oz + lz, color });
  const m = world.models;

  for (const f of CASTLE_FLOORS) {
    put(buildFloorShell(plan, f, 0, 0, 0.5), f.x0, V.ground, f.z0, 0);
    for (let k = 0; k < 4; k++) {
      light(f.hall.x0 + 20, 5, f.z0 + 14 + k * 17);
      light(302, 5, f.z0 + 20 + (k % 2) * 36);
      light(378, 5, f.z0 + 20 + (k % 2) * 36);
    }
  }
  const furn = {
    table: (f) => M.table(f.len, f.c),
    banner: (f) => M.banner(f.c),
    hearth: () => M.hearth(),
    shelf: () => M.shelf(),
    throne: () => M.throne(),
    bed: (f) => M.bed(f.c),
    treasure: () => M.treasure(),
    telescope: () => M.telescope(),
    altar: () => M.altar(),
    chest: () => m.chest,
    barrel: () => pick(m.barrel, 0),
    cauldron: () => m.cauldron,
  };
  for (const f of FALENSTINE_FURNITURE) {
    if (f.x < 276) continue;
    const parts = furn[f.kind]?.(f);
    if (!parts) continue;
    const rot = f.kind === 'table' ? ((f.rot || 0) % 2 ? Math.PI / 2 : 0) : QUARTER[f.rot || 0];
    const prop = put(parts, f.x, V.ground + (f.kind === 'banner' ? 2.2 : 0), f.z, rot);
    if (f.kind === 'hearth') addWoodFire(prop, world.mats, 0, 0.2, 0.37, 0, 2.05);
  }
  const warps = FALENSTINE_WARPS.filter((w) => w.from === 'keep');
  for (const wp of warps) {
    if (wp.id === 'f1-up' || wp.id === 'f2-up') put(M.stairs(), wp.x, V.ground, wp.z - 2.4, 0);
    else if (wp.id === 'f2-down' || wp.id === 'f3-down') put(M.stairs(), wp.x, V.ground, wp.z + 2.4, Math.PI);
    else if (wp.id === 'castle-out') put(M.portal(), wp.x, V.ground, wp.z + 1.6, Math.PI);
  }

  const folk = falenstineFolk().filter((p) => p.floor > 0);
  world.npcSpots ||= {};
  for (const p of folk) world.npcSpots[`fal-${p.key}`] = { x: p.x, z: p.z };
  const spawn = keepWorldOf(340, CASTLE_FLOORS[0].z1 - 10);

  const minimap = paintKeepMap(cls);
  return {
    kind: 'falenstine',
    name: KEEP.name,
    banner: KEEP.banner,
    outdoor: false,
    group,
    origin: { x: KOX, z: KOZ },
    w: KW,
    d: KD,
    minimap,
    lights,
    spawn,
    exitZ: Infinity,
    gateX: -1e9,
    /** The great doors lead out to the forecourt in the open city. */
    outside: { x: V.ox + KEEP.outside.x, y: 0, z: V.oz + KEEP.outside.z },
    outerGate: null,
    interior: true,
    area: 'Falenstine',
    areaBanner: ['The Royal City', 'Falenstine'],
    hint: 'Castle Falenstine.',
    enterNote: 'Three floors: the Great Hall, the Throne Room and the Royal Gallery. Stairs climb at the ends of each hall.',
    folk,
    warps: warps.map(warpWorld),
    posts: [],
    state: [],
    cool: 0,
    respawn: 0,
    hinted: false,
    heightAt(x, z) {
      const lx = Math.floor(x - KOX);
      const lz = Math.floor(z - KOZ);
      if (lx < 0 || lz < 0 || lx >= KW || lz >= KD) return 0.9;
      return H[lz * KW + lx];
    },
    contains(x, z) {
      return x >= KOX && z >= KOZ && x < KOX + KW && z < KOZ + KD;
    },
    walkable(x, z) {
      const lx = Math.floor(x - KOX);
      const lz = Math.floor(z - KOZ);
      if (lx < 0 || lz < 0 || lx >= KW || lz >= KD) return false;
      return walk[lz * KW + lx] === 1;
    },
  };
}

function paintKeepMap(cls) {
  const c = document.createElement('canvas');
  c.width = KW;
  c.height = KD;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(KW, KD);
  for (let z = 0; z < KD; z++) {
    for (let x = 0; x < KW; x++) {
      const k = cls[z * 420 + KEEP.lx0 + x];
      const rgb = k === CELL.FLOOR ? [190, 180, 160] : k === CELL.INWALL ? [70, 66, 72] : k === CELL.PROP ? [150, 130, 100] : [30, 28, 36];
      const o = (z * KW + x) * 4;
      img.data[o] = rgb[0];
      img.data[o + 1] = rgb[1];
      img.data[o + 2] = rgb[2];
      img.data[o + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return c;
}

export { SHORE_LANDING };
