import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import * as THREE from 'three';
import { BOSS_SPECIALS } from '../src/data/bossSpecials.js';
import { GRIMTHRESH_RAGE, GRIMTHRESH_SKILLS, grimthreshBaleAt } from '../src/data/grimthresh.js';
import { Monster } from '../src/entities/monsters.js';
import { GRIMTHRESH_SCALE, blowOf, buildGrimthresh, lashAt, lashSpot, whirlOf } from '../src/entities/grimthresh.js';
import { GRIM_AT, GRIM_U } from '../src/entities/grimthreshForm.js';

/** Grimthresh's body (src/entities/grimthreshForm.js) and how he moves (src/entities/grimthresh.js). */
const real = Date.now;
let clock = 1.7e12;
before(() => { Date.now = () => clock; });
after(() => { Date.now = real; });
const quiet = () => new Proxy({}, { get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : () => ({ mesh: new THREE.Object3D() })) });
const harvester = ({ hp = 1 } = {}) => {
  const game = {
    scene: new THREE.Scene(), monsters: [], fx: quiet(), vfx: quiet(), audio: quiet(), hud: quiet(), time: 0,
    shake() {}, punch() {}, slowmo() {}, spawnProjectile() {}, screenOf: () => [0, 0, false],
    world: { heightAt: () => 0, isWater: () => false, resolve: () => false, playable: () => true, clampToZone: (x, z) => [x, z], realm: 'over', canStep: () => true },
    player: { pos: { x: 0, y: 0, z: 9 }, dead: false },
  };
  const m = new Monster(game, 'grimthresh', 0, 0);
  m.hp = m.maxHp * hp;
  return Object.assign(m, { spawnT: 0, t: 0, yaw: 0, vyaw: 0, prevYaw: 0, phase: 0, serverAuthoritative: true, serverId: 'grimthresh_1', stateN: 1 });
};
const DT = 1 / 60;
function told(m, state, seconds, each, speed = 0) {
  if (state) {
    m.stateN++;
    m.applyServerAnimState(state);
  }
  for (let i = 0; i < Math.round(seconds / DT); i++) {
    clock += DT * 1000;
    m.z += speed * DT;
    m.t += DT;
    m.animate(DT, 9);
    m.obj.updateMatrixWorld(true);
    each?.((i + 1) * DT);
  }
  return m;
}
const at = (g) => g.getWorldPosition(new THREE.Vector3());
const pointOf = (g, [x, y, z]) => g.localToWorld(new THREE.Vector3(x, y, z).multiplyScalar(GRIM_U));
const tip = (m) => pointOf(m.model.parts.hand, GRIM_AT.scythe.tip);
const butt = (m) => pointOf(m.model.parts.hand, [0, GRIM_AT.scythe.foot, 0]);
const end = (m) => pointOf(m.model.parts.flail, [0, -GRIM_AT.swipple, 0]);
const S = GRIMTHRESH_SCALE;
/** Him in attack `name`, from the start of its windup: `each(s)` every frame, `s` seconds from when it lands. */
function strikes(m, name, each) {
  const K = GRIMTHRESH_SKILLS[name];
  const wind = K.wind / (m.hp < m.maxHp / 2 ? GRIMTHRESH_RAGE : 1);
  told(m, `${name}wind`, wind, (t) => each(t - wind));
  told(m, name, K.strike, (t) => each(t));
  told(m, 'recover', 0.7, (t) => each(K.strike + t));
  return m;
}
const ready = (o) => told(harvester(o), 'chase', 1);

test('he stands ten metres tall in his hat, stooped, the scythe upright beside him and the flail hanging', () => {
  assert.equal(S, 1.8);
  const m = told(harvester(), 'idle', 0.5);
  const { parts: p } = m.model;
  const hat = new THREE.Box3().setFromObject(p.hat, true);
  assert.ok(hat.max.y > 9.5 && hat.max.y < 12.5, `he is ${hat.max.y.toFixed(1)} m tall`);
  assert.ok(p.hip.rotation.x + p.body.rotation.x > 0.1, 'he stoops');
  const head = pointOf(p.hand, [0, GRIM_AT.scythe.head, 0]);
  assert.ok(head.y - butt(m).y > 7.5 && butt(m).y > 0 && butt(m).y < 1.6, `the scythe's foot is ${butt(m).y.toFixed(2)} m up, its head ${head.y.toFixed(2)}`);
  assert.ok(tip(m).x > 5, 'its blade is out to that side');
  assert.ok(end(m).y < at(p.flail).y && at(p.flail).y < at(p.chain[0]).y, 'the flail hangs');
  // Two of his crows are on him, and the rest are over him.
  for (const c of p.crows) assert.equal(at(c.g).y > hat.max.y, !c.home, `a crow is at ${at(c.g).y.toFixed(1)}`);
});

test('the scythe goes all the way round him, low, once, and twice when the fire has got hold of him', () => {
  for (const hp of [1, 0.4]) {
    const m = ready({ hp });
    let [round, low, wide, was] = [0, 9, 0, null];
    const { footL, footR } = m.model.parts;
    const post = { up: 0, from: null, slid: 0 };
    let pushes = 0;
    strikes(m, 'reap', (s) => {
      const v = tip(m);
      const a = Math.atan2(v.x, v.z);
      if (s > -0.05 && s < 0.9) {
        if (was != null) round += ((a - was + 3 * Math.PI) % (2 * Math.PI)) - Math.PI;
        wide = Math.max(wide, Math.hypot(v.x, v.z));
        if (s > 0.02 && s < 0.4) low = Math.min(low, new THREE.Box3().setFromObject(m.model.parts.hand, true).min.y);
        if (s > 0.25 && s < 0.45) {
          const f = at(footR);
          post.from ||= f;
          Object.assign(post, { up: Math.max(post.up, f.y), slid: Math.max(post.slid, f.distanceTo(post.from)) });
          pushes = Math.max(pushes, at(footL).y);
        }
      }
      was = a;
    });
    const turns = -round / (2 * Math.PI);
    const whole = hp < 0.5 ? 2 : 1;
    assert.ok(turns > whole && turns < whole + 0.5, `it goes round ${turns.toFixed(2)} times`);
    // (The ring on the ground is 7.5 m across the middle of him.)
    assert.ok(wide > GRIMTHRESH_SKILLS.reap.r - 1 && low < 0.3 && low > -0.1, `its point is ${wide.toFixed(1)} m out, its blade ${low.toFixed(2)} from the ground`);
    assert.ok(post.up < 0.8 && post.slid < 0.35 && pushes > 1.1, `he turns on one foot (${post.up.toFixed(2)} m up, ${post.slid.toFixed(2)} m off), pushing with the other (${pushes.toFixed(2)})`);
  }
  // Every point of the ring is passed while the attack is landing, and he ends as he began.
  assert.equal(whirlOf({ name: 'reap', s: -0.3, wind: 0.95 }, false), -0);
  assert.ok(Math.abs(whirlOf({ name: 'reap', s: 0.7, wind: 0.95 }, false) + 2 * Math.PI) < 1e-9);
});

test('he brings the scythe down over his hat into the ground ahead of him, both hands to it', () => {
  const m = ready();
  let [high, hit] = [0, null];
  strikes(m, 'slam', (s) => {
    high = Math.max(high, pointOf(m.model.parts.hand, [0, GRIM_AT.scythe.head, 0]).y);
    if (!hit && s >= 0.03) hit = { tip: tip(m), left: at(m.model.parts.handL), rod: [butt(m), pointOf(m.model.parts.hand, [0, GRIM_AT.scythe.head, 0])] };
  });
  assert.ok(high > 12, `it goes up to ${high.toFixed(1)} m`);
  assert.ok(hit.tip.y < 0.3 && hit.tip.y > -1.4, `its point is at ${hit.tip.y.toFixed(2)} m`);
  assert.ok(hit.tip.z > 5 && Math.abs(hit.tip.x) < GRIMTHRESH_SKILLS.slam.w / 2, `it comes down ${hit.tip.z.toFixed(1)} m ahead, ${hit.tip.x.toFixed(1)} to the side`);
  const off = new THREE.Line3(...hit.rod).closestPointToPoint(hit.left, true, new THREE.Vector3()).distanceTo(hit.left);
  assert.ok(off < 1.6, `his other hand is ${off.toFixed(2)} m from the shaft`);
});

test('the flail goes round over his head and comes down three times, four when he burns, each where the ground breaks', () => {
  for (const [hp, n] of [[1, 3], [0.4, 4]]) {
    const m = ready({ hp });
    const over = [9, -9];
    const near = Array(n).fill(9);
    let up = 0;
    strikes(m, 'flail', (s) => {
      const v = end(m);
      if (s < -0.12 && s > -0.4) {
        assert.ok(v.y > at(m.model.parts.head).y, `at ${s.toFixed(2)} it is over his head`);
        over[0] = Math.min(over[0], v.x);
        over[1] = Math.max(over[1], v.x);
      }
      for (let k = 0; k < n; k++) {
        const [x, z] = lashSpot(k);
        if (Math.abs(s - lashAt(k, n)) < 0.05) near[k] = Math.min(near[k], v.distanceTo(new THREE.Vector3(x * S, 0.5, z * S)));
        if (k && Math.abs(s - (lashAt(k, n) + lashAt(k - 1, n)) / 2) < 0.06) up = Math.max(up, v.y);
      }
    });
    assert.ok(over[1] - over[0] > 3, `it swings ${(over[1] - over[0]).toFixed(1)} m across`);
    near.forEach((d, k) => assert.ok(d < 1.7, `lash ${k} of ${n} lands ${d.toFixed(2)} m off`));
    assert.ok(up > 5, `between them it is ${up.toFixed(1)} m up`);
  }
  const { w, l } = GRIMTHRESH_SKILLS.flail;
  for (let k = 0; k < 4; k++) assert.ok(Math.abs(lashSpot(k)[0] * S) < w / 2 && lashSpot(k)[1] * S < l, 'inside the marked strip');
});

test('his crows knot over him, go down the lane one after another, and come back', () => {
  const m = ready();
  const { crows } = m.model.parts;
  const { l, w } = GRIMTHRESH_SKILLS.crows;
  const far = crows.map(() => 0);
  const low = crows.map(() => 99);
  let knot = 0;
  let landing = 0;
  strikes(m, 'crows', (s) => {
    if (Math.abs(s + 0.45) < 0.01) knot = Math.max(...crows.map((c) => Math.hypot(at(c.g).x, at(c.g).z)));
    crows.forEach((c, i) => {
      const v = at(c.g);
      if (s < 0 || s > 1) return;
      if (v.y < 3) assert.ok(Math.abs(v.x) < w / 2 + 0.6, `crow ${i} is ${v.x.toFixed(1)} m to the side`);
      far[i] = Math.max(far[i], v.z);
      low[i] = Math.min(low[i], v.y);
    });
    if (!landing && s >= 0) landing = Math.max(...crows.filter((c) => at(c.g).y < 4).map((c) => at(c.g).z), 0);
  });
  assert.ok(knot > 0.5 && knot < 5.5, `they gather within ${knot.toFixed(1)} m`);
  assert.ok(landing > 2, `the first is ${landing.toFixed(1)} m down the lane as it lands`);
  far.forEach((d, i) => assert.ok(d > l * 0.55 && low[i] < 3.4, `crow ${i} gets ${d.toFixed(1)} m along it, ${low[i].toFixed(1)} m up`));
  told(m, 'idle', 5);
  for (const c of crows.slice(0, 2)) assert.ok(at(c.g).distanceTo(pointOf(c.home.on, c.home.at)) < 0.4, 'they are home again');
});

test('he takes the bale off his back, and it is on the marked place as the attack lands', () => {
  const m = ready();
  const { bale, handL } = m.model.parts;
  const to = grimthreshBaleAt(m.x, m.z, 0);
  const seen = { held: 99, gone: null, air: 0, last: null };
  strikes(m, 'bale', (s) => {
    if (s > -0.56 && s < -0.42) seen.held = Math.min(seen.held, at(bale).distanceTo(at(handL)));
    if (seen.gone == null && !bale.visible) seen.gone = s;
    if (m.bales?.length) {
      seen.air++;
      seen.last = [s, m.bales[0].mesh.position.clone()];
    }
  });
  assert.ok(seen.held < 2.2, `it is ${seen.held.toFixed(2)} m from his hand`);
  assert.ok(seen.gone > -0.45 && seen.gone < -0.35, `it leaves him at ${seen.gone.toFixed(2)}`);
  assert.ok(seen.air > 18 && Math.abs(seen.last[0]) < 0.05, `it is in the air ${seen.air} frames, to ${seen.last[0].toFixed(2)}`);
  assert.ok(Math.hypot(seen.last[1].x - to.x, seen.last[1].z - to.z) < 1.6, 'it comes down where the ring is');
  told(m, 'chase', 1.2);
  assert.ok(bale.visible && bale.scale.x > 0.99, 'he has another');
});

test('he drives the foot of the scythe into the earth, and he hugs the fire to him and lets it go', () => {
  const m = ready();
  let hit = null;
  let up = 9;
  strikes(m, 'sheaves', (s) => {
    if (s > -0.3 && s < -0.1) up = Math.min(up, butt(m).y);
    if (!hit && s >= 0.04) hit = { butt: butt(m), head: pointOf(m.model.parts.hand, [0, GRIM_AT.scythe.head, 0]) };
  });
  assert.ok(up > 1.2, `he lifts it to ${up.toFixed(2)} m`);
  assert.ok(hit.butt.y < 0 && hit.butt.y > -1.6 && hit.head.y > 6.5, `its foot is at ${hit.butt.y.toFixed(2)}, its head at ${hit.head.y.toFixed(2)}`);
  const b = ready({ hp: 0.4 });
  const { parts: p } = b.model;
  const F = { near: 99, wide: 0, bend: [9, -9], fire: [9, 0] };
  strikes(b, 'pyre', (s) => {
    const hands = at(p.handL).distanceTo(at(p.handR));
    const bend = p.hip.rotation.x + p.body.rotation.x;
    if (s < 0 && s > -0.3) [F.near, F.bend[1], F.fire[0]] = [Math.min(F.near, hands), Math.max(F.bend[1], bend), Math.min(F.fire[0], p.fires[0].scale.y)];
    if (s > 0.02 && s < 0.4) [F.wide, F.bend[0], F.fire[1]] = [Math.max(F.wide, hands), Math.min(F.bend[0], bend), Math.max(F.fire[1], p.fires[0].scale.y)];
  });
  assert.ok(F.wide - F.near > 4, `his hands go from ${F.near.toFixed(1)} to ${F.wide.toFixed(1)} m apart`);
  assert.ok(F.bend[1] > 0.6 && F.bend[0] < -0.25, `he bends from ${F.bend[1].toFixed(2)} to ${F.bend[0].toFixed(2)}`);
  assert.ok(F.fire[1] > F.fire[0] * 1.15, `the fire in him goes from ${F.fire[0].toFixed(2)} to ${F.fire[1].toFixed(2)}`);
});

test('Harvest Moon: once round, and the hand that threw it is out to meet it when it comes back', () => {
  const sp = BOSS_SPECIALS.grimthresh;
  const m = ready();
  const { parts: p } = m.model;
  let [spun, open] = [0, 0];
  m.serverSp = [0, 0, 0, 0, 8, 1];
  m.stateN++;
  m.applyServerAnimState(`${sp.name}wind`);
  for (let i = 0; i < (sp.wind + 1.7) / DT; i++) {
    if (Math.abs(i * DT - sp.wind) < DT / 2) {
      m.stateN++;
      m.applyServerAnimState(sp.name);
    }
    told(m, null, DT);
    const b = blowOf(m);
    if (!b) continue;
    assert.equal(b.name, 'harvestmoon');
    if (b.s < 0.1) spun = Math.min(spun, whirlOf(b, false));
    if (b.s > 0.6 && b.s < 1.4) open = Math.max(open, at(p.handR).y);
  }
  assert.ok(spun < -6, `he goes round ${spun.toFixed(2)}`);
  assert.ok(open > 7, `his hand is up at ${open.toFixed(1)} m`);
});

test('on the landing tour each attack runs the same, landing as its strike begins', () => {
  for (const [name, K] of Object.entries(GRIMTHRESH_SKILLS)) {
    for (const enraged of [false, true]) {
      const wind = K.wind / (enraged ? GRIMTHRESH_RAGE : 1);
      const m = Object.assign(harvester(), { serverAuthoritative: false, blow: null, enraged, state: `${name}wind`, t: wind - 0.2 });
      assert.ok(Math.abs(blowOf(m).s + 0.2) < 1e-9 && blowOf(m).name === name);
      Object.assign(m, { state: name, t: 0.1 });
      assert.equal(blowOf(m).s, 0.1);
      Object.assign(m, { state: 'recover', atk: name, t: 0.1 });
      assert.ok(Math.abs(blowOf(m).s - K.strike - 0.1) < 1e-9);
      Object.assign(m, { state: 'chase' });
      assert.equal(blowOf(m), null);
    }
  }
});

test('one first seen in the middle of an attack comes into it by degrees', () => {
  const m = harvester();
  let was = null;
  let most = 0;
  told(m, 'idle', 0.2);
  told(m, 'slam', 0.5, () => {
    const v = at(m.model.parts.handR);
    if (was) most = Math.max(most, v.distanceTo(was));
    was = v;
  });
  assert.ok(most < 1.1, `his hand jumps ${most.toFixed(2)} m in a frame`);
});

test('left alone he stirs his fire, holds a hand out to a crow, sags from his shoulders and mows', () => {
  const m = told(harvester(), 'idle', 1);
  const { parts: p } = m.model;
  const most = { hand: 0, sag: 0, mow: [9, -9], tend: 99 };
  told(m, null, 130, () => {
    if (at(p.crows[5].g).distanceTo(at(p.fingers)) < 1) most.hand += DT;
    most.sag = Math.max(most.sag, p.hip.rotation.x + p.body.rotation.x);
    if (m.fighting.sp.two > 0.95) most.mow = [Math.min(most.mow[0], tip(m).x), Math.max(most.mow[1], tip(m).x)];
    most.tend = Math.min(most.tend, at(p.handL).distanceTo(pointOf(p.body, [0, 10, 6])));
  });
  assert.ok(most.hand > 1, `a crow is on his hand for ${most.hand.toFixed(1)} s`);
  assert.ok(most.sag > 0.65, `he sags to ${most.sag.toFixed(2)}`);
  assert.ok(most.mow[1] - most.mow[0] > 4, `the blade goes ${(most.mow[1] - most.mow[0]).toFixed(1)} m across`);
  assert.ok(most.tend < 2.6, `his hand is ${most.tend.toFixed(2)} m from the fire`);
});

test('struck down he comes to his knees on the scythe, bursts, and lies about in pieces with his fire out', () => {
  for (const side of [1, -1]) {
    const m = ready();
    const { parts: p, fire } = m.model;
    Object.assign(m, { dead: true, deadT: 0, deadFlags: {}, deadSide: side, hvy: 0, loot: [1] });
    let [knelt, most] = [null, 0];
    const hip = at(p.hip).y;
    for (let i = 0; i < 171; i++) {
      clock += DT * 1000;
      m.deadAnim(DT);
      m.obj.updateMatrixWorld(true);
      most = Math.max(most, fire.color.r);
      if (i === 60) knelt = { hip: at(p.hip).y, butt: butt(m).y, up: pointOf(p.hand, [0, GRIM_AT.scythe.head, 0]).y, whole: !m.boneFall };
    }
    assert.ok(knelt.whole && knelt.hip < hip * 0.75, `he is down from ${hip.toFixed(1)} to ${knelt.hip.toFixed(1)} m`);
    assert.ok(Math.abs(knelt.butt) < 0.35 && knelt.up > 6.5, `the scythe stands ${knelt.butt.toFixed(2)} to ${knelt.up.toFixed(1)} m`);
    assert.ok(m.boneFall.all.length > 20 && m.boneFall.all.every((q) => q.free), 'nothing holds together');
    for (const g of [p.hat, p.head, p.hand, p.bale, ...p.pads, p.elbowL, p.elbowR, p.armL, p.armR, p.skirts, p.legL, p.legR, p.body, p.hip]) {
      const b = new THREE.Box3().setFromObject(g, true);
      assert.ok(b.min.y - m.y > -0.25 && b.min.y - m.y < 0.6, `a piece lies at ${(b.min.y - m.y).toFixed(2)} m`);
      assert.ok(Math.hypot(at(g).x - m.x, at(g).z - m.z) < 9.5, 'nothing is thrown out of sight');
    }
    assert.ok(p.heap.visible && p.heap.scale.x > 0.99);
    assert.ok(p.crows.every((c) => !c.g.visible), 'the crows are gone');
    assert.ok(most > 1.1 && fire.color.r < 0.45, `his fire flared to ${most.toFixed(2)} and is down to ${fire.color.r.toFixed(2)}`);
  }
});

test('every one is carved the same', () => {
  const [a, b] = [buildGrimthresh(), buildGrimthresh()];
  assert.equal(a.tris, b.tris);
  const one = (m) => { const out = []; m.root.traverse((o) => { if (o.isMesh) out.push(o.geometry); }); return out; };
  one(a).forEach((g, i) => { if (!/skirts/.test(a.root.name)) assert.equal(g.index.count, one(b)[i].index.count); });
});
