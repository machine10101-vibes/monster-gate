import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import * as THREE from 'three';
import { GREAT_BOSSES } from '../src/data/greatBosses.js';
import { glance } from '../src/entities/beastMoves.js';
import { JOINT_TYPES } from '../src/entities/limbJoints.js';
import { Monster, MONSTER_BUILDERS } from '../src/entities/monsters.js';
import { COIL, DONE, EVERY, LOOP, MEET, MIDDLE, SPILL, STORM, TELLS, WAYS } from '../src/entities/skolath.js';
import { SKOL } from '../src/entities/skolathForm.js';

/** Skolath's body (src/entities/skolathForm.js) and how he goes (src/entities/skolath.js). */
const TYPE = 'skolath';
const U = 0.05;
const { skills: SK, scale: BIG } = GREAT_BOSSES[TYPE];
/** From one ring of him to the next, in metres of the world. */
const PITCH = SKOL.pitch * U * BIG;
const DT = 1 / 60;
// He keeps World 1's time: here it runs with the frames.
const realNow = Date.now;
let clock = 1e9;
Date.now = () => clock;
after(() => { Date.now = realNow; });
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const quiet = () => new Proxy({}, { get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : () => ({ mesh: new THREE.Object3D() })) });
/** Skolath as World 1 drives him, with nothing round him but flat ground and a hunter. */
function beast(state = 'chase', { hp = 1, id = 'm1', x = 0, z = 0 } = {}) {
  const m = new Monster({
    scene: new THREE.Scene(), monsters: [], fx: quiet(), vfx: quiet(), audio: quiet(), hud: quiet(), time: 0,
    shake() {}, punch() {}, slowmo() {}, spawnProjectile() {}, screenOf: () => [0, 0, false],
    world: { heightAt: () => 0, isWater: () => false, resolve: () => false, playable: () => true, clampToZone: (x, z) => [x, z], realm: 'over', canStep: () => true },
    player: { pos: { x: 0, y: 0, z: 9 }, dead: false },
  }, TYPE, x, z);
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
/** One of his attacks from the first moment until he is himself again: `seen(m, s)`, s seconds from the landing. `goes`: how far World 1 takes him meanwhile. */
function attack(name, seen, { goes = 0, ...how } = {}) {
  const m = beast('chase', how);
  run(m, 0.9);
  let s = -SK[name].wind;
  for (const [state, secs] of [[`${name}wind`, SK[name].wind], [name, SK[name].strike], ['recover', 0.55], ['chase', 1.2]]) {
    m.stateN++;
    m.applyServerAnimState(state);
    run(m, secs, { speed: state === name ? goes / secs : 0, seen: () => seen(m, (s += DT)) });
  }
  return m;
}
/** Runs him on to the first stretch in which the habit `n` is what he does, by the dice every screen throws. */
function until(m, n) {
  let from = EVERY;
  while (Math.floor(glance({ type: TYPE, serverId: m.serverId, phase: 0 }, from + 0.1, EVERY).what * 0.999 * 5) !== n) from += EVERY;
  run(m, from - 5 - m.t);
}
const into = (m) => glance(m, m.t + 5, EVERY).into;
const near = (s, at) => Math.abs(s - at) < DT / 2;
const meshes = (root) => { const out = []; root.traverse((o) => o.isMesh && out.push(o)); return out; };
const shown = (o) => { for (let n = o; n; n = n.parent) if (!n.visible) return false; return true; };
const box = (o) => new THREE.Box3().setFromObject(o, true);
const W = new THREE.Matrix4();
/** The lowest there is of him to be seen: of the many that are drawn at once, by their own corners. (Not what goes down a hole.) */
const lowest = (m, ways = holes(m)) => Math.min(...meshes(m.model.root).filter(shown).map((o) => {
  if (!o.isInstancedMesh) return box(o).min.y;
  const { array: a } = o.geometry.attributes.position;
  let low = 9;
  for (let i = 0; i < o.count; i++) {
    o.getMatrixAt(i, W);
    if (Math.abs(W.determinant()) < 1e-6 || ways.some((h) => flat(of(m, o, i), h.x, h.z) < 2)) continue;
    o.getMatrixAt(i, W);
    const e = W.premultiply(o.matrixWorld).elements;
    for (let k = 0; k < a.length; k += 3) low = Math.min(low, e[1] * a[k] + e[5] * a[k + 1] + e[9] * a[k + 2] + e[13]);
  }
  return low;
}));
/** The point (x, y, z) of `o`, in its own units, from where it stands: metres of the world. */
const at = (m, o, x = 0, y = 0, z = 0) => o.localToWorld(V(x, y, z).multiplyScalar(U)).sub(m.obj.position);
/** The point (x, y, z) of the `i`th of many; and which of them are there at all. */
const of = (m, o, i, x = 0, y = 0, z = 0) => { o.getMatrixAt(i, W); return o.localToWorld(V(x, y, z).multiplyScalar(U).applyMatrix4(W)).sub(m.obj.position); };
const there = (o) => Array.from({ length: o.count }, (_, i) => i).filter((i) => { o.getMatrixAt(i, W); return Math.abs(W.determinant()) > 1e-6; });
const flat = (v, x = 0, z = 0) => Math.hypot(v.x - x, v.z - z);
/** The middle of each ring of him, the two kinds of them in the order they are put down, from his neck back. */
const rings = (m) => {
  const [a, b] = m.model.parts.rings;
  return Array.from({ length: a.count + b.count }, (_, i) => of(m, i % 2 ? b : a, i >> 1));
};
const feet = (m) => Array.from({ length: m.model.parts.shins.count }, (_, i) => of(m, m.model.parts.shins, i, SKOL.shin));
const holes = (m) => Array.from({ length: m.model.parts.holes.count }, (_, i) => of(m, m.model.parts.holes, i));
const fangs = (m) => m.model.parts.jaws.map((j) => at(m, j.g, -6.6 * j.side, -2, 13.4));
/** Whether it is on the straight way from him to his hole. */
const behind = (v) => v.z < 0 && Math.abs(v.x) < 2.4;
/** Where his hole is from where he stands, if he was first seen at (0, 0). */
const home = (m) => [WAYS[0][0] - m.obj.position.x, WAYS[0][1] - m.obj.position.z];

test('Skolath is a head and another end, and one ring of him, or two, as many times as there is room for', () => {
  const [a, b] = [MONSTER_BUILDERS[TYPE](), MONSTER_BUILDERS[TYPE]()];
  const [one, two] = [meshes(a.root), meshes(b.root)];
  assert.ok(one.length < 30, `${one.length} meshes`);
  assert.ok(!JOINT_TYPES.includes(TYPE), 'his joints are his own');
  assert.ok(one.every((m, i) => m.geometry === two[i].geometry), 'the carving is shared');
  const p = a.parts;
  assert.deepEqual([p.jaws.length, p.rings.length, p.prongs.length], [2, 2, 2]);
  assert.ok(p.rings[0].count + p.rings[1].count > 8 && p.thighs.count === p.shins.count && p.thighs.count > 12, 'where nothing moves him he has a back, and legs');
  assert.ok([p.end, p.stones, p.drops, p.pools].every((o) => !o.visible), 'and nobody has seen his other end');
});

test('he goes back to a hole, ring after ring, with none missing; and the hole stays where it is, and more of him comes out', () => {
  const m = beast('chase');
  run(m, 1.2);
  const start = rings(m).length;
  run(m, 3, { speed: 3.9, seen: (q) => {
    const all = rings(q);
    all.slice(1).forEach((v, i) => { const d = v.distanceTo(all[i]); assert.ok(d < PITCH * 1.12 && (d > PITCH * 0.7 || i > all.length - 6), `ring ${i} is ${d} m from the next`); });
    assert.ok(all[0].distanceTo(at(q, q.model.parts.head)) < PITCH, 'the first of them is at his neck');
    assert.ok(flat(all.at(-1), ...home(q)) < 1, `the last is ${flat(all.at(-1), ...home(q))} m from the hole`);
    assert.ok(flat(holes(q)[0], ...home(q)) < 0.01, 'that has not moved');
  } });
  const more = rings(m).length - start;
  assert.ok(more >= 11.7 / PITCH - 3, `${more} more of them`);
});

test('in the Hundred Ways it is one hole for everybody, wherever he was when he was first seen', () => {
  for (const [x, z] of [[0, 0], [6, -3], [-9, 8]]) {
    const m = beast('chase', { x: MIDDLE[0] + x, z: MIDDLE[1] + z });
    run(m, 0.5);
    const v = holes(m)[0].add(m.obj.position);
    assert.ok(flat(v, MIDDLE[0] + WAYS[0][0], MIDDLE[1] + WAYS[0][1]) < 0.01, `${v.toArray()}`);
  }
});

test('a foot that he has put down stays there while the ring that it is on goes by', () => {
  for (const [state, speed] of [['chase', 3.9], ['wander', 1.2]]) {
    const m = beast(state);
    run(m, 1.5, { speed });
    let last = null;
    let [slip, slid, stood, went] = [0, 0, 0, 0];
    run(m, 3, { speed, seen: (q) => {
      // Of the ones that go on the floor, before the hole.
      const now = feet(q).slice(20, 36).map((v) => v.add(q.obj.position));
      if (last) now.forEach((v, i) => {
        if (v.y < 0.045 && last[i].y < 0.045) { const d = flat(v, last[i].x, last[i].z); stood++; slid += d; slip = Math.max(slip, d); } else went++;
      });
      last = now;
    } });
    assert.ok(stood > 1000 && went > 300, `${stood} on the floor and ${went} off it`);
    assert.ok(slip < speed * DT * 0.6 && slid / stood < speed * DT * 0.2, `${state}: one slides ${slip} m in a frame, and all of them ${slid / stood}, of ${speed * DT}`);
  }
});

test('nothing of him that is on the floor goes through it, whatever he is about', () => {
  let i = 0;
  const watch = (name) => (m) => { if (++i % 4 === 0) assert.ok(lowest(m) > -0.14, `${name}: ${lowest(m)}`); };
  for (const name of Object.keys(SK)) for (const hp of [1, 0.4]) attack(name, (m, s) => {
    // (But what comes up through it, and goes down again: sooner, when he is hurt badly and winds up faster.)
    const comes = STORM.up[0] - (hp < 1 ? 0.24 : 0.02);
    if (name !== 'legstorm' || s < comes || s > STORM.down[1] + 0.02) watch(name)(m);
  }, { hp, goes: SK[name].lunge || 0 });
  for (const n of [0, 1, 2]) { const m = beast('idle'); until(m, n); run(m, EVERY, { seen: watch(`habit ${n}`) }); }
  for (const [state, speed] of [['chase', 3.9], ['wander', 1.2]]) {
    const m = beast(state);
    run(m, 4, { speed, seen: (q) => { q.yaw += 0.02; watch('turning')(q); } });
  }
});

test('whatever he is about, there is no more of him to be drawn than a machine can bear', () => {
  const drawn = (m) => meshes(m.model.root).filter(shown).reduce((n, o) => n + ((o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3) * (o.isInstancedMesh ? o.count : 1), 0);
  for (const name of Object.keys(SK)) {
    let most = 0;
    attack(name, (m) => { most = Math.max(most, drawn(m)); }, { hp: 0.4 });
    assert.ok(most < 290000, `${name}: ${most}`);
  }
  const m = beast('chase');
  run(m, 1.5);
  assert.ok(drawn(m) < 100000, `${drawn(m)}, hunting`);
});

test('Mandible Snap: up and back, and wide open; and shut, where the mark is', () => {
  const { off, r } = SK.mandiblesnap;
  let [up, open] = [0, 0];
  const wide = (m) => fangs(m)[0].distanceTo(fangs(m)[1]);
  attack('mandiblesnap', (m, s) => {
    if (s < 0) up = Math.max(up, at(m, m.model.parts.head).y);
    if (s < 0) open = Math.max(open, wide(m));
    if (near(s, 0.1)) {
      const [a, b] = fangs(m);
      const v = a.clone().add(b).multiplyScalar(0.5);
      assert.ok(wide(m) < 0.5, `they are ${wide(m)} m apart`);
      assert.ok(flat(v, 0, off) < r * 0.4 && v.y < 2, `and shut at ${v.toArray()}`);
    }
  });
  assert.ok(up > 4.8 && open > 2, `${up} m up, and ${open} m open`);
});

test('Coil and Crush: he runs right round you, inside the mark; then it is all drawn in, twice round', () => {
  const { r } = SK.coilcrush;
  let wide = 0;
  const m = attack('coilcrush', (q, s) => {
    const all = rings(q);
    if (near(s, -0.12)) {
      const far = all.filter((v) => flat(v) > COIL.wide * U * BIG * 0.8 && !behind(v));
      const turns = new Set(far.map((v) => Math.floor(((Math.atan2(v.x, v.z) + Math.PI) / (Math.PI * 2)) * 12)));
      assert.ok(turns.size >= 11, `there is a gap: ${[...turns]}`);
      wide = Math.max(...far.map((v) => flat(v)));
      assert.ok(wide < r, `he is ${wide} m out, of ${r}`);
    }
    if (near(s, 0.25)) {
      const n = Math.floor((COIL.round * Math.PI * 2 * COIL.tight) / SKOL.pitch) - 2;
      const coil = all.slice(0, n);
      assert.ok(coil.every((v) => flat(v) < 3.2 && flat(v) > 1.9), `${coil.map((v) => flat(v).toFixed(1))}`);
      assert.ok(coil[0].y > coil.at(-1).y + 2.5, 'one turn of him on the other');
    }
  });
  assert.ok(wide > 6.4);
  assert.ok(flat(at(m, m.model.parts.head)) < 2 && rings(m).length < 20, 'and he is back');
});

test('put off it in the middle of that, he does not vanish out of his coil', () => {
  const m = beast('chase');
  run(m, 0.9);
  m.applyServerAnimState('coilcrushwind');
  run(m, SK.coilcrush.wind);
  m.applyServerAnimState('coilcrush');
  run(m, 0.3);
  m.applyServerAnimState('chase');
  let last = rings(m)[6];
  let most = 0;
  run(m, 1.5, { seen: () => { const v = rings(m)[6]; most = Math.max(most, v.distanceTo(last)); last = v; } });
  assert.ok(most < 2.3, `one of him goes ${most} m in a frame`);
  assert.ok(rings(m).length < 20);
});

test('Trample: low, and all his legs going; and as much more of him comes out of the hole as he has gone', () => {
  const { lunge } = SK.trample;
  let [first, last, low] = [0, 0, 9];
  let drums = 0;
  attack('trample', (m, s) => {
    if (near(s, -0.7)) first = rings(m).length;
    if (s > -0.5 && s < -0.1) drums = Math.max(drums, feet(m).slice(12, 30).filter((v) => v.y > 0.4).length);
    if (s > 0.1 && s < 0.5) low = Math.min(low, at(m, m.model.parts.head).y);
    if (near(s, 0.55)) last = rings(m).length;
  }, { goes: lunge });
  assert.ok(low < 2.8, `his head is ${low} m up`);
  assert.ok(drums > 7, `${drums} of eighteen feet up at a time`);
  assert.ok(last - first > (lunge / PITCH) * 0.7, `${last - first} more rings`);
});

test('Legstorm: he comes up through the floor all round, his feet from the inside of the ring to the outside of it, and goes down again', () => {
  const { r0, r } = SK.legstorm;
  let some = 0;
  const m = attack('legstorm', (q, s) => {
    if (s < STORM.up[0] - DT || s > STORM.down[1] + DT) { assert.ok(!rings(q).some((v) => flat(v) > r0 && !behind(v)), `at ${s}`); return; }
    if (!near(s, 0.05)) return;
    const mid = rings(q).filter((v) => Math.abs(flat(v) - STORM.mid) < 0.3 && flat(v, ...home(q)) > 2.6);
    some = mid.length;
    const turns = new Set(mid.map((v) => Math.floor(((Math.atan2(v.x, v.z) + Math.PI) / (Math.PI * 2)) * 24)));
    assert.ok(turns.size >= 21, `${turns.size} of 24 ways`);
    const f = feet(q).filter((v) => v.y < 0.4 && flat(v) > 3 && !(v.z < 0 && Math.abs(v.x) < 4)).map((v) => flat(v));
    assert.ok(Math.min(...f) > r0 - 0.3 && Math.min(...f) < r0 + 2 && Math.max(...f) < r + 0.3 && Math.max(...f) > r - 2, `his feet are ${Math.min(...f)} to ${Math.max(...f)} m out, of ${r0} to ${r}`);
  });
  assert.ok(some > 35, `${some} rings of him`);
  assert.ok(rings(m).length < 20 && !m.model.parts.stones.visible);
});

test('Venom Arc: it is seen on its way up him from the hole; and it comes out down the five lines, as far and as wide as they are', () => {
  const { arms, spread, w, l } = SK.venomarc;
  const lit = [];
  const C = new THREE.Color();
  let far = 0;
  attack('venomarc', (m, s) => {
    const { seams, pools: o, drops } = m.model.parts;
    if (s > -0.8 && s < -0.15) {
      let [best, most] = [0, 0];
      for (let i = 0; i < seams[0].count + seams[1].count; i++) { seams[i % 2].getColorAt(i >> 1, C); if (C.g > most) [best, most] = [i, C.g]; }
      if (most > 0.7 && lit.at(-1) !== best) lit.push(best);
    }
    if (s < SPILL.out[0] || s > SPILL.lies[1]) assert.ok(!o.visible && !drops.visible, `at ${s}`);
    if (near(s, 0.6)) {
      assert.equal(o.count, arms * SPILL.at.length);
      for (let k = 0; k < arms; k++) {
        const a = (k - (arms - 1) / 2) * spread;
        const line = SPILL.at.map((_, i) => of(m, o, k * SPILL.at.length + i));
        for (const v of line) assert.ok(Math.abs(v.x * Math.cos(a) - v.z * Math.sin(a)) < 0.05 && v.y < 0.4, `line ${k}: ${v.toArray()}`);
        const wide = of(m, o, k * SPILL.at.length, 11).distanceTo(line[0]);
        assert.ok(wide > w * 0.36 && wide < w * 0.55, `${wide} m of ${w / 2}`);
        assert.ok(flat(line.at(-1)) + wide < l + 0.3 && flat(line.at(-1)) + wide > l - 1.2, `it ends ${flat(line.at(-1)) + wide} m out, of ${l}`);
      }
    }
    if (s > 0 && drops.visible) far = Math.max(far, ...there(drops).map((i) => flat(of(m, drops, i))));
  });
  assert.ok(lit.length >= 6 && lit.every((n, i) => !i || n < lit[i - 1]), `up him, ring by ring: ${lit}`);
  assert.ok(far > l * 0.7 && far < l + 0.6, `${far} m of ${l}`);
});

test('there is more of him going by on one side while he waits; none when he hunts; and on both sides, and fast, when he is hurt badly', () => {
  const ways = (m) => holes(m).length;
  /** How fast one of the rings of him beside him goes. */
  const goes = (m) => { const q = rings(m).filter((v) => v.y > 3 && v.y < 5 && Math.abs(v.x) > 7)[0]; run(m, DT); return Math.min(...rings(m).map((v) => v.distanceTo(q))) / DT; };
  const m = beast('idle');
  until(m, 0);
  run(m, 2);
  assert.equal(ways(m), 3);
  const slow = goes(m);
  m.applyServerAnimState('chase');
  run(m, 2.5);
  assert.equal(ways(m), 1);
  assert.ok(rings(m).length < 20);
  m.hp = m.maxHp * 0.4;
  run(m, 3);
  assert.equal(ways(m), 5);
  const fast = goes(m);
  assert.ok(slow > 0.5 && slow < 3 && fast > slow * 2, `${slow} and ${fast} m/s`);
});

test('left alone he draws a feeler through his fangs; or counts his legs, from the last of them to the first, and then again', () => {
  const m = beast('idle');
  until(m, 1);
  const off = [];
  run(m, EVERY, { seen: () => {
    if (into(m) < 0.25 || into(m) > 0.8) return;
    const { beads, head } = m.model.parts;
    const mouth = at(m, head, 0, -4.4, 15.6);
    off.push(Math.min(...Array.from({ length: 15 }, (_, i) => of(m, beads, 15 + i).distanceTo(mouth))));
  } });
  assert.ok(off.length > 200 && Math.max(...off) < 0.45, `it is ${Math.max(...off)} m from them`);
  const q = beast('idle');
  until(q, 2);
  const told = [];
  let turned = 0;
  run(q, EVERY, { seen: () => {
    turned = Math.max(turned, q.model.parts.head.rotation.y);
    // (Those that he has on the floor.)
    const f = feet(q).slice(8, 24);
    const best = f.reduce((a, v, i) => (v.y > f[a].y ? i : a), 0);
    if (f[best].y > 1.2) told.push([into(q), best >> 1]);
  } });
  assert.ok(turned > 0.9, 'he looks back at them');
  for (const [a, b] of [TELLS.slice(0, 2), TELLS.slice(2)]) {
    const t = told.filter(([u]) => u > a && u < b).map(([, n]) => n);
    assert.ok(t.length > 50 && t[0] > t.at(-1) + 4, `${t[0]} to ${t.at(-1)}`);
    assert.ok(t.every((n, i) => !i || n <= t[i - 1]), 'one after the other');
  }
});

test('or goes down a hole before him and comes out of the one behind, after his own tail', () => {
  const m = beast('idle');
  until(m, 3);
  const seen = [];
  run(m, EVERY, { seen: () => {
    const { head, end } = m.model.parts;
    const now = `${head.visible ? (at(m, head).z > 0 ? 'head before' : 'head behind') : ''}${end.visible ? `${head.visible ? ', ' : ''}${at(m, end).z > 0 ? 'end before' : 'end behind'}` : ''}`;
    if (seen.at(-1) !== now) seen.push(now);
    if (head.visible && at(m, head).y < 0.6) assert.ok(Math.min(...holes(m).map((v) => flat(v, at(m, head).x, at(m, head).z))) < 1.5, 'he goes through the floor only where there is a hole');
  } });
  const order = ['head before', '', 'end behind', 'head behind, end before', 'head before'];
  let i = 0;
  for (const s of seen) if (s === order[i]) i++;
  assert.equal(i, order.length, seen.join(' | '));
  assert.ok(LOOP.all * U * BIG > 40, 'and there is a great deal of him in between');
  run(m, 0.5);
  assert.ok(rings(m)[0].distanceTo(at(m, m.model.parts.head)) < PITCH);
  // A hunter comes in the middle of it.
  const q = beast('idle');
  until(q, 3);
  run(q, EVERY * 0.45);
  assert.ok(!q.model.parts.head.visible);
  q.applyServerAnimState('chase');
  run(q, 1.2);
  assert.ok(q.model.parts.head.visible && flat(at(q, q.model.parts.head)) < 2 && !q.model.parts.end.visible && rings(q).length < 34, 'he is there');
});

test('or his other end comes up, and they do not know each other', () => {
  const m = beast('idle');
  until(m, 4);
  let [close, shy, bit] = [9, 0, 9];
  run(m, EVERY, { seen: () => {
    const { head, end } = m.model.parts;
    const u = into(m);
    const face = at(m, head, 0, 0, 10);
    if (u > 0.44 && u < MEET.shy) { assert.ok(end.visible); close = Math.min(close, at(m, end).distanceTo(face)); }
    if (u > MEET.shy + 0.01 && u < MEET.bites - 0.02) shy = Math.max(shy, at(m, head).y);
    if (Math.abs(u - MEET.bites - 0.02) < 0.002) { bit = flat(face, MEET.hole[0] * U * BIG, MEET.hole[1] * U * BIG); assert.ok(!end.visible || at(m, end).y < 0.6, 'it has gone'); }
  } });
  assert.ok(close < 3, `they are ${close} m apart`);
  assert.ok(shy > 4, `he starts back, ${shy} m up`);
  assert.ok(bit < 3, `and bites ${bit} m from where it was`);
});

test('struck down he cries, and falls; the rest of him hears of it ring by ring; and his other end comes, and finds him, and lies down', () => {
  const m = beast('chase', { hp: 0.4 });
  run(m, 2);
  const { parts: p } = m.model;
  const low = at(m, p.head).y;
  Object.assign(m, { dead: true, deadT: 0, deadFlags: {}, deadSide: 1, hvy: 0, loot: [], keepBody: true });
  const C = new THREE.Color();
  const lamp = (i) => { p.seams[i % 2].getColorAt(i >> 1, C); return C.b; };
  let [cried, i, up] = [0, 0, 0];
  const dark = [];
  run(m, DONE.gone - 0.05, { seen: () => {
    const u = m.deadT;
    if (u < DONE.cries) cried = Math.max(cried, at(m, p.head).y);
    if (u > DONE.falls[1] + 0.3) assert.ok(at(m, p.head).y < 1.4, `at ${u} his head is ${at(m, p.head).y} m up`);
    [1, 6, 11].forEach((n, k) => { if (u > DONE.hears[0] - 0.1 && dark[k] == null && lamp(n) < 0.05) dark[k] = u; });
    if (u < DONE.comes[0]) assert.ok(!p.end.visible);
    if (p.end.visible) up = Math.max(up, at(m, p.end).y);
    if (++i % 3 === 0 && (u < DONE.comes[0] || u > DONE.comes[1])) assert.ok(lowest(m) > -0.14, `at ${u}: ${lowest(m)}`);
  } });
  assert.ok(cried > low + 1.2, `his head goes from ${low} to ${cried} m up`);
  assert.ok(dark.length === 3 && dark[1] > dark[0] + 0.15 && dark[2] > dark[1] + 0.15, `they go out at ${dark}`);
  assert.ok(up > 4, `it comes ${up} m up`);
  assert.ok(at(m, p.end).y < 1.4 && at(m, p.end).distanceTo(at(m, p.head)) < 3, `and lies ${at(m, p.end).distanceTo(at(m, p.head))} m from his head`);
  assert.ok(p.eyes.color.r < 0.15 && p.rear.color.r < 0.2);
});
