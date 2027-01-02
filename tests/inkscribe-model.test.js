import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Group } from 'three';
import { DROP, SCRIBE_KIND } from '../src/entities/grand/mobs/inkscribe.js';
import { BOARD, QUILL, SCRIBE_U as U, SPECS } from '../src/entities/grand/scribeForm.js';
import { hurledStone } from '../src/entities/hurledStone.js';
import { MONSTER_BUILDERS } from '../src/entities/monsters.js';
import { box, bright, meshes } from './support/bossBody.js';
import { mobBody } from './support/mobBody.js';

/** The Blotted Scribe's body (src/entities/grand/scribeForm.js) and how he goes about it (src/entities/grand/mobs/inkscribe.js). */
const TYPE = 'inkscribe';
const { boss, blow, always, habit, dies, at, low } = mobBody(TYPE, U, SCRIBE_KIND);
const nib = (m) => at(m, m.model.parts.hand, 0, QUILL.nib, 0);
/** How far the nib is from a place on his board, in units. */
const off = (m, x, y, z) => nib(m).distanceTo(at(m, m.model.parts.board, x, y, z)) / U / m.baseScale;
/** How far it is off the page; and whether it is over that. */
const above = (m) => { const v = m.model.parts.board.worldToLocal(nib(m).add(m.obj.position)).divideScalar(U); return Math.abs(v.x + 1.2) < 4.4 && Math.abs(v.z - 4.3) < 4.3 ? v.y - 0.9 : 9; };

test('nobody is in it: a hood, spectacles on the front of what is in that, a board round its neck and a quill like a sword', () => {
  const { root, parts: p } = MONSTER_BUILDERS[TYPE]();
  root.updateMatrixWorld(true);
  for (const k of ['hand', 'board', 'strap', 'specs', 'skirts', 'gun', 'pool', 'ball']) assert.ok(p[k], k);
  for (const o of meshes(root)) assert.ok(!o.geometry.attributes.position.array.some(Number.isNaN), 'whole');
  assert.ok(!p.pool.visible && !p.ball.visible);
  const specs = box(p.specs);
  assert.ok(Math.abs((specs.min.x + specs.max.x) / 2 - (box(p.head).min.x + box(p.head).max.x) / 2) < 0.06 && specs.max.z > box(p.head).max.z - 0.1, 'they are at the front of it, under the edge');
  assert.ok((QUILL.nib - QUILL.tail) * U > 1.2, 'as long as a sword');
});

test('whatever he does the quill is in his hand, and nothing of his goes into the floor or comes up off it', () => {
  const worst = { quill: [9], hem: [9], grip: [0] };
  const least = (k, v, what) => { if (v < worst[k][0]) worst[k] = [v, what]; };
  always((m, what) => {
    const p = m.model.parts;
    const q = p.hand.worldToLocal(at(m, p.handR).add(m.obj.position)).divideScalar(U);
    if (Math.hypot(q.x, q.z) > worst.grip[0]) worst.grip = [Math.hypot(q.x, q.z), what];
    least('quill', low(m, p.hand), what);
    least('hem', low(m, p.skirts), what);
    assert.ok(low(m, p.skirts) < 0.22, `${what}: his hem is ${low(m, p.skirts).toFixed(2)} m up`);
  });
  assert.ok(worst.grip[0] < 1.6, `his hand: ${worst.grip}`);
  assert.ok(worst.quill[0] > -0.1, `the quill: ${worst.quill}`);
  assert.ok(worst.hem[0] > -0.14, `his hem: ${worst.hem}`);
});

test('he dips first; it leaves the nib, or the sleeve, before him; and then he makes a note of it', () => {
  for (const name of SCRIBE_KIND.shots) {
    const saw = { well: 9, page: 9, ahead: 0, ball: 0 };
    blow(name, (m, s) => {
      const { gun, ball, handL } = m.model.parts;
      if (s < -0.4) saw.well = Math.min(saw.well, off(m, ...BOARD.well));
      if (s < -0.02 && ball.visible) saw.ball = Math.max(saw.ball, ball.scale.x);
      if (s > -0.02 && s < 0.06) { saw.ahead = Math.max(saw.ahead, at(m, gun).z); assert.ok(at(m, gun).distanceTo(name === 'sleeve' ? at(m, handL) : nib(m)) < 0.3, name); }
      if (s > 0.62 && s < 0.9) saw.page = Math.min(saw.page, Math.abs(above(m)));
    });
    if (name !== 'sleeve') assert.ok(saw.well < 1.2, `${name}: the nib is ${saw.well.toFixed(1)} units from the ink`);
    assert.ok(saw.page < 0.6, `${name}: and ${saw.page.toFixed(1)} from the page after`);
    assert.ok(saw.ahead > 0.7 && saw.ball > 0.6, `${name}: ${saw.ahead.toFixed(2)} m before him`);
  }
});

test('what he flings is a gout of it, with its tail behind it', () => {
  const g = new Group();
  hurledStone(g, 'ink', { vx: 12, vy: 0, vz: 0 });
  g.updateMatrixWorld(true);
  const all = box(g);
  assert.ok(meshes(g).length && all.max.x < 0.3 && all.min.x < -0.5 && all.max.y - all.min.y > 0.25, `${all.min.x.toFixed(2)} to ${all.max.x.toFixed(2)}`);
});

test('left alone he writes on the page; dips, and holds it up; and puts his spectacles back where they were', () => {
  const on = [];
  habit(boss('idle'), 0, (m, u) => { if (u > 0.3 && u < 0.8) on.push(above(m)); });
  assert.ok(on.every((v) => v > -0.3 && v < 2.6) && on.filter((v) => v < 0.5).length > on.length * 0.4, `${Math.min(...on).toFixed(1)} to ${Math.max(...on).toFixed(1)}`);
  let [dip, high, slip, back] = [9, 0, 0, 9];
  habit(boss('idle'), 1, (m, u) => { if (u < 0.45) dip = Math.min(dip, off(m, ...BOARD.well)); if (Math.abs(u - DROP) < 0.05) high = Math.max(high, nib(m).y - at(m, m.model.parts.board).y); });
  assert.ok(dip < 1 && high > 0.2, `${dip.toFixed(1)}, and ${high.toFixed(2)} m over the board`);
  habit(boss('idle'), 2, (m, u) => { const y = m.model.parts.specs.position.y / U; if (u > 0.3 && u < 0.5) slip = Math.max(slip, SPECS[1] - y); if (u > 0.8) back = SPECS[1] - y; });
  assert.ok(slip > 2 && back < 0.2, `${slip.toFixed(1)} down, and ${back.toFixed(1)}`);
});

test('struck down he runs out of his clothes, and it is the spectacles that are left', () => {
  const m = boss('chase');
  dies(m, 1.9, () => {});
  const p = m.model.parts;
  assert.ok(p.pool.visible && box(p.body).max.y < 0.4 && box(p.pool).max.x - box(p.pool).min.x > 1.2, 'there is a pool, and a habit in it');
  assert.ok(bright(m.model.fire) > 0.6 && box(p.specs).max.y < 0.6 && low(m, p.specs) > 0, 'they are still looking');
  for (const k of ['hand', 'board']) assert.ok(low(m, p[k]) > -0.1 && box(p[k]).max.y < 0.5, `${k}: ${low(m, p[k])}`);
});
