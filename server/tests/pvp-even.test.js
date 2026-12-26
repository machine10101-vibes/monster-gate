import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createPvpRuntime } from '../pvp.js';
import { ARENA_CENTRE as C } from '../../src/data/arenas.js';
import { EVEN_HEALTH, EVEN_LEVEL, levelOfSkill, maySkill, skillCap } from '../../src/data/evenFooting.js';
import { arenaSkill } from '../../src/data/arenaSkills.js';
import { CHAMPIONS } from '../../src/data/champions.js';
import { SKILLS } from '../../src/data/skills.js';
import { xpForLevel } from '../../src/data/gathering.js';
import { evenMeasure, makeChampion } from '../pvpChampions.js';
import { hello, once, open, startWorld, waitUntil } from './lib/helpers.js';
import { encode } from '../protocol.js';
import { land } from './lib/strikes.js';

/** A match on even footing: levels and gear set aside for as long as it lasts, and nothing of the hunter's own changed by it. */
const STATS = ['strength', 'agility', 'stamina', 'attack', 'defense', 'spirit'];
function hall(sheets) {
  const w = { t: 100_000, frames: [] };
  w.world = {
    now: () => w.t, players: new Map(), dirty: new Set(), social: { parties: { partyOf: () => null }, onZone() {}, unwelcome: () => false },
    _send: (ws, type, data) => w.frames.push({ to: ws, type, ...structuredClone(data) }), sendSnapshot() {}, persistPose() {}, persist: { saveCharacter: async () => {} },
  };
  for (const [id, { level, hp, ...more }] of Object.entries(sheets)) w.world.players.set(id, {
    id, ws: id, name: id, authed: true, userId: `u-${id}`, charId: `c-${id}`, zone: 'Oakhollow', x: 60, y: 3, z: 90, yaw: 0, hp, maxHp: hp, classId: 'warrior', level, skillsLearned: {},
    ...Object.fromEntries(STATS.map((s) => [`${s}Xp`, xpForLevel(level, s)])), ...more,
  });
  w.pvp = createPvpRuntime(w.world, { random: () => 0, arenaRandom: () => 0, countdownMs: 0, levelOf: (p) => p.level });
  w.p = (id) => w.world.players.get(id);
  w.last = (id, type) => w.frames.filter((f) => f.to === id && f.type === type).at(-1);
  w.duel = (a, b, even = true) => {
    w.pvp.calls.challenge(w.p(a), b, { even });
    w.pvp.calls.answer(w.p(b), w.last(b, 'pvp_challenged').id, true);
    Object.assign(w.p(a), { x: C.x + 1, z: C.z + 14 });
    Object.assign(w.p(b), { x: C.x - 1, z: C.z + 14 });
    w.t += 1000;
  };
  w.blow = (a, b) => { w.t += 1000; const was = w.p(b).hp; land(w, w.p(a), b); return was - w.p(b).hp; };
  return w;
}
const young = { level: 20, hp: 210, combatWeapon: null };
const old = { level: 80, hp: 900, combatWeapon: 'goldenmace', combatArmor: {} };

test('on even footing a hunter of level 20 and one of level 80 have the same health and hit as hard as each other', () => {
  const w = hall({ ann: young, bea: old });
  w.duel('ann', 'bea');
  for (const id of ['ann', 'bea']) {
    const start = w.last(id, 'pvp_match_start');
    assert.equal(start.even, true);
    assert.equal(start.friendly, true);
    assert.equal(start.skill_cap, 20, 'skills are taken up to the younger hunter\'s level');
    assert.equal(start.max_hp, EVEN_HEALTH);
    assert.deepEqual(start.fighters.map((f) => [f.hp, f.max_hp]), [[EVEN_HEALTH, EVEN_HEALTH], [EVEN_HEALTH, EVEN_HEALTH]]);
  }
  const [up, down] = [w.blow('ann', 'bea'), w.blow('bea', 'ann')];
  assert.ok(up > 0);
  assert.equal(up, down);
});

test('with their own strength the same two are nothing like even', () => {
  const w = hall({ ann: young, bea: old });
  w.duel('ann', 'bea', false);
  assert.equal(w.last('ann', 'pvp_match_start').even, undefined);
  assert.equal(w.p('ann').maxHp, 210);
  const [up, down] = [w.blow('ann', 'bea') / 900, w.blow('bea', 'ann') / 210];
  assert.ok(down > up * 1.5, `${down} against ${up}`);
});

test('a hunter goes home with their own health, however the match ends', () => {
  const w = hall({ ann: { ...young, hp: 210 }, bea: old });
  w.p('ann').hp = 120;
  w.duel('ann', 'bea');
  assert.equal(w.p('ann').maxHp, EVEN_HEALTH);
  w.pvp.leave(w.p('ann'));
  assert.deepEqual([w.p('ann').hp, w.p('ann').maxHp, w.p('ann').pvpOwnMax], [120, 210, null]);
  assert.deepEqual([w.last('ann', 'pvp_match_end').hp, w.last('ann', 'pvp_match_end').max_hp], [120, 210]);
  w.pvp.leave(w.p('bea'));
  assert.deepEqual([w.p('bea').hp, w.p('bea').maxHp], [900, 900]);
});

test('a rematch is on the same terms, and both have their own health after it', () => {
  const w = hall({ ann: young, bea: old });
  w.duel('ann', 'bea');
  w.p('bea').hp = 1;
  w.blow('ann', 'bea');
  assert.equal(w.last('ann', 'pvp_result').winner, 0);
  w.pvp.again(w.p('ann'));
  w.pvp.again(w.p('bea'));
  assert.equal(w.last('bea', 'pvp_match_start').even, true);
  assert.deepEqual([w.p('ann').maxHp, w.p('ann').pvpOwnMax, w.p('bea').pvpOwnMax], [EVEN_HEALTH, 210, 900]);
  w.pvp.leave(w.p('ann'));
  w.pvp.leave(w.p('bea'));
  assert.deepEqual([w.p('ann').maxHp, w.p('bea').maxHp], [210, 900]);
});

test('a lost connection leaves the hunter with their own health, and they are back on even ground when they return', () => {
  const w = hall({ ann: young, bea: old });
  w.duel('ann', 'bea');
  const was = w.p('ann');
  w.pvp.disconnect(was);
  assert.deepEqual([was.maxHp, was.hp, was.pvpOwnMax], [210, 210, null]);
  w.world.players.delete('ann');
  const back = { ...was, maxHp: 20, ws: 'ann' };
  w.world.players.set('ann', back);
  assert.ok(w.pvp.rejoin(back));
  assert.deepEqual([back.maxHp, back.pvpOwnMax], [EVEN_HEALTH, 210]);
  w.pvp.leave(back);
  assert.equal(back.maxHp, 210);
});

test('nobody brings a skill the younger hunter could not have learned', () => {
  const w = hall({ ann: young, bea: { ...old, skillsLearned: { cleave: true, titansguard: true, shieldslam: true } } });
  w.duel('ann', 'bea');
  const cast = (skill) => { w.t += 1500; w.frames.length = 0; w.pvp.cast(w.p('bea'), { skill, yaw: -Math.PI / 2 }); return w.last('bea', 'pvp_cast_no')?.message || 'cast'; };
  assert.match(cast('cleave'), /above level 20. This one is level 22/);
  assert.match(cast('titansguard'), /above level 20/);
  assert.equal(cast('shieldslam'), 'cast', 'level 19 is within reach of them both');
  const free = hall({ ann: young, bea: { ...old, skillsLearned: { cleave: true } } });
  free.duel('ann', 'bea', false);
  free.pvp.cast(free.p('bea'), { skill: 'cleave', yaw: 0 });
  assert.equal(free.last('bea', 'pvp_cast_no'), undefined, 'with their own strength everybody brings all they have');
});

test('skill levels: the great skills count as level 30, and a match with no hunters in it has no ceiling', () => {
  assert.equal(levelOfSkill(arenaSkill('titansguard')), 30);
  assert.equal(skillCap([45, 23, 80]), 23);
  assert.equal(skillCap([]), null);
  assert.ok(maySkill(arenaSkill('titansguard'), null));
  // A champion sent out against a hunter of level 20 keeps to it.
  for (const spec of CHAMPIONS) {
    const c = makeChampion(spec, evenMeasure(), 'hard', 1, 20);
    assert.ok(c.kit.length >= 3, `${spec.name} has ${c.kit.length} skills left`);
    for (const a of c.kit) assert.ok(levelOfSkill(a) <= 20, `${spec.name} brings ${a.id}`);
  }
  assert.ok(Object.keys(SKILLS).length);
  assert.equal(evenMeasure().hp, EVEN_HEALTH);
  assert.equal(evenMeasure().stats.strength, EVEN_LEVEL);
});

test('two hunters who challenge each other on different terms are told so, and nothing begins', () => {
  const w = hall({ ann: young, bea: old });
  w.pvp.calls.challenge(w.p('ann'), 'bea', { even: true });
  assert.equal(w.last('bea', 'pvp_challenged').even, true);
  assert.throws(() => w.pvp.calls.challenge(w.p('bea'), 'ann'), /on even footing. Answer that first/);
  w.t += 3000;
  w.pvp.calls.challenge(w.p('bea'), 'ann', { even: true });
  assert.equal(w.last('ann', 'pvp_match_start').even, true);
});

test('over the wire: World 1 keeps its own count of health for as long as the match lasts', async (t) => {
  const { url, world, close } = await startWorld({ monsters: [], pvpCountdownMs: 0 });
  t.after(close);
  const [a, b] = [await open(url), await open(url)];
  t.after(() => { a.close(); b.close(); });
  const ann = await hello(a, 'ann', { name: 'Ann' });
  await hello(b, 'bea', { name: 'Bea' });
  const sa = world.players.get(ann.you.id);
  a.send(encode('move', { x: sa.x, y: sa.y, z: sa.z, yaw: 0, hp: 180, max_hp: 180 }));
  await waitUntil(() => sa.maxHp === 180 && sa.hp === 180);
  const asked = once(b, 'pvp_challenged');
  a.send(encode('pvp_challenge', { target_id: 'bea', even: true }));
  const begins = once(a, 'pvp_match_start');
  const { id, even } = await asked;
  assert.equal(even, true);
  b.send(encode('pvp_challenge_answer', { id, accept: true }));
  const start = await begins;
  assert.equal(start.max_hp, EVEN_HEALTH);
  a.send(encode('move', { x: start.pose.x, y: start.pose.y, z: start.pose.z, yaw: 1, hp: 9999, max_hp: 9999 }));
  await waitUntil(() => Math.abs(sa.yaw - 1) < 0.01);
  assert.deepEqual([sa.hp, sa.maxHp], [EVEN_HEALTH, EVEN_HEALTH]);
  const ends = once(a, 'pvp_match_end');
  a.send(encode('pvp_leave', {}));
  const end = await ends;
  assert.deepEqual([end.hp, end.max_hp], [180, 180]);
});
