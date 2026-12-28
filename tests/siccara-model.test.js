import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { Monster } from '../src/entities/monsters.js';
import { DONE, buildSiccara } from '../src/entities/siccara.js';
import { SICC } from '../src/entities/siccaraForm.js';
import { glance } from '../src/entities/beastMoves.js';
import { GREAT_BOSSES } from '../src/data/greatBosses.js';

/** Siccara's body (src/entities/siccaraForm.js) and how she moves (src/entities/siccara.js). */
const { skills: SKILLS } = GREAT_BOSSES.siccara;
const quiet = () => new Proxy({}, { get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : () => ({ mesh: new THREE.Object3D() })) });
const siccara = (stateN = 1, more = {}) => {
  const game = {
    scene: new THREE.Scene(), monsters: [], fx: quiet(), vfx: quiet(), audio: quiet(), hud: quiet(), time: 0,
    shake() {}, punch() {}, slowmo() {}, spawnProjectile() {}, screenOf: () => [0, 0, false],
    world: { heightAt: () => 0, isWater: () => false, resolve: () => false, playable: () => true, clampToZone: (x, z) => [x, z], realm: 'over', canStep: () => true },
    player: { pos: { x: 0, y: 0, z: 9 }, dead: false },
  };
  const m = new Monster(game, 'siccara', 0, 0);
  return Object.assign(m, { spawnT: 0, yaw: 0, vyaw: 0, prevYaw: 0, phase: 0, serverAuthoritative: true, serverId: 'loom_test_siccara_1', stateN, ...more });
};
const DT = 1 / 60;
function frame(m) {
  m.t += DT;
  m.animate(DT, 9);
  m.obj.updateMatrixWorld(true);
}
function told(m, state, seconds, each) {
  m.stateN++;
  m.applyServerAnimState(state);
  for (let i = 0; i < Math.round(seconds / DT); i++) {
    each?.before?.();
    frame(m);
    (each?.after || each)?.((i + 1) * DT);
  }
}
/** A blow from its windup, `after` seconds past the moment it lands; `each` has the time from the landing. */
function blow(m, name, after, each) {
  const { wind } = SKILLS[name];
  told(m, `${name}wind`, wind, (t) => each?.(t - wind));
  told(m, name, after, each);
}
const at = (g, p = [0, 0, 0]) => g.localToWorld(new THREE.Vector3(...p).multiplyScalar(0.05));
/** The points of her two blades, hers to the left first; and which way a joint's own axis looks. */
const points = (m) => m.model.parts.arms.map(({ blade }) => at(blade, [0, -4.8, SICC.blade]));
const way = (g, v) => new THREE.Vector3(...v).applyQuaternion(g.getWorldQuaternion(new THREE.Quaternion()));
const petal = (m, kind, side) => m.model.parts.petals.find((f) => f.kind === kind && f.side === side).g;
/** How far round from where she looks the inside of a petal looks, on the whole: 1 is at you. */
const facing = (m) => m.model.parts.petals.reduce((n, { g }) => n + way(g, [0, 1, 0]).z, 0) / 7;

test('she stands on four feet with her knees up, seven petals on her, and an eye out to either side', () => {
  const b = buildSiccara();
  b.root.updateMatrixWorld(true);
  assert.equal(b.walk.legs.length, 4);
  assert.equal(b.parts.petals.length, 7);
  assert.ok(b.tris > 55000 && b.tris < 80000, `triangles ${b.tris}`);
  for (const L of b.walk.legs) {
    assert.ok(Math.abs(at(L.foot).y - L.sole) < 0.02, `foot ${at(L.foot).y}`);
    assert.ok(at(L.knee).y > at(L.hip).y + 0.2, 'her knees are over her hips');
  }
  const [l, r] = b.parts.spots.map((g) => at(g));
  assert.ok(l.x > 0.2 && Math.abs(l.x + r.x) < 1e-6 && Math.abs(l.y - r.y) < 1e-6, 'one each side');
  assert.equal(b.parts.moth.visible || b.parts.shed.visible || b.parts.orchids.some((o) => o.visible), false);
});

test('her head does not move when the rest of her does', () => {
  const m = siccara();
  told(m, 'chase', 1.2);
  const heads = [];
  const breasts = [];
  told(m, 'chase', 4, () => {
    heads.push(way(m.model.parts.head, [0, 1, 0]));
    breasts.push(way(m.model.parts.chest, [0, 1, 0]));
  });
  const sweep = (list) => Math.max(...list.map((v) => Math.acos(Math.min(1, v.dot(list[0])))));
  assert.ok(sweep(breasts) > 0.03, `her breast sways ${sweep(breasts).toFixed(3)}`);
  assert.ok(sweep(heads) < sweep(breasts) * 0.5, `her head tips ${sweep(heads).toFixed(3)}, her breast ${sweep(breasts).toFixed(3)}`);
});

test('she waits shut, with her blades folded; and is half open for a hunter', () => {
  const m = siccara();
  leftAlone(m, null, 0.5);
  const folded = m.model.parts.arms.map((a) => a.blade.rotation.x);
  assert.ok(folded.every((b) => b > 2.5), `her blades ${folded.map((b) => b.toFixed(2))}`);
  for (const { fore, blade } of m.model.parts.arms) {
    assert.ok(way(fore, [0, 0, 1]).y > 0.6 && way(blade, [0, 0, 1]).y < -0.6, 'up, and down again: as if in prayer');
  }
  told(m, 'chase', 1.5);
  assert.ok(m.model.parts.arms.every((a) => a.blade.rotation.x < 2.45));
  const hunts = petal(m, 'wing', 1).quaternion.clone();
  leftAlone(m, null, 0.5);
  assert.ok(hunts.angleTo(petal(m, 'wing', 1).quaternion) > 0.4, 'her petals have moved');
});

test('for the Scythe Fall she is open, with both blades over her head; and both go into the floor under the ring, and stay', () => {
  const m = siccara();
  told(m, 'chase', 0.6);
  const { off, r } = SKILLS.scythefall;
  let [high, open] = [0, 0];
  const held = [];
  blow(m, 'scythefall', 0.36, (s) => {
    const [a, b] = points(m);
    const head = at(m.model.parts.head);
    if (s < -0.05) { high = Math.max(high, Math.min(a.y, b.y) - head.y); open = Math.max(open, facing(m)); }
    if (s > 0.01 && s < 0.3) held.push(a, b);
  });
  assert.ok(high > 4, `${high.toFixed(1)} m over her head`);
  assert.ok(open > 0.85, `her petals face you: ${open.toFixed(2)}`);
  for (const p of held) {
    assert.ok(p.y < 0.1 && p.y > -1, `a point ${p.y.toFixed(2)} m off the floor`);
    assert.ok(Math.hypot(p.x, p.z - off) < r, `at ${p.x.toFixed(1)}, ${p.z.toFixed(1)}`);
  }
});

test('for the Cross Reap her arms are as wide as the line; and they go flat across each other, no higher than a hunter', () => {
  const m = siccara();
  told(m, 'chase', 0.6);
  const { w, l } = SKILLS.crossreap;
  let wide = 0;
  let [crossed, highest, flat, reach] = [0, 0, 1, 0];
  blow(m, 'crossreap', 0.2, (s) => {
    const [a, b] = points(m);
    if (s < -0.05) wide = Math.max(wide, a.x - b.x);
    if (s > -0.005 && s < 0.13) { highest = Math.max(highest, a.y, b.y); reach = Math.max(reach, a.z, b.z); }
    if (s > 0 && s < 0.12) { crossed = Math.max(crossed, b.x - a.x); flat = Math.min(flat, Math.abs(way(m.model.parts.arms[0].blade, [0, -1, 0]).x)); }
  });
  assert.ok(wide > w, `${wide.toFixed(1)} m from point to point`);
  assert.ok(crossed > 6, `past each other by ${crossed.toFixed(1)} m`);
  assert.ok(highest < 2.6, `at ${highest.toFixed(1)} m`);
  assert.ok(reach > l * 0.9 && reach < l * 1.3, `as far as ${reach.toFixed(1)} m`);
});

test('for the Blink Cut she shuts, is not there, and is at the far end of it as it lands, while the monster is still on its way', () => {
  const m = siccara();
  told(m, 'chase', 0.6);
  const seen = [];
  const { strike } = SKILLS.blinkcut;
  let shut = 1;
  blow(m, 'blinkcut', 1 / 60, (s) => {
    seen.push([s, m.model.parts.body.visible, at(m.model.parts.body).z, m.model.parts.shed.visible]);
    if (s < -0.1) shut = Math.min(shut, 1 - Math.min(1, petal(m, 'side', 1).quaternion.angleTo(petal(m, 'side', -1).quaternion)));
  });
  const gone = seen.filter(([, visible]) => !visible);
  assert.ok(gone.length >= 4 && gone.every(([s]) => s < 0.001 && s > -0.2), `she is nowhere for ${gone.length} frames`);
  assert.ok(seen.filter(([s]) => s < -0.2).every(([, , z]) => Math.abs(z) < 1), 'she does not stir till then');
  const [, there, first, petals] = seen.at(-1);
  assert.ok(there && petals, 'there she is, and there are the petals');
  // (Away from her hall she keeps to a ring of ten metres round where she began.)
  assert.ok(first > 7 && first < 10, `at ${first.toFixed(1)} m`);
  // The monster comes after; she does not go past where she is, nor do her feet slide.
  const feet = m.model.walk.legs.map((L) => at(L.foot));
  let most = 0;
  m.stateN--;
  for (let i = 0; i < Math.round((strike - DT) / DT); i++) {
    m.z += (8 - m.z) * 6 * DT;
    frame(m);
    most = Math.max(most, Math.abs(at(m.model.parts.body).z - first));
    if (i > 3) m.model.walk.legs.forEach((L, j) => assert.ok(at(L.foot).distanceTo(feet[j]) < 0.5, `foot ${j} at ${at(L.foot).z.toFixed(2)}`));
  }
  assert.ok(most < 1.2, `she is within ${most.toFixed(2)} m of it`);
  const [a, b] = points(m);
  assert.ok(a.x > 3 && b.x < -3, 'her arms are out to either side');
});

test('for the Wind Blades every petal goes back, and then every one of them forward', () => {
  const m = siccara();
  told(m, 'chase', 0.6);
  const ends = () => m.model.parts.petals.reduce((n, { g, kind }) => n + g.getWorldPosition(new THREE.Vector3()).add(way(g, [0, 0, -1]).multiplyScalar(SICC.petals[kind].long * 0.13)).z, 0) / 7;
  let [back, on] = [99, -99];
  const from = ends();
  blow(m, 'windblades', 0.14, (s) => {
    if (s < -0.08) back = Math.min(back, ends());
    if (s > 0.04) on = Math.max(on, ends());
  });
  assert.ok(back < from - 0.8, `their ends from ${from.toFixed(1)} to ${back.toFixed(1)}`);
  assert.ok(on > back + 4, `and to ${on.toFixed(1)}`);
});

test('for the Reaping Dance she goes once round, petals out like a skirt, and her points go all the way round near the edge of it', () => {
  const m = siccara();
  told(m, 'chase', 0.6);
  const { r } = SKILLS.reapingdance;
  const ways = new Set();
  let [near, skirt, up] = [99, 0, 0];
  blow(m, 'reapingdance', SKILLS.reapingdance.strike, (s) => {
    if (s < -0.1 || s > 0.4) return;
    for (const p of points(m)) {
      ways.add(Math.floor(((Math.atan2(p.x, p.z) + Math.PI) / (Math.PI * 2)) * 12) % 12);
      if (Math.abs(s) < 0.2) { near = Math.min(near, Math.hypot(p.x, p.z)); up = Math.max(up, p.y); }
    }
    if (s > 0) skirt = Math.max(skirt, m.model.parts.petals.reduce((n, { g }) => n + way(g, [0, 1, 0]).y, 0) / 7);
  });
  assert.equal(ways.size, 12, 'every way there is');
  assert.ok(near > r * 0.85 && near < r * 1.3, `at ${near.toFixed(1)} m`);
  assert.ok(up < 3.6, `${up.toFixed(1)} m up`);
  assert.ok(skirt > 0.8, `flat out: ${skirt.toFixed(2)}`);
  told(m, 'recover', 1.2);
  const turn = m.model.root.rotation.y;
  assert.ok(Math.abs(Math.sin(turn / 2)) < 0.02, `and faces as she did: ${turn.toFixed(2)}`);
});

/** Left to herself for `turns` of 13 seconds, from half a second before the one she spends on `name`; `each` has how far through it she is. */
const EVERY = 13;
const NAMES = ['sways', 'washes', 'moth', 'bud', null];
function leftAlone(m, name, turns, each) {
  const what = (i) => NAMES[Math.floor(glance(m, i * EVERY + 0.5, EVERY).what * 0.999 * NAMES.length)];
  let turn = 1;
  while (what(turn) !== name || what(turn - 1) === name) turn++;
  const clock = Date.now;
  let t = turn * EVERY - 5.5; // (her habits run five seconds ahead of the clock)
  Date.now = () => t * 1000;
  try {
    m.applyServerAnimState('idle');
    for (let i = 0; i < (turns * EVERY) / DT; i++) {
      t += DT;
      m.t = t;
      m.animate(DT, 9);
      m.obj.updateMatrixWorld(true);
      each?.((i * DT - 0.5) / EVERY);
    }
  } finally { Date.now = clock; }
}

test('a moth comes to the flower; and she has it, and eats it', () => {
  const m = siccara();
  let [near, before, after, shot] = [99, false, false, 9];
  leftAlone(m, 'moth', 1, (u) => {
    const p = m.model.parts;
    if (u > 0.3 && u < 0.45) before ||= p.moth.visible;
    if (u > 0.7) after ||= p.moth.visible;
    shot = Math.min(shot, p.arms[0].blade.rotation.x);
    if (u > 0.55 && u < 0.6 && p.moth.visible) near = Math.min(near, p.moth.getWorldPosition(new THREE.Vector3()).distanceTo(at(p.head, [0, -2.6, 8.4])));
  });
  assert.ok(before && !after, 'it was there, and is not');
  assert.ok(shot < 1.2, `her arm went out: ${shot.toFixed(2)}`);
  assert.ok(near < 0.6, `it was ${near.toFixed(2)} m from her mouth`);
});

test('she shuts, and there are seven orchids round her where there were none; and they are gone when she opens', () => {
  const m = siccara();
  let [most, late] = [0, null];
  const one = new THREE.Matrix4();
  const count = () => (m.model.parts.orchids[0].visible ? Array.from({ length: 7 }, (_, i) => (m.model.parts.orchids[0].getMatrixAt(i, one), one.elements[0] ** 2 + one.elements[2] ** 2 > 0.09)).filter(Boolean).length : 0);
  leftAlone(m, 'bud', 1.03, (u) => { most = Math.max(most, count()); if (u > 0.99) late = count(); });
  assert.equal(most, 7);
  assert.equal(late, 0);
});

test('to clean it she draws an arm through her jaws', () => {
  const m = siccara();
  const [lo, hi] = [[], []];
  leftAlone(m, 'washes', 0.7, (u) => {
    if (u < 0.2) return;
    const mouth = m.model.parts.arms[0].fore.worldToLocal(at(m.model.parts.head, [0, -3.4, 8.6])).multiplyScalar(20);
    lo.push(mouth.z);
    hi.push(Math.hypot(mouth.x, mouth.y + 2));
  });
  assert.ok(Math.max(...lo) - Math.min(...lo) > 5, `along it from ${Math.min(...lo).toFixed(1)} to ${Math.max(...lo).toFixed(1)}`);
  assert.ok(hi.reduce((a, b) => a + b, 0) / hi.length < 6, `off it by ${(hi.reduce((a, b) => a + b, 0) / hi.length).toFixed(1)}`);
});

test('struck, she opens; and enraged she stays open', () => {
  const m = siccara();
  told(m, 'chase', 1);
  const calm = facing(m);
  Object.assign(m, { hitT: 0.34, flashDir: { x: 0, z: 1 } });
  let most = 0;
  told(m, 'chase', 0.34, { before: () => { m.hitT = Math.max(0, m.hitT - DT); }, after: () => { most = Math.max(most, facing(m)); } });
  assert.ok(most > calm + 0.06, `${calm.toFixed(2)}, ${most.toFixed(2)}`);
  m.enraged = true;
  m.hp = m.maxHp * 0.4;
  told(m, 'chase', 3);
  assert.ok(facing(m) > calm + 0.12, `${calm.toFixed(2)}, enraged ${facing(m).toFixed(2)}`);
});

test('dead, she folds up in the middle of her petals, which lie round her with their insides up; and there is one flower more', () => {
  for (const side of [1, -1]) {
    const m = siccara();
    told(m, 'chase', 0.6);
    Object.assign(m, { dead: true, deadSide: side, deadT: 0, deadFlags: {}, hvy: 0, loot: [{ id: 'x' }], keepBody: true });
    const lies = [];
    for (let i = 0; i < Math.round((DONE.gone - 0.1) / DT); i++) {
      m.deadT += DT;
      m.deadAnim(DT);
      m.obj.updateMatrixWorld(true);
      lies.push(m.model.parts.petals.filter(({ g }) => at(g).y < 0.4 && way(g, [0, 1, 0]).y > 0.9).length);
    }
    assert.equal(lies.at(-1), 7, 'all seven');
    const steps = new Set(lies);
    assert.ok(steps.size >= 6, `one after another: ${[...steps]}`);
    const rounds = m.model.parts.petals.map(({ g }) => { const d = way(g, [0, 0, -1]); return Math.atan2(d.x, d.z); }).sort((a, b) => a - b);
    const gaps = rounds.map((a, i) => (i ? a - rounds[i - 1] : a + Math.PI * 2 - rounds.at(-1)));
    assert.ok(Math.max(...gaps) < 1.3 && Math.min(...gaps) > 0.6, `round her: ${gaps.map((v) => v.toFixed(2))}`);
    const body = new THREE.Box3();
    for (const g of [m.model.parts.body, m.model.parts.head, ...m.model.parts.tail]) body.union(new THREE.Box3().setFromObject(g.children.find((o) => o.isMesh), true));
    assert.ok(body.min.y > -0.12 && body.min.y < 0.9, `she lies ${body.min.y.toFixed(2)} m off the floor`);
    assert.ok(at(m.model.parts.head).y < 2.6, 'and her head is down');
    assert.ok(m.model.parts.orchids[0].visible);
  }
});
