import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { questById } from '../src/data/quests.js';
import { Player } from '../src/entities/player.js';
import { Journal } from '../src/systems/journal.js';

test('a fainted hunter is not mended by a heal that arrives late', () => {
  const player = new Player({ scene: new THREE.Scene(), monsters: [], time: 0 });
  player.hp = 4;
  player.heal(5);
  assert.equal(player.hp, 9);
  player.dead = true;
  player.heal(11);
  player.heal(0);
  assert.equal(player.hp, 9);
  player.dead = false;
  player.heal(3);
  assert.equal(player.hp, 12);
});

test('a visit does not complete while the hunter is fainted', () => {
  const progress = {
    data: {},
    save() {},
    good() { return 0; },
    takeGood() { return true; },
  };
  const journal = new Journal(progress);
  const quest = questById('barrow');
  const step = quest.steps.findIndex((s) => s.kind === 'visit');
  assert.ok(step >= 0);
  journal.state.quests.barrow = {
    started: true, done: false, step, n: 0, pages: [], unseen: false, choice: null,
  };
  const spot = quest.steps[step].spot;
  const spots = { [spot]: { x: 10, z: 10, r: 12 } };
  const down = journal.pulse({ x: 10, z: 10 }, spots, { dead: true });
  assert.equal(down.length, 0);
  assert.equal(journal.row('barrow').step, step);
  const up = journal.pulse({ x: 10, z: 10 }, spots, { dead: false });
  assert.ok(up.length >= 1);
  assert.equal(journal.row('barrow').step, step + 1);
});
