import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import * as THREE from 'three';
import { GREAT_BOSSES } from '../src/data/greatBosses.js';
import { glance } from '../src/entities/beastMoves.js';
import { JOINT_TYPES } from '../src/entities/limbJoints.js';
import { Monster, MONSTER_BUILDERS } from '../src/entities/monsters.js';
import { DONE, FLARE, RAPS, WEE } from '../src/entities/lumivane.js';
import { LUMI } from '../src/entities/lumivaneForm.js';

/** Lumivane's body (src/entities/lumivaneForm.js) and how she moves (src/entities/lumivane.js). */
const LUMIVANE = 'lumivane';
const U = 0.05;
const { skills: SK, scale: BIG } = GREAT_BOSSES[LUMIVANE];
const EVERY = 12;
const DT = 1 / 60;
// She keeps World 1's time: here it runs with the frames.
const realNow = Date.now;
let clock = 1e9;
Date.now = () => clock;
after(() => { Date.now = realNow; });
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const quiet = () => new Proxy({}, { get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : () => ({ mesh: new THREE.Object3D() })) });
/** Lumivane as World 1 drives her, with nothing round her but flat ground and a hunter. */
function moth(state = 'chase', { hp = 1, id = 'm1' } = {}) {
  const m = new Monster({
    scene: new THREE.Scene(), monsters: [], fx: quiet(), vfx: quiet(), audio: quiet(), hud: quiet(), time: 0,
    shake() {}, punch() {}, slowmo() {}, spawnProjectile() {}, screenOf: () => [0, 0, false],
    world: { heightAt: () => 0, isWater: () => false, resolve: () => false, playable: () => true, clampToZone: (x, z) => [x, z], realm: 'over', canStep: () => true },
    player: { pos: { x: 0, y: 0, z: 9 }, dead: false },
  }, LUMIVANE, 0, 0);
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
function attack(name, seen, how) {
  const m = moth('chase', how);
  run(m, 0.9);
  let s = -SK[name].wind;
  for (const [state, secs] of [[`${name}wind`, SK[name].wind], [name, SK[name].strike], ['recover', 0.55], ['chase', 1.2]]) {
    m.stateN++;
    m.applyServerAnimState(state);
    run(m, secs, { seen: () => seen(m, (s += DT)) });
  }
  return m;
}
/** Runs her on to the first stretch in which the habit `n` is what she does, by the dice every screen throws. */
function until(m, n) {
  let from = EVERY;
  while (Math.floor(glance({ type: LUMIVANE, serverId: m.serverId, phase: 0 }, from + 0.1, EVERY).what * 0.999 * 5) !== n) from += EVERY;
  run(m, from - 5 - m.t);
}
const into = (m) => glance(m, m.t + 5, EVERY).into;
const near = (s, at) => Math.abs(s - at) < DT / 2;
const meshes = (root) => { const out = []; root.traverse((o) => o.isMesh && out.push(o)); return out; };
const shown = (o) => { for (let n = o; n; n = n.parent) if (!n.visible) return false; return true; };
const box = (o) => new THREE.Box3().setFromObject(o, true);
const W = new THREE.Matrix4();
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
/** The point (x, y, z) of the `i`th of many; and which of them are there at all. */
const of = (m, o, i, x = 0, y = 0, z = 0) => { o.getMatrixAt(i, W); return o.localToWorld(V(x, y, z).multiplyScalar(U).applyMatrix4(W)).sub(m.obj.position); };
const there = (o) => Array.from({ length: o.count }, (_, i) => i).filter((i) => { o.getMatrixAt(i, W); return Math.abs(W.determinant()) > 1e-6; });
const flat = (v, x = 0, z = 0) => Math.hypot(v.x - x, v.z - z);
const soles = (m) => m.model.walk.legs.map((l) => at(m, l.foot).y - l.sole * BIG);
/** The end of a fore wing, from where it is hinged; and the light in her lamp, and in one of her moons. */
const tip = (m, i = 0) => at(m, m.model.parts.wings[i].g, LUMI.span[0] * (i ? -1 : 1)).sub(at(m, m.model.parts.wings[i].g));
const burns = (m) => m.model.parts.flame.color;
const light = (m) => at(m, m.model.parts.lamp, 0, LUMI.lamp.light);

test('Lumivane is a moth with a moon on each of four wings, an old lamp, and small white ones about her', () => {
  const [a, b] = [MONSTER_BUILDERS[LUMIVANE](), MONSTER_BUILDERS[LUMIVANE]()];
  const [one, two] = [meshes(a.root), meshes(b.root)];
  assert.ok(one.length < 60, `${one.length} meshes`);
  assert.ok(!JOINT_TYPES.includes(LUMIVANE), 'her joints are her own');
  assert.equal(a.walk.legs.length, 6);
  const p = a.parts;
  assert.deepEqual([p.wings.length, p.feelers.length, p.tail.length, p.wee[0].count], [4, 2, 4, WEE]);
  assert.equal(new Set([...p.wings, ...b.parts.wings].map((w) => w.moon)).size, 8, 'every moon is lit by itself');
  assert.ok(one.filter((m, i) => m.geometry !== two[i].geometry).length <= 8, 'the carving is shared, but for what bends');
  assert.ok([p.dust, p.scales, p.beam, p.heart, p.halo, p.gale].every((o) => !o.visible), 'and nothing is lying about');
});

test('with nobody there she sits before her lamp, and it is on the floor; for a hunter she takes it up, and is in the air with it', () => {
  const m = moth('idle');
  until(m, 0);
  run(m, 4);
  for (const y of soles(m)) assert.ok(Math.abs(y) < 0.03, `a foot at ${y}`);
  const { lamp, head, wings, body } = m.model.parts;
  assert.ok(at(m, lamp).y < 0.1 && at(m, lamp).z > at(m, head).z + 0.5, 'the lamp is before her on the floor');
  assert.ok(wings.slice(0, 2).every((_, i) => Math.abs(tip(m, i).x) > 6 && tip(m, i).y < 0), 'her wings lie open');
  const low = at(m, body).y;
  m.applyServerAnimState('chase');
  run(m, 1.4);
  let [least, high, turns] = [9, -9, 0];
  const beats = [];
  run(m, 4, { speed: 2, seen: () => {
    least = Math.min(least, ...soles(m).slice(2));
    high = Math.max(high, at(m, body).y);
    beats.push(tip(m).y);
    for (const l of m.model.walk.legs.slice(0, 2)) assert.ok(at(m, l.foot).distanceTo(at(m, lamp, 0, LUMI.lamp.grip[1])) < 1.3, 'she has it by both sides');
  } });
  assert.ok(least > 0.4 && high < low + 5, `her feet ${least} m up, and she ${high}`);
  for (let i = 2; i < beats.length; i++) if ((beats[i] - beats[i - 1]) * (beats[i - 1] - beats[i - 2]) < 0) turns++;
  assert.ok(turns >= 8 && turns <= 20 && Math.max(...beats) - Math.min(...beats) > 6, `a slow stroke, and all the way: ${turns} turns, ${Math.max(...beats) - Math.min(...beats)} m`);
  m.applyServerAnimState('idle');
  run(m, 2.4);
  for (const y of soles(m)) assert.ok(Math.abs(y) < 0.03, `and down again: ${y}`);
  assert.ok(at(m, lamp).y < 0.1);
});

test('on the floor she walks on it, with the lamp in her fore feet: a foot that is down stays where it is', () => {
  const m = moth('wander');
  run(m, 1, { speed: 1.2 });
  const last = [];
  let [slid, steps] = [0, 0];
  run(m, 4, { speed: 1.2, seen: () => {
    m.model.walk.legs.forEach((l, i) => {
      if (i < 2) return;
      const v = l.foot.getWorldPosition(V());
      const down = l.u === 1 && l.carried < 0.01;
      if (down && last[i]?.down) slid = Math.max(slid, Math.hypot(v.x - last[i].v.x, v.z - last[i].v.z) / DT);
      if (!down && last[i]?.down) steps++;
      last[i] = { v, down };
    });
  } });
  assert.ok(slid < 0.6, `slides ${slid} m/s`);
  assert.ok(steps >= 4, `${steps} steps`);
});

test('nothing of her goes through the floor, whatever she is about', () => {
  let i = 0;
  const watch = (name) => (m) => { if (++i % 4 === 0) assert.ok(lowest(m) > -0.12, `${name}: ${lowest(m)}`); };
  for (const name of Object.keys(SK)) for (const hp of [1, 0.4]) attack(name, watch(name), { hp });
  for (const n of [1, 2, 3, 4]) { const m = moth('idle'); until(m, n); run(m, EVERY, { seen: watch(`habit ${n}`) }); }
  const m = moth('chase');
  run(m, 4, { speed: 3.6, seen: (q) => { q.yaw += 0.02; watch('turning')(q); } });
});

test('Dustveil: her wings shut over her back, and open, and all that is in them comes out as far as the mark', () => {
  const { r } = SK.dustveil;
  let [up, far] = [-9, 0];
  attack('dustveil', (m, s) => {
    const { dust: o } = m.model.parts;
    if (s < 0) up = Math.max(up, Math.min(tip(m, 0).y, tip(m, 1).y));
    if (near(s, 0.1)) assert.ok(Math.abs(tip(m).y) < 3 && Math.abs(tip(m).x) > 5, 'they are open');
    if (s > 0.1 && s < 0.9) {
      const out = there(o).map((i) => flat(of(m, o, i)));
      assert.ok(Math.max(...out) < r + 0.1, `dust ${Math.max(...out)} m out`);
      far = Math.max(far, ...out);
    }
    if (s < -0.7 || s > 1.6) assert.ok(!o.visible, `at ${s}`);
  });
  assert.ok(up > 5, `both of them over her back: ${up}`);
  assert.ok(far > r * 0.85, `${far} m of ${r}`);
});

test('Moonbeam: she holds the lamp out, and the beam goes from the glass of it to the end of the line, as wide as the line is', () => {
  const { w, l } = SK.moonbeam;
  let held = 0;
  attack('moonbeam', (m, s) => {
    const { beam, body, lamp } = m.model.parts;
    if (s > -0.3 && s < 0.4) held = Math.max(held, at(m, lamp).z - at(m, body).z);
    if (near(s, 0.3)) {
      assert.ok(at(m, beam).distanceTo(light(m)) < 0.05, 'it comes out of the lamp');
      const b = box(beam);
      assert.ok(Math.abs(b.max.z - l) < 0.6, `it ends at ${b.max.z}`);
      assert.ok(b.max.x - b.min.x > w * 0.8 && b.max.x - b.min.x < w * 1.2, `${b.max.x - b.min.x} m wide`);
      assert.ok(b.min.y > 0, 'and does not go into the floor');
    }
    if (s < -0.1 || s > 0.8) assert.ok(!beam.visible, `at ${s}`);
  });
  assert.ok(held > 2.4, `${held} m before her`);
});

test('Shower of Scales: seven of them come down off her wings, and lie flat on the seven places when it lands', () => {
  const { n, out, r } = SK.scaleshower;
  let top = 0;
  attack('scaleshower', (m, s) => {
    const { scales: o } = m.model.parts;
    if (s < -0.05 && o.visible) top = Math.max(top, ...there(o).map((i) => of(m, o, i).y));
    if (near(s, 0.05)) {
      assert.equal(there(o).length, n);
      for (let i = 0; i < n; i++) {
        const v = of(m, o, i);
        const a = (i * Math.PI * 2) / n;
        assert.ok(flat(v, Math.sin(a) * out, Math.cos(a) * out) < 0.1 && v.y < 0.4, `scale ${i} at ${v.toArray()}`);
        assert.ok(of(m, o, i, 0, 0, 10).sub(v).length() < r * 1.2, 'no bigger than the mark');
      }
    }
    if (s > 0.6) assert.ok(!o.visible);
  });
  assert.ok(top > 5, `from ${top} m up`);
});

test('Gustwings: both wings behind her, and then before her, and the wind goes no further than the mark', () => {
  const { w, l } = SK.gustwings;
  let [back, fore, far, wide] = [-9, 9, 0, 0];
  attack('gustwings', (m, s) => {
    const { gale: o } = m.model.parts;
    if (s < -0.05) back = Math.max(back, tip(m).y);
    if (s > 0 && s < 0.2) fore = Math.min(fore, tip(m).y);
    if (!o.visible) return;
    for (const i of there(o)) for (const x of [-18, 0, 18]) { const v = of(m, o, i, x, 1, x ? 0 : 20); far = Math.max(far, v.z); wide = Math.max(wide, Math.abs(v.x)); }
  });
  assert.ok(back > 3 && fore < -1.5, `from ${back} to ${fore}`);
  assert.ok(far > l * 0.8 && far < l + 0.2, `${far} m of ${l}`);
  assert.ok(wide > w * 0.4 && wide < w / 2 + 0.1, `${wide} m to each side, of ${w / 2}`);
});

test('Lanternburst: she is shut round the lamp, and opens; and the light runs from where it begins to where it stops', () => {
  const { r0, r } = SK.lanternburst;
  let [shut, last] = [9, 0];
  attack('lanternburst', (m, s) => {
    const { halo } = m.model.parts;
    if (s < 0 && s > -0.3) shut = Math.min(shut, Math.max(Math.abs(tip(m, 0).x), Math.abs(tip(m, 1).x)));
    if (!halo.visible) return;
    const out = Math.abs(at(m, halo, 20).length());
    assert.ok(out > r0 - 0.2 && out < r, `at ${s} it is ${out} m out`);
    assert.ok(out >= last - 1e-6, 'and never back');
    last = out;
    if (near(s, 0.05)) assert.ok(tip(m).y > 0, 'she is open');
    assert.ok(s <= FLARE.dims[1] + DT);
  });
  assert.ok(shut < 3.6, `her wings are ${shut} m to the side`);
  assert.ok(last > r - 0.6, `it gets to ${last} m`);
});

test('hurt badly the lamp goes out; and then it is her own light in it, and that is blue', () => {
  const m = moth('chase');
  run(m, 0.6);
  assert.ok(burns(m).r > 0.6 && burns(m).b < burns(m).r * 1.2, 'oil');
  m.hp = m.maxHp * 0.4;
  let dark = 9;
  run(m, 2, { seen: () => { dark = Math.min(dark, burns(m).b); } });
  assert.ok(dark < 0.45, `it goes down to ${dark}`);
  assert.ok(burns(m).b > burns(m).r * 2, `and is hers: ${burns(m).toArray()}`);
});

test('left alone she knocks at the glass with her head, and the lamp rocks; or tries it with her tongue', () => {
  const m = moth('idle');
  until(m, 1);
  const gap = () => at(m, m.model.parts.head, 0, 0, 8).distanceTo(light(m));
  const [on, off] = [[], []];
  let rock = 0;
  run(m, EVERY, { seen: () => {
    rock = Math.max(rock, Math.abs(m.model.parts.lamp.rotation.x));
    if (RAPS.some((a) => Math.abs(into(m) - a) < 0.006)) on.push(gap());
    else if (into(m) > 0.44 && into(m) < 0.48) off.push(gap());
  } });
  assert.ok(Math.min(...on) < 1.4 && Math.max(...on) < Math.min(...off) - 0.5, `her head is ${Math.max(...on)} m from it, and ${Math.min(...off)}`);
  assert.ok(rock > 0.05, `it rocks ${rock}`);
  const q = moth('idle');
  until(q, 2);
  const tongue = [];
  run(q, EVERY, { seen: () => { if (into(q) > 0.34 && into(q) < 0.62) tongue.push(at(q, q.model.parts.straw, 0, 0, LUMI.straw).sub(light(q))); } });
  assert.ok(tongue.length > 100 && tongue.every((v) => v.length() < 0.7), 'the end of it is at the glass');
  assert.ok(Math.max(...tongue.map((v) => v.y)) - Math.min(...tongue.map((v) => v.y)) > 0.3, 'and goes up and down it');
});

test('and she draws a feeler through her foot; or shivers, and shows all four of them', () => {
  const m = moth('idle');
  until(m, 3);
  const along = [];
  run(m, EVERY, { seen: () => {
    if (into(m) < 0.2 || into(m) > 0.78) return;
    const foot = at(m, m.model.walk.legs[0].foot);
    const on = Array.from({ length: 20 }, (_, i) => at(m, m.model.parts.feelers[0], i * 0.2, i, 0.6).distanceTo(foot));
    assert.ok(Math.min(...on) < 0.7, `${Math.min(...on)} m from it`);
    along.push(on.indexOf(Math.min(...on)));
  } });
  assert.ok(Math.max(...along) - Math.min(...along) >= 8, 'from one end of it to the other');
  const q = moth('idle');
  until(q, 4);
  let [up, dust] = [-9, 0];
  run(q, EVERY, { seen: () => { up = Math.max(up, tip(q).y); if (q.model.parts.dust.visible) dust = Math.max(dust, there(q.model.parts.dust).length); } });
  assert.ok(up > 3 && dust > 20, `her wings go up ${up} m, and ${dust} grains come off them`);
});

test('struck down she comes down as a leaf does, goes to the lamp, and it goes out; and the small ones settle on her until she is white', () => {
  const m = moth('chase');
  run(m, 1.4);
  const { parts: p } = m.model;
  const high = at(m, p.body).y;
  Object.assign(m, { dead: true, deadT: 0, deadFlags: {}, deadSide: 1, hvy: 0, loot: [], keepBody: true });
  const [sides, went, lit] = [[], [], []];
  let i = 0;
  run(m, DONE.gone - 0.05, { seen: () => {
    const u = m.deadT;
    if (u < DONE.down) sides.push(at(m, p.body).x);
    if (u > DONE.down && u < DONE.creeps[1]) went.push(at(m, p.body).z);
    const n = p.wings.filter((w) => w.moon.color.r > 0.2).length;
    if (lit.at(-1) !== n) lit.push(n);
    if (++i % 3 === 0) assert.ok(lowest(m) > -0.12, `at ${u}: ${lowest(m)}`);
    if (u < DONE.out - 0.3) assert.ok(Math.max(...burns(m).toArray()) > 0.1, `the lamp is alight at ${u}`);
  } });
  assert.ok(Math.max(...sides) > 0.3 && Math.min(...sides) < -0.1, `to and fro: ${Math.min(...sides)} to ${Math.max(...sides)}`);
  assert.ok(at(m, p.body).y < high - 1.6, 'she is on the floor');
  assert.ok(went.at(-1) > went[0] + 0.5, `and goes ${went.at(-1) - went[0]} m to it on her feet`);
  assert.ok(m.model.walk.legs.slice(0, 2).some((l) => at(m, l.foot).distanceTo(at(m, p.lamp)) < 1.6), 'she has a foot to the glass');
  assert.ok(burns(m).r < 0.1, 'it is out');
  assert.deepEqual(lit, [4, 3, 2, 1, 0], 'and her moons went out one after another');
  // They are on her, every one, and all over her.
  const down = there(p.wee[0]).map((n) => of(m, p.wee[0], n));
  assert.equal(down.length, WEE);
  for (const v of down) assert.ok(v.y > 0.3 && v.y < 4, `one at ${v.toArray()}`);
  assert.ok(Math.max(...down.map((v) => v.x)) > 4 && Math.min(...down.map((v) => v.x)) < -4 && Math.min(...down.map((v) => v.z)) < -2.4);
  assert.ok(m.model.mat.emissive.b > 0.05);
});
