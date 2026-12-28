import assert from 'node:assert/strict';
import test from 'node:test';
import { CHAMPIONS_ALONE_MS, CHAMPIONS_MS, IDLE_OUT_MS, QUICK_WAIT_MS, RUN_OUT_MS, fillGroup, matchGroup } from '../../src/data/groupFinder.js';
import { start, until } from './lib/finderGroup.js';

const ticket = (id, roles, extra = {}) => ({ id, members: [{ id, roles }], instances: ['budge'], full: false, fill: true, queuedAt: 0, told: new Set(), ...extra });
const people = (run) => run.people.map((p) => p.name).sort();

/** Hunters who are strangers to each other, on their way through the Budge Nest together. */
async function group(names, opts = {}) {
  const w = await start(names);
  for (const h of w.all) w.queue(h, ['dps'], opts);
  await until(() => w.all.every((h) => h.state.status === 'queued'));
  w.skip(CHAMPIONS_MS + 1000);
  await until(() => w.all.every((h) => h.state.status === 'ready'));
  w.accept(...w.all);
  await until(() => w.all.every((h) => h.run && h.enter));
  await w.arrive(...w.all);
  return { ...w, run: w.srv.world.runs.runOf(w.all[0].id) };
}
const invite = async (w, from, to) => { w.srv.world.social.bringTogether([from.id, to.id], from.id); await until(() => to.party?.members.length > 1); };

test('who asked for hunters only is given no champions, and who asked for champions is not left without them', () => {
  const only = (id, extra) => ticket(id, ['dps'], { fill: false, ...extra });
  assert.equal(matchGroup([only('ann'), ticket('bea', ['dps'])], { now: QUICK_WAIT_MS }), null);
  assert.deepEqual(matchGroup([only('ann'), only('bea')], { now: QUICK_WAIT_MS }).champions, []);
  const group = fillGroup([ticket('ann', ['dps']), only('bea')], { now: CHAMPIONS_ALONE_MS });
  assert.deepEqual(group.tickets.map((t) => t.id), ['ann']);
  assert.equal(matchGroup([only('ann'), ticket('bea', ['dps']), only('cal'), ticket('dan', ['dps'])], { now: 0 }).tickets.length, 4, 'four hunters need no champions');
});

test('a group under way with champions is no place for whoever asked for hunters only', async () => {
  const w = await start(['ann']);
  try {
    await w.group(w.all[0], ['dps']);
    const eve = await w.join('eve');
    w.queue(eve, ['healer'], { fill: false });
    await until(() => eve.state.status === 'queued');
    w.skip(2000);
    await new Promise((r) => setTimeout(r, 150));
    assert.equal(eve.state.status, 'queued');
  } finally { await w.srv.close(); }
});

test('whoever answers a call goes with the hunter who called, whichever kind of group that one wants', async () => {
  const w = await start(['ann', 'bea']);
  const [ann, bea] = w.all;
  try {
    let call = null;
    bea.ws.on('message', (raw) => { const m = JSON.parse(String(raw)); if (m.type === 'finder_call' && !m.over) call = m; });
    w.queue(ann, ['dps'], { fill: false });
    await until(() => { w.skip(2000); return call; });
    w.queue(bea, ['dps'], { instances: call.instances, fill: true });
    await until(() => bea.state.status === 'queued');
    w.skip(QUICK_WAIT_MS);
    await until(() => ann.state.status === 'ready' && bea.state.status === 'ready');
    assert.equal(ann.state.proposal_id, bea.state.proposal_id);
    assert.equal(ann.state.slots.some((s) => s.champion), false);
  } finally { await w.srv.close(); }
});

test('a party is not offered a place in the group one of its own is in', async () => {
  const w = await start(['ann', 'dan']);
  const [ann, dan] = w.all;
  try {
    const run = await w.group(ann, ['dps']);
    await invite(w, dan, ann);
    w.queue(dan, ['dps']);
    await until(() => ann.state.status === 'roles');
    ann.send('finder_role', { check_id: ann.state.check_id, roles: ['dps'] });
    await until(() => ann.state.status !== 'roles');
    assert.equal(ann.state.joining, undefined);
    w.skip(CHAMPIONS_MS + 1000);
    await until(() => ann.state.status === 'ready' && dan.state.status === 'ready');
    w.accept(ann, dan);
    await until(() => dan.run && ann.run && ann.run.run_id !== run.id);
    const next = w.srv.world.runs.runOf(ann.id);
    assert.equal(w.srv.world.runs.runs.get(next.id), next, 'the group they are in is one that goes on');
    assert.deepEqual(people(next), ['Ann', 'Dan']);
  } finally { await w.srv.close(); }
});

test('nobody is offered a group whose party has somebody else in it, or whose hunters are not there', async () => {
  const w = await start(['ann', 'dan']);
  const [ann, dan] = w.all;
  const { runs } = w.srv.world;
  try {
    const run = await w.group(ann, ['dps']);
    assert.equal(runs.openings().length, 1);
    await invite(w, ann, dan);
    assert.equal(runs.openings().length, 0, 'Dan is in the party, and there is no making another of it');
    dan.send('party_leave');
    await until(() => !ann.party);
    assert.equal(runs.openings().length, 1);
    ann.session().lastInput = w.srv.world.now() - IDLE_OUT_MS - 5000;
    assert.equal(runs.openings().length, 0, 'nobody joins a hunter who is not at the keys');
    assert.equal(run.people.length, 1);
  } finally { await w.srv.close(); }
});

test('a friend who walks in is one of the group, in the place of a champion; and stays out of it when they say so', async () => {
  const w = await start(['ann', 'dan']);
  const [ann, dan] = w.all;
  try {
    const run = await w.group(ann, ['dps']);
    await invite(w, ann, dan);
    dan.enter = ann.enter;
    await w.arrive(dan);
    await until(() => dan.run && ann.run.members.filter((m) => !m.champion).length === 2);
    assert.equal(ann.run.members.length, 4);
    assert.ok(dan.run.members.find((m) => m.you).role);
    assert.equal(dan.enter.there, true);
    assert.ok(ann.notices.some((n) => /^Dan joined your group/.test(n)));
    assert.ok(!dan.notices.some((n) => /joined your group/.test(n)), 'that is for the others to hear');
    dan.send('finder_leave');
    await until(() => dan.over);
    w.skip(3000);
    await new Promise((r) => setTimeout(r, 200));
    assert.deepEqual(people(run), ['Ann'], 'who left it is not put back');
    assert.equal(ann.party.members.length, 2, 'and is still in the party');
  } finally { await w.srv.close(); }
});

test('a stranger who joins on the way parts from the party with the group, as those who began it do', async () => {
  const w = await start(['ann']);
  const [ann] = w.all;
  try {
    await w.group(ann, ['dps']);
    const eve = await w.join('eve');
    w.queue(eve, ['dps']);
    await until(() => eve.state.status === 'ready');
    w.accept(eve);
    await until(() => eve.run && ann.party?.members.length === 2);
    eve.send('finder_leave');
    await until(() => eve.over && !ann.party && !eve.party);
  } finally { await w.srv.close(); }
});

test('a stranger who is gone too long is out of the party as well', async () => {
  const w = await group(['ann', 'bea']);
  const [, bea] = w.all;
  try {
    Object.assign(bea.session(), { x: 72, z: 73, zone: 'Oakhollow' });
    await until(() => w.run.people.find((p) => p.name === 'Bea').outAt);
    // Both are still there all that while: the server lets go of whoever is silent, and may look before a ping of theirs is in.
    for (const h of w.all) h.session().last = w.srv.world.now() + RUN_OUT_MS + 1000;
    w.skip(RUN_OUT_MS + 1000);
    await until(() => bea.over);
    await until(() => !bea.party);
  } finally { await w.srv.close(); }
});

test('a vote counts again when somebody else goes, or the hunter it is about is away', async () => {
  const w = await group(['ann', 'bea', 'cal']);
  const [ann, bea, cal] = w.all;
  try {
    ann.send('finder_out', { id: cal.id });
    await until(() => cal.run.members.find((m) => m.you).out === 1);
    cal.session().lastInput = w.srv.world.now() - IDLE_OUT_MS - 5000;
    await until(() => cal.over);
    assert.deepEqual(people(w.run), ['Ann', 'Bea']);
    assert.ok(bea.run);
  } finally { await w.srv.close(); }
});

test('whoever fell with the boss is waited for, and whoever was sent out stays out on the way on', async () => {
  const w = await group(['ann', 'bea']);
  const [ann, bea] = w.all;
  const { world } = w.srv;
  try {
    const boss = w.run.monsters.find((m) => m.type === w.run.goal.type);
    w.run.barred.add('user-x');
    world.runs.dealt(ann.session(), boss, 5, true);
    await until(() => ann.run.onward);
    for (const c of w.run.champions) Object.assign(c, { x: c.x + 60 });
    Object.assign(bea.session(), { hp: 0, x: bea.session().x + 6 });
    ann.send('finder_next', { instance: ann.run.onward.options[0] });
    await until(() => ann.run.onward?.you || !ann.run.done);
    assert.equal(ann.run.done, true, 'Bea lies on the floor: there is time to get up');
    bea.session().hp = 20;
    bea.send('finder_next', { instance: ann.run.onward.options[0] });
    await until(() => ann.run && !ann.run.done && bea.run && !bea.run.done);
    assert.ok(world.runs.runOf(ann.id).barred.has('user-x'));
  } finally { await w.srv.close(); }
});
