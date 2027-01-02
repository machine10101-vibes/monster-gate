import assert from 'node:assert/strict';
import { test } from 'node:test';
import { JOUSTSNAIL_KIND } from '../src/entities/grand/mobs/joustsnail.js';
import { SNAIL, SNAIL_U as U } from '../src/entities/grand/joustsnailForm.js';
import { MONSTER_BUILDERS } from '../src/entities/monsters.js';
import { strokesOf } from '../src/entities/serverAnim.js';
import { box, meshes } from './support/bossBody.js';
import { mobBody } from './support/mobBody.js';

/** The Jousting Snail's body (src/entities/grand/joustsnailForm.js) and how it goes about it (src/entities/grand/mobs/joustsnail.js). */
const TYPE = 'joustsnail';
const { boss, run, blow, always, habit, dies, at, low } = mobBody(TYPE, U, JOUSTSNAIL_KIND);
const point = (m) => at(m, m.model.parts.lance, 0, SNAIL.point, 0);
const butt = (m) => at(m, m.model.parts.lance, 0, SNAIL.butt, 0);
const eye = (m, i) => at(m, m.model.parts.horns[i].b, ...SNAIL.eye);

test('it is a snail: an eye at the top of either horn, a shell behind, longer than it is high, and nothing under it but itself', () => {
  const { root, parts: p } = MONSTER_BUILDERS[TYPE]();
  root.updateMatrixWorld(true);
  for (const k of ['hind', 'tail', 'fore', 'neck', 'head', 'plate', 'plume', 'lance', 'shell']) assert.ok(meshes(p[k]).length, k);
  for (const o of meshes(root)) assert.ok(!o.geometry.attributes.position.array.some(Number.isNaN), 'whole');
  const all = box(root);
  assert.ok(all.max.z - all.min.z > (all.max.y - all.min.y) * 1.4);
  assert.ok(box(p.horns[0].b).max.y > box(p.shell).max.y && box(p.shell).max.z < box(p.head).max.z && !p.legL);
});

test('whatever it does it lies on the floor, no lower, and the lance is at its cheek and off the ground', () => {
  const worst = { floor: [9], up: [-9], lance: [9], cheek: [-9] };
  always((m, what) => {
    const p = m.model.parts;
    const [hind, l] = [low(m, p.hind), Math.min(point(m).y, butt(m).y)];
    if (Math.min(hind, low(m, p.fore)) < worst.floor[0]) worst.floor = [Math.min(hind, low(m, p.fore)), what];
    if (hind > worst.up[0] && p.hind.children[0].visible) worst.up = [hind, what];
    if (l < worst.lance[0]) worst.lance = [l, what];
    const off = at(m, p.lance).distanceTo(at(m, p.head, 5.9, 0, 0.8)) / U / m.baseScale;
    if (off > worst.cheek[0]) worst.cheek = [off, what];
  });
  assert.ok(worst.floor[0] > -0.16, `in the floor: ${worst.floor}`);
  assert.ok(worst.up[0] < 0.1, `off the floor: ${worst.up}`);
  assert.ok(worst.lance[0] > 0.02, `the lance: ${worst.lance}`);
  assert.ok(worst.cheek[0] < 8, `the lance is ${worst.cheek}`);
});

test('three blows: up on the back of itself and down, across, and a good deal longer than it was', () => {
  assert.equal(strokesOf(TYPE), 3);
  const saw = {};
  for (const name of JOUSTSNAIL_KIND.plain) blow(name, (m, s) => {
    const o = (saw[name] ||= { high: 0, breast: 0, ahead: 0, back: 9, x: [] });
    if (s < 0) { o.high = Math.max(o.high, point(m).y); o.breast = Math.max(o.breast, at(m, m.model.parts.fore, 0, 0, 10).y); o.back = Math.min(o.back, point(m).z); }
    if (s > -0.05 && s < 0.14) { o.ahead = Math.max(o.ahead, point(m).z); o.x.push(point(m).x); o.low = point(m).y; }
  });
  assert.ok(saw.overhead.breast > 0.8 && saw.overhead.high > 3.4 && saw.overhead.low < 0.9 && saw.overhead.ahead > 2.4, JSON.stringify(saw.overhead));
  assert.ok(Math.max(...saw.side.x) > 0.8 && Math.min(...saw.side.x) < -1.2, JSON.stringify(saw.side.x));
  assert.ok(saw.lunge.ahead - saw.lunge.back > 1.4 && saw.lunge.ahead < 5, JSON.stringify(saw.lunge));
});

test('it goes in, and the one eye comes out to see; and it shuts them both when it is hurt', () => {
  const seen = [];
  habit(boss('idle'), 2, (m, u) => seen.push([u, eye(m, 0).y, eye(m, 1).y]));
  const when = (u) => seen.find((s) => s[0] >= u);
  assert.ok(when(0.45)[1] > when(0.3)[1] + 0.3 && when(0.45)[1] > when(0.45)[2] + 0.3, `${when(0.3)} then ${when(0.45)}`);
  const m = run(boss('chase'), 0.6);
  const out = eye(m, 0).y;
  m.applyServerAnimState('stagger');
  run(m, 0.3);
  assert.ok(eye(m, 0).y < out - 0.4);
});

test('struck down it goes in for good, and its lance, its face plate and its shell lie on the floor; and then the flag', () => {
  const m = boss('chase');
  const flag = [];
  dies(m, 3, (q, u) => { flag.push([u, q.model.parts.flag.visible]); assert.ok(low(q, q.model.parts.shell) > -0.16, `${low(q, q.model.parts.shell)} at ${u}`); });
  const p = m.model.parts;
  assert.ok(!p.fore.visible && !p.hind.visible && flag.filter(([, v]) => v)[0][0] > 1.4);
  for (const k of ['lance', 'plate', 'shell']) assert.ok(low(m, p[k]) > -0.12 && low(m, p[k]) < 0.14, `${k}: ${low(m, p[k])}`);
});
