import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { makeFishingVessel } from '../src/world/fishingVessel.js';
import { CHARTER_HULL, CHARTER_LENGTH } from '../src/world/fishingCharterDen.js';
import { FISHING_CHARTER as C } from '../src/data/fishingCharter.js';

const src = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

test('the fishing vessel is a detailed voxel trawler, not a tube with a flat sail', () => {
  const boat = makeFishingVessel(12);
  const hull = boat.children[0];
  assert.ok(hull.geometry.attributes.position.count > 10000, 'built from many voxel boxes');
  assert.ok(hull.geometry.attributes.color, 'vertex-coloured');
  const box = hull.geometry.boundingBox || (hull.geometry.computeBoundingBox(), hull.geometry.boundingBox);
  assert.ok(box.max.z - box.min.z > 11.5 && box.max.z - box.min.z < 13.5, 'about its length along z');
  assert.ok(box.min.y < -0.5 && box.max.y > 6, 'a hull below the waterline and a mast above');
  // Same size, same geometry: the Haven's two boats share one build.
  assert.equal(makeFishingVessel(12).children[0].geometry, hull.geometry);
  const village = src('src/world/fishingVillage.js');
  assert.doesNotMatch(village, /CylinderGeometry|PlaneGeometry/);
  assert.match(village, /export \{ makeFishingVessel \}/);
});

test("the charter vessel's open deck is the walkable deck: level, as long and clear of the bulwarks", () => {
  const boat = makeFishingVessel(CHARTER_LENGTH, CHARTER_HULL);
  const d = boat.userData.deck;
  // buildFishingCharterDen stands the boat with its deck at C.deckY and the wheelhouse front just aft of C.deck.z0.
  const z0 = C.deck.z0 - 0.3;
  const z1 = z0 + (d.z1 - d.z0);
  assert.ok(z1 >= C.deck.z1, `the forecastle starts at or past the walkable deck's end (${z1} vs ${C.deck.z1})`);
  assert.ok(z1 - C.deck.z1 < 1, 'and not far past it');
  assert.ok(d.half >= (C.deck.x1 - C.deck.x0) / 2 - 0.4 + 0.3, `the bulwarks stand outside the walkable edge (${d.half})`);
  const den = src('src/world/fishingCharterDen.js');
  assert.match(den, /boat\.position\.set\(\(C\.deck\.x0 \+ C\.deck\.x1\) \/ 2, C\.deckY - deck\.y, C\.deck\.z0 - 0\.3 - deck\.z0\)/);
  // No stretched copy and no second flat deck drawn over it.
  assert.doesNotMatch(den, /scale\.set\(2\.2/);
  assert.doesNotMatch(den, /BoxGeometry\(C\.deck\.x1 - C\.deck\.x0/);
  // The mast stands on the forecastle there, so nothing stands in the walking space.
  assert.match(src('src/world/fishingVessel.js'), /const mastZ = open \? foreStart/);
});

test('the sea crossing to the fishing grounds sails the same vessel', () => {
  const stage = src('src/world/voyageStage.js');
  assert.match(stage, /makeFishingVessel\(CROSSING_LENGTH, \{ beam: this\.hull\.beam \}\)/);
  assert.doesNotMatch(stage, /A voxel fishing cutter built for the crossing/);
  assert.match(src('src/world/fishingVillage.js'), /boat\.rotation\.y = Math\.PI \/ 2;/);
});
