import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { GRAND_KITS } from '../src/data/grandBosses.js';
import { DONE, LANDS, LEAVES, MAIDEN_KIND } from '../src/entities/grand/maiden.js';
import { CROOK, MAIDEN_U as U } from '../src/entities/grand/maidenForm.js';
import { JOINT_TYPES } from '../src/entities/limbJoints.js';
import { MONSTER_BUILDERS } from '../src/entities/monsters.js';
import { V, bossBody, box, bright, meshes, way } from './support/bossBody.js';

/** Ilvane, the Lantern Maiden's body (src/entities/grand/maidenForm.js) and how she goes about it (src/entities/grand/maiden.js). */
const TYPE = 'lanternmaiden';
const { skills: SK } = GRAND_KITS[TYPE].kit;
const { boss, run, attack, habit, dies, at, low } = bossBody(TYPE, SK, U, MAIDEN_KIND);
const parts = (m) => m.model.parts;
const palm = (m) => at(m, parts(m).handL);
const haft = (m) => way(parts(m).hand, 0, 1, 0);
const foot = (m) => at(m, parts(m).hand, 0, CROOK.foot, 0);
/** The middle of the glass of her lamp. */
const lamp = (m) => at(m, parts(m).lamp, 0, -9, 0);
const face = (m) => at(m, parts(m).head, 0, 4, 4);
const wing = (m, key) => parts(m).wings.find((w) => w.key === key).g;
/** How far it is from one tip to the other of the wings before, and how high the higher is. */
const span = (m) => { const [a, b] = [box(wing(m, 'foreL')), box(wing(m, 'foreR'))]; const all = a.union(b); return { wide: all.max.x - all.min.x, high: all.max.y - m.obj.position.y }; };
const wingsLow = (m) => Math.min(...parts(m).wings.map((w) => low(m, w.g)));
/** Where each of her three moths is, and how big. */
const moths = (m) => {
  const [M, o] = [new THREE.Matrix4(), m.model.moths.L[0]];
  return Array.from({ length: o.count }, (_, i) => { o.getMatrixAt(i, M); const big = M.getMaxScaleOnAxis(); return { at: V().setFromMatrixPosition(M).applyMatrix4(o.matrixWorld).sub(m.obj.position), big }; });
};
const on = (m) => [...(m.stage?.things.entries() ?? [])].filter(([, o]) => (o.g ?? o.o ?? o).visible !== false);

test('she is an elf in a gown to the floor, with a moth\'s wings for a mantle, a lamp over her brow and a great one on her crook', () => {
  const { root, parts: p, moths: M } = MONSTER_BUILDERS[TYPE]();
  root.updateMatrixWorld(true);
  assert.ok(!JOINT_TYPES.includes(TYPE), 'she has her own limbs');
  assert.ok(meshes(root).length < 62, `${meshes(root).length} meshes`);
  assert.equal(p.wings.length, 4);
  const [gown, crook, big, brow, skull] = [p.skirts, p.hand, p.lamp, p.brow, p.head].map(box);
  assert.ok(Math.abs(gown.min.y) < 0.02, `her hem is on the floor: ${gown.min.y.toFixed(3)}`);
  assert.ok(gown.max.z - gown.min.z > 0.7, 'with a train to it');
  assert.ok(crook.max.y > skull.max.y - 0.3 && crook.min.y < 0.1, 'her crook is taller than she is');
  assert.ok(big.min.x > gown.min.x && big.max.y < crook.max.y, 'and the lamp hangs in it');
  assert.ok(big.max.y - big.min.y > 3 * (brow.max.y - brow.min.y), 'far bigger than the one over her brow');
  assert.ok(brow.min.z > 0.05 && brow.min.y > 1.7, 'which is before it');
  assert.equal(p.girdle.length, 3);
  assert.equal(M.L[0].count, 3);
  for (const o of meshes(root)) assert.ok(!o.geometry.attributes.position.array.some(Number.isNaN), 'whole');
});

test('going, she keeps them shut on her like a cloak; and neither they nor her gown go through the floor, whatever she is about', () => {
  for (const [speed, spin] of [[0, 0], [1.3, 0], [3.2, 0], [0, 1.6]]) {
    const m = run(boss('chase'), 1);
    run(m, 3, { speed, spin, seen: () => {
      assert.ok(span(m).wide < 2.9, `${speed}: ${span(m).wide.toFixed(2)} m across`);
      assert.ok(wingsLow(m) > -0.03, `${speed}: her wings ${wingsLow(m).toFixed(3)}`);
      assert.ok(low(m, parts(m).skirts) > -0.14, `${speed}: her gown ${low(m, parts(m).skirts).toFixed(3)}`);
    } });
  }
  for (const name in SK) attack(name, (m, s) => assert.ok(wingsLow(m) > -0.06, `${name} at ${s.toFixed(2)}: her wings ${wingsLow(m).toFixed(3)}`));
});

test('all her lamps hang straight down, however she stands', () => {
  for (const [speed, spin] of [[0, 0], [1.3, 0], [3.2, 0], [0, 1.6]]) {
    const m = run(boss('chase'), 1);
    run(m, 3, { speed, spin, seen: () => { for (const o of [parts(m).lamp, parts(m).brow]) assert.ok(way(o, 0, 1, 0).y > (speed > 2 ? 0.78 : 0.86), `${speed}: ${way(o, 0, 1, 0).y.toFixed(2)}`); } });
  }
  for (const name in SK) attack(name, (m, s) => assert.ok(way(parts(m).lamp, 0, 1, 0).y > 0.5, `${name} at ${s.toFixed(2)}: ${way(parts(m).lamp, 0, 1, 0).y.toFixed(2)}`));
});

test('to snuff you she has the lamp round to her face and puts her hand to it, and it is out: then the wings, all of them; and it is lit again', () => {
  const [lit, hand, out] = [{}, [], []];
  attack('snuff', (m, s) => {
    lit[s.toFixed(2)] = bright(m.model.lit.big);
    if (s > -0.2 && s < -0.02) hand.push(palm(m).distanceTo(lamp(m)));
    if (s > 0.05 && s < 0.4) out.push(span(m));
  });
  assert.ok(lit['-0.70'] > 0.9, `it burns: ${lit['-0.70']}`);
  assert.ok(Math.min(...hand) < 1, `her hand is ${Math.min(...hand).toFixed(2)} m from it`);
  assert.ok(lit['-0.03'] < 0.12 && lit['0.20'] < 0.12, `it is out: ${lit['-0.03']}, ${lit['0.20']}`);
  assert.ok(Math.max(...out.map((q) => q.wide)) > 4, `${Math.max(...out.map((q) => q.wide)).toFixed(1)} m of wings`);
  assert.ok(Math.max(...out.map((q) => q.high)) > 3, `${Math.max(...out.map((q) => q.high)).toFixed(1)} m high`);
  assert.ok(lit['1.40'] > 0.85, `and lit again: ${lit['1.40']}`);
});

test('the moths come awake about her sleeve, behind her, and go when her hand does, three ways, the length of the hall', () => {
  const [back, far, own] = [[], [], []];
  let fore = -9;
  attack('moths', (m, s) => {
    const out = on(m);
    if (s > -0.4 && s < -0.12) { back.push(palm(m).z); assert.equal(out.length, 12, 'twelve of them'); }
    if (s > 0.02 && s < 0.3) fore = Math.max(fore, palm(m).z);
    if (s > 0.3 && s < 0.6) far.push(...out.map(([, o]) => box(o.g ?? o.o ?? o).getCenter(V())));
    if (s > 0 && s < 0.4) own.push(Math.max(...moths(m).map((q) => q.big)));
    if (s > 1.4) assert.equal(out.length, 0, 'and that is all of them');
  });
  assert.ok(Math.min(...back) < -0.6, `her hand is behind her: ${Math.min(...back).toFixed(2)}`);
  assert.ok(fore > 1.2, `and before her: ${fore.toFixed(2)}`);
  assert.ok(Math.max(...far.map((v) => v.z)) > 11, `down the hall: ${Math.max(...far.map((v) => v.z)).toFixed(1)}`);
  assert.ok(Math.max(...far.map((v) => v.x)) > 2 && Math.min(...far.map((v) => v.x)) < -2, 'and to both sides of it');
  assert.ok(Math.min(...own) < 0.05, 'her own three go with them');
});

test('for the lamps she reaches over her head, and pulls; the staff goes up as the hand comes down, and is down as they are', () => {
  const [high, up, hung, fell] = [[], [], [], []];
  attack('lampfall', (m, s) => {
    const all = on(m).map(([, o]) => box(o.g ?? o.o ?? o).min.y);
    if (s > -0.75 && s < -0.5) high.push(palm(m).y - face(m).y);
    if (s > -0.26 && s < -0.1) up.push([foot(m).y, palm(m).y - face(m).y]);
    if (s > -0.6 && s < -0.42) hung.push(...all);
    if (s > -0.01 && s < 0.02) { fell.push(...all); assert.ok(Math.abs(foot(m).y) < 0.2, `it stands on the floor: ${foot(m).y.toFixed(2)}`); }
  });
  assert.ok(Math.max(...high) > 0.5, `over her head: ${Math.max(...high).toFixed(2)}`);
  assert.ok(Math.max(...up.map(([y]) => y)) > 0.6, `the staff is up: ${Math.max(...up.map(([y]) => y)).toFixed(2)}`);
  assert.ok(Math.min(...up.map(([, y]) => y)) < 0.4, 'and the hand is not');
  assert.equal(hung.length / 6 % 1, 0);
  assert.ok(Math.min(...hung) > 5, `they hang ${Math.min(...hung).toFixed(1)} m over the hall`);
  assert.ok(fell.length >= 6 && Math.min(...fell) > -0.4 && Math.min(...fell) < 0.6, `and are on the floor of it: ${Math.min(...fell).toFixed(2)}`);
});

test('she goes down before it with her gown out round her, and the light goes out of her lamps', () => {
  const [lows, wide, lit, stands] = [[], [], [], []];
  let was;
  attack('gutter', (m, s) => {
    const b = box(parts(m).skirts);
    if (s < -1) was = b.max.x - b.min.x;
    if (s > 0.1 && s < 0.6) { lows.push(face(m).y); wide.push(b.max.x - b.min.x); stands.push(haft(m).y); assert.ok(b.min.y > -0.14, `her gown is on the floor, not in it: ${b.min.y.toFixed(2)}`); }
    if (s > 0.35 && s < 0.6) lit.push(bright(m.model.lit.big));
  });
  assert.ok(Math.min(...lows) < 2.15, `her face is ${Math.min(...lows).toFixed(2)} m up`);
  assert.ok(Math.max(...wide) > was * 1.3, `her gown ${was.toFixed(2)} and ${Math.max(...wide).toFixed(2)} m wide`);
  assert.ok(Math.min(...stands) > 0.96, 'the staff stands before her');
  assert.ok(Math.min(...lit) < 0.5, `it is low: ${Math.min(...lit).toFixed(2)}`);
});

test('for the long light the staff comes down level, and the lamp is what is furthest out', () => {
  let seen = 0;
  attack('longwick', (m, s) => {
    if (s < 0.05 || s > 0.55) return;
    seen++;
    assert.ok(haft(m).z > 0.9 && Math.abs(haft(m).y) < 0.3, `it points down the hall: ${haft(m).z.toFixed(2)}, ${haft(m).y.toFixed(2)}`);
    assert.ok(lamp(m).z > 2.3 && lamp(m).z > palm(m).z + 1, `the lamp is ${lamp(m).z.toFixed(2)} m before her`);
    assert.ok(bright(m.model.lit.big) > 1.4, 'and never so bright');
  });
  assert.ok(seen > 20);
});

test('left alone she lifts it to see who it is; and has a moth on her hand; and trims the light; and shakes out her wings', () => {
  let m = boss('idle');
  const y0 = run(m, 2) && lamp(m).y;
  const ups = [];
  habit(m, 0, (q, u) => { if (u > 0.3 && u < 0.6) ups.push(lamp(q).y - y0); });
  assert.ok(Math.max(...ups) > 0.35, `the lamp goes up ${Math.max(...ups).toFixed(2)} m`);
  m = boss('idle');
  const near = [];
  habit(m, 1, (q, u) => { if (u > LANDS[1] + 0.03 && u < LEAVES[0] - 0.03) near.push(Math.min(...moths(q).map((o) => o.at.distanceTo(palm(q))))); });
  assert.ok(near.length > 20 && Math.max(...near) < 0.75, `it sits ${Math.max(...near).toFixed(2)} m from the middle of her hand`);
  m = boss('idle');
  const lit = [];
  habit(m, 2, (q) => lit.push(bright(q.model.lit.big)));
  assert.ok(Math.min(...lit) < 0.4 && lit.at(-1) > 0.85, `it is nearly out, ${Math.min(...lit).toFixed(2)}, and is not: ${lit.at(-1).toFixed(2)}`);
  m = boss('idle');
  const wide = [];
  habit(m, 3, (q, u) => wide.push([u, span(q).wide]));
  assert.ok(Math.max(...wide.map(([, w]) => w)) > 4 && wide.at(-1)[1] < 2.6, 'out, and home again');
});

test('dead, she goes down on her knees and holds to the staff; the lights go out one after another; and the moths go up', () => {
  const m = run(boss('chase'), 1);
  const when = {};
  const seen = { big: (q) => bright(q.model.lit.big), g0: (q) => bright(q.model.lit.girdle[0]), g2: (q) => bright(q.model.lit.girdle[2]), brow: (q) => bright(q.model.lit.brow), eyes: (q) => bright(q.model.lit.eyes) };
  let [held, high] = [0, 0];
  dies(m, DONE.gone - 0.1, (q, u) => {
    for (const k in seen) if (!(k in when) && seen[k](q) < 0.15) when[k] = u;
    if (u > DONE.sinks[1] && u < DONE.lets - 0.1) { held++; assert.ok(haft(q).y > 0.9, `she has it upright at ${u.toFixed(2)}: ${haft(q).y.toFixed(2)}`); }
    if (u > DONE.flies) for (const o of moths(q)) if (o.big > 0.2) high = Math.max(high, o.at.y);
    if (u > DONE.sinks[1]) assert.ok(low(q, parts(q).skirts) > -0.2, `her gown is on the floor: ${low(q, parts(q).skirts).toFixed(2)}`);
    assert.ok(wingsLow(q) > -0.1, `and her wings, at ${u.toFixed(2)}: ${wingsLow(q).toFixed(2)}`);
  });
  assert.ok(held > 5);
  const order = Object.entries(when).sort((a, b) => a[1] - b[1]).map(([k]) => k).join(' ');
  assert.equal(order, 'big g0 g2 brow eyes');
  assert.ok(high > 4.5, `the moths go up ${high.toFixed(1)} m`);
  assert.ok(Math.max(...moths(m).map((o) => o.big)) < 0.05, 'and are gone');
  assert.ok(Math.abs(haft(m).y) < 0.2, 'the staff lies');
  assert.ok(low(m, parts(m).hand) > -0.08, `on the floor: ${low(m, parts(m).hand).toFixed(2)}`);
  assert.ok(low(m, parts(m).lamp) > -0.08, `and so does the lamp: ${low(m, parts(m).lamp).toFixed(2)}`);
  assert.ok(face(m).y < 2, `her head is down: ${face(m).y.toFixed(2)}`);
});
