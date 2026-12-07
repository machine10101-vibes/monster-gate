import assert from 'node:assert/strict';
import { test } from 'node:test';
import { startWorld, open, collect, hello, waitUntil } from './lib/helpers.js';
import { encode } from '../protocol.js';

const pause = (ms) => new Promise((r) => setTimeout(r, ms));

async function ann(ench, extra = {}) {
  const srv = await startWorld();
  const ws = await open(srv.url);
  const msgs = [];
  collect(ws, msgs);
  const w = await hello(ws, 'ann', { name: 'Ann' });
  const s = srv.world.players.get(w.you.id);
  const weaponEnch = extra.w ?? null;
  ws.send(encode('gear_report', { weapon: extra.weapon || 'coppersword', armor: {}, cls: 'warrior', ench: { w: weaponEnch, a: ench } }));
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
  return { srv, ws, msgs, s, monster, blow, guard };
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

test('worn Warding lessens World 1 blows the same way it lessens a hunter\'s own screen', async () => {
  const h = await ann(['warding']);
  try {
    const warded = h.blow();
    h.s.liveVisual = { ...h.s.liveVisual, ench: null };
    const plain = h.blow();
    assert.ok(warded < plain, `warding is lighter (${warded} < ${plain})`);
    assert.ok(warded >= Math.round(plain * 0.95), 'no more than the 2% the rune gives');
    h.ws.close();
  } finally {
    await h.srv.close();
  }
});

test('Phoenix on a killing World 1 blow leaves the hunter standing and tells their screen', async () => {
  const h = await ann(['phoenix']);
  try {
    h.s.hp = 8;
    h.s.maxHp = 100;
    const before = h.msgs.filter((m) => m.type === 'monster_hit').length;
    h.srv.world.hurtByMonster(h.monster, h.s, 400, h.srv.world.now());
    assert.equal(h.s.hp, 40, '40% of max health');
    assert.ok(h.s.phoenixUntil > h.srv.world.now(), 'the rebirth is on cooldown');
    assert.ok(h.s.phaseUntil > h.srv.world.now(), 'faded from the next blows');
    await waitUntil(() => h.msgs.filter((m) => m.type === 'monster_hit').length > before);
    const hit = h.msgs.filter((m) => m.type === 'monster_hit').at(-1);
    assert.equal(hit.phoenix, true);
    assert.equal(hit.hp, 40);
    const hp = h.s.hp;
    h.srv.world.hurtByMonster(h.monster, h.s, 400, h.srv.world.now());
    assert.equal(h.s.hp, hp, 'the fade holds the next blow off');
    h.s.phaseUntil = 0;
    h.s.hp = 8;
    h.srv.world.hurtByMonster(h.monster, h.s, 400, h.srv.world.now());
    assert.equal(h.s.hp, 0, 'a second killing blow in the cooldown is final');
    h.ws.close();
  } finally {
    await h.srv.close();
  }
});

test('Lifebloom fired on a World 1 blow mends the hunter on World 1', async () => {
  const h = await ann(['lifebloom']);
  try {
    h.s.maxHp = 100;
    h.blow();
    h.s.hp = 40;
    await h.guard('heal', 'lifebloom');
    assert.equal(h.s.hp, 50, '10% of max health');
    h.ws.close();
  } finally {
    await h.srv.close();
  }
});

test('Regeneration\'s tick mends World 1 health when the rune is worn, and not faster than it ticks', async () => {
  const h = await ann(['regeneration']);
  try {
    h.s.maxHp = 100;
    h.s.hp = 50;
    h.ws.send(encode('hunter_fx', { k: 'regen' }));
    await pause(40);
    assert.equal(h.s.hp, 52, '2% of 100 health, at least 2');
    h.ws.send(encode('hunter_fx', { k: 'regen' }));
    await pause(40);
    assert.equal(h.s.hp, 52, 'the next tick is not due yet');
    h.ws.close();
  } finally {
    await h.srv.close();
  }
});

test('a vampiric weapon drinks a share of each landed World 1 hit', async () => {
  const h = await ann([], { w: 'vampiric' });
  try {
    Object.assign(h.s, { x: h.monster.x, z: h.monster.z, zone: h.monster.zone, hp: 50, maxHp: 100 });
    h.ws.send(encode('attack', { monster_id: h.monster.id }));
    await waitUntil(() => h.msgs.some((m) => m.type === 'combat_result' && m.damage > 0));
    const hit = h.msgs.find((m) => m.type === 'combat_result' && m.damage > 0);
    assert.equal(h.s.hp, 50 + Math.max(1, Math.round(hit.damage * 0.06)));
    h.ws.close();
  } finally {
    await h.srv.close();
  }
});
