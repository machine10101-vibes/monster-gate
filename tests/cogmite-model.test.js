import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import * as THREE from 'three';
import { GRAND_MOBS } from '../src/data/grandBosses.js';
import { glance } from '../src/entities/beastMoves.js';
import { COG, COG_U as U } from '../src/entities/grand/cogmiteForm.js';
import { AIRS, BLOWS, DONE, FEELS, TRIMS, WINDS } from '../src/entities/grand/mobs/cogmite.js';
import { JOINT_TYPES } from '../src/entities/limbJoints.js';
import { Monster, MONSTER_BUILDERS } from '../src/entities/monsters.js';

const COGMITE = 'cogmite';
const { scale: BIG } = GRAND_MOBS[COGMITE];
const DT = 1 / 60;
const TAU = Math.PI * 2;
// It keeps World 1's time: here that runs with the frames.
const realNow = Date.now;
let clock = 1e9;
Date.now = () => clock;
after(() => { Date.now = realNow; });
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const quiet = () => new Proxy({}, { get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : () => ({ mesh: new THREE.Object3D() })) });
/** A Cogmite as World 1 drives it, with nothing round it but flat ground and a hunter. */
function mite(state = 'chase', id = 'm1') {
  const m = new Monster({
    scene: new THREE.Scene(), monsters: [], fx: quiet(), vfx: quiet(), audio: quiet(), hud: quiet(), time: 0,
    shake() {}, punch() {}, slowmo() {}, spawnProjectile() {}, screenOf: () => [0, 0, false],
    world: { heightAt: () => 0, isWater: () => false, resolve: () => false, playable: () => true, clampToZone: (x, z) => [x, z], realm: 'over', canStep: () => true },
    player: { pos: { x: 0, y: 0, z: 9 }, dead: false },
  }, COGMITE, 0, 0);
  Object.assign(m, { spawnT: 0, yaw: 0, vyaw: 0, prevYaw: 0, phase: 0, t: 0, serverAuthoritative: true, serverId: id, stateN: 1, y: 0 });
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
/** The number World 1 has to be at for the dice to give the blow `name`. */
function numberOf(name) {
  for (let n = 1; n < 60; n++) {
    const m = mite();
    m.stateN = n;
    m.applyServerAnimState('windup');
    if (m.state === `${name}wind`) return n;
  }
  return assert.fail(`World 1 never gives it a ${name}`);
}
/** One of its blows, from its first moment until it is itself again: `seen(m, s)`, s seconds from the landing. */
function blow(name, seen) {
  const n = numberOf(name);
  const m = mite();
  run(m, 0.7);
  m.stateN = n - 1;
  for (const [state, secs] of [['windup', 0.55], ['attack', 0.35], ['recover', 0.7]]) {
    m.stateN++;
    m.applyServerAnimState(state);
    run(m, secs, { seen: () => { if (m.clockwork.s !== null) seen(m, m.clockwork.s); } });
  }
  m.applyServerAnimState('chase');
  run(m, 1);
  return m;
}
/** Runs it on to the first stretch in which the habit `n` is what it does, by the dice every screen throws: they are five seconds ahead of it. */
const EVERY = 7;
function until(m, n) {
  let from = EVERY;
  while (Math.floor(glance(m, from + 0.1, EVERY).what * 0.999 * 5) !== n) from += EVERY;
  run(m, from - 5 - m.t);
  return EVERY;
}
const meshes = (root) => { const out = []; root.traverse((o) => o.isMesh && out.push(o)); return out; };
const shown = (o) => { for (let n = o; n; n = n.parent) if (!n.visible) return false; return true; };
const W = new THREE.Matrix4();
/** How far over the floor the lowest of it is that is to be seen: of its legs, that are drawn eight at once, by their own corners. */
const lowest = (m) => Math.min(...meshes(m.model.root).filter(shown).map((o) => {
  const { array: a } = o.geometry.attributes.position;
  let low = 9;
  for (let i = 0; i < (o.isInstancedMesh ? o.count : 1); i++) {
    if (o.isInstancedMesh) o.getMatrixAt(i, W); else W.identity();
    const e = W.premultiply(o.matrixWorld).elements;
    for (let k = 0; k < a.length; k += 3) low = Math.min(low, e[1] * a[k] + e[5] * a[k + 1] + e[9] * a[k + 2] + e[13]);
  }
  return low;
})) - m.y;
const parts = (m) => m.model.parts;
/** The point (x, y, z) of `o`, in its own units, from where it stands: metres of the world. */
const at = (m, o, x = 0, y = 0, z = 0) => o.localToWorld(V(x, y, z).multiplyScalar(U)).sub(m.obj.position);
const toe = (m, i) => { const [, , claw] = m.model.legs; claw.getMatrixAt(i, W); return claw.localToWorld(V(COG.claw * U, 0, 0).applyMatrix4(W)).sub(m.obj.position); };
const each = (n, f) => Array.from({ length: n }, (_, i) => f(i));
/** Which way up it is: 1 on its feet, -1 on its back. */
const upright = (m) => V(0, 1, 0).transformDirection(parts(m).body.matrixWorld).y;
const nose = (m) => V(0, 0, 1).transformDirection(parts(m).body.matrixWorld).y;
const gap = (m) => at(m, parts(m).cutters[0], 0, 0, 9).distanceTo(at(m, parts(m).cutters[1], 0, 0, 9));
const open = (m) => Math.abs(parts(m).cases[0].rotation.y);

test('a Cogmite has eight feet on the floor, a wheel up out of its back, a face on its belly, and nothing in hand', () => {
  const [a, b] = [MONSTER_BUILDERS[COGMITE](), MONSTER_BUILDERS[COGMITE]()];
  const [one, two] = [meshes(a.root), meshes(b.root)];
  assert.ok(one.length < 32, `${one.length} meshes`);
  assert.ok(!JOINT_TYPES.includes(COGMITE), 'it has no wrists for the shared joints');
  for (const k of ['body', 'head', 'great', 'crown', 'lids', 'glass', 'work']) assert.ok(meshes(a.parts[k]).length, k);
  for (const k of ['cases', 'hands', 'feelers', 'cutters']) assert.ok(a.parts[k].length === 2 && a.parts[k].every((o) => meshes(o).length), k);
  assert.equal(a.legs[0].count, 8);
  assert.ok(one.every((m, i) => m.geometry === two[i].geometry), 'the carving is shared');
  assert.ok(a.fire !== b.fire && a.mat !== b.mat, 'each has its own light');
  const m = mite('idle');
  run(m, 0.3);
  const p = parts(m);
  assert.ok(!p.work.visible, 'and it has nothing out');
  for (let i = 0; i < 8; i++) {
    const v = toe(m, i);
    assert.ok(Math.abs(v.y) < 0.05 && v.x * (i % 2 ? -1 : 1) > 0.25, `foot ${i} is on the floor, on its own side: ${v.toArray()}`);
  }
  assert.ok(at(m, p.great).y + COG.teeth * U * BIG > new THREE.Box3().setFromObject(p.head, true).max.y + 0.1, 'the wheel is the top of it');
  assert.ok(at(m, p.hands[0]).y < at(m, p.body).y && upright(m) > 0.95, 'and its hands are underneath');
});

test('a foot that is put down stays where it is until it is lifted, and four stand while four go', () => {
  for (const [state, speed] of [['wander', 1], ['chase', 4.1]]) {
    const m = mite(state);
    run(m, 1, { speed });
    const from = m.clockwork.trod;
    let was = null;
    let [slid, least] = [0, 8];
    run(m, 2, { speed, seen: () => {
      const now = each(8, (i) => ({ down: m.clockwork.feet[i].u >= 1, v: toe(m, i).add(m.obj.position) }));
      least = Math.min(least, now.filter((f) => f.down).length);
      if (was) now.forEach((f, i) => { if (f.down && was[i].down) slid = Math.max(slid, f.v.distanceTo(was[i].v)); });
      was = now;
    } });
    assert.ok(slid < 0.012, `${state}: a foot slid ${slid.toFixed(3)} m in a frame`);
    assert.ok(least >= 3, `${state}: it stood on ${least}`);
    assert.ok(m.clockwork.trod - from >= 6, `${state}: ${m.clockwork.trod - from} steps in two seconds`);
    assert.ok(lowest(m) > -0.05, `${state}: ${lowest(m).toFixed(2)} m in the floor`);
  }
});

test('standing still it ticks: the wheel goes round by a tooth, and waits', () => {
  const m = mite('idle');
  until(m, 0);
  const turns = [];
  let was = parts(m).great.rotation.x;
  run(m, 3, { seen: () => { const now = parts(m).great.rotation.x; turns.push(now - was); was = now; } });
  const waits = turns.filter((v) => Math.abs(v) < 0.002).length / turns.length;
  assert.ok(waits > 0.6 && waits < 0.9, `it waits ${waits.toFixed(2)} of the time`);
  const all = turns.reduce((a, b) => a + b, 0) / (TAU / 18);
  assert.ok(all > 5 && all < 7.5, `${all.toFixed(1)} teeth in three seconds`);
});

test('World 1 gives it all three of its blows, and two screens the same one', () => {
  const seen = new Set();
  for (let n = 1; n < 60; n++) {
    const [a, b] = [mite('chase', 'k7'), mite('chase', 'k7')].map((m) => { m.stateN = n; m.applyServerAnimState('windup'); return m.state; });
    assert.equal(a, b);
    seen.add(a);
  }
  assert.deepEqual([...seen].sort(), Object.keys(BLOWS).map((k) => `${k}wind`).sort());
});

test('the bite: it rears until its face is seen, and shuts its cutters twice', () => {
  let [rears, front, wide, bites] = [0, 0, 0, 0];
  let shut = false;
  let reach = 0;
  blow('bite', (m, s) => {
    const g = gap(m);
    if (s < 0) { rears = Math.max(rears, nose(m)); front = Math.max(front, toe(m, 0).y); wide = Math.max(wide, g); }
    if (s > -0.08 && s < 0.3) {
      // Shut, and not before it has been open again.
      if (g < 0.25 * BIG && !shut) { bites++; shut = true; } else if (g > 0.36 * BIG) shut = false;
      reach = Math.max(reach, at(m, parts(m).cutters[0], 0, 0, 9).z);
    }
  });
  assert.ok(rears > 0.5, `it rears ${rears.toFixed(2)}`);
  assert.ok(front > 0.5 * BIG, `its front feet come ${front.toFixed(2)} m up`);
  assert.ok(wide > 0.5 * BIG, `its cutters open ${wide.toFixed(2)} m`);
  assert.equal(bites, 2);
  assert.ok(reach > 1.2 * BIG, `and reach ${reach.toFixed(2)} m`);
});

test('the pounce: flat on the floor, and off it with its cases open', () => {
  let [low, high, up, wide] = [9, 0, 0, 0];
  blow('pounce', (m, s) => {
    const y = at(m, parts(m).body).y;
    if (s < -0.12) low = Math.min(low, y);
    else if (s < 0.02) { high = Math.max(high, y); up = Math.max(up, Math.min(...each(8, (i) => toe(m, i).y))); wide = Math.max(wide, open(m)); }
  });
  assert.ok(high - low > 0.3 * BIG, `from ${low.toFixed(2)} to ${high.toFixed(2)} m`);
  assert.ok(up > 0.1 * BIG, `every foot of it is off the floor: ${up.toFixed(2)} m`);
  assert.ok(wide > 0.45, `its cases stand open: ${wide.toFixed(2)}`);
});

test('the leap: right over, and the wheel is what comes down', () => {
  let [over, cuts, spun] = [1, 9, 0];
  let was = null;
  const m = blow('leap', (q, s) => {
    if (s > -0.03 && s < 0.12) {
      over = Math.min(over, upright(q));
      cuts = Math.min(cuts, at(q, parts(q).great).y - COG.teeth * U * BIG);
      if (was !== null) spun = Math.max(spun, parts(q).great.rotation.x - was);
    }
    was = parts(q).great.rotation.x;
  });
  assert.ok(over < -0.9, `it is on its back in the air: ${over.toFixed(2)}`);
  assert.ok(cuts < 0.02 && cuts > -0.1, `the wheel is ${cuts.toFixed(2)} m from the floor`);
  assert.ok(spun > 0.4, `and turning: ${spun.toFixed(2)} in a frame`);
  assert.ok(upright(m) > 0.95, 'and it is on its feet again');
  assert.ok(each(8, (i) => toe(m, i).y).every((y) => Math.abs(y) < 0.05), 'all eight of them');
});

test('in no blow, and in no habit, does any of it go through the floor', () => {
  for (const name of Object.keys(BLOWS)) blow(name, (m, s) => {
    const y = lowest(m);
    // (The wheel cuts into it, by the depth of its teeth.)
    assert.ok(y > (name === 'leap' && s > -0.05 && s < 0.2 ? -0.1 : -0.06), `${name} at ${s.toFixed(2)} s: ${y.toFixed(2)} m in the floor`);
  });
  for (const n of [WINDS, TRIMS, FEELS, AIRS]) {
    const m = mite('idle');
    const lasts = until(m, n);
    run(m, lasts, { seen: () => { const y = lowest(m); assert.ok(y > -0.06, `habit ${n}: ${y.toFixed(2)} m in the floor`); } });
  }
});

test('left alone it winds itself with a hind foot, and trims a wheel, and feels along the floor, and airs its works', () => {
  let m = mite('idle');
  let lasts = until(m, WINDS);
  let [near, turned] = [9, parts(m).crown.rotation.z];
  run(m, lasts * 0.86, { seen: () => { near = Math.min(near, toe(m, 6).distanceTo(at(m, parts(m).crown))); } });
  turned = Math.abs(parts(m).crown.rotation.z - turned);
  assert.ok(near < 0.24 * BIG, `its foot comes ${near.toFixed(2)} m from the crown`);
  assert.ok(turned > 3, `and turns it: ${turned.toFixed(1)}`);

  m = mite('idle');
  lasts = until(m, TRIMS);
  let [out, held, down] = [0, 9, -9];
  run(m, lasts * 0.6, { seen: () => {
    const { work, glass } = parts(m);
    if (!work.visible) return;
    out = Math.max(out, work.scale.x);
    if (work.scale.x > 0.95) { held = Math.min(held, toe(m, 0).distanceTo(at(m, work))); down = Math.max(down, glass.rotation.x); }
  } });
  assert.ok(out > 0.95 && held < 0.3 * BIG, `it has the wheel in its front feet: ${held.toFixed(2)} m`);
  assert.ok(down > -0.3, `and its glass down: ${down.toFixed(2)}`);
  run(m, lasts * 0.4);
  assert.ok(!parts(m).work.visible, 'and puts it by');

  m = mite('idle');
  lasts = until(m, FEELS);
  let tip = 9;
  run(m, lasts * 0.8, { seen: () => { tip = Math.min(tip, ...parts(m).feelers.map((g) => new THREE.Box3().setFromObject(g, true).min.y)); } });
  assert.ok(tip < 0.16 && tip > -0.06, `its feelers are at the floor: ${tip.toFixed(2)} m`);

  m = mite('idle');
  lasts = until(m, AIRS);
  let wide = 0;
  run(m, lasts * 0.7, { seen: () => { wide = Math.max(wide, open(m)); } });
  assert.ok(wide > 0.55, `its cases stand open: ${wide.toFixed(2)}`);
  run(m, lasts * 0.3);
  assert.ok(open(m) < 0.08, 'and it shuts them');
});

test('struck, it is knocked back on its heels with its lids shut', () => {
  const m = mite();
  run(m, 0.8);
  const [back, lid] = [at(m, parts(m).body).z, parts(m).lids.rotation.x];
  Object.assign(m, { hitT: 0.34, flashDir: { x: 0, z: -1 } });
  let [least, shut] = [9, -9];
  run(m, 0.3, { seen: () => { least = Math.min(least, at(m, parts(m).body).z); shut = Math.max(shut, parts(m).lids.rotation.x); m.hitT = Math.max(0, m.hitT - DT); } });
  assert.ok(back - least > 0.04, `${(back - least).toFixed(2)} m`);
  assert.ok(shut - lid > 0.25, `its lids: ${(shut - lid).toFixed(2)}`);
});

test('its end: over on its back and round on the wheel, till both its hands are at twelve and its lamps go out', () => {
  const m = mite();
  run(m, 0.7);
  Object.assign(m, { dead: true, deadT: 0, deadFlags: {}, deadSide: 1, hvy: 0, loot: [], keepBody: true });
  const p = parts(m);
  run(m, DONE.over + 0.1);
  assert.ok(upright(m) < -0.9, `it is on its back: ${upright(m).toFixed(2)}`);
  const low = lowest(m);
  assert.ok(low > -0.1 && low < 0.06, `on the floor: ${low.toFixed(2)} m`);
  assert.ok(each(8, (i) => toe(m, i).y).every((y) => y > at(m, p.body).y), 'with its feet in the air');
  const from = m.obj.rotation.y;
  run(m, DONE.stops - DONE.over - 0.1);
  assert.ok(Math.abs(m.obj.rotation.y - from) > 2, `it is driven round: ${(m.obj.rotation.y - from).toFixed(1)}`);
  run(m, 0.05);
  const stood = [m.obj.rotation.y, p.great.rotation.x];
  run(m, DONE.strikes - DONE.stops);
  assert.ok(Math.abs(m.obj.rotation.y - stood[0]) < 0.02 && Math.abs(p.great.rotation.x - stood[1]) < 0.02, 'and then it has run down');
  for (const g of p.hands) assert.ok(Math.abs(Math.sin(g.rotation.y / 2)) < 0.02, `a hand of it stands at ${g.rotation.y}`);
  run(m, DONE.out - DONE.strikes + 0.05);
  assert.ok(m.model.fire.color.r < 0.1, 'its lamps are out');
  assert.ok(m.obj.scale.x > 0.99 * BIG, 'and it is all still there');
  // What has been searched is let go.
  m.loot = null;
  run(m, DONE.gone + DONE.dust - DONE.out);
  assert.ok(m.obj.scale.x < 0.02, `and then it is not: ${m.obj.scale.x}`);
});
