import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import * as THREE from 'three';
import { GREAT_BOSSES } from '../src/data/greatBosses.js';
import { glance } from '../src/entities/beastMoves.js';
import { JOINT_TYPES } from '../src/entities/limbJoints.js';
import { Monster, MONSTER_BUILDERS } from '../src/entities/monsters.js';
import { DONE as KHEZZIK_DONE } from '../src/entities/khezzik.js';
import { DONE as SICCARA_DONE } from '../src/entities/siccara.js';
import { BARBS, COMB_AT, DONE, PAGES } from '../src/entities/vesskir.js';
import { VESS } from '../src/entities/vesskirForm.js';

/** Vess-Kir's body (src/entities/vesskirForm.js) and how she moves (src/entities/vesskir.js). */
const VESSKIR = 'vesskir';
const U = 0.05;
const { skills: SK, scale: BIG } = GREAT_BOSSES[VESSKIR];
const EVERY = 12;
const DT = 1 / 60;
// She keeps World 1's time: here it runs with the frames.
const realNow = Date.now;
let clock = 1e9;
Date.now = () => clock;
after(() => { Date.now = realNow; });
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const quiet = () => new Proxy({}, { get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : () => ({ mesh: new THREE.Object3D() })) });
/** Vess-Kir as World 1 drives her, with nothing round her but flat ground and a hunter. */
function vess(state = 'chase', { hp = 1, id = 'm1', type = VESSKIR } = {}) {
  const m = new Monster({
    scene: new THREE.Scene(), monsters: [], fx: quiet(), vfx: quiet(), audio: quiet(), hud: quiet(), time: 0,
    shake() {}, punch() {}, slowmo() {}, spawnProjectile() {}, screenOf: () => [0, 0, false],
    world: { heightAt: () => 0, isWater: () => false, resolve: () => false, playable: () => true, clampToZone: (x, z) => [x, z], realm: 'over', canStep: () => true },
    player: { pos: { x: 0, y: 0, z: 9 }, dead: false },
  }, type, 0, 0);
  Object.assign(m, { spawnT: 0, yaw: 0, vyaw: 0, prevYaw: 0, phase: 0, t: 0, serverAuthoritative: true, serverId: id, stateN: 1 });
  m.hp = m.maxHp * hp;
  m.applyServerAnimState(state);
  return m;
}
function run(m, secs, { speed = 0, seen = () => {} } = {}) {
  for (let i = 0; i < Math.round(secs / DT); i++) {
    clock += DT * 1000;
    m.z += speed * DT;
    if (m.dead) m.deadAnim(DT);
    else {
      m.t += DT;
      m.animate(DT, 9);
    }
    m.obj.updateMatrixWorld(true);
    seen(m);
  }
}
/** One of her attacks from its first moment until she is herself again: `seen(m, s)`, s seconds from the landing. */
function attack(name, seen, { goes = 0, ...how } = {}) {
  const m = vess('chase', how);
  run(m, 0.7);
  let s = -SK[name].wind;
  for (const [state, secs] of [[`${name}wind`, SK[name].wind], [name, SK[name].strike], ['recover', 0.55], ['chase', 1.4]]) {
    m.stateN++;
    m.applyServerAnimState(state);
    run(m, secs, { speed: state === name ? goes / secs : 0, seen: () => seen(m, (s += DT)) });
  }
  return m;
}
/** Runs her on to the first stretch in which the habit `n` is what she does, by the dice every screen throws. */
function until(m, n) {
  let from = EVERY;
  while (Math.floor(glance({ type: VESSKIR, serverId: m.serverId, phase: 0 }, from + 0.1, EVERY).what * 0.999 * 5) !== n) from += EVERY;
  run(m, from - 5 - m.t);
}
const meshes = (root) => { const out = []; root.traverse((o) => o.isMesh && out.push(o)); return out; };
const shown = (o) => { for (let n = o; n; n = n.parent) if (!n.visible) return false; return true; };
const box = (o) => new THREE.Box3().setFromObject(o, true);
/** The lowest there is of her to be seen: of the many that are drawn at once, by their own corners. */
const lowest = (m) => Math.min(...meshes(m.model.root).filter(shown).map((o) => {
  if (!o.isInstancedMesh) return box(o).min.y;
  const { array: a } = o.geometry.attributes.position;
  let low = 9;
  for (let i = 0; i < o.count; i++) {
    o.getMatrixAt(i, W);
    if (Math.abs(W.determinant()) < 1e-6) continue;
    const e = W.premultiply(o.matrixWorld).elements;
    for (let k = 0; k < a.length; k += 3) low = Math.min(low, e[1] * a[k] + e[5] * a[k + 1] + e[9] * a[k + 2] + e[13]);
  }
  return low;
}));
/** The point (x, y, z) of `o`, in its own units, from where she stands: metres of the world. */
const at = (m, o, x = 0, y = 0, z = 0) => o.localToWorld(V(x, y, z).multiplyScalar(U)).sub(m.obj.position);
const way = (o, x, y, z) => V(x, y, z).transformDirection(o.matrixWorld);
const W = new THREE.Matrix4();
/** The point (x, y, z) of the `i`th of many; and whether it is there at all. */
const of = (m, o, i, x = 0, y = 0, z = 0) => { o.getMatrixAt(i, W); return o.localToWorld(V(x, y, z).multiplyScalar(U).applyMatrix4(W)).sub(m.obj.position); };
const there = (o, i) => { o.getMatrixAt(i, W); return Math.abs(W.determinant()) > 1e-6; };
const FROM = Object.entries(SK);
const flat = (v, x = 0, z = 0) => Math.hypot(v.x - x, v.z - z);
/** The point of her sting; and the middle of her. */
const point = (m) => at(m, m.model.parts.sting, 0, 0, -VESS.sting);
const soles = (m) => m.model.walk.legs.map((l) => at(m, l.foot).y - l.sole * BIG);
/** How far a wing is out to the side, tip from root, for each of the four. */
const spread = (m) => m.model.parts.wings.map(({ o, kind }) => { const n = VESS.span[kind === 'hind' ? 1 : 0] * (o === m.model.parts.wings[0].o || o === m.model.parts.wings[2].o ? 1 : -1); return Math.abs(of(m, o, 0, n).x - of(m, o, 0).x); });
const shapes = (m, o) => Array.from({ length: o.count }, (_, i) => i).filter((i) => there(o, i));

test('Vess-Kir is a hornet in a collar of written paper, with five points to her crown', () => {
  const [a, b] = [MONSTER_BUILDERS[VESSKIR](), MONSTER_BUILDERS[VESSKIR]()];
  const [one, two] = [meshes(a.root), meshes(b.root)];
  assert.ok(one.length < 60, `${one.length} meshes`);
  assert.ok(!JOINT_TYPES.includes(VESSKIR), 'her joints are her own');
  assert.equal(a.walk.legs.length, 6);
  assert.deepEqual([a.parts.wings.length, a.parts.barbs[0].count, a.parts.pages.count], [4, 5, PAGES]);
  // (Her train is two strips of cloth, each with its own bends.)
  assert.ok(one.filter((m, i) => m.geometry !== two[i].geometry).length <= 2, 'the carving is shared');
  assert.ok(a.fire !== b.fire, 'each has her own light');
  const p = a.parts;
  assert.ok([p.pages, p.blank, p.words, p.drops, p.combs].every((o) => !o.visible), 'and nothing is lying about');
});

test('with nobody there she stands on the floor with her wings folded; for a hunter she is in the air', () => {
  const m = vess('idle');
  until(m, 0);
  run(m, 4);
  for (const y of soles(m)) assert.ok(Math.abs(y) < 0.03, `a foot at ${y}`);
  assert.ok(spread(m).every((x) => x < 1.6), `folded: ${spread(m)}`);
  m.applyServerAnimState('chase');
  run(m, 1.2);
  let [low, high] = [9, -9];
  const tips = [];
  run(m, 2, { seen: () => { low = Math.min(low, ...soles(m)); high = Math.max(high, ...soles(m)); tips.push(of(m, m.model.parts.wings[0].o, 0, VESS.span[0]).y); } });
  assert.ok(low > 0.6 && high < 4.5, `her feet are ${low} to ${high} m up`);
  assert.ok(Math.max(...tips) - Math.min(...tips) > 5, 'and her wings go');
  let turns = 0;
  for (let i = 2; i < tips.length; i++) if ((tips[i] - tips[i - 1]) * (tips[i - 1] - tips[i - 2]) < 0) turns++;
  assert.ok(turns > 24, `${turns} turns of a wing in two seconds`);
  m.applyServerAnimState('idle');
  run(m, 1.6);
  for (const y of soles(m)) assert.ok(Math.abs(y) < 0.03, `and down again: ${y}`);
});

test('on the floor she walks on it: a foot that is down stays where it is', () => {
  const m = vess('wander');
  run(m, 0.5, { speed: 1.4 });
  const last = [];
  let [slid, steps] = [0, 0];
  run(m, 4, { speed: 1.4, seen: () => {
    m.model.walk.legs.forEach((l, i) => {
      const v = l.foot.getWorldPosition(V());
      const down = l.u === 1 && l.carried < 0.01;
      if (down && last[i]?.down) slid = Math.max(slid, Math.hypot(v.x - last[i].v.x, v.z - last[i].v.z) / DT);
      if (!down && last[i]?.down) steps++;
      last[i] = { v, down };
    });
  } });
  assert.ok(slid < 0.6, `slides ${slid} m/s`);
  assert.ok(steps >= 6, `${steps} steps`);
});

test('nothing of her goes through the floor, whatever she is about', () => {
  let i = 0;
  const watch = (name) => (m) => { if (++i % 5 === 0 && !m.vess?.threw) assert.ok(lowest(m) > -0.2, `${name}: ${lowest(m)}`); };
  for (const [name] of FROM) for (const hp of [1, 0.4]) attack(name, watch(name), { hp });
  for (const n of [1, 2, 3, 4]) { const m = vess('idle'); until(m, n); run(m, EVERY, { seen: watch(`habit ${n}`) }); }
  const m = vess('chase');
  run(m, 4, { speed: 4.2, seen: (q) => { q.yaw += 0.02; watch('turning')(q); } });
});

test('Dive and Skewer comes down the line sting first, with her tail right round under her', () => {
  let up = -9;
  let back = 9;
  attack('diveskewer', (m, s) => {
    if (s < 0) { up = Math.max(up, at(m, m.model.parts.body).y); back = Math.min(back, at(m, m.model.parts.body).z); }
    if (Math.abs(s - 0.05) < DT / 2) {
      const [tip, body] = [point(m), at(m, m.model.parts.body)];
      assert.ok(tip.z > body.z + 2 && tip.z > at(m, m.model.parts.head).z, `the point of it is before her: ${tip.z}, she is at ${body.z}`);
      assert.ok(tip.y < 2.1, `at the height of a hunter: ${tip.y}`);
      assert.ok(up > body.y + 1.4 && back < body.z - 1.5, 'she came down and forward to it');
    }
  });
});

test('Wingdrone has every page in the room going round her, and none where it does no harm', () => {
  const { r0, r } = SK.wingdrone;
  let most = 0;
  attack('wingdrone', (m, s) => {
    const { pages: o } = m.model.parts;
    if (s > 0.1 && s < 0.5) {
      assert.ok(o.visible);
      for (const i of shapes(m, o)) { const d = flat(of(m, o, i)); assert.ok(d > r0 - 0.2 && d < r + 0.2, `a page ${d} m out`); }
      most = Math.max(most, shapes(m, o).length);
    }
    if (s > 1.3) assert.ok(!o.visible, 'and then they are gone');
  });
  assert.ok(most > 30, `${most} pages`);
});

test('Venom Rain goes up from the point of her sting over her back, and comes down on the six places', () => {
  let over = false;
  attack('venomrain', (m, s) => {
    const { drops: o } = m.model.parts;
    if (s < -0.5 && s > -0.7) over ||= point(m).y > at(m, m.model.parts.crown).y + 0.6;
    if (Math.abs(s - 0.02) < DT / 2) {
      const { n, out } = SK.venomrain;
      assert.equal(shapes(m, o).length, n);
      for (let i = 0; i < n; i++) { const v = of(m, o, i); assert.ok(flat(v, Math.sin((i * Math.PI * 2) / n) * out, Math.cos((i * Math.PI * 2) / n) * out) < 0.05 && v.y < 1.2, `drop ${i} at ${v.toArray()}`); }
    }
    if (s > 0.4) assert.ok(!o.visible);
  });
  assert.ok(over, 'her tail is up over her own crown');
});

test('Barb Volley: the five points of her crown go down the five lines, and grow again', () => {
  const { spread: apart, l } = SK.barbvolley;
  attack('barbvolley', (m, s) => {
    const { barbs: [o], crown } = m.model.parts;
    const out = [0, 1, 2, 3, 4].map((i) => of(m, o, i));
    if (s < -0.05 || s > BARBS.grow[1] + 0.1) for (const v of out) assert.ok(v.distanceTo(at(m, crown)) < 1.3, `on her head at ${s}`);
    if (Math.abs(s - 0.6) < DT / 2) {
      const ways = out.map((v) => Math.atan2(v.x, v.z)).sort((a, b) => a - b);
      ways.forEach((a, i) => assert.ok(Math.abs(a - (i - 2) * apart) < 0.03, `line ${i} at ${a}`));
      for (const v of out) assert.ok(flat(v) > l * 0.7 && flat(v) < l, `${flat(v)} m out`);
      // Point down, and in the floor.
      for (let i = 0; i < 5; i++) { const tip = of(m, o, i, 0, 15, 0); assert.ok(tip.y < 0 && tip.y > -0.7, `the point of it at ${tip.y}`); }
    }
  });
});

test('Comb Drop brings the ceiling down on the place that was marked, and it breaks', () => {
  const { off, r } = SK.combdrop;
  let reached = -9;
  attack('combdrop', (m, s) => {
    const { combs: o } = m.model.parts;
    if (s < 0) reached = Math.max(reached, at(m, m.model.walk.legs[0].foot).y);
    if (s < -COMB_AT.from - DT || s > COMB_AT.gone[1] + DT) assert.ok(!o.visible, `at ${s}`);
    if (Math.abs(s - 0.4) < DT / 2) {
      assert.equal(shapes(m, o).length, o.count);
      for (const i of shapes(m, o)) assert.ok(flat(of(m, o, i), 0, off) < r, 'on the mark');
      assert.ok(Math.max(...shapes(m, o).map((i) => flat(of(m, o, i), 0, off))) > r * 0.6, 'and all over it');
    }
  });
  assert.ok(reached > 5, `she has hold of the ceiling: ${reached}`);
});

test('told something, she writes it down with her sting: the point of it goes along every line', () => {
  const m = vess('idle');
  until(m, 3);
  let [on, words] = [0, 0];
  const seen = [];
  run(m, EVERY, { seen: () => {
    const { words: o } = m.model.parts;
    const into = glance(m, m.t + 5, EVERY).into;
    if (into > 0.28 && into < 0.78 && m.vess.down) {
      on++;
      const tip = point(m);
      assert.ok(tip.y < 0.35 && tip.y > -0.1, `the point is on the floor: ${tip.y}`);
      const there_ = shapes(m, o).map((i) => of(m, o, i)).filter((v) => flat(v, tip.x, tip.z) < 0.9);
      if (there_.length) seen.push(1);
    }
    if (o.visible) words = Math.max(words, shapes(m, o).length);
  } });
  assert.ok(on > 200 && words === 24, `${on} frames, ${words} words`);
  assert.ok(seen.length > on * 0.9, 'and the last of what she has written is where her sting is');
  assert.ok(!m.model.parts.words.visible, 'it dries, and is gone');
});

test('she reads a page in her fore feet, and eats it', () => {
  const m = vess('idle');
  until(m, 2);
  const long = [];
  run(m, EVERY, { seen: () => {
    const { pages: o } = m.model.parts;
    const into = glance(m, m.t + 5, EVERY).into;
    if (into > 0.2 && into < 0.5) {
      assert.ok(o.visible && shapes(m, o).length === 1, 'one page');
      const v = of(m, o, 0);
      for (const l of m.model.walk.legs.slice(0, 2)) assert.ok(at(m, l.foot).distanceTo(v) < 1.3, `a foot ${at(m, l.foot).distanceTo(v)} m from it`);
    }
    if (into > 0.2 && into < 0.74) long.push(of(m, o, 0, 0, 0, 4).distanceTo(of(m, o, 0, 0, 0, -4)));
    if (into > 0.8) assert.ok(!o.visible, 'and there is no page');
  } });
  assert.ok(long[0] > 1.5 && long.at(-1) < long[0] * 0.2, `${long[0]} m of it, and ${long.at(-1)}`);
});

test('struck down she falls, her wings stop, and her pages come down on her: there is nothing on the last', () => {
  const m = vess('chase');
  run(m, 1);
  const { parts: p } = m.model;
  const high = at(m, p.body).y;
  Object.assign(m, { dead: true, deadT: 0, deadFlags: {}, deadSide: 1, hvy: 0, loot: [], keepBody: true });
  let last = [];
  const still = [];
  run(m, DONE.gone - 0.1, { seen: () => {
    const u = m.deadT;
    const now = p.wings.map(({ o }) => of(m, o, 0, 40));
    if (u > DONE.stops + 0.5) still.push(Math.max(...now.map((v, i) => v.distanceTo(last[i]) / DT)));
    last = now;
    if (u > 0.9) assert.ok(lowest(m) > -0.2, `at ${u}: ${lowest(m)}`);
    assert.equal(p.blank.visible, u > DONE.last[0]);
  } });
  assert.ok(at(m, p.body).y < high - 2.4, 'she is on the floor');
  assert.ok(Math.max(...still) < 0.6, `and her wings have stopped: ${Math.max(...still)}`);
  assert.ok(at(m, p.crown).distanceTo(at(m, p.head, ...VESS.crown)) > 1, 'her crown is off');
  assert.equal(shapes(m, p.pages).length, PAGES);
  // Every page lies on her or on the floor, and the most of them are on her.
  const over = Array.from({ length: PAGES }, (_, i) => of(m, p.pages, i)).filter((v) => v.y > 0.5).length;
  assert.ok(over > PAGES * 0.5, `${over} on her`);
  const [blank, body] = [at(m, p.blank), at(m, p.body)];
  assert.ok(flat(blank, body.x, body.z) < 1 && blank.y > body.y + 0.6, 'the blank one is on top of her');
  const colours = (o) => { const { array: a } = o.geometry.attributes.color; let dark = 0; for (let i = 0; i < a.length; i += 3) if (a[i] < 0.05) dark++; return dark; };
  assert.ok(colours(p.pages) > 0 && colours(meshes(p.blank)[0]) === 0, 'and has no word on it');
});

test('with nothing on it a body is there until its last act is over, and then it is dust', () => {
  for (const [type, { gone }] of [[VESSKIR, DONE], ['siccara', SICCARA_DONE], ['khezzik', KHEZZIK_DONE]]) {
    const m = vess('chase', { type });
    run(m, 0.5);
    Object.assign(m, { dead: true, deadT: 0, deadFlags: {}, deadSide: 1, hvy: 0, loot: null });
    while (!m.remove && m.deadT < 9) run(m, DT);
    assert.ok(m.deadT > gone + 0.8, `${type} is cleared away at ${m.deadT}, and goes at ${gone}`);
    assert.ok(m.obj.scale.x < BIG * 0.1, `${type} has gone: ${m.obj.scale.x}`);
  }
});
