import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import * as THREE from 'three';
import { GREAT_BOSSES } from '../src/data/greatBosses.js';
import { GREAT_KITS } from '../src/data/greatKits.js';
import { glance } from '../src/entities/beastMoves.js';
import { JOINT_TYPES } from '../src/entities/limbJoints.js';
import { Monster, MONSTER_BUILDERS } from '../src/entities/monsters.js';
import { BATS, DEEP, DONE, DROPS, FLARES, PALMS, PEEPS, PERCH, REAPS, RINGS, SNUFFS, SPEARS, STORM, SUNSETS, VALDRIC_KIND } from '../src/entities/valdric.js';
import { CLOAK, SWORD, VALDRIC_U as U } from '../src/entities/valdricForm.js';

const DUKE = 'sunlessduke';
const { skills: SK, scale: BIG } = GREAT_BOSSES[DUKE];
const DT = 1 / 60;
// He keeps World 1's time: here it runs with the frames.
const realNow = Date.now;
let clock = 1e9;
Date.now = () => clock;
after(() => { Date.now = realNow; });
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const quiet = () => new Proxy({}, { get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : () => ({ mesh: new THREE.Object3D() })) });
/** The Duke as World 1 drives him, with nothing round him but flat ground and a hunter. */
function duke(state = 'chase', { hp = 1, id = 'm1' } = {}) {
  const m = new Monster({
    scene: new THREE.Scene(), monsters: [], fx: quiet(), vfx: quiet(), audio: quiet(), hud: quiet(), time: 0,
    shake() {}, punch() {}, slowmo() {}, spawnProjectile() {}, screenOf: () => [0, 0, false],
    world: { heightAt: () => 0, isWater: () => false, resolve: () => false, playable: () => true, clampToZone: (x, z) => [x, z], realm: 'over', canStep: () => true },
    player: { pos: { x: 0, y: 0, z: 9 }, dead: false },
  }, DUKE, 0, 0);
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
  const m = duke('chase', how);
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
  const { every } = VALDRIC_KIND.beat;
  let from = every;
  while (Math.floor(glance(m, from + 0.1, every).what * 0.999 * (VALDRIC_KIND.habits.length + 1)) !== n) from += every;
  run(m, from - m.t);
  return every;
}
const meshes = (root) => { const out = []; root.traverse((o) => o.isMesh && out.push(o)); return out; };
const shown = (o) => { for (let n = o; n; n = n.parent) if (!n.visible) return false; return true; };
/** The point (x, y, z) of `o`, in its own units, from where he is. */
const at = (m, o, x = 0, y = 0, z = 0) => o.localToWorld(V(x, y, z).multiplyScalar(U)).sub(m.obj.position);
const way = (o, x, y, z) => V(x, y, z).transformDirection(o.matrixWorld);
/** Where each of the many of `o` that are there to be seen is, from where he is. */
const each = (m, o) => {
  if (!shown(o)) return [];
  const w = new THREE.Matrix4();
  return Array.from({ length: o.count }, (_, i) => { o.getMatrixAt(i, w); return w.getMaxScaleOnAxis() < 0.01 ? null : o.localToWorld(V().setFromMatrixPosition(w)).sub(m.obj.position); }).filter(Boolean);
};
/** The lowest of what is there of a mesh that bends, and the furthest it goes from him. */
const ends = (m, mesh) => {
  const v = V();
  let [low, far] = [9, 0];
  for (let i = 0; i < mesh.geometry.attributes.position.count; i += 7) {
    mesh.getVertexPosition(i, v);
    mesh.localToWorld(v).sub(m.obj.position);
    low = Math.min(low, v.y);
    far = Math.max(far, Math.hypot(v.x, v.z));
  }
  return { low, far };
};
const flat = (v) => Math.hypot(v.x, v.z);

/** How high the sun is over his waist, in his units. */
const sunUp = (m) => (at(m, m.model.parts.sun).y - at(m, m.model.parts.body).y) / U / BIG;
const size = (o) => o.getWorldScale(V()).y / BIG;

test('the Duke has a black sun behind his head, a cage at his breast, a hand that is not gloved, and a cloak that is asleep', () => {
  const [a, b] = [MONSTER_BUILDERS[DUKE](), MONSTER_BUILDERS[DUKE]()];
  const [one, two] = [meshes(a.root), meshes(b.root)];
  assert.ok(one.length < 60, `${one.length} meshes`);
  assert.ok(!JOINT_TYPES.includes(DUKE), 'his wrists and heels are his own');
  assert.deepEqual([...a.bats.map((o) => o.count), a.beads.count, a.spears.count, a.flares.count, a.beams.count], [BATS, BATS, SK.impaling.n * DROPS, SK.impaling.n * SPEARS, FLARES, SK.lastsunset.arms]);
  assert.ok(one.filter((m, i) => m.geometry !== two[i].geometry).length <= 6, `the carving is shared: ${one.filter((m, i) => m.geometry !== two[i].geometry).length}`);
  assert.ok(a.fire !== b.fire && a.mat !== b.mat, 'each has his own light');
  const m = duke('idle');
  run(m, 1);
  const p = m.model.parts;
  for (const k of ['crown', 'hair', 'ruff', 'cloak', 'cage', 'door', 'hour', 'black', 'coronaA', 'coronaB', 'hand']) assert.ok(shown(meshes(p[k])[0]), k);
  for (const o of [p.moon, p.day, p.fistL, m.model.beads, m.model.spears, m.model.flares, m.model.beams]) assert.ok(!shown(o));
  const [sun, head] = [at(m, p.sun), at(m, p.head)];
  assert.ok(sun.z < head.z - 1.4 && sun.y > head.y + 0.8 && Math.abs(sun.x - head.x) < 0.4, `the sun ${sun.toArray()}, his head ${head.toArray()}`);
  assert.ok(at(m, p.hour).distanceTo(at(m, p.cage, 0, -3.4, 0)) < 0.05, 'the hour he kept is in its cage');
  const bats = each(m, m.model.bats[0]);
  assert.equal(bats.length, BATS);
  assert.ok(bats.every((v) => v.z < at(m, p.hip).z && v.y > 0.15 && v.y < at(m, p.hip).y + 0.2), 'they are along the bottom of his cloak');
});

test('he walks, and the cloak goes after him and never through the floor; some of them wake for a run', () => {
  for (const [state, speed] of [['idle', 0], ['wander', 1.2], ['chase', 3.6]]) {
    const m = duke(state);
    const T = { low: 9, back: [], bats: 9, out: 0, i: 0 };
    run(m, 4, { speed, seen: (o) => {
      if (o.t < 0.8) return;
      const p = o.model.parts;
      T.back.push(p.cloakMeshes[0].morphTargetInfluences[0]);
      const b = each(o, o.model.bats[0]);
      T.bats = Math.min(T.bats, ...b.map((v) => v.y));
      T.out = Math.max(T.out, b.filter((v) => v.y > at(o, p.body).y).length);
      if (T.i++ % 6 === 0) T.low = Math.min(T.low, ...p.cloakMeshes.map((q) => ends(o, q).low));
    } });
    assert.ok(T.low > 0.02, `${state}: the hem at ${T.low}`);
    assert.ok(T.bats > 0.1, `${state}: the lowest of them at ${T.bats}`);
    const back = T.back.reduce((a, b) => a + b, 0) / T.back.length;
    if (speed > 3) { assert.ok(back > 0.4, `${state}: ${back}`); assert.ok(T.out >= 3 && T.out < BATS / 3, `${state}: ${T.out} of them out`); } else assert.equal(T.out, 0, `${state}: all asleep`);
  }
});

test('the sun is as high behind him as he is well', () => {
  const [well, half, ill] = [1, 0.5, 0.1].map((hp) => { const m = duke('idle', { hp }); run(m, 1.5); return sunUp(m); });
  assert.ok(well > half + 5 && half > ill + 4 && ill > 6, `${well}, ${half}, ${ill}`);
  const m = duke('idle', { hp: 0.4 });
  let out = 0;
  run(m, 3, { seen: (o) => { out = Math.max(out, each(o, o.model.bats[0]).filter((v) => v.y > at(o, o.model.parts.body).y).length); } });
  assert.ok(out > BATS / 4, `half way, ${out} of them are awake`);
});

test('struck, some of them go up, and come back', () => {
  const m = duke('chase');
  run(m, 1);
  const out = () => each(m, m.model.bats[0]).filter((v) => v.distanceTo(at(m, m.model.parts.cloak, 0, CLOAK.low + 10, 0)) > 3.3).length;
  assert.equal(out(), 0);
  Object.assign(m, { hitT: 0.34, flashDir: V(0, 0, -1) });
  let most = 0;
  run(m, 0.6, { seen: () => { m.hitT = Math.max(0, m.hitT - DT); most = Math.max(most, out()); } });
  assert.ok(most >= 3, `${most}`);
  run(m, 1.5);
  assert.equal(out(), 0, 'all home');
});

test('at duskfall the sun goes up with his sword and into the floor where the blow is, and the night runs out from there', () => {
  const { off, r } = SK.duskfall;
  const T = { up: 0, tip: 0, down: 9, low: 9, far: 0, out: 0, gone: false };
  const m = attack('duskfall', (o, s) => {
    const p = o.model.parts;
    if (s < -0.17) { T.up = Math.max(T.up, sunUp(o)); T.tip = Math.max(T.tip, at(o, p.hand, 0, SWORD.tip, 0).y); }
    if (s > 0 && s < 0.09 && shown(p.sun)) { const v = at(o, p.sun); T.down = Math.min(T.down, Math.hypot(v.x, v.z - off)); T.low = Math.min(T.low, v.y); }
    if (s > 0 && s < 0.5) T.blade = Math.min(T.blade ?? 9, at(o, p.hand, 0, SWORD.tip, 0).y);
    if (s > 0.12 && s < 0.6 && !shown(p.sun)) T.gone = true;
    for (const v of each(o, o.model.flares)) { T.far = Math.max(T.far, Math.hypot(v.x, v.z - off)); T.out = Math.max(T.out, each(o, o.model.flares).length); }
  });
  assert.ok(T.up > 44 && T.tip > 13, `the sun ${T.up} up, the sword ${T.tip} m`);
  assert.ok(T.down < 0.3 && T.low < 1.8, `down: ${T.down} m from the place, ${T.low} m up`);
  assert.ok(T.blade < 0.4, `the point of it at ${T.blade}`);
  assert.ok(T.gone && T.out > FLARES * 0.8, 'it is set');
  assert.ok(T.far > r * 0.9 && T.far < r * 1.02, `${T.far} m, for ${r}`);
  run(m, 1);
  assert.ok(size(m.model.parts.sun) > 0.9 && sunUp(m) > 24, 'and it comes up again');
});

test('he reaps from his right hand to his left, in front of him and not over his head', () => {
  const T = { x: [], front: 0, high: -9, far: 0 };
  attack('crimsonreap', (m, s) => {
    const p = m.model.parts;
    if (s > -0.24 && s < 0.12) {
      const tip = at(m, p.hand, 0, SWORD.tip, 0);
      T.x.push(tip.x);
      T.front = Math.max(T.front, tip.z);
      T.high = Math.max(T.high, at(m, p.hand, 0, 30, 0).y - at(m, p.head, 0, 14, 0).y);
    }
    for (const v of each(m, m.model.flares)) if (v.z > 0) T.far = Math.max(T.far, flat(v));
  });
  // (Out to his right first, and then across.)
  const across = T.x.slice(T.x.indexOf(Math.max(...T.x)));
  assert.ok(across[0] > 8 && across.at(-1) < -6 && across.length > 10, `from ${across[0]} to ${across.at(-1)}`);
  assert.ok(across.every((x, i) => !i || x < across[i - 1] + 0.05), 'and never back');
  assert.ok(T.front > 8 && T.high < 0, `${T.front} m before him; ${T.high}`);
  assert.ok(Math.abs(REAPS * U * BIG - SK.crimsonreap.l) < 0.01 && T.far > SK.crimsonreap.l * 0.85 && T.far < SK.crimsonreap.l, `${T.far} m, for ${SK.crimsonreap.l}`);
});

test('for the storm there is nobody there but bats, as high as he is, and then there is', () => {
  const T = { there: [], bats: 9, high: 0, wide: 0 };
  const m = attack('batstorm', (o, s) => {
    const { base } = o.model.fighter;
    if (s < -0.4 || s > STORM.there + 0.05) assert.ok(base.visible, `he is there at ${s}`);
    if (s > STORM.gone + 0.02 && s < STORM.comes - 0.02) {
      T.there.push(base.visible || shown(o.model.parts.sun) || shown(o.model.parts.hour));
      const b = each(o, o.model.bats[0]);
      T.bats = Math.min(T.bats, b.length);
      T.high = Math.max(T.high, ...b.map((v) => v.y));
    }
  });
  assert.ok(T.there.length > 20 && !T.there.some(Boolean), 'nothing of him, nor his sun, nor what he keeps');
  assert.ok(T.bats === 9 || T.bats === BATS, `${T.bats}`);
  assert.ok(T.high > 7, `${T.high} m high`);
  assert.ok(m.model.fighter.base.scale.x > 0.999 && size(m.model.parts.sun) > 0.9, 'and he is himself');
  run(m, 1.5);
  assert.equal(each(m, m.model.bats[0]).filter((v) => v.y > at(m, m.model.parts.body).y).length, 0, 'and they are asleep');
});

test('he takes hold of the moon, and it comes down where the game means', () => {
  const { off, r, wind } = SK.bloodmoon;
  const T = { high: 0, at: null, shut: null, far: 0, reach: 0 };
  const m = attack('bloodmoon', (o, s) => {
    const p = o.model.parts;
    if (s < -0.35) T.high = Math.max(T.high, at(o, p.moon).y);
    if (Math.abs(s + 0.4 * wind) < DT) T.reach = at(o, p.handL).y - at(o, p.head, 0, 8, 0).y;
    if (Math.abs(s + 0.08) < DT / 1.9) T.shut = shown(p.fistL) && !p.openL.some(shown);
    if (s > 0 && s < 0.05 && shown(p.moon)) T.at = at(o, p.moon);
    for (const v of each(o, o.model.flares)) T.far = Math.max(T.far, Math.hypot(v.x, v.z - off));
  });
  assert.ok(T.high > 14 && T.reach > 0.6, `the moon ${T.high} m up, his hand ${T.reach} over his eyes`);
  assert.ok(T.shut, 'he has it');
  assert.ok(Math.hypot(T.at.x, T.at.z - off) < 0.3 && T.at.y < 4.5, `it falls at ${T.at.toArray()}, for ${off}`);
  assert.ok(T.far > r * 0.9 && T.far < r * 1.05, `${T.far} m, for ${r}`);
  assert.ok(!shown(m.model.parts.moon) && shown(m.model.parts.openL[0]), 'and there is no moon');
});

test('he bleeds on the floor, it runs to the eight places, and it comes up iron in every one', () => {
  const T = { pools: 0, up: 0, tall: 0, out: 0 };
  const m = attack('impaling', (o, s) => {
    const spots = GREAT_KITS[DUKE].spots('impaling', 0, 0, 0);
    if (s < -0.02) assert.equal(each(o, o.model.spears).length, 0, 'not yet');
    if (s > -0.08 && s < -0.03) { const b = each(o, o.model.beads); T.pools = Math.max(T.pools, spots.filter((c) => b.some((v) => Math.hypot(v.x - c.x, v.z - c.z) < 1)).length); }
    if (s > 0.2 && s < 0.7) {
      const w = each(o, o.model.spears);
      T.up = Math.max(T.up, w.length);
      for (const v of w) T.out = Math.max(T.out, Math.min(...spots.map((c) => Math.hypot(v.x - c.x, v.z - c.z) / c.r)));
    }
  });
  assert.equal(T.pools, SK.impaling.n, 'it gets to all of them');
  assert.equal(T.up, SK.impaling.n * SPEARS);
  assert.ok(T.out > 0.3 && T.out < 0.8, `inside what is marked: ${T.out}`);
  run(m, 1);
  assert.ok(!shown(m.model.spears) && !shown(m.model.beads), 'and it goes back');
});

test('he takes the sun in his hand and shuts it, and the dark goes out from him to where the game says', () => {
  const { r0, r, wind } = SK.eclipse;
  const T = { hand: 9, size: 9, dark: [], far: 0, first: null };
  const m = attack('eclipse', (o, s) => {
    const p = o.model.parts;
    const k = 1 + s / wind;
    if (k > SNUFFS.front && k < 0.95) { T.hand = Math.min(T.hand, at(o, p.sun).distanceTo(at(o, p.handL))); T.size = Math.min(T.size, size(p.sun)); }
    if (s > 0.08 && s < SNUFFS.back[0]) T.dark.push(shown(p.sun) || !shown(p.fistL));
    if (s > 0.02) { const v = each(o, o.model.flares).map(flat); if (v.length) { T.first ??= Math.max(...v); T.far = Math.max(T.far, ...v); } }
  });
  assert.ok(T.hand < 2 && T.size < 0.4, `${T.hand} m from his palm, ${T.size} of itself`);
  assert.ok(T.dark.length > 20 && !T.dark.some(Boolean), 'it is out, and his hand is shut on it');
  assert.ok(Math.abs(RINGS[0] * U * BIG - r0) < 0.01 && Math.abs(RINGS[1] * U * BIG - r) < 0.01);
  assert.ok(T.first < r0 + 1.4 && T.far > r - 1 && T.far < r + 0.2, `from ${T.first} to ${T.far}`);
  run(m, 1.5);
  assert.ok(size(m.model.parts.sun) > 0.9, 'and it is lit again');
});

test('for the last of the light the cage is open, it is over his hand, he cannot look, and it goes five ways', () => {
  const { arms, wind } = SK.lastsunset;
  const T = { over: [], door: 0, away: 9, beams: 0, home: 9 };
  const m = attack('lastsunset', (o, s) => {
    const p = o.model.parts;
    const k = 1 + s / wind;
    if (k > SUNSETS.up + 0.1 && s < 0.8) { T.over.push(at(o, p.hour).y - at(o, p.handL).y); T.door = Math.min(T.door, p.door.rotation.y); }
    if (s > 0 && s < 0.6) { T.away = Math.min(T.away, way(p.head, 0, 0, 1).dot(at(o, p.hour).sub(at(o, p.head)).normalize())); T.beams = Math.max(T.beams, each(o, o.model.beams).length); }
    if (s < -0.5 * wind) assert.ok(!shown(o.model.beams));
  });
  assert.ok(T.over.length > 40 && T.over.every((y) => y > 0.2), 'it is over his palm');
  assert.ok(T.door < -1.8 && T.away < 0.75, `the door ${T.door}, his eyes ${T.away}`);
  assert.equal(T.beams, arms);
  const p = m.model.parts;
  assert.ok(at(m, p.hour).distanceTo(at(m, p.cage, 0, -3.4, 0)) < 0.1 && p.door.rotation.y > -0.2 && !shown(m.model.beams), 'and it is put away');
});

test('left alone he looks at the hand that will not close, and at what is in the cage, and one of them sits on his finger', () => {
  for (const [n, check, least] of [
    [0, (m, u) => u > PALMS[1] && u < PALMS[2] && at(m, m.model.parts.handL).y > at(m, m.model.parts.body, 0, 6, 0).y && shown(m.model.beads), 60],
    [0, (m, u) => u > PALMS[2] && u < PALMS[4] && shown(m.model.parts.fistL), 40],
    [1, (m, u) => u > PEEPS[0] && u < PEEPS[3] && m.model.parts.door.rotation.y < -0.5 && at(m, m.model.parts.handL).distanceTo(at(m, m.model.parts.cage, 0, -3.4, 0)) < 1.7, 60],
    [2, (m, u) => u > PERCH[1] && u < PERCH[2] && each(m, m.model.bats[0]).filter((v) => v.distanceTo(at(m, m.model.parts.handL)) < 1.5).length === 1, 100],
  ]) {
    const m = duke('idle');
    let seen = 0;
    const secs = until(m, n);
    let u = 0;
    run(m, secs, { seen: () => { u += DT / secs; if (check(m, u)) seen++; } });
    assert.ok(seen > least, `${n}: ${seen} frames of it`);
    const p = m.model.parts;
    assert.ok(!shown(p.fistL) && p.door.rotation.y > -0.1 && !shown(m.model.beads), `${n}: and he is done with it`);
  }
});

test('at the end he lets it out, and it is morning', () => {
  const m = duke('chase', { hp: 0.3 });
  run(m, 0.5);
  Object.assign(m, { dead: true, deadT: 0, deadFlags: {}, deadSide: 1, hvy: 0, loot: [], keepBody: true });
  const p = m.model.parts;
  const T = { low: 9, up: [] };
  let u = 0;
  run(m, DONE.gone + 0.2, { seen: () => {
    u += DT;
    const when = (t) => Math.abs(u - t) < DT / 1.9;
    if (when(DONE.plants + 0.6)) { T.point = at(m, p.hand, 0, SWORD.tip, 0).y; T.stands = way(p.hand, 0, 1, 0).y; T.held = at(m, p.handR, 0, -2, 0).distanceTo(at(m, p.hand)); }
    if (when(DONE.knelt + 0.1)) T.knee = at(m, p.kneeR).y;
    if (when(DONE.rises)) { T.door = p.door.rotation.y; T.black = shown(p.day); }
    if (when(DONE.meets - 0.1)) T.meets = at(m, p.hour).distanceTo(at(m, p.sun));
    if (when(DONE.dawns + 0.1)) { T.day = shown(p.day) && size(p.black) < 0.05; T.face = way(p.head, 0, 0, 1).y; T.over = at(m, p.sun).y - at(m, p.head, 0, 8, 0).y; T.gold = m.model.mat.emissive.r; }
    if (when(DONE.gone - 0.1)) { T.crown = at(m, p.crown).y; T.bats = Math.min(...each(m, m.model.bats[0]).map((v) => v.distanceTo(at(m, p.body)))); }
    if (Math.round(u / DT) % 6 === 0) for (const o of [...p.cloakMeshes, ...['footL', 'footR', 'legL', 'legR', 'kneeL', 'kneeR', 'crown', 'cage'].flatMap((k) => p[k].children.filter((q) => q.isMesh))]) if (shown(o)) T.low = Math.min(T.low, ends(m, o).low);
  } });
  assert.ok(Math.abs(T.point + DEEP * U * BIG) < 0.06 && T.stands < -0.99 && T.held < 0.6, `his sword stands in the floor (${T.point}, ${T.stands}) and he has hold of it (${T.held})`);
  assert.ok(T.knee < 1, `down on his knee: ${T.knee}`);
  assert.ok(T.door < -1.8 && !T.black, 'the cage is open, and the sun is black');
  assert.ok(T.meets < 1.6, `it goes up into it: ${T.meets} m`);
  assert.ok(T.day && T.over > 1.4 && T.face > 0.3 && T.gold > 0.1, `day: ${T.over} m over him; he looks (${T.face}), and it is on him`);
  assert.ok(T.crown < 1.2 && (T.bats > 8 || T.bats === Infinity), `the crown is on the floor (${T.crown}), and nobody is left (${T.bats})`);
  assert.ok(T.low > -0.13, `nothing through the floor: ${T.low}`);
});
