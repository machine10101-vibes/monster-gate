import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FEL_BOLT } from '../src/data/orcWarband.js';
import { THROWERS } from '../src/entities/blow.js';
import { SKALD_KIND } from '../src/entities/grand/mobs/rimesinger.js';
import { HARP, SKALD_U as U } from '../src/entities/grand/skaldForm.js';
import { MONSTER_BUILDERS } from '../src/entities/monsters.js';
import { buildProjectileMesh } from '../src/systems/skillfx.js';
import { box, bright, meshes, way } from './support/bossBody.js';
import { mobBody } from './support/mobBody.js';

/** The Rimewake Skald's body (src/entities/grand/skaldForm.js) and how he goes about it (src/entities/grand/mobs/rimesinger.js). */
const TYPE = 'rimesinger';
const { boss, run, blow, always, habit, dies, at, low } = mobBody(TYPE, U, SKALD_KIND);
const parts = (m) => m.model.parts;

test('he is a long thin man in a pointed hood, with a harp, and all of him is there', () => {
  const { root, parts: p } = MONSTER_BUILDERS[TYPE]();
  root.updateMatrixWorld(true);
  for (const k of ['shield', 'strings', 'shard', 'gun', 'jaw', 'cloak', 'sleeveL', 'sleeveR', 'skirts']) assert.ok(p[k], k);
  for (const o of meshes(root)) assert.ok(!o.geometry.attributes.position.array.some(Number.isNaN), 'whole');
  const all = box(p.head).union(box(p.body));
  assert.ok(all.max.y > 2.2 && box(p.body).max.x - box(p.body).min.x < 1.1, 'long, and thin');
  assert.ok(!p.shard.visible, 'there is nothing before it yet');
  assert.ok(THROWERS.has(TYPE));
});

test('left alone he plays it: his fingers are on the strings, and go over them; and he stops, to listen', () => {
  const [ys, off] = [[], []];
  const see = (m) => { const q = parts(m).shield.worldToLocal(at(m, parts(m).handR, 0, -3, 0).add(m.obj.position)).divideScalar(U); ys.push(q.y); off.push(Math.hypot(Math.max(0, Math.abs(q.x - HARP.x) - 3), q.z - 2.6)); };
  const m = run(boss('idle'), 1.5);
  run(m, 5, { seen: see });
  assert.ok(Math.max(...off) < 3, `his fingers are ${Math.max(...off).toFixed(1)} units off them`);
  assert.ok(Math.max(...ys) - Math.min(...ys) > 3, 'they go up and down it');
  habit(boss('idle'), 0, (o, u) => { if (u > 0.4 && u < 0.6) assert.ok(bright(o.model.fire) < 0.5, 'hushed'); });
});

test('his harp is in his fist and off the floor, and his feet are on it, whatever he does', () => {
  const worst = { harp: [9], feet: [9], face: [9] };
  const least = (k, v, what) => { if (v < worst[k][0]) worst[k] = [v, what]; };
  always((m, what) => {
    const p = parts(m);
    assert.ok(p.shield.position.distanceTo(p.handL.position) < 0.12, what);
    least('harp', at(m, p.shield, HARP.x, -16, 0).y, what);
    least('feet', Math.min(low(m, p.footL), low(m, p.footR)), what);
    for (const y of [-8, 0, 8, 12]) least('face', at(m, p.shield, HARP.x, y, 0).distanceTo(at(m, p.head, 0, 4, 1)) / U / m.baseScale - 5, what);
  });
  assert.ok(worst.harp[0] > 0.05, `the harp: ${worst.harp}`);
  assert.ok(worst.feet[0] > -0.14, `his feet: ${worst.feet}`);
  assert.ok(worst.face[0] > -1.6, `his face: ${worst.face}`);
});

test('two verses, and off each comes a shard that was there before him; it goes as World 1 waits for it', () => {
  for (const name of SKALD_KIND.shots) {
    const sent = [];
    let seen = 0;
    let sung = 0;
    blow(name, (m, s) => {
      m.game.spawnProjectile = (o) => { sent.push({ ...o, from: at(m, parts(m).gun) }); };
      if (s < -0.1 && parts(m).shard.visible) { seen = Math.max(seen, parts(m).shard.scale.x); assert.ok(box(parts(m).shard).min.y - m.obj.position.y > 0.5); }
      if (s < 0) { sung = Math.max(sung, parts(m).jaw.rotation.x); m.serverAim = [0, 1, FEL_BOLT.reach]; }
      if (s > 0.1) assert.ok(!parts(m).shard.visible, 'gone');
    });
    assert.ok(seen > 0.8, `${name}: it is ${seen.toFixed(2)} grown`);
    if (name === 'keens') assert.ok(sung > 0.4, 'he sings it');
    assert.equal(sent.length, 1);
    assert.equal(sent[0].kind, 'rimeshard');
    assert.ok(Math.abs(sent[0].y - sent[0].from.y) < 0.4 && sent[0].z > 0.3, 'from where it was');
  }
  const flying = buildProjectileMesh({ kind: 'rimeshard', vx: 0, vy: 0, vz: 12 });
  flying.updateMatrixWorld(true);
  const long = box(flying).getSize(flying.position.clone());
  assert.ok(long.z > 0.4, 'and it is there in the air');
});

test('struck down he lets go of the harp, it lies on the floor with its strings up, and there is no light in either', () => {
  const m = boss('chase');
  dies(m, 3, () => {});
  const p = parts(m);
  assert.ok(bright(m.model.fire) < 0.05 && !p.shard.visible);
  assert.ok(box(p.body).max.y < 1.4, 'he is down');
  assert.ok(way(p.shield, 0, 0, 1).y > 0.98 && low(m, p.shield) > -0.1 && low(m, p.shield) < 0.1, `flat, ${low(m, p.shield).toFixed(2)} m up`);
});
