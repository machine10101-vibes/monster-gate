import assert from 'node:assert/strict';
import test from 'node:test';
import { encode } from '../protocol.js';
import { collect, hello, open, startWorld, waitUntil } from './lib/helpers.js';

test('a Rift run does not heal, inspect, trade, or stun another run', async () => {
  const srv = await startWorld({ monsters: [] });
  const a = await open(srv.url);
  const b = await open(srv.url);
  const am = [];
  const bm = [];
  collect(a, am);
  collect(b, bm);
  try {
    const wa = await hello(a, 'ann', { name: 'Ann' });
    const wb = await hello(b, 'bea', { name: 'Bea' });
    const ann = srv.world.players.get(wa.you.id);
    const bea = srv.world.players.get(wb.you.id);
    Object.assign(ann, { x: 1617, z: 830, zone: 'rift', riftRunId: 'run-a', hp: 20 });
    Object.assign(bea, { x: 1618, z: 830, zone: 'rift', riftRunId: 'run-b', hp: 18, maxHp: 20 });
    const monster = {
      id: 'rift_other', type: 'slime', zone: 'rift', riftRunId: 'run-a',
      x: 1620, y: 2, z: 830, hp: 20, maxHp: 20, dead: false,
    };
    srv.world.monsters.push(monster);

    a.send(encode('heal_target', { target_id: wb.you.id, amount: 10 }));
    a.send(encode('inspect', { target_id: wb.you.id }));
    a.send(encode('trade_request', { target_id: wb.you.id }));
    b.send(encode('monster_status', { monster_id: monster.id, kind: 'stun', time: 2, power: 0 }));
    await waitUntil(() => am.some((m) => m.type === 'inspect_result'));
    await new Promise((r) => setTimeout(r, 80));
    assert.equal(am.find((m) => m.type === 'inspect_result').ok, false);
    assert.equal(bm.some((m) => m.type === 'healed'), false);
    assert.equal(bm.some((m) => m.type === 'trade_request'), false);
    assert.equal(monster.stunUntil || 0, 0);

    bea.riftRunId = 'run-a';
    ann.inspectAt = 0;
    a.send(encode('inspect', { target_id: wb.you.id }));
    await waitUntil(() => am.some((m) => m.type === 'inspect_result' && m.ok));
  } finally {
    a.close();
    b.close();
    await srv.close();
  }
});

test('a fainted hunter cannot accept a Colosseum ready check', async () => {
  const srv = await startWorld({ monsters: [] });
  const a = await open(srv.url);
  const b = await open(srv.url);
  const am = [];
  const bm = [];
  collect(a, am);
  collect(b, bm);
  try {
    const wa = await hello(a, 'ann', { name: 'Ann' });
    await hello(b, 'bea', { name: 'Bea' });
    a.send(encode('pvp_queue', { mode: '1v1' }));
    b.send(encode('pvp_queue', { mode: '1v1' }));
    await waitUntil(() => am.some((m) => m.type === 'pvp_match_found') && bm.some((m) => m.type === 'pvp_match_found'));
    const ann = srv.world.players.get(wa.you.id);
    ann.hp = 0;
    a.send(encode('pvp_confirm', { proposal_id: am.find((m) => m.type === 'pvp_match_found').proposal_id, accept: true }));
    await waitUntil(() => am.some((m) => m.type === 'error' && m.code === 'pvp_confirm'));
    assert.equal(ann.pvpMatchId || null, null);
  } finally {
    a.close();
    b.close();
    await srv.close();
  }
});
