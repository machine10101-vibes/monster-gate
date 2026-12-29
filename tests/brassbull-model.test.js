import assert from 'node:assert/strict';
import { test } from 'node:test';
import { GRAND_KITS } from '../src/data/grandBosses.js';
import { DONE, KORVAUS_KIND, NOTES } from '../src/entities/grand/korvaus.js';
import { KORVAUS as K, KORVAUS_U as U } from '../src/entities/grand/korvausForm.js';
import { JOINT_TYPES } from '../src/entities/limbJoints.js';
import { MONSTER_BUILDERS } from '../src/entities/monsters.js';
import { V, bossBody, box, bright, meshes, way } from './support/bossBody.js';

/** Korvaus, the Brass Bull's body (src/entities/grand/korvausForm.js) and how he goes about it (src/entities/grand/korvaus.js). */
const TYPE = 'brassbull';
const { skills: SK } = GRAND_KITS[TYPE].kit;
const { boss, run, attack, habit, dies, at, low } = bossBody(TYPE, SK, U, KORVAUS_KIND);
const parts = (m) => m.model.parts;
const nose = (m) => at(m, parts(m).ring);
/** The tips of his horns. */
const tips = (m) => parts(m).horns.map((h) => { const b = box(h); const root = at(m, h); return V(root.x < b.getCenter(V()).x - m.obj.position.x ? b.max.x - m.obj.position.x : b.min.x - m.obj.position.x, b.max.y - m.obj.position.y, b.max.z - m.obj.position.z); });
const feet = (m) => m.model.walk.legs.map((L) => low(m, L.toes || L.foot));
const hoof = (m, i) => { const L = m.model.walk.legs[i]; return at(m, L.toes || L.foot); };
const spineUp = (m) => way(parts(m).body, 0, 0, 1).y;
/** How far round the needle is, from where it stands with a cold boiler. */
const gauge = (m) => -parts(m).needle.rotation.z;
/** How far his `k`th whistle is up out of his back. */
const up = (m, k) => parts(m).pipes[k].position.y / U + K.body[1] - K.pipes[k][0];
const all = (m) => { const p = parts(m); return [p.body, p.head, p.jaw, p.ring, ...p.horns, ...p.tail, ...p.fly, ...m.model.walk.legs.flatMap((L) => [L.hip, L.knee, L.foot, L.toes].filter(Boolean))]; };

test('he is a boiler on four cloven feet: horns wider than he is, a yoke with its chain broken, a wheel in either flank, five whistles and a gauge', () => {
  const { root, parts: p, walk } = MONSTER_BUILDERS[TYPE]();
  root.updateMatrixWorld(true);
  assert.ok(!JOINT_TYPES.includes(TYPE), 'he has his own limbs');
  assert.ok(meshes(root).length < 72, `${meshes(root).length} meshes`);
  const [horns, trunk, yoke] = [p.horns.map(box).reduce((a, b) => a.union(b)), box(p.fly[0]).union(box(p.fly[1])), box(p.yoke)];
  assert.ok(horns.max.x - horns.min.x > 1.5 * (trunk.max.x - trunk.min.x), `${(horns.max.x - horns.min.x).toFixed(2)} m from tip to tip`);
  assert.ok(yoke.max.x - yoke.min.x > trunk.max.x - trunk.min.x && yoke.min.y < 2.6 && yoke.max.y > 2.5, 'the yoke lies over his neck');
  assert.deepEqual(p.chains.map((c) => c.length), [4, 2]);
  assert.equal(p.pipes.length, 5);
  const tall = p.pipes.map((o) => o.f);
  assert.deepEqual([...tall].sort((a, b) => b - a), tall, 'tall to short');
  for (const L of walk.legs) assert.ok(Math.abs(box(L.toes || L.foot).min.y) < 0.02, `he stands on it: ${box(L.toes || L.foot).min.y.toFixed(3)}`);
  assert.ok(box(p.dial).min.z > box(p.neck).getCenter(V()).z, 'the gauge is on his brow');
  for (const o of meshes(root)) assert.ok(!o.geometry.attributes.position.array.some(Number.isNaN), 'whole');
});

test('his wheels go round as he goes, and drive the rods, and a ram works behind each leg', () => {
  for (const speed of [1.4, 3.5]) {
    const m = run(boss('chase'), 2, { speed });
    const from = m.korvaus.turn;
    const z0 = m.z;
    const [stroke, reach] = [[], []];
    run(m, 3, { speed, seen: () => {
      const { cross, rods, rams, fly } = parts(m);
      stroke.push(cross[0].position.y);
      for (const i of [0, 1]) {
        // The eye of each rod is on the pin of its wheel, and its other end in the block over it.
        const pin = at(m, fly[i], 0, K.crank, 0);
        assert.ok(Math.hypot(at(m, rods[i]).y - pin.y, at(m, rods[i]).z - pin.z) < 0.02, 'on its pin');
        assert.ok(at(m, rods[i], 0, K.rod, 0).distanceTo(at(m, cross[i])) < 0.02, 'and in its block');
      }
      for (const { barrel, bar } of rams) {
        reach.push(at(m, barrel).distanceTo(at(m, bar)));
        const d = at(m, bar).sub(at(m, barrel)).normalize();
        assert.ok(way(barrel, 0, -1, 0).dot(d) > 0.99 && way(bar, 0, 1, 0).dot(d) < -0.99, 'the two halves are in line');
      }
    } });
    assert.ok(m.korvaus.turn - from > (m.z - z0) / (0.43 * m.obj.scale.x) * 0.8, `${speed}: they turn ${(m.korvaus.turn - from).toFixed(1)}`);
    assert.ok(Math.max(...stroke) - Math.min(...stroke) > 1.8 * K.crank * U, 'a whole stroke');
    assert.ok(Math.max(...reach) - Math.min(...reach) > 0.15, 'the rams go in and out');
  }
});

test('nothing of him goes through the floor, whatever he is about; and the ring lies on it when his nose is down there', () => {
  const clean = (m, s) => { for (const o of all(m)) for (const c of o.children) if (c.isMesh) assert.ok(box(c).min.y - m.obj.position.y > -0.2, `${s}: ${(box(c).min.y - m.obj.position.y).toFixed(2)}`); };
  let i = 0;
  for (const name in SK) attack(name, (m, s) => { if (i++ % 3 === 0) clean(m, `${name} at ${s.toFixed(2)}`); });
  for (let n = 0; n < KORVAUS_KIND.habits.length; n++) habit(boss('idle'), n, (m, u) => { if (i++ % 8 === 0) clean(m, `${KORVAUS_KIND.habits[n][0]} at ${u.toFixed(2)}`); });
});

test('to gore he has his horns down on his right, and then they are up', () => {
  const [before, after] = [[], []];
  attack('gore', (m, s) => {
    if (s > -0.2 && s < -0.1) before.push([nose(m).x, nose(m).y]);
    if (s > 0.08 && s < 0.2) after.push([nose(m).z, nose(m).y, Math.max(...tips(m).map((t) => t.y))]);
  });
  assert.ok(Math.min(...before.map(([x]) => x)) < -0.9, `aside: ${Math.min(...before.map(([x]) => x)).toFixed(2)}`);
  assert.ok(Math.min(...before.map(([, y]) => y)) < 0.8, `and low: ${Math.min(...before.map(([, y]) => y)).toFixed(2)}`);
  assert.ok(Math.max(...after.map(([, y]) => y)) > 4.6, `his nose goes up to ${Math.max(...after.map(([, y]) => y)).toFixed(2)}`);
  assert.ok(Math.max(...after.map(([, , y]) => y)) > 6, `and his horns to ${Math.max(...after.map(([, , y]) => y)).toFixed(2)}`);
});

test('before he runs he scrapes the floor twice with one hoof; he runs with his horns down; and he stands on all four to stop', () => {
  const [paw, run_, stop] = [[], [], []];
  attack('bullrush', (m, s) => {
    if (s > -1.05 && s < -0.3) paw.push(hoof(m, 1).y);
    if (s > 0.05 && s < 0.45) run_.push(nose(m).y);
    if (s > 0.62 && s < 0.7) stop.push(feet(m));
  });
  let times = 0;
  for (let i = 1; i < paw.length - 1; i++) if (paw[i] > paw[i - 1] && paw[i] >= paw[i + 1] && paw[i] > Math.min(...paw) + 0.5) times++;
  assert.equal(times, 2, 'twice');
  assert.ok(Math.max(...run_) < 1.6, `his nose is ${Math.max(...run_).toFixed(2)} m up`);
  for (const f of stop) for (const y of f) assert.ok(Math.abs(y) < 0.2, `it stands: ${y.toFixed(2)}`);
});

test('he rears on his haunches with both forefeet over your head, and is down on both at once as it lands', () => {
  const [tall, behind, lands] = [[], [], []];
  attack('stamp', (m, s) => {
    if (s > -0.3 && s < -0.12) { tall.push(Math.min(hoof(m, 0).y, hoof(m, 1).y), 0); tall.pop(); behind.push(...feet(m).slice(2)); assert.ok(spineUp(m) > 0.6, `${spineUp(m).toFixed(2)}`); }
    if (s > 0 && s < 0.03) lands.push(...feet(m).slice(0, 2));
  });
  assert.ok(Math.max(...tall) > 2.4, `both ${Math.max(...tall).toFixed(2)} m up`);
  for (const y of behind) assert.ok(Math.abs(y) < 0.16, `the others stand: ${y.toFixed(2)}`);
  for (const y of lands) assert.ok(Math.abs(y) < 0.25, `they are down: ${y.toFixed(2)}`);
});

test('before the boiler blows the whistles go off, one after another, and the needle goes into the red; and then it has all come out of his mouth', () => {
  const first = Array(5).fill(null);
  const [red, open, low_] = [[], [], []];
  let after;
  attack('boiler', (m, s) => {
    for (let k = 0; k < 5; k++) if (first[k] == null && up(m, k) > 0.9) first[k] = s;
    if (s > -0.2 && s < 0) red.push(gauge(m));
    if (s > 0.05 && s < 0.6) { open.push(parts(m).jaw.rotation.x); low_.push(nose(m).y); }
    if (s < 1.1) after = gauge(m);
  });
  assert.ok(first.every((s) => s != null && s < 0), `all five: ${first}`);
  for (let k = 1; k < 5; k++) assert.ok(first[k] > first[k - 1] + 0.05, `one after another: ${first.map((s) => s.toFixed(2))}`);
  assert.ok(Math.min(...red) > 0.9, `it is in the red: ${Math.min(...red).toFixed(2)}`);
  assert.ok(after < 0, `and falls back: ${after.toFixed(2)}`);
  assert.ok(Math.min(...open) > 0.35, `his mouth is open: ${Math.min(...open).toFixed(2)}`);
  assert.ok(Math.max(...low_) < 2, 'and near the floor');
});

test('he looks round before he kicks, and it is both hind feet, straight out behind', () => {
  const [looks, back, stands] = [[], [], []];
  attack('backkick', (m, s) => {
    if (s > -0.35 && s < -0.15) looks.push(way(parts(m).head, 0, 0, 1));
    if (s > 0.02 && s < 0.12) { back.push([hoof(m, 2), hoof(m, 3)]); stands.push(...feet(m).slice(0, 2)); }
  });
  assert.ok(Math.min(...looks.map((v) => v.z)) < 0.45, `his face is turned: ${Math.min(...looks.map((v) => v.z)).toFixed(2)}`);
  for (const i of [0, 1]) {
    assert.ok(Math.min(...back.map((b) => b[i].z)) < -4.6, `${Math.min(...back.map((b) => b[i].z)).toFixed(1)} m behind him`);
    assert.ok(Math.max(...back.map((b) => b[i].y)) > 2.6, `${Math.max(...back.map((b) => b[i].y)).toFixed(1)} m up`);
  }
  for (const y of stands) assert.ok(Math.abs(y) < 0.16, `the forefeet stand: ${y.toFixed(2)}`);
});

test('left alone he pushes at a wheel that is not there; looks at the one that is; plays his five notes; and switches at flies', () => {
  let m = boss('idle');
  run(m, 1);
  const steps = [];
  const z0 = at(m, parts(m).body).z;
  const push = [];
  habit(m, 0, (q, u) => { if (u > 0.16 && u < 0.42) { steps.push(feet(q)); push.push(at(q, parts(q).body).z - z0); assert.ok(Math.abs(q.z) < 0.01, 'and gets nowhere'); } });
  assert.ok(Math.max(...push) > 0.5, `he leans into it: ${Math.max(...push).toFixed(2)}`);
  for (let i = 0; i < 4; i++) assert.ok(Math.max(...steps.map((f) => f[i])) > 0.2, 'every foot of him treads');
  m = boss('idle');
  let round = 1;
  habit(m, 1, (q, u) => { if (u > 0.15 && u < 0.32) round = Math.min(round, way(parts(q).head, 0, 0, 1).z); });
  assert.ok(round < 0.3, `he has his head round: ${round.toFixed(2)}`);
  m = boss('idle');
  const first = {};
  const heat = [];
  habit(m, 2, (q, u) => { heat.push(gauge(q)); for (let k = 0; k < 5; k++) if (first[k] == null && up(q, k) > 0.9) first[k] = u; });
  assert.deepEqual(Object.entries(first).sort((a, b) => a[1] - b[1]).map(([k]) => +k), NOTES.order, 'in their order');
  assert.ok(Math.max(...heat) > 0.8 && heat[heat.length >> 1] < -0.6, 'and the pressure is down');
  m = boss('idle');
  const tuft = [];
  habit(m, 3, (q) => tuft.push(at(q, parts(q).tail[3]).x));
  assert.ok(Math.max(...tuft) > 0.6 && Math.min(...tuft) < -0.6, `to ${Math.max(...tuft).toFixed(2)} and ${Math.min(...tuft).toFixed(2)}`);
});

test('half gone, the tallest of his whistles shears off', () => {
  const tall = (m) => { const b = box(parts(m).pipes[0]); return b.max.y - b.min.y; };
  const [well, hurt] = [run(boss('chase'), 1), run(boss('chase', { hp: 0.3 }), 1)];
  assert.ok(tall(hurt) < tall(well) * 0.6, `${tall(well).toFixed(2)} and ${tall(hurt).toFixed(2)} m`);
});

test('dead, he goes down on his knees and then on his belly, his fire goes out, and one of his wheels rolls away and lies down', () => {
  for (const side of [1, -1]) {
    const m = run(boss('chase'), 1);
    const i = side > 0 ? 1 : 0;
    const hub = at(m, parts(m).fly[i]);
    const seen = {};
    let rolls = 0;
    dies(Object.assign(m), 0, () => {});
    m.deadSide = side;
    run(m, DONE.gone - 0.15, { seen: (q, u) => {
      if (u > DONE.knees && !seen.knees) seen.knees = [at(q, parts(q).arms?.[0] ?? q.model.walk.legs[0].hip).y, at(q, q.model.walk.legs[2].hip).y];
      const wheel = parts(q).fly[i];
      if (u > DONE.off + 0.5 && u < DONE.over) {
        rolls++;
        assert.ok(Math.abs(way(wheel, 1, 0, 0).y) < 0.35, `it is on its rim at ${u.toFixed(2)}`);
        assert.ok(Math.abs(low(q, wheel)) < 0.16, `on the floor: ${low(q, wheel).toFixed(2)}`);
      }
    } });
    assert.ok(seen.knees[0] < seen.knees[1] - 0.5, `his shoulders go first: ${seen.knees.map((y) => y.toFixed(2))}`);
    assert.ok(rolls > 20);
    const wheel = parts(m).fly[i];
    assert.ok(Math.abs(way(wheel, 1, 0, 0).y) > 0.97, 'it lies flat');
    assert.ok(Math.abs(low(m, wheel)) < 0.08, `on the floor: ${low(m, wheel).toFixed(2)}`);
    assert.ok(at(m, wheel).distanceTo(hub) > 3.5, `${at(m, wheel).distanceTo(hub).toFixed(1)} m from where it was`);
    assert.ok(at(m, parts(m).fly[1 - i]).y < 2 && at(m, parts(m).fly[1 - i]).distanceTo(at(m, parts(m).body)) < 2, 'the other is in him yet');
    const lies = Math.min(...parts(m).body.children.filter((o) => o.isMesh).map((o) => box(o).min.y - m.obj.position.y));
    assert.ok(Math.abs(lies) < 0.08, `he is on his belly: ${lies.toFixed(2)}`);
    for (const o of all(m)) for (const c of o.children) if (c.isMesh) assert.ok(box(c).min.y - m.obj.position.y > -0.14, `${(box(c).min.y - m.obj.position.y).toFixed(2)}`);
    assert.ok(bright(parts(m).fire) < 0.2, 'and his fire is out');
    assert.ok(gauge(m) < -1.9, 'the needle is where it began');
  }
});
