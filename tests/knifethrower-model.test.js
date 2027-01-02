import assert from 'node:assert/strict';
import { test } from 'node:test';
import { KNIFE_BOLT } from '../src/data/midCasBosses.js';
import { THROWERS } from '../src/entities/blow.js';
import { FAN, KNIFE, THROW_U as U } from '../src/entities/grand/knifethrowerForm.js';
import { THROWER_KIND } from '../src/entities/grand/mobs/knifethrower.js';
import { MONSTER_BUILDERS } from '../src/entities/monsters.js';
import { buildProjectileMesh } from '../src/systems/skillfx.js';
import { box, meshes, way } from './support/bossBody.js';
import { mobBody } from './support/mobBody.js';

/** The Blindfold Knife-Thrower's body (src/entities/grand/knifethrowerForm.js) and how they go about it (src/entities/grand/mobs/knifethrower.js). */
const TYPE = 'knifethrower';
const { boss, blow, always, habit, dies, at, low } = mobBody(TYPE, U, THROWER_KIND);
const parts = (m) => m.model.parts;

test('tall and narrow, with a scarf over the eyes and its two ends down behind, and a fan of knives in either hand', () => {
  const { root, parts: p } = MONSTER_BUILDERS[TYPE]();
  root.updateMatrixWorld(true);
  for (const k of ['hand', 'shield', 'gun', 'tailA', 'tailB']) assert.ok(p[k], k);
  for (const o of meshes(root)) assert.ok(!o.geometry.attributes.position.array.some(Number.isNaN), 'whole');
  assert.equal(FAN.length, 4);
  assert.ok(box(p.head).max.y > 1.6 && box(p.body).getSize(p.body.position.clone()).z < 1.2);
  assert.ok(THROWERS.has(TYPE));
});

test('whatever they do both fans are in hand and off the floor, out of the face, and the feet are where they should be', () => {
  const worst = { fans: [9], feet: [9], face: [9], scarf: [9] };
  const least = (k, v, what) => { if (v < worst[k][0]) worst[k] = [v, what]; };
  always((m, what) => {
    const p = parts(m);
    assert.ok(p.hand.position.distanceTo(p.handR.position) < 0.12 && p.shield.position.distanceTo(p.handL.position) < 0.12, what);
    const points = [p.hand, p.shield].map((o) => at(m, o, 0, KNIFE.point, 0));
    least('fans', Math.min(...points.map((q) => q.y)), what);
    least('feet', Math.min(low(m, p.footL), low(m, p.footR)), what);
    least('scarf', Math.min(low(m, p.tailA), low(m, p.tailB)), what);
    for (const o of [p.hand, p.shield]) for (const y of [4, 8, 12]) least('face', at(m, o, 0, y, 0).distanceTo(at(m, p.head, 0, 4, 0)) / U / m.baseScale, what);
  });
  assert.ok(worst.fans[0] > 0.1, `the fans: ${worst.fans}`);
  assert.ok(worst.feet[0] > -0.14, `their feet: ${worst.feet}`);
  assert.ok(worst.face[0] > 5, `their face: ${worst.face}`);
  assert.ok(worst.scarf[0] > 0.3, `the scarf: ${worst.scarf}`);
});

test('three throws: over the shoulder, across, and once round first; and it leaves the hand, and there is another', () => {
  const round = {};
  const high = {};
  for (const name of THROWER_KIND.shots) {
    const sent = [];
    let again = 0;
    blow(name, (m, s) => {
      m.game.spawnProjectile = (o) => { sent.push({ ...o, from: at(m, parts(m).gun) }); };
      if (s < 0) m.serverAim = [0, 1, KNIFE_BOLT.markLength];
      if (s < -0.1 && way(parts(m).hip, 0, 0, 1).z < -0.8) round[name] = true;
      if (s > -0.25 && s < -0.1) high[name] = Math.max(high[name] || 0, at(m, parts(m).hand).y);
      if (s > 0.05 && s < 0.4) assert.ok(!parts(m).gun.visible, 'gone');
      if (s > 0.6 && !again && parts(m).gun.visible) again = s;
    });
    assert.ok(again > 0.6, `${name}: there is another`);
    assert.equal(sent.length, 1);
    assert.equal(sent[0].kind, 'thrownknife');
    assert.ok(Math.abs(sent[0].y - sent[0].from.y) < 0.5 && sent[0].z > 0.3, `${name}: from ${sent[0].from.y.toFixed(2)}, and it is at ${sent[0].y.toFixed(2)}`);
  }
  assert.deepEqual(round, { turning: true });
  assert.ok(high.over > high.across + 0.3, `${high.over} and ${high.across}`);
  const flying = buildProjectileMesh({ kind: 'thrownknife', vx: 0, vy: 0, vz: 12 });
  flying.updateMatrixWorld(true);
  const size = box(flying).getSize(flying.position.clone());
  assert.ok(Math.max(size.y, size.z) > 0.4 && size.x < 0.4, 'a knife, on edge');
});

test('left alone they send one up and it is there in the hand again', () => {
  const rose = [];
  habit(boss('idle'), 1, (m) => rose.push(at(m, parts(m).gun).y - at(m, parts(m).hand).y));
  assert.ok(Math.max(...rose) > 1 && Math.abs(rose[0]) < 0.02 && Math.abs(rose.at(-1)) < 0.02, `${Math.max(...rose)}`);
});

test('struck down they lie on their front, and both fans lie on the floor', () => {
  const m = boss('chase');
  dies(m, 2.6, () => {});
  const p = parts(m);
  assert.ok(box(p.body).max.y < 1 && way(p.body, 0, 0, 1).y < -0.5, `${box(p.body).max.y}`);
  for (const k of ['hand', 'shield']) assert.ok(box(p[k]).max.y < 0.5 && low(m, p[k]) > -0.14, `${k}: ${low(m, p[k]).toFixed(2)}`);
});
