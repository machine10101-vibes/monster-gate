import assert from 'node:assert/strict';
import { test } from 'node:test';
import { startWorld, open, collect, hello, waitUntil } from './lib/helpers.js';
import { PROTOCOL, encode } from '../protocol.js';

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

const pause = (ms) => new Promise((r) => setTimeout(r, ms));

test('a flourish one hunter draws is told to the hunters nearby, checked, and never back to them', async () => {
  const { srv, a, b, aMsgs, bMsgs, idB } = await two();
  try {
    b.send(encode('hunter_fx', { k: 'nuke' }));
    b.send(encode('hunter_fx', { k: 'ench', a: 'apocalypse', p: [72, 3, 72] }));
    b.send(encode('hunter_fx', { k: 'ench', a: 'burn', p: [900, 3, 900] }));
    b.send(encode('hunter_fx', { k: 'ench', a: 'burn', m: 'field_slime_1', p: [72, 3, 73], hp: 0 }));
    b.send(encode('hunter_fx', { k: 'hurt', p: [70, 0, 70], b: true }));
    await waitUntil(() => aMsgs.filter((m) => m.type === 'hunter_fx').length >= 2);
    await pause(100);
    const told = aMsgs.filter((m) => m.type === 'hunter_fx');
    assert.deepEqual(told.map(({ v, type, ...rest }) => rest), [
      { caster_id: idB, k: 'ench', a: 'burn', p: [72, 3, 73], m: 'field_slime_1' },
      { caster_id: idB, k: 'hurt', p: [70, 0, 70], b: 1 },
    ], 'unknown kinds and procs, and points far from the hunter, are dropped; extra fields never pass');
    assert.ok(!bMsgs.some((m) => m.type === 'hunter_fx'), 'a hunter is not told of their own');
    // Spam is bounded.
    for (let i = 0; i < 200; i++) b.send(encode('hunter_fx', { k: 'regen' }));
    await pause(300);
    const regen = aMsgs.filter((m) => m.type === 'hunter_fx' && m.k === 'regen').length;
    assert.ok(regen >= 20 && regen < 60, `a burst is let through, a flood is not (${regen})`);
    a.close();
    b.close();
  } finally {
    await srv.close();
  }
});

test('what a hit leaves on a monster (and a legendary sword\'s proc) is told to the hunters nearby, in a frame the world accepts', async () => {
  const { srv, a, b, aMsgs, bMsgs, idB } = await two();
  try {
    // The strength of a slow or a mark travels as `s`: a field named `v` would overwrite the protocol version.
    const frame = encode('hunter_fx', { k: 'afflict', a: 'slow', m: 'field_slime_1', t: 3, s: 0.45 });
    assert.equal(JSON.parse(frame).v, PROTOCOL);
    b.send(frame);
    b.send(encode('hunter_fx', { k: 'afflict', a: 'burn', m: 'field_slime_1', t: 5, s: 0 }));
    b.send(encode('hunter_fx', { k: 'rare', a: 'stormcinder', m: 'field_slime_1', p: [72, 3, 73] }));
    await waitUntil(() => aMsgs.filter((m) => m.type === 'hunter_fx').length >= 3);
    const told = aMsgs.filter((m) => m.type === 'hunter_fx');
    assert.ok(told.every((m) => m.v === PROTOCOL), 'every frame the world sends on carries the protocol version');
    assert.deepEqual(told.map(({ v, type, ...rest }) => rest), [
      { caster_id: idB, k: 'afflict', a: 'slow', m: 'field_slime_1', t: 3, s: 0.45 },
      { caster_id: idB, k: 'afflict', a: 'burn', m: 'field_slime_1', t: 5, s: 0 },
      { caster_id: idB, k: 'rare', a: 'stormcinder', p: [72, 3, 73], m: 'field_slime_1' },
    ]);
    await pause(100);
    assert.ok(!bMsgs.some((m) => m.type === 'error'), 'the sender is not told its frame was bad');
    a.close();
    b.close();
  } finally {
    await srv.close();
  }
});

test('the enchantments a hunter wears reach every screen with their pose, and their talents ride on each cast', async () => {
  const { srv, a, b, aMsgs, idB } = await two();
  try {
    b.send(encode('gear_report', { weapon: 'coppersword', armor: {}, cls: 'warrior', ench: { w: 'ember', a: ['thorns', 'ember', 'nope'] }, tal: ['warcry', 'warlord', 'bogus'] }));
    const seen = () => aMsgs.flatMap((m) => (m.type === 'delta' ? m.upsert || [] : m.type === 'snapshot' ? m.players || [] : [])).filter((p) => p.id === idB);
    await waitUntil(() => seen().some((p) => p.ench));
    assert.deepEqual(seen().reverse().find((p) => p.ench).ench, { w: 'ember', a: ['thorns'] });
    b.send(encode('skill_cast', { skill: 'warcry' }));
    await waitUntil(() => aMsgs.some((m) => m.type === 'skill_cast'));
    assert.deepEqual(aMsgs.find((m) => m.type === 'skill_cast').tal, ['warcry', 'warlord']);
    // Taking the enchantments off takes the aura away.
    await pause(450);
    b.send(encode('gear_report', { weapon: 'coppersword', armor: {}, cls: 'warrior' }));
    await waitUntil(() => seen().at(-1)?.ench === null || seen().some((p, i, all) => i > 0 && p.ench === null));
    a.close();
    b.close();
  } finally {
    await srv.close();
  }
});

test('a cast the hunter really made is never dropped, even two at once after a stall; spam still is', async () => {
  const { srv, a, b, aMsgs } = await two();
  try {
    b.send(encode('gear_report', { weapon: 'coppersword', armor: {}, cls: 'mage' }));
    await pause(80);
    // Spark recovers in 2 s at most 0.84 s with haste and talents; two real casts can still arrive together.
    b.send(encode('skill_cast', { skill: 'spark' }));
    b.send(encode('skill_cast', { skill: 'spark' }));
    await waitUntil(() => aMsgs.filter((m) => m.type === 'skill_cast').length >= 2);
    for (let i = 0; i < 10; i++) b.send(encode('skill_cast', { skill: 'spark' }));
    await pause(200);
    const n = aMsgs.filter((m) => m.type === 'skill_cast').length;
    assert.ok(n <= 4, `spam is dropped (${n})`);
    a.close();
    b.close();
  } finally {
    await srv.close();
  }
});
