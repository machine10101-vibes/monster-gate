import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { JOINT_TYPES } from '../src/entities/limbJoints.js';
import { Monster, MONSTER_BUILDERS } from '../src/entities/monsters.js';
import { serverAnimState, strokesOf } from '../src/entities/serverAnim.js';
import { strokeOf } from '../src/entities/blow.js';

const DT = 1 / 60;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const quiet = () => new Proxy({}, { get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : () => ({ mesh: new THREE.Object3D() })) });
/** A Demon Knight as World 1 drives him, with nothing round him but flat ground and a hunter. */
function knight(state = 'idle') {
  const m = new Monster({
    scene: new THREE.Scene(), monsters: [], fx: quiet(), vfx: quiet(), audio: quiet(), hud: quiet(), time: 0,
    shake() {}, punch() {}, slowmo() {}, spawnProjectile() {}, screenOf: () => [0, 0, false],
    world: { heightAt: () => 0, isWater: () => false, resolve: () => false, playable: () => true, clampToZone: (x, z) => [x, z], realm: 'over', canStep: () => true },
    player: { pos: { x: 0, y: 0, z: 9 }, dead: false },
  }, 'demonknight', 0, 0);
  Object.assign(m, { spawnT: 0, yaw: 0, vyaw: 0, prevYaw: 0, phase: 0, serverAuthoritative: true, serverId: 'm1', stateN: 1 });
  m.applyServerAnimState(state);
  return m;
}
function run(m, secs, seen = () => {}) {
  for (let s = 0; s < secs - 1e-6; s += DT) {
    if (m.dead) m.deadAnim(DT);
    else {
      m.t += DT;
      m.animate(DT, 9);
    }
    m.obj.updateMatrixWorld(true);
    seen(m);
  }
}
const meshes = (root) => {
  const out = [];
  root.traverse((o) => o.isMesh && out.push(o));
  return out;
};
const point = (m) => m.model.parts.sword.localToWorld(V(0, m.model.edge[1], 0));
const fire = (m) => m.model.fire.color.g;

test('the Demon Knight is a suit of iron of his own: sword, shield, crown and the fire inside him', () => {
  const a = MONSTER_BUILDERS.demonknight();
  const b = MONSTER_BUILDERS.demonknight();
  const tris = meshes(a.root).reduce((n, m) => n + m.geometry.index.count / 3, 0);
  assert.ok(tris > 60000 && tris < 95000, `triangles ${tris}`);
  const size = new THREE.Box3().setFromObject(a.root, true).getSize(V());
  assert.ok(size.y > 3.2 && size.y < 3.8, `as tall as he was: ${size.y}`);
  for (const k of ['sword', 'shield', 'skirts', 'capL', 'capR', 'tasL', 'tasR', 'head']) assert.ok(a.parts[k], k);
  for (const k of ['head', 'body', 'sword', 'shield']) assert.ok(meshes(a.parts[k]).some((m) => m.material === a.fire), `fire in his ${k}`);
  assert.notEqual(a.fire, b.fire, 'each burns by himself');
  assert.notEqual(a.mat, b.mat, 'and is lit by himself when struck');
  meshes(a.root).forEach((m, i) => {
    assert.equal(m.geometry, meshes(b.root)[i].geometry, 'they share the carving');
    assert.equal(m.userData.sharedGeo, true);
  });
  assert.ok(!JOINT_TYPES.includes('demonknight'), 'his wrists and ankles are his own');
});

test('his shield faces the hunter he goes after, however his arm is bent', () => {
  for (const state of ['idle', 'chase', 'wander']) {
    const m = knight(state);
    run(m, 0.6);
    run(m, 1.5, () => {
      const to = V(0, 0, 1).transformDirection(m.model.parts.shield.matrixWorld);
      const up = V(0, 1, 0).transformDirection(m.model.parts.shield.matrixWorld);
      assert.ok(to.z > (state === 'chase' ? 0.85 : 0.6) && up.y > 0.8, `${state}: faces ${to.toArray()} up ${up.toArray()}`);
    });
  }
});

test('three blows: he cuts across, he hews down, and he rams with the shield; his fire climbs as each gathers', () => {
  assert.equal(strokesOf('demonknight'), 3);
  const way = (n) => strokeOf({ type: 'demonknight', serverId: 'm1', blow: { n } }, 3);
  const blow = (kind) => {
    let n = 2;
    while (way(n) !== kind) n++;
    const m = knight('chase');
    run(m, 1);
    const before = fire(m);
    m.stateN = n;
    m.applyServerAnimState('windup');
    assert.equal(m.state, serverAnimState('demonknight', 'windup', kind));
    const out = { high: 0, side: [0, 0], far: 0, low: 9, shield: 0 };
    run(m, 0.55, () => {
      const at = point(m);
      out.high = Math.max(out.high, at.y);
      out.side = [Math.min(out.side[0], at.x), Math.max(out.side[1], at.x)];
    });
    assert.ok(fire(m) > before + 0.3, `he burns up: ${before} to ${fire(m)}`);
    m.stateN++;
    m.applyServerAnimState('attack');
    run(m, 0.3, () => {
      const at = point(m);
      out.far = Math.max(out.far, at.z);
      out.low = Math.min(out.low, at.y);
      out.side = [Math.min(out.side[0], at.x), Math.max(out.side[1], at.x)];
      out.shield = Math.max(out.shield, m.model.parts.shield.getWorldPosition(V()).z);
    });
    return out;
  };
  const cleave = blow(0);
  assert.ok(cleave.side[1] > 1.4 && cleave.side[0] < -1.2, `from one side to the other: ${cleave.side}`);
  assert.ok(cleave.far > 2.5, `it reaches ${cleave.far} m`);
  const hew = blow(1);
  assert.ok(hew.high > 4 && hew.low < 0.9 && hew.far > 2.6, `up over him and down before him: ${JSON.stringify(hew)}`);
  const bash = blow(2);
  assert.ok(bash.shield > 1.6 && bash.shield > cleave.shield + 0.5, `his shield goes out to ${bash.shield} m`);
});

test('struck down he goes to one knee, his fire goes out, and the empty suit falls to pieces', () => {
  for (const side of [1, -1]) {
    const m = knight('chase');
    run(m, 0.5);
    Object.assign(m, { dead: true, deadT: 0, deadFlags: {}, deadSide: side, hvy: 0, loot: [1] });
    const p = m.model.parts;
    const tall = p.head.getWorldPosition(V()).y;
    run(m, 0.75);
    assert.ok(p.hip.getWorldPosition(V()).y < 1.2 && p.head.getWorldPosition(V()).y > tall * 0.45, 'on one knee, his back still up');
    assert.ok(Math.min(p.kneeL.getWorldPosition(V()).y, p.kneeR.getWorldPosition(V()).y) - m.y < 0.35, 'a knee on the ground');
    assert.ok(fire(m) > 1.5, `it blazes: ${fire(m)}`);
    run(m, 1.75);
    assert.equal(fire(m), 0, 'and is out');
    const pieces = m.boneFall.all.map((b) => b.o);
    assert.ok(pieces.length > 14 && pieces.every((o) => o.parent === m.obj), 'nothing holds the pieces together');
    for (const o of [p.head, p.body, p.shield, p.hand]) assert.ok(new THREE.Box3().setFromObject(o, true).min.y > -0.15 && o.getWorldPosition(V()).y < 1.2, 'they lie on the ground');
  }
});
