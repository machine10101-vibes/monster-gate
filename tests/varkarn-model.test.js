import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { Monster } from '../src/entities/monsters.js';
import { VARKARN_SCALE, buildVarkarn, wayRound } from '../src/entities/varkarn.js';
import { noteBlow } from '../src/entities/blow.js';
import { VARKARN_SKILLS } from '../src/data/varkarn.js';

/** Varkarn's body (src/entities/varkarnForm.js) and how he moves (src/entities/varkarn.js). */
const quiet = () => new Proxy({}, { get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : () => ({ mesh: new THREE.Object3D() })) });
const boss = (stateN = 1) => {
  const game = {
    scene: new THREE.Scene(), monsters: [], fx: quiet(), vfx: quiet(), audio: quiet(), hud: quiet(), time: 0,
    shake() {}, punch() {}, slowmo() {}, spawnProjectile() {}, screenOf: () => [0, 0, false],
    world: { heightAt: () => 0, isWater: () => false, resolve: () => false, playable: () => true, clampToZone: (x, z) => [x, z], realm: 'over', canStep: () => true },
    player: { pos: { x: 0, y: 0, z: 12 }, dead: false },
  };
  const m = new Monster(game, 'varkarn', 0, 0);
  return Object.assign(m, { spawnT: 0, yaw: 0, vyaw: 0, prevYaw: 0, phase: 0, serverAuthoritative: true, serverId: 'den_varkarn', stateN });
};
const DT = 1 / 60;
function told(m, state, seconds, each, speed = 0) {
  m.stateN++;
  m.applyServerAnimState(state);
  for (let i = 0; i < Math.round(seconds / DT); i++) {
    m.t += DT;
    m.z += speed * DT;
    m.animate(DT, 12);
    m.obj.updateMatrixWorld(true);
    each?.(i * DT);
  }
}
const at = (g) => g.getWorldPosition(new THREE.Vector3());
const box = (g) => new THREE.Box3().setFromObject(g, true);
const tip = (m) => box(m.model.parts.trunk.at(-1)).getCenter(new THREE.Vector3());
/** Blow `name` as World 1 tells it, from a stand. `each` is told how far into the strike it is (below 0 while he winds up). */
function blow(name, each, speed = 0) {
  const m = boss();
  told(m, 'chase', 0.5);
  const S = VARKARN_SKILLS[name];
  told(m, `${name}wind`, S.wind, (t) => each?.(m, t - S.wind));
  told(m, name, S.strike, (t) => each?.(m, t), speed);
  told(m, 'recover', 0.8, (t) => each?.(m, S.strike + t));
  return m;
}

test('he stands on six legs under five plates, his trunk clear of the floor', () => {
  const v = buildVarkarn();
  v.root.updateMatrixWorld(true);
  const p = v.parts;
  assert.equal(v.walk.legs.length, 6);
  assert.deepEqual([p.plates.length, p.spines.length, p.trunk.length, p.tusks.length, p.ears.length], [5, 5, 7, 2, 2]);
  assert.ok(v.tris > 120000 && v.tris < 178000, `triangles ${v.tris}`);
  for (const L of v.walk.legs) assert.ok(Math.abs(at(L.foot).y - L.sole) < 0.02, `foot ${at(L.foot).y}`);
  assert.ok(box(p.trunk[0]).min.y > 0, `his trunk hangs ${box(p.trunk[0]).min.y} m from the floor`);
  // As big as the ground his blows are marked out on expects of him.
  const size = box(v.root).getSize(new THREE.Vector3()).multiplyScalar(VARKARN_SCALE);
  assert.ok(size.y > 7.5 && size.y < 10 && size.z > 12 && size.z < 16, `${size.toArray().map((n) => n.toFixed(1))} m`);
});

test('he goes on two sets of three: never fewer than three feet are down', () => {
  const m = boss();
  told(m, 'chase', 0.5);
  const least = [6, 6];
  for (let i = 0; i < 600; i++) {
    m.z += (i < 300 ? 1.2 : 2.6) * DT;
    m.t += DT;
    m.animate(DT, 12);
    if (i % 300 < 90) continue;
    const w = i < 300 ? 0 : 1;
    least[w] = Math.min(least[w], m.model.walk.legs.filter((L) => L.u >= 1).length);
  }
  assert.ok(least[0] >= 3 && least[1] >= 3, `${least} down`);
});

test('he gores from the floor up, and neither tusk nor trunk goes through it in any blow', () => {
  const span = [99, 0];
  for (const name of Object.keys(VARKARN_SKILLS)) {
    let low = 9;
    blow(name, (m, s) => {
      const tusks = m.model.parts.tusks.map(box);
      low = Math.min(low, ...tusks.map((b) => b.min.y), box(m.model.parts.trunk[0]).min.y);
      if (name !== 'gore') return;
      if (s < 0.02) span[0] = Math.min(span[0], tusks[0].max.y);
      else span[1] = Math.max(span[1], tusks[0].max.y);
    }, name === 'charge' ? 20 : 0);
    assert.ok(low > -0.2, `${name}: ${low.toFixed(2)} m from the floor`);
  }
  assert.ok(span[1] - span[0] > 2, `the tusks go from ${span[0].toFixed(2)} to ${span[1].toFixed(2)} m`);
});

test('with his trunk he goes right round, the way the dice say, and ends as he stood', () => {
  let round = 0;
  let last = null;
  let far = 0;
  const way = [];
  const m = blow('trunk', (b, s) => {
    const y = b.model.root.rotation.y;
    if (last != null) round += Math.atan2(Math.sin(y - last), Math.cos(y - last));
    last = y;
    if (s > 0.1 && s < 0.45) far = Math.max(far, Math.hypot(tip(b).x, tip(b).z));
    if (s > 0) way.push(wayRound(b));
  });
  assert.ok(Math.abs(Math.abs(round) - 2 * Math.PI) < 0.05, `turned ${round.toFixed(2)}`);
  assert.equal(new Set(way).size, 1);
  assert.equal(Math.sign(round), way[0]);
  assert.ok(far > VARKARN_SKILLS.trunk.r, `his trunk reaches ${far.toFixed(1)} m of ${VARKARN_SKILLS.trunk.r}`);
  assert.ok(Math.abs(Math.sin(m.model.root.rotation.y)) < 0.02);
  for (const L of m.model.walk.legs) assert.ok(Math.abs(at(L.foot).y - L.sole * VARKARN_SCALE) < 0.1, 'he is back on his feet');
  // Another screen, that saw only the strike, has him go the same way.
  for (let n = 1; n < 20; n++) {
    const [here, there] = [boss(n), { type: 'varkarn', serverId: 'den_varkarn', serverAuthoritative: true, stateN: n + 1 }];
    noteBlow(here, 'trunkwind');
    here.stateN++;
    noteBlow(here, 'trunk');
    noteBlow(there, 'trunk');
    assert.equal(wayRound(here), wayRound(there));
  }
});

test('he stands up on his hind legs and is down on all six as the quake begins', () => {
  let high = 0;
  let down = 9;
  let stood = 0;
  blow('quake', (m, s) => {
    const feet = m.model.walk.legs.map((L) => at(L.foot).y - L.sole * VARKARN_SCALE);
    if (s < -0.1) high = Math.max(high, Math.min(feet[0], feet[1]));
    if (s < 0) stood = Math.max(stood, Math.abs(feet[4]), Math.abs(feet[5]));
    if (s > 0.05 && s < 0.12) down = Math.min(down, Math.max(...feet));
  });
  assert.ok(high > 2.5, `his forefeet rise ${high.toFixed(2)} m`);
  assert.ok(stood < 0.3, `his hind feet leave the floor by ${stood.toFixed(2)} m`);
  assert.ok(down < 0.35, `his feet are ${down.toFixed(2)} m up as it begins`);
});

test('he throws his spines as the spine rain begins, and they grow again', () => {
  const m = boss();
  told(m, 'chase', 0.5);
  const size = () => m.model.parts.spines.map((g) => g.scale.x);
  assert.ok(size().every((k) => k === 1));
  m.serverSp = [0, 0, 0, 0, 8, 1];
  told(m, 'spinerainwind', 1.1);
  assert.ok(m.special, 'World 1 says he casts');
  assert.ok(size().every((k) => k === 1), 'he has them until he throws them');
  told(m, 'spinerain', 0.3);
  assert.ok(size().every((k) => k < 0.7), 'and then he has not');
  told(m, 'spinerain', 1.2);
  told(m, 'chase', 1.6);
  assert.ok(size().every((k) => Math.abs(k - 1) < 0.01), `they are back: ${size()}`);
});

test('struck down he ends on his side on the floor, his amber out', () => {
  for (const side of [1, -1]) {
    const m = boss();
    told(m, 'chase', 0.5);
    const lit = m.model.parts.fire.color.r;
    Object.assign(m, { dead: true, deadT: 0, deadFlags: {}, deadSide: side, hvy: 0, loot: [1] });
    for (let i = 0; i < 165; i++) m.deadAnim(DT);
    m.obj.updateMatrixWorld(true);
    const { body, fire } = m.model.parts;
    const up = new THREE.Vector3(0, 1, 0).transformDirection(body.matrixWorld);
    assert.ok(Math.abs(up.x) > 0.9 && Math.abs(up.y) < 0.4, `he lies on his side: ${up.toArray().map((n) => n.toFixed(2))}`);
    const all = box(m.obj);
    assert.ok(all.min.y > -0.45 && all.min.y < 0.1, `he lies ${all.min.y.toFixed(2)} m from the floor`);
    assert.ok(fire.color.r < lit * 0.3, 'his amber is out');
  }
});
