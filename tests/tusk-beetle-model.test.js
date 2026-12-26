import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { Monster } from '../src/entities/monsters.js';
import { buildTuskBeetle, tuskSide } from '../src/entities/tuskBeetle.js';
import { noteBlow, strokeOf } from '../src/entities/blow.js';

/** The Tusk Beetle's body (src/entities/tuskBeetleForm.js) and how it moves (src/entities/tuskBeetle.js). */
const quiet = () => new Proxy({}, { get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : () => ({ mesh: new THREE.Object3D() })) });
const beetle = (stateN = 1) => {
  const game = {
    scene: new THREE.Scene(), monsters: [], fx: quiet(), vfx: quiet(), audio: quiet(), hud: quiet(), time: 0,
    shake() {}, punch() {}, slowmo() {}, spawnProjectile() {}, screenOf: () => [0, 0, false],
    world: { heightAt: () => 0, isWater: () => false, resolve: () => false, playable: () => true, clampToZone: (x, z) => [x, z], realm: 'over', canStep: () => true },
    player: { pos: { x: 0, y: 0, z: 9 }, dead: false },
  };
  const m = new Monster(game, 'tuskbeetle', 0, 0);
  return Object.assign(m, { spawnT: 0, yaw: 0, vyaw: 0, prevYaw: 0, phase: 0, serverAuthoritative: true, serverId: 'wild_test_beetle_1', stateN });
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
const box = (g) => new THREE.Box3().setFromObject(g, true);
/** One that is about to give blow `n`: 0 gores, 1 hooks, 2 rams. */
function about(n) {
  const m = beetle();
  told(m, 'chase', 0.5);
  while (strokeOf({ ...m, blow: { n: m.stateN + 1 } }, 3) !== n) m.stateN++;
  return m;
}

test('it stands on six legs, every foot level on the ground, its horns over its head', () => {
  const b = buildTuskBeetle();
  b.root.updateMatrixWorld(true);
  assert.equal(b.walk.legs.length, 6);
  assert.ok(b.tris > 40000 && b.tris < 82000, `triangles ${b.tris}`);
  for (const L of b.walk.legs) assert.ok(Math.abs(at(L.foot).y - L.sole) < 0.02, `foot ${at(L.foot).y}`);
  assert.ok(box(b.root).min.y > -0.03, `it stands ${box(b.root).min.y} m into the floor`);
  assert.ok(box(b.parts.chest).max.y > at(b.parts.head).y + 0.6);
});

test('it goes on two sets of three: never fewer than three feet are down', () => {
  const m = beetle();
  told(m, 'chase', 0.5);
  const least = [6, 6];
  // It takes a moment to get into its stride, and into a new one.
  for (let i = 0; i < 480; i++) {
    m.z += (i < 240 ? 1.2 : 4) * DT;
    m.t += DT;
    m.animate(DT, 9);
    if (i % 240 < 60) continue;
    const w = i < 240 ? 0 : 1;
    least[w] = Math.min(least[w], m.model.walk.legs.filter((L) => L.u >= 1).length);
  }
  assert.ok(least[0] >= 3 && least[1] >= 3, `${least} down`);
});

test('its blow and its tusk are the same for the windup and the strike, on every screen', () => {
  const seen = new Set();
  for (let n = 1; n < 60; n++) {
    const [here, there] = [beetle(n), { type: 'tuskbeetle', serverId: 'wild_test_beetle_1', serverAuthoritative: true, stateN: n + 1 }];
    noteBlow(here, 'windup');
    const wound = [strokeOf(here, 3), tuskSide(here)];
    here.stateN++;
    noteBlow(here, 'attack');
    noteBlow(there, 'attack'); // one that came into sight as the blow fell
    for (const m of [here, there]) assert.deepEqual([strokeOf(m, 3), tuskSide(m)], wound);
    seen.add(String(wound));
  }
  assert.equal(seen.size, 6, 'all three blows, with either tusk');
});

test('it gores from under with both tusks, hooks across with one, and rams with its wings going', () => {
  const does = [0, 1, 2].map((n) => {
    const m = about(n);
    const { tusks, cases, wings, head } = m.model.parts;
    const seen = { low: 9, high: 0, turned: [0, 0], open: 0, flew: false, sunk: 9 };
    const each = () => {
      const y = at(tusks[0]).y;
      const reach = box(tusks[0]);
      seen.low = Math.min(seen.low, reach.min.y);
      seen.high = Math.max(seen.high, reach.max.y);
      const way = new THREE.Vector3(0, 0, 1).transformDirection(head.matrixWorld).x;
      seen.turned = [Math.min(seen.turned[0], way), Math.max(seen.turned[1], way)];
      seen.open = Math.max(seen.open, -cases[0].rotation.y);
      seen.flew ||= wings[0].visible;
      seen.sunk = Math.min(seen.sunk, reach.min.y, box(tusks[1]).min.y, y);
    };
    told(m, 'windup', 0.55, each);
    told(m, 'attack', 0.35, each);
    assert.ok(seen.sunk > -0.06, `blow ${n} drives its tusks ${seen.sunk.toFixed(2)} m into the floor`);
    return seen;
  });
  assert.ok(does[0].low < 0.2 && does[0].high > 1.7, `gores from ${does[0].low.toFixed(2)} to ${does[0].high.toFixed(2)} m`);
  assert.ok(does[1].turned[1] - does[1].turned[0] > 1.1, `hooks from ${does[1].turned.map((v) => v.toFixed(2))}`);
  assert.ok(does[2].open > 0.6 && does[2].flew, `rams with its cases ${does[2].open.toFixed(2)} open`);
  for (const n of [0, 1]) assert.ok(does[n].open < 0.2 && !does[n].flew, `blow ${n} keeps its cases shut`);
});

test('struck down it ends on its back, on the ground, its legs drawn in and its light out', () => {
  for (const side of [1, -1]) {
    const m = beetle();
    told(m, 'chase', 0.5);
    const lit = m.model.parts.fire.color.r;
    Object.assign(m, { dead: true, deadT: 0, deadFlags: {}, deadSide: side, hvy: 0, loot: [1] });
    for (let i = 0; i < 150; i++) m.deadAnim(DT);
    m.obj.updateMatrixWorld(true);
    const { body, fire, toes } = m.model.parts;
    assert.ok(new THREE.Vector3(0, 1, 0).transformDirection(body.matrixWorld).y < -0.8, 'it is on its back');
    const all = box(m.obj);
    assert.ok(all.min.y > -0.12 && all.min.y < 0.12, `it lies ${all.min.y.toFixed(2)} m from the ground`);
    for (const f of toes) assert.ok(at(f).y > 0.8, 'its feet are in the air');
    assert.ok(fire.color.r < lit * 0.3, 'its light is out');
  }
});
