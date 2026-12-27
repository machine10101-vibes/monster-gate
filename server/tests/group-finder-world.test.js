import assert from 'node:assert/strict';
import test from 'node:test';
import { encode } from '../protocol.js';
import { finderInstance } from '../../src/data/groupFinder.js';
import { hello, once, open, startWorld, waitUntil } from './lib/helpers.js';

/** Hunters on real sockets, each keeping the last thing World 1 said about the finder. */
async function start(names, opts = {}) {
  let ahead = 0;
  const srv = await startWorld({ tickMs: 25, now: () => Date.now() + ahead, finderRandom: () => 0, ...opts });
  const join = async (name, extra) => {
    const ws = await open(srv.url);
    const h = { ws, name, errors: [], states: [], send: (type, data = {}) => ws.send(encode(type, data)) };
    ws.on('message', (raw) => {
      const m = JSON.parse(String(raw));
      if (m.type === 'finder_state') { h.state = m; h.states.push(m); }
      if (m.type === 'finder_board') h.board = m;
      if (m.type === 'finder_enter') h.enter = m;
      if (m.type === 'finder_call') h.call = m;
      if (m.type === 'party_state') h.party = m.party;
      if (m.type === 'error') h.errors.push(m);
    });
    h.welcome = await hello(ws, name, { name: name[0].toUpperCase() + name.slice(1), ...extra });
    h.id = h.welcome.you.id;
    h.session = () => srv.world.players.get(h.id);
    return h;
  };
  const all = [];
  for (const n of names) all.push(await join(n));
  return { srv, all, join, skip: (ms) => { ahead += ms; } };
}
const until = (fn, ms = 4000) => waitUntil(fn, ms);

test('four hunters on World 1 queue, agree, become a party and stand in the same den together', async () => {
  const { srv, all } = await start(['ann', 'bea', 'cal', 'dan']);
  try {
    assert.equal(all[0].welcome.group_finder, true);
    await until(() => all.every((h) => h.state?.status === 'idle'));
    const roles = [['tank'], ['healer'], ['dps'], ['dps']];
    all.forEach((h, i) => h.send('finder_queue', { roles: roles[i], instances: ['orrery'], full: true }));
    await until(() => all.every((h) => h.state.status === 'ready'));
    for (const h of all) h.send('finder_confirm', { proposal_id: h.state.proposal_id, accept: true });
    await until(() => all.every((h) => h.enter && h.party?.members.length === 4));
    const { x, z } = finderInstance('orrery');
    assert.deepEqual(all.map((h) => [h.enter.instance, h.enter.x, h.enter.z]), all.map(() => ['orrery', x, z]));
    assert.equal(new Set(all.map((h) => h.party.id)).size, 1);
    assert.equal(all[3].party.leader, all[0].id);
    // Their own game puts them there; World 1 must take the step, from right across the world.
    for (const h of all) h.send('move', { x, y: 0, z, yaw: 0, move: 0, zone: 'cave' });
    await until(() => all.every((h) => finderInstance('orrery').instance.contains(h.session().x, h.session().z)));
    assert.ok(all.every((h) => h.session().zone === 'cave'));
    assert.deepEqual(all.flatMap((h) => h.errors), []);
  } finally { await srv.close(); }
});

test('every instance the finder offers is one World 1 lets a hunter arrive at', async () => {
  const { srv, all: [ann], skip } = await start(['ann']);
  try {
    const { FINDER_INSTANCES } = await import('../../src/data/groupFinder.js');
    const { INSTANCES } = await import('../../src/data/instances.js');
    assert.equal(FINDER_INSTANCES.length, INSTANCES.length);
    for (const i of FINDER_INSTANCES) {
      skip(1000);
      ann.send('move', { x: i.x, y: 0, z: i.z, yaw: 0, move: 0, zone: 'cave' });
      await until(() => i.instance.contains(ann.session().x, ann.session().z)).catch(() => assert.fail(`${i.id}: ${JSON.stringify(ann.errors)}`));
    }
    assert.deepEqual(ann.errors, []);
  } finally { await srv.close(); }
});

test('a hunter who loses the connection in the queue comes back to the same place, on the same screen', async () => {
  const { srv, all: [ann], join } = await start(['ann']);
  try {
    ann.send('finder_queue', { roles: ['dps'], instances: ['budge', 'tide'] });
    await until(() => ann.state?.status === 'queued');
    const { id } = [...srv.world.finder.tickets.values()][0];
    ann.ws.close();
    await until(() => !ann.session() || ann.session().gone);
    const back = await join('ann');
    await until(() => back.state?.status === 'queued');
    assert.deepEqual(back.state.instances, ['budge', 'tide']);
    assert.equal([...srv.world.finder.tickets.values()][0].id, id);
  } finally { await srv.close(); }
});

test('what a hunter may not do is refused with a word, and the connection lives on', async () => {
  const { srv, all: [ann, bea] } = await start(['ann', 'bea']);
  try {
    const refused = async (h, type, data, words) => {
      const before = h.errors.length;
      h.send(type, data);
      await until(() => h.errors.length > before);
      assert.match(h.errors.at(-1).message, words);
      assert.match(h.errors.at(-1).code, /^finder/);
    };
    await refused(ann, 'finder_queue', { roles: ['dps'], instances: [] }, /at least one instance/);
    await refused(ann, 'finder_queue', { roles: 7, instances: ['budge'] }, /Choose a role/);
    await refused(ann, 'finder_confirm', { proposal_id: { a: 1 }, accept: true }, /no longer waiting/);
    await refused(bea, 'finder_role', {}, /role check is over/);
    ann.send('finder_queue', { roles: ['dps'], instances: ['budge'] });
    await until(() => ann.state?.status === 'queued');
    await refused(ann, 'finder_queue', { roles: ['dps'], instances: ['budge'] }, /already in/);
    ann.send('finder_cancel');
    await until(() => ann.state.status === 'idle');
    for (let i = 0; i < 40; i++) ann.send('finder_watch', { on: true });
    await until(() => ann.errors.at(-1).message === 'Slow down.');
    assert.equal(ann.ws.readyState, 1);
  } finally { await srv.close(); }
});

test('a party of two queues through World 1: the role check, the wait, and a third who joins them', async () => {
  const { srv, all: [ann, bea, cal], skip } = await start(['ann', 'bea', 'cal']);
  try {
    srv.world.social.parties.accept(bea.session(), srv.world.social.parties.invite(ann.session(), bea.session()).invite_id);
    bea.send('finder_queue', { roles: ['dps'], instances: ['budge'] });
    await until(() => bea.errors.some((e) => /party leader/.test(e.message)));
    ann.send('finder_queue', { roles: ['tank'], instances: ['budge'] });
    await until(() => bea.state?.status === 'roles');
    bea.send('finder_role', { check_id: bea.state.check_id, roles: ['healer'] });
    await until(() => ann.state.status === 'queued');
    cal.send('finder_queue', { roles: ['dps'], instances: ['budge'] });
    await until(() => cal.state?.status === 'queued' && ann.state.quick_in != null);
    skip(31_000);
    await until(() => [ann, bea, cal].every((h) => h.state.status === 'ready'));
    for (const h of [ann, bea, cal]) h.send('finder_confirm', { proposal_id: h.state.proposal_id, accept: true });
    await until(() => [ann, bea, cal].every((h) => h.party?.members.length === 3));
    assert.equal(cal.party.leader, ann.id);
  } finally { await srv.close(); }
});

test('the board follows the hunters who wait, and the boss of a den as it falls and rises for whoever fought it', async () => {
  const { srv, all: [ann, bea], skip } = await start(['ann', 'bea']);
  try {
    ann.send('finder_watch', { on: true });
    await until(() => ann.board);
    const row = (id) => ann.board.rows.find((r) => r[0] === id);
    assert.deepEqual(row('budge'), ['budge', 0, 0, 1, 0]);
    assert.equal(row('sewers')[3], -1, 'no single monster rules the sewers');
    const { x, z } = finderInstance('budge');
    ann.send('move', { x, y: 0, z, yaw: 0, move: 0, zone: 'cave' });
    await until(() => srv.world.dens.of(ann.id));
    const boss = srv.world.dens.of(ann.id).monsters.find((m) => m.type === 'giantbudgedragon');
    Object.assign(boss, { dead: true, hp: 0, respawnAt: Date.now() + 60_000 });
    bea.send('finder_queue', { roles: ['dps'], instances: ['budge'] });
    await until(() => row('budge')[1] === 1 && row('budge')[3] === 0);
    assert.ok(row('budge')[4] > 50_000 && row('budge')[4] <= 60_000);
    bea.send('finder_watch', { on: true });
    await until(() => bea.board);
    assert.equal(bea.board.rows.find((r) => r[0] === 'budge')[3], 1, 'nobody has fought it where Bea would go');
    skip(61_000);
    await until(() => row('budge')[3] === 1);
  } finally { await srv.close(); }
});

test('World 1 tells a free hunter of one who waits, and takes it back when they leave', async () => {
  const { srv, all: [ann, bea, cal] } = await start(['ann', 'bea', 'cal']);
  try {
    cal.send('finder_calls', { on: false });
    await until(() => cal.session().finderMute === true);
    ann.send('finder_queue', { roles: ['dps'], instances: ['budge'] });
    await until(() => bea.call && ann.state?.told === 1);
    assert.deepEqual([bea.call.instances, bea.call.waiting, cal.call], [['budge'], 1, undefined]);
    ann.send('finder_cancel');
    await until(() => bea.call.over);
    assert.deepEqual([ann, bea, cal].flatMap((h) => h.errors), []);
  } finally { await srv.close(); }
});
