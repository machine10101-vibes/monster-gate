import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FEL_BOLT } from '../src/data/orcWarband.js';
import { CROOK, GLOW_U as U, LAMPS } from '../src/entities/grand/glowgillForm.js';
import { FACE, GLOW_KIND } from '../src/entities/grand/mobs/glowgill.js';
import { MONSTER_BUILDERS } from '../src/entities/monsters.js';
import { buildProjectileMesh } from '../src/systems/skillfx.js';
import { box, bright, meshes, way } from './support/bossBody.js';
import { mobBody } from './support/mobBody.js';

/** The Glowgill Lampbearer's body (src/entities/grand/glowgillForm.js) and how he goes about it (src/entities/grand/mobs/glowgill.js). */
const TYPE = 'glowgill';
const { boss, blow, always, dies, at, low } = mobBody(TYPE, U, GLOW_KIND);

test('he is thin and tall under a bell, with a lamp on a crook, and lit by nobody but himself', () => {
  const { root, parts: p, fire } = MONSTER_BUILDERS[TYPE]();
  root.updateMatrixWorld(true);
  for (const o of meshes(root)) assert.ok(!o.geometry.attributes.position.array.some(Number.isNaN), 'whole');
  const [head, body] = [box(p.head), box(p.body)];
  assert.ok(head.max.y > 1.75 && body.max.x - body.min.x < 1.1, `${head.max.y}`);
  assert.ok(head.max.x - head.min.x > 0.55, 'the bell');
  assert.ok(MONSTER_BUILDERS[TYPE]().fire !== fire, 'each has his own light');
});

test('whatever he does the crook is in his fist, out of the floor and off his cap, and the lamp hangs from it', () => {
  const worst = {};
  const least = (k, v, what) => { if (!(v >= (worst[k]?.[0] ?? 99))) worst[k] = [v, what]; };
  always((m, what, name) => {
    const p = m.model.parts;
    least('held', -p.hand.position.distanceTo(p.handR.position), what);
    least('crook', Math.min(at(m, p.hand, 0, CROOK.butt, 0).y, at(m, p.hand, 0, CROOK.top, 0).y), what);
    least('lamp', low(m, p.lamp), what);
    least('feet', Math.min(low(m, p.footL), low(m, p.footR)), what);
    for (const y of [6, 12, 18, 24]) least('cap', at(m, p.hand, 0, y, 0).distanceTo(at(m, p.head, 0, 8, 0)) / U / m.baseScale - 7, what);
    if (!name) least('hangs', way(p.lamp, 0, 1, 0).y, what);
  });
  for (const [k, v] of Object.entries({ held: -0.1, crook: -0.1, lamp: 0.3, feet: -0.14, cap: 0, hangs: 0.5 })) assert.ok(worst[k][0] > v, `${k}: ${worst[k]}`);
});

test('two ways with the light: shaken out of the lamp, or taken out of it by hand; and it goes from where it was', () => {
  for (const name of GLOW_KIND.shots) {
    const sent = [];
    let seen = 0;
    let near = 9;
    blow(name, (m, s) => {
      const p = m.model.parts;
      m.game.spawnProjectile = (o) => { sent.push({ ...o, from: at(m, p.gun) }); };
      if (s < -0.1 && p.ball.visible) seen = Math.max(seen, p.ball.scale.x);
      if (s < -0.3) near = Math.min(near, at(m, p.handL, 0, -6, 0).distanceTo(at(m, p.lamp, 0, LAMPS.light, 0)));
      if (s < 0) m.serverAim = [0, 1, FEL_BOLT.reach];
      if (s > 0.1) assert.ok(!p.ball.visible, 'gone');
    });
    assert.ok(seen > 0.8, `${name}: it is ${seen.toFixed(2)} grown`);
    if (name === 'hands') assert.ok(near < 0.3, `his fingers are in the lamp: ${near.toFixed(2)} m`);
    assert.equal(sent.length, 1);
    assert.equal(sent[0].kind, 'sporeball');
    assert.ok(Math.abs(sent[0].y - sent[0].from.y) < 0.5 && sent[0].z > 0.3, 'from where it was');
  }
  const flying = buildProjectileMesh({ kind: 'sporeball', vx: 0, vy: 0, vz: 12 });
  flying.updateMatrixWorld(true);
  assert.ok(box(flying).getSize(flying.position.clone()).z > 0.3, 'and it is there in the air');
});

test('he holds the lamp up to see who you are; and struck down the light goes out of both, and they lie on the floor', () => {
  const high = [9, 0];
  always((m, what, name, u, n) => { if (n !== 2) return; const y = at(m, m.model.parts.lamp).y; if (u < 0.05) high[0] = y; if (u > FACE.up[1] && u < FACE.sinks[0]) high[1] = Math.max(high[1], y); });
  assert.ok(high[1] > high[0] + 0.25, `from ${high[0]} to ${high[1]}`);
  const m = boss('chase');
  dies(m, 3, () => {});
  const p = m.model.parts;
  assert.ok(bright(m.model.fire) < 0.05 && !p.ball.visible, 'out');
  assert.ok(box(p.body).max.y < 1.2, `down: ${box(p.body).max.y}`);
  for (const k of ['lamp', 'hand']) assert.ok(low(m, p[k]) > -0.12 && box(p[k]).max.y < 0.7, `${k}: ${low(m, p[k])}, ${box(p[k]).max.y}`);
});
