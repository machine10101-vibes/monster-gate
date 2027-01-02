import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DEFS, TYPES } from '../src/entities/forestAI.js';
import { FAMILY_BY_TYPE } from '../src/entities/mobFamilies.js';
import { think } from '../src/entities/bearAI.js';
import { animate, blowOf, buildGrizzly, hookSide } from '../src/entities/grizzly.js';
import { noteBlow, strokeOf } from '../src/entities/blow.js';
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
  assert.equal(tiles.length, 11);
  for (const tile of ['pinestrand', 'elmshade', 'darkbough', 'mossmere', 'rimewood', 'elderwood', 'gid-emberleaf', 'gid-ambertarn']) assert.ok(tiles.some(([name]) => name === tile), tile);
  for (const [name, posts] of tiles) {
    const bears = posts.filter(([type]) => type === 'grizzly');
    assert.equal(bears.length, 1, `${name}: one bear, it hunts alone`);
    assert.equal(posts[posts.length - 1][0], 'grizzly', `${name}: the bear is the last post`);
    const [, x, z] = bears[0];
    for (const [type, ox, oz] of posts) if (type !== 'grizzly') assert.ok(Math.hypot(ox - x, oz - z) >= 25, `${name}: clear of the ${type} post`);
  }
  const bears = createMonsters().filter((m) => m.type === 'grizzly');
  assert.equal(bears.length, 11);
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

test('the bear model is rigged: a back in three pieces, shoulders that ride over four legs, a jaw and ears', () => {
  const b = buildGrizzly();
  assert.equal(b.parts.legs.length, 4);
  assert.equal(b.parts.ears.length, 2);
  assert.equal(b.parts.blades.length, 2);
  for (const k of ['body', 'loin', 'rump', 'neck', 'head', 'jaw']) assert.ok(b.parts[k], k);
  assert.deepEqual(b.parts.strikers.map((x) => x.kind), ['claw', 'claw'], 'it strikes with both forepaws');
  assert.ok(b.tris > 40000 && b.tris < 150000, `triangles ${b.tris}`);
  // All four pads are on the ground.
  b.root.updateMatrixWorld(true);
  b.walk.legs.forEach((L, i) => {
    const y = L.foot.getWorldPosition(L.rest.clone()).y - L.sole;
    assert.ok(Math.abs(y) < 0.02, `foot ${i} is ${y} off the ground`);
  });
  // Every spawn shares the one sculpt.
  assert.equal(buildGrizzly().tris, b.tris);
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
    game, type: 'grizzly', serverId: 'wild_test_grizzly_1', model: buildGrizzly(), baseScale: 1, phase: 0, stun: 0, state: 'idle', t: 0, cd: 0, x: 0, y: 3, z: 12, yaw: Math.PI,
    hp: 260, maxHp: 260, def: { ...DEFS.grizzly }, home: { x: 0, z: 12 }, target: null, warn() {}, clearWarn() {}, ...extra,
  };
  return { m, game, calls };
}
/** World 1 says it is in `state`; then so many seconds of it go by. */
function told(m, state, secs, seen = () => {}) {
  m.stateN = (m.stateN || 0) + 1;
  m.state = serverAnimState('grizzly', state);
  m.t = 0;
  noteBlow(m, state);
  for (let s = 0; s < secs; s += 1 / 60) {
    m.t += 1 / 60;
    if (m.blow) m.blow.t += 1 / 60;
    m.now = (m.now || 0) + 1 / 60;
    animate(m, 1 / 60, { t: m.now, spd: 0, hk: 0, lookSm: 0, dist: 3 });
    seen(blowOf(m)?.s);
  }
}

test('the blow it chooses and the paw it hooks with are the same for the windup and the strike, on every screen', () => {
  const blows = new Set();
  const paws = new Set();
  for (let n = 1; n < 60; n++) {
    const [here, there] = [bear({ serverAuthoritative: true, stateN: n }).m, { type: 'grizzly', serverId: 'wild_test_grizzly_1', serverAuthoritative: true, stateN: n + 1 }];
    noteBlow(here, 'windup');
    const [kind, paw] = [strokeOf(here, 3), hookSide(here)];
    here.stateN++;
    noteBlow(here, 'attack');
    noteBlow(there, 'attack'); // one that came into sight as the blow fell
    for (const m of [here, there]) assert.deepEqual([strokeOf(m, 3), hookSide(m)], [kind, paw]);
    blows.add(kind);
    paws.add(paw);
  }
  assert.deepEqual([blows.size, paws.size], [3, 2], 'it uses all three blows, and both paws');
});

test('driven by World 1 it stands up for the slam and is down on both paws as the wound lands', () => {
  const { m, calls } = bear({ serverAuthoritative: true });
  told(m, 'idle', 0.5);
  const level = m.model.parts.body.position.y;
  told(m, 'chase', 0.2);
  assert.ok(calls.tones > 0, 'it bellows as it starts after a hunter');
  // The next blow that is the slam: a stand to its full height, both paws over its head.
  while (strokeOf({ ...m, blow: { n: m.stateN + 1 } }, 3) !== 0) m.stateN++;
  let tall = 0;
  let paws = 0;
  told(m, 'windup', 0.55, () => {
    m.model.root.updateMatrixWorld(true);
    tall = Math.max(tall, -m.model.parts.body.rotation.x);
    paws = Math.max(paws, Math.min(...m.model.walk.legs.slice(0, 2).map((L) => L.foot.getWorldPosition(L.rest.clone()).y)));
  });
  assert.ok(tall > 1, `reared ${tall}`);
  assert.ok(paws > 2.2, `its paws are ${paws} m up`);
  assert.equal(calls.slams, 0);
  told(m, 'attack', 0.12);
  assert.ok(-m.model.parts.body.rotation.x < 0.25, 'back down on all fours');
  assert.ok(m.model.parts.body.position.y < level, 'and lower than it stands');
  assert.equal(calls.slams, 1, 'one landing, one burst of dust');
  told(m, 'attack', 0.2);
  told(m, 'recover', 1);
  assert.equal(calls.slams, 1);
  assert.ok(Math.abs(m.model.parts.body.rotation.x) < 0.06);
  assert.ok(Math.abs(m.model.parts.body.position.y - level) < 0.1, 'standing level again');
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
