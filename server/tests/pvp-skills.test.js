import assert from 'node:assert/strict';
import { test } from 'node:test';
import { encode } from '../protocol.js';
import { createPvpRuntime } from '../pvp.js';
import { ARENA_CENTRE as C } from '../../src/data/arenas.js';
import { ARENA_SKILLS, SHRINE_BURNS_MS, SHRINE_FIRST_MS, SHRINE_POWERS, SHRINE_REST_MS, SHRINE_WAKE_MS, STUN_SAFE_MS, arenaSkill } from '../../src/data/arenaSkills.js';
import { SKILLS } from '../../src/data/skills.js';
import { hello, open, startWorld, waitUntil } from './lib/helpers.js';
import { land } from './lib/strikes.js';

/** A match already begun in the Grand Coliseum: ann (and cal) against bea (and dan), who stand where they are put. */
function pit({ mode = '1v1', cls = {}, hp = 100, hall = 0.1 } = {}) {
  const w = { t: 100_000, frames: [] };
  const names = mode === '1v1' ? ['ann', 'bea'] : ['ann', 'bea', 'cal', 'dan'];
  w.world = {
    now: () => w.t, players: new Map(), dirty: new Set(),
    social: { parties: { partyOf: () => null }, onZone() {}, unwelcome: () => false },
    _send: (ws, type, data) => w.frames.push({ to: ws, type, t: w.t, ...structuredClone(data) }),
    sendSnapshot() {}, persistPose() {},
  };
  for (const id of names) {
    w.world.players.set(id, {
      id, ws: id, name: id[0].toUpperCase() + id.slice(1), authed: true, userId: `u-${id}`, zone: 'Oakhollow', x: 60, y: 3, z: 90, yaw: 0, hp, maxHp: hp,
      classId: cls[id] || 'warrior', skillsLearned: Object.fromEntries(Object.keys(SKILLS).map((k) => [k, true])),
    });
  }
  w.pvp = createPvpRuntime(w.world, { random: () => 0, arenaRandom: () => hall, shrineRandom: () => 0, countdownMs: 0, levelOf: () => 20 });
  w.p = (id) => w.world.players.get(id);
  for (const id of names) w.pvp.enqueue(w.p(id), mode);
  const offer = w.frames.find((f) => f.type === 'pvp_match_found').proposal_id;
  for (const id of names) w.pvp.confirm(w.p(id), offer, true);
  w.match = w.pvp.matches.values().next().value;
  w.foes = names.filter((id) => w.p(id).pvpTeam !== w.p('ann').pvpTeam);
  w.mate = names.find((id) => id !== 'ann' && w.p(id).pvpTeam === w.p('ann').pvpTeam);
  w.put = (id, x, z, yaw = 0) => Object.assign(w.p(id), { x: C.x + x, z: C.z + z, y: C.y, yaw });
  w.got = (type, to = 'ann') => w.frames.filter((f) => f.to === to && f.type === type);
  w.last = (type, to) => w.got(type, to).at(-1);
  w.cast = (id, skill, more = {}) => w.pvp.cast(w.p(id), { skill, yaw: w.p(id).yaw, ...more });
  /** Time passes as World 1 counts it, a tick at a time. */
  w.wait = (ms) => { for (let left = ms; left > 0; left -= 50) { w.t += Math.min(50, left); w.pvp.tick(); } };
  // As a screen counts it: told once, with the time it has left.
  w.on = (id, to = 'ann') => {
    const f = w.got('pvp_state', to).filter((x) => x.id === id).at(-1);
    return (f?.on || []).filter(([, ms]) => f.t + ms > w.t).map(([k]) => k);
  };
  // Out on the open sand, ann facing whoever is ahead of her.
  w.put('ann', 0, 12);
  w.put(w.foes[0], 0, 13.6, Math.PI);
  return w;
}

test('every skill a hunter can press has its place in the arena, and is told within World 1’s bounds', () => {
  const active = Object.values(SKILLS).filter((s) => s.kind !== 'passive').map((s) => s.id);
  assert.deepEqual(Object.keys(ARENA_SKILLS).sort(), active.sort());
  for (const id of active) {
    const a = arenaSkill(id);
    assert.ok(['front', 'around', 'shot', 'near', 'spot', 'zone', 'foe', 'self'].includes(a.on), id);
    if (a.on === 'front') assert.ok(a.reach > 0, `${id} has a reach`);
    if (['around', 'zone', 'spot'].includes(a.on)) assert.ok(a.radius > 0, `${id} has a radius`);
    if (a.on === 'zone') assert.ok(a.dur > 0 && a.every > 0, `${id} lasts`);
    if (a.on === 'shot') assert.ok(a.speed > 0 && a.hit > 0, `${id} flies`);
    assert.ok(a.hit <= 2.6, `${id} does not end a fight alone`);
    assert.ok(a.hit || a.self || a.stun || a.slow || a.mark || a.pet || a.move, `${id} does something`);
  }
  assert.equal(arenaSkill('fortify'), null, 'a talent is not a skill to press');
});

test('no class has much more to throw than another over a fight', () => {
  // The five best skills a class could take, by blows a second with everything that lasts counted in.
  const worth = (a) => {
    const ticks = a.on === 'zone' ? (a.dur * 1000) / a.every : 1;
    const low = a.low ? 1 + (a.low[1] - 1) * a.low[0] : 1;
    return ((a.hit * ticks * low + (a.burn?.[0] || 0) + (a.poison?.[0] || 0)) / a.cd) * 1000;
  };
  const sums = Object.fromEntries(['warrior', 'ranger', 'mage', 'paladin', 'rogue'].map((cls) => [cls,
    Object.values(SKILLS).filter((s) => s.classId === cls && s.kind !== 'passive' && !s.capstone).map((s) => worth(arenaSkill(s.id))).sort((x, y) => y - x).slice(0, 5).reduce((n, x) => n + x, 0)]));
  const all = Object.values(sums);
  assert.ok(Math.max(...all) < Math.min(...all) * 1.75, JSON.stringify(sums));
  // Nor is ground that burns or rains arrows as good as a win to whoever is caught on it.
  for (const s of Object.values(SKILLS)) {
    const a = s.kind !== 'passive' && !s.capstone && arenaSkill(s.id);
    if (a?.on === 'zone') assert.ok(a.hit / a.every * 1000 <= 0.9 && a.hit * Math.floor((a.dur * 1000) / a.every) <= 2.7 + 1e-9, s.id);
  }
});

test('a blow ahead strikes who stands ahead, once, and everybody in the match is told of it', () => {
  const w = pit();
  const before = w.p('bea').hp;
  w.cast('ann', 'whirlwind', { n: 7 });
  for (const to of ['ann', 'bea']) {
    const f = w.last('pvp_cast', to);
    assert.deepEqual([f.id, f.skill, f.n, f.cd], ['ann', 'whirlwind', 7, 7000]);
  }
  assert.ok(w.p('bea').hp < before);
  assert.equal(w.last('pvp_hit', 'bea').skill, 'whirlwind');
  const hp = w.p('bea').hp;
  w.wait(1000);
  assert.equal(w.cast('ann', 'whirlwind'), false, 'not again so soon');
  assert.deepEqual([w.last('pvp_cast_no').skill, w.last('pvp_cast_no').ready_in], ['whirlwind', 6000]);
  assert.equal(w.got('pvp_cast_no', 'bea').length, 0, 'only who pressed it hears of that');
  w.put('ann', 0, 12, Math.PI);
  w.cast('ann', 'execute');
  assert.equal(w.p('bea').hp, hp, 'nobody is struck behind the hunter’s back');
  w.wait(6200);
  w.put('ann', 0, 12, 0);
  w.cast('ann', 'whirlwind');
  assert.ok(w.p('bea').hp < hp);
  const row = w.match.fighters.get('ann');
  assert.deepEqual([row.casts, row.strikes], [3, 0], 'skills are counted apart from the weapon');
});

test('a skill is refused to whoever has not got it, is down, or has nobody to throw it at', () => {
  const w = pit({ cls: { ann: 'mage' } });
  const no = (skill, words, more) => { assert.equal(w.cast('ann', skill, more), false, skill); assert.match(w.last('pvp_cast_no').message, words); w.wait(800); };
  no('whirlwind', /not learned/);
  no('nonsense', /not learned/);
  no('fireball', /No opponent/, { target_id: 'cal' });
  w.put('bea', 7, 10);
  w.put('ann', 7, 2, 0);
  no('fireball', /in the way/, { target_id: 'bea' });
  Object.assign(w.p('ann'), { skillsLearned: {} });
  w.put('ann', 0, 12);
  w.put('bea', 0, 16);
  no('meteor', /not learned/);
  assert.equal(w.cast('ann', 'fireball', { target_id: 'bea' }), true, 'a first skill is any hunter’s of the class');
  assert.throws(() => w.pvp.cast({ id: 'x' }, { skill: 'fireball' }), /not in a match/);
});

test('a shot lands when it gets there: it can be rolled under, or left behind a column', () => {
  const w = pit({ cls: { ann: 'ranger' } });
  w.put('ann', 0, 6);
  w.put('bea', 0, 16);
  w.cast('ann', 'aimedshot', { target_id: 'bea' });
  assert.equal(w.got('pvp_hit').length, 0, 'still on its way');
  w.wait(600);
  assert.equal(w.got('pvp_hit').length, 1);
  assert.ok(w.p('bea').hp < 100);
  w.wait(5000);
  const hp = w.p('bea').hp;
  w.cast('ann', 'aimedshot', { target_id: 'bea' });
  w.wait(300);
  w.pvp.roll(w.p('bea'));
  w.wait(400);
  assert.equal(w.last('pvp_hit').evaded, true);
  assert.equal(w.p('bea').hp, hp);
  w.wait(5000);
  w.put('ann', 7, 2);
  w.put('bea', 11, 13);
  w.cast('ann', 'aimedshot', { target_id: 'bea' });
  w.put('bea', 7, 14);
  w.wait(700);
  assert.equal(w.last('pvp_hit').blocked, true);
  assert.equal(w.p('bea').hp, hp);
});

test('a stun holds a hunter where they are, never for long, and not again at once', () => {
  const w = pit({ cls: { bea: 'paladin' } });
  w.cast('ann', 'shieldbash');
  assert.deepEqual(w.on('bea'), ['stun']);
  assert.throws(() => w.pvp.attack(w.p('bea'), 'ann'), /stunned/);
  assert.throws(() => w.pvp.roll(w.p('bea')));
  assert.equal(w.cast('bea', 'layhands'), false);
  assert.match(w.last('pvp_cast_no', 'bea').message, /stunned/);
  w.t += 400;
  const pose = { x: C.x, y: C.y, z: C.z + 15 };
  assert.equal(w.pvp.step(w.p('bea'), pose), null);
  assert.equal(pose.z, w.p('bea').z, 'and does not walk');
  w.wait(700);
  assert.deepEqual(w.pvp.step(w.p('bea'), { x: C.x, y: C.y, z: C.z + 14 }), null);
  w.cast('ann', 'warcry');
  assert.ok(!w.on('bea').includes('stun'), 'steady for a while after one');
  assert.ok(w.on('ann').includes('might'));
  w.wait(STUN_SAFE_MS + 2500);
  w.cast('ann', 'shieldbash');
  assert.ok(w.on('bea').includes('stun'));
});

test('wards, might, marks, iron and thorns all have their say in a blow', () => {
  const blow = (prepare) => {
    const w = pit({ cls: { bea: 'paladin' } });
    prepare?.(w);
    w.wait(800);
    const hp = w.p('bea').hp;
    w.cast('ann', 'whirlwind');
    return [hp - w.p('bea').hp, w];
  };
  const [plain] = blow();
  const [warded] = blow((w) => w.cast('bea', 'guardianoflight'));
  const [mighty] = blow((w) => w.cast('ann', 'avatarofrage'));
  assert.ok(warded <= Math.ceil(plain * 0.5) && mighty > plain * 1.25, `${warded} < ${plain} < ${mighty}`);
  const [, thorny] = blow((w) => w.cast('bea', 'retribution'));
  assert.ok(thorny.p('ann').hp < 100);
  assert.equal(thorny.got('pvp_hit').at(-1).thorns, true);
  const w = pit();
  w.cast('bea', 'ironcitadel');
  for (const left of [2, 1, 0]) {
    w.wait(700);
    const hp = w.p('bea').hp;
    land(w, w.p('ann'), 'bea');
    assert.equal(hp - w.p('bea').hp, 1);
    assert.equal(w.on('bea').includes('iron'), left > 0);
  }
});

test('no one blow of a skill fells a hunter who is whole, whatever stands behind it', () => {
  const w = pit({ hp: 20, cls: { ann: 'ranger' } });
  w.match.states.set('ann', new Map([['might', { until: w.t + 60_000, v: 0.3 }]]));
  w.match.states.set('bea', new Map([['mark', { until: w.t + 60_000, v: 0.25 }]]));
  w.cast('ann', 'heartseeker', { target_id: 'bea' });
  w.wait(1200);
  assert.equal(w.p('bea').hp, 8, 'three fifths of their health, and no more');
});

test('burns and poison go on by themselves, count for whoever left them, and can finish somebody', () => {
  const w = pit({ cls: { ann: 'mage' }, hp: 100 });
  w.cast('ann', 'flamewave');
  const first = w.p('bea').hp;
  w.wait(4200);
  const burns = w.got('pvp_hit').filter((f) => f.dot === 'burn');
  assert.ok(burns.length >= 2 && burns.length <= 4, 'once a second, but for a second that came to less than one health');
  assert.ok(w.p('bea').hp < first && burns.every((f) => f.attacker === 'ann' && f.damage > 0));
  // The small parts of it add up to what the skill says, and are not each rounded up to a whole one.
  const wave = arenaSkill('flamewave');
  const due = ((100 - first) / wave.hit) * wave.burn[0];
  assert.ok(Math.abs(burns.reduce((n, f) => n + f.damage, 0) - due) <= 1, `${burns.map((f) => f.damage)} for ${due.toFixed(1)}`);
  w.wait(5000);
  w.cast('ann', 'flamewave');
  w.p('bea').hp = 1;
  w.wait(4200);
  assert.equal(w.last('pvp_result').winner, w.p('ann').pvpTeam);
  assert.equal(w.last('pvp_result').fighters.find((f) => f.id === 'ann').kills, 1);
});

test('ground a skill leaves works for as long as it lasts, on the ground where it lies', () => {
  const w = pit({ cls: { ann: 'mage' } });
  w.put('ann', 0, 8);
  w.put('bea', 0, 16);
  w.cast('ann', 'blizzard', { at: [C.x, C.z + 16] });
  assert.deepEqual(w.last('pvp_cast', 'bea').at.map(Math.round), [Math.round(C.x), Math.round(C.z + 16)]);
  w.wait(1500);
  const hits = w.got('pvp_hit').length;
  assert.ok(hits >= 1 && w.on('bea').includes('slow'));
  w.put('bea', 8, 13);
  w.wait(4000);
  assert.equal(w.got('pvp_hit').length, hits, 'walked out of it');
  w.wait(9000);
  w.cast('ann', 'blizzard', { at: [C.x + 400, C.z] });
  const [x] = w.last('pvp_cast').at;
  assert.ok(x - w.p('ann').x < 14, 'and never thrown farther than it carries');
});

test('a hidden hunter cannot be struck from afar, strikes harder out of it, and is seen after', () => {
  const w = pit({ cls: { ann: 'rogue', bea: 'mage' } });
  const open_ = pit({ cls: { ann: 'rogue' } });
  open_.cast('ann', 'ambush');
  w.cast('ann', 'stealth');
  assert.deepEqual(w.on('ann', 'bea'), ['hide']);
  w.put('ann', 0, 6);
  assert.equal(w.cast('bea', 'fireball', { target_id: 'ann' }), false);
  assert.throws(() => w.pvp.attack(w.p('bea'), 'ann'), /closer|see/);
  w.wait(900);
  w.put('ann', 0, 12);
  w.cast('ann', 'ambush');
  assert.ok(100 - w.p('bea').hp > (100 - open_.p('bea').hp) * 1.6);
  assert.deepEqual(w.on('ann', 'bea'), []);
  w.wait(14_000);
  w.cast('bea', 'spark', { target_id: 'ann' });
  w.wait(300);
  assert.equal(w.cast('ann', 'stealth'), false, 'not with a blow still ringing');
  assert.match(w.last('pvp_cast_no').message, /Too close/);
});

test('mending is counted in blows, reaches a teammate, and stops when sudden death begins', () => {
  const w = pit({ mode: '2v2', cls: { ann: 'paladin', bea: 'paladin', cal: 'paladin', dan: 'paladin' } });
  w.put(w.mate, 2, 12);
  w.p(w.mate).hp = 40;
  w.p('ann').hp = 40;
  w.cast('ann', 'layhands', { ally_id: w.mate });
  assert.ok(w.p(w.mate).hp > 45 && w.p('ann').hp === 40);
  assert.equal(w.last('pvp_mend').target, w.mate);
  assert.equal(w.match.fighters.get('ann').healed, w.p(w.mate).hp - 40);
  w.wait(1000);
  w.cast('ann', 'holynova');
  assert.ok(w.p('ann').hp > 40);
  w.match.suddenN = 1;
  w.wait(9000);
  const hp = w.p('ann').hp;
  w.cast('ann', 'layhands');
  assert.equal(w.p('ann').hp, hp);
});

test('a companion bites as often as World 1 lets it, near its hunter, while it is out', () => {
  const w = pit({ cls: { ann: 'ranger' } });
  assert.equal(w.pvp.pet(w.p('ann'), { target_id: 'bea' }), false, 'none has been called');
  w.cast('ann', 'callwolf');
  assert.equal(w.pvp.pet(w.p('ann'), { target_id: 'bea' }), true);
  assert.equal(w.pvp.pet(w.p('ann'), { target_id: 'bea' }), false);
  w.wait(600);
  assert.equal(w.pvp.pet(w.p('ann'), { target_id: 'bea', big: true }), true);
  assert.ok(w.on('bea').includes('stun'));
  w.wait(600);
  w.put('bea', 0, -8);
  assert.equal(w.pvp.pet(w.p('ann'), { target_id: 'bea' }), false, 'too far off');
  w.put('bea', 0, 13);
  w.wait(30_000);
  assert.equal(w.pvp.pet(w.p('ann'), { target_id: 'bea' }), false, 'gone home');
});

test('chain lightning goes from one to the next only as far as it jumps', () => {
  const w = pit({ mode: '2v2', cls: { ann: 'mage' } });
  const [near, next] = w.foes;
  w.put(w.mate, 0, 16);
  w.put('ann', -6, 13);
  w.put(near, -3, 13);
  w.put(next, 1, 13);
  w.cast('ann', 'chainlightning', { target_id: near });
  assert.deepEqual(w.last('pvp_cast').targets, [near, next]);
  w.wait(20_000);
  w.put(next, 4, 13);
  w.cast('ann', 'chainlightning', { target_id: near });
  assert.deepEqual(w.last('pvp_cast').targets, [near], 'the other is too far from the first, though the mage could reach them');
});

test('a blink is taken whole, and one time only; nobody else covers such ground', () => {
  const w = pit({ cls: { ann: 'mage' } });
  // What World 1 lets a hunter on foot do in one word of where they are, and what their screen said.
  const go = (x, z, onFoot) => {
    const s = w.p('ann');
    const told = { x: C.x + x, y: C.y, z: C.z + z };
    const pose = { ...told, x: s.x + (told.x - s.x) * onFoot, z: s.z + (told.z - s.z) * onFoot };
    const no = w.pvp.step(s, pose, told);
    if (!no) Object.assign(s, pose);
    return no;
  };
  w.put('ann', -3, 12);
  w.put('bea', 6, 12);
  assert.equal(go(3, 12, 0.3), null);
  assert.ok(Math.abs(w.p('ann').x - C.x + 1.2) < 0.01, 'on foot, only as far as feet go');
  w.put('ann', -3, 12);
  w.cast('ann', 'blink');
  assert.equal(go(3, 12, 0.3), null);
  assert.ok(Math.abs(w.p('ann').x - C.x - 3) < 0.01, 'all of the blink');
  assert.equal(go(-3, 12, 0.3), null);
  assert.ok(w.p('ann').x - C.x > 1, 'the next step is a step');
  w.wait(12_000);
  w.put('ann', -8, 12);
  w.cast('ann', 'blink');
  go(6, 12, 0.1);
  assert.ok(w.p('ann').x - C.x < -6, 'no further than a blink goes');
});

test('a sky full of meteors comes down in turn, and nobody is struck twice by it', () => {
  const w = pit({ cls: { ann: 'mage' } });
  const at = [w.p('bea').x, w.p('bea').z];
  w.cast('ann', 'cataclysm', { target_id: 'bea', at });
  assert.equal(w.got('pvp_hit').length, 0, 'it has yet to fall');
  w.wait(3000);
  assert.equal(w.got('pvp_hit').filter((f) => f.skill === 'cataclysm' && f.damage > 0).length, 1);
});

test('what an elemental strikes with all round it, it strikes each of them with', () => {
  const w = pit({ mode: '2v2', cls: { ann: 'mage' } });
  w.put(w.foes[1], 1.6, 13.4, Math.PI);
  w.cast('ann', 'summonelemental');
  w.wait(1500);
  assert.ok(w.pvp.pet(w.p('ann'), { target_id: w.foes[0] }));
  assert.ok(w.pvp.pet(w.p('ann'), { target_id: w.foes[1] }), 'the other, in the same moment');
  assert.equal(w.pvp.pet(w.p('ann'), { target_id: w.foes[0] }), false, 'not the first again so soon');
});

test('one shrine wakes at a time, in sight of all, and whoever reaches it first has its power', () => {
  const w = pit();
  const [east, west] = w.match.arena.shrines;
  assert.deepEqual([east.x, west.x, east.z, west.z], [-west.x, -east.x, 0, 0]);
  w.wait(SHRINE_FIRST_MS - 100);
  assert.equal(w.got('pvp_shrine').length, 0);
  w.wait(200);
  assert.deepEqual([w.last('pvp_shrine', 'bea').state, w.last('pvp_shrine').at], ['wake', 0]);
  w.put('ann', east.x, 0.5);
  w.wait(1000);
  assert.equal(w.match.fighters.get('ann').shrines, 0, 'nothing to take until it burns');
  w.put('bea', east.x + 0.4, 0);
  w.wait(SHRINE_WAKE_MS);
  const taken = w.last('pvp_shrine');
  assert.deepEqual([taken.state, taken.by, taken.power], ['taken', 'bea', 'might'], 'the nearer of the two');
  assert.deepEqual([w.match.fighters.get('bea').shrines, w.on('bea')], [1, ['might']]);
  w.wait(SHRINE_REST_MS);
  assert.deepEqual([w.last('pvp_shrine').state, w.last('pvp_shrine').at], ['wake', 1], 'the next is on the other side');
  assert.notEqual(w.last('pvp_shrine').power, 'might');
  w.wait(SHRINE_WAKE_MS + SHRINE_BURNS_MS + 200);
  assert.equal(w.last('pvp_shrine').state, 'cold', 'left alone it goes out');
  w.wait(200_000);
  assert.equal(w.last('pvp_shrine').state, 'out', 'and sudden death ends it');
});

test('each shrine does what it says', () => {
  const under = (power, run) => {
    const w = pit();
    w.pvp.matches.values().next().value.shrine.state = 'lit';
    Object.assign(w.match.shrine, { power, until: w.t + 9999, side: 0 });
    w.put('ann', w.match.arena.shrines[0].x, 0);
    w.wait(50);
    assert.equal(w.last('pvp_shrine').state, 'taken');
    w.put('ann', 0, 12);
    return run(w);
  };
  const hit = (w) => { const hp = w.p('bea').hp; w.cast('ann', 'whirlwind'); return hp - w.p('bea').hp; };
  const plain = hit(pit());
  assert.ok(under('might', hit) > plain * 1.2);
  under('ward', (w) => { w.cast('bea', 'whirlwind'); assert.ok(100 - w.p('ann').hp < plain * 0.75); });
  under('haste', (w) => { w.cast('ann', 'whirlwind'); assert.equal(w.last('pvp_cast').cd, 4900); });
  under('mend', (w) => { w.p('ann').hp = 40; w.wait(7000); assert.ok(w.p('ann').hp >= 62 && w.p('ann').hp <= 66, String(w.p('ann').hp)); });
  assert.deepEqual(Object.keys(SHRINE_POWERS).sort(), ['haste', 'mend', 'might', 'ward']);
});

test('over real connections: a skill cast by one is told to the other, and its blow counted by World 1', async () => {
  const srv = await startWorld({ combatRandom: () => 0, pvpCountdownMs: 0 });
  const sockets = [];
  try {
    const join = async (who) => {
      const ws = await open(srv.url);
      sockets.push(ws);
      const frames = [];
      ws.on('message', (raw) => frames.push(JSON.parse(String(raw))));
      const { you } = await hello(ws, who, { name: who });
      ws.send(encode('gear_report', { cls: who === 'ann' ? 'mage' : 'warrior', tal: [] }));
      return { ws, frames, id: you.id, send: (type, data) => ws.send(encode(type, data)), got: (type) => frames.filter((f) => f.type === type) };
    };
    const a = await join('ann');
    const b = await join('bea');
    await waitUntil(() => srv.world.players.get(a.id).liveVisual?.cls === 'mage');
    for (const p of [a, b]) p.send('pvp_queue', { mode: '1v1' });
    await waitUntil(() => a.got('pvp_match_found').length && b.got('pvp_match_found').length);
    for (const p of [a, b]) p.send('pvp_confirm', { proposal_id: p.got('pvp_match_found')[0].proposal_id, accept: true });
    await waitUntil(() => a.got('pvp_match_start').length && b.got('pvp_match_start').length);
    assert.equal(a.got('pvp_match_start')[0].skills, true);
    Object.assign(srv.world.players.get(a.id), { x: C.x, z: C.z + 8 });
    Object.assign(srv.world.players.get(b.id), { x: C.x, z: C.z + 14 });
    a.send('pvp_cast', { skill: 'fireball', target_id: b.id, yaw: 0, n: 3 });
    await waitUntil(() => b.got('pvp_hit').length);
    assert.deepEqual([b.got('pvp_cast')[0].skill, b.got('pvp_cast')[0].id, b.got('pvp_cast')[0].targets], ['fireball', a.id, [b.id]]);
    assert.equal(b.got('pvp_hit')[0].hp, srv.world.players.get(b.id).hp);
    assert.ok(b.got('pvp_hit')[0].damage > 0);
    a.send('pvp_cast', { skill: 'fireball', target_id: b.id });
    await waitUntil(() => a.got('pvp_cast_no').length);
    a.send('heal_target', { target_id: b.id, amount: 50 });
    await waitUntil(() => a.got('pvp_cast_no').length);
    assert.equal(b.got('healed').length, 0, 'a heal told by a screen does nothing here');
  } finally {
    for (const ws of sockets) ws.terminate();
    await srv.close();
  }
});
