import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { RemoteHunter } from '../src/entities/remote.js';
import { BUFFS, blendAct, captureAct, cleanAct } from '../src/net/hunterAct.js';
import { cleanHunterFx, cleanTalents, cleanWornEnchants, wornEnchantDefs, wornEnchantIds } from '../src/net/hunterFx.js';
import { playRemoteFlourish, playRemoteSkillFx, remoteFxGame, tickRemoteFx } from '../src/net/remoteFx.js';
import { SKILLS } from '../src/data/skills.js';
import { ENCHANT_BY_ID } from '../src/data/enchanting.js';
import { sharePet } from '../src/systems/skillcast.js';

const DT = 1 / 60;

/** Effects that write down every call, so a test can see what was drawn. */
function recorder() {
  const calls = [];
  const handle = () => ({ dead: false, t: 0 });
  const make = (name) => new Proxy({ density: 1 }, {
    get(target, key) {
      if (key in target) return target[key];
      if (key === 'n') return (x) => x;
      if (typeof key !== 'string') return undefined;
      return (...args) => {
        calls.push([name, key, args]);
        if (key === 'add') return args[0] || handle();
        return handle();
      };
    },
  });
  return { calls, vfx: make('vfx'), fx: make('fx') };
}

function setup({ monsters = [] } = {}) {
  const rec = recorder();
  const game = {
    scene: new THREE.Scene(),
    monsters,
    time: 0,
    vfx: rec.vfx,
    fx: rec.fx,
    world: { heightAt: () => 0 },
    projectiles: [],
    spawnProjectile(o) { this.projectiles.push(o); },
    screenOf: () => [0, 0, true],
  };
  const remote = new RemoteHunter(game, 'wv:bea', 'Bea');
  remote.driven = true;
  remote.setAppearance({ held: 'blade', sheath: 'blade', armor: {}, look: { skin: 1, hair: 1, style: 0, tunic: 0, cls: 'warrior' } });
  const act = { s: 'idle', t: 0, d: 0, c: 0, hk: 'blade' };
  remote.present({ x: 10, y: 0, z: 10, yaw: 0, move: 0, anim: 0, hp: 20, act });
  remote.update(DT);
  return { game, remote, rec };
}

test('a flourish is checked before any screen draws it', () => {
  assert.equal(cleanHunterFx({ k: 'nuke' }), null);
  assert.equal(cleanHunterFx({ k: 'ench', a: 'burn' }), null, 'a proc needs the struck point');
  assert.equal(cleanHunterFx({ k: 'ench', a: 'apocalypse', p: [1, 2, 3] }), null, 'unknown procs are dropped');
  assert.deepEqual(cleanHunterFx({ k: 'ench', a: 'burn', p: [1.234, 2, 3], m: 'field_slime_1', x: 9 }), { k: 'ench', a: 'burn', p: [1.23, 2, 3], m: 'field_slime_1' });
  assert.equal(cleanHunterFx({ k: 'guard', a: 'thorns', e: 'phoenix', p: [0, 0, 0] }), null, 'a guard must come from an enchantment that has it');
  assert.deepEqual(cleanHunterFx({ k: 'guard', a: 'thorns', e: 'aegis', p: [1, 0, 2] }), { k: 'guard', a: 'thorns', e: 'aegis', p: [1, 0, 2] });
  assert.equal(cleanHunterFx({ k: 'rare', a: 'notamonster', p: [0, 0, 0] }), null);
  assert.equal(cleanHunterFx({ k: 'afflict', a: 'burn', t: 3 }), null, 'an affliction names its monster');
  assert.deepEqual(cleanHunterFx({ k: 'afflict', a: 'slow', m: 'm1', t: 99, s: 0.5 }), { k: 'afflict', a: 'slow', m: 'm1', t: 30, s: 0.5 });
  assert.deepEqual(cleanHunterFx({ k: 'hurt', p: [1, 0, 2], b: true }), { k: 'hurt', p: [1, 0, 2], b: 1 });
  assert.deepEqual(cleanWornEnchants({ w: 'thorns', a: ['ember', 'thorns', 'regeneration'] }), { w: null, a: ['thorns', 'regeneration'] }, 'each enchantment only where it can be bound');
  assert.equal(cleanWornEnchants({ w: 'nope', a: [] }), null);
  assert.deepEqual(cleanTalents(['warlord', 'warlord', 'fake', 7]), ['warlord']);
  assert.deepEqual(wornEnchantIds({ weapon: ENCHANT_BY_ID.ember, armor: [ENCHANT_BY_ID.thorns] }), { w: 'ember', a: ['thorns'] });
});

test('the act carries the buffs and the pet as the hunter\'s screen has them, and blends the pet smoothly', () => {
  const p = { state: 'idle', stateT: 0, stateDur: 0, combo: 0, heldKind: 'bow', warcryT: 4.26, ironT: 3, ironHits: 2, avatarT: 0 };
  const a = captureAct(p, { pet: ['cheetah', 1, 0, 2, 0.5, 6.4, 0.25, 0, 3, 1] });
  assert.deepEqual(a.bf, { wc: 4.3, ir: 3, ih: 2 });
  assert.deepEqual(a.pe, ['cheetah', 1, 0, 2, 0.5, 6.4, 0.25, 0, 3, 1]);
  const c = cleanAct({ ...a, bf: { ...a.bf, zz: 3, wc: 999 }, pe: ['cheetah', 1, 0, 2, 0.5, 6.4, 0.25, 0, 3, 1] });
  assert.deepEqual(c.bf, { wc: 120, ir: 3, ih: 2 }, 'unknown buffs dropped, timers clamped');
  assert.equal(cleanAct({ ...a, pe: ['<b>', 1, 0, 2, 0, 0, 0, 0, 0, 0] }).pe, undefined);
  const b = cleanAct({ ...a, pe: ['cheetah', 3, 0, 4, 0.7, 6, 0, 0, 4, 1] });
  const mid = blendAct(c, b, 0.5);
  assert.deepEqual(mid.pe.slice(0, 4), ['cheetah', 2, 0, 3]);
  assert.ok(Math.abs(mid.pe[4] - 0.6) < 1e-9);
  assert.ok(Object.values(BUFFS).includes('faithT'));
});

test('another hunter\'s pet is the owner\'s pet: same kind, same place, same pose, and gone when theirs is', () => {
  const { remote, game } = setup();
  const pose = (x, extra = {}) => ({ s: 'idle', t: 0, d: 0, c: 0, hk: 'bow', pe: ['boar', x, 0, 12, 1.2, 5, 0, 0, 0, 0], ...extra });
  // Already out when this hunter came into view: no cast was seen.
  remote.act = pose(11);
  tickRemoteFx(remote, DT);
  const w = remote.fxGame.skillState.wolf;
  assert.ok(w, 'the pet is drawn');
  assert.equal(w.kind, 'boar', 'of the kind its owner has out');
  assert.deepEqual([w.x, w.z, w.yaw], [11, 12, 1.2]);
  assert.equal(w.mesh.visible, true);
  assert.equal(w.mesh.position.x, 11, 'the model stands where the owner\'s does');
  for (let i = 0; i < 30; i++) {
    remote.act = pose(11 + i * 0.1);
    tickRemoteFx(remote, DT);
  }
  assert.ok(Math.abs(remote.fxGame.skillState.wolf.x - 13.9) < 1e-9, 'it never runs its own AI: it follows the owner\'s pose');
  // A bite and a pounce on the owner's screen show here too.
  const before = game.fx.toString ? 0 : 0;
  remote.act = pose(14, { pe: ['boar', 14, 0, 12, 1.2, 0, 0.8, 0, 1, 1] });
  tickRemoteFx(remote, DT);
  assert.equal(remote.fxGame.skillState.wolf.atk, 0.8, 'the attack pose is the owner\'s');
  remote.act = { s: 'idle', t: 0, d: 0, c: 0, hk: 'bow' };
  tickRemoteFx(remote, DT);
  assert.equal(remote.fxGame.skillState.wolf, null, 'sent home when the owner\'s is');
  void before;
});

test('a pet called by a cast waits unseen for its owner\'s pose instead of running about on its own', () => {
  const { remote } = setup();
  remote.look = { ...remote.look, cls: 'ranger' };
  assert.ok(playRemoteSkillFx(remote.game, remote, 'callwolf'));
  const w = remote.fxGame.skillState.wolf;
  assert.ok(w?.puppet, 'the summoned pet is a puppet of the owner\'s');
  assert.equal(w.mesh.visible, false);
  remote.act = { s: 'idle', t: 0, d: 0, c: 0, hk: 'bow', pe: ['wolf', 11.2, 0, 10, 0, 0, 0, 0, 0, 0] };
  tickRemoteFx(remote, DT);
  assert.equal(remote.fxGame.skillState.wolf.mesh.visible, true);
});

test('buffs on another hunter last exactly as long as on their own screen', () => {
  const { remote } = setup();
  assert.ok(playRemoteSkillFx(remote.game, remote, 'warcry'));
  const actor = remote.fxGame.player;
  assert.ok(actor.warcryT > 0, 'the cast starts the buff at once');
  // The hunter's screen says it ended early (their act no longer carries it): it ends here too.
  remote.clock += 2;
  remote.act = { s: 'idle', t: 0, d: 0, c: 0, hk: 'blade' };
  tickRemoteFx(remote, DT);
  assert.equal(actor.warcryT, 0);
  remote.act = { s: 'idle', t: 0, d: 0, c: 0, hk: 'blade', bf: { ti: 12, ir: 4, ih: 3 } };
  tickRemoteFx(remote, DT);
  assert.ok(Math.abs(actor.titanT - 12) < 0.05 && actor.ironT === 4 && actor.ironHits === 3, 'a buff already going when they came into view');
});

test('every class skill plays its own effects on another hunter\'s screen', () => {
  for (const cls of ['warrior', 'ranger', 'mage', 'paladin', 'rogue']) {
    // Some skills need a foe in reach (Marked Prey, Chain Lightning): on the caster's screen too, or nothing is cast.
    const foe = { x: 12, y: 0, z: 12, hover: 0, radius: 0.5, hp: 30, maxHp: 40, poisonT: 3, dead: false, afflict() {} };
    const { remote, rec } = setup({ monsters: [foe] });
    remote.look = { ...remote.look, cls };
    for (const s of Object.values(SKILLS)) {
      if (s.classId !== cls || s.kind === 'passive') continue;
      rec.calls.length = 0;
      const shots = remote.game.projectiles.length;
      const ok = playRemoteSkillFx(remote.game, remote, s.id);
      assert.ok(ok, `${s.id} plays its own effects (not the plain flare)`);
      assert.ok(rec.calls.length + remote.game.projectiles.length - shots > 0, `${s.id} draws something`);
      assert.ok(remote.fxGame, `${s.id} did not fail`);
      for (let i = 0; i < 30; i++) tickRemoteFx(remote, DT);
    }
  }
});

test('the caster\'s talents shape their casts on other screens', () => {
  const ringR = (talents) => {
    const { remote, rec } = setup();
    remote.talents = new Set(talents);
    playRemoteSkillFx(remote.game, remote, 'warcry');
    return Math.max(...rec.calls.filter(([, k, a]) => k === 'ring' && a[3]?.r1).map(([, , a]) => a[3].r1));
  };
  assert.ok(ringR(['warcry', 'warlord']) > ringR(['warcry']), 'Warlord\'s wider war cry is seen wider');
});

test('enchantments worn show their aura on another hunter, from the ids alone', () => {
  const { remote, rec } = setup();
  remote.setEnchants({ w: 'ember', a: ['regeneration', 'thorns'] });
  assert.equal(remote.ench.weapon.id, 'ember');
  // A second of World 1's clock: the aura's motes leave on it (src/engine/sparkDice.js actorEvents).
  const realNow = Date.now;
  let now = realNow();
  Date.now = () => now;
  try {
    for (let i = 0; i < 60; i++) {
      now += DT * 1000;
      remote.update(DT);
    }
  } finally {
    Date.now = realNow;
  }
  const sparks = rec.calls.filter(([, k]) => k === 'spark' || k === 'glow' || k === 'emit');
  assert.ok(sparks.length > 20, `the aura is drawn (${sparks.length} motes in a second)`);
  rec.calls.length = 0;
  remote.setEnchants(null);
  for (let i = 0; i < 30; i++) remote.update(DT);
  assert.equal(rec.calls.filter(([, k]) => k === 'spark' || k === 'glow' || k === 'emit').length, 0, 'and none once they are taken off');
  assert.deepEqual(wornEnchantDefs({ w: 'ember', a: [] }).weapon, ENCHANT_BY_ID.ember);
});

test('procs, guards, blows and statuses told by another hunter are drawn by the same effect code, and hurt nothing', () => {
  const struck = [];
  const mon = { serverId: 'field_slime_1', x: 12, y: 0, z: 10, hover: 0, radius: 0.5, hp: 10, maxHp: 40, dead: false, afflict: () => struck.push('afflict'), showAffliction(kind, t, v) { this.shown = [kind, t, v]; } };
  const { remote, rec } = setup({ monsters: [mon] });
  remote.game.strikeMonster = () => struck.push('strike');
  remote.game.retaliate = () => struck.push('retaliate');
  for (const fx of [
    { k: 'ench', a: 'inferno', m: 'field_slime_1', p: [12, 1, 10] },
    { k: 'ench', a: 'reap', m: 'field_slime_1', p: [12, 1, 10] },
    { k: 'rare', a: 'yetiking', m: 'field_slime_1', p: [12, 1, 10] },
    { k: 'guard', a: 'thorns', e: 'aegis', p: [12, 0, 10] },
    { k: 'guard', a: 'shock', e: 'stormmantle', p: [12, 0, 10] },
    { k: 'guard', a: 'barrier', e: 'manashield', p: [12, 0, 10] },
    { k: 'regen' },
    { k: 'phoenix' },
    { k: 'hurt', p: [12, 0, 10] },
    { k: 'hurt', p: [12, 0, 10], b: 1 },
    { k: 'fury' },
    { k: 'arc', p: [12, 1, 10], q: [15, 1, 11] },
  ]) {
    rec.calls.length = 0;
    assert.ok(playRemoteFlourish(remote.game, remote, fx), `${fx.k} ${fx.a || ''} plays`);
    assert.ok(rec.calls.length > 0, `${fx.k} ${fx.a || ''} draws`);
  }
  assert.ok(playRemoteFlourish(remote.game, remote, { k: 'bolt', w: 1.5 }));
  assert.equal(remote.game.projectiles.at(-1).kind, 'bolt');
  assert.equal(remote.game.projectiles.at(-1).owner, 'remote', 'a looks-only bolt');
  assert.ok(playRemoteFlourish(remote.game, remote, { k: 'afflict', a: 'burn', m: 'field_slime_1', t: 4, s: 0 }));
  assert.deepEqual(mon.shown, ['burn', 4, 0]);
  assert.deepEqual(struck, [], 'no damage, no status, no retaliation from another hunter\'s flourish');
  assert.equal(cleanHunterFx({ k: 'arc', p: [12, 1, 10], q: [40, 1, 10] }), null, 'a chain jump too long to be real is refused');
  assert.equal(cleanHunterFx({ k: 'arc', p: [12, 1, 10] }), null);
});

test('the pet the hunter has out is shared from the same state that draws it', () => {
  const game = { skillState: { wolf: { kind: 'wolf', x: 1, y: 0, z: 2, yaw: 0.3, spd: 4, atk: 0.5, pounce: null, bites: 2, pounces: 0, vx: 0, vz: 0 } } };
  assert.deepEqual(sharePet(game), ['wolf', 1, 0, 2, 0.3, 4, 0.5, 0, 2, 0, 0], 'the last is the stride (where its legs are), so they step alike on every screen');
  game.skillState.wolf.puppet = true;
  assert.equal(sharePet(game), null, 'never another hunter\'s pet');
  assert.equal(sharePet({}), null);
  void remoteFxGame;
});
