import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DEFS, TYPES } from '../src/entities/forestAI.js';
import { FAMILY_BY_TYPE } from '../src/entities/mobFamilies.js';
import { think, animate, maulSide, DUR, REAR } from '../src/entities/bearAI.js';
import { buildGrizzly, BEAR_CHAINS, BEAR_JAW_OPEN } from '../src/entities/bearModel.js';
import { chainEnd } from '../src/entities/beastMove.js';
import { serverAnimState } from '../src/entities/serverAnim.js';
import { buildMaterialModel } from '../src/entities/gearModels.js';
import { MONSTERS, DROPS, MATERIALS, MATERIAL_ORDER } from '../src/data/catalog.js';
import { MONSTER_BUILDERS, MONSTER_STATS } from '../src/entities/monsters.js';
import { STATS as SERVER_STATS, createMonsters } from '../server/content.js';
import { OVERWORLD_POSTS } from '../server/overworld-posts.js';
import { motionProfile, bodyOf } from '../server/monsterMotion.js';

test('the Grizzly Bear is a level 10 lone man-eater of the deep woods, tougher than a whole wolf pack', () => {
  assert.ok(TYPES.has('grizzly'));
  assert.equal(FAMILY_BY_TYPE.get('grizzly')?.TYPES, TYPES, 'registered as a monster family');
  assert.equal(typeof MONSTER_BUILDERS.grizzly, 'function');
  const d = DEFS.grizzly;
  const cat = MONSTERS.find((m) => m.id === 'grizzly');
  assert.equal(cat.name, 'Grizzly Bear');
  assert.equal(cat.level, 10);
  for (const k of ['Darkbough', 'Mossmere', 'Rimewood', 'Pinestrand', 'Elmshade', 'Elderwood', 'Casindora']) assert.match(cat.habitat, new RegExp(k));
  assert.ok(d.hp > DEFS.timberwolf.hp * 3, 'worth a pack of wolves');
  assert.ok(d.dmg > DEFS.timberwolf.dmg);
  assert.ok(d.speed < DEFS.timberwolf.speed, 'a wolf still outruns it');
});

test('World 1 and the game agree on the bear, and World 1 moves it as a heavy beast', () => {
  const sv = SERVER_STATS.grizzly;
  assert.ok(sv, 'the server knows the bear');
  assert.equal(sv.name, DEFS.grizzly.name);
  assert.equal(sv.level, MONSTERS.find((m) => m.id === 'grizzly').level);
  assert.deepEqual({ hp: sv.hp, dmg: sv.dmg, speed: sv.speed }, MONSTER_STATS.grizzly);
  const wolf = motionProfile({ type: 'timberwolf', speed: sv.speed });
  const bear = motionProfile({ type: 'grizzly', speed: sv.speed });
  assert.ok(bear.turn < wolf.turn && bear.accel < wolf.accel, 'it turns and gathers speed like a heavy animal');
  assert.ok(bodyOf('grizzly') > bodyOf('timberwolf'));
  // The server's plain windup and attack play as the rear and the paw coming down.
  assert.equal(serverAnimState('grizzly', 'windup'), 'maulwind');
  assert.equal(serverAnimState('grizzly', 'attack'), 'maul');
  assert.equal(serverAnimState('grizzly', 'chase'), 'chase');
  assert.equal(serverAnimState('grizzly', 'recover'), 'recover');
});

test('one bear stands in each forest tile, last in its list so no other monster changes its id, with roam spots', () => {
  const tiles = Object.entries(OVERWORLD_POSTS).filter(([, posts]) => posts.some(([type]) => type === 'grizzly'));
  assert.equal(tiles.length, 9);
  for (const tile of ['pinestrand', 'elmshade', 'darkbough', 'mossmere', 'rimewood', 'elderwood']) assert.ok(tiles.some(([name]) => name === tile), tile);
  for (const [name, posts] of tiles) {
    const bears = posts.filter(([type]) => type === 'grizzly');
    assert.equal(bears.length, 1, `${name}: one bear, it hunts alone`);
    assert.equal(posts[posts.length - 1][0], 'grizzly', `${name}: the bear is the last post`);
    const [, x, z] = bears[0];
    for (const [type, ox, oz] of posts) if (type !== 'grizzly') assert.ok(Math.hypot(ox - x, oz - z) >= 25, `${name}: clear of the ${type} post`);
  }
  const bears = createMonsters().filter((m) => m.type === 'grizzly');
  assert.equal(bears.length, 9);
  for (const m of bears) {
    assert.match(m.id, /^wild_[a-z-]+_grizzly_\d+$/);
    assert.ok(m.roam?.length >= 4, `${m.id} has somewhere to amble`);
  }
});

test('bear parts exist with models and the flat merchant price', () => {
  const drops = DROPS.grizzly;
  assert.deepEqual(drops.map((x) => x.id), ['bearpelt', 'bearclaw']);
  for (const x of drops) {
    assert.ok(MATERIALS[x.id], x.id);
    assert.equal(MATERIALS[x.id].price, undefined, 'no per-part price: parts sell for the flat 5');
    assert.ok(MATERIAL_ORDER.includes(x.id), x.id);
    assert.ok(buildMaterialModel(x.id), `${x.id} has a 3D model`);
  }
});

test('the bear model is rigged with four three-joint legs, a jaw and ears, within its triangle budget', () => {
  const b = buildGrizzly();
  assert.equal(b.parts.legs.length, 4);
  assert.equal(b.parts.ears.length, 2);
  for (const k of ['body', 'chest', 'hips', 'neck', 'head', 'jaw']) assert.ok(b.parts[k], k);
  for (const leg of b.parts.legs) for (const k of ['up', 'mid', 'paw']) assert.ok(leg[k], k);
  assert.deepEqual(b.parts.legs.map((l) => [l.front, l.side]), [[true, 1], [true, -1], [false, 1], [false, -1]]);
  assert.ok(b.tris > 40000 && b.tris < 150000, `triangles ${b.tris}`);
  // The mouth is sculpted open; at rest the jaw is turned most of the way shut.
  assert.ok(b.parts.jaw.rotation.x < 0 && b.parts.jaw.rotation.x > -BEAR_JAW_OPEN);
  for (const chain of [BEAR_CHAINS.front, BEAR_CHAINS.hind]) {
    const [y] = chainEnd(chain, [0, 0, 0]);
    assert.ok(Math.abs(y - chain[chain.length - 1][0]) < 1e-9);
    assert.ok(chain[chain.length - 1][0] < 1, 'pad at ground level');
  }
  // Every spawn shares the one sculpt.
  assert.equal(buildGrizzly().tris, b.tris);
});

test('the paw that strikes alternates and is the same for the rear and the blow on every screen', () => {
  const m = { serverAuthoritative: true, stateN: 40, state: 'maulwind' };
  const first = maulSide(m);
  assert.ok(first === 1 || first === -1);
  // World 1 counts the blow as the next state: still the same paw.
  assert.equal(maulSide({ ...m, stateN: 41, state: 'maul' }), first);
  // The next maul (recover, chase, windup again: four states on) uses the other paw, and the one after the first again.
  assert.equal(maulSide({ ...m, stateN: 44, state: 'maulwind' }), -first);
  assert.equal(maulSide({ ...m, stateN: 45, state: 'maul' }), -first);
  assert.equal(maulSide({ ...m, stateN: 48, state: 'maulwind' }), first);
  assert.equal(maulSide({ pawN: 1, state: 'maulwind' }), -maulSide({ pawN: 2, state: 'maulwind' }));
});

/** A bear with a real model and stubbed game, as World 1 drives it or as this browser does. */
function bear(extra = {}) {
  const calls = { tones: 0, slams: 0 };
  const game = {
    audio: { tone: () => calls.tones++, hit: () => {} },
    fx: { burst: () => {}, dust: () => {}, shockwave: () => calls.slams++ },
    world: { heightAt: () => 3 },
    player: { pos: { x: 0, y: 3, z: 0 } },
    shake: () => {},
    started: true,
  };
  const m = {
    game, type: 'grizzly', model: buildGrizzly(), baseScale: 1, phase: 0, stun: 0, state: 'idle', t: 0, cd: 0, x: 0, y: 3, z: 12, yaw: Math.PI,
    def: { ...DEFS.grizzly }, home: { x: 0, z: 12 }, target: null, warn() {}, clearWarn() {}, ...extra,
  };
  return { m, game, calls };
}
const run = (m, secs, ctx = {}) => {
  let r;
  for (let t = 0; t < secs; t += 1 / 60) r = animate(m, 1 / 60, { t, spd: 0, hk: 0, lookSm: 0, ...ctx });
  return r;
};
const hindPadDrop = (m) => {
  const leg = m.model.parts.legs[2];
  const pitch = -m.model.parts.body.rotation.x;
  const [y] = chainEnd(BEAR_CHAINS.hind, [leg.up.rotation.x - pitch, leg.mid.rotation.x, leg.paw.rotation.x]);
  return y - BEAR_CHAINS.hind[3][0];
};

test('driven by World 1 it rears on planted hind feet for the windup and comes down with the blow', () => {
  const { m, calls } = bear({ serverAuthoritative: true, stateN: 6 });
  run(m, 0.5);
  assert.ok(Math.abs(m.model.parts.body.rotation.x) < 0.02, 'on all fours at rest');
  m.state = 'chase';
  m.stateN = 7;
  run(m, 0.2, { spd: 4.2 });
  assert.ok(calls.tones > 0, 'it roars as it starts after a hunter');
  m.state = serverAnimState('grizzly', 'windup');
  m.stateN = 8;
  const up = run(m, DUR.maulwind);
  const side = maulSide(m);
  assert.ok(-m.model.parts.body.rotation.x > REAR * 0.8, `reared ${-m.model.parts.body.rotation.x}`);
  assert.ok(up.rootY > 0.05, `its hips rise as it stands: ${up.rootY}`);
  assert.ok(Math.abs(hindPadDrop(m) * 0.03 + up.rootY) < 0.2, 'hind feet stay on the ground');
  const legs = m.model.parts.legs;
  const high = legs.find((l) => l.front && l.side === side);
  const held = legs.find((l) => l.front && l.side !== side);
  assert.ok(high.up.rotation.x < held.up.rotation.x - 0.8, 'the striking paw is the raised one');
  assert.equal(calls.slams, 0);
  m.state = serverAnimState('grizzly', 'attack');
  m.stateN = 9;
  assert.equal(maulSide(m), side, 'the same paw comes down');
  run(m, DUR.maul);
  assert.ok(-m.model.parts.body.rotation.x < REAR * 0.25, 'back down on all fours');
  assert.equal(calls.slams, 1, 'one landing, one burst of dust');
  m.state = 'recover';
  m.stateN = 10;
  const down = run(m, DUR.recover + 0.4);
  assert.ok(Math.abs(m.model.parts.body.rotation.x) < 0.03);
  assert.ok(Math.abs(down.rootY) < 0.12, 'standing level again');
});

test('on its own it roars at the first sight of a hunter, charges, and mauls for its damage', () => {
  const { m, game } = bear();
  const P = { pos: game.player.pos, dead: false, hits: [], hurt(d) { this.hits.push(d); return true; } };
  const seen = new Set();
  const dt = 1 / 30;
  for (let f = 0; f < 30 * 9; f++) {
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
  for (const s of ['roar', 'chase', 'maulwind', 'maul', 'recover']) assert.ok(seen.has(s), s);
  assert.ok(P.hits.length >= 2, `mauls landed: ${P.hits.length}`);
  assert.ok(P.hits.every((d) => d === DEFS.grizzly.dmg));
  assert.ok(Math.hypot(m.x, m.z) < 3.2, 'it closes to reach and stays on the hunter');
});
