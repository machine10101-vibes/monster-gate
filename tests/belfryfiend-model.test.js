import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { GRAND_KITS } from '../src/data/grandBosses.js';
import { DONE, EGGED, FACE, NOCTHARYX_KIND, RAIN, STONE, clears } from '../src/entities/grand/noctharyx.js';
import { BELL, LOOSE, NEST, NOCT_U as U, TUMBLED, WING } from '../src/entities/grand/noctharyxForm.js';
import { JOINT_TYPES } from '../src/entities/limbJoints.js';
import { MONSTER_BUILDERS } from '../src/entities/monsters.js';
import { V, bossBody, box, bright, meshes, way } from './support/bossBody.js';

/** The body of Noctharyx, the Belfry Fiend (src/entities/grand/noctharyxForm.js) and how it goes about it (src/entities/grand/noctharyx.js). */
const TYPE = 'belfryfiend';
const { kit: KIT } = GRAND_KITS[TYPE];
const SK = KIT.skills;
const { boss, run, attack, habit, dies, at, low } = bossBody(TYPE, SK, U, NOCTHARYX_KIND);
const { every } = NOCTHARYX_KIND.beat;
const KEEPS = ['pulls a face', 'spouts', 'has an egg out', 'holds still'];
const parts = (m) => m.model.parts;
const claws = (m, k) => at(m, parts(m)[`claws${k}`], 0, -3, 0);
const lip = (m) => at(m, parts(m).bell, 0, BELL.lip, 0);
const head = (m) => at(m, parts(m).head);
const nose = (m) => way(parts(m).head, 0, 0, 1).y;
const tip = (m, i) => { const w = parts(m).wings[i]; return at(m, w.fingers[0], w.side * WING.long[0], 0, 0); };
const nest = (m) => at(m, parts(m).head, ...NEST);
const [_m, _n] = [new THREE.Matrix4(), new THREE.Matrix4()];
/** Of instanced pieces: where each that is there at all is, and how large, from where it stands. */
const there = (m, list) => {
  const [o] = list;
  return Array.from({ length: o.count }, (_, i) => { o.getMatrixAt(i, _n); _m.multiplyMatrices(o.matrixWorld, _n); return { i, size: _n.getMaxScaleOnAxis(), at: V().setFromMatrixPosition(_m).sub(m.obj.position), M: _m.clone() }; }).filter((q) => q.size > 0.01);
};
const slates = (m) => there(m, parts(m).slates).length;
const things = (m, name) => [...(m.stage?.things || [])].filter(([k, t]) => k.startsWith(name) && t.o.visible).map(([, t]) => t.o);
const top = (xs) => Math.max(...xs);
const least = (xs) => Math.min(...xs);
const LUNGE = { belldive: { lunge: SK.belldive.lunge } };
/** All that it can be about but dying: `see(m, what, attack, s)`. */
function always(see) {
  for (const [speed, spin] of [[0, 0], [1.6, 0], [4, 0], [0, 1.6]]) for (const state of ['idle', 'chase']) run(boss(state), 2, { speed, spin, seen: (m, t) => see(m, `${state} at ${speed}, ${spin}: ${t.toFixed(2)}`, null, t) });
  for (const name in SK) attack(name, (m, s) => see(m, `${name} at ${s.toFixed(2)}`, name, s), LUNGE[name]);
  for (let n = 0; n < KEEPS.length; n++) habit(boss('idle'), n, (m, u) => see(m, `${KEEPS[n]} at ${(u * every).toFixed(1)}`, null, u));
}

test('it is a gargoyle as tall as a cottage, on its heels: a bell at its breast, wings of slate, a nest between its horns and a pigeon', () => {
  const { root, parts: p, walk } = MONSTER_BUILDERS[TYPE]();
  root.updateMatrixWorld(true);
  assert.ok(!JOINT_TYPES.includes(TYPE), 'it has its own limbs');
  assert.ok(meshes(root).length < 60, `${meshes(root).length} meshes`);
  assert.equal(walk.legs.length, 2);
  for (const o of [p.toesL, p.toesR]) assert.ok(Math.abs(box(o).min.y) < 0.01, `it stands on it: ${box(o).min.y.toFixed(3)}`);
  assert.ok(box(p.hip).min.y > -0.01, 'and in nothing');
  const y = (o) => o.getWorldPosition(V()).y;
  assert.ok(y(p.hip) < y(p.kneeL) + 6 * U, `it is on its heels: haunches ${y(p.hip).toFixed(2)} m, knees ${y(p.kneeL).toFixed(2)}`);
  for (const k of 'LR') assert.ok(box(p[`claws${k}`]).min.y < 0.03, `with its hands on the floor: ${box(p[`claws${k}`]).min.y.toFixed(3)}`);
  assert.equal(p.slates[0].count, LOOSE.length * 2);
  assert.equal(p.wings.length, 2);
  assert.ok(box(p.bird).min.y > box(p.pupils).max.y, 'the pigeon is over its eyes');
  assert.ok(box(p.bell).min.y > 0 && box(p.bell).max.z > 0.3, 'the bell clears the floor');
  for (const o of meshes(root)) assert.ok(!o.geometry.attributes.position.array.some(Number.isNaN), 'whole');
});

test('nothing of it goes through the floor, whatever it does; nor a slate of its wings, nor the bell', () => {
  const worst = {};
  const see = (k, v, what) => { if (!(v >= worst[k]?.[0])) worst[k] = [v, what]; };
  let i = 0;
  always((m, what) => {
    if (i++ % 5) return;
    const p = parts(m);
    for (const k of ['toesL', 'toesR', 'handL', 'handR', 'bell', 'jaw', 'body', 'bird', 'egg']) see(k, low(m, p[k]), what);
    p.tail.forEach((o, n) => see(`tail ${n}`, low(m, o), what));
    p.wings.forEach((w) => w.fingers.forEach((o) => see('wings', low(m, o), what)));
    there(m, p.slates).forEach((q) => see('slates', q.at.y, what));
    there(m, p.drops).forEach((q) => see('rain', q.at.y, what));
  });
  for (const [k, [v, what]] of Object.entries(worst)) assert.ok(v > -0.03, `${k}: ${v.toFixed(3)}, ${what}`);
});

test('its bell is tipped as far as it has to be to clear the floor, and not further', () => {
  const lowest = (a) => least([-1, 1].map((s) => BELL.lip * Math.cos(a) - s * BELL.wide * Math.sin(a)));
  for (const h of [4, 9, 14, 17, 30]) for (const a of [0, 0.3, 0.9, 1.4]) {
    const to = clears(a, h);
    assert.ok(to >= a - 1e-9 && lowest(to) >= -h - 1e-6, `${a} at ${h}: ${to.toFixed(2)}, ${lowest(to).toFixed(2)}`);
    if (lowest(a) >= -h) assert.ok(Math.abs(to - a) < 1e-9, `it was clear at ${a}, ${h} up`);
  }
});

test('with nobody there it is down on its heels; for somebody it gets up, and goes on two feet with its wings half out', () => {
  const m = run(boss('idle'), 2);
  const sat = { hip: at(m, parts(m).hip).y, wide: tip(m, 0).x, hands: top(['L', 'R'].map((k) => claws(m, k).y)) };
  m.applyServerAnimState('chase');
  run(m, 1.5);
  assert.ok(at(m, parts(m).hip).y > sat.hip + 0.7, `up: ${sat.hip.toFixed(2)} to ${at(m, parts(m).hip).y.toFixed(2)} m`);
  assert.ok(tip(m, 0).x > sat.wide + 0.4, `its wings: ${sat.wide.toFixed(1)} to ${tip(m, 0).x.toFixed(1)} m`);
  assert.ok(sat.hands < 0.5 && least(['L', 'R'].map((k) => claws(m, k).y)) > 1.4, 'and its hands with it');
  const [down, lifted] = [[], [0, 0]];
  run(m, 2, { speed: 3, seen: () => {
    const y = [parts(m).toesL, parts(m).toesR].map((o) => low(m, o));
    down.push(least(y));
    y.forEach((v, n) => { lifted[n] = Math.max(lifted[n], v); });
  } });
  assert.ok(top(down) < 0.3 && least(lifted) > 0.15, `it walks: ${top(down).toFixed(2)}, ${lifted.map((v) => v.toFixed(2))}`);
});

test('it rakes with one hand and then with the other', () => {
  const p = {};
  attack('talons', (m, s) => { p[s.toFixed(2)] = { R: claws(m, 'R'), L: claws(m, 'L') }; });
  const [back, one, two] = [p['-0.20'], p['0.03'], p['0.20']];
  assert.ok(back.R.y > 4.6 && back.R.z < 0.6, `the right is up and back: ${back.R.toArray().map((v) => v.toFixed(1))}`);
  assert.ok(one.R.z > 1.8 && one.R.x < -0.6 && one.R.y < 2.2, `and across: ${one.R.toArray().map((v) => v.toFixed(1))}`);
  assert.ok(one.L.y > 4 && one.L.z < 1, 'by when the left is up');
  assert.ok(two.L.z > 1.8 && two.L.x > 0.6 && two.L.y < 2.2, `and across: ${two.L.toArray().map((v) => v.toFixed(1))}`);
});

test('it gets down, and up on the air, and comes down as far off as the ring says with the bell first; and is on its feet after', () => {
  const p = {};
  let from = null;
  attack('belldive', (m, s) => {
    from ??= m.obj.position.clone();
    p[s.toFixed(2)] = { hip: at(m, parts(m).hip).y, feet: least(['toesL', 'toesR'].map((k) => low(m, parts(m)[k]))), lip: lip(m), head: head(m), bell: way(parts(m).bell, 0, -1, 0), bird: at(m, parts(m).bird).distanceTo(nest(m)), held: top(['L', 'R'].map((k) => claws(m, k).distanceTo(at(m, parts(m).bell, 0, -12, 0)))), slip: m.obj.position.z - from.z, foot: at(m, parts(m).footL).z, z: at(m, parts(m).hip).z };
  }, LUNGE.belldive);
  assert.ok(p['-0.60'].hip < p['-0.98'].hip - 0.4, 'down on its hams');
  assert.ok(p['-0.20'].feet > 3, `${p['-0.20'].feet.toFixed(1)} m up`);
  assert.ok(p['-0.12'].bell.z > 0.5 && p['-0.12'].lip.z > p['-0.12'].head.z + 0.5, 'the bell goes in front of it');
  assert.ok(p['-0.20'].held < 1.5, `held in both hands: ${p['-0.20'].held.toFixed(2)} m`);
  const on = p['0.03'];
  assert.ok(Math.abs(on.lip.z + on.slip - SK.belldive.lunge) < 2.5 && on.lip.y < 1, `it is down ${(on.lip.z + on.slip).toFixed(1)} m on, ${on.lip.y.toFixed(1)} up`);
  assert.ok(on.feet < 0.2, `and so are its feet: ${on.feet.toFixed(2)}`);
  assert.ok(p['-0.20'].bird > 1, `the pigeon is not coming: ${p['-0.20'].bird.toFixed(1)} m`);
  // World 1 brings the rest of it up to there while it is in the air: what is seen goes on and never back.
  const z = Object.values(p).map((q) => q.z + q.slip);
  for (let n = 1; n < z.length; n++) assert.ok(z[n] > z[n - 1] - 0.1, `${z[n - 1].toFixed(2)} to ${z[n].toFixed(2)}`);
  assert.ok(Math.abs(p['1.60'].foot) < 1.2 && p['1.60'].feet < 0.05, 'it is where World 1 has it');
});

test('it holds the bell off its breast, hits that with its fist, and it goes on swinging', () => {
  const [p, swings] = [{}, []];
  attack('toll', (m, s) => {
    const o = parts(m).bell;
    const side = at(m, o, 5.8, BELL.strikes, 2.4);
    p[s.toFixed(2)] = { fist: at(m, parts(m).handR, 0, -5, 0).distanceTo(side), hold: claws(m, 'L').distanceTo(at(m, o, -5.6, -14, 1.4)), high: lip(m).y };
    if (s > 0.1 && s < 1.6) swings.push(way(o, 0, -1, 0).z);
  });
  assert.ok(p['-0.15'].fist > 2.4, `its fist is back: ${p['-0.15'].fist.toFixed(1)} m`);
  assert.ok(p['0.02'].fist < 0.8, `and on it: ${p['0.02'].fist.toFixed(2)} m`);
  assert.ok(p['-0.15'].hold < 0.8, `the other has hold of it: ${p['-0.15'].hold.toFixed(2)} m`);
  assert.ok(p['-0.15'].high > p['-1.18'].high + 0.3, 'and has it up');
  let turns = 0;
  for (let n = 2; n < swings.length; n++) if ((swings[n] - swings[n - 1]) * (swings[n - 1] - swings[n - 2]) < 0) turns++;
  assert.ok(turns >= 3, `out and back ${turns} times`);
  assert.ok(top(swings) - least(swings) > 0.5, `by ${(top(swings) - least(swings)).toFixed(2)}`);
});

test('its wings go back, and come round, twice; half of what is loose goes at each; and all of that stands in the floor', () => {
  const p = {};
  let stood = null;
  const m = attack('stonegale', (q, s) => {
    p[s.toFixed(2)] = { z: least([0, 1].map((i) => tip(q, i).z)), far: top([0, 1].map((i) => tip(q, i).z)), has: slates(q), out: things(q, 'slate').length };
    if (s > 0.9 && !stood) stood = things(q, 'slate').map((o) => ({ far: Math.hypot(o.position.x, o.position.z), low: box(o).min.y }));
  });
  assert.ok(p['-0.20'].far < -1, `back: ${p['-0.20'].far.toFixed(1)}`);
  assert.ok(p['0.05'].z > 3, `round: ${p['0.05'].z.toFixed(1)}`);
  assert.ok(p['0.20'].z < p['0.05'].z - 1.5 && p['0.40'].z > 3, `and again: ${p['0.20'].z.toFixed(1)}, ${p['0.40'].z.toFixed(1)}`);
  const n = LOOSE.length * 2;
  assert.equal(p['-0.20'].has, n);
  assert.ok(Math.abs(p['0.20'].has - n / 2) <= 1, `${p['0.20'].has} of ${n} left`);
  assert.equal(p['0.50'].has, 0);
  assert.equal(p['-0.20'].out, 0);
  assert.equal(stood.length, 18);
  for (const o of stood) assert.ok(o.far < SK.stonegale.l + 1 && o.low < 0.25, `one ${o.far.toFixed(1)} m off, ${o.low.toFixed(2)} up`);
  run(m, 1);
  assert.equal(slates(m), n, 'and it is slated again');
});

test('it puts its head back and calls, and brings both fists down; and the tower comes down where it is marked', () => {
  const p = {};
  const marks = KIT.spots('masonry', 0, 0, 0);
  const fell = [];
  attack('masonry', (m, s) => {
    p[s.toFixed(2)] = { nose: nose(m), jaw: parts(m).jaw.rotation.x, fists: ['L', 'R'].map((k) => claws(m, k)) };
    if (s > 0.3 && !fell.length) things(m, 'fallen').forEach((o) => fell.push({ x: o.position.x, z: o.position.z, low: box(o).min.y }));
  });
  assert.ok(p['-0.60'].nose > 0.8 && p['-0.60'].jaw > 0.3, `at the roof: ${p['-0.60'].nose.toFixed(2)}`);
  assert.ok(least(p['-0.15'].fists.map((v) => v.y)) > 5, 'both fists over its head');
  assert.ok(top(p['0.03'].fists.map((v) => v.y)) < 1, 'and on the floor');
  assert.ok(p['0.03'].nose < 0.5, 'it looks where it hits');
  assert.equal(fell.length, marks.length);
  assert.equal(TUMBLED.length, 7);
  for (const q of marks) assert.ok(fell.some((o) => Math.hypot(o.x - q.x, o.z - q.z) < 0.01), 'one on each mark');
  for (const o of fell) assert.ok(Math.abs(o.low) < 0.02, `on the floor: ${o.low.toFixed(3)}`);
});

test('left to itself it pulls a face at you', () => {
  const [d, eyes, out] = [[], [], []];
  const rest = parts(boss('idle')).pupils.position.y;
  habit(boss('idle'), 0, (m, u) => {
    if (u < FACE.pulls[1] || u > FACE.pulls[2]) return;
    d.push(...['L', 'R'].map((k) => claws(m, k).distanceTo(at(m, parts(m).head, k === 'R' ? 6 : -6, 3, 9))));
    eyes.push(rest - parts(m).pupils.position.y);
    out.push(parts(m).tongue.position.z);
  });
  assert.ok(top(d) < 0.8, `its fingers are ${top(d).toFixed(2)} m from the corners of its mouth`);
  assert.ok(least(eyes) > 0.2 * U, 'it rolls its eyes');
  assert.ok(least(out) > parts(run(boss('idle'), 1)).tongue.position.z + 3 * U, 'and its tongue is out');
});

test('it has a mouthful of rain and spouts it, as it was put there to', () => {
  const [up, on, jaw] = [[], [], []];
  let far = 0;
  habit(boss('idle'), 1, (m, u) => {
    if (u > RAIN.gargles[1] && u < RAIN.gargles[2]) { up.push(nose(m)); jaw.push(parts(m).jaw.rotation.x); assert.equal(there(m, parts(m).drops).length, 0, 'none of it is out yet'); }
    if (u > RAIN.spouts[0] + 0.14 && u < RAIN.spouts[1]) { const q = there(m, parts(m).drops); on.push(q.length); far = Math.max(far, ...q.map((o) => o.at.z)); }
  });
  assert.ok(least(up) > 0.4, `head back: ${least(up).toFixed(2)}`);
  assert.ok(top(jaw) - least(jaw) > 0.1, 'it gargles');
  assert.ok(least(on) > 8, `${least(on)} drops of it`);
  assert.ok(far > 3.4, `${far.toFixed(1)} m out`);
});

test('it takes an egg out of the nest, listens to it and puts it back', () => {
  const [home, ear, hand] = [[], [], []];
  habit(boss('idle'), 2, (m, u) => {
    const q = parts(m);
    const egg = at(m, q.egg);
    if (u < EGGED.has - 0.02 || u > EGGED.puts + 0.02) home.push(egg.distanceTo(nest(m)));
    if (u > EGGED.listens[1] && u < EGGED.listens[2]) { ear.push(egg.distanceTo(at(m, q.earR))); hand.push(egg.distanceTo(claws(m, 'R'))); }
  });
  assert.ok(top(home) < 0.35, `in the nest: ${top(home).toFixed(2)} m`);
  assert.ok(top(ear) < 0.8, `at its ear: ${top(ear).toFixed(2)} m`);
  assert.ok(top(hand) < 0.3, `in its hand: ${top(hand).toFixed(2)} m`);
});

test('it is a statue, and the pigeon walks down to the end of its nose; and it looks at that', () => {
  const [q, looks, stirs] = [[], [], []];
  let was = null;
  const m = boss('idle');
  const rest = parts(m).pupils.position.y;
  habit(m, 3, (_, u) => {
    const p = parts(m);
    if (u > 0.3 && u < STONE.still[2] - 0.02) { const now = [...p.head.rotation.toArray().slice(0, 3), ...p.body.rotation.toArray().slice(0, 3), claws(m, 'R').y, claws(m, 'L').y, tip(m, 0).y]; if (was) stirs.push(top(now.map((v, n) => Math.abs(v - was[n])))); was = now; }
    if (u > STONE.looks[1] && u < STONE.looks[2]) { q.push(at(m, p.bird).z - at(m, p.pupils).z); looks.push(rest - p.pupils.position.y); }
  });
  assert.ok(least(q) > 0.2, `the pigeon is ${least(q).toFixed(2)} m in front of its eyes`);
  assert.ok(least(looks) > 0.3 * U, 'which are on it');
  assert.ok(top(stirs) < 0.012, `and that is all of it that stirs: ${top(stirs).toFixed(4)}`);
});

test('hurt enough, rain runs out of it all the time and its eyes are brighter', () => {
  const [calm, mad] = [0, 1].map((r) => { const m = boss('chase', r ? { hp: 0.3 } : {}); m.enraged = !!r; run(m, 2); return { eyes: bright(m.model.fire), rain: there(m, parts(m).drops).length }; });
  assert.ok(mad.eyes > calm.eyes + 0.25, `${calm.eyes.toFixed(2)} to ${mad.eyes.toFixed(2)}`);
  assert.ok(calm.rain <= 1 && mad.rain > 5, `${calm.rain} and ${mad.rain} drops`);
});

test('at the end the bell drops and rolls and is still; and it is on its heels again as it was cut, dark, with its slates round it and the pigeon home', () => {
  const m = run(boss('chase'), 1);
  const p = parts(m);
  const lit = bright(m.model.fire);
  const seen = {};
  const worst = {};
  const see = (k, v) => { worst[k] = Math.min(worst[k] ?? 9, v); };
  let i = 0;
  dies(m, DONE.gone - 0.02, (_, u) => {
    seen[u.toFixed(1)] ??= { hip: at(m, p.hip).y, bell: at(m, p.bell), rolls: way(p.bell, 0, -1, 0), bird: p.bird.visible ? at(m, p.bird).distanceTo(nest(m)) : null, light: bright(m.model.fire) };
    if (i++ % 4) return;
    for (const k of ['bell', 'handL', 'handR', 'toesL', 'toesR', 'jaw']) see(k, low(m, p[k]));
    p.tail.forEach((o) => see('tail', low(m, o)));
    there(m, p.slates).forEach((q) => see('slates', q.at.y));
  });
  for (const [k, v] of Object.entries(worst)) assert.ok(v > -0.06, `${k}: ${v.toFixed(3)}`);
  const end = seen['4.7'];
  assert.ok(end.hip < seen['0.2'].hip - 0.6, 'down on its heels');
  assert.ok(end.bell.y < 0.6 && Math.abs(end.rolls.y) < 0.5, 'the bell is on its side');
  assert.ok(seen['1.4'].rolls.distanceTo(seen['1.9'].rolls) > 0.05 && seen['4.2'].rolls.distanceTo(end.rolls) < 0.03, 'it has rolled, and does not now');
  assert.equal(seen['1.8'].bird, null, 'the pigeon is off');
  assert.ok(end.bird < 0.5, `and is home: ${end.bird?.toFixed(2)} m`);
  assert.ok(end.light < lit * 0.2, `its eyes are out: ${lit.toFixed(2)} to ${end.light.toFixed(2)}`);
  const q = there(m, p.slates);
  assert.equal(q.length, LOOSE.length * 2);
  assert.ok(top(q.map((o) => o.at.y)) < 0.25, 'and all its loose slates are on the floor');
});
