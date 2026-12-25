import test from 'node:test';
import assert from 'node:assert/strict';
import { isLeatherwork } from '../src/data/leather.js';
import { GEAR, MATERIALS, dropsOf, forgeable, gearById, monsterBars, monsterBarCount, barMetalFor, monsterById, monsterForgeGroups } from '../src/data/catalog.js';
import { GOODS } from '../src/data/gathering.js';
import { METALS } from '../src/data/metals.js';
import { isWovenGear } from '../src/data/weaving.js';
import { LEGEND_SWORDS, LEGEND_GROUP } from '../src/data/legendSwords.js';
import { PIT_SPHINX_WEAPONS } from '../src/data/pitSphinxGear.js';
import { GREAT_WEAPONS } from '../src/data/greatGear.js';
import { GRAND_WEAPONS } from '../src/data/grandGear.js';
import { PROC_CHANCE, PROC_MONSTER, RARE_PROCS, procChances } from '../src/data/rareProcs.js';
import { fireRareProc, rollRareProcs } from '../src/systems/rareProcs.js';
import { cleanHunterFx } from '../src/net/hunterFx.js';
import { weaponFamily } from '../src/entities/weaponCombat.js';
import { comboStyle } from '../src/entities/attackCombos.js';
import { gearQuality, gearTipLines } from '../src/ui/itemTip.js';
import { gearLevel } from '../src/data/disenchant.js';
import { Progress } from '../src/systems/progress.js';

const legends = () => GEAR.filter((g) => g.legend);

test('there are ten legendary two-hand swords, each forged from the parts of at least two bosses', () => {
  assert.equal(LEGEND_SWORDS.length, 10);
  assert.equal(legends().length, 10);
  assert.equal(new Set(LEGEND_SWORDS.map((s) => s.name)).size, 10);
  for (const s of LEGEND_SWORDS) {
    const g = gearById(s.id);
    assert.equal(g.wtype, 'twosword', s.id);
    assert.equal(g.item.style, 'twohand', s.id);
    assert.ok(forgeable(g), `${s.id} is forged`);
    assert.ok(s.bosses.length >= 2, `${s.id} is made of several bosses`);
    // Every boss it names gives it at least one part, and every part comes from one of those bosses.
    const partsOf = (boss) => dropsOf(boss).map((d) => d.id).filter((id) => MATERIALS[id]);
    for (const boss of s.bosses) {
      assert.ok(monsterById(boss), `${s.id}: ${boss} is a monster`);
      assert.ok(partsOf(boss).some((id) => s.recipe[id] > 0), `${s.id} uses a part of ${boss}`);
    }
    for (const id of Object.keys(s.recipe)) assert.ok(s.bosses.some((boss) => partsOf(boss).includes(id)), `${s.id}: ${id} drops from one of its bosses`);
  }
});

test('the legendary swords outrank every other forged two-hand sword and sit at the top of Smithing', () => {
  // Some are not forged and stand above them: what the bosses of the six deepest instances drop whole, for a hunter
  // thirty levels on.
  const drops = new Set([...PIT_SPHINX_WEAPONS, ...GRAND_WEAPONS, ...GREAT_WEAPONS].map((g) => g.id));
  const best = Math.max(...GEAR.filter((g) => g.wtype === 'twosword' && !g.legend && !drops.has(g.id)).map((g) => g.item.dmg));
  for (const g of legends()) {
    assert.ok(g.item.dmg > best, `${g.id} (${g.item.dmg}) against ${best}`);
    assert.ok(g.reqSmith >= 90 && g.reqSmith <= 99, `${g.id} Smithing ${g.reqSmith}`);
    assert.equal(gearLevel(g), g.reqSmith);
    assert.equal(gearQuality(g), 'legend');
    assert.ok(g.reqLevel > 0 && g.reqAttack > 0, `${g.id} asks for Strength and Attack`);
  }
});

test('the game holds a legendary sword in two hands by its id, since its name does not say what it is', () => {
  for (const s of LEGEND_SWORDS) {
    assert.equal(weaponFamily({}, s.id), 'heavy', s.id);
    assert.equal(comboStyle({}, s.id), 'greatsword', s.id);
  }
});

test('each legendary sword has a proc of its own, which other hunters are told about', () => {
  const names = new Set(Object.values(RARE_PROCS).map((p) => p.name));
  assert.equal(names.size, Object.keys(RARE_PROCS).length, 'no two procs share a name');
  for (const s of LEGEND_SWORDS) {
    assert.equal(PROC_MONSTER[s.id], s.id);
    assert.equal(RARE_PROCS[s.id].name, s.proc.name);
    const chance = procChances(s.id, [])[s.id];
    assert.equal(chance, s.chance || PROC_CHANCE.weapon, `${s.id} chance`);
    assert.ok(gearById(s.id).desc.includes(`${Math.round(chance * 100)}% chance of ${s.proc.name}`), `${s.id} describes its proc`);
    assert.ok(gearTipLines(gearById(s.id)).some((l) => l.text.startsWith('Chance on hit:') && l.text.includes(s.proc.name)), `${s.id} shows its proc on the item card`);
    // The message a hunter's screen sends, and the world passes on to everyone nearby.
    assert.deepEqual(cleanHunterFx({ k: 'rare', a: s.id, m: 'm12', p: [1, 2, 3] }), { k: 'rare', a: s.id, p: [1, 2, 3], m: 'm12' });
  }
  assert.equal(cleanHunterFx({ k: 'rare', a: 'notasword', p: [1, 2, 3] }), null);
});

/** A game that swallows every effect call and records what a proc does to monsters and to the hunter. */
function stubGame() {
  const anything = () => new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => 0 : anything()), apply: () => anything() });
  const log = { hits: [], afflicts: [], healed: 0, sent: [] };
  const monster = (id, x) => ({
    serverId: id, x, y: 0, z: 0, dead: false,
    afflict(kind, time, power) { log.afflicts.push({ id, kind, time, power }); },
  });
  const monsters = [monster('a', 0), monster('b', 1.5), monster('c', -2), monster('d', 2.5)];
  const base = {
    monsters,
    world: { heightAt: () => 0 },
    player: { pos: { x: -1, y: 0, z: 0 }, maxHp: 1000, dead: false, heal(n) { log.healed += n; } },
    strikeMonster(m, dmg) { log.hits.push({ id: m.serverId, dmg }); },
    screenOf: () => [0, 0],
    mmo: { sendHunterFx(fx) { log.sent.push(fx); } },
    items: [],
    _rareProc: false,
    progress: { data: { armor: {} } },
  };
  const game = new Proxy(base, { get: (t, k) => (k in t ? t[k] : anything()), set: (t, k, v) => ((t[k] = v), true) });
  return { game, log, monsters };
}

test('every legendary proc lands its bonus hit, leaves its mark, and is sent on for others to see', () => {
  for (const s of LEGEND_SWORDS) {
    const { game, log, monsters } = stubGame();
    assert.equal(fireRareProc(game, s.id, monsters[0], 100), true, s.id);
    assert.deepEqual(log.hits[0], { id: 'a', dmg: Math.round(100 * s.proc.bonus) }, `${s.id} bonus hit`);
    assert.ok(log.afflicts.some((a) => a.id === 'a') || log.healed > 0, `${s.id} does more than damage`);
    assert.equal(log.sent.length, 1, `${s.id} is told to the world`);
    assert.ok(cleanHunterFx(log.sent[0]), `${s.id} message is accepted`);
    assert.equal(log.sent[0].a, s.id);
    assert.equal(game._rareProc, false, `${s.id} clears the guard against procs on its own hits`);
  }
});

test('the procs are different from each other in what they do', () => {
  const sig = (id) => {
    const { game, log, monsters } = stubGame();
    fireRareProc(game, id, monsters[0], 100);
    return JSON.stringify([log.hits.map((h) => `${h.id}:${h.dmg}`), log.afflicts.map((a) => `${a.id}:${a.kind}:${a.time}`), log.healed]);
  };
  const seen = new Map();
  for (const s of LEGEND_SWORDS) {
    const k = sig(s.id);
    assert.ok(!seen.has(k), `${s.id} does exactly what ${seen.get(k)} does`);
    seen.set(k, s.id);
  }
});

test('a hit with a legendary sword in hand rolls its proc at its own chance', () => {
  const { game, log, monsters } = stubGame();
  game.items = [{ id: 'ninegates', _equippedWeapon: true }];
  assert.equal(rollRareProcs(game, monsters[0], 50, () => 0.139), 'ninegates');
  assert.equal(log.sent.length, 1);
  assert.equal(rollRareProcs(game, monsters[0], 50, () => 0.141), null);
  game.items = [{ id: 'crowthorn', _equippedWeapon: true }];
  assert.equal(rollRareProcs(game, monsters[0], 50, () => 0.121), null);
  assert.equal(rollRareProcs(game, monsters[0], 50, () => 0.119), 'crowthorn');
});

test('every forged piece of monster gear takes metal bars, of the metal its level can work', () => {
  const monsterGear = GEAR.filter((g) => forgeable(g) && !isWovenGear(g) && !isLeatherwork(g) && g.monster !== 'smith');
  assert.ok(monsterGear.length > 320);
  const bars = new Set(METALS.map((m) => m.barId));
  for (const g of monsterGear) {
    const inRecipe = Object.keys(g.recipe).filter((id) => bars.has(id));
    assert.equal(inRecipe.length, 1, `${g.id} takes one kind of bar`);
    assert.ok(GOODS[inRecipe[0]], `${inRecipe[0]} is a bag item`);
    assert.ok(g.recipe[inRecipe[0]] >= 1);
    // The few knight and orc hammers that always took bars keep the ones they had.
    if (Object.keys(g.recipe).length === 1) continue;
    const metal = barMetalFor(g.reqSmith);
    assert.deepEqual(monsterBars(g), { [metal.barId]: monsterBarCount(g) });
    assert.equal(inRecipe[0], metal.barId, `${g.id} (Smithing ${g.reqSmith}) takes ${metal.name}`);
    assert.equal(g.recipe[metal.barId], monsterBarCount(g));
    // A smith who can forge the piece can smelt its bars.
    assert.ok(metal.smith <= g.reqSmith, `${g.id}: ${metal.name} needs Smithing ${metal.smith}`);
    assert.ok(Object.keys(g.recipe).some((id) => MATERIALS[id]), `${g.id} still takes monster parts`);
  }
  // Smithed gear and things that are not forged are untouched.
  assert.equal(monsterBars(gearById('ironsword')), null);
  assert.equal(monsterBars(gearById('bellwardenclaw')), null);
  assert.deepEqual(gearById('irongreatsword').recipe, { iron_bar: gearById('irongreatsword').recipe.iron_bar });
});

test('the bar rises with the level of the piece, copper at the bottom and dragonite at the top', () => {
  assert.deepEqual([1, 14, 15, 29, 30, 49, 50, 64, 65, 79, 80, 89, 90, 91, 92, 96, 97, 99].map((lv) => barMetalFor(lv).id),
    ['copper', 'copper', 'iron', 'iron', 'steel', 'steel', 'mithril', 'mithril', 'adamite', 'adamite', 'titanium', 'titanium', 'platinum', 'platinum', 'rune', 'rune', 'dragonite', 'dragonite']);
  assert.equal(gearById('tigerclaws').recipe.copper_bar, 2);
  assert.equal(gearById('darkgreatsword').recipe.steel_bar, 3);
  assert.equal(gearById('grimgreatsword').recipe.dragonite_bar, 3);
  assert.equal(gearById('wintereclipse').recipe.platinum_bar, 10);
  assert.equal(gearById('ninegates').recipe.dragonite_bar, 12);
  // Bigger pieces take more.
  const g = (id) => monsterBarCount(gearById(id));
  assert.ok(g('grimgreatsword') > g('grimsword'));
  assert.ok(g('grimsword') > g('grimwand'));
  const chest = GEAR.find((x) => x.monster === 'grimthresh' && x.slot === 'chest' && forgeable(x));
  const boots = GEAR.find((x) => x.monster === 'grimthresh' && x.slot === 'boots' && forgeable(x));
  assert.ok(monsterBarCount(chest) > monsterBarCount(boots));
});

test('forging monster gear spends the bars with the parts, and cannot be done without them', () => {
  const store = new Map();
  globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) };
  const pr = new Progress();
  const g = gearById('darkgreatsword');
  pr.data.xp = { ...(pr.data.xp || {}), smithing: 1e9 };
  for (const [id, n] of Object.entries(g.recipe)) if (MATERIALS[id]) pr.data.materials[id] = n;
  pr.data.seen.darksycledragon = true;
  assert.ok(pr.level('smithing') >= g.reqSmith);
  assert.equal(pr.recipeReady(g), false, 'parts alone are not enough');
  pr.data.goods = { ...(pr.data.goods || {}), steel_bar: 3 };
  assert.equal(pr.recipeReady(g), true);
  assert.equal(pr.craftLock(g), '');
  assert.equal(pr.craft(g.id), true);
  assert.equal(pr.good('steel_bar'), 0);
  for (const id of Object.keys(g.recipe)) assert.equal(pr.stockOf(id), 0, id);
  assert.ok(pr.crafted(g.id));
});

test('the forge files the legendary swords in a group of their own, shown once every one of its bosses is met', () => {
  const groups = monsterForgeGroups();
  const last = groups.at(-1);
  assert.equal(last.monster.id, LEGEND_GROUP.id);
  assert.equal(last.legend, true);
  assert.equal(last.pieces.length, 10);
  assert.deepEqual(last.pieces.map((p) => p.reqSmith), [...last.pieces.map((p) => p.reqSmith)].sort((a, b) => a - b));
  for (const grp of groups.slice(0, -1)) assert.ok(!grp.pieces.some((p) => p.legend));
  const store = new Map();
  globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) };
  const pr = new Progress();
  const g = gearById('stormcinder');
  assert.equal(pr.gearSeen(g), false);
  pr.data.seen.volcanum = true;
  assert.equal(pr.gearSeen(g), false, 'one boss of two is not enough');
  pr.data.seen.skyrend = true;
  assert.equal(pr.gearSeen(g), true);
});
