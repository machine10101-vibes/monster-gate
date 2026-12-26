import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createPvpRuntime } from '../pvp.js';
import { createStandings } from '../pvpStandings.js';
import { ARENAS, ARENA_CENTRE as C } from '../../src/data/arenas.js';
import { CHAMPIONS } from '../../src/data/champions.js';
import { BOUTS, GAUNTLET_BOUTS, RUN_KEPT_MS, betterRun, gauntletCard, gauntletNow, gauntletWeek, normalizeGauntlet, recordBout, weekLeft } from '../../src/data/gauntlet.js';
import { COLISEUM_TITLES, FIELD_TITLES, coliseumTitles, titleEarned, titleWorn } from '../../src/data/pvpTitles.js';
import { normalizePvpLog, recordPvpResult } from '../../src/data/pvpLog.js';
import { xpForLevel } from '../../src/data/gathering.js';
import { SKILLS } from '../../src/data/skills.js';
import { hello, open, startWorld, waitUntil } from './lib/helpers.js';
import { land } from './lib/strikes.js';

const DAY = 86_400_000;
/** A Friday, so that a run has days to go before the week turns. */
const FRIDAY = Date.UTC(2026, 11, 25, 12);
const dice = (seed = 7) => () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);

function hall({ names = ['ann'], countdownMs = 0, level = 20 } = {}) {
  const w = { t: FRIDAY, frames: [], saved: [] };
  const roll = dice();
  w.world = {
    now: () => w.t, players: new Map(), dirty: new Set(), social: { parties: { partyOf: () => null }, onZone() {}, unwelcome: () => false },
    _send: (ws, type, data) => w.frames.push({ to: ws, type, t: w.t, ...structuredClone(data) }), sendSnapshot() {}, persistPose() {},
    persist: { saveCharacter: async (key, patch) => { w.saved.push({ key, ...structuredClone(patch) }); }, pvpStandings: async () => [] },
  };
  for (const id of names) w.world.players.set(id, {
    id, ws: id, name: id, authed: true, userId: `u-${id}`, charId: `c-${id}`, zone: 'Oakhollow', x: 60, y: 3, z: 90, yaw: 0, hp: 200, maxHp: 200, classId: 'warrior',
    pvpRating: 1000, pvpWins: 0, pvpLosses: 0, pvpGauntlet: normalizeGauntlet(null), skillsLearned: Object.fromEntries(Object.keys(SKILLS).map((k) => [k, true])),
    ...Object.fromEntries(['strength', 'agility', 'stamina', 'attack', 'defense', 'spirit'].map((s) => [`${s}Xp`, xpForLevel(level, s)])),
  });
  w.pvp = createPvpRuntime(w.world, { random: () => (w.sure ? 0 : roll()), countdownMs, levelOf: () => level });
  w.p = (id = 'ann') => w.world.players.get(id);
  w.got = (type, to = 'ann') => w.frames.filter((f) => f.to === to && f.type === type);
  w.last = (type, to = 'ann') => w.got(type, to).at(-1);
  w.wait = (ms) => { for (let left = ms; left > 0; left -= 66) { w.t += Math.min(66, left); w.pvp.tick(); } };
  w.match = (id = 'ann') => w.pvp.matches.get(w.p(id).pvpMatchId);
  /** The bout is settled at a stroke, `ms` after it began: whoever is to lose has one health left and a sure blow coming. */
  w.settle = (won, ms = 20_000, id = 'ann') => {
    const match = w.match(id);
    // The blow that settles it is 165 ms on its way (server/tests/lib/strikes.js), and lands on the stroke.
    w.t = match.startsAt + ms - 165;
    const foe = w.pvp.champions.get(match.players.find((p) => p !== id));
    const [by, to] = won ? [w.p(id), foe] : [foe, w.p(id)];
    Object.assign(by, { x: C.x + 1, z: C.z + 14, y: to.y });
    Object.assign(to, { x: C.x - 1, z: C.z + 14, hp: 1, pvpInvulnUntil: 0 });
    w.sure = true;
    land(w, by, to.id);
    w.sure = false;
    return w.last('pvp_result', id);
  };
  return w;
}

test('a week has one card for everybody: ten champions, each once, no coliseum twice running, and harder as it goes', () => {
  const cards = new Set();
  for (let i = 0; i < 60; i++) {
    const week = gauntletWeek(FRIDAY + i * 7 * DAY);
    const card = gauntletCard(week);
    assert.deepEqual(card, gauntletCard(week));
    assert.equal(card.length, GAUNTLET_BOUTS);
    assert.equal(new Set(card.map((b) => b.champion)).size, Math.min(CHAMPIONS.length, GAUNTLET_BOUTS));
    card.forEach((b, n) => {
      assert.equal(b.n, n + 1);
      assert.ok(ARENAS.some((a) => a.id === b.arena));
      if (n) assert.notEqual(b.arena, card[n - 1].arena);
    });
    cards.add(JSON.stringify(card));
  }
  assert.equal(cards.size, 60, 'every week draws anew');
  const order = ['easy', 'even', 'hard'];
  for (let i = 1; i < BOUTS.length; i++) {
    const [a, b] = [BOUTS[i - 1], BOUTS[i]];
    assert.ok(order.indexOf(b.skill) > order.indexOf(a.skill) || (b.skill === a.skill && b.health > a.health), `bout ${i + 1} is harder than the one before`);
  }
});

test('the week turns on Monday at midnight UTC', () => {
  const monday = Date.UTC(2026, 11, 28);
  assert.equal(weekLeft(monday - 1), 1);
  assert.equal(weekLeft(monday), 7 * DAY);
  assert.notEqual(gauntletWeek(monday - 1), gauntletWeek(monday));
  assert.equal(gauntletWeek(monday), gauntletWeek(monday + 7 * DAY - 1));
});

test('the better run is the one with more bouts, then the quicker; the record keeps the week and the best of any', () => {
  assert.ok(betterRun({ won: 4, ms: 9e5 }, { won: 3, ms: 1 }));
  assert.ok(betterRun({ won: 4, ms: 10 }, { won: 4, ms: 11 }));
  assert.ok(!betterRun({ won: 0, ms: 0 }, { won: 0, ms: 0 }));
  const week = '2026-W52';
  let { record, best } = recordBout(null, { week, won: 1, ms: 30_000 }, 1, true);
  assert.ok(best);
  assert.deepEqual([record.won, record.ms, record.tries, record.top], [1, 30_000, 1, 1]);
  ({ record, best } = recordBout(record, { week, won: 1, ms: 30_000 }, 2, false));
  assert.equal(best, false);
  assert.deepEqual([record.won, record.tries], [1, 1], 'the bout that was lost takes nothing away');
  ({ record, best } = recordBout(record, { week, won: 1, ms: 40_000 }, 1, true));
  assert.equal(best, false, 'a slower first bout is no better');
  assert.equal(record.tries, 2);
  ({ record } = recordBout(record, { week, won: 10, ms: 400_000 }, 10, true));
  ({ record } = recordBout(record, { week, won: 10, ms: 390_000 }, 10, true));
  assert.deepEqual([record.clears, record.cleared, record.ms], [1, week, 390_000], 'a week is cleared once');
  const next = recordBout(record, { week: '2026-W53', won: 2, ms: 50_000 }, 2, true).record;
  assert.deepEqual([next.week, next.won, next.top, next.topMs], ['2026-W53', 2, 10, 390_000]);
  assert.equal(gauntletNow(next, '2027-W01').won, 0);
  assert.equal(gauntletNow(next, '2027-W01').top, 10);
  assert.deepEqual(normalizeGauntlet({ week: 'x', won: 99, ms: -4, top: 40, title: '<b>' }), { week: '', won: 0, ms: 0, tries: 0, top: 10, topMs: 0, clears: 0, cleared: '', title: null });
});

test('a run: bout after bout on the week\'s card, for no Combat Points, until one is lost', () => {
  const w = hall();
  const card = gauntletCard(gauntletWeek(w.t));
  w.pvp.gauntlet.enter(w.p());
  for (let n = 1; n <= 3; n++) {
    const start = w.last('pvp_match_start');
    const foe = start.fighters.find((f) => f.champion);
    assert.equal(foe.champion, card[n - 1].champion);
    assert.equal(start.arena, card[n - 1].arena);
    assert.deepEqual(start.gauntlet, { n, of: 10, won: n - 1, ms: (n - 1) * 20_000 });
    assert.equal(w.p().hp, w.p().maxHp, 'every bout is begun in full health');
    assert.equal(foe.max_hp, Math.round(200 * card[n - 1].health));
    const told = w.settle(true).gauntlet;
    assert.deepEqual([told.n, told.won, told.ms, told.over, told.best], [n, n, n * 20_000, false, true]);
    assert.equal(told.next.champion, card[n].champion);
    assert.equal(told.next.arena, card[n].arena);
    w.wait(1200);
    w.pvp.again(w.p());
  }
  const lost = w.settle(false).gauntlet;
  assert.deepEqual([lost.n, lost.won, lost.over, lost.best, lost.next], [4, 3, true, false, undefined]);
  assert.deepEqual([w.p().pvpRating, w.p().pvpWins, w.p().pvpLosses], [1000, 0, 0]);
  const saved = w.saved.filter((s) => s.pvp?.gauntlet).at(-1);
  assert.equal(saved.key, 'c-ann');
  assert.deepEqual([saved.pvp.gauntlet.won, saved.pvp.gauntlet.ms, saved.pvp.gauntlet.tries], [3, 60_000, 1]);
  assert.deepEqual(Object.keys(saved.pvp), ['gauntlet'], 'nothing else of the record is written');
  // Fighting again after a loss is the first bout of a new run.
  w.wait(1200);
  w.pvp.again(w.p());
  assert.equal(w.last('pvp_match_start').gauntlet.n, 1);
  assert.equal(w.p().pvpReturnPose.x, 60, 'and home is still where they came from');
});

test('all ten: the run is over, the week is cleared, and the titles are theirs', () => {
  const w = hall();
  w.pvp.gauntlet.enter(w.p());
  let told;
  const titles = [];
  for (let n = 1; n <= 10; n++) {
    told = w.settle(true).gauntlet;
    titles.push(...told.titles.map((id) => [n, id]));
    w.wait(1200);
    if (n < 10) w.pvp.again(w.p());
  }
  assert.deepEqual([told.won, told.over, told.next, told.record.clears], [10, true, undefined, 1]);
  assert.deepEqual(titles, [[5, 'sandtested'], [10, 'gauntletbreaker']]);
  w.pvp.leave(w.p());
  w.pvp.gauntlet.wear(w.p(), 'gauntletbreaker');
  assert.equal(w.p().pvpTitle, 'gauntletbreaker');
  assert.equal(w.last('pvp_gauntlet').record.title, 'gauntletbreaker');
  assert.throws(() => w.pvp.gauntlet.wear(w.p(), 'unrelenting'), /not earned/);
  assert.throws(() => w.pvp.gauntlet.wear(w.p(), 'king'), /no such title/);
  w.pvp.gauntlet.wear(w.p(), null);
  assert.equal(w.p().pvpTitle, null);
});

test('a run waits between bouts, and is over when a hunter walks out of one or stays away too long', () => {
  const w = hall();
  const enter = () => { w.wait(1200); w.pvp.gauntlet.enter(w.p()); return w.last('pvp_match_start').gauntlet.n; };
  assert.equal(enter(), 1);
  w.settle(true);
  w.pvp.leave(w.p());
  assert.equal(w.p().zone, 'Oakhollow');
  assert.equal(w.pvp.gauntlet.state(w.p()).run.won, 1);
  assert.equal(enter(), 2, 'home between bouts, and back to the next');
  w.pvp.leave(w.p());
  assert.equal(w.pvp.gauntlet.state(w.p()).run, null);
  assert.equal(enter(), 1, 'walking out of a bout ends the run');
  w.settle(true);
  w.pvp.leave(w.p());
  w.t += RUN_KEPT_MS + 1000;
  assert.equal(enter(), 1, 'a run is not kept for ever');
  w.settle(true);
  w.pvp.leave(w.p());
  w.wait(1200);
  w.pvp.gauntlet.enter(w.p(), { fresh: true });
  assert.equal(w.last('pvp_match_start').gauntlet.n, 1, 'and may be begun afresh');
});

test('a match for Combat Points calls a hunter out of the Gauntlet, and costs them nothing there', () => {
  const w = hall({ names: ['ann', 'bea'], countdownMs: 3000 });
  w.pvp.gauntlet.enter(w.p());
  w.settle(true);
  w.pvp.leave(w.p());
  w.pvp.enqueue(w.p(), '1v1');
  w.wait(1200);
  w.pvp.gauntlet.enter(w.p());
  assert.equal(w.match().gauntlet.n, 2);
  w.wait(8000);
  w.pvp.enqueue(w.p('bea'), '1v1');
  w.wait(200);
  for (const id of ['ann', 'bea']) w.pvp.confirm(w.p(id), w.p(id).pvpProposalId, true);
  w.wait(200);
  const real = w.match();
  assert.ok(real && !real.gauntlet && !real.practice, 'they are in the real match now');
  w.pvp.leave(w.p());
  w.wait(1200);
  assert.equal(w.pvp.gauntlet.state(w.p()).run.won, 1);
  w.pvp.gauntlet.enter(w.p());
  assert.equal(w.match().gauntlet.n, 2);
});

test('the turn of the week ends a run after the bout it catches, which still counts for the week it was fought in', () => {
  const w = hall();
  w.t = Date.UTC(2026, 11, 27, 23, 59, 50);
  const week = gauntletWeek(w.t);
  w.pvp.gauntlet.enter(w.p());
  const told = w.settle(true, 30_000).gauntlet;
  assert.equal(told.over, true);
  assert.equal(told.record.week, week);
  assert.equal(w.pvp.gauntlet.state(w.p()).record.won, 0, 'nothing yet in the new one');
});

test('titles are read off the record, one is worn at a time, and never one that is not theirs', () => {
  assert.equal(new Set([...COLISEUM_TITLES, ...FIELD_TITLES].map((t) => t.id)).size, COLISEUM_TITLES.length + FIELD_TITLES.length);
  assert.ok(coliseumTitles(null).every((t) => !t.open));
  let log = normalizePvpLog(null);
  for (let i = 0; i < 10; i++) log = recordPvpResult(log, '1v1', true, FRIDAY + i, 10);
  assert.ok(titleEarned('duelist', { log }));
  assert.ok(!titleEarned('lastonestanding', { log, wins: 24 }));
  assert.ok(titleEarned('lastonestanding', { log, wins: 25 }));
  assert.equal(titleWorn(null, { gauntlet: { title: 'sandtested', top: 4 } }), null);
  assert.equal(titleWorn(null, { gauntlet: { title: 'sandtested', top: 5 } }), 'sandtested');
});

test('the Gauntlet has a board: this week\'s runs, furthest first and then quickest, last week\'s gone', async () => {
  const week = gauntletWeek(FRIDAY);
  const row = (name, gauntlet, pvp = {}) => ({ key: name, name, cls: 'mage', pvp: { rating: 1000, wins: 0, losses: 0, ...pvp, gauntlet: normalizeGauntlet(gauntlet) } });
  const rows = [
    row('slow', { week, won: 6, ms: 300_000 }), row('quick', { week, won: 6, ms: 200_000 }), row('far', { week, won: 7, ms: 900_000 }),
    row('old', { week: '2026-W51', won: 10, ms: 1000, top: 10, topMs: 1000 }), row('ranked', null, { wins: 3 }),
  ];
  const world = { players: new Map(), persist: { pvpStandings: async () => rows } };
  const sent = [];
  let t = FRIDAY;
  const s = createStandings(world, { now: () => (t += 1000), send: (_, type, data) => sent.push({ type, ...data }) });
  await s.show({ userId: 'quick', charId: 'quick' }, 'gauntlet');
  const board = sent.at(-1);
  assert.deepEqual(board.rows.map((r) => [r.place, r.name, r.won, r.ms]), [[1, 'far', 7, 900_000], [2, 'quick', 6, 200_000], [3, 'slow', 6, 300_000]]);
  await s.show({ userId: 'quick', charId: 'quick' }, 'all');
  assert.deepEqual(sent.at(-1).rows.map((r) => r.name), ['ranked'], 'and nobody is ranked for Combat Points by a run');
});

test('over the wire: the page hears of the Gauntlet, the run is saved, and a page that comes back finds it', async () => {
  const srv = await startWorld();
  const conns = [];
  try {
    const join = async () => {
      const c = await open(srv.url);
      conns.push(c);
      const seen = [];
      c.on('message', (raw) => seen.push(JSON.parse(String(raw))));
      const welcome = await hello(c, 'ann', { name: 'Ann' });
      return { c, seen, welcome, say: (type, more = {}) => c.send(JSON.stringify({ v: 1, type, ...more })) };
    };
    const a = await join();
    assert.equal(a.welcome.pvp_gauntlet, true);
    assert.equal(a.welcome.you.pvp_gauntlet.won, 0);
    a.say('pvp_gauntlet');
    await waitUntil(() => a.seen.some((m) => m.type === 'pvp_match_start'));
    const start = a.seen.find((m) => m.type === 'pvp_match_start');
    assert.deepEqual([start.gauntlet.n, start.arena], [1, gauntletCard(gauntletWeek(Date.now()))[0].arena]);
    const match = [...srv.world.pvp.matches.values()][0];
    const foe = [...srv.world.pvp.champions.values()][0];
    // Struck down by the week's own rules: the champion has one health left, and the hunter swings until they land one.
    const ann = srv.world.players.values().next().value;
    await waitUntil(() => {
      if (match.winner !== undefined) return true;
      Object.assign(ann, { x: C.x + 1, z: C.z + 14, y: foe.y, hp: ann.maxHp });
      Object.assign(foe, { x: C.x - 1, z: C.z + 14, hp: 1, pvpInvulnUntil: 0 });
      try { srv.world.pvp.attack(ann, foe.id); } catch { /* not ready yet */ }
      return false;
    }, 20_000);
    await waitUntil(() => a.seen.some((m) => m.type === 'pvp_result' && m.gauntlet?.won === 1));
    a.say('pvp_leave');
    await waitUntil(() => a.seen.some((m) => m.type === 'pvp_match_end'));
    a.c.close();
    await waitUntil(() => srv.world.players.size === 0);
    const b = await join();
    assert.deepEqual([b.welcome.you.pvp_gauntlet.won, b.welcome.you.pvp_gauntlet.tries], [1, 1]);
    b.say('pvp_status');
    await waitUntil(() => b.seen.some((m) => m.type === 'pvp_status'));
    assert.equal(b.seen.find((m) => m.type === 'pvp_status').gauntlet.run.won, 1, 'the run waits for them');
    b.say('pvp_standings', { board: 'gauntlet' });
    await waitUntil(() => b.seen.some((m) => m.type === 'pvp_standings'));
    assert.deepEqual(b.seen.find((m) => m.type === 'pvp_standings').rows.map((r) => [r.name, r.won]), [['Ann', 1]]);
  } finally {
    for (const c of conns) c.close();
    await srv.close();
  }
});

test('a bout may be watched, and whoever watches is taken along to the next one', () => {
  const w = hall({ names: ['ann', 'eve'] });
  w.p('eve').hp = 90;
  w.pvp.gauntlet.enter(w.p());
  const first = w.match();
  w.t += 1000;
  w.pvp.status(w.p('eve'));
  const [row] = w.last('pvp_status', 'eve').live;
  assert.deepEqual([row.id, row.kind, row.bout, row.of], [first.id, 'gauntlet', 1, GAUNTLET_BOUTS]);
  w.pvp.watch.watch(w.p('eve'), { id: row.id });
  assert.equal(w.last('pvp_match_start', 'eve').watching, true);
  assert.equal(w.last('pvp_match_start', 'eve').kind, 'gauntlet');
  w.settle(true);
  assert.equal(w.last('pvp_result', 'eve').winner, w.last('pvp_result').winner, 'they read how it went');
  w.wait(1200);
  w.pvp.again(w.p());
  const second = w.match();
  assert.notEqual(second.id, first.id);
  assert.equal(w.p('eve').pvpMatchId, second.id);
  assert.deepEqual([w.last('pvp_match_end', 'eve').reason, w.last('pvp_match_end', 'eve').won], ['moved', false], 'the bout was not theirs to win');
  assert.equal(w.last('pvp_match_start', 'eve').gauntlet.n, 2);
  w.settle(false);
  assert.deepEqual([w.p().pvpGauntlet.won, w.p().pvpGauntlet.tries], [1, 1], 'the run counts for whoever fought it');
  assert.deepEqual(w.p('eve').pvpGauntlet, normalizeGauntlet(null), 'and for nobody else');
  assert.deepEqual(w.saved.filter((s) => s.key === 'c-eve'), []);
  w.pvp.leave(w.p('eve'));
  assert.deepEqual([w.p('eve').x, w.p('eve').z, w.p('eve').zone, w.p('eve').hp], [60, 90, 'Oakhollow', 90]);
});
