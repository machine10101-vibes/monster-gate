import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CLOWN_U as U, HOOP, MALLET } from '../src/entities/grand/malletclownForm.js';
import { CLOWN_KIND } from '../src/entities/grand/mobs/malletclown.js';
import { MONSTER_BUILDERS } from '../src/entities/monsters.js';
import { strokesOf } from '../src/entities/serverAnim.js';
import { V, box, meshes, way } from './support/bossBody.js';
import { mobBody } from './support/mobBody.js';

/** The Midnight Clown's body (src/entities/grand/malletclownForm.js) and how he goes about it (src/entities/grand/mobs/malletclown.js). */
const TYPE = 'malletclown';
const { boss, blow, always, habit, dies, at, low } = mobBody(TYPE, U, CLOWN_KIND);
const parts = (m) => m.model.parts;
const head = (m) => at(m, parts(m).hand, 0, MALLET.at, 0);
/** How far his other hand is off the haft, in units. */
const off = (m) => { const q = parts(m).hand.worldToLocal(parts(m).handL.getWorldPosition(V())).divideScalar(U); return Math.hypot(q.x, q.z); };

test('he is a clown: trousers on a hoop a good deal wider than he is, braces to hold them up, and a mallet with a head like a keg', () => {
  const { root, parts: p } = MONSTER_BUILDERS[TYPE]();
  root.updateMatrixWorld(true);
  assert.ok(p.braces && p.hand);
  for (const o of meshes(root)) assert.ok(!o.geometry.attributes.position.array.some(Number.isNaN), 'whole');
  assert.ok(HOOP.r > 8 && MALLET.half * 2 > 12 && MALLET.r > 4);
  assert.equal(strokesOf(TYPE), 3);
});

test('whatever he does he has hold of it, and neither it nor his shoes go into the floor', () => {
  const worst = { mallet: [9], feet: [9], butt: [9], face: [99] };
  const least = (k, v, what) => { if (v < worst[k][0]) worst[k] = [v, what]; };
  always((m, what) => {
    const p = parts(m);
    assert.ok(p.hand.position.distanceTo(p.handR.position) < 0.12, what);
    least('mallet', box(p.hand).min.y - m.obj.position.y, what);
    least('butt', at(m, p.hand, 0, MALLET.butt, 0).y, what);
    least('feet', Math.min(low(m, p.footL), low(m, p.footR)), what);
    least('face', head(m).distanceTo(at(m, p.head, 0, 4, 1)) / U / m.baseScale, what);
  });
  assert.ok(worst.mallet[0] > -0.14, `the mallet: ${worst.mallet}`);
  assert.ok(worst.butt[0] > -0.05, `the end of it: ${worst.butt}`);
  assert.ok(worst.feet[0] > -0.14, `his shoes: ${worst.feet}`);
  assert.ok(worst.face[0] > 9, `his face: ${worst.face}`);
});

test('three blows: round, with the end of it, and down off the floor with both hands', () => {
  const saw = {};
  for (const name of CLOWN_KIND.plain) blow(name, (m, s) => {
    const o = (saw[name] ||= { high: 0, ahead: 0, low: 9, x: [], up: 0, both: 0, still: [] });
    const h = head(m);
    if (s > -0.5 && s < -0.42) o.still.push(h);
    if (s < -0.12) { o.high = Math.max(o.high, h.y); o.up = Math.max(o.up, low(m, parts(m).footL)); }
    if (s > -0.04 && s < 0.14) { o.ahead = Math.max(o.ahead, h.z); o.low = Math.min(o.low, h.y); o.x.push(h.x); }
    if (s > 0 && s < 0.14) o.both = Math.max(o.both, off(m));
  });
  const { side, lunge, overhead } = saw;
  assert.ok(side.ahead > 1 && Math.max(...side.x) - Math.min(...side.x) > 1, `round, ${side.ahead.toFixed(2)} out`);
  assert.ok(lunge.ahead > 1.4 && Math.max(...lunge.x) - Math.min(...lunge.x) < 0.9, `straight, ${lunge.ahead.toFixed(2)} out`);
  assert.ok(overhead.up > 0.3 && overhead.high > 2.6 && overhead.low < 0.75 && overhead.ahead > 1, `down from ${overhead.high.toFixed(2)} to ${overhead.low.toFixed(2)}, ${overhead.ahead.toFixed(2)} out`);
  for (const k in saw) assert.ok(saw[k].both < 3.2, `${k}: his other hand is ${saw[k].both.toFixed(1)} off it`);
});

test('left alone he tries his nose, and leans on it standing on its head', () => {
  let near = 9;
  let stood = 0;
  habit(boss('idle'), 0, (m) => { near = Math.min(near, at(m, parts(m).handL).distanceTo(at(m, parts(m).head, 0, 4, 6)) / U / m.baseScale); });
  habit(boss('idle'), 2, (m, u) => { if (u > 0.3 && u < 0.8) stood = Math.min(stood, way(parts(m).hand, 0, 1, 0).y); });
  assert.ok(near < 4, `his hand is ${near.toFixed(1)} units from it`);
  assert.ok(stood < -0.85, `${stood}`);
});

test('struck down he lies on his back, and it lies beside him', () => {
  const m = boss('chase');
  dies(m, 2.6, () => {});
  const p = parts(m);
  assert.ok(box(p.body).max.y < 1.3 && way(p.body, 0, 0, 1).y > 0.5, `${box(p.body).max.y}`);
  assert.ok(box(p.hand).max.y < 0.7 && low(m, p.hand) > -0.12, `${low(m, p.hand)}`);
});
