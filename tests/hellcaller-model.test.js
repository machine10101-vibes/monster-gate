import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import * as THREE from 'three';
import { strokeOf } from '../src/entities/blow.js';
import { hellcallerForm } from '../src/entities/hellcallerForm.js';
import { JOINT_TYPES } from '../src/entities/limbJoints.js';
import { Monster, MONSTER_BUILDERS } from '../src/entities/monsters.js';
import { serverAnimState, strokesOf } from '../src/entities/serverAnim.js';
import { buildProjectileMesh } from '../src/systems/skillfx.js';

const DT = 1 / 60;
// Its fire, its heart and its jests go by World 1's clock: here it runs with the frames.
const realNow = Date.now;
let clock = 1e9;
Date.now = () => clock;
after(() => { Date.now = realNow; });
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const quiet = () => new Proxy({}, { get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : () => ({ mesh: new THREE.Object3D() })) });
/** What the effects are told to throw up: every spark as [x, y, z, vy, colour]. */
const hears = () => {
  const sparks = [];
  return { sparks, fx: new Proxy({}, { get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : (...a) => { if (k === 'emit') sparks.push([a[0], a[1], a[2], a[4], a[6]]); return { mesh: new THREE.Object3D() }; }) }) };
};
/** One of them as World 1 drives it, with nothing round it but flat ground and a hunter. */
function caller(state = 'idle', { fx = quiet(), id = 'm1', spawnProjectile = () => {} } = {}) {
  const m = new Monster({
    scene: new THREE.Scene(), monsters: [], fx, vfx: quiet(), audio: quiet(), hud: quiet(), time: 0,
    shake() {}, punch() {}, slowmo() {}, spawnProjectile, screenOf: () => [0, 0, false],
    world: { heightAt: () => 0, isWater: () => false, resolve: () => false, playable: () => true, clampToZone: (x, z) => [x, z], realm: 'over', canStep: () => true },
    player: { pos: { x: 0, y: 0, z: 9 }, dead: false },
  }, 'hellcaller', 0, 0);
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
/** The number of one of its throws in a row of them, and that throw from its first moment: `seen(m, s)` each frame, s seconds from the head leaving it. */
function cast(kind, seen, { then = 0, ...more } = {}) {
  const wind = 0.8;
  let n = 2;
  while (strokeOf({ type: 'hellcaller', serverId: 'm1', blow: { n } }, strokesOf('hellcaller')) !== kind) n++;
  const m = caller('chase', more);
  run(m, 1);
  let s = -wind;
  const each = () => seen(m, (s += DT));
  m.stateN = n;
  m.applyServerAnimState('windup');
  assert.equal(m.state, serverAnimState('hellcaller', 'windup', kind));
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
const meshes = (root) => {
  const out = [];
  root.traverse((o) => o.isMesh && out.push(o));
  return out;
};
const at = (o) => o.getWorldPosition(V());
const boxOf = (o) => new THREE.Box3().setFromObject(o, true);
/** What a joint carries itself, without what hangs from it. */
const own = (o) => o.children.filter((c) => c.isMesh).reduce((q, c) => q.expandByObject(c, true), new THREE.Box3());
/** How far one box is from another; less than nothing is in it. */
const apartBy = (p, q) => Math.max(p.min.y - q.max.y, q.min.y - p.max.y, p.min.x - q.max.x, q.min.x - p.max.x, p.min.z - q.max.z, q.min.z - p.max.z);
/** What of it is in its right fist: the end of the chain. */
const fist = (m) => m.model.parts.handR.localToWorld(V(0, -0.14, 0));
/** How far the head in its hand is from the middle of its own. */
const apart = (m) => at(m.model.parts.orb).distanceTo(m.model.parts.head.localToWorld(V(0, 0.17, 0.08)));
const heat = (mat) => mat.color.r;

test('it is a thing of its own: goat-legged, in its own skin, a heart alight behind bare ribs and three heads on its horns', () => {
  const [a, b] = [MONSTER_BUILDERS.hellcaller(), MONSTER_BUILDERS.hellcaller()];
  const tris = meshes(a.root).reduce((n, m) => n + m.geometry.index.count / 3, 0);
  assert.ok(tris > 45000 && tris < 60000, `${tris} triangles`);
  for (const k of ['skirts', 'jaw', 'heart', 'cape', 'fingersL', 'orb', 'orbChin', 'crown']) assert.ok(a.parts[k], k);
  assert.equal(a.parts.bells.length, 3);
  const lights = [a.pulse, ...a.wits];
  assert.equal(new Set([...lights, a.fire, ...b.wits, b.pulse]).size, 11, 'its heart and each of the heads burns by itself');
  for (const [mat, o] of [[a.pulse, a.parts.heart], [a.wits[0], a.parts.orb], ...a.parts.bells.map((q, i) => [a.wits[i + 1], q.skull])]) assert.ok(meshes(o).some((n) => n.material === mat));
  assert.equal(meshes(a.parts.body)[0].geometry, meshes(b.parts.body)[0].geometry, 'they share the carving');
  assert.ok(!JOINT_TYPES.includes('hellcaller'), 'its wrists and ankles are its own');
  const m = caller();
  run(m, 0.5);
  const p = m.model.parts;
  const top = own(p.head).max.y;
  assert.ok(top > 3.2 && top < 4.2, `its horns stand ${top} m up`);
  assert.ok(own(p.head).max.x - own(p.head).min.x > at(p.armR).distanceTo(at(p.armL)) * 2.2, 'and reach out far past its shoulders');
  // The heart is to be seen between the ribs.
  const from = at(p.heart).add(V(0, 0, 3));
  const ray = new THREE.Raycaster();
  let sees = 0;
  const heart = meshes(p.heart);
  for (let x = -0.16; x <= 0.16; x += 0.02) for (let y = -0.16; y <= 0.16; y += 0.02) {
    ray.set(from.clone().add(V(x, y, 0)), V(0, 0, -1));
    if (heart.includes(ray.intersectObject(p.body, true)[0]?.object)) sees++;
  }
  assert.ok(sees > 20, `${sees} of 289 looks at its chest meet its heart`);
});

test('the heads hang straight down as it stands, swing out behind as it runs, and none goes through it or the floor', () => {
  const heads = (m) => m.model.parts.bells.map((b) => at(b.skull).sub(at(b.hook)).normalize());
  const still = caller();
  run(still, 2);
  for (const d of heads(still)) assert.ok(d.y < -0.98, `straight down: ${d.toArray()}`);
  let back = 0;
  let n = 0;
  for (const [state, speed] of [['idle', 0], ['wander', 1], ['chase', 3]]) {
    const m = caller(state);
    run(m, 1, { speed });
    const p = m.model.parts;
    run(m, 5, { speed, seen: () => {
      assert.ok(boxOf(p.orb).min.y > -0.02, `${state}: the head in its hand is ${boxOf(p.orb).min.y} m up`);
      assert.ok(Math.abs(at(p.orb).distanceTo(fist(m)) - (p.links.filter((o) => o.visible).length * 3.2 + 3.3) * 0.042 * 1.9) < 0.3, `${state}: as far from its fist as it has chain out`);
      if (m.fighting.habit > 0) return;
      assert.ok(apart(m) > 0.58 && apartBy(own(p.orb), own(p.body)) > -0.2, `${state}: ${apart(m)} m from its head, ${apartBy(own(p.orb), own(p.body))} from its body`);
      if (state === 'chase') for (const d of heads(m)) { back += d.z; n++; }
    } });
  }
  assert.ok(back / n < -0.05, `running they trail: ${back / n}`);
});

test('it whirls the head round over its horns and lets go, or bowls it along the floor; and what flies is that head, its fire behind it', () => {
  assert.equal(strokesOf('hellcaller'), 2);
  const past = [];
  for (const kind of [0, 1]) {
    const seen = [];
    const shots = [];
    let left = null;
    let turned = 0;
    let was = null;
    cast(kind, (m, s) => {
      const p = m.model.parts;
      seen.push([s, at(p.orb), own(p.head).max.y]);
      if (kind === 0 && s < -0.02) {
        const off = at(p.orb).sub(fist(m));
        const a = Math.atan2(off.x, off.z);
        if (was != null && s > -0.65) turned += Math.atan2(Math.sin(a - was), Math.cos(a - was));
        was = a;
      }
      if (s < -0.02) assert.ok(p.orb.visible, `at ${s.toFixed(2)} it has gone already`);
      if (s > -0.02 && !left) left = at(p.orb);
      if (s > 0.03 && s < 0.25) assert.ok(!p.orb.visible, `at ${s.toFixed(2)} it still has it`);
    }, { spawnProjectile: (o) => shots.push(o) });
    assert.equal(shots.length, 1);
    const [o] = shots;
    assert.equal(o.kind, 'skullbolt');
    assert.ok(o.z > -0.4 && V(o.x, o.y, o.z).distanceTo(left) < 1, `it leaves from where it is: ${o.x} ${o.y} ${o.z}, and it was at ${left.toArray()}`);
    const late = seen.filter(([s]) => s > -0.45 && s < -0.05);
    if (kind === 0) {
      assert.ok(Math.abs(turned) > 1.5 * 2 * Math.PI, `${(turned / 2 / Math.PI).toFixed(2)} times round`);
      assert.ok(late.every(([, q, top]) => q.y > top - 0.5), 'clear over its horns');
    } else assert.ok(Math.min(...late.map(([, q]) => q.z)) < -0.8 && Math.min(...seen.map(([, q]) => q.y)) < 0.7, `back behind it, and low: ${Math.min(...late.map(([, q]) => q.z))} ${Math.min(...seen.map(([, q]) => q.y))}`);
    past.push(Math.max(...late.map(([, q]) => q.y)));
    const flying = buildProjectileMesh(o);
    const { skull0, crown, link } = hellcallerForm().geos;
    const all = meshes(flying);
    for (const [k, piece] of Object.entries({ skull0, crown, link })) assert.ok(all.some((n) => Object.values(piece).includes(n.geometry)), k);
    flying.updateMatrixWorld(true);
    let streams = null;
    flying.traverse((n) => { if (n.name === 'licks') streams = V(0, 1, 0).transformDirection(n.matrixWorld); });
    assert.ok(streams.dot(V(o.vx, o.vy, o.vz).normalize()) < -0.95, `behind it: ${streams.toArray()}`);
  }
  assert.ok(past[0] > past[1] + 1, `one high, one low: ${past}`);
});

test('before it has done laughing the next is on its horn, and it takes that', () => {
  const seen = [];
  cast(0, (m, s) => {
    const p = m.model.parts;
    const hook = p.bells[2].hook.position.clone().set(9.6 * 0.042, 11.2 * 0.042, -0.042).applyMatrix4(p.head.matrixWorld);
    seen.push({ s, on: p.orb.visible, big: p.orb.scale.x, hook: fist(m).distanceTo(hook), hangs: at(p.orb).distanceTo(hook), jaw: p.jaw.rotation.x });
  }, { then: 1.9 });
  const next = seen.find((q) => q.s > 0.1 && q.on);
  assert.ok(next && next.s > 0.25 && next.s < 0.4 && next.big < 0.6, `it comes up small at ${next?.s}: ${next?.big}`);
  assert.ok(next.hook > 0.8 && next.hangs < 0.75, `on the hook, and its hand not yet there: ${next.hook} ${next.hangs}`);
  const takes = seen.find((q) => q.s > 0.66);
  assert.ok(takes.big > 0.95 && takes.hook < 0.45, `then its hand is, ${takes.hook} m from it`);
  const end = seen.at(-1);
  assert.ok(end.on && end.hook > 0.55 && end.hangs > 0.7, `and it has it: ${JSON.stringify(end)}`);
  assert.ok(Math.max(...seen.filter((q) => q.s > 0 && q.s < 0.6).map((q) => q.jaw)) > 0.4, 'laughing');
});

test('left alone it talks with the head in its hand, plagues the one on its left horn, dances, and takes its bow', () => {
  const m = caller();
  const p = m.model.parts;
  const did = new Set();
  let [near, answers, flicked, swings, bows] = [9, 0, 9, 0, 9];
  const up = [0, 0];
  const stood = 3.0;
  run(m, 190, { seen: () => {
    const n = m.model.kind.habits.indexOf(m.fighting?.one);
    if (n < 0 || m.fighting.habit < 0.9) return;
    did.add(n);
    if (n === 0) {
      near = Math.min(near, at(p.orb).distanceTo(at(p.jaw)));
      answers = Math.max(answers, p.orbChin.rotation.x);
      assert.ok(apart(m) > 0.6, `before its face, not in it: ${apart(m)}`);
    }
    if (n === 1) {
      const b = p.bells[0];
      flicked = Math.min(flicked, at(p.fingersL).distanceTo(at(b.skull)));
      swings = Math.max(swings, 1 + at(b.skull).sub(at(b.hook)).normalize().y);
    }
    if (n === 2) [p.footL, p.footR].forEach((o, i) => { up[i] = Math.max(up[i], at(o).y); });
    if (n === 3) bows = Math.min(bows, at(p.head).y);
  } });
  assert.deepEqual([...did].sort(), [0, 1, 2, 3]);
  assert.ok(near < 1.1 && answers > 0.3, `it holds it ${near} m from its mouth, and it answers: ${answers}`);
  assert.ok(flicked < 0.75 && swings > 0.06, `its hand comes to ${flicked} m of the other, that swings: ${swings}`);
  assert.ok(up.every((y) => y > 0.55), `one hoof up after the other: ${up}`);
  assert.ok(bows < stood * 0.75, `its head goes down to ${bows}`);
});

test('its heart beats twice and rests, and faster while it hunts', () => {
  const beats = (state) => {
    const m = caller(state);
    run(m, 1);
    let [n, was, up] = [0, 0, false];
    run(m, 10, { seen: () => { const k = m.model.parts.heart.scale.x; if (k > was) up = true; else if (up) { n++; up = false; } was = k; } });
    return n;
  };
  const [calm, hot] = [beats('idle'), beats('chase')];
  assert.ok(calm >= 14 && calm <= 18 && hot > calm * 1.7, `${calm} and ${hot} in ten seconds`);
});

test('struck, it goes back, and laughs', () => {
  const m = caller('chase');
  run(m, 1);
  const was = at(m.model.parts.head).z;
  m.stateN++;
  m.applyServerAnimState('stagger');
  Object.assign(m, { hitT: 0.34, hitWeight: 1, flashDir: { x: 0, z: -1 } });
  let [back, jaw, chins] = [9, 0, 0];
  run(m, 0.45, { seen: () => {
    const p = m.model.parts;
    back = Math.min(back, at(p.head).z);
    jaw = Math.max(jaw, p.jaw.rotation.x);
    chins = Math.max(chins, ...p.bells.map((b) => b.chin.rotation.x));
    m.hitT = Math.max(0, m.hitT - DT);
  } });
  assert.ok(back < was - 0.4 && jaw > 0.4 && chins > 0.2, `its head goes from ${was} to ${back}, its mouth ${jaw} open, and theirs ${chins}`);
});

test('killed, it lies on its back; the heads come off, roll away and go out one after another, and what was in them goes up', () => {
  for (const side of [1, -1]) {
    const { sparks, fx } = hears();
    const m = caller('chase', { fx });
    run(m, 1);
    const p = m.model.parts;
    const heads = [p.orb, ...p.bells.map((b) => b.skull)];
    kill(m, side);
    const out = heads.map(() => null);
    let u = 0;
    run(m, 3.1, { seen: () => {
      u += DT;
      m.model.wits.forEach((mat, i) => { if (out[i] == null && u > 0.5 && heat(mat) < 0.1) out[i] = u; });
      for (const o of heads) assert.ok(boxOf(o).min.y - m.y > -0.1, `at ${u.toFixed(2)} one is in the floor: ${boxOf(o).min.y - m.y}`);
    } });
    assert.ok(out.every((t, i) => t && (!i || t > out[i - 1] + 0.2)), `one after another: ${out}`);
    assert.ok(heat(m.model.pulse) < 0.1 && heat(m.model.fire) < 0.1, 'and its heart stops');
    for (const o of heads) assert.ok(boxOf(o).min.y - m.y < 0.06 && at(o).distanceTo(at(p.head)) > 0.6, `it lies on the floor away from its horns: ${boxOf(o).min.y - m.y} ${at(o).distanceTo(at(p.head))}`);
    for (const k of ['body', 'elbowL', 'elbowR', 'legL', 'legR']) {
      const { min, max } = boxOf(p[k]);
      assert.ok(min.y - m.y > -0.18 && min.y - m.y < 0.4 && max.y - m.y < 1.6, `${side} ${k} lies from ${min.y - m.y} to ${max.y - m.y}`);
    }
    const up = sparks.filter((q) => q[3] > 1.7).length;
    assert.ok(up > 40, `${up} wisps go up`);
  }
});
