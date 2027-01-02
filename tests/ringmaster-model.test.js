import assert from 'node:assert/strict';
import test from 'node:test';
import { GRAND_KITS } from '../src/data/grandBosses.js';
import { BRIM, DONE, RING_KIND } from '../src/entities/grand/ringmaster.js';
import { CANE, HAT, RING_U as U, WHIP } from '../src/entities/grand/ringmasterForm.js';
import { runs } from '../src/entities/grand/specials/ringmaster.js';
import { MONSTER_BUILDERS } from '../src/entities/monsters.js';
import { V, bossBody, box, meshes } from './support/bossBody.js';

/** Mister Midnight's body (src/entities/grand/ringmasterForm.js) and how he goes about it (src/entities/grand/ringmaster.js). */
const TYPE = 'ringmaster';
const { skills } = GRAND_KITS[TYPE].kit;
const { boss, run, attack, habit, dies, at, low } = bossBody(TYPE, skills, U, RING_KIND);

test('a third of him is hat; and the mask, the hat and the man under them are three things', () => {
  const { root, parts: p } = MONSTER_BUILDERS[TYPE]();
  root.updateMatrixWorld(true);
  for (const o of meshes(root)) assert.ok(!o.geometry.attributes.position.array.some(Number.isNaN), 'whole');
  const [hat, all] = [box(p.hat), box(root)];
  assert.ok(hat.max.y - hat.min.y > all.max.y * 0.26, 'a tall hat');
  assert.equal(p.mask.parent, p.head);
  assert.equal(p.hat.parent, p.head);
});

test('whatever he does the cane and the whip are in his fists, and out of the floor; and his boots are on it', () => {
  const worst = {};
  const least = (k, v, what) => { if (!(v >= (worst[k]?.[0] ?? 99))) worst[k] = [v, what]; };
  const look = (what) => (m, s) => {
    const p = m.model.parts;
    least('cane held', -p.handR.worldToLocal(p.hand.getWorldPosition(V())).length() / U, `${what} ${s}`);
    least('whip held', -p.handL.worldToLocal(p.shield.getWorldPosition(V())).length() / U, `${what} ${s}`);
    least('cane', at(m, p.hand, 0, CANE.tip, 0).y, `${what} ${s}`);
    least('moon', at(m, p.hand, 0, CANE.top, 0).y, `${what} ${s}`);
    least('whip', at(m, p.shield, 0, WHIP.top, 0).y, `${what} ${s}`);
    least('lash', Math.min(...p.lash.map((o) => at(m, o).y)), `${what} ${s}`);
    least('boots', Math.min(low(m, p.footL), low(m, p.footR)), `${what} ${s}`);
    least('tails', low(m, p.skirts), `${what} ${s}`);
  };
  for (const name of Object.keys(skills)) attack(name, look(name));
  for (let n = 0; n < RING_KIND.habits.length; n++) habit(boss('idle'), n, look(`habit ${n}`));
  run(boss('wander'), 3, { speed: 1.2, seen: look('walk') });
  run(boss('chase'), 3, { speed: 3.2, seen: look('run') });
  for (const [k, v] of Object.entries({ 'cane held': -2.6, 'whip held': -0.8, cane: -0.12, moon: 0, whip: -0.05, lash: -0.05, boots: -0.14, tails: -0.05 })) assert.ok(worst[k][0] > v, `${k}: ${worst[k]}`);
});

test('the moon lands where it is marked; and the whip is at the end of the lane when it cracks, and no further', () => {
  let near = 99;
  attack('caneflourish', (m, s) => { if (s > 0 && s < 0.2) near = Math.min(near, Math.hypot(at(m, m.model.parts.hand, 0, CANE.moon, 0).z - skills.caneflourish.off)); });
  assert.ok(near < skills.caneflourish.r, `${near} m off`);
  let [far, wide] = [0, 0];
  attack('whipcrack', (m, s) => { const q = at(m, m.model.parts.lash.at(-1), 0, -WHIP.link, 0); if (s > 0 && s < 0.2) { far = Math.max(far, q.z); wide = Math.max(wide, Math.abs(q.x)); } });
  assert.ok(far > skills.whipcrack.l - 3 && far <= skills.whipcrack.l + 0.2, `it is ${far} m out`);
  assert.ok(wide < skills.whipcrack.w / 2, `${wide} m to the side`);
});

test('his hat comes off to you, in his hand, and goes on again', () => {
  const on = V(...HAT.at).multiplyScalar(U);
  let [off, held] = [0, 0];
  const m = attack('hattrick', (o, s) => {
    const { hat, handL } = o.model.parts;
    off = Math.max(off, hat.position.distanceTo(on) / U);
    if (s > -0.5 && s < 0.5) held = Math.max(held, hat.localToWorld(V(...BRIM).multiplyScalar(U)).distanceTo(handL.getWorldPosition(V())) / U / o.obj.scale.x);
  });
  assert.ok(off > 12, `${off} units off his head`);
  assert.ok(held < 1.6, `by the brim: ${held}`);
  assert.ok(m.model.parts.hat.position.distanceTo(on) < 0.01 * U + 1e-6, 'and back');
});

test('the tigers are at each hoop as it says', () => { assert.ok(runs(1.65) < 6 && runs(1.98) <= 16); });

test('at the end the hat, the mask, the cane and the whip are on the floor, and he is sitting there', () => {
  const m = boss('chase');
  run(m, 1);
  dies(m, DONE.sits[1] + 0.4, () => {});
  const p = m.model.parts;
  for (const k of ['hat', 'mask', 'hand', 'shield']) { const b = low(m, p[k]); assert.ok(b > -0.14 && b < 0.3, `${k} at ${b}`); assert.equal(p[k].parent, m.obj, k); }
  assert.ok(at(m, p.hip).y < 0.9, `he sits: ${at(m, p.hip).y}`);
  assert.ok(box(m.model.root).min.y > -0.2, 'and not in the floor');
});
