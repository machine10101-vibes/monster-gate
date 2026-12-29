import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { GRAND_KITS } from '../src/data/grandBosses.js';
import { DONE, drumAt, KNOCKS, MOVES, ORAMUND_KIND } from '../src/entities/grand/oramund.js';
import { BLOCK, GAVEL, GREAT, ORAMUND_U as U, oramundThings, SCALES } from '../src/entities/grand/oramundForm.js';
import { JOINT_TYPES } from '../src/entities/limbJoints.js';
import { MONSTER_BUILDERS } from '../src/entities/monsters.js';
import { V, bossBody, box, bright, meshes, way } from './support/bossBody.js';

/** Oramund the Weigher's body (src/entities/grand/oramundForm.js) and how he goes about it (src/entities/grand/oramund.js). */
const TYPE = 'weigher';
const { skills: SK } = GRAND_KITS[TYPE].kit;
const { boss, run, attack, habit, dies, at, low } = bossBody(TYPE, SK, U, ORAMUND_KIND);
const parts = (m) => m.model.parts;
const palm = (m, k) => at(m, parts(m)[`hand${k}`]);
const drum = (m) => drumAt(m, V()).sub(m.obj.position);
const butt = (m) => at(m, parts(m).hand, 0, GAVEL.butt, 0);
const haft = (m) => way(parts(m).hand, 0, 1, 0);
const ring = (m) => at(m, parts(m).scales);
/** How far the heart is under the feather. */
const heavier = (m) => at(m, parts(m).panF).y - at(m, parts(m).panH).y;
/** How near `p` comes to the haft of the gavel. */
const fromHaft = (m, p) => new THREE.Line3(butt(m), drum(m)).closestPointToPoint(p, true, V()).distanceTo(p);
const paces = [[0, 0], [1.2, 0], [3, 0], [0, 1.6]];

test('he is a dwarf as broad as he is tall, in one piece, with a balance on his head and another in his hand, and a gavel as big as he is', () => {
  const { root, parts: p, lit } = MONSTER_BUILDERS[TYPE]();
  root.updateMatrixWorld(true);
  assert.ok(!JOINT_TYPES.includes(TYPE), 'he has his own limbs');
  assert.ok(meshes(root).length < 60, `${meshes(root).length} meshes`);
  const [chest, head, gavel, robe] = [p.body, p.head, p.hand, p.skirts].map(box);
  assert.ok(gavel.max.y > head.max.y - 0.4, 'it is over his shoulder');
  assert.ok(gavel.max.distanceTo(gavel.min) > 1.8, `${gavel.max.distanceTo(gavel.min).toFixed(2)} m of gavel`);
  assert.ok(chest.max.x - chest.min.x > 1.2 && robe.min.y > 0.05 && robe.min.y < 0.4, 'and his hem is off the floor');
  assert.equal(p.tails.cloths.length, 1);
  assert.equal(new Set(Object.values(lit)).size, 4, 'each of his lights is its own');
  assert.ok(bright(lit.eyes) < 0.01, 'his eyes are not to be seen');
  for (const o of meshes(root)) assert.ok(!o.geometry.attributes.position.array.some(Number.isNaN), 'whole');
});

test('whatever he is about, neither gavel nor scales nor robe goes through the floor, and the pans hang straight down', () => {
  const clear = (m, what) => {
    const p = parts(m);
    assert.ok(low(m, p.hand) > -0.12, `${what}: the gavel ${low(m, p.hand).toFixed(3)}`);
    for (const o of [p.panH, p.panF]) {
      assert.ok(low(m, o) > -0.12, `${what}: a pan ${low(m, o).toFixed(3)}`);
      assert.ok(way(o, 0, 1, 0).y > 0.74, `${what}: a pan hangs ${way(o, 0, 1, 0).y.toFixed(2)}`);
    }
    assert.ok(low(m, p.skirts) > -0.1, `${what}: his robe ${low(m, p.skirts).toFixed(3)}`);
  };
  for (const [speed, spin] of paces) for (const state of ['idle', 'chase']) run(boss(state), 3, { speed, spin, seen: (m) => clear(m, `${state} at ${speed}, ${spin}`) });
  for (const name in SK) attack(name, (m, s) => clear(m, `${name} at ${s.toFixed(2)}`));
  for (let n = 0; n < 4; n++) habit(boss('idle'), n, (m, u) => clear(m, `habit ${n} at ${u.toFixed(2)}`));
});

test('his hand is on the gavel, and on the ring of the balance or it is on his belt', () => {
  for (const name in SK) attack(name, (m, s) => {
    assert.ok(palm(m, 'R').distanceTo(at(m, parts(m).hand)) < 0.16, `${name} at ${s.toFixed(2)}: ${palm(m, 'R').distanceTo(at(m, parts(m).hand)).toFixed(2)} m from it`);
    const { hook } = m.oramund.now;
    if (hook < 0.01) assert.ok(palm(m, 'L').distanceTo(ring(m)) < 0.2, `${name} at ${s.toFixed(2)}: the ring is ${palm(m, 'L').distanceTo(ring(m)).toFixed(2)} m off`);
    if (hook > 0.99) assert.ok(ring(m).distanceTo(at(m, parts(m).hip)) < 1.5, `${name} at ${s.toFixed(2)}: it is on his belt`);
  });
  // (Measuring, he lets go of it with the one hand as it goes by him.)
  for (const [name, till] of [['measure', 0.03], ['sentence', 0.4]]) attack(name, (m, s) => { if (s > -0.5 && s < till) assert.ok(fromHaft(m, palm(m, 'L')) < 0.38, `${name} at ${s.toFixed(2)}: the other is ${fromHaft(m, palm(m, 'L')).toFixed(2)} m from the haft`); });
});

test('for a verdict it goes the one way and then the other; the gavel is over behind him, and comes down in the middle of the ring', () => {
  const [ways, back, on] = [[], [], []];
  attack('verdict', (m, s) => {
    if (s < 0) ways.push(heavier(m));
    if (s > -0.3 && s < -0.1) back.push(drum(m).z);
    if (s > 0.02 && s < 0.36) on.push(drum(m));
  });
  assert.ok(Math.min(...ways) < -0.4 && Math.max(...ways) > 0.4, `${Math.min(...ways).toFixed(2)} and ${Math.max(...ways).toFixed(2)}`);
  assert.ok(Math.min(...back) < -1.2, `${Math.min(...back).toFixed(2)}`);
  for (const p of on) assert.ok(p.y < 1.3 && Math.abs(p.x) < 0.8 && Math.abs(p.z - SK.verdict.off) < 0.8, `it lies at ${p.toArray().map((n) => n.toFixed(2))}`);
});

test('to tip the scales he is the beam of them himself: down to the one side, and to the other, and then with both hands', () => {
  const sides = [];
  let least = 9;
  attack('scalestip', (m, s) => {
    const d = palm(m, 'R').y - palm(m, 'L').y;
    if (s < -0.1) sides.push(d);
    if (s > 0.02 && s < 0.4) for (const k of ['L', 'R']) least = Math.min(least, 3 - palm(m, k).y);
  });
  assert.ok(Math.max(...sides) > 1.2 && Math.min(...sides) < -1.2, `${Math.max(...sides).toFixed(2)} and ${Math.min(...sides).toFixed(2)}`);
  assert.ok(least > 0.3, `both are down: ${least.toFixed(2)}`);
});

test('he measures with the flat of it, from the one side of him right across to the other', () => {
  const [x, y] = [[], []];
  attack('measure', (m, s) => { if (s > -0.14 && s < 0.16) { x.push(drum(m).x); y.push(drum(m).y); } });
  assert.ok(x[0] > 3 && Math.min(...x) < -2.4, `${x[0].toFixed(1)} to ${Math.min(...x).toFixed(1)}`);
  assert.ok(Math.max(...y) < 2.2, `and low: ${Math.max(...y).toFixed(2)}`);
});

test('to call the weights down he has the balance as high as he can reach, and brings the foot of the gavel down on the floor with it', () => {
  const [up, down] = [[], []];
  attack('balance', (m, s) => {
    if (s > -0.3 && s < -0.1) up.push(ring(m).y);
    if (s > 0.05 && s < 0.4) down.push([ring(m).y, butt(m).y, haft(m).y]);
  });
  assert.ok(Math.max(...up) > 4, `${Math.max(...up).toFixed(1)} m up`);
  for (const [r, b, h] of down) assert.ok(r < 2.9 && b < 0.15 && h > 0.9, `${r.toFixed(2)}, ${b.toFixed(2)}, ${h.toFixed(2)}`);
});

test('for a sentence he leaves the floor with it, and comes down with it before him', () => {
  const [feet, on] = [[], []];
  attack('sentence', (m, s) => {
    const f = Math.min(low(m, parts(m).footR), low(m, parts(m).footL));
    const [a, b] = MOVES.sentence.airs;
    if (s < a - 0.02 || (s > 0.04 && s < 0.4)) assert.ok(f < 0.12 && f > -0.1, `he stands at ${s.toFixed(2)}: ${f.toFixed(2)}`);
    if (s > a && s < b) feet.push(f);
    if (s > 0.04 && s < 0.4) on.push(drum(m));
  });
  assert.ok(Math.max(...feet) > 1, `${Math.max(...feet).toFixed(2)} m up`);
  for (const p of on) assert.ok(p.y < 1.3 && p.z > 3.8, `it lies at ${p.toArray().map((n) => n.toFixed(2))}`);
});

test('what he calls down is as wide as what it falls on', () => {
  const { geos } = oramundThings();
  const size = (id) => { const g = geos[id].solid; g.computeBoundingBox(); return g.boundingBox; };
  assert.ok(Math.abs(size('great').max.x - GREAT.r * U) < 0.05, 'a pan');
  assert.ok(Math.abs(size('great').min.y + GREAT.high * U) < 0.02, `which stands on the floor: ${(size('great').min.y / U).toFixed(1)}`);
  assert.ok(Math.abs(size('iron').max.x - BLOCK.r * U) < 0.04 && Math.abs(size('iron').min.y) < 0.02, 'and a weight');
});

test('left alone he holds it up until it stands level; knocks three times; sees to the steel and his beard; and hears one on either side of him', () => {
  const [tips, high] = [[], []];
  habit(boss('idle'), 0, (m, u) => { if (u > 0.26 && u < 0.3) tips.push(Math.abs(heavier(m))); if (u > 0.6 && u < 0.72) { tips.level = Math.abs(heavier(m)); high.push(ring(m).y); } });
  assert.ok(Math.max(...tips) > 0.4 && tips.level < 0.16, `${Math.max(...tips).toFixed(2)} and then ${tips.level.toFixed(2)}`);
  assert.ok(Math.min(...high) > 2.5, `before his face: ${Math.min(...high).toFixed(2)}`);
  const [on, off] = [[], []];
  const knocker = habit(boss('idle'), 1, (m, u) => {
    if (KNOCKS.some((k) => Math.abs(u - k) < 0.004)) on.push(butt(m).y);
    if (KNOCKS.some((k) => Math.abs(u - k + 0.03) < 0.01)) off.push(butt(m).y);
  });
  assert.equal(knocker.oramund.rang, KNOCKS.length);
  assert.ok(Math.max(...on) < 0.2 && Math.max(...off) > 0.3, `${Math.max(...on).toFixed(2)} on the floor and ${Math.max(...off).toFixed(2)} off it`);
  const [eyes, beard] = [[], []];
  habit(boss('idle'), 2, (m, u) => {
    if (u > 0.26 && u < 0.34) eyes.push(palm(m, 'L').distanceTo(at(m, parts(m).blind, 0, 0, 4)));
    if (u > 0.5 && u < 0.74) beard.push(palm(m, 'L').y);
  });
  assert.ok(Math.min(...eyes) < 1, `his hand is ${Math.min(...eyes).toFixed(2)} m from the steel`);
  assert.ok(beard[0] - Math.min(...beard) > 0.6, `and down his beard by ${(beard[0] - Math.min(...beard)).toFixed(2)}`);
  const looks = [];
  habit(boss('idle'), 3, (m, u) => { if (u > 0.2 && u < 0.4) looks[0] = way(parts(m).head, 0, 0, 1).x; if (u > 0.62 && u < 0.8) looks[1] = way(parts(m).head, 0, 0, 1).x; });
  assert.ok(looks[0] * looks[1] < 0 && Math.abs(looks[0]) > 0.5 && Math.abs(looks[1]) > 0.5, `${looks.map((n) => n.toFixed(2))}`);
});

test('dead, he lifts the steel off his eyes and looks, until it stands level; sets it down; and goes over on his side, dark', () => {
  const m = run(boss('chase'), 1);
  const seen = {};
  dies(m, DONE.gone - 0.1, (q, u) => {
    const p = parts(q);
    for (const [what, o, by] of [['body', p.body, -0.12], ['head', p.head, -0.14], ['gavel', p.hand, -0.12], ['scales', p.beam, -0.05], ['heart', p.panH, -0.14]]) assert.ok(low(q, o) > by, `his ${what} at ${u.toFixed(2)}: ${low(q, o).toFixed(2)}`);
    if (u > 1.1 && u < 1.3) seen.hand = Math.min(seen.hand ?? 9, palm(q, 'R').distanceTo(at(q, p.blind, 0, 0, 4)));
    if (u > 1.9 && u < 2.9) { seen.eyes = Math.max(seen.eyes ?? 0, bright(q.model.lit.eyes)); seen.tips = Math.max(seen.tips ?? 0, Math.abs(heavier(q))); }
    if (u > DONE.even + 0.3 && u < DONE.sets[0]) { seen.level = Math.abs(heavier(q)); assert.ok(way(p.body, 0, 1, 0).y > 0.8, 'he is up on his knees'); }
    if (u > DONE.sets[1] + 0.05 && u < DONE.sets[1] + 0.1) seen.put = ring(q);
  });
  assert.ok(seen.hand < 1, `his hand is ${seen.hand.toFixed(2)} m from it`);
  assert.ok(seen.eyes > 0.85, 'they are open');
  assert.ok(seen.tips > 0.12 && seen.level < 0.08, `${seen.tips.toFixed(2)} and then ${seen.level.toFixed(2)}`);
  assert.ok(ring(m).distanceTo(seen.put) < 0.05, 'the balance stays where he put it');
  assert.ok(low(m, parts(m).panH) < 0.12 && low(m, parts(m).panF) < 0.12, 'on the floor');
  assert.ok(Math.abs(way(parts(m).body, 0, 1, 0).y) < 0.4, 'he is lying');
  assert.ok(Math.min(low(m, parts(m).pauldronL), low(m, parts(m).body)) < 0.1, 'on it');
  assert.ok(Math.abs(haft(m).y) < 0.25 && butt(m).y < 0.45, `and the gavel by him: ${butt(m).y.toFixed(2)}`);
  for (const [k, mat] of Object.entries(m.model.lit)) assert.ok(bright(mat) < 0.35, `${k} is out: ${bright(mat).toFixed(2)}`);
  void SCALES;
});
