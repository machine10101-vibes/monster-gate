import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { SNOW_WOLF, buildSnowWolf } from '../src/entities/snowWolf.js';
import { buildTimberWolf } from '../src/entities/timberWolf.js';
import { Monster } from '../src/entities/monsters.js';
import { serverAnimState, strokesOf } from '../src/entities/serverAnim.js';
import { strokeOf } from '../src/entities/blow.js';

const meshes = (root) => {
  const out = [];
  root.traverse((o) => o.isMesh && out.push(o));
  return out;
};
const V = () => new THREE.Vector3();
const DT = 1 / 60;
const quiet = () => new Proxy({}, { get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : () => ({ mesh: new THREE.Object3D() })) });
/** A Giant Snow Wolf as World 1 drives it, with nothing round it but flat ground and a hunter. */
function wolf(state = 'idle', fx = quiet()) {
  const game = {
    scene: new THREE.Scene(), monsters: [], fx, vfx: quiet(), audio: quiet(), hud: quiet(), time: 0,
    shake() {}, punch() {}, slowmo() {}, spawnProjectile() {}, screenOf: () => [0, 0, false],
    world: { heightAt: () => 0, isWater: () => false, resolve: () => false, playable: () => true, clampToZone: (x, z) => [x, z], realm: 'over', canStep: () => true },
    player: { pos: { x: 0, y: 0, z: 9 }, dead: false },
  };
  const m = new Monster(game, 'giantsnowwolf', 0, 0);
  Object.assign(m, { spawnT: 0, yaw: 0, vyaw: 0, prevYaw: 0, phase: 0, serverAuthoritative: true, serverId: 'm1', stateN: 1 });
  m.applyServerAnimState(state);
  return m;
}
function run(m, secs, seen = () => {}) {
  for (let s = 0; s < secs - 1e-6; s += DT) {
    m.t += DT;
    m.animate(DT, 9);
    m.obj.updateMatrixWorld(true);
    seen(m);
  }
}
const at = (m, part) => m.model.parts[part].getWorldPosition(V());
const paws = (m) => m.model.walk.legs.slice(0, 2).map((L) => L.foot.getWorldPosition(V()));

test('the Giant Snow Wolf has a body of its own: twice a Timberfang, with ice on it, on four paws', () => {
  const w = buildSnowWolf();
  const t = buildTimberWolf();
  assert.ok(w.tris > 60000 && w.tris < 95000, `triangles ${w.tris}`);
  assert.equal(meshes(w.root).reduce((n, m) => n + m.geometry.index.count / 3, 0), w.tris);
  assert.ok(meshes(w.root).length < 36, `${meshes(w.root).length} pieces`);
  for (const k of ['body', 'neck', 'head', 'jaw']) assert.notEqual(meshes(w.parts[k])[0].geometry, meshes(t.parts[k])[0].geometry, k);
  assert.ok(meshes(w.parts.head).some((m) => m.material.isMeshBasicMaterial), 'lit eyes');
  w.root.updateMatrixWorld(true);
  for (const L of w.walk.legs) {
    const sole = (L.toes || L.foot).getWorldPosition(V()).y - (L.toes ? L.ball : L.sole);
    assert.ok(Math.abs(sole) < 0.02, `pad ${sole.toFixed(3)} m off the ground`);
  }
  // Heavy in front: the hump of its shoulders stands over its loin.
  const top = (part) => new THREE.Box3().setFromObject(meshes(w.parts[part]).find((m) => m.parent === w.parts[part])).max.y;
  assert.ok(top('body') > top('loin') + 0.1, `${top('body')} over ${top('loin')}`);
});

test('a pack of them shares the carved geometry, and each has its own material', () => {
  const [a, b] = [buildSnowWolf(), buildSnowWolf()];
  assert.notEqual(a.mat, b.mat, 'a hit flash on one must not light the others');
  meshes(a.root).forEach((m, i) => {
    assert.equal(m.geometry, meshes(b.root)[i].geometry);
    assert.equal(m.userData.sharedGeo, true, 'Monster.dispose() must leave shared geometry alone');
  });
});

test('four blows, the same for the windup and the strike: it rends, crushes, rakes and hooks', () => {
  assert.equal(strokesOf('giantsnowwolf'), 4);
  assert.equal(SNOW_WOLF.ways.length, 4);
  const way = (n) => strokeOf({ type: 'giantsnowwolf', serverId: 'm1', blow: { n } }, 4);
  const blow = (kind) => {
    let n = 2;
    while (way(n) !== kind) n++;
    const m = wolf('chase');
    run(m, 0.4);
    const stood = { head: at(m, 'head').y, paws: paws(m) };
    m.stateN = n;
    m.applyServerAnimState('windup');
    assert.equal(m.state, serverAnimState('giantsnowwolf', 'windup', kind));
    const out = { stood, high: [0, 0], headHigh: 0, headLow: 9 };
    run(m, 0.55, () => {
      paws(m).forEach((p, i) => (out.high[i] = Math.max(out.high[i], p.y)));
      out.headHigh = Math.max(out.headHigh, at(m, 'head').y);
      out.headLow = Math.min(out.headLow, at(m, 'head').y);
    });
    m.stateN++;
    m.applyServerAnimState('attack');
    run(m, 0.05);
    out.hit = { head: at(m, 'head'), jaw: at(m, 'jaw'), paws: paws(m) };
    out.after = 0;
    run(m, 0.25, () => (out.after = Math.max(out.after, at(m, 'head').y)));
    return out;
  };
  const rend = blow(0);
  assert.ok(rend.hit.jaw.z > 3 && rend.hit.head.y < rend.headHigh - 0.6, `its teeth come down on what is in front of it: ${rend.hit.jaw.toArray()} from ${rend.headHigh}`);
  const crush = blow(1);
  assert.ok(Math.min(...crush.high) > 1.5 && crush.headHigh > crush.stood.head + 0.8, `both forepaws off the ground: ${crush.high}, ${crush.headHigh}`);
  assert.ok(Math.max(...crush.hit.paws.map((p) => p.y)) < 0.5, `and down again: ${crush.hit.paws.map((p) => p.y)}`);
  assert.ok(Math.min(...crush.hit.paws.map((p) => p.z)) > Math.max(...crush.stood.paws.map((p) => p.z)) + 0.4, 'in front of it');
  const rake = blow(2);
  assert.ok(rake.high[1] > 1 && rake.high[0] < 0.6, `only its right paw: ${rake.high}`);
  assert.ok(rake.hit.paws[1].z > rake.stood.paws[1].z + 0.8, 'reaches');
  const hook = blow(3);
  assert.ok(hook.headLow < hook.stood.head - 0.6 && hook.after > hook.headLow + 1.2, `from ${hook.headLow} up to ${hook.after}`);
});

test('it breathes frost, and the ice cracks once under its paws', () => {
  const put = [];
  const fx = new Proxy({}, { get: (_, k) => (k === 'emit' ? (...a) => put.push(a) : () => ({ mesh: new THREE.Object3D() })) });
  const real = Date.now;
  let now = real();
  Date.now = () => now;
  try {
    const m = wolf('idle', fx);
    const muzzle = at(m, 'jaw');
    run(m, 4, () => (now += 1000 / 60));
    // (What it digs out of the ice as it waits is another colour.)
    const breaths = put.filter((a) => a[6] === 0xe6f4ff);
    assert.ok(breaths.length >= 3 && breaths.length < 16, `${breaths.length} breaths`);
    for (const [x, y, z] of breaths) assert.ok(Math.hypot(x - muzzle.x, z - muzzle.z) < 2.6 && y > 0.4, `from its mouth: ${[x, y, z]}, not ${muzzle.toArray()}`);
  } finally {
    Date.now = real;
  }
  const m = wolf('chase');
  let cracks = 0;
  m.game.vfx = new Proxy({}, { get: (_, k) => (k === 'crack' ? () => cracks++ : () => ({ mesh: new THREE.Object3D() })) });
  run(m, 0.4);
  let n = 2;
  while (strokeOf({ type: 'giantsnowwolf', serverId: 'm1', blow: { n } }, 4) !== 1) n++;
  m.stateN = n;
  m.applyServerAnimState('windup');
  run(m, 0.55);
  const before = cracks;
  m.stateN++;
  m.applyServerAnimState('attack');
  run(m, 0.35);
  assert.equal(cracks - before, 1);
});

test('left alone it lies down to keep watch, howls and digs, and gets up again', () => {
  const kept = SNOW_WOLF.habits;
  const [howl, lie, dig] = kept;
  const through = (h) => {
    SNOW_WOLF.habits = [[1, ...h.slice(1)]];
    const m = wolf('idle');
    const s = { low: 9, high: 0, head: 0, paw: 0 };
    run(m, 18, () => {
      const y = m.model.parts.body.getWorldPosition(V()).y;
      Object.assign(s, { low: Math.min(s.low, y), high: Math.max(s.high, y), head: Math.max(s.head, at(m, 'head').y), paw: Math.max(s.paw, paws(m)[1].z) });
    });
    return s;
  };
  try {
    const down = through(lie);
    assert.ok(down.low < 1.4 && down.high > 1.95, `down and up: ${down.low} ${down.high}`);
    const sung = through(howl);
    assert.ok(sung.head > down.head + 0.1, `its head goes back: ${sung.head}, not ${down.head}`);
    assert.ok(through(dig).paw > sung.paw + 0.1, 'a paw goes out in front of it');
  } finally {
    SNOW_WOLF.habits = kept;
  }
});

test('struck down it rolls over on its side and lies on the ground', () => {
  for (const side of [1, -1]) {
    const m = wolf('chase');
    run(m, 0.4);
    Object.assign(m, { dead: true, deadT: 0, deadFlags: {}, deadSide: side, hvy: 0, loot: [1] });
    for (let i = 0; i < 84; i++) m.deadAnim(DT);
    m.obj.updateMatrixWorld(true);
    let low = 9;
    let high = 0;
    const v = V();
    for (const o of meshes(m.obj)) {
      const p = o.geometry.attributes.position;
      for (let i = 0; i < p.count; i += 5) {
        const y = v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld).y;
        low = Math.min(low, y);
        high = Math.max(high, y);
      }
    }
    assert.ok(low > -0.16 && low < 0.16, `on the ground: ${low}`);
    assert.ok(high < 2.4, `on its side: ${high}`);
  }
});
