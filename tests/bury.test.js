import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { BURY_AT, BURY_SECONDS, buryStage } from '../src/systems/buryFx.js';
import { captureAct, cleanAct } from '../src/net/hunterAct.js';
import { SMITHING_UNIT_MS } from '../src/ui/smithingQueue.js';

const src = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');

test('one bone is one turn of the burial pose, as long as one bar of the burial queue', () => {
  assert.equal(BURY_SECONDS * 1000, SMITHING_UNIT_MS);
  const moments = [...BURY_AT.scoops, BURY_AT.lay, ...BURY_AT.sweeps, ...BURY_AT.pats, BURY_AT.spirit];
  for (let i = 1; i < moments.length; i++) assert.ok(moments[i] > moments[i - 1], 'the moments come in order');
  assert.ok(moments.every((u) => u > 0 && u < 1));
});

test('the grave is dug, the bone laid in, then covered and patted down', () => {
  assert.equal(buryStage(0).dig, 0);
  assert.equal(buryStage(0.5).dig, 1);
  assert.equal(buryStage(0.3).bone, false);
  assert.equal(buryStage(BURY_AT.lay).bone, true);
  assert.equal(buryStage(0.95).bone, false, 'covered over by the end');
  assert.equal(buryStage(0.5).cover, 0);
  assert.equal(buryStage(0.9).cover, 1);
  assert.ok(buryStage(0.99).pat > 0.8);
});

test('the burial reaches other hunters on World 1 like any other gather stroke', () => {
  const p = { state: 'gather', stateT: 1, stateDur: 1e9, gatherReady: true, gAnim: { name: 'bury', u: 0.42 } };
  const act = captureAct(p);
  assert.deepEqual(act.g, ['bury', 0.42, 0]);
  const clean = cleanAct(JSON.parse(JSON.stringify(act)));
  assert.equal(clean.s, 'gather');
  assert.deepEqual(clean.g, ['bury', 0.42, 0]);
});

test('the hunter kneels for the burial, every screen draws it, and moving or a hit stops it', () => {
  const main = src('../src/main.js');
  const bury = main.slice(main.indexOf('  buryBones(count = 1'), main.indexOf('  /** Stops a bone burial'));
  assert.match(bury, /p\.beginGather\('bury'/);
  assert.match(bury, /tickBuryPose\(\) \{[\s\S]*this\.cancelBury\(\)/, 'leaving the kneel stops the queue');
  assert.match(main, /this\.tickBuryPose\(\);\s*this\.tickStationPose\(\);\s*tickBuryGraves\(dt\);/);
  const player = src('../src/entities/player.js');
  assert.match(player, /presentBody\(dt\) \{\s*this\.tickStow\(dt\);\s*tickBury\(this, dt\);/, 'drawn for the hunter and for other hunters alike');
  assert.match(player, /if \(a\.name === 'bury'\) \{/);
  assert.match(src('../src/systems/gather.js'), /pose === 'bury'[^\n]*this\.game\.cancelPoseJob/);
  assert.match(src('../src/entities/remote.js'), /dropBury\(this\.body\)/);
});
