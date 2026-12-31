import assert from 'node:assert/strict';
import { test } from 'node:test';
import { GRAND_KITS } from '../src/data/grandBosses.js';
import { DONE, LOOSE, POPS, URNBACK_KIND } from '../src/entities/grand/urnback.js';
import { URNBACK as V, URNBACK_U as U, URNS } from '../src/entities/grand/urnbackForm.js';
import { JOINT_TYPES } from '../src/entities/limbJoints.js';
import { MONSTER_BUILDERS } from '../src/entities/monsters.js';
import { V as vec, bossBody, box, bright } from './support/bossBody.js';

/** Old Urnback's body (src/entities/grand/urnbackForm.js) and how he goes about it (src/entities/grand/urnback.js). */
const TYPE = 'urnback';
const { kit } = GRAND_KITS[TYPE];
const SK = kit.skills;
const { boss, run, attack, habit, dies, at, low } = bossBody(TYPE, SK, U, URNBACK_KIND);
const parts = (m) => m.model.parts;
const beak = (m) => at(m, parts(m).head, 0, 0, 11);
/** Everything that is his own, but for the weed that hangs from him. */
const lowest = (m) => Math.min(low(m, parts(m).head), ...m.model.walk.legs.map((L) => low(m, L.foot)));

test('he is a tortoise that has been built on: seven urns round a well with water in it, a spout over his head, and four feet', () => {
  const { root, parts: p } = MONSTER_BUILDERS[TYPE]();
  root.updateMatrixWorld(true);
  assert.ok(!JOINT_TYPES.includes(TYPE), 'he has his own limbs');
  assert.equal(p.urns.length, URNS);
  assert.equal(p.legs.length, 4);
  assert.ok(box(root).max.y > 2.4, 'there is a house on him');
  const [spout, head] = [p.spout, p.head].map((o) => o.getWorldPosition(vec()));
  assert.ok(spout.y > head.y + 0.5);
});

test('his neck is always all of a piece, from the hole in his shell to the back of his head; and he is on the floor and not in it', () => {
  let [gap, under] = [[0], [9]];
  const see = (m, what) => {
    const p = parts(m);
    const line = [at(m, p.body, ...V.neck.map((v, i) => v - V.body[i])), ...p.folds.map((f) => at(m, f)), at(m, p.head)];
    for (let i = 1; i < line.length; i++) { const d = line[i].distanceTo(line[i - 1]) / U / m.baseScale; if (d > gap[0]) gap = [d, what]; }
    const y = lowest(m);
    if (y < under[0]) under = [y, what];
  };
  for (const [speed, spin] of [[0, 0], [0.9, 0], [2.2, 0], [0, 1.2]]) run(boss('chase'), 3, { speed, spin, seen: (m, t) => t > 0.3 && see(m, `${speed}, ${spin}`) });
  for (const name in SK) attack(name, (m, s) => see(m, `${name} at ${s.toFixed(2)}`));
  for (let n = 0; n < 3; n++) habit(boss('idle'), n, (m, u) => see(m, `habit ${n} at ${u.toFixed(2)}`));
  assert.ok(gap[0] < 5.6, `one fold is ${gap[0].toFixed(1)} units from the next: ${gap[1]}`);
  assert.ok(under[0] > -0.24, `in the floor: ${under}`);
});

test('his head goes right in, and then it is where it was marked', () => {
  let [back, out] = [99, 0];
  attack('snapjaw', (m, s) => { const { z } = beak(m); if (s < -0.1) back = Math.min(back, z); if (Math.abs(s) < 0.08) out = Math.max(out, z); });
  assert.ok(back < 2.9, `drawn in to ${back.toFixed(1)}`);
  assert.ok(out > SK.snapjaw.off - 0.5 && out < SK.snapjaw.off + SK.snapjaw.r, `out to ${out.toFixed(1)}`);
});

test('he goes round on his belly with nothing out, and stays inside what he strikes', () => {
  let [far, out, turned, last] = [0, 0, 0, null];
  attack('shellspin', (m, s) => {
    const { body, head } = parts(m);
    const v = at(m, body);
    if (s > 0 && s < 0.5) { far = Math.max(far, Math.hypot(v.x, v.z) + 27 * U * m.baseScale); out = Math.max(out, head.position.z / U); }
    if (last != null) turned += Math.abs(body.rotation.y - last);
    last = body.rotation.y;
  });
  assert.ok(far > 3 && far < SK.shellspin.r + 0.5, `${far.toFixed(1)} m out`);
  assert.ok(out < 21, 'his head is in');
  assert.ok(turned > 30, `${(turned / 6.28).toFixed(1)} times round`);
});

test('the spout is over the line when it goes; and he gets up on his hind legs and comes down', () => {
  let [aim, up, down] = [null, 0, 9];
  attack('sluicejet', (m, s) => { if (s > 0.1 && !aim) { const a = at(m, parts(m).spout, ...V.mouth); aim = [a.x, a.z, at(m, parts(m).spout, 0, V.mouth[1], V.mouth[2] + 10).y - a.y]; } });
  attack('aftershock', (m, s) => { if (s < 0) up = Math.max(up, Math.min(low(m, m.model.walk.legs[0].foot), low(m, m.model.walk.legs[1].foot))); else down = Math.min(down, parts(m).body.position.y / U); });
  assert.ok(Math.abs(aim[0]) < 0.4 && aim[1] > 1.5 && aim[2] < 0, `${aim.map((v) => v.toFixed(2))}`);
  assert.ok(up > 0.6, `his forefeet are ${up.toFixed(1)} m up`);
  assert.ok(down < 8.4, 'and he is on his belly');
});

test('seven urns go up, each comes down on its own mark, and he has them again by the end', () => {
  const seen = new Map();
  let bare = 7;
  const m = attack('urnburst', (q, s) => {
    for (const [k, t] of q.stage?.things || []) if (t.o.visible && k.startsWith('urn')) seen.set(k, t.o.position.clone());
    if (s > 0 && s < 0.5) bare = Math.min(bare, parts(q).urns.filter((g) => g.visible).length);
  });
  assert.equal(POPS.length, URNS);
  assert.equal(seen.size, URNS);
  kit.spots('urnburst', 0, 0, 0).forEach((c, i) => { const v = seen.get(`urn${i}`); assert.ok(Math.hypot(v.x - c.x, v.z - c.z) < 0.5 && v.y < 1, `${i}: ${v.toArray().map((n) => n.toFixed(1))}`); });
  assert.equal(bare, 0);
  assert.ok(parts(m).urns.every((g) => g.visible));
});

test('left alone he puts his mouth under the spout; looks round at himself; and goes in to sleep', () => {
  let [drinks, turned, asleep] = [9, 0, 99];
  habit(boss('idle'), 0, (m) => { const [a, b] = [at(m, parts(m).head, 0, 0, 7), at(m, parts(m).spout, ...V.mouth)]; if (a.y < b.y) drinks = Math.min(drinks, Math.hypot(a.x - b.x, a.z - b.z)); });
  habit(boss('idle'), 1, (m) => { turned = Math.max(turned, Math.abs(parts(m).head.rotation.y)); });
  habit(boss('idle'), 2, (m) => { asleep = Math.min(asleep, beak(m).z); });
  assert.ok(drinks < 0.4, `${drinks.toFixed(2)} m from under it`);
  assert.ok(turned > 1.3);
  assert.ok(asleep < 3.2, `${asleep.toFixed(1)}`);
});

test('struck down he lies on his belly with his chin on the floor, two urns roll off him, and the well goes dry', () => {
  const m = run(boss('chase'), 1);
  let least = 9;
  dies(m, DONE.gone - 0.05, (q) => { least = Math.min(least, lowest(q), ...LOOSE.map((i) => low(q, parts(q).urns[i]))); });
  const p = parts(m);
  assert.ok(at(m, p.head).y < 0.7 && p.body.position.y / U < 8, 'he is down');
  for (const i of LOOSE) { const v = at(m, p.urns[i]); assert.ok(v.y < 0.7 && Math.hypot(v.x, v.z) > 2.6, `urn ${i} at ${v.toArray().map((n) => n.toFixed(1))}`); }
  assert.ok(bright(p.tide) < 0.3 && bright(p.eyes) < 0.2);
  assert.ok(least > -0.26, `${least.toFixed(2)}`);
});
