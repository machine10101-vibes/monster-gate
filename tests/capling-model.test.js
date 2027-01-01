import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Vector3 } from 'three';
import { GRAND_MOBS } from '../src/data/grandBosses.js';
import { BILL, CAP_U as U, HAT } from '../src/entities/grand/caplingForm.js';
import { CAPLING_KIND, HATS } from '../src/entities/grand/mobs/capling.js';
import { MONSTER_BUILDERS } from '../src/entities/monsters.js';
import { strokesOf } from '../src/entities/serverAnim.js';
import { box, meshes, way } from './support/bossBody.js';
import { mobBody } from './support/mobBody.js';

/** The Capling Billman's body (src/entities/grand/caplingForm.js) and how he goes about it (src/entities/grand/mobs/capling.js). */
const TYPE = 'capling';
const S = GRAND_MOBS[TYPE].scale * U;
const { boss, blow, always, dies, at, low } = mobBody(TYPE, U, CAPLING_KIND);
const edge = (m) => at(m, m.model.parts.pole, 0, BILL.to - 4, BILL.edge);
/** How far a fist is off the middle of the haft, in units. */
const off = (m, hand) => { const v = m.model.parts.pole.worldToLocal(hand.getWorldPosition(new Vector3())).divideScalar(U); return Math.hypot(v.x, v.z); };

test('he is a mushroom first: his cap is wider than the rest of him and there is as much of it and his face as of all below; and his bill is twice his height', () => {
  const { root, parts: p } = MONSTER_BUILDERS[TYPE]();
  root.updateMatrixWorld(true);
  for (const o of meshes(root)) assert.ok(!o.geometry.attributes.position.array.some(Number.isNaN), 'whole');
  const [hat, head, bill, all] = [box(p.hat), box(p.head), box(p.pole), box(root)];
  assert.ok(hat.max.x - hat.min.x > 0.9, 'a broad cap');
  assert.ok(hat.max.y - head.min.y > head.min.y * 0.9, 'and no legs to speak of');
  assert.ok(bill.max.y - bill.min.y > 1.7 * hat.max.y && all.max.y > 2.3, 'made for somebody taller');
});

test('whatever he does the bill is in his fists, out of the floor and clear of his hat; and his clogs are on the ground', () => {
  const worst = {};
  const least = (k, v, what) => { if (!(v >= (worst[k]?.[0] ?? 99))) worst[k] = [v, what]; };
  always((m, what, name) => {
    const p = m.model.parts;
    least('right', -off(m, p.handR), what);
    if (name) least('left', -off(m, p.handL), what);
    least('bill', low(m, p.pole), what);
    least('feet', Math.min(low(m, p.footL), low(m, p.footR)), what);
    least('hem', low(m, p.skirts), what);
    for (let y = BILL.butt; y < BILL.top; y += 1.5) { const v = p.hat.worldToLocal(p.pole.localToWorld(new Vector3(0, y * U, 0))).divideScalar(U); if (v.y > HAT.under(v.x, v.z)) least('hat', HAT.dome(v.x, v.y, v.z), what); }
  });
  // (The haft lies against the brim of it, sweeping, and may press it in by a unit.)
  for (const [k, v] of Object.entries({ right: -0.8, left: -1.1, bill: -0.1, feet: -0.12, hem: -0.05, hat: -1 })) assert.ok(worst[k][0] > v, `${k}: ${worst[k]}`);
});

test('three blows: low across the lane, the point along it, and down from beside his hat', () => {
  assert.equal(strokesOf(TYPE), 3);
  const saw = {};
  for (const name of CAPLING_KIND.plain) blow(name, (m, s) => {
    const o = (saw[name] ||= { x: [], ahead: 0, high: 0 });
    if (s < -0.17) o.high = Math.max(o.high, edge(m).y);
    if (s > -0.1 && s < 0.16) { o.x.push(edge(m).x); o.ahead = Math.max(o.ahead, edge(m).z); o.low = edge(m).y; }
  });
  for (const [name, o] of Object.entries(saw)) assert.ok(o.ahead > 1.3, `${name} reaches ${o.ahead.toFixed(2)} m`);
  assert.ok(Math.max(...saw.side.x) > 0.7 && Math.min(...saw.side.x) < -0.7 && saw.side.low < 0.8, `from ${Math.max(...saw.side.x)} to ${Math.min(...saw.side.x)}, at ${saw.side.low}`);
  assert.ok(saw.overhead.high > 2.2 && saw.overhead.low < 0.5, `from ${saw.overhead.high} to ${saw.overhead.low}`);
});

test('he takes his hat off to you; and struck down it is the last of him to come to rest', () => {
  let high = 0;
  always((m, what, name, u, n) => { if (n === 0 && u > HATS.off[1] && u < HATS.on[0]) high = Math.max(high, m.model.parts.hat.position.y / U); });
  assert.ok(high > 4, `off: ${high}`);
  const m = boss('chase');
  dies(m, 2.6, () => {});
  const p = m.model.parts;
  assert.ok(box(p.body).max.y < 0.95, `down: ${box(p.body).max.y}`);
  assert.ok(way(p.hat, 0, 1, 0).y > 0.9 && low(m, p.hat) > -0.06 && box(p.hat).max.y < 0.8, `the right way up, on the floor: ${low(m, p.hat)} ${box(p.hat).max.y}`);
  assert.ok(low(m, p.pole) > -0.06 && box(p.pole).max.y < 0.6, `the bill: ${low(m, p.pole)} ${box(p.pole).max.y}`);
  assert.ok(box(p.hat).max.x - box(p.hat).min.x > 20 * S);
});
