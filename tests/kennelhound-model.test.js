import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import * as THREE from 'three';
import { GRAND_MOBS } from '../src/data/grandBosses.js';
import { glance } from '../src/entities/beastMoves.js';
import { KENNEL } from '../src/entities/grand/kennelHoundForm.js';
import { DONE, KENNELHOUND } from '../src/entities/grand/mobs/kennelhound.js';
import { JOINT_TYPES } from '../src/entities/limbJoints.js';
import { Monster, MONSTER_BUILDERS } from '../src/entities/monsters.js';

/** The Kennel Hound's body (src/entities/grand/kennelHoundForm.js) and how it goes (src/entities/grand/mobs/kennelhound.js, src/entities/wolfRig.js). */
const HOUND = 'kennelhound';
const { scale: BIG } = GRAND_MOBS[HOUND];
const U = 0.05;
const DT = 1 / 60;
// It keeps World 1's time: here that runs with the frames.
const realNow = Date.now;
let clock = 1e9;
Date.now = () => clock;
after(() => { Date.now = realNow; });
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const quiet = () => new Proxy({}, { get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : () => ({ mesh: new THREE.Object3D() })) });
/** A Kennel Hound as World 1 drives it, with nothing round it but flat ground and a hunter. */
function hound(state = 'chase', id = 'm1') {
  const m = new Monster({
    scene: new THREE.Scene(), monsters: [], fx: quiet(), vfx: quiet(), audio: quiet(), hud: quiet(), time: 0,
    shake() {}, punch() {}, slowmo() {}, spawnProjectile() {}, screenOf: () => [0, 0, false],
    world: { heightAt: () => 0, isWater: () => false, resolve: () => false, playable: () => true, clampToZone: (x, z) => [x, z], realm: 'over', canStep: () => true },
    player: { pos: { x: 0, y: 0, z: 9 }, dead: false },
  }, HOUND, 0, 0);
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
const parts = (m) => m.model.parts;
/** The point (x, y, z) of `o`, in its own units, from where the hound stands: metres of the world. */
const at = (m, o, x = 0, y = 0, z = 0) => o.localToWorld(V(x, y, z).multiplyScalar(U)).sub(m.obj.position);
const nose = (m) => at(m, parts(m).head, 0, 0, 12 * KENNEL.big);
const eye = (m) => at(m, parts(m).head, 0, 1.5, 3.6);
const sole = (m, i) => { const { [i]: L } = m.model.walk.legs; return at(m, L.toes || L.foot).y - (L.toes ? L.ball : L.sole) * BIG; };
/** The tips of its shoulder blades: how high the higher of them is. */
const blades = (m) => Math.max(...parts(m).blades.map((g) => at(m, g, 0, 7.6, -3.4).y));
/** The middle of the empty collar. */
const empty = (m) => at(m, parts(m).empty, 0, -KENNEL.R, 0);
const meshes = (root) => { const out = []; root.traverse((o) => o.isMesh && out.push(o)); return out; };
const lowest = (m) => Math.min(...meshes(m.model.root).map((o) => new THREE.Box3().setFromObject(o, true).min.y)) - m.y;
/** The number World 1 has to be at for the dice to give the blow `name`. */
function numberOf(name) {
  for (let n = 1; n < 60; n++) {
    const m = hound();
    m.stateN = n;
    m.applyServerAnimState('windup');
    if (m.state === `${name}wind`) return n;
  }
  return assert.fail(`World 1 never gives it a ${name}`);
}
/** One of its blows, from its first moment until it is itself again: `seen(m, s)`, s seconds from the landing. */
function blow(name, seen) {
  const n = numberOf(name);
  const m = hound();
  run(m, 0.8);
  m.stateN = n - 1;
  let s = -0.55;
  for (const [state, secs] of [['windup', 0.55], ['attack', 0.35], ['recover', 0.55]]) {
    m.stateN++;
    m.applyServerAnimState(state);
    run(m, secs, { seen: () => { s += DT; seen(m, s); } });
  }
  m.applyServerAnimState('chase');
  run(m, 1);
  return m;
}
/** Left alone as its habit `n` comes round (they are a minute ahead of its clock, nine seconds each): `seen(m, u)`, u from 0 to 1 through it. */
const EVERY = 9;
const [HEARS, MOURNS, BAYS, SCRATCHES, LICKS, , SHAKES] = [0, 1, 2, 3, 4, 5, 6];
function habit(n, seen) {
  const m = hound('idle');
  const from = KENNELHOUND.habits.slice(0, n).reduce((a, h) => a + h[0], 0);
  let k = 9;
  for (; k < 900; k++) { const { what } = glance(m, k * EVERY + 0.1, EVERY); if (what >= from && what < from + KENNELHOUND.habits[n][0]) break; }
  // Two seconds before it, by its own clock.
  run(m, DT);
  const by = k * EVERY - 60 - 2 - m.irons.now;
  clock += by * 1000;
  m.t += by;
  run(m, 2);
  run(m, EVERY, { seen: () => seen(m, glance(m, m.t + 60, EVERY).into) });
  return m;
}

test('a starved hound on four paws, in a collar with its thorns inside, and another on the chain with nobody in it', () => {
  const [a, b] = [MONSTER_BUILDERS[HOUND](), MONSTER_BUILDERS[HOUND]()];
  const [one, two] = [meshes(a.root), meshes(b.root)];
  assert.ok(one.length < 50, `${one.length} meshes`);
  assert.ok(!JOINT_TYPES.includes(HOUND));
  assert.ok(one.every((m, i) => m.geometry === two[i].geometry && m.userData.sharedGeo), 'the carving is shared');
  assert.ok(a.flame !== b.flame && a.mat !== b.mat, 'and the light is not');
  const p = a.parts;
  for (const k of ['body', 'head', 'jaw', 'tongue', 'tag']) assert.ok(meshes(p[k]).length, k);
  for (const [k, n] of [['ears', 2], ['blades', 2], ['tail', 3], ['irons', 2], ['traps', 2], ['chain', KENNEL.links]]) assert.ok(p[k].length === n && p[k].every((o) => meshes(o).length), k);
  assert.ok(p.head.children.some((m) => m.isMesh && m.material === a.flame), 'its eyes burn');
  const m = hound();
  run(m, 1.5);
  for (let i = 0; i < 4; i++) assert.ok(Math.abs(sole(m, i)) < 0.03, `foot ${i}: ${sole(m, i).toFixed(3)} m`);
  // Its neck goes through the one, and nothing through the other.
  const ring = at(m, parts(m).collar, 0, 0.9 - KENNEL.R, 0);
  const [from, to] = [at(m, parts(m).neck), at(m, parts(m).head)];
  assert.ok(new THREE.Line3(from, to).closestPointToPoint(ring, true, V()).distanceTo(ring) < 1.6 * U * BIG, 'it wears its collar');
  assert.ok(empty(m).y < 0.45 && empty(m).distanceTo(ring) > 0.8, `and drags the other: ${empty(m).toArray().map((v) => v.toFixed(2))}`);
  assert.ok(parts(m).traps[0].rotation.z > 0.25, 'which hangs open');
});

test('it comes on with its head below its shoulders, from side to side, and its eyes on you', () => {
  // At rest, between its habits.
  habit(5, (m) => assert.ok(eye(m).y < blades(m) - 0.05, `its eyes ${eye(m).y.toFixed(2)} m up, its shoulders ${blades(m).toFixed(2)} m`));
  for (const [state, speed] of [['wander', 1.2], ['chase', 1.5], ['chase', 4.8]]) {
    const m = hound(state);
    run(m, 1.2, { speed });
    const [xs, ways] = [[], []];
    run(m, 2.8, { speed, seen: () => {
      assert.ok(eye(m).y < blades(m) - 0.05, `${state} at ${speed} m/s: its eyes ${eye(m).y.toFixed(2)} m up, its shoulders ${blades(m).toFixed(2)} m`);
      const n = nose(m);
      xs.push(eye(m).x);
      ways.push(Math.atan2(n.x - eye(m).x, n.z - eye(m).z));
    } });
    if (state !== 'chase' || speed > 2) continue;
    const across = Math.max(...xs) - Math.min(...xs);
    assert.ok(across > 0.3, `its head goes ${across.toFixed(2)} m from side to side`);
    assert.ok(Math.max(...ways.map(Math.abs)) < 0.2, `and looks ${Math.max(...ways.map(Math.abs)).toFixed(2)} off`);
  }
});

test('World 1 gives it all three of its blows, and two screens the same one', () => {
  const seen = new Set();
  for (let n = 1; n < 60; n++) {
    const [a, b] = [hound('chase', 'k7'), hound('chase', 'k7')].map((m) => { m.stateN = n; m.applyServerAnimState('windup'); return m.state; });
    assert.equal(a, b);
    seen.add(a);
  }
  assert.deepEqual([...seen].sort(), ['bitewind', 'pouncewind', 'snapwind']);
});

test('the pounce: flat to the floor and along it, with all four feet off, its head on its side and its jaws wide', () => {
  let [low, off, high, tilt, gape] = [9, 0, 0, 0, 0];
  let [from, far] = [0, 0];
  blow('pounce', (m, s) => {
    const p = parts(m);
    if (s < -0.5) from = nose(m).z;
    if (s < -0.2) low = Math.min(low, at(m, p.body).y);
    if (s > -0.2 && s < 0.06) {
      off = Math.max(off, Math.min(sole(m, 0), sole(m, 1), sole(m, 2), sole(m, 3)));
      high = Math.max(high, nose(m).y);
      gape = Math.max(gape, p.jaw.rotation.x);
    }
    if (s > -0.05 && s < 0.12) { tilt = Math.max(tilt, Math.abs(p.head.rotation.z)); far = Math.max(far, nose(m).z); }
  });
  assert.ok(low < 1.12, `down to ${low.toFixed(2)} m first`);
  assert.ok(off > 0.08, `its feet: ${off.toFixed(2)} m off the floor`);
  assert.ok(high < 1.5, `and no higher than under a shield: ${high.toFixed(2)} m`);
  assert.ok(tilt > 0.7 && gape > 0.7, `its head ${tilt.toFixed(2)} over, its jaws ${gape.toFixed(2)}`);
  assert.ok(far - from > 0.5, `it reaches ${(far - from).toFixed(2)} m on`);
});

test('the bite: from the side, at the ankle; and it goes backwards with it by two jerks', () => {
  let gape = 0;
  const [heights, back, ways] = [[], [], []];
  blow('bite', (m, s) => {
    const p = parts(m);
    if (s < -0.02) { gape = Math.max(gape, p.jaw.rotation.x); if (s > -0.2) ways.push(Math.abs(p.body.rotation.y)); }
    if (Math.abs(s - 0.03) < 0.02) heights.push(nose(m).y);
    if (s > 0.05 && s < 0.4) back.push(at(m, p.body).z);
    if (s > 0.05 && s < 0.3) assert.ok(p.jaw.rotation.x < 0.2, `it does not let go: ${p.jaw.rotation.x.toFixed(2)} at ${s.toFixed(2)} s`);
  });
  assert.ok(gape > 0.7 && Math.max(...ways) > 0.3, `its jaws ${gape.toFixed(2)}, ${Math.max(...ways).toFixed(2)} round`);
  assert.ok(Math.max(...heights) < 0.5, `it bites ${Math.max(...heights).toFixed(2)} m up`);
  assert.ok(back[0] - Math.min(...back) > 0.4, `it pulls ${(back[0] - Math.min(...back)).toFixed(2)} m`);
  // Back, a breath, and back again.
  const goes = back.map((z, i) => (i ? z - back[i - 1] < -0.012 : false));
  assert.equal(goes.filter((v, i) => v && !goes[i - 1]).length, 2);
});

test('the snap: the empty collar comes over its head, open, and shuts out in front of it; and that is pulled', () => {
  let [over, wide, far] = [0, 0, 0];
  let [shut, drag] = [9, 9];
  const m = blow('snap', (q, s) => {
    const c = empty(q);
    const gape = parts(q).traps[0].rotation.z;
    if (s < -0.02) over = Math.max(over, c.y);
    if (s > -0.12 && s < 0.02) wide = Math.max(wide, gape);
    if (s > -0.03 && s < 0.1) far = Math.max(far, c.z);
    if (s > 0.07 && s < 0.34) shut = Math.min(shut, gape);
    if (s > 0.3 && s < 0.4) drag = Math.min(drag, c.z);
  });
  assert.ok(over > 1.9, `it comes over at ${over.toFixed(2)} m`);
  assert.ok(wide > 0.8 && shut < 0.06, `it is ${wide.toFixed(2)} open, and then ${shut.toFixed(2)}`);
  assert.ok(far > 1.9 && drag < far - 0.3, `out at ${far.toFixed(2)} m, and pulled in to ${drag.toFixed(2)}`);
  assert.ok(parts(m).traps[0].rotation.z > 0.25, 'and it hangs open again');
});

test('the chain is a chain: its links are joined, and neither it nor the collar goes into the floor', () => {
  const m = hound();
  run(m, 0.5);
  const holds = () => {
    const p = parts(m);
    p.chain.forEach((g, i) => assert.ok(at(m, i ? p.chain[i] : p.irons[0], ...(i ? [0, 0, 0] : [0.3, -2 * KENNEL.R - 0.6, 0])).distanceTo(i ? at(m, p.chain[i - 1], 0, -KENNEL.link, 0) : at(m, g)) < 0.002, `link ${i}`));
    for (const g of [...p.chain, ...p.traps]) for (const o of g.children.filter((c) => c.isMesh)) { const low = new THREE.Box3().setFromObject(o, true).min.y; assert.ok(low > -0.08, `${low.toFixed(2)} m in the floor`); }
  };
  run(m, 2, { speed: 4.8, seen: holds });
  run(m, 1, { seen: holds });
  for (const name of ['pounce', 'bite', 'snap']) blow(name, (q) => { const p = parts(q); for (const g of [...p.chain, ...p.traps]) for (const o of g.children.filter((c) => c.isMesh)) assert.ok(new THREE.Box3().setFromObject(o, true).min.y > -0.08, name); });
});

test('in no blow, and in no habit, does any of it go through the floor', () => {
  for (const name of ['pounce', 'bite', 'snap']) blow(name, (m, s) => { const y = lowest(m); assert.ok(y > -0.08, `${name} at ${s.toFixed(2)} s: ${y.toFixed(2)} m in the floor`); });
  for (const n of [HEARS, MOURNS, BAYS, SCRATCHES, LICKS, SHAKES]) habit(n, (m, u) => { const y = lowest(m); assert.ok(y > -0.08, `habit ${n} at ${u.toFixed(2)}: ${y.toFixed(2)} m in the floor`); });
});

test('left alone it hears the horn, and its ears go up and its tail goes; and it was not the horn', () => {
  let [up, prick, wag, after] = [0, 0, 0, 9];
  let was = null;
  habit(HEARS, (m, u) => {
    const p = parts(m);
    if (u > 0.2 && u < 0.48) { up = Math.max(up, eye(m).y - blades(m)); prick = Math.max(prick, p.ears[0].rotation.x); }
    if (u > 0.26 && u < 0.42) { const { y } = p.tail[0].rotation; if (was !== null && y * was < 0) wag++; was = y; }
    if (u > 0.66 && u < 0.72) after = Math.min(after, eye(m).y - blades(m));
  });
  assert.ok(up > 0.3 && prick > 0.4, `its head ${up.toFixed(2)} m over its shoulders, its ears ${prick.toFixed(2)}`);
  assert.ok(wag >= 5, `its tail goes ${wag} times`);
  assert.ok(after < up - 0.3, `and then its head sinks: ${after.toFixed(2)} m`);
});

test('it lies down with its nose in the collar where the other one was; it bays; and it scratches, and is hurt', () => {
  let [flat, near] = [9, 9];
  habit(MOURNS, (m, u) => { if (u > 0.3 && u < 0.75) { flat = Math.min(flat, at(m, parts(m).body).y); near = Math.min(near, nose(m).distanceTo(empty(m))); } });
  assert.ok(flat < 1, `it lies: ${flat.toFixed(2)} m`);
  assert.ok(near < 0.45, `its nose is ${near.toFixed(2)} m from the middle of it`);

  let bays = 0;
  let open = false;
  let sky = 0;
  habit(BAYS, (m, u) => {
    if (u > 0.6) return;
    const j = parts(m).jaw.rotation.x;
    if (!open && j > 0.6) { bays++; open = true; }
    if (j < 0.3) open = false;
    sky = Math.max(sky, nose(m).y - eye(m).y);
  });
  assert.equal(bays, 2);
  assert.ok(sky > 0.4, `its nose is ${sky.toFixed(2)} m over its eyes`);

  let [foot, sinks] = [0, 9];
  habit(SCRATCHES, (m, u) => {
    if (u > 0.14 && u < 0.33) foot = Math.max(foot, sole(m, 2), sole(m, 3));
    if (u > 0.4 && u < 0.55) sinks = Math.min(sinks, at(m, parts(m).body).y);
  });
  assert.ok(foot > 0.4, `its hind foot is ${foot.toFixed(2)} m up`);
  assert.ok(sinks < 1.15, `and then it cowers: ${sinks.toFixed(2)} m`);
});

test('struck, its eyes go down', () => {
  const m = hound();
  run(m, 0.8);
  const lit = m.model.flame.color.r;
  Object.assign(m, { hitT: 0.34, hitWeight: 1, flashDir: { x: 0, z: -1 } });
  let dark = 9;
  run(m, 0.34, { seen: () => { dark = Math.min(dark, m.model.flame.color.r); m.hitT = Math.max(0, m.hitT - DT); } });
  assert.ok(dark < lit - 0.2, `from ${lit.toFixed(2)} to ${dark.toFixed(2)}`);
});

test('its end: on its belly; its collar comes off it; it looks up, and lays its head down; and its eyes go out', () => {
  for (const side of [1, -1]) {
    const m = hound();
    run(m, 0.7);
    Object.assign(m, { dead: true, deadT: 0, deadFlags: {}, deadSide: side, hvy: 0, loot: [], keepBody: true });
    const p = parts(m);
    const holds = () => assert.ok(lowest(m) > -0.08, `${lowest(m).toFixed(2)} m in the floor at ${m.deadT.toFixed(2)} s`);
    run(m, DONE.free - 0.05, { seen: holds });
    assert.ok(at(m, p.body).y < 0.95, `it is down: ${at(m, p.body).y.toFixed(2)} m`);
    assert.ok(p.irons.every((g) => g.parent === p.collar), 'in its collar yet');
    run(m, DONE.up - DONE.free + 0.12, { seen: holds });
    assert.ok(p.irons.every((g) => g.parent === m.obj), 'and out of it');
    const up = eye(m).y;
    run(m, DONE.out - DONE.up + 0.05, { seen: holds });
    assert.ok(eye(m).y < up - 0.3, `it looked up, ${up.toFixed(2)} m, and lies down, ${eye(m).y.toFixed(2)} m`);
    const chin = Math.min(...[p.jaw, p.head].map((g) => new THREE.Box3().setFromObject(g, true).min.y));
    assert.ok(chin > -0.06 && chin < 0.12, `its chin on the floor: ${chin.toFixed(2)} m`);
    for (const g of p.irons) { const low = new THREE.Box3().setFromObject(g.children.find((c) => c.isMesh), true).min.y; assert.ok(low > -0.06 && low < 0.25, `half its collar: ${low.toFixed(2)} m`); }
    const low = lowest(m);
    assert.ok(low > -0.08 && low < 0.03, `on the floor: ${low.toFixed(2)} m`);
    assert.ok(m.model.flame.color.r < 0.1, 'its eyes are out');
    assert.ok(m.obj.scale.x > 0.99 * BIG, 'and it is all still there');
    m.loot = null;
    run(m, DONE.gone + DONE.dust - DONE.out);
    assert.ok(m.obj.scale.x < 0.02, `and then it is not: ${m.obj.scale.x}`);
  }
});
