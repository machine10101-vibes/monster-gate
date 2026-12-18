import assert from 'node:assert/strict';
import test from 'node:test';
import { hello, open, startWorld } from './lib/helpers.js';
import { clearStatOverrides } from '../../src/data/statOverrides.js';
import { ROCKS, levelForXp } from '../../src/data/gathering.js';

const rock = { id: 'ore_skill_copper', kind: 'mine', type: 'copper', x: 72, z: 72, y: 1, zone: 'Oakhollow', ready: true, respawn: 30, respawnAt: 0 };

test('World 1 holds a rock to the Mining level and XP curve the guild master set', async () => {
  const srv = await startWorld({ monsters: [], nodes: [{ ...rock }], gatherTools: false });
  // The hunter has 20 Mining XP: level 1 on the built-in curve (level 2 is 96 XP).
  srv.persist.adapter.loadRoster = async () => ({ chars: [{ name: 'Ann', hunt: { xp: { mining: 20 }, crafted: { ironpickaxe: true } } }] });
  const ws = await open(srv.url);
  try {
    const welcome = await hello(ws, 'ann', { name: 'Ann' });
    const session = srv.world.players.get(welcome.you.id);
    Object.assign(session, { x: 72, z: 72, y: 1, zone: 'Oakhollow', hp: 30 });

    srv.world.persist.adapter.statOverrides = { version: 7, data: { skills: { mining: { unlocks: { copper: 3 } } } } };
    assert.equal(await srv.world.syncStatOverrides(), true);
    assert.equal(ROCKS.copper.level, 3);
    await assert.rejects(srv.world.gather(session, { type: 'gather', node_id: rock.id, request_id: 'low' }), /Requires mining level 3 \(your saved level is 1\)/);
    assert.equal(srv.world.byNode.get(rock.id).ready, true, 'the rock is untouched');

    // A cheaper curve: 10 XP a level, so the same 20 XP is level 3 and the rock opens.
    const xp = Object.fromEntries(Array.from({ length: 98 }, (_, i) => [String(i + 2), 10]));
    srv.world.persist.adapter.statOverrides = { version: 8, data: { skills: { mining: { xp, unlocks: { copper: 3 } } } } };
    assert.equal(await srv.world.syncStatOverrides(), true);
    assert.equal(levelForXp(20, 'mining'), 3);
    assert.equal(levelForXp(20, 'woodcutting'), 1, 'other skills keep the built-in curve');
    for (let i = 0; i < 80 && srv.world.byNode.get(rock.id).ready; i++) await srv.world.gather(session, { type: 'gather', node_id: rock.id, request_id: `m${i}` });
    assert.equal(srv.world.byNode.get(rock.id).ready, false, 'the rock was mined');

    // Clearing the section puts the built-in level and curve back.
    srv.world.persist.adapter.statOverrides = { version: 9, data: {} };
    assert.equal(await srv.world.syncStatOverrides(), true);
    assert.equal(ROCKS.copper.level, 1);
    assert.equal(levelForXp(20, 'mining'), 1);
  } finally {
    ws.close();
    await srv.close();
    clearStatOverrides();
  }
});
