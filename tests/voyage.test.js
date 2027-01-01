import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { FISHING_CHARTER } from '../src/data/fishingCharter.js';
import { SWELL, VOYAGE_PLANS, cameraShot, hullMotion, planOf, sailSpeed, sailed, swellAt, voyagePhase } from '../src/world/voyageTrack.js';
import { STAGE_AT, VoyageStage } from '../src/world/voyageStage.js';

const src = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');

test('every crossing a captain offers has a plan: two ports, a ship, a length of sea and a time', () => {
  const ui = src('../src/ui/voyage.js');
  for (const dest of ['falenstine', 'noreldin', 'fishing_charter', 'fishing_return', 'gidra', 'gidra_return']) {
    assert.match(ui, new RegExp(`\\b${dest}: \\{`), `${dest} is offered`);
    const p = planOf(dest);
    assert.ok(p, dest);
    assert.ok(p.fromName && p.toName && p.fromName !== p.toName);
    assert.ok(p.length >= 200 && p.seconds >= 8);
    assert.ok(['galleon', 'cutter'].includes(p.vessel));
  }
  // There and back again are the same sea.
  assert.equal(VOYAGE_PLANS.falenstine.from, VOYAGE_PLANS.noreldin.to);
  assert.equal(VOYAGE_PLANS.falenstine.length, VOYAGE_PLANS.noreldin.length);
  assert.equal(VOYAGE_PLANS.gidra.from, VOYAGE_PLANS.gidra_return.to);
  assert.equal(VOYAGE_PLANS.gidra.length, VOYAGE_PLANS.gidra_return.length);
  // World 1 holds a charter passenger for its own crossing time; the scene lasts as long.
  assert.equal(VOYAGE_PLANS.fishing_charter.seconds, FISHING_CHARTER.crossingSeconds);
  assert.equal(VOYAGE_PLANS.fishing_return.seconds, FISHING_CHARTER.crossingSeconds);
  assert.equal(planOf('nowhere'), null);
});

test('the ship gathers way from the dock, holds its speed, and slows into port, never going backwards', () => {
  assert.equal(sailed(0), 0);
  assert.ok(Math.abs(sailed(1) - 1) < 1e-9);
  let prev = 0;
  for (let i = 1; i <= 400; i++) {
    const s = sailed(i / 400);
    assert.ok(s >= prev, `no step back at ${i}`);
    assert.ok(s - prev < 0.004, `no jump at ${i}`);
    prev = s;
  }
  assert.equal(sailSpeed(0), 0);
  assert.equal(sailSpeed(1), 0);
  assert.equal(sailSpeed(0.5), 1);
  assert.ok(sailed(0.1) < 0.1 && sailed(0.9) > 0.9, 'slow at both ends');
  assert.equal(sailed(-1), 0);
  assert.equal(sailed(2), sailed(1));
});

test('the hull rides the same swell the sea is drawn with, gently', () => {
  const amp = SWELL.reduce((n, s) => n + s.a, 0);
  for (let i = 0; i < 300; i++) {
    const m = hullMotion(i * 3.7, i * 0.11, 40, 12);
    assert.ok(Math.abs(m.heave) <= amp + 1e-9);
    assert.ok(Math.abs(m.pitch) < 0.05 && Math.abs(m.roll) < 0.12, `gentle at ${i}: ${m.pitch} ${m.roll}`);
    assert.ok(Math.abs(swellAt(i, -i, i * 0.3)) <= amp + 1e-9);
  }
  // The sea shader carries the very same waves.
  const stage = src('../src/world/voyageStage.js');
  assert.match(stage, /SWELL\.map\(/);
});

test('the line over the bar follows the crossing, and the camera keeps to the seaward side', () => {
  const plan = planOf('falenstine');
  assert.match(voyagePhase(0, plan).label, /Casting off from Pirate Shore/);
  assert.equal(voyagePhase(0.5, plan).id, 'sea');
  assert.match(voyagePhase(0.8, plan).label, /Falenstine in sight/);
  assert.equal(voyagePhase(1, plan).id, 'done');
  let prev = null;
  for (let i = 0; i <= 200; i++) {
    const c = cameraShot(i / 200);
    // Land lies off the port side: the camera stays to starboard (0..180 degrees), above the water, at a distance.
    assert.ok(c.az > 5 && c.az < 175, `starboard at ${i}: ${c.az}`);
    assert.ok(c.el >= 8 && c.el <= 30);
    assert.ok(c.dist >= 40 && c.dist <= 95);
    if (prev) assert.ok(Math.abs(c.az - prev.az) < 3 && Math.abs(c.dist - prev.dist) < 2, `no cut at ${i}`);
    prev = c;
  }
});

function stubGame() {
  return { scene: new THREE.Scene(), world: { models: {} }, sky: null, cam: { look: new THREE.Vector3() }, player: null };
}

test('the sailing scene builds for every crossing, runs from dock to dock, and clears away after', () => {
  for (const dest of Object.keys(VOYAGE_PLANS)) {
    const game = stubGame();
    const plan = planOf(dest);
    const stage = new VoyageStage(game, dest, plan.seconds);
    assert.ok(game.scene.children.includes(stage.root), `${dest} is in the game's scene`);
    assert.equal(stage.root.position.x, STAGE_AT.x);
    const camera = new THREE.PerspectiveCamera(38, 1.6, 0.3, 240);
    let meshes = 0;
    stage.root.traverse((o) => { if (o.isMesh) meshes += 1; });
    assert.ok(meshes >= 10, `${dest} has a ship, a sea and two ports (${meshes} meshes)`);
    // At the dock the port just left is alongside and the port ahead is the whole sea away.
    stage.frame(0.016, camera, 0);
    assert.ok(Math.abs(stage.from.position.x) < 1e-9);
    assert.equal(stage.to.position.x, plan.length);
    for (let i = 1; i <= 120; i++) {
      stage.frame(plan.seconds / 120, camera, i / 120);
      for (const v of [camera.position.x, camera.position.y, camera.position.z, stage.ship.position.y, stage.ship.rotation.x, stage.ship.rotation.z]) assert.ok(Number.isFinite(v), `${dest} frame ${i}`);
      assert.ok(camera.position.y > stage.root.position.y + 1, 'the camera stays above the water');
      assert.ok(camera.position.z > stage.root.position.z, 'and to seaward of the ship');
    }
    assert.ok(Math.abs(stage.to.position.x) < 1e-6, `${dest} ends alongside`);
    assert.ok(Math.abs(stage.from.position.x + plan.length) < 1e-6);
    assert.ok(game.cam.look.distanceTo(stage.root.position) < 40, 'the sky follows the ship');
    stage.dispose();
    assert.ok(!game.scene.children.includes(stage.root), `${dest} is cleared away`);
  }
  assert.throws(() => new VoyageStage(stubGame(), 'nowhere', 10));
});

test('the crossing is shown in the game, under a bar that fills, and the hunter steps ashore behind a dark screen', () => {
  const ui = src('../src/ui/voyage.js');
  assert.match(ui, /new VoyageStage\(game, dest, seconds\)/);
  assert.match(ui, /role="progressbar"/);
  assert.match(ui, /document\.body\.classList\.add\('voyaging'\)/);
  assert.match(ui, /document\.body\.classList\.remove\('voyaging'\)/);
  assert.match(ui, /voyage\.stage\?\.dispose\(\)/);
  // A scene that cannot be built does not strand the hunter: the crossing runs on without it.
  assert.match(ui, /catch \(err\) \{\s*console\.warn\('MG voyage scene skipped', err\);\s*voyage\.stage = null;/);
  const main = src('../src/main.js');
  assert.match(main, /if \(this\.voyage\?\.stage\) \{\s*this\.voyage\.stage\.frame\(dt, this\.camera, this\.voyage\.progress\(\)\);\s*return;/);
  const css = src('../src/style.css');
  assert.match(css, /body\.voyaging #hud,/);
});
