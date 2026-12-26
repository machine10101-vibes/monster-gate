import assert from 'node:assert/strict';
import { painterFor } from '../../src/entities/armorSets.js';
import { visualOf } from '../protocol.js';
import { test } from 'node:test';
import { createPvpRuntime } from '../pvp.js';
import { drawChampions, makeChampion, measureOf } from '../pvpChampions.js';
import { clearWalk, findWay } from '../arenaPaths.js';
import { bout, emptyHall, typical } from '../scripts/arena-balance.mjs';
import { ARENAS, ARENA_CENTRE as C, ARENA_RADIUS, arenaBlocked, arenaStart } from '../../src/data/arenas.js';
import { arenaSkill } from '../../src/data/arenaSkills.js';
import { CHAMPIONS, CHAMPION_SKILLS, championById } from '../../src/data/champions.js';
import { CORE_SLOTS, gearById } from '../../src/data/catalog.js';
import { xpForLevel } from '../../src/data/gathering.js';
import { SKILLS } from '../../src/data/skills.js';
import { meetsGear } from '../gearGate.js';
import { hello, open, startWorld, waitUntil } from './lib/helpers.js';

/** A small, repeatable chance. */
const dice = (seed = 7) => () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);

/** A hall with hunters in it, and a clock that is turned by hand. */
function hall({ names = ['ann'], party = null, countdownMs = 0, random = dice(), hp = 200 } = {}) {
  const w = { t: 100_000, frames: [], saved: [] };
  w.world = {
    now: () => w.t, players: new Map(), dirty: new Set(),
    social: { parties: { partyOf: (id) => (party?.includes(id) ? { leader: party[0], members: party.map((m) => ({ id: m })) } : null) }, onZone() {}, unwelcome: () => false },
    _send: (ws, type, data) => w.frames.push({ to: ws, type, t: w.t, ...structuredClone(data) }),
    sendSnapshot() {}, persistPose: (p) => w.saved.push(p.id),
  };
  for (const id of names) {
    w.world.players.set(id, {
      id, ws: id, name: id[0].toUpperCase() + id.slice(1), authed: true, userId: `u-${id}`, zone: 'Oakhollow', x: 60, y: 3, z: 90, yaw: 0, hp, maxHp: hp,
      classId: 'warrior', pvpRating: 1000, pvpWins: 2, pvpLosses: 1, skillsLearned: Object.fromEntries(Object.keys(SKILLS).map((k) => [k, true])),
      ...Object.fromEntries(['strength', 'agility', 'stamina', 'attack', 'defense', 'spirit'].map((s) => [`${s}Xp`, xpForLevel(20, s)])),
    });
  }
  w.pvp = createPvpRuntime(w.world, { random, countdownMs });
  w.p = (id) => w.world.players.get(id);
  w.got = (type, to = 'ann') => w.frames.filter((f) => f.to === to && f.type === type);
  w.wait = (ms, each = null) => { for (let left = ms; left > 0; left -= 66) { w.t += Math.min(66, left); w.pvp.tick(); each?.(); } };
  w.match = () => w.pvp.matches.values().next().value;
  w.champs = () => [...w.pvp.champions.values()];
  return w;
}

test('every champion is somebody: a name of their own, a class, and a kit of that class', () => {
  assert.equal(new Set(CHAMPIONS.map((c) => c.id)).size, CHAMPIONS.length);
  assert.equal(new Set(CHAMPIONS.map((c) => c.name)).size, CHAMPIONS.length);
  for (const cls of ['warrior', 'ranger', 'mage', 'paladin', 'rogue']) assert.ok(CHAMPIONS.filter((c) => c.cls === cls).length >= 2, cls);
  for (const c of CHAMPIONS) {
    for (const id of [...c.kit, c.crown]) assert.equal(arenaSkill(id)?.cls, c.cls, `${c.name}: ${id}`);
    assert.ok(arenaSkill(c.crown).capstone, c.crown);
    assert.equal(c.kit.some((id) => arenaSkill(id).capstone), false, c.name);
    assert.ok(gearById(c.cape), c.cape);
    assert.equal(championById(c.id), c);
  }
});

test('champions are dressed for the level they fight at, in what they may wear, whatever the hunters are', () => {
  for (const level of [1, 8, 20, 45, 70, 99]) {
    const measure = measureOf([typical(level)]);
    for (const spec of CHAMPIONS) {
      const c = makeChampion(spec, measure, 'hard');
      assert.ok(c.weapon && meetsGear(c, gearById(c.weapon)), `${c.name} at ${level} is armed`);
      assert.ok(spec.arms.includes(gearById(c.weapon).wtype));
      for (const slot of CORE_SLOTS) assert.ok(c.combatArmor[slot], `${c.name} at ${level} wears a ${slot}`);
      for (const id of Object.values(c.combatArmor)) assert.ok(meetsGear(c, gearById(id)), `${c.name} at ${level}: ${id}`);
      // What the screens are told names sets, which is what they can draw: with a piece's own id a champion stood there bald and bare.
      for (const slot of CORE_SLOTS) assert.ok(painterFor(visualOf(c).armor[slot]), `${c.name} at ${level} is drawn in their ${slot}`);
      assert.ok(c.kit.length, `${c.name} at ${level} has a skill`);
      assert.ok(c.kit.every((a) => a.capstone || a.level <= c.level));
      assert.equal(c.maxHp, measure.hp);
      assert.ok(Math.abs(c.level - level) <= Math.max(3, level * 0.15), `${c.name} is about level ${level}: ${c.level}`);
    }
  }
  const easy = makeChampion(CHAMPIONS[0], measureOf([typical(20)]), 'easy');
  assert.ok(easy.maxHp < 210 && easy.kit.length === 3);
});

test('no champion comes out twice in a match, and one can be asked for', () => {
  for (let i = 0; i < 40; i++) {
    const three = drawChampions(3, Math.random);
    assert.equal(new Set(three.map((c) => c.cls)).size, 3, 'three different classes');
    assert.equal(drawChampions(2, Math.random, { taken: three.map((c) => c.id) }).some((c) => three.includes(c)), false);
    assert.equal(drawChampions(1, Math.random, { first: 'jorund' })[0].id, 'jorund');
  }
});

test('there is a way round everything that stands in a coliseum, and it is walked through nothing', () => {
  const next = dice(3);
  for (const arena of ARENAS) {
    const spot = () => {
      for (;;) {
        const at = { x: C.x + (next() * 2 - 1) * 17, z: C.z + (next() * 2 - 1) * 17 };
        if (!arenaBlocked(arena, at.x, at.z, 0.5)) return at;
      }
    };
    for (let i = 0; i < 60; i++) {
      const from = spot();
      const to = spot();
      let at = from;
      for (const turn of findWay(arena, from.x, from.z, to.x, to.z)) {
        assert.ok(clearWalk(arena, at.x, at.z, turn.x, turn.z, 0.25), `${arena.id}: ${JSON.stringify([from, to])}`);
        at = turn;
      }
      assert.ok(Math.hypot(at.x - to.x, at.z - to.z) < 1.2, `${arena.id} arrives`);
    }
  }
});

test('one hunter alone gets a fight at once: practice, for nothing, with nothing kept of it', () => {
  const w = hall();
  w.pvp.practice(w.p('ann'), { mode: '1v1', skill: 'even', who: 'nix' });
  const start = w.got('pvp_match_start').at(-1);
  assert.equal(start.practice, 'even');
  assert.equal(start.friendly, true);
  const foe = start.fighters.find((f) => f.id !== 'ann');
  assert.equal(foe.champion, 'nix');
  assert.equal(foe.cls, 'rogue');
  assert.equal(foe.title, championById('nix').title);
  assert.equal(w.world.players.size, 1, 'champions are never among the players of World 1');
  assert.deepEqual(w.pvp.company(w.p('ann')).map((c) => c.id), [foe.id]);
  assert.ok(w.world.players.get('ann').zone.startsWith('colosseum:'));
  const before = structuredClone({ ...w.p('ann'), pvpLog: w.p('ann').pvpLog });
  // The hunter only stands there: the champion comes to them and wins.
  while (w.match().winner === undefined) w.wait(66);
  assert.ok(w.t < 220_000, 'and soon');
  const end = w.got('pvp_result').at(-1);
  assert.equal(end.practice, 'even');
  assert.equal(end.winner, foe.team);
  assert.ok(end.fighters.find((p) => p.id === foe.id).dealt >= 200);
  for (const k of ['pvpRating', 'pvpWins', 'pvpLosses', 'pvpLog']) assert.deepEqual(w.p('ann')[k], before[k], k);
  w.pvp.leave(w.p('ann'));
  assert.equal(w.p('ann').zone, 'Oakhollow');
  assert.equal(w.p('ann').hp, 200);
  assert.equal(w.pvp.matches.size, 0);
  assert.equal(w.pvp.champions.size, 0, 'and the champions go when the last hunter does');
});

test('a champion runs no faster than a hunter, through nothing, and strikes no oftener than World 1 allows', () => {
  for (const spec of CHAMPIONS) {
    const measure = measureOf([typical(35)]);
    const w = emptyHall(dice(11));
    const seen = new Map();
    let most = 0;
    const { ms } = bout(w, '1v1', [[spec], [CHAMPIONS.find((c) => c.cls !== spec.cls)]], measure, 'hard', (match, h) => {
      for (const id of match.players) {
        const c = h.pvp.champions.get(id);
        const was = seen.get(id);
        assert.ok(Math.hypot(c.x - C.x, c.z - C.z) <= ARENA_RADIUS, `${c.name} keeps to the sand`);
        assert.equal(arenaBlocked(match.arena, c.x, c.z, 0.2), false, `${c.name} stands in nothing at ${c.x},${c.z} in ${match.arena.id}`);
        assert.ok(['idle', 'attack', 'roll', 'dead', 'stagger'].includes(c.act.s));
        // A leap, a roll and a step through the shadows are quicker than running; those have their own bounds.
        if (was && c.act.s === 'idle' && was.s === 'idle' && !c.act.lp && !was.lp) {
          const v = Math.hypot(c.x - was.x, c.z - was.z) * 15;
          if (v < 60) most = Math.max(most, v);
        }
        seen.set(id, { x: c.x, z: c.z, s: c.act.s, lp: c.act.lp });
      }
    });
    assert.ok(ms < 240_000, `${spec.name}'s fight comes to an end`);
    assert.ok(most <= 4.7 * 1.2 * 1.75 + 0.3 || most > 13, `${spec.name} ran ${most}`);
  }
});

test('champions fight with all there is: threes to the finisher, a guard in time, and the better ones more of it', () => {
  const deeds = (skill) => {
    const w = emptyHall(dice(11));
    const measure = measureOf([typical(40)]);
    const sum = { finishers: 0, guards: 0, perfects: 0, evades: 0 };
    for (let i = 0; i < 12; i++) {
      const { match } = bout(w, '1v1', [[CHAMPIONS[i % 10]], [CHAMPIONS[(i + 5) % 10]]], measure, skill);
      for (const f of match.fighters.values()) for (const k of Object.keys(sum)) sum[k] += f[k];
    }
    return sum;
  };
  const [easy, hard] = [deeds('easy'), deeds('hard')];
  assert.ok(hard.finishers >= 12 && hard.guards >= 24 && hard.perfects >= 6, JSON.stringify(hard));
  assert.equal(easy.perfects, 0, 'an easy one is never quick enough');
  assert.ok(hard.guards > easy.guards * 1.5, JSON.stringify([easy, hard]));
});

test('a hard champion is ready for a finisher, not for every blow of a slow weapon', () => {
  const measure = measureOf([typical(40)]);
  const met = Object.fromEntries(['dagger', 'twohammer'].map((arm) => {
    const w = emptyHall(dice(11));
    const n = { guarded: 0, finishers: 0, plain: 0, strikes: 0 };
    for (let i = 0; i < 10; i++) {
      const { match } = bout(w, '1v1', [[{ ...championById('brida'), arms: [arm] }], [championById('ulfgar')]], measure, 'hard', (m) => {
        // Looked at as each of Brida's strikes sets out: whether Ulfgar means to have a guard up to it.
        const [by, to] = m.players.map((id) => w.pvp.champions.get(id));
        for (const s of m.swings) {
          if (s.by !== by?.id || s.counted || s.at > w.t + 80) continue;
          s.counted = true;
          n.strikes++;
          const ready = m.guards.get(to.id)?.up || to.mind.guardAt !== null;
          if (s.finish) { n.finishers++; n.guarded += ready; } else n.plain += ready;
        }
      });
      assert.ok(match.fighters.size === 2);
    }
    return [arm, { finisher: n.guarded / n.finishers, plain: n.plain / (n.strikes - n.finishers) }];
  }));
  for (const [arm, m] of Object.entries(met)) assert.ok(m.finisher > m.plain * 2 && m.plain < 0.2, `${arm} ${JSON.stringify(m)}`);
});

test('the better a champion fights, the more they win', () => {
  const w = emptyHall(dice(5));
  const measure = measureOf([typical(30)]);
  const wins = { easy: 0, hard: 0 };
  // The two sides of one match are drawn at different skill by hand: the same champions, one side at a time.
  for (let i = 0; i < 24; i++) {
    const a = CHAMPIONS[i % CHAMPIONS.length];
    const b = CHAMPIONS[(i + 3) % CHAMPIONS.length];
    const match = w.pvp.exhibit('1v1', [[a], [b]], measure, 'hard');
    const [first, second] = match.players.map((id) => w.pvp.champions.get(id));
    const weak = i % 2 ? first : second;
    weak.skill = CHAMPION_SKILLS[0];
    while (match.winner === undefined) { w.t += 66; w.pvp.tick(); }
    wins[match.teams[match.winner].includes(weak.id) ? 'easy' : 'hard']++;
  }
  assert.ok(wins.hard >= 21, JSON.stringify(wins));
});

test('waiting for a real match need not be idle: practice keeps the place on the list, and gives way when it comes', () => {
  const w = hall({ names: ['ann', 'bea'] });
  w.pvp.enqueue(w.p('ann'), '1v1');
  w.pvp.practice(w.p('ann'), { mode: '1v1' });
  assert.equal(w.p('ann').pvpQueued, '1v1', 'still on the list');
  assert.equal(w.pvp.queues.get('1v1').length, 1);
  w.wait(3000);
  w.p('ann').hp = 3;
  w.pvp.enqueue(w.p('bea'), '1v1');
  const offer = w.got('pvp_match_found').at(-1);
  assert.ok(offer && !offer.practice, 'the offer reaches a hunter in practice');
  w.pvp.confirm(w.p('ann'), offer.proposal_id, true);
  assert.ok(w.p('ann').zone.startsWith('colosseum:'), 'practice goes on until everybody has said yes');
  w.pvp.confirm(w.p('bea'), offer.proposal_id, true);
  const start = w.got('pvp_match_start').at(-1);
  assert.equal(start.practice, undefined);
  assert.deepEqual(start.fighters.map((f) => f.id).sort(), ['ann', 'bea']);
  assert.equal(w.p('ann').hp, 200, 'as whole as they went into practice');
  assert.equal(w.pvp.matches.size, 1);
  assert.equal(w.pvp.champions.size, 0);
  w.pvp.leave(w.p('ann'));
  assert.equal(w.p('ann').zone, 'Oakhollow', 'and home is where it was before either match');
  assert.deepEqual([w.p('ann').x, w.p('ann').z], [60, 90]);
});

test('a party is asked before practice, and champions fill the places it leaves', () => {
  const w = hall({ names: ['ann', 'bea'], party: ['ann', 'bea'] });
  w.pvp.practice(w.p('ann'), { mode: '3v3', skill: 'easy' });
  assert.equal(w.pvp.matches.size, 0);
  const offer = w.got('pvp_match_found', 'bea').at(-1);
  assert.equal(offer.practice, 'easy');
  assert.equal(offer.required, 2);
  w.pvp.confirm(w.p('bea'), offer.proposal_id, true);
  const start = w.got('pvp_match_start', 'bea').at(-1);
  const team = (id) => start.fighters.find((f) => f.id === id).team;
  assert.equal(start.fighters.length, 6);
  assert.equal(team('ann'), team('bea'));
  assert.equal(start.fighters.filter((f) => f.champion && f.team === team('ann')).length, 1);
  assert.equal(new Set(start.fighters.map((f) => f.name)).size, 6);
  // One of the two leaves: the other fights on. Then the other does, and nobody is left to fight for.
  w.pvp.leave(w.p('ann'));
  assert.equal(w.match().winner, undefined);
  w.wait(2000);
  w.pvp.leave(w.p('bea'));
  assert.equal(w.pvp.matches.size, 0);
  assert.equal(w.pvp.champions.size, 0);

  w.pvp.practice(w.p('ann'), { mode: '2v2' });
  w.t += 1500;
  w.pvp.confirm(w.p('bea'), w.got('pvp_match_found', 'bea').at(-1).proposal_id, false);
  assert.equal(w.got('pvp_queue').at(-1).status, 'cancelled');
  assert.equal(w.p('ann').pvpProposalId, null);
});

test('fight again means another practice match, once everybody still there has asked', () => {
  const w = hall({ names: ['ann', 'bea'], party: ['ann', 'bea'] });
  w.pvp.practice(w.p('ann'), { mode: '2v2', skill: 'hard' });
  w.pvp.confirm(w.p('bea'), w.got('pvp_match_found', 'bea').at(-1).proposal_id, true);
  const first = w.match();
  while (first.winner === undefined) w.wait(66);
  w.wait(4000);
  assert.throws(() => w.pvp.practice(w.p('ann'), { mode: '1v1' }), /Finish/);
  w.pvp.again(w.p('ann'));
  assert.equal(w.match(), first);
  assert.deepEqual(w.got('pvp_again', 'bea').at(-1).ids, ['ann']);
  w.pvp.again(w.p('bea'));
  assert.notEqual(w.match(), first);
  assert.equal(w.match().practice.skill, 'hard');
  assert.equal(w.p('ann').hp, 200);
  assert.equal(w.pvp.champions.size, 2);
});

test('who may practise, and how many at once', () => {
  const w = hall({ names: Array.from({ length: 16 }, (_, i) => `h${i}`) });
  const h = (i) => w.p(`h${i}`);
  h(0).guest = true;
  assert.throws(() => w.pvp.practice(h(0), {}), /Sign in/);
  h(1).hp = 0;
  assert.throws(() => w.pvp.practice(h(1), {}), /feet/);
  h(2).riftRunId = 'x';
  assert.throws(() => w.pvp.practice(h(2), {}), /Finish/);
  assert.throws(() => w.pvp.practice(h(3), { mode: '5v5' }), /1v1/);
  let sent = 0;
  for (let i = 3; i < 16; i++) {
    try { w.pvp.practice(h(i), { mode: '3v3' }); sent++; } catch (err) { assert.match(err.message, /all out on the sand/); }
  }
  assert.equal(sent, 9, 'forty-eight champions, five to a match');
  assert.equal(w.pvp.matches.size, 9);
  w.wait(1000);
  assert.ok(w.champs().every((c) => c.mind), 'none of them has lost their mind');
});

test('World 1 shows a champion to the hunter they fight, and to nobody else', async () => {
  const srv = await startWorld({ pvpCountdownMs: 0 });
  const conns = [];
  try {
    const connect = async () => { const c = await open(srv.url); conns.push(c); return c; };
    const a = await connect();
    const b = await connect();
    const seen = { a: [], b: [] };
    a.on('message', (raw) => seen.a.push(JSON.parse(String(raw))));
    b.on('message', (raw) => seen.b.push(JSON.parse(String(raw))));
    const wa = await hello(a, 'ann', { name: 'Ann' });
    await hello(b, 'bea', { name: 'Bea' });
    assert.equal(wa.pvp_practice, true, 'a page can tell that this World 1 has champions');
    a.send(JSON.stringify({ v: 1, type: 'pvp_practice', mode: '1v1', skill: 'hard', who: 'saskia' }));
    await waitUntil(() => seen.a.some((m) => m.type === 'pvp_match_start'));
    const start = seen.a.find((m) => m.type === 'pvp_match_start');
    const foe = start.fighters.find((f) => f.champion);
    const about = (list) => list.filter((m) => ['delta', 'snapshot'].includes(m.type) && JSON.stringify(m).includes(foe.id));
    await waitUntil(() => about(seen.a).length > 5);
    const figure = JSON.stringify(about(seen.a));
    assert.ok(figure.includes(foe.name));
    assert.equal(about(seen.b).length, 0, 'nobody outside the match hears of them');
    assert.equal(srv.world.players.size, 2);
    a.send(JSON.stringify({ v: 1, type: 'pvp_leave' }));
    await waitUntil(() => srv.world.pvp.champions.size === 0);
    await waitUntil(() => seen.a.some((m) => m.type === 'snapshot' && !JSON.stringify(m).includes(foe.id) && seen.a.indexOf(m) > seen.a.indexOf(start) + 3));
  } finally {
    for (const c of conns) c.close();
    await srv.close();
  }
});
