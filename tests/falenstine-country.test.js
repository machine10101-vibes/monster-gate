import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CELL, FALENSTINE as V, planFalenstine, FALENSTINE_BUILDINGS } from '../src/data/falenstine.js';
import {
  BANNER_POLES, BENCH_CANDIDATES, FARMS, FIELDS, GATES, HAMLET, INN, ORCHARDS, PLANTER_ROWS, PONDS, REGION, REGION_TILES, ROADS, SHRINE, TOWERS, WELLS,
  countryArea, inRegion,
} from '../src/data/falenstineCountry.js';
import { falenstineFolk } from '../src/data/falenstineFolk.js';
import { regionHeight, roadLines, regionTerrain, generateFalenstineLands } from '../src/world/falenstineLand.js';
import { CONTINENTS } from '../src/world/continents.js';
import { zoneAt } from '../server/content.js';

const plan = planFalenstine();
const casindora = CONTINENTS.find((c) => c.id === 'casindora');
const inRect = (r, x, z, pad = 0) => x >= r[0] - pad && x < r[2] + pad && z >= r[1] - pad && z < r[3] + pad;
const roadDist = (x, z) => {
  let best = 99;
  for (const r of roadLines()) for (const [px, pz] of r.line) best = Math.min(best, Math.hypot(px - x, pz - z));
  return best;
};
const footprint = (bd) => {
  const swap = bd.face === 'E' || bd.face === 'W';
  return [bd.x - (swap ? bd.d : bd.w) / 2, bd.z - (swap ? bd.w : bd.d) / 2, bd.x + (swap ? bd.d : bd.w) / 2, bd.z + (swap ? bd.w : bd.d) / 2];
};
const COUNTRY_BUILDINGS = [...FARMS.flatMap((f) => [f.house, f.barn]), INN.inn, INN.stable, ...HAMLET.huts];

test('sixteen tiles of country and city, each named and built', () => {
  assert.equal(REGION.cols * REGION.rows, 16);
  assert.equal(generateFalenstineLands().length, 16);
  const names = new Set(REGION_TILES.flat());
  assert.equal(names.size, 16, 'every tile has its own name');
  for (let r = 0; r < REGION.rows; r++) for (let c = 0; c < REGION.cols; c++) assert.ok(casindora.at(REGION.cx0 + c, REGION.cz0 + r).built);
  assert.equal(zoneAt(V.ox + 330, V.oz - 90, 'over'), 'Falenstine');
});

test('three open gates join the city to the roads, and every road runs inside the region', () => {
  for (const g of Object.values(GATES)) {
    const ix = Math.floor(g.x);
    const iz = Math.floor(g.z);
    assert.ok(plan.walkableAt(ix + g.out[0] * -3 + 0.5, iz + g.out[1] * -3 + 0.5), 'inside the gate is walkable');
  }
  for (const r of ROADS) for (const [x, z] of r.pts) assert.ok(inRegion(V.ox + x, V.oz + z), `${r.id} stays in the region`);
  assert.ok(ROADS.some((r) => r.id === 'kings') && ROADS.length >= 4);
});

test('gate lanes connect to the quay, the avenue and each other', () => {
  const seen = new Set();
  const stack = [[Math.floor(V.spawn.x), Math.floor(V.spawn.z)]];
  seen.add(stack[0].join());
  while (stack.length) {
    const [x, z] = stack.pop();
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const k = `${x + dx},${z + dz}`;
      if (!seen.has(k) && plan.walkableAt(x + dx, z + dz)) {
        seen.add(k);
        stack.push([x + dx, z + dz]);
      }
    }
  }
  for (const [x, z] of [[130, 31], [31, 102], [249, 102], [130, 34], [130, 120]]) assert.ok(seen.has(`${x},${z}`), `${x},${z} is reachable from the quay`);
});

test('ponds, fields and buildings keep clear of the roads and of each other', () => {
  for (const [x, z, r] of PONDS) assert.ok(roadDist(x, z) > r + 5, `pond ${x},${z} is off the road`);
  for (const f of FIELDS) {
    for (const [x, z] of [[f.rect[0], f.rect[1]], [f.rect[2], f.rect[1]], [f.rect[0], f.rect[3]], [f.rect[2], f.rect[3]]]) assert.ok(roadDist(x, z) > 2, `field ${f.id} corner is off the road`);
    for (const [px, pz, pr] of PONDS) assert.ok(!inRect(f.rect, px, pz, pr), 'no pond in a field');
  }
  COUNTRY_BUILDINGS.forEach((bd, i) => {
    const fp = footprint(bd);
    assert.ok(roadDist(bd.x, bd.z) > 4.5, `building ${i} is off the road`);
    for (const f of FIELDS) assert.ok(!(fp[0] < f.rect[2] && fp[2] > f.rect[0] && fp[1] < f.rect[3] && fp[3] > f.rect[1]), `building ${i} is not in a field`);
    COUNTRY_BUILDINGS.slice(i + 1).forEach((o) => {
      const q = footprint(o);
      assert.ok(!(fp[0] < q[2] && fp[2] > q[0] && fp[1] < q[3] && fp[3] > q[1]), 'buildings do not overlap');
    });
    for (const [px, pz, pr] of PONDS) assert.ok(Math.hypot(bd.x - px, bd.z - pz) > pr + 6, 'no building in a pond');
  });
  for (const t of TOWERS) assert.ok(roadDist(t.x, t.z) > 6);
  assert.ok(roadDist(SHRINE.x, SHRINE.z) > 5);
  for (const o of ORCHARDS) for (const [px, pz, pr] of PONDS) assert.ok(!inRect(o.rect, px, pz, pr), 'no pond in an orchard');
});

test('roads are gentle: no step steeper than a hunter can walk', () => {
  for (const r of roadLines()) {
    let prev = null;
    for (let i = 0; i < r.line.length; i += 2) {
      const [x, z] = r.line[i];
      const h = regionHeight(x, z);
      if (prev !== null) assert.ok(Math.abs(h - prev) < 0.9, `${r.id} is smooth at ${x.toFixed(0)},${z.toFixed(0)}`);
      assert.ok(h > 0.9, `${r.id} stays above the water at ${x.toFixed(0)},${z.toFixed(0)}`);
      prev = h;
    }
  }
});

test('the country people stand on dry land, clear of every building', () => {
  const KEYS = ['hollin', 'hollin-hand', 'marrow', 'marrow-hand', 'innkeeper', 'stabler', 'peddler', 'pilgrim', 'watch1', 'watch2', 'scout', 'carter', 'salt-corwin', 'salt-marnie', 'salt-hobb', 'salt-pip', 'salt-wick'];
  const folk = falenstineFolk().filter((p) => KEYS.includes(p.key));
  assert.equal(folk.length, KEYS.length, 'every country person exists');
  for (const p of folk) {
    assert.ok(regionHeight(p.lx, p.lz) > 1.0, `${p.key} is on dry land`);
    for (const bd of COUNTRY_BUILDINGS) {
      const fp = footprint(bd);
      assert.ok(!inRect(fp, p.lx, p.lz, 0.3), `${p.key} is not inside a building`);
    }
    for (const [px, pz, pr] of PONDS) assert.ok(Math.hypot(p.lx - px, p.lz - pz) > pr + 1, `${p.key} is not in a pond`);
    assert.equal(typeof countryArea(p.lx, p.lz), 'string');
  }
});

test('street furniture stands on open city ground', () => {
  const open = (x, z) => [CELL.ROAD, CELL.GROUND, CELL.QUAY, CELL.LAWN].includes(plan.cls[Math.floor(z) * V.w + Math.floor(x)]);
  for (const [x, z] of WELLS) assert.ok(open(x, z), `well ${x},${z}`);
  for (const row of PLANTER_ROWS) for (const z of row.zs) assert.ok(open(row.x, z), `planter ${row.x},${z}`);
  for (const p of BANNER_POLES) assert.ok(open(p.x, p.z), `banner ${p.x},${p.z}`);
  assert.ok(BENCH_CANDIDATES.length >= 16);
  for (const bd of FALENSTINE_BUILDINGS) for (const [x, z] of WELLS) assert.ok(!(Math.abs(x - bd.x) < bd.w / 2 + 1 && Math.abs(z - bd.z) < bd.d / 2 + 1), `well ${x},${z} is clear of ${bd.id}`);
});

test('the terrain keeps its woods off the roads, the fields and the walls', () => {
  const t = regionTerrain();
  let woods = 0;
  for (let i = 0; i < t.forest.length; i++) {
    if (t.forest[i] > 0.3) {
      woods++;
      assert.ok(t.pathMask[i] === 0, 'no wood on a road');
    }
  }
  assert.ok(woods > 5000, 'there are real woods');
});
