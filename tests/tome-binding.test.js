import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { DEFAULT_TOME_TOWN, TOME_TOWNS, isPortalLanding, tomeTownById, tomeTownOfNpc } from '../src/data/portals.js';
import { Progress } from '../src/systems/progress.js';

const src = (rel) => readFileSync(new URL(`../${rel}`, import.meta.url), 'utf8');

test('a new hunter\'s tome is bound to Oakhollow; a guild master rebinds it and the save keeps it', () => {
  const p = new Progress();
  assert.equal(p.tomeTown().id, 'town');
  assert.equal(p.tomeTown().name, 'Oakhollow');
  assert.equal(p.bindTome('town'), false, 'already bound there');
  assert.equal(p.bindTome('nowhere'), false, 'unknown towns are refused');
  assert.equal(p.bindTome('gilantre-city'), true);
  assert.equal(p.tomeTown().name, 'Gilantre');
  // Through a save and load.
  const q = new Progress();
  q.loadRaw(JSON.parse(JSON.stringify(p.data)));
  assert.equal(q.tomeTown().id, 'gilantre-city');
  // Old saves (no field) and bad values fall back to Oakhollow.
  const old = new Progress();
  const raw = JSON.parse(JSON.stringify(p.data));
  delete raw.tomeTown;
  old.loadRaw(raw);
  assert.equal(old.tomeTown().id, DEFAULT_TOME_TOWN);
  old.loadRaw({ ...raw, tomeTown: 'oasis' });
  assert.equal(old.tomeTown().id, DEFAULT_TOME_TOWN, 'a portal id is not a tome town');
});

test('every tome town has its own guild master and a landing World 1 accepts', () => {
  const ids = new Set();
  for (const t of TOME_TOWNS) {
    assert.ok(!ids.has(t.id), `unique id ${t.id}`);
    ids.add(t.id);
    assert.ok(isPortalLanding(t.x, t.z), `${t.name} landing is accepted by World 1`);
    assert.equal(tomeTownOfNpc(t.npc), t);
    assert.equal(tomeTownById(t.id), t);
  }
  assert.equal(tomeTownOfNpc('guild').id, 'town', 'Mira binds Oakhollow');
  assert.equal(tomeTownOfNpc('gtr_guild').id, 'gilantre-city');
  assert.match(src('src/entities/ambient.js'), /id: 'guild',\n\s+name: 'Mira'/);
  assert.match(src('src/world/gilantre.js'), /id: 'gtr_guild',\n\s+name: 'Corvina Ashgrove',\n\s+title: 'Guild Master'/);
  // The guild master offers the binding when no quest talk is under way, and the choice binds it.
  const main = src('src/main.js');
  assert.match(main, /const tomeTown = !script && tomeTownOfNpc\(near\.def\.id\);/);
  assert.match(main, /id === 'bind' && this\.progress\.bindTome\(town\.id\)/);
});
