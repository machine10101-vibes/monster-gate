import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import * as THREE from 'three';
import { GREAT_BOSSES } from '../src/data/greatBosses.js';
import { GREAT_KITS } from '../src/data/greatKits.js';
import { glance } from '../src/entities/beastMoves.js';
import { AISLE, climbs, CRESTS, DONE, EVAINE_KIND, FISH, FOUR, LINKS, LUCK, RINGS, shut, SLACK, SWEEPS, TOP, TOSS, TOW } from '../src/entities/evaine.js';
import { EVAINE_U as U, REACH } from '../src/entities/evaineForm.js';
import { JOINT_TYPES } from '../src/entities/limbJoints.js';
import { Monster, MONSTER_BUILDERS } from '../src/entities/monsters.js';

const EVAINE = 'evaine';
const { skills: SK, scale: BIG } = GREAT_BOSSES[EVAINE];
const DT = 1 / 60;
// She keeps World 1's time: here it runs with the frames.
const realNow = Date.now;
let clock = 1e9;
Date.now = () => clock;
after(() => { Date.now = realNow; });
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const quiet = () => new Proxy({}, { get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : () => ({ mesh: new THREE.Object3D() })) });
/** Lady Evaine as World 1 drives her, with nothing round her but flat ground and a hunter. */
function evaine(state = 'chase', { hp = 1, id = 'm1' } = {}) {
  const m = new Monster({
    scene: new THREE.Scene(), monsters: [], fx: quiet(), vfx: quiet(), audio: quiet(), hud: quiet(), time: 0,
    shake() {}, punch() {}, slowmo() {}, spawnProjectile() {}, screenOf: () => [0, 0, false],
    world: { heightAt: () => 0, isWater: () => false, resolve: () => false, playable: () => true, clampToZone: (x, z) => [x, z], realm: 'over', canStep: () => true },
    player: { pos: { x: 0, y: 0, z: 9 }, dead: false },
  }, EVAINE, 0, 0);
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
  const m = evaine('chase', how);
  run(m, 0.7);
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
  const { every } = EVAINE_KIND.beat;
  let from = every;
  while (Math.floor(glance(m, from + 0.1, every).what * 0.999 * (EVAINE_KIND.habits.length + 1)) !== n) from += every;
  run(m, from - m.t);
  return every;
}
const meshes = (root) => { const out = []; root.traverse((o) => o.isMesh && out.push(o)); return out; };
const shown = (o) => { for (let n = o; n; n = n.parent) if (!n.visible) return false; return true; };
/** The point (x, y, z) of `o`, in its own units, from where she is. */
const at = (m, o, x = 0, y = 0, z = 0) => o.localToWorld(V(x, y, z).multiplyScalar(U)).sub(m.obj.position);
const way = (o, x, y, z) => V(x, y, z).transformDirection(o.matrixWorld);
/** Where each of the many of `o` that are there to be seen is, from where she is. */
const each = (m, o) => {
  if (!shown(o)) return [];
  const w = new THREE.Matrix4();
  return Array.from({ length: o.count }, (_, i) => { o.getMatrixAt(i, w); return w.getMaxScaleOnAxis() < 0.01 ? null : o.localToWorld(V().setFromMatrixPosition(w)).sub(m.obj.position); }).filter(Boolean);
};
/** The lowest of what is there of a mesh that bends, and the furthest it goes from her. */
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

test('Lady Evaine is a bride with her hair on end, her candles lit, her flowers, and an anchor to one ankle', () => {
  const [a, b] = [MONSTER_BUILDERS[EVAINE](), MONSTER_BUILDERS[EVAINE]()];
  const [one, two] = [meshes(a.root), meshes(b.root)];
  assert.ok(one.length < 60, `${one.length} meshes`);
  assert.ok(!JOINT_TYPES.includes(EVAINE), 'her wrists and heels are her own');
  assert.deepEqual([a.flames.count, a.links.count, a.fish.count, a.grasps.count, a.crests.count, a.rings.count], [5, LINKS, FISH, 6 * FOUR, CRESTS, RINGS]);
  assert.ok(one.filter((m, i) => m.geometry !== two[i].geometry).length <= 6, `the carving is shared: ${one.filter((m, i) => m.geometry !== two[i].geometry).length}`);
  assert.ok(a.fire !== b.fire, 'each has her own light');
  const m = evaine('idle');
  run(m, 1);
  const p = m.model.parts;
  for (const k of ['crown', 'veil', 'gown', 'train', 'hair', 'flowers', 'anchor', 'shackle']) assert.ok(shown(meshes(p[k])[0]), k);
  for (const k of ['blue', 'tears', 'loose', 'stick', 'surface']) assert.ok(!shown(p[k]), `no ${k}`);
  assert.ok(at(m, p.flowers).distanceTo(at(m, p.handL)) < 0.05, 'the flowers are in her left hand');
  assert.equal(each(m, m.model.flames).length, 5);
  assert.ok(each(m, m.model.flames).every((v) => v.y > at(m, p.hand).y + 1.5), 'and the candles over her right');
  assert.ok(at(m, p.anchor).y < 0.05 && way(p.anchor, 0, 1, 0).y > 0.99, 'the anchor lies on the floor');
  const links = each(m, m.model.links);
  assert.ok(links[0].distanceTo(at(m, p.shackle)) < 0.7 && links.at(-1).distanceTo(at(m, p.anchor)) < 0.6, 'and the chain goes from the one to the other');
  assert.ok(links.every((v, i) => !i || v.distanceTo(links[i - 1]) < 3.4 * U * BIG), 'link by link');
});

test('she hangs in it: her feet never touch the floor, nothing goes through it, and she goes by the pulse of the gown', () => {
  for (const [state, speed] of [['idle', 0], ['wander', 1.1], ['chase', 3.5]]) {
    const m = evaine(state);
    const T = { feet: 9, low: 9, ups: [], open: [9, -9], shuts: [] };
    let i = 0;
    run(m, 5, { speed, seen: (o) => {
      if (o.t < 0.6) return;
      const p = o.model.parts;
      T.feet = Math.min(T.feet, at(o, p.footL, 0, -2.8, 0).y, at(o, p.footR, 0, -2.8, 0).y);
      T.ups.push(at(o, p.hip).y);
      const g = p.gownMesh.morphTargetInfluences[2];
      T.open = [Math.min(T.open[0], g), Math.max(T.open[1], g)];
      if (i++ % 6 === 0) T.low = Math.min(T.low, ends(o, p.gownMesh).low, ends(o, p.trainMesh).low, ends(o, p.veilMesh).low);
    } });
    assert.ok(T.feet > 0.3, `${state}: her feet at ${T.feet}`);
    assert.ok(T.low > -0.1, `${state}: ${T.low}`);
    assert.ok(Math.max(...T.ups) - Math.min(...T.ups) > (speed ? 0.24 : 0.1), `${state}: up and down ${Math.max(...T.ups) - Math.min(...T.ups)}`);
    if (speed) assert.ok(T.open[1] - T.open[0] > 0.35, `${state}: the gown opens and shuts: ${T.open}`);
  }
  assert.ok(shut(0.3) > 0.99 && shut(0) < 0.01 && shut(0.15) > 0.4 && shut(0.65) > 0.4, 'quickly shut, and slowly opened');
});

test('her hair, her veil and her train come after her, and so does the anchor, no further off than its chain', () => {
  const m = evaine('chase');
  const T = { far: 0, hair: 0, veil: 0, n: 0 };
  const from = m.z;
  run(m, 4, { speed: 3.5, seen: (o) => { const p = o.model.parts; T.far = Math.max(T.far, flat(at(o, p.anchor, 0, 0, 1.4).sub(at(o, p.shackle)))); if (o.t > 1) { T.n++; T.hair += p.hairMesh.morphTargetInfluences[0]; T.veil += p.veilMesh.morphTargetInfluences[0]; } } });
  assert.ok(m.z - from > 13);
  const p = m.model.parts;
  const a = at(m, p.anchor);
  assert.ok(a.z < -2 && T.far < (SLACK + 9) * U * BIG, `behind her at ${a.toArray()}; ${T.far} m`);
  assert.ok(way(p.anchor, 0, 0, 1).z > 0.7, 'and it comes ring first');
  assert.ok(T.hair / T.n < -0.45 && T.veil / T.n > 0.45, `the hair back, the veil out: ${T.hair / T.n}, ${T.veil / T.n}`);
  // Stopped: it goes past her, and comes back.
  let over = -9;
  run(m, 1.6, { seen: (o) => { over = Math.max(over, o.model.parts.hairMesh.morphTargetInfluences[0]); } });
  assert.ok(over > 0.02, `over her face: ${over}`);
});

test('struck she goes back as one does in water, and it is a while before she is there again', () => {
  const m = evaine('chase');
  run(m, 1);
  m.hitT = 0.34;
  m.flashDir = V(0, 0, -1);
  const still = evaine('chase');
  run(still, 1);
  let back = 0;
  let late = 0;
  const t0 = clock;
  for (let i = 0; i < 60; i++) {
    clock = t0 + i * DT * 1000;
    for (const o of [m, still]) { o.t += DT; o.animate(DT, 9); o.obj.updateMatrixWorld(true); }
    m.hitT = Math.max(0, m.hitT - DT);
    const d = at(still, still.model.parts.hip).z - at(m, m.model.parts.hip).z;
    if (d > back) { back = d; late = i * DT; }
  }
  assert.ok(back > 0.12 && late > 0.1, `${back} m, at ${late} s`);
});

test('the wail goes out of her mouth down five ways as far as it is heard, and her guests go with it', () => {
  const { arms, spread, l } = SK.wail;
  const T = { jaw: 0, far: 0, fish: 0, ways: new Set(), off: 0 };
  attack('wail', (m, s) => {
    if (s > 0) T.jaw = Math.max(T.jaw, m.model.parts.jaw.rotation.x);
    if (s < 0.15 || s > 0.5) return;
    for (const v of each(m, m.model.rings)) {
      if (flat(v) < 6) continue;
      const n = Math.atan2(v.x, v.z - at(m, m.model.parts.head).z) / spread + (arms - 1) / 2;
      T.ways.add(Math.round(n));
      T.off = Math.max(T.off, Math.abs(n - Math.round(n)));
      T.far = Math.max(T.far, flat(v));
    }
    for (const v of each(m, m.model.fish)) T.fish = Math.max(T.fish, flat(v));
  });
  assert.ok(T.jaw > 0.35, `her mouth: ${T.jaw}`);
  assert.deepEqual([...T.ways].sort(), [0, 1, 2, 3, 4]);
  assert.ok(T.off < 0.16 && T.far > l - 2 && T.far < l + 1.4, `${T.far} m, for ${l}; ${T.off}`);
  assert.ok(T.fish > l * 0.6, `the fish: ${T.fish}`);
});

test('for the sweep she goes once round, and the end of the train goes round at the edge of the ring', () => {
  const T = { turned: 0, was: null, far: 0, train: new Set(), low: 9 };
  const m = attack('trainsweep', (o, s) => {
    const p = o.model.parts;
    if (s < -0.4 || s > 1) return;
    const f = way(p.hip, 0, 0, 1);
    const yaw = Math.atan2(f.x, f.z);
    if (T.was != null) T.turned += Math.atan2(Math.sin(yaw - T.was), Math.cos(yaw - T.was));
    T.was = yaw;
    if (s > -0.1 && s < 0.42) {
      const e = ends(o, p.trainMesh);
      T.far = Math.max(T.far, e.far);
      T.low = Math.min(T.low, e.low);
      const t = at(o, p.train, 0, 0, -40);
      T.train.add(Math.floor(((Math.atan2(t.x, t.z) + Math.PI * 2) % (Math.PI * 2)) / (Math.PI / 2)));
    }
  });
  assert.ok(Math.abs(T.turned - Math.PI * 2) < 0.5, `round: ${T.turned}`);
  assert.equal(T.train.size, 4, 'the train too, every quarter');
  assert.ok(Math.abs(T.far - SK.trainsweep.r) < 1 && Math.abs(SWEEPS * U * BIG - SK.trainsweep.r) < 0.01, `${T.far} m, for ${SK.trainsweep.r}`);
  assert.ok(T.low > -0.12, `and not under the floor: ${T.low}`);
  assert.ok(way(m.model.parts.hip, 0, 0, 1).z > 0.9, 'and she looks at you again');
});

test('the undertow comes in from the edge of its ring to her skirts, all the way round, and she goes down with it', () => {
  const T = { seen: [], hips: [0, 9], n: 0 };
  attack('undertow', (m, s) => {
    const y = at(m, m.model.parts.hip).y;
    if (s < 0) T.hips[0] = Math.max(T.hips[0], y); else if (s < 0.7) T.hips[1] = Math.min(T.hips[1], y);
    const w = each(m, m.model.crests);
    if (s > 0 && s < 0.6 && w.length) { T.n = Math.max(T.n, w.length); T.seen.push(Math.max(...w.map(flat))); }
  });
  assert.equal(T.n, CRESTS);
  assert.ok(Math.abs(TOW[0] * U * BIG - SK.undertow.r) < 0.01 && Math.abs(TOW[1] * U * BIG - SK.undertow.r0) < 0.01);
  assert.ok(T.seen[0] > SK.undertow.r - 0.8 && T.seen.at(-1) < SK.undertow.r0 + 0.5, `from ${T.seen[0]} to ${T.seen.at(-1)}`);
  assert.ok(T.seen.every((r, i) => !i || r <= T.seen[i - 1] + 0.01), 'and never back out');
  assert.ok(T.hips[0] - T.hips[1] > 1, `down: ${T.hips}`);
});

test('she throws her flowers, and there are hands to catch them in every place the game means', () => {
  const T = { high: 0, caught: 9, hands: [], again: 9, none: false };
  attack('drownedhands', (m, s) => {
    const p = m.model.parts;
    const spots = GREAT_KITS[EVAINE].spots('drownedhands', 0, 0, 0);
    if (s < 0) T.high = Math.max(T.high, at(m, p.flowers).y);
    const hands = each(m, m.model.grasps);
    if (s < -0.2) assert.equal(hands.length, 0, 'nobody yet');
    if (s > 0.3 && s < 0.6) {
      T.hands.push(hands.length);
      for (const [i, c] of spots.entries()) for (const v of hands.slice(i * FOUR, i * FOUR + FOUR)) assert.ok(Math.hypot(v.x - c.x, v.z - c.z) < c.r, `place ${i}: ${v.toArray()} for ${c.x}, ${c.z}`);
      const f = at(m, p.flowers);
      T.caught = Math.min(T.caught, ...spots.map((c) => Math.hypot(f.x - c.x, f.z - c.z)));
      T.up = f.y;
    }
    if (s > TOSS.home + 0.5) T.again = Math.min(T.again, at(m, p.flowers).distanceTo(at(m, p.handL)));
  });
  assert.ok(T.high > 6, `up: ${T.high}`);
  assert.ok(T.hands.every((n) => n === 6 * FOUR), `${T.hands[0]} hands`);
  assert.ok(T.caught < 0.05 && Math.abs(T.up - (REACH - 1) * U * BIG) < 0.4, `caught: ${T.caught} m off, ${T.up} up`);
  assert.ok(T.again < 0.05, 'and she has some again');
});

test('for the wedding march her guests stand either side of the aisle, and there is something blue in the flowers', () => {
  const T = { rows: 0, blue: [], early: false, point: 0 };
  const { w, l, wind } = SK.weddingmarch;
  attack('weddingmarch', (m, s) => {
    const p = m.model.parts;
    if (s > -0.2 * wind && s < -0.12 * wind) {
      const f = each(m, m.model.fish);
      T.rows = Math.max(T.rows, f.filter((v) => Math.abs(Math.abs(v.x) - w / 2) < 0.7 && v.z > 0 && v.z < l + 2).length);
      T.far = Math.max(...f.map((v) => v.z));
    }
    if (s < -0.4 * wind && shown(p.blue)) T.early = true;
    if (s > 0 && s < 0.4) { T.blue.push(shown(p.blue)); T.point = Math.max(T.point, way(p.blue, 0, 1, 0).z); }
  });
  assert.ok(Math.abs(AISLE[0] * U * BIG - w / 2) < 0.01);
  assert.ok(T.rows > FISH - 4 && T.far > l * 0.7, `${T.rows} of them, to ${T.far} m`);
  assert.ok(!T.early && T.blue.every(Boolean) && T.point > 0.9, `the knife: ${T.point}`);
});

test('left alone she throws her flowers for luck, holds out a hand for the ring, and looks to see who that is at the door', () => {
  for (const [n, check, least] of [
    [0, (m, u) => u > LUCK.goes && u < LUCK.comes && at(m, m.model.parts.flowers).y > at(m, m.model.parts.head, 0, 14, 0).y, 40],
    [1, (m) => { const p = m.model.parts; const h = at(m, p.handL); return at(m, p.flowers).distanceTo(h) > 0.8 && h.z > at(m, p.body).z + 1; }, 40],
    [2, (m) => way(m.model.parts.head, 0, 0, 1).x < -0.6 && at(m, m.model.parts.hand).y > at(m, m.model.parts.body, 0, 6, 0).y, 40],
  ]) {
    const m = evaine('idle');
    let seen = 0;
    const secs = until(m, n);
    let u = 0;
    run(m, secs, { seen: () => { u += DT / secs; if (check(m, u)) seen++; } });
    assert.ok(seen > least, `${n}: ${seen} frames of it`);
    assert.ok(at(m, m.model.parts.flowers).distanceTo(at(m, m.model.parts.handL)) < 0.1, `${n}: and she has her flowers`);
  }
});

test('half way she weeps, and it is light', () => {
  const [well, ill] = [evaine('idle'), evaine('idle', { hp: 0.4 })];
  for (const m of [well, ill]) run(m, 1);
  assert.ok(shown(ill.model.parts.tears) && !shown(well.model.parts.tears));
});

test('when it is over the shackle opens, she goes up through the top of the water, and what was in her hands stays', () => {
  const m = evaine('chase', { hp: 0.3 });
  run(m, 0.5);
  Object.assign(m, { dead: true, deadT: 0, deadFlags: {}, deadSide: 1, hvy: 0, loot: [], keepBody: true });
  const p = m.model.parts;
  const T = { over: 0, ups: [], lit: [], low: 9 };
  let u = 0;
  run(m, DONE.gone + 0.3, { seen: () => {
    u += DT;
    if (Math.abs(u - DONE.opens + 0.1) < DT / 2) T.held = shown(p.shackle) && !shown(p.loose);
    if (Math.abs(u - DONE.opens - 0.9) < DT / 2) T.free = !shown(p.shackle) && shown(p.loose) && at(m, p.loose).y < 0.25;
    if (u > DONE.goes && u < DONE.through) T.ups.push(at(m, p.hip).y);
    // Nothing of her is to be seen over the light.
    for (const k of ['head', 'body', 'elbowL', 'elbowR', 'hip']) for (const o of p[k].children) if (o.isMesh && shown(o)) { o.geometry.computeBoundingBox(); T.over = Math.max(T.over, o.localToWorld(o.geometry.boundingBox.getCenter(V())).sub(m.obj.position).y); }
    if (u > DONE.goes + 0.6 && u < DONE.gone && Math.round(u / DT) % 5 === 0) T.low = Math.min(T.low, ends(m, p.gownMesh).low, ends(m, p.trainMesh).low);
    if (Math.abs(u - 2.8) < DT / 2) T.shows = shown(p.surface);
    if (Math.abs(u - DONE.last + 0.1) < DT / 2) { T.lit = each(m, m.model.flames).length; T.stands = shown(p.stick) && way(p.stick, 0, 1, 0).y > 0.99 && at(m, p.stick, 0, -11, 0).y; T.lies = at(m, p.flowers).y; T.her = [p.head, p.body, p.gownMesh, p.trainMesh, p.handL].some((o) => meshes(o).some(shown)); T.still = shown(p.anchor) && each(m, m.model.links).length === LINKS; T.shut = !shown(p.surface); }
  } });
  assert.ok(T.held && T.free, 'it opens, and it is on the floor');
  assert.ok(T.ups.every((y, i) => !i || y > T.ups[i - 1] - 0.04) && T.ups.at(-1) > TOP * U * BIG, `up and up, to ${T.ups.at(-1)}`);
  assert.ok(climbs(DONE.goes) === 0 && climbs(DONE.through) > TOP);
  assert.ok(T.shows && T.shut && T.over < TOP * U * BIG + 0.05, `through it: ${T.over} for ${TOP * U * BIG}`);
  assert.ok(T.low > -0.12, `nothing through the floor: ${T.low}`);
  assert.ok(!T.her && T.still, 'she is gone, and the anchor is not');
  assert.ok(Math.abs(T.stands) < 0.2 && T.lies < 0.8, `the candlestick stands (${T.stands}), the flowers lie (${T.lies})`);
  assert.equal(T.lit, 1, 'and one candle is lit');
});
