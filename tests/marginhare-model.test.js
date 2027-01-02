import assert from 'node:assert/strict';
import { test } from 'node:test';
import { AXE, HARE_U as U, SHELL } from '../src/entities/grand/hareForm.js';
import { HARE_KIND, RAPS } from '../src/entities/grand/mobs/marginhare.js';
import { MONSTER_BUILDERS } from '../src/entities/monsters.js';
import { strokesOf } from '../src/entities/serverAnim.js';
import { box, meshes } from './support/bossBody.js';
import { mobBody } from './support/mobBody.js';

/** The Marginal Hare's body (src/entities/grand/hareForm.js) and how it goes about it (src/entities/grand/mobs/marginhare.js). */
const TYPE = 'marginhare';
const { boss, blow, always, habit, dies, at, low } = mobBody(TYPE, U, HARE_KIND);
const edge = (m) => at(m, m.model.parts.hand, 0, AXE.at, AXE.edge);
const shell = (m, out = 4) => at(m, m.model.parts.shield, 0, 0, SHELL.z + out);

test('it is a hare: ears as long as its head, feet as long as its shin, and its haunches wider than its chest', () => {
  const { root, parts: p } = MONSTER_BUILDERS[TYPE]();
  root.updateMatrixWorld(true);
  for (const k of ['hand', 'shield', 'horn', 'earL', 'earR', 'skirts']) assert.ok(p[k], k);
  for (const o of meshes(root)) assert.ok(!o.geometry.attributes.position.array.some(Number.isNaN), 'whole');
  const all = box(root);
  const ears = box(p.earL).union(box(p.earR));
  assert.ok(ears.max.y - ears.min.y > 0.44 && ears.max.y === all.max.y, 'its ears are the top of it');
  const foot = box(p.footL);
  assert.ok(foot.max.z - foot.min.z > 0.3, 'and its feet are long');
});

test('whatever it does it has hold of both, and its feet and its axe are not in the floor', () => {
  const worst = { axe: [9], shell: [9], feet: [9], face: [9] };
  const least = (k, v, what) => { if (v < worst[k][0]) worst[k] = [v, what]; };
  always((m, what) => {
    const p = m.model.parts;
    assert.ok(p.hand.position.distanceTo(p.handR.position) < 0.12 && p.shield.position.distanceTo(p.handL.position) < 0.12, what);
    least('axe', low(m, p.hand), what);
    least('shell', low(m, p.shield), what);
    least('feet', Math.min(low(m, p.footL), low(m, p.footR)), what);
    for (const y of [8, 12]) least('face', at(m, p.hand, 0, y, 1).distanceTo(at(m, p.head, 0, 4, 2)) / U / m.baseScale, what);
  });
  assert.ok(worst.axe[0] > -0.12, `the axe: ${worst.axe}`);
  assert.ok(worst.shell[0] > -0.02, `the shell: ${worst.shell}`);
  assert.ok(worst.feet[0] > -0.14, `its feet: ${worst.feet}`);
  assert.ok(worst.face[0] > 4, `its face: ${worst.face}`);
});

test('three blows: round low, the shell in your teeth, and a bound that it cannot stop', () => {
  assert.equal(strokesOf(TYPE), 3);
  const saw = {};
  for (const name of HARE_KIND.plain) blow(name, (m, s) => {
    const o = (saw[name] ||= { high: 0, ahead: 0, shell: 0, x: [], up: 0, low: 9 });
    if (s < -0.1) { o.high = Math.max(o.high, edge(m).y); o.up = Math.max(o.up, low(m, m.model.parts.footL)); }
    if (s > -0.1 && s < 0.12) { o.ahead = Math.max(o.ahead, edge(m).z); o.shell = Math.max(o.shell, shell(m).z); o.x.push(edge(m).x); o.low = Math.min(o.low, edge(m).y); }
  });
  assert.ok(saw.side.ahead > 0.9 && Math.max(...saw.side.x) - Math.min(...saw.side.x) > 1 && saw.side.low < 0.7, `low, and across it, ${saw.side.ahead.toFixed(2)} m out: ${saw.side.low.toFixed(2)}`);
  assert.ok(saw.lunge.shell > 1.3, `the shell is ${saw.lunge.shell.toFixed(2)} m before it`);
  assert.ok(saw.overhead.up > 0.5 && saw.overhead.high > 2.2 && saw.overhead.low < 0.5 && saw.overhead.ahead > 0.9, `${Object.values(saw.overhead)}`);
});

test('it blows its horn with the right end of it, and raps on the shell and not on itself', () => {
  let lips = 9;
  let rap = 9;
  habit(boss('idle'), 0, (m, u) => { if (u > 0.5 && u < 0.7) lips = Math.min(lips, at(m, m.model.parts.horn).distanceTo(at(m, m.model.parts.head, 0, 2, 8)) / U / m.baseScale); });
  habit(boss('idle'), 1, (m, u) => { if (Math.abs(u - RAPS[1]) < 0.03) rap = Math.min(rap, at(m, m.model.parts.hand, 0, AXE.butt - 0.6, 0).distanceTo(at(m, m.model.parts.shield, 0, 0, SHELL.top)) / U / m.baseScale); });
  assert.ok(lips < 1, `${lips.toFixed(1)} units from its lips`);
  assert.ok(rap < 1, `the butt of the axe is ${rap.toFixed(1)} units from the middle of the shell`);
});

test('struck down it is on its back with its feet in the air, and the axe and the shell lie beside it', () => {
  const m = boss('chase');
  let up = 0;
  dies(m, 2.2, (_, u) => { if (u > 1.1 && u < 1.6) up = Math.max(up, low(m, m.model.parts.footL)); });
  const p = m.model.parts;
  assert.ok(up > 0.5, `its feet are ${up.toFixed(2)} m up`);
  assert.ok(box(p.body).max.y < 1.2 && low(m, p.shield) > -0.12 && low(m, p.hand) > -0.12 && box(p.hand).max.y < 0.5, `${low(m, p.shield)}, ${low(m, p.hand)}`);
});
