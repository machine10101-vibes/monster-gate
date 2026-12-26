import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { VOXEL_GLOW } from '../src/engine/voxel.js';
import { ARROW_IDS, HEAD_IDS, headIdFor } from '../src/data/fletching.js';
import { SHAFT_IDS } from '../src/data/gathering.js';
import { METALS } from '../src/data/metals.js';
import { COCK_FEATHER, buildArrowMesh } from '../src/systems/arrowMesh.js';
import { goodsMesh, goodsVoxels } from '../src/world/gatherModels.js';
import { isArrowPart } from '../src/world/arrowPartModels.js';

const src = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
const PARTS = ['feather', ...SHAFT_IDS, ...HEAD_IDS, ...ARROW_IDS];

/** The filled box of a model, how many voxels it has, and how many of them hang together with the first. */
function survey(M) {
  const lo = [M.sx, M.sy, M.sz];
  const hi = [-1, -1, -1];
  let n = 0;
  let first = -1;
  for (let i = 0; i < M.data.length; i++) {
    if (!M.data[i]) continue;
    if (first < 0) first = i;
    n++;
    [i % M.sx, Math.floor(i / M.sx) % M.sy, Math.floor(i / (M.sx * M.sy))].forEach((v, k) => {
      lo[k] = Math.min(lo[k], v);
      hi[k] = Math.max(hi[k], v);
    });
  }
  const seen = new Uint8Array(M.data.length);
  const todo = [first];
  seen[first] = 1;
  let joined = 0;
  while (todo.length) {
    const i = todo.pop();
    joined++;
    const x = i % M.sx;
    const y = Math.floor(i / M.sx) % M.sy;
    const z = Math.floor(i / (M.sx * M.sy));
    for (const [a, b, c] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) {
      if (!M.has(x + a, y + b, z + c)) continue;
      const j = M.idx(x + a, y + b, z + c);
      if (seen[j]) continue;
      seen[j] = 1;
      todo.push(j);
    }
  }
  return { lo, hi, n, joined, span: hi.map((v, k) => v - lo[k] + 1) };
}

const tones = (id) => {
  const [M] = goodsVoxels(id);
  return new Set([...M.data].filter(Boolean).map((v) => v & 0xffffff));
};

test('every feather, shaft, arrowhead and arrow is a finely sculpted model in one piece, whole inside its grid', () => {
  for (const id of PARTS) {
    assert.ok(isArrowPart(id), id);
    const [M, size] = goodsVoxels(id);
    const s = survey(M);
    assert.ok(s.span[0] >= 88, `${id} is ${s.span[0]} voxels long`);
    assert.ok(s.span[0] * size > 0.8 && s.span[0] * size < 1.8, `${id} keeps its size in the world`);
    assert.equal(s.joined, s.n, `${id} has loose voxels`);
    [M.sx, M.sy, M.sz].forEach((max, k) => assert.ok(s.lo[k] > 0 && s.hi[k] < max - 1, `${id} is cut off at its grid`));
    assert.ok(tones(id).size >= 12, `${id} is shaded`);
  }
});

test('the feather has a full vane on both sides of its quill', () => {
  // It once drew only the quill's foot and one voxel of the tip: its vane was laid out with no height.
  const [M] = goodsVoxels('feather');
  const at = (x) => {
    let lo = M.sy;
    let hi = -1;
    for (let y = 0; y < M.sy; y++) for (let z = 0; z < M.sz; z++) if (M.has(x, y, z)) { lo = Math.min(lo, y); hi = Math.max(hi, y); }
    return hi - lo + 1;
  };
  assert.ok(at(10) <= 6, 'a bare quill at the foot');
  for (const x of [60, 75, 90]) assert.ok(at(x) >= 22, `the vane is ${at(x)} wide at ${x}`);
});

test('each wood and each metal can be told apart', () => {
  const key = (id) => [...tones(id)].sort((a, b) => a - b).join();
  assert.equal(new Set(SHAFT_IDS.map(key)).size, SHAFT_IDS.length);
  assert.equal(new Set(HEAD_IDS.map(key)).size, METALS.length);
  const lit = (id) => goodsVoxels(id)[0].data.some((v) => v & VOXEL_GLOW);
  for (const m of METALS) assert.equal(lit(headIdFor(m.id)), m.id === 'rune' || m.id === 'dragonite', `${m.id} glow`);
});

test('the parts stay cheap to draw', () => {
  for (const id of PARTS) {
    let tris = 0;
    goodsMesh(id, null).traverse((o) => { if (o.isMesh) tris += o.geometry.index.count / 3; });
    // A finished arrow is drawn at the grain of the other weapons, one to a stack or a prize; the loose parts are not.
    assert.ok(tris < (ARROW_IDS.includes(id) ? 24000 : 10000), `${id} has ${tris} triangles`);
  }
});

test('menus, ground stacks and flying prizes draw a good through the same mesh', () => {
  assert.match(src('../src/ui/catalog.js'), /spec\.kind === 'good'\) \{\s*tilt\.add\(goodsMesh\(spec\.id,/);
  assert.match(src('../src/world/groundItemModel.js'), /model = goodsMesh\(id, mat\)/);
  assert.match(src('../src/systems/gather.js'), /goodsMesh\(id, this\.mat\)/);
});

test('the arrow on the string, in flight and in the fletcher\'s hand is one shared shape per look', () => {
  const a = buildArrowMesh({ fletch: COCK_FEATHER }).children[0];
  const b = buildArrowMesh({ fletch: COCK_FEATHER }).children[0];
  const c = buildArrowMesh({ fletch: 0x4aa83a }).children[0];
  assert.equal(a.geometry, b.geometry);
  assert.notEqual(a.geometry, c.geometry);
  assert.ok(a.userData.sharedGeo, 'marked, so a spent shot does not free what the next one draws');
  assert.match(src('../src/main.js'), /killProjectile[\s\S]{0,400}if \(o\.isMesh && !o\.userData\.sharedGeo\)/);
  assert.match(src('../src/entities/player.js'), /buildArrowMesh\(\{ fletch: COCK_FEATHER \}, nockMat\)/);
  const work = src('../src/systems/craftWork.js');
  assert.match(work, /goodsMesh\('feather'/);
  assert.match(work, /_shaft`;\s*const shaft = goodsMesh\(id/);
});

test('a stack taken off the ground frees its model without a fault', () => {
  // A stack is a group (the item's own model), so it has no geometry of its own to free.
  assert.match(src('../src/main.js'), /k\.kind === 'lootbag' \|\| k\.kind === 'stack'\) k\.holder\.traverse/);
});
