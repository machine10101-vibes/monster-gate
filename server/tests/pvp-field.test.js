import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createPvpRuntime } from '../pvp.js';
import { fieldClear, fieldWay } from '../fieldPaths.js';
import { arenaBlocked } from '../../src/data/arenas.js';
import { CAMPS, FIELD, FIELD_CENTRE as C, FIELD_MODES, SURGE, WORKS, YIELD, YIELD_MS, campClosed, fieldGround, holdings, normalizeFieldRecord } from '../../src/data/battlefield.js';
import { xpForLevel } from '../../src/data/gathering.js';
import { SKILLS } from '../../src/data/skills.js';
import { mergeState, sanitizeState } from '../persistence/schema.js';
import { STANDINGS } from '../../src/data/battlefield.js';
import { valeGood } from '../../src/data/valeGoods.js';
import { playerPatch, playerView, quantizedPlayer } from '../protocol.js';

const dice = (seed = 7) => () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);

/** A vale with hunters at its gate, and a clock that is turned by hand. */
function vale({ names = ['ann'], party = null, random = dice(), hp = 400, musterMs = 5_000, opens = 2_000 } = {}) {
  const w = { t: Date.UTC(2026, 11, 25, 12), frames: [], saved: [] };
  w.world = {
    now: () => w.t, players: new Map(), dirty: new Set(),
    social: { parties: { partyOf: (id) => (party?.includes(id) ? { leader: party[0], members: party.map((m) => ({ id: m })) } : null) }, onZone() {}, unwelcome: () => false },
    _send: (ws, type, data) => w.frames.push({ to: ws, type, t: w.t, ...structuredClone(data) }),
    sendSnapshot() {}, persistPose: (p) => w.saved.push(p.id),
    persist: { saveCharacter: async (id, patch) => { w.saved.push({ id, patch: structuredClone(patch) }); return { ok: true }; } },
  };
  for (const id of names) {
    w.world.players.set(id, {
      id, ws: id, name: id[0].toUpperCase() + id.slice(1), authed: true, userId: `u-${id}`, zone: 'Oakhollow', x: 60, y: 3, z: 90, yaw: 0, hp, maxHp: hp,
      classId: 'warrior', pvpRating: 1000, pvpWins: 2, pvpLosses: 1, skillsLearned: Object.fromEntries(Object.keys(SKILLS).map((k) => [k, true])),
      ...Object.fromEntries(['strength', 'agility', 'stamina', 'attack', 'defense', 'spirit'].map((s) => [`${s}Xp`, xpForLevel(30, s)])),
    });
  }
  w.pvp = createPvpRuntime(w.world, { random, musterMs, fieldOpensMs: opens });
  w.p = (id) => w.world.players.get(id);
  w.got = (type, to = 'ann') => w.frames.filter((f) => f.to === to && f.type === type);
  w.wait = (ms, each = null) => { for (let left = ms; left > 0; left -= 66) { w.t += Math.min(66, left); w.pvp.tick(); each?.(); } };
  w.match = () => w.pvp.matches.values().next().value;
  w.soldiers = () => [...w.pvp.champions.values()];
  /** Put a hunter down somewhere in the vale, feet on the ground. */
  w.put = (id, at) => { const p = w.p(id); p.x = C.x + at.x; p.z = C.z + at.z; p.y = fieldGround(p.x, p.z); };
  return w;
}

test('the ways about the vale: a soldier in camp finds every standard, and nobody is sent through the moat', () => {
  for (const team of [0, 1]) for (const work of WORKS) {
    const from = { x: C.x + CAMPS[team].x, z: C.z + CAMPS[team].z };
    const way = fieldWay(FIELD, from.x, from.z, C.x + work.x, C.z + work.z);
    assert.ok(way.length >= 2, `${work.id}: no way from camp ${team}`);
    let at = from;
    for (const next of way) {
      const n = Math.ceil(Math.hypot(next.x - at.x, next.z - at.z) / 0.4);
      for (let i = 1; i < n; i++) {
        const x = at.x + ((next.x - at.x) * i) / n, z = at.z + ((next.z - at.z) * i) / n;
        assert.ok(!arenaBlocked(FIELD, x, z, 0.3), `${work.id} from camp ${team}: the way is blocked at ${(x - C.x).toFixed(1)}, ${(z - C.z).toFixed(1)}`);
      }
      at = next;
    }
    assert.ok(Math.hypot(at.x - C.x - work.x, at.z - C.z - work.z) < 0.01);
  }
  assert.ok(!fieldClear(FIELD, C.x - 30, C.z, C.x - 10, C.z), 'a straight walk across the moat');
  assert.ok(fieldClear(FIELD, C.x - 60, C.z - 60, C.x - 52, C.z - 52));
});

test('a hunter who signs up alone goes in when the muster closes, with soldiers making up both companies', () => {
  const w = vale();
  w.pvp.field.enqueue(w.p('ann'), { mode: 'skirmish', side: 1 });
  assert.equal(w.got('bf_queue').at(-1).status, 'queued');
  assert.throws(() => w.pvp.enqueue(w.p('ann'), '1v1'), /already/);
  w.wait(4_000);
  assert.equal(w.pvp.matches.size, 0, 'the muster closed early');
  w.wait(1_500);
  const match = w.match();
  assert.ok(match?.field, 'no battle was made');
  assert.equal(w.p('ann').pvpTeam, 1, 'they were not sent to the company they asked for');
  assert.equal(match.players.length, 10);
  assert.equal(w.soldiers().length, 9);
  assert.equal(w.p('ann').pvpQueued, null);
  const start = w.got('pvp_match_start')[0];
  assert.equal(start.arena, 'glassfall');
  assert.equal(start.field.mode, 'skirmish');
  assert.equal(start.field.goal, 800);
  assert.equal(start.field.weather, 'clear');
  assert.equal(start.fighters.length, 10);
  // Everybody opens in their own camp, on the ground, and the soldiers have names of their own.
  for (const id of match.players) {
    const p = w.pvp.champions.get(id) || w.p(id);
    assert.ok(campClosed(1 - p.pvpTeam, p.x, p.z), `${p.name} did not open in camp`);
    assert.ok(Math.abs(p.y - fieldGround(p.x, p.z)) < 1e-6);
  }
  assert.equal(new Set(start.fighters.map((f) => f.name)).size, 10);
  assert.equal(w.pvp.company(w.p('ann')).length, 9);
  // Nobody moves before the horn.
  const pose = { x: w.p('ann').x + 2, y: w.p('ann').y, z: w.p('ann').z };
  w.pvp.step(w.p('ann'), pose);
  assert.equal(pose.x, w.p('ann').x);
});

test('raising colours: it takes its time, a blow stops it, and the works yield once the colours have flown', () => {
  const w = vale({ names: ['ann', 'bob'], opens: 0 });
  // Two hunters and nobody else: a drill of one a side would bring soldiers, so they are drawn up by hand.
  w.pvp.field.enqueue(w.p('ann'), { mode: 'skirmish', side: 0 });
  w.pvp.field.enqueue(w.p('bob'), { mode: 'skirmish', side: 1 });
  w.wait(5_100);
  const match = w.match();
  const F = match.field;
  // The soldiers are stood down for this one: only the two hunters act.
  for (const c of w.soldiers()) c.mind = null;
  const mode = FIELD_MODES.skirmish;
  const kilns = WORKS[0];
  assert.throws(() => w.pvp.field.raise(w.p('ann'), 'kilns'), /Stand at the standard/);
  w.put('ann', { x: kilns.x + 1, z: kilns.z + 1 });
  w.pvp.field.raise(w.p('ann'), 'kilns');
  assert.equal(w.p('ann').pvpRaising, 'kilns');
  w.wait(mode.raiseMs - 300);
  assert.equal(F.works[0].claim, null, 'the colours went up early');
  w.wait(400);
  assert.equal(F.works[0].claim, 0);
  assert.equal(w.p('ann').pvpRaising, null);
  assert.deepEqual(holdings(F.works), [0, 0]);
  assert.ok(w.got('bf_event').some((e) => e.kind === 'claimed' && e.work === 'kilns' && e.by === 'Ann'));
  const before = [...F.score];
  w.wait(mode.claimMs + 100);
  assert.equal(F.works[0].owner, 0);
  assert.ok(w.got('bf_event').some((e) => e.kind === 'taken' && e.work === 'kilns'));
  assert.deepEqual(F.score, before, 'works paid before they were held');
  w.wait(YIELD_MS * 3);
  assert.ok(F.score[0] >= YIELD[1] * 2 && F.score[1] === 0, `one works held should pay: ${F.score}`);
  // Sealed for a while in a Skirmish; then the other company comes for it, and is stopped by a blow.
  w.put('bob', { x: kilns.x - 1, z: kilns.z - 1 });
  assert.throws(() => w.pvp.field.raise(w.p('bob'), 'kilns'), /sealed/);
  w.wait(mode.sealMs);
  w.pvp.field.raise(w.p('bob'), 'kilns');
  w.wait(1_000);
  for (let i = 0; i < 12 && w.p('bob').pvpRaising; i++) { try { w.pvp.attack(w.p('ann'), 'bob'); } catch { /* not ready yet */ } w.wait(700); }
  assert.equal(w.p('bob').pvpRaising, null, 'a blow did not stop the colours going up');
  assert.equal(F.works[0].claim, null);
  assert.equal(F.deeds.get('ann').defended, 1);
  // Left alone he gets them up; she takes them down again and the works are hers straight away.
  w.p('bob').hp = w.p('bob').maxHp;
  w.put('ann', { x: kilns.x + 30, z: kilns.z });
  w.pvp.field.raise(w.p('bob'), 'kilns');
  w.wait(mode.raiseMs + 100);
  assert.equal(F.works[0].claim, 1);
  assert.deepEqual(holdings(F.works), [0, 0]);
  w.put('ann', { x: kilns.x + 1, z: kilns.z + 1 });
  w.put('bob', { x: kilns.x + 40, z: kilns.z });
  w.pvp.field.raise(w.p('ann'), 'kilns');
  w.wait(mode.raiseMs + 100);
  assert.equal(F.works[0].claim, null);
  assert.equal(F.works[0].owner, 0);
  assert.equal(F.deeds.get('ann').defended, 2);
  // A step away from the standard lets go of it.
  w.put('bob', { x: WORKS[2].x + 1, z: WORKS[2].z + 1 });
  w.pvp.field.raise(w.p('bob'), 'gate');
  const bob = w.p('bob');
  assert.equal(w.pvp.step(bob, { x: bob.x + 2, y: bob.y, z: bob.z }), null);
  assert.equal(bob.pvpRaising, null);
  const state = w.got('bf_state').at(-1);
  assert.equal(state.works.length, 5);
  assert.equal(state.works[0].owner, 0);
  assert.ok(state.mates.some((m) => m[0] === 'ann'));
  assert.ok(!state.mates.some((m) => m[0] === 'bob'), 'a hunter is told where the other company stands');
});

test('the fallen rise with the next wave at a hearthfire their company holds, and nobody is hurt in camp', () => {
  const w = vale({ names: ['ann', 'bob'], opens: 0 });
  w.pvp.field.enqueue(w.p('ann'), { mode: 'skirmish', side: 0 });
  w.pvp.field.enqueue(w.p('bob'), { mode: 'skirmish', side: 1 });
  w.wait(5_100);
  const match = w.match();
  const F = match.field;
  for (const c of w.soldiers()) c.mind = null;
  // Ann's company holds the Delve; she falls beside it.
  Object.assign(F.works[4], { owner: 0, heldAt: w.t });
  w.put('ann', { x: 40, z: -20 });
  w.put('bob', { x: 41, z: -20 });
  w.p('ann').hp = 1;
  for (let i = 0; i < 20 && !w.p('ann').pvpDead; i++) { try { w.pvp.attack(w.p('bob'), 'ann'); } catch { /* not ready yet */ } w.wait(700); }
  assert.ok(w.p('ann').pvpDead, 'she would not fall');
  assert.equal(w.pvp.matches.size, 1, 'the battle ended because somebody fell');
  assert.equal(F.deeds.get('bob').fells, 1);
  assert.ok(w.got('bf_fallen').length === 1 && w.got('bf_fallen')[0].rise_in <= FIELD_MODES.skirmish.waveMs * 2);
  w.wait(FIELD_MODES.skirmish.waveMs * 2);
  const ann = w.p('ann');
  assert.equal(ann.pvpDead, false);
  assert.equal(ann.hp, ann.maxHp);
  const rise = w.got('bf_rise').find((f) => f.id === 'ann');
  assert.equal(rise.at, 'delve');
  assert.ok(Math.hypot(ann.x - C.x - WORKS[4].x, ann.z - C.z - WORKS[4].z) < 16, 'she did not rise at the Delve');
  assert.ok(Math.abs(ann.y - fieldGround(ann.x, ann.z)) < 1e-6);
  // With nothing held, the camp. And in camp nobody is struck, or strikes.
  F.works[4].owner = null;
  ann.hp = 1;
  w.put('ann', { x: 0, z: -40 });
  w.put('bob', { x: 1, z: -40 });
  w.wait(3_000);
  for (let i = 0; i < 20 && !ann.pvpDead; i++) { try { w.pvp.attack(w.p('bob'), 'ann'); } catch { /* not ready yet */ } w.wait(700); }
  w.wait(FIELD_MODES.skirmish.waveMs * 2);
  assert.ok(campClosed(1, ann.x, ann.z), 'she did not rise in camp');
  w.put('bob', { x: CAMPS[0].x + 15, z: CAMPS[0].z + 15 });
  assert.equal(w.pvp.step(w.p('bob'), { x: ann.x, y: ann.y, z: ann.z + 1 }), 'pvp_bounds', 'the other company walked into camp');
  w.wait(3_000);
  w.put('bob', { x: CAMPS[0].x + 12.5, z: CAMPS[0].z + 12.5 });
  w.put('ann', { x: CAMPS[0].x + 10, z: CAMPS[0].z + 10 });
  assert.throws(() => w.pvp.attack(w.p('bob'), 'ann'), /inside their camp/);
  assert.throws(() => w.pvp.attack(w.p('ann'), 'bob'), /Leave your camp/);
});

test('the Gate surges for whoever holds it, the day is won at the tally, and the day is written into the record', async () => {
  const w = vale({ opens: 0 });
  w.pvp.field.drill(w.p('ann'), { mode: 'skirmish', side: 0, skill: 'easy', weather: 'snow' });
  const match = w.match();
  const F = match.field;
  assert.ok(match.practice && F.drill);
  assert.equal(match.sightMost, 30);
  for (const c of w.soldiers()) c.mind = null;
  for (const i of [0, 2, 3]) Object.assign(F.works[i], { owner: 0, heldAt: w.t });
  F.deeds.get('ann').raised = 1;
  w.wait(SURGE.everyMs - SURGE.warnMs + 200);
  assert.ok(w.got('bf_event').some((e) => e.kind === 'surge_soon'));
  w.wait(SURGE.warnMs);
  const surge = w.got('bf_event').find((e) => e.kind === 'surge');
  assert.deepEqual([surge.team, surge.glass], [0, SURGE.glass]);
  assert.equal(F.surges[0], 1);
  w.wait(120_000);
  assert.equal(match.winner, 0, `the day was not won: ${F.score}`);
  const result = w.got('pvp_result')[0];
  assert.equal(result.reason, 'glass');
  assert.deepEqual(result.field.score, [800, 0]);
  assert.equal(result.field.held[0], 3);
  assert.ok(result.fighters.every((f) => 'raised' in f && 'falls' in f));
  const reward = w.got('bf_reward')[0];
  // A drill pays a part and counts for neither side of the record; the first colours raised are still a feat.
  assert.ok(reward.marks > 0 && reward.marks < 18 && reward.laurels === 0);
  assert.deepEqual(reward.feats, ['firstcolours']);
  assert.equal(reward.record.wins, 0);
  assert.equal(reward.record.renown[0], reward.renown);
  const save = w.saved.find((s) => s.patch?.pvp?.field);
  assert.equal(save.patch.pvp.field.marks, reward.marks);
  // The Colosseum's points are untouched by a day in the vale, and each keeps what the other saved.
  assert.equal(w.p('ann').pvpRating, 1000);
  const merged = sanitizeState(mergeState({ name: 'Ann', pvp: { rating: 1234, wins: 3, losses: 1 } }, save.patch));
  assert.equal(merged.pvp.rating, 1234);
  assert.equal(merged.pvp.field.marks, reward.marks);
  assert.deepEqual(normalizeFieldRecord(merged.pvp.field), merged.pvp.field);
  // Home, and the vale is swept.
  w.pvp.leave(w.p('ann'));
  assert.equal(w.p('ann').zone, 'Oakhollow');
  assert.equal(w.pvp.matches.size, 0);
  assert.equal(w.pvp.champions.size, 0);
});

test('soldiers left to it fight a whole day: they take works, the tally climbs, and somebody wins', () => {
  const w = vale({ opens: 0, hp: 600 });
  w.pvp.field.drill(w.p('ann'), { mode: 'skirmish', side: 0, skill: 'even' });
  const match = w.match();
  const F = match.field;
  let most = 0;
  let raised = false;
  const seen = new Set();
  const started = Date.now();
  w.wait(FIELD_MODES.skirmish.capMs + 5_000, () => {
    if (match.winner !== undefined) return;
    for (const c of w.soldiers()) {
      if (arenaBlocked(FIELD, c.x, c.z, 0.05)) seen.add(`${c.name} stands in something at ${(c.x - C.x).toFixed(1)}, ${(c.z - C.z).toFixed(1)}`);
      if (campClosed(c.pvpTeam, c.x, c.z)) seen.add(`${c.name} is in the other camp`);
      if (Math.abs(c.y - fieldGround(c.x, c.z)) > 2.2) seen.add(`${c.name} is off the ground`);
    }
    most = Math.max(most, holdings(F.works)[0] + holdings(F.works)[1]);
    raised = raised || F.raising.size > 0;
  });
  assert.deepEqual([...seen].slice(0, 5), []);
  assert.ok(raised, 'no soldier ever went to a standard');
  assert.ok(most >= 3, `the companies never held more than ${most} works between them`);
  assert.ok(match.winner === 0 || match.winner === 1, `nobody won: ${F.score}`);
  assert.ok(Math.max(...F.score) > 300, `hardly any gateglass came in: ${F.score}`);
  const fighters = w.got('pvp_result')[0].fighters;
  assert.ok(fighters.some((f) => f.raised > 0) && fighters.some((f) => f.kills > 0), 'a day with no colours raised or nobody felled');
  assert.ok(fighters.some((f) => f.falls > 0));
  assert.ok(Date.now() - started < 60_000, 'a day in the vale takes World 1 too long to run');
});

test('a quartermaster sells for marks to a hunter who stands high enough, once, and gives the marks back if the piece cannot be handed over', async () => {
  const w = vale();
  const ann = w.p('ann');
  const state = { crafted: {} };
  const grants = [];
  w.world.persist.loadCharacter = async () => ({ state: structuredClone(state) });
  w.world.persist.grantOnce = async (r) => { grants.push(r); state.crafted[r.id] = true; return { granted: true }; };
  const item = valeGood('cinderboots');
  const told = () => w.got('bf_record').at(-1);
  // A stranger is turned away, and so is a friend without the marks.
  await w.pvp.field.buy(ann, item.id);
  assert.equal(told().bought.ok, false);
  assert.match(told().bought.message, new RegExp(STANDINGS[item.standing].name));
  ann.pvpField = normalizeFieldRecord({ marks: item.marks - 1, renown: [STANDINGS[item.standing].at, 0] });
  await w.pvp.field.buy(ann, item.id);
  assert.match(told().bought.message, /1 more Vale Mark/);
  assert.equal(grants.length, 0);
  // With the price in hand the piece is theirs, the marks are gone, and the record is saved before the piece is handed over.
  ann.pvpField = normalizeFieldRecord({ marks: item.marks + 5, laurels: 3, renown: [STANDINGS[item.standing].at, 0] });
  await w.pvp.field.buy(ann, item.id);
  assert.equal(told().bought.ok, true);
  assert.equal(told().record.marks, 5);
  assert.equal(told().record.laurels, 3);
  assert.deepEqual(grants.map((g) => [g.kind, g.id, g.amount, g.userId]), [['gear', item.id, 1, 'u-ann']]);
  assert.equal(w.saved.at(-1).patch.pvp.field.marks, 5);
  assert.deepEqual(w.got('reward_snapshot').at(-1).crafted, { [item.id]: true });
  // It is not sold twice.
  ann.pvpField = normalizeFieldRecord({ ...ann.pvpField, marks: 500 });
  await w.pvp.field.buy(ann, item.id);
  assert.match(told().bought.message, /already/);
  assert.equal(ann.pvpField.marks, 500);
  // The other company's stores are shut to someone it does not know.
  await w.pvp.field.buy(ann, 'stormboots');
  assert.match(told().bought.message, /Stormwake/);
  // Arms ask laurels as well.
  ann.pvpField = normalizeFieldRecord({ marks: 500, laurels: 3, renown: [9000, 0] });
  await w.pvp.field.buy(ann, 'cinderblade');
  assert.match(told().bought.message, /Laurels/);
  // A piece the world cannot hand over costs nothing.
  w.world.persist.grantOnce = async () => { throw new Error('down'); };
  await w.pvp.field.buy(ann, 'cindergloves');
  assert.equal(told().bought.ok, false);
  assert.equal(ann.pvpField.marks, 500);
  assert.equal(w.saved.at(-1).patch.pvp.field.marks, 500);
  await w.pvp.field.buy(ann, 'nosuchthing');
  assert.equal(told().bought.ok, false);
  assert.equal(grants.length, 1);
});

test('a title worn from the vale goes out with the hunter, and is told again when it changes', () => {
  const w = vale();
  const ann = w.p('ann');
  ann.pvpField = normalizeFieldRecord({ feats: { veteran: 1 } });
  assert.throws(() => w.pvp.field.wear(ann, 'glasswarden'), /not earned/);
  assert.equal(playerView(ann).title, null);
  const before = quantizedPlayer(ann);
  w.pvp.field.wear(ann, 'veteran');
  assert.equal(w.got('bf_record').at(-1).record.title, 'veteran');
  assert.equal(playerView(ann).title, 'veteran');
  assert.equal(playerPatch(before, quantizedPlayer(ann)).title, 'veteran');
  assert.ok(w.world.dirty.has('ann'));
  const worn = quantizedPlayer(ann);
  w.pvp.field.wear(ann, null);
  assert.equal(playerPatch(worn, quantizedPlayer(ann)).title, null);
});

test('the vale opens at the Colosseum\'s level, and each tier of levels musters by itself', () => {
  const w = vale({ names: ['ann', 'bea', 'cal'], musterMs: 5_000 });
  const level = (id, n) => { for (const s of ['strength', 'agility', 'stamina', 'attack', 'defense', 'spirit']) w.p(id)[`${s}Xp`] = xpForLevel(n, s); };
  level('ann', 34); level('bea', 52); level('cal', 12);
  // Too young for a battle or a drill.
  assert.throws(() => w.pvp.field.enqueue(w.p('cal'), { mode: 'skirmish' }), /opens at level 20/);
  assert.throws(() => w.pvp.field.drill(w.p('cal'), { mode: 'skirmish' }), /opens at level 20/);
  assert.equal(w.p('cal').pvpQueued ?? null, null);
  // Two hunters twenty levels apart wait at the same muster and are not sent in together.
  w.pvp.field.enqueue(w.p('ann'), { mode: 'skirmish', side: 0 });
  w.wait(2_000);
  w.pvp.field.enqueue(w.p('bea'), { mode: 'skirmish', side: 1 });
  assert.deepEqual([w.got('bf_queue', 'ann').at(-1).tier, w.got('bf_queue', 'bea').at(-1).tier], [30, 50]);
  assert.equal(w.got('bf_queue', 'bea').at(-1).waiting, 1, 'each is told who waits in their own tier');
  w.pvp.field.status(w.p('bea'));
  assert.equal(w.got('bf_status', 'bea').at(-1).waiting.skirmish, 1);
  // Ann's muster closes first, on its own clock, and soldiers fill the day; Bea still waits.
  w.wait(3_200);
  const first = [...w.pvp.matches.values()].filter((m) => m.field);
  assert.equal(first.length, 1);
  assert.ok(first[0].fighters.has('ann') && !first[0].fighters.has('bea'));
  assert.equal(w.p('bea').pvpQueued, 'field:skirmish');
  w.wait(2_200);
  const both = [...w.pvp.matches.values()].filter((m) => m.field);
  assert.equal(both.length, 2);
  assert.ok(both.some((m) => m.fighters.has('bea') && !m.fighters.has('ann')));
});

test('audit: Glassfall Vale drops the whole party ticket when a teammate leaves before muster', () => {
  const party = ['ann','bob'];
  const w = vale({names: [...party], party});
  w.pvp.field.enqueue(w.p('ann'), {mode:'skirmish'});
  party.pop();
  w.wait(6000);
  for (const id of ['ann','bob']) {
    assert.ok(!w.p(id).pvpQueued && !w.p(id).pvpMatchId);
    assert.equal(w.got('bf_queue', id).at(-1).status, 'cancelled');
  }
});
