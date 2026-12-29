import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { GRAND_KITS } from '../src/data/grandBosses.js';
import { BOOK, BROOD, DONE, ROUND, TRIM, VESHKARA_KIND, WOOL, flameIn, guttered, handIn, needleIn, spinnerIn } from '../src/entities/grand/veshkara.js';
import { WICKS, WIDOW as K, WIDOW_U as U } from '../src/entities/grand/veshkaraForm.js';
import { JOINT_TYPES } from '../src/entities/limbJoints.js';
import { MONSTER_BUILDERS } from '../src/entities/monsters.js';
import { V, bossBody, box, bright, meshes, way } from './support/bossBody.js';

/** The body of Veshkara, the Chandelier Widow (src/entities/grand/veshkaraForm.js) and how she goes about it (src/entities/grand/veshkara.js). */
const TYPE = 'chandelierwidow';
const { kit: KIT } = GRAND_KITS[TYPE];
const SK = KIT.skills;
const { boss, run, attack, habit, dies, at, low } = bossBody(TYPE, SK, U, VESHKARA_KIND);
const { every } = VESHKARA_KIND.beat;
const EIGHT = [0, 1, 2, 3, 4, 5, 6, 7];
const parts = (m) => m.model.parts;
const here = (m, v) => v.sub(m.obj.position);
const needle = (m, i) => here(m, needleIn(m, i));
const hand = (m, i) => here(m, handIn(m, i));
const face = (m) => at(m, parts(m).body, 0, K.eye[1] - K.body[1], K.eye[2] - K.body[2]);
/** The hourglass is on the underside of her back: how far it looks straight ahead. */
const glass = (m) => way(parts(m).back, 0, -1, 0).z;
const [_m, _n] = [new THREE.Matrix4(), new THREE.Matrix4()];
/** How many times its own height the `i`th of these flames is, and how upright; or how large one of her brood. */
const flame = (list, i) => { list[0].getMatrixAt(i, _n); _m.multiplyMatrices(list[0].matrixWorld, _n); const e = _m.elements; const l = Math.hypot(e[4], e[5], e[6]); return { tall: l / list[0].getWorldScale(V()).y, up: e[5] / l, at: V(e[12], e[13], e[14]) }; };
const burning = (list, n) => Array.from({ length: n }, (_, i) => flame(list, i)).filter((f) => f.tall > 0.1).length;
const things = (m, name) => [...(m.stage?.things || [])].filter(([k, t]) => k.startsWith(name) && t.o.visible).map(([, t]) => t.o);
const top = (xs) => Math.max(...xs);
const least = (xs) => Math.min(...xs);
/** All that she can be about but dying: `see(m, what, attack, s)`. */
function always(see) {
  for (const [speed, spin] of [[0, 0], [1.6, 0], [4, 0], [0, 1.6]]) for (const state of ['idle', 'chase']) run(boss(state), 2, { speed, spin, seen: (m, t) => see(m, `${state} at ${speed}, ${spin}: ${t.toFixed(2)}`, null, t) });
  for (const name in SK) attack(name, (m, s) => see(m, `${name} at ${s.toFixed(2)}`, name, s));
  for (let n = 0; n < VESHKARA_KIND.habits.length; n++) habit(boss('idle'), n, (m, u) => see(m, `${VESHKARA_KIND.habits[n][0]} at ${(u * every).toFixed(1)}`, null, u));
}

test('she is a spider as large as a coach: eight needles, a chandelier on her head with eight lights, and four parcels hung from it', () => {
  const { root, parts: p, walk } = MONSTER_BUILDERS[TYPE]();
  root.updateMatrixWorld(true);
  assert.ok(!JOINT_TYPES.includes(TYPE), 'she has her own limbs');
  assert.ok(meshes(root).length < 60, `${meshes(root).length} meshes`);
  assert.equal(walk.legs.length, 8);
  for (const o of p.toes) assert.ok(Math.abs(box(o).min.y) < 0.01, `she stands on it: ${box(o).min.y.toFixed(3)}`);
  assert.equal(walk.legs.filter((L) => L.rest.x > 0).length, 4, 'four and four');
  assert.equal(p.flames[0].count, 8);
  assert.equal(p.wicks[0].count, WICKS.length);
  assert.equal(p.hung.length, 4);
  assert.equal(p.brood.body[0].count, BROOD);
  const [crown, brow] = [box(p.crown.children.find((o) => o.isMesh && !o.isInstancedMesh)), box(p.eyes[0].ball)];
  assert.ok(crown.min.y > brow.max.y, `her crown is clear of her eyes: ${crown.min.y.toFixed(2)} m and ${brow.max.y.toFixed(2)}`);
  assert.ok(box(p.ruff).max.y > brow.max.y + 0.2, 'and her ruff stands up behind them');
  for (const o of Object.values(p.things)) if (o !== p.things.leaf) assert.ok(!o.visible, 'nothing in her hands');
  for (const o of meshes(root)) assert.ok(!o.geometry.attributes.position.array.some(Number.isNaN), 'whole');
});

test('she walks nose first on the points of them, each lifted and most of them always down, with her crown level', () => {
  const m = run(boss('chase'), 2, { speed: 3 });
  const [down, lifted, level] = [[], Array(8).fill(0), []];
  run(m, 1.6, { speed: 3, seen: () => {
    const f = EIGHT.map((i) => needle(m, i).y);
    down.push(f.filter((y) => y < 0.12).length);
    f.forEach((y, i) => { lifted[i] = Math.max(lifted[i], y); });
    level.push(way(parts(m).crown, 0, 1, 0).y);
  } });
  assert.ok(Math.abs(m.model.root.rotation.y) < 0.1, 'nose first');
  assert.ok(least(down) >= 3, `${least(down)} on the floor`);
  for (const y of lifted) assert.ok(y > 0.2, `each of them steps: ${y.toFixed(2)}`);
  assert.ok(least(level) > 0.995, `as she was taught: ${least(level).toFixed(4)}`);
});

test('nothing of her goes through the floor but her needles when she comes down on them; and every flame on her stands up', () => {
  const worst = {};
  const see = (k, v, what) => { if (!(v >= worst[k]?.[0])) worst[k] = [v, what]; };
  let i = 0;
  always((m, what, name, s) => {
    if (i++ % 5) return;
    const p = parts(m);
    const solid = { body: p.body, back: p.back, crown: p.crown, ruff: p.ruff };
    for (const k in solid) see(k, box(solid[k].children.find((o) => o.isMesh && !o.isInstancedMesh)).min.y - m.obj.position.y, what);
    p.jaws.forEach((j) => see('fang', low(m, j.fang), what));
    p.arms.forEach((A) => see('hand', low(m, A.glove), what));
    p.hung.forEach((g, n) => see(`parcel ${n}`, low(m, g), what));
    for (const k of ['read', 'knit']) if (p.things[k].visible) see(k, low(m, p.things[k]), what);
    if (!(name === 'eightneedles' && s > -0.05 && s < 0.7)) p.toes.forEach((o) => see('needle', low(m, o), what));
    for (let n = 0; n < 8; n++) if (flame(p.flames, n).tall > 0.1) see('upright', flame(p.flames, n).up, what);
  });
  for (const [k, [v, what]] of Object.entries(worst)) assert.ok(k === 'upright' ? v > 0.8 : v > (k === 'needle' ? -0.2 : -0.14), `${k}: ${v.toFixed(3)}, ${what}`);
});

test('she goes up on her back four with the front ones over her, and comes down on whoever it is; and then she blows a kiss', () => {
  const p = {};
  attack('kiss', (m, s) => {
    const q = parts(m);
    p[s.toFixed(2)] = { n: EIGHT.map((i) => needle(m, i)), face: face(m), bite: at(m, q.jaws[0].fang, 0, -7, 0), apart: at(m, q.jaws[0].fang).x - at(m, q.jaws[1].fang).x, lips: hand(m, 1).distanceTo(at(m, q.body, 0, -6, 13)), blown: hand(m, 1).z - face(m).z };
  });
  const up = p['-0.12'];
  assert.ok(up.n[0].y > 4 && up.n[1].y > 4 && up.n[2].y > 2.4 && up.n[3].y > 2.4, `${up.n.slice(0, 4).map((v) => v.y.toFixed(1))} m up`);
  assert.ok(least(up.n.slice(4).map((v) => -Math.abs(v.y))) > -0.1, 'and the rest of them on the floor');
  assert.ok(up.apart > p['-0.78'].apart + 0.25, `her jaws are open: ${up.apart.toFixed(2)}`);
  const on = p['0.10'];
  assert.ok(on.face.z > up.face.z + 2.6 && on.face.y < up.face.y - 1, `down on them: ${on.face.z.toFixed(1)} m ahead`);
  assert.ok(Math.abs(on.bite.z - SK.kiss.off) < 1.4 && on.bite.y < 0.6, `her fangs are at ${on.bite.toArray().map((v) => v.toFixed(1))}, and she aims at ${SK.kiss.off}`);
  assert.ok(p['0.55'].lips < 1.1, `her hand is ${p['0.55'].lips.toFixed(2)} m from her lips`);
  assert.ok(p['0.95'].blown > p['0.55'].blown + 0.7, `and is held out: ${p['0.55'].blown.toFixed(2)} to ${p['0.95'].blown.toFixed(2)}`);
});

test('up on her points she draws a thread between two of them, and her back comes round under her until the glass looks at one', () => {
  const [wide, looks, y, spun] = [[], {}, {}, []];
  attack('castweb', (m, s) => {
    if (s > -0.66 && s < -0.12) wide.push(needle(m, 0).x - needle(m, 1).x);
    looks[s.toFixed(2)] = glass(m);
    y[s.toFixed(2)] = at(m, parts(m).body).y;
    if (s > -0.6 && s < -0.02) {
      const [o] = things(m, 'over');
      spun.push(o.position.distanceTo(needleIn(m, 0)), V(0, -1, 0).transformDirection(o.matrixWorld).multiplyScalar(o.scale.y * U).add(o.position).distanceTo(needleIn(m, 1)));
    }
  });
  for (let i = 1; i < wide.length; i++) assert.ok(wide[i] > wide[i - 1] - 1e-3, 'further and further apart');
  assert.ok(wide[0] < 1.4 && wide.at(-1) > 4, `${wide[0].toFixed(1)} to ${wide.at(-1).toFixed(1)} m`);
  assert.ok(top(spun.map(Math.abs)) < 0.03, `the thread is on the points of them: ${top(spun.map(Math.abs)).toFixed(3)}`);
  assert.ok(y['-0.12'] > y['-1.03'] + 2, `she stands ${(y['-0.12'] - y['-1.03']).toFixed(1)} m higher`);
  assert.ok(looks['-1.03'] < 0.3 && looks['0.12'] > 0.7, `it looks ahead: ${looks['-1.03'].toFixed(2)} to ${looks['0.12'].toFixed(2)}`);
  let from = null;
  attack('castweb', (m, s) => { if (s > 0.02) from ??= here(m, spinnerIn(m)); });
  assert.ok(from.z > 1, `and what she throws comes from under her: ${from.z.toFixed(1)} m ahead`);
});

test('she draws her legs in and turns up her face, her candles down to blue beads, and pulls; and the hall has one light less', () => {
  const p = {};
  attack('chandelier', (m, s) => {
    const [o] = things(m, 'light');
    p[s.toFixed(2)] = { out: top(EIGHT.map((i) => Math.hypot(needle(m, i).x, needle(m, i).z))), looks: parts(m).eyes[0].ball.rotation.x + parts(m).body.rotation.x, tall: top(EIGHT.map((i) => flame(parts(m).flames, i).tall)), blue: parts(m).lamps.crown.color.b > 1.8 * parts(m).lamps.crown.color.r, h: [hand(m, 0), hand(m, 1)], light: o && { x: o.position.x - m.x, z: o.position.z - m.z, y: o.position.y }, pull: things(m, 'pull').length && things(m, 'pull')[0].scale.y * U };
  });
  const [before, ready, on] = [p['-1.33'], p['-0.52'], p['0.10']];
  assert.ok(ready.out < before.out - 0.4, `her legs are in: ${before.out.toFixed(1)} to ${ready.out.toFixed(1)} m`);
  assert.ok(ready.looks < -0.7, `she looks up: ${ready.looks.toFixed(2)}`);
  assert.ok(ready.tall < 0.35 && ready.blue && on.tall > 0.9 && !on.blue, `her candles: ${ready.tall.toFixed(2)}, and ${on.tall.toFixed(2)} when it is over`);
  for (const i of [0, 1]) assert.ok(ready.h[i].y > 2.8 && p['-0.25'].h[i].y < ready.h[i].y - 1.2, `hand under hand: ${ready.h[i].y.toFixed(1)}`);
  assert.ok(ready.pull > 4 && !p['-1.05'].pull && !p['0.02'].pull, 'by a thread that goes up to the ceiling');
  assert.ok(ready.light.y > 5 && on.light.y < 0.3, `${ready.light.y.toFixed(1)} m up, and on the floor`);
  assert.ok(Math.abs(on.light.x) < 0.1 && Math.abs(on.light.z - SK.chandelier.off) < 0.1, 'where it is marked');
});

test('she goes up on a thread, turning, with her legs folded; and comes down on the points of all eight, one to each line', () => {
  const [height, gathered, off] = [[], [], []];
  let [turned, last] = [0, null];
  const m = attack('eightneedles', (q, s) => {
    const y = q.model.root.rotation.y;
    if (last !== null) turned += Math.atan2(Math.sin(y - last), Math.cos(y - last));
    last = y;
    if (s > -0.16 && s < -0.1) { height.push(least(EIGHT.map((i) => needle(q, i).y))); gathered.push(top(EIGHT.map((i) => Math.hypot(needle(q, i).x, needle(q, i).z)))); }
    if (s > 0.04 && s < 0.3) for (const i of EIGHT) {
      const v = needle(q, i);
      const a = Math.atan2(v.x, v.z);
      off.push(least(KIT.lines('eightneedles', 0).map((l) => Math.abs(Math.atan2(Math.sin(a - l), Math.cos(a - l))))));
      assert.ok(v.y < 0 && Math.hypot(v.x, v.z) > 4.4, `in the floor, ${Math.hypot(v.x, v.z).toFixed(1)} m out`);
    }
  });
  assert.ok(least(height) > 2, `she is ${least(height).toFixed(1)} m up`);
  assert.ok(least(gathered) < 4, `with her legs under her: ${least(gathered).toFixed(1)}`);
  assert.ok(top(off) < 0.03, `each on a line of it: ${top(off).toFixed(3)}`);
  assert.ok(Math.abs(turned - Math.PI * 2) < 0.05 && Math.abs(m.model.root.rotation.y) < 0.02, `once round: ${turned.toFixed(2)}`);
});

test('she puts her nose to the floor and her back to the ceiling and drums; and seven come down, each with a light, to where it is marked', () => {
  const p = {};
  const drum = [[], []];
  attack('candlebrood', (m, s) => {
    p[s.toFixed(2)] = { face: face(m).y, back: at(m, parts(m).back, 0, 0, K.spinner[2] - K.back[2]).y, kids: things(m, 'one').map((o) => ({ x: o.position.x - m.x, y: low(m, o), z: o.position.z - m.z })) };
    if (s > -0.7 && s < -0.2) for (const i of [0, 1]) drum[i].push(needle(m, i).y);
  });
  const [rest, down] = [p['-1.18'], p['-0.13']];
  assert.ok(down.face < rest.face - 0.9 && down.back > rest.back + 1.6, `her nose ${down.face.toFixed(1)} m up, and her back ${down.back.toFixed(1)}`);
  const beats = (ys) => { let [n, up] = [0, false]; for (const y of ys) { if (y > 0.8 && !up) [n, up] = [n + 1, true]; else if (y < 0.4) up = false; } return n; };
  for (const ys of drum) assert.ok(beats(ys) >= 1, 'she drums');
  assert.equal(down.kids.length, 7);
  assert.ok(least(down.kids.map((v) => v.y)) > 1.2, `over one's head: ${least(down.kids.map((v) => v.y)).toFixed(1)}`);
  const spots = KIT.spots('candlebrood', 0, 0, 0);
  for (const k of p['0.03'].kids) assert.ok(k.y < 0.25 && k.y > -0.1 && least(spots.map((q) => Math.hypot(q.x - k.x, q.z - k.z))) < 0.1, `on it: ${k.y.toFixed(2)}`);
});

test('struck, she drops between her knees, shuts her eyes, and throws up her hands', () => {
  const m = run(boss('chase'), 1.2);
  const [y, h] = [at(m, parts(m).body).y, hand(m, 0).y - at(m, parts(m).body).y];
  Object.assign(m, { hitT: 0.34, flashDir: V(0, 0, -1) });
  const [ys, hs, lids] = [[], [], []];
  run(m, 0.3, { seen: () => { m.hitT = Math.max(0, m.hitT - 1 / 60); ys.push(at(m, parts(m).body).y); hs.push(hand(m, 0).y - ys.at(-1)); lids.push(parts(m).eyes[0].lid.rotation.x); } });
  assert.ok(least(ys) < y - 0.1, `down ${(y - least(ys)).toFixed(2)} m`);
  assert.ok(top(hs) > h + 0.2, `her hands up ${(top(hs) - h).toFixed(2)}`);
  assert.ok(top(lids) > 0.3, `her eyes shut: ${top(lids).toFixed(2)}`);
});

test('angry, she lights what is left of three hundred winters on her back', () => {
  const calm = run(boss('chase'), 1.5);
  assert.equal(burning(parts(calm).wicks, WICKS.length), 0);
  assert.equal(burning(parts(calm).flames, 8), 8);
  const m = boss('chase', { hp: 0.3 });
  m.enraged = true;
  run(m, 1.5);
  assert.equal(burning(parts(m).wicks, WICKS.length), WICKS.length, 'every end of them');
  assert.ok(flame(parts(m).flames, 2).tall > flame(parts(calm).flames, 2).tall, 'and those on her crown burn taller');
});

test('left alone she reads, trims her candles, knits, and has her brood out', () => {
  assert.deepEqual(VESHKARA_KIND.habits.map(([n]) => n), ['reads', 'trims', 'knits', 'her brood']);

  const [near, looks, leaf, specs] = [[], [], [], []];
  habit(boss('idle'), 0, (m, u) => {
    const [s, p] = [u * every, parts(m)];
    if (s < BOOK.down[0] - 0.05 || s > BOOK.up[1] + 0.05) return assert.ok(!p.things.read.visible, `no book at ${s.toFixed(1)}`);
    if (s > 2.4 && s < 8.4) {
      const [e, b] = [at(m, p.eyes[0].ball), at(m, p.things.read)];
      looks.push(way(p.eyes[0].ball, 0, 0, 1).dot(b.clone().sub(e).normalize()));
      specs.push(at(m, p.glasses).distanceTo(face(m)));
      for (const i of [0, 1]) if (Math.min(...BOOK.turns.map((t) => Math.abs(s - t - 0.6))) > 0.9) near.push(hand(m, i).distanceTo(b));
    }
    for (const t of BOOK.turns) if (s > t + 0.24 && s < t + 0.84) leaf.push(p.things.leaf.rotation.y);
  });
  assert.ok(top(near) < 1.4, `she has hold of it: ${top(near).toFixed(2)} m`);
  assert.ok(least(looks) > 0.8, `and her eyes are on it: ${least(looks).toFixed(2)}`);
  assert.ok(top(specs) < 0.7, `through her glasses: ${top(specs).toFixed(2)}`);
  assert.ok(leaf[0] > -0.3 && least(leaf) < -2.8, 'and she turns over');

  const [out, took] = [[], []];
  habit(boss('idle'), 1, (m, u) => {
    const s = u * every;
    const lit = EIGHT.map((i) => flame(parts(m).flames, i).tall > 0.1);
    if (s > TRIM.out + 0.4 && s < TRIM.lit) { assert.ok(!lit[0] && lit.slice(1).every(Boolean), `one of them is out at ${s.toFixed(1)}`); }
    if (s > TRIM.lit + 0.5) assert.ok(lit[0], 'and lit again');
    if (Math.abs(s - TRIM.out - 0.2) < 0.02) out.push(needleIn(m, 0).distanceTo(flameIn(m, 0)));
    if (Math.abs(s - TRIM.takes - 0.2) < 0.02) took.push(needleIn(m, 0).distanceTo(flameIn(m, 7)));
  });
  assert.ok(top(out) < 0.5 && top(took) < 0.5, `with the point of a needle: ${top(out).toFixed(2)} and ${top(took).toFixed(2)} m from it`);

  const [long, apart, mouth] = [[], [], []];
  habit(boss('idle'), 2, (m, u) => {
    const [s, p] = [u * every, parts(m)];
    if (s > WOOL.from + 0.2 && s < WOOL.to) { long.push(p.things.knit.scale.y); apart.push(needle(m, 0).distanceTo(needle(m, 1))); }
    if (s > WOOL.eats[0] + 0.6 && s < WOOL.eats[1] - 0.1) mouth.push(at(m, p.things.knit).distanceTo(at(m, p.body, 0, -12, 14)));
    if (s > WOOL.eats[1] + 0.05) assert.ok(!p.things.knit.visible, 'and it is gone');
  });
  for (let i = 1; i < long.length; i++) assert.ok(long[i] >= long[i - 1], 'longer and longer');
  assert.ok(long.at(-1) > 0.9 && top(apart) < 1.2, `between her two needles: ${top(apart).toFixed(2)}`);
  assert.ok(top(mouth) < 0.8, `she eats it: ${top(mouth).toFixed(2)} m from her mouth`);

  const [gone, wicks, clear] = [Array(BROOD).fill(0), [], []];
  const last = Array(BROOD).fill(null);
  habit(boss('idle'), 3, (m, u) => {
    const [s, p] = [u * every, parts(m)];
    wicks.push(burning(p.wicks, WICKS.length));
    if (s < ROUND.from + 2.6 || s > ROUND.to - 1.8) return;
    const mid = p.back.localToWorld(V(0, K.hub[1] - K.back[1], K.hub[2] - K.back[2]).multiplyScalar(U));
    for (let i = 0; i < BROOD; i++) {
      const k = flame(p.brood.body, i);
      const v = p.back.worldToLocal(k.at.clone()).sub(p.back.worldToLocal(mid.clone())).divideScalar(U);
      const a = Math.atan2(v.z, v.x);
      if (last[i] !== null) gone[i] += Math.atan2(Math.sin(a - last[i]), Math.cos(a - last[i]));
      last[i] = a;
      clear.push(Math.hypot(v.x / K.round[0], v.y / K.round[1], v.z / K.round[2]));
    }
  });
  assert.ok(least(gone) > Math.PI * 2, `round and round: ${gone.map((v) => v.toFixed(1))}`);
  assert.ok(least(clear) > 1 && top(clear) < 1.5, `on her back: ${least(clear).toFixed(2)} to ${top(clear).toFixed(2)}`);
  assert.equal(top(wicks), WICKS.length, 'and the ends of the candles are lit for them');
  assert.equal(wicks.at(-1), 0);
});

test('dead, she goes over on her side and draws up her legs; her crown rolls off and goes out, a candle at a time; and they stand round her', () => {
  for (const side of [1, -1]) {
    const m = run(boss('chase'), 1);
    dies(m, 0, () => {});
    m.deadSide = side;
    const out = Array(8).fill(null);
    const [glow, kids] = [[], []];
    run(m, DONE.gone - 0.1, { seen: (q, u) => {
      const p = parts(q);
      for (let i = 0; i < 8; i++) if (flame(p.flames, i).tall < 0.02) out[i] ??= u;
      glow.push(bright(p.lamps.glass));
      if (u > DONE.round) for (let i = 0; i < BROOD; i++) kids.push(flame(p.brood.body, i));
      if (u > DONE.crowned && Math.round(u * 60) % 10 === 0) {
        for (const o of [p.body, p.back, p.ruff, p.crown, ...p.hung, ...p.jaws.map((j) => j.fang), ...p.arms.map((A) => A.glove), ...p.toes, ...q.model.walk.legs.map((L) => L.knee)]) {
          const y = box(o.children.find((c) => c.isMesh && !c.isInstancedMesh)).min.y - q.obj.position.y;
          assert.ok(y > -0.2, `${o.name} at ${u.toFixed(2)}: ${y.toFixed(2)}`);
        }
      }
    } });
    const p = parts(m);
    assert.ok(Math.abs(way(p.body, 0, 1, 0).y) < 0.45 && Math.sign(way(p.body, 0, 1, 0).x) === -side, `she lies on her side: ${way(p.body, 0, 1, 0).toArray().map((v) => v.toFixed(2))}`);
    assert.ok(at(m, p.crown).distanceTo(at(m, p.body)) > 2 && low(m, p.crown) < 0.2, `her crown is ${at(m, p.crown).distanceTo(at(m, p.body)).toFixed(1)} m off, on the floor`);
    out.forEach((u, i) => assert.ok(Math.abs(u - guttered(i)) < 0.06, `the ${i}th is out at ${u?.toFixed(2)}`));
    assert.equal(new Set(out.map((u) => u.toFixed(1))).size > 5, true, 'not all at once');
    assert.ok(glow.at(-1) < 0.1 && top(glow) > 0.9, 'the glass has run out');
    const mid = at(m, p.body);
    assert.ok(top(EIGHT.map((i) => at(m, p.toes[i]).distanceTo(mid))) < 5, `her legs are drawn up: ${EIGHT.map((i) => at(m, p.toes[i]).distanceTo(mid).toFixed(1))}`);
    assert.equal(kids.length % BROOD, 0);
    for (const k of kids) assert.ok(k.tall > 0.9 && k.up > 0.99, 'all of them are there, on their feet');
  }
});
