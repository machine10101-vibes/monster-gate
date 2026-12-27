import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { portalSpotProblem } from '../src/admin/portals.js';
import { FISHING_CHARTER as C } from '../src/data/fishingCharter.js';
import { TACKLE_SHOP } from '../src/data/fishingTackle.js';
import { PORTALS, TOME_TOWNS, arrivalOf, isPortalLanding, portalById } from '../src/data/portals.js';
import { STALL, WINDWARD_VAULT, buildFishingVillage } from '../src/world/fishingVillage.js';
import { clearGateGrounds, gateZones, outsideZone } from '../src/world/gateClearing.js';
import { VAULT_SIZE, buildVaultFooting, placeVault } from '../src/world/gilantreVault.js';
import { openSouthfordDesert } from '../src/world/desert.js';
import { generateRing, openRingPasses, openValeSides } from '../src/world/ring.js';
import { SOUTH_Z, generateSouthford, openSouthPass } from '../src/world/southford.js';
import { W, generateTile } from '../src/world/terrain.js';
import { STARTER } from '../src/world/tiles.js';
import { World } from '../src/world/world.js';
import { sanitizeState } from '../server/persistence/schema.js';
import { blankState } from '../server/persistence/schema.js';

/** The land as World.build shapes it, with Windward Haven stood on it (no trees or other props). */
function havenWorld() {
  const world = new World();
  const oak = generateTile(STARTER);
  openSouthPass(oak);
  openRingPasses(oak);
  const northEdge = new Float32Array(W);
  for (let x = 0; x < W; x++) northEdge[x] = oak.H[(W - 1) * W + x];
  const south = generateSouthford(northEdge);
  openValeSides(south);
  openSouthfordDesert(south);
  world.data = oak;
  world.south = south;
  world.lands = [
    { role: 'oak', x0: 0, z0: 0, data: oak, rim: {} },
    { role: 'south', x0: 0, z0: SOUTH_Z, data: south, rim: { s: true } },
    ...generateRing(oak, south),
  ];
  world.mapRoofs = [];
  // Only the village's colliders and halls are wanted: its props are not drawn.
  world.place = () => {};
  world.putAt = () => {};
  const mat = new THREE.MeshBasicMaterial();
  world.mats = { solid: mat, glow: mat, window: mat };
  buildFishingVillage(world);
  return world;
}
let shared = null;
const haven = () => (shared ||= havenWorld());

const blocked = (world, x, z, r = 0.35) => {
  for (const list of world.buckets.values()) {
    for (const c of list) if (c.type === 'c' ? Math.hypot(x - c.x, z - c.z) < c.r + r : Math.abs(x - c.x) < c.hw + r && Math.abs(z - c.z) < c.hd + r) return true;
  }
  return false;
};
/** Walks from a to b as a hunter does: no solid in the way and no step higher than one block. Returns where it stopped, or ''. */
function walk(world, a, b) {
  const n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.2);
  let y = world.heightAt(a.x, a.z);
  for (let i = 0; i <= n; i++) {
    const x = a.x + ((b.x - a.x) * i) / n;
    const z = a.z + ((b.z - a.z) * i) / n;
    if (blocked(world, x, z)) return `blocked at ${x.toFixed(1)},${z.toFixed(1)}`;
    if (!world.canStep(x, z, y)) return `no step at ${x.toFixed(1)},${z.toFixed(1)}`;
    y = world.heightAt(x, z);
  }
  return '';
}

test('Windward Haven has a teleport portal every hunter can attune, on level ground beside the headland road', () => {
  const p = portalById('windward');
  assert.ok(PORTALS.includes(p));
  assert.match(p.place, /Coldridge/);
  const world = haven();
  assert.equal(world.landAt(p.x, p.z).name ?? 'Coldridge', world.landAt(C.captain.x, C.captain.z).name ?? 'Coldridge');
  const out = arrivalOf(p);
  assert.ok(isPortalLanding(out.x, out.z), 'World 1 accepts the arrival');
  for (let dx = -1.6; dx <= 1.6; dx += 0.4) assert.equal(world.heightAt(p.x + dx, p.z), world.heightAt(p.x, p.z), 'the arch stands level');
  assert.equal(portalSpotProblem(world, p), '');
  // From the portal a hunter walks to Captain Mera and on to the middle pier, and to the vault's door.
  assert.equal(walk(world, out, { x: C.captain.x, z: C.captain.z - 1.5 }), '');
  assert.equal(walk(world, { x: 663, z: -484 }, C.departure), '');
  assert.equal(walk(world, out, { x: 657, z: -480 }), '');
  // The Tome is a different system: its towns are as they were.
  assert.deepEqual(TOME_TOWNS.map((t) => t.id), ['town', 'gilantre-city']);
});

test('the Windward Vault stands by the docks: a hunter walks in to the crate, and its keeper opens the storage box', () => {
  const world = haven();
  const vault = world.windwardVault;
  assert.equal(vault, world.fishingVillage.vault);
  assert.equal(vault.name, 'Windward Vault');
  assert.ok(world.walkIns.includes(vault), 'the roof lifts off inside');
  assert.ok(world.storageCrates().includes(vault.crate), 'its crate opens the one storage box');
  // In from the road, through the door, to the middle of the floor and up to the crate.
  assert.equal(walk(world, { x: 657, z: -480 }, vault.door), '');
  assert.equal(walk(world, vault.door, { x: vault.x, z: vault.z }), '');
  assert.ok(Math.hypot(vault.crate.x - vault.x, vault.crate.z - vault.z) < 3.4, 'the crate is in reach from the floor');
  // The ground never comes up through the floor, and the footing reaches down to the lowest of it.
  let low = Infinity;
  const hw = VAULT_SIZE.w / 2;
  const hd = VAULT_SIZE.d / 2;
  const roofed = world.walkIns;
  world.walkIns = null;
  try {
    for (let dx = -hw; dx <= hw; dx += 0.2) {
      for (let dz = -hd; dz <= hd; dz += 0.2) {
        const h = world.heightAt(vault.x + dx, vault.z + dz);
        assert.ok(h <= vault.y + 0.01, `ground ${h} over the floor at ${dx.toFixed(1)},${dz.toFixed(1)}`);
        low = Math.min(low, h);
      }
    }
  } finally {
    world.walkIns = roofed;
  }
  assert.ok(vault.y - low > 0.3, 'the seaward end does hang over lower ground');
  const box = new THREE.Box3().setFromObject(vault.group);
  assert.ok(box.min.y < low, `footing reaches ${box.min.y}, ground ${low}`);
  const keeper = world.extraFolk.find((f) => f.id === 'windwardVault');
  assert.equal(keeper.service, 'storage');
  assert.ok(vault.inside(world.npcSpots.windwardVault.x, world.npcSpots.windwardVault.z), 'she stands behind the counter');
  assert.ok(Math.hypot(WINDWARD_VAULT.x - C.captain.x, WINDWARD_VAULT.z - C.captain.z) > 6, 'clear of Captain Mera');
});

test('the fishing supplies stall stands by the road: a hunter walks up to its keeper from the portal, the captain and the vault', () => {
  const world = haven();
  const seller = world.extraFolk.find((f) => f.id === TACKLE_SHOP.npc);
  assert.equal(seller.service, 'tackle');
  const at = world.npcSpots[TACKLE_SHOP.npc];
  assert.deepEqual(at, { x: TACKLE_SHOP.x, z: TACKLE_SHOP.z });
  const front = { x: 661, z: -485.6 };
  assert.ok(!blocked(world, at.x, at.z), 'the keeper stands clear of the stall');
  assert.ok(Math.hypot(front.x - at.x, front.z - at.z) < 3.4, 'the keeper is in talking range');
  assert.equal(world.heightAt(at.x, at.z), world.heightAt(front.x, front.z), 'the keeper stands level with the road');
  assert.equal(walk(world, arrivalOf(portalById('windward')), front), '');
  assert.equal(walk(world, { x: C.captain.x, z: C.captain.z - 1.5 }, front), '');
  assert.equal(walk(world, { x: 657, z: -480 }, front), '');
  // Clearing its ground takes the boulder at its counter and leaves the stall and its collider.
  const geo = new THREE.BoxGeometry(1, 1, 1);
  const at3 = (x, z) => new THREE.Matrix4().makeTranslation(x, 2.5, z);
  const bucket = { geo, matrices: [at3(STALL.x, STALL.z), at3(662, STALL.z)] };
  world.instances = new Map([['props', bucket]]);
  const taken = clearGateGrounds(world);
  world.instances = new Map();
  assert.deepEqual(taken.map((r) => r.x), [662]);
  assert.ok(blocked(world, STALL.x, STALL.z), 'the stall is solid');
  // Neighbours are left alone: whoever steps out of the portal is not in the keeper's range, nor in the captain's at the stall.
  const out = arrivalOf(portalById('windward'));
  assert.ok(Math.hypot(out.x - at.x, out.z - at.z) > 3.4);
  assert.ok(Math.hypot(front.x - C.captain.x, front.z - C.captain.z) > 3.4);
});

test('a vault on level ground has no footing, and one on a slope has it under the floor only', () => {
  const mat = new THREE.MeshBasicMaterial();
  const w = { lightSpots: [], mats: { solid: mat, glow: mat, window: mat }, group: new THREE.Group(), heightAt: () => 3, box() {}, occupy() {} };
  const flat = placeVault(w, { x: 0, z: 0 });
  assert.ok(new THREE.Box3().setFromObject(flat.group).min.y > 2.9);
  const b = new THREE.Box3();
  for (const p of buildVaultFooting(0.7)) { p.geo.computeBoundingBox(); b.union(p.geo.boundingBox); }
  assert.ok(Math.abs(b.max.y) < 0.02 && b.min.y < -0.6 && b.min.y > -0.8, `${b.min.y}..${b.max.y}`);
});

test('trees that grew where the vault is raised are taken out; the ones beside it stay', () => {
  const world = { heightAt: () => 3, clearGrounds: [{ name: 'hall', x: 0, z: 0, y: 3, yaw: Math.PI, r: 4.4 }], buckets: new Map(), instances: new Map() };
  const [zone] = gateZones(world);
  assert.ok(outsideZone(zone, 0, -5.5) <= 0, 'the way in through the door');
  assert.ok(outsideZone(zone, 0, 6.5) > 0, 'not behind it');
  const geo = new THREE.BoxGeometry(1, 1, 1);
  const at = (x, z) => new THREE.Matrix4().makeTranslation(x, 3, z);
  world.instances.set('t', { geo, matrices: [at(1, 1), at(0, -5.5), at(8, 0)] });
  assert.equal(clearGateGrounds(world).length, 2);
});

test('the dashboard refuses a portal where hunters could not arrive', () => {
  const world = haven();
  const p = portalById('windward');
  assert.equal(portalSpotProblem(null, { x: 1, z: 1, yaw: 0 }), '', 'nothing to check before the map is built');
  assert.match(portalSpotProblem(world, { x: 700, z: -486, yaw: 0 }), /water/);
  assert.match(portalSpotProblem(world, { x: 648, z: -476, yaw: 0 }), /solid/, 'in a cottage');
  assert.match(portalSpotProblem(world, { x: 653, z: -506.2, yaw: 0 }), /arrive/, 'opening into a cottage wall');
  assert.match(portalSpotProblem(world, { x: 9000, z: 9000, yaw: 0 }), /off the land/);
  assert.equal(portalSpotProblem(world, { x: p.x, z: p.z, yaw: Math.PI / 2 }), '');
});

test("a portal the guild placed stays attuned in World 1's saved hunter, like a built-in one", () => {
  const state = { ...blankState('Ann'), portals: ['oasis', 'windward', 'tp_sky01', 'tp_sky01', 'nonsense', 7] };
  assert.deepEqual(sanitizeState(state).portals, ['oasis', 'windward', 'tp_sky01']);
});
