import test from 'node:test';
import assert from 'node:assert/strict';
import { goodsVoxels } from '../src/world/gatherModels.js';
import { METALS } from '../src/data/metals.js';

const solid = (M) => {
  const cells = [];
  for (let z = 0; z < M.sz; z++) for (let y = 0; y < M.sy; y++) for (let x = 0; x < M.sx; x++) {
    const v = M.data[x + M.sx * (y + M.sy * z)];
    if (v) cells.push({ x, y, z, v });
  }
  return cells;
};

test('every metal bar is a tapered ingot about a metre long, with its stamp sunk in the top', () => {
  for (const m of METALS) {
    const [M, size] = goodsVoxels(m.barId);
    const cells = solid(M);
    const xs = cells.map((c) => c.x);
    const len = (Math.max(...xs) - Math.min(...xs) + 1) * size;
    assert.ok(len > 0.9 && len < 1.1, `${m.id} length ${len}`);
    const top = Math.max(...cells.map((c) => c.y));
    const width = (y) => { const zs = cells.filter((c) => c.y === y).map((c) => c.z); return Math.max(...zs) - Math.min(...zs); };
    const span = (y) => { const r = cells.filter((c) => c.y === y).map((c) => c.x); return Math.max(...r) - Math.min(...r); };
    assert.ok(width(top) < width(1) && span(top) < span(1), `${m.id} narrows toward the top`);
    // The stamp: a hollow in the middle of the top face (a 10 x 4 patch round the centre), while the top runs on round it.
    const mid = Math.round((Math.max(...xs) + Math.min(...xs) + 1) / 2);
    const zs = cells.map((c) => c.z);
    const midZ = Math.round((Math.max(...zs) + Math.min(...zs) + 1) / 2);
    const at = (x, z) => !!M.data[x + M.sx * (top + M.sy * z)];
    const holes = [];
    for (let x = mid - 5; x < mid + 5; x++) for (let z = midZ - 2; z < midZ + 2; z++) if (!at(x, z)) holes.push([x, z]);
    assert.ok(at(mid - 8, midZ) && at(mid + 8, midZ), `${m.id} top face round the stamp`);
    assert.ok(holes.length > 0, `${m.id} has a stamp`);
  }
});
