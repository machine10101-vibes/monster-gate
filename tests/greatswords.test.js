import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildWeaponVoxels, WEAPON_SIZE } from '../src/entities/weaponModels.js';
import { GEAR } from '../src/data/catalog.js';
import { METALS } from '../src/data/metals.js';
import { HILT } from '../src/entities/greatswordKit.js';
import { LEGEND_BY_ID, LEGEND_SWORDS } from '../src/data/legendSwords.js';
import { greatSwing } from '../src/systems/greatBolts.js';
import { GRAND_SLASHES, GRAND_TRAILS } from '../src/entities/grand/wardrobe.js';

const src = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const GREATSWORDS = GEAR.filter((g) => g.wtype === 'twosword').map((g) => g.held);
const GLOW = 1 << 25;
/** Carved at about half the usual voxel, so drawn as they are and never doubled: no detailed-mesher limit applies. */
const FINE = new Set(['shadowkinggreatsword']);

const models = new Map();
function model(kind) {
  if (!models.has(kind)) models.set(kind, buildWeaponVoxels(kind));
  return models.get(kind);
}

/** Every filled voxel of a model, in the usual weapon voxels from the grip, whatever voxel it is carved at. */
function* voxels(kind) {
  const { M, ox, oy, oz, size } = model(kind);
  const k = size / WEAPON_SIZE;
  const at = (v, o) => (v - o + 0.5) * k - 0.5;
  for (let z = 0; z < M.sz; z++)
    for (let y = 0; y < M.sy; y++)
      for (let x = 0; x < M.sx; x++) {
        const v = M.data[x + M.sx * (y + M.sy * z)];
        if (v) yield { x: at(x, ox), y: at(y, oy), z: at(z, oz), glow: !!(v & GLOW) };
      }
}

test('the catalog lists every two-handed sword this suite covers', () => {
  assert.equal(GREATSWORDS.length, 68);
  for (const m of METALS) assert.ok(GREATSWORDS.includes(`${m.id}greatsword`), `${m.id} greatsword`);
  assert.equal(LEGEND_SWORDS.length, 10);
  for (const w of LEGEND_SWORDS) assert.ok(GREATSWORDS.includes(w.id), `${w.id} is in the catalog`);
});

test('every two-handed sword is sculpted at weapon scale and no two share a silhouette', () => {
  const seen = new Map();
  for (const kind of GREATSWORDS) {
    const m = model(kind);
    assert.ok(m?.M?.data?.some(Boolean), `${kind} builds`);
    if (m.fine) assert.ok(m.size < WEAPON_SIZE, `${kind} is finer than the rest`);
    else if (FINE.has(kind)) assert.ok(m.size > WEAPON_SIZE * 0.4 && m.size < WEAPON_SIZE * 0.6, `${kind} scale`);
    else assert.equal(m.size, WEAPON_SIZE, `${kind} scale`);
    let filled = 0;
    for (let i = 0; i < m.M.data.length; i++) if (m.M.data[i]) filled++;
    const sig = `${m.M.sx}x${m.M.sy}x${m.M.sz}:${filled}`;
    assert.ok(!seen.has(sig), `${kind} shares a silhouette with ${seen.get(sig)}`);
    seen.set(sig, kind);
  }
});

test('two-handed swords fit the swing animations and the detailed mesher', () => {
  const limit = Number(/const GEAR_HD_LIMIT = (\d+);/.exec(src('src/entities/humanoid.js'))[1]);
  for (const kind of GREATSWORDS) {
    let top = -Infinity;
    let butt = Infinity;
    let solid = 0;
    for (const v of voxels(kind)) {
      top = Math.max(top, v.z + 1);
      butt = Math.min(butt, v.z);
      if (!v.glow) solid++;
    }
    assert.ok(top * WEAPON_SIZE > 1.6 && top * WEAPON_SIZE < 2.0, `${kind} reaches ${(top * WEAPON_SIZE).toFixed(2)}m`);
    assert.ok(butt * WEAPON_SIZE > -0.65, `${kind} pommel at ${(butt * WEAPON_SIZE).toFixed(2)}m`);
    // The support hand sits 0.2 m below the grip, and only looks for it on a hilt that runs this far down.
    assert.ok(butt <= -20, `${kind} hilt ends at ${butt}, too short for the second hand`);
    // A forgeKit.js sculpt has a mesher of its own (fineMesh in src/entities/gearMesh.js), with no such limit.
    if (!FINE.has(kind) && !model(kind).fine) assert.ok(solid <= limit, `${kind} has ${solid} voxels, over the detailed mesh limit`);
  }
});

test('the Unbreakable Greatsword exposes its ruby eye and three amber facets on both faces', () => {
  const { M, ox, oz } = model('varkgreatsword');
  const limit = Number(/const GEAR_HD_LIMIT = (\d+);/.exec(src('src/entities/humanoid.js'))[1]);
  assert.ok(M.count() <= limit, 'the detailed mesh counts glowing cells too');
  for (const side of [-1, 1]) {
    const lit = (x, z) => {
      for (let y = side > 0 ? M.sy - 1 : 0; y >= 0 && y < M.sy; y -= side) {
        const v = M.data[M.idx(x + ox, y, z + oz)];
        if (v) return !!(v & GLOW);
      }
      return false;
    };
    const eye = HILT.guard + 7;
    assert.ok(lit(-2, eye) && !lit(0, eye) && lit(2, eye), 'the pupil separates the two ruby halves');
    for (const z of [43, 69, 95]) {
      assert.ok(lit(-4, z) && lit(1, z), 'the amber flares beyond the vein');
      assert.ok(lit(-2, z - 8) && !lit(-4, z - 8), 'the vein narrows between facets');
    }
  }
});

test('nothing but the grip passes through either fist', () => {
  // The right fist closes on the origin and the left a fist's width under the riser.
  const fists = [[-4, 4], [HILT.riser - 10, HILT.riser - 2]];
  for (const kind of GREATSWORDS) {
    for (const v of voxels(kind)) {
      if (!fists.some(([lo, hi]) => v.z >= lo && v.z <= hi)) continue;
      const r = Math.hypot(v.x + 0.5, v.y + 0.5);
      // A knuckle bow may pass outside the fingers; anything nearer than that must be the grip itself.
      assert.ok(r <= 3.4 || r >= 5, `${kind} has a voxel ${r.toFixed(1)} from the grip at z ${v.z}`);
    }
  }
});

test('each two-handed sword has its own swing trail and slash colour', () => {
  const player = src('src/entities/player.js');
  const fx = src('src/systems/skillfx.js');
  // The legendary swords keep their trail and slash colours in their own list, which both tables read.
  assert.match(player, /\.\.\.Object\.fromEntries\(LEGEND_SWORDS\.map\(\(w\) => \[w\.id, \{ b: \[0, 0, 0\.22\], t: \[w\.tip\[0\], 0, w\.tip\[1\]\], col: w\.col, hot: w\.hot \}\]\)\)/);
  assert.match(fx, /\.\.\.Object\.fromEntries\(LEGEND_SWORDS\.map\(\(w\) => \[w\.id, \{ c: w\.col, h: w\.hot \}\]\)\)/);
  // Those of Castle Hollowmere and the Loomdeep take the light of their house, on a trail measured from the blade itself.
  assert.match(player, /const spec = TRAIL_SPEC\[[^\]]+\] \|\| bladeEdge\(/);
  assert.match(fx, /SWING\[it\.held\] \|\| greatSwing\(it\.held\)/);
  const grand = GREATSWORDS.filter((kind) => greatSwing(kind));
  assert.equal(grand.length, 20);
  for (const kind of grand) assert.ok(greatSwing(kind).c > 0 && greatSwing(kind).h > greatSwing(kind).c, `${kind} has its colours`);
  for (const kind of GREATSWORDS) {
    if (greatSwing(kind)) continue;
    const legend = LEGEND_BY_ID[kind];
    if (legend) {
      let top = -Infinity;
      for (const v of voxels(kind)) top = Math.max(top, v.z + 1);
      assert.ok(Math.abs(legend.tip[1] - top * WEAPON_SIZE) < 0.06, `${kind} trail ends at ${legend.tip[1]}m, blade at ${(top * WEAPON_SIZE).toFixed(2)}m`);
      assert.ok(legend.col > 0 && legend.hot > 0, `${kind} has its colours`);
      continue;
    }
    // Those of the grand instances keep theirs with their sculpts (src/entities/grand/wardrobe.js), for both tables.
    const grand = GRAND_TRAILS[kind];
    const trail = grand || new RegExp(`\\b${kind}: \\{ b: \\[[^\\]]+\\], t: \\[([^\\]]+)\\]`).exec(player);
    assert.ok(trail, `${kind} has no trail`);
    // The trail must end at the point of the blade it follows.
    const tipZ = grand ? grand.t[2] : Number(trail[1].split(',')[2]);
    let top = -Infinity;
    for (const v of voxels(kind)) top = Math.max(top, v.z + 1);
    assert.ok(Math.abs(tipZ - top * WEAPON_SIZE) < 0.06, `${kind} trail ends at ${tipZ}m, blade at ${(top * WEAPON_SIZE).toFixed(2)}m`);
    if (grand) assert.ok(GRAND_SLASHES[kind].c > 0 && GRAND_SLASHES[kind].h > 0, `${kind} has no slash colour`);
    else assert.match(fx, new RegExp(`\\b${kind}: \\{ c: 0x`), `${kind} has no slash colour`);
  }
});
