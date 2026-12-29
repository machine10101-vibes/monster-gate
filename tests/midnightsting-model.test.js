import assert from 'node:assert/strict';
import { test } from 'node:test';
import { GRAND_KITS } from '../src/data/grandBosses.js';
import { ANSWER, DONE, GONE, INK, SKATHRIX_KIND, THERE } from '../src/entities/grand/skathrix.js';
import { DRAWN, SKATHRIX as K, SKATHRIX_U as U, drawn } from '../src/entities/grand/skathrixForm.js';
import { JOINT_TYPES } from '../src/entities/limbJoints.js';
import { MONSTER_BUILDERS } from '../src/entities/monsters.js';
import { V, bossBody, box, bright, meshes, way } from './support/bossBody.js';

/** The body of Skathrix, the Midnight Sting (src/entities/grand/skathrixForm.js) and how it goes about it (src/entities/grand/skathrix.js). */
const TYPE = 'midnightsting';
const { skills: SK } = GRAND_KITS[TYPE].kit;
const { boss, run, attack, habit, dies, at, low } = bossBody(TYPE, SK, U, SKATHRIX_KIND);
const parts = (m) => m.model.parts;
const nails = (m) => m.model.walk.legs.map((L) => low(m, L.toes || L.foot));
const sting = (m) => at(m, parts(m).cage, ...K.point);
const star = (m) => at(m, parts(m).star);
/** The points of the two blades of a claw, and how far they are apart. */
const points = (m, i) => parts(m).arms[i].blades.map((b) => at(m, b, 0, 0, K.blade - 0.5));
const open = (m, i) => points(m, i)[0].distanceTo(points(m, i)[1]);
const lights = (m) => parts(m).lamps.slice(0, 9).map(bright);
const all = (m) => { const p = parts(m); return [p.body, p.back, p.hind, ...p.tail, p.cage, ...p.fangs, ...p.arms.flatMap((A) => [A.arm, A.fore, A.hand, ...A.blades]), ...m.model.walk.legs.flatMap((L) => [L.hip, L.knee, L.foot])]; };
const top = (xs) => Math.max(...xs);
const least = (xs) => Math.min(...xs);
/** How often it is over `high` after having been under `low_`. */
const times = (xs, low_, high) => { let [n, under] = [0, false]; for (const x of xs) { if (x < low_) under = true; else if (x > high && under) [n, under] = [n + 1, false]; } return n; };

test('it is a scorpion: eight legs on needles, a pair of shears before it, and a tail over its back with a star in a cage at the end', () => {
  const { root, parts: p, walk } = MONSTER_BUILDERS[TYPE]();
  root.updateMatrixWorld(true);
  assert.ok(!JOINT_TYPES.includes(TYPE), 'it has its own limbs');
  assert.ok(meshes(root).length < 60, `${meshes(root).length} meshes`);
  assert.equal(walk.legs.length, 8);
  for (const L of walk.legs) assert.ok(Math.abs(box(L.toes || L.foot).min.y) < 0.02, `it stands on it: ${box(L.toes || L.foot).min.y.toFixed(3)}`);
  assert.equal(walk.legs.filter((L) => L.rest.x > 0).length, 4, 'four and four');
  assert.equal(p.tail.length, 5, 'five links');
  assert.equal(p.lamps.length, 10, 'a light for every part of it that has a star');
  const [shell, last] = [box(p.body.children.find((o) => o.isMesh)), box(p.star)];
  assert.ok(last.min.y > shell.max.y + 0.6, `the star is over its back: ${last.min.y.toFixed(2)}`);
  for (const A of p.arms) assert.ok(A.blades.length === 2 && box(A.blades[0]).max.z > shell.max.z + 1, 'and its shears are out before it');
  for (const o of meshes(root)) assert.ok(!o.geometry.attributes.position.array.some(Number.isNaN), 'whole');
});

test('it walks straight ahead on its needles, each of them lifted, and most of them always down', () => {
  const m = run(boss('chase'), 2, { speed: 3 });
  const [down, lifted] = [[], Array(8).fill(0)];
  run(m, 1.6, { speed: 3, seen: () => { const f = nails(m); down.push(f.filter((y) => y < 0.12).length); f.forEach((y, i) => { lifted[i] = Math.max(lifted[i], y); }); } });
  assert.ok(Math.abs(m.model.root.rotation.y) < 0.1, 'nose first');
  assert.ok(least(down) >= 3, `${least(down)} on the floor`);
  for (const y of lifted) assert.ok(y > 0.2, `each of them steps: ${y.toFixed(2)}`);
});

test('nothing of it goes through the floor but what it means to put there', () => {
  const clean = (m, s, skip = []) => { for (const o of all(m)) if (!skip.includes(o)) for (const c of o.children) if (c.isMesh && c !== parts(m).ink) assert.ok(box(c).min.y - m.obj.position.y > -0.3, `${s}: ${(box(c).min.y - m.obj.position.y).toFixed(2)}`); };
  let i = 0;
  for (const name in SK) if (name !== 'underfloor') attack(name, (m, s) => { if (i++ % 3 === 0) clean(m, `${name} at ${s.toFixed(2)}`, name === 'sting' ? [parts(m).cage] : []); });
  for (let n = 0; n < SKATHRIX_KIND.habits.length; n++) habit(boss('idle'), n, (m, u) => { if (i++ % 8 === 0) clean(m, `${SKATHRIX_KIND.habits[n][0]} at ${u.toFixed(2)}`); });
});

test('its tail is wound up behind it, and comes over its own head to the middle of the ring, and goes in twice', () => {
  const [behind, ring, high, deep] = [[], [], [], []];
  attack('sting', (m, s) => {
    if (s > -0.3 && s < -0.1) behind.push(sting(m).z);
    if (s > -0.08 && s < 0.02) high.push(star(m).y);
    if (s > 0.02 && s < 0.42) { ring.push(Math.hypot(sting(m).x, sting(m).z - SK.sting.off)); deep.push(sting(m).y); }
  });
  assert.ok(least(behind) < -2, `it is ${least(behind).toFixed(1)} m behind`);
  assert.ok(top(high) > 3, `it goes over: ${top(high).toFixed(1)} m`);
  assert.ok(top(ring) < 0.3, `within ${top(ring).toFixed(2)} m of where it was aimed`);
  assert.ok(top(deep) < 0.3 && least(deep) < -0.25, `in the floor: ${least(deep).toFixed(2)}`);
  assert.equal(times(deep.map((y) => -y), 0.24, 0.36), 1, 'and in again');
});

test('its shears go as wide as they will, and shut across each other before it, twice', () => {
  const [wide, gape, shut, crossed] = [[], [], [], []];
  attack('pincers', (m, s) => {
    if (s > -0.2 && s < -0.06) { wide.push(points(m, 0)[0].distanceTo(points(m, 1)[0])); gape.push(open(m, 0), open(m, 1)); }
    if (s > 0.02 && s < 0.5) { shut.push(open(m, 0)); if (open(m, 0) < 0.3) crossed.push(points(m, 0)[0].x - points(m, 1)[0].x); }
  });
  assert.ok(top(wide) > 11, `${top(wide).toFixed(1)} m from point to point`);
  assert.ok(least(gape) > 2, `and each of them open ${least(gape).toFixed(1)} m`);
  assert.ok(shut[0] < 0.4 && times(shut.map((v) => -v), -1, -0.4) === 1, 'shut, open, and shut again');
  assert.ok(least(crossed) < -1, `one across the other: ${least(crossed).toFixed(1)}`);
});

test('its tail stands up like a mast with the light of the rest of it in the star, and whips from its right to its left', () => {
  const [mast, dark, big, x] = [[], [], [], []];
  attack('venomfan', (m, s) => {
    if (s > -0.64 && s < -0.5) mast.push(sting(m).y);
    if (s > -0.2 && s < -0.06) { dark.push(top(lights(m))); big.push(parts(m).star.scale.x); }
    if (s > 0.02 && s < 0.26) x.push(sting(m).x);
  });
  assert.ok(top(mast) > 10, `${top(mast).toFixed(1)} m up`);
  assert.ok(least(dark) < 0.3, `the rest of its stars are out: ${least(dark).toFixed(2)}`);
  assert.ok(top(big) > 1.3, `and the last is ${top(big).toFixed(2)} times itself`);
  assert.ok(x[0] < -1.5 && x.at(-1) > 2.5, `from ${x[0].toFixed(1)} to ${x.at(-1).toFixed(1)}`);
  for (let i = 1; i < x.length; i++) assert.ok(x[i] > x[i - 1], 'and never back');
});

test('it goes down through the floor until there is nothing of it but the star, which runs along to where it comes up', () => {
  const [up, run_, burst] = [[], [], []];
  attack('underfloor', (m, s) => {
    if (s > GONE + 0.1 && s < THERE) {
      for (const o of [parts(m).body, parts(m).back, ...parts(m).arms.map((A) => A.hand), ...m.model.walk.legs.map((L) => L.knee)]) assert.ok(at(m, o).y < -1.5, `${s.toFixed(2)}: ${at(m, o).y.toFixed(1)}`);
      up.push(star(m).y);
      run_.push(star(m).z);
    }
    if (s > 0.02 && s < 0.2) burst.push(at(m, parts(m).body));
  });
  assert.ok(least(up) > 0.2 && top(up) < 2.2, `the star is ${least(up).toFixed(2)} to ${top(up).toFixed(2)} m over the floor`);
  for (let i = 1; i < run_.length; i++) assert.ok(run_[i] >= run_[i - 1] - 0.02, 'on and on');
  assert.ok(Math.abs(run_.at(-1) - burst[0].z) < 1, `it stops at ${run_.at(-1).toFixed(1)}, and comes up at ${burst[0].z.toFixed(1)}`);
  assert.ok(top(burst.map((v) => v.y)) > 2.4, `and right out of the floor: ${top(burst.map((v) => v.y)).toFixed(1)} m`);
});

test('its tail is laid out along the floor and taken all the way round, as far as the ring and no further', () => {
  const [far, height, spun] = [[], [], []];
  let [last, turned] = [null, 0];
  attack('tailsweep', (m, s) => {
    const y = m.model.root.rotation.y;
    if (s > -0.2 && last != null) { const d = y - last; turned += d - Math.PI * 2 * Math.round(d / (Math.PI * 2)); }
    last = y;
    if (s > 0 && s < 0.22) { far.push(Math.hypot(sting(m).x, sting(m).z)); height.push(low(m, parts(m).cage)); }
    if (s > 0.5 && s < 0.6) spun.push(turned);
  });
  assert.ok(least(far) > SK.tailsweep.r * 0.84 && top(far) < SK.tailsweep.r * 1.05, `${least(far).toFixed(1)} to ${top(far).toFixed(1)} m out`);
  assert.ok(top(height) < 0.6, `along the floor: ${top(height).toFixed(2)}`);
  assert.ok(spun.at(-1) > Math.PI * 2 - 0.1, `right round: ${spun.at(-1).toFixed(2)}`);
});

test('struck, it drops between its knees and throws up its claws', () => {
  const m = run(boss('chase'), 1.2);
  const [y, claw] = [at(m, parts(m).body).y, points(m, 0)[0].y];
  Object.assign(m, { hitT: 0.34, flashDir: V(0, 0, -1) });
  const [ys, claws] = [[], []];
  run(m, 0.3, { seen: () => { m.hitT = Math.max(0, m.hitT - 1 / 60); ys.push(at(m, parts(m).body).y); claws.push(points(m, 0)[0].y); } });
  assert.ok(least(ys) < y - 0.1, `down ${(y - least(ys)).toFixed(2)} m`);
  assert.ok(top(claws) > claw + 0.3, `and up ${(top(claws) - claw).toFixed(2)}`);
});

test('left alone it draws the Scorpion on the floor, whets one shear on the other, looks at the sky until its stars answer, and tends its own', () => {
  assert.deepEqual(SKATHRIX_KIND.habits.map(([n]) => n), ['draws', 'whets', 'looks up', 'tends']);
  const { every } = SKATHRIX_KIND.beat;

  const [pen, ink, near] = [[], [], DRAWN.map(() => 9)];
  const u = 2 * U;
  habit(boss('idle'), 0, (m, k) => {
    const s = k * every;
    const p = sting(m);
    if (s > INK.from + 0.1 && s < INK.to - 0.1) { pen.push(p.y); ink.push(parts(m).ink.geometry.drawRange.count); }
    if (s > INK.from && s < INK.to) DRAWN.forEach(([x, z], i) => { near[i] = Math.min(near[i], Math.hypot(p.x - x * u, p.z - z * u)); });
    if (s < INK.from - 0.1 || s > INK.out[1] + 1) assert.ok(!parts(m).ink.visible, `nothing there at ${s.toFixed(1)}`);
    if (s > INK.to + 0.5 && s < INK.out[0]) assert.equal(parts(m).ink.geometry.drawRange.count, drawn(1), 'all of it');
  });
  assert.ok(top(pen) < 0.2 && least(pen) > -0.1, `the point is on the floor: ${least(pen).toFixed(2)} to ${top(pen).toFixed(2)}`);
  for (let i = 1; i < ink.length; i++) assert.ok(ink[i] >= ink[i - 1], 'one line after another');
  assert.ok(top(near) < 0.2, `it has been at every star of it: ${near.map((v) => v.toFixed(2))}`);

  const along = [];
  habit(boss('idle'), 1, (m, k) => { const s = k * every; if (s > 1 && s < 3.4) along.push(points(m, 1)[0].x); });
  assert.equal(times(along.map((x) => -x), -1.4, -0.8), 3, 'three strokes');

  const [peak, tip, eyes, knees] = [Array(9).fill(0).map(() => [0, 0]), [], [], []];
  habit(boss('idle'), 2, (m, k) => {
    const s = k * every;
    knees.push(...m.model.walk.legs.map((L) => at(m, L.knee).y));
    if (s > ANSWER[0] && s < ANSWER[1] + 0.6) lights(m).forEach((b, i) => { if (b > peak[i][0]) peak[i] = [b, s]; });
    if (s > 2 && s < 5) { tip.push(way(parts(m).body, 0, 0, 1).y); eyes.push(way(parts(m).glasses, 0, 0, 1).y); }
  });
  assert.ok(least(tip) > 0.25 && least(eyes) > 0.6, `it is reared up ${least(tip).toFixed(2)} and looks up ${least(eyes).toFixed(2)}`);
  assert.ok(least(knees) > 1.6, `its knees are up all the while: ${least(knees).toFixed(2)}`);
  assert.ok(least(peak.map(([b]) => b)) > 1.15, 'every one of them lights');
  for (let i = 1; i < 9; i++) assert.ok(peak[i][1] > peak[i - 1][1], 'one after another, to the tail');

  const [front, aimed] = [[], []];
  habit(boss('idle'), 3, (m, k) => {
    const s = k * every;
    if (s < 2 || s > 4.6) return;
    const [eye, p] = [at(m, parts(m).glasses), sting(m)];
    front.push(p.z - eye.z);
    aimed.push(way(parts(m).glasses, 0, 0, 1).dot(p.sub(eye).normalize()));
  });
  assert.ok(least(front) > 1 && least(aimed) > 0.94, `the point of it is before its eyes: ${least(front).toFixed(1)} m, ${least(aimed).toFixed(2)}`);
});

test('dead, the lights go out of it from the brow back; its tail holds the star up, the star goes on without it, and the tail falls', () => {
  for (const side of [1, -1]) {
    const m = run(boss('chase'), 1);
    const stood = at(m, parts(m).body).y;
    dies(m, 0, () => {});
    m.deadSide = side;
    const out = Array(9).fill(null);
    const [held, after] = [[], []];
    run(m, DONE.gone - 0.15, { seen: (q, u) => {
      lights(q).forEach((b, i) => { if (b < 0.1) out[i] ??= u; });
      if (u > DONE.dark - 0.2 && u < DONE.free) held.push(star(q).y);
      if (u > DONE.free + 0.1 && u < DONE.last - 0.2) after.push(star(q).y);
      if (u > DONE.lies && Math.round(u * 60) % 10 === 0) for (const o of all(q)) for (const c of o.children) if (c.isMesh && c !== parts(q).star && c.visible) assert.ok(box(c).min.y - q.obj.position.y > -0.24, `${u.toFixed(2)}: ${(box(c).min.y - q.obj.position.y).toFixed(2)}`);
    } });
    for (let i = 1; i < 9; i++) assert.ok(out[i] > out[i - 1], `one after another: ${out.map((v) => v?.toFixed(2))}`);
    assert.ok(least(held) > 7, `the star is ${least(held).toFixed(1)} m up`);
    for (let i = 1; i < after.length; i++) assert.ok(after[i] > after[i - 1], 'and up it goes');
    assert.ok(after.at(-1) > top(held) + 5, `to ${after.at(-1).toFixed(1)} m`);
    assert.ok(at(m, parts(m).body).y < stood - 0.6, `it is down ${(stood - at(m, parts(m).body).y).toFixed(2)} m`);
    assert.ok(at(m, parts(m).cage).y < 1.4 && Math.sign(at(m, parts(m).cage).x) === -side, `its tail lies along the floor: ${at(m, parts(m).cage).y.toFixed(2)}`);
    assert.ok(parts(m).star.scale.x < 0.01, 'and there is nothing in the cage');
  }
});
