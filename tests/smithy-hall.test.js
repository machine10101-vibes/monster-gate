import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import * as THREE from 'three';
import { SMITHY_SIZE, SMITHY_SPOTS, placeSmithy } from '../src/world/smithy.js';
import { OAK_TRAINER_CAMPS, campFacing } from '../src/world/trainerCamps.js';
import { TOWN } from '../src/world/terrain.js';
import { CELL, FALENSTINE_BUILDINGS, planFalenstine } from '../src/data/falenstine.js';
import { GILANTRE_SPOTS } from '../src/world/gilantre.js';

const src = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');

/** Enough of a world to stand a smithy in: it records colliders and takes meshes. */
function fakeWorld() {
  const part = { geo: new THREE.BufferGeometry(), kind: 'solid' };
  return {
    boxes: [], circles: [], marks: [], lightSpots: [],
    mats: { solid: {}, glow: {}, window: {} },
    models: { forge: [part], anvil: [part] },
    group: { add() {} },
    heightAt: () => 3,
    box(x, z, hw, hd) { this.boxes.push({ x, z, hw, hd }); },
    circle(x, z, r) { this.circles.push({ x, z, r }); },
    occupy(x, z, r) { this.marks.push({ x, z, r }); },
  };
}
const blocked = (w, x, z, r = 0.35) => w.boxes.some((b) => Math.abs(x - b.x) < b.hw + r && Math.abs(z - b.z) < b.hd + r)
  || w.circles.some((c) => Math.hypot(x - c.x, z - c.z) < c.r + r);

test('a smithy has one forge for smelting and two anvils for smithing', () => {
  const w = fakeWorld();
  const hall = placeSmithy(w, { x: 100, z: 50, rot: 0, name: 'Test' });
  assert.equal(w.smelters.length, 1);
  assert.equal(w.anvils.length, 2);
  assert.equal(w.walkIns[0], hall);
  assert.equal(hall.forge.name, 'Test Forge');
  for (const s of [hall.forge, ...hall.anvils]) assert.ok(hall.inside(s.x, s.z), 'stations stand inside the walls');
  assert.ok(hall.roof, 'the roof is its own piece, so it can be lifted off');
});

test('the walls stop a hunter and the doorway lets one through, at every quarter turn', () => {
  for (const [q, dir] of [[0, [0, 1]], [1, [1, 0]], [2, [0, -1]], [3, [-1, 0]]]) {
    const w = fakeWorld();
    const hall = placeSmithy(w, { x: 100, z: 50, rot: q * Math.PI / 2 });
    const hd = SMITHY_SIZE.d / 2;
    const hw = SMITHY_SIZE.w / 2;
    // Straight out through the door: never blocked.
    for (let t = hd - 1.2; t <= hd + 1.5; t += 0.1) assert.ok(!blocked(w, 100 + dir[0] * t, 50 + dir[1] * t), `door open, turn ${q}`);
    // Out through the back wall and through the front wall beside the door: blocked on the way.
    const crosses = (sx, sz) => { for (let t = 0; t <= 6; t += 0.05) if (blocked(w, 100 + sx * t, 50 + sz * t)) return true; return false; };
    assert.ok(crosses(-dir[0], -dir[1]), `back wall, turn ${q}`);
    const side = [dir[1], -dir[0]];
    assert.ok(crosses(side[0], side[1]) && crosses(-side[0], -side[1]), `side walls, turn ${q}`);
    const off = hw - 1;
    let hit = false;
    for (let t = hd - 1; t <= hd + 1; t += 0.05) hit ||= blocked(w, 100 + dir[0] * t + side[0] * off, 50 + dir[1] * t + side[1] * off);
    assert.ok(hit, `front wall beside the door, turn ${q}`);
    assert.ok(hall.inside(100, 50) && !hall.inside(100 + dir[0] * 9, 50 + dir[1] * 9));
    assert.equal(hall.floorAt(100, 50), 3 + 0.15, 'the plank floor stands a little above the ground');
    assert.equal(hall.floorAt(100 + dir[0] * 9, 50 + dir[1] * 9), null);
  }
});

test('the smith stands clear of the forge, the anvils and the doorway', () => {
  const s = SMITHY_SPOTS.smith;
  for (const a of [SMITHY_SPOTS.forge, ...SMITHY_SPOTS.anvils]) assert.ok(Math.hypot(a.x - s.x, a.z - s.z) > 2.5);
  assert.ok(Math.abs(s.x) > SMITHY_SIZE.doorHalf + 0.5);
});

test('the forge smelts and the anvils smith; no smith opens the forge window any more', () => {
  const main = src('../src/main.js');
  assert.match(main, /nearestSpot\(this\.world\.smelters \|\| \[\]\)/);
  assert.match(main, /nearestSpot\(this\.world\.anvils \|\| \[\]\)/);
  assert.match(main, /F · smelt bars/);
  assert.match(main, /F · smith gear/);
  assert.match(main, /rightClickStation\(x, y\)/);
  assert.match(main, /hall\.roof\.visible = show/);
  for (const file of ['../src/entities/ambient.js', '../src/world/gilantre.js', '../src/data/falenstineFolk.js']) {
    assert.doesNotMatch(src(file), /service: 'forge'/, `${file} still opens the forge from a smith`);
  }
  // The smiths themselves stay, for quests and talk.
  assert.match(src('../src/entities/ambient.js'), /id: 'smith',\s+name: 'Bram'/);
  assert.match(src('../src/world/gilantre.js'), /id: 'grimbold'/);
  assert.match(src('../src/data/falenstineFolk.js'), /person\('hadrik'/);
});

test('all three cities stand the walk-in smithy', () => {
  assert.match(src('../src/world/world.js'), /placeSmithy\(this, \{ x: 89\.6, z: 72\.4/);
  assert.match(src('../src/world/gilantre.js'), /placeSmithy\(world, \{ x: GILANTRE_SPOTS\.smithy\.x/);
  assert.match(src('../src/world/falenstine.js'), /bd\.kind === 'smithy'[\s\S]{0,400}placeSmithy\(world/);
  // Gilantre's hall is well inside the round wall (radius 29.2 about 432, 144).
  const far = Math.hypot(GILANTRE_SPOTS.smithy.x - 432, GILANTRE_SPOTS.smithy.z - 144) + Math.hypot(SMITHY_SIZE.w, SMITHY_SIZE.d) / 2;
  assert.ok(far < 27, `corner ${far.toFixed(1)} from the centre`);
  // Falenstine's smithy lot is open ground: the hall's own walls do the blocking.
  const plan = planFalenstine();
  const bd = FALENSTINE_BUILDINGS.find((b) => b.kind === 'smithy');
  assert.notEqual(plan.cls[Math.floor(bd.z) * plan.W + Math.floor(bd.x)], CELL.BUILDING);
});

test('each Oakhollow trainer keeps a camp outside town, apart from the others, facing home', () => {
  assert.deepEqual(OAK_TRAINER_CAMPS.map((c) => c.id).sort(), ['otr_mage', 'otr_paladin', 'otr_ranger', 'otr_rogue', 'otr_warrior']);
  for (const c of OAK_TRAINER_CAMPS) {
    // The town is the ellipse terrain.js flattens: 15 units, squeezed 0.85 east-west.
    const d = Math.hypot((c.x - TOWN.x) * 0.85, c.z - TOWN.z);
    assert.ok(d > 15 && d < 30, `${c.id} is ${d.toFixed(1)} from the well`);
    const f = campFacing(c);
    assert.ok(Math.hypot(c.x + Math.sin(f) * d - TOWN.x, c.z + Math.cos(f) * d - TOWN.z) < d, `${c.id} looks toward town`);
    for (const o of OAK_TRAINER_CAMPS) if (o !== c) assert.ok(Math.hypot(o.x - c.x, o.z - c.z) > 20, `${c.id} and ${o.id} are apart`);
  }
  const world = src('../src/world/world.js');
  assert.match(world, /\.\.\.buildTrainerCamps\(this\)/);
  assert.doesNotMatch(src('../src/data/oakTrainerQuests.js'), /side of the square\)|west road\)|east road\)/);
});
