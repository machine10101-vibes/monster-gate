import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import * as THREE from 'three';
import { TILE } from '../src/engine/materials.js';
import { buildTerrainMeshes, featherGround, ZONE } from '../src/world/terrain.js';
import { buildDesertModels } from '../src/world/desertProps.js';
import { buildRock, leafColor } from '../src/world/models.js';
import { kitFor } from '../src/world/enrich.js';
import { World } from '../src/world/world.js';

const src = (rel) => readFileSync(new URL('../' + rel, import.meta.url), 'utf8');

/** A small land: `h(x, z)` gives each cell's height, `t(x, z)` its top tile. */
function land(w, d, h, t = () => TILE.GRASS) {
  const H = new Float32Array(w * d);
  const top = new Uint16Array(w * d);
  const tint = new Float32Array(w * d * 3).fill(1);
  const zone = new Uint8Array(w * d).fill(ZONE.FIELD);
  for (let z = 0; z < d; z++)
    for (let x = 0; x < w; x++) {
      H[z * w + x] = h(x, z);
      top[z * w + x] = t(x, z);
      tint[(z * w + x) * 3] = t(x, z) === TILE.SAND ? 0.5 : 1;
    }
  return { H, top, tint, zone };
}

function vertexCount(parts) {
  let n = 0;
  for (const part of parts) {
    const geo = part.geo;
    n += geo.getAttribute ? geo.getAttribute('position').count : geo.p.length / 3;
  }
  return n;
}

test('a three-step staircase leaves no hole between the top step and the middle one', () => {
  // Columns x=0..2 stand at 3, x=3..5 at 2 and x=6..8 at 1, but only for z >= 4: in front of them the ground is
  // one lower again. At the corner where the three heights meet, the middle step welds down to the lowest
  // and the top step only to the middle, which used to open a triangle of sky between them.
  const w = 9;
  const d = 9;
  const data = land(w, d, (x, z) => (x < 3 ? 3 : x < 6 ? 2 : 1) - (z < 4 ? 1 : 0));
  assert.equal(skyThrough(data, w, d), 0, 'sight lines that pass through the hillside to the sky');
});

/**
 * Looks at the land the way the game camera does, steeply from above, from eight sides, at a grid of points
 * across its middle. Faces are one-sided as in the game, so a line of sight that slips through a crack in
 * the mesh meets nothing and counts as sky.
 */
function skyThrough(data, w, d) {
  const group = buildTerrainMeshes(data, new THREE.MeshBasicMaterial({ side: THREE.FrontSide }), { width: w, depth: d });
  group.updateMatrixWorld(true);
  const ray = new THREE.Raycaster();
  const pitch = 0.92;
  let sky = 0;
  for (let az = 0; az < 8; az++) {
    const a = (az / 8) * Math.PI * 2 + 0.2;
    const dir = new THREE.Vector3(Math.cos(a) * Math.cos(pitch), -Math.sin(pitch), Math.sin(a) * Math.cos(pitch));
    for (let z = 2; z <= d - 2; z += 0.07) {
      for (let x = 2; x <= w - 2; x += 0.07) {
        // Aim at the ground itself, so a sound mesh is always in the way.
        const target = new THREE.Vector3(x, data.H[Math.floor(z) * w + Math.floor(x)] - 0.5, z);
        ray.set(target.clone().addScaledVector(dir, -20), dir);
        ray.far = 60;
        if (!ray.intersectObject(group, true).length) sky++;
      }
    }
  }
  return sky;
}

test('ledge walls lean back onto the cell edge so no slot of sky runs along their top', () => {
  const terrain = src('src/world/terrain.js');
  assert.match(terrain, /const lean = seg === 0 && !offTile \? 0\.04 : 0/);
  // A one-cell pillar: every wall's top course must reach the pillar's own edge (x or z of 4 or 5).
  const data = land(9, 9, (x, z) => (x === 4 && z === 4 ? 4 : 1), () => TILE.STONE);
  const group = buildTerrainMeshes(data, new THREE.MeshBasicMaterial(), { width: 9, depth: 9 });
  let top = 0;
  let onEdge = 0;
  group.traverse((o) => {
    const pos = o.geometry?.getAttribute('position');
    const nor = o.geometry?.getAttribute('normal');
    if (!pos) return;
    for (let i = 0; i < pos.count; i++) {
      if (Math.abs(nor.getY(i)) > 0.5 || Math.abs(pos.getY(i) - 4.04) > 0.03) continue;
      top++;
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const near = (v) => Math.abs(v - 4) < 0.011 || Math.abs(v - 5) < 0.011;
      if (nor.getX(i) !== 0 ? near(x) : near(z)) onEdge++;
    }
  });
  assert.ok(top >= 8, `found ${top} wall-top vertices`);
  assert.equal(onEdge, top, 'every wall top sits on the cell edge');
});

test('furrows and brick courses are not turned from cell to cell', () => {
  const data = land(8, 8, () => 1, () => TILE.FARMLAND);
  const group = buildTerrainMeshes(data, new THREE.MeshBasicMaterial(), { width: 8, depth: 8 });
  // The tile corner that lands on each cell's low-x, low-z corner: one and the same for the whole field.
  const corners = new Set();
  let cells = 0;
  group.traverse((o) => {
    const uv = o.geometry?.getAttribute('uv');
    const nor = o.geometry?.getAttribute('normal');
    const pos = o.geometry?.getAttribute('position');
    if (!uv) return;
    for (let i = 0; i + 3 < uv.count; i += 4) {
      if (nor.getY(i) < 0.9) continue;
      let k = i;
      for (let j = i + 1; j < i + 4; j++) if (pos.getX(j) + pos.getZ(j) < pos.getX(k) + pos.getZ(k)) k = j;
      corners.add(uv.getX(k).toFixed(4) + ',' + uv.getY(k).toFixed(4));
      cells++;
    }
  });
  assert.ok(cells >= 64, `${cells} top faces`);
  assert.equal(corners.size, 1, 'every furrow cell is laid the same way round');
});

test('loose ground feathers into its neighbour, the same for everyone, and leaves the land itself alone', () => {
  const w = 24;
  const d = 24;
  const make = () => land(w, d, () => 1, (x) => (x < 12 ? TILE.GRAVEL : TILE.SAND));
  const data = make();
  const before = { top: data.top.slice(), tint: data.tint.slice() };
  const a = featherGround(data, w, d, 144, -288);
  const b = featherGround(make(), w, d, 144, -288);
  assert.deepEqual(data.top, before.top, 'the land keeps its own tiles');
  assert.deepEqual(data.tint, before.tint, 'and its own colours');
  assert.deepEqual(a.top, b.top, 'the drawn edge is the same on every client');
  let crossed = 0;
  let deep = 0;
  for (let z = 0; z < d; z++)
    for (let x = 0; x < w; x++) {
      const i = z * w + x;
      if (a.top[i] === data.top[i]) continue;
      crossed++;
      if (x < 10 || x > 13) deep++;
      assert.equal(a.tint[i * 3], a.top[i] === TILE.SAND ? 0.5 : 1, 'a swapped cell takes the colour with the tile');
    }
  assert.ok(crossed >= 8, `${crossed} cells cross the line`);
  assert.equal(deep, 0, 'none of them further than two cells from it');
  // A different place in the world gets a different edge.
  const elsewhere = featherGround(make(), w, d, 0, 0);
  assert.notDeepEqual(elsewhere.top, a.top);
});

test('worked ground, water and cliffs keep their edges', () => {
  const w = 16;
  const d = 16;
  for (const hard of [TILE.PATH, TILE.COBBLE, TILE.FARMLAND, TILE.BRICK, TILE.FLAGSTONE, TILE.LAVA]) {
    const data = land(w, d, () => 1, (x) => (x < 8 ? hard : TILE.GRASS));
    assert.deepEqual(featherGround(data, w, d).top, data.top, `tile ${hard} is not feathered`);
  }
  const cliff = land(w, d, (x) => (x < 8 ? 4 : 1), (x) => (x < 8 ? TILE.STONE : TILE.GRASS));
  assert.deepEqual(featherGround(cliff, w, d).top, cliff.top, 'a cliff is not a border to blur');
  const flowers = land(w, d, () => 1, (x) => (x < 8 ? TILE.FLOWER_GRASS : TILE.GRASS));
  assert.deepEqual(featherGround(flowers, w, d).top, flowers.top, 'flower grass and grass are one meadow');
  const world = src('src/world/world.js');
  assert.match(world, /feather: true/, 'the open world asks for feathered ground');
  // Dens and arenas are laid out by hand and do not.
  assert.doesNotMatch(src('src/world/colosseum.js'), /feather/);
});

test('desert cacti, scrub and buttes are whole models, not a few stray voxels', () => {
  const D = buildDesertModels();
  for (const c of D.cactus) assert.ok(vertexCount(c) > 1500, `cactus has a trunk (${vertexCount(c)} vertices)`);
  for (const s of D.scrub) assert.ok(vertexCount(s) > 400, `scrub has twigs (${vertexCount(s)} vertices)`);
  // Buttes are cut from whole faces, so their size says more than a count of corners does.
  for (const b of D.buttes) {
    const box = new THREE.Box3();
    for (const p of b) {
      p.geo.computeBoundingBox();
      box.union(p.geo.boundingBox);
    }
    const size = box.getSize(new THREE.Vector3());
    assert.ok(size.y > 4 && size.x > 3.8 && size.z > 3.8, `butte stands over the sand (${size.x.toFixed(1)} x ${size.y.toFixed(1)} x ${size.z.toFixed(1)} m)`);
    assert.ok(vertexCount(b) > 1500, `butte has rock (${vertexCount(b)} vertices)`);
  }
  const props = src('src/world/desertProps.js');
  assert.doesNotMatch(props, /Math\.abs\(hash3\([^)]*\)\) % arr\.length/, 'the palette pick that always missed is gone');
});

test('the desert grows its own bleached snags and sandstone, not snow-capped trees and mossy rock', () => {
  const D = buildDesertModels();
  assert.equal(D.deadTrees.length, 3, 'as many snags as the arctic set they replace, so the same spots hold a tree');
  assert.equal(D.deadTrees.treeType ?? D.deadTrees[0].treeType, 'frostwillow', 'they can still be felled as before');
  const w = Object.create(World.prototype);
  w.makeModels();
  const oasis = kitFor('oasis', w.models);
  const arctic = kitFor('arctic', w.models);
  const snowy = new Set(w.models.arctic.deadTrees);
  assert.ok(!oasis.trees.some((t) => snowy.has(t)), 'no arctic snag in the oasis kit');
  assert.ok(arctic.trees.some((t) => snowy.has(t)), 'the arctic keeps its own');
  assert.ok(!oasis.rocks.some((r) => w.models.rocks.includes(r)), 'desert rocks are sandstone');
  assert.equal(oasis.rocks.length, w.models.rocks.length * 2 + w.models.boulders.length, 'and as many as before');
  // Sandstone carries no green.
  const colours = (parts) => {
    const out = [];
    for (const part of parts) {
      const c = part.geo.getAttribute ? part.geo.getAttribute('color').array : part.geo.c;
      for (let i = 0; i < c.length; i += 3) out.push([c[i], c[i + 1], c[i + 2]]);
    }
    return out;
  };
  const green = (list) => list.filter(([r, g, b]) => g > r * 1.15 && g > b * 1.15).length;
  assert.equal(green(colours(buildRock(1, false, 'sand'))), 0);
  assert.ok(green(colours(buildRock(1, false))) > 0, 'fieldstone still wears its moss');
});

test('foliage is shaded in clumps, lit on the crown and dark underneath', () => {
  const pal = [0x2f8a3f, 0x3f9f47, 0x57b650, 0x76cc5c];
  const lum = (c) => ((c >> 16) & 255) * 0.3 + ((c >> 8) & 255) * 0.59 + (c & 255) * 0.11;
  let low = 0;
  let high = 0;
  const n = 400;
  for (let i = 0; i < n; i++) {
    low += lum(leafColor(pal, i % 20, 1, Math.floor(i / 20), 7, 0.05));
    high += lum(leafColor(pal, i % 20, 13, Math.floor(i / 20), 7, 0.95));
  }
  assert.ok(high / n > (low / n) * 1.35, `crown ${Math.round(high / n)} vs underside ${Math.round(low / n)}`);
  assert.equal(leafColor(pal, 3, 4, 5, 7, 0.5), leafColor(pal, 3, 4, 5, 7, 0.5), 'the same leaf is the same colour every time');
  for (const file of ['src/world/models.js', 'src/world/treeModels.js']) assert.match(src(file), /leafColor\(/);
});

test('the terrain shader adds world-space ground detail and unstretches steep slopes', () => {
  const mats = src('src/engine/materials.js');
  assert.match(mats, /export const GROUND_DETAIL_GLSL/);
  assert.match(mats, /diffuseColor \*= groundSample\(map, vMapUv, vCloudWorld\)/);
  assert.match(mats, /groundDetail\(diffuseColor\.rgb, vCloudWorld, vMapUv\)/);
  // Detail hangs on world position only: no clock, no per-client value.
  const glsl = mats.slice(mats.indexOf('export const GROUND_DETAIL_GLSL'), mats.indexOf('Cheap lava emissive'));
  assert.doesNotMatch(glsl, /uTime|uCloudTime|Math\.random/);
  assert.match(glsl, /textureGrad/);
});

test('the surf is a thin line with broken lace, not one solid band', () => {
  const world = src('src/world/world.js');
  assert.match(world, /foam = max\(\(1\.0-smoothstep\(\.015,\.075,d\)\)\*\.9, foamLace\(.+cover\)\)/);
  assert.match(src('src/world/waterDetail.js'), /float foamLace\(vec2 p, float cover\)/);
  assert.doesNotMatch(world, /float foam = smoothstep\(0\.48, 0\.04, d\)/);
});

test("Windward Haven's cottages are voxel houses", () => {
  const village = src('src/world/fishingVillage.js');
  assert.match(village, /buildHouse\(/);
  assert.doesNotMatch(village, /ConeGeometry/);
});
