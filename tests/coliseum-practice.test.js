import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CHAMPIONS, CHAMPION_SKILLS } from '../src/data/champions.js';
import { HAIR_COLORS, HAIR_STYLES, SKINS, TUNICS } from '../src/systems/roster.js';
import { MmoClient } from '../src/net/mmo.js';
import { againState, matchName, signUpState, EVENTS } from '../src/ui/coliseum.js';
import { championLook, practiceState, readPractice, writePractice } from '../src/ui/coliseumPractice.js';

/** Practice on the hunter's side: what the page offers, what it remembers, and a place on a list kept through it. */

const src = (path) => readFileSync(new URL(`../src/${path}`, import.meta.url), 'utf8');
const shelf = (kept = {}) => ({ getItem: (k) => kept[k] ?? null, setItem: (k, v) => { kept[k] = v; } });
const party = (n, leader = 'me') => ({ leader, members: Array.from({ length: n }, (_, i) => ({ id: i ? `p${i}` : 'me' })) });

test('every champion has a face any screen can draw', () => {
  for (const c of CHAMPIONS) {
    for (const [part, list] of [['skin', SKINS], ['hair', HAIR_COLORS], ['style', HAIR_STYLES], ['tunic', TUNICS]]) assert.ok(c.look[part] < list.length, `${c.name}: ${part}`);
    const look = championLook(c);
    assert.equal(look.skin, SKINS[c.look.skin]);
    assert.equal(look.cls, c.cls);
  }
  assert.equal(new Set(CHAMPIONS.map((c) => JSON.stringify(c.look))).size, CHAMPIONS.length, 'no two alike');
});

test('the page remembers what was practiced last, and starts over from anything it cannot read', () => {
  const kept = {};
  const store = shelf(kept);
  assert.deepEqual(readPractice(store), { mode: '1v1', skill: 'even', who: null });
  writePractice({ mode: '3v3', skill: 'hard', who: 'nix' }, store);
  assert.deepEqual(readPractice(store), { mode: '3v3', skill: 'hard', who: 'nix' });
  for (const bad of ['{', 'null', '[]', '{"mode":"9v9","skill":"mad","who":"nobody"}']) assert.deepEqual(readPractice(shelf({ 'mg-pvp-practice': bad })), { mode: '1v1', skill: 'even', who: null }, bad);
  assert.deepEqual(readPractice({ getItem() { throw new Error('blocked'); } }), { mode: '1v1', skill: 'even', who: null });
  assert.doesNotThrow(() => writePractice({}, { setItem() { throw new Error('full'); } }));
  assert.equal(CHAMPION_SKILLS.length, 3);
});

test('the button says who will be fought, and why it cannot be pressed', () => {
  const at = { me: 'me', connected: true };
  assert.deepEqual(practiceState({ mode: '1v1', who: 'nix' }, at), { ok: true, label: 'Fight Nix', note: '' });
  assert.equal(practiceState({ mode: '1v1', who: null }, at).label, 'Fight a champion');
  assert.equal(practiceState({ mode: '1v1' }, {}).ok, false, 'not without World 1');
  for (const no of [{ match: {} }, { offer: {} }, { dead: true }]) assert.equal(practiceState({ mode: '1v1' }, { ...at, ...no }).ok, false);
  assert.match(practiceState({ mode: '1v1' }, { ...at, level: 19 }).note, /opens at level 20\. You are level 19/);
  assert.equal(practiceState({ mode: '1v1' }, { ...at, level: 20 }).ok, true);
  assert.match(practiceState({ mode: '2v2' }, at).note, /champion fights beside you/);
  assert.match(practiceState({ mode: '3v3' }, at).note, /Two champions/);
  // A hunter who waits for a match may practice meanwhile; a party cannot, one of them is on a list.
  const waiting = { ...at, queue: { mode: '2v2' } };
  assert.deepEqual([practiceState({ mode: '1v1' }, waiting).ok, practiceState({ mode: '1v1' }, waiting).note], [true, 'You keep your place on the 2v2 list.']);
  assert.equal(signUpState(EVENTS[0], waiting).ok, false);
  assert.equal(practiceState({ mode: '2v2' }, { ...waiting, party: party(2) }).ok, false);
  // A party goes in together, on its leader's word.
  assert.deepEqual(practiceState({ mode: '2v2' }, { ...at, party: party(2) }), { ok: true, label: 'Take your party in', note: 'Your party is a full team.' });
  assert.match(practiceState({ mode: '3v3' }, { ...at, party: party(2) }).note, /fills the last place/);
  assert.equal(practiceState({ mode: '2v2' }, { ...at, party: party(2, 'p1') }).ok, false);
  assert.equal(practiceState({ mode: '2v2' }, { ...at, party: party(3) }).ok, false);
  assert.equal(practiceState({ mode: '1v1' }, { ...at, party: party(3) }).ok, true, 'a party does not keep anybody from a 1v1');
});

const fighter = (id, name, team, more = {}) => ({ id, name, team, level: 5, hp: 40, max_hp: 40, ...more });
function client() {
  const mmo = new MmoClient({ enterPvpArenaFromServer() {}, leavePvpArenaFromServer() {}, remotes: new Map(), player: { pos: { x: 0, y: 0, z: 0 }, hp: 40 }, hud: { toast() {} } }, null, { WebSocket: class {}, url: 'ws://local', token: 'test' });
  mmo.you = { id: 'me' };
  mmo.handle = (msg) => mmo.onFrame(JSON.stringify({ v: 1, ...msg }));
  return mmo;
}
const start = (more = {}) => ({ type: 'pvp_match_start', match_id: 'm1', mode: '1v1', team: 0, arena: 'grand', friendly: true, practice: 'hard', starts_in: 0, sudden_in: 240000, fighters: [fighter('me', 'Ann', 0), fighter('c_nix_1', 'Nix', 1, { champion: 'nix', title: 'Quickfingers' })], ...more });

test('a place on the list outlives practice, and a real match ends the wait', () => {
  const mmo = client();
  const c = mmo.coliseum;
  mmo.handle({ type: 'pvp_queue', status: 'queued', mode: '1v1', party_size: 1 });
  mmo.handle(start());
  assert.equal(c.match.practice, 'hard');
  assert.equal(c.fighter('c_nix_1').champion, 'nix');
  assert.deepEqual([c.queue?.mode, mmo.pvpQueueMode], ['1v1', '1v1']);
  mmo.handle({ type: 'pvp_match_found', proposal_id: 'p1', mode: '1v1', required: 2, expires_in: 20000 });
  assert.ok(c.match && c.offer, 'offered over the practice');
  mmo.handle({ type: 'pvp_queue', status: 'queued', mode: '1v1', party_size: 1 });
  mmo.handle({ type: 'pvp_match_end', match_id: 'm1' });
  assert.deepEqual([c.match, c.queue?.mode, mmo.pvpQueueMode], [null, '1v1', '1v1'], 'still on the list, back in town');
  mmo.handle(start({ match_id: 'm2', friendly: false, practice: undefined, fighters: [fighter('me', 'Ann', 0), fighter('foe', 'Cal', 1)] }));
  assert.deepEqual([c.match.practice, c.queue, mmo.pvpQueueMode], [null, null, null]);
});

test('a call to arms is heard through practice and through nothing else', () => {
  const call = { type: 'pvp_call', mode: '2v2', waiting: 1, needed: 4 };
  for (const [more, heard] of [[{}, true], [{ practice: undefined }, false]]) {
    const mmo = client();
    mmo.handle(start(more));
    mmo.handle(call);
    assert.equal(!!mmo.coliseum.call, heard);
  }
});

test('the leader who takes a party in has answered already', () => {
  const mmo = client();
  mmo.handle({ type: 'pvp_match_found', proposal_id: 'p1', mode: '2v2', practice: 'even', answered: true, required: 2, expires_in: 20000 });
  assert.deepEqual([mmo.coliseum.offer.answered, mmo.coliseum.offer.practice], [true, 'even']);
});

test('after practice: again at once alone, or once the party has asked', () => {
  const match = (fighters, ids) => ({ practice: 'easy', friendly: true, mode: '2v2', team: 0, fighters: new Map(fighters.map((f) => [f.id, f])), result: { again: ids ? { ids } : null } });
  const me = fighter('me', 'Ann', 0), pal = fighter('pal', 'Bea', 0), side = fighter('c_1', 'Brida', 0, { champion: 'brida' }), foe = fighter('c_2', 'Nix', 1, { champion: 'nix' });
  assert.equal(matchName(match([me, foe])), 'Practice · Easy');
  assert.equal(matchName({ friendly: true, mode: '1v1' }), 'Friendly duel');
  assert.equal(matchName({ mode: '3v3' }), '3v3');
  assert.deepEqual(againState(match([me, side, foe]), { me: 'me' }), { ok: true, label: 'Fight again', note: '' });
  assert.deepEqual(againState(match([me, pal, foe], ['pal']), { me: 'me' }), { ok: true, label: 'Fight again', note: 'Your party wants to go again.' });
  assert.deepEqual(againState(match([me, pal, foe], ['me']), { me: 'me' }), { ok: false, label: 'Fight again', note: 'Waiting for Bea.' });
});

test('nobody takes a champion for a hunter: they are marked, and there is nobody to befriend or trade with', () => {
  const ui = src('ui/coliseum.js');
  assert.ok(ui.match(/championMark\(f\)/g).length >= 3, 'the opening, the bars and the results');
  assert.match(src('social/ui.js'), /coliseum\?\.fighter\?\.\(player\.id\)\?\.champion \|\| game\?\.mmo\?\.finder\?\.isChampion\(player\.id\)\) return;/);
  assert.doesNotMatch(src('ui/coliseumPractice.js'), /Object\.hasOwn|randomUUID/);
});
