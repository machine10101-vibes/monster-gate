import assert from 'node:assert/strict';
import test from 'node:test';
import { encode, playerPatch, quantizedPlayer } from '../protocol.js';
import { provoke, targetFor } from '../threat.js';
import { killXp } from '../../src/data/skillXp.js';
import { boostedXp } from '../../src/data/statOverrides.js';
import { splitXp } from '../../src/social/rewards.js';
import { CHAMPIONS_ALONE_MS, CHAMPIONS_MS, ROLE_EFFECTS, emptyPlaces, fillGroup, finderInstance } from '../../src/data/groupFinder.js';
import { hello, open, startWorld, waitUntil } from './lib/helpers.js';

const until = (fn, ms = 5000) => waitUntil(fn, ms);
const ticket = (id, roles, extra = {}) => ({ id, members: [roles].flat(2).length ? [{ id, roles: [roles].flat() }] : [], instances: ['budge'], full: false, fill: true, queuedAt: 0, told: new Set(), ...extra });

/** Hunters on real sockets, each keeping the last thing World 1 said about the finder and their group. */
async function start(names, opts = {}) {
  let ahead = 0;
  const srv = await startWorld({ tickMs: 25, now: () => Date.now() + ahead, finderRandom: () => 0, ...opts });
  const join = async (name, extra = {}) => {
    const ws = await open(srv.url);
    const h = { ws, name, errors: [], notices: [], healed: [], seen: new Map(), send: (type, data = {}) => ws.send(encode(type, data)) };
    ws.on('message', (raw) => {
      const m = JSON.parse(String(raw));
      if (m.type === 'finder_state') h.state = m;
      if (m.type === 'finder_enter') h.enter = m;
      if (m.type === 'finder_run') { h.run = m.over ? null : m; h.over = m.over || false; if (m.notice) h.notices.push(m.notice); }
      if (m.type === 'party_state') h.party = m.party;
      if (m.type === 'healed') h.healed.push(m);
      if (m.type === 'error') h.errors.push(m);
      if (m.type === 'delta' || m.type === 'snapshot') {
        for (const p of [...(m.players || []), ...(m.upsert || [])]) h.seen.set(p.id, { ...h.seen.get(p.id), ...p });
        for (const id of m.remove || []) h.seen.delete(id);
      }
    });
    h.welcome = await hello(ws, name, { name: name[0].toUpperCase() + name.slice(1), ...extra });
    h.id = h.welcome.you.id;
    h.session = () => srv.world.players.get(h.id);
    await until(() => h.state);
    return h;
  };
  const all = [];
  for (const n of names) all.push(await join(n));
  const w = {
    srv, all, join, skip: (ms) => { ahead += ms; },
    queue: (h, roles, extra = {}) => h.send('finder_queue', { roles, instances: ['budge'], fill: true, ...extra }),
    accept: (...hs) => { for (const h of hs) h.send('finder_confirm', { proposal_id: h.state.proposal_id, accept: true }); },
    /** Their own game puts them inside the gate. */
    arrive: async (...hs) => {
      for (const h of hs) h.send('move', { x: h.enter.x, y: 0, z: h.enter.z, yaw: 0, move: 0, zone: 'cave' });
      await until(() => hs.every((h) => finderInstance(h.enter.instance).instance.contains(h.session().x, h.session().z)));
    },
    /** Through the wait and the ready check, and in. */
    group: async (h, roles, extra) => {
      w.queue(h, roles, extra);
      await until(() => h.state.status === 'queued');
      w.skip(CHAMPIONS_MS + 1000);
      await until(() => h.state.status === 'ready');
      w.accept(h);
      await until(() => h.run && h.enter);
      await w.arrive(h);
      return srv.world.runs.runOf(h.id);
    },
  };
  return w;
}

/* ---------- the rules ---------- */

test('champions take the places nobody came for: the tank first, then the healer', () => {
  const of = (...roles) => emptyPlaces(roles.map((r, i) => ({ id: `h${i}`, roles: [r] })));
  assert.deepEqual(of('dps'), ['tank', 'healer', 'dps']);
  assert.deepEqual(of('healer'), ['tank', 'dps', 'dps']);
  assert.deepEqual(of('tank', 'healer'), ['dps', 'dps']);
  assert.deepEqual(of('dps', 'dps', 'dps'), ['tank'], 'three damage dealers have room for one more');
  assert.deepEqual(of('tank', 'healer', 'dps', 'dps'), []);
});

test('whoever waits alone is not kept waiting; where somebody was told of them, they get a while to come', () => {
  const alone = ticket('ann', 'dps');
  assert.equal(fillGroup([alone], { now: CHAMPIONS_ALONE_MS - 1 }), null);
  assert.deepEqual(fillGroup([alone], { now: CHAMPIONS_ALONE_MS }).champions, ['tank', 'healer', 'dps']);
  const called = ticket('bea', 'dps', { told: new Set(['somebody']) });
  assert.equal(fillGroup([called], { now: CHAMPIONS_MS - 1 }), null);
  assert.ok(fillGroup([called], { now: CHAMPIONS_MS }));
  assert.equal(fillGroup([ticket('cal', 'dps', { fill: false })], { now: 1e9 }), null, 'who did not ask for champions gets none');
});

test('hunters who wait for the same go together before champions do', () => {
  const group = fillGroup([ticket('ann', 'dps'), ticket('bea', 'healer'), ticket('cal', 'healer'), ticket('dan', 'tank', { instances: ['tide'] })], { now: CHAMPIONS_ALONE_MS });
  assert.deepEqual(group.tickets.map((t) => t.id), ['ann', 'bea'], 'one healer is enough, and Dan wants to go elsewhere');
  assert.deepEqual(group.champions, ['tank', 'dps']);
});

test('without roles a monster goes for the nearest; with them, for whoever gave it most cause, and the tank holds it', () => {
  const [near, tank, mage] = [{ id: 'near' }, { id: 'tank' }, { id: 'mage' }];
  const none = () => null;
  const roles = { tank: 'tank', mage: 'dps' };
  const roleOf = (id) => roles[id] || null;
  const m = {};
  provoke(m, 'mage', 50, null, 0);
  assert.equal(targetFor(m, [near, tank, mage], none, 0), near, 'outside a group nothing has changed');
  const b = {};
  assert.equal(targetFor(b, [near, tank, mage], roleOf, 0), near, 'nobody has struck it yet');
  provoke(b, 'mage', 100, 'dps', 0);
  assert.equal(targetFor(b, [near, tank, mage], roleOf, 0), mage);
  provoke(b, 'tank', 5, 'tank', 0);
  assert.equal(targetFor(b, [near, tank, mage], roleOf, 0), tank, 'one blow of the tank turns it');
  provoke(b, 'mage', 25, 'dps', 0);
  assert.equal(targetFor(b, [near, tank, mage], roleOf, 0), tank, 'a little more is not enough to lose it');
  provoke(b, 'mage', 200, 'dps', 0);
  assert.equal(targetFor(b, [near, tank, mage], roleOf, 0), mage);
  assert.equal(targetFor(b, [near], roleOf, 0), near, 'who is out of its reach is let go');
  assert.equal(targetFor(b, [], roleOf, 10_000), undefined);
  assert.equal(b.threat, null, 'left alone it forgets');
});

/* ---------- on World 1 ---------- */

test('one hunter signs up and has a group: three champions, seen by everybody, with a tank to lead on', async () => {
  const w = await start(['ann', 'cal']);
  const { srv, all: [ann, bob] } = w;
  try {
    assert.equal(ann.welcome.finder_runs, true);
    w.queue(ann, ['dps']);
    await until(() => ann.state.status === 'queued');
    assert.equal(ann.state.fill, true);
    assert.ok(ann.state.fill_in > 0 && ann.state.fill_in <= CHAMPIONS_MS);
    w.skip(CHAMPIONS_MS);
    await until(() => ann.state.status === 'ready');
    assert.deepEqual(ann.state.slots.map((s) => [s.role, !!s.champion]), [['tank', true], ['healer', true], ['dps', false], ['dps', true]]);
    w.accept(ann);
    await until(() => ann.run);
    assert.equal(ann.party ?? null, null, 'nobody is made a party of one');
    assert.equal(ann.enter.group.filter((g) => g.champion).length, 3);
    assert.equal(ann.run.orders, 'lead');
    await w.arrive(ann);
    // Somebody who only happens to be there sees them as well.
    bob.enter = ann.enter;
    await w.arrive(bob);
    const ids = ann.run.members.filter((m) => m.champion).map((m) => m.id);
    await until(() => [ann, bob].every((h) => ids.every((id) => h.seen.get(id))));
    for (const id of ids) assert.equal(ann.seen.get(id).name, bob.seen.get(id).name);
    assert.equal(srv.world.runs.runOf(bob.id), null);
    ann.send('finder_leave');
    await until(() => ann.over && ids.every((id) => !ann.seen.has(id) && !bob.seen.has(id)));
    assert.equal(srv.world.runs.runs.size, 0);
    assert.deepEqual([...ann.errors, ...bob.errors], []);
  } finally { await srv.close(); }
});

test('champions fight for the hunter: the nest is cleared, the boss falls, and everybody hears what they did', async () => {
  const w = await start(['ann']);
  const { srv, all: [ann] } = w;
  try {
    const run = await w.group(ann, ['dps']);
    const session = ann.session();
    // They go on by themselves while the hunter keeps up with them.
    const keepUp = setInterval(() => {
      for (const m of run.monsters) if (!m.dead) m.hp = Math.min(m.hp, 3);
      for (const c of run.champions) if (c.hp > 0) c.hp = c.maxHp;
      session.hp = session.maxHp;
      if (run.leader) { Object.assign(session, { x: run.leader.x, z: run.leader.z, zone: 'cave', lastInput: srv.world.now(), hp: session.maxHp }); ann.send('ping'); } w.skip(170); }, 25);
    try { await until(() => ann.run?.done, 40_000); } finally { clearInterval(keepUp); }
    assert.equal(ann.run.goal.done, 1);
    assert.ok(ann.run.felled > 1);
    assert.equal(ann.run.sheet.length, 4);
    assert.ok(ann.run.sheet.some((s) => s.champion && s.dealt > 0));
    assert.equal(ann.run.open, false, 'nobody joins a group that is done');
  } finally { await srv.close(); }
});

test('roles count: the tank takes less, the healer mends more, and a champion can be mended', async () => {
  const w = await start(['ann']);
  const { srv, all: [ann] } = w;
  const { world } = srv;
  try {
    const run = await w.group(ann, ['healer']);
    const session = ann.session();
    const tank = run.champions.find((c) => c.role === 'tank');
    const monster = run.monsters[0];
    const blow = (role) => {
      run.roles.set(session.id, role);
      Object.assign(session, { hp: 200, maxHp: 200, rollUntil: 0 });
      world.hurtByMonster(monster, session, 10, world.now());
      return 200 - session.hp;
    };
    const [plain, held] = [blow('dps'), blow('tank')];
    assert.equal(held, Math.max(1, Math.round(plain * (1 - ROLE_EFFECTS.tank.guard))));
    run.roles.set(session.id, 'healer');
    Object.assign(session, { hp: 20, x: tank.x + 1, z: tank.z, zone: 'cave' });
    tank.hp = tank.maxHp - 20;
    const before = tank.hp;
    world.healTarget(session, { target_id: tank.id, amount: 4 });
    assert.equal(tank.hp - before, 5, 'a quarter more than anybody else mends');
    assert.equal(run.stats.get(session.charId || session.userId).mended, 5);
    assert.equal(run.champions.some((c) => c.role === 'healer'), false, 'the hunter is the healer here');
  } finally { await srv.close(); }
});

test('champions stand for hunters in the share of XP, and take nobody\'s loot', async () => {
  const w = await start(['ann']);
  const { srv, all: [ann] } = w;
  const { world } = srv;
  try {
    const run = await w.group(ann, ['dps']);
    const session = ann.session();
    const granted = [];
    world.persist.grantOnce = async (r) => { granted.push(r); return { granted: true }; };
    const monster = run.monsters.find((m) => m.type === 'budgedragon');
    Object.assign(session, { x: monster.x, z: monster.z, zone: 'cave' });
    for (const c of run.champions) Object.assign(c, { x: monster.x, z: monster.z });
    const xp = granted.length;
    const c = run.champions[2];
    monster.hp = 1;
    await world.combatLoot.strike(c, monster, 5, false);
    const got = granted.slice(xp).filter((r) => r.kind === 'xp').reduce((n, r) => n + r.amount, 0);
    const whole = Math.round(boostedXp(killXp(monster.level)));
    assert.equal(got, splitXp(whole, 4).shares[0], 'a quarter of what four hunters would share');
    assert.ok(granted.every((r) => r.userId === (session.charId || session.userId)));
    // With no hunter near, a champion's kill is nobody's.
    const other = run.monsters.find((m) => m.type === 'budgedragon' && !m.dead);
    Object.assign(session, { x: other.x + 200, z: other.z });
    other.hp = 1;
    const n = granted.length;
    await world.combatLoot.strike(c, other, 5, false);
    assert.equal(other.dead, true);
    assert.equal(granted.length, n);
  } finally { await srv.close(); }
});

test('a hunter who queues takes a champion\'s place in a group under way', async () => {
  const w = await start(['ann']);
  const { srv, all: [ann] } = w;
  try {
    const run = await w.group(ann, ['dps']);
    const healer = run.champions.find((c) => c.role === 'healer');
    const pal = await w.join('eve');
    w.queue(pal, ['healer'], { fill: false });
    await until(() => pal.state.status === 'ready');
    assert.equal(pal.state.joining, true);
    assert.equal(ann.state.status, 'idle', 'nobody who is fighting is asked anything');
    w.accept(pal);
    await until(() => pal.run && ann.party?.members.length === 2);
    assert.equal(run.champions.includes(healer), false);
    assert.equal(run.champions.length, 2);
    assert.deepEqual(pal.run.members.map((m) => [m.name, m.role]).filter(([n]) => ['Ann', 'Eve'].includes(n)), [['Eve', 'healer'], ['Ann', 'dps']]);
    assert.ok(ann.notices.some((n) => /Eve joined/.test(n)));
    // Out of the party is out of the group; Ann goes on with her champions.
    pal.send('party_leave');
    await until(() => pal.over && ann.run.members.filter((m) => !m.champion).length === 1);
    assert.deepEqual([...ann.errors, ...pal.errors], []);
  } finally { await srv.close(); }
});

test('a lost connection: the group keeps the place, and the party is whole again when the hunter is back', async () => {
  const w = await start(['ann', 'bea']);
  const { srv, all: [ann, bea] } = w;
  try {
    w.queue(ann, ['dps']);
    w.queue(bea, ['dps']);
    await until(() => [ann, bea].every((h) => h.state.status === 'queued'));
    w.skip(CHAMPIONS_MS + 1000);
    await until(() => [ann, bea].every((h) => h.state.status === 'ready'));
    w.accept(ann, bea);
    await until(() => [ann, bea].every((h) => h.run && h.enter && h.party));
    await w.arrive(ann, bea);
    const run = srv.world.runs.runOf(ann.id);
    assert.equal(run.champions.length, 2);
    ann.ws.close();
    await until(() => bea.run.members.find((m) => m.name === 'Ann').away);
    const back = await w.join('ann');
    await until(() => back.run?.run_id === run.id && back.party?.members.length === 2);
    assert.equal(back.run.members.find((m) => m.you).role, 'dps');
    assert.equal(srv.world.runs.runs.size, 1);
    // Gone for good, the place is given up.
    back.ws.close();
    await until(() => bea.run.members.find((m) => m.name === 'Ann')?.away);
    await until(() => run.people.find((p) => p.name === 'Ann').awayAt);
    w.skip(181_000);
    bea.send('ping');
    await until(() => !run.people.some((p) => p.name === 'Ann'));
  } finally { await srv.close(); }
});

test('orders, the way back in, and what is refused', async () => {
  const w = await start(['ann']);
  const { srv, all: [ann] } = w;
  try {
    ann.send('finder_return');
    await until(() => ann.errors.length === 1);
    assert.match(ann.errors[0].message, /not in a group/);
    const run = await w.group(ann, ['dps']);
    ann.send('finder_orders', { orders: 'follow' });
    await until(() => ann.run.orders === 'follow');
    ann.send('finder_orders', { orders: 'dance' });
    // They fell, and woke in the village: the group is still there.
    Object.assign(ann.session(), { x: 72, z: 73, zone: 'Oakhollow' });
    await until(() => ann.run.members.find((m) => m.you).here === false);
    ann.enter = null;
    ann.send('finder_return');
    await until(() => ann.enter);
    assert.deepEqual([ann.enter.again, ann.enter.instance, ann.enter.there], [true, 'budge', false]);
    assert.equal(run.orders, 'follow');
    // A page of the old kind knows nothing of runs: it queues again, and that is the end of the one it was in.
    w.queue(ann, ['dps'], { fill: false });
    await until(() => ann.state.status === 'queued');
    assert.equal(ann.errors.length, 1);
  } finally { await srv.close(); }
});

test('every screen keeps how much health another hunter has at most, so a healer sees who is hurt', () => {
  const ann = { id: 'ann', name: 'Ann', hp: 300, maxHp: 600 };
  const seen = quantizedPlayer(ann);
  assert.equal(seen.max_hp, 600);
  ann.hp = 280;
  assert.deepEqual(playerPatch(seen, quantizedPlayer(ann)), { id: 'ann', hp: 280 });
  ann.maxHp = 640;
  assert.deepEqual(playerPatch(seen, quantizedPlayer(ann)), { id: 'ann', hp: 280, max_hp: 640 });
});
