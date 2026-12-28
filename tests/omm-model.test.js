import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import * as THREE from 'three';
import { GREAT_BOSSES } from '../src/data/greatBosses.js';
import { glance } from '../src/entities/beastMoves.js';
import { JOINT_TYPES } from '../src/entities/limbJoints.js';
import { Monster, MONSTER_BUILDERS } from '../src/entities/monsters.js';
import { DONE, FROTH, STANDS } from '../src/entities/omm.js';
import { EGG, OMM } from '../src/entities/ommForm.js';

/** Omm's body (src/entities/ommForm.js) and how it moves (src/entities/omm.js). */
const TYPE = 'omm';
const U = 0.05;
const { skills: SK, scale: BIG } = GREAT_BOSSES[TYPE];
const EVERY = 12;
const DT = 1 / 60;
// It keeps World 1's time: here it runs with the frames.
const realNow = Date.now;
let clock = 1e9;
Date.now = () => clock;
after(() => { Date.now = realNow; });
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const quiet = () => new Proxy({}, { get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : () => ({ mesh: new THREE.Object3D() })) });
/** Omm as World 1 drives it, with nothing round it but flat ground and a hunter. */
function grub(state = 'chase', { hp = 1, id = 'm1' } = {}) {
  const m = new Monster({
    scene: new THREE.Scene(), monsters: [], fx: quiet(), vfx: quiet(), audio: quiet(), hud: quiet(), time: 0,
    shake() {}, punch() {}, slowmo() {}, spawnProjectile() {}, screenOf: () => [0, 0, false],
    world: { heightAt: () => 0, isWater: () => false, resolve: () => false, playable: () => true, clampToZone: (x, z) => [x, z], realm: 'over', canStep: () => true },
    player: { pos: { x: 0, y: 0, z: 9 }, dead: false },
  }, TYPE, 0, 0);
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
/** One of its attacks from the first moment until it is itself again: `seen(m, s)`, s seconds from the landing. `goes`: how far World 1 takes it meanwhile. */
function attack(name, seen, { goes = 0, ...how } = {}) {
  const m = grub('chase', how);
  run(m, 0.9);
  let s = -SK[name].wind;
  for (const [state, secs] of [[`${name}wind`, SK[name].wind], [name, SK[name].strike], ['recover', 0.55], ['chase', 1.2]]) {
    m.stateN++;
    m.applyServerAnimState(state);
    run(m, secs, { speed: state === name ? goes / secs : 0, seen: () => seen(m, (s += DT)) });
  }
  return m;
}
/** Runs it on to the first stretch in which the habit `n` is what it does, by the dice every screen throws. */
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
/** The lowest there is of it to be seen: of the many that are drawn at once, by their own corners. */
const lowest = (m) => Math.min(...meshes(m.model.root).filter(shown).map((o) => {
  if (!o.isInstancedMesh) return box(o).min.y;
  const { array: a } = o.geometry.attributes.position;
  let low = 9;
  for (let i = 0; i < o.count; i++) {
    o.getMatrixAt(i, W);
    if (Math.abs(W.determinant()) < 1e-6) continue;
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
/** How far the end of the shell is from where that broke off; the middle of its mouth; and whether all of it is in the egg. */
const lidOff = (m) => at(m, m.model.parts.cap).distanceTo(at(m, m.model.parts.egg, 0, 0, EGG.broken));
const mouth = (m) => at(m, m.model.parts.head, ...OMM.mouth);
const inside = (m) => m.model.parts.rolls.every((o) => { const v = m.model.parts.egg.worldToLocal(o.g.getWorldPosition(V())).divideScalar(U); return Math.hypot(v.x / EGG.r, v.y / EGG.r, v.z / (v.z < 0 ? EGG.back : EGG.fore)) < 1; });

test('Omm is a grub in the half of an egg, with the other half on its head, and has a bucket', () => {
  const [a, b] = [MONSTER_BUILDERS[TYPE](), MONSTER_BUILDERS[TYPE]()];
  const [one, two] = [meshes(a.root), meshes(b.root)];
  assert.ok(one.length < 60, `${one.length} meshes`);
  assert.ok(!JOINT_TYPES.includes(TYPE), 'its joints are its own');
  const p = a.parts;
  assert.deepEqual([p.rolls.length, p.arms.length, p.shards.length, p.tails.length, p.buds.length], [7, 6, 5, 2, 2]);
  assert.equal(new Set([...p.rolls, ...b.parts.rolls].map((o) => o.spot)).size, 14, 'every roll is lit by itself');
  assert.ok(one.filter((m, i) => m.geometry !== two[i].geometry).length <= 4, 'the carving is shared, but for what bends');
  assert.ok([p.bubble, p.drops, p.slicks, p.pools, p.wave, ...p.buds].every((o) => !o.visible), 'and nothing is lying about');
  const size = (o) => { const v = box(o).getSize(V()); return [v.x, v.y, v.z]; };
  assert.ok(size(p.cap).every((n) => n < 1.8) && size(p.egg)[0] > 1.6, 'an egg that it fits');
});

test('it goes as grubs do: the egg stands where it is while the front of it reaches out, and then that is hauled after', () => {
  const m = grub('chase');
  run(m, 1.2, { speed: 2.5 });
  const { egg, head, rolls, bucket } = m.model.parts;
  let [stood, slid, hauled] = [0, 0, 0];
  let last = null;
  const [long, high] = [[], []];
  run(m, 5, { speed: 2.5, seen: () => {
    const z = egg.getWorldPosition(V()).z;
    const f = m.omm.gone % 1;
    if (last != null && f > 0.02 && f < STANDS - 0.01) { stood++; slid = Math.max(slid, Math.abs(z - last)); }
    if (last != null && f > STANDS + 0.1 && f < 0.9) hauled = Math.max(hauled, (z - last) / DT);
    last = z;
    long.push(at(m, head).z - at(m, egg).z);
    high.push(at(m, rolls[3].g).y);
    assert.ok(at(m, bucket).z > at(m, head).z + 1 && at(m, bucket).y < 0.2, 'it pushes the bucket before it');
  } });
  assert.ok(stood > 100 && slid < 0.004, `it slides ${slid} m a frame`);
  assert.ok(hauled > 4, `and then goes at ${hauled} m/s`);
  assert.ok(Math.max(...long) - Math.min(...long) > 2, `it is ${Math.min(...long)} to ${Math.max(...long)} m long`);
  assert.ok(Math.max(...high) - Math.min(...high) > 1, 'and has a hump in it when it is short');
});

test('nothing of it goes through the floor, whatever it is about', () => {
  let i = 0;
  const watch = (name) => (m) => { if (++i % 4 === 0) assert.ok(lowest(m) > -0.12, `${name}: ${lowest(m)}`); };
  for (const name of Object.keys(SK)) for (const hp of [1, 0.4]) attack(name, watch(name), { hp, goes: SK[name].lunge || 0 });
  for (const n of [1, 2, 3, 4]) { const m = grub('idle'); until(m, n); run(m, EVERY, { seen: watch(`habit ${n}`) }); }
  for (const [state, speed] of [['chase', 2.5], ['wander', 1]]) {
    const m = grub(state);
    run(m, 4, { speed, seen: (q) => { q.yaw += 0.02; watch('turning')(q); } });
  }
});

test('Bellyflop: up on end, with its bucket; and then it is flat, the length of the mark', () => {
  const { off, r } = SK.bellyflop;
  let up = 0;
  attack('bellyflop', (m, s) => {
    const { head, rolls, bucket } = m.model.parts;
    if (s < 0) up = Math.max(up, at(m, head).y);
    if (near(s, -0.1)) assert.ok(at(m, bucket).distanceTo(at(m, head)) < 3 && at(m, bucket).y > 5, 'the bucket is up there with it');
    if (near(s, 0.05)) {
      assert.ok(at(m, head).y < 2, `its head is ${at(m, head).y} m up`);
      const ends = [at(m, head, 0, 0, 12).z, at(m, rolls[3].g).z];
      assert.ok(ends[0] > off + 1 && ends[0] < off + r + 0.2, `it reaches ${ends[0]} m`);
      assert.ok(rolls.every((o) => at(m, o.g).y < 2.6), 'and all of it is down');
    }
  });
  assert.ok(up > 6, `${up} m up`);
});

test('Acid Belch: a light goes up the length of it; and it comes out down the three lines, as far and as wide as they are', () => {
  const { arms, spread, w, l } = SK.acidbelch;
  const lit = [];
  let far = 0;
  attack('acidbelch', (m, s) => {
    const { rolls, slicks: o, drops } = m.model.parts;
    if (s > -0.8 && s < -0.1) {
      const best = rolls.reduce((a, q, i) => (q.spot.color.r > rolls[a].spot.color.r ? i : a), 0);
      if (lit.at(-1) !== best) lit.push(best);
    }
    if (s < -0.1 || s > 1.6) assert.ok(!o.visible && !drops.visible, `at ${s}`);
    if (near(s, 0.5)) {
      assert.equal(there(o).length, arms);
      for (let k = 0; k < arms; k++) {
        const a = (k - (arms - 1) / 2) * spread;
        const end = of(m, o, k, 0, 0, OMM.slick[1]);
        assert.ok(flat(end, Math.sin(a) * l, Math.cos(a) * l) < 0.3, `line ${k} ends at ${end.toArray()}`);
        const wide = of(m, o, k, OMM.slick[0], 0, 20).distanceTo(of(m, o, k, -OMM.slick[0], 0, 20));
        assert.ok(Math.abs(wide - w) < 0.3, `${wide} m wide`);
      }
    }
    if (s > 0 && drops.visible) far = Math.max(far, ...there(drops).map((i) => flat(of(m, drops, i))));
  });
  assert.ok(lit.length >= 4 && lit.every((n, i) => !i || n > lit[i - 1]), `up it, roll by roll: ${lit}`);
  assert.ok(far > l * 0.8 && far < l + 0.4, `${far} m of ${l}`);
});

test('Rollover: it goes in, and the lid on; and the egg goes over the ground as a wheel does, with all of it inside', () => {
  const { lunge } = SK.rollover;
  let [turned, slip, last] = [0, 0, null];
  const m = attack('rollover', (q, s) => {
    const { egg, rolls, head } = q.model.parts;
    if (s > -0.2 && s < 0.6) {
      assert.ok(lidOff(q) < 0.1, `at ${s} the lid is ${lidOff(q)} m off`);
      assert.ok(inside(q) && !head.visible && rolls.every((o) => !o.g.visible), `at ${s} there is something of it outside`);
    }
    if (s > 0.02 && s < 0.62) {
      const z = egg.getWorldPosition(V()).z;
      if (last && s > 0.12 && s < 0.45) slip = Math.max(slip, Math.abs((egg.rotation.z - last.a) * EGG.r * U * BIG / (z - last.z) - 1));
      last = { z, a: egg.rotation.z };
      turned = Math.max(turned, egg.rotation.z);
      assert.ok(Math.abs(at(q, egg, 0, 0, 10).x - at(q, egg).x) > 1.2, 'it is broadside');
    }
  }, { goes: lunge });
  assert.ok(turned > 5.5, `it is turned ${turned}`);
  assert.ok(slip < 0.8, `and slips ${slip} of the way that it goes`);
  assert.ok(lidOff(m) > 2 && Math.abs(m.model.parts.egg.rotation.z) < 0.1 && m.model.parts.head.visible, 'and out it comes again');
});

test('Spit Pools: up, and down on the six places, and each of them is a pool as big as its mark', () => {
  const { n, out, r } = SK.spitpools;
  let top = 0;
  attack('spitpools', (m, s) => {
    const { pools: o, drops } = m.model.parts;
    if (s < -0.1 && drops.visible) top = Math.max(top, ...there(drops).map((i) => of(m, drops, i).y));
    if (near(s, 0.3)) {
      assert.ok(o.visible);
      for (let i = 0; i < n; i++) {
        const v = of(m, o, i);
        const a = (i * Math.PI * 2) / n;
        assert.ok(flat(v, Math.sin(a) * out, Math.cos(a) * out) < 0.05 && v.y < 0.2, `pool ${i} at ${v.toArray()}`);
        const wide = of(m, o, i, 20).distanceTo(v);
        assert.ok(wide > r * 0.9 && wide < r * 1.05, `${wide} m of ${r}`);
      }
    }
    if (s > 1.5) assert.ok(!o.visible && !drops.visible);
  });
  assert.ok(top > 6, `it goes ${top} m up`);
});

test('The Quiver: it draws itself together, and shakes; and that runs out from where the ring begins to where it stops', () => {
  const { r0, r } = SK.quiver;
  let [short, still, last, shook] = [99, 0, 0, 0];
  attack('quiver', (m, s) => {
    const { head, egg, wave } = m.model.parts;
    if (s < -0.1 && s > -0.4) { short = Math.min(short, at(m, head).z - at(m, egg).z); still = Math.max(still, m.omm.S.jell); }
    if (s > 0 && s < 0.6) shook = Math.max(shook, m.omm.S.jell);
    if (!wave.visible) return;
    const far = flat(at(m, wave, 20));
    assert.ok(far > r0 - 0.3 && far < r, `at ${s} it is ${far} m out`);
    assert.ok(far >= last - 1e-6, 'and never back');
    last = far;
  });
  const m = grub('chase');
  run(m, 2);
  assert.ok(short < at(m, m.model.parts.head).z - at(m, m.model.parts.egg).z - 0.7, `${short} m`);
  assert.ok(still < 0.2 && shook > 1.6, `it holds its breath (${still}), and lets go (${shook})`);
  assert.ok(last > r - 0.8, `it gets to ${last} m`);
});

test('hurt badly it begins to hatch: the shell lifts, there is light under that, and two wet wings', () => {
  const m = grub('chase');
  run(m, 1);
  const { shards, yolk, buds } = m.model.parts;
  const out = () => shards.map((g) => g.position.distanceTo(V(...g.userData.at).multiplyScalar(U)) / U);
  assert.ok(Math.max(...out()) < 0.2 && yolk.color.r < 0.2 && buds.every((g) => !g.visible), 'whole');
  m.hp = m.maxHp * 0.4;
  run(m, 2);
  assert.ok(Math.min(...out()) > 1 && yolk.color.r > 0.5 && buds.every((g) => g.visible && g.scale.x > 0.9), `${out()}`);
});

test('left alone it chews its bucket; or blows a bubble, that bursts', () => {
  const m = grub('idle');
  run(m, 1);
  assert.ok(at(m, m.model.parts.bucket).y < 0.1, 'it stands on the floor');
  until(m, 1);
  const bit = [];
  run(m, EVERY, { seen: () => { if (into(m) > 0.3 && into(m) < 0.75) bit.push(at(m, m.model.parts.bucket, 0, OMM.bucket.high, 0).distanceTo(mouth(m))); } });
  assert.ok(bit.length > 200 && Math.max(...bit) < 1.6, `the rim of it is ${Math.max(...bit)} m from its mouth`);
  const q = grub('idle');
  until(q, 2);
  const big = [];
  let burst = false;
  run(q, EVERY, { seen: () => {
    const { bubble, drops } = q.model.parts;
    if (bubble.visible) { big.push(bubble.scale.x); assert.ok(at(q, bubble).distanceTo(mouth(q)) < 1.6, 'it is at its mouth'); }
    if (into(q) > FROTH[2] + 0.005) { assert.ok(!bubble.visible); burst ||= drops.visible; }
  } });
  assert.ok(big.at(-1) > 1.1 && big[0] < 0.4 && burst, `from ${big[0]} to ${big.at(-1)}`);
});

test('or goes in and rocks itself, and the bucket is where it was; or has heard something, and looks for it, that cannot see', () => {
  const m = grub('idle');
  until(m, 3);
  const over = [];
  let had = null;
  run(m, EVERY, { seen: () => {
    if (into(m) < 0.3 || into(m) > 0.84) return;
    over.push(m.model.parts.egg.rotation.z);
    assert.ok(lidOff(m) < 0.1 && inside(m), 'it is shut');
    had ||= at(m, m.model.parts.bucket);
    assert.ok(at(m, m.model.parts.bucket).distanceTo(had) < 0.02, 'and the bucket stands where it stood');
  } });
  assert.ok(Math.max(...over) > 0.2 && Math.min(...over) < -0.2, `it rocks from ${Math.min(...over)} to ${Math.max(...over)}`);
  const q = grub('idle');
  until(q, 0);
  run(q, 3);
  const low = at(q, q.model.parts.head).y;
  until(q, 4);
  const [side, high] = [[], []];
  run(q, EVERY, { seen: () => { if (into(q) > 0.2 && into(q) < 0.8) { side.push(mouth(q).x); high.push(at(q, q.model.parts.head).y); } } });
  assert.ok(Math.min(...high) > low + 0.8, `its head is ${Math.min(...high)} m up, and was ${low}`);
  assert.ok(Math.max(...side) > 1 && Math.min(...side) < -1, `${Math.min(...side)} to ${Math.max(...side)}`);
});

test('struck down it cries, and goes back in, and the lid goes on; the light in there beats twice, and the bucket is left outside', () => {
  const m = grub('chase', { hp: 0.4 });
  run(m, 2);
  const { parts: p, mat } = m.model;
  const low = at(m, p.head).y;
  Object.assign(m, { dead: true, deadT: 0, deadFlags: {}, deadSide: 1, hvy: 0, loot: [], keepBody: true });
  let [cried, beats, was, i] = [0, 0, 0, 0];
  run(m, DONE.gone - 0.05, { seen: () => {
    const u = m.deadT;
    if (u < DONE.cries) cried = Math.max(cried, at(m, p.head).y);
    const lit = p.shell.emissive.r;
    if (lit > 0.2 && was <= 0.2) beats++;
    was = lit;
    assert.ok(mat.emissive.r < 1e-6, 'nothing shines on the bucket');
    if (u > DONE.lid + 0.1) assert.ok(lidOff(m) < 0.12 && inside(m) && p.arms.every((a) => !a.g.visible), `at ${u} the lid is ${lidOff(m)} m off`);
    if (++i % 3 === 0) assert.ok(lowest(m) > -0.12, `at ${u}: ${lowest(m)}`);
  } });
  assert.ok(cried > low + 1, `its head goes from ${low} to ${cried} m up`);
  assert.equal(beats, 2);
  assert.ok(p.shell.emissive.r < 0.01 && p.yolk.color.r < 0.05, 'and it is out');
  assert.ok(p.bucket.visible && at(m, p.bucket).z > at(m, p.egg).z + 4 && at(m, p.bucket).y < 0.1);
  assert.ok(p.buds.every((g) => !g.visible), 'and it is whole again');
});
