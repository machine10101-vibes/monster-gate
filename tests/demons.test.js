import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FAMILY_BY_TYPE } from '../src/entities/mobFamilies.js';
import { TYPES, DEFS, FX, DEMON_KIND, think, animate, clawSide, hangChain, busy, holdsWarn } from '../src/entities/demonAI.js';
import { buildLesserDemon, buildGreaterDemon, DEMON, DEMON_LEG, DEMON_UNIT, CHAIN_SEG, CHAIN_SEGS, GREATER_DEMON_SCALE } from '../src/entities/demonModel.js';
import { chainEnd } from '../src/entities/beastMove.js';
import { serverAnimState } from '../src/entities/serverAnim.js';
import { buildMaterialModel } from '../src/entities/gearModels.js';
import { MONSTERS, DROPS, MATERIALS, MATERIAL_ORDER } from '../src/data/catalog.js';
import { MONSTER_BUILDERS, MONSTER_STATS } from '../src/entities/monsters.js';
import { STATS as SERVER_STATS, createMonsters } from '../server/content.js';
import { OVERWORLD_POSTS } from '../server/overworld-posts.js';
import { motionProfile, bodyOf } from '../server/monsterMotion.js';
import { STORY_QUESTS } from '../src/data/quests.js';

const BOTH = ['lesserdemon', 'greaterdemon'];

test('the Lesser and Greater Demons are monsters of the volcanic wastes, the Greater far the stronger', () => {
  for (const type of BOTH) {
    assert.ok(TYPES.has(type));
    assert.equal(FAMILY_BY_TYPE.get(type)?.TYPES, TYPES, 'registered as a monster family');
    assert.equal(typeof MONSTER_BUILDERS[type], 'function');
    assert.ok(FX[type].deathDur > 0 && FX[type].plateY > 2);
  }
  const lesser = MONSTERS.find((m) => m.id === 'lesserdemon');
  const greater = MONSTERS.find((m) => m.id === 'greaterdemon');
  assert.equal(lesser.name, 'Lesser Demon');
  assert.equal(greater.name, 'Greater Demon');
  assert.equal(lesser.level, 12);
  assert.equal(greater.level, 160);
  assert.match(lesser.habitat, /Cinderfall/);
  assert.match(greater.habitat, /Caldera/);
  // What the hunter was promised: red skin, horns, long claws, fangs, shackles and dragging chains.
  for (const m of [lesser, greater]) for (const word of [/red/, /horns/, /claws/, /fangs/, /shackle/, /chain/]) assert.match(m.desc, word, `${m.id}: ${word}`);
  assert.ok(DEFS.greaterdemon.hp > DEFS.lesserdemon.hp * 2 && DEFS.greaterdemon.dmg > DEFS.lesserdemon.dmg);
  assert.ok(DEFS.lesserdemon.speed > DEFS.greaterdemon.speed, 'the Lesser is the quicker');
  assert.ok(GREATER_DEMON_SCALE > 1.3);
});

test('World 1 and the game agree on the demons, and World 1 moves the Greater as a heavy monster', () => {
  for (const type of BOTH) {
    const sv = SERVER_STATS[type];
    assert.ok(sv, `the server knows the ${type}`);
    assert.equal(sv.name, DEFS[type].name);
    assert.equal(sv.level, MONSTERS.find((m) => m.id === type).level);
    assert.deepEqual({ hp: sv.hp, dmg: sv.dmg, speed: sv.speed }, MONSTER_STATS[type]);
    assert.equal(sv.aggro, DEFS[type].aggro);
    assert.equal(serverAnimState(type, 'windup'), DEMON_KIND[type].wind);
    assert.equal(serverAnimState(type, 'attack'), DEMON_KIND[type].hit);
    assert.equal(serverAnimState(type, 'chase'), 'chase');
    assert.equal(serverAnimState(type, 'recover'), 'recover');
  }
  const lesser = motionProfile({ type: 'lesserdemon', speed: 3.5 });
  const greater = motionProfile({ type: 'greaterdemon', speed: 3.5 });
  assert.ok(greater.turn < lesser.turn && greater.accel < lesser.accel);
  assert.ok(bodyOf('greaterdemon') > bodyOf('lesserdemon'));
});

test('demons stand in the volcanic tiles, last in each list so no other monster changes its id, with roam spots', () => {
  const where = {};
  for (const [region, posts] of Object.entries(OVERWORLD_POSTS)) {
    const firstDemon = posts.findIndex(([type]) => BOTH.includes(type));
    if (firstDemon < 0) continue;
    where[region] = posts.filter(([type]) => BOTH.includes(type)).map(([type]) => type);
    assert.ok(posts.slice(firstDemon).every(([type]) => BOTH.includes(type)), `${region}: the demons are the last posts`);
    for (const [type, x, z] of posts.slice(firstDemon)) {
      for (const [other, ox, oz] of posts) if (ox !== x || oz !== z) assert.ok(Math.hypot(ox - x, oz - z) >= 16, `${region}: the ${type} stands clear of the ${other}`);
    }
  }
  assert.deepEqual(Object.keys(where).sort(), ['cas-caldera', 'cas-cinderdeep', 'cinderfall']);
  // Cinderfall is where a level 11 story step sends hunters: no Greater Demon waits for them there.
  assert.ok(where.cinderfall.every((type) => type === 'lesserdemon'));
  const spawned = createMonsters().filter((m) => BOTH.includes(m.type));
  assert.equal(spawned.filter((m) => m.type === 'lesserdemon').length, 5);
  assert.equal(spawned.filter((m) => m.type === 'greaterdemon').length, 3);
  for (const m of spawned) {
    assert.match(m.id, /^wild_[a-z-]+_(lesser|greater)demon_\d+$/);
    assert.ok(m.roam?.length >= 4, `${m.id} has somewhere to walk`);
  }
});

test('the story hunts both demons, at levels that can face them', () => {
  const steps = STORY_QUESTS.flatMap((q) => q.steps.filter((s) => s.kind === 'kill').map((s) => ({ q, s })));
  const lesser = steps.find(({ s }) => s.types?.includes('lesserdemon'));
  const greater = steps.find(({ s }) => s.types?.includes('greaterdemon'));
  assert.ok(lesser && greater);
  assert.ok(lesser.q.level >= 11 && lesser.q.level < 20);
  assert.ok(greater.q.level >= 48);
});

test('demon parts exist with models and the flat merchant price', () => {
  assert.deepEqual(DROPS.lesserdemon.map((x) => x.id), ['demonclaw', 'demonfang']);
  assert.deepEqual(DROPS.greaterdemon.map((x) => x.id), ['demonclaw', 'greaterhorn', 'hellshackle']);
  for (const id of ['demonclaw', 'demonfang', 'greaterhorn', 'hellshackle']) {
    assert.ok(MATERIALS[id], id);
    assert.equal(MATERIALS[id].price, undefined, 'no per-part price: parts sell for the flat 5');
    assert.ok(MATERIAL_ORDER.includes(id), id);
    assert.ok(buildMaterialModel(id), `${id} has a 3D model`);
  }
});

test('the models are rigged as a body with two jointed arms and legs, a jaw, and a five-length chain on each wrist', () => {
  for (const [build, which] of [[buildLesserDemon, 'lesser'], [buildGreaterDemon, 'greater']]) {
    const d = build();
    for (const k of ['body', 'chest', 'head', 'jaw']) assert.ok(d.parts[k], k);
    assert.equal(d.parts.cloth.length, 2);
    assert.deepEqual(d.parts.arms.map((a) => a.side), [1, -1]);
    assert.deepEqual(d.parts.legs.map((l) => l.side), [1, -1]);
    for (const arm of d.parts.arms) {
      for (const k of ['up', 'fore', 'hand']) assert.ok(arm[k].children.length, `${which} ${k} has geometry`);
      assert.equal(arm.chain.length, CHAIN_SEGS);
      // The chain hangs from the shackle on the forearm, each length from the one before.
      assert.equal(arm.chain[0].parent, arm.fore);
      for (let i = 1; i < CHAIN_SEGS; i++) assert.equal(arm.chain[i].parent, arm.chain[i - 1]);
      for (const seg of arm.chain) assert.ok(seg.children.some((c) => c.isMesh), 'every length has links');
    }
    for (const leg of d.parts.legs) for (const k of ['up', 'shin', 'foot']) assert.ok(leg[k].children.length, k);
    assert.ok(d.tris > 25000 && d.tris < 120000, `${which} triangles ${d.tris}`);
    // Every spawn shares the one sculpt.
    assert.equal(build().tris, d.tris);
  }
  assert.ok(buildGreaterDemon().tris > buildLesserDemon().tris, 'the Greater carries horns, spurs and thicker chain');
  // The skin is red: more red than green and blue together, in every tone of both.
  for (const P of [DEMON.lesser, DEMON.greater]) for (const c of P.skin) assert.ok((c >> 16) > ((c >> 8) & 255) + (c & 255), c.toString(16));
  assert.ok(Math.abs(chainEnd(DEMON_LEG, [0, 0, 0])[0]) < 1e-9, 'the sole is on the ground');
  // The chain is longer than the wrist is high, so some of it always drags.
  assert.ok(CHAIN_SEG * CHAIN_SEGS > 29.6 + 6);
});

/** A demon with a real model and a stubbed game, as World 1 drives it or as this browser does. */
function demon(type, extra = {}) {
  const calls = { tones: 0, slams: 0, dust: 0 };
  const game = {
    audio: { tone: () => calls.tones++, hit: () => {} },
    fx: { burst: () => {}, dust: () => calls.dust++, shockwave: () => calls.slams++ },
    world: { heightAt: () => 3 },
    player: { pos: { x: 0, y: 3, z: 0 } },
    shake: () => {},
    started: true,
  };
  const m = {
    game, type, model: DEFS[type].build(), baseScale: type === 'greaterdemon' ? GREATER_DEMON_SCALE : 1, phase: 0, stun: 0, state: 'idle', t: 0, cd: 0,
    x: 0, y: 3, z: 12, yaw: Math.PI, def: { ...DEFS[type] }, home: { x: 0, z: 12 }, target: null, warn() {}, clearWarn() {}, ...extra,
  };
  return { m, game, calls };
}
const run = (m, secs, ctx = {}) => {
  let r;
  for (let t = 0; t < secs; t += 1 / 60) {
    r = animate(m, 1 / 60, { t, spd: 0, hk: 0, lookSm: 0, ...ctx });
    // The game sets the model's height from what animate returns.
    m.model.root.position.set(m.x, m.y + r.rootY, m.z);
    m.model.root.rotation.y = m.yaw;
    m.model.root.scale.setScalar(m.baseScale);
  }
  return r;
};
/** Where a chain is, link by link: the world height of the top of each length and of its end, above the ground. */
function chainHeights(m, arm) {
  const out = [];
  let y = null;
  arm.chain[0].updateWorldMatrix(true, false);
  for (const seg of arm.chain) {
    seg.updateWorldMatrix(true, false);
    y = seg.matrixWorld.elements[13] - m.y;
    out.push(y);
  }
  const a = m._chain[arm.side];
  out.push(y - CHAIN_SEG * DEMON_UNIT * m.baseScale * Math.cos(Math.min(a[a.length - 1], Math.PI / 2)));
  return out;
}

test('the chains hang from the wrists and drag on the ground, standing and walking, on both demons', () => {
  for (const type of BOTH) {
    const { m } = demon(type, { serverAuthoritative: true, stateN: 4 });
    for (const [state, spd] of [['idle', 0], ['wander', 1.2], ['chase', DEFS[type].speed]]) {
      m.state = state;
      m.stateN++;
      run(m, 1.5, { spd });
      for (const arm of m.model.parts.arms) {
        const h = chainHeights(m, arm);
        const angles = m._chain[arm.side];
        assert.ok(h[0] > 0.35 * m.baseScale, `${type} ${state}: the shackle is off the ground (${h[0]})`);
        assert.ok(angles[0] < 0.8, `${type} ${state}: the chain hangs from the wrist (${angles[0]})`);
        assert.ok(angles[CHAIN_SEGS - 1] > 0.9, `${type} ${state}: its end is laid over toward the ground (${angles[CHAIN_SEGS - 1]})`);
        for (const y of h) assert.ok(y > -0.12 * m.baseScale, `${type} ${state}: no link is under the ground (${y})`);
        assert.ok(Math.abs(h[h.length - 1]) < 0.2 * m.baseScale, `${type} ${state}: the end is on the ground (${h[h.length - 1]})`);
      }
    }
  }
});

test('a chain lifts off the ground link by link as the wrist rises', () => {
  const { m } = demon('lesserdemon');
  const arm = m.model.parts.arms[0];
  run(m, 1);
  const low = [...m._chain[1]];
  // Raise the arm overhead and let the chain settle.
  for (let i = 0; i < 120; i++) {
    arm.up.rotation.x = -2.7;
    hangChain(m, arm, 1 / 60);
  }
  const high = m._chain[1];
  assert.ok(high.filter((a) => a < 0.3).length > low.filter((a) => a < 0.3).length, 'more of it hangs');
  assert.ok(high.every((a, i) => a <= low[i] + 1e-6));
});

test('driven by World 1 the Lesser Demon rakes with alternating hands, the same hand on every screen', () => {
  const s = { serverAuthoritative: true, stateN: 40, state: 'clawwind' };
  const first = clawSide(s);
  assert.ok(first === 1 || first === -1);
  assert.equal(clawSide({ ...s, stateN: 41, state: 'claw' }), first, 'the blow uses the hand that was drawn back');
  assert.equal(clawSide({ ...s, stateN: 44, state: 'clawwind' }), -first);
  assert.equal(clawSide({ ...s, stateN: 48, state: 'clawwind' }), first);
  assert.equal(clawSide({ clawN: 1, state: 'clawwind' }), -clawSide({ clawN: 2, state: 'clawwind' }));

  const { m, calls } = demon('lesserdemon', { serverAuthoritative: true, stateN: 6 });
  run(m, 0.5);
  m.state = 'chase';
  m.stateN = 7;
  run(m, 0.2, { spd: 3.6 });
  assert.ok(calls.tones > 0, 'it shrieks as it starts after a hunter');
  m.state = serverAnimState('lesserdemon', 'windup');
  m.stateN = 8;
  assert.ok(busy(m) && holdsWarn(m));
  run(m, 0.45);
  const side = clawSide(m);
  const [strikeArm, otherArm] = side > 0 ? m.model.parts.arms : [...m.model.parts.arms].reverse();
  assert.ok(strikeArm.up.rotation.x < -1.8, `the striking hand is drawn back over the shoulder (${strikeArm.up.rotation.x})`);
  assert.ok(otherArm.up.rotation.x > strikeArm.up.rotation.x + 1, 'the other hand stays low');
  assert.ok(m.model.mat.emissive.r > 0.1, 'its skin burns as a warning');
  m.state = serverAnimState('lesserdemon', 'attack');
  m.stateN = 9;
  assert.equal(clawSide(m), side);
  run(m, 0.3);
  assert.ok(strikeArm.up.rotation.x > -0.9, `the hand has come down (${strikeArm.up.rotation.x})`);
  assert.equal(calls.dust, 1, 'one blow, one scuff of ash');
  m.state = 'recover';
  m.stateN = 10;
  run(m, 1.2);
  assert.ok(Math.abs(m.model.parts.chest.rotation.y) < 0.05, 'squared up again');
});

test('driven by World 1 the Greater Demon lifts both arms and smites the ground once', () => {
  const { m, calls } = demon('greaterdemon', { serverAuthoritative: true, stateN: 12 });
  run(m, 0.5);
  m.state = serverAnimState('greaterdemon', 'windup');
  m.stateN = 13;
  run(m, 0.7);
  for (const arm of m.model.parts.arms) assert.ok(arm.up.rotation.x < -2, `both arms are overhead (${arm.up.rotation.x})`);
  assert.equal(calls.slams, 0);
  m.state = serverAnimState('greaterdemon', 'attack');
  m.stateN = 14;
  const down = run(m, 0.4);
  for (const arm of m.model.parts.arms) assert.ok(arm.up.rotation.x > -1.6);
  assert.equal(calls.slams, 1, 'one shock where the fists land');
  assert.ok(down.rootY < -0.05, 'it drops into the blow');
  m.state = 'recover';
  m.stateN = 15;
  const up = run(m, 1.5);
  assert.ok(Math.abs(up.rootY) < 0.05, 'standing again');
});

test('on their own both demons scream at the sight of a hunter, close in, and strike for their damage', () => {
  for (const type of BOTH) {
    const { m, game } = demon(type);
    const K = DEMON_KIND[type];
    const P = { pos: game.player.pos, dead: false, hits: [], hurt(d) { this.hits.push(d); return true; } };
    const seen = new Set();
    const dt = 1 / 30;
    for (let f = 0; f < 30 * 10; f++) {
      m.t += dt;
      m.cd -= dt;
      const dx = P.pos.x - m.x;
      const dz = P.pos.z - m.z;
      const dist = Math.hypot(dx, dz);
      const [vx, vz] = think(m, dt, { g: game, P, dx, dz, dist, sees: dist < m.def.aggro, toP: Math.atan2(dx, dz) });
      m.x += vx * dt;
      m.z += vz * dt;
      seen.add(m.state);
    }
    for (const s of ['roar', 'chase', K.wind, K.hit, 'recover']) assert.ok(seen.has(s), `${type} ${s}`);
    assert.ok(P.hits.length >= 2, `${type} blows landed: ${P.hits.length}`);
    assert.ok(P.hits.every((d) => d === DEFS[type].dmg));
    assert.ok(Math.hypot(m.x, m.z) < K.reach + 0.6, `${type} closes to reach`);
  }
});
