import assert from 'node:assert/strict';
import { test } from 'node:test';
import { GRAND_KITS } from '../src/data/grandBosses.js';
import { DONE, jawAt, ORSOLEN_KIND, sunAt } from '../src/entities/grand/orsolen.js';
import { EYES, GREAT, LINK, ORSOLEN_U as U, orsolenThing, POST, SPHERE, STAFF, WORK } from '../src/entities/grand/orsolenForm.js';
import { JOINT_TYPES } from '../src/entities/limbJoints.js';
import { MONSTER_BUILDERS } from '../src/entities/monsters.js';
import { V, bossBody, box, bright, meshes, way } from './support/bossBody.js';

/** Orsolen, the Mad Starwright: his body (src/entities/grand/orsolenForm.js) and how he goes about it (src/entities/grand/orsolen.js). */
const TYPE = 'starwright';
const { skills: SK } = GRAND_KITS[TYPE].kit;
const { boss, run, attack, habit, dies, at, low } = bossBody(TYPE, SK, U, ORSOLEN_KIND);
const parts = (m) => m.model.parts;
const palm = (m, k) => at(m, parts(m)[`hand${k}`]);
const sun = (m) => sunAt(m, V()).sub(m.obj.position);
const jaw = (m) => jawAt(m, V()).sub(m.obj.position);
const butt = (m) => at(m, parts(m).hand, 0, STAFF.butt, 0);
const staff = (m) => way(parts(m).hand, 0, 1, 0);
const spanner = (m) => way(parts(m).shield, 0, 1, 0);
const nose = (m) => at(m, parts(m).head, 0, 6, 6);
const paces = [[0, 0], [1.2, 0], [3.2, 0], [0, 1.6]];
const n2 = (p) => p.toArray().map((n) => n.toFixed(2)).join(' ');

test('he is an old elf in one piece, stooped, with the Armillary in one hand and the spanner in the other, and what he is in the middle of round him', () => {
  const { root, parts: p, lit } = MONSTER_BUILDERS[TYPE]();
  root.updateMatrixWorld(true);
  assert.ok(!JOINT_TYPES.includes(TYPE), 'he has his own limbs');
  assert.ok(meshes(root).length < 60, `${meshes(root).length} meshes`);
  const [head, held, tool, robe] = [p.head, p.hand, p.shield, p.skirts].map(box);
  assert.ok(held.max.y > head.max.y + 0.3 && held.max.y - held.min.y > 2, 'the staff is taller than he is');
  assert.ok(tool.max.distanceTo(tool.min) > 1, `${tool.max.distanceTo(tool.min).toFixed(2)} m of spanner`);
  assert.ok(robe.min.y > 0.05 && robe.min.y < 0.5, `his hem is off the floor: ${robe.min.y.toFixed(2)}`);
  assert.ok(way(p.body, 0, 1, 0).z > 0.2, 'he stoops');
  assert.equal(p.work.length, WORK.length);
  assert.equal(new Set([...Object.values(lit), root.getObjectByName('collar').children[0].material]).size, 3, 'each of his lights is its own');
  assert.ok(!p.paper.visible, 'he has not found it');
  for (const o of meshes(root)) assert.ok(!o.geometry.attributes.position.array.some(Number.isNaN), 'whole');
});

test('whatever he is about, neither staff nor spanner nor robe nor chart goes through the floor, and he has hold of both', () => {
  const clear = (m, what) => {
    const p = parts(m);
    for (const [k, o, by] of [['staff', p.hand, -0.04], ['spanner', p.shield, -0.02], ['robe', p.skirts, -0.06], ['chart', p.chart, -0.04], ['beard', p.beardR, 0.1]]) assert.ok(low(m, o) > by, `${what}: his ${k} ${low(m, o).toFixed(3)}`);
    for (const [k, o] of [['R', p.hand], ['L', p.shield]]) assert.ok(palm(m, k).distanceTo(at(m, o)) < 0.05, `${what}: ${k} is ${palm(m, k).distanceTo(at(m, o)).toFixed(2)} m from it`);
  };
  for (const [speed, spin] of paces) for (const state of ['idle', 'chase']) run(boss(state), 3, { speed, spin, seen: (m) => clear(m, `${state} at ${speed}, ${spin}`) });
  for (const name in SK) attack(name, (m, s) => clear(m, `${name} at ${s.toFixed(2)}`));
  for (let n = 0; n < 4; n++) habit(boss('idle'), n, (m, u) => clear(m, `habit ${n} at ${u.toFixed(2)}`));
});

test('he goes on three legs: the foot of the staff stays where he set it down until he has gone by it', () => {
  for (const speed of [1.2, 3.2]) {
    const m = run(boss('chase'), 1.5, { speed });
    let was = null;
    let [stood, slid, lifted] = [0, 0, 0];
    run(m, 2.4, { speed, seen: () => {
      const b = butt(m).add(m.obj.position);
      const up = b.y - m.obj.position.y;
      lifted = Math.max(lifted, up);
      if (was && up < 0.012 && was.y - m.obj.position.y < 0.012) { stood++; slid = Math.max(slid, Math.hypot(b.x - was.x, b.z - was.z) * 60); }
      was = b;
    } });
    assert.ok(stood > 45, `at ${speed} it stands for ${stood} frames`);
    assert.ok(slid < 0.35 + 0.14 * speed, `at ${speed} it slides at ${slid.toFixed(2)} m/s`);
    assert.ok(lifted > 0.12, `and is put on ahead: ${lifted.toFixed(2)}`);
  }
});

test('his work goes round him by the clock, whichever way he turns; and comes after him', () => {
  const m = run(boss('idle'), 1);
  const from = (o) => { const p = o.getWorldPosition(V()).sub(m.obj.position); return Math.atan2(p.x, p.z); };
  const first = parts(m).work.map(from);
  run(m, 1, { spin: 1.5 });
  parts(m).work.forEach((o, i) => {
    const d = Math.atan2(Math.sin(from(o) - first[i]), Math.cos(from(o) - first[i]));
    assert.ok(Math.abs(d - 0.6) < 0.16, `thing ${i} has gone ${d.toFixed(2)} round`);
  });
  const q = run(boss('chase'), 2, { speed: 3.2 });
  const behind = parts(q).work.reduce((n, o) => n + (o.getWorldPosition(V()).z - q.obj.position.z) / WORK.length, 0);
  assert.ok(behind < -0.3, `${behind.toFixed(2)} m behind`);
});

test('for the ring he has the staff over his head and all of it round him, and brings the foot of it down', () => {
  const [up, down] = [[], []];
  let shown = 0;
  attack('gearorbit', (m, s) => {
    if (s > -0.3 && s < -0.1) { up.push(sun(m).y); shown = Math.max(shown, parts(m).work.filter((o) => o.visible).length); }
    if (s > 0 && s < 0.4) down.push([butt(m).y, staff(m).y]);
  });
  assert.ok(Math.max(...up) > 4.6, `${Math.max(...up).toFixed(1)} m up`);
  assert.equal(shown, 0, 'what went round him has gone out with it');
  for (const [b, w] of down) assert.ok(b < 0.05 && w > 0.9, `${b.toFixed(2)}, ${w.toFixed(2)}`);
});

test('to loose the great wheel he has the spanner on the hub of it, hauls it right round, and watches it go', () => {
  const [on, ways, after] = [[], [], []];
  attack('loosegear', (m, s) => {
    if (s > -0.66 && s < -0.54) on.push(jaw(m));
    if (s > -0.5 && s < 0.1) ways.push(Math.atan2(jaw(m).x, jaw(m).z));
    if (s > 0.64 && s < 0.8) after.push(jaw(m).y);
  });
  for (const p of on) assert.ok(p.z > 2 && Math.abs(p.x) < 1.6 && p.y > 1.4 && p.y < 3, `it is at ${n2(p)}`);
  assert.ok(Math.max(...ways) - Math.min(...ways) > 0.9, `${(Math.max(...ways) - Math.min(...ways)).toFixed(2)} round`);
  assert.ok(Math.min(...after) > 3, 'and his hand is up to see by');
});

test('he pulls on the chain with all he weighs; looks up; and is under his staff when it comes', () => {
  const s0 = {};
  attack('fallingsphere', (m, s) => {
    if (s > -0.9 && s < -0.82) s0.high = Math.max(s0.high ?? 0, jaw(m).y);
    if (s > -0.6 && s < -0.5) s0.pulled = jaw(m).y;
    if (s > -0.36 && s < -0.24) s0.looks = way(parts(m).head, 0, 0, 1).y;
    if (s > -0.02 && s < 0.3) { s0.over = Math.min(s0.over ?? 9, at(m, parts(m).hand).y - at(m, parts(m).head, 0, 10, 0).y); s0.level = Math.max(s0.level ?? 0, Math.abs(staff(m).y)); s0.head = at(m, parts(m).head).y; }
  });
  assert.ok(s0.high > 4.6 && s0.high - s0.pulled > 0.7, `${s0.high.toFixed(1)} and then ${s0.pulled.toFixed(1)}`);
  assert.ok(s0.looks > 0.3, `up: ${s0.looks.toFixed(2)}`);
  assert.ok(s0.over > 0 && s0.level < 0.5, `the staff is ${s0.over.toFixed(2)} m over his cap, ${s0.level.toFixed(2)} off level`);
  assert.ok(s0.head < 2, `and he is down: ${s0.head.toFixed(2)}`);
});

test('the spanner goes across to the staff, and his hair stands on end; and it goes on after', () => {
  const s0 = { near: 9, hair: 0, shook: 0 };
  let was = 0;
  attack('sparkgap', (m, s) => {
    if (s > -0.1 && s < 0.4) s0.near = Math.min(s0.near, jaw(m).distanceTo(sun(m)));
    if (s > 0.1 && s < 0.4) { s0.hair = Math.max(s0.hair, parts(m).mane.scale.x); const z = parts(m).head.rotation.z; if (Math.sign(z - was) !== Math.sign(s0.d || 1)) s0.shook++; s0.d = z - was; was = z; }
    if (s > 0.6 && s < 0.8) s0.after = parts(m).mane.scale.x;
  });
  assert.ok(s0.near < 1.4, `${s0.near.toFixed(2)} m between them`);
  assert.ok(s0.hair > 1.3 && s0.after > 1.2, `${s0.hair.toFixed(2)}, ${s0.after.toFixed(2)}`);
  assert.ok(s0.shook > 8, `${s0.shook} times one way and the other`);
});

test('with his arms full he goes over the one way and the other, and then it is in the air', () => {
  const [roll, up] = [[], []];
  attack('unfinished', (m, s) => {
    if (s > -0.6 && s < -0.14) roll.push(way(parts(m).body, 0, 1, 0).x);
    if (s > 0 && s < 0.18) up.push(Math.min(palm(m, 'L').y, palm(m, 'R').y));
  });
  assert.ok(Math.max(...roll) > 0.12 && Math.min(...roll) < -0.12, `${Math.max(...roll).toFixed(2)} and ${Math.min(...roll).toFixed(2)}`);
  assert.ok(Math.max(...up) > 3.6, `${Math.max(...up).toFixed(1)} m up`);
});

test('what he throws about is as large as it is said to be, and stands on the floor', () => {
  const size = (id) => { const g = orsolenThing(id).solid; g.computeBoundingBox(); return g.boundingBox; };
  assert.ok(Math.abs(size('great').max.y - GREAT * U) < 0.06, `a great wheel: ${(size('great').max.y / U).toFixed(1)}`);
  assert.ok(Math.abs(size('sphere').max.x - SPHERE * U) < 0.08, `the sphere: ${(size('sphere').max.x / U).toFixed(1)}`);
  assert.ok(Math.abs(size('chain').max.y - LINK * U) < 0.12 && Math.abs(size('post').min.y) < 0.03 && size('post').max.y > POST * U, 'a chain and a post');
  for (let i = 0; i < 4; i++) assert.ok(Math.abs(size(`half${i}`).min.y) < 0.03, `half ${i}: ${size(`half${i}`).min.y.toFixed(3)}`);
});

test('left alone he counts the ceiling and loses his place; scratches; stops a world and sends it off; and gives the Armillary a turn', () => {
  const pointed = [];
  habit(boss('idle'), 0, (m, u) => { if (u > 0.18 && u < 0.64) pointed.push([jaw(m).y, spanner(m).x]); });
  assert.ok(Math.min(...pointed.map(([y]) => y)) > 3, 'at the ceiling');
  assert.ok(Math.max(...pointed.map(([, x]) => x)) - Math.min(...pointed.map(([, x]) => x)) > 0.4, 'from one to the next of them');
  const scratched = [];
  habit(boss('idle'), 1, (m, u) => { if (u > 0.28 && u < 0.6) scratched.push(jaw(m).distanceTo(at(m, parts(m).head, -3, 8, 0))); });
  assert.ok(Math.max(...scratched) < 0.7, `the jaw is ${Math.max(...scratched).toFixed(2)} m from his cap`);
  const near = [];
  const looker = habit(boss('idle'), 2, (m, u) => { if (u > 0.3 && u < 0.66) near.push(at(m, parts(m).work[1]).distanceTo(at(m, parts(m).head, EYES[1].x, EYES[1].y, EYES[1].z))); });
  assert.ok(Math.max(...near) < 1.2, `it hangs ${Math.max(...near).toFixed(2)} m from his glasses`);
  assert.equal(looker.orsolen.taps, 1);
  const [cranks, level] = [[], []];
  habit(boss('idle'), 3, (m, u) => { if (u > 0.26 && u < 0.6) { cranks.push(jaw(m).distanceTo(at(m, parts(m).hand, 0, STAFF.up - 10.4, 0))); level.push(Math.abs(spanner(m).y)); } });
  assert.ok(Math.max(...cranks) < 0.5 && Math.max(...level) < 0.2, `the spanner is ${Math.max(...cranks).toFixed(2)} m from the wheel, and ${Math.max(...level).toFixed(2)} off level`);
});

test('struck, his glasses come down, his brows go up and all of it flies wide', () => {
  const m = run(boss('chase'), 0.8);
  const far = () => parts(m).work.reduce((n, o) => n + at(m, o).setY(0).length() / WORK.length, 0);
  const [r, brow] = [far(), parts(m).browL.position.y];
  const [out, lifted] = [[], []];
  Object.assign(m, { hitT: 0.34, hitWeight: 1, flashDir: { x: 0, z: -1 } });
  run(m, 0.4, { seen: () => { out.push(far()); lifted.push(parts(m).browL.position.y); } });
  assert.ok(Math.max(...out) > r + 0.2, `${r.toFixed(2)} and then ${Math.max(...out).toFixed(2)}`);
  assert.ok(Math.max(...lifted) > brow + 0.006, `${(Math.max(...lifted) - brow).toFixed(3)}`);
});

test('dead, he feels in his robe, finds the paper, reads it, holds it up; and goes over with it, dark; and everything he was at is on the floor', () => {
  const m = run(boss('chase'), 1);
  const seen = {};
  dies(m, DONE.gone - 0.1, (q, u) => {
    const p = parts(q);
    for (const [what, o, by] of [['body', p.body, -0.1], ['head', p.head, -0.1], ['staff', p.hand, -0.06], ['spanner', p.shield, -0.03]]) assert.ok(low(q, o) > by, `his ${what} at ${u.toFixed(2)}: ${low(q, o).toFixed(2)}`);
    assert.equal(p.paper.visible, u >= DONE.finds);
    if (u > 1 && u < 1.4) seen.feels = Math.min(seen.feels ?? 9, palm(q, 'L').distanceTo(at(q, p.body, 0, 5, 3)));
    if (u > DONE.reads[0] && u < DONE.reads[1]) { seen.reads = Math.max(seen.reads ?? 0, at(q, p.paper).distanceTo(nose(q))); seen.up = way(p.body, 0, 1, 0).y; }
    if (u > DONE.shows[1] && u < DONE.sinks[0]) seen.shows = Math.max(seen.shows ?? 0, at(q, p.paper).y - at(q, p.head, 0, 10, 0).y);
  });
  assert.ok(seen.feels < 0.9, `his hand is ${seen.feels.toFixed(2)} m from his breast`);
  assert.ok(seen.reads < 1.5 && seen.up > 0.8, `the paper is ${seen.reads.toFixed(2)} m from his nose`);
  assert.ok(seen.shows > 0.3, `${seen.shows.toFixed(2)} m over his cap`);
  const p = parts(m);
  assert.ok(Math.abs(way(p.body, 0, 1, 0).y) < 0.5, 'he is lying');
  assert.ok(Math.min(...[p.body, p.globeL, p.armL].map((o) => low(m, o))) < 0.1, 'on it');
  assert.ok(low(m, p.paper) < 0.1 && low(m, p.paper) > -0.03, `the paper is down: ${low(m, p.paper).toFixed(2)}`);
  p.work.forEach((o, i) => assert.ok(low(m, o) > -0.03 && low(m, o) < 0.06, `thing ${i}: ${low(m, o).toFixed(2)}`));
  assert.ok(butt(m).y < 0.12 && Math.abs(staff(m).y) < 0.3, `and the staff on its rings: ${butt(m).y.toFixed(2)}`);
  for (const [k, mat] of Object.entries(m.model.lit)) assert.ok(bright(mat) < 0.35, `${k} is out: ${bright(mat).toFixed(2)}`);
});
