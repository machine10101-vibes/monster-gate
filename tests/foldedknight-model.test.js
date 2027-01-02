import assert from 'node:assert/strict';
import { test } from 'node:test';
import { GRAND_KITS } from '../src/data/grandBosses.js';
import { DART, FOLD_U as U, SAIL, SWORD } from '../src/entities/grand/foldedForm.js';
import { CREASE_KIND, DONE, HONE } from '../src/entities/grand/foldedknight.js';
import { MONSTER_BUILDERS } from '../src/entities/monsters.js';
import { bossBody, box, meshes, way } from './support/bossBody.js';

/** Sir Crease's body (src/entities/grand/foldedForm.js) and how he goes about it (src/entities/grand/foldedknight.js). */
const TYPE = 'foldedknight';
const SK = GRAND_KITS[TYPE].kit.skills;
const { boss, run, attack, habit, dies, at, low } = bossBody(TYPE, SK, U, CREASE_KIND);
const parts = (m) => m.model.parts;
const tip = (m) => at(m, parts(m).hand, 0, SWORD.tip, 0);

test('he is folded out of a sheet: a knight, and the dart and the sails and the sheet that he also is, put away', () => {
  const { root, parts: p } = MONSTER_BUILDERS[TYPE]();
  root.updateMatrixWorld(true);
  for (const k of ['hand', 'plume', 'skirts', 'dart', 'wingL', 'wingR', 'sheet', 'sheetF', 'cornerBL']) assert.ok(p[k], k);
  assert.ok(!p.dart.visible && !p.sheet.visible && p.vanes.every((o) => !o.visible));
  for (const o of meshes(root)) assert.ok(!o.geometry.attributes.position.array.some(Number.isNaN), 'whole');
});

test('he has hold of his sword whatever he does, and neither it nor his feet go into the floor', () => {
  const worst = { sword: [9], feet: [9] };
  const least = (k, v, what) => { if (v < worst[k][0]) worst[k] = [v, what]; };
  const see = (m, what) => {
    const p = parts(m);
    if (!p.hip.visible) return;
    assert.ok(p.hand.position.distanceTo(p.handR.position) < 0.2, what);
    least('sword', low(m, p.hand), what);
    least('feet', Math.min(low(m, p.footL), low(m, p.footR)), what);
  };
  for (const [speed, spin] of [[0, 0], [1.4, 0], [3.6, 0], [0, 1.6]]) for (const state of ['idle', 'chase']) run(boss(state), 1.6, { speed, spin, seen: (m) => see(m, `${state} at ${speed}, ${spin}`) });
  for (const name in SK) attack(name, (m, s) => see(m, `${name} at ${s.toFixed(2)}`), { lunge: SK[name].lunge || 0 });
  for (let n = 0; n < CREASE_KIND.habits.length; n++) habit(boss('idle'), n, (m, u) => see(m, `habit ${n} at ${u.toFixed(2)}`));
  assert.ok(worst.sword[0] > -0.2, `the sword: ${worst.sword}`);
  assert.ok(worst.feet[0] > -0.2, `his feet: ${worst.feet}`);
});

test('each of the five does what the marks say it will', () => {
  const saw = {};
  for (const name in SK) attack(name, (m, s) => { const p = parts(m); (saw[name] ||= []).push({ s, tip: tip(m), me: p.hip.visible, dart: p.dart.visible, nose: at(m, p.dart, 0, 0, DART.nose), sails: p.vanes.filter((o) => o.visible).length, out: at(m, p.vanes[0], 0, 0, SAIL.to).sub(at(m, p.vanes[0])).setY(0).length(), low: low(m, p.hand) }); }, { lunge: SK[name].lunge || 0 });
  const when = (name, a, b) => saw[name].filter((o) => o.s >= a && o.s <= b);
  assert.ok(Math.max(...when('paperblade', -0.4, -0.1).map((o) => o.tip.y)) > 5 && when('paperblade', 0.02, 0.2).every((o) => o.tip.z > 2 && o.tip.y < 1.6), 'up as high as it goes, and down before him');
  const x = when('papercuts', -0.06, 0.45).map((o) => o.tip.x);
  assert.ok(Math.max(...x) - Math.min(...x) > 2.4, 'from the one side to the other');
  assert.ok(when('paperdart', 0, 0.4).every((o) => o.dart && !o.me) && when('paperdart', 0.8, 1).every((o) => !o.dart && o.me), 'a dart, and then himself');
  const reach = Math.max(...when('windmill', 0, 0.6).map((o) => o.out));
  assert.ok(when('windmill', 0, 0.6).every((o) => o.sails === 4) && reach > SK.windmill.r * 0.6 && reach <= SK.windmill.r + 0.1, `four sails, ${reach.toFixed(1)} m`);
});

test('he runs a thumb along the crease of his sword', () => {
  const on = [];
  habit(boss('idle'), 2, (m, u) => { if (u > 0.3 && u < 0.7) { const v = parts(m).hand.worldToLocal(at(m, parts(m).handL).add(m.obj.position)).divideScalar(U); on.push([Math.hypot(v.x, v.z), v.y]); } });
  assert.ok(Math.max(...on.map(([r]) => r)) < 5, `${Math.max(...on.map(([r]) => r)).toFixed(1)} units off it`);
  assert.ok(Math.max(...on.map(([, y]) => y)) - Math.min(...on.map(([, y]) => y)) > (HONE.to - HONE.from) * 0.6);
});

test('struck down he comes undone, and is a sheet of paper lying on the floor', () => {
  const m = boss('chase');
  dies(m, DONE.gone - 0.3, () => {});
  const p = parts(m);
  assert.ok(!p.hip.visible && p.sheet.visible);
  const all = box(p.sheet);
  assert.ok(all.max.y < 0.7 && low(m, p.sheet) > -0.1 && all.max.x - all.min.x > 3 && Math.abs(way(p.sheetR, 0, 1, 0).y) > 0.98, `${all.max.y.toFixed(2)} m high, ${(all.max.x - all.min.x).toFixed(1)} across`);
});
