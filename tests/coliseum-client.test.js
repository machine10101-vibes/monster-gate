import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ARENAS, ARENA_CENTRE, TEAM_NAMES, arenaBlocked } from '../src/data/arenas.js';
import { Coliseum, REVEAL_LEAVES_MS } from '../src/systems/coliseum.js';
import { Targeting } from '../src/systems/targeting.js';
import { EVENTS, endLine, mmss, put, resultTeams, signUpState } from '../src/ui/coliseum.js';
import { practiceState } from '../src/ui/coliseumPractice.js';
import { bracketTeam } from '../src/ui/pvp.js';
import { buildColosseum } from '../src/world/colosseum.js';

/** The hunter's side of the Colosseum: what the board offers, and what a match looks like from inside it. */

const src = (path) => readFileSync(new URL(`../src/${path}`, import.meta.url), 'utf8');
const FIGHTERS = [
  { id: 'me', name: 'Ann', team: 0, level: 5, hp: 40, max_hp: 40 },
  { id: 'pal', name: 'Bea', team: 0, level: 5, hp: 40, max_hp: 40 },
  { id: 'foe', name: 'Cal', team: 1, level: 5, hp: 40, max_hp: 40 },
  { id: 'far', name: 'Dan', team: 1, level: 5, hp: 40, max_hp: 40 },
];
const START = { match_id: 'm1', mode: '2v2', team: 0, arena: 'grand', arena_name: 'Gilantre Grand Coliseum', fighters: FIGHTERS, starts_in: 0, sudden_in: 240000 };

/** A match without a screen: the Coliseum with only what its rules read. */
function match(start = START, extra = {}) {
  const calls = [];
  const mmo = {
    you: { id: 'me' }, pvpMatchId: start.match_id, pvpTeam: start.team, nearby: new Map(),
    game: { player: { pos: { x: ARENA_CENTRE.x, y: ARENA_CENTRE.y, z: ARENA_CENTRE.z + 12 }, hp: 40 }, remotes: new Map(), enterPvpArenaFromServer: () => calls.push('enter'), leavePvpArenaFromServer: () => calls.push('leave'), ...extra },
  };
  const c = new Coliseum(mmo);
  c.onStart(start);
  const near = (id, lx, lz, more = {}) => mmo.nearby.set(id, { id, zone: `colosseum:${start.match_id}`, pvp_team: FIGHTERS.find((f) => f.id === id).team, x: ARENA_CENTRE.x + lx, z: ARENA_CENTRE.z + lz, ...more });
  return { c, mmo, calls, near };
}

test('the board says who can sign up for what', () => {
  const [solo, pairs, trios] = EVENTS;
  const at = { me: 'a', connected: true };
  const party = (n, leader = 'a') => ({ leader, members: Array.from({ length: n }, (_, i) => ({ id: String(i) })) });
  assert.deepEqual(EVENTS.map((e) => e.mode), ['1v1', '2v2', '3v3']);
  assert.equal(signUpState(solo, {}).ok, false, 'not without World 1');
  assert.equal(signUpState(solo, at).ok, true);
  assert.equal(signUpState(solo, { ...at, party: party(3) }).ok, true, 'a party does not keep anybody from a duel');
  assert.match(signUpState(pairs, at).note, /given a partner/);
  assert.match(signUpState(trios, at).note, /given a team/);
  assert.match(signUpState(trios, { ...at, party: party(2) }).note, /one more/);
  assert.equal(signUpState(trios, { ...at, party: party(3) }).ok, true);
  assert.equal(signUpState(pairs, { ...at, party: party(3) }).ok, false, 'three do not fit in a team of two');
  assert.equal(signUpState(pairs, { ...at, party: party(2, 'b') }).ok, false, 'the leader signs a party up');
  assert.equal(signUpState(solo, { ...at, queue: { mode: '3v3' } }).ok, false, 'one list at a time');
  assert.equal(signUpState(solo, { ...at, dead: true }).ok, false);
  assert.deepEqual(signUpState(solo, { ...at, level: 19 }), { ok: false, label: 'Level 20', note: 'You are level 19.' });
  assert.equal(signUpState(solo, { ...at, level: 20 }).ok, true);
});

test('the character screen agrees with the board about who fights', () => {
  assert.deepEqual(bracketTeam('3v3', 'Ann', null), { ready: true, names: ['Ann'], note: 'Sign up alone and be given a team.' });
  const two = { you: 'a', leader: 'a', members: [{ id: 'a', name: 'Ann' }, { id: 'b', name: 'Bea' }] };
  assert.equal(bracketTeam('3v3', 'Ann', two).ready, true);
  assert.equal(bracketTeam('2v2', 'Ann', two).note, 'You lead this team.');
  assert.equal(bracketTeam('2v2', 'Ann', { ...two, members: [...two.members, { id: 'c', name: 'Cal' }] }).ready, false);
});

test('a sign-up, its wait, a ready check nobody answered and the list again', () => {
  const c = new Coliseum({ you: { id: 'me' }, nearby: new Map(), game: null });
  c.onQueue({ mode: '2v2', status: 'queued', party_size: 1, waited_ms: 5000 });
  c.onWaiting({ mode: '2v2', waiting: 3, needed: 4 });
  c.onWaiting({ mode: '1v1', waiting: 1, needed: 2 });
  assert.equal(c.queue.waiting, 3);
  assert.ok(performance.now() - c.queue.since >= 5000, 'the wait is counted from when they signed up');
  c.onFound({ proposal_id: 'p', mode: '2v2', required: 4, expires_in: 20000 });
  c.onConfirmation({ proposal_id: 'other', accepted: 4, required: 4 });
  assert.equal(c.offer.accepted, 0);
  c.onConfirmation({ proposal_id: 'p', accepted: 2, required: 4 });
  assert.equal(c.offer.accepted, 2);
  c.onQueue({ mode: '2v2', status: 'queued', message: 'You are first in line.' });
  assert.equal(c.offer, null);
  assert.equal(c.queue.note, 'You are first in line.');
  c.onQueue({ status: 'cancelled' });
  assert.equal(c.queue, null);
});

test('hunters are held at the gate through the countdown, and again while they read the results', () => {
  const { c } = match({ ...START, starts_in: 9000 });
  assert.ok(REVEAL_LEAVES_MS >= 3000, 'the sand is seen for the whole of three, two, one');
  assert.equal(c.blocking, true);
  c.match.startsAt = performance.now() - 10;
  assert.equal(c.blocking, false);
  c.onResult({ match_id: 'm1', winner: 0, fighters: [{ id: 'me', team: 0, standing: true, points_before: 1000, points: 1016 }] });
  assert.equal(c.match.result.won, true);
  assert.equal(c.blocking, true);
  c.hideResults();
  assert.equal(c.blocking, false, 'they may look round the arena');
  c.onEnd();
  assert.equal(c.match, null);
});

test('blows, falls and leaving are counted for each fighter', () => {
  const { c } = match();
  c.onHit({ match_id: 'm1', attacker: 'pal', target: 'foe', damage: 12, hp: 28, max_hp: 40 });
  assert.equal(c.fighter('foe').hp, 28);
  c.onHit({ match_id: 'another', attacker: 'pal', target: 'foe', damage: 12, hp: 0, defeated: true });
  assert.equal(c.fighter('foe').hp, 28, 'another match is none of ours');
  c.onHit({ match_id: 'm1', attacker: 'pal', target: 'foe', damage: 28, hp: 0, defeated: true });
  assert.equal(c.standing(1), 1);
  c.onOut({ id: 'far' });
  assert.equal(c.standing(1), 0);
  assert.equal(c.fighter('far').left, true);
  assert.deepEqual(c.match.feed.map((r) => r.kind), ['kill', 'left']);
  assert.equal(c.match.feed[0].by.name, 'Bea');
});

test('a hunter who fell watches a teammate who has not', () => {
  const { c, mmo } = match();
  const pal = { ready: true, name: 'Bea', x: 1, y: 2, z: 3 };
  mmo.game.remotes.set('wv:pal', pal);
  assert.equal(c.watching(), null, 'not while they fight themselves');
  c.onHit({ match_id: 'm1', attacker: 'foe', target: 'me', damage: 40, hp: 0, defeated: true });
  assert.equal(c.watching(), null, 'first they see themselves fall');
  c.match.fellAt -= 3000;
  assert.equal(c.watching(), pal);
  c.onHit({ match_id: 'm1', attacker: 'foe', target: 'pal', damage: 40, hp: 0, defeated: true });
  assert.equal(c.watching(), null);
});

test('a right click on a hunter evades while the fight is on, and opens their menu outside it', () => {
  const { c, mmo } = match({ ...START, starts_in: 9000 });
  const opened = [];
  const foe = { id: 'wv:foe', name: 'Cal' };
  const game = { ...mmo.game, mmo: { coliseum: null }, social: { openHunterMenu: (who) => opened.push(who.name) } };
  const targeting = new Targeting(game);
  targeting.pick = () => ({ kind: 'hunter', ref: foe });

  assert.equal(targeting.rightClick(1, 1), true, 'out in the world it is the menu');
  game.mmo.coliseum = c;
  targeting.clear();
  assert.equal(targeting.rightClick(1, 1), false, 'no menu may be left open over the hunter when the gates part');
  c.match.startsAt = performance.now() - 10;
  c.match.begun = true;
  assert.equal(targeting.rightClick(1, 1), false, 'unclaimed, so the click is the evade');
  assert.equal(targeting.current, null, 'and whom they strike is not changed by it');
  assert.deepEqual(opened, ['Cal']);

  c.onHit({ match_id: 'm1', attacker: 'foe', target: 'me', damage: 40, hp: 0, defeated: true });
  assert.equal(targeting.rightClick(1, 1), true, 'the fallen have nothing to evade');
  c.onResult({ match_id: 'm1', winner: 0, fighters: [{ id: 'me', team: 0, standing: false, points_before: 1000, points: 1016 }] });
  assert.equal(targeting.rightClick(1, 1), true);
  assert.deepEqual(opened, ['Cal', 'Cal', 'Cal']);
});

test('a blow goes to the nearest opponent in reach and in sight, never to a friend, the fallen or through a wall', () => {
  const { c, mmo, near } = match();
  near('pal', 0, 11);
  assert.equal(c.foe(13), null, 'a friend is not a target');
  near('foe', 0, 9);
  near('far', 1, 8);
  assert.equal(c.foe(13).id, 'foe');
  assert.equal(c.foe(2), null, 'out of reach');
  mmo.game.targeting = { hunter: { id: 'wv:far' } };
  assert.equal(c.foe(13).id, 'far', 'the one the hunter picked comes first');
  c.onHit({ match_id: 'm1', attacker: 'pal', target: 'far', damage: 40, hp: 0, defeated: true });
  assert.equal(c.foe(13).id, 'foe');
  // The Champion's statue stands in the middle of the Grand Coliseum.
  mmo.game.player.pos.z = ARENA_CENTRE.z + 5;
  near('foe', 0, -5);
  assert.equal(c.foe(13), null, 'not through the statue');
});

test('a dropped connection takes the hunter home and ends the match on their screen', () => {
  const { c, mmo, calls } = match();
  c.onDrop();
  assert.deepEqual(calls, ['enter', 'leave']);
  assert.equal(mmo.pvpMatchId, null);
  assert.equal(c.match, null);
});

test('the results put the winners first and say how it ended', () => {
  const f = (id, team, kills, dealt, standing) => ({ id, name: id, team, kills, dealt, standing });
  const r = { winner: 1, reason: 'complete', fighters: [f('a', 0, 1, 50, false), f('b', 0, 0, 80, false), f('c', 1, 0, 10, true), f('d', 1, 2, 60, false)] };
  const teams = resultTeams(r);
  assert.deepEqual(teams.map((t) => [t.name, t.won]), [[TEAM_NAMES[1], true], [TEAM_NAMES[0], false]]);
  assert.deepEqual(teams[0].fighters.map((x) => x.id), ['d', 'c']);
  assert.equal(endLine(r), 'c is the last hunter standing.');
  assert.match(endLine({ ...r, reason: 'forfeit' }), /walked out/);
  assert.match(endLine({ ...r, reason: 'disconnect' }), /connection/);
  assert.equal(mmss(77609), '1:17');
});

test('the ground in the world is the ground World 1 holds hunters to, whichever coliseum was drawn', () => {
  const arena = buildColosseum({ mats: {} });
  for (const plan of ARENAS) {
    arena.choose(plan.id);
    assert.equal(arena.plan.id, plan.id);
    for (let i = 0; i < 400; i++) {
      const a = i * 2.399;
      const r = Math.sqrt(i / 400) * 21;
      const pos = { x: ARENA_CENTRE.x + Math.sin(a) * r, y: ARENA_CENTRE.y, z: ARENA_CENTRE.z + Math.cos(a) * r };
      arena.resolve(pos, 0.45);
      assert.equal(arenaBlocked(plan, pos.x, pos.z, 0.2), false, `${plan.id}: pushed clear at ${pos.x.toFixed(1)}, ${pos.z.toFixed(1)}`);
    }
  }
  assert.equal(arena.heightAt(ARENA_CENTRE.x, ARENA_CENTRE.z), ARENA_CENTRE.y);
  assert.ok(arena.heightAt(ARENA_CENTRE.x + 24, ARENA_CENTRE.z) > ARENA_CENTRE.y + 3, 'the stands rise round it');
  assert.equal(arena.stopsShot(ARENA_CENTRE.x + 25, ARENA_CENTRE.z), true);
});

test('every coliseum has its picture, and a match never saves where it is fought as where the hunter is', () => {
  for (const a of ARENAS) assert.ok(readFileSync(new URL(`../public/coliseums/${a.id}.jpg`, import.meta.url)).length > 20000, a.id);
  const main = src('main.js');
  assert.match(main, /captureHunter[\s\S]{0,900}pvpHome/);
  assert.match(main, /import '\.\/ui\/coliseum\.css'/);
});

test('a new match starts with an empty kill feed', () => {
  // What a node holds and what put() believes it holds never part company, or the last match's falls stay up in the next.
  const node = { dataset: {}, innerHTML: '' };
  put(node, '<p>Dan felled Bea</p>');
  put(node, '');
  assert.equal(node.innerHTML, '');
  const screens = ['coliseum', 'coliseumBits', 'coliseumBattle', 'coliseumNotices', 'coliseumRecord'].map((f) => src(`ui/${f}.js`)).join('\n');
  assert.equal((screens.match(/dataset\.h = /g) || []).length, 1, 'only put() writes the mark');
});

test('audit: an offline or fallen teammate prevents team signup without blocking solo play', () => {
  for (const unavailable of [{ online: false }, { hp: 0 }]) {
    const party = { leader: 'a', you: 'a', members: [{ id:'a', name:'Ann' }, { id:'b', name:'Bea', ...unavailable }] };
    const at = { connected: true, level: 30, me: 'a', party };
    assert.equal(signUpState(EVENTS.find(e => e.size === 1), at).ok, true);
    assert.equal(signUpState(EVENTS.find(e => e.size === 2), at).ok, false);
    assert.equal(bracketTeam('3v3', 'Ann', party).ready, false);
    assert.equal(practiceState({ mode: '2v2' }, at).ok, false);
    assert.equal(practiceState({ mode: '1v1' }, at).ok, true);
  }
});
