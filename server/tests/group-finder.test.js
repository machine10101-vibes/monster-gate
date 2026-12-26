import assert from 'node:assert/strict';
import test from 'node:test';
import { createGroupFinder } from '../groupFinder.js';
import { createPartyStore } from '../party.js';
import { FINDER_INSTANCES, LOCK_MS, QUICK_WAIT_MS, READY_MS, ROLES_MS, seatsAll } from '../../src/data/groupFinder.js';

/** The finder and the real party store, with a clock that is turned by hand and screens that only keep what they are told. */
function world({ random = () => 0 } = {}) {
  let t = 1_000_000;
  const now = () => t;
  const people = new Map();
  const parties = createPartyStore({ now });
  const bosses = new Map();
  const blocked = new Set();
  const finder = createGroupFinder({
    now, random,
    send: (s, type, data) => { s.told.push({ type, ...data }); if (type === 'finder_state') s.state = data; },
    live: (id) => people.get(id),
    everyone: () => [...people.values()],
    partyOf: parties.partyOf,
    formParty: (ids, leader) => parties.bring(ids, leader),
    apart: (a, b) => blocked.has(`${a.id}>${b.id}`) || blocked.has(`${b.id}>${a.id}`),
    busy: (s) => !!s.busy,
    inside: (s, inst) => s.den === inst.id,
    levelOf: () => 30,
    bossOf: (inst) => bosses.get(inst.id) || null,
  });
  const w = {
    finder, parties, people, bosses, blocked, now,
    add(id, extra = {}) {
      const s = { id, userId: `user-${id}`, name: id[0].toUpperCase() + id.slice(1), hp: 20, told: [], limiter: { allowFinder: () => true }, ...extra };
      people.set(id, s);
      return s;
    },
    pass(ms) { for (let left = ms; left > 0; left -= 1000) { t += Math.min(1000, left); finder.tick(); } },
    party(leader, ...rest) { for (const m of rest) parties.accept(m, parties.invite(leader, m).invite_id); },
    queue: (s, roles = ['dps'], instances = ['budge'], full = false) => finder.enqueue(s, { roles, instances, full }),
    ready: (...all) => { for (const s of all) finder.confirm(s, s.state.proposal_id, true); },
    last: (s, type) => s.told.findLast((m) => m.type === type),
  };
  return w;
}
const statuses = (...all) => all.map((s) => s.state?.status);

test('one tank, one healer and two damage dealers are offered a group at once, and leave as a party when all are ready', () => {
  const w = world();
  const [tank, heal, d1, d2] = ['tank', 'heal', 'done', 'dtwo'].map((id) => w.add(id));
  w.queue(d1, ['dps'], ['budge'], true);
  w.queue(d2, ['dps'], ['budge'], true);
  w.queue(heal, ['healer'], ['budge'], true);
  assert.deepEqual(statuses(d1, d2, heal), ['queued', 'queued', 'queued']);
  assert.deepEqual({ ...d1.state.best }, { instance: 'budge', waiting: 3, tank: 0, healer: 1, dps: 2, seated: 3 });
  assert.equal(d1.state.quick_in, null, 'a full group does not leave short');
  w.queue(tank, ['tank'], ['budge', 'tide'], true);
  assert.deepEqual(statuses(tank, heal, d1, d2), ['ready', 'ready', 'ready', 'ready']);
  assert.deepEqual(tank.state.slots.map((s) => s.role), ['tank', 'healer', 'dps', 'dps']);
  assert.equal(tank.state.slots.find((s) => !s.you).name, undefined, 'strangers are not named before they agree');
  w.ready(tank, heal, d1);
  assert.equal(w.parties.parties.size, 0, 'nobody goes until everybody is ready');
  assert.deepEqual(d2.state.slots.map((s) => s.ready), [true, true, true, false]);
  w.ready(d2);
  assert.equal(w.parties.partyOf('tank').leader, 'tank');
  assert.equal(w.parties.partyOf('tank').members.length, 4);
  for (const s of [tank, heal, d1, d2]) {
    const go = w.last(s, 'finder_enter');
    const gate = FINDER_INSTANCES.find((i) => i.id === 'budge');
    assert.deepEqual([go.instance, go.x, go.z, go.there], ['budge', gate.x, gate.z, false]);
    assert.equal(go.group.length, 4);
    assert.equal(s.state.status, 'idle');
  }
  assert.equal(w.finder.tickets.size + w.finder.proposals.size, 0);
});

test('a hunter who offers two roles is given the one the group lacks', () => {
  const w = world();
  const [a, b, c, d] = ['ann', 'bea', 'cal', 'dan'].map((id) => w.add(id));
  w.queue(a, ['tank', 'healer', 'dps'], ['budge'], true);
  w.queue(b, ['tank'], ['budge'], true);
  w.queue(c, ['dps'], ['budge'], true);
  w.queue(d, ['dps', 'tank'], ['budge'], true);
  assert.deepEqual([a, b, c, d].map((s) => s.state.role), ['healer', 'tank', 'dps', 'dps']);
});

test('a quick group of two leaves after half a minute, with any roles; four go at once', () => {
  const w = world();
  const [a, b, c, d] = ['ann', 'bea', 'cal', 'dan'].map((id) => w.add(id));
  w.queue(a);
  w.pass(5000);
  w.queue(b);
  assert.deepEqual(statuses(a, b), ['queued', 'queued']);
  assert.equal(a.state.quick_in, QUICK_WAIT_MS - 5000);
  w.pass(QUICK_WAIT_MS - 6000);
  assert.equal(a.state.status, 'queued');
  w.pass(1000);
  assert.deepEqual(statuses(a, b), ['ready', 'ready']);
  assert.equal(a.state.quick, true);
  w.ready(a, b);
  assert.equal(w.parties.partyOf('ann').members.length, 2);
  for (const s of [a, b]) w.parties.leaveIfAny(s);
  for (const s of [a, b, c, d]) w.queue(s);
  assert.deepEqual(statuses(a, b, c, d), ['ready', 'ready', 'ready', 'ready']);
});

test('somebody alone waits on: a quick group is never one ticket short of four', () => {
  const w = world();
  const a = w.add('ann'), b = w.add('bea');
  w.party(a, b);
  w.queue(a);
  w.finder.role(b, { check_id: b.state.check_id, roles: ['dps'] });
  w.pass(QUICK_WAIT_MS * 3);
  assert.deepEqual(statuses(a, b), ['queued', 'queued']);
});

test('a full group and a quick one are told apart, but a quick hunter may fill a full group', () => {
  const w = world();
  const [a, b, c, d] = ['ann', 'bea', 'cal', 'dan'].map((id) => w.add(id));
  w.queue(a, ['dps'], ['budge'], true);
  w.queue(b, ['dps'], ['budge']);
  w.pass(QUICK_WAIT_MS * 2);
  assert.deepEqual(statuses(a, b), ['queued', 'queued'], 'one who asked for a full group is not taken along with two');
  w.queue(c, ['tank'], ['budge'], true);
  w.queue(d, ['healer'], ['budge']);
  assert.deepEqual(statuses(a, b, c, d), ['ready', 'ready', 'ready', 'ready']);
  assert.equal(a.state.quick, false);
});

test('a party queues together: everyone chooses a role, and the finder fills the rest', () => {
  const w = world();
  const [a, b, c, d] = ['ann', 'bea', 'cal', 'dan'].map((id) => w.add(id));
  w.party(a, b);
  assert.throws(() => w.queue(b), /party leader/);
  w.queue(a, ['tank'], ['budge'], true);
  assert.deepEqual(statuses(a, b), ['roles', 'roles']);
  assert.deepEqual(b.state.party.map((m) => [m.name, m.roles, m.you, m.leader]), [['Ann', ['tank'], false, true], ['Bea', null, true, false]]);
  w.finder.role(b, { check_id: b.state.check_id, roles: ['healer'] });
  assert.deepEqual(statuses(a, b), ['queued', 'queued']);
  w.queue(c, ['dps'], ['budge']);
  w.queue(d, ['dps'], ['budge']);
  assert.equal(a.state.slots.filter((s) => s.name).length, 2, 'a hunter sees their own party named');
  w.ready(d, c, b, a);
  const party = w.parties.partyOf('cal');
  assert.equal(party.leader, 'ann', 'their leader goes on leading');
  assert.deepEqual(party.members.map((m) => m.id).sort(), ['ann', 'bea', 'cal', 'dan']);
});

test('two parties of two become one, under the leader and the loot rule of the first', () => {
  const w = world();
  const [a, b, c, d] = ['ann', 'bea', 'cal', 'dan'].map((id) => w.add(id));
  w.party(a, b);
  w.party(c, d);
  w.parties.partyOf('ann').loot = 'need_greed';
  for (const [lead, mate] of [[a, b], [c, d]]) {
    w.queue(lead);
    w.finder.role(mate, { check_id: mate.state.check_id, roles: ['dps'] });
  }
  w.ready(a, b, c, d);
  assert.equal(w.parties.parties.size, 1);
  const party = w.parties.partyOf('dan');
  assert.deepEqual([party.leader, party.loot, party.members.length], ['ann', 'need_greed', 4]);
});

test('a party that cannot make a full group between them is told so, and one that turns the role check down is not queued', () => {
  const w = world();
  const a = w.add('ann'), b = w.add('bea');
  w.party(a, b);
  w.queue(a, ['tank'], ['budge'], true);
  w.finder.role(b, { check_id: b.state.check_id, roles: ['tank'] });
  assert.deepEqual(statuses(a, b), ['idle', 'idle']);
  assert.match(a.state.notice, /cannot fill one tank/);
  w.queue(a, ['tank']);
  w.finder.role(b, { check_id: b.state.check_id, decline: true });
  assert.deepEqual(statuses(a, b), ['idle', 'idle']);
  assert.match(a.state.notice, /Bea does not want to queue/);
  w.queue(a, ['tank']);
  w.pass(ROLES_MS + 1000);
  assert.match(a.state.notice, /Bea did not choose a role in time/);
  assert.equal(w.finder.tickets.size, 0);
});

test('whoever turns a group down waits a minute; the others keep their place at the front', () => {
  const w = world();
  const [a, b, c, d, e] = ['ann', 'bea', 'cal', 'dan', 'eve'].map((id) => w.add(id));
  for (const s of [a, b, c, d]) w.queue(s);
  w.ready(a);
  assert.doesNotThrow(() => w.finder.confirm(a, a.state.proposal_id, false), 'being ready is not taken back');
  assert.equal(a.state.status, 'ready');
  w.finder.confirm(d, d.state.proposal_id, false);
  assert.deepEqual(statuses(a, b, c, d), ['queued', 'queued', 'queued', 'idle']);
  assert.match(a.state.notice, /turned the group down/);
  assert.equal(d.state.lock_ms, LOCK_MS);
  assert.throws(() => w.queue(d), /seconds until you can queue/);
  w.queue(e);
  assert.deepEqual(statuses(a, b, c, e), ['ready', 'ready', 'ready', 'ready']);
  w.pass(LOCK_MS);
  assert.equal(d.state.status, 'idle');
  assert.doesNotThrow(() => w.queue(d), 'the minute is over');
});

test('a ready check that runs out takes only those who never answered', () => {
  const w = world();
  const [a, b, c, d] = ['ann', 'bea', 'cal', 'dan'].map((id) => w.add(id));
  for (const s of [a, b, c, d]) w.queue(s);
  w.ready(a, b);
  w.pass(READY_MS);
  assert.deepEqual(statuses(c, d), ['idle', 'idle']);
  // Ann and Bea have both waited more than half a minute by now, so they are offered a quick group of two.
  assert.deepEqual(statuses(a, b), ['ready', 'ready']);
  assert.ok(a.told.some((m) => /not everybody was ready/i.test(m.notice || '')));
});

test('a party member who is not ready takes their own party out with them, and only they are kept waiting', () => {
  const w = world();
  const [a, b, c, d] = ['ann', 'bea', 'cal', 'dan'].map((id) => w.add(id));
  w.party(a, b);
  w.queue(a);
  w.finder.role(b, { check_id: b.state.check_id, roles: ['dps'] });
  w.queue(c);
  w.queue(d);
  w.finder.confirm(b, b.state.proposal_id, false);
  assert.deepEqual(statuses(a, b, c, d), ['idle', 'idle', 'queued', 'queued']);
  assert.match(a.state.notice, /Bea was not ready/);
  assert.equal(a.state.lock_ms, 0);
  assert.equal(b.state.lock_ms, LOCK_MS);
});

test('a party that changes while it waits is kept in step', () => {
  const w = world();
  const [a, b, c, d] = ['ann', 'bea', 'cal', 'dan'].map((id) => w.add(id));
  w.party(a, b, c);
  w.queue(a, ['dps'], ['budge'], false);
  for (const s of [b, c]) w.finder.role(s, { check_id: s.state.check_id, roles: ['dps'] });
  w.parties.leave(b);
  w.pass(1000);
  assert.deepEqual(statuses(a, b, c), ['queued', 'idle', 'queued'], 'the two who stay keep the place');
  assert.match(a.state.notice, /Bea left your party/);
  w.people.delete('cal');
  w.parties.leaveIfAny(c);
  w.pass(1000);
  assert.equal(a.state.status, 'queued', 'and so does the last of them when the other is lost');
  assert.equal(a.state.party.length, 1);
  w.party(d, a);
  w.pass(1000);
  assert.equal(a.state.status, 'idle');
  assert.match(a.state.notice, /joined a party/);
  // At once, not at the next step: Ann's old ticket must not stand in the way of the new party's.
  const e = w.add('eve');
  w.queue(e);
  w.party(e, b);
  assert.doesNotThrow(() => w.queue(e));
  assert.equal(w.finder.tickets.size, 1);
});

test('a new member takes the party out of the queue, for they never chose a role', () => {
  const w = world();
  const [a, b, c] = ['ann', 'bea', 'cal'].map((id) => w.add(id));
  w.party(a, b);
  w.queue(a);
  w.finder.role(b, { check_id: b.state.check_id, roles: ['dps'] });
  w.party(a, c);
  w.pass(1000);
  assert.deepEqual(statuses(a, b), ['idle', 'idle']);
  assert.match(a.state.notice, /new member/);
});

test('a party broken up in the middle of a ready check is not dragged along', () => {
  const w = world();
  const [a, b, c, d] = ['ann', 'bea', 'cal', 'dan'].map((id) => w.add(id));
  w.party(a, b);
  w.queue(a);
  w.finder.role(b, { check_id: b.state.check_id, roles: ['dps'] });
  w.queue(c);
  w.queue(d);
  w.ready(a, c, d);
  w.parties.leave(b);
  w.ready(b);
  assert.equal(w.parties.parties.size, 0);
  assert.deepEqual(statuses(c, d), ['queued', 'queued']);
  assert.deepEqual(statuses(a, b), ['idle', 'idle']);
});

test('a hunter in a match, or down, keeps the place and is passed over until they are free', () => {
  const w = world();
  const [a, b, c] = ['ann', 'bea', 'cal'].map((id) => w.add(id));
  a.busy = true;
  w.queue(a);
  assert.equal(a.state.paused, true);
  w.queue(b);
  w.queue(c);
  w.pass(QUICK_WAIT_MS);
  assert.deepEqual(statuses(a, b, c), ['queued', 'ready', 'ready']);
  w.finder.confirm(c, c.state.proposal_id, false);
  a.busy = false;
  w.pass(1000);
  assert.deepEqual(statuses(a, b), ['ready', 'ready']);
  // And one who falls between saying yes and going holds nobody to it.
  w.ready(a);
  a.hp = 0;
  w.ready(b);
  assert.equal(w.parties.parties.size, 0);
  assert.equal(b.state.status, 'queued');
  assert.equal(b.state.lock_ms, undefined);
});

test('a lost connection keeps the place for a while, and the screen is told everything on return', () => {
  const w = world();
  const a = w.add('ann');
  w.queue(a, ['dps', 'tank'], ['budge', 'tide']);
  w.people.delete('ann');
  w.pass(60_000);
  const back = w.add('ann');
  w.finder.resume(back);
  assert.deepEqual([back.state.status, back.state.roles, back.state.instances, back.state.waited], ['queued', ['tank', 'dps'], ['budge', 'tide'], 60_000]);
  w.people.delete('ann');
  w.pass(95_000);
  assert.equal(w.finder.tickets.size, 0);
  w.finder.resume(w.add('ann'));
  assert.equal(w.people.get('ann').state.status, 'idle');
});

test('hunters who have blocked each other never meet, and neither is held up for it', () => {
  const w = world();
  const [a, b, c] = ['ann', 'bea', 'cal'].map((id) => w.add(id));
  w.blocked.add('bea>ann');
  w.queue(a);
  w.queue(b);
  w.pass(QUICK_WAIT_MS * 2);
  assert.deepEqual(statuses(a, b), ['queued', 'queued']);
  assert.equal(a.state.best.waiting, 1, 'nor is one counted for the other');
  w.queue(c);
  assert.deepEqual(statuses(a, b, c), ['ready', 'queued', 'ready']);
});

test('the den whose boss is up is chosen before one whose boss is down', () => {
  const w = world();
  w.bosses.set('budge', { up: false, backAt: w.now() + 60_000 });
  w.bosses.set('tide', { up: true });
  const all = ['ann', 'bea', 'cal', 'dan'].map((id) => w.add(id));
  for (const s of all) w.queue(s, ['dps'], ['budge', 'tide']);
  assert.equal(all[0].state.instance, 'tide');
});

test('whoever is in the den already is left where they stand', () => {
  const w = world();
  const a = w.add('ann', { den: 'budge' });
  const b = w.add('bea');
  w.queue(a);
  w.queue(b);
  w.pass(QUICK_WAIT_MS);
  w.ready(a, b);
  assert.deepEqual([a, b].map((s) => w.last(s, 'finder_enter').there), [true, false]);
});

test('what a screen sends is not trusted', () => {
  const w = world();
  const a = w.add('ann', { classId: 'mage' });
  assert.throws(() => w.queue(w.add('gus', { guest: true })), (e) => e.code === 'finder_auth');
  assert.throws(() => w.queue(a, ['healer']), /your class can fill/);
  assert.throws(() => w.queue(a, ['king']), /your class can fill/);
  assert.throws(() => w.finder.enqueue(a, { roles: 'dps', instances: 'budge' }), /at least one instance/);
  assert.throws(() => w.queue(a, ['dps'], ['nowhere', '__proto__']), /at least one instance/);
  assert.throws(() => w.finder.confirm(a, 'fp_1', true), /no longer waiting/);
  assert.throws(() => w.finder.role(a, { check_id: 'fq_1', roles: ['dps'] }), /role check is over/);
  a.hp = 0;
  assert.throws(() => w.queue(a), /back on your feet/);
  a.hp = 20;
  w.queue(a, ['dps', 'dps', 'tank'], ['tide', 'budge', 'budge', 'x']);
  assert.deepEqual([a.state.roles, a.state.instances], [['dps'], ['budge', 'tide']]);
  assert.throws(() => w.queue(a), /already in the Group Finder/);
  // Somebody else's offer cannot be answered.
  const [b, c, d] = ['bea', 'cal', 'dan'].map((id) => w.add(id));
  for (const s of [b, c]) w.queue(s);
  w.pass(QUICK_WAIT_MS);
  assert.throws(() => w.finder.confirm(d, a.state.proposal_id, true), /no longer waiting/);
  w.finder.cancel(d);
  assert.equal(d.state.status, 'idle');
});

test('leaving the queue costs nothing, and takes a party along', () => {
  const w = world();
  const [a, b] = ['ann', 'bea'].map((id) => w.add(id));
  w.party(a, b);
  w.queue(a);
  w.finder.role(b, { check_id: b.state.check_id, roles: ['dps'] });
  w.finder.cancel(b);
  assert.deepEqual(statuses(a, b), ['idle', 'idle']);
  assert.match(a.state.notice, /Bea took your party out/);
  assert.equal(b.state.lock_ms, 0);
  assert.doesNotThrow(() => w.queue(a));
});

test('the board shows who waits where, who hunts there, and when a boss is back, and is sent again only when it changes', () => {
  const w = world();
  const a = w.add('ann'), b = w.add('bea', { den: 'budge' }), c = w.add('cal');
  w.bosses.set('budge', { up: false, backAt: w.now() + 30_000 });
  w.finder.watch(a, true);
  const row = (s) => w.last(s, 'finder_board').rows.find((r) => r[0] === 'budge');
  assert.deepEqual(row(a), ['budge', 0, 1, 0, 30_000]);
  assert.equal(w.last(a, 'finder_board').rows.length, FINDER_INSTANCES.length);
  w.pass(2000);
  const before = a.told.length;
  w.pass(5000);
  assert.equal(a.told.length, before, 'nothing changed, nothing sent');
  w.queue(c, ['dps', 'tank']);
  // Another screen that opens the board meanwhile must not swallow the news for the first.
  w.finder.watch(b, true);
  w.pass(1000);
  assert.deepEqual(row(a).slice(0, 4), ['budge', 1, 1, 0]);
  assert.deepEqual({ ...w.last(a, 'finder_board').roles }, { tank: 1, healer: 0, dps: 1 });
  w.finder.watch(a, false);
  const told = a.told.length;
  w.finder.cancel(c);
  w.pass(2000);
  assert.equal(a.told.length, told);
});

test('a party that cannot be made ends the matter instead of asking the same hunters for ever', () => {
  const w = world();
  const all = ['ann', 'bea', 'cal', 'dan'].map((id) => w.add(id));
  w.parties.bring = () => { throw new Error('No room.'); };
  for (const s of all) w.queue(s);
  w.ready(...all);
  assert.deepEqual(statuses(...all), ['idle', 'idle', 'idle', 'idle']);
  assert.match(all[0].state.notice, /could not be made\. No room\./);
  assert.equal(w.finder.tickets.size + w.finder.proposals.size, 0);
});

test('whatever hunters do, in any order, nobody is ever in two places, in a wrong role or left behind', { timeout: 60_000 }, () => {
  let groups = 0;
  for (let run = 0; run < 40; run++) {
    let seed = run * 7919 + 1;
    const rand = () => { seed = (seed * 48271) % 2147483647; return seed / 2147483647; };
    const pick = (list) => list[Math.floor(rand() * list.length)];
    const w = world({ random: rand });
    const all = Array.from({ length: 14 }, (_, i) => w.add(`h${i}`, { classId: pick(['warrior', 'paladin', 'mage', 'rogue', null]) }));
    const some = (list) => list.filter(() => rand() < 0.5);
    const quiet = (fn) => { try { fn(); } catch (err) { if (!err.code) throw err; } };
    for (let step = 0; step < 500; step++) {
      const s = pick(all);
      const here = w.people.has(s.id);
      const act = rand();
      if (!here) { if (act < 0.4) { w.people.set(s.id, s); w.finder.resume(s); } }
      else if (act < 0.3) quiet(() => w.queue(s, some(['tank', 'healer', 'dps']), some(['budge', 'tide', 'orrery']), rand() < 0.3));
      else if (act < 0.62) {
        if (s.state?.status === 'ready') quiet(() => w.finder.confirm(s, s.state.proposal_id, rand() < 0.93));
        if (s.state?.status === 'roles') quiet(() => w.finder.role(s, { check_id: s.state.check_id, roles: some(['tank', 'dps', 'healer']), decline: rand() < 0.05 }));
      } else if (act < 0.66) quiet(() => w.finder.cancel(s));
      else if (act < 0.72) quiet(() => { const o = pick(all); if (w.people.has(o.id)) w.party(s, o); });
      else if (act < 0.8) quiet(() => w.parties.leave(s));
      else if (act < 0.81) { w.people.delete(s.id); w.parties.leaveIfAny(s); }
      else if (act < 0.82) { const o = pick(all); o.busy = !o.busy && rand() < 0.2; o.hp = o.hp && rand() < 0.2 ? 0 : 20; }
      else if (act < 0.83) { const o = pick(all); if (o !== s && w.blocked.size < 6) w.blocked.add(`${s.id}>${o.id}`); }
      else w.pass(Math.ceil(rand() * 4) * 1000);

      const seen = new Set();
      for (const t of w.finder.tickets.values()) {
        assert.ok(t.members.length >= 1 && t.members.length <= 4);
        for (const m of t.members) {
          assert.ok(!seen.has(m.id), `${m.id} is on two tickets`);
          seen.add(m.id);
          assert.ok(t.state === 'roles' || m.roles.length, 'everyone in the queue has a role');
        }
        if (t.full && t.state === 'queued') assert.ok(seatsAll(t.members));
        assert.equal(t.state === 'ready', w.finder.proposals.has(t.proposal), 'an offer holds its tickets, and only them');
      }
      for (const p of w.finder.proposals.values()) {
        const ids = p.tickets.flatMap((t) => t.members.map((m) => m.id));
        assert.ok(ids.length >= 2 && ids.length <= 4);
        assert.deepEqual(Object.keys(p.roles).sort(), [...ids].sort());
        for (const t of p.tickets) for (const m of t.members) assert.ok(m.roles.includes(p.roles[m.id]), 'nobody is given a role they did not choose');
        for (const t of p.tickets) assert.ok(t.instances.includes(p.instance), 'nobody is taken where they did not ask to go');
      }
      for (const p of w.parties.parties.values()) assert.ok(p.members.length >= 2 && p.members.length <= 4 && p.members.some((m) => m.id === p.leader));
    }
    groups += all.reduce((n, s) => n + s.told.filter((m) => m.type === 'finder_enter').length, 0);
    // Everybody goes quiet: whatever was pending works itself out, and nothing is left hanging.
    for (const s of all) { w.people.delete(s.id); w.parties.leaveIfAny(s); }
    w.pass(200_000);
    assert.equal(w.finder.tickets.size + w.finder.proposals.size + w.finder.locks.size, 0);
  }
  assert.ok(groups > 200, `the run made groups (${groups} hunters were sent)`);
});
