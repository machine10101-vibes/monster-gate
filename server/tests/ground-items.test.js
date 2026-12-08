import assert from 'node:assert/strict';
import { test } from 'node:test';
import { startWorld, open, collect, hello, waitUntil } from './lib/helpers.js';
import { encode } from '../protocol.js';

let clockShift = 0;
const now = () => Date.now() + clockShift;

async function hunters(names = ['ann', 'bea']) {
  clockShift = 0;
  const srv = await startWorld({ now });
  const out = { srv };
  for (const n of names) out[n] = await join(srv, n);
  return out;
}

async function join(srv, token) {
  const ws = await open(srv.url);
  const msgs = [];
  collect(ws, msgs);
  const w = await hello(ws, token, { name: token[0].toUpperCase() + token.slice(1) });
  const id = w.you?.id;
  const session = srv.world.players.get(id);
  let seq = 0;
  const ask = async (type, body) => {
    const request_id = `${token}_${++seq}`;
    ws.send(encode(type, { ...body, request_id }));
    await waitUntil(() => msgs.some((m) => m.type === 'social_result' && m.request_id === request_id), 3000);
    return msgs.find((m) => m.type === 'social_result' && m.request_id === request_id);
  };
  return { ws, msgs, id, session, record: () => session.charId || session.userId, ask };
}

const stateOf = async (srv, h) => (await srv.persist.loadCharacter(h.record())).state;
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
const give = (srv, h, kind, id, amount, tag) => srv.persist.grantOnce({ rewardId: `test:${tag}:${h.id}`, userId: h.record(), kind, id, amount });

test('a defeated hunter cannot pick a stack up', async () => {
  const { srv, ann } = await hunters();
  try {
    await give(srv, ann, 'good', 'bones', 2, 'down');
    const r = await ann.ask('ground_drop', { kind: 'good', item: 'bones', qty: 1 });
    assert.equal(r.ok, true);
    ann.session.hp = 0;
    const got = await ann.ask('ground_take', { ground_id: r.ground_id });
    assert.equal(got.ok, false);
    assert.equal(got.code, 'ground_dead');
    assert.equal(srv.world.ground.items.has(r.ground_id), true);
    ann.ws.close();
  } finally {
    await srv.close();
  }
});

test('a stack dropped from the bag leaves the record, lies on every screen nearby, and one other hunter takes it', async () => {
  const { srv, ann, bea } = await hunters();
  try {
    await give(srv, ann, 'good', 'bones', 5, 'bones');
    const r = await ann.ask('ground_drop', { kind: 'good', item: 'bones', qty: 3 });
    assert.equal(r.ok, true);
    assert.equal(r.shared, true, 'the record held it, so anyone may take it');
    assert.equal((await stateOf(srv, ann)).goods.bones, 2, 'it left the record as it was dropped');
    await waitUntil(() => ann.msgs.some((m) => m.type === 'ground_item') && bea.msgs.some((m) => m.type === 'ground_item'));
    const seenA = ann.msgs.find((m) => m.type === 'ground_item');
    const seenB = bea.msgs.find((m) => m.type === 'ground_item');
    assert.equal(seenA.id, r.ground_id);
    for (const k of ['id', 'kind', 'item', 'qty', 'x', 'y', 'z', 'fx', 'fz', 'shared']) assert.deepEqual(seenB[k], seenA[k], `both screens are told the same ${k}`);
    assert.equal(seenA.mine, true);
    assert.equal(seenB.mine, false);
    // It sits a moment before anyone else can have it.
    const early = await bea.ask('ground_take', { ground_id: r.ground_id });
    assert.equal(early.code, 'ground_wait');
    clockShift += 1600;
    const got = await bea.ask('ground_take', { ground_id: r.ground_id });
    assert.equal(got.ok, true);
    assert.equal((await stateOf(srv, bea)).goods.bones, 3, 'paid into the taker\'s record');
    assert.equal((await stateOf(srv, ann)).goods.bones, 2, 'not back into the dropper\'s');
    await waitUntil(() => bea.msgs.some((m) => m.type === 'ground_taken') && ann.msgs.some((m) => m.type === 'ground_gone'));
    assert.deepEqual(bea.msgs.find((m) => m.type === 'ground_taken'), { v: bea.msgs.find((m) => m.type === 'ground_taken').v, type: 'ground_taken', id: r.ground_id, kind: 'good', item: 'bones', qty: 3 });
    assert.equal(ann.msgs.find((m) => m.type === 'ground_gone').taker, bea.id, 'the dropper sees who took it');
    const again = await ann.ask('ground_take', { ground_id: r.ground_id });
    assert.equal(again.code, 'ground_gone', 'taken once only');
    ann.ws.close();
    bea.ws.close();
  } finally {
    await srv.close();
  }
});

test('two hunters reaching for the same stack: exactly one gets it', async () => {
  const { srv, ann, bea } = await hunters();
  try {
    await give(srv, ann, 'material', 'budgescale', 4, 'gel');
    const r = await ann.ask('ground_drop', { kind: 'material', item: 'budgescale', qty: 4 });
    assert.equal(r.shared, true);
    clockShift += 1600;
    const [x, y] = await Promise.all([ann.ask('ground_take', { ground_id: r.ground_id }), bea.ask('ground_take', { ground_id: r.ground_id })]);
    assert.equal([x, y].filter((t) => t.ok).length, 1, 'one taker');
    await pause(50);
    const a = (await stateOf(srv, ann)).materials?.budgescale || 0;
    const b = (await stateOf(srv, bea)).materials?.budgescale || 0;
    assert.equal(a + b, 4, 'four in the world, never eight');
    ann.ws.close();
    bea.ws.close();
  } finally {
    await srv.close();
  }
});

test('what World 1 cannot vouch for is shown to all but only its dropper can pick it up, and nothing is minted', async () => {
  const { srv, ann, bea } = await hunters();
  try {
    await give(srv, ann, 'good', 'bones', 2, 'bones');
    // More than the record holds: the record gives what it has, the stack is the dropper's alone.
    const r = await ann.ask('ground_drop', { kind: 'good', item: 'bones', qty: 10 });
    assert.equal(r.ok, true);
    assert.equal(r.shared, false);
    assert.equal((await stateOf(srv, ann)).goods?.bones || 0, 0);
    await waitUntil(() => bea.msgs.some((m) => m.type === 'ground_item' && m.id === r.ground_id));
    clockShift += 1600;
    const no = await bea.ask('ground_take', { ground_id: r.ground_id });
    assert.equal(no.code, 'ground_not_yours');
    assert.equal((await stateOf(srv, bea)).goods?.bones || 0, 0);
    const back = await ann.ask('ground_take', { ground_id: r.ground_id });
    assert.equal(back.ok, true);
    assert.equal((await stateOf(srv, ann)).goods.bones, 2, 'what the record gave up comes back, and no more');
    // A potion: World 1 keeps no count of it at all.
    const p = await ann.ask('ground_drop', { kind: 'held', item: 'potion', qty: 2 });
    assert.equal(p.ok, true);
    assert.equal(p.shared, false);
    clockShift += 1600;
    assert.equal((await bea.ask('ground_take', { ground_id: p.ground_id })).code, 'ground_not_yours');
    // Nonsense is refused.
    assert.equal((await ann.ask('ground_drop', { kind: 'good', item: 'dragon_crown', qty: 1 })).code, 'ground_invalid');
    assert.equal((await ann.ask('ground_drop', { kind: 'gold', item: 'gold', qty: 100 })).code, 'ground_invalid');
    ann.ws.close();
    bea.ws.close();
  } finally {
    await srv.close();
  }
});

test('gear changes hands whole; a hunter who walks up later sees what lies there; stacks crumble away', async () => {
  const { srv, ann, bea } = await hunters();
  try {
    await give(srv, ann, 'gear', 'demonsword', 1, 'sword');
    const r = await ann.ask('ground_drop', { kind: 'gear', item: 'demonsword', qty: 5 });
    assert.equal(r.shared, true);
    assert.notEqual((await stateOf(srv, ann)).crafted?.demonsword, true, 'the sword left the dropper');
    const cal = await join(srv, 'cal');
    await waitUntil(() => cal.msgs.some((m) => m.type === 'ground_item' && m.id === r.ground_id));
    const late = cal.msgs.find((m) => m.type === 'ground_item' && m.id === r.ground_id);
    assert.equal(late.qty, 1);
    assert.ok(late.age >= 0);
    clockShift += 1600;
    assert.equal((await bea.ask('ground_take', { ground_id: r.ground_id })).ok, true);
    assert.equal((await stateOf(srv, bea)).crafted.demonsword, true);
    // A stack left lying crumbles away for everyone.
    await give(srv, ann, 'good', 'bones', 1, 'bones');
    const left = await ann.ask('ground_drop', { kind: 'good', item: 'bones', qty: 1 });
    await waitUntil(() => cal.msgs.some((m) => m.type === 'ground_item' && m.id === left.ground_id));
    // Three minutes on (the world's idle timer would close the test sockets if the clock jumped).
    srv.world.ground.items.get(left.ground_id).expiresAt = now() - 1;
    await waitUntil(() => cal.msgs.some((m) => m.type === 'ground_gone' && m.id === left.ground_id) && bea.msgs.some((m) => m.type === 'ground_gone' && m.id === left.ground_id));
    assert.equal(srv.world.ground.items.size, 0);
    for (const h of [ann, bea, cal]) h.ws.close();
  } finally {
    await srv.close();
  }
});
