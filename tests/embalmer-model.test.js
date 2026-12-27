import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import * as THREE from 'three';
import { strokeOf } from '../src/entities/blow.js';
import { CUT, STRIP, embalmerForm } from '../src/entities/embalmerForm.js';
import { JOINT_TYPES } from '../src/entities/limbJoints.js';
import { Monster, MONSTER_BUILDERS } from '../src/entities/monsters.js';
import { serverAnimState, strokesOf } from '../src/entities/serverAnim.js';
import { TOMB_U as U } from '../src/entities/tombForm.js';
import { turnBolt } from '../src/systems/boltArt.js';
import { buildProjectileMesh } from '../src/systems/skillfx.js';

const TYPE = 'embalmer';
const DT = 1 / 60;
// His lights, his smoke and those who live in him go by World 1's clock: here it runs with the frames.
const realNow = Date.now;
let clock = 1e9;
Date.now = () => clock;
after(() => { Date.now = realNow; });
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const quiet = () => new Proxy({}, { get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : () => ({ mesh: new THREE.Object3D() })) });
/** What the effects are told to throw up: every spark as [x, y, z, colour]. */
const hears = () => {
  const emit = [];
  return { emit, fx: new Proxy({}, { get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : (...a) => { if (k === 'emit') emit.push([a[0], a[1], a[2], a[6]]); return { mesh: new THREE.Object3D() }; }) }) };
};
/** An Embalmer as World 1 drives him, with nothing round him but flat ground and a hunter. */
function embalmer(state = 'idle', { fx = quiet(), id = 'm1', spawnProjectile = () => {} } = {}) {
  const m = new Monster({
    scene: new THREE.Scene(), monsters: [], fx, vfx: quiet(), audio: quiet(), hud: quiet(), time: 0,
    shake() {}, punch() {}, slowmo() {}, spawnProjectile, screenOf: () => [0, 0, false],
    world: { heightAt: () => 0, isWater: () => false, resolve: () => false, playable: () => true, clampToZone: (x, z) => [x, z], realm: 'over', canStep: () => true },
    player: { pos: { x: 0, y: 0, z: 9 }, dead: false },
  }, TYPE, 0, 0);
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
const way = (o, x, y, z) => V(x, y, z).transformDirection(o.matrixWorld);
const on = (o, x, y, z) => o.localToWorld(V(x, y, z).multiplyScalar(U));
/** How near the cloth of `o`, as it hangs, comes to a place. */
const toCloth = (o, place) => {
  let d = 9;
  for (const c of meshes(o)) if (c.visible) for (let i = 0; i < c.geometry.attributes.position.count; i += 7) d = Math.min(d, c.getVertexPosition(i, V()).applyMatrix4(c.matrixWorld).distanceTo(place));
  return d;
};
/** What his left fist is shut on, and what his right is. */
const holds = (m) => on(m.model.parts.handL, 1.1, -3.1, 0.2);
const cut = (m) => on(m.model.parts.body, ...CUT);
/** The number of one of his throws in a row of them, and that throw from its first moment: `seen(m, s)` each frame, s seconds from their leaving. */
function cast(kind, seen, more = {}) {
  const wind = 0.8;
  let n = 2;
  while (strokeOf({ type: TYPE, serverId: 'm1', blow: { n } }, strokesOf(TYPE)) !== kind) n++;
  const m = embalmer('chase', more);
  run(m, 1);
  let s = -wind;
  const each = () => seen(m, (s += DT));
  m.stateN = n;
  m.applyServerAnimState('windup');
  assert.equal(m.state, serverAnimState(TYPE, 'windup', kind));
  run(m, wind, { seen: each });
  m.stateN++;
  m.applyServerAnimState('attack');
  run(m, 0.35, { seen: each });
  return m;
}
const kill = (m, side = 1) => Object.assign(m, { dead: true, deadT: 0, deadFlags: {}, deadSide: side, hvy: 0, loot: [1] });
/** Everyone running from him who is out and not yet dug in, and where. */
function running(m) {
  const { swarm } = m.model;
  const [M, p, s] = [new THREE.Matrix4(), V(), V()];
  return Array.from({ length: swarm.count }, (_, i) => { swarm.getMatrixAt(i, M); s.setFromMatrixScale(M); return s.x > 0.05 ? p.setFromMatrixPosition(M).applyMatrix4(swarm.matrixWorld).clone() : null; });
}

test('he is wound in linen, with a gold face over his own, his tools in his hair, jars on his back and a hole in his side with a light in it', () => {
  const [a, b] = [MONSTER_BUILDERS[TYPE](), MONSTER_BUILDERS[TYPE]()];
  const tris = meshes(a.root).reduce((n, m) => n + m.geometry.index.count / 3, 0);
  assert.ok(tris > 36000 && tris < 48000, `${tris} triangles`);
  for (const k of ['skirts', 'mask', 'rack', 'censer', 'chains', 'lid', 'tail', 'pet']) assert.ok(a.parts[k], k);
  assert.deepEqual([a.parts.jars.length, a.parts.bugs.length, a.parts.strips.length], [4, 3, 8]);
  assert.equal(meshes(a.parts.body)[0].geometry, meshes(b.parts.body)[0].geometry, 'they share the carving');
  assert.equal(new Set([a.fire, a.nest, a.coals, b.fire, b.nest, b.coals]).size, 6, 'his eyes, his side and the censer each burn by themselves');
  assert.ok(!JOINT_TYPES.includes(TYPE));
  const m = embalmer();
  run(m, 0.5);
  const p = m.model.parts;
  const top = boxOf(p.head).max.y;
  assert.ok(top > 3.1 && top < 4, `his tools stand ${top} m up`);
  assert.ok(boxOf(p.mask).max.y < top - 0.4, 'over the mask');
  // Somebody walking up to him sees into it.
  const nest = meshes(p.body).filter((o) => o.material === m.model.nest);
  const ray = new THREE.Raycaster();
  let sees = 0;
  const from = cut(m).add(V(0, 0, 3));
  for (let x = -0.16; x <= 0.16; x += 0.02) for (let y = -0.16; y <= 0.16; y += 0.02) {
    ray.set(from.clone().add(V(x, y, 0)), V(0, 0, -1));
    if (nest.includes(ray.intersectObject(p.body, true).find((q) => q.object.visible)?.object)) sees++;
  }
  assert.ok(sees > 14, `${sees} of 289 looks at his side meet the light`);
});

test('the censer hangs from his fist on its chains and trails as he comes on; and it never touches him or the floor', () => {
  let [back, n, k] = [0, 0, 0];
  for (const [state, speed] of [['idle', 0], ['wander', 1], ['chase', 3]]) {
    const m = embalmer(state);
    run(m, 1.5, { speed });
    const p = m.model.parts;
    run(m, 5, { speed, seen: () => {
      const [fist, ball] = [holds(m), at(p.censer)];
      const d = ball.clone().sub(fist).normalize();
      assert.ok(Math.abs(fist.distanceTo(ball) - 9.4 * U * m.baseScale) < 0.03, `${state}: ${fist.distanceTo(ball)} m of chain`);
      assert.ok(on(p.censer, 0, 9.4, 0).distanceTo(fist) < 0.03, `${state}: and the end of it is in his hand`);
      assert.ok(boxOf(p.censer).min.y - m.y > 0, `${state}: ${boxOf(p.censer).min.y - m.y} m off the floor`);
      if (m.fighting.habit > 0) return;
      assert.ok(d.y < -0.8, `${state}: it hangs at ${d.y}`);
      if (!(k++ % 12)) assert.ok(toCloth(p.skirts, ball) > 0.4, `${state}: ${toCloth(p.skirts, ball)} m from his skirts`);
      if (state === 'chase') { back += d.z; n++; }
    } });
  }
  assert.ok(back / n < -0.03, `running, it comes after: ${back / n}`);
});

test('they come up out of him and walk about on his chest, on it and not in it', () => {
  const m = embalmer();
  const p = m.model.parts;
  const out = [0, 0, 0];
  const far = [0, 0, 0];
  let home = 0;
  let still = 0;
  const was = [null, null, null];
  run(m, 24, { seen: () => p.bugs.forEach((o, i) => {
    if (!o.visible) { home++; was[i] = null; return; }
    out[i]++;
    const here = o.position.clone().divideScalar(U);
    far[i] = Math.max(far[i], here.distanceTo(V(...CUT)));
    if (was[i] && was[i].distanceTo(here) < 1e-4) still++;
    was[i] = here;
    assert.ok(way(o, 0, 1, 0).dot(way(p.body, 0, 0, 1)) > -0.1, 'feet to him');
  }) });
  assert.ok(out.every((n) => n > 300) && home > 300, `${out} frames out, ${home} at home`);
  assert.ok(far.every((d) => d > 3), `they get ${far} from the hole`);
  assert.ok(still > 100, `and stop now and then: ${still}`);
});

test('he flings them out of the censer, or holds himself open; and what flies is seven of them, heads first', () => {
  assert.equal(strokesOf(TYPE), 2);
  for (const kind of [0, 1]) {
    const seen = [];
    const shots = [];
    let left = null;
    cast(kind, (m, s) => {
      const p = m.model.parts;
      seen.push({ s, ball: at(p.censer), fist: at(p.handR).distanceTo(cut(m)), lid: p.lid.position.y, nest: m.model.nest.color.r, coals: m.model.coals.color.r, lean: way(p.body, 0, 1, 0).z });
      if (s > -0.02 && !left) left = kind ? cut(m) : at(p.censer);
    }, { spawnProjectile: (o) => shots.push(o) });
    assert.equal(shots.length, 1);
    const [o] = shots;
    assert.equal(o.kind, 'scarabbolt');
    assert.ok(V(o.x, o.y, o.z).distanceTo(left) < 1, `from where they were: ${[o.x, o.y, o.z]}, ${left.toArray()}`);
    const [drawn, end] = [seen.filter((q) => q.s > -0.4 && q.s < -0.22), seen.filter((q) => q.s > 0 && q.s < 0.16)];
    const most = (all, k) => Math.max(...all.map((q) => q[k]));
    if (kind === 0) {
      assert.ok(Math.min(...drawn.map((q) => q.ball.z)) < -1.2 && Math.max(...end.map((q) => q.ball.z)) > 2.2, `from ${Math.min(...drawn.map((q) => q.ball.z))} to ${Math.max(...end.map((q) => q.ball.z))}`);
      assert.ok(most(end, 'lid') > 0.05 && most(drawn, 'lid') < 0.01 && most(end, 'coals') > 1, 'and its lid goes up');
    } else {
      assert.ok(Math.min(...drawn.map((q) => q.fist)) < 0.6 && Math.min(...end.map((q) => q.fist)) > 1.2, `his hand is ${Math.min(...drawn.map((q) => q.fist))} m from the hole, and then ${Math.min(...end.map((q) => q.fist))}`);
      assert.ok(drawn.at(-1).lean > 0.3 && end.at(-1).lean < 0, `down over it and then back: ${drawn.at(-1).lean} ${end.at(-1).lean}`);
      assert.ok(most(end, 'nest') > 1.1 && most(end, 'lid') < 0.01, 'and the light in him stands out');
    }
    const flying = buildProjectileMesh(o);
    const geos = new Set(Object.values(embalmerForm().geos.flier));
    let swarm = null;
    flying.traverse((n) => { if (n.name === 'swarm') swarm = n; });
    assert.equal(swarm.children.length, 7);
    assert.ok(meshes(swarm).length && meshes(swarm).every((n) => geos.has(n.geometry)), 'the very ones that live in him');
    const go = V(o.vx, o.vy, o.vz).normalize();
    const places = [];
    for (const age of [0.1, 0.35, 0.6]) {
      turnBolt(flying, age);
      flying.updateMatrixWorld(true);
      for (const c of swarm.children) assert.ok(way(c, 0, 0, 1).dot(go) > 0.99 && way(c, 0, 1, 0).y > 0.8, `at ${age}: ${way(c, 0, 0, 1).toArray()} ${way(c, 0, 1, 0).toArray()}`);
      places.push(at(swarm.children[1]));
    }
    assert.ok(places[0].distanceTo(places[1]) > 0.15 && places[1].distanceTo(places[2]) > 0.15, 'round and round each other');
  }
});

test('left alone he censes the dead and bows, tries his hook up his nose, lets one walk on his wrist, and knocks the jars quiet', () => {
  const { emit, fx } = hears();
  const m = embalmer('idle', { fx });
  const p = m.model.parts;
  const did = [0, 0, 0, 0];
  const G = { fore: 0, aft: 0, bow: 0, nose: 9, low: 9, looked: 9, pet: 0, stray: 0, wrist: 9, back: 0, shook: 0, calm: 0, quiet: 0 };
  const hook = () => on(p.hand, 0, 17.2, 3.6);
  run(m, 190, { seen: () => {
    const n = m.fighting?.habit > 0.95 ? m.model.kind.habits.indexOf(m.fighting.one) : -1;
    const d = at(p.censer).sub(holds(m)).normalize();
    const jars = p.jars.reduce((k, o) => Math.max(k, Math.abs(o.rotation.x), Math.abs(o.rotation.z)), 0);
    if (p.pet.visible && m.model.kind.habits.indexOf(m.fighting?.one) !== 2) G.stray++;
    if (!(m.fighting.habit > 0)) G.calm = Math.max(G.calm, jars);
    if (n < 0) return;
    did[n]++;
    if (n === 0) {
      G.fore = Math.max(G.fore, d.z);
      G.aft = Math.min(G.aft, d.z);
      G.bow = Math.max(G.bow, way(p.body, 0, 1, 0).z);
    }
    if (n === 1) {
      G.nose = Math.min(G.nose, hook().distanceTo(on(p.head, 0.4, 0.6, 2.6)));
      G.looked = Math.min(G.looked, hook().y - at(p.head).y);
    }
    if (n === 2 && p.pet.visible) {
      G.pet++;
      G.wrist = Math.min(G.wrist, at(p.pet).distanceTo(at(p.handL)));
    }
    if (n === 3) {
      const f = way(p.head, 0, 0, 1);
      G.back = Math.max(G.back, Math.abs(Math.atan2(f.x, f.z)));
      G.shook = Math.max(G.shook, jars);
    }
  } });
  assert.ok(did.every((n) => n > 60), `${did} frames of each`);
  assert.ok(G.fore > 0.6 && G.aft < -0.6 && G.bow > 0.55, `out to ${G.fore}, back to ${G.aft}, and he bows ${G.bow}`);
  assert.ok(G.nose < 0.3, `the hook comes to ${G.nose} m of the inside of the mask`);
  assert.ok(G.pet > 60 && !G.stray && G.wrist < 0.5, `${G.pet} frames of the one on his arm, ${G.wrist} m from his hand; ${G.stray} at other times`);
  assert.ok(G.back > 0.8 && G.shook > 0.08 && G.calm < 0.02, `he looks round ${G.back}; they rattle ${G.shook}, and otherwise ${G.calm}`);
  assert.ok(emit.length > 400, `and it smokes: ${emit.length}`);
});

test('dead, they all leave by the hole and dig in, the linen goes down with nobody in it, and the mask lies on top of it smiling', () => {
  for (const side of [1, -1]) {
    const m = embalmer('chase');
    run(m, 1);
    const p = m.model.parts;
    kill(m, side);
    const T = {};
    const out = new Set();
    let [low, first, most, wide] = [9, null, 0, 0];
    run(m, 4, { seen: () => {
      const u = m.deadT;
      const f = (k, ok) => { if (!(k in T) && ok) T[k] = +u.toFixed(2); };
      const loose = m.model.swarm.visible ? running(m) : [];
      loose.forEach((q, i) => { if (!q) return; first ||= q.distanceTo(cut(m)); out.add(i); wide = Math.max(wide, Math.hypot(q.x - m.x, q.z - m.z)); });
      most = Math.max(most, loose.filter(Boolean).length);
      f('runs', loose.some(Boolean));
      f('sunk', at(p.body).y - m.y < 0.5);
      f('mask', boxOf(p.mask).max.y - m.y < 1);
      f('gone', out.size > 20 && !loose.some(Boolean));
      f('cold', m.model.coals.color.r < 0.1);
      low = Math.min(low, boxOf(m.obj).min.y - m.y);
    } });
    assert.ok(T.runs < 0.3 && T.runs < T.sunk && T.sunk < T.gone && T.mask < T.gone && T.cold < 3.4, JSON.stringify(T));
    assert.ok(first < 0.5 && out.size === m.model.swarm.count && most > 15 && wide > 2 && wide < 6, `out by the hole (${first}), ${out.size} of them, ${most} at once, ${wide} m off at most`);
    assert.ok(low > -0.1, `side ${side}: ${low} m under the floor`);
    assert.ok(boxOf(p.body).max.y - m.y < 0.9, `the linen lies ${boxOf(p.body).max.y - m.y} m high`);
    assert.ok(way(p.mask, 0, 0, 1).y > 0.8 && boxOf(p.mask).min.y - m.y > 0.05 && Math.hypot(at(p.mask).x - m.x, at(p.mask).z - m.z) < 1.2, `face up on top of it: ${way(p.mask, 0, 0, 1).y}, ${boxOf(p.mask).min.y - m.y} m`);
    assert.ok(boxOf(p.chains).max.y - m.y < 0.7, `the chains lie ${boxOf(p.chains).max.y - m.y} m high`);
    assert.ok(p.jars.every((o) => boxOf(o).min.y - m.y > -0.05 && boxOf(o).min.y - m.y < 0.12), `his jars on the floor: ${p.jars.map((o) => (boxOf(o).min.y - m.y).toFixed(2))}`);
    assert.ok(m.lasts > 3.9, `${m.lasts} s`);
  }
});

test('what has come undone hangs down from him, in pieces that join', () => {
  const m = embalmer();
  run(m, 2);
  const { strips } = m.model.parts;
  for (let i = 0; i < strips.length; i += 2) {
    assert.ok(way(strips[i], 0, -1, 0).y < -0.8, `${i}: ${way(strips[i], 0, -1, 0).y}`);
    assert.ok(on(strips[i], 0, -STRIP, 0).distanceTo(at(strips[i + 1])) < 0.01);
  }
});
