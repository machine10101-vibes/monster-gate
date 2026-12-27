import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import * as THREE from 'three';
import { strokeOf } from '../src/entities/blow.js';
import { emberCasterForm } from '../src/entities/emberCasterForm.js';
import { JOINT_TYPES } from '../src/entities/limbJoints.js';
import { Monster, MONSTER_BUILDERS } from '../src/entities/monsters.js';
import { serverAnimState, strokesOf } from '../src/entities/serverAnim.js';
import { buildProjectileMesh } from '../src/systems/skillfx.js';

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

/* ------------------------------------------------------------ the Ember Caster ------------------------------------------------------------ */

/** How big its ball is now. */
const ball = (m) => (m.model.parts.orb.visible ? m.model.parts.coal.scale.x : 0);
/** What a joint carries itself, without what hangs from it. */
const own = (o) => o.children.filter((c) => c.isMesh).reduce((q, c) => q.expandByObject(c, true), new THREE.Box3());
/** How far one box is from another; less than nothing is in it. */
const apartBy = (p, q) => Math.max(p.min.y - q.max.y, q.min.y - p.max.y, p.min.x - q.max.x, q.min.x - p.max.x, p.min.z - q.max.z, q.min.z - p.max.z);

test('the caster is a tall thin thing in a burnt robe, an iron basket for a head and its face in the fire', () => {
  const [a, b] = [MONSTER_BUILDERS.embercaster(), MONSTER_BUILDERS.embercaster()];
  const tris = meshes(a.root).reduce((n, m) => n + m.geometry.index.count / 3, 0);
  assert.ok(tris > 48000 && tris < 60000, `${tris} triangles`);
  for (const k of ['skirts', 'stole', 'sleeveL', 'sleeveR', 'face', 'maw', 'orb', 'coal', 'licks', 'mote', 'pot']) assert.ok(a.parts[k], k);
  assert.equal(a.parts.blaze.length, 3);
  assert.ok(a.ember !== b.ember && a.ember !== a.fire, 'each burns by itself, and its own fire apart from what smoulders on it');
  for (const o of [a.parts.face, a.parts.coal, ...a.parts.blaze]) assert.ok(meshes(o).some((n) => n.material === a.ember) && !meshes(o).some((n) => n.material === a.fire));
  assert.equal(meshes(a.parts.body)[0].geometry, meshes(b.parts.body)[0].geometry, 'they share the carving');
  assert.ok(!JOINT_TYPES.includes('embercaster'), 'its wrists and ankles are its own');
  const m = kin('embercaster');
  run(m, 0.5);
  const p = m.model.parts;
  const top = Math.max(...p.blaze.map((o) => boxOf(o).max.y));
  assert.ok(top > 4.2 && top < 5.1, `its flames stand ${top} m up`);
  const t = kin('cinderthrall');
  run(t, 0.5);
  assert.ok(at(p.armL).distanceTo(at(p.armR)) < at(t.model.parts.armL).distanceTo(at(t.model.parts.armR)) * 0.75, 'half as wide as a thrall');
  assert.ok(at(p.armL).y > at(t.model.parts.armL).y + 0.1, 'and its shoulders are higher');
  // The face looks out between the bars.
  const from = at(p.face).add(V(0, 0, 3));
  const ray = new THREE.Raycaster();
  let sees = 0;
  for (let x = -0.24; x <= 0.24; x += 0.06) for (let y = -0.2; y <= 0.2; y += 0.05) {
    ray.set(from.clone().add(V(x, y, 0)), V(0, 0, -1));
    if (meshes(p.face).includes(ray.intersectObject(m.model.root, true)[0]?.object)) sees++;
  }
  assert.ok(sees > 40, `${sees} of 81 looks at it meet its face`);
});

test('the ball hangs over its palm standing, walking and running, and never touches its hand, its head or its robe', () => {
  for (const [state, speed] of [['idle', 0], ['wander', 1], ['chase', 3]]) {
    const m = kin('embercaster', state);
    run(m, 1, { speed });
    const p = m.model.parts;
    run(m, 4, { speed, seen: () => {
      if (m.fighting.habit > 0) return;
      const off = at(p.orb).sub(at(p.handL));
      assert.ok(off.y > 0.2 && off.length() < 0.85, `${state}: ${off.toArray()} from its hand`);
      const [head, body] = [p.head, p.body].map((o) => apartBy(own(p.coal), own(o)));
      assert.ok(head > 0.1 && body > 0, `${state}: ${head} m from its head, ${body} from its body`);
    } });
  }
});

test('its thighs stay inside its robe as it walks and runs', () => {
  const ray = new THREE.Raycaster();
  for (const [state, speed] of [['wander', 1], ['chase', 3]]) {
    const m = kin('embercaster', state);
    run(m, 1, { speed });
    const p = m.model.parts;
    const thighs = [p.legL, p.legR].flatMap((o) => o.children.filter((c) => c.isMesh));
    let [n, looks, bare] = [0, 0, 0];
    run(m, 2, { speed, seen: () => {
      if (n++ % 12) return;
      for (const a of [-0.8, 0, 0.8]) for (let y = -0.15; y > -0.75; y -= 0.12) for (let x = -0.4; x <= 0.4; x += 0.1) {
        const from = at(p.hip).add(V(Math.cos(a) * x + Math.sin(a) * 3, y, -Math.sin(a) * x + Math.cos(a) * 3));
        ray.set(from, V(-Math.sin(a), 0, -Math.cos(a)));
        const hit = ray.intersectObject(p.hip, true)[0]?.object;
        if (hit) looks++;
        if (thighs.includes(hit)) bare++;
      }
    } });
    assert.ok(bare < looks * 0.05, `${state}: ${bare} of ${looks} looks at the robe meet a thigh`);
  }
});

test('fire stands up straight whatever its head does, and streams out behind as it runs', () => {
  const tip = (m, i = 0) => V(0, 1, 0).transformDirection(m.model.parts.blaze[i].matrixWorld);
  const m = kin('embercaster');
  run(m, 1);
  let least = 1;
  run(m, 30, { seen: () => { if (!(m.fighting.habit > 0)) least = Math.min(least, tip(m).y); } });
  assert.ok(least > 0.9, `standing it leans to ${least} at most`);
  const r = kin('embercaster', 'chase');
  run(r, 2, { speed: 3 });
  let back = 0;
  let n = 0;
  run(r, 2, { speed: 3, seen: () => { back += tip(r).z; n++; } });
  assert.ok(back / n < -0.2, `running it lies back: ${back / n}`);
});

test('the caster slings it overarm, or presses it small between both hands and lets it go; and what flies is that ball, its flames behind it', () => {
  const type = 'embercaster';
  assert.equal(strokesOf(type), 2);
  const [far, small] = [[], []];
  for (const kind of [0, 1]) {
    const seen = [];
    const hands = [];
    const shots = [];
    let left = null;
    blow(type, kind, (m, s) => {
      const p = m.model.parts;
      seen.push([s, at(p.orb)]);
      hands.push([s, at(p.handL).distanceTo(at(p.hand))]);
      if (s > -0.2 && s < -0.02) small.push([kind, ball(m)]);
      if (s < -0.02) assert.ok(p.orb.visible, `at ${s.toFixed(2)} it has gone already`);
      if (s > -0.02 && !left) left = at(p.orb);
      if (s > 0.03) assert.ok(!p.orb.visible, `at ${s.toFixed(2)} it still has it`);
    }, { wind: 0.8, spawnProjectile: (o) => shots.push(o) });
    assert.equal(shots.length, 1);
    const [o] = shots;
    assert.equal(o.kind, 'emberbolt');
    assert.ok(o.z > (kind ? 0.9 : 0.3) && Math.abs(o.x) < 1.2 && V(o.x, o.y, o.z).distanceTo(left) < 0.7, `it leaves from before it: ${o.x} ${o.y} ${o.z}, and it was at ${left.toArray()}`);
    far.push(span(seen, -0.4, -0.12, 'z')[0]);
    if (kind === 0) assert.ok(span(seen, -0.4, -0.12, 'y')[1] > at(kin(type).model.parts.head).y, 'over its shoulder first');
    else assert.ok(Math.min(...hands.filter(([s]) => s > -0.4 && s < -0.12).map(([, d]) => d)) < 1.5, `one hand on each side of it: ${Math.min(...hands.map(([, d]) => d))} m`);
    const flying = buildProjectileMesh(o);
    const { orb, licks } = emberCasterForm().geos;
    const all = meshes(flying);
    assert.ok(all.some((n) => Object.values(orb).includes(n.geometry)) && all.some((n) => Object.values(licks).includes(n.geometry)), 'the ball, and what burns on it');
    flying.updateMatrixWorld(true);
    let streams = null;
    flying.traverse((n) => { if (n.name === 'licks') streams = V(0, 1, 0).transformDirection(n.matrixWorld); });
    assert.ok(streams.dot(V(o.vx, o.vy, o.vz).normalize()) < -0.95, `behind it: ${streams.toArray()}`);
  }
  assert.ok(far[0] < -0.2 && far[1] > 0.3, `behind its shoulder, or before its chest: ${far}`);
  const most = (k) => Math.max(...small.filter(([q]) => q === k).map(([, r]) => r));
  assert.ok(most(0) > 1 && small.filter(([q]) => q === 1).at(-1)[1] < 0.8, `big as it is slung, ${most(0)}, small as it is pressed, ${small.at(-1)[1]}`);
});

test('then it reaches up into its own fire for the next, burning low until it has got over it', () => {
  const seen = [];
  blow('embercaster', 0, (m, s) => {
    const p = m.model.parts;
    seen.push({ s, orb: p.orb.visible && at(p.orb).distanceTo(at(p.head)), hand: at(p.handL).distanceTo(at(p.head)), big: ball(m), burns: p.blaze[0].scale.y });
  }, { wind: 0.8, then: 2.2 });
  const caught = seen.find((q) => q.s > 0.1 && q.orb);
  assert.ok(caught && caught.s > 0.5 && caught.s < 0.75, `it has hold of the next at ${caught?.s}`);
  assert.ok(caught.hand < 1.35 && caught.big < 0.6, `its hand up at its head, ${caught.hand} m from the foot of it, and the ball small: ${caught.big}`);
  assert.ok(caught.burns < seen[0].burns - 0.2, `it burns the lower for it: ${seen[0].burns} to ${caught.burns}`);
  const end = seen.at(-1);
  assert.ok(end.big > 0.85 && end.hand > 1.3 && end.burns > 0.7, `and it is as it was: ${JSON.stringify(end)}`);
});

test('left alone it feeds the ball a pinch of itself, tosses it over its head, looks into it, and shields its own flame when it gutters', () => {
  const m = kin('embercaster');
  const p = m.model.parts;
  const did = new Set();
  let [pinched, fed, high, across, stares, low, flared, shields] = [9, 0, 0, 9, 9, 9, 0, 9];
  run(m, 190, { seen: () => {
    const n = m.model.kind.habits.indexOf(m.fighting?.one);
    if (n < 0 || m.fighting.habit < 0.95) return;
    did.add(n);
    if (n === 0) {
      pinched = Math.min(pinched, at(p.hand).distanceTo(at(p.blaze[0])));
      fed = Math.max(fed, ball(m));
      if (p.mote.visible) assert.ok(at(p.mote).distanceTo(at(p.hand)) < 1.1, 'in its fingers');
    }
    if (n === 1) {
      high = Math.max(high, boxOf(p.coal).min.y - at(p.head).y);
      across = Math.min(across, Math.hypot(at(p.orb).x - at(p.hand).x, at(p.orb).z - at(p.hand).z));
      assert.ok(apartBy(own(p.coal), own(p.head)) > -0.05, `past the basket, not through it: ${apartBy(own(p.coal), own(p.head))}`);
    }
    if (n === 2) stares = Math.min(stares, at(p.orb).distanceTo(at(p.face)));
    if (n === 3) {
      low = Math.min(low, p.blaze[0].scale.y);
      flared = Math.max(flared, p.blaze[0].scale.y);
      if (p.blaze[0].scale.y < 0.4) shields = Math.min(shields, Math.max(at(p.hand).distanceTo(at(p.face)), at(p.handL).distanceTo(at(p.face))));
    }
  } });
  assert.deepEqual([...did].sort(), [0, 1, 2, 3]);
  assert.ok(pinched < 0.85 && fed > 1.2, `its hand comes to ${pinched} m of its flames, and the ball swells to ${fed}`);
  assert.ok(high > 0.75 && across < 0.75, `the ball goes ${high} m over its neck and comes to ${across} m of the other hand`);
  assert.ok(stares < 1.3, `it holds it ${stares} m from its face`);
  assert.ok(low < 0.35 && flared > 1.15, `it gutters to ${low} and flares to ${flared}`);
  assert.ok(shields < 1.15, `both hands within ${shields} m of its face`);
});

test('struck, its flame goes over and it puts an arm before it', () => {
  const m = kin('embercaster', 'chase');
  run(m, 1);
  const was = m.model.parts.blaze[0].scale.y;
  m.stateN++;
  m.applyServerAnimState('stagger');
  Object.assign(m, { hitT: 0.34, hitWeight: 1, flashDir: { x: 0, z: -1 } });
  let [low, over] = [9, 9];
  run(m, 0.45, { seen: () => {
    low = Math.min(low, m.model.parts.blaze[0].scale.y);
    over = Math.min(over, V(0, 1, 0).transformDirection(m.model.parts.blaze[0].matrixWorld).y);
    m.hitT = Math.max(0, m.hitT - DT);
  } });
  const p = m.model.parts;
  assert.ok(low < was - 0.2 && over < 0.85, `${was} to ${low}, and over to ${over}`);
  assert.ok(at(p.hand).z > at(p.head).z + 0.3 && Math.abs(at(p.hand).y - at(p.face).y) < 0.8, `its hand is at ${at(p.hand).toArray()}, its face at ${at(p.face).toArray()}`);
});

test('killed, the caster drops the ball, which bursts, and goes up like paper; the basket rolls away with the last of its face in it', () => {
  for (const side of [1, -1]) {
    const { seen, fx } = hears();
    const m = kin('embercaster', 'chase', { fx });
    run(m, 1);
    const p = m.model.parts;
    const stood = Math.max(...p.blaze.map((o) => boxOf(o).max.y)) - m.y;
    seen.burst.length = 0;
    kill(m, side);
    run(m, 0.3);
    const leapt = p.blaze[0].scale.y;
    assert.ok(leapt > 1.3, `the fire leaps: ${leapt}`);
    run(m, 0.6);
    assert.ok(!p.orb.visible, 'the ball is out');
    const at0 = seen.burst.filter((b) => b[4] > 15);
    assert.ok(at0.length >= 1 && at0.every((b) => b[1] < m.y + 0.5), `it burst on the floor: ${at0.length}`);
    run(m, 2.2);
    const lie = Object.fromEntries(['head', 'elbowL', 'elbowR', 'pot', 'hip'].map((k) => [k, boxOf(p[k])]));
    for (const [k, q] of Object.entries(lie)) assert.ok(q.min.y - m.y > -0.12 && q.min.y - m.y < 0.12, `${k} lies at ${q.min.y - m.y}`);
    assert.ok(lie.hip.max.y - m.y < stood / 4, `what is left of the robe is ${lie.hip.max.y - m.y} m high, of ${stood}`);
    assert.ok(at(p.head).distanceTo(at(p.hip)) > 0.6, 'its basket has rolled off');
    assert.ok(heat(m.model.ember) < 0.12 && heat(m.model.fire) < 0.12, `cold: ${heat(m.model.ember)} ${heat(m.model.fire)}`);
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
