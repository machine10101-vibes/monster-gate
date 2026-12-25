import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { Monster } from '../src/entities/monsters.js';
import { strokeOf } from '../src/entities/blow.js';
import { buildSandSpineWorm, rakeSide } from '../src/entities/sandworm.js';
import { WORM } from '../src/entities/sandwormForm.js';
import { DUR } from '../src/entities/sandwormAI.js';

/** The Sand Spine Worm (src/entities/sandworm.js): its body holds together, swims, rears, strikes the same for everyone and lies down dead. */
const quiet = () => new Proxy({}, { get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : () => ({ mesh: new THREE.Object3D() })) });
const field = (heightAt = () => 0) => ({
  scene: new THREE.Scene(), monsters: [], fx: quiet(), vfx: quiet(), audio: quiet(), hud: quiet(), time: 0,
  shake() {}, punch() {}, slowmo() {}, spawnProjectile() {}, screenOf: () => [0, 0, false],
  world: { heightAt, isWater: () => false, resolve: () => false, playable: () => true, clampToZone: (x, z) => [x, z], realm: 'over', canStep: () => true, landAt: () => null },
  player: { pos: { x: 0, y: 0, z: 9 }, dead: false },
});
const worm = ({ phase = 0, heightAt, id = 'm1' } = {}) => {
  const m = new Monster(field(heightAt), 'sandworm', 0, 0);
  return Object.assign(m, { spawnT: 0, yaw: 0, vyaw: 0, prevYaw: 0, phase, serverAuthoritative: true, serverId: id, stateN: 1 });
};
/** The server says it does something else. */
function tell(m, state) {
  m.told = state;
  m.stateN++;
  m.applyServerAnimState(state);
}
function run(m, seconds, { speed = 0, turn = 0, state = null, fps = 60, each = null } = {}) {
  const dt = 1 / fps;
  if (state && m.told !== state) tell(m, state);
  for (let i = 0; i < Math.round(seconds * fps); i++) {
    m.yaw += turn * dt;
    m.x += Math.sin(m.yaw) * speed * dt;
    m.z += Math.cos(m.yaw) * speed * dt;
    m.y = m.game.world.heightAt(m.x, m.z);
    if (m.dead) m.deadAnim(dt);
    else {
      m.t += dt;
      m.animate(dt, 9);
    }
    m.obj.updateMatrixWorld(true);
    each?.(i * dt);
  }
}
const at = (o) => o.getWorldPosition(new THREE.Vector3());
const chain = (m) => [m.model.parts.head, ...m.model.parts.rings, m.model.parts.tail].map(at);
const maw = (m) => m.model.parts.petals.reduce((a, g) => a - g.rotation.x, 0) / WORM.petals;
/** No ring comes away from the next, and none is anywhere but where numbers can say. */
function whole(m, why) {
  const c = chain(m);
  c.forEach((p) => assert.ok(Number.isFinite(p.x + p.y + p.z), `${why}: a ring is nowhere`));
  for (let i = 1; i < c.length; i++) {
    const gap = c[i].distanceTo(c[i - 1]);
    assert.ok(gap < 1.15, `${why}: ring ${i} is ${gap.toFixed(2)} m from the one before`);
  }
}
/** Sets it to strike with blow `n` and runs it to `s` seconds after the landing. */
function strike(m, n, s, fps = 60) {
  m.stateN = n - 1;
  tell(m, 'windup');
  run(m, 0.55 + Math.min(0, s), { fps });
  if (s <= 0) return;
  tell(m, 'attack');
  run(m, Math.min(0.35, s), { fps });
  if (s > 0.35) {
    tell(m, 'recover');
    run(m, s - 0.35, { fps });
  }
}
const blowNo = (m, k, side = 0) => {
  for (let n = m.stateN + 1; n < 400; n++) {
    const would = { type: m.type, serverId: m.serverId, blow: { n } };
    if (strokeOf(would, 3) === k && (!side || rakeSide(would) === side)) return n;
  }
  throw new Error('no such blow');
};

test('it has a maw of five petals, a tongue, sixteen rings and a tail, and is no heavier than it must be', () => {
  const { parts, tris } = buildSandSpineWorm();
  assert.equal(parts.petals.length, 5);
  assert.equal(parts.rings.length, 16);
  assert.equal(parts.rings.length, WORM.sizes.length);
  assert.ok(parts.head && parts.jaw && parts.tail && parts.tongue.length === 3);
  assert.ok(tris < 190000, `${tris} triangles`);
});

test('its body holds together whatever it does, on the flat and over dunes', () => {
  for (const heightAt of [undefined, (x, z) => Math.sin(x / 7) * 1.4 + Math.cos(z / 6) * 1.2]) {
    const m = worm({ heightAt });
    run(m, 2, { state: 'idle', each: () => whole(m, 'waiting') });
    run(m, 3, { state: 'idle', speed: 1.5, turn: 0.5, each: () => whole(m, 'ambling') });
    run(m, 3, { state: 'chase', speed: 4.6, turn: -0.6, each: () => whole(m, 'chasing') });
    run(m, 2, { state: 'chase', turn: 2.4, each: () => whole(m, 'turning round') });
    for (const k of [0, 1, 2]) {
      strike(m, blowNo(m, k), 0.9);
      whole(m, `after blow ${k}`);
      run(m, 0.3, { state: 'chase', each: () => whole(m, `coming back from blow ${k}`) });
    }
  }
});

test('it swims through the sand as it goes, and stands up out of it where it fights', () => {
  const m = worm();
  run(m, 3, { state: 'chase', speed: 4.6 });
  let over = 0;
  let under = 0;
  const heads = [];
  run(m, 4, { state: 'chase', speed: 4.6, each: () => {
    const c = chain(m);
    if (c.some((p) => p.y > 0.4)) over++;
    if (c.some((p) => p.y < -1.2)) under++;
    heads.push(c[0].y);
  } });
  assert.ok(over > 230 && under > 230, 'part of it is always over the sand and part of it always under');
  assert.ok(Math.max(...heads) > 0.3 && Math.min(...heads) < -1.5, `its head goes in and out: ${Math.max(...heads)} to ${Math.min(...heads)}`);
  run(m, 2, { state: 'chase' });
  const [head] = chain(m);
  assert.ok(head.y > 3 && head.z > m.z, `reared, its head is ${head.y.toFixed(1)} m up`);
  assert.ok(m.model.parts.heaps.some((h) => h.visible), 'the sand is heaped where it comes out');
});

test('it opens its maw as it winds up, shuts it on whoever stands before it, and comes down on them', () => {
  const m = worm();
  run(m, 1.5, { state: 'chase' });
  const n = blowNo(m, 0);
  strike(m, n, -0.1);
  assert.ok(maw(m) > 0.9, `gaping ${maw(m)}`);
  const high = chain(m)[0].y;
  const b = worm();
  run(b, 1.5, { state: 'chase' });
  strike(b, n, 0.12);
  assert.ok(maw(b) < 0.15, `shut ${maw(b)}`);
  const tip = b.model.parts.head.localToWorld(new THREE.Vector3(0, 0, 0.8));
  assert.ok(chain(b)[0].y < high - 1 && tip.y < 1.8, `it comes down from ${high} to ${tip.y}`);
  assert.ok(tip.z > 1.2 && tip.z < 3.4 && Math.abs(tip.x) < 1, `on the hunter before it: ${tip.x.toFixed(1)}, ${tip.z.toFixed(1)}`);
});

test('it throws its whole length along the ground, or rakes from one side right across', () => {
  const m = worm();
  run(m, 1.5, { state: 'chase' });
  const n = blowNo(m, 1);
  strike(m, n, -0.15);
  assert.ok(chain(m)[0].y > 5.2, 'it rears high');
  run(m, 0.15);
  tell(m, 'attack');
  run(m, 0.14);
  const c = chain(m);
  assert.ok(c[0].z > 5 && c.slice(0, 7).every((p) => p.y < 2.1), 'it lies along the ground');
  for (const side of [1, -1]) {
    const a = worm();
    run(a, 1.5, { state: 'chase' });
    strike(a, blowNo(a, 2, side), -0.14);
    const from = chain(a)[0].x;
    run(a, 0.14);
    tell(a, 'attack');
    run(a, 0.17);
    const to = chain(a)[0].x;
    assert.ok(from * side < -2 && to * side > 2, `side ${side}: from ${from.toFixed(1)} to ${to.toFixed(1)}`);
  }
});

test('a blow looks the same on every screen, however fast it draws', () => {
  for (const k of [0, 1, 2]) for (const s of [-0.15, 0.05, 0.1]) {
    const [a, b] = [60, 20].map((fps) => {
      const m = worm({ phase: 0.3 });
      run(m, 1.5, { state: 'chase', fps });
      strike(m, blowNo(m, k), s, fps);
      return m;
    });
    const off = chain(a)[0].distanceTo(chain(b)[0]);
    assert.ok(off < 0.5, `blow ${k} at ${s}: the heads are ${off.toFixed(2)} m apart`);
  }
});

test('it lies down dead along the sand, all of it, with its maw open', () => {
  for (const side of [0.1, 0.9]) {
    const m = worm({ phase: side });
    run(m, 1.5, { state: 'chase' });
    m.dead = true;
    m.deadT = 0;
    m.deadSide = side < 0.5 ? 1 : -1;
    let low = Infinity;
    for (let i = 0; i < 66; i++) {
      run(m, 1 / 60);
      whole(m, 'dying');
      low = Math.min(low, ...chain(m).slice(0, 6).map((p) => p.y));
    }
    const c = chain(m);
    assert.ok(c.every((p) => p.y < 1.5), `it lies ${Math.max(...c.map((p) => p.y)).toFixed(2)} m high`);
    assert.ok(maw(m) > 0.5);
  }
});

test('on the landing tour it goes through every one of its own ways', () => {
  const m = worm();
  m.serverAuthoritative = false;
  m.serverId = null;
  for (const st of ['idle', 'eruptwind', 'erupt', 'reared', 'spewwind', 'spew', 'slamwind', 'slam', 'reared', 'sweepwind', 'sweep', 'dive', 'burrow', 'rupture']) {
    m.state = st;
    m.t = 0;
    run(m, DUR[st] || 1, { each: () => whole(m, st) });
    const [head] = chain(m);
    if (st === 'eruptwind' || st === 'dive' || st === 'burrow') assert.ok(head.y < -1, `${st}: its head is ${head.y.toFixed(1)} m up`);
    if (st === 'reared' || st === 'spew') assert.ok(head.y > 3, `${st}: its head is ${head.y.toFixed(1)} m up`);
  }
});
