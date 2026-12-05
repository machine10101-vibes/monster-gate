import assert from 'node:assert/strict';
import { test } from 'node:test';
import { startWorld, open, collect, hello, waitUntil } from './lib/helpers.js';
import { encode } from '../protocol.js';

const pause = (ms) => new Promise((r) => setTimeout(r, ms));

async function ann(ench) {
  const srv = await startWorld();
  const ws = await open(srv.url);
  const msgs = [];
  collect(ws, msgs);
  const w = await hello(ws, 'ann', { name: 'Ann' });
  const s = srv.world.players.get(w.you.id);
  ws.send(encode('gear_report', { weapon: 'coppersword', armor: {}, cls: 'warrior', ench: { w: null, a: ench } }));
  await waitUntil(() => s.liveVisual?.ench);
  const monster = srv.world.monsters.find((m) => !m.passive);
  const blow = (dmg = 40) => {
    s.hp = 1000;
    srv.world.hurtByMonster(monster, s, dmg, srv.world.now());
    return 1000 - s.hp;
  };
  const guard = async (a, e) => {
    ws.send(encode('hunter_fx', { k: 'guard', a, e, p: [s.x, 0, s.z] }));
    await pause(40);
  };
  return { srv, ws, msgs, s, blow, guard };
}

test('Mana Shield fired on a World 1 blow makes the next blows 30% lighter on World 1, for 3 seconds', async () => {
  const h = await ann(['manashield']);
  try {
    const plain = h.blow();
    await h.guard('barrier', 'manashield');
    assert.ok(h.s.barrierUntil > h.srv.world.now(), 'the barrier is up');
    const shielded = h.blow();
    assert.ok(shielded < plain, `lighter blow (${shielded} < ${plain})`);
    assert.ok(shielded >= Math.round(plain * 0.6), 'no more than the barrier gives');
    h.s.barrierUntil = h.srv.world.now() - 1;
    assert.equal(h.blow(), plain, 'gone after three seconds');
    h.ws.close();
  } finally {
    await h.srv.close();
  }
});

test('Phantom fired on a World 1 blow fades the hunter from World 1\'s blows for 1.5 seconds', async () => {
  const h = await ann(['phantom']);
  try {
    assert.ok(h.blow() > 0);
    await h.guard('phase', 'phantom');
    const before = h.msgs.filter((m) => m.type === 'monster_hit').length;
    assert.equal(h.blow(), 0, 'no damage while phased');
    await pause(30);
    assert.equal(h.msgs.filter((m) => m.type === 'monster_hit').length, before, 'and no blow told');
    h.ws.close();
  } finally {
    await h.srv.close();
  }
});

test('a guard counts only if worn, only just after a blow, and no more often than its chance allows', async () => {
  const h = await ann(['manashield']);
  try {
    // Not worn.
    h.blow();
    await h.guard('phase', 'phantom');
    assert.ok(!(h.s.phaseUntil > 0), 'Phantom is not worn');
    // No blow to answer.
    h.s.lastMonsterHitAt = h.srv.world.now() - 5000;
    await h.guard('barrier', 'manashield');
    assert.ok(!(h.s.barrierUntil > 0), 'no blow, no barrier');
    // A claim on every blow: the first is honoured (a lucky first roll), then only as often as 12% a blow earns.
    let honoured = 0;
    for (let i = 0; i < 25; i++) {
      h.blow();
      h.s.barrierUntil = 0;
      await h.guard('barrier', 'manashield');
      if (h.s.barrierUntil > 0) honoured++;
    }
    assert.ok(honoured >= 2 && honoured <= 5, `about 1 + 25 x 0.12 barriers (${honoured})`);
    h.ws.close();
  } finally {
    await h.srv.close();
  }
});
