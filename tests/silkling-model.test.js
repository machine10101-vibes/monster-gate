import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { Monster } from '../src/entities/monsters.js';
import { DONE, armOf, buildSilkling } from '../src/entities/silkling.js';
import { noteBlow, strokeOf } from '../src/entities/blow.js';
import { strokesOf } from '../src/entities/serverAnim.js';
import { glance } from '../src/entities/beastMoves.js';

/** The Silkling's body (src/entities/silklingForm.js) and how she moves (src/entities/silkling.js). */
const quiet = () => new Proxy({}, { get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : () => ({ mesh: new THREE.Object3D() })) });
const silkling = (stateN = 1, id = 'loom_test_silkling_1') => {
  const game = {
    scene: new THREE.Scene(), monsters: [], fx: quiet(), vfx: quiet(), audio: quiet(), hud: quiet(), time: 0,
    shake() {}, punch() {}, slowmo() {}, spawnProjectile() {}, screenOf: () => [0, 0, false],
    world: { heightAt: () => 0, isWater: () => false, resolve: () => false, playable: () => true, clampToZone: (x, z) => [x, z], realm: 'over', canStep: () => true },
    player: { pos: { x: 0, y: 0, z: 9 }, dead: false },
  };
  const m = new Monster(game, 'silkling', 0, 0);
  return Object.assign(m, { spawnT: 0, yaw: 0, vyaw: 0, prevYaw: 0, phase: 0, serverAuthoritative: true, serverId: id, stateN });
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
/** One that is about to give blow `n`: 0 comes down with both claws, 1 stabs with one and then the other, 2 bites. */
function about(n) {
  const m = silkling();
  told(m, 'chase', 0.5);
  while (strokeOf({ ...m, blow: { n: m.stateN + 1 } }, 3) !== n) m.stateN++;
  return m;
}
/** Where the thread is as it is drawn: the far end of each length of it, in the world. */
const thread = (m) => {
  const o = m.model.thread;
  const M = new THREE.Matrix4();
  return Array.from({ length: o.count }, (_, i) => { o.getMatrixAt(i, M); return new THREE.Vector3(0, 0, 0).applyMatrix4(M).applyMatrix4(o.matrixWorld); });
};

test('she stands on eight legs, every foot on the ground, her body slung between her knees and her mother\'s mask on her back', () => {
  const b = buildSilkling();
  b.root.updateMatrixWorld(true);
  assert.equal(b.walk.legs.length, 8);
  assert.ok(b.tris > 35000 && b.tris < 52000, `triangles ${b.tris}`);
  for (const L of b.walk.legs) {
    assert.ok(Math.abs(at(L.foot).y - L.sole) < 0.02, `foot ${at(L.foot).y}`);
    assert.ok(at(L.knee).y > at(b.parts.body).y + 0.1, 'her knees are over her back');
  }
  const { array } = b.parts.belly.children.find((o) => o.isMesh).geometry.attributes.color;
  let pale = 0;
  for (let i = 0; i < array.length; i += 3) if (Math.min(array[i], array[i + 1], array[i + 2]) > 0.5) pale++;
  assert.ok(pale > 400, `${pale} of the mask`);
});

test('she goes on two sets of four: never fewer than four feet are down', () => {
  const m = silkling();
  told(m, 'chase', 0.5);
  const least = [8, 8];
  for (let i = 0; i < 480; i++) {
    m.z += (i < 240 ? 1.4 : 4.4) * DT;
    m.t += DT;
    m.animate(DT, 9);
    if (i % 240 < 60) continue;
    const w = i < 240 ? 0 : 1;
    least[w] = Math.min(least[w], m.model.walk.legs.filter((L) => L.u >= 1).length);
  }
  assert.ok(least[0] >= 4 && least[1] >= 3, `${least} down`);
});

test('her blow and the leg she leads with are the same for the windup and the strike, on every screen', () => {
  assert.equal(strokesOf('silkling'), 3);
  const seen = new Set();
  for (let n = 1; n < 80; n++) {
    const [here, there] = [silkling(n), { type: 'silkling', serverId: 'loom_test_silkling_1', serverAuthoritative: true, stateN: n + 1 }];
    noteBlow(here, 'windup');
    const wound = [strokeOf(here, 3), armOf(here)];
    here.stateN++;
    noteBlow(here, 'attack');
    noteBlow(there, 'attack'); // one that came into sight as the blow fell
    for (const m of [here, there]) assert.deepEqual([strokeOf(m, 3), armOf(m)], wound);
    seen.add(String(wound));
  }
  assert.equal(seen.size, 6, 'all three blows, with either leg');
});

test('she comes down with both blades, or stabs with one and then the other, or bites; and never into the floor', () => {
  const does = [0, 1, 2].map((n) => {
    const m = about(n);
    const { shins, body, jaws } = m.model.parts;
    const feet = m.model.walk.legs.map((L) => L.foot);
    const seen = { high: [0, 0], low: [9, 9], when: [0, 0], nose: 0, sunk: 9, fang: 9, far: 0 };
    let clock = 0;
    const each = () => {
      clock += DT;
      [0, 1].forEach((i) => {
        const y = at(feet[i]).y;
        seen.high[i] = Math.max(seen.high[i], y);
        if (clock > 0.2 && y < 0.12 && at(feet[i]).z > 1.4 && !seen.when[i]) seen.when[i] = clock;
      });
      seen.nose = Math.max(seen.nose, new THREE.Vector3(0, 0, 1).transformDirection(body.matrixWorld).y);
      seen.fang = Math.min(seen.fang, box(jaws[0].fang).min.y);
      seen.far = Math.max(seen.far, at(jaws[0].fang).z);
      seen.sunk = Math.min(seen.sunk, box(shins[0]).min.y, box(shins[1]).min.y, box(body).min.y);
    };
    told(m, 'windup', 0.55, each);
    told(m, 'attack', 0.35, each);
    assert.ok(seen.sunk > -0.08, `blow ${n} drives her ${seen.sunk.toFixed(2)} m into the floor`);
    return seen;
  });
  const [plunge, stabs, bite] = does;
  assert.ok(plunge.nose > 0.7 && Math.min(...plunge.high) > 1.8, `rears ${plunge.nose.toFixed(2)}, blades ${plunge.high.map((v) => v.toFixed(2))} m up`);
  assert.ok(Math.abs(plunge.when[0] - plunge.when[1]) < 0.05 && Math.abs(plunge.when[0] - 0.55) < 0.07, `both down at ${plunge.when.map((v) => v.toFixed(2))} s`);
  assert.ok(Math.abs(stabs.when[0] - stabs.when[1]) > 0.1 && Math.abs(Math.max(...stabs.when) - 0.55) < 0.07, `one and then the other, at ${stabs.when.map((v) => v.toFixed(2))} s`);
  assert.ok(bite.fang < 0.3 && bite.far > plunge.far, `her fangs come down to ${bite.fang.toFixed(2)} m`);
});

test('her thread lies where she has been, and left alone she goes back for it, draws it out and lets it go', () => {
  const m = silkling();
  told(m, 'wander', 0.2);
  for (let i = 0; i < 420; i++) {
    m.yaw = m.vyaw = i < 240 ? 0 : Math.PI / 2;
    m[i < 240 ? 'z' : 'x'] += 1.6 * DT;
    m.t += DT;
    m.animate(DT, 9);
  }
  m.obj.updateMatrixWorld(true);
  const line = thread(m);
  assert.ok(line.slice(4).every((p) => p.y < 0.12 && p.y > -0.02), 'it lies on the floor behind her');
  const back = line.at(-1);
  assert.ok(back.z < m.z - 2 && back.x < m.x - 1, 'and goes round the corner she went round');

  const one = silkling(1, 'loom_test_silkling_2');
  let from = 0;
  while (Math.floor(glance(one, from * 7 + 1, 7).what * 0.999 * 4) !== 0) from++;
  const clock = Date.now;
  let t = from * 7;
  Date.now = () => t * 1000;
  try {
    const foot = one.model.walk.legs[7].foot;
    const seen = { up: 0, held: 0, thrum: 0 };
    one.applyServerAnimState('idle');
    for (let i = 0; i < 7 / DT; i++) {
      t += DT;
      one.t = t;
      one.animate(DT, 9);
      one.obj.updateMatrixWorld(true);
      seen.up = Math.max(seen.up, at(foot).y);
      seen.thrum = Math.max(seen.thrum, one.silk.thrum);
      if (one.silk.hook > 0.98) {
        seen.held++;
        assert.ok(Math.min(...thread(one).slice(0, 3).map((p) => p.distanceTo(at(foot)))) < 0.75, 'it is round her claw');
      }
    }
    assert.ok(seen.up > 0.6 && seen.held > 12 && seen.thrum > 0.5, JSON.stringify(seen));
  } finally { Date.now = clock; }
});

test('struck down she ends on her back with her legs drawn in and her light out; and what has the other end of the thread takes her home', () => {
  for (const loot of [[1], null]) for (const side of [1, -1]) {
    const m = silkling();
    for (let i = 0; i < 200; i++) { m.z += 1.6 * DT; m.t += DT; m.animate(DT, 9); }
    const lit = m.model.fire.color.r;
    const z = m.z;
    Object.assign(m, { dead: true, deadT: 0, deadFlags: {}, deadSide: side, hvy: 0, loot, keepBody: !!loot });
    const until = loot ? 3.2 : DONE.gone;
    for (let i = 0; i < until / DT; i++) {
      m.deadAnim(DT);
      m.obj.updateMatrixWorld(true);
      if (i % 6 === 0) assert.ok(box(m.model.parts.body).min.y > -0.1, `she goes ${box(m.model.parts.body).min.y.toFixed(2)} m into the floor at ${(i * DT).toFixed(1)} s`);
    }
    const { body } = m.model.parts;
    assert.ok(new THREE.Vector3(0, 1, 0).transformDirection(body.matrixWorld).y < -0.8, 'she is on her back');
    assert.ok(box(body).min.y < 0.12, `she lies ${box(body).min.y.toFixed(2)} m from the ground`);
    const middle = at(body);
    for (const L of m.model.walk.legs) assert.ok(Math.hypot(at(L.foot).x - middle.x, at(L.foot).z - middle.z) < 0.9, 'her legs are drawn in');
    assert.ok(m.model.fire.color.r < lit * 0.3, 'her light is out');
    if (loot) assert.ok(Math.abs(middle.z - z) < 0.5, 'she stays where she is while there is something on her');
    else assert.ok(middle.z < z - 0.7, `she is drawn ${(z - middle.z).toFixed(2)} m back along her thread`);
  }
});
