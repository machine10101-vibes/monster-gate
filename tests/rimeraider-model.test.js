import assert from 'node:assert/strict';
import { test } from 'node:test';
import { GRAND_MOBS } from '../src/data/grandBosses.js';
import { RAID_KIND } from '../src/entities/grand/mobs/rimeraider.js';
import { AXE, RAID_U as U, TARGE } from '../src/entities/grand/raiderForm.js';
import { MONSTER_BUILDERS } from '../src/entities/monsters.js';
import { strokesOf } from '../src/entities/serverAnim.js';
import { box, bright, meshes, way } from './support/bossBody.js';
import { mobBody } from './support/mobBody.js';

/** The Rimewake Raider's body (src/entities/grand/raiderForm.js) and how he goes about it (src/entities/grand/mobs/rimeraider.js). */
const TYPE = 'rimeraider';
const SCALE = GRAND_MOBS[TYPE].scale;
const { boss, blow, always, dies, at, low } = mobBody(TYPE, U, RAID_KIND);
const edge = (m) => at(m, m.model.parts.hand, 0, 14, AXE.edge);

test('he is a broad man in a helm with a shield, an axe and a skin on his back, and all of him is there', () => {
  const { root, parts: p, fire } = MONSTER_BUILDERS[TYPE]();
  root.updateMatrixWorld(true);
  for (const k of ['hand', 'shield', 'cloak', 'skirts']) assert.ok(p[k], k);
  for (const o of meshes(root)) assert.ok(!o.geometry.attributes.position.array.some(Number.isNaN), 'whole');
  const [head, shield] = [box(p.head), box(p.shield)];
  assert.ok(head.max.y > 1.6 && shield.max.y - shield.min.y > 0.75, 'as big as he should be');
  assert.ok(MONSTER_BUILDERS[TYPE]().fire !== fire, 'each has his own light');
});

test('whatever he does his axe is in his fist and his shield on his arm, and neither is in the floor nor his face', () => {
  const worst = { axe: [9], shield: [9], face: [9], feet: [9] };
  const least = (k, v, what) => { if (v < worst[k][0]) worst[k] = [v, what]; };
  always((m, what) => {
    const p = m.model.parts;
    assert.ok(p.hand.position.distanceTo(p.handR.position) < 0.12 && p.shield.position.distanceTo(p.handL.position) < 0.12, what);
    least('axe', Math.min(at(m, p.hand, 0, AXE.butt, 0).y, at(m, p.hand, 0, AXE.top, 0).y, edge(m).y), what);
    least('shield', Math.min(...[0, 1, 2, 3, 4, 5].map((i) => at(m, p.shield, TARGE.r * Math.sin(i), TARGE.r * Math.cos(i), TARGE.face).y)), what);
    for (const y of [9, 12, 15, 18]) least('face', at(m, p.hand, 0, y, 0).distanceTo(at(m, p.head, 0, 5, 0)) / U / SCALE - 5, what);
    least('feet', Math.min(low(m, p.footL), low(m, p.footR)), what);
  });
  assert.ok(worst.axe[0] > -0.12, `the axe: ${worst.axe}`);
  assert.ok(worst.shield[0] > -0.05, `the shield: ${worst.shield}`);
  assert.ok(worst.face[0] > -1, `his face: ${worst.face}`);
  assert.ok(worst.feet[0] > -0.14, `his feet: ${worst.feet}`);
});

test('three blows: across, the shield and then the axe, and down; and each has gone out before him as it lands', () => {
  assert.equal(strokesOf(TYPE), 3);
  assert.deepEqual(RAID_KIND.plain, ['side', 'lunge', 'overhead']);
  const saw = {};
  for (const name of RAID_KIND.plain) blow(name, (m, s) => {
    const o = (saw[name] ||= {});
    if (s < -0.17) { o.back = Math.min(o.back ?? 9, edge(m).z); o.high = Math.max(o.high ?? 0, edge(m).y); o.shield = Math.max(o.shield ?? 0, at(m, m.model.parts.shield).z); }
    if (s > -0.05 && s < 0.12) { o.ahead = Math.max(o.ahead ?? 0, edge(m).z); (o.x ||= []).push(edge(m).x); o.low = edge(m).y; }
  });
  for (const [name, o] of Object.entries(saw)) assert.ok(o.ahead > 1.1, `${name} reaches ${o.ahead.toFixed(2)} m`);
  assert.ok(Math.max(...saw.side.x) - Math.min(...saw.side.x) > 0.9, 'across him');
  assert.ok(saw.overhead.high > 2.6 && saw.overhead.low < 0.5, `from ${saw.overhead.high.toFixed(2)} to ${saw.overhead.low.toFixed(2)} m`);
  assert.ok(saw.lunge.shield > saw.overhead.shield + 0.15, 'his shield goes first');
});

test('struck down he lets go of both, they lie on the floor, and the light goes out of him', () => {
  const m = boss('chase');
  dies(m, 3, () => {});
  const p = m.model.parts;
  assert.ok(bright(m.model.fire) < 0.05, 'out');
  assert.ok(box(p.body).max.y < 1.2, 'he is down');
  assert.ok(way(p.shield, 0, 0, 1).y > 0.98 && box(p.shield).max.y < 0.7, 'his shield is flat, with its boss up');
  assert.ok(low(m, p.shield) > -0.12 && low(m, p.hand) > -0.08, `not in the floor: ${low(m, p.shield).toFixed(2)}, ${low(m, p.hand).toFixed(2)}`);
});
