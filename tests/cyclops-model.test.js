import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import * as THREE from 'three';
import { strokeOf } from '../src/entities/blow.js';
import { cyclopsHurlerForm } from '../src/entities/cyclopsHurlerForm.js';
import { SHUT } from '../src/entities/cyclopsRig.js';
import { JOINT_TYPES } from '../src/entities/limbJoints.js';
import { Monster, MONSTER_BUILDERS } from '../src/entities/monsters.js';
import { serverAnimState, strokesOf } from '../src/entities/serverAnim.js';
import { buildProjectileMesh } from '../src/systems/skillfx.js';

const DT = 1 / 60;
// What falls off them goes by World 1's clock: here it runs with the frames.
const realNow = Date.now;
let clock = 1e9;
Date.now = () => clock;
after(() => { Date.now = realNow; });
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const quiet = () => new Proxy({}, { get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : () => ({ mesh: new THREE.Object3D() })) });
/** A cyclops of the Fold as World 1 drives him, with nothing round him but flat ground and a hunter. `fx` hears what he throws up. */
function giant(type, state = 'idle', fx = quiet(), spawnProjectile = () => {}) {
  const m = new Monster({
    scene: new THREE.Scene(), monsters: [], fx, vfx: quiet(), audio: quiet(), hud: quiet(), time: 0,
    shake() {}, punch() {}, slowmo() {}, spawnProjectile, screenOf: () => [0, 0, false],
    world: { heightAt: () => 0, isWater: () => false, resolve: () => false, playable: () => true, clampToZone: (x, z) => [x, z], realm: 'over', canStep: () => true },
    player: { pos: { x: 0, y: 0, z: 9 }, dead: false },
  }, type, 0, 0);
  Object.assign(m, { spawnT: 0, yaw: 0, vyaw: 0, prevYaw: 0, phase: 0, t: 0, serverAuthoritative: true, serverId: 'm1', stateN: 1 });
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
const lid = (m) => m.model.parts.lid.rotation.x;
/** The number of one of his blows in a row of them, and that blow from its first moment: `seen(m, s)` each frame, s seconds from the landing. */
function blow(type, kind, seen, { wind = 0.62, fx, shot, then = 0 } = {}) {
  let n = 2;
  while (strokeOf({ type, serverId: 'm1', blow: { n } }, strokesOf(type)) !== kind) n++;
  const m = giant(type, 'chase', fx, shot);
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
/** The middle of what he strikes with. */
const head = (m) => m.model.parts.hand.localToWorld(V(0, (m.model.edge[0] + m.model.edge[1]) / 2, 0));
const span = (track, from, to, k) => {
  const v = track.filter(([s]) => s >= from && s <= to).map(([, p]) => p[k]);
  return [Math.min(...v), Math.max(...v)];
};

const LOOKS = {
  cyclopsbrute: { tris: [55000, 72000], tall: [3.8, 4.4], wide: 1.8, own: ['skirts', 'jaw', 'eye', 'lid', 'capL', 'trophy', 'hand'] },
  cyclopshurler: { tris: [45000, 58000], tall: [3.4, 3.9], wide: 1.6, own: ['skirts', 'jaw', 'eye', 'lid', 'bag', 'tails', 'rock'] },
};
const TYPES = Object.keys(LOOKS);

test('each cyclops of the Fold is a body of his own, broad and low-headed on short legs, with one eye that burns', () => {
  for (const [type, L] of Object.entries(LOOKS)) {
    const [a, b] = [MONSTER_BUILDERS[type](), MONSTER_BUILDERS[type]()];
    const tris = meshes(a.root).reduce((n, m) => n + m.geometry.index.count / 3, 0);
    assert.ok(tris > L.tris[0] && tris < L.tris[1], `${type}: ${tris} triangles`);
    const m = giant(type);
    run(m, 0.5);
    const p = m.model.parts;
    const top = new THREE.Box3().setFromObject(p.head, true).max.y;
    assert.ok(top > L.tall[0] && top < L.tall[1], `${type} stands ${top} m tall`);
    assert.ok(at(p.armL).distanceTo(at(p.armR)) > L.wide, `${type}: ${at(p.armL).distanceTo(at(p.armR))} m from shoulder to shoulder`);
    // His head hangs forward of his shoulders and hardly above them, and his knuckles come down to his knees.
    assert.ok(at(p.head).z > at(p.armL).z + 0.25, `${type} carries his head before him`);
    assert.ok(p.hip.getWorldPosition(V()).y < top * 0.5, `${type}: short legs under a long back`);
    for (const k of L.own) assert.ok(a.parts[k], `${type}: ${k}`);
    assert.ok(meshes(a.parts.eye).some((o) => o.material === a.fire), `${type}: fire in his eye`);
    assert.notEqual(a.fire, b.fire, 'each burns by himself');
    assert.equal(meshes(a.parts.chest || a.parts.body)[0].geometry, meshes(b.parts.chest || b.parts.body)[0].geometry, 'they share the carving');
    assert.ok(!JOINT_TYPES.includes(type), 'his wrists and ankles are his own');
  }
});

test('the eye goes to a thing before the head does, blinks, and looks down at whoever comes near', () => {
  for (const type of TYPES) {
    const m = giant(type);
    let [turned, led, shut, open] = [0, 0, 0, 0];
    run(m, 24, { seen: () => {
      const { eye } = m.model.parts;
      turned = Math.max(turned, Math.abs(eye.rotation.y));
      if (Math.abs(eye.rotation.y) > 0.3) led++;
      if (lid(m) > SHUT * 0.7) shut++;
      if (lid(m) < 0) open++;
    } });
    assert.ok(turned > 0.3 && led > 10, `${type}: his eye turned ${turned}`);
    assert.ok(shut > 12 && shut < 24 * 60 * 0.6, `${type}: shut for ${shut} frames of ${24 * 60}`);
    assert.ok(open > 24 * 60 * 0.35, `${type}: open for ${open}`);
    m.applyServerAnimState('chase');
    run(m, 1.5);
    const way = m.model.parts.eye.localToWorld(V(0, 0, 1)).sub(at(m.model.parts.eye)).normalize();
    assert.ok(way.y < -0.02, `${type} looks down at them: ${way.toArray()}`);
  }
});

test('it narrows as a blow is drawn, opens as it falls, shuts when he is hurt, and closes when he is dead', () => {
  for (const type of TYPES) {
    const seen = [];
    const m = blow(type, 0, (o, s) => seen.push([s, lid(o)]));
    const drawn = Math.min(...seen.filter(([s]) => s > -0.12 && s < -0.03).map(([, v]) => v));
    const falls = Math.min(...seen.filter(([s]) => s > 0.08 && s < 0.24).map(([, v]) => v));
    assert.ok(drawn > falls + 0.3, `${type}: ${drawn} as he draws it back, ${falls} as it falls`);
    m.stateN++;
    m.applyServerAnimState('stagger');
    run(m, 0.25);
    assert.ok(lid(m) > SHUT * 0.8, `${type}: hurt, ${lid(m)}`);
    Object.assign(m, { dead: true, deadT: 0, deadFlags: {}, deadSide: 1, hvy: 0, loot: [1] });
    run(m, 2.5);
    assert.ok(lid(m) > 0.3 && lid(m) < SHUT, `${type}: dead, ${lid(m)}`);
    assert.ok(m.model.fire.color.g < 0.3, `${type}: and the fire is out of it: ${m.model.fire.color.g}`);
  }
});

test('the Brute draws the tree round behind him and brings it across, or drops it on you with both hands', () => {
  const type = 'cyclopsbrute';
  assert.equal(strokesOf(type), 2);
  const across = [];
  blow(type, 0, (m, s) => across.push([s, head(m)]));
  assert.ok(span(across, -0.25, -0.1, 'z')[0] < -1.8, `right round behind him: ${span(across, -0.25, -0.1, 'z')}`);
  assert.ok(span(across, -0.05, 0.1, 'z')[1] > 3 && span(across, 0, 0.2, 'x')[0] < -2, `and across: ${span(across, -0.05, 0.1, 'z')} ${span(across, 0, 0.2, 'x')}`);
  const y = span(across, -0.05, 0.1, 'y');
  assert.ok(y[0] > 0.9 && y[1] < 2.6, `at a hunter's height: ${y}`);
  const down = [];
  let bite = 9;
  blow(type, 1, (m, s) => {
    down.push([s, head(m)]);
    if (s > 0) bite = Math.min(bite, new THREE.Box3().setFromObject(m.model.parts.hand, true).min.y);
    const F = m.model.fighter;
    const q = F.weapon.node.worldToLocal(at(F.handL));
    if (s > -0.3 && s < 0.25) assert.ok(Math.hypot(q.x, q.z) * 2.3 < 0.14, `at ${s.toFixed(2)} his left hand is ${Math.hypot(q.x, q.z) * 2.3} m off it`);
  });
  assert.ok(span(down, -0.3, -0.1, 'y')[1] > 5, `up over him: ${span(down, -0.3, -0.1, 'y')}`);
  assert.ok(span(down, 0, 0.2, 'z')[1] > 3.6 && Math.abs(bite) < 0.08, `and onto the floor before him: ${span(down, 0, 0.2, 'z')}, ${bite}`);
});

test('the floor jumps where the tree comes down, once, and a leaf or two comes off it', () => {
  const seen = { burst: [], emit: 0 };
  const fx = new Proxy({}, { get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : (...a) => { if (k === 'burst') seen.burst.push(a); if (k === 'emit') seen.emit++; return { mesh: new THREE.Object3D() }; }) });
  blow('cyclopsbrute', 1, () => {}, { fx });
  assert.equal(seen.burst.length, 1);
  const [x, y, z] = seen.burst[0];
  assert.ok(y < 0.4 && z > 3 && Math.abs(x) < 1, `on the floor before him: ${x} ${y} ${z}`);
  assert.ok(seen.emit > 1, `${seen.emit} leaves`);
});

test('struck, the Brute claps his fist over his eye; dead, he goes over on his back and nothing of him is in the floor', () => {
  const m = giant('cyclopsbrute', 'chase');
  run(m, 1);
  m.stateN++;
  m.applyServerAnimState('stagger');
  run(m, 0.4);
  const p = m.model.parts;
  assert.ok(at(p.handL).distanceTo(at(p.eye)) < 0.85, `${at(p.handL).distanceTo(at(p.eye))} m from it`);
  for (const side of [1, -1]) {
    const d = giant('cyclopsbrute', 'chase');
    run(d, 1);
    Object.assign(d, { dead: true, deadT: 0, deadFlags: {}, deadSide: side, hvy: 0, loot: [1] });
    run(d, 3);
    const belly = V(0, 0, 1).transformDirection(d.model.parts.body.matrixWorld);
    assert.ok(belly.y > 0.8, `on his back: ${belly.toArray()}`);
    const low = new THREE.Box3().setFromObject(d.model.root, true).min.y;
    assert.ok(low > -0.1, `${low} m`);
  }
});

test('the Hurler throws over his head or slings it flat, and the stone that flies is the one that was in his hand', () => {
  const type = 'cyclopshurler';
  assert.equal(strokesOf(type), 2);
  const low = [];
  for (const kind of [0, 1]) {
    const seen = [];
    const shots = [];
    let left = null;
    blow(type, kind, (m, s) => {
      const p = m.model.parts;
      seen.push([s, at(p.rock)]);
      if (s < -0.02) assert.ok(p.rock.visible, `at ${s.toFixed(2)} he has let go of it already`);
      if (s > -0.02 && !left) left = at(p.rock);
      if (s > 0.03) assert.ok(!p.rock.visible, `at ${s.toFixed(2)} it is still in his hand`);
    }, { wind: 0.8, shot: (o) => shots.push(o) });
    const back = span(seen, -0.35, -0.12, 'z');
    assert.ok(back[0] < -1.7, `drawn right back behind him: ${back}`);
    assert.equal(shots.length, 1);
    const [o] = shots;
    assert.equal(o.kind, 'hurledrock');
    assert.ok(o.z > 1.6 && Math.abs(o.x) < 1.3 && V(o.x, o.y, o.z).distanceTo(left) < 0.7, `it leaves from before him: ${o.x} ${o.y} ${o.z}`);
    low.push(span(seen, -0.35, -0.12, 'y')[0]);
    if (kind === 0) assert.ok(o.y > 3, `from over his head: ${o.y}`);
    else assert.ok(o.y < 2.9, `from his shoulder: ${o.y}`);
  }
  assert.ok(low[0] > 2.8 && low[1] < 1.6, `held high behind his head, or low behind his knee: ${low}`);
  const flying = buildProjectileMesh({ kind: 'hurledrock' });
  const [stone] = meshes(flying);
  assert.equal(stone.geometry, cyclopsHurlerForm().geos.rock.solid);
  assert.ok(Math.abs(stone.getWorldScale(V()).x - giant(type).baseScale) < 0.01, 'as big in the air as in his hand');
});

test('then he feels over his shoulder for another, and has it in his hand before he throws again', () => {
  const seen = [];
  const m = blow('cyclopshurler', 0, (o, s) => {
    const p = o.model.parts;
    seen.push({ s, visible: p.rock.visible, off: at(p.rock).distanceTo(p.bag.localToWorld(V(0, 0.18, 0))), z: at(p.rock).z });
  }, { wind: 0.8, then: 1.2 });
  const from = seen.find((q) => q.s > 0.1 && q.visible);
  assert.ok(from && from.s > 0.6 && from.s < 0.9, `the next one is in his hand at ${from?.s}`);
  assert.ok(from.off < 0.75, `and it comes out of the creel: ${from.off} m from its mouth`);
  assert.ok(seen.filter((q) => q.s > from.s).every((q) => q.visible));
  assert.ok(seen.at(-1).z > 0.5, `brought round before him: ${seen.at(-1).z}`);
  assert.ok(m.model.parts.rock.visible);
});

test('left alone he tosses the stone out of his palm and catches it', () => {
  const m = giant('cyclopshurler');
  let [out, tossed] = [0, 0];
  const home = m.model.parts.rock.position.length();
  run(m, 90, { seen: () => {
    const off = (m.model.parts.rock.position.length() - home) * 2.15;
    if (off > 0.3 && out < 0.3) tossed++;
    out = Math.max(-9, off);
  } });
  assert.ok(tossed >= 2 && tossed % 2 === 0, `tossed ${tossed} times`);
  assert.ok(Math.abs(out) < 0.01, 'and it is in his hand again');
});

test('struck, the Hurler covers his eye; dead, he goes down on his face and his stones roll out before him', () => {
  const m = giant('cyclopshurler', 'chase');
  run(m, 1);
  m.stateN++;
  m.applyServerAnimState('stagger');
  run(m, 0.4);
  assert.ok(at(m.model.parts.handL).distanceTo(at(m.model.parts.eye)) < 0.9, `${at(m.model.parts.handL).distanceTo(at(m.model.parts.eye))} m from it`);
  for (const side of [1, -1]) {
    const d = giant('cyclopshurler', 'chase');
    run(d, 1);
    Object.assign(d, { dead: true, deadT: 0, deadFlags: {}, deadSide: side, hvy: 0, loot: [1] });
    run(d, 3);
    const p = d.model.parts;
    assert.ok(V(0, 0, 1).transformDirection(p.body.matrixWorld).y < -0.75, 'on his face');
    const box = (o) => new THREE.Box3().setFromObject(o, true);
    for (const o of [p.rock, ...p.loose]) {
      assert.ok(box(o).min.y - d.y > -0.03 && box(o).min.y - d.y < 0.06, `a stone on the floor: ${box(o).min.y - d.y}`);
      assert.ok(at(o).distanceTo(at(p.handR)) > 0.5, 'and out of his hand');
    }
    // The creel stays on his back.
    const creel = box(p.bag);
    const back = box(p.body.children.find((o) => o.isMesh)).max.y;
    assert.ok(creel.min.y < back + 0.05 && creel.min.y > back - 0.9, `the creel lies from ${creel.min.y}, his back is at ${back}`);
    const low = box(d.model.root).min.y;
    assert.ok(low > -0.1, `${low} m`);
  }
});
