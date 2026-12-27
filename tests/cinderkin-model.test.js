import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import * as THREE from 'three';
import { strokeOf } from '../src/entities/blow.js';
import { JOINT_TYPES } from '../src/entities/limbJoints.js';
import { Monster, MONSTER_BUILDERS } from '../src/entities/monsters.js';
import { serverAnimState, strokesOf } from '../src/entities/serverAnim.js';

const DT = 1 / 60;
// Their fire and what falls off them go by World 1's clock: here it runs with the frames.
const realNow = Date.now;
let clock = 1e9;
Date.now = () => clock;
after(() => { Date.now = realNow; });
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const quiet = () => new Proxy({}, { get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : () => ({ mesh: new THREE.Object3D() })) });
/** What the effects are told to throw up: every spark as [x, y, z, colour], every burst whole. */
const hears = () => {
  const seen = { emit: [], burst: [] };
  const fx = new Proxy({}, { get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : (...a) => { if (k === 'emit') seen.emit.push([a[0], a[1], a[2], a[6]]); if (k === 'burst') seen.burst.push(a); return { mesh: new THREE.Object3D() }; }) });
  return { seen, fx };
};
/** One of the cinderkin as World 1 drives it, with nothing round it but flat ground and a hunter. */
function kin(type, state = 'idle', { fx = quiet(), id = 'm1', spawnProjectile = () => {} } = {}) {
  const m = new Monster({
    scene: new THREE.Scene(), monsters: [], fx, vfx: quiet(), audio: quiet(), hud: quiet(), time: 0,
    shake() {}, punch() {}, slowmo() {}, spawnProjectile, screenOf: () => [0, 0, false],
    world: { heightAt: () => 0, isWater: () => false, resolve: () => false, playable: () => true, clampToZone: (x, z) => [x, z], realm: 'over', canStep: () => true },
    player: { pos: { x: 0, y: 0, z: 9 }, dead: false },
  }, type, 0, 0);
  Object.assign(m, { spawnT: 0, yaw: 0, vyaw: 0, prevYaw: 0, phase: 0, t: 0, serverAuthoritative: true, serverId: id, stateN: 1 });
  m.applyServerAnimState(state);
  return m;
}
function run(m, secs, { speed = 0, seen = () => {} } = {}) {
  for (let s = 0; s < secs - 1e-6; s += DT) {
    clock += DT * 1000;
    m.z += speed * DT;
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
const boxOf = (o) => new THREE.Box3().setFromObject(o, true);
const heat = (mat) => mat.color.r;
/** The number of one of its blows in a row of them, and that blow from its first moment: `seen(m, s)` each frame, s seconds from the landing. */
function blow(type, kind, seen, { wind = 0.62, then = 0, ...more } = {}) {
  let n = 2;
  while (strokeOf({ type, serverId: 'm1', blow: { n } }, strokesOf(type)) !== kind) n++;
  const m = kin(type, 'chase', more);
  run(m, 1);
  let s = -wind;
  const each = () => seen(m, (s += DT));
  m.stateN = n;
  m.applyServerAnimState('windup');
  assert.equal(m.state, serverAnimState(type, 'windup', kind));
  run(m, wind, { seen: each });
  m.stateN++;
  m.applyServerAnimState('attack');
  run(m, 0.35, { seen: each });
  if (then) {
    m.stateN++;
    m.applyServerAnimState('recover');
    run(m, then, { seen: each });
  }
  return m;
}
/** The middle of the blade. */
const edge = (m) => m.model.parts.hand.localToWorld(V(0, (m.model.edge[0] + m.model.edge[1]) / 2, 0));
const span = (track, from, to, k) => {
  const v = track.filter(([s]) => s >= from && s <= to).map(([, p]) => p[k]);
  return [Math.min(...v), Math.max(...v)];
};
const kill = (m, side = 1) => Object.assign(m, { dead: true, deadT: 0, deadFlags: {}, deadSide: side, hvy: 0, loot: [1] });

test('the thrall is a body of its own: a hulk hung from its own shoulders, its heart burning behind its ribs, glass on one arm and a boulder on the other', () => {
  const [a, b] = [MONSTER_BUILDERS.cinderthrall(), MONSTER_BUILDERS.cinderthrall()];
  const tris = meshes(a.root).reduce((n, m) => n + m.geometry.index.count / 3, 0);
  assert.ok(tris > 52000 && tris < 65000, `${tris} triangles`);
  for (const k of ['skirts', 'jaw', 'heart', 'flames', 'collar', 'chain', 'shackle']) assert.ok(a.parts[k], k);
  assert.notEqual(a.fire, b.fire, 'each burns by itself');
  assert.notEqual(a.ember, a.fire, 'and its heart and eyes apart from the rest of it');
  assert.ok(meshes(a.parts.heart).every((o) => o.material === a.ember) && meshes(a.parts.head).some((o) => o.material === a.ember));
  assert.equal(meshes(a.parts.body)[0].geometry, meshes(b.parts.body)[0].geometry, 'they share the carving');
  assert.ok(!JOINT_TYPES.includes('cinderthrall'), 'its wrists and ankles are its own');
  const m = kin('cinderthrall');
  run(m, 0.5);
  const p = m.model.parts;
  const top = boxOf(p.head).max.y;
  assert.ok(top > 3.4 && top < 4, `its crown is ${top} m up`);
  assert.ok(boxOf(p.body).max.y > top + 0.05, 'and the pipes on its back stand higher');
  assert.ok(at(p.armL).distanceTo(at(p.armR)) > 1.6, `${at(p.armL).distanceTo(at(p.armR))} m from shoulder to shoulder`);
  assert.ok(at(p.head).z > at(p.armL).z + 0.25, 'its head hangs before it');
  assert.ok(p.hip.getWorldPosition(V()).y < top * 0.55, 'short legs under a long back');
  // Bare in front, between the ribs: nothing of the crust is in the way of it.
  const heart = at(p.heart);
  const ray = new THREE.Raycaster(heart.clone().add(V(0, 0.3, 3)), V(0, -0.3, -3).normalize());
  const hits = [-0.12, -0.04, 0.04, 0.12].filter((x) => { ray.ray.origin.copy(heart).add(V(x, 0.3, 3)); return meshes(p.heart).includes(ray.intersectObject(m.model.root, true)[0]?.object); });
  assert.ok(hits.length >= 1, 'you can see its heart from before it');
});

test('its fire beats low while it stands, climbs as it hunts and whitens as it strikes', () => {
  const m = kin('cinderthrall');
  run(m, 1);
  const [calm, big] = [[], []];
  run(m, 4, { seen: () => { calm.push(heat(m.model.fire)); big.push(m.model.parts.heart.scale.x); } });
  assert.ok(Math.max(...big) > Math.min(...big) + 0.08, `it beats: ${Math.min(...big)} to ${Math.max(...big)}`);
  m.applyServerAnimState('chase');
  run(m, 1);
  const hunts = heat(m.model.fire);
  assert.ok(hunts > Math.max(...calm) + 0.1, `${Math.max(...calm)} standing, ${hunts} hunting`);
  let [most, white] = [0, 0];
  blow('cinderthrall', 0, (o, s) => { most = Math.max(most, heat(o.model.fire)); if (Math.abs(s) < 0.08) white = Math.max(white, o.model.fire.color.b / o.model.fire.color.r); });
  assert.ok(most > hunts + 0.35 && white > 1.2, `${most} as it strikes, and white: ${white}`);
});

test('left alone it hones the glass, goes out and catches again, pulls at the collar and coughs up fire', () => {
  const { seen, fx } = hears();
  const m = kin('cinderthrall', 'idle', { fx });
  const p = m.model.parts;
  const did = new Set();
  let [near, collar, cold, hot, sparks, hawked] = [9, 9, 9, 0, 0, 0];
  run(m, 170, { seen: () => {
    const F = m.fighting;
    const n = m.model.kind.habits.indexOf(F?.one);
    if (n >= 0 && F.habit > 0.95) {
      did.add(n);
      if (n === 0) {
        const q = p.hand.worldToLocal(at(p.handL));
        near = Math.min(near, Math.hypot(q.x, q.z) * 2);
        sparks += seen.emit.filter((e) => V(e[0], e[1], e[2]).distanceTo(at(p.handL)) < 0.6).length;
      }
      if (n === 1) { cold = Math.min(cold, heat(m.model.fire)); hot = Math.max(hot, heat(m.model.fire)); }
      if (n === 2) collar = Math.min(collar, at(p.handL).distanceTo(at(p.collar)));
      if (n === 3) hawked = Math.max(hawked, seen.emit.filter((e) => V(e[0], e[1], e[2]).distanceTo(at(p.jaw)) < 0.6).length);
    }
    seen.emit.length = 0;
  } });
  assert.deepEqual([...did].sort(), [0, 1, 2, 3]);
  assert.ok(near < 0.62 && sparks > 10, `its fist comes to ${near} m of the glass, and ${sparks} sparks come off`);
  assert.ok(cold < 0.3 && hot > 1.1, `out: ${cold}; and caught: ${hot}`);
  assert.ok(collar < 1, `its fist comes to ${collar} m of the collar`);
  assert.ok(hawked >= 9, `${hawked} drops at once`);
});

test('it lays the glass out behind it and sweeps it round, or lifts both arms and brings them down', () => {
  const type = 'cinderthrall';
  assert.equal(strokesOf(type), 2);
  const across = [];
  blow(type, 0, (m, s) => across.push([s, edge(m)]));
  assert.ok(span(across, -0.3, -0.12, 'x')[1] > 1.6 && span(across, -0.3, -0.12, 'z')[0] < -0.7, `out and behind: ${span(across, -0.3, -0.12, 'x')} ${span(across, -0.3, -0.12, 'z')}`);
  assert.ok(span(across, -0.05, 0.1, 'z')[1] > 1.9 && span(across, 0, 0.2, 'x')[0] < -1.2, `and across: ${span(across, -0.05, 0.1, 'z')} ${span(across, 0, 0.2, 'x')}`);
  const y = span(across, -0.05, 0.1, 'y');
  assert.ok(y[0] > 0.7 && y[1] < 2.2, `at a hunter's height: ${y}`);
  const down = [];
  const fists = [];
  let bite = 9;
  const { seen, fx } = hears();
  blow(type, 1, (m, s) => {
    down.push([s, edge(m)]);
    fists.push([s, at(m.model.parts.handL)]);
    if (s > 0) bite = Math.min(bite, boxOf(m.model.parts.hand).min.y - m.y);
  }, { fx, then: 0.4 });
  assert.ok(span(down, -0.3, -0.12, 'y')[1] > 3.9 && span(fists, -0.3, -0.12, 'y')[1] > 3.4, `both over its head: ${span(down, -0.3, -0.12, 'y')} ${span(fists, -0.3, -0.12, 'y')}`);
  assert.ok(span(down, 0, 0.2, 'z')[1] > 2 && Math.abs(bite) < 0.15 && span(fists, 0.05, 0.2, 'y')[0] < 1.1, `and down before it: ${span(down, 0, 0.2, 'z')}, ${bite}, ${span(fists, 0.05, 0.2, 'y')}`);
  const hits = seen.burst.filter((b) => b[2] > 1.4);
  assert.equal(hits.length, 1, 'the floor jumps there once');
});

test('struck, it covers its heart, and flares', () => {
  const m = kin('cinderthrall', 'chase');
  run(m, 1);
  const was = heat(m.model.fire);
  m.stateN++;
  m.applyServerAnimState('stagger');
  Object.assign(m, { hitT: 0.34, hitWeight: 1, flashDir: { x: 0, z: -1 } });
  let flared = 0;
  run(m, 0.4, { seen: () => { flared = Math.max(flared, heat(m.model.fire)); m.hitT = Math.max(0, m.hitT - DT); } });
  const p = m.model.parts;
  assert.ok(at(p.handL).distanceTo(at(p.heart)) < 1.15, `${at(p.handL).distanceTo(at(p.heart))} m from it`);
  assert.ok(flared > was + 0.2, `${was} to ${flared}`);
});

test('killed, the fire goes out of it and it stands there as stone; then it falls to pieces, and the last of the fire with it', () => {
  for (const side of [1, -1]) {
    const { seen, fx } = hears();
    const m = kin('cinderthrall', 'chase', { fx });
    run(m, 1);
    const p = m.model.parts;
    const crown = boxOf(p.head).max.y;
    kill(m, side);
    run(m, 0.55);
    assert.ok(heat(m.model.fire) < 0.1 && heat(m.model.ember) > heat(m.model.fire), `out: ${heat(m.model.fire)}, its eyes last: ${heat(m.model.ember)}`);
    assert.ok(boxOf(p.head).max.y > crown - 0.3, 'it has not fallen');
    assert.ok(at(p.handL).y > at(p.body).y + 0.6, 'one hand lifted');
    const held = Object.fromEntries(['head', 'handL', 'hand', 'kneeL'].map((k) => [k, at(p[k])]));
    run(m, 0.17);
    for (const [k, q] of Object.entries(held)) assert.ok(at(p[k]).distanceTo(q) < 0.05, `${k} moved ${at(p[k]).distanceTo(q)} m: it is stone`);
    seen.emit.length = 0;
    run(m, 0.4);
    const green = seen.emit.map((e) => new THREE.Color(e[3])).filter((c) => c.g > c.r);
    assert.ok(seen.emit.length > 5 && !green.length, `${seen.emit.length} motes, ${green.length} of them green: this is no ghost`);
    run(m, 2.2);
    const lie = Object.fromEntries(['head', 'hand', 'elbowL', 'body', 'hip', 'legL', 'kneeR'].map((k) => [k, boxOf(p[k])]));
    for (const [k, q] of Object.entries(lie)) assert.ok(q.min.y - m.y > -0.1 && q.min.y - m.y < 0.12, `${k} lies at ${q.min.y - m.y}`);
    assert.ok(Math.max(...Object.values(lie).map((q) => q.max.y)) - m.y < 2.3, 'a heap');
    assert.ok(at(p.elbowL).distanceTo(at(p.body)) > 0.6 && at(p.hand).distanceTo(at(p.elbowR)) > 0.2, 'in pieces');
    assert.ok(heat(m.model.ember) < 0.1, `cold: ${heat(m.model.ember)}`);
  }
});

test('in a hunt of your own no monster begins a blow it has no pose for: what never lunges on World 1 does not lunge there', () => {
  const real = Math.random;
  try {
    let lunges = 0;
    for (const type of ['shadowguard', 'slagmaster', 'cyclopsbrute', 'herdmaster', 'cinderthrall', 'corsair']) {
      let seed = 7;
      Math.random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
      const m = kin(type, 'chase');
      Object.assign(m, { serverAuthoritative: false, serverId: null, state: 'chase', cd: 0 });
      Object.assign(m.game.player, { hp: 1e9, maxHp: 1e9, stats: {}, damage() {}, hurt() {} });
      m.aggroed = true;
      const did = new Set();
      for (let i = 0; i < 60 * 25; i++) {
        clock += DT * 1000;
        // The hunter keeps six metres off, where a corsair lunges.
        m.game.player.pos = { x: m.x, y: 0, z: m.z + 6 + 3 * Math.sin(i / 50) };
        m.update(DT);
        if (/^wind/.test(m.state)) did.add(m.atk);
      }
      for (const a of did) assert.ok(m.model.kind.blows[a], `${type}: ${a}`);
      if (did.has('lunge')) lunges++;
      if (type === 'corsair') assert.ok(did.has('lunge'), `a corsair still does: ${[...did]}`);
    }
    assert.equal(lunges, 1);
  } finally {
    Math.random = real;
  }
});
