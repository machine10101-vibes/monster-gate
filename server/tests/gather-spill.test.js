import assert from 'node:assert/strict';
import { test } from 'node:test';
import { startWorld, open, collect, hello, waitUntil } from './lib/helpers.js';
import { encode } from '../protocol.js';
import { GROUND } from '../../src/data/groundItems.js';

let clockShift = 0;
const now = () => Date.now() + clockShift;
const tree = (id) => ({ id, kind: 'chop', type: 'birch', x: 73, z: 72, y: 2, zone: 'Oakhollow', ready: true, respawn: 30, respawnAt: 0 });

async function world(nodes = [tree('tree_spill_a'), tree('tree_spill_b'), tree('tree_spill_c')]) {
  clockShift = 0;
  const srv = await startWorld({ now, monsters: [], nodes });
  return srv;
}

async function join(srv, token, x) {
  const ws = await open(srv.url);
  const msgs = [];
  collect(ws, msgs);
  const w = await hello(ws, token, { name: token[0].toUpperCase() + token.slice(1) });
  const session = srv.world.players.get(w.you.id);
  Object.assign(session, { x, z: 72, y: 1, zone: 'Oakhollow', hp: 30 });
  let seq = 0;
  const ask = async (type, body) => {
    const request_id = `${token}_${++seq}`;
    ws.send(encode(type, { ...body, request_id }));
    await waitUntil(() => msgs.some((m) => m.type === 'social_result' && m.request_id === request_id), 3000);
    return msgs.find((m) => m.type === 'social_result' && m.request_id === request_id);
  };
  return { ws, msgs, id: w.you.id, session, record: () => session.charId || session.userId, ask };
}

const goods = async (srv, h) => (await srv.persist.loadCharacter(h.record())).state?.goods || {};
const xp = async (srv, h) => (await srv.persist.loadCharacter(h.record())).state?.xp || {};
const chop = (srv, h, node, room, tag) => srv.world.gather(h.session, { type: 'gather', node_id: node, request_id: tag, ...(room === undefined ? {} : { room }) });
const results = (h, tag) => h.msgs.find((m) => m.type === 'gather_result' && m.request_id === tag);
/** Skip the world's clock ahead; the hunters stay active (the idle kick would close them otherwise). */
const skip = (ms, ...hs) => {
  clockShift += ms;
  for (const h of hs) h.session.last = now();
};
const seen = (h, id) => h.msgs.filter((m) => m.type === 'ground_item' && m.id === id);

test('a full bag spills the log under the hunter, theirs alone for 5 minutes, then everyone\'s for 5 more, then gone', async () => {
  const srv = await world();
  const ann = await join(srv, 'ann', 72);
  const bea = await join(srv, 'bea', 74);
  try {
    await chop(srv, ann, 'tree_spill_a', { birch_logs: 0 }, 'full');
    await waitUntil(() => results(ann, 'full'));
    const res = results(ann, 'full');
    assert.equal(res.ok, true);
    assert.deepEqual(res.spilled, [{ id: 'birch_logs', qty: 1 }]);
    assert.equal((await goods(srv, ann)).birch_logs || 0, 0, 'nothing went to the record');
    assert.ok(((await xp(srv, ann)).woodcutting || 0) > 0, 'the XP is earned all the same');
    assert.ok(!ann.msgs.some((m) => m.type === 'reward_update' && m.kind === 'good' && m.id === 'birch_logs'), 'no log is put in the bag');
    assert.equal(srv.world.byNode.get('tree_spill_a').ready, false, 'the tree is felled');

    const [item] = [...srv.world.ground.items.values()];
    assert.equal(item.item, 'birch_logs');
    assert.equal(item.qty, 1);
    assert.equal(item.x, 72, 'right under the hunter');
    assert.equal(item.z, 72);
    await waitUntil(() => seen(ann, item.id).length);
    const mine = seen(ann, item.id)[0];
    assert.equal(mine.spill, true);
    assert.equal(mine.mine, true);
    assert.equal(mine.shared, false, 'no one else may take it yet');
    assert.ok(Math.abs(mine.ttl - (GROUND.spillPrivateMs + GROUND.spillPublicMs)) < 2000);
    srv.world.ground.showAll();
    await new Promise((r) => setTimeout(r, 150));
    assert.equal(seen(bea, item.id).length, 0, 'the other hunter is not shown it');
    skip(2000, ann, bea);
    const early = await bea.ask('ground_take', { ground_id: item.id });
    assert.equal(early.ok, false);
    assert.equal(early.code, 'ground_not_yours');

    // Five minutes on, every hunter nearby is shown it and may take it.
    skip(GROUND.spillPrivateMs, ann, bea);
    srv.world.ground.showAll();
    await waitUntil(() => seen(bea, item.id).length);
    const theirs = seen(bea, item.id)[0];
    assert.equal(theirs.mine, false);
    assert.equal(theirs.shared, true);
    assert.equal(theirs.item, 'birch_logs');
    for (const k of ['x', 'y', 'z', 'qty', 'kind']) assert.deepEqual(theirs[k], mine[k], `both are told the same ${k}`);
    assert.ok(Math.abs(theirs.ttl - GROUND.spillPublicMs) < 4000);

    // Ten minutes after it fell, it is gone from every screen.
    skip(GROUND.spillPublicMs, ann, bea);
    srv.world.ground.tick(now());
    assert.equal(srv.world.ground.items.size, 0);
    await waitUntil(() => ann.msgs.some((m) => m.type === 'ground_gone' && m.id === item.id) && bea.msgs.some((m) => m.type === 'ground_gone' && m.id === item.id));
  } finally {
    ann.ws.close();
    bea.ws.close();
    await srv.close();
  }
});

test('the finder picks their spill up once there is room, and is paid the whole stack once; spills on one spot stack up', async () => {
  const srv = await world();
  const ann = await join(srv, 'ann', 72);
  try {
    await chop(srv, ann, 'tree_spill_a', { birch_logs: 0 }, 'a');
    await chop(srv, ann, 'tree_spill_b', { birch_logs: 0 }, 'b');
    assert.equal(srv.world.ground.items.size, 1, 'the second log lands on the first');
    const [item] = [...srv.world.ground.items.values()];
    assert.equal(item.qty, 2);
    await waitUntil(() => seen(ann, item.id).some((m) => m.qty === 2));
    const got = await ann.ask('ground_take', { ground_id: item.id });
    assert.equal(got.ok, true);
    assert.equal((await goods(srv, ann)).birch_logs, 2, 'both logs reach the record');
    await waitUntil(() => ann.msgs.some((m) => m.type === 'ground_taken' && m.id === item.id && m.qty === 2));
    const again = await ann.ask('ground_take', { ground_id: item.id });
    assert.equal(again.ok, false);
    assert.equal((await goods(srv, ann)).birch_logs, 2);
  } finally {
    ann.ws.close();
    await srv.close();
  }
});

test('room in the bag, or an older page that does not say, sends the log to the bag as before', async () => {
  const srv = await world();
  const ann = await join(srv, 'ann', 72);
  try {
    await chop(srv, ann, 'tree_spill_a', { birch_logs: 5 }, 'room');
    await chop(srv, ann, 'tree_spill_b', undefined, 'old');
    assert.equal(srv.world.ground.items.size, 0);
    assert.equal((await goods(srv, ann)).birch_logs, 2);
    await waitUntil(() => ann.msgs.filter((m) => m.type === 'reward_update' && m.id === 'birch_logs' && m.amount === 1).length === 2);
    assert.equal(results(ann, 'room').spilled, undefined);
  } finally {
    ann.ws.close();
    await srv.close();
  }
});

test('when too much of the hunter\'s already lies about, the log goes to the record instead of being lost', async () => {
  const srv = await world();
  const ann = await join(srv, 'ann', 72);
  try {
    const owner = srv.world.ground.ownerKey(ann.session);
    for (let i = 0; i < GROUND.perHunter; i++) {
      srv.world.ground.items.set(`full${i}`, { id: `full${i}`, owner, kind: 'good', item: 'bones', qty: 1, x: 0, y: 0, z: 0, zone: 'Oakhollow', at: now(), expiresAt: now() + 60_000 });
    }
    await chop(srv, ann, 'tree_spill_a', { birch_logs: 0 }, 'capped');
    assert.equal(srv.world.ground.items.size, GROUND.perHunter, 'nothing more was laid down');
    assert.equal((await goods(srv, ann)).birch_logs, 1);
    assert.equal(results(ann, 'capped')?.spilled, undefined);
  } finally {
    ann.ws.close();
    await srv.close();
  }
});
