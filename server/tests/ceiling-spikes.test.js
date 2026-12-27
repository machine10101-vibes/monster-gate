import assert from 'node:assert/strict';
import { test } from 'node:test';
import { startWorld, open, collect, hello, waitUntil } from './lib/helpers.js';
import { createMonsters } from '../content.js';
import { VOLCANO_DEN } from '../../src/data/volcanoDen.js';
import { ICE_DEN } from '../../src/data/iceDen.js';
import { CEILING_SPIKES as C, ceilingGround, cleanVolley, spikeImpactAt } from '../../src/data/ceilingSpikes.js';

const seeded = (seed) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

/** Volcanum (or the Yeti King) alone, held still so his own bite cannot muddle the count. */
function lord(type) {
  const m = createMonsters().find((x) => x.type === type);
  m.stunUntil = Number.MAX_SAFE_INTEGER;
  return m;
}

async function chamber(type = 'volcanum') {
  let clock = 1_765_000_000_000;
  const boss = lord(type);
  const srv = await startWorld({ monsters: [boss], now: () => clock, spikeRandom: seeded(7) });
  const a = await open(srv.url);
  const b = await open(srv.url);
  const fa = [];
  const fb = [];
  collect(a, fa);
  collect(b, fb);
  const wa = await hello(a, 'ann', { name: 'Ann' });
  const wb = await hello(b, 'bea', { name: 'Bea' });
  const ann = srv.world.players.get(wa.you.id);
  const bea = srv.world.players.get(wb.you.id);
  // One party: hunters who are not would each have the den to themselves (server/denCopies.js).
  srv.world.social.bringTogether([ann.id, bea.id], ann.id);
  const step = (ms) => {
    for (let k = 0; k < ms; k += 100) {
      // They have been in there for a while: nobody is spared for having just come in.
      ann.arrivingUntil = bea.arrivingUntil = 0;
      clock += 100;
      srv.world.tickCeilingSpikes(clock);
    }
  };
  const close = async () => {
    a.close();
    b.close();
    await srv.close();
  };
  return { srv, boss, ann, bea, fa, fb, step, close, now: () => clock };
}

const volleys = (frames) => frames.filter((m) => m.type === 'ceiling_spikes');
const spikeHits = (frames) => frames.filter((m) => m.type === 'monster_hit' && Number.isFinite(m.kx));

test('both hunters in Volcanum\'s chamber are told the same volley, aimed at each of them', async () => {
  const w = await chamber();
  try {
    const ground = ceilingGround('volcano');
    const A = { x: 1022, z: 838 };
    const B = { x: 1042, z: 838 };
    assert.ok(ground.walkable(A.x, A.z) && ground.walkable(B.x, B.z), 'both stand on open ground');
    Object.assign(w.ann, { ...A, y: VOLCANO_DEN.floor, zone: 'cave', hp: 400 });
    Object.assign(w.bea, { ...B, y: VOLCANO_DEN.floor, zone: 'cave', hp: 400 });
    w.step(C.firstDelay * 1000 - 200);
    assert.equal(w.boss.spikes.falling.length, 0, 'nothing before the first roar');
    w.step(400);
    await waitUntil(() => volleys(w.fa).length && volleys(w.fb).length);
    const [va] = volleys(w.fa);
    const [vb] = volleys(w.fb);
    assert.deepEqual(va, vb, 'the same volley, to the number, on both screens');
    assert.equal(va.id, w.boss.id);
    assert.equal(va.den, 'volcano');
    const v = cleanVolley(va);
    assert.ok(v, 'a volley a screen accepts');
    assert.ok(v.spikes.length >= C.count[0] + 1, 'one more spike for the second hunter');
    assert.deepEqual([v.spikes[0].x, v.spikes[0].z], [A.x, A.z], 'the first falls on Ann (standing still)');
    assert.deepEqual([v.spikes[1].x, v.spikes[1].z], [B.x, B.z], 'the second on Bea');
    for (const s of v.spikes) {
      assert.ok(ground.walkable(s.x, s.z), 'never into the lava or a wall');
      assert.ok(Math.hypot(s.x - w.boss.x, s.z - w.boss.z) > 4, 'never on Volcanum');
    }
    await new Promise((r) => setTimeout(r, 60));
    assert.equal(volleys(w.fa).length, 1, 'one volley, not one per hunter');
  } finally {
    await w.close();
  }
});

test('a hunter under a spike is hurt once when it shatters; a hunter clear of every circle is not', async () => {
  const w = await chamber();
  try {
    const A = { x: 1022, z: 838 };
    const B = { x: 1042, z: 838 };
    Object.assign(w.ann, { ...A, y: VOLCANO_DEN.floor, zone: 'cave', hp: 400 });
    Object.assign(w.bea, { ...B, y: VOLCANO_DEN.floor, zone: 'cave', hp: 400 });
    w.step(C.firstDelay * 1000 + 200);
    await waitUntil(() => volleys(w.fa).length);
    const v = cleanVolley(volleys(w.fa)[0]);
    // Bea steps out of every circle before they land; Ann stays under the first spike.
    const ground = ceilingGround('volcano');
    let clear = null;
    for (let r = 4; r < 14 && !clear; r += 0.5) {
      for (let a = 0; a < Math.PI * 2 && !clear; a += 0.3) {
        const x = B.x + Math.cos(a) * r;
        const z = B.z + Math.sin(a) * r;
        if (ground.walkable(x, z) && v.spikes.every((s) => Math.hypot(s.x - x, s.z - z) > C.radius + 0.5)) clear = { x, z };
      }
    }
    assert.ok(clear, 'somewhere to dodge to');
    Object.assign(w.bea, clear);
    const before = { ann: w.ann.hp, bea: w.bea.hp };
    const first = spikeImpactAt(v.at, v.spikes[0]);
    // Up to just before the first spike lands: nobody is hurt by the circle alone.
    w.step(first - w.now() - 100);
    await new Promise((r) => setTimeout(r, 40));
    assert.equal(spikeHits(w.fa).length, 0, 'the warning circle hurts no one');
    // Past every spike of the volley (and well before the next roar).
    w.step(1500);
    await waitUntil(() => spikeHits(w.fa).length >= 1);
    await new Promise((r) => setTimeout(r, 60));
    const hits = spikeHits(w.fa);
    assert.equal(hits.length, 1, 'Ann is hurt once');
    assert.equal(hits[0].monster_id, w.boss.id, 'by the lord\'s own blow');
    assert.deepEqual([hits[0].kx, hits[0].kz, hits[0].kn], [v.spikes[0].x, v.spikes[0].z, C.knock], 'knocked back from the spike');
    assert.ok(w.ann.hp < before.ann && w.ann.hp === hits[0].hp, 'Ann\'s health falls on World 1');
    assert.equal(spikeHits(w.fb).length, 0, 'Bea, clear of every circle, is not hurt');
    assert.equal(w.bea.hp, before.bea);
    assert.equal(w.boss.spikes.falling.length, 0, 'every spike of the volley is done');
  } finally {
    await w.close();
  }
});

test('a hunter mid-leap over the spike, or outside the chamber, is not hurt; no hunter in the chamber, no volley', async () => {
  const w = await chamber();
  try {
    // Bea watches from the cave mouth of the chamber, outside it but in sight of Volcanum.
    const A = { x: 1022, z: 838 };
    Object.assign(w.ann, { ...A, y: VOLCANO_DEN.floor + C.headroom + 0.5, zone: 'cave', hp: 400 });
    Object.assign(w.bea, { x: 1032, z: 870, y: VOLCANO_DEN.floor, zone: 'cave', hp: 400 });
    w.step(C.firstDelay * 1000 + 200);
    await waitUntil(() => volleys(w.fa).length && volleys(w.fb).length);
    assert.deepEqual(volleys(w.fa)[0], volleys(w.fb)[0], 'Bea, outside the chamber, sees the same volley');
    assert.ok(volleys(w.fa)[0].s.length <= C.count[1], 'aimed at Ann only: no extra spike for a hunter outside');
    w.step(3000);
    await new Promise((r) => setTimeout(r, 60));
    assert.equal(spikeHits(w.fa).length, 0, 'over the spike as it shatters');
    assert.equal(spikeHits(w.fb).length, 0);
    // Both leave the chamber: the roof stays up.
    Object.assign(w.ann, { x: 1032, z: 870, y: VOLCANO_DEN.floor });
    const count = volleys(w.fa).length;
    w.step(25_000);
    await new Promise((r) => setTimeout(r, 60));
    assert.equal(volleys(w.fa).length, count, 'no hunter in the chamber, no volley');
  } finally {
    await w.close();
  }
});

test('the Yeti King brings icicles down on the hunters in his hall the same way', async () => {
  const w = await chamber('yetiking');
  try {
    const ground = ceilingGround('ice');
    const A = { x: ICE_DEN.lake.x + 4, z: ICE_DEN.lake.z - 6 };
    assert.ok(ground.walkable(A.x, A.z));
    Object.assign(w.ann, { ...A, y: ICE_DEN.floor, zone: 'cave', hp: 400 });
    Object.assign(w.bea, { ...A, x: A.x - 6, y: ICE_DEN.floor, zone: 'cave', hp: 400 });
    w.step(C.firstDelay * 1000 + 200);
    await waitUntil(() => volleys(w.fa).length && volleys(w.fb).length);
    assert.deepEqual(volleys(w.fa)[0], volleys(w.fb)[0]);
    assert.equal(volleys(w.fa)[0].den, 'ice');
    w.step(3000);
    await waitUntil(() => spikeHits(w.fa).length && spikeHits(w.fb).length);
    assert.equal(spikeHits(w.fa).length, 1, 'each hunter standing still is caught once by the spike aimed at them');
    assert.equal(spikeHits(w.fb).length, 1);
  } finally {
    await w.close();
  }
});

test('below half health the lord calls volleys more often and bigger', async () => {
  const w = await chamber();
  try {
    Object.assign(w.ann, { x: 1022, z: 838, y: VOLCANO_DEN.floor, zone: 'cave', hp: 100_000 });
    Object.assign(w.bea, { x: 1032, z: 870, y: VOLCANO_DEN.floor, zone: 'cave', hp: 400 });
    w.boss.hp = Math.floor(w.boss.maxHp * 0.4);
    w.step(C.firstDelay * 1000 + 200);
    w.step(C.enragedCooldown[1] * 1000 + 200);
    await waitUntil(() => volleys(w.fa).length >= 2);
    const sizes = volleys(w.fa).map((m) => m.s.length);
    for (const n of sizes) assert.ok(n >= C.enragedCount[0], `${n} spikes`);
  } finally {
    await w.close();
  }
});
