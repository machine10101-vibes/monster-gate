import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { craftSkillOf, madeAtForge } from '../src/data/bowyer.js';
import { GEAR, HIDE_CRAFTED, SETS, forgeable, gearById, monsterBars, setById } from '../src/data/catalog.js';
import { TANNER, isLeatherwork } from '../src/data/leather.js';
import { STALKERS, STALKER_PIECES, STALKER_SET_IDS, stalkerBySet } from '../src/data/rogueSets.js';
import { WEAVER, isLoomwork, isMonsterCloth } from '../src/data/weaving.js';
import { PAINTER_SETS, painterFor } from '../src/entities/armorSets.js';
import { slimSculpt } from '../src/entities/armorStalker.js';
import { buildTrophies, isRegalia } from '../src/entities/weaponModels.js';
import { Progress } from '../src/systems/progress.js';
import { bySet, firstSets, setLine } from '../src/ui/craftSets.js';

const SLOTS = ['helm', 'chest', 'arms', 'legs', 'boots'];
const names = (recipe) => Object.keys(recipe || {});
const has = (recipe, tail) => names(recipe).some((k) => k.endsWith(tail));
/** A monster's own sets: not the smith's, the weaver's or the tanner's. */
const monsterSets = SETS.filter((s) => !['smith', WEAVER, TANNER].includes(s.monster));
const made = (set) => GEAR.filter((g) => g.set === set.id && g.type === 'armor' && forgeable(g) && (SLOTS.includes(g.slot) || g.slot === 'book'));
const voxels = (M) => M.data.reduce((n, v) => n + (v ? 1 : 0), 0);

test('a monster\'s metal set is forged, its leather set is made at the leather table and its cloth set at the loom', () => {
  const seen = { smithing: 0, leatherworking: 0, weaving: 0 };
  for (const set of monsterSets) {
    const want = { metal: 'smithing', leather: 'leatherworking', cloth: 'weaving' }[set.tier];
    if (!want) continue;
    for (const g of made(set)) {
      if (set.tier === 'metal' && HIDE_CRAFTED.includes(g.id)) continue;
      assert.equal(craftSkillOf(g), want, `${g.id} of the ${set.tier} set ${set.id}`);
      assert.equal(madeAtForge(g), want === 'smithing', g.id);
      seen[want]++;
    }
  }
  assert.ok(seen.smithing > 100 && seen.leatherworking > 250 && seen.weaving > 100, JSON.stringify(seen));
});

test('each craft has its own stuff in the recipe: bars at the forge, leather and plates at the table, cloth at the loom', () => {
  for (const set of monsterSets) for (const g of made(set)) {
    const r = g.recipe;
    if (set.tier === 'leather') {
      assert.ok(has(r, '_leather') && has(r, '_plate'), `${g.id} takes leather and plates`);
      assert.ok(!has(r, '_bar') && !has(r, '_cloth'), `${g.id} takes no bars and no cloth`);
      assert.equal(monsterBars(g), null, g.id);
    } else if (set.tier === 'cloth') {
      assert.ok(has(r, '_cloth'), `${g.id} takes cloth`);
      assert.ok(!has(r, '_bar') && !has(r, '_plate') && !has(r, '_leather'), `${g.id} takes no bars, plates or leather`);
      assert.ok(isMonsterCloth(g) && isLoomwork(g) && !isLeatherwork(g), g.id);
      assert.equal(monsterBars(g), null, g.id);
    } else if (set.tier === 'metal' && !HIDE_CRAFTED.includes(g.id)) {
      assert.ok(!has(r, '_leather') && !has(r, '_plate') && !has(r, '_cloth'), `${g.id} takes no leather, plates or cloth`);
    }
    assert.ok(names(r).some((k) => !/_(bar|plate|leather|cloth)$/.test(k)), `${g.id} still takes the monster's parts`);
    if (set.tier !== 'metal') assert.ok(g.forgeXp > 0, `${g.id} gives experience of its own craft`);
  }
});

test('a mage sews a monster robe with Weaving and cloth, and Smithing no longer comes into it', () => {
  const robe = gearById('budgeclothrobe');
  assert.equal(robe.reqSmith, 27);
  assert.deepEqual(robe.recipe, { budgemembrane: 5, budgehide: 2, giantbudgehorn: 1, highland_cloth: 3 });
  const p = new Progress();
  const kit = { materials: { budgemembrane: 5, budgehide: 2, giantbudgehorn: 1 }, goods: { highland_cloth: 3 }, crafted: {} };
  p.loadRaw({ ...kit, xp: { smithing: 1e7 } });
  assert.equal(p.craftLock(robe), 'weave:27');
  p.loadRaw({ ...kit, xp: { weaving: 1e7 } });
  assert.equal(p.craftLock(robe), '');
  // The levels the older pieces are made at did not move when the rogue sets were added.
  assert.equal(gearById('budgehelm').reqSmith, 21);
  assert.equal(gearById('budgeleatherchest').reqSmith, 26);
});

test('every monster whose parts make armor has a five-piece Stalker set for rogues, made at the leather table', () => {
  const withParts = new Set(monsterSets.filter((s) => !STALKER_SET_IDS.includes(s.id) && made(s).length).map((s) => s.monster));
  assert.deepEqual([...new Set(STALKERS.map((s) => s.monster))].sort(), [...withParts].sort());
  assert.equal(STALKERS.length, withParts.size);
  for (const s of STALKERS) {
    const set = setById(s.id);
    assert.ok(set, s.id);
    assert.equal(set.tier, 'leather');
    assert.equal(set.role, 'Rogue');
    assert.equal(set.monster, s.monster);
    assert.ok(setById(s.base) && setById(s.base).monster === s.monster, `${s.id} is cut from a set of the same monster`);
    const pieces = GEAR.filter((g) => g.set === s.id);
    assert.deepEqual(pieces.map((g) => g.slot), STALKER_PIECES.map((p) => p[0]), s.id);
    for (const g of pieces) {
      assert.ok(g.stalker && g.light && !g.found, g.id);
      assert.equal(craftSkillOf(g), 'leatherworking', g.id);
      const from = GEAR.find((b) => b.set === s.base && b.slot === g.slot);
      assert.equal(g.reqSmith, from.reqSmith, `${g.id} is made at the level of the piece it is cut from`);
      assert.ok(g.desc && g.name.includes('Stalker'), g.id);
    }
    assert.equal(stalkerBySet(s.id), s);
  }
  assert.equal(new Set(GEAR.map((g) => g.id)).size, GEAR.length, 'no gear id is used twice');
});

test('a Stalker set is lighter than the monster\'s plate and takes no more of its parts than the set it is cut from', () => {
  const total = (id) => GEAR.filter((g) => g.set === id && SLOTS.includes(g.slot)).reduce((n, g) => n + g.def, 0);
  for (const s of STALKERS) {
    for (const plate of SETS.filter((x) => x.monster === s.monster && x.tier === 'metal')) {
      assert.ok(total(s.id) < total(plate.id), `${s.id} ${total(s.id)} against ${plate.id} ${total(plate.id)}`);
    }
    for (const g of GEAR.filter((x) => x.set === s.id)) {
      const from = GEAR.find((b) => b.set === s.base && b.slot === g.slot);
      for (const [k, n] of Object.entries(g.recipe)) {
        if (/_(plate|leather)$/.test(k)) continue;
        assert.ok(n <= from.recipe[k], `${g.id} takes ${n} ${k}, the ${from.id} ${from.recipe[k]}`);
      }
    }
    const bonus = setById(s.id);
    assert.ok(bonus.ranged <= 0.1, `${s.id} gives no more ranged damage than any set may`);
    assert.ok(bonus.crit > 0 && bonus.crit <= 0.3, `${s.id} is a critical-chance set`);
    assert.ok(/critical chance/.test(bonus.bonus), s.id);
  }
});

test('a Stalker set is drawn as its monster\'s own set cut close: a painter for each, and sculpted pieces drawn in', () => {
  for (const s of STALKERS) {
    assert.ok(PAINTER_SETS.includes(s.id), s.id);
    const p = painterFor(s.id);
    for (const k of ['paintHelm', 'paintChest', 'paintArm', 'paintLeg']) assert.equal(typeof p[k], 'function', `${s.id} ${k}`);
    assert.equal(isRegalia(s.id), isRegalia(s.base), s.id);
  }
  // A sculpted cuirass: nothing new stands anywhere, and what stood out is drawn in.
  for (const id of ['bullbrassstalker', 'ravagerhidestalker', 'budgehidestalker']) {
    const base = stalkerBySet(id).base;
    let was = 0;
    let now = 0;
    for (const slot of SLOTS) {
      const whole = buildTrophies(base, slot);
      const slim = buildTrophies(id, slot);
      assert.equal(slim.length, whole.length, `${id} ${slot}`);
      assert.equal(buildTrophies(id, slot), slim, 'made once');
      whole.forEach((t, i) => {
        assert.equal(slim[i].at, t.at);
        assert.ok(voxels(slim[i].r.M) <= voxels(t.r.M), `${id} ${slot} ${t.at} is no bulkier`);
        was += voxels(t.r.M);
        now += voxels(slim[i].r.M);
      });
    }
    assert.ok(now < was * 0.95, `${id} is slimmer: ${now} of ${was}`);
  }
  const [chest] = buildTrophies('brassbullset', 'chest');
  assert.equal(slimSculpt(chest.r, 'nowhere'), chest.r, 'a piece for a joint it does not know is left alone');
});

test('what is cut from hide is made at the leather table: the hide capes and the Herdking Hide, its stone shield aside', () => {
  const capes = GEAR.filter((g) => g.slot === 'cape' && forgeable(g) && ![WEAVER, TANNER].includes(g.monster));
  assert.deepEqual(capes.map((g) => g.id).sort(), ['budgecape', 'duskcape', 'tidecape', 'volcanumcape', 'wolfcape', 'yeticape']);
  const herdking = GEAR.filter((g) => g.set === 'cyclopsset' && SLOTS.includes(g.slot));
  assert.equal(herdking.length, 5);
  for (const g of [...capes, ...herdking]) {
    assert.equal(craftSkillOf(g), 'leatherworking', g.id);
    assert.ok(has(g.recipe, '_leather') && has(g.recipe, '_plate') && !has(g.recipe, '_bar'), `${g.id} ${names(g.recipe)}`);
    assert.ok(g.forgeXp > 0 && monsterBars(g) === null, g.id);
  }
  assert.equal(craftSkillOf(gearById('cycshield')), 'smithing');
  assert.equal(gearById('wolfcape').reqSmith, 24, 'at the level it always had');
});

test('the leather and tailor menus list whole sets: what can be made first, then what is in reach, then what is to come', () => {
  const list = GEAR.filter(isLeatherwork);
  const p = new Progress();
  p.loadRaw({});
  const cls = (g) => (p.crafted(g.id) ? 'done' : p.craftLock(g) ? (p.smithKnown(g) ? '' : 'locked') : 'ready');
  const sets = bySet(list, cls);
  assert.equal(sets.reduce((n, s) => n + s.pieces.length, 0), list.length, 'a new hunter is shown every piece');
  const tiger = sets.find((s) => s.key === 'tigerleather');
  assert.deepEqual(tiger.pieces.map((g) => g.slot), SLOTS);
  assert.match(setLine(tiger, 'Leatherworking'), /^\S.* · Leatherworking \d+ to \d+$/);
  assert.equal(sets.find((s) => s.key === 'hidecapes').pieces.length, 6);
  const locked = sets.filter((s) => s.rank === 2).map((s) => s.lo);
  assert.deepEqual(locked, [...locked].sort((a, b) => a - b), 'the nearest level first');
  const { shown, left } = firstSets(sets, 48);
  const n = shown.reduce((m, s) => m + s.pieces.length, 0);
  assert.ok(n >= 48 && n < 60 && left === list.length - n, 'a page is whole sets');
  // Made sets go last and ready ones first.
  const order = bySet(list, (g) => (g.set === 'tigerleather' ? 'done' : g.id === 'hellleatherhelm' ? 'ready' : 'locked')).map((s) => s.key);
  assert.equal(order.at(-1), 'tigerleather');
  assert.equal(order[0], 'hellleather');
  // Both menus open on everything, so a set above the hunter's level is there, locked, and not hidden.
  const src = (f) => readFileSync(new URL(`../src/ui/${f}.js`, import.meta.url), 'utf8');
  for (const f of ['leatherworking', 'weaving']) assert.match(src(f), /kind: 'all', show: 'all', pick: null/, f);
});
