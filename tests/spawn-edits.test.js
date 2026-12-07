import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { cleanSpawns, countStatOverrides, describeStatChanges, sanitizeStatOverrides } from '../supabase/functions/_shared/statBounds.js';
import { applySpawnEdits, createMonsters } from '../server/content.js';

test('spawn edits keep only real posts, and an empty edit is left off the document', () => {
  const doc = sanitizeStatOverrides({
    spawns: {
      remove: ['field_slime_0', 'field_slime_0', 'custom_nope', 'Bad!', 4],
      add: [
        { id: 'custom_boar1', type: 'boar', x: 70.04, z: 80, y: 3 },
        { id: 'custom_boar1', type: 'slime', x: 1, z: 1 },
        { id: 'not_custom', type: 'boar', x: 1, z: 1 },
        { id: 'custom_bad', type: 'Bad Type', x: 1, z: 1 },
        { id: 'custom_far', type: 'boar', x: 9000, z: 1 },
      ],
    },
  });
  assert.deepEqual(doc.spawns, {
    remove: ['field_slime_0'],
    add: [{ id: 'custom_boar1', type: 'boar', x: 70, z: 80, y: 3 }],
  });
  assert.equal(countStatOverrides(doc), 2);
  assert.equal(sanitizeStatOverrides({ spawns: { remove: [], add: [] } }).spawns, undefined);
  assert.deepEqual(cleanSpawns(null), { remove: [], add: [] });
});

test('the change log names added and removed posts without disturbing stat lines', () => {
  const before = { monsters: { slime: { hp: 10 } } };
  const after = {
    monsters: { slime: { hp: 20 }, boar: { dmg: 4 } },
    gear: { ironsword: { dmg: 9 } },
    spawns: {
      remove: ['field_slime_0'],
      add: [{ id: 'custom_boar1', type: 'boar', x: 70, z: 80, y: 3 }],
    },
  };
  const lines = describeStatChanges(before, after);
  assert.deepEqual(lines.slice(0, 3), ['monsters.slime.hp: 10 -> 20', 'monsters.boar.dmg: default -> 4', 'gear.ironsword.dmg: default -> 9']);
  assert.ok(lines.includes('spawns.remove field_slime_0'));
  assert.ok(lines.includes('spawns.add custom_boar1 boar at 70,80'));
});

test('applying edits drops a built-in post and adds a custom one, and skips an unknown type', () => {
  const built = createMonsters();
  const id = built.find((m) => m.type === 'slime' && !m.rift).id;
  const list = [
    { id, type: 'slime' },
    { id: 'rift_one', type: 'slime', rift: true, riftRunId: 'run' },
  ];
  const next = applySpawnEdits(list, {
    remove: [id, 'rift_one'],
    add: [
      { id: 'custom_boar1', type: 'boar', x: 70, z: 80, y: 4 },
      { id: 'custom_nope', type: 'not_a_monster', x: 1, z: 1, y: 3 },
    ],
  });
  assert.equal(next.some((m) => m.id === id), false);
  assert.equal(next.some((m) => m.id === 'rift_one'), false, 'a plain list has no rift exception; the live world keeps those');
  const added = next.find((m) => m.id === 'custom_boar1');
  assert.equal(added?.type, 'boar');
  assert.equal(added?.customSpawn, true);
  assert.equal(added?.x, 70);
  assert.equal(next.some((m) => m.id === 'custom_nope'), false);
});

test('the ledger rail opens Spawns for a guild master only', () => {
  const html = readFileSync(new URL('../admin.html', import.meta.url), 'utf8');
  const main = readFileSync(new URL('../src/admin/main.js', import.meta.url), 'utf8');
  assert.match(html, /data-tab="spawns"/);
  assert.match(main, /import\('\.\/spawns\.js'\)/);
  assert.match(main, /state\.tab === 'spawns'\) && !state\.canPromote/);
});
