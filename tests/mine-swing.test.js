import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { minePose, ON_ORE, OVER_SHOULDER, RAISED_AT } from '../src/entities/minePose.js';
import { STRIKE_AT } from '../src/systems/gatherFx.js';
import { Gathering } from '../src/systems/gather.js';
import { RemoteHunter } from '../src/entities/remote.js';
import { blendAct, captureAct, cleanAct } from '../src/net/hunterAct.js';

const DT = 1 / 60;
const close = (a, b, eps = 1e-6) => Object.keys(b).every((k) => Math.abs(a[k] - b[k]) < eps);

test('both swings start and end with the pick on the ore, and strike there', () => {
  for (const swoop of [0, 1]) {
    assert.ok(close(minePose(0, swoop), ON_ORE), `swing ${swoop} starts on the ore`);
    assert.ok(close(minePose(STRIKE_AT, swoop), ON_ORE), `swing ${swoop} lands on the ore`);
    assert.ok(close(minePose(0.999, swoop), ON_ORE, 0.02), `swing ${swoop} ends on the ore`);
  }
});

test('both swings reach the same over-the-right-shoulder top before the slam', () => {
  for (const swoop of [0, 1]) {
    const top = minePose(RAISED_AT, swoop);
    assert.ok(close(top, OVER_SHOULDER), `swing ${swoop} is over the shoulder`);
    assert.ok(top.armR < -2.3, 'both arms drawn high');
    assert.ok(top.eR > 1.2, 'elbows bent, hands by the ear');
    assert.ok(top.torsoYaw < 0, 'shoulders turned to the right');
  }
});

test('the lift goes straight up; the swoop drops low on the right side, then comes up wide', () => {
  // Lift: the arm only rises on the way up.
  let prev = minePose(0, 0).armR;
  for (let u = 0.02; u <= RAISED_AT; u += 0.02) {
    const a = minePose(u, 0).armR;
    assert.ok(a <= prev + 1e-9, `lift keeps rising at u=${u.toFixed(2)}`);
    prev = a;
  }
  const low = minePose(0.17, 1);
  assert.ok(low.armR > 0, 'swoop: arm swung down and back past the hip');
  assert.ok(low.armRz < -0.5 && low.torsoYaw < -0.4, 'swoop: on the right side');
  const side = minePose(0.29, 1);
  assert.ok(side.armRz < -1, 'swoop: arm out wide coming up the side');
  assert.ok(minePose(0.15, 0).armR < minePose(0.15, 1).armR - 1, 'the two swings differ');
});

test('the slam speeds up all the way to the ore', () => {
  const steps = [];
  for (let u = RAISED_AT; u < STRIKE_AT; u += 0.02) steps.push(minePose(u + 0.02, 0).armR - minePose(u, 0).armR);
  for (let i = 1; i < steps.length; i++) assert.ok(steps[i] >= steps[i - 1] - 1e-9, 'each step bigger than the last');
});

test('each pick swing alternates lift and swoop, and says which in gAnim.dip', () => {
  const game = { player: {}, progress: { inv: {} } };
  const gather = Object.create(Gathering.prototype);
  gather.game = game;
  gather.strike = () => {};
  const s = { u: 0 };
  const seen = [];
  let last = null;
  for (let i = 0; i < 60 * 12; i++) {
    gather.runMine(s, DT, 1);
    const d = game.player.gAnim.dip;
    assert.equal(game.player.gAnim.name, 'mine');
    if (d !== last) seen.push(d);
    last = d;
  }
  assert.ok(seen.length >= 3, 'several swings ran');
  seen.forEach((d, i) => assert.equal(d, i % 2, 'swings alternate 0, 1, 0, ...'));
});

test('the swing kind reaches the other screen, and a half-blended dip never picks the wrong swing', () => {
  const at = (u, dip) => cleanAct(JSON.parse(JSON.stringify(captureAct({ state: 'gather', gAnim: { name: 'mine', u, dip }, gatherReady: true, heldKind: 'pick' }))));
  assert.equal(at(0.2, 1).g[2], 1);
  assert.equal(at(0.2, 0).g[2], 0);
  // Across the wrap, the blend passes through fractions: the swing is chosen at 0.5.
  const mid = blendAct(at(0.98, 0), at(0.02, 1), 0.3);
  assert.ok(mid.g[2] > 0 && mid.g[2] < 0.5);
});

test("another hunter mining holds the pick with both hands", () => {
  const mat = new THREE.MeshBasicMaterial();
  const game = {
    scene: new THREE.Scene(), monsters: [], time: 1, fx: { burst() {}, ring() {}, shockwave() {} }, vfx: { sparks() {}, flash() {}, ring() {} },
    world: { mats: { solid: mat, glow: mat }, heightAt: () => 0, rockNodes: [], treeNodes: [], fishSpots: [] },
  };
  const remote = new RemoteHunter(game, 'mine-test', 'Miner');
  remote.driven = true;
  remote.setAppearance({ held: 'blade', sheath: 'blade', armor: {} });
  for (let i = 0; i < 40; i++) {
    remote.present({ x: 0, y: 0, z: 0, yaw: 0, move: 0, anim: 0, hp: 20, act: { s: 'gather', t: 1, d: 0, c: 0, hk: 'pick', g: ['mine', (i * 0.02) % 1, 0], gr: 1 } });
    remote.update(DT);
  }
  const body = remote.body || remote.player || remote;
  assert.ok((body.ikW ?? 0) > 0.5, `support hand on the haft (ikW=${body.ikW})`);
  remote.dispose();
});
