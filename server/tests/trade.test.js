import assert from 'node:assert/strict';
import { test } from 'node:test';
import { encode } from '../protocol.js';
import { ANN, BEA, collect, hello, open, startWorld, waitUntil } from './lib/helpers.js';

async function pair({ annState, beaState } = {}) {
  const srv = await startWorld();
  await srv.persist.createCharacter(ANN, 'Ann', { state: annState || { gold: 1000, goods: { copper_ore: 10 }, materials: { budgescale: 4 }, crafted: { knife: true, budgehelm: true } } });
  await srv.persist.createCharacter(BEA, 'Bea', { state: beaState || { gold: 50, goods: { iron_ore: 3 }, materials: {}, crafted: { knife: true } } });
  const a = await open(srv.url);
  const b = await open(srv.url);
  const am = [];
  const bm = [];
  collect(a, am);
  collect(b, bm);
  const wa = await hello(a, 'ann', { name: 'Ann' });
  const wb = await hello(b, 'bea', { name: 'Bea' });
  const last = (box, type) => [...box].reverse().find((m) => m.type === type);
  return { srv, a, b, am, bm, idA: wa.you.id, idB: wb.you.id, last, close: async () => { a.close(); b.close(); await srv.close(); } };
}

async function openTrade(t) {
  const before = t.am.filter((m) => m.type === 'trade_open').length;
  const reqs = t.bm.filter((m) => m.type === 'trade_request').length;
  t.a.send(encode('trade_request', { target_id: t.idB }));
  await waitUntil(() => t.bm.filter((m) => m.type === 'trade_request').length > reqs);
  t.b.send(encode('trade_respond', { from_id: t.idA, accept: true }));
  await waitUntil(() => t.am.filter((m) => m.type === 'trade_open').length > before);
  return t.last(t.am, 'trade_open').trade_id;
}

const state = (box, id) => box.filter((m) => m.type === 'trade_state').pop();

test('two hunters trade items and gold both ways in one swap, after two accepts each', async () => {
  const t = await pair();
  try {
    const id = await openTrade(t);
    t.a.send(encode('trade_offer', { trade_id: id, free: 20, offer: { gold: 100, items: [{ kind: 'good', id: 'copper_ore', qty: 6 }, { kind: 'material', id: 'budgescale', qty: 2 }, { kind: 'gear', id: 'budgehelm', qty: 1 }] } }));
    t.b.send(encode('trade_offer', { trade_id: id, free: 20, offer: { gold: 0, items: [{ kind: 'good', id: 'iron_ore', qty: 3 }] } }));
    await waitUntil(() => state(t.am)?.theirs?.items?.length === 1 && state(t.bm)?.theirs?.items?.length === 3);
    // First screen accepts.
    t.a.send(encode('trade_accept', { trade_id: id, stage: 1 }));
    t.b.send(encode('trade_accept', { trade_id: id, stage: 1 }));
    await waitUntil(() => state(t.am)?.stage === 2 && state(t.bm)?.stage === 2);
    assert.equal(state(t.am).mine.accepted, false, 'acceptances reset for the confirm screen');
    // Nothing has moved yet.
    assert.equal((await t.srv.persist.loadCharacter(ANN)).state.gold, 1000);
    t.a.send(encode('trade_accept', { trade_id: id, stage: 2 }));
    t.b.send(encode('trade_accept', { trade_id: id, stage: 2 }));
    await waitUntil(() => t.am.some((m) => m.type === 'trade_done') && t.bm.some((m) => m.type === 'trade_done'));
    const ann = (await t.srv.persist.loadCharacter(ANN)).state;
    const bea = (await t.srv.persist.loadCharacter(BEA)).state;
    assert.equal(ann.gold, 900);
    assert.equal(bea.gold, 150);
    assert.equal(ann.goods.copper_ore, 4);
    assert.equal(bea.goods.copper_ore, 6);
    assert.equal(ann.goods.iron_ore, 3);
    assert.equal(bea.goods.iron_ore || 0, 0);
    assert.equal(bea.materials.budgescale, 2);
    assert.equal(ann.crafted.budgehelm, undefined, 'the helm left Ann');
    assert.equal(bea.crafted.budgehelm, true, 'and arrived with Bea');
    assert.equal(t.last(t.am, 'trade_done').got.items[0].id, 'iron_ore');
  } finally {
    await t.close();
  }
});

test('a hunter cannot offer what World 1 says they do not hold, and a change clears the accepts', async () => {
  const t = await pair();
  try {
    const id = await openTrade(t);
    t.a.send(encode('trade_offer', { trade_id: id, free: 20, offer: { gold: 99999, items: [] } }));
    await waitUntil(() => t.am.some((m) => m.type === 'trade_error' && m.code === 'trade_gold'));
    t.a.send(encode('trade_offer', { trade_id: id, free: 20, offer: { gold: 0, items: [{ kind: 'good', id: 'copper_ore', qty: 500 }] } }));
    await waitUntil(() => t.am.filter((m) => m.type === 'trade_error' && m.code === 'trade_not_owned').length >= 1);
    t.a.send(encode('trade_offer', { trade_id: id, free: 20, offer: { gold: 10, items: [] } }));
    await waitUntil(() => state(t.bm)?.theirs?.gold === 10);
    t.a.send(encode('trade_accept', { trade_id: id, stage: 1 }));
    await waitUntil(() => state(t.bm)?.theirs?.accepted === true);
    t.b.send(encode('trade_offer', { trade_id: id, free: 20, offer: { gold: 5, items: [] } }));
    await waitUntil(() => state(t.am)?.theirs?.gold === 5);
    assert.equal(state(t.am).mine.accepted, false, 'changing an offer clears the acceptances');
    assert.equal((await t.srv.persist.loadCharacter(ANN)).state.gold, 1000, 'nothing moved');
  } finally {
    await t.close();
  }
});

test('a trade is refused from far away, declined, cancelled, and cancelled when someone leaves', async () => {
  const t = await pair();
  try {
    t.srv.world.byUser.get(BEA).x += 80;
    t.a.send(encode('trade_request', { target_id: t.idB }));
    await waitUntil(() => t.am.some((m) => m.type === 'trade_error' && m.code === 'trade_far'));
    t.srv.world.byUser.get(BEA).x = t.srv.world.byUser.get(ANN).x;
    t.srv.world.byUser.get(BEA).z = t.srv.world.byUser.get(ANN).z;
    t.a.send(encode('trade_request', { target_id: t.idB }));
    await waitUntil(() => t.bm.some((m) => m.type === 'trade_request'));
    t.b.send(encode('trade_respond', { from_id: t.idA, accept: false }));
    await waitUntil(() => t.am.some((m) => m.type === 'trade_cancel' && m.reason === 'trade_declined'));
    const id = await openTrade(t);
    t.b.send(encode('trade_cancel', { trade_id: id }));
    await waitUntil(() => t.am.some((m) => m.type === 'trade_cancel' && m.reason === 'trade_left'));
    const id2 = await openTrade(t);
    assert.notEqual(id, id2);
    t.b.close();
    await waitUntil(() => t.am.filter((m) => m.type === 'trade_cancel' && m.reason === 'trade_left').length >= 2);
  } finally {
    await t.srv.close();
  }
});

test('hunters who drift apart mid-trade have the trade cancelled', async () => {
  const t = await pair();
  try {
    await openTrade(t);
    t.srv.world.byUser.get(BEA).x += 100;
    await waitUntil(() => t.am.some((m) => m.type === 'trade_cancel' && m.reason === 'trade_away'), 3000);
  } finally {
    await t.close();
  }
});

test('if the swap cannot finish nothing changes hands', async () => {
  // Bea's ore stack is full, so Ann's ore cannot land: the whole swap, gold too, is called off.
  const t = await pair({ beaState: { gold: 50, goods: { copper_ore: 99_999 }, materials: {}, crafted: { knife: true } } });
  try {
    const id = await openTrade(t);
    t.a.send(encode('trade_offer', { trade_id: id, free: 20, offer: { gold: 500, items: [{ kind: 'good', id: 'copper_ore', qty: 5 }] } }));
    await waitUntil(() => state(t.bm)?.theirs?.gold === 500);
    t.a.send(encode('trade_accept', { trade_id: id, stage: 1 }));
    t.b.send(encode('trade_accept', { trade_id: id, stage: 1 }));
    await waitUntil(() => state(t.am)?.stage === 2);
    t.a.send(encode('trade_accept', { trade_id: id, stage: 2 }));
    t.b.send(encode('trade_accept', { trade_id: id, stage: 2 }));
    await waitUntil(() => t.am.some((m) => m.type === 'trade_cancel' && m.reason === 'trade_full'));
    const ann = (await t.srv.persist.loadCharacter(ANN)).state;
    const bea = (await t.srv.persist.loadCharacter(BEA)).state;
    assert.equal(ann.gold, 1000);
    assert.equal(ann.goods.copper_ore, 10);
    assert.equal(bea.gold, 50);
    assert.equal(bea.goods.copper_ore, 99_999);
  } finally {
    await t.close();
  }
});

test('a defeated hunter cannot open a trade, and fainting ends one', async () => {
  const t = await pair();
  try {
    const ann = t.srv.world.players.get(t.idA);
    ann.hp = 0;
    t.a.send(encode('trade_request', { target_id: t.idB }));
    await waitUntil(() => t.am.some((m) => m.type === 'trade_error' && m.code === 'trade_dead'));
    ann.hp = 20;
    const id = await openTrade(t);
    ann.hp = 0;
    t.srv.world.tick();
    await waitUntil(() => t.am.some((m) => m.type === 'trade_cancel' && m.reason === 'trade_dead')
      && t.bm.some((m) => m.type === 'trade_cancel' && m.reason === 'trade_dead'));
    assert.equal(t.srv.world.trade.trades.has(id), false);
  } finally {
    await t.close();
  }
});

test('a purse has no ceiling: gold past the old 1,000,000 limit trades in full', async () => {
  const t = await pair({ annState: { gold: 3_000_000, goods: {}, materials: {}, crafted: { knife: true } },
    beaState: { gold: 900_000, goods: {}, materials: {}, crafted: { knife: true } } });
  try {
    const id = await openTrade(t);
    t.a.send(encode('trade_offer', { trade_id: id, free: 20, offer: { gold: 2_500_000, items: [] } }));
    await waitUntil(() => state(t.bm)?.theirs?.gold === 2_500_000);
    t.a.send(encode('trade_accept', { trade_id: id, stage: 1 }));
    t.b.send(encode('trade_accept', { trade_id: id, stage: 1 }));
    await waitUntil(() => state(t.am)?.stage === 2);
    t.a.send(encode('trade_accept', { trade_id: id, stage: 2 }));
    t.b.send(encode('trade_accept', { trade_id: id, stage: 2 }));
    await waitUntil(() => t.am.some((m) => m.type === 'trade_done'));
    assert.equal((await t.srv.persist.loadCharacter(ANN)).state.gold, 500_000);
    assert.equal((await t.srv.persist.loadCharacter(BEA)).state.gold, 3_400_000);
  } finally {
    await t.close();
  }
});
