import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { Monster } from '../src/entities/monsters.js';
import { buildDesertScorpion, armSide } from '../src/entities/scorpion.js';
import { noteBlow, strokeOf } from '../src/entities/blow.js';

/** The Desert Scorpion's body (src/entities/scorpionForm.js) and how it moves (src/entities/scorpion.js). */
const quiet = () => new Proxy({}, { get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : () => ({ mesh: new THREE.Object3D() })) });
const scorpion = (stateN = 1) => {
  const game = {
    scene: new THREE.Scene(), monsters: [], fx: quiet(), vfx: quiet(), audio: quiet(), hud: quiet(), time: 0,
    shake() {}, punch() {}, slowmo() {}, spawnProjectile() {}, screenOf: () => [0, 0, false],
    world: { heightAt: () => 0, isWater: () => false, resolve: () => false, playable: () => true, clampToZone: (x, z) => [x, z], realm: 'over', canStep: () => true },
    player: { pos: { x: 0, y: 0, z: 9 }, dead: false },
  };
  const m = new Monster(game, 'scorpion', 0, 0);
  return Object.assign(m, { spawnT: 0, yaw: 0, vyaw: 0, prevYaw: 0, phase: 0, serverAuthoritative: true, serverId: 'wild_test_scorpion_1', stateN });
};
const DT = 1 / 60;
function told(m, state, seconds, each) {
  m.stateN++;
  m.applyServerAnimState(state);
  for (let i = 0; i < Math.round(seconds / DT); i++) {
    m.t += DT;
    m.animate(DT, 9);
    m.obj.updateMatrixWorld(true);
    each?.();
  }
}
const at = (g) => g.getWorldPosition(new THREE.Vector3());
/** The point of the barb, as it is carved. */
const tip = (s) => new THREE.Vector3(0, 0.23, -0.58).applyMatrix4(s.matrixWorld);

test('it stands on eight legs, every foot on the ground, its sting over its back', () => {
  const s = buildDesertScorpion();
  s.root.updateMatrixWorld(true);
  assert.equal(s.walk.legs.length, 8);
  assert.ok(s.tris > 20000 && s.tris < 60000, `triangles ${s.tris}`);
  for (const L of s.walk.legs) assert.ok(Math.abs(at(L.foot).y - L.sole) < 0.02, `foot ${at(L.foot).y}`);
  assert.ok(at(s.parts.sting).y > at(s.parts.body).y + 0.7);
});

test('on the move it goes on two sets of four: never fewer than three feet are down, walking or running', () => {
  const m = scorpion();
  told(m, 'chase', 0.5);
  let least = 8;
  for (let i = 0; i < 360; i++) {
    m.z += (i < 180 ? 1.4 : 4.2) * DT;
    m.t += DT;
    m.animate(DT, 9);
    least = Math.min(least, m.model.walk.legs.filter((L) => L.u >= 1).length);
  }
  assert.ok(least >= 3, `${least} down`);
});

test('its blow and its arm are the same for the windup and the strike, on every screen', () => {
  const seen = new Set();
  for (let n = 1; n < 60; n++) {
    const [here, there] = [scorpion(n), { type: 'scorpion', serverId: 'wild_test_scorpion_1', serverAuthoritative: true, stateN: n + 1 }];
    noteBlow(here, 'windup');
    const wound = [strokeOf(here, 3), armSide(here)];
    here.stateN++;
    noteBlow(here, 'attack');
    noteBlow(there, 'attack'); // one that came into sight as the blow fell
    for (const m of [here, there]) assert.deepEqual([strokeOf(m, 3), armSide(m)], wound);
    seen.add(String(wound));
  }
  assert.equal(seen.size, 6, 'all three blows, with either arm');
});

test('driven by World 1 the sting is drawn up for the wind and down before its head as the wound lands', () => {
  const m = scorpion();
  told(m, 'chase', 0.5);
  while (strokeOf({ ...m, blow: { n: m.stateN + 1 } }, 3) !== 0) m.stateN++;
  const { sting, body } = m.model.parts;
  let high = 0;
  told(m, 'windup', 0.55, () => { high = Math.max(high, at(sting).y); });
  let low = 9;
  let far = 0;
  told(m, 'attack', 0.2, () => {
    if (tip(sting).y >= low) return;
    low = tip(sting).y;
    far = tip(sting).z - at(body).z;
  });
  assert.ok(high > 1.4, `drawn up to ${high.toFixed(2)} m`);
  assert.ok(low < 0.6 && far > 0.4, `down to ${low.toFixed(2)} m, ${far.toFixed(2)} m before it`);
});
