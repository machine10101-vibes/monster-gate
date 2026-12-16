import assert from 'node:assert/strict';
import { test } from 'node:test';
import { sanitizeStatOverrides, describeStatChanges, countStatOverrides, cleanXpRate, boostXp } from '../supabase/functions/_shared/statBounds.js';
import { applyStatOverrides, clearStatOverrides, xpRate, boostedXp } from '../src/data/statOverrides.js';
import { Progress } from '../src/systems/progress.js';

test('the XP rate is kept from 1 to 5, and the normal rate is never stored', () => {
  assert.equal(sanitizeStatOverrides({ xpRate: 2 }).xpRate, 2);
  assert.equal(sanitizeStatOverrides({ xpRate: 1 }).xpRate, undefined);
  assert.equal(sanitizeStatOverrides({}).xpRate, undefined);
  assert.equal(sanitizeStatOverrides({ xpRate: 50 }).xpRate, 5);
  assert.equal(sanitizeStatOverrides({ xpRate: 0.2 }).xpRate, undefined, 'never less than normal XP');
  assert.equal(sanitizeStatOverrides({ xpRate: 'lots' }).xpRate, undefined);
  assert.equal(cleanXpRate(null), 1);
  assert.equal(boostXp(7.5, 2), 15);
  assert.equal(boostXp(7.5, undefined), 7.5);
});

test('switching double XP is a change the ledger saves and logs, first', () => {
  const lines = describeStatChanges({}, { xpRate: 2 });
  assert.deepEqual(lines, ['xpRate: 1x -> 2x']);
  assert.deepEqual(describeStatChanges({ xpRate: 2 }, {}), ['xpRate: 2x -> 1x']);
  assert.equal(countStatOverrides(sanitizeStatOverrides({ xpRate: 2 })), 1);
  const many = { monsters: Object.fromEntries(Array.from({ length: 50 }, (_, i) => [`m${i}`, { hp: 10 }])) };
  assert.equal(describeStatChanges({}, { ...many, xpRate: 2 })[0], 'xpRate: 1x -> 2x', 'never cut by the 40-line cap');
});

test('with double XP on, every skill XP the game awards is doubled, and World 1 rewards are not doubled again', () => {
  try {
    const p = new Progress();
    p.save = () => {};
    applyStatOverrides({ xpRate: 2 }, { version: 7 });
    assert.equal(xpRate(), 2);
    assert.equal(boostedXp(10), 20);
    p.addXp('mining', 10);
    assert.equal(p.xp('mining'), 20);
    p.addXp('mining', 10, { raw: true });
    assert.equal(p.xp('mining'), 30, 'XP World 1 already multiplied is added as sent');
    applyStatOverrides({}, { version: 8 });
    assert.equal(xpRate(), 1, 'turning it off takes effect on the next balance');
    p.addXp('mining', 10);
    assert.equal(p.xp('mining'), 40);
  } finally {
    clearStatOverrides();
  }
  assert.equal(xpRate(), 1);
});
