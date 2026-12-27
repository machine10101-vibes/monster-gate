import assert from 'node:assert/strict';
import { test } from 'node:test';
import { finderInstance } from '../../src/data/groupFinder.js';
import { CHAMPIONS } from '../../src/data/champions.js';
import { gapOf, weaponWay } from '../../src/data/arenaBlows.js';
import { strengthMultiplier } from '../../src/data/combatStats.js';
import { levelForXp } from '../../src/data/gathering.js';
import { mightOf } from '../finderChampions.js';
import { makeChampion } from '../pvpChampions.js';
import { gearById } from '../../src/data/catalog.js';
import { start, until } from './lib/finderGroup.js';

const lesser = (run) => run.monsters.filter((m) => m.type !== run.goal.type && !m.dead);
async function fell(w, by, monster) {
  const s = by.session();
  const at = { x: s.x, z: s.z };
  Object.assign(s, { x: monster.x + 1.5, z: monster.z });
  for (let i = 0; i < 400 && !monster.dead; i++) await w.srv.world.combatLoot.strike(s, monster, monster.maxHp, false);
  Object.assign(s, at);
  assert.equal(monster.dead, true);
}
/** Time goes on, with the hunters stirring all the while. */
async function pass(w, ms) {
  for (const h of w.all) {
    const s = h.session();
    if (s) s.last = s.lastInput = w.srv.world.now() + ms;
  }
  w.skip(ms);
  await new Promise((r) => setTimeout(r, 360));
}

test('what a group fells stays down while it is on its way, and comes back once it is done or gone', async () => {
  const w = await start(['ann']);
  const [ann] = w.all;
  try {
    const run = await w.group(ann, ['dps']);
    const [foe] = lesser(run);
    await fell(w, ann, foe);
    await until(() => run.alone);
    for (let i = 0; i < 4; i++) {
      await pass(w, (foe.respawn || 30) * 1000 + 31_000);
      assert.equal(foe.dead, true, `still down, round ${i}`);
    }
    ann.send('finder_leave');
    await until(() => !ann.run);
    await pass(w, 31_000);
    await until(() => !foe.dead);
  } finally { await w.srv.close(); }
});

test('hunters who walk in alone have it to themselves, and are nothing to the group in there', async () => {
  const w = await start(['ann', 'bea']);
  const [ann, bea] = w.all;
  try {
    const run = await w.group(ann, ['dps']);
    const [foe] = lesser(run);
    await fell(w, ann, foe);
    const { x, z } = finderInstance('budge');
    bea.send('move', { x, y: 0, z, yaw: 0, move: 0, zone: 'cave' });
    await until(() => run.lookedAt && bea.session().zone === 'cave');
    await pass(w, 1500);
    assert.equal(run.alone, true);
    const own = w.srv.world.dens.of(bea.id);
    assert.ok(own && own !== run.den && own.monsters.every((m) => !m.dead));
    await pass(w, (foe.respawn || 30) * 1000 + 5000);
    assert.ok(foe.dead, 'the way of the group stays clear');
  } finally { await w.srv.close(); }
});

test('a foe that has turned on the group is seen to before they go on, though it forgets them', async () => {
  const w = await start(['ann']);
  const [ann] = w.all;
  try {
    const run = await w.group(ann, ['dps']);
    const lead = run.champions.find((c) => c.role === 'tank');
    const [foe, other] = lesser(run);
    // One that is further off than the next would be, and has not been seen by anybody yet.
    for (const m of run.monsters) m.targetId = null;
    Object.assign(foe, { x: lead.x + 14, z: lead.z, targetId: null });
    Object.assign(other, { x: lead.x + 9, z: lead.z, targetId: null });
    run.loose = foe.id;
    run.next = null;
    run.nextAt = 0;
    w.srv.world.runs.tick();
    assert.equal(run.next?.id, foe.id);
    run.loose = '';
    run.next = null;
    run.nextAt = 0;
    w.srv.world.runs.tick();
    assert.notEqual(run.next?.id, foe.id, 'else the nearest by the way there');
  } finally { await w.srv.close(); }
});

test('damage dealers deal the most and healers the least, whoever comes and whatever they carry', () => {
  for (const [level, weapon] of [[5, 1.4], [50, 4], [99, 8]]) {
    const measure = { stats: Object.fromEntries(['strength', 'attack', 'defense', 'agility', 'stamina', 'spirit'].map((s) => [s, level])), hp: 200, weapon, defense: 20 };
    const second = (id, role) => {
      const c = makeChampion(CHAMPIONS.find((x) => x.id === id), measure, 'even');
      const item = gearById(c.weapon)?.item;
      if (!item) return null;
      const arm = weaponWay(item);
      const strength = levelForXp(c.strengthXp, 'strength');
      const blow = item.kind === 'melee' ? item.dmg * strengthMultiplier(strength) * 1.17 : item.dmg;
      const gap = [0, 1, 2].reduce((n, i) => n + gapOf(arm, i), 0) / 3;
      return (blow * mightOf(role, item, arm, strength, measure)) / gap;
    };
    const tank = second('ulfgar', 'tank');
    for (const id of ['thessaly', 'fenwick', 'nix', 'jorund', 'saskia', 'torvald', 'brida']) {
      const dealt = second(id, 'dps');
      assert.ok(dealt > tank * 1.2 && dealt < tank * 1.6, `${id} at ${level}: ${dealt} against the tank's ${tank}`);
    }
    assert.ok(second('cassia', 'healer') < tank, `the healer at ${level}`);
  }
});

test('a foe is marked for the group: everybody is told, the champions go for it, and the mark goes with it', async () => {
  const w = await start(['ann']);
  const [ann] = w.all;
  try {
    const run = await w.group(ann, ['dps']);
    const near = lesser(run).map((m) => ({ m, d: Math.hypot(m.x - ann.session().x, m.z - ann.session().z) })).sort((a, b) => a.d - b.d);
    const foe = near[1].m;
    ann.send('finder_mark', { monster_id: 'nobody' });
    await until(() => ann.errors.length);
    assert.match(ann.errors.at(-1).message, /Choose one of the foes in here/);
    ann.send('finder_mark', { monster_id: foe.id });
    await until(() => ann.run.target === foe.id);
    // From afar nobody sets off on their own.
    Object.assign(ann.session(), { x: foe.x + 45, z: foe.z });
    await new Promise((r) => setTimeout(r, 200));
    assert.equal(run.marked, null);
    Object.assign(ann.session(), { x: foe.x, z: foe.z });
    for (const c of run.champions) Object.assign(c, { x: foe.x + 2, z: foe.z });
    await until(() => { ann.session().lastInput = w.srv.world.now(); return run.champions.filter((c) => c.role !== 'healer').every((c) => c.mind.foe === foe.id); });
    // A group that only stands about has nobody fight for it, mark or no mark.
    ann.session().lastInput = w.srv.world.now() - 80_000;
    await until(() => run.marked === null);
    assert.equal(run.target, foe.id);
    ann.session().lastInput = w.srv.world.now();
    ann.send('finder_mark', { monster_id: foe.id });
    await until(() => !ann.run.target);
    ann.send('finder_mark', { monster_id: foe.id });
    await until(() => ann.run.target === foe.id);
    await fell(w, ann, foe);
    await until(() => !ann.run.target);
  } finally { await w.srv.close(); }
});

test('the resting place comes along with the group, and is never beside a foe', async () => {
  const w = await start(['ann']);
  const [ann] = w.all;
  try {
    const run = await w.group(ann, ['dps']);
    const gate = finderInstance('budge');
    assert.deepEqual(ann.run.camp, [gate.x, gate.z]);
    const [first] = lesser(run).map((m) => ({ m, d: Math.hypot(m.x - gate.x, m.z - gate.z) })).sort((a, b) => a.d - b.d).map((o) => o.m);
    // Beside a foe, with nobody fighting yet: no place to stand up in.
    run.champions.forEach((c) => { c.hp = 0; c.mind.state = 'dead'; c.mind.upAt = Infinity; });
    Object.assign(ann.session(), { x: first.x + 4, z: first.z });
    await new Promise((r) => setTimeout(r, 300));
    assert.deepEqual([run.camp.x, run.camp.z], [gate.x, gate.z]);
    // The way to it cleared, that is where they rest.
    for (const m of run.monsters) if (Math.hypot(m.x - first.x, m.z - first.z) < 25) await fell(w, ann, m);
    Object.assign(ann.session(), { x: first.homeX, z: first.homeZ });
    await until(() => Math.hypot(run.camp.x - first.homeX, run.camp.z - first.homeZ) < 1);
    await until(() => ann.run.camp[0] === run.camp.x);
    // Whoever falls stands up again there, and nowhere else in the instance.
    const s = ann.session();
    const pose = (x, z, hp) => ann.send('move', { x, y: 0, z, yaw: 0, move: 0, zone: 'cave', hp, maxHp: s.maxHp });
    s.hp = 0;
    Object.assign(s, { x: run.camp.x + 60, z: run.camp.z });
    pose(run.camp.x + 58, run.camp.z, 20);
    await new Promise((r) => setTimeout(r, 200));
    assert.equal(s.hp, 0);
    pose(run.camp.x, run.camp.z, 20);
    await until(() => s.hp === 20);
    assert.ok(Math.hypot(s.x - run.camp.x, s.z - run.camp.z) < 1);
  } finally { await w.srv.close(); }
});
