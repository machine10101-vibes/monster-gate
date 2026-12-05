import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildWeaponVoxels } from '../src/entities/weaponModels.js';
import { GEAR } from '../src/data/catalog.js';
import { supportGripZ } from '../src/entities/hunterArms.js';
import { SHAFT, FISTS } from '../src/entities/staffKit.js';

const src = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
// The nine resculpted on the shared staff kit; the staffs of later hunts keep their own builders.
const STAFFS = ['darkstaff', 'budgestaff', 'yetistaff', 'volcstaff', 'varkstaff', 'grandstaff', 'bonestaff', 'rexstaff', 'grandiosestaff'];
const GLOW = 1 << 25;

const models = new Map();
function model(kind) {
  if (!models.has(kind)) models.set(kind, buildWeaponVoxels(kind));
  return models.get(kind);
}

/** Every filled voxel of a model, in metres from the grip. */
function* voxels(kind) {
  const { M, ox, oy, oz, size } = model(kind);
  for (let z = 0; z < M.sz; z++)
    for (let y = 0; y < M.sy; y++)
      for (let x = 0; x < M.sx; x++) {
        const v = M.data[x + M.sx * (y + M.sy * z)];
        if (v) yield { r: Math.hypot(x - ox + 0.5, y - oy + 0.5) * size, z0: (z - oz) * size, z1: (z - oz + 1) * size, glow: !!(v & GLOW) };
      }
}

test('the catalog lists every war staff this suite covers', () => {
  const listed = GEAR.filter((g) => g.wtype === 'staff').map((g) => g.held);
  for (const kind of STAFFS) assert.ok(listed.includes(kind), kind);
  for (const g of GEAR.filter((x) => x.wtype === 'staff')) {
    assert.equal(g.item.style, 'staff', g.id);
    assert.equal(g.item.spell, true, g.id);
  }
});

test('every war staff is sculpted and no two share a silhouette', () => {
  const seen = new Map();
  for (const kind of STAFFS) {
    const m = model(kind);
    assert.ok(m?.M?.data?.some(Boolean), `${kind} builds`);
    let filled = 0;
    for (let i = 0; i < m.M.data.length; i++) if (m.M.data[i]) filled++;
    const sig = `${m.M.sx}x${m.M.sy}x${m.M.sz}:${filled}`;
    assert.ok(!seen.has(sig), `${kind} shares a silhouette with ${seen.get(sig)}`);
    seen.set(sig, kind);
  }
});

test('war staffs fit the casting animations and the detailed mesher', () => {
  const limit = Number(/const GEAR_HD_LIMIT = (\d+);/.exec(src('src/entities/humanoid.js'))[1]);
  for (const kind of STAFFS) {
    let top = -Infinity;
    let butt = Infinity;
    let count = 0;
    for (const v of voxels(kind)) {
      top = Math.max(top, v.z1);
      butt = Math.min(butt, v.z0);
      count++;
    }
    assert.ok(top > 1.85 && top < 2.1, `${kind} reaches ${top.toFixed(2)}m`);
    assert.ok(butt > -0.45 && butt < -0.2, `${kind} foot at ${butt.toFixed(2)}m`);
    assert.ok(count <= limit, `${kind} has ${count} voxels, over the detailed mesh limit`);
  }
});

test('nothing but the grip passes through either fist', () => {
  // The right fist closes on the origin and the left where the arms reach for a staff.
  const hand = supportGripZ('staff');
  assert.equal(Math.round(hand / 0.015), SHAFT.hand, 'the kit and the arms agree where the left hand goes');
  assert.deepEqual(FISTS, [[-4, 4], [SHAFT.hand - 4, SHAFT.hand + 4]]);
  for (const kind of STAFFS) {
    for (const v of voxels(kind)) {
      if (Math.abs(v.z0) > 0.06 && Math.abs(v.z0 - hand) > 0.06) continue;
      assert.ok(v.r <= 0.052, `${kind} has a voxel ${v.r.toFixed(3)}m from the shaft at ${v.z0.toFixed(2)}m`);
    }
  }
});

test('each war staff carries a lit focus in its head, where the shot leaves it', () => {
  for (const kind of STAFFS) {
    let top = -Infinity;
    for (const v of voxels(kind)) top = Math.max(top, v.z1);
    let lit = 0;
    for (const v of voxels(kind)) if (v.glow && v.z0 > top * 0.7) lit++;
    assert.ok(lit >= 100, `${kind} has ${lit} glowing voxels in its head`);
  }
});
