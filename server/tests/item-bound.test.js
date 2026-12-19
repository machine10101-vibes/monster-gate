import assert from 'node:assert/strict';
import { test } from 'node:test';
import { encode } from '../protocol.js';
import { MARKET, tradeable } from '../../src/data/market.js';
import { clearStatOverrides } from '../../src/data/statOverrides.js';
import { ANN, BEA, collect, hello, open, startWorld, waitUntil } from './lib/helpers.js';

/**
 * The guild master's Bound or tradeable sheet (admin Balance page) on World 1: an item they bind can no longer be
 * traded or listed, and one they make tradeable (a mount) can.
 */
async function pair() {
  const srv = await startWorld();
  await srv.persist.createCharacter(ANN, 'Ann', { state: { gold: 100, goods: { copper_ore: 10 }, materials: {}, crafted: { knife: true, budgehelm: true, horsemount: true }, mounts: { owned: ['horse'], active: null, gear: true } } });
  await srv.persist.createCharacter(BEA, 'Bea', { state: { gold: 500, goods: {}, materials: {}, crafted: { knife: true } } });
  const a = await open(srv.url);
  const b = await open(srv.url);
  const am = [];
  const bm = [];
  collect(a, am);
  collect(b, bm);
  const wa = await hello(a, 'ann', { name: 'Ann' });
  const wb = await hello(b, 'bea', { name: 'Bea' });
  let n = 0;
  const ask = async (ws, box, type, body = {}) => {
    const request_id = `r${++n}`;
    ws.send(encode(type, { ...body, request_id }));
    await waitUntil(() => box.some((m) => m.type === 'market_result' && m.request_id === request_id), 3000);
    return box.find((m) => m.type === 'market_result' && m.request_id === request_id);
  };
  const place = (userId, at) => Object.assign(srv.world.byUser.get(userId), at);
  const setBound = async (version, bound) => {
    srv.world.persist.adapter.statOverrides = { version, data: { bound } };
    assert.equal(await srv.world.syncStatOverrides(), true);
  };
  return { srv, a, b, am, bm, ask, place, setBound, idA: wa.you.id, idB: wb.you.id, close: async () => { a.close(); b.close(); await srv.close(); clearStatOverrides(); } };
}

const AT = { x: MARKET.plaza.x, z: MARKET.plaza.z };
const last = (box, type) => [...box].reverse().find((m) => m.type === type);

test('World 1 follows the bound list: a bound helm cannot be listed, bought or traded, a tradeable mount can', async () => {
  const t = await pair();
  try {
    t.place(ANN, AT);
    t.place(BEA, AT);
    // Listed while it was tradeable, then bound: the listing can no longer be bought.
    const listed = await t.ask(t.a, t.am, 'market_list', { kind: 'gear', itemId: 'budgehelm', qty: 1, price: 50 });
    assert.equal(listed.ok, true, listed.code);
    await t.setBound(2, { gear: { budgehelm: true } });
    assert.equal(tradeable('gear', 'budgehelm'), null);
    const found = await t.ask(t.b, t.bm, 'market_search', {});
    const row = found.listings.find((l) => l.itemId === 'budgehelm');
    assert.equal(row.bound, true, 'the listing says it is bound now');
    assert.equal(row.name, 'Budgescale Helm', 'and still has its name');
    const buy = await t.ask(t.b, t.bm, 'market_buy', { listingId: row.id });
    assert.deepEqual([buy.ok, buy.code], [false, 'market_bound']);
    const back = await t.ask(t.a, t.am, 'market_cancel', { listingId: row.id });
    assert.equal(back.ok, true, 'the seller takes it back');
    assert.equal((await t.srv.persist.loadCharacter(ANN)).state.crafted.budgehelm, true);
    const again = await t.ask(t.a, t.am, 'market_list', { kind: 'gear', itemId: 'budgehelm', qty: 1, price: 50 });
    assert.deepEqual([again.ok, again.code], [false, 'market_item'], 'a bound piece cannot be listed');
    // Goods follow the list too.
    await t.setBound(3, { gear: { budgehelm: true }, good: { copper_ore: true } });
    const ore = await t.ask(t.a, t.am, 'market_list', { kind: 'good', itemId: 'copper_ore', qty: 2, price: 10 });
    assert.deepEqual([ore.ok, ore.code], [false, 'market_item']);

    // A trade offer drops the bound helm; the mount, made tradeable, goes through.
    await t.setBound(4, { gear: { budgehelm: true, horsemount: false } });
    t.a.send(encode('trade_request', { target_id: t.idB }));
    await waitUntil(() => t.bm.some((m) => m.type === 'trade_request'));
    t.b.send(encode('trade_respond', { from_id: t.idA, accept: true }));
    await waitUntil(() => t.am.some((m) => m.type === 'trade_open'));
    const id = last(t.am, 'trade_open').trade_id;
    t.a.send(encode('trade_offer', { trade_id: id, free: 20, offer: { gold: 0, items: [{ kind: 'gear', id: 'budgehelm', qty: 1 }, { kind: 'gear', id: 'horsemount', qty: 1 }] } }));
    await waitUntil(() => last(t.bm, 'trade_state')?.theirs?.items?.length >= 1);
    assert.deepEqual(last(t.bm, 'trade_state').theirs.items.map((it) => it.id), ['horsemount'], 'only the tradeable mount is offered');
    for (const stage of [1, 2]) {
      t.a.send(encode('trade_accept', { trade_id: id, stage }));
      t.b.send(encode('trade_accept', { trade_id: id, stage }));
      if (stage === 1) await waitUntil(() => last(t.am, 'trade_state')?.stage === 2 && last(t.bm, 'trade_state')?.stage === 2);
    }
    await waitUntil(() => t.am.some((m) => m.type === 'trade_done') && t.bm.some((m) => m.type === 'trade_done'));
    const ann = (await t.srv.persist.loadCharacter(ANN)).state;
    const bea = (await t.srv.persist.loadCharacter(BEA)).state;
    assert.equal(ann.crafted.horsemount, undefined, 'the horse left Ann');
    assert.equal(bea.crafted.horsemount, true, 'and is Bea\'s');
    assert.equal(ann.crafted.budgehelm, true, 'the bound helm stayed');

    // With the list cleared, the game's own rule is back: mounts bound, the helm tradeable.
    await t.setBound(5, {});
    assert.equal(tradeable('gear', 'horsemount'), null);
    assert.ok(tradeable('gear', 'budgehelm'));
  } finally {
    await t.close();
  }
});
