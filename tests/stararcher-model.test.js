import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { GRAND_KITS } from '../src/data/grandBosses.js';
import { DONE, MOVES, SERETHA_KIND } from '../src/entities/grand/seretha.js';
import { ARROW, BOW, SERETHA_U as U, SEVEN } from '../src/entities/grand/serethaForm.js';
import { JOINT_TYPES } from '../src/entities/limbJoints.js';
import { MONSTER_BUILDERS } from '../src/entities/monsters.js';
import { V, bossBody, box, bright, meshes, way } from './support/bossBody.js';

/** Seretha Farshot, the Star Archer's body (src/entities/grand/serethaForm.js) and how she goes about it (src/entities/grand/seretha.js). */
const TYPE = 'stararcher';
const { skills: SK } = GRAND_KITS[TYPE].kit;
const { boss, run, attack, habit, dies, at, low } = bossBody(TYPE, SK, U, SERETHA_KIND);
const parts = (m) => m.model.parts;
const palm = (m) => at(m, parts(m).handL);
const grip = (m) => at(m, parts(m).hand);
const face = (m) => at(m, parts(m).head, 0, 3, 3);
/** The middle of the string, where an arrow goes on it. */
const nock = (m) => at(m, parts(m).hand, 0, BOW.rest, m.seretha.nock);
/** Each half of the string: from the end of its limb to the nock, in units. */
const string = (m) => parts(m).strings.map((o) => o.scale.y);
/** Her arrows: where the nock of each is, where its point is, and which way it looks. */
const arrows = (m) => {
  const [M, o] = [new THREE.Matrix4(), parts(m).arrows[0]];
  const out = [];
  for (let i = 0; i < o.count; i++) {
    o.getMatrixAt(i, M);
    if (M.getMaxScaleOnAxis() < 0.5) continue;
    M.premultiply(o.matrixWorld);
    const [from, tip] = [V().applyMatrix4(M).sub(m.obj.position), V(0, 0, ARROW * U).applyMatrix4(M).sub(m.obj.position)];
    out.push({ from, tip, way: tip.clone().sub(from).normalize() });
  }
  return out;
};
const paces = [[0, 0], [1.3, 0], [3.4, 0], [0, 1.6]];

test('she is a hooded elf with a cape of feathers, a comet on her shoulder and a bow longer than she is, seven stars to a limb', () => {
  const { root, parts: p } = MONSTER_BUILDERS[TYPE]();
  root.updateMatrixWorld(true);
  assert.ok(!JOINT_TYPES.includes(TYPE), 'she has her own limbs');
  assert.ok(meshes(root).length < 60, `${meshes(root).length} meshes`);
  const [bow, skull, tailR, tailL, guard] = [p.hand, p.head, p.tailR, p.tailL, p.guard].map(box);
  assert.ok(2 * BOW.long * U > skull.max.y - 0.1, `${(2 * BOW.long * U).toFixed(2)} m of bow, ${skull.max.y.toFixed(2)} m of her`);
  assert.ok(bow.max.y > skull.max.y - 0.2 && bow.min.y > -0.01 && bow.min.y < 0.12, 'and it stands on its foot by her');
  assert.equal(SEVEN.length, 7);
  assert.equal(p.sparks[0].count, 14);
  for (const t of [tailR, tailL]) assert.ok(t.max.y - t.min.y > 1 && t.min.z < -0.15, 'it hangs behind her to her calves');
  assert.ok(guard.min.x > 0.05 && guard.max.x > 0.35, 'the comet is on the one shoulder only');
  for (const o of meshes(root)) assert.ok(!o.geometry.attributes.position.array.some(Number.isNaN), 'whole');
});

test('whatever she is about, none of her bow, her arrows and her feathers goes through the floor', () => {
  const clear = (m, what) => {
    assert.ok(low(m, parts(m).hand) > -0.05, `${what}: her bow ${low(m, parts(m).hand).toFixed(3)}`);
    for (const k of ['tailR', 'tailL']) assert.ok(low(m, parts(m)[k]) > -0.12, `${what}: her cape ${low(m, parts(m)[k]).toFixed(3)}`);
    if (!/pinning/.test(what)) for (const { tip } of arrows(m)) assert.ok(tip.y > -0.02, `${what}: an arrow ${tip.y.toFixed(3)}`);
  };
  for (const [speed, spin] of paces) for (const state of ['idle', 'chase']) run(boss(state), 3, { speed, spin, seen: (m) => clear(m, `${state} at ${speed}, ${spin}`) });
  for (const name in SK) attack(name, (m, s) => clear(m, `${name} at ${s.toFixed(2)}`));
  for (let n = 0; n < 4; n++) habit(boss('idle'), n, (m, u) => clear(m, `habit ${n} at ${u.toFixed(2)}`));
});

test('the string is as long at a full draw as it is slack, and it is her fingers it comes back with', () => {
  const long = string(run(boss('idle'), 1));
  for (const [name, full, near] of [['threestars', 0, 0.3], ['farshot', 0, 0.3], ['starfall', MOVES.starfall.looses, 0.3], ['vault', 0, 0.3]]) {
    const back = [];
    attack(name, (m, s) => {
      string(m).forEach((v, i) => assert.ok(Math.abs(v - long[i]) < 1.4, `${name} at ${s.toFixed(2)}: ${v.toFixed(1)} for ${long[i].toFixed(1)}`));
      if (s > full - 0.2 && s < full - 0.02) {
        back.push(-m.seretha.nock);
        assert.ok(palm(m).distanceTo(nock(m)) < near, `${name} at ${s.toFixed(2)}: her hand is ${palm(m).distanceTo(nock(m)).toFixed(2)} m from it`);
      }
      if (s > full + 0.1 && s < full + 0.3) assert.ok(-m.seretha.nock < 8, `${name}: and it is home once it is let go`);
    });
    assert.ok(Math.max(...back) > 17, `${name}: drawn ${Math.max(...back).toFixed(1)} units`);
  }
});

test('three at once off a bow laid flat', () => {
  const seen = [];
  attack('threestars', (m, s) => {
    if (s > -0.2 && s < -0.02) seen.push({ all: arrows(m), limb: way(parts(m).hand, 0, 1, 0), y: grip(m).y });
    if (s > 0.02 && s < 0.35) assert.equal(arrows(m).length, 0, 'and they are gone');
  });
  assert.ok(seen.length > 8);
  for (const { all, limb, y } of seen) {
    assert.equal(all.length, 3);
    assert.ok(Math.abs(limb.y) < 0.24, `the bow is level: ${limb.y.toFixed(2)}`);
    assert.ok(y < 1.95, `and low: ${y.toFixed(2)}`);
    const turns = all.map((a) => Math.atan2(a.way.x, a.way.z)).sort((a, b) => a - b);
    assert.ok(turns[2] - turns[0] > 0.4 && turns[2] - turns[0] < 0.8, `they are ${(turns[2] - turns[0]).toFixed(2)} apart`);
    assert.ok(Math.abs(turns[1]) < 0.12, `the middle one goes down the hall: ${turns[1].toFixed(2)}`);
  }
});

test('the long one is drawn to her ear with the glass before her eye, and held still', () => {
  const tips = [];
  attack('farshot', (m, s) => {
    if (s < -0.24 || s > -0.02) return;
    const all = arrows(m);
    assert.equal(all.length, 1);
    tips.push(all[0].tip);
    assert.ok(all[0].way.z > 0.985, `it looks down the hall: ${all[0].way.z.toFixed(3)}`);
    assert.ok(Math.abs(parts(m).glass.rotation.x) < 0.3, 'the glass is down');
    assert.ok(palm(m).distanceTo(at(m, parts(m).head, -4.4, 2.3, 0.2)) < 0.4, `her hand is ${palm(m).distanceTo(at(m, parts(m).head, -4.4, 2.3, 0.2)).toFixed(2)} m from her ear`);
  });
  const all = new THREE.Box3().setFromPoints(tips).getSize(V());
  assert.ok(all.length() < 0.16, `its point goes ${all.length().toFixed(3)} m about`);
});

test('a handful goes straight up, and she has turned from it by the time it is down', () => {
  let most = 0;
  const [ups, turn] = [[], {}];
  attack('starfall', (m, s) => {
    const all = arrows(m);
    if (s < MOVES.starfall.looses - 0.02 && s > MOVES.starfall.looses - 0.14) { most = Math.max(most, all.length); ups.push(...all.map((a) => a.way.y)); }
    if (s > MOVES.starfall.looses + 0.03 && s < 0.3) assert.equal(all.length, 0, `they are up there: ${s.toFixed(2)}`);
    turn[s.toFixed(2)] = way(parts(m).body, 0, 0, 1);
  });
  assert.equal(most, 5);
  assert.ok(Math.max(...ups) > 0.95 && Math.min(...ups) > 0.75, `up, and a little apart: ${Math.min(...ups).toFixed(2)} to ${Math.max(...ups).toFixed(2)}`);
  assert.ok(turn['-0.60'].angleTo(turn['0.20']) > 0.9, `she turns ${turn['-0.60'].angleTo(turn['0.20']).toFixed(2)}`);
});

test('to be out of it she goes over backward, bow and all, and comes down on her feet', () => {
  const [over, high, left] = [[], [], []];
  attack('vault', (m, s) => {
    const feet = Math.min(low(m, parts(m).footR), low(m, parts(m).footL));
    if (s < -0.05) assert.ok(feet < 0.12, `she is on the floor at ${s.toFixed(2)}: ${feet.toFixed(2)}`);
    if (s > 0.02 && s < 0.5) { over.push(way(m.model.root, 0, 1, 0)); high.push(feet); left.push(way(m.model.root, 0, 1, 0).z); }
    if (s > 0.56) { assert.ok(way(m.model.root, 0, 1, 0).y > 0.95, `she is upright at ${s.toFixed(2)}`); assert.ok(feet < 0.14, `and down: ${feet.toFixed(2)}`); }
  });
  assert.ok(Math.min(...over.map((v) => v.y)) < -0.9, 'head down');
  assert.ok(left[4] < 0, 'backward');
  assert.ok(Math.max(...high) > 1.1, `${Math.max(...high).toFixed(2)} m up`);
});

test('for the pinning she has one up over her head, point down; and it is in the floor before her as she lands it, and stays there', () => {
  const [ups, stood] = [[], []];
  attack('pinning', (m, s) => {
    const all = arrows(m);
    if (s > -0.4 && s < -0.16) { assert.equal(all.length, 1); ups.push(palm(m).y - face(m).y); assert.ok(all[0].way.y < -0.85, `point down: ${all[0].way.y.toFixed(2)}`); }
    if (s > 0.02 && s < 0.5) { assert.equal(all.length, 1); stood.push(all[0].tip); assert.ok(palm(m).distanceTo(all[0].from) < 1.2, 'her hand is on it'); }
  });
  assert.ok(Math.max(...ups) > 0.6, `over her head: ${Math.max(...ups).toFixed(2)}`);
  const where = new THREE.Box3().setFromPoints(stood);
  assert.ok(where.max.y < 0 && where.min.y > -0.5, `its point is in the floor: ${where.min.y.toFixed(2)} to ${where.max.y.toFixed(2)}`);
  assert.ok(where.min.z > 0.5 && where.getSize(V()).length() < 0.12, `before her, and does not move: ${where.getSize(V()).length().toFixed(3)}`);
});

test('after every shot she reaches down for the next, and has it on the string before she looks at you', () => {
  for (const name of ['threestars', 'farshot', 'starfall', 'vault']) {
    const [when, quiver] = [[], []];
    attack(name, (m, s) => { if (s > MOVES[name].looses + 0.05) { quiver.push(palm(m).distanceTo(at(m, parts(m).quiver))); if (arrows(m).length) when.push(s); } });
    assert.ok(when[0] < 1.4, `${name}: it is out at ${when[0]?.toFixed(2)}`);
    assert.ok(Math.min(...quiver) < 0.95, `${name}: she was ${Math.min(...quiver).toFixed(2)} m from the quiver`);
  }
  const m = run(boss('chase'), 1.6);
  assert.equal(arrows(m).length, 1);
  assert.ok(palm(m).distanceTo(nock(m)) < 0.3);
});

test('left alone she follows what is not there; looks along an arrow; plucks the string to hear it; and draws on a far corner and lets it down', () => {
  const ways = [];
  habit(boss('idle'), 0, (m, u) => { if (u > 0.24 && u < 0.66) ways.push(palm(m).sub(at(m, parts(m).armL))); });
  assert.ok(Math.max(...ways.map((v) => v.y)) > 1, `her hand is up: ${Math.max(...ways.map((v) => v.y)).toFixed(2)}`);
  assert.ok(ways[0].angleTo(ways.at(-1)) > 0.7, `and goes across: ${ways[0].angleTo(ways.at(-1)).toFixed(2)}`);
  let looked = 0;
  habit(boss('idle'), 1, (m, u) => {
    if (u < 0.4 || u > 0.6) return;
    const [a] = arrows(m);
    looked++;
    assert.ok(a && Math.abs(a.way.y) < 0.3, 'she has it level');
    assert.ok(new THREE.Line3(a.from, a.tip).closestPointToPoint(face(m), true, V()).distanceTo(face(m)) < 0.7, 'before her face');
  });
  assert.ok(looked > 60);
  const pulls = [];
  habit(boss('idle'), 2, (m, u) => { pulls.push(-m.seretha.nock); if (u > 0.3 && u < 0.37) assert.ok(palm(m).distanceTo(nock(m)) < 0.3 && palm(m).z > at(m, parts(m).body, 0, 6, 0).z + 0.2, `two fingers to it, before her: ${palm(m).distanceTo(nock(m)).toFixed(2)}`); });
  assert.ok(Math.max(...pulls) > 7.4 && Math.max(...pulls) < 14, `${Math.max(...pulls).toFixed(1)}`);
  const far = [];
  habit(boss('idle'), 3, (m, u) => { far.push(-m.seretha.nock); if (u > 0.45 && u < 0.56) { const [a] = arrows(m); assert.ok(a?.way.z > 0.95, 'at the far end'); } });
  assert.ok(Math.max(...far) > 17, `drawn: ${Math.max(...far).toFixed(1)}`);
  assert.ok(far.at(-1) < 8, 'and let down');
});

test('dead, she has one left, and it goes the way they all went; the bow falls and its stars go out; and it comes down and stands in the floor by her', () => {
  const m = run(boss('chase'), 1);
  const [ups, stood, gone] = [[], [], []];
  dies(m, DONE.gone - 0.1, (q, u) => {
    const all = arrows(q);
    if (u > DONE.looses - 0.12 && u < DONE.looses - 0.02) ups.push(all[0].way.y);
    if (u > DONE.looses + 0.3 && u < DONE.looses + 0.6) gone.push(all[0]?.tip.y ?? 99);
    if (u > DONE.lands + 0.6) stood.push(all[0]);
    if (u < DONE.lets) assert.ok(low(q, parts(q).hand) > -0.06, `the bow is off the floor at ${u.toFixed(2)}: ${low(q, parts(q).hand).toFixed(2)}`);
    if (u > DONE.kneels[1] + 0.15) assert.ok(face(q).y < 2.35, `she is on her knees at ${u.toFixed(2)}: ${face(q).y.toFixed(2)}`);
  });
  assert.ok(Math.min(...ups) > 0.9, `straight up: ${Math.min(...ups).toFixed(2)}`);
  assert.ok(Math.min(...gone) > 12, `${Math.min(...gone).toFixed(0)} m up`);
  assert.ok(stood.length > 40);
  for (const a of stood) { assert.ok(a.way.y < -0.95, 'it stands'); assert.ok(a.tip.y < -0.2 && a.tip.y > -0.6, `with its point in the floor: ${a.tip.y.toFixed(2)}`); }
  assert.ok(Math.abs(way(parts(m).hand, 0, 1, 0).y) < 0.3, 'the bow lies');
  assert.ok(low(m, parts(m).hand) > -0.1, `on the floor: ${low(m, parts(m).hand).toFixed(2)}`);
  assert.ok(bright(m.model.lit.stars) < 0.3 && bright(m.model.lit.string) < 0.35, 'its lights are out');
  assert.ok(face(m).y < 2, `her head is down: ${face(m).y.toFixed(2)}`);
});
