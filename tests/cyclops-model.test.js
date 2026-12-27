import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import * as THREE from 'three';
import { strokeOf } from '../src/entities/blow.js';
import { cyclopsHurlerForm } from '../src/entities/cyclopsHurlerForm.js';
import { SHUT } from '../src/entities/cyclopsRig.js';
import { JOINT_TYPES } from '../src/entities/limbJoints.js';
import { Monster, MONSTER_BUILDERS } from '../src/entities/monsters.js';
import { serverAnimState, strokesOf } from '../src/entities/serverAnim.js';
import { stoneSeerForm } from '../src/entities/stoneSeerForm.js';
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
  herdmaster: { tris: [100000, 125000], tall: [5.6, 6.2], wide: 2.4, own: ['skirts', 'jaw', 'eye', 'lid', 'capL', 'pelt', 'beard', 'bell', 'pouch', 'lamb', 'crook', 'bells'] },
  stoneseer: { tris: [60000, 75000], tall: [5.6, 6], wide: 1.9, own: ['skirts', 'jaw', 'eye', 'lid', 'capL', 'capR', 'braids', 'charms', 'staff', 'tassel', 'stone', 'sight', 'bones'] },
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
    // (Mogra's own is white and blind; what burns is the one in her stone.)
    assert.ok(meshes(a.parts.sight || a.parts.eye).some((o) => o.material === a.fire), `${type}: fire in his eye`);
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

/** The foot of a staff that is walked with, and the hook of Brakk's crook. */
const foot = (m) => m.model.staff.rig.localToWorld(V(0, -m.model.staff.butt, 0));
const hook = (m) => m.model.parts.crook.localToWorld(V(0, 1.03, 0.36));

test('Brakk walks by his crook and Mogra by her staff: it stands where it was set down while they go past it, and is set down again before them', () => {
  for (const [type, speed, state] of [['herdmaster', 1.2, 'wander'], ['herdmaster', 3.4, 'chase'], ['stoneseer', 1, 'wander'], ['stoneseer', 3, 'chase']]) {
    const m = giant(type, state);
    run(m, 2, { speed });
    const stands = [];
    let on = null;
    run(m, speed < 2 ? 9 : 6, { speed, seen: () => {
      const f = foot(m);
      assert.ok(f.y - m.y > -0.05, `${f.y - m.y} m`);
      if (f.y - m.y > 0.04) on = null;
      else {
        if (!on) stands.push((on = { from: f, slid: 0, past: 0, t: 0 }));
        on.slid = Math.max(on.slid, Math.hypot(f.x - on.from.x, f.z - on.from.z));
        on.past = m.z - on.z0 || 0;
        on.z0 ??= m.z;
        on.t += DT;
      }
      assert.ok(at(m.model.parts.handR).distanceTo(m.model.parts.hand.localToWorld(V())) < 0.05, 'his fist is round it');
      assert.ok(V(0, 1, 0).transformDirection(m.model.parts.hand.matrixWorld).y > 0.9, 'and it stands upright');
    } });
    const whole = stands.slice(1, -1);
    assert.ok(whole.length >= 2, `${stands.length} times in ${speed < 2 ? 9 : 6} seconds`);
    for (const q of whole) assert.ok(q.slid < 0.3 && q.past > q.slid * 3.5, `${type} at ${speed} m/s: it slid ${q.slid} m while he went ${q.past} m`);
  }
  for (const type of ['herdmaster', 'stoneseer']) {
    const m = giant(type);
    run(m, 2);
    const from = foot(m);
    let most = 0;
    run(m, 2, { seen: () => { most = Math.max(most, foot(m).distanceTo(from)); } });
    assert.ok(most < 0.12, `${type}: standing, it moved ${most} m`);
  }
});

test('he brings the hook over his head into the floor before him and hauls it in, or lays it out and sweeps it round', () => {
  const type = 'herdmaster';
  assert.equal(strokesOf(type), 2);
  const seen = { burst: [] };
  const fx = new Proxy({}, { get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : (...a) => { if (k === 'burst') seen.burst.push(a); return { mesh: new THREE.Object3D() }; }) });
  for (const kind of [0, 1]) {
    const track = [];
    let bite = 9;
    blow(type, kind, (m, s) => {
      track.push([s, hook(m)]);
      const F = m.model.fighter;
      const q = F.weapon.node.worldToLocal(at(F.handL));
      if (s > -0.3 && s < 0.3) assert.ok(Math.hypot(q.x, q.z) * 3 < 0.2, `at ${s.toFixed(2)} his left hand is ${Math.hypot(q.x, q.z) * 3} m off it`);
      if (s > 0 && s < 0.3) bite = Math.min(bite, new THREE.Box3().setFromObject(m.model.parts.crook, true).min.y - m.y);
    }, { fx, then: 0.3 });
    const reach = span(track, 0, 0.14, 'z')[1];
    assert.ok(reach > 4.4, `it reaches ${reach} m before him`);
    if (kind === 0) {
      assert.ok(span(track, -0.3, -0.1, 'y')[1] > 6.4, `up over him: ${span(track, -0.3, -0.1, 'y')}`);
      assert.ok(Math.abs(bite) < 0.12, `and into the floor: ${bite}`);
      assert.ok(Math.abs(track.find(([s]) => s > 0.08)[1].x) < 1, 'straight before him');
      assert.equal(seen.burst.length, 1);
      const [x, y, z] = seen.burst[0];
      assert.ok(y < 0.5 && z > 4 && Math.abs(x) < 1, `the floor jumps there: ${x} ${y} ${z}`);
    } else {
      assert.ok(span(track, -0.3, -0.1, 'x')[1] > 3.5 && span(track, 0, 0.2, 'x')[0] < -2.4, `from his right to his left: ${span(track, -0.3, 0.2, 'x')}`);
      const y = span(track, -0.08, 0.12, 'y');
      assert.ok(y[0] > 0.6 && y[1] < 2.9, `at a hunter's height: ${y}`);
    }
    const near = (s) => { const p = track.find(([t]) => t > s)[1]; return Math.hypot(p.x, p.z); };
    assert.ok(near(0.44) < near(0.05) - 0.5, `hauled in from ${near(0.05)} m to ${near(0.44)}`);
  }
});

test('the lamb looks out of his pouch and is scratched behind the ears, ducks when he fights, and gets out from under him', () => {
  const m = giant('herdmaster');
  const p = m.model.parts;
  const high = () => p.pouch.worldToLocal(at(p.lambHead)).y / 0.042;
  run(m, 1);
  assert.ok(high() > 2, `its head is ${high()} over the rim`);
  let near = 9;
  run(m, 100, { seen: () => { near = Math.min(near, at(p.handL).distanceTo(at(p.lambHead))); } });
  assert.ok(near < 0.95, `his fist came to ${near} m of its head`);
  let low = 9;
  blow('herdmaster', 0, (o, s) => { if (s > -0.1) low = Math.min(low, o.model.parts.pouch.worldToLocal(at(o.model.parts.lambHead)).y / 0.042); });
  assert.ok(low < 0, `down in it: ${low}`);
  for (const side of [1, -1]) {
    const d = giant('herdmaster', 'chase');
    run(d, 1);
    Object.assign(d, { dead: true, deadT: 0, deadFlags: {}, deadSide: side, hvy: 0, loot: [1] });
    const q = d.model.parts;
    let far = 0;
    run(d, 5.5, { seen: () => { far = Math.max(far, at(q.lamb).distanceTo(at(q.head))); } });
    const box = new THREE.Box3().setFromObject(q.lamb, true);
    assert.ok(box.min.y - d.y > -0.04 && box.min.y - d.y < 0.1, `it lies on the floor: ${box.min.y - d.y}`);
    const his = new THREE.Box3().setFromObject(q.head, true);
    const gap = box.min.clone().max(his.min).sub(box.max.clone().min(his.max));
    assert.ok(Math.max(gap.x, gap.z) < 0.4, `it lies ${gap.x}, ${gap.z} m from his head`);
    assert.ok(at(q.lamb).distanceTo(at(q.head)) < far - 0.6, `it ran ${far} m from him and came back to ${at(q.lamb).distanceTo(at(q.head))}`);
    assert.ok(V(0, 1, 0).transformDirection(q.lamb.matrixWorld).y > 0.95, 'the right way up');
    assert.ok(Math.abs(q.lamb.getWorldScale(V()).x - 1.35 * 3) < 0.01, 'and the size it was');
    assert.ok(V(0, 0, 1).transformDirection(q.body.matrixWorld).y < -0.75, 'he is on his face');
    const lowest = new THREE.Box3().setFromObject(d.model.root, true).min.y - d.y;
    assert.ok(lowest > -0.12, `${lowest} m`);
  }
});

test('struck, Brakk covers his eye', () => {
  const m = giant('herdmaster', 'chase');
  run(m, 1);
  m.stateN++;
  m.applyServerAnimState('stagger');
  run(m, 0.4);
  assert.ok(at(m.model.parts.handL).distanceTo(at(m.model.parts.eye)) < 1.05, `${at(m.model.parts.handL).distanceTo(at(m.model.parts.eye))} m from it`);
});

const boxOf = (o) => new THREE.Box3().setFromObject(o, true);

test('the stone floats over Mogra\'s palm wherever she holds it, and three knucklebones go round it', () => {
  for (const [state, speed] of [['idle', 0], ['wander', 1], ['chase', 3]]) {
    const m = giant('stoneseer', state);
    run(m, 1, { speed });
    const p = m.model.parts;
    const turned = p.bones.map((o) => Math.atan2(at(o).x - at(p.stone).x, at(o).z - at(p.stone).z));
    run(m, 3, { speed, seen: () => {
      const off = at(p.stone).sub(at(p.handL));
      assert.ok(off.y > 0.5 && off.y < 1.7 && Math.hypot(off.x, off.z) < 1.1, `${state}: ${off.toArray()} from her hand`);
      assert.ok(boxOf(p.stone).min.y > at(p.handL).y - 0.15, 'clear of it');
      for (const o of p.bones) { const d = at(o).distanceTo(at(p.stone)); assert.ok(d > 0.6 && d < 1.3, `${state}: a bone ${d} m from it`); }
    } });
    const now = p.bones.map((o) => Math.atan2(at(o).x - at(p.stone).x, at(o).z - at(p.stone).z));
    assert.ok(now.every((a, i) => Math.abs(Math.atan2(Math.sin(a - turned[i]), Math.cos(a - turned[i]))) > 0.3), 'and they have gone round');
  }
});

test('hunting, it is the stone that looks at them', () => {
  const m = giant('stoneseer', 'chase');
  run(m, 1.5);
  const way = V(0, 0, 1).transformDirection(m.model.parts.sight.matrixWorld);
  assert.ok(way.z > 0.95 && way.y < 0, `${way.toArray()}`);
});

test('Mogra pushes it from her palm, or lifts it over her head and brings it down with the staff; and what flies is that stone, eye and all', () => {
  const type = 'stoneseer';
  assert.equal(strokesOf(type), 2);
  const highest = [];
  for (const kind of [0, 1]) {
    const seen = [];
    const shots = [];
    let left = null;
    const lifted = [];
    blow(type, kind, (m, s) => {
      const p = m.model.parts;
      seen.push([s, at(p.stone)]);
      lifted.push([s, foot(m).sub(V(0, m.y, 0))]);
      if (s < -0.02) assert.ok(p.stone.visible, `at ${s.toFixed(2)} it has gone already`);
      if (s > -0.02 && !left) left = at(p.stone);
      if (s > 0.03) assert.ok(!p.stone.visible, `at ${s.toFixed(2)} she still has it`);
    }, { wind: 0.8, shot: (o) => shots.push(o) });
    assert.equal(shots.length, 1);
    const [o] = shots;
    assert.equal(o.kind, 'seeingstone');
    assert.ok(o.z > 1.4 && Math.abs(o.x) < 1.6 && V(o.x, o.y, o.z).distanceTo(left) < 0.7, `it leaves from before her: ${o.x} ${o.y} ${o.z}, and it was at ${left.toArray()}`);
    highest.push(span(seen, -0.4, -0.12, 'y')[1]);
    if (kind === 0) assert.ok(span(seen, -0.4, -0.12, 'z')[0] < o.z - 0.8, `drawn back beside her first: ${span(seen, -0.4, -0.12, 'z')}`);
    else assert.ok(span(lifted, -0.4, -0.15, 'y')[1] > 0.7 && Math.abs(span(lifted, 0.05, 0.3, 'y')[1]) < 0.12, `the staff is off the floor, and down on it: ${span(lifted, -0.4, -0.15, 'y')} ${span(lifted, 0.05, 0.3, 'y')}`);
  }
  assert.ok(highest[1] > 5.4 && highest[0] < 4.6, `over her head, or beside her shoulder: ${highest}`);
  const flying = buildProjectileMesh({ kind: 'seeingstone' });
  const { stone, sight } = stoneSeerForm().geos;
  const all = meshes(flying);
  assert.ok(all.some((o) => o.geometry === stone.solid) && all.some((o) => o.geometry === sight.glow), 'the stone and the eye in it');
  assert.ok(Math.abs(all[0].getWorldScale(V()).x - giant(type).baseScale) < 0.01, 'as big in the air as over her hand');
});

test('then she holds her hand out over the floor and the next comes up out of it, its eye shut until it is up', () => {
  const seen = [];
  const m = blow('stoneseer', 0, (o, s) => {
    const p = o.model.parts;
    seen.push({ s, visible: p.stone.visible, y: at(p.stone).y - o.y, open: p.sight.scale.y, hand: V(1, 0, 0).transformDirection(p.handL.matrixWorld).y });
  }, { wind: 0.8, then: 1.4 });
  const from = seen.find((q) => q.s > 0.1 && q.visible);
  assert.ok(from && from.s > 0.4 && from.s < 0.7, `it breaks the floor at ${from?.s}`);
  assert.ok(from.y < 0.1 && from.open < 0.1 && from.hand < -0.6, `out of the floor, shut, her palm down over it: ${JSON.stringify(from)}`);
  assert.ok(seen.at(-1).y > 2.4 && seen.at(-1).open > 0.9 && seen.at(-1).hand > 0.5, `and over her palm again: ${JSON.stringify(seen.at(-1))}`);
  assert.ok(m.model.parts.stone.visible);
});

test('left alone Mogra casts the bones on the floor and reads them, has the stone look her in the eye, and sends it up to look round', () => {
  const m = giant('stoneseer');
  const p = m.model.parts;
  let [lay, cast, back, high, shutHigh, open] = [0, 0, 0, 0, 0, 0];
  run(m, 120, { seen: () => {
    const down = p.bones.every((o) => boxOf(o).min.y - m.y < 0.06);
    if (down && !lay) cast++;
    if (down) assert.ok(p.bones.every((o) => boxOf(o).min.y - m.y > -0.03), 'on it, not in it');
    lay = down;
    if (V(0, 0, 1).transformDirection(p.sight.matrixWorld).dot(at(p.eye).sub(at(p.stone)).normalize()) > 0.8) back++;
    if (at(p.stone).y - m.y > 6) { high++; if (lid(m) > SHUT * 0.8) shutHigh++; }
    if (p.sight.scale.y > 0.9) open++;
  } });
  assert.ok(cast >= 2, `cast ${cast} times`);
  assert.ok(back > 60, `it looked at her for ${back} frames`);
  assert.ok(high > 60 && shutHigh > high * 0.8, `up for ${high} frames, her own eye shut for ${shutHigh}`);
  assert.ok(open > 120 * 60 * 0.8 && open < 120 * 60 - 60, `and it blinks: open for ${open}`);
});

test('struck, Mogra covers her eye; dead, she lies on her face with the ring of stones standing on her back, and the eye of the other goes out', () => {
  const m = giant('stoneseer', 'chase');
  run(m, 1);
  const was = at(m.model.parts.stone).y;
  m.stateN++;
  m.applyServerAnimState('stagger');
  run(m, 0.4);
  assert.ok(at(m.model.parts.handL).distanceTo(at(m.model.parts.eye)) < 1.15, `${at(m.model.parts.handL).distanceTo(at(m.model.parts.eye))} m from it`);
  assert.ok(at(m.model.parts.stone).y < was - 0.8, 'and the stone sinks');
  for (const side of [1, -1]) {
    const d = giant('stoneseer', 'chase');
    run(d, 1);
    Object.assign(d, { dead: true, deadT: 0, deadFlags: {}, deadSide: side, hvy: 0, loot: [1] });
    run(d, 3.5);
    const p = d.model.parts;
    assert.ok(V(0, 0, 1).transformDirection(p.body.matrixWorld).y < -0.75, 'on her face');
    const ring = boxOf(p.body.children.find((o) => o.isMesh)).max.y;
    for (const o of [p.head, p.legL, p.legR, p.armL, p.armR]) assert.ok(boxOf(o).max.y < ring - 0.4, `the ring stands highest: ${boxOf(o).max.y} under ${ring}`);
    for (const o of [p.stone, ...p.bones]) assert.ok(boxOf(o).min.y - d.y > -0.04 && boxOf(o).min.y - d.y < 0.08, `on the floor: ${boxOf(o).min.y - d.y}`);
    assert.ok(p.sight.scale.y < 0.1, 'its eye is shut');
    const low = boxOf(d.model.root).min.y - d.y;
    assert.ok(low > -0.12, `${low} m`);
  }
});
