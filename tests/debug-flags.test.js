import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { after, test } from 'node:test';
import {
  DEBUG_ALIASES, DEBUG_AUTO_CADENCE, DEBUG_LOOT_ID, DEBUG_LOOT_SIT, DEBUG_SPOTS, DEBUG_ONLINE_CODE, DEBUG_STARTER_DMG, DEBUG_TANK_CADENCE, DEBUG_TANK_HP_CAP, DEBUG_TANK_HP_MUL, LAGOON_CAM, OASIS_CAM, PIRATE_CAM, PIRATE_SHORE, PIRATE_SHIP, acquireAutoAttackTarget, applyDebugTank, attachDebug, canonicalSpot, debugOnlineBlocked, debugOnlineReject, debugSpawnSpot, debugSpotKeys, debugTankHp, debugTankHpLabel, debugTankKillBudget, ensureDebugStarterWeapon, grantDebugTankLoot, grantDebugUnlock, monsterIsHostile, oasisHudName, parseCloudShadowFlag, parseDebugFlags, parsePhotoFlag, pickDebugMonsterType, resolveSpot, setDebugAutoAttack, shaderCompileSpots,   spawnDebugMonster, teleportDebug, tickDebugAutoAttack, tickDebugTank,
} from '../src/debug/flags.js';
import { DEBUG_LOOT_ID as TRANSIENT_LOOT_ID, DEBUG_STARTER_ID, huntSavePayload, isUnsellableGood, stripDebugGrantedInPlace } from '../src/debug/transient.js';
import { GOODS } from '../src/data/gathering.js';
import { freezeSaves, savesFrozen, writeJson, readJson } from '../src/systems/saveio.js';
import { Progress, saveKey } from '../src/systems/progress.js';
import { originOf, TILES } from '../src/world/tiles.js';
import { JUNGLE_SPECS } from '../src/world/jungle.js';
import { PORTALS } from '../src/data/portals.js';

const mem = new Map();
const DEV = { DEV: true };

function installStorage() {
  const ls = {
    getItem(k) { return mem.has(k) ? mem.get(k) : null; },
    setItem(k, v) { mem.set(k, String(v)); },
    removeItem(k) { mem.delete(k); },
  };
  globalThis.localStorage = ls;
}

after(() => {
  freezeSaves(false);
});

test('debug flags are inert without ?debug=1', () => {
  assert.deepEqual(parseDebugFlags(''), { enabled: false, tp: '', unlock: false, blocked: false });
  assert.deepEqual(parseDebugFlags('?tp=oakhollow&unlock=1'), { enabled: false, tp: '', unlock: false, blocked: false });
  assert.equal(parseDebugFlags('?debug=true').enabled, false);
  const on = parseDebugFlags('?debug=1&tp=Hellspire&unlock=1', DEV);
  assert.equal(on.enabled, true);
  assert.equal(on.tp, 'Hellspire');
  assert.equal(on.unlock, true);
  assert.equal(on.blocked, false);
  freezeSaves(false);
  const game = { progress: { sessionOnly: false } };
  assert.equal(attachDebug(game, '?tp=oakhollow&unlock=1'), null);
  assert.equal(savesFrozen(), false);
  assert.equal(game.progress.sessionOnly, false);
  assert.equal(game.debug, undefined);
});

test('debug combined with mmo=1 changes nothing', () => {
  freezeSaves(false);
  const flags = parseDebugFlags('?debug=1&mmo=1&unlock=1&tp=hellspire', DEV);
  assert.deepEqual(flags, { enabled: false, tp: '', unlock: false, blocked: true });
  assert.deepEqual(parseDebugFlags('?mmo=1&debug=1&tp=oakhollow', DEV), { enabled: false, tp: '', unlock: false, blocked: true });

  const warns = [];
  const orig = console.warn;
  console.warn = (...a) => warns.push(a.map(String).join(' '));
  const game = {
    progress: { sessionOnly: false, data: { gold: 12, weapon: null, armor: {} } },
    journal: { state: { quests: {} } },
    started: true,
    player: { pos: { set() { this.moved = true; } } },
    start() { this.started = true; },
  };
  try {
    const r = attachDebug(game, '?mmo=1&debug=1&unlock=1&tp=oakhollow', DEV);
    assert.equal(r, null);
    assert.equal(savesFrozen(), false);
    assert.equal(game.progress.sessionOnly, false);
    assert.equal(game.debug, undefined);
    assert.equal(game._debugStartWrapped, undefined);
    assert.equal(game.progress.data.gold, 12);
    assert.equal(game.progress.data.weapon, null);
    assert.equal(game.player.pos.moved, undefined);
    assert.ok(warns.some((w) => /mmo=1/.test(w) && /debug/i.test(w)));
  } finally {
    console.warn = orig;
    freezeSaves(false);
  }
});

test('every documented tp key resolves', () => {
  const keys = ['oakhollow', 'goldenmeadow', 'greyrock', 'forge', 'oasis', 'deepwell', 'cinderfall', 'glimmerfrost', 'hellspire', 'dawnspire', 'endlessfield', 'crate', 'plaza', 'lira', 'dalla', 'gilantre'];
  const have = new Set(debugSpotKeys());
  for (const key of keys) {
    assert.ok(have.has(key), key);
    const spot = resolveSpot(key);
    assert.ok(spot, key);
    assert.equal(spot.id, canonicalSpot(key));
    assert.ok(Number.isFinite(spot.x) && Number.isFinite(spot.z), key);
  }
  assert.equal(resolveSpot('greyrock pit').id, 'greyrock');
  assert.equal(resolveSpot("Bram's forge").id, 'forge');
  assert.equal(resolveSpot('endless field').id, 'endlessfield');
  assert.equal(resolveSpot('dawnspire keep').id, 'dawnspire');
  const warns = [];
  const origWarn = console.warn;
  console.warn = (...a) => warns.push(a.map(String).join(' '));
  try {
    assert.equal(resolveSpot('nope'), null);
    assert.ok(warns.some((w) => /Unknown tp key "nope"/i.test(w) && /sunspill|desert|lagoon/i.test(w)));
  } finally {
    console.warn = origWarn;
  }
  assert.ok(DEBUG_SPOTS.oakhollow);
  const oasis = resolveSpot('oasis');
  assert.ok(Math.hypot(oasis.x - 0, oasis.z - 432) > 32, 'oasis spawn is outside the pool');
  assert.ok(oasis.z > 432, 'oasis spawn is on the Oasis (greenbowl) tile');
  assert.equal(oasisHudName(oasis.x, oasis.z), 'Oasis');
  assert.equal(oasisHudName(0, 432), 'Oasis');
});

test('every built tile has a debug tp key', () => {
  const have = new Set(debugSpotKeys());
  const missing = TILES.filter((t) => t.built).filter((t) => !have.has(String(t.kind).toLowerCase()));
  assert.deepEqual(missing.map((t) => t.kind), []);
  for (const name of ['brookside', 'lagoon', 'canopy', 'snowfall', 'ashroad', 'southford', 'harefield']) {
    const spot = resolveSpot(name);
    assert.ok(spot, name);
    assert.ok(Number.isFinite(spot.x) && Number.isFinite(spot.z), name);
  }
  assert.equal(canonicalSpot('ashen road'), 'ashroad');
  assert.equal(canonicalSpot('silverrun canopy'), 'canopy');
  assert.equal(canonicalSpot('desert'), 'sunspill');
  assert.equal(canonicalSpot('sand'), 'sunspill');
  assert.equal(canonicalSpot('dunes'), 'sunspill');
  assert.equal(canonicalSpot('dune'), 'sunspill');
  const desert = resolveSpot('desert');
  assert.equal(desert.id, 'sunspill');
  const pirateTile = TILES.find((t) => t.kind === 'pirateshore');
  assert.equal(pirateTile.name, 'Pirate Shore');
  assert.notEqual(String(pirateTile.name).toLowerCase(), 'dunes');
  assert.equal(JUNGLE_SPECS.pirateshore.banner[1], 'Pirate Shore');
  assert.notEqual(JUNGLE_SPECS.pirateshore.banner[1], 'Dunes');
  const piratePortal = PORTALS.find((p) => p.id === 'pirates');
  assert.equal(piratePortal.banner[1], 'Pirate Shore');
  assert.doesNotMatch(piratePortal.place, /Dunes/);
  assert.doesNotMatch(piratePortal.banner.join(' '), /Dunes/);
  const sun = resolveSpot('sunspill');
  const pirate = resolveSpot('pirateshore');
  const pirateO = originOf(pirateTile);
  assert.ok(Math.hypot(pirate.x - (pirateO.x + 72), pirate.z - (pirateO.z + 72)) > 20, 'pirateshore is not the inland tile center');
  const waterZ = pirateO.z + 72 + 36;
  assert.ok(pirate.z >= pirateO.z + 100, `pirateshore beach z ${pirate.z} vs origin ${pirateO.z}`);
  assert.ok(pirate.z < waterZ, `pirateshore ${pirate.z} should stay north of water ~${waterZ}`);
  assert.ok(PIRATE_SHIP.z - pirate.z > 8, 'tp looks south at the ships');
  const yaw = Math.atan2(PIRATE_SHIP.x - pirate.x, PIRATE_SHIP.z - pirate.z);
  assert.ok(Math.cos(yaw) > 0.7, `camera yaw should face +Z sea, got ${yaw}`);
  assert.ok(Math.hypot(pirate.x - PIRATE_SHORE.x, pirate.z - PIRATE_SHORE.z) < 8);
  assert.ok(shaderCompileSpots().includes('brookside'));
  assert.ok(shaderCompileSpots().includes('pirateshore'));
  for (const key of ['dunes', 'dune', 'desert', 'sand', 'sands']) {
    const s = resolveSpot(key);
    assert.equal(s.id, 'sunspill', key);
    assert.ok(Math.hypot(s.x - sun.x, s.z - sun.z) < 8, key);
    assert.ok(Math.hypot(s.x - pirate.x, s.z - pirate.z) > 80, key);
  }
  assert.equal(canonicalSpot('pirate shore'), 'pirateshore');
  for (const [alias, dest] of Object.entries(DEBUG_ALIASES)) {
    const s = resolveSpot(alias);
    const target = resolveSpot(dest);
    assert.ok(s, `alias ${alias} -> ${dest}`);
    assert.ok(target, dest);
    assert.ok(Math.hypot(s.x - target.x, s.z - target.z) < 8, `${alias} should land with ${dest}`);
  }
  assert.equal(parsePhotoFlag('?photo=1'), true);
  assert.equal(parsePhotoFlag('?debug=1&photo=1'), true);
  assert.equal(parsePhotoFlag('?debug=1'), false);
  assert.equal(parsePhotoFlag('?mmo=1&photo=1'), true);
  assert.equal(parseCloudShadowFlag(''), false);
  assert.equal(parseCloudShadowFlag('?cloudshadow=strong'), false);
  assert.equal(parseCloudShadowFlag('?debug=1'), false);
  assert.equal(parseCloudShadowFlag('?debug=1&cloudshadow=1'), false);
  assert.equal(parseCloudShadowFlag('?debug=1&cloudshadow=strong', undefined, DEV), true);
  assert.match(readFileSync(new URL('../src/main.js', import.meta.url), 'utf8'), /this\.debug && this\.sky\?\.cloudShadowStrong/);
  assert.doesNotMatch(readFileSync(new URL('../src/main.js', import.meta.url), 'utf8'), /rememberHunter\([^)]*hour/);
  assert.equal(parseCloudShadowFlag('?debug=1&cloudshadow=strong&mmo=1'), false);
  assert.equal(parseCloudShadowFlag('?debug=1&cloudshadow=strong', { mmo: true }), false);
  assert.equal(parseCloudShadowFlag('?debug=1&cloudshadow=strong', { worldView: true }), false);
  const lagoon = resolveSpot('lagoon');
  assert.ok(lagoon.z >= 66 && lagoon.z <= 78, 'lagoon spawn is on the south beach of the pool');
  assert.ok(lagoon.x < -218, 'lagoon spawn sits on the south sand, not the east grass road');
  const pool = Math.hypot(lagoon.x + 226, lagoon.z - 50);
  assert.ok(pool > 16 && pool < 28, 'lagoon spawn looks at the water from a clear beach');
  assert.ok(Math.hypot(lagoon.x + 216, lagoon.z - 72) > 5, 'lagoon spawn is not the tile center');
  assert.equal(LAGOON_CAM.lookAhead, 0, 'lagoon snap looks at the hunter, not the palm island');
  assert.ok(LAGOON_CAM.dist <= 18 && LAGOON_CAM.dist < 20, 'lagoon teleport uses a closer default zoom so the hunter reads');
  const jungle = readFileSync(new URL('../src/world/jungle.js', import.meta.url), 'utf8');
  assert.match(jungle, /d >= 0\.68 && d < 1\.28/);
  assert.match(jungle, /TILE\.SAND, 1\.02, 0\.96, 0\.78/);
});

test('debug monster spawn is inert without ?debug=1 and picks a zone mob with the flag', () => {
  const spawned = [];
  const game = {
    debug: null,
    rank: 0,
    zone: 'Oakhollow',
    player: { pos: { x: 72, y: 3, z: 73 }, yaw: 0 },
    world: { playable: () => true, isWater: () => false, zoneAt: () => 3, landAt: () => ({ kind: 'oakhollow', banner: ['Village', 'Oakhollow'] }) },
    spawner: { spawn(type, x, z) { spawned.push({ type, x, z }); return { name: type }; } },
    hud: { toast() {} },
  };
  assert.equal(spawnDebugMonster(game), null);
  assert.equal(spawned.length, 0);
  game.debug = { enabled: true };
  const mon = spawnDebugMonster(game);
  assert.ok(mon);
  assert.equal(spawned[0].type, 'slime');
  assert.equal(monsterIsHostile(spawned[0].type), true);
  assert.equal(monsterIsHostile('chicken'), false);
  const dist = Math.hypot(spawned[0].x - game.player.pos.x, spawned[0].z - game.player.pos.z);
  assert.ok(dist >= 2 && dist <= 3.6, dist);
  const spot = debugSpawnSpot(game);
  assert.ok(spot.dist <= 3.4);
  assert.equal(pickDebugMonsterType({ zone: 'Oakhollow', player: { pos: { x: 72, z: 73 } }, world: { landAt: () => ({ kind: 'oakhollow' }) } }), 'slime');
  assert.equal(pickDebugMonsterType({ zone: 'Oasis', player: { pos: { x: 0, z: 400 } }, world: { landAt: () => ({ kind: 'greenbowl' }) } }), 'scorpion');
  assert.equal(pickDebugMonsterType({ zone: 'Endless Field', player: { pos: { x: 0, z: 0 } }, world: { landAt: () => ({ kind: 'warfield' }) } }), 'keepwarden');
  assert.equal(parseDebugFlags('?debug=1', DEV).enabled, true);
  const hud = readFileSync(new URL('../src/ui/hud.js', import.meta.url), 'utf8') + readFileSync(new URL('../src/ui/options.js', import.meta.url), 'utf8');
  assert.match(hud, /game\.debug && !game\.mmo && !game\.worldView/);
  assert.match(hud, /Spawn monster/);
  assert.match(hud, /Spawn tanky monster/);
  assert.match(hud, /Auto-attack/);
  const flagsSrc = readFileSync(new URL('../src/debug/flags.js', import.meta.url), 'utf8');
  assert.match(flagsSrc, /F9/);
  assert.match(flagsSrc, /shiftKey/);
  assert.match(flagsSrc, /debugSpawnTank/);
});

test('debug spawn is offline-only; World 1 rejects debug messages with code debug', () => {
  const spawned = [];
  const game = {
    debug: { enabled: true },
    mmo: { send() {} },
    worldView: {},
    player: { pos: { x: 72, y: 3, z: 73 }, yaw: 0 },
    spawner: { spawn(type, x, z) { spawned.push({ type, x, z }); return { name: type }; } },
    hud: { toast() {} },
  };
  assert.equal(debugOnlineBlocked(game, '?debug=1&mmo=1'), true);
  const rejected = debugOnlineReject();
  assert.equal(rejected.ok, false);
  assert.equal(rejected.code, DEBUG_ONLINE_CODE);
  assert.equal(rejected.code, 'debug');
  const res = spawnDebugMonster(game, '?debug=1&mmo=1');
  assert.equal(res.code, 'debug');
  assert.equal(spawned.length, 0);
  assert.equal(game.debugSpawn, undefined);
  freezeSaves(false);
  const attached = attachDebug({ progress: { sessionOnly: false } }, '?debug=1&mmo=1');
  assert.equal(attached, null);
  const hud = readFileSync(new URL('../src/ui/hud.js', import.meta.url), 'utf8') + readFileSync(new URL('../src/ui/options.js', import.meta.url), 'utf8');
  assert.match(hud, /!game\.mmo && !game\.worldView/);
  const docs = readFileSync(new URL('../docs/debug-flags.md', import.meta.url), 'utf8');
  assert.match(docs, /error code `debug`/);
});

test('debug spawn is hostile and adjacent; auto-attack toggle is debug-gated', () => {
  const attacks = [];
  const game = {
    debug: { enabled: true, autoAttack: false },
    started: true,
    uiBlocking: false,
    rank: 0,
    zone: 'Oakhollow',
    player: { pos: { x: 72, y: 3, z: 73 }, yaw: 0, dead: false, state: 'idle' },
    world: { playable: () => true, isWater: () => false, zoneAt: () => 3, landAt: () => ({ kind: 'oakhollow' }) },
    items: [{ reach: 2.4, kind: 'melee' }],
    sel: 0,
    monsters: [{ type: 'slime', x: 74, z: 73, dead: false }],
    carried(it) { return it; },
    nearestMonster() { return { type: 'slime', x: 74, z: 73 }; },
    doAttack() { attacks.push('hit'); },
    spawner: { spawn(type, x, z) { return { type, x, z, name: type }; } },
    hud: { toast() {} },
  };
  const mon = spawnDebugMonster(game);
  assert.equal(monsterIsHostile(mon.type), true);
  assert.notEqual(mon.type, 'chicken');
  const d = Math.hypot(mon.x - 72, mon.z - 73);
  assert.ok(d >= 2 && d <= 3.6, d);
  assert.equal(setDebugAutoAttack({ debug: null }, true), false);
  assert.equal(setDebugAutoAttack({ debug: { enabled: true }, mmo: {} }, true), false);
  assert.equal(setDebugAutoAttack(game, true), true);
  assert.equal(game.debug.autoAttack, true);
  assert.equal(tickDebugAutoAttack(game), true);
  assert.equal(attacks.length, 1);
  game.debug.autoAttack = false;
  assert.equal(tickDebugAutoAttack(game), false);
  const hud = readFileSync(new URL('../src/ui/hud.js', import.meta.url), 'utf8') + readFileSync(new URL('../src/ui/options.js', import.meta.url), 'utf8');
  assert.match(hud, /set-autoatk/);
  assert.match(hud, /game\.debug && !game\.mmo && !game\.worldView/);
});

test('debug-granted starter weapon is stripped from a save written in a debug session', () => {
  installStorage();
  mem.clear();
  freezeSaves(false);
  try {
    const p = new Progress();
    const game = { debug: { enabled: true }, progress: p, items: [{ id: 'empty', kind: 'none' }], applyGear() {}, selectSlot() {} };
    assert.equal(p.data.weapon, null);
    const granted = ensureDebugStarterWeapon(game);
    assert.ok(granted);
    assert.equal(p.data.weapon, DEBUG_STARTER_ID);
    assert.equal(p.data.crafted[DEBUG_STARTER_ID], true);
    const payload = huntSavePayload(p.data);
    assert.equal(payload.weapon, null);
    assert.equal(payload.debugGranted, undefined);
    assert.equal(payload.crafted[DEBUG_STARTER_ID], undefined);
    p.sessionOnly = false;
    freezeSaves(false);
    p.save(false);
    const stored = JSON.parse(localStorage.getItem(saveKey(null)));
    assert.equal(stored.weapon, null);
    assert.equal(stored.debugGranted, undefined);
    assert.ok(!stored.crafted[DEBUG_STARTER_ID]);
    assert.equal(p.data.weapon, DEBUG_STARTER_ID, 'in-memory grant stays for the session');
    p.loadRaw({ weapon: DEBUG_STARTER_ID, crafted: { [DEBUG_STARTER_ID]: true, knife: true }, debugGranted: { weapon: DEBUG_STARTER_ID, items: [DEBUG_STARTER_ID] } });
    assert.equal(p.data.weapon, null);
    assert.equal(p.data.debugGranted, undefined);
    assert.ok(!p.data.crafted[DEBUG_STARTER_ID]);
  } finally {
    freezeSaves(false);
  }
});

test('debug tank spawn is capped HP, hits back, and stays out of saves', () => {
  const spawned = [];
  const game = {
    debug: { enabled: true },
    rank: 0,
    zone: 'Oakhollow',
    player: { pos: { x: 72, y: 3, z: 73 }, yaw: 0 },
    world: { playable: () => true, isWater: () => false, zoneAt: () => 3, landAt: () => ({ kind: 'oakhollow' }) },
    spawner: {
      spawn(type, x, z) {
        const mon = { type, x, z, name: 'Gate Slime', hp: 18, maxHp: 18, cd: 0.4 };
        spawned.push(mon);
        return mon;
      },
    },
    hud: { toast() {} },
    mmo: null,
  };
  const mon = spawnDebugMonster(game, '?debug=1', { tank: true });
  assert.ok(mon.debugTank);
  assert.equal(mon.maxHp, 18 * DEBUG_TANK_HP_MUL);
  assert.equal(mon.hp, 18 * DEBUG_TANK_HP_MUL);
  assert.equal(mon.state, 'chase');
  assert.ok(mon.def.aggro >= 12);
  assert.ok(mon.tankCd > 0 && mon.tankCd < 1);
  assert.match(mon.name, /tank/i);
  assert.equal(monsterIsHostile(mon.type), true);
  const online = { ...game, mmo: { send() {} }, worldView: {} };
  const rejected = spawnDebugMonster(online, '?debug=1&mmo=1', { tank: true });
  assert.equal(rejected.code, 'debug');
  const hud = readFileSync(new URL('../src/ui/hud.js', import.meta.url), 'utf8') + readFileSync(new URL('../src/ui/options.js', import.meta.url), 'utf8');
  assert.match(hud, /set-spawn-tank/);
  assert.match(hud, /game\.debug && !game\.mmo && !game\.worldView/);
  const slim = applyDebugTank({ hp: 10, maxHp: 10, name: 'Boar', cd: 0 });
  assert.equal(slim.maxHp, debugTankHp(10));
  assert.ok(slim.maxHp <= DEBUG_TANK_HP_CAP);
  const fat = applyDebugTank({ hp: 80, maxHp: 80, name: 'Boar', cd: 0 });
  assert.equal(fat.maxHp, DEBUG_TANK_HP_CAP);
});

test('debug tank dies in ~20s of low-level auto-attack, shows HP, and drops loot', () => {
  const mon = applyDebugTank({
    type: 'slime',
    x: 73,
    z: 73,
    y: 3,
    name: 'Gate Slime',
    hp: 18,
    maxHp: 18,
    def: { gold: [2, 4], dmg: 2 },
  });
  assert.ok(mon.maxHp <= DEBUG_TANK_HP_CAP);
  const budget = debugTankKillBudget(mon.maxHp);
  assert.equal(DEBUG_AUTO_CADENCE, 1.15);
  assert.ok(budget.sec >= 18 && budget.sec <= 24, `kill time ${budget.sec}s`);
  assert.equal(debugTankHpLabel({ hp: 87, maxHp: 160 }), '87/160');
  assert.equal(debugTankHpLabel(mon), `${mon.maxHp}/${mon.maxHp}`);
  const monstersSrc = readFileSync(new URL('../src/entities/monsters.js', import.meta.url), 'utf8');
  assert.match(monstersSrc, /debugTankHpLabel/);
  assert.match(monstersSrc, /this\.debugTank && !this\.dead/);
  const coins = [];
  const bags = [];
  const payload = huntSavePayload({ gold: 4, debugGranted: { items: [] } });
  assert.equal(payload.debugGranted, undefined);

  const live = {
    type: 'slime',
    x: 73.6,
    z: 73,
    dead: false,
    debugTank: true,
    hp: mon.maxHp,
    maxHp: mon.maxHp,
  };
  const attacks = [];
  const game = {
    debug: { enabled: true, autoAttack: true },
    started: true,
    uiBlocking: false,
    player: { pos: { x: 72, y: 3, z: 73 }, yaw: 0, dead: false, state: 'idle' },
    items: [{ reach: 2.4, kind: 'melee', dmg: DEBUG_STARTER_DMG }],
    sel: 0,
    monsters: [live],
    carried(it) { return it; },
    nearestMonster() { return live.dead ? null : live; },
    doAttack() {
      attacks.push('hit');
      live.hp -= DEBUG_STARTER_DMG;
      if (live.hp <= 0) live.dead = true;
    },
    dropCoin(x, y, z, n) { coins.push({ x, y, z, n }); },
    dropLootBag(x, y, z, opts) { bags.push({ x, y, z, ...opts }); },
    mmo: null,
  };
  setDebugAutoAttack(game, true);
  let ticks = 0;
  while (!live.dead && ticks < 80) {
    game.player.state = 'idle';
    const swung = tickDebugAutoAttack(game);
    assert.equal(swung, true);
    game.player.state = 'attack';
    assert.equal(tickDebugAutoAttack(game), false, 'waits out the swing');
    ticks++;
  }
  assert.equal(live.dead, true);
  assert.ok(attacks.length >= 8);
  assert.ok(grantDebugTankLoot(game, { ...mon, debugTank: true }));
  assert.ok(coins.length >= 1);
  assert.equal(bags.length, 1);
  assert.equal(bags[0].session, true);
  assert.equal(bags[0].label, 'Loot bag');
  assert.equal(bags[0].pickupAfter, DEBUG_LOOT_SIT);
  assert.ok(bags[0].pickupAfter >= 1.5);
  assert.equal(bags[0].item, DEBUG_LOOT_ID);
  assert.equal(DEBUG_LOOT_ID, TRANSIENT_LOOT_ID);
  const stripped = huntSavePayload({ gold: 9, goods: { [DEBUG_LOOT_ID]: 1, copper_ore: 2 }, debugGranted: { items: [DEBUG_LOOT_ID] } });
  assert.equal(stripped.goods[DEBUG_LOOT_ID], undefined);
  assert.equal(stripped.goods.copper_ore, 2);
  assert.ok(!JSON.stringify(payload).includes('debugTank'));
  assert.ok(!JSON.stringify(payload).includes('lootbag'));
  const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  assert.match(main, /grantDebugTankLoot/);
  assert.match(main, /m\.debugTank/);
  assert.match(main, /0xd4892a/);
  assert.match(main, /bag\.scale\.setScalar\(1\.45\)/);
  assert.match(main, /label \|\| 'Loot bag', 3600/);
  // A debug tank hands out its debug loot directly and leaves no body for the loot window.
  assert.match(main, /m\.loot = loot\.length && !m\.debugTank \? \{ items:/);
  assert.match(main, /if \(m\.debugTank\) grantDebugTankLoot\(this, m\);/);
  const playerSrc = readFileSync(new URL('../src/entities/player.js', import.meta.url), 'utf8');
  assert.match(playerSrc, /auto \? 0 : knock/);
  assert.match(playerSrc, /if \(!auto && \(this\.state === 'attack'/);
  live.dead = false;
  live.hp = 90;
  game.player.state = 'idle';
  game.player.stamina = 40;
  game.debug.autoAtkCd = 0;
  assert.equal(tickDebugAutoAttack(game, 0.05), true);
  assert.equal(game.player.stamina, 40);
  assert.ok(game.debug.autoAtkCd >= 1);
  assert.equal(tickDebugAutoAttack(game, 0.2), false, 'cadence holds the next swing');
});

test('auto-attack ON, no input, tank dies in about 20s of simulated time', () => {
  const live = applyDebugTank({
    type: 'slime',
    x: 73.4,
    z: 73,
    y: 3,
    name: 'Gate Slime',
    hp: 18,
    maxHp: 18,
    dead: false,
    def: { gold: [2, 4], dmg: 2 },
  });
  const crate = { x: 67.4, z: 74.2, kind: 'storage' };
  const stolen = [];
  const attacks = [];
  const P = { pos: { x: 72, y: 3, z: 73 }, yaw: 0, dead: false, state: 'idle', stateT: 0, stateDur: 0, stamina: 40 };
  const game = {
    debug: { enabled: true, autoAttack: true },
    started: true,
    uiBlocking: false,
    player: P,
    items: [{ reach: 2.4, kind: 'melee', dmg: DEBUG_STARTER_DMG }],
    sel: 0,
    monsters: [live],
    world: { storage: crate },
    carried(it) { return it; },
    nearestMonster() { return crate; },
    clickStorage() { stolen.push('crate'); return true; },
    doAttack() {
      attacks.push({ t: sim, yaw: P.yaw });
      live.hp -= DEBUG_STARTER_DMG;
      if (live.hp <= 0) live.dead = true;
      P.state = 'attack';
      P.stateT = 0;
      P.stateDur = 0.4;
    },
    mmo: null,
  };
  setDebugAutoAttack(game, true);
  const budget = debugTankKillBudget(live.maxHp);
  let sim = 0;
  const dt = 0.05;
  while (!live.dead && sim < 28) {
    sim += dt;
    if (P.state === 'attack') {
      P.stateT += dt;
      if (P.stateT >= P.stateDur) P.state = 'idle';
    }
    tickDebugAutoAttack(game, dt, sim * 1000);
  }
  assert.equal(live.dead, true);
  assert.ok(sim >= 16 && sim <= 24, `died at ${sim.toFixed(2)}s, budget ${budget.sec}s`);
  assert.ok(Math.abs(sim - budget.sec) < 3, `kill time ${sim.toFixed(2)}s near budget ${budget.sec}s`);
  assert.ok(attacks.length >= 8);
  assert.equal(stolen.length, 0, 'interactables do not steal the lock');
  const lock = acquireAutoAttackTarget({ ...game, debug: { ...game.debug, autoAttack: true } });
  assert.equal(lock, null);
  const chicken = { type: 'chicken', x: 72.4, z: 73, dead: false };
  const tank = applyDebugTank({ type: 'slime', x: 73.5, z: 73, hp: 18, maxHp: 18, dead: false });
  const hold = {
    debug: { enabled: true, autoAttack: true, autoLock: tank },
    started: true,
    uiBlocking: false,
    player: { pos: { x: 72, z: 73 }, dead: false, state: 'idle' },
    items: [{ reach: 2.4 }],
    sel: 0,
    monsters: [chicken, tank],
    carried(it) { return it; },
    mmo: null,
  };
  assert.equal(acquireAutoAttackTarget(hold), tank);
  const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  assert.match(main, /acquireAutoAttackTarget/);
  assert.match(main, /dropLootBag/);
  assert.match(main, /kind === 'lootbag'/);
  assert.match(main, /performance\.now\(\)/);
  assert.doesNotMatch(main, /else if \(!blocked\) tickDebugAutoAttack/);
});

test('MG-UI-47 lagoon teleport snaps the camera onto the beach hunter', () => {
  const cam = { yaw: 0, targetYaw: 0, pitch: 0.8, dist: 12, targetDist: 12, lookAhead: 12 };
  const game = {
    world: { realm: 'over', heightAt: () => 1.1, revealAround() {} },
    player: { pos: { set(x, y, z) { this.x = x; this.y = y; this.z = z; }, x: 0, y: 0, z: 0 }, yaw: 0, syncObj() {} },
    cam,
    forestAmt: 0.4,
    hud: { toast() {} },
    snapCamera() { this.snapped = true; },
  };
  const spot = teleportDebug(game, 'lagoon');
  assert.ok(spot);
  assert.equal(cam.lookAhead, 0);
  assert.equal(cam.pitch, LAGOON_CAM.pitch);
  assert.equal(cam.dist, LAGOON_CAM.dist);
  assert.equal(game.forestAmt, 0);
  assert.ok(game.snapped);
  const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  assert.match(main, /this\.cam\.look\.set\(P\.x, P\.y \+ 1\.3, P\.z\)/);
});

test('pirateshore teleport faces the brown ship and the sea', () => {
  const cam = { yaw: 0, targetYaw: 0, pitch: 0.8, dist: 12, targetDist: 12, lookAhead: 12 };
  const game = {
    world: { realm: 'over', heightAt: () => 1.4, revealAround() {} },
    player: { pos: { set(x, y, z) { this.x = x; this.y = y; this.z = z; }, x: 0, y: 0, z: 0 }, yaw: 0, syncObj() {} },
    cam,
    forestAmt: 0.4,
    hud: { toast() {} },
    snapCamera() { this.snapped = true; },
  };
  const spot = teleportDebug(game, 'pirateshore');
  assert.ok(spot);
  assert.equal(cam.pitch, PIRATE_CAM.pitch);
  assert.equal(cam.dist, PIRATE_CAM.dist);
  assert.equal(cam.lookAhead, 0);
  assert.ok(game.player.yaw !== 0, 'yaw faces the ship');
  assert.ok(game.snapped);
});

test('MG-UI-22 oasis landing frames the pool above the hotbar clearance', () => {
  const oasis = resolveSpot('oasis');
  assert.ok(Math.hypot(oasis.x - 0, oasis.z - 432) > 70, 'stand back from the water');
  assert.ok(oasis.z >= 432 + 32 + 48, 'south / bottom side of the pool');
  const cam = { yaw: 0, targetYaw: 0, pitch: 0.8, dist: 12, targetDist: 12, lookAhead: 0 };
  const game = {
    world: { realm: 'over', heightAt: () => 3.2, revealAround() {} },
    player: { pos: { set(x, y, z) { this.x = x; this.y = y; this.z = z; }, x: 0, y: 0, z: 0 }, yaw: 0, syncObj() {} },
    cam,
    hud: { toast() {} },
    snapCamera() { this.snapped = true; },
  };
  const spot = teleportDebug(game, 'oasis');
  assert.ok(spot);
  assert.equal(cam.pitch, OASIS_CAM.pitch);
  assert.equal(cam.dist, OASIS_CAM.dist);
  assert.equal(cam.lookAhead, OASIS_CAM.lookAhead);
  assert.ok(cam.pitch <= 0.34, 'look toward the horizon so the pool sits above --hud-clear-bottom');
  assert.ok(OASIS_CAM.lookAhead >= 16);
  assert.ok(game.snapped);
  const flagsSrc = readFileSync(new URL('../src/debug/flags.js', import.meta.url), 'utf8');
  assert.match(flagsSrc, /hud-clear-bottom/);
  const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  assert.match(main, /lookAhead/);
});

test('debug tank standing next to the hunter drops HP on a 1.5-2s cadence', () => {
  const player = {
    pos: { x: 0, z: 0 },
    hp: 20,
    maxHp: 20,
    dead: false,
    hurt(dmg) { this.hp -= dmg; return true; },
  };
  const mon = applyDebugTank({
    type: 'slime',
    x: 1.1,
    z: 0,
    name: 'Gate Slime',
    hp: 18,
    maxHp: 18,
    cd: 4,
    state: 'idle',
    def: { aggro: 9, dmg: 5 },
  });
  const game = { debug: { enabled: true }, player, monsters: [mon], mmo: null };
  assert.equal(mon.state, 'chase');
  assert.equal(mon.def.dmg, 2);
  assert.equal(tickDebugTank(game, 0.1), 0);
  assert.equal(player.hp, 20);
  assert.equal(tickDebugTank(game, 0.2), 1);
  assert.ok(player.hp < 20, 'first melee lands');
  const after = player.hp;
  assert.equal(tickDebugTank(game, 0.5), 0);
  assert.equal(player.hp, after);
  assert.ok(DEBUG_TANK_CADENCE >= 1.5 && DEBUG_TANK_CADENCE <= 2);
  assert.equal(tickDebugTank(game, DEBUG_TANK_CADENCE), 1);
  assert.ok(player.hp < after, 'second hit after the cadence');
  const online = { ...game, mmo: { send() {} } };
  player.hp = 20;
  assert.equal(tickDebugTank(online, 2), 0);
});

test('debug freeze does not write the hunter save', () => {
  installStorage();
  mem.clear();
  freezeSaves(false);
  try {
    const p = new Progress();
    p.data.gold = 3;
    p.save(false);
    const key = saveKey(null);
    assert.ok(readJson(key).data);
    const before = localStorage.getItem(key);
    freezeSaves(true);
    p.sessionOnly = true;
    p.data.gold = 9999;
    grantDebugUnlock(p, null);
    p.save();
    writeJson(key, { gold: 1 });
    assert.equal(localStorage.getItem(key), before);
    assert.equal(p.data.gold, 9999);
    assert.equal(savesFrozen(), true);
  } finally {
    freezeSaves(false);
  }
});

test('MG-SYS-7 huntSavePayload and loadRaw drop debug loot from crate storage', () => {
  const payload = huntSavePayload({
    storage: [
      { k: 'good', id: DEBUG_LOOT_ID, n: 2 },
      { k: 'good', id: 'copper_ore', n: 3 },
    ],
    goods: { [DEBUG_LOOT_ID]: 1, copper_ore: 2 },
  });
  assert.ok(!payload.storage.some((s) => s && s.id === DEBUG_LOOT_ID));
  assert.ok(payload.storage.some((s) => s && s.id === 'copper_ore' && s.n === 3));
  assert.equal(payload.goods[DEBUG_LOOT_ID], undefined);
  assert.equal(payload.goods.copper_ore, 2);

  const granted = huntSavePayload({
    storage: [{ k: 'good', id: 'copper_ore', n: 1 }, { k: 'good', id: 'feather', n: 4 }],
    debugGranted: { items: ['copper_ore'] },
  });
  assert.ok(!granted.storage.some((s) => s && s.id === 'copper_ore'));
  assert.ok(granted.storage.some((s) => s && s.id === 'feather'));

  const live = {
    storage: [{ k: 'good', id: DEBUG_LOOT_ID, n: 2 }, { k: 'good', id: 'copper_ore', n: 1 }],
    goods: { [DEBUG_LOOT_ID]: 1 },
    debugGranted: { items: [DEBUG_LOOT_ID] },
  };
  stripDebugGrantedInPlace(live);
  assert.ok(!live.storage.some((s) => s && s.id === DEBUG_LOOT_ID));
  assert.ok(live.storage.some((s) => s && s.id === 'copper_ore'));

  installStorage();
  mem.clear();
  freezeSaves(false);
  const p = new Progress();
  p.loadRaw({ storage: [{ k: 'good', id: '__debug_pouch', n: 2 }] });
  assert.ok(!p.data.storage.some((s) => s && s.id === '__debug_pouch'), 'crate must not keep the pouch when debug is off');
  assert.equal(p.data.goods[DEBUG_LOOT_ID], undefined);
});

test("Dalla skips session debug pouch in sellGood and the market listing", () => {
  assert.equal(GOODS[DEBUG_LOOT_ID].session, true);
  assert.equal(isUnsellableGood(GOODS[DEBUG_LOOT_ID]), true);
  assert.equal(isUnsellableGood(GOODS.copper_ore), false);
  const sold = [];
  const game = {
    progress: {
      takeGood(id, n) {
        sold.push([id, n]);
        return true;
      },
    },
    addGold() {},
    audio: { coin() {} },
    world: { market: null },
    fx: { burst() {} },
    hud: { toast() {} },
    sellGood(id, n = 1) {
      const g = GOODS[id];
      if (!g || isUnsellableGood(g)) return false;
      if (!this.progress.takeGood(id, n)) return false;
      return true;
    },
  };
  assert.equal(game.sellGood(DEBUG_LOOT_ID, 1), false);
  assert.equal(sold.length, 0);
  assert.equal(game.sellGood('copper_ore', 1), true);
  assert.deepEqual(sold, [['copper_ore', 1]]);
  const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  assert.match(main, /sellGood\(id, n = 1\) \{[\s\S]{0,180}isUnsellableGood\(g\)/);
  assert.match(main, /sellAllGoods\(\) \{[\s\S]{0,220}if \(isUnsellableGood\(g\) \|\| !\(g\.price > 0\)\) continue/);
  const hud = readFileSync(new URL('../src/ui/hud.js', import.meta.url), 'utf8');
  assert.match(hud, /function mountMarket[\s\S]*filter\(g => !isUnsellableGood\(g\) && g\.price > 0\)/);
});

test('tp crate plaza lira dalla stand next to the props and do not write saves', () => {
  const mira = { x: 70.6, z: 70.5 };
  const crateProp = { x: 66.6, z: 89.6 };
  const alchemy = { x: 71.2, z: 83.8 };
  const market = { x: 77, z: 84.2 };

  const crate = resolveSpot('crate');
  assert.ok(Math.hypot(crate.x - crateProp.x, crate.z - crateProp.z) < 2.2, 'stand next to the crate');
  assert.ok(Math.hypot(crate.x - market.x, crate.z - market.z) < 12, 'the crate stands in front of the market stalls');
  const liveCrate = resolveSpot('crate', { storage: crateProp });
  assert.equal(liveCrate.x, crateProp.x + 1.2);
  assert.equal(liveCrate.z, crateProp.z);

  const plaza = resolveSpot('plaza');
  assert.ok(Math.hypot(plaza.x - alchemy.x, plaza.z - alchemy.z) < 4.2);
  assert.ok(Math.hypot(plaza.x - market.x, plaza.z - market.z) < 4.2);

  const lira = resolveSpot('lira', { alchemy });
  assert.ok(Math.hypot(lira.x - alchemy.x, lira.z - alchemy.z) < 2.2);
  const dalla = resolveSpot('dalla', { market });
  assert.ok(Math.hypot(dalla.x - market.x, dalla.z - market.z) < 2.2);
  assert.equal(canonicalSpot('storage crate'), 'crate');
  assert.equal(canonicalSpot("Dalla's Market"), 'dalla');

  freezeSaves(false);
  installStorage();
  mem.clear();
  const pos = { x: 0, y: 0, z: 0, set(x, y, z) { this.x = x; this.y = y; this.z = z; } };
  const game = {
    debug: { enabled: true },
    player: { pos, yaw: 0, syncObj() {} },
    world: { realm: 'over', heightAt: () => 3.2, revealAround() {}, storage: crateProp, alchemy, market },
    hud: { toast() {} },
    snapCamera() {},
    progress: { sessionOnly: false, data: { gold: 4 } },
  };
  const before = [...mem.entries()];
  assert.ok(teleportDebug(game, 'crate'));
  assert.equal(savesFrozen(), false);
  assert.deepEqual([...mem.entries()], before, 'teleportDebug must not write localStorage');

  const blocked = { ...game, mmo: { send() {} }, player: { pos: { set() { this.moved = true; } } } };
  assert.equal(teleportDebug(blocked, 'crate'), null);
  assert.equal(blocked.player.pos.moved, undefined);
  const view = { ...game, worldView: {}, player: { pos: { set() { this.moved = true; } } } };
  assert.equal(teleportDebug(view, 'plaza'), null);
  assert.equal(view.player.pos.moved, undefined);
  assert.equal(parseDebugFlags('?tp=crate').tp, '');
  assert.equal(parseDebugFlags('?debug=1&mmo=1&tp=crate', DEV).tp, '');
  freezeSaves(false);
  const warns = [];
  const orig = console.warn;
  console.warn = (...a) => warns.push(a.map(String).join(' '));
  try {
    assert.equal(attachDebug({ worldView: {}, progress: { sessionOnly: false } }, '?debug=1&tp=crate', DEV), null);
    assert.equal(savesFrozen(), false);
    assert.ok(warns.some((w) => /world-view|mmo=1/i.test(w)));
  } finally {
    console.warn = orig;
    freezeSaves(false);
  }
});

test('loot-bag pickup toasts Loot bag, not the inventory name', () => {
  const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  assert.match(main, /const itemName = k\.label \|\| 'Loot bag'/);
  assert.match(main, /label \|\| 'Loot bag', 3600/);
});

test('NPC talk range matches stall range so Mira Lira Dalla show the talk button', () => {
  const ambient = readFileSync(new URL('../src/entities/ambient.js', import.meta.url), 'utf8');
  const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  const style = readFileSync(new URL('../src/style.css', import.meta.url), 'utf8');
  const theme = readFileSync(new URL('../src/ui/theme.css', import.meta.url), 'utf8');
  assert.match(ambient, /NPC_TALK_RANGE = 3\.4/);
  assert.match(ambient, /this\.near = d < NPC_TALK_RANGE/);
  assert.match(main, /alchemyNear = d < 3\.4/);
  assert.match(main, /marketNear = d < 3\.4/);
  assert.match(main, /storageNear = d < 3\.6/);
  assert.match(main, /setTalkVisible\(near && this\.input\.touch\)/);
  assert.match(style, /#tb-talk \{[\s\S]*z-index:\s*5/);
  assert.match(theme, /@media \(max-height: 500px\) \{[\s\S]*#touch-btns \{[\s\S]*width:\s*220px/);
  assert.match(theme, /@media \(max-height: 500px\) \{[\s\S]*#touch-btns \{[\s\S]*height:\s*200px/);
});
