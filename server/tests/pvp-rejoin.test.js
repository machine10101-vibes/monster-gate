import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createPvpRuntime } from '../pvp.js';
import { ARENA_CENTRE as C, SUDDEN_DEATH_MS } from '../../src/data/arenas.js';
import { normalizePvpLog } from '../../src/data/pvpLog.js';
import { xpForLevel } from '../../src/data/gathering.js';
import { SKILLS } from '../../src/data/skills.js';
import { BEA, hello, open, startWorld, waitUntil } from './lib/helpers.js';
import { land } from './lib/strikes.js';

const dice = (seed = 7) => () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);

/** A hall whose hunters can lose their connection and come back as World 1 sees it: a session of their own each time. */
function hall({ names = ['ann', 'bea'], party = null, mode = '1v1' } = {}) {
  const w = { t: 100_000, frames: [], saved: [], n: 0 };
  const roll = dice();
  w.world = {
    now: () => w.t, players: new Map(), dirty: new Set(),
    social: { parties: { partyOf: (id) => { const p = (party || []).find((ids) => ids.includes(id)); return p ? { leader: p[0], members: p.map((m) => ({ id: m })) } : null; } }, onZone() {}, unwelcome: () => false },
    _send: (ws, type, data) => { if (ws) w.frames.push({ to: ws, type, t: w.t, ...structuredClone(data) }); }, sendSnapshot() {}, persistPose() {},
    persist: { saveCharacter: async (key, patch) => { w.saved.push({ key, ...structuredClone(patch) }); } },
  };
  const session = (id, charId = `c-${id}`) => ({
    id, ws: `${id}${++w.n}`, name: id, authed: true, userId: `u-${id}`, charId, zone: 'Oakhollow', x: 60, y: 3, z: 90, yaw: 0, hp: 150, maxHp: 200, classId: 'warrior', interest: new Map(),
    pvpRating: 1000, pvpWins: 0, pvpLosses: 0, pvpLog: normalizePvpLog(null), skillsLearned: Object.fromEntries(Object.keys(SKILLS).map((k) => [k, true])),
    ...Object.fromEntries(['strength', 'agility', 'stamina', 'attack', 'defense', 'spirit'].map((s) => [`${s}Xp`, xpForLevel(20, s)])),
  });
  w.pvp = createPvpRuntime(w.world, { random: () => (w.sure ? 0 : roll()), countdownMs: 0, levelOf: () => 20 });
  w.p = (id) => w.world.players.get(id);
  w.join = (id, charId) => {
    const s = session(id, charId);
    w.world.players.set(id, s);
    const seated = w.pvp.rejoin(s);
    w.pvp.resume(s);
    return { s, seated, got: (type) => w.frames.filter((f) => f.to === s.ws && f.type === type) };
  };
  /** As World 1 lets go of a session (server/world.js drop). */
  w.drop = (id) => { const s = w.p(id); w.pvp.disconnect(s); s.gone = true; w.world.players.delete(id); w.pvp.disconnect(s); return s; };
  w.got = (type, id) => w.frames.filter((f) => f.to === w.p(id)?.ws && f.type === type);
  w.wait = (ms) => { for (let left = ms; left > 0; left -= 66) { w.t += Math.min(66, left); w.pvp.tick(); } };
  w.match = () => w.pvp.matches.values().next().value;
  w.sheet = (id) => w.pvp.absent.get(id) || w.p(id);
  w.strike = (a, b, hp = null) => {
    w.t += 1000;
    const [by, to] = [w.sheet(a), w.sheet(b)];
    Object.assign(by, { x: C.x + 1, z: C.z + 14 });
    Object.assign(to, { x: C.x - 1, z: C.z + 14, pvpInvulnUntil: 0, ...(hp ? { hp } : {}) });
    w.sure = true;
    const out = land(w, by, b);
    w.sure = false;
    return out;
  };
  for (const id of names) w.join(id);
  for (const id of party ? party.map((p) => p[0]) : names) w.pvp.enqueue(w.p(id), mode);
  w.wait(66);
  for (const id of names) if (w.p(id).pvpProposalId) w.pvp.confirm(w.p(id), w.p(id).pvpProposalId, true);
  w.wait(66);
  assert.ok(w.match(), 'the match is on');
  return w;
}

test('a lost connection does not lose the match: somebody stands in, may be struck, and the hunter takes up from there', () => {
  const w = hall();
  w.strike('ann', 'bea');
  const hurt = w.p('bea').hp;
  assert.ok(hurt < 200);
  const old = w.drop('bea');
  assert.deepEqual([old.x, old.z, old.zone, old.hp, old.pvpMatchId], [60, 90, 'Oakhollow', 150, null], 'what is saved is where they came from');
  assert.equal(w.match().winner, undefined);
  assert.equal(w.got('pvp_away', 'ann').at(-1).id, 'bea');
  assert.deepEqual(w.pvp.company(w.p('ann')).map((p) => p.id), ['bea'], 'ann still sees them');
  assert.ok(w.pvp.holds('bea', w.p('ann')));
  w.wait(5000);
  const blow = w.strike('ann', 'bea');
  assert.ok(blow.damage > 0, 'standing there does not save them');
  const back = w.join('bea');
  assert.equal(back.seated, true);
  const start = back.got('pvp_match_start')[0];
  assert.equal(start.rejoin, true);
  assert.equal(start.starts_in, 0);
  assert.ok(start.sudden_in > 0 && start.sudden_in < SUDDEN_DEATH_MS);
  assert.equal(start.hp, hurt - blow.damage);
  assert.equal(start.fighters.find((f) => f.id === 'bea').hp, hurt - blow.damage);
  assert.deepEqual([start.pose.x, start.pose.z], [C.x - 1, C.z + 14]);
  assert.equal(w.got('pvp_back', 'ann').length, 1);
  assert.deepEqual(w.pvp.company(w.p('ann')), []);
  // And the fight goes on to a proper end, with Combat Points for both and bea home where they came from.
  w.strike('bea', 'ann', 1);
  assert.equal(w.got('pvp_result', 'bea').at(-1).winner, w.p('bea').pvpTeam);
  assert.deepEqual([w.p('bea').pvpWins, w.p('ann').pvpLosses], [1, 1]);
  w.wait(100_000);
  assert.deepEqual([w.p('bea').x, w.p('bea').z, w.p('bea').zone, w.p('bea').hp], [60, 90, 'Oakhollow', 150]);
});

test('a guard comes down with a lost line, and whoever is back reads how worn every guard is', () => {
  const w = hall();
  w.strike('ann', 'bea');
  Object.assign(w.p('bea'), { yaw: Math.PI / 2 });
  w.pvp.block(w.p('bea'), true, Math.PI / 2);
  w.wait(600);
  assert.equal(w.strike('ann', 'bea').guarded, true);
  const worn = w.got('pvp_guard', 'ann').at(-1);
  assert.ok(worn.up && worn.meter < 100);
  w.drop('bea');
  const down = w.got('pvp_guard', 'ann').at(-1);
  assert.deepEqual([down.id, down.up], ['bea', false], 'a figure left standing has no guard up');
  const told = w.join('bea').got('pvp_guard').find((f) => f.id === 'bea');
  assert.deepEqual([told.up, told.meter], [false, worn.meter]);
});

test('nobody waits for ever: after the grace the match goes to whoever stayed, and they hear of it when they are back', () => {
  const w = hall();
  w.drop('bea');
  w.wait(44_000);
  assert.equal(w.match().winner, undefined);
  w.wait(2_000);
  const result = w.got('pvp_result', 'ann')[0];
  assert.equal(result.winner, w.p('ann').pvpTeam);
  assert.equal(w.p('ann').pvpWins, 1);
  const saved = w.saved.filter((s) => s.key === 'c-bea' && s.pvp).at(-1);
  assert.equal(saved.pvp.losses, 1);
  assert.equal(w.pvp.absent.size, 0);
  const back = w.join('bea');
  assert.equal(back.seated, false);
  assert.equal(back.got('pvp_match_start').length, 0);
  const end = back.got('pvp_match_end')[0];
  assert.equal(end.away, true);
  assert.equal(end.match_id, result.match_id);
  assert.equal(w.join('bea').got('pvp_match_end').length, 0, 'once');
});

test('struck down while away, the match is over there and then', () => {
  const w = hall();
  w.drop('bea');
  w.strike('ann', 'bea', 1);
  assert.equal(w.got('pvp_result', 'ann').length, 1);
  assert.equal(w.pvp.absent.size, 0);
  assert.equal(w.p('ann').pvpWins, 1);
  w.wait(100_000);
  assert.equal(w.pvp.matches.size, 0, 'nothing is left behind');
});

test('two against two: the team fights on, a fallen hunter comes back to watch, and one hunter\'s place is not another\'s', () => {
  const w = hall({ names: ['ann', 'abe', 'bea', 'bob'], party: [['ann', 'abe'], ['bea', 'bob']], mode: '2v2' });
  w.strike('ann', 'bob', 1);
  assert.ok(w.p('bob').pvpDead);
  w.drop('bob');
  w.wait(1000);
  const start = w.join('bob').got('pvp_match_start')[0];
  assert.equal(start.fighters.find((f) => f.id === 'bob').out, true);
  assert.equal(w.p('bob').pvpDead, true);
  w.drop('bea');
  const other = w.join('bea', 'c-other');
  assert.equal(other.seated, false, 'another hunter of the account has no part in it');
  assert.equal(w.got('pvp_result', 'ann').length, 1, 'and with both of them out it is over');
  assert.equal(w.p('bea').pvpLosses, 0);
  assert.equal(w.saved.filter((s) => s.key === 'c-bea' && s.pvp).at(-1).pvp.losses, 1, 'the loss is the hunter\'s who fought');
});

test('both gone: the match is settled, and nobody is left standing in an empty coliseum', () => {
  const w = hall();
  w.drop('bea');
  w.wait(1000);
  w.drop('ann');
  w.wait(60_000);
  assert.deepEqual([w.pvp.absent.size, w.pvp.matches.size], [0, 0]);
});

test('a lesson waits for whoever loses their line, and goes on from where it was', () => {
  const w = hall({ names: ['ann', 'bea'] });
  for (const id of ['ann', 'bea']) w.pvp.leave(w.p(id));
  w.t += 5000;
  w.pvp.lessons.ask(w.p('ann'), { do: 'start', id: 'shrine' });
  const m = w.match();
  w.until = (when, ms) => { for (let n = 0; n < ms && !when(); n += 66) w.wait(66); return when(); };
  assert.ok(w.until(() => m.shrine.state === 'lit', 20_000));
  const at = m.arena.shrines[m.shrine.side];
  Object.assign(w.p('ann'), { x: C.x + at.x, z: C.z + at.z });
  assert.ok(w.until(() => m.lesson.state === 'done', 5000));
  // Gone in the breath between two lessons, which is when World 1 would begin the next.
  w.drop('ann');
  w.wait(4000);
  assert.equal(m.winner, undefined);
  const back = w.join('ann');
  assert.equal(back.seated, true);
  const again = back.got('pvp_match_start').at(-1);
  assert.equal(again.match_id, m.id);
  assert.deepEqual([again.lesson.id, again.lesson.n, again.lesson.done, again.sudden_in], ['bout', 2, ['shrine'], undefined]);
  assert.deepEqual(w.p('ann').pvpLessons.done, ['shrine']);
  w.wait(3000);
  assert.equal(m.lesson.on.id, 'bout');
  // And one who does not come back is not taught for ever.
  w.drop('ann');
  w.wait(60_000);
  assert.equal(w.pvp.matches.size, 0);
  assert.equal(w.pvp.champions.size, 0);
});

test('over the wire: a browser that loses its line is back in the same match, and the other never sees them leave', async () => {
  const srv = await startWorld();
  const conns = [];
  try {
    const join = async (token, name) => {
      const c = await open(srv.url);
      conns.push(c);
      const seen = [];
      c.on('message', (raw) => seen.push(JSON.parse(String(raw))));
      const welcome = await hello(c, token, { name });
      return { c, seen, welcome, id: welcome.you?.id || welcome.id, say: (type, more = {}) => c.send(JSON.stringify({ v: 1, type, ...more })), of: (type) => seen.filter((m) => m.type === type) };
    };
    const a = await join('ann', 'Ann');
    const b = await join('bea', 'Bea');
    for (const p of [a, b]) p.say('pvp_queue', { mode: '1v1' });
    for (const p of [a, b]) {
      await waitUntil(() => p.of('pvp_match_found').length);
      p.say('pvp_confirm', { proposal_id: p.of('pvp_match_found')[0].proposal_id, accept: true });
    }
    await waitUntil(() => a.of('pvp_match_start').length && b.of('pvp_match_start').length);
    const id = `u_${BEA}`;
    const inArena = srv.world.players.get(id);
    const at = { x: inArena.x, z: inArena.z, zone: inArena.zone };
    await waitUntil(() => JSON.stringify(a.of('snapshot').concat(a.of('delta'))).includes(id));
    a.seen.length = 0;
    b.c.terminate();
    await waitUntil(() => a.of('pvp_away').length);
    await new Promise((r) => setTimeout(r, 200));
    const saved = await srv.world.persist.loadCharacter(inArena.charId);
    assert.notEqual(saved.state.hunter.zone, at.zone, 'the coliseum is not where they are saved');
    const c = await join('bea', 'Bea');
    assert.equal(c.welcome.pvp_seat, a.of('pvp_away')[0].match_id);
    assert.notEqual(c.welcome.pose.zone, at.zone, 'where they are when it is over');
    await waitUntil(() => c.of('pvp_match_start').length);
    const start = c.of('pvp_match_start')[0];
    assert.equal(start.rejoin, true);
    assert.deepEqual([start.pose.x, start.pose.z], [at.x, at.z]);
    assert.equal(srv.world.players.get(id).zone, at.zone);
    await waitUntil(() => a.of('pvp_back').length);
    await new Promise((r) => setTimeout(r, 200));
    assert.equal(a.of('leave').filter((m) => m.id === id).length, 0);
    assert.equal(a.of('delta').filter((m) => m.remove?.includes(id)).length, 0);
    assert.equal(a.of('pvp_result').length, 0);
    // Their old line may not know it is dead: signing in again takes the place over from it, and the match with it.
    const d = await join('bea', 'Bea');
    assert.ok(d.welcome.pvp_seat);
    await waitUntil(() => d.of('pvp_match_start').length);
    assert.equal(d.of('pvp_match_start')[0].rejoin, true);
    assert.equal(a.of('pvp_result').length, 0);
    d.say('pvp_leave');
    await waitUntil(() => a.of('pvp_result').length && d.of('pvp_match_end').length);
    assert.notEqual(srv.world.players.get(id).zone, at.zone);
  } finally {
    for (const c of conns) c.close();
    await srv.close();
  }
});
