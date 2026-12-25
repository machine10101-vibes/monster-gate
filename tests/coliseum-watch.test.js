import test from 'node:test';
import assert from 'node:assert/strict';
import { ARENA_CENTRE as C } from '../src/data/arenas.js';
import { Coliseum } from '../src/systems/coliseum.js';
import { matchName, seenState } from '../src/ui/coliseum.js';
import { begunLine, kindName, watchState } from '../src/ui/coliseumWatch.js';
import { advice, storyHtml, woundName } from '../src/ui/coliseumStory.js';

/** Watching a match from the stands, and what the results say a fight was made of. */

const FIGHTERS = [
  { id: 'ann', name: 'Ann', team: 0, level: 20, hp: 200, max_hp: 200 },
  { id: 'bea', name: 'Bea', team: 0, level: 20, hp: 200, max_hp: 200 },
  { id: 'cal', name: 'Cal', team: 1, level: 20, hp: 180, max_hp: 200 },
  { id: 'dan', name: 'Dan', team: 1, level: 20, hp: 180, max_hp: 200 },
];
const START = { match_id: 'm1', mode: '2v2', team: null, watching: true, kind: 'ranked', watchers: 1, arena: 'grand', arena_name: 'Gilantre Grand Coliseum', fighters: FIGHTERS, starts_in: 0, ran_for: 30_000, sudden_in: 210_000 };

function stands(start = START, places = { ann: [0, 0], bea: [2, 0], cal: [0, 6], dan: [2, 6] }) {
  const calls = [];
  const sent = [];
  const remotes = new Map(Object.entries(places).map(([id, [x, z]]) => [`wv:${id}`, { id: `wv:${id}`, x: C.x + x, y: C.y, z: C.z + z, yaw: 1, ready: true }]));
  const mmo = {
    you: { id: 'me' }, pvpMatchId: start.match_id, pvpTeam: null, pvpSeatMs: 45_000, nearby: new Map(Object.keys(places).map((id) => [id, { id, zone: `colosseum:${start.match_id}`, x: C.x, z: C.z + 1, pvp_team: 0 }])),
    sendPvp: (type, data) => { sent.push([type, data]); return true; },
    game: {
      player: { pos: { x: C.x, y: C.y, z: C.z }, hp: 90, setState() {} }, remotes, pvpHome: { x: 1, z: 2 }, targeting: { hunter: remotes.get('wv:cal'), select() { calls.push(['select']); } },
      enterPvpArenaFromServer: () => calls.push(['enter']), leavePvpArenaFromServer: () => calls.push(['leave']), hud: { toast: (s) => calls.push(['toast', s]) },
    },
  };
  const c = new Coliseum(mmo);
  c.queue = { mode: '1v1' };
  c.onStart(start);
  calls.length = 0;
  return { c, mmo, calls, sent };
}

test('whoever watches is none of the fighters: nothing to strike, nothing to steer, and still on their list', () => {
  const { c, calls } = stands();
  assert.equal(c.spectating, true);
  assert.equal(c.blocking, true, 'the keys do nothing');
  assert.equal(c.fighting, false);
  assert.equal(c.inBattle, false);
  assert.equal(c.match.begun, true, 'a match that is on is not begun again for them');
  assert.equal(c.foe(99), null);
  assert.equal(c.picked, null);
  assert.equal(c.pick('cal'), false);
  assert.deepEqual(c.queue, { mode: '1v1' });
  c.frameAim(performance.now());
  assert.equal(c.aim, null);
  assert.deepEqual(calls, []);
});

test('the picture is of everybody, drawn back as far as they are apart, or stays with one of them', () => {
  const { c, mmo } = stands();
  const all = c.watching();
  assert.deepEqual([all.id, all.x - C.x, all.z - C.z], [null, 1, 3]);
  c.frameEye(0.016);
  assert.equal(c.draw, 1);
  mmo.game.remotes.get('wv:dan').z = C.z + 16;
  mmo.game.remotes.get('wv:ann').z = C.z - 16;
  for (let i = 0; i < 60; i++) c.frameEye(0.1);
  assert.ok(c.draw > 1.5 && c.draw <= 1.55, 'further back, but never out of the coliseum');
  assert.ok(c.watch(null, 1));
  assert.equal(c.match.watch, 'ann');
  c.frameEye(0.016);
  const near = c.watching();
  assert.equal(near.id, 'wv:ann');
  assert.ok(near.z - C.z > -16, 'the eye goes over to them and does not jump');
  assert.ok(c.watch(null, -1));
  assert.equal(c.match.watch, null, 'all of them comes round too');
  assert.ok(c.watch('dan'));
  assert.equal(c.match.watch, 'dan');
  c.watch('dan');
  assert.equal(c.match.watch, null, 'the same bar again lets go');
  assert.equal(c.watch('nobody'), false);
});

test('a fighter who falls is left after a moment, and one lost to sight is not given away', () => {
  const { c } = stands();
  c.watch('cal');
  c.onHit({ match_id: 'm1', attacker: 'ann', target: 'cal', damage: 180, hp: 0, max_hp: 200, defeated: true });
  assert.equal(c.picture().id, 'wv:cal', 'their fall is seen');
  c.fighter('cal').fellAt -= 5000;
  assert.equal(c.picture().id, 'wv:dan', 'then the one who fights on beside them');
  assert.equal(c.match.shout.title, 'Azure is down to one');
  c.skills.onState({ match_id: 'm1', id: 'dan', on: [['hide', 6000]] });
  assert.equal(c.skills.hidden('dan'), true);
  assert.equal(c.picture().id, null, 'nobody of that team is to be seen, so it is of those who are');
  assert.equal(c.picture().z, C.z);
});

test('cheers go to World 1 one at a time, and take one line however many there are', () => {
  const { c, sent } = stands();
  assert.ok(c.cheer(1));
  assert.equal(c.cheer(0), false);
  assert.deepEqual(sent, [['pvp_cheer', { team: 1 }]]);
  for (const name of ['Eve', 'Fay', 'Gus']) c.onCheer({ match_id: 'm1', team: 1, name });
  c.onCheer({ match_id: 'other', team: 0, name: 'Hal' });
  assert.deepEqual(c.match.feed.filter((r) => r.kind === 'cheer').map((r) => r.who), [{ name: 'Gus', team: 1 }]);
  c.onWatchers({ match_id: 'm1', n: 4 });
  assert.equal(c.match.watchers, 4);
});

test('it neither wins nor loses for them, and a lost connection keeps no place in the stands', () => {
  const { c, calls } = stands();
  c.onResult({ match_id: 'm1', winner: 0, fighters: FIGHTERS.map((f) => ({ ...f, standing: f.team === 0 })), exit_in: 90000 });
  assert.equal(c.match.result.won, null);
  assert.equal(c.match.result.mine, null);
  assert.ok(c.watching(), 'the winners stay in the picture');
  const other = stands();
  other.c.onDrop(true);
  assert.equal(other.c.match, null);
  assert.equal(other.c.lost, null);
  assert.deepEqual(other.calls.map((x) => x[0]), ['leave', 'toast']);
  assert.deepEqual(calls, []);
});

test('hunters who are free hear that a match has begun, and going to watch asks World 1', () => {
  const { c, sent } = stands();
  c.onBegun({ match_id: 'm2', mode: '1v1', kind: 'duel', names: [['Ann'], ['Bea']] });
  assert.equal(c.begun, null, 'not while watching another');
  c.onEnd();
  c.onBegun({ match_id: 'm2', mode: '1v1', kind: 'duel', names: [['Ann'], ['Bea']] });
  assert.deepEqual(begunLine(c.begun), { title: 'Ann and Bea are fighting', line: 'A friendly duel in the Colosseum.' });
  assert.deepEqual(begunLine({ mode: '3v3', kind: 'ranked', names: [['A', 'B', 'C'], ['D', 'E', 'F']] }), { title: 'A, B and C fight D, E and F', line: 'A ranked 3v3 in the Colosseum.' });
  c.spectate(c.begun.id);
  assert.equal(c.begun, null);
  c.spectate();
  assert.deepEqual(sent, [['pvp_watch', { id: 'm2' }], ['pvp_watch', { show: true }]]);
});

test('watching asks no level, but not in the middle of something else', () => {
  assert.deepEqual(watchState({ connected: true }), { ok: true, note: '' });
  assert.match(watchState({ connected: true, queue: { mode: '2v2' } }).note, /keep your place on the 2v2 list/);
  assert.equal(watchState({}).ok, false);
  for (const more of [{ match: {} }, { offer: {} }, { dead: true }]) assert.equal(watchState({ connected: true, ...more }).ok, false);
  assert.equal(kindName({ kind: 'gauntlet', bout: 4, of: 10 }), 'Gauntlet, bout 4 of 10');
  assert.equal(matchName({ kind: 'show', mode: '2v2', practice: 'hard', friendly: true }), "Champions' bout · 2v2");
});

test('from the stands the results offer another of the champions\' bouts, or say what comes next', () => {
  assert.equal(seenState({ kind: 'show' }).label, 'Watch another bout');
  const fighters = new Map(FIGHTERS.map((f) => [f.id, f]));
  assert.deepEqual(seenState({ kind: 'ranked', fighters, result: {} }), { ok: false, label: '', note: '' });
  assert.match(seenState({ kind: 'duel', fighters, result: {} }).note, /you will see it/);
  assert.equal(seenState({ kind: 'duel', fighters, result: { again: { ids: ['cal'] } } }).note, 'Cal would fight again.');
  assert.equal(seenState({ kind: 'duel', fighters, result: { again: { gone: true, ids: [] } } }).note, '');
});

const lost = (more = {}, foe = {}) => ({
  winner: 1,
  fighters: [
    { id: 'me', name: 'Ann', team: 0, taken: 100, dealt: 40, strikes: 6, hits: 4, casts: 4, evades: 1, shrines: 0, dealt_by: [{ k: 'weapon', n: 40, hits: 4 }], hurt_by: [{ by: 'foe', k: 'weapon', n: 100, hits: 6 }], felled: { by: 'foe', k: 'weapon', n: 12 }, ...more },
    { id: 'foe', name: 'Bea', team: 1, taken: 40, dealt: 100, strikes: 6, hits: 6, casts: 0, evades: 0, shrines: 0, dealt_by: [{ k: 'weapon', n: 100, hits: 6 }], hurt_by: [{ by: 'me', k: 'weapon', n: 40, hits: 4 }], felled: null, ...foe },
  ],
});

test('whoever lost is told the plainest thing to do otherwise, and whoever won nothing', () => {
  const hurt = (k, n = 100, hits = 5) => [{ by: 'foe', k, n, hits }];
  assert.equal(advice(lost(), 'foe'), '');
  assert.equal(advice({ ...lost({ left: true }) }, 'me'), '');
  assert.match(advice(lost({ felled: { by: null, k: 'sudden', n: 8 } }), 'me'), /four minutes/);
  assert.match(advice(lost({ strikes: 0, casts: 0 }), 'me', { strike: 'J' }), /never struck back.*press J/);
  assert.match(advice(lost({ hurt_by: hurt('meteor') }), 'me'), /^Meteor did the most harm.*step out/);
  assert.match(advice(lost({ evades: 0 }), 'me', { evade: 'Space' }), /Press Space/);
  assert.match(advice(lost({ hurt_by: hurt('shot') }), 'me'), /from afar/);
  assert.match(advice(lost({ hurt_by: hurt('fireball') }), 'me'), /from afar/);
  assert.match(advice(lost({ casts: 1 }), 'me'), /only 1 skill\./);
  assert.match(advice(lost({}, { shrines: 2 }), 'me'), /Azure took more shrines/);
  assert.match(advice(lost({ hits: 1 }), 'me'), /Fewer than half/);
  assert.match(advice(lost(), 'me'), /It was close/);
});

test('the results tell what hit whom, by name when there were several', (t) => {
  globalThis.document = { createElement: () => ({ getContext: () => null }) };
  t.after(() => { delete globalThis.document; });
  const html = storyHtml(lost(), 'me', { me: 'me' });
  assert.match(html, /What hit you<span>100/);
  assert.match(html, /You fell to Bea's plain strike, for 12\./);
  assert.match(html, /Next time/);
  assert.doesNotMatch(html, /Bea · /);
  const theirs = storyHtml(lost(), 'foe', { me: 'me' });
  assert.match(theirs, /What Bea dealt<span>100/);
  assert.doesNotMatch(theirs, /Next time|fell/);
  const three = lost();
  three.fighters.push({ id: 'x', name: '<b>Max', team: 1, taken: 0, dealt: 0, dealt_by: [], hurt_by: [], felled: null });
  three.fighters[0].hurt_by.push({ by: 'x', k: 'burn', n: 9, hits: 3 });
  assert.match(storyHtml(three, 'me', { me: 'me' }), /&lt;b&gt;Max · 3 hits/);
  assert.match(storyHtml(three, 'x', {}), /Nothing/);
  assert.equal(storyHtml({ fighters: [{ id: 'old', team: 0 }] }, 'old'), '', 'a World 1 from before says nothing of it');
  assert.deepEqual(['weapon', 'burn', 'sudden', 'cleave', '?'].map(woundName), ['Weapon strikes', 'Flames', 'Sudden death', 'Cleave', 'A blow']);
});
