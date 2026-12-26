import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ARENA_CENTRE } from '../src/data/arenas.js';
import { recordPvpBattle } from '../src/data/pvpLog.js';
import { hunterMenuItems, worldId } from '../src/social/ui.js';
import { Coliseum, EVADE_GAP_MS } from '../src/systems/coliseum.js';
import { readPvpPrefs, writePvpPref } from '../src/systems/pvpPrefs.js';
import { againState } from '../src/ui/coliseum.js';
import { edgePoint, spread } from '../src/ui/coliseumBattle.js';
import { callLine } from '../src/ui/coliseumNotices.js';
import { ago, battlesHtml, standingsHtml } from '../src/ui/coliseumRecord.js';

/** Getting a fight and what comes of it, on the hunter's side: calls, duels, going again, the standings and the fight's own signs. */

const src = (path) => readFileSync(new URL(`../src/${path}`, import.meta.url), 'utf8');
const F = (id, name, team) => ({ id, name, team, level: 5, hp: 40, max_hp: 40 });
const TEAMS = [F('me', 'Ann', 0), F('pal', 'Bea', 0), F('foe', 'Cal', 1), F('far', 'Dan', 1)];
function hall(fighters = TEAMS, more = {}) {
  const sent = [], said = [];
  const remotes = new Map(fighters.filter((f) => f.id !== 'me').map((f) => [`wv:${f.id}`, { id: `wv:${f.id}`, name: f.name, ready: true, x: 0, y: 0, z: 0 }]));
  const game = { player: { pos: { ...ARENA_CENTRE }, hp: 40 }, remotes, hud: { toast: (t) => said.push(t) }, targeting: { hunter: null, select(_, ref) { this.hunter = ref; } }, enterPvpArenaFromServer() {}, leavePvpArenaFromServer() {} };
  const mmo = { you: { id: 'me' }, nearby: new Map(), game, sendPvp: (type, data = {}) => { sent.push({ type, ...data }); return true; } };
  const c = new Coliseum(mmo);
  const start = () => c.onStart({ match_id: 'm1', mode: `${fighters.length / 2}v${fighters.length / 2}`, team: 0, arena: 'grand', arena_name: 'Grand', fighters, starts_in: 0, sudden_in: 240000, ...more });
  const fell = (by, who) => c.onHit({ attacker: by, target: who, damage: 9, hp: 0, defeated: true });
  return { c, mmo, game, sent, said, start, fell };
}

test('a call to arms is shown to a hunter who is free, and to nobody else', () => {
  const { c, game } = hall();
  game.firstRun = { active: true };
  c.onCall({ mode: '2v2', waiting: 2, needed: 2 });
  assert.equal(c.call, null, 'not to one who is still learning to walk');
  game.firstRun.active = false;
  c.onCall({ mode: '2v2', waiting: 2, needed: 2 });
  assert.deepEqual([c.call.mode, c.call.needed], ['2v2', 2]);
  c.dropCall();
  c.onQueue({ mode: '1v1', status: 'queued', party_size: 1 });
  c.onCall({ mode: '2v2', waiting: 2, needed: 2 });
  assert.equal(c.call, null, 'not to one who is on a list');
  assert.equal(callLine({ mode: '1v1', waiting: 1, needed: 1 }).title, 'A hunter is waiting for a 1v1');
  assert.deepEqual(callLine({ mode: '2v2', waiting: 3, needed: 1 }), { title: '3 hunters are waiting for a 2v2', line: 'One more and the match is on.' });
});

test('a challenge is answered once, and gone when it is taken back', () => {
  const { c, sent, said, game } = hall();
  c.onChallenged({ id: 'd1', status: 'open', from: { name: 'Cal', level: 9, rating: 1000 }, expires_in: 30000 });
  game.voyage = true;
  assert.equal(c.answerChallenge(true), false);
  assert.ok(c.challenged, 'a hunter at sea can still answer when they land');
  game.voyage = null;
  c.answerChallenge(true);
  assert.deepEqual(sent, [{ type: 'pvp_challenge_answer', id: 'd1', accept: true }]);
  assert.equal(c.answerChallenge(true), false);
  c.onChallenged({ id: 'd2', status: 'open', from: { name: 'Cal' } });
  c.onChallenged({ id: 'd1', status: 'gone' });
  assert.equal(c.challenged.id, 'd2', 'an old one going does not take the new one with it');
  c.onChallenged({ id: 'd2', status: 'gone' });
  assert.equal(c.challenged, null);
  c.onChallenge({ id: 'a1', status: 'sent', name: 'Dan', expires_in: 30000 });
  assert.equal(c.challenging.name, 'Dan');
  c.onChallenge({ id: 'a1', status: 'declined', name: 'Dan', message: 'Dan said not now.' });
  assert.equal(c.challenging, null);
  assert.equal(said.at(-1), 'Dan said not now.');
  c.onChallenged({ id: 'd3', status: 'open', from: {} });
  c.onDrop();
  assert.equal(c.challenged, null, 'nothing is left waiting when the connection goes');
});

test('what a hunter wants to hear is kept, and all of it is on until they say otherwise', () => {
  const m = new Map();
  const store = { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k) };
  assert.deepEqual(readPvpPrefs(store), { calls: true, duels: true, watched: true, fill: true });
  assert.deepEqual(writePvpPref('calls', false, store), { calls: false, duels: true, watched: true, fill: true });
  assert.deepEqual(readPvpPrefs(store), { calls: false, duels: true, watched: true, fill: true });
  writePvpPref('calls', true, store);
  assert.deepEqual(readPvpPrefs(store), { calls: true, duels: true, watched: true, fill: true });
  const shut = { getItem() { throw new Error('no'); }, setItem() { throw new Error('no'); } };
  assert.deepEqual(writePvpPref('duels', false, shut), { calls: true, duels: false, watched: true, fill: true });
});

test('a duel is offered in the player menu only where World 1 holds them, and never to a guest', () => {
  const acts = (caps, about) => hunterMenuItems(caps, about).map((i) => i.act);
  assert.deepEqual(acts({}, { canDuel: true }), ['trade', 'inspect', 'follow', 'duel', 'friend', 'party', 'mute']);
  for (const about of [{}, { canDuel: true, isGuest: true }, { canDuel: true, isSelf: true }, { canDuel: true, offline: true }]) assert.ok(!acts({}, about).includes('duel'));
});

test('the player menu names a hunter the way World 1 does, from a plate, a click on them or the chat', () => {
  assert.equal(worldId('wv:u_2222'), 'u_2222');
  assert.equal(worldId('u_2222'), 'u_2222');
  assert.equal(worldId('wv:g_1').startsWith('g_'), true, 'a guest is still known for one');
  assert.equal(worldId(undefined), '');
  const ui = src('social/ui.js');
  assert.match(ui, /const player = \{ \.\.\.who, id: worldId\(who\.id\) \};/);
  assert.match(ui, /follow\(`wv:\$\{player\.id\}`\)/, 'following goes by the figure');
});

test('going again: the list for a match with points, the same opponent for a duel', () => {
  const { c, start } = hall();
  start();
  c.match.result = {};
  assert.deepEqual(againState(c.match, { me: 'me' }), { ok: true, label: 'Fight again', note: '' });
  assert.equal(againState(c.match, { me: 'me', party: { leader: 'pal', members: [{ id: 'me' }, { id: 'pal' }] } }).ok, false, 'the leader takes the party');
  const d = hall([F('me', 'Ann', 0), F('foe', 'Cal', 1)], { friendly: true });
  d.start();
  d.c.match.result = {};
  const state = () => againState(d.c.match, { me: 'me' });
  assert.deepEqual(state(), { ok: true, label: 'Rematch', note: '' });
  d.c.onAgain({ match_id: 'm1', ids: ['foe'] });
  assert.deepEqual(state(), { ok: true, label: 'Rematch', note: 'Cal wants a rematch.' });
  d.c.onAgain({ match_id: 'm1', ids: ['me'] });
  assert.deepEqual(state(), { ok: false, label: 'Rematch', note: 'Waiting for Cal.' });
  d.c.onAgain({ match_id: 'older', gone: true });
  assert.equal(state().note, 'Waiting for Cal.');
  d.c.onAgain({ match_id: 'm1', gone: true });
  assert.deepEqual(state(), { ok: false, label: 'Rematch', note: 'Cal has gone home.' });
});

test('falls are called out: the first, two in a row, and the hunter left alone', () => {
  const a = hall([...TEAMS, F('x', 'Eve', 0), F('y', 'Fox', 1)]);
  a.start();
  a.fell('foe', 'pal');
  assert.deepEqual([a.c.match.shout.title, a.c.match.shout.line, a.c.match.shout.team], ['First blood', 'Cal fells Bea', 1]);
  a.fell('foe', 'x');
  assert.equal(a.c.match.shout.title, 'You are the last of Crimson', 'told before anything else');
  a.fell('me', 'foe');
  a.c.match.shout = null;
  a.fell('me', 'far');
  assert.equal(a.c.match.shout.title, 'Double kill');
  a.c.match.shout = null;
  a.fell('me', 'y');
  assert.equal(a.c.match.shout, null, 'the last fall of all is for the results to tell');
});

test('a roll World 1 would not shield is not made', () => {
  const { c, start } = hall();
  start();
  assert.equal(c.evadeReady(), true);
  c.evaded();
  assert.equal(c.evadeReady(), false);
  assert.ok(c.evadeShare() < 0.1);
  c.evadedAt -= EVADE_GAP_MS;
  assert.deepEqual([c.evadeReady(), c.evadeShare()], [true, 1]);
  const server = readFileSync(new URL('../server/pvp.js', import.meta.url), 'utf8');
  const gap = Number(server.match(/session\.pvpRollAt \|\| 0\) < (\d+)/)?.[1]);
  assert.ok(EVADE_GAP_MS >= gap && EVADE_GAP_MS < gap + 200, `World 1 waits ${gap}`);
  assert.match(src('entities/player.js'), /coliseum\.evadeReady\(\) \|\| !this\.game\.mmo\.sendPvp\('pvp_roll'\)\) return false;/);
});

test('an opponent can be picked, a teammate or the fallen cannot, and the fallen watch whom they like', () => {
  const { c, start, fell, game } = hall([...TEAMS, F('x', 'Eve', 0), F('y', 'Fox', 1)]);
  start();
  assert.equal(c.pick('pal'), false);
  assert.equal(c.pick('far'), true);
  assert.equal(c.picked, 'far');
  fell('pal', 'far');
  assert.equal(c.picked, null);
  assert.equal(c.watch('pal'), false, 'not while they are up themselves');
  fell('foe', 'me');
  c.match.fellAt = performance.now() - 5000;
  assert.equal(c.watching().name, 'Bea');
  c.watch(null, 1);
  assert.equal(c.watching().name, 'Eve');
  c.watch(null, 1);
  assert.equal(c.watching().name, 'Bea');
  c.watch('x');
  fell('foe', 'x');
  assert.equal(c.watching().name, 'Bea', 'and on to another when that one falls');
  game.remotes.clear();
  assert.equal(c.watching(), null);
});

test('arrows point the way to whoever is out of view', () => {
  const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, `${a} is not ${b}`);
  // The camera looks along -z: right is +x.
  for (const [dx, dz, x, y] of [[0, -5, 0, -1], [5, 0, 1, 0], [0, 5, 0, 1], [-5, 0, -1, 0]]) {
    const e = edgePoint(dx, dz, 0, -2);
    near(e.x, x);
    near(e.y, y);
  }
  near(edgePoint(3, 0, 0, -1).turn, Math.PI / 2);
  // Three the same way ahead stand side by side round where they are; two at the side, one above the other.
  const pins = [{ x: 0, y: -90, half: 20 }, { x: 4, y: -90, half: 30 }, { x: -3, y: -90, half: 20 }, { x: 200, y: 5, half: 20 }, { x: 200, y: -5, half: 20 }];
  spread(pins, 200);
  const row = pins.slice(0, 3).sort((a, b) => a.x - b.x);
  for (let i = 1; i < 3; i++) assert.ok(row[i].x - row[i - 1].x >= row[i].half + row[i - 1].half + 8 - 1e-6);
  assert.ok(Math.abs(row[1].x) < 40);
  assert.ok(pins[3].y - pins[4].y >= 58 - 1e-6);
  assert.equal(pins[3].x, 200);
});

test('the standings and the last battles read as they should, with names made safe', () => {
  assert.match(standingsHtml({ rows: [], you: null }, 'all'), /No one has fought for points yet/);
  assert.match(standingsHtml({ rows: [], you: null }, '2v2'), /No one has fought a 2v2 yet/);
  const row = (place, name, extra = {}) => ({ place, name, cls: 'mage', online: false, points: 1300 - place, wins: 3, losses: 1, ...extra });
  const html = standingsHtml({ rows: [row(1, '<i>Zed'), row(2, 'Ann', { me: true, online: true })], you: row(2, 'Ann') }, 'all');
  assert.ok(html.includes('&lt;i&gt;Zed') && !html.includes('<i>Zed'));
  assert.equal((html.match(/class="me/g) || []).length, 1, 'a hunter who is listed is not listed twice');
  assert.match(standingsHtml({ rows: [row(1, 'Zed')], you: row(40, 'Ann') }, 'all'), /class="me apart"><td class="place">40/);
  let log = recordPvpBattle(null, { at: 1000, mode: '2v2', arena: 'grand', won: false, points: -14, kills: 1, dealt: 32, ms: 65000, foes: ['Cal', 'Dan'], mates: ['Bea'] });
  log = recordPvpBattle(log, { at: 2000, mode: '1v1', arena: 'grand', won: true, points: 0, kills: 1, foes: ['Cal'], friendly: true });
  const list = battlesHtml(log.recent, 5 * 60000);
  assert.match(list, /Duel against Cal/);
  assert.match(list, /2v2 against Cal and Dan/);
  assert.match(list, /with Bea · 1:05/);
  assert.match(list, /-14 points/);
  assert.match(battlesHtml([], 0), /have not fought here yet/);
  assert.deepEqual([0, 5 * 60e3, 60 * 60e3, 5 * 3600e3, 30 * 3600e3, 80 * 3600e3].map(ago), ['just now', '5 minutes ago', 'an hour ago', '5 hours ago', 'yesterday', '3 days ago']);
});

test('the board opens anywhere, and only the one at the sign closes when the hunter walks off', () => {
  assert.match(src('main.js'), /pvpPanelOpen && !this\.mmo\.pvpPanelAway && !this\.mmo\.pvpProposalId\) this\.mmo\.hidePvpPanel\(\)/);
  assert.match(src('ui/pvp.js'), /showPvpPanel\(\{ away: true \}\)/);
  assert.match(readFileSync(new URL('../server/world.js', import.meta.url), 'utf8'), /pvp_duels: true/);
});

test('a thumb on the Colosseum\'s panels neither walks the hunter nor clicks the world behind them', () => {
  const ui = src('engine/input.js').match(/t\.closest\('(\.tbtn[^']+)'\)\) return;/)[1].split(', ');
  for (const part of ['#coliseum-ui', '#first-run', '#loot-window', 'button']) assert.ok(ui.includes(part), part);
});

test('a call to arms, or word of a match, waits for the window to be closed; a challenge does not', () => {
  const notices = src('ui/coliseumNotices.js');
  assert.match(notices, /const wanted = [^;]*!coliseum\.game\?\.hud\?\.panelOpen;/);
  assert.match(notices, /const on = !!coliseum\.begun [^;]*!coliseum\.game\?\.hud\?\.panelOpen;/);
  assert.match(notices, /const tell = !!coliseum\.cupSoon [^;]*!coliseum\.game\?\.hud\?\.panelOpen;/);
  assert.match(notices, /const called = !!cup\?\.call && !quiet;/, 'nor does the Cup\'s call');
  assert.equal(notices.match(/panelOpen/g).length, 3);
});
