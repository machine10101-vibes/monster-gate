import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { W, CORNER_LAP, generateTile, buildTerrainMeshes, rolledCorners, rolledHeight } from '../src/world/terrain.js';
import { openSouthPass } from '../src/world/southford.js';
import { openRingPasses } from '../src/world/ring.js';

/** Wall vertices (horizontal normals) of a built tile, keyed by the wall's facing. */
function walls(data) {
  const out = [];
  buildTerrainMeshes(data, new THREE.MeshBasicMaterial()).traverse((m) => {
    const pos = m.geometry?.attributes?.position;
    const nor = m.geometry?.attributes?.normal;
    if (!pos || !nor) return;
    for (let i = 0; i < pos.count; i++) {
      if (Math.abs(nor.getY(i)) > 0.1) continue;
      out.push({ x: pos.getX(i), y: pos.getY(i), z: pos.getZ(i), nx: Math.round(nor.getX(i)), nz: Math.round(nor.getZ(i)) });
    }
  });
  return out;
}

test('terrace walls run past outer corners so no sky slit shows down the corner', () => {
  const oak = generateTile();
  openSouthPass(oak);
  openRingPasses(oak);
  const vs = walls(oak);
  const H = (x, z) => oak.H[z * W + x];
  // The Oakhollow step at (92, 64) drops 2 to the east, the south and the south-east.
  assert.ok(H(92, 64) - H(93, 64) > 1.5 && H(92, 64) - H(92, 65) > 1.5);
  const near = (v, x, z) => Math.abs(v.x - x) < 0.006 && Math.abs(v.z - z) < 0.006;
  // East-facing wall reaches past the cell's south edge, and the south-facing wall past its east edge.
  assert.ok(vs.some((v) => v.nx === 1 && near(v, 92 + 1.04, 64 + 0.5 + 0.5 + CORNER_LAP)), 'east wall laps the corner');
  assert.ok(vs.some((v) => v.nz === 1 && near(v, 92 + 0.5 + 0.5 + CORNER_LAP, 64 + 1.04)), 'south wall laps the corner');
  assert.ok(CORNER_LAP > 0.04, 'the lap is wider than the 0.04 gap it closes');
  // Straight runs keep exact cell-width walls: plenty of wall ends still sit on whole cell edges.
  const exact = vs.filter((v) => (v.nx !== 0 ? Math.abs(v.z - Math.round(v.z)) < 0.002 : Math.abs(v.x - Math.round(v.x)) < 0.002)).length;
  assert.ok(exact > vs.length * 0.5, 'interior walls are unchanged');
});

test('a bank that crosses the plan at an angle is lit as one slope, not as a row of teeth', () => {
  // Grass one unit higher north-west of the diagonal x + z = W: a staircase of one-unit steps on the plan.
  const n = W * W;
  const data = { H: new Float32Array(n), zone: new Uint8Array(n), top: new Uint8Array(n), tint: new Float32Array(n * 3).fill(1) };
  for (let z = 0; z < W; z++) for (let x = 0; x < W; x++) data.H[z * W + x] = x + z < W ? 4 : 3;
  const at = new Map();
  buildTerrainMeshes(data, new THREE.MeshBasicMaterial()).traverse((m) => {
    const pos = m.geometry?.attributes?.position;
    const nor = m.geometry?.attributes?.normal;
    if (!pos || !nor) return;
    for (let i = 0; i < pos.count; i++) {
      if (nor.getY(i) < 0.3) continue;
      const x = Math.round(pos.getX(i));
      const z = Math.round(pos.getZ(i));
      if (x < 40 || z < 40 || x > 104 || z > 104) continue;
      const key = `${x},${z},${pos.getY(i).toFixed(2)}`;
      if (!at.has(key)) at.set(key, []);
      at.get(key).push([nor.getX(i), nor.getY(i), nor.getZ(i)]);
    }
  });
  let shared = 0;
  let leaning = 0;
  for (const [key, list] of at) {
    // Every top that meets at a corner faces the same way there: no seam of light between two cells of one slope.
    for (const v of list) for (let k = 0; k < 3; k++) assert.ok(Math.abs(v[k] - list[0][k]) < 1e-6, `one facing at ${key}`);
    if (list.length > 1) shared += 1;
    const [x, z] = key.split(',').map(Number);
    if (list[0][1] < 0.999) {
      leaning += 1;
      // The slope faces down the bank, south-east, evenly: as much east as south.
      assert.ok(list[0][0] > 0 && list[0][2] > 0 && Math.abs(list[0][0] - list[0][2]) < 0.12, `the bank faces south-east at ${key}`);
      assert.ok(Math.abs(x + z - W) <= 2, 'only the bank leans');
    } else assert.ok(Math.abs(x + z - W) >= 1, `level ground faces up at ${key}`);
  }
  assert.ok(shared > 500 && leaning > 100, `corners checked: ${shared} shared, ${leaning} on the bank`);
});

test('the wedges that close a staircase of turf are part of the slope, not a row of dark walls', () => {
  // Where a welded slope steps down, a small wedge closes the gap between two cells. Drawn as an earth wall lit
  // from the side, every wedge stood out dark against the lit grass around it: saw teeth up each grassy bank.
  // On turf it now leans with the slope (60 degrees up) and wears the top's ground.
  const oak = generateTile();
  openSouthPass(oak);
  openRingPasses(oak);
  // The game's ground material, so the mesh is built the way the game builds it.
  const ground = new THREE.MeshBasicMaterial();
  ground.userData.ground = true;
  let leaning = 0;
  buildTerrainMeshes(oak, ground).traverse((m) => {
    const nor = m.geometry?.attributes?.normal;
    if (!nor) return;
    for (let i = 0; i < nor.count; i++) {
      if (Math.abs(nor.getY(i) - 0.866) > 0.002) continue;
      const along = Math.abs(nor.getX(i)) + Math.abs(nor.getZ(i));
      if (Math.abs(along - 0.5) < 0.002 && Math.min(Math.abs(nor.getX(i)), Math.abs(nor.getZ(i))) < 0.002) leaning++;
    }
  });
  assert.ok(leaning >= 200, `only ${leaning} wedge corners lean with the slope`);
});

test('rolling grass is drawn on the fold a hunter stands on', () => {
  // rolledHeight reads a cell's two triangles split from its north-west corner to its south-east one. A mesh that
  // chose its fold cell by cell would leave feet above or below the grass on a hillside.
  const n = W * W;
  const data = { smooth: true, H: new Float32Array(n), zone: new Uint8Array(n), top: new Uint8Array(n), tint: new Float32Array(n * 3).fill(1) };
  for (let z = 0; z < W; z++) for (let x = 0; x < W; x++) data.H[z * W + x] = 8 + Math.sin(x * 0.7 + z * 0.5) * 1.5 + Math.cos(z * 0.8 - x * 0.6) * 1.5;
  const corners = rolledCorners(data.H, W, W, () => null);
  const ground = new THREE.MeshBasicMaterial();
  ground.userData.ground = true;
  let checked = 0;
  let worst = 0;
  buildTerrainMeshes(data, ground, { smooth: true }).traverse((m) => {
    const pos = m.geometry?.attributes?.position;
    const nor = m.geometry?.attributes?.normal;
    const ix = m.geometry?.index;
    if (!pos || !nor || !ix) return;
    for (let t = 0; t < ix.count; t += 3) {
      const v = [0, 1, 2].map((k) => ix.getX(t + k));
      if (v.some((i) => nor.getY(i) < 0.3)) continue;
      const mean = (get) => (get(v[0]) + get(v[1]) + get(v[2])) / 3;
      const x = mean((i) => pos.getX(i));
      const z = mean((i) => pos.getZ(i));
      if (x < 20 || z < 20 || x > 124 || z > 124) continue;
      checked++;
      worst = Math.max(worst, Math.abs(mean((i) => pos.getY(i)) - rolledHeight(data.H, data.zone, corners, W, W, x, z)));
    }
  });
  assert.ok(checked > 10000, `${checked} triangles looked at`);
  assert.ok(worst < 0.03, `drawn ground is ${worst.toFixed(3)} off the height stood on`);
});

test("a river's bed hangs a skirt where it crosses a land's border, so the two beds show no crack", () => {
  // Southford's beds are stepped and Glassroad's roll: at the border they differ by up to half a block.
  const n = W * W;
  const data = { H: new Float32Array(n).fill(2), zone: new Uint8Array(n), top: new Uint8Array(n), tint: new Float32Array(n * 3).fill(1) };
  for (let z = 0; z < W; z++) for (let x = 60; x < 66; x++) data.H[z * W + x] = -0.5;
  const ground = new THREE.MeshBasicMaterial();
  ground.userData.ground = true;
  const feet = new Set();
  buildTerrainMeshes(data, ground).traverse((m) => {
    const pos = m.geometry?.attributes?.position;
    if (!pos) return;
    for (let i = 0; i < pos.count; i++) if (pos.getY(i) < -1.1) feet.add(`${Math.round(pos.getX(i))},${Math.round(pos.getZ(i))}`);
  });
  for (const z of [0, W]) for (let x = 60; x <= 66; x++) assert.ok(feet.has(`${x},${z}`), `the bed's edge at ${x},${z} hangs nothing`);
  for (let x = 60; x <= 66; x++) assert.ok(!feet.has(`${x},70`), 'inside the land the bed is one piece');
});
