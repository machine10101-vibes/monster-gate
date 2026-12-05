import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { RemoteHunter } from '../src/entities/remote.js';
import { captureAct, cleanAct } from '../src/net/hunterAct.js';

const DT = 1 / 60;
const make = () => {
  const remote = new RemoteHunter({ scene: new THREE.Scene(), monsters: [], time: 0 }, 'swing-test', 'Scout');
  remote.driven = true;
  remote.setAppearance({ held: 'blade', sheath: 'blade', armor: {} });
  remote.present({ x: 0, y: 0, z: 0, yaw: 0, move: 0, anim: 0, hp: 20, act: { s: 'idle', t: 0, d: 0, c: 0, hk: 'blade' } });
  return remote;
};
const idle = (remote, extra = {}) => remote.present({ x: 0, y: 0, z: 0, yaw: 0, move: 0, anim: 0, hp: 20, act: { s: 'idle', t: 0, d: 0, c: 0, hk: remote.body.wantHeld, ...extra } });

test('a told swing plays whole on another hunter, however few poses arrive', () => {
  const remote = make();
  remote.playSwing(1, 0.5, 'greatsword');
  assert.equal(remote.heldKind, 'greatsword', 'the swing brings its weapon with it');
  const seen = [];
  for (let i = 0; i < 45; i++) {
    // The pose stream runs behind and still says "standing".
    idle(remote);
    remote.update(DT);
    seen.push([remote.body.state, remote.swingU, remote.body.combo]);
  }
  const during = seen.slice(0, 29);
  assert.ok(during.every(([state]) => state === 'attack'), 'attacking for the full half second');
  assert.ok(during.every(([, u], i) => i === 0 || u > during[i - 1][1]), 'the swing clock only runs forward');
  assert.ok(during[28][1] > 0.94, 'and reaches the end of the swing');
  assert.ok(during.every(([, , combo]) => combo === 1), 'on the combo step it was told');
  assert.equal(seen[44][0], 'idle', 'after the swing the figure is idle again');
});

test('once swings are told, late poses do not play them a second time', () => {
  const remote = make();
  remote.playSwing(0, 0.3, 'blade');
  for (let i = 0; i < 24; i++) remote.update(DT);
  remote.present({ x: 0, y: 0, z: 0, yaw: 0, move: 0, anim: 1, hp: 20, act: { s: 'attack', t: 0.2, d: 0.3, c: 0, hk: 'blade' } });
  remote.update(DT);
  assert.equal(remote.body.state, 'idle');
});

test('a hunter on an older server still swings from the pose stream', () => {
  const remote = make();
  remote.present({ x: 0, y: 0, z: 0, yaw: 0, move: 0, anim: 1, combo: 0, attack_u: 0.5, hp: 20 });
  remote.update(DT);
  assert.equal(remote.body.state, 'attack');
  assert.ok(Math.abs(remote.swingU - 0.5) < 0.1);
});

test('another hunter raising a shield is seen with the shield up', () => {
  const remote = make();
  remote.setAppearance({ armor: { shield: 'copper' }, held: 'blade', sheath: 'blade' });
  const rest = () => { for (let i = 0; i < 40; i++) remote.update(DT); return remote.model.armL.rotation.x; };
  idle(remote);
  const down = rest();
  idle(remote, { sh: 1 });
  const up = rest();
  assert.ok(Math.abs(up - down) > 0.25, `the shield arm comes up (${down.toFixed(2)} -> ${up.toFixed(2)})`);
  assert.equal(remote.model.shieldG.visible, true);
});

test('chopping, mining, fishing, a stagger, a drink and a hit show on another hunter as their own screen shows them', () => {
  const remote = make();
  const b = remote.body;
  remote.present({ x: 0, y: 0, z: 0, yaw: 0, move: 0, anim: 0, hp: 20, act: { s: 'gather', t: 1, d: 0, c: 0, hk: 'axe', g: ['chop', 0.3, 0], gr: 1 } });
  remote.update(DT);
  assert.equal(b.state, 'gather');
  assert.equal(b.heldKind, 'axe', 'the axe is in the hand');
  assert.deepEqual([b.gAnim.name, b.gatherReady], ['chop', true]);
  remote.present({ x: 0, y: 0, z: 0, yaw: 0, move: 0, anim: 4, hp: 20, act: { s: 'stagger', t: 0, d: 0.6, c: 0, hk: 'blade', h: 0.4, i: 0.9 } });
  remote.update(DT);
  assert.equal(b.state, 'stagger');
  assert.ok(b.hurtT > 0.3 && b.model.mat.emissive.r > 0.1, 'the hit flushes the figure red');
  remote.present({ x: 0, y: 0, z: 0, yaw: 0, move: 0, anim: 5, hp: 20, act: { s: 'use', t: 0, d: 0.6, c: 0, hk: 'potion', sip: 1, uf: [1, 0] } });
  remote.update(DT);
  assert.equal(b.sipping, true);
  assert.equal(b.heldKind, 'potion', 'the bottle is in the hand');
});

test('the act a hunter sends survives the world\'s checks', () => {
  const p = { state: 'gather', stateT: 2.345, stateDur: 1e9, combo: 0, heldKind: 'pick', gAnim: { name: 'mine', u: 0.42 }, gatherReady: true, hurtT: 0.2, shielding: false };
  const act = cleanAct(JSON.parse(JSON.stringify(captureAct(p))));
  assert.deepEqual(act.g, ['mine', 0.42, 0]);
  assert.equal(act.s, 'gather');
  assert.equal(act.hk, 'pick');
  assert.equal(act.h, 0.2);
  assert.equal(cleanAct({ s: 'fly', hk: '<b>', g: ['dance', 9] }).s, 'idle', 'unknown states are dropped');
  assert.equal(cleanAct({ s: 'idle', hk: '<b>' }).hk, null);
});

test('another hunter eating or drinking shows the same burst and the same "+N" over them', () => {
  const texts = [];
  const bursts = [];
  const game = {
    scene: new THREE.Scene(), monsters: [], time: 0,
    hud: { floatText: (x, y, text, kind) => texts.push([text, kind]) },
    fx: { burst: (...a) => bursts.push(a[3]), emit() {}, dust() {}, impact() {} },
    screenOf: () => [0, 0],
  };
  const remote = new RemoteHunter(game, 'eat-test', 'Scout');
  remote.driven = true;
  remote.setAppearance({ held: 'blade', sheath: 'blade', armor: {} });
  // Sender side: the act a hunter eating a 12-heal food sends, checked as the world checks it.
  const eater = { state: 'use', stateT: 0.05, stateDur: 0.6, heldKind: 'blade', useFx: { heal: 12, mana: 0, eat: true } };
  const act = cleanAct(captureAct(eater));
  assert.equal(act.et, 12);
  for (let i = 0; i < 40; i++) {
    remote.present({ x: 0, y: 0, z: 0, yaw: 0, move: 0, anim: 5, hp: 20, act: { ...act, t: 0.05 + i * DT } });
    remote.update(DT);
  }
  assert.deepEqual(texts, [['+12', 'heal']], 'the heal rises once, with its amount');
  assert.equal(bursts.length, 1, 'one red burst');
  // A mana potion: the blue burst and what the drinker's screen showed.
  const drinker = { state: 'use', stateT: 0.05, stateDur: 0.6, heldKind: 'potion', sipping: true, mana: 10, maxMana: 50, useFx: { heal: 0, mana: 25 } };
  const sip = cleanAct(captureAct(drinker));
  assert.deepEqual(sip.uf, [0, 1, 25]);
  for (let i = 0; i < 30; i++) {
    remote.present({ x: 0, y: 0, z: 0, yaw: 0, move: 0, anim: 0, hp: 20, act: { s: 'idle', t: 0, d: 0, c: 0, hk: 'blade' } });
    remote.update(DT);
  }
  for (let i = 0; i < 40; i++) {
    remote.present({ x: 0, y: 0, z: 0, yaw: 0, move: 0, anim: 5, hp: 20, act: { ...sip, t: 0.05 + i * DT } });
    remote.update(DT);
  }
  assert.deepEqual(texts.slice(1), [['+25', 'mana']]);
});
