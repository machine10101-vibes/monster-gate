import assert from 'node:assert/strict';
import test from 'node:test';
import { HIRELINGS, HIRE_PRICE, TAVERN, hireLevel, hireRefuses, hireWorn, hirelingById, normalizeHires, slotFor } from '../../src/data/hirelings.js';
import { GEAR, gearById } from '../../src/data/catalog.js';
import { mingles, matchGroup, fillGroup } from '../../src/data/groupFinder.js';
import { xpForLevel } from '../../src/data/gathering.js';
import { encode } from '../protocol.js';
import { openPersistence } from '../store.js';
import { ANN, BEA, waitUntil } from './lib/helpers.js';
import { start, until } from './lib/finderGroup.js';

let asked = 0;
/** Ask for something that is answered. */
async function ask(h, type, data) {
  const request_id = `hire_${++asked}`;
  let reply = null;
  const hear = (raw) => { const m = JSON.parse(String(raw)); if (m.type === 'social_result' && m.request_id === request_id) reply = m; };
  h.ws.on('message', hear);
  h.ws.send(encode(type, { request_id, ...data }));
  await waitUntil(() => reply);
  h.ws.off('message', hear);
  return reply;
}
const atTavern = (h) => Object.assign(h.session(), { x: TAVERN.x, z: TAVERN.z + 2, zone: 'Gilantre' });
const stateOf = async (w, id = ANN) => (await w.srv.persist.loadCharacter(id)).state;
/** Ann, with so much gold and every fighting skill at a level. */
async function world(names = ['ann'], { gold = 5000, level = 40, crafted = {}, opts = {} } = {}) {
  const persist = await openPersistence({ memory: true });
  const xp = Object.fromEntries(['strength', 'agility', 'stamina', 'attack', 'defense', 'spirit'].map((s) => [s, xpForLevel(level)]));
  const w = await start([], { persist, monsters: [], ...opts });
  const first = await w.join('ann');
  await persist.saveCharacter(ANN, { gold, xp, crafted }, { immediate: true });
  first.ws.close();
  await until(() => !w.srv.world.players.get(first.id) || w.srv.world.players.get(first.id).gone);
  for (const n of names) w.all.push(await w.join(n));
  return w;
}

test('hiring takes the price once, near the tavern, and is kept for that hunter alone', async (t) => {
  const w = await world(['ann', 'bea'], { gold: HIRE_PRICE + 30 });
  t.after(() => w.srv.close());
  const [ann, bea] = w.all;
  assert.equal(ann.welcome.hirelings, true);
  assert.deepEqual(ann.welcome.you.hires, {});
  assert.equal((await ask(ann, 'hire_take', { hire: 'gunnhild' })).ok, false, 'not from across the world');
  atTavern(ann);
  for (const bad of ['nobody', '__proto__', null]) assert.equal((await ask(ann, 'hire_take', { hire: bad })).ok, false, String(bad));
  const both = await Promise.all([ask(ann, 'hire_take', { hire: 'gunnhild' }), ask(ann, 'hire_take', { hire: 'gunnhild' })]);
  assert.equal(both.filter((r) => r.ok && r.paid === HIRE_PRICE).length, 1, 'two presses are one hire');
  assert.equal((await ask(ann, 'hire_take', { hire: 'gunnhild' })).paid, 0);
  assert.equal((await ask(ann, 'hire_take', { hire: 'thornby' })).ok, false, 'too dear now');
  const saved = await stateOf(w);
  assert.equal(saved.gold, 30);
  assert.deepEqual(Object.keys(saved.hires), ['gunnhild']);
  assert.ok(hireLevel(saved.hires.gunnhild) >= 1);
  assert.deepEqual((await stateOf(w, BEA)).hires, {}, 'another hunter has nobody');
  assert.deepEqual(bea.session().hires, {});
});

test('a piece handed over leaves the record, and comes back to it when it is taken again', async (t) => {
  const spec = hirelingById('gunnhild');
  const w = await world(['ann'], { crafted: { [spec.own.weapon[1][1]]: true } });
  t.after(() => w.srv.close());
  const [ann] = w.all;
  atTavern(ann);
  await ask(ann, 'hire_take', { hire: 'gunnhild' });
  const level = hireLevel(ann.session().hires.gunnhild);
  const give = spec.own.weapon[1][1];
  assert.equal(hireRefuses(spec, gearById(give), level), null, `${give} at level ${level}`);
  const r = await ask(ann, 'hire_gear', { hire: 'gunnhild', slot: 'weapon', give, up: 3 });
  assert.deepEqual([r.ok, r.back], [true, null], r.message);
  let s = await stateOf(w);
  assert.equal(!!s.crafted[give], false, 'it is in one place only');
  assert.deepEqual(s.hires.gunnhild.gear.weapon, { id: give, up: 3, rec: true });
  assert.equal(hireWorn(spec, s.hires.gunnhild).weapon, give);
  // Asked again after a lost answer: nothing more happens.
  assert.equal((await ask(ann, 'hire_gear', { hire: 'gunnhild', slot: 'weapon', give, up: 3 })).back, null);
  // XP saved meanwhile does not undo the gear.
  const back = await ask(ann, 'hire_gear', { hire: 'gunnhild', slot: 'weapon', give: null });
  assert.deepEqual(back.back, { id: give, up: 3 });
  s = await stateOf(w);
  assert.equal(s.crafted[give], true);
  assert.deepEqual(s.hires.gunnhild.gear, {});
  // What World 1 never had on record is not made up there.
  await ask(ann, 'hire_gear', { hire: 'gunnhild', slot: 'weapon', give: spec.own.weapon[0][1] });
  await ask(ann, 'hire_gear', { hire: 'gunnhild', slot: 'weapon', give: null });
  assert.equal(!!(await stateOf(w)).crafted[spec.own.weapon[0][1]], false);
});

test('two hunters of one account each have hired hunters of their own', async (t) => {
  const w = await world(['ann'], { crafted: { ironsword: true } });
  t.after(() => w.srv.close());
  const leave = async (h) => { h.ws.close(); await until(() => !w.srv.world.players.get(h.id) || h.session()?.gone); };
  const ann = w.all[0];
  atTavern(ann);
  assert.equal((await ask(ann, 'hire_take', { hire: 'gunnhild' })).ok, true);
  assert.equal((await ask(ann, 'hire_gear', { hire: 'gunnhild', slot: 'weapon', give: 'ironsword' })).ok, true);
  const { userId, charId } = ann.session();
  await leave(ann);

  // The same account, on its other hunter: nobody is hired, and who they hire comes with nothing.
  const other = await w.join('ann', { name: 'Annika', resume: null });
  assert.equal(other.session().userId, userId);
  assert.notEqual(other.session().charId, charId);
  assert.deepEqual(other.welcome.you.hires, {});
  await w.srv.persist.saveCharacter(other.session().charId, { gold: 900 }, { immediate: true });
  atTavern(other);
  assert.equal((await ask(other, 'hire_take', { hire: 'thornby' })).ok, true);
  await leave(other);

  const back = await w.join('ann');
  assert.equal(back.session().charId, charId);
  assert.deepEqual(Object.keys(back.welcome.you.hires), ['gunnhild']);
  assert.equal(back.welcome.you.hires.gunnhild.gear.weapon.id, 'ironsword');
  await leave(back);
  assert.deepEqual(Object.keys((await w.join('ann', { name: 'Annika' })).welcome.you.hires), ['thornby']);
});

test('they take only what is theirs to wear', async (t) => {
  const w = await world();
  t.after(() => w.srv.close());
  const [ann] = w.all;
  const bow = hirelingById('ashdown').own.weapon[0][1];
  assert.equal((await ask(ann, 'hire_gear', { hire: 'gunnhild', slot: 'weapon', give: bow })).ok, false, 'not hired');
  atTavern(ann);
  await ask(ann, 'hire_take', { hire: 'gunnhild' });
  for (const [slot, give] of [['weapon', bow], ['chest', bow], ['weapon', 'copperpickaxe'], ['weapon', 'nothing'], ['__proto__', bow], ['hat', bow]]) {
    assert.equal((await ask(ann, 'hire_gear', { hire: 'gunnhild', slot, give })).ok, false, `${slot} ${give}`);
  }
  assert.deepEqual((await stateOf(w)).hires.gunnhild.gear, {});
});

test('one hunter and three they have hired are a whole group, and go at once', async (t) => {
  const w = await world();
  t.after(() => w.srv.close());
  const [ann] = w.all;
  atTavern(ann);
  for (const hire of ['gunnhild', 'merewen', 'thornby']) assert.equal((await ask(ann, 'hire_take', { hire })).ok, true);
  w.queue(ann, ['dps'], { hires: ['gunnhild', 'ottoline'] });
  await until(() => ann.errors.length);
  assert.match(ann.errors.at(-1).message, /not hired/);
  w.queue(ann, ['dps'], { hires: ['gunnhild', 'merewen', 'thornby'] });
  await until(() => ann.state.status === 'ready');
  assert.deepEqual(ann.state.slots.map((s) => [s.role, s.name || 'you', !!s.hired]), [['tank', hirelingById('gunnhild').name, true], ['healer', hirelingById('merewen').name, true], ['dps', 'Ann', false], ['dps', hirelingById('thornby').name, true]]);
  w.accept(ann);
  await until(() => ann.run && ann.enter);
  await w.arrive(ann);
  const run = w.srv.world.runs.runOf(ann.id);
  assert.deepEqual(run.champions.map((c) => [c.hire, c.role, c.level]), [['gunnhild', 'tank', 20], ['merewen', 'healer', 20], ['thornby', 'dps', 20]]);
  assert.equal(ann.run.members.filter((m) => m.hired).length, 3);
  // Their gear cannot change hands out there.
  assert.equal((await ask(ann, 'hire_gear', { hire: 'gunnhild', slot: 'weapon', give: null })).ok, false);
  // They leave with the one who hired them.
  ann.send('finder_leave');
  await until(() => ann.over);
  assert.equal(w.srv.world.runs.runs.size, 0);
});

/** What a blow of theirs comes to. */
const blow = (w, c) => w.srv.world.blowOf(c, 0).damage * c.mind.might;

test('they learn from what the group fells, grow stronger where they stand, and it is kept', async (t) => {
  const w = await world(['ann'], { opts: { combatRandom: () => 0.5 } });
  t.after(() => w.srv.close());
  const [ann] = w.all;
  atTavern(ann);
  await ask(ann, 'hire_take', { hire: 'gunnhild' });
  const run = await w.group(ann, ['dps'], { hires: ['gunnhild'] });
  assert.equal(run.champions.length, 3, 'stand-ins take the other places');
  const c = run.champions.find((x) => x.hire);
  const [hp, hits, from] = [c.maxHp, blow(w, c), ann.session().hires.gunnhild.xp];
  w.srv.world.hirelings.learn(ann.session(), c, 5);
  assert.equal(ann.session().hires.gunnhild.xp, from + 20, 'twenty levels behind, they learn four times as fast');
  w.srv.world.hirelings.learn(ann.session(), c, xpForLevel(26));
  assert.ok(c.level > 20);
  assert.ok(c.maxHp > hp && blow(w, c) > hits, 'stronger at once');
  // The best weapon for their level beats the plain one they came with, and a plate from a better set turns more aside.
  const spec = hirelingById('gunnhild');
  const plain = blow(w, c);
  const best = GEAR.filter((g) => slotFor(g) === 'weapon' && g.wtype === 'onesword' && !hireRefuses(spec, g, c.level)).sort((a, b) => b.item.dmg - a.item.dmg)[0];
  w.srv.world.runs.refit(c, { ...ann.session().hires.gunnhild, gear: { weapon: { id: best.id } } });
  assert.equal(c.weapon, best.id);
  assert.ok(blow(w, c) >= plain, `${best.id}: ${blow(w, c)} after ${plain}`);
  await until(async () => true);
  // Their hunter's screen is told of XP that made no level too, as often as it is written.
  let shown = 0;
  ann.ws.on('message', (raw) => { const m = JSON.parse(String(raw)); if (m.type === 'hire_state' && !m.up) shown = m.hires.gunnhild.xp; });
  w.srv.world.hirelings.learn(ann.session(), c, 1);
  ann.session().hiresDirty = 1; // long enough ago to be written now
  await waitUntil(() => !ann.session().hiresDirty);
  await waitUntil(() => shown === ann.session().hires.gunnhild.xp);
  await w.srv.world.hirelings.settled(ANN);
  assert.equal(hireLevel((await stateOf(w)).hires.gunnhild), c.level);
  // Another hunter who joins takes a stand-in's place, never theirs.
  assert.deepEqual(w.srv.world.runs.staying(run, ['tank']).filter((x) => x.hire).length, 1);
  // They are back the next time their hunter comes in, as they were.
  ann.ws.close();
  await until(() => !w.srv.world.players.get(ann.id) || ann.session()?.gone);
  const again = await w.join('ann');
  assert.equal(hireLevel(again.welcome.you.hires.gunnhild), c.level);
});

/* ---------- the rules ---------- */

const ticket = (id, roles, extra = {}) => ({ id, members: [{ id, roles }], hires: [], instances: ['budge'], full: false, fill: false, queuedAt: 0, told: new Set(), ...extra });
const hire = (owner, id, roles) => ({ id: `h:${owner}:${id}`, hire: id, owner, roles });

test('hired hunters hold places of their own when groups are made', () => {
  const four = ticket('ann', ['dps'], { full: true, hires: [hire('ann', 'gunnhild', ['tank']), hire('ann', 'merewen', ['healer']), hire('ann', 'thornby', ['dps'])] });
  assert.deepEqual(matchGroup([four], { now: 0 }).tickets.map((t) => t.id), ['ann']);
  const two = ticket('ann', ['dps'], { hires: [hire('ann', 'gunnhild', ['tank'])], fill: true });
  assert.deepEqual(fillGroup([two], { now: 1e9 }).champions, ['healer', 'dps']);
  const plain = ticket('bea', ['healer']);
  const only = ticket('ann', ['dps'], { hires: two.hires });
  assert.equal(mingles(plain, only), false, 'who asked for hunters gets hunters');
  assert.equal(mingles({ ...plain, answers: 'ann' }, only), true, 'unless they chose to come');
  assert.equal(mingles(ticket('bea', ['healer'], { fill: true }), two), true);
});

test('a save holds one record for each of them, and nothing else', () => {
  const out = normalizeHires({ gunnhild: { xp: 1e99, at: -4, gear: { weapon: { id: 'x y' }, chest: { id: 'copperchest', up: 99, en: 'ember', junk: 1 }, tail: { id: 'copperchest' } } }, bob: { xp: 4 }, thornby: 'x' });
  assert.deepEqual(Object.keys(out), ['gunnhild']);
  assert.deepEqual(Object.keys(out.gunnhild.gear), ['chest']);
  assert.equal(out.gunnhild.gear.chest.junk, undefined);
  assert.deepEqual(normalizeHires(null), {});
  assert.equal(new Set(HIRELINGS.map((h) => h.cls)).size, 5, 'one of each class');
});
