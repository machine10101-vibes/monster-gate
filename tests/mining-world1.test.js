import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { ROCKS } from '../src/data/gathering.js';
import { NODE_RESPAWN, createNodes } from '../server/content.js';

const src = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');

test('every ore waits longer the higher it is, and World 1 uses the same wait as the rock', () => {
  // A silver or gold deposit keeps the wait of the rock it grew from (server/world.js tick), so it has none of its own.
  for (const r of Object.values(ROCKS).filter((x) => x.precious)) assert.equal(NODE_RESPAWN[r.id], undefined, r.id);
  const rocks = Object.values(ROCKS).filter((r) => !r.precious).sort((a, b) => a.level - b.level);
  for (const r of rocks) {
    assert.ok(r.respawn > 0, `${r.id} has a wait`);
    assert.equal(NODE_RESPAWN[r.id], r.respawn, `${r.id}: World 1 and the rock agree`);
  }
  // Sorted by level, the wait never shrinks except rune (level 70, 50 s), which sits between adamite and titanium.
  const waits = rocks.map((r) => [r.id, r.respawn]);
  assert.deepEqual(waits.map(([id]) => id), ['copper', 'iron', 'coal', 'mithril', 'adamite', 'rune', 'titanium', 'platinum', 'dragonite']);
  for (let i = 1; i < waits.length; i++) assert.ok(waits[i][1] > waits[i - 1][1], `${waits[i][0]} waits longer than ${waits[i - 1][0]}`);
  for (const n of createNodes()) if (n.kind === 'mine') assert.equal(n.respawn, ROCKS[n.type].respawn, n.id);
});

test('a signed-in hunt never mines, chops, shears or fishes on its own screen', () => {
  const gather = src('../src/systems/gather.js');
  assert.match(gather, /gatherMode\(\) \{\n\s+const g = this\.game;\n\s+if \(g\.mmo\?\.marketReady\) return 'online';\n\s+if \(g\.localHunt\?\.\(\)\) return 'local';/);
  assert.equal(gather.match(/const mode = this\.gatherMode\(\);/g)?.length, 4, 'mining, chopping, shearing and fishing each ask');
  assert.equal(gather.match(/if \(mode !== 'local'\) return;/g)?.length, 4, 'and grant nothing while World 1 is not ready');
  assert.doesNotMatch(gather, /const online = g\.mmo\?\.marketReady;/);
  // World 1's reward shows the loot card, as before; the developer-only local hunt shows it too.
  assert.match(src('../src/main.js'), /if \(added > 0\) noteLoot\(reward\.kind === 'material' \? 'material' : 'good', String\(reward\.id\), added\);/);
  assert.match(gather, /noteLoot\('good', rock\.ore, added\);/);
  assert.match(gather, /noteLoot\('good', tree\.log, added\);/);
  assert.match(gather, /noteLoot\('good', fish\.id, added\);/);
});
