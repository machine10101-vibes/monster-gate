import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { LEVEL_SKILLS, SKILL_ORDER, xpForLevel } from '../src/data/gathering.js';
import { GEAR } from '../src/data/catalog.js';
import { ENCHANTS, ENCHANT_CAPS, applyGold, applyXp, armorGuards, enchantById, enchantMods, fitsGear, learnGold } from '../src/data/enchanting.js';
import { ENCHANT_STYLES } from '../src/systems/enchantFx.js';
import { Progress } from '../src/systems/progress.js';
import { onEnchantHit, onEnchantHurt, phoenixRebirth, refreshEnchants } from '../src/systems/enchanting.js';

const src = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
const weapon = GEAR.find((g) => g.type === 'weapon' && !g.starter);
const chest = GEAR.find((g) => g.type === 'armor' && g.slot === 'chest');

function hunter({ level = 1, gold = 0, crafted = {}, known = {}, enchants = {}, weaponId = null, armor = {} } = {}) {
  const p = new Progress();
  p.loadRaw({ xp: { enchanting: xpForLevel(level) }, gold, crafted, enchantsKnown: known, enchants, weapon: weaponId, armor, materials: {}, goods: {} });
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
  assert.ok(applyGold(hi) > applyGold(lo));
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

test('binding an enchantment costs gold, pays XP, fits only its gear type and replaces the old one', () => {
  const p = hunter({ level: 20, gold: 5000, crafted: { [weapon.id]: true, [chest.id]: true }, known: { vampiric: true, sharpness: true, vitality: true } });
  assert.match(p.enchantBlock(chest.id, 'vampiric'), /weapons/);
  assert.match(p.enchantBlock(weapon.id, 'ember'), /Learn/);
  const xp0 = p.xp('enchanting');
  assert.ok(p.enchantGear(weapon.id, 'sharpness'));
  assert.equal(p.enchantOf(weapon.id).id, 'sharpness');
  assert.ok(p.enchantGear(weapon.id, 'vampiric'));
  assert.equal(p.enchantOf(weapon.id).id, 'vampiric', 'the new enchantment replaces the old');
  assert.equal(p.xp('enchanting'), xp0 + applyXp(enchantById('sharpness')) + applyXp(enchantById('vampiric')));
  assert.equal(p.gold, 5000 - applyGold(enchantById('sharpness')) - applyGold(enchantById('vampiric')));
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
  assert.equal(game.player.hp, before + 50 * 0.04, 'leech heals 4% of the hit');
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
  assert.match(src('../src/net/mmo.js'), /onEnchantHurt\(this\.game, [\s\S]{0,120}\);\n\s*if \(player\.hp === 0 && !player\.dead && !phoenixRebirth\(this\.game\)\) player\.die\(\);/);
  assert.match(src('../src/entities/player.js'), /phoenixRebirth\(g\)/);
  assert.match(src('../src/systems/skillcast.js'), /enchantMods\(pr\.wornEnchants/);
});
