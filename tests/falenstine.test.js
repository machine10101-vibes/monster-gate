import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  FALENSTINE as V, KEEP, SHORE_DOCK, SHORE_LANDING, FALENSTINE_WARPS, FALENSTINE_LANDINGS, FALENSTINE_BUILDINGS,
  planFalenstine, planKeep, inFalenstine, inKeep, worldOf, keepWorldOf, falenstineArea,
} from '../src/data/falenstine.js';
import { falenstineFolk } from '../src/data/falenstineFolk.js';
import { DEN_LANDINGS, isPortalLanding } from '../src/data/portals.js';
import { CONTINENTS } from '../src/world/continents.js';
import { zoneAt } from '../server/content.js';

const casindora = CONTINENTS.find((c) => c.id === 'casindora');

test('Falenstine and its country fill sixteen Casindora tiles whose corners match the city origin', () => {
  const t = casindora.at(7, 7);
  assert.equal((t.gx - 4) * 144, V.ox);
  assert.equal((t.gz - 5) * 144, V.oz);
  for (const [x, z] of [[7, 7], [8, 7], [7, 8], [8, 8]]) assert.ok(casindora.at(x, z).built);
});

test('the city is open world and the castle a separate den', () => {
  assert.equal(zoneAt(V.ox + 130, V.oz + 140, 'over'), 'Falenstine');
  assert.ok(inFalenstine(V.ox + 130, V.oz + 140));
  assert.ok(!inKeep(V.ox + 130, V.oz + 140));
  const k = keepWorldOf(KEEP.lx0 + 20, 60);
  assert.ok(inKeep(k.x, k.z));
  assert.equal(zoneAt(k.x, k.z, 'over'), 'cave');
});

test('the castle door, stairs and exits make a closed loop through all three floors', () => {
  const ids = new Set(FALENSTINE_WARPS.map((w) => w.id));
  for (const id of ['castle-in', 'castle-out', 'f1-up', 'f2-down', 'f2-up', 'f3-down']) assert.ok(ids.has(id), id);
  const city = planFalenstine();
  const keep = planKeep();
  for (const w of FALENSTINE_WARPS) {
    const plan = w.to.realm === 'keep' ? keep : city;
    assert.ok(plan.walkableAt(w.to.x, w.to.z), `${w.id} arrives on walkable ground`);
  }
  for (const l of FALENSTINE_LANDINGS) assert.ok(DEN_LANDINGS.some((d) => d.id === l.id), `${l.id} is accepted by the server`);
  assert.ok(isPortalLanding(SHORE_LANDING.x, SHORE_LANDING.z));
});

test('every building door opens onto walkable ground', () => {
  const city = planFalenstine();
  assert.ok(FALENSTINE_BUILDINGS.length >= 25);
  for (const bd of FALENSTINE_BUILDINGS) {
    assert.ok(city.walkableAt(bd.x + (bd.face === 'E' ? bd.w / 2 + 1.5 : bd.face === 'W' ? -bd.w / 2 - 1.5 : 0), bd.z + (bd.face === 'S' ? bd.d / 2 + 1.5 : bd.face === 'N' ? -bd.d / 2 - 1.5 : 0)), `${bd.id} door front`);
  }
});

test('Falenstine has dozens of distinct, walkable people', () => {
  const folk = falenstineFolk();
  assert.ok(folk.length >= 60);
  const seen = new Set();
  for (const p of folk) {
    const k = `${Math.round(p.x)},${Math.round(p.z)}`;
    assert.ok(!seen.has(k), `${p.id} stands alone`);
    seen.add(k);
  }
  assert.ok(folk.some((p) => p.service === 'voyage'), 'a captain sails the galleon home');
  assert.equal(typeof falenstineArea(130, 140), 'string');
  assert.ok(SHORE_DOCK.shipDz > 0 && worldOf(0, 0).x === V.ox);
});
