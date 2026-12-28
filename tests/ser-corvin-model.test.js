import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import * as THREE from 'three';
import { GREAT_BOSSES } from '../src/data/greatBosses.js';
import { BACK, BREATHES, CORVIN_KIND, DONE, HURLS, RIDE, SADDLE, TRIES } from '../src/entities/serCorvin.js';
import { CORVIN_BONES, CORVIN_U as U, FACE_EYE, HINGE, NAPE, SWORD } from '../src/entities/serCorvinForm.js';
import { glance } from '../src/entities/beastMoves.js';
import { JOINT_TYPES } from '../src/entities/limbJoints.js';
import { Monster, MONSTER_BUILDERS } from '../src/entities/monsters.js';

const CORVIN = 'sercorvin';
const SK = GREAT_BOSSES[CORVIN].skills;
const DT = 1 / 60;
// He keeps World 1's time: here it runs with the frames.
const realNow = Date.now;
let clock = 1e9;
Date.now = () => clock;
after(() => { Date.now = realNow; });
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const quiet = () => new Proxy({}, { get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : () => ({ mesh: new THREE.Object3D() })) });
/** Ser Corvin as World 1 drives him, with nothing round him but flat ground and a hunter. */
function corvin(state = 'chase', { hp = 1, id = 'm1' } = {}) {
  const m = new Monster({
    scene: new THREE.Scene(), monsters: [], fx: quiet(), vfx: quiet(), audio: quiet(), hud: quiet(), time: 0,
    shake() {}, punch() {}, slowmo() {}, spawnProjectile() {}, screenOf: () => [0, 0, false],
    world: { heightAt: () => 0, isWater: () => false, resolve: () => false, playable: () => true, clampToZone: (x, z) => [x, z], realm: 'over', canStep: () => true },
    player: { pos: { x: 0, y: 0, z: 9 }, dead: false },
  }, CORVIN, 0, 0);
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
/** One of his attacks from its first moment until he is himself again: `seen(m, s)`, s seconds from the landing. */
function attack(name, seen, how) {
  const m = corvin('chase', how);
  run(m, 0.7);
  let s = -SK[name].wind;
  for (const [state, secs] of [[`${name}wind`, SK[name].wind], [name, SK[name].strike], ['recover', 0.55], ['chase', 1.2]]) {
    m.stateN++;
    m.applyServerAnimState(state);
    run(m, secs, { seen: () => seen(m, (s += DT)) });
  }
  return m;
}
/** Runs him on to the first stretch in which the habit `n` is what he does, by the dice every screen throws. */
function until(m, n) {
  const { every } = CORVIN_KIND.beat;
  let from = every;
  while (Math.floor(glance(m, from + 0.1, every).what * 0.999 * (CORVIN_KIND.habits.length + 1)) !== n) from += every;
  run(m, from - m.t);
  return every;
}
const meshes = (root) => { const out = []; root.traverse((o) => o.isMesh && out.push(o)); return out; };
const box = (o) => new THREE.Box3().setFromObject(o, true);
/** The point (x, y, z) of `o`, in its own units, from where he stands. */
const at = (m, o, x = 0, y = 0, z = 0) => o.localToWorld(V(x, y, z).multiplyScalar(U)).sub(m.obj.position);
const way = (o, x, y, z) => V(x, y, z).transformDirection(o.matrixWorld);
/** The hair he has it by; the middle of its brow; and the stump of its neck. */
const hair = (m) => at(m, m.model.parts.skull);
const brow = (m) => at(m, m.model.parts.skull, 0, FACE_EYE[1] + 2, 0);
const nape = (m) => at(m, m.model.parts.skull, 0, -NAPE, 0);
const neck = (m) => at(m, m.model.parts.body, ...CORVIN_BONES.neck);
const tip = (m) => at(m, m.model.parts.hand, 0, SWORD.tip);
const blade = (m) => way(m.model.parts.hand, 0, 1, 0);
const palm = (m, k) => at(m, m.model.parts[`hand${k}`], 0, -2.6, 0);
const fist = (m) => at(m, m.model.parts.handL);

test('Ser Corvin has fire for a head, and his own by the hair in his left hand, and his sword at his shoulder', () => {
  const [a, b] = [MONSTER_BUILDERS[CORVIN](), MONSTER_BUILDERS[CORVIN]()];
  const n = meshes(a.root).reduce((t, m) => t + m.geometry.index.count / 3, 0);
  assert.ok(n > 60000 && n < 84000, `${n} triangles`);
  assert.ok(!JOINT_TYPES.includes(CORVIN), 'his wrists and heels are his own');
  for (const k of ['blazeA', 'blazeB', 'skull', 'chin', 'cape', 'plumesL', 'plumesR', 'skirts', 'fistL', 'kindle', 'steed', 'crest', 'raven']) assert.ok(meshes(a.parts[k]).length, k);
  for (const k of ['kindle', 'steed', 'raven']) assert.ok(!a.parts[k].visible, `${k} is not to be seen until there is a reason`);
  const [one, two] = [meshes(a.root), meshes(b.root)];
  assert.ok(one.filter((m, i) => m.geometry !== two[i].geometry).length <= 4, 'the carving is shared');
  assert.ok(one.some((m) => m.material === a.fire) && a.fire !== b.fire, 'the light in him is his own');
  const m = corvin('idle');
  run(m, 1);
  const tall = box(m.model.parts.blazeA).max.y;
  assert.ok(tall > 5.8 && tall < 8.4, `${tall} m to the top of the fire`);
  assert.ok(blade(m).y > 0.9 && tip(m).y > tall, 'his sword is upright');
  for (const state of ['idle', 'chase']) {
    const o = corvin(state);
    const was = [];
    run(o, 1.2);
    run(o, 1, { speed: state === 'chase' ? 3 : 0, seen: () => was.push([hair(o).distanceTo(fist(o)), hair(o).y - brow(o).y, way(o.model.parts.skull, 0, 0, 1).z]) });
    assert.ok(was.every(([d]) => d < 0.4), `${state}: his hand is ${Math.max(...was.map((w) => w[0]))} m from the hair`);
    assert.ok(was.every(([, d, z]) => d > 0.2 && z > 0.7), `${state}: it hangs from it, and looks where he goes`);
  }
  const [low, high] = ['idle', 'chase'].map((s) => { const o = corvin(s); run(o, 1.5); return brow(o).y; });
  assert.ok(high > low + 0.7, `${low} m up on his rounds, and ${high} m for a hunter`);
});

test('for the charge a horse gets up under him, and rears with him on it, and is gone again', () => {
  const T = { up: 0, rears: 0, legs: 0, low: 9, sits: 0, point: 0, high: 0, after: null };
  const m = attack('riderthrust', (o, s) => {
    const { steed, hip } = o.model.parts;
    const k = 1 + s / SK.riderthrust.wind;
    if (k < 0) assert.ok(!steed.visible);
    if (steed.visible) T.low = Math.min(T.low, box(steed).min.y - o.y);
    if (k > RIDE.stands && s < RIDE.out - 0.05) {
      T.up++;
      T.sits = Math.max(T.sits, at(o, hip).distanceTo(at(o, steed, 0, 2.4, 0)));
      T.high = Math.max(T.high, at(o, hip).y);
    }
    if (k > 0.6 && k < 0.9) T.rears = Math.max(T.rears, way(steed, 0, 0, 1).y);
    if (Math.abs(s) < 0.02) T.point = Math.max(T.point, tip(o).z);
    if (s > RIDE.gone + 0.05 && T.after == null) T.after = !steed.visible;
  });
  assert.ok(T.up > 20 && T.high > SADDLE * U * 0.9, JSON.stringify(T));
  assert.ok(T.sits < 0.9, `he is ${T.sits} m off its back`);
  assert.ok(T.rears > 0.35, `${T.rears}`);
  assert.ok(T.low > -0.25, `it is ${T.low} m under the floor`);
  assert.ok(T.point > 5, `his point is ${T.point} m before him`);
  assert.ok(T.after, 'and it has gone');
  run(m, 0.6);
  for (const k of ['footL', 'footR']) assert.ok(Math.abs(box(m.model.parts[k]).min.y - m.y) < 0.15, `${k} is on the floor again`);
});

test('he whirls it twice round over him by the hair, and throws it where the ring is, and it comes back to his hand', () => {
  const T = { round: 0, over: 9, off: 0, lands: null, back: null, low: 9 };
  let last = null;
  const m = attack('skullfire', (o, s) => {
    const k = 1 + s / SK.skullfire.wind;
    const d = brow(o).sub(fist(o));
    if (k > HURLS.up && k < HURLS.thrown - 0.02) {
      const a = Math.atan2(d.x, d.z);
      if (last != null) T.round += Math.atan2(Math.sin(a - last), Math.cos(a - last));
      last = a;
      if (k > HURLS.up + 0.1) T.over = Math.min(T.over, fist(o).y - neck(o).y);
      T.off = Math.max(T.off, hair(o).distanceTo(fist(o)));
    }
    if (Math.abs(s) < 0.012) T.lands = hair(o);
    if (s > 0 && s < 0.7) T.low = Math.min(T.low, box(o.model.parts.skull).min.y - o.y);
    if (T.back == null && s > BACK.from && hair(o).distanceTo(fist(o)) < 0.4) T.back = s;
  });
  assert.ok(Math.abs(Math.abs(T.round) - 4 * Math.PI) < 1.5, `${T.round / Math.PI} half turns`);
  assert.ok(T.over > 0.1 && T.off < 0.4, `${T.over} m over his neck, ${T.off} m out of his hand`);
  assert.ok(Math.abs(T.lands.z - SK.skullfire.off) < 1 && T.lands.y < 3.2, `it lands at ${T.lands.toArray()}`);
  assert.ok(T.low > -0.1 && T.low < 0.5, `it stands ${T.low} m off the floor`);
  assert.ok(T.back > 0.4 && T.back < BACK.to + 0.15, `he has it again after ${T.back} s`);
  run(m, 0.5);
  assert.ok(hair(m).distanceTo(fist(m)) < 0.4 && m.model.parts.fistL.visible, 'and he has hold of it');
});

test('the flat one goes from one side of him to the other, level, at the height of a man', () => {
  const seen = [];
  let flat = 1;
  attack('hollowcut', (m, s) => {
    if (s < -0.24 || s > 0.16) return;
    seen.push(tip(m));
    if (Math.abs(tip(m).x) < 3) flat = Math.min(flat, 1 - Math.abs(blade(m).y));
  });
  const [right, left, far] = [Math.max(...seen.map((v) => v.x)), Math.min(...seen.map((v) => v.x)), Math.max(...seen.map((v) => v.z))];
  assert.ok(right > 4 && left < -3 && far > 6, `from ${right} to ${left}, ${far} m before him`);
  assert.ok(flat > 0.6, `${flat}`);
  assert.ok(seen.every((v) => v.y > 0.1 && v.y < 6), `${Math.min(...seen.map((v) => v.y))}`);
});

test('it breathes along his sword from the wings to the point, and the fire goes up the blade with it', () => {
  const T = { near: 0, gone: [9, -9], grows: [9, 0], jaw: 0 };
  attack('soulbrand', (m, s) => {
    const { hand, skull, kindle, chin } = m.model.parts;
    const k = 1 + s / SK.soulbrand.wind;
    if (k > BREATHES.from + 0.04 && k < BREATHES.to - 0.02) {
      const mouth = skull.localToWorld(V(0, HINGE[1] - 1.2, HINGE[2] + 4.6).multiplyScalar(U));
      const v = hand.worldToLocal(mouth).divideScalar(U);
      T.near = Math.max(T.near, Math.hypot(v.x, v.z));
      T.gone = [Math.min(T.gone[0], v.y), Math.max(T.gone[1], v.y)];
      T.jaw = Math.max(T.jaw, chin.rotation.x);
      if (kindle.visible) T.grows = [Math.min(T.grows[0], kindle.scale.y), Math.max(T.grows[1], kindle.scale.y)];
    }
    if (s > 0.9) assert.ok(!kindle.visible, 'and it goes off the end of it');
  });
  assert.ok(T.near < 15, `its mouth is ${T.near * U} m off the steel`);
  assert.ok(T.gone[1] - T.gone[0] > 14, `from ${T.gone[0]} to ${T.gone[1]} along it`);
  assert.ok(T.grows[0] < 0.2 && T.grows[1] > 0.85 && T.jaw > 0.4, JSON.stringify(T));
});

test('for the circle he puts it into the floor, down on one knee', () => {
  const T = { high: 0, down: 9, way: 0, hips: [0, 9], knee: 9 };
  attack('pyrecircle', (m, s) => {
    const y = at(m, m.model.parts.hip).y;
    if (s < -0.3) { T.high = Math.max(T.high, at(m, m.model.parts.hand).y); T.hips[0] = Math.max(T.hips[0], y); }
    if (s > 0.03 && s < 0.4) { T.down = Math.min(T.down, tip(m).y); T.way = Math.min(T.way, blade(m).y); T.hips[1] = Math.min(T.hips[1], y); for (const k of ['kneeL', 'kneeR']) T.knee = Math.min(T.knee, box(m.model.parts[k]).min.y - m.y); }
  });
  assert.ok(T.high > 5, `his fist is ${T.high} m up`);
  assert.ok(T.down < -0.05 && T.down > -1.2 && T.way < -0.85, `${T.down} m from the floor, ${T.way}`);
  assert.ok(T.knee > -0.12, `a knee of his is ${T.knee} m into it`);
  assert.ok(T.hips[1] < T.hips[0] - 0.8, `his hips go from ${T.hips[0]} to ${T.hips[1]} m`);
});

test('left alone he salutes, and keeps watch with it, and tries it on, and talks it over with himself', () => {
  const G = [{ up: 0, x: 9 }, { high: 0, yaw: [0, 0] }, { on: 9, free: 0, tips: 0, after: 9 }, { faces: 1, jaw: 0, near: 9 }];
  const see = [
    (m, h, g) => { if (h > 0.95) { g.up = Math.max(g.up, blade(m).y); g.x = Math.min(g.x, Math.abs(at(m, m.model.parts.hand, 0, 20).x)); } },
    (m, h, g) => { if (h < 0.95) return; g.high = Math.max(g.high, brow(m).y - neck(m).y); const x = way(m.model.parts.skull, 0, 0, 1).x; g.yaw = [Math.min(g.yaw[0], x), Math.max(g.yaw[1], x)]; },
    (m, h, g, u) => {
      const d = nape(m).distanceTo(neck(m));
      if (u > TRIES[1] + 0.02 && u < TRIES[3]) { g.on = Math.min(g.on, d); if (u > TRIES[2] + 0.06) g.free = Math.max(g.free, fist(m).distanceTo(hair(m))); }
      if (u > TRIES[3] && u < TRIES[4]) g.tips = Math.max(g.tips, 1 - way(m.model.parts.skull, 0, 1, 0).y);
      if (u > TRIES[5] + 0.06) g.after = Math.min(g.after, fist(m).distanceTo(hair(m)));
    },
    (m, h, g) => { if (h > 0.95) { g.faces = Math.min(g.faces, way(m.model.parts.skull, 0, 0, 1).z); g.jaw = Math.max(g.jaw, m.model.parts.chin.rotation.x); g.near = Math.min(g.near, brow(m).distanceTo(neck(m))); } },
  ];
  see.forEach((look, n) => {
    const m = corvin('idle');
    const every = until(m, n);
    const from = m.t;
    run(m, every, { seen: () => { if (m.fighting?.one === CORVIN_KIND.habits[n]) look(m, m.fighting.habit || 0, G[n], (m.t - from) / every); } });
  });
  assert.ok(G[0].up > 0.95 && G[0].x < 0.8, JSON.stringify(G[0]));
  assert.ok(G[1].high > 0.7 && G[1].yaw[0] < -0.5 && G[1].yaw[1] > 0.5, JSON.stringify(G[1]));
  assert.ok(G[2].on < 0.15 && G[2].free > 1 && G[2].tips > 0.25 && G[2].after < 0.45, JSON.stringify(G[2]));
  assert.ok(G[3].faces < -0.6 && G[3].jaw > 0.25, JSON.stringify(G[3]));
});

test('hard pressed, the fire on his neck stands higher', () => {
  const [well, hurt] = [1, 0.4].map((hp) => { const m = corvin('chase', { hp }); let h = 0; run(m, 2); run(m, 1, { seen: () => { h += m.model.parts.blazeA.scale.y / 60; } }); return h; });
  assert.ok(hurt > well + 0.2, `${well} and ${hurt}`);
});

test('dead, he kneels to his sword and has his head on, and this time it stays', () => {
  for (const side of [1, -1]) {
    const m = corvin('chase');
    run(m, 0.8);
    Object.assign(m, { dead: true, deadT: 0, deadFlags: {}, deadSide: side, hvy: 0, loot: [1] });
    const p = m.model.parts;
    const T = {};
    let low = 9;
    let off = 0;
    run(m, 6, { seen: () => {
      const u = m.deadT;
      const f = (k, ok) => { if (!(k in T) && ok) T[k] = +u.toFixed(2); };
      f('plants', blade(m).y < -0.97 && Math.abs(tip(m).y + m.obj.position.y - m.y) < 0.6);
      f('kneels', 'plants' in T && Math.min(...['kneeL', 'kneeR'].map((k) => box(p[k]).min.y - m.y)) < 0.2 && at(m, p.hip).y < 2.2);
      f('on', 'kneels' in T && nape(m).distanceTo(neck(m)) < 0.15);
      f('lets', 'on' in T && palm(m, 'L').distanceTo(brow(m)) > 1);
      f('flies', 'lets' in T && p.raven.visible && box(p.raven).min.y > brow(m).y + 0.4);
      f('out', 'flies' in T && m.model.fire.color.r < 0.1);
      if (u > 0.2) low = Math.min(low, ...['footL', 'footR', 'kneeL', 'kneeR'].map((k) => box(p[k]).min.y - m.y));
      if (u > DONE.on + 0.05) off = Math.max(off, nape(m).distanceTo(neck(m)));
    } });
    const order = ['plants', 'kneels', 'on', 'lets', 'flies', 'out'];
    for (const k of order) assert.ok(k in T, `side ${side}: ${k} of ${JSON.stringify(T)}`);
    order.forEach((k, i) => assert.ok(!i || T[k] >= T[order[i - 1]], `${order[i - 1]} and then ${k}: ${JSON.stringify(T)}`));
    assert.ok(low > -0.12, `he is ${low} m under the floor`);
    assert.ok(off < 0.25, `it is ${off} m off his neck`);
    assert.ok(T.out < m.lasts, `${m.lasts} s`);
  }
});
