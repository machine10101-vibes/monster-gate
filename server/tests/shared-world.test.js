import assert from 'node:assert/strict';
import { test } from 'node:test';
import { startWorld, open, collect, hello, waitUntil } from './lib/helpers.js';
import { encode } from '../protocol.js';
import { createMonsters } from '../content.js';
import { chickenPosts, CHICKEN_FLEE_RANGE } from '../../src/data/chickens.js';

test('World 1 runs every hen: one for each nest, and the pen hens keep their pen', () => {
  const hens = createMonsters().filter((m) => m.type === 'chicken');
  const posts = chickenPosts();
  assert.equal(hens.length, posts.length);
  assert.ok(hens.length >= 20, 'the meadow nests and Mara\'s pen');
  for (const [i, hen] of hens.entries()) {
    assert.equal(hen.passive, true);
    assert.equal(hen.dmg, 0);
    assert.equal(hen.x, posts[i].x);
    assert.equal(hen.z, posts[i].z);
    assert.deepEqual(hen.pen || null, posts[i].pen);
  }
  assert.equal(hens.filter((h) => h.pen).length, 8);
  assert.equal(hens.find((h) => h.pen).zone, 'Longacre');
});

test('a hen runs from the hunter who comes close, never strikes, and a penned hen stays in its pen', async () => {
  let clock = 10_000;
  const hen = { id: 'hen', type: 'chicken', passive: true, x: 90, y: 3.2, z: 90, homeX: 90, homeZ: 90,
    zone: 'Oakhollow', hp: 12, maxHp: 12, level: 1, dmg: 0, speed: 3.6, aggro: 12, respawn: 4, state: 'idle' };
  const pen = { cx: 0, cz: 200, hx: 4, hz: 3 };
  const penned = { ...hen, id: 'penned', x: 3.5, z: 200, homeX: 3.5, homeZ: 200, pen };
  const srv = await startWorld({ monsters: [hen, penned], now: () => clock });
  const a = await open(srv.url);
  const wa = await hello(a, 'ann', { name: 'Ann' });
  try {
    const ann = srv.world.players.get(wa.you.id);
    Object.assign(ann, { x: 88.5, z: 90, hp: 20, zone: 'Oakhollow' });
    for (let i = 0; i < 6; i++) {
      clock += 100;
      srv.world.tickUncontrolledMonsters(clock);
    }
    assert.equal(hen.state, 'flee');
    assert.ok(hen.x > 90.5, 'the hen ran away from Ann');
    assert.equal(ann.hp, 20, 'a hen never strikes');
    // Far from every hunter it potters about its nest again, within its leash.
    Object.assign(ann, { x: 40, z: 40 });
    for (let i = 0; i < 80; i++) {
      clock += 100;
      srv.world.tickUncontrolledMonsters(clock);
      assert.ok(Math.hypot(hen.x - 90, hen.z - 90) <= 5.01, 'a meadow hen keeps near its nest');
    }
    assert.notEqual(hen.state, 'flee');
    // A penned hen chased to the rails stops there. (It has been pottering about the pen meanwhile: put it back
    // by the east rail, so the chase runs east whatever it picked.)
    Object.assign(penned, { x: 3.5, z: 200, goal: null });
    Object.assign(ann, { x: 1, z: 200, zone: 'Longacre' });
    for (let i = 0; i < 30; i++) {
      clock += 100;
      srv.world.tickUncontrolledMonsters(clock);
      assert.ok(Math.abs(penned.x - pen.cx) <= pen.hx + 1e-9 && Math.abs(penned.z - pen.cz) <= pen.hz + 1e-9);
    }
    assert.ok(penned.x > 3.5, 'it ran');
    assert.ok(CHICKEN_FLEE_RANGE > 3);
  } finally {
    a.close();
    await srv.close();
  }
});

test('both hunters are told the hen moved: the same hen in the same place on both screens', async () => {
  const hen = { id: 'hen2', type: 'chicken', passive: true, x: 90, y: 3.2, z: 90, homeX: 90, homeZ: 90,
    zone: 'Oakhollow', hp: 12, maxHp: 12, level: 1, dmg: 0, speed: 3.6, aggro: 12, respawn: 4, state: 'idle' };
  const srv = await startWorld({ monsters: [hen] });
  const a = await open(srv.url);
  const b = await open(srv.url);
  const fa = [];
  const fb = [];
  collect(a, fa);
  collect(b, fb);
  const wa = await hello(a, 'ann', { name: 'Ann' });
  await hello(b, 'bea', { name: 'Bea' });
  try {
    Object.assign(srv.world.players.get(wa.you.id), { x: 88.8, z: 90 });
    const seen = (frames) => frames.flatMap((m) => (m.type === 'delta' ? m.entities?.monsters?.upsert || [] : []))
      .filter((m) => m.id === 'hen2' && m.x > 90.4);
    await waitUntil(() => seen(fa).length && seen(fb).length, 3000);
    assert.equal(seen(fa)[0].state, 'flee');
    assert.equal(seen(fb)[0].state, 'flee', 'Bea, who is not near, sees the same hen run from Ann');
  } finally {
    a.close();
    b.close();
    await srv.close();
  }
});

test('the world clock rides on welcome and on every pong', async () => {
  const clock = 1_765_000_000_000;
  const srv = await startWorld({ now: () => clock });
  const a = await open(srv.url);
  const frames = [];
  collect(a, frames);
  const w = await hello(a, 'ann', { name: 'Ann' });
  try {
    assert.equal(w.world_ms, clock);
    a.send(encode('ping', { t: 123 }));
    await waitUntil(() => frames.some((m) => m.type === 'pong'));
    const pong = frames.find((m) => m.type === 'pong');
    assert.equal(pong.t, 123);
    assert.equal(pong.world_ms, clock);
  } finally {
    a.close();
    await srv.close();
  }
});
