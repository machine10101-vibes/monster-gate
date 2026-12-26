import test from 'node:test';
import assert from 'node:assert/strict';
import { createPvpRuntime } from '../pvp.js';
import { ARENAS, ARENA_CENTRE as C } from '../../src/data/arenas.js';
import { GUARD, OPENING, WEAPON_WAYS, fromFront, gapOf, landsIn, nextStep, weaponWay } from '../../src/data/arenaBlows.js';
import { GEAR, gearById } from '../../src/data/catalog.js';
import { xpForLevel } from '../../src/data/gathering.js';
import { normalizePvpLog } from '../../src/data/pvpLog.js';
import { SKILLS } from '../../src/data/skills.js';

/** Which piece of each kind the hunters of these tests hold: the first a hunter of level 99 may. */
const gear = Object.values(GEAR || {});
const armed = (wtype) => gear.find((x) => x.wtype === wtype)?.id;

/** `arena`: which of the five coliseums it is in, so that no test hangs on which one is drawn. */
function pit({ arms = {}, hp = 400, mode = '1v1', names = ['ann', 'bea'], arena = 0 } = {}) {
  const w = { t: 1_800_000_000_000, frames: [], luck: 0 };
  w.world = {
    now: () => w.t, random: () => w.luck, players: new Map(), dirty: new Set(),
    social: { parties: { partyOf: () => null }, onZone() {}, unwelcome: () => false },
    _send: (ws, type, data) => { if (ws) w.frames.push({ to: ws, type, t: w.t, ...structuredClone(data) }); }, sendSnapshot() {}, persistPose() {}, persist: { saveCharacter: async () => {} },
  };
  for (const id of names) w.world.players.set(id, {
    id, ws: id, name: id, authed: true, userId: `u-${id}`, charId: `c-${id}`, zone: 'Oakhollow', x: 60, y: 3, z: 90, yaw: 0, hp, maxHp: hp, classId: 'warrior', interest: new Map(), combatWeapon: arms[id] || null,
    pvpRating: 1000, pvpWins: 0, pvpLosses: 0, pvpLog: normalizePvpLog(null), skillsLearned: Object.fromEntries(Object.keys(SKILLS).map((k) => [k, true])),
    ...Object.fromEntries(['strength', 'agility', 'stamina', 'attack', 'defense', 'spirit'].map((s) => [`${s}Xp`, xpForLevel(99, s)])),
  });
  w.pvp = createPvpRuntime(w.world, { random: () => w.luck, arenaRandom: () => (arena + 0.5) / ARENAS.length, countdownMs: 0, levelOf: () => 30 });
  w.p = (id) => w.world.players.get(id);
  for (const id of names) w.pvp.enqueue(w.p(id), mode);
  for (const id of names) w.pvp.confirm(w.p(id), w.frames.findLast((f) => f.to === id && f.type === 'pvp_match_found').proposal_id, true);
  w.match = [...w.pvp.matches.values()][0];
  w.put = (id, x, z, yaw = 0) => Object.assign(w.p(id), { x: C.x + x, z: C.z + z, yaw });
  // Face to face, two metres apart, in the open.
  w.put('ann', 1, 14, -Math.PI / 2);
  w.put('bea', -1, 14, Math.PI / 2);
  w.wait = (ms) => { for (let left = ms; left > 0; left -= 33) { w.t += Math.min(33, left); w.pvp.tick(); } };
  w.got = (type, to = 'ann') => w.frames.filter((f) => f.type === type && f.to === to);
  w.last = (type, to = 'ann') => w.got(type, to).at(-1);
  w.guard = (id, on = true, held = false) => w.pvp.block(w.p(id), on, w.p(id).yaw, held);
  w.stats = (id) => w.match.fighters.get(id);
  w.on = (id) => [...(w.match.states.get(id)?.keys() || [])];
  /** So many strikes in a row, each as soon as the weapon is ready. Returns what World 1 told of each. */
  w.chain = (by, to, n = 3) => Array.from({ length: n }, () => {
    const before = w.got('pvp_hit').length;
    const way = weaponWay(gearById(w.p(by).combatWeapon) || null);
    w.pvp.attack(w.p(by), to);
    const step = w.match.chains.get(by).step;
    w.wait(gapOf(way, step));
    return w.got('pvp_hit').slice(before).find((f) => f.attacker === by && !f.dot);
  });
  return w;
}

test('a strike lands when the blade does, and not when it is asked for', () => {
  const w = pit();
  w.pvp.attack(w.p('ann'), 'bea');
  assert.equal(w.got('pvp_hit').length, 0);
  w.wait(99);
  assert.equal(w.p('bea').hp, 400, 'it is still on its way');
  w.wait(99);
  const hit = w.last('pvp_hit');
  assert.ok(hit.damage > 0);
  assert.equal(w.p('bea').hp, 400 - hit.damage);
  assert.equal(hit.step, 0);
});

test('three strikes in a row end in the finisher: slower, harder, told of beforehand, and never a miss', () => {
  const w = pit();
  w.luck = 0.999;
  const missed = w.chain('ann', 'bea', 2);
  assert.deepEqual(missed.map((h) => h.damage), [0, 0], 'the plain ones may miss');
  assert.equal(w.got('pvp_wind', 'bea').length, 0);
  w.pvp.attack(w.p('ann'), 'bea');
  const wind = w.last('pvp_wind', 'bea');
  assert.deepEqual([wind.id, wind.target, wind.ms], ['ann', 'bea', WEAPON_WAYS.onesword.lands[2]]);
  w.wait(500);
  const end = w.last('pvp_hit');
  assert.ok(end.finish && end.damage > 0 && end.step === 2, JSON.stringify(end));
  w.luck = 0;
  w.wait(600);
  const [first] = w.chain('ann', 'bea', 1);
  assert.equal(first.step, 0, 'and it begins again');
  assert.ok(end.damage > first.damage * 1.5);
  // A pause as long as a breath, and the count is lost.
  w.chain('ann', 'bea', 1);
  w.wait(1000);
  assert.equal(w.chain('ann', 'bea', 1)[0].step, 0);
});

test('a weapon is ready again when its own kind is, and reaches as far', () => {
  const dagger = pit({ arms: { ann: armed('dagger') } });
  const hammer = pit({ arms: { ann: armed('twohammer') } });
  for (const [w, kind] of [[dagger, 'dagger'], [hammer, 'twohammer']]) {
    const way = WEAPON_WAYS[kind];
    w.pvp.attack(w.p('ann'), 'bea');
    w.wait(way.gaps[0] - 100);
    assert.throws(() => w.pvp.attack(w.p('ann'), 'bea'), (e) => e.code === 'pvp_cooldown', kind);
    w.wait(100);
    w.pvp.attack(w.p('ann'), 'bea');
  }
  const spear = pit({ arms: { ann: armed('spear') } });
  const sword = pit();
  for (const w of [spear, sword]) { w.put('ann', 3, 14, -Math.PI / 2); w.put('bea', -2.4, 14, Math.PI / 2); }
  assert.throws(() => sword.pvp.attack(sword.p('ann'), 'bea'), (e) => e.code === 'pvp_range');
  assert.ok(spear.chain('ann', 'bea', 1)[0].damage > 0);
});

test('what each kind of finisher does besides', () => {
  const after = (wtype) => { const w = pit({ arms: { ann: armed(wtype) }, hp: 900 }); w.chain('ann', 'bea', 2); w.pvp.attack(w.p('ann'), 'bea'); w.wait(720); return w; };
  assert.ok(after('dagger').on('bea').includes('bleed'));
  assert.ok(after('dual').on('bea').includes('bleed'));
  assert.ok(after('hammer').on('bea').includes('slow'));
  assert.ok(after('twoaxe').on('bea').includes('mark'));
  assert.ok(after('twohammer').on('bea').includes('stun'));
  const push = after('spear').last('pvp_push', 'bea');
  assert.ok(push.x < -2 && Math.abs(push.z) < 0.1, 'driven straight back');
  const s = pit({ arms: { ann: armed('scythe') } });
  s.p('ann').hp = 100;
  s.chain('ann', 'bea', 3);
  assert.ok(s.p('ann').hp > 100, 'a scythe mends whoever swings it');
  // A wound left bleeding goes on by itself.
  const w = after('dagger');
  const hp = w.p('bea').hp;
  w.wait(1100);
  assert.ok(w.p('bea').hp < hp);
  assert.equal(w.last('pvp_hit').dot, 'bleed');
});

test('a wide finisher strikes everybody in front, and nobody behind', () => {
  const w = pit({ mode: '2v2', names: ['ann', 'bea', 'cal', 'dot'], arms: Object.fromEntries(['ann', 'bea', 'cal', 'dot'].map((n) => [n, armed('twosword')])), hp: 900 });
  const mine = w.match.teams.findIndex((t) => t.includes('ann'));
  const mate = w.match.teams[mine].find((n) => n !== 'ann');
  const [one, two] = w.match.teams[1 - mine];
  w.put('ann', 0, 14, 0);
  w.put(mate, 0, 11, 0);
  w.put(one, 0.8, 16, Math.PI);
  w.put(two, -1.4, 16, Math.PI);
  w.chain('ann', one, 2);
  const [a, b] = [w.p(one).hp, w.p(two).hp];
  assert.equal(b, 900, 'the plain strikes are for one alone');
  w.chain('ann', one, 1);
  assert.ok(w.p(one).hp < a && w.p(two).hp < b);
  w.wait(1000);
  w.put(two, 0, 12, 0);
  const behind = w.p(two).hp;
  w.chain('ann', one, 3);
  assert.equal(w.p(two).hp, behind);
});

test('a raised guard stops most of what comes from in front, and nothing from behind', () => {
  const w = pit();
  const [bare] = w.chain('ann', 'bea', 1);
  w.wait(1500);
  w.guard('bea');
  w.wait(400);
  const [met] = w.chain('ann', 'bea', 1);
  assert.ok(met.guarded && met.damage > 0 && met.damage <= Math.ceil(bare.damage * 0.45), `${met.damage} of ${bare.damage}`);
  assert.equal(w.stats('bea').guards, 1);
  assert.ok(w.stats('bea').stopped > 0);
  w.wait(1000);
  w.p('bea').yaw = -Math.PI / 2;
  const [back] = w.chain('ann', 'bea', 1);
  assert.ok(!back.guarded && back.damage >= bare.damage);
  assert.ok(fromFront(0, 0, 0, 0, 5) && !fromFront(0, 0, 0, 0, -5) && fromFront(0, 0, 0, 3, 1));
  // A guard goes down as its hunter strikes, and does not go up in the middle of a swing.
  w.wait(1000);
  w.p('bea').yaw = Math.PI / 2;
  w.pvp.attack(w.p('bea'), 'ann');
  assert.equal(w.match.guards.get('bea').up, false);
  w.guard('bea');
  assert.equal(w.match.guards.get('bea').up, false);
  w.wait(200);
  assert.equal(w.match.guards.get('bea').up, true, 'it follows as soon as the swing has landed');
});

test('a guard leaned on breaks: its hunter staggers, has none for a while, and then a weak one', () => {
  const w = pit({ hp: 2000 });
  w.guard('bea');
  assert.equal(w.p('bea').block, true, 'everybody sees it up');
  w.wait(600);
  let broke = null;
  for (let i = 0; i < 8 && !broke; i++) broke = w.chain('ann', 'bea', 1)[0].broke ? w.last('pvp_guard') : null;
  assert.ok(broke, 'it never broke');
  assert.equal(broke.up, false);
  assert.equal(broke.broken_ms, GUARD.brokenMs);
  assert.equal(w.p('bea').block, false, 'and sees it gone, whatever their own page still says');
  assert.ok(w.on('bea').includes('stun'));
  w.guard('bea');
  assert.equal(w.match.guards.get('bea').up, false);
  w.wait(GUARD.brokenMs);
  assert.equal(w.match.guards.get('bea').up, true, 'held on to, it is up again when it can be');
  assert.ok(w.last('pvp_guard').meter <= GUARD.mended);
  // Let alone, it comes back whole.
  w.guard('bea', false);
  assert.equal(w.p('bea').block, false);
  w.wait(6000);
  w.guard('bea');
  assert.equal(w.last('pvp_guard').meter, 100);
});

test('raised at the last moment nothing gets through, the attacker staggers, and the next blow is worth more', () => {
  const w = pit();
  const [bare] = w.chain('bea', 'ann', 1);
  w.wait(1500);
  w.pvp.attack(w.p('ann'), 'bea');
  w.wait(66);
  w.guard('bea');
  w.wait(130);
  const met = w.last('pvp_hit');
  assert.deepEqual([met.perfect, met.damage], [true, 0]);
  assert.equal(w.last('pvp_guard').meter, 100, 'and it costs the guard nothing');
  assert.ok(w.on('ann').includes('stun') && w.on('bea').includes('edge'));
  assert.throws(() => w.pvp.attack(w.p('ann'), 'bea'), (e) => e.code === 'pvp_stunned');
  const [open] = w.chain('bea', 'ann', 1);
  assert.ok(open.edge && open.damage >= Math.floor(bare.damage * (1 + OPENING.more)) - 1, `${open.damage} after ${bare.damage}`);
  assert.ok(!w.on('bea').includes('edge'), 'once');
  assert.equal(w.stats('bea').perfects, 1);
});

test('only a guard raised for the blow is perfect: not one held on to, nor one raised over and over', () => {
  const held = pit();
  held.pvp.attack(held.p('ann'), 'bea');
  held.wait(66);
  held.guard('bea', true, true);
  held.wait(130);
  assert.ok(held.last('pvp_hit').guarded);
  const w = pit();
  w.guard('bea');
  w.wait(200);
  w.guard('bea', false);
  w.pvp.attack(w.p('ann'), 'bea');
  w.wait(66);
  w.guard('bea');
  w.wait(130);
  assert.ok(w.last('pvp_hit').guarded && !w.last('pvp_hit').perfect);
});

test('a roll, a stun or a step away answers a swing that is on its way', () => {
  const w = pit();
  w.pvp.attack(w.p('ann'), 'bea');
  w.pvp.roll(w.p('bea'));
  w.wait(200);
  assert.equal(w.last('pvp_hit').evaded, true);
  assert.ok(w.on('bea').includes('edge'), 'an evade leaves an opening too');
  w.wait(1500);
  w.pvp.attack(w.p('ann'), 'bea');
  w.put('bea', -9, 14, Math.PI / 2);
  w.wait(200);
  assert.deepEqual([w.last('pvp_hit').short, w.last('pvp_hit').damage], [true, 0]);
  // Whoever swings may roll out of it: then nothing lands, and whoever was warned is told.
  w.put('bea', -1, 14, Math.PI / 2);
  w.wait(1500);
  w.chain('ann', 'bea', 2);
  const n = w.got('pvp_hit').length;
  w.pvp.attack(w.p('ann'), 'bea');
  w.wait(100);
  w.pvp.roll(w.p('ann'));
  assert.equal(w.last('pvp_wind', 'bea').ms, 0);
  w.wait(700);
  assert.equal(w.got('pvp_hit').length, n);
});

test('driven back, a hunter may take that one long step, and no longer one, and not through a wall', () => {
  const shoved = (arena) => { const w = pit({ arms: { ann: armed('spear') }, hp: 900, arena }); w.chain('ann', 'bea', 2); w.pvp.attack(w.p('ann'), 'bea'); while (!w.last('pvp_push', 'bea')) w.wait(33); return w; };
  /** Where World 1 lets a hunter who says they went so far stand, when on foot they would have got only a little way. */
  const step = (w, dx, dz = 0) => {
    const p = w.p('bea');
    const pose = { x: p.x + dx * 0.05, y: p.y, z: p.z + dz * 0.05 };
    const no = w.pvp.step(p, pose, { x: p.x + dx, y: p.y, z: p.z + dz });
    return no || Math.hypot(pose.x - p.x, pose.z - p.z);
  };
  const w = shoved();
  const reach = w.p('bea').pvpStepReach;
  assert.ok(reach > 2 && reach < 6, String(reach));
  assert.ok(step(w, -9) < 1, 'nine metres is not a push');
  assert.ok(step(w, 1 - reach) > 1.5);
  assert.ok(step(w, 1 - reach) < 1, 'once');
  const late = shoved();
  late.wait(700);
  assert.ok(step(late, 1 - reach) < 1, 'and at once, or not at all');
  // Whatever stands in the arena stops them as it always does.
  const half = (o) => o.r || Math.min(o.hx, o.hz);
  ARENAS.forEach((a, i) => {
    const wall = shoved(i);
    assert.equal(wall.match.arena.id, a.id);
    const thing = a.obstacles.reduce((x, y) => (half(y) < half(x) ? y : x));
    const thick = half(thing) + 0.3;
    const across = thing.r || thing.hx <= thing.hz ? [1, 0] : [0, 1];
    wall.put('bea', thing.x - across[0] * thick, thing.z - across[1] * thick);
    wall.p('bea').pvpStepReach = 9;
    assert.equal(step(wall, across[0] * thick * 2, across[1] * thick * 2), 'pvp_bounds', a.id);
  });
});

test('every kind of weapon is one that can be answered', () => {
  const ways = Object.entries(WEAPON_WAYS);
  assert.equal(ways.length, 14);
  for (const [kind, way] of ways) {
    assert.ok(way.reach >= 3.5 && way.reach <= 13 && way.guard > 0.3 && way.guard < 0.75 && way.finisher, kind);
    if (!way.hits) { assert.ok(way.share > 0 && way.gap >= 700 && landsIn(way, 0, 5) > 220, kind); continue; }
    // The next may never be asked for before the last has landed, and a finisher is always worth waiting for.
    for (let i = 0; i < 3; i++) assert.ok(way.lands[i] < way.gaps[i], kind);
    assert.ok(way.hits[2] > way.hits[0] * 1.5 && way.lands[2] >= 350, `${kind}: a finisher comes slowly enough to be answered`);
  }
  assert.equal(nextStep(WEAPON_WAYS.dagger, 0, 0, 470 + 899), 1);
  assert.equal(nextStep(WEAPON_WAYS.dagger, 0, 0, 470 + 901), 0);
  // Every weapon a hunter can hold fights as its kind does.
  for (const g of gear.filter((x) => x.slot === 'weapon' && x.wtype)) assert.ok(WEAPON_WAYS[g.wtype], `${g.id} is a ${g.wtype}`);
});
