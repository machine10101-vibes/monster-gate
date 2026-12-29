import assert from 'node:assert/strict';
import { test } from 'node:test';
import { GRAND_KITS } from '../src/data/grandBosses.js';
import { BRACHYON_KIND, DONE, SPITS } from '../src/entities/grand/brachyon.js';
import { BRACHYON as K, BRACHYON_U as U } from '../src/entities/grand/brachyonForm.js';
import { JOINT_TYPES } from '../src/entities/limbJoints.js';
import { MONSTER_BUILDERS } from '../src/entities/monsters.js';
import { V, bossBody, box, bright, meshes, way } from './support/bossBody.js';

/** The body of Brachyon, the Tide Engine (src/entities/grand/brachyonForm.js) and how it goes about it (src/entities/grand/brachyon.js). */
const TYPE = 'tidecrab';
const { skills: SK } = GRAND_KITS[TYPE].kit;
const { boss, run, attack, habit, dies, at, low } = bossBody(TYPE, SK, U, BRACHYON_KIND);
const parts = (m) => m.model.parts;
const nails = (m) => m.model.walk.legs.map((L) => low(m, L.toes || L.foot));
/** Where the end of the gate is, and of the anvil: ahead of its wrist. */
const gate = (m) => at(m, parts(m).arms[0].hand, 0, 0, 20);
const anvil = (m) => at(m, parts(m).arms[1].hand, 0, -4, 20);
/** How far the hammer is off its anvil, and the gate open. */
const cocked = (m) => -parts(m).hammer.rotation.x;
const open = (m) => parts(m).leaves[0].rotation.y;
/** How far round the needle is, from where it stands with nothing in the boiler. */
const gauge = (m) => 2.2 - parts(m).needle.rotation.z;
const shell = (m) => at(m, parts(m).body).y;
const shutters = (m) => Math.abs(parts(m).lips[0].rotation.y);
const all = (m) => { const p = parts(m); return [p.body, p.house, p.roof, ...p.lips, ...p.palps, ...p.arms.flatMap((A) => [A.arm, A.fore, A.hand]), ...p.leaves, p.hammer, ...m.model.walk.legs.flatMap((L) => [L.hip, L.knee, L.foot])]; };
const top = (xs) => Math.max(...xs);
const least = (xs) => Math.min(...xs);
/** How many times it comes down by `by`, and has to have gone up by as much before the next. */
function falls(xs, by) {
  let [n, high, low_, down] = [0, xs[0], xs[0], false];
  for (const x of xs) {
    [high, low_] = [Math.max(high, x), Math.min(low_, x)];
    if (!down && x < high - by) [down, low_, n] = [true, x, n + 1];
    if (down && x > low_ + by) [down, high] = [false, x];
  }
  return n;
}

test('it is a shell on eight nails with a gate for one claw and a hammer for the other, and a pump house on it with the sea in a basin and the moon on its wheel', () => {
  const { root, parts: p, walk } = MONSTER_BUILDERS[TYPE]();
  root.updateMatrixWorld(true);
  assert.ok(!JOINT_TYPES.includes(TYPE), 'it has its own limbs');
  assert.ok(meshes(root).length < 72, `${meshes(root).length} meshes`);
  assert.equal(walk.legs.length, 8);
  for (const L of walk.legs) assert.ok(Math.abs(box(L.toes || L.foot).min.y) < 0.02, `it stands on it: ${box(L.toes || L.foot).min.y.toFixed(3)}`);
  const xs = walk.legs.map((L) => L.rest.x);
  assert.equal(xs.filter((x) => x > 0).length, 4, 'four and four');
  const [hull, house, sea, wheel] = [p.body.children.find((o) => o.isMesh), p.house, p.sea, p.wheel].map(box);
  assert.ok(hull.max.x - hull.min.x > hull.max.z - hull.min.z, 'it is wider than it is long, as crabs are');
  assert.ok(sea.min.y > hull.getCenter(V()).y && wheel.max.y >= house.max.y - 0.01 && wheel.min.y > sea.max.y, 'the sea on the shell, the wheel over it');
  const span = (a) => { const b = box(a); return Math.max(...b.getSize(V()).toArray()); };
  assert.equal(p.leaves.length, 2);
  assert.ok(span(p.arms[0].hand) > 0.9 && span(p.arms[1].hand) > 0.9, 'and both its claws are great ones');
  for (const o of meshes(root)) assert.ok(!o.geometry.attributes.position.array.some(Number.isNaN), 'whole');
});

test('it goes with its side to where it is going, left or right as may be, and most of its feet are always down', () => {
  const sides = new Set();
  for (const id of ['m1', 'm2', 'm3', 'm4', 'm5', 'm6']) {
    const m = run(boss('chase', { id }), 2.4, { speed: 3 });
    const spun = m.model.root.rotation.y;
    assert.ok(Math.abs(Math.abs(spun) - 1.1) < 0.14, `${id}: ${spun.toFixed(2)} round`);
    sides.add(Math.sign(spun));
    const down = [];
    const lifted = Array(8).fill(0);
    run(m, 1.6, { speed: 3, seen: () => { const f = nails(m); down.push(f.filter((y) => y < 0.12).length); f.forEach((y, i) => { lifted[i] = Math.max(lifted[i], y); }); } });
    assert.ok(least(down) >= 3, `${least(down)} on the floor`);
    for (const y of lifted) assert.ok(y > 0.2, `each of them steps: ${y.toFixed(2)}`);
  }
  assert.equal(sides.size, 2, 'some go left and some go right');
});

test('the moon goes round over it and the water comes after; the pumps work one against the other', () => {
  const m = run(boss('chase'), 1.5, { speed: 2 });
  const [t0, w0] = [m.brachyon.turn, m.brachyon.tide];
  const [a, b, behind] = [[], [], []];
  run(m, 3, { speed: 2, seen: () => {
    const [p, q] = parts(m).pistons.map((g) => g.position.y / U + K.body[1] - K.piston[1]);
    a.push(p);
    b.push(q);
    assert.ok(Math.abs(p + q - K.stroke) < 0.01, 'one down as the other comes up');
    behind.push(m.brachyon.turn - m.brachyon.tide);
  } });
  assert.ok(m.brachyon.turn - t0 > 2 && m.brachyon.tide - w0 > 2, `round by ${(m.brachyon.turn - t0).toFixed(1)}`);
  assert.ok(least(behind) > 0.2 && top(behind) < 2.2, `the tide is behind the moon: ${least(behind).toFixed(2)} to ${top(behind).toFixed(2)}`);
  assert.ok(top(a) - least(a) > 0.95 * K.stroke && top(b) - least(b) > 0.95 * K.stroke, 'a whole stroke');
});

test('nothing of it goes through the floor, whatever it is about', () => {
  const clean = (m, s) => { for (const o of all(m)) for (const c of o.children) if (c.isMesh) assert.ok(box(c).min.y - m.obj.position.y > -0.2, `${s}: ${(box(c).min.y - m.obj.position.y).toFixed(2)}`); };
  let i = 0;
  for (const name in SK) attack(name, (m, s) => { if (i++ % 3 === 0) clean(m, `${name} at ${s.toFixed(2)}`); });
  for (let n = 0; n < BRACHYON_KIND.habits.length; n++) habit(boss('idle'), n, (m, u) => { if (i++ % 8 === 0) clean(m, `${BRACHYON_KIND.habits[n][0]} at ${u.toFixed(2)}`); });
});

test('its claws are flung wide, and shut together on what is before it; and the hammer comes down twice more', () => {
  const [wide, shut, blows] = [[], [], []];
  attack('clamp', (m, s) => {
    const apart = Math.abs(gate(m).x - anvil(m).x);
    if (s > -0.2 && s < -0.06) wide.push(apart);
    if (s > 0 && s < 0.08) { shut.push(apart); assert.ok(gate(m).z > 2.6 * m.obj.scale.x * 0.8, 'out in front'); }
    if (s > 0.02 && s < 0.66) blows.push(cocked(m));
  });
  assert.ok(top(wide) > 8, `${top(wide).toFixed(1)} m apart`);
  assert.ok(least(shut) < 2.6, `and then ${least(shut).toFixed(1)} m`);
  let times = 0;
  for (let i = 1; i < blows.length - 1; i++) if (blows[i] > blows[i - 1] && blows[i] >= blows[i + 1] && blows[i] > 0.2) times++;
  assert.equal(times, 2, 'twice more');
});

test('it runs you down side-first with the hammer out before it, and its body sets off that way with its legs gathered', () => {
  const [spun, out, bunched] = [[], [], []];
  const wide = (m) => { const xs = m.model.walk.legs.map((L) => at(m, L.toes || L.foot)); return top(xs.map((v) => v.length())); };
  let stood = 0;
  attack('scuttle', (m, s) => {
    if (s < -0.9) stood = wide(m);
    if (s > -0.1 && s < 0) bunched.push(wide(m));
    if (s > 0.05 && s < 0.4) { spun.push(m.model.root.rotation.y); out.push(anvil(m).z - gate(m).z); }
  });
  assert.ok(least(spun) > 1.1, `its right side is to you: ${least(spun).toFixed(2)}`);
  assert.ok(least(out) > 3, `and the hammer is ${least(out).toFixed(1)} m nearer you than the gate`);
  assert.ok(least(bunched) < stood * 0.97, `its feet were drawn in: ${stood.toFixed(2)} to ${least(bunched).toFixed(2)}`);
});

test('it pumps three times with its whole body, rears with both claws over its head, and beats the floor with them', () => {
  const [height, claws, tip, lands] = [[], [], [], []];
  attack('blowhole', (m, s) => {
    if (s > -1.1 && s < -0.25) height.push(shell(m));
    if (s > -0.2 && s < -0.06) { claws.push(Math.min(gate(m).y, anvil(m).y)); tip.push(way(parts(m).body, 0, 0, 1).y); }
    if (s > 0.02 && s < 0.12) lands.push(low(m, parts(m).arms[0].hand), low(m, parts(m).arms[1].hand));
  });
  let strokes = 0;
  for (let i = 1; i < height.length - 1; i++) if (height[i] < height[i - 1] && height[i] <= height[i + 1]) strokes++;
  assert.equal(strokes, 3, 'three strokes');
  assert.ok(top(claws) > 5, `both claws are ${top(claws).toFixed(1)} m up`);
  assert.ok(top(tip) > 0.14, `and it is tipped back: ${top(tip).toFixed(2)}`);
  assert.ok(top(lands) < 0.5 && least(lands) > -0.2, `both are on the floor: ${least(lands).toFixed(2)} to ${top(lands).toFixed(2)}`);
});

test('it stands up on the points of its nails with its claws folded and the basin brimming, and drops flat', () => {
  const [before, up, folded, brim, down, ebb] = [[], [], [], [], [], []];
  const sea = (m) => parts(m).sea.position.y / U;
  attack('lowtide', (m, s) => {
    if (s < -1.15) before.push(shell(m));
    if (s > -0.2 && s < -0.06) { up.push(shell(m)); folded.push(gate(m).distanceTo(anvil(m))); brim.push(sea(m)); for (const y of nails(m)) assert.ok(Math.abs(y) < 0.2, `it stands: ${y.toFixed(2)}`); }
    if (s > 0.03 && s < 0.14) down.push(shell(m));
    if (s > 0.1 && s < 0.7) ebb.push(sea(m));
  });
  assert.ok(top(up) > before[0] + 0.8, `from ${before[0].toFixed(2)} to ${top(up).toFixed(2)} m`);
  assert.ok(least(down) < before[0] - 0.45, `and to ${least(down).toFixed(2)}`);
  assert.ok(top(folded) < 3.4, `its claws are together: ${top(folded).toFixed(1)} m`);
  assert.ok(top(brim) > 0.8 && least(ebb) < -0.6, `the water goes up ${top(brim).toFixed(1)} and down ${least(ebb).toFixed(1)}`);
});

test('its claws go back and its hind end up, the needle stands in the red; the shutters open, and it is pushed backwards as the needle falls', () => {
  const [tail, back, red, before, wide, z] = [[], [], [], [], [], []];
  let after;
  attack('bilgejet', (m, s) => {
    if (s > -0.2 && s < -0.03) { tail.push(way(parts(m).body, 0, 0, -1).y); back.push(gate(m).z, anvil(m).z); red.push(gauge(m)); before.push(shutters(m)); }
    if (s > 0.08 && s < 0.74) { wide.push(shutters(m)); z.push(at(m, parts(m).body).z); }
    if (s > 0.74 && after == null) after = gauge(m);
  });
  assert.ok(top(tail) > 0.15, `its hind end is up: ${top(tail).toFixed(2)}`);
  assert.ok(top(back) < 1, `its claws are out of the way: ${top(back).toFixed(1)}`);
  assert.ok(top(red) > 4, `the needle is right round: ${top(red).toFixed(2)}`);
  assert.ok(least(before) < 0.6 && least(wide) > 1.2, `shut to ${least(before).toFixed(2)}, and open ${least(wide).toFixed(2)}`);
  assert.ok(z[0] - z.at(-1) > 0.3, `it goes back ${(z[0] - z.at(-1)).toFixed(2)} m`);
  assert.ok(after < 1.4, `and the needle is at ${after.toFixed(2)}`);
});

test('struck, it shuts its eyes and ducks behind its claws', () => {
  const m = run(boss('chase'), 1.2);
  const [y, lid] = [shell(m), parts(m).lids[0].rotation.x];
  Object.assign(m, { hitT: 0.34, flashDir: V(0, 0, -1) });
  const [ys, lids] = [[], []];
  run(m, 0.3, { seen: () => { m.hitT = Math.max(0, m.hitT - 1 / 60); ys.push(shell(m)); lids.push(parts(m).lids[0].rotation.x); } });
  assert.ok(least(ys) < y - 0.1, `it goes down ${(y - least(ys)).toFixed(2)} m`);
  assert.ok(top(lids) > lid + 0.6, 'and its lids come down');
});

test('left alone it beckons, mends its gate, drinks off the floor, and reads its own gauge until it blows', () => {
  const names = BRACHYON_KIND.habits.map(([n]) => n);
  assert.deepEqual(names, ['beckons', 'mends', 'drinks', 'reads']);
  const heights = [];
  habit(boss('idle'), 0, (m) => heights.push(gate(m).y));
  assert.equal(falls(heights, 0.8), 3, 'three times');
  assert.ok(top(heights) - least(heights) > 1.6, `its gate goes up ${(top(heights) - least(heights)).toFixed(1)} m`);

  const [raps, tries] = [[], []];
  habit(boss('idle'), 1, (m, u) => { const s = u * 12; if (s > 1.3 && s < 2.9) raps.push(cocked(m)); if (s > 3.4 && s < 5) tries.push(open(m)); });
  assert.equal(falls(raps, 0.3), 3, 'it knocks three times');
  assert.equal(falls(tries, 0.4), 2, 'and opens and shuts it twice');

  const [floor, lips] = [[], []];
  habit(boss('idle'), 2, (m, u) => {
    const s = u * 12;
    if (s > 1.7 && s < 2.4) floor.push(low(m, parts(m).arms[0].hand));
    if (s > 3.8 && s < 4.8) lips.push([gate(m).distanceTo(at(m, parts(m).body, 0, K.mouth[1] - K.body[1], K.mouth[2] - K.body[2])), shutters(m)]);
  });
  assert.ok(least(floor) < 0.12, `the gate is on the floor: ${least(floor).toFixed(2)}`);
  assert.ok(least(lips.map(([d]) => d)) < 2, `and then at its mouth: ${least(lips.map(([d]) => d)).toFixed(1)} m`);
  assert.ok(top(lips.map(([, w]) => w)) > 1, 'which is open');

  const [eyes, foot, heat] = [[], [], []];
  habit(boss('idle'), 3, (m, u) => {
    const s = u * 12;
    if (s > 2 && s < 4) { eyes.push(...parts(m).eyes.map((e) => way(e, 0, 0, 1).z)); foot.push(nails(m)[1]); }
    if (s > 1 && s < 5.4) heat.push([s, gauge(m)]);
  });
  assert.ok(top(eyes) < -0.5, `both lamps look back: ${top(eyes).toFixed(2)}`);
  let taps = 0;
  for (let i = 1; i < foot.length; i++) if (foot[i - 1] < 0.12 && foot[i] >= 0.12) taps++;
  assert.ok(taps >= 2, `its foot drums: ${taps}`);
  const most = heat.reduce((a, b) => (b[1] > a[1] ? b : a));
  assert.ok(most[0] > 3.5 && most[0] < SPITS[0] + 0.3 && heat.at(-1)[1] < most[1] - 1.5, `it stands highest at ${most[0].toFixed(1)} s, and falls`);
});

test('half gone, the lid of the pump house no longer shuts', () => {
  const lid = (hp) => { const m = run(boss('chase', { hp }), 1.5); const a = []; run(m, 1, { seen: () => a.push(-parts(m).roof.rotation.x) }); return a; };
  const [well, hurt] = [lid(1), lid(0.3)];
  assert.ok(top(well) < 0.12 && least(hurt) > 0.22, `${top(well).toFixed(2)} and ${least(hurt).toFixed(2)}`);
});

test('dead, it goes down behind first and lies on its shell with its legs out; the basin empties, the moon hangs down, and its lamps go out one after the other', () => {
  for (const side of [1, -1]) {
    const m = run(boss('chase'), 1);
    const stood = shell(m);
    const seen = {};
    const reach = () => m.model.walk.legs.reduce((n, L) => n + Math.hypot(at(m, L.toes || L.foot).x, at(m, L.toes || L.foot).z), 0) / 8;
    const wide = reach();
    dies(m, 0, () => {});
    m.deadSide = side;
    const out = [null, null];
    run(m, DONE.gone - 0.15, { seen: (q, u) => {
      if (u > DONE.hind + 0.14 && seen.tip == null) seen.tip = way(parts(q).body, 0, 0, 1).y;
      if (u > DONE.moon - 0.5 && u < DONE.gone) for (const c of all(q)) for (const o of c.children) if (o.isMesh && Math.round(u * 60) % 10 === 0) assert.ok(box(o).min.y - q.obj.position.y > -0.16, `${(box(o).min.y - q.obj.position.y).toFixed(2)}`);
      parts(q).lamps.forEach((l, i) => { if (bright(l) < 0.1) out[i] ??= u; });
    } });
    assert.ok(seen.tip > 0.1, `behind first: ${seen.tip.toFixed(2)}`);
    assert.ok(shell(m) < stood - 0.6, `it is down ${(stood - shell(m)).toFixed(2)} m`);
    assert.ok(reach() > wide * 1.12, 'its legs are out from under it');
    const lies = Math.min(...parts(m).body.children.filter((o) => o.isMesh).map((o) => low(m, o)));
    assert.ok(Math.abs(lies) < 0.14, `on its shell: ${lies.toFixed(2)}`);
    assert.ok(out.every((u) => u != null) && Math.abs(out[0] - out[1]) > 0.5, `its lamps: ${out}`);
    assert.ok(out[side > 0 ? 0 : 1] < out[side > 0 ? 1 : 0], 'the one it lies on first');
    assert.ok(parts(m).sea.position.y / U < -4, 'the basin is empty');
    assert.ok(bright(parts(m).tide) < 0.2 && bright(parts(m).moon) < 0.5, 'and dim');
    assert.ok(parts(m).wheel.rotation.x > 0.45, `the moon hangs down: ${parts(m).wheel.rotation.x.toFixed(2)}`);
    assert.ok(gauge(m) < 0.1, `and the needle is at nothing: ${gauge(m).toFixed(2)}`);
  }
});
