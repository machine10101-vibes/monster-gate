import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { World } from '../src/world/world.js';
import { applyResourcePoints } from '../src/world/gatherSite.js';

const src = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');

/** Just enough of a world to place gathering points on: flat ground, colliders, materials. */
function flatWorld() {
  const w = Object.create(World.prototype);
  Object.assign(w, {
    group: new THREE.Group(), buckets: new Map(), occupied: new Map(), models: {},
    mats: { solid: new THREE.MeshBasicMaterial(), glow: new THREE.MeshBasicMaterial(), window: new THREE.MeshBasicMaterial() },
    heightAt: () => 2, playable: () => true,
    fishGeo: new THREE.PlaneGeometry(2, 2), fishMats: { net: new THREE.MeshBasicMaterial(), rod: new THREE.MeshBasicMaterial() },
    rockNodes: [], treeNodes: [], fishSpots: [],
  });
  return w;
}

const colliderCount = (w) => new Set([...w.buckets.values()].flat()).size;

test('added rocks, trees and fishing spots are built with World 1 ids; removed ones are hidden and stop blocking', () => {
  const w = flatWorld();
  const iron = { id: 'iron40', serverId: 'ore_iron_40', type: 'iron', x: 10, z: 10, root: new THREE.Group() };
  w.rockNodes.push(iron);
  w.circle(10, 10, 0.78);
  const lake = { id: 'net0', serverId: 'fish_lake_0', x: 30, z: 30, mesh: new THREE.Mesh() };
  w.fishSpots.push(lake);
  const edits = {
    remove: ['ore_iron_40', 'fish_lake_0'],
    add: [
      { id: 'res_a', kind: 'ore', type: 'mithril', x: 20, z: 20 },
      { id: 'res_b', kind: 'tree', type: 'birch', x: 40, z: 40 },
      { id: 'res_c', kind: 'fish', tool: 'rod', type: 'trout', catches: ['trout'], x: 50, z: 50, y: 0.35, standX: 52, standZ: 50, standY: 1 },
    ],
  };
  applyResourcePoints(w, edits);
  assert.ok(!w.rockNodes.includes(iron) && iron.root.visible === false, 'the removed rock is hidden');
  assert.ok(!w.fishSpots.includes(lake) && lake.mesh.visible === false, 'the removed spot is hidden');
  assert.equal(colliderCount(w), 2, 'the removed rock no longer blocks; the new rock and tree do');
  const rock = w.rockNodes.find((n) => n.serverId === 'res_a');
  assert.ok(rock && rock.type === 'mithril' && rock.custom && rock.root.parent === w.group);
  assert.ok(Math.hypot(rock.standX - 20, rock.standZ - 20) > 1, 'a place to stand beside it');
  const tree = w.treeNodes.find((n) => n.serverId === 'res_b');
  assert.ok(tree && tree.full && tree.dead && tree.dead.visible === false);
  const spot = w.fishSpots.find((n) => n.serverId === 'res_c');
  assert.ok(spot && spot.kind === 'rod' && spot.catches[0] === 'trout' && spot.standX === 52);

  // The same edits again change nothing.
  applyResourcePoints(w, edits);
  assert.equal(w.rockNodes.length, 1);
  assert.equal(w.treeNodes.length, 1);

  // Taking the edits away puts the built-in points back and drops the added ones.
  applyResourcePoints(w, { remove: [], add: [] });
  assert.ok(w.rockNodes.includes(iron) && iron.root.visible === true);
  assert.ok(w.fishSpots.includes(lake) && lake.mesh.visible === true);
  assert.equal(w.treeNodes.length, 0);
  assert.equal(rock.root.parent, null);
  assert.equal(colliderCount(w), 1, 'only the built-in rock blocks again');
});

test('World 1 tells the game its resource edits on arrival and when they change', () => {
  const mmo = src('../src/net/mmo.js');
  assert.match(mmo, /if \(msg\.resources\) this\.game\?\.applyResourceEdits\?\.\(msg\.resources\);/);
  assert.match(mmo, /if \(msg\.type === 'resources'\) \{\s*this\.game\?\.applyResourceEdits\?\.\(msg\);/);
  const main = src('../src/main.js');
  assert.match(main, /applyResourceEdits\(edits\) \{[\s\S]*applyResourcePoints\(this\.world, this\.resourceEdits\);\s*this\.mmo\?\.syncAuthoritativeNodes\?\.\(\);/);
});
