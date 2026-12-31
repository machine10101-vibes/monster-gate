import assert from 'node:assert/strict';
import { test } from 'node:test';
import { GRAND_KITS } from '../src/data/grandBosses.js';
import { DONE, HARRAT_KIND, KNOCKS } from '../src/entities/grand/harrat.js';
import { HARRAT_U as U, MAUL } from '../src/entities/grand/harratForm.js';
import { JOINT_TYPES } from '../src/entities/limbJoints.js';
import { MONSTER_BUILDERS } from '../src/entities/monsters.js';
import { V, bossBody, box, way } from './support/bossBody.js';

/** Harrat, the Wellbreaker's body (src/entities/grand/harratForm.js) and how he goes about it (src/entities/grand/harrat.js). */
const TYPE = 'wellbreaker';
const { skills: SK } = GRAND_KITS[TYPE].kit;
const { boss, run, attack, habit, dies, at, low } = bossBody(TYPE, SK, U, HARRAT_KIND);
const parts = (m) => m.model.parts;
const stone = (m) => at(m, parts(m).pole, 0, MAUL.stone, 0);
/** How far a fist is off the beam, in units. */
const onBeam = (m, k) => { const q = parts(m).pole.worldToLocal(parts(m)[`hand${k}`].getWorldPosition(V())).divideScalar(U); return Math.hypot(q.x, q.z); };
/** All that he can be about but dying. */
function always(see) {
  for (const [speed, spin] of [[0, 0], [1.2, 0], [3, 0], [0, 1.6]]) for (const state of ['idle', 'chase']) run(boss(state), 2, { speed, spin, seen: (m, t) => t > 0.3 && see(m, `${state} at ${speed}, ${spin}: ${t.toFixed(2)}`) });
  for (const name in SK) attack(name, (m, s) => see(m, `${name} at ${s.toFixed(2)}`, name, s), { lunge: SK[name].lunge || 0 });
  for (let n = 0; n < 3; n++) habit(boss('idle'), n, (m, u) => see(m, `habit ${n} at ${u.toFixed(2)}`));
}

test('he is as wide as a door, with a bucket on his shoulder, and his maul is a well-stone that stands beside him', () => {
  const { root, parts: p } = MONSTER_BUILDERS[TYPE]();
  root.updateMatrixWorld(true);
  assert.ok(!JOINT_TYPES.includes(TYPE), 'he has his own limbs');
  for (const k of ['pole', 'stone', 'bucket', 'trowel', 'bob', 'jaw', 'skirts']) assert.ok(p[k], k);
  const s = box(p.stone);
  assert.ok(s.max.y - s.min.y > 0.85 && s.min.y < 0.2, `it is ${(s.max.y - s.min.y).toFixed(2)} m across, and on the floor`);
  assert.ok(box(p.bucket).min.x < -0.6 && box(p.bucket).min.y > 1.1, 'the bucket is on his left shoulder');
});

test('his right hand is on it whatever he does, and his left one whenever it is to be; and only a blow puts it into the floor', () => {
  const worst = { R: [0], L: [0], floor: [9], feet: [9] };
  always((m, what, name) => {
    const { two } = m.fighting.sp;
    const r = onBeam(m, 'R');
    if (r > worst.R[0]) worst.R = [r, what];
    const l = onBeam(m, 'L');
    if (two > 0.99 && name !== 'cavein' && l > worst.L[0]) worst.L = [l, what];
    if (name !== 'wellfall' && name !== 'faultlines') { const y = low(m, parts(m).pole); if (y < worst.floor[0]) worst.floor = [y, what]; }
    const f = Math.min(low(m, parts(m).footL), low(m, parts(m).footR));
    if (f < worst.feet[0]) worst.feet = [f, what];
  });
  assert.ok(worst.R[0] < 2, `his right one is ${worst.R} units from it`);
  assert.ok(worst.L[0] < 2.4, `his left one is ${worst.L} units from it`);
  assert.ok(worst.floor[0] > -0.1, `in the floor: ${worst.floor}`);
  assert.ok(worst.feet[0] > -0.16, `his feet: ${worst.feet}`);
});

test('it goes up behind his head and comes down where it was marked', () => {
  let [top, hit] = [0, null];
  attack('wellfall', (m, s) => { if (s < -0.1) top = Math.max(top, stone(m).y); if (s > 0.05 && !hit) hit = stone(m); });
  assert.ok(top > 5, `up to ${top.toFixed(1)} m`);
  assert.ok(Math.hypot(hit.x, hit.z - SK.wellfall.off) < 1 && hit.y < 1.2, `down at ${hit.toArray().map((v) => v.toFixed(1))}`);
});

test('it goes twice round him, the first time on the floor; and it never goes further than it strikes', () => {
  let [sum, last, far, lowest, high] = [0, null, 0, 9, 0];
  attack('wellswing', (m, s) => {
    const v = stone(m);
    const a = Math.atan2(v.x, v.z);
    if (last != null && s < 0.6 && s > -0.8) sum += Math.atan2(Math.sin(a - last), Math.cos(a - last));
    last = a;
    if (s < -0.4 && s > -0.7) lowest = Math.min(lowest, low(m, parts(m).stone));
    if (s > 0 && s < 0.3) { far = Math.max(far, Math.hypot(v.x, v.z) + MAUL.r * U * m.baseScale); high = Math.max(high, v.y); }
  });
  assert.ok(sum < -11, `${(sum / 6.28).toFixed(1)} times round`);
  assert.ok(lowest < 0.15 && high > 1.6, `along the floor, ${lowest.toFixed(2)}, and up at ${high.toFixed(1)}`);
  assert.ok(far < SK.wellswing.r + 1.25, `${far.toFixed(1)} m out`);
});

test('he rams it into the roof, and what comes down is on the marks as it lands; and then it is gone', () => {
  let [up, there, after] = [0, null, 9];
  const things = (m) => [...(m.stage?.things || [])].filter(([k, t]) => k.startsWith('wall') && t.o.visible).map(([, t]) => t.o.position.clone().sub(m.obj.position));
  attack('cavein', (m, s) => { if (s < -0.2) up = Math.max(up, stone(m).y); if (s > 0.03 && !there) there = things(m); if (s > 1.4) after = things(m).length; });
  assert.ok(up > 5.8, `up to ${up.toFixed(1)} m`);
  GRAND_KITS[TYPE].kit.spots('cavein', 0, 0, 0).forEach((q, i) => assert.ok(Math.hypot(there[i].x - q.x, there[i].z - q.z) < 0.01 && there[i].y < 1.4));
  assert.equal(after, 0);
});

test('he runs at you with the bucket first; and drives it into the floor from off his feet', () => {
  let [first, air, sunk] = [9, 0, 9];
  attack('brickrush', (m, s) => { if (s > 0.02 && s < 0.4) first = Math.min(first, at(m, parts(m).bucket).z - at(m, parts(m).armR).z); }, { lunge: 9 });
  attack('faultlines', (m, s) => { if (s < 0) air = Math.max(air, Math.min(low(m, parts(m).footL), low(m, parts(m).footR))); if (s > 0) sunk = Math.min(sunk, low(m, parts(m).stone)); });
  assert.ok(first > 0.8, `the bucket is ${first.toFixed(1)} m before his other shoulder`);
  assert.ok(air > 0.4 && sunk < -0.2 && sunk > -0.8, `${air.toFixed(1)} m up, and ${sunk.toFixed(1)} in`);
});

test('left alone he wipes his head, looks through the hole of it, and knocks on the floor', () => {
  const knocks = KNOCKS.map(() => 0);
  let [head, eye] = [9, 9];
  habit(boss('idle'), 0, (m, u) => { if (u > 0.4 && u < 0.6) head = Math.min(head, at(m, parts(m).handL).distanceTo(at(m, parts(m).head, 0, 10, 0))); });
  habit(boss('idle'), 1, (m, u) => { if (u > 0.4 && u < 0.6) { const [e, h] = [at(m, parts(m).head, 0, 5, 4), stone(m)]; eye = Math.min(eye, Math.hypot(e.x - h.x, e.y - h.y)); } });
  habit(boss('idle'), 2, (m, u) => { KNOCKS.forEach((k, i) => { if (Math.abs(u - k + 0.03) < 0.03) knocks[i] = Math.max(knocks[i], low(m, parts(m).pole)); }); });
  assert.ok(head < 0.75, `his hand is ${head.toFixed(2)} m from the top of his head`);
  assert.ok(eye < 0.45, `the hole is ${eye.toFixed(2)} m from before his eyes`);
  assert.ok(Math.min(...knocks) > 0.3, `it is up by ${knocks.map((v) => v.toFixed(2))}`);
});

test('struck down he goes to his knees, and lies on his face; and the stone rolls off by itself, and lies down', () => {
  const m = run(boss('chase'), 1);
  let least = 9;
  const went = [];
  dies(m, DONE.gone - 0.05, (q, u) => { const t = q.stage?.things.get('stone')?.o; if (t?.visible) went.push([u, t.position.clone().sub(q.obj.position), t.rotation.z]); if (u > 0.5) least = Math.min(least, low(q, parts(q).body), low(q, parts(q).pole.children.find((o) => o.isMesh))); });
  assert.ok(way(parts(m).body, 0, 0, 1).y < -0.7, 'on his face');
  assert.ok(went.at(-1)[1].distanceTo(went[0][1]) > 1.8, 'it has gone some way');
  assert.ok(Math.abs(went.at(-1)[2] - Math.PI / 2) < 0.02 && went.at(-1)[1].y < 0.5, 'and lies flat');
  assert.ok(least > -0.22, `${least.toFixed(2)}`);
});
