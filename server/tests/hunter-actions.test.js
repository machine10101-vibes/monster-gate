import assert from 'node:assert/strict';
import { test } from 'node:test';
import { startWorld, open, collect, hello, waitUntil } from './lib/helpers.js';
import { encode } from '../protocol.js';

async function two() {
  const srv = await startWorld();
  const a = await open(srv.url);
  const b = await open(srv.url);
  const aMsgs = [];
  const bMsgs = [];
  collect(a, aMsgs);
  collect(b, bMsgs);
  const wa = await hello(a, 'ann', { name: 'Ann' });
  const wb = await hello(b, 'bea', { name: 'Bea' });
  return { srv, a, b, aMsgs, bMsgs, idA: wa.you?.id, idB: wb.you?.id };
}

test('inspect returns the other hunter\'s reported equipment and nothing else', async () => {
  const { srv, a, b, aMsgs, idB } = await two();
  try {
    b.send(encode('gear_report', { weapon: 'coppersword', armor: { helm: 'copperhelm', legs: 'bogus' } }));
    await new Promise((r) => setTimeout(r, 120));
    a.send(encode('inspect', { target_id: idB }));
    await waitUntil(() => aMsgs.some((m) => m.type === 'inspect_result'));
    const res = aMsgs.find((m) => m.type === 'inspect_result');
    assert.equal(res.ok, true);
    assert.equal(res.name, 'Bea');
    assert.deepEqual(res.gear, { weapon: 'coppersword', armor: { helm: 'copperhelm' } });
    assert.equal(res.hp, undefined, 'no stat data');
    a.send(encode('inspect', { target_id: 'nobody' }));
    await new Promise((r) => setTimeout(r, 800));
    a.send(encode('inspect', { target_id: 'nobody' }));
    await waitUntil(() => aMsgs.filter((m) => m.type === 'inspect_result' && m.ok === false).length >= 1);
    a.close();
    b.close();
  } finally {
    await srv.close();
  }
});

test('a heal on a nearby hunter reaches them, capped and rate limited, and never reaches yourself', async () => {
  const { srv, a, b, aMsgs, bMsgs, idA, idB } = await two();
  try {
    a.send(encode('heal_target', { target_id: idB, amount: 500 }));
    await waitUntil(() => bMsgs.some((m) => m.type === 'healed'));
    const healed = bMsgs.find((m) => m.type === 'healed');
    assert.equal(healed.from_name, 'Ann');
    assert.equal(healed.amount, 60, 'one cast is capped');
    a.send(encode('heal_target', { target_id: idB, amount: 10 }));
    await new Promise((r) => setTimeout(r, 200));
    assert.equal(bMsgs.filter((m) => m.type === 'healed').length, 1, 'a second heal inside the gap is dropped');
    a.send(encode('heal_target', { target_id: idA, amount: 10 }));
    await new Promise((r) => setTimeout(r, 700));
    assert.ok(!aMsgs.some((m) => m.type === 'healed'), 'cannot heal yourself through the world');
    a.close();
    b.close();
  } finally {
    await srv.close();
  }
});
