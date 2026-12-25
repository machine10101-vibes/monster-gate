import assert from 'node:assert/strict';
import { test } from 'node:test';
import { startWorld, open, hello } from './lib/helpers.js';
import { createMonsters } from '../content.js';
import { cowPosts } from '../../src/data/cows.js';

test('World 1 runs every cow: level 5, harmless, each in its own pasture', () => {
  const cows = createMonsters().filter((m) => m.type === 'cow');
  const posts = cowPosts();
  assert.equal(cows.length, posts.length);
  for (const [i, cow] of cows.entries()) {
    assert.equal(cow.level, 5);
    assert.equal(cow.dmg, 0);
    assert.equal(cow.passive, true);
    assert.deepEqual([cow.x, cow.z, cow.pen], [posts[i].x, posts[i].z, posts[i].pen]);
  }
});

test('a struck cow and the cow beside it bolt from the hunter, never strike back, and stay in the pasture', async () => {
  let clock = 10_000;
  const pen = { cx: 90, cz: 90, hx: 8, hz: 6 };
  const cow = (id, x) => ({ id, type: 'cow', passive: true, x, y: 3.2, z: 90, homeX: x, homeZ: 90, pen,
    zone: 'Oakhollow', hp: 60, maxHp: 60, level: 5, dmg: 0, speed: 4.2, aggro: 0, respawn: 25, state: 'idle' });
  const near = cow('cow_a', 90), beside = cow('cow_b', 93), far = cow('cow_c', 97.5);
  const srv = await startWorld({ monsters: [near, beside, far], now: () => clock });
  const a = await open(srv.url);
  const wa = await hello(a, 'ann', { name: 'Ann' });
  try {
    const ann = srv.world.players.get(wa.you.id);
    Object.assign(ann, { x: 88.5, z: 90, hp: 20, zone: 'Oakhollow' });
    const run = (n) => { for (let i = 0; i < n; i++) { clock += 100; srv.world.tickUncontrolledMonsters(clock); for (const c of [near, beside, far]) assert.ok(Math.abs(c.x - pen.cx) <= pen.hx + 1e-9 && Math.abs(c.z - pen.cz) <= pen.hz + 1e-9); } };
    run(5);
    assert.notEqual(near.state, 'flee', 'a hunter walking up does not frighten a cow');
    // A blow, as World 1 records it on the monster it lands on.
    const from = near.x, besideFrom = beside.x;
    Object.assign(near, { hp: 48, lastAttacker: wa.you.id, lastHurtAt: clock });
    run(12);
    assert.equal(near.state, 'flee');
    assert.equal(beside.state, 'flee', 'the cow beside it takes fright');
    assert.notEqual(far.state, 'flee', 'the one across the pasture does not');
    assert.ok(near.x > from + 1 || Math.abs(near.z - 90) > 1, 'it ran');
    assert.ok(Math.hypot(beside.x - besideFrom, beside.z - 90) > 0.5);
    run(60);
    assert.notEqual(near.state, 'flee', 'and it calms down');
    assert.equal(ann.hp, 20, 'a cow never strikes');
  } finally {
    a.close();
    await srv.close();
  }
});
