import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { BLACK_ROCK_SKILLS as SK } from '../src/data/blackRock.js';
import { JOINT_TYPES } from '../src/entities/limbJoints.js';
import { Monster, MONSTER_BUILDERS } from '../src/entities/monsters.js';

/** King Black Rock's body (src/entities/blackRockForm.js) and how he goes about it (src/entities/blackRock.js), as World 1 drives him. */
const DT = 1 / 60;
const KING = 'blackrockking';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const quiet = () => new Proxy({}, { get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : () => ({ mesh: new THREE.Object3D() })) });
const at = (o) => o.getWorldPosition(V());
const meshes = (root) => { const out = []; root.traverse((o) => o.isMesh && out.push(o)); return out; };
const tris = (root) => meshes(root).reduce((n, m) => n + m.geometry.index.count / 3, 0);
const box = (o) => new THREE.Box3().setFromObject(o, true);
const light = (m) => m.model.fire.color.g;

function king(state = 'chase', { hp = 1 } = {}) {
  const m = new Monster({
    scene: new THREE.Scene(), monsters: [], fx: quiet(), vfx: quiet(), audio: quiet(), hud: quiet(), time: 0,
    shake() {}, punch() {}, slowmo() {}, spawnProjectile() {}, screenOf: () => [0, 0, false],
    world: { heightAt: () => 0, isWater: () => false, resolve: () => false, playable: () => true, clampToZone: (x, z) => [x, z], realm: 'over', canStep: () => true },
    player: { pos: { x: 0, y: 0, z: 9 }, dead: false },
  }, KING, 0, 0);
  Object.assign(m, { spawnT: 0, yaw: 0, vyaw: 0, prevYaw: 0, phase: 0, serverAuthoritative: true, serverId: 'm1', stateN: 1 });
  m.hp = m.maxHp * hp;
  m.applyServerAnimState(state);
  return m;
}
function run(m, secs, { speed = 0, seen = () => {} } = {}) {
  for (let i = 0; i < Math.round(secs / DT); i++) {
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
/** One of his attacks from the first moment of it until he is himself again: `seen(m, s)`, s seconds from the landing. */
function attack(name, seen, how = {}) {
  const m = king('chase', how);
  run(m, 0.7);
  let s = -SK[name].wind;
  for (const [state, secs, speed] of [[`${name}wind`, SK[name].wind], [name, SK[name].strike, SK[name].lunge], ['recover', 0.55], ['chase', 0.6]]) {
    m.stateN++;
    m.applyServerAnimState(state);
    run(m, secs, { speed, seen: () => seen(m, (s += DT)) });
  }
  return m;
}
/** The middle of the block on the end of his hammer, from where he stands. */
const rock = (m) => { const [a, b] = m.model.edge; return m.model.parts.hand.localToWorld(V(0, (a + b) / 2, 0)).sub(m.obj.position); };
/** How far his left palm is from the haft. */
const off = (m) => { const F = m.model.fighter; const q = F.weapon.node.worldToLocal(at(F.handL)); return Math.hypot(q.x, q.z); };

test('the King is a body of his own, twice the size of a dwarf, with fire in the seams of him', () => {
  const a = MONSTER_BUILDERS[KING]();
  const b = MONSTER_BUILDERS[KING]();
  const { parts: p, fire } = a;
  const n = tris(a.root);
  assert.ok(n > 80000 && n < 120000, `${n} triangles`);
  assert.ok(!JOINT_TYPES.includes(KING), 'his wrists and ankles are his own');
  assert.equal(p.boulder.visible, false, 'nothing in his left hand until he tears it out of the floor');
  assert.equal(p.cape.parent, p.body, 'the mantle hangs from his back');
  for (const k of ['jaw', 'beard', 'skirts', 'capL', 'capR', 'cape', 'boulder']) assert.ok(meshes(p[k]).length, k);
  for (const k of ['head', 'body', 'beard', 'capL', 'hand', 'elbowL', 'elbowR']) assert.ok(meshes(p[k]).some((m) => m.material === fire), `fire in his ${k}`);
  const [one, two] = [meshes(a.root), meshes(b.root)];
  assert.equal(one.length, two.length);
  one.forEach((m, i) => assert.equal(m.geometry, two[i].geometry, 'every one of him shares the carving'));
  assert.notEqual(a.fire, b.fire, 'each burns by himself');
  assert.notEqual(a.mat, b.mat, 'and is lit by himself when struck');
  const m = king('idle');
  run(m, 0.5);
  const crown = box(m.model.parts.head).max.y;
  assert.ok(crown > 3.8 && crown < 5, `${crown} m to the top of his crown`);
  const wide = at(m.model.parts.capR).x - at(m.model.parts.capL).x;
  assert.ok(wide > 1.6, `${wide} m from shoulder to shoulder`);
});

test('the overhead blow comes from above his crown to the middle of the ring, with both hands on it', () => {
  let high = 0;
  let low = 9;
  let far = 0;
  let worst = 0;
  attack('hammerfall', (m, s) => {
    const r = rock(m);
    if (s < -0.1) high = Math.max(high, r.y - box(m.model.parts.head).max.y);
    if (s > -0.25 && s < 0.4) worst = Math.max(worst, off(m));
    if (s < 0 || s > 0.35) return;
    const b = box(m.model.parts.hand);
    low = Math.min(low, b.min.y);
    far = Math.max(far, b.max.z);
  });
  assert.ok(high > 0.4, `${high} m over the top of his crown`);
  assert.ok(worst < 0.2, `his left hand is ${worst} m off the haft`);
  assert.ok(low < 0.12 && low > -0.08, `it strikes the floor: ${low}`);
  assert.ok(Math.abs(far - SK.hammerfall.off) < 0.6, `${far} m out, where the ring is ${SK.hammerfall.off}`);
});

test('the sweep goes from behind his right shoulder to his left, off the floor all the way', () => {
  let from = -9;
  let to = 9;
  let low = 9;
  let worst = 0;
  attack('sweep', (m, s) => {
    const r = rock(m);
    if (s > -0.4 && s < -0.15) from = Math.max(from, r.x);
    if (s > 0 && s < 0.35) to = Math.min(to, r.x);
    if (s > -0.2 && s < 0.4) { low = Math.min(low, box(m.model.parts.hand).min.y); worst = Math.max(worst, off(m)); }
  });
  assert.ok(from > 1.5 && to < -1.2, `from ${from} to ${to}`);
  assert.ok(low > 0, `${low} m off the floor`);
  assert.ok(worst < 0.25, `his left hand is ${worst} m off the haft`);
});

test('he charges with his left shoulder first and his hammer behind him, running all the while', () => {
  const lead = [];
  const ahead = [];
  attack('rush', (m, s) => {
    if (s < 0.1 || s > 0.45) return;
    const p = m.model.parts;
    lead.push(at(p.capL).z - at(p.capR).z);
    assert.ok(rock(m).z < at(p.hip).z - m.z - 0.8, `the hammer trails him: ${rock(m).z}`);
    ahead.push(Math.sign(at(p.kneeL).z - at(p.kneeR).z));
  });
  assert.ok(Math.min(...lead) > 0.5, `${Math.min(...lead)} m between his shoulders`);
  const changes = ahead.filter((v, i) => i && v !== ahead[i - 1]).length;
  assert.ok(changes >= 2, `his legs pass one another ${changes} times`);
});

test('the block comes up out of the floor in his left hand, goes over his head on it, and is on the mark as the blow lands', () => {
  const track = [];
  const m = attack('boulder', (k, s) => {
    const b = k.model.parts.boulder;
    track.push({ s, on: b.visible, p: at(b), hand: at(k.model.parts.handL), size: b.getWorldScale(V()).x });
  });
  const [first] = track.filter((q) => q.on);
  const last = track.findLast((q) => q.on);
  assert.ok(first.p.y < 0 && first.s < -SK.boulder.wind * 0.6, `out of the floor: ${first.p.y} at ${first.s}`);
  const carried = track.filter((q) => q.s > -SK.boulder.wind * 0.62 && q.s < -SK.boulder.wind * 0.3);
  assert.ok(carried.length > 10 && carried.every((q) => q.on && q.p.distanceTo(q.hand) < 1.5), `with his hand on it: ${Math.max(...carried.map((q) => q.p.distanceTo(q.hand)))}`);
  const top = carried.at(-1);
  assert.ok(top.p.y > top.hand.y + 0.4 && top.p.y > 3.8, `over his head: ${top.p.y}`);
  assert.ok(last.s < 0.02 && last.s > -0.05 && last.p.y < 1.4, `it is there as it lands: ${last.p.y} at ${last.s}`);
  assert.ok(Math.abs(last.p.z - (m.throwTo ?? 0) * m.baseScale) < 1.2, `where the mark lies: ${last.p.z} against ${m.throwTo * m.baseScale}`);
  assert.ok(track.filter((q) => q.s > 0.02).every((q) => !q.on), 'and he has nothing in his hand after it');
});

test('his boot comes up and stamps, and the ground shakes from under it', () => {
  let up = 0;
  let down = 9;
  attack('quake', (m, s) => {
    const L = m.model.walk.legs[1];
    const y = L.foot.localToWorld(V(0, -L.sole, 0)).y;
    if (s > -0.6 && s < -0.15) up = Math.max(up, y);
    if (s > 0.05 && s < 0.3) down = Math.min(down, y);
  });
  assert.ok(up > 0.6, `${up} m off the floor`);
  assert.ok(Math.abs(down) < 0.08, `and flat on it: ${down}`);
});

test('hurt, he turns the hammer over clear of his crown and drives the spike into the floor before him', () => {
  let near = 9;
  let deep = 0;
  let out = 0;
  attack('fissures', (m, s) => {
    const head = m.model.parts.head.localToWorld(V(0, 6 * 0.044, 0)).sub(m.obj.position);
    if (s < -0.2 || s > 0.62) near = Math.min(near, rock(m).distanceTo(head));
    if (s > 0.05 && s < 0.6) { const b = box(m.model.parts.hand); deep = Math.min(deep, b.min.y); out = rock(m).z; assert.ok(off(m) < 0.2, `both hands are on it: ${off(m)}`); }
  }, { hp: 0.4 });
  assert.ok(near > 1, `it passes ${near} m from his head`);
  assert.ok(deep < -0.3 && deep > -0.9, `${-deep} m of the spike is in the floor`);
  assert.ok(out > 0.9, `in front of his feet: ${out}`);
});

test('nothing of him goes through the floor but what he drives into it', () => {
  for (const name of Object.keys(SK)) {
    let least = [9, ''];
    attack(name, (m, s) => {
      if (Math.round(s / DT) % 6) return;
      const p = m.model.parts;
      for (const k of ['legL', 'legR', 'skirts', 'beard', 'cape', 'elbowL', ...(name === 'fissures' ? [] : ['elbowR'])]) {
        const y = box(p[k]).min.y;
        if (y < least[0]) least = [y, `${k} at ${s.toFixed(2)}`];
      }
    }, { hp: name === 'fissures' ? 0.4 : 1 });
    assert.ok(least[0] > -0.15, `${name}: ${least[0].toFixed(3)} m, his ${least[1]}`);
  }
});

test('the fire in him draws together before a blow, and from half his strength on does not go down again', () => {
  const well = king('chase');
  const hurt = king('chase', { hp: 0.4 });
  let [calm, rage] = [0, 0];
  run(well, 6);
  run(hurt, 6);
  run(well, 4, { seen: (m) => { calm += light(m); } });
  run(hurt, 4, { seen: (m) => { rage += light(m); } });
  assert.ok(rage > calm * 1.2, `${rage / 240} against ${calm / 240}`);
  let gathered = 0;
  attack('hammerfall', (m, s) => { if (s < 0 && s > -0.2) gathered = Math.max(gathered, light(m)); });
  assert.ok(gathered > (calm / 240) * 1.5, `${gathered} as he gathers`);
});

test('beaten, he goes down on his knees behind his hammer, then full length, and the light goes out of him', () => {
  for (const side of [1, -1]) {
    const m = king('chase');
    run(m, 0.5);
    Object.assign(m, { dead: true, deadT: 0, deadFlags: {}, deadSide: side, hvy: 0, loot: [1] });
    run(m, 0.58);
    assert.ok(off(m) < 0.25, `he holds on to it: ${off(m)}`);
    run(m, 0.12);
    const p = m.model.parts;
    assert.ok(at(p.kneeL).y < 0.72 && at(p.kneeR).y < 0.72, `on his knees: ${at(p.kneeL).y} ${at(p.kneeR).y}`);
    assert.ok(at(p.head).y > 1.9, `and no further: ${at(p.head).y}`);
    run(m, 1.7);
    for (const k of ['head', 'body', 'hip', 'kneeL', 'kneeR']) assert.ok(at(p[k]).y < 1.15, `his ${k} is on the ground (${at(p[k]).y})`);
    const low = box(m.obj).min.y;
    assert.ok(low > -0.18, `nothing of him goes into it: ${low}`);
    const hammer = box(p.hand);
    assert.ok(hammer.max.y < 1.25, `the hammer lies flat: ${hammer.max.y}`);
    const clear = V(...['x', 'y', 'z'].map((k) => hammer.getCenter(V())[k])).sub(at(p.body));
    assert.ok(Math.hypot(clear.x, clear.z) > 1.2, `beside him, not under him: ${clear.toArray()}`);
    assert.ok(light(m) < 0.3, `${light(m)}`);
  }
});
