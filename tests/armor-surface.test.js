import test from 'node:test';
import assert from 'node:assert/strict';
import { VOXEL_GLOW, VoxelModel } from '../src/engine/voxel.js';
import { F, PaintStack, finishOf, meshSculpt, withFinish } from '../src/entities/armorSurface.js';
import { cropped, recut } from '../src/entities/armorRecut.js';
import { madeOf, sculptFinish } from '../src/entities/armorFinish.js';
import { buildHumanoid, meshArmor } from '../src/entities/humanoid.js';
import { buildSuited } from '../src/entities/grand/suitRig.js';
import { GEAR, SETS } from '../src/data/catalog.js';

const boxed = (n, c) => {
  const M = new VoxelModel(n + 2, n + 2, n + 2);
  M.box(1, 1, 1, n + 1, n + 1, n + 1, c);
  return M;
};
const count = (M) => M.data.reduce((n, v) => n + (v ? 1 : 0), 0);
const solidOf = (g) => g.children.find((o) => !o.material.isMeshBasicMaterial);

test('a colour keeps its looks when it is told what it is made of', () => {
  for (const f of Object.values(F)) {
    const v = withFinish(0x8a5c3e, f);
    assert.equal(finishOf(v), f);
    assert.equal(v & 0xffffff, 0x8a5c3e);
    assert.equal(withFinish(v, F.PLAIN) & 0xffffff, 0x8a5c3e);
  }
  assert.ok(withFinish(0xffcc00 | VOXEL_GLOW, F.GEM) & VOXEL_GLOW, 'and it still glows');
});

test('a sculpt cut again is the same shape, finer, and keeps its colours and its light', () => {
  const M = boxed(6, 0x446688);
  M.set(4, 4, 6, 0xffaa22, true);
  // A line one voxel thick, running slantwise: the first thing that a coarser vote would break.
  for (let i = 0; i < 6; i++) M.set(1 + i, 1 + i, 7, 0xcc2222);
  const R = recut(M, 3);
  assert.deepEqual([R.sx, R.sy, R.sz], [M.sx * 3, M.sy * 3, M.sz * 3]);
  assert.ok(Math.abs(count(R) / 27 / count(M) - 1) < 0.12, 'as big as it was');
  const seen = new Set(R.data);
  for (const v of M.data) assert.ok(seen.has(v), 'every colour is still there');
  // Red all the way along, with no gap; only its ends are rounded off.
  for (let i = 4; i < 17; i++) {
    let red = false;
    for (let z = 0; z < R.sz; z++) for (let d = -2; d <= 2; d++) if ((R.data[i + 3 + d + R.sx * (i + 3 + R.sy * z)] & 0xffffff) === 0xcc2222) red = true;
    assert.ok(red, `the line goes through ${i}`);
  }
});

test('the empty room round a sculpt is left out, and it stays where it was', () => {
  const M = new VoxelModel(40, 40, 40);
  M.box(20, 11, 7, 24, 19, 10, 0x777777);
  const c = cropped(M);
  assert.ok(c.M.sx < 8 && c.M.sy < 12 && c.M.sz < 7);
  assert.equal(count(c.M), count(M));
  assert.ok(c.M.data[20 - c.x + c.M.sx * (11 - c.y + c.M.sy * (7 - c.z))]);
  const r = { M, ox: 20, oy: 11, oz: 7, size: 0.01 };
  const box = solidOf(meshArmor(r, { made: madeOf('iron') })).geometry.boundingBox;
  assert.ok(Math.abs(box.min.x) < 0.006 && Math.abs(box.min.y) < 0.006 && Math.abs(box.min.z) < 0.006, 'its corner is still at the joint');
  assert.ok(Math.abs(box.max.x - 0.04) < 0.006 && Math.abs(box.max.y - 0.08) < 0.006);
});

test('a flat side is one face, its corners are rounded, and each of its corners knows its place in the painting', () => {
  const M = boxed(20, 0x808890);
  const g = solidOf(meshSculpt({ M, ox: 0, oy: 0, oz: 0 }, { size: 1 })).geometry;
  const faces = g.attributes.position.count / 4;
  assert.ok(faces < 6 * 20 * 20 * 0.6, `${faces} faces`);
  assert.equal(g.userData.of.length, faces);
  for (const i of g.userData.of) assert.ok(M.data[i], 'a face is one of the sculpt');
  const src = g.attributes.src;
  for (let i = 0; i < src.count; i++) for (const k of ['getX', 'getY', 'getZ']) assert.ok(src[k](i) >= 32 && src[k](i) <= 22.5 * 64);
});

test('the picture of a piece is let go with the last hunter who wears it', () => {
  const stack = new PaintStack();
  const M = boxed(3, 0x336699);
  stack.add(M);
  stack.close();
  let gone = 0;
  stack.texture.addEventListener('dispose', () => gone++);
  const [a, b] = [solidOf(meshSculpt({ M, ox: 0, oy: 0, oz: 0 }, { size: 1, kept: true })).geometry, solidOf(meshSculpt({ M, ox: 0, oy: 0, oz: 0 }, { size: 1, kept: true })).geometry];
  stack.hold(a);
  stack.hold(b);
  a.dispose();
  a.dispose();
  assert.equal(gone, 0, 'one of them still wears it');
  b.dispose();
  assert.equal(gone, 1);
});

test('what a thing is made of follows whose it is: fur, scale and stone are not steel', () => {
  assert.equal(madeOf('tigerleather').body, F.FUR);
  assert.equal(madeOf('gargoyleset').body, F.STONE);
  assert.equal(madeOf('steel').body, F.PLATE);
  assert.equal(madeOf('steel', 'shield').body, F.PLATE);
  assert.equal(madeOf('wolfcape').body, F.FUR);
  assert.equal(madeOf('meadowrobes').body, F.CLOTH);
  for (const s of SETS) assert.ok(madeOf(s.id)?.body, s.id);
  for (const g of GEAR) if (['cape', 'neck', 'ring', 'quiver'].includes(g.slot)) assert.ok(madeOf(g.id)?.body, g.id);
  // What a painter marked himself stays.
  const M = boxed(2, 0xd8b040);
  M.data[M.idx(1, 1, 1)] = withFinish(0x404040, F.WOOD);
  const T = sculptFinish(M, madeOf('steel'));
  assert.equal(finishOf(T.data[M.idx(1, 1, 1)]), F.WOOD);
  assert.equal(finishOf(M.data[M.idx(2, 2, 2)]), 0, 'and the sculpt itself is not touched');
});

test('a suit is drawn from its painting, and everything on it flashes together when the hunter is hurt', () => {
  const m = buildHumanoid({ kit: 'warrior', style: 'real', hd: true, armor: { helm: 'steel', chest: 'steel', arms: 'steel', legs: 'steel', boots: 'steel', shield: 'steel', cape: 'wolfcape' } });
  assert.ok(m.mat.look.stack.texture.image.data.length > 0);
  const looks = new Set();
  m.root.traverse((o) => {
    if (!o.isMesh || !o.material.isMeshToonMaterial || !o.geometry.attributes.src) return;
    looks.add(o.material.look.stack);
    assert.equal(o.material.emissive, m.mat.emissive);
  });
  assert.ok(looks.size >= 3, 'the suit, the shield and the cape each have a painting');
});

test('a boss in a hunter\'s suit wears it as a hunter does, and the whole of him flashes when he is struck', () => {
  const { mat, root } = buildSuited({ armor: { helm: 'headsmanset', chest: 'headsmanset', arms: 'headsmanset', legs: 'headsmanset', boots: 'headsmanset' }, right: 'sword' });
  let drawn = 0;
  root.traverse((o) => {
    if (!o.isMesh || o.material.isMeshBasicMaterial) return;
    // Its colours are kept as they were painted, which only its own material can read.
    if (o.geometry.attributes.color?.array instanceof Uint8Array) { drawn++; assert.ok(o.material.look, 'drawn from its painting'); }
    assert.equal(o.material.emissive, mat.emissive);
  });
  assert.ok(drawn > 10, `${drawn} pieces`);
});

test('a straight edge is a few long faces, and a notched one keeps the shape of every notch', () => {
  const bar = (notched) => {
    const M = new VoxelModel(60, 12, 12);
    M.box(1, 1, 1, 59, 11, notched ? 7 : 11, 0x8090a0);
    if (notched) for (let x = 1; x < 59; x += 6) M.box(x, 1, 7, x + 3, 11, 11, 0x8090a0);
    return solidOf(meshSculpt({ M, ox: 0, oy: 0, oz: 0 }, { size: 1 })).geometry.index.count / 3;
  };
  const [plain, notched] = [bar(false), bar(true)];
  assert.ok(plain < 1200, `${plain} triangles for a bar`);
  assert.ok(notched > plain * 2, `${notched} for a notched one, ${plain} for a plain one`);
});
