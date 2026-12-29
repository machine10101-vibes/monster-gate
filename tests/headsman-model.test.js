import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { GRAND_KITS } from '../src/data/grandBosses.js';
import { DONE, KNOCKS, MORDRAKE_KIND, RACK, SITS, TRIES } from '../src/entities/grand/mordrake.js';
import { AXE, BLOCK, KEY, MORDRAKE_U as U } from '../src/entities/grand/mordrakeForm.js';
import { JOINT_TYPES } from '../src/entities/limbJoints.js';
import { MONSTER_BUILDERS } from '../src/entities/monsters.js';
import { V, bossBody, box, bright, meshes, way } from './support/bossBody.js';

/** Mordrake, the Headsman's body (src/entities/grand/mordrakeForm.js) and how he goes about it (src/entities/grand/mordrake.js). */
const TYPE = 'headsman';
const { skills: SK } = GRAND_KITS[TYPE].kit;
const { boss, run, attack, habit, dies, at, low } = bossBody(TYPE, SK, U, MORDRAKE_KIND);
const parts = (m) => m.model.parts;
const paces = [[0, 0], [1.2, 0], [3.2, 0], [0, 1.6]];
/** How far a fist is off the haft of the axe, in units; and how far up that. */
const onAxe = (m, k) => { const p = parts(m); const q = p.pole.worldToLocal(p[`hand${k}`].getWorldPosition(V())).divideScalar(U); return { off: Math.hypot(q.x, q.z), up: q.y }; };
const edge = (m) => at(m, parts(m).pole, ...AXE.edge);
/** He has let go of it: to fling his chains out, or for the stone. */
const freed = (name, s, n) => (name === 'rackchains' && s > -0.73 && s < 1) || (n === 0 && s > 0.15 && s < 0.9);
/** All that he can be about but dying: `see(m, what, attack, s, habit)`. */
function always(see) {
  for (const [speed, spin] of paces) for (const state of ['idle', 'chase']) run(boss(state), 2.5, { speed, spin, seen: (m, t) => see(m, `${state} at ${speed}, ${spin}: ${t.toFixed(2)}`) });
  for (const name in SK) attack(name, (m, s) => see(m, `${name} at ${s.toFixed(2)}`, name, s));
  for (let n = 0; n < 4; n++) habit(boss('idle'), n, (m, u) => see(m, `habit ${n} at ${u.toFixed(2)}`, null, u, n));
}
/** What an attack has in the hall: its name, and where. */
const things = (m, name) => [...(m.stage?.things || [])].filter(([k, t]) => k.startsWith(name) && t.o.visible).map(([, t]) => t.o.position.clone().sub(m.obj.position));

test('he is a giant in an iron hood with his block on his back, and his axe is a door as tall as he is', () => {
  const model = MONSTER_BUILDERS[TYPE]();
  const { root, parts: p } = model;
  root.updateMatrixWorld(true);
  assert.ok(!JOINT_TYPES.includes(TYPE), 'he has his own limbs');
  assert.ok(meshes(root).length < 60, `${meshes(root).length} meshes`);
  for (const k of ['pole', 'block', 'lock', 'bow', 'rag', 'pad', 'stone', 'held', 'hood', 'links', 'skirts']) assert.ok(p[k], k);
  assert.equal(p.keys.length, 4);
  const [hood, axe, block] = [p.head, p.pole, p.block].map(box);
  assert.ok(axe.max.y > hood.max.y - 0.2, `it stands ${axe.max.y.toFixed(2)} m, and he ${hood.max.y.toFixed(2)}`);
  assert.ok(axe.min.y < 0.05, 'on its foot');
  assert.ok(block.max.z < -0.2 && block.min.y > 0.7, 'the block is on his back');
  assert.ok(!p.stone.visible && !p.held.visible && !p.hood.visible);
  for (const o of meshes(root)) assert.ok(!o.geometry.attributes.position.array.some(Number.isNaN), 'whole');
});

test('his right hand has the haft of it, but for when he lets go, and his left one is on it whenever it is to be', () => {
  const worst = { R: [0], L: [0] };
  always((m, what, name, s, n) => {
    if (freed(name, s, n)) return;
    for (const k of m.fighting.sp.two > 0.98 && name !== 'gibbets' && name !== 'dragblock' ? ['R', 'L'] : ['R']) { const { off } = onAxe(m, k); if (off > worst[k][0]) worst[k] = [off, what]; }
  });
  assert.ok(worst.R[0] < 1.8, `his right one is ${worst.R} units from it`);
  assert.ok(worst.L[0] < 1.6, `his left one is ${worst.L} units from it`);
});

test('it goes neither through him nor through the floor, but for when it is to stand there', () => {
  const worst = { head: [9], trunk: [9], legs: [9], floor: [9] };
  const least = (k, v, what) => { if (v < worst[k][0]) worst[k] = [v, what]; };
  const door = [];
  for (let y = AXE.foot; y <= AXE.head[1]; y += 2.5) for (const z of y > AXE.head[0] ? [-6, 0, 8, 16, 24] : [0]) door.push([y, z]);
  always((m, what, name, s) => {
    const p = parts(m);
    for (const [y, z] of door) {
      const v = p.pole.localToWorld(V(0, y, z).multiplyScalar(U));
      const from = (g) => g.worldToLocal(v.clone()).divideScalar(U);
      const say = (q) => `${what} ${y} ${z} ${q.toArray().map((c) => c.toFixed(1))}`;
      const h = from(p.head);
      least('head', Math.hypot(h.x / 6, (h.y - 5) / 9, h.z / 6.4), say(h));
      const q = from(p.body);
      least('trunk', q.y < -2 || q.y > 14 ? 9 : Math.hypot(q.x / 9, q.z / 7.6), say(q));
      for (const k of ['L', 'R']) { const t = from(p[`leg${k}`]); least('legs', t.y > 0 || t.y < -9 ? 9 : Math.hypot(t.x / 4, t.z / 4.2), say(t)); }
      if (!(name === 'thedrop' && s > -0.1 && s < 1) && name !== 'rackchains') least('floor', v.y - m.obj.position.y, `${what} ${y}`);
    }
  });
  // (These are the middle of the haft, and he is bigger there than what is measured from: it goes by the plates of him, and has to.)
  assert.ok(worst.head[0] > 0.85, `in his hood: ${worst.head}`);
  assert.ok(worst.trunk[0] > 0.75, `in his chest: ${worst.trunk}`);
  assert.ok(worst.legs[0] > 0.5, `in his thigh: ${worst.legs}`);
  assert.ok(worst.floor[0] > -0.06, `in the floor: ${worst.floor}`);
});

test('nothing else of him goes into the floor', () => {
  const worst = {};
  let i = 0;
  always((m, what) => {
    if (i++ % 7) return;
    for (const k of ['footL', 'footR', 'skirts', 'block', 'lock', 'rag']) { const v = low(m, parts(m)[k]); if (!(v >= worst[k]?.[0])) worst[k] = [v, what]; }
  });
  for (const [k, [v, what]] of Object.entries(worst)) assert.ok(v > -0.13, `${k}: ${v.toFixed(3)} m, ${what}`);
});

test('he measures; it goes up over his head, and stays there; and it comes down straight before him, into the floor', () => {
  const seen = {};
  attack('thedrop', (m, s) => { seen[s.toFixed(2)] = { e: edge(m), head: at(m, parts(m).head, 0, 10, 0) }; });
  assert.ok(seen['-0.70'].e.y < 2 && seen['-0.70'].e.z > 2, `to where it is going: ${seen['-0.70'].e.toArray().map((v) => v.toFixed(1))}`);
  for (const t of ['-0.35', '-0.20', '-0.12']) assert.ok(seen[t].e.y > seen[t].head.y + 1.2, `over him at ${t}: ${seen[t].e.y.toFixed(1)}`);
  for (const t of ['0.02', '0.25', '0.50']) { const { e } = seen[t]; assert.ok(e.y < 0.05 && e.y > -1.1 && Math.abs(e.x) < 0.6 && e.z > 3, `in the floor at ${t}: ${e.toArray().map((v) => v.toFixed(2))}`); }
});

test('he turns once, right round, and the edge goes before it at the height of a belt', () => {
  let [sum, last] = [0, null];
  const high = [];
  const lead = [];
  let was = null;
  attack('fullround', (m, s) => {
    if (s < -0.06 || s > 0.44) return;
    const e = edge(m);
    const a = Math.atan2(e.x, e.z);
    if (last != null) { const d = Math.atan2(Math.sin(a - last), Math.cos(a - last)); sum += d; if (s > 0 && s < 0.4) lead.push(e.clone().sub(was).normalize().dot(way(parts(m).pole, 0, 0, 1))); }
    [last, was] = [a, e];
    high.push(e.y);
  });
  assert.ok(sum < -5.2, `it goes ${sum.toFixed(1)} round`);
  assert.ok(Math.min(...high) > 1 && Math.max(...high) < 3, `${Math.min(...high).toFixed(1)} to ${Math.max(...high).toFixed(1)} m up`);
  assert.ok(Math.min(...lead) > 0.6, `edge first: ${Math.min(...lead).toFixed(2)}`);
});

test('he hauls on a chain, and five cages come down where they are to, all the way, as it lands; and go up again', () => {
  const n = {};
  let after = 0;
  attack('gibbets', (m, s) => {
    const all = things(m, 'cage');
    n[s.toFixed(2)] = all;
    if (s > 1.3) after = Math.max(after, all.length);
    if (s > -0.8 && s < 0.4) assert.ok(at(m, parts(m).handL).y > (s < -0.2 ? 4 : 1.4), `his hand is up at ${s.toFixed(2)}`);
  });
  const want = GRAND_KITS[TYPE].kit.spots('gibbets', 0, 0, 0);
  assert.equal(n['-0.40'].length, 5);
  for (const c of n['-0.40']) assert.ok(c.y > 5, `they hang ${c.y.toFixed(1)} m up`);
  n['0.10'].forEach((c, i) => assert.ok(Math.hypot(c.x - want[i].x, c.z - want[i].z) < 0.01 && c.y < 0.5, `down, where it was marked: ${c.y.toFixed(2)}`));
  assert.equal(after, 0, 'and then there is nothing there');
});

test('the block goes from his back, over all three ways from his left to his right, along the floor, and home', () => {
  const [ways, back] = [[], []];
  attack('dragblock', (m, s) => {
    const c = at(m, parts(m).block);
    if (s > -0.005 && s < 0.25) { ways.push([Math.atan2(c.x, c.z), Math.hypot(c.x, c.z)]); assert.ok(low(m, parts(m).block) > -0.12 && low(m, parts(m).block) < 0.5, `on the floor at ${s.toFixed(2)}: ${low(m, parts(m).block).toFixed(2)}`); }
    if (s < -0.98 || s > 1.5) back.push(c.z, 3 - c.y);
    // And there is a chain from his fist to it.
    if (s > 0 && s < 0.3) {
      const [o] = parts(m).links;
      const M = new THREE.Matrix4();
      o.getMatrixAt(0, M);
      assert.ok(V().setFromMatrixPosition(M).applyMatrix4(o.matrixWorld).sub(m.obj.position).distanceTo(at(m, parts(m).handL)) < 0.5, 'it begins in his hand');
    }
  });
  const { spread } = SK.dragblock;
  assert.ok(ways[0][0] < -(spread ?? 0.48) && ways.at(-1)[0] > (spread ?? 0.48), `${ways[0][0].toFixed(2)} to ${ways.at(-1)[0].toFixed(2)}`);
  assert.ok(Math.min(...ways.map((w) => w[1])) > 11, 'as far as it reaches');
  assert.ok(Math.max(...back) < 0.6, 'on his back before, and after');
});

test('six chains go out, with a hook on every one, to where they are to; and he has them all in again; and his axe waits', () => {
  const far = {};
  const stood = [];
  attack('rackchains', (m, s) => {
    far[s.toFixed(2)] = things(m, 'hook').map((v) => Math.hypot(v.x, v.z));
    if (s > -0.5 && s < 0.85) { stood.push(way(parts(m).pole, 0, 1, 0).y); if (s > -0.3) assert.ok(onAxe(m, 'R').off > 6, `his hand is off it at ${s.toFixed(2)}: ${onAxe(m, 'R').off.toFixed(1)}`); }
  });
  assert.equal(far['0.02'].length, RACK.n);
  assert.ok(Math.min(...far['0.05']) > RACK.far - 0.6, `${Math.min(...far['0.05']).toFixed(1)} m out`);
  assert.ok(Math.max(...far['0.60']) < 8, `on the way in: ${Math.max(...far['0.60']).toFixed(1)}`);
  assert.equal(far['1.00'].length, 0);
  assert.ok(Math.min(...stood) > 0.98, 'it stands by itself');
});

test('left alone he sits on his block and whets it; takes a measure; tries a key; and knocks, and somebody puts the light out', () => {
  const [sat, stone, key, look, knock, lamp] = [[], [], [], [], [], {}];
  habit(boss('idle'), 0, (m, u) => {
    const p = parts(m);
    if (u > SITS.first && u < SITS.last) {
      sat.push(Math.abs(low(m, p.block)), Math.abs(way(p.pole, 0, 1, 0).y) - 0.1);
      const q = p.pole.worldToLocal(p.stone.getWorldPosition(V())).divideScalar(U);
      stone.push(Math.abs(q.x));
      assert.ok(p.stone.visible && at(m, p.handR).distanceTo(at(m, p.stone)) < 0.4, 'and it is in his hand');
      assert.ok(at(m, p.hip).z > at(m, p.block).z - 0.2 && at(m, p.hip).y > box(p.block).max.y - m.obj.position.y - 0.2, 'he is on it');
    }
  });
  assert.ok(Math.max(...sat) < 0.06, `on the floor, and the axe level: ${Math.max(...sat).toFixed(2)}`);
  assert.ok(Math.max(...stone) < 1.8, `along the edge: ${Math.max(...stone).toFixed(1)} units`);
  let [down, up] = [9, 0];
  habit(boss('idle'), 1, (m, u) => { if (u > 0.26 && u < 0.36) down = Math.min(down, edge(m).y); if (u > 0.44 && u < 0.52) up = Math.max(up, edge(m).y); });
  assert.ok(down < 1.4 && up > down + 0.8, `down to ${down.toFixed(2)}, and up to ${up.toFixed(2)}`);
  habit(boss('idle'), 2, (m, u) => {
    const p = parts(m);
    if (u > TRIES.turns[0] && u < TRIES.turns[1]) key.push(at(m, p.held, 0, -KEY, 0).distanceTo(at(m, p.lock, 0, -2.7, 0)));
    if (u > TRIES.out[1] + 0.02 && u < TRIES.back[0]) look.push(at(m, p.held).distanceTo(at(m, p.head, 0, 0, 4)));
    assert.equal(p.held.visible, !p.keys[1].visible, 'there is one of it');
  });
  assert.ok(key.length && Math.max(...key) < 0.45, `in the lock: ${Math.max(...key).toFixed(2)} m`);
  assert.ok(Math.max(...look) < 1.4, `before his eyes: ${Math.max(...look).toFixed(2)} m`);
  habit(boss('idle'), 3, (m, u) => {
    const p = parts(m);
    lamp[u.toFixed(2)] = bright(p.lamp);
    if (KNOCKS.at.some((t) => Math.abs(t - u) <= 0.0008866)) knock.push(p.pole.worldToLocal(p.handL.getWorldPosition(V())).divideScalar(U));
  });
  assert.equal(knock.length, 3);
  for (const q of knock) assert.ok(Math.abs(q.x) < 6.4 && q.y > AXE.head[0] && q.z > 2 && q.z < 15, `on the door: ${q.toArray().map((v) => v.toFixed(1))}`);
  assert.ok(lamp['0.40'] > 0.7 && lamp['0.60'] < 0.15 && lamp['0.99'] > 0.6, `lit, ${lamp['0.40'].toFixed(2)}; out, ${lamp['0.60'].toFixed(2)}; and lit, ${lamp['0.99'].toFixed(2)}`);
});

test('dead, he kneels to his own block, and it comes down; and there is nobody in the hood', () => {
  const m = run(boss('chase'), 1);
  const lit = [];
  dies(m, DONE.gone - 0.05, (q, u) => {
    const p = parts(q);
    lit.push([u, bright(q.model.fire)]);
    if (u > DONE.off[1] + 0.02) assert.ok(low(q, p.block) < 0.12 && at(q, p.block).z > 1, `the block is before him at ${u.toFixed(2)}`);
    if (u > DONE.kneels[1] + 0.2) assert.ok(low(q, p.kneeR) < 0.3, `on his knees at ${u.toFixed(2)}: ${low(q, p.kneeR).toFixed(2)}`);
    if (u > DONE.bows[1] + 0.1 && u < DONE.falls[0]) {
      const n = at(q, p.head);
      const b = at(q, p.block, 0, BLOCK.high / 2, 0);
      assert.ok(Math.hypot(n.x - b.x, n.z - b.z) < 1 && Math.abs(n.y - b.y) < 0.8, `his neck is on it at ${u.toFixed(2)}: ${n.toArray().map((v) => v.toFixed(1))}, ${b.toArray().map((v) => v.toFixed(1))}`);
      for (const k of ['L', 'R']) assert.ok(at(q, p[`hand${k}`]).z < at(q, p.head).z - 1, 'and his hands are behind him');
      if (u > 2.2) assert.ok(!p.pole.visible, 'it is up there still');
    }
    if (u > DONE.falls[1] + 0.02) { const e = edge(q).y - (box(p.block).max.y - q.obj.position.y); assert.ok(e < 0.05 && e > -0.9, `in the block at ${u.toFixed(2)}: ${e.toFixed(2)}`); }
    assert.notEqual(p.head.visible, p.hood.visible, 'there is one of it');
  });
  const p = parts(m);
  assert.ok(p.hood.visible && low(m, p.hood) > -0.05 && low(m, p.hood) < 0.15, `on the floor: ${low(m, p.hood).toFixed(2)}`);
  assert.ok(at(m, p.hood).z > 3.4, `it has rolled ${at(m, p.hood).z.toFixed(1)} m`);
  assert.ok(way(p.hood, 0, -1, 0).z > 0.9, 'and you can see in');
  assert.ok(lit[0][1] > 0.6 && lit.at(-1)[1] < 0.15 && bright(p.lamp) < 0.2, 'nobody, and nobody behind the door');
});
