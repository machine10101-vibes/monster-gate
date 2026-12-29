import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { GRAND_KITS } from '../src/data/grandBosses.js';
import { AURONAX_KIND, BOING, DONE, TICK, mouthIn, sunIn, tipIn } from '../src/entities/grand/auronax.js';
import { AURONAX_U as U, LINK, SLIGHT } from '../src/entities/grand/auronaxForm.js';
import { JOINT_TYPES } from '../src/entities/limbJoints.js';
import { MONSTER_BUILDERS } from '../src/entities/monsters.js';
import { V, bossBody, box, bright, meshes, way } from './support/bossBody.js';

/** Auronax, the Sunwound Wyrm's body (src/entities/grand/auronaxForm.js) and how he goes about it (src/entities/grand/auronax.js). */
const TYPE = 'sunwyrm';
const { skills: SK } = GRAND_KITS[TYPE].kit;
const { boss, run, attack, habit, dies, at, low } = bossBody(TYPE, SK, U, AURONAX_KIND);
const COIL = 35;
const NECK = 10;
const parts = (m) => m.model.parts;
const most = (list) => Math.max(...list);
const least = (list) => Math.min(...list);
const sum = (list) => list.reduce((a, b) => a + b, 0);
const here = (m, v) => v.clone().sub(m.obj.position);
const jaw = (m) => parts(m).jaw.rotation.x;
const feet = (m) => m.model.walk.legs.map((L) => low(m, L.toes || L.foot));
const up = (g) => way(g, 0, 0, 1).y;
const _m = new THREE.Matrix4();
/** The two ends of a link and which way its back is, in his own units; `long` is how long it was carved. */
function link(mesh, i, long) {
  _m.fromArray(mesh.instanceMatrix.array, i * 16);
  const [x, y, z] = [V(), V(), V()];
  _m.extractBasis(x, y, z);
  const c = V().setFromMatrixPosition(_m).divideScalar(U);
  const half = z.clone().multiplyScalar(long / 2);
  return { from: c.clone().sub(half), to: c.clone().add(half), c, back: y.normalize(), long: z.length() * long };
}
const coil = (p) => Array.from({ length: COIL }, (_, i) => link(p.links[0], i, LINK.long));
const neck = (p) => Array.from({ length: NECK }, (_, i) => link(p.links[0], COIL + i, LINK.long));
/** From the root to the tip (a link of the tail points at his hips). */
const tail = (p) => [...Array.from({ length: p.links[0].count - COIL - NECK }, (_, i) => link(p.links[0], COIL + NECK + i, LINK.long)), ...Array.from({ length: p.slights[0].count }, (_, i) => link(p.slights[0], i, SLIGHT.long))].map((l) => ({ ...l, from: l.to, to: l.from }));
/** How far the coil stands from the line through it, on the average of its middle half. */
const girth = (p) => { const c = coil(p); const [a, b] = [c[0].from, c.at(-1).to]; const line = new THREE.Line3(a, b); return sum(c.slice(9, 26).map((l) => l.c.distanceTo(line.closestPointToPoint(l.c, false, V())))) / 17; };
const apart = (p) => p.chest.position.distanceTo(p.hips.position) / U;
const glows = (p) => Array.from({ length: COIL + NECK }, (_, i) => p.links[1].instanceColor.getX(i));
/** How far out his fans are, from tip to tip. */
const span = (m) => { const b = box(parts(m).blades.mesh); return b.max.x - b.min.x; };

test('he is a mainspring: two girdles on four legs, and between them his body wound twice round the sun', () => {
  const { root, parts: p, walk } = MONSTER_BUILDERS[TYPE]();
  root.updateMatrixWorld(true);
  assert.ok(!JOINT_TYPES.includes(TYPE), 'he has his own limbs');
  assert.ok(meshes(root).length < 60, `${meshes(root).length} meshes`);
  const c = coil(p);
  // Round the line through it, seen from the front.
  let round = 0;
  for (let i = 1; i < c.length; i++) round += Math.atan2(c[i - 1].back.x * c[i].back.y - c[i - 1].back.y * c[i].back.x, c[i - 1].back.x * c[i].back.x + c[i - 1].back.y * c[i].back.y);
  assert.ok(Math.abs(Math.abs(round) / (Math.PI * 2) - 2) < 0.12, `${(round / (Math.PI * 2)).toFixed(2)} times round`);
  const sun = p.middle.position.clone().divideScalar(U);
  for (const l of c.slice(9, 26)) assert.ok(l.c.distanceTo(sun) > 15, `the sun has room: ${l.c.distanceTo(sun).toFixed(1)}`);
  // One line from his hips to his chest, up his neck and into his head; and one out to the end of his tail.
  for (const [name, list] of [['coil', c], ['neck', neck(p)], ['tail', tail(p)]]) for (let i = 1; i < list.length; i++) assert.ok(list[i].from.distanceTo(list[i - 1].to) < 0.6, `${name} ${i}: ${list[i].from.distanceTo(list[i - 1].to).toFixed(2)}`);
  assert.ok(neck(p).at(-1).to.multiplyScalar(U).distanceTo(p.head.position) < 0.02, 'his head is on it');
  for (const L of walk.legs) assert.ok(Math.abs(box(L.toes || L.foot).min.y) < 0.05, `he stands on it: ${box(L.toes || L.foot).min.y.toFixed(3)}`);
  for (const o of meshes(root)) assert.ok(!o.geometry.attributes.position.array.some(Number.isNaN), 'whole');
});

test('it is a spring and keeps its length: drawn together he stands wide, and parted he closes on the sun; and it works as he goes', () => {
  const [longs, near, far] = [[], [], []];
  for (const name in SK) attack(name, (m) => { const p = parts(m); const D = apart(p); longs.push(sum(coil(p).map((l) => l.long))); if (D < 50) near.push(girth(p)); if (D > 84) far.push(girth(p)); });
  assert.ok(most(longs) / least(longs) < 1.12, `${least(longs).toFixed(0)} to ${most(longs).toFixed(0)} units of him`);
  assert.ok(near.length > 5 && far.length > 5, `${near.length} and ${far.length}`);
  assert.ok(least(near) > most(far) + 0.4, `${least(near).toFixed(1)} and ${most(far).toFixed(1)}`);
  for (const speed of [1.3, 3.4]) {
    const m = run(boss('chase'), 2, { speed });
    const D = [];
    run(m, 3, { speed, seen: () => D.push(apart(parts(m))) });
    assert.ok(most(D) - least(D) > 4, `at ${speed}: by ${(most(D) - least(D)).toFixed(1)}`);
  }
});

test('nothing of him goes through the floor, whatever he is about', () => {
  const v = V();
  const e = new THREE.Matrix4();
  // The links and blades are many of one piece: by how far each reaches down.
  const many = (m, mesh, r) => { for (let i = 0; i < mesh.count; i++) { v.setFromMatrixPosition(e.fromArray(mesh.instanceMatrix.array, i * 16).premultiply(mesh.matrixWorld)); assert.ok(v.y - m.obj.position.y > r * U * 2.6 * 0.55, `${(v.y - m.obj.position.y).toFixed(2)} of ${(r * U * 2.6).toFixed(2)}`); } };
  const clean = (m, s) => {
    const p = parts(m);
    try { many(m, p.links[0], LINK.r); many(m, p.slights[0], 0.4 * SLIGHT.r); } catch (err) { assert.fail(`${s}: a link at ${err.message}`); }
    for (const o of [p.chest, p.hips, p.head, p.jaw, p.sting, ...m.model.walk.legs.flatMap((L) => [L.hip, L.knee, L.foot, L.toes].filter(Boolean))]) for (const c of o.children) if (c.isMesh) assert.ok(box(c).min.y - m.obj.position.y > -0.26, `${s}: ${o.name} ${(box(c).min.y - m.obj.position.y).toFixed(2)}`);
    assert.ok(box(p.blades.mesh).min.y - m.obj.position.y > -0.2, `${s}: his fans ${(box(p.blades.mesh).min.y - m.obj.position.y).toFixed(2)}`);
  };
  let i = 0;
  for (const name in SK) attack(name, (m, s) => { if (i++ % 5 === 0) clean(m, `${name} at ${s.toFixed(2)}`); });
  for (let n = 0; n < AURONAX_KIND.habits.length; n++) habit(boss('idle'), n, (m, u) => { if (i++ % 16 === 0) clean(m, `${AURONAX_KIND.habits[n][0]} at ${(u * AURONAX_KIND.beat.every).toFixed(2)}`); });
  const m = run(boss('chase'), 1);
  dies(m, DONE.gone - 0.15, (q, u) => { if (i++ % 10 === 0) clean(q, `dead ${u.toFixed(2)}`); });
});

test('to bite, his neck goes back in an S over his shoulders, and is let go: shut on whoever is there, and shaken', () => {
  const [back, there, open, shut, shakes] = [[], [], [], [], []];
  attack('wyrmbite', (m, s) => {
    const p = here(m, mouthIn(m, -4));
    if (s > -0.2 && s < -0.1) { back.push(p.z); open.push(jaw(m)); }
    if (s > 0.02 && s < 0.1) { there.push(p); }
    if (s > 0.05 && s < 0.3) shut.push(jaw(m));
    if (s > 0.1 && s < 0.45) shakes.push(p.x);
  });
  assert.ok(least(there.map((p) => p.z)) > most(back) + 3, `from ${most(back).toFixed(1)} to ${least(there.map((p) => p.z)).toFixed(1)} m`);
  const far = SK.wyrmbite.at ?? 8.4;
  assert.ok(there.some((p) => Math.abs(p.z - far) < SK.wyrmbite.r / 2 && p.y < 3.4), `on whoever is there: ${there.map((p) => `${p.z.toFixed(1)}/${p.y.toFixed(1)}`)} of ${far}`);
  assert.ok(most(open) > 0.6 && most(shut) < 0.15, `${most(open).toFixed(2)} and ${most(shut).toFixed(2)}`);
  assert.ok(most(shakes) > 0.6 && least(shakes) < -0.6, `${least(shakes).toFixed(2)} to ${most(shakes).toFixed(2)} m`);
});

test('the light goes round him link by link and up his neck before he breathes it out; and his mouth is on the hall and not in the floor', () => {
  const front = [];
  const [high, gape] = [[], []];
  attack('sunbreath', (m, s) => {
    const g = glows(parts(m));
    if (s > -0.85 && s < -0.1) front.push(g.indexOf(most(g)));
    if (s > 0.05 && s < 0.8) { const p = here(m, mouthIn(m)); high.push(p.y); gape.push(jaw(m)); assert.ok(p.z > 8, `${p.z.toFixed(1)} m out`); assert.ok(least(g.slice(COIL)) > 1.05, `it is light in him: ${least(g.slice(COIL)).toFixed(2)}`); }
  });
  assert.ok(front[0] < 18, `it begins at ${front[0]}`);
  assert.ok(most(front) >= COIL + 6, `and gets to ${most(front)}`);
  for (let i = 1; i < front.length; i++) assert.ok(front[i] >= front[i - 1] - 3, `without going back: ${front[i - 1]}, ${front[i]}`);
  assert.ok(least(high) > 0.7 && most(high) < 4.4, `at ${least(high).toFixed(1)} to ${most(high).toFixed(1)} m`);
  assert.ok(least(gape) > 0.55, `open by ${least(gape).toFixed(2)}`);
});

test('for the wheel he sits down on the sun with his feet drawn up, and is once round; and the end of his tail goes round the edge of it', () => {
  const [floor, turns, tips, sat] = [[], [], [], []];
  let was = null;
  attack('tailwheel', (m, s) => {
    const w = way(parts(m).chest, 0, 0, 1);
    const y = Math.atan2(w.x, w.z);
    if (was != null && s > 0 && s < 0.6) turns.push(Math.atan2(Math.sin(y - was), Math.cos(y - was)));
    was = y;
    if (s > -0.3 && s < 0.4) { floor.push(least(feet(m))); sat.push(least(coil(parts(m)).map((l) => l.c.y)) * U * 2.6); }
    if (s > 0.02 && s < 0.45) { const p = here(m, tipIn(m)); tips.push(Math.hypot(p.x, p.z)); assert.ok(p.y < 5, `${p.y.toFixed(1)} m up`); }
  });
  assert.ok(least(floor) > 0.35, `his feet are ${least(floor).toFixed(2)} m up`);
  assert.ok(most(sat) < 1.5, `and he is on the floor by the coil of him: ${most(sat).toFixed(2)}`);
  assert.ok(sum(turns) > 4.4 && sum(turns) < 7.6, `he turns ${sum(turns).toFixed(1)}`);
  const { r, r0 } = SK.tailwheel;
  assert.ok(least(tips) > r0 && Math.abs(sum(tips) / tips.length - r) < 2.6, `the end of it is ${least(tips).toFixed(1)} to ${most(tips).toFixed(1)} m out, of ${r0} to ${r}`);
});

test('up on his hind legs with both fans open behind him; and down, and they come together before him', () => {
  const [tall, wide, stands, ahead] = [[], [], [], []];
  attack('wingbeat', (m, s) => {
    const p = parts(m);
    if (s > -0.3 && s < -0.14) { tall.push(least(feet(m).slice(0, 2))); wide.push(span(m)); stands.push(...feet(m).slice(2).map(Math.abs)); assert.ok(up(p.chest) > 0.6, `${up(p.chest).toFixed(2)}`); }
    if (s > 0.04 && s < 0.2) ahead.push(box(p.blades.mesh).max.z - m.obj.position.z);
  });
  assert.ok(least(tall) > 2, `his arms are ${least(tall).toFixed(1)} m up`);
  assert.ok(most(stands) < 0.2, `he stands on the others: ${most(stands).toFixed(2)}`);
  assert.ok(most(wide) > 9, `${most(wide).toFixed(1)} m from tip to tip`);
  assert.ok(most(ahead) > 9, `and ${most(ahead).toFixed(1)} m before him`);
});

test('he winds himself as tight as he will go, and is drawn out as long, and roars up at the roof; and what comes in is gone again', () => {
  const [tight, long, works] = [[], [], []];
  attack('fallingworks', (m, s) => {
    const p = parts(m);
    if (s > -0.8 && s < -0.7) tight.push(apart(p));
    if (s > -0.4 && s < -0.1) { long.push(apart(p)); assert.ok(way(p.head, 0, 0, 1).y > 0.6 && jaw(m) > 0.5, `${way(p.head, 0, 0, 1).y.toFixed(2)}`); }
    works.push([s, [...(m.stage?.values?.() || [])].length]);
  });
  assert.ok(least(long) > most(tight) + 30, `${most(tight).toFixed(0)} and ${least(long).toFixed(0)} units`);
});

test('left alone he looks in at the sun and lays his cheek to it, tries to unwind and cannot, fans himself, and nods off until it ticks', () => {
  const every = AURONAX_KIND.beat.every;
  const faces = (m) => { const p = parts(m); return way(p.head, 0, 0, 1).dot(sunIn(m).sub(p.head.getWorldPosition(V())).normalize()); };
  const looks = [];
  habit(boss('idle'), 0, (m, u) => { const T = u * every; if (T > 1.6 && T < 3.4) looks.push(faces(m)); });
  assert.ok(least(looks) > 0.75, `he looks at it: ${least(looks).toFixed(2)}`);

  const [drawn, back] = [[], []];
  habit(boss('idle'), 1, (m, u) => { const T = u * every; if (T > 3 && T < BOING - 0.1) drawn.push(apart(parts(m))); if (T > BOING + 0.1 && T < BOING + 0.8) back.push(apart(parts(m))); });
  assert.ok(least(drawn) > 88 && least(back) < 60, `out to ${least(drawn).toFixed(0)} and back to ${least(back).toFixed(0)}`);

  const [open, waves] = [[], []];
  habit(boss('idle'), 2, (m, u) => { const T = u * every; if (T > 2.2 && T < 4) { open.push(span(m)); waves.push(parts(m).wings[0].base.rotation.z); } });
  assert.ok(least(open) > 4, `${least(open).toFixed(1)} m`);

  const [lids, chin, after] = [[], [], []];
  habit(boss('idle'), 3, (m, u) => { const T = u * every; if (T > 3.4 && T < TICK - 0.2) { lids.push(parts(m).lids.rotation.x); chin.push(at(m, parts(m).head).y); } if (T > TICK + 0.4 && T < TICK + 0.9) after.push(parts(m).lids.rotation.x, 0); });
  assert.ok(least(lids) > 0.3, `his eyes are shut: ${least(lids).toFixed(2)}`);
  assert.ok(most(chin) < 5.9, `his head is down: ${most(chin).toFixed(1)}`);
  assert.ok(least(after) < -0.9, 'and open');
});

test('dead, the spring goes and the coils of him fall open; the sun comes up out of them and is a star; and he lies with his chin on the floor, and the light in him is out', () => {
  const m = run(boss('chase'), 1);
  const heights = [];
  let when = null;
  dies(m, DONE.gone - 0.15, (q, u) => {
    heights.push([u, here(q, sunIn(q)).y]);
    if (q.starred && when == null) when = u;
    if (u > DONE.out + 1 && u < DONE.away - 0.7) { const p = parts(q); assert.ok(way(p.head, 0, 0, 1).y > 0.25, `he watches it: ${way(p.head, 0, 0, 1).y.toFixed(2)}`); }
  });
  assert.ok(Math.abs(when - DONE.away) < 0.05, `${when}`);
  const [low_, top] = [least(heights.filter(([u]) => u < DONE.out).map(([, y]) => y)), most(heights.map(([, y]) => y))];
  assert.ok(top > low_ + 11, `it goes from ${low_.toFixed(1)} to ${top.toFixed(1)} m`);
  const p = parts(m);
  assert.ok(most(coil(p).map((l) => l.c.y)) < 19, `the coils lie ${most(coil(p).map((l) => l.c.y)).toFixed(1)} units high`);
  assert.ok(Math.abs(low(m, p.head)) < 0.5, `his chin is ${low(m, p.head).toFixed(2)} m up`);
  assert.ok(p.lids.rotation.x > 0.4, 'his eyes are shut');
  assert.ok(most(glows(p)) < 0.2 && bright(p.fire) < 0.2, `and he is dark: ${most(glows(p)).toFixed(2)}`);
});
