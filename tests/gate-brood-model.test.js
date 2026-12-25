import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { buildSlime } from '../src/entities/jelly.js';
import { buildWraith } from '../src/entities/wraith.js';
import { buildBoar } from '../src/entities/boar.js';
import { Monster } from '../src/entities/monsters.js';

const src = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
const meshes = (root) => {
  const out = [];
  root.traverse((o) => o.isMesh && out.push(o));
  return out;
};
const tris = (root) => meshes(root).reduce((n, m) => n + (m.geometry.index ? m.geometry.index.count : m.geometry.attributes.position.count) / 3, 0);
const glows = (root) => meshes(root).some((m) => m.material.isMeshBasicMaterial);
/** The box round it as it is drawn: joints turned, skin bent. */
function box(root) {
  root.updateMatrixWorld(true);
  const b = new THREE.Box3();
  const v = new THREE.Vector3();
  root.traverseVisible((o) => {
    const p = o.isMesh && o.geometry.attributes.position;
    if (p) for (let i = 0; i < p.count; i += 2) b.expandByPoint(o.getVertexPosition(i, v).applyMatrix4(o.matrixWorld));
  });
  return b;
}
const BROOD = { slime: () => buildSlime('green'), voidslime: () => buildSlime('purple'), boar: buildBoar, wraith: buildWraith };

test('each is a body of its own that can flash, and stands about where the old one stood', () => {
  const SIZE = { slime: [[1.1, 1.45], [0.85, 1.15]], voidslime: [[1.2, 1.55], [1, 1.35]], boar: [[0.8, 1.1], [1.2, 1.5]], wraith: [[0.8, 1.3], [1.7, 2.5]] };
  for (const [id, build] of Object.entries(BROOD)) {
    const m = build();
    assert.ok(m.root.isObject3D && m.parts.body, id);
    assert.ok(m.mat.emissive, `${id}: a material that can flash`);
    const b = box(m.root);
    const [[w0, w1], [h0, h1]] = SIZE[id];
    const wide = b.max.x - b.min.x;
    assert.ok(wide > w0 && wide < w1, `${id} is ${wide.toFixed(2)} m wide`);
    assert.ok(b.max.y > h0 && b.max.y < h1 + 0.3, `${id} is ${b.max.y.toFixed(2)} m high`);
    assert.ok(b.min.y > -0.06 && b.min.y < 0.3, `${id} starts at ${b.min.y.toFixed(2)} m`);
  }
  assert.equal(buildSlime().jelly.kind, 'green', 'green is the default');
});

test('they are carved fine, within a budget a pack can afford', () => {
  const budget = { slime: [9000, 24000], voidslime: [9000, 24000], boar: [30000, 52000], wraith: [30000, 50000] };
  const built = Object.fromEntries(Object.entries(BROOD).map(([id, build]) => [id, build()]));
  for (const [id, [lo, hi]] of Object.entries(budget)) {
    const n = tris(built[id].root);
    assert.ok(n > lo && n < hi, `${id}: ${n} triangles`);
  }
  assert.equal(glows(built.slime.root), false, 'the Gate Slime does not glow');
  for (const id of ['voidslime', 'boar', 'wraith']) assert.ok(glows(built[id].root), `${id}: something of it burns`);
  assert.ok(built.slime.mat.transparent && built.voidslime.mat.transparent, 'you can see into a slime');
  assert.notEqual(meshes(built.slime.root)[0].geometry, meshes(built.voidslime.root)[0].geometry, 'two different slimes');
});

test('a pack shares one carving: each has its own joints and its own material', () => {
  for (const [id, build] of Object.entries(BROOD)) {
    const a = build();
    const b = build();
    assert.notEqual(a.mat, b.mat, 'a hit flash on one must not light the others');
    assert.notEqual(a.mat.emissive, b.mat.emissive);
    const mb = meshes(b.root);
    meshes(a.root).forEach((m, i) => {
      assert.equal(m.geometry, mb[i].geometry, `${id}: shared geometry`);
      assert.equal(m.userData.sharedGeo, true, 'Monster.dispose() must leave shared geometry alone');
      if (!m.material.isMeshBasicMaterial) assert.equal(m.material.emissive, a.mat.emissive, `${id}: all of it flashes together`);
    });
    a.parts.body.rotation.x = 1;
    assert.ok(Math.abs(b.parts.body.rotation.x) < 0.5, 'posed one by one');
  }
});

/* ------------------------------------------------------------ in the game ------------------------------------------------------------ */

const quiet = () => new Proxy({}, { get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : () => ({ mesh: new THREE.Object3D() })) });
const game = () => ({
  scene: new THREE.Scene(), monsters: [], fx: quiet(), vfx: quiet(), audio: quiet(), hud: quiet(), time: 0,
  shake() {}, punch() {}, slowmo() {}, spawnProjectile() {}, screenOf: () => [0, 0, false],
  world: { heightAt: () => 0, isWater: () => false, resolve: () => false, playable: () => true, clampToZone: (x, z) => [x, z], realm: 'over', canStep: () => true },
  player: { pos: { x: 0, y: 0, z: 9 }, dead: false },
});
const DT = 1 / 60;
function live(type, seconds, { speed = 0, state = 'idle', each = null, before = null } = {}) {
  const m = new Monster(game(), type, 0, 0);
  Object.assign(m, { spawnT: 0, yaw: 0, vyaw: 0, prevYaw: 0, phase: 0, serverAuthoritative: true, serverId: 'm1', stateN: 1 });
  m.applyServerAnimState(state);
  before?.(m);
  for (let i = 0; i < Math.round(seconds / DT); i++) {
    m.z += speed * DT;
    if (m.dead) m.deadAnim(DT);
    else {
      m.t += DT;
      m.hitT = Math.max(0, m.hitT - DT);
      m.tickServerHop(DT);
      m.animate(DT, 9);
    }
    each?.(m, i * DT);
  }
  return m;
}

test('none of them goes through the floor, standing, going, struck or striking', () => {
  for (const type of ['slime', 'voidslime', 'wraith']) {
    for (const [state, speed] of [['idle', 0], ['chase', 2.6], ['windup', 0], ['attack', 0], ['recover', 0]]) {
      let low = 9;
      live(type, 1.2, { state, speed, each: (m, s) => { if (Math.round(s / DT) % 5 === 0) low = Math.min(low, box(m.obj).min.y); } });
      assert.ok(low > -0.05, `${type}, ${state}: ${low.toFixed(3)} m`);
    }
  }
});

test('a slime bounds along: it stays put while it is down, and is off the ground in between', () => {
  for (const type of ['slime', 'voidslime']) {
    const seen = [];
    live(type, 3, { state: 'chase', speed: 2.6, each: (m, s) => {
      m.obj.updateMatrixWorld(true);
      if (s > 1) seen.push(m.model.parts.body.getWorldPosition(new THREE.Vector3()));
    } });
    const down = seen.map((p) => p.y < 0.01);
    const far = seen.map((p, i) => (i ? (p.z - seen[i - 1].z) / DT : 0));
    const still = far.filter((v, i) => i > 1 && down[i] && down[i - 1] && down[i - 2]);
    const over = far.filter((v, i) => i > 1 && !down[i] && !down[i - 1]);
    const mean = (l) => l.reduce((a, b) => a + b, 0) / l.length;
    assert.ok(down.filter((d, i) => i && d && !down[i - 1]).length >= 2, `${type} lands again and again`);
    assert.ok(Math.abs(mean(still)) < 0.5, `${type} creeps at ${mean(still).toFixed(2)} m/s while it is down`);
    assert.ok(mean(over) > 3.4, `${type} goes ${mean(over).toFixed(2)} m/s through the air`);
    assert.ok(Math.max(...seen.map((p) => p.y)) > 0.2, 'well clear of the ground');
  }
});

test('its eyes and what grows on it go where the skin under them goes', () => {
  for (const type of ['slime', 'voidslime']) {
    const m = live(type, 0.6, { state: 'windup' });
    m.obj.updateMatrixWorld(true);
    const skin = m.model.jelly.skins[0];
    const v = new THREE.Vector3();
    const at = new THREE.Vector3();
    for (const { g, deep } of m.model.jelly.riders) {
      if (deep) continue;
      g.getWorldPosition(at);
      let near = Infinity;
      for (let i = 0; i < skin.geometry.attributes.position.count; i++) near = Math.min(near, skin.getVertexPosition(i, v).applyMatrix4(skin.matrixWorld).distanceTo(at));
      assert.ok(near < 0.11, `${type}: ${g.name} is ${near.toFixed(2)} m off its skin`);
    }
  }
});

test('struck down, a slime is a puddle and a wraith an empty shroud, lying on the ground', () => {
  for (const [type, high] of [['slime', 0.62], ['voidslime', 0.7], ['wraith', 0.78]]) {
    const m = live(type, 2.6, { before: (o) => Object.assign(o, { dead: true, deadT: 0, deadFlags: {}, deadSide: 1, hvy: 0, loot: [1] }) });
    const b = box(m.obj);
    assert.ok(b.min.y > -0.06 && b.min.y < 0.1, `${type} lies at ${b.min.y.toFixed(3)} m`);
    assert.ok(b.max.y < high, `${type} is ${b.max.y.toFixed(2)} m high`);
  }
});

test('monsters.js builds the brood from the new carvings', () => {
  const monsters = src('../src/entities/monsters.js');
  assert.match(monsters, /import \{ buildSlime, fallSlime, poseSlime \} from '\.\/jelly\.js';/);
  assert.match(monsters, /import \{ buildWraith, fallWraith, poseWraith \} from '\.\/wraith\.js';/);
  assert.match(monsters, /import \{ buildBoar, fallBoar, poseBoar \} from '\.\/boar\.js';/);
  assert.match(monsters, /!o\.userData\.sharedGeo\) o\.geometry\.dispose\(\)/);
  assert.doesNotMatch(src('../src/entities/creatures.js'), /export function build(Slime|Boar|Wraith)\b/, 'the old box models are gone');
});
