import assert from 'node:assert/strict';
import test from 'node:test';
import { finderInstance } from '../../src/data/groupFinder.js';
import { INSTANCES } from '../../src/data/instances.js';
import { raidHealth } from '../../src/data/raids.js';
import { KEEP_MS } from '../denCopies.js';
import { encode, inAoi } from '../protocol.js';
import { hello, open, startWorld, waitUntil } from './lib/helpers.js';

/** Hunters on real sockets. `see(h)`: the monsters and hunters on their screen, as World 1 has told it. */
async function start(names, more = {}) {
  let ahead = 0;
  const srv = await startWorld({ tickMs: 20, now: () => Date.now() + ahead, finderRandom: () => 0, ...more });
  const join = async (name) => {
    const ws = await open(srv.url);
    const h = { ws, name, monsters: new Map(), players: new Map(), copies: [], errors: [], frames: [], send: (type, data = {}) => ws.send(encode(type, data)) };
    const put = (map, up = [], gone = []) => { for (const r of up) map.set(r.id, { ...map.get(r.id), ...r }); for (const id of gone) map.delete(id); };
    ws.on('message', (raw) => {
      const m = JSON.parse(String(raw));
      if (m.type === 'snapshot') { h.monsters.clear(); h.players.clear(); put(h.monsters, m.entities.monsters); put(h.players, m.players); }
      if (m.type === 'delta') { put(h.players, m.upsert, m.remove); if (m.entities?.monsters) put(h.monsters, m.entities.monsters.upsert, m.entities.monsters.remove); }
      if (m.type === 'den_copy') h.copies.push(m);
      if (m.type === 'error') h.errors.push(m);
      if (['monster_state', 'corpse', 'chat', 'ground_item'].includes(m.type)) h.frames.push(m);
    });
    h.welcome = await hello(ws, name.toLowerCase(), { name });
    h.id = h.welcome.you.id;
    h.session = () => srv.world.players.get(h.id);
    h.copy = () => srv.world.dens.of(h.id);
    h.go = async (id) => {
      const { x, z, instance } = finderInstance(id);
      // Two leaps of a second apart are two journeys.
      ahead += 1500;
      h.send('move', { x, y: 0, z, yaw: 0, move: 0, zone: 'cave' });
      await waitUntil(() => h.copy()?.inst === instance || h.copy()?.inst.id === id);
    };
    h.out = async () => { ahead += 1500; h.send('move', { x: 72, y: 3.2, z: 72.5, yaw: 0, move: 0, zone: 'Oakhollow' }); await waitUntil(() => !h.copy() && h.session().zone !== 'cave'); };
    return h;
  };
  const all = [];
  for (const n of names) all.push(await join(n));
  const party = (...them) => srv.world.social.bringTogether(them.map((h) => h.id), them[0].id);
  const leaves = (h) => srv.world.social.handle(h.session(), { type: 'party_leave' });
  return { srv, all, join, party, leaves, skip: (ms) => { ahead += ms; }, now: () => Date.now() + ahead };
}
const until = (fn, ms = 4000) => waitUntil(fn, ms);
const boss = (h) => h.copy().monsters.find((m) => m.type === h.copy().inst.boss);

test('two hunters alone who walk into one instance each have it to themselves', async () => {
  const w = await start(['Ann', 'Bea']);
  const [ann, bea] = w.all;
  try {
    await ann.go('budge');
    await bea.go('budge');
    assert.notEqual(ann.copy(), bea.copy());
    await until(() => ann.monsters.size > 1 && bea.monsters.size > 1 && ann.copies.length && bea.copies.length);
    assert.deepEqual([ann.copies[0], bea.copies[0]].map((c) => [c.instance, c.party]), [['budge', false], ['budge', false]]);
    // The same beasts at the same posts, and not one of them shared.
    const kinds = (h) => h.copy().monsters.map((m) => `${m.type} ${m.homeX} ${m.homeZ} ${m.maxHp} ${m.level}`).sort();
    assert.deepEqual(kinds(ann), kinds(bea));
    assert.ok(![...ann.monsters.keys()].some((id) => bea.monsters.has(id)));
    assert.ok(!ann.players.has(bea.id) && !bea.players.has(ann.id));
    assert.equal(inAoi(ann.session(), bea.session()), false);
    // Nor can one reach into the other's: no blow, no shared chat of the place, nothing on the floor.
    const theirs = boss(bea);
    Object.assign(ann.session(), { x: theirs.x + 1, z: theirs.z });
    ann.send('attack', { monster_id: theirs.id, combo: 0, attack_id: 1 });
    await until(() => ann.errors.length);
    assert.equal(theirs.hp, theirs.maxHp);
    ann.send('chat', { channel: 'zone', text: 'anyone here' });
    await until(() => ann.frames.some((f) => f.type === 'chat'));
    await new Promise((r) => setTimeout(r, 120));
    assert.ok(!bea.frames.some((f) => f.type === 'chat' || f.type === 'monster_state'));
  } finally { await w.srv.close(); }
});

test('hunters of one party are in it together, whoever goes in first', async () => {
  const w = await start(['Ann', 'Bea', 'Cal']);
  const [ann, bea, cal] = w.all;
  try {
    w.party(ann, bea);
    await cal.go('ice');
    await bea.go('ice');
    await ann.go('ice');
    assert.equal(ann.copy(), bea.copy());
    assert.notEqual(ann.copy(), cal.copy());
    await until(() => ann.players.has(bea.id) && bea.players.has(ann.id) && !cal.players.size);
    assert.equal(ann.copies.at(-1).party, true);
    const foe = boss(ann);
    foe.hp = 1000;
    w.srv.world.dirtyMonsters.add(foe.id);
    await until(() => [ann, bea].every((h) => [...h.monsters.values()].every((m) => m.id !== foe.id || m.hp === 1000)));
    assert.equal(boss(cal).hp, boss(cal).maxHp);
  } finally { await w.srv.close(); }
});

test('a party made inside comes together, and whoever leaves it goes on alone from where they were', async () => {
  const w = await start(['Ann', 'Bea']);
  const [ann, bea] = w.all;
  try {
    await ann.go('budge');
    await bea.go('budge');
    w.party(ann, bea);
    await until(() => ann.copy() === bea.copy());
    await until(() => bea.players.has(ann.id) && ann.players.has(bea.id));
    assert.equal(bea.copies.at(-1).why, 'joined');
    // What has been felled stays felled for whoever parts.
    const [foe] = ann.copy().monsters.filter((m) => m.type !== 'giantbudgedragon');
    Object.assign(foe, { dead: true, hp: 0, respawnAt: w.now() + 60_000 });
    boss(ann).hp = 77;
    await w.leaves(bea);
    await until(() => ann.copy() !== bea.copy() && !ann.players.has(bea.id));
    assert.equal(bea.copies.at(-1).why, 'parted');
    assert.equal(boss(bea).hp, 77);
    assert.equal(bea.copy().monsters.filter((m) => m.dead).length, 1);
    assert.equal(bea.copy().monsters.find((m) => m.dead).respawnAt, foe.respawnAt);
  } finally { await w.srv.close(); }
});

test('whoever leaves a party that is still in a cleared den does not get a live boss on the way back', async () => {
  const w = await start(['Ann', 'Bea', 'Cal', 'Dan']);
  const [ann, bea, cal, dan] = w.all;
  try {
    w.party(ann, bea, cal, dan);
    for (const h of w.all) await h.go('budge');
    assert.equal(ann.copy(), bea.copy());
    assert.equal(ann.copy(), cal.copy());
    assert.equal(ann.copy(), dan.copy());
    const shared = ann.copy();
    const backAt = w.now() + KEEP_MS + 60_000;
    Object.assign(boss(ann), { dead: true, hp: 0, respawnAt: backAt });
    // Still inside with the others, then out and back in before KEEP_MS: the boss they felled stays down.
    await w.leaves(dan);
    await dan.out();
    assert.equal(ann.copy(), shared);
    assert.ok(shared.inside.has(ann.id) && shared.inside.has(bea.id) && shared.inside.has(cal.id));
    const outside = w.srv.world.dens.outlook(shared.inst, [dan.session()]);
    await dan.go('budge');
    const foe = boss(dan);
    Object.assign(dan.session(), { x: foe.x, z: foe.z, y: foe.y, zone: 'cave' });
    w.srv.world.sendSnapshot(dan.session());
    await until(() => [...dan.monsters.values()].some((m) => m.type === shared.inst.boss));
    const seen = [...dan.monsters.values()].find((m) => m.type === shared.inst.boss);
    assert.equal(outside.up, false, 'board must not offer a free re-kill while former mates hold the cleared copy');
    assert.equal(outside.backAt, backAt);
    assert.notEqual(dan.copy(), shared, 'former mates still inside keep their copy');
    assert.equal(boss(dan).dead, true, 'no free re-kill while the respawn timer is running');
    assert.equal(seen.alive, false);
    assert.equal(seen.hp, 0);
    assert.equal(boss(dan).hp, 0);
    assert.equal(boss(dan).respawnAt, backAt);
    assert.equal(boss(ann).dead, true);
    assert.equal(boss(ann).respawnAt, backAt);
  } finally { await w.srv.close(); }
});

test('going out and in again gives nobody a fresh boss, and a copy nobody needs is gone', async () => {
  const w = await start(['Ann', 'Bea']);
  const [ann, bea] = w.all;
  try {
    const before = w.srv.world.monsters.length;
    await bea.go('budge');
    await ann.go('budge');
    const mine = ann.copy();
    assert.ok(mine.id && w.srv.world.monsters.length > before);
    Object.assign(boss(ann), { dead: true, hp: 0, respawnAt: w.now() + KEEP_MS + 60_000 });
    await ann.out();
    await ann.go('budge');
    assert.equal(ann.copy(), mine);
    // Not by way of an idle friend in town, either.
    await ann.out();
    const cal = await w.join('Cal');
    w.party(ann, cal);
    await ann.go('budge');
    assert.equal(ann.copy(), mine);
    await w.leaves(ann);
    await ann.out();
    w.skip(KEEP_MS + 5000);
    await new Promise((r) => setTimeout(r, 200));
    assert.ok(w.srv.world.dens.copies.has(mine), 'kept while its boss is still down');
    w.skip(120_000);
    await until(() => !w.srv.world.dens.copies.has(mine));
    assert.equal(w.srv.world.monsters.length, before);
    assert.ok(!w.srv.world.monsters.some((m) => m.denCopy));
  } finally { await w.srv.close(); }
});

test('a connection that drops comes back to the same instance', async () => {
  const w = await start(['Ann', 'Bea']);
  const [ann, bea] = w.all;
  try {
    await bea.go('budge');
    await ann.go('budge');
    const mine = ann.copy();
    ann.ws.terminate();
    await until(() => !w.srv.world.players.has(ann.id));
    const again = await w.join('Ann');
    await until(() => again.copy());
    assert.equal(again.copy(), mine);
  } finally { await w.srv.close(); }
});

test('the ore of the mine is mined by each party for itself', async () => {
  const w = await start(['Ann', 'Bea']);
  const [ann, bea] = w.all;
  try {
    await ann.go('mine');
    await bea.go('mine');
    const [a, b] = [ann.copy().nodes, bea.copy().nodes];
    assert.ok(a.length > 10 && a.length === b.length);
    assert.ok(b.every((n) => n.id.length <= 40 && w.srv.world.byNode.get(n.id) === n));
    a[0].ready = false;
    a[0].respawnAt = w.now() + 60_000;
    assert.equal(b[0].ready, true);
    assert.deepEqual([b[0].x, b[0].z, b[0].home], [a[0].x, a[0].z, a[0].home]);
  } finally { await w.srv.close(); }
});

test('what the guild master changes is changed in every copy', async () => {
  const w = await start(['Ann', 'Bea']);
  const [ann, bea] = w.all;
  try {
    await ann.go('budge');
    await bea.go('budge');
    const n = ann.copy().monsters.length;
    const away = ann.copy().monsters.find((m) => m.type !== 'giantbudgedragon');
    const { x, z } = finderInstance('budge');
    w.srv.world.reconcileSpawns({ remove: [away.id], add: [{ id: 'gm_1', type: 'slime', x, y: away.homeY, z }, { id: 'gm_2', type: 'boar', x, y: away.homeY, z }] });
    for (const h of [ann, bea]) {
      assert.equal(h.copy().monsters.length, n + 1);
      assert.equal(h.copy().monsters.filter((m) => m.customSpawn).length, 2);
      assert.ok(h.copy().monsters.every((m) => w.srv.world.monsters.includes(m)));
    }
    assert.equal(new Set(w.srv.world.monsters.map((m) => m.id)).size, w.srv.world.monsters.length);
  } finally { await w.srv.close(); }
});

test('every instance can be had by two hunters at once, each with everything in it', async () => {
  const w = await start(['Ann', 'Bea']);
  const [ann, bea] = w.all;
  try {
    for (const inst of INSTANCES) {
      const { x, z } = finderInstance(inst.id);
      for (const h of [ann, bea]) { Object.assign(h.session(), { x, z, zone: 'cave' }); w.srv.world.sendSnapshot(h.session()); }
      const [a, b] = [ann.copy(), bea.copy()];
      assert.ok(a !== b && a.inst === inst && b.inst === inst, inst.id);
      assert.ok(a.monsters.length && a.monsters.length === b.monsters.length, inst.id);
      assert.deepEqual(b.monsters.map((m) => m.crew || ''), a.monsters.map((m) => m.crew || ''), inst.id);
    }
  } finally { await w.srv.close(); }
});

test('whoever has just come in is left alone while the Gate is before their eyes, until they strike', async () => {
  const w = await start(['Ann']);
  const [ann] = w.all;
  try {
    // Something of the mine stands within sight of the way in.
    await ann.go('volcano');
    const s = ann.session();
    s.maxHp = s.hp = 500;
    assert.ok(s.arrivingUntil > w.now());
    const near = ann.copy().monsters.filter((m) => m.type !== ann.copy().inst.boss).sort((a, b) => Math.hypot(a.x - s.x, a.z - s.z) - Math.hypot(b.x - s.x, b.z - s.z))[0];
    const at = [near.x, near.z];
    Object.assign(s, { x: near.x + 1.2, z: near.z, y: near.y });
    await new Promise((r) => setTimeout(r, 400));
    assert.deepEqual([near.x, near.z], at, 'it has not noticed them');
    w.srv.world.hurtByMonster(near, s, 10, w.now());
    assert.equal(s.hp, 500);
    ann.send('attack', { monster_id: near.id, combo: 0, attack_id: 1 });
    await until(() => !(s.arrivingUntil > w.now()));
    await until(() => s.hp < 500);
    await ann.out();
    await ann.go('volcano');
    assert.ok(!(s.arrivingUntil > w.now()), 'not again right after');
  } finally { await w.srv.close?.(); }
});

test('a raid is made for ten: with more in there, what nobody has touched yet has more to it', async () => {
  const names = ['Ada', 'Bram', 'Cole', 'Dara', 'Edda', 'Finn', 'Gwen', 'Hale', 'Iona', 'Jory', 'Kit', 'Lark'];
  const verifyToken = async (token) => {
    const k = names.findIndex((n) => n.toLowerCase() === token);
    return k < 0 ? null : { userId: `77777777-7777-4777-8777-${String(k).padStart(12, '0')}`, name: names[k] };
  };
  const w = await start(names, { verifyToken });
  const [lead, ...rest] = w.all;
  try {
    w.srv.world.social.bringTogether(w.all.map((h) => h.id), lead.id, true);
    await lead.go('prismvault');
    const copy = lead.copy();
    const row = boss(lead).maxHp;
    const hurt = copy.monsters.find((m) => m.type !== copy.inst.boss);
    const was = hurt.maxHp;
    hurt.hp -= 10;
    for (const h of rest) await h.go('prismvault');
    await until(() => copy.inside.size === 12 && boss(lead).maxHp > row);
    await until(() => boss(lead).maxHp === Math.round(row * raidHealth(12)));
    assert.equal(boss(lead).hp, boss(lead).maxHp);
    assert.deepEqual([hurt.hp, hurt.maxHp], [was - 10, was], 'a fight that has begun stays as it was');
    for (const h of rest.slice(5)) await h.out();
    await until(() => boss(lead).maxHp === row);
    assert.equal(boss(lead).hp, row);
  } finally { await w.srv.close(); }
});
