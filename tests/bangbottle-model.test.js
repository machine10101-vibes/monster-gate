import assert from 'node:assert/strict';
import { test } from 'node:test';
import { GRAND_KITS } from '../src/data/grandBosses.js';
import { BANG_KIND, DONE, SONG } from '../src/entities/grand/bangbottle.js';
import { ANVIL, BANG_BONES, BANG_U as U, BIT, HANDLE, LEVERS, PILOT } from '../src/entities/grand/bangbottleForm.js';
import { MONSTER_BUILDERS } from '../src/entities/monsters.js';
import { bossBody, box, bright, meshes, way } from './support/bossBody.js';

/** Grand Fusemaster Bangbottle's suit (src/entities/grand/bangbottleForm.js) and how he works it (src/entities/grand/bangbottle.js). */
const TYPE = 'bangbottle';
const { kit } = GRAND_KITS[TYPE];
const SK = kit.skills;
const { boss, run, attack, habit, dies, at, low } = bossBody(TYPE, SK, U, BANG_KIND);
const parts = (m) => m.model.parts;
const fist = (m) => at(m, parts(m).handR, 0, -ANVIL);
const point = (m) => at(m, parts(m).bit, 0, -BIT);
const palm = (m, k) => at(m, parts(m)[`low${k}`], 0, -PILOT.low);

test('he is a very small goblin in a very large suit, with a door in the belly of it and four mortars behind', () => {
  const { root, parts: p } = MONSTER_BUILDERS[TYPE]();
  root.updateMatrixWorld(true);
  for (const o of meshes(root)) assert.ok(!o.geometry.attributes.position.array.some(Number.isNaN), 'whole');
  for (const k of ['door', 'needle', 'handle', 'bit', 'pilot', 'hat', 'rodR']) assert.ok(p[k], k);
  assert.ok(p.mortars.length === 4 && p.caps.length === 2 && p.levers.length === 2);
  const [all, head] = [box(root), box(p.head.children[0])];
  assert.ok(all.max.y > 2.3 && head.max.y - head.min.y < all.max.y / 4);
});

test('its feet are on the floor and its fists out of it; its arms are joined to it; and his hands are on the levers when they are on nothing else', () => {
  const worst = { feet: [9], fist: [9], drill: [9], rod: [9], hands: [0] };
  const least = (k, v, what) => { if (v < worst[k][0]) worst[k] = [v, what]; };
  const see = (m, what, busy) => {
    const p = parts(m);
    least('feet', Math.min(low(m, p.footL), low(m, p.footR)), what);
    least('fist', low(m, p.handR.children[0]), what);
    least('drill', point(m).y, what);
    // However far it is let out, the rod is still in the cylinder.
    least('rod', BANG_BONES.grip + 2.6 - 1 + 14 - -p.handR.position.y / U - 12.6 + 10.8, what);
    if (!busy) for (const [k, s, l] of [['L', -1, 0], ['R', 1, 1]]) { const d = palm(m, k).distanceTo(at(m, p.levers[l], 0, PILOT.knob)) / U / m.baseScale; if (d > worst.hands[0]) worst.hands = [d, what, s * LEVERS[0]]; }
  };
  for (const [speed, spin] of [[0, 0], [1.4, 0], [3.1, 0], [0, 1.2]]) for (const state of ['idle', 'chase']) run(boss(state), 1.2, { speed, spin, seen: (m) => see(m, `${state} at ${speed}, ${spin}`, m.fighting?.habit > 0.01) });
  for (const name in SK) attack(name, (m, s) => see(m, `${name} at ${s.toFixed(2)}`, name !== 'drillrush'), { lunge: SK[name].lunge || 0 });
  for (let n = 0; n < 3; n++) habit(boss('idle'), n, (m, u) => see(m, `habit ${n} at ${u.toFixed(2)}`, true));
  assert.ok(worst.feet[0] > -0.2, `its feet: ${worst.feet}`);
  assert.ok(worst.fist[0] > -0.16, `the anvil: ${worst.fist}`);
  assert.ok(worst.drill[0] > -0.06, `the drill: ${worst.drill}`);
  assert.ok(worst.rod[0] > 0, `the rod: ${worst.rod}`);
  assert.ok(worst.hands[0] < 1.6, `his hands: ${worst.hands}`);
});

test('each of the five does what the marks say it will', () => {
  const saw = {};
  for (const name in SK) attack(name, (m, s) => { const p = parts(m); (saw[name] ||= []).push({ s, fist: fist(m), point: point(m), face: way(p.body, 0, 0, 1), red: p.needle.rotation.z, door: p.door.rotation.y, pulls: palm(m, 'L').distanceTo(at(m, p.handle, 0, PILOT.pull)) / U / m.baseScale, over: p.handle.rotation.x, kicks: p.mortars.map((o) => o.position.y), stage: [...(m.stage?.things || [])].filter(([, t]) => t.o.visible).map(([k, t]) => [k, t.o.position.clone().sub(m.obj.position)]) }); });
  const when = (name, a, b) => saw[name].filter((o) => o.s >= a && o.s <= b);
  assert.ok(Math.max(...when('kettlefist', -0.4, -0.1).map((o) => o.fist.y)) > 4.6, 'up');
  assert.ok(when('kettlefist', 0.02, 0.2).some((o) => o.fist.y < 0.8 && Math.hypot(o.fist.x, o.fist.z - SK.kettlefist.off) < SK.kettlefist.r), `and down, in the mark: ${when('kettlefist', 0.02, 0.2).map((o) => o.fist.toArray().map((v) => v.toFixed(1)))[3]}`);
  assert.ok(when('drillrush', 0.06, 0.4).every((o) => o.point.z > 3.4 && Math.abs(o.point.x) < SK.drillrush.w / 2), 'the drill is before it');
  assert.ok(when('steamvent', -0.2, 0).some((o) => o.red < -2) && when('steamvent', 0.45, 0.55).every((o) => o.red > 1), 'past the red, and out of it');
  SONG.forEach((t, i) => assert.ok(Math.min(...when('mortarsong', t, t + 0.06).map((o) => o.kicks[i])) < saw.mortarsong[0].kicks[i] - 0.05, `number ${i} plays`));
  const shells = when('mortarsong', -0.06, 0.07).flatMap((o) => o.stage);
  kit.spots('mortarsong', 0, 0, 0).forEach((q, i) => assert.ok(shells.some(([k, v]) => k === `shell${i}` && Math.hypot(v.x - q.x, v.z - q.z) < 1.2 && v.y < 2), `and one comes down on mark ${i}`));
  const pull = when('grandfinale', -1, -0.4);
  assert.ok(pull.every((o) => o.pulls < 1.6) && pull.at(-1).over < pull[0].over - 1, `he pulls the handle at ${HANDLE}: ${Math.max(...pull.map((o) => o.pulls))}`);
  assert.ok(when('grandfinale', 0, 0.72).some((o) => o.face.z < -0.9) && when('grandfinale', 1.2, 1.5).every((o) => o.face.z > 0.9), 'and it goes right round');
});

test('struck down it sits, and the fire goes out, and he takes his hat off', () => {
  const m = boss('chase');
  dies(m, DONE.gone - 0.2, () => {});
  const p = parts(m);
  assert.ok(at(m, p.hip).y < 1.2 && low(m, p.hip) > -0.3, `it is ${low(m, p.hip).toFixed(2)} m up`);
  assert.ok(low(m, p.handR) < 0.3 && low(m, p.handR) > -0.16 && point(m).y < 0.6);
  assert.ok(at(m, p.hat).y < at(m, p.head).y + 0.3, 'it is not on his head');
  assert.ok(bright(m.model.fire) < 0.1);
});
