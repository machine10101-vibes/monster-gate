import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { GEAR_DROPS, gearById } from '../src/data/catalog.js';
import { PROC_CHANCE, PROC_MONSTER, RARE_PROCS, procChances, procLine } from '../src/data/rareProcs.js';

test('every rare drop carries its monster\'s proc and says so', () => {
  for (const [monster, drops] of Object.entries(GEAR_DROPS)) {
    assert.ok(RARE_PROCS[monster], `${monster} has a proc`);
    for (const d of drops) {
      assert.equal(PROC_MONSTER[d.id], monster);
      assert.ok(gearById(d.id).desc.includes(`chance of ${RARE_PROCS[monster].name}`), `${d.id} describes its proc`);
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
  const sys = fs.readFileSync(new URL('../src/systems/rareProcs.js', import.meta.url), 'utf8');
  assert.match(sys, /if \(game\._rareProc\) return null;/);
  for (const monster of Object.keys(RARE_PROCS)) assert.match(sys, new RegExp(`\\n  ${monster}\\(game, m, dmg, x, y, z\\)`), `${monster} has an effect`);
});
