import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { Progress, goldAmount } from '../src/systems/progress.js';

const src = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');

test('a purse has no ceiling: gold past the old 1,000,000 and 32-bit limits is kept in full', () => {
  assert.equal(goldAmount(3_000_000_000.7), 3_000_000_000);
  assert.equal(goldAmount(-4), 0);
  assert.equal(goldAmount('junk'), 0);
  assert.equal(goldAmount(1e30), Number.MAX_SAFE_INTEGER);
  const p = new Progress();
  p.setGold(5_000_000_000);
  assert.equal(p.gold, 5_000_000_000);
});

test('every rise in gold is told to World 1 as earned, every fall as spent, trainers and the stable included', () => {
  const p = new Progress();
  const earned = [];
  const spent = [];
  p.onEarn = (n) => earned.push(n);
  p.onSpend = (kind, id, n) => kind === 'gold' && spent.push(n);
  p.setGold(1000);
  p.setGold(1250);
  p.setGold(1200);
  p.setGold(1200);
  assert.deepEqual(earned, [1000, 250]);
  assert.deepEqual(spent, [50]);
  // A trainer's fee and a tamed pet's price are spending too (they used to leave World 1's record high).
  assert.match(src('../src/systems/progress.js'), /this\.data\.gold = this\.gold - sk\.gold;\n\s*this\.onSpend\?\.\('gold', 'gold', sk\.gold\);/);
  assert.match(src('../src/systems/progress.js'), /this\.data\.gold = this\.gold - PETS\[id\]\.gold;\n\s*this\.onSpend\?\.\('gold', 'gold', PETS\[id\]\.gold\);/);
});

test('gold World 1 paid or charged itself is not echoed back; the join squares the purse once', () => {
  const main = src('../src/main.js');
  assert.match(main, /reward\.kind === 'gold'\) \{ this\.worldGold\(amount\)/, 'World 1 rewards are not reported back as earned');
  assert.match(main, /onEarn = \(n\) => \{\n\s*if \(!this\.marketApplying && !this\.worldGoldApplying\) this\.mmo\?\.reportEarn\?\.\(n\);/);
  assert.match(main, /if \(snapshot\.join && this\.progress\.gold > serverGold\) this\.mmo\?\.reportEarn\?\.\(this\.progress\.gold - serverGold\);/);
  assert.match(src('../src/ui/voyage.js'), /game\.worldGold\(-FISHING_CHARTER\.fare\)/, 'the charter fare World 1 took is not taken twice');
});
