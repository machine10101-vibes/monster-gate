import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { Monster } from '../src/entities/monsters.js';
import { DONE, buildKhezzik } from '../src/entities/khezzik.js';
import { KHEZ } from '../src/entities/khezzikForm.js';
import { glance } from '../src/entities/beastMoves.js';
import { GREAT_BOSSES } from '../src/data/greatBosses.js';
import { GREAT_KITS } from '../src/data/greatKits.js';

/** Khezzik's body (src/entities/khezzikForm.js) and how he moves (src/entities/khezzik.js). */
const { skills: SKILLS, scale: SCALE } = GREAT_BOSSES.khezzik;
const quiet = () => new Proxy({}, { get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : () => ({ mesh: new THREE.Object3D() })) });
const khezzik = (stateN = 1, more = {}) => {
  const game = {
    scene: new THREE.Scene(), monsters: [], fx: quiet(), vfx: quiet(), audio: quiet(), hud: quiet(), time: 0,
    shake() {}, punch() {}, slowmo() {}, spawnProjectile() {}, screenOf: () => [0, 0, false],
    world: { heightAt: () => 0, isWater: () => false, resolve: () => false, playable: () => true, clampToZone: (x, z) => [x, z], realm: 'over', canStep: () => true },
    player: { pos: { x: 0, y: 0, z: 9 }, dead: false },
  };
  const m = new Monster(game, 'khezzik', 0, 0);
  return Object.assign(m, { spawnT: 0, yaw: 0, vyaw: 0, prevYaw: 0, phase: 0, serverAuthoritative: true, serverId: 'loom_test_khezzik_1', stateN, ...more });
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
    frame(m);
    each?.((i + 1) * DT);
  }
}
/** A blow from its windup, `after` seconds past the moment it lands; `each` has the time from the landing. */
function blow(m, name, after, each) {
  const { wind } = SKILLS[name];
  told(m, `${name}wind`, wind, (t) => each?.(t - wind));
  told(m, name, after, each);
}
const at = (g, p = [0, 0, 0]) => g.localToWorld(new THREE.Vector3(...p).multiplyScalar(0.05));
const barb = (m) => at(m.model.parts.sting, KHEZ.point);
const box = (g) => new THREE.Box3().setFromObject(g, true);
/** The ends of his two claws. */
const nails = (m) => m.model.parts.arms.map(({ hand, side }) => at(hand, [side * 1.4, 0, 28.8]));
const spread = (m) => { const [a, b] = nails(m); return a.distanceTo(b); };

test('he stands on eight feet, one leg of amber, and what was caught in the amber of his back can be seen in it', () => {
  const b = buildKhezzik();
  b.root.updateMatrixWorld(true);
  assert.equal(b.walk.legs.length, 8);
  assert.ok(b.tris > 80000 && b.tris < 100000, `triangles ${b.tris}`);
  for (const L of b.walk.legs) {
    assert.ok(Math.abs(at(L.foot).y - L.sole) < 0.02, `foot ${at(L.foot).y}`);
    assert.ok(at(L.knee).y > at(L.hip).y, 'his knees are over his hips');
  }
  const own = (g) => g.children.filter((o) => o.isMesh);
  // What burns, or is seen into, is drawn in its own colour; a leg of shell is not.
  const amber = b.walk.legs.map((L) => own(L.knee).filter((o) => o.material === b.fire).reduce((n, o) => n + o.geometry.index.count, 0));
  const most = Math.max(...amber);
  assert.equal(amber.indexOf(most), KHEZ.mended);
  assert.ok(amber.every((n) => n === most || n < most / 3), `${amber}`);
  const lump = own(b.parts.lump);
  assert.ok(lump.length && lump.every((o) => o.material.transparent && o.material.opacity < 0.7));
  const [shell, inside] = [box(lump[0]), own(b.parts.back).some((o) => box(o).max.y > box(lump[0]).min.y + 0.2)];
  assert.ok(inside && shell.max.y > at(b.parts.body).y + 0.5, 'there is something in it');
  assert.equal(b.parts.pool.visible || b.parts.bead.visible || b.parts.cracks.visible, false);
});

test('he goes on two sets of four, and there are never fewer than three feet down', () => {
  const m = khezzik();
  told(m, 'chase', 0.5);
  const least = [8, 8];
  for (let i = 0; i < 480; i++) {
    m.z += (i < 240 ? 1.2 : 3.4) * DT;
    frame(m);
    if (i % 240 < 60) continue;
    const w = i < 240 ? 0 : 1;
    least[w] = Math.min(least[w], m.model.walk.legs.filter((L) => L.u >= 1).length);
  }
  assert.ok(least[0] >= 4 && least[1] >= 3, `${least} down`);
});

test('the Sting Lance goes back, and then over his own head and into the floor before his claws, and stays in it while he pumps', () => {
  const m = khezzik();
  told(m, 'chase', 0.6);
  const { l: len, w } = SKILLS.stinglance;
  let back = 0;
  let over = 0;
  let deepest = 0;
  const held = [];
  blow(m, 'stinglance', 0.4, (s) => {
    const p = barb(m);
    const head = at(m.model.parts.body, [0, 6, 14]);
    if (s < -0.1) back = Math.min(back, p.z);
    if (s > -0.12 && s < 0.02 && Math.abs(p.z - head.z) < 0.9) over = Math.max(over, p.y - head.y);
    deepest = Math.min(deepest, p.y);
    if (s > 0.06) held.push(p);
  });
  assert.ok(back < -0.5, `drawn back to ${back.toFixed(2)}`);
  assert.ok(over > 1, `it passes ${over.toFixed(2)} m over his face`);
  for (const p of held) {
    assert.ok(p.y < 0.05 && p.y > -0.6 * SCALE / 2.5, `the barb is ${p.y.toFixed(2)} m off the floor`);
    assert.ok(p.z > 3.4 && p.z < len && Math.abs(p.x) < w / 2, `it is down the line he strikes along: ${p.x.toFixed(1)}, ${p.z.toFixed(1)}`);
  }
  assert.ok(deepest > -0.7, `${deepest.toFixed(2)} m into the floor`);
  told(m, 'recover', 1.2);
  assert.ok(barb(m).y > 3, 'and up again');
});

test('the Claw Clamp opens both claws wide, and shuts them on what stands where the ring is', () => {
  const m = khezzik();
  told(m, 'chase', 0.6);
  const { off: out, r } = SKILLS.clawclamp;
  let [wide, shut, open, closed] = [0, 99, 0, 9];
  const gap = () => m.model.parts.arms.reduce((n, a) => n + Math.abs(a.thumb.rotation.y), 0) / 2;
  blow(m, 'clawclamp', 0.35, (s) => {
    if (s < 0) { wide = Math.max(wide, spread(m)); open = Math.max(open, gap()); }
    if (s > 0.04) { shut = Math.min(shut, spread(m)); closed = Math.min(closed, gap()); }
  });
  assert.ok(wide > shut + 3, `${wide.toFixed(1)} m apart, and then ${shut.toFixed(1)}`);
  assert.ok(open > 0.7 && closed < 0.1, `his pincers ${open.toFixed(2)}, ${closed.toFixed(2)}`);
  for (const p of nails(m)) assert.ok(Math.hypot(p.x, p.z - out) < r, `a claw at ${p.x.toFixed(1)}, ${p.z.toFixed(1)}`);
});

test('for the Tail Wheel he goes once round, his tail out flat, and his feet go round with him', () => {
  const ways = new Set();
  for (let n = 1; n < 9; n++) {
    const m = khezzik(n);
    told(m, 'chase', 0.6);
    const { r } = SKILLS.tailwheel;
    let was = m.model.root.rotation.y;
    let all = 0;
    let high = 0;
    let reach = 0;
    const lifted = new Set();
    let least = 8;
    blow(m, 'tailwheel', 1.4, (s) => {
      const now = m.model.root.rotation.y;
      all += now - was;
      was = now;
      if (s > -0.05 && s < 0.45) {
        const p = barb(m);
        high = Math.max(high, p.y);
        reach = Math.max(reach, Math.hypot(p.x, p.z));
        const up = m.model.walk.legs.map((L) => at(L.foot).y > 0.1);
        up.forEach((u, i) => u && lifted.add(i));
        least = Math.min(least, up.filter((u) => !u).length);
      }
    });
    assert.ok(Math.abs(Math.abs(all) - Math.PI * 2) < 0.02, `he turns ${all.toFixed(2)}`);
    ways.add(Math.sign(all));
    assert.ok(high < 2, `his tail is ${high.toFixed(2)} m up`);
    assert.ok(reach > r * 0.55 && reach < r + 1.3, `it goes ${reach.toFixed(2)} m out of ${r}`);
    assert.ok(lifted.size === 8 && least >= 3, `${lifted.size} feet step, ${least} stand`);
  }
  assert.equal(ways.size, 2, 'now the one way round, now the other');
});

test('what he spits comes down where the rings are as they land, and sets there', () => {
  const m = khezzik(1, { x: 3, z: -2, yaw: 0.7, vyaw: 0.7, prevYaw: 0.7 });
  told(m, 'chase', 0.6);
  const M = new THREE.Matrix4();
  const P = new THREE.Vector3();
  const { gobs } = m.model.parts;
  let flew = 0;
  let down = 0;
  blow(m, 'amberspit', 1.6, (s) => {
    if (s < -0.8) assert.equal(gobs.visible, false);
    if (!gobs.visible) return;
    const spots = GREAT_KITS.khezzik.spots('amberspit', 3, -2, 0.7);
    for (let i = 0; i < gobs.count; i++) {
      gobs.getMatrixAt(i, M);
      P.setFromMatrixPosition(M).applyMatrix4(gobs.matrixWorld);
      if (s < -0.1 && P.y > 2) flew++;
      if (s > 0.05 && s < 1) {
        down++;
        assert.ok(Math.hypot(P.x - spots[i].x, P.z - spots[i].z) < 0.15 && Math.abs(P.y) < 0.1, `gob ${i} is at ${P.toArray().map((v) => v.toFixed(1))}`);
      }
    }
  });
  assert.ok(gobs.count === SKILLS.amberspit.n && flew > 20 && down > 100, `${flew} ${down}`);
  told(m, 'chase', 0.5);
  assert.equal(gobs.visible, false);
});

test('for the Sandburst he gets up on his toes, and comes down on his belly', () => {
  const m = khezzik();
  told(m, 'chase', 0.6);
  const stands = at(m.model.parts.body).y;
  let [top, low] = [0, 9];
  blow(m, 'sandburst', 0.4, (s) => {
    const { y } = at(m.model.parts.body);
    if (s < 0) top = Math.max(top, y);
    else if (s > 0.03) low = Math.min(low, y);
  });
  assert.ok(top > stands + 0.7 && low < stands - 0.7, `${stands.toFixed(2)}, up to ${top.toFixed(2)}, down to ${low.toFixed(2)}`);
  assert.ok(box(m.model.parts.body).min.y > -0.35, 'and not through the floor');
});

test('which way round he goes, and which claw he keeps his bead in, are the same on every screen', () => {
  for (let n = 2; n < 40; n++) {
    const sides = [khezzik(n), khezzik(n)].map((m, i) => {
      if (i) told(m, 'chase', 0.31); // (the one screen has been watching him for longer)
      m.stateN = n;
      m.applyServerAnimState('tailwheelwind');
      for (let k = 0; k < 20; k++) frame(m);
      return m.khez.side;
    });
    assert.equal(sides[0], sides[1]);
  }
});

/** One left alone, from the start of a turn of its clock on which it does habit `n`: `each` frame, and how far into the turn. */
function leftAlone(n, each) {
  const m = khezzik();
  let turn = 1;
  const what = (i) => Math.floor(glance(m, i * 13 + 0.5, 13).what * 0.999 * 5);
  while (what(turn) !== n || what(turn - 1) === n) turn++;
  const clock = Date.now;
  let t = turn * 13 - 5.5; // (his habits run five seconds ahead of the clock)
  Date.now = () => t * 1000;
  try {
    m.applyServerAnimState('idle');
    for (let i = 0; i < 13 / DT; i++) {
      t += DT;
      m.t = t;
      m.animate(DT, 9);
      m.obj.updateMatrixWorld(true);
      each(m, (i * DT - 0.5) / 13);
    }
  } finally { Date.now = clock; }
  return m;
}

test('left alone he holds up his bead to look at it, and lets a drop fall from his sting to mend his back', () => {
  let looks = 0;
  leftAlone(0, (m) => {
    const { bead, arms } = m.model.parts;
    if (!bead.visible || bead.scale.x < 1.1) return;
    looks++;
    assert.ok(bead.getWorldPosition(new THREE.Vector3()).distanceTo(at(arms[0].hand, [0.9, 0.4, 21])) < 0.1, 'it is in his claw');
    assert.ok(at(bead).y > at(m.model.parts.body).y, 'and up before his eyes');
  });
  assert.ok(looks > 200, `${looks}`);
  const falls = [];
  leftAlone(1, (m) => {
    const { bead, lump } = m.model.parts;
    if (bead.visible) falls.push([at(bead).y - barb(m).y, at(bead).y - box(lump).max.y, m.khez.drop]);
  });
  assert.ok(falls.some(([a]) => Math.abs(a) < 0.01) && falls.some(([a]) => a < -0.4), 'it hangs, and falls');
  assert.ok(Math.min(...falls.map(([, b]) => b)) > -0.3 && Math.min(...falls.map(([, b]) => b)) < 0.3, 'on to the amber of his back');
  assert.ok(falls.some(([, , d]) => d > 0.9), 'which shines for it');
});

test('left alone he keeps his tally, four strokes and one across, where the end of his claw has been', () => {
  let nail = [];
  const m = leftAlone(2, (one) => { if (one.khez.tally) nail.push(nails(one)[0]); });
  nail = nail.filter((p) => p.y < 0.3);
  const { lines } = m.khez.tally;
  assert.equal(lines.length, 5);
  for (const [x0, z0, x1, z1] of lines) {
    const long = Math.hypot(x1 - x0, z1 - z0);
    assert.ok(long > 0.7 && long < 2.6, `a stroke of ${long.toFixed(2)} m`);
    for (const [x, z] of [[x0, z0], [x1, z1]]) assert.ok(nail.some((p) => Math.hypot(p.x - x, p.z - z) < 0.1), 'his claw has been there');
  }
  const [last] = lines.slice(-1);
  for (const [x0, z0, x1, z1] of lines.slice(0, 4)) {
    const cross = (ax, az, bx, bz, px, pz) => Math.sign((bx - ax) * (pz - az) - (bz - az) * (px - ax));
    assert.ok(cross(...last, x0, z0) !== cross(...last, x1, z1) && cross(x0, z0, x1, z1, last[0], last[1]) !== cross(x0, z0, x1, z1, last[2], last[3]), 'the fifth goes across it');
  }
});

test('left alone he sets, for a while: nothing of him moves, and his lights go down', () => {
  let was = null;
  let still = 0;
  let dark = 9;
  leftAlone(3, (m, into) => {
    const now = [barb(m), ...nails(m), at(m.model.parts.body)];
    if (was && into > 0.2 && into < 0.8) {
      const moved = Math.max(...now.map((p, i) => p.distanceTo(was[i]))) / DT;
      assert.ok(moved < 0.12, `${moved.toFixed(3)} m/s at ${into.toFixed(2)}`);
      still++;
      dark = Math.min(dark, m.model.fire.color.r);
    }
    was = now;
  });
  assert.ok(still > 400 && dark < 0.3, `${still} ${dark}`);
});

test('when the amber cracks, it can be seen in the seams of him', () => {
  const m = khezzik(1, { hp: 0 });
  m.hp = m.maxHp;
  told(m, 'chase', 0.5);
  assert.equal(m.model.parts.cracks.visible, false);
  m.hp = m.maxHp * 0.3;
  told(m, 'chase', 1.5);
  assert.ok(m.model.parts.cracks.visible && m.model.rift.color.r > 0.5);
});

test('struck down he folds as he does of a night, and the amber comes up round him, and he is in it', () => {
  for (const side of [1, -1]) {
    const m = khezzik();
    told(m, 'chase', 0.5);
    Object.assign(m, { dead: true, deadT: 0, deadFlags: {}, deadSide: side, hvy: 0, loot: [1], keepBody: true });
    const { parts: p } = m.model;
    for (let i = 0; i < DONE.gone / DT; i++) {
      m.deadAnim(DT);
      m.obj.updateMatrixWorld(true);
      if ((i + 2) * DT < DONE.pours[0]) assert.equal(p.pool.visible, false);
      if (i % 6 === 0) for (const g of [p.body, ...p.tail]) assert.ok(at(g).y > 0, `he goes into the floor at ${(i * DT).toFixed(1)} s`);
    }
    const pool = box(p.pool);
    assert.ok(p.pool.visible && p.pool.scale.y > 0.99 && pool.min.y > -0.05, 'it has closed over him');
    const inside = pool.clone().expandByScalar(0.1);
    for (const g of [p.body, p.lump, ...p.tail.slice(0, 5), ...p.arms.flatMap((a) => [a.upper, a.fore, a.hand]), ...m.model.walk.legs.map((L) => L.knee)]) assert.ok(inside.containsPoint(at(g)), `${g.name} is in it: ${at(g).toArray().map((v) => v.toFixed(1))}`);
    for (const q of nails(m)) assert.ok(inside.containsPoint(q), 'and his claws');
    assert.ok(m.model.poured.transparent && m.model.poured.opacity < 0.62, 'and he can be seen in it');
    assert.ok(m.model.fire.color.r < 0.3, 'his own light is out');
  }
});
