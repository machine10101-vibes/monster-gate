import assert from 'node:assert/strict';
import { test } from 'node:test';
import { encode } from '../protocol.js';
import { TREES } from '../../src/data/gathering.js';
import { collect, hello, open, startWorld, waitUntil } from './lib/helpers.js';

const pause = (ms) => new Promise((r) => setTimeout(r, ms));

async function two(extra = {}) {
  const srv = await startWorld(extra);
  const a = await open(srv.url);
  const b = await open(srv.url);
  const aMsgs = [];
  const bMsgs = [];
  collect(a, aMsgs);
  collect(b, bMsgs);
  const wa = await hello(a, 'ann', { name: 'Ann' });
  const wb = await hello(b, 'bea', { name: 'Bea' });
  return { srv, a, b, aMsgs, bMsgs, idA: wa.you?.id, idB: wb.you?.id };
}

const firesIn = (msgs) => msgs.flatMap((m) => (m.type === 'delta' ? m.entities?.fires?.upsert || [] : m.type === 'snapshot' ? m.entities?.fires || [] : []));
const fireGone = (msgs, id) => msgs.some((m) => m.type === 'delta' && (m.entities?.fires?.remove || []).includes(id));

test('a campfire one hunter lights is kept by World 1 for everyone nearby, late comers too, until it burns out', async () => {
  let clock = 50_000;
  const { srv, a, b, aMsgs, bMsgs, idB } = await two({ now: () => clock });
  try {
    const bea = srv.world.players.get(idB);
    const at = { x: bea.x + 1.1, y: bea.y, z: bea.z };
    b.send(encode('fire_light', { ...at, tree: 'oak', rot: 1.25 }));
    await waitUntil(() => firesIn(aMsgs).length > 0);
    const seen = firesIn(aMsgs)[0];
    assert.deepEqual([seen.tree, seen.x, seen.z, seen.rot], ['oak', at.x, at.z, 1.25], 'the same fire, logs the same way round');
    assert.ok(Math.abs(seen.life - TREES.oak.burn) < 0.5, 'with the time its wood burns');
    await waitUntil(() => firesIn(bMsgs).some((f) => f.id === seen.id));

    // Someone who arrives while it burns sees it, part burnt.
    clock += 10_000;
    const c = await open(srv.url);
    const cMsgs = [];
    collect(c, cMsgs);
    await hello(c, 'cal', { name: 'Cal' });
    await waitUntil(() => firesIn(cMsgs).some((f) => f.id === seen.id));
    const late = firesIn(cMsgs).find((f) => f.id === seen.id);
    assert.ok(Math.abs(late.age - 10) < 0.5 && Math.abs(late.life - (TREES.oak.burn - 10)) < 0.5, 'already ten seconds in');

    // Burnt out: gone from every screen.
    clock += TREES.oak.burn * 1000;
    await waitUntil(() => fireGone(aMsgs, seen.id) && fireGone(bMsgs, seen.id) && fireGone(cMsgs, seen.id), 3000);
    assert.equal(srv.world.fires.length, 0);
    c.close();
  } finally {
    a.close();
    b.close();
    await srv.close();
  }
});

test('a fire is refused away from the lighter, of unknown wood, too often, or past six at once', async () => {
  let clock = 80_000;
  const { srv, a, b, idB } = await two({ now: () => clock });
  try {
    const bea = srv.world.players.get(idB);
    b.send(encode('fire_light', { x: bea.x + 30, y: bea.y, z: bea.z, tree: 'oak' }));
    b.send(encode('fire_light', { x: bea.x, y: bea.y, z: bea.z, tree: 'gold' }));
    b.send(encode('fire_light', { x: 'a', y: bea.y, z: bea.z, tree: 'oak' }));
    await pause(120);
    assert.equal(srv.world.fires.length, 0);
    b.send(encode('fire_light', { x: bea.x, y: bea.y, z: bea.z, tree: 'oak' }));
    b.send(encode('fire_light', { x: bea.x + 1, y: bea.y, z: bea.z, tree: 'oak' }));
    await pause(120);
    assert.equal(srv.world.fires.length, 1, 'one fire per gap');
    for (let i = 0; i < 8; i++) {
      clock += 1000;
      b.send(encode('fire_light', { x: bea.x + i * 0.4, y: bea.y, z: bea.z, tree: 'birch' }));
      await pause(30);
    }
    await pause(80);
    assert.equal(srv.world.fires.length, 6, 'at most six of one hunter\'s fires burn at once');
  } finally {
    a.close();
    b.close();
    await srv.close();
  }
});

test('a level-up and a fish off the fire are shown to nearby hunters; anything else is dropped', async () => {
  const { srv, a, b, aMsgs, bMsgs, idB } = await two();
  try {
    b.send(encode('gather_fx', { k: 'lvl', id: 'fishing' }));
    b.send(encode('gather_fx', { k: 'lvl', id: 'flying' }));
    b.send(encode('gather_fx', { k: 'cook', id: 'cooked_shrimp', b: 0 }));
    b.send(encode('gather_fx', { k: 'boom', id: 'fishing' }));
    await waitUntil(() => aMsgs.filter((m) => m.type === 'gather_fx').length >= 2);
    await pause(80);
    const got = aMsgs.filter((m) => m.type === 'gather_fx').map((m) => [m.caster_id, m.k, m.id]);
    assert.deepEqual(got, [[idB, 'lvl', 'fishing'], [idB, 'cook', 'cooked_shrimp']]);
    assert.ok(!bMsgs.some((m) => m.type === 'gather_fx'), 'not echoed to the hunter');
  } finally {
    a.close();
    b.close();
    await srv.close();
  }
});

test('a shared node gathered is told to the gatherer and everyone nearby, with what came out of it', async () => {
  const { srv, a, b, aMsgs, bMsgs, idA, idB } = await two();
  try {
    const tree = srv.world.byNode.get('tree_birch_0');
    Object.assign(srv.world.players.get(idA), { x: tree.x, z: tree.z });
    Object.assign(srv.world.players.get(idB), { x: tree.x + 3, z: tree.z });
    a.send(encode('gather', { node_id: tree.id, request_id: 'w1' }));
    await waitUntil(() => aMsgs.some((m) => m.type === 'gathered') && bMsgs.some((m) => m.type === 'gathered'));
    for (const msgs of [aMsgs, bMsgs]) {
      const g = msgs.find((m) => m.type === 'gathered');
      assert.deepEqual([g.caster_id, g.node_id, g.kind, g.node_type, g.id], [idA, tree.id, 'chop', 'birch', 'birch_logs']);
    }
  } finally {
    a.close();
    b.close();
    await srv.close();
  }
});
