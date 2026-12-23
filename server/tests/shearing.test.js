import assert from 'node:assert/strict';
import test from 'node:test';
import { createNodes } from '../content.js';
import { SHEEP_LIST, SHEEP } from '../../src/data/weaving.js';
import { xpForLevel } from '../../src/data/gathering.js';
import { collect, hello, open, startWorld, waitUntil } from './lib/helpers.js';

const sheep = (type, id = `sheep_test_${type}`) => ({ id, kind: 'shear', type, x: 72, z: 72, y: 1, zone: 'Oakhollow', ready: true, respawn: 30, respawnAt: 0 });

async function hunter(roster, nodes = [sheep('meadow'), sheep('starfleece')]) {
  const srv = await startWorld({ monsters: [], nodes, gatherTools: false });
  if (roster) srv.persist.adapter.loadRoster = async () => ({ chars: [{ name: 'Ann', hunt: roster }] });
  const ws = await open(srv.url);
  const seen = [];
  collect(ws, seen);
  const welcome = await hello(ws, 'ann', { name: 'Ann' });
  const session = srv.world.players.get(welcome.you.id);
  Object.assign(session, { x: 72, z: 72, y: 1, zone: 'Oakhollow', hp: 30 });
  return { srv, ws, session, seen };
}
const shears = { journal: { ownedTools: { shears: true } } };

test('World 1 holds every flock, each sheep a node of its own', () => {
  const flock = createNodes().filter((n) => n.kind === 'shear');
  assert.equal(new Set(flock.map((n) => n.id)).size, flock.length);
  for (const s of SHEEP_LIST) assert.ok(flock.filter((n) => n.type === s.id).length >= 7, s.id);
  for (const n of flock) assert.equal(n.respawn, SHEEP[n.type].respawn);
});

test('a hunter without shears is refused, and the sheep keeps its fleece', async () => {
  const { srv, ws, session } = await hunter(null);
  await assert.rejects(() => srv.world.gather(session, { type: 'gather', node_id: 'sheep_test_meadow' }), /need shears/);
  assert.equal(srv.world.byNode.get('sheep_test_meadow').ready, true);
  assert.equal(srv.world.byNode.get('sheep_test_meadow').busy, false);
  ws.close();
  await srv.close();
});

test('shearing pays one fleece and Weaving experience, saves both, and the sheep must grow back', async () => {
  const { srv, ws, session, seen } = await hunter(shears);
  const node = srv.world.byNode.get('sheep_test_meadow');
  for (let i = 0; i < 80 && node.ready; i++) await srv.world.gather(session, { type: 'gather', node_id: node.id, request_id: `s${i}` });
  assert.equal(node.ready, false);
  await waitUntil(() => seen.some((m) => m.type === 'gathered'));
  const paid = seen.filter((m) => m.type === 'reward_update');
  assert.ok(paid.some((m) => m.kind === 'good' && m.id === 'meadow_fleece' && m.amount === 1));
  assert.ok(paid.some((m) => m.kind === 'xp' && m.id === 'weaving' && m.amount === SHEEP.meadow.xp));
  assert.equal(seen.find((m) => m.type === 'gathered').kind, 'shear');
  const saved = await srv.persist.loadCharacter(session.charId || session.userId);
  assert.equal(saved.state.goods.meadow_fleece, 1);
  assert.equal(saved.state.xp.weaving, SHEEP.meadow.xp);
  await assert.rejects(() => srv.world.gather(session, { type: 'gather', node_id: node.id }));
  ws.close();
  await srv.close();
});

test('a starfleece sheep wants Weaving 85', async () => {
  const low = await hunter(shears);
  await assert.rejects(() => low.srv.world.gather(low.session, { type: 'gather', node_id: 'sheep_test_starfleece' }), /Requires weaving level 85/);
  low.ws.close();
  await low.srv.close();
  const high = await hunter({ ...shears, xp: { weaving: xpForLevel(85) } });
  const node = high.srv.world.byNode.get('sheep_test_starfleece');
  for (let i = 0; i < 80 && node.ready; i++) await high.srv.world.gather(high.session, { type: 'gather', node_id: node.id, request_id: `s${i}` });
  assert.equal(node.ready, false);
  high.ws.close();
  await high.srv.close();
});
