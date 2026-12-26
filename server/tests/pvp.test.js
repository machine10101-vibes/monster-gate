import assert from 'node:assert/strict';
import { test } from 'node:test';
import { xpForLevel } from '../../src/data/gathering.js';
import { hello, open, startWorld, waitUntil } from './lib/helpers.js';
import { land } from './lib/strikes.js';

async function withWorld(run, opts = { combatRandom: () => 0 }) {
  const srv = await startWorld(opts);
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

test('an unanswered Colosseum ready check expires on the world tick', async () => {
  await withWorld(async (srv, connect) => {
    const a = await connect(), b = await connect();
    const aFrames = collect(a), bFrames = collect(b);
    const wa = await hello(a, 'ann', { name: 'Ann' });
    const wb = await hello(b, 'bea', { name: 'Bea' });
    a.send(JSON.stringify({ v: 1, type: 'pvp_queue', mode: '1v1' }));
    b.send(JSON.stringify({ v: 1, type: 'pvp_queue', mode: '1v1' }));
    await waitUntil(() => aFrames.some(m => m.type === 'pvp_match_found') && bFrames.some(m => m.type === 'pvp_match_found'));
    const proposal = srv.world.pvp.proposals.values().next().value;
    proposal.expiresAt = 0;
    srv.world.tick();
    await waitUntil(() => aFrames.some(m => m.type === 'pvp_queue' && m.status === 'cancelled')
      && bFrames.some(m => m.type === 'pvp_queue' && m.status === 'cancelled'));
    const pa = srv.world.players.get(wa.you.id);
    const pb = srv.world.players.get(wb.you.id);
    assert.equal(pa.pvpProposalId, null);
    assert.equal(pb.pvpQueued, null);
    assert.equal(srv.world.pvp.proposals.size, 0);
  });
});

test('Colosseum pairs solo hunters, applies server damage, and restores their return poses', async () => {
  let roll = 0;
  await withWorld(async (srv, connect) => {
    const a = await connect(), b = await connect();
    const aFrames = collect(a), bFrames = collect(b);
    const wa = await hello(a, 'ann', { name: 'Ann' });
    const wb = await hello(b, 'bea', { name: 'Bea' });
    a.send(JSON.stringify({ v: 1, type: 'pvp_queue', mode: '1v1' }));
    b.send(JSON.stringify({ v: 1, type: 'pvp_queue', mode: '1v1' }));
    await waitUntil(() => aFrames.some(m => m.type === 'pvp_match_found') && bFrames.some(m => m.type === 'pvp_match_found'));
    const proposalA = aFrames.find(m => m.type === 'pvp_match_found').proposal_id;
    const proposalB = bFrames.find(m => m.type === 'pvp_match_found').proposal_id;
    a.send(JSON.stringify({ v: 1, type: 'pvp_confirm', proposal_id: proposalA, accept: true }));
    b.send(JSON.stringify({ v: 1, type: 'pvp_confirm', proposal_id: proposalB, accept: true }));
    await waitUntil(() => aFrames.some(m => m.type === 'pvp_match_start') && bFrames.some(m => m.type === 'pvp_match_start'));
    const pa = srv.world.players.get(wa.you.id), pb = srv.world.players.get(wb.you.id);
    assert.equal(pa.zone, pb.zone);
    assert.match(pa.zone, /^colosseum:/);
    const startFrame = aFrames.find(m => m.type === 'pvp_match_start');
    assert.ok(startFrame?.pose);
    assert.equal(startFrame.pose.x, pa.x);
    assert.notEqual(pa.pvpTeam, pb.pvpTeam);
    const arenaHp = pa.hp;
    a.send(JSON.stringify({ v: 1, type: 'move', x: pa.x + 0.2, y: 2.2, z: pa.z, yaw: 0, hp: 999, zone: 'Oakhollow' }));
    await waitUntil(() => pa.movedAt > 0).catch(() => { throw new Error(`move failed: ${JSON.stringify({ x: pa.x, y: pa.y, z: pa.z, movedAt: pa.movedAt, errors: aFrames.filter(m => m.type === 'error') })}`); });
    assert.equal(pa.hp, arenaHp, 'client movement cannot heal a fighter');
    assert.match(pa.zone, /^colosseum:/, 'client movement cannot leave the match zone');
    pa.x = 1737.9; pa.z = 821; pa.movedAt = Date.now() - 2000;
    a.send(JSON.stringify({ v: 1, type: 'move', x: 1738.5, y: 2.2, z: 821, yaw: 0 }));
    await waitUntil(() => aFrames.some(m => m.type === 'error' && m.code === 'pvp_bounds')).catch(() => { throw new Error(`bounds failed: ${JSON.stringify({ x: pa.x, errors: aFrames.filter(m => m.type === 'error') })}`); });
    assert.equal(pa.x, 1737.9, 'fighter cannot move into the stands');
    await waitUntil(() => aFrames.some(m => m.type === 'pvp_pose' && m.x === 1737.9));
    pa.x = pb.x - 2; pa.z = pb.z;
    const before = pb.hp;
    const blow = () => land({ world: srv.world, pvp: srv.world.pvp }, pa, pb.id);
    const hit = blow();
    assert.ok(hit.damage > 0);
    assert.equal(pb.hp, before - hit.damage);
    await waitUntil(() => aFrames.some(m => m.type === 'pvp_hit'));
    assert.ok(aFrames.some(m => m.type === 'pvp_hit'));
    srv.world.pvp.roll(pb);
    assert.throws(() => srv.world.pvp.attack(pa, pb.id), (err) => err.code === 'pvp_cooldown');
    srv.world.pvp.matches.get(pa.pvpMatchId).chains.delete(pa.id);
    const dodged = blow();
    assert.equal(dodged.evaded, true);
    assert.equal(dodged.damage, 0);
    assert.equal(pb.hp, before - hit.damage, 'an evaded strike does nothing');
    pb.pvpInvulnUntil = 0;
    pa.weapon = 'budgebow';
    // The Shadow Bow below needs Strength 16: World 1 only lets a hunter fight with gear they meet.
    pa.strengthXp = xpForLevel(16);
    pa.x = 1724.5; pb.x = 1714.5; pa.z = pb.z = 834.5;
    srv.world.pvp.matches.get(pa.pvpMatchId).chains.delete(pa.id);
    const rangedBefore = pb.hp;
    const rangedHit = blow();
    assert.ok(rangedHit.damage > 0);
    assert.equal(pb.hp, rangedBefore - rangedHit.damage);
    // Compare otherwise identical server-resolved hits without risking a knockout, on a hunter who can bear a full blow.
    pb.maxHp = 400;
    const strike = () => {
      pb.hp = 100;
      srv.world.pvp.matches.get(pa.pvpMatchId).chains.delete(pa.id);
      return blow().damage;
    };
    const weakBow = strike();
    pa.weapon = 'darkbow';
    assert.ok(strike() > weakBow, 'higher weapon damage matters within the same weapon style');
    pa.x = pb.x - 2;
    pa.weapon = 'demonsword';
    const lowStrength = strike();
    pa.strengthXp = xpForLevel(99);
    const unarmored = strike();
    assert.ok(unarmored > lowStrength);
    pb.combatArmor = { chest: 'budgechest' };
    const light = strike();
    pb.combatArmor = { chest: 'darkchest' };
    const heavy = strike();
    assert.ok(unarmored > light && light > heavy, 'one stronger piece protects more');
    pb.defenseXp = xpForLevel(50);
    assert.ok(strike() < heavy);
    roll = 0.85;
    assert.equal(strike(), 0, 'a low Attack hunter misses the same roll');
    assert.equal(pb.hp, 100);
    pa.attackXp = xpForLevel(90);
    assert.ok(strike() > 0, 'Attack changes whether the swing lands');
    const returnPose = { ...pa.pvpReturnPose };
    srv.world.pvp.leave(pa);
    assert.ok(pb.pvpRating > 1000);
    assert.ok(pa.pvpRating < 1000);
    assert.equal(pb.pvpWins, 1);
    assert.equal(pa.pvpLosses, 1);
    assert.equal(pa.pvpMatchId, null);
    // The winner sees how the battle went and leaves when they like.
    assert.ok(pb.pvpMatchId);
    await waitUntil(() => bFrames.some(m => m.type === 'pvp_result' && m.reason === 'forfeit'));
    assert.equal(bFrames.some(m => m.type === 'pvp_match_end'), false);
    srv.world.pvp.leave(pb);
    assert.equal(pb.pvpMatchId, null);
    assert.equal(srv.world.pvp.matches.size, 0);
    assert.equal(pa.zone, returnPose.zone);
    assert.equal(pa.x, returnPose.x);
    assert.equal(pa.z, returnPose.z);
    await waitUntil(() => aFrames.some(m => m.type === 'pvp_match_end'));
    assert.ok(aFrames.some(m => m.type === 'pvp_match_end'));
    await srv.world.persist.flushAll();
    const saved = await srv.world.persist.loadCharacter(pb.userId);
    assert.equal(saved.state.pvp.wins, 1);
    assert.equal(saved.state.pvp.rating, pb.pvpRating);
    // The PvP tab's record: today's result and this week's 1v1 tally travel with the rating.
    assert.equal(saved.state.pvp.log.today.wins, 1);
    assert.equal(saved.state.pvp.log.brackets['1v1'].wins, 1);
    assert.equal(saved.state.pvp.log.brackets['1v1'].weekWins, 1);
    assert.equal(pa.pvpLog.brackets['1v1'].weekLosses, 1);
    assert.ok(saved.state.pvp.log.brackets['1v1'].rating > 1000, 'the winner\'s 1v1 rating rises');
    assert.ok(pa.pvpLog.brackets['1v1'].rating < 1000, 'the loser\'s 1v1 rating falls');
    assert.equal(pa.pvpLog.brackets['2v2'].rating, 1000, 'other brackets are untouched');
    const endA = aFrames.find(m => m.type === 'pvp_match_end');
    assert.equal(endA.log.brackets['1v1'].losses, 1, 'the match end frame carries the record for the PvP tab');
  }, { combatRandom: () => roll, arenaRandom: () => 0 });
});

test('Colosseum rejects unsupported queue modes', async () => {
  await withWorld(async (srv, connect) => {
    const a = await connect();
    const frames = collect(a);
    const w = await hello(a, 'ann', { name: 'Ann' });
    a.send(JSON.stringify({ v: 1, type: 'pvp_queue', mode: '4v4' }));
    await waitUntil(() => frames.some(m => m.type === 'error' && m.code === 'pvp_mode'));
    assert.ok(srv.world.players.has(w.you.id));
  });
});

test('2v2 matchmaking pairs two full leader-created parties', async () => {
  await withWorld(async (srv, connect) => {
    const sockets = await Promise.all([connect(), connect(), connect(), connect()]);
    const frames = sockets.map(collect);
    const [ann, bea, cal, dan] = await Promise.all([
      hello(sockets[0], 'ann', { name: 'Ann' }),
      hello(sockets[1], 'bea', { name: 'Bea' }),
      hello(sockets[2], 'cal', { name: 'Cal' }),
      hello(sockets[3], 'dan', { name: 'Dan' }),
    ]);
    sockets[0].send(JSON.stringify({ v: 1, type: 'party_invite', name: 'Bea', request_id: 'invite-bea' }));
    await waitUntil(() => frames[1].some(m => m.type === 'party_invite'));
    const inviteA = frames[1].find(m => m.type === 'party_invite');
    sockets[1].send(JSON.stringify({ v: 1, type: 'party_accept', invite_id: inviteA.invite_id, request_id: 'accept-bea' }));
    sockets[2].send(JSON.stringify({ v: 1, type: 'party_invite', name: 'Dan', request_id: 'invite-dan' }));
    await waitUntil(() => frames[3].some(m => m.type === 'party_invite'));
    const inviteB = frames[3].find(m => m.type === 'party_invite');
    sockets[3].send(JSON.stringify({ v: 1, type: 'party_accept', invite_id: inviteB.invite_id, request_id: 'accept-dan' }));
    await waitUntil(() => frames[0].some(m => m.type === 'party_state' && m.party?.members?.length === 2)
      && frames[2].some(m => m.type === 'party_state' && m.party?.members?.length === 2));
    sockets[0].send(JSON.stringify({ v: 1, type: 'pvp_queue', mode: '2v2' }));
    sockets[2].send(JSON.stringify({ v: 1, type: 'pvp_queue', mode: '2v2' }));
    await waitUntil(() => frames.every(list => list.some(m => m.type === 'pvp_match_found' && m.mode === '2v2')));
    for (let i = 0; i < sockets.length; i++) {
      const offer = frames[i].find(m => m.type === 'pvp_match_found');
      sockets[i].send(JSON.stringify({ v: 1, type: 'pvp_confirm', proposal_id: offer.proposal_id, accept: true }));
    }
    await waitUntil(() => frames.every(list => list.some(m => m.type === 'pvp_match_start' && m.mode === '2v2')));
    const ids = [ann.you.id, bea.you.id, cal.you.id, dan.you.id];
    const players = ids.map(id => srv.world.players.get(id));
    assert.equal(players.filter(p => p.pvpTeam === 0).length, 2);
    assert.equal(players.filter(p => p.pvpTeam === 1).length, 2);
    assert.equal(new Set(players.map(p => p.pvpMatchId)).size, 1);
  });
});


test('one hunter declines a match offer, and the other keeps their place on the list', async () => {
  await withWorld(async (srv, connect) => {
    const a = await connect(), b = await connect();
    const aFrames = collect(a), bFrames = collect(b);
    await hello(a, 'ann', { name: 'Ann' });
    await hello(b, 'bea', { name: 'Bea' });
    a.send(JSON.stringify({ v: 1, type: 'pvp_queue', mode: '1v1' }));
    b.send(JSON.stringify({ v: 1, type: 'pvp_queue', mode: '1v1' }));
    await waitUntil(() => aFrames.some(m => m.type === 'pvp_match_found') && bFrames.some(m => m.type === 'pvp_match_found'));
    const offer = bFrames.find(m => m.type === 'pvp_match_found');
    b.send(JSON.stringify({ v: 1, type: 'pvp_confirm', proposal_id: offer.proposal_id, accept: false }));
    await waitUntil(() => aFrames.some(m => m.type === 'pvp_queue' && /first in line/.test(m.message || '')) && bFrames.some(m => m.type === 'pvp_queue' && m.status === 'cancelled'));
    assert.equal(aFrames.findLast(m => m.type === 'pvp_queue').status, 'queued');
    assert.deepEqual(srv.world.pvp.queues.get('1v1').map(g => g.ids.length), [1]);
    assert.equal(srv.world.pvp.proposals.size, 0);
    assert.equal(srv.world.pvp.matches.size, 0);
  });
});

test('3v3 matchmaking confirms six fighters and isolates their match zone', async () => {
  await withWorld(async (srv, connect) => {
    const sockets = await Promise.all(Array.from({ length: 6 }, () => connect()));
    const frames = sockets.map(collect);
    const names = ['Ann', 'Bea', 'Cal', 'Dan', 'Eve', 'Fox'];
    const welcomes = await Promise.all(sockets.map((ws, i) => hello(ws, names[i].toLowerCase(), { name: names[i] })));
    async function invite(leader, member, inviteId) {
      sockets[leader].send(JSON.stringify({ v: 1, type: 'party_invite', name: names[member], request_id: inviteId }));
      await waitUntil(() => frames[member].some(m => m.type === 'party_invite'));
      const offer = [...frames[member]].reverse().find(m => m.type === 'party_invite');
      sockets[member].send(JSON.stringify({ v: 1, type: 'party_accept', invite_id: offer.invite_id, request_id: inviteId + '-accept' }));
      await waitUntil(() => frames[leader].some(m => m.type === 'party_state' && m.party?.members?.length === (member === 1 || member === 4 ? 2 : 3)));
    }
    await invite(0, 1, 'a-bea');
    await invite(0, 2, 'a-cal');
    await invite(3, 4, 'b-eve');
    await invite(3, 5, 'b-fox');
    sockets[0].send(JSON.stringify({ v: 1, type: 'pvp_queue', mode: '3v3' }));
    sockets[3].send(JSON.stringify({ v: 1, type: 'pvp_queue', mode: '3v3' }));
    await waitUntil(() => frames.every(list => list.some(m => m.type === 'pvp_match_found' && m.mode === '3v3')));
    for (let i = 0; i < sockets.length; i++) {
      const offer = frames[i].find(m => m.type === 'pvp_match_found');
      sockets[i].send(JSON.stringify({ v: 1, type: 'pvp_confirm', proposal_id: offer.proposal_id, accept: true }));
    }
    await waitUntil(() => frames.every(list => list.some(m => m.type === 'pvp_match_start' && m.mode === '3v3')));
    const players = welcomes.map(w => srv.world.players.get(w.you.id));
    assert.equal(players.filter(p => p.pvpTeam === 0).length, 3);
    assert.equal(players.filter(p => p.pvpTeam === 1).length, 3);
    assert.equal(new Set(players.map(p => p.pvpMatchId)).size, 1);
    assert.equal(new Set(players.map(p => p.zone)).size, 1);
    assert.match(players[0].zone, /^colosseum:/);
  });
});
