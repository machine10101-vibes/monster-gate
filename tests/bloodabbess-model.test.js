import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { GRAND_KITS } from '../src/data/grandBosses.js';
import { DONE, MARROWEN_KIND, SWINGS, TOE, WRITES } from '../src/entities/grand/marrowen.js';
import { CROSIER, MARROWEN_U as U, NAILS } from '../src/entities/grand/marrowenForm.js';
import { JOINT_TYPES } from '../src/entities/limbJoints.js';
import { MONSTER_BUILDERS } from '../src/entities/monsters.js';
import { V, bossBody, box, meshes, way } from './support/bossBody.js';

/** Abbess Marrowen, the Blood Abbess's body (src/entities/grand/marrowenForm.js) and how she goes about it (src/entities/grand/marrowen.js). */
const TYPE = 'bloodabbess';
const { kit } = GRAND_KITS[TYPE];
const { skills: SK } = kit;
const { boss, run, attack, habit, dies, at, low } = bossBody(TYPE, SK, U, MARROWEN_KIND);
const parts = (m) => m.model.parts;
const palm = (m) => at(m, parts(m).handL);
const lips = (m) => at(m, parts(m).head, 0, 1.8, 4);
const crown = (m) => at(m, parts(m).head, 0, 8, 0);
const toe = (m) => at(m, parts(m).footL, 0, -2.1, 4.8);
/** Everything of `lot` that is to be seen: where it is from where she stands, and how big. */
const seen = (m, lot) => {
  const [M, o] = [new THREE.Matrix4(), lot[0]];
  const out = [];
  for (let i = 0; i < o.count; i++) {
    o.getMatrixAt(i, M);
    if (M.getMaxScaleOnAxis() < 0.02) continue;
    M.premultiply(o.matrixWorld);
    out.push({ i, M: M.clone(), at: V().applyMatrix4(M).sub(m.obj.position), tall: V(M.elements[4], M.elements[5], M.elements[6]).length() });
  }
  return out;
};
const flat = (v) => Math.hypot(v.x, v.z);
const most = (list) => Math.max(...list);
const least = (list) => Math.min(...list);
const paces = [[0, 0], [1.2, 0], [3, 0], [0, 1.6]];

test('she is tall and narrow and hangs over what runs off her feet, with nine nails for a crown', () => {
  const { root, parts: p } = MONSTER_BUILDERS[TYPE]();
  root.updateMatrixWorld(true);
  assert.ok(!JOINT_TYPES.includes(TYPE), 'she has her own limbs');
  assert.ok(meshes(root).length < 60, `${meshes(root).length} meshes`);
  const [skull, robe, pool] = [p.head, p.skirtings[0], p.pool].map(box);
  assert.ok(skull.max.y > 2 * (robe.max.x - robe.min.x), `${skull.max.y.toFixed(2)} m of her, and ${(robe.max.x - robe.min.x).toFixed(2)} m across`);
  assert.ok(Math.abs(pool.min.y) < 0.01, 'that is on the floor');
  for (const k of ['footL', 'footR']) assert.ok(box(p[k]).min.y > 0.1, `and she is not: ${k} ${box(p[k]).min.y.toFixed(2)}`);
  const still = { obj: root, model: { parts: p } };
  assert.ok(flat(toe(still).sub(V((pool.min.x + pool.max.x) / 2, 0, (pool.min.z + pool.max.z) / 2))) < 0.3, 'it is under her toes');
  const nails = seen(still, p.nails);
  assert.equal(nails.length, 9);
  assert.equal(NAILS.length, 9);
  assert.ok(!p.eyes.visible && p.bless.visible && !p.holds.visible && !p.palm.visible, 'her eyes are shut, and one hand is up');
  for (const lot of [p.struck, p.sprays, p.gashes, p.motes]) assert.equal(seen(still, lot).length, 0, 'nothing is about that belongs to an attack');
  for (const o of meshes(root)) assert.ok(!o.geometry.attributes.position.array.some(Number.isNaN), 'whole');
});

test('she does not touch the floor of the chapel, whatever she is about, and nothing of hers goes through it', () => {
  const clear = (m, what) => {
    for (const k of ['footL', 'footR']) assert.ok(low(m, parts(m)[k]) > 0.02, `${what}: ${k} ${low(m, parts(m)[k]).toFixed(3)}`);
    for (const o of parts(m).skirtings) assert.ok(low(m, o) > -0.03, `${what}: her skirts ${low(m, o).toFixed(3)}`);
    for (const k of ['hand', 'censer', 'handL', 'veil']) assert.ok(low(m, parts(m)[k]) > 0, `${what}: ${k} ${low(m, parts(m)[k]).toFixed(3)}`);
    assert.ok(Math.abs(low(m, parts(m).pool)) < 0.02, `${what}: the pool ${low(m, parts(m).pool).toFixed(3)}`);
  };
  for (const [speed, spin] of paces) for (const state of ['idle', 'chase']) run(boss(state), 3, { speed, spin, seen: (m) => clear(m, `${state} at ${speed}, ${spin}`) });
  for (const name in SK) attack(name, (m, s) => clear(m, `${name} at ${s.toFixed(2)}`));
  for (const n of [0, 2, 3]) habit(boss('idle'), n, (m, u) => clear(m, `habit ${n} at ${u.toFixed(2)}`));
});

test('it is by the crown of her head that she is held: the rest of her comes after, and swings when she stops', () => {
  const m = boss('chase');
  const trails = [];
  run(m, 3, { speed: 3, seen: (q, t) => { if (t > 1.5) trails.push(crown(q).z - toe(q).z); } });
  const still = [];
  run(boss('chase'), 2, { seen: (q, t) => t > 1 && still.push(crown(q).z - toe(q).z) });
  const mean = (l) => l.reduce((a, b) => a + b, 0) / l.length;
  assert.ok(mean(trails) > mean(still) + 0.25, `her feet are ${(mean(trails) - mean(still)).toFixed(2)} m behind`);
  const [heads, toes] = [[], []];
  run(m, 2, { seen: (q) => { heads.push(crown(q).z); toes.push(toe(q).z); } });
  assert.ok(most(toes) - least(toes) > 2.5 * (most(heads) - least(heads)), `her feet go ${(most(toes) - least(toes)).toFixed(2)} m, her head ${(most(heads) - least(heads)).toFixed(2)}`);
  // And what stands under her comes along.
  const w = run(boss('chase'), 3, { speed: 3 });
  assert.ok(flat(toe(w).sub(V().setFromMatrixPosition(parts(w).pool.matrixWorld).sub(w.obj.position))) < 1.6);
});

test('her eyes are shut until it lands, and open then', () => {
  for (const name in SK) attack(name, (m, s) => {
    if (s < -0.3) assert.ok(!parts(m).eyes.visible, `${name} at ${s.toFixed(2)}`);
    if (s > 0.04 && s < 0.4) assert.ok(parts(m).eyes.visible, `${name} at ${s.toFixed(2)}`);
  });
  const m = run(boss('chase'), 1);
  assert.ok(!parts(m).eyes.visible);
  m.enraged = true;
  run(m, 0.6);
  assert.ok(parts(m).eyes.visible, 'and in a rage they stay so');
});

test('the censer hangs from the crook and goes twice round her on its chain, before her and at its widest as it lands', () => {
  const round = [];
  attack('censer', (m, s) => {
    const c = m.marrowen.ball.clone().sub(m.obj.position);
    const eye = at(m, parts(m).hand, ...CROSIER.eye);
    if (s < -0.86) assert.ok(flat(c.clone().sub(eye)) < 0.6 && c.y < eye.y, 'it hangs');
    if (s > -0.3 && s < 0.45) round.push([s, Math.atan2(c.x, c.z), flat(c), c.y]);
    if (s > -0.5 && s < 0.4) assert.ok(at(m, parts(m).handL).distanceTo(at(m, parts(m).hand, 0, -9.4, 0)) < 0.45, `both her hands are on it at ${s.toFixed(2)}`);
  });
  let turned = 0;
  round.forEach(([, a], i) => { if (i) turned += Math.atan2(Math.sin(a - round[i - 1][1]), Math.cos(a - round[i - 1][1])); });
  assert.ok(Math.abs(turned) > 1.4 * Math.PI * 2, `${(turned / Math.PI / 2).toFixed(2)} times round`);
  const [, a, far, high] = round.reduce((p, q) => (Math.abs(q[0]) < Math.abs(p[0]) ? q : p));
  assert.ok(Math.abs(a) < 0.5, `it is before her: ${a.toFixed(2)}`);
  assert.ok(Math.abs(far - SWINGS.far * U * 1.85) < 0.6 && far < SK.censer.r && far > SK.censer.r - 1, `${far.toFixed(2)} m out, of ${SK.censer.r}`);
  assert.ok(high < 1.5, `and low: ${high.toFixed(2)}`);
});

test('she pays the litany out from her sleeve and says the last of it with her hand up', () => {
  const [flung, cries] = [[], []];
  attack('litany', (m, s) => { if (s > -0.5 && s < -0.12) flung.push(palm(m)); if (s > 0.06 && s < 0.4) cries.push(palm(m).y - crown(m).y); });
  assert.ok(least(flung.map((v) => v.z)) > 0.9, `out before her: ${least(flung.map((v) => v.z)).toFixed(2)}`);
  assert.ok(least(cries) > 0.1, `over her head: ${least(cries).toFixed(2)}`);
});

test('she pours for five out of an empty hand, and it is in the cups', () => {
  const held = [];
  let drops = 0;
  const ends = new Set();
  const cups = kit.spots('communion', 0, 0, 0);
  attack('communion', (m, s) => {
    const all = seen(m, parts(m).drops).filter((d) => d.i >= parts(m).poured.first);
    if (s > -0.4 && s < -0.1) { held.push(palm(m).y - crown(m).y); drops = Math.max(drops, all.length); }
    for (const d of all) {
      assert.ok(d.at.y > 0, 'none of it goes through the floor');
      cups.forEach((c, i) => { if (Math.hypot(c.x - d.at.x, c.z - d.at.z) < 0.6) ends.add(i); });
    }
    if (s > 0.05 || s < -0.6) assert.equal(all.length, 0, `it is over by ${s.toFixed(2)}`);
  });
  assert.ok(least(held) > 0, `her hand is over her head: ${least(held).toFixed(2)}`);
  assert.ok(drops > 30, `${drops} at once`);
  assert.equal(ends.size, 5);
});

test('down on the rope, and up with it, and down; and what jumps to the bell leaves her altar alone', () => {
  const high = [];
  const rings = [];
  attack('vesperbell', (m, s) => {
    high.push([s, crown(m).y]);
    if (s > -0.8 && s < 0.7) assert.ok(parts(m).holds.visible, 'she has it by the hand');
    if (s > 0.05 && s < 0.3) for (const d of seen(m, parts(m).sprays)) rings.push([flat(d.at), d.tall]);
    if (s > 1.4) assert.equal(seen(m, parts(m).sprays).length, 0, 'it goes when the bell does');
  });
  const y = (s) => high.reduce((p, q) => (Math.abs(q[0] - s) < Math.abs(p[0] - s) ? q : p))[1];
  assert.ok(y(-0.18) > y(-0.6) + 1.2 && y(-0.18) > y(0.05) + 1.2, `${y(-0.6).toFixed(2)}, ${y(-0.18).toFixed(2)}, ${y(0.05).toFixed(2)}`);
  assert.ok(least(rings.map(([r]) => r)) > SK.vesperbell.r0 + 0.4 && most(rings.map(([r]) => r)) < SK.vesperbell.r, `from ${least(rings.map(([r]) => r)).toFixed(1)} to ${most(rings.map(([r]) => r)).toFixed(1)} m`);
  assert.ok(most(rings.map(([, h]) => h)) > 2, 'and it stands up');
});

test('the nine go out of her head and open the floor in nine ways, and are back in it', () => {
  const lines = kit.lines('ninewounds', 0);
  assert.equal(lines.length, 9);
  const arms = [];
  attack('ninewounds', (m, s) => {
    const nails = seen(m, parts(m).nails).length;
    if (s > -0.55 && s < 0.85) assert.equal(nails, 0, `they are out at ${s.toFixed(2)}`);
    if (s < -1.1 || s > 1.2) assert.equal(nails, 9, `they are in at ${s.toFixed(2)}`);
    if (s > -0.24 && s < -0.06) arms.push(palm(m).distanceTo(at(m, parts(m).handR)));
    const open = seen(m, parts(m).gashes);
    if (s > 0.25 && s < 0.6) assert.equal(open.length, 27);
    for (const g of open) {
      const to = Math.atan2(g.at.x, g.at.z);
      assert.ok(lines.some((a) => Math.abs(Math.atan2(Math.sin(to - a), Math.cos(to - a))) < 0.02), 'along one of the nine');
      assert.ok(flat(g.at) < SK.ninewounds.l, 'and no farther than it reaches');
    }
    if (s < 0) assert.equal(open.length, 0);
  });
  assert.ok(least(arms) > 2, `her arms are wide: ${least(arms).toFixed(2)}`);
});

test('left alone she kisses her beads; tries the floor with a toe; has a nail half out, and puts it back; and writes on the air', () => {
  const kissed = [];
  habit(boss('idle'), 0, (m, u) => { if (u > 0.47 && u < 0.55) kissed.push(palm(m).distanceTo(lips(m)), at(m, parts(m).beads.at(-1), 0, -4, 0).distanceTo(palm(m))); });
  assert.ok(most(kissed) < 0.6, `her hand is at her lips, and the end of them in it: ${most(kissed).toFixed(2)}`);
  const [down, up] = [[], []];
  habit(boss('idle'), 1, (m, u) => { const y = toe(m).y; assert.ok(y > -0.03, `not through it: ${y.toFixed(3)}`); if (u > TOE.at - 0.04 && u < TOE.at) down.push(y); if (u > TOE.up[1] && u < TOE.up[1] + 0.05) up.push(y); });
  assert.ok(least(down) < 0.08, `the toe is on it: ${least(down).toFixed(3)}`);
  assert.ok(most(up) > 0.7, `and is not: ${most(up).toFixed(2)}`);
  const pulled = [];
  habit(boss('idle'), 2, (m, u) => {
    const nails = seen(m, parts(m).nails);
    assert.equal(nails.length, 9);
    const o = parts(m).head.worldToLocal(nails.find((n) => n.i === 2).at.clone().add(m.obj.position)).multiplyScalar(1 / U);
    pulled.push(o.distanceTo(V(...NAILS[2].at)));
    if (u > 0.52 && u < 0.6) assert.ok(palm(m).distanceTo(crown(m)) < 1, `her hand is to it: ${palm(m).distanceTo(crown(m)).toFixed(2)}`);
  });
  assert.ok(most(pulled) > 3 && pulled.at(-1) < 0.05 && pulled[0] < 0.05, `out ${most(pulled).toFixed(1)} units, and in ${pulled.at(-1).toFixed(2)}`);
  const [signs, near] = [[], []];
  let was = 0;
  habit(boss('idle'), 3, (m, u) => {
    const all = seen(m, parts(m).motes);
    signs.push([u, all.length]);
    // (As the last of a stroke is written, and not as she goes to where the next one starts.)
    if (u > 0.2 && u < WRITES.to - 0.02 && all.length !== was) near.push(palm(m).distanceTo(all.at(-1).at));
    was = all.length;
  });
  assert.ok(near.length > 30 && most(near) < 0.45, `it is her finger that writes it: ${most(near).toFixed(2)}`);
  const by = (u) => signs.reduce((p, q) => (Math.abs(q[0] - u) < Math.abs(p[0] - u) ? q : p))[1];
  assert.ok(by(0.3) < by(0.45) && by(0.45) < by(0.66) && by(0.66) > 40, `${by(0.3)}, ${by(0.45)}, ${by(0.66)}`);
  assert.equal(signs.at(-1)[1], 0, 'and it has run');
});

test('dead, she is let go of: she stands, and looks at it, the nine fall out of her, and she goes down into the pool with her hands folded', () => {
  const m = run(boss('chase'), 1);
  const heads = [];
  dies(m, DONE.gone - 0.1, (q, u) => {
    if (u > DONE.falls[1] + 0.1 && u < DONE.goes[0]) for (const k of ['footL', 'footR']) assert.ok(Math.abs(low(q, parts(q)[k])) < 0.1, `${k} is on the floor at ${u.toFixed(2)}: ${low(q, parts(q)[k]).toFixed(2)}`);
    if (u > DONE.looks[1] && u < DONE.folds[0]) assert.ok(way(parts(q).head, 0, 0, 1).y < -0.45, `she looks at them: ${way(parts(q).head, 0, 0, 1).y.toFixed(2)}`);
    if (u > DONE.folds[1] + 0.05 && u < DONE.goes[0] + 0.4) assert.ok(palm(q).distanceTo(at(q, parts(q).handR)) < 0.5, `her hands: ${palm(q).distanceTo(at(q, parts(q).handR)).toFixed(2)}`);
    if (u > DONE.goes[0]) heads.push(crown(q).y);
    assert.equal(seen(q, parts(q).nails).length, 0);
    assert.equal(seen(q, parts(q).struck).length, 9, 'there are nine of them all the time');
  });
  assert.ok(heads.every((y, i) => !i || y <= heads[i - 1] + 1e-6) && heads.at(-1) < 0, `down, and under: ${heads.at(-1).toFixed(2)}`);
  assert.ok(!parts(m).pool.visible, 'it has dried');
  const stand = seen(m, parts(m).struck);
  for (const n of stand) assert.ok(flat(n.at) > 1.2 && flat(n.at) < 2.2 && n.at.y < 0.15 && n.M.elements[5] > 0.6, 'they stand round where that was');
  assert.ok(Math.abs(way(parts(m).hand, 0, 1, 0).y) < 0.35, 'and the crosier lies');
});
