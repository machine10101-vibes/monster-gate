import assert from 'node:assert/strict';
import { test } from 'node:test';
import { GRAND_KITS } from '../src/data/grandBosses.js';
import { DONE, QUEEN_KIND } from '../src/entities/grand/paperqueen.js';
import { QUEEN_U as U, ROD } from '../src/entities/grand/paperqueenForm.js';
import { MONSTER_BUILDERS } from '../src/entities/monsters.js';
import { bossBody, box, meshes, way } from './support/bossBody.js';

/** Vellora's body (src/entities/grand/paperqueenForm.js) and how she goes about it (src/entities/grand/paperqueen.js). */
const TYPE = 'paperqueen';
const SK = GRAND_KITS[TYPE].kit.skills;
const { boss, run, attack, habit, dies, at, low } = bossBody(TYPE, SK, U, QUEEN_KIND);
const parts = (m) => m.model.parts;
const top = (m) => at(m, parts(m).hand, 0, ROD.top, 0);

/** How light what she has on is, before and behind: the half of `o` on that side of her. */
function light(root, o, side) {
  let [sum, n] = [0, 0];
  for (const mesh of meshes(o)) {
    const { position: P, color: C } = mesh.geometry.attributes;
    for (let i = 0; i < P.count; i++) if (P.getZ(i) * side > 0.12) { sum += C.getY(i); n++; }
  }
  return sum / n;
}

test('she is white from before and black from behind, with a castle on her head', () => {
  const { root, parts: p } = MONSTER_BUILDERS[TYPE]();
  root.updateMatrixWorld(true);
  for (const k of ['hand', 'crown', 'skirts']) assert.ok(p[k], k);
  for (const o of meshes(root)) assert.ok(!o.geometry.attributes.position.array.some(Number.isNaN), 'whole');
  assert.ok(light(root, p.skirts, 1) > 4 * light(root, p.skirts, -1), `${light(root, p.skirts, 1).toFixed(3)} and ${light(root, p.skirts, -1).toFixed(3)}`);
  assert.ok(box(p.crown).max.y > 2, 'and it is the top of her');
});

test('she has hold of her sceptre whatever she does, and neither it nor her hem goes into the floor', () => {
  const worst = { rod: [9], hem: [9] };
  const least = (k, v, what) => { if (v < worst[k][0]) worst[k] = [v, what]; };
  const see = (m, what) => {
    const p = parts(m);
    assert.ok(p.hand.position.distanceTo(p.handR.position) < 0.2 || Math.hypot(p.hand.position.x, p.hand.position.z) < 0.3, what);
    least('rod', low(m, p.hand), what);
    least('hem', low(m, p.skirts), what);
  };
  for (const [speed, spin] of [[0, 0], [1.4, 0], [3.6, 0], [0, 1.6]]) for (const state of ['idle', 'chase']) run(boss(state), 1.6, { speed, spin, seen: (m) => see(m, `${state} at ${speed}, ${spin}`) });
  for (const name in SK) attack(name, (m, s) => see(m, `${name} at ${s.toFixed(2)}`), { lunge: SK[name].lunge || 0 });
  for (let n = 0; n < QUEEN_KIND.habits.length; n++) habit(boss('idle'), n, (m, u) => see(m, `habit ${n} at ${u.toFixed(2)}`));
  assert.ok(worst.rod[0] > -0.2, `the sceptre: ${worst.rod}`);
  assert.ok(worst.hem[0] > -0.2, `her hem: ${worst.hem}`);
});

test('each of the five is the move of a piece', () => {
  const saw = {};
  for (const name in SK) attack(name, (m, s) => (saw[name] ||= []).push({ s, top: top(m), hem: low(m, parts(m).skirts), face: way(parts(m).hip, 0, 0, 1), up: way(parts(m).body, 0, 1, 0).y, hand: at(m, parts(m).handL) }), { lunge: SK[name].lunge || 0 });
  const when = (name, a, b) => saw[name].filter((o) => o.s >= a && o.s <= b);
  assert.ok(Math.max(...when('sceptre', -0.5, -0.1).map((o) => o.top.y)) > 4.5 && when('sceptre', 0.03, 0.2).some((o) => o.top.z > 2 && o.top.y < 1.6), 'up, and down before her');
  assert.ok(when('rookslide', -0.3, 0.5).every((o) => o.up > 0.82 && o.face.z > 0.95), 'the rook: upright, and straight on');
  assert.ok(when('bishopcut', -0.5, 0.6).some((o) => o.face.z < -0.95) && when('bishopcut', -0.5, 0.6).some((o) => o.face.z > 0.95), 'the bishop: and the other side of her');
  assert.ok(Math.max(...when('knightfork', -0.3, 0).map((o) => o.hem)) > 0.8 && when('knightfork', 0.05, 0.3).every((o) => o.hem < 0.3), 'the knight: off the floor, and on it');
  assert.ok(when('pawnstorm', -0.6, -0.2).every((o) => o.top.y > 4.5), 'her pawns: up with it');
});

test('left alone she turns the other queen to you, and back; and puts her crown straight', () => {
  const faces = [];
  habit(boss('idle'), 1, (m, u) => faces.push([u, way(parts(m).hip, 0, 0, 1).z]));
  assert.ok(faces.some(([u, z]) => u > 0.4 && u < 0.7 && z < -0.9) && faces.at(-1)[1] > 0.9);
  let near = 9;
  habit(boss('idle'), 2, (m, u) => { if (u > 0.3 && u < 0.6) near = Math.min(near, at(m, parts(m).handL).distanceTo(at(m, parts(m).crown)) / U / m.baseScale); });
  assert.ok(near < 9, `${near.toFixed(1)} units from it`);
});

test('struck down she is laid on the board, and the crown is off', () => {
  const m = boss('chase');
  dies(m, DONE.gone - 0.4, () => {});
  const p = parts(m);
  assert.ok(Math.abs(way(p.hip, 0, 1, 0).y) < 0.2, 'she is down');
  assert.ok(at(m, p.crown).distanceTo(at(m, p.head)) > 0.8 && low(m, p.crown) > -0.12, 'and it is not on her');
});
