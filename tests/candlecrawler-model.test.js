import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import * as THREE from 'three';
import { GRAND_MOBS } from '../src/data/grandBosses.js';
import { glance } from '../src/entities/beastMoves.js';
import { CANDLE, CANDLE_U as U } from '../src/entities/grand/candleCrawlerForm.js';
import { BLOWS, DONE, EVERY, LIGHTS, RUBS, STANDS, WARMS } from '../src/entities/grand/mobs/candlecrawler.js';
import { JOINT_TYPES } from '../src/entities/limbJoints.js';
import { Monster, MONSTER_BUILDERS } from '../src/entities/monsters.js';

const CRAWLER = 'candlecrawler';
const { scale: BIG } = GRAND_MOBS[CRAWLER];
const DT = 1 / 60;
// It keeps World 1's time: here that runs with the frames.
const realNow = Date.now;
let clock = 1e9;
Date.now = () => clock;
after(() => { Date.now = realNow; });
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const quiet = () => new Proxy({}, { get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : () => ({ mesh: new THREE.Object3D() })) });
/** A Candle Crawler as World 1 drives it, with nothing round it but flat ground and a hunter. */
function crawler(state = 'chase', id = 'm1') {
  const m = new Monster({
    scene: new THREE.Scene(), monsters: [], fx: quiet(), vfx: quiet(), audio: quiet(), hud: quiet(), time: 0,
    shake() {}, punch() {}, slowmo() {}, spawnProjectile() {}, screenOf: () => [0, 0, false],
    world: { heightAt: () => 0, isWater: () => false, resolve: () => false, playable: () => true, clampToZone: (x, z) => [x, z], realm: 'over', canStep: () => true },
    player: { pos: { x: 0, y: 0, z: 9 }, dead: false },
  }, CRAWLER, 0, 0);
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
    const m = crawler();
    m.stateN = n;
    m.applyServerAnimState('windup');
    if (m.state === `${name}wind`) return n;
  }
  return assert.fail(`World 1 never gives it a ${name}`);
}
/** One of its blows, from its first moment until it is itself again: `seen(m, s)`, s seconds from the landing. */
function blow(name, seen) {
  const n = numberOf(name);
  const m = crawler();
  run(m, 0.7);
  m.stateN = n - 1;
  for (const [state, secs] of [['windup', 0.55], ['attack', 0.35], ['recover', 0.7]]) {
    m.stateN++;
    m.applyServerAnimState(state);
    run(m, secs, { seen: () => { if (m.waxwork.s !== null) seen(m, m.waxwork.s); } });
  }
  m.applyServerAnimState('chase');
  run(m, 1);
  return m;
}
/** Runs it on to the first stretch in which the habit `n` is what it does, by the dice every screen throws: they are five seconds ahead of it. */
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
const each = (n, f) => Array.from({ length: n }, (_, i) => f(i));
/** The end of a leg of it: the first of either side has a knife there. */
const toe = (m, i) => {
  if (i < 2) return at(m, parts(m).knives[i], CANDLE.claw);
  const { claw } = m.model.sown;
  claw.getMatrixAt(i - 2, W);
  return claw.localToWorld(V(CANDLE.claw * U, 0, 0).applyMatrix4(W)).sub(m.obj.position);
};
/** Where each of its flames is, how tall it stands, and which way it points. */
const flame = (m, i) => { const o = m.model.sown.flames; o.getMatrixAt(i, W); const [v, q, s] = [V(), new THREE.Quaternion(), V()]; W.decompose(v, q, s); return { at: o.localToWorld(v).sub(m.obj.position), tall: s.y, up: V(0, 1, 0).applyQuaternion(q) }; };
const [PX, PY] = CANDLE.pan;
/** The end of each wick: the tall one, its left, its right. */
const wick = (m, i) => (i ? at(m, i > 1 ? parts(m).armR : parts(m).armL, i > 1 ? -PX : PX, PY + 2.6 + CANDLE.wax[i]) : at(m, parts(m).tall, 0, CANDLE.wax[0]));
const way = (m, o, x, y, z) => V(x, y, z).transformDirection(o.matrixWorld);
const smoke = (m, i) => { const o = m.model.sown.wisps; o.getMatrixAt(i, W); return V().setFromMatrixScale(W).y; };

test('a Candle Crawler has eight feet on the floor under a candlestick with three flames, garnets on it, knives in front and a seal beneath', () => {
  const [a, b] = [MONSTER_BUILDERS[CRAWLER](), MONSTER_BUILDERS[CRAWLER]()];
  const [one, two] = [meshes(a.root), meshes(b.root)];
  assert.ok(one.length < 30, `${one.length} meshes`);
  assert.ok(!JOINT_TYPES.includes(CRAWLER), 'it has no wrists for the shared joints');
  for (const k of ['body', 'head', 'lids', 'stick', 'armL', 'armR', 'tall']) assert.ok(meshes(a.parts[k]).length, k);
  for (const k of ['fangs', 'palps', 'knives']) assert.ok(a.parts[k].length === 2 && a.parts[k].every((o) => meshes(o).length), k);
  assert.deepEqual(['femur', 'tibia', 'claw', 'flames', 'tongues', 'drops'].map((k) => a.sown[k].count), [8, 8, 6, 3, 3, 9]);
  assert.ok(one.every((m, i) => m.geometry === two[i].geometry), 'the carving is shared');
  assert.ok(a.fire !== b.fire && a.eyes !== b.eyes && a.mat !== b.mat, 'each has its own light');
  const m = crawler('idle');
  until(m, 0);
  run(m, 0.6);
  for (let i = 0; i < 8; i++) {
    const v = toe(m, i);
    assert.ok(Math.abs(v.y) < 0.05 && v.x * (i % 2 ? -1 : 1) > 0.25, `foot ${i} is on the floor, on its own side: ${v.toArray()}`);
  }
  for (let i = 0; i < 3; i++) assert.ok(flame(m, i).at.distanceTo(wick(m, i)) < 0.04 && flame(m, i).tall > 0.8 && flame(m, i).up.y > 0.97, `flame ${i} stands on its wick`);
  assert.ok(flame(m, 0).at.y > flame(m, 1).at.y + 0.1 && flame(m, 1).at.y > flame(m, 2).at.y + 0.05, 'the tall one, its left, its right');
  // Its fangs and the seal are of the under side of it.
  assert.ok(at(m, parts(m).body, ...CANDLE.seal).y < at(m, parts(m).body).y - 0.1);
});

test('a foot that is put down stays where it is until it is lifted, and four stand while four go', () => {
  for (const [state, speed] of [['wander', 1], ['chase', 4.2]]) {
    const m = crawler(state);
    run(m, 1, { speed });
    const from = m.waxwork.trod;
    let was = null;
    let [slid, least] = [0, 8];
    run(m, 2, { speed, seen: () => {
      const now = each(8, (i) => ({ down: m.waxwork.feet[i].u >= 1, v: toe(m, i).add(m.obj.position) }));
      least = Math.min(least, now.filter((f) => f.down).length);
      if (was) now.forEach((f, i) => { if (f.down && was[i].down) slid = Math.max(slid, f.v.distanceTo(was[i].v)); });
      was = now;
    } });
    assert.ok(slid < 0.012, `${state}: a foot slid ${slid.toFixed(3)} m in a frame`);
    assert.ok(least >= 3, `${state}: it stood on ${least}`);
    assert.ok(m.waxwork.trod - from >= 6, `${state}: ${m.waxwork.trod - from} steps in two seconds`);
    assert.ok(lowest(m) > -0.05, `${state}: ${lowest(m).toFixed(2)} m in the floor`);
  }
});

test('its flames stream after it as it runs, and stand up again when it does', () => {
  const m = crawler();
  run(m, 1.2, { speed: 4.2 });
  for (let i = 0; i < 3; i++) assert.ok(flame(m, i).up.z < -0.25 && flame(m, i).tall > 0.6, `flame ${i}: ${flame(m, i).up.toArray().map((v) => v.toFixed(2))}`);
  const back = parts(m).stick.rotation.x;
  assert.ok(back < -0.06, `the stick leans back: ${back.toFixed(2)}`);
  let most = -9;
  run(m, 1.4, { seen: () => { most = Math.max(most, parts(m).stick.rotation.x); } });
  assert.ok(most > 0.02, `it goes on over when the rest of it stops: ${most.toFixed(2)}`);
  for (let i = 0; i < 3; i++) assert.ok(flame(m, i).up.y > 0.97, `flame ${i} stands`);
});

test('World 1 gives it all three of its blows, and two screens the same one', () => {
  const seen = new Set();
  for (let n = 1; n < 60; n++) {
    const [a, b] = [crawler('chase', 'k7'), crawler('chase', 'k7')].map((m) => { m.stateN = n; m.applyServerAnimState('windup'); return m.state; });
    assert.equal(a, b);
    seen.add(a);
  }
  assert.deepEqual([...seen].sort(), Object.keys(BLOWS).map((k) => `${k}wind`).sort());
});

test('the bite: it rears until its seal is seen, and comes down with one knife and then the other', () => {
  let [rears, high] = [0, 9];
  const far = [[-9, 0], [-9, 0]];
  blow('bite', (m, s) => {
    if (s < 0) { rears = Math.max(rears, way(m, parts(m).body, 0, -1, 0).z); if (s > -0.12 && s < -0.08) high = Math.min(high, toe(m, 0).y, toe(m, 1).y); }
    if (s > -0.05 && s < 0.25) for (const i of [0, 1]) { const { z } = toe(m, i); if (z > far[i][0]) far[i] = [z, s]; }
  });
  assert.ok(rears > 0.55, `its belly looks at them: ${rears.toFixed(2)}`);
  assert.ok(high > 1.2 * BIG, `with both its knives up: ${high.toFixed(2)} m`);
  assert.ok(far.every(([z]) => z > 1.6 * BIG), `they reach ${far.map(([z]) => z.toFixed(2))} m`);
  assert.ok(far[0][1] < 0.06 && far[1][1] > far[0][1] + 0.05, `at ${far.map(([, s]) => s.toFixed(2))} s`);
});

test('the pounce: all three flames dipped, and off the floor with them standing up', () => {
  let [dips, low, high, up, tall] = [9, 9, 0, 0, 0];
  const m0 = crawler();
  run(m0, 0.7);
  const stood = each(3, (i) => flame(m0, i));
  blow('pounce', (m, s) => {
    const y = at(m, parts(m).body).y;
    if (s < -0.1) { low = Math.min(low, y); dips = Math.min(dips, Math.max(...each(3, (i) => flame(m, i).tall / stood[i].tall))); } else if (s < 0.03) { high = Math.max(high, y); up = Math.max(up, Math.min(...each(8, (i) => toe(m, i).y))); tall = Math.max(tall, Math.min(...each(3, (i) => flame(m, i).tall))); }
  });
  assert.ok(dips < 0.65, `they burn at ${dips.toFixed(2)} of themselves`);
  assert.ok(high - low > 0.35 * BIG, `from ${low.toFixed(2)} to ${high.toFixed(2)} m`);
  assert.ok(up > 0.08 * BIG, `every foot of it is off the floor: ${up.toFixed(2)} m`);
  assert.ok(tall > 1.3, `and its flames are ${tall.toFixed(2)} tall`);
});

test('the leap: the candlestick is laid back, and comes down in front of it', () => {
  let [back, hit, lay] = [9, null, 9];
  const m = blow('leap', (q, s) => {
    const v = wick(q, 0);
    if (s < -0.05) back = Math.min(back, v.z);
    if (s > -0.01 && s < 0.12 && (!hit || v.z > hit.z)) hit = v.clone();
    if (s > -0.01 && s < 0.12) lay = Math.min(lay, way(q, parts(q).tall, 0, 1, 0).y);
  });
  assert.ok(back < -0.9 * BIG, `back to ${back.toFixed(2)} m`);
  assert.ok(hit.z > 1.5 * BIG && hit.y < 0.9 * BIG, `and over to ${hit.z.toFixed(2)} m, ${hit.y.toFixed(2)} m from the floor`);
  assert.ok(lay < 0.15, `flat out: ${lay.toFixed(2)}`);
  assert.ok(way(m, parts(m).tall, 0, 1, 0).y > 0.95, 'and it is up again');
});

test('in no blow, and in no habit, does any of it go through the floor', () => {
  for (const name of Object.keys(BLOWS)) blow(name, (m, s) => { const y = lowest(m); assert.ok(y > -0.06, `${name} at ${s.toFixed(2)} s: ${y.toFixed(2)} m in the floor`); });
  for (const n of [STANDS, LIGHTS, RUBS, WARMS]) {
    const m = crawler('idle');
    const lasts = until(m, n);
    let u = 0;
    run(m, lasts, { seen: () => { u += DT; const y = lowest(m); assert.ok(y > -0.06, `habit ${n} at ${u.toFixed(1)} s: ${y.toFixed(2)} m in the floor`); } });
  }
});

test('left alone it is a candlestick: down on its foot with its legs in and its eyes shut, but for one look round', () => {
  const m = crawler('idle');
  const lasts = until(m, STANDS);
  const stood = at(m, parts(m).body).y;
  const out = Math.max(...each(8, (i) => toe(m, i).setY(0).length()));
  run(m, lasts * 0.4);
  const p = parts(m);
  assert.ok(stood - at(m, p.body).y > 0.12 * BIG, `it is ${(stood - at(m, p.body).y).toFixed(2)} m lower`);
  const near = Math.max(...each(8, (i) => toe(m, i).setY(0).length()));
  assert.ok(near < out * 0.72, `its feet are in from ${out.toFixed(2)} to ${near.toFixed(2)} m`);
  assert.ok(p.lids.rotation.x > 0.6, `its eyes are shut: ${p.lids.rotation.x.toFixed(2)}`);
  let [least, left, right] = [9, 0, 0];
  run(m, lasts * 0.3, { seen: () => { least = Math.min(least, p.lids.rotation.x); left = Math.max(left, p.head.rotation.y); right = Math.min(right, p.head.rotation.y); } });
  assert.ok(least < 0 && left > 0.35 && right < -0.35, `it looks: ${[least, left, right].map((v) => v.toFixed(2))}`);
  assert.ok(p.lids.rotation.x > 0.6, 'and shuts them');
  run(m, lasts * 0.3);
  assert.ok(Math.abs(at(m, p.body).y - stood) < 0.06, 'and it is up again');
});

test('its shortest candle goes out, and it bows the tall one over to light it again', () => {
  const m = crawler('idle');
  const lasts = until(m, LIGHTS);
  run(m, lasts * 0.3);
  assert.ok(m.waxwork.wick[2].lit < 0.02 && m.waxwork.wick[0].lit > 0.98, 'out, and the others not');
  assert.ok(smoke(m, 2) > 0.3, `with a smoke going up: ${smoke(m, 2).toFixed(2)}`);
  let [near, when, lit] = [9, 0, 0];
  let u = 0.3 * lasts;
  run(m, lasts * 0.4, { seen: () => {
    u += DT;
    const d = wick(m, 0).distanceTo(wick(m, 2));
    if (d < near) [near, when] = [d, u];
    if (!lit && m.waxwork.wick[2].lit > 0.5) { lit = u; assert.ok(d < 0.16 * BIG, `lit from ${d.toFixed(2)} m off`); }
  } });
  assert.ok(near < 0.12 * BIG, `the wicks come within ${near.toFixed(2)} m, at ${when.toFixed(1)} s`);
  assert.ok(lit > 0, 'and it burns');
  run(m, lasts * 0.3);
  assert.ok(way(m, parts(m).tall, 0, 1, 0).y > 0.97 && smoke(m, 2) < 0.01, 'the tall one stands again');
});

test('it polishes the stem with two of its feet, and holds its knives in its own flames', () => {
  let m = crawler('idle');
  let lasts = until(m, RUBS);
  let [near, least, most] = [0, 9, -9];
  run(m, lasts * 0.7, { seen: () => {
    if (m.waxwork.feet[2].up < 0.98) return;
    const v = parts(m).stick.worldToLocal(toe(m, 2).add(m.obj.position)).divideScalar(U);
    near = Math.max(near, Math.hypot(v.x, v.z));
    [least, most] = [Math.min(least, v.y), Math.max(most, v.y)];
  } });
  assert.ok(near < 3 && most - least > 4, `within ${near.toFixed(1)} of it, from ${least.toFixed(1)} to ${most.toFixed(1)} up`);
  m = crawler('idle');
  lasts = until(m, WARMS);
  let far = 0;
  run(m, lasts * 0.6, { seen: () => { for (const i of [0, 1]) if (m.waxwork.feet[i].up > 0.98) far = Math.max(far, toe(m, i).distanceTo(flame(m, 1 + i).at)); } });
  assert.ok(far > 0 && far < 0.24 * BIG, `the point of each is ${far.toFixed(2)} m from its wick`);
});

test('struck, it is knocked back on its heels, and very nearly put out', () => {
  const m = crawler();
  run(m, 0.8);
  const [back, lid] = [at(m, parts(m).body).z, parts(m).lids.rotation.x];
  Object.assign(m, { hitT: 0.34, flashDir: { x: 0, z: -1 } });
  let [least, shut, low] = [9, -9, 9];
  run(m, 0.3, { seen: () => { least = Math.min(least, at(m, parts(m).body).z); shut = Math.max(shut, parts(m).lids.rotation.x); low = Math.min(low, flame(m, 0).tall); m.hitT = Math.max(0, m.hitT - DT); } });
  assert.ok(back - least > 0.04, `${(back - least).toFixed(2)} m`);
  assert.ok(shut - lid > 0.25, `its lids: ${(shut - lid).toFixed(2)}`);
  assert.ok(low < 0.75, `its flames: ${low.toFixed(2)}`);
});

test('its end: over on its back, its candles out one after another, its legs shut, and wax on the floor', () => {
  const m = crawler();
  run(m, 0.7);
  Object.assign(m, { dead: true, deadT: 0, deadFlags: {}, deadSide: 1, hvy: 0, loot: [], keepBody: true });
  const p = parts(m);
  const burning = () => m.waxwork.wick.map((w) => w.lit > 0.4);
  run(m, 0.3);
  assert.deepEqual(burning(), [true, true, true]);
  run(m, DONE.over - 0.26);
  assert.deepEqual(burning(), [true, true, false]);
  assert.ok(way(m, p.body, 0, 1, 0).y < -0.2, `it is over: ${way(m, p.body, 0, 1, 0).y.toFixed(2)}`);
  run(m, 0.4);
  assert.deepEqual(burning(), [true, false, false], 'the tall one goes on longest');
  const low = lowest(m);
  assert.ok(low > -0.07 && low < 0.06, `on the floor: ${low.toFixed(2)} m`);
  const wide = toe(m, 2).distanceTo(toe(m, 3));
  run(m, DONE.shut + 0.25 - 1.06);
  assert.deepEqual(burning(), [false, false, false]);
  assert.ok(toe(m, 2).distanceTo(toe(m, 3)) < wide * 0.6, 'its legs are shut');
  assert.ok(p.spill.visible && p.spill.scale.x > 0.95 && p.spill.getWorldPosition(V()).setY(0).distanceTo(wick(m, 0).add(m.obj.position).setY(0)) < 0.1, 'and what was in it is on the floor under it');
  assert.ok(m.model.eyes.color.r < 0.4, 'its eyes go out');
  run(m, 0.2);
  assert.ok(m.obj.scale.x > 0.99 * BIG, 'and it is all still there');
  // What has been searched is let go.
  m.loot = null;
  run(m, DONE.gone + DONE.dust - DONE.shut);
  assert.ok(m.obj.scale.x < 0.02, `and then it is not: ${m.obj.scale.x}`);
});
