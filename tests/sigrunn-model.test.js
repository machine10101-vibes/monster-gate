import assert from 'node:assert/strict';
import { test } from 'node:test';
import { GRAND_KITS } from '../src/data/grandBosses.js';
import { DONE, SIGRUNN_KIND } from '../src/entities/grand/sigrunn.js';
import { KITE, SIGRUNN_U as U, SPEAR } from '../src/entities/grand/sigrunnForm.js';
import { MONSTER_BUILDERS } from '../src/entities/monsters.js';
import { V, bossBody, box, bright, meshes, way } from './support/bossBody.js';

/** Sigrunn Palefrost's body (src/entities/grand/sigrunnForm.js) and how she goes about it (src/entities/grand/sigrunn.js). */
const TYPE = 'sigrunn';
const { skills: SK } = GRAND_KITS[TYPE].kit;
const { boss, run, attack, habit, dies, at, low } = bossBody(TYPE, SK, U, SIGRUNN_KIND);
const parts = (m) => m.model.parts;
const point = (m) => at(m, parts(m).pole, 0, SPEAR.point, 0);
/** How far her fist is off the haft, in units. */
const off = (m, k = 'R') => { const p = parts(m); const q = p.pole.worldToLocal(p[`hand${k}`].getWorldPosition(V())).divideScalar(U); return Math.hypot(q.x, q.z); };
/** It is in the air, or stands by itself. */
const freed = (name, s, n, u) => (name === 'spearfall' && s > -0.88 && s < 0.66) || (n === 3 && u > 0.1 && u < 0.95);
function always(see) {
  for (const [speed, spin] of [[0, 0], [1.4, 0], [3.5, 0], [0, 1.6]]) for (const state of ['idle', 'chase']) run(boss(state), 2, { speed, spin, seen: (m) => see(m, `${state} at ${speed}, ${spin}`) });
  for (const name in SK) attack(name, (m, s) => see(m, `${name} at ${s.toFixed(2)}`, name, s));
  for (let n = 0; n < 4; n++) habit(boss('idle'), n, (m, u) => see(m, `habit ${n} at ${u.toFixed(2)}`, null, 0, n, u));
}

test('she is a tall woman with a wing at each temple, a shield as long as a door and a spear as long as she is', () => {
  const { root, parts: p } = MONSTER_BUILDERS[TYPE]();
  root.updateMatrixWorld(true);
  for (const k of ['pole', 'shield', 'wingL', 'wingR', 'braid', 'cloak', 'crust']) assert.ok(p[k], k);
  for (const o of meshes(root)) assert.ok(!o.geometry.attributes.position.array.some(Number.isNaN), 'whole');
  const [spear, shield, wing] = [p.pole, p.shield, p.wingR].map(box);
  assert.ok(spear.min.y < 0.05 && spear.max.y > 1.9, `the spear is on its foot, ${spear.max.y.toFixed(2)} m of it`);
  assert.ok(shield.max.y - shield.min.y > 1.1 && wing.max.y > 2.2);
  assert.ok(!p.crust.visible, 'there is no ice on her yet');
});

test('the spear is in her hand but when she has thrown it; and nothing of hers goes into the floor', () => {
  const worst = { off: [0], spear: [9], shield: [9], feet: [9], face: [9] };
  const least = (k, v, what) => { if (v < worst[k][0]) worst[k] = [v, what]; };
  always((m, what, name, s, n, u) => {
    const p = parts(m);
    if (!freed(name, s, n, u) && off(m) > worst.off[0]) worst.off = [off(m), what];
    least('spear', Math.min(point(m).y, at(m, p.pole, 0, SPEAR.butt, 0).y), what);
    least('shield', at(m, p.shield, 0, KITE.foot, 0).y, what);
    least('feet', Math.min(low(m, p.footL), low(m, p.footR)), what);
    for (let y = SPEAR.butt; y < SPEAR.point; y += 4) least('face', at(m, p.pole, 0, y, 0).distanceTo(at(m, p.head, 0, 5, 0)) / U / m.baseScale - 4, what);
  });
  assert.ok(worst.off[0] < 1.8, `her hand: ${worst.off}`);
  assert.ok(worst.spear[0] > -0.05, `the spear: ${worst.spear}`);
  assert.ok(worst.shield[0] > -0.14, `the shield: ${worst.shield}`);
  assert.ok(worst.feet[0] > -0.16, `her feet: ${worst.feet}`);
  assert.ok(worst.face[0] > -0.6, `her face: ${worst.face}`);
});

test('each of the five does what the marks say it will', () => {
  const saw = {};
  for (const name in SK) attack(name, (m, s) => { (saw[name] ||= []).push({ s, p: point(m), shield: at(m, parts(m).shield), seen: parts(m).pole.visible, stage: [...(m.stage?.things || [])].filter(([, t]) => t.o.visible).map(([k, t]) => [k, t.o.position.clone().sub(m.obj.position)]) }); });
  const when = (name, a, b) => saw[name].filter((o) => o.s >= a && o.s <= b);
  const most = (list, f) => Math.max(...list.map(f));
  assert.ok(most(when('longthrust', -0.05, 0.1), (o) => o.p.z) > 3.2, 'the spear goes out');
  assert.ok(most(when('longthrust', 0, 0.4), (o) => Math.max(0, ...o.stage.map(([, v]) => v.z))) > SK.longthrust.l - 1.2, 'and what was on it goes on to the end of the mark');
  assert.ok(most(when('shieldbash', -0.05, 0.1), (o) => o.shield.z) > most(when('shieldbash', -0.5, -0.2), (o) => o.shield.z) + 0.8, 'the shield goes out');
  const round = new Set(when('palesweep', -0.05, 0.5).map((o) => Math.floor(((Math.atan2(o.p.x, o.p.z) + Math.PI) / Math.PI) * 4) % 8));
  assert.equal(round.size, 8, 'all the way round her');
  assert.ok(most(when('palesweep', -0.05, 0.5), (o) => Math.hypot(o.p.x, o.p.z)) > SK.palesweep.r - 1.4);
  assert.ok(when('spearfall', -0.4, 0.2).every((o) => !o.seen), 'it is up there somewhere');
  const { stage } = when('spearfall', 0.1, 0.12)[0];
  assert.equal(stage.length, 4, 'and four come down');
  for (const [i, q] of GRAND_KITS[TYPE].kit.spots('spearfall', 0, 0, 0).entries()) assert.ok(Math.hypot(stage[i][1].x - q.x, stage[i][1].z - q.z) < 0.3 && stage[i][1].y < 0.2, 'each on its mark');
  assert.ok(when('shieldrush', 0.1, 0.4).some((o) => o.stage.some(([k]) => k === 'raven')), 'the raven goes before her');
});

test('struck down she kneels to her spear, the shield lies on the floor, the ice has her, and there is no light in her', () => {
  const m = boss('chase');
  dies(m, DONE.gone - 0.2, () => {});
  const p = parts(m);
  assert.ok(way(p.shield, 0, 0, 1).y > 0.97 && low(m, p.shield) > -0.14, `it is flat, ${low(m, p.shield).toFixed(2)} m up`);
  assert.ok(way(p.pole, 0, 1, 0).y > 0.98 && off(m) < 1.8 && off(m, 'L') < 1.8, 'both hands on the spear');
  assert.ok(p.crust.visible && box(p.crust).max.y > 0.8);
  assert.ok(bright(m.model.fire) < 0.1, `${bright(m.model.fire)}`);
});
