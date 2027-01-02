/**
 * World 1 holds parties in memory, so a restart forgets them. Each game names its hunter's party in `hello`, and
 * hunters who name the same party and each other are put back in it (server/social.js reunite).
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { encode, readPartyClaim } from '../protocol.js';
import { REUNITE_MS } from '../social.js';
import { partyClaim } from '../../src/net/mmo.js';
import { ANN, BEA, CAL, collect, once, open, startWorld, waitUntil } from './lib/helpers.js';

const ID = { ann: `u_${ANN}`, bea: `u_${BEA}`, cal: `u_${CAL}` };
const latest = (msgs, type) => [...msgs].reverse().find((m) => m.type === type);
const partyOf = (who) => latest(who.msgs, 'party_state')?.party || null;
const ids = (who) => (partyOf(who)?.members || []).map((m) => m.id).sort();

function createClock(start = 1_000_000) {
  let t = start;
  return { now: () => t, advance(ms) { t += ms; return t; } };
}

/** A World 1 that has just started: it knows of no party. */
async function restarted(t) {
  const clock = createClock();
  const srv = await startWorld({ now: clock.now, tickMs: 60_000 });
  t.after(async () => { try { await srv.close(); } catch { /* already closed */ } });
  return { srv, clock };
}

/** Come back as a game does after the restart, naming the party it was in (or none). */
async function rejoin(srv, token, party = null) {
  const ws = await open(srv.url);
  const msgs = [];
  collect(ws, msgs);
  const welcome = once(ws, 'welcome');
  ws.send(encode('hello', { token, name: token[0].toUpperCase() + token.slice(1), resume: 'a-token-from-before-the-restart', ...(party ? { party } : {}) }));
  await welcome;
  await waitUntil(() => msgs.some((m) => m.type === 'party_state'));
  return { ws, msgs, id: ID[token] };
}

const OLD = { id: 'pty_7', leader: ID.bea, loot: 'need_greed', members: [ID.ann, ID.bea] };

test('two hunters who were in a party are put back in it after World 1 restarts', async (t) => {
  const { srv } = await restarted(t);
  const ann = await rejoin(srv, 'ann', OLD);
  assert.equal(partyOf(ann), null, 'nobody to be in it with yet');
  const bea = await rejoin(srv, 'bea', OLD);
  await waitUntil(() => partyOf(ann)?.members.length === 2);
  assert.deepEqual(ids(bea), [ID.ann, ID.bea].sort());
  assert.equal(partyOf(ann).leader, ID.bea, 'the leader they had');
  assert.equal(partyOf(ann).loot, 'need_greed', 'and the loot rule');
  assert.ok(partyOf(ann).members.every((m) => m.online));
});

test('a third comes back later and joins them; one who left since is not brought back', async (t) => {
  const { srv, clock } = await restarted(t);
  const three = { ...OLD, members: [ID.ann, ID.bea, ID.cal] };
  const ann = await rejoin(srv, 'ann', three);
  const bea = await rejoin(srv, 'bea', three);
  await waitUntil(() => partyOf(ann)?.members.length === 2);
  clock.advance(60_000);
  const cal = await rejoin(srv, 'cal', three);
  await waitUntil(() => partyOf(ann)?.members.length === 3);
  assert.deepEqual(ids(cal), [ID.ann, ID.bea, ID.cal].sort());
  assert.equal(partyOf(cal).leader, ID.bea);

  // Cal leaves, drops and comes back naming the old party once more (no real game would): they left it, so they stay out.
  cal.ws.send(encode('party_leave'));
  clock.advance(300);
  await waitUntil(() => partyOf(ann)?.members.length === 2);
  cal.ws.close();
  await waitUntil(() => !srv.world.players.has(ID.cal));
  const again = await rejoin(srv, 'cal', three);
  assert.equal(partyOf(again), null);
  assert.equal(partyOf(ann).members.length, 2);
});

test('nobody is put in a party their own game did not name', async (t) => {
  const { srv } = await restarted(t);
  const ann = await rejoin(srv, 'ann');
  const cal = await rejoin(srv, 'cal', { id: 'pty_7', leader: ID.cal, loot: 'round_robin', members: [ID.ann, ID.cal] });
  assert.equal(partyOf(cal), null);
  assert.equal(partyOf(ann), null);

  // Nor with somebody who names another party, or the same party without them in it.
  const bea = await rejoin(srv, 'bea', { id: 'pty_9', leader: ID.bea, loot: 'round_robin', members: [ID.bea, ID.cal] });
  assert.equal(partyOf(bea), null);
  bea.ws.close();
  await waitUntil(() => !srv.world.players.has(ID.bea));
  const other = await rejoin(srv, 'bea', { id: 'pty_7', leader: ID.bea, loot: 'round_robin', members: [ID.bea, ID.ann] });
  assert.equal(partyOf(other), null);
  assert.equal(srv.world.social.parties.parties.size, 0);
});

test('a hunter already in a party is left in it', async (t) => {
  const { srv, clock } = await restarted(t);
  const ann = await rejoin(srv, 'ann', OLD);
  const cal = await rejoin(srv, 'cal');
  ann.ws.send(encode('party_invite', { id: cal.id }));
  clock.advance(300);
  await waitUntil(() => latest(cal.msgs, 'party_invite'));
  cal.ws.send(encode('party_accept', { invite_id: latest(cal.msgs, 'party_invite').invite_id }));
  clock.advance(300);
  await waitUntil(() => partyOf(ann)?.members.length === 2);

  const bea = await rejoin(srv, 'bea', OLD);
  assert.equal(partyOf(bea), null, 'Ann has a new party; the old one is not put back over it');
  assert.deepEqual(ids(ann), [ID.ann, ID.cal].sort());
});

test('only in the first minutes after the start', async (t) => {
  const { srv, clock } = await restarted(t);
  const ann = await rejoin(srv, 'ann', OLD);
  clock.advance(REUNITE_MS + 1);
  const bea = await rejoin(srv, 'bea', OLD);
  assert.equal(partyOf(bea), null);
  assert.equal(partyOf(ann), null);
});

test('what a game may say of its party is read with care', () => {
  assert.deepEqual(readPartyClaim({ id: 'pty_1', leader: 'u_a', loot: 'need_greed', members: ['u_a', 'u_b', 'u_a'] }), { id: 'pty_1', leader: 'u_a', loot: 'need_greed', members: ['u_a', 'u_b'] });
  assert.equal(readPartyClaim({ id: 'pty_1', members: ['u_a'] }), null, 'a party of one is none');
  assert.equal(readPartyClaim({ id: '', members: ['u_a', 'u_b'] }), null);
  assert.equal(readPartyClaim({ id: 'pty_1', members: Array.from({ length: 21 }, (_, i) => `u_${i}`) }), null);
  assert.equal(readPartyClaim({ id: 'pty_1', members: 'u_a,u_b' }), null);
  assert.equal(readPartyClaim(['pty_1']), null);
  assert.equal(readPartyClaim(null), null);
  assert.equal(readPartyClaim({ id: 'pty_1', members: ['u_a', 'u_b'], loot: 'mine' }).loot, 'round_robin');
});

test('the game names its party from what World 1 last told it', () => {
  const party = { id: 'pty_3', leader: 'u_a', loot: 'round_robin', loot_turn: 2, members: [{ id: 'u_a', name: 'Ann', online: true }, { id: 'u_b', name: 'Bea', online: false }] };
  assert.deepEqual(partyClaim(party), { id: 'pty_3', leader: 'u_a', loot: 'round_robin', members: ['u_a', 'u_b'] });
  assert.equal(partyClaim(null), null);
  assert.equal(partyClaim({ id: 'pty_3', members: [{ id: 'u_a' }] }), null);
  assert.deepEqual(readPartyClaim(partyClaim(party)), partyClaim(party));
});
