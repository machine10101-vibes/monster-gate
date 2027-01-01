import assert from 'node:assert/strict';
import { test } from 'node:test';
import { GRAND_KITS } from '../src/data/grandBosses.js';
import { LANCE, MADAM_U as U } from '../src/entities/grand/madamForm.js';
import { DONE, MADAM_KIND } from '../src/entities/grand/madamsquib.js';
import { MONSTER_BUILDERS } from '../src/entities/monsters.js';
import { V, bossBody, box, bright, meshes, way } from './support/bossBody.js';

/** Madam Squib's body (src/entities/grand/madamForm.js) and how she goes about it (src/entities/grand/madamsquib.js). */
const TYPE = 'madamsquib';
const { kit } = GRAND_KITS[TYPE];
const SK = kit.skills;
const { boss, run, attack, habit, dies, at, low } = bossBody(TYPE, SK, U, MADAM_KIND);
const parts = (m) => m.model.parts;
const mouth = (m) => at(m, parts(m).pole, 0, LANCE.mouth);
const bell = (m) => at(m, parts(m).pole, 0, LANCE.bell);
/** How far her right fist is off the pipe, in units. */
const off = (m) => { const q = parts(m).pole.worldToLocal(parts(m).handR.getWorldPosition(V())).divideScalar(U); return Math.hypot(q.x, q.z); };

test('she has a hat with three rockets in it, goggles on the front of that, and a lance longer than she is', () => {
  const { root, parts: p } = MONSTER_BUILDERS[TYPE]();
  root.updateMatrixWorld(true);
  for (const k of ['pole', 'hat', 'hatA', 'hatB', 'hatC', 'goggles', 'skirts', 'earL', 'earR', 'jaw']) assert.ok(p[k], k);
  for (const o of meshes(root)) assert.ok(!o.geometry.attributes.position.array.some(Number.isNaN), 'whole');
  assert.ok(box(p.pole).max.y > 2 && box(p.pole).min.y < 0.05, 'it stands on its bell');
  assert.ok(box(p.hat).max.y > 2, 'and she is taller than a goblin is');
});

test('she has hold of it whatever she does, and nothing of hers goes into the floor', () => {
  const worst = { hand: [0], lance: [9], feet: [9], coat: [9] };
  const least = (k, v, what) => { if (v < worst[k][0]) worst[k] = [v, what]; };
  const see = (m, what) => {
    if (off(m) > worst.hand[0]) worst.hand = [off(m), what];
    least('lance', low(m, parts(m).pole.children[0]), what);
    least('feet', Math.min(low(m, parts(m).footL), low(m, parts(m).footR)), what);
    least('coat', low(m, parts(m).skirts), what);
  };
  for (const [speed, spin] of [[0, 0], [1.4, 0], [3.6, 0], [0, 1.6]]) for (const state of ['idle', 'chase']) run(boss(state), 1.6, { speed, spin, seen: (m) => see(m, `${state} at ${speed}, ${spin}`) });
  for (const name in SK) attack(name, (m, s) => see(m, `${name} at ${s.toFixed(2)}`), { lunge: SK[name].lunge || 0 });
  for (let n = 0; n < 3; n++) habit(boss('idle'), n, (m, u) => see(m, `habit ${n} at ${u.toFixed(2)}`));
  assert.ok(worst.hand[0] < 1.8, `her hand: ${worst.hand}`);
  assert.ok(worst.lance[0] > -0.08, `the lance: ${worst.lance}`);
  assert.ok(worst.feet[0] > -0.16, `her feet: ${worst.feet}`);
  assert.ok(worst.coat[0] > 0, `her coat: ${worst.coat}`);
});

test('each of the five does what the marks say it will', () => {
  const saw = {};
  for (const name in SK) attack(name, (m, s) => { (saw[name] ||= []).push({ s, mouth: mouth(m), bell: bell(m), seat: at(m, parts(m).hip), feet: Math.min(low(m, parts(m).footL), low(m, parts(m).footR)), face: way(parts(m).hip, 0, 0, 1), goggles: way(parts(m).head, 0, 1, 0).dot(at(m, parts(m).goggles).sub(at(m, parts(m).head))) / U / m.baseScale, stage: [...(m.stage?.things || [])].filter(([, t]) => t.o.visible).map(([k, t]) => [k, t.o.position.clone().sub(m.obj.position)]) }); });
  const when = (name, a, b) => saw[name].filter((o) => o.s >= a && o.s <= b);
  const yaw = (o) => Math.atan2(o.mouth.x - o.bell.x, o.mouth.z - o.bell.z);
  assert.ok(when('rocketlance', -0.4, -0.05).every((o) => Math.abs(yaw(o)) < 0.16), 'she has an eye to it');
  assert.ok(Math.max(...when('rocketlance', 0, 0.3).flatMap((o) => o.stage.map(([, v]) => v.z))) > SK.rocketlance.l - 2, 'and it goes the length of the mark');
  const wheel = when('catherinewheel', -0.05, 0.6);
  assert.ok(Math.max(...wheel.map((o) => o.mouth.y)) > 3 && Math.min(...wheel.map((o) => o.mouth.y)) < 1 && wheel.some((o) => o.face.z < -0.9), 'over and over, and round');
  const [first, last] = [when('romancandle', -0.08, -0.02)[0], when('romancandle', 0.45, 0.5)[0]].map(yaw);
  assert.ok(first < -0.4 && last > 0.4, `from the one side to the other: ${first.toFixed(2)} to ${last.toFixed(2)}`);
  assert.ok(when('skyrockets', -0.95, -0.42).every((o) => o.mouth.y - o.bell.y > 3), 'up on end');
  const down = new Set(when('skyrockets', -0.1, 0.16).flatMap((o) => o.stage.filter(([k, v]) => k.startsWith('down') && v.y < 1.4).map(([k]) => k)));
  assert.equal(down.size, kit.spots('skyrockets', 0, 0, 0).length, 'and every one of them comes down');
  const ride = when('rocketride', 0.05, 0.45);
  assert.ok(ride.every((o) => o.feet > 0.05 && Math.abs(o.face.x) > 0.9 && o.goggles < 7), 'side-saddle, her feet off the floor and her goggles down');
  assert.ok(when('rocketride', 1.2, 1.6).every((o) => o.goggles > 8 && o.feet < 0.1), 'and off again');
});

test('struck down she sits, the three in her hat go up, and the lance lies beside her', () => {
  const m = boss('chase');
  const left = [];
  dies(m, DONE.gone - 0.2, (_, u) => left.push([u, ['hatA', 'hatB', 'hatC'].filter((k) => parts(m)[k].visible).length]));
  assert.deepEqual([...new Set(left.map(([, n]) => n))], [3, 2, 1, 0]);
  assert.ok(Math.abs(way(parts(m).pole, 0, 1, 0).y) < 0.2 && Math.abs(low(m, parts(m).pole)) < 0.12, `it is ${low(m, parts(m).pole).toFixed(2)} m up`);
  assert.ok(at(m, parts(m).hip).y < 0.8 && low(m, parts(m).hip) > -0.2, 'she is on the floor');
  assert.ok(bright(m.model.fire) < 0.1);
});
