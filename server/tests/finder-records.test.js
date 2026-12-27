import assert from 'node:assert/strict';
import test from 'node:test';
import { densCleared, groupsAfter, normalizeGroups } from '../../src/data/finderRecord.js';
import { CHAMPIONS_MS, IDLE_OUT_MS, ONWARD_MS, finderInstance, votesOut } from '../../src/data/groupFinder.js';
import { start, until } from './lib/finderGroup.js';

/** Two hunters as one group in the Budge Nest, with two champions. */
async function pair(names = ['ann', 'bea'], extra) {
  const w = await start(names);
  for (const h of w.all) w.queue(h, ['dps'], extra);
  await until(() => w.all.every((h) => h.state.status === 'queued'));
  w.skip(CHAMPIONS_MS + 1000);
  await until(() => w.all.every((h) => h.state.status === 'ready'));
  w.accept(...w.all);
  await until(() => w.all.every((h) => h.run && h.enter && h.party));
  await w.arrive(...w.all);
  return { ...w, run: w.srv.world.runs.runOf(w.all[0].id) };
}
/** Somebody brings the boss down, having done all of the work, or only the end of it. */
async function fell(w, run, by, { share = 1 } = {}) {
  const { world } = w.srv;
  const boss = run.monsters.find((m) => m.type === run.goal.type);
  Object.assign(by.session(), { x: boss.x + 2, z: boss.z });
  if (share < 1) boss.hp = Math.ceil(boss.maxHp * share);
  // One blow goes only so deep, whoever strikes it.
  for (let i = 0; i < 400 && !boss.dead; i++) await world.combatLoot.strike(by.session(), boss, boss.maxHp, false);
  assert.equal(boss.dead, true);
}

test('a record: how often and how quickly, and only what is one', () => {
  let { groups, mark } = groupsAfter(null, 'budge', { ms: 90_000, fair: true });
  assert.deepEqual([groups, mark], [{ n: 1, dens: { budge: [1, 90_000, 90_000] } }, { n: 1, was: 0, ms: 90_000, first: true, best: false }]);
  ({ groups, mark } = groupsAfter(groups, 'budge', { ms: 60_000, fair: false }));
  assert.deepEqual([groups.dens.budge, mark], [[2, 60_000, 90_000], { n: 2, was: 90_000, ms: 60_000, first: false, best: true }], 'too high for the standings: their own best all the same');
  ({ groups, mark } = groupsAfter(groups, 'budge'));
  assert.deepEqual([groups.dens.budge, mark.best], [[3, 60_000, 90_000], false], 'cleared, without a time');
  ({ groups } = groupsAfter(groups, 'sewers', { ms: 50_000, fair: true }));
  assert.deepEqual([groups.n, densCleared(groups)], [4, 2]);
  assert.deepEqual(normalizeGroups({ n: -4, dens: { budge: [2, -1, 'x'], 'no such; den': [1, 1, 1], ice: [0, 5, 5], tide: 7 } }), { n: 2, dens: { budge: [2, 0, 0] } });
  assert.deepEqual(normalizeGroups('what'), { n: 0, dens: {} });
});

test('the boss falls: it goes on the hunter\'s record, is saved, and stands on the board', async () => {
  const w = await start(['ann']);
  const { srv, all: [ann] } = w;
  try {
    ann.send('finder_about', { instance: 'budge' });
    await until(() => ann.about);
    assert.deepEqual([ann.about.foes[0], ann.about.rows, ann.about.you], [['giantbudgedragon', 1], [], null], 'the boss first, and nobody has been');
    const run = await w.group(ann, ['dps']);
    await fell(w, run, ann);
    await until(() => ann.run?.done);
    assert.deepEqual([ann.run.mark.n, ann.run.mark.first], [1, true]);
    const { userId, charId, finderGroups } = ann.session();
    assert.equal(finderGroups.dens.budge[1], ann.run.took);
    await until(async () => (await srv.world.persist.loadCharacter(charId || userId))?.state?.pvp?.groups?.n === 1);
    const { state } = await srv.world.persist.loadCharacter(charId || userId);
    assert.deepEqual([state.pvp.groups, state.pvp.rating], [finderGroups, 1000], 'and nothing else of the save has moved');
    w.skip(61_000);
    ann.about = null;
    ann.send('finder_about', { instance: 'budge' });
    ann.send('finder_records');
    await until(() => ann.about && ann.records);
    assert.deepEqual([ann.about.you.place, ann.about.you.me, ann.about.rows[0].ms], [1, true, ann.run.took]);
    assert.equal(JSON.stringify([ann.about, ann.records]).includes(charId || userId), false, 'the row they are saved in is nobody\'s business');
    assert.deepEqual([ann.records.rows[0].name, ann.records.rows[0].dens, ann.records.rows[0].n], ['Ann', 1, 1]);
  } finally { await srv.close(); }
});

test('no time for whoever comes late, or for a boss that others wore down', async () => {
  const w = await start(['ann']);
  const { srv, all: [ann] } = w;
  try {
    const run = await w.group(ann, ['dps']);
    const pal = await w.join('eve');
    w.queue(pal, ['healer'], { fill: false });
    await until(() => pal.state.status === 'ready');
    w.accept(pal);
    await until(() => pal.run);
    await w.arrive(pal);
    await fell(w, run, ann);
    await until(() => ann.run?.done && pal.run?.done);
    assert.deepEqual([ann.session().finderGroups.dens.budge[1] > 0, pal.session().finderGroups.dens.budge], [true, [1, 0, 0]]);
  } finally { await srv.close(); }
  const other = await start(['ann']);
  try {
    const run = await other.group(other.all[0], ['dps']);
    await fell(other, run, other.all[0], { share: 0.2 });
    await until(() => other.all[0].run?.done);
    assert.deepEqual(other.all[0].session().finderGroups.dens.budge, [1, 0, 0]);
  } finally { await other.srv.close(); }
});

test('going on together: the group is asked, goes where most want to, and keeps its champions', async () => {
  const w = await pair();
  const { srv, run, all: [ann, bea] } = w;
  try {
    const had = run.champions.map((c) => c.name).sort();
    ann.send('finder_next', { instance: 'sewers' });
    await until(() => ann.errors.length);
    assert.match(ann.errors[0].message, /cannot go there now/);
    Object.assign(bea.session(), { x: ann.session().x, z: ann.session().z });
    await fell(w, run, ann);
    await until(() => bea.run?.onward);
    const { options } = bea.run.onward;
    assert.ok(options.length >= 2 && !options.includes('budge'), `${options}`);
    ann.enter = bea.enter = null;
    ann.send('finder_next', { instance: options[0] });
    await until(() => bea.run.onward.votes[options[0]].length === 1);
    assert.deepEqual([bea.run.onward.votes[options[0]], bea.run.onward.you, bea.run.onward_in > 0, bea.enter], [['Ann'], null, true, null]);
    bea.send('finder_next', { instance: options[0] });
    await until(() => ann.enter && bea.enter && ann.run && !ann.run.done);
    assert.deepEqual([ann.enter.instance, bea.enter.instance], [options[0], options[0]]);
    const next = srv.world.runs.runOf(ann.id);
    assert.notEqual(next, run);
    assert.equal(srv.world.runs.runOf(bea.id), next);
    assert.deepEqual(next.champions.map((c) => c.name).sort(), had, 'the same company');
    assert.equal(srv.world.runs.runs.size, 1);
    assert.equal(ann.party.members.length, 2);
  } finally { await srv.close(); }
});

test('who has not answered is left behind after a while, and told', async () => {
  const w = await pair();
  const { srv, run, all: [ann, bea] } = w;
  try {
    await fell(w, run, ann);
    await until(() => ann.run?.onward);
    ann.send('finder_next', { instance: ann.run.onward.options[0] });
    await until(() => bea.run.onward_in > 0);
    w.skip(ONWARD_MS + 500);
    await until(() => bea.over && ann.run && !ann.run.done);
    assert.ok(bea.notices.some((n) => /went on to/.test(n)));
    const next = srv.world.runs.runOf(ann.id);
    assert.deepEqual([next.people.length, next.champions.length, srv.world.runs.runOf(bea.id)], [1, 3, null], 'a champion for the place Bea had');
    await until(() => !(bea.party?.members.length > 1));
    w.queue(bea, ['dps']);
    await until(() => bea.state.status === 'queued');
  } finally { await srv.close(); }
});

test('who has queued for something else is not waited for, and not carried off', async () => {
  const w = await pair();
  const { srv, run, all: [ann, bea] } = w;
  try {
    await fell(w, run, ann);
    await until(() => ann.run?.onward);
    const [there] = ann.run.onward.options;
    ann.send('finder_next', { instance: there });
    await until(() => ann.run.onward.you === there);
    // The two are a party now, so whoever leads it puts both of them in line.
    w.queue(ann.party.leader === ann.id ? ann : bea, ['dps'], { instances: ['tide'], fill: false });
    await until(() => ann.state.status !== 'idle');
    w.skip(ONWARD_MS + 500);
    await until(() => ann.run.onward && !ann.run.onward.you);
    assert.equal(srv.world.runs.runOf(ann.id), run, 'nobody was left to go, so nobody went');
    ann.send('finder_next', { instance: there });
    await until(() => ann.errors.length);
    assert.match(ann.errors.at(-1).message, /in the queue for another group/);
  } finally { await srv.close(); }
});

test('a champion takes the place of a hunter who goes; a group of hunters alone is asked first', async () => {
  const w = await pair();
  const { srv, run, all: [ann, bea] } = w;
  try {
    bea.send('finder_leave');
    await until(() => ann.run.members.length === 4 && ann.run.members.filter((m) => m.champion).length === 3);
    assert.ok(ann.notices.some((n) => /^Bea left your group\. \S+ takes the place\.$/.test(n)), `${ann.notices}`);
    assert.ok(run.champions.every((c) => finderInstance('budge').instance.contains(c.x, c.z)));
  } finally { await srv.close(); }
  const own = await pair(['ann', 'bea'], { fill: false });
  const [cal, dot] = own.all;
  try {
    assert.equal(own.run.champions.length, 0);
    dot.send('finder_leave');
    await until(() => cal.run.members.length === 1);
    cal.send('finder_champions');
    await until(() => cal.run.members.length === 4);
    assert.deepEqual(cal.run.members.filter((m) => m.champion).map((m) => m.role), ['tank', 'healer', 'dps']);
  } finally { await own.srv.close(); }
});

test('voting out: two for somebody who is there, one for somebody who is not, and never one against one', async () => {
  assert.deepEqual([votesOut(1, false), votesOut(1, true), votesOut(2, false), votesOut(3, false), votesOut(3, true)], [null, 1, 2, 2, 1]);
  const w = await pair(['ann', 'bea', 'cal']);
  const { srv, run, all: [ann, bea, cal] } = w;
  try {
    ann.send('finder_out', { id: cal.id });
    await until(() => cal.run.members.find((m) => m.you).out === 1);
    assert.equal(ann.run.members.find((m) => m.id === cal.id).out_you, true);
    assert.equal(run.people.length, 3, 'one is not enough');
    ann.send('finder_out', { id: cal.id });
    bea.send('finder_out', { id: cal.id });
    await until(() => cal.over);
    assert.ok(cal.notices.includes('Your group sent you out.'));
    await until(() => ann.party.members.length === 2);
    await until(() => ann.run.members.length === 4);
    // They cannot queue their way straight back in.
    const opening = srv.world.runs.openings().find((o) => o.run === run);
    assert.equal(srv.world.runs.fits(opening, [{ id: cal.id, roles: ['dps'] }]), false);
    ann.send('finder_out', { id: bea.id });
    await until(() => ann.errors.length === 1);
    assert.match(ann.errors[0].message, /Between two hunters/);
    bea.session().lastInput = srv.world.now() - IDLE_OUT_MS - 1000;
    await until(() => ann.run.members.find((m) => m.id === bea.id).idle);
    ann.send('finder_out', { id: bea.id });
    await until(() => bea.over);
    assert.deepEqual(run.people.map((p) => p.name), ['Ann']);
  } finally { await srv.close(); }
});

test('a shut ward says how many still hold it', async () => {
  const w = await start(['ann']);
  const { srv, all: [ann] } = w;
  try {
    const run = await w.group(ann, ['dps'], { instances: ['piratecove'] });
    await until(() => ann.run.ward > 0);
    const n = ann.run.ward;
    const guard = run.monsters.find((m) => run.shutWards[0].crews.includes(m.crew) && !m.dead);
    Object.assign(guard, { dead: true, hp: 0 });
    await until(() => ann.run.ward === n - 1);
  } finally { await srv.close(); }
});
