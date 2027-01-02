import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { BOSS_SPECIALS, inMark, specialIn, specialPath, specialWind } from '../src/data/bossSpecials.js';
import { BODY, RIG } from '../src/entities/bossSpecialPoses.js';
import { SHOWS } from '../src/entities/bossSpecialFx.js';
import { DEFS } from '../src/entities/monsters.js';
import { joints, near, screen } from './support/monsterScreen.js';

/**
 * The signature attack of every instance boss (src/data/bossSpecials.js) as a hunter's screen plays it: World 1 says
 * which state the boss is in and where the attack is aimed, and every screen lays the same marks and shows the same thing.
 */

const TYPES = Object.keys(BOSS_SPECIALS);
/** The boss of every instance in the game, and the lesser ones of the two that give theirs one too. */
const INSTANCE_BOSSES = [
  'giantbudgedragon', 'darksycledragon', 'volcanum', 'yetiking', 'grandiose', 'sobekar', 'pirateking', 'darkprince', 'blackrockking', 'cyclopsking', 'magmalord',
  'giantrat', 'pittyrant', 'greatsphinx', 'holyjuggernaut', 'shadowking', 'varkarn', 'morrowgaunt', 'bellwarden', 'velthra', 'skyrend', 'quagmaw', 'grimthresh', 'sunwyrm', 'undyinglord',
  'strongman', 'dapplegrin', 'pennyseer', 'farrows', 'ringmaster', 'foldedknight', 'inkblot', 'paperqueen', 'cranewyrm', 'unfinished',
  'vaelith', 'oruyen', 'karthoum',
];
const spOf = (sp, n = 1) => [0, 0, 0, 0, sp.move?.d || 8, n];

/** The attack from the idle before it to the rest after it. `each` is called on every frame with the strike's clock. */
function play(s, sp, each = () => {}, n = 1, T0 = 5000) {
  const DT = 1 / 60;
  let T = T0;
  const run = (secs, base) => {
    for (let t = 0; t < secs - 1e-6; t += DT) {
      T += DT;
      s.frame(T, DT);
      each(base + t + DT);
    }
  };
  s.tell(T, { state: 'idle' });
  run(0.5, -99);
  s.tell(T, { state: `${sp.name}wind`, sp: spOf(sp, n) });
  run(sp.wind, -sp.wind);
  const b = { x: 0, z: 0, yaw: 0, ax: 0, az: spOf(sp)[4] };
  const [x, z] = specialPath(sp, b, sp.strike);
  s.tell(T, { state: sp.name, x, z });
  run(sp.strike, 0);
  s.tell(T, { state: 'recover' });
  run(1.8, sp.strike);
  return T;
}

test('every instance boss has one, with a name of its own', () => {
  assert.deepEqual([...TYPES].sort(), [...INSTANCE_BOSSES].sort());
  assert.equal(new Set(TYPES.map((t) => BOSS_SPECIALS[t].name)).size, TYPES.length);
  assert.equal(new Set(TYPES.map((t) => BOSS_SPECIALS[t].title)).size, TYPES.length);
  for (const type of TYPES) {
    assert.ok(DEFS[type], type);
    assert.ok(BODY[type] || RIG[type], `${type} moves in it`);
    assert.ok(SHOWS[type]?.land, `${type}'s marks land with something`);
  }
});

test('the marks of each can be seen coming, all land within the strike, and leave somewhere to stand', () => {
  for (const type of TYPES) {
    const sp = BOSS_SPECIALS[type];
    const marks = sp.marks({ x: 0, z: 0, yaw: 0, ax: 0, az: sp.move?.d || 8 });
    assert.ok(specialWind(sp, true) >= 0.8, `${type}: time to see it`);
    assert.ok(marks.length >= 1 && marks.length <= 13);
    for (const k of marks) assert.ok(k.at >= 0 && k.at < sp.strike, `${type}: ${k.at}`);
    // From where any hunter stands, a few steps reach a spot that is clear when their first mark lands.
    const first = Math.min(...marks.map((k) => k.at));
    for (const [px, pz] of [[0, 4], [0, 8], [3, 6], [-4, 3]]) {
      const due = Math.min(...marks.filter((k) => inMark(k, px, pz)).map((k) => k.at), Infinity);
      if (due === Infinity) continue;
      const reach = (specialWind(sp, true) + Math.max(first, due)) * 6.5;
      const clear = Array.from({ length: 24 }, (_, i) => (i / 24) * Math.PI * 2).some((a) => [1, 2, 4, 6, 8, 10, 12].filter((r) => r <= reach).some((r) => !marks.some((k) => Math.abs(k.at - due) < 0.2 && inMark(k, px + Math.cos(a) * r, pz + Math.sin(a) * r))));
      assert.ok(clear, `${type}: a hunter at ${px}, ${pz} can get out of it`);
    }
    assert.equal(specialIn(type, `${sp.name}wind`).phase, 'wind');
    assert.equal(specialIn(type, sp.name).phase, 'strike');
    assert.equal(specialIn(type, 'attack'), null);
  }
});

for (const type of TYPES) {
  test(`${type}: ${BOSS_SPECIALS[type].title} plays out the same on two screens and leaves nothing behind`, () => {
    const sp = BOSS_SPECIALS[type];
    const total = sp.marks({ x: 0, z: 0, yaw: 0, ax: 0, az: 8 }).length;
    const watch = (seed) => {
      const s = screen(type, seed);
      let laid = 0;
      let moved = 0;
      let failed = null;
      let still = null;
      const T = play(s, sp, (at) => {
        failed ||= s.m.special?.failed;
        if (at < -90) still = joints(s.m);
        laid = Math.max(laid, s.marks());
        if (Math.abs(at - 0.02) < 0.01 || Math.abs(at + 0.1) < 0.01) moved = Math.max(moved, ...joints(s.m).map((v, i) => Math.abs(v - still[i]) || 0));
        assert.ok(joints(s.m).every(Number.isFinite), `${type} at ${at}`);
      });
      if (failed) throw failed;
      assert.equal(laid, total, 'every mark is on the ground at once');
      assert.ok(moved > 0.3, `it moves (${moved})`);
      // Two seconds on, all of it is gone and the boss stands as before.
      for (let t = 0; t < 2; t += 1 / 60) s.frame(T + t);
      assert.equal(s.m.special, null);
      assert.equal(s.marks(), 0);
      assert.equal(s.actors.length, 0, 'nothing it threw is still flying');
      for (const part of ['sword', 'scythe']) assert.notEqual(s.m.model.parts[part]?.visible, false, `its ${part} is in its hand`);
      assert.equal(s.m.specialAdds?.length || 0, 0);
      return s.log;
    };
    const [a, b] = [watch(7), watch(99)];
    assert.ok(a.length > 20, `${a.length} effects`);
    // The same things in the same order; what comes off a moving hand may differ by the width of a finger, as the
    // hand's own sway does.
    assert.deepEqual(a.map(([k]) => k), b.map(([k]) => k));
    a.forEach(([k, args], i) => near(args, b[i][1], `${k} (${i})`));
  });
}

test('a cast begins when World 1 sends where it is aimed, and never twice', () => {
  const sp = BOSS_SPECIALS.yetiking;
  const s = screen('yetiking', 3);
  const T = play(s, sp);
  const first = s.m.specialCast;
  assert.ok(first);
  // The next windup's state can come before its `sp`: the row still holds the last cast's.
  s.tell(T + 1, { state: `${sp.name}wind` });
  s.frame(T + 1.02);
  assert.equal(s.m.special, null);
  s.tell(T + 1.05, { state: `${sp.name}wind`, sp: spOf(sp, 2), sa: Math.round((T + 1) * 1000) });
  s.frame(T + 1.07);
  assert.ok(s.m.special);
  assert.ok(Math.abs(s.m.special.s + sp.wind - 0.07) < 0.05, 'and it is as far on as World 1 is');
});

test('photo mode shows no marks, as it shows no other warning', () => {
  const sp = BOSS_SPECIALS.greatsphinx;
  const s = screen('greatsphinx', 3);
  s.tell(5000, { state: `${sp.name}wind`, sp: spOf(sp) });
  for (let i = 1; i < 30; i++) s.frame(5000 + i / 60);
  assert.ok(s.marks() > 0);
  s.game.fx.photoMode = true;
  s.frame(5000.52);
  assert.equal(s.marks(), 0);
});

test('stunned out of it, the marks go and nothing lands', () => {
  const sp = BOSS_SPECIALS.cyclopsking;
  const s = screen('cyclopsking', 3);
  s.tell(5000, { state: `${sp.name}wind`, sp: spOf(sp) });
  for (let i = 1; i < 30; i++) s.frame(5000 + i / 60);
  assert.equal(s.marks(), 4);
  s.log.length = 0;
  s.tell(5000.5, { state: 'recover' });
  for (let i = 1; i < 90; i++) s.frame(5000.5 + i / 60);
  assert.equal(s.marks(), 0);
  assert.equal(s.m.special, null);
  assert.ok(!s.log.some(([k]) => k === 'crack'));
});

test('a boss taken off the screen takes along what it had put in the world', () => {
  // Quagmaw's pools of bog, Skyrend's storm marks, Grimthresh's bale in flight, Morrowgaunt's ghosts.
  const COUNT = (s) => { let n = 0; s.game.scene.traverseVisible((o) => { if (o.isMesh) n++; }); return n; };
  // Stopped at the moment each has it out: [type, attack, seconds into its windup, seconds into its strike].
  for (const [type, skill, wind, strike] of [['quagmaw', 'spit', 1, 2.4], ['skyrend', 'storm', 0.6, 0], ['grimthresh', 'bale', 0.8, 0], ['morrowgaunt', 'charge', 1, 0.3]]) {
    const s = screen(type, 3);
    const out = () => {
      s.m.obj.visible = false;
      return COUNT(s);
    };
    s.frame(5000);
    const before = out();
    s.tell(5000, { state: `${skill}wind` });
    for (let t = 0; t < wind; t += 1 / 60) s.frame(5000 + t);
    if (strike) s.tell(5000 + wind, { state: skill, x: 0, z: 6 });
    for (let t = 0; t < strike; t += 1 / 60) s.frame(5000 + wind + t);
    assert.ok(out() > before, `${type} has something out in the world`);
    s.m.dispose();
    assert.equal(COUNT(s), before, `${type} leaves nothing`);
  }
});

test('a boss that falls in the middle of it takes it along', () => {
  for (const type of ['blackrockking', 'grimthresh', 'sobekar', 'pirateking']) {
    const sp = BOSS_SPECIALS[type];
    const s = screen(type, 3);
    s.tell(5000, { state: `${sp.name}wind`, sp: spOf(sp) });
    for (let i = 1; i < 60; i++) s.frame(5000 + i / 60);
    s.tell(5001, { state: sp.name });
    for (let i = 1; i < 24; i++) s.frame(5001 + i / 60);
    assert.ok(s.m.special);
    s.tell(5001.5, { state: 'dead', hp: 0 });
    for (let i = 1; i < 10; i++) s.frame(5001.5 + i / 60);
    assert.equal(s.m.special, null);
    assert.equal(s.marks(), 0);
    assert.equal(s.m.model.root.position.x, 0);
    for (const part of ['sword', 'scythe']) assert.notEqual(s.m.model.parts[part]?.visible, false);
  }
});
