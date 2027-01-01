import assert from 'node:assert/strict';
import { test } from 'node:test';
import { GRAND_BOSSES, GRAND_KITS } from '../src/data/grandBosses.js';
import { AMANITA_KIND, DONE, TOSS } from '../src/entities/grand/amanita.js';
import { AMANITA_U as U, KNIFE } from '../src/entities/grand/amanitaForm.js';
import { MONSTER_BUILDERS } from '../src/entities/monsters.js';
import { V, bossBody, box, bright, meshes } from './support/bossBody.js';

/** Amanita's body (src/entities/grand/amanitaForm.js) and how she goes about it (src/entities/grand/amanita.js). */
const TYPE = 'amanita';
const S = GRAND_BOSSES[TYPE].scale;
const { skills: SK } = GRAND_KITS[TYPE].kit;
const { boss, run, attack, habit, dies, at, low } = bossBody(TYPE, SK, U, AMANITA_KIND);
const parts = (m) => m.model.parts;
const knives = (m) => [parts(m).hand, parts(m).shield];

test('she is a toadstool first: a cap as wide as her gown, a veil over her face, and two knives for a cake', () => {
  const { root, parts: p } = MONSTER_BUILDERS[TYPE]();
  root.updateMatrixWorld(true);
  for (const o of meshes(root)) assert.ok(!o.geometry.attributes.position.array.some(Number.isNaN), 'whole');
  const wide = (o) => { const b = box(o); return b.max.x - b.min.x; };
  assert.ok(wide(p.head) > 0.9 && wide(p.head) > wide(p.body.children[0]) * 2, 'her cap');
  const face = p.head.localToWorld(V(0, 3 * U, 3 * U)), veil = box(p.veil);
  assert.ok(veil.min.y < face.y && veil.max.y > face.y && veil.max.z > face.z, 'it is over her face');
  assert.ok(box(p.ring).max.z > box(p.body.children[0]).max.z - 0.02, 'one can see the ring');
});

test('whatever she does her hem is on the floor and not in it, and she has hold of both knives', () => {
  const worst = { hem: [9], knife: [9], grip: [0], high: [9] };
  let frame = 0;
  const see = (m, what) => {
    if (frame++ % 4) return;
    const p = parts(m);
    const least = (k, v, by = 1) => { if (v * by < worst[k][0] * by) worst[k] = [v, what]; };
    least('hem', low(m, p.skirts));
    for (const [i, o] of knives(m).entries()) {
      least('knife', Math.min(at(m, o, 0, KNIFE.point, 0).y, at(m, o, 0, KNIFE.butt, 0).y));
      least('grip', at(m, o).distanceTo(at(m, [p.handR, p.handL][i])), -1);
    }
    least('high', at(m, p.head).y);
  };
  for (const speed of [0, 1.6, 3.5]) for (const state of ['idle', 'chase']) run(boss(state), 2, { speed, seen: (m) => see(m, `${state} at ${speed}`) });
  for (const name in SK) attack(name, (m, s) => see(m, `${name} at ${s.toFixed(2)}`), { lunge: SK[name].lunge });
  for (let n = 0; n < 3; n++) habit(boss('idle'), n, (m, u) => see(m, `habit ${n} at ${u.toFixed(2)}`));
  assert.ok(worst.hem[0] > -0.14, `her hem: ${worst.hem}`);
  assert.ok(worst.knife[0] > -0.02, `the points: ${worst.knife}`);
  assert.ok(worst.grip[0] < 0.06, `her hands: ${worst.grip}`);
  assert.ok(worst.high[0] > 1.6, `she does not sink: ${worst.high}`);
});

test('each of the five does what the marks say it will', () => {
  const saw = {};
  const shown = (m) => [...(m.stage?.things || [])].filter(([, t]) => t.o.visible).map(([k, t]) => [k, t.o.position.clone()]);
  for (const name in SK) attack(name, (m, s) => (saw[name] ||= []).push({ s, spin: m.bride.spin, z: m.z, tips: knives(m).map((o) => at(m, o, 0, KNIFE.point, 0)), head: at(m, parts(m).head), posy: parts(m).posy.visible, stage: shown(m) }), { lunge: SK[name].lunge });
  const when = (name, a, b) => saw[name].filter((o) => o.s >= a && o.s <= b);
  const turned = (name, a, b) => Math.max(...when(name, a, b).map((o) => o.spin)) - Math.min(...when(name, a, b).map((o) => o.spin));
  assert.ok(turned('pirouette', -0.1, 0.65) > 11, 'twice round');
  for (const o of when('pirouette', 0.05, 0.5)) for (const t of o.tips) assert.ok(Math.hypot(t.x, t.z) > 1.9 && Math.hypot(t.x, t.z) < SK.pirouette.r, `out at ${o.s.toFixed(2)}`);
  const gap = (o) => o.tips[0].distanceTo(o.tips[1]);
  assert.ok(gap(when('veilcut', -0.15, -0.1)[0]) < 1.6 && gap(when('veilcut', 0.1, 0.2)[0]) > 3.4, 'crossed, and apart');
  assert.ok(when('fairyring', -0.3, -0.15)[0].head.y - when('fairyring', 0.1, 0.3)[0].head.y > 0.8, 'up, and down in a curtsy');
  for (const [k, v] of when('fairyring', 0.3, 0.34)[0].stage) { const r = Math.hypot(v.x, v.z); assert.ok(r > SK.fairyring.r0 && r < SK.fairyring.r, `${k} is where it is not safe`); }
  assert.ok(turned('bridalwaltz', 0, 0.63) > 11 && when('bridalwaltz', 0.6, 0.66)[0].z > SK.bridalwaltz.lunge * 0.9, 'round and round, and down the hall');
  assert.ok(Math.cos(when('bouquet', TOSS.goes - 0.1, TOSS.goes)[0].spin) < -0.9, 'she has her back to them');
  assert.ok(when('bouquet', -0.9, -0.4).every((o) => o.posy) && !when('bouquet', -0.2, 0)[0].posy, 'and it has left her hand');
  const spots = GRAND_KITS[TYPE].kit.spots('bouquet', 0, 0, 0), down = when('bouquet', 0.1, 0.14)[0].stage.map(([, v]) => v);
  assert.ok(spots.every((q) => down.some((v) => Math.hypot(v.x - q.x, v.z - q.z) < 0.1)), 'a piece of it on every mark');
});

test('struck down she lets go of them, and goes down into her gown until there is only the cap of her', () => {
  const m = boss('chase');
  const tall = at(m, parts(m).head).y;
  dies(m, DONE.gone - 0.2, () => {});
  const p = parts(m);
  assert.ok(at(m, p.head).y < tall * 0.45, 'down');
  for (const o of [...knives(m), p.ring]) { const y = low(m, o); assert.ok(y > -0.06 * S && y < 0.12, `it lies on the floor (${y.toFixed(2)})`); }
  assert.ok(low(m, p.skirts) > -0.1 && p.round.every((o) => o.visible) && bright(m.model.fire) < 0.1);
});
