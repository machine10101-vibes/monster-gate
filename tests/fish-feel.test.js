import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fishingStatus, nextCast, spotLine, staysOnSpot } from '../src/systems/fishFeel.js';

const gatherSrc = readFileSync(new URL('../src/systems/gather.js', import.meta.url), 'utf8');

const fish = {
  shrimp: { name: 'Shrimp', level: 1, tool: 'net', toolName: 'small net' },
  trout: { name: 'Trout', level: 3, tool: 'rod', toolName: 'fishing pole' },
  tuna: { name: 'Tuna', level: 35, tool: 'rod', toolName: 'fishing pole' },
  grouper: { name: 'Grouper', level: 24, tool: 'rod', toolName: 'large fishing reel' },
};

test('a spot offers only the fish this hunter can take', () => {
  const byId = (id) => fish[id];
  const rodOnly = (entry) => entry.tool === 'rod';
  assert.deepEqual(spotLine(['shrimp'], 1, byId, () => false), { ok: false, text: 'Ask Mira for a small net' });
  assert.deepEqual(spotLine(['trout'], 1, byId, rodOnly), { ok: false, text: 'Needs Fishing Lv 3' });
  assert.deepEqual(spotLine(['tuna', 'grouper'], 40, byId, (entry) => entry.toolName !== 'large fishing reel'), { ok: true, text: 'F · catch tuna' });
  assert.equal(spotLine(['grouper'], 30, byId, () => false).text, 'Needs a large fishing reel');
  assert.equal(spotLine(['tuna'], 30, () => ({ name: 'Tuna', level: 18, tool: 'rod', toolName: 'ocean fishing reel' }), () => false).text, 'Needs an ocean fishing reel');
});

test('the nameplate follows the cast, the wait, the twitch, and the haul', () => {
  assert.equal(fishingStatus({ kind: 'rod', phase: 'cast', name: 'Trout' }).what, 'Casting for trout');
  assert.match(fishingStatus({ kind: 'rod', phase: 'wait', name: 'Trout', waitQ: 0.2 }).note, /float sits/);
  assert.match(fishingStatus({ kind: 'rod', phase: 'wait', name: 'Trout', waitQ: 0.8 }).what, /twitch/);
  assert.match(fishingStatus({ kind: 'rod', phase: 'wait', name: 'Trout', slip: 'It slips the hook' }).note, /slips/);
  assert.equal(fishingStatus({ kind: 'rod', phase: 'bite', name: 'Trout' }).what, 'Hauling in a trout');
  assert.match(fishingStatus({ kind: 'net', phase: 'work', name: 'Shrimp', netU: 0.2, liftAt: 0.62 }).what, /Sweeping/);
  assert.match(fishingStatus({ kind: 'net', phase: 'work', name: 'Shrimp', netU: 0.7, liftAt: 0.62 }).what, /Lifting/);
  assert.match(fishingStatus({ kind: 'rod', phase: 'settle', site: 'ice', name: 'Pike' }).what, /hole/);
});

test('a catch keeps the hunter on a fishing spot until the swim is ready again', () => {
  assert.equal(staysOnSpot('rod'), true);
  assert.equal(staysOnSpot('net'), true);
  assert.equal(staysOnSpot('mine'), false);
  let state = { phase: 'settle', sawDown: false, settleT: 0 };
  state = nextCast(state, 0.5, true);
  assert.equal(state.phase, 'settle');
  state = nextCast(state, 0.2, false);
  assert.equal(state.sawDown, true);
  assert.equal(state.phase, 'settle');
  state = nextCast(state, 0.2, true);
  assert.equal(state.phase, 'cast');
  const stuck = nextCast({ phase: 'settle', sawDown: false, settleT: 2.4 }, 0.2, true);
  assert.equal(stuck.phase, 'cast');
  assert.match(gatherSrc, /if \(!sp\.ready\) \{\s*if \(staysOnSpot\(s\.kind\)\) this\.settleSpot\(s\);\s*else this\.cancel\(\);/);
  assert.match(gatherSrc, /if \(staysOnSpot\(s\.kind\)\) this\.settleSpot\(s\);\s*else this\.cancel\(\);/);
});
