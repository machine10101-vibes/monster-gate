import assert from 'node:assert/strict';
import { test } from 'node:test';
import { HELP_HP, HELP_MS, ROLE_SKILLS } from '../../src/data/groupFinder.js';
import { challenge, provoke, targetFor } from '../threat.js';
import { start, until } from './lib/finderGroup.js';

/** Two hunters, a tank and a healer, with champions for the rest, and no foe that would disturb them. */
async function pair() {
  const w = await start(['ann', 'bea']);
  const [ann, bea] = w.all;
  w.queue(ann, ['tank']);
  w.queue(bea, ['healer']);
  await until(() => ann.state.status === 'queued' && bea.state.status === 'queued');
  w.skip(31_000);
  await until(() => ann.state.status === 'ready' && bea.state.status === 'ready');
  w.accept(ann, bea);
  await until(() => ann.enter && bea.enter && ann.run && bea.run);
  await w.arrive(ann, bea);
  return { w, ann, bea, run: w.srv.world.runs.runOf(ann.id) };
}
const at = (h, x, z) => Object.assign(h.session(), { x, z });
const step = (h, hp) => { const s = h.session(); h.send('move', { x: s.x, y: s.y, z: s.z, yaw: 0, move: 0, zone: 'cave', hp, max_hp: 100 }); };

test('a challenge holds a foe for its time, whoever strikes it harder', () => {
  const foe = { targetId: 'bea' };
  const near = [{ id: 'bea' }, { id: 'ann' }];
  const roleOf = (id) => ({ ann: 'tank', bea: 'dps' })[id];
  provoke(foe, 'bea', 100, 'dps', 0);
  assert.equal(targetFor(foe, near, roleOf, 0).id, 'bea');
  challenge(foe, 'ann', 1000, 5000);
  assert.equal(targetFor(foe, near, roleOf, 1000).id, 'ann');
  provoke(foe, 'bea', 1000, 'dps', 2000);
  assert.equal(targetFor(foe, near, roleOf, 5900).id, 'ann');
  assert.equal(targetFor(foe, near, roleOf, 6100).id, 'bea', 'and no longer than that');
  challenge(foe, 'ann', 7000, 5000);
  assert.equal(targetFor(foe, [near[0]], roleOf, 7100).id, 'bea', 'nobody holds a foe from too far off');
});

test('the tank calls the foes in the fight, and rests before the next time', async () => {
  const { w, ann, bea, run } = await pair();
  try {
    assert.equal(ann.welcome.finder_roles, true);
    ann.send('finder_role_skill');
    await until(() => ann.errors.length);
    assert.match(ann.errors[0].message, /No foe that fights your group/);
    const foe = run.monsters.find((m) => m.type !== run.goal.type && !m.dead);
    at(ann, foe.x + 3, foe.z); at(bea, foe.x - 1, foe.z);
    provoke(foe, bea.id, 500, 'healer', w.srv.world.now());
    foe.targetId = bea.id;
    await until(() => run.foes.includes(foe));
    ann.send('finder_role_skill');
    await until(() => ann.run.skill_in > 0);
    assert.equal(foe.challenged.by, ann.id);
    await until(() => foe.targetId === ann.id);
    await until(() => ann.run.members.find((m) => m.id === ann.id).on >= 1);
    const { until: first } = foe.challenged;
    ann.send('finder_role_skill');
    await new Promise((r) => setTimeout(r, 120));
    assert.equal(foe.challenged.until, first, 'not again yet');
  } finally { await w.srv.close(); }
});

test('the circle of light mends whoever is near and hurt, and gets up whoever has fallen', async () => {
  const { w, ann, bea, run } = await pair();
  try {
    step(ann, 100); step(bea, 100);
    for (const c of run.champions) c.hp = c.maxHp;
    await until(() => ann.session().hp === 100 && bea.session().hp === 100);
    bea.send('finder_role_skill');
    await until(() => bea.errors.length);
    assert.match(bea.errors[0].message, /Nobody near you is hurt/);
    const [hurt, down] = run.champions;
    Object.assign(hurt, { hp: 1, x: bea.session().x, z: bea.session().z });
    champDown(run, down, bea.session(), w);
    bea.send('finder_role_skill');
    await until(() => down.hp > 0);
    assert.equal(down.hp, Math.round(down.maxHp * 0.5));
    assert.ok(hurt.hp >= Math.round(hurt.maxHp * ROLE_SKILLS.healer.share));
    assert.ok(run.stats.get(bea.session().charId || bea.session().userId || bea.id).mended > 0);
  } finally { await w.srv.close(); }
});
function champDown(run, c, by, w) {
  Object.assign(c, { hp: 0, x: by.x, z: by.z });
  c.mind.state = 'dead';
  c.mind.upAt = w.srv.world.now() + 60_000;
}

test('a weak spot adds to the blows of the group, and to nobody else\'s', async () => {
  const w = await start(['ann', 'bea']);
  const [ann, bea] = w.all;
  try {
    const run = await w.group(ann, ['dps']);
    const foe = run.monsters.find((m) => m.type === run.goal.type);
    foe.hp = foe.maxHp = 100_000;
    at(ann, foe.x + 4, foe.z);
    ann.send('finder_role_skill', { monster_id: foe.id });
    await until(() => run.weak?.id === foe.id);
    const blow = async (by) => { const was = foe.hp; await w.srv.world.combatLoot.strike(by, foe, 100, false); return was - foe.hp; };
    assert.equal(w.srv.world.runs.weightOf(ann.id, foe), 1 + ROLE_SKILLS.dps.more);
    assert.equal(w.srv.world.runs.weightOf(bea.id, foe), 1);
    assert.equal(await blow(ann.session()), 115);
    assert.equal(await blow(run.champions[0]), 115);
    assert.equal(await blow(bea.session()), 100);
    w.skip(ROLE_SKILLS.dps.lasts);
    assert.equal(await blow(ann.session()), 100);
  } finally { await w.srv.close(); }
});

/** What World 1 told a hunter's screen of getting up. */
const hearsUp = (h) => h.ws.on('message', (raw) => { const m = JSON.parse(String(raw)); if (m.type === 'finder_up') h.up = m; });

test('a hunter who stands beside one who fell gets them up where they lie, once their screen says so', async () => {
  const { w, ann, bea, run } = await pair();
  try {
    run.champions.length = 0;
    hearsUp(bea);
    step(ann, 100); step(bea, 100);
    await until(() => bea.session().maxHp === 100);
    const { x, z } = ann.session();
    at(bea, x + 8, z);
    step(bea, 0);
    await until(() => bea.session().hp === 0);
    await new Promise((r) => setTimeout(r, 200));
    assert.equal(run.helping.size, 0, 'nobody is near enough');
    at(bea, x + 1, z);
    await until(() => ann.run.members.find((m) => m.id === bea.id).help);
    assert.equal(ann.run.members.find((m) => m.id === bea.id).help.by, 'Ann');
    bea.send('finder_stand');
    await new Promise((r) => setTimeout(r, 80));
    assert.equal(bea.session().hp, 0, 'nobody stands up by saying so');
    await until(() => bea.up, HELP_MS + 3000);
    assert.deepEqual([bea.up.by, bea.up.hp], ['Ann', 100 * HELP_HP]);
    assert.equal(bea.session().hp, 0);
    // A phone that was asleep answers late.
    w.skip(20_000);
    bea.send('finder_stand');
    await until(() => bea.session().hp === 40);
    step(bea, 40);
    await until(() => !ann.run.members.find((m) => m.id === bea.id).help && run.hunters.length === 2);
    assert.equal(bea.session().hp, 40);
  } finally { await w.srv.close(); }
});

test('with no hunter near, a champion goes and gets a hunter up; a screen of before is not asked for ever', async () => {
  const w = await start(['ann']);
  const [ann] = w.all;
  try {
    const run = await w.group(ann, ['tank']);
    hearsUp(ann);
    step(ann, 100);
    await until(() => ann.session().maxHp === 100);
    step(ann, 0);
    await until(() => ann.up, HELP_MS + 6000);
    assert.ok(run.champions.some((c) => c.name === ann.up.by));
    assert.equal(run.helping.size, 0);
    // Says nothing: the hunter gets up where the group rests, as ever.
    const s = ann.session();
    ann.send('move', { x: run.camp.x, y: s.y, z: run.camp.z, yaw: 0, move: 0, zone: 'cave', hp: 100, max_hp: 100 });
    await until(() => ann.session().hp === 100);
  } finally { await w.srv.close(); }
});
