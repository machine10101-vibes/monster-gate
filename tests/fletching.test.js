import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { ARROW_TYPES, GOODS, GOODS_ORDER, HEADS_PER_BAR, LEVEL_SKILLS, SHAFT_IDS, SKILL_ORDER, xpForLevel } from '../src/data/gathering.js';
import { ARROW_IDS, HEAD_IDS, arrowIdFor, arrowLevel, arrowXp, headIdFor, topArrowMetal } from '../src/data/fletching.js';
import { METALS } from '../src/data/metals.js';
import { Progress } from '../src/systems/progress.js';
import { hasGoodsModel } from '../src/world/gatherModels.js';

const src = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');

function bag(goods = {}, xp = {}) {
  const p = new Progress();
  p.loadRaw({ goods, xp, crafted: {}, materials: {} });
  return p;
}

test('every metal has its own arrowhead and arrow, with iron keeping the original ids', () => {
  assert.equal(METALS.length, 9);
  assert.equal(headIdFor('iron'), 'arrowhead');
  assert.equal(arrowIdFor('iron'), 'iron_arrow');
  assert.deepEqual(ARROW_TYPES, ARROW_IDS);
  assert.equal(ARROW_IDS.length, 9);
  for (const m of METALS) {
    assert.ok(GOODS[headIdFor(m.id)], `${m.id} arrowhead is a good`);
    assert.ok(GOODS[arrowIdFor(m.id)], `${m.id} arrow is a good`);
    assert.equal(GOODS[arrowIdFor(m.id)].kind, 'arrow');
    assert.ok(GOODS_ORDER.includes(arrowIdFor(m.id)), `${m.id} arrow shows in the bag`);
    assert.ok(hasGoodsModel(headIdFor(m.id)), `${m.id} arrowhead has a 3D model`);
    assert.ok(hasGoodsModel(arrowIdFor(m.id)), `${m.id} arrow has a 3D model`);
  }
  assert.equal(new Set(HEAD_IDS).size, 9);
});

test('arrow metals unlock with their smithing level, and the top metal follows Fletching', () => {
  for (const m of METALS) assert.equal(arrowLevel(m), m.smith);
  assert.equal(topArrowMetal(1).id, 'copper');
  assert.equal(topArrowMetal(15).id, 'iron');
  assert.equal(topArrowMetal(999).id, 'dragonite');
  assert.ok(SKILL_ORDER.includes('fletching'));
  assert.equal(LEVEL_SKILLS.fletching.name, 'Fletching');
  assert.deepEqual(LEVEL_SKILLS.fletching.unlocks[0], [1, 'Copper arrows']);
});

test('higher metals pay more Fletching experience per arrow', () => {
  const xp = METALS.map(arrowXp);
  assert.deepEqual(xp, [...xp].sort((a, b) => a - b));
  assert.ok(xp[0] >= 1);
});

test('one bar of any metal forges fifteen of its arrowheads, once that metal is unlocked', () => {
  const p = bag({ copper_bar: 2, iron_bar: 1 });
  assert.equal(p.forgeHeads('copper', true), 2 * HEADS_PER_BAR);
  assert.equal(p.good('copper_arrowhead'), 2 * HEADS_PER_BAR);
  assert.equal(p.good('copper_bar'), 0);
  assert.equal(p.good('iron_bar'), 1, 'other metals are untouched');
  const locked = bag({ mithril_bar: 1 }, { smithing: xpForLevel(10) });
  assert.equal(locked.forgeHeads('mithril'), 0, 'mithril needs Smithing 50');
  assert.equal(locked.good('mithril_bar'), 1);
  const iron = bag({ iron_bar: 1 }, { smithing: xpForLevel(15) });
  assert.equal(iron.forgeHeads(), HEADS_PER_BAR, 'iron is the default and keeps its id');
  assert.equal(iron.good('arrowhead'), HEADS_PER_BAR);
});

test('fletching makes an arrow of the chosen metal from its head, any wood shaft and a feather', () => {
  const p = bag({ steel_arrowhead: 3, birch_shaft: 2, oak_shaft: 5, feather: 3 }, { fletching: xpForLevel(30) });
  assert.equal(p.fletchArrows('steel', 'oak_shaft', false), 1, 'one at a time');
  assert.equal(p.good('steel_arrow'), 1);
  assert.equal(p.good('steel_arrowhead'), 2);
  assert.equal(p.good('oak_shaft'), 4);
  assert.equal(p.good('feather'), 2);
  assert.equal(p.fletchArrows('steel', 'birch_shaft', true), 2, 'all that the heads, shafts and feathers allow');
  assert.equal(p.good('steel_arrow'), 3);
  assert.equal(p.good('steel_arrowhead'), 0);
  assert.equal(p.good('feather'), 0);
});

test('ten heads, ten shafts and ten feathers make ten arrows, whatever the bag and the quiver hold', () => {
  const total = (p) => p.arrowsCarried('iron_arrow');
  const cases = [
    { iron_arrow: 0 },
    { iron_arrow: 95 }, // the ten cross into a second slot
    { iron_arrow: 93, iron_bar: 20 * 40 }, // a bag past its slots used to swallow some of them
    { iron_arrow: 0, iron_bar: 20 * 37 }, // full, but the parts free their own slots
  ];
  for (const extra of cases) for (const quiver of [null, 0, 40, 95, 99]) {
    const p = bag({ arrowhead: 10, birch_shaft: 10, feather: 10, ...extra }, { fletching: xpForLevel(20) });
    if (quiver !== null) {
      p.data.armor.quiver = 'quiver';
      p.data.ammo = 'iron_arrow';
      p.data.quiverLoad = { id: 'iron_arrow', n: quiver };
    }
    const before = total(p);
    const label = JSON.stringify({ extra, quiver });
    assert.equal(p.fletchArrows('iron', 'birch_shaft', 10), 10, label);
    assert.equal(total(p) - before, 10, label);
    for (const id of ['arrowhead', 'birch_shaft', 'feather']) assert.equal(p.good(id), 0, `${id} ${label}`);
  }
});

test('one bar always gives fifteen arrowheads and one log fifteen shafts, or nothing is used', () => {
  // 41 slots: one past the bag, as an old save can be. The heads already there have room for only five more.
  const heads = bag({ iron_bar: 1, arrowhead: 15, coal: 39 }, { smithing: xpForLevel(20) });
  assert.equal(heads.forgeHeads('iron'), 15);
  assert.equal(heads.good('arrowhead'), 30);
  const over = bag({ iron_bar: 1, arrowhead: 15, coal: 45 }, { smithing: xpForLevel(20) });
  const made = over.forgeHeads('iron');
  assert.equal(over.good('arrowhead'), 15 + made);
  assert.equal(over.good('iron_bar'), made ? 0 : 1);
  const logs = bag({ oak_logs: 3, oak_shaft: 15, coal: 45 }, {});
  logs.data.journal = { ...logs.data.journal, ownedTools: { knife: true } };
  const cut = logs.carveShafts('oak_logs', true);
  assert.equal(cut, 45);
  assert.equal(logs.good('oak_shaft'), 60);
});

test('fletching gives Fletching experience per arrow, scaled by metal', () => {
  const p = bag({ copper_arrowhead: 4, birch_shaft: 4, feather: 4 }, {});
  const before = p.xp('fletching');
  assert.equal(p.fletchArrows('copper', 'birch_shaft', true), 4);
  assert.equal(p.xp('fletching') - before, 4 * arrowXp(METALS[0]));
});

test('a metal too high for the hunter\'s Fletching level is refused and uses nothing', () => {
  const p = bag({ iron_arrowhead: 1, arrowhead: 1, birch_shaft: 1, feather: 1 }, {});
  assert.equal(p.level('fletching'), 1);
  assert.equal(p.fletchArrows('iron', 'birch_shaft', true), 0, 'iron arrows need Fletching 15');
  assert.equal(p.good('arrowhead'), 1);
  assert.equal(p.good('birch_shaft'), 1);
  assert.equal(p.good('feather'), 1);
  assert.equal(p.good('iron_arrow'), 0);
});

test('fletching needs a shaft of a real wood and cannot be made from thin air', () => {
  const p = bag({ copper_arrowhead: 1, feather: 1 }, {});
  assert.equal(p.fletchArrows('copper', 'birch_shaft', true), 0, 'no shaft');
  assert.equal(p.fletchArrows('copper', 'copper_arrowhead', true), 0, 'not a shaft');
  assert.ok(SHAFT_IDS.includes('oak_shaft'));
});

test('the Fletching menu opens from the Skill Tree tile and lists every arrow type', () => {
  const stats = src('../src/ui/stats.js');
  assert.match(stats, /if \(id === 'fletching'\) \{[\s\S]{0,200}game\.hud\.openPanel\('fletching', game\)/);
  const hud = src('../src/ui/hud.js');
  assert.match(hud, /name === 'fletching'[\s\S]{0,200}mountFletching\(body, game\)/);
  const menu = src('../src/ui/fletching.js');
  assert.match(menu, /METALS\.map|for \(const \w+ of METALS\)/);
  assert.match(menu, /fletchArrows\(metal\.id, shaftId, Math\.min\(ARROWS_PER_STEP, total - made\)\)/);
  assert.match(menu, /Make \$\{ARROWS_PER_STEP\}/);
  assert.match(menu, /import \{[^}]*INVENTORY_FULL[^}]*\} from/);
  assert.match(menu, /Make 1/);
  assert.match(menu, /Make all/);
});

test('the forge bench forges arrowheads of every metal and no longer fletches', () => {
  const catalog = src('../src/ui/catalog.js');
  assert.match(catalog, /for \(const metal of METALS\)/);
  assert.doesNotMatch(catalog, /fletchArrows|madeArrows/);
  assert.match(catalog, /Arrows are fletched at the Fletching menu/);
});

test('the World 1 server keeps fletching goods and Fletching XP on save (it strips unknown ids)', async () => {
  const { sanitizeState, blankState } = await import('../server/persistence/schema.js');
  const s = blankState('Tester');
  s.goods = { copper_arrow: 4, copper_arrowhead: 3, mithril_arrow: 1, iron_arrow: 2, arrowhead: 1, feather: 2, birch_shaft: 5 };
  s.xp = { fletching: 123.5, smithing: 10 };
  const out = sanitizeState(JSON.parse(JSON.stringify(s)));
  assert.deepEqual(out.goods, s.goods);
  assert.equal(out.xp.fletching, 123.5);
  assert.ok(out.xp.fletching > 0, 'fletching is a saved skill');
});

test('arrows and feathers stack to 99 in a bag slot, and arrows in the quiver; other goods still stack to 20', async () => {
  const { ARROW_STACK, MAX_STACK, splitStacks, stackSlots, stackMaxOf, roomForCount, bagSlotsFrom } = await import('../src/systems/stacks.js');
  const { QUIVER_MAX } = await import('../src/data/gathering.js');
  assert.equal(ARROW_STACK, 99);
  assert.equal(QUIVER_MAX, 99);
  for (const id of [...ARROW_IDS, 'feather']) assert.equal(stackMaxOf(id), 99, `${id} stacks to 99`);
  for (const id of ['birch_shaft', 'copper_arrowhead', 'arrowhead', 'iron_bar', 'bones']) assert.equal(stackMaxOf(id), MAX_STACK, `${id} stays at 20`);
  assert.deepEqual(splitStacks(250, 99), [99, 99, 52]);
  assert.equal(stackSlots(99, 99), 1);
  assert.equal(stackSlots(100, 99), 2);
  assert.equal(roomForCount(50, 0, 99), 49, 'a part-filled arrow slot tops up to 99');
  assert.equal(roomForCount(0, 2, 99), 198);
  assert.equal(bagSlotsFrom({ goods: { steel_arrow: 198, feather: 100, birch_shaft: 21 } }), 2 + 2 + 2);
});

test('the bag fills arrows to 99 per slot and refuses past a full bag', () => {
  const p = bag({ steel_arrow: 98 }, {});
  assert.equal(p.bagSlotsUsed(), 1, '98 arrows are one slot');
  assert.equal(p.addGood('steel_arrow', 1), 1);
  assert.equal(p.bagSlotsUsed(), 1, '99 arrows are still one slot');
  assert.equal(p.addGood('steel_arrow', 1), 1);
  assert.equal(p.bagSlotsUsed(), 2, 'the 100th starts a second slot');
  const full = bag({ steel_arrow: 99 }, {});
  const used = full.bagSlotsUsed();
  assert.equal(full.roomFor('good', 'steel_arrow'), (40 - used) * 99, 'room follows free slots at 99 each');
  assert.equal(full.roomFor('good', 'birch_shaft'), (40 - used) * 20, 'shafts still use 20 a slot');
  assert.equal(full.roomFor('good', 'feather'), (40 - used) * 99, 'feathers use 99 a slot too');
});
