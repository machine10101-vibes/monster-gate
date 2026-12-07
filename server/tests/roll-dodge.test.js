import assert from 'node:assert/strict';
import { test } from 'node:test';
import { startWorld, open, collect, hello } from './lib/helpers.js';

/** World 1 lets a dodge roll slip a monster's blow, as the roll shows on every screen; and no more often than stamina allows. */
test('a monster blow passes through a hunter mid-roll, and lands once the roll is over', async () => {
  let clock = 1_765_000_000_000;
  const srv = await startWorld({ now: () => clock });
  const a = await open(srv.url);
  const frames = [];
  collect(a, frames);
  try {
    const w = await hello(a, 'ann', { name: 'Ann' });
    const ann = srv.world.players.get(w.you.id);
    const monster = { id: 'm-test', type: 'wolf', dmg: 6 };
    Object.assign(ann, { hp: 100, maxHp: 100 });
    // The hunter's screen reports a roll 0.1 s in.
    srv.world.noteRoll(ann, { s: 'idle', t: 2 }, { s: 'roll', t: 0.1 });
    srv.world.hurtByMonster(monster, ann, 6, clock + 100);
    assert.equal(ann.hp, 100, 'the blow passed through the roll');
    srv.world.hurtByMonster(monster, ann, 6, clock + 400);
    assert.ok(ann.hp < 100, 'after the roll the blow lands');
    // The same roll reported again (later in it) does not start a new one.
    const held = ann.rollUntil;
    clock += 300;
    srv.world.noteRoll(ann, { s: 'roll', t: 0.1 }, { s: 'roll', t: 0.4 });
    assert.equal(ann.rollUntil, held, 'no new invulnerable span from the same roll');
    // Rolling without pause: no more than the budget slips blows.
    let granted = 0;
    for (let i = 0; i < 8; i++) {
      clock += 450;
      const before = ann.rollUntil || 0;
      srv.world.noteRoll(ann, { s: 'idle', t: 0 }, { s: 'roll', t: 0 });
      if ((ann.rollUntil || 0) > before) granted++;
    }
    // With the first roll, five in four seconds.
    assert.equal(granted, 4, `rolls granted in 3.6 s after the first: ${granted}`);
  } finally {
    a.close();
    await srv.close();
  }
});
