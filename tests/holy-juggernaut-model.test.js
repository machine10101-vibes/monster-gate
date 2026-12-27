import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { HOLY_JUGGERNAUT_SKILLS } from '../src/data/throneLords.js';
import { maulHead } from '../src/entities/juggernaut.js';
import { JOINT_TYPES } from '../src/entities/limbJoints.js';
import { Monster, MONSTER_BUILDERS } from '../src/entities/monsters.js';

// The Holy Juggernaut, lord of the Throne of Dawnspire: a castle that walks (src/entities/juggernaut.js).
const DT = 1 / 60;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const quiet = () => new Proxy({}, { get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : () => ({ mesh: new THREE.Object3D() })) });
/** Him as World 1 drives him, with nothing round him but flat ground and a hunter. */
function lord(state = 'idle', id = 'm1') {
  const m = new Monster({
    scene: new THREE.Scene(), monsters: [], fx: quiet(), vfx: quiet(), audio: quiet(), hud: quiet(), time: 0,
    shake() {}, punch() {}, slowmo() {}, spawnProjectile() {}, screenOf: () => [0, 0, false],
    world: { heightAt: () => 0, isWater: () => false, resolve: () => false, playable: () => true, clampToZone: (x, z) => [x, z], realm: 'over', canStep: () => true },
    player: { pos: { x: 0, y: 0, z: 14 }, dead: false },
  }, 'holyjuggernaut', 0, 0);
  Object.assign(m, { spawnT: 0, yaw: 0, vyaw: 0, prevYaw: 0, phase: 0, serverAuthoritative: true, serverId: id, stateN: 1 });
  m.applyServerAnimState(state);
  return m;
}
function run(m, secs, seen = () => {}) {
  for (let s = 0; s < secs - 1e-6; s += DT) {
    if (m.dead) m.deadAnim(DT);
    else {
      m.t += DT;
      m.animate(DT, 14);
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
const box = (o) => new THREE.Box3().setFromObject(o, true);
const shaft = (m) => V(0, 1, 0).transformDirection(m.model.parts.hand.matrixWorld);
const light = (m) => m.model.fire.color.g;
/** How far his left hand is from the haft, in his own metres. */
const free = (m) => {
  const L = m.model.parts.hand.worldToLocal(m.model.fighter.handL.localToWorld(V()));
  return Math.hypot(L.x, L.z);
};
/** One of his attacks: where the head of the maul is, `s` seconds from its landing. */
function skill(name, seen = () => {}) {
  const { wind, strike } = HOLY_JUGGERNAUT_SKILLS[name];
  const m = lord('chase');
  run(m, 1);
  let s = -wind;
  const path = [];
  const each = () => {
    s += DT;
    path.push([s, maulHead(m, V())]);
    seen(m, s);
  };
  for (const [state, secs] of [[`${name}wind`, wind], [name, strike], ['recover', 0.7]]) {
    m.applyServerAnimState(state);
    run(m, secs, each);
  }
  return (from, to, k) => {
    const v = path.filter(([t]) => t >= from && t <= to).map(([, p]) => p[k]);
    return [Math.min(...v), Math.max(...v)];
  };
}

test('he is built like a castle: a bastion on either shoulder, two spires, a sun behind his head, three banners and a chapel on a haft', () => {
  const a = MONSTER_BUILDERS.holyjuggernaut();
  const b = MONSTER_BUILDERS.holyjuggernaut();
  const tris = meshes(a.root).reduce((n, m) => n + m.geometry.index.count / 3, 0);
  // There is one of him in the hall.
  assert.ok(tris > 90000 && tris < 150000, `triangles ${tris}`);
  a.root.updateMatrixWorld(true);
  const p = a.parts;
  for (const k of ['halo', 'towerL', 'towerR', 'banner', 'sideL', 'sideR', 'capL', 'capR', 'tasL', 'tasR', 'skirts', 'hand']) assert.ok(meshes(p[k]).length, k);
  const [halo, helm] = [box(p.halo), box(p.head)];
  assert.ok(halo.max.y > helm.max.y + 0.3 && halo.max.z < helm.min.z + 0.1, 'the sun stands over and behind his helm');
  assert.ok(box(p.banner).min.y > 0.02 && box(p.banner).min.y < 0.6, `his banner comes to his heels: ${box(p.banner).min.y}`);
  assert.ok(box(p.capR).max.x > 1.2 && box(p.capL).min.x < -1.2, 'and he is as broad as a gatehouse');
  for (const k of ['head', 'body', 'capL', 'capR', 'elbowL', 'elbowR', 'halo', 'hand']) assert.ok(meshes(p[k]).some((m) => m.material === a.fire), `light in his ${k}`);
  assert.notEqual(a.fire, b.fire, 'each shines by himself');
  assert.equal(meshes(p.towerL)[0].geometry, meshes(p.towerR)[0].geometry, 'one carving for both spires');
  assert.ok(!JOINT_TYPES.includes('holyjuggernaut'), 'his wrists and ankles are his own');
});

test('he stands with the maul on its foot beside him, clear of his face, and takes it in both hands to fight', () => {
  for (const id of ['m1', 'm2', 'm3']) {
    const m = lord('idle', id);
    run(m, 1);
    let i = 0;
    let weighed = false;
    run(m, 45, () => {
      if (i++ % 6) return;
      const foot = box(m.model.parts.hand).min.y;
      assert.ok(foot > -0.08, `${id} at ${m.t.toFixed(1)} s: its foot is at ${foot}`);
      // He may lift it across both hands to try the weight of it.
      if (shaft(m).y < 0.85) weighed = true;
      if (m.fighting.sp.two > 0.02) return;
      assert.ok(maulHead(m, V()).x > 1.4, `${id} at ${m.t.toFixed(1)} s: the head of it is ${maulHead(m, V()).x} m to his right`);
    });
    if (weighed) assert.ok(shaft(m).y > -0.2);
  }
  const s = lord();
  run(s, 1);
  assert.ok(free(s) > 0.5, 'his left hand is on his hip');
  const f = lord('chase');
  run(f, 1);
  run(f, 1, () => assert.ok(free(f) < 0.05, `his left hand is ${free(f)} m from the haft`));
});

test('the Judgment goes up over his crown and comes down before him on the face of the maul', () => {
  let off = 0;
  let down = 9;
  const q = skill('judgment', (m, s) => {
    if (s > -0.5 && s < 0.4) off = Math.max(off, free(m));
    if (s > 0 && s < 0.3) down = Math.min(down, box(m.model.parts.hand).min.y);
  });
  assert.ok(q(-0.4, -0.2, 'y')[1] > 7.4, `up: ${q(-0.4, -0.2, 'y')}`);
  assert.ok(q(0, 0.15, 'y')[0] < 1.6 && q(0, 0.15, 'z')[1] > 4.4, `and down: ${q(0, 0.15, 'y')} ${q(0, 0.15, 'z')}`);
  assert.ok(Math.abs(q(0, 0.15, 'x')[0]) < 1, 'straight before him');
  assert.ok(down > -0.15 && down < 0.2, `it rests on the floor: ${down}`);
  assert.ok(off < 0.12, `in both hands all the way: ${off}`);
});

test('the Dawnsweep goes level from behind his left shoulder to his right; the Crusade carries it behind him and his forearm before him', () => {
  const sweep = skill('dawnsweep');
  assert.ok(sweep(-0.4, -0.25, 'x')[0] < -3 && sweep(0.1, 0.4, 'x')[1] > 4.4, `round: ${sweep(-0.4, -0.25, 'x')} ${sweep(0.1, 0.4, 'x')}`);
  assert.ok(sweep(-0.3, 0.4, 'z')[1] > 4 && sweep(-0.3, 0.4, 'y')[0] > 1.6, `before him, over the floor: ${sweep(-0.3, 0.4, 'z')} ${sweep(-0.3, 0.4, 'y')}`);
  let ahead = 9;
  const charge = skill('crusade', (m, s) => { if (s > 0.05 && s < 0.4) ahead = Math.min(ahead, at(m.model.parts.handL).z); });
  assert.ok(charge(0.05, 0.4, 'z')[1] < -1.6, `the maul trails: ${charge(0.05, 0.4, 'z')}`);
  assert.ok(ahead > 1, `his fist goes first: ${ahead}`);
});

test('Smite holds the maul to the light and levels it at the mark; Consecrate drives its foot into the floor; Dawnfall brings him down behind it', () => {
  let [calm, blaze] = [0, 0];
  const smite = skill('smite', (m, s) => { if (s < -0.7) calm = light(m); if (s > -0.15 && s < 0) blaze = Math.max(blaze, light(m)); });
  assert.ok(smite(-0.3, -0.2, 'y')[1] > 7.8, `held up: ${smite(-0.3, -0.2, 'y')}`);
  assert.ok(smite(0.05, 0.4, 'z')[1] > 4.6 && smite(0.05, 0.4, 'y')[0] > 3, `then out at arm's length: ${smite(0.05, 0.4, 'z')} ${smite(0.05, 0.4, 'y')}`);
  assert.ok(blaze > calm + 0.4, `his windows blaze: ${calm} to ${blaze}`);
  let [low, up] = [9, 0];
  skill('consecrate', (m, s) => {
    const foot = box(m.model.parts.hand).min.y;
    if (s > -0.35 && s < -0.2) up = Math.max(up, foot);
    if (s > 0.03 && s < 0.5) {
      low = Math.min(low, foot);
      assert.ok(shaft(m).y > 0.93 && free(m) < 0.1, `it stands in the floor between his hands: ${shaft(m).y} ${free(m)}`);
    }
  });
  assert.ok(up > 1 && low < -0.1 && low > -0.5, `from ${up} m up to ${low} m`);
  let hips = 9;
  const fall = skill('dawnfall', (m, s) => { if (s > 0 && s < 0.4) hips = Math.min(hips, at(m.model.parts.hip).y); });
  assert.ok(fall(-0.5, -0.2, 'y')[1] > 7.4 && fall(0, 0.2, 'y')[0] < 1.5, `down: ${fall(-0.5, -0.2, 'y')} ${fall(0, 0.2, 'y')}`);
  assert.ok(hips < 1.9, `and he with it: ${hips}`);
});

test('struck down he kneels beside his maul, his fist on his breast, and bows; his spires, the sun behind his head and the maul fall, and the light goes out of him', () => {
  for (const side of [1, -1]) {
    const m = lord('chase');
    run(m, 0.5);
    Object.assign(m, { dead: true, deadT: 0, deadFlags: {}, deadSide: side, hvy: 0, loot: [1] });
    const p = m.model.parts;
    const hip = at(p.hip).y;
    run(m, 0.55);
    assert.ok(at(p.hip).y < hip - 0.5, 'down on one knee');
    assert.ok(shaft(m).y > 0.97 && Math.abs(box(p.hand).min.y - m.y) < 0.15, `the maul stands on its foot: ${box(p.hand).min.y}`);
    for (const k of ['towerL', 'towerR', 'halo']) assert.notEqual(p[k].parent, m.obj, `${k} still stands`);
    assert.ok(at(p.hand).x - at(p.head).x > 1.2, 'the maul does not hide his face');
    run(m, 1.7);
    for (const k of ['towerL', 'towerR', 'halo']) {
      assert.equal(p[k].parent, m.obj, `${k} is off him`);
      assert.ok(box(p[k]).min.y > -0.15 && at(p[k]).y - m.y < 1, `${k} lies on the floor: ${box(p[k]).min.y} ${at(p[k]).y}`);
    }
    assert.ok(V(0, 0, 1).transformDirection(p.head.matrixWorld).y < -0.4, 'his head bowed');
    const fist = p.body.worldToLocal(m.model.fighter.handL.localToWorld(V()));
    assert.ok(Math.abs(fist.x) < 0.4 && fist.z > 0.3, `his fist on the window in his breast: ${fist.toArray()}`);
    assert.equal(p.hand.parent, m.obj, 'the maul has gone over');
    assert.ok(box(p.hand).max.y - m.y < 2.4 && box(p.hand).min.y - m.y > -0.2, `and lies on the floor: ${box(p.hand).min.y} to ${box(p.hand).max.y}`);
    assert.ok(box(p.banner).min.y > -0.2, `his banner is over the floor: ${box(p.banner).min.y}`);
    run(m, 0.5);
    assert.ok(light(m) < 0.4, `dark: ${light(m)}`);
  }
});
