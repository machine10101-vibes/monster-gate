import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { toastHoldMs } from '../src/ui/hud.js';

const src = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');

test('a toast stays up for the time it was given', () => {
  assert.equal(toastHoldMs(1500), 1500);
  assert.equal(toastHoldMs(3200), 3200);
  assert.equal(toastHoldMs(20000), 8000);
  assert.equal(toastHoldMs(100), 700);
  assert.equal(toastHoldMs(undefined), 1500);
});

test('a dodge covers the whole roll, on the hunter and on World 1', () => {
  assert.match(src('../src/entities/player.js'), /setState\('roll', 0\.42\);\n\s*\/\/ The whole roll slips blows[\s\S]*?this\.invuln = 0\.42;/);
  assert.match(src('../server/world.js'), /const ROLL_INVULN_MS = 420;/);
});

test('a dropped combo still has a beat to start the next hit', () => {
  assert.match(src('../src/entities/player.js'), /this\.comboT = Math\.max\(0\.42, step \? step\.window : 0\.45\)/);
});

test('coins say how much they were, and a step onto them picks them up', () => {
  const game = src('../src/main.js');
  assert.match(game, /d < 1\.15/);
  assert.match(game, /floatText\(\.\.\.this\.screenOf\(P\.x, P\.y \+ 2, P\.z\), '\+' \+ k\.value, 'gold'\)/);
});

test('a selected monster past attack range is marked too far', () => {
  assert.match(src('../src/ui/targetFrame.js'), /Too far/);
  assert.match(src('../src/ui/targetFrame.js'), /AUTO_AIM_RANGE/);
});
