import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { LEVEL_SKILLS, SKILL_ORDER, xpForLevel } from '../src/data/gathering.js';
import { GEAR } from '../src/data/catalog.js';
import { ENCHANTS, ENCHANT_CAPS, ESSENCE_GRADES, applyXp, armorGuards, enchantById, enchantMods, enchantsFromReport, essenceCost, essenceGrade, fitsGear, learnGold, phoenixShare } from '../src/data/enchanting.js';
import { disenchantRange, disenchantXp, gearLevel, rollDisenchant } from '../src/data/disenchant.js';
import { GOODS } from '../src/data/gathering.js';
import { ENCHANT_STYLES } from '../src/systems/enchantFx.js';
import { Progress } from '../src/systems/progress.js';
import { honorPhoenix, onEnchantHit, onEnchantHurt, phoenixRebirth, refreshEnchants } from '../src/systems/enchanting.js';

const src = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
const weapon = GEAR.find((g) => g.type === 'weapon' && !g.starter);
const chest = GEAR.find((g) => g.type === 'armor' && g.slot === 'chest');

function hunter({ level = 1, gold = 0, crafted = {}, known = {}, enchants = {}, weaponId = null, armor = {}, goods = {} } = {}) {
  const p = new Progress();
  p.loadRaw({ xp: { enchanting: xpForLevel(level) }, gold, crafted, enchantsKnown: known, enchants, weapon: weaponId, armor, materials: {}, goods });
  return p;
}

test('Enchanting is a 1-99 skill with enchantments spread from level 1 to 99', () => {
  assert.ok(SKILL_ORDER.includes('enchanting'));
  assert.ok(LEVEL_SKILLS.enchanting.unlocks.length === ENCHANTS.length);
  const levels = ENCHANTS.map((e) => e.level);
  assert.equal(Math.min(...levels), 1);
  assert.equal(Math.max(...levels), 99);
  assert.ok(ENCHANTS.length >= 40, 'a wide spread of enchantments');
  assert.equal(new Set(ENCHANTS.map((e) => e.id)).size, ENCHANTS.length, 'ids are unique');
  // No stretch of more than six levels without a new enchantment.
  const sorted = [...new Set(levels)].sort((a, b) => a - b);
  for (let i = 1; i < sorted.length; i++) assert.ok(sorted[i] - sorted[i - 1] <= 6, `gap before ${sorted[i]}`);
  // Buffs, procs, lifesteal, guards and abilities are all represented.
  assert.ok(ENCHANTS.some((e) => e.stats));
  assert.ok(ENCHANTS.some((e) => e.proc));
  assert.ok(ENCHANTS.some((e) => e.leech));
  assert.ok(ENCHANTS.some((e) => e.guard));
  assert.ok(ENCHANTS.some((e) => e.phoenix));
  assert.ok(ENCHANTS.some((e) => e.target === 'weapon') && ENCHANTS.some((e) => e.target === 'armor'));
});

test('every enchantment has a visual style, and Vampiric drips blood', () => {
  for (const e of ENCHANTS) assert.ok(ENCHANT_STYLES[e.fx]?.length, `${e.id} has a look`);
  const blood = ENCHANT_STYLES[enchantById('vampiric').fx];
  assert.ok(blood.some((l) => l.mode === 'drip' && l.colors.every((c) => (c >> 16) > ((c >> 8) & 0xff))), 'red drops');
});

test('costs and experience climb with level', () => {
  const lo = enchantById('sharpness');
  const hi = enchantById('godslayer');
  assert.ok(learnGold(hi) > learnGold(lo));
  const total = (e) => essenceCost(e).reduce((n, c) => n + c.n, 0);
  assert.ok(total(hi) > total(lo));
  assert.ok(applyXp(hi) > applyXp(lo));
});

test('the trainer teaches for gold only once the Enchanting level is reached', () => {
  const p = hunter({ level: 1, gold: 1000 });
  assert.match(p.learnEnchantBlock('vampiric'), /Enchanting 16/);
  assert.equal(p.learnEnchant('vampiric'), false);
  assert.equal(p.learnEnchant('sharpness'), true);
  assert.equal(p.gold, 1000 - learnGold(enchantById('sharpness')));
  assert.ok(p.knowsEnchant('sharpness'));
  assert.match(p.learnEnchantBlock('sharpness'), /Already/);
  const poor = hunter({ level: 99, gold: 5 });
  assert.match(poor.learnEnchantBlock('godslayer'), /gold/);
});

test('binding an enchantment costs essence, pays XP, fits only its gear type and replaces the old one', () => {
  const p = hunter({ level: 20, gold: 5000, goods: { essence_faint: 40 }, crafted: { [weapon.id]: true, [chest.id]: true }, known: { vampiric: true, sharpness: true, vitality: true } });
  assert.match(p.enchantBlock(chest.id, 'vampiric'), /weapons/);
  assert.match(p.enchantBlock(weapon.id, 'ember'), /Learn/);
  const xp0 = p.xp('enchanting');
  assert.ok(p.enchantGear(weapon.id, 'sharpness'));
  assert.equal(p.enchantOf(weapon.id).id, 'sharpness');
  assert.ok(p.enchantGear(weapon.id, 'vampiric'));
  assert.equal(p.enchantOf(weapon.id).id, 'vampiric', 'the new enchantment replaces the old');
  assert.equal(p.xp('enchanting'), xp0 + applyXp(enchantById('sharpness')) + applyXp(enchantById('vampiric')));
  assert.equal(p.gold, 5000, 'binding costs no gold');
  assert.equal(p.good('essence_faint'), 40 - 1 - 5, 'Sharpness took 1 Faint Essence and Vampiric 5');
  assert.ok(p.enchantGear(chest.id, 'vitality'));
  // Saved and loaded again.
  const back = new Progress();
  back.loadRaw(JSON.parse(JSON.stringify(p.data)));
  assert.equal(back.enchantOf(weapon.id).id, 'vampiric');
  assert.equal(back.enchantOf(chest.id).id, 'vitality');
  // Tossing the piece takes its enchantment with it.
  assert.ok(p.releaseCrafted(weapon.id));
  assert.equal(p.enchantOf(weapon.id), null);
});

test('a save cannot hold an enchantment on the wrong gear or one that does not exist', () => {
  const p = hunter({ enchants: { [chest.id]: 'vampiric', [weapon.id]: 'nope' }, known: { madeup: true, ember: true } });
  assert.equal(p.enchantOf(chest.id), null);
  assert.equal(p.enchantOf(weapon.id), null);
  assert.deepEqual(Object.keys(p.data.enchantsKnown), ['ember']);
});

test('worn enchantments add capped stat mods and guards', () => {
  const titan = Array(20).fill(enchantById('titan'));
  const m = enchantMods(titan);
  assert.equal(m.hp, ENCHANT_CAPS.hp);
  assert.equal(m.stamina, ENCHANT_CAPS.stamina);
  const g = armorGuards(Array(10).fill(enchantById('thorns')));
  assert.equal(g.thorns.chance, ENCHANT_CAPS.guard);
  const p = hunter({ crafted: { [weapon.id]: true, [chest.id]: true }, enchants: { [weapon.id]: 'celestial', [chest.id]: 'juggernaut' }, weaponId: weapon.id, armor: { chest: chest.id } });
  const worn = p.wornEnchants;
  assert.equal(worn.weapon.id, 'celestial');
  assert.deepEqual(worn.armor.map((e) => e.id), ['juggernaut']);
  for (const e of ENCHANTS) assert.ok(fitsGear(e, e.target === 'weapon' ? weapon : chest));
});

/** A small stand-in game for the runtime hooks. */
function fakeGame(progress) {
  const calls = [];
  const noop = () => {};
  const vfx = { n: (x) => x, spark: noop, sparks: noop, glow: noop, ring: noop, prism: noop, bolt: noop, flash: noop, scorch: noop, streak: noop, dome: noop };
  const game = {
    progress,
    calls,
    vfx,
    fx: { burst: noop, emit: noop },
    hud: { floatText: (...a) => calls.push(['float', a[a.length - 2]]), banner: (...a) => calls.push(['banner', a[0]]) },
    screenOf: () => [0, 0],
    world: { heightAt: () => 0 },
    monsters: [],
    player: { pos: { x: 0, y: 0, z: 0 }, hp: 10, maxHp: 40, dead: false, heal(n) { this.hp = Math.min(this.maxHp, this.hp + n); } },
    strikeMonster: (m, dmg, dx, dz, k, crit, kind) => calls.push(['strike', dmg, kind]),
    retaliate: (x, z, dmg, kind) => calls.push(['retaliate', dmg, kind]),
  };
  return game;
}

const foe = () => ({ x: 1, y: 0, z: 0, hp: 100, maxHp: 100, dead: false, af: [], afflict(k, t, p) { this.af.push(k); } });

test('a vampiric weapon heals on every landed hit and can drain on a proc', () => {
  const p = hunter({ crafted: { [weapon.id]: true }, enchants: { [weapon.id]: 'vampiric' }, weaponId: weapon.id });
  const game = fakeGame(p);
  refreshEnchants(game);
  const before = game.player.hp;
  assert.equal(onEnchantHit(game, foe(), 50, 'melee', () => 0.99), null, 'no proc on a high roll');
  assert.equal(game.player.hp, before + 50 * 0.06, 'leech heals 6% of the hit');
  assert.ok(game.calls.some((c) => c[0] === 'float' && c[1] === '+3'), 'the drink shows as a heal float');
  assert.equal(onEnchantHit(game, foe(), 50, 'melee', () => 0), 'drain');
  assert.ok(game.calls.some((c) => c[0] === 'strike' && c[2] === 'spell'), 'the drain lands bonus damage');
  assert.ok(game.calls.some((c) => c[0] === 'float' && c[1] === 'Vampiric'));
  assert.equal(onEnchantHit(game, foe(), 50, 'dot', () => 0), null, 'damage over time never procs');
});

test('weapon procs afflict the foe: ember burns, frostbite chills, venom poisons', () => {
  for (const [id, kind] of [['ember', 'burn'], ['frostbite', 'slow'], ['venom', 'poison']]) {
    const p = hunter({ crafted: { [weapon.id]: true }, enchants: { [weapon.id]: id }, weaponId: weapon.id });
    const game = fakeGame(p);
    refreshEnchants(game);
    const m = foe();
    onEnchantHit(game, m, 20, 'melee', () => 0);
    assert.ok(m.af.includes(kind), `${id} -> ${kind}`);
  }
});

test('armor guards answer a blow, and Phoenix saves a killing blow once per cooldown', () => {
  const p = hunter({ crafted: { [chest.id]: true }, enchants: { [chest.id]: 'thorns' }, armor: { chest: chest.id } });
  const game = fakeGame(p);
  refreshEnchants(game);
  assert.deepEqual(onEnchantHurt(game, 1, 0, () => 0), ['thorns'], 'thorns fire when nothing is near too (no foe found, no damage)');
  game.monsters.push(foe());
  onEnchantHurt(game, 1, 0, () => 0);
  assert.ok(game.calls.some((c) => c[0] === 'retaliate' && c[2] === 'spell'));

  const ph = hunter({ crafted: { [chest.id]: true }, enchants: { [chest.id]: 'phoenix' }, armor: { chest: chest.id } });
  const g2 = fakeGame(ph);
  refreshEnchants(g2);
  g2.player.hp = 0;
  assert.equal(phoenixRebirth(g2), true);
  assert.equal(g2.player.hp, Math.round(40 * 0.4));
  g2.player.hp = 0;
  assert.equal(phoenixRebirth(g2), false, 'on cooldown');
});

test('the game wires enchanting into the skill page, the trainer, combat and the player', () => {
  assert.match(src('../src/ui/stats.js'), /id === 'enchanting'[\s\S]*openPanel\('enchanting'/);
  assert.match(src('../src/ui/hud.js'), /name === 'enchanting'[\s\S]*mountEnchanting/);
  assert.match(src('../src/ui/hud.js'), /name === 'enchantTrainer'[\s\S]*mountEnchantTrainer/);
  assert.match(src('../src/entities/ambient.js'), /service: 'enchanter'/);
  assert.match(src('../src/world/world.js'), /otr_enchanter:/);
  assert.match(src('../src/main.js'), /service === 'enchanter'[\s\S]*openEnchantTrainer/);
  assert.match(src('../src/main.js'), /onEnchantHit\(this, m/);
  assert.match(src('../src/main.js'), /tickEnchants\(this, dt\)/);
  assert.match(src('../src/entities/player.js'), /onEnchantHurt\(g, fromX, fromZ\)/);
  // On World 1 a monster's blow arrives as monster_hit and never passes Player.hurt: guards and Phoenix answer it there.
  assert.match(src('../src/net/mmo.js'), /onEnchantHurt\(this\.game, [\s\S]{0,160}\);\n\s*if \(msg\.phoenix\) honorPhoenix\(this\.game\);\n\s*else if \(player\.hp === 0 && !player\.dead && !phoenixRebirth\(this\.game\)\) player\.die\(\);/);
  assert.match(src('../src/entities/player.js'), /phoenixRebirth\(g\)/);
  assert.match(src('../src/systems/skillcast.js'), /enchantMods\(pr\.wornEnchants/);
});

test('essence comes in five grades, each a bag item, and enchantments need higher grades and more of the grade below as they climb', () => {
  assert.deepEqual(ESSENCE_GRADES.map((g) => g.name), ['Faint Essence', 'Lesser Essence', 'Greater Essence', 'Radiant Essence', 'Celestial Essence']);
  // The grades cover 1-99 with no gap.
  for (let lv = 1; lv <= 99; lv++) assert.ok(ESSENCE_GRADES.some((g) => lv >= g.from && lv <= g.to), `level ${lv}`);
  for (const g of ESSENCE_GRADES) assert.equal(GOODS[g.id]?.kind, 'essence', `${g.id} is a bag item`);
  const cost = (lv) => essenceCost({ level: lv });
  assert.deepEqual(cost(1), [{ id: 'essence_faint', name: 'Faint Essence', n: 1 }]);
  assert.deepEqual(cost(20).map((c) => c.id), ['essence_lesser', 'essence_faint']);
  assert.deepEqual(cost(99).map((c) => [c.id, c.n]), [['essence_celestial', 4], ['essence_radiant', 14]]);
  // Over the levels the top grade never falls, and within a grade both amounts never fall.
  let prev = cost(1);
  for (let lv = 2; lv <= 99; lv++) {
    const c = cost(lv);
    const g0 = essenceGrade(lv - 1).grade;
    const g1 = essenceGrade(lv).grade;
    assert.ok(g1 >= g0);
    if (g1 === g0) for (let i = 0; i < c.length; i++) assert.ok(c[i].n >= prev[i].n, `level ${lv}`);
    if (c[1]) assert.ok(!prev[1] || c[1].n >= prev[1].n, `the grade below grows at ${lv}`);
    prev = c;
  }
  // Every real enchantment has a cost.
  for (const e of ENCHANTS) assert.ok(essenceCost(e)[0].n >= 1, e.id);
});

test('a piece of gear has a level from 1 to 99, and disenchanting gives a random amount of its grade and the grade below', () => {
  for (const g of GEAR) {
    const lv = gearLevel(g);
    assert.ok(lv >= 1 && lv <= 99, `${g.id} ${lv}`);
  }
  assert.equal(gearLevel(GEAR.find((g) => g.starter)), 1, 'starter gear is level 1');
  const forged = GEAR.find((g) => g.reqSmith >= 90);
  assert.equal(gearLevel(forged), forged.reqSmith, 'a forged piece is the Smithing level it needs');

  const low = disenchantRange(5);
  assert.deepEqual(low.map((r) => r.id), ['essence_faint']);
  const high = disenchantRange(95);
  assert.deepEqual(high.map((r) => r.id), ['essence_celestial', 'essence_radiant']);
  // The lowest and highest draws stay inside the range; the grade itself always gives at least one.
  assert.deepEqual(rollDisenchant(95, () => 0), { essence_celestial: 1 });
  const most = rollDisenchant(95, () => 0.99999);
  assert.equal(most.essence_celestial, high[0].max);
  assert.equal(most.essence_radiant, high[1].max);
  // Random draws vary.
  let seed = 7;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const seen = new Set();
  for (let i = 0; i < 200; i++) seen.add(JSON.stringify(rollDisenchant(50, rand)));
  assert.ok(seen.size > 3, 'the amount is random');
  assert.ok(disenchantXp(99) > disenchantXp(1));
});

test('disenchanting breaks a piece in the bag down into essence and Enchanting XP; worn, stored and starter tools stay', () => {
  const piece = GEAR.find((g) => g.reqSmith >= 40 && g.reqSmith <= 49 && g.type === 'weapon');
  const worn = GEAR.find((g) => g.type === 'armor' && g.slot === 'helm' && g !== piece);
  const p = hunter({ level: 1, crafted: { [piece.id]: true, [worn.id]: true, knife: true }, enchants: { [piece.id]: 'sharpness' }, armor: { helm: worn.id } });
  assert.match(p.disenchantBlock(worn.id), /Take it off/);
  assert.ok(p.disenchantBlock('knife'), 'the carving knife stays');
  assert.match(p.disenchantBlock('no-such-gear'), /Choose/);
  const xp0 = p.xp('enchanting');
  const res = p.disenchant(piece.id, () => 0.99999);
  assert.ok(res);
  assert.equal(p.crafted(piece.id), false, 'the piece is gone');
  assert.equal(p.enchantOf(piece.id), null, 'and its enchantment with it');
  const range = disenchantRange(gearLevel(piece));
  assert.equal(range[0].id, 'essence_greater');
  for (const r of range) assert.equal(p.good(r.id), r.max);
  assert.deepEqual(res.gained, Object.fromEntries(range.map((r) => [r.id, r.max])));
  assert.equal(p.xp('enchanting'), xp0 + disenchantXp(gearLevel(piece)));
  assert.equal(p.disenchant(piece.id), null, 'it cannot be disenchanted twice');
  // The essence keeps through a save.
  const back = new Progress();
  back.loadRaw(JSON.parse(JSON.stringify(p.data)));
  assert.equal(back.good('essence_greater'), range[0].max);
});

test('the Enchanting window binds with essence and offers Disenchant, asking before it destroys a piece', () => {
  const ui = src('../src/ui/enchanting.js');
  assert.match(ui, /essencePouch\(pr\)/);
  assert.match(ui, /costPills\(pr, ench\)/);
  assert.match(ui, /wornSummary\(pr\)/);
  assert.match(ui, /game\.progress\.disenchant\(gear\.id\)/);
  assert.match(ui, /Destroy \$\{gear\.name\} for essence/);
  assert.doesNotMatch(ui, /applyGold/);
});

test('early runes are worth binding, and a gear report round-trips into the same worn list World 1 reads', () => {
  const sharp = enchantById('sharpness');
  assert.equal(sharp.stats.melee, 0.05);
  assert.equal(enchantById('vitality').stats.hp, 20);
  assert.equal(enchantById('warding').stats.dr, 0.02);
  assert.equal(enchantById('vampiric').leech, 0.06);
  const report = { w: 'vampiric', a: ['warding', 'phoenix', 'ember'] };
  const worn = enchantsFromReport(report);
  assert.equal(worn.weapon.id, 'vampiric');
  assert.deepEqual(worn.armor.map((e) => e.id), ['warding', 'phoenix']);
  assert.equal(phoenixShare(worn.armor), 0.4);
  assert.equal(enchantMods(worn.all).leech, 0.06);
  assert.equal(enchantMods(worn.all).dr, 0.02);
  assert.deepEqual(enchantsFromReport(null), { weapon: null, armor: [], all: [] });
});

test('honorPhoenix plays the burst and starts the cooldown without changing health', () => {
  const ph = hunter({ crafted: { [chest.id]: true }, enchants: { [chest.id]: 'phoenix' }, armor: { chest: chest.id } });
  const game = fakeGame(ph);
  refreshEnchants(game);
  game.player.hp = 16;
  honorPhoenix(game);
  assert.equal(game.player.hp, 16);
  assert.equal(game.phoenixCd, 120);
  assert.equal(game.player.invuln, 2);
  assert.ok(game.calls.some((c) => c[0] === 'banner' && c[1] === 'Phoenix'));
});
