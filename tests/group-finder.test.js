import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { FINDER_INSTANCES, cleanInstances, cleanRoles, finderInstance, finderLevel, firstRole, ladder, matchGroup, rolesFor, seat, seatsAll } from '../src/data/groupFinder.js';
import { INSTANCES, setInstanceLevels } from '../src/data/instances.js';
import { CLASSES } from '../src/data/skills.js';
import { GroupFinder, arrival } from '../src/systems/groupFinder.js';
import { callLine, levels, waitLine } from '../src/ui/groupFinder.js';

const src = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const solo = (id, roles, instances, queuedAt = 0, full = true) => ({ id, members: [{ id, roles }], instances, full, queuedAt });
const names = (g) => g?.tickets.map((t) => t.id).sort();

test('every instance can be queued for, and its arrival spot is inside it', () => {
  assert.deepEqual(FINDER_INSTANCES.map((i) => i.id), INSTANCES.map((i) => i.id));
  for (const i of FINDER_INSTANCES) assert.ok(i.instance.contains(i.x, i.z), i.id);
  assert.equal(finderInstance('constructor'), null);
});

test('every class has a role, and is offered first one it can fill', () => {
  for (const cls of Object.keys(CLASSES)) assert.ok(rolesFor(cls).includes(firstRole(cls)), cls);
  assert.deepEqual(cleanRoles(['healer', 'dps', 'tank'], 'warrior'), ['tank', 'dps']);
  assert.deepEqual(cleanRoles(['healer', 'healer', 'x'], null), ['healer']);
  assert.deepEqual(cleanRoles('tank', 'warrior'), []);
  assert.deepEqual(cleanInstances(['tide', 'budge', 'tide', 'gone']), ['budge', 'tide']);
});

test('places are given so that as many as possible have one', () => {
  const many = [{ id: 'a', roles: ['tank', 'healer', 'dps'] }, { id: 'b', roles: ['tank', 'healer'] }, { id: 'c', roles: ['tank'] }, { id: 'd', roles: ['dps'] }];
  assert.deepEqual(seat(many), { a: 'dps', b: 'healer', c: 'tank', d: 'dps' });
  assert.equal(seatsAll([{ id: 'a', roles: ['tank'] }, { id: 'b', roles: ['tank'] }]), false);
});

test('the longest waiting is served first, and only with hunters who chose the same instance', () => {
  const line = [solo('t1', ['tank'], ['budge'], 5), solo('t2', ['tank'], ['tide'], 1), solo('h', ['healer'], ['budge', 'tide'], 2), solo('d1', ['dps'], ['budge', 'tide'], 3), solo('d2', ['dps'], ['budge', 'tide'], 4)];
  assert.deepEqual([names(matchGroup(line)), matchGroup(line).instance], [['d1', 'd2', 'h', 't2'], 'tide']);
  assert.equal(matchGroup(line.filter((t) => t.id !== 'h')), null);
});

test('a hundred waiting hunters are gone through in no time, even when no group can be made', () => {
  const ids = FINDER_INSTANCES.map((i) => i.id);
  const line = Array.from({ length: 100 }, (_, i) => solo(`h${i}`, i % 2 ? ['dps'] : ['tank', 'dps'], ids, i));
  const t = performance.now();
  assert.equal(matchGroup(line), null, 'nobody heals');
  assert.ok(performance.now() - t < 100, `${Math.round(performance.now() - t)} ms`);
});

test('the list runs from easy to hard, and marks what is within reach', () => {
  const at = ladder(60);
  assert.ok(at.every((i, n) => !n || at[n - 1].level <= i.level));
  assert.ok(at.filter((i) => i.suits).length >= 3 && at.some((i) => !i.suits));
  assert.ok(ladder(1).filter((i) => i.suits).length >= 3, 'the lowest hunter has somewhere to go');
  assert.match(levels(['budge']), /^Level \d+\.$/);
  assert.match(levels(['budge', 'tide']), /^Level \d+ to \d+\.$/);
  assert.equal(levels([]), '');
});

test('each instance is for the hunter level its gate names, and a hunter at the top can go anywhere', () => {
  const at = Object.fromEntries(ladder(1).map((i) => [i.id, i.level]));
  assert.deepEqual([at.budge, at.sobekar, at.blackrock, at.volcano, at.grimthresh], [15, 40, 65, 55, 99]);
  assert.ok(Object.values(at).every((l) => l >= 1 && l <= 99));
  assert.ok(ladder(99).every((i) => i.suits), 'nothing is out of reach at 99');
  assert.deepEqual([ladder(60).find((i) => i.id === 'varkarn').suits, ladder(59).find((i) => i.id === 'varkarn').suits], [true, false]);
  // The guild master moves an instance, and who it is for moves with it.
  try {
    setInstanceLevels({ budge: { level: 60 } });
    assert.equal(finderLevel('budge'), 60);
  } finally { setInstanceLevels(null); }
  assert.equal(finderLevel('budge'), 15);
});

test('a group arrives side by side, and nobody inside a wall', () => {
  const group = (n) => [0, 1, 2, 3].map((i) => ({ you: i === n }));
  const open = { walkable: () => true };
  assert.equal(new Set([0, 1, 2, 3].map((n) => JSON.stringify(arrival(open, { x: 5, z: 5, group: group(n) })))).size, 4);
  assert.deepEqual(arrival({ walkable: (x) => x > 4.5 }, { x: 5, z: 5, group: group(0) }), { x: 5, z: 5 });
});

function client({ cls = 'warrior', party = null, frames = [] } = {}) {
  const said = [];
  const game = { progress: { classId: cls, hunterLevel: 60 }, social: { snapshot: () => ({ party }) }, hud: { toast: (m) => said.push(m) }, audio: {} };
  const mmo = { game, you: { id: 'me' }, ws: { readyState: 1 }, sendPvp: (type, data) => { frames.push({ type, ...data }); return true; } };
  return { finder: new GroupFinder(mmo), mmo, frames, said };
}

test('a hunter sends only roles their class can fill, and what they chose last', () => {
  const { finder, frames } = client({ cls: 'ranger' });
  finder.choose({ roles: ['tank'], instances: ['budge'], full: true });
  finder.queue();
  assert.deepEqual(frames.at(-1), { type: 'finder_queue', roles: ['dps'], instances: ['budge'], full: true });
});

test('a World 1 without a Group Finder is told apart, and a lost connection clears the screen until World 1 speaks again', () => {
  const { finder, mmo, frames } = client();
  finder.onWelcome({});
  assert.equal(finder.available, false);
  finder.watch(true);
  assert.equal(frames.length, 0, 'an older World 1 is not asked');
  finder.onWelcome({ group_finder: true });
  assert.deepEqual([finder.available, frames.at(-1)], [true, { type: 'finder_watch', on: true }]);
  finder.onFrame({ type: 'finder_state', status: 'queued', roles: ['tank'], party: [{}], waited: 5000, quick_in: null });
  assert.equal(finder.state.status, 'queued');
  finder.onDrop();
  assert.equal(finder.state.status, 'idle');
  mmo.ws = null;
  assert.equal(finder.queue(), false);
  assert.match(finder.notice.text, /not connected/);
});

test('only the leader of a party queues it', () => {
  const party = (leader) => ({ leader, members: [{ id: 'me' }, { id: 'you' }] });
  assert.equal(client({ party: party('you') }).finder.follows, true);
  assert.equal(client({ party: party('me') }).finder.follows, false);
  assert.equal(client().finder.follows, false);
});

test('a waiting hunter is told what is missing', () => {
  const state = (more) => ({ status: 'queued', party: [{}], full: true, quickAt: null, best: { instance: 'budge', waiting: 1, tank: 1, healer: 0, dps: 0 }, ...more });
  assert.match(waitLine(state()), /first in line/);
  assert.match(waitLine(state({ best: { instance: 'budge', waiting: 2, tank: 1, healer: 0, dps: 1 } })), /still looking for a healer and 1 damage/);
  assert.match(waitLine(state({ full: false, quickAt: 9000, best: { instance: 'budge', waiting: 2 } }), 0), /2 hunters so far\. Leaves in 9 s/);
  assert.match(waitLine(state({ paused: true })), /place is kept/);
});

test('it is a tab of the Friends panel, not another button in the menu', () => {
  assert.doesNotMatch(src('index.html'), /data-panel="finder"/);
  assert.match(src('src/social/ui.js'), /\['finder', finderLabel\(\)\]/);
  const input = src('src/engine/input.js');
  assert.equal(input.split('#finder-ui').length - 1, 2, 'a tap or a wheel on its windows moves neither the hunter nor the camera');
});

const CALL = { type: 'finder_call', call_id: 'fq_1', instances: ['tide', 'budge'], full: false, waiting: 1, needed: 3, roles: ['tank', 'dps'], party: false };

test('a call is shown until it is answered, taken back or old news, and joining queues for just that', () => {
  const { finder, frames } = client();
  finder.choose({ roles: ['dps'], instances: ['orrery'], full: true });
  finder.onFrame(CALL);
  assert.equal(finder.call.instances[0], 'tide', 'the one World 1 names first stays first');
  finder.joinCall();
  assert.deepEqual(frames.at(-1), { type: 'finder_queue', roles: ['dps'], instances: ['tide', 'budge'], full: false });
  assert.deepEqual([finder.call, finder.chosen().instances], [null, ['orrery']]);
  // They need a healer: a role not chosen in the panel is taken, for the notice has said so.
  const pal = client({ cls: 'paladin' });
  pal.finder.choose({ roles: ['dps'] });
  pal.finder.onFrame({ ...CALL, full: true, roles: ['healer'] });
  pal.finder.joinCall();
  assert.deepEqual(pal.frames.at(-1).roles, ['healer']);
  finder.onFrame(CALL);
  finder.onFrame({ type: 'finder_call', call_id: 'fq_0', over: true });
  assert.ok(finder.call, 'another one was taken back');
  finder.onFrame({ type: 'finder_call', call_id: 'fq_1', over: true });
  assert.equal(finder.call, null);
  finder.onFrame({ type: 'finder_state', status: 'queued', roles: ['dps'], party: [{}] });
  finder.onFrame(CALL);
  assert.equal(finder.call, null, 'not while waiting for a group already');
});

test('no call reaches a hunter in a match, in their first steps, or who asked not to be told', () => {
  const { finder, mmo, frames } = client();
  mmo.coliseum = { match: {} };
  finder.onFrame(CALL);
  assert.equal(finder.call, null);
  mmo.coliseum = null;
  mmo.game.firstRun = { active: true };
  finder.onFrame(CALL);
  assert.equal(finder.call, null);
  mmo.game.firstRun = null;
  finder.onFrame(CALL);
  finder.hear(false);
  assert.deepEqual([finder.call, finder.hears, frames.at(-1)], [null, false, { type: 'finder_calls', on: false }]);
  finder.onWelcome({ group_finder: true });
  assert.deepEqual(frames.at(-1), { type: 'finder_calls', on: false }, 'each World 1 is told');
});

test('a call says who is missing and where they are going', () => {
  const quick = callLine(CALL);
  assert.equal(quick.title, 'A hunter is looking for a group');
  assert.match(quick.where, /, level \d+\+, or 1 more\.$/);
  assert.equal(quick.more, 'Join and you go together.');
  assert.equal(callLine({ ...CALL, party: true }).more, 'Your party would join them.');
  const full = callLine({ ...CALL, instances: ['budge'], full: true, waiting: 3, needed: 1, roles: ['healer'] });
  assert.equal(full.title, '3 hunters need a healer');
  assert.match(full.where, /^The Budge Nest, level \d+\+\.$/);
  assert.equal(full.more, 'One more and the group is full.');
  assert.equal(callLine({ ...CALL, full: true, roles: ['tank', 'dps'] }).title, 'A hunter needs a tank or damage');
});
