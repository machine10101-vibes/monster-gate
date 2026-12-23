import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { CATEGORIES, contentCatalog, filterContent } from '../src/admin/contentCatalog.js';
import { GEAR, MATERIAL_ORDER, MONSTERS } from '../src/data/catalog.js';
import { DEFS } from '../src/entities/monsters.js';
import { activityPlace, createMonsters } from '../server/content.js';
import { CAS_DENS } from '../src/data/casindoraDens.js';
import { GOODS_ORDER } from '../src/data/gathering.js';
import { MOUNT_ORDER } from '../src/data/mounts.js';
import { PET_ORDER } from '../src/data/pets.js';

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const cat = contentCatalog();

test('content: every category has entries and every key is unique', () => {
  for (const [id] of CATEGORIES) assert.ok(cat.counts[id] > 0, `${id} is empty`);
  assert.equal(cat.byKey.size, cat.items.length);
});

test('content: every monster, piece of gear, material, good, mount and pet is listed', () => {
  for (const id of new Set([...MONSTERS.map((m) => m.id), ...Object.keys(DEFS)])) assert.ok(cat.byKey.has(`monsters:${id}`), id);
  for (const g of GEAR) {
    if (g.id.startsWith('__')) continue;
    const hits = ['weapons', 'tools', 'armor'].filter((c) => cat.byKey.has(`${c}:${g.id}`));
    assert.equal(hits.length, 1, `${g.id} listed ${hits.length} times`);
  }
  for (const id of MATERIAL_ORDER) assert.ok(cat.byKey.has(`materials:${id}`), id);
  for (const id of GOODS_ORDER) if (!id.startsWith('__')) assert.ok(cat.byKey.has(`resources:${id}`), id);
  for (const id of MOUNT_ORDER) assert.ok(cat.byKey.has(`mounts:${id}`), id);
  for (const id of PET_ORDER) assert.ok(cat.byKey.has(`mounts:pet_${id}`), id);
  // Pickaxes and hatchets are tools, not weapons.
  assert.ok(cat.byKey.has('tools:dragonitepickaxe') && !cat.byKey.has('weapons:dragonitepickaxe'));
});

test('content: the titanium armor set is exposed to the admin dashboard with armor renders', () => {
  const pieces = ['helm', 'chest', 'arms', 'legs', 'boots', 'shield'];
  for (const slot of pieces) {
    const id = `titanium${slot}`;
    const entry = cat.byKey.get(`armor:${id}`);
    assert.ok(entry, `admin catalog missing ${id}`);
    assert.deepEqual(entry.thumb, { kind: 'armor', id });
    assert.match(entry.text, /titanium/);
  }
});

test('content: every forged metal dagger is exposed to the admin dashboard', () => {
  for (const id of ['copper', 'iron', 'steel', 'mithril', 'adamite', 'titanium', 'platinum', 'rune', 'dragonite']) {
    const entry = cat.byKey.get(`weapons:${id}dagger`);
    assert.ok(entry, `admin catalog missing ${id} dagger`);
    assert.deepEqual(entry.thumb, { kind: 'weapon', id: `${id}dagger` });
    assert.match(entry.text, new RegExp(`${id}.*dagger`));
  }
});

test('content: every den and instance World 1 spawns monsters in is an instance, with its monsters linked', () => {
  const places = new Set(createMonsters().map((m) => activityPlace(m)));
  const dens = [...places].filter((p) => p !== 'cave' && /^(cas:|[a-z]+$)/.test(p) && !/^[A-Z]/.test(p));
  assert.ok(dens.length >= 11, `found ${dens.length} dens`);
  for (const p of dens) assert.ok(cat.byKey.has(`instances:${p}`), `den ${p} missing`);
  for (const name of Object.keys(CAS_DENS)) assert.ok(cat.byKey.has(`instances:cas:${name}`), name);
  for (const id of ['darksycle', 'rift', 'charter']) assert.ok(cat.byKey.has(`instances:${id}`), id);
  const ice = cat.byKey.get('instances:ice');
  const inside = ice.links.find((l) => l.title === 'Monsters inside').rows.map((r) => r.key);
  assert.deepEqual(inside.sort(), ['monsters:giantsnowwolf', 'monsters:yetiking']);
  assert.equal(cat.byKey.get('monsters:yetiking').group, 'Den bosses');
});

test('content: every link points at a real entry and every entry has a 3D render the game can draw', () => {
  const src = read('src/ui/catalog.js');
  for (const e of cat.items) {
    for (const l of e.links) for (const r of l.rows) if (r.key) assert.ok(cat.byKey.has(r.key), `${e.key} -> ${r.key}`);
    assert.ok(e.thumb, `${e.key} has no render`);
    assert.ok(src.includes(`spec.kind === '${e.thumb.kind}'`), `renderer has no ${e.thumb.kind}`);
  }
  // Horses and pets share geometry with the game: a view frees only its own parts.
  assert.match(src, /if \(s\.release\) \{\s*s\.release\(\);\s*return;/);
  assert.match(src, /layReins\(horse, null\)/);
});

test('content: drops, recipes and droppers are linked both ways', () => {
  const budge = cat.byKey.get('monsters:budgedragon');
  assert.ok(budge.links.find((l) => l.title === 'Drops').rows.some((r) => r.key === 'materials:budgescale'));
  const scale = cat.byKey.get('materials:budgescale');
  assert.ok(scale.links.find((l) => l.title === 'Dropped by').rows.some((r) => r.key === 'monsters:budgedragon'));
  assert.ok(scale.links.find((l) => l.title === 'Used in').rows.some((r) => r.key === 'armor:budgehelm'));
  const helm = cat.byKey.get('armor:budgehelm');
  assert.ok(helm.links.find((l) => l.title === 'Recipe').rows.some((r) => r.key === 'resources:iron_bar'));
});

test('content: filters by category, group and search, and sorts', () => {
  assert.equal(filterContent(cat, { cat: 'monsters' }).length, cat.counts.monsters);
  const scythes = filterContent(cat, { cat: 'weapons', group: 'Scythe' });
  assert.ok(scythes.length > 0 && scythes.every((e) => e.group === 'Scythe'));
  const all = filterContent(cat, { cat: 'all', q: 'budge' });
  for (const c of ['monsters', 'materials', 'armor', 'weapons']) assert.ok(all.some((e) => e.cat === c), `budge in ${c}`);
  const both = filterContent(cat, { cat: 'materials', q: 'budge scale' });
  assert.ok(both.some((e) => e.id === 'budgescale') && both.every((e) => e.text.includes('budge') && e.text.includes('scale')));
  const byLevel = filterContent(cat, { cat: 'monsters', sort: 'level' });
  assert.ok(byLevel[0].level >= byLevel[byLevel.length - 1].level);
  assert.equal(filterContent(cat, { cat: 'armor', q: 'zzzz-nothing' }).length, 0);
});

test('content: the dashboard has a Content tab that draws itself', () => {
  const html = read('admin.html');
  const main = read('src/admin/main.js');
  assert.match(html, /data-tab="content"/);
  assert.match(main, /const TABS = \[[^\]]*'content'/);
  assert.match(main, /import\('\.\/content\.js'\)/);
  assert.match(main, /delete stage\.dataset\.content/);
  assert.match(main, /content: 'Content'/);
  const ui = read('src/admin/content.js');
  // Only tiles on screen are rendered, and the 3D view stops when the tab closes.
  assert.match(ui, /watchPreviews\(root/);
  assert.match(read('src/admin/previews.js'), /new IntersectionObserver/);
  assert.match(ui, /stopViewer\?\.\(\)/);
});
