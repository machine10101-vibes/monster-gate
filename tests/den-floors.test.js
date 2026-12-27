import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { DEN_FLOORS } from '../server/den-floors.js';
import { clearWalk, denFloor, findWay, heightAt } from '../server/denPaths.js';
import { DEN_WARDS, throughWard } from '../server/denWards.js';
import { createMonsters } from '../server/content.js';
import { FINDER_INSTANCES } from '../src/data/groupFinder.js';

const generator = fileURLToPath(new URL('../scripts/gen-den-floors.mjs', import.meta.url));
const monsters = createMonsters();
const within = (i) => monsters.filter((m) => i.instance.contains(m.x, m.z));

test('the floors World 1 keeps are those of the instances as they are built', { timeout: 240_000 }, async () => {
  const left = FINDER_INSTANCES.map((i) => i.id);
  const stale = [];
  await Promise.all([0, 1].map(async () => {
    for (let id; (id = left.shift());) {
      const out = await new Promise((ok, no) => { execFile(process.execPath, [generator, id], { maxBuffer: 1 << 26 }, (err, text) => (err ? no(err) : ok(text))); });
      if (out.slice(out.indexOf('{')) !== JSON.stringify(DEN_FLOORS[id])) stale.push(id);
    }
  }));
  assert.deepEqual(stale, [], 'an instance has changed shape: run node scripts/gen-den-floors.mjs');
});

test('from its gate there is a way to every monster of an instance', () => {
  for (const i of FINDER_INSTANCES) {
    const f = denFloor(i.id);
    for (const m of within(i)) {
      // Grandiose swims; he is met from the shore.
      if (m.type === 'grandiose') continue;
      const found = findWay(f, i.x, i.z, m.x, m.z);
      assert.ok(found, `${i.id}: no way to ${m.id}`);
      assert.ok(Math.abs(heightAt(f, m.x, m.z) - m.y) < 0.6, `${i.id}: ${m.id} does not stand on the floor`);
    }
  }
});

test('a way keeps to the floor, and to the wards that are shut', () => {
  for (const [id, wards] of Object.entries(DEN_WARDS)) {
    const i = FINDER_INSTANCES.find((d) => d.id === id);
    const f = denFloor(id);
    const boss = within(i).find((m) => m.type === i.boss);
    const shut = (...step) => wards.some((w) => throughWard(w, ...step));
    assert.equal(findWay(f, i.x, i.z, boss.x, boss.z, { shut }), null, `${id}: the boss is behind his wards`);
    const { way } = findWay(f, i.x, i.z, boss.x, boss.z);
    let at = { x: i.x, z: i.z };
    for (const next of way) {
      assert.ok(clearWalk(f, at.x, at.z, next.x, next.z) || Math.hypot(next.x - at.x, next.z - at.z) < 1.5, `${id}: a wall in the way`);
      at = next;
    }
    assert.ok(findWay(f, boss.x, boss.z, i.x, i.z, { shut }), `${id}: nobody is shut in`);
    for (const w of wards) for (const crew of w.crews) assert.ok(within(i).some((m) => m.crew === crew), `${id}: ${crew} holds a ward and is nowhere`);
  }
});
