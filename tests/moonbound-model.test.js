import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { GRAND_KITS } from '../src/data/grandBosses.js';
import { CALL, DONE, GNAW, LUPHARR_KIND, PROUD, TRAIL, reaches } from '../src/entities/grand/lupharr.js';
import { CLAW, HORN, LINK, LUPHARR_U as U, STAPLE } from '../src/entities/grand/lupharrForm.js';
import { JOINT_TYPES } from '../src/entities/limbJoints.js';
import { MONSTER_BUILDERS } from '../src/entities/monsters.js';
import { V, bossBody, box, bright, meshes, way } from './support/bossBody.js';

/** Lupharr, the Moonbound's body (src/entities/grand/lupharrForm.js) and how he goes about it (src/entities/grand/lupharr.js). */
const TYPE = 'moonbound';
const { skills: SK } = GRAND_KITS[TYPE].kit;
const { boss, run, attack, habit, dies, at, low } = bossBody(TYPE, SK, U, LUPHARR_KIND);
const parts = (m) => m.model.parts;
const paces = [[0, 0], [1.4, 0], [4.2, 0], [0, 1.6]];
const paw = (m, k) => at(m, parts(m)[`hand${k}`], 0, -CLAW, 0);
const nose = (m) => at(m, parts(m).head, 0, 6, 15.4);
/** Where each link of his chain is, from the first to the last, and the size of a unit of him. */
function chain(m) {
  const [o] = parts(m).links;
  const [M, out] = [new THREE.Matrix4(), []];
  for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, M); if (M.getMaxScaleOnAxis() > 0.5) { M.premultiply(o.matrixWorld); out.push([V().setFromMatrixPosition(M), V(0, -LINK * U, 0).applyMatrix4(M)]); } }
  return { links: out, unit: U * M.copy(o.matrixWorld).getMaxScaleOnAxis() };
}
/** What an attack has in the hall: its name, and where. */
const things = (m, name) => [...(m.stage?.things || [])].filter(([k, t]) => k.startsWith(name) && t.o.visible).map(([k, { o }]) => { assert.ok(o.matrixWorld.elements.every(Number.isFinite), k); return o.position.clone().sub(m.obj.position); });
/** All that he can be about but dying: `see(m, what, attack, s)`. */
function always(see) {
  for (const [speed, spin] of paces) for (const state of ['idle', 'chase']) run(boss(state), 2.5, { speed, spin, seen: (m, t) => see(m, `${state} at ${speed}, ${spin}: ${t.toFixed(2)}`) });
  for (const name in SK) attack(name, (m, s) => see(m, `${name} at ${s.toFixed(2)}`, name, s), { lunge: SK[name].lunge ? reaches(boss('chase')) : 0 });
  for (let n = 0; n < 4; n++) habit(boss('idle'), n, (m, u) => see(m, `habit ${n} at ${u.toFixed(2)}`, null, u));
}

test('he is a wolf as tall as a house, in what is left of a red coat, with a horn on his hip and a chain on his arm', () => {
  const model = MONSTER_BUILDERS[TYPE]();
  const { root, parts: p } = model;
  root.updateMatrixWorld(true);
  assert.ok(!JOINT_TYPES.includes(TYPE), 'he has his own limbs');
  assert.ok(meshes(root).length < 60, `${meshes(root).length} meshes`);
  for (const k of ['jaw', 'lids', 'earL', 'earR', 'clawsL', 'clawsR', 'skirts', 'huntHorn', 'cuff', 'links', 'window']) assert.ok(p[k], k);
  assert.equal(p.tail.length, 4);
  assert.ok(box(p.head).max.y > 2.1, `${box(p.head).max.y.toFixed(2)} m to his ears, before he is made as big as he is`);
  assert.ok(box(p.jaw).max.z > 0.5, `a muzzle on him, ${box(p.jaw).max.z.toFixed(2)} m out`);
  assert.ok(box(p.huntHorn).getCenter(V()).x < -0.1, `the horn is on his left: ${box(p.huntHorn).getCenter(V()).x.toFixed(2)}`);
  assert.ok(!p.sleeper.visible && !p.fetter.visible && !p.window.visible, 'and there is nobody else there');
  for (const o of meshes(root)) assert.ok(!o.geometry.attributes.position.array.some(Number.isNaN), 'whole');
});

test('nothing of him goes through the floor, nor does what is on his arm; and the chain is one chain, from his wrist to the other cuff', () => {
  const [floor, apart] = [[9], [0]];
  let i = 0;
  always((m, what) => {
    const p = parts(m);
    const { links, unit } = chain(m);
    const least = (v, of) => { if (v < floor[0]) floor.splice(0, 2, v, `${of} ${what}`); };
    links.forEach(([a, b], j) => {
      least(Math.min(a.y, b.y), 'the chain,');
      const next = links[j + 1]?.[0] ?? p.cuff.getWorldPosition(V());
      const d = b.distanceTo(next) / unit;
      if (d > apart[0]) apart.splice(0, 2, d, `link ${j} ${what}`);
    });
    const from = links[0][0].distanceTo(p.elbowR.localToWorld(V(...STAPLE).multiplyScalar(U))) / unit;
    assert.ok(from < LINK * 1.05, `${from.toFixed(1)} units from his wrist ${what}`);
    if (i++ % 5) return;
    for (const k of ['handL', 'handR', 'cuff', 'huntHorn', 'kneeL', 'kneeR', 'skirts']) least(low(m, p[k]), k);
  });
  assert.ok(floor[0] > -0.07, `in the floor: ${floor}`);
  assert.ok(apart[0] < 1.6, `it has come apart: ${apart}`);
});

test('his hands go neither through his head nor through his chest', () => {
  const worst = { head: [9], trunk: [9] };
  always((m, what) => {
    const p = parts(m);
    for (const k of ['L', 'R']) for (const y of [0, -4]) {
      const v = p[`hand${k}`].localToWorld(V(0, y * U, 0));
      const from = (g) => g.worldToLocal(v.clone()).divideScalar(U);
      const [h, q] = [from(p.head), from(p.body)];
      const say = `${what} ${k}${y}`;
      const d = { head: Math.hypot(h.x / 3.9, (h.y - 7) / 4, (h.z - 1.4) / 4.6), trunk: q.y < 0 || q.y > 16 ? 9 : Math.hypot(q.x / 7, q.z / 6) };
      for (const j in d) if (d[j] < worst[j][0]) worst[j] = [d[j], say];
    }
  });
  assert.ok(worst.head[0] > 0.98, `in his head: ${worst.head}`);
  assert.ok(worst.trunk[0] > 0.9, `in his chest: ${worst.trunk}`);
});

test('he rakes across with the one hand and back with the other, and there is light in what that leaves', () => {
  const [seen, n] = [{}, {}];
  attack('rake', (m, s) => { const k = s.toFixed(2); seen[k] = { R: paw(m, 'R'), L: paw(m, 'L') }; n[k] = things(m, 'gash').length; });
  assert.ok(seen['-0.20'].R.y > 4.4 && seen['-0.20'].R.x > 1, `up: ${seen['-0.20'].R.toArray().map((v) => v.toFixed(1))}`);
  assert.ok(seen['0.03'].R.x < 0 && seen['0.03'].R.y < 2.6 && seen['0.03'].R.z > 1.4, `across: ${seen['0.03'].R.toArray().map((v) => v.toFixed(1))}`);
  assert.ok(seen['0.03'].L.y > 3.4 && seen['0.25'].L.x > 0 && seen['0.25'].L.y < 2.6, `and back: ${seen['0.25'].L.toArray().map((v) => v.toFixed(1))}`);
  assert.deepEqual([n['-0.05'], n['0.10'], n['0.30'], n['1.30']], [0, 1, 2, 0]);
});

test('he goes down on his hands, is in the air, and comes down on them where World 1 will have him; and is not taken back', () => {
  const end = reaches(boss('chase'));
  assert.ok(end > 6, `${end} m`);
  let [top, last] = [0, null];
  attack('moonleap', (m, s) => {
    const p = parts(m);
    const hip = at(m, p.hip).add(m.obj.position);
    const feet = Math.min(low(m, p.footL), low(m, p.footR));
    if (s > -0.62 && s < -0.46) for (const k of ['L', 'R']) assert.ok(low(m, p[`hand${k}`]) < 0.2, `on his hands at ${s.toFixed(2)}`);
    top = Math.max(top, feet);
    if (s > 0.06 && s < 0.4) for (const k of ['L', 'R']) assert.ok(low(m, p[`hand${k}`]) < 0.24, `and again at ${s.toFixed(2)}: ${low(m, p[`hand${k}`]).toFixed(2)}`);
    if (s > 0.06) assert.ok(feet < 0.3, `his feet are down at ${s.toFixed(2)}: ${feet.toFixed(2)}`);
    if (last && s > 0.06 && s < 1.2) assert.ok(Math.abs(hip.z - last.z) < 0.09, `he goes ${(hip.z - last.z).toFixed(2)} m in a frame at ${s.toFixed(2)}`);
    if (s > 0.1 && s < 0.4) assert.ok(Math.abs(hip.z - end) < 1.3, `he is at ${hip.z.toFixed(1)}`);
    last = hip;
  }, { lunge: end });
  assert.ok(top > 2.4, `${top.toFixed(1)} m up`);
});

test('he bows over it, and lets it out with his nose to the roof; and there is a moon over him while he does', () => {
  const [ups, bows] = [[], []];
  let after = 9;
  attack('howl', (m, s) => {
    const up = way(parts(m).head, 0, 0, 1).y;
    if (s > -0.6 && s < -0.3) bows.push(nose(m).y);
    if (s > 0.12 && s < 0.8) {
      ups.push(up);
      const [q] = things(m, 'moon');
      assert.ok(q && q.z < -1 && q.y > 5, `she is behind him, and over him: ${q?.toArray().map((v) => v.toFixed(1))}`);
      assert.ok(parts(m).window.visible, 'and there is light on the floor');
    }
    if (s > 1.4) after = Math.min(after, 1 - things(m, '').length);
  });
  assert.ok(Math.max(...bows) < 3.6, `his nose is ${Math.max(...bows).toFixed(2)} m up`);
  assert.ok(Math.min(...ups) > 0.75, `to the roof: ${Math.min(...ups).toFixed(2)}`);
  assert.equal(after, 1, 'and she has gone again');
});

test('in a frenzy it is his right, his left, his right, a step to each; and then his teeth meet', () => {
  const [seen, jaws, n] = [{}, {}, {}];
  attack('frenzy', (m, s) => { const k = s.toFixed(2); seen[k] = { R: paw(m, 'R'), L: paw(m, 'L'), z: at(m, parts(m).hip).z }; jaws[k] = parts(m).jaw.rotation.x; n[k] = things(m, 'gash').length; });
  assert.ok(seen['0.03'].R.y < 2.8 && seen['0.03'].L.y > 4, 'the right');
  assert.ok(seen['0.22'].L.y < 2.8 && seen['0.22'].R.y > 4, 'the left');
  assert.ok(seen['0.40'].R.y < 2.8 && seen['0.40'].L.y > 4, 'the right');
  assert.ok(seen['0.50'].z > seen['0.00'].z + 0.4, `he comes on ${(seen['0.50'].z - seen['0.00'].z).toFixed(2)} m`);
  assert.ok(jaws['0.50'] > 0.4 && jaws['0.65'] < 0.12, `his teeth: ${jaws['0.50'].toFixed(2)}, ${jaws['0.65'].toFixed(2)}`);
  assert.deepEqual([n['-0.05'], n['0.10'], n['0.25'], n['0.45'], n['1.60']], [0, 1, 2, 3, 0]);
});

test('the chain goes round over his head, and then all the way round him, out past where anybody is; and he is as he was', () => {
  const [round, high] = [[], []];
  let far = 0;
  let turned = 0;
  let last = null;
  attack('brokenchain', (m, s) => {
    const c = at(m, parts(m).cuff);
    const a = Math.atan2(c.x, c.z);
    if (s > -0.6 && s < -0.12) high.push(c.y);
    if (s >= -0.02 && s < 0.36) {
      if (last != null) turned += ((a - last + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
      last = a;
      far = Math.max(far, Math.hypot(c.x, c.z));
      round.push(c.y);
    }
    if (s > 1.2) assert.ok(way(parts(m).hip, 0, 0, 1).z > 0.9, `he faces as he did at ${s.toFixed(2)}`);
  });
  assert.ok(Math.min(...high) > 3, `over his head: ${Math.min(...high).toFixed(1)}`);
  assert.ok(Math.abs(turned) > Math.PI * 1.9, `round: ${turned.toFixed(1)}`);
  assert.ok(far > 7.4, `${far.toFixed(1)} m out`);
  assert.ok(Math.min(...round) > 0.2 && Math.max(...round) < 3, `and at the height of a man: ${Math.min(...round).toFixed(1)} to ${Math.max(...round).toFixed(1)}`);
});

test('left alone he reads a trail; blows a horn he has no mouth for; worries at the cuff; and does up his coat', () => {
  const [knee, hand, lips, near, tall] = [[], [], [], [], []];
  habit(boss('idle'), 0, (m, u) => {
    if (u < TRAIL.down[1] + 0.02 || u > TRAIL.sees[0]) return;
    knee.push(low(m, parts(m).kneeR));
    hand.push(low(m, parts(m).handL));
    assert.ok(nose(m).y < 2.6, `his nose is ${nose(m).y.toFixed(1)} m up`);
  });
  assert.ok(Math.max(...knee) < 0.5 && Math.max(...hand) < 0.2, `${Math.max(...knee).toFixed(2)}, ${Math.max(...hand).toFixed(2)}`);
  habit(boss('idle'), 1, (m, u) => {
    if (u < CALL.up[1] + 0.03 || u > CALL.blows[3]) return;
    const p = parts(m);
    lips.push(at(m, p.huntHorn, ...HORN.mouth).distanceTo(at(m, p.head, 0, 4.9, 16.9)));
    near.push(at(m, p.handL, 0, -4, 0).distanceTo(at(m, p.huntHorn, ...HORN.grip)));
  });
  assert.ok(Math.max(...lips) < 0.1, `it is ${Math.max(...lips).toFixed(2)} m from his mouth`);
  assert.ok(Math.max(...near) < 0.5, `and his hand is ${Math.max(...near).toFixed(2)} m from it`);
  const teeth = [];
  habit(boss('idle'), 2, (m, u) => { if (u > GNAW.bites[0] + 0.03 && u < GNAW.bites[1] - 0.03) teeth.push(at(m, parts(m).elbowR, 0, -12, 0).distanceTo(at(m, parts(m).head, 0, 4, 9.6))); });
  assert.ok(Math.max(...teeth) < 1.1, `the cuff is ${Math.max(...teeth).toFixed(2)} m from his teeth`);
  const was = nose(run(boss('idle'), 1)).y;
  habit(boss('idle'), 3, (m, u) => { if (u > PROUD.up[1] + 0.05 && u < PROUD.pulls[0]) tall.push(nose(m).y - was, at(m, parts(m).handR).distanceTo(at(m, parts(m).body, 3, 9, 7))); });
  assert.ok(Math.min(...tall.filter((_, i) => i % 2 === 0)) > 0.25, 'he stands up straight');
  assert.ok(Math.max(...tall.filter((_, i) => i % 2)) < 1.6, `with his hands to it: ${Math.max(...tall.filter((_, i) => i % 2)).toFixed(2)}`);
});

test('when he is past himself the window is on the floor under him, and stays as it lies however he turns', () => {
  const calm = run(boss('chase', { hp: 1 }), 3);
  assert.ok(!parts(calm).window.visible);
  const m = boss('chase', { hp: 0.2 });
  m.enraged = true;
  run(m, 3);
  const lies = () => way(parts(m).window, 0, 0, 1);
  const was = lies();
  assert.ok(parts(m).window.visible);
  run(m, 2, { spin: 1.4 });
  assert.ok(lies().distanceTo(was) < 0.02, 'as it did');
  const y = box(parts(m).window).min.y;
  assert.ok(y > 0 && y < 0.1, `it is on the floor: ${y.toFixed(3)}`);
});

test('dead, he goes down on his hands and looks up; the wolf goes off him; and there is a man asleep there, and the moon sets', () => {
  const m = run(boss('chase'), 1);
  const light = [];
  dies(m, DONE.gone - 0.05, (q, u) => {
    const p = parts(q);
    if (u > DONE.drops[1] + 0.15 && u < DONE.lies[0]) for (const k of ['L', 'R']) assert.ok(low(q, p[`hand${k}`]) < 0.2, `on his hands at ${u.toFixed(2)}: ${low(q, p[`hand${k}`]).toFixed(2)}`);
    if (u > DONE.looks[1] + 0.1 && u < DONE.looks[2]) assert.ok(way(p.head, 0, 0, 1).y > 0.2, `he looks up at ${u.toFixed(2)}`);
    if (u < DONE.goes[0]) assert.ok(!p.sleeper.visible, 'nobody yet');
    light.push([u, p.window.visible ? p.window.material.opacity : 0]);
  });
  const p = parts(m);
  assert.ok(p.sleeper.visible && p.fetter.visible);
  assert.ok(!p.hip.visible || p.hip.scale.x < 0.01, 'there is no wolf');
  for (const k of ['sleeper', 'fetter', 'cuff', 'huntHorn']) assert.ok(low(m, p[k]) > -0.03 && low(m, p[k]) < 0.2, `${k} lies on the floor: ${low(m, p[k]).toFixed(2)}`);
  const him = box(p.sleeper).getSize(V());
  assert.ok(Math.max(him.x, him.z) > 1.6 && Math.max(him.x, him.z) < 3, `a man: ${Math.max(him.x, him.z).toFixed(1)} m`);
  assert.ok(Math.max(...light.map(([, v]) => v)) > 0.2 && light.at(-1)[1] < 0.01, 'the light has gone from the floor');
  assert.ok(bright(m.model.fire) < 0.4, 'and out of his eyes');
});
