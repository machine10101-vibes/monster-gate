import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { sanitizeStatOverrides, describeStatChanges, countStatOverrides, countStatDefaults, effectiveStatLayer, RECIPE_MAX_ITEMS } from '../supabase/functions/_shared/statBounds.js';
import { applyStatOverrides, clearStatOverrides, isRecipeItem } from '../src/data/statOverrides.js';
import { describeBalance } from '../src/admin/balanceAudit.js';
import { GEAR, MATERIALS, gearById } from '../src/data/catalog.js';
import { GOODS, xpForLevel } from '../src/data/gathering.js';
import { Progress } from '../src/systems/progress.js';

const src = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');

test('a saved recipe keeps whole counts from 1 to 999, sane ids, and never comes out empty', () => {
  const many = Object.fromEntries(Array.from({ length: RECIPE_MAX_ITEMS + 5 }, (_, i) => [`item_${i}`, 1]));
  const doc = sanitizeStatOverrides({
    recipes: {
      budgehelm: { budgescale: 4.6, iron_bar: '2', zero: 0, neg: -3, huge: 5000, 'Bad Id!': 1, nan: 'x' },
      ironchest: {},
      'BAD GEAR': { iron_bar: 1 },
      bigone: many,
    },
  });
  assert.deepEqual(doc.recipes.budgehelm, { budgescale: 5, iron_bar: 2, huge: 999 });
  assert.equal(doc.recipes.ironchest, undefined, 'an empty recipe is dropped, so nothing becomes free to forge');
  assert.equal(doc.recipes['BAD GEAR'], undefined);
  assert.equal(Object.keys(doc.recipes.bigone).length, RECIPE_MAX_ITEMS);
  assert.equal(countStatOverrides(doc), 2, 'a changed recipe counts once');
});

test('recipes have defaults like every other number, and the change log says what changed', () => {
  const doc = sanitizeStatOverrides({ recipes: { budgehelm: { budgescale: 5 } }, defaults: { recipes: { ironchest: { iron_bar: 6 }, budgehelm: { budgescale: 9 } } } });
  assert.equal(countStatDefaults(doc), 2);
  assert.deepEqual(effectiveStatLayer(doc).recipes, { ironchest: { iron_bar: 6 }, budgehelm: { budgescale: 5 } }, 'an override replaces the default recipe whole');
  assert.deepEqual(describeStatChanges({}, doc), [
    'recipes.budgehelm: default -> budgescale×5',
    'defaults.recipes.ironchest: default -> iron_bar×6',
    'defaults.recipes.budgehelm: default -> budgescale×9',
  ]);
  assert.deepEqual(describeStatChanges(doc, doc), []);
});

test('the game forges from the saved recipe: unknown items are left out, drops keep no recipe, clearing restores', () => {
  const helm = gearById('budgehelm');
  const built = { ...helm.recipe };
  const found = GEAR.find((g) => g.found && !Object.keys(g.recipe || {}).length);
  try {
    applyStatOverrides({ recipes: { budgehelm: { budgescale: 5, mithril_bar: 3, cooked_trout: 2, nothing_real: 1 }, [found.id]: { iron_bar: 1 }, ironchest: { nothing_real: 4 } } });
    assert.deepEqual(helm.recipe, { budgescale: 5, mithril_bar: 3 }, 'cooked fish is not a raw material and an unknown id is dropped');
    assert.deepEqual(found.recipe, {}, 'a drop is not made at the forge');
    assert.deepEqual(gearById('ironchest').recipe, { iron_bar: 5 }, 'nothing known left: the built-in recipe stays');
    // The forge spends exactly the new recipe.
    const p = new Progress(null);
    p.loadRaw({ xp: { smithing: xpForLevel(60) }, materials: { budgescale: 5, budgehorn: 0 }, goods: { mithril_bar: 3 }, seen: { budgedragon: true } });
    assert.equal(p.recipeReady(helm), true, 'Budge Horn and the rest are no longer needed');
    assert.equal(p.craft('budgehelm'), true);
    assert.equal(p.count('budgescale'), 0);
    assert.equal(p.good('mithril_bar'), 0);
  } finally {
    clearStatOverrides();
  }
  assert.deepEqual(helm.recipe, built);
});

test('every raw material can go in a recipe; finished goods cannot', () => {
  for (const id of Object.keys(MATERIALS)) assert.ok(isRecipeItem(id), id);
  for (const id of ['iron_bar', 'iron_ore', 'oak_logs', 'feather', 'bones', 'essence_faint', 'meadow_cloth', 'tiger_fur']) assert.ok(isRecipeItem(id), id);
  for (const id of ['cooked_trout', 'potion_medium', 'iron_arrow', '__debug_pouch']) assert.ok(!isRecipeItem(id), id);
  for (const id of Object.keys(GOODS).filter((g) => GEAR.some((x) => g in (x.recipe || {})))) assert.ok(isRecipeItem(id), `${id} is in a built-in recipe`);
});

test('the gear sheet lists only what goes into a recipe, not where each part drops or what else uses it', () => {
  const sheet = describeBalance();
  const helm = sheet.gear.budgehelm;
  assert.ok(!helm.lines.some((line) => /^Recipe:|used in|dropped by/.test(line)));
  assert.deepEqual(helm.recipe.map((r) => `${r.name} ×${r.qty}`), ['Budge Scale ×3', 'Budge Horn ×1', 'Budge Fang ×1', 'Giant Budge Horn ×1', 'Iron bar ×2']);
});

test('the Balance tab edits a recipe: counts, ✕ to take out, Add new item with a material search', () => {
  const bal = src('../src/admin/balance.js');
  assert.match(bal, /class="bal-rec-in" type="number"/);
  assert.match(bal, /data-bal="rec-remove"/);
  assert.match(bal, /data-bal="rec-add-open"[^>]*>\+ Add new item</);
  assert.match(bal, /id="bal-rec-q" type="search"/);
  assert.match(bal, /data-bal="rec-add" data-item=/);
  assert.match(bal, /data-bal="rec-reset"/);
  assert.match(bal, /\$\{recipeHtml\(card\)\}/);
});
