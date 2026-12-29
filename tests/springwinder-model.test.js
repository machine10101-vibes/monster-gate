import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { Monster, MONSTER_BUILDERS } from '../src/entities/monsters.js';
import { BLAST, END, WINDER_KIND } from '../src/entities/grand/mobs/springwinder.js';
import { DRUM, FIRE, KEY, PIN, WIND_U as U } from '../src/entities/grand/winderForm.js';
import { noteBlow, strokeOf } from '../src/entities/blow.js';
import { JOINT_TYPES } from '../src/entities/limbJoints.js';
import { strokesOf } from '../src/entities/serverAnim.js';

/** The Winder's body (src/entities/grand/winderForm.js) and how it moves (src/entities/grand/mobs/springwinder.js). */
const TYPE = 'springwinder';
const TAU = Math.PI * 2;
const DT = 1 / 60;
const real = Date.now;
let clock = 1798286000000;
test.beforeEach(() => { clock = 1798286000000; Date.now = () => clock; });
test.afterEach(() => { Date.now = real; });

const quiet = () => new Proxy({}, { get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : () => ({ mesh: new THREE.Object3D() })) });
const winder = (stateN = 1) => {
  const game = {
    scene: new THREE.Scene(), monsters: [], fx: quiet(), vfx: quiet(), audio: quiet(), hud: quiet(), time: 0,
    shake() {}, punch() {}, slowmo() {}, spawnProjectile() {}, screenOf: () => [0, 0, false],
    world: { heightAt: () => 0, isWater: () => false, resolve: () => false, playable: () => true, clampToZone: (x, z) => [x, z], realm: 'over', canStep: () => true },
    player: { pos: { x: 0, y: 0, z: 9 }, dead: false },
  };
  const m = new Monster(game, TYPE, 0, 0);
  return Object.assign(m, { spawnT: 0, yaw: 0, vyaw: 0, prevYaw: 0, phase: 0, y: 0, serverAuthoritative: true, serverId: 'orrery_test_1', stateN });
};
/** It is told that it is in `state`, and goes on so for `secs`: `each(seconds into it)`. */
function told(m, state, secs, each) {
  m.stateN++;
  m.applyServerAnimState(state);
  for (let i = 0; i < Math.round(secs / DT); i++) {
    clock += 1000 * DT;
    m.t += DT;
    m.animate(DT, 9);
    m.obj.updateMatrixWorld(true);
    each?.(i * DT);
  }
}
const at = (g, x = 0, y = 0, z = 0) => g.localToWorld(new THREE.Vector3(x, y, z).multiplyScalar(U));
const way = (g, x, y, z) => new THREE.Vector3(x, y, z).transformDirection(g.matrixWorld);
const box = (g) => new THREE.Box3().setFromObject(g, true);
const bow = (m) => at(m.model.parts.hand, 0, KEY.bow, 0);
/** One that is about to give the blow `n`, of overhead, side and lunge. */
function about(n) {
  const m = winder();
  told(m, 'chase', 0.8);
  while (strokeOf({ ...m, blow: { n: m.stateN + 1 } }, 3) !== n) m.stateN++;
  return m;
}
/** That blow from beginning to end: `seen(m, s)`, s seconds from where it lands. */
function blow(n, seen) {
  const m = about(n);
  let s = -0.55;
  for (const [state, secs] of [['windup', 0.55], ['attack', 0.35], ['recover', 0.55]]) told(m, state, secs, () => { s += DT; seen(m, s); });
  told(m, 'chase', 1);
  return m;
}
/** What it does by itself in `secs`: `seen(m, habit, how far into it)`, whenever it is wholly about one of them. */
function minding(secs, seen) {
  const m = winder();
  m.t = 0;
  m.applyServerAnimState('idle');
  const did = new Set();
  for (let i = 0; i < secs * 60; i++) {
    clock += 1000 * DT;
    m.t += DT;
    m.animate(DT, 9);
    if (i % 3) continue;
    const n = WINDER_KIND.habits.indexOf(m.fighting.one);
    if (n < 0 || m.fighting.habit < 0.95) { seen(m, -1, 0); continue; }
    did.add(n);
    m.obj.updateMatrixWorld(true);
    seen(m, n, m.carriage.into);
  }
  assert.deepEqual([...did].sort(), [0, 1, 2, 3], 'it has been about all it does');
}

test('it is a boiler on two legs: a door in its belly, a chimney, a drum on its back, and a key as tall as a hunter that stands on the floor', () => {
  const b = MONSTER_BUILDERS[TYPE]();
  b.root.updateMatrixWorld(true);
  assert.ok(!JOINT_TYPES.includes(TYPE), 'its wrists and ankles are its own');
  const p = b.parts;
  for (const k of ['beard', 'striker', 'drum', 'coil', 'door', 'needle', 'stack', 'flap', 'apron', 'tails', 'capL', 'tasR', 'lump']) assert.ok(p[k], k);
  assert.ok(at(p.door).z > at(p.body).z + 0.2 && at(p.drum).z < at(p.body).z - 0.3 && box(p.stack).max.y > box(p.head).max.y);
  const key = box(p.hand);
  assert.ok(Math.abs(key.min.y) < 0.02 && (key.max.y - key.min.y) * 2 > 2.4, `its key stands ${key.min.y.toFixed(2)} off the floor, ${((key.max.y - key.min.y) * 2).toFixed(1)} m`);
  assert.ok(at(p.head).z > at(p.body).z + 0.2, 'it stoops');
  assert.ok(!p.lump.visible && b.tongues.length && b.tongues.every((n) => !n.visible), 'its coal and its fire are where they belong');
  // Two of them have one carving between them, and each its own light.
  const o = MONSTER_BUILDERS[TYPE]();
  assert.ok(o.fire !== b.fire && o.mat !== b.mat);
});

test('a blow is the same for the windup and the strike, on every screen, and it has three', () => {
  assert.equal(strokesOf(TYPE), 3);
  assert.deepEqual(WINDER_KIND.plain, ['overhead', 'side', 'lunge']);
  const seen = new Set();
  for (let n = 1; n < 60; n++) {
    const [here, there] = [winder(n), { type: TYPE, serverId: 'orrery_test_1', serverAuthoritative: true, stateN: n + 1 }];
    noteBlow(here, 'windup');
    const wound = strokeOf(here, 3);
    here.stateN++;
    noteBlow(here, 'attack');
    noteBlow(there, 'attack'); // one that came into sight as the blow fell
    for (const m of [here, there]) assert.equal(strokeOf(m, 3), wound);
    seen.add(wound);
  }
  assert.equal(seen.size, 3);
});

test('its spring is wound by the tooth, the needle goes up with it, and it all goes out in the stroke', () => {
  for (const n of [0, 1, 2]) {
    const wound = [];
    let [rest, high] = [null, 0];
    blow(n, (m, s) => {
      rest ??= m.model.parts.needle.rotation.z;
      if (s < 0) { wound.push(m.works.wound); high = Math.max(high, rest - m.model.parts.needle.rotation.z); }
      if (s > 0.24 && s < 0.5) assert.ok(m.works.wound < 0.02, `blow ${n}: ${m.works.wound.toFixed(2)} of it is left at ${s.toFixed(2)}`);
    });
    const still = wound.filter((v, i) => i && v > 0.05 && v < 0.95 && v - wound[i - 1] < 0.004).length;
    assert.ok(Math.max(...wound) > 0.97 && still >= 4, `blow ${n}: wound to ${Math.max(...wound).toFixed(2)}, and it waited ${still} frames between teeth`);
    assert.ok(high > 0.8, `blow ${n}: the needle goes ${high.toFixed(2)} up`);
  }
});

test('it hoists its key over its back, holds it there, and brings the bow of it down on the floor', () => {
  let [top, held, low, fore] = [0, 0, 9, 0];
  blow(0, (m, s) => {
    const y = bow(m).y;
    if (s < 0) { top = Math.max(top, y); if (y > 3.9) held++; } else if (s < 0.4) { low = Math.min(low, box(m.model.parts.hand).min.y); fore = Math.max(fore, bow(m).z); }
  });
  assert.ok(top > 4.2 && held >= 6, `the bow is ${top.toFixed(1)} m up, for ${held} frames`);
  assert.ok(low < 0.05 && low > -0.16, `and down to ${low.toFixed(2)}`);
  assert.ok(fore > 2.4, `${fore.toFixed(1)} m before it`);
});

test('it takes its key round, level, from one side of it to the other', () => {
  const [side, high] = [[], []];
  blow(1, (m, s) => { if (s > -0.2 && s < 0.14) side.push(bow(m).x); if (s > -0.03 && s < 0.1) high.push(bow(m).y); });
  assert.ok(Math.max(...side) - Math.min(...side) > 3.2, `${(Math.max(...side) - Math.min(...side)).toFixed(1)} m across`);
  assert.ok(Math.max(...high) < 2.8 && Math.min(...high) > 0.5, `between ${Math.min(...high).toFixed(1)} and ${Math.max(...high).toFixed(1)} m`);
});

test('its fire door bangs open, and what is in there comes out along the way it faces, and is gone', () => {
  let [shut, open, far, wide, low, many] = [0, 0, 0, 0, 9, 0];
  const M = new THREE.Matrix4();
  const v = new THREE.Vector3();
  const m = blow(2, (q, s) => {
    const { parts: p, tongues } = q.model;
    if (s < -0.2) shut = Math.max(shut, -p.door.rotation.y);
    if (s > 0 && s < 0.4) open = Math.max(open, -p.door.rotation.y);
    if (!tongues[0].visible) return;
    let live = 0;
    for (let i = 0; i < BLAST.n; i++) {
      tongues[0].getMatrixAt(i, M);
      if (Math.abs(M.determinant()) < 1e-9) continue;
      live++;
      v.setFromMatrixPosition(M).applyMatrix4(tongues[0].matrixWorld);
      [far, wide, low] = [Math.max(far, v.z), Math.max(wide, Math.abs(v.x)), Math.min(low, v.y)];
    }
    many = Math.max(many, live);
    assert.ok(s > BLAST.from - DT && s < BLAST.till + BLAST.flies + DT, `it burns at ${s.toFixed(2)}`);
  });
  assert.ok(shut < 0.2 && open > 1.6, `the door goes from ${shut.toFixed(2)} to ${open.toFixed(2)}`);
  assert.ok(many > BLAST.n * 0.6 && far > 3 && far < 5 && wide < 1.6 && low > 0.3, `${many} tongues, ${far.toFixed(1)} m out, ${wide.toFixed(1)} to the side, as low as ${low.toFixed(1)}`);
  assert.ok(m.model.tongues.every((n) => !n.visible) && -m.model.parts.door.rotation.y < 0.3, 'and it is shut in again');
});

test('left alone it winds itself with its key, puts coal on, nods off until its alarm goes, and has an ear to its key', () => {
  const best = { pin: 9, off: 9, turns: 0, both: 9, coal: 9, mouth: 9, open: 0, dim: 9, bright: 0, rings: 0, quiet: 0, ear: 9 };
  let turn = null;
  minding(420, (m, n, u) => {
    const p = m.model.parts;
    if (n < 0) return;
    if (n === 0 && u > 0.32 && u < 0.67) {
      const foot = at(p.hand, 0, KEY.foot, 0);
      best.pin = Math.min(best.pin, foot.distanceTo(at(p.body, ...PIN)));
      best.off = Math.min(best.off, way(p.hand, 0, 1, 0).dot(way(p.body, 0, 0, 1)));
      best.both = Math.min(best.both, Math.max(...[p.handL, p.handR].map((o) => { const h = p.hand.worldToLocal(at(o, 0, -1.4, 0)).divideScalar(U); return Math.hypot(h.x, h.z, Math.max(0, h.y, -13 - h.y)); })));
      const w = p.body.worldToLocal(at(p.hand, 1, 0, 0)).sub(p.body.worldToLocal(at(p.hand)));
      const a = Math.atan2(w.y, w.x);
      if (turn != null) best.turns += Math.max(0, Math.abs(Math.atan2(Math.sin(a - turn), Math.cos(a - turn))) - 0.002);
      turn = a;
    } else turn = null;
    if (n === 1) {
      best.open = Math.max(best.open, -p.door.rotation.y);
      if (p.lump.visible) { const q = p.body.worldToLocal(at(p.lump)).divideScalar(U); best.mouth = Math.min(best.mouth, q.distanceTo(new THREE.Vector3(...FIRE))); }
      best.bright = Math.max(best.bright, m.model.fire.color.r);
    } else assert.ok(!p.lump.visible, 'it has coal in its hand only to put it on');
    if (n === 2) {
      if (u < 0.58) { best.dim = Math.min(best.dim, m.model.fire.color.r); best.quiet = Math.max(best.quiet, m.works.ring); }
      if (u > 0.6 && u < 0.72) best.rings = Math.max(best.rings, m.works.ring);
    }
    if (n === 3 && u > 0.3 && u < 0.7) best.ear = Math.min(best.ear, Math.max(at(p.handL, 0, -2, 0).distanceTo(at(p.hand, 0, 5, 0)), 0));
  });
  assert.ok(best.pin < 0.2 && best.off > 0.9, `the foot of its key is ${best.pin.toFixed(2)} m from the pin, ${best.off.toFixed(2)} the way that stands`);
  assert.ok(best.turns > TAU, `it turns it ${(best.turns / TAU).toFixed(1)} times round, there and back`);
  assert.ok(best.both < 2.6, `both hands are within ${best.both.toFixed(1)} of the middle of its grip`);
  assert.ok(best.open > 1.5 && best.mouth < 9, `the door is ${best.open.toFixed(1)} open, and its coal comes within ${best.mouth.toFixed(1)} of the fire`);
  assert.ok(best.dim < 0.62 && best.bright > best.dim + 0.3, `its fire sinks to ${best.dim.toFixed(2)}, and flares to ${best.bright.toFixed(2)}`);
  assert.ok(best.quiet < 0.1 && best.rings > 0.8, `its alarm is ${best.quiet.toFixed(2)} while it sleeps, and then ${best.rings.toFixed(2)}`);
  assert.ok(best.ear < 0.35, `its other hand is within ${best.ear.toFixed(2)} m of its key`);
});

test('its alarm goes off when it has seen you, once, and when it is struck', () => {
  const m = winder();
  told(m, 'idle', 1);
  assert.ok(m.works.ring < 0.02);
  let rings = 0;
  told(m, 'chase', 0.7, () => { rings = Math.max(rings, m.works.ring); });
  assert.ok(rings > 0.9, `it rings ${rings.toFixed(2)}`);
  told(m, 'chase', 1.2);
  told(m, 'chase', 1, () => assert.ok(m.works.ring < 0.05, `and stops: ${m.works.ring.toFixed(2)}`));
  const flap = Math.abs(m.model.parts.flap.rotation.x);
  m.hitT = 0.34;
  m.flashDir = { x: 0, z: -1 };
  let [hit, lifts] = [0, 0];
  for (let i = 0; i < 60; i++) { m.hitT = Math.max(0, m.hitT - DT); told(m, 'chase', DT); hit = Math.max(hit, m.works.ring); lifts = Math.max(lifts, -m.model.parts.flap.rotation.x); }
  assert.ok(hit > 0.6 && lifts > flap + 0.3, `struck: ${hit.toFixed(2)}, its flap at ${lifts.toFixed(2)}`);
  assert.ok(m.works.ring < 0.05);
});

test('struck down it sits, its spring goes round and out of it, its head goes down by ticks, and its fire goes out', () => {
  for (const side of [1, -1]) {
    const m = winder();
    told(m, 'chase', 1);
    Object.assign(m, { dead: true, deadT: 0, deadFlags: {}, deadSide: side, hvy: 0, loot: [1], keepBody: true });
    const p = m.model.parts;
    const nods = [];
    let [least, spun, was, glow, before] = [9, 0, p.coil.rotation.z, null, null];
    for (let i = 1; i <= 60 * 3.2; i++) {
      clock += 1000 * DT;
      m.deadAnim(DT);
      m.obj.updateMatrixWorld(true);
      const u = i * DT;
      if (u < END.out - 0.02) { spun = Math.max(spun, Math.abs(p.coil.rotation.z - was) / DT); was = p.coil.rotation.z; before = at(p.coil).distanceTo(at(p.body, ...DRUM)); }
      if (i % 4 === 0) for (const o of [p.hand, p.body, p.hip, p.coil, p.door]) least = Math.min(least, box(o).min.y);
      if (u > END.out && u < END.dark[0]) nods.push(way(p.head, 0, 0, 1).y);
      if (Math.abs(u - 2) < DT / 2) glow = m.model.fire.color.r;
    }
    assert.ok(least > -0.16, `as low as ${least.toFixed(2)}`);
    assert.ok(way(p.body, 0, 1, 0).y > 0.6 && way(p.hip, 0, 1, 0).y > 0.95, 'it sits up');
    assert.ok(at(p.hip).y < 0.7 && box(p.hip).min.y - m.y < 0.08, `on the floor: ${(box(p.hip).min.y - m.y).toFixed(2)}`);
    for (const k of ['L', 'R']) { assert.ok(at(p[`foot${k}`]).z > at(p.hip).z + 0.8, 'its legs are out before it'); assert.ok(box(p[`hand${k}`]).min.y - m.y < 0.12, `its hand ${k} is ${(box(p[`hand${k}`]).min.y - m.y).toFixed(2)} off the floor`); }
    assert.ok(spun > 20 && before < 0.1, `its spring goes round at ${spun.toFixed(0)}`);
    assert.ok(at(p.coil).distanceTo(at(p.body, ...DRUM)) > 1 && at(p.coil).y < 0.4 && at(p.coil).z > -4 && Math.abs(way(p.coil, 0, 0, 1).y) > 0.9, `and lies on the floor: ${at(p.coil).toArray().map((v) => v.toFixed(2))}, ${way(p.coil, 0, 0, 1).y.toFixed(2)} flat`);
    assert.ok(Math.abs(way(p.hand, 0, 1, 0).y) < 0.2 && box(p.hand).min.y - m.y < 0.08, `its key lies: ${way(p.hand, 0, 1, 0).y.toFixed(2)}, ${(box(p.hand).min.y - m.y).toFixed(2)}`);
    const still = nods.filter((v, i) => i && Math.abs(v - nods[i - 1]) < 0.0015).length;
    assert.ok(nods.at(-1) < nods[0] - 0.3 && still > nods.length * 0.25, `its head goes down from ${nods[0].toFixed(2)} to ${nods.at(-1).toFixed(2)}, and waits for ${still} of ${nods.length}`);
    assert.ok(-p.door.rotation.y > 1.5 && glow > 0.3 && m.model.fire.color.r < 0.05, `its fire goes out, from ${glow.toFixed(2)}`);
  }
});
