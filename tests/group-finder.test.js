import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { FINDER_INSTANCES, cleanInstances, cleanRoles, finderInstance, finderLevel, firstRole, ladder, matchGroup, rolesFor, seat, seatsAll } from '../src/data/groupFinder.js';
import { INSTANCES, setInstanceLevels } from '../src/data/instances.js';
import { CLASSES } from '../src/data/skills.js';
import { GroupFinder, arrival } from '../src/systems/groupFinder.js';
import { questById } from '../src/data/quests.js';
import { bossTip, dropsIn, fastestHtml, recordLine, recordsHtml } from '../src/ui/finderGuide.js';
import { goalLine, markLine, memberLine, roleWanted, sheetRows } from '../src/ui/finderRun.js';
import { callLine, gateNear, levels, questBosses, waitLine } from '../src/ui/groupFinder.js';
import { workMs } from './support/work.js';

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
  const took = workMs(() => assert.equal(matchGroup(line), null, 'nobody heals'));
  assert.ok(took < 100, `${Math.round(took)} ms`);
});

test('audit: role availability is separate for each instance and each pass through the queue', () => {
  const both = ['budge', 'tide'];
  const line = [solo('tank', ['tank'], both, 1), solo('a', ['dps'], both, 2), solo('b', ['dps'], both, 3)];
  assert.equal(matchGroup(line), null);
  line.push(solo('healer', ['healer'], ['tide'], 4));
  assert.equal(matchGroup(line).instance, 'tide');
  line[3].instances = ['budge'];
  assert.equal(matchGroup(line).instance, 'budge');
  line.pop();
  assert.equal(matchGroup(line), null);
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
  finder.choose({ roles: ['tank'], instances: ['budge'], kind: 'full' });
  finder.queue();
  assert.deepEqual(frames.at(-1), { type: 'finder_queue', roles: ['dps'], instances: ['budge'], full: true, fill: false });
  finder.choose({ kind: 'champions' });
  finder.queue();
  assert.deepEqual([frames.at(-1).full, frames.at(-1).fill], [false, false], 'a World 1 without champions is asked for a quick group');
  finder.onWelcome({ group_finder: true, finder_runs: true });
  finder.queue();
  assert.deepEqual([frames.at(-1).full, frames.at(-1).fill], [false, true]);
  finder.queueFor('tide');
  assert.deepEqual([frames.at(-1).instances, finder.chosen().instances], [['tide'], ['budge']], 'at a gate one queues for that instance, and the choices stay');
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
  const fill = (more) => waitLine(state({ full: false, fill: true, fillAt: 8000, ...more }), 0);
  assert.match(fill(), /Looking for hunters\. You leave in 8 s: champions take the empty places/);
  assert.match(fill({ told: 3 }), /3 hunters have been told/);
  assert.match(fill({ best: { instance: 'budge', waiting: 2 } }), /1 other hunter so far/);
  assert.match(fill({ fillAt: 0 }), /about to leave/);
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
  finder.choose({ roles: ['dps'], instances: ['orrery'], kind: 'full' });
  finder.onFrame(CALL);
  assert.equal(finder.call.instances[0], 'tide', 'the one World 1 names first stays first');
  finder.joinCall();
  assert.deepEqual(frames.at(-1), { type: 'finder_queue', roles: ['dps'], instances: ['tide', 'budge'], full: false, fill: false });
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

const RUN = {
  type: 'finder_run', run_id: 'fr_1', instance: 'budge', orders: 'lead', open: true, elapsed: 5000, felled: 2, left: 9,
  goal: { type: 'giantbudgedragon', need: 1, done: 0 }, boss: { up: true, hp: 90, max_hp: 100, fighting: false },
  members: [{ id: 'c_ulfgar_1', name: 'Ulfgar', title: 'the Wall', role: 'tank', champion: true, here: true, hp: 10, max_hp: 20, level: 60 }, { id: 'me', name: 'Ann', role: 'dps', you: true, here: true, hp: 20, max_hp: 20, level: 60 }],
};

test('a group under way is kept as World 1 tells it, and what everybody did is there to read once', () => {
  const { finder, frames, said } = client();
  finder.onWelcome({ group_finder: true, finder_runs: true });
  finder.onFrame({ ...RUN, notice: 'Bea joined your group.' });
  assert.equal(finder.run.run_id, 'fr_1');
  assert.deepEqual(said, ['Bea joined your group.']);
  assert.equal(finder.report, null);
  finder.order('follow'); finder.goBack(); finder.leaveRun();
  assert.deepEqual(frames.slice(-3), [{ type: 'finder_orders', orders: 'follow' }, { type: 'finder_return' }, { type: 'finder_leave' }]);
  const sheet = [{ name: 'Ann', role: 'dps', you: true, dealt: 900, mended: 0, taken: 5, falls: 0 }];
  finder.onFrame({ ...RUN, done: true, took: 60_000, sheet });
  assert.equal(finder.report.sheet, sheet);
  finder.read();
  finder.onFrame({ ...RUN, done: true, took: 60_000, sheet });
  assert.equal(finder.report, null, 'read is read');
  finder.onFrame({ type: 'finder_run', over: true, run_id: 'fr_1' });
  assert.equal(finder.run, null);
  finder.onFrame(RUN);
  finder.onDrop();
  assert.equal(finder.run, null, 'until World 1 says so again');
});

test('a hunter who falls in the instance of their group stands up where the group last rested, and nobody else does', () => {
  const { finder } = client();
  const inside = finderInstance('budge');
  finder.game.world = { realm: 'cave' };
  finder.game.player = { pos: { x: inside.x, z: inside.z } };
  assert.equal(finder.wakesAt, null, 'without a group it is the village');
  finder.onFrame(RUN);
  assert.deepEqual([finder.wakesAt.x, finder.wakesAt.z], [inside.x, inside.z], 'a World 1 of before: inside the gate');
  finder.onFrame({ ...RUN, camp: [inside.x + 20, inside.z + 4] });
  assert.deepEqual(finder.wakesAt, { name: inside.name, x: inside.x + 20, z: inside.z + 4 });
  finder.game.player.pos = { x: 72, z: 73 };
  assert.equal(finder.wakesAt, null);
  finder.game.player.pos = { x: inside.x, z: inside.z };
  finder.onFrame({ ...RUN, done: true, took: 1, sheet: [] });
  assert.equal(finder.wakesAt, null);
});

test('the group in words: who is down, who is away, how far it has come', () => {
  const m = (more) => memberLine({ ...RUN.members[0], ...more });
  assert.equal(m(), 'Tank · champion');
  assert.equal(memberLine(RUN.members[1]), 'Damage · level 60');
  assert.equal(m({ hp: 0, up_in: 9 }), 'Down, back in 9 s');
  assert.equal(m({ away: true }), 'Lost connection');
  assert.equal(m({ here: false }), 'Not in the instance');
  assert.equal(m({ idle: true }), 'Standing idle');
  assert.equal(goalLine({ ...RUN }, 0), 'Giant Budge Dragon');
  assert.equal(goalLine({ ...RUN, boss: { up: false }, bossAt: 65_000 }, 0), 'Boss back in 1:05');
  assert.match(goalLine({ ...RUN, goal: { type: 'wraith', need: 4, done: 1 } }, 0), /: 1 of 4$/);
  assert.equal(goalLine({ ...RUN, done: true }, 0), 'Cleared');
  const rows = sheetRows([{ name: '<b>', role: 'dps', dealt: 10, mended: 0, taken: 3, falls: 1 }, { name: 'Ann', you: true, role: 'healer', dealt: 5, mended: 7, taken: 1, falls: 0 }]);
  assert.match(rows, /&lt;b&gt;/);
  assert.equal(rows.split('class="best"').length - 1, 3);
});

test('at the gate of an instance its queue is one press away, and a quest for its boss is marked', () => {
  for (const i of FINDER_INSTANCES) assert.equal(gateNear(i.out)?.out && Math.hypot(gateNear(i.out).out.x - i.out.x, gateNear(i.out).out.z - i.out.z) < 9, true, i.id);
  assert.equal(gateNear({ x: 72, z: 73 }), null);
  assert.equal(gateNear(undefined), null);
  const quest = questById('budgenest');
  const step = quest.steps.findIndex((s) => s.id === 'nest-giant');
  assert.deepEqual([...questBosses({ state: { quests: { budgenest: { started: true, step } } } })], ['giantbudgedragon']);
  assert.equal(questBosses({ state: { quests: { budgenest: { started: true, done: true, step } } } }).size, 0);
  assert.equal(questBosses(null).size, 0);
});

test('what a hunter has cleared comes with the welcome and grows with every boss; an old World 1 keeps none of it', () => {
  const { finder, frames } = client();
  finder.onWelcome({ group_finder: true, finder_runs: true });
  const n = frames.length;
  assert.equal(finder.askAbout('budge') || finder.askRecords(), false);
  assert.equal(frames.length, n, 'and is not asked for what it does not know');
  finder.onWelcome({ group_finder: true, finder_runs: true, finder_records: true, you: { finder_groups: { n: 2, dens: { budge: [2, 80_000, 80_000] } } } });
  finder.askAbout('budge'); finder.askRecords();
  assert.deepEqual(frames.slice(-2), [{ type: 'finder_about', instance: 'budge' }, { type: 'finder_records' }]);
  finder.onFrame({ type: 'finder_about', instance: 'budge', foes: [['giantbudgedragon', 1]], rows: [], you: null });
  finder.onFrame({ type: 'finder_records', rows: [], you: null });
  assert.deepEqual([finder.about.foes[0][1], finder.records.rows], [1, []]);
  finder.askAbout('tide');
  assert.equal(finder.about, null, 'never one instance under the name of another');
  finder.onFrame({ ...RUN });
  finder.onFrame({ ...RUN, done: true, took: 60_000, sheet: [], mark: { n: 3, was: 80_000, ms: 60_000, first: false, best: true } });
  assert.deepEqual([finder.groups.n, finder.groups.dens.budge.slice(0, 2)], [3, [3, 60_000]]);
  finder.onFrame({ ...RUN, done: true, took: 60_000, sheet: [], mark: { n: 3, was: 80_000, ms: 60_000, first: false, best: true } });
  assert.equal(finder.groups.n, 3, 'counted once');
  finder.goOn('tide'); finder.sendOut('p_2'); finder.callChampions();
  assert.deepEqual(frames.slice(-3), [{ type: 'finder_next', instance: 'tide' }, { type: 'finder_out', id: 'p_2' }, { type: 'finder_champions' }]);
});

test('the hunter marks the monster they have targeted, where World 1 knows of marks', () => {
  const { finder, frames } = client();
  finder.onFrame(RUN);
  finder.game.targeting = { monster: null };
  assert.equal(finder.markTarget(), false, 'nothing targeted');
  finder.game.targeting.monster = { serverId: 'm_7' };
  finder.markTarget();
  assert.deepEqual(frames.at(-1), { type: 'finder_mark', monster_id: 'm_7' });
  assert.equal(finder.marks, false);
  finder.onWelcome({ group_finder: true, finder_runs: true, finder_marks: true });
  assert.equal(finder.marks, true);
});

test('a healer\'s prayer goes to whoever is worst off, and a role skill to World 1 with the foe that is targeted', () => {
  const { finder, frames } = client();
  const at = (x) => ({ x, y: 0, z: 0 });
  Object.assign(finder.game, { player: { pos: at(0), hp: 90, maxHp: 100 }, remotes: new Map([['wv:c_ulfgar_1', { id: 'wv:c_ulfgar_1', ...at(5) }], ['wv:p_2', { id: 'wv:p_2', ...at(30) }]]), targeting: { monster: { serverId: 'm_7' } } });
  const [ulfgar, me] = RUN.members;
  const bea = { id: 'p_2', name: 'Bea', role: 'dps', here: true, hp: 1, max_hp: 9, level: 50 };
  finder.onFrame({ ...RUN, members: [ulfgar, { ...me, role: 'healer' }, bea] });
  assert.deepEqual([finder.role, finder.worstOff(24), finder.useRole()], [null, null, false], 'a World 1 of before knows nothing of it');
  finder.onWelcome({ group_finder: true, finder_runs: true, finder_roles: true });
  finder.onFrame({ ...RUN, members: [ulfgar, { ...me, role: 'healer' }, bea] });
  assert.equal(finder.worstOff(24).id, 'wv:c_ulfgar_1', 'Bea is worse off, but out of reach');
  finder.game.player.hp = 20;
  assert.equal(finder.worstOff(24), null, 'the healer needs it most');
  finder.useRole();
  assert.deepEqual(frames.at(-1), { type: 'finder_role_skill', monster_id: 'm_7' });
  finder.onFrame({ ...RUN, skill_in: 20_000, members: [ulfgar, { ...me, role: 'healer' }] });
  assert.equal(finder.useRole(), false, 'it rests');
  finder.onFrame({ ...RUN, members: [ulfgar, { ...me, role: 'dps' }] });
  assert.equal(finder.worstOff(24), null, 'only a healer looks after the others');
});

test('helped up: the hunter stands where they lie, and only then World 1 is told so', () => {
  const { finder, frames } = client();
  const up = [];
  Object.assign(finder.game, { player: { pos: { x: 0, y: 0, z: 0 }, dead: false, hp: 0, maxHp: 100 }, helpedUp: (hp) => up.push(hp) });
  finder.onWelcome({ group_finder: true, finder_runs: true, finder_roles: true });
  const n = frames.length;
  finder.onFrame({ type: 'finder_up', by: 'Bea', hp: 40 });
  assert.deepEqual([up, frames.length], [[], n], 'up already');
  finder.game.player.dead = true;
  const [ulfgar, me] = RUN.members;
  finder.onFrame({ ...RUN, members: [ulfgar, { ...me, hp: 0, help: { by: 'Ulfgar', done: 0.3 } }] });
  assert.deepEqual([finder.helpers, finder.rescue.by], [true, 'Ulfgar']);
  finder.onFrame({ type: 'finder_up', by: 'Bea', hp: 4000 });
  assert.deepEqual([up, frames.at(-1)], [[100], { type: 'finder_stand' }]);
});

test('the frame says who is hunted, who helps whom, and when a role skill is worth using', () => {
  const m = { role: 'dps', here: true, hp: 10, max_hp: 20, champion: true };
  assert.equal(memberLine({ ...m, on: 2 }), '2 foes on them');
  assert.equal(memberLine({ ...m, role: 'tank', on: 2 }), 'Tank · champion');
  assert.equal(memberLine({ ...m, hp: 0, help: { by: 'Bea', done: 0 } }), 'Bea is on the way');
  assert.equal(memberLine({ ...m, hp: 0, help: { by: 'Bea', done: 0.4 } }), 'Bea helps them up');
  const run = (...members) => ({ members, boss: { fighting: false } });
  assert.deepEqual([roleWanted(run(m), 'tank'), roleWanted(run({ ...m, on: 1 }), 'tank'), roleWanted(run({ ...m, role: 'tank', on: 1 }), 'tank')], [false, true, false]);
  assert.deepEqual([roleWanted(run({ ...m, hp: 19 }), 'healer'), roleWanted(run(m), 'healer'), roleWanted(run({ ...m, hp: 0 }), 'healer')], [false, true, true]);
  assert.deepEqual([roleWanted(run(m), 'dps'), roleWanted({ members: [], boss: { fighting: true } }, 'dps')], [false, true]);
});

test('a vote to send somebody out is told to the others, not to the one it is about, and not to who has voted', () => {
  const { finder, said } = client();
  const bea = { id: 'p_2', name: 'Bea', role: 'healer', here: true, hp: 5, max_hp: 9, level: 50 };
  finder.onFrame({ ...RUN, members: [...RUN.members, bea] });
  finder.onFrame({ ...RUN, members: [...RUN.members, { ...bea, out: 1, out_you: true }] });
  finder.onFrame({ ...RUN, members: [RUN.members[0], { ...RUN.members[1], out: 1 }, bea] });
  assert.deepEqual(said, []);
  finder.onFrame({ ...RUN, members: [...RUN.members, { ...bea, out: 1 }] });
  assert.equal(said.length, 1);
  assert.match(said[0], /send Bea out/);
});

test('the guide in words: the great attack, what falls there and nowhere else, records and boards', () => {
  assert.deepEqual([bossTip('giantbudgedragon').title, bossTip('wraith').title, bossTip('nobody')], ['Belly Flop', 'Spirit Orbs', null]);
  for (const i of FINDER_INSTANCES) assert.ok(dropsIn(i).length, i.id);
  const [mine, deeps] = ['mine', 'deeps'].map((id) => dropsIn(finderInstance(id)).map((d) => d.gear.id));
  assert.equal(mine.some((id) => deeps.includes(id)), false, 'one boss, two instances: each leaves its own');
  assert.deepEqual([recordLine(undefined), recordLine([1, 0, 0]), recordLine([3, 72_000, 0]), recordLine([3, 72_000, 0], true)], ['', 'Cleared once', 'Cleared 3 times · best 1:12', 'Cleared 3× · best 1:12']);
  assert.match(markLine({ n: 4, was: 80_000, ms: 60_000, best: true }, 60_000), /0:20 quicker/);
  assert.match(markLine({ n: 4, was: 50_000, ms: 60_000 }, 60_000), /best is 0:50/);
  assert.match(markLine({ n: 1, was: 0, ms: 0, first: true }, 60_000), /without a time/);
  const rows = [{ place: 1, name: '<i>', cls: 'mage', online: true, ms: 72_000, dens: 4, n: 9 }];
  const you = { place: 9, name: 'Ann', cls: 'warrior', me: true, ms: 99_000, dens: 1, n: 1 };
  assert.match(fastestHtml({ rows, you }), /&lt;i&gt;.*1:12.*class="me apart".*1:39/s);
  assert.match(recordsHtml({ rows, you: null }), /class="pts">4<small> of 33/);
  assert.match(fastestHtml({ rows: [], you: null }), /Nobody has a time/);
});

test('whoever picked no instances is offered more as they rise; what was picked stays, and is each account\'s own', () => {
  const kept = new Map();
  const was = globalThis.localStorage;
  globalThis.localStorage = { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, v), removeItem: (k) => kept.delete(k) };
  const suits = (level) => ladder(level).filter((i) => i.suits).map((i) => i.id);
  const on = (level, address) => { const { finder, mmo } = client(); Object.assign(mmo.game.progress, { hunterLevel: level, address }); return finder; };
  try {
    on(20, 'ann').choose({ roles: ['dps'] });
    assert.deepEqual(on(60, 'ann').chosen(), { roles: ['dps'], kind: 'quick', instances: suits(60), hires: [] });
    on(60, 'ann').choose({ instances: ['tide'] });
    assert.deepEqual(on(99, 'ann').chosen().instances, ['tide']);
    assert.deepEqual(on(5, 'bea').chosen().instances, suits(5), 'another hunter on this device');
    // A page of before kept what it had offered as if it had been picked.
    kept.set('mg-group-finder', JSON.stringify({ roles: ['tank'], kind: 'full', instances: suits(20) }));
    assert.deepEqual(on(60, 'cal').chosen(), { roles: ['tank'], kind: 'full', instances: suits(60), hires: [] });
    kept.set('mg-group-finder', JSON.stringify({ roles: ['tank'], kind: 'full', instances: ['tide'] }));
    assert.deepEqual(on(60, 'cal').chosen().instances, ['tide']);
  } finally { globalThis.localStorage = was; }
});
