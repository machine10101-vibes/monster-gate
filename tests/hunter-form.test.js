import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { VoxelModel } from '../src/engine/voxel.js';
import { S, buildHumanoid } from '../src/entities/humanoid.js';
import { CELL, headSolid, sculptHead } from '../src/entities/hunterHead.js';
import { ARM_FORM, ARM_FORM_ARMORED, LEG_FORM, fistIsBare, roundPart, sculptFist } from '../src/entities/hunterForm.js';
import { REAL } from '../src/entities/hunterReal.js';

/** Widest extent of the bare head at one height, in head voxels. */
function headWidth(Y) {
  let w = 0;
  for (let X = 0; X < 8; X += 0.05) for (let Z = -7; Z < 8; Z += 0.25) if (headSolid(X, Y, Z)) w = Math.max(w, X);
  return w * 2;
}

test('the hunter head is a rounded human head, not the block it is laid out on', () => {
  // The block head is 12 voxels a side around the middle; its upright corners are gone.
  for (const Y of [3, 6, 9]) for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) assert.equal(headSolid(sx * 5.5, Y, sz * 5.5), false, `corner at ${Y}`);
  assert.equal(headSolid(0, 12.9, 0), false, 'the crown is domed');
  assert.equal(headSolid(4, 11.6, 4), false, 'the top corners are rounded off');
  assert.equal(headSolid(0, 7, 0), true);
  // Left and right halves match.
  for (let Y = 0.25; Y < 13; Y += 0.5) for (let Z = -6.75; Z < 8; Z += 0.5) for (let X = 0.25; X < 7; X += 0.5) assert.equal(headSolid(X, Y, Z), headSolid(-X, Y, Z));
  // The jaw tapers to a chin under the cheekbones.
  assert.ok(headWidth(0.4) < headWidth(2.5), 'chin narrower than the jaw');
  assert.ok(headWidth(2.5) < headWidth(6), 'jaw narrower than the cheekbones');
  assert.ok(headWidth(0.4) < 6.5 && headWidth(6) > 10);
  // The nose stands off the face in the middle only, and the eyes sit back under the brow.
  const front = (X, Y) => {
    for (let Z = 9; Z > 0; Z -= 0.05) if (headSolid(X, Y, Z)) return Z;
    return 0;
  };
  assert.ok(front(0, 4.2) - front(3, 4.2) > 0.9, 'nose');
  assert.ok(front(2.5, 7.6) - front(2.5, 6) > 0.6, 'brow over the eye socket');
  // An ear stands off each side of the head at eye height.
  assert.ok(headWidth(5.8) > headWidth(8) + 0.6, 'ears');
});

test('sculpting leaves hair and worn gear where the block head put them', () => {
  const R = new VoxelModel(40, 48, 40);
  const kind = new Uint8Array(20 * 24 * 20);
  const at = (x, y, z) => x + 20 * (y + 24 * z);
  const SKIN = 0xd8a070;
  const HAIR = 0x3a281c;
  const HELM = 0x8890a0;
  for (let z = 4; z < 16; z++)
    for (let y = 1; y < 13; y++)
      for (let x = 4; x < 16; x++) {
        const k = y >= 11 ? CELL.HAIR : x === 4 && y >= 4 ? CELL.OTHER : CELL.SKIN;
        kind[at(x, y, z)] = k;
        const col = k === CELL.HAIR ? HAIR : k === CELL.OTHER ? HELM : SKIN;
        for (let d = 0; d < 8; d++) R.set(x * 2 + (d & 1), y * 2 + ((d >> 1) & 1), z * 2 + (d >> 2), col);
      }
  const before = R.data.slice();
  sculptHead(R, kind, { skin: SKIN, hair: HAIR, rowY0: 1, seed: 3 });
  let hairKept = 0;
  let hairCut = 0;
  for (let z = 0; z < 40; z++)
    for (let y = 0; y < 48; y++)
      for (let x = 0; x < 40; x++) {
        const k = kind[at(x >> 1, y >> 1, z >> 1)];
        const i = R.idx(x, y, z);
        if (k === CELL.OTHER) assert.equal(R.data[i], before[i], 'worn gear is untouched');
        if (k === CELL.HAIR) {
          if (R.data[i]) {
            assert.equal(R.data[i], before[i], 'hair keeps its colour');
            hairKept++;
          } else hairCut++;
        }
      }
  assert.ok(hairKept > hairCut * 4, 'only the corners of the hair are trimmed');
  // No ear grows out through the cheek plate on the covered side; the open side has one.
  const sideSkin = (x0, x1) => {
    let n = 0;
    for (let z = 0; z < 40; z++) for (let y = 0; y < 48; y++) for (let x = x0; x < x1; x++) if (R.has(x, y, z) && kind[at(x >> 1, y >> 1, z >> 1)] === CELL.EMPTY) n++;
    return n;
  };
  assert.equal(sideSkin(0, 8), 0, 'nothing grows outside the cheek plate');
  assert.ok(sideSkin(32, 40) > 0, 'the bare side has an ear');
  // Eyes: two whites either side of the nose, level with each other.
  const whites = [];
  for (let y = 0; y < 48; y++) for (let x = 0; x < 40; x++) for (let z = 39; z >= 20; z--) {
    if (!R.has(x, y, z)) continue;
    if ((R.get(x, y, z) & 0xffffff) === 0xf1ede2) whites.push([x, y]);
    break;
  }
  assert.ok(whites.length >= 4, 'eye whites are painted');
  const ys = new Set(whites.map((w) => w[1]));
  assert.equal(ys.size, 1, 'both eyes sit on one line');
  assert.ok(whites.some((w) => w[0] < 20) && whites.some((w) => w[0] >= 20), 'one eye each side');
});

test('rounding a limb cuts its corners, keeps its width and keeps what was on its surface', () => {
  const SHELL = 0x8890a0;
  const CORE = 0x3b2a20;
  const R = new VoxelModel(28, 20, 28);
  for (let z = 6; z < 22; z++) for (let y = 0; y < 20; y++) for (let x = 8; x < 20; x++) R.set(x, y, z, x < 10 || x >= 18 || z < 8 || z >= 20 ? SHELL : CORE);
  const before = R.count();
  roundPart(R);
  assert.ok(R.count() < before * 0.97, 'corners are cut');
  for (let y = 0; y < 20; y++) {
    assert.equal(R.has(8, y, 6), false, 'corner');
    assert.equal(R.has(19, y, 21), false, 'corner');
    // Still as wide and as deep through the middle.
    assert.ok(R.has(8, y, 14) && R.has(19, y, 14) && R.has(14, y, 6) && R.has(14, y, 21));
    for (let z = 6; z < 22; z++)
      for (let x = 8; x < 20; x++) {
        assert.equal(R.has(x, y, z), R.has(27 - x, y, z), 'left and right match');
        assert.equal(R.has(x, y, z), R.has(x, y, 27 - z), 'front and back match');
        if (!R.has(x, y, z)) continue;
        // Nothing of the core shows: every voxel open to a side is still plate.
        const open = !R.has(x + 1, y, z) || !R.has(x - 1, y, z) || !R.has(x, y, z + 1) || !R.has(x, y, z - 1);
        if (open) assert.equal(R.get(x, y, z) & 0xffffff, SHELL, `surface at ${x},${y},${z}`);
      }
  }
  // A stud standing alone off a face is not shaved away, even out by a corner.
  const P = new VoxelModel(28, 2, 28);
  for (let z = 6; z < 20; z++) for (let y = 0; y < 2; y++) for (let x = 8; x < 20; x++) P.set(x, y, z, CORE);
  for (let z = 20; z < 22; z++) for (let y = 0; y < 2; y++) for (let x = 16; x < 18; x++) P.set(x, y, z, SHELL);
  roundPart(P, { power: 2.6 });
  assert.ok(P.has(16, 0, 21), 'the stud still reaches as far forward');
  // A form curve draws a level in without stripping its surface.
  const T = new VoxelModel(28, 4, 28);
  for (let z = 6; z < 22; z++) for (let y = 0; y < 4; y++) for (let x = 8; x < 20; x++) T.set(x, y, z, x < 10 || x >= 18 || z < 8 || z >= 20 ? SHELL : CORE);
  roundPart(T, { form: [[0, 0.8], [2, 0.8]] });
  assert.equal(T.has(8, 1, 14), false, 'the level is narrower');
  assert.equal(T.get(9, 1, 14) & 0xffffff, SHELL, 'and still plated');
  // The limb curves stay within the body's own grid: a level is never made fuller than it was built.
  for (const [, f] of [...ARM_FORM, ...LEG_FORM]) assert.ok(f > 0.6 && f <= 1);
});

test('a bare hand is a closed fist inside the old block, mirrored for the left arm', () => {
  const SKIN = 0xd8a070;
  const build = (side) => {
    const R = new VoxelModel(28, 16, 28);
    for (let z = 8; z < 20; z++) for (let y = 6; y < 14; y++) for (let x = 8; x < 18; x++) R.set(side > 0 ? x : 27 - x, y, z, SKIN);
    return sculptFist(R, side, SKIN);
  };
  const right = build(1);
  const left = build(-1);
  let n = 0;
  for (let z = 0; z < 28; z++)
    for (let y = 0; y < 16; y++)
      for (let x = 0; x < 28; x++) {
        assert.equal(right.has(x, y, z), left.has(27 - x, y, z), 'mirror');
        if (!right.has(x, y, z)) continue;
        n++;
        // The grip weapons are seated in: nothing outside the block but the thumb, one voxel proud in front.
        assert.ok(x >= 8 && x < 18 && y >= 6 && y < 14 && z >= 8 && z <= 20, `inside the block at ${x},${y},${z}`);
      }
  // The hand is cut a voxel inside the block all round (8 x 8 x 10), then rounded.
  assert.ok(n < 8 * 8 * 10 * 0.98 && n > 8 * 8 * 10 * 0.7, `rounded, not whittled away (${n})`);
  for (const [x, y, z] of [[8, 6, 8], [17, 6, 19], [8, 13, 19], [17, 13, 8]]) assert.equal(right.has(x, y, z), false, 'corners are gone');
  // Finger partings are drawn darker across the underside.
  const under = (z) => {
    for (let y = 6; y < 14; y++) if (right.has(13, y, z)) return right.get(13, y, z) & 0xff;
    return 0;
  };
  assert.ok(under(11) < under(10) && under(14) < under(13) && under(16) < under(15), 'three partings');

  const A = new VoxelModel(14, 34, 14);
  for (let z = 4; z < 10; z++) for (let y = 3; y < 7; y++) for (let x = 4; x < 9; x++) A.set(x, y, z, SKIN);
  const snap = A.data.slice();
  assert.equal(fistIsBare(A, snap, 1), true);
  A.set(3, 4, 6, 0x8890a0);
  assert.equal(fistIsBare(A, snap, 1), true, 'a cuff beside the hand leaves it bare');
  A.set(5, 4, 9, 0x8890a0);
  assert.equal(fistIsBare(A, snap, 1), false, 'a gauntlet covers it');
});

test('the built hunter keeps its frame: joints, reach and carry bounds are those of the block layout', () => {
  const size = (o) => new THREE.Box3().setFromObject(o).getSize(new THREE.Vector3());
  for (const kit of ['warrior', 'ranger', 'mage', 'paladin']) {
    const m = buildHumanoid({ hd: true, style: 'real', kit, hero: true });
    m.root.updateMatrixWorld(true);
    // Sockets and joints are where the rig and every animation expect them.
    assert.ok(Math.abs(m.armR.position.x - REAL.armX * S) < 1e-9);
    assert.ok(Math.abs(m.head.position.y - REAL.headY * S) < 1e-9);
    // The torso is as wide and deep as before, so carried weapons still sit against it.
    const t = m.torsoBounds.getSize(new THREE.Vector3());
    assert.ok(t.x > 13 * S && t.x < 16.5 * S, `${kit} torso width ${t.x / S}`);
    assert.ok(m.torsoBounds.max.z >= 5 * S - 1e-9, `${kit} torso front ${m.torsoBounds.max.z / S}`);
    // The bare head is no wider than the block head with its ears, and the fist no bigger than its block.
    const bald = buildHumanoid({ hd: true, style: 'real', kit, hero: true, hairStyle: 'bald' });
    const h = size(bald.head);
    assert.ok(h.x <= 14 * S * REAL.headScale && h.x > 11.5 * S * REAL.headScale, `${kit} head width ${h.x / S}`);
    assert.ok(h.y <= 13.5 * S * REAL.headScale, `${kit} head height ${h.y / S}`);
    const f = size(m.wristR.children[0]);
    assert.ok(f.x <= 7.2 * S && f.z <= 8.2 * S, `${kit} hand ${f.x / S} x ${f.z / S}`);
  }
});

test('the arm fills out from the wrist to a shoulder that meets the torso', () => {
  // How wide a limb piece's own mesh is, in body voxels.
  const width = (group) => {
    const b = new THREE.Box3().setFromObject(group.children[0]);
    return (b.max.x - b.min.x) / S;
  };
  for (const kit of ['warrior', 'ranger', 'mage', 'paladin']) {
    const h = buildHumanoid({ hd: true, style: 'real', kit, hero: true });
    // The shaping curve is applied at the limb's own rows: the forearm is the slimmer piece, not the upper arm.
    assert.ok(width(h.elbowR) < width(h.armR) - 0.5, `${kit}: forearm slimmer than the upper arm`);
    assert.ok(width(h.armR) >= 7.5, `${kit}: full shoulder`);
    // The shoulder reaches in to the torso's side, leaving no gap between them.
    h.root.updateMatrixWorld(true);
    const arm = new THREE.Box3().setFromObject(h.armR.children[0]);
    const torso = new THREE.Box3().setFromObject(h.torso);
    assert.ok(arm.min.x <= torso.max.x + 0.01 * S, `${kit}: shoulder joined to the torso`);
  }
  assert.ok(ARM_FORM_ARMORED.every(([, f]) => f > 0.6 && f <= 1));
});
