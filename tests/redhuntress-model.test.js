import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { GRAND_KITS } from '../src/data/grandBosses.js';
import { DONE, MOVES, ROSALINE_KIND } from '../src/entities/grand/rosaline.js';
import { ARROW, BOW, ROSALINE_U as U, ROSES } from '../src/entities/grand/rosalineForm.js';
import { JOINT_TYPES } from '../src/entities/limbJoints.js';
import { MONSTER_BUILDERS } from '../src/entities/monsters.js';
import { V, bossBody, box, meshes, way } from './support/bossBody.js';

/** Rosaline Thorne, the Red Huntress's body (src/entities/grand/rosalineForm.js) and how she goes about it (src/entities/grand/rosaline.js). */
const TYPE = 'redhuntress';
const { skills: SK } = GRAND_KITS[TYPE].kit;
const { boss, run, attack, habit, dies, at, low } = bossBody(TYPE, SK, U, ROSALINE_KIND);
const parts = (m) => m.model.parts;
const palm = (m) => at(m, parts(m).handL);
const face = (m) => at(m, parts(m).head, 0, 3, 3);
const lips = (m) => at(m, parts(m).head, 0, 1.9, 4);
/** The middle of the string, where what she shoots goes on it. */
const nock = (m) => at(m, parts(m).hand, 0, BOW.rest, m.rosaline.nock);
const string = (m) => parts(m).strings.map((o) => o.scale.y);
/** Everything of `lot` that is to be seen: where it is, and how it is turned. */
const seen = (m, lot) => {
  const [M, o] = [new THREE.Matrix4(), lot[0]];
  const out = [];
  for (let i = 0; i < o.count; i++) {
    o.getMatrixAt(i, M);
    const size = M.getMaxScaleOnAxis();
    if (size < 0.05) continue;
    M.premultiply(o.matrixWorld);
    out.push({ i, size, M: M.clone(), at: V().applyMatrix4(M).sub(m.obj.position) });
  }
  return out;
};
const arrows = (m) => seen(m, parts(m).arrows).map((a) => { const tip = V(0, 0, ARROW * U).applyMatrix4(a.M).sub(m.obj.position); return { from: a.at, tip, way: tip.clone().sub(a.at).normalize() }; });
const reds = (m) => seen(m, parts(m).reds);
const whites = (m) => seen(m, parts(m).whites);
/** How far apart the ends of what grows out of her are, and how far before her. */
const ends = (m) => { const [a, b] = ['L', 'R'].map((k) => at(m, parts(m)[`sprig${k}`], ROSES[3][1][0] * (k === 'L' ? -1 : 1), ROSES[3][1][1], ROSES[3][1][2])); return { apart: a.distanceTo(b), before: (a.z + b.z) / 2, high: (a.y + b.y) / 2 }; };
const paces = [[0, 0], [1.3, 0], [3.7, 0], [0, 1.6]];

test('she is narrow and hooded, with a bow longer than she is, and briars out of her back with a rose at the end of every one', () => {
  const { root, parts: p } = MONSTER_BUILDERS[TYPE]();
  root.updateMatrixWorld(true);
  assert.ok(!JOINT_TYPES.includes(TYPE), 'she has her own limbs');
  assert.ok(meshes(root).length < 60, `${meshes(root).length} meshes`);
  const [skull, chest, L, R] = [p.head, p.chest || p.body.children[0], p.boughL, p.boughR].map(box);
  assert.ok(2 * BOW.long * U > skull.max.y - 0.1, `${(2 * BOW.long * U).toFixed(2)} m of bow, ${skull.max.y.toFixed(2)} m of her`);
  assert.ok(L.max.y > skull.max.y + 0.3 && R.max.y > skull.max.y + 0.3, 'they stand over her head');
  assert.ok(R.max.x - L.min.x > 2 * (chest.max.x - chest.min.x), 'and out on either side of her');
  const still = { obj: root, model: { parts: p } };
  assert.equal(reds(still).length, 2 * ROSES.length - 1 + 3);
  assert.equal(whites(still).length, 1, 'there is one left that is white');
  assert.ok(!p.hound.visible && !p.bush.visible && !p.book.visible && !p.sprout.visible && p.shut.visible);
  for (const o of meshes(root)) assert.ok(!o.geometry.attributes.position.array.some(Number.isNaN), 'whole');
});

test('whatever she is about, neither her bow nor what she shoots nor her coat goes through the floor', () => {
  const clear = (m, what) => {
    assert.ok(low(m, parts(m).hand) > -0.05, `${what}: her bow ${low(m, parts(m).hand).toFixed(3)}`);
    assert.ok(low(m, parts(m).skirts) > -0.14, `${what}: her coat ${low(m, parts(m).skirts).toFixed(3)}`);
    for (const k of ['boughL', 'boughR', 'elbowL', 'elbowR']) assert.ok(low(m, parts(m)[k]) > -0.06, `${what}: ${k} ${low(m, parts(m)[k]).toFixed(3)}`);
    for (const { from, tip } of arrows(m)) assert.ok(Math.min(from.y, tip.y) > -0.02, `${what}: a rose ${Math.min(from.y, tip.y).toFixed(3)}`);
  };
  for (const [speed, spin] of paces) for (const state of ['idle', 'chase']) run(boss(state), 3, { speed, spin, seen: (m) => clear(m, `${state} at ${speed}, ${spin}`) });
  for (const name in SK) attack(name, (m, s) => clear(m, `${name} at ${s.toFixed(2)}`));
  for (let n = 0; n < 4; n++) habit(boss('idle'), n, (m, u) => clear(m, `habit ${n} at ${u.toFixed(2)}`));
});

test('the string is as long at a full draw as it is slack, and it is her fingers it comes back with', () => {
  const long = string(run(boss('idle'), 1));
  for (const [name, near] of [['bouquet', 0.3], ['briarshot', 0.3], ['roserain', 0.3]]) {
    const back = [];
    const full = MOVES[name].looses;
    attack(name, (m, s) => {
      string(m).forEach((v, i) => assert.ok(Math.abs(v - long[i]) < 1.4, `${name} at ${s.toFixed(2)}: ${v.toFixed(1)} for ${long[i].toFixed(1)}`));
      if (s > full - 0.12 && s < full - 0.02) {
        back.push(-m.rosaline.nock);
        assert.ok(palm(m).distanceTo(nock(m)) < near, `${name} at ${s.toFixed(2)}: her hand is ${palm(m).distanceTo(nock(m)).toFixed(2)} m from it`);
      }
      if (s > full + 0.1 && s < full + 0.3) assert.ok(-m.rosaline.nock < 9, `${name}: and it is home once it is let go`);
    });
    assert.ok(Math.max(...back) > 17, `${name}: drawn ${Math.max(...back).toFixed(1)} units`);
  }
});

test('the bunch is picked off what grows over her shoulder, held to her face, and goes five ways off a bow laid flat', () => {
  const [picks, smells, fans] = [[], [], []];
  attack('bouquet', (m, s) => {
    const all = arrows(m);
    if (s > -0.66 && s < -0.58) { picks.push(palm(m)); assert.ok(palm(m).y > at(m, parts(m).armL).y + 0.1, 'her hand is up over her shoulder'); }
    if (s > -0.6 && s < -0.36) assert.equal(all.length, 5, 'the one that was on the string, and four');
    if (s > -0.42 && s < -0.36) smells.push(palm(m).distanceTo(lips(m)));
    if (s > -0.14 && s < -0.02) fans.push({ all, limb: way(parts(m).hand, 0, 1, 0), low: face(m).y });
    if (s > 0.02 && s < 0.36) assert.equal(all.length, 0, 'and they are gone');
  });
  assert.ok(picks.length && picks[0].z < 0.2, `it is behind her: ${picks[0].z.toFixed(2)}`);
  assert.ok(Math.min(...smells) < 0.62, `they are at her face: ${Math.min(...smells).toFixed(2)}`);
  assert.ok(fans.length > 5);
  for (const { all, limb } of fans) {
    assert.equal(all.length, 5);
    assert.ok(Math.abs(limb.y) < 0.24, `the bow is level: ${limb.y.toFixed(2)}`);
    const turns = all.map((a) => Math.atan2(a.way.x, a.way.z)).sort((a, b) => a - b);
    assert.ok(turns[4] - turns[0] > 0.6 && turns[4] - turns[0] < 1.1, `they are ${(turns[4] - turns[0]).toFixed(2)} apart`);
    assert.ok(Math.abs(turns[2]) < 0.14, `the middle one goes straight on: ${turns[2].toFixed(2)}`);
  }
});

test('she kneels to the long one, and her briars lean in to look along it, and are thrown wide as it goes', () => {
  const [aims, after] = [[], []];
  const stood = ends(run(boss('chase'), 1));
  attack('briarshot', (m, s) => {
    if (s > -0.2 && s < -0.02) {
      const [a, ...more] = arrows(m);
      assert.equal(more.length, 0);
      assert.ok(a.way.z > 0.98, `it looks straight on: ${a.way.z.toFixed(3)}`);
      assert.ok(face(m).y < 2.65, `she is down: ${face(m).y.toFixed(2)}`);
      assert.ok(palm(m).distanceTo(at(m, parts(m).head, -4.4, 2.3, 0.2)) < 0.42, `the string is by her ear: ${palm(m).distanceTo(at(m, parts(m).head, -4.4, 2.3, 0.2)).toFixed(2)}`);
      aims.push(ends(m));
    }
    if (s > 0.1 && s < 0.5) after.push(ends(m));
  });
  assert.ok(Math.max(...aims.map((e) => e.before)) > stood.before + 0.4, `they lean ${(Math.max(...aims.map((e) => e.before)) - stood.before).toFixed(2)} m on`);
  assert.ok(Math.max(...after.map((e) => e.apart)) > Math.min(...aims.map((e) => e.apart)) + 0.8, `wide: ${Math.max(...after.map((e) => e.apart)).toFixed(2)} from ${Math.min(...aims.map((e) => e.apart)).toFixed(2)}`);
});

test('a handful goes straight up; she puts out a hand for the first of it, and shuts it as they land', () => {
  let most = 0;
  const [ups, out, shut] = [[], [], []];
  attack('roserain', (m, s) => {
    const all = arrows(m);
    if (s < MOVES.roserain.looses - 0.02 && s > MOVES.roserain.looses - 0.14) { most = Math.max(most, all.length); ups.push(...all.map((a) => a.way.y)); }
    if (s > MOVES.roserain.looses + 0.03 && s < 0.3) assert.equal(all.length, 0, `they are up there: ${s.toFixed(2)}`);
    if (s > -0.12 && s < -0.04) out.push(palm(m).distanceTo(at(m, parts(m).body, 0, 8, 0)));
    if (s > 0.08 && s < 0.4) shut.push(palm(m).distanceTo(at(m, parts(m).body, 0, 8, 0)));
  });
  assert.equal(most, 5);
  assert.ok(Math.min(...ups) > 0.75 && Math.max(...ups) > 0.95, `up: ${Math.min(...ups).toFixed(2)} to ${Math.max(...ups).toFixed(2)}`);
  assert.ok(Math.max(...out) > Math.max(...shut) + 0.2, `out ${Math.max(...out).toFixed(2)}, and in ${Math.max(...shut).toFixed(2)}`);
});

test('for the thicket she shuts like a bud, arms and briars and all, and it all opens as it lands', () => {
  const [shut, open] = [[], []];
  attack('thicket', (m, s) => {
    const e = ends(m);
    const now = { ...e, hand: palm(m).distanceTo(at(m, parts(m).handR)), y: face(m).y, rose: Math.max(...reds(m).filter((r) => r.i < 10).map((r) => r.size)) };
    if (s > -0.14 && s < -0.03) shut.push(now);
    if (s > 0.1 && s < 0.5) open.push(now);
  });
  const [a, b] = [shut[0], open[Math.floor(open.length / 2)]];
  assert.ok(b.hand > a.hand + 1, `her arms: ${a.hand.toFixed(2)} to ${b.hand.toFixed(2)}`);
  assert.ok(b.y > a.y + 0.7, `her head: ${a.y.toFixed(2)} to ${b.y.toFixed(2)}`);
  assert.ok(b.apart > a.apart + 1, `her briars: ${a.apart.toFixed(2)} to ${b.apart.toFixed(2)}`);
});

test('two fingers to her lips; and her arm goes out after the pack', () => {
  const [near, far] = [[], []];
  attack('callthepack', (m, s) => {
    if (s > -0.6 && s < -0.18) near.push(palm(m).distanceTo(lips(m)));
    if (s > 0.06 && s < 0.4) { far.push(palm(m).sub(at(m, parts(m).armL))); assert.ok(way(parts(m).elbowL, 0, -1, 0).z > 0.8, 'straight on'); }
  });
  assert.ok(Math.max(...near) < 0.5, `at her lips: ${Math.max(...near).toFixed(2)}`);
  assert.ok(Math.min(...far.map((v) => v.z)) > 0.9, `it is out: ${Math.min(...far.map((v) => v.z)).toFixed(2)}`);
});

test('after every shot she picks the next off her shoulder, and has it on the string before she looks at you', () => {
  for (const name of ['bouquet', 'briarshot', 'roserain']) {
    const [when, up] = [[], []];
    attack(name, (m, s) => { if (s > MOVES[name].looses + 0.05) { up.push(palm(m).distanceTo(at(m, parts(m).body, -6.6, 18.4, -4.2))); if (arrows(m).length) when.push(s); } });
    assert.ok(when[0] < 1.4, `${name}: it is out at ${when[0]?.toFixed(2)}`);
    assert.ok(Math.min(...up) < 0.7, `${name}: she was ${Math.min(...up).toFixed(2)} m from them`);
  }
  const m = run(boss('chase'), 1.6);
  assert.equal(arrows(m).length, 1);
  assert.ok(palm(m).distanceTo(nock(m)) < 0.3);
});

test('left alone she kisses the white one, and it is red; reads over her notes; has something come up to her hand; and scratches the head of one of the pack', () => {
  const [white, near] = [[], []];
  habit(boss('idle'), 0, (m, u) => { white.push([u, whites(m).length]); if (u > 0.4 && u < 0.5) { const [i] = [2]; const r = [...reds(m), ...whites(m)].find((q) => q.i === i); near.push(r.at.distanceTo(lips(m))); assert.ok(palm(m).distanceTo(r.at) < 0.5, 'she has it in her hand'); } });
  assert.ok(white.filter(([u]) => u < 0.4).every(([, n]) => n === 1) && white.filter(([u]) => u > 0.55 && u < 0.85).every(([, n]) => n === 0), 'white, and then not');
  assert.equal(white.at(-1)[1], 1, 'and there is a white one again');
  assert.ok(Math.min(...near) < 0.55, `at her lips: ${Math.min(...near).toFixed(2)}`);
  let read = 0;
  habit(boss('idle'), 1, (m, u) => {
    assert.ok(parts(m).book.visible !== parts(m).shut.visible, 'it is at her belt or in her hand');
    if (u < 0.32 || u > 0.48) return;
    read++;
    assert.ok(parts(m).book.visible && at(m, parts(m).book).distanceTo(palm(m)) < 0.25, 'it is open in her hand');
    const to = at(m, parts(m).book).sub(face(m)).normalize();
    assert.ok(way(parts(m).head, 0, -0.5, 1).dot(to) > 0.6, `she looks at it: ${way(parts(m).head, 0, -0.5, 1).dot(to).toFixed(2)}`);
  });
  assert.ok(read > 60);
  const grown = [];
  habit(boss('idle'), 2, (m, u) => { if (u > 0.4 && u < 0.7) assert.ok(palm(m).y < 0.4, `her hand is down: ${palm(m).y.toFixed(2)}`); grown.push(parts(m).sprout.visible ? parts(m).sprout.scale.y : 0); });
  assert.ok(Math.max(...grown) > 0.95 && grown.at(-1) === 0, 'it comes up, and goes down again');
  const pats = [];
  habit(boss('idle'), 3, (m, u) => { if (u > 0.36 && u < 0.68) { assert.ok(parts(m).hound.visible); pats.push(palm(m).distanceTo(at(m, parts(m).muzzle, 0, 4, 0))); } if (u > 0.98) assert.ok(!parts(m).hound.visible, 'it has gone'); });
  assert.ok(Math.max(...pats) < 0.4, `her hand is on its head: ${Math.max(...pats).toFixed(2)}`);
});

test('dead, she kneels, and it closes over her; there is nobody in it, her hood is on it, and one after another it has white roses', () => {
  const m = run(boss('chase'), 1);
  const roses = [];
  dies(m, DONE.gone - 0.1, (q, u) => {
    if (u > DONE.kneels[1] + 0.15 && u < DONE.hides) assert.ok(face(q).y < 2.4, `she is on her knees at ${u.toFixed(2)}: ${face(q).y.toFixed(2)}`);
    if (u > 0.3) assert.ok(low(q, parts(q).hand) > -0.1, `the bow is off the floor, or on it, at ${u.toFixed(2)}: ${low(q, parts(q).hand).toFixed(2)}`);
    if (u > DONE.hides - 0.06 && u < DONE.hides) {
      // All of her is in it by then.
      const [bush, her] = [box(parts(q).bush), box(parts(q).body.children[0])];
      assert.ok(her.max.x < bush.max.x && her.min.x > bush.min.x && her.max.y < bush.max.y && her.max.z < bush.max.z, 'it has all of her');
    }
    if (u > DONE.hides + 0.1) { assert.ok(!parts(q).body.children[0].visible && !parts(q).head.children[0].visible); roses.push(whites(q).length); }
  });
  assert.ok(roses.every((n, i) => !i || n >= roses[i - 1]), 'they come one after another');
  assert.equal(roses.at(-1), 9);
  const [hood, bush] = [box(parts(m).hood), box(parts(m).bush)];
  assert.ok(hood.min.y > bush.max.y * 0.5 && hood.max.y > bush.max.y - 0.3, `it is on top of it: ${hood.min.y.toFixed(2)} to ${hood.max.y.toFixed(2)}, of ${bush.max.y.toFixed(2)}`);
  assert.ok(Math.abs(way(parts(m).hand, 0, 1, 0).y) < 0.3, 'the bow lies');
});
