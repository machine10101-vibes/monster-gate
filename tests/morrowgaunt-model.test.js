import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { Monster } from '../src/entities/monsters.js';
import { MORROW_SCALE, buildMorrowgaunt, wayOf } from '../src/entities/morrowgaunt.js';
import { POINTS, STAG } from '../src/entities/morrowgauntForm.js';
import { MORROW_SKILLS } from '../src/data/morrowgaunt.js';

/** Morrowgaunt's body (src/entities/morrowgauntForm.js) and how he moves (src/entities/morrowgaunt.js). */
const U = 0.05;
const DT = 1 / 60;
const quiet = () => new Proxy({}, { get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : () => ({ mesh: new THREE.Object3D() })) });
const boss = (stateN = 1) => {
  const game = {
    scene: new THREE.Scene(), monsters: [], fx: quiet(), vfx: quiet(), audio: quiet(), hud: quiet(), time: 0,
    shake() {}, punch() {}, slowmo() {}, spawnProjectile() {}, screenOf: () => [0, 0, false],
    world: { heightAt: () => 0, isWater: () => false, resolve: () => false, playable: () => true, clampToZone: (x, z) => [x, z], realm: 'over', canStep: () => true },
    player: { pos: { x: 0, y: 0, z: 14 }, dead: false },
  };
  const m = new Monster(game, 'morrowgaunt', 0, 0);
  return Object.assign(m, { spawnT: 0, yaw: 0, vyaw: 0, prevYaw: 0, phase: 0, serverAuthoritative: true, serverId: 'den_morrowgaunt', stateN });
};
// What he does when left alone goes by World 1's clock, so the clock here is the test's own, and goes on with the frames.
let clock = 1_700_000_000_000;
function told(m, state, seconds, each, speed = 0) {
  const real = Date.now;
  Date.now = () => clock;
  try {
    if (state) {
      m.stateN++;
      m.applyServerAnimState(state);
    }
    for (let i = 0; i < Math.round(seconds / DT); i++) {
      clock += DT * 1000;
      m.t += DT;
      m.z += speed * DT;
      m.animate(DT, 14);
      m.obj.updateMatrixWorld(true);
      each?.(i * DT);
    }
  } finally {
    Date.now = real;
  }
}
const V = (...a) => new THREE.Vector3(...a);
const at = (g, x = 0, y = 0, z = 0) => V(x * U, y * U, z * U).applyMatrix4(g.matrixWorld);
const box = (g) => new THREE.Box3().setFromObject(g, true);
/** The points of his crown and the end of his muzzle, in the world. */
const crown = (m) => [1, -1].flatMap((side) => POINTS.map(([x, y, z]) => at(m.model.parts.head, side * x, y, z)));
const muzzle = (m) => at(m.model.parts.head, 0, -3, 26);
/** Blow `name` as World 1 tells it, from a stand. `each` is told how far into the strike it is (below 0 while he winds up). */
function blow(name, each, m = boss()) {
  told(m, 'chase', 0.5);
  const S = MORROW_SKILLS[name];
  told(m, `${name}wind`, S.wind, (t) => each?.(m, t - S.wind));
  told(m, name, S.strike, (t) => each?.(m, t), name === 'charge' ? 20 : 0);
  told(m, 'recover', 0.8, (t) => each?.(m, S.strike + t));
  return m;
}

test('a stag of bone, bronze and fire on four hooves, his crown over all of it', () => {
  const [a, b] = [buildMorrowgaunt(), buildMorrowgaunt()];
  assert.ok(a.tris > 100000 && a.tris < 130000, `triangles ${a.tris}`);
  assert.notEqual(a.mat, b.mat, 'a hit flash on one must not light the others');
  const p = a.parts;
  assert.notEqual(p.fire, b.parts.fire, 'nor one that dies put the others out');
  assert.deepEqual([a.walk.legs.length, p.antlers.length, p.blaze.length, p.lanterns.length, p.shrouds.length, p.pall.length, p.ears.length], [4, 2, 2, 4, 4, 2, 2]);
  a.root.updateMatrixWorld(true);
  for (const L of a.walk.legs) {
    const sole = L.toes ? at(L.toes).y - L.ball : at(L.foot).y - L.sole;
    assert.ok(Math.abs(sole) < 0.02, `hoof ${sole.toFixed(3)} m off the ground`);
  }
  // As big as the ground his blows are marked out on expects of him, and wider across the antlers than anywhere.
  const size = box(a.root).getSize(V()).multiplyScalar(MORROW_SCALE);
  assert.ok(size.y > 13 && size.y < 17 && size.x > 9 && size.x < 13, `${size.toArray().map((n) => n.toFixed(1))} m`);
  const wide = (o) => box(o).getSize(V()).x;
  assert.ok(box(p.head).getSize(V()).x > 3 * wide(p.rump), 'his crown');
  // He burns in his ribs, his eyes and every lantern; his crown is not alight until he rages.
  for (const g of [p.body, p.head, ...p.lanterns]) assert.ok(g.children.some((o) => o.isMesh && o.material === p.fire));
  assert.ok(p.blaze.every((g) => !g.visible));
});

test('five blows, and his crown goes through the floor in none of them', () => {
  const seen = {};
  for (const name of Object.keys(MORROW_SKILLS)) {
    const s = (seen[name] = { low: 9, left: 9, right: -9, ahead: -9, hooves: 0, down: 9, gape: 0, lamps: 0, crown: 99 });
    blow(name, (m, u) => {
      const c = crown(m);
      const z = m.obj.position.z;
      s.low = Math.min(s.low, ...c.map((q) => q.y), muzzle(m).y);
      s.gape = Math.max(s.gape, m.model.parts.jaw.rotation.x);
      const [l, r] = m.model.walk.legs.map((L) => at(L.foot).y - L.sole * MORROW_SCALE);
      if (u < 0) s.hooves = Math.max(s.hooves, Math.min(l, r));
      if (u > 0 && u < 0.3) s.down = Math.min(s.down, Math.max(l, r));
      if (u > -0.15 && u < 0.35) {
        const mid = muzzle(m);
        s.left = Math.min(s.left, mid.x);
        s.right = Math.max(s.right, mid.x);
        s.ahead = Math.max(s.ahead, ...c.map((q) => q.z - z));
        s.crown = Math.min(s.crown, c.reduce((n, q) => n + q.y, 0) / c.length);
      }
      if (u < -0.1) s.lamps = Math.max(s.lamps, ...m.model.parts.lanterns.map((g) => { const [a, b] = [at(g), at(g, 0, -STAG.lamp)]; return Math.hypot(a.x - b.x, a.z - b.z); }));
    });
    assert.ok(seen[name].low > -0.15, `${name}: ${seen[name].low.toFixed(2)} m from the floor`);
  }
  const { sweep, stamp, charge, toll, bellow } = seen;
  assert.ok(sweep.right - sweep.left > 3.5 && sweep.ahead > 5, `he mows from ${sweep.left.toFixed(1)} to ${sweep.right.toFixed(1)} m, ${sweep.ahead.toFixed(1)} m out`);
  assert.ok(stamp.hooves > 2 && stamp.down < 0.15, `both hooves ${stamp.hooves.toFixed(1)} m up, and down: ${stamp.down.toFixed(2)}`);
  assert.ok(charge.crown < 0.62 * toll.crown + 3 && charge.ahead > 6, `his crown is down in front of him: ${charge.crown.toFixed(1)}, ${charge.ahead.toFixed(1)}`);
  assert.ok(toll.lamps > 0.5, `he rings his lanterns: ${toll.lamps.toFixed(2)}`);
  assert.ok(bellow.gape > 0.4 && bellow.gape > toll.gape + 0.1, `his jaws are wide: ${bellow.gape.toFixed(2)}`);
});

test('he mows either way, the way the dice say, the same on every screen', () => {
  const ways = Array.from({ length: 40 }, (_, n) => wayOf({ serverId: 'den_morrowgaunt', type: 'morrowgaunt', blow: { n } }));
  assert.ok(ways.includes(1) && ways.includes(-1));
  assert.deepEqual(ways, Array.from({ length: 40 }, (_, n) => wayOf({ serverId: 'den_morrowgaunt', type: 'morrowgaunt', blow: { n } })));
  // Two charges and two sweeps later a second screen has him where the first has.
  const place = () => {
    clock = 1_700_000_000_000;
    const m = blow('sweep', null, boss(7));
    return muzzle(m).toArray().map((v) => +v.toFixed(4));
  };
  assert.deepEqual(place(), place());
});

test('as he charges he leaves a few ghosts behind him, apart from each other, and they go when he does', () => {
  const m = boss();
  let most = 0;
  blow('charge', () => { most = Math.max(most, m.ghosts?.length || 0); }, m);
  assert.ok(most >= 2 && most <= 5, `${most} ghosts`);
  told(m, 'chase', 1.2);
  assert.ok(!m.ghosts?.length, 'they fade');
  const n = m.game.scene.children.length;
  told(m, 'chargewind', MORROW_SKILLS.charge.wind);
  told(m, 'charge', 0.6, null, 20);
  assert.ok(m.game.scene.children.length > n);
  m.dispose();
  assert.ok(!m.ghosts, 'and nothing is left when he is taken off the screen');
});

test('below half his health his crown is alight', () => {
  const m = boss();
  told(m, 'chase', 1);
  const { blaze, fire } = m.model.parts;
  assert.ok(blaze.every((g) => !g.visible));
  const was = fire.color.g;
  m.hp = m.maxHp * 0.4;
  told(m, null, 2);
  assert.ok(blaze.every((g) => g.visible) && fire.color.g > was, `${was} to ${fire.color.g}`);
});

test('left alone he grazes, thrashes the ground, listens and bells, his lanterns hanging from his crown', () => {
  const m = boss();
  const s = { low: 9, high: 0, turn: 0, gape: 0, still: 9, deep: 9 };
  told(m, 'idle', 2);
  told(m, null, 150, () => {
    const { head, jaw, lanterns } = m.model.parts;
    const nose = muzzle(m);
    s.low = Math.min(s.low, nose.y);
    s.high = Math.max(s.high, nose.y);
    s.turn = Math.max(s.turn, Math.abs(nose.x - at(head).x));
    s.gape = Math.max(s.gape, jaw.rotation.x);
    s.still = Math.min(s.still, ...lanterns.map((g) => { const [a, b] = [at(g), at(g, 0, -STAG.lamp)]; return Math.hypot(a.x - b.x, a.z - b.z); }));
    s.deep = Math.min(s.deep, ...lanterns.map((g) => at(g, 0, -STAG.lamp).y), nose.y);
  });
  assert.ok(s.low < 2 && s.high > 7, `his muzzle goes from ${s.low.toFixed(1)} to ${s.high.toFixed(1)} m`);
  assert.ok(s.turn > 0.8 && s.gape > 0.3, `he looks about him and bells: ${s.turn.toFixed(2)}, ${s.gape.toFixed(2)}`);
  assert.ok(s.still < 0.05, `when he is still a lantern hangs straight down: ${s.still.toFixed(3)}`);
  assert.ok(s.deep > -0.05, `and nothing goes through the floor: ${s.deep.toFixed(2)}`);
});

test('he rears to call the hunt, and is on his four feet again after it', () => {
  const m = boss();
  told(m, 'chase', 0.5);
  m.serverSp = [0, 0, 0, 0, 8, 1];
  let up = 0;
  told(m, 'palehuntwind', 1.2, () => { up = Math.max(up, Math.min(...m.model.walk.legs.slice(0, 2).map((L) => at(L.foot).y))); });
  assert.ok(m.special, 'World 1 says he casts');
  assert.ok(up > 2, `both hooves ${up.toFixed(1)} m up`);
  told(m, 'palehunt', 1.4);
  told(m, 'chase', 1.6);
  for (const L of m.model.walk.legs.slice(0, 2)) assert.ok(at(L.foot).y - L.sole * MORROW_SCALE < 0.3);
});

test('struck down he goes to his knees, then over on his side, his crown and his legs on the floor and his fire out', () => {
  for (const side of [1, -1]) {
    const m = boss();
    told(m, 'chase', 0.5);
    const { body, rump, head, fire } = m.model.parts;
    const lit = fire.color.g;
    const stood = at(body).y;
    Object.assign(m, { dead: true, deadT: 0, deadFlags: {}, deadSide: side, hvy: 0, loot: [1] });
    let deep = 9;
    let turned = 0;
    let last = null;
    for (let i = 0; i < 220; i++) {
      m.deadAnim(DT);
      m.obj.updateMatrixWorld(true);
      if (i % 6 === 0) deep = Math.min(deep, box(m.obj).min.y);
      // On his knees: his shoulders are lower than his quarters.
      if (i === 57) assert.ok(at(body).y < stood - 1.2 && at(body).y < at(rump).y, `${at(body).y} under ${at(rump).y}`);
      const n = muzzle(m);
      if (last && i > 150) turned = Math.max(turned, n.distanceTo(last) / DT);
      last = n;
    }
    assert.ok(deep > -0.45, `no part of him goes into the floor: ${deep.toFixed(2)}`);
    assert.ok(turned < 8, `his head comes to rest: ${turned.toFixed(1)} m/s`);
    const up = V(0, 1, 0).transformDirection(body.matrixWorld);
    assert.ok(Math.abs(up.x) > 0.9 && Math.abs(up.y) < 0.4, `he lies on his side: ${up.toArray().map((n) => n.toFixed(2))}`);
    assert.ok(Math.min(...crown(m).map((q) => q.y)) < 0.5 && at(head).y < 2.5, 'his head is propped on his crown');
    assert.ok(fire.color.g < lit * 0.3, 'his fire is out');
  }
});
