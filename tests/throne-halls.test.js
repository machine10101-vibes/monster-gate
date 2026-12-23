import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { DAWN_THRONE, HELL_THRONE, THRONE_HALLS, THRONE_CREW_RESPAWN, throneHallAt } from '../src/data/throneHalls.js';
import { DAWN_GUARDS, HELL_GUARDS, THRONE_CASTERS, THRONE_KITS, THRONE_SCALE, THRONE_STATES, LIGHT_BOLT, HELL_BOLT } from '../src/data/throneLords.js';
import { coveWardDepth, coveWardStep, inPirateCove } from '../src/data/pirateCove.js';
import { inSunlessCourt } from '../src/data/sunlessCourt.js';
import { FEL_BOLT } from '../src/data/orcWarband.js';
import { DEN_LANDINGS } from '../src/data/portals.js';
import { DROPS, MONSTERS as BESTIARY } from '../src/data/catalog.js';
import { INSTANCES } from '../src/data/instances.js';
import { QUEST_PLACES } from '../src/data/questPlaces.js';
import { questById } from '../src/data/quests.js';
import { throughGate } from '../src/world/cave.js';
import { INSTANCE_THEMES } from '../src/world/instanceLife.js';
import { MONSTER_STATS, MONSTER_BUILDERS } from '../src/entities/monsters.js';
import { FAMILY_BY_TYPE } from '../src/entities/mobFamilies.js';
import { serverAnimState } from '../src/entities/serverAnim.js';
import { serverState } from '../src/entities/throneAI.js';
import { STATS, createMonsters, zoneAt, activityPlace } from '../server/content.js';
import { World as MmoWorld, denFloorStep } from '../server/world.js';

/** The two throne instances of the eternal war: the Holy Juggernaut inside Dawnspire, the Shadow King inside Hellspire. */

const src = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
const KEEPS = [
  { V: DAWN_THRONE, guards: DAWN_GUARDS, boss: 'holyjuggernaut', marshal: 'dawnmarshal', caster: 'holylightbearer', guard: 'holythroneguard', knight: 'holyknight', keep: 'holyKeep', bolt: LIGHT_BOLT, step: 'crusade', ring: 'consecrate', rage: 'dawnfall', tile: { x: [-288, -144], z: [-432, -288] }, spot: 'dawnspire' },
  { V: HELL_THRONE, guards: HELL_GUARDS, boss: 'shadowking', marshal: 'hellmarshal', caster: 'demonhellcaster', guard: 'demonthroneguard', knight: 'demonknight', keep: 'demonKeep', bolt: HELL_BOLT, step: 'shadowstep', ring: 'dread', rage: 'nightfall', tile: { x: [-144, 0], z: [-576, -432] }, spot: 'hellspire' },
];

for (const K of KEEPS) {
  const { V } = K;
  const plan = V.plan();
  const walkable = (x, z) => V.floorAt(x, z) !== null;
  /** Every cell a hunter can walk to from the entry with the wards in `shut` standing. */
  const reach = (shut = []) => {
    const start = [Math.floor(V.spawn.x - V.ox), Math.floor(V.spawn.z - V.oz)];
    const seen = new Set([start.join()]);
    const queue = [start];
    while (queue.length) {
      const [x, z] = queue.pop();
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx;
        const nz = z + dz;
        if (nx < 0 || nz < 0 || nx >= V.w || nz >= V.d || !plan.open[nz * V.w + nx] || seen.has(`${nx},${nz}`)) continue;
        if (shut.some((w) => coveWardStep(w, V.ox + x + 0.5, V.oz + z + 0.5, V.ox + nx + 0.5, V.oz + nz + 0.5))) continue;
        seen.add(`${nx},${nz}`);
        queue.push([nx, nz]);
      }
    }
    return { has: (x, z) => seen.has(`${Math.floor(x - V.ox)},${Math.floor(z - V.oz)}`), size: seen.size };
  };

  test(`${V.kind}: a hunter can walk from the gate through the three halls to the throne`, () => {
    const all = reach();
    assert.ok(walkable(V.spawn.x, V.spawn.z) && all.has(V.nest.x, V.nest.z), 'the way runs right through');
    for (const [type, x, z] of V.guards) assert.ok(all.has(x, z), `the ${type} at ${x},${z} can be reached`);
    let open = 0;
    for (const v of plan.open) open += v;
    assert.equal(all.size, open, 'no sealed pocket');
    assert.equal(V.floorAt(V.nest.x, V.nest.z), V.floor);
    assert.equal(V.floorAt(V.ox - 5, V.oz + 100), null, 'nothing outside the map');
    assert.ok(V.gate.z > V.spawn.z && V.gate.x === V.spawn.x, 'the way out stands behind the hunter');
    // Walled all round, and nobody walks through what stands in the halls, into a channel or over the throne.
    for (let x = 0; x < V.w; x++) assert.equal(plan.open[x], 0);
    for (let z = 0; z < V.d; z++) assert.equal(plan.open[z * V.w] + plan.open[z * V.w + V.w - 1], 0);
    for (const [x, z, , kind] of V.posts) assert.equal(walkable(V.ox + x, V.oz + z), false, `a ${kind} at ${x},${z}`);
    for (const [x0, x1, z0, z1] of V.channels) assert.equal(walkable(V.ox + (x0 + x1) / 2, V.oz + (z0 + z1) / 2), false, 'a channel');
    assert.equal(walkable(V.ox + (V.dais.x0 + V.dais.x1) / 2, V.oz + (V.dais.z0 + V.dais.z1) / 2), false, 'the dais');
    // The ground the lord keeps to is bare.
    assert.ok(V.nest.z - V.ring.r > V.oz + V.dais.z1);
    for (const [x, z, r, kind] of V.posts) assert.ok(Math.hypot(V.ox + x - V.ring.x, V.oz + z - V.ring.z) - r > V.ring.r, `the ${kind} at ${x},${z} is outside his ring`);
    for (const [x0, x1, z0, z1] of V.channels) {
      const dx = Math.max(V.ox + x0 - V.ring.x, 0, V.ring.x - V.ox - x1);
      const dz = Math.max(V.oz + z0 - V.ring.z, 0, V.ring.z - V.oz - z1);
      assert.ok(Math.hypot(dx, dz) > V.ring.r, 'and so is every channel');
    }
  });

  test(`${V.kind}: three companies of its own knights hold the halls, the marshal the last`, () => {
    assert.equal(V.halls.length, 4);
    assert.equal(V.halls.at(-1).crew, 0, 'the throne hall is held by its lord alone');
    for (const crew of [1, 2, 3]) {
      const hall = V.halls.find((h) => h.crew === crew);
      const ids = V.crew(crew);
      assert.ok(ids.length >= 5, `${hall.name} is held by ${ids.length}`);
      for (const i of ids) assert.equal(V.hallAt(V.guards[i][1], V.guards[i][2]), hall, `${V.guards[i][0]} stands in ${hall.name}`);
      assert.ok(ids.some((i) => V.guards[i][0] === K.guard) && ids.some((i) => V.guards[i][0] === K.caster), 'a line in front and casters behind');
    }
    assert.deepEqual(V.guards.filter((g) => g[0] === K.marshal).map((g) => g[3]), [3], 'one marshal, in the last hall');
    for (const [type, x, z] of V.guards) {
      assert.ok(K.guards.includes(type), `${type} belongs to this keep`);
      assert.ok(walkable(x, z));
      assert.ok(Math.hypot(x - V.spawn.x, z - V.spawn.z) > STATS[type].aggro, 'a hunter is not set upon the moment they arrive');
      assert.ok(Math.hypot(x - V.ring.x, z - V.ring.z) > V.ring.r + 10, 'none of them stands near their lord');
    }
  });

  test(`${V.kind}: a ward shuts the way on from each hall until its company is down, and never the way back`, () => {
    assert.equal(V.wards.length, 3);
    const full = reach();
    V.wards.forEach((w, k) => {
      assert.ok(walkable(w.x, w.z));
      assert.ok(!walkable(w.x + w.half + 0.6, w.z) && !walkable(w.x - w.half - 0.6, w.z), 'it reaches both walls');
      const held = reach([w]);
      const hall = V.halls.find((h) => h.crew === w.crew);
      assert.equal(hall.name, w.name);
      for (const i of V.crew(w.crew)) assert.ok(held.has(V.guards[i][1], V.guards[i][2]), `all of ${hall.name} can be fought with its ward up`);
      assert.equal(held.has(V.nest.x, V.nest.z), false, 'the throne is beyond it');
      if (V.wards[k + 1]) assert.equal(held.has(V.wards[k + 1].x, V.wards[k + 1].z - 2), false, 'so is the next hall');
      assert.ok(held.size < full.size);
      assert.ok(coveWardStep(w, w.x, w.z + 0.6, w.x, w.z - 0.6), 'a step in is cut short');
      assert.equal(coveWardStep(w, w.x, w.z - 0.6, w.x, w.z + 0.6), null, 'a step back out stands');
      assert.ok(coveWardDepth(w, w.x, w.z + 3) < 0);
    });
    assert.ok(V.wards[0].z > V.wards[1].z && V.wards[1].z > V.wards[2].z && V.wards[2].z > V.nest.z + V.ring.r);
  });

  test(`${V.kind}: World 1 posts the same knights and the same lord a hunt of one's own does`, () => {
    const list = createMonsters();
    V.guards.forEach(([type, x, z, crew], i) => {
      const m = list.find((mm) => mm.id === V.guardId(i));
      assert.deepEqual([m.type, m.x, m.z, m.y, m.zone, m.crew, m.respawn], [type, x, z, V.floor, 'cave', `${V.kind}${crew}`, THRONE_CREW_RESPAWN]);
    });
    const lords = list.filter((m) => m.type === K.boss);
    assert.deepEqual(lords.map((m) => [m.id, m.x, m.z, m.y, m.crew]), [[V.bossId, V.nest.x, V.nest.z, V.floor, undefined]]);
    assert.equal(list.filter((m) => V.inside(m.x, m.z)).length, V.guards.length + 1, 'nobody else lives there');
    for (const type of [K.boss, ...K.guards]) {
      for (const k of ['hp', 'dmg', 'speed']) assert.equal(STATS[type][k], MONSTER_STATS[type][k], `World 1 uses the solo ${k} of ${type}`);
      assert.equal(typeof MONSTER_BUILDERS[type], 'function', `${type} has a model`);
      assert.ok(FAMILY_BY_TYPE.has(type), `${type} has a brain and an animation`);
      assert.ok(DROPS[type]?.length, `${type} drops something`);
      const entry = BESTIARY.find((b) => b.id === type);
      assert.deepEqual([entry?.name, entry?.level], [STATS[type].name, STATS[type].level], `${type} is in the bestiary`);
    }
    assert.ok(STATS[K.guard].level > STATS[K.knight].level, 'the throne is held by better knights than the walls');
    assert.ok(STATS[K.marshal].hp > STATS[K.guard].hp * 2 && STATS[K.marshal].hp < STATS[K.boss].hp, 'the marshal is an elite, not a second boss');
    assert.ok(THRONE_SCALE[K.boss] > THRONE_SCALE[K.marshal] && THRONE_SCALE[K.marshal] > THRONE_SCALE[K.guard]);
    const row = INSTANCES.find((i) => i.id === V.kind);
    assert.ok(row && row.boss === K.boss, 'the guild master can set the level of the instance');
    assert.equal(row.contains(V.nest.x, V.nest.z), true);
    // On its own map, clear of the last ones, and counted as a place of its own.
    assert.equal(zoneAt(V.nest.x, V.nest.z), 'cave');
    assert.equal(activityPlace({ zone: 'cave', x: V.nest.x, z: V.nest.z }), V.kind);
    assert.equal(throneHallAt(V.nest.x, V.nest.z), V);
    for (const [x, z] of [[V.ox, V.oz], [V.ox + V.w - 1, V.oz + V.d - 1]]) assert.ok(V.inside(x, z) && !inPirateCove(x, z) && !inSunlessCourt(x, z));
    // The knights keep to the floor a hunter walks on.
    const [type, hx, hz] = V.guards[0];
    assert.equal(denFloorStep(type, hx, hz, hx + 0.5, hz), V.floor);
    assert.equal(denFloorStep(type, hx, hz, V.ox + 1.5, V.oz + 100.5), null, 'not into the wall');
    assert.equal(denFloorStep(type, hx, hz, V.ox + V.posts[0][0], V.oz + V.posts[0][1]), null, 'nor through a column');
  });

  test(`${V.kind}: the lord's attacks are marked, every one can be dodged, and the last waits for his rage`, () => {
    const kit = THRONE_KITS[K.boss];
    assert.ok(Object.keys(kit.skills).length >= 6);
    for (const [k, s] of Object.entries(kit.skills)) {
      assert.ok(s.wind >= 0.8, `${k}: time to see the mark and move`);
      assert.ok(s.dmg > 0 && s.knock > 0 && s.strike > 0 && s.range < V.ring.r * 2, k);
      assert.ok(THRONE_STATES.has(k) && THRONE_STATES.has(`${k}wind`));
      assert.equal(serverAnimState(K.boss, `${k}wind`), `${k}wind`, 'his own states reach the screen');
    }
    assert.deepEqual(Object.keys(kit.skills).filter((k) => kit.skills[k].rage), [K.rage]);
    for (let d = 1; d <= 18; d += 0.5) for (let r = 0; r < 1; r += 0.1) {
      const pick = kit.pick(d, r, null, false);
      assert.ok(pick && pick !== K.rage, `something reaches a hunter at ${d}`);
      assert.ok(d <= kit.skills[pick].range && d >= (kit.skills[pick].min || 0));
    }
    const enraged = new Set();
    for (let r = 0; r < 1; r += 0.02) enraged.add(kit.pick(9, r, null, true));
    assert.ok(enraged.has(K.rage));
    // The ring spares the hunter at his feet and the one who got right out; the step stays in its lane.
    const ring = kit.skills[K.ring];
    assert.equal(kit.hits(K.ring, 0, 0, 0, 0, ring.r0 - 1.5), false);
    assert.equal(kit.hits(K.ring, 0, 0, 0, 0, (ring.r0 + ring.r) / 2), true);
    assert.equal(kit.hits(K.ring, 0, 0, 0, 0, ring.r + 1.5), false);
    assert.equal(kit.hits(K.step, 0, 0, 0, 0, 9), true);
    assert.equal(kit.hits(K.step, 0, 0, 0, 5, 9), false);
    // Between two lines of the last one there is somewhere to stand.
    const fan = kit.skills[K.rage];
    const gap = Math.sin(fan.spread / 2) * 15;
    assert.equal(kit.hits(K.rage, 0, 0, 0, 0, 15), true, 'down the middle');
    assert.equal(kit.hits(K.rage, 0, 0, 0, gap, Math.cos(fan.spread / 2) * 15), false, 'between two of them');
  });

  test(`${V.kind}: on World 1 the lord carries himself down his lane, hits who is in it, and keeps to his ring`, () => {
    const kit = THRONE_KITS[K.boss];
    const hurt = [];
    const world = Object.create(MmoWorld.prototype);
    world.players = new Map([
      ['a', { id: 'a', x: V.nest.x, y: V.floor, z: V.nest.z + 9, hp: 100 }],
      ['c', { id: 'c', x: V.nest.x + 8, y: V.floor, z: V.nest.z, hp: 100 }],
    ]);
    world.hurtByMonster = (monster, p, dmg) => hurt.push([p.id, dmg]);
    const m = { type: K.boss, x: V.nest.x, z: V.nest.z, y: V.floor, homeX: V.nest.x, homeZ: V.nest.z, hp: 2000, maxHp: 2000, state: `${K.step}wind`, attackAt: 900, skillYaw: 0, yaw: 0 };
    world.tickAreaBoss(m, kit, world.players.get('a'), 9, 0, 9, 0.1, 1000);
    assert.equal(m.state, K.step);
    assert.deepEqual(hurt, [['a', kit.skills[K.step].dmg]]);
    assert.ok(m.z > V.nest.z + 5, 'it carries him down the hall');
    Object.assign(m, { state: 'chase', recoverAt: 0 });
    for (let i = 0; i < 400; i++) {
      const far = { x: V.nest.x, y: V.floor, z: V.nest.z + 50, hp: 100 };
      world.tickAreaBoss(m, kit, far, Math.hypot(far.x - m.x, far.z - m.z), far.x - m.x, far.z - m.z, 0.1, 5000 + i * 100);
      assert.equal(V.floorAt(m.x, m.z), V.floor, 'still on open floor');
      assert.ok(Math.hypot(m.x - V.ring.x, m.z - V.ring.z) <= V.ring.r, 'a hunter back down the way is not followed out');
    }
  });

  test(`${V.kind}: the caster's windup marks the path the server judges`, () => {
    assert.ok(THRONE_CASTERS.includes(K.caster));
    const marks = [];
    const quiet = new Proxy({}, { get: () => () => ({}) });
    const m = { type: K.caster, x: 0, y: 0, z: 0, yaw: 0, game: { fx: quiet, vfx: quiet, audio: quiet }, warn: (...a) => marks.push(a), clearWarn() {} };
    serverState(m, serverAnimState(K.caster, 'windup'));
    assert.deepEqual(marks[0]?.slice(0, 3), ['line', K.bolt.markWidth, K.bolt.markLength]);
    assert.ok(K.bolt.markWidth >= FEL_BOLT.width && K.bolt.markLength >= FEL_BOLT.reach);
  });

  test(`${V.kind}: its monster gate stands in the courtyard of its own keep`, () => {
    const g = V.outer.gate;
    const out = V.outer.landing;
    assert.ok(g.x > K.tile.x[0] && g.x < K.tile.x[1] && g.z > K.tile.z[0] && g.z < K.tile.z[1], 'on the keep\'s own land');
    assert.equal(throughGate(g, out), false, 'a hunter who lands there is not pulled straight back in');
    assert.equal(throughGate(g, { x: g.x - Math.sin(g.yaw) * 0.5, z: g.z - Math.cos(g.yaw) * 0.5 }), true, 'walking into it enters');
    assert.ok(DEN_LANDINGS.some((l) => l.id === `${V.kind}-in` && l.x === V.spawn.x && l.z === V.spawn.z));
    assert.ok(DEN_LANDINGS.some((l) => l.id === `${V.kind}-out` && l.x === out.x && l.z === out.z));
    // Where the knights of the keep are posted, and no nearer any of them than a fight away.
    const knights = createMonsters().filter((m) => m.type === K.knight);
    assert.ok(knights.some((m) => Math.hypot(m.x - g.x, m.z - g.z) < 45), 'where its knights are');
    for (const m of knights) assert.ok(Math.hypot(m.x - out.x, m.z - out.z) > 8, `${m.id} is clear of the landing`);
    const w = src('../src/world/world.js');
    assert.match(w, /placeThroneGates\(this\)/);
    assert.ok(w.includes(`this.${K.keep}`), 'the world builds the keep');
    assert.match(src('../src/ui/hud.js'), /const throne = THRONE_HALLS\.find\(\(h\) => h\.kind === cave\.kind\);/, 'its map names its halls');
    const t = INSTANCE_THEMES[V.kind];
    assert.ok(t && t.motes, 'the instance has its own air');
  });

  test(`${V.kind}: Mira's quest leads through the gate to the lord and back`, () => {
    const q = questById(V.kind);
    assert.ok(q);
    assert.equal(q.giverNpc, 'guild');
    assert.deepEqual(q.steps.map((s) => s.kind), ['talk', 'visit', 'kill', 'kill', 'visit', 'kill', 'talk']);
    assert.deepEqual(q.steps.filter((s) => s.kind === 'visit').map((s) => s.spot), [`${V.kind}-door`, V.kind]);
    assert.deepEqual(q.steps.filter((s) => s.kind === 'kill').map((s) => s.types), [[K.guard, K.caster], [K.marshal], [K.boss]]);
    for (const s of q.steps) if (s.kind === 'visit') assert.ok(QUEST_PLACES[s.spot], s.spot);
    assert.ok(q.minLevel <= q.level && V.level <= q.level);
  });
}

test('the two keeps have halls, knights and lords of their own', () => {
  assert.deepEqual(THRONE_HALLS, [DAWN_THRONE, HELL_THRONE]);
  assert.equal(new Set(THRONE_HALLS.flatMap((V) => V.halls.map((h) => h.name))).size, 8);
  const plans = THRONE_HALLS.map((V) => V.plan().open);
  assert.ok(plans[0].reduce((n, v, i) => n + (v !== plans[1][i] ? 1 : 0), 0) > 1500, 'and the floor plans differ');
  assert.equal(DAWN_GUARDS.filter((t) => HELL_GUARDS.includes(t)).length, 0);
  const nums = (kit) => Object.values(kit.skills).map((s) => `${s.shape}/${s.dmg}/${s.r ?? s.l}`);
  assert.equal(nums(THRONE_KITS.holyjuggernaut).filter((v) => nums(THRONE_KITS.shadowking).includes(v)).length, 0);
});
