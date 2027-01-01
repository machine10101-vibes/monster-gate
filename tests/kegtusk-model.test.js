import assert from 'node:assert/strict';
import { test } from 'node:test';
import { GRAND_KITS } from '../src/data/grandBosses.js';
import { DONE, KEGTUSK_KIND, SPILLS } from '../src/entities/grand/kegtusk.js';
import { KEGTUSK, KEGTUSK_U as U } from '../src/entities/grand/kegtuskForm.js';
import { MONSTER_BUILDERS } from '../src/entities/monsters.js';
import { bossBody, box, bright, meshes, way } from './support/bossBody.js';

/** Kegtusk's body (src/entities/grand/kegtuskForm.js) and how he goes about it (src/entities/grand/kegtusk.js). */
const TYPE = 'kegtusk';
const { kit } = GRAND_KITS[TYPE];
const SK = kit.skills;
const { boss, run, attack, habit, dies, at, low } = bossBody(TYPE, SK, U, KEGTUSK_KIND);
const parts = (m) => m.model.parts;
const tip = (m, side = 1) => at(m, parts(m).head, side * 13.6, 35 - KEGTUSK.head[1], 53 - KEGTUSK.head[2]);
const bend = (m, side) => at(m, parts(m).head, side * 8.8, 11.6 - KEGTUSK.head[1], 41.6 - KEGTUSK.head[2]);

test('he is a boar: most of him in his shoulders, and six kegs on his back, and a wick in his tail that is lit', () => {
  const { root, parts: p } = MONSTER_BUILDERS[TYPE]();
  root.updateMatrixWorld(true);
  for (const o of meshes(root)) assert.ok(!o.geometry.attributes.position.array.some(Number.isNaN), 'whole');
  assert.ok(p.kegs.length === 6 && p.tail.length === 4 && p.lids.length === 2 && p.legs.length === 4 && p.ring && bright(p.fire) > 0.7);
  const all = box(root);
  assert.ok(all.max.y > 2.4 && all.max.z - all.min.z > 4, 'as big as a wagon');
  assert.ok(box(p.body.children[0]).max.y > box(p.rump.children[0]).max.y + 0.5, 'he goes down behind');
});

test('whatever he does his feet are on the floor, his tusks and the ring are out of it, and so is the wick', () => {
  const worst = { feet: [9], tusk: [9], ring: [9], wick: [9], belly: [9] };
  const least = (k, v, what) => { if (v < worst[k][0]) worst[k] = [v, what]; };
  let frame = 0;
  const see = (m, what) => {
    if (frame++ % 3) return;
    const p = parts(m);
    least('feet', Math.min(...[...p.hooves, ...p.toes].map((o) => low(m, o))), what);
    least('tusk', Math.min(bend(m, 1).y, bend(m, -1).y), what);
    least('ring', low(m, p.ring), what);
    least('wick', low(m, p.wick), what);
    least('belly', low(m, p.body.children[0]), what);
  };
  for (const [speed, spin] of [[0, 0], [1.4, 0], [3.4, 0], [0, 1.2]]) for (const state of ['idle', 'chase']) run(boss(state), 2, { speed, spin, seen: (m) => see(m, `${state} at ${speed}, ${spin}`) });
  for (const name in SK) attack(name, (m, s) => see(m, `${name} at ${s.toFixed(2)}`), { lunge: SK[name].lunge || 0 });
  for (let n = 0; n < 4; n++) habit(boss('idle'), n, (m, u) => see(m, `habit ${n} at ${u.toFixed(2)}`));
  assert.ok(worst.feet[0] > -0.2, `his feet: ${worst.feet}`);
  assert.ok(worst.tusk[0] > -0.1, `a tusk: ${worst.tusk}`);
  assert.ok(worst.ring[0] > -0.14, `the ring: ${worst.ring}`);
  assert.ok(worst.wick[0] > -0.12, `the wick: ${worst.wick}`);
  assert.ok(worst.belly[0] > 0.1, `his belly: ${worst.belly}`);
});

test('each of the five does what the marks say it will', () => {
  const saw = {};
  for (const name in SK) attack(name, (m, s) => { (saw[name] ||= []).push({ s, tip: [tip(m), tip(m, -1)], foot: Math.min(...parts(m).hooves.map((o) => low(m, o))), nose: way(parts(m).head, 0, 0, 1), worn: parts(m).kegs.filter((o) => o.visible).length, round: way(parts(m).body, 0, 0, 1), stage: [...(m.stage?.things || [])].filter(([, t]) => t.o.visible).map(([, t]) => t.o.position.clone().sub(m.obj.position)) }); });
  const when = (name, a, b) => saw[name].filter((o) => o.s >= a && o.s <= b);
  const { off, r } = SK.tuskhook;
  const goes = when('tuskhook', -0.02, 0.16).flatMap((o) => o.tip).filter((v) => Math.hypot(v.x, v.z - off) < r).map((v) => v.y);
  assert.ok(Math.max(...goes) - Math.min(...goes) > 1.4, `up through the mark: ${Math.min(...goes)} to ${Math.max(...goes)}`);
  assert.ok(when('powderrush', 0.02, 0.4).every((o) => o.nose.y < 0 && o.nose.z > 0.8), 'his head is down, before him');
  const last = when('kegspill', -0.06, -0.03).at(-1);
  const marks = kit.spots('kegspill', 0, 0, 0);
  assert.equal(last.worn, 6 - marks.length);
  marks.forEach((q, i) => assert.ok(Math.hypot(last.stage[i].x - q.x, last.stage[i].z - q.z) < 0.7, `one is at mark ${i}`));
  assert.equal(new Set(SPILLS.order).size, marks.length);
  assert.ok(saw.kegspill.at(-1).worn === 6 && !when('kegspill', 0.05, 0.9).some((o) => o.stage.length), 'and there are more where those were');
  assert.ok(when('fusespin', -0.1, 0.7).some((o) => o.round.z < -0.8) && when('fusespin', 1.2, 1.5).every((o) => o.round.z > 0.95), 'right round, and back to you');
  assert.ok(Math.max(...when('stampfire', -0.3, -0.05).map((o) => o.foot)) > 1.2 && Math.min(...when('stampfire', 0, 0.06).map((o) => o.foot)) < 0.2, 'up, and down');
});

test('struck down he lies down, and the wick goes out, and he shuts his eyes; and one of them rolls off and nothing happens', () => {
  const m = boss('chase');
  let lit = 0;
  dies(m, DONE.gone - 0.2, (_, u) => { if (u < DONE.out - 0.1) lit = bright(parts(m).fire); });
  const p = parts(m);
  assert.ok(lit > 0.5 && bright(p.fire) < 0.1, 'it went out');
  assert.ok(low(m, p.body.children[0]) < 0.12 && low(m, p.body.children[0]) > -0.35, `his belly is ${low(m, p.body.children[0]).toFixed(2)} m up`);
  assert.ok(p.lids.every((o) => o.rotation.x > 0.6));
  const off = p.kegs[0];
  assert.ok(Math.abs(low(m, off)) < 0.12 && at(m, off).x > 3.5, `the keg is ${low(m, off).toFixed(2)} m up`);
});
