import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createMonsters } from '../content.js';
import { GREAT_BOSSES, GREAT_TYPES } from '../../src/data/greatBosses.js';
import { GREAT_KITS, greatDenKit } from '../../src/data/greatKits.js';
import { casDenCell } from '../../src/data/casindoraDens.js';
import { hello, open, startWorld } from './lib/helpers.js';

/** The twenty bosses of Castle Hollowmere and the Loomdeep on World 1: each strikes with all it has, and a whole party at once. */

const PARTY = [['ann', 'Ann'], ['bea', 'Bea'], ['cal', 'Cal']];

for (const type of GREAT_TYPES) {
  const kit = GREAT_KITS[type], { skills, room } = GREAT_BOSSES[type];
  test(`${type}: uses every attack it has on World 1, strikes several hunters with one of them, and keeps to its hall`, async (t) => {
    let clock = 10_000;
    const boss = createMonsters().find((m) => m.type === type);
    const srv = await startWorld({ monsters: [boss], now: () => clock });
    const sockets = [], hunters = [];
    t.after(async () => { for (const ws of sockets) ws.close(); await srv.close(); });
    for (const [token, name] of PARTY) {
      const ws = await open(srv.url);
      sockets.push(ws);
      hunters.push(srv.world.players.get((await hello(ws, token, { name })).you.id));
    }
    const { ring } = kit;
    /** The party side by side, `d` from the boss on the side of him with the most floor. */
    const gather = (d) => {
      const a = Math.atan2(ring.x - boss.x, ring.z - boss.z) || 0;
      hunters.forEach((h, i) => Object.assign(h, { x: boss.x + Math.sin(a) * d + Math.cos(a) * (i - 1) * 1.6, z: boss.z + Math.cos(a) * d - Math.sin(a) * (i - 1) * 1.6, y: boss.y, maxHp: 1e9, hp: 1e9, zone: 'cave' }));
    };
    const used = new Set(), all = Object.keys(skills).sort();
    assert.ok(all.length >= 5, `${all.length} attacks`);
    let most = 0;
    for (let i = 0; i < 3600 && (used.size < all.length || most < 2); i++) {
      if (i % 60 === 0) gather([4, 9, 13, 6.5][(i / 60) % 4]);
      if (i === 1200) boss.hp = Math.floor(boss.maxHp * 0.4);
      const before = hunters.map((h) => h.hp);
      clock += 100;
      srv.world.tickUncontrolledMonsters(clock);
      if (skills[boss.state]) used.add(boss.state);
      most = Math.max(most, hunters.filter((h, n) => h.hp < before[n]).length);
      if (i === 1199) for (const k of used) assert.ok(!skills[k].rage, `${k} waits until it is hurt`);
      assert.ok(Math.hypot(boss.x - ring.x, boss.z - ring.z) <= ring.r + 0.01, `keeps to the ${room}`);
      assert.ok(casDenCell(boss.x, boss.z)?.open, 'on open floor');
    }
    assert.deepEqual([...used].sort(), all, 'every attack it has');
    assert.ok(most >= 2, `one attack hit ${most} of three hunters side by side`);
  });
}

test('each host of the two great instances is posted, and shares a name', () => {
  for (const den of ['hollowmere', 'loomdeep']) {
    const kit = greatDenKit(den), mine = createMonsters().filter((m) => m.id.startsWith(`${den}_`));
    assert.equal(mine.length, kit.den.posts.length);
    assert.ok(mine.every((m) => m.zone === 'cave' && casDenCell(m.x, m.z)?.open), 'on open floor');
    for (const n of new Set(kit.den.posts.map((p) => p[4]).filter(Boolean))) for (const i of kit.crew(n)) assert.equal(mine.find((m) => m.id === kit.guardId(i)).crew, `${den}${n}`);
  }
});
