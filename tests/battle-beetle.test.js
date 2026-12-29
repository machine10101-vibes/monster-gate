import { test } from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../server/world.js';
import { sanitizeState, blankState } from '../server/persistence/schema.js';
import { DROPS } from '../src/data/catalog.js';
import { Progress } from '../src/systems/progress.js';
import { mountBlock, productMount } from '../src/data/mounts.js';
import { cleanAct } from '../src/net/hunterAct.js';
import { buildHorseModel, animateHorse, layReins, disposeHorseModel } from '../src/world/horseModels.js';

const id = 'beetlewhistle';
const kind = 'battlebeetle';

test('only Varkarn rolls one Battle Beetle whistle below 0.5% in solo and World 1', async t => {
  assert.deepEqual(Object.entries(DROPS).flatMap(([type, drops]) => drops.filter(d => d.id === id).map(d => [type, d.chance, d.qty])), [['varkarn', 0.005, [1, 1]]]);
  const rng = t.mock.method(Math, 'random', () => 0.004999);
  for (const success of [true, false]) {
    rng.mock.mockImplementation(() => success ? 0.004999 : 0.005);
    const solo = new Progress().rollDrops('varkarn').filter(x => x.id === id);
    assert.deepEqual(solo, success ? [{ kind: 'good', id, amount: 1 }] : []);
    const spot = { zone: 'varkarnden', x: 0, y: 0, z: 0 };
    const boss = { ...spot, id: 'boss', type: 'varkarn', hp: 1, level: 340 };
    const grants = [];
    const world = new World({ social: {}, monsters: [boss], nodes: [], persist: {
      grantOnce: async reward => { grants.push(reward); return { granted: true }; },
    } });
    const player = { ...spot, userId: 'hunter', id: 'p', hp: 100, ws: {} };
    world.players.set(player.id, player);
    let corpse;
    world._send = (_, type, frame) => { if (type === 'corpse') corpse = frame; };
    await world.combatLoot.attack(player, boss.id);
    const items = corpse.items.filter(x => x.id === id);
    assert.equal(items.length, Number(success));
    if (success) {
      await world.combatLoot.lootCorpse(player, corpse.corpse_id, items[0].i);
      assert.deepEqual(grants.filter(x => x.id === id).map(x => [x.kind, x.amount]), [['good', 1]]);
    }
  }
});

test('one whistle permanently unlocks a non-purchasable mount without replacing the chosen horse', () => {
  const p = new Progress();
  p.sessionOnly = true;
  p.loadRaw({ goods: {}, mounts: { owned: ['horse'], active: 'horse' } });
  assert.equal(p.unlockMount(id), false);
  p.addGood(id, 2);
  assert.equal(p.unlockMount(id), true);
  assert.equal(p.activeMount, 'horse');
  assert.equal(p.unlockMount(id), false);
  assert.equal(p.good(id), 1);
  assert.ok(p.setActiveMount(kind));
  assert.deepEqual(sanitizeState({ ...blankState('Ann'), mounts: p.mounts }).mounts, p.mounts);
  for (const crypto of [false, true]) assert.match(mountBlock(kind, { level: 99, gold: 1e7, crypto }), /Varkarn/);
  assert.equal(productMount('mount_battlebeetle'), null);
  assert.equal(cleanAct({ s: 'idle', mt: kind }).mt, kind);
});

test('the Battle Beetle uses alternating tripods and the seat follows the moving saddle', () => {
  const m = buildHorseModel(kind);
  const { legs } = m.wild.walk;
  assert.equal(legs.length, 6);
  const y = animateHorse(m, 0, 0, 0).y;
  let [both, set] = [0, 0];
  for (let i = 1; i <= 120; i++) {
    const seat = animateHorse(m, i / 60, 1 / 60, 1.6);
    layReins(m);
    assert.ok(Number.isFinite(seat.y) && Number.isFinite(seat.z));
    // Left fore, right middle and left hind go together; the other three stand while they do.
    const up = legs.map((L) => L.u < 1);
    const [a, b] = [[0, 3, 4], [1, 2, 5]].map((s) => s.filter((n) => up[n]).length);
    if (a === 3 || b === 3) set++;
    if (a && b) both++;
  }
  assert.ok(set > 40, `${set} frames with a whole set in the air`);
  assert.ok(both < 40, `${both} frames with some of each`);
  assert.notEqual(m.seatOut.y, y);
  disposeHorseModel(m);
});

