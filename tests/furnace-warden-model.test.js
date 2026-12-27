import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import * as THREE from 'three';
import { strokeOf } from '../src/entities/blow.js';
import { CIN_U, WARDEN_AT } from '../src/entities/furnaceWardenForm.js';
import { JOINT_TYPES } from '../src/entities/limbJoints.js';
import { Monster, MONSTER_BUILDERS } from '../src/entities/monsters.js';
import { serverAnimState, strokesOf } from '../src/entities/serverAnim.js';

const TYPE = 'furnacewarden';
const DT = 1 / 60;
// His fire and what comes off him go by World 1's clock: here it runs with the frames.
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
/** Skorr as World 1 drives him, with nothing round him but flat ground and a hunter. */
function skorr(state = 'idle', { fx = quiet(), id = 'm1' } = {}) {
  const m = new Monster({
    scene: new THREE.Scene(), monsters: [], fx, vfx: quiet(), audio: quiet(), hud: quiet(), time: 0,
    shake() {}, punch() {}, slowmo() {}, spawnProjectile() {}, screenOf: () => [0, 0, false],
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
const heat = (mat) => mat.color.r;
/** The number of one of his blows in a row of them, and that blow from its first moment: `seen(m, s)` each frame, s seconds from the landing. */
function blow(kind, seen, { wind = 0.62, then = 0, ...more } = {}) {
  let n = 2;
  while (strokeOf({ type: TYPE, serverId: 'm1', blow: { n } }, strokesOf(TYPE)) !== kind) n++;
  const m = skorr('chase', more);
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
  if (then) {
    m.stateN++;
    m.applyServerAnimState('recover');
    run(m, then, { seen: each });
  }
  return m;
}
const [HEAD_AT, REACH] = WARDEN_AT.maul;
/** The middle of the maul's head, its two faces, and the lowest of it. */
const maul = (m, z = 0) => m.model.parts.hand.localToWorld(V(0, HEAD_AT * CIN_U, z * REACH * CIN_U));
/** The least and the most of one of `x`, `y`, `z` between two moments of [s, place] pairs. */
const span = (all, from, to, k) => {
  const seen = all.filter(([s]) => s >= from && s <= to).map(([, p]) => p[k]);
  return [Math.min(...seen), Math.max(...seen)];
};
/** How far his left hand is from the middle line of the haft. */
const offHaft = (m) => { const q = m.model.parts.hand.worldToLocal(at(m.model.parts.handL)); return Math.hypot(q.x, q.z) * m.baseScale; };
const doorOpen = (m) => -m.model.parts.door.rotation.y;
const kill = (m, side = 1) => Object.assign(m, { dead: true, deadT: 0, deadFlags: {}, deadSide: side, hvy: 0, loot: [1] });

test('he is a stove that walks: a barrel hooped in iron, a door that opens on his coals, an anvil and a fire on each shoulder', () => {
  const [a, b] = [MONSTER_BUILDERS[TYPE](), MONSTER_BUILDERS[TYPE]()];
  const tris = meshes(a.root).reduce((n, m) => n + m.geometry.index.count / 3, 0);
  assert.ok(tris > 70000 && tris < 92000, `${tris} triangles`);
  for (const k of ['skirts', 'jaw', 'heart', 'door', 'hoopHiF', 'hoopHiB', 'hoopMidL', 'hoopMidR', 'hoopLo', 'capL', 'capR', 'flamesL', 'flamesR']) assert.ok(a.parts[k], k);
  assert.ok(new Set([a.fire, a.ember, a.forge]).size === 3 && a.ember !== b.ember, 'the cracks, the coals and the maul each burn by themselves');
  assert.ok(meshes(a.parts.heart).some((o) => o.material === a.ember) && !meshes(a.parts.heart).some((o) => o.material === a.fire) && meshes(a.parts.hand).some((o) => o.material === a.forge));
  assert.equal(meshes(a.parts.body)[0].geometry, meshes(b.parts.body)[0].geometry, 'they share the carving');
  assert.ok(!JOINT_TYPES.includes(TYPE), 'his wrists and ankles are his own');
  const m = skorr();
  run(m, 0.5);
  const p = m.model.parts;
  const top = boxOf(p.head).max.y;
  assert.ok(top > 5.8 && top < 7, `his chimney is ${top} m up`);
  assert.ok(at(p.armL).distanceTo(at(p.armR)) > 3.2, `${at(p.armL).distanceTo(at(p.armR))} m from shoulder to shoulder`);
  // The coals show only when the door is open.
  const ray = new THREE.Raycaster();
  const looks = () => {
    const heart = boxOf(p.heart).getCenter(V());
    let n = 0;
    for (const x of [-0.3, -0.15, 0, 0.15, 0.3]) for (const y of [-0.2, 0, 0.2]) {
      ray.set(heart.clone().add(V(x, y, 4)), V(0, 0, -1));
      if (meshes(p.heart).includes(ray.intersectObject(m.model.root, true)[0]?.object)) n++;
    }
    return n;
  };
  const shut = looks();
  p.door.rotation.y = -1.6;
  m.obj.updateMatrixWorld(true);
  assert.ok(looks() > shut + 4, `${shut} of 15 looks meet the coals between the bars, ${looks()} with the door open`);
});

test('the maul never hides his face, standing or coming on, and he keeps it off himself', () => {
  for (const [state, speed] of [['idle', 0], ['chase', 2.6]]) {
    const m = skorr(state);
    run(m, 1, { speed });
    const p = m.model.parts;
    run(m, 4, { speed, seen: () => {
      if (m.fighting.habit > 0) return;
      const [x, face] = [boxOf(p.hand).min.x, at(p.head).x];
      assert.ok(maul(m).x > face + 1.6, `${state}: the maul is ${maul(m).x - face} m to the side of his face`);
      assert.ok(x > at(p.body).x, `${state}: ${x}`);
    } });
  }
});

test('each step knocks the door on its latch, and the fire on his shoulders stands up straight', () => {
  const m = skorr('chase');
  run(m, 1.5, { speed: 1.4 });
  let [most, least, over] = [0, 9, 1];
  run(m, 4, { speed: 1.4, seen: () => {
    most = Math.max(most, doorOpen(m));
    least = Math.min(least, doorOpen(m));
    for (const k of ['flamesL', 'flamesR']) over = Math.min(over, V(0, 1, 0).transformDirection(m.model.parts[k].matrixWorld).y);
  } });
  assert.ok(most > 0.015 && most < 0.3 && least >= 0, `it opens ${least} to ${most}`);
  assert.ok(over > 0.9, `the flames lean to ${over} at most`);
});

test('he brings the maul over his head with both hands and down before him, and the door flies open on it', () => {
  assert.equal(strokesOf(TYPE), 2);
  const { seen, fx } = hears();
  const [way, hands, doors] = [[], [], []];
  let bite = 9;
  let white = 0;
  blow(0, (m, s) => {
    way.push([s, maul(m)]);
    hands.push([s, { d: offHaft(m) }]);
    doors.push([s, { d: doorOpen(m) }]);
    if (s > 0) bite = Math.min(bite, boxOf(m.model.parts.hand).min.y - m.y);
    if (Math.abs(s) < 0.08) white = Math.max(white, m.model.forge.color.b / m.model.forge.color.r);
  }, { fx, then: 1.2 });
  assert.ok(span(way, -0.3, -0.12, 'y')[1] > 7 && span(way, -0.3, -0.12, 'z')[0] < 0.4, `over and behind his head: ${span(way, -0.3, -0.12, 'y')} ${span(way, -0.3, -0.12, 'z')}`);
  assert.ok(span(way, 0.02, 0.2, 'z')[0] > 3.6 && Math.abs(span(way, 0.02, 0.2, 'x')[1]) < 1, `and before him: ${span(way, 0.02, 0.2, 'z')} ${span(way, 0.02, 0.2, 'x')}`);
  assert.ok(bite > -0.12 && bite < 0.3, `its face comes within ${bite} m of the floor`);
  assert.ok(span(hands, -0.03, 0.25, 'd')[1] < 0.25, `both hands on it as it lands: the left is ${span(hands, -0.03, 0.25, 'd')} m off the haft`);
  assert.ok(span(doors, 0.1, 0.35, 'd')[1] > 1.1 && span(doors, 1.3, 1.6, 'd')[1] < 0.25, `open ${span(doors, 0.1, 0.35, 'd')}, and shut again ${span(doors, 1.3, 1.6, 'd')}`);
  assert.ok(white > 1.2, 'the maul goes white');
  assert.equal(seen.burst.filter((b) => b[1] < 0.6 && b[2] > 2.5).length, 1, 'the floor jumps there once');
});

test('or he swings it round from behind him at the height of a hunter', () => {
  const way = [];
  let low = 9;
  blow(1, (m, s) => { way.push([s, maul(m)]); if (Math.abs(s) < 0.12) low = Math.min(low, boxOf(m.model.parts.hand).min.y - m.y); });
  assert.ok(span(way, -0.32, -0.16, 'x')[1] > 4 && span(way, -0.32, -0.16, 'z')[0] < -1, `out and behind: ${span(way, -0.32, -0.16, 'x')} ${span(way, -0.32, -0.16, 'z')}`);
  assert.ok(span(way, -0.06, 0.06, 'z')[1] > 4.2 && span(way, 0.05, 0.2, 'x')[0] < -1.4, `and across: ${span(way, -0.06, 0.06, 'z')} ${span(way, 0.05, 0.2, 'x')}`);
  const y = span(way, -0.06, 0.06, 'y');
  assert.ok(low > 0.1 && y[0] > 1.1 && y[1] < 3.2, `its middle ${y} m up, the lowest of it ${low}`);
});

test('left alone he opens the door to look at his fire, knocks the maul tight, blows out his flues and stamps', () => {
  const { seen, fx } = hears();
  const m = skorr('idle', { fx });
  const p = m.model.parts;
  const did = new Set();
  let [open, held, stoops, near, struck, roar, up, stamped] = [0, 9, 9, 9, 0, 0, 0, 0];
  run(m, 190, { seen: () => {
    const F = m.fighting;
    const n = m.model.kind.habits.indexOf(F?.one);
    if (n >= 0 && F.habit > 0.95) {
      did.add(n);
      if (n === 0 && doorOpen(m) > 0.9) {
        open = Math.max(open, doorOpen(m));
        held = Math.min(held, at(p.handL).distanceTo(boxOf(p.door).getCenter(V())));
        stoops = Math.min(stoops, V(0, 0, 1).transformDirection(p.head.matrixWorld).y);
      }
      if (n === 1) {
        near = Math.min(near, at(p.handL).distanceTo(maul(m)));
        struck += seen.burst.filter((q) => V(q[0], q[1], q[2]).distanceTo(at(p.handL)) < 0.4).length;
      }
      if (n === 2) roar = Math.max(roar, seen.emit.filter((e) => e[1] > boxOf(p.head).max.y - 0.5 && Math.hypot(e[0] - at(p.head).x, e[2] - at(p.head).z) < 1).length);
      if (n === 3) {
        up = Math.max(up, at(p.footL).y - at(p.footR).y);
        assert.ok(m.model.walk.legs[1].held !== 1, 'he stands on the other');
      }
    }
    if (n !== 3) stamped = Math.max(stamped, Math.abs(at(p.footL).y - at(p.footR).y));
    seen.emit.length = 0;
    seen.burst.length = 0;
  } });
  assert.deepEqual([...did].sort(), [0, 1, 2, 3]);
  assert.ok(open > 1.1 && held < 1.5 && stoops < -0.2, `open ${open}, his hand ${held} m from the door, his eyes down ${stoops}`);
  assert.ok(near < 1.6 && struck >= 3, `his fist comes to ${near} m of the middle of the maul and strikes ${struck} times`);
  assert.ok(roar >= 2, `${roar} sparks at once out of the chimney`);
  assert.ok(up > 0.5 && stamped < 0.12, `his foot goes up ${up} m, and otherwise ${stamped}`);
});

test('struck, he reels, the door swings and the fire flares', () => {
  const m = skorr('chase');
  run(m, 1);
  const was = heat(m.model.fire);
  m.stateN++;
  m.applyServerAnimState('stagger');
  Object.assign(m, { hitT: 0.34, hitWeight: 1, flashDir: { x: 0, z: -1 } });
  let [flared, open] = [0, 0];
  run(m, 0.5, { seen: () => { flared = Math.max(flared, heat(m.model.fire)); open = Math.max(open, doorOpen(m)); m.hitT = Math.max(0, m.hitT - DT); } });
  assert.ok(flared > was + 0.2 && open > 0.6, `${was} to ${flared}, the door ${open}`);
});

test('beaten, his hoops go one after another before he does; he falls to pieces, and the coals go out last', () => {
  for (const side of [1, -1]) {
    const { seen, fx } = hears();
    const m = skorr('chase', { fx });
    run(m, 1);
    const p = m.model.parts;
    const crown = boxOf(p.head).max.y;
    const [hoop, door] = [at(p.hoopHiF), at(p.door)];
    kill(m, side);
    run(m, 0.64);
    assert.ok(p.hoopHiF.parent !== p.body && at(p.hoopHiF).distanceTo(hoop) > 0.5 && p.door.parent === p.body, 'the first of them, and the door still on');
    assert.ok(boxOf(p.head).max.y > crown - 0.4, 'he has not fallen');
    run(m, 0.26);
    assert.ok(p.door.parent !== p.body && at(p.door).z > door.z + 0.2 && boxOf(p.head).max.y > crown - 0.6, 'then the door, and he still stands');
    const strains = heat(m.model.fire);
    run(m, 2.6);
    const lie = Object.fromEntries(['head', 'hand', 'elbowL', 'body', 'hip', 'legL', 'kneeR', 'capL', 'capR', 'door', 'hoopHiF', 'hoopMidL'].map((k) => [k, boxOf(p[k])]));
    for (const [k, q] of Object.entries(lie)) assert.ok(q.min.y - m.y > -0.12 && q.min.y - m.y < 0.14, `${k} lies at ${q.min.y - m.y}`);
    const heap = Math.max(...Object.values(lie).map((q) => q.max.y)) - m.y;
    assert.ok(heap < crown * 0.62, `a heap ${heap} m high`);
    assert.ok(at(p.elbowL).distanceTo(at(p.body)) > 1 && at(p.door).distanceTo(at(p.body)) > 1, 'in pieces');
    assert.ok(strains > 1 && heat(m.model.fire) < 0.12 && heat(m.model.ember) > heat(m.model.fire) + 0.1, `it strained ${strains}, is out ${heat(m.model.fire)}, and the coals still burn ${heat(m.model.ember)}`);
    const green = seen.emit.map((e) => new THREE.Color(e[3])).filter((c) => c.g > c.r);
    assert.ok(!green.length, `${green.length} green motes: this is no ghost`);
  }
});
