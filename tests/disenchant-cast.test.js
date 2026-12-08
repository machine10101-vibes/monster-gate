import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DISENCHANT_MS, DISENCHANT_POSE_S, disenchantRange, disenchantXp, gearLevel } from '../src/data/disenchant.js';
import { essenceGrade } from '../src/data/enchanting.js';
import { GEAR } from '../src/data/catalog.js';
import { disenchantAnim, disenchantGradeOf, tickDisenchantFx, disenchantBurst } from '../src/systems/disenchantFx.js';
import { skillPose } from '../src/entities/skillPoses.js';
import { cleanHunterFx, FX_KINDS } from '../src/net/hunterFx.js';
import { cleanAct } from '../src/net/hunterAct.js';

const src = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');

test('every essence grade has a kneeling pose, named so other screens know the grade', () => {
  for (let g = 1; g <= 5; g++) {
    const name = disenchantAnim(g);
    assert.equal(disenchantGradeOf(name), g);
    const pose = skillPose(name, null);
    assert.ok(pose && pose.keys.length >= 4, name);
    assert.ok(pose.keys.some(([, k]) => k.crouch >= 0.3), 'kneels');
  }
  assert.equal(disenchantGradeOf('heal'), 0);
  // The pose runs on past the bar, so the hands open as the piece breaks.
  assert.ok(DISENCHANT_POSE_S * 1000 > DISENCHANT_MS);
});

test('the pose goes to other screens with the hunter\'s act, within its limits', () => {
  const a = cleanAct({ s: 'idle', t: 0, d: 0, ca: disenchantAnim(4), ct: DISENCHANT_POSE_S, cd: DISENCHANT_POSE_S });
  assert.equal(a.ca, 'disenchant4');
  assert.equal(a.cd, DISENCHANT_POSE_S, 'not clipped by the act check');
});

test('the burst is a hunter flourish World 1 passes on, with its grade checked', () => {
  assert.ok(FX_KINDS.includes('disen'));
  assert.deepEqual(cleanHunterFx({ k: 'disen', a: 3 }), { k: 'disen', a: 3 });
  assert.equal(cleanHunterFx({ k: 'disen', a: 0 }), null);
  assert.equal(cleanHunterFx({ k: 'disen', a: 6 }), null);
  assert.equal(cleanHunterFx({ k: 'disen', a: '2' }), null);
});

test('motes are drawn only while a disenchant cast runs, and the burst draws in the grade colour', () => {
  const calls = [];
  const vfx = new Proxy({}, { get: (_, k) => (...a) => calls.push([k, a]) });
  const p = { pos: { x: 1, y: 0, z: 2 }, yaw: 0, castAnim: 'heal', castT: 1, castDur: 2 };
  tickDisenchantFx({ vfx, time: 0 }, p, 0.5);
  assert.equal(calls.length, 0);
  p.castAnim = disenchantAnim(2);
  tickDisenchantFx({ vfx, time: 0 }, p, 0.5);
  assert.ok(calls.some(([k]) => k === 'spark'), 'motes');
  calls.length = 0;
  assert.ok(disenchantBurst({ vfx }, p, 5));
  const sparks = calls.find(([k]) => k === 'sparks');
  assert.ok(sparks[1][3].includes(0xfff0a0), 'Celestial gold');
});

test('higher-level gear gives a higher grade of essence and more Enchanting XP', () => {
  const lv = (g) => gearLevel(g);
  const low = GEAR.find((g) => lv(g) < 20 && !g.starter);
  const high = GEAR.filter((g) => lv(g) >= 80).sort((a, b) => lv(b) - lv(a))[0];
  assert.ok(low && high);
  assert.ok(essenceGrade(lv(high)).grade > essenceGrade(lv(low)).grade);
  assert.equal(disenchantRange(lv(high))[0].id, 'essence_celestial');
  assert.ok(disenchantXp(lv(high)) > disenchantXp(lv(low)));
});

test('gear in the bag has a Disenchant choice that asks first and runs the timed cast', () => {
  const bag = src('../src/ui/bag.js');
  assert.match(bag, /label: 'Disenchant'/);
  assert.match(bag, /confirm: `Destroy \$\{g\.name\}`/);
  assert.match(bag, /game\.disenchantPiece\(g\.id\)/);
  const main = src('../src/main.js');
  assert.match(main, /startSmithingQueue\(\{\s*container: this\.actionHost\(\),\s*label: `Disenchanting \$\{gear\.name\}`/);
  assert.match(main, /sendHunterFx\?\.\(\{ k: 'disen', a: run\.grade \}\)/);
  assert.match(src('../src/entities/remote.js'), /tickDisenchantFx\(b\.game, b, dt\)/);
});
