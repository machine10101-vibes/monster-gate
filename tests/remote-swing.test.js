import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { RemoteHunter } from '../src/entities/remote.js';

const DT = 1 / 60;
const make = () => {
  const remote = new RemoteHunter({ scene: new THREE.Scene() }, 'swing-test', 'Scout');
  remote.driven = true;
  remote.present({ x: 0, y: 0, z: 0, yaw: 0, move: 0, anim: 0, hp: 20 });
  return remote;
};

test('a told swing plays whole on another hunter, however few poses arrive', () => {
  const remote = make();
  remote.playSwing(1, 0.5, 'greatsword');
  assert.equal(remote.heldKind, 'greatsword', 'the swing brings its weapon with it');
  const seen = [];
  for (let i = 0; i < 45; i++) {
    // The pose stream still says "standing": it runs behind and may never report this swing at all.
    remote.present({ x: 0, y: 0, z: 0, yaw: 0, move: 0, anim: 0, hp: 20 });
    remote.update(DT);
    seen.push([remote.state, remote.swingU, remote.combo]);
  }
  const during = seen.slice(0, 29);
  assert.ok(during.every(([state]) => state === 1), 'attacking for the full half second');
  assert.ok(during.every(([, u], i) => i === 0 || u > during[i - 1][1]), 'the swing clock only runs forward');
  assert.ok(during[28][1] > 0.94, 'and reaches the end of the swing');
  assert.ok(during.every(([, , combo]) => combo === 1), 'on the combo step it was told');
  assert.equal(remote.swingDone, false, 'after the swing the figure is idle again');
  assert.equal(seen[44][0], 0);
});

test('once swings are told, late poses do not play them a second time', () => {
  const remote = make();
  remote.playSwing(0, 0.3, 'blade');
  for (let i = 0; i < 24; i++) remote.update(DT);
  // The delayed pose of that same swing arrives after it has finished.
  remote.present({ x: 0, y: 0, z: 0, yaw: 0, move: 0, anim: 1, combo: 0, attack_u: 0.6, hp: 20 });
  remote.update(DT);
  assert.equal(remote.state, 0);
  assert.equal(remote.swingU, 0);
});

test('a hunter on an older server still swings from the pose stream', () => {
  const remote = make();
  remote.present({ x: 0, y: 0, z: 0, yaw: 0, move: 0, anim: 1, combo: 0, attack_u: 0.5, hp: 20 });
  remote.update(DT);
  assert.equal(remote.state, 1);
  assert.equal(remote.swingU, 0.5);
});

test('another hunter raising a shield is seen with the shield up', () => {
  const remote = make();
  remote.setAppearance({ armor: { shield: 'copper' }, held: 'blade' });
  const rest = () => { for (let i = 0; i < 40; i++) remote.update(DT); return remote.model.armL.rotation.x; };
  const down = rest();
  remote.present({ x: 0, y: 0, z: 0, yaw: 0, move: 0, anim: 0, block: true, hp: 20 });
  const up = rest();
  assert.ok(up < down - 0.25, `the shield arm comes up (${down.toFixed(2)} -> ${up.toFixed(2)})`);
  assert.equal(remote.model.shieldG.visible, true);
});
