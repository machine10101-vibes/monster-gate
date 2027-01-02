import assert from 'node:assert/strict';
import test from 'node:test';
import { BOSS_SPECIALS, inMark } from '../src/data/bossSpecials.js';
import { BOSS_TIPS } from '../src/data/bossTips.js';
import { GREAT_BOSSES } from '../src/data/greatBosses.js';
import { FINDER_INSTANCES } from '../src/data/groupFinder.js';

/** What World 1's boss (at the middle, facing z+) does to a hunter eight metres ahead who does as the guide says: where they stand, by the second. */
const at = (deg, r, z = 0) => [Math.sin((deg * Math.PI) / 180) * r, z + Math.cos((deg * Math.PI) / 180) * r];
const AIM = 8;
const WALKS = {
  giantrat: (t) => (t < 0.4 ? [3.4, AIM] : [0, AIM]),
  giantbudgedragon: () => at(90, 9.6, AIM),
  darksycledragon: (t) => (t < 0.4 ? [0, AIM] : at(90, 4.5, AIM)),
  volcanum: (t) => (t < 0.2 ? at(30, 3.3, AIM) : [0, AIM]),
  yetiking: () => at(75, 6),
  grandiose: (t) => (t < 1 ? at(60, 5) : [0, 8]),
  sobekar: () => [4, AIM],
  pirateking: () => at(90, 3.7 * 2 + 1.7 + 1.2, AIM),
  darkprince: () => at(36, 7),
  holyjuggernaut: () => at(45, 6, AIM),
  shadowking: (t) => (t < 0.3 ? at(22.5, 8) : at(0, 8)),
  blackrockking: () => [3, AIM],
  cyclopsking: () => [0, -5],
  magmalord: (t) => (t < 0.4 ? [0, 3] : [0, 6]),
  pittyrant: () => at(45, 6.5, AIM),
  greatsphinx: (t) => (t < 0.4 ? at(22.5 + 22.5, 8) : at(0, 8)),
  morrowgaunt: () => [2.8, AIM],
  velthra: () => [0, -3],
  bellwarden: () => [0, 2.2],
  skyrend: () => at(90, 6),
  quagmaw: (t) => (t < 0.7 ? [0, 8] : at(36, 8)),
  grimthresh: () => [0, 2.8],
  sunwyrm: () => at(15, 9),
  undyinglord: (t) => (t < 0.9 ? [0, AIM] : at(90, 7, AIM)),
  strongman: () => at(90, 4),
  dapplegrin: (t) => (t < 0.2 ? at(45, 8) : at(0, 8)),
  pennyseer: (t) => (t < 0.4 ? [0, AIM] : [0, 3.6]),
  farrows: () => at(0, 5.6, AIM),
  ringmaster: (t) => (t < 0.5 ? at(30, 4) : at(30, 8)),
  foldedknight: (t) => (t < 0.6 ? [0, -3] : [0, 3]),
  inkblot: (t) => (t < 1 ? [0, AIM] : at(90, 4.6, AIM)),
  paperqueen: () => [4, AIM],
  cranewyrm: () => [4.6, AIM],
  vaelith: () => [0, -4.4],
  oruyen: (t) => (t < 0.2 ? [0, AIM + 3.8] : [0, AIM + 5.4]),
  karthoum: () => at(36, 8),
  unfinished: (t) => (t < 1.4 ? [0, AIM] : [0, AIM + 7]),
};

test('every boss of an instance has something said about it', () => {
  for (const { id, boss } of FINDER_INSTANCES) {
    const [title, line] = BOSS_TIPS[boss] || [];
    assert.ok(line?.length > 20, `${id}: ${boss}`);
    assert.ok(title || BOSS_SPECIALS[boss]?.title, `${boss} names its attack`);
  }
});

test('a hunter who does as the guide says is hit by none of it; one who stays put is', () => {
  for (const [type, sp] of Object.entries(BOSS_SPECIALS)) {
    const marks = sp.marks({ x: 0, z: 0, yaw: 0, ax: 0, az: AIM });
    if (type === 'varkarn') {
      // The first has come down before the last: there is always one behind which it is safe.
      assert.ok(marks.at(-1).at > marks[0].at && !marks.slice(1).some((k) => inMark(k, 0, AIM)));
      continue;
    }
    assert.ok(WALKS[type], `${type} has a walk`);
    for (const k of marks) assert.equal(inMark(k, ...WALKS[type](k.at)), false, `${type}: the mark at ${k.at} s`);
    // Hers cross nearer to her than that; his shot and its water leave gaps, so standing still may be luck.
    if (!['pirateking', 'bellwarden'].includes(type)) assert.ok(marks.some((k) => inMark(k, 0, type === 'velthra' ? 5.5 : AIM)), `${type} would have hit them`);
  }
  // The two lords who keep theirs elsewhere: right up against them the ring passes, and five lines leave their backs free.
  assert.ok(GREAT_BOSSES.sunlessduke.skills.eclipse.r0 > 4 && GREAT_BOSSES.ysmera.skills.broodburst.r0 > 4);
  assert.deepEqual([GREAT_BOSSES.sunlessduke.skills.lastsunset, GREAT_BOSSES.ysmera.skills.loomsong].map((s) => [s.shape, s.arms, s.rage]), [['fan', 5, true], ['fan', 5, true]]);
});
