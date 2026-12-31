import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { Monster } from '../src/entities/monsters.js';

/**
 * How the monsters made like a man go from the waist down (src/entities/footfall.js, `manGait` and `inAir`): they walk
 * with their hips up and their feet low, break into a run at the pace they hunt at and are off the ground between one
 * foot and the next, and in a jump they draw their knees up and reach for the floor again. Beasts go as they did.
 */
const quiet = () => new Proxy({}, { get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : () => ({ mesh: new THREE.Object3D() })) });
const field = () => ({
  scene: new THREE.Scene(), monsters: [], fx: quiet(), vfx: quiet(), audio: quiet(), hud: quiet(), time: 0,
  shake() {}, punch() {}, slowmo() {}, spawnProjectile() {}, screenOf: () => [0, 0, false],
  world: { heightAt: () => 0, isWater: () => false, resolve: () => false, playable: () => true, clampToZone: (x, z) => [x, z], realm: 'over', canStep: () => true },
  player: { pos: { x: 0, y: 0, z: 9 }, dead: false },
});
const DT = 1 / 60;
const V = () => new THREE.Vector3();
function stand(type) {
  const m = new Monster(field(), type, 0, 0);
  Object.assign(m, { spawnT: 0, yaw: 0, vyaw: 0, prevYaw: 0, phase: 0, serverAuthoritative: true, serverId: 'm1', stateN: 1 });
  run(m, 0.5);
  return m;
}
function run(m, seconds, { speed = 0, state = null, each = null } = {}) {
  for (let i = 0; i < Math.round(seconds / DT); i++) {
    if (state && m.told !== state) {
      m.told = state;
      m.stateN++;
      m.applyServerAnimState(state);
    }
    m.z += speed * DT;
    m.t += DT;
    m.animate(DT, 9);
    m.obj.updateMatrixWorld(true);
    each?.(i * DT);
  }
}
const hipOf = (m) => m.model.walk.legs[0].hip.getWorldPosition(V()).y;
/** How far the knee is bent: 0 with the leg straight. */
const kneeOf = (L) => {
  const [a, b, c] = [L.hip, L.knee, L.foot].map((o) => o.getWorldPosition(V()));
  return Math.PI - a.sub(b).angleTo(c.sub(b));
};
/** [who, the pace it hunts at in metres a second] */
const MEN = [['pirate', 3], ['holyknight', 3], ['darkelfscout', 3.8], ['orcwarrior', 2.5], ['darkdwarfwarrior', 2.45], ['redhandmaid', 3.1]];

test('what stands on two legs with its knees before it goes as a man does, and nothing else', () => {
  for (const [type] of MEN) assert.equal(stand(type).model.walk.upright, true, type);
  // A bird, a raptor on its toes, a wolf that stands like a man on his, a tiger.
  for (const type of ['chicken', 'raptor', 'moonbound', 'tiger']) assert.equal(stand(type).model.walk.upright, false, type);
});

for (const [type, pace] of MEN) {
  test(`${type}: it strolls with its hips up and its feet low, and one foot is always down`, () => {
    const m = stand(type);
    const W = m.model.walk;
    const H = W.hipHigh * m.baseScale;
    const stood = hipOf(m);
    const rest = W.legs.map((L) => L.foot.getWorldPosition(V()).y);
    const slow = 0.9 * Math.sqrt(H);
    run(m, 1.2, { speed: slow, state: 'wander' });
    let [low, lift, aloft, n] = [9, 0, 0, 0];
    run(m, 3, { speed: slow, state: 'wander', each: () => {
      n++;
      low = Math.min(low, hipOf(m));
      W.legs.forEach((L, i) => { lift = Math.max(lift, L.foot.getWorldPosition(V()).y - rest[i]); });
      if (W.legs.every((L) => L.u < 1)) aloft++;
    } });
    assert.ok(W.jog < 0.2, `walking: ${W.jog}`);
    assert.ok(low > stood - 0.1 * H, `its hips are never more than a tenth of its leg lower than it stands: ${((stood - low) / H).toFixed(3)}`);
    assert.ok(lift > 0.03 * H && lift < 0.4 * H, `a foot is picked up by ${(lift / H).toFixed(3)} of its leg`);
    assert.ok(aloft / n < 0.03, `both feet off the ground for ${aloft} of ${n}`);
  });

  test(`${type}: hunting it runs: off the ground between one foot and the next, the heel picked up behind it, its hips still up`, () => {
    const m = stand(type);
    const W = m.model.walk;
    const H = W.hipHigh * m.baseScale;
    const stood = hipOf(m);
    const rest = W.legs.map((L) => L.foot.getWorldPosition(V()).y);
    const fast = Math.max(pace, 3.4 * Math.sqrt(H));
    run(m, 1.2, { speed: fast, state: 'chase' });
    let [low, high, lift, aloft, n, bent] = [9, 0, 0, 0, 0, 0];
    run(m, 3, { speed: fast, state: 'chase', each: () => {
      n++;
      const y = hipOf(m);
      low = Math.min(low, y);
      high = Math.max(high, y);
      W.legs.forEach((L, i) => { lift = Math.max(lift, L.foot.getWorldPosition(V()).y - rest[i]); bent = Math.max(bent, kneeOf(L)); });
      if (W.legs.every((L) => L.u < 1)) aloft++;
    } });
    assert.ok(W.jog > 0.9, `running: ${W.jog}`);
    assert.ok(aloft / n > 0.12 && aloft / n < 0.6, `both feet off the ground for ${aloft} of ${n}`);
    assert.ok(lift > 0.14 * H, `a foot is picked up by ${(lift / H).toFixed(3)} of its leg`);
    assert.ok(bent > 1.3, `and its knee bends to ${bent.toFixed(2)}`);
    assert.ok(low > stood - 0.2 * H && high - low < 0.16 * H, `its hips go between ${((stood - low) / H).toFixed(3)} and ${((stood - high) / H).toFixed(3)} of its leg under where it stands`);
  });
}

test('in a jump its knee comes up and its heel goes back; coming down, both legs reach for the floor; landed, it stands', () => {
  for (const type of ['pirate', 'holyknight', 'darkelfscout']) {
    const m = stand(type);
    const W = m.model.walk;
    const H = W.hipHigh * m.baseScale;
    const [up, down] = [[0, 0], [9, 0]];
    const stood = W.legs.map(kneeOf);
    // Off the floor for 0.7 s, nine tenths of its leg high.
    run(m, 0.7, { state: 'idle', each: (s) => {
      const u = s / 0.7;
      m.hover = 4 * u * (1 - u) * 0.9 * H;
      const knees = W.legs.map(kneeOf);
      if (u > 0.2 && u < 0.4) { up[0] = Math.max(up[0], knees[0]); up[1] = Math.max(up[1], knees[1]); }
      if (u > 0.75 && u < 0.92) { down[0] = Math.min(down[0], ...knees); down[1] = Math.max(down[1], ...knees); }
    } });
    assert.ok(up[0] > 0.8 && up[1] > 0.6 && up[0] > stood[0] + 0.2, `${type}, going up: its knees are bent ${up.map((k) => k.toFixed(2))}`);
    assert.ok(down[0] > 0.2 && down[1] < 1.1, `${type}, coming down: between ${down.map((k) => k.toFixed(2))}`);
    m.hover = 0;
    run(m, 1.2, { state: 'idle' });
    assert.equal(W.free, 0, `${type} has its feet on the floor again`);
    assert.ok(W.legs.every((L, i) => Math.abs(kneeOf(L) - stood[i]) < 0.2), `${type} stands as it stood: ${W.legs.map((L) => kneeOf(L).toFixed(2))}, ${stood.map((k) => k.toFixed(2))}`);
  }
});

test('one that hangs in the air and takes no steps is left as it was: her legs are not drawn up', () => {
  const m = stand('evaine');
  run(m, 2, { speed: 3.5, state: 'chase' });
  assert.equal(m.model.walk.upright, true);
  assert.equal(m.model.walk.leap.k, 0);
});

test('a lesser demon, on its hocks, goes as a man does too: up out of its crouch at a run, and its legs drawn up in the air', () => {
  const m = stand('lesserdemon');
  const W = m.model.walk;
  const H = W.hipHigh * m.baseScale;
  assert.equal(W.upright, true);
  const stood = hipOf(m);
  run(m, 1.2, { speed: 3.6, state: 'chase' });
  let [low, aloft, n] = [9, 0, 0];
  run(m, 3, { speed: 3.6, state: 'chase', each: () => { n++; low = Math.min(low, hipOf(m)); if (W.legs.every((L) => L.u < 1)) aloft++; } });
  assert.ok(aloft / n > 0.12, `both feet off the ground for ${aloft} of ${n}`);
  assert.ok(low > stood - 0.11 * H, `its hips are ${((stood - low) / H).toFixed(3)} of its leg under where it stands`);
  const still = stand('lesserdemon');
  const before = still.model.walk.legs.map(kneeOf);
  let up = 0;
  run(still, 0.7, { state: 'idle', each: (s) => { const u = s / 0.7; still.hover = 4 * u * (1 - u) * 0.9 * H; if (u > 0.2 && u < 0.45) up = Math.max(up, kneeOf(still.model.walk.legs[0])); } });
  assert.ok(up > before[0] + 0.35, `going up, its knee is bent ${up.toFixed(2)}, from ${before[0].toFixed(2)}`);
});

test('a snow yeti leaps with its knees drawn up, not with its legs hanging; walking, it goes as it did', () => {
  const m = stand('snowyeti');
  const W = m.model.walk;
  const H = W.hipHigh * m.baseScale;
  assert.equal(W.upright, false);
  assert.equal(W.tucks.length, 2);
  Object.assign(m, { leapT: 0.8 });
  let [up, most] = [0, 0];
  m.told = 'leap';
  m.stateN++;
  m.state = 'leap';
  m.t = 0;
  run(m, 0.8, { each: (s) => { const u = s / 0.8; m.hover = 4 * u * (1 - u) * 0.9 * H; most = Math.max(most, W.leap.k); if (u > 0.15 && u < 0.5) up = Math.max(up, ...W.tucks.map(kneeOf)); } });
  assert.ok(most > 0.5 && up > 1, `in the air its knee is bent ${up.toFixed(2)} (${most.toFixed(2)})`);
});

