import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { Targeting, AUTO_AIM_RANGE } from '../src/systems/targeting.js';
import { cleanGear } from '../server/world.js';
import { statRows, tooltipLine } from '../src/ui/inspect.js';
import { gearById } from '../src/data/catalog.js';

const src = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');

function fakeGame(extra = {}) {
  const toasts = [];
  return {
    monsters: [],
    remotes: new Map(),
    ambient: { npcs: [] },
    player: { pos: { x: 0, y: 0, z: 0 }, dead: false },
    hud: { toast: (t) => toasts.push(t) },
    cam: { yaw: 0 },
    toasts,
    ...extra,
  };
}

test('a clicked monster becomes the target and is dropped when it dies or leaves', () => {
  const m = { x: 5, z: 0, dead: false, name: 'Wolf' };
  const g = fakeGame({ monsters: [m] });
  const t = new Targeting(g);
  t.select('monster', m);
  assert.equal(t.monster, m);
  assert.equal(t.attackTarget(), m, 'a hostile target in range is what attacks face');
  m.x = AUTO_AIM_RANGE + 5;
  assert.equal(t.attackTarget(), null, 'too far to auto-aim');
  m.x = 5;
  m.dead = true;
  t.update();
  assert.equal(t.current, null, 'a dead target is cleared');
});

test('a targeted hunter in reach can be healed, a monster cannot', () => {
  const h = { id: 'u_bea', x: 6, z: 0, dead: false, name: 'Bea' };
  const g = fakeGame({ remotes: new Map([[h.id, h]]) });
  const t = new Targeting(g);
  t.select('hunter', h);
  assert.equal(t.healTarget(), h);
  h.x = 60;
  assert.equal(t.healTarget(), null, 'out of reach');
  const m = { x: 1, z: 0, dead: false };
  t.select('monster', m);
  assert.equal(t.healTarget(), null);
});

test('following steers the movement input toward the hunter and stops when the player moves', () => {
  const h = { id: 'u_bea', x: 10, z: 0, dead: false, name: 'Bea' };
  const g = fakeGame({ remotes: new Map([[h.id, h]]) });
  const t = new Targeting(g);
  assert.equal(t.follow('u_bea'), true);
  const input = { moveX: 0, moveY: 0, attackHeld: false };
  t.steer(input);
  assert.ok(Math.hypot(input.moveX, input.moveY) > 0.3, 'moves toward the hunter');
  h.x = 1;
  const near = { moveX: 0, moveY: 0, attackHeld: false };
  t.steer(near);
  assert.equal(near.moveX, 0, 'stops once close');
  const pressed = { moveX: 1, moveY: 0, attackHeld: false };
  t.steer(pressed);
  assert.equal(t.followId, null, 'a keypress ends following');
});

test('the server keeps only catalog gear that fits its slot in an inspect report', () => {
  const clean = cleanGear({ weapon: 'coppersword', armor: { helm: 'copperhelm', chest: 'copperhelm', legs: 'nope', boots: 12 } });
  assert.equal(clean.weapon, 'coppersword');
  assert.deepEqual(clean.armor, { helm: 'copperhelm' }, 'a helm in the chest slot, unknown ids and non-strings are dropped');
  assert.equal(cleanGear({ weapon: 'copperhelm' }).weapon, null, 'armor is not a weapon');
});

test('the inspect window shows equipment stats and no hunter stats', () => {
  const sword = gearById('coppersword');
  assert.ok(statRows(sword).length >= 2 && tooltipLine(sword).includes('Damage'));
  const helm = gearById('copperhelm');
  assert.ok(statRows(helm).some(([k]) => k === 'Defense'));
  const inspect = src('../src/ui/inspect.js');
  assert.ok(!/Attack|Strength|Agility|Spirit level|Attributes/.test(inspect.replace(/Needs \$\{r\.label\}/, '')), 'no hunter stat sheet');
});

test('clicking targets, the frame sits beside the hunter frame, and the menu offers inspect and follow', () => {
  const main = src('../src/main.js');
  assert.match(main, /this\.input\.onPrimary = /);
  assert.match(main, /faceForAction\(\) \{[\s\S]*attackTarget\(\)/);
  assert.match(src('../src/ui/hunterHud.css'), /#target-frame \{[\s\S]*left: calc\(12px \+ var\(--safe-l\) \+ min\(270px/);
  const frame = src('../src/ui/targetFrame.js');
  assert.match(frame, /getElementById\('hunter-frame'\)/, 'anchored to the hunter frame, not a guessed width');
  assert.match(frame, /r\.right \+ 8/);
  assert.match(frame, /classList\.add\('below'\)/, 'narrow phones stack it under the hunter frame');
  assert.match(src('../src/ui/hunterHud.css'), /#target-frame\.below/);
  assert.match(src('../src/systems/skillcast.js'), /function healTargeted/);
  assert.match(src('../server/world.js'), /msg\.type === 'heal_target'/);
});
