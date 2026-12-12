import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { cloudClock, resetWorldClock, syncWorldClock, worldHour, worldMs, worldClockSynced, HOUR_S } from '../src/world/worldClock.js';
import { graze, hash01, nearestHunter, NPC, Butterfly, Cow } from '../src/entities/ambient.js';
import { RemoteHunter } from '../src/entities/remote.js';
import { applyAct, captureAct, cleanAct, WARP_JUMP } from '../src/net/hunterAct.js';
import { SnapshotBuffer } from '../src/net/worldView.js';
import { localOnlyMonster, MmoClient } from '../src/net/mmo.js';
import { readFileSync } from 'node:fs';

const src = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');

test('two screens with different clocks read the same hour and the same clouds off the world clock', () => {
  const server = 1_765_000_000_000;
  // Ann's browser clock is four minutes fast, Bea's is a minute slow; both just heard from the world.
  resetWorldClock();
  syncWorldClock(server, null, server + 240_000);
  const ann = { hour: worldHour(worldMs(server + 240_000 + 5_000)), cloud: cloudClock(worldMs(server + 240_000 + 5_000)) };
  resetWorldClock();
  syncWorldClock(server, null, server - 60_000);
  const bea = { hour: worldHour(worldMs(server - 60_000 + 5_000)), cloud: cloudClock(worldMs(server - 60_000 + 5_000)) };
  assert.ok(worldClockSynced());
  assert.ok(Math.abs(ann.hour - bea.hour) < 1e-9);
  assert.ok(Math.abs(ann.cloud - bea.cloud) < 1e-6);
  // A day still lasts twenty minutes, an hour fifty seconds.
  assert.ok(Math.abs(((worldHour(HOUR_S * 1000 * 3) - worldHour(0) + 24) % 24) - 3) < 1e-9);
  assert.ok(cloudClock(server) >= 0 && cloudClock(server) < 3600, 'cloud time stays small for the shader');
  resetWorldClock();
});

test('a pong halves out the round trip, and a slow pong does not undo a good one', () => {
  resetWorldClock();
  const server = 2_000_000_000_000;
  // Sent at local 1000, answered at server time `server`, heard at local 1100: the server is 50 ms behind the reply.
  syncWorldClock(server, 1000, 1100);
  assert.equal(worldMs(1100), server + 50);
  syncWorldClock(server + 10_000, 2000, 4000);
  assert.equal(worldMs(1100), server + 50, 'a two-second round trip says less than a 100 ms one');
  resetWorldClock();
});

test('no one can skip the hour on their own screen any more', () => {
  assert.doesNotMatch(src('../src/ui/hud.js'), /set-time|Skip \+3h/);
  assert.match(src('../src/main.js'), /this\.sky\.setHour\(worldHour\(\)\)/);
  assert.match(src('../src/main.js'), /this\.sky\.update\(dt, cloudClock\(\)/);
});

test('grazing is a pure function of the world clock and stays in its box', () => {
  for (let T = 0; T < 600; T += 0.37) {
    const a = graze(42, 10, 20, 6, 3, T, { period: 11, walk: 4.5, speed: 0.5 });
    const b = graze(42, 10, 20, 6, 3, T, { period: 11, walk: 4.5, speed: 0.5 });
    assert.deepEqual(a, b);
    assert.ok(Math.abs(a.x - 10) <= 6 + 1e-9 && Math.abs(a.z - 20) <= 3 + 1e-9);
  }
  // It stands still for the rest of each period.
  const k = graze(7, 0, 0, 5, 5, 1000, { period: 10, walk: 2 });
  let still = 0;
  for (let T = 1000; T < 1010; T += 0.5) {
    const g = graze(7, 0, 0, 5, 5, T, { period: 10, walk: 2 });
    if (!g.moving) still++;
  }
  assert.ok(still >= 14, 'mostly standing');
  assert.ok(Number.isFinite(k.x));
  assert.notEqual(hash01(1, 2, 3), hash01(1, 2, 4));
});

const scene = () => new THREE.Scene();
function stubGame(extra = {}) {
  const world = {
    npcSpots: { roamer: { x: 0, z: 0 } },
    heightAt: () => 3,
    resolve: (pos) => {
      // A wall along x = 5, from z = -2 to z = 2.
      if (Math.abs(pos.x - 5) < 0.6 && Math.abs(pos.z) < 2) pos.x = pos.x < 5 ? 4.4 : 5.6;
      return pos;
    },
    canStep: () => true,
    circle: () => {},
  };
  return {
    world,
    scene: scene(),
    player: { pos: new THREE.Vector3(50, 3, 50), dead: false },
    remotes: new Map(),
    hud: { plate: () => null, placePlate: () => {} },
    screenOf: () => [0, 0, false],
    journal: null,
    ...extra,
  };
}
const ROAMER = { id: 'roamer', name: 'Rook', title: 'Citizen', spot: 'roamer', yaw: 0, roam: [{ x0: -8, z0: -8, x1: 8, z1: 8 }], lines: ['hi'], look: { seed: 3 } };

test('a roaming villager is in the same spot on two screens at the same world time, and walks round a wall', () => {
  const one = new NPC(stubGame(), ROAMER);
  const two = new NPC(stubGame(), ROAMER);
  let walked = 0;
  for (let T = 5000; T < 5240; T += 0.5) {
    one.roamAt(T);
    two.roamAt(T);
    assert.equal(one.x, two.x);
    assert.equal(one.z, two.z);
    assert.ok(one.x >= -8.01 && one.x <= 8.01 && one.z >= -8.01 && one.z <= 8.01, 'inside its ground');
    assert.ok(!(Math.abs(one.x - 5) < 0.5 && Math.abs(one.z) < 1.9), 'never through the wall');
    if (one.speed > 0) walked++;
  }
  assert.ok(walked > 20 && walked < 480, 'it walks and it stands');
});

test('folk turn to the nearest hunter, whoever is looking', () => {
  const game = stubGame();
  game.player.pos.set(30, 3, 30);
  game.remotes.set('bea', { ready: true, dead: false, x: 2, z: 0 });
  const near = nearestHunter(game, 0, 0);
  assert.deepEqual([near.x, near.z], [2, 0]);
  const npc = new NPC(game, { ...ROAMER, id: 'still', roam: null });
  for (let i = 0; i < 60; i++) npc.update(1 / 30, i / 30, 100);
  assert.ok(Math.abs(npc.yaw - Math.PI / 2) < 0.05, 'faces Bea, the hunter beside it, not the local hunter far away');
});

test('cows and butterflies are where the world clock puts them, on any screen', () => {
  const bounds = { cx: 0, cz: 0, hx: 8, hz: 4 };
  const a = new Cow(stubGame(), 1, 1, bounds);
  const b = new Cow(stubGame(), 1, 1, bounds);
  a.update(1 / 60, 0, 777);
  b.update(1 / 60, 99, 777);
  assert.equal(a.x, b.x);
  assert.equal(a.z, b.z);
  assert.ok(Math.abs(a.x) < 8 && Math.abs(a.z) < 4);
  const f = new Butterfly(stubGame(), 10, 10, 0xffffff);
  const g = new Butterfly(stubGame(), 10, 10, 0xffffff);
  f.update(1 / 60, 1234.5);
  g.update(1 / 60, 1234.5);
  assert.deepEqual([f.x, f.z, f.yaw], [g.x, g.z, g.yaw]);
  assert.ok(Math.hypot(f.x - 10, f.z - 10) < 6);
});

test('on World 1 a monster the world does not run is dropped once the world has said what is around', () => {
  assert.equal(localOnlyMonster({ serverAuthoritative: false }), true);
  assert.equal(localOnlyMonster({ serverAuthoritative: true }), false);
  assert.equal(localOnlyMonster({ dead: true }), false, 'a dying one finishes its fall');
  assert.equal(localOnlyMonster({ debugSpawn: true }), false);
  const disposed = [];
  const mk = (id, extra = {}) => ({ id, dispose: () => disposed.push(id), ...extra });
  const game = { monsters: [mk('ghost-slime'), mk('hen'), mk('world', { serverAuthoritative: true, serverId: 'x' }), mk('falling', { dead: true })] };
  const fake = { game, you: { guest: false }, entitiesSeen: false };
  MmoClient.prototype.dropLocalOnlyMonsters.call(fake);
  assert.equal(game.monsters.length, 4, 'nothing goes before the world has spoken');
  fake.entitiesSeen = true;
  MmoClient.prototype.dropLocalOnlyMonsters.call(fake);
  assert.deepEqual(game.monsters.map((m) => m.id), ['world', 'falling']);
  assert.deepEqual(disposed.sort(), ['ghost-slime', 'hen']);
  // The hens are the world's on World 1; the browser keeps no flock of its own there, nor a den's own stock.
  const monsters = src('../src/entities/monsters.js');
  assert.match(monsters, /if \(worldCombatLive\(this\.game\)\) \{\n\s+this\.cullLocalOnlineMobs\(\);\n\s+return;\n\s+\}\n[^]*?this\._culledWorld = false;\n\s+this\.fillChickens\(dt\);/);
  assert.match(src('../src/world/cave.js'), /if \(serverRuns\(game\)\) return;/);
});

test('a hunter who jumps across the map steps there on other screens, with the arrival flash they saw', () => {
  const buf = new SnapshotBuffer({ delay: 0 });
  buf.push(0, { x: 0, y: 3, z: 0, yaw: 0, move: 1, anim: 0, act: { s: 'idle', t: 0, d: 0, c: 0, hk: null } });
  buf.push(0.1, { x: 300, y: 3, z: 40, yaw: 0, move: 0, anim: 0, act: { s: 'idle', t: 0, d: 0, c: 0, hk: null, wp: 1 } });
  const early = buf.sample(0.03);
  const late = buf.sample(0.07);
  assert.equal(early.x, 0, 'no streak across the map');
  assert.equal(late.x, 300);
  assert.equal(late.act.wp, 1);
  assert.ok(WARP_JUMP >= 8);

  const act = cleanAct(captureAct({ state: 'idle', stateT: 0, stateDur: 0, warpSeq: 103 }));
  assert.equal(act.wp, 3);
  let warps = 0;
  const p = { state: 'idle', stateT: 0, stateDur: 0, endSip() {}, beginSip() {} };
  applyAct(p, { ...act, wp: 2 }, { onWarp: () => warps++ });
  assert.equal(warps, 0, 'the first act seen is not a journey');
  applyAct(p, { ...act, wp: 2 }, { onWarp: () => warps++ });
  applyAct(p, { ...act, wp: 3 }, { onWarp: () => warps++ });
  assert.equal(warps, 1);
  // A hunter who arrives from beyond sight: the first act seen carries the just-arrived mark, so the flash plays.
  const fresh = cleanAct(captureAct({ state: 'idle', stateT: 0, stateDur: 0, warpSeq: 4, warpAt: Date.now() }));
  assert.equal(fresh.wn, 1);
  assert.equal(cleanAct(captureAct({ state: 'idle', stateT: 0, stateDur: 0, warpSeq: 4, warpAt: Date.now() - 5000 })).wn, undefined);
  const q = { state: 'idle', stateT: 0, stateDur: 0, endSip() {}, beginSip() {} };
  applyAct(q, fresh, { onWarp: () => warps++ });
  assert.equal(warps, 2, 'just arrived, first seen: the flash plays');
  applyAct(q, fresh, { onWarp: () => warps++ });
  assert.equal(warps, 2, 'once');

  let bursts = 0;
  const fx = new Proxy({}, { get: (_, k) => (k === 'burst' ? () => bursts++ : () => {}) });
  const remote = new RemoteHunter({ scene: scene(), monsters: [], time: 0, fx }, 'warp-test', 'Ann');
  remote.driven = true;
  remote.setAppearance({ held: 'blade', armor: {} });
  remote.present({ x: 0, y: 3, z: 0, yaw: 0, move: 0, anim: 0, hp: 20, act: { s: 'idle', t: 0, d: 0, c: 0, hk: 'blade', wp: 1 } });
  remote.update(1 / 60);
  remote.present({ x: 300, y: 3, z: 40, yaw: 0, move: 0, anim: 0, hp: 20, act: { s: 'idle', t: 0, d: 0, c: 0, hk: 'blade', wp: 2 } });
  remote.update(1 / 60);
  assert.equal(bursts, 1, 'the arrival flash plays once, where they arrived');
  assert.ok(remote.body.speed < 0.5, 'and they arrive standing, not sprinting');
  assert.equal(remote.body.pos.x, 300);
  assert.match(src('../src/main.js'), /this\.player\.warpSeq = \(this\.player\.warpSeq \|\| 0\) \+ 1;\n\s+this\.player\.arriveFx\(\);/);
});
