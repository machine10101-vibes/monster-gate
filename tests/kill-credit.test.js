import assert from 'node:assert/strict';
import test from 'node:test';
import { killCreditsHunter } from '../src/systems/killCredit.js';

test('a shared kill counts for the striker and their party, and for nobody who is down', () => {
  const party = ['ann', 'bea'];
  assert.equal(killCreditsHunter({ selfId: 'ann', partyMemberIds: party, attackerId: 'ann', serverKill: true }), true);
  assert.equal(killCreditsHunter({ selfId: 'bea', partyMemberIds: party, attackerId: 'ann', serverKill: true }), true);
  assert.equal(killCreditsHunter({ selfId: 'cal', partyMemberIds: party, attackerId: 'ann', serverKill: true }), false);
  assert.equal(killCreditsHunter({ selfId: 'ann', partyMemberIds: party, attackerId: 'ann', serverKill: true, dead: true }), false);
  assert.equal(killCreditsHunter({ selfId: 'ann', serverKill: false }), true);
  assert.equal(killCreditsHunter({ selfId: 'ann', serverKill: false, dead: true }), false);
});
