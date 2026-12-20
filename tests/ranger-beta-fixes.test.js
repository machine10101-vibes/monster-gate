import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { SKILLS } from '../src/data/skills.js';
import { HEARTSEEKER_CRIT, applyPoison, castSkill, clearSkillWorld, skillMods, skillOnHit } from '../src/systems/skillcast.js';

const src = (rel) => readFileSync(new URL(rel, import.meta.url), 'utf8');

function rangerGame(learned = [], extra = {}) {
  const spawned = [];
  const removed = [];
  const has = new Set(learned);
  const vfx = new Proxy({ density: 1, n: () => 4, add(actor) { actor.update?.(0.1, { t: 9 }); } }, {
    get: (t, k) => (k in t ? t[k] : () => {}),
  });
  const player = {
    dead: false, state: 'idle', cds: {}, stamina: 200, maxStamina: 200, mana: 50, maxMana: 50, hp: 100, maxHp: 100,
    fury: 0, packT: extra.packT || 0, pos: { x: 0, y: 0, z: 0 }, facing: { x: 0, y: 0, z: 1 },
    heldKind: 'bow', playCast() {}, heal() {}, spend() { return true; },
  };
  return {
    player, spawned, removed,
    monsters: extra.monsters || [], items: [null], sel: null, rank: 0, time: 1, vfx,
    fx: { emit() {}, dust() {} },
    scene: { add() {}, remove(m) { removed.push(m); } },
    world: { heightAt: () => 0 },
    audio: { tone() {} },
    hud: { toast() {}, floatText() {} },
    screenOf: () => [0, 0],
    shake() {},
    strikeMonster() {},
    spawnProjectile(o) { spawned.push(o); },
    progress: {
      classId: 'ranger', hasSkill: (id) => has.has(id), level: () => 1, attrRank: () => 0, weaponRank: () => 0,
      gearBonus: { stamina: 0, spell: 0, ranged: 0, crit: 0 }, bookWorn: false, skillPoints: () => ({ spent: 0 }),
    },
  };
}

function foe() {
  const seen = {};
  return { dead: false, x: 0, z: 2, y: 0, radius: 0.5, hp: 500, maxHp: 500, seen, afflict(kind, t, v) { seen[kind] = { t, v }; } };
}

test('Heartseeker lands as a real 1.8x crit: the multiplier is on the arrow it fires', () => {
  const game = rangerGame(['heartseeker']);
  assert.equal(castSkill(game, 'heartseeker'), true);
  const shot = game.spawned.find((o) => o.skill === 'heartseeker');
  assert.ok(shot, 'the arrow is fired');
  assert.equal(shot.crit, true);
  assert.equal(HEARTSEEKER_CRIT, 1.8);
  assert.equal(shot.dmg, Math.round(SKILLS.heartseeker.power * 1.8));
  // The projectile handler does not roll (and multiply) a crit again for a shot that arrives as one.
  assert.match(src('../src/main.js'), /let crit = !!p\.crit;\s*if \(!crit && Math\.random\(\) < \(mods\.crit \|\| 0\)\) \{/);
});

test('Heartseeker marks for 0.5, or 0.7 with Kill Shot', () => {
  const plain = foe();
  skillOnHit(rangerGame(['heartseeker']), { skill: 'heartseeker', kind: 'arrow' }, plain);
  assert.equal(plain.seen.mark.v, 0.5);
  const killer = foe();
  skillOnHit(rangerGame(['heartseeker', 'killshot']), { skill: 'heartseeker', kind: 'arrow' }, killer);
  assert.equal(killer.seen.mark.v, 0.7);
});

test('Pack Tactics raises ranged damage as well as melee', () => {
  const off = skillMods(rangerGame([]));
  const on = skillMods(rangerGame([], { packT: 5 }));
  assert.ok(Math.abs(on.ranged / off.ranged - 1.4) < 1e-9);
  assert.ok(Math.abs(on.melee / off.melee - 1.4) < 1e-9);
});

test('Paralytic Toxin slows as long as the poison lasts, Concentrated Venom included', () => {
  const base = foe();
  applyPoison(rangerGame(['paralytic']), base, 4, 4);
  assert.equal(base.seen.poison.t, 4);
  assert.equal(base.seen.slow.t, 4);
  const strong = foe();
  applyPoison(rangerGame(['paralytic', 'concentrated']), strong, 4, 4);
  assert.equal(strong.seen.poison.t, 6);
  assert.equal(strong.seen.slow.t, 6);
});

test('Venom Coating melee hits go through applyPoison (so Paralytic Toxin slows on blade hits)', () => {
  const player = src('../src/entities/player.js');
  assert.match(player, /if \(mods\.poison && !m\.dead\) applyPoison\(g, m, 4, 4\);/);
  assert.doesNotMatch(player, /if \(mods\.poison && !m\.dead\) m\.afflict\('poison'/);
});

test('The Wild Hunt keeps its pack out 90 s with Loyal Companion, 60 s without', () => {
  const cast = src('../src/systems/skillcast.js');
  const body = cast.slice(cast.indexOf('function wildHunt('), cast.indexOf('function blightstorm('));
  assert.match(body, /hasSkill\('loyalcompanion'\) \? 90 : 60/);
  assert.doesNotMatch(body, /const full = 60;/);
});

test('Character select clears pets, ground zones, arrows in flight and queued releases', () => {
  const main = src('../src/main.js');
  const back = main.slice(main.indexOf('  returnToCharacterSelect() {'), main.indexOf('  /** Put the chosen character in the world.'));
  assert.match(back, /this\.clearHuntWorld\(\);/);
  assert.match(back, /clearSkillWorld\(this\);/);
  assert.match(back, /this\.huntEpoch = /);
  assert.match(src('../src/systems/skillfx.js'), /\(game\.huntEpoch \|\| 0\) !== epoch/);
  // clearSkillWorld takes every lasting zone (Toxic Cloud, Blightstorm, Rain of Arrows) out of the scene.
  const game = rangerGame([]);
  game.skillState = { wolf: null, clouds: [{ mesh: { traverse() {} } }, { mesh: { traverse() {} } }], arcs: [] };
  clearSkillWorld(game);
  assert.equal(game.skillState.clouds.length, 0);
  assert.equal(game.removed.length, 2);
});

test('A fainted hunter drops the target frame, and a ticking poison does not pin it back', () => {
  const main = src('../src/main.js');
  const death = main.slice(main.indexOf('  onPlayerDeath() {'), main.indexOf('  /** The faint card'));
  assert.match(death, /this\.dropTarget\(\);/);
  const respawn = main.slice(main.indexOf('  respawnPlayer() {'), main.indexOf('  /* ------------------------------ interaction'));
  assert.match(respawn, /this\.dropTarget\(\);/);
  assert.match(main, /if \(!this\.player\?\.dead\) this\.targeting\?\.autoAcquire\(m\);/);
});
