import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync, readdirSync } from 'node:fs';
import { CAS_DENS, planDen, denPosts, casDenCell } from '../src/data/casindoraDens.js';
import { CAS_ORIGIN, CAS_TILE, PADS, CAS_MAP_MARKS } from '../src/data/casindora.js';
import { coveWardStep } from '../src/data/pirateCove.js';
import {
  BLACK_DELVE as V, BLACK_ROCK_SKILLS, BLACK_ROCK_STATES, BLACK_ROCK_LUNGE, BLACK_ROCK_RING, BLACK_ROCK_POST, BLACK_ROCK_ID, BLACK_THRONE, BLACK_ROCK_SCALE,
  SLAGMASTER_SCALE, DARK_DWARF_SCALE, DELVE_GATES, DELVE_CREW_RESPAWN, IRON_BOLT, delveCrew, delveGuardId, inBlackDelve, pickBlackRockSkill, blackRockSkillHits, blackRockLines,
} from '../src/data/blackRock.js';
import { DARK_PRINCE_SKILLS } from '../src/data/darkPrince.js';
import { PIRATE_KING_SKILLS } from '../src/data/pirateKing.js';
import { DEN_LANDINGS } from '../src/data/portals.js';
import { DROPS, MATERIALS, MATERIAL_ORDER, MONSTERS as BESTIARY } from '../src/data/catalog.js';
import { QUEST_PLACES } from '../src/data/questPlaces.js';
import { questById } from '../src/data/quests.js';
import { FEL_BOLT } from '../src/data/orcWarband.js';
import { throughGate } from '../src/world/cave.js';
import { INSTANCE_THEMES } from '../src/world/instanceLife.js';
import { MONSTER_STATS, MONSTER_BUILDERS } from '../src/entities/monsters.js';
import { FAMILY_BY_TYPE } from '../src/entities/mobFamilies.js';
import { serverAnimState } from '../src/entities/serverAnim.js';
import { think as kingThink, blackRockState } from '../src/entities/blackRockAI.js';
import { serverState as dwarfServerState } from '../src/entities/pirateAI.js';
import { buildMaterialModel } from '../src/entities/gearModels.js';
import { STATS, createMonsters, zoneAt } from '../server/content.js';
import { World as MmoWorld } from '../server/world.js';

/** The Blackrock Delve: the dark dwarfs' halls under Mount Durnhal, and their King, Black Rock, before the Black Throne. */

const src = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
const plan = planDen(V);
const GARRISON = ['darkdwarfaxe', 'darkdwarfbolt', 'slagmaster'];
const posts = denPosts(V);
const room = (id) => V.rooms.find((r) => r.id === id);
const at = (r) => [V.ox + r.x, V.oz + r.z];

/** Every cell a hunter can walk to from the way in with the iron gates in `shut` down. */
function reach(shut = []) {
  const start = [Math.floor(V.spawn.x), Math.floor(V.spawn.z)];
  const seen = new Set([start.join()]);
  const queue = [start];
  while (queue.length) {
    const [x, z] = queue.shift();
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
}

test('the delve is the fourth Casindora instance: underground, a map of its own, with a hall for each garrison and a throne hall', async () => {
  assert.equal(CAS_DENS.blackrock, V);
  assert.equal(V.kind, 'blackdelve');
  assert.equal(V.name, 'The Blackrock Delve');
  assert.deepEqual(V.rooms.map((r) => r.id), ['door', 'watch', 'pens', 'slag', 'pit', 'forge', 'armoury', 'throne', 'firelake']);
  // Every den's map is a rectangle in the same far-off space, and World 1 sends a hunter the monsters within 96 of
  // them: the delve keeps that far from every other den, whichever file the other is laid out in.
  const rects = [];
  for (const f of readdirSync(new URL('../src/data/', import.meta.url)).filter((n) => n.endsWith('.js'))) {
    const mod = await import(`../src/data/${f}`);
    for (const [name, v] of Object.entries(mod)) {
      if (name === 'CAS_DENS') for (const [k, d] of Object.entries(v)) rects.push([`CAS_DENS.${k}`, d]);
      else if (v && typeof v === 'object' && [v.ox, v.oz, v.w, v.d].every(Number.isFinite)) rects.push([name, v]);
    }
  }
  const others = rects.filter(([, d]) => d !== V && d.oz >= 700);
  assert.ok(others.length >= 18, `every other den was found (${others.length})`);
  for (const [name, other] of others) {
    const gap = Math.max(V.ox - (other.ox + other.w), other.ox - (V.ox + V.w), V.oz - (other.oz + other.d), other.oz - (V.oz + V.d));
    assert.ok(gap >= 96, `clear of ${name} (${gap})`);
  }
  for (const m of createMonsters()) if (!m.id.startsWith('blackdelve_')) assert.ok(!inBlackDelve(m.x, m.z), `${m.id} does not live in the delve's map`);
  // Walled all round: no open cell on the edge of its map.
  for (let x = 0; x < V.w; x++) assert.ok(!plan.open[x] && !plan.open[(V.d - 1) * V.w + x]);
  for (let z = 0; z < V.d; z++) assert.ok(!plan.open[z * V.w] && !plan.open[z * V.w + V.w - 1]);
  assert.equal(zoneAt(...at(room('throne'))), 'cave');
  assert.ok(inBlackDelve(...at(room('watch'))) && !inBlackDelve(V.ox - 5, V.oz));
  // The Slag Pit and the Lake of Fire are lava: nobody stands in them.
  for (const id of ['pit', 'firelake']) {
    const c = casDenCell(...at(room(id)));
    assert.ok(c && !c.open, `${id} is not floor`);
  }
});

test('a hunter can walk from the way in through the three halls to the King before his throne', () => {
  const all = reach();
  for (const r of V.rooms) if (r.id !== 'pit' && r.id !== 'firelake') assert.ok(all.has(...at(r)), `${r.id} is reached`);
  for (const p of posts) assert.ok(all.has(p.x, p.z), `the post of a ${p.type} at ${p.x},${p.z} is on floor a hunter can reach`);
  assert.ok(all.has(BLACK_ROCK_RING.x, BLACK_ROCK_RING.z));
  assert.ok(all.has(V.ox + V.spawn.x, V.oz + V.spawn.z));
});

test('an iron gate shuts the way out of each hall until its garrison is down: no way round, and never a way back barred', () => {
  assert.deepEqual(DELVE_GATES.map((g) => g.crew), [1, 2, 3]);
  assert.deepEqual(DELVE_GATES.map((g) => g.room), ['watch', 'slag', 'forge']);
  const [g1, g2, g3] = DELVE_GATES;
  const first = reach([g1]);
  assert.ok(first.has(...at(room('watch'))) && first.has(...at(room('pens'))), 'the Outer Watch and its pens are the first fight');
  for (const id of ['slag', 'forge', 'armoury', 'throne']) assert.ok(!first.has(...at(room(id))), `${id} is behind the first gate`);
  const second = reach([g2]);
  assert.ok(second.has(...at(room('slag'))) && !second.has(...at(room('forge'))) && !second.has(...at(room('throne'))));
  const third = reach([g3]);
  assert.ok(third.has(...at(room('forge'))) && third.has(...at(room('armoury'))) && !third.has(...at(room('throne'))));
  // Each gate holds back only the garrison's own posts' far side: every post of crew n is on the near side of gate n.
  for (const g of DELVE_GATES) {
    const near = reach([g]);
    for (const i of delveCrew(g.crew)) assert.ok(near.has(posts[i].x, posts[i].z), `post ${i} can be fought with gate ${g.crew} down`);
    assert.ok(!near.has(BLACK_ROCK_RING.x, BLACK_ROCK_RING.z), 'and the King cannot be reached past it');
    // The gate stands in a tunnel, clear of the halls either side.
    for (const r of V.rooms) assert.ok(Math.hypot(V.ox + r.x - g.x, V.oz + r.z - g.z) > r.r - 1, `gate ${g.crew} is outside ${r.id}`);
    // A hunter beyond it walks back out freely.
    assert.equal(coveWardStep(g, g.x, g.z - 2, g.x, g.z + 2), null, 'out is never barred');
    assert.ok(coveWardStep(g, g.x, g.z + 2, g.x, g.z - 2), 'in is');
  }
  const den = src('../src/world/blackrockDelve.js');
  assert.match(den, /coveWardStep\(w, wardFrom\.x, wardFrom\.z, at\.x, at\.z\)/);
  assert.match(den, /ids: delveCrew\(w\.crew\)\.map\(delveGuardId\)/, 'World 1 says who stands');
  assert.match(den, /mm\.denPost === `\$\{V\.kind\}:\$\{i\}`/, 'and solo play counts the same posts');
});

test('the garrison hold the halls and Black Rock waits before his throne, at the same posts in solo play and on World 1', () => {
  const list = createMonsters();
  const mine = list.filter((m) => m.id.startsWith('blackdelve_'));
  assert.equal(mine.length, posts.length);
  posts.forEach((p, i) => {
    const m = list.find((mm) => mm.id === delveGuardId(i));
    assert.ok(m, delveGuardId(i));
    assert.deepEqual([m.type, m.x, m.z, m.zone], [p.type, p.x, p.z, 'cave']);
    if (p.type === 'blackrockking') assert.equal(m.crew, undefined, 'the King answers to nobody');
    else {
      assert.equal(m.crew, `blackdelve${p.crew}`);
      assert.equal(m.respawn, DELVE_CREW_RESPAWN);
    }
    const c = casDenCell(m.x, m.z);
    assert.ok(c?.open, `${m.id} stands on open floor`);
    assert.equal(m.y, c.floor);
  });
  assert.equal(posts.filter((p) => p.type === 'blackrockking').length, 1);
  assert.equal(posts.filter((p) => p.type === 'slagmaster').length, 1);
  assert.equal(posts[BLACK_ROCK_POST].type, 'blackrockking');
  assert.equal(BLACK_ROCK_ID, delveGuardId(BLACK_ROCK_POST));
  assert.equal(posts.find((p) => p.type === 'slagmaster').crew, 3, 'the Slagmaster holds the last hall');
  for (const n of [1, 2, 3]) {
    const crew = delveCrew(n).map((i) => posts[i].type);
    assert.ok(crew.length >= 6, `garrison ${n} is a fight`);
    assert.ok(crew.includes('darkdwarfaxe') && crew.includes('darkdwarfbolt'), `garrison ${n} has axes and crossbows`);
  }
  // The King stands inside his ring, off the dais, with the throne behind him.
  const king = posts[BLACK_ROCK_POST];
  assert.ok(Math.hypot(king.x - BLACK_ROCK_RING.x, king.z - BLACK_ROCK_RING.z) < BLACK_ROCK_RING.r - 4);
  assert.ok(V.oz + BLACK_THRONE.z < BLACK_ROCK_RING.z - BLACK_ROCK_RING.r + 2, 'his ring stops short of the dais');
  assert.deepEqual([STATS.darkdwarfaxe.level, STATS.darkdwarfbolt.level, STATS.slagmaster.level, STATS.blackrockking.level], [72, 74, 115, 180]);
  assert.ok(STATS.slagmaster.hp > STATS.darkdwarfaxe.hp * 2 && STATS.slagmaster.hp < STATS.blackrockking.hp / 2, 'an elite, not a second boss');
  assert.ok(STATS.darkdwarfbolt.hp < STATS.darkdwarfaxe.hp, 'the arbalests are the ones to reach first');
  assert.ok(STATS.blackrockking.hp > STATS.darkprince.hp && STATS.darkdwarfaxe.hp > STATS.darkelfblade.hp, 'a step up from the Sunless Court');
  for (const type of ['blackrockking', ...GARRISON]) {
    for (const k of ['hp', 'dmg', 'speed']) assert.equal(STATS[type][k], MONSTER_STATS[type][k], `World 1 uses the solo ${k} of ${type}`);
    assert.equal(typeof MONSTER_BUILDERS[type], 'function', `${type} has a model, so the codex and the guild master's catalogue can draw it`);
    assert.ok(FAMILY_BY_TYPE.has(type), `${type} has a brain and an animation`);
    assert.ok(DROPS[type]?.length >= 2, `${type} drops something`);
    const entry = BESTIARY.find((b) => b.id === type);
    assert.ok(entry, `${type} is in the bestiary`);
    assert.equal(entry.level, STATS[type].level);
    assert.equal(entry.name, STATS[type].name);
  }
  assert.ok(BLACK_ROCK_SCALE > SLAGMASTER_SCALE && SLAGMASTER_SCALE > DARK_DWARF_SCALE, 'the King stands over his Slagmaster, and the Slagmaster over the garrison');
  assert.match(src('../server/combat-loot.js'), /const HEAVY = new Set\(\[[^\]]*'blackrockking', 'slagmaster'/);
  assert.match(src('../scripts/gen-roam-spots.mjs'), /const KITS = new Set\(\[[^\]]*'blackrockking'/);
});

test('what the delve carries: three parts of its own, each with a model', () => {
  const ids = new Set(['blackrockking', ...GARRISON].flatMap((t) => DROPS[t].map((d) => d.id)));
  assert.deepEqual([...ids].sort(), ['blackiron', 'heartcoal', 'slagglass']);
  for (const id of ids) {
    assert.ok(MATERIALS[id]?.name && MATERIALS[id].desc, id);
    assert.ok(MATERIAL_ORDER.includes(id), `${id} is ordered`);
    assert.ok(buildMaterialModel(id), `${id} has a model for the bag and the Exchange`);
  }
  assert.equal(DROPS.blackrockking.find((d) => d.id === 'heartcoal').chance, 1, 'the King always leaves a heartcoal');
  assert.equal(DROPS.darkdwarfaxe.some((d) => d.id === 'heartcoal'), false);
});

test("Black Rock's attacks are marked on the floor, hit everyone in their area, and he has six of them", () => {
  assert.deepEqual(Object.keys(BLACK_ROCK_SKILLS), ['hammerfall', 'sweep', 'rush', 'boulder', 'quake', 'fissures']);
  assert.equal(BLACK_ROCK_STATES.size, 12);
  assert.deepEqual(BLACK_ROCK_LUNGE, { rush: 11 });
  for (const [k, s] of Object.entries(BLACK_ROCK_SKILLS)) {
    assert.ok(['line', 'blast', 'ring', 'fan'].includes(s.shape), k);
    assert.ok(s.wind >= 0.7, `${k}: time to see the mark and move`);
    assert.ok(s.dmg > 0 && s.knock > 0 && s.strike > 0);
    assert.ok(s.range < BLACK_ROCK_RING.r * 2, `${k} is thrown inside his hall`);
  }
  // His numbers are his own, not the Pirate King's or the Dark Prince's with new names.
  const sig = (set) => Object.values(set).map((s) => `${s.dmg}/${s.wind}/${s.r ?? s.l}`);
  const mine = sig(BLACK_ROCK_SKILLS);
  assert.equal(mine.filter((v) => sig(PIRATE_KING_SKILLS).includes(v) || sig(DARK_PRINCE_SKILLS).includes(v)).length, 0);
  // The hammer lands ahead of him, not on him; the sweep is wide and short; the rush is a lane.
  assert.equal(blackRockSkillHits('hammerfall', 0, 0, 0, 0, 4.6), true);
  assert.equal(blackRockSkillHits('hammerfall', 0, 0, 0, 0, -3), false, 'behind him');
  assert.equal(blackRockSkillHits('hammerfall', 0, 0, Math.PI / 2, 4.6, 0), true, 'it turns with him');
  assert.equal(blackRockSkillHits('sweep', 0, 0, 0, 4.5, 3), true);
  assert.equal(blackRockSkillHits('sweep', 0, 0, 0, 0, 9), false, 'short');
  assert.equal(blackRockSkillHits('rush', 0, 0, 0, 0.5, 13), true);
  assert.equal(blackRockSkillHits('rush', 0, 0, 0, 4, 13), false, 'off the lane');
  // The boulder lands far down the hall and spares whoever is at his feet.
  assert.equal(blackRockSkillHits('boulder', 0, 0, 0, 0, 13), true);
  assert.equal(blackRockSkillHits('boulder', 0, 0, 0, 0, 2), false);
  // The quake is a ring: safe close in, safe right out.
  assert.equal(blackRockSkillHits('quake', 0, 0, 0, 0, 1.5), false);
  assert.equal(blackRockSkillHits('quake', 0, 0, 2, -5, 5), true, 'all round, whichever way he faces');
  assert.equal(blackRockSkillHits('quake', 0, 0, 0, 0, 13), false);
  // The fissures are three lanes fanned out in front of him, with safe ground between them.
  const lanes = blackRockLines('fissures', 0);
  assert.equal(lanes.length, 3);
  assert.equal(blackRockSkillHits('fissures', 0, 0, 0, 0, 12), true, 'the middle one');
  const side = BLACK_ROCK_SKILLS.fissures.spread;
  assert.equal(blackRockSkillHits('fissures', 0, 0, 0, Math.sin(side) * 12, Math.cos(side) * 12), true, 'a side one');
  assert.equal(blackRockSkillHits('fissures', 0, 0, 0, Math.sin(side / 2) * 14, Math.cos(side / 2) * 14), false, 'between two of them');
  assert.equal(blackRockSkillHits('fissures', 0, 0, 0, 0, -6), false, 'behind him');
  assert.equal(blackRockSkillHits('nosuch', 0, 0, 0, 0, 1), false);
  // What he picks: nothing out of reach, never the same twice running, the fissures only once the mountain wakes.
  assert.equal(pickBlackRockSkill(60, 0.5), null);
  for (let d = 0.5; d <= 17; d += 0.5) {
    for (let r = 0; r < 1; r += 0.1) {
      const calm = pickBlackRockSkill(d, r, null, false);
      assert.ok(calm, `something reaches a hunter at ${d}`);
      assert.notEqual(calm, 'fissures');
      const s = BLACK_ROCK_SKILLS[calm];
      assert.ok(d <= s.range && d >= (s.min || 0));
      const choices = Object.values(BLACK_ROCK_SKILLS).filter((k) => d <= k.range && d >= (k.min || 0) && !k.rage).length;
      if (choices > 1) assert.notEqual(pickBlackRockSkill(d, r, calm, false), calm);
    }
  }
  const enraged = new Set();
  for (let r = 0; r < 1; r += 0.02) enraged.add(pickBlackRockSkill(6, r, null, true));
  assert.ok(enraged.has('fissures'));
});

test('World 1: Black Rock winds up, strikes every hunter in the area, charges down the hall, and keeps to it', () => {
  const server = src('../server/world.js');
  assert.match(server, /if \(monster\.type === 'blackrockking'\) \{\s*this\.tickBlackRock\(/);
  assert.match(server, /BLACK_ROCK_STATES\.has\(monster\.state\)/, 'a stagger does not cut his windup short');
  const R = BLACK_ROCK_RING;
  const floor = casDenCell(R.x, R.z).floor;
  const hurt = [];
  const world = Object.create(MmoWorld.prototype);
  world.players = new Map([
    ['a', { id: 'a', x: R.x, y: floor, z: R.z + 8, hp: 100 }],
    ['b', { id: 'b', x: R.x + 0.6, y: floor, z: R.z + 12, hp: 100 }],
    ['c', { id: 'c', x: R.x + 8, y: floor, z: R.z, hp: 100 }],
  ]);
  world.hurtByMonster = (monster, p, dmg) => hurt.push([p.id, dmg]);
  const m = { type: 'blackrockking', x: R.x, z: R.z, y: floor, homeX: R.x, homeZ: R.z, hp: 3000, maxHp: 4000, state: 'rushwind', attackAt: 900, skillYaw: 0, yaw: 0 };
  const target = world.players.get('a');
  world.tickBlackRock(m, target, 8, 0, 8, 0.1, 1000);
  assert.equal(m.state, 'rush');
  assert.deepEqual(hurt.map((h) => h[0]).sort(), ['a', 'b'], 'everyone down the lane, not the hunter off to the side');
  assert.equal(hurt[0][1], BLACK_ROCK_SKILLS.rush.dmg);
  assert.ok(m.z > R.z + 5, 'the charge carries him down the hall');
  assert.ok(casDenCell(m.x, m.z)?.open, 'and he is still on its floor');
  assert.ok(Math.hypot(m.x - R.x, m.z - R.z) <= R.r + 1e-9);
  // The quake spares the hunter at his feet.
  hurt.length = 0;
  Object.assign(m, { x: R.x, z: R.z, state: 'quakewind', attackAt: 900 });
  world.players.get('a').z = R.z + 2;
  world.players.get('b').z = R.z + 7;
  world.tickBlackRock(m, target, 2, 0, 2, 0.1, 1000);
  assert.deepEqual(hurt.map((h) => h[0]).sort(), ['b', 'c'], 'the ring catches those further out');
  // Calm, the floor never splits; with the mountain awake, it may.
  const picks = (hp) => {
    const seen = new Set();
    for (let i = 0; i < 200; i++) {
      const c = { ...m, state: 'chase', recoverAt: 0, attackAt: 0, hp, lastSkill: null };
      world.tickBlackRock(c, { x: c.x, z: c.z + 6, hp: 100 }, 6, 0, 6, 0.1, 2000 + i);
      seen.add(c.state);
    }
    return seen;
  };
  assert.ok(!picks(3000).has('fissureswind'), 'no fissures above half health');
  assert.ok(picks(900).has('fissureswind'), 'fissures below it');
  // A hunter back in the Underforge is not followed out of the throne hall.
  Object.assign(m, { state: 'chase', recoverAt: 0, hp: 3000 });
  for (let i = 0; i < 400; i++) {
    const far = { x: R.x, y: floor, z: R.z + 60, hp: 100 };
    world.tickBlackRock(m, far, Math.hypot(far.x - m.x, far.z - m.z), far.x - m.x, far.z - m.z, 0.1, 5000 + i * 100);
    assert.ok(casDenCell(m.x, m.z)?.open, 'still on open floor');
    assert.ok(Math.hypot(m.x - R.x, m.z - R.z) <= R.r + 1e-9);
  }
});

test('dark dwarfs show their strokes on World 1: the server states map to the blows each one makes', () => {
  assert.equal(serverAnimState('darkdwarfaxe', 'windup'), 'windS');
  assert.equal(serverAnimState('darkdwarfaxe', 'attack'), 'strikeS');
  assert.equal(serverAnimState('darkdwarfbolt', 'windup'), 'windP');
  assert.equal(serverAnimState('darkdwarfbolt', 'attack'), 'strikeP');
  assert.equal(serverAnimState('slagmaster', 'windup'), 'windO');
  assert.equal(serverAnimState('slagmaster', 'attack'), 'strikeO');
  assert.equal(serverAnimState('blackrockking', 'windup'), 'hammerfallwind');
  assert.equal(serverAnimState('blackrockking', 'attack'), 'hammerfall');
  assert.equal(serverAnimState('blackrockking', 'quakewind'), 'quakewind', 'his own states pass straight through');
  assert.equal(serverAnimState('darkdwarfaxe', 'chase'), 'chase');
  const quiet = new Proxy({}, { get: () => () => ({}) });
  // The arbalest's windup marks the lane of the bolt on the floor, and the mark covers what the server judges.
  const marks = [];
  const bolt = { type: 'darkdwarfbolt', x: 0, y: 0, z: 0, yaw: 0, game: { fx: quiet, vfx: quiet, audio: quiet }, warn: (...a) => marks.push(a), clearWarn() { marks.push('clear'); } };
  dwarfServerState(bolt, 'windP');
  assert.equal(bolt.atk, 'shot');
  assert.equal(marks[0][0], 'line');
  assert.ok(marks[0][1] >= FEL_BOLT.width, 'the mark is no narrower than the bolt\'s path');
  assert.ok(marks[0][2] >= FEL_BOLT.reach, 'and runs as far as the bolt does');
  assert.deepEqual([marks[0][1], marks[0][2]], [IRON_BOLT.markWidth, IRON_BOLT.markLength]);
  assert.match(src('../server/world.js'), /const bolt = [^;]*monster\.type === 'darkdwarfbolt'[^;]*;/);
  // The bolt a screen draws is the arbalest's own, on every screen: the family draws it from the server's aim.
  const ai = src('../src/entities/pirateAI.js');
  assert.match(ai, /const SHOOTERS = new Set\(\[[^\]]*'darkdwarfbolt'[^\]]*\]\);/);
  assert.match(ai, /'ironbolt'/);
  assert.match(src('../src/systems/skillfx.js'), /ironbolt/);
});

test('solo, Black Rock marks an attack, lands it on the hunter and rests; a World 1 strike shoves the local hunter', () => {
  const warns = [];
  const hurts = [];
  const quiet = new Proxy({}, { get: () => () => ({}) });
  const R = BLACK_ROCK_RING;
  const floor = casDenCell(R.x, R.z).floor;
  const g = { audio: quiet, fx: quiet, vfx: quiet, shake() {}, punch() {}, world: { heightAt: () => floor }, hud: quiet, screenOf: () => [0, 0] };
  const P = { pos: { x: R.x, y: floor, z: R.z + 4.6 }, dead: false, hurt: (dmg) => { hurts.push(dmg); return true; }, knock: { set(x, y, z) { this.v = [x, y, z]; } }, game: g };
  g.player = P;
  const m = { type: 'blackrockking', x: R.x, z: R.z, y: floor, yaw: 0, state: 'chase', t: 0, hp: 4000, maxHp: 4000, home: { x: R.x, z: R.z }, def: MONSTER_STATS.blackrockking, skillCd: 0, game: g, warn: (...a) => warns.push(a), clearWarn() {} };
  const ctx = () => ({ g, P, dist: Math.hypot(P.pos.x - m.x, P.pos.z - m.z), sees: true, toP: Math.atan2(P.pos.x - m.x, P.pos.z - m.z) });
  kingThink(m, 0.016, ctx());
  assert.match(m.state, /wind$/, 'he winds up');
  assert.ok(warns.length >= 1, 'and the attack is marked on the floor');
  const skill = m.state.slice(0, -4);
  // At 4.6, dead ahead, the hunter is inside every attack he can pick from there (hammerfall, sweep and the quake ring).
  assert.ok(['hammerfall', 'sweep', 'quake'].includes(skill), skill);
  m.t = BLACK_ROCK_SKILLS[skill].wind + 0.01;
  kingThink(m, 0.016, ctx());
  assert.equal(m.state, skill);
  assert.deepEqual(hurts, [BLACK_ROCK_SKILLS[skill].dmg]);
  m.t = BLACK_ROCK_SKILLS[skill].strike + 0.01;
  kingThink(m, 0.016, ctx());
  assert.equal(m.state, 'recover');
  // World 1: the server says the rush landed; the hunter standing down the lane is thrown along it.
  const w = { ...m, x: R.x, z: R.z, yaw: 0, state: 'idle', windAt: null };
  P.pos.z = R.z + 12;
  P.knock.v = null;
  blackRockState(w, 'rushwind');
  blackRockState(w, 'rush');
  assert.ok(P.knock.v && P.knock.v[2] > 0, 'thrown down the lane');
});

test('the Sundered Door is a bay in the cliff beside the King\'s Road below Durnhal Hold, and the jump is accepted both ways', () => {
  const g = V.outer.gate;
  const pad = PADS.find((p) => p.id === 'blackrock-door');
  const town = PADS.find((p) => p.id === 'durnhal-town');
  assert.ok(pad && pad.cliff, 'cut into the cliff');
  assert.equal(pad.name, 'The Sundered Door');
  const u = (x) => (x - CAS_ORIGIN.x) / CAS_TILE;
  const v = (z) => (z - CAS_ORIGIN.z) / CAS_TILE;
  for (const p of [g, V.outer.landing]) assert.ok(Math.abs(u(p.x) - pad.u) <= pad.hu + 0.01 && Math.abs(v(p.z) - pad.v) <= pad.hv, 'gate and landing are in the bay');
  assert.equal(V.outer.y, pad.level, 'the gate stands on the floor of the bay');
  // Outside the Hold, and just below it: south of the town's terrace, within a short walk of it.
  assert.ok(pad.v - pad.hv > town.v + town.hv, 'outside the Hold');
  assert.ok((pad.v - town.v) * CAS_TILE < 40 && Math.abs(pad.u - town.u) * CAS_TILE < 40, 'a short walk from it');
  // In the west wall of the bay, looking east to the road.
  assert.ok(Math.sin(g.yaw) > 0.99, 'it looks east');
  assert.ok(u(g.x) < pad.u - pad.hu * 0.7, 'against the back wall');
  assert.ok(V.outer.landing.x > g.x && Math.hypot(V.outer.landing.x - g.x, V.outer.landing.z - g.z) < 7, 'the landing is in front of it');
  assert.equal(throughGate(g, V.outer.landing), false, 'a hunter who lands there is not pulled straight back in');
  assert.equal(throughGate(g, { x: g.x - 0.5, z: g.z }), true, 'walking into it enters');
  assert.ok(DEN_LANDINGS.some((l) => l.id === 'blackdelve-in' && l.x === V.ox + V.spawn.x && l.z === V.oz + V.spawn.z));
  assert.ok(DEN_LANDINGS.some((l) => l.id === 'blackdelve-out' && l.x === V.outer.landing.x && l.z === V.outer.landing.z));
  assert.notEqual(zoneAt(g.x, g.z), 'cave');
  for (const l of DEN_LANDINGS) if (!l.id.startsWith('blackdelve-')) assert.ok(Math.hypot(l.x - g.x, l.z - g.z) > 16, `clear of ${l.id}`);
  for (const m of createMonsters()) if (m.zone !== 'cave') assert.ok(Math.hypot(m.x - g.x, m.z - g.z) > 12, `${m.id} is posted clear of the gate`);
  assert.ok(CAS_MAP_MARKS.some(([name]) => name === 'The Sundered Door'), 'named on the world map');
  const w = src('../src/world/world.js');
  assert.match(w, /this\.blackrockDelve = cas\.blackrock;/);
  assert.match(w, /this\.casDens = \[cas\.deeps, cas\.sewers, cas\.mine, cas\.blackrock, cas\.titanfold, cas\.emberdeep, cas\.hellmaw, cas\.riddletomb, cas\.orrery, cas\.sangrave, cas\.hollowmere, cas\.loomdeep, cas\.rimewake, cas\.drycistern, cas\.undercap, cas\.squibworks, cas\.carnival, cas\.storybook, cas\.prismvault, cas\.jadecourt, cas\.bonechoir\];/);
  assert.match(w, /this\.placeDelveGate\(\);/);
  assert.match(w, /placeRuneGate\(this, \{ name: 'blackrock-gate', x: g\.x, z: g\.z, y, yaw: g\.yaw \}\);/);
  assert.match(src('../src/world/casindoraDress.js'), /case 'blackrock-door': \{/);
  assert.match(src('../src/ui/hud.js'), /cave\.kind === 'blackdelve'/);
  assert.ok(QUEST_PLACES['blackdelve-throne'] && QUEST_PLACES['blackrock-door'], 'quests can send a hunter there');
});

test('the delve has its own air and wall decor, and its halls are cut, not grown', () => {
  const t = INSTANCE_THEMES.blackdelve;
  assert.ok(t && t.motes && t.wall.length && t.clutter.length);
  assert.equal(t.hoard, false, 'the throne is the hall\'s own; no heap of gold is laid against it');
  const den = src('../src/world/blackrockDelve.js');
  assert.match(den, /hewn: true,/);
  assert.match(den, /placeThrone\(den, t\);/);
  assert.match(den, /den\.nest = \{ x: BLACK_ROCK_RING\.x, z: BLACK_ROCK_RING\.z \};/);
});

test('the quest line is King Thrainar\'s: down the road to the door, past the garrison, to Black Rock', () => {
  const q = questById('blackrockdelve');
  assert.ok(q, 'the quest exists');
  assert.equal(q.giverNpc, 'durnhal_thrain', 'the King of Durnhal gives it: the dark dwarfs are his Hold\'s enemy');
  assert.equal(q.line, 'gate');
  assert.deepEqual(q.steps.map((s) => s.kind), ['talk', 'visit', 'kill', 'kill', 'visit', 'kill', 'talk']);
  assert.deepEqual(q.steps.filter((s) => s.kind === 'visit').map((s) => s.spot), ['blackrock-door', 'blackdelve-throne']);
  assert.deepEqual(q.steps.filter((s) => s.kind === 'kill').map((s) => s.types), [['darkdwarfaxe', 'darkdwarfbolt'], ['slagmaster'], ['blackrockking']]);
  const garrison = posts.filter((p) => p.type === 'darkdwarfaxe' || p.type === 'darkdwarfbolt').length;
  assert.ok(q.steps[2].count <= garrison, 'no more are asked for than one pass through the halls meets');
  for (const s of q.steps) for (const line of s.lines || []) assert.ok(line.split(/\s+/).length <= 60, `a spoken line of ${s.id} is short enough to read`);
  const door = QUEST_PLACES['blackrock-door'];
  assert.ok(Math.hypot(door.x - V.outer.landing.x, door.z - V.outer.landing.z) < 0.2);
  // The throne hall's spot is reached only past the last gate.
  const hall = QUEST_PLACES['blackdelve-throne'];
  const step = q.steps.find((s) => s.spot === 'blackdelve-throne');
  assert.ok(reach([DELVE_GATES[2]]).has(hall.x, hall.z + (step.radius ?? hall.r)) === false, 'not from the Underforge side of it');
});
