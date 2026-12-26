import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createPvpRuntime } from '../pvp.js';
import { inAoi } from '../protocol.js';
import { ARENA_CENTRE as C } from '../../src/data/arenas.js';
import { normalizePvpLog } from '../../src/data/pvpLog.js';
import { xpForLevel } from '../../src/data/gathering.js';
import { SKILLS } from '../../src/data/skills.js';
import { arenaSkill } from '../../src/data/arenaSkills.js';
import { hello, open, startWorld, waitUntil } from './lib/helpers.js';
import { land } from './lib/strikes.js';

const dice = (seed = 7) => () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);

/** Ann and Bea fight; Cat and Dan are about. Cat is level 3. */
function hall({ names = ['ann', 'bea', 'cat', 'dan'], disliked = [] } = {}) {
  const w = { t: 100_000, frames: [], saved: [], poses: [], zones: [] };
  const roll = dice();
  w.world = {
    now: () => w.t, players: new Map(), dirty: new Set(),
    social: { parties: { partyOf: () => null }, onZone: (p, from) => w.zones.push([p.id, from, p.zone]), unwelcome: (target, actor) => disliked.some(([a, b]) => target === `u-${a}` && actor === `u-${b}`) },
    _send: (ws, type, data) => { if (ws) w.frames.push({ to: ws, type, t: w.t, ...structuredClone(data) }); }, sendSnapshot() {}, persistPose: (p) => w.poses.push([p.id, p.zone, p.x]),
    persist: { saveCharacter: async (key, patch) => { w.saved.push({ key, ...structuredClone(patch) }); } },
  };
  for (const [i, id] of names.entries()) w.world.players.set(id, {
    id, ws: id, name: id, authed: true, userId: `u-${id}`, charId: `c-${id}`, zone: 'Oakhollow', x: 60 + i, y: 3, z: 90, yaw: 0, hp: 150, maxHp: 200, classId: 'warrior', interest: new Map(),
    pvpRating: 1000, pvpWins: 0, pvpLosses: 0, pvpLog: normalizePvpLog(null), skillsLearned: Object.fromEntries(Object.keys(SKILLS).map((k) => [k, true])),
    ...Object.fromEntries(['strength', 'agility', 'stamina', 'attack', 'defense', 'spirit'].map((s) => [`${s}Xp`, xpForLevel(id === 'cat' ? 3 : 25, s)])),
  });
  w.pvp = createPvpRuntime(w.world, { random: () => (w.sure ? 0 : roll()), countdownMs: 0 });
  w.p = (id) => w.world.players.get(id);
  w.got = (type, id) => w.frames.filter((f) => f.to === id && f.type === type);
  w.last = (type, id) => w.got(type, id).at(-1);
  w.wait = (ms) => { for (let left = ms; left > 0; left -= 66) { w.t += Math.min(66, left); w.pvp.tick(); } };
  w.watch = (id, ref) => { w.t += 1000; return w.pvp.watch.watch(w.p(id), ref); };
  w.live = (id) => { w.t += 1000; w.pvp.status(w.p(id)); return w.last('pvp_status', id).live; };
  w.duel = (a = 'ann', b = 'bea') => {
    w.t += 3000;
    w.pvp.calls.challenge(w.p(a), b);
    w.pvp.calls.answer(w.p(b), w.last('pvp_challenged', b).id, true);
    return w.pvp.matches.get(w.p(a).pvpMatchId);
  };
  w.strike = (a, b, hp = null) => {
    w.t += 1000;
    Object.assign(w.p(a), { x: C.x + 1, z: C.z + 14 });
    Object.assign(w.p(b), { x: C.x - 1, z: C.z + 14, pvpInvulnUntil: 0, ...(hp ? { hp } : {}) });
    w.sure = true;
    const out = land(w, w.p(a), b);
    w.sure = false;
    return out;
  };
  return w;
}
const refused = (fn, say) => assert.throws(fn, (err) => { assert.match(err.message, say); return true; });

test('a hunter of any level may watch: they see the match as it stands, unseen, and go home as they came', () => {
  const w = hall();
  const match = w.duel();
  w.strike('ann', 'bea');
  const [row] = w.live('cat');
  assert.deepEqual([row.id, row.mode, row.kind, row.watchers], [match.id, '1v1', 'duel', 0]);
  assert.deepEqual(row.teams.map((t) => t.map((f) => f.name)), [['ann'], ['bea']]);
  assert.ok(row.teams[1][0].hp < 100 && row.teams[0][0].hp === 100, 'how each of them is doing');
  assert.equal(w.live('ann').length, 0, 'nobody is offered their own match');
  w.watch('cat', { id: match.id });
  const start = w.last('pvp_match_start', 'cat');
  assert.equal(start.watching, true);
  assert.equal(start.team, null);
  assert.equal(start.watchers, 1);
  assert.equal(start.fighters.length, 2);
  assert.equal(start.fighters.find((f) => f.id === 'bea').hp, w.p('bea').hp);
  assert.ok(start.ran_for >= 0 && start.sudden_in > 0);
  assert.equal(w.last('pvp_watchers', 'ann').n, 1, 'the fighters hear that somebody watches');
  // World 1 shows them the fighters and nobody them.
  assert.ok(inAoi(w.p('cat'), w.p('ann')));
  assert.ok(!inAoi(w.p('ann'), w.p('cat')));
  assert.ok(!match.players.includes('cat'));
  w.strike('ann', 'bea');
  assert.equal(w.got('pvp_hit', 'cat').length, 1, 'blows since they came');
  assert.equal(w.last('pvp_hit', 'cat').hp, w.p('bea').hp);
  w.pvp.leave(w.p('cat'));
  assert.deepEqual([w.p('cat').x, w.p('cat').z, w.p('cat').zone, w.p('cat').hp, w.p('cat').pvpMatchId, w.p('cat').pvpDead], [62, 90, 'Oakhollow', 150, null, false]);
  const end = w.last('pvp_match_end', 'cat');
  assert.equal(end.watched, true);
  assert.equal(end.won, false);
  assert.equal(end.return_pose.x, 62);
  assert.equal(match.winner, undefined, 'the match goes on without them');
  assert.equal(w.last('pvp_watchers', 'ann').n, 0);
  assert.ok(!w.saved.some((s) => s.key === 'c-cat'), 'nothing of theirs is written for having watched');
});

test('a watcher can do nothing to the match, and wins or loses nothing by it', () => {
  const w = hall();
  const match = w.duel();
  w.watch('cat', { id: match.id });
  w.t += 1000;
  const cat = w.p('cat');
  Object.assign(cat, { x: w.p('ann').x, z: w.p('ann').z });
  refused(() => w.pvp.attack(cat, 'ann'), /defeated/);
  refused(() => w.pvp.attack(w.p('ann'), 'cat'), /not in your match|cannot attack/);
  refused(() => w.pvp.roll(cat), /not able/);
  w.pvp.cast(cat, { skill: 'cleave', dir: 0 });
  assert.equal(w.got('pvp_cast', 'ann').length, 0);
  refused(() => w.pvp.again(cat), /watching/);
  w.strike('ann', 'bea', 1);
  const result = w.last('pvp_result', 'cat');
  assert.ok(result, 'they read how it went');
  assert.deepEqual(result.fighters.map((f) => f.id).sort(), ['ann', 'bea']);
  assert.deepEqual([cat.pvpRating, cat.pvpWins, cat.pvpLosses], [1000, 0, 0]);
  // Both fighters go home; whoever watched may read on until the hour is up.
  w.pvp.leave(w.p('ann'));
  w.pvp.leave(w.p('bea'));
  assert.equal(cat.pvpMatchId, match.id);
  assert.equal(w.pvp.matches.size, 1);
  w.wait(91_000);
  assert.equal(cat.pvpMatchId, null);
  assert.equal(cat.zone, 'Oakhollow');
  assert.equal(w.pvp.matches.size, 0);
});

test('whoever watched is taken along when the same two fight again', () => {
  const w = hall();
  const first = w.duel();
  w.watch('cat', { id: first.id });
  w.strike('ann', 'bea', 1);
  w.pvp.again(w.p('ann'));
  assert.deepEqual(w.last('pvp_again', 'cat').ids, ['ann'], 'they hear who has asked for another');
  w.pvp.again(w.p('bea'));
  const next = w.p('ann').pvpMatchId;
  assert.notEqual(next, first.id);
  assert.equal(w.p('cat').pvpMatchId, next);
  assert.equal(w.got('pvp_match_start', 'cat').length, 2);
  assert.equal(w.pvp.matches.size, 1, 'the first is swept');
  w.pvp.leave(w.p('cat'));
  assert.deepEqual([w.p('cat').x, w.p('cat').zone], [62, 'Oakhollow'], 'home is still where they came from');
});

test('a match may be watched while waiting for one, and gives way to it', () => {
  const w = hall({ names: ['ann', 'bea', 'dan', 'eve'] });
  const match = w.duel();
  w.pvp.enqueue(w.p('dan'), '1v1');
  w.watch('dan', { id: match.id });
  assert.equal(w.p('dan').pvpQueued, '1v1');
  w.wait(200);
  assert.equal(w.pvp.queues.get('1v1').length, 1, 'still on the list');
  w.pvp.enqueue(w.p('eve'), '1v1');
  for (const id of ['dan', 'eve']) w.pvp.confirm(w.p(id), w.p(id).pvpProposalId, true);
  const start = w.last('pvp_match_start', 'dan');
  assert.equal(start.watching, undefined);
  assert.deepEqual(start.fighters.map((f) => f.id).sort(), ['dan', 'eve']);
  assert.equal(w.p('dan').pvpWatching, false);
  assert.equal(match.watchers.size, 0);
  w.pvp.leave(w.p('dan'));
  assert.deepEqual([w.p('dan').x, w.p('dan').zone, w.p('dan').hp], [62, 'Oakhollow', 150]);
});

test('hunters who do not want to be watched are not, nor by anybody they have blocked', () => {
  const w = hall({ disliked: [['bea', 'dan']] });
  const match = w.duel();
  assert.equal(w.live('dan').length, 0);
  refused(() => w.watch('dan', { id: match.id }), /over/);
  assert.equal(w.live('cat').length, 1);
  w.pvp.calls.prefs(w.p('ann'), { watched: false });
  assert.equal(w.live('cat').length, 0);
  refused(() => w.watch('cat', { id: match.id }), /over/);
  w.pvp.calls.prefs(w.p('ann'), {});
  w.watch('cat', { id: match.id });
  refused(() => w.pvp.watch.watch(w.p('cat'), { id: match.id }), /moment/);
  // Not from the middle of a match of one's own, nor lying on the ground.
  refused(() => w.watch('ann', { show: true }), /Finish/);
  w.pvp.leave(w.p('cat'));
  w.p('cat').hp = 0;
  refused(() => w.watch('cat', { id: match.id }), /feet/);
});

test('with nobody fighting, the champions do: one bout for everybody, for as long as somebody watches', () => {
  const w = hall();
  w.watch('cat', { show: true });
  const match = w.pvp.matches.get(w.p('cat').pvpMatchId);
  assert.ok(match.show);
  assert.equal(match.hunters.length, 0);
  assert.equal(w.last('pvp_match_start', 'cat').kind, 'show');
  assert.equal(w.live('dan')[0].kind, 'show');
  w.watch('dan', { show: true });
  assert.equal(w.p('dan').pvpMatchId, match.id, 'the same bout');
  assert.deepEqual(w.pvp.company(w.p('dan')).map((c) => c.id).sort(), [...match.players].sort(), 'and both see the champions');
  w.wait(6000);
  assert.ok(w.got('pvp_cast', 'cat').length + w.got('swing', 'cat').length > 0, 'they fight');
  w.pvp.leave(w.p('cat'));
  assert.equal(w.pvp.matches.size, 1);
  while (match.winner === undefined) w.wait(1000);
  const result = w.last('pvp_result', 'dan');
  assert.equal(result.fighters.length, match.players.length);
  assert.ok(result.fighters.some((f) => f.dealt_by.length));
  // Another begins when it is asked for, with the first still on the screen of whoever reads its results.
  w.watch('cat', { show: true });
  assert.notEqual(w.p('cat').pvpMatchId, match.id);
  w.watch('dan', { show: true });
  assert.equal(w.p('dan').pvpMatchId, w.p('cat').pvpMatchId);
  assert.equal(w.pvp.matches.size, 1, 'the first is swept once nobody reads it');
  w.pvp.leave(w.p('cat'));
  w.pvp.disconnect(w.p('dan'));
  assert.equal(w.pvp.matches.size, 0, 'they stop when nobody is left to see it');
  assert.equal(w.pvp.champions.size, 0);
  assert.equal(w.pvp.absent.size, 0, 'no place is kept for somebody who only watched');
  assert.deepEqual([w.p('dan').x, w.p('dan').zone], [63, 'Oakhollow']);
});

test('nobody is left in an empty coliseum when a hunter walks out of practice', () => {
  const w = hall();
  w.pvp.practice(w.p('ann'), { mode: '1v1' });
  const match = w.pvp.matches.get(w.p('ann').pvpMatchId);
  assert.equal(w.live('cat')[0].kind, 'practice');
  w.watch('cat', { id: match.id });
  w.pvp.leave(w.p('ann'));
  assert.equal(w.p('cat').pvpMatchId, null);
  assert.equal(w.last('pvp_match_end', 'cat').reason, 'over');
  assert.equal(w.pvp.matches.size, 0);
  assert.equal(w.pvp.champions.size, 0);
});

test('a match between hunters is called out to those who are free, and not to those who would rather not hear', () => {
  const w = hall({ names: ['ann', 'bea', 'cat', 'dan', 'eve', 'fay'] });
  w.pvp.calls.prefs(w.p('dan'), { calls: false });
  const match = w.duel();
  const on = w.last('pvp_on', 'cat');
  assert.deepEqual([on.match_id, on.kind, on.names], [match.id, 'duel', [['ann'], ['bea']]]);
  assert.equal(w.got('pvp_on', 'dan').length, 0);
  assert.equal(w.got('pvp_on', 'ann').length, 0);
  w.duel('eve', 'fay');
  assert.equal(w.got('pvp_on', 'cat').length, 1, 'not for every match in a row');
  w.pvp.practice(w.p('dan'), { mode: '1v1' });
  assert.equal(w.got('pvp_on', 'cat').length, 1);
});

test('a cheer is heard by everybody there, and only from the stands', () => {
  const w = hall();
  const match = w.duel();
  refused(() => w.pvp.watch.cheer(w.p('ann'), 0), /not watching/);
  refused(() => w.pvp.watch.cheer(w.p('cat'), 0), /not watching/);
  w.watch('cat', { id: match.id });
  assert.ok(w.pvp.watch.cheer(w.p('cat'), 1));
  assert.equal(w.pvp.watch.cheer(w.p('cat'), 1), false);
  for (const id of ['ann', 'bea', 'cat']) assert.deepEqual([w.got('pvp_cheer', id).length, w.last('pvp_cheer', id).team, w.last('pvp_cheer', id).name], [1, 1, 'cat']);
});

test('the results say what the damage was made of, and what felled whom', () => {
  const w = hall();
  w.duel();
  const a = w.strike('ann', 'bea').damage;
  const b = w.strike('ann', 'bea').damage;
  w.strike('bea', 'ann');
  // A skill's blow is counted under the skill.
  w.t += 5000;
  w.sure = true;
  w.pvp.cast(w.p('ann'), { skill: 'cleave', dir: Math.atan2(-2, 0) });
  w.wait(1200);
  w.sure = false;
  w.strike('ann', 'bea', 1);
  const { fighters } = w.last('pvp_result', 'bea');
  const [ann, bea] = ['ann', 'bea'].map((id) => fighters.find((f) => f.id === id));
  const by = Object.fromEntries(ann.dealt_by.map((e) => [e.k, e]));
  assert.ok(arenaSkill('cleave'));
  assert.equal(by.weapon.hits, 3);
  assert.ok(Math.abs(by.weapon.n - (a + b + 1)) <= 1);
  assert.equal(by.cleave.hits, 1);
  assert.ok(Math.abs(ann.dealt_by.reduce((n, e) => n + e.n, 0) - ann.dealt) <= 2, 'the parts make the whole');
  assert.ok(Math.abs(bea.hurt_by.reduce((n, e) => n + e.n, 0) - bea.taken) <= 2);
  assert.ok(bea.hurt_by.every((e) => e.by === 'ann'));
  assert.deepEqual(bea.felled, { by: 'ann', k: 'weapon', n: 1 });
  assert.equal(ann.felled, null);
  assert.deepEqual([ann.dealtBy, ann.hurtBy, ann.foes], [undefined, undefined, undefined]);
});

test('over the wire: a third hunter watches two fight, and neither fighter is ever told of a figure on the sand', async () => {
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
    const c = await join('cal', 'Cal');
    assert.equal(c.welcome.pvp_watch, true);
    for (const p of [a, b]) p.say('pvp_queue', { mode: '1v1' });
    for (const p of [a, b]) {
      await waitUntil(() => p.of('pvp_match_found').length);
      p.say('pvp_confirm', { proposal_id: p.of('pvp_match_found')[0].proposal_id, accept: true });
    }
    await waitUntil(() => a.of('pvp_match_start').length && b.of('pvp_match_start').length && c.of('pvp_on').length);
    const home = srv.world.players.get(c.id);
    const was = { x: home.x, z: home.z };
    a.seen.length = 0;
    c.seen.length = 0;
    c.say('pvp_watch', { id: a.of('pvp_match_start')[0]?.match_id || srv.world.players.get(a.id).pvpMatchId });
    await waitUntil(() => c.of('pvp_match_start').length && a.of('pvp_watchers').length);
    assert.equal(c.of('pvp_match_start')[0].watching, true);
    assert.deepEqual(c.of('snapshot').at(-1).players.map((p) => p.id).sort(), [a.id, b.id].sort());
    c.say('move', { x: 1700, y: 2.2, z: 800, yaw: 0, move: 1, anim: 0 });
    await new Promise((r) => setTimeout(r, 400));
    assert.ok(!JSON.stringify(a.of('delta').concat(a.of('snapshot'))).includes(c.id), 'the fighters are told of nobody else');
    c.c.terminate();
    await waitUntil(() => a.of('pvp_watchers').at(-1)?.n === 0);
    assert.equal(a.of('pvp_away').length, 0);
    const saved = await srv.world.persist.loadCharacter(home.charId);
    assert.equal(saved.state.hunter.realm, 'over');
    assert.deepEqual([saved.state.hunter.x, saved.state.hunter.z], [was.x, was.z], 'saved where they came from');
  } finally {
    for (const x of conns) x.close();
    await srv.close();
  }
});
