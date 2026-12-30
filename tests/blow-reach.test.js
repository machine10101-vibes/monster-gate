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
/**
 * Those that went further when this was written, and how far (2026-12-30). None may go further than it did. Draw one in,
 * or have World 1 strike as far as it is seen to, and take it off the list; add none.
 */
const TOO_FAR = {
  ysmera: { skitter: 4.8 },
  sunwyrm: { tailwheel: 3.9 },
  pittyrant: { reaping: 3.7 },
  morrowgaunt: { sweep: 3.1 },
  varkarn: { trunk: 1.8 },
  midnightsting: { pincers: 1.7 },
  tidecrab: { clamp: 1.6 },
  magmalord: { lavasweep: 1.4 },
};

const kits = areaKits();
const types = [...new Set([...Object.keys(kits), ...Object.keys(BOSS_SPECIALS)])];
const m = (v) => `${v.toFixed(1)} m`;

test('every boss of an instance is measured', () => {
  assert.ok(Object.keys(kits).length >= 58, `${Object.keys(kits).length} with attacks that strike an area`);
  for (const type of ['giantbudgedragon', 'varkarn', 'undyinglord', 'ysmera', 'volcanum', 'yetiking']) assert.ok(types.includes(type), type);
  for (const [type, list] of Object.entries(TOO_FAR)) for (const name of Object.keys(list)) assert.ok(kits[type]?.skills[name], `${type}'s ${name} is no attack of its own any more: take it off the list`);
});

for (const type of types) {
  test(`${type}'s blows are seen to go no further than they strike`, () => {
    const body = reachOf(type);
    const blows = [...(kits[type] ? areaBlows(kits[type]) : []), ...(BOSS_SPECIALS[type] ? [signature(type)] : [])];
    const wrong = [];
    for (const [name, how] of blows) {
      const { over, part, at } = body.blow(name, how);
      const known = TOO_FAR[type]?.[name];
      const where = at && `its ${part} at ${at.map((v) => v.toFixed(1))} from where it stands`;
      if (known && over < LIMIT - 0.3) wrong.push(`${name} goes ${m(over)} past what it strikes, where it was ${m(known)}: take it off the list`);
      else if (over > (known ? known + 0.2 : LIMIT)) wrong.push(`${name} goes ${m(over)} past what it strikes: ${where}`);
    }
    assert.deepEqual(wrong, []);
  });
}

test('a blow that goes further than it strikes is found, and one that does not is let be', () => {
  // Her tail sweeps 5.5 m. Had World 1 struck only half as far, it would go well past.
  const how = Object.fromEntries(areaBlows(kits.giantbudgedragon)).sweep;
  const body = reachOf('giantbudgedragon');
  const short = body.blow('sweep', { ...how, hit: (x, z) => how.hit(x * 2, z * 2) });
  assert.ok(short.over > 2, `${m(short.over)} past half of it`);
  const as = body.blow('sweep', how);
  assert.ok(as.over < LIMIT, `${m(as.over)} past all of it`);
});
