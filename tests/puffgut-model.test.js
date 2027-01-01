import assert from 'node:assert/strict';
import { test } from 'node:test';
import { GRAND_KITS } from '../src/data/grandBosses.js';
import { DONE, TOAD_KIND } from '../src/entities/grand/puffgut.js';
import { TOAD_U as U } from '../src/entities/grand/puffgutForm.js';
import { MONSTER_BUILDERS } from '../src/entities/monsters.js';
import { bossBody, box, bright, meshes } from './support/bossBody.js';

/** Puffgut's body (src/entities/grand/puffgutForm.js) and how he goes about it (src/entities/grand/puffgut.js). */
const TYPE = 'puffgut';
const { skills: SK } = GRAND_KITS[TYPE].kit;
const { boss, run, attack, habit, dies, at, low } = bossBody(TYPE, SK, U, TOAD_KIND);
const parts = (m) => m.model.parts;
const wide = (o) => { const b = box(o); return b.max.x - b.min.x; };

test('he is a toad as broad as he is long, on four feet, with a garden on his back', () => {
  const { root, parts: p } = MONSTER_BUILDERS[TYPE]();
  root.updateMatrixWorld(true);
  for (const o of meshes(root)) assert.ok(!o.geometry.attributes.position.array.some(Number.isNaN), 'whole');
  assert.ok(p.hands.length === 2 && p.feet.length === 2 && p.puffs.length === 4 && p.ferns.length === 3);
  const all = box(root);
  assert.ok(all.max.y > 1.5 && all.max.x - all.min.x > 2 && all.max.z - all.min.z > 2, 'as big as he should be');
  assert.ok(box(p.puffs[1]).max.y > box(p.head).max.y, 'the garden is the top of him');
});

test('whatever he does his feet are on the floor, and the rest of him is not in it', () => {
  const worst = { feet: [9], body: [9], sac: [9] };
  const least = (k, v, what) => { if (v < worst[k][0]) worst[k] = [v, what]; };
  let frame = 0;
  const see = (m, what) => {
    if (frame++ % 4) return;
    const p = parts(m);
    least('feet', Math.min(...[...p.hands, ...p.feet].map((o) => low(m, o))), what);
    least('body', low(m, p.body.children[0]), what);
    least('sac', low(m, p.sac), what);
  };
  for (const [speed, spin] of [[0, 0], [1.4, 0], [2.8, 0], [0, 1.2]]) for (const state of ['idle', 'chase']) run(boss(state), 2, { speed, spin, seen: (m) => see(m, `${state} at ${speed}, ${spin}`) });
  for (const name in SK) attack(name, (m, s) => see(m, `${name} at ${s.toFixed(2)}`), { lunge: SK[name].lunge });
  for (let n = 0; n < 4; n++) habit(boss('idle'), n, (m, u) => see(m, `habit ${n} at ${u.toFixed(2)}`));
  assert.ok(worst.feet[0] > -0.26, `his feet: ${worst.feet}`);
  assert.ok(worst.body[0] > -0.3, `his belly: ${worst.body}`);
  assert.ok(worst.sac[0] > -0.3, `his throat: ${worst.sac}`);
});

test('each of the five does what the marks say it will', () => {
  const saw = {};
  const shown = (m) => [...(m.stage?.things || [])].filter(([, t]) => t.o.visible).map(([k, t]) => [k, t.o.position.clone()]);
  for (const name in SK) attack(name, (m, s) => { const p = parts(m); (saw[name] ||= []).push({ s, x: m.x, z: m.z, lash: p.lick.visible ? at(m, p.lash).z : 0, body: at(m, p.body), hand: at(m, p.hands[0]), low: s > -0.5 && s < 0.1 ? low(m, p.body.children[0]) : 0, sac: wide(p.sac), stage: shown(m) }); }, { lunge: SK[name].lunge });
  const when = (name, a, b) => saw[name].filter((o) => o.s >= a && o.s <= b);
  const most = (list, f) => Math.max(...list.map(f));
  const far = most(when('tonguelash', -0.05, 0.15), (o) => o.lash);
  assert.ok(far > SK.tonguelash.l - 1.4 && far < SK.tonguelash.l + 0.6, `his tongue: ${far.toFixed(2)} m`);
  assert.ok(when('tonguelash', 0.5, 1).every((o) => !o.lash), 'and it is in again');
  assert.ok(most(when('bellyflop', -0.3, -0.1), (o) => o.low) > 1.5, 'there is air under him');
  for (const o of when('bellyflop', 0.02, 0.6)) assert.ok(Math.abs(o.z + o.body.z - SK.bellyflop.off) < 1.2, `he comes down where the mark is, and stays there: ${(o.z + o.body.z).toFixed(2)} at ${o.s.toFixed(2)}`);
  assert.equal(when('puffballs', -0.2, -0.1)[0].stage.length, SK.puffballs.n ?? 6, 'up in the air');
  const spots = GRAND_KITS[TYPE].kit.spots('puffballs', 0, 0, 0);
  const cups = when('puffballs', 0.1, 0.13)[0].stage.map(([, v]) => v);
  assert.ok(spots.every((q) => cups.some((v) => Math.hypot(v.x - q.x, v.z - q.z) < 0.3)), 'and each of them down on its mark');
  assert.ok(most(when('bellowsblast', -0.2, -0.05), (o) => o.sac) > 1.5 * when('bellowsblast', 0.5, 0.55)[0].sac, 'full, and empty');
  assert.ok(most(when('wallowthump', -0.3, -0.1), (o) => o.hand.y) > 1.6 && when('wallowthump', 0, 0.1).some((o) => o.hand.y < 0.45), 'both hands, up and down');
});

test('struck down the wind goes out of him: he is flat, his eyes are shut, and the garden has gone off', () => {
  const m = boss('chase');
  run(m, 0.1);
  const tall = box(parts(m).body.children[0]).max.y;
  dies(m, DONE.gone - 0.2, () => {});
  const p = parts(m);
  assert.ok(box(p.body.children[0]).max.y < tall * 0.8, `flat: ${box(p.body.children[0]).max.y} of ${tall}`);
  assert.ok(low(m, p.body.children[0]) > -0.3 && low(m, p.head) > -0.2);
  assert.ok(p.puffs.every((o) => o.scale.x < 0.01) && p.cups.every((o) => o.scale.x > 0.3));
  assert.ok(bright(p.fire) < 0.1 && p.lick.visible);
});
