import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import * as THREE from 'three';
import { MAGMA_LORD_SKILLS as SK } from '../src/data/magmaLord.js';
import { glance } from '../src/entities/beastMoves.js';
import { JOINT_TYPES } from '../src/entities/limbJoints.js';
import { CORE_BURST, LORD_KIND } from '../src/entities/magmaLord.js';
import { CIN_U as U, LORD_AT } from '../src/entities/magmaLordForm.js';
import { Monster, MONSTER_BUILDERS } from '../src/entities/monsters.js';

/** Kharzul's body (src/entities/magmaLordForm.js) and how he goes about it (src/entities/magmaLord.js), as World 1 drives him. */
const DT = 1 / 60;
const LORD = 'magmalord';
const realNow = Date.now;
let clock = 1e9;
Date.now = () => clock;
after(() => { Date.now = realNow; });
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const quiet = () => new Proxy({}, { get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : () => ({ mesh: new THREE.Object3D() })) });
const at = (o) => o.getWorldPosition(V());
const meshes = (root) => { const out = []; root.traverse((o) => o.isMesh && out.push(o)); return out; };
const box = (o) => new THREE.Box3().setFromObject(o, true);
const show = (v) => v.toArray().map((n) => n.toFixed(2)).join(' ');

function lord(state = 'chase', { hp = 1, id = 'm1' } = {}) {
  const m = new Monster({
    scene: new THREE.Scene(), monsters: [], fx: quiet(), vfx: quiet(), audio: quiet(), hud: quiet(), time: 0,
    shake() {}, punch() {}, slowmo() {}, spawnProjectile() {}, screenOf: () => [0, 0, false],
    world: { heightAt: () => 0, isWater: () => false, resolve: () => false, playable: () => true, clampToZone: (x, z) => [x, z], realm: 'over', canStep: () => true },
    player: { pos: { x: 0, y: 0, z: 9 }, dead: false },
  }, LORD, 0, 0);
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
/** One of his attacks from the first moment of it until he is himself again: `seen(m, s)`, s seconds from the landing. */
function attack(name, seen, how = {}) {
  const m = lord('chase', how);
  run(m, 0.7);
  let s = -SK[name].wind;
  for (const [state, secs, speed] of [[`${name}wind`, SK[name].wind], [name, SK[name].strike, SK[name].lunge], ['recover', 0.55], ['chase', 0.6]]) {
    m.stateN++;
    m.applyServerAnimState(state);
    run(m, secs, { speed, seen: () => seen(m, (s += DT)) });
  }
  return m;
}
/** The middle of the head of his maul, from where he stands. */
const maul = (m) => m.model.parts.hand.localToWorld(V(0, LORD_AT.maul[0] * U, 0)).sub(m.obj.position);
const butt = (m) => m.model.parts.hand.localToWorld(V(0, LORD_AT.butt * U, 0)).sub(m.obj.position);
/** How far his left palm is from the haft, by the size of him. */
const off = (m) => { const F = m.model.fighter; const q = F.weapon.node.worldToLocal(at(F.handL)); return Math.hypot(q.x, q.z); };
const ribs = (m) => Math.min(-m.model.parts.ribL.rotation.y, m.model.parts.ribR.rotation.y);
const face = (m) => Math.min(-m.model.parts.maskL.rotation.y, m.model.parts.maskR.rotation.y);
/** Runs him on to the first stretch in which the habit `n` is what he does, by the dice every screen throws. */
function until(m, n) {
  let from = 0;
  while (Math.floor(glance(m, from + 0.1, LORD_KIND.beat.every).what * 0.999 * (LORD_KIND.habits.length + 1)) !== n) from += LORD_KIND.beat.every;
  run(m, from - m.t);
}

test('Kharzul is a body of his own with a mountain for a back, and burns by himself', () => {
  const a = MONSTER_BUILDERS[LORD]();
  const b = MONSTER_BUILDERS[LORD]();
  const { parts: p } = a;
  const n = meshes(a.root).reduce((t, m) => t + m.geometry.index.count / 3, 0);
  assert.ok(n > 90000 && n < 150000, `${n} triangles`);
  assert.ok(!JOINT_TYPES.includes(LORD), 'his wrists and ankles are his own');
  assert.equal(p.boulder.visible, false, 'nothing in his left hand until he tears it out of the floor');
  for (const k of ['jaw', 'heart', 'vent', 'capL', 'capR', 'flamesL', 'flamesR', 'ribL', 'ribR', 'maskL', 'maskR', 'skirts', 'boulder']) assert.ok(meshes(p[k]).length, k);
  const [one, two] = [meshes(a.root), meshes(b.root)];
  assert.equal(one.length, two.length);
  one.forEach((m, i) => assert.equal(m.geometry, two[i].geometry, 'every one of him shares the carving'));
  for (const k of ['fire', 'ember', 'forge']) {
    assert.ok(one.some((m) => m.material === a[k]), `${k} is on him`);
    assert.notEqual(a[k], b[k], 'each burns by himself');
  }
  const m = lord('idle');
  run(m, 0.5);
  const tall = box(m.model.parts.head).max.y;
  assert.ok(tall > 8.6 && tall < 11, `${tall} m to the points of his horns`);
  assert.ok(at(p.vent).z < -0.2, 'the crater is behind him');
});

test('the maul goes up over his crown and comes down on the middle of the ring', () => {
  let high = 0;
  let low = 9;
  let out = 0;
  attack('maulfall', (m, s) => {
    const r = maul(m);
    if (s < -0.1) high = Math.max(high, r.y - box(m.model.parts.head).max.y);
    if (s < 0 || s > 0.35) return;
    low = Math.min(low, box(m.model.parts.hand).min.y);
    out = Math.max(out, r.z);
  });
  assert.ok(high > 1, `${high} m over the points of his horns`);
  assert.ok(low < 0.35 && low > -0.35, `it strikes the floor: ${low}`);
  assert.ok(out > SK.maulfall.off - 1.4 && out < SK.maulfall.off + SK.maulfall.r - 1, `${out} m out, where the ring is ${SK.maulfall.off}`);
});

test('the sweep goes from out behind his right shoulder to his left, no higher than a hunter and off the floor all the way', () => {
  let from = -9;
  let to = 9;
  let low = 9;
  let over = 0;
  attack('lavasweep', (m, s) => {
    const r = maul(m);
    if (s > -0.4 && s < -0.2) from = Math.max(from, r.x);
    if (s > 0 && s < 0.3) to = Math.min(to, r.x);
    if (s > -0.2 && s < 0.3) low = Math.min(low, box(m.model.parts.hand).min.y);
    if (s > -0.03 && s < 0.12) over = Math.max(over, box(m.model.parts.hand).min.y);
  });
  assert.ok(from > 6 && to < -2.6, `from ${from} to ${to}`);
  assert.ok(low > -0.2, `${low} m off the floor`);
  assert.ok(over < 1.5, `the lowest of it is ${over} m up: a hunter is taller`);
});

test('he goes down the hall shoulder first, running all the while, the maul behind him', () => {
  const ahead = [];
  let lead = 9;
  attack('surge', (m, s) => {
    if (s < 0.12 || s > 0.45) return;
    const p = m.model.parts;
    lead = Math.min(lead, at(p.armL).z - at(p.armR).z);
    assert.ok(maul(m).z < 0, `it trails him: ${maul(m).z}`);
    ahead.push(Math.sign(at(p.kneeL).z - at(p.kneeR).z));
  });
  assert.ok(lead > 2, `his left shoulder leads by ${lead}`);
  const changes = ahead.filter((v, i) => i && v !== ahead[i - 1]).length;
  assert.ok(changes >= 1, `his legs pass one another ${changes} times`);
});

test('the ball comes up out of the floor in his left hand, goes over his head on it, and is on the mark as the blow lands', () => {
  const track = [];
  const wind = SK.meteor.wind;
  const m = attack('meteor', (k, s) => {
    const b = k.model.parts.boulder;
    track.push({ s, on: b.visible, p: at(b), hand: at(k.model.parts.handL) });
  });
  const [first] = track.filter((q) => q.on);
  const last = track.findLast((q) => q.on);
  assert.ok(first.p.y < 1 && first.s < -wind * 0.6, `out of the floor: ${first.p.y} at ${first.s}`);
  const carried = track.filter((q) => q.s > -wind * 0.62 && q.s < -wind * 0.3);
  const far = Math.max(...carried.map((q) => q.p.distanceTo(q.hand)));
  assert.ok(carried.length > 10 && carried.every((q) => q.on) && far < 2.6, `with his hand on it: ${far}`);
  const top = carried.at(-1);
  assert.ok(top.p.y > top.hand.y + 0.6 && top.p.y > 9, `over his head: ${top.p.y}`);
  assert.ok(last.s < 0.02 && last.s > -0.05 && last.p.y < 2.6, `it is there as it lands: ${last.p.y} at ${last.s}`);
  assert.ok(Math.abs(last.p.z - SK.meteor.off) < 1.6, `where the mark lies: ${last.p.z}`);
  assert.ok(track.filter((q) => q.s > 0.02).every((q) => !q.on) && m.throwTo, 'and he has nothing in his hand after it');
});

test('for the eruption he drives the butt of it into the floor in both hands, and the crater goes up', () => {
  let low = 9;
  let worst = 0;
  let tall = 0;
  let banked = 0;
  attack('eruption', (m, s) => {
    if (s < -SK.eruption.wind + 0.05) banked = m.model.parts.vent.scale.y;
    if (s > 0.04 && s < 0.4) {
      low = Math.min(low, butt(m).y);
      worst = Math.max(worst, off(m));
      tall = Math.max(tall, m.model.parts.vent.scale.y);
      assert.ok(maul(m).y > butt(m).y + 5, 'its head is up');
    }
  });
  assert.ok(low < 0.45 && low > -0.4, `the butt of it at ${low}`);
  assert.ok(worst < 0.14, `his left hand is ${worst} off the haft`);
  assert.ok(tall > banked * 1.6, `the fire on it from ${banked} to ${tall}`);
});

test('for the firestorm he shuts himself up, and then throws his ribs and his face open on what is in him', () => {
  let shut = 9;
  let ribbed = 0;
  let faced = 0;
  let wide = 0;
  attack('firestorm', (m, s) => {
    const p = m.model.parts;
    if (s > -0.4 && s < -0.15) shut = Math.min(shut, ribs(m));
    if (s > 0.2 && s < 0.6) { ribbed = Math.max(ribbed, ribs(m)); faced = Math.max(faced, face(m)); wide = Math.max(wide, at(p.elbowR).x - at(p.elbowL).x); }
  }, { hp: 0.4 });
  assert.ok(shut < 0.15, `held in: ${shut}`);
  assert.ok(ribbed > 0.9 && faced > 0.9, `his ribs ${ribbed}, his face ${faced}`);
  assert.ok(wide > 6, `his arms out: ${wide}`);
});

test('the face holds until he is half beaten, and hangs open from then on', () => {
  const [well, hurt] = [lord('chase'), lord('chase', { hp: 0.4 })];
  run(well, 3);
  run(hurt, 3);
  assert.ok(face(well) < 0.05, `whole: ${face(well)}`);
  assert.ok(face(hurt) > 0.4, `split: ${face(hurt)}`);
  assert.ok(hurt.model.ember.color.r > well.model.ember.color.r, 'and he burns the hotter');
});

test('his heart beats, and it is in his arms a moment after', () => {
  const m = lord('idle');
  run(m, 2);
  const heart = [];
  const seams = [];
  run(m, 4, { seen: () => { heart.push(m.model.parts.heart.scale.x); seams.push(m.model.fire.color.r); } });
  const peaks = (a) => a.map((v, i) => (i && i < a.length - 1 && v > a[i - 1] && v >= a[i + 1] && v > Math.min(...a) + (Math.max(...a) - Math.min(...a)) * 0.85 ? i : -1)).filter((i) => i >= 0);
  const [h, f] = [peaks(heart), peaks(seams)];
  assert.ok(h.length >= 2 && h.length <= 4, `${h.length} beats in four seconds`);
  const lag = f.find((i) => i >= h[0]) - h[0];
  assert.ok(lag > 3 && lag < 16, `the seams follow it by ${lag} frames`);
});

test('left alone he takes a coal out of his ribs and eats it', () => {
  const m = lord('idle');
  until(m, 0);
  const p = m.model.parts;
  let open = 0;
  let heart = 9;
  let mouth = 9;
  run(m, LORD_KIND.beat.every, { seen: () => {
    open = Math.max(open, -p.ribL.rotation.y);
    if (!p.boulder.visible) return;
    heart = Math.min(heart, at(p.boulder).distanceTo(at(p.heart)));
    mouth = Math.min(mouth, at(p.boulder).distanceTo(p.jaw.localToWorld(V(0, 0, 8 * U))));
  } });
  assert.ok(open > 0.2, `his ribs let his hand in: ${open}`);
  assert.ok(heart < 4 && mouth < 3.2, `the coal from ${heart} m off his heart to ${mouth} m off his mouth`);
  assert.equal(p.boulder.visible, false, 'and it is gone');
});

test('and he lays his palm on the floor, and holds his heart still to listen', () => {
  const m = lord('idle');
  until(m, 3);
  let low = 9;
  let still = 9;
  run(m, LORD_KIND.beat.every, { seen: () => { low = Math.min(low, box(m.model.parts.handL).min.y); still = Math.min(still, m.model.ember.color.r); } });
  assert.ok(low < 0.35 && low > -0.3, `his hand is ${low} off it`);
  assert.ok(still < 0.6, `he burns low: ${still}`);
});

test('his special is struck on its marks: held in, burst, and the maul after it', () => {
  const rows = CORE_BURST();
  assert.ok(rows.every((r, i) => Number.isFinite(r[0]) && (!i || r[0] > rows[i - 1][0])), 'one after another');
  const m = lord('chase');
  run(m, 0.7);
  const seen = {};
  let s = -1.35;
  m.serverSp = [0, 0, 0, 0, 8, 1];
  for (const [state, secs] of [['coreburstwind', 1.35], ['coreburst', 1.5]]) {
    m.stateN++;
    m.applyServerAnimState(state);
    run(m, secs, { seen: () => {
      s += DT;
      for (const [k, t] of [['held', -0.2], ['burst', 0.3], ['last', 0.95]]) if (Math.abs(s - t) < DT / 2) seen[k] = { ribs: ribs(m), face: face(m), light: m.model.ember.color.r, heart: m.model.parts.heart.scale.x, maul: maul(m) };
    } });
  }
  assert.ok(seen.held.ribs < 0.1 && seen.held.heart < 0.9, `held in: ${seen.held.ribs} ${seen.held.heart}`);
  assert.ok(seen.burst.ribs > 0.8 && seen.burst.face > 0.8 && seen.burst.light > 1.2, `burst: ${seen.burst.ribs} ${seen.burst.face} ${seen.burst.light}`);
  assert.ok(seen.last.maul.y < 3 && seen.last.maul.z > 4 && Math.abs(seen.last.maul.x) < 1.6, `the maul is down: ${show(seen.last.maul)}`);
});

test('nothing of him goes through the floor', () => {
  for (const name of Object.keys(SK)) {
    let least = [9, ''];
    attack(name, (m, s) => {
      if (Math.round(s / DT) % 6) return;
      const p = m.model.parts;
      for (const k of ['legL', 'legR', 'skirts', 'body', 'elbowL', 'hand']) {
        const y = box(p[k]).min.y;
        if (y < least[0]) least = [y, `${k} at ${s.toFixed(2)}`];
      }
    }, { hp: name === 'firestorm' ? 0.4 : 1 });
    assert.ok(least[0] > -0.4, `${name}: ${least[0].toFixed(3)} m, his ${least[1]}`);
  }
});

test('beaten, he goes down on his knees and his fists, the crater uppermost, and it goes out', () => {
  for (const side of [1, -1]) {
    const m = lord('chase');
    run(m, 0.5);
    const p = m.model.parts;
    const stood = at(p.hip).y;
    Object.assign(m, { dead: true, deadT: 0, deadFlags: {}, deadSide: side, hvy: 0, loot: [1] });
    run(m, 0.36);
    assert.ok(ribs(m) > 0.6 && face(m) > 0.6 && m.model.ember.color.r > 1.2, `it comes up in him: ${ribs(m)} ${face(m)} ${m.model.ember.color.r}`);
    run(m, 0.64);
    assert.ok(at(p.hip).y < stood * 0.86, `he is on his knees: ${at(p.hip).y} of ${stood}`);
    run(m, 2.3);
    const top = box(p.body).max.y;
    assert.ok(at(p.vent).y > at(p.head).y + 1, 'the crater is over his head');
    assert.ok(V(0, 1, 0).applyQuaternion(p.vent.parent.getWorldQuaternion(new THREE.Quaternion())).z > 0.3, 'he is bowed');
    assert.ok(top < 9, `and he is a small mountain: ${top}`);
    for (const k of ['handL', 'handR']) assert.ok(box(p[k]).min.y < 0.7, `his ${k} is on the floor: ${box(p[k]).min.y}`);
    for (const k of ['maskL', 'maskR']) assert.ok(box(p[k]).max.y < 2.4 && at(p[k]).distanceTo(at(p.head)) > 1.2, `the ${k} lies by itself: ${box(p[k]).max.y}`);
    const low = box(m.obj).min.y;
    assert.ok(low > -0.35, `nothing of him goes into it: ${low}`);
    assert.ok(m.model.fire.color.r < 0.2 && p.vent.scale.y < 0.3, `he is out: ${m.model.fire.color.r} ${p.vent.scale.y}`);
  }
});
