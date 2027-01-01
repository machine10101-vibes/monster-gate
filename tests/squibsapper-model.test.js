import assert from 'node:assert/strict';
import { test } from 'node:test';
import { KNOCKS, SAPPER_KIND } from '../src/entities/grand/mobs/squibsapper.js';
import { CHARGE, PICK, SAP_U as U } from '../src/entities/grand/sapperForm.js';
import { MONSTER_BUILDERS } from '../src/entities/monsters.js';
import { strokesOf } from '../src/entities/serverAnim.js';
import { box, bright, meshes } from './support/bossBody.js';
import { mobBody } from './support/mobBody.js';

/** The Squibworks Sapper's body (src/entities/grand/sapperForm.js) and how he goes about it (src/entities/grand/mobs/squibsapper.js). */
const TYPE = 'squibsapper';
const { boss, blow, always, habit, dies, at, low } = mobBody(TYPE, U, SAPPER_KIND);
const point = (m) => at(m, m.model.parts.hand, 0, PICK.at, PICK.point);
const lit = (m) => at(m, m.model.parts.shield, ...CHARGE.lit);

test('he is a goblin and not a small orc: a head as broad as he is, and an ear out of either side of it', () => {
  const { root, parts: p } = MONSTER_BUILDERS[TYPE]();
  root.updateMatrixWorld(true);
  for (const k of ['hand', 'shield', 'fizz', 'jaw', 'earL', 'earR', 'skirts']) assert.ok(p[k], k);
  for (const o of meshes(root)) assert.ok(!o.geometry.attributes.position.array.some(Number.isNaN), 'whole');
  const all = box(root);
  const ears = box(p.earL).union(box(p.earR));
  assert.ok(all.max.y < 1.6, 'no higher than your chest');
  assert.ok(ears.max.x - ears.min.x > 0.85 && p.hip.position.y < all.max.y * 0.45, 'all ears, on short legs');
});

test('whatever he does he has hold of both, his feet are on the floor, and what is lit is nowhere near his face', () => {
  const worst = { pick: [9], charge: [9], feet: [9], lit: [9], face: [9] };
  const least = (k, v, what) => { if (v < worst[k][0]) worst[k] = [v, what]; };
  always((m, what, name, s, n) => {
    const p = m.model.parts;
    assert.ok(p.hand.position.distanceTo(p.handR.position) < 0.12 && p.shield.position.distanceTo(p.handL.position) < 0.12, what);
    least('pick', Math.min(point(m).y, at(m, p.hand, 0, PICK.butt, 0).y, at(m, p.hand, 0, PICK.top, 0).y), what);
    least('charge', Math.min(lit(m).y, at(m, p.shield, 0, CHARGE.butt, 0).y), what);
    least('feet', Math.min(low(m, p.footL), low(m, p.footR)), what);
    if (n !== 0) least('lit', lit(m).distanceTo(at(m, p.head, 0, 4, 0)) / U / m.baseScale, what);
    for (const y of [5, 8, 11]) least('face', at(m, p.hand, 0, y, 0).distanceTo(at(m, p.head, 0, 4, 1)) / U / m.baseScale - 5, what);
  });
  assert.ok(worst.pick[0] > -0.12, `the pick: ${worst.pick}`);
  assert.ok(worst.charge[0] > 0.05, `the charge: ${worst.charge}`);
  assert.ok(worst.feet[0] > -0.14, `his feet: ${worst.feet}`);
  assert.ok(worst.lit[0] > 8, `the lit end: ${worst.lit}`);
  assert.ok(worst.face[0] > -0.8, `his face: ${worst.face}`);
});

test('three blows: across, the lit end in your face, and down off the floor with the point', () => {
  assert.equal(strokesOf(TYPE), 3);
  const saw = {};
  for (const name of SAPPER_KIND.plain) blow(name, (m, s) => {
    const o = (saw[name] ||= { high: 0, ahead: 0, lit: 0, x: [], up: 0 });
    if (s < -0.15) { o.high = Math.max(o.high, point(m).y); o.up = Math.max(o.up, low(m, m.model.parts.footL)); }
    if (s > -0.05 && s < 0.12) { o.ahead = Math.max(o.ahead, point(m).z); o.lit = Math.max(o.lit, lit(m).z); o.x.push(point(m).x); o.low = point(m).y; }
  });
  assert.ok(saw.side.ahead > 0.9 && Math.max(...saw.side.x) - Math.min(...saw.side.x) > 0.8, `across him, ${saw.side.ahead.toFixed(2)} m out`);
  assert.ok(saw.lunge.lit > 1.2, `the charge is ${saw.lunge.lit.toFixed(2)} m before him`);
  assert.ok(saw.overhead.up > 0.25 && saw.overhead.high > 1.9 && saw.overhead.low < 0.35 && saw.overhead.ahead > 0.9, `${Object.values(saw.overhead)}`);
});

test('he knocks on his bowl, and it is the bowl he hits', () => {
  let near = 9;
  habit(boss('idle'), 1, (m, u) => { if (u > KNOCKS[0] - 0.02 && u < KNOCKS[1] + 0.03) near = Math.min(near, at(m, m.model.parts.hand, 0, 10.4, 0).distanceTo(at(m, m.model.parts.head, 0, 9.5, -0.7)) / U / m.baseScale); });
  assert.ok(near > 4.4 && near < 8, `the pick is ${near.toFixed(1)} units from the middle of it`);
});

test('struck down he lets go of both, they lie on the floor, and the fuse goes out', () => {
  const m = boss('chase');
  dies(m, 2.6, () => {});
  const p = m.model.parts;
  assert.ok(!p.fizz.visible && bright(m.model.fire) < 0.3 && box(p.body).max.y < 1);
  assert.ok(box(p.shield).max.y < 0.35 && low(m, p.shield) > -0.12 && low(m, p.hand) > -0.1, `${low(m, p.shield)}, ${low(m, p.hand)}`);
});
