import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { Monster } from '../src/entities/monsters.js';
import { noteBlow } from '../src/entities/blow.js';
import { mouthOf } from '../src/entities/volcanumAI.js';
import { GIANT_BUDGE_SKILLS } from '../src/data/giantBudge.js';
import { BOSS_SPECIALS } from '../src/data/bossSpecials.js';

/** The Darksycle Dragon, Volcanum, the Giant Budge Dragon and her young, green and lava (src/entities/dragonMoves.js): their skeleton, and feet, wings and tail that respect the ground. */
const quiet = () => new Proxy({}, { get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : () => ({ mesh: new THREE.Object3D() })) });
const field = (heightAt = () => 0) => ({
  scene: new THREE.Scene(), monsters: [], fx: quiet(), vfx: quiet(), audio: quiet(), hud: quiet(), time: 0,
  shake() {}, punch() {}, spawnProjectile() {}, screenOf: () => [0, 0, false],
  world: { heightAt, isWater: () => false, resolve: () => false, playable: () => true, clampToZone: (x, z) => [x, z], realm: 'over', canStep: () => true },
  player: { pos: { x: 0, y: 0, z: 30 }, dead: false },
});
const DT = 1 / 60;
const stand = (type, heightAt) => {
  const m = new Monster(field(heightAt), type, 0, 0);
  Object.assign(m, { spawnT: 0, yaw: 0, vyaw: 0, prevYaw: 0, phase: 0, serverAuthoritative: true, serverId: 'm1' });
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

const DRAGONS = [
  // How big he is beside the Darksycle Dragon, how high his foot joint is over the ground, and as many triangles as he may have.
  ['the Darksycle Dragon', 'darksycledragon', 1, 0.17, 160000], ['Volcanum', 'volcanum', 1.35, 0.3375, 213594],
  ['the Giant Budge Dragon', 'giantbudgedragon', 1.35, 0.3105, 216000], ['the Budge Dragon', 'budgedragon', 0.28, 0.08, 75000], ['the Lava Budge Dragon', 'lavabudgedragon', 0.41, 0.116, 92000],
];
for (const [name, type, big, sole, most] of DRAGONS) {
  test(`${name}: his pieces are carved once and shared; only the skin of the wings is each dragon's own`, () => {
    const [a, b] = [stand(type), stand(type)].map((m) => {
      const list = [];
      m.obj.traverse((o) => o.isMesh && list.push(o));
      return list;
    });
    assert.ok(a.length < 80, `${a.length} pieces`);
    const tris = a.reduce((n, o) => n + o.geometry.index.count / 3, 0);
    assert.ok(tris > (big < 1 ? 45000 : 60000) && tris < most, `${tris} triangles`);
    a.forEach((o, i) => assert.equal(o.geometry === b[i].geometry, !!o.userData.sharedGeo));
    assert.equal(a.filter((o) => !o.userData.sharedGeo).length, 2);
  });

  test(`${name}: he stands as a beast does: elbows back, knees forward, hocks behind, every foot on the ground`, () => {
    const m = stand(type);
    m.obj.updateMatrixWorld(true);
    const { legs, knees, hocks, paws, tail, head } = m.model.parts;
    for (let i = 0; i < 4; i++) {
      const [hip, knee, hock, paw] = [legs, knees, hocks, paws].map((l) => at(l[i]));
      const line = (y) => hip.z + ((hock.z - hip.z) * (hip.y - y)) / (hip.y - hock.y);
      if (i < 2) assert.ok(knee.z < line(knee.y) - Math.min(0.2, 0.2 * big), 'an elbow points back');
      else {
        assert.ok(knee.z > line(knee.y) + Math.min(0.2, 0.2 * big), 'a knee points forward');
        assert.ok(hock.z < paw.z, 'the hock stands behind the foot');
      }
      assert.ok(Math.abs(paw.y - sole) < 0.03 * Math.min(1, big * 2), `foot ${i} at ${paw.y.toFixed(2)}`);
      assert.equal(Math.sign(paw.x), i % 2 ? 1 : -1);
    }
    assert.ok(at(head).y > Math.min(4, 4 * big) && lowest(tail[0]) > 0, 'head high, tail clear of the floor');
  });

  for (const [how, speed, turn] of [['walks', 2.7, 0], ['turns as he goes', 1.8, 0.9], ['strolls', 0.9, 0], ['turns on the spot', 0, 1.6]]) {
    test(`${name}: a foot stays where it was set down while he ${how}`, () => {
      const m = stand(type);
      const { paws, wing } = m.model.parts;
      const was = [];
      const steps = [0, 0, 0, 0];
      let grounded = 4;
      m.after = (s) => {
        m.obj.updateMatrixWorld(true);
        let down = 0;
        m.drake.feet.forEach((F, i) => {
          const p = at(paws[i]);
          if (F.u >= 1) {
            down++;
            if (was[i]) assert.ok(Math.hypot(p.x - was[i].x, p.z - was[i].z) < 0.06 * Math.min(1, big * 2.8), `foot ${i} slid ${Math.hypot(p.x - was[i].x, p.z - was[i].z).toFixed(3)} m at ${s.toFixed(2)} s`);
            else steps[i]++;
            was[i] = p;
          } else was[i] = null;
          assert.ok(p.y > Math.min(0.1, sole * 0.8) && p.y < 1.2 * big);
          assert.ok(s % 0.1 > DT || lowest(paws[i]) > -0.12 * Math.min(1, big * 1.5), `foot ${i} is through the floor by ${lowest(paws[i]).toFixed(2)} at ${s.toFixed(2)} s`);
        });
        grounded = Math.min(grounded, down);
      };
      run(m, 5, walk(m, speed, turn));
      assert.ok(steps.every((n) => n >= 3), `steps ${steps}`);
      assert.ok(grounded >= 2, `${grounded} feet hold him up`);
      for (const w of wing) assert.ok(lowest(w.sail) > Math.min(0.3, 0.3 * big), 'his wings are clear of the floor');
    });
  }

  test(`${name}: on uneven ground each foot finds its own footing`, () => {
    const hill = (x, z) => z * 0.18 + (x > 0 ? 0.2 : 0);
    const m = stand(type, hill);
    run(m, 3, walk(m, 1.5));
    run(m, 1.5, () => { m.state = 'idle'; });
    m.obj.updateMatrixWorld(true);
    m.model.parts.paws.forEach((g, i) => {
      const p = at(g);
      assert.ok(Math.abs(p.y - sole - hill(p.x, p.z)) < 0.12, `foot ${i} is ${(p.y - sole - hill(p.x, p.z)).toFixed(2)} m off the ground`);
    });
  });

  test(`${name}: his weight comes down with his wings spread on the floor, not through it`, () => {
    const m = stand(type);
    for (const [state, secs] of [['windup', 0.55], ['attack', 0.35], ['recover', 0.55]]) {
      // The slam: the third of his strokes.
      if (state === 'windup') m.stateN = 1;
      noteBlow(m, state, 0);
      m.state = state === 'attack' ? 'windup' : state;
      run(m, secs, () => {});
      for (const w of m.model.parts.wing) assert.ok(lowest(w.sail) > -0.05, `${state}: ${lowest(w.sail).toFixed(2)}`);
    }
  });

  test(`${name}: coming out of anything but his own lash he does not spin`, () => {
    const m = stand(type);
    // What his own lash is called, what he does as he winds it up and for how long, and as it lands.
    const [atk, winds, wind, lands] = { volcanum: ['tail', 'windup', 0.5], darksycledragon: ['slash', 'windup', 0.38], giantbudgedragon: ['sweep', 'sweepwind', 0.85, 'sweep'], budgedragon: [], lavabudgedragon: [] }[type];
    // The young only spin on World 1's strokes.
    if (!atk) return;
    m.atk = atk;
    run(m, 0.3, () => { m.state = 'chase'; });
    m.state = 'recover';
    m.t = 0;
    run(m, 0.6, () => {});
    assert.ok(Math.abs(m.model.root.rotation.y) < 1e-6);
    // Offline he winds it up himself, and goes all the way round.
    let turned = 0;
    m.after = () => { turned = Math.max(turned, Math.abs(m.model.root.rotation.y)); };
    m.state = winds;
    m.t = 0;
    run(m, wind, () => {});
    m.state = lands || 'recover';
    m.t = 0;
    run(m, 0.4, () => {});
    assert.ok(turned > 4, `${turned}`);
  });

  test(`${name}: struck down he comes to rest on the ground: body, neck, tail and wings`, () => {
    const m = stand(type);
    Object.assign(m, { dead: true, deadT: 0, deadFlags: {}, deadSide: 1, loot: [1], hvy: 0 });
    run(m, 1.6);
    const { chest, necks, head, tail, wing } = m.model.parts;
    // The young have big heads for their size.
    const tall = Math.max(big, big < 0.5 ? 0.45 * m.baseScale : 0);
    for (const [name, o] of [['body', chest], ['neck', necks[0]], ['tail', tail[0]], ['wing', wing[0].sail], ['wing', wing[1].sail]]) assert.ok(lowest(o) > -0.4 * big, `${name} ${lowest(o).toFixed(2)}`);
    assert.ok(at(head).y < 1.3 * tall && at(tail[7]).y < 1.3 * big && at(chest).y < 1.3 * tall, `all of him is down: ${[head, tail[7], chest].map((o) => at(o).y.toFixed(2))}`);
  });

  test(`${name}: a screen that has watched him for a while and one that has just met him show the same dragon`, () => {
    const show = (seen) => {
      const m = new Monster(field(), type, 0, 0);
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
}

for (const [name, type] of [['Volcanum', 'volcanum'], ['the Giant Budge Dragon', 'giantbudgedragon']]) test(`${name} roars at the first sight of a hunter on World 1, and not again until they are lost`, () => {
  const m = stand(type);
  run(m, 2, () => { m.state = 'idle'; });
  assert.ok(!(m.roarT > 0));
  let [cries, was, gape] = [0, 0, 0];
  m.after = () => {
    if (m.roarT > was) cries++;
    was = m.roarT;
    gape = Math.max(gape, m.model.parts.jaw.rotation.x);
  };
  run(m, 3, () => { m.state = 'chase'; });
  assert.equal(cries, 1);
  assert.ok(gape > 0.6 && m.roarT === 0, `${gape}`);
  run(m, 0.5, () => { m.state = 'recover'; });
  run(m, 1, () => { m.state = 'chase'; });
  assert.equal(cries, 1, 'not after every blow');
  run(m, 3, () => { m.state = 'idle'; });
  run(m, 1, () => { m.state = 'chase'; });
  assert.equal(cries, 2);
});

test('as Volcanum draws breath the fire climbs his throat, and it is poured from between his jaws', () => {
  const m = stand('volcanum');
  const { flue, jaw, head } = m.model.parts;
  assert.equal(flue.length, 8, 'from the furnace to the jaws');
  // A spell between two beats of his heart, which would light it too.
  Object.assign(m, { serverAuthoritative: false, atk: 'breath', state: 'windup', t: 0, phase: 1.9 });
  run(m, DT, () => {});
  const lit = () => flue.map((f) => f.color.r);
  const before = lit();
  run(m, 0.35, () => {});
  const mid = lit();
  assert.ok(mid[0] - before[0] > 0.15 && mid[7] - before[7] < 0.12, `${before.map((v) => v.toFixed(2))} then ${mid.map((v) => v.toFixed(2))}`);
  run(m, 0.5, () => {});
  Object.assign(m, { state: 'breath', t: 0 });
  run(m, 0.5, () => {});
  assert.ok(Math.min(...lit()) > 0.95, `${lit()}`);
  const from = mouthOf(m).clone();
  const [tip, brow] = [jaw.localToWorld(new THREE.Vector3(0, 0, 1)), at(head)];
  assert.ok(from.y > tip.y && from.distanceTo(tip) < 0.6 && from.z > brow.z + 1.5, 'out of his mouth');
});

/** The Giant Budge Dragon does as World 1 says, and `each` sees her every frame of it, seconds from the moment it lands. */
function nest(list, each) {
  const m = stand('giantbudgedragon');
  let s = 0;
  // Where her leap begins and where it is aimed.
  m.serverSp = [0, 0, 0, 0, 7, 1];
  for (const [state, secs, from] of list) {
    m.applyServerAnimState(state);
    if (from != null) s = from;
    run(m, secs, () => {
      m.obj.updateMatrixWorld(true);
      each(m, (s += DT), state);
    });
  }
  return m;
}

test("the Giant Budge Dragon's gust is the wind of her wings: up on her haunches, one beat after another", () => {
  const { wind, strike } = GIANT_BUDGE_SKILLS.gust;
  let rose = 0;
  let turns = 0;
  let was = 0;
  let going = 0;
  const m = nest([['gustwind', wind, -wind], ['gust', strike], ['recover', 1]], (m, s) => {
    const [l, r] = m.model.parts.wings.map((w) => w.rotation.z);
    assert.ok(Math.abs(l + r) < 1e-6, 'both wings alike');
    if (s < 0) rose = Math.min(rose, m.model.parts.bodyG.rotation.x);
    if (s > -0.1 && s < 0.6) {
      if (going && Math.sign(r - was) !== going) turns++;
      going = Math.sign(r - was);
    }
    was = r;
  });
  assert.ok(rose < -0.35, `reared ${rose.toFixed(2)}`);
  assert.ok(turns >= 4, `${turns} times up or down`);
  run(m, 1, () => { m.state = 'chase'; });
  assert.ok(Math.abs(m.model.parts.bodyG.rotation.x) < 0.1, 'and down on all fours after it');
});

test('the Giant Budge Dragon throws herself in the air with her feet flung out, and lands flat on her belly', () => {
  const sp = BOSS_SPECIALS.giantbudgedragon;
  let top = 0;
  let wide = 0;
  let flat = 9;
  nest([[`${sp.name}wind`, sp.wind, -sp.wind], [sp.name, sp.strike], ['recover', sp.rest]], (m, s) => {
    const { paws, chest, wing } = m.model.parts;
    const feet = paws.map((g) => m.obj.worldToLocal(at(g)));
    if (s < 0) assert.ok(feet.every((p) => p.y * m.obj.scale.y < 0.8), 'she gathers herself with her feet on the ground');
    if (s > 0.2 && s < 0.7) {
      top = Math.max(top, Math.min(...feet.map((p) => p.y * m.obj.scale.y)));
      wide = Math.max(wide, Math.abs(feet[0].x - feet[1].x) * m.obj.scale.x);
    }
    if (s > 0.9 && s < 1.4) flat = Math.min(flat, at(chest).y);
    if (Math.round(s * 60) % 12 === 0) for (const w of wing) assert.ok(lowest(w.sail) > -0.35, `a wing is ${lowest(w.sail).toFixed(2)} under the floor at ${s.toFixed(2)} s`);
  });
  assert.ok(top > 1, `all four feet ${top.toFixed(2)} m up`);
  assert.ok(wide > 3, `${wide.toFixed(2)} m across`);
  assert.ok(flat > 0.6 && flat < 1.5, `her chest is ${flat.toFixed(2)} m up as she lies there`);
});

test("the Giant Budge Dragon's sweep is seen to reach as far as World 1 has it strike", () => {
  const { wind, strike, r } = GIANT_BUDGE_SKILLS.sweep;
  const v = new THREE.Vector3();
  let far = 0;
  nest([['sweepwind', wind, -wind], ['sweep', strike]], (m, s) => {
    if (Math.abs(s) > 0.06) return;
    m.model.parts.tail[0].traverse((n) => {
      const p = n.isMesh && n.geometry.attributes.position;
      if (!p) return;
      for (let i = 0; i < p.count; i += 5) {
        v.fromBufferAttribute(p, i).applyMatrix4(n.matrixWorld);
        far = Math.max(far, Math.hypot(v.x - m.x, v.z - m.z));
      }
    });
  });
  assert.ok(Math.abs(far - r) < 0.6, `her tail reaches ${far.toFixed(2)} m as it lands, and it strikes within ${r}`);
});
