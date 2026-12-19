import assert from 'node:assert/strict';
import { test } from 'node:test';
import { encode } from '../protocol.js';
import { MARKET } from '../../src/data/market.js';
import { cleanOffer, offerForStore } from '../../src/data/trade.js';
import { ANN, BEA, collect, hello, open, startWorld, waitUntil } from './lib/helpers.js';

/** Belt potions on World 1: listed, bought, cancelled back and traded like any other item not bound to its hunter. */
test('World 1 lists, sells, returns and trades belt potions, never past a full belt', async () => {
  const srv = await startWorld();
  await srv.persist.createCharacter(ANN, 'Ann', { state: { gold: 0, stock: { potion: 10, manapotion: 2 }, crafted: { knife: true } } });
  await srv.persist.createCharacter(BEA, 'Bea', { state: { gold: 500, stock: { potion: 97 }, crafted: { knife: true } } });
  const a = await open(srv.url);
  const b = await open(srv.url);
  const am = [];
  const bm = [];
  collect(a, am);
  collect(b, bm);
  try {
    await hello(a, 'ann', { name: 'Ann' });
    await hello(b, 'bea', { name: 'Bea' });
    for (const id of [ANN, BEA]) Object.assign(srv.world.byUser.get(id), { x: MARKET.plaza.x, z: MARKET.plaza.z });
    let n = 0;
    const ask = async (ws, box, type, body = {}) => {
      const request_id = `p${++n}`;
      ws.send(encode(type, { ...body, request_id }));
      await waitUntil(() => box.some((m) => m.type === 'market_result' && m.request_id === request_id), 3000);
      return box.find((m) => m.type === 'market_result' && m.request_id === request_id);
    };
    const stockOf = async (id) => (await srv.persist.loadCharacter(id)).state.stock;

    const mine = await ask(a, am, 'market_mine');
    assert.deepEqual(mine.vault.stock, { potion: 10, manapotion: 2 }, 'the vault shows the belt');
    const tooMany = await ask(a, am, 'market_list', { kind: 'stock', itemId: 'potion', qty: 100, price: 50 });
    assert.equal(tooMany.ok, false);
    const listed = await ask(a, am, 'market_list', { kind: 'stock', itemId: 'potion', qty: 4, price: 40 });
    assert.equal(listed.ok, true, listed.code);
    assert.deepEqual(await stockOf(ANN), { potion: 6, manapotion: 2 }, 'the lot left the seller\'s belt');

    const found = await ask(b, bm, 'market_search', { category: 'potion' });
    const row = found.listings.find((l) => l.kind === 'stock' && l.itemId === 'potion');
    assert.equal(row.name, 'Small Health Potion');
    const full = await ask(b, bm, 'market_buy', { listingId: row.id, purchase: 'lot', expectedQty: 4, expectedPrice: 40 });
    assert.deepEqual([full.ok, full.code], [false, 'market_full'], 'a belt at 97 cannot take 4 more');
    await srv.persist.saveCharacter(BEA, { ...(await srv.persist.loadCharacter(BEA)).state, stock: { potion: 1 } }, { immediate: true });
    const bought = await ask(b, bm, 'market_buy', { listingId: row.id, purchase: 'lot', expectedQty: 4, expectedPrice: 40 });
    assert.equal(bought.ok, true, bought.code);
    assert.equal((await stockOf(BEA)).potion, 5);

    const philter = await ask(a, am, 'market_list', { kind: 'stock', itemId: 'manapotion', qty: 2, price: 10 });
    assert.equal(philter.ok, true, philter.code);
    assert.equal((await stockOf(ANN)).manapotion, 0, 'an emptied belt slot stays at 0');
    const back = await ask(a, am, 'market_cancel', { listingId: philter.listingId });
    assert.equal(back.ok, true, back.code);
    assert.equal((await stockOf(ANN)).manapotion, 2);

    const store = srv.world.persist.market;
    await store.trade({ aId: ANN, bId: BEA, aOffer: offerForStore(cleanOffer({ items: [{ kind: 'stock', id: 'potion', qty: 3 }] })), bOffer: offerForStore(cleanOffer({ gold: 30 })) });
    assert.equal((await stockOf(ANN)).potion, 3);
    assert.equal((await stockOf(BEA)).potion, 8);
  } finally {
    a.close();
    b.close();
    await srv.close();
  }
});
