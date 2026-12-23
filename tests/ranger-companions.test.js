import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Scene } from 'three';
import { PETS } from '../src/data/pets.js';
import { petSkill, posePet, sharePet, updateSkillWorld } from '../src/systems/skillcast.js';
import { animatePet, buildPetModel, petLegPhase } from '../src/world/petModels.js';

const dt = 1 / 60;
function setup(kind, distance = 6) {
  const hits = [];
  const prey = { x: 0, y: 0, z: distance, radius: 0.5, def: { aggro: 8, dmg: 2 }, afflict(...args) { this.status = args; } };
  const game = {
    scene: new Scene(), player: { pos: { x: 0, y: 0, z: 0 }, yaw: 0 },
    monsters: [prey], world: { heightAt: () => 0 }, hits,
    strikeMonster(target, damage) { hits.push(damage); },
    fx: { dust() {}, burst() {} }, vfx: { ring() {} }, shake() {},
  };
  // Start with the same rig an observer receives, then run the owner's simulation.
  posePet(game, [kind, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], dt);
  const w = game.skillState.wolf;
  w.puppet = false;
  w.bite = 0.35;
  return { game, w, prey };
}

for (const kind of Object.keys(PETS)) {
  test(kind + ' brakes outside the prey, strikes on contact and settles without phantom bites', () => {
    const { game, w, prey } = setup(kind);
    for (let i = 0; i < 120; i++) {
      const n = game.hits.length;
      updateSkillWorld(game, dt);
      assert.ok(w.z <= prey.z - prey.radius - 0.68 + 1e-6);
      if (game.hits.length > n) {
        assert.equal(sharePet(game)[6], 1);
        assert.ok(w.model.parts.jaw.rotation.x > 0.5);
      }
    }
    assert.ok(game.hits.length >= 2);
    assert.ok(w.spd < 0.01);
    prey.dead = true;
    for (let i = 0; i < 60; i++) updateSkillWorld(game, dt);
    assert.equal(w.atk, 0);
  });

  test(kind + ' special has one impact, the intended arc and a short recovery', () => {
    const { game, w, prey } = setup(kind);
    assert.ok(petSkill(game));
    for (let i = 0; i < 12; i++) updateSkillWorld(game, dt);
    assert.equal(game.hits.length, 0);
    assert.ok(kind === 'boar' ? w.y === 0 : kind === 'wolf' ? w.y > 1.4 : w.y > 0.5 && w.y < 0.6);
    if (kind !== 'boar') assert.ok(w.model.parts.legFL.rotation.x < -0.65);
    else assert.ok(w.model.parts.neck.rotation.x > 0.1);
    for (let i = 12; i < 26; i++) updateSkillWorld(game, dt);
    assert.deepEqual(game.hits, [Math.round(12 * PETS[kind].pounce.power)]);
    assert.deepEqual(prey.status, ['stun', PETS[kind].pounce.stun]);
    assert.ok(Math.abs(w.y) < 1e-6 && w.landing > 0);
    assert.equal(w.pounce, null);
    assert.equal(w.atk, 1);
    for (let i = 0; i < 16; i++) updateSkillWorld(game, dt);
    assert.equal(w.landing, 0);
    assert.equal(w.atk, 0);
    assert.equal(game.hits.length, 1);
  });

  test(kind + ' stays planted at point blank and cancels a special if the target dies', () => {
    const { game, w, prey } = setup(kind, 1);
    assert.ok(petSkill(game));
    updateSkillWorld(game, 0.2);
    assert.equal(w.z, 0);
    assert.equal(w.y, 0);
    assert.ok(Math.abs(w.model.parts.legFL.rotation.x) < 0.2);
    prey.dead = true;
    updateSkillWorld(game, dt);
    assert.equal(w.pounce, null);
    assert.equal(w.atk, 0);
    assert.equal(game.hits.length, 0);
  });

  test(kind + ' changes gait smoothly and balances through turns', () => {
    const m = buildPetModel(kind);
    const [left, right] = m.parts.legs;
    const gap = speed => petLegPhase(kind, speed, right) - petLegPhase(kind, speed, left);
    assert.equal(gap(1), Math.PI);
    assert.ok(gap(1.6) < gap(1.25) && gap(1.25) < Math.PI);
    animatePet(m, 1, { speed: 1.6, phase: 0, turn: 1 });
    assert.ok(m.parts.body.rotation.z < -0.1 && m.parts.tail.rotation.y < 0);
    animatePet(m, 1, { speed: 1.6, phase: 0, turn: -1 });
    assert.ok(m.parts.body.rotation.z > 0.1 && m.parts.tail.rotation.y > 0);
  });
}

test('a missed bite frame still shows once to another hunter without dealing damage', () => {
  const { game, w } = setup('cheetah');
  const after = ['cheetah', 0, 0, 1, 0, 0, 0, 0, 1, 0, 0.7];
  posePet(game, after, dt);
  assert.ok(w.model.parts.jaw.rotation.x > 0.6);
  for (let i = 0; i < 15; i++) posePet(game, after, dt);
  assert.ok(w.model.parts.jaw.rotation.x < 0.05);
  assert.equal(game.hits.length, 0);
  assert.equal(sharePet(game), null);
});
