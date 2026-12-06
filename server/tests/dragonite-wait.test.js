import assert from 'node:assert/strict';
import { test } from 'node:test';
import { encode } from '../protocol.js';
import { xpForLevel } from '../../src/data/gathering.js';
import { collect, hello, open, startWorld, waitUntil } from './lib/helpers.js';

// A mined dragonite rock stays down 3 to 5 minutes, picked fresh each time; other ores keep their one wait.
test('World 1 holds a mined dragonite rock for 3 to 5 minutes', async () => {
  const srv = await startWorld();
  const a = await open(srv.url);
  const msgs = []; collect(a, msgs);
  try {
    const welcome = await hello(a, 'ann', { name: 'Ann' });
    const me = srv.world.players.get(welcome.you.id);
    srv.world.rosterSkillXp = async () => xpForLevel(99);
    const rocks = [...srv.world.byNode.values()].filter((n) => n.type === 'dragonite');
    assert.ok(rocks.length >= 3, 'dragonite rocks on World 1');
    const seen = [];
    for (const [i, roll] of [0, 0.5, 1].entries()) {
      const rock = rocks[i];
      srv.world.nodeRandom = () => roll;
      Object.assign(me, { x: rock.x + 1, z: rock.z });
      for (let tries = 0; tries < 60 && rock.ready; tries++) {
        const before = msgs.length;
        a.send(encode('gather', { node_id: rock.id, request_id: `d${i}_${tries}` }));
        await waitUntil(() => msgs.slice(before).some((m) => m.type === 'gather_result' || m.type === 'error' || m.type === 'reward_update'));
      }
      assert.equal(rock.ready, false, 'the rock was mined');
      seen.push(Math.round((rock.respawnAt - srv.world.now()) / 1000));
    }
    assert.deepEqual(seen.map((s) => Math.round(s / 10) * 10), [180, 240, 300]);
  } finally {
    a.close();
    await srv.close();
  }
});
