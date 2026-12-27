import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import * as THREE from 'three';
import { strokeOf } from '../src/entities/blow.js';
import { BUTT, CIN_U, flamecallerForm } from '../src/entities/flamecallerForm.js';
import { clawsAt, ringAt } from '../src/entities/flamecaller.js';
import { JOINT_TYPES } from '../src/entities/limbJoints.js';
import { Monster, MONSTER_BUILDERS } from '../src/entities/monsters.js';
import { serverAnimState, strokesOf } from '../src/entities/serverAnim.js';
import { buildProjectileMesh } from '../src/systems/skillfx.js';

const TYPE = 'flamecaller';
const DT = 1 / 60;
// Her song and her fire go by World 1's clock: here it runs with the frames.
const realNow = Date.now;
let clock = 1e9;
Date.now = () => clock;
after(() => { Date.now = realNow; });
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const quiet = () => new Proxy({}, { get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : () => ({ mesh: new THREE.Object3D() })) });
/** What the effects are told to throw up: every spark as [x, y, z, colour], every burst whole. */
const hears = () => {
  const seen = { emit: [], burst: [] };
  const fx = new Proxy({}, { get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : (...a) => { if (k === 'emit') seen.emit.push([a[0], a[1], a[2], a[6]]); if (k === 'burst') seen.burst.push(a); return { mesh: new THREE.Object3D() }; }) });
  return { seen, fx };
};
/** Ashara as World 1 drives her, with nothing round her but flat ground and a hunter. */
function ashara(state = 'idle', { fx = quiet(), id = 'm1', spawnProjectile = () => {} } = {}) {
  const m = new Monster({
    scene: new THREE.Scene(), monsters: [], fx, vfx: quiet(), audio: quiet(), hud: quiet(), time: 0,
    shake() {}, punch() {}, slowmo() {}, spawnProjectile, screenOf: () => [0, 0, false],
    world: { heightAt: () => 0, isWater: () => false, resolve: () => false, playable: () => true, clampToZone: (x, z) => [x, z], realm: 'over', canStep: () => true },
    player: { pos: { x: 0, y: 0, z: 9 }, dead: false },
  }, TYPE, 0, 0);
  Object.assign(m, { spawnT: 0, yaw: 0, vyaw: 0, prevYaw: 0, phase: 0, t: 0, serverAuthoritative: true, serverId: id, stateN: 1 });
  m.applyServerAnimState(state);
  return m;
}
function run(m, secs, { speed = 0, seen = () => {} } = {}) {
  for (let s = 0; s < secs - 1e-6; s += DT) {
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
const meshes = (root) => {
  const out = [];
  root.traverse((o) => o.isMesh && out.push(o));
  return out;
};
const at = (o) => o.getWorldPosition(V());
const boxOf = (o) => new THREE.Box3().setFromObject(o, true);
const heat = (mat) => mat.color.r;
/** The number of one of her throws in a row of them, and that blow from its first moment: `seen(m, s)` each frame, s seconds from the landing. */
function blow(kind, seen, { wind = 0.8, then = 0, ...more } = {}) {
  let n = 2;
  while (strokeOf({ type: TYPE, serverId: 'm1', blow: { n } }, strokesOf(TYPE)) !== kind) n++;
  const m = ashara('chase', more);
  run(m, 1);
  let s = -wind;
  const each = () => seen(m, (s += DT));
  m.stateN = n;
  m.applyServerAnimState('windup');
  assert.equal(m.state, serverAnimState(TYPE, 'windup', kind));
  run(m, wind, { seen: each });
  m.stateN++;
  m.applyServerAnimState('attack');
  run(m, 0.35, { seen: each });
  if (then) {
    m.stateN++;
    m.applyServerAnimState('recover');
    run(m, then, { seen: each });
  }
  return m;
}
const kill = (m, side = 1) => Object.assign(m, { dead: true, deadT: 0, deadFlags: {}, deadSide: side, hvy: 0, loot: [1] });
/** One of the places in her own model (metres before she is made as big as she is), in the world. */
const inHer = (m, place) => m.model.parts.hip.parent.localToWorld(place(m, V()));
/** How far her left hand is from the middle line of the brand. */
const offHaft = (m) => { const q = m.model.parts.brand.worldToLocal(at(m.model.parts.handL)); return Math.hypot(q.x, q.z) * m.baseScale; };
/** How far one box is from another; less than nothing is in it. */
const apartBy = (p, q) => Math.max(p.min.y - q.max.y, q.min.y - p.max.y, p.min.x - q.max.x, q.min.x - p.max.x, p.min.z - q.max.z, q.min.z - p.max.z);

test('Ashara is tall and narrow, a flame to each of the seven blades of her crown, and a sun in a ring over her palm', () => {
  const [a, b] = [MONSTER_BUILDERS[TYPE](), MONSTER_BUILDERS[TYPE]()];
  const tris = meshes(a.root).reduce((n, m) => n + m.geometry.index.count / 3, 0);
  assert.ok(tris > 60000 && tris < 80000, `${tris} triangles`);
  for (const k of ['skirts', 'wingL', 'wingR', 'sleeveL', 'sleeveR', 'mane', 'tress', 'fall', 'locks', 'jaw', 'brand', 'torch', 'sun', 'rays', 'ring', 'mote']) assert.ok(a.parts[k], k);
  assert.equal(a.parts.wicks.length, 7);
  assert.ok(a.ember !== b.ember && a.ember !== a.fire, 'each burns by itself, and her flames apart from the fire in her glass');
  assert.equal(meshes(a.parts.body)[0].geometry, meshes(b.parts.body)[0].geometry, 'they share the carving');
  assert.ok(!JOINT_TYPES.includes(TYPE), 'her wrists and ankles are her own');
  const m = ashara();
  run(m, 0.5);
  const p = m.model.parts;
  const top = Math.max(...p.wicks.map((o) => boxOf(o).max.y)) - m.y;
  assert.ok(top > 6.4 && top < 8, `her flames stand ${top} m up`);
  assert.ok(at(p.armL).distanceTo(at(p.armR)) < top / 4, 'and her shoulders are narrow for it');
  assert.ok(boxOf(p.brand).max.y > at(p.head).y + 0.8, 'the claws of the brand stand by her crown');
});

test('nothing goes through the sun as she stands, walks and runs: it hangs over her palm, clear of her', () => {
  for (const [state, speed] of [['idle', 0], ['wander', 1], ['chase', 3]]) {
    const m = ashara(state);
    run(m, 1, { speed });
    const p = m.model.parts;
    run(m, 4, { speed, seen: () => {
      if (m.fighting.habit > 0) return;
      const off = at(p.sun).sub(at(p.handL));
      assert.ok(off.y > 0.3 && off.length() < 1.3, `${state}: ${off.toArray()} from her hand`);
      assert.ok(at(p.sun).distanceTo(at(p.ring)) < 0.25, `${state}: in the ring`);
      const [head, body] = [p.head, p.body].map((o) => apartBy(boxOf(p.core), new THREE.Box3().setFromObject(o.children.find((c) => c.isMesh), true)));
      assert.ok(head > 0.2 && body > 0.05, `${state}: ${head} m from her head, ${body} from her body`);
    } });
  }
});

test('her legs stay inside her gown as she walks and runs, and the foot of the brand is on the floor when she stands', () => {
  const ray = new THREE.Raycaster();
  for (const [state, speed] of [['wander', 1], ['chase', 3]]) {
    const m = ashara(state);
    run(m, 1, { speed });
    const p = m.model.parts;
    const thighs = [p.legL, p.legR].flatMap((o) => o.children.filter((c) => c.isMesh));
    let [n, looks, bare] = [0, 0, 0];
    run(m, 2, { speed, seen: () => {
      if (n++ % 12) return;
      for (const a of [-0.8, 0, 0.8]) for (let y = -0.25; y > -1.3; y -= 0.2) for (let x = -0.6; x <= 0.6; x += 0.15) {
        const from = at(p.hip).add(V(Math.cos(a) * x + Math.sin(a) * 5, y, -Math.sin(a) * x + Math.cos(a) * 5));
        ray.set(from, V(-Math.sin(a), 0, -Math.cos(a)));
        const hit = ray.intersectObject(p.hip, true)[0]?.object;
        if (hit) looks++;
        if (thighs.includes(hit)) bare++;
      }
    } });
    assert.ok(looks > 500 && bare < looks * 0.05, `${state}: ${bare} of ${looks} looks at the gown meet a thigh`);
  }
  const m = ashara();
  run(m, 1);
  const foot = m.model.parts.brand.localToWorld(V(0, -BUTT * CIN_U, 0)).y - m.y;
  assert.ok(Math.abs(foot) < 0.12, `the foot of the brand is ${foot} m off the floor`);
});

test('fire stands up straight whatever her head does and streams behind as she runs, and the seven sing one after another', () => {
  const tip = (m, i = 3) => V(0, 1, 0).transformDirection(m.model.parts.wicks[i].matrixWorld);
  const m = ashara();
  run(m, 1);
  let least = 1;
  const loud = new Set();
  run(m, 30, { seen: () => {
    if (m.fighting.habit > 0) return;
    least = Math.min(least, tip(m).y);
    const high = m.model.parts.wicks.map((o) => o.scale.y);
    const top = Math.max(...high);
    if (top > 1.15) loud.add(high.indexOf(top));
  } });
  assert.ok(least > 0.9, `standing it leans to ${least} at most`);
  assert.equal(loud.size, 7, `she uses them all: ${[...loud]}`);
  const r = ashara('chase');
  run(r, 2, { speed: 3 });
  let [back, n] = [0, 0];
  run(r, 2, { speed: 3, seen: () => { back += tip(r).z; n++; } });
  assert.ok(back / n < -0.15, `running it lies back: ${back / n}`);
});

test('she slings the sun out of the claws of her brand, or sings it away from her lips; and what flies is that sun', () => {
  assert.equal(strokesOf(TYPE), 2);
  for (const kind of [0, 1]) {
    const seen = [];
    const shots = [];
    let left = null;
    blow(kind, (m, s) => {
      const p = m.model.parts;
      seen.push({ s, sun: at(p.sun), claws: at(p.sun).distanceTo(inHer(m, clawsAt)), lips: at(p.sun).distanceTo(at(p.jaw)), haft: offHaft(m), jaw: p.jaw.rotation.x, head: at(p.head), torch: p.torch.scale.y, through: Math.abs(V(0, 1, 0).transformDirection(p.ring.matrixWorld).z) });
      if (s < -0.02) assert.ok(p.sun.visible, `at ${s.toFixed(2)} it has gone already`);
      if (s > -0.02 && !left) left = at(p.sun);
      if (s > 0.03) assert.ok(!p.sun.visible, `at ${s.toFixed(2)} she still has it`);
    }, { spawnProjectile: (o) => shots.push(o) });
    assert.equal(shots.length, 1);
    const [o] = shots;
    assert.equal(o.kind, 'sunbolt');
    assert.ok(o.z > 0.8 && Math.abs(o.x) < 1.8 && V(o.x, o.y, o.z).distanceTo(left) < 0.8, `it leaves from before her: ${o.x} ${o.y} ${o.z}, and it was at ${left.toArray()}`);
    const back = seen.filter((q) => q.s > -0.35 && q.s < -0.2);
    const land = seen.find((q) => q.s >= -0.02);
    if (kind === 0) {
      for (const q of back) assert.ok(q.claws < 0.3 && q.haft < 0.75, `drawn back it is ${q.claws} m from the claws, and her other hand ${q.haft} from the haft`);
      assert.ok(back.every((q) => q.sun.y > q.head.y && q.sun.z < q.head.z + 0.3), 'up behind her shoulder');
      assert.ok(land.sun.z - back[0].sun.z > 2.5, `it comes ${land.sun.z - back[0].sun.z} m forward`);
      assert.ok(back.every((q) => q.torch < 0.4), 'there is no flame in the claws while the sun is there');
    } else {
      assert.ok(Math.min(...back.map((q) => q.lips)) < 1.5, `it comes to ${Math.min(...back.map((q) => q.lips))} m of her lips`);
      assert.ok(land.jaw > back[0].jaw + 0.15, 'she opens her mouth to it');
      assert.ok(land.through > 0.8, `the ring has its face down the line: ${land.through}`);
    }
    const flying = buildProjectileMesh(o);
    const { sun, rays, torch } = flamecallerForm().geos;
    const all = meshes(flying);
    for (const [k, geo] of Object.entries({ sun, rays, torch })) assert.ok(all.some((n) => Object.values(geo).includes(n.geometry)), `with her ${k}`);
    flying.updateMatrixWorld(true);
    let streams = null;
    flying.traverse((n) => { if (n.name === 'licks') streams = V(0, 1, 0).transformDirection(n.matrixWorld); });
    assert.ok(streams.dot(V(o.vx, o.vy, o.vz).normalize()) < -0.95, `its tail behind it: ${streams.toArray()}`);
  }
});

test('then she tips the brand over her palm, a drop falls into the empty ring, and it is a sun', () => {
  const seen = [];
  blow(0, (m, s) => {
    const p = m.model.parts;
    const [ring, claws] = [inHer(m, ringAt), inHer(m, clawsAt)];
    seen.push({ s, sun: p.sun.visible, big: p.core.scale.x, over: claws.y - ring.y, off: Math.hypot(claws.x - ring.x, claws.z - ring.z), mote: p.mote.visible && at(p.mote).distanceTo(ring) });
  }, { then: 2.2 });
  const born = seen.find((q) => q.s > 0.1 && q.sun);
  assert.ok(born && born.s > 0.68 && born.s < 0.84, `there is another at ${born?.s}`);
  assert.ok(born.over > 0.3 && born.off < 1, `the claws are ${born.over} m over the ring and ${born.off} to the side of it`);
  const drops = seen.filter((q) => q.mote !== false && q.s > 0.3);
  assert.ok(drops.length > 5 && drops.at(-1).mote < 0.5 && drops.at(-1).mote < drops[0].mote, 'the drop comes down to the ring');
  assert.ok(born.big < 0.55 && seen.at(-1).big > 0.85, `it is small, ${born.big}, and grows to ${seen.at(-1).big}`);
});

test('left alone she sings with the sun over her head, lights the flame that has gone out, draws a line of fire, and holds the sun up to see by', () => {
  const { seen: thrown, fx } = hears();
  const m = ashara('idle', { fx });
  const p = m.model.parts;
  const did = new Set();
  const line = [];
  let [high, lips, dark, touch, foot, claws, up] = [0, 0, false, 9, 9, 9, 0];
  run(m, 190, { seen: () => {
    const n = m.model.kind.habits.indexOf(m.fighting?.one);
    const before = thrown.emit.length;
    thrown.emit.length = 0;
    if (n < 0 || m.fighting.habit < 0.95) return;
    did.add(n);
    if (n === 0) { high = Math.max(high, at(p.sun).y - at(p.head).y); lips = Math.max(lips, p.jaw.rotation.x); }
    if (n === 1) {
      dark ||= !p.wicks[1].visible;
      if (!p.wicks[1].visible && p.mote.visible) touch = Math.min(touch, at(p.mote).distanceTo(at(p.wicks[1])));
    }
    if (n === 2 && before > 0) {
      const q = p.brand.localToWorld(V(0, -BUTT * CIN_U, 0));
      foot = Math.min(foot, q.y - m.y);
      line.push([q.x, q.y - m.y, q.z]);
    }
    if (n === 3) { claws = Math.min(claws, at(p.sun).distanceTo(inHer(m, clawsAt))); up = Math.max(up, at(p.sun).y - at(p.head).y); }
  } });
  assert.deepEqual([...did].sort(), [0, 1, 2, 3]);
  assert.ok(high > 1.6 && lips > 0.2, `the sun goes ${high} m over her neck, her mouth ${lips} open`);
  assert.ok(dark && touch < 0.75, `one of the seven is out, and her fingertip comes to ${touch} m of it`);
  const wide = Math.max(...line.map((q) => q[0])) - Math.min(...line.map((q) => q[0]));
  assert.ok(wide > 1.5 && foot > -0.15 && foot < 0.12, `the line is ${wide} m long, the foot of the brand at ${foot}`);
  assert.ok(claws < 0.25 && up > 1.6, `the sun is ${claws} m from the claws and ${up} over her neck`);
});

test('struck, her crown gutters and the sun shrinks, and she puts a hand before her face', () => {
  const m = ashara('chase');
  run(m, 1);
  const p = m.model.parts;
  const all = () => p.wicks.reduce((n, o) => n + o.scale.y, 0);
  const [was, big] = [all(), p.core.scale.x];
  m.stateN++;
  m.applyServerAnimState('stagger');
  Object.assign(m, { hitT: 0.34, hitWeight: 1, flashDir: { x: 0, z: -1 } });
  let [low, small] = [99, 9];
  run(m, 0.45, { seen: () => {
    low = Math.min(low, all());
    small = Math.min(small, p.core.scale.x);
    m.hitT = Math.max(0, m.hitT - DT);
  } });
  assert.ok(low < was * 0.8 && small < big * 0.9, `the seven ${was} to ${low}, the sun ${big} to ${small}`);
  assert.ok(at(p.handL).z > at(p.head).z + 0.3 && at(p.handL).y > at(p.armL).y, `her hand is at ${at(p.handL).toArray()}, her head at ${at(p.head).toArray()}`);
});

test('killed, the seven go out one by one, all she wears burns away, and the dark glass that stands there breaks and lies still', () => {
  for (const side of [1, -1]) {
    const { seen: thrown, fx } = hears();
    const m = ashara('chase', { fx });
    run(m, 1);
    const p = m.model.parts;
    const stood = boxOf(p.head).max.y - m.y;
    kill(m, side);
    const out = [];
    run(m, 1.04, { seen: () => { const n = p.wicks.filter((o) => o.visible).length; if (n !== out.at(-1)) out.push(n); } });
    assert.ok(out.length >= 5 && out.at(-1) === 0, `one by one: ${out}`);
    assert.ok(!p.sun.visible && thrown.burst.length > 0, 'the sun has gone out in a flash');
    assert.ok(!p.wingL.visible && !p.wingR.visible && !p.tress.visible, 'her wings and her hair have burnt');
    assert.ok(heat(m.model.fire) < 0.25, `there is no fire left in her: ${heat(m.model.fire)}`);
    assert.ok(at(p.head).y - m.y > stood * 0.6, `and still she stands, her head at ${at(p.head).y - m.y}`);
    run(m, 1.7);
    const parts = ['head', 'body', 'hip', 'armL', 'armR', 'elbowL', 'elbowR', 'kneeL', 'kneeR', 'hand', 'ring'];
    const lie = parts.map((k) => [k, boxOf(p[k])]);
    for (const [k, q] of lie) assert.ok(q.min.y - m.y > -0.14 && q.min.y - m.y < 0.16, `${k} lies at ${q.min.y - m.y}`);
    assert.ok(Math.max(...lie.map(([, q]) => q.max.y)) - m.y < stood * 0.45, `the heap is ${Math.max(...lie.map(([, q]) => q.max.y)) - m.y} m high, of ${stood}`);
    const was = lie.map(([k]) => at(p[k]).toArray());
    run(m, 0.4);
    lie.forEach(([k], i) => assert.ok(at(p[k]).distanceTo(V(...was[i])) < 0.05, `${k} still moves`));
  }
});
