import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Scene } from 'three';
import { MmoClient, encode } from '../src/net/mmo.js';
import { WorldView } from '../src/net/worldView.js';
import { World } from '../server/world.js';
import { RemoteHunter } from '../src/entities/remote.js';
import { startWorld, open, hello, collect, waitUntil } from '../server/tests/lib/helpers.js';

function client() {
  const game = { player: { hp: 17 }, progress: {}, hud: { toast() {} }, remotes: new Map() };
  const mmo = new MmoClient(game, null);
  game.mmo = mmo;
  mmo.you = { id: 'me' };
  mmo.ws = { readyState: 1, send() {} };
  return mmo;
}

test('an early leaver can receive the old score without being ejected from the next match', () => {
  const m = client();
  let exits = 0;
  m.game.leavePvpArenaFromServer = () => exits++;
  m.pvpMatchId = 'new';
  m.pvpMode = '2v2';
  m.pvpTeam = 1;
  m.coliseum.match = { id: 'new' };
  m.onFrame(encode('pvp_match_end', { match_id: 'old', wins: 4, rating: 1012 }));
  assert.equal(exits, 0);
  assert.equal(m.you.pvp_rating, 1012);
  assert.equal(m.you.pvp_wins, 4);
  assert.deepEqual([m.pvpMatchId, m.coliseum.match.id, m.pvpTeam, m.pvpMode], ['new', 'new', 1, '2v2']);
});

test('late damage, recovery and correction from a previous arena cannot alter a new match', () => {
  const m = client();
  m.pvpMatchId = 'new';
  m.game.player.pos = { x: 2, z: 3 };
  m.nearby.set('rival', { hp: 10 });
  for (const [type, data] of [
    ['pvp_hit', { target: 'me', damage: 17, hp: 0, defeated: true }],
    ['pvp_mend', { target: 'rival', hp: 20 }],
    ['pvp_pose', { x: 40, z: 40 }],
  ]) m.onFrame(encode(type, { match_id: 'old', ...data }));
  assert.deepEqual([m.game.player.hp, !!m.game.player.dead, m.nearby.get('rival').hp, m.game.player.pos.x], [17, false, 10, 2]);
  m.onFrame(encode('pvp_hit', { match_id: 'new', target: 'me', hp: 9, damage: 8 }));
  assert.equal(m.game.player.hp, 9);
});

test('the group finder and arena tolerate a socket closing during ready checks', () => {
  const m = client();
  m.ws = { readyState: 1, send() { throw new Error('socket closed'); } };
  m.pvpProposalId = 'offer';
  m.finder.state = { status: 'ready', proposal_id: 'group' };
  assert.equal(m.confirmPvp(true), false);
  assert.equal(m.finder.answer(true), false);
  assert.ok(m.finder.notice?.text);
});

const welcome = { group_finder: true, finder_records: true, finder_runs: true, you: { finder_groups: { n: 7, dens: { budge: [2, 80000, 90000] } } } };
const clear = { type: 'finder_run', run_id: 'r1', instance: 'budge', done: true, members: [], sheet: [], mark: { n: 2, ms: 80000 } };

test('reconnecting to a finished group cannot count the same boss twice', () => {
  const f = client().finder;
  f.onWelcome(welcome);
  f.onFrame(clear);
  f.onDrop();
  f.onWelcome(welcome);
  f.onFrame(clear);
  assert.equal(f.groups.n, 7);
  f.onFrame({ ...clear, run_id: 'r2', mark: { n: 3, ms: 70000 } });
  assert.equal(f.groups.n, 8);
  assert.equal(f.groups.dens.budge[1], 70000);
});

test('a different hunter never inherits the previous group report or notice', () => {
  const f = client().finder;
  f.onWelcome(welcome);
  f.onFrame(clear);
  f.say('Old group');
  f.onDrop();
  f.onWelcome({ group_finder: true, you: { id: 'other' } });
  assert.equal(f.report, null);
  assert.equal(f.notice, null);
});

test('a delayed guide response cannot replace the currently selected instance', () => {
  const m = client();
  m.ws = { readyState: 1, send() {} };
  const f = m.finder;
  f.onWelcome(welcome);
  f.askAbout('budge');
  f.askAbout('tide');
  f.onFrame({ type: 'finder_about', instance: 'tide' });
  f.onFrame({ type: 'finder_about', instance: 'budge' });
  assert.equal(f.about.instance, 'tide');
});

test('the first swing and skill arrive after the caster and show the turn between movement packets', async () => {
  const srv = await startWorld({ tickMs: 10000 });
  const a = await open(srv.url), b = await open(srv.url);
  try {
    const heard = [];
    collect(a, heard);
    await hello(a, 'ann', { name: 'Ann' });
    const who = await hello(b, 'bea', { name: 'Bea' });
    const m = client();
    m.ws = b;
    m.you = who.you;
    m.game.player.yaw = 1.25;
    b.send(encode('gear_report', { cls: 'warrior', weapon: 'coppersword' }));
    assert.ok(m.sendSwing({ combo: 1, dur: 0.42, n: 42 }));
    m.game.player.yaw = -1.5;
    assert.ok(m.sendSkillCast('warcry', 43));
    await waitUntil(() => heard.some(p => p.type === 'skill_cast'), 4000);
    const first = heard.findIndex(p => p.upsert?.some(r => r.id === who.you.id) || p.players?.some(r => r.id === who.you.id));
    assert.ok(first >= 0 && first < heard.findIndex(p => p.type === 'swing'), 'caster must be visible before the first swing');
    assert.deepEqual(heard.filter(p => p.caster_id === who.you.id).map(p => [p.type, p.yaw, p.n]), [['swing', 1.25, 42], ['skill_cast', -1.5, 43]]);
    assert.notEqual(srv.world.players.get(who.you.id).yaw, -1.5, 'visual aim cannot move the server figure');
  } finally { a.close(); b.close(); await srv.close(); }
});

test('a buffered idle pose does not turn a remote hunter away during the opening of a swing or cast', () => {
  const game = { scene: new Scene(), remotes: new Map(), time: 1, monsters: [] };
  const v = new WorldView(game, { spawnRemote: (id, name) => new RemoteHunter(game, id, name) });
  v.live = true;
  v.applyDelta([{ id: 'bea', name: 'Bea', x: 5, y: 0, z: 5, yaw: 0, held: 'blade', hp: 20 }]);
  const r = v.actors.get('bea').remote;
  v.playRemoteSwing({ caster_id: 'bea', held: 'blade', dur: 0.42, yaw: 1.25, n: 42 });
  v.preStep();
  r.update(1 / 60);
  assert.equal(r.body.yaw, 1.25);
  assert.equal(r.body.state, 'attack');
  v.playRemoteSkill({ caster_id: 'bea', skill: 'warcry', yaw: -1.5, n: 43 });
  v.preStep();
  assert.equal(r.yaw, -1.5);
  game.time += 0.4;
  v.preStep();
  assert.equal(r.yaw, 0, 'the next poses own the direction again');
  v.drop('bea');
});

test('changing characters releases the finder overlay and clears the old group', () => {
  const m = client();
  let closed = 0;
  m.finderOverlay = { dispose() { closed++; } };
  m.finder.state = { status: 'ready' };
  m.finder.run = { target: 'm' };
  m.dispose();
  m.dispose();
  assert.equal(closed, 1);
  assert.equal(m.finderOverlay, null);
  assert.equal(m.finder.state.status, 'idle');
  assert.equal(m.finder.run, null);
});

test('first actions stay within the same arena, den, rift and viewing distance', () => {
  const caster = { id: 'ann', x: 5, y: 1, z: 5, yaw: 0, move: 0, zone: 'cave', denCopy: 'one' };
  const near = { ...caster, id: 'bea', ws: 'bea' };
  const others = [
    { ...near, id: 'copy', denCopy: 'two' },
    { ...near, id: 'far', x: 500 },
    { ...near, id: 'gone', gone: true },
    { ...near, id: 'outside', zone: 'field' },
    { ...near, id: 'arena', zone: 'colosseum:two', denCopy: null },
    { ...near, id: 'rift', zone: 'rift', riftRunId: 'two', denCopy: null },
  ];
  const sent = [];
  const world = { aoi: 96, players: [caster, near, ...others], _send: (ws, type) => sent.push([ws, type]) };
  const send = (type) => World.prototype.shareAction.call(world, caster, type, { caster_id: caster.id });
  send('hunter_fx');
  send('gather_fx');
  send('gathered');
  assert.deepEqual(sent, ['delta', 'hunter_fx', 'gather_fx', 'gathered'].map(t => ['bea', t]));
  Object.assign(caster, { zone: 'colosseum:one', denCopy: null });
  send('swing');
  Object.assign(caster, { zone: 'rift', riftRunId: 'one' });
  send('skill_cast');
  assert.equal(sent.length, 4);
  assert.ok(others.every(other => !other.interest));
});
