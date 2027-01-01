import assert from 'node:assert/strict';
import { test } from 'node:test';
import { GRAND_BOSSES, GRAND_KITS } from '../src/data/grandBosses.js';
import { BOLETE_KIND, DONE } from '../src/entities/grand/bolete.js';
import { BOLETE_U as U, POST } from '../src/entities/grand/boleteForm.js';
import { MONSTER_BUILDERS } from '../src/entities/monsters.js';
import { bossBody, box, bright, meshes } from './support/bossBody.js';

/** Grandfather Bolete's body (src/entities/grand/boleteForm.js) and how he goes about it (src/entities/grand/bolete.js). */
const TYPE = 'bolete';
const S = GRAND_BOSSES[TYPE].scale;
const { skills: SK, lines, spots } = GRAND_KITS[TYPE].kit;
const { boss, run, attack, habit, dies, at, low } = bossBody(TYPE, SK, U, BOLETE_KIND);
const parts = (m) => m.model.parts;
/** How far `o` is from the nearest place on the haft of what he holds by it. */
const offHaft = (m, o, pole) => { const v = at(m, o).sub(at(m, pole)), d = at(m, pole, 0, 1, 0).sub(at(m, pole)).normalize(); return v.addScaledVector(d, -v.dot(d)).length(); };

test('he is the biggest of them: a thatched cap, a face under it, a beard to his belt, and four lanterns', () => {
  const { root, parts: p } = MONSTER_BUILDERS[TYPE]();
  root.updateMatrixWorld(true);
  for (const o of meshes(root)) assert.ok(!o.geometry.attributes.position.array.some(Number.isNaN), 'whole');
  const all = box(root), cap = box(p.head);
  assert.ok(all.max.y > 2.1 && cap.max.x - cap.min.x > 1.3, 'as broad as a haystack');
  assert.ok(p.lamps.length === 4 && p.lamps.every((o) => box(o).max.y < cap.max.y));
  assert.ok(box(p.beard).min.y < box(p.body.children[0]).max.y - 0.3);
});

test('whatever he does his feet are on the floor, nothing of his is in it, and he has hold of the post', () => {
  const worst = { body: [9], feet: [9], post: [9], lamps: [9], right: [0], left: [0] };
  let frame = 0;
  const see = (m, what) => {
    if (frame++ % 4) return;
    const p = parts(m);
    const least = (k, v, by = 1) => { if (v * by < worst[k][0] * by) worst[k] = [v, what]; };
    least('feet', Math.min(low(m, p.footL), low(m, p.footR)));
    least('post', low(m, p.pole));
    least('body', Math.min(low(m, p.body.children[0]), low(m, p.hip.children.find((o) => o.isMesh) || p.footL)));
    least('lamps', Math.min(...p.lamps.map((o) => low(m, o))));
    least('right', offHaft(m, p.handR, p.pole), -1);
    if (m.fighting.sp.two > 0.99) least('left', offHaft(m, p.handL, p.pole), -1);
  };
  for (const speed of [0, 1.4, 3]) for (const state of ['idle', 'chase']) run(boss(state), 2, { speed, seen: (m) => see(m, `${state} at ${speed}`) });
  for (const name in SK) attack(name, (m, s) => see(m, `${name} at ${s.toFixed(2)}`));
  for (let n = 0; n < 3; n++) habit(boss('idle'), n, (m, u) => see(m, `habit ${n} at ${u.toFixed(2)}`));
  assert.ok(worst.body[0] > -0.1, `his belly: ${worst.body}`);
  assert.ok(worst.feet[0] > -0.14, `his feet: ${worst.feet}`);
  assert.ok(worst.post[0] > -0.06, `the post: ${worst.post}`);
  assert.ok(worst.lamps[0] > 0.2, `his lanterns: ${worst.lamps}`);
  assert.ok(worst.right[0] < 0.1 * S, `his right hand: ${worst.right}`);
  assert.ok(worst.left[0] < 0.1 * S, `and his left: ${worst.left}`);
});

test('each of the five does what the marks say it will', () => {
  const saw = {};
  const shown = (m) => [...(m.stage?.things || [])].filter(([, t]) => t.o.visible).map(([, t]) => t.o.position.clone());
  for (const name in SK) attack(name, (m, s) => { const p = parts(m); (saw[name] ||= []).push({ s, post: at(m, p.pole, 0, POST.top - 4, 0), low: low(m, p.pole), hand: at(m, p.openL, 0, -4, 0), bell: p.bell.visible && at(m, p.bell), stage: shown(m) }); });
  const when = (name, a, b) => saw[name].filter((o) => o.s >= a && o.s <= b);
  const G = when('gatepost', 0.02, 0.2)[0];
  assert.ok(when('gatepost', -0.2, -0.12)[0].post.y > 2.6, 'up');
  assert.ok(G.low < 0.1 && Math.hypot(G.post.x, G.post.z - SK.gatepost.off) < SK.gatepost.r, `down where the mark is: ${G.post.z.toFixed(1)}`);
  const [a, b] = [when('hedgelayer', -0.2, -0.14)[0], when('hedgelayer', 0.05, 0.2)[0]].map(({ post }) => Math.atan2(post.x, post.z));
  assert.ok(Math.abs(a - b) > 2.4, `right round: ${a.toFixed(2)} to ${b.toFixed(2)}`);
  assert.ok(when('roothold', 0.05, 0.5).every((o) => o.hand.y < 0.4) && when('roothold', -0.4, -0.3)[0].hand.y > 2, 'his hand, up, and on the floor');
  const R = when('roothold', 0.3, 0.33)[0].stage;
  for (const yaw of lines('roothold', 0)) assert.ok(R.filter((v) => Math.abs(v.x * Math.cos(yaw) - v.z * Math.sin(yaw)) < SK.roothold.w / 2 && v.x * Math.sin(yaw) + v.z * Math.cos(yaw) > 0).length >= 5, 'down every line');
  const T = when('sporetithe', 0.1, 0.13)[0].stage;
  assert.ok(spots('sporetithe', 0, 0, 0).every((q) => T.some((v) => Math.hypot(v.x - q.x, v.z - q.z) < 0.1)), 'a sack on every mark');
  const rung = when('lastorders', -0.3, -0.1)[0].bell, called = when('lastorders', 0.02, 0.1)[0].bell;
  assert.ok(rung.y > 2.2 && called.z > rung.z + 0.3 && !when('lastorders', 1.3, 1.5)[0].bell, `up with it, down with it, and on his belt again: ${rung.toArray()} ; ${called.toArray()}`);
});

test('struck down he sits, and his lanterns go out, and then the window, and things grow on him', () => {
  const m = boss('chase');
  run(m, 0.5);
  const tall = at(m, parts(m).head).y;
  const first = [];
  dies(m, DONE.gone - 0.2, (_, u) => { m.model.wicks.forEach((w, i) => { if (bright(w) < 0.12) first[i] ??= u; }); if (bright(m.model.fire) < 0.12) first[4] ??= u; });
  assert.ok(first.length === 5 && first.every((u, i) => !i || u > first[i - 1]), `one after another: ${first}`);
  const p = parts(m);
  assert.ok(at(m, p.head).y < tall - 0.3 && p.round.every((o) => o.visible));
  for (const o of [p.pole, p.footL, p.footR, p.body]) assert.ok(low(m, o) > -0.2, `${o.name}: ${low(m, o).toFixed(2)}`);
});
