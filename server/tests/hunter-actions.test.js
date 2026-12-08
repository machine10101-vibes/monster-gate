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

test('inspect only reaches a hunter standing nearby', async () => {
  const { srv, a, b, aMsgs, idB } = await two();
  try {
    const bea = srv.world.players.get(idB);
    bea.x += 80;
    a.send(encode('inspect', { target_id: idB }));
    await waitUntil(() => aMsgs.some((m) => m.type === 'inspect_result'));
    assert.equal(aMsgs.find((m) => m.type === 'inspect_result').ok, false);
    a.close();
    b.close();
  } finally {
    await srv.close();
  }
});

test('a defeated hunter cannot heal, and cannot be healed', async () => {
  const { srv, a, b, bMsgs, idA, idB } = await two();
  try {
    const ann = srv.world.players.get(idA);
    ann.hp = 0;
    a.send(encode('heal_target', { target_id: idB, amount: 20 }));
    await new Promise((r) => setTimeout(r, 250));
    assert.equal(bMsgs.filter((m) => m.type === 'healed').length, 0);
    ann.hp = 40;
    srv.world.players.get(idB).hp = 0;
    a.send(encode('heal_target', { target_id: idB, amount: 20 }));
    await new Promise((r) => setTimeout(r, 250));
    assert.equal(bMsgs.filter((m) => m.type === 'healed').length, 0);
    a.close();
    b.close();
  } finally {
    await srv.close();
  }
});

test('a gear report dresses the hunter for everyone at once, and a class skill cast is shown', async () => {
  const { srv, a, b, aMsgs, idB } = await two();
  try {
    b.send(encode('gear_report', { weapon: 'yetikingaxe', armor: { helm: 'copperhelm', chest: 'copperchest' }, cls: 'warrior' }));
    const seen = () => aMsgs.flatMap((m) => (m.type === 'delta' ? m.upsert || [] : [])).filter((p) => p.id === idB);
    await waitUntil(() => seen().some((p) => p.held === 'yetikingaxe'));
    const row = seen().reverse().find((p) => p.held === 'yetikingaxe');
    assert.deepEqual(row.armor, { helm: 'copper', chest: 'copper' }, 'worn pieces show as their set look');
    assert.equal(seen().reverse().find((p) => p.look)?.look?.cls, 'warrior', 'the class rides on the look');
    // No saved roster knows this hunter's skills, yet a skill of their class is still shown to others.
    const { SKILLS } = await import('../../src/data/skills.js');
    const skill = Object.values(SKILLS).find((s) => s.classId === 'warrior' && s.kind !== 'passive').id;
    const other = Object.values(SKILLS).find((s) => s.classId === 'mage' && s.kind !== 'passive').id;
    b.send(encode('skill_cast', { skill: other }));
    b.send(encode('skill_cast', { skill }));
    await waitUntil(() => aMsgs.some((m) => m.type === 'skill_cast'));
    assert.deepEqual(aMsgs.filter((m) => m.type === 'skill_cast').map((m) => m.skill), [skill], 'only the hunter\'s own class');
    a.close();
    b.close();
  } finally {
    await srv.close();
  }
});

test('gear newer than the server still shows as the hunter sees it, and each swing is told to those nearby', async () => {
  const { srv, a, b, aMsgs, bMsgs, idB } = await two();
  try {
    // A site published ahead of the server sends ids this build has never heard of.
    b.send(encode('gear_report', {
      weapon: 'tomorrowscythe', armor: { helm: 'copperhelm', chest: 'tomorrowchest', legs: 'tomorrowlegs' }, cls: 'warrior',
      show: { held: 'tomorrowscythe', armor: { helm: 'forged', chest: 'tomorrow', legs: '<b>bad</b>' } },
    }));
    const seen = () => aMsgs.flatMap((m) => (m.type === 'delta' ? m.upsert || [] : [])).filter((p) => p.id === idB);
    await waitUntil(() => seen().some((p) => p.held === 'tomorrowscythe'));
    const row = seen().reverse().find((p) => p.armor);
    assert.deepEqual(row.armor, { helm: 'copper', chest: 'tomorrow' }, 'known gear keeps the catalog look; unknown gear takes the hunter\'s, when it is a plain id');
    b.send(encode('swing', { combo: 2, dur: 0.6 }));
    await waitUntil(() => aMsgs.some((m) => m.type === 'swing'));
    const swing = aMsgs.find((m) => m.type === 'swing');
    assert.equal(swing.caster_id, idB);
    assert.equal(swing.combo, 2);
    assert.equal(swing.dur, 0.6);
    assert.equal(swing.held, 'tomorrowscythe', 'the swing names the weapon everyone is shown');
    assert.ok(!bMsgs.some((m) => m.type === 'swing'), 'a hunter is not told of their own swing');
    a.close();
    b.close();
  } finally {
    await srv.close();
  }
});

test('a cast and a swing carry their number to the others, so every screen rolls the same dice for their effects', async () => {
  const { fxSeqOf } = await import('../world.js');
  assert.equal(fxSeqOf(7), 7);
  assert.equal(fxSeqOf(0xffff), 0xffff);
  for (const junk of [-1, 70000, 1.5, '7x', null, undefined, {}]) assert.equal(fxSeqOf(junk), null, `drops ${String(junk)}`);
  const { srv, a, b, aMsgs } = await two();
  try {
    b.send(encode('gear_report', { weapon: 'yetikingaxe', armor: {}, cls: 'warrior' }));
    const { SKILLS } = await import('../../src/data/skills.js');
    const skill = Object.values(SKILLS).find((s) => s.classId === 'warrior' && s.kind !== 'passive').id;
    await new Promise((r) => setTimeout(r, 50));
    b.send(encode('skill_cast', { skill, n: 41 }));
    b.send(encode('swing', { combo: 1, dur: 0.4, n: 9 }));
    await waitUntil(() => aMsgs.some((m) => m.type === 'skill_cast') && aMsgs.some((m) => m.type === 'swing'));
    assert.equal(aMsgs.find((m) => m.type === 'skill_cast').n, 41);
    assert.equal(aMsgs.find((m) => m.type === 'swing').n, 9);
    a.close();
    b.close();
  } finally {
    await srv.close();
  }
});
