import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { GRAND_KITS } from '../src/data/grandBosses.js';
import { APART, DONE, KNOCKS, MOVES, VAELIS_KIND, pointsMeet } from '../src/entities/grand/vaelis.js';
import { TIP, VAELIS_U as U } from '../src/entities/grand/vaelisForm.js';
import { JOINT_TYPES } from '../src/entities/limbJoints.js';
import { MONSTER_BUILDERS } from '../src/entities/monsters.js';
import { V, bossBody, box, bright, meshes, way } from './support/bossBody.js';

/** Vaelis Twainblade's two halves (src/entities/grand/vaelisForm.js) and how they go about it (src/entities/grand/vaelis.js). */
const TYPE = 'twainblade';
const { skills: SK } = GRAND_KITS[TYPE].kit;
const { boss, run, attack, habit, dies, at, low } = bossBody(TYPE, SK, U, VAELIS_KIND);
const parts = (m) => m.model.parts;
const SIDES = [['L', -1], ['R', 1]];
const sword = (m, k) => (k === 'R' ? parts(m).hand : parts(m).offhand);
const tip = (m, k) => at(m, sword(m, k), 0, TIP[0], TIP[1]);
const grip = (m, k) => at(m, sword(m, k));
const palm = (m, k) => at(m, parts(m)[`hand${k}`]);
/** The middle of one of his halves, at the breast. */
const breast = (m, k) => at(m, parts(m)[`chest${k}`], 0, 6, 0);
/** How far his halves are from each other, in metres. */
const apart = (m) => breast(m, 'R').distanceTo(breast(m, 'L'));
/** Which way the half of a face looks. */
const looks = (m, k) => way(parts(m)[`face${k}`], 0, 0, 1);
const paces = [[0, 0], [1.3, 0], [3.4, 0], [0, 1.6]];
/** How near two lines (a to b, c to d) come to one another. */
const between = (a, b, c, d) => { let least = 99; const [l, p, q] = [new THREE.Line3(c, d), V(), V()]; for (let i = 0; i <= 60; i++) { p.lerpVectors(a, b, i / 60); least = Math.min(least, l.closestPointToPoint(p, true, q).distanceTo(p)); } return least; };

test('he is two halves, each on its own side of the middle, with a light between them, and a sword for each', () => {
  const { root, parts: p } = MONSTER_BUILDERS[TYPE]();
  root.updateMatrixWorld(true);
  assert.ok(!JOINT_TYPES.includes(TYPE), 'he has his own limbs');
  assert.ok(meshes(root).length < 60, `${meshes(root).length} meshes`);
  for (const [k, q] of SIDES) {
    for (const c of ['chest', 'hips', 'face']) {
      const o = p[c + k];
      for (const mesh of meshes(o)) {
        const x = mesh.geometry.attributes.position.array;
        let least = 99;
        for (let i = 0; i < x.length; i += 3) least = Math.min(least, q * x[i]);
        assert.ok(least > -0.005 || mesh.parent !== o, `${c}${k} is on its own side: ${least.toFixed(3)}`);
      }
    }
  }
  const mats = new Set(SIDES.flatMap(([k]) => meshes(p[`chest${k}`]).map((o) => o.material)).filter((o) => o.isMeshBasicMaterial));
  assert.equal(mats.size, 2, 'each has a light of his own');
  for (const o of meshes(root)) assert.ok(!o.geometry.attributes.position.array.some(Number.isNaN), 'whole');
});

test('whatever he is about, neither of his swords and neither of his capes goes through the floor', () => {
  const clear = (m, what) => {
    for (const [k] of SIDES) {
      if (sword(m, k).visible) assert.ok(low(m, sword(m, k)) > -0.06, `${what}: his sword ${k} ${low(m, sword(m, k)).toFixed(3)}`);
      assert.ok(low(m, parts(m)[`cape${k}`]) > -0.1, `${what}: his cape ${k} ${low(m, parts(m)[`cape${k}`]).toFixed(3)}`);
    }
  };
  for (const [speed, spin] of paces) for (const state of ['idle', 'chase']) run(boss(state), 3, { speed, spin, seen: (m) => clear(m, `${state} at ${speed}, ${spin}`) });
  for (const name in SK) attack(name, (m, s) => clear(m, `${name} at ${s.toFixed(2)}`));
  for (let n = 0; n < 4; n++) habit(boss('idle'), n, (m, u) => clear(m, `habit ${n} at ${u.toFixed(2)}`));
});

test('each hand is on the sword it holds, and he is one again after everything he does', () => {
  for (const name in SK) {
    let last = 9;
    attack(name, (m, s) => {
      last = apart(m);
      for (const [k] of SIDES) if (sword(m, k).visible) assert.ok(palm(m, k).distanceTo(grip(m, k)) < 0.14, `${name} at ${s.toFixed(2)}: hand ${k} is ${palm(m, k).distanceTo(grip(m, k)).toFixed(2)} m from it`);
    });
    assert.ok(last < 0.2, `${name}: ${last.toFixed(2)} m apart at the end`);
  }
});

test('he opens his arms, and the light in him; and both swords shut across each other before him', () => {
  const [wide, seam, shut] = [[], [], []];
  attack('crosscut', (m, s) => {
    if (s > -0.2 && s < -0.1) { wide.push(tip(m, 'R').x - tip(m, 'L').x); seam.push(apart(m)); }
    if (s > 0 && s < 0.2) shut.push(between(grip(m, 'R'), tip(m, 'R'), grip(m, 'L'), tip(m, 'L')));
    if (s > 0.12 && s < 0.28) assert.ok(tip(m, 'R').x < -0.4 && tip(m, 'L').x > 0.4, `each has gone over to the other side: ${tip(m, 'R').x.toFixed(2)}, ${tip(m, 'L').x.toFixed(2)}`);
  });
  assert.ok(Math.max(...wide) > 3.4, `${Math.max(...wide).toFixed(1)} m from point to point`);
  assert.ok(Math.max(...seam) > 0.35, `open by ${Math.max(...seam).toFixed(2)} m`);
  assert.ok(Math.min(...shut) < 0.45, `they pass ${Math.min(...shut).toFixed(2)} m from one another`);
});

test('he goes by on both sides at once: there is room for a hunter between them, and a sword from either side in it', () => {
  const [room, cut] = [[], []];
  attack('passing', (m, s) => {
    if (s < -0.04) assert.ok(apart(m) < 0.4, `together at ${s.toFixed(2)}`);
    if (s > 0.1 && s < 0.26) { room.push(apart(m)); for (const [k, q] of SIDES) cut.push(q * tip(m, k).x); }
  });
  assert.ok(Math.min(...room) > 1.3, `${Math.min(...room).toFixed(2)} m between them`);
  assert.ok(Math.min(...cut) < -0.1, `the points are over the middle: ${Math.min(...cut).toFixed(2)}`);
});

test('they turn twice round one another, back to back, with a sword out either way', () => {
  let [turned, before, most] = [0, null, 0];
  attack('twinwheel', (m, s) => {
    if (s < 0 || s > 0.52) return;
    const d = breast(m, 'R').sub(breast(m, 'L'));
    const a = Math.atan2(d.x, d.z);
    if (before != null) turned += Math.atan2(Math.sin(a - before), Math.cos(a - before));
    before = a;
    most = Math.max(most, apart(m));
    if (s > 0.06 && s < 0.4) {
      assert.ok(tip(m, 'R').distanceTo(tip(m, 'L')) > 4, `from point to point ${tip(m, 'R').distanceTo(tip(m, 'L')).toFixed(1)} m`);
      for (const [k] of SIDES) assert.ok(Math.abs(way(sword(m, k), 0, 1, 0).y) < 0.35, 'and they are level');
    }
  });
  assert.ok(Math.abs(turned) > Math.PI * 3.4 && Math.abs(turned) < Math.PI * 4.4, `${(turned / Math.PI / 2).toFixed(2)} times round`);
  assert.ok(most > 0.8, `${most.toFixed(2)} m between them`);
});

test('he goes up with the points together over him, and they come down each on his own; and then they are one', () => {
  const [high, met, over, two] = [[], [], [], []];
  attack('bothhalves', (m, s) => {
    const feet = Math.min(low(m, parts(m).footR), low(m, parts(m).footL));
    if (s < -0.6 || (s > 0.04 && s < 0.38)) assert.ok(feet < 0.12 && feet > -0.1, `he stands at ${s.toFixed(2)}: ${feet.toFixed(2)}`);
    if (s > -0.5 && s < -0.06) high.push(feet);
    if (s > -0.4 && s < -0.2) {
      met.push(tip(m, 'R').distanceTo(tip(m, 'L')));
      over.push(Math.min(tip(m, 'R').y, tip(m, 'L').y) - at(m, parts(m).head, 0, 8, 0).y);
      const v = pointsMeet(m, V()).multiplyScalar(m.baseScale);
      assert.ok(v.distanceTo(tip(m, 'R').lerp(tip(m, 'L'), 0.5)) < 0.12, `the star is where they meet: ${v.distanceTo(tip(m, 'R').lerp(tip(m, 'L'), 0.5)).toFixed(2)} m off`);
    }
    if (s > 0.04 && s < 0.4) two.push(apart(m));
  });
  assert.ok(Math.max(...high) > 1.6, `${Math.max(...high).toFixed(2)} m up`);
  assert.ok(Math.min(...met) < 0.7, `the points are ${Math.min(...met).toFixed(2)} m apart`);
  assert.ok(Math.min(...over) > 0.6, `and over his head: ${Math.min(...over).toFixed(2)}`);
  assert.ok(Math.min(...two) > 1.1, `each on his own: ${Math.min(...two).toFixed(2)}`);
});

test('he throws them both from behind his shoulders, and has nothing in his hands until they are back in them', () => {
  const [off, home] = MOVES.bladetoss.throws;
  const [back, out] = [[], []];
  attack('bladetoss', (m, s) => {
    const held = SIDES.map(([k]) => sword(m, k).visible);
    if (s > off + 0.02 && s < home - 0.02) { assert.deepEqual(held, [false, false], `gone at ${s.toFixed(2)}`); out.push(m.stage.shown); }
    if (s < off - 0.02 || s > home + 0.02) assert.deepEqual(held, [true, true], `his at ${s.toFixed(2)}`);
    if (s > -0.3 && s < -0.1) for (const [k] of SIDES) back.push(tip(m, k).z - breast(m, k).z);
  });
  assert.ok(Math.max(...back) < -0.4, `their points are behind him: ${Math.max(...back).toFixed(2)}`);
  assert.ok(out.length > 20 && out.every((n) => n === 2), 'and both are in the air');
});

test('left alone one of them sets out and the other does not; they knock their swords; the two faces have it out; and one is pressed down', () => {
  const open = [];
  habit(boss('idle'), 0, (m) => open.push(apart(m)));
  assert.ok(Math.max(...open) > 0.26 && open.at(-1) < 0.12, `${Math.max(...open).toFixed(2)} m, and shut again: ${open.at(-1).toFixed(2)}`);
  const near = [];
  const knocker = habit(boss('idle'), 1, (m, u) => { if (KNOCKS.some((k) => Math.abs(u - k) < 0.01)) near.push(between(grip(m, 'R'), tip(m, 'R'), grip(m, 'L'), tip(m, 'L'))); });
  assert.ok(near.length && Math.max(...near) < 0.35, `the blades are ${Math.max(...near).toFixed(2)} m from each other`);
  assert.ok(knocker.vaelis.rang >= 3, 'and there is a spark each time');
  let [met, nods] = [0, [[], []]];
  habit(boss('idle'), 2, (m, u) => {
    if (u < 0.3 || u > 0.74) return;
    met = Math.max(met, looks(m, 'R').angleTo(looks(m, 'L')));
    SIDES.forEach(([k], i) => nods[i].push(looks(m, k).y));
    assert.ok(looks(m, 'R').x < -0.3 && looks(m, 'L').x > 0.3, 'each looks at the other');
  });
  assert.ok(met > 1.5, `they have come round ${met.toFixed(2)}`);
  for (const n of nods) assert.ok(Math.max(...n) - Math.min(...n) > 0.1, 'and nod by turns');
  const [held, pressed] = [[], []];
  habit(boss('idle'), 3, (m, u) => {
    if (u > 0.24 && u < 0.38) held.push(tip(m, 'R').y);
    if (u > 0.68 && u < 0.76) { pressed.push(tip(m, 'R').y); assert.ok(between(grip(m, 'R'), tip(m, 'R'), grip(m, 'L'), tip(m, 'L')) < 0.45, 'the other is across it'); }
  });
  assert.ok(Math.min(...held) - Math.max(...pressed) > 0.9, `down by ${(Math.min(...held) - Math.max(...pressed)).toFixed(2)} m`);
});

test('dead, they come apart and look at one another; the one goes over, and the other goes to him and lies down where he was; and they are shut, and dark', () => {
  const m = run(boss('chase'), 1);
  const [faced, room, shut] = [[], [], []];
  dies(m, DONE.gone - 0.1, (q, u) => {
    for (const [k] of SIDES) {
      assert.ok(low(q, parts(q)[`chest${k}`]) > -0.12, `the half ${k} is on the floor at ${u.toFixed(2)}: ${low(q, parts(q)[`chest${k}`]).toFixed(2)}`);
      assert.ok(low(q, sword(q, k)) > -0.08, `and his sword at ${u.toFixed(2)}: ${low(q, sword(q, k)).toFixed(2)}`);
    }
    if (u > DONE.looks[1] && u < DONE.sun[0]) { faced.push(Math.min(-looks(q, 'R').x, looks(q, 'L').x)); room.push(apart(q)); }
    if (u > DONE.sun[1] + 0.2 && u < DONE.moon[0]) assert.ok(way(parts(q).chestR, 0, 1, 0).y < 0.2 && way(parts(q).chestL, 0, 1, 0).y > 0.8, `the one is down and the other is not, at ${u.toFixed(2)}`);
    if (u > DONE.shut + 0.2) shut.push(apart(q));
  });
  assert.ok(Math.min(...faced) > 0.6, `they look at one another: ${Math.min(...faced).toFixed(2)}`);
  assert.ok(Math.min(...room) > 1.8 * APART * U * 1.5, `${Math.min(...room).toFixed(2)} m apart`);
  assert.ok(Math.max(...shut) < 0.1, `and then ${Math.max(...shut).toFixed(2)}`);
  for (const [k] of SIDES) {
    assert.ok(Math.abs(way(parts(m)[`chest${k}`], 0, 1, 0).y) < 0.35, 'lying');
    assert.ok(Math.abs(way(sword(m, k), 0, 1, 0).y) < 0.2, 'the swords too');
    assert.ok(bright(m.model.lit[k]) < 0.2 && bright(m.model.lit[`blade${k}`]) < 0.25, 'and it is out');
  }
});
