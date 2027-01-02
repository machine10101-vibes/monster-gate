import assert from 'node:assert/strict';
import { test } from 'node:test';
import { GRAND_KITS } from '../src/data/grandBosses.js';
import { DONE, INKBLOT_KIND } from '../src/entities/grand/inkblot.js';
import { INKBLOT_U as U } from '../src/entities/grand/inkblotForm.js';
import { MONSTER_BUILDERS } from '../src/entities/monsters.js';
import { bossBody, box, bright, meshes } from './support/bossBody.js';

/** The Blot's body (src/entities/grand/inkblotForm.js) and how it goes about it (src/entities/grand/inkblot.js). */
const TYPE = 'inkblot';
const { kit } = GRAND_KITS[TYPE];
const SK = kit.skills;
const { boss, run, attack, habit, dies, low } = bossBody(TYPE, SK, U, INKBLOT_KIND);
const parts = (m) => m.model.parts;
const shown = (m) => m.stage?.root.children.filter((o) => o.visible) || [];

test('it is a blot: two white holes in the front of it, waves down the back of it, and the same on both sides', () => {
  const { root, parts: p } = MONSTER_BUILDERS[TYPE]();
  root.updateMatrixWorld(true);
  for (const o of meshes(root)) assert.ok(!o.geometry.attributes.position.array.some(Number.isNaN), 'whole');
  assert.ok(p.eyes.length === 2 && p.waves.length === 3 && p.legs.length === 6 && bright(p.fire) > 0.8);
  const all = box(root);
  assert.ok(Math.abs(all.max.x + all.min.x) < 0.02, 'as far to the one side as to the other');
  assert.ok(all.max.y > 1.9 && all.max.z - all.min.z > 2.6, 'bigger than you');
});

test('whatever it does it is the same on both sides, and what of it is on the floor is on the floor', () => {
  let even = [0];
  let feet = [9];
  let n = 0;
  const see = (m, what, still = true) => {
    if (n++ % 4) return;
    const p = parts(m);
    if (still) for (const two of [p.eyes, ...p.waves, [p.feet[0], p.feet[1]]]) {
      const [a, b] = two.map((o) => box(o));
      const off = Math.max(Math.abs(a.max.y - b.max.y), Math.abs(a.max.x - m.x + b.min.x - m.x));
      if (off > even[0]) even = [off, what];
    }
    for (const [i, o] of p.feet.entries()) if (p.legs[i].visible) { const y = low(m, o); if (y < feet[0]) feet = [y, what]; }
  };
  for (const name in SK) attack(name, (m, s) => see(m, `${name} at ${s.toFixed(2)}`), { lunge: SK[name].lunge || 0 });
  for (let k = 0; k < INKBLOT_KIND.habits.length; k++) habit(boss('idle'), k, (m, u) => see(m, `habit ${k} at ${u.toFixed(2)}`, false));
  for (const [speed, spin] of [[1.3, 0], [3.2, 0], [0, 1.2]]) run(boss('chase'), 2, { speed, spin, seen: (m) => see(m, `at ${speed}, ${spin}`, false) });
  assert.ok(even[0] < 0.16, `${even}`);
  assert.ok(feet[0] > -0.16, `its feet: ${feet}`);
});

test('each of the five does what the marks say it will', () => {
  const saw = {};
  for (const name in SK) attack(name, (m, s) => (saw[name] ||= []).push({ s, body: box(parts(m).hull), stage: shown(m).map((o) => box(o)), tall: box(parts(m).head).max.y }), { lunge: SK[name].lunge || 0 });
  const when = (name, a, b) => saw[name].filter((o) => o.s >= a && o.s <= b);
  const out = (name, a, b) => Math.max(...when(name, a, b).flatMap((o) => o.stage.map((q) => Math.max(q.max.z, q.max.x))));
  const pool = out('runoff', 0.1, 0.3);
  assert.ok(pool > SK.runoff.r - 1.2 && pool < SK.runoff.r + 0.9, `the ink goes ${pool.toFixed(1)} m out`);
  assert.ok(Math.max(...when('runoff', -0.3, -0.05).map((o) => o.tall)) > 2 * Math.max(...when('runoff', 0.1, 0.4).map((o) => o.tall)), 'up, and flat');
  const tongue = out('slurp', 0.06, 0.2);
  assert.ok(tongue > SK.slurp.l - 1.2 && tongue < SK.slurp.l + 0.9 && !when('slurp', 0.7, 2).some((o) => o.stage.length), `its tongue goes ${tongue.toFixed(1)} m, and in again`);
  const { off, r } = SK.splashdown;
  const lies = when('splashdown', 0.03, 0.08).at(-1).body;
  assert.ok(Math.abs((lies.max.z + lies.min.z) / 2 - off) < r * 0.5 && lies.max.y < 2, `it is flat on the mark: ${lies.min.z.toFixed(1)} to ${lies.max.z.toFixed(1)}`);
  const last = when('spatter', -0.06, -0.02).at(-1).stage;
  kit.spots('spatter', 0, 0, 0).forEach((q, i) => assert.ok(Math.hypot((last[i].max.x + last[i].min.x) / 2 - q.x, (last[i].max.z + last[i].min.z) / 2 - q.z) < 1, `a drop is at mark ${i}`));
  const arms = out('tendrils', 0.1, 0.3);
  assert.ok(arms > SK.tendrils.l - 1.6 && arms < SK.tendrils.l + 0.9, `its arms go ${arms.toFixed(1)} m`);
});

test('struck down it runs, and gets one face right, and leaves the one word it can write', () => {
  const m = boss('chase');
  let face = 0;
  dies(m, DONE.gone - 0.2, (_, u) => { if (u > DONE.face && u < DONE.runs) face = Math.max(face, box(parts(m).figure).max.y); });
  const p = parts(m);
  assert.ok(face > 1.1, `up out of it, ${face.toFixed(2)} m`);
  assert.deepEqual([p.word, p.hull, p.pool, p.figure].map((o) => o.visible), [true, false, false, false]);
  assert.ok(box(p.word).max.y < 0.3, `${box(p.word).max.y}`);
});
