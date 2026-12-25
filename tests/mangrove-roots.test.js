// Mangroves stand on wide prop roots: they grow only where the ground reaches them.
import test from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/world/world.js';

const on = (heightAt) => (x, z, r = 2) => World.prototype.rootsHold.call({ heightAt }, x, z, r);

test('roots hold on a level beach and at the edge of the water, however deep it is', () => {
  assert.ok(on(() => 1)(0, 0));
  assert.ok(on((x) => (x > 0.5 ? -1.6 : 0.8))(0, 0), 'the roots on the sea side stand in the water');
});

test('roots do not hold on the lip of a cliff, or against its foot', () => {
  assert.ok(!on((x) => (x > 1 ? 0.3 : 3.5))(0, 0), 'they would hang over the drop');
  assert.ok(!on((x) => (x > 1 ? 3.5 : 0.8))(0, 0), 'they would run into the wall');
});
