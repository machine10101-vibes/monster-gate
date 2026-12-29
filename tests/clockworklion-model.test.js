import assert from 'node:assert/strict';
import { test } from 'node:test';
import { GRAND_KITS } from '../src/data/grandBosses.js';
import { BOING, DONE, REGULON_KIND, TOY, lands, mouthIn } from '../src/entities/grand/regulon.js';
import { MANE, REGULON as R, REGULON_U as U } from '../src/entities/grand/regulonForm.js';
import { JOINT_TYPES } from '../src/entities/limbJoints.js';
import { MONSTER_BUILDERS } from '../src/entities/monsters.js';
import { V, bossBody, box, bright, meshes, way } from './support/bossBody.js';

/** Regulon, the Clockwork Lion's body (src/entities/grand/regulonForm.js) and how he goes about it (src/entities/grand/regulon.js). */
const TYPE = 'clockworklion';
const { skills: SK } = GRAND_KITS[TYPE].kit;
const { boss, run, attack, habit, dies, at, low } = bossBody(TYPE, SK, U, REGULON_KIND);
const parts = (m) => m.model.parts;
const paw = (m, i) => { const L = m.model.walk.legs[i]; return at(m, L.toes || L.foot); };
const feet = (m) => m.model.walk.legs.map((L) => low(m, L.toes || L.foot));
const nose = (m) => at(m, parts(m).head, 0, 1, 17);
const face = (m) => way(parts(m).head, 0, 0, 1);
const spineUp = (m) => way(parts(m).body, 0, 0, 1).y;
const jaw = (m) => parts(m).jaw.rotation.x;
const lit = (m) => (parts(m).hours.visible ? parts(m).hours.count : 0);
/** How far his quills stand out, on the average, and how much of them there is. */
const mane = (m) => { const q = parts(m).mane.quills; return [q.reduce((s, f) => s + f.turn.y, 0) / q.length, q.reduce((s, f) => s + f.size / f.full, 0) / q.length]; };
/** What hands show: the hour one, from twelve and with the sun, in hours. */
const hourOf = (g) => ((-g.rotation.z / (Math.PI * 2)) * 12 + 24) % 12;
const all = (m) => { const p = parts(m); return [p.body, p.rump, p.head, p.jaw, p.dial, ...p.tail, ...m.model.walk.legs.flatMap((L) => [L.hip, L.knee, L.foot, L.toes].filter(Boolean))]; };
const most = (list) => Math.max(...list);
const least = (list) => Math.min(...list);

test('he is a cat with a key in his back: a mane of quills on two joints, a clock on his breast stuck at nine, a train of wheels in either side', () => {
  const { root, parts: p, walk } = MONSTER_BUILDERS[TYPE]();
  root.updateMatrixWorld(true);
  assert.ok(!JOINT_TYPES.includes(TYPE), 'he has his own limbs');
  assert.ok(meshes(root).length < 60, `${meshes(root).length} meshes`);
  assert.equal(p.mane.quills.length, MANE.reduce((n, r) => n + r.n, 0));
  assert.equal(p.mane.meshes.length, 2, 'all of them in two goes');
  const [quills, skull] = [p.mane.meshes.map(box).reduce((a, b) => a.union(b)), box(p.head)];
  assert.ok(quills.max.x - quills.min.x > 1.8 * 15 * U, `the mane is ${(quills.max.x - quills.min.x).toFixed(2)} m across`);
  assert.ok(quills.max.y > skull.max.y, 'and stands over his head');
  // The clock is not behind it.
  assert.ok(box(p.dial).max.z > box(p.body).min.z && at0(p.dial).z > 1.2, 'the clock is before him');
  assert.ok(Math.abs(hourOf(p.hour) - 9) < 0.01, `it is ${hourOf(p.hour).toFixed(2)}`);
  assert.equal(p.train.length, 6);
  for (const side of [0, 3]) for (const i of [0, 1]) assert.ok(p.train[side + i].by * p.train[side + i + 1].by < 0, 'each turns the next the other way');
  for (const L of walk.legs) assert.ok(Math.abs(box(L.toes || L.foot).min.y) < 0.02, `he stands on it: ${box(L.toes || L.foot).min.y.toFixed(3)}`);
  assert.deepEqual(walk.legs.map((L) => L.bend), [-1, -1, 1, 1], 'his elbows point back and his knees forward');
  for (const o of meshes(root)) assert.ok(!o.geometry.attributes.position.array.some(Number.isNaN), 'whole');
});
const at0 = (o) => o.getWorldPosition(V());

test('he goes as a cat does: his shoulder blades ride up and down, his head does not, and he creeps when he hunts', () => {
  for (const speed of [1.6, 4]) {
    const m = run(boss('chase'), 2, { speed });
    const [blades, heads, tails] = [[], [], []];
    run(m, 3, { speed, seen: () => { blades.push(parts(m).blades[0].position.y); heads.push(nose(m).y); tails.push(at(m, parts(m).tail[3], 0, -14, 0).x); } });
    assert.ok(most(blades) - least(blades) > 0.03, `${speed}: by ${(most(blades) - least(blades)).toFixed(3)} m`);
    assert.ok(most(heads) - least(heads) < 0.5, `his nose by ${(most(heads) - least(heads)).toFixed(2)} m`);
    assert.ok(most(tails) > 0.2 && least(tails) < -0.2, 'the pendulum goes');
  }
  const [idle, hunts] = [run(boss('idle'), 1), run(boss('chase'), 2)].map((m) => at(m, parts(m).body).y);
  assert.ok(hunts < idle - 0.15, `${idle.toFixed(2)} and ${hunts.toFixed(2)} m`);
});

test('nothing of him goes through the floor, whatever he is about', () => {
  const clean = (m, s) => { for (const o of all(m)) for (const c of o.children) if (c.isMesh) assert.ok(box(c).min.y - m.obj.position.y > -0.2, `${s}: ${o.name} ${(box(c).min.y - m.obj.position.y).toFixed(2)}`); };
  let i = 0;
  for (const name in SK) attack(name, (m, s) => { if (i++ % 3 === 0) clean(m, `${name} at ${s.toFixed(2)}`); }, { lunge: name === 'pounce' ? 10 : 0 });
  for (let n = 0; n < REGULON_KIND.habits.length; n++) habit(boss('idle'), n, (m, u) => { if (i++ % 8 === 0) clean(m, `${REGULON_KIND.habits[n][0]} at ${u.toFixed(2)}`); });
});

test('he winds his key back before a blow, and it runs forward in it', () => {
  for (const name in SK) {
    const [back, on] = [[], []];
    let was = null;
    attack(name, (m, s) => {
      const k = m.regulon.key;
      // To pounce he is off the floor by then, and lets it go.
      const till = name === 'pounce' ? -0.45 : -0.1;
      if (was != null) (s < till && s > till - 0.4 ? back : s > 0 && s < 0.25 ? on : []).push(k - was);
      was = k;
    });
    assert.ok(back.reduce((a, b) => a + b) < -0.4, `${name}: ${back.reduce((a, b) => a + b).toFixed(2)}`);
    assert.ok(on.reduce((a, b) => a + b) > 0.8, `${name}: ${on.reduce((a, b) => a + b).toFixed(2)}`);
  }
});

test('to maul he is up on his haunches with his arms wide and every claw out; and his paws come together on the floor before him', () => {
  const [wide, tall, stands, near] = [[], [], [], []];
  attack('maul', (m, s) => {
    if (s > -0.2 && s < -0.12) { wide.push(paw(m, 0).x - paw(m, 1).x); tall.push(least([paw(m, 0).y, paw(m, 1).y])); stands.push(...feet(m).slice(2)); assert.ok(spineUp(m) > 0.6, `${spineUp(m).toFixed(2)}`); }
    if (s > 0 && s < 0.06) near.push([paw(m, 0).x - paw(m, 1).x, paw(m, 0).z, paw(m, 0).y]);
  });
  assert.ok(most(wide) > 3.4, `${most(wide).toFixed(1)} m from one to the other`);
  assert.ok(most(tall) > 3.4, `${most(tall).toFixed(1)} m up`);
  for (const y of stands) assert.ok(Math.abs(y) < 0.16, `he stands on the others: ${y.toFixed(2)}`);
  assert.ok(least(near.map(([w]) => w)) < 1.2, `they come within ${least(near.map(([w]) => w)).toFixed(2)} m`);
  const far = SK.maul.at ?? 4.4;
  assert.ok(near.some(([, z]) => Math.abs(z - far) < 1.2), `on whoever is there, ${near.map(([, z]) => z.toFixed(1))} of ${far}`);
});

test('he bunches and works his hindquarters, and is in the air all the way; and where he comes down is where World 1 takes him', () => {
  const [haunch, height, path, late] = [[], [], [], []];
  let down = 9;
  const end = lands(boss('chase'));
  attack('pounce', (m, s) => {
    const here = at(m, parts(m).body).z + m.obj.position.z;
    path.push([s, here]);
    if (s > -0.6 && s < -0.42) { haunch.push(parts(m).rump.rotation.y); down = Math.min(down, at(m, parts(m).body).y); }
    if (s > -0.26 && s < -0.12) height.push(least(feet(m)));
    if (s > 0.15 && s < 0.9) late.push(here);
  }, { lunge: end });
  assert.ok(end > 6, `he goes ${end} m`);
  assert.ok(down < 2.1, `down to ${down.toFixed(2)} m`);
  assert.ok(most(haunch) > 0.04 && least(haunch) < -0.04, 'they work');
  assert.ok(least(height) > 0.8, `every foot ${least(height).toFixed(2)} m up`);
  const [from, there] = [path[0][1], path.find(([t]) => t > 0)[1]];
  assert.ok(there - from > end - 1, `he has gone ${(there - from).toFixed(1)} m as it lands`);
  // From then on he is there, and is not drawn back or carried on.
  assert.ok(most(late) - least(late) < 1.2, `and stays within ${(most(late) - least(late)).toFixed(2)} m`);
  for (let i = 1; i < path.length; i++) assert.ok(Math.abs(path[i][1] - path[i - 1][1]) < 1.4, `without a jump: ${(path[i][1] - path[i - 1][1]).toFixed(2)} m at ${path[i][0].toFixed(2)}`);
});

test('he sits and breathes in while the hours light, one after another to the ninth; and then his mane is open and his mouth', () => {
  const counts = [];
  const [flat, open, gape, sits] = [[], [], [], []];
  attack('ninthroar', (m, s) => {
    if (s < 0 && counts.at(-1) !== lit(m)) counts.push(lit(m));
    if (s > -0.3 && s < -0.12) { flat.push(mane(m)[0]); sits.push(at(m, parts(m).rump).y); assert.ok(spineUp(m) > 0.45, `he sits up: ${spineUp(m).toFixed(2)}`); }
    if (s > 0.06 && s < 0.6) { open.push(mane(m)[0]); gape.push(jaw(m)); assert.equal(lit(m), 9); }
    if (s > 1.6) assert.equal(lit(m), 0, 'and out they go');
  });
  assert.deepEqual(counts, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
  assert.ok(most(sits) < 2.1, `on his haunches: ${most(sits).toFixed(2)}`);
  assert.ok(most(flat) < -0.4 && least(open) > 0.5, `${most(flat).toFixed(2)} and ${least(open).toFixed(2)}`);
  assert.ok(least(gape) > 0.8, `his jaw drops ${least(gape).toFixed(2)}`);
});

test('he rolls himself up, and stands and shakes himself, and has not a quill left; and then they grow', () => {
  const [nose_, bare, swings, back] = [[], [], [], []];
  attack('manequills', (m, s) => {
    if (s > -0.3 && s < -0.12) { nose_.push(face(m).y); assert.ok(mane(m)[1] > 0.99, 'all of them there'); }
    if (s > 0.02 && s < 0.4) swings.push(parts(m).head.rotation.z);
    if (s > 0.14 && s < 0.5) bare.push(mane(m)[1]);
    if (s > 2) back.push(mane(m)[1]);
  }, { rest: 1.6 });
  assert.ok(most(nose_) < -0.7, `his nose is tucked under: ${most(nose_).toFixed(2)}`);
  assert.ok(most(bare) < 0.05, `${most(bare).toFixed(2)} of them left`);
  assert.ok(most(swings) > 0.15 && least(swings) < -0.15, `he shakes his head: ${least(swings).toFixed(2)} to ${most(swings).toFixed(2)}`);
  assert.ok(least(back) > 0.99, 'and they have grown again');
});

test('to open his mouth on the sun he has every foot on the floor and his jaw off its catch, and his mouth points down the hall', () => {
  const [stand, gape, high] = [[], [], []];
  attack('sunmouth', (m, s) => {
    if (s > 0.04 && s < 0.6) { stand.push(...feet(m).map(Math.abs)); gape.push(jaw(m)); high.push(mouthIn(m).y - m.obj.position.y); assert.ok(bright(parts(m).fire) > 1.05, 'it is light in there'); }
  });
  assert.ok(most(stand) < 0.16, `they stand: ${most(stand).toFixed(2)}`);
  assert.ok(least(gape) > 0.7, `open by ${least(gape).toFixed(2)}`);
  assert.ok(most(high) < 3.2 && least(high) > 0.8, `at ${least(high).toFixed(2)} to ${most(high).toFixed(2)} m`);
});

test('left alone he tries for the tenth hour and gets a noise from the spring; scratches; has a wheel to play with; and stretches', () => {
  let m = boss('idle');
  run(m, 1);
  const every = REGULON_KIND.beat.every;
  const spring = [];
  let top = 0;
  let round = 1;
  habit(m, 0, (q, u) => {
    const T = u * every;
    top = Math.max(top, lit(q));
    if (T > BOING && T < BOING + 0.8) spring.push(parts(q).coil.scale.y);
    if (T > BOING + 1.8 && T < BOING + 3) { round = Math.min(round, face(q).z); assert.ok(jaw(q) < 0.1, 'his mouth is shut'); }
  });
  assert.equal(top, 9, 'he gets no further than the ninth');
  assert.ok(most(spring) > 1.4, `out it comes: ${most(spring).toFixed(2)}`);
  assert.ok(round < 0.4, `and he looks round at it: ${round.toFixed(2)}`);

  m = boss('idle');
  const foot = [];
  const knees = [];
  habit(m, 1, (q, u) => {
    const T = u * every;
    if (T > 2.3 && T < 4) { foot.push(paw(q, 2)); knees.push(at(q, q.model.walk.legs[2].knee).y); }
  });
  assert.ok(least(foot.map((v) => v.y)) > 1.4 && least(foot.map((v) => v.z)) > -0.6, `his hind foot is at his neck: ${foot[20].toArray().map((v) => v.toFixed(2))}`);
  for (let i = 1; i < knees.length; i++) assert.ok(Math.abs(knees[i] - knees[i - 1]) < 0.3, 'and his knee does not turn over');

  m = boss('idle');
  const xs = [];
  habit(m, 2, (q, u) => {
    const T = u * every;
    const { toy } = parts(q);
    if (Math.abs(T - TOY.out) > 0.03 && Math.abs(T - TOY.in) > 0.03) assert.equal(toy.visible, T > TOY.out && T < TOY.in, `at ${T.toFixed(2)}`);
    if (T > TOY.down + 0.3 && T < TOY.back - 0.3) { xs.push(at(q, toy).x); assert.ok(Math.abs(low(q, toy)) < 0.2, `it rolls on the floor: ${low(q, toy).toFixed(2)}`); }
  });
  assert.ok(most(xs) > 0.7 && least(xs) < -0.7, `from ${least(xs).toFixed(2)} to ${most(xs).toFixed(2)}`);

  m = boss('idle');
  const [slope, yawn] = [[], []];
  habit(m, 3, (q, u) => { const T = u * every; if (T > 2.2 && T < 3.4) { slope.push(at(q, parts(q).rump).y - at(q, parts(q).neck).y); yawn.push(jaw(q)); } });
  assert.ok(least(slope) > 0.4, `his hind end is ${least(slope).toFixed(2)} m over his neck`);
  assert.ok(least(yawn) > 0.6, 'and he yawns');
});

test('dead, he sits down and his key stops; the hand that stood at the ninth goes on, and ten lights are lit; and he lies with his chin on his paws and his eyes shut', () => {
  const m = run(boss('chase'), 1);
  const key = [];
  let struck = 0;
  dies(m, DONE.gone - 0.15, (q, u) => {
    if (u > DONE.sits + 0.1 && u < DONE.stops) assert.ok(spineUp(q) > 0.4, `he sits: ${spineUp(q).toFixed(2)}`);
    if (u > DONE.stops + 0.05) key.push(parts(q).key.rotation.y);
    if (u < DONE.stops) assert.ok(Math.abs(hourOf(parts(q).hour) - 9) < 0.01, 'at the ninth yet');
    struck = Math.max(struck, lit(q));
  });
  assert.ok(most(key) - least(key) < 0.02, 'it has stopped');
  assert.ok(Math.abs(hourOf(parts(m).hour) - 10) < 0.01, `it is ${hourOf(parts(m).hour).toFixed(2)}`);
  assert.equal(struck, 10);
  assert.equal(lit(m), 0, 'they are out');
  const p = parts(m);
  const lies = least(p.body.children.filter((o) => o.isMesh).map((o) => box(o).min.y - m.obj.position.y));
  assert.ok(Math.abs(lies) < 0.12, `he is on his belly: ${lies.toFixed(2)}`);
  assert.ok(at(m, p.head).y < 1.9 && nose(m).z > at(m, p.neck).z, `his head is down: ${at(m, p.head).y.toFixed(2)}`);
  assert.ok(p.lids.rotation.x > 0.8, 'his eyes are shut');
  assert.ok(bright(p.fire) < 0.15, 'and his light is out');
  for (const o of all(m)) for (const c of o.children) if (c.isMesh) assert.ok(box(c).min.y - m.obj.position.y > -0.16, `${o.name}: ${(box(c).min.y - m.obj.position.y).toFixed(2)}`);
});
