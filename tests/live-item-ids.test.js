import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MATERIALS, gearById } from '../src/data/catalog.js';
import { GOODS } from '../src/data/gathering.js';
import { aliasGearId, aliasGoodId } from '../src/data/metals.js';
import { huntSavePayload } from '../src/debug/transient.js';
import { Progress, STORAGE_SLOTS } from '../src/systems/progress.js';

/**
 * Every item id held in a live World 1 save (bag, vault, worn or owned), read from the account saves on 2026-12-13.
 * Loading a save drops any id the catalog no longer knows (storageEntry, normalizeGoods, normalizeMaterials), and the
 * next save then deletes it for good. Renaming or removing one of these ids without an alias would make the item
 * vanish from players' bags and vaults, so every one of them must keep resolving.
 */
const LIVE = {
  gear: [
    'apprenticerobe', 'apprenticeshoes', 'apprenticeskirt', 'apprenticesleeves', 'apprenticewand', 'ashenbrand',
    'budgearms', 'budgeboots', 'budgechest', 'budgehelm', 'budgelegs', 'budgeshield', 'copperarms', 'copperboots',
    'copperchest', 'copperhatchet', 'copperhelm', 'copperlegs', 'copperonehammer', 'coppershield', 'darkarms',
    'darkboots', 'darkbow', 'darkchest', 'darkgreatsword', 'darkhammer', 'darkhammer_twohand', 'darkhelm', 'darklegs',
    'demonarms', 'demonboots', 'demonchest', 'demonhelm', 'demonlegs', 'demonshield', 'demonsword', 'grandiosering',
    'grandiosestaff', 'holyarms', 'holyboots', 'holychest', 'holyhammer', 'holyhammer_twohand', 'holyhelm', 'hunterbow',
    'ironpickaxe', 'orcblade', 'quiver', 'rangerboots', 'rangerbracers', 'rangerjerkin', 'rangerleggings', 'squireboots',
    'squirechausses', 'squiregloves', 'squirehammer', 'squiremail', 'varkarncape', 'varkarnhammer', 'volcanumheart',
    'volcanumwing', 'volcarms', 'volcboots', 'volcbow', 'volcchest', 'volchelm', 'volclegs', 'volcshield', 'volcspear',
    'yetihammer_twohand',
    // Smithed from parts players hold now (Cinderscale, Spirehorn, Lavavein, Hearthcore); not owned by anyone yet.
    'volcgreatsword',
  ],
  goods: [
    'acacia_logs', 'arrowhead', 'birch_logs', 'bones', 'burnt_shrimp', 'burnt_tuna', 'cooked_shrimp', 'cooked_trout',
    'cooked_tuna', 'copper_arrowhead', 'copper_bar', 'copper_ore', 'feather', 'iron_arrow', 'iron_bar', 'iron_ore',
    'oak_logs', 'palm_logs', 'pine_logs', 'potion_great', 'potion_large', 'potion_medium', 'shrimp', 'stingray',
    'tigershark', 'trout', 'tuna', 'willow_logs',
  ],
  parts: [
    'abyssalhide', 'ashmembrane', 'beetleshell', 'beetletusk', 'budgeclaw', 'budgefang', 'budgehide', 'budgehorn',
    'budgemembrane', 'budgescale', 'cinderhide', 'cinderscale', 'colossusfur', 'coralclaw', 'crocamber', 'crochide',
    'crocscute', 'croctooth', 'demonash', 'duskclaw', 'duskhide', 'duskscale', 'finmembrane', 'frostheart', 'frostshard',
    'giantbudgehorn', 'glacierclaw', 'gloomcore', 'gloommembrane', 'hearthcore', 'holydust', 'ironhideplate', 'lavavein',
    'obsidianclaw', 'piratebone', 'pirategold', 'raptorclaw', 'raptorskin', 'rimefur', 'rubyfacet', 'sandspine',
    'scimitar', 'scorpchitin', 'scorpsting', 'scythehorn', 'spirehorn', 'tidescale', 'tigerclaw', 'tigerskin',
    'varkarntusk', 'veincrystal', 'wolffang', 'wolfpelt', 'wormplate', 'yetifang', 'yetihide',
  ],
};

test('every item id held in a live save still resolves, so loading never drops it', () => {
  const gear = LIVE.gear.filter((id) => !gearById(aliasGearId(id)));
  const goods = LIVE.goods.filter((id) => !GOODS[aliasGoodId(id)]);
  const parts = LIVE.parts.filter((id) => !MATERIALS[id]);
  assert.deepEqual({ gear, goods, parts }, { gear: [], goods: [], parts: [] });
});

/** A save holding every live id: half the gear and a stack of every good and part in the vault, the rest in the bag. */
function liveSave() {
  const storage = Array.from({ length: STORAGE_SLOTS }, () => null);
  let at = 0;
  const crafted = {};
  LIVE.gear.forEach((id, i) => {
    crafted[id] = true;
    if (i % 2 && id !== 'volcanumwing' && id !== 'volcarms') storage[at++] = { k: 'gear', id, n: 1 };
  });
  const goods = {};
  LIVE.goods.forEach((id, i) => {
    goods[id] = i + 1;
    storage[at++] = { k: 'good', id, n: 150 + i };
  });
  const materials = {};
  LIVE.parts.forEach((id, i) => {
    materials[id] = i + 2;
    storage[at++] = { k: 'part', id, n: 40 + i };
  });
  return { crafted, goods, materials, storage, weapon: 'volcanumwing', armor: { arms: 'volcarms' } };
}

const totals = (p) => {
  const vault = {};
  for (const s of p.data.storage) if (s) vault[`${s.k}:${s.id}`] = (vault[`${s.k}:${s.id}`] || 0) + s.n;
  return vault;
};

test('a save holding every live item keeps all of it through load, save and load again (bag, vault, worn)', () => {
  const first = new Progress();
  first.sessionOnly = true;
  first.loadRaw(structuredClone(liveSave()));
  const second = new Progress();
  second.sessionOnly = true;
  second.loadRaw(structuredClone(huntSavePayload(first.data)));

  for (const p of [first, second]) {
    for (const id of LIVE.gear) assert.equal(p.data.crafted[id], true, `owned: ${id}`);
    assert.equal(p.data.crafted.knife, true);
    assert.equal(p.data.weapon, 'volcanumwing');
    assert.equal(p.data.armor.arms, 'volcarms');
    LIVE.goods.forEach((id, i) => assert.equal(p.data.goods[aliasGoodId(id)], i + 1, `bag good: ${id}`));
    LIVE.parts.forEach((id, i) => assert.equal(p.data.materials[id], i + 2, `bag part: ${id}`));
  }
  const want = totals(first);
  assert.deepEqual(totals(second), want);
  LIVE.goods.forEach((id, i) => assert.equal(want[`good:${aliasGoodId(id)}`], 150 + i, `vault good: ${id}`));
  LIVE.parts.forEach((id, i) => assert.equal(want[`part:${id}`], 40 + i, `vault part: ${id}`));
  LIVE.gear.forEach((id, i) => {
    if (i % 2 && id !== 'volcanumwing' && id !== 'volcarms') assert.equal(want[`gear:${id}`], 1, `vault gear: ${id}`);
  });
});
