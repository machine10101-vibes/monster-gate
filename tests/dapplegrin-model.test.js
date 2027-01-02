import assert from 'node:assert/strict';
import { test } from 'node:test';
import { GRAND_KITS } from '../src/data/grandBosses.js';
import { DAPPLEGRIN_KIND, DONE } from '../src/entities/grand/dapplegrin.js';
import { HORSE, HORSE_U as U } from '../src/entities/grand/dapplegrinForm.js';
import { MONSTER_BUILDERS } from '../src/entities/monsters.js';
import { bossBody, box, bright, meshes, way } from './support/bossBody.js';

/** Dapplegrin's body (src/entities/grand/dapplegrinForm.js) and how he goes about it (src/entities/grand/dapplegrin.js). */
const TYPE = 'dapplegrin';
const { kit } = GRAND_KITS[TYPE];
const SK = kit.skills;
const { boss, run, attack, habit, dies, at, low } = bossBody(TYPE, SK, U, DAPPLEGRIN_KIND);
const parts = (m) => m.model.parts;
const feet = (m) => [...parts(m).hooves, ...parts(m).toes];
const chin = (m) => at(m, parts(m).head, 0, 41 - HORSE.head[1], 30 - HORSE.head[2]);
/** How far the pole is from going through the middle of him. */
const astray = (m) => { const b = at(m, parts(m).body); const a = at(m, parts(m).pole); const up = way(parts(m).pole, 0, 1, 0); return b.clone().sub(a).projectOnPlane(up).length(); };

test('he is a horse on a pole: four gilt hooves, a tail, a rank of pipes, and the roof over his head, lit', () => {
  const { root, parts: p } = MONSTER_BUILDERS[TYPE]();
  root.updateMatrixWorld(true);
  for (const o of meshes(root)) assert.ok(!o.geometry.attributes.position.array.some(Number.isNaN), 'whole');
  assert.ok(p.legs.length === 4 && p.tail.length === 3 && p.lights.length === 3 && p.ears.length === 2 && bright(p.fire) > 0.7);
  const all = box(root);
  assert.ok(all.max.y > 3.8 && all.max.z - all.min.z > 2.6, 'as big as the end of a house');
  assert.ok(box(p.roof).min.y > box(p.head).max.y - 0.1, 'and it is over all of him');
});

test('whatever he does his hooves and the pole are on the floor, his chin and tail are out of it, and the pole goes through him', () => {
  const worst = { feet: [9], tail: [9], chin: [9], belly: [9], pole: [9], stray: [9] };
  const least = (k, v, what) => { if (v < worst[k][0]) worst[k] = [v, what]; };
  let frame = 0;
  const see = (m, what) => {
    if (frame++ % 3) return;
    const p = parts(m);
    least('feet', Math.min(...feet(m).map((o) => low(m, o))), what);
    least('tail', low(m, p.tail[2]), what);
    least('chin', chin(m).y, what);
    least('belly', low(m, p.body.children[0]), what);
    least('pole', -Math.abs(at(m, p.pole).y), what);
    least('stray', -astray(m), what);
  };
  for (const [speed, spin] of [[0, 0], [1.4, 0], [4, 0], [0, 1.2]]) for (const state of ['idle', 'chase']) run(boss(state), 2, { speed, spin, seen: (m) => see(m, `${state} at ${speed}, ${spin}`) });
  for (const name in SK) attack(name, (m, s) => see(m, `${name} at ${s.toFixed(2)}`), { lunge: SK[name].lunge || 0 });
  for (let n = 0; n < 3; n++) habit(boss('idle'), n, (m, u) => see(m, `habit ${n} at ${u.toFixed(2)}`));
  assert.ok(worst.feet[0] > -0.2, `his feet: ${worst.feet}`);
  assert.ok(worst.tail[0] > -0.15, `his tail: ${worst.tail}`);
  assert.ok(worst.chin[0] > -0.05, `his chin: ${worst.chin}`);
  assert.ok(worst.belly[0] > 0.5, `his belly: ${worst.belly}`);
  assert.ok(worst.pole[0] > -0.16, `the foot of the pole: ${worst.pole}`);
  assert.ok(worst.stray[0] > -0.14, `the pole: ${worst.stray}`);
});

test('each of the five does what the marks say it will', () => {
  const saw = {};
  for (const name in SK) attack(name, (m, s) => { (saw[name] ||= []).push({ s, feet: feet(m).map((o) => at(m, o)), body: at(m, parts(m).body), head: at(m, parts(m).head), nose: way(parts(m).body, 0, 0, 1), turn: way(parts(m).head, 0, 0, 1), stage: [...(m.stage?.things || [])].filter(([, t]) => t.o.visible).map(([, t]) => t.o.position.clone().sub(m.obj.position)) }); }, { lunge: SK[name].lunge || 0 });
  const when = (name, a, b) => saw[name].filter((o) => o.s >= a && o.s <= b);
  const kicks = when('hindkick', 0, 0.16);
  assert.ok(kicks.some((o) => o.feet.slice(2).every((f) => f.y > 1.2 && Math.hypot(f.x, f.z - SK.hindkick.off) < SK.hindkick.r)), 'both of them, and up, and in the mark');
  assert.ok(kicks.every((o) => o.nose.z < -0.5) && when('hindkick', 1.3, 1.6).every((o) => o.nose.z > 0.9), 'behind him; and back round he comes');
  const top = Math.max(...when('polevault', -0.8, -0.1).map((o) => Math.min(...o.feet.map((f) => f.y))));
  assert.ok(top > 1.2, `up it: ${top}`);
  const lands = when('polevault', -0.02, 0.1).at(-1).body;
  assert.ok(Math.abs(lands.z - SK.polevault.off) < 1.6, `down in the mark: ${lands.z} of ${SK.polevault.off}`);
  const { l, w } = SK.splinterspray;
  const half = Math.max(...kit.lines('splinterspray', 0).map(Math.abs)) + w / l;
  const flies = when('splinterspray', 0.3, 0.6).flatMap((o) => o.stage);
  assert.ok(flies.length > 20 && flies.every((v) => Math.hypot(v.x, v.z) < l && Math.abs(Math.atan2(v.x, v.z)) < half + 0.05), 'no further than the fan');
  const heads = (a, b) => when('calliope', a, b).map((o) => o.head.y);
  assert.ok(Math.min(...heads(0.1, 0.4)) - Math.max(...heads(-0.3, -0.1)) > 1, 'down for breath, and up');
});

test('at the end he goes up it once more, and comes down it, and lies on the floor; and the lights go out', () => {
  const m = boss('chase');
  let top = 0;
  dies(m, DONE.gone - 0.2, (_, u) => { if (u < 0.9) top = Math.max(top, Math.min(...feet(m).map((o) => low(m, o)))); });
  const p = parts(m);
  assert.ok(top > 0.5, `up: ${top}`);
  const belly = low(m, p.body.children[0]);
  assert.ok(belly < 0.3 && belly > -0.3, `his belly is ${belly.toFixed(2)} m up`);
  const soles = feet(m).map((o) => low(m, o));
  assert.ok(Math.min(...soles) > -0.2, `his feet: ${soles}`);
  assert.ok(chin(m).y > -0.1 && chin(m).y < 1, `his chin is ${chin(m).y.toFixed(2)} m up`);
  assert.ok(bright(p.fire) < 0.1 && p.lights.every((o) => !o.visible) && astray(m) < 0.2);
});
