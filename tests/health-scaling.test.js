import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { HEAL_BASE_HP, MAX_HUNTER_HP, healCap, healText, scaleHeal } from '../src/data/healing.js';
import { MAX_HUNTER_HP as SERVER_MAX_HP } from '../server/protocol.js';
import { MAX_HP as SAVE_MAX_HP } from '../server/persistence/schema.js';
import { ITEMS } from '../src/data/items.js';
import { GOODS } from '../src/data/gathering.js';
import { STAMINA_HP_PER_LEVEL } from '../src/systems/progress.js';

const src = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');

test('a heal of n mends n per 100 max health, and never less than n', () => {
  assert.equal(HEAL_BASE_HP, 100);
  assert.equal(scaleHeal(20, 20), 20, 'a new hunter still gets the full amount');
  assert.equal(scaleHeal(20, 100), 20);
  assert.equal(scaleHeal(20, 468), 94);
  assert.equal(scaleHeal(75, 468), 351);
  assert.equal(scaleHeal(0, 468), 0);
  assert.equal(scaleHeal(undefined, 468), 0);
  assert.equal(healText(35), '35% of your health (at least 35)');
});

test('the health potions restore a real share of a high-Stamina hunter', () => {
  // Stamina 45, 8 health from gear: 20 + 44 * 10 + 8.
  const maxHp = 20 + 44 * STAMINA_HP_PER_LEVEL + 8;
  assert.equal(maxHp, 468);
  const potions = [ITEMS.find((i) => i.id === 'potion'), GOODS.potion_medium, GOODS.potion_large, GOODS.potion_great];
  assert.deepEqual(potions.map((p) => scaleHeal(p.heal, maxHp)), [94, 164, 234, 351]);
  for (const p of potions) assert.match(p.desc, new RegExp(`${p.heal}% of your health \\(at least ${p.heal}\\)`));
});

test('every food that heals says how much as a share of health', () => {
  for (const g of Object.values(GOODS)) {
    if (!g.heal || !/health/.test(g.desc)) continue;
    assert.match(g.desc, new RegExp(`${g.heal}% of your health \\(at least ${g.heal}\\)`), g.id);
  }
});

test('heals from another hunter and other hunters\' health bars fit the larger health pool', () => {
  assert.equal(healCap(20), 60);
  assert.equal(healCap(468), 281);
  assert.equal(MAX_HUNTER_HP, SERVER_MAX_HP);
  assert.equal(MAX_HUNTER_HP, SAVE_MAX_HP);
  assert.match(src('../server/world.js'), /Math\.min\(healCap\(target\.maxHp\), Math\.round\(\(Number\(msg\.amount\) \|\| 0\) \* \(1 \+ this\.runs\.mendOf\(session\.id\)\)\)\)/, 'a group healer mends more, and never past the cap');
  assert.doesNotMatch(src('../server/world.js'), /HEAL_MAX/);
  assert.match(src('../src/main.js'), /Math\.min\(healCap\(p\.maxHp\), Math\.round\(Number\(msg\?\.amount\)/);
  assert.match(src('../src/net/worldView.js'), /maxHp: clampNum\(raw\.max_hp \?\? raw\.maxHp, 1, MAX_HUNTER_HP, 20\)/);
});

test('potions, food, holy heals, regeneration, pet bites and heart pickups grow with max health', () => {
  const player = src('../src/entities/player.js');
  assert.match(player, /const heal = scaleHeal\(item\.heal \|\| 0, this\.maxHp\);/);
  assert.match(player, /this\.useFx = \{ heal: scaleHeal\(good\.heal, this\.maxHp\), mana: 0 \};/);
  assert.match(player, /this\.heal\(scaleHeal\(this\.faithHeal, this\.maxHp\)\);/);
  const cast = src('../src/systems/skillcast.js');
  assert.match(cast, /const base = grow \? scaleHeal\(amount, p\.maxHp\) : amount;/);
  assert.match(cast, /holyHeal\(game, Math\.max\(2, Math\.round\(\(proj\.dmg \|\| 8\) \* share\)\), false\);/, 'a share of a blow is not grown twice');
  assert.match(cast, /p\.heal\(scaleHeal\(mods\.wolfHeal, p\.maxHp\)\);/);
  assert.match(src('../src/systems/enchanting.js'), /p\.heal\(scaleHeal\(s\.mods\.regen, p\.maxHp\)\);/);
  assert.match(src('../src/main.js'), /this\.player\.heal\(scaleHeal\(4, this\.player\.maxHp\)\);/);
});

test('entering the world starts the hunter at full health, not at a saved number from a smaller max', () => {
  const main = src('../src/main.js');
  assert.match(main, /const returning = this\.restoreHunter\(true\);/);
  assert.match(main, /if \(rested\) p\.hp = p\.maxHp;\n\s+else if \(h\.hp > 0\) p\.hp = Math\.min\(p\.maxHp, h\.hp\);/);
  // A newer copy of the hunt adopted mid-hunt keeps its health.
  assert.match(main, /this\.rebindFromProgress\(\);\n\s+this\.restoreHunter\(\);/);
});
