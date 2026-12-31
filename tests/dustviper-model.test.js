import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DUSTVIPER_KIND } from '../src/entities/grand/mobs/dustviper.js';
import { SWORD, VIPER_U as U } from '../src/entities/grand/dustviperForm.js';
import { strokeOf } from '../src/entities/blow.js';
import { JOINT_TYPES } from '../src/entities/limbJoints.js';
import { MONSTER_BUILDERS } from '../src/entities/monsters.js';
import { bossBody, box, way } from './support/bossBody.js';

/** The Dustviper Cutthroat's body (src/entities/grand/dustviperForm.js) and how he moves (src/entities/grand/mobs/dustviper.js). */
const TYPE = 'dustviper';
const { boss, run, habit, dies, at, low } = bossBody(TYPE, {}, U, DUSTVIPER_KIND);
const parts = (m) => m.model.parts;
const point = (m) => at(m, parts(m).hand, 0, SWORD.point, -SWORD.back);
/** The blow `n` of side, lunge and overhead, from beginning to end: `seen(m, s)`, s seconds from where it lands. */
function blow(n, seen) {
  const m = run(boss('chase'), 0.8);
  while (strokeOf({ ...m, blow: { n: m.stateN + 1 } }, 3) !== n) m.stateN++;
  let s = -0.55;
  for (const [state, secs] of [['windup', 0.55], ['attack', 0.35], ['recover', 0.55]]) { m.stateN++; m.applyServerAnimState(state); run(m, secs, { seen: () => seen(m, (s += 1 / 60)) }); }
}
/** Where the point of it is over a blow, and how low he and it go. */
function track(n) {
  const T = { far: 0, x: [9, -9], y: [9, -9], sword: 9, feet: 0, up: 0 };
  blow(n, (m, s) => {
    const p = parts(m);
    const v = point(m);
    if (s > -0.3 && s < 0.2) { T.x = [Math.min(T.x[0], v.x), Math.max(T.x[1], v.x)]; T.y = [Math.min(T.y[0], v.y), Math.max(T.y[1], v.y)]; }
    if (Math.abs(s) < 0.09) T.far = Math.max(T.far, Math.hypot(v.x, v.z));
    T.sword = Math.min(T.sword, low(m, p.hand));
    const feet = Math.min(low(m, p.footL), low(m, p.footR));
    T.feet = Math.min(T.feet, feet);
    T.up = Math.max(T.up, feet);
    assert.ok(at(m, p.hand).distanceTo(at(m, p.handR)) < 0.15, `the sword is in his hand at ${s.toFixed(2)}`);
  });
  return T;
}

test('he has a hood, a tongue, a jaw and a tail in links; a sword in his right hand and a buckler on his left', () => {
  const { root, parts: p } = MONSTER_BUILDERS[TYPE]();
  root.updateMatrixWorld(true);
  assert.ok(!JOINT_TYPES.includes(TYPE), 'his wrists and ankles are his own');
  for (const k of ['hood', 'tongue', 'jaw', 'shield', 'skirts']) assert.ok(p[k], k);
  assert.equal(p.tail.length, 4);
  assert.ok(box(p.hand).max.x > 0.3 && box(p.shield).min.x < -0.3, 'one to each side');
  assert.ok(box(p.tail[3]).min.z < -0.8 && box(p.tail[3]).min.y > 0.02, 'his tail is behind him, and not in the floor');
});

test('he cuts across; he comes down on you out of the air; and he is let go like a snake', () => {
  const [side, lunge, over] = [0, 1, 2].map(track);
  assert.ok(side.x[1] - side.x[0] > 1.8, `${(side.x[1] - side.x[0]).toFixed(1)} m across`);
  assert.ok(over.y[1] > 3.4 && over.y[0] < 1.1, `from ${over.y[1].toFixed(1)} down to ${over.y[0].toFixed(1)}`);
  assert.ok(over.up > 0.2 && side.up < 0.15 && lunge.up < 0.15, `his feet are ${over.up.toFixed(2)} m up`);
  assert.ok(lunge.far > 2.4, `his point is ${lunge.far.toFixed(1)} m before him`);
  for (const [k, T] of Object.entries({ side, over, lunge })) {
    assert.ok(T.sword > -0.05, `${k}: the sword is ${T.sword.toFixed(2)} from the floor`);
    assert.ok(T.feet > -0.12, `${k}: his feet are at ${T.feet.toFixed(2)}`);
  }
});

test('left alone he rises and spreads his hood, knocks on his buckler, and looks along his sword', () => {
  const [wide, tall] = [[], []];
  habit(boss('idle'), 0, (m, u) => { if ((u > 0.02 && u < 0.05) || (u > 0.4 && u < 0.6)) { wide.push(parts(m).hood.scale.x); tall.push(at(m, parts(m).head).y); } });
  assert.ok(wide.at(-1) > wide[0] + 0.2 && tall.at(-1) > tall[0] + 0.08, `${wide[0].toFixed(2)} to ${wide.at(-1).toFixed(2)}`);
  let near = 9;
  habit(boss('idle'), 1, (m, u) => { if (u > 0.2 && u < 0.56) for (let y = 6; y < 24; y += 2) near = Math.min(near, at(m, parts(m).hand, 0, y, 0).distanceTo(at(m, parts(m).shield, 0, 0, 2))); });
  assert.ok(near < 0.5, `the sword is ${near.toFixed(2)} m from it`);
  let level = 0;
  habit(boss('idle'), 2, (m, u) => { if (u > 0.4 && u < 0.6) level = Math.max(level, 1 - Math.abs(way(parts(m).hand, 0, 1, 0).y)); });
  assert.ok(level > 0.45, `it lies ${level.toFixed(2)} level`);
});

test('struck down he lies on his face, his sword beside him, and nothing of him is under the floor', () => {
  const m = run(boss('chase'), 1);
  let [least, deep] = [9, ''];
  dies(m, 1.6, (q, u) => { if (u > 0.3) for (const k of ['hand', 'head', 'shield', 'skirts']) { const y = low(q, parts(q)[k]); if (y < least) [least, deep] = [y, `${k} at ${u.toFixed(2)}`]; } });
  assert.ok(least > -0.13, `${deep}: ${least.toFixed(2)}`);
  assert.ok(way(parts(m).body, 0, 0, 1).y < -0.7, 'on his face');
  assert.ok(at(m, parts(m).hand).distanceTo(at(m, parts(m).handR)) > 0.3, 'he has let go of it');
});
