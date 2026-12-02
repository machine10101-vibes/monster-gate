import { hash3 } from '../engine/voxel.js';
import { CELL, FALENSTINE as V } from '../data/falenstine.js';
import {
  BANNER_POLES, BENCH_CANDIDATES, BOATS, FARMS, FIELDS, GATES, HAMLET, INN, ORCHARDS, PLANTER_ROWS, REGION, SHRINE, SIGNPOSTS, TOWERS, WELLS, YARDS,
} from '../data/falenstineCountry.js';
import { regionTerrain, roadLines } from './falenstineLand.js';

const pick = (arr, n) => (arr && arr.length ? arr[Math.abs(n) % arr.length] : null);
const FACE_ROT = { S: 0, E: Math.PI / 2, N: Math.PI, W: -Math.PI / 2 };
const R = REGION.size;

/** The footprint half-extents of a building once it is turned to face `face`. */
const footprint = (bd) => (bd.face === 'E' || bd.face === 'W' ? [bd.d / 2, bd.w / 2] : [bd.w / 2, bd.d / 2]);

/**
 * Everything outside Falenstine's walls, and the extra street furniture inside them: woods and orchards, crop
 * fields, two farmsteads, the roadside inn and stable, watchtowers, a wayside shrine, the fishing hamlet of
 * Saltwick, lamps and signposts along the roads, and wells and planters in the streets. `ctx` carries the city
 * dresser's helpers. Returns what the runtime needs (counts for the tests).
 */
export function dressCountry(world, ctx) {
  const { M, put, light, OX, OZ } = ctx;
  const T = regionTerrain();
  const m = world.models;
  const at = (lx, lz) => world.heightAt(OX + lx, OZ + lz);
  const putAt = (parts, lx, lz, rot = 0, scale = 1, opts) => world.putAt(parts, OX + lx, OZ + lz, rot, scale, opts);
  const stats = { trees: 0, crops: 0, bushes: 0, buildings: 0 };

  const hall = (bd, kind) => {
    const spec = { kind: bd.kind || kind, w: bd.face === 'E' || bd.face === 'W' ? bd.d : bd.w, d: bd.face === 'E' || bd.face === 'W' ? bd.w : bd.d, h: bd.h, v: bd.v, sign: bd.sign };
    put(M.hall(spec), bd.x, at(bd.x, bd.z), bd.z, FACE_ROT[bd.face]);
    const [hw, hd] = footprint(bd);
    world.box(OX + bd.x, OZ + bd.z, hw, hd);
    stats.buildings++;
    return { hw, hd };
  };
  const doorLight = (bd, y = 3.6) => {
    const dir = { E: [1, 0], W: [-1, 0], S: [0, 1], N: [0, -1] }[bd.face];
    const [hw, hd] = footprint(bd);
    light(bd.x + dir[0] * (hw + 0.8) + dir[1] * 2, y + at(bd.x, bd.z), bd.z + dir[1] * (hd + 0.8) + dir[0] * 2);
  };

  /* ----------------------------------- the woods ----------------------------------- */
  for (let rz = 10; rz < R - 10; rz += 4) {
    for (let rx = 10; rx < R - 10; rx += 4) {
      const i = rz * R + rx;
      const f = T.forest[i];
      if (f < 0.28) continue;
      const hsh = hash3(rx, 7, rz, 401);
      if (hsh > (f - 0.15) * 1.05) continue;
      const lx = rx - REGION.offX + (hash3(rx, 1, rz, 402) - 0.5) * 2.8;
      const lz = rz - REGION.offZ + (hash3(rx, 2, rz, 403) - 0.5) * 2.8;
      const h = T.H[i];
      if (h < 1.1) continue;
      const north = lz < -70 || h > V.ground + 2.8;
      const set = north && hash3(rx, 3, rz, 404) > 0.3 ? m.pines : m.oaks;
      const sc = 0.95 + hash3(rx, 4, rz, 405) * 0.55;
      putAt(pick(set, rx + rz), lx, lz, hash3(rx, 5, rz, 406) * 6.28, sc);
      world.circle(OX + lx, OZ + lz, 0.5 * sc);
      stats.trees++;
      // Undergrowth under the trees.
      if (hash3(rx, 6, rz, 407) > 0.55) {
        const ox = (hash3(rx, 8, rz, 408) - 0.5) * 3.4;
        const oz = (hash3(rx, 9, rz, 409) - 0.5) * 3.4;
        const u = hash3(rx, 10, rz, 410);
        const list = u > 0.6 ? m.ferns : u > 0.3 ? m.bushes : m.tuftsForest;
        putAt(pick(list, rx), lx + ox, lz + oz, u * 6, 1);
        stats.bushes++;
      }
    }
  }
  // Wildflowers and bushes in the open meadow.
  for (let rz = 12; rz < R - 12; rz += 5) {
    for (let rx = 12; rx < R - 12; rx += 5) {
      const i = rz * R + rx;
      if (T.forest[i] > 0.1 || T.pathMask[i] > 0 || T.H[i] < 1.2 || T.zone[i] !== 1 || T.roadD[i] < 4) continue;
      const lx = rx - REGION.offX;
      const lz = rz - REGION.offZ;
      if (FIELDS.some((f) => lx >= f.rect[0] - 2 && lx < f.rect[2] + 2 && lz >= f.rect[1] - 2 && lz < f.rect[3] + 2)) continue;
      if (YARDS.some((y) => lx >= y.rect[0] - 2 && lx < y.rect[2] + 2 && lz >= y.rect[1] - 2 && lz < y.rect[3] + 2)) continue;
      const hsh = hash3(rx, 11, rz, 411);
      if (hsh > 0.72) putAt(pick(m.flowers, rx + rz), lx + hsh, lz - hsh, hsh * 6, 1);
      else if (hsh > 0.64) putAt(pick(m.bushes, rx), lx, lz, hsh * 9, 1);
      else if (hsh < 0.1) putAt(pick(m.rocks, rx + rz), lx, lz, hsh * 40, 0.8 + hsh * 3);
    }
  }

  /* ------------------------------ fields and orchards ------------------------------ */
  for (const field of FIELDS) {
    const [x0, z0, x1, z1] = field.rect;
    const ripe = field.crop === 'wheat';
    for (let z = z0 + 1; z < z1 - 0.5; z += 2) {
      for (let x = x0 + 1; x < x1 - 0.5; x += 2) {
        const hsh = hash3(Math.floor(x), 12, Math.floor(z), 412);
        const list = ripe ? m.wheat : m.wheatGreen;
        putAt(list[Math.floor(hsh * list.length)], x + (hsh - 0.5) * 0.6, z, hsh * 6, 1, { cover: true });
        stats.crops++;
      }
    }
    // A fence round the field, open on the side facing the road.
    const gap = [OX + (x0 + x1) / 2 - 3, OX + (x0 + x1) / 2 + 3, OZ + z0 - 1, OZ + z0 + 1];
    world.fenceLine(OX + x0 - 1, OZ + z0 - 1, OX + x1 + 1, OZ + z0 - 1, [gap]);
    world.fenceLine(OX + x1 + 1, OZ + z0 - 1, OX + x1 + 1, OZ + z1 + 1);
    world.fenceLine(OX + x1 + 1, OZ + z1 + 1, OX + x0 - 1, OZ + z1 + 1);
    world.fenceLine(OX + x0 - 1, OZ + z1 + 1, OX + x0 - 1, OZ + z0 - 1);
    putAt(m.scarecrow, (x0 + x1) / 2, (z0 + z1) / 2, 0.5, 1.3);
    world.circle(OX + (x0 + x1) / 2, OZ + (z0 + z1) / 2, 0.4);
  }
  for (const o of ORCHARDS) {
    const [x0, z0, x1, z1] = o.rect;
    for (let z = z0; z < z1; z += o.gap) {
      for (let x = x0; x < x1; x += o.gap) {
        const hsh = hash3(Math.floor(x), 13, Math.floor(z), 413);
        if (at(x, z) < 1.2) continue;
        putAt(pick(m.oaks, Math.floor(x + z)), x + (hsh - 0.5), z, hsh * 6, 0.72);
        world.circle(OX + x, OZ + z, 0.4);
        stats.trees++;
        if (hsh > 0.5) putAt(pick(m.flowers, Math.floor(x)), x + 2, z + 2, 0, 1);
      }
    }
  }

  /* ----------------------------------- farmsteads ----------------------------------- */
  for (const farm of FARMS) {
    hall(farm.house, 'house');
    doorLight(farm.house);
    hall(farm.barn, 'warehouse');
    const [px0, pz0, px1, pz1] = farm.pen;
    world.fenceLine(OX + px0, OZ + pz0, OX + px1, OZ + pz0);
    world.fenceLine(OX + px1, OZ + pz0, OX + px1, OZ + pz1);
    world.fenceLine(OX + px1, OZ + pz1, OX + px0, OZ + pz1, [[OX + (px0 + px1) / 2 - 1.6, OX + (px0 + px1) / 2 + 1.6, OZ + pz1 - 1, OZ + pz1 + 1]]);
    world.fenceLine(OX + px0, OZ + pz1, OX + px0, OZ + pz0);
    for (let k = 0; k < 4; k++) {
      putAt(m.hay, farm.barn.x - 4 + k * 2.2, farm.barn.z + farm.barn.d / 2 + 2.6, k, 1.2);
      world.circle(OX + farm.barn.x - 4 + k * 2.2, OZ + farm.barn.z + farm.barn.d / 2 + 2.6, 0.5);
    }
    putAt(pick(m.barrel, 1), farm.house.x + farm.house.w / 2 + 1.2, farm.house.z + 1.5, 0, 1);
    putAt(pick(m.crate, 1), farm.house.x + farm.house.w / 2 + 1.2, farm.house.z + 2.6, 0.4, 1);
    putAt(m.well, farm.house.x - farm.house.w / 2 - 3, farm.house.z + 3, 0, 1);
    world.circle(OX + farm.house.x - farm.house.w / 2 - 3, OZ + farm.house.z + 3, 0.8);
  }

  /* ------------------------------ the roadside inn ------------------------------ */
  hall(INN.inn);
  doorLight(INN.inn, 3.8);
  hall(INN.stable);
  doorLight(INN.stable, 3.4);
  for (const [dx, dz, k] of [[-9.6, 5.5, 0], [-9.6, 7, 1], [-11, 6.2, 2]]) {
    putAt(k % 2 ? pick(m.barrel, k) : pick(m.crate, k), INN.inn.x + dx, INN.inn.z + dz, k, 1);
  }
  for (let k = 0; k < 5; k++) {
    putAt(m.hay, INN.stable.x + 6 + k * 1.6, INN.stable.z + 7.5, k, 1.1);
    world.circle(OX + INN.stable.x + 6 + k * 1.6, OZ + INN.stable.z + 7.5, 0.45);
  }
  world.fenceLine(OX + 80, OZ + 14, OX + 114, OZ + 14);
  world.fenceLine(OX + 80, OZ + 14, OX + 80, OZ - 6);
  world.fenceLine(OX + 80, OZ - 6, OX + 114, OZ - 6);

  /* ------------------------------- towers and the shrine ------------------------------- */
  for (const t of TOWERS) {
    put(M.tower(t.r, t.h, 'red', true), t.x, at(t.x, t.z), t.z);
    world.circle(OX + t.x, OZ + t.z, t.r + 0.3);
    light(t.x, at(t.x, t.z) + t.h + 1, t.z, 0xffd9a0);
    for (const dx of [-5, 5]) {
      world.lamp(OX + t.x + dx, OZ + t.z + 3.2);
    }
  }
  // The peddler's stall by the first tower.
  put(M.stall(0x3f7a8a, 2), 156, at(156, -36), -36, 0.3);
  world.box(OX + 156, OZ - 36, 3, 2);
  putAt(pick(m.crate, 3), 159.4, -33, 0.5, 1);
  putAt(pick(m.barrel, 3), 152.6, -33.4, 0, 1);
  put(M.statue(), SHRINE.x, at(SHRINE.x, SHRINE.z), SHRINE.z, 0.3, 1.2);
  world.box(OX + SHRINE.x, OZ + SHRINE.z, 1.8, 1.8);
  for (let k = 0; k < 10; k++) {
    const a = (k / 10) * Math.PI * 2;
    putAt(pick(m.flowers, k), SHRINE.x + Math.cos(a) * 4.4, SHRINE.z + Math.sin(a) * 4.4, 0, 1);
  }
  for (const dx of [-3.4, 3.4]) world.torch(OX + SHRINE.x + dx, OZ + SHRINE.z + 4.2);
  for (const dx of [-3.5, 3.5]) putAt(pick(m.rocks, 2), SHRINE.x + dx, SHRINE.z - 3.2, dx, 1.2);

  /* -------------------------------- Saltwick, the hamlet -------------------------------- */
  for (const hut of HAMLET.huts) {
    hall(hut, 'house');
    doorLight(hut, 3.2);
  }
  putAt(m.well, HAMLET.well.x, HAMLET.well.z, 0, 1);
  world.circle(OX + HAMLET.well.x, OZ + HAMLET.well.z, 0.8);
  for (const [dx, dz, k] of [[-86, 204, 0], [-84, 205.4, 1], [-52, 190, 2], [-55, 191.6, 3], [-74, 222, 4], [-72.4, 223, 5]]) {
    putAt(k % 2 ? pick(m.barrel, k) : pick(m.crate, k), dx, dz, k * 0.8, 1);
    world.circle(OX + dx, OZ + dz, 0.5);
  }
  for (const [bx, bz, rot] of BOATS) {
    put(M.boat(), bx, at(bx, bz), bz, rot);
    world.box(OX + bx, OZ + bz, 4, 1.8);
  }
  for (const [lx, lz] of [[-94, 207], [-44, 214], [-72, 196]]) world.lamp(OX + lx, OZ + lz);

  /* ---------------------------------- the roads ---------------------------------- */
  // Signposts outside each gate, lamps at the gates and along the cobbled stretches, milestones along the rest.
  for (const [sx, sz] of SIGNPOSTS) {
    putAt(m.sign, sx, sz, 0, 1);
    world.circle(OX + sx, OZ + sz, 0.25);
  }
  putAt(m.sign, 136, -46, 0.4, 1);
  putAt(m.sign, 134, -6, 0, 1);
  for (const g of Object.values(GATES)) {
    const [ox, oz] = g.out;
    for (const side of [-1, 1]) {
      const px = g.x + ox * 9 + (oz !== 0 ? side * 9 : 0);
      const pz = g.z + oz * 9 + (ox !== 0 ? side * 9 : 0);
      world.lamp(OX + px, OZ + pz);
    }
  }
  for (const road of roadLines()) {
    let acc = 0;
    let k = 0;
    for (let i = 0; i < road.line.length - 1; i++) {
      const [ax, az] = road.line[i];
      const [bx, bz] = road.line[i + 1];
      const len = Math.hypot(bx - ax, bz - az);
      acc += len;
      if (acc < (road.cobble > 0 ? 26 : 46)) continue;
      acc = 0;
      const nx = -(bz - az) / (len || 1);
      const nz = (bx - ax) / (len || 1);
      const side = k++ % 2 ? 1 : -1;
      const px = ax + nx * side * (road.half + 1.6);
      const pz = az + nz * side * (road.half + 1.6);
      const outside = px < V.city.x0 - 8 || px > V.city.x1 + 8 || pz < V.city.z0 - 8;
      if (outside && lenFromStart(road, i) < road.cobble) world.lamp(OX + px, OZ + pz);
      else if (outside) putAt(pick(m.rocks, k), px, pz, k, 0.45);
    }
  }

  /* ------------------------------ street furniture in the city ------------------------------ */
  for (const [wx, wz] of WELLS) {
    putAt(m.well, wx, wz, 0, 1);
    world.circle(OX + wx, OZ + wz, 0.8);
  }
  for (const row of PLANTER_ROWS) {
    row.zs.forEach((z, j) => {
      putAt(pick(m.pots, j), row.x, z, 0, 1.1);
      putAt(pick(m.flowers, j + 2), row.x + (row.x < 130 ? -0.8 : 0.8), z, 0, 1);
    });
  }
  // Lamps along the north lane and the two gate lanes.
  for (let x = 84; x < 180; x += 14) if (Math.abs(x - 130) > 8) world.lamp(OX + x, OZ + 33.7);
  for (let x = 38; x < 80; x += 14) {
    world.lamp(OX + x, OZ + 99.4);
    world.lamp(OX + x, OZ + 104.6);
  }
  for (let x = 190; x < 246; x += 14) {
    world.lamp(OX + x, OZ + 99.4);
    world.lamp(OX + x, OZ + 103.6);
  }
  const plan = ctx.plan;
  const free = (lx, lz) => {
    const c = plan.cls[Math.floor(lz) * V.w + Math.floor(lx)];
    return c === CELL.ROAD || c === CELL.GROUND || c === CELL.QUAY || c === CELL.LAWN;
  };
  for (const pole of BANNER_POLES) {
    if (!free(pole.x, pole.z)) continue;
    put(M.bannerPole(pole.c), pole.x, at(pole.x, pole.z), pole.z, 0, 0.8);
    world.circle(OX + pole.x, OZ + pole.z, 0.25);
    stats.banners = (stats.banners || 0) + 1;
  }
  for (const bn of BENCH_CANDIDATES) {
    if (!free(bn.x, bn.z) || !free(bn.x + Math.cos(bn.rot) * 2.2, bn.z - Math.sin(bn.rot) * 2.2) || !free(bn.x - Math.cos(bn.rot) * 2.2, bn.z + Math.sin(bn.rot) * 2.2)) continue;
    put(M.bench(), bn.x, at(bn.x, bn.z), bn.z, bn.rot, 0.8);
    world.box(OX + bn.x, OZ + bn.z, 1.2, 1.2);
    stats.benches = (stats.benches || 0) + 1;
  }
  return stats;
}

/** Distance along a road polyline to its i-th point. */
function lenFromStart(road, i) {
  let s = 0;
  for (let k = 0; k < i; k++) s += Math.hypot(road.line[k + 1][0] - road.line[k][0], road.line[k + 1][1] - road.line[k][1]);
  return s;
}
