import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createPvpRuntime } from '../pvp.js';
import { AFAR, LESSONS, LESSON_IDS, LESSON_MASTER, learned, lessonFor, lessonPlan, normalizeLessons, yieldsAt } from '../../src/data/lessons.js';
import { GEAR } from '../../src/data/catalog.js';
import { GUARD, WEAPON_WAYS } from '../../src/data/arenaBlows.js';
import { championById } from '../../src/data/champions.js';
import { ARENA_CENTRE } from '../../src/data/arenas.js';
import { SKILLS } from '../../src/data/skills.js';
import { titleEarned } from '../../src/data/pvpTitles.js';
import { xpForLevel } from '../../src/data/gathering.js';
import { hello, open, startWorld, waitUntil } from './lib/helpers.js';

const dice = (seed = 7) => () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
const bow = GEAR.find((x) => x.item?.kind === 'ranged' && x.wtype === 'longbow' && !(x.reqAgility > 20)).id;

function hall({ weapon = null, cls = 'warrior', level = 20, done = [], skills = true, names = ['ann', 'bea'] } = {}) {
  const w = { t: 100_000, frames: [], rows: [] };
  w.world = {
    now: () => w.t, players: new Map(), dirty: new Set(),
    social: { parties: { partyOf: () => null }, onZone() {}, unwelcome: () => false },
    _send: (ws, type, data) => w.frames.push({ to: ws, type, t: w.t, ...structuredClone(data) }),
    sendSnapshot() {}, persistPose() {},
    persist: { saveCharacter: (id, patch) => { w.rows.push({ id, patch: structuredClone(patch) }); return Promise.resolve(); } },
  };
  for (const id of names) {
    w.world.players.set(id, {
      id, ws: id, name: id[0].toUpperCase() + id.slice(1), authed: true, userId: `u-${id}`, zone: 'Oakhollow', x: 60, y: 3, z: 90, yaw: 0, hp: 150, maxHp: 200, classId: cls, ...(weapon ? { combatWeapon: weapon } : {}),
      pvpRating: 1000, pvpWins: 0, pvpLosses: 0, pvpLessons: normalizeLessons({ done }), skillsLearned: skills ? Object.fromEntries(Object.keys(SKILLS).map((k) => [k, true])) : {},
      ...Object.fromEntries(['strength', 'agility', 'stamina', 'attack', 'defense', 'spirit'].map((s) => [`${s}Xp`, xpForLevel(level, s)])),
    });
  }
  w.pvp = createPvpRuntime(w.world, { random: dice(), countdownMs: 0 });
  w.p = (id) => w.world.players.get(id);
  w.ann = w.p('ann');
  w.said = (what = null) => w.frames.filter((f) => f.to === 'ann' && f.type === 'pvp_lesson' && (!what || f.id === what));
  w.last = (type, to = 'ann') => w.frames.filter((f) => f.to === to && f.type === type).at(-1);
  w.match = () => w.pvp.matches.values().next().value;
  w.ulf = () => [...w.pvp.champions.values()][0];
  w.wait = (ms, each = null) => { for (let left = ms; left > 0; left -= 33) { w.t += Math.min(33, left); w.pvp.tick(); each?.(); } };
  w.until = (when, each, most = 60_000) => { for (let ms = 0; ms < most; ms += 33) { if (when()) return true; w.wait(33, each); } return when(); };
  w.on = () => w.match()?.lesson?.on.id;
  /** Next to him, looking at him. */
  w.near = (d = 2.2) => { const c = w.ulf(); const a = Math.atan2(w.ann.x - c.x, w.ann.z - c.z); Object.assign(w.ann, { x: c.x + Math.sin(a) * d, z: c.z + Math.cos(a) * d, y: c.y, yaw: a + Math.PI }); };
  w.hit = () => { try { w.pvp.attack(w.ann, w.ulf().id); } catch { /* not yet */ } };
  /** What a hunter who is told of a finisher `ms` before it lands does about it. */
  w.coming = () => w.match().swings.find((s) => s.by === w.ulf().id);
  return w;
}
/** Doing each lesson as it is meant to be done. */
const PUPIL = {
  threes: (w) => { w.near(w.ann.combatWeapon === bow ? AFAR + 2 : 2.2); w.hit(); },
  guard: (w) => { w.near(); w.pvp.block(w.ann, true, w.ann.yaw); },
  evade: (w) => { const s = w.coming(); if (!s) { w.pvp.block(w.ann, false); w.near(); } else if (s.finish && s.at - w.t < 200) try { w.pvp.roll(w.ann); } catch { /* not ready */ } },
  perfect: (w) => { const s = w.coming(); if (!s) { w.pvp.block(w.ann, false); w.near(); } else if (s.at - w.t < 120) w.pvp.block(w.ann, true, w.ann.yaw); },
  opening: (w) => { PUPIL.perfect(w); if (!w.coming()) w.hit(); },
  skills: (w) => { w.near(); for (const id of ['shieldbash', 'cleave', 'execute', 'whirlwind']) try { w.pvp.cast(w.ann, { skill: id, yaw: w.ann.yaw, target_id: w.ulf().id, n: 1 }); } catch { /* not ready */ } },
  shrine: (w) => { const s = w.match().shrine; const at = w.match().arena.shrines[s.side]; if (s.state === 'lit') Object.assign(w.ann, { x: ARENA_CENTRE.x + at.x, z: ARENA_CENTRE.z + at.z }); },
  bout: (w) => { w.near(); w.hit(); w.ann.hp = Math.max(w.ann.hp, 100); },
};

test('the lessons are one list, each once, and what is learned is kept in order and nothing else', () => {
  assert.equal(new Set(LESSON_IDS).size, LESSONS.length);
  assert.ok(championById(LESSON_MASTER));
  assert.deepEqual(normalizeLessons(null), { done: [] });
  assert.deepEqual(normalizeLessons({ done: ['bout', 'guard', 'guard', '<b>', 7], extra: 1 }), { done: ['guard', 'bout'] });
  assert.deepEqual(learned({ done: ['guard'] }, 'threes'), { done: ['threes', 'guard'] });
  assert.deepEqual([lessonFor('threes').goal, lessonFor('threes', true).goal, lessonFor('threes', true).name], [3, 5, 'Strike from afar']);
  assert.equal(lessonFor('nothing'), null);
  assert.deepEqual(lessonPlan(null), LESSON_IDS);
  assert.deepEqual(lessonPlan({ done: LESSON_IDS }), LESSON_IDS, 'all of them again');
  assert.deepEqual(lessonPlan({ done: ['threes', 'guard'] }), LESSON_IDS.slice(2));
  assert.deepEqual(lessonPlan({ done: ['guard', 'evade'] }, 'perfect').slice(0, 2), ['perfect', 'opening']);
  assert.equal(lessonPlan({ done: ['guard'] }, 'perfect').at(-1), 'evade', 'and what was left out comes last');
  assert.ok(!lessonPlan(null, null, ['skills']).includes('skills'));
});

for (const [what, opts] of [['a blade', {}], ['a bow', { weapon: bow }]]) {
  test(`a hunter with ${what} goes through them all: each is counted, kept as it is learned, and nobody falls`, () => {
    const w = hall(opts);
    w.pvp.lessons.ask(w.ann, { do: 'start' });
    const start = w.last('pvp_match_start');
    assert.deepEqual([start.lesson.id, start.lesson.n, start.lesson.of], ['threes', 1, LESSONS.length]);
    assert.equal(start.fighters.find((f) => f.champion).champion, LESSON_MASTER);
    assert.equal(w.ulf().maxHp > 100, true);
    for (const [i, l] of LESSONS.entries()) {
      assert.equal(w.on(), l.id);
      const { goal } = lessonFor(l.id, !!opts.weapon);
      assert.ok(w.until(() => w.match().lesson.state === 'done' || !w.match(), () => { if (w.match()?.lesson.state === 'on') PUPIL[l.id](w); }, 90_000), `${l.id} comes off`);
      assert.deepEqual(w.ann.pvpLessons.done, LESSON_IDS.slice(0, i + 1));
      const told = w.said(l.id);
      assert.deepEqual([told.at(-1).state, told.at(-1).so], ['done', goal]);
      assert.deepEqual(w.rows.at(-1), { id: 'u-ann', patch: { pvp: { lessons: { done: LESSON_IDS.slice(0, i + 1) } } } }, 'and nothing else is written');
      assert.ok(!w.ann.pvpDead && !w.ulf().pvpDead);
      w.wait(2100);
    }
    const r = w.last('pvp_result');
    assert.equal(r.reason, 'lessons');
    assert.deepEqual(r.lesson, { learned: LESSON_IDS, done: LESSON_IDS, of: LESSONS.length, titles: ['wellschooled'] });
    assert.ok(titleEarned('wellschooled', { lessons: w.ann.pvpLessons }));
    assert.equal(w.ann.pvpRating, 1000);
    assert.equal(w.ann.pvpWins, 0);
    w.pvp.leave(w.ann);
    assert.deepEqual([w.ann.zone, w.ann.hp], ['Oakhollow', 150]);
    assert.equal(w.pvp.champions.size, 0);
  });
}

test('what does not come off says why: too early, too late, or not at all', () => {
  const w = hall({ done: ['threes', 'guard'] });
  w.pvp.lessons.ask(w.ann, { do: 'start' });
  assert.equal(w.on(), 'evade');
  const misses = (id) => w.said(id).map((f) => f.miss).filter(Boolean);
  w.until(() => misses('evade').length, () => w.near());
  assert.equal(misses('evade')[0], 'late');
  // Rolled as soon as it is told of, and struck when the roll is over.
  const had = misses('evade').length;
  w.until(() => misses('evade').length > had, () => { const s = w.coming(); w.near(); if (s && s.at - w.t > 400) try { w.pvp.roll(w.ann); } catch { /* not ready */ } });
  assert.equal(misses('evade').at(-1), 'early');
  w.pvp.lessons.ask(w.ann, { do: 'next' });
  assert.equal(w.on(), 'perfect');
  assert.deepEqual(w.ann.pvpLessons.done, ['threes', 'guard'], 'one that was passed over is not learned');
  w.wait(2000);
  w.until(() => misses('perfect').length, () => { w.near(); w.pvp.block(w.ann, true, w.ann.yaw, true); });
  assert.equal(misses('perfect')[0], 'early');
  assert.ok(w.match().guards.get('ann').meter < GUARD.full);
});

test('he does what the lesson is about and nothing else', () => {
  const w = hall();
  w.pvp.lessons.ask(w.ann, { do: 'start' });
  w.wait(1500);
  const swings = () => w.match().fighters.get(w.ulf().id).strikes;
  const at = { x: w.ulf().x, z: w.ulf().z };
  w.wait(8000, () => w.near());
  assert.equal(swings(), 0, 'he stands and is struck');
  assert.ok(Math.hypot(w.ulf().x - at.x, w.ulf().z - at.z) < 1);
  assert.equal(w.match().fighters.get(w.ulf().id).casts, 0);
  assert.equal(w.match().shrine.state, 'dark', 'and no shrine wakes');
});

test('whoever he brings to their knees is on their feet again, and he yields to them sooner', () => {
  const w = hall({ done: LESSON_IDS.slice(0, -1) });
  w.pvp.lessons.ask(w.ann, { do: 'start' });
  assert.equal(w.on(), 'bout');
  assert.deepEqual([yieldsAt(0), yieldsAt(1), yieldsAt(9)], [0.4, 0.55, 0.8]);
  const downs = () => w.said('bout').filter((f) => f.miss === 'down').length;
  assert.ok(w.until(() => downs() === 1, () => w.near()));
  assert.deepEqual([w.ann.hp, w.ulf().hp, !!w.ann.pvpDead], [w.ann.maxHp, w.ulf().maxHp, false]);
  assert.ok(w.until(() => downs() === 2, () => w.near()));
  const at = [];
  assert.ok(w.until(() => w.match().lesson.state === 'done', () => { at.push(w.ulf().hp / w.ulf().maxHp); PUPIL.bout(w); }));
  assert.ok(Math.min(...at) > 0.55, `he yielded at ${Math.min(...at)}`);
});

test('a lesson may be asked for by name, is left whenever one likes, and gives way to a match', () => {
  const w = hall({ done: ['threes'] });
  assert.throws(() => w.pvp.lessons.ask(w.ann, { do: 'start', id: 'dancing' }), /no such lesson/);
  assert.throws(() => w.pvp.lessons.ask(w.ann, { do: 'next' }), /not in a lesson/);
  w.pvp.lessons.ask(w.ann, { do: 'start', id: 'shrine' });
  assert.equal(w.on(), 'shrine');
  w.wait(200);
  assert.equal(w.match().shrine.state, 'wake');
  w.until(() => w.match().lesson.state === 'done', () => PUPIL.shrine(w));
  assert.deepEqual(w.ann.pvpLessons.done, ['threes', 'shrine']);
  w.pvp.leave(w.ann);
  assert.equal(w.pvp.matches.size, 0);
  w.t += 2000;
  // On a list for a match, and called out of the lesson by it.
  w.pvp.enqueue(w.ann, '1v1');
  w.pvp.lessons.ask(w.ann, { do: 'start' });
  assert.equal(w.on(), 'guard');
  w.pvp.enqueue(w.p('bea'), '1v1');
  for (const id of ['ann', 'bea']) w.pvp.confirm(w.p(id), w.p(id).pvpProposalId, true);
  assert.equal(w.match().lesson, null);
  assert.deepEqual(w.match().hunters.sort(), ['ann', 'bea']);
});

test('one with no skills yet is not asked for any, and nobody below the Colosseum\'s level is taught', () => {
  const w = hall({ skills: false });
  w.pvp.lessons.ask(w.ann, {});
  assert.ok(!w.match().lesson.plan.includes('skills'));
  const v = hall({ level: 12 });
  assert.throws(() => v.pvp.lessons.ask(v.ann, {}), /opens at level 20/);
});

test('over the wire: World 1 says it teaches, and what is learned is there at the next welcome', async () => {
  const srv = await startWorld({ pvpCountdownMs: 0, pvpLevelOf: () => 25 });
  try {
    const ws = await open(srv.url);
    const frames = [];
    ws.on('message', (raw) => frames.push(JSON.parse(raw)));
    const welcome = await hello(ws, 'ann', { name: 'Ann' });
    assert.equal(welcome.pvp_lessons, true);
    assert.equal(welcome.pvp_fill, true);
    assert.deepEqual(welcome.you.pvp_lessons, { done: [] });
    ws.send(JSON.stringify({ v: 1, type: 'pvp_lesson', do: 'start', id: 'guard' }));
    await waitUntil(() => frames.some((f) => f.type === 'pvp_lesson'));
    assert.equal(frames.find((f) => f.type === 'pvp_match_start').lesson.id, 'guard');
    ws.close();
  } finally { await srv.close(); }
});
