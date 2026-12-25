import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { Monster } from '../src/entities/monsters.js';
import { noteBlow } from '../src/entities/blow.js';

/** The Darksycle Dragon (src/entities/darksycle.js): his skeleton, and feet, wings and tail that respect the ground. */
const quiet = () => new Proxy({}, { get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : () => ({ mesh: new THREE.Object3D() })) });
const field = (heightAt = () => 0) => ({
  scene: new THREE.Scene(), monsters: [], fx: quiet(), vfx: quiet(), audio: quiet(), hud: quiet(), time: 0,
  shake() {}, punch() {}, spawnProjectile() {}, screenOf: () => [0, 0, false],
  world: { heightAt, isWater: () => false, resolve: () => false, playable: () => true, clampToZone: (x, z) => [x, z], realm: 'over', canStep: () => true },
  player: { pos: { x: 0, y: 0, z: 30 }, dead: false },
});
const DT = 1 / 60;
const stand = (heightAt) => {
  const m = new Monster(field(heightAt), 'darksycledragon', 0, 0);
  Object.assign(m, { spawnT: 0, yaw: 0, vyaw: 0, prevYaw: 0, serverAuthoritative: true, serverId: 'm1' });
  run(m, 0.5, () => { m.state = 'idle'; });
  return m;
};
function run(m, seconds, each) {
  for (let i = 0; i < Math.round(seconds / DT); i++) {
    each?.(i * DT);
    if (m.dead) m.deadAnim(DT);
    else {
      m.t += DT;
      m.animate(DT, 30);
    }
    m.after?.(i * DT);
  }
}
const walk = (m, speed, turn = 0) => () => {
  m.state = 'chase';
  m.yaw += turn * DT;
  m.x += Math.sin(m.yaw) * speed * DT;
  m.z += Math.cos(m.yaw) * speed * DT;
  m.y = m.game.world.heightAt(m.x, m.z);
};
const at = (o) => o.getWorldPosition(new THREE.Vector3());
/** The lowest any of `o` reaches, over the floor. */
function lowest(o) {
  const v = new THREE.Vector3();
  let low = Infinity;
  o.updateWorldMatrix(true, true);
  o.traverse((n) => {
    const p = n.isMesh && n.geometry.attributes.position;
    if (p) for (let i = 0; i < p.count; i += 2) low = Math.min(low, v.fromBufferAttribute(p, i).applyMatrix4(n.matrixWorld).y);
  });
  return low;
}

test('his pieces are carved once and shared; only the skin of the wings is each dragon\'s own', () => {
  const [a, b] = [stand(), stand()].map((m) => {
    const list = [];
    m.obj.traverse((o) => o.isMesh && list.push(o));
    return list;
  });
  assert.ok(a.length < 50, `${a.length} pieces`);
  const tris = a.reduce((n, o) => n + o.geometry.index.count / 3, 0);
  assert.ok(tris > 60000 && tris < 160000, `${tris} triangles`);
  a.forEach((o, i) => assert.equal(o.geometry === b[i].geometry, !!o.userData.sharedGeo));
  assert.equal(a.filter((o) => !o.userData.sharedGeo).length, 2);
});

test('he stands as a beast does: elbows back, knees forward, hocks behind, every foot on the ground', () => {
  const m = stand();
  m.obj.updateMatrixWorld(true);
  const { legs, knees, hocks, paws, tail, head } = m.model.parts;
  for (let i = 0; i < 4; i++) {
    const [hip, knee, hock, paw] = [legs, knees, hocks, paws].map((l) => at(l[i]));
    const line = (y) => hip.z + ((hock.z - hip.z) * (hip.y - y)) / (hip.y - hock.y);
    if (i < 2) assert.ok(knee.z < line(knee.y) - 0.2, 'an elbow points back');
    else {
      assert.ok(knee.z > line(knee.y) + 0.2, 'a knee points forward');
      assert.ok(hock.z < paw.z, 'the hock stands behind the foot');
    }
    assert.ok(Math.abs(paw.y - 0.17) < 0.03, `foot ${i} at ${paw.y.toFixed(2)}`);
    assert.equal(Math.sign(paw.x), i % 2 ? 1 : -1);
  }
  assert.ok(at(head).y > 4 && lowest(tail[0]) > 0, 'head high, tail clear of the floor');
});

for (const [name, speed, turn] of [['walks', 2.7, 0], ['turns as he goes', 1.8, 0.9], ['strolls', 0.9, 0], ['turns on the spot', 0, 1.6]]) {
  test(`a foot stays where it was set down while he ${name}`, () => {
    const m = stand();
    const { paws, wing } = m.model.parts;
    const was = [];
    const steps = [0, 0, 0, 0];
    let grounded = 4;
    m.after = (s) => {
      m.obj.updateMatrixWorld(true);
      let down = 0;
      m.dusk.feet.forEach((F, i) => {
        const p = at(paws[i]);
        if (F.u >= 1) {
          down++;
          if (was[i]) assert.ok(Math.hypot(p.x - was[i].x, p.z - was[i].z) < 0.06, `foot ${i} slid ${Math.hypot(p.x - was[i].x, p.z - was[i].z).toFixed(3)} m at ${s.toFixed(2)} s`);
          else steps[i]++;
          was[i] = p;
        } else was[i] = null;
        assert.ok(p.y > 0.1 && p.y < 1.2);
      });
      grounded = Math.min(grounded, down);
    };
    run(m, 5, walk(m, speed, turn));
    assert.ok(steps.every((n) => n >= 3), `steps ${steps}`);
    assert.ok(grounded >= 2, `${grounded} feet hold him up`);
    for (const w of wing) assert.ok(lowest(w.sail) > 0.3, 'his wings are clear of the floor');
  });
}

test('on uneven ground each foot finds its own footing', () => {
  const hill = (x, z) => z * 0.18 + (x > 0 ? 0.2 : 0);
  const m = stand(hill);
  run(m, 3, walk(m, 1.5));
  run(m, 1.5, () => { m.state = 'idle'; });
  m.obj.updateMatrixWorld(true);
  m.model.parts.paws.forEach((g, i) => {
    const p = at(g);
    assert.ok(Math.abs(p.y - 0.17 - hill(p.x, p.z)) < 0.12, `foot ${i} is ${(p.y - 0.17 - hill(p.x, p.z)).toFixed(2)} m off the ground`);
  });
});

test('his weight comes down with his wings spread on the floor, not through it', () => {
  const m = stand();
  for (const [state, secs] of [['windup', 0.55], ['attack', 0.35], ['recover', 0.55]]) {
    // The slam: the third of his strokes.
    if (state === 'windup') m.stateN = 1;
    noteBlow(m, state, 0);
    m.state = state === 'attack' ? 'windup' : state;
    run(m, secs, () => {});
    for (const w of m.model.parts.wing) assert.ok(lowest(w.sail) > -0.05, `${state}: ${lowest(w.sail).toFixed(2)}`);
  }
});

test('coming out of anything but his own lash he does not spin', () => {
  const m = stand();
  m.atk = 'slash';
  run(m, 0.3, () => { m.state = 'chase'; });
  m.state = 'recover';
  m.t = 0;
  run(m, 0.6, () => {});
  assert.ok(Math.abs(m.model.root.rotation.y) < 1e-6);
  // Offline he winds it up himself, and goes all the way round.
  let turned = 0;
  m.after = () => { turned = Math.max(turned, Math.abs(m.model.root.rotation.y)); };
  m.state = 'windup';
  m.t = 0;
  run(m, 0.38, () => {});
  m.state = 'recover';
  m.t = 0;
  run(m, 0.4, () => {});
  assert.ok(turned > 4, `${turned}`);
});

test('struck down he comes to rest on the ground: body, neck, tail and wings', () => {
  const m = stand();
  Object.assign(m, { dead: true, deadT: 0, deadFlags: {}, deadSide: 1, loot: [1], hvy: 0 });
  run(m, 1.6);
  const { chest, necks, head, tail, wing } = m.model.parts;
  for (const [name, o] of [['body', chest], ['neck', necks[0]], ['tail', tail[0]], ['wing', wing[0].sail], ['wing', wing[1].sail]]) assert.ok(lowest(o) > -0.4, `${name} ${lowest(o).toFixed(2)}`);
  assert.ok(at(head).y < 1.3 && at(tail[7]).y < 1.3 && at(chest).y < 1.3, 'all of him is down');
});

test('a screen that has watched him for a while and one that has just met him show the same dragon', () => {
  const show = (seen) => {
    const m = new Monster(field(), 'darksycledragon', 0, 0);
    Object.assign(m, { spawnT: 0, yaw: 0, vyaw: 0, prevYaw: 0, serverAuthoritative: true, serverId: 'm1' });
    // World 1's clock runs on whoever is watching.
    let clock = 20 - seen;
    const tick = () => {
      clock += DT;
      m.phase = clock - m.t - DT;
    };
    run(m, seen, () => { m.state = 'idle'; tick(); });
    const go = walk(m, 2.4, 0.2);
    run(m, 4, () => { go(); tick(); });
    return [...m.model.parts.necks, ...m.model.parts.tail, ...m.model.parts.legs, ...m.model.parts.wings].map((g) => g.rotation.toArray().slice(0, 3)).flat();
  };
  const [a, b] = [show(6.1), show(0.8)];
  a.forEach((v, i) => assert.ok(Math.abs(v - b[i]) < 0.06, `${i}: ${v.toFixed(3)} ${b[i].toFixed(3)}`));
});
