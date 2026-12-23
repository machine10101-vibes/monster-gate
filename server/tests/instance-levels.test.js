import assert from 'node:assert/strict';
import { test } from 'node:test';
import { encode } from '../protocol.js';
import { createMonsters } from '../content.js';
import { openPersistence } from '../store.js';
import { clearStatOverrides } from '../../src/data/statOverrides.js';
import { killXp } from '../../src/data/skillXp.js';
import { inIceDen } from '../../src/data/iceDen.js';
import { collect, hello, open, startWorld, waitUntil } from './lib/helpers.js';

// The guild master lowers the Frozen Throne while a hunter fights in it: the next kill there pays the new level.
test('a kill in an instance pays the XP and gold of the level the guild master gave it', async () => {
  let row = { version: 1, data: {} };
  const persist = await openPersistence({ memory: true });
  persist.loadStatOverrides = async () => row;
  const wolf = createMonsters().find((m) => m.type === 'giantsnowwolf' && inIceDen(m.x, m.z));
  assert.equal(wolf.level, 150);
  const srv = await startWorld({ persist, monsters: [wolf], nodes: [] });
  const ws = await open(srv.url);
  const msgs = [];
  collect(ws, msgs);
  try {
    const me = srv.world.players.get((await hello(ws, 'ann', { name: 'Ann' })).you.id);
    Object.assign(me, { x: wolf.x + 1.5, y: wolf.y, z: wolf.z, zone: 'cave' });
    row = { version: 2, data: { instances: { ice: { level: 60 } } } };
    await srv.world.syncStatOverrides();
    wolf.aggro = 0;
    assert.equal(wolf.level, 30);
    wolf.hp = 1;
    ws.send(encode('attack', { monster_id: wolf.id, combo: 0 }));
    const paid = (kind) => msgs.filter((m) => m.type === 'reward_update' && m.kind === kind).reduce((n, m) => n + m.amount, 0);
    await waitUntil(() => paid('gold') > 0 && paid('xp') >= killXp(30) - 2).catch(() => {});
    assert.deepEqual(msgs.filter((m) => m.type === 'error'), []);
    assert.ok(Math.abs(paid('xp') - killXp(30)) <= 2, `${paid('xp')} XP, not ${killXp(30)}`);
    assert.equal(paid('gold'), 150);
  } finally {
    ws.close();
    await srv.close();
    clearStatOverrides();
  }
});
