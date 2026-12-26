import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { LESSONS, LESSON_IDS, lessonFor } from '../src/data/lessons.js';
import { STAND_IN_TOP } from '../src/data/standIns.js';
import { Coliseum } from '../src/systems/coliseum.js';
import { againState, endLine, matchName } from '../src/ui/coliseum.js';
import { fillLine, fillPill, offerWords, toppedLine } from '../src/ui/coliseumFill.js';
import { keysOf } from '../src/ui/coliseumHow.js';
import { lessonLine, lessonState, lessonsResult, missLine } from '../src/ui/coliseumLessons.js';

/** The hunter's side of the lessons, and of champions who take the places nobody signed up for. */

const css = readFileSync(new URL('../src/ui/coliseum.css', import.meta.url), 'utf8');
const page = () => new Coliseum({ you: { id: 'me' }, nearby: new Map(), game: { player: { pos: { x: 0, y: 0, z: 0 }, hp: 40 }, remotes: new Map(), enterPvpArenaFromServer() {}, leavePvpArenaFromServer() {} } });
const START = { match_id: 'm', mode: '1v1', team: 0, arena: 'grand', arena_name: 'Gilantre Grand Coliseum', friendly: true, practice: { skill: 'easy', who: 'ulfgar' }, starts_in: 0, sudden_in: null, fighters: [{ id: 'me', name: 'Ann', team: 0, hp: 40, max_hp: 40 }, { id: 'c1', name: 'Ulfgar', champion: 'ulfgar', team: 1, hp: 40, max_hp: 40 }] };

test('a hunter on a list is told when champions step in, and when they will not', () => {
  const c = page();
  c.onQueue({ mode: '2v2', status: 'queued', party_size: 1, fill_in: 45_000 });
  assert.ok(Math.abs(c.queue.fillAt - performance.now() - 45_000) < 500);
  c.onWaiting({ mode: '2v2', waiting: 2, needed: 4, fill_in: 12_000 });
  const at = c.queue.fillAt - 12_000;
  assert.equal(fillLine(c.queue, {}, at), 'Champions take the empty places in 0:12.');
  assert.equal(fillPill(c.queue, {}, at), ' · champions in 0:12');
  assert.equal(fillLine(c.queue, {}, c.queue.fillAt + 1), 'Champions take the empty places now.');
  assert.equal(fillLine(c.queue, { practising: true }, at), 'Champions will not call you away. Hunters will.');
  assert.equal(fillPill(c.queue, { practising: true }, at), '');
  // Told of no time: this hunter has said they want hunters only.
  c.onWaiting({ mode: '2v2', waiting: 1, needed: 4 });
  assert.equal(c.queue.fillAt, null);
  assert.equal(fillLine(c.queue), 'Waiting for hunters only.');
  assert.equal(fillPill(c.queue), '');
  c.onQueue({ mode: '1v1', status: 'queued', party_size: 1, fill_in: 9_000 });
  assert.match(fillLine(c.queue), /^A champion fights you in 0:0\d\.$/);
});

test('an offer says who takes the empty places before anybody goes in', () => {
  const c = page();
  c.onFound({ proposal_id: 'p', mode: '3v3', required: 2, champions: 4, expires_in: 20_000 });
  assert.equal(c.offer.champions, 4);
  assert.deepEqual(offerWords(c.offer), { head: 'Your match is ready', line: '4 champions take the empty places. You fight for Combat Points.' });
  assert.deepEqual(offerWords({ champions: 1, required: 1 }), { head: 'Nobody else has signed up', line: 'A champion takes the empty place. You fight for Combat Points.' });
  assert.deepEqual(offerWords({ champions: 0, required: 2 }), { head: 'Your opponents are here', line: '' });
  // From a World 1 that knows nothing of it.
  c.onFound({ proposal_id: 'q', mode: '1v1', required: 2, expires_in: 20_000 });
  assert.equal(c.offer.champions, 0);
});

test('whoever champions can bring no further is told so, and nobody else', () => {
  const foes = (champion) => [{ id: 'me', team: 0 }, { id: 'x', team: 1, ...(champion ? { champion: 'ulfgar' } : {}) }];
  assert.match(toppedLine({ mine: { points: STAND_IN_TOP }, fighters: foes(true) }, 0), /past rank C: beat hunters/);
  assert.equal(toppedLine({ mine: { points: STAND_IN_TOP - 1 }, fighters: foes(true) }, 0), '');
  assert.equal(toppedLine({ mine: { points: STAND_IN_TOP + 200 }, fighters: foes(false) }, 0), '');
});

test('a lesson on the page follows World 1: what is on, how often it came off, what went wrong, and no end by the clock', () => {
  const c = page();
  const on = (more) => ({ match_id: 'm', id: 'threes', afar: false, n: 1, of: 8, so: 0, goal: 3, state: 'on', done: [], ...more });
  c.onStart({ ...START, lesson: on() });
  assert.equal(c.match.suddenAt, Infinity);
  assert.deepEqual([c.match.lesson.id, c.match.lesson.so, c.match.lesson.goal], ['threes', 0, 3]);
  assert.equal(matchName(c.match), "Ulfgar's lessons");
  c.onLesson(on({ so: 1, count: true }));
  assert.equal(c.match.lesson.so, 1);
  c.onLesson(on({ id: 'evade', so: 0, goal: 2, miss: 'early' }));
  assert.equal(c.match.lesson.miss, 'early');
  c.onLesson(on({ id: 'evade', so: 1, goal: 2, count: true }));
  assert.equal(c.match.lesson.miss, null, 'once it comes off nobody is told of the last miss');
  c.onLesson(on({ id: 'evade', so: 2, goal: 2, state: 'done', done: ['threes', 'evade'] }));
  assert.deepEqual(c.mmo.you.pvp_lessons, { done: ['threes', 'evade'] });
  // Another match's words change nothing here, but what was learned is learned.
  c.onLesson(on({ match_id: 'other', id: 'bout', done: ['threes'] }));
  assert.equal(c.match.lesson.id, 'evade');
});

test('every lesson says what to do, with this hunter\'s own keys, and every miss says why', () => {
  const keys = keysOf(null);
  const touch = keysOf({ input: { touch: true } });
  for (const id of LESSON_IDS) for (const afar of [false, true]) for (const k of [keys, touch]) {
    const line = lessonLine({ id, afar }, k);
    assert.ok(line.length > 20 && line.length < 125, `${id}: ${line}`);
    assert.doesNotMatch(line, /undefined|NaN/);
  }
  assert.match(lessonLine({ id: 'guard' }, keys), /Shift/);
  assert.match(lessonLine({ id: 'guard' }, touch), /shield button/);
  for (const [id, miss] of [['threes', 'near'], ['guard', 'open'], ['guard', 'broke'], ['evade', 'early'], ['evade', 'late'], ['perfect', 'early'], ['perfect', 'late'], ['opening', 'late'], ['bout', 'down']]) assert.ok(missLine({ id, miss }, keys).length > 20, `${id} ${miss}`);
  assert.notEqual(missLine({ id: 'evade', miss: 'early' }, keys), missLine({ id: 'perfect', miss: 'early' }, keys));
});

test('the button on the page says how far the hunter has come, and why it cannot be pressed', () => {
  const at = { connected: true, level: 30 };
  assert.equal(lessonState(null, at).label, 'Begin the lessons');
  assert.equal(lessonState({ done: ['threes'] }, at).label, 'Go on with the lessons');
  assert.equal(lessonState({ done: LESSON_IDS }, at).label, 'Take them again');
  assert.match(lessonState(null, { ...at, queue: { mode: '2v2' } }).note, /keep your place on the 2v2 list/);
  for (const no of [{ connected: false }, { level: 12 }, { match: {} }, { offer: {} }, { dead: true }]) assert.equal(lessonState(null, { ...at, ...no }).ok, false);
});

test('the results show what is learned and what is left, and lead on', (t) => {
  globalThis.document = { createElement: () => ({ getContext: () => null }) };
  t.after(() => { delete globalThis.document; });
  const some = { learned: ['guard'], done: ['threes', 'guard'], of: LESSONS.length, titles: [] };
  const html = lessonsResult(some);
  assert.match(html, /You have learned 2 of 8/);
  assert.equal((html.match(/Learned just now/g) || []).length, 1);
  assert.equal((html.match(/To learn/g) || []).length, 6);
  assert.match(lessonsResult({ learned: ['bout'], done: LESSON_IDS, titles: ['wellschooled'] }), /Title earned: <b>the Well-Schooled<\/b>/);
  assert.equal(endLine({ reason: 'lessons', winner: 0 }), 'Ulfgar puts up his sword.');
  const fighters = new Map(START.fighters.map((f) => [f.id, f]));
  assert.equal(againState({ fighters, result: { lesson: some } }, { me: 'me' }).label, 'Learn the rest');
  assert.equal(againState({ fighters, result: { lesson: { ...some, done: LESSON_IDS } } }, { me: 'me' }).label, 'Take them again');
  assert.equal(lessonFor('threes', true).name, 'Strike from afar');
});

test('the card with the lesson stands at the side, clear of the ring that closes over whoever is about to finish', () => {
  const rule = css.match(/\n\.col-coach \{([^}]*)\}/)[1];
  assert.match(rule, /left: calc\(12px/);
  assert.doesNotMatch(rule, /left: 50%|translateX/);
  // On a phone too, no wider than the hunter's own bar above it.
  assert.match(css, /max-height: 560px[\s\S]*\.col-coach \{ left: calc\(8px[^}]*width: min\(300px, 36vw\)/);
});

test('the card with the lesson gives way in portrait with the rest of what lies over the fight', () => {
  assert.match(css, /orientation: portrait[\s\S]*\.col-coach\) \{ display: none; \}/);
});
