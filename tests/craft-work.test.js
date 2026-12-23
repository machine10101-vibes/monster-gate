import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ARROWS_PER_STEP, FLETCH_STEP_MS, WORK_HOLD_S, WORK_REFRESH_S, isWorkAnim, workAnim, workBase, workWhat } from '../src/systems/craftWork.js';
import { SKILL_POSES, sampleCycle, skillPose } from '../src/entities/skillPoses.js';
import { applyAct, cleanAct } from '../src/net/hunterAct.js';
import { GEAR } from '../src/data/catalog.js';
import { isFletchedBow } from '../src/data/bowyer.js';
import { METALS } from '../src/data/metals.js';
import { headIdFor } from '../src/data/fletching.js';
import { xpForLevel } from '../src/data/gathering.js';
import { Progress } from '../src/systems/progress.js';
import { goodsVoxels, hasGoodsModel } from '../src/world/gatherModels.js';

const src = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');

test('work casts name what is worked, within the act\'s 24 characters', () => {
  assert.equal(workAnim('carve', 'oak'), 'carve-oak');
  assert.equal(workAnim('fletch', 'copper'), 'fletch-copper');
  assert.equal(workBase('string-budgeshortbow'), 'string');
  assert.equal(workWhat('string-budgeshortbow'), 'budgeshortbow');
  assert.equal(workAnim('carve', 'x'.repeat(18)), 'carve', 'too long: the bare pose');
  assert.ok(isWorkAnim('fletch') && !isWorkAnim('disenchant3') && !isWorkAnim('heal'));
  // Every bow a hunter can string fits in the name, so every screen holds the same bow.
  for (const g of GEAR.filter((g) => isFletchedBow(g) && !g.found)) {
    const name = workAnim('string', g.id);
    assert.equal(workWhat(name), g.id, g.id);
    assert.equal(cleanAct({ s: 'idle', t: 0, d: 0, ca: name, ct: WORK_HOLD_S, cd: WORK_HOLD_S }).ca, name);
  }
});

test('the work poses loop and are found through the worked name', () => {
  for (const base of ['carve', 'fletch', 'string']) {
    const pose = SKILL_POSES[base];
    assert.ok(pose.cycle > 0.5 && pose.cycle < 2, base);
    assert.deepEqual(pose.keys[0][1], pose.keys.at(-1)[1], `${base} loops back to where it began`);
    assert.equal(skillPose(`${base}-oak`, null), pose);
  }
  // Only looping poses take a dash; other casts keep their exact names.
  assert.equal(skillPose('heal-oak', null), null);
});

test('a work pose eases in, holds while topped up and eases out when let go', () => {
  const pose = SKILL_POSES.carve;
  assert.equal(sampleCycle(pose, 0, WORK_HOLD_S).w, 0);
  assert.equal(sampleCycle(pose, 3, WORK_HOLD_S).w, 1);
  assert.ok(sampleCycle(pose, 3, 0.15).w < 1);
  assert.equal(sampleCycle(pose, 3, 0).w, 0);
  assert.ok(Math.abs(sampleCycle(pose, pose.cycle * 2.25, 4).u - 0.25) < 1e-9);
  // Topped up well before the 5 s the act carries runs out.
  assert.ok(WORK_HOLD_S <= 5 && WORK_REFRESH_S < WORK_HOLD_S - 1);
});

test('other screens keep the work up while it runs and let it go when it stops', () => {
  const p = { state: 'idle', stateT: 0, castAnim: '', castT: 0, castDur: 0 };
  const act = (ca, ct) => ({ s: 'idle', t: 0, d: 0, c: 0, ...(ca ? { ca, ct, cd: WORK_HOLD_S } : {}) });
  applyAct(p, act('carve-oak', 4.4));
  assert.equal(p.castAnim, 'carve-oak');
  p.castT = 2; // their copy has run down
  applyAct(p, act('carve-oak', 4.5)); // the hunter topped it up
  assert.equal(p.castT, 4.5);
  applyAct(p, act('carve-oak', 4.3)); // small drift is left alone
  assert.equal(p.castT, 4.5);
  applyAct(p, act(null)); // the hunter stopped
  assert.ok(p.castT <= 0.3);
});

test('arrows are fletched in bundles of ten behind a bar', () => {
  const p = new Progress();
  p.loadRaw({ goods: { copper_arrowhead: 40, birch_shaft: 40, feather: 40 }, xp: { fletching: xpForLevel(5) }, crafted: {}, materials: {} });
  assert.equal(p.fletchArrows('copper', 'birch_shaft', ARROWS_PER_STEP), 10);
  assert.equal(p.good('copper_arrow'), 10);
  assert.equal(p.good('copper_arrowhead'), 30);
  assert.equal(p.good('birch_shaft'), 30);
  assert.equal(p.good('feather'), 30);
  assert.equal(p.fletchArrows('copper', 'birch_shaft', 1), 1);
  assert.equal(p.fletchArrows('copper', 'birch_shaft', true), 29, 'all that is left');
  assert.equal(p.fletchArrows('copper', 'birch_shaft', ARROWS_PER_STEP), 0);
  assert.ok(FLETCH_STEP_MS >= 1000);
});

test('carving, fletching and stringing run through the work bar', () => {
  assert.match(src('../src/ui/smithy.js'), /workQueue\('carve'/);
  const fl = src('../src/ui/fletching.js');
  assert.match(fl, /workQueue\('string'/);
  assert.match(fl, /workQueue\('fletch'/);
  const main = src('../src/main.js');
  assert.match(main, /workQueue\(base, what, opts/);
  assert.match(main, /onPlayerDeath[\s\S]{0,400}stopWork\(\)/);
});

test('every arrowhead is a socketed broadhead model in its metal', () => {
  for (const m of METALS) {
    const id = headIdFor(m.id);
    assert.ok(hasGoodsModel(id), id);
    const [M, scale] = goodsVoxels(id);
    assert.ok(M.sx * scale > 1 && M.sx * scale < 1.4, `${id} is ${(M.sx * scale).toFixed(2)} long`);
    const n = M.data.filter((v) => v !== 0).length;
    assert.ok(n > 200, `${id} has ${n} voxels`);
    // Each barb is one connected spur: no voxel off the blade touches the rest only at a corner.
    for (let x = 0; x < M.sx; x++)
      for (let y = 0; y < M.sy; y++)
        for (let z = 0; z < M.sz; z++) {
          if (!M.has(x, y, z)) continue;
          const face = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]].some(([a, b, c]) => M.has(x + a, y + b, z + c));
          assert.ok(face, `${id} voxel ${x},${y},${z} floats`);
        }
  }
});
