import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CHARMER_KIND } from '../src/entities/grand/mobs/fangcaster.js';
import { CHARMER_U as U, MOUTH, PIPE, SNAKE } from '../src/entities/grand/fangcasterForm.js';
import { strokeOf } from '../src/entities/blow.js';
import { JOINT_TYPES } from '../src/entities/limbJoints.js';
import { MONSTER_BUILDERS } from '../src/entities/monsters.js';
import { bossBody, box, way } from './support/bossBody.js';

/** The Dustviper Charmer's body (src/entities/grand/fangcasterForm.js) and how he moves (src/entities/grand/mobs/fangcaster.js). */
const TYPE = 'fangcaster';
const { boss, run, habit, dies, at, low } = bossBody(TYPE, {}, U, CHARMER_KIND);
const parts = (m) => m.model.parts;
const lips = (m) => at(m, parts(m).head, ...MOUTH).distanceTo(at(m, parts(m).pipe, 0, PIPE.mouth, 0));
const grip = (m, k) => at(m, parts(m)[`hand${k}`]).distanceTo(at(m, parts(m).pipe, 0, k === 'R' ? PIPE.right : PIPE.left, 0));
const fangs = (m) => at(m, parts(m).viper, 0, SNAKE.spits, 0);
/** The blow `n`, from beginning to end: `seen(m, s)`, s seconds from where it leaves. */
function blow(n, seen) {
  const m = run(boss('chase'), 0.8);
  while (strokeOf({ ...m, blow: { n: m.stateN + 1 } }, 3) !== n) m.stateN++;
  let s = -0.55;
  for (const [state, secs] of [['windup', 0.55], ['attack', 0.35], ['recover', 0.55]]) { m.stateN++; m.applyServerAnimState(state); run(m, secs, { seen: () => seen(m, (s += 1 / 60)) }); }
}

test('he is tall, with a pipe at his mouth and a basket on his back, and she looks out over his left shoulder', () => {
  const { root, parts: p } = MONSTER_BUILDERS[TYPE]();
  root.updateMatrixWorld(true);
  assert.ok(!JOINT_TYPES.includes(TYPE), 'his wrists and ankles are his own');
  assert.equal(p.coils.length, SNAKE.long.length);
  assert.ok(box(p.head).max.y > 2.1, 'he is tall');
  assert.ok(p.basket.localToWorld(p.basket.position.clone().set(0, 0.2, 0)).z < -0.2 && box(p.viper).min.y > 1.4 && box(p.viper).max.x < 0.1);
});

test('both his hands are on his pipe, and it is at his mouth, whichever way he goes', () => {
  for (const [state, speed, spin] of [['idle', 0, 0], ['wander', 1.2, 0], ['chase', 3, 0], ['chase', 0, 2]]) run(boss(state), 2, { speed, spin, seen: (m, t) => {
    if (t < 0.5) return;
    assert.ok(lips(m) < 0.12, `${state}: ${lips(m).toFixed(2)} m from his mouth`);
    for (const k of ['L', 'R']) assert.ok(grip(m, k) < 0.2, `${state}: his hand ${k} is ${grip(m, k).toFixed(2)} m off it`);
  } });
});

test('she spits over his shoulder, or over his bow; or he blows one himself, and she keeps down', () => {
  for (const n of [0, 1, 2]) {
    const T = { back: 9, out: -9, right: 0, bow: 0, from: null, feet: 9 };
    blow(n, (m, s) => {
      const p = parts(m);
      const z = fangs(m).z;
      if (s < -0.05) T.back = Math.min(T.back, z);
      if (s > 0 && s < 0.25) { T.out = Math.max(T.out, z); T.bow = Math.max(T.bow, way(p.body, 0, 1, 0).z); }
      if (Math.abs(s - 0.04) < 0.01) T.from = p.gun.getWorldPosition(fangs(m)).sub(m.obj.position);
      T.right = Math.max(T.right, grip(m, 'R'));
      T.feet = Math.min(T.feet, low(m, p.footL), low(m, p.footR));
    });
    assert.ok(T.right < 0.2, `${CHARMER_KIND.shots[n]}: the pipe is ${T.right.toFixed(2)} m out of his right hand`);
    assert.ok(T.from.z > 0.1 && T.from.y > 1.3, `it leaves from ${T.from.toArray().map((v) => v.toFixed(1))}`);
    if (n < 2) assert.ok(T.out - T.back > 0.7, `she goes out by ${(T.out - T.back).toFixed(1)} m`); else assert.ok(T.out < 0.1, 'she is in her basket');
    if (n === 1) assert.ok(T.bow > 0.6, `he bows by ${T.bow.toFixed(2)}`);
    assert.ok(T.feet > -0.12);
  }
});

test('left alone he plays to her, scratches her chin, and holds the gourd to his ear', () => {
  let [sway, chin, ear] = [[9, -9], 9, 9];
  habit(boss('idle'), 0, (m, u) => { if (u > 0.25 && u < 0.75) sway = [Math.min(sway[0], fangs(m).x), Math.max(sway[1], fangs(m).x)]; });
  habit(boss('idle'), 1, (m, u) => { if (u > 0.4 && u < 0.6) chin = Math.min(chin, at(m, parts(m).handL).distanceTo(at(m, parts(m).viper, 0, 0, 1))); });
  habit(boss('idle'), 2, (m, u) => { if (u > 0.24 && u < 0.4) ear = Math.min(ear, at(m, parts(m).pipe, 0, -2.4, 0).distanceTo(at(m, parts(m).head, 3, 4, 0))); });
  assert.ok(sway[1] - sway[0] > 0.2, `she sways by ${(sway[1] - sway[0]).toFixed(2)} m`);
  assert.ok(chin < 0.35, `his hand is ${chin.toFixed(2)} m from her chin`);
  assert.ok(ear < 0.55, `the gourd is ${ear.toFixed(2)} m from his ear`);
});

test('struck down, he lies on his face with the pipe beside him; and she comes up to see, and goes in again', () => {
  const m = run(boss('chase'), 1);
  const high = {};
  let least = 9;
  dies(m, 2.55, (q, u) => { high[u.toFixed(2)] = fangs(q).y; if (u > 0.8) least = Math.min(least, low(q, parts(q).pipe), low(q, parts(q).head)); });
  assert.ok(way(parts(m).body, 0, 0, 1).y < -0.7, 'on his face');
  assert.ok(high['1.50'] > 1.3 && high['2.50'] < 1.1, `up to ${high['1.50'].toFixed(1)}, and down to ${high['2.50'].toFixed(1)}`);
  assert.ok(least > -0.13, `${least.toFixed(2)}`);
});
