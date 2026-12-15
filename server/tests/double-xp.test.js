import assert from 'node:assert/strict';
import test from 'node:test';
import { hello, open, startWorld } from './lib/helpers.js';
import { clearStatOverrides } from '../../src/data/statOverrides.js';
import { ROCKS } from '../../src/data/gathering.js';

const rock = { id: 'ore_dxp_copper', kind: 'mine', type: 'copper', x: 72, z: 72, y: 1, zone: 'Oakhollow', ready: true, respawn: 30, respawnAt: 0 };

test('World 1 saves and sends double gathering XP while the guild master has 2x XP on', async () => {
  const srv = await startWorld({ monsters: [], nodes: [{ ...rock }], gatherTools: false });
  srv.persist.adapter.loadRoster = async () => ({ chars: [{ name: 'Ann', hunt: { crafted: { ironpickaxe: true } } }] });
  const ws = await open(srv.url);
  const sent = [];
  ws.on('message', (raw) => {
    try {
      const msg = JSON.parse(String(raw));
      if (msg.type === 'reward_update' && msg.kind === 'xp') sent.push(msg);
    } catch { /* not JSON */ }
  });
  try {
    const welcome = await hello(ws, 'ann', { name: 'Ann' });
    const session = srv.world.players.get(welcome.you.id);
    Object.assign(session, { x: 72, z: 72, y: 1, zone: 'Oakhollow', hp: 30 });
    srv.world.persist.adapter.statOverrides = { version: 4, data: { xpRate: 2 } };
    assert.equal(await srv.world.syncStatOverrides(), true);
    for (let i = 0; i < 80 && srv.world.byNode.get(rock.id).ready; i++) await srv.world.gather(session, { type: 'gather', node_id: rock.id, request_id: `m${i}` });
    assert.equal(srv.world.byNode.get(rock.id).ready, false, 'the rock was mined');
    const saved = await srv.world.persist.loadCharacter(session.charId || session.userId);
    assert.equal(saved.state.xp.mining, ROCKS.copper.xp * 2);
    await new Promise((r) => setTimeout(r, 50));
    assert.equal(sent.at(-1)?.amount, ROCKS.copper.xp * 2, 'the game is told the doubled amount');
  } finally {
    ws.close();
    await srv.close();
    clearStatOverrides();
  }
});
