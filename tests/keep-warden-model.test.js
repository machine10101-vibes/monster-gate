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
/** A Keep Warden as World 1 drives him, with nothing round him but flat ground and a hunter. */
function warden(state = 'idle') {
  const m = new Monster({
    scene: new THREE.Scene(), monsters: [], fx: quiet(), vfx: quiet(), audio: quiet(), hud: quiet(), time: 0,
    shake() {}, punch() {}, slowmo() {}, spawnProjectile() {}, screenOf: () => [0, 0, false],
    world: { heightAt: () => 0, isWater: () => false, resolve: () => false, playable: () => true, clampToZone: (x, z) => [x, z], realm: 'over', canStep: () => true },
    player: { pos: { x: 0, y: 0, z: 9 }, dead: false },
  }, 'keepwarden', 0, 0);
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
const at = (o) => o.getWorldPosition(V());
const U = 0.0615;
/** The middle of the hammer's head, and the point of the sword. */
const head = (m) => m.model.parts.shield.localToWorld(V(0, 14.2 * U, 0));
const point = (m) => m.model.parts.sword.localToWorld(V(0, m.model.edge[1], 0));
const up = (o) => V(0, 1, 0).transformDirection(o.matrixWorld);

test('the Keep Warden is half of the one suit and half of the other, with a weapon from each and the Gate\'s rune on his chest', () => {
  const a = MONSTER_BUILDERS.keepwarden();
  const b = MONSTER_BUILDERS.keepwarden();
  const tris = meshes(a.root).reduce((n, m) => n + m.geometry.index.count / 3, 0);
  assert.ok(tris > 80000 && tris < 115000, `triangles ${tris}`);
  a.root.updateMatrixWorld(true);
  const box = (k) => new THREE.Box3().setFromObject(a.parts[k], true);
  for (const k of ['sword', 'shield', 'cape', 'keys', 'skirts', 'capL', 'capR', 'tasL', 'tasR', 'bodyW', 'headW', 'hipW']) assert.ok(a.parts[k], k);
  // The white halves stop at the seam, over toward his sword arm by no more than the teeth of it.
  for (const k of ['bodyW', 'headW', 'hipW']) assert.ok(box(k).max.x < 0.2 && box(k).min.x < -0.15, `${k} is on his left`);
  const tone = (k) => {
    let [sum, n] = [0, 0];
    for (const m of meshes(a.parts[k])) if (m.material === a.mat && m.parent === a.parts[k]) for (const v of m.geometry.attributes.color.array) { sum += v; n++; }
    return sum / n;
  };
  for (const [black, white] of [['capR', 'capL'], ['armR', 'armL'], ['kneeR', 'kneeL'], ['footR', 'footL'], ['body', 'bodyW'], ['head', 'headW']]) assert.ok(tone(white) > tone(black) * 1.6, `${white} is bright and ${black} is black: ${tone(white)}, ${tone(black)}`);
  for (const k of ['head', 'headW', 'body', 'sword', 'shield']) assert.ok(meshes(a.parts[k]).some((m) => m.material === a.fire), `light in his ${k}`);
  assert.notEqual(a.fire, b.fire, 'each burns by himself');
  assert.notEqual(a.mat, b.mat, 'and is lit by himself when struck');
  assert.ok(!JOINT_TYPES.includes('keepwarden'), 'his wrists and ankles are his own');
});

test('he carries the hammer up and before him as he does the sword, clear of the ground, whatever he does', () => {
  for (const state of ['idle', 'chase', 'wander']) {
    const m = warden('chase');
    run(m, 0.6);
    m.stateN++;
    m.applyServerAnimState(state);
    run(m, 0.8);
    run(m, state === 'idle' ? 14 : 1.5, () => {
      const way = up(m.model.parts.shield);
      assert.ok(way.y > 0.25 && way.z > 0.35, `${state} ${m.t}: up ${way.y}, forward ${way.z}`);
      assert.ok(head(m).y > 1.2, `${state}: ${head(m).y} m up`);
    });
  }
});

test('three blows: the sword across, the hammer down, and both shut like a gate; the fire rises with the one and the light with the other', () => {
  assert.equal(strokesOf('keepwarden'), 3);
  const way = (n) => strokeOf({ type: 'keepwarden', serverId: 'm1', blow: { n } }, 3);
  const blow = (kind) => {
    let n = 2;
    while (way(n) !== kind) n++;
    const m = warden('chase');
    run(m, 1);
    const calm = m.model.fire.color.clone();
    m.stateN = n;
    m.applyServerAnimState('windup');
    assert.equal(m.state, serverAnimState('keepwarden', 'windup', kind));
    const out = { sword: { side: [9, -9], far: 0 }, hammer: { side: [9, -9], far: 0, low: 9, high: 0 } };
    const watch = () => {
      for (const [k, v] of [['sword', point(m)], ['hammer', head(m)]]) {
        const o = out[k];
        o.side = [Math.min(o.side[0], v.x), Math.max(o.side[1], v.x)];
        o.far = Math.max(o.far, v.z);
        o.low = Math.min(o.low ?? 9, v.y);
        o.high = Math.max(o.high ?? 0, v.y);
      }
    };
    run(m, 0.55, watch);
    const lit = m.model.fire.color;
    assert.ok(lit.r + lit.b > calm.r + calm.b + 0.5, 'he blazes as it gathers');
    out.red = lit.r / lit.b;
    m.stateN++;
    m.applyServerAnimState('attack');
    run(m, 0.3, watch);
    out.apart = head(m).distanceTo(m.model.parts.sword.localToWorld(V(0, 1.1, 0)));
    return out;
  };
  const cleave = blow(0);
  assert.ok(cleave.sword.side[1] > 1.5 && cleave.sword.side[0] < -0.8 && cleave.sword.far > 2, `the sword goes round him: ${JSON.stringify(cleave)}`);
  assert.ok(cleave.red > 1.6, `with the fire: ${cleave.red}`);
  const smash = blow(1);
  assert.ok(smash.hammer.high > 3.4 && smash.hammer.low < 0.75 && smash.hammer.far > 1.7, `the hammer comes down before him: ${JSON.stringify(smash)}`);
  assert.ok(smash.red < 0.6, `with the light: ${smash.red}`);
  const shut = blow(2);
  assert.ok(shut.sword.side[1] > 1.8 && shut.hammer.side[0] < -1.4 && shut.sword.far > 1.8 && shut.hammer.far > 1.3, `both are flung wide and brought round: ${JSON.stringify(shut)}`);
  assert.ok(shut.apart < 0.8, `and meet: ${shut.apart} m apart`);
  assert.ok(shut.red > 0.8 && shut.red < 1.25, `with both: ${shut.red}`);
});

test('struck down he kneels, the weld goes, and each half of him falls to its own side and stays on the ground', () => {
  for (const side of [1, -1]) {
    const m = warden('chase');
    run(m, 0.5);
    Object.assign(m, { dead: true, deadT: 0, deadFlags: {}, deadSide: side, hvy: 0, loot: [1] });
    const p = m.model.parts;
    const tall = at(p.head).y;
    run(m, 0.9, () => assert.ok(new THREE.Box3().setFromObject(p.shield, true).min.y > -0.12, 'the hammer stays out of the ground'));
    assert.ok(at(p.head).y > tall * 0.45 && Math.min(at(p.kneeL).y, at(p.kneeR).y) < 0.45, `on one knee, his back still up: ${at(p.head).y} of ${tall}, ${at(p.kneeL).y}, ${at(p.kneeR).y}`);
    assert.ok(at(p.headW).distanceTo(at(p.head)) < 0.02, 'and still in one piece');
    run(m, 1.5);
    assert.equal(p.hip.parent, m.obj);
    assert.equal(p.white.parent, m.obj);
    for (const [o, half] of [[p.bodyW, p.white], [p.armL, p.white], [p.legL, p.white], [p.body, p.hip], [p.legR, p.hip]]) {
      let g = o;
      while (g && g !== half) g = g.parent;
      assert.equal(g, half, 'each half holds together');
    }
    const [w, b] = [p.bodyW, p.body].map((o) => o.localToWorld(V(o === p.bodyW ? -0.25 : 0.25, 0.5, 0)));
    assert.ok(b.x - w.x > 0.9, `the black half lies to his right and the white to his left: ${b.x - w.x}`);
    for (const k of ['hip', 'white', 'hand', 'shield', 'head', 'headW', 'capL', 'capR']) {
      const lies = new THREE.Box3().setFromObject(p[k], true);
      assert.ok(Math.abs(lies.min.y - m.y) < 0.2 && at(p[k]).y - m.y < 1.35, `${k} lies on the ground: ${lies.min.y}, ${at(p[k]).y}`);
    }
    assert.ok(new THREE.Box3().setFromObject(p.sword, true).max.y - m.y < 0.5, 'the sword lies on its flat');
  }
});
