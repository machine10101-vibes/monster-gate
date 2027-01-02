import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { GEAR_DROPS, gearById } from '../src/data/catalog.js';
import { PROC_CHANCE, PROC_MONSTER, RARE_PROCS, procChances, procLine } from '../src/data/rareProcs.js';
import { GREAT_TYPES } from '../src/data/greatBosses.js';

test('every rare drop carries its monster\'s proc and says so', () => {
  for (const [monster, drops] of Object.entries(GEAR_DROPS)) {
    for (const d of drops) {
      // A drop carries its monster's proc, or (Sobekar's four pieces) one of its own, keyed by the item.
      const key = RARE_PROCS[d.id] ? d.id : monster;
      assert.ok(RARE_PROCS[key], `${d.id} has a proc`);
      assert.equal(PROC_MONSTER[d.id], key);
      assert.ok(gearById(d.id).desc.includes(`chance of ${RARE_PROCS[key].name}`), `${d.id} describes its proc`);
    }
  }
  assert.equal(procLine('ironsword', true), '');
});

test('proc chance: the weapon in hand plus each worn piece, per monster, capped', () => {
  assert.deepEqual(procChances('ironsword', []), {});
  assert.deepEqual(procChances('yetikingaxe', []), { yetiking: PROC_CHANCE.weapon });
  const c = procChances('demonsword', ['demonhelm', 'demonchest', 'volcanumheart', 'ironhelm']);
  assert.ok(Math.abs(c.demonknight - (PROC_CHANCE.weapon + 2 * PROC_CHANCE.piece)) < 1e-9);
  assert.equal(c.volcanum, PROC_CHANCE.piece);
  const many = procChances('holyhammer', Array(20).fill('holyhelm'));
  assert.equal(many.holyknight, PROC_CHANCE.cap);
});

test('a landed hit rolls the procs once, and a proc\'s own bonus hit cannot proc again', () => {
  const main = fs.readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  assert.match(main, /if \(kind !== 'dot'\) rollRareProcs\(this, m, Number\(dmg\) \|\| 1\);/);
  // The two grand instances keep theirs in a file of their own, which rareProcs.js adds to the rest.
  const sys = ['rareProcs', 'grandProcs', 'lowProcs', 'lowCasProcs', 'carnivalProcs', 'storybookProcs'].map((f) => fs.readFileSync(new URL(`../src/systems/${f}.js`, import.meta.url), 'utf8')).join('\n');
  assert.match(sys, /Object\.assign\(FIRE, grandProcs\(/);
  assert.match(sys, /Object\.assign\(FIRE, lowProcs\(/);
  assert.match(sys, /Object\.assign\(FIRE, lowCasProcs\(/);
  assert.match(sys, /Object\.assign\(FIRE, carnivalProcs\(/);
  assert.match(sys, /Object\.assign\(FIRE, storybookProcs\(/);
  assert.match(sys, /if \(game\._rareProc\) return null;/);
  // The twenty of the two great instances are kept in a file of their own, which the list takes in whole.
  assert.match(sys, /Object\.assign\(FIRE, greatProcs\(\{/);
  const grand = fs.readFileSync(new URL('../src/systems/greatProcs.js', import.meta.url), 'utf8');
  for (const monster of Object.keys(RARE_PROCS)) assert.match(GREAT_TYPES.includes(monster) ? grand : sys, new RegExp(`\\n {2,4}${monster}\\(game, m, dmg, x, y, z\\)`), `${monster} has an effect`);
});
