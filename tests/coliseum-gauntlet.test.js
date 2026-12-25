import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ARENA_CENTRE } from '../src/data/arenas.js';
import { GAUNTLET_BOUTS, gauntletCard, normalizeGauntlet } from '../src/data/gauntlet.js';
import { COLISEUM_TITLES, FIELD_TITLES, pvpTitle } from '../src/data/pvpTitles.js';
import { holdStateOf, worldHoldState } from '../src/net/worldHold.js';
import { normalizePlayer } from '../src/net/worldView.js';
import { Coliseum } from '../src/systems/coliseum.js';
import { againState, matchName } from '../src/ui/coliseum.js';
import { gauntletResult, gauntletState, spell, trackHtml } from '../src/ui/coliseumGauntlet.js';
import { standingsHtml } from '../src/ui/coliseumRecord.js';

/** The Gauntlet on the screen, and a match that outlives a lost connection. */

const src = (path) => readFileSync(new URL(`../src/${path}`, import.meta.url), 'utf8');
const card = gauntletCard('2026-W52');
const FIGHTERS = [
  { id: 'me', name: 'Ann', team: 0, level: 20, hp: 200, max_hp: 200 },
  { id: 'foe', name: 'Cal', team: 1, level: 20, hp: 180, max_hp: 200 },
];
const START = { match_id: 'm1', mode: '1v1', team: 0, arena: 'grand', arena_name: 'Gilantre Grand Coliseum', fighters: FIGHTERS, starts_in: 0, sudden_in: 240000 };

function match(start = START, extra = {}) {
  const calls = [];
  const sent = [];
  const mmo = {
    you: { id: 'me' }, pvpMatchId: start.match_id, pvpTeam: 0, pvpSeatMs: 45_000, nearby: new Map(), sendPvp: (type, data) => { sent.push([type, data]); return true; },
    game: {
      player: { pos: { x: ARENA_CENTRE.x, y: ARENA_CENTRE.y, z: ARENA_CENTRE.z }, hp: 200, setState(s) { this.state = s; } }, remotes: new Map(), pvpHome: { x: 1, z: 2 },
      enterPvpArenaFromServer: (m) => calls.push(['enter', m.match_id]), leavePvpArenaFromServer: (m) => calls.push(['leave', m.return_pose, m.hp]), hud: { toast: (s) => calls.push(['toast', s]) },
    },
    ...extra,
  };
  const c = new Coliseum(mmo);
  c.onStart(start);
  calls.length = 0;
  return { c, mmo, calls, sent };
}

test('a lost connection holds the match on the screen, and the hunter takes it up again where World 1 says', () => {
  const { c, mmo, calls } = match();
  c.onDrop(true);
  mmo.you = null;
  assert.ok(c.lost && c.match, 'the match is still there');
  assert.equal(c.me, 'me', 'and the hunter is still somebody in it');
  assert.equal(c.blocking, true, 'but does not run about in it alone');
  assert.deepEqual(calls, []);
  // The one window for a lost connection says what is true of a match: nobody waits for the hunter there.
  const hold = (seatMs) => worldHoldState({ started: true, everOnline: true, status: 'reconnecting', seatMs });
  assert.match(hold(c.seatLeft).message, /fight goes on without you, and your place is kept for 45 more seconds/);
  assert.match(hold(0).message, /nothing is gained or lost/);
  assert.match(holdStateOf({ started: true, worldView: { status: 'reconnecting' }, mmo: { coliseum: c } }, { search: '?mmo=1', everOnline: true }).message, /your place is kept/);
  mmo.you = { id: 'me' };
  assert.equal(c.onWelcome('m1', { pose: { x: 5, z: 5 } }), true);
  c.onStart({ ...START, rejoin: true, ran_for: 20_000, sudden_in: 220_000, fighters: [{ ...FIGHTERS[0], hp: 120 }, { ...FIGHTERS[1], away_for: 9000 }] });
  assert.equal(c.lost, null);
  assert.equal(c.blocking, false);
  assert.equal(c.match.begun, true, 'nobody hears the gong twice');
  assert.equal(c.fighter('me').hp, 120);
  assert.ok(c.fighter('foe').awayUntil > 0, 'and who else is away is known');
  assert.deepEqual(calls.map((x) => x[0]), ['enter', 'toast']);
});

test('a hunter who had fallen comes back fallen', () => {
  const { c, mmo } = match();
  c.onDrop(true);
  c.onWelcome('m1');
  c.onStart({ ...START, mode: '2v2', rejoin: true, ran_for: 20_000, fighters: [{ ...FIGHTERS[0], hp: 0, out: true }, FIGHTERS[1], { id: 'pal', name: 'Bo', team: 0, hp: 9, max_hp: 200 }] });
  assert.equal(c.fighter('me').out, true);
  assert.equal(mmo.game.player.dead, true);
  assert.equal(c.inBattle, false);
  assert.ok(c.match.fellAt, 'their camera goes to a teammate');
});

test('home it is when World 1 no longer has the match, when time is up, or when nobody is going to reconnect', () => {
  let m = match();
  m.c.onDrop(true);
  assert.equal(m.c.onWelcome(null, { pose: { x: 5, z: 6 }, you: { hp: 77 } }), false);
  assert.deepEqual(m.calls[0], ['leave', { x: 5, z: 6 }, 77]);
  assert.equal(m.c.match, null);
  assert.equal(m.mmo.pvpMatchId, null);
  m = match();
  m.c.onDrop(true);
  m.c.lapse();
  assert.ok(m.c.match, 'not before their time');
  m.c.lost.until = 0;
  m.c.lapse();
  assert.equal(m.c.match, null);
  assert.deepEqual(m.calls[0], ['leave', { x: 1, z: 2 }, 200]);
  m = match();
  m.c.onDrop(false);
  assert.equal(m.c.match, null, 'signed in somewhere else, say');
  m = match(START, { pvpSeatMs: 0 });
  m.c.onDrop(true);
  assert.equal(m.c.match, null, 'a World 1 that keeps no place');
  assert.match(m.calls.at(-1)[1], /and the match with it/);
});

test('another fighter\'s lost connection is told, and their coming back', () => {
  const { c } = match();
  c.onAway({ type: 'pvp_away', match_id: 'm1', id: 'foe', for_ms: 45_000 });
  assert.ok(c.fighter('foe').awayUntil > 40_000);
  c.onAway({ type: 'pvp_back', match_id: 'm1', id: 'foe' });
  assert.equal(c.fighter('foe').awayUntil, 0);
  assert.deepEqual(c.match.feed.map((r) => r.kind), ['away', 'back']);
  c.onAway({ type: 'pvp_back', match_id: 'm1', id: 'me' });
  assert.equal(c.match.feed.length, 2, 'nobody is told of themselves');
});

test('the way in says which bout is next, and why not when it is shut', () => {
  const on = { connected: true, level: 20 };
  assert.deepEqual(gauntletState({ run: null, card }, on), { ok: true, label: 'Enter the Gauntlet', note: '' });
  assert.match(gauntletState({ run: { won: 3 }, card }, on).label, /^Fight bout 4: /);
  assert.match(gauntletState({ run: null, card }, { ...on, queue: { mode: '2v2' } }).note, /keep your place on the 2v2 list/);
  for (const no of [{ connected: false }, { ...on, level: 19 }, { ...on, match: {} }, { ...on, offer: {} }, { ...on, dead: true }]) assert.equal(gauntletState({ run: null, card }, no).ok, false);
  assert.equal(spell(60_000 * 60 * 62), '2 days 14 hours');
  assert.equal(spell(60_000 * 60), '1 hour');
  assert.equal(spell(1), '1 minute');
});

test('the results tell of the run: the next champion, the end of it, and a title the moment it is won', () => {
  const record = normalizeGauntlet({ week: '2026-W52', won: 5, ms: 100_000, top: 5, topMs: 100_000 });
  const mid = { n: 5, of: 10, won: 5, ms: 100_000, over: false, best: true, record, titles: ['sandtested'], next: { n: 6, champion: 'nix', name: 'Nix', title: 'the Quick', arena: 'grand', arena_name: 'Gilantre Grand Coliseum', skill: 'even' } };
  const html = gauntletResult(mid);
  assert.match(html, /Bout 5 is yours/);
  assert.match(html, /Next: Nix the Quick in Gilantre Grand Coliseum\. An even fight/);
  assert.match(html, /Title earned: <b>the Sand-Tested/);
  assert.equal((trackHtml(5).match(/class="won"/g) || []).length, 5);
  const m = { gauntlet: { n: 5, of: 10 }, practice: 'even', friendly: true, fighters: new Map(), result: { gauntlet: mid } };
  assert.equal(matchName(m), 'Gauntlet · bout 5 of 10');
  assert.equal(againState(m, { me: 'me' }).label, 'Fight Nix');
  const lost = { ...mid, n: 6, over: true, best: false, titles: [], next: undefined };
  assert.match(gauntletResult(lost), /Your run ends at bout 6/);
  assert.match(gauntletResult(lost), /class="lost"/);
  assert.equal(againState({ ...m, result: { gauntlet: lost } }, { me: 'me' }).label, 'Start a new run');
  assert.match(gauntletResult({ ...lost, n: 10, won: 10 }), /You have beaten the Gauntlet/);
});

test('a result is the run\'s new state on the board, before the hunter is even home', () => {
  const { c, mmo } = match({ ...START, practice: 'easy', friendly: true, gauntlet: { n: 1, of: 10, won: 0, ms: 0 } });
  c.onStatus({ waiting: {}, fighting: {}, gauntlet: { week: '2026-W52', ends_in: 1000, record: normalizeGauntlet(null), run: null } });
  const record = normalizeGauntlet({ week: '2026-W52', won: 1, ms: 9000 });
  c.onResult({ match_id: 'm1', winner: 0, fighters: [], gauntlet: { n: 1, of: 10, won: 1, ms: 9000, over: false, best: true, record, titles: [] } });
  assert.equal(c.gauntlet.run.won, 1);
  assert.equal(mmo.you.pvp_gauntlet.won, 1);
});

test('the Gauntlet\'s board counts bouts and time; its titles are drawn under a hunter\'s name on every screen', () => {
  const html = standingsHtml({ rows: [{ place: 1, name: '<Ann>', cls: 'mage', points: 1000, won: 7, ms: 252_000, me: true }], you: null }, 'gauntlet');
  assert.match(html, /&lt;Ann&gt;/);
  assert.match(html, /<b>7<\/b> of 10/);
  assert.match(html, /4:12/);
  assert.match(standingsHtml({ rows: [] }, 'gauntlet'), /Nobody has won a bout this week/);
  assert.equal(GAUNTLET_BOUTS, 10);
  for (const t of [...COLISEUM_TITLES, ...FIELD_TITLES]) {
    assert.equal(pvpTitle(t.id), t);
    assert.equal(normalizePlayer({ id: 'x', name: 'X', title: t.id }).title, t.id);
  }
  assert.equal(normalizePlayer({ id: 'x', name: 'X', title: 'king' }).title, null);
  assert.match(src('net/worldView.js'), /pvpTitle\(row\.title\)\?\.name/);
});
