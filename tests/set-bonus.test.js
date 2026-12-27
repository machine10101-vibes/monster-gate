import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ARMOR_SLOTS, CORE_SLOTS, GEAR, SETS, corePieces } from '../src/data/catalog.js';
import { Progress } from '../src/systems/progress.js';

const wearing = (armor) => Object.assign(Object.create(Progress.prototype), { data: { armor, weapon: null, upgrades: {} } });
/** The plain meaning of it: every set all of whose pieces are worn. */
const complete = (pr) => SETS.filter((s) => corePieces(s.id).every((g) => pr.data.armor[g.slot] === g.id));

test('every set is active when it is worn whole, and not with a piece missing', () => {
  for (const s of SETS) {
    const pieces = corePieces(s.id);
    assert.ok(pieces.length, `${s.id} has pieces: a set of none would always be active`);
    const pr = wearing(Object.fromEntries(pieces.map((g) => [g.slot, g.id])));
    assert.deepEqual(pr.activeSets, complete(pr));
    assert.ok(pr.activeSets.includes(s), s.id);
    pr.data.armor[pieces.at(-1).slot] = null;
    assert.deepEqual(pr.activeSets, complete(pr));
    assert.ok(!pr.activeSets.includes(s), `${s.id} with a piece missing`);
  }
});

test('mixed armor, empty slots and unknown pieces count as before', () => {
  let seed = 7;
  const roll = (n) => (seed = (seed * 48271) % 2147483647) % n;
  const by = Object.fromEntries(ARMOR_SLOTS.map((slot) => [slot, GEAR.filter((g) => g.type === 'armor' && g.slot === slot)]));
  assert.deepEqual(wearing({}).activeSets, []);
  for (let i = 0; i < 60; i++) {
    const base = corePieces(SETS[roll(SETS.length)].id);
    const armor = Object.fromEntries(base.map((g) => [g.slot, g.id]));
    for (const slot of ARMOR_SLOTS) if (!CORE_SLOTS.includes(slot) || !roll(6)) armor[slot] = [null, undefined, 'no-such-piece', by[slot][roll(by[slot].length)]?.id][roll(4)];
    const pr = wearing(armor);
    assert.deepEqual(pr.activeSets, complete(pr));
  }
});
