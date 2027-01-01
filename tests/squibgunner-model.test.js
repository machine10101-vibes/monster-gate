import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FEL_BOLT } from '../src/data/orcWarband.js';
import { THROWERS } from '../src/entities/blow.js';
import { HAT, TUBE, WORK_U as U } from '../src/entities/grand/fireworkerForm.js';
import { WORKER_KIND } from '../src/entities/grand/mobs/squibgunner.js';
import { MONSTER_BUILDERS } from '../src/entities/monsters.js';
import { buildProjectileMesh } from '../src/systems/skillfx.js';
import { box, meshes, way } from './support/bossBody.js';
import { mobBody } from './support/mobBody.js';

/** The Squibworks Fireworker's body (src/entities/grand/fireworkerForm.js) and how he goes about it (src/entities/grand/mobs/squibgunner.js). */
const TYPE = 'squibgunner';
const { boss, blow, always, habit, dies, at, low } = mobBody(TYPE, U, WORKER_KIND);
const parts = (m) => m.model.parts;
const grip = (m, k) => at(m, parts(m)[`hand${k}`]).distanceTo(at(m, parts(m)[`hold${k}`])) / U / m.baseScale;

test('he is a goblin in a tall hat, with a tube on his shoulder nearly as long as he is and the rockets for it at his back', () => {
  const { root, parts: p } = MONSTER_BUILDERS[TYPE]();
  root.updateMatrixWorld(true);
  for (const k of ['tube', 'hat', 'rocket', 'quiver', 'gun', 'jaw', 'earL', 'earR', 'skirts']) assert.ok(p[k], k);
  for (const o of meshes(root)) assert.ok(!o.geometry.attributes.position.array.some(Number.isNaN), 'whole');
  assert.ok(box(p.hat).max.y > box(p.head).max.y + 0.2, 'it is on his head');
  assert.ok((TUBE.mouth - TUBE.tail) * U > 1.1 && p.rocket.visible, 'and it is loaded');
  assert.ok(THROWERS.has(TYPE));
});

test('whatever he does his hands are on it, it is off the floor and out of his face, and his feet are where they should be', () => {
  const worst = { right: [0], left: [0], tube: [9], feet: [9], face: [9] };
  const least = (k, v, what) => { if (v < worst[k][0]) worst[k] = [v, what]; };
  const most = (k, v, what) => { if (v > worst[k][0]) worst[k] = [v, what]; };
  always((m, what, name, s, n) => {
    const p = parts(m);
    if (n !== 2) most('right', grip(m, 'R'), what);
    if (name && s > -0.5 && s < 0.25) most('left', grip(m, 'L'), what);
    least('tube', Math.min(at(m, p.tube, 0, TUBE.mouth, 0).y, at(m, p.tube, 0, TUBE.tail, 0).y), what);
    least('feet', Math.min(low(m, p.footL), low(m, p.footR)), what);
    if (n !== 2) for (let y = TUBE.tail; y <= TUBE.mouth; y += 4) least('face', at(m, p.tube, 0, y, 0).distanceTo(at(m, p.head, 0, 4, 0)) / U / m.baseScale - 5 - TUBE.r, what);
  });
  assert.ok(worst.right[0] < 1.6, `his right hand: ${worst.right}`);
  assert.ok(worst.left[0] < 1.6, `his left hand: ${worst.left}`);
  assert.ok(worst.tube[0] > -0.08, `the tube: ${worst.tube}`);
  assert.ok(worst.feet[0] > -0.14, `his feet: ${worst.feet}`);
  assert.ok(worst.face[0] > -1.9, `his face: ${worst.face}`);
});

test('three ways to let one go: on his feet, on his knee, and right round first; and it leaves the end of the tube as World 1 waits for it', () => {
  const [hip, round] = [{}, {}];
  for (const name of WORKER_KIND.shots) {
    const sent = [];
    let again = 0;
    blow(name, (m, s) => {
      m.game.spawnProjectile = (o) => { sent.push({ ...o, from: at(m, parts(m).gun), to: way(parts(m).tube, 0, 1, 0) }); };
      if (s < 0) m.serverAim = [0, 1, FEL_BOLT.reach];
      if (s > -0.12 && s < 0) hip[name] = at(m, parts(m).hip).y;
      if (s < -0.1 && way(parts(m).tube, 0, 1, 0).z < -0.8) round[name] = true;
      if (s > 0.05 && s < 0.4) assert.ok(!parts(m).rocket.visible, 'gone');
      if (s > 0.6 && parts(m).rocket.visible) again = s;
    });
    assert.ok(again > 1, `${name}: there is another in it`);
    assert.equal(sent.length, 1);
    assert.equal(sent[0].kind, 'squibrocket');
    assert.ok(Math.abs(sent[0].y - sent[0].from.y) < 0.4 && sent[0].z > 0.3 && sent[0].to.z > 0.8, 'from where it was, and it was pointed at you');
  }
  assert.ok(hip.kneels < hip.shoulders - 0.2, 'down on his knee');
  assert.deepEqual(round, { spins: true });
  const flying = buildProjectileMesh({ kind: 'squibrocket', vx: 0, vy: 0, vz: 12 });
  flying.updateMatrixWorld(true);
  assert.ok(box(flying).getSize(flying.position.clone()).z > 0.6, 'stick and all');
});

test('left alone he takes his hat off, and puts it on again', () => {
  const [off, hand] = [[], []];
  const gap = (m) => at(m, parts(m).hat).distanceTo(at(m, parts(m).head, ...HAT.at)) / U / m.baseScale;
  habit(boss('idle'), 1, (m, u) => { off.push(gap(m)); if (u > 0.3 && u < 0.7) hand.push(at(m, parts(m).hat, -6.4, 0, 1.4).distanceTo(at(m, parts(m).handL)) / U / m.baseScale); });
  assert.ok(Math.max(...off) > 10 && off[0] < 0.1 && off.at(-1) < 0.1, `${Math.max(...off)}`);
  assert.ok(Math.max(...hand) < 1, 'by the brim, in his hand');
});

test('struck down he lets go of it, and it and his hat lie on the floor', () => {
  const m = boss('chase');
  dies(m, 2.6, () => {});
  const p = parts(m);
  assert.ok(box(p.body).max.y < 1.1 && Math.abs(way(p.tube, 0, 1, 0).y) < 0.15);
  for (const k of ['tube', 'hat']) assert.ok(low(m, p[k]) > -0.1 && low(m, p[k]) < 0.1, `${k}: ${low(m, p[k]).toFixed(2)}`);
});
