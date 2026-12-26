import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { Player, rollPose } from '../src/entities/player.js';
import { RemoteHunter } from '../src/entities/remote.js';
import { gait, gaitRate } from '../src/entities/hunterGait.js';

const DT = 1 / 60;
const newPlayer = () => new Player({ scene: new THREE.Scene(), monsters: [], time: 0 });

/** Advance the hunter the way the game loop does, without input or terrain. */
function run(player, seconds, speed = 0) {
  const move = speed > 0.4 ? Math.min(1.4, Math.max(0.3, speed / 4.7)) : 0;
  for (let t = 0; t < seconds; t += DT) {
    player.game.time += DT;
    player.speed = speed;
    player.moveAmt = move;
    player.cycle += DT * (speed * gaitRate(move) + 0.01);
    player.pos.z += speed * DT;
    player.stateT += DT;
    player.tickSheath(DT);
    player.tickStow(DT);
    player.pose(DT);
    player.syncObj();
  }
}

test('the stride mirrors left to right and rests when the hunter stands', () => {
  for (const move of [0.3, 0.5, 1]) {
    for (let cycle = 0; cycle < 6.2; cycle += 0.37) {
      const a = { ...gait(cycle, move) };
      const b = { ...gait(cycle + Math.PI, move) };
      assert.ok(Math.abs(a.legL - b.legR) < 1e-9 && Math.abs(a.kneeL - b.kneeR) < 1e-9, `mirror at ${cycle}`);
      assert.ok(a.kneeL >= 0 && a.kneeR >= 0, 'knees never bend backward');
      assert.ok(Math.abs(a.arm + b.arm) < 1e-9, 'arms alternate');
    }
  }
  const still = gait(1.3, 0);
  assert.equal(still.legL, 0);
  assert.equal(still.legR, 0);
  assert.equal(still.arm, 0);
  assert.ok(gaitRate(0.3) > gaitRate(1), 'a walk takes more steps over the same ground than a run');
});

test('a planted foot keeps pace with the ground at a walk and at a run', () => {
  for (const speed of [1.41, 2.35, 4.7]) {
    const player = newPlayer();
    player.yaw = 0;
    const move = Math.min(1.4, Math.max(0.3, speed / 4.7));
    const stance = 0.6 + (0.36 - 0.6) * gait(0, move).run;
    run(player, 1, speed);
    const ankle = new THREE.Vector3();
    let last = null;
    let drift = 0;
    let frames = 0;
    for (let i = 0; i < 180; i++) {
      run(player, DT, speed);
      player.obj.updateMatrixWorld(true);
      player.model.ankleL.getWorldPosition(ankle);
      const phase = (((player.cycle / (Math.PI * 2) - 0.75) % 1) + 1) % 1 / stance;
      const planted = phase > 0.2 && phase < 0.8;
      if (planted && last !== null) {
        drift += (ankle.z - last) / DT;
        frames++;
      }
      last = planted ? ankle.z : null;
    }
    assert.ok(frames > 20, `stance sampled at speed ${speed}`);
    const slide = Math.abs(drift / frames) / speed;
    assert.ok(slide < 0.3, `planted foot slides ${slide.toFixed(2)} of ground speed at ${speed}`);
  }
});

test('at a walk and at a run the lower foot stays on the floor: a heel strike or a toe-off does not dip it under', () => {
  const box = new THREE.Box3();
  for (const speed of [1.41, 2.35, 4.7, 6.2]) {
    const player = newPlayer();
    run(player, 1, speed);
    let sink = 0;
    let highest = -1;
    for (let i = 0; i < 180; i++) {
      run(player, DT, speed);
      player.obj.updateMatrixWorld(true);
      const floor = player.obj.position.y;
      const low = Math.min(box.setFromObject(player.model.ankleL).min.y, box.setFromObject(player.model.ankleR).min.y) - floor;
      sink = Math.min(sink, low);
      highest = Math.max(highest, low);
    }
    assert.ok(sink > -0.015, `the lower foot sinks ${sink.toFixed(3)} into the floor at speed ${speed}`);
    assert.ok(highest < 0.03, `the lower foot floats ${highest.toFixed(3)} above the floor at speed ${speed}`);
  }
});

test('the thighs meet under the body and the legs stand apart below them, armoured or not', () => {
  for (const armor of [{}, { legs: 'iron', boots: 'iron' }]) {
    const player = newPlayer();
    player.setLook({});
    player.setArmor(armor);
    const m = player.model;
    for (const part of [m.legL, m.legR, m.kneeL, m.kneeR, m.ankleL, m.ankleR, m.hip]) part.rotation.set(0, 0, 0);
    player.obj.updateMatrixWorld(true);
    const gap = (l, r) => new THREE.Box3().setFromObject(r, true).min.x - new THREE.Box3().setFromObject(l, true).max.x;
    // At rest the thighs touch and do not run through each other; from the knee down there is air between the legs.
    assert.ok(gap(m.legL, m.legR) > -0.003 && gap(m.legL, m.legR) < 0.02, `thighs ${gap(m.legL, m.legR).toFixed(3)} apart with ${JSON.stringify(armor)}`);
    assert.ok(gap(m.kneeL, m.kneeR) > 0.04 && gap(m.kneeL, m.kneeR) < 0.12, `legs ${gap(m.kneeL, m.kneeR).toFixed(3)} apart with ${JSON.stringify(armor)}`);
  }
});

test('sheathing carries the weapon to its place before letting go', () => {
  for (const kind of ['blade', 'budgegreatsword', 'budgedual', 'bow']) {
    const player = newPlayer();
    player.setLook({});
    player.setSheath(kind);
    player.setHeld(kind);
    const m = player.model;
    run(player, 4.9);
    assert.equal(player.heldKind, kind, `${kind} in hand before the idle time is up`);
    assert.equal(player.stow, null);
    run(player, 0.3);
    assert.equal(player.heldKind, kind, `${kind} still in hand while the arm reaches`);
    assert.ok(player.stow?.w > 0.3, `${kind} reach under way`);
    const slot = player.stow.grip.slot;
    assert.equal(slot.children.length, 0, `${kind} not yet on the carry`);
    run(player, 0.22);
    assert.equal(player.heldKind, null, `${kind} seated`);
    assert.ok(slot.children.length >= 1, `${kind} on the carry`);
    // The seat is seamless: the stowed weapon sits where the hand holds its grip.
    player.obj.updateMatrixWorld(true);
    const hand = m.heldSlot.getWorldPosition(new THREE.Vector3());
    const seated = slot.children[0].getWorldPosition(new THREE.Vector3());
    assert.ok(hand.distanceTo(seated) < 0.12, `${kind} hand ${hand.distanceTo(seated).toFixed(3)} from the stowed grip`);
    const rest = player.stow.grip.pos.clone();
    run(player, 1);
    assert.equal(player.stow, null, `${kind} sheathing finished`);
    assert.ok(slot.children[0].position.distanceTo(rest) < 1e-6, `${kind} settled at rest`);
  }
});

test('a draw puts the weapon in the hand at once and an attack interrupts sheathing', () => {
  const player = newPlayer();
  player.setLook({});
  player.setSheath('blade');
  player.setHeld('blade');
  run(player, 6.5);
  assert.equal(player.heldKind, null);
  player.drawWeapon();
  assert.equal(player.heldKind, 'blade');
  assert.equal(player.stow?.phase, 'out');
  assert.equal(player.model.hipSlot.children.length, 0);
  run(player, 0.5);
  assert.equal(player.stow, null);

  run(player, 4.8);
  assert.equal(player.stow?.phase, 'in');
  player.drawWeapon();
  assert.equal(player.stow?.phase, 'out');
  run(player, 0.4);
  assert.equal(player.heldKind, 'blade', 'weapon never left the hand');
  assert.equal(player.stow, null);
});

test('other hunters are drawn by the local hunter\'s own code, and stride with opposite arm and leg', () => {
  const remote = new RemoteHunter({ scene: new THREE.Scene(), monsters: [], time: 0 }, 'gait-test', 'Scout');
  assert.ok(remote.body instanceof Player, 'the figure is a Player');
  remote.driven = true;
  const m = remote.model;
  let opposed = 0;
  let frames = 0;
  for (let i = 0; i < 240; i++) {
    // Running at full speed, as the world reports the hunter's position.
    remote.present({ x: 0, y: 0, z: i * DT * 4.7, yaw: 0, move: 1, anim: 0, hp: 20, act: { s: 'idle', t: i * DT, d: 0, c: 0, hk: 'blade' } });
    remote.update(DT);
    if (i < 60) continue;
    assert.ok(remote.body.moveAmt > 0.8, 'the stride comes from the hunter\'s real speed');
    // Left leg forward (negative) goes with the left arm back (more positive than its rest).
    if (Math.abs(m.legL.rotation.x) > 0.25) {
      frames++;
      if (Math.sign(m.legL.rotation.x) === Math.sign(m.legR.rotation.x - m.legL.rotation.x) * -1) opposed++;
    }
  }
  assert.ok(frames > 40 && opposed === frames, 'legs alternate');
});

test('a dodge roll throws the arms forward, then tucks chin and knees, then comes up on its feet', () => {
  const player = newPlayer();
  player.setLook({});
  player.setSheath('blade');
  player.setHeld('blade');
  run(player, 0.5);
  player.state = 'roll';
  player.stateT = 0;
  player.stateDur = 0.42;
  const m = player.model;
  const seen = [];
  for (let i = 0; i < 26; i++) {
    run(player, DT);
    seen.push({ u: player.stateT / 0.42, arm: m.armR.rotation.x, elbow: m.elbowR.rotation.x, head: m.head.rotation.x, knee: m.kneeL.rotation.x, thigh: m.legL.rotation.x, turn: player.pivot.rotation.x });
  }
  // Stepped at 60 fps, as the game loop does: the arms must stay thrown straight out in front for a span a player
  // can see (at least 0.1 s of the 0.42 s roll), not a flicker between frames.
  const reach = seen.filter((f) => f.arm < -1.75 && f.elbow > -0.25);
  assert.ok(reach.length * DT >= 0.1, `arms held straight out in front for ${(reach.length * DT).toFixed(3)} s`);
  assert.ok(reach.every((f) => f.u < 0.42), 'the launch comes before the tumble');
  assert.ok(seen.filter((f) => f.u < 0.34).every((f) => f.turn < 0.4), 'little turn while the arms launch');
  const tuck = seen.filter((f) => f.u > 0.5 && f.u < 0.72);
  assert.ok(tuck.length && tuck.every((f) => f.head > 0.35 && f.knee > 1.9 && f.thigh < -1.4), 'chin down and knees to the chest through the turn');
  assert.ok(tuck.every((f) => f.elbow < -1.5), 'arms wrapped in while tucked');
  assert.ok(seen.at(-1).turn > 6, 'a full forward turn');
  const end = rollPose(1);
  assert.ok(end.tuck < 0.05 && end.kneeL < 1.2 && end.shoulder > -0.8, 'opens out to stand at the end');
});
