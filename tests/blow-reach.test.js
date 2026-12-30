import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BOSS_SPECIALS } from '../src/data/bossSpecials.js';
import { areaBlows, areaKits, reachOf, signature } from './support/blowReach.js';

/**
 * A blow is seen to go no further than it strikes: a hunter who stands clear of an attack's ground does not see a tail or
 * a sword go through them unhurt. The body is what grows when a monster is made anew; what World 1 strikes stays as it was.
 * Every attack that strikes an area is measured, on every monster that has one, as it lands (tests/support/blowReach.js).
 */

/** How many metres past the edge of an attack a blow may be seen to go. */
const LIMIT = 1.25;
/** Once 1.4 to 4.8 m past what they strike, and drawn in (2026-12-30): these are held to it all through the swing, from the wind-up's end to the strike's. */
const DRAWN_IN = [
  ['ysmera', 'skitter'], ['sunwyrm', 'tailwheel'], ['pittyrant', 'reaping'], ['morrowgaunt', 'sweep'],
  ['varkarn', 'trunk'], ['midnightsting', 'pincers'], ['tidecrab', 'clamp'], ['magmalord', 'lavasweep'],
];

const kits = areaKits();
const types = [...new Set([...Object.keys(kits), ...Object.keys(BOSS_SPECIALS)])];
const m = (v) => `${v.toFixed(1)} m`;
const where = (part, at) => `its ${part} at ${at.map((v) => v.toFixed(1))} from where it stands`;

test('every boss of an instance is measured', () => {
  assert.ok(Object.keys(kits).length >= 58, `${Object.keys(kits).length} with attacks that strike an area`);
  for (const type of ['giantbudgedragon', 'varkarn', 'undyinglord', 'ysmera', 'volcanum', 'yetiking']) assert.ok(types.includes(type), type);
});

for (const type of types) {
  test(`${type}'s blows are seen to go no further than they strike`, () => {
    const body = reachOf(type);
    const blows = [...(kits[type] ? areaBlows(kits[type]) : []), ...(BOSS_SPECIALS[type] ? [signature(type)] : [])];
    const wrong = [];
    for (const [name, how] of blows) {
      const { over, part, at } = body.blow(name, how);
      if (over > LIMIT) wrong.push(`${name} goes ${m(over)} past what it strikes: ${where(part, at)}`);
    }
    assert.deepEqual(wrong, []);
  });
}

test('those that were drawn in stay in from the start of the swing to the end of it', () => {
  const wrong = [];
  for (const [type, name] of DRAWN_IN) {
    const how = kits[type]?.skills[name] && Object.fromEntries(areaBlows(kits[type]))[name];
    assert.ok(how, `${type}'s ${name} is no attack of its own any more: take it off the list`);
    // Each moment looked at takes in what is a little before and after it, so that these leave nothing out.
    const lands = [];
    for (let t = -0.12; t <= how.strike; t += 0.12) lands.push(t);
    const { over, part, at } = reachOf(type).blow(name, { ...how, lands });
    if (over > LIMIT) wrong.push(`${type}'s ${name} goes ${m(over)} past what it strikes: ${where(part, at)}`);
  }
  assert.deepEqual(wrong, []);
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
