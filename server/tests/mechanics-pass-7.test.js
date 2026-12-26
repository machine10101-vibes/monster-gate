import assert from 'node:assert/strict';
import { test } from 'node:test';
import { hello, open, startWorld, waitUntil } from './lib/helpers.js';

async function withWorld(run) {
  const srv = await startWorld({ combatRandom: () => 0 });
  const sockets = [];
  const connect = async () => {
    const ws = await open(srv.url);
    sockets.push(ws);
    return ws;
  };
  try {
    await run(srv, connect);
  } finally {
    for (const ws of sockets) {
      try { ws.terminate(); } catch { /* already closed */ }
    }
    await srv.close();
  }
}

function collect(ws) {
  const frames = [];
  ws.on('message', raw => frames.push(JSON.parse(String(raw))));
  return frames;
}

async function twoParties(connect) {
  const sockets = await Promise.all([connect(), connect(), connect(), connect()]);
  const frames = sockets.map(collect);
  const welcomes = await Promise.all([
    hello(sockets[0], 'ann', { name: 'Ann' }),
    hello(sockets[1], 'bea', { name: 'Bea' }),
    hello(sockets[2], 'cal', { name: 'Cal' }),
    hello(sockets[3], 'dan', { name: 'Dan' }),
  ]);
  sockets[0].send(JSON.stringify({ v: 1, type: 'party_invite', name: 'Bea', request_id: 'invite-bea' }));
  await waitUntil(() => frames[1].some(m => m.type === 'party_invite'));
  sockets[1].send(JSON.stringify({ v: 1, type: 'party_accept', invite_id: frames[1].find(m => m.type === 'party_invite').invite_id, request_id: 'accept-bea' }));
  sockets[2].send(JSON.stringify({ v: 1, type: 'party_invite', name: 'Dan', request_id: 'invite-dan' }));
  await waitUntil(() => frames[3].some(m => m.type === 'party_invite'));
  sockets[3].send(JSON.stringify({ v: 1, type: 'party_accept', invite_id: frames[3].find(m => m.type === 'party_invite').invite_id, request_id: 'accept-dan' }));
  await waitUntil(() => frames[0].some(m => m.type === 'party_state' && m.party?.members?.length === 2)
    && frames[2].some(m => m.type === 'party_state' && m.party?.members?.length === 2));
  return { sockets, frames, welcomes };
}

async function beginMatch(sockets, frames) {
  for (let i = 0; i < sockets.length; i++) {
    const offer = frames[i].find(m => m.type === 'pvp_match_found');
    sockets[i].send(JSON.stringify({ v: 1, type: 'pvp_confirm', proposal_id: offer.proposal_id, accept: true }));
  }
  await waitUntil(() => frames.every(list => list.some(m => m.type === 'pvp_match_start')));
}

test('a promoted party leader can keep a 2v2 queue', async () => {
  await withWorld(async (_srv, connect) => {
    const { sockets, frames, welcomes } = await twoParties(connect);
    sockets[0].send(JSON.stringify({ v: 1, type: 'party_promote', id: welcomes[1].you.id }));
    await waitUntil(() => frames[0].some(m => m.type === 'party_state' && m.party?.leader === welcomes[1].you.id));
    sockets[1].send(JSON.stringify({ v: 1, type: 'pvp_queue', mode: '2v2' }));
    sockets[2].send(JSON.stringify({ v: 1, type: 'pvp_queue', mode: '2v2' }));
    await waitUntil(() => frames.every(list => list.some(m => m.type === 'pvp_match_found' && m.mode === '2v2')));
    assert.equal(frames.some(list => list.some(m => m.type === 'pvp_queue' && m.status === 'cancelled')), false);
    await beginMatch(sockets, frames);
    assert.equal(frames.every(list => list.some(m => m.type === 'pvp_match_start')), true);
  });
});

test('a fighter who already left does not keep a wiped team in the match', async () => {
  await withWorld(async (srv, connect) => {
    const { sockets, frames, welcomes } = await twoParties(connect);
    sockets[0].send(JSON.stringify({ v: 1, type: 'pvp_queue', mode: '2v2' }));
    sockets[2].send(JSON.stringify({ v: 1, type: 'pvp_queue', mode: '2v2' }));
    await waitUntil(() => frames.every(list => list.some(m => m.type === 'pvp_match_found')));
    await beginMatch(sockets, frames);
    const ann = srv.world.players.get(welcomes[0].you.id);
    const bea = srv.world.players.get(welcomes[1].you.id);
    const cal = srv.world.players.get(welcomes[2].you.id);
    bea.pvpDead = true;
    bea.hp = 0;
    srv.world.pvp.leave(bea);
    ann.hp = 1;
    cal.x = ann.x - 2;
    cal.z = ann.z;
    srv.world.pvp.matches.get(ann.pvpMatchId).lastHit.delete(cal.id);
    // A blow lands when the blade does, a moment after it is asked for.
    const match = srv.world.pvp.matches.get(ann.pvpMatchId);
    srv.world.pvp.attack(cal, ann.id);
    await waitUntil(() => ann.pvpDead);
    assert.equal(match.winner, cal.pvpTeam);
  });
});

test('one defeated or disconnected fighter does not forfeit a standing teammate', async () => {
  await withWorld(async (srv, connect) => {
    const { sockets, frames, welcomes } = await twoParties(connect);
    sockets[0].send(JSON.stringify({ v: 1, type: 'pvp_queue', mode: '2v2' }));
    sockets[2].send(JSON.stringify({ v: 1, type: 'pvp_queue', mode: '2v2' }));
    await waitUntil(() => frames.every(list => list.some(m => m.type === 'pvp_match_found')));
    await beginMatch(sockets, frames);
    const ann = srv.world.players.get(welcomes[0].you.id);
    const bea = srv.world.players.get(welcomes[1].you.id);
    const cal = srv.world.players.get(welcomes[2].you.id);
    const home = { ...bea.pvpReturnPose };
    bea.pvpDead = true;
    bea.hp = 0;
    srv.world.pvp.leave(bea);
    assert.equal(bea.pvpMatchId, null);
    assert.equal(bea.zone, home.zone);
    assert.equal(bea.x, home.x);
    assert.equal(ann.pvpMatchId, cal.pvpMatchId);
    assert.equal(srv.world.pvp.matches.size, 1);
    assert.equal(srv.world.pvp.matches.get(ann.pvpMatchId).winner, undefined);
    await waitUntil(() => frames[1].some(m => m.type === 'pvp_match_end' && m.reason === 'left'));

    const arena = { x: ann.x, z: ann.z, zone: ann.zone };
    ann.pvpReturnPose = { x: 12, y: 0, z: 34, zone: 'Oakhollow' };
    ann.pvpReturnHp = 7;
    const token = srv.world.rememberResume(ann);
    const saved = srv.world.resume.get(token);
    assert.equal(saved.pose.x, 12);
    assert.equal(saved.pose.z, 34);
    assert.equal(saved.pose.zone, 'Oakhollow');
    assert.equal(saved.pose.hp, 7);
    ann.x = arena.x;
    ann.z = arena.z;
    ann.zone = arena.zone;

    sockets[2].terminate();
    await waitUntil(() => !srv.world.players.has(cal.id));
    assert.equal(srv.world.players.has(ann.id), true);
    assert.equal(ann.pvpMatchId != null, true);
    assert.equal(srv.world.pvp.matches.size, 1);
    assert.equal(srv.world.pvp.matches.get(ann.pvpMatchId).winner, undefined);

    srv.world.pvp.leave(ann);
    assert.equal(ann.pvpMatchId, null);
    // Dan, the last one there, is looking at the results. The match is swept once he goes home.
    const dan = srv.world.players.get(welcomes[3].you.id);
    assert.equal(srv.world.pvp.matches.get(dan.pvpMatchId).winner, dan.pvpTeam);
    srv.world.pvp.leave(dan);
    assert.equal(srv.world.pvp.matches.size, 0);
    assert.equal(ann.pvpLosses, 1);
    await srv.world.persist.flushAll();
    const rated = await srv.world.persist.loadCharacter(cal.userId);
    assert.equal(rated.state.pvp.wins, 1);
    assert.equal(rated.state.pvp.losses, 0);
  });
});
