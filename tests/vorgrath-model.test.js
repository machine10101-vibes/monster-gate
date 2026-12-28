import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import * as THREE from 'three';
import { GREAT_BOSSES } from '../src/data/greatBosses.js';
import { glance } from '../src/entities/beastMoves.js';
import { JOINT_TYPES } from '../src/entities/limbJoints.js';
import { Monster, MONSTER_BUILDERS } from '../src/entities/monsters.js';
import { CHIPS, DROPS, SPOUTS, VORG_DONE, VORGRATH_KIND } from '../src/entities/vorgrath.js';
import { EYES, NEST, SPOUT, VORG_U as U, WING } from '../src/entities/vorgrathForm.js';

const VORGRATH = 'vorgrath';
const { skills: SK, scale: SCALE, speed: SPEED } = GREAT_BOSSES[VORGRATH];
const DT = 1 / 60;
// He keeps World 1's time: here it runs with the frames.
const realNow = Date.now;
let clock = 1e9;
Date.now = () => clock;
after(() => { Date.now = realNow; });
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const quiet = () => new Proxy({}, { get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : () => ({ mesh: new THREE.Object3D() })) });
/** Vorgrath as World 1 drives him, with nothing round him but flat ground and a hunter. */
function gargoyle(state = 'chase', { hp = 1, id = 'm1' } = {}) {
  const m = new Monster({
    scene: new THREE.Scene(), monsters: [], fx: quiet(), vfx: quiet(), audio: quiet(), hud: quiet(), time: 0,
    shake() {}, punch() {}, slowmo() {}, spawnProjectile() {}, screenOf: () => [0, 0, false],
    world: { heightAt: () => 0, isWater: () => false, resolve: () => false, playable: () => true, clampToZone: (x, z) => [x, z], realm: 'over', canStep: () => true },
    player: { pos: { x: 0, y: 0, z: 9 }, dead: false },
  }, VORGRATH, 0, 0);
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
  const m = gargoyle('chase', how);
  run(m, 0.7);
  let s = -SK[name].wind;
  for (const [state, secs] of [[`${name}wind`, SK[name].wind], [name, SK[name].strike], ['recover', 0.55], ['chase', 1.2]]) {
    m.stateN++;
    m.applyServerAnimState(state);
    // (World 1 has a leap carry him over while the blow of it lasts.)
    run(m, secs, { speed: state === name && SK[name].lunge ? SK[name].lunge / secs : 0, seen: () => seen(m, (s += DT)) });
  }
  return m;
}
/** Runs him on to the first stretch in which the habit `n` is what he does, by the dice every screen throws. */
function until(m, n) {
  const { every } = VORGRATH_KIND.beat;
  let from = every;
  while (Math.floor(glance(m, from + 0.1, every).what * 0.999 * (VORGRATH_KIND.habits.length + 1)) !== n) from += every;
  run(m, from - m.t);
  return every;
}
const meshes = (root) => { const out = []; root.traverse((o) => o.isMesh && out.push(o)); return out; };
const shown = (o) => { for (let g = o; g; g = g.parent) if (!g.visible) return false; return true; };
const box = (o) => new THREE.Box3().setFromObject(o, true);
/** What is drawn on this part itself, and nothing that hangs from it. */
const own = (o) => { const b = new THREE.Box3(); for (const c of o.children) if (c.isMesh && !c.isInstancedMesh) b.expandByObject(c, true); return b; };
/** The point (x, y, z) of `o`, in its own units, from where he stands. */
const at = (m, o, x = 0, y = 0, z = 0) => o.localToWorld(V(x, y, z).multiplyScalar(U)).sub(m.obj.position);
const tip = (m, i = 0) => at(m, m.model.parts.quills[i], WING.long[i], 0, 0);
const face = (m) => V(0, 0, 1).transformDirection(m.model.parts.head.matrixWorld);
/** Where all of those there are to be seen of `many` are, and how big. */
const each = (many) => {
  const [out, q, e] = [[], new THREE.Matrix4(), V()];
  if (!shown(many)) return out;
  for (let i = 0; i < many.count; i++) { many.getMatrixAt(i, q); const v = V().setFromMatrixPosition(q); const size = e.setFromMatrixColumn(q, 0).length(); if (size > 0.1) out.push({ v: many.localToWorld(v), size }); }
  return out;
};
/** The lowest of him that is drawn, and which part it is. */
const lowest = (m) => {
  let [y, name] = [9, ''];
  for (const o of meshes(m.model.root)) { if (o.isInstancedMesh || !shown(o)) continue; const n = box(o).min.y - m.y; if (n < y) [y, name] = [n, o.parent.name]; }
  return [y, name];
};

test('Vorgrath is a gargoyle: coursed stone, a pale face, a wing and a half, and somebody living on him', () => {
  const [a, b] = [MONSTER_BUILDERS[VORGRATH](), MONSTER_BUILDERS[VORGRATH]()];
  const n = meshes(a.root).filter((o) => !o.isInstancedMesh).reduce((t, m) => t + m.geometry.index.count / 3, 0);
  assert.ok(n > 60000 && n < 90000, `${n} triangles`);
  assert.ok(!JOINT_TYPES.includes(VORGRATH), 'his wrists and heels are his own');
  for (const k of ['face', 'jaw', 'wing', 'stump', 'nest', 'robin', 'flapL', 'flapR', 'wakes', 'toesL', 'toesR']) assert.ok(meshes(a.parts[k]).length, k);
  assert.deepEqual([a.parts.quills.length, a.parts.panes.length, a.parts.tail.length], [3, 3, 4]);
  assert.ok(!a.parts.wakes.visible, 'he is whole to begin with');
  const [one, two] = [meshes(a.root), meshes(b.root)];
  assert.ok(one.filter((m, i) => m.geometry !== two[i].geometry).length <= 4, 'the carving is shared');
  assert.ok(one.some((m) => m.material === a.fire) && a.fire !== b.fire, 'each has the light in his own eyes');
  const wounded = gargoyle('chase', { hp: 0.4 });
  run(wounded, 0.1);
  assert.ok(wounded.model.parts.wakes.visible, 'and cracks when he has had half of what he can take');
});

test('left alone he is on his perch: both hands down flat between his feet, his knees up beside him, and his face up', () => {
  const m = gargoyle('idle');
  run(m, 3);
  const { parts: p } = m.model;
  for (const k of ['handR', 'handL', 'toesR', 'toesL']) { const y = box(p[k]).min.y; assert.ok(y > -0.03 && y < 0.16, `${k} is ${y} m off the floor`); }
  assert.ok(Math.abs(at(m, p.handR, 0, -8, 0).x) < at(m, p.toesR).x && Math.abs(at(m, p.handL, 0, -8, 0).x) < -at(m, p.toesL).x);
  assert.ok(at(m, p.kneeR).y > 0.4 * SCALE * 0.6 && at(m, p.kneeR).z > at(m, p.hip).z + 0.6, `${at(m, p.kneeR).toArray()}`);
  assert.ok(face(m).y > -0.3, 'he looks out, and not down');
  const sits = at(m, p.head, 0, 8, 0).y;
  m.applyServerAnimState('chase');
  run(m, 1.4, { speed: SPEED });
  assert.ok(at(m, p.head, 0, 8, 0).y > sits + 1, `he gets up by ${at(m, p.head, 0, 8, 0).y - sits} m`);
  assert.ok(p.head.getWorldPosition(V()).y < 6.5);
});

test('stonefall: up on the one wing, folded, and down on all he has where the mark lies; the robin is out of it', () => {
  const T = { up: 0, wing: [9, -9], bird: 9, bits: 0, apart: 0 };
  let ends = null;
  attack('stonefall', (m, s) => {
    const { parts: p } = m.model;
    const low = Math.min(box(p.toesR).min.y, box(p.toesL).min.y);
    T.up = Math.max(T.up, low);
    if (s < -0.4) { const y = tip(m).y - at(m, p.wing).y; T.wing = [Math.min(T.wing[0], y), Math.max(T.wing[1], y)]; }
    if (s > -0.3 && s < 0.3) T.bird = Math.min(T.bird, p.robin.getWorldPosition(V()).distanceTo(p.nest.getWorldPosition(V())));
    if (s > 0.05 && s < 0.6) {
      for (const k of ['handR', 'handL', 'toesR', 'toesL']) assert.ok(box(p[k]).min.y < 0.22, `${k} is down at ${s}: ${box(p[k]).min.y}`);
      const z = p.hip.getWorldPosition(V()).z;
      ends ??= z;
      // World 1 moves him under it: where he has come down he stays.
      assert.ok(Math.abs(z - ends) < 0.4, `${z} and ${ends}`);
      T.bits = Math.max(T.bits, each(m.model.chips).length);
    }
  });
  assert.ok(Math.abs(ends - SK.stonefall.lunge) < 0.6, `${ends}`);
  assert.ok(T.up > 4.5, `${T.up} m off the floor`);
  assert.ok(T.wing[1] > 3 && T.wing[0] < -0.5, `one beat of it, from ${T.wing[1]} to ${T.wing[0]} m`);
  assert.ok(T.bird > 1, `it is ${T.bird} m off`);
  assert.ok(T.bits > CHIPS * 0.8);
});

test('wing buffet: it goes back behind him, and then all the way across before him', () => {
  const T = { back: 9, front: -9, side: [9, -9] };
  attack('wingbuffet', (m, s) => {
    const v = tip(m);
    if (s < -0.1) T.back = Math.min(T.back, v.z);
    if (s > -0.2 && s < 0.4) { T.front = Math.max(T.front, v.z); T.side = [Math.min(T.side[0], v.x), Math.max(T.side[1], v.x)]; }
  });
  assert.ok(T.back < -4 && T.front > 5.4, `from ${T.back} to ${T.front} m`);
  assert.ok(T.side[1] > 5 && T.side[0] < 0, `${T.side}`);
});

test('rainspout: three streams of it out of his mouth, along the floor where the marks lie and as far', () => {
  const far = [0, 0, 0];
  let begins = 9;
  let most = 0;
  attack('rainspout', (m, s) => {
    const all = each(m.model.drops);
    if (s > 0.9 || s < -0.2) return assert.equal(all.length, 0);
    most = Math.max(most, all.length);
    if (s > 0.2 && s < 0.5) {
      const mouth = m.model.parts.head.localToWorld(V(...SPOUT).multiplyScalar(U));
      begins = Math.min(begins, ...all.map(({ v }) => v.distanceTo(mouth)));
      for (const { v } of all) {
        const l = Math.hypot(v.x, v.z);
        assert.ok(v.y > 0, `${v.y}`);
        if (l < SPOUTS.lands * SCALE + 0.6) continue;
        const a = Math.atan2(v.x, v.z);
        const off = [-1, 0, 1].map((n) => Math.abs(Math.sin(a - n * SK.rainspout.spread) * l));
        const lane = off.indexOf(Math.min(...off)) - 1;
        assert.ok(off[lane + 1] < SK.rainspout.w / 2, `none of it is off the marks: ${off}`);
        far[lane + 1] = Math.max(far[lane + 1], l);
      }
    }
  });
  assert.ok(begins < 0.9, `${begins} m from his mouth`);
  for (const l of far) assert.ok(l > SK.rainspout.l - 1.6 && l < SK.rainspout.l + 0.8, `${far}`);
  assert.ok(most > DROPS * 0.7, `${most}`);
});

test('shatterstep: his foot comes up and down, and the floor jumps from there outwards, and not under him', () => {
  let knee = 0;
  const first = { near: 9, far: 9 };
  const mid = (SK.shatterstep.r0 + SK.shatterstep.r) / 2;
  attack('shatterstep', (m, s) => {
    const { parts: p } = m.model;
    if (s < 0) knee = Math.max(knee, box(p.toesR).min.y);
    else if (s < 0.5) assert.ok(box(p.toesR).min.y < 0.2);
    for (const { v, size } of each(m.model.chips)) {
      const l = Math.hypot(v.x, v.z);
      assert.ok(l > SK.shatterstep.r0 - 0.3 && l < SK.shatterstep.r + 0.4, `${l} m out`);
      if (size > 0.3 && v.y > 0.6) { const k = l < mid ? 'near' : 'far'; first[k] = Math.min(first[k], s); }
    }
  });
  assert.ok(knee > 1.5, `his foot comes ${knee} m up`);
  assert.ok(first.near > 0 && first.near < 0.2 && first.far > first.near + 0.05 && first.far < 0.6, JSON.stringify(first));
});

test('gravel hail: his hands go under it and up over his head, and it with them; and it is down as the blow is', () => {
  const T = { low: 9, high: 0, hangs: 0, down: 9 };
  attack('gravelhail', (m, s) => {
    const { parts: p } = m.model;
    const hand = Math.min(at(m, p.handR, 0, -8, 0).y, at(m, p.handL, 0, -8, 0).y);
    if (s < -0.7) T.low = Math.min(T.low, hand);
    if (s > -0.4 && s < -0.17) T.high = Math.max(T.high, hand - at(m, p.head).y);
    const all = each(m.model.chips);
    if (s > -0.2 && s < -0.15) T.hangs = Math.max(T.hangs, all.filter(({ v }) => v.y > 4).length);
    if (s > 0.36 && s < 0.4) T.down = Math.max(0, ...all.map(({ v }) => v.y));
  });
  assert.ok(T.low < 1.2 && T.high > 0.8, JSON.stringify(T));
  assert.ok(T.hangs > CHIPS * 0.8 && T.down < 0.6, JSON.stringify(T));
});

test('no part of him goes through the floor, whatever he does', () => {
  const check = (m, what) => { const [y, name] = lowest(m); assert.ok(y > -0.11, `${what}: ${name} ${y}`); };
  for (const name of Object.keys(SK)) { let n = 0; attack(name, (m, s) => n++ % 4 === 0 && check(m, `${name} ${s}`)); }
  for (const [state, speed, secs] of [['idle', 0, 60], ['wander', 1.2, 3], ['chase', SPEED, 3]]) { const m = gargoyle(state); let n = 0; run(m, secs, { speed, seen: () => n++ % (secs > 9 ? 15 : 4) === 0 && check(m, `${state} ${m.t}`) }); }
});

test('left alone: the robin comes to his hand; he wipes his eyes; he stands and tries his wings; he lets go what he had in his mouth', () => {
  const phase = (m, every) => (m.t % every) / every;
  const home = (m) => m.model.parts.nest.getWorldPosition(V()).distanceTo(m.model.parts.robin.getWorldPosition(V()));
  let m = gargoyle('idle');
  run(m, 0.5);
  assert.ok(home(m) < 0.4, 'it is in');
  let every = until(m, 0);
  let sat = 0;
  run(m, every, { seen: () => {
    const { parts: p } = m.model;
    const u = phase(m, every);
    if (u > 0.46 && u < 0.6) { sat++; const v = p.robin.getWorldPosition(V()).sub(p.handR.localToWorld(V(0, -6.4 * U, 0))); assert.ok(v.length() < 0.5 && v.y > 0, `${v.toArray()}`); }
    if (u > 0.76) assert.ok(home(m) < 0.4, `${home(m)}`);
  } });
  assert.ok(sat > 30);
  m = gargoyle('idle');
  every = until(m, 1);
  const wiped = [9, -9];
  run(m, every, { seen: () => {
    const u = phase(m, every);
    if (u < 0.33 || u > 0.51) return;
    // From the one of them to the other.
    const v = m.model.parts.head.worldToLocal(m.model.parts.handR.localToWorld(V(0, -4 * U, 0))).divideScalar(U);
    assert.ok(v.y > 1 && v.y < 13 && v.z > 4 && v.z < 15, `${v.toArray()}`);
    wiped[0] = Math.min(wiped[0], v.x); wiped[1] = Math.max(wiped[1], v.x);
  } });
  assert.ok(wiped[1] - wiped[0] > EYES[0] * 2.5, `${wiped}`);
  m = gargoyle('idle');
  every = until(m, 2);
  const T = { tall: 0, wide: 0, looks: [9, -9] };
  run(m, every, { seen: () => {
    const { parts: p } = m.model;
    T.tall = Math.max(T.tall, at(m, p.head).y);
    T.wide = Math.max(T.wide, tip(m).y);
    const f = face(m);
    const a = Math.atan2(f.x, f.z);
    T.looks = [Math.min(T.looks[0], a), Math.max(T.looks[1], a)];
  } });
  assert.ok(T.tall > 4.2 && T.wide > 6, JSON.stringify(T));
  assert.ok(T.looks[0] < -0.6 && T.looks[1] > 0.3, `he looks at the one and then for the other: ${T.looks}`);
  m = gargoyle('idle');
  every = until(m, 3);
  let runs = 0;
  let reaches = 9;
  run(m, every, { seen: () => { const all = each(m.model.drops); if (all.length > 20) runs++; for (const { v } of all) { assert.ok(v.y > 0); reaches = Math.min(reaches, v.y); } } });
  assert.ok(runs > 60 && reaches < 0.6, `${runs} frames, down to ${reaches} m`);
});

test('in the end he sits down round the nest and stops crying; then there are only stones, and the robin comes back to it', () => {
  const m = gargoyle('chase');
  run(m, 1);
  Object.assign(m, { dead: true, deadT: 0, deadFlags: {}, deadSide: 1, hvy: 0, loot: [], keepBody: true });
  const { parts: p } = m.model;
  const lit = () => Math.max(m.model.fire.color.r, m.model.fire.color.g, m.model.fire.color.b);
  let u = 0;
  let n = 0;
  const T = { cries: 0, dry: 9, horn: 9, high: 0 };
  run(m, VORG_DONE.gone, { seen: () => {
    u += DT;
    if (u < 1) T.cries = Math.max(T.cries, lit());
    if (u > VORG_DONE.dries[1] + 0.05 && u < VORG_DONE.breaks - 0.05) {
      T.dry = Math.min(T.dry, lit());
      assert.ok(at(m, p.quills[0], WING.long[0], 0, 0).z > 1.5, 'the wing is round before him');
      if (u > VORG_DONE.comes[1]) T.horn = Math.min(T.horn, p.robin.getWorldPosition(V()).distanceTo(p.head.localToWorld(V(-12.6, 28, 4.2).multiplyScalar(U))));
    }
    if (u > VORG_DONE.breaks) T.high = Math.max(T.high, p.robin.getWorldPosition(V()).y - m.y);
    if (n++ % 6 === 0) { const [y, name] = lowest(m); assert.ok(y > -0.14, `${name} at ${u}: ${y}`); }
  } });
  assert.ok(T.dry < T.cries * 0.2, `the light goes out of his eyes: ${T.cries} to ${T.dry}`);
  assert.ok(T.horn < 0.4 && T.high > 5, JSON.stringify(T));
  for (const k of ['head', 'body', 'wing', 'armR', 'legL', 'nest']) { const b = box(p[k]); assert.ok(b.min.y - m.y < 0.2, `${k} is on the floor: ${b.min.y - m.y}`); }
  assert.ok(V(0, 1, 0).transformDirection(p.head.matrixWorld).y > 0.9 && face(m).z > 0.7, 'his face is to be seen');
  assert.ok(p.robin.getWorldPosition(V()).distanceTo(p.nest.getWorldPosition(V())) < 0.5, 'it is home');
  assert.ok(Math.abs(NEST[0]) > 8);
});
