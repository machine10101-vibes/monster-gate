import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { Monster } from '../src/entities/monsters.js';
import { FX } from '../src/engine/fx.js';
import { monsterEvents } from '../src/entities/monsterDice.js';
import { monsterView } from '../server/protocol.js';

// Two hunters' screens watching the same World 1 monster: each has its own game, its own Monster and its own
// Math.random. Fed the same server states at the same world times, they must draw the same particles.

const quiet = () => new Proxy({}, { get: () => () => {} });

function screen() {
  const fx = Object.assign(Object.create(FX.prototype), { particles: [] });
  fx.telegraph = () => ({ mesh: new THREE.Object3D(), active: true });
  fx.cancelTelegraph = () => {};
  const vfxLog = [];
  const vfx = new Proxy({}, {
    get: (_, k) => (k === 'n' ? (n) => n : (...a) => {
      // What a trail hangs on is a part of the model: each screen has its own copy of that.
      vfxLog.push([k, JSON.parse(JSON.stringify(a, function (key, v) {
        return this[key]?.isObject3D ? 'model' : v;
      }))]);
    }),
  });
  fx.vfx = vfx;
  const game = {
    scene: new THREE.Scene(),
    world: { heightAt: () => 0, realm: 'over', playable: () => true, zoneAt: () => 0, onDock: () => false, resolve() {} },
    fx,
    vfx,
    vfxLog,
    audio: quiet(),
    hud: quiet(),
    screenOf: () => [0, 0, false],
    shake() {},
    punch() {},
    slowmo() {},
    onMonsterKilled() {},
    strikeMonster() {},
    player: { pos: { x: 400, y: 0, z: 400 }, dead: false },
    mmo: { entities: { monsters: [] } },
    time: 0,
  };
  return game;
}

/** Runs `fn` with this screen's own Math.random and World 1 clock at `T` seconds. */
function at(T, rnd, fn) {
  const now = Date.now;
  const random = Math.random;
  Date.now = () => T * 1000;
  Math.random = rnd;
  try {
    return fn();
  } finally {
    Date.now = now;
    Math.random = random;
  }
}

/** A different stream of Math.random on each screen, so any roll left on its own dice shows up as a difference. */
const own = (seed) => {
  let s = seed;
  return () => ((s = (s * 16807) % 2147483647) / 2147483647);
};

function watch(type, seed, id = 42) {
  const game = screen();
  const rnd = own(seed);
  const m = at(1000, rnd, () => new Monster(game, type, 10, 10));
  m.serverId = id;
  m.serverAuthoritative = true;
  game.monsters = [m];
  return { game, m, rnd };
}

function tell(s, T, state) {
  const row = { id: s.m.serverId, type: s.m.type, x: 10, y: 0, z: 10, yaw: 0.4, hp: state.hp ?? s.m.maxHp, maxHp: s.m.maxHp, ...state };
  s.game.mmo.entities.monsters = [row];
  at(T, s.rnd, () => s.m.applyServerState(row));
}

function run(s, from, to, dt) {
  for (let T = from; T < to - 1e-9; T += dt) at(T, s.rnd, () => s.m.update(dt));
}

const particles = (s) => s.game.fx.particles.map((p) => ({ ...p }));

test('a boss skill throws the same spray on two screens', () => {
  const a = watch('bellwarden', 11);
  const b = watch('bellwarden', 977);
  for (const s of [a, b]) {
    tell(s, 1000, { state: 'spraywind', sq: 5 });
    run(s, 1000, 1001, 1 / 60);
    tell(s, 1001, { state: 'spray', sq: 6 });
    run(s, 1001, 1001.5, 1 / 60);
  }
  assert.ok(a.game.fx.particles.length > 26, 'the volley and the drips were drawn');
  assert.deepEqual(particles(a), particles(b));
  assert.deepEqual(a.game.vfxLog, b.game.vfxLog);
});

test('a strike with ground-bursting thorns lays the same thorns everywhere', () => {
  const a = watch('velthra', 3);
  const b = watch('velthra', 4242);
  for (const s of [a, b]) {
    tell(s, 2000, { state: 'thornswind', sq: 8 });
    run(s, 2000, 2000.6, 1 / 30);
    tell(s, 2000.6, { state: 'thorns', sq: 9 });
    run(s, 2000.6, 2001, 1 / 30);
  }
  const prisms = (s) => s.game.vfxLog.filter(([k]) => k === 'prism');
  assert.ok(prisms(a).length > 5, 'the thorns came up');
  assert.deepEqual(prisms(a), prisms(b));
  assert.deepEqual(particles(a), particles(b));
});

test('another strike moment has other dice: the next windup is not a repeat', () => {
  const a = watch('bellwarden', 11);
  const b = watch('bellwarden', 11);
  tell(a, 1000, { state: 'spray', sq: 6 });
  tell(b, 1000, { state: 'spray', sq: 12 });
  assert.notDeepEqual(particles(a), particles(b));
});

test('a monster falls the same way and dissolves into the same motes on two screens', () => {
  const a = watch('cursedpirate', 5, 77);
  const b = watch('cursedpirate', 31337, 77);
  for (const s of [a, b]) {
    tell(s, 3000, { state: 'chase', sq: 20 });
    // Long enough about for both screens to have him in the same pose, whatever he was made in.
    run(s, 3000, 3005, 1 / 60);
    tell(s, 3005, { state: 'chase', sq: 20, hp: 0 });
    run(s, 3005, 3007.8, 1 / 60);
  }
  assert.equal(a.m.dead, true);
  assert.equal(a.m.deadSide, b.m.deadSide, 'the same side to fall on');
  const bones = (s) => s.m.boneFall.all.map((x) => [x.vel, x.w, x.o.position, x.o.quaternion].flatMap((v) => v.toArray()));
  assert.ok(bones(a).length > 5, 'the skeleton came apart');
  assert.ok(a.m.boneFall.all.every((x) => x.free), 'all of it');
  bones(a).forEach((x, i) => x.forEach((v, j) => assert.ok(Math.abs(v - bones(b)[i][j]) < 1e-3, 'the bones fly the same way')));
  assert.deepEqual(particles(a), particles(b));
});

test('a monster sways at the same point of its idle on screens that met it at different times', () => {
  const a = watch('boar', 1, 9);
  const b = watch('boar', 2, 9);
  tell(a, 4000, { state: 'idle', sq: 1 });
  run(a, 4000, 4003, 1 / 60);
  tell(b, 4002, { state: 'idle', sq: 1 });
  run(b, 4002, 4003, 1 / 45);
  for (const s of [a, b]) at(4003, s.rnd, () => s.m.update(1 / 60));
  assert.ok(Math.abs((a.m.t + a.m.phase) - (b.m.t + b.m.phase)) < 1e-6);
});

test('a steady emitter gives the same particles whatever each screen\'s frame rate', () => {
  const m = { serverId: 5 };
  const fast = [];
  const slow = [];
  for (let T = 50; T < 51; T += 1 / 144) for (const e of monsterEvents(m, 'drip', 14, true, T)) fast.push([e.k, e.R()]);
  const n = { serverId: 5 };
  for (let T = 50; T < 51; T += 1 / 30) for (const e of monsterEvents(n, 'drip', 14, true, T)) slow.push([e.k, e.R()]);
  assert.ok(fast.length >= 13);
  assert.deepEqual(fast, slow);
  // A quiet emitter does not save up a burst for when it speaks again.
  const q = { serverId: 5 };
  monsterEvents(q, 'boil', 40, true, 60);
  assert.ok(monsterEvents(q, 'boil', 40, true, 61).length <= 1);
});

test('the World 1 server counts a monster\'s state changes, the same for every hunter it tells', () => {
  const mon = { id: 'm1', type: 'boar', state: 'idle', hp: 10, maxHp: 10 };
  const first = monsterView(mon).sq;
  assert.equal(monsterView(mon).sq, first, 'telling a second hunter does not count again');
  mon.state = 'windup';
  const wind = monsterView(mon).sq;
  assert.equal(wind, first + 1);
  assert.equal(monsterView(mon).sq, wind);
  mon.state = 'attack';
  assert.equal(monsterView(mon).sq, wind + 1);
});

test('a fallen monster does not play its last strike again when the server speaks of it once more', () => {
  const s = watch('bellwarden', 8, 55);
  tell(s, 5000, { state: 'spray', sq: 4 });
  tell(s, 5000.1, { state: 'spray', sq: 4, hp: 0 });
  const after = s.game.fx.particles.length;
  tell(s, 5000.2, { state: 'spray', sq: 4, hp: 0 });
  assert.equal(s.m.state, 'dead');
  assert.equal(s.game.fx.particles.length, after, 'no second volley from the corpse');
});

test('a windup heard late on one screen is posed from when World 1 began it', async () => {
  const { syncWorldClock, resetWorldClock } = await import('../src/world/worldClock.js');
  const a = watch('slime', 3);
  const b = watch('slime', 99);
  try {
    at(999, Math.random, () => syncWorldClock(999000, null, 999000));
    tell(a, 1000.05, { state: 'windup', sa: 1000000, sq: 7 });
    tell(b, 1000.3, { state: 'windup', sa: 1000000, sq: 7 });
    assert.ok(Math.abs(a.m.t - 0.05) < 1e-6, `A ${a.m.t}`);
    assert.ok(Math.abs(b.m.t - 0.3) < 1e-6, `B ${b.m.t}`);
    // A start time that makes no sense (far off) is ignored rather than jumping the pose.
    tell(a, 1010, { state: 'chase', sa: 1000000, sq: 8 });
    assert.equal(a.m.t, 0);
  } finally {
    resetWorldClock();
  }
});

test('World 1 tells when a monster\'s state began, once per change', () => {
  const m = { id: 'm1', type: 'slime', state: 'chase', hp: 5, maxHp: 5, x: 0, y: 0, z: 0 };
  assert.equal(monsterView(m, 1000).sa, 1000);
  assert.equal(monsterView(m, 1500).sa, 1000, 'the same state keeps its start');
  m.state = 'windup';
  assert.equal(monsterView(m, 2000).sa, 2000);
});
