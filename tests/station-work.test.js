import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { BLOW_AT, STATION_ANIMS, STRIKE_AT, stationPhase, tickStation } from '../src/systems/stationFx.js';
import { captureAct, cleanAct } from '../src/net/hunterAct.js';
import { FORGED_TOOLS } from '../src/entities/forgedTools.js';

const src = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');

test('work at the anvil and the forge reaches other hunters on World 1 as a gather pose', () => {
  for (const name of STATION_ANIMS) {
    const act = captureAct({ state: 'gather', stateT: 3, stateDur: 1e9, gatherReady: true, heldKind: 'smithhammer', gAnim: { name, u: 0.3 } });
    const clean = cleanAct(JSON.parse(JSON.stringify(act)));
    assert.deepEqual(clean.g, [name, 0.3, 0]);
    assert.equal(clean.hk, 'smithhammer');
  }
});

test('each hammer stroke strikes once, with sparks at the anvil, on every screen', () => {
  const bursts = [];
  const actor = {
    state: 'gather', gatherReady: true, gAnim: { name: 'smith', u: 0 },
    pos: { x: 0, y: 0, z: 0 }, facing: { x: 0, z: 1 },
    game: { fx: { burst: (...a) => bursts.push(a) }, audio: { tone() {}, noise() {} } },
  };
  for (let i = 0; i < 200; i++) tickStation(actor, 0.033);
  const strokes = Math.floor((200 * 0.033) / 0.66);
  assert.ok(Math.abs(bursts.length - strokes) <= 1, `${bursts.length} strikes in ${strokes} strokes`);
  assert.ok(bursts.every((b) => b[2] > 0.8), 'in front of the hunter, at the anvil');
  actor.state = 'idle';
  tickStation(actor, 0.033);
  assert.equal(actor.stationPhase, null);
  assert.ok(STRIKE_AT > 0.4 && STRIKE_AT < 0.7 && BLOW_AT > 0 && BLOW_AT < 1);
  assert.ok(stationPhase('smith', 0.66 * 2.5) > 0.49 && stationPhase('smith', 0.66 * 2.5) < 0.51);
});

test('smithing and smelting run on the hunter, not in the menu, so closing the menu leaves them going', () => {
  const main = src('../src/main.js');
  assert.match(main, /runStationJob\(\{ kind, spot, label, count, durationMs/);
  assert.match(main, /container: this\.actionHost\(\),\s*label,\s*count,/, 'the bar sits on the screen');
  assert.match(main, /p\.setHeld\(kind === 'smith' \? 'smithhammer' : null\)/);
  assert.match(main, /tickStationPose\(\) \{[\s\S]*> 5\.2;[\s\S]*this\.cancelStationJob\(\)/, 'walking off stops it');
  for (const file of ['../src/ui/forge.js', '../src/ui/smithy.js']) {
    const ui = src(file);
    assert.match(ui, /game\.runStationJob\(\{\s*kind: '(smith|smelt)'/);
    const mount = ui.slice(ui.indexOf('export function mount'), ui.indexOf('function pingSmith') > 0 ? ui.indexOf('function pingSmith') : undefined);
    assert.doesNotMatch(mount, /startSmithingQueue|cancelQueue\?\.\(\)|activeCancel\?\.\(\)/, `${file}: closing the menu cancels nothing`);
  }
  const player = src('../src/entities/player.js');
  assert.match(player, /tickStation\(this, dt\);/);
  assert.match(player, /if \(a\.name === 'smith'\) \{/);
  assert.match(player, /\} else if \(a\.name === 'smelt'\) \{/);
  assert.ok(FORGED_TOOLS.smithhammer, 'the hammer in the hand is sculpted');
});

test('one job at a time: hand crafting, station work and burial refuse each other', () => {
  const main = src('../src/main.js');
  const wq = main.slice(main.indexOf('  workQueue(base, what, opts) {'), main.indexOf('const anim = this.startWork(base, what);'));
  assert.match(wq, /if \(this\.stationJob \|\| this\.buryCancel\)[\s\S]*return null;/);
  const job = main.slice(main.indexOf('  runStationJob({'), main.indexOf('p.beginGather(kind'));
  assert.match(job, /if \(this\.work\) \{[\s\S]*return false;/);
  const bury = main.slice(main.indexOf('  buryBones(count = 1'), main.indexOf('You need dry ground'));
  assert.match(bury, /this\.stationJob \|\| this\.work \|\|/);
});
