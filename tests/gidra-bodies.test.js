import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { GIDRA_BOSSES, GIDRA_MOBS } from '../src/data/gidraBosses.js';
import { GRAND_KITS } from '../src/data/grandBosses.js';
import { FEL_BOLT } from '../src/data/orcWarband.js';
import { GIDRA_FAMILIES } from '../src/entities/gidra/index.js';
import { kindOf } from '../src/entities/gidra/puppet.js';
import { MONSTER_BUILDERS } from '../src/entities/monsters.js';
import { buildProjectileMesh } from '../src/systems/skillfx.js';
import { bossBody, box, meshes } from './support/bossBody.js';
import { mobBody } from './support/mobBody.js';

/**
 * The bodies of Gidra's three raids (src/entities/gidra), every one of them held to the same few things: it is whole, it is the size the screen can bear, it stands on
 * the floor whatever it is about, all of it moves, its marks are met by something, and it is itself again when the blow is over. One of them alone:
 * node --test --test-name-pattern=splithound tests/gidra-bodies.test.js
 */
const SPECS = Object.fromEntries(GIDRA_FAMILIES.flatMap((f) => [...f.TYPES].map((t) => [t, f.spec])));
/** Those that go into the floor, and in what. */
const UNDER = { veinworm: ['seamburst', 'understone'] };

/** The lowest corner of a body, in metres from the floor: of its pieces' own boxes first, and of the piece that matters, every corner. */
function lowest(m) {
  let least = Infinity;
  const v = new THREE.Vector3();
  const pieces = meshes(m.model.root).filter((o) => o.visible && o.geometry.attributes.position).map((o) => {
    o.geometry.boundingBox || o.geometry.computeBoundingBox();
    return [new THREE.Box3().copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld).min.y, o];
  }).sort((a, b) => a[0] - b[0]);
  for (const [y, o] of pieces) {
    if (y >= least) break;
    const { position } = o.geometry.attributes;
    for (let i = 0; i < position.count; i++) least = Math.min(least, v.fromBufferAttribute(position, i).applyMatrix4(o.matrixWorld).y);
  }
  return least - m.y;
}
const turns = (m) => Object.values(m.model.parts).filter((o) => o?.isObject3D).flatMap((o) => [...o.quaternion.toArray(), ...o.position.toArray()]);

for (const type of Object.keys({ ...GIDRA_BOSSES, ...GIDRA_MOBS }).filter((t) => SPECS[t])) {
  const spec = SPECS[type];
  const boss = GIDRA_BOSSES[type];
  const kind = kindOf(spec);
  const names = boss ? Object.keys(boss.skills) : GIDRA_MOBS[type].thrower ? ['cast'] : Object.keys(spec.moves);
  const SK = boss ? GRAND_KITS[type].kit.skills : {};
  const body = boss ? bossBody(type, SK, spec.U, kind) : mobBody(type, spec.U, { ...kind, ...(GIDRA_MOBS[type].thrower ? { shots: names } : { plain: names }) });
  const goes = (name, seen) => (boss ? body.attack(name, seen, { lunge: SK[name].lunge || 0 }) : body.blow(name, seen));

  test(`${type}: whole, and no more of it than a screen can bear`, () => {
    const { root, parts } = MONSTER_BUILDERS[type]();
    root.updateMatrixWorld(true);
    let tris = 0;
    for (const o of meshes(root)) {
      assert.ok(!o.geometry.attributes.position.array.some(Number.isNaN), 'whole');
      tris += (o.geometry.index?.count ?? o.geometry.attributes.position.count) / 3;
    }
    const most = boss ? (boss.main ? 95000 : 64000) : 26000;
    assert.ok(tris < most, `${Math.round(tris)} triangles`);
    assert.ok(parts.head, 'it has a head to look with');
    const { min, max } = box(root);
    assert.ok(max.y - min.y > 0.5, `${max.y - min.y} m tall`);
    for (const name of names) assert.ok(spec.moves[name], `${name} has its own moves`);
    if (boss) for (const name of names) assert.ok(Math.abs(spec.moves[name].wind - SK[name].wind) < 0.5, `${name} is written for the windup it has`);
  });

  test(`${type}: whatever it is about it is on the floor and not in it`, () => {
    // (A blade or a tooth may bite a little way in.)
    let worst = [9, ''];
    const see = (m, what) => { const y = lowest(m); if (y < worst[0]) worst = [y, what]; };
    let high = -9;
    for (const state of ['idle', 'chase']) for (const [speed, spin] of [[0, 0], [1.4, 0], [3, 0], [0, 1.4]]) {
      let n = 0;
      body.run(body.boss(state), 1.6, { speed, spin, seen: (m) => { if (n++ % 8) return; see(m, `${state} at ${speed}, ${spin}`); if (!speed && !spin) high = Math.max(high, lowest(m)); } });
    }
    for (const name of names) {
      if (UNDER[type]?.includes(name)) continue;
      let n = 0;
      goes(name, (m, s) => { if (n++ % 5 === 0) see(m, `${name} at ${s.toFixed(2)}`); });
    }
    for (let i = 0; i < kind.habits.length; i++) { let n = 0; body.habit(body.boss('idle'), i, (m, u) => { if (n++ % 12 === 0) see(m, `habit ${i} at ${u.toFixed(2)}`); }); }
    assert.ok(worst[0] > -0.45, `${worst[0].toFixed(2)} m: ${worst[1]}`);
    if (!spec.gait?.hover) assert.ok(high < 0.16, `it stands on it: ${high.toFixed(2)} m up`);
  });

  test(`${type}: each blow is its own, lands when its mark does, and leaves it as it was`, () => {
    const seen = {};
    for (const name of names) {
      let before;
      let last;
      let most = 0;
      let wound = 0;
      const m = goes(name, (q, s) => {
        const now = turns(q);
        before ||= now;
        const by = now.reduce((a, v, i) => a + Math.abs(v - before[i]), 0);
        if (s < -0.05) wound = Math.max(wound, by);
        if (Math.abs(s) < 0.2) most = Math.max(most, by);
        if (s >= 0.02 && !seen[name]) seen[name] = now;
        last = now;
      });
      assert.ok(!last.some(Number.isNaN), `${name}: nothing of it is lost`);
      assert.ok(wound > 0.5, `${name}: it can be seen coming, ${wound.toFixed(2)}`);
      assert.ok(most > 1, `${name}: it strikes, ${most.toFixed(2)}`);
      assert.ok([m.obj.position.y, m.obj.rotation.x, m.obj.rotation.z].every((v) => Math.abs(v) < 0.6), `${name}: it is down again`);
    }
    for (const a of names) for (const b of names) if (a < b) assert.ok(seen[a].reduce((t, v, i) => t + Math.abs(v - seen[b][i]), 0) > 1, `${a} is not ${b}`);
  });

  test(`${type}: it falls, and it is gone when the game takes it away`, () => {
    const m = body.boss('chase');
    body.run(m, 0.6);
    const tall = box(m.obj).max.y;
    let low = tall;
    body.dies(m, boss ? 3.2 : 1.8, () => { low = Math.min(low, box(m.model.parts.head).max.y); });
    assert.ok(low < tall * 0.75, `${low.toFixed(2)} of ${tall.toFixed(2)} m`);
    assert.ok(!turns(m).some(Number.isNaN));
  });

  if (GIDRA_MOBS[type]?.thrower) test(`${type}: what it throws leaves its hand, for the place World 1 says`, () => {
    const sent = [];
    body.blow('cast', (m, s) => {
      m.game.spawnProjectile = (o) => sent.push(o);
      if (s < 0) m.serverAim = [0, 1, FEL_BOLT.reach];
    });
    assert.equal(sent.length, 1);
    const [o] = sent;
    assert.ok(buildProjectileMesh(o.kind), o.kind);
    assert.ok(o.y > 0.6 && o.y < 5 && Math.hypot(o.x, o.z) < 2.6, `from ${o.x.toFixed(2)}, ${o.y.toFixed(2)}, ${o.z.toFixed(2)}`);
    assert.ok(Math.hypot(o.x + o.vx * o.life, o.z + o.vz * o.life - FEL_BOLT.reach) < 0.01, 'to where it was aimed');
  });
}
