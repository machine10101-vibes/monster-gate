import test from 'node:test';
import assert from 'node:assert/strict';
import { MmoClient } from '../src/net/mmo.js';
import { marketMessage } from '../src/data/market.js';

function link() {
  const sent = [];
  const c = Object.create(MmoClient.prototype);
  Object.assign(c, {
    closed: false, fatal: false, replacedHold: false, authHold: false,
    ws: { readyState: 1, send: (frame) => sent.push(frame) }, you: { guest: false },
    pendingMarket: new Map(), marketSeq: 0,
  });
  return { c, sent };
}

test('an Exchange request whose socket drops resolves as unknown, not as a refusal', async () => {
  const { c, sent } = link();
  const buy = c.marketRequest('market_buy', { listingId: 'L1' });
  const mine = c.marketRequest('market_mine');
  assert.equal(sent.length, 2);
  c.settleMarket();
  assert.deepEqual(await buy, { ok: false, code: 'market_unknown' });
  assert.deepEqual(await mine, { ok: false, code: 'market_unknown' });
  assert.equal(c.pendingMarket.size, 0);
  // The player is told to check before trying again, since World 1 may have made the trade.
  assert.match(marketMessage('market_unknown'), /Check My listings/);
});

test('settling twice or after an answer does not resolve a request again', async () => {
  const { c } = link();
  const p = c.marketRequest('market_collect');
  const [id, pending] = [...c.pendingMarket][0];
  clearTimeout(pending.timer);
  c.pendingMarket.delete(id);
  pending.resolve({ ok: true, gold: 10 });
  c.settleMarket();
  c.settleMarket();
  assert.deepEqual(await p, { ok: true, gold: 10 });
});

test('a request sent while World 1 is not signed in is refused at once as offline', async () => {
  const { c, sent } = link();
  c.you = { guest: true };
  assert.deepEqual(await c.marketRequest('market_buy', {}), { ok: false, code: 'market_offline' });
  assert.equal(sent.length, 0);
});
GitHub API error 404: {"message":"Not Found","documentation_url":"https://docs.github.com/rest/repos/contents#get-repository-content","status":"404"}