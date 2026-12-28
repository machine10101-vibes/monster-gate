import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { ARENA_STATES } from '../src/data/arenaSkills.js';
import { CLASS_LIST, SKILLS } from '../src/data/skills.js';
import { ICON_IDS } from '../src/ui/skillIcons.js';
import { CLEAR_ART, TALENT_ART } from '../src/ui/uiArt.js';
import { MAP_SIGNS } from '../src/ui/mapSigns.js';

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

/** A canvas brush that takes any stroke and counts the shapes filled and lines drawn. */
function brush() {
  const seen = { marks: 0, bad: [] };
  const ctx = new Proxy({}, {
    get: (t, k) => (k in t ? t[k] : (...args) => {
      if (k === 'fill' || k === 'stroke' || k === 'drawImage') seen.marks++;
      for (const a of args) if (typeof a === 'number' && !Number.isFinite(a)) seen.bad.push(`${String(k)}(${args})`);
      return ctx;
    }),
    set: (t, k, v) => { t[k] = v; return true; },
  });
  return { ctx, seen };
}

test('every skill, attribute and weapon mastery has an icon of its own', () => {
  const have = new Set(ICON_IDS);
  assert.deepEqual(Object.keys(SKILLS).filter((id) => !have.has(id)), []);
  const talents = CLASS_LIST.flatMap((c) => [...(c.attributes || []), ...(c.weapons || [])]).map((d) => d.id);
  assert.ok(talents.length > 20);
  assert.deepEqual(talents.filter((id) => typeof TALENT_ART[id] !== 'function'), []);
  assert.equal(new Set(Object.values(TALENT_ART)).size, Object.keys(TALENT_ART).length, 'no two share a drawing');
});

test('every talent and menu icon paints, with no stray numbers', () => {
  for (const [id, paint] of [...Object.entries(TALENT_ART), ...Object.entries(CLEAR_ART)]) {
    const { ctx, seen } = brush();
    paint(ctx);
    assert.ok(seen.marks > 3, `${id} is drawn`);
    assert.deepEqual(seen.bad, [], id);
  }
});

test('the maps, the Colosseum and the pointers have every sign they show', () => {
  for (const kind of ['you', 'party', 'hunter', 'guild', 'gate', 'waygate', 'portal', 'exchange', 'smithy', 'npc', 'monster', 'goal', 'mine', 'lake', 'den']) assert.ok(MAP_SIGNS.includes(kind), kind);
  const signs = read('src/ui/coliseumIcons.js').match(/const SIGNS = \{[\s\S]*?\n\};/)[0];
  const painters = Object.keys(ARENA_STATES).map((id) => signs.match(new RegExp(`\\b${id}: \\[(\\w+),`))?.[1]);
  assert.ok(painters.every(Boolean));
  assert.equal(new Set(painters).size, painters.length, 'each state is told apart by its shape');
  const files = readdirSync(new URL('../public/cursors/', import.meta.url)).filter((f) => f.endsWith('.svg'));
  assert.equal(files.length, 58);
  for (const f of files) assert.match(read(`public/cursors/${f}`), new RegExp(`width="${f.match(/(\d+)\.svg/)[1]}"[^>]*viewBox="0 0 32 32"`), f);
});
