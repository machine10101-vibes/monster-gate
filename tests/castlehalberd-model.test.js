import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { Monster, MONSTER_BUILDERS } from '../src/entities/monsters.js';
import { END, HALB_KIND, HOUR, KEYS, NAP, YAWN } from '../src/entities/grand/mobs/halberdier.js';
import { BAT, HALBERD, HALB_AT, HALB_U as U } from '../src/entities/grand/halberdForm.js';
import { noteBlow, strokeOf } from '../src/entities/blow.js';
import { JOINT_TYPES } from '../src/entities/limbJoints.js';
import { strokesOf } from '../src/entities/serverAnim.js';

/** The Castle Halberdier's body (src/entities/grand/halberdForm.js) and how he moves (src/entities/grand/mobs/halberdier.js). */
const TYPE = 'castlehalberd';
const DT = 1 / 60;
const FLOOR = 2;
const real = Date.now;
let clock = 1798286000000;
test.beforeEach(() => { clock = 1798286000000; Date.now = () => clock; });
test.afterEach(() => { Date.now = real; });

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const quiet = () => new Proxy({}, { get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : () => ({ mesh: new THREE.Object3D() })) });
const guard = (stateN = 1) => {
  const game = {
    scene: new THREE.Scene(), monsters: [], fx: quiet(), vfx: quiet(), audio: quiet(), hud: quiet(), time: 0,
    shake() {}, punch() {}, slowmo() {}, spawnProjectile() {}, screenOf: () => [0, 0, false],
    world: { heightAt: () => FLOOR, zoneAt: () => null, onDock: () => false, isWater: () => false, resolve: () => false, playable: () => true, clampToZone: (x, z) => [x, z], realm: 'over', canStep: () => true },
    player: { pos: { x: 0, y: FLOOR, z: 9 }, dead: false },
  };
  const m = new Monster(game, TYPE, 0, 0);
  return Object.assign(m, { spawnT: 0, yaw: 0, vyaw: 0, prevYaw: 0, phase: 0, y: FLOOR, serverAuthoritative: true, serverId: 'sangrave_test_3', stateN });
};
/** One frame, going at `speed` and turning at `spin`. */
function frame(m, { speed = 0, spin = 0 } = {}) {
  clock += 1000 * DT;
  m.yaw += spin * DT;
  m.x += Math.sin(m.yaw) * speed * DT;
  m.z += Math.cos(m.yaw) * speed * DT;
  if (m.dead) m.deadAnim(DT);
  else { m.t += DT; m.hitT = Math.max(0, (m.hitT || 0) - DT); m.animate(DT, 9); }
  m.obj.updateMatrixWorld(true);
}
/** He is told that he is in `state`, and goes on so for `secs`: `each(seconds into it)`. */
function told(m, state, secs, each, how) {
  m.stateN++;
  m.applyServerAnimState(state);
  for (let i = 0; i < Math.round(secs / DT); i++) { frame(m, how); each?.(i * DT); }
}
const at = (g, x = 0, y = 0, z = 0) => g.localToWorld(V(x, y, z).multiplyScalar(U));
const way = (g, x, y, z) => V(x, y, z).transformDirection(g.matrixWorld);
const box = (g) => new THREE.Box3().setFromObject(g, true);
const meshes = (root) => { const out = []; root.traverse((o) => o.isMesh && out.push(o)); return out; };
const BLOWS = HALB_KIND.plain;
/** One blow from beginning to end: `seen(m, s)`, s seconds from where it lands. */
function struck(n, seen) {
  const m = guard();
  told(m, 'chase', 0.8);
  while (strokeOf({ ...m, blow: { n: m.stateN + 1 } }, 3) !== n) m.stateN++;
  let s = -0.55;
  for (const [state, secs] of [['windup', 0.55], ['attack', 0.35], ['recover', 0.55], ['chase', 1]]) told(m, state, secs, () => { s += DT; seen(m, s); });
  return m;
}
/** What he does by himself in `secs`: `seen(m, habit, how far into it)`, whenever he is wholly about one of them. */
function minding(secs, seen) {
  const m = guard();
  m.t = 0;
  m.applyServerAnimState('idle');
  const did = new Set();
  for (let i = 0; i < secs * 60; i++) {
    clock += 1000 * DT;
    m.t += DT;
    m.animate(DT, 9);
    if (i % 2) continue;
    const n = HALB_KIND.habits.indexOf(m.fighting.one);
    if (n < 0 || m.fighting.habit < 0.95) continue;
    did.add(n);
    m.obj.updateMatrixWorld(true);
    seen(m, n, m.carriage.into);
  }
  assert.deepEqual([...did].sort(), [0, 1, 2, 3], 'he has been about all he does');
}
/** All that he can be about but dying: `see(m, what)`. */
function always(see) {
  for (const [state, how] of [['idle', {}], ['wander', { speed: 1.2 }], ['chase', { speed: 3 }], ['chase', { spin: 2.5 }]]) { const m = guard(); told(m, state, 2.5, (t) => see(m, `${state} ${JSON.stringify(how)} at ${t.toFixed(2)}`), how); }
  for (const n of [0, 1, 2]) struck(n, (m, s) => see(m, `${BLOWS[n]} at ${s.toFixed(2)}`, n, s));
  minding(260, (m, n, u) => see(m, `habit ${n} at ${u.toFixed(2)}`));
}
/** How far a fist is off the haft, and how far up that. */
const onHaft = (m, k) => { const q = m.model.parts.pole.worldToLocal(at(m.model.parts[`hand${k}`])).divideScalar(U); return { off: Math.hypot(q.x, q.z), up: q.y }; };
const dead = (m, side = 1) => Object.assign(m, { dead: true, deadT: 0, deadFlags: {}, deadSide: side, hvy: 0, loot: [1], keepBody: true });

test('he is a guard in black plate with a door on a pole, keys at his belt, and a bat asleep on the beak of it', () => {
  const [a, b] = [MONSTER_BUILDERS[TYPE](), MONSTER_BUILDERS[TYPE]()];
  a.root.updateMatrixWorld(true);
  assert.ok(!JOINT_TYPES.includes(TYPE), 'his wrists and ankles are his own');
  const p = a.parts;
  for (const k of ['pole', 'visor', 'plume', 'keys', 'bat', 'batwingL', 'batwingR', 'capL', 'capR', 'tasL', 'tasR', 'skirts', 'tail', 'jaw']) assert.ok(p[k], k);
  assert.ok(way(p.pole, 0, 1, 0).y > 0.9999 && Math.abs(box(p.pole).min.y) < 0.03, 'it stands on the floor');
  assert.ok(at(p.pole).x > 0.4 && box(p.pole).max.y > box(p.head).max.y + 0.2, 'at his right, and higher than he is');
  assert.ok(way(p.bat, 0, 1, 0).y < -0.95 && at(p.bat, 0, -BAT.feet, 0).distanceTo(at(p.pole, ...HALBERD.perch)) < 0.02, 'it hangs by its feet');
  assert.equal(p.visor.rotation.x, 0);
  assert.equal(meshes(p.body)[0].geometry, meshes(b.parts.body)[0].geometry, 'they share the carving');
  assert.ok(a.fire !== b.fire && a.mat !== b.mat, 'and each has his own light');
});

test('whatever he does, his fists are on the haft that are to be', () => {
  const worst = { R: [0], L: [0] };
  always((m, what) => {
    const two = m.fighting.sp.two;
    for (const k of two > 0.98 ? ['R', 'L'] : ['R']) { const { off } = onHaft(m, k); if (off > worst[k][0]) worst[k] = [off, what]; }
  });
  assert.ok(worst.R[0] < 0.9, `his right one is ${worst.R} units from it`);
  assert.ok(worst.L[0] < 1.2, `his left one is ${worst.L} units from it`);
});

test('and it goes neither through him nor through the floor', () => {
  const worst = { head: [9], trunk: [9], legs: [9], floor: [9] };
  const least = (k, v, what) => { if (v < worst[k][0]) worst[k] = [v, what]; };
  always((m, what, n, s) => {
    const p = m.model.parts;
    for (let y = HALBERD.butt; y <= HALBERD.point; y += 2) for (const z of y > HALBERD.head[0] && y < HALBERD.head[1] ? [0, HALBERD.edge, -6] : [0]) {
      const v = at(p.pole, 0, y, z);
      const from = (g) => g.worldToLocal(v.clone()).divideScalar(U);
      const h = from(p.head);
      least('head', Math.hypot(h.x / 4.6, (h.y - 6) / 6.4, h.z / 5.4), `${what} ${y} ${h.toArray().map((c) => c.toFixed(1))}`);
      const q = from(p.body);
      least('trunk', q.y < -4 || q.y > 13 ? 9 : Math.hypot(q.x / 7.4, q.z / 6), `${what} ${y} ${q.toArray().map((c) => c.toFixed(1))}`);
      for (const k of ['L', 'R']) { const t = from(p[`leg${k}`]); least('legs', t.y > 0 || t.y < -12 ? 9 : Math.hypot(t.x / 3.4, t.z / 3.6), `${what} ${y} ${k}`); }
      if (!(n === 0 && s > -0.1 && s < 0.9)) least('floor', v.y - FLOOR, `${what} ${y}`);
    }
  });
  assert.ok(worst.head[0] > 0.92, `in his helm: ${worst.head}`);
  assert.ok(worst.trunk[0] > 1, `in his chest: ${worst.trunk}`);
  assert.ok(worst.legs[0] > 0.8, `in his thigh: ${worst.legs}`);
  assert.ok(worst.floor[0] > -0.03, `in the floor: ${worst.floor}`);
});

test('a blow is the same for the windup and the strike, on every screen, and he has three', () => {
  assert.equal(strokesOf(TYPE), 3);
  assert.deepEqual(BLOWS, ['overhead', 'side', 'lunge']);
  const seen = new Set();
  for (let n = 1; n < 60; n++) {
    const [here, there] = [guard(n), { type: TYPE, serverId: 'sangrave_test_3', serverAuthoritative: true, stateN: n + 1 }];
    noteBlow(here, 'windup');
    const wound = strokeOf(here, 3);
    here.stateN++;
    noteBlow(here, 'attack');
    noteBlow(there, 'attack'); // one that came into sight as it went
    for (const m of [here, there]) assert.equal(strokeOf(m, 3), wound);
    seen.add(wound);
  }
  assert.equal(seen.size, 3);
});

test('he has it up over his head, and holds it there; and it comes down like the door, and stays in the floor', () => {
  let [high, held, lands, deep, ends] = [0, 0, 9, 9, 0];
  const stuck = [];
  struck(0, (m, s) => {
    const { pole, head } = m.model.parts;
    const edge = at(pole, 0, HALBERD.mid, HALBERD.edge);
    if (s < 0) { high = Math.max(high, edge.y - at(head).y); if (at(pole).y > at(head, 0, 10, 0).y) held += DT; }
    if (edge.y - FLOOR < 0.07 && lands === 9) lands = s;
    if (s > 0.02 && s < 0.4) { deep = Math.min(deep, box(pole).min.y - FLOOR); stuck.push(edge.clone()); }
    if (s > 1.4) ends = edge.y - FLOOR;
  });
  assert.ok(high > 2 && held > 0.2, `it is ${high.toFixed(1)} m over his chin, and his fists over his helm for ${held.toFixed(2)} s`);
  assert.ok(Math.abs(lands) < 0.03, `it is in the floor at ${lands.toFixed(3)} s`);
  assert.ok(deep > -0.35 && deep < -0.1, `${deep.toFixed(2)} m deep`);
  const slides = Math.max(...stuck.slice(6).map((v) => Math.hypot(v.x - stuck[6].x, v.z - stuck[6].z)));
  assert.ok(slides < 0.12, `and does not slide in it: ${slides.toFixed(2)} m`);
  assert.ok(ends > 0.8, 'and he has it out again');
});

test('he sweeps from the one wall to the other, and it is before him as it lands', () => {
  let [right, left, low, mid] = [-9, 9, 9, 9];
  struck(1, (m, s) => {
    const { pole } = m.model.parts;
    const v = at(pole, 0, HALBERD.mid, HALBERD.edge);
    if (s < 0) right = Math.max(right, v.x);
    if (s >= 0 && s < 0.3) { left = Math.min(left, v.x); low = Math.min(low, v.y - FLOOR); }
    if (Math.abs(s) < 0.02 && v.z > 2) mid = Math.min(mid, Math.abs(v.x) / v.z);
    // The edge goes first.
    if (Math.abs(s) < 0.02) assert.ok(way(pole, 0, 0, 1).x < -0.5, 'edge on');
  });
  assert.ok(right > 2.6 && left < -2.4, `from ${right.toFixed(1)} m to ${left.toFixed(1)} m`);
  assert.ok(low > 0.7 && low < 1.6, `${low.toFixed(2)} m over the floor`);
  assert.ok(mid < 0.5, `${mid.toFixed(2)} off straight ahead`);
});

test('or he has it under his arm like a lance, and all of him goes in behind it', () => {
  let [back, out, flat] = [9, -9, 0];
  struck(2, (m, s) => {
    const { pole } = m.model.parts;
    const tip = at(pole, 0, HALBERD.point, 0);
    if (s < 0) back = Math.min(back, tip.z);
    if (s > 0 && s < 0.1) { out = Math.max(out, tip.z); flat = Math.max(flat, Math.abs(way(pole, 0, 1, 0).y)); }
  });
  assert.ok(out - back > 2.2, `the point of it goes ${(out - back).toFixed(1)} m`);
  assert.ok(flat < 0.1, 'level');
});

test('the bat is off it when he fights, and goes round him; and is back on it when he does not', () => {
  const m = guard();
  const { bat, pole, head } = m.model.parts;
  const hangs = () => at(bat, 0, -BAT.feet, 0).distanceTo(at(pole, ...HALBERD.perch));
  told(m, 'idle', 2);
  assert.ok(hangs() < 0.03);
  const seen = [];
  told(m, 'chase', 5, (s) => { if (s > 2) seen.push(at(bat).sub(at(head))); });
  const round = new Set(seen.map((v) => Math.floor((Math.atan2(v.x, v.z) / Math.PI + 1) * 4)));
  assert.ok(round.size >= 7, `it is on ${round.size} sides of him`);
  assert.ok(Math.min(...seen.map((v) => v.length())) > 1 && way(bat, 0, 1, 0).y > 0.8, 'clear of him, and the right way up');
  told(m, 'idle', 3);
  assert.ok(hangs() < 0.03, `it is back: ${hangs().toFixed(2)} m`);
});

test('left alone he nods off and was not asleep; yawns, and his visor falls; knocks the hour, and listens; and counts his keys', () => {
  const best = { nods: 0, awake: 9, lifts: 0, hand: 9, jaw: 0, falls: 9, knocks: [], ear: 9, turns: 0, keys: 9, dim: 9 };
  let was = 0;
  minding(260, (m, n, u) => {
    const p = m.model.parts;
    const face = way(p.head, 0, 0, 1);
    if (n === 0) { if (u > NAP.nods[1][1] && u < NAP.wakes) { best.nods = Math.max(best.nods, -face.y); best.dim = Math.min(best.dim, m.model.fire.color.r); } if (u > NAP.wakes + 0.05 && u < 0.7) best.awake = Math.min(best.awake, Math.abs(face.y)); }
    if (n === 1) {
      best.lifts = Math.max(best.lifts, -p.visor.rotation.x);
      if (u > YAWN.lifts[0] && u < YAWN.lifts[1]) best.hand = Math.min(best.hand, at(p.handL).distanceTo(at(p.visor, -2.4, -5.6, 6.6)));
      best.jaw = Math.max(best.jaw, p.jaw.rotation.x);
      if (u > YAWN.falls + 0.08) best.falls = Math.min(best.falls, -p.visor.rotation.x);
    }
    if (n === 2) {
      const y = box(p.pole).min.y - FLOOR;
      if (was > 0.2 && y < 0.12) best.knocks.push(u);
      was = y < 0.12 ? 0 : Math.max(was, y);
      if (u > HOUR.hears[1] && u < HOUR.hears[2]) { best.ear = Math.min(best.ear, at(p.handL).distanceTo(at(p.head, -4, 5, 0))); best.turns = Math.max(best.turns, Math.abs(face.x)); }
    } else was = 0;
    if (n === 3) {
      if (u > KEYS.up[1] && u < KEYS.down[0]) best.keys = Math.min(best.keys, at(p.keys).distanceTo(at(p.head, 0, 5, 6)));
    }
  });
  assert.ok(best.nods > 0.55 && best.dim < 0.2, `his chin is on his chest, ${best.nods.toFixed(2)}, and his eyes shut`);
  assert.ok(best.awake < 0.15, 'and he is wide awake');
  assert.ok(best.lifts > 1.1 && best.hand < 0.35 && best.jaw > 0.4, `he puts it up ${best.lifts.toFixed(2)}, his hand ${best.hand.toFixed(2)} m from it, and yawns ${best.jaw.toFixed(2)}`);
  assert.ok(best.falls < 0.02, 'and it falls shut');
  assert.ok(best.knocks.length >= 3 && best.knocks.length % 3 === 0, `he knocks at ${best.knocks.map((k) => k.toFixed(2))}`);
  assert.ok(best.ear < 0.8 && best.turns > 0.3, `his hand is ${best.ear.toFixed(2)} m from where his ear is`);
  assert.ok(best.keys < 1.1, `the keys are ${best.keys.toFixed(2)} m from his visor`);
  const m = guard();
  told(m, 'chase', 1);
  assert.ok(at(m.model.parts.keys).distanceTo(at(m.model.parts.hip, ...HALB_AT.keys)) < 0.02, 'and else on his belt');
});

test('struck, his visor jumps, and claps to', () => {
  const m = guard();
  told(m, 'chase', 1);
  assert.equal(m.model.parts.visor.rotation.x, 0);
  Object.assign(m, { hitT: 0.34, hitWeight: 1, flashDir: { x: 0, z: -1 } });
  let up = 0;
  told(m, 'chase', 1.4, () => { up = Math.max(up, -m.model.parts.visor.rotation.x); });
  assert.ok(up > 0.25 && up < 1.3, `it is up by ${up.toFixed(2)}`);
  assert.equal(m.model.parts.visor.rotation.x, 0);
});

test('struck down he sits against his halberd, nods, is awake, and nods; and is asleep', () => {
  for (const side of [1, -1]) {
    const m = guard();
    told(m, 'chase', 1);
    dead(m, side);
    const p = m.model.parts;
    let [least, deep, off] = [9, '', 0];
    const nod = {};
    const lit = {};
    let foot = null;
    for (let i = 1; i <= 60 * 5; i++) {
      frame(m);
      const u = i * DT;
      if (u > END.plants + 0.05) { foot ||= at(p.pole, 0, HALBERD.butt, 0); off = Math.max(off, onHaft(m, 'R').off, onHaft(m, 'L').off); assert.ok(at(p.pole, 0, HALBERD.butt, 0).distanceTo(foot) < 0.02 && way(p.pole, 0, 1, 0).y > 0.999, `it stands, at ${u.toFixed(2)}`); }
      for (const [k, t] of [['sits', END.sits[1] + 0.1], ['nods', END.nods[1]], ['wakes', END.wakes + 0.1], ['sleeps', END.again[1] + 0.1], ['end', 4.9]]) if (Math.abs(u - t) < DT / 2) { nod[k] = -way(p.head, 0, 0, 1).y; lit[k] = m.model.fire.color.r; }
      if (i % 4 === 0) for (const k of ['handR', 'handL', 'head', 'body', 'legL', 'legR', 'hip', 'skirts', 'tail', 'keys', 'bat']) { const y = box(p[k]).min.y - FLOOR; if (y < least) [least, deep] = [y, `${k} at ${u.toFixed(2)}`]; }
    }
    assert.ok(least > -0.14, `${deep}: ${least.toFixed(2)}`);
    assert.ok(off < 1.3, `his fists are ${off.toFixed(2)} units off it`);
    assert.ok(at(p.hip).y - FLOOR < 0.75 && Math.min(at(p.kneeL).y, at(p.kneeR).y) > at(p.hip).y + 0.2, 'he sits, with his knees up');
    assert.ok(nod.nods > nod.sits + 0.25 && nod.wakes < nod.sits && nod.sleeps > 0.6 && nod.end > 0.6, `he nods: ${Object.entries(nod).map(([k, v]) => `${k} ${v.toFixed(2)}`)}`);
    assert.ok(lit.wakes > 0.6 && lit.end < 0.03, 'and his eyes are shut');
    assert.equal(p.visor.rotation.x, 0, 'and his visor');
    assert.ok(at(p.bat, 0, -BAT.feet, 0).distanceTo(at(p.pole, ...HALBERD.perch)) < 0.05 && way(p.bat, 0, 1, 0).y < -0.9, 'and the bat is where it was');
  }
});
