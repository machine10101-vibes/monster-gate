import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ARENA_CENTRE as C } from '../src/data/arenas.js';
import { EVEN_HEALTH, EVEN_LEVEL, EVEN_SPIRIT, EVEN_STAMINA } from '../src/data/evenFooting.js';
import { spiritMana, staminaHp, staminaPool } from '../src/data/combatStats.js';
import { Coliseum } from '../src/systems/coliseum.js';
import { againState, matchName, seenState } from '../src/ui/coliseum.js';
import { bracketHtml, cupAfterMatch, cupLine, cupName, cupOnHtml, cupPill, cupResultHtml, cupSoonLine, cupState, namesLine, placesHtml } from '../src/ui/coliseumCup.js';
import { BOARDS, battlesHtml, standingsHtml } from '../src/ui/coliseumRecord.js';
import { begunLine, kindName } from '../src/ui/coliseumWatch.js';

/** The Colosseum Cup and even footing, as a hunter's own page keeps and shows them. */

// Signs are drawn on a canvas, which there is none of here.
globalThis.document ||= { createElement: () => ({ getContext: () => null }) };

const src = (p) => readFileSync(new URL(`../src/${p}`, import.meta.url), 'utf8');
const page = (more = {}) => {
  const sent = [];
  const said = [];
  const mmo = {
    you: { id: 'ann' }, pvpCup: true, pvpWatch: true, sendPvp: (type, data) => { sent.push([type, data]); return true; }, challengePvp: (id, even) => { sent.push(['duel', id, !!even]); return true; },
    game: { player: { pos: { x: C.x, y: C.y, z: C.z }, hp: 90, cds: {}, setState() {} }, remotes: new Map(), hud: { toast: (t) => said.push(t) }, enterPvpArenaFromServer() {}, leavePvpArenaFromServer() {} }, ...more,
  };
  return { c: new Coliseum(mmo), mmo, sent, said };
};
/** Eight places: Ann (0) and Bea (4) are hunters, the others champions. */
const PLACES = ['Ann', 'Kestrel', 'Bram', 'Sable', 'Bea', 'Wick', 'Dorn', 'Ivo'].map((name, i) => (i % 4 ? { name, cls: 'mage', champion: 'x' } : { name, cls: 'warrior', id: name.toLowerCase(), level: 20 + i }));
const row = (a, b, w = null, ms = null, match = null) => [a, b, w, ms, match];
const cupAt = (rounds, more = {}) => ({ begins_in: 600_000, every: 1_800_000, signed: 0, names: [], in: false, record: { played: 1, rounds: 0, finals: 0, won: 0 }, on: { id: 'c1', size: 8, hunters: 2, places: PLACES, rounds }, you: 0, ...more });
const FIRST = [[row(0, 1, null, null, 'm1'), row(2, 3, 2), row(4, 5, null, null, 'm2'), row(6, 7, 7)], [row(null, 2), row(null, 7)], [row(null, null)]];
const SECOND = [[row(0, 1, 0), row(2, 3, 2), row(4, 5, null, null, 'm2'), row(6, 7, 7)], [row(0, 2, null, 15_000), row(null, 7)], [row(null, null)]];

test('World 1\'s word of the Cup is kept with its clocks as times of this page', () => {
  const { c, mmo } = page();
  c.onCup({ begins_in: 90_000, every: 1_800_000, signed: 2, names: ['Ann', 'Bea'], in: true, call_ms: 20_000, call_span: 30_000, record: { played: 3, rounds: 4, finals: 1, won: 1 }, on: null });
  assert.ok(Math.abs(c.cup.beginsAt - performance.now() - 90_000) < 500);
  assert.ok(Math.abs(c.cup.call.until - performance.now() - 20_000) < 500);
  assert.equal(c.cup.call.span, 30_000);
  assert.equal(mmo.you.pvp_cup.won, 1);
  c.onStatus({ cup: { begins_in: 60_000, signed: 0, names: [], in: false, record: null, on: null } });
  assert.equal(c.cup.call, null);
  assert.equal(c.cup.in, false);
});

test('the page\'s button says what it would do, and why not when it would not', () => {
  const ok = { connected: true, level: 30 };
  const cup = { in: false, signed: 0, on: null, you: null, call: null };
  assert.deepEqual([cupState(cup, ok).what, cupState(cup, ok).label], ['enter', 'Enter the Cup']);
  assert.match(cupState(cup, ok).note, /One hunter is enough/);
  assert.equal(cupState({ ...cup, in: true }, ok).what, 'leave');
  assert.equal(cupState({ ...cup, in: true, call: {} }, ok).what, 'ready');
  assert.match(cupState(cup, { ...ok, level: 12 }).note, /level 20\. You are level 12/);
  assert.match(cupState({ ...cup, signed: 16 }, ok).note, /places are taken/);
  assert.match(cupState(cup, { connected: false }).note, /Connect/);
  assert.equal(cupState({ ...cup, in: true, call: {} }, { ...ok, dead: true }).ok, false);
  const { c } = page();
  c.onCup(cupAt(FIRST));
  assert.match(cupState(c.cup, ok).note, /still in the Cup/);
});

test('the bracket shows who is through, who is fighting and where this hunter stands', () => {
  const { c } = page();
  c.onCup(cupAt(FIRST));
  const html = bracketHtml(c.cup.on, { you: 0, watch: true });
  assert.equal((html.match(/<section>/g) || []).length, 3);
  assert.equal((html.match(/<li/g) || []).length, 7);
  assert.deepEqual([...html.matchAll(/data-see="(\w+)"/g)].map((m) => m[1]), ['m2'], 'their own match is not one to watch');
  assert.match(html, /<li class="live mine">/);
  assert.match(html, /class="won"[^>]*>.*?Bram/);
  assert.doesNotMatch(bracketHtml(c.cup.on, { you: 0, watch: false }), /data-see/);
  c.onCup(cupAt([[row(0, 1, -1), row(2, 3, 2), row(4, 5, 4), row(6, 7, 7)], [row(-1, 2, 2), row(4, 7, 4)], [row(2, 4)]]));
  assert.match(bracketHtml(c.cup.on), /Nobody/, 'neither of the two came');
  // The heading over it: a Cup whose final is decided is no longer on, though its bracket is still up.
  const over = (w) => ({ hunters: 2, places: [{ name: '<i>Ann' }, { name: 'Torvald' }], rounds: [[{ a: 0, b: 1, w }]] });
  assert.match(cupOnHtml(over(null)), /The Cup that is on.*2 hunters against the champions/);
  assert.match(cupOnHtml(over(1)), /The last Cup.*Torvald won it/);
  assert.match(cupOnHtml(over(0)), /&lt;i&gt;Ann won it/);
  assert.match(cupOnHtml(over(-1)), /Nobody won it/);
  const bad = bracketHtml({ size: 8, places: [{ name: '<b>x', level: 20 }], rounds: [[{ a: 0, b: null, w: null, at: null, match: null }]] });
  assert.match(bad, /&lt;b&gt;x/);
});

test('between two rounds a hunter is told whom they meet, and when', () => {
  const { c } = page();
  c.onCup(cupAt(FIRST));
  assert.equal(cupPill(c), '', 'nothing while they fight');
  c.onCup(cupAt(SECOND));
  assert.match(cupPill(c), /^Semi-final against Bram in 0:1[45]$/);
  c.onCup(cupAt([[row(0, 1, 0), row(2, 3, 2), row(4, 5, null, null, 'm2'), row(6, 7, 7)], [row(0, 2, 0), row(null, 7)], [row(0, null)]]));
  assert.equal(cupPill(c), 'Final: your opponent is being decided');
  c.onCup({ ...cupAt(FIRST), on: null, you: undefined, in: true, begins_in: 60_000 });
  assert.match(cupPill(c), /^Colosseum Cup in (1:00|0:59)$/);
});

const result = (won, cup) => [{ id: 'm1', cup, team: 0, fighters: new Map(), result: {} }, { won }];
test('the results of a round say what comes next', () => {
  const { c } = page();
  c.onCup(cupAt(SECOND));
  const [m, r] = result(true, { round: 'Quarter-final', final: false, n: 1, of: 3 });
  assert.deepEqual([cupAfterMatch(c, m, r).head, cupAfterMatch(c, m, r).again], ['You are through to the semi-final', null]);
  assert.match(cupAfterMatch(c, m, r).line, /^You meet Bram.* in 0:1[45]\. You start in full health\.$/);
  // Ahead of the other half of the bracket: there is a match to go and see.
  c.onCup(cupAt([[row(0, 1, 0), row(2, 3, null, null, 'm9'), row(4, 5, 4), row(6, 7, 7)], [row(0, null), row(4, 7)], [row(null, null)]]));
  assert.deepEqual(cupAfterMatch(c, m, r).again, { label: 'Watch their match', id: 'm9' });
  assert.match(cupAfterMatch(c, m, r).line, /still being decided/);
  const [m2, lost] = result(false, { round: 'Quarter-final', final: false, n: 1, of: 3 });
  assert.deepEqual([cupAfterMatch(c, m2, lost).head, cupAfterMatch(c, m2, lost).again.label], ['Your Cup ends in the quarter-final', 'Watch the Cup']);
  const [m3, won] = result(true, { round: 'Final', final: true, n: 3, of: 3 });
  assert.equal(cupAfterMatch(c, m3, won).head, 'The Cup is yours');
  const html = cupResultHtml(cupAfterMatch(c, m3, won), { titles: ['cupbearer'], rounds: 3, won: 3 });
  assert.equal((html.match(/class="won"/g) || []).length, 3);
  assert.match(html, /data-wear="cupbearer"/);
  c.onCup({ ...cupAt(FIRST), on: null, you: undefined });
  assert.equal(cupAfterMatch(c, m, r).again, null, 'a bracket already taken down');
});

test('the title a won Cup brings is in its results, whichever word comes first', () => {
  for (const order of [['cup', 'result'], ['result', 'cup']]) {
    const { c } = page();
    c.fireworks = () => {};
    c.later = () => {};
    c.match = { id: 'm1', cup: { round: 'Final', final: true, n: 3, of: 3 }, team: 0, fighters: new Map() };
    const says = { cup: () => c.onCup({ ...cupAt(FIRST), titles: ['cupbearer'] }), result: () => c.onResult({ match_id: 'm1', winner: 0, fighters: [] }) };
    for (const what of order) says[what]();
    assert.deepEqual(c.match.result.titles, ['cupbearer'], order.join(' then '));
  }
});

test('a match of the Cup has its own name everywhere, and no rematch', () => {
  const cup = { round: 'Semi-final', final: false, n: 2, of: 3 };
  assert.equal(matchName({ mode: '1v1', friendly: true, practice: 'even', cup }), cupName(cup));
  assert.equal(matchName({ mode: '1v1', friendly: true, even: true }), 'Duel on even footing');
  assert.equal(againState({ cup, practice: 'even', fighters: new Map(), result: {} }).label, '');
  assert.equal(seenState({ kind: 'cup', cup, fighters: new Map(), result: {} }).note, '');
  assert.equal(kindName({ kind: 'cup', round: 'Final' }), 'Colosseum Cup, final');
  assert.equal(kindName({ kind: 'duel', even: true }), 'Duel on even footing');
  assert.match(begunLine({ mode: '1v1', kind: 'cup', names: [['Ann'], ['Bea']] }).line, /Colosseum Cup/);
});

test('word that a Cup is coming goes to a free hunter, and is dropped once they are in it', () => {
  const { c, sent, said } = page();
  c.onCupSoon({ name: 'Bea', n: 3, in_ms: 120_000 });
  assert.match(cupSoonLine(c.cupSoon).title, /begins in (2:00|1:59)/);
  assert.match(cupSoonLine(c.cupSoon).line, /^Bea and 2 others are in it/);
  c.enterCup();
  assert.deepEqual([c.cupSoon, sent.at(-1)], [null, ['pvp_cup', { do: 'enter' }]]);
  c.onCupWon({ name: 'Bea' });
  assert.match(said.at(-1), /Bea has won the Colosseum Cup/);
  const n = said.length;
  c.onCupWon({ name: 'Ann', you: true });
  assert.equal(said.length, n, 'the winner reads it in the results');
  c.onCup({ ...cupAt(FIRST), on: null, missed: true });
  assert.match(said.at(-1), /did not answer the call/);
});

test('a duel asks on what terms first, unless World 1 knows only the one', () => {
  const { c, sent } = page();
  c.askDuel('wv:bea', 'Bea');
  assert.deepEqual(c.duelAsk, { id: 'wv:bea', name: 'Bea' });
  assert.equal(sent.length, 0);
  c.sendDuel(true);
  assert.deepEqual([sent.at(-1), c.duelAsk], [['duel', 'wv:bea', true], null]);
  c.askDuel('wv:bea', 'Bea');
  c.sendDuel(null);
  assert.equal(sent.length, 1, 'not now');
  const old = page({ pvpCup: false });
  old.c.askDuel('wv:bea', 'Bea');
  assert.deepEqual(old.sent, [['duel', 'wv:bea', false]]);
  for (const file of ['ui/inspect.js', 'social/ui.js']) assert.match(src(file), /coliseum\.askDuel\(/, file);
});

test('on even footing skills above the match\'s level are out of reach', () => {
  const { c } = page();
  const start = { match_id: 'm1', mode: '1v1', team: 0, arena: 'grand', fighters: [], starts_in: 0, skills: true, friendly: true };
  c.onStart({ ...start, even: true, skill_cap: 20 });
  assert.deepEqual([c.match.even, c.match.cap], [true, 20]);
  assert.deepEqual(['shieldslam', 'cleave', 'titansguard', 'nothing'].map((id) => c.overCap(id)), [false, true, true, false]);
  c.onStart(start);
  assert.equal(c.overCap('titansguard'), false);
  assert.match(src('systems/arenaCast.js'), /if \(!maySkill\(a, m\.cap\)\) return this\.no\(/);
});

test('what even footing gives is what a hunter of its level has, and it goes as they leave the sand', () => {
  assert.equal(EVEN_HEALTH, 20 + staminaHp(EVEN_LEVEL));
  assert.equal(EVEN_SPIRIT, 50 + spiritMana(EVEN_LEVEL));
  assert.equal(EVEN_STAMINA, 100 + staminaPool(EVEN_LEVEL));
  const main = src('main.js');
  const [enter, leave] = ['enterPvpArenaFromServer(info) {', 'leavePvpArenaFromServer(info) {'].map((name) => main.slice(main.indexOf(`  ${name}`), main.indexOf('\n  }\n', main.indexOf(`  ${name}`))));
  assert.ok(enter.indexOf('setEvenFooting(!!info.even && !info.watching)') > 0 && enter.indexOf('setEvenFooting(') < enter.indexOf('p.hp = Number(info.hp)'), 'the measure first, then the health World 1 names');
  assert.ok(leave.indexOf('setEvenFooting(false)') > 0 && leave.indexOf('setEvenFooting(') < leave.indexOf('this.player.hp = Number(info.hp)'));
  // What World 1 is told of a hunter's health stays their own all the while.
  assert.match(src('net/worldView.js'), /max_hp: own,/);
});

test('the Cup has a page, a standings board and a line in the last battles', () => {
  assert.ok(BOARDS.some((b) => b.id === 'cup'));
  assert.match(standingsHtml({ rows: [], you: null }, 'cup'), /twice an hour/);
  const html = standingsHtml({ rows: [{ place: 1, name: 'Ann', cls: 'mage', points: 1000, won: 2, finals: 3, rounds: 8, me: true }], you: null }, 'cup');
  assert.match(html, /<td>8<\/td><td>3<\/td><td class="pts">2<\/td>/);
  assert.match(battlesHtml([{ at: 1, mode: '1v1', arena: 'grand', won: true, cup: true, friendly: true, foes: ['Bea'], mates: [], points: 0, kills: 1, dealt: 9, ms: 1000 }], 2), /The Cup against Bea/);
  assert.equal(namesLine(['A']), 'A');
  assert.equal(namesLine(['A', 'B', 'C', 'D'], 6), 'A, B and 4 others');
  assert.equal(namesLine(['A', 'B', 'C']), 'A, B and C');
  assert.equal((placesHtml(['Ann']).match(/<li/g) || []).length, 8);
  assert.equal((placesHtml(Array(9).fill('Ann')).match(/<li/g) || []).length, 16);
  assert.match(cupLine({ beginsAt: performance.now() + 60_000, names: ['Bea'], signed: 1 }), /Bea is in it/);
});
