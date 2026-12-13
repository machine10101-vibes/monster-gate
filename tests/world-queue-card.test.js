import { test } from 'node:test';
import assert from 'node:assert/strict';
import { queueLine, worldModeLabel, STATUS } from '../src/net/worldView.js';

test('the join-queue card shows the place in line and the wait', () => {
  assert.equal(queueLine({ position: 3, etaMinutes: 2.4 }), '#3 in line · about 2 min');
  assert.equal(queueLine({ position: 1, etaMinutes: 0.4 }), '#1 in line · under a minute');
  assert.equal(queueLine({ position: 5, etaMinutes: null }), '#5 in line');
  assert.equal(queueLine({}), '');
});

test('a queued hunter is shown as in line, not offline', () => {
  assert.equal(STATUS.queued, 'queued');
  assert.equal(worldModeLabel(STATUS.queued), 'In line');
});
