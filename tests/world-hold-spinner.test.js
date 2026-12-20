import assert from 'node:assert/strict';
import { test } from 'node:test';
import { holdSpins, worldHoldState } from '../src/net/worldHold.js';

test('the No hunter slots card does not spin: nothing is retrying behind it', () => {
  const state = worldHoldState({ started: true, status: 'error', code: 'slot_limit', message: 'All your character slots are full.' });
  assert.equal(state.kind, 'slots');
  assert.equal(state.retry, false);
  assert.equal(holdSpins(state), false);
});

test('a World 1 down card does not spin; joining, reconnecting and the full queue do', () => {
  assert.equal(holdSpins(worldHoldState({ started: true, status: 'error', message: 'boom' })), false);
  assert.equal(holdSpins(worldHoldState({ started: true, status: 'connecting' })), true);
  assert.equal(holdSpins(worldHoldState({ started: true, status: 'reconnecting', everOnline: true })), true);
  assert.equal(holdSpins(worldHoldState({ started: true, status: 'error', code: 'zone_full' })), true);
  assert.equal(holdSpins(worldHoldState({ started: true, status: 'online' })), false);
});
