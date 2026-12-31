import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BOSS_SPECIALS } from '../src/data/bossSpecials.js';
import { areaBlows, areaKits, reachOf, signature } from './support/blowReach.js';

/**
 * A blow is seen to go no further than it strikes: a hunter who stands clear of an attack's ground does not see a tail or
 * a sword go through them unhurt. The body is what grows when a monster is made anew; what World 1 strikes stays as it was.
 * Every attack that strikes an area is measured, on every monster that has one, all through its swing (tests/support/blowReach.js).
 */

/** How many metres past the edge of an attack a blow may be seen to go. */
const LIMIT = 1.25;
/** What flies loose from a blow, with nobody's arm or tail behind it, goes where it is thrown: of these only the landing is held to it. */
const LOOSE = {
  'patchwork galvanic': 'the nails that the lightning throws off him',
  'evaine weddingmarch': 'the ghosts of fish that swim out from under her',
};

const kits = areaKits();
const types = [...new Set([...Object.keys(kits), ...Object.keys(BOSS_SPECIALS)])];
const m = (v) => `${v.toFixed(1)} m`;
const where = (part, at) => `its ${part} at ${at.map((v) => v.toFixed(1))} from where it stands`;

test('every boss of an instance is measured', () => {
  assert.ok(Object.keys(kits).length >= 58, `${Object.keys(kits).length} with attacks that strike an area`);
  for (const type of ['giantbudgedragon', 'varkarn', 'undyinglord', 'ysmera', 'volcanum', 'yetiking']) assert.ok(types.includes(type), type);
});

for (const type of types) {
  test(`${type}'s blows are seen to go no further than they strike, from the start of the swing to the end of it`, () => {
    const body = reachOf(type);
    const own = kits[type] ? areaBlows(kits[type]) : [];
    // (A signature attack falls here and there, and again and again: it is looked at as each of its blows falls.)
    const blows = [...own, ...(BOSS_SPECIALS[type] ? [signature(type)] : [])];
    const wrong = [];
    for (const [name, how] of blows) {
      // Each moment looked at takes in what is a little before and after it, so that these leave nothing out.
      const lands = [];
      for (let t = -0.12; t <= how.strike; t += 0.12) lands.push(t);
      const whole = own.some(([n]) => n === name) && !LOOSE[`${type} ${name}`];
      const { over, part, at } = body.blow(name, whole ? { ...how, lands } : how);
      if (over > LIMIT) wrong.push(`${name} goes ${m(over)} past what it strikes: ${where(part, at)}`);
    }
    assert.deepEqual(wrong, []);
  });
}

test('what is let fly loose is still an attack of its own', () => {
  for (const of in LOOSE) {
    const [type, name] = of.split(' ');
    assert.ok(kits[type]?.skills[name], `${of} is gone: take it off the list`);
  }
});

test('a blow that goes further than it strikes is found, and one that does not is let be', () => {
  // Her tail sweeps 5.5 m. Had World 1 struck only half as far, it would go well past.
  const how = Object.fromEntries(areaBlows(kits.giantbudgedragon)).sweep;
  const body = reachOf('giantbudgedragon');
  const short = body.blow('sweep', { ...how, hit: (x, z) => how.hit(x * 2, z * 2) });
  assert.ok(short.over > 2, `${m(short.over)} past half of it`);
  const as = body.blow('sweep', how);
  assert.ok(as.over < LIMIT, `${m(as.over)} past all of it`);
});
