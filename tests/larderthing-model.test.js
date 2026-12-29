import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { GRAND_KITS } from '../src/data/grandBosses.js';
import { CAST, COUNTS, DONE, EATS, GRISTLE_KIND, HAUL, SITS, STOCK, TIDIES, reaches } from '../src/entities/grand/gristle.js';
import { APPLE, GRISTLE_U as U, HATCH, HOOK, JARS, LINK } from '../src/entities/grand/gristleForm.js';
import { JOINT_TYPES } from '../src/entities/limbJoints.js';
import { MONSTER_BUILDERS } from '../src/entities/monsters.js';
import { V, bossBody, box, bright, meshes, way } from './support/bossBody.js';

/** Gristle, the Stitched Larder's body (src/entities/grand/gristleForm.js) and how it goes about it (src/entities/grand/gristle.js). */
const TYPE = 'larderthing';
const { skills: SK } = GRAND_KITS[TYPE].kit;
const { boss, run, attack, habit, dies, at, low } = bossBody(TYPE, SK, U, GRISTLE_KIND);
const parts = (m) => m.model.parts;
const paces = [[0, 0], [1.2, 0], [2.9, 0], [0, 1.6]];
const say = (v) => v.toArray().map((x) => x.toFixed(1)).join(', ');
/** The far end of its cleaver, and the mouth it has, and the cook's fist. */
const tip = (m) => at(m, parts(m).hand, 0, 24, 0);
const maw = (m) => at(m, parts(m).jaw, ...APPLE);
const fist = (m) => at(m, parts(m).handL, 0, -0.6, 1.2);
/** Where each link of its chain is, from the hook back, and the size of a unit of it. */
function chain(m) {
  const [o] = parts(m).links;
  const [M, out] = [new THREE.Matrix4(), []];
  for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, M); if (M.getMaxScaleOnAxis() > 0.5) { M.premultiply(o.matrixWorld); out.push([V().setFromMatrixPosition(M), V(0, -LINK * U, 0).applyMatrix4(M)]); } }
  return { links: out, unit: U * M.copy(o.matrixWorld).getMaxScaleOnAxis() };
}
/** What an attack has in the hall: its name, and where. */
const things = (m, name) => [...(m.stage?.things || [])].filter(([k, t]) => k.startsWith(name) && t.o.visible).map(([k, { o }]) => { assert.ok(o.matrixWorld.elements.every(Number.isFinite), k); return o; });
/** All that it can be about but dying: `see(m, what, attack, s)`. */
function always(see) {
  for (const [speed, spin] of paces) for (const state of ['idle', 'chase']) run(boss(state), 2.5, { speed, spin, seen: (m, t) => see(m, `${state} at ${speed}, ${spin}: ${t.toFixed(2)}`) });
  for (const name in SK) attack(name, (m, s) => see(m, `${name} at ${s.toFixed(2)}`, name, s), { lunge: SK[name].lunge ? reaches(boss('chase')) : 0 });
  for (let n = 0; n < 4; n++) habit(boss('idle'), n, (m, u) => see(m, `habit ${n} at ${u.toFixed(2)}`, null, u));
}

test('it is a great deal of several animals, with a door in it, and three lights behind that', () => {
  const model = MONSTER_BUILDERS[TYPE]();
  const { root, parts: p } = model;
  root.updateMatrixWorld(true);
  assert.ok(!JOINT_TYPES.includes(TYPE), 'it has its own limbs');
  assert.ok(meshes(root).length < 60, `${meshes(root).length} meshes`);
  for (const k of ['jaw', 'lids', 'earL', 'earR', 'hat', 'apple', 'paunch', 'hatch', 'hook', 'links', 'skirts', 'hand']) assert.ok(p[k], k);
  assert.equal(p.jars.length, 3);
  assert.equal(p.goods.length, 4);
  assert.ok(box(p.hat).max.y > 2.1, `${box(p.hat).max.y.toFixed(2)} m to the top of its hat, before it is made as big as it is`);
  const wide = (k) => box(p[k]).getSize(V());
  assert.ok(Math.max(...wide('elbowR').toArray()) > Math.max(...wide('elbowL').toArray()) * 1.2, 'the one arm is much the bigger');
  assert.ok([...p.stock, ...p.threads, p.ring].every((o) => !o.visible), 'and none of what it was is lying about');
  for (const o of meshes(root)) assert.ok(!o.geometry.attributes.position.array.some(Number.isNaN), 'whole');
});

test('nothing of it goes through the floor but the cleaver when it chops; and the chain is one chain, from the cook\'s fist to the hook', () => {
  const [floor, apart, long] = [[9], [0], [0]];
  let i = 0;
  always((m, what, name, s) => {
    const p = parts(m);
    const { links, unit } = chain(m);
    const least = (v, of) => { if (v < floor[0]) floor.splice(0, 2, v, `${of} ${what}`); };
    const eye = p.hook.getWorldPosition(V());
    links.forEach(([a, b], j) => {
      least(Math.min(a.y, b.y), 'the chain,');
      const d = b.distanceTo(j ? links[j - 1][0] : eye) / unit;
      if (d > apart[0]) apart.splice(0, 2, d, `link ${j} ${what}`);
    });
    const hand = p.handL.localToWorld(V(0, -0.6, 1.2).multiplyScalar(U));
    // (With the hook in his hand there is nothing between.)
    const from = Math.min(...(links.at(-1) ?? [eye]).map((v) => v.distanceTo(hand))) / unit;
    if (from > long[0]) long.splice(0, 2, from, what);
    // (The hand that has hold of the cleaver stays over the floor when that does not.)
    const chops = name === 'slabchop' && s > -0.06 && s < 0.66;
    if (chops) assert.ok(at(m, p.handR).y > 0.2, `his fist is ${at(m, p.handR).y.toFixed(2)} m up ${what}`);
    if (i++ % 5) return;
    for (const k of ['handL', ...(chops ? [] : ['elbowR']), 'hook', 'kneeL', 'kneeR', 'skirts', 'hatch', 'head', 'paunch']) least(low(m, p[k]), k);
  });
  // (The one foot is a hoof, and broad: it goes over on its edge.)
  assert.ok(floor[0] > -0.16, `in the floor: ${floor}`);
  assert.ok(apart[0] < 2, `it has come apart: ${apart}`);
  assert.ok(long[0] < LINK * 1.1, `it is ${long[0].toFixed(1)} units from his hand ${long[1]}`);
});

test('the cook\'s hand goes neither through its head nor through its body', () => {
  const worst = { head: [9], trunk: [9] };
  always((m, what) => {
    const p = parts(m);
    for (const y of [0, -3]) {
      const v = p.handL.localToWorld(V(0, y * U, 0));
      const from = (g) => g.worldToLocal(v.clone()).divideScalar(U);
      const [h, q] = [from(p.head), from(p.body)];
      const d = { head: Math.hypot(h.x / 5, (h.y - 4) / 4.6, (h.z - 2.4) / 5.4), trunk: q.y < 0 || q.y > 16 || p.hatch.rotation.y > 0.4 ? 9 : Math.hypot(q.x / 11, q.z / 12) };
      for (const j in d) if (d[j] < worst[j][0]) worst[j] = [d[j], `${what} ${y}`];
    }
  });
  assert.ok(worst.head[0] > 0.95, `in its head: ${worst.head}`);
  assert.ok(worst.trunk[0] > 0.95, `in its body: ${worst.trunk}`);
});

test('the cleaver goes up over it, and hangs there, and is in the floor; and has to be got out again', () => {
  const [seen, sunk] = [{}, {}];
  attack('slabchop', (m, s) => { const k = s.toFixed(2); seen[k] = tip(m); sunk[k] = low(m, parts(m).hand); });
  assert.ok(seen['-0.15'].y > 7, `up: ${say(seen['-0.15'])}`);
  assert.ok(seen['0.05'].y < 1.4 && seen['0.05'].z > 4.2, `down, and before it: ${say(seen['0.05'])}`);
  assert.ok(sunk['0.20'] < -0.2 && sunk['0.20'] > -1.4, `in: ${sunk['0.20'].toFixed(2)}`);
  assert.ok(sunk['0.30'] < -0.5, `and stuck: ${sunk['0.30'].toFixed(2)}`);
  assert.ok(sunk['0.75'] > -0.05, `and out: ${sunk['0.75'].toFixed(2)}`);
});

test('the hook goes round at its side twice; and away down the floor to where World 1 has the end of it; and home', () => {
  const eye = (m) => parts(m).hook.getWorldPosition(V()).sub(m.obj.position);
  let [turned, last, far, back] = [0, null, 0, 0];
  let clear = 9;
  attack('meathook', (m, s) => {
    const d = eye(m).sub(fist(m));
    const a = Math.atan2(d.z, -d.y);
    if (s > -0.8 && s < -0.02) { if (last != null) turned += ((a - last + Math.PI * 3) % (Math.PI * 2)) - Math.PI; last = a; clear = Math.min(clear, low(m, parts(m).hook)); }
    if (s > CAST.out && s < CAST.takes) far = Math.max(far, eye(m).z);
    if (s > CAST.takes + 0.02 && s < 0.7) assert.ok(low(m, parts(m).hook) < 0.6, `it comes along the floor at ${s.toFixed(2)}`);
    if (Math.abs(s - CAST.home) < 0.01) back = eye(m).z;
  });
  assert.ok(turned > Math.PI * 3.4, `round: ${turned.toFixed(1)}`);
  assert.ok(clear > 0, `over the floor: ${clear.toFixed(2)}`);
  assert.ok(far > 16.5 && far < 19, `${far.toFixed(1)} m of ${SK.meathook.l}`);
  assert.ok(back < 4, `and home: ${back.toFixed(1)}`);
});

test('its hand is on its belly before it is sick; it looks up; and then the door goes as well, and there is light from inside', () => {
  const [up, open] = [[], []];
  let near = 0;
  attack('retch', (m, s) => {
    const p = parts(m);
    if (s > -0.66 && s < -0.2) near = Math.max(near, box(p.hatch).distanceToPoint(p.handL.getWorldPosition(V())));
    if (s > -0.14 && s < -0.06) up.push(way(p.head, 0, 0, 1).y);
    if (s > 0.1 && s < 0.5) { open.push(p.hatch.rotation.y); assert.ok(p.jaw.rotation.x > 0.3, `its mouth is open at ${s.toFixed(2)}`); assert.ok(way(p.head, 0, 0, 1).y < 0.1, 'and its head is down'); }
    if (s < -0.1) assert.ok(p.hatch.rotation.y < 0.3, 'shut until then');
  });
  assert.ok(near < 1.1, `${near.toFixed(2)} m`);
  assert.ok(Math.max(...up) > 0.3, `up: ${Math.max(...up).toFixed(2)}`);
  assert.ok(Math.min(...open) > 0.8, `open: ${Math.min(...open).toFixed(2)}`);
});

test('all of it leaves the ground, and comes down flat where World 1 will have it, and lies there; and gets up', () => {
  const end = reaches(boss('chase'));
  assert.ok(end > 4, `${end} m`);
  let [top, last] = [0, null];
  attack('bellyflop', (m, s) => {
    const p = parts(m);
    const hip = at(m, p.hip).add(m.obj.position);
    top = Math.max(top, Math.min(low(m, p.footL), low(m, p.footR), low(m, p.hatch)));
    if (s > 0.06 && s < 0.5) {
      assert.ok(way(p.body, 0, 0, 1).y < -0.9, `on its face at ${s.toFixed(2)}: ${way(p.body, 0, 0, 1).y.toFixed(2)}`);
      assert.ok(low(m, p.hatch) < 0.5, `down at ${s.toFixed(2)}: ${low(m, p.hatch).toFixed(2)}`);
      assert.ok(Math.abs(hip.z - end) < 2, `it is at ${hip.z.toFixed(1)}`);
    }
    if (last && s > 0.08 && s < 1.4) assert.ok(Math.abs(hip.z - last.z) < 0.12, `it goes ${(hip.z - last.z).toFixed(2)} m in a frame at ${s.toFixed(2)}`);
    if (s > 1.5) assert.ok(way(p.body, 0, 1, 0).y > 0.8, 'up again');
    last = hip;
  }, { lunge: end });
  assert.ok(top > 1, `${top.toFixed(1)} m up`);
});

test('the hook is over the rail, and then its feet are off the floor; and down comes the rail and all that was on it', () => {
  let [off, n] = [0, 0];
  const lands = [];
  attack('pantry', (m, s) => {
    const p = parts(m);
    const [rail] = things(m, 'rail');
    if (s > HAUL.up && s < HAUL.hangs) assert.ok(rail && rail.position.y > 6, `the rail is over it at ${s.toFixed(2)}`);
    if (s > HAUL.up + 0.06 && s < 0.02) assert.ok(p.hook.getWorldPosition(V()).distanceTo(rail.position) < 1.4, `and the hook on that at ${s.toFixed(2)}: ${p.hook.getWorldPosition(V()).distanceTo(rail.position).toFixed(2)}`);
    if (s > HAUL.hangs + 0.06 && s < -0.12) off = Math.max(off, Math.min(low(m, p.footL), low(m, p.footR)));
    if (s > 0.1 && s < 0.4) assert.ok(rail.position.y < 1, `down at ${s.toFixed(2)}: ${rail.position.y.toFixed(2)}`);
    if (Math.abs(s - 0.4) < 0.009) for (const o of things(m, 'store')) { n++; lands.push(box(o).min.y); }
    if (s > 1.4) assert.equal(things(m, '').length, 0, 'and it is all gone again');
  });
  assert.ok(off > 0.1, `${off.toFixed(2)} m off the floor`);
  assert.ok(n >= 7, `${n} of them`);
  assert.ok(Math.min(...lands) > -0.25 && Math.max(...lands) < 0.3, `on the floor: ${lands.map((v) => v.toFixed(2))}`);
});

test('left alone it eats its apple and has another; counts what it has; puts its hat straight; and sits down and is asleep', () => {
  const [held, sizes] = [[], {}];
  habit(boss('idle'), 0, (m, u) => {
    const p = parts(m);
    if (u > EATS.out[1] + 0.01 && u < EATS.bites[0] - 0.02) held.push(p.apple.getWorldPosition(V()).distanceTo(p.handL.localToWorld(V(1.8, -0.6, 1.4).multiplyScalar(U))));
    sizes[u.toFixed(2)] = p.apple.visible ? p.apple.scale.x : 0;
  });
  assert.ok(Math.max(...held) < 0.12, `it is ${Math.max(...held).toFixed(2)} m from his hand`);
  assert.ok(sizes['0.34'] > 0.9 && sizes['0.50'] < 0.5 && sizes['0.57'] < 0.05 && sizes['0.95'] > 0.9, `${sizes['0.34']}, ${sizes['0.50']}, ${sizes['0.57']}, ${sizes['0.95']}`);
  const [open, lit] = [[], [0, 0, 0]];
  habit(boss('idle'), 1, (m, u) => {
    const p = parts(m);
    if (u > COUNTS.opens[1] + 0.04 && u < COUNTS.shuts[0]) open.push(p.hatch.rotation.y);
    const i = Math.floor((u - COUNTS.one) / COUNTS.each);
    if (JARS[i]) lit[i] = Math.max(lit[i], bright(p.glows[i]) - bright(p.glows[(i + 1) % 3]));
    if (u > 0.97) assert.ok(p.hatch.rotation.y < 0.1, 'and it is shut');
  });
  assert.ok(Math.min(...open) > 1.2, `open: ${Math.min(...open).toFixed(2)}`);
  assert.ok(lit.every((v) => v > 0.1), `each is the brighter for it: ${lit.map((v) => v.toFixed(2))}`);
  const hat = [];
  habit(boss('idle'), 2, (m, u) => { if (u > TIDIES.sets[0] && u < TIDIES.pats[1]) hat.push(box(parts(m).hat).distanceToPoint(parts(m).handL.localToWorld(V(0, -1.6 * U, 0)))); });
  assert.ok(Math.max(...hat) < 0.4, `his hand is ${Math.max(...hat).toFixed(2)} m from it`);
  const [hips, shut] = [[], []];
  habit(boss('idle'), 3, (m, u) => { if (u > SITS.nods[1] && u < SITS.wakes[0]) { hips.push(at(m, parts(m).hip).y); shut.push(parts(m).lids.visible); } if (u > SITS.wakes[1] + 0.02) assert.ok(at(m, parts(m).hip).y > 0 && u < 2); });
  assert.ok(Math.max(...hips) < 1.3 && shut.every(Boolean), `down to ${Math.max(...hips).toFixed(2)} m, and its eye is shut`);
});

test('there is an apple in its mouth until somebody comes; and when it is past itself its door is open', () => {
  const m = run(boss('idle'), 2);
  assert.ok(parts(m).apple.visible && parts(m).apple.getWorldPosition(V()).sub(m.obj.position).distanceTo(maw(m)) < 0.05);
  m.applyServerAnimState('chase');
  run(m, 1.5);
  assert.ok(!parts(m).apple.visible, 'it has gone down');
  assert.ok(parts(m).hatch.rotation.y < 0.2);
  const q = boss('chase', { hp: 0.2 });
  q.enraged = true;
  run(q, 3);
  assert.ok(parts(q).hatch.rotation.y > 0.4, 'open');
  assert.ok(way(parts(q).hatch, 1, 0, 0).z < 0 && HATCH.wide > 9);
});

test('dead, it sits; they go out, one and two and three; and then it is only a larder, and the hat comes down on that, and a ring rolls out', () => {
  const m = run(boss('chase'), 1);
  const out = [[], [], []];
  dies(m, DONE.gone - 0.05, (q, u) => {
    const p = parts(q);
    p.glows.forEach((g, i) => out[i].push([u, bright(g)]));
    if (u > DONE.sits[1] + 0.2 && u < DONE.draws[0]) assert.ok(at(q, p.hip).y < 1.4, `it sits at ${u.toFixed(2)}: ${at(q, p.hip).y.toFixed(2)}`);
    if (u < DONE.comes) assert.ok(p.stock.every((o) => !o.visible), 'nothing of that yet');
  });
  const when = out.map((l) => l.filter(([, v]) => v > 0.3).at(-1)[0]);
  assert.ok(when[0] < when[1] && when[1] < when[2] && when[2] < DONE.comes, `one, and two, and three: ${when.map((v) => v.toFixed(2))}`);
  const p = parts(m);
  for (const k of ['hip', 'head', 'skirts']) assert.ok(!p[k].visible || p[k].scale.x < 0.01, `${k} is gone`);
  p.stock.forEach((o, i) => {
    const y = low(m, o);
    assert.ok(o.visible && y > -0.06, `${STOCK[i][0]} is not in the floor: ${y.toFixed(2)}`);
    // What does not lie on the floor lies on something that does.
    const under = p.stock.some((q) => q !== o && box(q).expandByScalar(0.05).intersectsBox(box(o)) && low(m, q) < y);
    assert.ok(y < 0.25 || under, `${STOCK[i][0]} lies on something: ${y.toFixed(2)}`);
  });
  const heap = p.stock.reduce((b, o) => b.union(box(o)), new THREE.Box3());
  assert.ok(box(p.hat).min.y < heap.max.y + 0.05 && box(p.hat).max.y > heap.max.y, 'the hat is on top of it');
  assert.ok(low(m, p.ring) > -0.02 && box(p.ring).getSize(V()).y < 0.5, `and the ring lies flat: ${low(m, p.ring).toFixed(2)}, ${box(p.ring).getSize(V()).y.toFixed(2)}`);
  assert.ok(low(m, p.hand) > -0.05 && low(m, p.hand) < 0.2, `and the cleaver beside it: ${low(m, p.hand).toFixed(2)}`);
  assert.ok(low(m, p.hook) > -0.05 && HOOK > 9);
});
