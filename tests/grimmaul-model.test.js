import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import * as THREE from 'three';
import { GREAT_BOSSES } from '../src/data/greatBosses.js';
import { glance } from '../src/entities/beastMoves.js';
import { GRIM_DONE, GRIMMAUL_KIND } from '../src/entities/grimmaul.js';
import { GRIM_U as U, LINK } from '../src/entities/grimmaulForm.js';
import { JOINT_TYPES } from '../src/entities/limbJoints.js';
import { Monster, MONSTER_BUILDERS } from '../src/entities/monsters.js';

const HOUND = 'grimmaul';
const { skills: SK, scale: SCALE } = GREAT_BOSSES[HOUND];
const DT = 1 / 60;
// He keeps World 1's time: here it runs with the frames.
const realNow = Date.now;
let clock = 1e9;
Date.now = () => clock;
after(() => { Date.now = realNow; });
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const quiet = () => new Proxy({}, { get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : () => ({ mesh: new THREE.Object3D() })) });
/** Grimmaul as World 1 drives him, with nothing round him but flat ground and a hunter. */
function hound(state = 'chase', { hp = 1, id = 'm1' } = {}) {
  const m = new Monster({
    scene: new THREE.Scene(), monsters: [], fx: quiet(), vfx: quiet(), audio: quiet(), hud: quiet(), time: 0,
    shake() {}, punch() {}, slowmo() {}, spawnProjectile() {}, screenOf: () => [0, 0, false],
    world: { heightAt: () => 0, isWater: () => false, resolve: () => false, playable: () => true, clampToZone: (x, z) => [x, z], realm: 'over', canStep: () => true },
    player: { pos: { x: 0, y: 0, z: 9 }, dead: false },
  }, HOUND, 0, 0);
  Object.assign(m, { spawnT: 0, yaw: 0, vyaw: 0, prevYaw: 0, phase: 0, t: 0, serverAuthoritative: true, serverId: id, stateN: 1 });
  m.hp = m.maxHp * hp;
  m.applyServerAnimState(state);
  return m;
}
function run(m, secs, { speed = 0, seen = () => {} } = {}) {
  for (let i = 0; i < Math.round(secs / DT); i++) {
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
/** One of his attacks from its first moment until he is himself again: `seen(m, s)`, s seconds from the landing. */
function attack(name, seen, how) {
  const m = hound('chase', how);
  run(m, 0.7);
  let s = -SK[name].wind;
  for (const [state, secs] of [[`${name}wind`, SK[name].wind], [name, SK[name].strike], ['recover', 0.55], ['chase', 1.2]]) {
    m.stateN++;
    m.applyServerAnimState(state);
    run(m, secs, { seen: () => seen(m, (s += DT)) });
  }
  return m;
}
/** Runs him on to the first stretch in which the habit `n` is what he does, by the dice every screen throws. */
function until(m, n) {
  const { every } = GRIMMAUL_KIND.beat;
  let from = every;
  while (Math.floor(glance(m, from + 0.1, every).what * 0.999 * (GRIMMAUL_KIND.habits.length + 1)) !== n) from += every;
  run(m, from - m.t);
  return every;
}
const meshes = (root) => { const out = []; root.traverse((o) => o.isMesh && out.push(o)); return out; };
const box = (o) => new THREE.Box3().setFromObject(o, true);
/** The point (x, y, z) of `o`, in its own units, from where he stands. */
const at = (m, o, x = 0, y = 0, z = 0) => o.localToWorld(V(x, y, z).multiplyScalar(U)).sub(m.obj.position);
/** The pads of his fingers. */
const pads = (m, k) => at(m, m.model.parts[`hand${k}`], 0, -7.3, 0);
const nose = (m) => at(m, m.model.parts.head, 0, 6.7, 15);
const TAIL = 'tail';
const chained = (m) => m.model.parts.links.filter((o) => o.visible);

test('Grimmaul is a hound in his house’s coat, with the wall still on the end of his chain', () => {
  const [a, b] = [MONSTER_BUILDERS[HOUND](), MONSTER_BUILDERS[HOUND]()];
  const n = meshes(a.root).reduce((t, m) => t + m.geometry.index.count / 3, 0);
  assert.ok(n > 60000 && n < 82000, `${n} triangles`);
  assert.ok(!JOINT_TYPES.includes(HOUND), 'his wrists and heels are his own');
  for (const k of ['jaw', 'lids', 'earL', 'earR', 'collarL', 'collarR', 'toesL', 'toesR', 'wall', 'skirts']) assert.ok(meshes(a.parts[k]).length, k);
  assert.equal(a.parts[TAIL].length, 4);
  assert.equal(a.parts.links.length, 12);
  const [one, two] = [meshes(a.root), meshes(b.root)];
  assert.ok(one.filter((m, i) => m.geometry !== two[i].geometry).length <= 4, 'the carving is shared');
  assert.ok(one.some((m) => m.material === a.fire) && a.fire !== b.fire, 'each has the light in his own eyes');
  const m = hound('idle');
  run(m, 0.6);
  const tall = box(m.model.parts.earL).max.y;
  assert.ok(tall > 5.6 && tall < 7.4, `${tall} m to the tips of his ears`);
  const wall = at(m, m.model.parts.wall);
  assert.ok(wall.z < -1 && box(m.model.parts.wall).min.y > -0.03, 'the stone lies behind him');
});

test('he hunts on all fours, and no foot of the four slides while it is down', () => {
  const m = hound('chase');
  run(m, 3, { speed: SK && GREAT_BOSSES[HOUND].speed });
  assert.ok(at(m, m.model.parts.body, 0, 14, 0).y < 3.6, 'his shoulders are down');
  const feet = { handR: [0, -7.3, 0], handL: [0, -7.3, 0], toesR: [0, 0, 0], toesL: [0, 0, 0] };
  const was = {};
  const T = Object.fromEntries(Object.keys(feet).map((k) => [k, { down: 0, slid: 0, up: 0, low: 9 }]));
  let frames = 0;
  run(m, 2.4, { speed: GREAT_BOSSES[HOUND].speed, seen: () => {
    frames++;
    for (const [k, p] of Object.entries(feet)) {
      const o = m.model.parts[k];
      const y = box(o).min.y;
      const v = at(m, o, ...p).add(m.obj.position);
      T[k].low = Math.min(T[k].low, y);
      T[k].up = Math.max(T[k].up, y);
      if (y < 0.07 && was[k]?.y < 0.07) { T[k].down++; T[k].slid += Math.hypot(v.x - was[k].v.x, v.z - was[k].v.z); }
      was[k] = { y, v };
    }
  } });
  for (const [k, q] of Object.entries(T)) {
    assert.ok(q.down > frames * 0.36, `${k} is down for ${q.down} of ${frames}`);
    assert.ok(q.slid / q.down < 0.012, `${k} slides ${q.slid} m in ${q.down} frames`);
    assert.ok(q.up > 0.25 && q.low > -0.1, `${k} goes from ${q.low} to ${q.up} m`);
  }
  run(m, 1.6);
  assert.ok(at(m, m.model.parts.body, 0, 14, 0).y > 3.6, 'and he stands up again when he has got there');
});

test('his knees never jump, however far ahead his feet go', () => {
  const m = hound('chase');
  run(m, 2, { speed: 4.2 });
  let was = null;
  let most = 0;
  run(m, 2.5, { speed: 4.2, seen: () => {
    const v = ['kneeL', 'kneeR'].map((k) => at(m, m.model.parts[k]));
    if (was) v.forEach((q, i) => { most = Math.max(most, q.distanceTo(was[i])); });
    was = v;
  } });
  // (One that turned inside out went a metre and more.)
  assert.ok(most < 0.4, `${most} m in one frame`);
});

test('the chain keeps its length and lies on the floor, whatever he is doing', () => {
  const seen = (m, name) => {
    for (const o of chained(m)) assert.ok(o.scale.y > 0.25 && o.scale.y < 1.12, `${name}: a link ${o.scale.y} as long as it is`);
    for (const o of [...chained(m), m.model.parts.wall]) assert.ok(box(o).min.y > -0.05, `${name}: ${box(o).min.y} m`);
  };
  for (const [state, speed] of [['idle', 0], ['wander', 1.1], ['chase', 4.2]]) { const m = hound(state); let n = 0; run(m, 3, { speed, seen: () => n++ % 5 === 0 && seen(m, state) }); }
  for (const name of Object.keys(SK)) { let n = 0; attack(name, (m, s) => s < SK[name].strike && n++ % 5 === 0 && seen(m, name)); }
});

test('rending, both hands go up over his head, cross before him, and come apart', () => {
  const T = { high: 9, cross: 9, far: 0, wide: 0 };
  attack('rend', (m, s) => {
    const [r, l] = [pads(m, 'R'), pads(m, 'L')];
    if (s > -0.3 && s < -0.16) T.high = Math.min(T.high, Math.min(r.y, l.y) - at(m, m.model.parts.head).y);
    if (s > 0 && s < 0.2) { T.cross = Math.min(T.cross, r.x - l.x); T.far = Math.max(T.far, Math.min(r.z, l.z)); }
    if (s > 0.25 && s < 0.5) T.wide = Math.max(T.wide, r.x - l.x);
  });
  assert.ok(T.high > 0.8, `${T.high} m over his head`);
  assert.ok(T.cross < -1 && T.far > 2.6, `past each other by ${-T.cross} m, ${T.far} m before him`);
  assert.ok(T.wide > 5.4, `and ${T.wide} m apart`);
});

test('he leaps to the ring, lands on both fists, and the stone comes over after him', () => {
  const T = { up: 0, stone: 0, before: false };
  attack('moonleap', (m, s) => {
    const wall = at(m, m.model.parts.wall);
    if (s < 0) T.up = Math.max(T.up, Math.min(box(m.model.parts.footL).min.y, box(m.model.parts.footR).min.y));
    if (s > -0.2 && s < 0.1) T.stone = Math.max(T.stone, wall.y);
    if (s > 0.06 && s < 0.1) for (const k of 'RL') {
      const v = pads(m, k);
      assert.ok(v.y < 0.6 && Math.abs(v.z - SK.moonleap.off) < 2.4, `${k}: ${v.toArray()}`);
    }
    if (s > 0.12 && s < 0.4 && wall.y < 0.7 && wall.z > nose(m).z - 2) T.before = true;
  });
  assert.ok(T.up > 2, `${T.up} m off the floor`);
  assert.ok(T.stone > 3.4 && T.before, JSON.stringify(T));
});

test('he rakes the floor with a hind foot, and then goes with all four off it at once', () => {
  let raked = 0;
  let flown = 0;
  const m0 = attack('kennelrush', (m, s) => {
    const p = m.model.parts;
    const [r, l] = [box(p.toesR).min.y, box(p.toesL).min.y];
    if (s > -0.8 && s < -0.2) {
      raked = Math.max(raked, Math.abs(r - l));
      for (const k of 'RL') assert.ok(pads(m, k).y < 0.6, 'his forefeet are down');
    }
    if (s > 0.02 && s < 0.42) flown = Math.max(flown, Math.min(r, l, pads(m, 'R').y - 0.3, pads(m, 'L').y - 0.3));
  });
  assert.ok(raked > 0.3, `${raked} m`);
  assert.ok(flown > 0.1, `${flown} m`);
  assert.ok(m0.model.walk.legs.every((L) => L.held < 0.01));
});

test('for the howl his nose goes up and his jaw opens', () => {
  attack('packhowl', (m, s) => {
    if (s < -0.5 || s > 0.7) return;
    const up = nose(m).sub(at(m, m.model.parts.head)).normalize();
    if (s < -0.4) assert.ok(up.y < 0, `${up.y}`);
    if (s > 0.1) assert.ok(up.y > 0.6 && m.model.parts.jaw.rotation.x > 0.3, `${up.y}, ${m.model.parts.jaw.rotation.x}`);
  });
});

test('in his frenzy he goes twice round, with the stone out at the end of the chain', () => {
  let turned = 0;
  let was = null;
  let near = 99;
  attack('frenzy', (m, s) => {
    if (s < -0.2 || s > SK.frenzy.strike) return;
    const d = V(0, 0, 1).transformDirection(m.model.parts.hip.matrixWorld);
    const a = Math.atan2(d.x, d.z);
    if (was != null) turned += Math.atan2(Math.sin(a - was), Math.cos(a - was));
    was = a;
    if (s > 0.14 && s < 0.5) { const v = at(m, m.model.parts.wall); near = Math.min(near, Math.hypot(v.x, v.z)); }
  });
  assert.ok(Math.abs(Math.abs(turned) - Math.PI * 4) < 0.5, `${turned} rad`);
  assert.ok(near > 4.4 && near < SK.frenzy.r, `${near} m out`);
});

test('at half his health the chain parts: the stone stays where it lies, and then is gone; whoever comes later never sees it', () => {
  const m = hound('chase');
  run(m, 1.2, { speed: 4.2 });
  assert.equal(chained(m).length, 12);
  m.hp = m.maxHp * 0.45;
  run(m, 0.1, { speed: 4.2 });
  const { wall } = m.model.parts;
  const lay = wall.getWorldPosition(V());
  run(m, 1.5, { speed: 4.2 });
  assert.ok(wall.visible && wall.getWorldPosition(V()).distanceTo(lay) < 0.1 && m.z - lay.z > 6, 'he has gone on without it');
  run(m, 2.4);
  assert.ok(!wall.visible);
  assert.equal(chained(m).length, 5, 'and has a little of it at his neck');
  const late = hound('chase', { hp: 0.4 });
  run(late, 0.1);
  assert.ok(!late.model.parts.wall.visible);
});

test('left alone he sits and scratches under his collar, noses along the floor, shakes himself, and hears somebody whistle', () => {
  const T = { near: 9, low: 9, scent: [9, -9], shook: 0, swung: [9, -9], tilt: [9, -9] };
  const phase = (m, every) => (m.t % every) / every;
  let m = hound('idle');
  let every = until(m, 0);
  run(m, every, { seen: () => {
    const u = phase(m, every);
    if (u < 0.42 || u > 0.66) return;
    T.low = Math.min(T.low, box(m.model.parts.hip).min.y);
    T.near = Math.min(T.near, at(m, m.model.parts.toesR).distanceTo(at(m, m.model.parts.body, 8, 17, 4)));
  } });
  assert.ok(T.low < 0.6, `he sits ${T.low} m off the floor`);
  assert.ok(T.near < 0.7, `his toes are ${T.near} m from the collar`);
  m = hound('idle');
  every = until(m, 1);
  run(m, every, { seen: () => {
    const u = phase(m, every);
    if (u < 0.4 || u > 0.66) return;
    const v = nose(m);
    assert.ok(v.y < 1.3, `${v.y} m`);
    T.scent = [Math.min(T.scent[0], v.x), Math.max(T.scent[1], v.x)];
  } });
  assert.ok(T.scent[1] - T.scent[0] > 1.4, `${T.scent}`);
  m = hound('idle');
  every = until(m, 2);
  let was = 0;
  run(m, every, { seen: () => {
    const z = m.model.parts.head.rotation.z;
    if (phase(m, every) > 0.4 && phase(m, every) < 0.56) { if (z * was < 0) T.shook++; T.swung = [Math.min(T.swung[0], z), Math.max(T.swung[1], z)]; }
    was = z;
  } });
  assert.ok(T.shook >= 8 && T.swung[1] - T.swung[0] > 0.9, JSON.stringify(T));
  m = hound('idle');
  every = until(m, 3);
  run(m, every, { seen: () => { const z = m.model.parts.head.rotation.z; T.tilt = [Math.min(T.tilt[0], z), Math.max(T.tilt[1], z)]; } });
  assert.ok(T.tilt[0] < -0.25 && T.tilt[1] > 0.25, `${T.tilt}`);
});

test('in the end he turns round once, lies down with his head on his paws, and the collar is taken off him', () => {
  const m = hound('chase');
  // (The dead are laid no lower than the sea, and this field is.)
  const low = (o) => box(o).min.y - m.y;
  run(m, 1);
  let turned = 0;
  let was = 0;
  let thumps = [9, -9];
  Object.assign(m, { dead: true, deadT: 0, deadFlags: {}, deadSide: 1, hvy: 0, loot: [], keepBody: true });
  let u = 0;
  run(m, GRIM_DONE.gone, { seen: () => {
    u += DT;
    const a = m.model.root.rotation.y;
    turned += Math.atan2(Math.sin(a - was), Math.cos(a - was));
    was = a;
    if (u > GRIM_DONE.hears[1] && u < GRIM_DONE.hears[2]) { const x = m.model.parts.tail[0].rotation.x; thumps = [Math.min(thumps[0], x), Math.max(thumps[1], x)]; }
    if (u > GRIM_DONE.drops) for (const o of ['handL', 'handR', 'toesL', 'toesR', 'jaw', 'body']) assert.ok(low(m.model.parts[o]) > -0.17, `${o} at ${u}: ${low(m.model.parts[o])} m`);
  } });
  const p = m.model.parts;
  assert.ok(Math.abs(Math.abs(turned) - Math.PI * 2) < 0.1, `${turned} rad`);
  assert.ok(thumps[1] - thumps[0] > 0.2, `${thumps}`);
  assert.ok(low(p.hip) < 0.2 && low(p.jaw) < 0.6, `${low(p.hip)}, ${low(p.jaw)} m`);
  assert.ok(Math.abs(p.lids.rotation.x) < 0.05, 'his eyes are shut');
  const b = box(p.collarL).union(box(p.collarR));
  assert.ok(b.max.y - m.y < 0.7 && b.min.y - m.y > -0.05 && b.max.x < -0.9, `the collar lies ${JSON.stringify(b)}`);
  assert.ok(p.links[0].scale.y < 1.12 && LINK * U * SCALE < 0.5);
});
