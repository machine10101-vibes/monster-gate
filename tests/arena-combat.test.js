import test from 'node:test';
import assert from 'node:assert/strict';
import { CHAIN_MS, GUARD, WEAPON_WAYS } from '../src/data/arenaBlows.js';
import { ArenaCombat } from '../src/systems/arenaCombat.js';
import { GEAR } from '../src/data/catalog.js';
import { CHAMPION_SKILLS } from '../src/data/champions.js';
import { howRules, keysOf } from '../src/ui/coliseumHow.js';
import { stateIcon } from '../src/ui/coliseumIcons.js';
import { advice } from '../src/ui/coliseumStory.js';
import { ARENA_STATES } from '../src/data/arenaSkills.js';

const arm = (wtype) => ({ ...GEAR.find((g) => g.wtype === wtype), kind: WEAPON_WAYS[wtype].hits ? 'melee' : 'ranged' });

/** A hunter in a match, with a clock the test turns. `craft` false is a World 1 from before blows had weight. */
function hunter({ craft = true, wtype = 'onesword' } = {}) {
  const w = { t: 10_000, sent: [], hurry: 0 };
  const player = { pos: { x: 0, y: 0, z: 0 }, knock: { set(...v) { w.knock = v; } } };
  const coliseum = {
    me: 'me', match: { id: 'm', ...(craft ? { craft: 1 } : {}) }, fighting: true, picked: null,
    game: { sel: 0, items: [arm(wtype)], player },
    skills: { get hurry() { return w.hurry; }, hidden: () => false },
    mmo: { sendPvp: (type, data = {}) => w.sent.push({ type, ...data }) },
    at: { foe: { x: 0, y: 0, z: 2 }, far: { x: 12, y: 0, z: 0 } },
    whereIs(id) { return id === 'me' ? player.pos : this.at[id] || null; },
    fighter: (id) => ({ id }),
    foe() { return this.at.foe; },
  };
  w.c = new ArenaCombat(coliseum);
  w.coliseum = coliseum;
  w.item = coliseum.game.items[0];
  w.hold = (wtype) => { w.item = coliseum.game.items[0] = arm(wtype); };
  w.wait = (ms) => { w.t += ms; };
  /** One strike as soon as the weapon is ready. */
  w.strike = () => { w.wait(Math.max(0, w.c.wait())); return w.c.struck('foe'); };
  return w;
}
const real = performance.now;
const clocked = (name, body) => test(name, () => {
  let w = null;
  performance.now = () => (w ? w.t : 10_000);
  try { body((o) => { w = hunter(o); return w; }); } finally { performance.now = real; }
});

clocked('three strikes in a row, each when its own weapon is ready', (start) => {
  for (const wtype of ['dagger', 'onesword', 'twohammer']) {
    const w = start({ wtype });
    const way = WEAPON_WAYS[wtype];
    assert.deepEqual([w.strike(), w.strike(), w.strike(), w.strike()], [0, 1, 2, 0], wtype);
    assert.equal(w.c.ready(), false);
    w.wait(way.gaps[0] - 5);
    assert.equal(w.c.ready(), false, 'never asked for before World 1 would take it');
    w.wait(40);
    assert.equal(w.c.ready(), true);
    assert.equal(w.c.next(), 1);
    assert.equal(w.c.steps, 1);
    assert.ok(w.c.follow > 0.9);
    w.wait(CHAIN_MS);
    assert.deepEqual([w.c.next(), w.c.steps, w.c.follow], [0, 0, 0], 'left too long, it begins again');
    // The blade is there when World 1 says it is.
    for (let i = 0; i < 3; i++) assert.ok(Math.abs(w.c.swingFor(w.item, i, 0.5) * 0.5 * 1000 - way.lands[i]) < 1e-6);
    assert.equal(w.c.reach(), way.reach);
  }
});

clocked('another weapon in hand begins at its own first strike', (start) => {
  const w = start();
  w.strike(); w.strike();
  w.hold('dagger');
  assert.equal(w.c.next(), 0);
  assert.equal(w.strike(), 0);
  w.hold('longbow');
  w.wait(3000);
  w.strike();
  assert.deepEqual([w.c.steps, w.c.follow, w.c.next()], [0, 0, 0], 'a bow has no three');
});

clocked('what World 1 says of a strike puts the count right', (start) => {
  const w = start();
  w.strike(); w.strike();
  // The first came to nothing there, so what looked like the second was their first.
  assert.equal(w.c.next(), 2);
  w.c.settled({ attacker: 'me', target: 'foe', step: 0 });
  assert.equal(w.c.next(), 2, 'told of the first, it still waits to hear of the second');
  w.c.settled({ attacker: 'me', target: 'foe', step: 0 });
  assert.equal(w.c.next(), 1);
  // A strike turned down for being out of reach counts for nothing; the one before it still does.
  w.strike();
  w.c.refused('pvp_range');
  assert.equal(w.c.next(), 1);
  // Nor does one a hair too soon, which may be asked for again at once.
  w.strike();
  assert.equal(w.c.ready(), false);
  w.c.refused('pvp_cooldown');
  assert.deepEqual([w.c.next(), w.c.ready()], [1, true]);
  // A step or a skill turned down says nothing of the strike.
  w.strike();
  w.c.refused('pvp_bounds');
  assert.equal(w.c.steps, 2);
  w.c.refused('pvp_sight');
  // Stunned, the count is lost.
  w.c.unchain();
  w.wait(700);
  assert.equal(w.c.next(), 0);
  // Somebody else's blow is none of this hunter's business.
  w.strike();
  w.c.settled({ attacker: 'foe', target: 'me', step: 2 });
  assert.equal(w.c.steps, 1);
});

clocked('a press that comes a breath too soon is kept, and struck the moment the weapon is ready', (start) => {
  const w = start();
  w.strike();
  w.wait(150);
  w.c.early(w.item);
  assert.equal(w.c.press, null, 'far too soon is not');
  w.wait(300);
  w.c.early(w.item);
  assert.equal(w.c.due(), null);
  w.wait(Math.max(0, w.c.wait()));
  assert.equal(w.c.due(), w.item);
  assert.equal(w.c.due(), null, 'once');
  w.strike();
  w.wait(w.c.wait() - 200);
  w.c.early(w.item);
  w.hold('dagger');
  w.wait(300);
  assert.equal(w.c.due(), null, 'not with another weapon in hand');
});

clocked('the guard is told of when it changes, with which way it faces and whether it was timed', (start) => {
  const w = start();
  w.c.key(true);
  w.c.hold(true, 1.2);
  w.c.hold(true, 1.4);
  assert.deepEqual(w.sent, [{ type: 'pvp_guard', on: true, yaw: 1.2 }]);
  w.c.key(false);
  w.c.hold(false);
  w.c.key(true);
  w.c.hold(true, 0);
  assert.equal(w.sent.length, 2, 'beating the key does not raise it over and over');
  w.wait(400);
  w.c.key(true);
  w.c.hold(true, 0);
  assert.deepEqual(w.sent.at(-1), { type: 'pvp_guard', on: true, yaw: 0, held: true });
  // World 1 brings it down for a skill: held still, it is asked for again.
  w.c.onGuard({ id: 'me', up: false, meter: 80 });
  w.wait(400);
  w.c.hold(true, 0);
  assert.equal(w.sent.length, 4);
});

clocked('a guard mends by the same rule on every screen, and a broken one says for how long', (start) => {
  const w = start();
  assert.deepEqual([w.c.guard('foe').up, w.c.guard('foe').meter], [false, 100]);
  w.c.onGuard({ id: 'foe', up: true, meter: 40 });
  w.wait(1000);
  assert.equal(w.c.guard('foe').meter, 40, 'not while it is up');
  w.c.onGuard({ id: 'foe', up: false, meter: 40, rest_ms: 500 });
  w.wait(500);
  assert.equal(w.c.guard('foe').meter, 40);
  w.wait(1000);
  assert.equal(w.c.guard('foe').meter, 40 + GUARD.back);
  w.c.onGuard({ id: 'me', up: false, meter: 0, broken_ms: GUARD.brokenMs });
  w.wait(1000);
  assert.deepEqual([w.c.guard('me').broken, w.c.mayGuard()], [GUARD.brokenMs - 1000, false]);
  w.wait(GUARD.brokenMs);
  assert.equal(w.c.mayGuard(), true);
});

clocked('a finisher is seen coming, and the guard turns to meet it', (start) => {
  const w = start();
  w.c.onWind({ id: 'far', target: 'me', ms: 600 });
  w.wait(450);
  assert.deepEqual(w.c.coming(), [{ id: 'far', left: 150, k: 0.75 }]);
  assert.ok(Math.abs(w.c.facing() - Math.PI / 2) < 1e-9, 'at whoever has it on the way, not at whoever is nearest');
  assert.deepEqual(w.c.coming('foe'), []);
  w.c.settled({ attacker: 'far', target: 'me', step: 2 });
  assert.deepEqual([w.c.coming(), w.c.facing()], [[], 0]);
  w.c.onWind({ id: 'far', target: 'me', ms: 600 });
  w.c.onWind({ id: 'far', ms: 0 });
  assert.deepEqual(w.c.coming(), [], 'they rolled out of it');
  w.c.onPush({ x: 0, z: 2 });
  assert.deepEqual(w.knock.map((v) => v > 0), [false, false, true]);
});

clocked('a World 1 that knows none of this is fought as before', (start) => {
  const w = start({ craft: false });
  assert.equal(w.c.reach(), 4.5);
  assert.deepEqual([w.strike(), w.strike(), w.strike()], [0, 0, 0]);
  assert.equal(w.c.steps, 0);
  assert.ok(w.c.wait() > 640);
  assert.equal(w.c.swingFor(w.item, 0, 0.5), 0);
  w.c.hold(true, 0);
  assert.deepEqual(w.sent, []);
  w.hold('longbow');
  assert.equal(w.c.reach(), 13);
});

test('the board says how to fight in plain words, with the hunter’s own keys', (t) => {
  const page = globalThis.document;
  globalThis.document = { createElement: () => ({ getContext: () => null, toDataURL: () => 'data:,' }) };
  t.after(() => { if (page) globalThis.document = page; else delete globalThis.document; });
  const binds = { keysFor: (id) => ({ attack: ['KeyJ'], evade: ['Space'], shield: ['ShiftLeft'] })[id] };
  const desk = keysOf({ input: { binds } });
  const touch = keysOf({ input: { touch: true } });
  assert.match(desk.strike, /left mouse button or J/);
  assert.match(touch.guard, /shield button/);
  const rules = howRules(desk);
  assert.equal(rules.length, 6);
  for (const r of rules) assert.ok(stateIcon(r.icon), `${r.title} has no picture`);
  assert.ok(rules.some((r) => r.line.includes('Shift')) && rules.some((r) => r.line.includes('Space')));
  // Everything that can be on a fighter has its picture over them.
  for (const s of Object.keys(ARENA_STATES)) assert.ok(stateIcon(s), `${s} has no picture`);
});

test('a hunter who never raised a guard is told of it, by a World 1 that has one', () => {
  const me = { id: 'me', team: 0, strikes: 20, hits: 18, casts: 4, evades: 3, shrines: 1, hurt_by: [{ k: 'strike', n: 90, hits: 9 }] };
  const result = (more) => ({ winner: 1, fighters: [{ ...me, ...more }, { id: 'foe', team: 1, shrines: 0 }] });
  const keys = { strike: 'J', evade: 'Space', guard: 'Shift' };
  assert.doesNotMatch(advice(result({}), 'me', keys), /guard/, 'an older World 1 says nothing of guards');
  assert.match(advice(result({ guards: 0, perfects: 0 }), 'me', keys), /Hold Shift/);
  assert.doesNotMatch(advice(result({ guards: 1, perfects: 0 }), 'me', keys), /guard/);
  assert.equal(CHAMPION_SKILLS.length, 3);
  for (const s of CHAMPION_SKILLS) assert.ok(s.guard >= 0 && s.parry >= 0 && s.guard <= 1, s.id);
});
