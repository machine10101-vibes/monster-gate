import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import * as THREE from 'three';
import { GREAT_MOBS } from '../src/data/greatMobs.js';
import { BEAD, CHAIN, CUP, ACOLYTE_U as U } from '../src/entities/bloodAcolyteForm.js';
import { strokeOf } from '../src/entities/blow.js';
import { JOINT_TYPES } from '../src/entities/limbJoints.js';
import { Monster, MONSTER_BUILDERS } from '../src/entities/monsters.js';
import { serverAnimState, strokesOf } from '../src/entities/serverAnim.js';

const TYPE = 'bloodacolyte';
const DT = 1 / 60;
// The dial behind his head goes by World 1's clock: here it runs with the frames.
const realNow = Date.now;
let clock = 1e9;
Date.now = () => clock;
after(() => { Date.now = realNow; });
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const quiet = () => new Proxy({}, { get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : () => ({ mesh: new THREE.Object3D() })) });
/** What the effects are told to throw up: every spark as [x, y, z, colour]. */
const hears = () => {
  const emit = [];
  return { emit, fx: new Proxy({}, { get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : (...a) => { if (k === 'emit') emit.push([a[0], a[1], a[2], a[6]]); return { mesh: new THREE.Object3D() }; }) }) };
};
/** An Acolyte as World 1 drives him, with nothing round him but flat ground and a hunter. */
function acolyte(state = 'idle', { fx = quiet(), id = 'm1', spawnProjectile = () => {} } = {}) {
  const m = new Monster({
    scene: new THREE.Scene(), monsters: [], fx, vfx: quiet(), audio: quiet(), hud: quiet(), time: 0,
    shake() {}, punch() {}, slowmo() {}, spawnProjectile, screenOf: () => [0, 0, false],
    world: { heightAt: () => 0, isWater: () => false, resolve: () => false, playable: () => true, clampToZone: (x, z) => [x, z], realm: 'over', canStep: () => true },
    player: { pos: { x: 0, y: 0, z: 9 }, dead: false },
  }, TYPE, 0, 0);
  Object.assign(m, { spawnT: 0, yaw: 0, vyaw: 0, prevYaw: 0, phase: 0, t: 0, serverAuthoritative: true, serverId: id, stateN: 1 });
  m.applyServerAnimState(state);
  return m;
}
function run(m, secs, { speed = 0, seen = () => {} } = {}) {
  for (let s = 0; s < secs - 1e-6; s += DT) {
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
const meshes = (root) => {
  const out = [];
  root.traverse((o) => o.isMesh && out.push(o));
  return out;
};
const at = (o) => o.getWorldPosition(V());
const boxOf = (o) => new THREE.Box3().setFromObject(o, true);
/** The lowest of all of him that is to be seen. */
const lowest = (m) => {
  let low = 9;
  m.obj.traverseVisible((o) => { if (o.isMesh) low = Math.min(low, boxOf(o).min.y); });
  return low - m.y;
};
const way = (o, x, y, z) => V(x, y, z).transformDirection(o.matrixWorld);
const on = (o, x, y, z) => o.localToWorld(V(x, y, z).multiplyScalar(U));
/** Where his left palm is, the mouth of the cup, and his own. */
const palm = (m) => on(m.model.parts.handL, 0, -2, 0);
const lip = (m) => on(m.model.parts.hand, 0, CUP.lip, 0);
const mouth = (m) => on(m.model.parts.head, 0, 1, 4);
/** What the hands of the dial say, as turns from twelve, the way a clock goes. */
const long = (m) => -m.model.parts.minute.rotation.z / (Math.PI * 2);
const short = (m) => -m.model.parts.hour.rotation.z / (Math.PI * 2);
/** The number of one of his throws in a row of them, and that throw from its first moment: `seen(m, s)` each frame, s seconds from its leaving. */
function cast(kind, seen, { rest = 0, ...more } = {}) {
  const wind = 0.8;
  let n = 2;
  while (strokeOf({ type: TYPE, serverId: 'm1', blow: { n } }, strokesOf(TYPE)) !== kind) n++;
  const m = acolyte('chase', more);
  run(m, 1);
  let s = -wind;
  const each = () => seen(m, (s += DT));
  m.stateN = n;
  m.applyServerAnimState('windup');
  assert.equal(m.state, serverAnimState(TYPE, 'windup', kind));
  run(m, wind, { seen: each });
  m.stateN++;
  m.applyServerAnimState('attack');
  run(m, 0.35, { seen: each });
  if (rest) {
    m.stateN++;
    m.applyServerAnimState('recover');
    run(m, rest, { seen: each });
  }
  return m;
}
const kill = (m, side = 1) => Object.assign(m, { dead: true, deadT: 0, deadFlags: {}, deadSide: side, hvy: 0, loot: [1] });

test('he is a priest in red to the floor, with a cup, a bead of blood over his palm, and a dial of silver behind his head', () => {
  const [a, b] = [MONSTER_BUILDERS[TYPE](), MONSTER_BUILDERS[TYPE]()];
  const tris = meshes(a.root).reduce((n, m) => n + m.geometry.index.count / 3, 0);
  assert.ok(tris > 36000 && tris < 46000, `${tris} triangles`);
  for (const k of ['skirts', 'dial', 'hour', 'minute', 'orb', 'chainA', 'chainB', 'sleeveL', 'sleeveR']) assert.ok(a.parts[k], k);
  assert.equal(a.parts.drops.length, 5);
  assert.equal(meshes(a.parts.body)[0].geometry, meshes(b.parts.body)[0].geometry, 'they share the carving');
  assert.notEqual(a.fire, b.fire, 'and each has a light of his own');
  assert.ok(!JOINT_TYPES.includes(TYPE));
  const m = acolyte();
  run(m, 1);
  const p = m.model.parts;
  const top = boxOf(p.dial).max.y;
  assert.ok(top > 4 && top < GREAT_MOBS[TYPE].plateY, `the dial stands ${top} m up, under his name at ${GREAT_MOBS[TYPE].plateY}`);
  assert.ok(boxOf(p.dial).max.z < at(p.head).z + 0.1, 'behind him');
  const hem = boxOf(p.skirts);
  assert.ok(hem.min.y > -0.02 && hem.min.y < 0.2, `his robe comes to ${hem.min.y} m of the floor`);
});

test('the blood stands over his palm and never on it, the cup is level, its chain is as long as it is, and his sleeves hang', () => {
  for (const [state, speed] of [['idle', 0], ['wander', 1], ['chase', 3]]) {
    const m = acolyte(state);
    run(m, 1.5, { speed });
    const p = m.model.parts;
    run(m, 5, { speed, seen: () => {
      const d = at(p.orb).distanceTo(palm(m));
      if (!(m.fighting.habit > 0)) {
        assert.ok(p.orb.visible && d > BEAD * U * 1.9 && d < 0.55, `${state}: ${d} m over his palm`);
        assert.ok(at(p.orb).y > palm(m).y + 0.1, `${state}: over it`);
        assert.ok(way(p.hand, 0, 1, 0).y > 0.93, `${state}: the cup stands at ${way(p.hand, 0, 1, 0).y}`);
        for (const k of ['sleeveL', 'sleeveR']) assert.ok(way(p[k], 0, -1, 0).y < -0.6, `${state}: ${k} hangs at ${way(p[k], 0, -1, 0).y}`);
      }
      const [A, B] = [p.chainA, p.chainB].map((o) => on(o, 0, -CHAIN.half, 0));
      assert.ok(A.distanceTo(B) < 0.02, `${state}: the two ends of the chain are ${A.distanceTo(B)} m apart`);
      for (const o of [p.chainA, p.chainB]) assert.ok(o.scale.y > 0.97 && o.scale.y < 1.03, `${state}: it is ${o.scale.y} as long as it is`);
    } });
  }
});

test('it is midnight, and it stays midnight: the long hand tries, and only goes round, once, for a throw', () => {
  const m = acolyte('chase');
  let most = 0;
  run(m, 6, { speed: 1, seen: () => { most = Math.max(most, Math.abs(long(m)), Math.abs(short(m))); } });
  assert.ok(most > 0.002 && most < 0.012, `it gets ${most * 60} minutes on`);
  for (const kind of [0, 1]) {
    let [was, turned, landed] = [0, 0, null];
    cast(kind, (o, s) => {
      const now = long(o);
      if (s < 0) assert.ok(now > was - 0.012, `and it never goes back: ${was} to ${now}`);
      if (s < -0.02) turned = Math.max(turned, now);
      if (s > 0.02 && landed == null) landed = now;
      was = now;
    });
    assert.ok(turned > 0.9 && turned < 1.02, `round ${turned} times`);
    assert.ok(Math.abs(landed) < 0.04, `and at twelve as it goes: ${landed}`);
  }
});

test('he sends it off his palm or flings it out of the cup, and what is thrown leaves from there', () => {
  assert.equal(strokesOf(TYPE), 2);
  for (const kind of [0, 1]) {
    const seen = [];
    const shots = [];
    let left = null;
    cast(kind, (m, s) => {
      const p = m.model.parts;
      seen.push({ s, palm: palm(m), lip: lip(m), cup: way(p.hand, 0, 1, 0), bead: p.orb.visible, big: p.orb.scale.x, drops: p.drops.filter((o) => o.visible).length });
      if (s > -0.02 && !left) left = at(p.gun);
    }, { spawnProjectile: (o) => shots.push(o) });
    assert.equal(shots.length, 1);
    const [o] = shots;
    assert.equal(o.kind, 'bloodbolt');
    assert.ok(V(o.x, o.y, o.z).distanceTo(left) < 0.9, `from where it was: ${[o.x, o.y, o.z]}, ${left.toArray()}`);
    const [drawn, end] = [seen.filter((q) => q.s > -0.3 && q.s < -0.2), seen.filter((q) => q.s > 0 && q.s < 0.16)];
    const [far, near] = [(all, k) => Math.max(...all.map((q) => q[k].z)), (all, k) => Math.min(...all.map((q) => q[k].z))];
    if (kind === 0) {
      assert.ok(far(end, 'palm') - near(drawn, 'palm') > 0.8, `his hand goes out ${far(end, 'palm') - near(drawn, 'palm')} m`);
      assert.ok(drawn.at(-1).big > 1.25 && seen.some((q) => q.s < -0.2 && q.drops > 2), `it is fed: ${drawn.at(-1).big} as big`);
      assert.ok(Math.min(...end.map((q) => q.cup.y)) > 0.75, 'and not a drop out of the cup');
    } else {
      assert.ok(!drawn.at(-1).bead, 'what was over his palm is in the cup');
      assert.ok(Math.max(...end.map((q) => q.cup.z)) > 0.75, `its mouth to the front of him: ${Math.max(...end.map((q) => q.cup.z))}`);
      assert.ok(far(end, 'lip') - near(drawn, 'lip') > 0.7, `it goes out ${far(end, 'lip') - near(drawn, 'lip')} m`);
    }
    assert.ok(end.filter((q) => q.s > 0.03).every((q) => !q.bead), 'and it is gone');
  }
});

test('more of it climbs over out of the cup, and in two seconds there is as much as there was', () => {
  for (const kind of [0, 1]) {
    const T = {};
    const p0 = [];
    const m = cast(kind, (o, s) => {
      const p = o.model.parts;
      const n = p.drops.filter((d) => d.visible);
      if (s > 0.05 && n.length && !T.drops) { T.drops = s; p0.push(at(n[0]).distanceTo(lip(o)), way(p.hand, 0, 1, 0).y); }
      if (s > 0.05 && p.orb.visible && !T.bead) T.bead = s;
      if (s > 0.05 && p.orb.visible && p.orb.scale.x > 0.9 && !T.full) T.full = s;
      if (T.full && s > T.full + 0.1) assert.equal(n.length, 0, `${s} s`);
    }, { rest: 2.4 });
    assert.ok(T.drops > 0.3 && T.drops < T.bead && T.bead < T.full && T.full < 1.9, JSON.stringify(T));
    assert.ok(p0[0] < 0.35, `out of the cup: ${p0[0]} m from its mouth`);
    assert.ok(m.model.parts.orb.scale.x > 0.88);
  }
});

test('left alone he hushes the clock, and drinks, and sends the blood round his head, and shakes it out over the floor', () => {
  const { emit, fx } = hears();
  const m = acolyte('idle', { fx });
  const p = m.model.parts;
  const did = [0, 0, 0, 0];
  const G = { late: 0, back: 1, lips: 9, sip: 9, tips: 1, sides: [0, 0, 0, 0], near: 9, spilt: 0, level: 1 };
  let n0 = 0;
  run(m, 260, { seen: () => {
    const n = m.fighting?.habit > 0.95 ? m.model.kind.habits.indexOf(m.fighting.one) : -1;
    const fresh = emit.length - n0;
    n0 = emit.length;
    if (n < 0) return;
    did[n]++;
    if (n === 0) {
      G.late = Math.max(G.late, long(m));
      if (G.late > 0.06) G.back = Math.min(G.back, long(m));
      G.lips = Math.min(G.lips, on(p.handL, 0, -4, 0).distanceTo(mouth(m)));
    }
    if (n === 1) G.sip = Math.min(G.sip, lip(m).distanceTo(mouth(m)));
    if (n === 2) {
      const d = at(p.orb).sub(at(p.head)).applyAxisAngle(V(0, 1, 0), -m.yaw);
      G.near = Math.min(G.near, Math.hypot(d.x, d.z));
      G.sides[0] = Math.max(G.sides[0], d.x);
      G.sides[1] = Math.max(G.sides[1], -d.x);
      G.sides[2] = Math.max(G.sides[2], d.z);
      G.sides[3] = Math.max(G.sides[3], -d.z);
    }
    if (n === 3) {
      G.tips = Math.min(G.tips, way(p.hand, 0, 1, 0).y);
      G.spilt += fresh;
    }
  } });
  assert.ok(did.every((n) => n > 60), `${did} frames of each`);
  assert.ok(G.late > 0.06 && G.late < 1 / 12 + 0.012 && G.back < 0.012, `it gets to ${G.late * 60} minutes past, and goes back to ${G.back * 60}`);
  assert.ok(G.lips < 0.45, `his finger comes to ${G.lips} m of his mouth`);
  assert.ok(G.sip < 0.35, `and the cup to ${G.sip} m`);
  assert.ok(G.sides.every((d) => d > 0.7) && G.near > 0.6, `it goes ${G.sides} m each way round his head, and no nearer it than ${G.near}`);
  assert.ok(G.tips < 0.75 && G.spilt > 20, `the cup tips to ${G.tips}, and ${G.spilt} drops fly`);
});

test('struck, the blood is shaken and still never touches him', () => {
  const m = acolyte('idle');
  run(m, 1);
  m.stateN++;
  m.applyServerAnimState('stagger');
  run(m, 1.2, { seen: () => assert.ok(at(m.model.parts.orb).distanceTo(palm(m)) > BEAD * U * 1.7, `${at(m.model.parts.orb).distanceTo(palm(m))} m`) });
});

test('dead, it strikes one: his hands go to dust, the robe goes down empty, and the dial rolls off and rings round till it lies', () => {
  for (const side of [1, -1]) {
    const { emit, fx } = hears();
    const m = acolyte('chase', { fx });
    run(m, 1);
    const p = m.model.parts;
    kill(m, side);
    const T = {};
    let [low, was, whirls, far] = [9, 0, 0, 0];
    const n0 = emit.length;
    run(m, 4, { seen: () => {
      const u = m.deadT;
      const f = (k, ok) => { if (!(k in T) && ok) T[k] = +u.toFixed(2); };
      whirls = Math.max(whirls, long(m));
      if (u < 1.2) assert.ok(long(m) > was - 0.02, `it goes on, not back: ${was} to ${long(m)}`);
      was = long(m);
      f('bead', !p.orb.visible);
      f('one', short(m) > 1 / 12 - 0.002);
      f('kneels', at(p.body).y - m.y < 1.5);
      f('cup', boxOf(p.hand).min.y - m.y < 0.05);
      f('hands', !p.handL.visible && !p.handR.visible);
      f('empty', boxOf(p.head).max.y - m.y < 1);
      f('lies', Math.abs(way(p.dial, 0, 0, 1).y) > 0.995);
      f('cold', m.model.fire.color.r < 0.1);
      if (u > 2.4) far = Math.max(far, Math.hypot(at(p.dial).x - m.x, at(p.dial).z - m.z));
      if (u > 0.1) low = Math.min(low, lowest(m));
    } });
    assert.ok(T.bead < 1 && T.kneels < T.one + 0.1 && T.one < T.hands && T.hands < T.empty + 0.3 && T.empty < T.lies && T.lies < 4 && T.cold < 3.2, JSON.stringify(T));
    assert.ok(whirls > 6.98 && Math.abs(whirls - 7) < 0.03, `seven times round, to twelve: ${whirls}`);
    assert.ok(low > -0.1, `side ${side}: ${low} m under the floor`);
    assert.ok(emit.length - n0 > 40, `and what he was blows away: ${emit.length - n0}`);
    const robe = Math.max(...[p.body, p.head, p.skirts].map((o) => boxOf(o).max.y)) - m.y;
    assert.ok(robe < 0.95, `the robe lies ${robe} m high`);
    assert.ok(boxOf(p.dial).min.y - m.y > -0.03 && boxOf(p.dial).min.y - m.y < 0.05, `the dial is on the floor: ${boxOf(p.dial).min.y - m.y}`);
    assert.ok(far > 1 && far < 3.2, `${far} m off`);
    assert.ok(boxOf(p.hand).min.y - m.y > -0.05 && boxOf(p.hand).max.y - m.y < 0.9, 'and so is the cup');
    assert.ok(boxOf(p.chainB).max.y - m.y < 0.6, `with its half of the chain: ${boxOf(p.chainB).max.y - m.y}`);
    assert.ok(m.lasts > 3.9, `${m.lasts} s`);
  }
});
