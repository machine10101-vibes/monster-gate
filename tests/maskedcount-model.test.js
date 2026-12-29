import assert from 'node:assert/strict';
import { test } from 'node:test';
import { GRAND_KITS } from '../src/data/grandBosses.js';
import { DANCES, DONE, FLEXES, LATE, TRIES, VEY_KIND } from '../src/entities/grand/vey.js';
import { MASKS, RAPIER, REPLY, VEY_U as U } from '../src/entities/grand/veyForm.js';
import { JOINT_TYPES } from '../src/entities/limbJoints.js';
import { MONSTER_BUILDERS } from '../src/entities/monsters.js';
import { V, bossBody, box, bright, meshes, way } from './support/bossBody.js';

/** Count Lucent Vey's body (src/entities/grand/veyForm.js) and how he goes about it (src/entities/grand/vey.js). */
const TYPE = 'maskedcount';
const { kit: KIT } = GRAND_KITS[TYPE];
const SK = KIT.skills;
const { boss, run, attack, habit, dies, at, low } = bossBody(TYPE, SK, U, VEY_KIND);
const parts = (m) => m.model.parts;
const paces = [[0, 0], [1.6, 0], [4, 0], [0, 1.6]];
const flat = (v) => Math.hypot(v.x, v.z);
const point = (m) => at(m, parts(m).steel[2], 0, RAPIER.tip - RAPIER.bends[2], 0);
/** All that he can be about but dying: `see(m, what, attack, s)`. */
function always(see) {
  for (const [speed, spin] of paces) for (const state of ['idle', 'chase']) run(boss(state), 2.5, { speed, spin, seen: (m, t) => see(m, `${state} at ${speed}, ${spin}: ${t.toFixed(2)}`, null, t, state) });
  for (const name in SK) attack(name, (m, s) => see(m, `${name} at ${s.toFixed(2)}`, name, s, 'chase'));
  for (let n = 0; n < 4; n++) habit(boss('idle'), n, (m, u) => see(m, `habit ${n} at ${u.toFixed(2)}`, null, u, 'idle'));
}
/** Of what was seen of an attack, by the second, that which is nearest to `s`. */
const then = (p, s) => p[Object.keys(p).reduce((a, k) => (Math.abs(k - s) < Math.abs(a - s) ? k : a))];
/** What an attack has in the hall: its name, and where. */
const onStage = (o, x, y, z) => V(x, y, z).multiplyScalar(U).applyMatrix4(o.matrixWorld);
const things = (m, name) => [...(m.stage?.things || [])].filter(([k, t]) => k.startsWith(name) && t.o.visible).map(([, t]) => t.o);
/** Which of them is on his face, and how far that is from where a face goes, in metres. */
const onFace = (m) => { const p = parts(m); const a = at(m, p.head, 0, 4.1, 2.7); return p.masks.map((o, i) => [MASKS[i], at(m, o).distanceTo(a)]).filter(([, d]) => d < 0.12).map(([k]) => k); };

test('he is all leg, in a tail coat and half a cloak, and has seven faces, one of which he has on', () => {
  const model = MONSTER_BUILDERS[TYPE]();
  const { root, parts: p } = model;
  root.updateMatrixWorld(true);
  assert.ok(!JOINT_TYPES.includes(TYPE), 'he has his own limbs');
  assert.ok(meshes(root).length < 60, `${meshes(root).length} meshes`);
  for (const k of ['rapier', 'dagger', 'hat', 'plumes', 'queue', 'cloak', 'tailL', 'tailR', 'watch', 'partner']) assert.ok(p[k], k);
  assert.equal(p.masks.length, 7);
  assert.equal(p.steel.length, 3);
  const hip = p.hip.getWorldPosition(V()).y;
  const top = p.head.localToWorld(V(0, 8 * U, 0)).y;
  assert.ok(hip > 0.55 * top, `his hips are at ${hip.toFixed(2)} m, of ${top.toFixed(2)}`);
  const face = p.head.localToWorld(V(0, 4.1 * U, 2.7 * U));
  const far = p.masks.map((o) => o.position.distanceTo(face));
  assert.ok(far[0] < 0.02 && Math.min(...far.slice(1)) > 0.7, `his own is on it: ${far.map((v) => v.toFixed(2))}`);
  assert.ok(!p.watch.visible && !p.partner.visible);
  assert.ok(way(p.dagger, 0, 1, 0).y < -0.8 && box(p.dagger).min.y > 0.4, 'the Reply is at his hip');
  for (const o of meshes(root)) assert.ok(!o.geometry.attributes.position.array.some(Number.isNaN), 'whole');
});

test('the Compliment does not leave his right hand, nor the Reply his left one while there is somebody to use it on', () => {
  const worst = { R: [0], L: [0] };
  always((m, what, name, s, state) => {
    const p = parts(m);
    const off = (k, o) => { const d = o.worldToLocal(p[`hand${k}`].getWorldPosition(V())).divideScalar(U).length(); if (d > worst[k][0]) worst[k] = [d, what]; };
    off('R', p.rapier);
    if (state === 'chase' && (name || s > 0.6)) off('L', p.dagger);
  });
  assert.ok(worst.R[0] < 0.6, `his right one is ${worst.R} units from it`);
  assert.ok(worst.L[0] < 0.6, `his left one is ${worst.L} units from it`);
});

test('neither blade goes through him or his hat, nor into the floor', () => {
  const worst = {};
  const least = (k, v, what) => { if (!(v >= worst[k]?.[0])) worst[k] = [v, what]; };
  always((m, what, name, s, state) => {
    const p = parts(m);
    const pts = [];
    for (let y = 4; y < RAPIER.bends[0]; y += 2) pts.push(['Compliment', p.rapier.localToWorld(V(0, y * U, 0))]);
    p.steel.forEach((o, i) => { const long = (RAPIER.bends[i + 1] ?? RAPIER.tip) - RAPIER.bends[i]; for (let y = 0; y <= long; y += 2.4) pts.push(['Compliment', o.localToWorld(V(0, y * U, 0))]); });
    if (state === 'chase' && (name || s > 0.6)) for (let y = 4; y <= REPLY.tip; y += 2) pts.push(['Reply', p.dagger.localToWorld(V(0, y * U, 0))]);
    for (const [k, v] of pts) {
      const from = (g) => g.worldToLocal(v.clone()).divideScalar(U);
      const h = from(p.head);
      least(`${k} head`, Math.hypot(h.x / 4.2, (h.y - 5) / 6, h.z / 4.4), what);
      if (h.y > 6.6 && h.y < 10.4) least(`${k} hat`, Math.hypot(h.x / 6.2, h.z / 6.4), what);
      const q = from(p.body);
      if (q.y > -2 && q.y < 12) least(`${k} trunk`, Math.hypot(q.x / 4.8, q.z / 3.3), what);
      for (const c of ['L', 'R']) { const t = from(p[`leg${c}`]); if (t.y < 0 && t.y > -15) least(`${k} leg`, Math.hypot(t.x / 2.5, t.z / 2.6), what); }
      least(`${k} floor`, 1 + v.y - m.obj.position.y, what);
    }
  });
  for (const [k, [v, what]] of Object.entries(worst)) assert.ok(v > 1, `${k}: ${v.toFixed(2)}, ${what}`);
});

test('nothing else of him goes into the floor', () => {
  const worst = {};
  let i = 0;
  always((m, what) => {
    if (i++ % 7) return;
    const p = parts(m);
    for (const k of ['footL', 'footR', 'cloak', 'tailL', 'tailR', 'partner']) { if (!p[k].visible) continue; const v = low(m, p[k]); if (!(v >= worst[k]?.[0])) worst[k] = [v, what]; }
    p.masks.forEach((o, n) => { const v = low(m, o); if (!(v >= worst[MASKS[n]]?.[0])) worst[MASKS[n]] = [v, what]; });
  });
  for (const [k, [v, what]] of Object.entries(worst)) assert.ok(v > -0.13, `${k}: ${v.toFixed(3)} m, ${what}`);
});

test('left alone, the six others go round him in time; and when somebody comes they are behind him, all looking', () => {
  const m = run(boss('idle'), 1);
  const ways = () => parts(m).masks.slice(1).map((o) => { const a = at(m, o); return Math.atan2(a.x, a.z); });
  const a = ways();
  for (let i = 0; i < 6; i++) for (let j = 0; j < i; j++) assert.ok(Math.abs(Math.sin((a[i] - a[j]) / 2)) > 0.4, 'evenly');
  run(m, 0.5);
  for (const [i, b] of ways().entries()) { const d = Math.atan2(Math.sin(b - a[i]), Math.cos(b - a[i])); assert.ok(d > 0.12 && d < 0.5, `on by ${d.toFixed(2)}`); }
  assert.deepEqual(onFace(m), ['vey']);
  const n = run(boss('chase'), 1.5);
  for (const o of parts(n).masks.slice(1)) {
    const p = at(n, o);
    assert.ok(p.z < -0.3 && p.y > 1.7 && way(o, 0, 0, 1).z > 0.85, `behind him, and looking over his shoulder: ${p.toArray().map((v) => v.toFixed(1))}`);
  }
  // In a temper it is the red one.
  const r = run(boss('chase', { hp: 0.2 }), 2);
  assert.deepEqual(onFace(r), ['devil']);
});

test('he salutes, and cuts from his left to his right, up and down between them, and holds that; and five go out', () => {
  const p = {};
  const thrown = [];
  attack('flourish', (m, s) => {
    p[s.toFixed(2)] = point(m);
    for (const o of things(m, 'thrown')) { const q = o.position.clone().sub(m.obj.position); thrown.push(Math.min(...KIT.lines('flourish', 0).map((a) => Math.hypot(q.x - Math.sin(a) * flat(q), q.z - Math.cos(a) * flat(q))))); }
  });
  assert.ok(p['-0.40'].y > 4.6 && Math.abs(p['-0.40'].x) < 0.4, 'before his face');
  assert.ok(p['-0.08'].x < -2.2 && p['0.00'].x < -1.6 && p['0.22'].x > 1.8, `${p['0.00'].x.toFixed(1)} to ${p['0.22'].x.toFixed(1)}`);
  assert.ok(p['0.12'].z > 3, 'and by way of whoever is before him');
  assert.ok(p['0.50'].y > 4.4 && p['0.50'].x > 1.5, 'and is held there');
  assert.ok(thrown.length > 40 && Math.max(...thrown) < 0.01, 'down the five lines of it');
});

test('hand to his heart; back on his hind leg; and he is at the end of his arm, and it bends', () => {
  const p = {};
  attack('compliment', (m, s) => {
    const q = parts(m);
    p[s.toFixed(2)] = { tip: point(m), head: at(m, q.head), hand: at(m, q.handL).distanceTo(at(m, q.body, 2, 8, 4)), bent: q.steel.reduce((k, o) => k + o.rotation.x, 0), hip: at(m, q.hip).y, faces: q.masks.slice(1).map((o) => at(m, o)) };
  });
  assert.ok(p['-0.42'].hand < 0.6, `his hand is ${p['-0.42'].hand.toFixed(2)} m from his heart`);
  assert.ok(p['-0.08'].hip < p['-0.42'].hip - 0.25 && p['-0.08'].head.z < -0.1, 'he sits back');
  assert.ok(p['0.12'].tip.z > 4 && Math.abs(p['0.12'].tip.x) < 0.4 && p['0.12'].tip.y > 1.2 && p['0.12'].tip.y < 2.2, `${p['0.12'].tip.toArray().map((v) => v.toFixed(1))}`);
  assert.ok(p['0.12'].bent > 0.25 && Math.abs(p['-0.42'].bent) < 0.15, `it bends ${p['0.12'].bent.toFixed(2)}`);
  // Three to a side of the way he goes.
  const { faces } = p['-0.03'];
  assert.equal(faces.filter((v) => v.x > 1).length, 3);
  assert.equal(faces.filter((v) => v.x < -1).length, 3);
  assert.ok(Math.max(...faces.map((v) => v.z)) > 10);
});

test('he goes twice right round on the toes of one foot, with both blades out, and four couples round him, each with a face on', () => {
  let [sum, last, seen] = [0, null, 0];
  attack('waltz', (m, s) => {
    const p = parts(m);
    const a = m.model.root.rotation.y;
    if (last != null) sum += Math.atan2(Math.sin(a - last), Math.cos(a - last));
    last = a;
    if (s > 0.06 && s < 0.34) {
      assert.ok(low(m, p.footL) < 0.1 !== low(m, p.footR) < 0.1, 'on the one foot');
      const [r, l] = [at(m, p.rapier, 0, RAPIER.guard, 0), at(m, p.dagger, 0, 3, 0)];
      assert.ok(r.distanceTo(l) > 2.2 && way(p.rapier, 0, 1, 0).dot(way(p.dagger, 0, 1, 0)) < -0.8, 'both out');
    }
    if (s > -0.24 && s < 0.4) {
      const all = things(m, 'guest');
      assert.equal(all.length, 4);
      for (const o of all) assert.ok(Math.min(...p.masks.map((q) => q.getWorldPosition(V()).distanceTo(onStage(o, 0, 0, 2.7)))) < 0.12, `there is a face to it at ${s.toFixed(2)}`);
      seen++;
    }
  }, { lunge: SK.waltz.lunge });
  assert.ok(seen > 30);
  assert.ok(Math.abs(Math.abs(sum) - 4 * Math.PI) < 0.1, `${(sum / Math.PI / 2).toFixed(2)} times round`);
});

test('he covers his face, and is four others as well, each at its mark, and its blade does not go past the edge of it; and it is not his own face he has on', () => {
  const spots = KIT.spots('everymask', 0, 0, 0);
  const p = {};
  attack('everymask', (m, s) => {
    const q = parts(m);
    p[s.toFixed(2)] = { arm: at(m, q.handL).distanceTo(at(m, q.head, 0, 4, 5)), on: onFace(m), guests: things(m, 'guest').map((o) => o.position.clone()), points: things(m, 'drawn').map((o) => onStage(o, 0, RAPIER.tip, 0)), up: things(m, 'drawn').map((o) => way(o, 0, 1, 0).y) };
  });
  assert.ok(then(p, -0.45).arm < 0.62 && then(p, -0.45).on[0] === 'vey', `behind his sleeve: ${then(p, -0.45).arm.toFixed(2)} m`);
  assert.deepEqual(then(p, 0.1).on, ['tear']);
  assert.deepEqual(then(p, 1.6).on, ['vey']);
  const { guests, points } = then(p, 0.1);
  assert.equal(guests.length, 4);
  guests.forEach((g, i) => assert.ok(Math.hypot(g.x - spots[i].x, g.z - spots[i].z) < 1.1, 'at its mark'));
  points.forEach((g, i) => assert.ok(Math.hypot(g.x - spots[i].x, g.z - spots[i].z) < spots[i].r && g.y > 0.1, `its point is ${Math.hypot(g.x - spots[i].x, g.z - spots[i].z).toFixed(1)} m from the middle, ${g.y.toFixed(1)} m up`));
  assert.ok(Math.min(...then(p, -0.16).up) > 0.8, 'they had them up before');
  assert.equal(then(p, 0.9).guests.length, 0);
});

test('up, for the applause; and a bow with his arm out, and eight blades lie down with him, round whoever is near enough to be bowed to', () => {
  const p = {};
  const { r0, r } = SK.lastbow;
  attack('lastbow', (m, s) => {
    const q = parts(m);
    p[s.toFixed(2)] = { hands: [at(m, q.handL).y, at(m, q.handR).y], head: at(m, q.head), tip: point(m), blades: things(m, 'blade').map((o) => [flat(o.position), flat(onStage(o, 0, RAPIER.tip, 0)), way(o, 0, 1, 0).y, o.position.y]), faces: q.masks.slice(1).map((o) => [flat(at(m, o)), way(o, 0, 0, 1).y]) };
  });
  assert.ok(Math.min(...p['-0.50'].hands) > p['-0.50'].head.y + 0.4, 'both arms over him');
  assert.ok(p['0.50'].head.y < p['-0.50'].head.y - 0.6 && p['0.50'].head.z > 0.5, 'he bows');
  assert.ok(p['0.50'].tip.x > 3, 'and there is a blade at the end of his arm');
  assert.equal(p['0.10'].blades.length, 8);
  for (const [near, far, up, high] of p['0.10'].blades) assert.ok(near > r0 && far < r + 0.3 && far > r - 2 && Math.abs(up) < 0.1 && high < 1.2, `from ${near.toFixed(1)} to ${far.toFixed(1)}`);
  for (const [, , up] of p['-0.30'].blades) assert.ok(up < -0.95, 'they stood on their points');
  for (const [d, up] of p['0.40'].faces) assert.ok(Math.abs(d - r + 0.7) < 0.3 && up < -0.6, 'and the others bow to him');
  assert.equal(p['1.00'].blades.length, 0);
});

test('left alone he tries another face on; goes once round with one of them, over his own feet; bends his blade; and looks how late it is', () => {
  const [on, bare] = [[], []];
  habit(boss('idle'), 0, (m, u) => {
    const p = parts(m);
    if (u > TRIES.lets[1] && u < TRIES.again[0]) on.push(onFace(m).join());
    if (u > TRIES.away[1] && u < TRIES.brings[0]) { bare.push(onFace(m).length); if (u < TRIES.swaps) assert.ok(at(m, p.masks[0]).distanceTo(at(m, p.handL)) < 0.5, 'it is in his hand'); }
    if (u > 0.98) assert.deepEqual(onFace(m), ['vey'], 'and he has his own on again');
  });
  assert.ok(on.length > 20 && on.every((k) => k === 'cat'), `${on[0]}`);
  assert.ok(bare.length > 5 && bare.every((n) => n === 0), 'there is nobody behind it');

  let [round, last, slid] = [0, null, 0];
  const feet = { L: null, R: null };
  habit(boss('idle'), 1, (m, u) => {
    const p = parts(m);
    const a = m.model.root.rotation.y;
    if (last != null) round += Math.atan2(Math.sin(a - last), Math.cos(a - last));
    last = a;
    if (u > DANCES.round[0] && u < DANCES.round[1]) {
      assert.ok(p.partner.visible && at(m, p.handL).distanceTo(at(m, p.head)) > 0.8);
      const her = at(m, p.partner);
      assert.ok(flat(her) > 1 && flat(her) < 1.5 && her.clone().setY(0).normalize().dot(V(Math.sin(a), 0, Math.cos(a))) > 0.9, 'she is before him, all the way');
      for (const k of ['L', 'R']) { const f = at(m, p[`foot${k}`]); const down = low(m, p[`foot${k}`]) < 0.03; if (down && feet[k]) slid = Math.max(slid, flat(f.clone().sub(feet[k]))); feet[k] = down ? f : null; }
    }
  });
  assert.ok(Math.abs(Math.abs(round) - 2 * Math.PI) < 0.1, `${(round / 2 / Math.PI).toFixed(2)} times round`);
  assert.ok(slid < 0.05, `a foot that is down slides ${slid.toFixed(3)} m in a frame`);

  const [held, bent, rung] = [[], [], []];
  habit(boss('idle'), 2, (m, u) => {
    const p = parts(m);
    const k = p.steel.reduce((s, o) => s + o.rotation.x, 0);
    if (u > FLEXES.takes[1] + 0.02 && u < FLEXES.lets - 0.01) held.push(at(m, p.handL).distanceTo(point(m)));
    if (u > 0.54 && u < FLEXES.lets) bent.push(k);
    if (u > FLEXES.lets && u < FLEXES.lets + 0.06) rung.push(k);
  });
  assert.ok(Math.max(...held) < 0.45, `his hand is on the point: ${Math.max(...held).toFixed(2)} m`);
  assert.ok(Math.min(...bent) > 0.9 && Math.min(...rung) < -0.2 && Math.max(...rung) > 0.2, 'it bends, and rings');

  const [eyes, ear] = [[], []];
  habit(boss('idle'), 3, (m, u) => {
    const p = parts(m);
    if (u > LATE.out[1] + 0.02 && u < LATE.shakes[0]) eyes.push(p.watch.visible ? at(m, p.watch).distanceTo(at(m, p.head, 0, 4, 3)) : 9);
    if (u > LATE.ear[1] + 0.01 && u < LATE.ear[2]) ear.push(at(m, p.watch).distanceTo(at(m, p.head, -3, 4, 0)));
    if (u < 0.1 || u > 0.98) assert.ok(!p.watch.visible, 'it is in his pocket');
  });
  assert.ok(Math.max(...eyes) < 1.1 && Math.max(...ear) < 0.6, `${Math.max(...eyes).toFixed(2)} m from his eyes, and ${Math.max(...ear).toFixed(2)} from his ear`);
});

test('dead, he stands his blade in the floor and hangs his hat on it, and bows; and there is nobody in his clothes; and the faces lie down', () => {
  const m = run(boss('chase'), 1);
  const lit = [];
  dies(m, DONE.gone - 0.05, (q, u) => {
    const p = parts(q);
    lit.push(bright(q.model.fire));
    if (u > DONE.stands[1] + 0.02) assert.ok(point(q).y < 0.05 && point(q).y > -0.35 && way(p.rapier, 0, -1, 0).y > 0.97, `it stands in the floor at ${u.toFixed(2)}: ${point(q).y.toFixed(2)}`);
    if (u > DONE.hung[1] + 0.05) assert.ok(at(q, p.hat).distanceTo(at(q, p.rapier, 0, -5, 0)) < 0.3, 'and his hat is on it');
    if (u > DONE.parts + 0.6) assert.equal(onFace(q).length, 0, 'his face has gone to the others');
  });
  const p = parts(m);
  assert.ok(box(p.hip).max.y - m.obj.position.y < 1.1, `what is left of him is ${(box(p.hip).max.y - m.obj.position.y).toFixed(2)} m high`);
  assert.ok(low(m, p.hip) > -0.2 && p.silk.every((o) => !o.visible));
  p.masks.forEach((o, i) => assert.ok(low(m, o) > -0.12 && low(m, o) < 0.16 && way(o, 0, 0, 1).y > 0.8, `${MASKS[i]} is on its back on the floor: ${low(m, o).toFixed(2)}`));
  assert.ok(lit[0] > 0.6 && lit.at(-1) < 0.15, 'the music has stopped');
});
