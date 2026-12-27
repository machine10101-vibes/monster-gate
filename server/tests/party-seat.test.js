/**
 * A hunter whose connection drops keeps their seat in the party (server/party.js): they are shown offline, and are
 * back in it when they reconnect. The seat is given up only when they stay away, leave, or are sent off for idling.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { encode } from '../protocol.js';
import { AWAY_TTL_MS } from '../party.js';
import { collect, hello, open, startWorld, waitUntil } from './lib/helpers.js';

const latest = (msgs, type) => [...msgs].reverse().find((m) => m.type === type);
const partyOf = (who) => latest(who.msgs, 'party_state')?.party || null;
const seat = (who, id) => partyOf(who)?.members?.find((m) => m.id === id);

function createClock(start = 1_000_000) {
  let t = start;
  return { now: () => t, advance(ms) { t += ms; return t; } };
}

/** The seats are looked over once a tick. A whole tick would also drop everybody as silent, after this jump of the clock. */
const lapse = (srv) => srv.world.social.tick();

async function world(t) {
  const clock = createClock();
  const srv = await startWorld({ now: clock.now, tickMs: 60_000 });
  t.after(async () => { try { await srv.close(); } catch { /* already closed */ } });
  return { srv, clock };
}

async function join(srv, token, extra = {}) {
  const ws = await open(srv.url);
  const msgs = [];
  collect(ws, msgs);
  const welcome = await hello(ws, token, { name: token[0].toUpperCase() + token.slice(1), ...extra });
  await waitUntil(() => msgs.some((m) => m.type === 'party_state'));
  return { ws, msgs, welcome, id: welcome.you.id };
}

/** `leader` invites each of `others` in turn, and they accept. */
async function party(clock, leader, ...others) {
  for (const [i, o] of others.entries()) {
    const before = o.msgs.filter((m) => m.type === 'party_invite').length;
    leader.ws.send(encode('party_invite', { id: o.id }));
    clock.advance(300);
    await waitUntil(() => o.msgs.filter((m) => m.type === 'party_invite').length > before);
    o.ws.send(encode('party_accept', { invite_id: latest(o.msgs, 'party_invite').invite_id }));
    clock.advance(300);
    await waitUntil(() => partyOf(leader)?.members?.length === i + 2);
  }
}

test('a hunter whose connection drops keeps their seat and is back in the party on reconnect', async (t) => {
  const { srv, clock } = await world(t);
  const ann = await join(srv, 'ann');
  const bea = await join(srv, 'bea');
  await party(clock, ann, bea);

  bea.ws.close();
  await waitUntil(() => seat(ann, bea.id)?.online === false);
  assert.equal(partyOf(ann).members.length, 2, 'the party still holds both');
  assert.equal(partyOf(ann).leader, ann.id);
  assert.equal(seat(ann, bea.id).name, 'Bea', 'still shown by name while away');
  assert.equal(seat(ann, bea.id).zone, '', 'and nowhere in the world');

  // The game reconnects by itself a second or so later, with the token World 1 gave it.
  clock.advance(1500);
  const back = await join(srv, 'bea', { resume: bea.welcome.resumeToken });
  assert.equal(back.welcome.resumed, true);
  assert.deepEqual(partyOf(back)?.members.map((m) => m.id).sort(), [ann.id, bea.id].sort(), 'told of their party as they arrive');
  await waitUntil(() => seat(ann, bea.id)?.online === true);

  // Long after the time a seat is kept for, nothing takes them out: they came back.
  clock.advance(AWAY_TTL_MS * 2);
  lapse(srv);
  assert.equal(srv.world.social.parties.partyOf(bea.id)?.members.length, 2);
});

test('a leader whose connection drops is still the leader when they come back', async (t) => {
  const { srv, clock } = await world(t);
  const ann = await join(srv, 'ann');
  const bea = await join(srv, 'bea');
  const cal = await join(srv, 'cal');
  await party(clock, ann, bea, cal);

  ann.ws.close();
  await waitUntil(() => seat(bea, ann.id)?.online === false);
  assert.equal(partyOf(bea).leader, ann.id);
  // Without a resume token too (a page that was loaded again): the same hunter, the same seat.
  const back = await join(srv, 'ann');
  assert.equal(partyOf(back)?.leader, ann.id);
  await waitUntil(() => seat(cal, ann.id)?.online === true);
  assert.equal(partyOf(cal).members.length, 3);
});

test('a seat nobody comes back to is given up when its time runs out', async (t) => {
  const { srv, clock } = await world(t);
  const ann = await join(srv, 'ann');
  const bea = await join(srv, 'bea');
  const cal = await join(srv, 'cal');
  await party(clock, ann, bea, cal);

  ann.ws.close();
  await waitUntil(() => seat(bea, ann.id)?.online === false);
  clock.advance(AWAY_TTL_MS - 1000);
  lapse(srv);
  assert.equal(srv.world.social.parties.partyOf(bea.id).members.length, 3, 'not before the time is up');
  clock.advance(1001);
  lapse(srv);
  await waitUntil(() => partyOf(bea)?.members.length === 2);
  assert.equal(partyOf(bea).leader, bea.id, 'the oldest of those left leads');
  assert.equal(srv.world.social.parties.partyOf(ann.id), null);

  // Coming back after that, they have no party, and can be invited again.
  const back = await join(srv, 'ann');
  assert.equal(partyOf(back), null);
});

test('the leader can kick a hunter who is away, and a party of one away hunter is ended', async (t) => {
  const { srv, clock } = await world(t);
  const ann = await join(srv, 'ann');
  const bea = await join(srv, 'bea');
  const cal = await join(srv, 'cal');
  await party(clock, ann, bea, cal);

  cal.ws.close();
  await waitUntil(() => seat(ann, cal.id)?.online === false);
  ann.ws.send(encode('party_kick', { id: cal.id }));
  clock.advance(300);
  await waitUntil(() => partyOf(ann)?.members.length === 2);
  assert.equal(srv.world.social.parties.isAway(cal.id), false);

  bea.ws.close();
  await waitUntil(() => seat(ann, bea.id)?.online === false);
  ann.ws.send(encode('party_leave'));
  clock.advance(300);
  await waitUntil(() => partyOf(ann) === null);
  assert.equal(srv.world.social.parties.partyOf(bea.id), null);
  assert.equal(srv.world.social.parties.isAway(bea.id), false);
});

test('signing in again on another connection keeps the party', async (t) => {
  const { srv, clock } = await world(t);
  const ann = await join(srv, 'ann');
  const bea = await join(srv, 'bea');
  await party(clock, ann, bea);

  // A second tab or device: World 1 closes the first connection and the hunter stands in the world on the new one.
  const again = await join(srv, 'bea');
  assert.equal(partyOf(again)?.members.length, 2);
  await waitUntil(() => seat(ann, bea.id)?.online === true && partyOf(ann).members.length === 2);
  assert.equal(srv.world.social.parties.isAway(bea.id), false);
});

test('a hunter who leaves, or is sent off for idling, gives up the seat at once', async (t) => {
  const { srv, clock } = await world(t);
  const ann = await join(srv, 'ann');
  const bea = await join(srv, 'bea');
  const cal = await join(srv, 'cal');
  await party(clock, ann, bea, cal);

  // World 1 sends an idle hunter away with drop(session, true).
  srv.world.drop(srv.world.players.get(cal.id), true);
  await waitUntil(() => partyOf(ann)?.members.length === 2);
  assert.equal(srv.world.social.parties.isAway(cal.id), false);

  bea.ws.send(encode('leave'));
  await waitUntil(() => partyOf(ann) === null);
});
